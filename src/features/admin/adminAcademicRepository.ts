import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { requireSupabase, supabaseUrl } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';

export interface SubjectAnalyticsRow {
  subject_name: string;
  average_mark: number;
  min_mark: number;
  max_mark: number;
  earliest_mark: number;
  latest_mark: number;
  trend_delta: number;
  trend_direction: 'improving' | 'declining' | 'stable' | 'baseline' | string;
  evidence_count: number;
}

export interface LearningGapRow {
  subject_name: string;
  area: string;
  current_score: number;
  severity: 'high' | 'moderate' | string;
  source: string;
  detail: string;
  recorded_at: string;
}

export interface TrendPointRow {
  date: string;
  recorded_at: string;
  subject_name: string;
  label: string;
  score: number;
  source: string;
}

export interface LessonFeedbackRow {
  session_id: string;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  attendance_status: string;
  tutor_name: string;
  subject_name: string;
  topics_covered: string | null;
  homework_assigned: string | null;
  student_summary: string | null;
  learner_struggles: string | null;
}

export interface LearningObjectiveRow {
  id: string;
  title: string;
  description: string | null;
  category: string;
  subject: string | null;
  target_value: number | null;
  current_value: number | null;
  progress_pct: number | null;
  due_date: string | null;
  status: 'active' | 'completed' | 'paused' | 'cancelled' | string;
  visible_to_student: boolean;
  visible_to_tutor: boolean;
  updated_at: string;
}

export interface ExamEventRow {
  id: string;
  subject: string;
  title: string;
  exam_date: string;
}

export interface AcademicResultRow {
  submission_id: string;
  assignment_id: string;
  assignment_title: string;
  work_type: string;
  subject_name: string;
  marks_awarded: number;
  feedback: string | null;
  status: string;
  marks_released: boolean;
  feedback_released: boolean;
  submitted_at: string | null;
  released_at: string | null;
}

export interface TrackedAssignmentRow {
  assignment_id: string;
  title: string;
  work_type: string;
  subject_name: string;
  due_date: string | null;
  assignment_status: string;
  submission_id: string | null;
  submission_status: string;
  marks_awarded: number | null;
  marks_released: boolean;
  submitted_at: string | null;
}

export interface StudentAcademicSummary {
  overall_average: number | null;
  trend_delta: number;
  trend_direction: 'improving' | 'declining' | 'stable' | 'baseline' | string;
  evidence_count: number;
  approved_sessions: number;
  attended_sessions: number;
  attendance_rate: number | null;
  approved_hours: number;
  active_goals: number;
  achieved_goals: number;
  gaps_count: number;
  total_assigned: number;
  submitted_count: number;
  graded_count: number;
  pending_grading: number;
  submission_rate: number | null;
}

export interface StudentAcademicAnalytics {
  student: {
    student_id: string;
    full_name: string;
    email: string;
    grade: string | null;
    school: string | null;
    subjects: string[];
    status: string;
  };
  period: {
    start: string;
    end: string;
  };
  summary: StudentAcademicSummary;
  subjects: SubjectAnalyticsRow[];
  gaps: LearningGapRow[];
  trend: TrendPointRow[];
  lessons: LessonFeedbackRow[];
  objectives: LearningObjectiveRow[];
  exams: ExamEventRow[];
  results: AcademicResultRow[];
  assignments: TrackedAssignmentRow[];
}

export interface ReportDeliveryMessage {
  id: string;
  related_id: string | null;
  channel: string;
  status: string;
  recipient_name: string;
  recipient_email: string | null;
  recipient_phone: string | null;
  blocked_reason: string | null;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
  delivered_at: string | null;
}

export interface PublishedProgressReport {
  id: string;
  student_id: string;
  report_number: string;
  period_label: string;
  period_start: string;
  period_end: string;
  status: string;
  guardian_visible: boolean;
  summary_comment: string | null;
  recommended_actions: string | null;
  metrics_json: Partial<StudentAcademicSummary>;
  subjects_json: SubjectAnalyticsRow[];
  gaps_json: LearningGapRow[];
  objectives_json: LearningObjectiveRow[];
  lessons_json: LessonFeedbackRow[];
  results_json: AcademicResultRow[];
  published_at: string | null;
  created_at: string;
  deliveries: ReportDeliveryMessage[];
}

export async function loadStudentAcademicAnalytics(
  studentId: string,
  periodStart?: string,
  periodEnd?: string,
): Promise<StudentAcademicAnalytics> {
  if (isE2EAuthMockEnabled()) {
    return {
      student: { student_id: studentId, full_name: 'Student E2E', email: '', grade: 'Grade 11', school: null, subjects: ['Mathematics'], status: 'active' },
      period: { start: periodStart || '2026-01-01', end: periodEnd || '2026-12-31' },
      summary: {
        overall_average: 78,
        trend_delta: 6,
        trend_direction: 'improving',
        evidence_count: 2,
        approved_sessions: 2,
        attended_sessions: 2,
        attendance_rate: 100,
        approved_hours: 2,
        active_goals: 1,
        achieved_goals: 0,
        gaps_count: 0,
        total_assigned: 1,
        submitted_count: 1,
        graded_count: 1,
        pending_grading: 0,
        submission_rate: 100,
      },
      subjects: [],
      gaps: [],
      trend: [],
      lessons: [],
      objectives: [],
      exams: [],
      results: [],
      assignments: [],
    };
  }

  const client = requireSupabase();
  const data = await callRpc(client, 'get_student_academic_analytics', {
    p_student_id: studentId,
    p_period_start: periodStart || undefined,
    p_period_end: periodEnd || undefined,
  });
  return data as unknown as StudentAcademicAnalytics;
}

export async function loadPublishedProgressReports(studentId: string, includeDeliveries = true): Promise<PublishedProgressReport[]> {
  if (isE2EAuthMockEnabled()) {
    return [];
  }

  const client = requireSupabase();
  const reportsRes = await client
    .from('student_progress_reports')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (reportsRes.error) throw reportsRes.error;

  const rows = (reportsRes.data || []) as Array<Record<string, unknown>>;
  const deliveryMap = new Map<string, ReportDeliveryMessage[]>();

  if (includeDeliveries && rows.length > 0) {
    const messagesRes = await client
      .from('communication_messages')
      .select('id, related_id, channel, status, recipient_name, recipient_email, recipient_phone, blocked_reason, last_error, created_at, sent_at, delivered_at')
      .eq('student_id', studentId)
      .eq('related_type', 'student_progress_report')
      .order('created_at', { ascending: false })
      .limit(50);

    if (!messagesRes.error && messagesRes.data) {
      for (const msg of messagesRes.data as ReportDeliveryMessage[]) {
        if (!msg.related_id) continue;
        const list = deliveryMap.get(msg.related_id) ?? [];
        list.push(msg);
        deliveryMap.set(msg.related_id, list);
      }
    }
  }

  return rows.map((row) => ({
    id: String(row.id),
    student_id: String(row.student_id),
    report_number: String(row.report_number),
    period_label: String(row.period_label),
    period_start: String(row.period_start),
    period_end: String(row.period_end),
    status: String(row.status),
    guardian_visible: Boolean(row.guardian_visible),
    summary_comment: (row.summary_comment as string | null) ?? null,
    recommended_actions: (row.recommended_actions as string | null) ?? null,
    metrics_json: (row.metrics_json || {}) as Partial<StudentAcademicSummary>,
    subjects_json: Array.isArray(row.subjects_json) ? (row.subjects_json as SubjectAnalyticsRow[]) : [],
    gaps_json: Array.isArray(row.gaps_json) ? (row.gaps_json as LearningGapRow[]) : [],
    objectives_json: Array.isArray(row.objectives_json) ? (row.objectives_json as LearningObjectiveRow[]) : [],
    lessons_json: Array.isArray(row.lessons_json) ? (row.lessons_json as LessonFeedbackRow[]) : [],
    results_json: Array.isArray(row.results_json) ? (row.results_json as AcademicResultRow[]) : [],
    published_at: (row.published_at as string | null) ?? null,
    created_at: String(row.created_at),
    deliveries: deliveryMap.get(String(row.id)) ?? [],
  }));
}

export async function generateStudentProgressReport(input: {
  studentId: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  summaryComment?: string;
  recommendedActions?: string;
  guardianVisible: boolean;
}) {
  const client = requireSupabase();
  return callRpc(client, 'generate_student_progress_report', {
    p_student_id: input.studentId,
    p_period_label: input.periodLabel.trim(),
    p_period_start: input.periodStart,
    p_period_end: input.periodEnd,
    p_summary_comment: input.summaryComment?.trim() || undefined,
    p_recommended_actions: input.recommendedActions?.trim() || undefined,
    p_guardian_visible: input.guardianVisible,
  });
}

export async function setProgressReportVisibility(reportId: string, guardianVisible: boolean) {
  const client = requireSupabase();
  return callRpc(client, 'set_progress_report_visibility', {
    p_report_id: reportId,
    p_guardian_visible: guardianVisible,
  });
}

export async function deliverStudentProgressReport(
  requestId: string,
  reportId: string,
  channels: Array<'email' | 'whatsapp'>,
) {
  const client = requireSupabase();
  const data = await callRpc(client, 'deliver_student_progress_report', {
    p_request_id: requestId,
    p_report_id: reportId,
    p_channels: channels,
  });
  return data as unknown as {
    report_id: string;
    report_number: string;
    queued_count: number;
    message_ids: string[];
  };
}

export async function downloadProgressReportPdf(reportId: string, fallbackFilename: string) {
  const client = requireSupabase();
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const token = sessionData.session?.access_token;
  if (sessionError || !token) {
    throw new Error('Sign in before downloading a progress report PDF.');
  }
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const response = await fetch(`${supabaseUrl}/functions/v1/progress-report-pdf`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(anonKey ? { apikey: anonKey } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ reportId }),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(payload?.error?.replace(/_/g, ' ') || 'Unable to generate progress report PDF.');
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] || fallbackFilename;
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return filename;
}

export async function createStudentLearningGoal(input: {
  studentId: string;
  title: string;
  description?: string;
  category: 'academic' | 'attendance' | 'assignment' | 'career' | 'intervention';
  subject?: string;
  targetValue?: string;
  currentValue?: string;
  dueDate?: string;
  visibleToStudent: boolean;
  visibleToTutor: boolean;
}) {
  const client = requireSupabase();
  const targetNum = input.targetValue?.trim() ? Number(input.targetValue) : undefined;
  const currentNum = input.currentValue?.trim() ? Number(input.currentValue) : undefined;
  return callRpc(client, 'create_learning_goal', {
    p_student_id: input.studentId,
    p_title: input.title.trim(),
    p_description: input.description?.trim() || undefined,
    p_category: input.category,
    p_subject: input.subject?.trim() || undefined,
    p_target_value: Number.isFinite(targetNum) ? targetNum : undefined,
    p_current_value: Number.isFinite(currentNum) ? currentNum : undefined,
    p_due_date: input.dueDate || undefined,
    p_status: 'active',
    p_visible_to_student: input.visibleToStudent,
    p_visible_to_tutor: input.visibleToTutor,
  });
}

export async function updateStudentLearningGoal(input: {
  goalId: string;
  currentValue?: string;
  status?: 'active' | 'completed' | 'paused' | 'cancelled';
}) {
  const client = requireSupabase();
  const currentNum = input.currentValue?.trim() ? Number(input.currentValue) : undefined;
  return callRpc(client, 'update_learning_goal', {
    p_goal_id: input.goalId,
    p_current_value: Number.isFinite(currentNum) ? currentNum : undefined,
    p_status: input.status,
  });
}

export async function recordStudentBaselineAssessment(input: {
  studentId: string;
  subject: string;
  score: string;
  total: string;
  grade?: string;
  levelBand?: string;
}) {
  const client = requireSupabase();
  const score = Number(input.score);
  const total = Number(input.total);
  if (!Number.isFinite(score) || !Number.isFinite(total) || total <= 0 || score < 0) {
    throw new Error('Enter a valid score and positive total marks.');
  }
  return callRpc(client, 'record_baseline_assessment', {
    p_student_id: input.studentId,
    p_subject: input.subject.trim(),
    p_score: score,
    p_total: total,
    p_grade: input.grade?.trim() || undefined,
    p_level_band: input.levelBand?.trim() || undefined,
  });
}

export async function createStudentExamEvent(input: {
  studentId: string;
  subject: string;
  title: string;
  examDate: string;
}) {
  const client = requireSupabase();
  return callRpc(client, 'create_exam_event', {
    p_student_id: input.studentId,
    p_subject: input.subject.trim(),
    p_title: input.title.trim(),
    p_exam_date: input.examDate,
  });
}
