import { useState, type FormEvent } from 'react';
import { Download, ScrollText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FormField, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { downloadFinanceCsv, financeToday, formatZar, loadFinanceReport, type FinanceReport } from './adminFinanceRepository';
import { financeSecondary } from './FinanceActionDialog';

const monthLabel = new Intl.DateTimeFormat('en-ZA', { month: 'short', year: 'numeric', timeZone: 'UTC' });
export const financePanel = 'min-w-0 rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900';

export function FinanceOverview({ revision }: { revision: number }) {
  const today = financeToday();
  const [range, setRange] = useState({ from: `${today.slice(0, 7)}-01`, to: today });
  const { data, loading, error, reload } = useAsyncResource(
    () => loadFinanceReport(range.from, range.to), [range.from, range.to, revision],
  );
  const rows = loading || error ? [] : data ?? [];
  const last = rows.at(-1);

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setRange({ from: String(form.get('from')), to: String(form.get('to')) });
  }

  function exportReport() {
    downloadFinanceCsv(`finance-summary-${range.from}-${range.to}.csv`, [
      ['Month', 'Period start', 'Period end', 'Revenue (ZAR)', 'Tutor payouts (ZAR)', 'Operating expenses (ZAR)', 'Total expenses (ZAR)', 'Cash profit (ZAR)', 'Outstanding at period end (ZAR)', 'Overdue at period end (ZAR)', 'Overdue bills', 'Undated receipts', 'Undated payouts'],
      ...rows.map((row) => {
        const monthEnd = new Date(`${row.month}T00:00:00Z`);
        monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
        const end = monthEnd.toISOString().slice(0, 10);
        return [row.month.slice(0, 7), row.month < range.from ? range.from : row.month, end > range.to ? range.to : end,
          row.revenue, row.payroll, row.operating_expenses, row.expenses, row.profit, row.outstanding, row.overdue,
          row.overdue_count, row.undated_receipts, row.undated_payouts];
      }),
    ]);
  }

  return (
    <section aria-labelledby="finance-overview-title" className={`${financePanel} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="finance-overview-title" className="font-display text-xl font-semibold text-academy-navy dark:text-white">Financial overview</h2>
          <p className="mt-1 text-sm text-academy-muted">Cash activity in the selected period and balances at its end.</p>
        </div>
        <Link className={financeSecondary} to="/dashboard/admin/audit?entityType=finance"><ScrollText size={16} aria-hidden="true" />Finance audit log</Link>
      </div>
      <form onSubmit={applyRange} className="mt-3 flex flex-wrap items-end gap-2">
          <FormField label="Report from"><TextInput name="from" type="date" min="1900-01-01" max={today} required defaultValue={range.from} /></FormField>
          <FormField label="Report to"><TextInput name="to" type="date" min="1900-01-01" max={today} required defaultValue={range.to} /></FormField>
          <button type="submit" className={financeSecondary}>Apply dates</button>
          <button type="button" className={financeSecondary} disabled={!last} onClick={exportReport}><Download size={16} aria-hidden="true" />Report CSV</button>
      </form>
      {loading ? <LoadingState title="Loading financial overview" /> : null}
      {error ? <ErrorState title="Financial overview unavailable" description={error === 'finance_invalid_range' ? 'Choose a range of up to 24 months, ending no later than today.' : error} onRetry={() => void reload()} /> : null}
      {last ? (
        <>
          <FinanceTotals rows={rows} />
          {last.undated_receipts || last.undated_payouts ? (
            <p className="mt-3 text-sm text-academy-muted">Cash totals exclude {last.undated_receipts} legacy receipts and {last.undated_payouts} payouts without a recorded date.</p>
          ) : null}
          <details open={rows.length > 1} className="mt-4 border-t border-slate-200 pt-3 dark:border-white/10">
            <summary className="cursor-pointer text-sm font-semibold text-academy-navy dark:text-white">Monthly breakdown</summary>
            <MonthlyBreakdown rows={rows} />
          </details>
        </>
      ) : null}
    </section>
  );
}

function sumCash(rows: FinanceReport[], key: 'revenue' | 'expenses' | 'profit') {
  return rows.reduce((cents, row) => cents + Math.round(row[key] * 100), 0) / 100;
}

export function FinanceTotals({ rows }: { rows: FinanceReport[] }) {
  const last = rows.at(-1);
  if (!last) return null;
  const metrics = [
    ['Revenue', sumCash(rows, 'revenue')],
    ['Expenses', sumCash(rows, 'expenses')],
    ['Cash profit', sumCash(rows, 'profit')],
    ['Outstanding', last.outstanding],
    ['Overdue', last.overdue],
  ] as const;
  return (
    <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3 xl:grid-cols-5 dark:border-white/10 dark:bg-white/10">
      {metrics.map(([label, amount]) => (
        <div key={label} className="min-w-0 bg-slate-50 px-3 py-3 dark:bg-slate-900">
          <dt className="text-xs font-semibold text-academy-muted">{label}</dt>
          <dd className={`mt-1 break-words text-base font-semibold tabular-nums sm:text-lg ${amount < 0 || (label === 'Overdue' && amount > 0) ? 'text-red-700 dark:text-red-300' : 'text-academy-navy dark:text-white'}`}>{formatZar(amount)}</dd>
        </div>
      ))}
    </dl>
  );
}

function MonthlyBreakdown({ rows }: { rows: FinanceReport[] }) {
  const scale = Math.max(1, ...rows.flatMap((row) => [Math.abs(row.revenue), Math.abs(row.expenses)]));
  return (
    // Make the horizontally scrollable report keyboard-accessible.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="mt-3 overflow-x-auto" role="region" tabIndex={0} aria-label="Monthly financial summary">
      <table className="w-full whitespace-nowrap text-sm tabular-nums">
        <thead className="border-b border-slate-200 text-xs text-academy-muted dark:border-white/10">
          <tr>{['Month', 'Revenue', 'Tutor payouts', 'Operating expenses', 'Cash profit', 'Outstanding', 'Overdue'].map((label) => <th key={label} scope="col" className="px-2 py-2 text-left font-semibold">{label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-academy-navy dark:divide-white/10 dark:text-white">
          {rows.map((row) => (
            <tr key={row.month}>
              <th scope="row" className="px-2 py-2 text-left font-semibold">
                {monthLabel.format(new Date(row.month))}
                <div className="mt-1 grid gap-0.5" aria-hidden="true">
                  <div className="h-1 rounded bg-academy-aegean dark:bg-cyan-400" style={{ width: `${Math.abs(row.revenue) / scale * 100}%` }} />
                  <div className="h-1 rounded bg-academy-gold" style={{ width: `${Math.abs(row.expenses) / scale * 100}%` }} />
                </div>
              </th>
              {[row.revenue, row.payroll, row.operating_expenses, row.profit, row.outstanding, row.overdue]
                .map((value, index) => <td key={index} className="px-2 py-2">{formatZar(value)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 flex gap-4 text-xs text-academy-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded bg-academy-aegean dark:bg-cyan-400" />Revenue</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded bg-academy-gold" />Total expenses</span>
      </p>
    </div>
  );
}
