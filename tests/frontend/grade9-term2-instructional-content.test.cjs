const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const pack = require(path.join(root, 'scripts', 'grade9-term2-learning-content.cjs'));
const { buildSql } = require(path.join(root, 'scripts', 'generate-grade9-term2-learning-content.cjs'));
const { validate, inventory } = require(path.join(root, 'scripts', 'grade9-term2-content-qa.cjs'));
const migration = fs.readFileSync(
  path.join(root, 'supabase', 'migrations', '20261201130000_grade9_term2_instructional_content.sql'),
  'utf8',
);

test('Grade 9 Term 2 instructional content pack passes all QA checks with 25 lessons and 100 MCQs', () => {
  assert.deepEqual(validate(), []);
  const summary = inventory();
  assert.equal(summary.totals.grade9Lessons, 20);
  assert.equal(summary.totals.grade8BridgeLessons, 5);
  assert.equal(summary.totals.lessons, 25);
  assert.equal(summary.totals.practiceQuestions, 100);
  assert.equal(summary.totals.activities, 25);

  const questions = pack.buildPracticeQuestions();
  assert.equal(questions.length, 100);
  assert.ok(questions.every((item) => item.feedbackSource === 'explicitly_authored_v3'));
  assert.ok(questions.every((item) => Object.keys(item.distractorExplanations).length === 3));
});

test('generated Term 2 instructional SQL migration stays in sync with canonical pack and remains draft-only', () => {
  assert.equal(migration.replace(/\r\n/g, '\n'), buildSql());
  assert.match(migration, /'draft', 'Grade 9 Term 2 Sprint 2 authored lesson/);
  assert.match(migration, /'draft','guided_practice'/);
  assert.match(migration, /'Odysseus_authored','draft','Grade 9 Term 2 Sprint 2 guided practice activity/);
  assert.doesNotMatch(migration, /insert into public\.learning_skill_content[^;]*'approved'/i);
  assert.doesNotMatch(migration, /insert into public\.question_versions[^;]*'approved'/i);
  assert.doesNotMatch(migration, /insert into public\.learning_activity_templates[^;]*'approved'/i);
  assert.match(migration, /create or replace function public\.get_grade9_term2_content_qa\(\)/);
  assert.match(migration, /security definer set search_path = ''/);
  assert.match(migration, /perform public\.content_admin_required\(\)/);
  assert.match(migration, /revoke all on function public\.get_grade9_term2_content_qa\(\) from public, anon;/);
  assert.match(migration, /grant execute on function public\.get_grade9_term2_content_qa\(\) to authenticated;/);
});
