// This pilot only runs on the private Compose network. Origins are never supplied by a caller.
const moodle = 'http://moodle';
const siteInfo = 'core_webservice_get_site_info';
const enrolments = 'core_enrol_get_users_courses';
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const validId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const validUuid = (value: unknown): value is string => typeof value === 'string' && uuid.test(value);
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

type CourseSummary = { classId: string; title: string };
type Failure = 'invalid_request' | 'unauthenticated' | 'unavailable' | 'retry_later';
type CourseListResponse = { status: 'ready'; courses: CourseSummary[] } | { status: Failure };
type Caller = { student: string; org: string; classes: string[] };
type Learner = { org: string; student: string; userId: number; token: string };
type Link = { org: string; classId: string; courseId: number };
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
    classes.push({ org: row.org, classId: row.classId, courseId: row.courseId });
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

async function readCourses(fetchLocal: Transport, learner: Learner, links: Link[]) {
  async function read(name: typeof siteInfo | typeof enrolments) {
    const body = new URLSearchParams({
      wstoken: learner.token, wsfunction: name, moodlewsrestformat: 'json',
    });
    if (name === enrolments) {
      body.set('userid', String(learner.userId));
      body.set('returnusercount', '0');
    }
    const response = await fetchLocal(moodle + '/webservice/rest/server.php', { method: 'POST', body });
    check(response.ok);
    return json(response, 524_288);
  }

  const site = await read(siteInfo);
  check(record(site) && !site.exception);
  check(site.siteurl === moodle && site.userid === learner.userId, 'unavailable');
  check(typeof site.release === 'string' && /^5\.3\.2\b/.test(site.release)
    && site.downloadfiles === 0 && site.uploadfiles === 0 && Array.isArray(site.functions));
  const names = site.functions.map(entry => record(entry) && entry.name);
  check(names.length === 2 && names.includes(siteInfo) && names.includes(enrolments));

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

async function resolve(request: Request, links: Links, send: Transport): Promise<CourseListResponse> {
  check(request.method === 'POST' && !new URL(request.url).search
    && request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json', 'invalid_request');
  const authorization = request.headers.get('authorization');
  check(authorization && /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i.test(authorization), 'unauthenticated');
  const body: unknown = await json(new Response(request.body), 128).catch(() => null);
  check(record(body) && Object.keys(body).length === 0, 'invalid_request');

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
  if (!allowed.length) return { status: 'ready', courses: [] };
  const courses = await readCourses(fetchLocal, learner, allowed);
  const after = await caller(fetchLocal, authorization);
  check(after.student === before.student && after.org === before.org, 'unavailable');
  return { status: 'ready', courses: courses.filter(course => after.classes.includes(course.classId)) };
}

export function courseHandler(configuration: unknown, send: Transport = fetch) {
  const links = validateLinks(configuration);
  return async (request: Request) => {
    let result: CourseListResponse;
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
