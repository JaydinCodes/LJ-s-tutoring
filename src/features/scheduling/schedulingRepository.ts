import { requireSupabase } from '../../lib/supabase/client';
import type { Database, Json } from '../../types/database';

export type CalendarSession = Database['public']['Views']['tutoring_calendar_sessions']['Row'];
export type SessionParticipant = Database['public']['Tables']['session_participants']['Row'];
export type SchedulingAllocation = {
  id: string;
  tutor_id: string;
  student_id: string;
  status: string;
  tutor_name: string;
  student_name: string;
  subject_name: string | null;
  allowed_days_json: Json | null;
  allowed_time_ranges_json: Json | null;
};

export type CalendarView = 'day' | 'week' | 'month';
export type RecurrenceInput = { frequency: 'daily' | 'weekly' | 'monthly'; interval: number; count: number } | null;

function saDate(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Johannesburg' }).format(date);
}

export function schedulingToday() {
  return saDate();
}

export function addCalendarDays(value: string, days: number) {
  const date = new Date(`${value}T12:00:00+02:00`);
  date.setUTCDate(date.getUTCDate() + days);
  return saDate(date);
}

export function startOfWeek(value: string) {
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Africa/Johannesburg' }).format(new Date(`${value}T12:00:00+02:00`));
  const offsets: Record<string, number> = { Mon: 0, Tue: -1, Wed: -2, Thu: -3, Fri: -4, Sat: -5, Sun: -6 };
  return addCalendarDays(value, offsets[day] ?? 0);
}

async function loadNames(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map<string, string>();
  const { data, error } = await requireSupabase().from('profiles').select('id,full_name').in('id', unique);
  if (error) throw error;
  return new Map((data || []).map((row) => [row.id, row.full_name]));
}

export async function loadSchedulingContext(from: string, to: string) {
  const client = requireSupabase();
  const [allocationsResult, sessionsResult, subjectsResult, availabilityResult] = await Promise.all([
    client.from('tutor_student_allocations').select('id,tutor_id,student_id,status,subject_id,allowed_days_json,allowed_time_ranges_json')
      .eq('status', 'active').order('created_at'),
    client.from('tutoring_calendar_sessions').select('*').gte('date', from).lte('date', to).order('date').order('start_time'),
    client.from('subjects').select('id,name').order('name'),
    client.from('tutor_availability_slots').select('*').order('day_of_week').order('start_time'),
  ]);
  for (const result of [allocationsResult, sessionsResult, subjectsResult, availabilityResult]) if (result.error) throw result.error;

  const allocationRows = allocationsResult.data || [];
  const tutorIds = [...new Set(allocationRows.map((row) => row.tutor_id))];
  const studentIds = [...new Set(allocationRows.map((row) => row.student_id))];
  const [tutors, students] = await Promise.all([
    tutorIds.length ? client.from('tutors').select('id,profile_id').in('id', tutorIds) : Promise.resolve({ data: [], error: null }),
    studentIds.length ? client.from('students').select('id,profile_id').in('id', studentIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (tutors.error) throw tutors.error;
  if (students.error) throw students.error;
  const names = await loadNames([...(tutors.data || []).map((row) => row.profile_id), ...(students.data || []).map((row) => row.profile_id)]);
  const tutorProfile = new Map((tutors.data || []).map((row) => [row.id, row.profile_id]));
  const studentProfile = new Map((students.data || []).map((row) => [row.id, row.profile_id]));
  const subjectNames = new Map((subjectsResult.data || []).map((row) => [row.id, row.name]));
  const allocations = allocationRows.map((row): SchedulingAllocation => ({
    id: row.id,
    tutor_id: row.tutor_id,
    student_id: row.student_id,
    status: row.status,
    tutor_name: names.get(tutorProfile.get(row.tutor_id) || '') || 'Tutor',
    student_name: names.get(studentProfile.get(row.student_id) || '') || 'Student',
    subject_name: row.subject_id ? subjectNames.get(row.subject_id) || null : null,
    allowed_days_json: row.allowed_days_json,
    allowed_time_ranges_json: row.allowed_time_ranges_json,
  }));

  const sessionIds = (sessionsResult.data || []).map((row) => row.id).filter((id): id is string => Boolean(id));
  const participantResult = sessionIds.length
    ? await client.from('session_participants').select('*').in('session_id', sessionIds).order('created_at')
    : { data: [], error: null };
  if (participantResult.error) throw participantResult.error;
  const participants = (participantResult.data || []) as SessionParticipant[];
  return {
    allocations,
    sessions: sessionsResult.data || [],
    participants,
    availability: availabilityResult.data || [],
  };
}

export async function scheduleTutoringSession(input: {
  tutorId: string;
  allocationIds: string[];
  date: string;
  startTime: string;
  endTime: string;
  mode: string;
  location: string;
  notes: string;
  recurrence: RecurrenceInput;
}) {
  const result = await requireSupabase().rpc('schedule_tutoring_sessions', {
    p_request_id: crypto.randomUUID(),
    p_tutor_id: input.tutorId,
    p_allocation_ids: input.allocationIds as Json,
    p_start_date: input.date,
    p_start_time: input.startTime,
    p_end_time: input.endTime,
    p_mode: input.mode,
    p_location: input.location || undefined,
    p_notes: input.notes || undefined,
    p_recurrence: (input.recurrence || { frequency: 'weekly', interval: 1, count: 1 }) as Json,
  });
  if (result.error) throw result.error;
  return result.data;
}

export async function rescheduleTutoringSession(sessionId: string, date: string, startTime: string, endTime: string, reason: string) {
  const { data, error } = await requireSupabase().rpc('reschedule_tutoring_session', {
    p_session_id: sessionId, p_date: date, p_start_time: startTime, p_end_time: endTime, p_reason: reason,
  });
  if (error) throw error;
  return data;
}

export async function cancelTutoringSession(sessionId: string, reason: string, futureSeries: boolean) {
  const { data, error } = await requireSupabase().rpc('cancel_tutoring_session', {
    p_session_id: sessionId, p_reason: reason, p_future_series: futureSeries,
  });
  if (error) throw error;
  return data;
}

export async function completeTutoringSession(input: {
  sessionId: string;
  actualMinutes: number;
  attendance: Array<{ studentId: string; attendanceStatus: string; attendedMinutes: number; lessonNotes: string }>;
  topicsCovered: string;
  lessonNotes: string;
  homeworkAssigned: string;
  tutorPrivateNotes: string;
  studentSummary: string;
}) {
  const { data, error } = await requireSupabase().rpc('complete_tutoring_session', {
    p_session_id: input.sessionId,
    p_actual_minutes: input.actualMinutes,
    p_attendance: input.attendance.map((item) => ({
      student_id: item.studentId,
      attendance_status: item.attendanceStatus,
      attended_minutes: item.attendedMinutes,
      lesson_notes: item.lessonNotes,
    })) as Json,
    p_topics_covered: input.topicsCovered,
    p_lesson_notes: input.lessonNotes,
    p_homework_assigned: input.homeworkAssigned,
    p_tutor_private_notes: input.tutorPrivateNotes,
    p_student_summary: input.studentSummary,
  });
  if (error) throw error;
  return data;
}

export async function submitScheduledSession(sessionId: string) {
  const { data, error } = await requireSupabase().rpc('submit_session', { p_session_id: sessionId });
  if (error) throw error;
  return data;
}

export function schedulingError(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    const messages: Record<string, string> = {
      schedule_conflict: 'That tutor already has a session in this time slot.',
      overlapping_student_session: 'One of the selected learners already has a session at this time.',
      schedule_allocation_unavailable: 'Choose active allocations for this tutor.',
      schedule_outside_allocation: 'This time falls outside the learner allocation window.',
      schedule_participants_required: 'Select at least one learner.',
      schedule_duration_invalid: 'The session must be between 1 and 720 minutes.',
      schedule_pay_period_locked: 'This payroll week is locked. Choose a date in an open pay period.',
      session_not_reschedulable: 'Approved, completed or cancelled sessions cannot be rescheduled.',
      session_approved_cannot_cancel: 'Approved sessions cannot be cancelled because finance evidence is already locked.',
      session_not_completable: 'Only active draft or submitted sessions can be completed.',
    };
    return messages[error.message] || error.message;
  }
  return 'The scheduling action could not be completed. Check the selected tutor, learners and time.';
}
