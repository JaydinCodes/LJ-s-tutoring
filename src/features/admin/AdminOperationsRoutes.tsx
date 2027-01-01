import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { Card } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { FormField, TextInput } from '../../components/ui/FormField';
import { InlineFeedback, InlineLoadingState, RetryButton } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { formatDate } from '../../lib/utils/format';
import type { PrivacyRequestType } from '../../types/lms';
import {
  approveSession,
  closePrivacyRequest,
  createPrivacyRequest,
  loadApprovalQueue,
  loadAuditEntries,
  loadPrivacyRequests,
  loadRetentionSummary,
  rejectSession,
  sessionApprovalError,
  loadAdminAiGradingQueue,
  type AdminSession,
  type AiGradingQueueItem,
  type AuditEntry,
  type PrivacyRequest,
  requeueAdminAiGradingJob,
} from './adminOperationsRepository';

export function AdminApprovalsRoute() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session');
  const [status, setStatus] = useState('SUBMITTED');
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const params = useMemo(() => {
    const next = new URLSearchParams({ status, page: '1', pageSize: '25', sort: 'date', order: 'desc' });
    if (sessionId) next.set('session', sessionId);
    return next;
  }, [sessionId, status]);
  const { data, loading, error, reload } = useAsyncResource(() => loadApprovalQueue(params), [params]);

  async function runAction(sessionId: string, action: 'approve' | 'reject') {
    if (saving) return;
    const reason = action === 'reject' ? window.prompt('Reason for rejection?') : undefined;
    if (reason === null) return;

    setMessage(null);
    setActionError(null);
    setSaving(true);
    try {
      if (action === 'approve') {
        await approveSession(sessionId);
        setMessage('Session approved.');
      } else {
        await rejectSession(sessionId, reason?.trim() || undefined);
        setMessage('Session rejected.');
      }
      await reload();
    } catch (error) {
      setActionError(sessionApprovalError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardShell title="Approvals" subtitle="Review submitted tutoring sessions." section="admin">
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <FormField label="Status">
            <select className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="SUBMITTED">Submitted</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="DRAFT">Draft</option>
            </select>
          </FormField>
          <button className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white" type="button" onClick={() => void reload()}>Refresh</button>
        </div>
        {sessionId ? <Link className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline" to="/dashboard/admin/approvals">Show all sessions</Link> : null}
        <StatusLine loading={loading} error={error} message={message} onRetry={reload} />
        {actionError ? <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{actionError}</p> : null}
        {data ? (
          <div className="mt-5 space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <Summary label="Total sessions" value={String(data.total || data.items.length)} />
              <Summary label="Submitted" value={String(data.aggregates?.countsByStatus?.SUBMITTED ?? data.items.filter((item) => item.status === 'SUBMITTED').length)} />
              <Summary label="Submitted minutes" value={String(data.aggregates?.totalMinutesSubmitted ?? data.items.reduce((sum, item) => sum + Number(item.duration_minutes || 0), 0))} />
            </div>
            <DataTable<AdminSession>
              rows={data.items}
              empty="No sessions found for this filter."
              columns={[
                { key: 'people', label: 'Session', render: (row) => <span className="font-semibold text-slate-950">{row.tutor_name || 'Tutor'} {'->'} {row.student_name || 'Student'}</span> },
                { key: 'schedule', label: 'Schedule', render: (row) => `${row.date || 'Pending'} ${row.start_time || ''}-${row.end_time || ''}` },
                { key: 'duration', label: 'Duration', render: (row) => `${row.duration_minutes || 0} min` },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
                {
                  key: 'actions',
                  label: 'Actions',
                  render: (row) => row.status === 'SUBMITTED' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {row.date ? <Link className="inline-flex min-h-9 items-center px-2 text-xs font-semibold underline" to={`/dashboard/admin/schedule?${new URLSearchParams({ date: row.date, session: row.id })}`}>Session details</Link> : null}
                      <button className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white" disabled={saving} onClick={() => void runAction(row.id, 'approve')}>Approve</button>
                      <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800" disabled={saving} onClick={() => void runAction(row.id, 'reject')}>Reject</button>
                    </div>
                  ) : 'No action',
                },
              ]}
            />
          </div>
        ) : null}
      </Card>
    </DashboardShell>
  );
}

export function AdminPrivacyRequestsRoute() {
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const { data, loading, error, reload } = useAsyncResource(() => loadPrivacyRequests(status), [status]);

  return (
    <DashboardShell title="Privacy Requests" subtitle="POPIA request intake, export tracking, and closure workflow." section="admin">
      <CreatePrivacyRequestForm onSaved={async () => { setMessage('Privacy request created.'); await reload(); }} />
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <FormField label="Status filter">
            <select className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
            </select>
          </FormField>
          <button className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white" type="button" onClick={() => void reload()}>Refresh</button>
        </div>
        <StatusLine loading={loading} error={error} message={message} onRetry={reload} />
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          {(data?.requests || []).map((request) => (
            <PrivacyRequestCard key={request.id} request={request} onClosed={async () => { setMessage('Privacy request processed.'); await reload(); }} />
          ))}
          {data && !data.requests.length ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No privacy requests found.</p> : null}
        </div>
      </Card>
    </DashboardShell>
  );
}

export function AdminAuditRoute() {
  const [searchParams] = useSearchParams();
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState(() => searchParams.get('entityType')?.slice(0, 100) ?? '');
  const [actor, setActor] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const params = useMemo(() => {
    const next = new URLSearchParams({ page: '1', pageSize: '25' });
    if (action) {
      next.set('action', action);
    }
    if (entityType) {
      next.set('entityType', entityType);
    }
    if (actor) {
      next.set('actor', actor);
    }
    if (dateFrom) {
      next.set('dateFrom', dateFrom);
    }
    if (dateTo) {
      next.set('dateTo', dateTo);
    }
    return next;
  }, [action, actor, dateFrom, dateTo, entityType]);
  const { data, loading, error, reload } = useAsyncResource(() => loadAuditEntries(params), [params]);

  return (
    <DashboardShell title="Audit" subtitle="Immutable audit trail reader for admin actions and operational evidence." section="admin">
      <Card>
        <div className="grid gap-4 lg:grid-cols-5">
          <FormField label="Action">
            <TextInput value={action} onChange={(event) => setAction(event.target.value)} placeholder="submission.marked" />
          </FormField>
          <FormField label="Entity type">
            <TextInput value={entityType} onChange={(event) => setEntityType(event.target.value)} placeholder="assignment_submission" />
          </FormField>
          <FormField label="Actor auth ID">
            <TextInput value={actor} onChange={(event) => setActor(event.target.value)} placeholder="auth user UUID" />
          </FormField>
          <FormField label="From">
            <TextInput type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
          </FormField>
          <FormField label="To">
            <TextInput type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
          </FormField>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white" type="button" onClick={() => void reload()}>Refresh</button>
          <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800" type="button" onClick={() => {
            setAction('');
            setEntityType('');
            setActor('');
            setDateFrom('');
            setDateTo('');
          }}>Clear filters</button>
        </div>
        <StatusLine loading={loading} error={error} onRetry={reload} />
        {data ? (
          <div className="mt-5">
            <DataTable<AuditEntry>
              rows={data.items}
              empty="No audit entries found."
              columns={[
                { key: 'created', label: 'Created', render: (row) => formatDate(row.createdAt) },
                { key: 'action', label: 'Action', render: (row) => <span className="font-semibold text-slate-950">{row.action}</span> },
                { key: 'entity', label: 'Entity', render: (row) => [row.entityType, row.entityId].filter(Boolean).join(':') || 'System' },
                { key: 'actor', label: 'Actor', render: (row) => row.actor?.email || row.actor?.role || 'System' },
                { key: 'correlation', label: 'Correlation', render: (row) => row.correlationId || '-' },
                { key: 'metadata', label: 'Metadata', render: (row) => <span className="font-mono text-xs">{row.metadata ? JSON.stringify(row.metadata) : '{}'}</span> },
              ]}
            />
          </div>
        ) : null}
      </Card>
    </DashboardShell>
  );
}

export function AdminRetentionRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadRetentionSummary, []);

  return (
    <DashboardShell title="Retention" subtitle="Retention policy visibility and cleanup eligibility summary." section="admin">
      <Card>
        <StatusLine loading={loading} error={error} onRetry={reload} />
        {data ? (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-3">
              {Object.entries(data.eligible).map(([key, value]) => <Summary key={key} label={labelize(key)} value={String(value)} />)}
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              <JsonPanel title="Cutoffs" data={data.cutoffs} />
              <JsonPanel title="Latest event" data={data.latestEvent || { status: 'No retention event recorded' }} />
            </div>
          </div>
        ) : null}
      </Card>
    </DashboardShell>
  );
}

export function AdminAiGradingRoute() {
  const [message, setMessage] = useState<string | null>(null);
  const { data, loading, error, reload } = useAsyncResource(loadAdminAiGradingQueue, []);

  async function requeue(item: AiGradingQueueItem) {
    const reason = window.prompt('Why is this job safe to retry?', 'Provider recovered') ?? '';
    if (!reason.trim()) return;

    setMessage(null);
    try {
      const requeued = await requeueAdminAiGradingJob(item.submission_id, reason);
      setMessage(requeued ? 'Job requeued for a fresh, bounded retry cycle.' : 'This job is no longer dead-lettered. The queue was refreshed.');
      await reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not requeue the AI grading job.');
    }
  }

  const counts = (data || []).reduce<Record<string, number>>((result, item) => {
    result[item.status] = (result[item.status] || 0) + 1;
    return result;
  }, {});

  return (
    <DashboardShell title="AI Marking" subtitle="Monitor draft marking jobs and retry failures." section="admin">
      <section className="space-y-3" aria-label="AI marking jobs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
            {[['pending', 'Pending'], ['in_progress', 'In progress'], ['failed', 'Failed'], ['dead_lettered', 'Needs retry']].map(([status, label]) => (
              <div key={status} className="flex items-center gap-1.5">
                <dt>{label}</dt>
                <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{counts[status] ?? 0}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            <Link to="/dashboard/admin/ai-grading" className="academy-btn academy-btn-outline">Review queue</Link>
            <button className="academy-btn academy-btn-outline" type="button" disabled={loading} onClick={() => void reload()}>Refresh</button>
          </div>
        </div>
        <StatusLine loading={loading} error={error} message={message} onRetry={reload} />
        {data ? (
            <DataTable<AiGradingQueueItem>
              compact
              rows={data}
              empty="No AI marking jobs need attention."
              columns={[
                { key: 'submission', label: 'Submission', render: (row) => <>
                  <span className="block max-w-40 break-all font-mono text-xs text-slate-800 dark:text-slate-200 sm:max-w-none">{row.submission_id}</span>
                  {row.last_error ? <span className="mt-1 block max-w-xs break-words text-xs">{row.last_error}</span> : null}
                </> },
                { key: 'status', label: 'Status', render: (row) => <>
                  <StatusBadge value={row.status} />
                  <span className="mt-1 block text-xs">Attempts {row.attempts}</span>
                  {row.available_at ? <span className="block whitespace-nowrap text-xs">Next {formatDate(row.available_at)}</span> : null}
                </> },
                {
                  key: 'action',
                  label: 'Action',
                  render: (row) => row.status === 'dead_lettered' ? (
                    <button className="academy-btn academy-btn-outline" type="button" onClick={() => void requeue(row)}>Requeue</button>
                  ) : 'Automatic',
                },
              ]}
            />
        ) : null}
      </section>
    </DashboardShell>
  );
}

const governanceWorkflows = [
  { to: '/dashboard/admin/audit', label: 'Audit trail', description: 'Review recorded actions and filter the audit history.' },
  { to: '/dashboard/admin/privacy-requests', label: 'Privacy requests', description: 'Record and process requests to access, correct or erase personal information.' },
  { to: '/dashboard/admin/retention', label: 'Retention', description: 'Review eligible records and the latest cleanup activity.' },
];

export function AdminOpsRunbookRoute() {
  return (
    <DashboardShell title="Operations runbook" subtitle="Choose the workflow for the task you need to complete." section="admin">
      <Card className="mb-4 space-y-2">
        <h2 className="text-lg font-semibold">Production service health</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Check the latest public service probes and open incidents. Use the incident runbook to verify signed-in workflows and worker queues.
        </p>
        <ul className="flex flex-wrap gap-x-5 text-sm">
          <li><a className="inline-flex min-h-11 items-center underline" href="https://github.com/JaydinCodes/LJ-s-tutoring/actions/workflows/uptime-check.yml">Latest uptime checks</a></li>
          <li><a className="inline-flex min-h-11 items-center underline" href="https://github.com/JaydinCodes/LJ-s-tutoring/issues?q=is%3Aissue+is%3Aopen+%22Uptime+check+failed%22+in%3Atitle">Open uptime incidents</a></li>
          <li><a className="inline-flex min-h-11 items-center underline" href="https://github.com/JaydinCodes/LJ-s-tutoring/blob/main/docs/operations/INCIDENT_RUNBOOK.md">Incident response and recovery</a></li>
        </ul>
      </Card>
      <Card>
        <ul className="grid gap-3 md:grid-cols-3">
          {governanceWorkflows.map(({ to, label, description }) => (
            <li key={to} className="rounded-lg border border-slate-200 p-4 dark:border-white/15">
              <Link to={to} className="inline-flex min-h-11 items-center font-semibold text-brand-aegean underline dark:text-brand-gold">{label}</Link>
              <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>
            </li>
          ))}
        </ul>
      </Card>
    </DashboardShell>
  );
}

function CreatePrivacyRequestForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const [requestType, setRequestType] = useState<PrivacyRequestType>('access');
  const [subjectId, setSubjectId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await createPrivacyRequest({ requestType, subjectId, reason: reason || undefined });
      setSubjectId('');
      setReason('');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create privacy request.');
    }
  }

  return (
    <Card>
      <h2 className="text-xl font-semibold text-slate-950">Create privacy request</h2>
      <p className="mt-1 text-sm text-slate-600">Student subjects only -- there is no tutor-subject request path.</p>
      <form className="mt-4 grid gap-4 lg:grid-cols-2" onSubmit={(event) => void submit(event)}>
        <FormField label="Request type">
          <select className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950" value={requestType} onChange={(event) => setRequestType(event.target.value as PrivacyRequestType)}>
            <option value="access">Export (access)</option>
            <option value="correction">Correction</option>
            <option value="deletion">Deletion</option>
          </select>
        </FormField>
        <FormField label="Student ID"><TextInput required value={subjectId} onChange={(event) => setSubjectId(event.target.value)} /></FormField>
        <FormField label="Reason"><TextInput value={reason} onChange={(event) => setReason(event.target.value)} /></FormField>
        <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
          <button className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white" type="submit">Create request</button>
          {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}
        </div>
      </form>
    </Card>
  );
}

function PrivacyRequestCard({ request, onClosed }: { request: PrivacyRequest; onClosed: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function process() {
    if (request.request_type === 'deletion') {
      const confirmed = window.confirm(
        'Permanently delete this learner account and erase their personal data? This action cannot be undone.',
      );
      if (!confirmed) return;
    }

    setBusy(true);
    setError(null);
    try {
      await closePrivacyRequest(request.id, request.request_type);
      await onClosed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process privacy request.');
    } finally {
      setBusy(false);
    }
  }

  const isDeletion = request.request_type === 'deletion';
  const deletionStage = (request.processing_state || 'queued').replace(/_/g, ' ');

  return (
    <article className="rounded-lg border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-950">{request.request_type}</h3>
          <p className="mt-1 break-all text-sm text-slate-600">{request.subject_student_name || request.subject_student_id || 'Deleted learner'}</p>
        </div>
        <StatusBadge value={request.status} />
      </div>
      <p className="mt-3 text-sm text-slate-600">Created {formatDate(request.created_at)}. {request.reason || 'No reason supplied.'}</p>
      {isDeletion ? (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          <p><span className="font-semibold">Deletion stage:</span> {deletionStage}</p>
          {typeof request.storage_files_removed === 'number' && request.storage_files_removed > 0 ? (
            <p className="mt-1">Storage files removed: {request.storage_files_removed}</p>
          ) : null}
          {request.last_error ? (
            <p className="mt-1 font-semibold text-red-700">Last worker error: {request.last_error}</p>
          ) : null}
        </div>
      ) : null}
      {request.status !== 'approved' ? (
        <div className="mt-4 grid gap-3">
          <p className="text-sm text-slate-600">
            {isDeletion
              ? 'Deletion runs through the trusted worker. The request stays pending until Auth, Storage, database erasure, and the compliance receipt all complete.'
              : 'Processing runs the export or correction action immediately.'}
          </p>
          <button disabled={busy} className="w-fit rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" type="button" onClick={() => void process()}>
            {busy
              ? (isDeletion ? 'Deleting learner data...' : 'Processing...')
              : (isDeletion && request.last_error ? 'Retry deletion' : isDeletion ? 'Process deletion' : 'Process request')}
          </button>
          {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}
        </div>
      ) : (
        <JsonPanel title="Result" data={request.result} />
      )}
    </article>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-950">{value.startsWith('R') ? value : value}</p>
    </div>
  );
}

function JsonPanel({ title, data }: { title: string; data: unknown }) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
      <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-slate-950 p-4 text-xs leading-5 text-white">{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}

function StatusLine({ loading, error, message, onRetry }: { loading: boolean; error?: string | null; message?: string | null; onRetry: () => Promise<void> }) {
  if (loading) {
    return <InlineLoadingState label="Loading operational data..." />;
  }
  if (error) {
    return (
      <div className="mt-4 space-y-3">
        <InlineFeedback>{error}</InlineFeedback>
        <RetryButton onRetry={() => void onRetry()} />
      </div>
    );
  }
  return message ? <p className="mt-4 text-sm font-semibold text-emerald-700">{message}</p> : null;
}

function labelize(value: string) {
  return value.replace(/([A-Z])/g, ' $1').replace(/^./, (char) => char.toUpperCase());
}
