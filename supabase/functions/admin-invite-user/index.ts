// Supabase Edge Function: admin account management.
// Service-role credentials are read only inside this trusted runtime. Every
// operation first validates the caller's bearer token and active admin profile.

import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ManagedRoleSchema = z.enum(['student', 'tutor', 'parent', 'admin']);
const RecordStatusSchema = z.enum(['active', 'inactive', 'pending', 'approved', 'suspended']);

type ManagedRole = z.infer<typeof ManagedRoleSchema>;

const InviteSchema = z.object({
  mode: z.enum(['invite', 'create']),
  role: ManagedRoleSchema,
  fullName: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  phone: z.string().trim().max(40).optional(),
  password: z.string().min(10).max(200).optional(),
  profileId: z.string().uuid().optional(),
  guardianId: z.string().uuid().optional(),
  student: z.object({
    grade: z.string().trim().max(40).optional(),
    school: z.string().trim().max(180).optional(),
    subjects: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    parentName: z.string().trim().max(160).optional(),
    parentContact: z.string().trim().max(120).optional(),
    ngoPartnerId: z.string().uuid().optional(),
    defaultHourlyRate: z.number().min(0).max(100000).optional(),
    paymentArrangement: z.enum(['per_session', 'monthly', 'termly', 'bursary', 'sponsored']).optional(),
    paymentArrangementNotes: z.string().trim().max(500).optional(),
    enrolmentNotes: z.string().trim().max(500).optional(),
    status: RecordStatusSchema.default('pending'),
  }).optional(),
  tutor: z.object({
    subjects: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
    grades: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    hourlyRate: z.number().min(0).max(10000).optional(),
    status: RecordStatusSchema.default('pending'),
  }).optional(),
}).superRefine((value, context) => {
  if (value.mode === 'create' && !value.password) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['password'], message: 'password_required_for_create' });
  }
  if (value.profileId && value.guardianId) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'choose_profile_or_guardian' });
  }
});

const ListSchema = z.object({ mode: z.literal('list') });
const LinkSchema = z.object({
  mode: z.literal('link'),
  profileId: z.string().uuid(),
  authUserId: z.string().uuid(),
});
const StatusSchema = z.object({
  mode: z.literal('set_status'),
  profileId: z.string().uuid(),
  status: z.enum(['active', 'suspended']),
});
const ResetEmailSchema = z.object({
  mode: z.literal('reset_password_email'),
  profileId: z.string().uuid(),
});
const ResendSchema = z.object({
  mode: z.literal('resend_invite'),
  profileId: z.string().uuid(),
});
const ResetStudentPasswordSchema = z.object({
  mode: z.literal('reset_student_password'),
  profileId: z.string().uuid(),
  password: z.string().min(10).max(200),
});

const inviteRedirectSecretByRole: Record<ManagedRole, string> = {
  admin: 'APP_ADMIN_INVITE_REDIRECT_URL',
  tutor: 'APP_TUTOR_INVITE_REDIRECT_URL',
  student: 'APP_STUDENT_INVITE_REDIRECT_URL',
  parent: 'APP_PARENT_INVITE_REDIRECT_URL',
};

function getInviteRedirectUrl(role: ManagedRole): string | undefined {
  return Deno.env.get(inviteRedirectSecretByRole[role])
    || Deno.env.get('APP_INVITE_REDIRECT_URL')
    || Deno.env.get('SUPABASE_INVITE_REDIRECT_URL')
    || undefined;
}

function optionalText(value?: string): string | null {
  return value?.trim() || null;
}

function isExternalOnboardingEnabled(): boolean {
  return Deno.env.get('EXTERNAL_ONBOARDING_ENABLED') === 'true';
}

function statusForError(message: string): number {
  if (message === 'admin_required' || message === 'account_suspended' || message === 'administrator_lockout_forbidden' || message === 'self_suspension_forbidden') return 403;
  if (message === 'supabase_bearer_required' || message === 'supabase_bearer_invalid') return 401;
  if (message === 'duplicate_email' || message === 'profile_already_linked' || message === 'auth_account_already_linked' || message === 'invite_already_accepted' || message === 'guardian_record_exists') return 409;
  if (message === 'profile_not_found' || message === 'invite_profile_not_found' || message === 'invite_auth_user_not_found' || message === 'guardian_not_found') return 404;
  if (message === 'external_onboarding_frozen') return 423;
  if (message === 'rate_limited') return 429;
  if (message === 'supabase_admin_not_configured') return 501;
  if (message === 'rate_limiter_unavailable') return 503;
  return 400;
}

function isBanned(user?: User | null): boolean {
  const bannedUntil = user?.banned_until;
  return typeof bannedUntil === 'string' && new Date(bannedUntil).getTime() > Date.now();
}

async function listAllAuthUsers(admin: SupabaseClient) {
  const users: User[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    const batch = data.users ?? [];
    users.push(...batch);
    if (batch.length === 0 || users.length >= (data.total ?? users.length) || batch.length < 1000) break;
  }
  return users;
}

async function findAuthUserByEmail(admin: SupabaseClient, email: string) {
  const normalized = email.trim().toLowerCase();
  const users = await listAllAuthUsers(admin);
  return users.find((user) => String(user.email ?? '').trim().toLowerCase() === normalized) ?? null;
}

async function recordAccountAudit(
  admin: SupabaseClient,
  actorUserId: string,
  action: string,
  entityId: string,
  metadata: Record<string, unknown>,
) {
  const { error } = await admin.from('audit_log').insert({
    actor_user_id: actorUserId,
    actor_role: 'admin',
    action,
    entity_type: 'profile',
    entity_id: entityId,
    metadata,
  });
  if (error) console.error('account_audit_write_failed', { action, code: error.code });
}

Deno.serve(async (request) => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'content-type': 'application/json' },
  });

  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !serviceRoleKey) return json({ error: 'supabase_admin_not_configured' }, 501);

    const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return json({ error: 'supabase_bearer_required' }, 401);

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const { data: callerData, error: callerError } = await admin.auth.getUser(token);
    if (callerError || !callerData.user) return json({ error: 'supabase_bearer_invalid' }, 401);

    const { data: callerProfile, error: callerProfileError } = await admin
      .from('profiles')
      .select('id, role, account_status')
      .eq('auth_user_id', callerData.user.id)
      .maybeSingle();
    if (callerProfileError) throw callerProfileError;
    if ((callerProfile as { role?: string } | null)?.role !== 'admin') return json({ error: 'admin_required' }, 403);
    if ((callerProfile as { account_status?: string } | null)?.account_status === 'suspended' || isBanned(callerData.user)) {
      return json({ error: 'account_suspended' }, 403);
    }

    const body = await request.json();
    if (!ListSchema.safeParse(body).success) {
      const { data: allowed, error: rateLimitError } = await admin.rpc('check_and_record_edge_function_rate_limit', {
        p_subject_id: callerData.user.id,
        p_function_name: 'admin-account-management',
        p_limit: 20,
        p_window_seconds: 10 * 60,
      });
      if (rateLimitError) return json({ error: 'rate_limiter_unavailable' }, 503);
      if (allowed !== true) return json({ error: 'rate_limited' }, 429);
    }

    if (ListSchema.safeParse(body).success) {
      const [{ data: profiles, error: profilesError }, { data: guardians, error: guardiansError }] = await Promise.all([
        admin.from('profiles').select('id, auth_user_id, full_name, email, phone, role, account_status, created_at, updated_at').order('full_name'),
        admin.from('guardians').select('id, profile_id, full_name, email, phone, status, created_at').is('profile_id', null).is('archived_at', null).order('full_name'),
      ]);
      if (profilesError) throw profilesError;
      if (guardiansError) throw guardiansError;

      const users = await listAllAuthUsers(admin);
      const userById = new Map(users.map((user) => [String(user.id), user]));
      const linkedAuthIds = new Set((profiles ?? []).map((profile) => String((profile as { auth_user_id?: string }).auth_user_id ?? '')).filter(Boolean));

      const profileRows = (profiles ?? []).map((profileValue) => {
        const profile = profileValue as Record<string, unknown>;
        const authUserId = profile.auth_user_id ? String(profile.auth_user_id) : null;
        const user = authUserId ? userById.get(authUserId) : null;
        const parsedRole = ManagedRoleSchema.safeParse(profile.role);
        const accepted = Boolean(user?.last_sign_in_at || user?.email_confirmed_at);
        return {
          key: `profile:${String(profile.id)}`,
          source: 'profile',
          profileId: String(profile.id),
          authUserId,
          guardianId: null,
          fullName: String(profile.full_name ?? ''),
          email: profile.email ? String(profile.email) : user?.email ? String(user.email) : null,
          role: parsedRole.success ? parsedRole.data : null,
          accountStatus: authUserId ? (profile.account_status === 'suspended' || isBanned(user) ? 'suspended' : 'active') : 'unlinked',
          invitationStatus: !authUserId ? 'not_invited' : accepted ? 'accepted' : 'invited',
          invitedAt: user?.invited_at ? String(user.invited_at) : null,
          lastSignInAt: user?.last_sign_in_at ? String(user.last_sign_in_at) : null,
          createdAt: String(profile.created_at ?? user?.created_at ?? ''),
          bannedUntil: user?.banned_until ? String(user.banned_until) : null,
        };
      });

      const authOnlyRows = users.filter((user) => !linkedAuthIds.has(String(user.id))).map((user) => {
        const metadata = (user.app_metadata ?? {}) as Record<string, unknown>;
        const role = ManagedRoleSchema.safeParse(metadata.onboarding_role);
        return {
          key: `auth:${String(user.id)}`,
          source: 'auth',
          profileId: null,
          authUserId: String(user.id),
          guardianId: null,
          fullName: String((user.user_metadata as Record<string, unknown> | undefined)?.full_name ?? user.email ?? 'Unlinked Auth account'),
          email: user.email ? String(user.email) : null,
          role: role.success ? role.data : null,
          accountStatus: 'unlinked',
          invitationStatus: 'auth_only',
          invitedAt: user.invited_at ? String(user.invited_at) : null,
          lastSignInAt: user.last_sign_in_at ? String(user.last_sign_in_at) : null,
          createdAt: user.created_at ? String(user.created_at) : null,
          bannedUntil: user.banned_until ? String(user.banned_until) : null,
        };
      });

      const profileEmails = new Set(profileRows.map((row) => String(row.email ?? '').toLowerCase()));
      const guardianRows = (guardians ?? []).filter((row) => !profileEmails.has(String((row as { email?: string }).email ?? '').toLowerCase())).map((guardianValue) => {
        const guardian = guardianValue as Record<string, unknown>;
        return {
          key: `guardian:${String(guardian.id)}`,
          source: 'guardian',
          profileId: null,
          authUserId: null,
          guardianId: String(guardian.id),
          fullName: String(guardian.full_name ?? ''),
          email: guardian.email ? String(guardian.email) : null,
          role: 'parent',
          accountStatus: 'unlinked',
          invitationStatus: 'contact_only',
          invitedAt: null,
          lastSignInAt: null,
          createdAt: guardian.created_at ? String(guardian.created_at) : null,
          bannedUntil: null,
        };
      });

      const accounts = [...profileRows, ...authOnlyRows, ...guardianRows].sort((a, b) => String(a.fullName).localeCompare(String(b.fullName)) || String(a.email ?? '').localeCompare(String(b.email ?? '')));
      const unlinkedProfiles = profileRows.filter((row) => !row.authUserId);
      const unlinkedAuthUsers = authOnlyRows;
      return json({ ok: true, accounts, unlinkedProfiles, unlinkedAuthUsers });
    }

    const statusInput = StatusSchema.safeParse(body);
    if (statusInput.success) {
      const { data: target, error: targetError } = await admin.from('profiles').select('id, auth_user_id, role, full_name, account_status').eq('id', statusInput.data.profileId).maybeSingle();
      if (targetError) throw targetError;
      if (!target) throw new Error('profile_not_found');
      const authUserId = (target as { auth_user_id?: string | null }).auth_user_id;
      if (!authUserId) throw new Error('invite_auth_user_not_found');
      if (statusInput.data.status === 'suspended' && authUserId === callerData.user.id) throw new Error('self_suspension_forbidden');

      if (statusInput.data.status === 'suspended' && (target as { role?: string }).role === 'admin') {
        const { data: otherAdmins, error: adminsError } = await admin.from('profiles').select('auth_user_id').eq('role', 'admin').eq('account_status', 'active').neq('id', statusInput.data.profileId).not('auth_user_id', 'is', null);
        if (adminsError) throw adminsError;
        const usable = await Promise.all((otherAdmins ?? []).map(async (candidate) => {
          const result = await admin.auth.admin.getUserById(String((candidate as { auth_user_id: string }).auth_user_id));
          const user = result.data.user;
          return Boolean(user && (user.email_confirmed_at || user.last_sign_in_at) && !isBanned(user));
        }));
        if (!usable.some(Boolean)) throw new Error('administrator_lockout_forbidden');
      }

      if (statusInput.data.status === 'active') {
        const { error } = await admin.auth.admin.updateUserById(authUserId, { ban_duration: 'none' });
        if (error) throw new Error(error.message);
      }
      const previousStatus = (target as { account_status?: string }).account_status ?? 'active';
      const { error: updateProfileError } = await admin.from('profiles').update({ account_status: statusInput.data.status, updated_at: new Date().toISOString() }).eq('id', target.id);
      if (updateProfileError) throw updateProfileError;
      if ((target as { role?: string }).role === 'parent') {
        await admin.from('guardians').update({ status: statusInput.data.status, updated_at: new Date().toISOString() }).eq('profile_id', target.id);
      }
      if (statusInput.data.status === 'suspended') {
        const { error } = await admin.auth.admin.updateUserById(authUserId, { ban_duration: '876000h' });
        if (error) throw new Error(error.message);
      }
      await recordAccountAudit(admin, callerData.user.id, statusInput.data.status === 'active' ? 'account.activated' : 'account.suspended', target.id, { previousStatus, nextStatus: statusInput.data.status });
      return json({ ok: true, mode: 'set_status', profileId: target.id, status: statusInput.data.status });
    }

    const resetEmail = ResetEmailSchema.safeParse(body);
    if (resetEmail.success) {
      const { data: target, error } = await admin.from('profiles').select('id, auth_user_id, email, role').eq('id', resetEmail.data.profileId).maybeSingle();
      if (error) throw error;
      if (!target || !(target as { auth_user_id?: string | null }).auth_user_id) throw new Error('invite_auth_user_not_found');
      const role = ManagedRoleSchema.safeParse((target as { role?: unknown }).role);
      if (!role.success) throw new Error('invalid_profile_role');
      const { error: resetError } = await admin.auth.resetPasswordForEmail(String((target as { email: string }).email), { redirectTo: getInviteRedirectUrl(role.data) });
      if (resetError) throw new Error(resetError.message);
      await recordAccountAudit(admin, callerData.user.id, 'account.password_reset_email_sent', String(target.id), { role: role.data });
      return json({ ok: true, mode: 'reset_password_email', profileId: target.id });
    }

    const resetStudent = ResetStudentPasswordSchema.safeParse(body);
    if (resetStudent.success) {
      const { data: profile, error } = await admin.from('profiles').select('id, auth_user_id, role').eq('id', resetStudent.data.profileId).maybeSingle();
      if (error) throw error;
      if (!profile || (profile as { role?: string }).role !== 'student') throw new Error('student_profile_required');
      const authUserId = (profile as { auth_user_id?: string | null }).auth_user_id;
      if (!authUserId) throw new Error('invite_auth_user_not_found');
      const { data: authData, error: authError } = await admin.auth.admin.getUserById(authUserId);
      if (authError || !authData.user) throw new Error('invite_auth_user_not_found');
      const { error: updateError } = await admin.auth.admin.updateUserById(authUserId, {
        password: resetStudent.data.password,
        email_confirm: true,
        app_metadata: { ...(authData.user.app_metadata ?? {}), require_password_change: true },
      });
      if (updateError) throw new Error(updateError.message);
      await recordAccountAudit(admin, callerData.user.id, 'account.temporary_password_reset', profile.id, { role: 'student' });
      return json({ ok: true, mode: 'reset_student_password', profileId: profile.id, userId: authUserId });
    }

    const resend = ResendSchema.safeParse(body);
    if (resend.success) {
      const { data: profile, error } = await admin.from('profiles').select('id, auth_user_id, role').eq('id', resend.data.profileId).maybeSingle();
      if (error) throw error;
      if (!profile) throw new Error('invite_profile_not_found');
      const role = ManagedRoleSchema.safeParse((profile as { role?: unknown }).role);
      const authUserId = (profile as { auth_user_id?: string | null }).auth_user_id;
      if (!role.success || !authUserId) throw new Error('invite_auth_user_not_found');
      const { data: authData, error: authError } = await admin.auth.admin.getUserById(authUserId);
      if (authError || !authData.user?.email) throw new Error('invite_auth_user_not_found');
      if (authData.user.email_confirmed_at || authData.user.last_sign_in_at) throw new Error('invite_already_accepted');
      const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email: authData.user.email, options: { redirectTo: getInviteRedirectUrl(role.data) } });
      if (linkError || !linkData.properties.action_link) throw new Error(linkError?.message || 'invite_link_generation_failed');
      await recordAccountAudit(admin, callerData.user.id, 'account.invitation_resent', profile.id, { role: role.data });
      const onboardingNotice = await admin.rpc('enqueue_account_onboarding_communication', {
        p_profile_id: profile.id,
        p_event_type: 'account.invitation_resent',
        p_role: role.data,
        p_request_id: crypto.randomUUID(),
      });
      if (onboardingNotice.error) {
        console.error('account_onboarding_notice_failed', { event: 'account.invitation_resent', code: onboardingNotice.error.code });
      }
      return json({ ok: true, mode: 'resend_invite', role: role.data, profileId: profile.id, userId: authUserId, inviteUrl: linkData.properties.action_link });
    }

    const link = LinkSchema.safeParse(body);
    if (link.success) {
      const { data: profile, error: profileError } = await admin.from('profiles').select('id, auth_user_id, email, role, full_name').eq('id', link.data.profileId).maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw new Error('profile_not_found');
      if ((profile as { auth_user_id?: string | null }).auth_user_id) throw new Error('profile_already_linked');
      const { data: linkedProfile } = await admin.from('profiles').select('id').eq('auth_user_id', link.data.authUserId).maybeSingle();
      if (linkedProfile) throw new Error('auth_account_already_linked');
      const { data: authData, error: authError } = await admin.auth.admin.getUserById(link.data.authUserId);
      if (authError || !authData.user?.email) throw new Error('invite_auth_user_not_found');
      if (String(authData.user.email).toLowerCase() !== String((profile as { email: string }).email).toLowerCase()) throw new Error('account_email_mismatch');
      const role = ManagedRoleSchema.safeParse((profile as { role?: unknown }).role);
      if (!role.success) throw new Error('invalid_profile_role');
      const { error: metadataError } = await admin.auth.admin.updateUserById(authData.user.id, { app_metadata: { ...(authData.user.app_metadata ?? {}), onboarding_role: role.data } });
      if (metadataError) throw new Error(metadataError.message);
      const { error: updateError } = await admin.from('profiles').update({ auth_user_id: authData.user.id, account_status: 'active', updated_at: new Date().toISOString() }).eq('id', link.data.profileId);
      if (updateError) throw updateError;
      if (role.data === 'parent') await admin.from('guardians').update({ profile_id: profile.id, status: 'active', updated_at: new Date().toISOString() }).is('profile_id', null).eq('email', String(profile.email));
      await recordAccountAudit(admin, callerData.user.id, 'account.auth_linked', profile.id, { role: role.data, auth_user_id: authData.user.id });
      return json({ ok: true, mode: 'link', profileId: profile.id, userId: authData.user.id });
    }

    const invite = InviteSchema.safeParse(body);
    if (!invite.success) return json({ error: 'invalid_request', details: invite.error.flatten() }, 400);
    const input = invite.data;
    if (!isExternalOnboardingEnabled()) return json({ error: 'external_onboarding_frozen' }, 423);

    let existingProfile: Record<string, unknown> | null = null;
    if (input.profileId) {
      const { data, error } = await admin.from('profiles').select('id, auth_user_id, email, role, full_name').eq('id', input.profileId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('profile_not_found');
      existingProfile = data as Record<string, unknown>;
      if (existingProfile.auth_user_id) throw new Error('profile_already_linked');
      if (existingProfile.role !== input.role || String(existingProfile.email).toLowerCase() !== input.email) throw new Error('profile_details_mismatch');
    }

    let guardian: Record<string, unknown> | null = null;
    if (input.guardianId) {
      const { data, error } = await admin.from('guardians').select('*').eq('id', input.guardianId).maybeSingle();
      if (error) throw error;
      if (!data || data.profile_id) throw new Error('guardian_not_found');
      guardian = data as Record<string, unknown>;
      if (input.role !== 'parent' || String(guardian.email ?? '').toLowerCase() !== input.email) throw new Error('guardian_details_mismatch');
    }

    const { data: duplicateProfile } = await admin.from('profiles').select('id').ilike('email', input.email).neq('id', input.profileId ?? '00000000-0000-0000-0000-000000000000').maybeSingle();
    if (duplicateProfile) return json({ error: 'duplicate_email' }, 409);
    const duplicateAuth = await findAuthUserByEmail(admin, input.email);
    if (duplicateAuth) return json({ error: 'duplicate_email' }, 409);
    if (input.role === 'parent' && !input.guardianId) {
      const { data: existingGuardian } = await admin.from('guardians').select('id').ilike('email', input.email).maybeSingle();
      if (existingGuardian) throw new Error('guardian_record_exists');
    }

    const userMetadata = { full_name: existingProfile?.full_name ? String(existingProfile.full_name) : input.fullName };
    const authResult = input.mode === 'invite'
      ? await admin.auth.admin.inviteUserByEmail(input.email, { data: userMetadata, redirectTo: getInviteRedirectUrl(input.role) })
      : await admin.auth.admin.createUser({ email: input.email, password: input.password, email_confirm: true, user_metadata: userMetadata });
    if (authResult.error) throw new Error(authResult.error.message);
    const userId = authResult.data.user?.id;
    if (!userId) throw new Error('supabase_auth_user_missing');

    try {
      const metadataError = await admin.auth.admin.updateUserById(userId, {
        app_metadata: {
          ...(authResult.data.user?.app_metadata ?? {}),
          onboarding_role: input.role,
          ...(input.mode === 'create' ? { require_password_change: true } : {}),
        },
      });
      if (metadataError.error) throw new Error('onboarding_role_stamp_failed');

      let profileId = existingProfile ? String(existingProfile.id) : '';
      if (existingProfile) {
        const { error } = await admin.from('profiles').update({ auth_user_id: userId, account_status: 'active', updated_at: new Date().toISOString() }).eq('id', profileId);
        if (error) throw error;
      } else {
        const { data, error } = await admin.from('profiles').insert({
          auth_user_id: userId,
          full_name: input.fullName,
          email: input.email,
          phone: optionalText(input.phone),
          role: input.role,
          account_status: 'active',
        }).select('id').single();
        if (error || !data) throw new Error('profile_insert_failed');
        profileId = String(data.id);
      }

      let studentId: string | undefined;
      if (input.role === 'student') {
        const { data: existingStudent } = await admin.from('students').select('id').eq('profile_id', profileId).maybeSingle();
        if (!existingStudent) {
          const { data, error } = await admin.from('students').insert({
            profile_id: profileId,
            grade: optionalText(input.student?.grade),
            school: optionalText(input.student?.school),
            subjects: input.student?.subjects ?? [],
            parent_name: optionalText(input.student?.parentName),
            parent_contact: optionalText(input.student?.parentContact),
            ngo_partner_id: input.student?.ngoPartnerId ?? null,
            default_hourly_rate: input.student?.defaultHourlyRate ?? null,
            payment_arrangement: input.student?.paymentArrangement ?? 'per_session',
            payment_arrangement_notes: optionalText(input.student?.paymentArrangementNotes),
            enrolment_notes: optionalText(input.student?.enrolmentNotes),
            status: input.student?.status ?? 'pending',
          }).select('id').single();
          if (error || !data) throw new Error(error?.message ?? 'student_insert_failed');
          studentId = String(data.id);
        } else studentId = String(existingStudent.id);
      }

      if (input.role === 'tutor') {
        const { data: existingTutor } = await admin.from('tutors').select('id').eq('profile_id', profileId).maybeSingle();
        if (!existingTutor) {
          const { error } = await admin.from('tutors').insert({
            profile_id: profileId,
            subjects: input.tutor?.subjects ?? [],
            grades: input.tutor?.grades ?? [],
            hourly_rate: input.tutor?.hourlyRate ?? null,
            status: input.tutor?.status ?? 'pending',
          });
          if (error) throw new Error(error.message);
        }
      }

      if (input.role === 'parent') {
        if (guardian) {
          const { error } = await admin.from('guardians').update({ profile_id: profileId, full_name: input.fullName, email: input.email, phone: optionalText(input.phone), status: 'active', updated_at: new Date().toISOString() }).eq('id', String(guardian.id));
          if (error) throw error;
        } else {
          const { error } = await admin.from('guardians').insert({
            profile_id: profileId,
            full_name: input.fullName,
            email: input.email,
            phone: optionalText(input.phone),
            status: 'active',
          });
          if (error) throw new Error(error.message);
        }
      }

      await recordAccountAudit(admin, callerData.user.id, input.mode === 'invite' ? 'account.invited' : 'account.created', profileId, { role: input.role, mode: input.mode, auth_user_id: userId });
      const onboardingEvent = input.mode === 'invite' ? 'account.invited' : 'account.created';
      const onboardingNotice = await admin.rpc('enqueue_account_onboarding_communication', {
        p_profile_id: profileId,
        p_event_type: onboardingEvent,
        p_role: input.role,
        p_request_id: crypto.randomUUID(),
      });
      if (onboardingNotice.error) {
        console.error('account_onboarding_notice_failed', { event: onboardingEvent, code: onboardingNotice.error.code });
      }
      return json({ ok: true, mode: input.mode, role: input.role, userId, profileId, ...(studentId ? { studentId } : {}) });
    } catch (error) {
      if (existingProfile) {
        await admin.from('profiles').update({ auth_user_id: null, updated_at: new Date().toISOString() }).eq('id', String(existingProfile.id)).eq('auth_user_id', userId);
      }
      await admin.auth.admin.deleteUser(userId).catch(() => {});
      throw error;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'admin_account_operation_failed';
    return json({ error: message }, statusForError(message));
  }
});
