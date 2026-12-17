import type { Page } from '@playwright/test';

const submissionId = 'e2e-submission-1';
const title = 'Quadratic Functions Launch Smoke';

export async function mockMarkingReview(page: Page, initialAction?: 'approve') {
  let action: 'approve' | 'publish' | undefined = initialAction;
  let revision = initialAction ? 2 : 1;
  let scores = { overall: 78 };
  let feedback = 'Show the discriminant step.';
  let lastAction: Record<string, unknown> | undefined;

  await page.route('**/rest/v1/rpc/get_assignment_marking_queue', (route) => route.fulfill({ json: [{
    submission_id: submissionId, student_label: 'Student E2E', assignment_title: title,
    submitted_at: '2026-01-01T00:00:00Z', grading_status: 'completed', review_state: action ?? 'pending',
  }] }));
  await page.route('**/rest/v1/assignment_submissions?*', (route) => route.fulfill({ json: {
    id: submissionId, revision, status: action === 'publish' ? 'marked' : 'submitted',
    additional_files: [], text_answer: 'I used factorisation.',
    assignments: { title }, students: { profiles: { full_name: 'Student E2E' } },
  } }));
  await page.route('**/rest/v1/rpc/get_assignment_marking_questions', (route) => route.fulfill({
    json: [{ id: 'overall', maxMarks: 100, marksAwarded: 78, flags: [], awards: [] }],
  }));
  await page.route('**/rest/v1/assignment_marking_reviews?*', (route) => route.fulfill({
    json: action ? [{ action, feedback, scores, submission_revision: revision, created_at: '2026-01-01T00:00:00Z' }] : [],
  }));
  await page.route('**/rest/v1/rpc/save_assignment_marking_review', (route) => {
    const input = route.request().postDataJSON();
    lastAction = input;
    action = input.p_action;
    scores = input.p_scores ?? scores;
    feedback = input.p_feedback ?? feedback;
    revision += 1;
    return route.fulfill({ json: revision });
  });

  return { lastAction: () => lastAction };
}
