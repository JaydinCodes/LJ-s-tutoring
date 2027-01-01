const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const zod = require('zod');

function compile(relativePath) {
  const source = fs.readFileSync(path.resolve(__dirname, '../..', relativePath), 'utf8');
  return ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
}

const evaluator = {};
vm.runInNewContext(compile('src/features/learning/learningResponseEvaluator.ts'), { exports: evaluator });
const telemetry = {};
vm.runInNewContext(compile('supabase/functions/_shared/operation-telemetry.mts'), {
  exports: telemetry, performance, crypto: globalThis.crypto, console: { log: () => {} },
});
const worker = compile('supabase/functions/evaluate-learning-attempt/index.ts');
const fixtureId = '10000000-0000-4000-8000-000000000001';
const body = {
  p_practice_session_id: fixtureId,
  p_position: 1,
  p_question_version_id: fixtureId,
  p_response: { answer: 'x = 2/3' },
  p_time_spent_seconds: 12,
  p_idempotency_key: fixtureId,
};

function setup(initialStatus = 'submitted', allowed = true) {
  let handler;
  const writes = [];
  const attempt = {
    id: fixtureId, student_id: fixtureId, response: body.p_response, status: initialStatus,
    is_correct: initialStatus === 'evaluated' ? true : null,
    marks_awarded: initialStatus === 'evaluated' ? 2 : null,
    evaluated_by: null, source_submission_id: null, learning_attempt_reviews: null,
    question_versions: { id: fixtureId, answer_config: { accepted: ['x = 2/3'] }, marks: 2 },
  };
  const caller = {
    auth: { getUser: async () => ({ data: { user: { id: fixtureId } } }) },
    rpc: async (name, payload) => {
      assert.equal(name, 'submit_my_independent_practice_attempt');
      assert.equal(payload.p_idempotency_key, fixtureId);
      return { data: [{ attempt_id: fixtureId }], error: null };
    },
  };
  const admin = {
    rpc: async (name, payload) => {
      if (name === 'check_and_record_edge_function_rate_limit') return { data: allowed, error: null };
      assert.equal(name, 'apply_automatic_learning_evaluation');
      writes.push(payload);
      Object.assign(attempt, { status: 'evaluated', is_correct: payload.p_is_correct, marks_awarded: payload.p_marks_awarded });
      return { error: null };
    },
    from: (table) => ({
      select: () => ({
        eq: () => table === 'learning_attempts'
          ? { single: () => ({ returns: async () => ({ data: { ...attempt }, error: null }) }) }
          : { eq: async () => ({ data: [], error: null }) },
      }),
    }),
  };
  const imports = {
    'npm:@supabase/supabase-js@2': { createClient: (_, key) => key === 'service-test' ? admin : caller },
    'npm:zod@3': zod,
    '../../../src/features/learning/learningResponseEvaluator.ts': evaluator,
    './masteryEvidence.ts': { updateSkillMastery: async () => {} },
    '../_shared/operation-telemetry.mts': telemetry,
  };
  vm.runInNewContext(worker, {
    exports: {}, require: (name) => imports[name], Response, TextDecoder, console,
    Deno: {
      env: { get: (name) => ({ SUPABASE_URL: 'https://fixture.test', SUPABASE_ANON_KEY: 'anon-test', SUPABASE_SERVICE_ROLE_KEY: 'service-test' }[name]) },
      serve: (callback) => { handler = callback; },
    },
  });
  return {
    writes,
    invoke: (payload = body) => handler(new Request('https://fixture.test', {
      method: 'POST', headers: { authorization: 'Bearer learner-test' }, body: JSON.stringify(payload),
    })),
  };
}

test('fractional equation answers use the pinned legacy answer configuration and replay persisted marks', async () => {
  const { writes, invoke } = setup();
  const first = await invoke();
  assert.equal(first.status, 200);
  const result = await first.json();
  assert.equal(result.evaluation.status, 'correct');
  assert.equal(result.evaluation.marksAwarded, 2);
  assert.deepEqual(await (await invoke()).json(), result);
  assert.equal(writes.length, 1);
});

test('an existing evaluated attempt returns its stored result without rewriting it', async () => {
  const { writes, invoke } = setup('evaluated');
  assert.equal((await (await invoke()).json()).evaluation.marksAwarded, 2);
  assert.equal(writes.length, 0);
});

test('malformed requests and a rejected rate limit leave the attempt untouched', async () => {
  const { writes, invoke } = setup('submitted', false);
  assert.equal((await invoke({ ...body, p_position: 0 })).status, 400);
  assert.equal((await invoke()).status, 429);
  assert.equal(writes.length, 0);
});
