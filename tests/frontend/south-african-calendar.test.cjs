const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, 'src', file), 'utf8');

function load(file, imports = {}) {
  const compiled = ts.transpileModule(read(file), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const result = {};
  new Function('exports', 'require', compiled)(result, (moduleName) => imports[moduleName]);
  return result;
}

test('the South African day and payroll week roll over at local midnight', () => {
  const { southAfricanDateKey, southAfricanSessionInstant, startOfCalendarWeek, formatDate } = load('lib/utils/format.ts');
  const beforeMidnight = new Date('2026-12-27T21:59:59Z');
  const midnight = new Date('2026-12-27T22:00:00Z');
  assert.equal(southAfricanDateKey(beforeMidnight), '2026-12-27');
  assert.equal(startOfCalendarWeek(southAfricanDateKey(beforeMidnight)), '2026-12-21');
  assert.equal(southAfricanDateKey(midnight), '2026-12-28');
  assert.equal(startOfCalendarWeek(southAfricanDateKey(midnight)), '2026-12-28');
  assert.equal(southAfricanSessionInstant('2026-12-28', '00:00:00'), midnight.getTime());
  assert.equal(formatDate('invalid date'), 'Date pending');
});

test('regeneration sends the selected historical week to the existing report RPC', async () => {
  const calls = [];
  const repository = load('features/tutors/tutorOperationsRepository.ts', {
    '../../lib/supabase/client': { requireSupabase: () => ({}) },
    '../../lib/schema/json': { weeklyReportPayload: () => ({}) },
    '../../lib/supabase/rpc': {
      callRpc: async (_client, name, args) => {
        calls.push([name, args]);
        return { id: 'fixture', week_start: args.p_week_start };
      },
    },
  });

  await repository.regenerateTutorReport('student-fixture', '2026-11-16');
  assert.deepEqual(calls[0], ['generate_weekly_report', {
    p_student_id: 'student-fixture', p_week_start: '2026-11-16',
  }]);
});
