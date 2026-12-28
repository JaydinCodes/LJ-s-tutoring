// Production Admin -> Moodle 1-Click Sync handler.
//
// Security invariants:
// - Strictly requires an active platform administrator JWT (`account_status === 'active'`)
//   BEFORE checking optional Moodle configuration or making any outbound request.
// - Restricts CORS strictly to allowlisted Project Odysseus origins (never `*`).
// - Enforces public HTTPS-only MOODLE_BASE_URL (rejecting http://, loopback, and private IP ranges).
// - Uses server-side-only MOODLE_ADMIN_TOKEN against Moodle's restricted `odysseus_admin_sync` service.
// - Never returns raw Moodle learner tokens or Moodle admin tokens to the browser.
// - Canonicalises Moodle HTML via the shared fail-closed parser (`../_shared/moodle-html.ts`)
//   so admin-approved plain text matches `moodle-courses` identically.
// - Protects Moodle admins/teachers from `odysseusrest` `CAP_PROHIBIT` role assignment.
// - Bounds `sync_class_students` to chunked batches with compensating rollback on DB write failure.
// - Fails loudly on remote Moodle revocation failure and keeps failed revocations retryable.
// - Scopes sync state and mutating actions by organisation membership.

import {
  canonicalizeMoodlePlainText,
  normalizeHttpsMoodleBaseUrl,
} from '../_shared/moodle-html.ts';
import { revokeMoodleLearner } from '../_shared/moodle-revocation.ts';

export { canonicalizeMoodlePlainText, normalizeHttpsMoodleBaseUrl };

const UUID_PATTERN = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const SUBTOPIC_PATTERN = /^[a-z][a-z0-9-]{1,59}$/;
const TOPIC_CODE_PATTERN = /^[A-Z0-9-]{2,48}$/;

const DEFAULT_SYNC_BATCH_LIMIT = 5;
const MAX_SYNC_BATCH_LIMIT = 10;
const SYNC_TIME_BUDGET_MS = 35_000;

const RESERVED_MOODLE_USERNAMES = new Set(['guest', 'admin', 'odysseusadmin']);

const PRODUCTION_ORIGINS = new Set([
  'https://projectodysseus.live',
  'https://www.projectodysseus.live',
  'https://student.projectodysseus.live',
  'https://tutor.projectodysseus.live',
  'https://admin.projectodysseus.live',
]);

const LOCAL_DEV_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
]);

export type Transport = (url: string, options: RequestInit) => Promise<Response>;

export type AdminMoodleSyncConfig = {
  supabaseUrl: string;
  serviceRoleKey: string;
  moodleBaseUrl: string;
  moodleAdminToken: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isValidUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_PATTERN.test(value);

const isPositiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

function isLocalSupabaseOrigin(supabaseUrl: string): boolean {
  return /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(supabaseUrl);
}

function resolveAllowedOrigin(request: Request, supabaseUrl: string): string {
  const origin = request.headers.get('origin')?.trim() ?? '';
  if (
    PRODUCTION_ORIGINS.has(origin)
    || /^https:\/\/[a-z0-9-]+\.projectodysseus\.live$/i.test(origin)
  ) {
    return origin;
  }
  if (isLocalSupabaseOrigin(supabaseUrl) && LOCAL_DEV_ORIGINS.has(origin)) {
    return origin;
  }
  return 'https://projectodysseus.live';
}

function buildCorsHeaders(request: Request, supabaseUrl: string): Record<string, string> {
  return {
    'access-control-allow-origin': resolveAllowedOrigin(request, supabaseUrl),
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    'cache-control': 'no-store',
    vary: 'Origin',
  };
}

export function extractPlainTextFromMoodleHtml(raw: unknown, maxLength = 500): string {
  const result = canonicalizeMoodlePlainText(raw, maxLength);
  return result.ok ? result.text : '';
}

function makeMoodleUsername(email: string, studentId: string): string {
  const prefix = email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'learner';
  const suffix = studentId.replace(/-/g, '').slice(0, 6).toLowerCase();
  return `od_${prefix}_${suffix}`;
}

function splitName(fullName: string): { firstname: string; lastname: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstname: 'Odysseus', lastname: 'Learner' };
  if (parts.length === 1) return { firstname: parts[0].slice(0, 90), lastname: 'Learner' };
  return {
    firstname: parts[0].slice(0, 90),
    lastname: parts.slice(1).join(' ').slice(0, 90),
  };
}

function generateStrongPassword(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `Od!${hex}9a`;
}

async function supabaseJson(
  send: Transport,
  supabaseUrl: string,
  serviceRoleKey: string,
  pathname: string,
  init: { method?: string; body?: unknown } = {},
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const response = await send(`${supabaseUrl}${pathname}`, {
    method: init.method ?? 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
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

async function verifyActiveAdmin(
  send: Transport,
  supabaseUrl: string,
  serviceRoleKey: string,
  token: string,
): Promise<
  | { ok: true; authUserId: string; profileId: string; allowedOrgIds: string[] | null }
  | { ok: false; status: number; error: string }
> {
  const authRes = await send(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(8_000),
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${token}`,
    },
  });
  if (authRes.status === 401 || authRes.status === 403) {
    return { ok: false, status: 401, error: 'supabase_bearer_invalid' };
  }
  if (!authRes.ok) {
    return { ok: false, status: 503, error: 'auth_unavailable' };
  }
  const user = await authRes.json().catch(() => null);
  if (!isRecord(user) || !isValidUuid(user.id)) {
    return { ok: false, status: 401, error: 'supabase_bearer_invalid' };
  }
  const bannedUntil = typeof user.banned_until === 'string' ? Date.parse(user.banned_until) : NaN;
  if (Number.isFinite(bannedUntil) && bannedUntil > Date.now()) {
    return { ok: false, status: 403, error: 'account_suspended' };
  }

  const profileQuery = new URLSearchParams({
    select: 'id,role,account_status',
    auth_user_id: `eq.${user.id}`,
    limit: '1',
  });
  const profRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, `/rest/v1/profiles?${profileQuery}`);
  if (!profRes.ok || !Array.isArray(profRes.data) || !profRes.data.length) {
    return { ok: false, status: 403, error: 'admin_required' };
  }
  const profile = profRes.data[0];
  if (!isRecord(profile) || profile.role !== 'admin' || !isValidUuid(profile.id)) {
    return { ok: false, status: 403, error: 'admin_required' };
  }
  if (profile.account_status !== 'active') {
    return { ok: false, status: 403, error: 'account_suspended' };
  }

  const orgQuery = new URLSearchParams({
    select: 'organization_id',
    profile_id: `eq.${profile.id}`,
    status: 'eq.active',
  });
  const orgRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, `/rest/v1/organization_members?${orgQuery}`);
  if (!orgRes.ok || !Array.isArray(orgRes.data)) {
    return { ok: false, status: 503, error: 'org_scope_unavailable' };
  }
  const orgIds = Array.from(
    new Set(
      orgRes.data
        .filter((row): row is Record<string, unknown> => isRecord(row) && isValidUuid(row.organization_id))
        .map((row) => String(row.organization_id)),
    ),
  );

  return {
    ok: true,
    authUserId: user.id,
    profileId: profile.id,
    allowedOrgIds: orgIds.length > 0 ? orgIds : null,
  };
}

function isOrgAllowed(allowedOrgIds: string[] | null, organizationId: string): boolean {
  return allowedOrgIds === null || allowedOrgIds.includes(organizationId);
}

async function callMoodleAdmin(
  send: Transport,
  moodleBaseUrl: string,
  adminToken: string,
  wsfunction: string,
  params: Record<string, string> = {},
): Promise<unknown> {
  const form = new URLSearchParams({
    wstoken: adminToken,
    wsfunction,
    moodlewsrestformat: 'json',
    ...params,
  });
  const response = await send(`${moodleBaseUrl}/webservice/rest/server.php`, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  if (!response.ok) {
    throw new Error(`Moodle HTTP ${response.status} on ${wsfunction}`);
  }
  const payload = await response.json();
  if (isRecord(payload) && typeof payload.exception === 'string') {
    const code = typeof payload.errorcode === 'string' ? payload.errorcode : 'moodle_error';
    const msg = typeof payload.message === 'string' ? payload.message : payload.exception;
    throw new Error(`Moodle ${wsfunction} failed (${code}): ${msg}`);
  }
  return payload;
}

async function recordAudit(
  send: Transport,
  supabaseUrl: string,
  serviceRoleKey: string,
  actorUserId: string,
  action: string,
  entityId: string,
  metadata: Record<string, unknown>,
) {
  await supabaseJson(send, supabaseUrl, serviceRoleKey, '/rest/v1/audit_log', {
    method: 'POST',
    body: {
      actor_user_id: actorUserId,
      actor_role: 'admin',
      action,
      entity_type: 'moodle_sync',
      entity_id: entityId,
      metadata,
    },
  }).catch(() => {});
}

async function hasActiveStaffProfileForEmail(
  send: Transport,
  supabaseUrl: string,
  serviceRoleKey: string,
  email: string,
): Promise<boolean> {
  const query = new URLSearchParams({
    select: 'id,role',
    email: `ilike.${email}`,
    role: 'in.(admin,tutor)',
    account_status: 'eq.active',
    limit: '1',
  });
  const res = await supabaseJson(send, supabaseUrl, serviceRoleKey, `/rest/v1/profiles?${query}`);
  if (!res.ok) {
    // Fail closed if we cannot verify staff-email protection.
    throw new Error('staff_email_check_unavailable');
  }
  return Array.isArray(res.data) && res.data.length > 0;
}

export function createAdminMoodleSyncHandler(
  config: AdminMoodleSyncConfig,
  send: Transport = fetch,
) {
  const supabaseUrl = config.supabaseUrl.trim().replace(/\/+$/, '');
  const serviceRoleKey = config.serviceRoleKey.trim();

  return async (request: Request): Promise<Response> => {
    const corsHeaders = buildCorsHeaders(request, supabaseUrl);
    const respond = (status: number, body: unknown) =>
      Response.json(body, { status, headers: corsHeaders });

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== 'POST') {
      return respond(405, { error: 'method_not_allowed' });
    }
    if (!supabaseUrl || !serviceRoleKey) {
      return respond(503, { error: 'supabase_admin_not_configured' });
    }

    const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return respond(401, { error: 'supabase_bearer_required' });
    }

    // Authenticate active admin BEFORE checking optional Moodle configuration.
    const adminAuth = await verifyActiveAdmin(send, supabaseUrl, serviceRoleKey, token);
    if (!adminAuth.ok) {
      return respond(adminAuth.status, { error: adminAuth.error });
    }

    const body = await request.json().catch(() => null);
    if (!isRecord(body) || typeof body.action !== 'string') {
      return respond(400, { error: 'invalid_action' });
    }

    let scopedOrgIds: string[] | null = adminAuth.allowedOrgIds;
    if (body.organizationId !== undefined && body.organizationId !== null) {
      if (!isValidUuid(body.organizationId)) {
        return respond(400, { error: 'invalid_organization_id' });
      }
      if (!isOrgAllowed(adminAuth.allowedOrgIds, body.organizationId)) {
        return respond(403, { error: 'organization_scope_denied' });
      }
      scopedOrgIds = [body.organizationId];
    }

    const moodleBaseUrl = normalizeHttpsMoodleBaseUrl(config.moodleBaseUrl);
    const moodleAdminToken = config.moodleAdminToken.trim();
    const configured = Boolean(moodleBaseUrl && moodleAdminToken);

    // Load org-scoped Supabase private sync state (never exposes raw ws_token).
    const stateRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, '/rest/v1/rpc/admin_moodle_get_sync_state', {
      method: 'POST',
      body: { p_organization_ids: scopedOrgIds },
    });
    if (!stateRes.ok || !isRecord(stateRes.data)) {
      const pgDetail = isRecord(stateRes.data) && typeof stateRes.data.message === 'string'
        ? stateRes.data.message.slice(0, 180)
        : `HTTP ${stateRes.status}`;
      return respond(500, { error: 'moodle_sync_state_unavailable', detail: pgDetail });
    }
    const syncState = stateRes.data as {
      classLinks: Array<{ id: string; organizationId: string; classId: string; moodleCourseId: number; status: string }>;
      learnerLinks: Array<{
        id: string;
        organizationId: string;
        studentId: string;
        moodleUserId: number;
        status: string;
        hasActiveToken: boolean;
        tokenExpiresAt: string | null;
        revocationError?: string | null;
      }>;
      resourceMappings: Array<{ id: string; classId: string; resourceKind: string; sectionId: number; moduleId: number; topicCode: string | null; subtopicId: string; cognitiveLevel: number | null; approvedPlainText: string }>;
      gradeItemMappings: Array<{ id: string; classId: string; moodleItemId: number; title: string; marksReleased: boolean; feedbackReleased: boolean; approvedFeedbackText: string }>;
    };

    if (body.action === 'overview') {
      if (!configured || !moodleBaseUrl) {
        return respond(200, {
          configured: false,
          connected: false,
          moodleBaseUrl: moodleBaseUrl ?? null,
          missingSecret: !moodleBaseUrl ? 'MOODLE_BASE_URL' : 'MOODLE_ADMIN_TOKEN',
          site: null,
          moodleCourses: [],
          state: syncState,
        });
      }
      try {
        const siteInfo = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'core_webservice_get_site_info');
        const site = isRecord(siteInfo)
          ? {
            sitename: typeof siteInfo.sitename === 'string' ? siteInfo.sitename : 'Moodle',
            release: typeof siteInfo.release === 'string' ? siteInfo.release : '',
            siteurl: typeof siteInfo.siteurl === 'string' ? siteInfo.siteurl : moodleBaseUrl,
          }
          : null;
        let moodleCourses: Array<{ id: number; fullname: string; shortname: string; visible: boolean }> = [];
        let warning: string | undefined;
        try {
          const rawCourses = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'core_course_get_courses');
          moodleCourses = Array.isArray(rawCourses)
            ? rawCourses
              .filter((c): c is Record<string, unknown> => isRecord(c) && isPositiveInt(c.id) && c.id > 1)
              .map((c) => ({
                id: c.id as number,
                fullname: typeof c.fullname === 'string' ? c.fullname.trim() : `Course ${c.id}`,
                shortname: typeof c.shortname === 'string' ? c.shortname.trim() : '',
                visible: c.visible === 1 || c.visible === true,
              }))
            : [];
        } catch (courseErr) {
          warning = courseErr instanceof Error ? courseErr.message : 'Could not list Moodle courses.';
        }
        return respond(200, {
          configured: true,
          connected: true,
          moodleBaseUrl,
          site,
          moodleCourses,
          warning,
          state: syncState,
        });
      } catch (error) {
        return respond(200, {
          configured: true,
          connected: false,
          moodleBaseUrl,
          connectionError: error instanceof Error ? error.message : 'Could not reach Moodle admin service',
          site: null,
          moodleCourses: [],
          state: syncState,
        });
      }
    }

    if (!configured || !moodleBaseUrl) {
      return respond(503, { error: 'moodle_admin_sync_not_configured' });
    }

    if (body.action === 'link_class' || body.action === 'create_and_link_course') {
      if (!isValidUuid(body.classId)) return respond(400, { error: 'invalid_class_id' });
      const classQuery = new URLSearchParams({
        select: 'id,organization_id,name,grade,status',
        id: `eq.${body.classId}`,
        limit: '1',
      });
      const classRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, `/rest/v1/classes?${classQuery}`);
      if (!classRes.ok || !Array.isArray(classRes.data) || !classRes.data.length || !isRecord(classRes.data[0])) {
        return respond(404, { error: 'class_not_found' });
      }
      const cls = classRes.data[0];
      const orgId = String(cls.organization_id);
      if (!isOrgAllowed(scopedOrgIds, orgId)) {
        return respond(403, { error: 'organization_scope_denied' });
      }

      let moodleCourseId = isPositiveInt(body.moodleCourseId) ? body.moodleCourseId : 0;
      if (body.action === 'create_and_link_course') {
        const fullname = String(cls.name ?? 'Odysseus Course').trim().slice(0, 180);
        const slug = fullname.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'course';
        const shortname = `${slug}-${String(body.classId).slice(0, 6)}`;
        try {
          const created = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'core_course_create_courses', {
            'courses[0][fullname]': fullname,
            'courses[0][shortname]': shortname,
            'courses[0][categoryid]': '1',
            'courses[0][visible]': '1',
          });
          if (!Array.isArray(created) || !isRecord(created[0]) || !isPositiveInt(created[0].id)) {
            return respond(502, { error: 'moodle_course_create_failed' });
          }
          moodleCourseId = created[0].id;
        } catch (error) {
          return respond(502, { error: 'moodle_course_create_failed', detail: error instanceof Error ? error.message : 'failed' });
        }
      }
      if (!isPositiveInt(moodleCourseId)) return respond(400, { error: 'invalid_moodle_course_id' });

      const upsertRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, '/rest/v1/rpc/admin_moodle_upsert_class_link', {
        method: 'POST',
        body: {
          p_organization_id: orgId,
          p_class_id: body.classId,
          p_moodle_course_id: moodleCourseId,
        },
      });
      if (!upsertRes.ok) return respond(400, { error: 'class_link_failed', detail: upsertRes.data });
      await recordAudit(send, supabaseUrl, serviceRoleKey, adminAuth.authUserId, 'moodle_link_class', body.classId, {
        moodleCourseId,
        createdInMoodle: body.action === 'create_and_link_course',
      });
      return respond(200, { linked: true, result: upsertRes.data });
    }

    if (body.action === 'sync_class_students') {
      if (!isValidUuid(body.classId)) return respond(400, { error: 'invalid_class_id' });
      const classLink = syncState.classLinks.find((item) => item.classId === body.classId);
      if (!classLink) return respond(400, { error: 'class_not_linked_to_moodle' });
      if (!isOrgAllowed(scopedOrgIds, classLink.organizationId)) {
        return respond(403, { error: 'organization_scope_denied' });
      }

      const rawOffset = body.offset;
      const rawLimit = body.limit;
      const offset = typeof rawOffset === 'number' && Number.isSafeInteger(rawOffset) && rawOffset >= 0 ? rawOffset : 0;
      const limit = typeof rawLimit === 'number' && Number.isSafeInteger(rawLimit) && rawLimit > 0
        ? Math.min(rawLimit, MAX_SYNC_BATCH_LIMIT)
        : DEFAULT_SYNC_BATCH_LIMIT;

      const enrolQuery = new URLSearchParams({
        select: 'student_id,students!inner(id,organization_id,status,profile_id,profiles!inner(full_name,email))',
        class_id: `eq.${body.classId}`,
        status: 'eq.active',
        'students.status': 'eq.active',
        order: 'student_id.asc',
      });
      const enrolRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, `/rest/v1/class_enrollments?${enrolQuery}`);
      if (!enrolRes.ok || !Array.isArray(enrolRes.data)) {
        return respond(500, { error: 'enrolments_load_failed' });
      }

      const eligibleRows = enrolRes.data.filter(
        (row): row is Record<string, unknown> & {
          students: Record<string, unknown> & { profiles: Record<string, unknown> };
        } => isRecord(row) && isRecord(row.students) && isRecord(row.students.profiles),
      );
      const totalEnrolled = eligibleRows.length;
      const batch = eligibleRows.slice(offset, offset + limit);

      const results: Array<{
        studentId: string;
        fullName: string;
        email: string;
        moodleUserId: number | null;
        status: 'synced' | 'error';
        tokenExpiresAt?: string;
        rollbackSucceeded?: boolean;
        error?: string;
      }> = [];

      const startedAt = Date.now();
      let processedCount = 0;

      for (const row of batch) {
        if (processedCount > 0 && Date.now() - startedAt > SYNC_TIME_BUDGET_MS) {
          break;
        }
        processedCount += 1;

        const student = row.students;
        const profile = student.profiles;
        const studentId = String(student.id);
        const orgId = String(student.organization_id);
        const fullName = String(profile.full_name ?? 'Odysseus Learner');
        const email = String(profile.email ?? '').trim().toLowerCase();

        if (orgId !== classLink.organizationId) {
          results.push({
            studentId,
            fullName,
            email,
            moodleUserId: null,
            status: 'error',
            error: 'student_organization_mismatch',
          });
          continue;
        }
        if (!email) {
          results.push({ studentId, fullName, email: '', moodleUserId: null, status: 'error', error: 'missing_email' });
          continue;
        }

        let issuedMoodleUserId: number | null = null;
        try {
          // 1. Reuse existing linked Moodle user ID, or look up by email (with staff-account guard), or create in Moodle.
          let moodleUserId = syncState.learnerLinks.find((l) => l.studentId === studentId && l.status === 'active')?.moodleUserId ?? 0;
          if (!moodleUserId) {
            const isStaffEmail = await hasActiveStaffProfileForEmail(send, supabaseUrl, serviceRoleKey, email);
            if (isStaffEmail) {
              throw new Error('email_belongs_to_staff_account');
            }

            const lookup = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'core_user_get_users', {
              'criteria[0][key]': 'email',
              'criteria[0][value]': email,
            });
            const users = isRecord(lookup) && Array.isArray(lookup.users) ? lookup.users : [];
            if (users.length && isRecord(users[0]) && isPositiveInt(users[0].id)) {
              const matchedId = users[0].id;
              const matchedUsername = typeof users[0].username === 'string' ? users[0].username.trim().toLowerCase() : '';
              if (matchedId <= 2 || RESERVED_MOODLE_USERNAMES.has(matchedUsername)) {
                throw new Error('moodle_privileged_account_protected');
              }
              moodleUserId = matchedId;
            } else {
              const { firstname, lastname } = splitName(fullName);
              const created = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'core_user_create_users', {
                'users[0][username]': makeMoodleUsername(email, studentId),
                'users[0][password]': generateStrongPassword(),
                'users[0][firstname]': firstname,
                'users[0][lastname]': lastname,
                'users[0][email]': email,
                'users[0][auth]': 'manual',
              });
              if (!Array.isArray(created) || !isRecord(created[0]) || !isPositiveInt(created[0].id)) {
                throw new Error('Moodle user creation returned no ID');
              }
              moodleUserId = created[0].id;
            }
          }

          if (moodleUserId <= 2) {
            throw new Error('moodle_privileged_account_protected');
          }

          // 2. Authorise on odysseus_live_readonly + issue bounded 30-day token FIRST
          //    (Moodle's issue_learner_token also rejects site admins, managers, and teachers).
          const issued = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'local_odysseus_sync_issue_learner_token', {
            userid: String(moodleUserId),
            ttlseconds: String(30 * 24 * 60 * 60),
          });
          if (!isRecord(issued) || typeof issued.token !== 'string' || typeof issued.expiresat !== 'string') {
            throw new Error('local_odysseus_sync_issue_learner_token did not return token/expiresat');
          }
          issuedMoodleUserId = moodleUserId;

          // 3. Enrol learner as Student (roleid=5) in the linked Moodle course.
          await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'enrol_manual_enrol_users', {
            'enrolments[0][roleid]': '5',
            'enrolments[0][userid]': String(moodleUserId),
            'enrolments[0][courseid]': String(classLink.moodleCourseId),
          });

          // 4. Persist link + token in Supabase private schema (never returned to browser).
          const saveRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, '/rest/v1/rpc/admin_moodle_upsert_learner_link', {
            method: 'POST',
            body: {
              p_organization_id: orgId,
              p_student_id: studentId,
              p_moodle_user_id: moodleUserId,
              p_ws_token: issued.token,
              p_expires_at: issued.expiresat,
            },
          });
          if (!saveRes.ok) {
            throw new Error('Could not save learner link in Supabase');
          }

          results.push({
            studentId,
            fullName,
            email,
            moodleUserId,
            status: 'synced',
            tokenExpiresAt: issued.expiresat,
          });
        } catch (error) {
          let rollbackSucceeded: boolean | undefined;
          if (issuedMoodleUserId !== null) {
            // Compensating rollback so no unrecorded active Moodle token remains issued.
            try {
              const rev = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'local_odysseus_sync_revoke_learner', {
                userid: String(issuedMoodleUserId),
              });
              rollbackSucceeded = isRecord(rev) && rev.revoked === true;
            } catch {
              rollbackSucceeded = false;
            }
          }
          results.push({
            studentId,
            fullName,
            email,
            moodleUserId: null,
            status: 'error',
            ...(rollbackSucceeded !== undefined ? { rollbackSucceeded } : {}),
            error: error instanceof Error ? error.message : 'sync_failed',
          });
        }
      }

      const syncedCount = results.filter((r) => r.status === 'synced').length;
      const failedCount = results.length - syncedCount;
      const nextOffset = offset + processedCount;
      const hasMore = nextOffset < totalEnrolled;

      await recordAudit(send, supabaseUrl, serviceRoleKey, adminAuth.authUserId, 'moodle_sync_class_students', body.classId, {
        moodleCourseId: classLink.moodleCourseId,
        offset,
        processedCount,
        totalEnrolled,
        syncedCount,
        failedCount,
        hasMore,
      });

      return respond(200, {
        syncedCount,
        failedCount,
        total: processedCount,
        processedCount,
        totalEnrolled,
        offset,
        nextOffset,
        hasMore,
        results,
      });
    }

    if (body.action === 'revoke_student') {
      if (!isValidUuid(body.studentId)) return respond(400, { error: 'invalid_student_id' });
      const existing = syncState.learnerLinks.find((l) => l.studentId === body.studentId);
      if (!existing) return respond(200, { revoked: false, status: 'not_linked' });
      if (!isOrgAllowed(scopedOrgIds, existing.organizationId)) {
        return respond(403, { error: 'organization_scope_denied' });
      }

      const revResult = await revokeMoodleLearner({
        supabaseUrl,
        serviceRoleKey,
        moodleBaseUrl,
        moodleAdminToken,
        studentId: existing.studentId,
        organizationId: existing.organizationId,
        mode: 'admin',
        send: send as typeof fetch,
      });

      if (revResult.status === 'failed') {
        await recordAudit(send, supabaseUrl, serviceRoleKey, adminAuth.authUserId, 'moodle_revoke_learner_failed', body.studentId, {
          moodleUserId: revResult.moodleUserId ?? existing.moodleUserId,
          error: revResult.error,
        });
        return respond(502, {
          revoked: false,
          retryable: true,
          status: 'revoking',
          error: revResult.error,
          detail: revResult.detail,
        });
      }

      if (revResult.status === 'not_linked') {
        return respond(200, { revoked: false, status: 'not_linked' });
      }

      await recordAudit(send, supabaseUrl, serviceRoleKey, adminAuth.authUserId, 'moodle_revoke_learner', body.studentId, {
        moodleUserId: revResult.moodleUserId,
        status: revResult.status,
      });
      return respond(200, {
        revoked: true,
        status: revResult.status,
        moodleUserId: revResult.moodleUserId,
      });
    }

    if (body.action === 'discover_course_content') {
      if (!isValidUuid(body.classId)) return respond(400, { error: 'invalid_class_id' });
      const classLink = syncState.classLinks.find((item) => item.classId === body.classId);
      if (!classLink) return respond(400, { error: 'class_not_linked_to_moodle' });
      if (!isOrgAllowed(scopedOrgIds, classLink.organizationId)) {
        return respond(403, { error: 'organization_scope_denied' });
      }

      try {
        const rawSections = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'core_course_get_contents', {
          courseid: String(classLink.moodleCourseId),
          'options[0][name]': 'excludecontents',
          'options[0][value]': '1',
        });

        const labels: Array<{
          sectionId: number;
          sectionName: string;
          moduleId: number;
          name: string;
          plainText: string;
        }> = [];
        let skippedUnsafeLabels = 0;

        if (Array.isArray(rawSections)) {
          for (const section of rawSections) {
            if (!isRecord(section) || !isPositiveInt(section.id) || section.visible !== 1) continue;
            const sectionName = typeof section.name === 'string' && section.name.trim() ? section.name.trim() : `Section ${section.id}`;
            if (!Array.isArray(section.modules)) continue;
            for (const mod of section.modules) {
              if (!isRecord(mod) || !isPositiveInt(mod.id) || mod.modname !== 'label' || mod.visible !== 1) continue;
              const canonical = canonicalizeMoodlePlainText(mod.description, 500);
              if (!canonical.ok) {
                if (canonical.reason !== 'empty_text') skippedUnsafeLabels += 1;
                continue;
              }
              labels.push({
                sectionId: section.id,
                sectionName,
                moduleId: mod.id,
                name: typeof mod.name === 'string' ? mod.name.trim() : `Note ${mod.id}`,
                plainText: canonical.text,
              });
            }
          }
        }

        const gradeItems: Array<{ itemId: number; title: string; maxMarks: number | null }> = [];
        const sampleLearner = syncState.learnerLinks.find(
          (l) => l.organizationId === classLink.organizationId && l.status === 'active',
        );
        if (sampleLearner) {
          const rawGrades = await callMoodleAdmin(send, moodleBaseUrl, moodleAdminToken, 'gradereport_user_get_grade_items', {
            courseid: String(classLink.moodleCourseId),
            userid: String(sampleLearner.moodleUserId),
          }).catch(() => null);
          const userGrades = isRecord(rawGrades) && Array.isArray(rawGrades.usergrades) ? rawGrades.usergrades : [];
          const items = userGrades.length && isRecord(userGrades[0]) && Array.isArray(userGrades[0].gradeitems)
            ? userGrades[0].gradeitems
            : [];
          for (const item of items) {
            if (!isRecord(item) || !isPositiveInt(item.id) || item.itemtype === 'course') continue;
            const titleCanon = canonicalizeMoodlePlainText(item.itemname ?? `Grade item ${item.id}`, 200);
            if (!titleCanon.ok) continue;
            gradeItems.push({
              itemId: item.id,
              title: titleCanon.text,
              maxMarks: typeof item.grademax === 'number' && Number.isFinite(item.grademax) ? item.grademax : null,
            });
          }
        }

        return respond(200, {
          classId: body.classId,
          moodleCourseId: classLink.moodleCourseId,
          labels,
          skippedUnsafeLabels,
          gradeItems,
        });
      } catch (error) {
        return respond(502, {
          error: 'moodle_content_discover_failed',
          detail: error instanceof Error ? error.message : 'failed',
        });
      }
    }

    if (body.action === 'publish_resource') {
      if (!isValidUuid(body.classId)) return respond(400, { error: 'invalid_class_id' });
      const classLink = syncState.classLinks.find((item) => item.classId === body.classId);
      if (!classLink) return respond(400, { error: 'class_not_linked_to_moodle' });
      if (!isOrgAllowed(scopedOrgIds, classLink.organizationId)) {
        return respond(403, { error: 'organization_scope_denied' });
      }

      const resourceKind = body.resourceKind === 'level_guide' ? 'level_guide' : body.resourceKind === 'study_note' ? 'study_note' : null;
      const sectionId = body.sectionId;
      const moduleId = body.moduleId;
      const subtopicId = body.subtopicId;
      const topicCode = body.topicCode ?? null;
      const cognitiveLevel = body.cognitiveLevel ?? null;
      const rawText = typeof body.approvedPlainText === 'string' ? body.approvedPlainText : '';
      const canonical = canonicalizeMoodlePlainText(rawText, 500);

      // Explicitly reject raw HTML/angle brackets on publish (admins must publish canonical plain text).
      if (
        !resourceKind
        || !isPositiveInt(sectionId)
        || !isPositiveInt(moduleId)
        || typeof subtopicId !== 'string'
        || !SUBTOPIC_PATTERN.test(subtopicId)
        || /[<>\p{Cc}]/u.test(rawText)
        || !canonical.ok
      ) {
        return respond(400, { error: 'invalid_resource_mapping' });
      }
      if (resourceKind === 'level_guide') {
        if (
          typeof topicCode !== 'string'
          || !TOPIC_CODE_PATTERN.test(topicCode)
          || (cognitiveLevel !== 1 && cognitiveLevel !== 2 && cognitiveLevel !== 3 && cognitiveLevel !== 4)
        ) {
          return respond(400, { error: 'invalid_level_guide_fields' });
        }
      }

      const upsertRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, '/rest/v1/rpc/admin_moodle_upsert_resource_mapping', {
        method: 'POST',
        body: {
          p_organization_id: classLink.organizationId,
          p_class_id: body.classId,
          p_resource_kind: resourceKind,
          p_moodle_section_id: sectionId,
          p_moodle_module_id: moduleId,
          p_topic_code: resourceKind === 'level_guide' ? topicCode : null,
          p_subtopic_id: subtopicId,
          p_cognitive_level: resourceKind === 'level_guide' ? cognitiveLevel : null,
          p_approved_plain_text: canonical.text,
        },
      });
      if (!upsertRes.ok) return respond(400, { error: 'publish_resource_failed', detail: upsertRes.data });

      await recordAudit(send, supabaseUrl, serviceRoleKey, adminAuth.authUserId, 'moodle_publish_resource', body.classId, {
        resourceKind,
        moduleId,
        subtopicId,
      });
      return respond(200, { published: true, result: upsertRes.data });
    }

    if (body.action === 'publish_grade_item') {
      if (!isValidUuid(body.classId)) return respond(400, { error: 'invalid_class_id' });
      const classLink = syncState.classLinks.find((item) => item.classId === body.classId);
      if (!classLink) return respond(400, { error: 'class_not_linked_to_moodle' });
      if (!isOrgAllowed(scopedOrgIds, classLink.organizationId)) {
        return respond(403, { error: 'organization_scope_denied' });
      }

      const moodleItemId = body.moodleItemId;
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const marksReleased = Boolean(body.marksReleased);
      const feedbackReleased = Boolean(body.feedbackReleased);
      const approvedFeedbackText = typeof body.approvedFeedbackText === 'string' ? body.approvedFeedbackText.trim() : '';

      if (
        !isPositiveInt(moodleItemId)
        || !title
        || title.length > 200
        || /[<>\p{Cc}]/u.test(title)
        || approvedFeedbackText.length > 500
        || /[<>\p{Cc}]/u.test(approvedFeedbackText)
      ) {
        return respond(400, { error: 'invalid_grade_item_mapping' });
      }

      const upsertRes = await supabaseJson(send, supabaseUrl, serviceRoleKey, '/rest/v1/rpc/admin_moodle_upsert_grade_item_mapping', {
        method: 'POST',
        body: {
          p_organization_id: classLink.organizationId,
          p_class_id: body.classId,
          p_moodle_item_id: moodleItemId,
          p_title: title,
          p_marks_released: marksReleased,
          p_feedback_released: feedbackReleased,
          p_approved_feedback_text: approvedFeedbackText,
        },
      });
      if (!upsertRes.ok) return respond(400, { error: 'publish_grade_item_failed', detail: upsertRes.data });

      await recordAudit(send, supabaseUrl, serviceRoleKey, adminAuth.authUserId, 'moodle_publish_grade_item', body.classId, {
        moodleItemId,
        marksReleased,
        feedbackReleased,
      });
      return respond(200, { published: true, result: upsertRes.data });
    }

    return respond(400, { error: 'unknown_action' });
  };
}
