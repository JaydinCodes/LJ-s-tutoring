const { execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { buildPracticeQuestions } = require('./grade9-term1-learning-content.cjs');

const supabaseCli = require.resolve('supabase/dist/supabase.js');
const playwrightCli = require.resolve('@playwright/test/cli');
const fixtureTitle = 'Local Supabase Algebra Check';
const fixtureClassName = 'Local Supabase Calculus Class';
const password = process.env.ODYSSEUS_LOCAL_TEST_PASSWORD || randomBytes(24).toString('hex') + 'Aa1!';
const users = {
  admin: { email: 'admin.supabase-e2e@projectodysseus.test', fullName: 'Local Supabase Admin' },
  student: { email: 'student.supabase-e2e@projectodysseus.test', fullName: 'Local Supabase Learner' },
  tutor: { email: 'tutor.supabase-e2e@projectodysseus.test', fullName: 'Local Supabase Tutor' },
  parent: { email: 'parent.supabase-e2e@projectodysseus.test', fullName: 'Local Supabase Parent' },
  ngo_partner: { email: 'ngo.supabase-e2e@projectodysseus.test', fullName: 'Local Supabase NGO Partner' },
  ngo_learner: { email: 'ngo-learner.supabase-e2e@projectodysseus.test', fullName: 'Local NGO Learner' },
  grade9_new: { email: 'grade9-new.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 New Learner' },
  grade9_weak: { email: 'grade9-weak.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 Guided Learner' },
  grade9_bridge: { email: 'grade9-bridge.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 Bridge Learner' },
  grade9_strong: { email: 'grade9-strong.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 Strong Learner' },
  grade9_endline: { email: 'grade9-endline.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 Endline Learner' },
  grade9_failed: { email: 'grade9-failed.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 Reassessment Learner' },
  grade9_persistence: { email: 'grade9-persistence.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 Resume Learner' },
  grade9_security: { email: 'grade9-security.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 Security Learner A' },
  grade9_peer: { email: 'grade9-peer.supabase-e2e@projectodysseus.test', fullName: 'Grade 9 Security Learner B' },
};
let failureStage = 'fixture-setup-failed';
let fixtureEvidence;

function failureCategory(error, fallback = failureStage) {
  const message = error instanceof Error ? `${error.message}\n${error.stack}` : String(error);
  if (/screenshot|page\.screenshot|artifact|capture\s*\(|ENOENT.*(?:png|webm|zip)/i.test(message)) return 'artifact-collection-failed';
  if (/webServer|server.*(?:start|exit)|EADDRINUSE|ERR_CONNECTION_REFUSED/i.test(message)) return 'application-start-failed';
  if (/authenticate|authentication|signIn|\/auth\/v1\//i.test(message)) return 'authentication-failed';
  if (/\/rest\/v1\/|\brpc\b|Postgrest|database|publication.valid/i.test(message)) return 'database-rpc-failed';
  return fallback;
}

function reportSpecs(suites = []) {
  return suites.flatMap((suite) => [...(suite.specs ?? []), ...reportSpecs(suite.suites)]);
}

function journeyResults(report) {
  const specs = reportSpecs(report?.suites).filter((spec) => spec.file?.endsWith('grade9-term1-real-journey.spec.ts'));
  return 'ABCDEFGH'.split('').map((scenario) => {
    const spec = specs.find((candidate) => candidate.title.startsWith(`${scenario} `));
    const result = spec?.tests?.[0]?.results?.at(-1);
    const errors = (result?.errors ?? []).map((error) => error.message ?? error.value ?? '').join('\n');
    const status = !result ? 'not-run' : result.status === 'passed' ? 'passed' : result.status === 'skipped' ? 'skipped' : 'failed';
    return { scenario, title: spec?.title ?? null, status,
      category: status === 'failed' ? failureCategory(errors, 'browser-scenario-assertion-failed') : null,
      errors, artifacts: result?.attachments ?? [] };
  });
}

function localStatus() {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      API_URL: process.env.SUPABASE_URL,
      DB_URL: process.env.SUPABASE_DB_URL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
      ANON_KEY: process.env.SUPABASE_ANON_KEY,
      SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    };
  }
  const raw = execFileSync(process.execPath, [supabaseCli, 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return JSON.parse(raw);
}

function assertLoopback(name, value) {
  const parsed = new URL(value);
  if (!['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname)) {
    throw new Error(`${name} must target local Supabase; received ${parsed.origin}`);
  }
}

function makeRequester(status) {
  return makeTokenRequester(status, status.SERVICE_ROLE_KEY, status.SERVICE_ROLE_KEY);
}

function makeTokenRequester(status, token, apiKey = status.ANON_KEY) {
  return async function request(path, { body, method = 'GET', prefer } = {}) {
    const headers = {
      apikey: apiKey,
      Authorization: `Bearer ${token}`,
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (prefer) {
      headers.Prefer = prefer;
    }
    const response = await fetch(`${status.API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const detail = data?.message || data?.msg || data?.error_description || text || response.statusText;
      throw new Error(`${method} ${path} failed (${response.status}): ${detail}`);
    }
    return data;
  };
}

async function signInForAccessToken(status, email) {
  const response = await fetch(`${status.API_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: status.ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error(`Could not authenticate disposable fixture user ${email}.`);
  return data.access_token;
}

async function assertEdgeRuntimeAvailable(status) {
  const response = await fetch(`${status.API_URL}/functions/v1/evaluate-learning-attempt`, {
    method: 'OPTIONS',
  });
  if (response.status >= 500) {
    throw new Error(
      'The local Supabase Edge Functions runtime is unavailable. Run `npx supabase functions serve` in a separate terminal, then retry `npm run test:e2e:supabase`.',
    );
  }
}

function inFilter(ids) {
  return `in.(${ids.map((id) => encodeURIComponent(id)).join(',')})`;
}

// PostgREST receives GET filters in the request URI.  A Grade 9 formal form
// contains 258 distinct question-version UUIDs, which exceeds the URI limit
// when they are placed in one `id=in.(...)` filter.  Keep the read scoped to
// the fixture while fetching it in small, deterministic batches.
async function selectQuestionVersionsInBatches(request, ids) {
  const versions = [];
  const batchSize = 75;
  for (let offset = 0; offset < ids.length; offset += batchSize) {
    const batch = ids.slice(offset, offset + batchSize);
    const rows = await request(`/rest/v1/question_versions?select=id,version_number,review_status,question_items(item_code)&id=${inFilter(batch)}`);
    versions.push(...rows);
  }
  return versions;
}

async function selectIds(request, table, filter) {
  const rows = await request(`/rest/v1/${table}?select=id&${filter}`);
  return rows.map((row) => row.id);
}

async function deleteByIds(request, table, column, ids) {
  if (ids.length) {
    await request(`/rest/v1/${table}?${column}=${inFilter(ids)}`, { method: 'DELETE' });
  }
}

async function removePreviousFixtures(request) {
  const fixtureEmails = new Set(Object.entries(users).filter(([role]) => role !== 'admin').map(([, user]) => user.email));
  const profileEmailFilter = [...fixtureEmails].map((email) => encodeURIComponent(email)).join(',');
  const profileIds = await selectIds(request, 'profiles', `email=${inFilter([...fixtureEmails])}`);
  const studentIds = await selectIds(request, 'students', `profile_id=${inFilter(profileIds.length ? profileIds : ['00000000-0000-0000-0000-000000000000'])}`);
  const tutorIds = await selectIds(request, 'tutors', `profile_id=${inFilter(profileIds.length ? profileIds : ['00000000-0000-0000-0000-000000000000'])}`);
  const guardianIds = [...new Set([
    ...await selectIds(request, 'guardians', `profile_id=${inFilter(profileIds.length ? profileIds : ['00000000-0000-0000-0000-000000000000'])}`),
    ...await selectIds(request, 'guardians', `email=eq.${encodeURIComponent(users.parent.email)}`),
  ])];
  // The role journey can update the fixture assignment's title. Treat every
  // assignment owned by a known fixture profile as part of the disposable
  // fixture graph as well, so a completed run can be safely run again.
  const assignmentIds = [...new Set([
    ...await selectIds(request, 'assignments', `title=eq.${encodeURIComponent(fixtureTitle)}`),
    ...await selectIds(request, 'assignments', `created_by=${inFilter(profileIds.length ? profileIds : ['00000000-0000-0000-0000-000000000000'])}`),
  ])];
  const classIds = await selectIds(request, 'classes', `name=eq.${encodeURIComponent(fixtureClassName)}`);

  if (studentIds.length) {
    const sessionIds = await selectIds(request, 'learning_assessment_sessions', `student_id=${inFilter(studentIds)}`);
    const evaluationIds = await selectIds(request, 'topic_mastery_evaluations', `student_id=${inFilter(studentIds)}`);
    await deleteByIds(request, 'topic_mastery_evaluation_evidence', 'topic_mastery_evaluation_id', evaluationIds);
    await deleteByIds(request, 'topic_mastery_evaluation_skill_evidence', 'topic_mastery_evaluation_id', evaluationIds);
    await deleteByIds(request, 'topic_mastery_evaluations', 'id', evaluationIds);
    await deleteByIds(request, 'learning_assessment_session_question_results', 'learning_assessment_session_id', sessionIds);
    await deleteByIds(request, 'learning_assessment_session_extensions', 'learning_assessment_session_id', sessionIds);
    await deleteByIds(request, 'learning_assessment_reassessment_authorizations', 'student_id', studentIds);
    await deleteByIds(request, 'learning_assessment_sessions', 'id', sessionIds);
    await deleteByIds(request, 'qualifying_assignment_mastery_evidence', 'student_id', studentIds);
    const masteryIds = await selectIds(request, 'skill_mastery_evaluations', `student_id=${inFilter(studentIds)}`);
    const recommendationIds = await selectIds(request, 'grade9_learning_recommendations', `student_id=${inFilter(studentIds)}`);
    await deleteByIds(request, 'skill_mastery_evaluation_evidence', 'mastery_evaluation_id', masteryIds);
    await deleteByIds(request, 'intervention_outcomes', 'mastery_evaluation_id', masteryIds);
    await deleteByIds(request, 'learning_recommendation_reasons', 'recommendation_id', recommendationIds);
    await deleteByIds(request, 'grade9_learning_recommendations', 'id', recommendationIds);
    await deleteByIds(request, 'learning_retention_checks', 'student_id', studentIds);
    await deleteByIds(request, 'skill_mastery_evaluations', 'id', masteryIds);
    const attemptIds = await selectIds(request, 'learning_attempts', `student_id=${inFilter(studentIds)}`);
    for (const table of ['learning_attempt_skill_evidence', 'learner_misconception_evidence', 'learning_attempt_reviews']) {
      await deleteByIds(request, table, 'learning_attempt_id', attemptIds);
    }
  }

  // Delete the fixture graph from leaves to owners. Several foreign keys use
  // SET NULL, so deleting a profile first leaves uniquely constrained orphan
  // records (such as guardians) that break a later E2E run.
  const fixtureSessions = [
    ...(studentIds.length ? await request(`/rest/v1/sessions?select=id&student_id=in.(${studentIds.join(',')})`) : []),
    ...(tutorIds.length ? await request(`/rest/v1/sessions?select=id&tutor_id=in.(${tutorIds.join(',')})`) : []),
  ];
  const sessionIds = [...new Set(fixtureSessions.map((row) => row.id).filter(Boolean))];
  if (sessionIds.length) {
    await Promise.all([
      deleteByIds(request, 'session_history', 'session_id', sessionIds),
      deleteByIds(request, 'session_participants', 'session_id', sessionIds),
    ]);
    await deleteByIds(request, 'sessions', 'id', sessionIds);
  }
  await deleteByIds(request, 'tutoring_session_series', 'tutor_id', tutorIds);
  await Promise.all([
    deleteByIds(request, 'assignment_submissions', 'assignment_id', assignmentIds),
    deleteByIds(request, 'assignment_submissions', 'student_id', studentIds),
    deleteByIds(request, 'class_enrollments', 'class_id', classIds),
    deleteByIds(request, 'class_enrollments', 'student_id', studentIds),
    deleteByIds(request, 'student_guardians', 'student_id', studentIds),
    deleteByIds(request, 'student_guardians', 'guardian_id', guardianIds),
    deleteByIds(request, 'tutor_student_allocations', 'student_id', studentIds),
    deleteByIds(request, 'tutor_student_allocations', 'tutor_id', tutorIds),
  ]);
  await Promise.all([
    deleteByIds(request, 'assignments', 'id', assignmentIds),
    deleteByIds(request, 'classes', 'id', classIds),
    deleteByIds(request, 'organization_members', 'profile_id', profileIds),
  ]);
  await Promise.all([
    deleteByIds(request, 'students', 'id', studentIds),
    deleteByIds(request, 'tutors', 'id', tutorIds),
    deleteByIds(request, 'guardians', 'id', guardianIds),
  ]);
  await request(`/rest/v1/ngo_partners?contact_email=eq.${encodeURIComponent(users.ngo_partner.email)}`, { method: 'DELETE' });
  await request(`/rest/v1/profiles?email=in.(${profileEmailFilter})`, { method: 'DELETE' });

  for (let page = 1; ; page += 1) {
    const data = await request(`/auth/v1/admin/users?page=${page}&per_page=100`);
    const listedUsers = data?.users || [];
    for (const user of listedUsers) {
      if (user.email && fixtureEmails.has(user.email)) {
        await request(`/auth/v1/admin/users/${user.id}`, { method: 'DELETE' });
      }
    }
    if (listedUsers.length < 100) {
      break;
    }
  }
}

async function createAuthAndProfiles(request) {
  const profiles = {};
  for (const [role, fixture] of Object.entries(users)) {
    if (role === 'admin') {
      const [existing] = await request(`/rest/v1/profiles?select=*&email=eq.${encodeURIComponent(fixture.email)}`);
      if (existing) {
        profiles[role] = existing;
        continue;
      }
    }
    const profileRole = role === 'ngo_learner' || role.startsWith('grade9_') ? 'student' : role;
    const authUser = await request('/auth/v1/admin/users', {
      method: 'POST',
      body: {
        email: fixture.email,
        password,
        email_confirm: true,
        app_metadata: { onboarding_role: profileRole },
        user_metadata: { full_name: fixture.fullName },
      },
    });
    const [profile] = await request('/rest/v1/profiles?select=*', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        auth_user_id: authUser.id,
        full_name: fixture.fullName,
        email: fixture.email,
        role: profileRole,
      },
    });
    profiles[role] = profile;
  }
  return profiles;
}

async function seedAcademicJourney(request, profiles) {
  const [directOrganization] = await request('/rest/v1/organizations?select=id&type=eq.direct&limit=1');
  if (!directOrganization?.id) {
    throw new Error('The committed migration chain did not seed the direct organization.');
  }

  const [student] = await request('/rest/v1/students?select=*', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      profile_id: profiles.student.id,
      grade: 'Grade 12',
      school: 'Local Supabase School',
      status: 'active',
      organization_id: directOrganization.id,
    },
  });

  const [guardian] = await request('/rest/v1/guardians?select=*', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      profile_id: profiles.parent.id,
      full_name: users.parent.fullName,
      email: users.parent.email,
      status: 'active',
    },
  });
  await request('/rest/v1/student_guardians', {
    method: 'POST',
    body: {
      student_id: student.id,
      guardian_id: guardian.id,
      relationship_type: 'parent',
      is_primary: true,
      can_receive_reports: true,
      status: 'active',
    },
  });

  const [ngoPartner] = await request('/rest/v1/ngo_partners?select=*', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      name: 'Local Supabase NGO Cohort',
      contact_person: users.ngo_partner.fullName,
      contact_email: users.ngo_partner.email,
    },
  });
  await request(`/rest/v1/organizations?on_conflict=id`, {
    method: 'POST',
    prefer: 'resolution=merge-duplicates',
    body: {
      id: ngoPartner.id,
      name: ngoPartner.name,
      type: 'ngo',
      status: 'active',
    },
  });
  await request('/rest/v1/organization_members', {
    method: 'POST',
    body: {
      organization_id: ngoPartner.id,
      profile_id: profiles.ngo_partner.id,
      org_role: 'partner_viewer',
      status: 'active',
    },
  });
  await request('/rest/v1/students', {
    method: 'POST',
    body: {
      profile_id: profiles.ngo_learner.id,
      grade: 'Grade 11',
      school: 'Local NGO School',
      ngo_partner_id: ngoPartner.id,
      organization_id: ngoPartner.id,
      status: 'active',
    },
  });

  const [tutor] = await request('/rest/v1/tutors?select=*', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      profile_id: profiles.tutor.id,
      subjects: ['Mathematics'],
      grades: ['Grade 12'],
      hourly_rate: 350,
      status: 'active',
    },
  });

  await request('/rest/v1/organization_members', {
    method: 'POST',
    body: {
      organization_id: directOrganization.id,
      profile_id: profiles.tutor.id,
      org_role: 'tutor',
      status: 'active',
    },
  });

  // The production schema refuses active learner/class placement until the
  // tutor has a dated safeguarding verification. This disposable local fixture
  // models a verified record without storing a real document or person data.
  await request('/rest/v1/tutor_vetting_records', {
    method: 'POST',
    body: {
      tutor_id: tutor.id,
      status: 'approved',
      reviewed_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      evidence_reference: 'local-e2e-safeguarding-fixture',
    },
  });

  const [subject] = await request('/rest/v1/subjects?on_conflict=name%2Cgrade%2Ccurriculum&select=*', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: { name: 'Mathematics', grade: 'Grade 12', curriculum: 'CAPS' },
  });

  await request('/rest/v1/tutor_student_allocations', {
    method: 'POST',
    body: {
      tutor_id: tutor.id,
      student_id: student.id,
      subject_id: subject.id,
      status: 'active',
      focus_notes: 'Local Supabase authorization journey',
    },
  });

  const [classRecord] = await request('/rest/v1/classes?select=*', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      name: fixtureClassName,
      tutor_id: tutor.id,
      subject_id: subject.id,
      grade: 'Grade 12',
      location: 'Local test room',
      day_of_week: 'Monday',
      start_time: '15:00',
      end_time: '16:00',
      status: 'active',
    },
  });

  await request('/rest/v1/class_enrollments', {
    method: 'POST',
    body: {
      class_id: classRecord.id,
      student_id: student.id,
      status: 'active',
    },
  });

  const [assignment] = await request('/rest/v1/assignments?select=id', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      title: fixtureTitle,
      description: 'Seeded only in the disposable local Supabase test stack.',
      subject_id: subject.id,
      grade: 'Grade 12',
      due_date: '2099-12-31T12:00:00.000Z',
      created_by: profiles.tutor.id,
      organization_id: directOrganization.id,
      status: 'published',
    },
  });

  return { assignmentId: assignment.id, studentId: student.id };
}

async function reviewThroughAdmin(adminRequest, rpc, idKey, id, status, note) {
  if (status === 'approved') return;
  // The established question-version review RPC predates the learning-content
  // review RPCs and names its note parameter `p_review_notes`; the newer
  // review actions use `p_notes`.  PostgREST resolves RPC overloads by named
  // JSON keys, so sending the newer key to the established RPC is a 404, not
  // a harmless ignored field.
  const noteKey = rpc === 'review_question_version_action' ? 'p_review_notes' : 'p_notes';
  const payload = (action) => ({ [idKey]: id, p_action: action, [noteKey]: note });
  if (status === 'draft' || status === 'rejected') {
    await adminRequest(`/rest/v1/rpc/${rpc}`, { method: 'POST', body: payload('submit_for_review') });
  }
  await adminRequest(`/rest/v1/rpc/${rpc}`, { method: 'POST', body: payload('approve') });
}

function nestedItemCode(row) {
  const item = Array.isArray(row.question_items) ? row.question_items[0] : row.question_items;
  return item?.item_code || null;
}

function nestedSkillCode(row) {
  const skill = Array.isArray(row.curriculum_skills) ? row.curriculum_skills[0] : row.curriculum_skills;
  return skill?.skill_code || null;
}

async function publicationCriticalSkillEvidence(request, definition, definitionLinks) {
  if (!definition.topic_mastery_policy_id) return null;
  const versionIds = definitionLinks
    .filter((link) => link.learning_assessment_definition_id === definition.id)
    .map((link) => link.question_version_id);
  const [policy] = await request(`/rest/v1/topic_mastery_policies?select=minimum_questions_per_critical_skill&id=eq.${definition.topic_mastery_policy_id}`);
  const criticalSkills = await request(`/rest/v1/topic_mastery_policy_skills?select=skill_id,curriculum_skills(skill_code)&topic_mastery_policy_id=eq.${definition.topic_mastery_policy_id}&is_critical=eq.true`);
  const primaryLinks = versionIds.length
    ? await request(`/rest/v1/question_version_skill_links?select=question_version_id,skill_id&relationship_type=eq.primary&question_version_id=${inFilter(versionIds)}`)
    : [];
  return {
    minimumQuestionsPerCriticalSkill: policy?.minimum_questions_per_critical_skill ?? null,
    criticalSkillQuestionCounts: Object.fromEntries(criticalSkills.map((skill) => [
      nestedSkillCode(skill),
      new Set(primaryLinks.filter((link) => link.skill_id === skill.skill_id).map((link) => link.question_version_id)).size,
    ])),
  };
}

async function seedGrade9Term1Fixture(status, request, profiles) {
  const adminToken = await signInForAccessToken(status, users.admin.email);
  const adminRequest = makeTokenRequester(status, adminToken);
  const beforeReviewReadiness = await adminRequest('/rest/v1/rpc/get_grade9_term1_learning_journey_readiness', { method: 'POST', body: {} });
  const [directOrganization] = await request('/rest/v1/organizations?select=id&type=eq.direct&limit=1');
  if (!directOrganization?.id) throw new Error('The disposable fixture needs the seeded direct organization.');

  const grade9Roles = Object.keys(users).filter((role) => role.startsWith('grade9_'));
  const students = {};
  for (const role of grade9Roles) {
    const [student] = await request('/rest/v1/students?select=*', {
      method: 'POST', prefer: 'return=representation',
      body: { profile_id: profiles[role].id, grade: 'Grade 9', school: 'Disposable Grade 9 Pilot School', status: 'active', organization_id: directOrganization.id },
    });
    students[role] = student;
  }

  // A publication attempt before review must be rejected by the same RPC that
  // production administrators use. This verifies the validator is enforced,
  // not merely reported by a structural script.
  const definitions = await request('/rest/v1/learning_assessment_definitions?select=id,code,review_status,topic_mastery_policy_id,assessment_type,assessment_route');
  const grade9Definitions = definitions.filter((definition) => definition.code?.startsWith('G9-T1-'));
  const intentionallyInvalid = grade9Definitions.find((definition) => definition.review_status !== 'approved');
  let invalidPublicationRejected = false;
  if (intentionallyInvalid) {
    try {
      await adminRequest('/rest/v1/rpc/publish_learning_assessment_form', { method: 'POST', body: { p_assessment_definition_id: intentionallyInvalid.id } });
    } catch (error) {
      invalidPublicationRejected = /publication_invalid|must_be_approved|requires_approved/i.test(String(error));
      if (!invalidPublicationRejected) throw error;
    }
    if (!invalidPublicationRejected) throw new Error('An invalid formal assessment form was unexpectedly publishable.');
  }

  const instructionalCodes = new Set(buildPracticeQuestions().map((question) => question.code));
  const definitionIds = new Set(grade9Definitions.map((definition) => definition.id));
  // Do not read the unfiltered links/version tables here.  The disposable
  // stack is intentionally seeded with other assessment content, and a
  // PostgREST default range can otherwise truncate this Grade 9 fixture's
  // exact 258-question evidence set. Scope each read to the authoritative
  // fixture records before counting or approving them.
  const definitionLinks = await request(`/rest/v1/learning_assessment_definition_questions?select=learning_assessment_definition_id,question_version_id&learning_assessment_definition_id=${inFilter([...definitionIds])}`);
  const formalVersionIds = new Set(definitionLinks.filter((link) => definitionIds.has(link.learning_assessment_definition_id)).map((link) => link.question_version_id));
  if (formalVersionIds.size < 258) throw new Error(`Grade 9 fixture expected at least 258 linked formal-assessment questions, found ${formalVersionIds.size}.`);
  const formalVersions = await selectQuestionVersionsInBatches(request, [...formalVersionIds]);
  if (formalVersions.length !== formalVersionIds.size) {
    throw new Error(`Grade 9 fixture expected ${formalVersionIds.size} formal question versions, found ${formalVersions.length}.`);
  }
  const instructionalItems = await request(`/rest/v1/question_items?select=id,item_code&item_code=${inFilter([...instructionalCodes])}`);
  if (instructionalItems.length !== 76) throw new Error(`Grade 9 fixture expected 76 canonical practice question items, found ${instructionalItems.length}.`);
  const instructionalVersions = await request(`/rest/v1/question_versions?select=id,version_number,review_status,question_items(item_code)&question_item_id=${inFilter(instructionalItems.map((item) => item.id))}`);
  const instructionalV3Versions = instructionalVersions.filter((version) => version.version_number === 3 && instructionalCodes.has(nestedItemCode(version)));
  const versionsToApprove = [...formalVersions, ...instructionalV3Versions];
  const draftQuestionVersion = instructionalVersions.find((version) => version.version_number === 2 && instructionalCodes.has(nestedItemCode(version)) && version.review_status === 'draft');
  if (!draftQuestionVersion) throw new Error('A historical v2 draft question is required to verify draft learner isolation.');
  if (instructionalV3Versions.length !== 76) throw new Error(`Grade 9 fixture expected 76 explicit-feedback v3 practice questions, found ${instructionalV3Versions.length}.`);
  for (const version of versionsToApprove) {
    await reviewThroughAdmin(adminRequest, 'review_question_version_action', 'p_question_version_id', version.id, version.review_status, 'Disposable Sprint 4 release-gate fixture review.');
  }

  const requiredSkillCodes = new Set(buildPracticeQuestions().map((question) => question.skillCode));
  const lessonRows = await request('/rest/v1/learning_skill_content?select=id,review_status,curriculum_skills(skill_code)');
  const lessons = lessonRows.filter((lesson) => requiredSkillCodes.has(nestedSkillCode(lesson)));
  if (lessons.length !== 19) throw new Error(`Grade 9 fixture expected 19 Sprint 4 lessons, found ${lessons.length}.`);
  for (const lesson of lessons) {
    await reviewThroughAdmin(adminRequest, 'review_learning_skill_content_action', 'p_content_id', lesson.id, lesson.review_status, 'Disposable Sprint 4 release-gate fixture review.');
  }

  const activities = (await request('/rest/v1/learning_activity_templates?select=id,code,review_status'))
    .filter((activity) => /^A\.G[89]\.S4\./.test(activity.code));
  if (activities.length !== 19) throw new Error(`Grade 9 fixture expected 19 Sprint 4 activities, found ${activities.length}.`);
  for (const activity of activities) {
    await reviewThroughAdmin(adminRequest, 'review_learning_activity_action', 'p_activity_id', activity.id, activity.review_status, 'Disposable Sprint 4 release-gate fixture review.');
  }

  const policies = (await request('/rest/v1/topic_mastery_policies?select=id,code,review_status'))
    .filter((policy) => policy.code?.startsWith('G9-T1-'));
  if (policies.length !== 4) throw new Error(`Grade 9 fixture expected four topic policies, found ${policies.length}.`);
  for (const policy of policies) {
    await reviewThroughAdmin(adminRequest, 'review_topic_mastery_policy_action', 'p_policy_id', policy.id, policy.review_status, 'Disposable Sprint 4 release-gate fixture review.');
  }

  for (const definition of grade9Definitions) {
    await reviewThroughAdmin(adminRequest, 'review_learning_assessment_action', 'p_assessment_id', definition.id, definition.review_status, 'Disposable Sprint 4 release-gate fixture review.');
    const validation = await adminRequest('/rest/v1/rpc/get_learning_assessment_publication_validation', { method: 'POST', body: { p_assessment_definition_id: definition.id } });
    if (!validation?.valid) {
      const criticalEvidence = await publicationCriticalSkillEvidence(request, definition, definitionLinks);
      throw new Error(`${definition.code} is not publication-valid: ${JSON.stringify(validation?.errors || [])}; critical evidence: ${JSON.stringify(criticalEvidence)}`);
    }
  }

  const forms = await request('/rest/v1/learning_assessment_form_versions?select=id,learning_assessment_definition_id,review_status,retired_at');
  const adminPublicationDefinition = grade9Definitions.find((definition) => definition.code === 'G9-T1-EXPONENTS-MASTERY-ENDLINE-REASSESSMENT-B');
  if (!adminPublicationDefinition) throw new Error('The disposable admin publication check requires the Exponents reassessment B definition.');
  for (const definition of grade9Definitions) {
    if (definition.id === adminPublicationDefinition.id) continue;
    const hasPublishedForm = forms.some((form) => form.learning_assessment_definition_id === definition.id && form.review_status === 'approved' && !form.retired_at);
    if (!hasPublishedForm) await adminRequest('/rest/v1/rpc/publish_learning_assessment_form', { method: 'POST', body: { p_assessment_definition_id: definition.id } });
  }

  const evidence = {
    fixture: 'sprint4-grade9-real-data',
    beforeReviewReadiness,
    afterReviewReadiness: await adminRequest('/rest/v1/rpc/get_grade9_term1_learning_journey_readiness', { method: 'POST', body: {} }),
    publication: {
      invalidFormRejected: intentionallyInvalid ? invalidPublicationRejected : null,
      invalidFormCheckStatus: intentionallyInvalid ? 'executed' : 'not-run-already-approved',
      reviewedPracticeQuestionVersions: versionsToApprove.filter((version) => instructionalCodes.has(nestedItemCode(version))).length,
      reviewedFormalQuestionVersions: versionsToApprove.filter((version) => formalVersionIds.has(version.id)).length,
      reviewedLessons: lessons.length,
      reviewedActivities: activities.length,
      reviewedPolicies: policies.length,
      publishedForms: grade9Definitions.filter((definition) => definition.id !== adminPublicationDefinition.id).length,
    },
    students: Object.fromEntries(Object.entries(students).map(([role, student]) => [role, student.id])),
    draftQuestionVersionId: draftQuestionVersion.id,
    adminPublicationDefinitionId: adminPublicationDefinition.id,
  };
  const evidenceDir = path.join(process.cwd(), 'test-results', 'sprint4-grade9-real');
  fs.mkdirSync(evidenceDir, { recursive: true });
  fs.writeFileSync(path.join(evidenceDir, 'fixture-publication-evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`);
  return evidence;
}

function grade9EvidenceFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? grade9EvidenceFiles(target) : [target];
  });
}

function writeGrade9JourneySummary() {
  const root = path.join(process.cwd(), 'test-results');
  const reportPath = path.join(process.cwd(), 'playwright-report', 'supabase', 'results.json');
  const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : null;
  const summaryDir = path.join(root, 'sprint4-grade9-real');
  fs.mkdirSync(summaryDir, { recursive: true });
  const summary = { suite: 'Grade 9 real learner journeys', generatedAt: new Date().toISOString(),
    fixtureStatus: fixtureEvidence ? 'passed' : 'not-completed', scenarios: journeyResults(report),
    browserFailures: reportSpecs(report?.suites).flatMap((spec) => (spec.tests ?? []).flatMap((test) => {
      const result = test.results?.at(-1);
      if (!result || ['passed', 'skipped'].includes(result.status)) return [];
      const errors = (result.errors ?? []).map((error) => error.message ?? error.value ?? '').join('\n');
      return [{ title: spec.title, file: spec.file, status: result.status,
        category: failureCategory(errors, 'browser-scenario-assertion-failed'), errors, artifacts: result.attachments ?? [] }];
    })),
    runnerErrors: report?.errors ?? [] };
  fs.writeFileSync(path.join(summaryDir, 'journey-scenario-summary.json'), `${JSON.stringify({
    ...summary,
  }, null, 2)}\n`);
  if (fixtureEvidence) fs.writeFileSync(path.join(summaryDir, 'fixture-publication-evidence.json'), `${JSON.stringify(fixtureEvidence, null, 2)}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n### Grade 9 Real Journeys\n\nFixture: ${summary.fixtureStatus}\n\n| Scenario | Result | Failure category |\n| --- | --- | --- |\n${summary.scenarios.map((result) => `| ${result.scenario} | ${result.status} | ${result.category ?? ''} |`).join('\n')}\n\nSee uploaded results.json, journey-scenario-summary.json and Playwright artifacts for full errors.\n`);
  }
  return report;
}

function writeGrade9RunFailure(error) {
  const evidenceDir = path.join(process.cwd(), 'test-results', 'sprint4-grade9-real');
  fs.mkdirSync(evidenceDir, { recursive: true });
  const category = failureCategory(error);
  fs.writeFileSync(path.join(evidenceDir, category === 'fixture-setup-failed' ? 'fixture-setup-failure.json' : 'run-failure.json'), `${JSON.stringify({
    suite: 'Grade 9 real learner journeys',
    status: category,
    stage: failureStage,
    fixtureStatus: fixtureEvidence ? 'passed' : 'not-completed',
    generatedAt: new Date().toISOString(),
    error: error instanceof Error ? error.message : String(error),
    note: 'Unexecuted scenarios are never represented as passed.',
  }, null, 2)}\n`);
}

function asRow(value) {
  return Array.isArray(value) ? value[0] ?? null : value;
}

async function verifyConcurrentAiJobClaim(request, seededJourney) {
  const submissionId = crypto.randomUUID();
  await request('/rest/v1/assignment_submissions', {
    method: 'POST',
    body: {
      id: submissionId,
      assignment_id: seededJourney.assignmentId,
      student_id: seededJourney.studentId,
      text_answer: 'Local runtime AI claim concurrency probe.',
      status: 'submitted',
      ai_grading_status: 'pending',
    },
  });

  const claims = await Promise.all([
    request('/rest/v1/rpc/claim_ai_grading_job', { method: 'POST', body: { p_submission_id: submissionId } }),
    request('/rest/v1/rpc/claim_ai_grading_job', { method: 'POST', body: { p_submission_id: submissionId } }),
  ]);
  const winners = claims.map(asRow).filter((row) => row?.id === submissionId);
  if (winners.length !== 1 || !winners[0].ai_job_claim_token) {
    throw new Error('Concurrent AI job claims must produce exactly one leased winner.');
  }

  const firstToken = winners[0].ai_job_claim_token;
  const failed = asRow(await request('/rest/v1/rpc/fail_ai_grading_job', {
    method: 'POST',
    body: {
      p_submission_id: submissionId,
      p_claim_token: firstToken,
      p_error: 'intentional local runtime retry probe',
      p_retry_after_minutes: 1,
    },
  }));
  if (failed !== true) throw new Error('The winning AI claim must be able to schedule a retry.');

  await request(`/rest/v1/assignment_submissions?id=eq.${submissionId}`, {
    method: 'PATCH',
    body: { ai_job_available_at: new Date(Date.now() - 1_000).toISOString() },
  });
  const retry = asRow(await request('/rest/v1/rpc/claim_ai_grading_job', {
    method: 'POST',
    body: { p_submission_id: submissionId },
  }));
  if (retry?.id !== submissionId || retry.ai_job_attempts !== 2 || retry.ai_job_claim_token === firstToken) {
    throw new Error('AI retry must issue a new lease token and increment the attempt count.');
  }
  // Keep the browser academic-loop fixture singular; this probe exists only to
  // assert the worker's concurrent lease semantics before Playwright starts.
  await request(`/rest/v1/assignment_submissions?id=eq.${submissionId}`, { method: 'DELETE' });
}

async function main() {
  fs.rmSync(path.join(process.cwd(), 'playwright-report', 'supabase', 'results.json'), { force: true });
  fs.rmSync(path.join(process.cwd(), 'test-results', 'sprint4-grade9-real'), { recursive: true, force: true });
  const status = localStatus();
  assertLoopback('Supabase API URL', status.API_URL);
  assertLoopback('Supabase database URL', status.DB_URL);
  if (!status.ANON_KEY || !status.SERVICE_ROLE_KEY) {
    throw new Error('Local Supabase status did not provide anon and service-role keys.');
  }

  await assertEdgeRuntimeAvailable(status);

  const request = makeRequester(status);
  await removePreviousFixtures(request);
  const profiles = await createAuthAndProfiles(request);
  const seededJourney = await seedAcademicJourney(request, profiles);
  const grade9Fixture = await seedGrade9Term1Fixture(status, request, profiles);
  await verifyConcurrentAiJobClaim(request, seededJourney);
  // Keep the Golden Demo in the same real local-Supabase browser gate as the
  // role journeys. The reset script rejects non-local targets and invokes the
  // service-role-only reset RPC; no learner-facing reset path is introduced.
  execFileSync(process.execPath, [path.join(__dirname, 'reset-golden-demo.cjs')], {
    cwd: process.cwd(),
    env: { ...process.env, ODYSSEUS_LOCAL_TEST_PASSWORD: password },
    stdio: 'inherit',
  });
  fixtureEvidence = grade9Fixture;
  failureStage = 'browser-scenario-assertion-failed';

  const env = {
    ...process.env,
    E2E_SUPABASE_RUNTIME: 'true',
    E2E_ASSIGNMENT_SERVICE_KEY: status.SERVICE_ROLE_KEY,
    E2E_SUPABASE_ASSIGNMENT_ID: seededJourney.assignmentId,
    E2E_GRADE9_REAL_JOURNEY: 'true',
    E2E_GRADE9_FIXTURE_EVIDENCE: JSON.stringify(grade9Fixture),
    E2E_GRADE9_NEW_EMAIL: users.grade9_new.email,
    E2E_GRADE9_WEAK_EMAIL: users.grade9_weak.email,
    E2E_GRADE9_BRIDGE_EMAIL: users.grade9_bridge.email,
    E2E_GRADE9_STRONG_EMAIL: users.grade9_strong.email,
    E2E_GRADE9_ENDLINE_EMAIL: users.grade9_endline.email,
    E2E_GRADE9_FAILED_EMAIL: users.grade9_failed.email,
    E2E_GRADE9_PERSISTENCE_EMAIL: users.grade9_persistence.email,
    E2E_GRADE9_SECURITY_EMAIL: users.grade9_security.email,
    E2E_GRADE9_PEER_EMAIL: users.grade9_peer.email,
    VITE_E2E_AUTH_MOCK: 'false',
    VITE_E2E_AUTH_PASSWORD: password,
    VITE_SUPABASE_URL: status.API_URL,
    VITE_SUPABASE_ANON_KEY: status.ANON_KEY,
  };
  const playwrightArgs = [playwrightCli, 'test', '--config', 'playwright.supabase.config.ts'];
  // A targeted runtime journey is useful when diagnosing one disposable local
  // role fixture without changing the canonical full-suite command.
  if (process.env.E2E_SUPABASE_GREP) {
    playwrightArgs.push('--grep', process.env.E2E_SUPABASE_GREP);
  }
  try {
    execFileSync(process.execPath, playwrightArgs, {
      env,
      stdio: 'inherit',
    });
  } catch (error) {
    const reportPath = path.join(process.cwd(), 'playwright-report', 'supabase', 'results.json');
    if (fs.existsSync(reportPath)) {
      const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
      const runnerError = report.errors?.[0];
      if (runnerError) failureStage = failureCategory(runnerError.message ?? runnerError.value, failureStage);
    }
    throw error;
  } finally {
    // This records only observed pass evidence. A missing per-scenario file is
    // deliberately reported as not passed/blocked, never as a synthetic pass.
    writeGrade9JourneySummary();
  }

  // A completed Golden Demo mutates the local learner's activity progress.
  // Reapply the service-role-only reset, then verify the next rehearsal starts
  // from the original learner-facing state in a fresh browser process.
  if (!process.env.E2E_SUPABASE_GREP) {
    execFileSync(process.execPath, [path.join(__dirname, 'reset-golden-demo.cjs')], {
      cwd: process.cwd(),
      env: { ...process.env, ODYSSEUS_LOCAL_TEST_PASSWORD: password },
      stdio: 'inherit',
    });
    // Preserve the main Grade 9 screenshot files and HTML report: the second
    // Playwright invocation must not wipe the first run's output directory or
    // replace its authenticated Grade 9 report.
    execFileSync(process.execPath, [playwrightCli, 'test', '--config', 'playwright.supabase.config.ts', '--grep', 'Golden Demo reset restores Lethabo', '--output', 'test-results/golden-demo-reset', '--reporter', 'list'], {
      env: {
        ...env,
        E2E_GOLDEN_DEMO_RESET_VERIFICATION: 'true',
      },
      stdio: 'inherit',
    });
  }
}

module.exports = { failureCategory, journeyResults };
if (require.main === module) main().catch((error) => {
  writeGrade9RunFailure(error);
  writeGrade9JourneySummary();
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
