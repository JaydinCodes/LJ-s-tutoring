import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Download, WalletCards, X } from 'lucide-react';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useModalDialog } from '../../hooks/useModalDialog';
import { financeDate, formatZar } from './adminFinanceRepository';
import {
  downloadTutorPayslip,
  formatHoursFromMinutes,
  loadPayrollStatementDetail,
} from './adminPayrollRepository';
import { financePrimary, financeSecondary, type FinanceDialogTarget } from './FinanceActionDialog';

export function PayrollStatementDialog({ invoiceId, onClose, onQueuePayout, onSettlePayout }: {
  invoiceId: string;
  onClose: () => void;
  onQueuePayout: (target: FinanceDialogTarget) => void;
  onSettlePayout: (target: FinanceDialogTarget) => void;
}) {
  const dialog = useRef<HTMLElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const { data, loading, error, reload } = useAsyncResource(() => loadPayrollStatementDetail(invoiceId), [invoiceId]);
  useModalDialog({ dialogRef: dialog, onClose, open: true });

  async function handleDownload() {
    if (!data?.statement.id || !data.statement.invoice_number || downloading) return;
    setDownloading(true);
    setDownloadError('');
    try {
      await downloadTutorPayslip(data.statement.id, `PAYSLIP-${data.statement.invoice_number}.pdf`);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Could not download payslip.');
    } finally {
      setDownloading(false);
    }
  }

  const statement = data?.statement;
  const sessionLines = (data?.lines ?? []).filter((line) => line.line_type === 'session');
  const adjustmentLines = (data?.lines ?? []).filter((line) => line.line_type === 'adjustment');
  const statusLabel = statement?.payout_status === 'paid'
    ? 'paid'
    : statement?.payout_id
      ? (statement.payout_status ?? 'pending')
      : statement?.period_status === 'locked'
        ? 'approved'
        : 'draft';

  return createPortal(
    <div className="fixed inset-0 z-[75] grid place-items-center overflow-auto bg-slate-950/55 p-3" data-lenis-prevent>
      <section
        aria-labelledby="payroll-statement-title"
        aria-modal="true"
        className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-academy-navy shadow-2xl dark:border-white/15 dark:bg-slate-900 dark:text-white"
        data-lenis-prevent
        ref={dialog}
        role="dialog"
        tabIndex={-1}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="payroll-statement-title" className="font-display text-2xl font-semibold">
                {statement?.invoice_number ?? 'Payroll statement'}
              </h2>
              {statement ? <StatusBadge value={statusLabel} /> : null}
            </div>
            {statement ? (
              <p className="mt-1 text-sm text-academy-muted">
                {statement.tutor_name} · {financeDate(statement.period_start)} – {financeDate(statement.period_end)}
                {statement.paid_at ? ` · Paid ${financeDate(statement.paid_at.slice(0, 10))}` : ''}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close payslip details"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 text-academy-navy hover:bg-slate-100 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {loading ? <div className="mt-4"><LoadingState title="Loading payroll statement" /></div> : null}
        {error ? <div className="mt-4"><ErrorState title="Statement unavailable" description={error} onRetry={() => void reload()} /></div> : null}

        {statement ? (
          <div className="mt-4 space-y-5">
            {downloadError ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{downloadError}</p> : null}

            <div className="flex flex-wrap gap-2">
              <button type="button" className={financePrimary} disabled={downloading} onClick={() => void handleDownload()}>
                <Download size={15} aria-hidden="true" />{downloading ? 'Preparing payslip…' : 'Download payslip PDF'}
              </button>
              {statement.payable && statement.id ? (
                <button
                  type="button"
                  className={financeSecondary}
                  onClick={() => onQueuePayout({
                    action: 'create_payout',
                    id: statement.id!,
                    label: `${statement.tutor_name} · ${statement.invoice_number} · ${formatZar(Number(statement.total_amount ?? 0))}`,
                  })}
                >
                  <WalletCards size={15} aria-hidden="true" />Queue payout
                </button>
              ) : null}
              {statement.payout_id && statement.payout_status !== 'paid' && statement.payout_status !== 'voided' ? (
                <button
                  type="button"
                  className={financeSecondary}
                  onClick={() => onSettlePayout({
                    action: 'settle_payout',
                    id: statement.payout_id!,
                    label: `${statement.tutor_name} · ${statement.invoice_number} · ${formatZar(Number(statement.total_amount ?? 0))}`,
                  })}
                >
                  <CheckCircle2 size={15} aria-hidden="true" />Mark paid
                </button>
              ) : null}
            </div>

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-5 dark:border-white/10 dark:bg-white/10">
              {[
                ['Sessions', String(statement.session_count ?? 0)],
                ['Hours worked', formatHoursFromMinutes(statement.total_minutes)],
                ['Session pay', formatZar(Number(statement.session_earnings ?? 0))],
                ['Adjustments', formatZar(Number(statement.adjustment_total ?? 0))],
                ['Net payout', formatZar(Number(statement.total_amount ?? 0))],
              ].map(([label, value]) => (
                <div key={label} className="bg-slate-50 px-3 py-2.5 dark:bg-slate-950/60">
                  <dt className="text-xs font-semibold text-academy-muted">{label}</dt>
                  <dd className="mt-0.5 text-base font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            <div>
              <h3 className="text-sm font-semibold">Completed tutoring sessions</h3>
              {sessionLines.length > 0 ? (
                <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                      <tr>
                        <th scope="col" className="px-3 py-2">Session</th>
                        <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">Duration</th>
                        <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">Rate</th>
                        <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">Earnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {sessionLines.map((line) => (
                        <tr key={line.id}>
                          <td className="px-3 py-2">{line.description}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{line.minutes} min</td>
                          <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatZar(Number(line.rate))}{line.group_session_flat_rate ? '/session' : '/h'}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">{formatZar(Number(line.amount))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-2 text-sm text-academy-muted">No approved sessions in this statement.</p>
              )}
            </div>

            {adjustmentLines.length > 0 ? (
              <div>
                <h3 className="text-sm font-semibold">Bonuses, deductions &amp; adjustments</h3>
                <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                      <tr>
                        <th scope="col" className="px-3 py-2">Description</th>
                        <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {adjustmentLines.map((line) => (
                        <tr key={line.id}>
                          <td className="px-3 py-2">{line.description}</td>
                          <td className={`whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums ${Number(line.amount) < 0 ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                            {formatZar(Number(line.amount))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}
