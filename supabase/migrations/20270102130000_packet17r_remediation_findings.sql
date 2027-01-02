-- Project Odysseus Packet 17R Remediation — Findings 17R.1, 17R.2, 17R.3 & Bounce Recovery
--
-- Forward-only migration addressing post-PR #175 security and reliability review findings:
--   - Finding 17R.1 (High): Calculate SAST-safe reminder send timestamps inside the
--     permitted daytime window so late-night/end-of-day deadlines (e.g. 23:59 SAST)
--     move cleanly to an earlier daytime slot instead of having 0 scheduling opportunities.
--   - Finding 17R.2 (High — Privacy): Explicitly separate guardian communication permissions:
--       * Financial (`invoice`, `receipt`, `payment_reminder`) -> designated `is_billing_recipient` ONLY
--         (NEVER falls back to an academic-report guardian or to a minor learner when guardians exist).
--       * Academic progress (`progress_report`) -> `can_receive_reports` ONLY.
--       * Operational (`session`, `assignment`, `allocation`) -> explicit
--         `can_receive_operational_notices` (inheriting `can_receive_reports` when unset).
--       * Sensitive interventions (`escalation`) -> explicit `can_receive_sensitive_notices` ONLY
--         (default false; never inherited).
--   - Finding 17R.3 (Medium): Cancel superseded pending `session.rescheduled` notices on
--     repeated reschedules (e.g. 09:00 -> 11:00 -> 13:00), assign per-reschedule sequence keys,
--     and validate the current scheduled slot before dispatch in `communication_invalidation_reason`.
--   - Bounce recovery (17R.4 support): Refresh the currently authorised recipient contact
--     on `retry_communication_message` so correcting a bounced/invalid email recovers cleanly.

begin;

-- ============================================================================
-- 1. Finding 17R.2: Explicit guardian communication permission separation
-- ============================================================================

alter table public.student_guardians
  add column if not exists can_receive_operational_notices boolean default null,
  add column if not exists can_receive_sensitive_notices boolean not null default false;

comment on column public.student_guardians.is_billing_recipient is
  'Designated billing recipient authorised exclusively for invoices, payment receipts, and overdue payment notices.';
comment on column public.student_guardians.can_receive_reports is
  'Authorised academic guardian permitted to receive academic progress reports.';
comment on column public.student_guardians.can_receive_operational_notices is
  'Approved operational contact for tutoring session, assignment, and allocation notices. When null, inherits can_receive_reports.';
comment on column public.student_guardians.can_receive_sensitive_notices is
  'Explicitly authorised recipient for sensitive learner-risk, disciplinary, or escalation interventions (default false).';

alter table public.communication_templates
  drop constraint if exists communication_templates_category_check;
alter table public.communication_templates
  add constraint communication_templates_category_check
  check (category in (
    'invoice', 'receipt', 'payment_reminder', 'general',
    'onboarding', 'allocation', 'session', 'assignment',
    'progress_report', 'operational_alert', 'escalation'
  ));

alter table public.communication_messages
  drop constraint if exists communication_messages_category_check;
alter table public.communication_messages
  add constraint communication_messages_category_check
  check (category in (
    'invoice', 'receipt', 'payment_reminder', 'general',
    'onboarding', 'allocation', 'session', 'assignment',
    'progress_report', 'operational_alert', 'escalation'
  ));

-- Single authoritative guardian permission check used across queueing,
-- pre-dispatch validation, manual retry, and link-change cancellation.
create or replace function private.guardian_authorized_for_category(
  p_link public.student_guardians,
  p_category text
)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_link.status <> 'active' then
    return false;
  end if;

  if p_category in ('invoice', 'receipt', 'payment_reminder') then
    -- Financial notices are strictly restricted to the designated billing recipient.
    return coalesce(p_link.is_billing_recipient, false);
  elsif p_category = 'progress_report' then
    -- Academic progress reports require explicit report permission.
    return coalesce(p_link.can_receive_reports, false);
  elsif p_category in ('session', 'assignment', 'allocation') then
    -- Operational notices use explicit operational contact permission,
    -- inheriting can_receive_reports only when unset.
    return coalesce(p_link.can_receive_operational_notices, p_link.can_receive_reports, false);
  elsif p_category = 'escalation' then
    -- Sensitive interventions require explicit opt-in authorisation.
    return coalesce(p_link.can_receive_sensitive_notices, false);
  elsif p_category = 'general' then
    return coalesce(p_link.can_receive_operational_notices, p_link.can_receive_reports, false)
      or coalesce(p_link.can_receive_reports, false);
  end if;

  return false;
end;
$$;

revoke all on function private.guardian_authorized_for_category(public.student_guardians, text)
  from public, anon, authenticated, service_role;

-- Update communication_clients view so administrators can see both the
-- primary academic/operational contact AND whether a designated billing
-- recipient is configured.
drop view if exists public.communication_clients;
create view public.communication_clients with (security_invoker = true) as
select
  s.id as student_id,
  s.profile_id,
  s.organization_id,
  p.full_name as student_name,
  coalesce(primary_guardian.full_name, p.full_name) as recipient_name,
  primary_guardian.id as guardian_id,
  coalesce(primary_guardian.email, p.email) as email,
  coalesce(primary_guardian.phone, p.phone) as phone,
  coalesce(cp.email_enabled,
    case when primary_guardian.id is null then true
         else lower(primary_guardian.communication_preference) in ('email', 'both') end) as email_enabled,
  coalesce(cp.whatsapp_enabled,
    case when primary_guardian.id is null then false
         else lower(primary_guardian.communication_preference) in ('whatsapp', 'both') end) as whatsapp_enabled,
  coalesce(cp.payment_reminders_enabled, true) as payment_reminders_enabled,
  coalesce(cp.session_reminders_enabled, true) as session_reminders_enabled,
  coalesce(cp.academic_updates_enabled, true) as academic_updates_enabled,
  coalesce(cp.marketing_opt_in, false) as marketing_opt_in,
  cp.updated_at as preferences_updated_at,
  private.is_valid_communication_email(coalesce(primary_guardian.email, p.email)) as email_valid,
  (private.normalize_whatsapp_phone(coalesce(primary_guardian.phone, p.phone)) is not null) as phone_valid,
  (primary_guardian.id is not null) as has_authorized_guardian,
  billing_guardian.id as billing_guardian_id,
  (billing_guardian.id is not null) as has_billing_recipient
from public.students s
join public.profiles p on p.id = s.profile_id
left join public.communication_preferences cp on cp.student_id = s.id
left join lateral (
  select g.*
  from public.student_guardians sg
  join public.guardians g on g.id = sg.guardian_id
  left join public.profiles gp on gp.id = g.profile_id
  where sg.student_id = s.id
    and sg.status = 'active'
    and g.status = 'active'
    and g.archived_at is null
    and (gp.id is null or gp.account_status = 'active')
    and (coalesce(sg.can_receive_operational_notices, sg.can_receive_reports, false) or sg.can_receive_reports)
  order by sg.is_primary desc, sg.created_at, sg.id
  limit 1
) primary_guardian on true
left join lateral (
  select g.id
  from public.student_guardians sg
  join public.guardians g on g.id = sg.guardian_id
  left join public.profiles gp on gp.id = g.profile_id
  where sg.student_id = s.id
    and sg.status = 'active'
    and g.status = 'active'
    and g.archived_at is null
    and (gp.id is null or gp.account_status = 'active')
    and sg.is_billing_recipient = true
  order by sg.is_primary desc, sg.created_at, sg.id
  limit 1
) billing_guardian on true
where s.status = 'active'
  and s.archived_at is null
  and p.account_status = 'active'
  and (select public.is_platform_admin());

revoke all on public.communication_clients from public, anon, authenticated;
grant select on public.communication_clients to authenticated;

-- Update permission check to enforce strict per-category guardian authority.
create or replace function private.communication_allowed(
  p_student_id uuid,
  p_guardian_id uuid,
  p_channel text,
  p_category text,
  p_message_class text default 'transactional',
  p_trigger_event text default null
)
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_preferences public.communication_preferences%rowtype;
  v_guardian_preference text;
begin
  if p_channel not in ('email', 'whatsapp') then
    return false;
  end if;

  if p_student_id is null then
    return p_message_class <> 'marketing';
  end if;

  if not exists (
    select 1
    from public.students s
    join public.profiles p on p.id = s.profile_id
    where s.id = p_student_id
      and s.status = 'active'
      and s.archived_at is null
      and p.account_status = 'active'
  ) or exists (
    select 1
    from public.privacy_requests pr
    where pr.subject_student_id = p_student_id
      and pr.request_type = 'deletion'
      and pr.status = 'pending'
  ) then
    return false;
  end if;

  if p_guardian_id is not null then
    select lower(g.communication_preference)
    into v_guardian_preference
    from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    left join public.profiles gp on gp.id = g.profile_id
    where sg.student_id = p_student_id
      and sg.guardian_id = p_guardian_id
      and sg.status = 'active'
      and g.status = 'active'
      and g.archived_at is null
      and (gp.id is null or gp.account_status = 'active')
      and private.guardian_authorized_for_category(sg, p_category);

    if not found then
      return false;
    end if;
  end if;

  select * into v_preferences
  from public.communication_preferences
  where student_id = p_student_id;

  if coalesce(p_message_class, 'transactional') = 'marketing' then
    if not found or not v_preferences.marketing_opt_in then
      return false;
    end if;
  end if;

  if found then
    if p_category = 'payment_reminder' and not v_preferences.payment_reminders_enabled then
      return false;
    end if;
    if p_category = 'session'
       and coalesce(p_trigger_event, 'session.reminder') not in ('session.cancelled', 'session.rescheduled')
       and not v_preferences.session_reminders_enabled then
      return false;
    end if;
    if p_category in ('assignment', 'allocation') and not v_preferences.academic_updates_enabled then
      return false;
    end if;
    return case p_channel
      when 'email' then v_preferences.email_enabled
      when 'whatsapp' then v_preferences.whatsapp_enabled
      else false
    end;
  end if;

  if p_guardian_id is null then
    return p_channel = 'email';
  end if;

  return v_guardian_preference = 'both'
    or v_guardian_preference = p_channel;
end;
$$;

revoke all on function private.communication_allowed(uuid, uuid, text, text, text, text) from public, anon, authenticated, service_role;

-- Update recipient resolution: strict category-permission match, and NEVER fall
-- back to an unauthorised guardian or to a minor learner for financial,
-- academic-report, or sensitive-intervention messages when guardians exist.
create or replace function private.resolve_communication_recipient(
  p_student_id uuid,
  p_channel text,
  p_category text
)
returns table (
  organization_id uuid,
  student_name text,
  guardian_id uuid,
  recipient_profile_id uuid,
  recipient_role text,
  recipient_name text,
  recipient_email text,
  recipient_phone text
)
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_student public.students%rowtype;
  v_profile public.profiles%rowtype;
  v_guardian public.guardians%rowtype;
  v_is_billing boolean := p_category in ('invoice', 'receipt', 'payment_reminder');
  v_has_any_guardian_link boolean;
begin
  select * into v_student
  from public.students s
  where s.id = p_student_id
    and s.status = 'active'
    and s.archived_at is null;
  if not found then
    return;
  end if;

  if exists (
    select 1 from public.privacy_requests pr
    where pr.subject_student_id = p_student_id
      and pr.request_type = 'deletion'
      and pr.status = 'pending'
  ) then
    return;
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = v_student.profile_id
    and p.account_status = 'active';
  if not found then
    return;
  end if;

  select g.* into v_guardian
  from public.student_guardians sg
  join public.guardians g on g.id = sg.guardian_id
  left join public.profiles gp on gp.id = g.profile_id
  where sg.student_id = p_student_id
    and sg.status = 'active'
    and g.status = 'active'
    and g.archived_at is null
    and (gp.id is null or gp.account_status = 'active')
    and private.guardian_authorized_for_category(sg, p_category)
    and (
      (p_channel = 'email' and private.is_valid_communication_email(g.email))
      or (p_channel = 'whatsapp' and private.normalize_whatsapp_phone(g.phone) is not null)
    )
  order by
    case when v_is_billing then sg.is_billing_recipient else sg.is_primary end desc,
    sg.is_primary desc,
    sg.created_at,
    sg.id
  limit 1;

  if found then
    return query select
      v_student.organization_id,
      v_profile.full_name,
      v_guardian.id,
      v_guardian.profile_id,
      'guardian'::text,
      v_guardian.full_name,
      case when private.is_valid_communication_email(v_guardian.email) then lower(btrim(v_guardian.email)) else null end,
      private.normalize_whatsapp_phone(v_guardian.phone);
    return;
  end if;

  -- Sensitive interventions ALWAYS require an explicitly authorised guardian.
  if p_category = 'escalation' then
    return;
  end if;

  -- When any active guardian is linked to the learner, NEVER fall back to the
  -- learner's own contact for financial notices or academic progress reports.
  -- Independent/adult learners with zero guardian links still resolve cleanly.
  select exists (
    select 1 from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where sg.student_id = p_student_id
      and sg.status = 'active'
      and g.status = 'active'
      and g.archived_at is null
  ) into v_has_any_guardian_link;

  if v_has_any_guardian_link
     and p_category in ('invoice', 'receipt', 'payment_reminder', 'progress_report') then
    return;
  end if;

  if (p_channel = 'email' and private.is_valid_communication_email(v_profile.email))
     or (p_channel = 'whatsapp' and private.normalize_whatsapp_phone(v_profile.phone) is not null) then
    return query select
      v_student.organization_id,
      v_profile.full_name,
      null::uuid,
      v_profile.id,
      'student'::text,
      v_profile.full_name,
      case when private.is_valid_communication_email(v_profile.email) then lower(btrim(v_profile.email)) else null end,
      private.normalize_whatsapp_phone(v_profile.phone);
  end if;
end;
$$;

revoke all on function private.resolve_communication_recipient(uuid, text, text) from public, anon, authenticated, service_role;

-- Update guardian-link change cancellation trigger to cover ALL permission flags
-- (including revoking is_billing_recipient, can_receive_operational_notices, or
-- can_receive_sensitive_notices).
create or replace function private.cancel_pending_communications_on_guardian_link_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.communication_messages
  set status = 'cancelled',
      cancelled_at = now(),
      cancellation_reason = 'guardian_permission_revoked',
      failure_category = 'preference_opt_out',
      claim_token = null,
      lease_expires_at = null,
      updated_at = now()
  where student_id = new.student_id
    and guardian_id = new.guardian_id
    and status in ('scheduled', 'queued')
    and not private.guardian_authorized_for_category(new, category);

  return new;
end;
$$;

revoke all on function private.cancel_pending_communications_on_guardian_link_change() from public, anon, authenticated, service_role;

drop trigger if exists trg_cancel_comms_on_guardian_link_change on public.student_guardians;
create trigger trg_cancel_comms_on_guardian_link_change
  after update of status, can_receive_reports, is_billing_recipient, can_receive_operational_notices, can_receive_sensitive_notices
  on public.student_guardians
  for each row execute function private.cancel_pending_communications_on_guardian_link_change();

-- ============================================================================
-- 2. Finding 17R.3 & 17R.2: Pre-dispatch invalidation & multi-reschedule guard
-- ============================================================================

create or replace function private.communication_invalidation_reason(
  p_message public.communication_messages
)
returns text
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_session public.sessions%rowtype;
  v_invoice public.student_invoices%rowtype;
  v_balance numeric;
  v_charge_status text;
  v_assignment public.assignments%rowtype;
begin
  -- 1. Account / subject active check
  if p_message.student_id is not null then
    if not exists (
      select 1
      from public.students s
      join public.profiles p on p.id = s.profile_id
      where s.id = p_message.student_id
        and s.status = 'active'
        and s.archived_at is null
        and p.account_status = 'active'
    ) or exists (
      select 1 from public.privacy_requests pr
      where pr.subject_student_id = p_message.student_id
        and pr.request_type = 'deletion'
        and pr.status = 'pending'
    ) then
      return 'account_deactivated';
    end if;
  end if;

  if p_message.recipient_profile_id is not null then
    if not exists (
      select 1 from public.profiles p
      where p.id = p_message.recipient_profile_id
        and p.account_status = 'active'
    ) then
      return 'account_deactivated';
    end if;
  end if;

  if p_message.guardian_id is not null and p_message.student_id is not null then
    if not exists (
      select 1
      from public.student_guardians sg
      join public.guardians g on g.id = sg.guardian_id
      left join public.profiles gp on gp.id = g.profile_id
      where sg.student_id = p_message.student_id
        and sg.guardian_id = p_message.guardian_id
        and sg.status = 'active'
        and g.status = 'active'
        and g.archived_at is null
        and (gp.id is null or gp.account_status = 'active')
        and private.guardian_authorized_for_category(sg, p_message.category)
    ) then
      return 'guardian_permission_revoked';
    end if;
  end if;

  -- 2. Contact validity check
  if p_message.channel = 'email' and not private.is_valid_communication_email(p_message.recipient_email) then
    return 'recipient_invalid';
  end if;
  if p_message.channel = 'whatsapp' and private.normalize_whatsapp_phone(p_message.recipient_phone) is null then
    return 'recipient_invalid';
  end if;

  -- 3. Domain freshness checks by related entity & trigger
  if p_message.related_type = 'tutoring_session' and p_message.related_id is not null then
    select * into v_session from public.sessions where id = p_message.related_id;
    if p_message.trigger_event = 'session.reminder' then
      if not found
         or v_session.scheduling_status <> 'scheduled'
         or ((v_session.date + v_session.start_time) at time zone 'Africa/Johannesburg') <= now()
         or (
           p_message.variables_json ? 'session_date'
           and p_message.variables_json ->> 'session_date' <> to_char(v_session.date, 'DD Mon YYYY')
         )
         or (
           p_message.variables_json ? 'start_time'
           and p_message.variables_json ->> 'start_time' <> to_char(v_session.start_time, 'HH24:MI')
         ) then
        return 'session_changed_or_cancelled';
      end if;
    elsif p_message.trigger_event = 'session.rescheduled' then
      -- Finding 17R.3: Validate that the session is still scheduled AND still
      -- matches the exact rescheduled date/time carried in this message.
      if not found or v_session.scheduling_status <> 'scheduled' then
        return 'session_cancelled';
      end if;
      if ((v_session.date + v_session.start_time) at time zone 'Africa/Johannesburg') <= now()
         or (
           p_message.variables_json ? 'session_date'
           and p_message.variables_json ->> 'session_date' <> to_char(v_session.date, 'DD Mon YYYY')
         )
         or (
           p_message.variables_json ? 'start_time'
           and p_message.variables_json ->> 'start_time' <> to_char(v_session.start_time, 'HH24:MI')
         ) then
        return 'session_rescheduled_superseded';
      end if;
    end if;
  elsif p_message.related_type = 'student_invoice' and p_message.related_id is not null then
    select * into v_invoice from public.student_invoices where id = p_message.related_id;
    if not found or v_invoice.state <> 'issued' then
      return 'invoice_voided_or_draft';
    end if;
    if p_message.trigger_event = 'payment.overdue_reminder' then
      select c.balance, c.status into v_balance, v_charge_status
      from public.finance_charges c
      where c.id = v_invoice.payment_id;
      if not found or coalesce(v_balance, 0) <= 0 or v_charge_status <> 'overdue' then
        return 'invoice_settled';
      end if;
    end if;
  elsif p_message.related_type = 'payment_receipt' and p_message.related_id is not null then
    if not exists (select 1 from public.payment_receipts r where r.id = p_message.related_id)
       or exists (select 1 from public.payment_receipts rev where rev.reversal_of = p_message.related_id) then
      return 'payment_receipt_reversed';
    end if;
  elsif p_message.related_type = 'assignment' and p_message.related_id is not null then
    select * into v_assignment from public.assignments where id = p_message.related_id;
    if not found or v_assignment.status <> 'published' then
      return 'assignment_unpublished';
    end if;
    if p_message.trigger_event = 'assignment.deadline_reminder' and p_message.student_id is not null then
      if (v_assignment.due_date is not null and v_assignment.due_date <= now())
         or exists (
           select 1 from public.assignment_submissions sub
           where sub.assignment_id = v_assignment.id
             and sub.student_id = p_message.student_id
             and coalesce(sub.is_latest, true) = true
             and sub.status in ('submitted', 'marked')
         ) then
        return 'assignment_submitted_or_closed';
      end if;
    end if;
  elsif p_message.related_type = 'student_progress_report' and p_message.related_id is not null then
    if not exists (
      select 1 from public.student_progress_reports r
      where r.id = p_message.related_id
        and r.status = 'published'
        and r.guardian_visible = true
    ) then
      return 'progress_report_withdrawn';
    end if;
  elsif p_message.related_type = 'tutor_student_allocation' and p_message.related_id is not null then
    if not exists (
      select 1 from public.tutor_student_allocations a
      where a.id = p_message.related_id
        and a.status = 'active'
    ) then
      return 'allocation_superseded';
    end if;
  elsif p_message.related_type = 'class_enrollment' and p_message.related_id is not null then
    if not exists (
      select 1 from public.class_enrollments ce
      where ce.id = p_message.related_id
        and ce.status = 'active'
    ) then
      return 'enrollment_superseded';
    end if;
  end if;

  return null;
end;
$$;

revoke all on function private.communication_invalidation_reason(public.communication_messages)
  from public, anon, authenticated, service_role;

-- Update reschedule_tutoring_session to cancel BOTH superseded reminders AND
-- superseded pending reschedule notices, and tag each reschedule with its
-- monotonic reschedule sequence so repeated moves (e.g. 09:00 -> 11:00 -> 13:00
-- or 09:00 -> 11:00 -> 09:00) never collide or deliver conflicting slots.
create or replace function public.reschedule_tutoring_session(
  p_session_id uuid,
  p_date date,
  p_start_time time,
  p_end_time time,
  p_reason text default null
)
returns public.sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before public.sessions%rowtype;
  v_updated public.sessions%rowtype;
  v_tutor_name text;
  v_prev_slot text;
  v_new_slot_key text;
  v_reschedule_seq bigint;
  v_participant record;
  v_channels text[];
  v_channel text;
begin
  select * into v_before from public.sessions where id = p_session_id;

  v_updated := private.reschedule_tutoring_session_before_17r(
    p_session_id, p_date, p_start_time, p_end_time, p_reason
  );

  -- Cancel outdated pending reminders AND any superseded pending reschedule notices.
  update public.communication_messages
  set status = 'cancelled',
      cancelled_at = now(),
      cancellation_reason = 'session_rescheduled',
      failure_category = 'event_superseded',
      claim_token = null,
      lease_expires_at = null,
      updated_at = now()
  where related_type = 'tutoring_session'
    and related_id = p_session_id
    and trigger_event in ('session.reminder', 'session.rescheduled')
    and status in ('scheduled', 'queued');

  update public.notification_outbox_events
  set status = 'cancelled',
      cancelled_at = now(),
      cancellation_reason = 'session_rescheduled',
      claim_token = null,
      lease_expires_at = null,
      updated_at = now()
  where related_type = 'session'
    and related_id = p_session_id
    and status = 'pending';

  select tp.full_name into v_tutor_name
  from public.tutors t
  join public.profiles tp on tp.id = t.profile_id
  where t.id = v_updated.tutor_id;

  select count(*) into v_reschedule_seq
  from public.session_history
  where session_id = p_session_id
    and change_type = 'reschedule';

  v_prev_slot := to_char(v_before.date, 'DD Mon YYYY') || ' at ' || to_char(v_before.start_time, 'HH24:MI');
  v_new_slot_key := to_char(v_updated.date, 'YYYYMMDD') || 'T' || to_char(v_updated.start_time, 'HH24MI');

  for v_participant in
    select distinct sp.student_id
    from public.session_participants sp
    where sp.session_id = p_session_id
    union
    select v_updated.student_id
  loop
    perform public.create_student_notification(
      v_participant.student_id,
      'session_rescheduled',
      'Tutoring session rescheduled',
      'Your session with ' || coalesce(v_tutor_name, 'your tutor') || ' moved to ' ||
      to_char(v_updated.date, 'DD Mon YYYY') || ' at ' || to_char(v_updated.start_time, 'HH24:MI') || ' (SA time).',
      '/dashboard/student',
      'session',
      p_session_id,
      jsonb_build_object('event_key', 'session_rescheduled:' || p_session_id::text || ':' || v_participant.student_id::text || ':' || v_new_slot_key || ':r' || v_reschedule_seq::text)
    );

    v_channels := private.select_automation_channels('session.rescheduled', v_participant.student_id, 'session');
    foreach v_channel in array v_channels loop
      perform private.enqueue_communication_message(
        v_participant.student_id,
        v_channel,
        'session-rescheduled.' || v_channel,
        jsonb_build_object(
          'tutor_name', coalesce(v_tutor_name, 'Assigned tutor'),
          'previous_slot', v_prev_slot,
          'session_date', to_char(v_updated.date, 'DD Mon YYYY'),
          'start_time', to_char(v_updated.start_time, 'HH24:MI'),
          'mode', v_updated.mode,
          'location', coalesce(v_updated.location, 'See your tutor for joining details')
        ),
        'tutoring_session',
        p_session_id,
        'session-rescheduled:' || p_session_id::text || ':' || v_participant.student_id::text || ':' || v_new_slot_key || ':r' || v_reschedule_seq::text || ':' || v_channel,
        now(),
        public.current_profile_id(),
        null,
        null,
        'session.rescheduled',
        'transactional'
      );
    end loop;
  end loop;

  return v_updated;
end;
$$;

revoke all on function public.reschedule_tutoring_session(uuid, date, time, time, text) from public, anon;
grant execute on function public.reschedule_tutoring_session(uuid, date, time, time, text) to authenticated;

-- ============================================================================
-- 3. Finding 17R.1: SAST-safe daytime reminder slot calculation
-- ============================================================================

-- Compute the earliest permitted SAST reminder timestamp for an upcoming event
-- or deadline. When (event - lead_hours) falls in late-evening quiet hours
-- (e.g. a 23:59 SAST homework deadline with 24h lead time under a 07:00-20:00
-- window), move the reminder to an earlier daytime slot (18:00 SAST by default)
-- so hourly and 15-minute schedulers always have reliable daytime opportunities
-- while preserving duplicate prevention.
create or replace function private.compute_sast_reminder_send_at(
  p_event_at timestamptz,
  p_lead_hours integer default 24,
  p_window_start_hour integer default 7,
  p_window_end_hour integer default 20
)
returns timestamptz
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_lead integer := greatest(1, coalesce(p_lead_hours, 24));
  v_start integer := greatest(0, least(23, coalesce(p_window_start_hour, 7)));
  v_end integer := greatest(v_start + 1, least(24, coalesce(p_window_end_hour, 20)));
  -- Reserve at least 2 hours before quiet hours (e.g. 18:00 for 07:00-20:00)
  -- when window width permits, guaranteeing multiple hourly runs before 20:00.
  v_last_daytime_hour integer := greatest(v_start, v_end - 2);
  v_target_sast timestamp;
  v_morning_ts timestamptz;
begin
  if p_event_at is null then
    return null;
  end if;

  v_target_sast := (p_event_at - make_interval(hours => v_lead)) at time zone 'Africa/Johannesburg';

  if v_target_sast::time >= make_time(v_last_daytime_hour, 0, 0) then
    -- Late-evening target (e.g. 20:00-23:59 SAST, or 18:00-19:59 edge) moves to
    -- the daytime slot on the same date (18:00 SAST by default).
    return (v_target_sast::date + make_time(v_last_daytime_hour, 0, 0)) at time zone 'Africa/Johannesburg';
  elsif v_target_sast::time < make_time(v_start, 0, 0) then
    -- Pre-dawn target (00:00-06:59 SAST): use that morning's window start
    -- (07:00 SAST) if still at least 2 hours before the event; otherwise move
    -- earlier to the previous evening's daytime slot.
    v_morning_ts := (v_target_sast::date + make_time(v_start, 0, 0)) at time zone 'Africa/Johannesburg';
    if v_morning_ts <= p_event_at - interval '2 hours' then
      return v_morning_ts;
    end if;
    return ((v_target_sast::date - 1) + make_time(v_last_daytime_hour, 0, 0)) at time zone 'Africa/Johannesburg';
  end if;

  return v_target_sast at time zone 'Africa/Johannesburg';
end;
$$;

revoke all on function private.compute_sast_reminder_send_at(timestamptz, integer, integer, integer)
  from public, anon, authenticated, service_role;

-- Update assignment deadline reminder scheduler to use compute_sast_reminder_send_at
-- so end-of-day (23:59 SAST) and late-evening deadlines always receive exactly
-- one timely daytime reminder without duplicates.
create or replace function public.enqueue_upcoming_assignment_reminders(
  p_now timestamptz default now()
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.communication_automation_rules%rowtype;
  v_now timestamptz := coalesce(p_now, now());
  v_assignment record;
  v_student record;
  v_channels text[];
  v_channel text;
  v_due_label text;
  v_due_bucket text;
  v_idempotency text;
  v_prior_count integer;
  v_already_queued boolean;
  v_recently_published boolean;
  v_created integer := 0;
  v_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  select * into v_rule
  from public.communication_automation_rules
  where rule_key = 'assignment.deadline_reminder';

  if not found or not v_rule.enabled then
    return 0;
  end if;

  if not private.is_within_sast_send_window(v_rule.send_window_start_hour, v_rule.send_window_end_hour, v_now) then
    return 0;
  end if;

  for v_assignment in
    select a.id, a.title, coalesce(a.work_type, 'assignment') as work_type,
           a.due_date, coalesce(subj.name, 'General') as subject_name
    from public.assignments a
    left join public.subjects subj on subj.id = a.subject_id
    where a.status = 'published'
      and a.due_date is not null
      and a.due_date > v_now
      and private.compute_sast_reminder_send_at(
            a.due_date,
            v_rule.lead_hours,
            v_rule.send_window_start_hour,
            v_rule.send_window_end_hour
          ) <= v_now
  loop
    v_due_label := to_char(v_assignment.due_date at time zone 'Africa/Johannesburg', 'DD Mon YYYY HH24:MI');
    v_due_bucket := to_char(v_assignment.due_date at time zone 'Africa/Johannesburg', 'YYYYMMDDHH24MI');

    for v_student in
      select r.student_id
      from private.resolve_assignment_recipient_students(v_assignment.id) r
      where not exists (
        select 1 from public.assignment_submissions sub
        where sub.assignment_id = v_assignment.id
          and sub.student_id = r.student_id
          and coalesce(sub.is_latest, true) = true
          and sub.status in ('submitted', 'marked')
      )
    loop
      -- Skip if a non-cancelled reminder already exists for this exact deadline bucket.
      select exists (
        select 1 from public.communication_messages m
        where m.related_type = 'assignment'
          and m.related_id = v_assignment.id
          and m.student_id = v_student.student_id
          and m.trigger_event = 'assignment.deadline_reminder'
          and m.idempotency_key like ('assignment-reminder:' || v_assignment.id::text || ':' || v_student.student_id::text || ':' || v_due_bucket || ':%')
          and m.status <> 'cancelled'
      ) into v_already_queued;

      if v_already_queued then
        continue;
      end if;

      -- Avoid immediately following an assignment.published email within 2 hours
      -- when more than 6 hours remain before the deadline.
      select exists (
        select 1 from public.communication_messages m
        where m.related_type = 'assignment'
          and m.related_id = v_assignment.id
          and m.student_id = v_student.student_id
          and m.trigger_event = 'assignment.published'
          and m.status <> 'cancelled'
          and m.created_at > v_now - interval '2 hours'
      ) into v_recently_published;

      if v_recently_published and v_assignment.due_date > v_now + interval '6 hours' then
        continue;
      end if;

      select count(*) into v_prior_count
      from public.communication_messages m
      where m.related_type = 'assignment'
        and m.related_id = v_assignment.id
        and m.student_id = v_student.student_id
        and m.trigger_event = 'assignment.deadline_reminder'
        and m.status not in ('cancelled', 'blocked');

      if v_rule.max_reminders_per_entity is not null and v_prior_count >= v_rule.max_reminders_per_entity then
        continue;
      end if;

      perform public.create_student_notification(
        v_student.student_id,
        'ASSIGNMENT_DUE',
        'Due soon: ' || v_assignment.title,
        v_assignment.subject_name || ' ' || v_assignment.work_type || ' is due ' || v_due_label || ' (SA time).',
        '/dashboard/student/assignments',
        'assignment',
        v_assignment.id,
        jsonb_build_object('event_key', 'assignment_reminder:' || v_assignment.id::text || ':' || v_student.student_id::text || ':' || v_due_bucket)
      );

      v_channels := private.select_automation_channels('assignment.deadline_reminder', v_student.student_id, 'assignment');
      foreach v_channel in array v_channels loop
        v_idempotency := 'assignment-reminder:' || v_assignment.id::text || ':' || v_student.student_id::text || ':' || v_due_bucket || ':' || v_channel;
        v_id := private.enqueue_communication_message(
          v_student.student_id,
          v_channel,
          'assignment-reminder.' || v_channel,
          jsonb_build_object(
            'work_type', v_assignment.work_type,
            'assignment_title', v_assignment.title,
            'subject_name', v_assignment.subject_name,
            'due_at', v_due_label
          ),
          'assignment',
          v_assignment.id,
          v_idempotency,
          now(),
          null,
          null,
          null,
          'assignment.deadline_reminder',
          'transactional'
        );
        if v_id is not null then
          v_created := v_created + 1;
        end if;
      end loop;
    end loop;
  end loop;

  return v_created;
end;
$$;

revoke all on function public.enqueue_upcoming_assignment_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.enqueue_upcoming_assignment_reminders(timestamptz) to service_role;

-- Apply the same SAST-safe daytime reminder slot computation to session reminders
-- so early-morning or late-evening tutoring sessions are never clipped by quiet hours.
create or replace function public.enqueue_upcoming_session_reminders(
  p_now timestamptz default now()
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.communication_automation_rules%rowtype;
  v_now timestamptz := coalesce(p_now, now());
  v_session record;
  v_participant record;
  v_channels text[];
  v_channel text;
  v_variables jsonb;
  v_created integer := 0;
  v_id uuid;
  v_slot_key text;
  v_prior_count integer;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  select * into v_rule
  from public.communication_automation_rules
  where rule_key = 'session.reminder';

  if not found or not v_rule.enabled then
    return 0;
  end if;

  if not private.is_within_sast_send_window(v_rule.send_window_start_hour, v_rule.send_window_end_hour, v_now) then
    return 0;
  end if;

  for v_session in
    select s.id, s.student_id, s.date, s.start_time, s.mode, s.location,
           tutor_profile.full_name as tutor_name
    from public.sessions s
    join public.tutors t on t.id = s.tutor_id
    join public.profiles tutor_profile on tutor_profile.id = t.profile_id
    where s.scheduling_status = 'scheduled'
      and s.status in ('draft', 'submitted', 'approved')
      and t.status = 'active'
      and tutor_profile.account_status = 'active'
      and ((s.date + s.start_time) at time zone 'Africa/Johannesburg') > v_now
      and private.compute_sast_reminder_send_at(
            ((s.date + s.start_time) at time zone 'Africa/Johannesburg'),
            v_rule.lead_hours,
            v_rule.send_window_start_hour,
            v_rule.send_window_end_hour
          ) <= v_now
  loop
    v_slot_key := to_char(v_session.date, 'YYYYMMDD') || 'T' || to_char(v_session.start_time, 'HH24MI');

    for v_participant in
      select distinct sp.student_id
      from public.session_participants sp
      join public.students st on st.id = sp.student_id
      join public.profiles stp on stp.id = st.profile_id
      where sp.session_id = v_session.id
        and st.status = 'active'
        and st.archived_at is null
        and stp.account_status = 'active'
    loop
      select count(*) into v_prior_count
      from public.communication_messages m
      where m.related_type = 'tutoring_session'
        and m.related_id = v_session.id
        and m.student_id = v_participant.student_id
        and m.trigger_event = 'session.reminder'
        and m.status not in ('cancelled', 'blocked');

      if v_rule.max_reminders_per_entity is not null and v_prior_count >= v_rule.max_reminders_per_entity then
        continue;
      end if;

      v_variables := jsonb_build_object(
        'tutor_name', v_session.tutor_name,
        'session_date', to_char(v_session.date, 'DD Mon YYYY'),
        'start_time', to_char(v_session.start_time, 'HH24:MI'),
        'mode', v_session.mode,
        'location', coalesce(v_session.location, 'See your tutor for joining details')
      );

      v_channels := private.select_automation_channels('session.reminder', v_participant.student_id, 'session');
      foreach v_channel in array v_channels loop
        v_id := private.enqueue_communication_message(
          v_participant.student_id,
          v_channel,
          'session-reminder.' || v_channel,
          v_variables,
          'tutoring_session',
          v_session.id,
          'session-reminder:' || v_session.id::text || ':' || v_participant.student_id::text || ':' || v_slot_key || ':' || v_channel,
          now(),
          null,
          null,
          null,
          'session.reminder',
          'transactional'
        );
        if v_id is not null then
          v_created := v_created + 1;
        end if;
      end loop;
    end loop;
  end loop;

  return v_created;
end;
$$;

revoke all on function public.enqueue_upcoming_session_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.enqueue_upcoming_session_reminders(timestamptz) to service_role;

-- ============================================================================
-- 4. Bounce & contact recovery on manual retry (Finding 17R.4 / 17R.2 support)
-- ============================================================================

-- When an administrator corrects a bounced/invalid guardian or profile email
-- and triggers manual retry, re-resolve the currently authorised recipient so
-- the retry delivers to the corrected authorised contact rather than re-sending
-- to the stale bounced snapshot.
create or replace function public.retry_communication_message(
  p_message_id uuid,
  p_confirm_ambiguous boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message public.communication_messages%rowtype;
  v_refreshed record;
  v_profile public.profiles%rowtype;
  v_invalidation text;
begin
  if not public.is_platform_admin() then
    raise exception 'communication_admin_required' using errcode = '42501';
  end if;

  select * into v_message
  from public.communication_messages
  where id = p_message_id
  for update;

  if not found or v_message.status not in ('failed', 'dead_lettered', 'blocked', 'unknown') then
    raise exception 'communication_not_retryable' using errcode = '22023';
  end if;

  if v_message.status = 'unknown' and not coalesce(p_confirm_ambiguous, false) then
    raise exception 'communication_ambiguous_confirmation_required' using errcode = '22023';
  end if;

  -- Refresh authorised recipient contact so fixed bounce/invalid addresses recover cleanly
  -- and revoked guardian permissions can never be bypassed via retry.
  if v_message.student_id is not null and v_message.recipient_role in ('guardian', 'student') then
    select * into v_refreshed
    from private.resolve_communication_recipient(v_message.student_id, v_message.channel, v_message.category);
    if not found then
      raise exception 'communication_contact_unavailable' using errcode = '22023';
    end if;
    v_message.guardian_id := v_refreshed.guardian_id;
    v_message.recipient_profile_id := v_refreshed.recipient_profile_id;
    v_message.recipient_role := v_refreshed.recipient_role;
    v_message.recipient_name := v_refreshed.recipient_name;
    v_message.recipient_email := v_refreshed.recipient_email;
    v_message.recipient_phone := v_refreshed.recipient_phone;
  elsif v_message.recipient_profile_id is not null then
    select * into v_profile
    from public.profiles
    where id = v_message.recipient_profile_id
      and account_status = 'active';
    if not found or not private.is_valid_communication_email(v_profile.email) then
      raise exception 'communication_contact_unavailable' using errcode = '22023';
    end if;
    v_message.recipient_name := v_profile.full_name;
    v_message.recipient_email := lower(btrim(v_profile.email));
  end if;

  v_invalidation := private.communication_invalidation_reason(v_message);
  if v_invalidation is not null then
    raise exception 'communication_superseded' using errcode = '22023', detail = v_invalidation;
  end if;

  if not private.communication_allowed(
    v_message.student_id, v_message.guardian_id,
    v_message.channel, v_message.category, v_message.message_class, v_message.trigger_event
  ) then
    raise exception 'communication_opted_out' using errcode = '22023';
  end if;

  update public.communication_messages
  set guardian_id = v_message.guardian_id,
      recipient_profile_id = v_message.recipient_profile_id,
      recipient_role = v_message.recipient_role,
      recipient_name = v_message.recipient_name,
      recipient_email = v_message.recipient_email,
      recipient_phone = v_message.recipient_phone,
      status = 'queued',
      next_attempt_at = now(),
      attempt_count = 0,
      manual_retry_count = manual_retry_count + 1,
      last_error = null,
      failure_category = null,
      sent_at = null,
      failed_at = null,
      unknown_at = null,
      provider_message_id = null,
      blocked_reason = null,
      claim_token = null,
      lease_expires_at = null,
      updated_at = now()
  where id = p_message_id;

  insert into public.communication_delivery_events
    (message_id, provider, event_type, status, occurred_at, payload_json)
  values (
    p_message_id,
    coalesce(v_message.provider, v_message.channel),
    'manual_retry_requested',
    'queued',
    now(),
    jsonb_build_object(
      'previous_status', v_message.status,
      'confirmed_ambiguous', coalesce(p_confirm_ambiguous, false)
    )
  );

  perform public.log_audit_event(
    'communication.manual_retry',
    'communication_message',
    p_message_id::text,
    jsonb_build_object(
      'previous_status', v_message.status,
      'trigger_event', v_message.trigger_event,
      'channel', v_message.channel
    )
  );

  return p_message_id;
end;
$$;

revoke all on function public.retry_communication_message(uuid, boolean) from public, anon, authenticated;
grant execute on function public.retry_communication_message(uuid, boolean) to authenticated;

commit;
