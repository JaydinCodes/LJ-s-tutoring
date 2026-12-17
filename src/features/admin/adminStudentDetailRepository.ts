import { withSubmissionPages } from '../assignments/submissionFiles';
import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { getE2EAdminStudentDetail } from '../../lib/e2e/mockRoleData';
import { requireSupabase } from '../../lib/supabase/client';
import { resolveSignedUrls } from '../../lib/supabase/storage';
import type { Assignment, AssignmentSubmission, Profile, Subject, Tutor, TutorStudentAllocation } from '../../types/lms';

export type AdminStudentAllocation = TutorStudentAllocation & {
  tutor_name?: string;
  tutor_email?: string;
  subject_name?: string;
  tutor_default_rate?: number | null;
};

export type AdminStudentSubmission = AssignmentSubmission & {
  assignment_title: string;
  subject_name: string;
};

export interface AdminStudentSessionRow {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: string;
  attendance_status: string | null;
  topics_covered: string | null;
  tutor_name: string;
  subject_name: string;
}

export interface AdminStudentAttendanceSummary {
  totalApproved: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  attendanceRate: number | null;
  approvedHours: number;
}

export interface AdminStudentChargeRow {
  id: string;
  payment_type: string;
  billed_on: string;
  due_date: string | null;
  amount: number;
  received: number;
  balance: number;
  status: string;
  notes: string | null;
}

export interface AdminStudentInvoiceRow {
  id: string;
  invoice_number: string | null;
  issued_on: string | null;
  due_on: string;
  total: number;
  received: number;
  balance: number;
  status: string;
}

export interface AdminStudentFinanceSummary {
  totalBilled: number;
  totalReceived: number;
  outstandingBalance: number;
  overdueBalance: number;
  charges: AdminStudentChargeRow[];
  invoices: AdminStudentInvoiceRow[];
}

export interface AdminStudentDetailView {
  allocations: AdminStudentAllocation[];
  submissions: AdminStudentSubmission[];
  tutors: Array<Tutor & { full_name?: string; email?: string }>;
  sessions: AdminStudentSessionRow[];
  attendance: AdminStudentAttendanceSummary;
  finance: AdminStudentFinanceSummary;
}

export async function loadAdminStudentDetail(studentId: string): Promise<AdminStudentDetailView> {
  if (isE2EAuthMockEnabled()) {
    return getE2EAdminStudentDetail(studentId);
  }

  const client = requireSupabase();
  const [
    allocationsResult,
    submissionsResult,
    assignmentsResult,
    subjectsResult,
    tutorsResult,
    sessionsResult,
    chargesResult,
    invoicesResult,
  ] = await Promise.all([
    client.from('tutor_student_allocations').select('*').eq('student_id', studentId).order('created_at', { ascending: false }),
    client.from('assignment_submissions').select('*').eq('student_id', studentId).order('submitted_at', { ascending: false }).limit(50),
    client.from('assignments').select('*'),
    client.from('subjects').select('*'),
    client.from('tutors').select('*').order('created_at', { ascending: false }),
    client.from('sessions').select('id, date, start_time, end_time, duration_minutes, status, attendance_status, topics_covered, tutor_id, tutor_student_allocation_id').eq('student_id', studentId).order('date', { ascending: false }).order('start_time', { ascending: false }).limit(50),
    client.from('finance_charges').select('id, payment_type, billed_on, due_date, amount, received, balance, status, notes').eq('student_id', studentId).order('billed_on', { ascending: false }).limit(30),
    client.from('student_invoice_register').select('id, invoice_number, issued_on, due_on, total, received, balance, status').eq('student_id', studentId).order('updated_at', { ascending: false }).limit(30),
  ]);

  for (const result of [
    allocationsResult,
    submissionsResult,
    assignmentsResult,
    subjectsResult,
    tutorsResult,
    sessionsResult,
    chargesResult,
    invoicesResult,
  ]) {
    if (result.error) {
      throw result.error;
    }
  }

  const allocations = (allocationsResult.data || []) as TutorStudentAllocation[];
  const submissions = (submissionsResult.data ?? []).map(withSubmissionPages) as AssignmentSubmission[];
  const assignments = (assignmentsResult.data || []) as Assignment[];
  const subjects = (subjectsResult.data || []) as Subject[];
  const tutors = (tutorsResult.data || []) as Tutor[];
  const rawSessions = (sessionsResult.data || []) as Array<{
    id: string;
    date: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    status: string;
    attendance_status: string | null;
    topics_covered: string | null;
    tutor_id: string;
    tutor_student_allocation_id: string | null;
  }>;
  const rawCharges = (chargesResult.data || []) as Array<Record<string, unknown>>;
  const rawInvoices = (invoicesResult.data || []) as Array<Record<string, unknown>>;

  const profileIds = Array.from(new Set(tutors.map((tutor) => tutor.profile_id).filter(Boolean)));
  const profilesResult = profileIds.length
    ? await client.from('profiles').select('*').in('id', profileIds)
    : { data: [], error: null };
  if (profilesResult.error) {
    throw profilesResult.error;
  }

  const profiles = (profilesResult.data || []) as Profile[];
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const tutorById = new Map(tutors.map((tutor) => [tutor.id, tutor]));
  const allocationById = new Map(allocations.map((allocation) => [allocation.id, allocation]));
  const assignmentById = new Map(assignments.map((assignment) => [assignment.id, assignment]));
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));

  const submissionUrlByPath = await resolveSignedUrls(
    client,
    'assignment-submissions',
    submissions.map((submission) => submission.file_url),
  );

  const sessions: AdminStudentSessionRow[] = rawSessions.map((session) => {
    const tutor = tutorById.get(session.tutor_id);
    const tutorProfile = tutor ? profileById.get(tutor.profile_id) : undefined;
    const alloc = session.tutor_student_allocation_id ? allocationById.get(session.tutor_student_allocation_id) : undefined;
    const subject = alloc?.subject_id ? subjectById.get(alloc.subject_id) : undefined;
    return {
      id: session.id,
      date: session.date,
      start_time: session.start_time,
      end_time: session.end_time,
      duration_minutes: Number(session.duration_minutes ?? 0),
      status: session.status,
      attendance_status: session.attendance_status,
      topics_covered: session.topics_covered,
      tutor_name: tutorProfile?.full_name || 'Assigned tutor',
      subject_name: subject?.name || 'Tutoring',
    };
  });

  const approvedSessions = sessions.filter((s) => s.status === 'approved');
  const presentCount = approvedSessions.filter((s) => (s.attendance_status || 'present') === 'present').length;
  const lateCount = approvedSessions.filter((s) => s.attendance_status === 'late').length;
  const absentCount = approvedSessions.filter((s) => s.attendance_status === 'absent').length;
  const excusedCount = approvedSessions.filter((s) => s.attendance_status === 'excused').length;
  const attendedMinutes = approvedSessions
    .filter((s) => ['present', 'late'].includes(s.attendance_status || 'present'))
    .reduce((sum, s) => sum + s.duration_minutes, 0);

  const attendance: AdminStudentAttendanceSummary = {
    totalApproved: approvedSessions.length,
    presentCount,
    lateCount,
    absentCount,
    excusedCount,
    attendanceRate: approvedSessions.length > 0 ? Math.round(((presentCount + lateCount) / approvedSessions.length) * 1000) / 10 : null,
    approvedHours: Math.round((attendedMinutes / 60) * 100) / 100,
  };

  const charges: AdminStudentChargeRow[] = rawCharges.map((row) => ({
    id: String(row.id ?? ''),
    payment_type: String(row.payment_type ?? 'Tuition'),
    billed_on: String(row.billed_on ?? ''),
    due_date: (row.due_date as string | null) ?? null,
    amount: Number(row.amount ?? 0),
    received: Number(row.received ?? 0),
    balance: Number(row.balance ?? 0),
    status: String(row.status ?? 'pending'),
    notes: (row.notes as string | null) ?? null,
  }));

  const invoices: AdminStudentInvoiceRow[] = rawInvoices.map((row) => ({
    id: String(row.id ?? ''),
    invoice_number: (row.invoice_number as string | null) ?? null,
    issued_on: (row.issued_on as string | null) ?? null,
    due_on: String(row.due_on ?? ''),
    total: Number(row.total ?? 0),
    received: Number(row.received ?? 0),
    balance: Number(row.balance ?? 0),
    status: String(row.status ?? 'draft'),
  }));

  const activeCharges = charges.filter((c) => c.status !== 'voided');
  const finance: AdminStudentFinanceSummary = {
    totalBilled: Math.round(activeCharges.reduce((sum, c) => sum + c.amount, 0) * 100) / 100,
    totalReceived: Math.round(activeCharges.reduce((sum, c) => sum + c.received, 0) * 100) / 100,
    outstandingBalance: Math.round(activeCharges.filter((c) => c.balance > 0).reduce((sum, c) => sum + c.balance, 0) * 100) / 100,
    overdueBalance: Math.round(activeCharges.filter((c) => c.status === 'overdue').reduce((sum, c) => sum + c.balance, 0) * 100) / 100,
    charges,
    invoices,
  };

  return {
    allocations: allocations.map((allocation) => {
      const tutor = tutorById.get(allocation.tutor_id);
      const tutorProfile = tutor ? profileById.get(tutor.profile_id) : undefined;
      const subject = allocation.subject_id ? subjectById.get(allocation.subject_id) : undefined;
      return {
        ...allocation,
        tutor_name: tutorProfile?.full_name,
        tutor_email: tutorProfile?.email,
        subject_name: subject?.name,
        tutor_default_rate: tutor?.hourly_rate ?? null,
      };
    }),
    submissions: submissions.map((submission) => {
      const assignment = assignmentById.get(submission.assignment_id);
      const subject = assignment?.subject_id ? subjectById.get(assignment.subject_id) : undefined;
      return {
        ...submission,
        assignment_title: assignment?.title || submission.assignment_id,
        subject_name: subject?.name || assignment?.subject || 'General',
        file_url: (submission.file_url && submissionUrlByPath.get(submission.file_url)) || submission.file_url,
      };
    }),
    tutors: tutors.map((tutor) => ({
      ...tutor,
      full_name: profileById.get(tutor.profile_id)?.full_name,
      email: profileById.get(tutor.profile_id)?.email,
    })),
    sessions,
    attendance,
    finance,
  };
}
