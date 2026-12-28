import { requireSupabase } from '../../lib/supabase/client';
import type { TutorStudentAllocation } from '../../types/lms';

export type AdminTutorStudentAllocation = TutorStudentAllocation & {
  tutor_name?: string;
  tutor_email?: string;
  tutor_hourly_rate?: number | null;
  student_name?: string;
  student_email?: string;
  student_grade?: string | null;
  subject_name?: string | null;
};

export type AdminSubjectOption = {
  id: string;
  name: string;
  grade: string | null;
};

const pageSize = 250;

async function loadPages<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return rows;
  }
}

export type AdminAllocationManagementView = Awaited<ReturnType<typeof loadAdminAllocationManagement>>;

export async function loadAdminTutorRoster() {
  const client = requireSupabase();
  const [tutors, workSummary] = await Promise.all([
    loadPages((from, to) => client.from('tutors')
      .select('*, profiles!tutors_profile_id_fkey(full_name, email, phone)')
      .order('created_at', { ascending: false }).order('id').range(from, to)),
    loadPages((from, to) => client.from('tutor_work_summary').select('*')
      .order('tutor_id').range(from, to)),
  ]);

  return {
    tutors: tutors
      .filter(({ profiles }) => !profiles?.email?.endsWith('@removed.invalid'))
      .map(({ profiles, ...tutor }) => ({
        ...tutor,
        full_name: profiles?.full_name ?? undefined,
        email: profiles?.email ?? undefined,
        phone: profiles?.phone ?? null,
      })),
    workSummary,
  };
}

export async function loadAdminAllocationManagement() {
  const client = requireSupabase();
  const [allocations, students, tutors, subjects] = await Promise.all([
    loadPages((from, to) => client.from('tutor_student_allocations').select('*')
      .order('created_at', { ascending: false }).order('id').range(from, to)),
    loadPages((from, to) => client.from('students')
      .select('id, grade, status, profiles!students_profile_id_fkey(full_name, email)')
      .order('id').range(from, to)),
    loadPages((from, to) => client.from('tutors')
      .select('id, status, approval_status, hourly_rate, profiles!tutors_profile_id_fkey(full_name, email), tutor_vetting_records(status, expires_at)')
      .order('id').range(from, to)),
    loadPages((from, to) => client.from('subjects').select('id, name, grade').order('name').order('grade').order('id').range(from, to)),
  ]);
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const studentById = new Map(students.map((student) => [student.id, student]));
  const tutorById = new Map(tutors.map((tutor) => [tutor.id, tutor]));

  return {
    allocations: allocations.map((allocation): AdminTutorStudentAllocation => {
      const student = studentById.get(allocation.student_id);
      const tutor = tutorById.get(allocation.tutor_id);
      return {
        ...allocation,
        tutor_name: tutor?.profiles?.full_name,
        tutor_email: tutor?.profiles?.email,
        tutor_hourly_rate: tutor?.hourly_rate ?? null,
        student_name: student?.profiles?.full_name,
        student_email: student?.profiles?.email,
        student_grade: student?.grade,
        subject_name: allocation.subject_id ? subjectById.get(allocation.subject_id)?.name ?? null : null,
      };
    }),
    students: students.map(({ profiles, ...student }) => ({ ...student, ...profiles })),
    tutors: tutors.map(({ profiles, tutor_vetting_records: vetting, ...tutor }) => ({
      ...tutor,
      ...profiles,
      eligible: tutor.status === 'active' && tutor.approval_status === 'approved'
        && vetting?.status === 'approved' && vetting.expires_at != null && Date.parse(vetting.expires_at) > Date.now(),
    })),
    subjects,
  };
}
