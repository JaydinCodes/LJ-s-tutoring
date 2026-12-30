// Production read-only Moodle 5.3 LTS boundary handler.
//
// Security invariants:
// - Never trusts caller-supplied origins, student IDs, org IDs, or Moodle IDs.
// - Restricts CORS strictly to allowlisted Project Odysseus origins (never `*`).
// - Verifies caller JWT + active student + organisation + active class enrolments
//   through Supabase Auth and PostgREST RLS both BEFORE and AFTER calling Moodle.
// - Enforces HTTPS-only MOODLE_BASE_URL (rejecting http://, loopback, link-local,
//   and credentials-in-URL) and fails closed with 503 when MOODLE_BASE_URL is unset.
// - Reads server-owned Moodle links and bounded-expiry learner tokens exclusively
//   through the service_role-only RPC `get_moodle_learner_context` scoped to the
//   verified caller.
// - Returns HTTP 200 `{ status: 'not_linked', ... }` (with zero Moodle calls) for
//   verified active students who are not linked to Moodle, while continuing to fail
//   closed with 403 for revoked/expired tokens or unauthorised callers.
// - Delegates core validation, canonical HTML projection, and Moodle REST checks to
//   `../_shared/moodle-core.ts` and `../_shared/moodle-html.ts`.

import {
  type CallerScope,
  type CourseResponse,
  type CourseSummary,
  type Failure,
  type GradebookEntry,
  type GradeItemMapping,
  type LevelGuide,
  type LevelGuideMapping,
  type Note,
  type Reading,
  type ScopedClassLink,
  type ScopedLinksResult,
  STATUS_CODES,
  TOKEN_PATTERN,
  type Transport,
  check,
  Denied,
  isRecord,
  readBoundedJson,
  resolveMoodleCourseRequest,
  validateGradeItems,
  validateLevelGuides,
  validateReadings,
  validId,
  validUuid,
} from '../_shared/moodle-core.ts';
import {
  canonicalizeMoodlePlainText,
  normalizeHttpsMoodleBaseUrl,
} from '../_shared/moodle-html.ts';

export {
  canonicalizeMoodlePlainText,
  normalizeHttpsMoodleBaseUrl,
};
export type {
  CourseResponse,
  CourseSummary,
  Failure,
  GradebookEntry,
  GradeItemMapping,
  LevelGuide,
  LevelGuideMapping,
  Note,
  Reading,
  Transport,
};

export type ProductionMoodleConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  serviceRoleKey: string;
  moodleBaseUrl: string;
  now?: () => number;
};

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

function isLocalSupabaseOrigin(supabaseUrl: string): boolean {
  return /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(supabaseUrl);
}

function resolveAllowedOrigin(request: Request, supabaseBaseUrl: string): string {
  const origin = request.headers.get('origin')?.trim() ?? '';
  if (
    PRODUCTION_ORIGINS.has(origin)
    || /^https:\/\/[a-z0-9-]+\.projectodysseus\.live$/i.test(origin)
  ) {
    return origin;
  }
  if (isLocalSupabaseOrigin(supabaseBaseUrl) && LOCAL_DEV_ORIGINS.has(origin)) {
    return origin;
  }
  return 'https://projectodysseus.live';
}

function buildCorsHeaders(request: Request, supabaseBaseUrl: string): Record<string, string> {
  return {
    'access-control-allow-origin': resolveAllowedOrigin(request, supabaseBaseUrl),
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    'cache-control': 'no-store',
    vary: 'Origin',
  };
}

async function verifyCaller(
  fetchLocal: Transport,
  supabaseBaseUrl: string,
  supabaseAnonKey: string,
  authorization: string,
): Promise<CallerScope> {
  const headers = {
    apikey: supabaseAnonKey,
    authorization,
  };
  const identity = await fetchLocal(`${supabaseBaseUrl}/auth/v1/user`, { headers });
  check(identity.status !== 401 && identity.status !== 403, 'unauthenticated');
  check(identity.ok);
  const user = await readBoundedJson(identity, 32_768);
  check(
    isRecord(user)
      && validUuid(user.id)
      && user.role === 'authenticated'
      && isRecord(user.app_metadata)
      && (user.app_metadata.require_password_change ?? false) === false,
    'unavailable',
  );

  const rpc = async (name: string) => {
    const response = await fetchLocal(`${supabaseBaseUrl}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: '{}',
    });
    check(response.ok);
    return response.status === 204 ? null : readBoundedJson(response, 256);
  };

  const [role, student, org] = await Promise.all([
    rpc('current_profile_role'),
    rpc('current_active_student_id'),
    rpc('current_student_org_id'),
  ]);
  check(role === 'student' && validUuid(student) && validUuid(org), 'unavailable');

  const query = new URLSearchParams({
    select: 'class_id,classes!inner(organization_id,status)',
    student_id: `eq.${student}`,
    status: 'eq.active',
    'classes.status': 'eq.active',
    'classes.organization_id': `eq.${org}`,
    order: 'class_id',
    limit: '101',
  });
  const response = await fetchLocal(`${supabaseBaseUrl}/rest/v1/class_enrollments?${query}`, { headers });
  check(response.ok);
  const rows = await readBoundedJson(response, 65_536);
  check(Array.isArray(rows) && rows.length <= 100);
  const classes = rows.map((row) => {
    check(
      isRecord(row)
        && validUuid(row.class_id)
        && isRecord(row.classes)
        && row.classes.organization_id === org
        && row.classes.status === 'active',
      'unavailable',
    );
    return row.class_id;
  });
  return { student, org, classes };
}

async function loadScopedLinks(
  fetchLocal: Transport,
  supabaseBaseUrl: string,
  serviceRoleKey: string,
  callerScope: CallerScope,
  nowMs: number,
): Promise<ScopedLinksResult> {
  const response = await fetchLocal(`${supabaseBaseUrl}/rest/v1/rpc/get_moodle_learner_context`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      p_organization_id: callerScope.org,
      p_student_id: callerScope.student,
      p_class_ids: callerScope.classes,
    }),
  });
  check(response.ok);
  const payload = await readBoundedJson(response, 262_144);
  check(isRecord(payload), 'unavailable');

  const linkState = typeof payload.linkState === 'string' ? payload.linkState : undefined;
  const rawLearner = payload.learner;

  if (rawLearner === null || rawLearner === undefined) {
    if (linkState === 'revoked' || linkState === 'token_expired') {
      throw new Denied('unavailable');
    }
    if (linkState === 'not_linked' || linkState === undefined) {
      return { state: 'not_linked' };
    }
    throw new Denied('unavailable');
  }

  check(
    isRecord(rawLearner)
      && rawLearner.org === callerScope.org
      && rawLearner.student === callerScope.student
      && validId(rawLearner.userId)
      && typeof rawLearner.token === 'string'
      && TOKEN_PATTERN.test(rawLearner.token)
      && typeof rawLearner.expiresAt === 'string',
    'unavailable',
  );
  const expiresAtMs = Date.parse(rawLearner.expiresAt);
  check(Number.isFinite(expiresAtMs) && expiresAtMs > nowMs, 'unavailable');

  const learner = {
    org: rawLearner.org,
    student: rawLearner.student,
    userId: rawLearner.userId,
    token: rawLearner.token,
  };

  check(Array.isArray(payload.classes));
  const allowedClassSet = new Set(callerScope.classes);
  const seenClassIds = new Set<string>();
  const seenCourseIds = new Set<number>();
  const classes: ScopedClassLink[] = [];
  for (const row of payload.classes) {
    check(
      isRecord(row)
        && row.org === callerScope.org
        && validUuid(row.classId)
        && allowedClassSet.has(row.classId)
        && validId(row.courseId),
      'unavailable',
    );
    check(!seenClassIds.has(row.classId) && !seenCourseIds.has(row.courseId), 'unavailable');
    seenClassIds.add(row.classId);
    seenCourseIds.add(row.courseId);
    classes.push({
      org: row.org,
      classId: row.classId,
      courseId: row.courseId,
      readings: validateReadings(row.readings),
      levelGuides: validateLevelGuides(row.levelGuides),
      gradeItems: validateGradeItems(row.gradeItems),
    });
  }

  return { state: 'linked', learner, classes };
}

export function createProductionMoodleHandler(
  config: ProductionMoodleConfig,
  send: Transport = fetch,
) {
  const supabaseBaseUrl = config.supabaseUrl.trim().replace(/\/+$/, '');

  return async (request: Request): Promise<Response> => {
    const corsHeaders = buildCorsHeaders(request, supabaseBaseUrl);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    let result: CourseResponse;
    try {
      check(supabaseBaseUrl && config.supabaseAnonKey && config.serviceRoleKey, 'retry_later');
      result = await resolveMoodleCourseRequest(
        request,
        {
          verifyCaller: (fetchLocal, authorization) =>
            verifyCaller(fetchLocal, supabaseBaseUrl, config.supabaseAnonKey, authorization),
          resolveMoodleBaseUrl: () => normalizeHttpsMoodleBaseUrl(config.moodleBaseUrl),
          loadScopedLinks: (fetchLocal, callerScope) =>
            loadScopedLinks(
              fetchLocal,
              supabaseBaseUrl,
              config.serviceRoleKey,
              callerScope,
              (config.now ?? Date.now)(),
            ),
          releasePattern: /^5\.3\.\d+\b/,
          timeoutMs: 8000,
        },
        send,
      );
    } catch (error) {
      result = { status: error instanceof Denied ? error.reason : 'retry_later' };
    }

    return Response.json(result, {
      status: STATUS_CODES[result.status],
      headers: corsHeaders,
    });
  };
}
