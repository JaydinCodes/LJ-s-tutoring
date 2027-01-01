import { withOperationTelemetry } from '../_shared/operation-telemetry.mts';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { evaluateLearningResponse, type EvaluationResult } from '../../../src/features/learning/learningResponseEvaluator.ts';
import { updateSkillMastery } from './masteryEvidence.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const maxRequestBytes = 32 * 1024;
const uuid = z.string().uuid();
const code = z.string().min(1).max(128);
const responseAnswer = (maxLength: number) => z.string().max(maxLength).refine((value) => value.trim().length > 0);
const attemptFields = {
  p_question_version_id: uuid,
  p_response: z.object({ p_unused: z.never().optional(), answer: z.union([responseAnswer(4000), z.number().finite()]) }).passthrough(),
  p_confidence: z.number().int().min(1).max(4).nullish(),
  p_time_spent_seconds: z.number().int().min(0).max(2_147_483_647).nullish(),
  p_idempotency_key: uuid,
  p_hint_ids: z.array(uuid).max(100).nullish(),
};
const requestSchema = z.union([
  z.object({ p_complete_retention: z.literal(true), p_retention_check_id: uuid, p_activity_code: code }).strict(),
  z.object({ p_review_id: uuid, p_outcome: z.enum(['correct', 'partially_correct', 'incorrect']),
    p_marks_awarded: z.number().finite().nonnegative(), p_feedback_note: z.string().max(4000).nullish() }).strict(),
  z.object({ p_practice_session_id: uuid, p_position: z.number().int().min(1).max(10),
    p_question_version_id: uuid, p_response: z.object({ answer: responseAnswer(1000) }).passthrough(),
    p_time_spent_seconds: z.number().int().min(0).max(86400), p_idempotency_key: uuid }).strict(),
  z.object({ ...attemptFields, p_retention_check_id: uuid, p_activity_code: code }).strict(),
  z.object({ ...attemptFields, p_activity_code: code }).strict(),
  z.object({ ...attemptFields, p_diagnostic_code: code }).strict(),
]);

type Attempt = {
  id: string;
  student_id: string;
  response: unknown;
  status: 'submitted' | 'evaluated' | 'voided';
  is_correct: boolean | null;
  marks_awarded: number | null;
  evaluated_by: string | null;
  source_submission_id: string | null;
  question_versions: { id: string; answer_config: unknown; marks: number };
  learning_attempt_reviews: { explanation_code: string; status: string } | null;
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: cors });
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

async function readRequest(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = '';
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.byteLength;
      if (bytes > maxRequestBytes) {
        await reader.cancel();
        return null;
      }
      raw += decoder.decode(next.value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

const equationSolution = /^([A-Za-z]+)\s*=\s*([+-]?(?:\d+\s*\/\s*[+-]?\d+|\d+(?:\.\d*)?|\.\d+))$/;

function inferQuestionType(config: Record<string, unknown>, candidates: string[]): string {
  // The question display RPC reads the canonical type from the pinned version's answer_config.type.
  if (typeof config.type === 'string' && config.type.trim()) return config.type;
  if (typeof config.correct_option === 'string') return 'multiple_choice';
  if (candidates.some((candidate) => equationSolution.test(candidate))) return 'linear_equation_solution';
  const sample = (candidates[0] ?? '').replace(/\s/g, '');
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(sample)) return 'numeric';
  if (/^[+-]?\d+\/[+-]?\d+$/.test(sample)) return 'fraction';
  if (/^\(?[+-]?\d+(?:\.\d+)?[,;][+-]?\d+(?:\.\d+)?\)?$/.test(sample)) return 'coordinate';
  if (/\([^()]*(?:\+|-)\d+[^()]*\).*\([^()]*(?:\+|-)\d+[^()]*\)/.test(sample)) return 'factorised_expression';
  if (/[A-Za-z]/.test(sample)) return 'algebraic_expression';
  return 'unsupported';
}

function evaluateAttempt(attempt: Attempt): EvaluationResult {
  const question = attempt.question_versions;
  const config = object(question.answer_config);
  const answerValues = Array.isArray(config.accepted) ? config.accepted
    : Array.isArray(config.accepted_answers) ? config.accepted_answers
    : config.expected === undefined ? [] : [config.expected];
  const candidates = answerValues.map((value) => String(value).trim().replace(/\u2212/g, '-'));
  const questionType = inferQuestionType(config, candidates);
  let answerConfig = { ...config, type: questionType, accepted: candidates };
  if (questionType === 'linear_equation_solution') {
    const named = candidates.map((candidate) => equationSolution.exec(candidate));
    const configuredVariable = Array.isArray(config.variables) ? config.variables[0] : undefined;
    const variable = typeof configuredVariable === 'string' ? configuredVariable : named.find(Boolean)?.[1] ?? 'x';
    // Older questions accept both the number and an equation such as "x = 2/3".
    // The shared evaluator compares solution values and checks the learner's variable separately.
    answerConfig = { ...answerConfig, variables: [variable],
      accepted: candidates.map((candidate, index) => {
        const equation = named[index];
        return equation?.[1] === variable ? equation[2] : candidate;
      }) } as typeof answerConfig;
  }
  return evaluateLearningResponse({ questionVersionId: question.id, questionType, answerConfig,
    learnerResponse: attempt.response, marksAvailable: question.marks });
}

function evaluationPayload(attempt: Attempt, computed?: EvaluationResult) {
  const marksAvailable = attempt.question_versions.marks;
  if (attempt.status === 'submitted' && attempt.learning_attempt_reviews?.status === 'pending') {
    return { status: 'needs_review', marksAwarded: null, marksAvailable, misconceptionMatches: [],
      explanationCode: attempt.learning_attempt_reviews.explanation_code, distractorExplanation: null };
  }
  if (attempt.status !== 'evaluated' || attempt.is_correct === null) return null;

  const status = attempt.is_correct ? 'correct' : 'incorrect';
  const manual = attempt.evaluated_by !== null || attempt.learning_attempt_reviews?.status === 'reviewed';
  const result = manual ? undefined : computed ?? evaluateAttempt(attempt);
  // The database owns the outcome. Only use derived cues that agree with that outcome.
  const matchingResult = result?.status === status ? result : undefined;
  const config = object(attempt.question_versions.answer_config);
  const descriptions = object(config.distractor_explanations);
  const responseKey = matchingResult?.normalizedResponse;
  const distractor = descriptions[typeof responseKey === 'string' ? responseKey.toUpperCase() : ''];
  return { status, marksAwarded: attempt.marks_awarded, marksAvailable,
    misconceptionMatches: matchingResult?.misconceptionMatches ?? [],
    explanationCode: matchingResult?.explanationCode ?? (manual ? 'MANUALLY_REVIEWED' : 'SAVED_EVALUATION'),
    distractorExplanation: status === 'incorrect' && typeof distractor === 'string' ? distractor : null };
}

function readAttempt(admin: SupabaseClient, attemptId: string) {
  return admin.from('learning_attempts')
    .select('id,student_id,response,status,is_correct,marks_awarded,evaluated_by,source_submission_id,question_versions!inner(id,answer_config,marks),learning_attempt_reviews(explanation_code,status)')
    .eq('id', attemptId).single().returns<Attempt>();
}

function rejectedRpc(error: { code: string }, safeCode: string) {
  return error.code === '42501' ? json({ error: 'not_authorized' }, 403) : json({ error: safeCode }, 400);
}

Deno.serve(withOperationTelemetry('evaluate-learning-attempt', Deno.env.get('DENO_DEPLOYMENT_ID'), async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const bearer = request.headers.get('authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!bearer || !url || !anon || !service) return json({ error: 'unauthorized' }, 401);

  const caller = createClient(url, anon, { global: { headers: { Authorization: bearer } }, auth: { persistSession: false } });
  const { data: auth } = await caller.auth.getUser();
  if (!auth.user) return json({ error: 'unauthorized' }, 401);

  const input = requestSchema.safeParse(await readRequest(request));
  if (!input.success) return json({ error: 'invalid_request' }, 400);

  const body = input.data;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: permitted, error: rateError } = await admin.rpc('check_and_record_edge_function_rate_limit', {
    p_subject_id: auth.user.id, p_function_name: 'evaluate-learning-attempt', p_limit: 60, p_window_seconds: 60,
  });
  if (rateError) return json({ error: 'rate_limiter_unavailable' }, 503);
  if (permitted !== true) return json({ error: 'rate_limited' }, 429);

  if ('p_complete_retention' in body) {
    const { data: outcome, error } = await caller.rpc('complete_my_learning_retention_check', {
      p_retention_check_id: body.p_retention_check_id, p_activity_code: body.p_activity_code,
    });
    if (error) return rejectedRpc(error, 'retention_completion_rejected');
    const { data: check, error: checkError } = await admin.from('learning_retention_checks')
      .select('student_id,skill_id').eq('id', body.p_retention_check_id).single();
    if (checkError || !check) return json({ error: 'retention_evidence_unavailable' }, 500);
    try {
      await updateSkillMastery(admin, check.student_id, [check.skill_id]);
    } catch {
      console.error('Retention mastery update failed');
      return json({ error: 'mastery_update_unavailable' }, 500);
    }
    return json({ retention_outcome: outcome });
  }

  const review = 'p_review_id' in body;
  let attemptId: unknown;
  if (review) {
    const { data, error } = await caller.rpc('review_learning_attempt', body);
    if (error) return rejectedRpc(error, 'review_rejected');
    attemptId = data;
  } else {
    const rpc = 'p_practice_session_id' in body ? 'submit_my_independent_practice_attempt'
      : 'p_retention_check_id' in body ? 'submit_my_retention_attempt'
      : 'p_activity_code' in body ? 'submit_my_activity_attempt' : 'submit_my_learning_attempt';
    const { data, error } = await caller.rpc(rpc, body);
    if (error) return rejectedRpc(error, 'attempt_submission_rejected');
    attemptId = data?.[0]?.attempt_id;
  }
  if (typeof attemptId !== 'string') return json({ error: 'evaluation_unavailable' }, 500);

  const initial = await readAttempt(admin, attemptId);
  if (initial.error || !initial.data) return json({ error: 'evaluation_unavailable' }, 500);

  let attempt = initial.data;
  let computed: EvaluationResult | undefined;
  if (!review && attempt.status === 'submitted' && !attempt.learning_attempt_reviews) {
    computed = evaluateAttempt(attempt);
    const needsReview = computed.status === 'needs_review';
    const recorded = needsReview
      ? await admin.rpc('queue_learning_attempt_review', {
        p_learning_attempt_id: attempt.id, p_explanation_code: computed.explanationCode,
      })
      : await admin.rpc('apply_automatic_learning_evaluation', {
        p_learning_attempt_id: attempt.id, p_is_correct: computed.status === 'correct',
        p_marks_awarded: computed.marksAwarded, p_misconception_codes: computed.misconceptionMatches.map(({ code }) => code),
      });
    const final = await readAttempt(admin, attemptId);
    if (final.error || !final.data) return json({ error: 'evaluation_unavailable' }, 500);
    attempt = final.data;
    if (attempt.status === 'submitted' && !attempt.learning_attempt_reviews) {
      return json({ error: recorded.error && needsReview ? 'review_queue_unavailable' : 'evaluation_unavailable' }, 500);
    }
  }

  if (attempt.status === 'evaluated' && attempt.source_submission_id === null) {
    try {
      const { data: skills, error: skillsError } = await admin.from('learning_attempt_skill_evidence')
        .select('skill_id').eq('learning_attempt_id', attemptId).eq('is_target_skill', true);
      if (skillsError) throw skillsError;
      await updateSkillMastery(admin, attempt.student_id, (skills ?? []).map(({ skill_id }) => skill_id));
    } catch {
      console.error('Attempt mastery update failed');
      return json({ error: 'mastery_update_unavailable' }, 500);
    }
  }

  return json({ attempt_id: attemptId, attempt_status: attempt.status,
    evaluation: review ? null : evaluationPayload(attempt, computed) });
}));
