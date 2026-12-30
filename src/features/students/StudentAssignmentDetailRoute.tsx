import { Link, useParams } from 'react-router-dom';
import { ErrorState, PageShell, SkeletonCard } from '../../components/dashboard/DashboardDesignSystem';
import { formatDate } from '../../lib/utils/format';
import type { Assignment, AssignmentSubmission } from '../../types/lms';
import {
  calculateAssignmentStatus,
  daysUntil,
  getAssignmentStatusLabel,
} from '../assignments/assignmentStatus';
import { parseLearningAction, type LearningActionType } from '../assignments/learningEvidence';

const learningActionLabels: Record<LearningActionType, string> = {
  practice: 'Complete focused practice',
  retry: 'Retry selected questions',
  revise: 'Revise the method',
  discuss: 'Discuss next session',
};
import { MathText } from '../learning/LearnerMath';
import { AssignmentUploadPanel } from './AssignmentUploadPanel';
import { submissionFileLinks } from '../assignments/submissionFiles';
import { normalizeStudentData } from './studentData';
import { useStudentDashboardQuery } from './studentQueries';

export function StudentAssignmentDetailRoute() {
  const { assignmentId } = useParams();
  const { data, loading, error, reload } = useStudentDashboardQuery(true);
  const studentData = data ? normalizeStudentData(data) : null;
  const assignment = assignmentId ? studentData?.assignmentsById.get(assignmentId) : null;
  const submission = assignmentId ? studentData?.submissionsByAssignmentId.get(assignmentId) : undefined;
  const submissionHistory = assignmentId
    ? [...(data?.submissions || [])]
      .filter((item) => item.assignment_id === assignmentId)
      .sort(compareSubmissionVersions)
    : [];

  return (
    <PageShell
      title="Assignment Details"
      subtitle="Instructions, submission status and tutor feedback."
      section="student"
    >
      <Link className="mb-5 inline-flex min-h-10 items-center text-sm font-semibold text-academy-aegean underline underline-offset-2 hover:text-academy-navy dark:text-sky-300" to="/dashboard/student/assignments">
        Back to assignment list
      </Link>
      {loading ? <SkeletonCard /> : null}
      {error ? <ErrorState title="Assignment unavailable" description={error} onRetry={() => void reload()} /> : null}
      {data && !assignment ? (
        <div className="border-t border-[var(--studio-line)] py-8 dark:border-white/20">
          <h2 className="text-lg font-semibold text-academy-navy dark:text-white">Assignment not found</h2>
          <p className="mt-2 text-sm text-academy-muted">This assignment may have been removed or may not be assigned to you.</p>
        </div>
      ) : null}
      {assignment ? <AssignmentDetailWorkspace key={assignment.id} assignment={assignment} submission={submission} submissionHistory={submissionHistory} /> : null}
    </PageShell>
  );
}

function AssignmentDetailWorkspace({
  assignment,
  submission,
  submissionHistory,
}: {
  assignment: Assignment;
  submission?: AssignmentSubmission;
  submissionHistory: AssignmentSubmission[];
}) {
  const status = calculateAssignmentStatus({ assignment, submission });
  const dueDelta = daysUntil(assignment.due_date);
  const deadlinePassed = Boolean(assignment.due_date && Date.parse(assignment.due_date) < Date.now());
  const uploadDisabled = assignment.status !== 'published' || (deadlinePassed && !assignment.allow_late_submissions)
    || (Boolean(submission) && assignment.allow_resubmissions === false);
  const canShowMark = Boolean(submission?.marks_released) && submission?.marks_awarded != null;
  const canShowFeedback = Boolean(submission?.feedback_released) && Boolean(submission?.feedback);
  const learningAction = submission?.feedback_released ? parseLearningAction(submission?.rubric_scores_json) : null;

  return (
    <article className="student-work">
      <div className="border-b border-[var(--studio-line)] pb-4 dark:border-white/20">
        <h2>{assignment.title}</h2>
        <p className="record-caption">{getAssignmentStatusLabel(status)}</p>
        <p className="mt-1 text-academy-muted">{assignment.subject || 'Subject not listed'}</p>
      </div>

      <dl className="work-facts">
        <dt className="font-semibold">Due date</dt><dd>{formatDueDate(assignment.due_date, dueDelta)}</dd>
        {assignment.total_marks != null ? <><dt className="font-semibold">Total marks</dt><dd>{assignment.total_marks}</dd></> : null}
        <dt className="font-semibold">Submitted</dt><dd>{submission?.submitted_at ? formatSubmissionTime(submission.submitted_at) : 'Not submitted'}{submission?.is_late ? ' · Late' : null}</dd>
        {canShowMark ? <><dt className="font-semibold">Mark</dt><dd className="font-semibold">{submission?.marks_awarded}%</dd></> : null}
      </dl>

      <section aria-labelledby="instructions-heading" className="mt-7">
        <h3 id="instructions-heading" className="border-b border-[var(--studio-line)] pb-2 text-base font-semibold text-academy-navy dark:border-white/20 dark:text-white">Instructions</h3>
        <p className="mt-3 whitespace-pre-wrap leading-7">
          <MathText value={assignment.description || 'No additional instructions were provided.'} />
        </p>
      </section>

      {assignment.attachment_url ? <a className="academy-btn academy-btn-outline mt-3 w-full sm:w-auto" href={paperDownloadUrl(assignment.attachment_url)} target="_blank" rel="noreferrer" download>Download question paper</a> : null}

      <section aria-labelledby="feedback-heading" className="mt-7">
        <h3 id="feedback-heading" className="border-b border-[var(--studio-line)] pb-2 text-base font-semibold text-academy-navy dark:border-white/20 dark:text-white">Tutor's comments about your submission</h3>
        {canShowMark && submission && <Link className="record-link" to={`/dashboard/student/results/${encodeURIComponent(submission.id)}`}>View released result</Link>}
        {canShowFeedback ? <p className="mt-3 whitespace-pre-wrap leading-7"><MathText value={submission?.feedback ?? ''} /></p> :
          !learningAction ? <p className="mt-3 text-academy-muted">No feedback released yet.</p> : null}
        {learningAction ? (
          <div className="mt-4 border-l-2 border-academy-aegean pl-4">
            <h4 className="font-semibold">Recommended next learning action</h4>
            <p className="mt-2 text-sm text-academy-muted">
              <strong>Action:</strong> {learningActionLabels[learningAction.actionType]}
              {learningAction.dueDate ? <> · <strong>Aim to complete by:</strong> {formatDate(learningAction.dueDate)}</> : null}
            </p>
            {learningAction.strengths ? <p className="mt-2"><strong>What went well:</strong> <MathText value={learningAction.strengths} /></p> : null}
            {learningAction.fixNext ? <p className="mt-2"><strong>Improve next:</strong> <MathText value={learningAction.fixNext} /></p> : null}
            {learningAction.actionDetail ? <p className="mt-2"><MathText value={learningAction.actionDetail} /></p> : null}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="upload-heading" className="mt-5 border-t border-[var(--studio-line)] pt-4 dark:border-white/20">
        <h3 id="upload-heading" className="text-base font-semibold text-academy-navy dark:text-white">Submit work</h3>
        {uploadDisabled ? <p className="mt-2 text-academy-muted">
          {assignment.status === 'published' && !deadlinePassed ? 'This assignment accepts one submission only.' : 'This assignment no longer accepts submissions.'}
        </p> : deadlinePassed ? <p className="mt-2 text-amber-800 dark:text-amber-300">You can still submit. Your work will be marked late.</p> : null}
        {!uploadDisabled && <p className="record-note">Maximum file size: 5 MiB. Up to 8 files, 8 MiB in total.</p>}
        <AssignmentUploadPanel assignment={assignment} submission={submission} disabled={uploadDisabled} />
      </section>

      <section aria-labelledby="submitted-heading" className="mt-7">
        <h3 id="submitted-heading" className="border-b border-[var(--studio-line)] pb-2 text-base font-semibold text-academy-navy dark:border-white/20 dark:text-white">Submitted Attachments</h3>
        {submission ? (
          <div className="mt-3 space-y-2">
            <p className="font-medium">Submission received {submission.submitted_at ? formatSubmissionTime(submission.submitted_at) : ''}</p>
            <SubmittedFiles submission={submission} />
            {submission.text_answer ? <p className="whitespace-pre-wrap leading-6"><MathText value={submission.text_answer} /></p> : null}
          </div>
        ) : <p className="mt-3 text-academy-muted">No submission uploaded yet.</p>}
      </section>

      <section aria-labelledby="history-heading" className="mt-7">
        <h3 id="history-heading" className="border-b border-[var(--studio-line)] pb-2 text-base font-semibold text-academy-navy dark:border-white/20 dark:text-white">Submission History</h3>
        {submissionHistory.length ? <SubmissionHistory submissions={submissionHistory} assignment={assignment} /> :
          <p className="mt-3 text-academy-muted">Your submission history will appear here after you submit work.</p>}
      </section>

    </article>
  );
}

function SubmissionHistory({ submissions, assignment }: { submissions: AssignmentSubmission[]; assignment: Assignment }) {
  return (
    <ul className="mt-3 divide-y divide-[#e3ddd2] dark:divide-white/15">
      {submissions.map((item) => {
        const status = calculateAssignmentStatus({ assignment, submission: item });
        return (
          <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
            <div>
              <p className="font-medium">Version {item.version_number || 1} · {item.submitted_at ? formatDate(item.submitted_at) : 'Date unavailable'}{item.is_latest ? ' · Latest version' : ''}</p>
              <p className="mt-1 text-academy-muted">{item.original_filename || (item.text_answer ? 'Written response' : 'Submission')}</p>
              <SubmittedFiles submission={item} />
            </div>
            <div className="text-right">
              <p>{getAssignmentStatusLabel(status)}</p>
              {item.marks_released && item.marks_awarded != null ? <p className="mt-1 font-semibold">{item.marks_awarded}%</p> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SubmittedFiles({ submission }: { submission: AssignmentSubmission }) {
  const files = submissionFileLinks(submission);
  return files.length ? <ul>{files.map((file) => <li key={file.href}>
    <a className="inline-flex min-h-9 items-center break-all font-semibold text-academy-aegean underline dark:text-sky-300" href={file.href} target="_blank" rel="noreferrer">{file.name}</a>
  </li>)}</ul> : null;
}

function formatSubmissionTime(timestamp: string) {
  return new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));
}

function paperDownloadUrl(href: string) {
  if (!href.includes('/storage/v1/object/sign/')) return href;
  const url = new URL(href);
  url.searchParams.set('download', '');
  return url.toString();
}

function compareSubmissionVersions(left: AssignmentSubmission, right: AssignmentSubmission) {
  if (left.is_latest && !right.is_latest) return -1;
  if (!left.is_latest && right.is_latest) return 1;
  const versionDelta = Number(right.version_number || 0) - Number(left.version_number || 0);
  if (versionDelta !== 0) return versionDelta;
  return new Date(right.submitted_at || 0).getTime() - new Date(left.submitted_at || 0).getTime();
}

function formatDueDate(value?: string | null, delta?: number | null) {
  if (!value) return 'Due date pending';
  const deadline = new Date(value);
  if (!Number.isFinite(deadline.getTime())) return 'Due date pending';
  const dateAndTime = new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }).format(deadline);
  if (delta === 0) return `Today, ${new Intl.DateTimeFormat('en-ZA', { timeStyle: 'short' }).format(deadline)}`;
  if (typeof delta === 'number' && Math.abs(delta) > 30) return dateAndTime;
  if (typeof delta === 'number' && delta < 0) return `${Math.abs(delta)} day${Math.abs(delta) === 1 ? '' : 's'} overdue`;
  if (typeof delta === 'number') return `${dateAndTime} (${delta} day${delta === 1 ? '' : 's'} left)`;
  return dateAndTime;
}
