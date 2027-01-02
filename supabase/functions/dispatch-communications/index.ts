import { withOperationTelemetry } from '../_shared/operation-telemetry.mts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { renderInvoiceDocument, type InvoiceDocument } from '../admin-invoicing/pdf.ts';
import { renderProgressReportDocument, type ProgressReportDocument } from '../progress-report-pdf/pdf.ts';
import { isTrustedServiceWorkerToken, isTrustedWorkerSecretHeader } from '../_shared/trusted-worker.ts';

// Infer from the configured client instance rather than the generic createClient
// function, whose unconstrained schema parameters can resolve table results to never.
function createAdminClient(url: string, serviceRoleKey: string) {
  return createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

type AdminClient = ReturnType<typeof createAdminClient>;
type Json = Record<string, unknown>;
type FailureOutcome = 'failed' | 'unknown';
type ClaimedMessage = {
  id: string;
  claim_token: string;
  channel: 'email' | 'whatsapp';
  category: string;
  recipient_name: string;
  recipient_email: string | null;
  recipient_phone: string | null;
  subject_snapshot: string | null;
  body_snapshot: string;
  provider_template_name_snapshot: string | null;
  provider_language_snapshot: string;
  variable_names_snapshot: unknown;
  variables_json: Json;
  document_kind: 'invoice' | 'receipt' | 'progress_report' | null;
  document_id: string | null;
  manual_retry_count?: number | null;
};

class DispatchError extends Error {
  constructor(
    public code: string,
    public retryable = false,
    public failureCategory = 'provider_rejected',
    public outcome: FailureOutcome = 'failed',
  ) {
    super(code);
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function readBearer(request: Request) {
  return (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

function providerTimeoutMs() {
  const configured = Number(Deno.env.get('COMMUNICATION_PROVIDER_TIMEOUT_MS') || '15000');
  if (!Number.isFinite(configured)) return 15000;
  return Math.min(45000, Math.max(1000, Math.trunc(configured)));
}

function safeProviderError(prefix: string, response: Response, body: unknown) {
  const detail = body && typeof body === 'object' && 'error' in body
    ? (typeof (body as Json).error === 'string' ? (body as Json).error : JSON.stringify((body as Json).error).slice(0, 120))
    : `${response.status}`;
  return `${prefix}_${String(detail).replace(/[^a-zA-Z0-9_.:-]+/g, '_').slice(0, 180)}`;
}

function isValidEmail(value: string | null | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim().toLowerCase();
  return trimmed.length >= 5
    && trimmed.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)
    && !trimmed.endsWith('.invalid');
}

function normalizeWhatsAppNumber(value: string | null | undefined) {
  if (!value) return '';
  let digits = value.replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) return '';
  if (/^0[1-9]\d{8}$/.test(digits)) {
    digits = `27${digits.slice(1)}`;
  }
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : '';
}

function isTimeoutError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const name = 'name' in error ? String((error as { name?: unknown }).name || '') : '';
  return name === 'TimeoutError' || name === 'AbortError';
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Provider request timed out', 'TimeoutError')), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function effectiveRecipient(message: ClaimedMessage) {
  const environment = Deno.env.get('COMMUNICATION_ENVIRONMENT') || 'development';
  if (environment === 'production') {
    return {
      email: message.recipient_email,
      phone: message.recipient_phone,
    };
  }
  const email = Deno.env.get('COMMUNICATION_TEST_EMAIL');
  const phone = Deno.env.get('COMMUNICATION_TEST_WHATSAPP');
  if (message.channel === 'email' && !email) {
    throw new DispatchError('test_email_required', false, 'test_recipient_missing', 'failed');
  }
  if (message.channel === 'whatsapp' && !phone) {
    throw new DispatchError('test_whatsapp_required', false, 'test_recipient_missing', 'failed');
  }
  return { email, phone };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

function portalLoginUrl() {
  const publicUrl = (Deno.env.get('COMMUNICATION_PUBLIC_APP_URL') || 'http://localhost:5173').replace(/\/$/, '');
  return `${publicUrl}/dashboard/login`;
}

function renderText(template: string, variables: Json) {
  let rendered = template.replaceAll('{{portal_url}}', portalLoginUrl());
  for (const [key, value] of Object.entries(variables)) {
    rendered = rendered.replaceAll(`{{${key}}}`, String(value ?? ''));
  }
  return rendered;
}

function emailHtml(message: ClaimedMessage, body: string) {
  const publicUrl = (Deno.env.get('COMMUNICATION_PUBLIC_APP_URL') || 'http://localhost:5173').replace(/\/$/, '');
  const company = String(message.variables_json.issuer_name || 'Project Odysseus');
  const paragraphs = body.split(/\n{2,}/).map((part) => `<p style="margin:0 0 16px;white-space:pre-line">${escapeHtml(part)}</p>`).join('');
  return `<!doctype html><html><body style="margin:0;background:#f5f1e8;font-family:Arial,sans-serif;color:#17263f"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f1e8;padding:28px 12px"><tr><td align="center"><table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e5ded2"><tr><td style="height:6px;background:#c89d2d"></td></tr><tr><td style="padding:28px 32px 18px;background:#14243d;color:#fff"><img src="${escapeHtml(publicUrl)}/images/project-odysseus-logo-transparent.png" alt="Project Odysseus" width="48" height="48" style="vertical-align:middle;margin-right:12px"><strong style="font-size:22px;vertical-align:middle">PROJECT ODYSSEUS</strong></td></tr><tr><td style="padding:32px;font-size:15px;line-height:1.65">${paragraphs}</td></tr><tr><td style="padding:18px 32px;background:#f8f5ee;color:#667085;font-size:12px">${escapeHtml(company)} · This message was sent through Project Odysseus Communications.</td></tr></table></td></tr></table></body></html>`;
}

function base64(bytes: Uint8Array) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function buildDocument(admin: AdminClient, message: ClaimedMessage) {
  if (!message.document_kind || !message.document_id) return null;

  if (message.document_kind === 'progress_report') {
    const reportRes = await admin.from('student_progress_reports').select('*').eq('id', message.document_id).single();
    if (reportRes.error || !reportRes.data) {
      throw new DispatchError('document_progress_report_not_found', false, 'document_unavailable', 'failed');
    }
    const report = reportRes.data;
    const [studentRes, issuerRes, guardiansRes] = await Promise.all([
      admin.from('students').select('id,grade,school,subjects,profile_id').eq('id', report.student_id).single(),
      admin.from('invoice_issuer_settings').select('details').eq('id', true).maybeSingle(),
      admin.from('student_guardians').select('relationship_type,is_primary,guardians(full_name,status,archived_at)')
        .eq('student_id', report.student_id).eq('status', 'active').eq('can_receive_reports', true),
    ]);
    if (studentRes.error || !studentRes.data) {
      throw new DispatchError('document_context_unavailable', false, 'document_unavailable', 'failed');
    }
    const profileRes = await admin.from('profiles').select('full_name').eq('id', studentRes.data.profile_id).single();
    if (profileRes.error || !profileRes.data) {
      throw new DispatchError('document_client_unavailable', false, 'document_unavailable', 'failed');
    }

    const filename = `${report.report_number}-Progress-Report.pdf`;
    const path = report.pdf_storage_path || `${report.student_id}/${report.report_number}.pdf`;
    const storage = admin.storage.from('student-progress-reports');
    let cached = await storage.download(path);
    if (!cached.data) {
      const guardianRows = (guardiansRes.data || []) as Array<{ relationship_type: string; guardians?: { full_name?: string; status?: string; archived_at?: string | null } | null }>;
      const doc: ProgressReportDocument = {
        report_id: report.id,
        report_number: report.report_number,
        period_label: report.period_label,
        period_start: report.period_start,
        period_end: report.period_end,
        published_at: report.published_at || report.created_at,
        path,
        filename,
        issuer: (issuerRes.data?.details as Record<string, string | null> | undefined) ?? { company_name: 'Project Odysseus' },
        student: {
          full_name: profileRes.data.full_name,
          grade: studentRes.data.grade,
          school: studentRes.data.school,
          subjects: Array.isArray(studentRes.data.subjects) ? studentRes.data.subjects : [],
        },
        guardians: guardianRows
          .filter((row) => row.guardians?.full_name && row.guardians.status === 'active' && !row.guardians.archived_at)
          .map((row) => ({ full_name: String(row.guardians!.full_name), relationship_type: row.relationship_type })),
        summary_comment: report.summary_comment,
        recommended_actions: report.recommended_actions,
        metrics: (report.metrics_json || {}) as ProgressReportDocument['metrics'],
        subjects: (report.subjects_json || []) as ProgressReportDocument['subjects'],
        gaps: (report.gaps_json || []) as ProgressReportDocument['gaps'],
        objectives: (report.objectives_json || []) as ProgressReportDocument['objectives'],
        lessons: (report.lessons_json || []) as ProgressReportDocument['lessons'],
        results: (report.results_json || []) as ProgressReportDocument['results'],
      };
      const bytes = await renderProgressReportDocument(doc);
      const pdf = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const upload = await storage.upload(path, pdf, { contentType: 'application/pdf', upsert: false });
      cached = upload.error ? { data: pdf, error: null } : { data: pdf, error: null };
    }
    const bytes = new Uint8Array(await cached.data.arrayBuffer());
    return { filename, bytes };
  }

  let invoiceId = message.document_id;
  let receipt: Json | null = null;
  if (message.document_kind === 'receipt') {
    const result = await admin.from('payment_receipts').select('id,payment_id,amount,received_on,reversal_of')
      .eq('id', message.document_id).single();
    if (result.error) {
      throw new DispatchError('document_receipt_not_found', false, 'document_unavailable', 'failed');
    }
    receipt = result.data as unknown as Json;
    const invoice = await admin.from('student_invoices').select('id').eq('payment_id', result.data.payment_id).single();
    if (invoice.error) {
      throw new DispatchError('document_invoice_not_found', false, 'document_unavailable', 'failed');
    }
    invoiceId = invoice.data.id;
  }

  const invoiceResult = await admin.from('student_invoices').select(`
    id,student_id,invoice_number,state,issued_on,due_on,issuer,subtotal,discount,total
  `).eq('id', invoiceId).single();
  if (invoiceResult.error || !invoiceResult.data.invoice_number || !invoiceResult.data.issued_on) {
    throw new DispatchError('document_invoice_not_found', false, 'document_unavailable', 'failed');
  }
  const [studentResult, linesResult] = await Promise.all([
    admin.from('students').select('profile_id').eq('id', invoiceResult.data.student_id).single(),
    admin.from('student_invoice_lines').select('description,quantity,minutes,unit_price,amount').eq('invoice_id', invoiceId).order('position'),
  ]);
  if (studentResult.error || linesResult.error) {
    throw new DispatchError('document_context_unavailable', false, 'document_unavailable', 'failed');
  }
  const profileResult = await admin.from('profiles').select('full_name').eq('id', studentResult.data.profile_id).single();
  if (profileResult.error) {
    throw new DispatchError('document_client_unavailable', false, 'document_unavailable', 'failed');
  }
  const invoice = invoiceResult.data;
  const receiptNumber = receipt ? `RCPT-${String(receipt.id).replaceAll('-', '').toUpperCase()}` : invoice.invoice_number;
  const state = receipt
    ? (await admin.from('payment_receipts').select('id').eq('reversal_of', String(receipt.id)).maybeSingle()).data ? 'reversed' : 'original'
    : invoice.state === 'voided' ? 'voided' : 'original';
  const filename = `${receiptNumber}${state === 'original' ? '' : `-${state.toUpperCase()}`}.pdf`;
  const path = `${invoice.student_id}/${invoice.invoice_number}/${message.document_kind}_${message.document_id}-${state}.pdf`;
  const storage = admin.storage.from('student-invoice-documents');
  let cached = await storage.download(path);
  if (!cached.data) {
    const record: InvoiceDocument = {
      kind: message.document_kind,
      state: state as InvoiceDocument['state'],
      number: receiptNumber,
      invoice_number: invoice.invoice_number,
      filename,
      path,
      issuer: invoice.issuer as Record<string, string | null>,
      student: profileResult.data.full_name,
      date: receipt ? String(receipt.received_on) : invoice.issued_on,
      due_on: invoice.due_on,
      subtotal: Number(invoice.subtotal),
      discount: Number(invoice.discount),
      total: receipt ? Number(receipt.amount) : Number(invoice.total),
      lines: (linesResult.data || []).map((line) => ({ ...line, amount: Number(line.amount), quantity: Number(line.quantity), unit_price: Number(line.unit_price) })),
    };
    const bytes = await renderInvoiceDocument(record);
    const pdf = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
    const upload = await storage.upload(path, pdf, { contentType: 'application/pdf', upsert: false });
    cached = upload.error ? await storage.download(path) : { data: pdf, error: null };
    if (!cached.data) {
      throw new DispatchError('document_storage_unavailable', true, 'document_unavailable', 'failed');
    }
  }
  const bytes = new Uint8Array(await cached.data.arrayBuffer());
  return { filename, bytes };
}

async function sendEmail(admin: AdminClient, message: ClaimedMessage, recipient: ReturnType<typeof effectiveRecipient>) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('COMMUNICATION_FROM_EMAIL');
  if (!apiKey || !from) {
    throw new DispatchError('email_provider_not_configured', false, 'provider_not_configured', 'failed');
  }
  if (!recipient.email) {
    throw new DispatchError('email_recipient_missing', false, 'recipient_invalid', 'failed');
  }
  if (!isValidEmail(recipient.email)) {
    throw new DispatchError('email_recipient_invalid', false, 'recipient_invalid', 'failed');
  }
  const body = renderText(message.body_snapshot, message.variables_json);
  const subject = renderText(message.subject_snapshot || 'Project Odysseus', message.variables_json);
  const document = await buildDocument(admin, message);

  const manualRetryCount = Number.isInteger(message.manual_retry_count) && Number(message.manual_retry_count) > 0
    ? Number(message.manual_retry_count)
    : 0;
  const idempotencyKey = manualRetryCount > 0
    ? `odysseus-communication-${message.id}-retry-${manualRetryCount}`
    : `odysseus-communication-${message.id}`;

  let response: Response;
  try {
    response = await fetchWithTimeout('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        // Resend honors Idempotency-Key for 24h, allowing safe automatic timeout/5xx retry
        // without duplication while scoping explicit manual retries (e.g. bounce contact fix)
        // to their own retry epoch so updated payloads do not collide with 409.
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        from,
        to: [recipient.email.trim().toLowerCase()],
        subject,
        html: emailHtml(message, body),
        text: body,
        ...(Deno.env.get('COMMUNICATION_REPLY_TO') ? { reply_to: Deno.env.get('COMMUNICATION_REPLY_TO') } : {}),
        ...(document ? { attachments: [{ filename: document.filename, content: base64(document.bytes) }] } : {}),
      }),
    }, providerTimeoutMs());
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new DispatchError('resend_request_timeout', true, 'provider_timeout', 'failed');
    }
    throw new DispatchError('resend_network_error', true, 'ambiguous_network_error', 'failed');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const category = response.status === 429
      ? 'provider_rate_limit'
      : response.status >= 500
        ? 'provider_server_error'
        : 'provider_rejected';
    throw new DispatchError(
      safeProviderError('resend', response, payload),
      response.status === 429 || response.status >= 500,
      category,
      'failed',
    );
  }
  const id = payload && typeof payload === 'object' ? String((payload as Json).id || '') : '';
  if (!id) {
    throw new DispatchError('resend_message_id_missing', false, 'ambiguous_provider_response', 'unknown');
  }
  return id;
}

async function sendWhatsApp(message: ClaimedMessage, recipient: ReturnType<typeof effectiveRecipient>) {
  const accessToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  const graphVersion = Deno.env.get('WHATSAPP_GRAPH_VERSION') || 'v23.0';
  if (!accessToken || !phoneNumberId) {
    throw new DispatchError('whatsapp_provider_not_configured', false, 'provider_not_configured', 'failed');
  }
  if (!recipient.phone) {
    throw new DispatchError('whatsapp_recipient_missing', false, 'recipient_invalid', 'failed');
  }
  const to = normalizeWhatsAppNumber(recipient.phone);
  if (!to) {
    throw new DispatchError('whatsapp_recipient_invalid', false, 'recipient_invalid', 'failed');
  }
  const templateName = message.provider_template_name_snapshot;
  const variables = Array.isArray(message.variable_names_snapshot)
    ? message.variable_names_snapshot as string[]
    : [];
  const messageBody = renderText(message.body_snapshot, message.variables_json);
  const loginUrl = portalLoginUrl();
  const payload = templateName ? {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'template',
    template: {
      name: templateName,
      language: { code: message.provider_language_snapshot || 'en_ZA' },
      components: variables.length ? [{
        type: 'body',
        parameters: variables.map((name) => {
          const raw = name === 'portal_url' && !message.variables_json[name]
            ? loginUrl
            : message.variables_json[name];
          return { type: 'text', text: String(raw ?? '').slice(0, 2000) || '-' };
        }),
      }] : [],
    },
    biz_opaque_callback_data: message.id,
  } : {
    messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: messageBody },
  };

  let response: Response;
  try {
    response = await fetchWithTimeout(`https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }, providerTimeoutMs());
  } catch (error) {
    // Meta WhatsApp Cloud API does not provide an HTTP idempotency key.
    // Record ambiguous/timed-out requests as `unknown` instead of auto-retrying
    // so webhook reconciliation (via biz_opaque_callback_data) or admin review
    // resolves the outcome without duplicate messages.
    if (isTimeoutError(error)) {
      throw new DispatchError('whatsapp_request_timeout', false, 'provider_timeout', 'unknown');
    }
    throw new DispatchError('whatsapp_network_ambiguous', false, 'ambiguous_network_error', 'unknown');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const metaError = result && typeof result === 'object' && typeof (result as Json).error === 'object' && (result as Json).error !== null
      ? (result as Json).error as Json
      : null;
    const metaCode = metaError && metaError.code !== undefined ? Number(metaError.code) : null;
    if (metaCode === 132001 || metaCode === 132015 || metaCode === 132016) {
      throw new DispatchError(
        `whatsapp_template_not_approved_${metaCode}`,
        false,
        'template_not_approved',
        'failed',
      );
    }
    if (metaCode === 131026 || metaCode === 131047 || metaCode === 131051) {
      throw new DispatchError(
        `whatsapp_recipient_rejected_${metaCode}`,
        false,
        'recipient_rejected',
        'failed',
      );
    }
    const category = response.status === 429
      ? 'provider_rate_limit'
      : response.status >= 500
        ? 'provider_server_error'
        : 'provider_rejected';
    throw new DispatchError(
      safeProviderError('whatsapp', response, result),
      response.status === 429 || response.status >= 500,
      category,
      'failed',
    );
  }
  const id = result && typeof result === 'object' && Array.isArray((result as Json).messages)
    ? String((((result as Json).messages as Json[])[0]?.id || '')) : '';
  if (!id) {
    throw new DispatchError('whatsapp_message_id_missing', false, 'ambiguous_provider_response', 'unknown');
  }
  return id;
}

Deno.serve(withOperationTelemetry('dispatch-communications', Deno.env.get('DENO_DEPLOYMENT_ID'), async (request, setJobCounts) => {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) return json({ error: 'supabase_admin_not_configured' }, 501);
  if (!isTrustedServiceWorkerToken(readBearer(request), serviceRoleKey) && !isTrustedWorkerSecretHeader(request)) {
    return json({ error: 'service_role_required' }, 401);
  }
  const input = await request.json().catch(() => ({})) as Json;
  const maxJobs = Math.min(100, Math.max(1, Number.isInteger(input.maxJobs) ? Number(input.maxJobs) : 25));
  const admin = createAdminClient(url, serviceRoleKey);
  let scheduled = 0;
  let dispatched = 0;
  let failed = 0;
  let unknown = 0;

  if (input.enqueueReminders === true) {
    const result = await admin.rpc('enqueue_overdue_payment_reminders');
    if (result.error) return json({ error: 'reminder_schedule_unavailable' }, 503);
    scheduled += Number(result.data || 0);
  }
  if (input.enqueueSessionReminders === true) {
    const result = await admin.rpc('enqueue_upcoming_session_reminders');
    if (result.error) return json({ error: 'session_reminder_schedule_unavailable' }, 503);
    scheduled += Number(result.data || 0);
  }
  if (input.enqueueAssignmentReminders === true) {
    const result = await admin.rpc('enqueue_upcoming_assignment_reminders');
    if (result.error) return json({ error: 'assignment_reminder_schedule_unavailable' }, 503);
    scheduled += Number(result.data || 0);
  }
  if (input.enqueueOperationalAlerts === true) {
    const result = await admin.rpc('enqueue_operational_exception_alerts');
    if (result.error) return json({ error: 'operational_alert_schedule_unavailable' }, 503);
    scheduled += Number(result.data || 0);
  }

  for (let index = 0; index < maxJobs; index += 1) {
    const claimResult = await admin.rpc('claim_next_communication_message');
    if (claimResult.error) {
      console.error('communication_claim_failed', claimResult.error.code);
      setJobCounts({ scheduled, dispatched, failed, unknown });
      return json({ error: 'outbox_unavailable', scheduled, dispatched, failed, unknown }, 503);
    }
    const message = (Array.isArray(claimResult.data) ? claimResult.data[0] : claimResult.data) as ClaimedMessage | null;
    if (!message) break;
    try {
      const recipient = effectiveRecipient(message);
      const providerMessageId = message.channel === 'email'
        ? await sendEmail(admin, message, recipient)
        : await sendWhatsApp(message, recipient);
      const completed = await admin.rpc('complete_communication_message', {
        p_message_id: message.id,
        p_claim_token: message.claim_token,
        p_provider: message.channel === 'email' ? 'resend' : 'whatsapp',
        p_provider_message_id: providerMessageId,
      });
      if (completed.error) {
        throw new DispatchError('completion_failed', false, 'completion_record_failed', 'unknown');
      }
      dispatched += 1;
    } catch (error) {
      const dispatchError = error instanceof DispatchError
        ? error
        : new DispatchError('ambiguous_provider_failure', false, 'ambiguous_network_error', 'unknown');
      if (dispatchError.outcome === 'unknown') unknown += 1;
      else failed += 1;
      console.error('communication_dispatch_failed', {
        message_id: message.id,
        code: dispatchError.code,
        category: dispatchError.failureCategory,
        outcome: dispatchError.outcome,
      });
      const failure = await admin.rpc('fail_communication_message', {
        p_message_id: message.id,
        p_claim_token: message.claim_token,
        p_error_code: dispatchError.code,
        p_retryable: dispatchError.retryable,
        p_failure_category: dispatchError.failureCategory,
        p_outcome: dispatchError.outcome,
      });
      if (failure.error) console.error('communication_failure_record_failed', failure.error.code);
    }
  }
  setJobCounts({ scheduled, dispatched, failed, unknown });
  return json({ scheduled, dispatched, failed, unknown });
}));
