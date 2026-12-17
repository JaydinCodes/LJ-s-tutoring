// Supabase Edge Function: admin-invite-user
//
// Single-stack migration (ADR-0003), Tier-2 slice 1. Faithful port of the Fastify
// route POST /supabase/admin/users/invite (lms-api/src/routes/supabase-admin.ts).
// It invites or creates a Supabase Auth user and provisions their profile +
// student/tutor record, using the service-role key that only trusted server code
// may hold.
//
// Security: the caller must present a valid Supabase bearer token for an ADMIN
// profile. The function runs with a service-role client, so the caller's
// application role is checked before any privileged work is performed.
//
// Status: deployed, verified (student and tutor create paths, duplicate-email
// rejection, both confirmed live), and the frontend (AdminUsersRoute.tsx) is
// repointed to it. See ./README.md for deploy/verify details. The Fastify
// route stays registered until the broader lms-api retirement.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';

const corsHeaders = {
  // The admin bearer + role check is the real security boundary; CORS can
  // be tightened to the app origins if desired.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const RecordStatusSchema = z.enum(['active', 'inactive', 'pending', 'approved', 'suspended']);
const ManagedRoleSchema = z.enum(['student', 'tutor', 'admin']);

const AdminUserInviteSchema = z
  .object({
    mode: z.enum(['invite', 'create']).default('invite'),
    role: ManagedRoleSchema,
    fullName: z.string().trim().min(1).max(160),
    email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
    phone: z.string().trim().max(40).optional(),
    password: z.string().min(10).max(200).optional(),
    student: z
      .object({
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
      })
      .optional(),
    tutor: z
      .object({
        subjects: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
        grades: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
        hourlyRate: z.number().min(0).max(10000).optional(),
        status: RecordStatusSchema.default('pending'),
      })
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.mode === 'create' && !value.password) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['password'], message: 'password_required_for_create' });
    }
    if (value.role === 'student' && !value.student) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['student'], message: 'student_details_required' });
    }
    if (value.role === 'tutor' && !value.tutor) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['tutor'], message: 'tutor_details_required' });
    }
  });

type InviteInput = z.infer<typeof AdminUserInviteSchema>;

const ResendInviteSchema = z.object({
  mode: z.literal('resend_invite'),
  profileId: z.string().uuid(),
});

const ResetStudentPasswordSchema = z.object({
  mode: z.literal('reset_student_password'),
  profileId: z.string().uuid(),
  password: z.string().min(10).max(200),
});

type ManagedRole = z.infer<typeof ManagedRoleSchema>;

const inviteRedirectSecretByRole: Record<ManagedRole, string> = {
  admin: 'APP_ADMIN_INVITE_REDIRECT_URL',
  tutor: 'APP_TUTOR_INVITE_REDIRECT_URL',
  student: 'APP_STUDENT_INVITE_REDIRECT_URL',
};

function getInviteRedirectUrl(role: ManagedRole): string | undefined {
  // Select the destination before the invitation is issued. This keeps a
  // tutor/student/admin in the correct portal hostname from their first page
  // load. The generic variables remain as a local-development compatibility
  // fallback while each deployed portal gets its own explicit secret.
  return Deno.env.get(inviteRedirectSecretByRole[role])
    || Deno.env.get('APP_INVITE_REDIRECT_URL')
    || Deno.env.get('SUPABASE_INVITE_REDIRECT_URL')
    || undefined;
}

function optionalText(value?: string): string | null {
  return value?.trim() || null;
}

// New accounts are the external-onboarding boundary. Keep it fail-closed while
// production reconciliation, safeguarding evidence, and the pilot controls are
// incomplete. Existing account recovery (resend/reset) remains available.
function isExternalOnboardingEnabled(): boolean {
  return Deno.env.get('EXTERNAL_ONBOARDING_ENABLED') === 'true';
}

function statusForError(message: string): number {
  if (message === 'admin_required') return 403;
  if (message === 'supabase_bearer_required' || message === 'supabase_bearer_invalid') return 401;
  if (message === 'duplicate_email') return 409;
  if (message === 'invite_already_accepted') return 409;
  if (message === 'invite_profile_not_found' || message === 'invite_auth_user_not_found') return 404;
  if (message === 'student_profile_required') return 400;
  if (message === 'external_onboarding_frozen') return 423;
  if (message === 'supabase_admin_not_configured') return 501;
  return 400;
}

Deno.serve(async (req) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    });

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405);
  }

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !serviceRoleKey) {
      return json({ error: 'supabase_admin_not_configured' }, 501);
    }

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return json({ error: 'supabase_bearer_required' }, 401);
    }

    // Service-role client for privileged reads/writes and Auth admin operations.
    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false } });

    // 1) Validate that the caller has an ADMIN profile.
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData.user) {
      return json({ error: 'supabase_bearer_invalid' }, 401);
    }
    const { data: callerProfile } = await admin
      .from('profiles')
      .select('role')
      .eq('auth_user_id', userData.user.id)
      .maybeSingle();
    if ((callerProfile as { role?: string } | null)?.role !== 'admin') {
      return json({ error: 'admin_required' }, 403);
    }
    // 1b) Rate limit: an authenticated admin session must not be able to
    // create accounts in a tight loop.
    // creation. 10 invites / 10 minutes covers real bulk onboarding while
    // blocking a tight loop from a compromised admin session.
    const { data: rateLimitAllowed, error: rateLimitError } = await admin.rpc(
      'check_and_record_edge_function_rate_limit',
      {
        p_subject_id: userData.user.id,
        p_function_name: 'admin-invite-user',
        p_limit: 10,
        p_window_seconds: 10 * 60,
      },
    );
    if (rateLimitError) {
      console.error('rate_limit_check_failed', { functionName: 'admin-invite-user', code: rateLimitError.code });
      return json({ error: 'rate_limiter_unavailable' }, 503);
    }
    if (rateLimitAllowed !== true) {
      return json({ error: 'rate_limited' }, 429);
    }

    // 2) Validate the payload.
    const body = await req.json();
    const reset = ResetStudentPasswordSchema.safeParse(body);
    if (reset.success) {
      const { data: profile, error: profileError } = await admin
        .from('profiles')
        .select('auth_user_id, role')
        .eq('id', reset.data.profileId)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw new Error('invite_profile_not_found');
      if ((profile as { role?: string }).role !== 'student') throw new Error('student_profile_required');
      const authUserId = (profile as { auth_user_id?: string | null }).auth_user_id;
      if (!authUserId) throw new Error('invite_auth_user_not_found');

      const { data: authData, error: authError } = await admin.auth.admin.getUserById(authUserId);
      if (authError || !authData.user) throw new Error('invite_auth_user_not_found');
      const { error: updateError } = await admin.auth.admin.updateUserById(authUserId, {
        password: reset.data.password,
        email_confirm: true,
        app_metadata: {
          ...(authData.user.app_metadata ?? {}),
          require_password_change: true,
        },
      });
      if (updateError) throw new Error(updateError.message);

      return json({ ok: true, mode: 'reset_student_password', profileId: reset.data.profileId, userId: authUserId });
    }

    const resend = ResendInviteSchema.safeParse(body);
    if (resend.success) {
      const { data: profile, error: profileError } = await admin
        .from('profiles')
        .select('auth_user_id, role')
        .eq('id', resend.data.profileId)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw new Error('invite_profile_not_found');

      const roleResult = ManagedRoleSchema.safeParse((profile as { role?: unknown }).role);
      if (!roleResult.success) throw new Error('invite_profile_not_found');
      const authUserId = (profile as { auth_user_id?: string | null }).auth_user_id;
      if (!authUserId) throw new Error('invite_auth_user_not_found');

      const { data: authData, error: authError } = await admin.auth.admin.getUserById(authUserId);
      if (authError || !authData.user?.email) throw new Error('invite_auth_user_not_found');
      if (authData.user.email_confirmed_at) throw new Error('invite_already_accepted');

      // Supabase only emails invitations while creating a new Auth user. A
      // second inviteUserByEmail call for this existing, unaccepted user
      // returns 409. Generate a one-time magic link instead so the admin can
      // copy it to the person and it still lands in their role's portal.
      const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
        type: 'magiclink',
        email: authData.user.email,
        options: { redirectTo: getInviteRedirectUrl(roleResult.data) },
      });
      if (linkError || !linkData.properties.action_link) throw new Error(linkError?.message || 'invite_link_generation_failed');

      return json({
        ok: true,
        mode: 'resend_invite',
        role: roleResult.data,
        profileId: resend.data.profileId,
        userId: authUserId,
        inviteUrl: linkData.properties.action_link,
      });
    }

    const parsed = AdminUserInviteSchema.safeParse(body);
    if (!parsed.success) {
      return json({ error: 'invalid_request', details: parsed.error.flatten() }, 400);
    }
    const input: InviteInput = parsed.data;

    if (!isExternalOnboardingEnabled()) {
      return json({ error: 'external_onboarding_frozen' }, 423);
    }

    // 3) Reject duplicate email (case-insensitive).
    const { data: duplicate } = await admin
      .from('profiles')
      .select('id')
      .ilike('email', input.email)
      .maybeSingle();
    if (duplicate) {
      return json({ error: 'duplicate_email' }, 409);
    }

    // 4) Invite or create the Auth user.
    const userMetadata = { full_name: input.fullName };
    let userId: string | undefined;
    let existingAppMetadata: Record<string, unknown> = {};
    if (input.mode === 'invite') {
      const { data, error } = await admin.auth.admin.inviteUserByEmail(input.email, {
        data: userMetadata,
        // `SUPABASE_*` is reserved by the Edge Functions runtime and cannot
        // be configured as a project secret. Use app-owned variables instead.
        redirectTo: getInviteRedirectUrl(input.role),
      });
      if (error) throw new Error(error.message);
      userId = data.user?.id;
      existingAppMetadata = data.user?.app_metadata ?? {};
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email: input.email,
        password: input.password,
        // A temporary password is delivered by the administrator, not the
        // email-confirmation flow, so it must be usable immediately.
        email_confirm: true,
        user_metadata: userMetadata,
      });
      if (error) throw new Error(error.message);
      userId = data.user?.id;
      existingAppMetadata = data.user?.app_metadata ?? {};
    }
    if (!userId) {
      return json({ error: 'supabase_auth_user_missing' }, 400);
    }

    // 5) Stamp the requested role into server-owned app metadata, preserving
    // provider fields managed by Supabase. raw_user_meta_data is user-editable
    // and must never be an onboarding authorization boundary.
    try {
      const { error: appMetadataError } = await admin.auth.admin.updateUserById(userId, {
        app_metadata: {
          ...existingAppMetadata,
          onboarding_role: input.role,
          // Server-owned metadata lets the portal block student access until
          // the temporary password is replaced. It is never used for roles.
          ...(input.mode === 'create' && input.role === 'student' ? { require_password_change: true } : {}),
        },
      });
      if (appMetadataError) {
        throw new Error('onboarding_role_stamp_failed');
      }

      // 6) Provision profile + operational record; roll back the Auth user on
      // any metadata or database failure.
      const { data: profileRow, error: profileErr } = await admin
        .from('profiles')
        .insert({
          auth_user_id: userId,
          full_name: input.fullName,
          email: input.email,
          phone: optionalText(input.phone),
          role: input.role,
        })
        .select('id')
        .single();
      if (profileErr || !profileRow) {
        throw new Error('profile_insert_failed');
      }
      const profileId = (profileRow as { id: string }).id;

      let studentId: string | undefined;
      if (input.role === 'student') {
        const s = input.student;
        const { data: studentRow, error } = await admin
          .from('students')
          .insert({
            profile_id: profileId,
            grade: optionalText(s?.grade),
            school: optionalText(s?.school),
            subjects: s?.subjects ?? [],
            parent_name: optionalText(s?.parentName),
            parent_contact: optionalText(s?.parentContact),
            ngo_partner_id: s?.ngoPartnerId || null,
            default_hourly_rate: s?.defaultHourlyRate ?? null,
            payment_arrangement: s?.paymentArrangement ?? 'per_session',
            payment_arrangement_notes: optionalText(s?.paymentArrangementNotes),
            enrolment_notes: optionalText(s?.enrolmentNotes),
            status: s?.status ?? 'pending',
          })
          .select('id')
          .single();
        if (error) throw new Error(error.message);
        studentId = (studentRow as { id?: string } | null)?.id;
      } else if (input.role === 'tutor') {
        const t = input.tutor;
        const { error } = await admin.from('tutors').insert({
          profile_id: profileId,
          subjects: t?.subjects ?? [],
          grades: t?.grades ?? [],
          hourly_rate: t?.hourlyRate ?? null,
          status: t?.status ?? 'pending',
        });
        if (error) throw new Error(error.message);
      }

      return json({ ok: true, mode: input.mode, role: input.role, userId, profileId, ...(studentId ? { studentId } : {}) });
    } catch (error) {
      await admin.auth.admin.deleteUser(userId).catch(() => {});
      throw error;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'admin_user_invite_failed';
    return json({ error: message }, statusForError(message));
  }
});
