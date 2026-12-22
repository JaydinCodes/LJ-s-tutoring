// Production read-only Moodle 5.3 LTS boundary handler.
//
// Security invariants:
// - Never trusts caller-supplied origins, student IDs, org IDs, or Moodle IDs.
// - Verifies caller JWT + active student + organisation + active class enrolments
//   through Supabase Auth and PostgREST RLS both BEFORE and AFTER calling Moodle.
// - Enforces HTTPS-only MOODLE_BASE_URL (rejecting http://, loopback, link-local,
//   and credentials-in-URL) and fails closed with 503 when MOODLE_BASE_URL is unset.
// - Reads server-owned Moodle links and bounded-expiry learner tokens exclusively
//   through the service_role-only RPC `get_moodle_learner_context` scoped to the
//   verified caller.
// - Verifies Moodle site URL, learner userid, 5.3.x LTS release, disabled file
//   transfer flags, and exact 3- or 4-function read-only allowlist on every request.
// - Never forwards unreviewed Moodle HTML; rejects tampered text or cross-user rows.

const SITE_INFO = 'core_webservice_get_site_info';
const ENROLMENTS = 'core_enrol_get_users_courses';
const CONTENTS = 'core_course_get_contents';
const GRADE_ITEMS = 'gradereport_user_get_grade_items';

const UUID_PATTERN = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9]{16,128}$/;

export type Failure = 'invalid_request' | 'unauthenticated' | 'unavailable' | 'retry_later';
export type CourseSummary = { classId: string; title: string };
export type Note = { subtopic: string; text: string };
export type Reading = Note & { section: number; module: number };
export type LevelGuide = { topicCode: string; subtopic: string; level: 1 | 2 | 3 | 4; prompt: string };
export type LevelGuideMapping = LevelGuide & { section: number; module: number };
export type GradebookEntry = {
  classId: string;
  itemId: number;
  title: string;
  marksObtained: number | null;
  marksAvailable: number | null;
  percentage: number | null;
  marksReleased: boolean;
  feedback: string | null;
  feedbackReleased: boolean;
};
export type GradeItemMapping = {
  itemId: number;
  title: string;
  marksReleased: boolean;
  feedbackReleased: boolean;
  reviewedFeedback: string;
};

export type CourseResponse =
  | { status: 'ready'; courses: CourseSummary[] }
  | { status: 'ready'; notes: Note[] }
  | { status: 'ready'; levelGuides: LevelGuide[] }
  | { status: 'ready'; gradebook: GradebookEntry[] }
  | { status: Failure };

type Caller = { student: string; org: string; classes: string[] };
type Learner = { org: string; student: string; userId: number; token: string; expiresAt: string };
type ClassLink = {
  org: string;
  classId: string;
  courseId: number;
  readings: Reading[];
  levelGuides: LevelGuideMapping[];
  gradeItems: GradeItemMapping[];
};

export type Transport = (url: string, options: RequestInit) => Promise<Response>;

export type ProductionMoodleConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  serviceRoleKey: string;
  moodleBaseUrl: string;
  now?: () => number;
};

const STATUS_CODES: Record<CourseResponse['status'], number> = {
  ready: 200,
  invalid_request: 400,
  unauthenticated: 401,
  unavailable: 403,
  retry_later: 503,
};

const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
  'cache-control': 'no-store',
};

const validId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const validUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_PATTERN.test(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

class Denied extends Error {
  readonly reason: Failure;
  constructor(reason: Failure) {
    super(reason);
    this.reason = reason;
  }
}

function check(condition: unknown, reason: Failure = 'retry_later'): asserts condition {
  if (!condition) throw new Denied(reason);
}

export function normalizeHttpsMoodleBaseUrl(raw: string | undefined): string | null {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  if (parsed.pathname !== '' && parsed.pathname !== '/') return null;

  const host = parsed.hostname.toLowerCase();
  if (
    !host
    || host === 'localhost'
    || host.endsWith('.local')
    || host === '::1'
    || /^127\./.test(host)
    || /^10\./.test(host)
    || /^169\.254\./.test(host)
    || /^192\.168\./.test(host)
    || /^172\.(?:1[6-9]|2\d|3[0-1])\./.test(host)
    || /^\[?fe80:/i.test(host)
    || /^\[?fc|^\[?fd/i.test(host)
  ) {
    return null;
  }
  return parsed.origin;
}

async function readBoundedJson(response: Response, maxBytes: number): Promise<unknown> {
  const reader = response.body?.getReader();
  check(reader);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let remaining = maxBytes;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      remaining -= chunk.value.byteLength;
      check(remaining >= 0);
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    await reader.cancel();
  }
}

function validateReadings(raw: unknown): Reading[] {
  if (raw === undefined || raw === null) return [];
  check(Array.isArray(raw) && raw.length <= 100);
  const mappings: Reading[] = [];
  for (const item of raw) {
    check(
      isRecord(item)
        && validId(item.section)
        && validId(item.module)
        && typeof item.subtopic === 'string'
        && /^[a-z][a-z0-9-]{1,59}$/.test(item.subtopic)
        && typeof item.text === 'string'
        && item.text.trim()
        && item.text.length <= 500
        && !/[<>\p{Cc}]/u.test(item.text),
    );
    check(!mappings.some((m) => m.module === item.module || m.subtopic === item.subtopic));
    mappings.push({
      module: item.module,
      section: item.section,
      subtopic: item.subtopic,
      text: item.text,
    });
  }
  return mappings;
}

function validateLevelGuides(raw: unknown): LevelGuideMapping[] {
  if (raw === undefined || raw === null) return [];
  check(Array.isArray(raw) && raw.length <= 100);
  const mappings: LevelGuideMapping[] = [];
  for (const item of raw) {
    check(
      isRecord(item)
        && validId(item.section)
        && validId(item.module)
        && typeof item.topicCode === 'string'
        && /^[A-Z0-9-]{2,48}$/.test(item.topicCode)
        && typeof item.subtopic === 'string'
        && /^[a-z][a-z0-9-]{1,59}$/.test(item.subtopic)
        && (item.level === 1 || item.level === 2 || item.level === 3 || item.level === 4)
        && typeof item.prompt === 'string'
        && item.prompt.trim()
        && item.prompt.length <= 500
        && !/[<>\p{Cc}]/u.test(item.prompt),
    );
    check(
      !mappings.some(
        (m) =>
          m.module === item.module
          || (m.topicCode === item.topicCode && m.subtopic === item.subtopic && m.level === item.level),
      ),
    );
    mappings.push({
      module: item.module,
      section: item.section,
      topicCode: item.topicCode,
      subtopic: item.subtopic,
      level: item.level,
      prompt: item.prompt,
    });
  }
  return mappings;
}

function validateGradeItems(raw: unknown): GradeItemMapping[] {
  if (raw === undefined || raw === null) return [];
  check(Array.isArray(raw) && raw.length <= 100);
  const mappings: GradeItemMapping[] = [];
  for (const item of raw) {
    check(
      isRecord(item)
        && validId(item.itemId)
        && typeof item.title === 'string'
        && item.title.trim()
        && item.title.length <= 200
        && !/[<>\p{Cc}]/u.test(item.title)
        && typeof item.marksReleased === 'boolean'
        && typeof item.feedbackReleased === 'boolean'
        && typeof item.reviewedFeedback === 'string'
        && item.reviewedFeedback.length <= 500
        && !/[<>\p{Cc}]/u.test(item.reviewedFeedback),
    );
    check(!mappings.some((m) => m.itemId === item.itemId));
    mappings.push({
      itemId: item.itemId,
      title: item.title.trim(),
      marksReleased: item.marksReleased,
      feedbackReleased: item.feedbackReleased,
      reviewedFeedback: item.reviewedFeedback,
    });
  }
  return mappings;
}

async function verifyCaller(
  fetchLocal: Transport,
  supabaseBaseUrl: string,
  supabaseAnonKey: string,
  authorization: string,
): Promise<Caller> {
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
  callerScope: Caller,
  nowMs: number,
): Promise<{ learner: Learner; classes: ClassLink[] }> {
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

  const rawLearner = payload.learner;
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

  const learner: Learner = {
    org: rawLearner.org,
    student: rawLearner.student,
    userId: rawLearner.userId,
    token: rawLearner.token,
    expiresAt: rawLearner.expiresAt,
  };

  check(Array.isArray(payload.classes));
  const allowedClassSet = new Set(callerScope.classes);
  const seenClassIds = new Set<string>();
  const seenCourseIds = new Set<number>();
  const classes: ClassLink[] = [];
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

  return { learner, classes };
}

function projectNotes(raw: unknown, readings: Reading[]): Note[] {
  check(Array.isArray(raw));
  const notes: Note[] = [];
  const seen = new Set<number>();
  for (const section of raw) {
    check(isRecord(section) && validId(section.id));
    if (section.visible !== 1 || section.uservisible !== true) continue;
    check(Array.isArray(section.modules));
    for (const item of section.modules) {
      check(isRecord(item) && validId(item.id) && !seen.has(item.id));
      seen.add(item.id);
      if (
        item.modname !== 'label'
        || item.visible !== 1
        || item.uservisible !== true
        || item.visibleoncoursepage !== 1
        || item.availabilityinfo
      ) {
        continue;
      }
      const mapping = readings.find((m) => m.section === section.id && m.module === item.id);
      if (!mapping) continue;
      check(
        item.description === mapping.text
          || item.description === `<div class="no-overflow">${mapping.text}</div>`,
      );
      notes.push({ subtopic: mapping.subtopic, text: mapping.text });
    }
  }
  return notes;
}

function projectLevelGuides(raw: unknown, mappings: LevelGuideMapping[]): LevelGuide[] {
  check(Array.isArray(raw));
  const guides: LevelGuide[] = [];
  const seen = new Set<number>();
  for (const section of raw) {
    check(isRecord(section) && validId(section.id));
    if (section.visible !== 1 || section.uservisible !== true) continue;
    check(Array.isArray(section.modules));
    for (const item of section.modules) {
      check(isRecord(item) && validId(item.id) && !seen.has(item.id));
      seen.add(item.id);
      if (
        item.modname !== 'label'
        || item.visible !== 1
        || item.uservisible !== true
        || item.visibleoncoursepage !== 1
        || item.availabilityinfo
      ) {
        continue;
      }
      const mapping = mappings.find((m) => m.section === section.id && m.module === item.id);
      if (!mapping) continue;
      check(
        item.description === mapping.prompt
          || item.description === `<div class="no-overflow">${mapping.prompt}</div>`,
      );
      guides.push({
        topicCode: mapping.topicCode,
        subtopic: mapping.subtopic,
        level: mapping.level,
        prompt: mapping.prompt,
      });
    }
  }
  return guides;
}

function projectGradebook(
  raw: unknown,
  classId: string,
  mappings: GradeItemMapping[],
  expectedUserId: number,
): GradebookEntry[] {
  check(isRecord(raw) && !raw.exception && Array.isArray(raw.usergrades));
  check(raw.usergrades.length <= 1);
  if (raw.usergrades.length === 0) return [];
  const userRow = raw.usergrades[0];
  check(isRecord(userRow) && userRow.userid === expectedUserId && Array.isArray(userRow.gradeitems));

  const seen = new Set<number>();
  const entries: GradebookEntry[] = [];
  for (const item of userRow.gradeitems) {
    check(isRecord(item) && validId(item.id) && !seen.has(item.id));
    seen.add(item.id);
    if (item.gradehiddenbydate === true || item.hidden === 1 || item.hidden === true) continue;
    const mapping = mappings.find((m) => m.itemId === item.id);
    if (!mapping) continue;
    if (!mapping.marksReleased && !mapping.feedbackReleased) continue;

    let marksObtained: number | null = null;
    let marksAvailable: number | null = null;
    let percentage: number | null = null;
    if (mapping.marksReleased && item.graderaw !== null && item.graderaw !== undefined) {
      check(typeof item.graderaw === 'number' && Number.isFinite(item.graderaw) && item.graderaw >= 0);
      check(typeof item.grademax === 'number' && Number.isFinite(item.grademax) && item.grademax > 0);
      check(item.graderaw <= item.grademax);
      marksObtained = item.graderaw;
      marksAvailable = item.grademax;
      percentage = Math.round((item.graderaw / item.grademax) * 1000) / 10;
    }

    let feedback: string | null = null;
    if (mapping.feedbackReleased && mapping.reviewedFeedback.trim()) {
      const rawFeedback = typeof item.feedback === 'string' ? item.feedback.trim() : '';
      const plain = rawFeedback.replace(/^<div class="no-overflow">([\s\S]*)<\/div>$/, '$1').trim();
      check(plain === mapping.reviewedFeedback);
      feedback = mapping.reviewedFeedback;
    }

    if (marksObtained === null && feedback === null) continue;
    entries.push({
      classId,
      itemId: mapping.itemId,
      title: mapping.title,
      marksObtained,
      marksAvailable,
      percentage,
      marksReleased: mapping.marksReleased && marksObtained !== null,
      feedback,
      feedbackReleased: mapping.feedbackReleased && feedback !== null,
    });
  }
  return entries;
}

function moodleReader(fetchLocal: Transport, moodleBaseUrl: string, learner: Learner) {
  return async (
    name: typeof SITE_INFO | typeof ENROLMENTS | typeof CONTENTS | typeof GRADE_ITEMS,
    courseId?: number,
  ) => {
    const body = new URLSearchParams({
      wstoken: learner.token,
      wsfunction: name,
      moodlewsrestformat: 'json',
    });
    if (name === ENROLMENTS) {
      body.set('userid', String(learner.userId));
      body.set('returnusercount', '0');
    }
    if (name === CONTENTS) {
      check(validId(courseId));
      body.set('courseid', String(courseId));
      body.set('options[0][name]', 'excludecontents');
      body.set('options[0][value]', '1');
    }
    if (name === GRADE_ITEMS) {
      check(validId(courseId));
      body.set('courseid', String(courseId));
      body.set('userid', String(learner.userId));
    }
    const response = await fetchLocal(`${moodleBaseUrl}/webservice/rest/server.php`, {
      method: 'POST',
      body,
    });
    check(response.ok);
    return readBoundedJson(response, 524_288);
  };
}

async function readCourses(
  read: ReturnType<typeof moodleReader>,
  moodleBaseUrl: string,
  learner: Learner,
  links: ClassLink[],
): Promise<CourseSummary[]> {
  const site = await read(SITE_INFO);
  check(isRecord(site) && !site.exception);
  const siteUrl = typeof site.siteurl === 'string' ? site.siteurl.replace(/\/+$/, '') : '';
  check(siteUrl === moodleBaseUrl && site.userid === learner.userId, 'unavailable');
  check(
    typeof site.release === 'string'
      && /^5\.3\.\d+\b/.test(site.release)
      && site.downloadfiles === 0
      && site.uploadfiles === 0
      && Array.isArray(site.functions),
  );
  const names = site.functions.map((entry) => (isRecord(entry) ? entry.name : null));
  const allowedBase = names.includes(SITE_INFO) && names.includes(ENROLMENTS) && names.includes(CONTENTS);
  check(allowedBase && (names.length === 3 || (names.length === 4 && names.includes(GRADE_ITEMS))));

  const rows = await read(ENROLMENTS);
  check(Array.isArray(rows));
  const seen = new Set<number>();
  const courses: CourseSummary[] = [];
  for (const row of rows) {
    check(isRecord(row) && validId(row.id) && !seen.has(row.id) && (row.visible === 0 || row.visible === 1));
    seen.add(row.id);
    const link = links.find((item) => item.courseId === row.id);
    if (!link || row.visible !== 1) continue;
    check(
      typeof row.fullname === 'string'
        && row.fullname.trim()
        && row.fullname.length <= 200
        && !/[<>\p{Cc}]/u.test(row.fullname),
    );
    courses.push({ classId: link.classId, title: row.fullname.trim() });
  }
  return courses.sort(
    (a, b) => a.title.localeCompare(b.title, 'en') || a.classId.localeCompare(b.classId),
  );
}

async function resolve(
  request: Request,
  config: ProductionMoodleConfig,
  send: Transport,
): Promise<CourseResponse> {
  check(
    request.method === 'POST'
      && !new URL(request.url).search
      && request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json',
    'invalid_request',
  );
  const authorization = request.headers.get('authorization');
  check(authorization && /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i.test(authorization), 'unauthenticated');

  const body: unknown = await readBoundedJson(new Response(request.body), 128).catch(() => null);
  check(isRecord(body), 'invalid_request');
  const keys = Object.keys(body);
  const wantsNotes = body.outline === 'grade9-maths-2026' && keys.length === 1;
  const wantsLevelGuides =
    body.outline === 'grade9-maths-2026' && body.view === 'question-levels' && keys.length === 2;
  const wantsGradebook = body.view === 'gradebook' && keys.length === 1;
  check(keys.length === 0 || wantsNotes || wantsLevelGuides || wantsGradebook, 'invalid_request');

  const supabaseBaseUrl = config.supabaseUrl.trim().replace(/\/+$/, '');
  check(supabaseBaseUrl && config.supabaseAnonKey && config.serviceRoleKey, 'retry_later');

  const signal = AbortSignal.timeout(8000);
  const fetchLocal: Transport = (url, options) => send(url, { ...options, redirect: 'error', signal });

  // Authenticate and verify active student status BEFORE checking optional Moodle configuration.
  const before = await verifyCaller(fetchLocal, supabaseBaseUrl, config.supabaseAnonKey, authorization);

  const moodleBaseUrl = normalizeHttpsMoodleBaseUrl(config.moodleBaseUrl);
  check(moodleBaseUrl, 'retry_later');

  const { learner, classes: allowed } = await loadScopedLinks(
    fetchLocal,
    supabaseBaseUrl,
    config.serviceRoleKey,
    before,
    (config.now ?? Date.now)(),
  );

  if (!allowed.length) {
    if (wantsGradebook) return { status: 'ready', gradebook: [] };
    if (wantsLevelGuides) return { status: 'ready', levelGuides: [] };
    return wantsNotes ? { status: 'ready', notes: [] } : { status: 'ready', courses: [] };
  }

  const read = moodleReader(fetchLocal, moodleBaseUrl, learner);
  const courses = await readCourses(read, moodleBaseUrl, learner, allowed);

  if (wantsGradebook) {
    const gradeSources = allowed.filter(
      (link) => link.gradeItems.length && courses.some((c) => c.classId === link.classId),
    );
    const entries: GradebookEntry[] = [];
    for (const source of gradeSources) {
      const raw = await read(GRADE_ITEMS, source.courseId);
      entries.push(...projectGradebook(raw, source.classId, source.gradeItems, learner.userId));
    }
    const after = await verifyCaller(fetchLocal, supabaseBaseUrl, config.supabaseAnonKey, authorization);
    check(after.student === before.student && after.org === before.org, 'unavailable');
    return {
      status: 'ready',
      gradebook: entries.filter((entry) => after.classes.includes(entry.classId)),
    };
  }

  if (wantsLevelGuides) {
    const sources = allowed.filter(
      (link) => link.levelGuides.length && courses.some((c) => c.classId === link.classId),
    );
    check(sources.length <= 1, 'unavailable');
    const source = sources[0];
    const levelGuides = source
      ? projectLevelGuides(await read(CONTENTS, source.courseId), source.levelGuides)
      : [];
    const after = await verifyCaller(fetchLocal, supabaseBaseUrl, config.supabaseAnonKey, authorization);
    check(after.student === before.student && after.org === before.org, 'unavailable');
    return {
      status: 'ready',
      levelGuides: source && after.classes.includes(source.classId) ? levelGuides : [],
    };
  }

  const sources = allowed.filter(
    (link) => link.readings.length && courses.some((c) => c.classId === link.classId),
  );
  if (wantsNotes) check(sources.length <= 1, 'unavailable');
  const source = sources[0];
  const notes = wantsNotes && source ? projectNotes(await read(CONTENTS, source.courseId), source.readings) : [];
  const after = await verifyCaller(fetchLocal, supabaseBaseUrl, config.supabaseAnonKey, authorization);
  check(after.student === before.student && after.org === before.org, 'unavailable');
  if (wantsNotes) {
    return { status: 'ready', notes: source && after.classes.includes(source.classId) ? notes : [] };
  }
  return { status: 'ready', courses: courses.filter((course) => after.classes.includes(course.classId)) };
}

export function createProductionMoodleHandler(
  config: ProductionMoodleConfig,
  send: Transport = fetch,
) {
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    let result: CourseResponse;
    try {
      result = await resolve(request, config, send);
    } catch (error) {
      result = { status: error instanceof Denied ? error.reason : 'retry_later' };
    }
    return Response.json(result, {
      status: STATUS_CODES[result.status],
      headers: CORS_HEADERS,
    });
  };
}
