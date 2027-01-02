import { requireSupabase } from '../../lib/supabase/client';
import { southAfricanDateKey, startOfCalendarWeek } from '../../lib/utils/format';
import type { Database, Json } from '../../types/database';

export type CalendarSession = Database['public']['Views']['tutoring_calendar_sessions']['Row'] & { class_id: string | null };
export type SessionParticipant = Database['public']['Tables']['session_participants']['Row'];
export type SchedulingAllocation = {
  id: string;
  tutor_id: string;
  student_id: string;
  status: string;
  tutor_name: string;
  student_name: string;
  subject_id: string | null;
  subject_name: string | null;
  allowed_days_json: Json | null;
  allowed_time_ranges_json: Json | null;
};

export type CalendarView = 'day' | 'week' | 'month';
export type RecurrenceInput = { frequency: 'daily' | 'weekly' | 'monthly'; interval: number; count: number } | null;

export function schedulingToday() {
  return southAfricanDateKey();
}

export function addCalendarDays(value: string, days: number) {
  const date = new Date(`${value}T12:00:00+02:00`);
  date.setUTCDate(date.getUTCDate() + days);
  return southAfricanDateKey(date);
}

export function startOfWeek(value: string) {
  return startOfCalendarWeek(value);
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
    client.from('sessions').select('*').gte('date', from).lte('date', to).order('date').order('start_time'),
    client.from('subjects').select('id,name').order('name'),
    client.from('tutor_availability_slots').select('*').order('day_of_week').order('start_time'),
  ]);
  for (const result of [allocationsResult, sessionsResult, subjectsResult, availabilityResult]) if (result.error) throw result.error;

  const allocationRows = allocationsResult.data || [];
  const rawSessions = sessionsResult.data || [];
  const sessionIds = rawSessions.map((row) => row.id).filter((id): id is string => Boolean(id));
  const participantResult = sessionIds.length
    ? await client.from('session_participants').select('*').in('session_id', sessionIds).order('created_at')
    : { data: [], error: null };
  if (participantResult.error) throw participantResult.error;
  const participants = (participantResult.data || []) as SessionParticipant[];

  const tutorIds = [...new Set([...allocationRows.map((row) => row.tutor_id), ...rawSessions.map((row) => row.tutor_id)])];
  const studentIds = [...new Set([
    ...allocationRows.map((row) => row.student_id),
    ...rawSessions.map((row) => row.student_id),
    ...participants.map((row) => row.student_id),
  ].filter((id): id is string => Boolean(id)))];
  const [tutors, students] = await Promise.all([
    tutorIds.length ? client.from('tutors').select('id,profile_id').in('id', tutorIds) : Promise.resolve({ data: [], error: null }),
    studentIds.length ? client.from('students').select('id,profile_id').in('id', studentIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (tutors.error) throw tutors.error;
  if (students.error) throw students.error;
  const names = await loadNames([...(tutors.data || []).map((row) => row.profile_id), ...(students.data || []).map((row) => row.profile_id)]);
  const tutorProfile = new Map((tutors.data || []).map((row) => [row.id, row.profile_id]));
  const studentProfile = new Map((students.data || []).map((row) => [row.id, row.profile_id]));
  const studentNamesById = new Map<string, string>();
  if (studentIds.some((id) => !names.get(studentProfile.get(id) || ''))) {
    const allocated = await client.rpc('get_tutor_allocated_students');
    if (!allocated.error && Array.isArray(allocated.data)) {
      for (const row of allocated.data as Array<{ student_id?: string; full_name?: string }>) {
        if (row.student_id && row.full_name) studentNamesById.set(row.student_id, row.full_name);
      }
    }
  }
  const resolveTutorName = (tutorId: string) => names.get(tutorProfile.get(tutorId) || '') || 'Tutor';
  const resolveStudentName = (studentId: string) =>
    names.get(studentProfile.get(studentId) || '') || studentNamesById.get(studentId) || 'Former learner';

  const subjectNames = new Map((subjectsResult.data || []).map((row) => [row.id, row.name]));
  const allocations = allocationRows.map((row): SchedulingAllocation => ({
    id: row.id,
    tutor_id: row.tutor_id,
    student_id: row.student_id,
    status: row.status,
    tutor_name: resolveTutorName(row.tutor_id),
    student_name: resolveStudentName(row.student_id),
    subject_id: row.subject_id,
    subject_name: row.subject_id ? subjectNames.get(row.subject_id) || null : null,
    allowed_days_json: row.allowed_days_json,
    allowed_time_ranges_json: row.allowed_time_ranges_json,
  }));

  const participantsBySession = new Map<string, SessionParticipant[]>();
  for (const participant of participants) {
    const list = participantsBySession.get(participant.session_id) || [];
    list.push(participant);
    participantsBySession.set(participant.session_id, list);
  }

  const sessions: CalendarSession[] = rawSessions.map((session) => {
    const sessionParticipants = participantsBySession.get(session.id) || [];
    const participantIds = sessionParticipants.map((item) => item.student_id);
    const studentNames = session.session_type === 'group'
      ? (sessionParticipants.map((item) => resolveStudentName(item.student_id)).sort().join(', ') || 'Group')
      : resolveStudentName(session.student_id);
    return {
      ...session,
      tutor_name: resolveTutorName(session.tutor_id),
      student_names: studentNames,
      participant_ids: participantIds,
    };
  });

  return {
    allocations,
    sessions,
    participants,
    learnerNames: new Map(studentIds.map((id) => [id, resolveStudentName(id)])),
    availability: availabilityResult.data || [],
  };
}

export async function loadSchedulingClasses() {
  const { data, error } = await requireSupabase().from('classes')
    .select('id, name, tutor_id, subject_id, class_enrollments(student_id, status)')
    .eq('status', 'active').not('subject_id', 'is', null).order('name');
  if (error) throw error;
  return data ?? [];
}

export async function scheduleTutoringSession(input: {
  classId?: string;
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
  const client = requireSupabase();
  const args = {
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
  };
  const result = input.classId
    ? await client.rpc('schedule_class_tutoring_sessions', { ...args, p_class_id: input.classId })
    : await client.rpc('schedule_tutoring_sessions', args);
  if (result.error) throw result.error;
  return result.data;
}

export async function linkGroupSessionClass(sessionId: string, classId: string) {
  const { error } = await requireSupabase().rpc('admin_link_group_session_class', {
    p_session_id: sessionId, p_class_id: classId,
  });
  if (error) throw error;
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
      schedule_class_unavailable: 'Choose a class with a matching tutor and subject.',
      schedule_class_needs_group: 'Select at least two learners for the class booking.',
      schedule_class_allocation_mismatch: 'Each learner needs class enrolment and an allocation in the class subject.',
      session_attendance_incomplete: 'Record exactly one attendance entry for every group learner.',
      session_attendance_invalid: 'Choose an attendance status for every participant.',
      session_attendance_duration_invalid: 'Use zero minutes for absent or excused learners and valid minutes for attending learners.',
      schedule_participants_required: 'Select at least one learner.',
      schedule_duration_invalid: 'The session must be between 1 and 720 minutes.',
      pay_period_locked: 'This booking is in a locked payroll week. Review it through Finance.',
      schedule_pay_period_locked: 'This payroll week is locked. Choose a date in an open pay period.',
      session_not_reschedulable: 'Approved, completed or cancelled sessions cannot be rescheduled.',
      session_approved_cannot_cancel: 'Approved sessions cannot be cancelled because finance evidence is already locked.',
      session_not_completable: 'Only active draft or submitted sessions can be completed.',
    };
    return messages[error.message] || error.message;
  }
  return 'The scheduling action could not be completed. Check the selected tutor, learners and time.';
}
