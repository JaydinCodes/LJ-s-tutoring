import { requireSupabase } from '../../lib/supabase/client';
import { southAfricanDateKey, southAfricanSessionInstant } from '../../lib/utils/format';
import type { ClassEnrollment, ClassRecord, NgoPartner, Profile, RecordStatus, Student, Subject, Tutor } from '../../types/lms';

export type AdminClassRecord = ClassRecord & {
  tutor_name?: string;
  subject_name?: string;
  ngo_partner?: string;
  enrolled_students: Array<Student & { full_name?: string; email?: string; enrollment_status?: RecordStatus }>;
};

export type AdminClassManagementView = {
  classes: AdminClassRecord[];
  students: Array<Student & { full_name?: string; email?: string }>;
  tutors: Array<Tutor & { full_name?: string; email?: string }>;
  subjects: Subject[];
  ngoPartners: NgoPartner[];
};

export async function loadAdminClassManagement(): Promise<AdminClassManagementView> {
  const client = requireSupabase();
  const [classesResult, enrollmentsResult, studentsResult, tutorsResult, subjectsResult, ngoResult] = await Promise.all([
    client.from('classes').select('*').order('created_at', { ascending: false }),
    client.from('class_enrollments').select('*').order('created_at', { ascending: false }),
    client.from('students').select('*').order('created_at', { ascending: false }),
    client.from('tutors').select('*').order('created_at', { ascending: false }),
    client.from('subjects').select('*').order('name', { ascending: true }),
    client.from('ngo_partners').select('*').order('name', { ascending: true }),
  ]);

  for (const result of [classesResult, enrollmentsResult, studentsResult, tutorsResult, subjectsResult, ngoResult]) {
    if (result.error) {
      throw result.error;
    }
  }

  const classes = (classesResult.data || []) as ClassRecord[];
  const enrollments = (enrollmentsResult.data || []) as ClassEnrollment[];
  const students = (studentsResult.data || []) as Student[];
  const tutors = (tutorsResult.data || []) as Tutor[];
  const subjects = (subjectsResult.data || []) as Subject[];
  const ngoPartners = (ngoResult.data || []) as NgoPartner[];
  const profileIds = Array.from(new Set([
    ...students.map((student) => student.profile_id),
    ...tutors.map((tutor) => tutor.profile_id),
  ].filter(Boolean)));
  const profilesResult = profileIds.length
    ? await client.from('profiles').select('*').in('id', profileIds)
    : { data: [], error: null };
  if (profilesResult.error) {
    throw profilesResult.error;
  }

  const profiles = (profilesResult.data || []) as Profile[];
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const studentById = new Map(students.map((student) => [student.id, student]));
  const tutorById = new Map(tutors.map((tutor) => [tutor.id, tutor]));
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const ngoById = new Map(ngoPartners.map((partner) => [partner.id, partner.name]));
  const enrollmentsByClass = new Map<string, ClassEnrollment[]>();

  for (const enrollment of enrollments) {
    const current = enrollmentsByClass.get(enrollment.class_id) || [];
    current.push(enrollment);
    enrollmentsByClass.set(enrollment.class_id, current);
  }

  return {
    classes: classes.map((classRecord) => {
      const tutor = tutorById.get(classRecord.tutor_id);
      return {
        ...classRecord,
        tutor_name: tutor ? profileById.get(tutor.profile_id)?.full_name : undefined,
        subject_name: classRecord.subject_id ? subjectById.get(classRecord.subject_id)?.name : undefined,
        ngo_partner: classRecord.ngo_partner_id ? ngoById.get(classRecord.ngo_partner_id) : undefined,
        enrolled_students: (enrollmentsByClass.get(classRecord.id) || [])
          .map((enrollment) => {
            const student = studentById.get(enrollment.student_id);
            if (!student) {
              return null;
            }
            const profile = profileById.get(student.profile_id);
            return {
              ...student,
              full_name: profile?.full_name,
              email: profile?.email,
              enrollment_status: enrollment.status,
            };
          })
          .filter(Boolean) as AdminClassRecord['enrolled_students'],
      };
    }),
    students: students.map((student) => ({
      ...student,
      full_name: profileById.get(student.profile_id)?.full_name,
      email: profileById.get(student.profile_id)?.email,
    })),
    tutors: tutors.map((tutor) => ({
      ...tutor,
      full_name: profileById.get(tutor.profile_id)?.full_name,
      email: profileById.get(tutor.profile_id)?.email,
    })),
    subjects,
    ngoPartners,
  };
}

export async function loadClassGroupPrices(classId: string) {
  const { data, error } = await requireSupabase().from('class_group_prices').select('*')
    .eq('class_id', classId).order('effective_on', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addClassGroupPrice(input: { classId: string; studentId: string; effectiveOn: string; flatFee: number | null }) {
  const { error } = await requireSupabase().rpc('admin_add_class_group_price', {
    p_class_id: input.classId, p_effective_on: input.effectiveOn,
    p_flat_fee: input.flatFee ?? undefined, p_student_id: input.studentId || undefined,
  });
  if (error?.code === '23505') throw new Error('A fee already starts on that date for this programme or learner.');
  if (error) throw new Error('Could not save the group fee. Check the date, amount and enrolment.');
}

export async function loadUpcomingClassBookings(classId: string) {
  const client = requireSupabase();
  const now = new Date();
  const rows = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.from('sessions')
      .select('id, date, start_time, tutor_id, session_participants(student_id)')
      .eq('class_id', classId).eq('scheduling_status', 'scheduled').eq('status', 'draft')
      .gte('date', southAfricanDateKey(now))
      .order('date').order('start_time').order('id').range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...(data ?? []).filter((row) => southAfricanSessionInstant(row.date, row.start_time) > now.getTime()));
    if (!data || data.length < pageSize) return rows;
  }
}
