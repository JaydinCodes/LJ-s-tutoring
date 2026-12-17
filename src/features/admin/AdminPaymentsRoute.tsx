import { useState, type FormEvent } from 'react';
import { Download, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import {
  exportFinanceEntries, financeDate, formatZar, loadFinanceEntries,
  type FinanceEntry, type FinanceFilters, type FinanceKind,
} from './adminFinanceRepository';
import { FinanceActionDialog, financePrimary, financeSecondary, type FinanceDialogTarget } from './FinanceActionDialog';
import { FinanceOverview, financePanel } from './FinanceOverview';

const views = {
  billing: { title: 'Student billing', statuses: ['pending', 'partial', 'overdue', 'paid', 'voided'], date: 'Due or billing date' },
  receipts: { title: 'Payment history', statuses: ['received', 'legacy', 'reversed', 'reversal'], date: 'Receipt date' },
  payouts: { title: 'Tutor payouts', statuses: ['pending', 'paid', 'overdue', 'voided'], date: 'Payment or recording date' },
  expenses: { title: 'Operating expenses', statuses: ['recorded', 'voided'], date: 'Expense date' },
};
const financeKinds = Object.keys(views) as FinanceKind[];
const createActions: Partial<Record<FinanceKind, { label: string; action: FinanceDialogTarget['action'] }>> = {
  billing: { label: 'Add student bill', action: 'create_charge' },
  payouts: { label: 'Add tutor payout', action: 'create_payout' },
  expenses: { label: 'Record expense', action: 'create_expense' },
};
const pageSize = 25;

export function AdminPaymentsRoute() {
  const [params, setParams] = useSearchParams();
  const paramView = params.get('view');
  const kind = financeKinds.find((view) => view === paramView) ?? 'billing';
  const chargeId = params.get('charge');
  const charge = kind === 'receipts' && chargeId && /^[a-f0-9-]{36}$/i.test(chargeId) ? chargeId : null;
  const rawStatus = params.get('status') ?? '';
  const status = views[kind].statuses.includes(rawStatus) ? rawStatus : '';
  const [revision, reloadFinance] = useState(0);
  const [target, setTarget] = useState<FinanceDialogTarget>();
  const [message, setMessage] = useState('');

  return (
    <DashboardShell title="Finance" subtitle="Manage bills, payments, tutor payouts and business expenses." section="admin">
      <FinanceOverview revision={revision} />
      {message ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{message}</p> : null}
      <section className={financePanel}>
        <nav aria-label="Finance records" className="flex flex-wrap gap-x-5 border-b border-slate-200 px-4 dark:border-white/10">
          {financeKinds.map((view) => (
            <button key={view} type="button" aria-current={view === kind ? 'page' : undefined} onClick={() => { setParams({ view }); setMessage(''); }}
              className={`min-h-11 border-b-2 py-2 text-sm font-semibold ${view === kind ? 'border-academy-aegean text-academy-navy dark:border-academy-gold dark:text-white' : 'border-transparent text-academy-muted hover:text-academy-navy dark:hover:text-white'}`}>
              {views[view].title}
            </button>
          ))}
        </nav>
        <FinanceRecords key={`${kind}-${status}-${charge ?? ''}`} kind={kind} charge={charge} status={status} revision={revision} onAction={setTarget} />
      </section>
      {target ? (
        <FinanceActionDialog target={target} onClose={() => setTarget(undefined)} onSaved={(feedback) => {
          setTarget(undefined);
          setMessage(feedback);
          reloadFinance((value) => value + 1);
        }} />
      ) : null}
    </DashboardShell>
  );
}

function FinanceRecords({ kind, charge, status, revision, onAction }: {
  kind: FinanceKind; charge: string | null; status: string; revision: number;
  onAction: (target: FinanceDialogTarget) => void;
}) {
  const [filters, setFilters] = useState<FinanceFilters>({ kind, charge, status, search: '', from: '', to: '' });
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const { data, loading, error, reload } = useAsyncResource(
    () => loadFinanceEntries(filters, page * pageSize, pageSize), [filters, page, revision],
  );
  const create = createActions[kind];
  const config = views[kind];
  const rows = loading || error ? [] : data?.rows ?? [];

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from = String(form.get('from') ?? '');
    const to = String(form.get('to') ?? '');
    if (from && to && from > to) {
      setFeedback('The end date must be on or after the start date.');
      return;
    }
    setFeedback('');
    setPage(0);
    setFilters({ kind, charge, from, to, search: String(form.get('search') ?? ''), status: String(form.get('status') ?? '') });
  }

  async function exportCsv() {
    setExporting(true);
    setFeedback('');
    try {
      await exportFinanceEntries(filters);
    } catch {
      setFeedback('The export could not be downloaded. Try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">{charge ? 'Bill payment history' : config.title}</h2>
        <div className="flex flex-wrap gap-2">
          {charge ? <Link className={financeSecondary} to="/dashboard/admin/payments?view=billing">Back to billing</Link> : null}
          {kind === 'billing' ? <Link className={financeSecondary} to="/dashboard/admin/invoices">Student invoices</Link> : null}
          {kind === 'payouts' ? <Link className={financeSecondary} to="/dashboard/admin/payroll">Weekly payroll</Link> : null}
          <button className={financeSecondary} type="button" disabled={exporting || loading || Boolean(error) || !data?.total} onClick={() => void exportCsv()}>
            <Download aria-hidden="true" size={16} />{exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          {create ? <button className={financePrimary} type="button" onClick={() => onAction({ action: create.action })}><Plus aria-hidden="true" size={16} />{create.label}</button> : null}
        </div>
      </div>
      <form className="my-4 flex flex-wrap items-end gap-2" onSubmit={applyFilters}>
        <div className="min-w-40 flex-1">
          <FormField label="Search records"><TextInput name="search" type="search" maxLength={100} placeholder="Name, reference or ID" /></FormField>
        </div>
        <FormField label="Status">
          <select aria-label="Status" className={`${inputClassName} capitalize`} name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {config.statuses.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </FormField>
        <FormField label={`${config.date} from`}><TextInput name="from" type="date" min="1900-01-01" max="9999-12-31" /></FormField>
        <FormField label={`${config.date} to`}><TextInput name="to" type="date" min="1900-01-01" max="9999-12-31" /></FormField>
        <button className={financeSecondary} type="submit">Filter records</button>
        <button className={financeSecondary} type="reset" onClick={() => {
          setPage(0); setFeedback(''); setFilters({ kind, charge, status, search: '', from: '', to: '' });
        }}>Reset</button>
      </form>
      {feedback ? <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">{feedback}</p> : null}
      {loading ? <LoadingState title="Loading finance records" /> : null}
      {error ? <ErrorState title="Finance records unavailable" description={error} onRetry={() => void reload()} /> : null}
      {!loading && !error ? (
        <>
          {rows.length ? <FinanceTable rows={rows} kind={kind} onAction={onAction} /> : (
            <p className="border-y border-slate-200 py-5 text-sm text-academy-muted dark:border-white/10">No matching records.</p>
          )}
          {data && (data.total > pageSize || page > 0) ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-academy-muted">{rows.length ? `${page * pageSize + 1}–${page * pageSize + rows.length} of ${data.total}` : `${data.total} records`}</p>
              <div className="flex gap-2">
                <button type="button" className={financeSecondary} disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
                <button type="button" className={financeSecondary} disabled={(page + 1) * pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function FinanceTable({ rows, kind, onAction }: {
  rows: FinanceEntry[]; kind: FinanceKind; onAction: (target: FinanceDialogTarget) => void;
}) {
  const billing = kind === 'billing';
  return (
    // Make the horizontally scrollable table keyboard-accessible.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10" role="region" tabIndex={0} aria-label={views[kind].title}>
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
          <tr>
            {[kind === 'expenses' ? 'Category' : 'Account', views[kind].date, 'Amount (ZAR)', ...(billing ? ['Received', 'Balance'] : []), 'Status', 'Actions']
              .map((column) => <th key={column} scope="col" className="whitespace-nowrap px-3 py-2.5">{column}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-academy-navy dark:divide-white/10 dark:text-white">
          {rows.map((row) => (
            <tr key={row.id} className="align-top">
              <th scope="row" className="min-w-36 px-3 py-2.5 font-semibold">
                {row.label || 'Account unavailable'}
                {row.detail ? <span className="mt-0.5 block break-words text-xs font-normal text-academy-muted">{row.detail}</span> : null}
                {row.notes ? <span className="mt-1 block max-w-56 break-words text-xs font-normal text-academy-muted">{row.notes}</span> : null}
              </th>
              <td className="whitespace-nowrap px-3 py-2.5">{financeDate(row.entry_date)}</td>
              <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatZar(row.amount ?? 0)}</td>
              {billing ? <>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatZar(row.received ?? 0)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums">{formatZar(row.balance ?? 0)}</td>
              </> : null}
              <td className="px-3 py-2.5"><StatusBadge value={row.status ?? 'unknown'} /></td>
              <td className="px-3 py-1"><FinanceRowActions row={row} kind={kind} onAction={onAction} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FinanceRowActions({ row, kind, onAction }: {
  row: FinanceEntry; kind: FinanceKind; onAction: (target: FinanceDialogTarget) => void;
}) {
  if (!row.id) return null;
  const target = { id: row.id, label: row.label, date: row.entry_date, balance: row.balance };
  const actionClass = 'inline-flex min-h-10 items-center whitespace-nowrap px-2 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold';
  const button = (label: string, action: FinanceDialogTarget['action']) => (
    <button className={actionClass} type="button" onClick={() => onAction({ ...target, action })}>{label}</button>
  );
  return (
    <div className="flex flex-wrap gap-x-1">
      {kind === 'billing' ? <>
        {Number(row.balance) > 0 && button('Record payment', 'record_receipt')}
        <Link className={actionClass} to={`?view=receipts&charge=${row.id}`}>History</Link>
        {row.status !== 'voided' && row.status !== 'paid' && !row.received && button('Void', 'void_charge')}
      </> : null}
      {kind === 'receipts' && (row.status === 'received' || row.status === 'legacy') && row.entry_date && Number(row.amount) > 0 ? button('Reverse', 'reverse_receipt') : null}
      {kind === 'payouts' && row.status !== 'voided' ? <>
        {row.status !== 'paid' && Number(row.amount) > 0 && button('Mark paid', 'settle_payout')}
        {(row.status !== 'paid' || row.entry_date) && button('Void', 'void_payout')}
      </> : null}
      {kind === 'expenses' && row.status === 'recorded' ? button('Void', 'void_expense') : null}
    </div>
  );
}
