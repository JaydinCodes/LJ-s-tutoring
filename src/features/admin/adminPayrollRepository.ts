import { FunctionsHttpError } from '@supabase/supabase-js';
import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import { jsonArray, jsonNumber, jsonObject, jsonString } from '../../lib/schema/json';
import type { Database } from '../../types/database';
import type { AdjustmentRecord, AdjustmentType, InvoiceRecord, PayPeriodIntegritySnapshot } from '../../types/lms';

export interface PayrollInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
}

export interface PayrollAdjustment {
  id: string;
  tutor_id: string;
  tutor_name?: string;
  type: string;
  amount?: number;
  signed_amount?: number;
  reason: string;
  voided_at?: string | null;
}

export interface PayrollTutor {
  id: string;
  full_name?: string;
  name?: string;
}

export interface PayrollWeekSessionOption {
  id: string;
  tutor_id: string;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: string;
}

export type TutorPayrollStatement = Database['public']['Views']['tutor_payroll_statements']['Row'];
export type PayrollStatementLine = Database['public']['Tables']['invoice_lines']['Row'];
export type TutorWorkSummary = Database['public']['Views']['tutor_work_summary']['Row'];
export type PayPeriodIntegrity = PayPeriodIntegritySnapshot;

type PayrollViewRpc = {
  tutors: PayrollTutor[];
  adjustments: Array<Pick<AdjustmentRecord, 'id' | 'tutor_id' | 'type' | 'amount' | 'reason' | 'voided_at'> & { tutor_name?: string }>;
};

function decodePayrollView(value: import('../../types/database').Json): PayrollViewRpc {
  const root = jsonObject(value, 'admin payroll view');
  return {
    tutors: jsonArray(root.tutors, 'admin payroll view.tutors').map((item) => {
      const tutor = jsonObject(item, 'payroll tutor');
      return { id: jsonString(tutor.id, 'payroll tutor.id'), full_name: typeof tutor.full_name === 'string' ? tutor.full_name : undefined };
    }),
    adjustments: jsonArray(root.adjustments, 'admin payroll view.adjustments').map((item) => {
      const adjustment = jsonObject(item, 'payroll adjustment');
      const type = jsonString(adjustment.type, 'payroll adjustment.type');
      if (type !== 'bonus' && type !== 'correction' && type !== 'penalty') throw new Error('Invalid payroll adjustment type.');
      return {
        id: jsonString(adjustment.id, 'payroll adjustment.id'),
        tutor_id: jsonString(adjustment.tutor_id, 'payroll adjustment.tutor_id'),
        type,
        amount: jsonNumber(adjustment.amount, 'payroll adjustment.amount'),
        reason: jsonString(adjustment.reason, 'payroll adjustment.reason'),
        voided_at: typeof adjustment.voided_at === 'string' ? adjustment.voided_at : null,
        tutor_name: typeof adjustment.tutor_name === 'string' ? adjustment.tutor_name : undefined,
      };
    }),
  };
}

function decodePayPeriodIntegrity(value: import('../../types/database').Json): PayPeriodIntegritySnapshot {
  const root = jsonObject(value, 'pay period integrity');
  for (const key of ['payPeriod', 'overlaps', 'outsideAssignmentWindow', 'missingInvoiceLines', 'invoiceTotalMismatches', 'pendingSubmissions', 'missingRates', 'duplicateSessions']) {
    if (!(key in root)) throw new Error(`pay period integrity.${key} is missing.`);
  }
  return JSON.parse(JSON.stringify(root)) as PayPeriodIntegritySnapshot;
}

function normalizePayrollWeekStart(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const mondayOffset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - mondayOffset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function formatHoursFromMinutes(minutes: number | null | undefined) {
  const mins = Number(minutes ?? 0);
  return `${(mins / 60).toFixed(2)} h`;
}

export function formatAdjustmentTypeLabel(type: string) {
  const normalized = type.toLowerCase();
  if (normalized === 'penalty') return 'Deduction';
  if (normalized === 'bonus') return 'Bonus';
  if (normalized === 'correction') return 'Correction';
  return type;
}

function mapAdjustment(row: Pick<AdjustmentRecord, 'id' | 'tutor_id' | 'type' | 'amount' | 'reason' | 'voided_at'>, tutorName?: string): PayrollAdjustment {
  return {
    id: row.id,
    tutor_id: row.tutor_id,
    tutor_name: tutorName,
    type: row.type.toUpperCase(),
    amount: row.amount,
    signed_amount: row.type === 'penalty' ? -Math.abs(row.amount) : Math.abs(row.amount),
    reason: row.reason,
    voided_at: row.voided_at,
  };
}

function mapInvoice(row: InvoiceRecord): PayrollInvoice {
  return { id: row.id, invoice_number: row.invoice_number, total_amount: row.total_amount };
}

export async function loadAdminPayrollView(weekStart: string) {
  const client = requireSupabase();
  const normalizedWeekStart = normalizePayrollWeekStart(weekStart);
  const [year, month, day] = normalizedWeekStart.split('-').map(Number);
  const endDate = new Date(Date.UTC(year, month - 1, day + 6)).toISOString().slice(0, 10);

  const [payrollViewJson, integrityJson, sessionsResult] = await Promise.all([
    callRpc(client, 'get_admin_payroll_view', { p_week_start: normalizedWeekStart }),
    callRpc(client, 'get_pay_period_integrity', { p_week_start: normalizedWeekStart }),
    client
      .from('sessions')
      .select('id, tutor_id, date, start_time, end_time, duration_minutes, status')
      .gte('date', normalizedWeekStart)
      .lte('date', endDate)
      .order('date', { ascending: true })
      .order('start_time', { ascending: true }),
  ]);

  if (sessionsResult.error) throw sessionsResult.error;

  const payrollView = decodePayrollView(payrollViewJson);
  const integrity = decodePayPeriodIntegrity(integrityJson);
  return {
    adjustments: payrollView.adjustments.map((row) => mapAdjustment(row, row.tutor_name)),
    integrity,
    tutors: payrollView.tutors,
    sessions: (sessionsResult.data ?? []) as PayrollWeekSessionOption[],
  };
}

export async function loadTutorPayrollStatements(options: { weekStart?: string; tutorId?: string; limit?: number } = {}) {
  let query = requireSupabase().from('tutor_payroll_statements').select('*');
  if (options.weekStart) {
    query = query.eq('period_start', normalizePayrollWeekStart(options.weekStart));
  }
  if (options.tutorId) {
    query = query.eq('tutor_id', options.tutorId);
  }
  const { data, error } = await query
    .order('period_start', { ascending: false })
    .order('tutor_name', { ascending: true })
    .limit(options.limit ?? 100);
  if (error) throw error;
  return data;
}

export async function loadPayrollStatementDetail(invoiceId: string) {
  const client = requireSupabase();
  const [statement, lines] = await Promise.all([
    client.from('tutor_payroll_statements').select('*').eq('id', invoiceId).single(),
    client.from('invoice_lines').select('*').eq('invoice_id', invoiceId).order('line_type').order('id'),
  ]);
  if (statement.error) throw statement.error;
  if (lines.error) throw lines.error;
  return { statement: statement.data, lines: lines.data };
}

export async function generatePayrollWeek(weekStart: string) {
  const client = requireSupabase();
  const invoices = await callRpc(client, 'generate_payroll_week', { p_week_start: normalizePayrollWeekStart(weekStart) });
  return { invoices: (invoices || []).map(mapInvoice) };
}

export async function lockPayPeriod(weekStart: string) {
  const client = requireSupabase();
  const payPeriod = await callRpc(client, 'lock_pay_period', { p_week_start: normalizePayrollWeekStart(weekStart) });
  return { payPeriod: { id: payPeriod.id, status: payPeriod.status } };
}

export async function createPayrollAdjustment(weekStart: string, input: {
  tutorId: string;
  type: string;
  amount: number;
  reason: string;
  relatedSessionId?: string;
}) {
  const client = requireSupabase();
  const adjustment = await callRpc(client, 'create_adjustment', {
    p_tutor_id: input.tutorId,
    p_type: input.type.toLowerCase() as AdjustmentType,
    p_amount: input.amount,
    p_reason: input.reason,
    p_related_session_id: (input.relatedSessionId || null) as unknown as string,
    p_week_start: normalizePayrollWeekStart(weekStart),
  });
  return { adjustment: mapAdjustment(adjustment) };
}

export async function voidPayrollAdjustment(adjustmentId: string, reason = 'Voided by administrator') {
  const client = requireSupabase();
  const adjustment = await callRpc(client, 'void_adjustment', {
    p_adjustment_id: adjustmentId,
    p_reason: reason,
  });
  return { adjustment: mapAdjustment(adjustment) };
}

const payslipErrors: Record<string, string> = {
  payslip_forbidden: 'You do not have permission to download this payslip.',
  payslip_unavailable: 'This payslip could not be found or generated.',
  payslip_invalid_request: 'Invalid payslip request.',
  payslip_storage_unavailable: 'Document storage is temporarily unavailable. Try again.',
};

export async function downloadTutorPayslip(invoiceId: string, fallbackFilename: string) {
  const { data, error, response } = await requireSupabase().functions.invoke<Blob>('admin-payroll-payslip', {
    body: { invoiceId },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body: unknown = await error.context.json().catch(() => null);
      if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
        throw new Error(payslipErrors[body.error] ?? 'Could not download the payslip PDF.');
      }
    }
    throw new Error('Could not download the payslip PDF. Check your connection and try again.');
  }
  if (!(data instanceof Blob) || data.type !== 'application/pdf') {
    throw new Error('The server did not return a PDF payslip.');
  }
  const downloadName = response?.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1];
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = downloadName ?? fallbackFilename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
