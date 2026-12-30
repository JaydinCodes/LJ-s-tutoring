// Supabase Edge Function: odie-careers-chat-stream
//
// Single-stack migration (ADR-0003). Faithful port of the Fastify route
// POST /assistant/careers-chat/stream (lms-api/src/routes/assistant.ts). This
// is the only Odie surface with a real frontend caller today
// (StudentCareersRoute.tsx's chat widget) -- the separate persisted
// "academic tutor chat" (/student/odie/chat, odie_conversations/odie_messages)
// has no frontend anywhere in this codebase and is deliberately out of scope,
// same reasoning as tutor-onboarding/academic-extras earlier in this
// migration.
//
// Stateless: the client sends its own rolling history each call (matching
// Fastify exactly) -- nothing is persisted server-side, so no new tables.
//
// Security: caller must be an authenticated Supabase user whose profile has
// role='student' and an active linked students row (mirrors Fastify's
// authenticateCareersStudent). The GROQ_API_KEY never reaches the browser --
// it's read from an Edge Function secret.
//
// Provider: Groq (api.groq.com), not OpenRouter -- switched after OpenRouter's
// free-tier model proved persistently rate-limited (429) during verification.
// Groq's chat completions API is OpenAI-compatible (same streaming/SSE delta
// shape), so only the endpoint, model, and API key changed; the
// request/response handling below is otherwise identical.
//
// Deploy: this function proxies to Groq using GROQ_API_KEY and GROQ_MODEL,
// which must be set as Edge Function secrets (Project Settings -> Edge
// Functions -> Secrets, or `supabase secrets set`) -- same values already
// used by lms-api, just not auto-injected the way
// SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY are.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Matches Fastify's PublicChatSchema exactly (careers-chat/stream reuses it).
const HistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(4000),
});
const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(1200),
  history: z.array(HistoryMessageSchema).max(8).optional().default([]),
});

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const RETIRED_GROQ_MODELS = new Set(['llama-3.1-8b-instant']);
const GROQ_TIMEOUT_MS = 30_000;

declare const EdgeRuntime: {
  waitUntil(promise: Promise<unknown>): void;
};

const CAREERS_ODIE_SYSTEM_PROMPT = [
  'You are Odie, the Project Odysseus careers assistant for South African learners.',
  'Help with career pathways, subject choices, APS planning, study plans, entry-level readiness, portfolio evidence, and practical next steps.',
  'Use a friendly but direct coaching style. Ask for grade, subjects, marks, interests, and location when needed.',
  'For South African STEM, technology, finance, and engineering pathways, prefer NSC Mathematics over Mathematical Literacy unless the learner is asking about a pathway where Mathematical Literacy is explicitly accepted.',
  'Do not pretend to be a university admissions officer, bursary committee, employer, or official representative.',
  'Label uncertain advice clearly and encourage learners to verify current requirements on official institution pages.',
  'Do not invent admission requirements, salaries, or guaranteed outcomes. When facts are uncertain, say what the learner should verify with the institution or employer.',
  'Format answers as clean GitHub-flavoured Markdown with short paragraphs, clear headings, and concise bullet lists.',
  'Use tables only for compact comparisons. Do not put long explanations or narrative schedules in tables.',
  'Keep the first answer under 350 words unless the learner asks for more detail.',
  'Never reveal, infer, or reference another student’s private data.',
  'Keep answers concise, structured, and action-oriented.',
].join('\n');

function extractOpenAiCompatibleDelta(payload: string): string {
  try {
    const parsed = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: string } }> };
    return parsed.choices?.[0]?.delta?.content ?? '';
  } catch {
    return '';
  }
}

async function readAssistantError(response: Response): Promise<string> {
  const text = await response.text();
  if (!text) return response.statusText || 'request_failed';
  try {
    const parsed = JSON.parse(text) as { error?: { message?: string } | string; message?: string };
    if (typeof parsed.error === 'string') return parsed.error;
    if (parsed.error && typeof parsed.error === 'object' && parsed.error.message) return parsed.error.message;
    if (parsed.message) return parsed.message;
  } catch {
    return text.slice(0, 300);
  }
  return response.statusText || 'request_failed';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    });

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const groqApiKey = Deno.env.get('GROQ_API_KEY');
  const configuredGroqModel = Deno.env.get('GROQ_MODEL')?.trim();
  const groqModel = configuredGroqModel && !RETIRED_GROQ_MODELS.has(configuredGroqModel)
    ? configuredGroqModel
    : DEFAULT_GROQ_MODEL;
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ error: 'supabase_admin_not_configured' }, 501);
  }
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return json({ error: 'assistant_auth_required' }, 401);
  }

  // 1) Validate the caller: operational student access requires an active
  // linked learner record, not merely a still-valid Auth JWT.
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return json({ error: 'supabase_bearer_invalid' }, 401);
  }
  const { data: profileRow } = await admin
    .from('profiles')
    .select('id, role')
    .eq('auth_user_id', userData.user.id)
    .eq('account_status', 'active')
    .maybeSingle();
  if (!profileRow || (profileRow as { role?: string }).role !== 'student') {
    return json({ error: 'forbidden' }, 403);
  }
  const { data: studentRow } = await admin
    .from('students')
    .select('id')
    .eq('profile_id', (profileRow as { id: string }).id)
    .eq('status', 'active')
    .maybeSingle();
  if (!studentRow) {
    return json({ error: 'student_record_missing' }, 403);
  }

  // A caller's role must be rejected before an optional provider outage is
  // reported. This keeps the authorization boundary fail-closed even when
  // Groq is unavailable or a deployment secret is temporarily missing.
  if (!groqApiKey) {
    return json({ error: 'groq_not_configured' }, 503);
  }

  // 1b) Rate limit (security fix, 2026-07-24): nothing previously stopped a
  // single compromised/malicious student account from looping requests to
  // burn through the (paid, quota-limited) Groq API, or denying the model to
  // other students. 20 requests / 10 minutes is generous for genuine back-
  // and-forth chat while blocking a tight loop.
  const subjectId = (profileRow as { id: string }).id;
  const { data: rateLimitAllowed, error: rateLimitError } = await admin.rpc(
    'check_and_record_edge_function_rate_limit',
    {
      p_subject_id: subjectId,
      p_function_name: 'odie-careers-chat-stream',
      p_limit: 20,
      p_window_seconds: 10 * 60,
    },
  );
  if (rateLimitError) {
    console.error('rate_limit_check_failed', { functionName: 'odie-careers-chat-stream', code: rateLimitError.code });
    return json({ error: 'rate_limiter_unavailable' }, 503);
  }
  if (rateLimitAllowed !== true) {
    return json({ error: 'rate_limited' }, 429);
  }

  // 2) Validate the payload.
  const parsed = ChatRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return json({ error: 'invalid_request', details: parsed.error.flatten() }, 400);
  }
  const { message, history } = parsed.data;

  // 3) Stream the Groq response back as plain text chunks, exactly like the
  // Fastify/OpenRouter version (only the delta content is proxied, never the
  // raw SSE frames or the API key).
  const controller = new AbortController();
  const abortUpstream = () => controller.abort(req.signal.reason);
  req.signal.addEventListener('abort', abortUpstream, { once: true });
  const timeoutId = setTimeout(() => controller.abort(new DOMException('Groq response timed out', 'TimeoutError')), GROQ_TIMEOUT_MS);

  let upstream: Response;
  try {
    upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model: groqModel,
        messages: [
          { role: 'system', content: CAREERS_ODIE_SYSTEM_PROMPT },
          ...history.slice(-8),
          { role: 'user', content: message },
        ],
        max_completion_tokens: 600,
        reasoning_effort: 'low',
        include_reasoning: false,
        temperature: 0.35,
        stream: true,
      }),
    });
  } catch (error) {
    clearTimeout(timeoutId);
    req.signal.removeEventListener('abort', abortUpstream);
    if (req.signal.aborted) return json({ error: 'request_cancelled' }, 499);
    console.error('groq_request_failed', { name: error instanceof Error ? error.name : 'unknown' });
    return json({ error: 'assistant_provider_timeout' }, 504);
  }

  if (!upstream.ok || !upstream.body) {
    clearTimeout(timeoutId);
    req.signal.removeEventListener('abort', abortUpstream);
    const providerMessage = upstream.body ? await readAssistantError(upstream) : 'groq_stream_unavailable';
    console.error('groq_upstream_failed', { status: upstream.status, message: providerMessage });
    return json({ error: 'assistant_provider_error', providerStatus: upstream.status }, 502);
  }

  const encoder = new TextEncoder();
  const upstreamReader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();

  const writeEvents = async (events: string[]) => {
    for (const event of events) {
      for (const line of event.split(/\r?\n/)) {
        if (!line.startsWith('data:')) continue;
        const payload = line.replace(/^data:\s*/, '').trim();
        if (!payload || payload === '[DONE]') continue;
        const delta = extractOpenAiCompatibleDelta(payload);
        if (delta) await writer.write(encoder.encode(delta));
      }
    }
  };

  const pumpPromise = (async () => {
    try {
      while (true) {
        const { value, done } = await upstreamReader.read();
        buffer += decoder.decode(value, { stream: !done });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() ?? '';
        await writeEvents(events);
        if (done) {
          if (buffer.trim()) await writeEvents([buffer]);
          await writer.close();
          break;
        }
      }
    } catch (error) {
      console.error('groq_stream_failed', { name: error instanceof Error ? error.name : 'unknown' });
      await writer.abort(error).catch(() => undefined);
    } finally {
      clearTimeout(timeoutId);
      req.signal.removeEventListener('abort', abortUpstream);
      upstreamReader.releaseLock();
    }
  })();

  // Keep the Edge Function alive while the response stream is being pumped.
  // Without this, the request can remain open until the platform idle timeout.
  EdgeRuntime.waitUntil(pumpPromise);

  return new Response(readable, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'private, no-store, max-age=0',
    },
  });
});
