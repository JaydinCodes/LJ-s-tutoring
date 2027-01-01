import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { DataTable } from '../../components/ui/DataTable';
import { FormField, inputClassName, TextArea, TextInput } from '../../components/ui/FormField';
import { ErrorState, InlineFeedback, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { captureAppError } from '../../lib/monitoring/errorReporting';
import { formatDate } from '../../lib/utils/format';
import { getAiGradingPrefill } from '../assignments/aiGradingPrefill';
import { usesMarkingWorkspace } from '../assignments/assignmentMarkingReview';
import { markSubmission } from '../assignments/assignmentMutations';
import type { AdminMarkbookRow } from './adminMarkbookRepository';
import { loadAdminMarkbook, summarizeRows } from './adminMarkbookRepository';

import { TeachingDialog } from '../assignments/TeachingDialog';

export function AdminResultsRoute() {
  const [params] = useSearchParams();
  const submissionId = params.get('submission');
  const { data, loading, error, reload } = useAsyncResource(loadAdminMarkbook, []);
  const [classId, setClassId] = useState('all');
  const [assignmentId, setAssignmentId] = useState('all');
  const [studentSearch, setStudentSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [selected, setSelected] = useState<AdminMarkbookRow | null>(null);
  const [notice, setNotice] = useState('');
  const query = studentSearch.trim().toLowerCase();
  const rows = (data?.rows ?? []).filter((row) =>
    (!submissionId || row.id === submissionId)
    && (classId === 'all' || row.class_ids.includes(classId))
    && (assignmentId === 'all' || row.assignment_id === assignmentId)
    && (status === 'all' || row.status === status)
    && (!query || [row.student_name, row.student_grade, row.student_school].some((value) => value?.toLowerCase().includes(query))),
  );
  const summary = summarizeRows(rows);

  async function saved() {
    setSelected((current) => current?.id === selected?.id ? null : current);
    setNotice('Result updated.');
    await reload();
  }

  return (
    <DashboardShell title="Results" subtitle="Review marks, feedback and release status." section="admin">
      <section className="space-y-3" aria-label="Markbook">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="Results filters">
          <FormField label="Learner search">
            <TextInput type="search" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Name, grade or school" />
          </FormField>
          <FormField label="Assignment">
            <select className={inputClassName} value={assignmentId} onChange={(event) => setAssignmentId(event.target.value)}>
              <option value="all">All assignments</option>
              {(data?.assignments ?? []).map((assignment) => <option key={assignment.id} value={assignment.id}>{assignment.title}</option>)}
            </select>
          </FormField>
          <FormField label="Class or cohort">
            <select className={inputClassName} value={classId} onChange={(event) => setClassId(event.target.value)}>
              <option value="all">All classes</option>
              {(data?.classes ?? []).map((classRecord) => <option key={classRecord.id} value={classRecord.id}>{classRecord.name}</option>)}
            </select>
          </FormField>
          <FormField label="Status">
            <select className={inputClassName} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="submitted">Needs review</option>
              <option value="marked">Marked</option>
              <option value="returned">Returned</option>
            </select>
          </FormField>
        </div>
        {submissionId ? <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" to="/dashboard/admin/results">Show all results</Link> : null}
        {notice ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p> : null}
        {loading && !data ? <LoadingState title="Loading results" /> : null}
        {error ? <ErrorState title="Results unavailable" description={error} onRetry={reload} /> : null}
        {data ? <>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {summary.totalSubmissions} submissions · {summary.markedSubmissions} marked · {summary.pendingSubmissions} unmarked
            {summary.averageMark != null ? ` · ${summary.averageMark}% average` : ''}
          </p>
          <DataTable
            compact
            rows={rows}
            empty="No submissions match these filters."
            columns={[
              { key: 'student', label: 'Learner', render: (row) => <><p className="font-semibold text-slate-900 dark:text-white">{row.student_name}</p><p className="text-xs">{[row.student_grade, row.student_school].filter(Boolean).join(' · ')}</p></> },
              { key: 'assignment', label: 'Assignment', render: (row) => <><p className="font-semibold text-slate-900 dark:text-white">{row.assignment_title}</p><p className="text-xs">{[row.subject_name, formatDate(row.submitted_at)].join(' · ')}</p></> },
              { key: 'mark', label: 'Mark', render: (row) => row.marks_awarded == null ? '—' : `${row.marks_awarded}%` },
              { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
              { key: 'action', label: 'Action', render: (row) => usesMarkingWorkspace(row) && row.is_latest !== false
                ? <Link className="academy-btn academy-btn-outline" to={`/dashboard/admin/ai-grading?submission=${row.id}`}>Review</Link>
                : <button className="academy-btn academy-btn-outline" type="button" disabled={usesMarkingWorkspace(row)} onClick={() => { setNotice(''); setSelected(row); }}>Edit</button> },
            ]}
          />
        </> : null}
      </section>
      {selected ? <TeachingDialog title="Edit result" onClose={() => setSelected(null)}>
        <MarkEditPanel key={selected.id} row={selected} onSaved={saved} />
      </TeachingDialog> : null}
    </DashboardShell>
  );
}

function MarkEditPanel({ row, onSaved }: { row: AdminMarkbookRow; onSaved: () => Promise<void> }) {
  const initialPrefill = getAiGradingPrefill(row);
  const [marksAwarded, setMarksAwarded] = useState(initialPrefill.marksAwarded ?? '');
  const [feedback, setFeedback] = useState(initialPrefill.feedback ?? '');
  const [rubricScoresJson, setRubricScoresJson] = useState(initialPrefill.rubricScoresJson ?? '{}');
  const [marksReleased, setMarksReleased] = useState(Boolean(row.marks_released));
  const [feedbackReleased, setFeedbackReleased] = useState(Boolean(row.feedback_released));
  const [status, setStatus] = useState<'submitted' | 'marked' | 'returned'>(row.status === 'returned' ? 'returned' : row.status === 'submitted' ? 'submitted' : 'marked');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRow = row;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await markSubmission({ submissionId: selectedRow.id, expectedRevision: selectedRow.revision, marksAwarded, feedback, status, rubricScoresJson, marksReleased, feedbackReleased });
      await onSaved();
    } catch (err) {
      captureAppError(err, {
        featureArea: 'admin',
        action: 'admin_result_release.save_failed',
        role: 'admin',
        metadata: {
          submission_id: selectedRow.id,
          status,
          marks_released: marksReleased,
          feedback_released: feedbackReleased,
        },
      });
      setError(err instanceof Error ? err.message : 'Could not update markbook row.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{selectedRow.student_name} · {selectedRow.assignment_title}</p>
      {initialPrefill.isAiDraft ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          AI-suggested draft{initialPrefill.aiConfidence != null ? ` (confidence ${initialPrefill.aiConfidence}%)` : ''}. Review before releasing.
        </p>
      ) : null}
      <form className="mt-3 grid gap-3" onSubmit={(event) => void submit(event)}>
        <FormField label="Overall percentage (%)" hint="Must be between 0 and 100.">
          <TextInput type="number" min="0" max="100" step="0.01" value={marksAwarded} onChange={(event) => setMarksAwarded(event.target.value)} />
        </FormField>
        <FormField label="Status">
          <select className={inputClassName} value={status} onChange={(event) => setStatus(event.target.value as 'submitted' | 'marked' | 'returned')}>
            <option value="marked">Marked</option>
            <option value="returned">Returned for correction</option>
            <option value="submitted">Under review</option>
          </select>
        </FormField>
        <FormField label="Feedback">
          <TextArea value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Feedback visible to the learner after release rules permit it." />
        </FormField>
        <FormField label="Rubric scores JSON">
          <TextArea value={rubricScoresJson} onChange={(event) => setRubricScoresJson(event.target.value)} placeholder='{"method": 32, "accuracy": 18}' />
        </FormField>
        <div className="grid gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <label className="flex items-center gap-2"><input type="checkbox" checked={marksReleased} onChange={(event) => setMarksReleased(event.target.checked)} /> Release marks to learner</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={feedbackReleased} onChange={(event) => setFeedbackReleased(event.target.checked)} /> Release feedback and rubric to learner</label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy} className="academy-btn academy-btn-primary" type="submit">
            {busy ? 'Saving...' : 'Save mark'}
          </button>
          {error ? <InlineFeedback>Marking or result release failed. {error}</InlineFeedback> : null}
        </div>
      </form>
    </div>
  );
}
