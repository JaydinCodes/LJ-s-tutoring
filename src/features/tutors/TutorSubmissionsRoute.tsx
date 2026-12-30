import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { DataTable } from '../../components/ui/DataTable';
import { FormField, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { toUserFacingError } from '../../lib/utils/errors';
import { useAuth } from '../auth/AuthProvider';
import { AssignmentMarkingWorkspace } from '../assignments/AssignmentMarkingWorkspace';
import { usesMarkingWorkspace } from '../assignments/assignmentMarkingReview';
import { TeachingDialog } from '../assignments/TeachingDialog';
import { TutorSubmissionReviewCard } from './TutorSubmissionReviewCard';
import { loadTutorDashboard } from './tutorDashboardRepository';

export function TutorSubmissionsRoute() {
  return <AssignmentMarkingWorkspace role="tutor" />;
}

export function TutorResultsRoute() {
  const { profile } = useAuth();
  const { data, isPending: loading, error, refetch } = useQuery({
    queryKey: ['tutor-dashboard', profile?.id],
    queryFn: ({ signal }) => loadTutorDashboard(signal),
    refetchInterval: 20_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Awaited<ReturnType<typeof loadTutorDashboard>>['submissions'][number] | null>(null);
  const [notice, setNotice] = useState('');
  const records = data?.submissions.filter((submission) => submission.status === 'marked' || submission.status === 'returned');
  const query = search.trim().toLocaleLowerCase();
  const rows = (records ?? []).filter((submission) =>
    !query || [submission.student_label, submission.assignment_title].some((value) => value?.toLocaleLowerCase().includes(query)),
  );

  async function saved() {
    setSelected((current) => current?.id === selected?.id ? null : current);
    setNotice('Submission review saved.');
    await refetch();
  }

  return (
    <DashboardShell title="Results" subtitle="Review marks, feedback and release status." section="tutor">
      <section className="space-y-3" aria-label="Reviewed submissions">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-full sm:w-72">
            <FormField label="Search submissions"><TextInput type="search" placeholder="Learner or assignment" value={search} onChange={(event) => setSearch(event.target.value)} /></FormField>
          </div>
          <button type="button" className="academy-btn academy-btn-outline" disabled={loading} onClick={() => void refetch()}>Refresh</button>
        </div>
        {notice ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p> : null}
        {loading && !data ? <LoadingState title="Loading submissions" /> : null}
        {error ? <ErrorState title="Submissions unavailable" description={toUserFacingError(error)} onRetry={() => void refetch()} /> : null}
        {data ? <DataTable
          compact
          rows={rows}
          empty={records?.length ? 'No submissions match your search.' : 'No reviewed submissions yet.'}
          columns={[
            { key: 'submission', label: 'Submission', render: (row) => <>
              <span className="block font-semibold text-slate-900 dark:text-white">{row.assignment_title || row.assignment_id}</span>
              <span className="block text-xs">{row.student_label || row.student_id}</span>
            </> },
            { key: 'mark', label: 'Mark', render: (row) => row.marks_awarded == null ? '—' : `${row.marks_awarded}%` },
            { key: 'status', label: 'Status', render: (row) => <>
              <StatusBadge value={row.status} />
              <span className="mt-1 block text-xs">{row.marks_released && row.feedback_released ? 'Released' : row.marks_released ? 'Mark released' : row.feedback_released ? 'Feedback released' : 'Unreleased'}</span>
            </> },
            { key: 'action', label: 'Action', render: (row) => usesMarkingWorkspace(row) && row.is_latest !== false
              ? <Link className="academy-btn academy-btn-outline" to={`/dashboard/tutor/submissions?submission=${row.id}`}>Review</Link>
              : <button type="button" className="academy-btn academy-btn-outline" disabled={usesMarkingWorkspace(row)} onClick={() => { setNotice(''); setSelected(row); }}>Edit</button> },
          ]}
        /> : null}
      </section>
      {selected ? <TeachingDialog title="Edit result" onClose={() => setSelected(null)}>
        <TutorSubmissionReviewCard key={selected.id} submission={selected} onSaved={saved} />
      </TeachingDialog> : null}
    </DashboardShell>
  );
}
