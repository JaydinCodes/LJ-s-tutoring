import { useDeferredValue, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useModalDialog } from '../../hooks/useModalDialog';
import { financeToday, formatZar, loadFinanceAccount, loadFinanceAccounts, saveFinanceAction, type FinanceAction } from './adminFinanceRepository';

export const financePrimary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-academy-navy px-3.5 text-sm font-semibold text-white hover:bg-academy-aegean focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-academy-aegean disabled:opacity-50 dark:bg-academy-gold dark:text-academy-navy';
export const financeSecondary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 px-3.5 text-sm font-semibold text-academy-navy hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-academy-aegean disabled:opacity-50 dark:border-white/20 dark:text-white dark:hover:bg-white/10';

const titles: Record<FinanceAction, string> = {
  create_charge: 'Add student bill',
  record_receipt: 'Record payment',
  reverse_receipt: 'Reverse receipt',
  void_charge: 'Void bill',
  create_payout: 'Add tutor payout',
  settle_payout: 'Mark payout paid',
  void_payout: 'Void payout',
  create_expense: 'Record expense',
  void_expense: 'Void expense',
};

export interface FinanceDialogTarget {
  action: FinanceAction;
  id?: string;
  label?: string | null;
  date?: string | null;
  balance?: number | null;
}

export function FinanceActionDialog({ target, onClose, onSaved }: {
  target: FinanceDialogTarget;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { action, id, label, date, balance } = target;
  const dialog = useRef<HTMLElement>(null);
  const request = useRef<{ id: string; payload: string }>();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isBill = action === 'create_charge';
  const isManualPayout = action === 'create_payout' && !id;
  const isExpense = action === 'create_expense';
  const isReceipt = action === 'record_receipt';
  const isReversal = action === 'reverse_receipt';
  const isVoid = action.startsWith('void_');
  const today = financeToday();
  const dateLabel = isBill ? 'Billing date' : isExpense ? 'Expense date' : isReversal ? 'Reversal date' : 'Payment date';
  const showDate = isBill || isExpense || isReceipt || isReversal || action === 'settle_payout';
  const showAmount = isBill || isManualPayout || isExpense || isReceipt;
  const close = () => { if (!submitting.current) onClose(); };
  useModalDialog({ dialogRef: dialog, onClose: close, open: true });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    const input = Object.fromEntries(Array.from(data, ([key, value]) => [key, String(value).trim()])
      .filter(([, value]) => value.length > 0));
    if (id) input.id = id;
    const payload = JSON.stringify(input);
    if (request.current?.payload !== payload) request.current = { id: crypto.randomUUID(), payload };
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      await saveFinanceAction(request.current.id, action, input);
      onSaved('Transaction saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the transaction.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-auto bg-slate-950/55 p-3" data-lenis-prevent>
      <section aria-labelledby="finance-action-title" aria-modal="true" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-academy-navy shadow-2xl dark:border-white/15 dark:bg-slate-900 dark:text-white" data-lenis-prevent ref={dialog} role="dialog" tabIndex={-1}>
        <h2 id="finance-action-title" className="font-display text-2xl font-semibold">{titles[action]}</h2>
        {label ? <p className="mt-1 break-words text-sm text-academy-muted">{label}</p> : null}
        {isReceipt && balance != null ? <p className="mt-1 text-sm">Current balance {formatZar(balance)}</p> : null}
        {isVoid || isReversal ? <p className="mt-3 text-sm">The original record will remain in the financial history.</p> : null}
        <form className="mt-4 space-y-3" onSubmit={(event) => void submit(event)}>
          <fieldset disabled={busy} className="space-y-3">
            {isBill || isManualPayout ? <FinanceAccountPicker kind={isBill ? 'student' : 'tutor'} /> : null}
            {isBill || isExpense ? (
              <FormField label={isBill ? 'Description' : 'Category'}><TextInput name="label" required maxLength={100} /></FormField>
            ) : null}
            {showAmount ? (
              <FormField label="Amount (ZAR)">
                <TextInput name="amount" required type="number" inputMode="decimal" min="0.01" max={isReceipt ? balance ?? undefined : '9999999999.99'} step="0.01" defaultValue={isReceipt ? balance?.toFixed(2) : undefined} />
              </FormField>
            ) : null}
            {showDate ? (
              <FormField label={dateLabel}><TextInput name="date" required type="date" min={isReversal ? date ?? '1900-01-01' : '1900-01-01'} max={today} defaultValue={today} /></FormField>
            ) : null}
            {isBill ? <FormField label="Due date"><TextInput name="due_date" type="date" min="1900-01-01" max="9999-12-31" /></FormField> : null}
            {isManualPayout ? <FormField label="Payment period (YYYY-MM)"><TextInput name="label" required pattern="[0-9]{4}-(0[1-9]|1[0-2])" maxLength={7} defaultValue={today.slice(0, 7)} /></FormField> : null}
            {isBill || isManualPayout || isExpense ? <FormField label="Notes (optional)"><TextInput name="notes" maxLength={500} /></FormField> : null}
          </fieldset>
          {error ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button type="button" className={financeSecondary} disabled={busy} onClick={close}>Cancel</button>
            <button type="submit" className={financePrimary} disabled={busy}>{busy ? 'Saving…' : titles[action]}</button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}

export function FinanceAccountPicker({ kind, selectedId, onSelect }: {
  kind: 'student' | 'tutor';
  selectedId?: string;
  onSelect?: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [selected, select] = useState('');
  const query = useDeferredValue(search);
  const { data, loading, error, reload } = useAsyncResource(() => loadFinanceAccounts(kind, query), [kind, query]);
  const current = selectedId ?? selected;
  const inResults = !loading && !error && Boolean(data?.some((account) => account.id === current));
  const preselected = useAsyncResource(
    () => current && !inResults ? loadFinanceAccount(kind, current) : Promise.resolve(null),
    [kind, current, inResults],
  );
  const outsideResults = !inResults && preselected.data?.id === current ? preselected.data : null;
  const label = kind === 'student' ? 'Student' : 'Tutor';

  function changeAccount(id: string) {
    if (selectedId === undefined) select(id);
    onSelect?.(id);
  }

  return (
    <div className="space-y-2">
      <FormField label={`Find ${kind}`}>
        <TextInput value={search} onChange={(event) => { setSearch(event.target.value); changeAccount(''); }} maxLength={100} />
      </FormField>
      <FormField label={label}>
        <select aria-label={label} className={inputClassName} name="account_id" required
          value={inResults || outsideResults ? current : ''} onChange={(event) => changeAccount(event.target.value)}>
          <option value="">{loading ? 'Searching…' : `Select a ${kind}`}</option>
          {outsideResults ? <option value={current}>{outsideResults.label}</option> : null}
          {!loading && !error && data?.map((account) => account.id && <option key={account.id} value={account.id}>{account.label}</option>)}
        </select>
      </FormField>
      {!loading && !error && !data?.length ? <p role="status" className="text-sm text-academy-muted">No matching active {kind}s.</p> : null}
      {error ? <button type="button" className={financeSecondary} onClick={() => void reload()}>Retry account search</button> : null}
      {preselected.error ? <button type="button" className={financeSecondary} onClick={() => void preselected.reload()}>Retry selected account</button> : null}
    </div>
  );
}
