import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import { getTechnicalErrorMessage, toUserFacingError } from '../../lib/utils/errors';
import type { RecordStatus, TutorStudentAllocation } from '../../types/lms';

export type AllocationInput = {
  tutorId: string;
  studentId: string;
  subjectId?: string;
  rateOverride?: string;
  status: RecordStatus;
  startDate?: string;
  endDate?: string;
  focusNotes?: string;
};

function parseRateOverride(value?: string) {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const rate = Number(trimmed);
  if (!/^\d*(?:\.\d{1,2})?$/.test(trimmed) || rate > 9_999_999_999.99) {
    throw new Error('Enter a non-negative hourly rate with up to two decimal places.');
  }
  return rate;
}

function allocationError(error: unknown) {
  const messages: Record<string, string> = {
    admin_required: 'Only admins can manage tutor allocations.',
    allocation_changed: 'This allocation changed. Close the editor and reopen it from the refreshed list.',
    allocation_student_inactive: 'Choose an active student.',
    allocation_tutor_inactive: 'Choose an active, approved tutor.',
    invalid_allocation_dates: 'End date must be on or after the start date.',
    invalid_allocation_rate: 'Enter a non-negative hourly rate with up to two decimal places.',
    tutor_vetting_required: 'This tutor needs current safeguarding approval before they can be assigned.',
  };
  const message = getTechnicalErrorMessage(error);
  if (message.includes('tutor_student_allocations_active_subject_idx')) {
    return new Error('This learner already has an active allocation for the same subject with that tutor.');
  }
  if (message.includes('tutor_student_allocations_active_pair_idx')) {
    return new Error('This student already has an active allocation with that tutor.');
  }
  return new Error(messages[message] ?? toUserFacingError(error));
}

async function saveAllocation(input: AllocationInput, previous?: Pick<TutorStudentAllocation, 'id' | 'updated_at'>) {
  if (!input.tutorId || !input.studentId) {
    throw new Error('Choose a student and tutor to continue.');
  }
  try {
    return await callRpc(requireSupabase(), 'admin_save_tutor_allocation', {
      p_student_id: input.studentId,
      p_tutor_id: input.tutorId,
      p_subject_id: input.subjectId || undefined,
      p_rate_override: parseRateOverride(input.rateOverride),
      p_start_date: input.startDate || undefined,
      p_end_date: input.endDate || undefined,
      p_focus_notes: input.focusNotes?.trim() || undefined,
      p_status: input.status,
      p_allocation_id: previous?.id,
      p_expected_updated_at: previous?.updated_at,
    });
  } catch (error) {
    throw allocationError(error);
  }
}

export function assignTutorToStudent(input: AllocationInput) {
  return saveAllocation(input);
}

export function updateTutorStudentAllocation(
  allocation: Pick<TutorStudentAllocation, 'id' | 'updated_at'>,
  input: AllocationInput,
) {
  return saveAllocation(input, allocation);
}

export async function deactivateTutorStudentAllocation(allocationId: string, updatedAt?: string) {
  try {
    return await callRpc(requireSupabase(), 'admin_remove_tutor_allocation', {
      p_allocation_id: allocationId,
      p_expected_updated_at: updatedAt,
    });
  } catch (error) {
    throw allocationError(error);
  }
}
