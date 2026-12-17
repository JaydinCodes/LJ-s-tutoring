import { useState } from 'react';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { DataTable } from '../../components/ui/DataTable';
import { FormField, inputClassName, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { AssignmentDistributionForm } from '../assignments/AssignmentDistributionForm';
import { loadAssignmentWorkspace, type AssignmentDistribution, type AssignmentStaffRole } from '../assignments/assignmentDistributionRepository';
import { TeachingDialog } from '../assignments/TeachingDialog';

const deadlineFormat = new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });

export function AdminAssignmentsRoute() {
  return <AssignmentWorkspace role="admin" />;
}

export function AssignmentWorkspace({ role }: { role: AssignmentStaffRole }) {
  const { data, loading, error, reload } = useAsyncResource(() => loadAssignmentWorkspace(role), [role]);
  const [editing, setEditing] = useState<AssignmentDistribution | 'new' | null>(null);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const query = search.trim().toLocaleLowerCase();
  const rows = (data?.assignments ?? []).filter((assignment) =>
    (status === 'all' || assignment.status === status)
    && [assignment.title, assignment.subject, assignment.grade].some((value) => (value ?? '').toLocaleLowerCase().includes(query)),
  );

  function openEditor(next: AssignmentDistribution | 'new') {
    setNotice('');
    setEditing(next);
  }

  async function saved(message: string) {
    setEditing((current) => current === editing ? null : current);
    setNotice(message);
    await reload();
  }

  return (
    <DashboardShell title="Assignments" subtitle="Create, distribute and track learner work." section={role}>
      <section className="space-y-3" aria-label="Assignment library">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-[minmax(12rem,1fr)_auto]">
            <FormField label="Search assignments">
              <TextInput type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, subject or grade" />
            </FormField>
            <FormField label="Status">
              <select className={inputClassName} value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
            </FormField>
          </div>
          <button type="button" className="academy-btn academy-btn-primary" disabled={!data?.organizations.length} onClick={() => openEditor('new')}>Create assignment</button>
        </div>
        {notice ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p> : null}
        {loading && !data ? <LoadingState title="Loading assignments" /> : null}
        {error ? <ErrorState title="Assignments unavailable" description={error} onRetry={reload} /> : null}
        {data ? <DataTable
          compact
          rows={rows}
          empty={data.assignments.length ? 'No assignments match these filters.' : 'No assignments yet.'}
          columns={[
            { key: 'title', label: 'Assignment', render: (row) => <>
              <span className="block font-semibold text-slate-900 dark:text-white">{row.title || row.id}</span>
              <span className="text-xs">{[row.subject, row.grade, row.total_marks ? `${row.total_marks} marks` : ''].filter(Boolean).join(' / ')}</span>
            </> },
            { key: 'due', label: 'Deadline', render: (row) => row.due_date ? deadlineFormat.format(new Date(row.due_date)) : 'None' },
            { key: 'submissions', label: 'Submissions', render: (row) => <span className="tabular-nums">{row.submissionCount}</span> },
            { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status || 'draft'} /> },
            { key: 'action', label: 'Action', render: (row) => <button type="button" className="academy-btn academy-btn-outline" onClick={() => openEditor(row)}>Manage</button> },
          ]}
        /> : null}
      </section>
      {editing && data ? <TeachingDialog title={editing === 'new' ? 'Create assignment' : 'Manage assignment'} onClose={() => setEditing(null)}>
        <AssignmentDistributionForm assignment={editing === 'new' ? undefined : editing} workspace={data} role={role} onSaved={saved} refresh={reload} />
      </TeachingDialog> : null}
    </DashboardShell>
  );
}
