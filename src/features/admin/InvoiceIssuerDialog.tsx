import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { FormField, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useModalDialog } from '../../hooks/useModalDialog';
import { issuerFields, loadInvoiceIssuer, saveInvoiceAction } from './adminInvoicingRepository';
import { financePrimary, financeSecondary } from './FinanceActionDialog';

export function InvoiceIssuerDialog({ onClose, onSaved }: {
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const dialog = useRef<HTMLElement>(null);
  const request = useRef<{ id: string; payload: string }>();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const { data, loading, error, reload } = useAsyncResource(loadInvoiceIssuer, []);
  const close = () => { if (!submitting.current) onClose(); };
  useModalDialog({ dialogRef: dialog, onClose: close, open: true });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = new FormData(event.currentTarget);
    const input: Record<string, string> = {};
    for (const [key] of issuerFields) {
      const value = String(form.get(key) ?? '').trim();
      if (value) input[key] = value;
    }
    const payload = JSON.stringify(input);
    if (request.current?.payload !== payload) request.current = { id: crypto.randomUUID(), payload };
    submitting.current = true;
    setBusy(true);
    setSaveError('');
    try {
      await saveInvoiceAction('settings', input, request.current.id);
      onSaved('Company and banking details saved.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save issuer details.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-auto bg-slate-950/55 p-3" data-lenis-prevent>
      <section
        aria-labelledby="invoice-issuer-title"
        aria-modal="true"
        className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-academy-navy shadow-2xl dark:border-white/15 dark:bg-slate-900 dark:text-white"
        data-lenis-prevent
        ref={dialog}
        role="dialog"
        tabIndex={-1}
      >
        <h2 id="invoice-issuer-title" className="font-display text-2xl font-semibold">Company &amp; banking details</h2>
        <p className="mt-1 text-sm text-academy-muted">Printed on issued PDF invoices and payment receipts. Changes apply to newly issued invoices only.</p>
        {loading ? <div className="mt-4"><LoadingState title="Loading issuer details" /></div> : null}
        {error ? <div className="mt-4"><ErrorState title="Issuer details unavailable" description={error} onRetry={() => void reload()} /></div> : null}
        {!loading && !error ? (
          <form className="mt-4 space-y-3" onSubmit={(event) => void submit(event)}>
            <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
              {issuerFields.map(([key, label]) => (
                <div key={key} className={key === 'company_name' || key === 'address' ? 'sm:col-span-2' : ''}>
                  <FormField
                    label={label}
                    hint={key === 'account_number' ? 'Digits only (4–30 digits)' : key === 'branch_code' ? '6-digit South African branch code' : undefined}
                  >
                    <TextInput
                      name={key}
                      required={key !== 'registration'}
                      maxLength={240}
                      type={key === 'email' ? 'email' : 'text'}
                      inputMode={key === 'account_number' || key === 'branch_code' ? 'numeric' : undefined}
                      pattern={key === 'account_number' ? '[0-9]{4,30}' : key === 'branch_code' ? '[0-9]{6}' : undefined}
                      defaultValue={data?.[key] ?? ''}
                    />
                  </FormField>
                </div>
              ))}
            </fieldset>
            {saveError ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">{saveError}</p> : null}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" className={financeSecondary} disabled={busy} onClick={close}>Cancel</button>
              <button type="submit" className={financePrimary} disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
            </div>
          </form>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}
