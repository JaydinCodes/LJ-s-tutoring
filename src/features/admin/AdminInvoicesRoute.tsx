import { useState, type FormEvent } from 'react';
import { Building2, Download, Plus, WalletCards } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { financeDate, formatZar } from './adminFinanceRepository';
import {
  downloadInvoiceDocument,
  formatInvoiceStatus,
  invoicePageSize,
  invoiceStatuses,
  isIssuerConfigured,
  loadInvoiceIssuer,
  loadInvoiceRegister,
  type StudentInvoice,
} from './adminInvoicingRepository';
import { FinanceActionDialog, financePrimary, financeSecondary, type FinanceDialogTarget } from './FinanceActionDialog';
import { financePanel } from './FinanceOverview';
import { InvoiceDetailDialog } from './InvoiceDetailDialog';
import { InvoiceEditorDialog } from './InvoiceEditorDialog';
import { InvoiceIssuerDialog } from './InvoiceIssuerDialog';

export function AdminInvoicesRoute() {
  const [params, setParams] = useSearchParams();
  const rawStatus = params.get('status') ?? '';
  const initialStatus = (invoiceStatuses as readonly string[]).includes(rawStatus) ? rawStatus : '';
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [searchFilter, setSearchFilter] = useState('');
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const [rowError, setRowError] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [issuerOpen, setIssuerOpen] = useState(false);
  const [editorInvoiceId, setEditorInvoiceId] = useState<string | null | undefined>(() => params.get('draft') ?? (params.has('student') ? null : undefined));
  const [detailInvoiceId, setDetailInvoiceId] = useState(() => params.get('invoice'));
  const [paymentTarget, setPaymentTarget] = useState<FinanceDialogTarget>();

  const register = useAsyncResource(
    () => loadInvoiceRegister(statusFilter, searchFilter, page),
    [statusFilter, searchFilter, page, revision],
  );
  const issuer = useAsyncResource(loadInvoiceIssuer, [revision]);
  const issuerReady = isIssuerConfigured(issuer.data);
  const rows = register.loading || register.error ? [] : register.data?.rows ?? [];

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const nextStatus = String(form.get('status') ?? '');
    const nextSearch = String(form.get('search') ?? '');
    setStatusFilter(nextStatus);
    setSearchFilter(nextSearch);
    setPage(0);
    setRowError('');
    setParams(nextStatus ? { status: nextStatus } : {}, { replace: true });
  }

  function resetFilters() {
    setStatusFilter('');
    setSearchFilter('');
    setPage(0);
    setRowError('');
    setParams({}, { replace: true });
  }

  async function downloadPdf(row: StudentInvoice) {
    if (!row.id || !row.invoice_number || downloadingId) return;
    setDownloadingId(row.id);
    setRowError('');
    try {
      const suffix = row.status === 'voided' ? '-VOIDED' : '';
      await downloadInvoiceDocument('invoice', row.id, `${row.invoice_number}${suffix}.pdf`);
    } catch (err) {
      setRowError(err instanceof Error ? err.message : 'Could not download the invoice PDF.');
    } finally {
      setDownloadingId(null);
    }
  }

  function refresh(feedback: string) {
    setMessage(feedback);
    setRevision((value) => value + 1);
  }

  return (
    <DashboardShell title="Invoices" subtitle="Generate student invoices from completed tutoring sessions, issue branded PDFs and reconcile payments." section="admin">
      {!issuer.loading && !issuer.error && !issuerReady ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-700/40 dark:bg-amber-950/40 dark:text-amber-100">
          <p className="font-medium">Configure your company and EFT banking details before issuing branded student invoices.</p>
          <button type="button" className={financeSecondary} onClick={() => setIssuerOpen(true)}>
            <Building2 size={16} aria-hidden="true" />Configure issuer details
          </button>
        </section>
      ) : null}

      {message ? (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
          {message}
        </p>
      ) : null}

      <section className={`${financePanel} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Student invoices</h2>
            <p className="mt-1 text-sm text-academy-muted">Issued invoices post automatically to Student billing in Finance and reconcile with recorded payments.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={financeSecondary} onClick={() => setIssuerOpen(true)}>
              <Building2 size={16} aria-hidden="true" />Issuer details
            </button>
            <Link className={financeSecondary} to="/dashboard/admin/payments?view=billing">
              <WalletCards size={16} aria-hidden="true" />Finance ledger
            </Link>
            <button type="button" className={financePrimary} onClick={() => { setMessage(''); setEditorInvoiceId(null); }}>
              <Plus size={16} aria-hidden="true" />New invoice
            </button>
          </div>
        </div>

        <form className="my-4 flex flex-wrap items-end gap-2" onSubmit={applyFilters}>
          <div className="min-w-48 flex-1">
            <FormField label="Search invoices">
              <TextInput name="search" type="search" maxLength={100} placeholder="Student name or ODO- invoice number" />
            </FormField>
          </div>
          <FormField label="Status">
            <select aria-label="Status" className={`${inputClassName} capitalize`} name="status" defaultValue={statusFilter}>
              <option value="">All statuses</option>
              {invoiceStatuses.map((value) => (
                <option key={value} value={value}>{formatInvoiceStatus(value)}</option>
              ))}
            </select>
          </FormField>
          <button className={financeSecondary} type="submit">Filter invoices</button>
          <button className={financeSecondary} type="reset" onClick={resetFilters}>Reset</button>
        </form>

        {rowError ? <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">{rowError}</p> : null}
        {register.loading ? <LoadingState title="Loading invoices" /> : null}
        {register.error ? <ErrorState title="Invoices unavailable" description={register.error} onRetry={() => void register.reload()} /> : null}

        {!register.loading && !register.error ? (
          <>
            {rows.length ? (
              // Make the horizontally scrollable table keyboard-accessible.
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10" role="region" tabIndex={0} aria-label="Student invoices">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                    <tr>
                      {['Invoice', 'Student', 'Issued', 'Due', 'Total (ZAR)', 'Received', 'Balance', 'Status', 'Actions']
                        .map((column) => <th key={column} scope="col" className="whitespace-nowrap px-3 py-2.5">{column}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-academy-navy dark:divide-white/10 dark:text-white">
                    {rows.map((row) => {
                      const actionClass = 'inline-flex min-h-10 items-center gap-1 whitespace-nowrap px-2 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold';
                      const isDraft = row.status === 'draft';
                      const canPay = !isDraft && row.status !== 'voided' && row.payment_id && Number(row.balance) > 0;
                      return (
                        <tr key={row.id} className="align-top">
                          <th scope="row" className="whitespace-nowrap px-3 py-2.5 font-semibold">
                            {row.invoice_number ?? 'Draft'}
                          </th>
                          <td className="min-w-36 px-3 py-2.5">{row.student_name}</td>
                          <td className="whitespace-nowrap px-3 py-2.5">{row.issued_on ? financeDate(row.issued_on) : 'Not issued'}</td>
                          <td className="whitespace-nowrap px-3 py-2.5">{financeDate(row.due_on)}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatZar(Number(row.total ?? 0))}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatZar(Number(row.received ?? 0))}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums">{formatZar(isDraft ? 0 : Number(row.balance ?? 0))}</td>
                          <td className="px-3 py-2.5"><StatusBadge value={row.status ?? 'draft'} /></td>
                          <td className="px-3 py-1">
                            <div className="flex flex-wrap gap-x-1">
                              {row.id ? <button type="button" className={actionClass} onClick={() => setDetailInvoiceId(row.id)}>Open</button> : null}
                              {isDraft && row.id ? <button type="button" className={actionClass} onClick={() => setEditorInvoiceId(row.id)}>Edit</button> : null}
                              {row.id && row.invoice_number ? (
                                <button type="button" className={actionClass} disabled={Boolean(downloadingId)} onClick={() => void downloadPdf(row)}>
                                  <Download size={13} aria-hidden="true" />{downloadingId === row.id ? 'PDF…' : 'PDF'}
                                </button>
                              ) : null}
                              {canPay && row.payment_id ? (
                                <button
                                  type="button"
                                  className={actionClass}
                                  onClick={() => setPaymentTarget({
                                    action: 'record_receipt',
                                    id: row.payment_id!,
                                    label: `${row.student_name} · ${row.invoice_number}`,
                                    date: row.issued_on,
                                    balance: row.balance,
                                  })}
                                >
                                  Record payment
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
              <p className="border-y border-slate-200 py-5 text-sm text-academy-muted dark:border-white/10">No matching invoices.</p>
            )}

            {register.data && (register.data.total > invoicePageSize || page > 0) ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-academy-muted">
                  {rows.length ? `${page * invoicePageSize + 1}–${page * invoicePageSize + rows.length} of ${register.data.total}` : `${register.data.total} invoices`}
                </p>
                <div className="flex gap-2">
                  <button type="button" className={financeSecondary} disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
                  <button type="button" className={financeSecondary} disabled={(page + 1) * invoicePageSize >= register.data.total} onClick={() => setPage(page + 1)}>Next</button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      {issuerOpen ? (
        <InvoiceIssuerDialog
          onClose={() => setIssuerOpen(false)}
          onSaved={(feedback) => {
            setIssuerOpen(false);
            refresh(feedback);
          }}
        />
      ) : null}

      {editorInvoiceId !== undefined ? (
        <InvoiceEditorDialog
          invoiceId={editorInvoiceId}
          initialStudentId={params.get('student') ?? undefined}
          onClose={() => setEditorInvoiceId(undefined)}
          onSaved={(savedId, feedback) => {
            setEditorInvoiceId(undefined);
            setDetailInvoiceId(savedId);
            refresh(feedback);
          }}
        />
      ) : null}

      {detailInvoiceId ? (
        <InvoiceDetailDialog
          invoiceId={detailInvoiceId}
          issuerConfigured={issuerReady}
          onClose={() => setDetailInvoiceId(null)}
          onEditDraft={(id) => {
            setDetailInvoiceId(null);
            setEditorInvoiceId(id);
          }}
          onOpenIssuer={() => setIssuerOpen(true)}
          onChanged={(feedback) => refresh(feedback)}
        />
      ) : null}

      {paymentTarget ? (
        <FinanceActionDialog
          target={paymentTarget}
          onClose={() => setPaymentTarget(undefined)}
          onSaved={(feedback) => {
            setPaymentTarget(undefined);
            refresh(feedback);
          }}
        />
      ) : null}
    </DashboardShell>
  );
}
