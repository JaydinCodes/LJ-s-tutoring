import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, CheckCircle2, Download, ExternalLink, Pencil, ReceiptText, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useModalDialog } from '../../hooks/useModalDialog';
import { formatDate } from '../../lib/utils/format';
import { financeDate, formatZar } from './adminFinanceRepository';
import {
  downloadInvoiceDocument,
  formatInvoiceAuditAction,
  loadInvoiceDetail,
  saveInvoiceAction,
} from './adminInvoicingRepository';
import { FinanceActionDialog, financePrimary, financeSecondary, type FinanceDialogTarget } from './FinanceActionDialog';

export function InvoiceDetailDialog({ invoiceId, issuerConfigured, onClose, onEditDraft, onOpenIssuer, onChanged }: {
  invoiceId: string;
  issuerConfigured: boolean;
  onClose: () => void;
  onEditDraft: (id: string) => void;
  onOpenIssuer: () => void;
  onChanged: (message: string) => void;
}) {
  const dialog = useRef<HTMLElement>(null);
  const actionRequest = useRef<{ key: string; id: string }>();
  const [localRev, setLocalRev] = useState(0);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [financeTarget, setFinanceTarget] = useState<FinanceDialogTarget>();

  const { data, loading, error, reload } = useAsyncResource(() => loadInvoiceDetail(invoiceId), [invoiceId, localRev]);
  const close = () => { if (!busyAction && !financeTarget) onClose(); };
  useModalDialog({ dialogRef: dialog, onClose: close, open: !financeTarget });

  async function runInvoiceAction(action: 'issue' | 'void') {
    if (!data?.invoice.id || busyAction) return;
    const key = `${action}:${data.invoice.id}:${data.invoice.revision}`;
    if (actionRequest.current?.key !== key) actionRequest.current = { key, id: crypto.randomUUID() };
    setBusyAction(action);
    setActionError('');
    setFeedback('');
    try {
      await saveInvoiceAction(action, { id: data.invoice.id, revision: data.invoice.revision }, actionRequest.current.id);
      actionRequest.current = undefined;
      setConfirmVoid(false);
      const message = action === 'issue' ? 'Invoice issued and posted to student billing.' : 'Invoice voided.';
      setFeedback(message);
      setLocalRev((v) => v + 1);
      onChanged(message);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'The invoice action failed.');
    } finally {
      setBusyAction(null);
    }
  }

  async function downloadPdf(kind: 'invoice' | 'receipt', id: string, filename: string) {
    if (busyAction) return;
    setBusyAction(`pdf:${kind}:${id}`);
    setActionError('');
    try {
      await downloadInvoiceDocument(kind, id, filename);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not download the PDF.');
    } finally {
      setBusyAction(null);
    }
  }

  const invoice = data?.invoice;
  const status = invoice?.status ?? 'draft';
  const isDraft = status === 'draft';
  const isVoided = status === 'voided';
  const canDownloadInvoicePdf = Boolean(invoice?.id && invoice?.invoice_number);
  const canRecordPayment = Boolean(!isDraft && !isVoided && invoice?.payment_id && Number(invoice.balance) > 0);
  const canVoid = Boolean(isDraft || (!isVoided && status !== 'paid' && Number(invoice?.received ?? 0) === 0));

  return (
    <>
      {createPortal(
        <div className="fixed inset-0 z-[75] grid place-items-center overflow-auto bg-slate-950/55 p-3" data-lenis-prevent>
          <section
            aria-labelledby="invoice-detail-title"
            aria-modal="true"
            className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-academy-navy shadow-2xl dark:border-white/15 dark:bg-slate-900 dark:text-white"
            data-lenis-prevent
            ref={dialog}
            role="dialog"
            tabIndex={-1}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 id="invoice-detail-title" className="font-display text-2xl font-semibold">
                    {invoice?.invoice_number ?? 'Draft invoice'}
                  </h2>
                  {invoice ? <StatusBadge value={status} /> : null}
                </div>
                {invoice ? (
                  <p className="mt-1 text-sm text-academy-muted">
                    {invoice.student_name} · Due {financeDate(invoice.due_on)}
                    {invoice.issued_on ? ` · Issued ${financeDate(invoice.issued_on)}` : ' · Not yet issued'}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Close invoice details"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 text-academy-navy hover:bg-slate-100 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
                disabled={Boolean(busyAction)}
                onClick={close}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {loading ? <div className="mt-4"><LoadingState title="Loading invoice details" /></div> : null}
            {error ? <div className="mt-4"><ErrorState title="Invoice unavailable" description={error} onRetry={() => void reload()} /></div> : null}

            {data && invoice ? (
              <div className="mt-4 space-y-5">
                {feedback ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{feedback}</p> : null}
                {actionError ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{actionError}</p> : null}

                {isDraft && !issuerConfigured ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/40 dark:text-amber-200">
                    <span>Save your company and banking details before issuing this invoice.</span>
                    <button type="button" className={financeSecondary} onClick={onOpenIssuer}>Set up issuer details</button>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {isDraft && invoice.id ? (
                    <>
                      <button type="button" className={financeSecondary} disabled={Boolean(busyAction)} onClick={() => onEditDraft(invoice.id!)}>
                        <Pencil size={15} aria-hidden="true" />Edit draft
                      </button>
                      <button type="button" className={financePrimary} disabled={Boolean(busyAction) || !issuerConfigured} onClick={() => void runInvoiceAction('issue')}>
                        <CheckCircle2 size={15} aria-hidden="true" />{busyAction === 'issue' ? 'Issuing…' : 'Issue invoice'}
                      </button>
                    </>
                  ) : null}

                  {canDownloadInvoicePdf && invoice.id && invoice.invoice_number ? (
                    <button
                      type="button"
                      className={financePrimary}
                      disabled={Boolean(busyAction)}
                      onClick={() => void downloadPdf('invoice', invoice.id!, `${invoice.invoice_number}${isVoided ? '-VOIDED' : ''}.pdf`)}
                    >
                      <Download size={15} aria-hidden="true" />
                      {busyAction === `pdf:invoice:${invoice.id}` ? 'Preparing PDF…' : isVoided ? 'Download voided PDF' : 'Download invoice PDF'}
                    </button>
                  ) : null}

                  {canRecordPayment && invoice.payment_id ? (
                    <button
                      type="button"
                      className={financeSecondary}
                      disabled={Boolean(busyAction)}
                      onClick={() => setFinanceTarget({
                        action: 'record_receipt',
                        id: invoice.payment_id!,
                        label: `${invoice.student_name} · ${invoice.invoice_number}`,
                        date: invoice.issued_on,
                        balance: invoice.balance,
                      })}
                    >
                      <ReceiptText size={15} aria-hidden="true" />Record payment
                    </button>
                  ) : null}

                  {invoice.payment_id ? (
                    <Link className={financeSecondary} to={`/dashboard/admin/payments?view=receipts&charge=${invoice.payment_id}`}>
                      <ExternalLink size={15} aria-hidden="true" />View in finance
                    </Link>
                  ) : null}

                  {canVoid && !confirmVoid ? (
                    <button type="button" className={financeSecondary} disabled={Boolean(busyAction)} onClick={() => setConfirmVoid(true)}>
                      <Ban size={15} aria-hidden="true" />{isDraft ? 'Void draft' : 'Void invoice'}
                    </button>
                  ) : null}
                </div>

                {confirmVoid ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-100">
                    <span>
                      {isDraft
                        ? 'Voiding this draft releases its tutoring sessions so they can be billed on another invoice.'
                        : 'Voiding this invoice voids the linked finance charge and releases its tutoring sessions.'}
                    </span>
                    <div className="flex gap-2">
                      <button type="button" className={financeSecondary} disabled={Boolean(busyAction)} onClick={() => setConfirmVoid(false)}>Cancel</button>
                      <button
                        type="button"
                        className="inline-flex min-h-10 items-center justify-center rounded-lg bg-red-700 px-3.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                        disabled={Boolean(busyAction)}
                        onClick={() => void runInvoiceAction('void')}
                      >
                        {busyAction === 'void' ? 'Voiding…' : 'Confirm void'}
                      </button>
                    </div>
                  </div>
                ) : null}

                <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-5 dark:border-white/10 dark:bg-white/10">
                  {[
                    ['Subtotal', invoice.subtotal ?? 0],
                    ['Discount', invoice.discount ?? 0],
                    ['Invoice total', invoice.total ?? 0],
                    ['Received', invoice.received ?? 0],
                    ['Balance', isDraft ? 0 : invoice.balance ?? 0],
                  ].map(([label, amount]) => (
                    <div key={String(label)} className="bg-slate-50 px-3 py-2.5 dark:bg-slate-950/60">
                      <dt className="text-xs font-semibold text-academy-muted">{label}</dt>
                      <dd className={`mt-0.5 text-base font-semibold tabular-nums ${label === 'Balance' && status === 'overdue' && Number(amount) > 0 ? 'text-red-700 dark:text-red-300' : ''}`}>
                        {formatZar(Number(amount))}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div>
                  <h3 className="text-sm font-semibold">Line items</h3>
                  <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                        <tr>
                          <th scope="col" className="px-3 py-2">Description</th>
                          <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">Quantity</th>
                          <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">Unit price</th>
                          <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                        {data.lines.map((line) => (
                          <tr key={line.position}>
                            <td className="px-3 py-2">{line.description}</td>
                            <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                              {line.group_price_id ? '1 session' : line.minutes ? `${line.minutes} min` : String(line.quantity)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                              {formatZar(Number(line.unit_price))}{line.minutes && !line.group_price_id ? ' / h' : ''}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">
                              {formatZar(Number(line.amount ?? 0))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {data.issuer ? (
                  <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-sm sm:grid-cols-2 dark:border-white/10 dark:bg-slate-950/40">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Issued by</h3>
                      <p className="mt-1 font-semibold">{data.issuer.company_name}</p>
                      <p className="text-xs text-academy-muted">{data.issuer.address}</p>
                      <p className="text-xs text-academy-muted">{data.issuer.email}</p>
                      {data.issuer.registration ? <p className="text-xs text-academy-muted">Reg / Tax: {data.issuer.registration}</p> : null}
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Banking &amp; payment reference</h3>
                      <p className="mt-1 text-xs">Bank: <span className="font-semibold">{data.issuer.bank}</span></p>
                      <p className="text-xs">Account holder: <span className="font-semibold">{data.issuer.account_holder}</span></p>
                      <p className="text-xs">Account number: <span className="font-semibold tabular-nums">{data.issuer.account_number}</span> · Branch: <span className="font-semibold tabular-nums">{data.issuer.branch_code}</span></p>
                      <p className="mt-1 text-xs">Payment reference: <span className="font-semibold">{invoice.invoice_number}</span></p>
                    </div>
                  </div>
                ) : null}

                {invoice.payment_id ? (
                  <div>
                    <h3 className="text-sm font-semibold">Payments &amp; receipts</h3>
                    {data.receipts.length > 0 ? (
                      <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                            <tr>
                              <th scope="col" className="px-3 py-2">Date</th>
                              <th scope="col" className="px-3 py-2 text-right">Amount (ZAR)</th>
                              <th scope="col" className="px-3 py-2">Status</th>
                              <th scope="col" className="px-3 py-2">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                            {data.receipts.map((receipt) => {
                              if (!receipt.id) return null;
                              const isReversal = Boolean(receipt.reversal_of);
                              const isPositive = Number(receipt.amount) > 0 && !isReversal;
                              const receiptStatus = isReversal ? 'reversal' : receipt.reversed ? 'reversed' : 'received';
                              const receiptNumber = `RCPT-${receipt.id.replace(/-/g, '').toUpperCase()}`;
                              return (
                                <tr key={receipt.id}>
                                  <td className="whitespace-nowrap px-3 py-2">{financeDate(receipt.received_on)}</td>
                                  <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">{formatZar(Number(receipt.amount ?? 0))}</td>
                                  <td className="px-3 py-2"><StatusBadge value={receiptStatus} /></td>
                                  <td className="px-3 py-1">
                                    <div className="flex flex-wrap gap-2">
                                      {isPositive ? (
                                        <button
                                          type="button"
                                          className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold"
                                          disabled={Boolean(busyAction)}
                                          onClick={() => void downloadPdf('receipt', receipt.id!, `${receiptNumber}${receipt.reversed ? '-REVERSED' : ''}.pdf`)}
                                        >
                                          <Download size={13} aria-hidden="true" />
                                          {busyAction === `pdf:receipt:${receipt.id}` ? 'Preparing…' : receipt.reversed ? 'Reversed receipt PDF' : 'Receipt PDF'}
                                        </button>
                                      ) : null}
                                      {isPositive && !receipt.reversed && receipt.received_on ? (
                                        <button
                                          type="button"
                                          className="inline-flex min-h-9 items-center text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold"
                                          disabled={Boolean(busyAction)}
                                          onClick={() => setFinanceTarget({
                                            action: 'reverse_receipt',
                                            id: receipt.id!,
                                            label: `${invoice.student_name} · ${invoice.invoice_number} · ${formatZar(Number(receipt.amount ?? 0))}`,
                                            date: receipt.received_on,
                                          })}
                                        >
                                          Reverse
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
                      <p className="mt-2 text-sm text-academy-muted">No payments recorded against this invoice yet.</p>
                    )}
                  </div>
                ) : null}

                <div>
                  <h3 className="text-sm font-semibold">Invoice history</h3>
                  {data.history.length > 0 ? (
                    <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200 text-sm dark:divide-white/10 dark:border-white/10">
                      {data.history.map((entry) => (
                        <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                          <span className="font-medium">{formatInvoiceAuditAction(entry.action)}</span>
                          <span className="text-xs text-academy-muted">{formatDate(entry.created_at)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-academy-muted">No audit history recorded yet.</p>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        </div>,
        document.body,
      )}
      {financeTarget ? (
        <FinanceActionDialog
          target={financeTarget}
          onClose={() => setFinanceTarget(undefined)}
          onSaved={(msg) => {
            setFinanceTarget(undefined);
            setFeedback(msg);
            setLocalRev((v) => v + 1);
            onChanged(msg);
          }}
        />
      ) : null}
    </>
  );
}
