import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { Download, ScrollText, UsersRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { EmptyState } from '../../components/ui/EmptyState';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, InlineFeedback, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { parseDateKey, startOfCalendarWeek } from '../../lib/utils/format';
import { financeDate, financeToday, formatZar, loadFinanceEntries } from './adminFinanceRepository';
import { FinanceActionDialog, financePrimary, financeSecondary, type FinanceDialogTarget } from './FinanceActionDialog';
import { financePanel } from './FinanceOverview';
import {
  createPayrollAdjustment,
  downloadTutorPayslip,
  formatAdjustmentTypeLabel,
  formatHoursFromMinutes,
  generatePayrollWeek,
  loadAdminPayrollView,
  loadTutorPayrollStatements,
  lockPayPeriod,
  voidPayrollAdjustment,
  type PayrollAdjustment,
  type PayrollWeekSessionOption,
  type TutorPayrollStatement,
} from './adminPayrollRepository';
import { PayrollStatementDialog } from './PayrollStatementDialog';

export function AdminPayrollRoute() {
  const [params] = useSearchParams();
  const statementId = params.get('statement');
  const [weekStart, setWeekStart] = useState(() => startOfCalendarWeek(parseDateKey(params.get('week')) ?? financeToday()));
  const [revision, setRevision] = useState(0);
  const [target, setTarget] = useState<FinanceDialogTarget>();
  const [detailInvoiceId, setDetailInvoiceId] = useState(statementId);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loader = useMemo(() => () => loadAdminPayrollView(weekStart), [weekStart]);
  const { data, loading, error, reload } = useAsyncResource(loader, [loader, revision]);
  const statements = useAsyncResource(() => loadTutorPayrollStatements({ weekStart }), [weekStart, revision]);
  const payoutHistory = useAsyncResource(
    () => loadFinanceEntries({ kind: 'payouts', search: '', status: '', from: '', to: '', charge: null }, 0, 15),
    [revision],
  );

  const isLocked = data?.integrity.payPeriod?.status === 'locked';
  const rows = useMemo(
    () => (statements.loading || statements.error ? [] : statements.data ?? []),
    [statements.loading, statements.error, statements.data],
  );

  const summary = useMemo(() => {
    const minutes = rows.reduce((sum, r) => sum + Number(r.total_minutes ?? 0), 0);
    const sessionCents = rows.reduce((sum, r) => sum + Math.round(Number(r.session_earnings ?? 0) * 100), 0);
    const adjCents = rows.reduce((sum, r) => sum + Math.round(Number(r.adjustment_total ?? 0) * 100), 0);
    const netCents = rows.reduce((sum, r) => sum + Math.round(Number(r.total_amount ?? 0) * 100), 0);
    const paidCents = rows
      .filter((r) => r.payout_status === 'paid')
      .reduce((sum, r) => sum + Math.round(Number(r.total_amount ?? 0) * 100), 0);
    return {
      minutes,
      sessionPay: sessionCents / 100,
      adjustments: adjCents / 100,
      netTotal: netCents / 100,
      paidOut: paidCents / 100,
    };
  }, [rows]);

  async function refreshAll() {
    setRevision((value) => value + 1);
    await Promise.all([reload(), statements.reload(), payoutHistory.reload()]);
  }

  async function generate() {
    setBusy(true);
    setMessage(null);
    setActionError(null);
    try {
      const result = await generatePayrollWeek(weekStart);
      setMessage(`Refreshed ${result.invoices.length} payroll ${result.invoices.length === 1 ? 'statement' : 'statements'}.`);
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not generate payroll week.');
    } finally {
      setBusy(false);
    }
  }

  async function lock() {
    setBusy(true);
    setMessage(null);
    setActionError(null);
    try {
      await lockPayPeriod(weekStart);
      setMessage(`Week ${weekStart} approved and locked for payout.`);
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not lock pay period.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVoidAdjustment(adjustment: PayrollAdjustment) {
    setBusy(true);
    setMessage(null);
    setActionError(null);
    try {
      await voidPayrollAdjustment(adjustment.id, 'Voided by administrator');
      setMessage('Adjustment voided. Refresh payroll statements to recalculate totals.');
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not void adjustment.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadPayslip(row: TutorPayrollStatement) {
    if (!row.id || !row.invoice_number || downloadingId) return;
    setDownloadingId(row.id);
    setActionError(null);
    try {
      await downloadTutorPayslip(row.id, `PAYSLIP-${row.invoice_number}.pdf`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not download payslip PDF.');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <DashboardShell title="Payroll" subtitle="Calculate weekly tutor earnings, manage adjustments, approve pay periods, issue payslips and sync payouts with Finance." section="admin">
      <section className={`${financePanel} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <FormField label="Week start (Monday)">
            <TextInput
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              required
              value={weekStart}
              onChange={(event) => {
                if (event.target.value && event.target.validity.valid) setWeekStart(startOfCalendarWeek(event.target.value));
              }}
            />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || loading || !data || isLocked} className={financePrimary} onClick={() => void generate()}>
              Refresh payroll statements
            </button>
            <button type="button" disabled={busy || loading || data?.integrity.canClose === false || !data || isLocked} className={financeSecondary} onClick={() => void lock()}>
              Close &amp; lock week
            </button>
            <Link className={financeSecondary} to="/dashboard/admin/tutors"><UsersRound size={15} aria-hidden="true" />Tutors</Link>
            <Link className={financeSecondary} to="/dashboard/admin/payments?view=payouts">View payouts</Link>
            <Link className={financeSecondary} to="/dashboard/admin/audit?entityType=finance"><ScrollText size={15} aria-hidden="true" />Audit log</Link>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-5 dark:border-white/10 dark:bg-white/10">
          {[
            ['Approved hours', formatHoursFromMinutes(summary.minutes)],
            ['Session earnings', formatZar(summary.sessionPay)],
            ['Adjustments', formatZar(summary.adjustments)],
            ['Net payroll', formatZar(summary.netTotal)],
            ['Paid out', formatZar(summary.paidOut)],
          ].map(([label, value]) => (
            <div key={label} className="bg-slate-50 px-3 py-2.5 dark:bg-slate-900">
              <dt className="text-xs font-semibold text-academy-muted">{label}</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums text-academy-navy dark:text-white">{value}</dd>
            </div>
          ))}
        </dl>

        {loading ? <div className="mt-4"><LoadingState title="Loading payroll" description="Checking pay period, statements, adjustments, and integrity signals..." /></div> : null}
        {error ? <div className="mt-4"><ErrorState title="Payroll unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/admin" /></div> : null}
        {message ? <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{message}</p> : null}
        {actionError ? <div className="mt-4"><InlineFeedback>{actionError}</InlineFeedback></div> : null}
      </section>

      {data ? (
        <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_390px]">
          <div className="min-w-0 space-y-4">
            <section className={`${financePanel} p-4 sm:p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Weekly payroll statements</h2>
                  <p className="mt-0.5 text-sm text-academy-muted">Lock the week to approve statements, then queue and settle payouts in Finance.</p>
                </div>
                <StatusBadge value={data.integrity.payPeriod?.status || 'open'} />
              </div>

              <div className="mt-4">
                {statements.loading ? <LoadingState title="Loading payroll statements" /> : null}
                {statements.error ? <ErrorState title="Payroll statements unavailable" description={statements.error} onRetry={() => void statements.reload()} /> : null}
                {!statements.loading && !statements.error ? (
                  rows.length > 0 ? (
                    // Make the horizontally scrollable table keyboard-accessible.
                    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10" role="region" tabIndex={0} aria-label="Weekly payroll statements">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                          <tr>
                            {['Tutor', 'Reference', 'Hours', 'Sessions', 'Adjustments', 'Net pay', 'Payout', 'Actions'].map((col) => (
                              <th key={col} scope="col" className="whitespace-nowrap px-3 py-2.5">{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-academy-navy dark:divide-white/10 dark:text-white">
                          {rows.map((row) => {
                            const actionClass = 'inline-flex min-h-9 items-center gap-1 whitespace-nowrap px-2 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold';
                            return (
                              <tr key={row.id} className="align-top">
                                <th scope="row" className="min-w-32 px-3 py-2.5 font-semibold">{row.tutor_name}</th>
                                <td className="whitespace-nowrap px-3 py-2.5 text-xs font-mono">{row.invoice_number}</td>
                                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatHoursFromMinutes(row.total_minutes)}</td>
                                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatZar(Number(row.session_earnings ?? 0))}</td>
                                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatZar(Number(row.adjustment_total ?? 0))}</td>
                                <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums">{formatZar(Number(row.total_amount ?? 0))}</td>
                                <td className="px-3 py-2.5">
                                  {row.payout_id ? (
                                    <StatusBadge value={row.payout_status ?? 'pending'} />
                                  ) : (
                                    <span className="text-xs text-academy-muted">{isLocked ? 'Ready to queue' : 'Awaiting lock'}</span>
                                  )}
                                </td>
                                <td className="px-3 py-1">
                                  <div className="flex flex-wrap gap-x-1">
                                    {row.id ? (
                                      <button type="button" className={actionClass} onClick={() => setDetailInvoiceId(row.id)}>Details</button>
                                    ) : null}
                                    {row.id && row.invoice_number ? (
                                      <button type="button" className={actionClass} disabled={Boolean(downloadingId)} onClick={() => void handleDownloadPayslip(row)}>
                                        <Download size={13} aria-hidden="true" />{downloadingId === row.id ? 'PDF…' : 'Payslip'}
                                      </button>
                                    ) : null}
                                    {row.payable && row.id ? (
                                      <button
                                        type="button"
                                        className={actionClass}
                                        onClick={() => setTarget({
                                          action: 'create_payout',
                                          id: row.id!,
                                          label: `${row.tutor_name} · ${row.invoice_number} · ${formatZar(Number(row.total_amount ?? 0))}`,
                                        })}
                                      >
                                        Queue payout
                                      </button>
                                    ) : null}
                                    {row.payout_id && row.payout_status !== 'paid' && row.payout_status !== 'voided' ? (
                                      <button
                                        type="button"
                                        className={actionClass}
                                        onClick={() => setTarget({
                                          action: 'settle_payout',
                                          id: row.payout_id!,
                                          label: `${row.tutor_name} · ${row.invoice_number} · ${formatZar(Number(row.total_amount ?? 0))}`,
                                        })}
                                      >
                                        Mark paid
                                      </button>
                                    ) : null}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="border-y border-slate-200 py-5 text-sm text-academy-muted dark:border-white/10">No payroll statements generated for this week yet. Approve sessions and click Refresh payroll statements.</p>
                  )
                ) : null}
              </div>
            </section>

            <section className={`${financePanel} p-4 sm:p-5`}>
              <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Bonuses, deductions &amp; adjustments</h2>
              <div className="mt-4">
                {data.adjustments.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                        <tr>
                          {['Tutor', 'Type', 'Reason', 'Amount', 'Status', 'Actions'].map((col) => (
                            <th key={col} scope="col" className="whitespace-nowrap px-3 py-2.5">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-academy-navy dark:divide-white/10 dark:text-white">
                        {data.adjustments.map((row) => (
                          <tr key={row.id}>
                            <th scope="row" className="px-3 py-2.5 font-semibold">{row.tutor_name || row.tutor_id}</th>
                            <td className="whitespace-nowrap px-3 py-2.5">{formatAdjustmentTypeLabel(row.type)}</td>
                            <td className="px-3 py-2.5 text-academy-muted">{row.reason}</td>
                            <td className={`whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums ${Number(row.signed_amount ?? 0) < 0 ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                              {formatZar(row.signed_amount ?? row.amount ?? 0)}
                            </td>
                            <td className="px-3 py-2.5"><StatusBadge value={row.voided_at ? 'voided' : 'active'} /></td>
                            <td className="px-3 py-1">
                              {!row.voided_at && !isLocked ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  className="inline-flex min-h-9 items-center px-2 text-xs font-semibold text-red-700 hover:underline disabled:opacity-50 dark:text-red-300"
                                  onClick={() => void handleVoidAdjustment(row)}
                                >
                                  Void
                                </button>
                              ) : <span className="text-xs text-academy-muted">—</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="border-y border-slate-200 py-4 text-sm text-academy-muted dark:border-white/10">No adjustments recorded for this pay period.</p>
                )}
              </div>
            </section>

            <section className={`${financePanel} p-4 sm:p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Payroll payment history</h2>
                  <p className="mt-0.5 text-sm text-academy-muted">Settled payouts appear in Finance and in cash profit reports.</p>
                </div>
                <Link className={financeSecondary} to="/dashboard/admin/payments?view=payouts">All payouts</Link>
              </div>
              <div className="mt-4">
                {payoutHistory.loading ? <LoadingState title="Loading payout history" /> : null}
                {payoutHistory.error ? <ErrorState title="Payout history unavailable" description={payoutHistory.error} onRetry={() => void payoutHistory.reload()} /> : null}
                {!payoutHistory.loading && !payoutHistory.error ? (
                  payoutHistory.data && payoutHistory.data.rows.length > 0 ? (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                          <tr>
                            {['Tutor', 'Statement / Period', 'Date', 'Amount (ZAR)', 'Status', 'Actions'].map((col) => (
                              <th key={col} scope="col" className="whitespace-nowrap px-3 py-2.5">{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-academy-navy dark:divide-white/10 dark:text-white">
                          {payoutHistory.data.rows.map((row) => (
                            <tr key={row.id}>
                              <th scope="row" className="px-3 py-2.5 font-semibold">{row.label}</th>
                              <td className="whitespace-nowrap px-3 py-2.5 text-xs font-mono">{row.detail || '—'}</td>
                              <td className="whitespace-nowrap px-3 py-2.5">{financeDate(row.entry_date)}</td>
                              <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums">{formatZar(Number(row.amount ?? 0))}</td>
                              <td className="px-3 py-2.5"><StatusBadge value={row.status ?? 'pending'} /></td>
                              <td className="px-3 py-1">
                                <div className="flex flex-wrap gap-x-2">
                                  {row.id && row.status !== 'paid' && row.status !== 'voided' ? (
                                    <button
                                      type="button"
                                      className="inline-flex min-h-9 items-center text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold"
                                      onClick={() => setTarget({ action: 'settle_payout', id: row.id!, label: row.label, date: row.entry_date })}
                                    >
                                      Mark paid
                                    </button>
                                  ) : null}
                                  {row.id && row.status !== 'voided' && (row.status !== 'paid' || row.entry_date) ? (
                                    <button
                                      type="button"
                                      className="inline-flex min-h-9 items-center text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold"
                                      onClick={() => setTarget({ action: 'void_payout', id: row.id!, label: row.label, date: row.entry_date })}
                                    >
                                      Void
                                    </button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="border-y border-slate-200 py-4 text-sm text-academy-muted dark:border-white/10">No tutor payouts recorded yet.</p>
                  )
                ) : null}
              </div>
            </section>

            <section className={`${financePanel} p-4 sm:p-5`}>
              <h2 className="font-display text-lg font-semibold text-academy-navy dark:text-white">Integrity checks</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <IntegrityTile label="Status" value={data.integrity.payPeriod?.status || 'OPEN'} />
                <IntegrityTile label="Pending submissions" value={String(data.integrity.pendingSubmissions?.reduce((sum, item) => sum + Number(item.pending || 0), 0) || 0)} alert={(data.integrity.pendingSubmissions?.length ?? 0) > 0} />
                <IntegrityTile label="Missing tutor rates" value={String(data.integrity.missingRates?.length || 0)} alert={(data.integrity.missingRates?.length ?? 0) > 0} />
                <IntegrityTile label="Missing invoice lines" value={String(data.integrity.missingInvoiceLines?.length || 0)} />
                <IntegrityTile label="Overlaps" value={String(data.integrity.overlaps?.length || 0)} alert={(data.integrity.overlaps?.length ?? 0) > 0} />
                <IntegrityTile label="Duplicate sessions" value={String(data.integrity.duplicateSessions?.length || 0)} alert={(data.integrity.duplicateSessions?.length ?? 0) > 0} />
                <IntegrityTile label="Invoice mismatches" value={String(data.integrity.invoiceTotalMismatches?.length || 0)} alert={(data.integrity.invoiceTotalMismatches?.length ?? 0) > 0} />
              </div>
              {data.integrity.missingRates.length > 0 ? (
                <ul className="mt-3 space-y-2 text-sm">
                  {data.integrity.missingRates.map((item) => (
                    <li key={item.session_id}>
                      <Link className="underline" to={`/dashboard/admin/tutors?tutor=${item.tutor_id}`}>{item.tutor_name ?? 'Tutor'}</Link>
                      {' · '}{financeDate(item.date)}{' · '}{item.session_type === 'group' ? 'Group-session rate required' : 'Hourly rate required'}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          </div>

          {!isLocked ? (
            <CreateAdjustmentPanel
              weekStart={weekStart}
              tutors={data.tutors}
              sessions={data.sessions}
              onSaved={refreshAll}
            />
          ) : (
            <aside className={`${financePanel} h-fit p-4 sm:p-5`}>
              <h2 className="font-display text-lg font-semibold text-academy-navy dark:text-white">Period locked</h2>
              <p className="mt-2 text-sm text-academy-muted">
                This pay period is approved and locked. Adjustments cannot be added or voided once locked. Queue and settle each tutor&apos;s payout from the statements table.
              </p>
            </aside>
          )}
        </section>
      ) : null}

      {detailInvoiceId ? (
        <PayrollStatementDialog
          invoiceId={detailInvoiceId}
          onClose={() => setDetailInvoiceId(null)}
          onQueuePayout={(nextTarget) => { setDetailInvoiceId(null); setTarget(nextTarget); }}
          onSettlePayout={(nextTarget) => { setDetailInvoiceId(null); setTarget(nextTarget); }}
        />
      ) : null}

      {target ? (
        <FinanceActionDialog
          target={target}
          onClose={() => setTarget(undefined)}
          onSaved={(feedback) => {
            setTarget(undefined);
            setMessage(target.action === 'create_payout' ? 'Tutor payout queued.' : target.action === 'settle_payout' ? 'Tutor payout settled and synced with Finance expenses.' : feedback);
            void refreshAll();
          }}
        />
      ) : null}
    </DashboardShell>
  );
}

function CreateAdjustmentPanel({
  weekStart,
  tutors,
  sessions,
  onSaved,
}: {
  weekStart: string;
  tutors: Array<{ id: string; full_name?: string; name?: string }>;
  sessions: PayrollWeekSessionOption[];
  onSaved: () => Promise<void>;
}) {
  const [tutorId, setTutorId] = useState('');
  const [type, setType] = useState('BONUS');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [relatedSessionId, setRelatedSessionId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tutorSessions = useMemo(
    () => (tutorId ? sessions.filter((session) => session.tutor_id === tutorId) : []),
    [sessions, tutorId],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await createPayrollAdjustment(weekStart, {
        tutorId,
        type,
        amount: Number(amount),
        reason,
        relatedSessionId: relatedSessionId || undefined,
      });
      setAmount('');
      setReason('');
      setRelatedSessionId('');
      setMessage('Adjustment saved. Refresh payroll statements to update totals.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create adjustment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className={`${financePanel} h-fit p-4 sm:p-5`}>
      <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Add payroll adjustment</h2>
      <p className="mt-1 text-sm text-academy-muted">Apply a bonus, deduction or correction to the selected week before locking.</p>
      <form className="mt-4 grid gap-3.5" onSubmit={(event) => void submit(event)}>
        <FormField label="Tutor">
          <select
            className={inputClassName}
            required
            value={tutorId}
            onChange={(event) => { setTutorId(event.target.value); setRelatedSessionId(''); }}
          >
            <option value="">Select tutor</option>
            {tutors.map((tutor) => <option key={tutor.id} value={tutor.id}>{tutor.full_name || tutor.name || tutor.id}</option>)}
          </select>
        </FormField>
        <FormField label="Adjustment type">
          <select className={inputClassName} value={type} onChange={(event) => setType(event.target.value)}>
            <option value="BONUS">Bonus (+)</option>
            <option value="PENALTY">Deduction / Penalty (-)</option>
            <option value="CORRECTION">Correction (+)</option>
          </select>
        </FormField>
        <FormField label="Amount (ZAR)">
          <TextInput required type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </FormField>
        <FormField label="Reason">
          <TextInput required maxLength={200} placeholder="e.g. Exam prep bonus or late cancellation deduction" value={reason} onChange={(event) => setReason(event.target.value)} />
        </FormField>
        {tutorSessions.length > 0 ? (
          <FormField label="Related session (optional)">
            <select className={inputClassName} value={relatedSessionId} onChange={(event) => setRelatedSessionId(event.target.value)}>
              <option value="">Not linked to a specific session</option>
              {tutorSessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.date} · {session.start_time.slice(0, 5)}–{session.end_time.slice(0, 5)} ({session.duration_minutes} min)
                </option>
              ))}
            </select>
          </FormField>
        ) : null}
        <button disabled={busy || !weekStart || !tutors.length} className={financePrimary} type="submit">
          {busy ? 'Saving…' : 'Save adjustment'}
        </button>
        {message ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p> : null}
        {error ? <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p> : null}
        {!tutors.length ? <EmptyState title="No tutors loaded" description="Add tutors before payroll adjustments can be created." /> : null}
      </form>
    </aside>
  );
}

function IntegrityTile({ label, value, alert = false }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-slate-950/60">
      <p className="text-[0.68rem] font-semibold uppercase tracking-wide text-academy-muted">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${alert ? 'text-red-700 dark:text-red-300' : 'text-academy-navy dark:text-white'}`}>{value}</p>
    </div>
  );
}
