import { createClient } from 'npm:@supabase/supabase-js@2';
import type { ProgressReportDocument } from './pdf.ts';

const bucket = 'student-progress-reports';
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
  if (['42501', 'PGRST301', 'PGRST303'].includes(error.code)) return json(403, { error: 'progress_report_forbidden' });
  if (error.code === 'P0002') return json(404, { error: 'progress_report_not_found' });
  if (['22023', '22P02'].includes(error.code)) return json(400, { error: 'progress_report_invalid_request' });
  console.error('Progress report RPC failed', error.code);
  return json(500, { error: 'progress_report_unavailable' });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json(405, { error: 'progress_report_invalid_request' });

  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer \S+$/i.test(authorization)) {
    return json(401, { error: 'progress_report_forbidden' });
  }

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey) return json(503, { error: 'progress_report_unavailable' });

  const body = await request.json().catch(() => null);
  if (!body || typeof body.reportId !== 'string') {
    return json(400, { error: 'progress_report_invalid_request' });
  }

  const caller = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });

  const envelope = await caller.rpc('get_student_progress_report_document', { p_report_id: body.reportId });
  if (envelope.error) return databaseError(envelope.error);
  const record = envelope.data as ProgressReportDocument;
  const storage = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(bucket);

  try {
    const cached = await storage.download(record.path);
    let pdf = cached.data;
    if (!pdf) {
      const { renderProgressReportDocument } = await import('./pdf.ts');
      const bytes = await renderProgressReportDocument(record);
      const buffer = new Uint8Array(bytes);
      pdf = new Blob([buffer], { type: 'application/pdf' });
      const uploaded = await storage.upload(record.path, buffer, { contentType: 'application/pdf', upsert: false });
      if (uploaded.error) {
        console.warn('Progress report storage cache write skipped', uploaded.error.message);
        const existing = await storage.download(record.path);
        if (existing.data) pdf = existing.data;
      }
    }
    return new Response(pdf, {
      headers: {
        ...headers,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${record.filename}"`,
      },
    });
  } catch (error) {
    console.error('Progress report PDF generation failed', error instanceof Error ? error.message : 'unknown');
    return json(500, { error: 'progress_report_unavailable' });
  }
});
