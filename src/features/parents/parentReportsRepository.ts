import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { getE2EParentReports } from '../../lib/e2e/mockRoleData';
import { captureAppError } from '../../lib/monitoring/errorReporting';
import { requireSupabase } from '../../lib/supabase/client';
import type { ParentProgressReportRow } from '../../types/lms';
import type { SubjectAnalyticsRow } from '../admin/adminAcademicRepository';

export interface ParentPublishedReport {
  id: string;
  student_id: string;
  report_number: string;
  period_label: string;
  period_start: string;
  period_end: string;
  summary_comment: string | null;
  recommended_actions: string | null;
  overall_average: number | null;
  attendance_rate: number | null;
  subjects: SubjectAnalyticsRow[];
  published_at: string | null;
}

export interface ParentReportStudent {
  student_id: string;
  student_name: string;
  grade?: string | null;
  school?: string | null;
  released_results: Array<{
    assignment_title: string;
    marks_awarded: number;
    feedback?: string | null;
    released_at?: string | null;
  }>;
  latest_topic?: {
    topic: string;
    score: number;
  } | null;
  average_mark: number | null;
  session_count: number;
  attendance_rate: number | null;
  completed_work_count: number;
  latest_student_summary?: string | null;
  next_session_date?: string | null;
  learning_progress?: Array<{ skillName: string; state: string; determinedAt: string }>;
  completed_learning_activities?: number;
  published_reports?: ParentPublishedReport[];
}

type ParentLearningUpdate = Pick<ParentReportStudent, 'student_id' | 'session_count' | 'attendance_rate' | 'completed_work_count' | 'latest_student_summary' | 'next_session_date'>;

export async function loadParentProgressReports(): Promise<{ students: ParentReportStudent[] }> {
  if (isE2EAuthMockEnabled()) {
    return getE2EParentReports();
  }

  const client = requireSupabase();
  const [result, updatesResult, learningResult, publishedReportsResult] = await Promise.all([
    client.rpc('get_parent_progress_reports'),
    (client as unknown as { rpc: (name: 'get_parent_learning_updates') => Promise<{ data: ParentLearningUpdate[] | null; error: Error | null }> }).rpc('get_parent_learning_updates'),
    (client as unknown as { rpc: (name: 'get_parent_learning_progress_summary') => Promise<{ data: unknown; error: Error | null }> }).rpc('get_parent_learning_progress_summary'),
    client
      .from('student_progress_reports')
      .select('id, student_id, report_number, period_label, period_start, period_end, summary_comment, recommended_actions, metrics_json, subjects_json, published_at')
      .eq('status', 'published')
      .eq('guardian_visible', true)
      .order('published_at', { ascending: false })
      .limit(30),
  ]);
  if (result.error || updatesResult.error || learningResult.error) {
    const error = result.error || updatesResult.error || learningResult.error;
    captureAppError(error, {
      featureArea: 'parent',
      action: 'parent_reports.rpc_failed',
      role: 'parent',
    });
    throw error;
  }

  const rows = (result.data || []) as ParentProgressReportRow[];
  const grouped = new Map<string, ParentReportStudent>();

  for (const row of rows) {
    const current = grouped.get(row.student_id) ?? {
      student_id: row.student_id,
      student_name: row.student_name,
      grade: row.grade,
      school: row.school,
      released_results: [],
      latest_topic: row.topic ? { topic: row.topic, score: Number(row.topic_score ?? 0) } : null,
      average_mark: null,
      session_count: 0,
      attendance_rate: null,
      completed_work_count: 0,
      published_reports: [],
    };

    if (row.assignment_title && row.marks_awarded != null) {
      current.released_results.push({
        assignment_title: row.assignment_title,
        marks_awarded: Number(row.marks_awarded),
        feedback: row.feedback,
        released_at: row.released_at,
      });
    }

    if (!current.latest_topic && row.topic) {
      current.latest_topic = { topic: row.topic, score: Number(row.topic_score ?? 0) };
    }

    grouped.set(row.student_id, current);
  }

  const publishedByStudent = new Map<string, ParentPublishedReport[]>();
  if (!publishedReportsResult.error && Array.isArray(publishedReportsResult.data)) {
    for (const raw of publishedReportsResult.data as Array<Record<string, unknown>>) {
      const sid = String(raw.student_id);
      const metrics = (raw.metrics_json || {}) as Record<string, unknown>;
      const list = publishedByStudent.get(sid) ?? [];
      list.push({
        id: String(raw.id),
        student_id: sid,
        report_number: String(raw.report_number),
        period_label: String(raw.period_label),
        period_start: String(raw.period_start),
        period_end: String(raw.period_end),
        summary_comment: (raw.summary_comment as string | null) ?? null,
        recommended_actions: (raw.recommended_actions as string | null) ?? null,
        overall_average: metrics.overall_average != null ? Number(metrics.overall_average) : null,
        attendance_rate: metrics.attendance_rate != null ? Number(metrics.attendance_rate) : null,
        subjects: Array.isArray(raw.subjects_json) ? (raw.subjects_json as SubjectAnalyticsRow[]) : [],
        published_at: (raw.published_at as string | null) ?? null,
      });
      publishedByStudent.set(sid, list);
    }
  }

  const updateByStudentId = new Map(((updatesResult.data || []) as ParentLearningUpdate[]).map((update) => [update.student_id, update]));
  const learningRows = Array.isArray(learningResult.data) ? learningResult.data : [];
  const learningByStudent = new Map(learningRows.flatMap((row) => {
    if (!row || typeof row !== 'object') return [];
    const value = row as Record<string, unknown>;
    return typeof value.studentId === 'string' ? [[value.studentId, value] as const] : [];
  }));
  const students = Array.from(grouped.values()).map((student) => ({
    ...student,
    average_mark: average(student.released_results.map((resultRow) => resultRow.marks_awarded)),
    ...updateByStudentId.get(student.student_id),
    learning_progress: Array.isArray(learningByStudent.get(student.student_id)?.skills) ? learningByStudent.get(student.student_id)?.skills as ParentReportStudent['learning_progress'] : [],
    completed_learning_activities: Number(learningByStudent.get(student.student_id)?.completedActivities ?? 0),
    published_reports: publishedByStudent.get(student.student_id) ?? [],
  }));

  return { students };
}

function average(values: number[]) {
  const cleanValues = values.filter(Number.isFinite);
  if (!cleanValues.length) return null;
  return Math.round((cleanValues.reduce((total, value) => total + value, 0) / cleanValues.length) * 10) / 10;
}
