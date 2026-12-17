import { requireSupabase } from '../../lib/supabase/client';
import { resolveSignedUrls } from '../../lib/supabase/storage';
import type { AssignmentSubmission } from '../../types/lms';
import { withSubmissionPages } from './submissionFiles';

export const MARKING_PAGE_SIZE = 30;
export type MarkingScope = 'pending' | 'approved' | 'closed';
export type ReviewAction = 'save' | 'approve' | 'reject' | 'reopen' | 'publish';

export type ReviewQuestion = Omit<NonNullable<AssignmentSubmission['ai_math_result_json']>['questions'][number], 'marksAwarded'> & {
  marksAwarded: number | null;
};

export function usesMarkingWorkspace(submission: AssignmentSubmission & {
  ai_assignment_snapshot_json?: unknown;
  assignment_marking_reviews?: Array<{ submission_id: string }>;
}) {
  const snapshot = submission.ai_assignment_snapshot_json as { is_mathematics?: boolean } | null | undefined;
  return submission.ai_marks_awarded != null || Boolean(submission.ai_math_result_json)
    || snapshot?.is_mathematics === true || Boolean(submission.assignment_marking_reviews?.length);
}

export async function loadMarkingQueue(scope: MarkingScope, search: string, page: number) {
  const { data, error } = await requireSupabase().rpc('get_assignment_marking_queue', {
    p_scope: scope, p_search: search, p_offset: page * MARKING_PAGE_SIZE,
  });
  if (error) throw error;
  return { rows: data.slice(0, MARKING_PAGE_SIZE), hasMore: data.length > MARKING_PAGE_SIZE };
}

export async function loadMarkingReview(submissionId: string) {
  const client = requireSupabase();
  const [submission, questionResult, history] = await Promise.all([
    client.from('assignment_submissions').select('id, revision, status, storage_key, file_url, original_filename, mime_type, additional_files, text_answer, ai_feedback, ai_confidence, feedback, marks_awarded, marks_released, assignments(title), students(profiles(full_name))').eq('id', submissionId).single(),
    client.rpc('get_assignment_marking_questions', { p_submission_id: submissionId }),
    client.from('assignment_marking_reviews').select('action, actor_profile_id, created_at, feedback, percentage, reason, scores, submission_revision').eq('submission_id', submissionId)
      .order('submission_revision', { ascending: false }).limit(50),
  ]);
  if (submission.error) throw submission.error;
  if (questionResult.error) throw questionResult.error;
  if (history.error) throw history.error;
  if (!Array.isArray(questionResult.data) || !questionResult.data.length) throw new Error('Review questions are unavailable.');

  const row = withSubmissionPages(submission.data);
  const sources = [
    ...(row.storage_key || row.file_url ? [{ path: row.storage_key || row.file_url!, name: row.original_filename || 'Learner submission', mime: row.mime_type }] : []),
    ...row.additional_files.map((page) => ({ path: page.storage_key, name: page.original_filename, mime: page.mime_type })),
  ];
  const urls = await resolveSignedUrls(client, 'assignment-submissions', sources.map((source) => source.path), { onFailure: 'omit' });
  const files = sources.map(({ path, ...file }) => ({ ...file, url: urls.get(path) ?? null }));
  const questions = (questionResult.data as unknown as Partial<ReviewQuestion>[]).map((question) => ({
    ...question, id: question.id!, maxMarks: question.maxMarks!, marksAwarded: question.marksAwarded ?? null,
    flags: question.flags ?? [], awards: question.awards ?? [],
  }));
  return { row, files, questions, history: history.data };
}

export async function saveMarkingReview(args: {
  submissionId: string;
  revision: number;
  action: ReviewAction;
  scores?: Record<string, number | null>;
  feedback?: string;
  reason?: string;
}) {
  const { data, error } = await requireSupabase().rpc('save_assignment_marking_review', {
    p_submission_id: args.submissionId, p_expected_revision: args.revision, p_action: args.action,
    p_scores: args.scores, p_feedback: args.feedback, p_reason: args.reason,
  });
  if (error) throw error;
  return data;
}