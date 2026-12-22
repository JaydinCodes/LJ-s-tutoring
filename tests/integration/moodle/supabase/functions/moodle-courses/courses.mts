// This pilot only runs on the private Compose network. Origins are never supplied by a caller.
const moodle = 'http://moodle';
const siteInfo = 'core_webservice_get_site_info';
const enrolments = 'core_enrol_get_users_courses';
const contents = 'core_course_get_contents';
const gradeItemsFn = 'gradereport_user_get_grade_items';
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const validId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const validUuid = (value: unknown): value is string => typeof value === 'string' && uuid.test(value);
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

type CourseSummary = { classId: string; title: string };
type Failure = 'invalid_request' | 'unauthenticated' | 'unavailable' | 'retry_later';
type Note = { subtopic: string; text: string };
type Reading = Note & { section: number; module: number };
type LevelGuide = { topicCode: string; subtopic: string; level: 1 | 2 | 3 | 4; prompt: string };
type LevelGuideMapping = LevelGuide & { section: number; module: number };
type GradebookEntry = {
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
type GradeItemMapping = {
  itemId: number;
  title: string;
  marksReleased: boolean;
  feedbackReleased: boolean;
  reviewedFeedback: string;
};
type CourseResponse =
  | { status: 'ready'; courses: CourseSummary[] }
  | { status: 'ready'; notes: Note[] }
  | { status: 'ready'; levelGuides: LevelGuide[] }
  | { status: 'ready'; gradebook: GradebookEntry[] }
  | { status: Failure };
type Caller = { student: string; org: string; classes: string[] };
type Learner = { org: string; student: string; userId: number; token: string };
type Link = {
  org: string;
  classId: string;
  courseId: number;
  readings: Reading[];
  levelGuides: LevelGuideMapping[];
  gradeItems: GradeItemMapping[];
};
type Links = { learners: Learner[]; classes: Link[] };
type Transport = (url: string, options: RequestInit) => Promise<Response>;
const statuses = { ready: 200, invalid_request: 400, unauthenticated: 401, unavailable: 403, retry_later: 503 };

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

function validateReadings(raw: unknown): Reading[] {
  if (raw === undefined) return [];
  check(Array.isArray(raw) && raw.length <= 100);
  const mappings: Reading[] = [];
  for (const item of raw) {
    check(record(item) && validId(item.section) && validId(item.module)
      && typeof item.subtopic === 'string' && /^[a-z][a-z0-9-]{1,59}$/.test(item.subtopic)
      && typeof item.text === 'string' && item.text.trim() && item.text.length <= 500
      && !/[<>\p{Cc}]/u.test(item.text));
    check(!mappings.some(m => m.module === item.module || m.subtopic === item.subtopic));
    mappings.push({ module: item.module, section: item.section, subtopic: item.subtopic, text: item.text });
  }
  return mappings;
}

function validateLevelGuides(raw: unknown): LevelGuideMapping[] {
  if (raw === undefined) return [];
  check(Array.isArray(raw) && raw.length <= 100);
  const mappings: LevelGuideMapping[] = [];
  for (const item of raw) {
    check(record(item) && validId(item.section) && validId(item.module)
      && typeof item.topicCode === 'string' && /^[A-Z0-9-]{2,48}$/.test(item.topicCode)
      && typeof item.subtopic === 'string' && /^[a-z][a-z0-9-]{1,59}$/.test(item.subtopic)
      && (item.level === 1 || item.level === 2 || item.level === 3 || item.level === 4)
      && typeof item.prompt === 'string' && item.prompt.trim() && item.prompt.length <= 500
      && !/[<>\p{Cc}]/u.test(item.prompt));
    check(!mappings.some(m => m.module === item.module
      || (m.topicCode === item.topicCode && m.subtopic === item.subtopic && m.level === item.level)));
    mappings.push({
      module: item.module, section: item.section, topicCode: item.topicCode,
      subtopic: item.subtopic, level: item.level, prompt: item.prompt,
    });
  }
  return mappings;
}

function validateGradeItems(raw: unknown): GradeItemMapping[] {
  if (raw === undefined) return [];
  check(Array.isArray(raw) && raw.length <= 100);
  const mappings: GradeItemMapping[] = [];
  for (const item of raw) {
    check(record(item) && validId(item.itemId)
      && typeof item.title === 'string' && item.title.trim() && item.title.length <= 200
      && !/[<>\p{Cc}]/u.test(item.title)
      && typeof item.marksReleased === 'boolean'
      && typeof item.feedbackReleased === 'boolean'
      && typeof item.reviewedFeedback === 'string' && item.reviewedFeedback.length <= 500
      && !/[<>\p{Cc}]/u.test(item.reviewedFeedback));
    check(!mappings.some(m => m.itemId === item.itemId));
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

function validateLinks(raw: unknown): Links {
  check(record(raw) && raw.site === moodle && Array.isArray(raw.learners) && Array.isArray(raw.classes));
  const learners: Learner[] = [];
  const classes: Link[] = [];
  for (const row of raw.learners) {
    check(record(row) && validUuid(row.student) && validUuid(row.org) && validId(row.userId)
      && typeof row.token === 'string' && /^[a-zA-Z0-9]{32}$/.test(row.token), 'unavailable');
    check(!learners.some(l => l.student === row.student || l.userId === row.userId || l.token === row.token), 'unavailable');
    learners.push({ student: row.student, org: row.org, userId: row.userId, token: row.token });
  }
  for (const row of raw.classes) {
    check(record(row) && validUuid(row.org) && validUuid(row.classId) && validId(row.courseId), 'unavailable');
    check(!classes.some(l => l.classId === row.classId || l.courseId === row.courseId), 'unavailable');
    classes.push({
      org: row.org, classId: row.classId, courseId: row.courseId,
      readings: validateReadings(row.readings),
      levelGuides: validateLevelGuides(row.levelGuides),
      gradeItems: validateGradeItems(row.gradeItems),
    });
  }
  return { learners, classes };
}

async function json(response: Response, maxBytes: number): Promise<unknown> {
  const reader = response.body?.getReader();
  check(reader);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      maxBytes -= chunk.value.byteLength;
      check(maxBytes >= 0);
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    await reader.cancel();
  }
}

async function caller(fetchLocal: Transport, authorization: string): Promise<Caller> {
  const headers = { authorization };
  const identity = await fetchLocal('http://auth:9999/user', { headers });
  check(identity.status !== 401 && identity.status !== 403, 'unauthenticated');
  check(identity.ok);
  const user = await json(identity, 32_768);
  check(record(user) && validUuid(user.id) && user.role === 'authenticated' && record(user.app_metadata)
    && (user.app_metadata.require_password_change ?? false) === false, 'unavailable');

  // PostgREST receives the same learner JWT. RLS and active-account helpers are authoritative.
  const rpc = async (name: string) => {
    const response = await fetchLocal('http://rest:3000/rpc/' + name, {
      headers: { ...headers, 'content-type': 'application/json' }, method: 'POST', body: '{}',
    });
    check(response.ok);
    return response.status === 204 ? null : json(response, 256);
  };
  const [role, student, org] = await Promise.all([
    rpc('current_profile_role'), rpc('current_active_student_id'), rpc('current_student_org_id'),
  ]);
  check(role === 'student' && validUuid(student) && validUuid(org), 'unavailable');
  const query = new URLSearchParams({
    select: 'class_id,classes!inner(organization_id,status)', student_id: 'eq.' + student,
    status: 'eq.active', 'classes.status': 'eq.active', 'classes.organization_id': 'eq.' + org,
    order: 'class_id', limit: '101',
  });
  const response = await fetchLocal('http://rest:3000/class_enrollments?' + query, { headers });
  check(response.ok);
  const rows = await json(response, 65_536);
  check(Array.isArray(rows) && rows.length <= 100);
  const classes = rows.map(row => {
    check(record(row) && validUuid(row.class_id) && record(row.classes)
      && row.classes.organization_id === org && row.classes.status === 'active', 'unavailable');
    return row.class_id;
  });
  return { student, org, classes };
}

function projectNotes(raw: unknown, readings: Reading[]): Note[] {
  check(Array.isArray(raw));
  const notes: Note[] = [];
  const seen = new Set<number>();
  for (const section of raw) {
    check(record(section) && validId(section.id));
    if (section.visible !== 1 || section.uservisible !== true) continue;
    check(Array.isArray(section.modules));
    for (const item of section.modules) {
      check(record(item) && validId(item.id) && !seen.has(item.id));
      seen.add(item.id);
      if (item.modname !== 'label' || item.visible !== 1 || item.uservisible !== true
        || item.visibleoncoursepage !== 1 || item.availabilityinfo) continue;
      const mapping = readings.find(m => m.section === section.id && m.module === item.id);
      if (!mapping) continue;
      // Only the reviewed plain text may leave this sandbox. Never pass through Moodle HTML.
      check(item.description === mapping.text || item.description === '<div class="no-overflow">' + mapping.text + '</div>');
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
    check(record(section) && validId(section.id));
    if (section.visible !== 1 || section.uservisible !== true) continue;
    check(Array.isArray(section.modules));
    for (const item of section.modules) {
      check(record(item) && validId(item.id) && !seen.has(item.id));
      seen.add(item.id);
      if (item.modname !== 'label' || item.visible !== 1 || item.uservisible !== true
        || item.visibleoncoursepage !== 1 || item.availabilityinfo) continue;
      const mapping = mappings.find(m => m.section === section.id && m.module === item.id);
      if (!mapping) continue;
      check(item.description === mapping.prompt || item.description === '<div class="no-overflow">' + mapping.prompt + '</div>');
      guides.push({
        topicCode: mapping.topicCode, subtopic: mapping.subtopic,
        level: mapping.level, prompt: mapping.prompt,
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
  check(record(raw) && !raw.exception && Array.isArray(raw.usergrades));
  check(raw.usergrades.length <= 1);
  if (raw.usergrades.length === 0) return [];
  const userRow = raw.usergrades[0];
  check(record(userRow) && userRow.userid === expectedUserId && Array.isArray(userRow.gradeitems));

  const seen = new Set<number>();
  const entries: GradebookEntry[] = [];
  for (const item of userRow.gradeitems) {
    check(record(item) && validId(item.id) && !seen.has(item.id));
    seen.add(item.id);
    if (item.gradehiddenbydate === true || item.hidden === 1 || item.hidden === true) continue;
    const mapping = mappings.find(m => m.itemId === item.id);
    if (!mapping) continue;
    // Separate portal release gates: omit items where neither mark nor feedback is released.
    if (!mapping.marksReleased && !mapping.feedbackReleased) continue;

    let marksObtained: number | null = null;
    let marksAvailable: number | null = null;
    let percentage: number | null = null;
    if (mapping.marksReleased) {
      if (item.graderaw !== null && item.graderaw !== undefined) {
        check(typeof item.graderaw === 'number' && Number.isFinite(item.graderaw) && item.graderaw >= 0);
        check(typeof item.grademax === 'number' && Number.isFinite(item.grademax) && item.grademax > 0);
        check(item.graderaw <= item.grademax);
        marksObtained = item.graderaw;
        marksAvailable = item.grademax;
        percentage = Math.round((item.graderaw / item.grademax) * 1000) / 10;
      }
    }

    let feedback: string | null = null;
    if (mapping.feedbackReleased && mapping.reviewedFeedback.trim()) {
      const rawFeedback = typeof item.feedback === 'string' ? item.feedback.trim() : '';
      const plain = rawFeedback.replace(/^<div class="no-overflow">([\s\S]*)<\/div>$/, '$1').trim();
      // Never pass through unreviewed Moodle HTML or tampered feedback.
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

function moodleReader(fetchLocal: Transport, learner: Learner) {
  return async (name: typeof siteInfo | typeof enrolments | typeof contents | typeof gradeItemsFn, courseId?: number) => {
    const body = new URLSearchParams({
      wstoken: learner.token, wsfunction: name, moodlewsrestformat: 'json',
    });
    if (name === enrolments) {
      body.set('userid', String(learner.userId));
      body.set('returnusercount', '0');
    }
    if (name === contents) {
      check(validId(courseId));
      body.set('courseid', String(courseId));
      body.set('options[0][name]', 'excludecontents');
      body.set('options[0][value]', '1');
    }
    if (name === gradeItemsFn) {
      check(validId(courseId));
      body.set('courseid', String(courseId));
      body.set('userid', String(learner.userId));
    }
    const response = await fetchLocal(moodle + '/webservice/rest/server.php', { method: 'POST', body });
    check(response.ok);
    return json(response, 524_288);
  };
}

async function readCourses(read: ReturnType<typeof moodleReader>, learner: Learner, links: Link[]) {
  const site = await read(siteInfo);
  check(record(site) && !site.exception);
  check(site.siteurl === moodle && site.userid === learner.userId, 'unavailable');
  check(typeof site.release === 'string' && /^5\.3\.2\b/.test(site.release)
    && site.downloadfiles === 0 && site.uploadfiles === 0 && Array.isArray(site.functions));
  const names = site.functions.map(entry => record(entry) && entry.name);
  const allowedBase = names.includes(siteInfo) && names.includes(enrolments) && names.includes(contents);
  check(allowedBase && (names.length === 3 || (names.length === 4 && names.includes(gradeItemsFn))));

  const rows = await read(enrolments);
  check(Array.isArray(rows));
  const seen = new Set<number>();
  const courses: CourseSummary[] = [];
  for (const row of rows) {
    check(record(row) && validId(row.id) && !seen.has(row.id) && (row.visible === 0 || row.visible === 1));
    seen.add(row.id);
    const link = links.find(item => item.courseId === row.id);
    if (!link || row.visible !== 1) continue;
    check(typeof row.fullname === 'string' && row.fullname.trim() && row.fullname.length <= 200
      && !/[<>\p{Cc}]/u.test(row.fullname));
    courses.push({ classId: link.classId, title: row.fullname.trim() });
  }
  return courses.sort((a, b) => a.title.localeCompare(b.title, 'en') || a.classId.localeCompare(b.classId));
}

async function resolve(request: Request, links: Links, send: Transport): Promise<CourseResponse> {
  check(request.method === 'POST' && !new URL(request.url).search
    && request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json', 'invalid_request');
  const authorization = request.headers.get('authorization');
  check(authorization && /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i.test(authorization), 'unauthenticated');
  const body: unknown = await json(new Response(request.body), 128).catch(() => null);
  check(record(body), 'invalid_request');
  const keys = Object.keys(body);
  const wantsNotes = body.outline === 'grade9-maths-2026' && keys.length === 1;
  const wantsLevelGuides = body.outline === 'grade9-maths-2026' && body.view === 'question-levels' && keys.length === 2;
  const wantsGradebook = body.view === 'gradebook' && keys.length === 1;
  check(keys.length === 0 || wantsNotes || wantsLevelGuides || wantsGradebook, 'invalid_request');

  const signal = AbortSignal.timeout(8000);
  const fetchLocal: Transport = (url, options) => send(url, { ...options, redirect: 'error', signal });
  const before = await caller(fetchLocal, authorization);
  const learner = links.learners.find(l => l.org === before.org && l.student === before.student);
  check(learner, 'unavailable');
  const allowed = before.classes.map(id => {
    const link = links.classes.find(c => c.classId === id && c.org === before.org);
    check(link, 'unavailable');
    return link;
  });
  if (!allowed.length) {
    if (wantsGradebook) return { status: 'ready', gradebook: [] };
    if (wantsLevelGuides) return { status: 'ready', levelGuides: [] };
    return wantsNotes ? { status: 'ready', notes: [] } : { status: 'ready', courses: [] };
  }
  const read = moodleReader(fetchLocal, learner);
  const courses = await readCourses(read, learner, allowed);
  if (wantsGradebook) {
    const gradeSources = allowed.filter(link => link.gradeItems.length && courses.some(c => c.classId === link.classId));
    const entries: GradebookEntry[] = [];
    for (const source of gradeSources) {
      const raw = await read(gradeItemsFn, source.courseId);
      entries.push(...projectGradebook(raw, source.classId, source.gradeItems, learner.userId));
    }
    const after = await caller(fetchLocal, authorization);
    check(after.student === before.student && after.org === before.org, 'unavailable');
    return {
      status: 'ready',
      gradebook: entries.filter(entry => after.classes.includes(entry.classId)),
    };
  }
  if (wantsLevelGuides) {
    const sources = allowed.filter(link => link.levelGuides.length && courses.some(c => c.classId === link.classId));
    check(sources.length <= 1, 'unavailable');
    const source = sources[0];
    const levelGuides = source ? projectLevelGuides(await read(contents, source.courseId), source.levelGuides) : [];
    const after = await caller(fetchLocal, authorization);
    check(after.student === before.student && after.org === before.org, 'unavailable');
    return { status: 'ready', levelGuides: source && after.classes.includes(source.classId) ? levelGuides : [] };
  }
  const sources = allowed.filter(link => link.readings.length && courses.some(c => c.classId === link.classId));
  // One approved source per learner for this ATP. Never combine classes or choose by title.
  if (wantsNotes) check(sources.length <= 1, 'unavailable');
  const source = sources[0];
  const notes = wantsNotes && source ? projectNotes(await read(contents, source.courseId), source.readings) : [];
  const after = await caller(fetchLocal, authorization);
  check(after.student === before.student && after.org === before.org, 'unavailable');
  if (wantsNotes) return { status: 'ready', notes: source && after.classes.includes(source.classId) ? notes : [] };
  return { status: 'ready', courses: courses.filter(course => after.classes.includes(course.classId)) };
}

export function courseHandler(configuration: unknown, send: Transport = fetch) {
  const links = validateLinks(configuration);
  return async (request: Request) => {
    let result: CourseResponse;
    try {
      result = await resolve(request, links, send);
    } catch (error) {
      result = { status: error instanceof Denied ? error.reason : 'retry_later' };
    }
    return Response.json(result, {
      status: statuses[result.status], headers: { 'cache-control': 'no-store' },
    });
  };
}
