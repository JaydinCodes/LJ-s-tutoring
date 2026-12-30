// Shared fail-loudly, idempotent Moodle learner revocation helper.
//
// Consumed by BOTH:
// - `admin-moodle-sync` (`revoke_student` action, mode = 'admin')
// - `process-privacy-deletion` (C-03 POPIA erasure saga, mode = 'privacy_erasure')
//
// Invariants:
// - Never silently reports successful revocation when Moodle or DB fails.
// - Immediately deletes local `ws_token` and transitions link to `'revoking'`
//   before calling Moodle, so failed remote calls stay visible and retryable.
// - Never logs or returns Moodle admin tokens or learner tokens.

import { normalizeHttpsMoodleBaseUrl } from './moodle-html.ts';

export interface RevokeMoodleLearnerParams {
  supabaseUrl: string;
  serviceRoleKey: string;
  moodleBaseUrl?: string | null;
  moodleAdminToken?: string | null;
  studentId: string;
  organizationId?: string | null;
  mode: 'admin' | 'privacy_erasure';
  send?: typeof fetch;
}

export type RevokeMoodleLearnerResult =
  | { status: 'not_linked'; revoked: false; retryable: false }
  | { status: 'already_revoked'; revoked: true; retryable: false; moodleUserId: number }
  | { status: 'revoked'; revoked: true; retryable: false; moodleUserId: number }
  | { status: 'failed'; revoked: false; retryable: true; moodleUserId?: number; error: string; detail?: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isPositiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

async function postSupabaseRpc(
  send: typeof fetch,
  supabaseUrl: string,
  serviceRoleKey: string,
  rpcName: string,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const response = await send(`${supabaseUrl}/rest/v1/rpc/${rpcName}`, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { ok: response.ok, status: response.status, data };
}

export async function revokeMoodleLearner(
  params: RevokeMoodleLearnerParams,
): Promise<RevokeMoodleLearnerResult> {
  const send = params.send ?? fetch;
  const supabaseUrl = params.supabaseUrl.trim().replace(/\/+$/, '');
  const serviceRoleKey = params.serviceRoleKey.trim();
  const privacyErasure = params.mode === 'privacy_erasure';

  if (!supabaseUrl || !serviceRoleKey) {
    return {
      status: 'failed',
      revoked: false,
      retryable: true,
      error: 'supabase_admin_not_configured',
    };
  }

  if (privacyErasure && !params.organizationId) {
    return {
      status: 'failed',
      revoked: false,
      retryable: true,
      error: 'moodle_privacy_link_organization_required',
    };
  }

  // Step 1: Begin revocation in Supabase (immediately deletes ws_token & marks `'revoking'`).
  const beginRpc = params.organizationId
    ? 'admin_moodle_begin_revoke_learner_link'
    : 'admin_moodle_begin_revoke_student_by_id';
  const beginBody = params.organizationId
    ? { p_organization_id: params.organizationId, p_student_id: params.studentId, p_privacy_erasure: privacyErasure }
    : { p_student_id: params.studentId };

  let beginRes: { ok: boolean; status: number; data: unknown };
  try {
    beginRes = await postSupabaseRpc(send, supabaseUrl, serviceRoleKey, beginRpc, beginBody);
  } catch {
    return {
      status: 'failed',
      revoked: false,
      retryable: true,
      error: 'moodle_revoke_db_unreachable',
    };
  }

  if (!beginRes.ok || !isRecord(beginRes.data)) {
    return {
      status: 'failed',
      revoked: false,
      retryable: true,
      error: 'moodle_revoke_db_failed',
      detail: `HTTP ${beginRes.status}`,
    };
  }

  if (beginRes.data.found === false) {
    return { status: 'not_linked', revoked: false, retryable: false };
  }

  const moodleUserId = beginRes.data.moodleUserId;
  const orgId = typeof beginRes.data.organizationId === 'string'
    ? beginRes.data.organizationId
    : (params.organizationId ?? '');

  if (beginRes.data.found !== true || !isPositiveInt(moodleUserId) || !orgId ||
    (params.organizationId && orgId !== params.organizationId)) {
    return {
      status: 'failed',
      revoked: false,
      retryable: true,
      error: 'moodle_revoke_invalid_link_state',
    };
  }

  if (beginRes.data.alreadyRevoked === true) {
    return { status: 'already_revoked', revoked: true, retryable: false, moodleUserId };
  }

  const recordOutcome = async (remoteOk: boolean, errorCode?: string) => {
    return postSupabaseRpc(
      send,
      supabaseUrl,
      serviceRoleKey,
      'admin_moodle_complete_revoke_learner_link',
      {
        p_organization_id: orgId,
        p_student_id: params.studentId,
        p_moodle_user_id: moodleUserId,
        p_remote_ok: remoteOk,
        p_error: remoteOk ? null : (errorCode ?? 'remote_revocation_failed'),
        p_privacy_erasure: privacyErasure,
      },
    );
  };

  // Step 2: Require live Moodle admin configuration when a linked/revoking learner exists.
  const normalizedBaseUrl = normalizeHttpsMoodleBaseUrl(params.moodleBaseUrl);
  const adminToken = (params.moodleAdminToken ?? '').trim();
  if (!normalizedBaseUrl || !adminToken) {
    await recordOutcome(false, 'moodle_admin_sync_not_configured').catch(() => {});
    return {
      status: 'failed',
      revoked: false,
      retryable: true,
      moodleUserId,
      error: 'moodle_admin_sync_not_configured',
    };
  }

  // Step 3: Call Moodle `local_odysseus_sync_revoke_learner` and verify explicit confirmation.
  const form = new URLSearchParams({
    wstoken: adminToken,
    wsfunction: 'local_odysseus_sync_revoke_learner',
    moodlewsrestformat: 'json',
    userid: String(moodleUserId),
  });
  if (privacyErasure) {
    form.set('suspenduser', '1');
  }

  try {
    const moodleRes = await send(`${normalizedBaseUrl}/webservice/rest/server.php`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    if (!moodleRes.ok) {
      const detail = `Moodle HTTP ${moodleRes.status}`;
      await recordOutcome(false, detail).catch(() => {});
      return {
        status: 'failed',
        revoked: false,
        retryable: true,
        moodleUserId,
        error: 'moodle_remote_revocation_failed',
        detail,
      };
    }

    const payload = await moodleRes.json().catch(() => null);
    if (isRecord(payload) && typeof payload.exception === 'string') {
      const detail = 'Moodle rejected learner revocation';
      await recordOutcome(false, detail).catch(() => {});
      return {
        status: 'failed',
        revoked: false,
        retryable: true,
        moodleUserId,
        error: 'moodle_remote_revocation_failed',
        detail,
      };
    }

    if (!isRecord(payload) || payload.revoked !== true || payload.userid !== moodleUserId ||
      (privacyErasure && payload.privacyconfirmed !== true)) {
      const detail = 'Moodle revoke response missing confirmation';
      await recordOutcome(false, detail).catch(() => {});
      return {
        status: 'failed',
        revoked: false,
        retryable: true,
        moodleUserId,
        error: 'moodle_remote_revocation_unconfirmed',
        detail,
      };
    }
  } catch {
    const detail = 'Moodle revocation request failed';
    await recordOutcome(false, detail).catch(() => {});
    return {
      status: 'failed',
      revoked: false,
      retryable: true,
      moodleUserId,
      error: 'moodle_remote_revocation_failed',
      detail,
    };
  }

  // Step 4: Mark remote revocation completed in Supabase.
  try {
    const completeRes = await recordOutcome(true);
    if (!completeRes.ok || !isRecord(completeRes.data) || completeRes.data.updated !== true ||
      completeRes.data.status !== 'revoked' || (privacyErasure && completeRes.data.privacySuspended !== true)) {
      return {
        status: 'failed',
        revoked: false,
        retryable: true,
        moodleUserId,
        error: 'moodle_revoke_finalize_failed',
        detail: completeRes.ok ? 'Database did not confirm revocation' : `HTTP ${completeRes.status}`,
      };
    }
  } catch {
    return {
      status: 'failed',
      revoked: false,
      retryable: true,
      moodleUserId,
      error: 'moodle_revoke_finalize_failed',
    };
  }

  return { status: 'revoked', revoked: true, retryable: false, moodleUserId };
}
