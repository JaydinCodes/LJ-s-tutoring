const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');

const source = readFileSync(resolve(__dirname, '../../src/features/assignments/assignmentReviewScores.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const scoresModule = import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const questions = [{ id: '1.a', maxMarks: 2 }, { id: '1.b', maxMarks: 1 }];

test('mark overrides recalculate raw totals and percentages without mutating the question caps', async () => {
  const { calculateReviewScores } = await scoresModule;
  const first = calculateReviewScores(questions, { '1.a': '1.25', '1.b': '0.5' });
  assert.deepEqual(first, { scores: { '1.a': 1.25, '1.b': 0.5 }, earned: 1.75, available: 3, percentage: 58.33, missing: false, invalid: false });
  const adjusted = calculateReviewScores(questions, { '1.a': '2', '1.b': '0' });
  assert.deepEqual([adjusted.earned, adjusted.available, adjusted.percentage], [2, 3, 66.67]);
});

test('unresolved marks remain blank rather than zero, and out-of-range or imprecise edits are invalid', async () => {
  const { calculateReviewScores } = await scoresModule;
  const draft = calculateReviewScores(questions, { '1.a': '0.1', '1.b': '' });
  assert.equal(draft.missing, true);
  assert.equal(draft.invalid, false);
  assert.equal(draft.scores['1.b'], null);
  for (const value of ['2.01', '-1', '0.001', '1e0']) {
    assert.equal(calculateReviewScores(questions, { '1.a': value, '1.b': '0' }).invalid, true);
  }
});