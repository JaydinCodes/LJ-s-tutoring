import { withSubmissionPages } from '../assignments/submissionFiles';
import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { getE2EStudentDashboard, getE2EStudentTaskQueueState } from '../../lib/e2e/mockRoleData';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import { resolveSignedUrls, signedStorageHref } from '../../lib/supabase/storage';
import type { Assignment, AssignmentSubmission, ClassRecord, CompetencyEvidence, Profile, Student, StudentAssignedTutor, StudentDashboardView, StudentProgress, StudentSessionRow } from '../../types/lms';

const DASHBOARD_DETAIL_LIMIT = 100;

type StudentDashboardMetrics = {
  overall_score: number | null;
  assignments_completed: number;
  open_assignments: number;
  classes: number;
};

function academicStatus(score: number | null) {
  if (score == null) return 'Awaiting results';
  if (score >= 80) return 'Excellent progress';
  if (score >= 70) return 'Strong progress';
  if (score >= 50) return 'On track';
  if (score >= 40) return 'Needs support';
  return 'Urgent support';
}

// Single-stack migration: the legacy /dashboard, /student/assignments and
// /student/results APIs are retired. When Supabase can't produce a view (not
// configured, or no auth/profile/student record) we render an empty dashboard
// rather than calling the dead API, which only returned empty fallbacks in prod.
function emptyStudentDashboard(): StudentDashboardView {
  return {
    profile: { name: 'Student' },
    metrics: [
      { label: 'Overall score', value: '--', helper: 'No progress records yet.', tone: 'violet' },
      { label: 'Assignments completed', value: '0', helper: 'No submissions yet.', tone: 'teal' },
      { label: 'Open assignments', value: '0', helper: 'No published work yet.', tone: 'amber' },
      { label: 'Classes', value: '0', helper: 'No classes yet.', tone: 'blue' },
    ],
    assignments: [],
    progress: [],
    competencyEvidence: [],
    classes: [],
    sessions: [],
    submissions: [],
    recommendedNext: null,
    recommendedQuiz: null,
    careerGoals: [],
    supportStatus: {
      band: 'awaiting_results',
      label: academicStatus(null),
      explanation: 'No progress records available yet.',
      recommendedAction: 'Start with your next assignment.',
    },
    dailyInsightContext: {
      studentId: 'current',
      currentAcademicStatus: academicStatus(null),
    },
  };
}

export async function loadStudentAssignedTutors(): Promise<StudentAssignedTutor[]> {
  if (isE2EAuthMockEnabled()) return getE2EStudentDashboard().assignedTutors ?? [];
  if (!supabase) return [];
  // This projection returns only id/name/email for the caller's active allocations.
  const result = await supabase.rpc('get_student_assigned_tutors');
  if (result.error) throw result.error;
  return result.data ?? [];
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
}

async function loadFromSupabase(signal?: AbortSignal): Promise<StudentDashboardView | null> {
  if (!isSupabaseConfigured || !supabase) {
    return null;
  }

  throwIfAborted(signal);
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) {
    throw authError;
  }
  const authUserId = auth.user?.id;
  if (!authUserId) {
    return null;
  }

  throwIfAborted(signal);
  const profileResult = await supabase.from('profiles').select('*').eq('auth_user_id', authUserId).maybeSingle();
  if (profileResult.error) {
    throw profileResult.error;
  }
  const profile = profileResult.data as Profile | null;
  if (!profile) {
    return null;
  }

  throwIfAborted(signal);
  const studentResult = await supabase.from('students').select('*').eq('profile_id', profile.id).maybeSingle();
  if (studentResult.error) {
    throw studentResult.error;
  }
  const student = studentResult.data as Student | null;
  if (!student) {
    return null;
  }

  throwIfAborted(signal);

  const [assignmentsResult, progressResult, competencyEvidenceResult, enrollmentsResult, submissionsResult, assignedTutors, sessionsResult, learningRecommendationsResult] = await Promise.all([
    // Students never query the raw assignments table. This database-owned,
    // explicit projection omits private/internal fields (including memo_url)
    // and applies the same eligibility gate as uploads and submission RPCs.
    supabase.rpc('get_student_accessible_assignments').limit(DASHBOARD_DETAIL_LIMIT),
    supabase.from('student_progress').select('id, student_id, subject_id, topic, score, cognitive_level, recorded_at, source_submission_id').eq('student_id', student.id).order('recorded_at', { ascending: false }).limit(DASHBOARD_DETAIL_LIMIT),
    (supabase as unknown as { from: (table: 'competency_evidence') => { select: (columns: string) => { eq: (column: string, value: string) => { order: (column: string, options: { ascending: boolean }) => { limit: (limit: number) => Promise<{ data: CompetencyEvidence[] | null; error: Error | null }> } } } } }).from('competency_evidence').select('id, student_id, subject_id, competency, cognitive_level, score, source_submission_id, rubric_criterion_id, recorded_at').eq('student_id', student.id).order('recorded_at', { ascending: false }).limit(DASHBOARD_DETAIL_LIMIT),
    supabase.from('class_enrollments').select('class_id').eq('student_id', student.id).eq('status', 'active').limit(DASHBOARD_DETAIL_LIMIT),
    // Student submission reads must go through the redacted RPC so unreleased marks and feedback stay hidden.
    supabase.rpc('get_student_assignment_submissions').limit(DASHBOARD_DETAIL_LIMIT),
    loadStudentAssignedTutors(),
    // This RPC deliberately redacts private tutor notes and internal session
    // fields; students must never read public.sessions directly.
    supabase.rpc('get_student_sessions'),
    // This security-definer projection is deliberately learner-safe: it only
    // returns tutor-approved activities and never exposes the internal
    // instructional state, score, confidence, or decision rationale.
    supabase.rpc('get_my_learning_recommendations').limit(1),
  ]);

  for (const result of [assignmentsResult, progressResult, competencyEvidenceResult, enrollmentsResult, submissionsResult, sessionsResult, learningRecommendationsResult]) {
    if (result.error) {
      throw result.error;
    }
  }

  const assignments = (assignmentsResult.data || []) as Assignment[];
  const progress = (progressResult.data || []) as StudentProgress[];
  const competencyEvidence = competencyEvidenceResult.data || [];
  const enrolledClassIds = ((enrollmentsResult.data || []) as Array<{ class_id: string }>).map((item) => item.class_id);
  throwIfAborted(signal);
  const classesResult = enrolledClassIds.length
    ? await supabase.from('classes').select('id, name, tutor_id, subject_id, grade, location, day_of_week, start_time, end_time, ngo_partner_id, status, created_at, updated_at').in('id', enrolledClassIds).neq('status', 'inactive').limit(DASHBOARD_DETAIL_LIMIT)
    : { data: [], error: null };
  if (classesResult.error) {
    throw classesResult.error;
  }
  const classes = (classesResult.data || []) as ClassRecord[];
  const submissions = (submissionsResult.data ?? []).map(withSubmissionPages) as AssignmentSubmission[];
  const sessions = (sessionsResult.data || []) as StudentSessionRow[];
  const approvedRecommendation = learningRecommendationsResult.data?.[0] || null;
  // Exact totals live in the database. The arrays above are bounded
  // presentation data and must never be used to derive a dashboard metric.
  throwIfAborted(signal);
  const dashboardMetrics = await callRpc(supabase, 'get_student_dashboard_metrics', {});
  if (!dashboardMetrics) {
    throw new Error('Student dashboard metrics were not returned.');
  }
  const metrics = dashboardMetrics as StudentDashboardMetrics;
  const score = metrics.overall_score == null ? null : Number(metrics.overall_score);
  const subjectIds = Array.from(new Set([
    ...assignments.map((assignment) => assignment.subject_id),
    ...progress.map((item) => item.subject_id),
    ...competencyEvidence.map((item) => item.subject_id),
  ].filter((subjectId): subjectId is string => typeof subjectId === 'string')));
  throwIfAborted(signal);
  const subjectsResult = subjectIds.length
    ? await supabase.from('subjects').select('*').in('id', subjectIds)
    : { data: [], error: null };
  if (subjectsResult.error) {
    throw subjectsResult.error;
  }
  const subjectNameById = new Map(((subjectsResult.data || []) as Array<{ id: string; name?: string }>).map((subject) => [subject.id, subject.name]));

  // Both storage buckets are private (see docs/supabase/schema.sql), so the
  // raw paths stored in attachment_url/file_url can't be opened directly.
  // A missing or stale optional file must not block a learner from opening
  // their dashboard; omit only that file link and retain all dashboard data.
  throwIfAborted(signal);
  const [attachmentUrlByPath, submissionUrlByPath] = await Promise.all([
    resolveSignedUrls(supabase, 'assignment-files', assignments.map((assignment) => assignment.attachment_url), { onFailure: 'omit', expiresIn: 300 }),
    resolveSignedUrls(supabase, 'assignment-submissions', submissions.flatMap((submission) => [
      submission.file_url, ...(submission.additional_files ?? []).map((file) => file.storage_key),
    ]), { onFailure: 'omit', expiresIn: 300 }),
  ]);
  const submissionsWithSignedUrls = submissions.map((submission) => ({
    ...submission,
    file_url: signedStorageHref(submission.file_url, submissionUrlByPath),
    additional_files: (submission.additional_files ?? []).map((file) => ({
      ...file, file_url: signedStorageHref(file.storage_key, submissionUrlByPath),
    })),
  }));
  const assignmentsWithSubjects = assignments.map((assignment) => ({
    ...assignment,
    subject: assignment.subject || (assignment.subject_id ? subjectNameById.get(assignment.subject_id) : undefined),
    attachment_url: signedStorageHref(assignment.attachment_url, attachmentUrlByPath),
  }));
  const progressWithSubjects = progress.map((item) => ({
    ...item,
    subject: item.subject || (item.subject_id ? subjectNameById.get(item.subject_id) : undefined),
  }));
  const evidenceWithSubjects = competencyEvidence.map((item) => ({
    ...item,
    subject: item.subject || (item.subject_id ? subjectNameById.get(item.subject_id) : undefined),
  }));
  // Existing manual progress stays visible. Assignment-derived legacy rows are
  // replaced by criterion-level evidence as soon as the new model is present.
  const evidenceBackedProgress: StudentProgress[] = evidenceWithSubjects.map((item) => ({
    id: item.id,
    student_id: item.student_id,
    subject_id: item.subject_id,
    subject: item.subject,
    topic: item.competency,
    score: Number(item.score),
    cognitive_level: item.cognitive_level,
    recorded_at: item.recorded_at,
    source_submission_id: item.source_submission_id,
  }));
  const learningProgress = evidenceBackedProgress.length
    ? [...evidenceBackedProgress, ...progressWithSubjects.filter((item) => !item.source_submission_id)]
    : progressWithSubjects;
  const weakestProgress = [...learningProgress]
    .filter((item) => Number.isFinite(Number(item.score)))
    .sort((left, right) => Number(left.score) - Number(right.score) || left.topic.localeCompare(right.topic))[0];

  return {
    profile: {
      name: profile.full_name,
      grade: student.grade || undefined,
      school: student.school || undefined,
      parent: student.parent_name || undefined,
    },
    metrics: [
      { label: 'Overall score', value: score == null ? '--' : `${score}%`, helper: 'Average across all progress records.', tone: 'violet' },
      { label: 'Assignments completed', value: String(metrics.assignments_completed), helper: 'Submitted assignment records.', tone: 'teal' },
      { label: 'Open assignments', value: String(metrics.open_assignments), helper: 'Published work not yet submitted.', tone: 'amber' },
      { label: 'Classes', value: String(metrics.classes), helper: 'Current classes for this learner.', tone: 'blue' },
    ],
    assignments: assignmentsWithSubjects,
    progress: learningProgress,
    competencyEvidence: evidenceWithSubjects,
    classes,
    assignedTutors,
    sessions,
    submissions: submissionsWithSignedUrls,
    // A genuine next-step activity appears only after a tutor has reviewed and
    // approved it. Generic progress remains a neutral fallback, not an
    // automated placement or learner-visible "level".
    recommendedNext: approvedRecommendation ? {
      title: `Next focus: ${approvedRecommendation.skill_title}`,
      description: approvedRecommendation.learner_copy,
      action: approvedRecommendation.activity_title,
    } : weakestProgress ? {
      title: `Focus area: ${weakestProgress.topic}`,
      description: `Spend one focused block on ${weakestProgress.topic}.`,
      action: 'Open progress',
    } : null,
    recommendedQuiz: weakestProgress ? {
      id: `quiz-${weakestProgress.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'focus'}`,
      title: `${weakestProgress.topic} quick check`,
      topic: weakestProgress.topic,
      estimatedMinutes: 12,
    } : null,
    careerGoals: [],
    supportStatus: {
      band: score == null ? 'awaiting_results' : score >= 50 ? 'on_track' : 'needs_support',
      label: academicStatus(score),
      explanation: 'Based on available progress records.',
      recommendedAction: 'Keep using the next task and progress summary to guide study time.',
    },
    dailyInsightContext: {
      studentId: student.id,
      currentAcademicStatus: academicStatus(score),
      averageScore: score ?? undefined,
    },
  };
}

export async function loadStudentDashboard(signal?: AbortSignal): Promise<StudentDashboardView> {
  if (isE2EAuthMockEnabled()) {
    if (getE2EStudentTaskQueueState() === 'loading') {
      await new Promise((resolve) => window.setTimeout(resolve, 700));
    }
    return getE2EStudentDashboard();
  }

  const supabaseView = await loadFromSupabase(signal);
  return supabaseView ?? emptyStudentDashboard();
}
