import { FunctionsHttpError } from '@supabase/supabase-js';
import { requireSupabase } from '../../lib/supabase/client';
import type { Database, Json } from '../../types/database';

export type StudentInvoice = Database['public']['Views']['student_invoice_register']['Row'];
export type InvoiceLine = Database['public']['Tables']['student_invoice_lines']['Row'];
export type InvoiceReceipt = Database['public']['Views']['student_invoice_receipts']['Row'];
export type BillableSession = Database['public']['Views']['invoice_billable_sessions']['Row'];
export type InvoiceIssuerDetails = Partial<Record<(typeof issuerFields)[number][0], string | null>>;
export type InvoiceStatus = (typeof invoiceStatuses)[number];

export const issuerFields = [
  ['company_name', 'Registered company or trading name'],
  ['address', 'Business address'],
  ['email', 'Billing email'],
  ['registration', 'Registration or tax number (optional)'],
  ['bank', 'Bank name'],
  ['account_holder', 'Account holder'],
  ['account_number', 'Account number'],
  ['branch_code', 'Branch code'],
] as const;

export const invoiceStatuses = ['draft', 'issued', 'partially_paid', 'paid', 'overdue', 'voided'] as const;
export const invoicePageSize = 25;
export const sessionPageSize = 20;

export async function loadInvoiceRegister(status: string, search: string, page: number) {
  const offset = page * invoicePageSize;
  const trimmed = search.trim();
  let query = requireSupabase().from('student_invoice_register').select('*', { count: 'exact' });
  if (status) query = query.eq('status', status);
  if (trimmed) {
    const field = trimmed.toUpperCase().startsWith('ODO-') ? 'invoice_number' : 'student_name';
    query = query.ilike(field, `%${trimmed.replace(/[\\%_]/g, '\\$&')}%`);
  }
  const { data, error, count } = await query.order('updated_at', { ascending: false }).order('id')
    .range(offset, offset + invoicePageSize - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}

export async function loadInvoiceDetail(id: string) {
  const client = requireSupabase();
  const [invoice, record, lines, receipts, history] = await Promise.all([
    client.from('student_invoice_register').select('*').eq('id', id).single(),
    client.from('student_invoices').select('issuer,created_at,voided_at').eq('id', id).single(),
    client.from('student_invoice_lines').select('*').eq('invoice_id', id).order('position'),
    client.from('student_invoice_receipts').select('*').eq('invoice_id', id).order('received_on', { ascending: false }).order('id'),
    client.from('audit_log').select('id,action,created_at,metadata').eq('entity_id', id).like('action', 'finance.invoice.%')
      .order('created_at', { ascending: false }).limit(30),
  ]);
  if (invoice.error) throw invoice.error;
  if (record.error) throw record.error;
  if (lines.error) throw lines.error;
  if (receipts.error) throw receipts.error;
  if (history.error) throw history.error;
  const rawIssuer = record.data.issuer;
  const issuer: InvoiceIssuerDetails | null = rawIssuer && typeof rawIssuer === 'object' && !Array.isArray(rawIssuer)
    ? (rawIssuer as InvoiceIssuerDetails)
    : null;
  return {
    invoice: invoice.data,
    issuer,
    createdAt: record.data.created_at,
    voidedAt: record.data.voided_at,
    lines: lines.data,
    receipts: receipts.data,
    history: history.data,
  };
}

export async function loadBillableSessions(studentId: string, invoiceId: string | null, page: number) {
  const offset = page * sessionPageSize;
  let query = requireSupabase().from('invoice_billable_sessions').select('*').eq('student_id', studentId);
  query = invoiceId ? query.or(`reserved_by.is.null,reserved_by.eq.${invoiceId}`) : query.is('reserved_by', null);
  const { data, error } = await query.order('date', { ascending: false }).order('id').range(offset, offset + sessionPageSize);
  if (error) throw error;
  return { rows: data.slice(0, sessionPageSize), hasNext: data.length > sessionPageSize };
}

export async function loadInvoiceIssuer(): Promise<InvoiceIssuerDetails> {
  const { data, error } = await requireSupabase().from('invoice_issuer_settings').select('details').maybeSingle();
  if (error) throw error;
  const details = data?.details;
  return details && typeof details === 'object' && !Array.isArray(details) ? (details as InvoiceIssuerDetails) : {};
}

export function isIssuerConfigured(issuer: InvoiceIssuerDetails | null | undefined) {
  if (!issuer) return false;
  return issuerFields.every(([key]) => key === 'registration' || Boolean(issuer[key]?.trim()));
}

export function formatInvoiceStatus(status: string | null | undefined) {
  return (status ?? 'unknown').replace(/_/g, ' ');
}

export function formatInvoiceAuditAction(action: string) {
  const labels: Record<string, string> = {
    'finance.invoice.save': 'Draft saved',
    'finance.invoice.issue': 'Invoice issued',
    'finance.invoice.void': 'Invoice voided',
    'finance.invoice.voided': 'Invoice voided via finance reconciliation',
    'finance.invoice.settings': 'Issuer settings updated',
  };
  return labels[action] ?? action;
}

const messages: Record<string, string> = {
  invoice_admin_required: 'An administrator account is required.',
  invoice_invalid_details: 'Check the values entered and try again.',
  invoice_invalid_issuer: 'Check the company and banking details. Use digits only for the account and six digits for the branch code.',
  invoice_issuer_required: 'Save your company and banking details before issuing an invoice.',
  invoice_invalid_discount: 'The discount must be between zero and the invoice subtotal.',
  invoice_invalid_issue: 'An invoice needs a positive total and a due date on or after today.',
  invoice_invalid_lines: 'Add at least one valid line and check the quantities and rates.',
  invoice_session_already_billed: 'A session belongs to another draft or invoice. Refresh the session list.',
  invoice_session_unavailable: 'A selected session changed or is unavailable for billing. Review the draft.',
  invoice_group_programme_required: 'Link this group booking to its class before billing it.',
  invoice_group_rate_required: 'Set a group fee effective on the session date in the class pricing settings.',
  invoice_group_rate_changed: 'The draft needs the applicable flat group fee. Edit and save it before issuing.',
  invoice_legacy_group_claim: 'Review the earlier invoice for this group session before adding another charge.',
  invoice_student_unavailable: 'This student is unavailable for invoicing.',
  invoice_stale: 'The invoice changed while you were working. Reopen it before trying again.',
  invoice_request_conflict: 'This request was already used. Refresh before trying again.',
  invoice_document_unavailable: 'This PDF is unavailable for this record.',
  invoice_document_changed: 'The document changed. Refresh the invoice and download it again.',
  invoice_storage_unavailable: 'Document storage is unavailable. Try downloading again.',
  finance_charge_has_receipts: 'Reverse the recorded receipts before voiding this invoice.',
  finance_charge_unavailable: 'The linked finance charge has changed. Refresh the invoice.',
};

async function invoiceError(error: unknown) {
  if (error instanceof FunctionsHttpError) {
    const body: unknown = await error.context.json().catch(() => null);
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      return new Error(messages[body.error] ?? 'Invoicing is temporarily unavailable. Try again.');
    }
  }
  return new Error('The action could not be confirmed. Check your connection and try again.');
}

export async function saveInvoiceAction(action: 'save' | 'issue' | 'void' | 'settings', input: Json, requestId: string) {
  const { data, error } = await requireSupabase().rpc('apply_student_invoice_action', {
    p_request_id: requestId, p_action: action, p_input: input,
  });
  if (error) {
    const code = error.code === '23505' && error.message !== 'invoice_request_conflict' ? 'invoice_session_already_billed'
      : error.code === '42501' ? 'invoice_admin_required' : error.message;
    throw new Error(messages[code] ?? 'The action could not be confirmed. Check your connection and try again.');
  }
  if (!data) throw new Error('The server did not confirm the invoice action.');
  return data;
}

export async function downloadInvoiceDocument(kind: 'invoice' | 'receipt', id: string, filename: string) {
  const { data, error, response } = await requireSupabase().functions.invoke<Blob>('admin-invoicing', {
    body: { action: 'download', kind, id },
  });
  if (error) throw await invoiceError(error);
  if (!(data instanceof Blob) || data.type !== 'application/pdf') throw new Error('The server did not return a PDF.');
  const downloadName = response?.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1];
  const link = document.createElement('a');
  const url = URL.createObjectURL(data);
  link.href = url;
  link.download = downloadName ?? filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
