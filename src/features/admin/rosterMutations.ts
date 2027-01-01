import { recordAuditEvent } from '../../lib/audit/auditLog';
import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import type { PaymentArrangement, Profile, RecordStatus, Student, Tutor } from '../../types/lms';

export interface CreateStudentInput {
  authUserId: string;
  fullName: string;
  email: string;
  phone?: string;
  grade?: string;
  school?: string;
  subjects?: string[];
  parentName?: string;
  parentContact?: string;
  ngoPartnerId?: string;
  defaultHourlyRate?: string;
  paymentArrangement?: PaymentArrangement;
  paymentArrangementNotes?: string;
  enrolmentNotes?: string;
  status: RecordStatus;
}

export interface UpdateStudentInput extends Omit<CreateStudentInput, 'authUserId' | 'status'> {
  profileId: string;
  studentId: string;
  status: RecordStatus;
}

export interface CreateTutorInput {
  authUserId: string;
  fullName: string;
  email: string;
  phone?: string;
  subjects: string;
  grades: string;
  hourlyRate?: string;
  status: RecordStatus;
}

export type TutorApprovalStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'changes_requested';

export interface TutorAvailabilitySlotInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  mode: string;
  notes?: string;
}

export interface UpdateTutorInput extends Omit<CreateTutorInput, 'authUserId' | 'status'> {
  profileId: string;
  tutorId: string;
  status: RecordStatus;
  qualificationBand?: string;
  approvalStatus?: TutorApprovalStatus;
  approvalNote?: string;
  groupSessionRate?: string;
}

export type TutorVettingStatus = 'pending' | 'approved' | 'rejected' | 'expired';

export interface RecordTutorVettingInput {
  tutorId: string;
  status: TutorVettingStatus;
  reviewedAt: string;
  expiresAt?: string;
  evidenceReference?: string;
}

async function requireAdminProfile() {
  const client = requireSupabase();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) {
    throw authError;
  }
  const authUserId = auth.user?.id;
  if (!authUserId) {
    throw new Error('Sign in before managing roster records.');
  }

  const result = await client.from('profiles').select('*').eq('auth_user_id', authUserId).single();
  if (result.error) {
    throw result.error;
  }
  const profile = result.data as Profile | null;
  if (!profile || profile.role !== 'admin') {
    throw new Error('Only admins can manage roster records.');
  }

  return profile;
}

function required(value: string, label: string) {
  const next = value.trim();
  if (!next) {
    throw new Error(`${label} is required.`);
  }
  return next;
}

function optional(value?: string) {
  return value?.trim() || null;
}

function listFromCsv(value: string) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseHourlyRate(value?: string) {
  if (!value?.trim()) {
    return null;
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Hourly rate must be a valid non-negative number.');
  }
  return amount;
}

export async function createStudentRecord(input: CreateStudentInput) {
  const client = requireSupabase();
  await requireAdminProfile();

  const profileResult = await (client.from('profiles') as unknown as {
    insert: (row: { auth_user_id: string; full_name: string; email: string; phone: string | null; role: string }) => {
      select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> };
    };
  })
    .insert({
      auth_user_id: required(input.authUserId, 'Auth user ID'),
      full_name: required(input.fullName, 'Student name'),
      email: required(input.email, 'Email'),
      phone: optional(input.phone),
      role: 'student',
    })
    .select('*')
    .single();

  if (profileResult.error) {
    throw profileResult.error;
  }
  const profile = profileResult.data as Profile;

  const studentResult = await (client.from('students') as unknown as {
    insert: (row: {
      profile_id: string;
      grade: string | null;
      school: string | null;
      parent_name: string | null;
      parent_contact: string | null;
      ngo_partner_id: string | null;
      status: RecordStatus;
    }) => { select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> } };
  })
    .insert({
      profile_id: profile.id,
      grade: optional(input.grade),
      school: optional(input.school),
      parent_name: optional(input.parentName),
      parent_contact: optional(input.parentContact),
      ngo_partner_id: optional(input.ngoPartnerId),
      status: input.status,
    })
    .select('*')
    .single();

  if (studentResult.error) {
    throw studentResult.error;
  }
  const student = studentResult.data as Student;
  await recordAuditEvent({
    action: 'user_profile.created',
    entityType: 'profile',
    entityId: profile.id,
    metadata: {
      role: 'student',
      student_id: student.id,
      status: student.status,
      ngo_partner_id: student.ngo_partner_id,
    },
  });
  if (student.ngo_partner_id) {
    await recordAuditEvent({
      action: 'ngo_cohort_access.updated',
      entityType: 'student',
      entityId: student.id,
      metadata: { ngo_partner_id: student.ngo_partner_id, status: student.status },
    });
  }
  return student;
}

function normalizeSubjects(subjects?: string[]) {
  if (!subjects) return undefined;
  return Array.from(new Set(subjects.map((item) => item.trim()).filter(Boolean)));
}

function mapDuplicateEmailError(error: unknown, fallbackLabel: string): Error {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (code === '23505' || /duplicate key|unique/i.test(message)) {
    return new Error(`A ${fallbackLabel} with this email address already exists.`);
  }
  return error instanceof Error ? error : new Error(message || `Could not save ${fallbackLabel}.`);
}

export async function updateStudentRecord(input: UpdateStudentInput) {
  const client = requireSupabase();
  await requireAdminProfile();

  const normalizedEmail = required(input.email, 'Email').toLowerCase();
  const profilePayload = {
    full_name: required(input.fullName, 'Student name'),
    email: normalizedEmail,
    phone: optional(input.phone),
    updated_at: new Date().toISOString(),
  };
  const profileResult = await (client.from('profiles') as unknown as {
    update: (row: typeof profilePayload) => { eq: (column: string, value: string) => Promise<{ data: unknown; error: Error | null }> };
  })
    .update(profilePayload)
    .eq('id', input.profileId);
  if (profileResult.error) {
    throw mapDuplicateEmailError(profileResult.error, 'user profile');
  }

  const subjects = normalizeSubjects(input.subjects);
  const studentPayload: Record<string, unknown> = {
    grade: optional(input.grade),
    school: optional(input.school),
    parent_name: optional(input.parentName),
    parent_contact: optional(input.parentContact),
    ngo_partner_id: optional(input.ngoPartnerId),
    status: input.status,
  };
  if (subjects !== undefined) {
    studentPayload.subjects = subjects;
  }
  if (input.defaultHourlyRate !== undefined) {
    studentPayload.default_hourly_rate = parseHourlyRate(input.defaultHourlyRate);
  }
  if (input.paymentArrangement !== undefined) {
    studentPayload.payment_arrangement = input.paymentArrangement;
  }
  if (input.paymentArrangementNotes !== undefined) {
    studentPayload.payment_arrangement_notes = optional(input.paymentArrangementNotes);
  }
  if (input.enrolmentNotes !== undefined) {
    studentPayload.enrolment_notes = optional(input.enrolmentNotes);
  }

  const studentResult = await (client.from('students') as unknown as {
    update: (row: Record<string, unknown>) => {
      eq: (column: string, value: string) => { select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> } };
    };
  })
    .update(studentPayload)
    .eq('id', input.studentId)
    .select('*')
    .single();

  if (studentResult.error) {
    throw studentResult.error;
  }
  const student = studentResult.data as Student;
  await recordAuditEvent({
    action: 'user_profile.updated',
    entityType: 'profile',
    entityId: input.profileId,
    metadata: {
      role: 'student',
      student_id: student.id,
      status: student.status,
      ngo_partner_id: student.ngo_partner_id,
      default_hourly_rate: student.default_hourly_rate,
      payment_arrangement: student.payment_arrangement,
    },
  });
  await recordAuditEvent({
    action: 'ngo_cohort_access.updated',
    entityType: 'student',
    entityId: student.id,
    metadata: { ngo_partner_id: student.ngo_partner_id, status: student.status },
  });
  return student;
}

export async function archiveStudentProfile(studentId: string, archive: boolean, reason?: string) {
  const client = requireSupabase();
  await requireAdminProfile();
  return callRpc(client, 'archive_student_profile', {
    p_student_id: studentId,
    p_archive: archive,
    p_reason: optional(reason) ?? undefined,
  });
}

export async function createTutorRecord(input: CreateTutorInput) {
  const client = requireSupabase();
  await requireAdminProfile();

  const subjects = listFromCsv(input.subjects);
  const grades = listFromCsv(input.grades);

  const profileResult = await (client.from('profiles') as unknown as {
    insert: (row: { auth_user_id: string; full_name: string; email: string; phone: string | null; role: string }) => {
      select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> };
    };
  })
    .insert({
      auth_user_id: required(input.authUserId, 'Auth user ID'),
      full_name: required(input.fullName, 'Tutor name'),
      email: required(input.email, 'Email'),
      phone: optional(input.phone),
      role: 'tutor',
    })
    .select('*')
    .single();

  if (profileResult.error) {
    throw profileResult.error;
  }
  const profile = profileResult.data as Profile;

  const tutorResult = await (client.from('tutors') as unknown as {
    insert: (row: { profile_id: string; subjects: string[]; grades: string[]; hourly_rate: number | null; status: RecordStatus }) => {
      select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> };
    };
  })
    .insert({
      profile_id: profile.id,
      subjects,
      grades,
      hourly_rate: parseHourlyRate(input.hourlyRate),
      status: input.status,
    })
    .select('*')
    .single();

  if (tutorResult.error) {
    throw tutorResult.error;
  }
  const tutor = tutorResult.data as Tutor;
  await recordAuditEvent({
    action: 'user_profile.created',
    entityType: 'profile',
    entityId: profile.id,
    metadata: {
      role: 'tutor',
      tutor_id: tutor.id,
      status: tutor.status,
      subjects: tutor.subjects,
      grades: tutor.grades,
    },
  });
  return tutor;
}

export async function updateTutorRecord(input: UpdateTutorInput) {
  const client = requireSupabase();
  await requireAdminProfile();
  const groupRate = input.groupSessionRate?.trim();
  if (groupRate && !/^\d{1,10}(?:\.\d{1,2})?$/.test(groupRate)) {
    throw new Error('Enter a non-negative group-session rate with up to two decimal places.');
  }

  const profilePayload = {
    full_name: required(input.fullName, 'Tutor name'),
    email: required(input.email, 'Email'),
    phone: optional(input.phone),
    updated_at: new Date().toISOString(),
  };
  const profileResult = await (client.from('profiles') as unknown as {
    update: (row: typeof profilePayload) => { eq: (column: string, value: string) => Promise<{ data: unknown; error: Error | null }> };
  })
    .update({
      full_name: required(input.fullName, 'Tutor name'),
      email: required(input.email, 'Email'),
      phone: optional(input.phone),
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.profileId);
  if (profileResult.error) {
    throw profileResult.error;
  }

  const parsedSubjects = listFromCsv(input.subjects);
  const parsedGrades = listFromCsv(input.grades);
  const tutorPayload: Record<string, unknown> = {
    subjects: parsedSubjects,
    grades: parsedGrades,
    hourly_rate: parseHourlyRate(input.hourlyRate),
    status: input.status,
  };
  if (input.groupSessionRate !== undefined) {
    tutorPayload.group_session_rate = groupRate ? Number(groupRate) : null;
  }
  if (input.qualificationBand !== undefined) {
    tutorPayload.qualification_band = optional(input.qualificationBand);
  }
  if (input.approvalStatus !== undefined) {
    tutorPayload.approval_status = input.approvalStatus;
  }
  if (input.approvalNote !== undefined) {
    tutorPayload.approval_note = optional(input.approvalNote);
  }
  tutorPayload.qualified_subjects_json = parsedSubjects;

  const tutorResult = await (client.from('tutors') as unknown as {
    update: (row: Record<string, unknown>) => {
      eq: (column: string, value: string) => { select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> } };
    };
  })
    .update(tutorPayload)
    .eq('id', input.tutorId)
    .select('*')
    .single();

  if (tutorResult.error) {
    throw tutorResult.error;
  }
  const tutor = tutorResult.data as Tutor;
  await recordAuditEvent({
    action: 'user_profile.updated',
    entityType: 'profile',
    entityId: input.profileId,
    metadata: {
      role: 'tutor',
      tutor_id: tutor.id,
      status: tutor.status,
      subjects: tutor.subjects,
      grades: tutor.grades,
      hourly_rate: tutor.hourly_rate,
      group_session_rate: tutor.group_session_rate,
      qualification_band: input.qualificationBand ?? null,
    },
  });
  return tutor;
}

export async function adminReplaceTutorAvailability(tutorId: string, slots: TutorAvailabilitySlotInput[]) {
  const client = requireSupabase();
  await requireAdminProfile();
  return callRpc(client, 'admin_replace_tutor_availability', {
    p_tutor_id: tutorId,
    p_slots: slots.map((slot) => ({
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
      mode: slot.mode || 'online',
      notes: slot.notes?.trim() || '',
    })),
  });
}

export async function recordTutorVetting(input: RecordTutorVettingInput) {
  const client = requireSupabase();
  await requireAdminProfile();

  const status = input.status;
  const reviewedAt = required(input.reviewedAt, 'Review date');
  const expiresAt = optional(input.expiresAt);
  const evidenceReference = optional(input.evidenceReference);
  if (status === 'approved' && (!expiresAt || !evidenceReference)) {
    throw new Error('Approved vetting requires an expiry date and restricted-register reference.');
  }

  return callRpc(client, 'record_tutor_vetting', {
    p_tutor_id: input.tutorId,
    p_status: status,
    p_reviewed_at: new Date(reviewedAt).toISOString(),
    p_expires_at: expiresAt ? new Date(`${expiresAt}T23:59:59.999Z`).toISOString() : undefined,
    p_evidence_reference: evidenceReference ?? undefined,
  });
}

async function readTutorDeletionError(error: unknown): Promise<string> {
  const context = (error as { context?: Response })?.context;
  if (context && typeof context.json === 'function') {
    try {
      const body = await context.json() as { error?: unknown; stage?: unknown };
      if (typeof body.error === 'string') {
        return typeof body.stage === 'string' ? `${body.error} (${body.stage})` : body.error;
      }
    } catch {
      // Fall through to the normal Error message.
    }
  }
  return error instanceof Error ? error.message : 'tutor_deletion_failed';
}

export async function deleteTutorAccount(input: { tutorId: string; reason?: string }) {
  const client = requireSupabase();
  await requireAdminProfile();

  const requestId = await callRpc(
    client,
    'request_tutor_deletion',
    { p_tutor_id: input.tutorId, p_reason: input.reason?.trim() || undefined },
  );
  if (!requestId) throw new Error('Could not create the tutor deletion request.');

  const deletionResult = await client.functions.invoke('process-tutor-deletion', {
    body: { requestId },
  });
  if (deletionResult.error) {
    throw new Error(await readTutorDeletionError(deletionResult.error));
  }

  return deletionResult.data;
}
