import { createClient } from 'npm:@supabase/supabase-js@2';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function json(status: number, body: object) {
  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json(405, { error: 'finance_invalid_action' });

  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer \S+$/i.test(authorization)) {
    return json(401, { error: 'finance_admin_required' });
  }
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !key) return json(503, { error: 'finance_unavailable' });

  const body = await request.json().catch(() => null);
  if (!body || typeof body.requestId !== 'string' || typeof body.action !== 'string'
      || !body.input || typeof body.input !== 'object' || Array.isArray(body.input)) {
    return json(400, { error: 'finance_invalid_action' });
  }

  // Forward the user's bearer token. PostgREST verifies it and the RPC
  // resolves the caller's active administrator role inside the transaction.
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { error } = await client.rpc('apply_finance_action', {
    p_request_id: body.requestId,
    p_action: body.action,
    p_input: body.input,
  });
  if (!error) return json(200, { saved: true });
  if (error.code === '42501' || error.code === 'PGRST301' || error.code === 'PGRST303') {
    return json(403, { error: 'finance_admin_required' });
  }
  if (error.code === '23505') return json(409, { error: 'finance_duplicate' });
  if (['22023', '22P02', '22007', '22008', '22003', '23514'].includes(error.code)) {
    return json(400, { error: /^finance_[a-z_]+$/.test(error.message) ? error.message : 'finance_invalid_details' });
  }
  console.error('Finance action failed', error.code);
  return json(500, { error: 'finance_unavailable' });
});
