const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, ...relativePath.split('/')), 'utf8');
}

test('H-13: AssignmentMarkingWorkspace renders AI reasoning, feedback and typed work through MathText', () => {
  const source = read('src/features/assignments/AssignmentMarkingWorkspace.tsx');

  assert.match(source, /import\s+\{\s*MathText\s*\}\s+from\s+'\.\.\/learning\/LearnerMath'/);
  assert.match(source, /<MathText\s+value=\{question\.reasoningIssue\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{question\.feedback\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{award\.working\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{award\.reason\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{row\.ai_feedback\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{detail\.row\.text_answer\}\s*\/>/);
});

test('H-13 & M-10: TutorSubmissionReviewCard uses MathText and unambiguous percentage label', () => {
  const source = read('src/features/tutors/TutorSubmissionReviewCard.tsx');

  assert.match(source, /import\s+\{\s*MathText\s*\}\s+from\s+'\.\.\/learning\/LearnerMath'/);
  assert.match(source, /<MathText\s+value=\{submission\.text_answer\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{question\.reasoningIssue\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{question\.feedback\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{award\.working\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{award\.reason\}\s*\/>/);
  assert.match(source, /label="Overall percentage \(%\)"/);
  assert.doesNotMatch(source, /label="Marks awarded"/);
});

test('M-10: AdminResultsRoute uses unambiguous percentage label', () => {
  const source = read('src/features/admin/AdminResultsRoute.tsx');

  assert.match(source, /label="Overall percentage \(%\)"/);
  assert.doesNotMatch(source, /label="Marks awarded"/);
});

test('H-13 & M-10: StudentAssignmentDetailRoute shows released learningAction without free-text feedback and renders MathText', () => {
  const source = read('src/features/students/StudentAssignmentDetailRoute.tsx');

  assert.match(
    source,
    /const\s+learningAction\s*=\s*(?:Boolean\()?submission\?\.feedback_released\)?\s*\?\s*parseLearningAction\(submission\?\.rubric_scores_json\)\s*:\s*null/,
  );
  assert.doesNotMatch(source, /const\s+learningAction\s*=\s*canShowFeedback\s*\?/);
  assert.match(source, /learningAction\.actionType/);
  assert.match(source, /learningAction\.dueDate/);
  assert.match(source, /<MathText\s+value=\{submission\.text_answer\}\s*\/>/);
});

test('H-13: StudentResultsRoute renders learner feedback summaries and Moodle feedback through MathText', () => {
  const source = read('src/features/students/StudentResultsRoute.tsx');

  assert.match(source, /import\s+\{\s*MathText\s*\}\s+from\s+'\.\.\/learning\/LearnerMath'/);
  assert.match(source, /<MathText\s+value=\{latest\.feedbackSummary\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{result\.feedbackSummary\}\s*\/>/);
  assert.match(source, /<MathText\s+value=\{entry\.feedback\}\s*\/>/);
});

test('M-10: unused RubricBuilder component is removed', () => {
  const rubricBuilderPath = path.join(root, 'src', 'features', 'assignments', 'RubricBuilder.tsx');
  assert.equal(fs.existsSync(rubricBuilderPath), false, 'RubricBuilder.tsx should be deleted');
});
