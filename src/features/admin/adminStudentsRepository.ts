import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { getE2EAdminDashboard } from '../../lib/e2e/mockRoleData';
import { requireSupabase } from '../../lib/supabase/client';
import type { Guardian, NgoPartner, PaymentArrangement, RecordStatus, StudentGuardian, Subject } from '../../types/lms';

export const PAYMENT_ARRANGEMENT_OPTIONS: Array<{ value: PaymentArrangement; label: string }> = [
  { value: 'per_session', label: 'Per session' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'termly', label: 'Termly' },
  { value: 'bursary', label: 'Bursary' },
  { value: 'sponsored', label: 'Sponsored (NGO / Partner)' },
];

export function formatPaymentArrangement(value?: string | null) {
  const match = PAYMENT_ARRANGEMENT_OPTIONS.find((item) => item.value === value);
  return match?.label ?? 'Per session';
}

export interface StudentDirectoryRow {
  student_id: string;
  profile_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  grade: string | null;
  school: string | null;
  subjects: string[];
  parent_name: string | null;
  parent_contact: string | null;
  ngo_partner_id: string | null;
  ngo_partner_name: string | null;
  status: RecordStatus;
  archived_at: string | null;
  created_at: string;
  default_hourly_rate: number | null;
  payment_arrangement: PaymentArrangement | string;
  payment_arrangement_notes: string | null;
  enrolment_notes: string | null;
  active_guardians_count: number;
  billing_guardian_id: string | null;
  billing_guardian_name: string | null;
  billing_guardian_email: string | null;
  billing_guardian_phone: string | null;
  household_name: string | null;
  active_tutors_count: number;
  approved_sessions_count: number;
  present_or_late_count: number;
  attendance_rate: number | null;
  approved_hours: number;
  total_billed: number;
  total_received: number;
  outstanding_balance: number;
  overdue_balance: number;
  invoice_count: number;
  submissions_count: number;
  average_mark: number | null;
}

export interface StudentDirectoryData {
  students: StudentDirectoryRow[];
  guardians: Guardian[];
  studentGuardians: StudentGuardian[];
  ngoPartners: NgoPartner[];
  subjects: Subject[];
}

export async function loadStudentDirectory(): Promise<StudentDirectoryData> {
  if (isE2EAuthMockEnabled()) {
    const mock = getE2EAdminDashboard();
    const ngoById = new Map(mock.ngoPartners.map((n) => [n.id, n]));
    const links: StudentGuardian[] = [];
    const students: StudentDirectoryRow[] = mock.students.map((s) => {
      const ngo = s.ngo_partner_id ? ngoById.get(s.ngo_partner_id) : undefined;
      return {
        student_id: s.id,
        profile_id: s.profile_id,
        full_name: s.full_name ?? s.profile_id,
        email: s.email ?? '',
        phone: s.phone ?? null,
        grade: s.grade ?? null,
        school: s.school ?? null,
        subjects: s.subjects ?? [],
        parent_name: s.parent_name ?? null,
        parent_contact: s.parent_contact ?? null,
        ngo_partner_id: s.ngo_partner_id ?? null,
        ngo_partner_name: ngo?.name ?? null,
        status: s.status,
        archived_at: s.archived_at ?? null,
        created_at: s.created_at,
        default_hourly_rate: s.default_hourly_rate ?? null,
        payment_arrangement: s.payment_arrangement ?? 'per_session',
        payment_arrangement_notes: s.payment_arrangement_notes ?? null,
        enrolment_notes: s.enrolment_notes ?? null,
        active_guardians_count: links.filter((sg) => sg.student_id === s.id && sg.status === 'active').length,
        billing_guardian_id: null,
        billing_guardian_name: s.parent_name ?? null,
        billing_guardian_email: null,
        billing_guardian_phone: s.parent_contact ?? null,
        household_name: null,
        active_tutors_count: 1,
        approved_sessions_count: 0,
        present_or_late_count: 0,
        attendance_rate: null,
        approved_hours: 0,
        total_billed: 0,
        total_received: 0,
        outstanding_balance: 0,
        overdue_balance: 0,
        invoice_count: 0,
        submissions_count: 0,
        average_mark: null,
      };
    });
    return {
      students,
      guardians: mock.guardians,
      studentGuardians: links,
      ngoPartners: mock.ngoPartners,
      subjects: [],
    };
  }

  const client = requireSupabase();
  const [studentsRes, guardiansRes, linksRes, ngoRes, subjectsRes] = await Promise.all([
    client.from('student_directory_summary').select('*').order('full_name', { ascending: true }),
    client.from('guardians').select('*').order('full_name', { ascending: true }),
    client.from('student_guardians').select('*').order('created_at', { ascending: false }),
    client.from('ngo_partners').select('*').order('name', { ascending: true }),
    client.from('subjects').select('*').order('name', { ascending: true }),
  ]);

  for (const res of [studentsRes, guardiansRes, linksRes, ngoRes, subjectsRes]) {
    if (res.error) throw res.error;
  }

  const students = ((studentsRes.data || []) as Array<Record<string, unknown>>).map((row) => ({
    student_id: String(row.student_id),
    profile_id: String(row.profile_id),
    full_name: String(row.full_name ?? ''),
    email: String(row.email ?? ''),
    phone: (row.phone as string | null) ?? null,
    grade: (row.grade as string | null) ?? null,
    school: (row.school as string | null) ?? null,
    subjects: Array.isArray(row.subjects) ? (row.subjects as string[]) : [],
    parent_name: (row.parent_name as string | null) ?? null,
    parent_contact: (row.parent_contact as string | null) ?? null,
    ngo_partner_id: (row.ngo_partner_id as string | null) ?? null,
    ngo_partner_name: (row.ngo_partner_name as string | null) ?? null,
    status: (row.status as RecordStatus) ?? 'pending',
    archived_at: (row.archived_at as string | null) ?? null,
    created_at: String(row.created_at ?? ''),
    default_hourly_rate: row.default_hourly_rate == null ? null : Number(row.default_hourly_rate),
    payment_arrangement: String(row.payment_arrangement ?? 'per_session'),
    payment_arrangement_notes: (row.payment_arrangement_notes as string | null) ?? null,
    enrolment_notes: (row.enrolment_notes as string | null) ?? null,
    active_guardians_count: Number(row.active_guardians_count ?? 0),
    billing_guardian_id: (row.billing_guardian_id as string | null) ?? null,
    billing_guardian_name: (row.billing_guardian_name as string | null) ?? null,
    billing_guardian_email: (row.billing_guardian_email as string | null) ?? null,
    billing_guardian_phone: (row.billing_guardian_phone as string | null) ?? null,
    household_name: (row.household_name as string | null) ?? null,
    active_tutors_count: Number(row.active_tutors_count ?? 0),
    approved_sessions_count: Number(row.approved_sessions_count ?? 0),
    present_or_late_count: Number(row.present_or_late_count ?? 0),
    attendance_rate: row.attendance_rate == null ? null : Number(row.attendance_rate),
    approved_hours: Number(row.approved_hours ?? 0),
    total_billed: Number(row.total_billed ?? 0),
    total_received: Number(row.total_received ?? 0),
    outstanding_balance: Number(row.outstanding_balance ?? 0),
    overdue_balance: Number(row.overdue_balance ?? 0),
    invoice_count: Number(row.invoice_count ?? 0),
    submissions_count: Number(row.submissions_count ?? 0),
    average_mark: row.average_mark == null ? null : Number(row.average_mark),
  }));

  return {
    students,
    guardians: (guardiansRes.data || []) as Guardian[],
    studentGuardians: (linksRes.data || []) as StudentGuardian[],
    ngoPartners: (ngoRes.data || []) as NgoPartner[],
    subjects: (subjectsRes.data || []) as Subject[],
  };
}
