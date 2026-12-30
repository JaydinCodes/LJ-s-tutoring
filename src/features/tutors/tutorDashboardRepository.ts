import { withSubmissionPages } from '../assignments/submissionFiles';
import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { getE2ETutorDashboard } from '../../lib/e2e/mockRoleData';
import { requireSupabase } from '../../lib/supabase/client';
import { resolveSignedUrls, signedStorageHref } from '../../lib/supabase/storage';
import type { Assignment, AssignmentSubmission, ClassRecord, Profile, Tutor, TutorDashboardView, TutorStudentAllocation } from '../../types/lms';
import { loadTutorAllocatedStudents, loadTutorSessions, type TutorSession } from './tutorOperationsRepository';

async function getCurrentTutor(signal: AbortSignal) {
  const client = requireSupabase();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) {
    throw authError;
  }
  const authUserId = auth.user?.id;
  if (!authUserId) {
    throw new Error('Sign in with a tutor account before opening the tutor dashboard.');
  }

  signal.throwIfAborted();
  const profileResult = await client.from('profiles').select('*').eq('auth_user_id', authUserId).abortSignal(signal).single();
  if (profileResult.error) {
    throw profileResult.error;
  }
  const profile = profileResult.data as Profile | null;
  if (!profile || profile.role !== 'tutor') {
    throw new Error('This dashboard is only available to tutor profiles.');
  }

  signal.throwIfAborted();
  const tutorResult = await client.from('tutors').select('*').eq('profile_id', profile.id).abortSignal(signal).single();
  if (tutorResult.error) {
    throw tutorResult.error;
  }
  const tutor = tutorResult.data as Tutor | null;
  if (!tutor) {
    throw new Error('No tutor record is linked to the current profile.');
  }

  return { profile, tutor };
}

export async function loadTutorDashboard(signal = new AbortController().signal): Promise<TutorDashboardView> {
  if (isE2EAuthMockEnabled()) {
    return getE2ETutorDashboard();
  }

  const client = requireSupabase();
  const { profile, tutor } = await getCurrentTutor(signal);
  signal.throwIfAborted();

  const [classesResult, assignmentsResult, allocationsResult, allocatedStudents, sessionsResult] = await Promise.all([
    client.from('classes').select('*').eq('tutor_id', tutor.id).neq('status', 'inactive').order('day_of_week', { ascending: true }).abortSignal(signal),
    client.from('assignments').select('*').eq('created_by', profile.id).order('created_at', { ascending: false }).abortSignal(signal),
    client.from('tutor_student_allocations').select('*').eq('tutor_id', tutor.id).eq('status', 'active').order('created_at', { ascending: false }).abortSignal(signal),
    loadTutorAllocatedStudents(client, signal),
    loadTutorSessions(tutor.id, signal),
  ]);

  signal.throwIfAborted();
  if (classesResult.error) {
    throw classesResult.error;
  }
  if (assignmentsResult.error) {
    throw assignmentsResult.error;
  }
  if (allocationsResult.error) {
    throw allocationsResult.error;
  }

  const classes = (classesResult.data || []) as ClassRecord[];
  const assignments = (assignmentsResult.data || []) as Assignment[];
  const allocations = (allocationsResult.data || []) as TutorStudentAllocation[];
  const assignmentIds = assignments.map((assignment) => assignment.id);

  let submissions: AssignmentSubmission[] = [];
  if (assignmentIds.length) {
    const submissionsResult = await client
      .from('assignment_submissions')
      .select('*, assignment_marking_reviews(submission_id)')
      .limit(1, { referencedTable: 'assignment_marking_reviews' })
      .in('assignment_id', assignmentIds)
      .order('submitted_at', { ascending: false })
      .abortSignal(signal);
    if (submissionsResult.error) {
      throw submissionsResult.error;
    }
    submissions = (submissionsResult.data ?? []).map(withSubmissionPages) as AssignmentSubmission[];
  }

  const assignmentTitleById = new Map(assignments.map((assignment) => [assignment.id, assignment.title]));
  const studentById = new Map(allocatedStudents.map((student) => [student.student_id, student]));
  const studentLabelById = new Map(allocatedStudents.map((student) => [
    student.student_id,
    student.full_name || [student.grade, student.school].filter(Boolean).join(' | ') || student.student_id,
  ]));
  const markedCount = submissions.filter((submission) => submission.status === 'marked').length;
  // assignment-submissions is a private bucket -- resolve the stored path to a
  // short-lived signed URL so the tutor can actually open the file (see
  // src/lib/supabase/storage.ts).
  signal.throwIfAborted();
  const submissionUrlByPath = await resolveSignedUrls(client, 'assignment-submissions', submissions.flatMap((submission) => [
    submission.file_url, ...(submission.additional_files ?? []).map((file) => file.storage_key),
  ]), { onFailure: 'omit', expiresIn: 300 });
  const enrichedSubmissions = submissions.map((submission) => ({
    ...submission,
    assignment_title: assignmentTitleById.get(submission.assignment_id),
    assignment_rubric: assignments.find((assignment) => assignment.id === submission.assignment_id)?.rubric_json || null,
    student_label: studentLabelById.get(submission.student_id),
    file_url: signedStorageHref(submission.file_url, submissionUrlByPath),
    additional_files: (submission.additional_files ?? []).map((file) => ({
      ...file, file_url: signedStorageHref(file.storage_key, submissionUrlByPath),
    })),
  }));
  const markingQueue = enrichedSubmissions.filter((submission) => submission.is_latest !== false && submission.status === 'submitted');
  const sessionRows = normalizeTutorSessions(sessionsResult.sessions);

  return {
    profile: {
      name: profile.full_name,
      email: profile.email,
      subjects: tutor.subjects || [],
      grades: tutor.grades || [],
      status: tutor.status,
    },
    metrics: [
      { label: 'Learners', value: String(allocations.length), helper: 'Active students allocated to you.', tone: 'teal' },
      { label: 'Marking queue', value: String(markingQueue.length), helper: 'Submitted work still needing tutor action.', tone: 'amber' },
      { label: 'Sessions', value: String(sessionRows.length), helper: 'Upcoming or recent session records available.', tone: 'blue' },
      { label: 'Marked', value: String(markedCount), helper: 'Submissions with completed feedback.', tone: 'blue' },
    ],
    classes,
    allocatedStudents: allocations
      .map((allocation) => {
        const student = studentById.get(allocation.student_id);
        return student ? {
          ...student,
          allocation_status: allocation.status,
          focus_notes: allocation.focus_notes,
        } : null;
      })
      .filter(Boolean) as TutorDashboardView['allocatedStudents'],
    assignments,
    submissions: enrichedSubmissions,
    markingQueue,
    sessions: sessionRows,
    learnerProgress: allocations.map((allocation) => {
      const student = studentById.get(allocation.student_id);
      const studentSubmissions = enrichedSubmissions.filter((submission) => submission.student_id === allocation.student_id);
      const markedSubmissions = studentSubmissions.filter((submission) => submission.marks_awarded != null);
      const average = markedSubmissions.length
        ? markedSubmissions.reduce((sum, submission) => sum + Number(submission.marks_awarded || 0), 0) / markedSubmissions.length
        : null;
      return {
        student_id: allocation.student_id,
        student_name: studentLabelById.get(allocation.student_id) || allocation.student_id,
        grade: student?.grade,
        school: student?.school,
        focus_notes: allocation.focus_notes,
        pending_submissions: studentSubmissions.filter((submission) => isNeedsMarking(submission)).length,
        marked_submissions: markedSubmissions.length,
        average_mark: average,
        latest_submission_at: studentSubmissions[0]?.submitted_at || null,
      };
    }),
  };
}

function isNeedsMarking(submission: AssignmentSubmission) {
  return submission.status === 'submitted' || submission.status === 'returned' || submission.marks_awarded == null;
}

function normalizeTutorSessions(sessions: TutorSession[]): TutorDashboardView['sessions'] {
  return [...sessions]
    .sort((left, right) => sessionTime(right) - sessionTime(left))
    .slice(0, 5)
    .map((session) => ({
      id: session.id,
      student_id: session.student_id,
      student_name: session.student_name || session.studentName || 'Student',
      date: session.date,
      start_time: session.start_time || session.startTime,
      end_time: session.end_time || session.endTime,
      status: session.status,
    }));
}

function sessionTime(session: TutorSession) {
  const date = session.date || '';
  const time = session.start_time || session.startTime || '00:00';
  const parsed = Date.parse(`${date}T${String(time).slice(0, 5)}`);
  return Number.isFinite(parsed) ? parsed : 0;
}
