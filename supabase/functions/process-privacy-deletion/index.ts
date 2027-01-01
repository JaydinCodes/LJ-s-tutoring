// Supabase Edge Function: process-privacy-deletion
//
// PRIV-01 trusted deletion orchestrator. Postgres, Auth, and Storage are separate
// services, so this is an idempotent fail-closed saga rather than a fake
// cross-service transaction. The privacy request becomes approved only after
// Auth ban, Storage deletion, DB erasure, Auth hard-delete, and receipt creation.

import { withOperationTelemetry } from '../_shared/operation-telemetry.mts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import {
  deletionCorsHeaders,
  matchesWorkerCredential,
  matchesWorkerSecretHeader,
} from '../_shared/deletion-worker-request.ts';
import { revokeMoodleLearner } from '../_shared/moodle-revocation.ts';

const RequestSchema = z.object({
  requestId: z.string().uuid().optional(),
  resume: z.boolean().optional(),
}).refine((value) => Boolean(value.requestId || value.resume), {
  message: 'requestId_or_resume_required',
});
const MoodlePrivacyLinksSchema = z.array(z.object({ organization_id: z.string().uuid() }));

type ProcessingState =
  | 'queued'
  | 'locked'
  | 'auth_banned'
  | 'storage_deleted'
  | 'db_erased'
  | 'auth_deleted'
  | 'completed';

interface BeginResult {
  already_completed: boolean;
  request_id?: string;
  student_id?: string;
  profile_id?: string;
  auth_user_id?: string | null;
  financial_hold?: boolean;
  processing_state: ProcessingState;
  claim_token?: string;
  lease_expires_at?: string;
}

interface StorageManifestRow {
  bucket_id: string;
  object_name: string;
}

function messageOf(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'unknown_error';
}

function safeErrorCode(error: unknown): string {
  if (error && typeof error === 'object') {
    const candidate = error as { code?: unknown; status?: unknown };
    if (typeof candidate.code === 'string' && /^[A-Za-z0-9_.:-]{1,120}$/.test(candidate.code)) {
      return candidate.code;
    }
    if (typeof candidate.status === 'number') {
      return `http_${candidate.status}`;
    }
  }

  const message = messageOf(error);
  if (/^[A-Za-z0-9_.:-]{1,120}$/.test(message)) return message;
  return 'worker_failed';
}

function isAuthUserMissing(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const candidate = error as { status?: number; code?: string; message?: string };
  return (
    candidate.status === 404 ||
    candidate.code === 'user_not_found' ||
    /user.*not.*found/i.test(candidate.message ?? '')
  );
}

function statusForError(message: string): number {
  if (message === 'supabase_bearer_required' || message === 'supabase_bearer_invalid') return 401;
  if (message === 'admin_required') return 403;
  if (message === 'rate_limited') return 429;
  if (message === 'privacy_request_not_found') return 404;
  if (message === 'privacy_request_is_not_deletion') return 409;
  if (message === 'privacy_deletion_busy' || message === 'privacy_deletion_lease_lost') return 409;
  if (message.startsWith('moodle_')) return 503;
  return 500;
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

Deno.serve(withOperationTelemetry('process-privacy-deletion', Deno.env.get('DENO_DEPLOYMENT_ID'), async (req) => {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const corsHeaders = deletionCorsHeaders(req, url);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: new Headers([...corsHeaders, ['content-type', 'application/json']]),
    });

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405);
  }

  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !serviceRoleKey) {
    return json({ error: 'supabase_admin_not_configured' }, 501);
  }

  const token = /^Bearer (\S+)$/i.exec(req.headers.get('Authorization') ?? '')?.[1];

  if (!token) {
    return json({ error: 'supabase_bearer_required' }, 401);
  }

  const admin = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  let requestId: string | null = null;
  let ownsLease = false;
  let stage = 'authorize';
  const claimToken = crypto.randomUUID();

  try {
    const isTrustedWorker =
      matchesWorkerCredential(token, serviceRoleKey) ||
      matchesWorkerSecretHeader(req, Deno.env.get('ODYSSEUS_WORKER_SECRET') ?? '');
    let authenticatedUserId: string | null = null;

    if (!isTrustedWorker) {
      // Validate caller identity with Auth, then require a platform admin.
      const { data: userData, error: userError } = await admin.auth.getUser(token);
      if (userError || !userData.user) {
        throw new Error('supabase_bearer_invalid');
      }
      authenticatedUserId = userData.user.id;

      const { data: callerProfile, error: callerProfileError } = await admin
        .from('profiles')
        .select('role, account_status')
        .eq('auth_user_id', authenticatedUserId)
        .maybeSingle();

      if (callerProfileError) throw callerProfileError;
      if (callerProfile?.role !== 'admin' || callerProfile.account_status !== 'active') {
        throw new Error('admin_required');
      }
      const { data: rateLimitAllowed, error: rateLimitError } = await admin.rpc(
        'check_and_record_edge_function_rate_limit',
        {
          p_subject_id: authenticatedUserId,
          p_function_name: 'process-privacy-deletion',
          p_limit: 5,
          p_window_seconds: 10 * 60,
        },
      );

      if (rateLimitError) {
        throw new Error('rate_limiter_unavailable');
      }
      if (rateLimitAllowed !== true) {
        throw new Error('rate_limited');
      }
    }

    const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return json({ error: 'invalid_request', details: parsed.error.flatten() }, 400);
    }

    if (isTrustedWorker && parsed.data.resume && !parsed.data.requestId) {
      const { data: nextRequestId, error: nextRequestError } = await admin.rpc(
        'claim_next_student_privacy_deletion',
        { p_claim_token: claimToken },
      );
      if (nextRequestError) throw nextRequestError;
      if (!nextRequestId) return json({ completed: false, processed: false });
      requestId = nextRequestId as string;
    } else {
      requestId = parsed.data.requestId ?? null;
    }

    if (!requestId) return json({ error: 'requestId_or_resume_required' }, 400);

    // Stage 1: DB privacy lock. This immediately removes the Auth -> profile
    // authorization mapping and makes the student operationally inactive.
    stage = 'locked';
    const { data: beginData, error: beginError } = await admin.rpc(
      'claim_student_privacy_deletion',
      { p_request_id: requestId, p_claim_token: claimToken },
    );
    if (beginError) throw beginError;

    const context = beginData as BeginResult;
    if (context.already_completed || context.processing_state === 'completed') {
      return json({ completed: true, alreadyCompleted: true });
    }
    ownsLease = true;
    const claim = { p_request_id: requestId, p_claim_token: claimToken };

    const authUserId = context.auth_user_id ?? null;
    let processingState = context.processing_state;

    const renewLease = async () => {
      const { error } = await admin.rpc('renew_student_privacy_deletion_lease', claim);
      if (error) throw error;
    };

    // Stage 2: ban the Auth identity before destructive application cleanup.
    // The ban prevents fresh sign-in/refresh while the DB identity lock makes
    // any already-issued JWT useless for application authorization.
    if (processingState === 'locked') {
      stage = 'auth_banned';
      await renewLease();

      if (authUserId) {
        const { error: banError } = await admin.auth.admin.updateUserById(authUserId, {
          ban_duration: '876000h',
        });

        if (banError && !isAuthUserMissing(banError)) {
          throw banError;
        }
      }

      const { error: markBanError } = await admin.rpc(
        'mark_student_privacy_auth_banned',
        claim,
      );
      if (markBanError) throw markBanError;

      processingState = 'auth_banned';
    }

    // Stage 3: delete every known/owned Storage object through the Storage API.
    if (processingState === 'auth_banned') {
      stage = 'storage_deleted';
      await renewLease();

      const { data: manifestData, error: manifestError } = await admin.rpc(
        'get_student_privacy_storage_manifest',
        { p_request_id: requestId },
      );
      if (manifestError) throw manifestError;

      const manifest = (manifestData ?? []) as StorageManifestRow[];
      const { error: manifestReceiptError } = await admin.rpc(
        'record_student_privacy_storage_manifest',
        { ...claim, p_files_expected: manifest.length },
      );
      if (manifestReceiptError) throw manifestReceiptError;
      const byBucket = new Map<string, string[]>();

      for (const row of manifest) {
        const existing = byBucket.get(row.bucket_id) ?? [];
        existing.push(row.object_name);
        byBucket.set(row.bucket_id, existing);
      }

      let removed = 0;

      for (const [bucket, paths] of byBucket) {
        for (const batch of chunks(paths, 1000)) {
          await renewLease();
          const { error: removeError } = await admin.storage.from(bucket).remove(batch);
          if (removeError) throw removeError;
          removed += batch.length;
        }
      }

      const { error: markStorageError } = await admin.rpc(
        'mark_student_privacy_storage_deleted',
        {
          ...claim,
          p_files_removed: removed,
        },
      );
      if (markStorageError) throw markStorageError;

      processingState = 'storage_deleted';
    }

    // Stage 4: disable access at Moodle before erasing its local identity links.
    if (processingState === 'storage_deleted') {
      stage = 'moodle_revocation';
      await renewLease();
      const studentId = context.student_id;
      if (!studentId) throw new Error('privacy_request_subject_required');
      const { data: links, error: linkError } = await admin.rpc('get_student_moodle_privacy_links', {
        p_student_id: studentId,
      });
      if (linkError) throw new Error('moodle_privacy_links_unavailable');
      const parsedLinks = MoodlePrivacyLinksSchema.safeParse(links);
      if (!parsedLinks.success) throw new Error('moodle_privacy_links_invalid');

      for (const link of parsedLinks.data) {
        await renewLease();
        const outcome = await revokeMoodleLearner({
          supabaseUrl: url,
          serviceRoleKey,
          moodleBaseUrl: Deno.env.get('MOODLE_BASE_URL'),
          moodleAdminToken: Deno.env.get('MOODLE_ADMIN_TOKEN'),
          studentId,
          organizationId: link.organization_id,
          mode: 'privacy_erasure',
        });
        if (outcome.status === 'failed') throw new Error(outcome.error);
        if (outcome.status === 'not_linked') throw new Error('moodle_privacy_link_changed');
      }

      stage = 'db_erased';
      await renewLease();

      const { error: eraseError } = await admin.rpc('erase_student_privacy_data', claim);
      if (eraseError) throw eraseError;

      processingState = 'db_erased';
    }

    // Stage 5: hard-delete the Auth user. A retry after a successful prior
    // deletion treats user-not-found as success.
    if (processingState === 'db_erased') {
      stage = 'auth_deleted';
      await renewLease();

      if (authUserId) {
        const { error: deleteError } = await admin.auth.admin.deleteUser(authUserId, false);
        if (deleteError && !isAuthUserMissing(deleteError)) {
          throw deleteError;
        }
      }

      const { error: markAuthDeletedError } = await admin.rpc(
        'mark_student_privacy_auth_deleted',
        claim,
      );
      if (markAuthDeletedError) throw markAuthDeletedError;

      processingState = 'auth_deleted';
    }

    // Stage 6: immutable, PII-free receipt + final request completion.
    if (processingState === 'auth_deleted') {
      stage = 'completed';
      await renewLease();

      const { data: finalData, error: finalError } = await admin.rpc(
        'finalize_student_privacy_deletion',
        claim,
      );
      if (finalError) throw finalError;

      return json(finalData ?? { completed: true });
    }

    throw new Error(`unexpected_privacy_processing_state:${processingState}`);
  } catch (error) {
    const message = messageOf(error);
    const errorCode = safeErrorCode(error);

    // Best-effort failure marker. Persist/log only a normalized code, never a
    // vendor error string that could contain the erased subject's PII.
    if (requestId && ownsLease) {
      try {
        await admin.rpc('record_student_privacy_deletion_error', {
          p_request_id: requestId,
          p_claim_token: claimToken,
          p_stage: stage,
          p_error: errorCode,
        });
      } catch {
        // Do not hide the original error if failure recording also fails.
      }
    }

    console.error('privacy_deletion_failed', { stage, errorCode });
    return json(
      { error: errorCode === 'worker_failed' ? 'privacy_deletion_failed' : errorCode, stage },
      statusForError(message),
    );
  }
}));
