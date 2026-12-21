const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const { runQa } = require(path.join(root, 'scripts', 'grade9-term2-assessment-qa.cjs'));
const { buildSql } = require(path.join(root, 'scripts', 'generate-grade9-term2-assessment-content.cjs'));
const migration = fs.readFileSync(
  path.join(root, 'supabase', 'migrations', '20261202000000_grade9_term2_assessment_bank.sql'),
  'utf8',
);

test('Grade 9 Term 2 formal assessment bank passes all deterministic math, overlap, and blueprint QA checks', () => {
  const { errors, matrix } = runQa();
  assert.deepEqual(errors, []);
  assert.equal(matrix.formCount, 13);
  assert.equal(matrix.totalQuestions, 204);
  assert.ok(matrix.deterministicMathChecksPassed >= 160);
  assert.equal(matrix.allStructurallyReady, true);
  assert.equal(matrix.allDatabasePublishable, false);
  assert.equal(matrix.structuralFailures.length, 0);
});

test('generated Term 2 formal assessment SQL migration matches canonical generator and stays review-gated', () => {
  assert.equal(migration.replace(/\r\n/g, '\n'), buildSql());
  assert.match(migration, /create temporary table grade9_term2_formal_assessment_bank/);
  assert.match(migration, /grade9_term2_formal_bank_incomplete/);
  assert.doesNotMatch(migration, /insert into public\.question_versions[^;]*'approved'/i);
  assert.match(migration, /create or replace function public\.get_grade9_term2_assessment_content_qa\(\)/);
  assert.match(migration, /security definer set search_path = ''/);
  assert.match(migration, /perform public\.content_admin_required\(\)/);
  assert.match(migration, /revoke all on function public\.get_grade9_term2_assessment_content_qa\(\) from public, anon;/);
  assert.match(migration, /grant execute on function public\.get_grade9_term2_assessment_content_qa\(\) to authenticated;/);
});

test('effective Term 2 bank includes the forward-only mathematics corrections', () => {
  const { buildCorrectedBank } = require(path.join(root, 'scripts', 'grade9-term2-assessment-corrections.cjs'));
  const bank = buildCorrectedBank();
  const feedback = bank.filter((question) => question.code.startsWith('Q.G9.T2F.ALG-EXPR.')
    && Object.values(question.distractorExplanations).some((text) => text.includes('Expanding doubles the constant')));
  const prompts = bank.filter((question) => question.prompt.startsWith('Factorise by taking out the common bracket:'));
  assert.equal(feedback.length, 4);
  assert.equal(prompts.length, 3);
  assert.ok(bank.every((question) => Object.values(question.distractorExplanations).every((text) => !/does not divide.*evenly as written here/.test(text))));
  const exported = JSON.parse(fs.readFileSync(path.join(root, 'docs/product/GRADE9_TERM2_ASSESSMENT_CONTENT_EXPORT.json'), 'utf8'));
  const { serializeBank } = require(path.join(root, 'scripts', 'generate-grade9-term2-assessment-content.cjs'));
  assert.deepEqual(exported.questions, serializeBank(bank));
});
