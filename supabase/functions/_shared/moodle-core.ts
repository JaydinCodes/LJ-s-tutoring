// Shared read-only Moodle 5.3 LTS boundary core.
//
// Reused by BOTH:
// - Production `supabase/functions/moodle-courses/handler.ts`
// - Local Docker integration sandbox `tests/integration/moodle/supabase/functions/moodle-courses/courses.mts`
//
// Contains zero privileged DB or token-issuance logic; callers supply adapter
// hooks for caller verification and scoped link loading.

import { canonicalizeMoodlePlainText } from './moodle-html.ts';

export const SITE_INFO = 'core_webservice_get_site_info';
export const ENROLMENTS = 'core_enrol_get_users_courses';
export const CONTENTS = 'core_course_get_contents';
export const GRADE_ITEMS = 'gradereport_user_get_grade_items';

export const UUID_PATTERN = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export const TOKEN_PATTERN = /^[A-Za-z0-9]{16,128}$/;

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
  | { status: 'not_linked'; courses: CourseSummary[] }
  | { status: 'not_linked'; notes: Note[] }
  | { status: 'not_linked'; levelGuides: LevelGuide[] }
  | { status: 'not_linked'; gradebook: GradebookEntry[] }
  | { status: Failure };

export type CallerScope = { student: string; org: string; classes: string[] };
export type ScopedLearner = { org: string; student: string; userId: number; token: string };
export type ScopedClassLink = {
  org: string;
  classId: string;
  courseId: number;
  readings: Reading[];
  levelGuides: LevelGuideMapping[];
  gradeItems: GradeItemMapping[];
};

export type ScopedLinksResult =
  | { state: 'not_linked' }
  | { state: 'linked'; learner: ScopedLearner; classes: ScopedClassLink[] };

export type Transport = (url: string, options: RequestInit) => Promise<Response>;

export const STATUS_CODES: Record<CourseResponse['status'], number> = {
  ready: 200,
  not_linked: 200,
  invalid_request: 400,
  unauthenticated: 401,
  unavailable: 403,
  retry_later: 503,
};

export const validId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

export const validUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_PATTERN.test(value);

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export class Denied extends Error {
  readonly reason: Failure;
  constructor(reason: Failure) {
    super(reason);
    this.reason = reason;
  }
}

export function check(condition: unknown, reason: Failure = 'retry_later'): asserts condition {
  if (!condition) throw new Denied(reason);
}

export async function readBoundedJson(response: Response, maxBytes: number): Promise<unknown> {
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

export function validateReadings(raw: unknown): Reading[] {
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

export function validateLevelGuides(raw: unknown): LevelGuideMapping[] {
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

export function validateGradeItems(raw: unknown): GradeItemMapping[] {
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

export function projectNotes(raw: unknown, readings: Reading[]): Note[] {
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
      const canon = canonicalizeMoodlePlainText(item.description, 500);
      check(canon.ok && canon.text === mapping.text);
      notes.push({ subtopic: mapping.subtopic, text: mapping.text });
    }
  }
  return notes;
}

export function projectLevelGuides(raw: unknown, mappings: LevelGuideMapping[]): LevelGuide[] {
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
      const canon = canonicalizeMoodlePlainText(item.description, 500);
      check(canon.ok && canon.text === mapping.prompt);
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

export function projectGradebook(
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
      const canon = canonicalizeMoodlePlainText(item.feedback, 500);
      check(canon.ok && canon.text === mapping.reviewedFeedback);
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

export function moodleReader(fetchLocal: Transport, moodleBaseUrl: string, learner: ScopedLearner) {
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

export async function readCourses(
  read: ReturnType<typeof moodleReader>,
  moodleBaseUrl: string,
  learner: ScopedLearner,
  links: ScopedClassLink[],
  releasePattern: RegExp,
): Promise<CourseSummary[]> {
  const site = await read(SITE_INFO);
  check(isRecord(site) && !site.exception);
  const siteUrl = typeof site.siteurl === 'string' ? site.siteurl.replace(/\/+$/, '') : '';
  check(siteUrl === moodleBaseUrl && site.userid === learner.userId, 'unavailable');
  check(
    typeof site.release === 'string'
      && releasePattern.test(site.release)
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

export type MoodleCourseAdapter = {
  verifyCaller: (fetchLocal: Transport, authorization: string) => Promise<CallerScope>;
  resolveMoodleBaseUrl: () => string | null;
  loadScopedLinks: (fetchLocal: Transport, callerScope: CallerScope) => Promise<ScopedLinksResult>;
  releasePattern?: RegExp;
  timeoutMs?: number;
};

function emptyResponse(
  status: 'ready' | 'not_linked',
  wantsGradebook: boolean,
  wantsLevelGuides: boolean,
  wantsNotes: boolean,
): CourseResponse {
  if (status === 'not_linked') {
    if (wantsGradebook) return { status: 'not_linked', gradebook: [] };
    if (wantsLevelGuides) return { status: 'not_linked', levelGuides: [] };
    if (wantsNotes) return { status: 'not_linked', notes: [] };
    return { status: 'not_linked', courses: [] };
  }
  if (wantsGradebook) return { status: 'ready', gradebook: [] };
  if (wantsLevelGuides) return { status: 'ready', levelGuides: [] };
  if (wantsNotes) return { status: 'ready', notes: [] };
  return { status: 'ready', courses: [] };
}

export async function resolveMoodleCourseRequest(
  request: Request,
  adapter: MoodleCourseAdapter,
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

  const signal = AbortSignal.timeout(adapter.timeoutMs ?? 8000);
  const fetchLocal: Transport = (url, options) => send(url, { ...options, redirect: 'error', signal });

  const before = await adapter.verifyCaller(fetchLocal, authorization);

  const moodleBaseUrl = adapter.resolveMoodleBaseUrl();
  check(moodleBaseUrl, 'retry_later');

  const scoped = await adapter.loadScopedLinks(fetchLocal, before);
  if (scoped.state === 'not_linked') {
    return emptyResponse('not_linked', wantsGradebook, wantsLevelGuides, wantsNotes);
  }

  const { learner, classes: allowed } = scoped;
  if (!allowed.length) {
    return emptyResponse('ready', wantsGradebook, wantsLevelGuides, wantsNotes);
  }

  const read = moodleReader(fetchLocal, moodleBaseUrl, learner);
  const courses = await readCourses(
    read,
    moodleBaseUrl,
    learner,
    allowed,
    adapter.releasePattern ?? /^5\.3\.\d+\b/,
  );

  if (wantsGradebook) {
    const gradeSources = allowed.filter(
      (link) => link.gradeItems.length && courses.some((c) => c.classId === link.classId),
    );
    const entries: GradebookEntry[] = [];
    for (const source of gradeSources) {
      const raw = await read(GRADE_ITEMS, source.courseId);
      entries.push(...projectGradebook(raw, source.classId, source.gradeItems, learner.userId));
    }
    const after = await adapter.verifyCaller(fetchLocal, authorization);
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
    const after = await adapter.verifyCaller(fetchLocal, authorization);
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
  const after = await adapter.verifyCaller(fetchLocal, authorization);
  check(after.student === before.student && after.org === before.org, 'unavailable');
  if (wantsNotes) {
    return { status: 'ready', notes: source && after.classes.includes(source.classId) ? notes : [] };
  }
  return { status: 'ready', courses: courses.filter((course) => after.classes.includes(course.classId)) };
}
