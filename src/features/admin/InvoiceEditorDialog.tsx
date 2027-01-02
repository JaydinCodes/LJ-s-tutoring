import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2 } from 'lucide-react';
import { FormField, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useModalDialog } from '../../hooks/useModalDialog';
import { financeDate, financeToday, formatZar } from './adminFinanceRepository';
import {
  loadBillableSessions,
  loadInvoiceDetail,
  saveInvoiceAction,
  type BillableSession,
} from './adminInvoicingRepository';
import { FinanceAccountPicker, financePrimary, financeSecondary } from './FinanceActionDialog';
import { formatPaymentArrangement } from './adminStudentsRepository';
import { requireSupabase } from '../../lib/supabase/client';

interface SelectedSessionLine {
  sessionId: string;
  date: string;
  subject: string;
  minutes: number;
  unitPrice: string;
  configuredGroupRate: boolean;
}

interface ManualLineDraft {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

function defaultDueDate() {
  const base = new Date(`${financeToday()}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + 14);
  return base.toISOString().slice(0, 10);
}

function roundMoney(value: number) {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

function sessionAmount(minutes: number, unitPrice: string, flatFee = false) {
  const rate = Number(unitPrice);
  if (!Number.isFinite(rate) || rate < 0) return 0;
  return roundMoney(rate * (flatFee ? 1 : minutes / 60));
}

function manualAmount(quantity: string, unitPrice: string) {
  const qty = Number(quantity);
  const rate = Number(unitPrice);
  if (!Number.isFinite(qty) || !Number.isFinite(rate) || qty <= 0 || rate < 0) return 0;
  return roundMoney(qty * rate);
}

export function InvoiceEditorDialog({ invoiceId, initialStudentId, onClose, onSaved }: {
  invoiceId: string | null;
  initialStudentId?: string;
  onClose: () => void;
  onSaved: (id: string, message: string) => void;
}) {
  const dialog = useRef<HTMLElement>(null);
  const request = useRef<{ id: string; payload: string }>();
  const submitting = useRef(false);
  const hydrated = useRef(false);
  const isEdit = Boolean(invoiceId);

  const [studentId, setStudentId] = useState(initialStudentId ?? '');
  const [studentName, setStudentName] = useState('');
  const [revision, setRevision] = useState<number | null>(null);
  const [dueOn, setDueOn] = useState(defaultDueDate);
  const [discount, setDiscount] = useState('0.00');
  const [defaultRate, setDefaultRate] = useState('350.00');
  const [studentRateHint, setStudentRateHint] = useState('');
  const [selectedSessions, setSelectedSessions] = useState<Record<string, SelectedSessionLine>>({});
  const [manualLines, setManualLines] = useState<ManualLineDraft[]>([]);
  const [sessionPage, setSessionPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');

  const close = () => { if (!submitting.current) onClose(); };
  useModalDialog({ dialogRef: dialog, onClose: close, open: true });

  const existing = useAsyncResource(
    async () => {
      if (!invoiceId) return null;
      const detail = await loadInvoiceDetail(invoiceId);
      if (!detail.lines.some((line) => line.group_rate_applied)) return { ...detail, groupRates: new Map<string, number>() };
      const { data, error } = await requireSupabase().from('invoice_billable_sessions')
        .select('id, configured_rate').eq('reserved_by', invoiceId).eq('session_type', 'group');
      if (error) throw error;
      const groupRates = new Map(data.flatMap((row) =>
        row.id && row.configured_rate != null ? [[row.id, row.configured_rate] as const] : []));
      return { ...detail, groupRates };
    },
    [invoiceId],
  );

  useEffect(() => {
    if (!existing.data || hydrated.current) return;
    hydrated.current = true;
    const { invoice, lines, groupRates } = existing.data;
    setStudentId(invoice.student_id ?? '');
    setStudentName(invoice.student_name ?? '');
    setRevision(invoice.revision ?? null);
    setDueOn(invoice.due_on ?? defaultDueDate());
    setDiscount(Number(invoice.discount ?? 0).toFixed(2));
    const sessionsMap: Record<string, SelectedSessionLine> = {};
    const manuals: ManualLineDraft[] = [];
    for (const line of lines) {
      if (line.session_id) {
        const subject = line.description.replace(/ (?:tutoring|group session) - \d{4}-\d{2}-\d{2}$/, '');
        sessionsMap[line.session_id] = {
          sessionId: line.session_id,
          date: line.session_date ?? '',
          subject,
          minutes: line.group_approved_minutes ?? line.minutes ?? 60,
          unitPrice: Number(groupRates.get(line.session_id) ?? line.unit_price).toFixed(2),
          configuredGroupRate: line.group_rate_applied,
        };
      } else {
        manuals.push({
          key: `manual-${line.position}`,
          description: line.description,
          quantity: String(line.quantity),
          unitPrice: Number(line.unit_price).toFixed(2),
        });
      }
    }
    setSelectedSessions(sessionsMap);
    setManualLines(manuals);
  }, [existing.data]);

  const billable = useAsyncResource(
    () => (studentId ? loadBillableSessions(studentId, invoiceId, sessionPage) : Promise.resolve({ rows: [] as BillableSession[], hasNext: false })),
    [studentId, invoiceId, sessionPage],
  );

  const selectedSessionList = useMemo(
    () => Object.values(selectedSessions).sort((a, b) => b.date.localeCompare(a.date) || a.sessionId.localeCompare(b.sessionId)),
    [selectedSessions],
  );

  const subtotal = useMemo(() => {
    const sessionCents = selectedSessionList.reduce((sum, item) => sum + Math.round(sessionAmount(item.minutes, item.unitPrice, item.configuredGroupRate) * 100), 0);
    const manualCents = manualLines.reduce((sum, item) => sum + Math.round(manualAmount(item.quantity, item.unitPrice) * 100), 0);
    return (sessionCents + manualCents) / 100;
  }, [selectedSessionList, manualLines]);

  const numericDiscount = Number(discount);
  const effectiveDiscount = Number.isFinite(numericDiscount) && numericDiscount >= 0 ? roundMoney(numericDiscount) : 0;
  const total = roundMoney(subtotal - effectiveDiscount);

  function handleStudentChange(nextId: string) {
    setStudentId(nextId);
    setSessionPage(0);
    setSelectedSessions({});
    setSaveError('');
    setStudentRateHint('');
  }

  useEffect(() => {
    if (isEdit || !studentId) return;
    let active = true;
    void (async () => {
      try {
        const client = requireSupabase();
        const { data } = await client
          .from('students')
          .select('default_hourly_rate, payment_arrangement')
          .eq('id', studentId)
          .maybeSingle();
        if (!active || !data) return;
        const row = data as { default_hourly_rate?: number | null; payment_arrangement?: string | null };
        const arrangement = formatPaymentArrangement(row.payment_arrangement);
        if (row.default_hourly_rate != null) {
          setDefaultRate(Number(row.default_hourly_rate).toFixed(2));
          setStudentRateHint(`Student individual rate applied: ${formatZar(Number(row.default_hourly_rate))}/h · ${arrangement}`);
        } else {
          setDefaultRate('350.00');
          setStudentRateHint(`Payment arrangement: ${arrangement} (using standard rate R350.00/h)`);
        }
      } catch {
        // Keep standard fallback rate if lookup fails.
      }
    })();
    return () => {
      active = false;
    };
  }, [isEdit, studentId]);

  function toggleSession(session: BillableSession) {
    if (!session.id) return;
    const id = session.id;
    const group = session.session_type === 'group';
    setSelectedSessions((current) => {
      if (current[id]) {
        const next = { ...current };
        delete next[id];
        return next;
      }
      if (group && (session.billing_status !== 'ready' || session.configured_rate == null)) return current;
      return {
        ...current,
        [id]: {
          sessionId: id,
          date: session.date ?? '',
          subject: session.subject ?? 'Tutoring',
          minutes: session.duration_minutes ?? 60,
          unitPrice: group ? String(session.configured_rate) : defaultRate || '350.00',
          configuredGroupRate: group,
        },
      };
    });
  }

  function applyDefaultRateToSelected() {
    setSelectedSessions((current) => {
      const next: Record<string, SelectedSessionLine> = {};
      for (const [id, item] of Object.entries(current)) {
        next[id] = item.configuredGroupRate ? item : { ...item, unitPrice: defaultRate || '0.00' };
      }
      return next;
    });
  }

  function addManualLine() {
    setManualLines((current) => [
      ...current,
      { key: crypto.randomUUID(), description: '', quantity: '1', unitPrice: '0.00' },
    ]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (!studentId) {
      setSaveError('Select a student before saving the invoice draft.');
      return;
    }
    const lines: Array<Record<string, string | number>> = [];
    for (const session of selectedSessionList) {
      lines.push({ session_id: session.sessionId, unit_price: session.unitPrice.trim() });
    }
    for (const line of manualLines) {
      lines.push({
        description: line.description.trim(),
        quantity: line.quantity.trim(),
        unit_price: line.unitPrice.trim(),
      });
    }
    if (!lines.length) {
      setSaveError('Add at least one completed tutoring session or manual line item.');
      return;
    }
    if (effectiveDiscount > subtotal) {
      setSaveError('The discount cannot exceed the invoice subtotal.');
      return;
    }

    const input: Record<string, unknown> = {
      due_on: dueOn,
      discount: discount.trim() || '0',
      lines,
    };
    if (invoiceId) {
      input.id = invoiceId;
      input.revision = revision;
    } else {
      input.student_id = studentId;
    }
    const payload = JSON.stringify(input);
    if (request.current?.payload !== payload) request.current = { id: crypto.randomUUID(), payload };

    submitting.current = true;
    setBusy(true);
    setSaveError('');
    try {
      const savedId = await saveInvoiceAction('save', input as never, request.current.id);
      onSaved(savedId, isEdit ? 'Invoice draft updated.' : 'Invoice draft created.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save the invoice draft.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-auto bg-slate-950/55 p-3" data-lenis-prevent>
      <section
        aria-labelledby="invoice-editor-title"
        aria-modal="true"
        className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-academy-navy shadow-2xl dark:border-white/15 dark:bg-slate-900 dark:text-white"
        data-lenis-prevent
        ref={dialog}
        role="dialog"
        tabIndex={-1}
      >
        <h2 id="invoice-editor-title" className="font-display text-2xl font-semibold">
          {isEdit ? 'Edit invoice draft' : 'New student invoice'}
        </h2>
        <p className="mt-1 text-sm text-academy-muted">
          Select completed, approved tutoring sessions or add manual items. Claimed sessions are reserved so they cannot be billed twice.
        </p>

        {isEdit && existing.loading ? <div className="mt-4"><LoadingState title="Loading invoice draft" /></div> : null}
        {isEdit && existing.error ? <div className="mt-4"><ErrorState title="Invoice draft unavailable" description={existing.error} onRetry={() => void existing.reload()} /></div> : null}
        {isEdit && existing.data && existing.data.invoice.status !== 'draft' ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-red-700 dark:text-red-300">Only draft invoices can be edited.</p>
            <button type="button" className={financeSecondary} onClick={close}>Close</button>
          </div>
        ) : (!isEdit || existing.data) ? (
          <form className="mt-4 space-y-5" onSubmit={(event) => void submit(event)}>
            <fieldset disabled={busy} className="space-y-5">
              {isEdit ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-white/10 dark:bg-slate-950/50">
                  <span className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Student</span>
                  <p className="mt-0.5 font-semibold">{studentName || 'Student'}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <FinanceAccountPicker kind="student" selectedId={studentId} onSelect={handleStudentChange} />
                  {studentRateHint ? (
                    <p className="rounded-lg border border-academy-aegean/25 bg-academy-mist/40 px-3 py-1.5 text-xs font-medium text-academy-navy dark:border-academy-gold/25 dark:bg-white/5 dark:text-slate-200">
                      {studentRateHint}
                    </p>
                  ) : null}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <FormField label="Due date">
                  <TextInput name="due_on" type="date" min="1900-01-01" max="9999-12-31" required value={dueOn} onChange={(event) => setDueOn(event.target.value)} />
                </FormField>
                <FormField label="Default hourly rate (ZAR/h)">
                  <TextInput name="default_rate" type="number" inputMode="decimal" min="0" max="9999999999.99" step="0.01" value={defaultRate} onChange={(event) => setDefaultRate(event.target.value)} />
                </FormField>
                <FormField label="Discount (ZAR)">
                  <TextInput name="discount" type="number" inputMode="decimal" min="0" max="9999999999.99" step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)} />
                </FormField>
              </div>

              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Completed tutoring sessions</h3>
                    <p className="text-xs text-academy-muted">Approved sessions with present or late attendance that have not been billed yet.</p>
                  </div>
                  {selectedSessionList.length > 0 ? (
                    <button type="button" className={financeSecondary} onClick={applyDefaultRateToSelected}>
                      Apply {formatZar(Number(defaultRate) || 0)}/h to selected
                    </button>
                  ) : null}
                </div>

                {!studentId ? (
                  <p className="mt-3 text-sm text-academy-muted">Choose a student to load billable sessions.</p>
                ) : billable.loading ? (
                  <p role="status" className="mt-3 text-sm text-academy-muted">Loading completed sessions…</p>
                ) : billable.error ? (
                  <div className="mt-3"><ErrorState title="Sessions unavailable" description={billable.error} onRetry={() => void billable.reload()} /></div>
                ) : billable.data && billable.data.rows.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-white/10 dark:border-white/10">
                      {billable.data.rows.map((session) => {
                        if (!session.id) return null;
                        const id = session.id;
                        const selected = selectedSessions[id];
                        const minutes = session.duration_minutes ?? 60;
                        const group = session.session_type === 'group';
                        const billingIssue = session.billing_status === 'legacy_review' ? 'Earlier group invoice requires review'
                          : session.billing_status === 'missing_rate' ? 'Set a group fee effective on the session date'
                            : session.billing_status === 'missing_programme' ? 'Link this group booking to a class before invoicing' : null;
                        return (
                          <div key={id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm">
                            <label htmlFor={`session-check-${id}`} className="flex min-w-44 flex-1 cursor-pointer items-center gap-2.5">
                              <input
                                id={`session-check-${id}`}
                                type="checkbox"
                                className="h-4 w-4 rounded border-slate-300 text-academy-navy focus:ring-academy-aegean"
                                checked={Boolean(selected)}
                                disabled={!selected && Boolean(billingIssue)}
                                onChange={() => toggleSession(session)}
                              />
                              <span className="min-w-0">
                                {session.subject || 'Tutoring'}{group ? ' · Group session' : ''}
                                <span className="block text-xs font-normal text-academy-muted">{financeDate(session.date)} · {minutes} min</span>
                                {billingIssue ? <span className="block text-xs font-normal text-amber-800 dark:text-amber-300">{billingIssue}</span> : null}
                              </span>
                            </label>
                            {selected ? (
                              <div className="flex items-center gap-2">
                                <label htmlFor={`session-rate-${id}`} className="text-xs font-semibold text-academy-muted">
                                  {group ? 'Fee per session (ZAR)' : 'Rate (ZAR/h)'}
                                </label>
                                <input
                                  id={`session-rate-${id}`}
                                  aria-label={`${group ? 'Group fee' : 'Hourly rate'} for ${session.subject || 'Tutoring'} on ${session.date}`}
                                  className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm font-normal text-academy-navy tabular-nums dark:border-white/20 dark:bg-slate-950 dark:text-white"
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  max="9999999999.99"
                                  step="0.01"
                                  required
                                  readOnly={group}
                                  value={selected.unitPrice}
                                  onChange={(event) => {
                                    const value = event.target.value;
                                    setSelectedSessions((current) => ({
                                      ...current,
                                      [id]: { ...selected, unitPrice: value },
                                    }));
                                  }}
                                />
                                <span className="w-24 text-right text-sm font-semibold tabular-nums">
                                  {formatZar(sessionAmount(minutes, selected.unitPrice, group))}
                                </span>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                    {sessionPage > 0 || billable.data.hasNext ? (
                      <div className="flex justify-end gap-2 pt-1">
                        <button type="button" className={financeSecondary} disabled={sessionPage === 0} onClick={() => setSessionPage((p) => p - 1)}>Previous sessions</button>
                        <button type="button" className={financeSecondary} disabled={!billable.data.hasNext} onClick={() => setSessionPage((p) => p + 1)}>Next sessions</button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-academy-muted">No unbilled completed sessions available for this student. You can still add manual line items below.</p>
                )}

                {selectedSessionList.length > 0 ? (
                  <p className="mt-2 text-xs font-semibold text-academy-aegean dark:text-academy-gold">
                    {selectedSessionList.length} {selectedSessionList.length === 1 ? 'session' : 'sessions'} selected on this invoice.
                  </p>
                ) : null}
              </div>

              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Manual line items</h3>
                    <p className="text-xs text-academy-muted">Add materials, assessment packs, registration fees or other charges.</p>
                  </div>
                  <button type="button" className={financeSecondary} onClick={addManualLine}>
                    <Plus size={15} aria-hidden="true" />Add manual item
                  </button>
                </div>

                {manualLines.length > 0 ? (
                  <div className="mt-3 space-y-3">
                    {manualLines.map((line, index) => (
                      <div key={line.key} className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-[minmax(0,1fr)_5.5rem_7rem_auto] sm:items-end dark:border-white/10 dark:bg-slate-950/40">
                        <FormField label={`Item ${index + 1} description`}>
                          <TextInput
                            required
                            maxLength={160}
                            placeholder="e.g. Grade 9 study workbook"
                            value={line.description}
                            onChange={(event) => {
                              const value = event.target.value;
                              setManualLines((rows) => rows.map((item) => item.key === line.key ? { ...item, description: value } : item));
                            }}
                          />
                        </FormField>
                        <FormField label="Qty">
                          <TextInput
                            required
                            type="number"
                            inputMode="decimal"
                            min="0.001"
                            max="99999.999"
                            step="0.001"
                            value={line.quantity}
                            onChange={(event) => {
                              const value = event.target.value;
                              setManualLines((rows) => rows.map((item) => item.key === line.key ? { ...item, quantity: value } : item));
                            }}
                          />
                        </FormField>
                        <FormField label="Unit (ZAR)">
                          <TextInput
                            required
                            type="number"
                            inputMode="decimal"
                            min="0"
                            max="9999999999.99"
                            step="0.01"
                            value={line.unitPrice}
                            onChange={(event) => {
                              const value = event.target.value;
                              setManualLines((rows) => rows.map((item) => item.key === line.key ? { ...item, unitPrice: value } : item));
                            }}
                          />
                        </FormField>
                        <div className="flex items-center justify-between gap-2 sm:justify-end">
                          <span className="text-sm font-semibold tabular-nums">{formatZar(manualAmount(line.quantity, line.unitPrice))}</span>
                          <button
                            type="button"
                            aria-label={`Remove item ${index + 1}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-red-50 hover:text-red-700 dark:border-white/15 dark:text-slate-300 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                            onClick={() => setManualLines((rows) => rows.filter((item) => item.key !== line.key))}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-academy-muted">No manual line items added.</p>
                )}
              </div>

              <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 text-sm dark:border-white/10 dark:bg-white/10">
                <div className="bg-slate-50 px-3 py-2.5 dark:bg-slate-950/60">
                  <dt className="text-xs font-semibold text-academy-muted">Subtotal</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{formatZar(subtotal)}</dd>
                </div>
                <div className="bg-slate-50 px-3 py-2.5 dark:bg-slate-950/60">
                  <dt className="text-xs font-semibold text-academy-muted">Discount</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{formatZar(effectiveDiscount)}</dd>
                </div>
                <div className="bg-slate-50 px-3 py-2.5 dark:bg-slate-950/60">
                  <dt className="text-xs font-semibold text-academy-muted">Invoice total</dt>
                  <dd className={`mt-0.5 font-semibold tabular-nums ${total < 0 ? 'text-red-700 dark:text-red-300' : ''}`}>{formatZar(total)}</dd>
                </div>
              </dl>
            </fieldset>

            {saveError ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">{saveError}</p> : null}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" className={financeSecondary} disabled={busy} onClick={close}>Cancel</button>
              <button type="submit" className={financePrimary} disabled={busy}>
                {busy ? 'Saving…' : isEdit ? 'Update draft' : 'Save draft'}
              </button>
            </div>
          </form>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}
