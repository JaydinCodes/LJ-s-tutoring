import { recordAuditEvent } from '../../lib/audit/auditLog';
import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import type { Guardian, RecordStatus, StudentGuardian } from '../../types/lms';

export interface GuardianInput {
  guardianId?: string;
  profileId?: string;
  fullName: string;
  householdName?: string;
  email?: string;
  phone?: string;
  billingAddress?: string;
  communicationPreference: string;
  notes?: string;
  status: RecordStatus;
}

export interface StudentGuardianInput {
  studentId: string;
  guardianId: string;
  relationshipType: string;
  isPrimary: boolean;
  isBillingRecipient?: boolean;
  canReceiveReports: boolean;
  status: RecordStatus;
}

function optional(value?: string) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function mapGuardianError(error: unknown): Error {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (code === '23505' || /guardians_unique_active_email_idx|guardians_email_key|duplicate key/i.test(message)) {
    return new Error('A guardian with this email address already exists. Search for the existing guardian to edit or link additional learners.');
  }
  return error instanceof Error ? error : new Error(message || 'Could not save guardian record.');
}

function guardianPayload(input: GuardianInput) {
  const fullName = input.fullName.trim();
  if (!fullName) {
    throw new Error('Guardian name is required.');
  }

  return {
    profile_id: optional(input.profileId),
    full_name: fullName,
    household_name: optional(input.householdName),
    email: optional(input.email)?.toLowerCase() ?? null,
    phone: optional(input.phone),
    billing_address: optional(input.billingAddress),
    communication_preference: input.communicationPreference.trim() || 'email',
    notes: optional(input.notes),
    status: input.status,
    updated_at: new Date().toISOString(),
  };
}

export async function createGuardianRecord(input: GuardianInput) {
  const client = requireSupabase();
  const created = await (client.from('guardians') as unknown as {
    insert: (payload: ReturnType<typeof guardianPayload>) => {
      select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> };
    };
  }).insert(guardianPayload(input)).select('*').single();

  if (created.error) {
    throw mapGuardianError(created.error);
  }

  const guardian = created.data as Guardian;
  await recordAuditEvent({
    action: 'guardian.created',
    entityType: 'guardian',
    entityId: guardian.id,
    metadata: {
      profile_id: guardian.profile_id,
      household_name: guardian.household_name,
      status: guardian.status,
      communication_preference: guardian.communication_preference,
    },
  });
  return guardian;
}

export async function updateGuardianRecord(input: GuardianInput & { guardianId: string }) {
  const client = requireSupabase();
  const updated = await (client.from('guardians') as unknown as {
    update: (payload: ReturnType<typeof guardianPayload>) => {
      eq: (column: string, value: string) => { select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> } };
    };
  }).update(guardianPayload(input)).eq('id', input.guardianId).select('*').single();

  if (updated.error) {
    throw mapGuardianError(updated.error);
  }

  const guardian = updated.data as Guardian;
  await recordAuditEvent({
    action: 'guardian.updated',
    entityType: 'guardian',
    entityId: guardian.id,
    metadata: {
      profile_id: guardian.profile_id,
      household_name: guardian.household_name,
      status: guardian.status,
      communication_preference: guardian.communication_preference,
    },
  });
  return guardian;
}

export async function linkGuardianToStudent(input: StudentGuardianInput) {
  const client = requireSupabase();
  if (!input.studentId || !input.guardianId) {
    throw new Error('Choose a student and guardian before linking.');
  }

  const linked = await (client.from('student_guardians') as unknown as {
    upsert: (payload: {
      student_id: string;
      guardian_id: string;
      relationship_type: string;
      is_primary: boolean;
      is_billing_recipient: boolean;
      can_receive_reports: boolean;
      status: RecordStatus;
      updated_at: string;
    }, options: { onConflict: string }) => {
      select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> };
    };
  }).upsert({
    student_id: input.studentId,
    guardian_id: input.guardianId,
    relationship_type: input.relationshipType.trim() || 'guardian',
    is_primary: input.isPrimary,
    is_billing_recipient: Boolean(input.isBillingRecipient),
    can_receive_reports: input.canReceiveReports,
    status: input.status,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'student_id,guardian_id' }).select('*').single();

  if (linked.error) {
    throw linked.error;
  }

  const link = linked.data as StudentGuardian;
  await recordAuditEvent({
    action: 'guardian_access.upserted',
    entityType: 'student_guardian',
    entityId: link.id,
    metadata: {
      student_id: link.student_id,
      guardian_id: link.guardian_id,
      can_receive_reports: link.can_receive_reports,
      is_primary: link.is_primary,
      is_billing_recipient: link.is_billing_recipient,
      status: link.status,
    },
  });
  return link;
}

export async function deactivateGuardianLink(linkId: string) {
  const client = requireSupabase();
  const updated = await (client.from('student_guardians') as unknown as {
    update: (payload: { status: 'inactive'; is_billing_recipient: boolean; updated_at: string }) => {
      eq: (column: string, value: string) => Promise<{ error: Error | null }>;
    };
  }).update({ status: 'inactive', is_billing_recipient: false, updated_at: new Date().toISOString() }).eq('id', linkId);

  if (updated.error) {
    throw updated.error;
  }

  await recordAuditEvent({
    action: 'guardian_access.deactivated',
    entityType: 'student_guardian',
    entityId: linkId,
    metadata: { status: 'inactive' },
  });
}

export async function archiveGuardianRecord(guardianId: string, archive: boolean, reason?: string) {
  const client = requireSupabase();
  try {
    return await callRpc(client, 'archive_guardian_record', {
      p_guardian_id: guardianId,
      p_archive: archive,
      p_reason: optional(reason) ?? undefined,
    });
  } catch (error) {
    throw mapGuardianError(error);
  }
}
