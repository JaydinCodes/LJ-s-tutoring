import { createClient } from 'npm:@supabase/supabase-js@2';

type Json = Record<string, unknown>;
const encoder = new TextEncoder();
const maximumWebhookBytes = 256 * 1024;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Json {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readWebhookBody(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let raw = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return raw + decoder.decode();
      size += value.byteLength;
      if (size > maximumWebhookBytes) {
        await reader.cancel();
        return null;
      }
      raw += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}
function hex(bytes: Uint8Array) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
}
function base64(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}
async function hmac(secret: string, content: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(content)));
}
async function verifyMetaSignature(request: Request, body: string) {
  const secret = Deno.env.get('WHATSAPP_APP_SECRET');
  const supplied = request.headers.get('x-hub-signature-256')?.replace(/^sha256=/, '');
  if (!secret || !supplied) return false;
  return constantTimeEqual(supplied, hex(await hmac(secret, body)));
}
async function verifyResendSignature(request: Request, body: string) {
  const configured = Deno.env.get('COMMUNICATION_EMAIL_WEBHOOK_SECRET');
  const id = request.headers.get('svix-id');
  const timestamp = request.headers.get('svix-timestamp');
  const signatures = request.headers.get('svix-signature') || '';
  if (!configured || !id || !timestamp || !signatures) return false;
  const seconds = Number(timestamp);
  if (!/^\d{1,12}$/.test(timestamp) || !Number.isSafeInteger(seconds)
    || Math.abs(Date.now() / 1000 - seconds) > 300) return false;
  const secret = configured.replace(/^whsec_/, '');
  const decoded = Uint8Array.from(atob(secret.replace(/-/g, '+').replace(/_/g, '/')), (character) => character.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', decoded, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = base64(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${id}.${timestamp}.${body}`))));
  return signatures.split(' ').some((item) => item.startsWith('v1,') && constantTimeEqual(item.slice(3), expected));
}

function parseMetaFailureCategory(status: Json): { category: string | null; code: string | null } {
  const errors = Array.isArray(status.errors) ? status.errors.filter(isRecord) : [];
  if (!errors.length) return { category: null, code: null };
  const rawCode = errors[0].code != null ? String(errors[0].code).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) : '';
  return {
    category: rawCode ? `whatsapp_error_${rawCode}` : 'provider_delivery_failed',
    code: rawCode || null,
  };
}

Deno.serve(async (request) => {
  if (request.method === 'GET') {
    const url = new URL(request.url);
    const token = Deno.env.get('WHATSAPP_WEBHOOK_VERIFY_TOKEN');
    if (url.searchParams.get('hub.mode') === 'subscribe' && token
      && constantTimeEqual(url.searchParams.get('hub.verify_token') ?? '', token)) {
      return new Response(url.searchParams.get('hub.challenge') || '', { status: 200 });
    }
    return json({ error: 'webhook_verification_failed' }, 403);
  }
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  let raw: string | null;
  let payload: Json;
  try {
    raw = await readWebhookBody(request);
    if (raw === null) return json({ error: 'payload_too_large' }, 413);
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return json({ error: 'invalid_json' }, 400);
    payload = parsed;
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  const isMeta = payload.object === 'whatsapp_business_account';
  const verified = await (isMeta ? verifyMetaSignature(request, raw) : verifyResendSignature(request, raw))
    .catch(() => null);
  if (verified === null) return json({ error: 'signature_verification_unavailable' }, 503);
  if (!verified) {
    return json({ error: 'invalid_signature' }, 401);
  }
  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) return json({ error: 'supabase_admin_not_configured' }, 501);
  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  let processed = 0;

  if (isMeta) {
    const entries = Array.isArray(payload.entry) ? payload.entry.filter(isRecord) : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry.changes) ? entry.changes.filter(isRecord) : [];
      for (const change of changes) {
        const value = change.value;
        const statuses = isRecord(value) && Array.isArray(value.statuses) ? value.statuses.filter(isRecord) : [];
        for (const status of statuses) {
          const providerId = typeof status.id === 'string' ? status.id : '';
          if (!providerId) continue;
          const eventType = String(status.status || 'unknown');
          const mapped = ['read', 'delivered', 'sent', 'failed'].includes(eventType) ? eventType : 'unknown';
          const occurredAt = status.timestamp ? new Date(Number(status.timestamp) * 1000) : new Date();
          if (!Number.isFinite(occurredAt.getTime())) return json({ error: 'invalid_timestamp' }, 400);
          const metaErr = parseMetaFailureCategory(status);
          const opaqueId = typeof status.biz_opaque_callback_data === 'string' && uuidPattern.test(status.biz_opaque_callback_data)
            ? status.biz_opaque_callback_data
            : null;
          const result = await admin.rpc('record_communication_delivery', {
            p_provider: 'whatsapp',
            p_provider_message_id: providerId,
            p_provider_event_id: `whatsapp:${providerId}:${eventType}:${String(status.timestamp || '')}`,
            p_event_type: eventType,
            p_status: mapped,
            p_occurred_at: occurredAt.toISOString(),
            p_payload: {
              event: eventType,
              ...(metaErr.code ? { provider_error_code: metaErr.code } : {}),
            },
            p_failure_category: mapped === 'failed'
              ? (metaErr.category || 'provider_delivery_failed')
              : mapped === 'unknown'
                ? 'provider_status_unknown'
                : null,
            p_message_id: opaqueId,
          });
          if (result.error) return json({ error: 'delivery_record_unavailable' }, 503);
          processed += 1;
        }
      }
    }
  } else {
    const type = String(payload.type || 'email.unknown');
    const data = isRecord(payload.data) ? payload.data : {};
    const providerId = typeof data.email_id === 'string' ? data.email_id : '';
    const mapped: Record<string, { status: string; category: string | null }> = {
      'email.sent': { status: 'sent', category: null },
      'email.delivered': { status: 'delivered', category: null },
      'email.opened': { status: 'read', category: null },
      'email.bounced': { status: 'failed', category: 'recipient_bounce' },
      'email.complained': { status: 'failed', category: 'recipient_complaint' },
      'email.delivery_delayed': { status: 'sent', category: 'provider_delivery_delayed' },
    };
    if (providerId) {
      const resolved = Object.hasOwn(mapped, type)
        ? mapped[type]
        : { status: 'unknown', category: 'provider_status_unknown' };
      const occurredAt = typeof data.created_at === 'string' ? new Date(data.created_at) : new Date();
      if (!Number.isFinite(occurredAt.getTime())) return json({ error: 'invalid_timestamp' }, 400);
      const result = await admin.rpc('record_communication_delivery', {
        p_provider: 'resend',
        p_provider_message_id: providerId,
        p_provider_event_id: String(request.headers.get('svix-id') || `resend:${providerId}:${type}`),
        p_event_type: type,
        p_status: resolved.status,
        p_occurred_at: occurredAt.toISOString(),
        p_payload: { event: type },
        p_failure_category: resolved.category,
        p_message_id: null,
      });
      if (result.error) return json({ error: 'delivery_record_unavailable' }, 503);
      processed += 1;
    }
  }
  return json({ received: true, processed });
});
