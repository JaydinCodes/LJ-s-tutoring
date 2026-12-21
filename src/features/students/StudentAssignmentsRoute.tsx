import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorState, PageShell, SkeletonCard } from '../../components/dashboard/DashboardDesignSystem';
import { formatDate } from '../../lib/utils/format';
import type { Assignment, AssignmentSubmission } from '../../types/lms';
import { calculateAssignmentStatus, type AssignmentLifecycleStatus } from '../assignments/assignmentStatus';
import { normalizeStudentData } from './studentData';
import { useStudentDashboardQuery } from './studentQueries';

type AssignmentFilter = 'all' | 'todo' | 'submitted' | 'graded';

type AssignmentRow = {
  assignment: Assignment;
  submission?: AssignmentSubmission;
  status: AssignmentLifecycleStatus;
};

const PAGE_SIZE = 10;
const deadlineTime = new Intl.DateTimeFormat('en-ZA', { timeStyle: 'short' });

function statusGroup(status: AssignmentLifecycleStatus): AssignmentFilter {
  if (status === 'closed' || status === 'archived' || status === 'draft') return 'all';
  if (status === 'marked') return 'graded';
  if (status === 'submitted' || status === 'under_review' || status === 'late_submitted') return 'submitted';
  return 'todo';
}

function displayStatus(status: AssignmentLifecycleStatus): string {
  if (status === 'marked') return 'Returned';
  if (status === 'returned_for_correction') return 'Correction required';
  if (status === 'missing') return 'Overdue';
  if (status === 'due_soon') return 'Due soon';
  if (status === 'late_submitted') return 'Submitted late';
  if (status === 'under_review' || status === 'submitted') return 'Submitted';
  if (status === 'closed' || status === 'archived') return 'Closed';
  return 'Not submitted';
}

function statusTone(status: AssignmentLifecycleStatus): string {
  if (status === 'marked') return 'text-emerald-700 dark:text-emerald-300';
  if (status === 'returned_for_correction' || status === 'missing') return 'text-red-700 dark:text-red-300';
  if (statusGroup(status) === 'submitted') return 'text-academy-aegean dark:text-sky-300';
  return 'text-academy-ink dark:text-slate-200';
}

function formatDateCell(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : formatDate(value);
}

function isVisible(assignment: Assignment) {
  // Only staff can access drafts. Closed work remains in All for historical review.
  return assignment.status !== 'draft';
}

export function StudentAssignmentsRoute() {
  const { data, loading, error, refetching, reload } = useStudentDashboardQuery(true);
  const normalized = useMemo(() => data ? normalizeStudentData(data) : null, [data]);
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get('view');
  const activeFilter: AssignmentFilter =
    raw === 'due' ? 'todo' : raw === 'marked' ? 'graded' :
      raw === 'todo' || raw === 'submitted' || raw === 'graded' ? raw : 'all';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const rows = useMemo<AssignmentRow[]>(() => {
    if (!normalized) return [];
    return [...normalized.assignmentsById.values()]
      .filter(isVisible)
      .map((assignment) => {
        const submission = normalized.submissionsByAssignmentId.get(assignment.id);
        return { assignment, submission, status: calculateAssignmentStatus({ assignment, submission }) };
      })
      .sort((a, b) =>
        new Date(b.assignment.created_at).getTime() - new Date(a.assignment.created_at).getTime()
        || a.assignment.title.localeCompare(b.assignment.title),
      );
  }, [normalized]);

  const query = search.trim().toLocaleLowerCase();
  const visible = rows.filter(({ assignment, status }) =>
    (activeFilter === 'all' || statusGroup(status) === activeFilter)
    && [assignment.title, assignment.subject, assignment.grade]
      .some((value) => (value || '').toLocaleLowerCase().includes(query)),
  );
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function changeFilter(value: string) {
    const filter = value as AssignmentFilter;
    if (!['all', 'todo', 'submitted', 'graded'].includes(filter)) return;
    setPage(1);
    setSearchParams(filter === 'all' ? {} : { view: filter });
  }

  return (
    <PageShell
      title="Assignments"
      subtitle="Select an assignment to view details, submit work or review feedback."
      section="student"
      identity={data ? { name: data.profile.name, meta: data.profile.grade || 'Student' } : undefined}
    >
      {refetching ? <p className="mb-3 text-sm text-academy-aegean" role="status">Refreshing assignments…</p> : null}
      {loading ? <SkeletonCard /> : null}
      {error ? <ErrorState title="Assignments unavailable" description={error} onRetry={() => void reload()} /> : null}
      {normalized ? (
        <div className="student-queue">
          <div className="queue-tools">
            <label>
              <span>Search</span>
              <input
                type="search"
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                placeholder="Assignment title or subject"
              />
            </label>
            <label>
              <span>View</span>
              <select
                aria-label="View assignments"
                value={activeFilter}
                onChange={(event) => changeFilter(event.target.value)}
              >
                <option value="all">All</option>
                <option value="todo">Not submitted</option>
                <option value="submitted">Submitted</option>
                <option value="graded">Returned / graded</option>
              </select>
            </label>
          </div>

          <div className="queue-list">
            <table aria-label="Assignments">
              <thead>
                <tr>
                  <th scope="col">Assignment Title</th>
                  <th scope="col">Status</th>
                  <th scope="col" title="Date the assignment was created">Posted</th>
                  <th scope="col">Due Date</th>
                  <th scope="col">Submitted Date</th>
                  <th scope="col">Grade</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map(({ assignment, submission, status }) => (
                  <tr key={assignment.id}>
                    <td className="queue-title">
                      <Link to={`/dashboard/student/assignments/${assignment.id}`}>{assignment.title}</Link>
                      {assignment.subject && <small>{assignment.subject}</small>}
                    </td>
                    <td className={`queue-status ${statusTone(status)}`}>
                      {displayStatus(status)}{submission?.is_late && status !== 'late_submitted' && ' · Late'}
                    </td>
                    <td data-label="Posted">{formatDateCell(assignment.created_at)}</td>
                    <td data-label="Due">
                      {formatDateCell(assignment.due_date)}
                      {assignment.due_date && Number.isFinite(Date.parse(assignment.due_date))
                        ? <small>{deadlineTime.format(new Date(assignment.due_date))}</small> : null}
                    </td>
                    <td data-label="Submitted">{formatDateCell(submission?.submitted_at)}</td>
                    <td data-label="Grade">
                      {submission?.marks_released && submission.marks_awarded != null ? `${submission.marks_awarded}%` : '—'}
                    </td>
                  </tr>
                ))}
                {!pageRows.length && (
                  <tr><td className="queue-empty" colSpan={6}>
                    {rows.length === 0 ? 'No assignments yet. Published assignments will appear here.' : 'No assignments match your search or filter.'}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-academy-muted">
            <span>{visible.length ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, visible.length)} of ${visible.length}` : '0 assignments'}</span>
            {totalPages > 1 ? (
              <nav aria-label="Assignment pages" className="flex items-center gap-2">
                <button className="min-h-10 rounded border border-[#d9d2c5] px-3 disabled:opacity-40 dark:border-white/20" disabled={currentPage <= 1} type="button" onClick={() => setPage(currentPage - 1)}>Previous</button>
                <span>Page {currentPage} of {totalPages}</span>
                <button className="min-h-10 rounded border border-[#d9d2c5] px-3 disabled:opacity-40 dark:border-white/20" disabled={currentPage >= totalPages} type="button" onClick={() => setPage(currentPage + 1)}>Next</button>
              </nav>
            ) : null}
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}
