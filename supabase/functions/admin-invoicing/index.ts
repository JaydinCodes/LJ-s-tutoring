import { createClient } from 'npm:@supabase/supabase-js@2';
import type { InvoiceDocument } from './pdf.ts';

const bucket = 'student-invoice-documents';
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Disposition',
  'Cache-Control': 'private, no-store',
};

function json(status: number, body: object) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

function databaseError(error: { code: string; message: string }) {
  const code = /^invoice_[a-z_]+$|^finance_[a-z_]+$/.test(error.message) ? error.message : 'invoice_invalid_details';
  if (['42501', 'PGRST301', 'PGRST303'].includes(error.code)) return json(403, { error: 'invoice_admin_required' });
  if (error.code === '23505') return json(409, { error: code === 'invoice_request_conflict' ? code : 'invoice_session_already_billed' });
  if (error.code === 'P0002') return json(404, { error: 'invoice_document_unavailable' });
  if (['22023', '22P02', '22007', '22008', '22003', '23514'].includes(error.code)) return json(400, { error: code });
  console.error('Invoicing RPC failed', error.code);
  return json(500, { error: 'invoice_unavailable' });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json(405, { error: 'invoice_invalid_details' });
  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer \S+$/i.test(authorization)) return json(401, { error: 'invoice_admin_required' });
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !key) return json(503, { error: 'invoice_unavailable' });
  const caller = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const input = await request.json().catch(() => null);
  if (!input) return json(400, { error: 'invoice_invalid_details' });
  if (input.action !== 'download') {
    if (typeof input.requestId !== 'string' || typeof input.action !== 'string') return json(400, { error: 'invoice_invalid_details' });
    const { data, error } = await caller.rpc('apply_student_invoice_action', {
      p_request_id: input.requestId, p_action: input.action, p_input: input.input,
    });
    return error ? databaseError(error) : json(200, { id: data });
  }

  if (typeof input.id !== 'string' || !['invoice', 'receipt'].includes(input.kind)) return json(400, { error: 'invoice_invalid_details' });
  const params = { p_kind: input.kind, p_id: input.id };
  const document = await caller.rpc('get_student_invoice_document', params);
  if (document.error) return databaseError(document.error);
  const record = document.data as InvoiceDocument;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) return json(503, { error: 'invoice_unavailable' });
  const storage = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(bucket);

  try {
    const cached = await storage.download(record.path);
    let pdf = cached.data;
    let created = false;
    if (!pdf) {
      const { renderInvoiceDocument } = await import('./pdf.ts');
      const bytes = await renderInvoiceDocument(record);
      pdf = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const stored = await storage.upload(record.path, pdf, { contentType: 'application/pdf', upsert: false });
      if (stored.error) {
        // A concurrent download may already have rendered the same immutable version.
        const existing = await storage.download(record.path);
        if (!existing.data) return json(503, { error: 'invoice_storage_unavailable' });
        pdf = existing.data;
      } else {
        created = true;
      }
    }
    const latest = await caller.rpc('get_student_invoice_document', params);
    if (latest.error || latest.data?.path !== record.path || latest.data?.student !== record.student) {
      if (created) await storage.remove([record.path]);
      return latest.error ? databaseError(latest.error) : json(409, { error: 'invoice_document_changed' });
    }
    return new Response(pdf, {
      headers: { ...headers, 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${record.filename}"` },
    });
  } catch (error) {
    console.error('Invoice document generation failed', error instanceof Error ? error.message : 'unknown');
    return json(500, { error: 'invoice_unavailable' });
  }
});
