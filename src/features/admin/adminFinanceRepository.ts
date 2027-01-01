import { FunctionsHttpError } from '@supabase/supabase-js';
import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import { southAfricanDateKey } from '../../lib/utils/format';
import type { Database } from '../../types/database';

type FinanceViews = Database['public']['Views'];
export type FinanceEntry = FinanceViews['finance_entries']['Row'];
export type FinanceKind = 'billing' | 'receipts' | 'payouts' | 'expenses';
export type FinanceReport = Database['public']['Functions']['finance_monthly_report']['Returns'][number];
export type FinancePayrollItem = FinanceViews['finance_payroll_items']['Row'];

export interface FinanceFilters {
  kind: FinanceKind;
  search: string;
  status: string;
  from: string;
  to: string;
  charge: string | null;
}

export function financeToday() {
  return southAfricanDateKey();
}

export function financeDate(value: string | null) {
  return value ? new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value)) : 'Undated';
}

const zar = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' });
export const formatZar = (value: number) => zar.format(value);

export async function loadFinanceReport(from: string, to: string) {
  return callRpc(requireSupabase(), 'finance_monthly_report', { p_from: from, p_to: to });
}

function contains(value: string) {
  return `%${value.replace(/[\\%_]/g, '\\$&')}%`;
}

export async function loadFinanceEntries(filters: FinanceFilters, offset = 0, limit = 25) {
  let query = requireSupabase().from('finance_entries').select('*', { count: 'exact' }).eq('kind', filters.kind);
  if (filters.search.trim()) query = query.ilike('search_text', contains(filters.search.trim()));
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.from) query = query.gte('entry_date', filters.from);
  if (filters.to) query = query.lte('entry_date', filters.to);
  if (filters.charge) query = query.eq('related_id', filters.charge);
  const { data, count, error } = await query.order('entry_date', { ascending: false, nullsFirst: false })
    .order('id').range(offset, offset + limit - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}

export async function loadFinanceAccounts(kind: 'student' | 'tutor', search: string) {
  const { data, error } = await requireSupabase().from('finance_contacts').select('id,label')
    .eq('kind', kind).ilike('label', contains(search.trim())).order('label').order('id').limit(25);
  if (error) throw error;
  return data;
}

export async function loadFinanceAccount(kind: 'student' | 'tutor', id: string) {
  const { data, error } = await requireSupabase().from('finance_contacts').select('id,label')
    .eq('kind', kind).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function loadFinancePayroll(week: string) {
  const { data, error } = await requireSupabase().from('finance_payroll_items').select('*')
    .eq('period_start', week).order('tutor_name').order('id');
  if (error) throw error;
  return data;
}

export type FinanceAction =
  | 'create_charge' | 'record_receipt' | 'reverse_receipt' | 'void_charge'
  | 'create_payout' | 'settle_payout' | 'void_payout' | 'create_expense' | 'void_expense';

type FinanceActionInput = Partial<Record<'id' | 'account_id' | 'date' | 'amount' | 'due_date' | 'label' | 'notes', string>>;

const actionErrors: Record<string, string> = {
  finance_admin_required: 'Sign in with an active administrator account to manage finance.',
  finance_amount_exceeds_balance: 'The amount exceeds the available balance on the payment date. Refresh the bill and check its payment history.',
  finance_charge_has_receipts: 'Reverse the receipts before voiding this bill.',
  finance_charge_unavailable: 'This bill is unavailable or has already been voided.',
  finance_duplicate: 'This transaction already exists. Refresh the records before trying again.',
  finance_expense_unavailable: 'This expense is unavailable or has already been voided.',
  finance_invalid_amount: 'Enter a positive ZAR amount with up to two decimal places.',
  finance_invalid_charge: 'Select an active student and enter a due date on or after the billing date.',
  finance_invalid_details: 'Check the dates, amount and length of the details you entered.',
  finance_invalid_receipt_date: 'Choose a date on or after the bill or original receipt date, up to today.',
  finance_invalid_reversal: 'Only a dated payment receipt can be reversed.',
  finance_invalid_payout: 'Select an active tutor and enter a valid amount and period or settlement date.',
  finance_payroll_unavailable: 'This payroll statement is unavailable for payout. Refresh payroll and check that the week is locked.',
  finance_payout_unavailable: 'This payout is unavailable or its status has already changed.',
  finance_payout_date_unknown: 'This legacy payout has no payment date and needs reconciliation before it can be voided.',
};

export async function saveFinanceAction(requestId: string, action: FinanceAction, input: FinanceActionInput) {
  const { error } = await requireSupabase().functions.invoke('admin-finance', { body: { requestId, action, input } });
  if (!error) return;
  const body: unknown = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
  const code = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' ? body.error : '';
  throw new Error(actionErrors[code] ?? 'The transaction could not be confirmed. Check your connection and retry.');
}

export function downloadFinanceCsv(filename: string, rows: Array<Array<string | number | null>>) {
  const csv = rows.map((row) => row.map((value) => {
    if (typeof value === 'number') return String(value);
    const raw = value ?? '';
    const safe = /^(?:\s*[=+@-]|[\t\r\n])/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportFinanceEntries(filters: FinanceFilters) {
  const records: FinanceEntry[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { rows } = await loadFinanceEntries(filters, offset, pageSize);
    records.push(...rows);
    if (rows.length < pageSize) break;
  }
  downloadFinanceCsv(`finance-${filters.kind}.csv`, [
    ['ID', 'Account', 'Reference', 'Date', 'Amount (ZAR)', 'Received (ZAR)', 'Balance (ZAR)', 'Status', 'Notes', 'Related record'],
    ...records.map((row) => [row.id, row.label, row.detail, row.entry_date, row.amount, row.received, row.balance, row.status, row.notes, row.related_id]),
  ]);
}
