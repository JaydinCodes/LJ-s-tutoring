import { useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { formatDate } from '../../lib/utils/format';
import { actionAreas, loadAdminActionQueues, type ActionArea } from './adminActionCentreRepository';

const pageSize = 8;
const control = 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-academy-navy hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 dark:border-white/20 dark:text-white dark:hover:bg-white/10';

export function AdminActionCentreRoute() {
  return (
    <DashboardShell title="Action centre" subtitle="Review operational exceptions across the portal." section="admin">
      <AdminActionCentre />
    </DashboardShell>
  );
}

function AdminActionCentre() {
  const { data, loading, error, reload } = useAsyncResource(loadAdminActionQueues, []);
  const [area, setArea] = useState<ActionArea | 'all'>('all');
  const [limit, setLimit] = useState(pageSize);
  const unavailable = (data ?? []).filter((queue) => queue.items === null);
  const selected = (data ?? []).filter((queue) => area === 'all' || area === queue.area);
  const items = selected.flatMap((queue) => queue.items ?? []).sort((left, right) =>
    Number(right.urgent) - Number(left.urgent)
    || (left.date ?? '9999').localeCompare(right.date ?? '9999')
    || left.id.localeCompare(right.id),
  );
  const selectedAvailable = selected.some((queue) => queue.items !== null);
  const selectedUnavailable = selected.some((queue) => queue.items === null);

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-slate-900/80" aria-label="Action centre">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold text-academy-navy dark:text-white">Open actions</h2>
          <p className="mt-1 text-sm text-academy-muted">Current work across the portal. Urgent items appear first.</p>
        </div>
        <button type="button" className={control} disabled={loading} onClick={() => void reload()}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh actions
        </button>
      </div>
      <div className="my-4">
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold text-academy-navy dark:text-white">
          Workflow
          <select className={control} value={area} onChange={(event) => {
            setArea(event.target.value as ActionArea | 'all');
            setLimit(pageSize);
          }}>
            <option value="all">All workflows</option>
            {Object.entries(actionAreas).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      {loading ? <p role="status" className="py-3 text-sm text-academy-muted">Checking operational records…</p> : null}
      {!loading && error ? <p role="alert" className="py-3 text-sm text-red-700 dark:text-red-300">Action centre unavailable. Refresh actions to try again.</p> : null}
      {!loading && !error && unavailable.length > 0 ? (
        <p role="status" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          Unavailable workflows: {unavailable.map((queue) => actionAreas[queue.area]).join(', ')}. Refresh actions to try again.
        </p>
      ) : null}
      {!loading && !error && selectedAvailable && !items.length ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-academy-muted dark:border-white/20">
          {selectedUnavailable ? 'No open actions in the available workflows.' : 'No open actions in this view.'}
        </p>
      ) : null}
      {!loading && !error && items.length ? (
        <>
          <p role="status" className="mb-1 text-sm text-academy-muted">
            Showing {Math.min(items.length, limit)} of {items.length} open {items.length === 1 ? 'action' : 'actions'}{selectedUnavailable ? ' in available workflows' : ''}
          </p>
          <ul className="divide-y divide-slate-200 dark:divide-white/10">
            {items.slice(0, limit).map((item) => (
              <li key={item.id} className="grid min-w-0 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0 break-words">
                  <p className="text-sm font-semibold text-academy-navy dark:text-white">{item.context}</p>
                  <p className="mt-1 text-sm text-academy-muted">{item.reason}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-academy-muted">
                    <span className={item.urgent ? 'font-bold text-red-700 dark:text-red-300' : 'font-semibold'}>
                      {item.urgent ? 'Urgent · ' : 'Follow up · '}{item.status}
                    </span>
                    {item.date ? <span>{item.dateLabel} <time dateTime={item.date}>{formatDate(item.date)}</time></span> : <span>Date unavailable</span>}
                  </div>
                </div>
                <Link className={`${control} w-fit`} to={item.to} aria-label={`${item.label} for ${item.context}`}>
                  {item.label} <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          {limit < items.length ? (
            <button type="button" className={control} onClick={() => setLimit((value) => value + pageSize)}>Show more actions</button>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
