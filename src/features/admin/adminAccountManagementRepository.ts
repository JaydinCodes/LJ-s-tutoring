import { FunctionsHttpError } from '@supabase/supabase-js';
import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { requireSupabase } from '../../lib/supabase/client';

export type ManagedAccountRole = 'student' | 'tutor' | 'parent' | 'admin';
export type AccountState = 'active' | 'suspended' | 'unlinked';
export type InvitationState = 'accepted' | 'invited' | 'not_invited' | 'auth_only' | 'contact_only';

export interface ManagedAccountRow {
  key: string;
  source: 'profile' | 'auth' | 'guardian';
  profileId: string | null;
  authUserId: string | null;
  guardianId: string | null;
  fullName: string;
  email: string | null;
  role: ManagedAccountRole | null;
  accountStatus: AccountState;
  invitationStatus: InvitationState;
  invitedAt: string | null;
  lastSignInAt: string | null;
  createdAt: string | null;
  bannedUntil: string | null;
}

export interface AccountDirectoryResponse {
  accounts: ManagedAccountRow[];
  unlinkedProfiles: ManagedAccountRow[];
  unlinkedAuthUsers: ManagedAccountRow[];
}

export interface InviteAccountInput {
  mode: 'invite' | 'create';
  role: ManagedAccountRole;
  fullName: string;
  email: string;
  password?: string;
  profileId?: string;
  guardianId?: string;
}

type AccountOperation =
  | { mode: 'list' }
  | InviteAccountInput
  | { mode: 'link'; profileId: string; authUserId: string }
  | { mode: 'set_status'; profileId: string; status: 'active' | 'suspended' }
  | { mode: 'reset_password_email'; profileId: string }
  | { mode: 'resend_invite'; profileId: string };

async function invoke<T>(body: AccountOperation): Promise<T> {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke<T>('admin-invite-user', { body });
  if (error) throw new Error(await readableFunctionError(error));
  return data as T;
}

export async function loadManagedAccounts(): Promise<AccountDirectoryResponse> {
  if (isE2EAuthMockEnabled()) {
    return { accounts: [], unlinkedProfiles: [], unlinkedAuthUsers: [] };
  }
  const response = await invoke<AccountDirectoryResponse & { ok: boolean }>({ mode: 'list' });
  return {
    accounts: response.accounts ?? [],
    unlinkedProfiles: response.unlinkedProfiles ?? [],
    unlinkedAuthUsers: response.unlinkedAuthUsers ?? [],
  };
}

export function inviteManagedAccount(input: InviteAccountInput) {
  return invoke<{ ok: boolean; profileId: string; userId: string }>(input);
}

export function linkManagedAccount(profileId: string, authUserId: string) {
  return invoke<{ ok: boolean }>({ mode: 'link', profileId, authUserId });
}

export function setManagedAccountStatus(profileId: string, status: 'active' | 'suspended') {
  return invoke<{ ok: boolean }>({ mode: 'set_status', profileId, status });
}

export function sendManagedPasswordReset(profileId: string) {
  return invoke<{ ok: boolean }>({ mode: 'reset_password_email', profileId });
}

export function resendManagedInvitation(profileId: string) {
  return invoke<{ ok: boolean; inviteUrl: string }>({ mode: 'resend_invite', profileId });
}

async function readableFunctionError(error: unknown) {
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.clone().json().catch(() => null) as { error?: string; details?: unknown } | null;
    if (body?.error) return formatErrorCode(body.error);
  }
  return error instanceof Error ? error.message : 'The account operation could not be completed.';
}

function formatErrorCode(code: string) {
  const messages: Record<string, string> = {
    admin_required: 'Administrator access is required.',
    account_suspended: 'This administrator account is suspended.',
    administrator_lockout_forbidden: 'This action would disable the final active administrator.',
    auth_account_already_linked: 'That authentication account is already linked to a profile.',
    duplicate_email: 'An account or profile with this email already exists.',
    external_onboarding_frozen: 'New account invitations are paused in this environment.',
    invite_already_accepted: 'This invitation has already been accepted. Send a password reset email instead.',
    profile_already_linked: 'This profile is already linked to an authentication account.',
    rate_limited: 'Too many account changes were made. Please wait before trying again.',
    self_suspension_forbidden: 'You cannot suspend your own account.',
  };
  return messages[code] ?? code.replace(/_/g, ' ');
}
