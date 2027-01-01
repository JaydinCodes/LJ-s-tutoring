-- Project Odysseus Packet 17R — Communications and Workflow Automation
--
-- Forward-only migration extending the existing transactional client
-- communication outbox (`communication_messages`, `communication_templates`,
-- `communication_preferences`, `communication_delivery_events`) and in-app
-- learner notification outbox (`notification_outbox_events`).
--
-- Key capabilities:
-- 1. Immutable template version history & optimistic-locked template updates.
-- 2. Configurable automation rules with SAST send windows, frequency limits,
--    channel deduplication (`preferred_single` default), and structural
--    governance blocks for sensitive workflows requiring human approval.
-- 3. Authoritative committed business event triggers:
--    - Account invitation and onboarding completion
--    - Tutor allocation & class enrolment/tutor changes
--    - Session reminders (slot-scoped), rescheduling, and cancellation
--    - Assignment publication & upcoming deadline reminders
--    - Invoice issuance, void/settlement cancellation, overdue reminders
--    - Payment receipt confirmation & reversal cancellation
--    - Released academic progress reports & visibility withdrawal cancellation
--    - Internal operational exception digests for active platform admins
-- 4. Delivery reliability: explicit `unknown` ambiguous outcome state, bounded
--    expired-lease recovery, terminal bounce/complaint handling (no bounce
--    re-queue loops), out-of-order webhook reconciliation, pre-dispatch
--    freshness/cancellation verification, and safe manual retry.

begin;

-- ============================================================================
-- 1. Template governance, categories, classes & immutable version history
-- ============================================================================

alter table public.communication_templates
  drop constraint if exists communication_templates_category_check;

alter table public.communication_templates
  add constraint communication_templates_category_check
  check (category in (
    'invoice', 'receipt', 'payment_reminder', 'general',
    'onboarding', 'allocation', 'session', 'assignment',
    'progress_report', 'operational_alert'
  ));

alter table public.communication_templates
  add column if not exists message_class text not null default 'transactional',
  add column if not exists requires_human_approval boolean not null default false,
  add column if not exists provider_template_status text not null default 'approved';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'communication_templates_message_class_check'
      and conrelid = 'public.communication_templates'::regclass
  ) then
    alter table public.communication_templates
      add constraint communication_templates_message_class_check
      check (message_class in ('transactional', 'operational', 'marketing'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'communication_templates_provider_status_check'
      and conrelid = 'public.communication_templates'::regclass
  ) then
    alter table public.communication_templates
      add constraint communication_templates_provider_status_check
      check (provider_template_status in ('not_required', 'pending_approval', 'approved', 'rejected'));
  end if;
end $$;

update public.communication_templates
set provider_template_status = 'not_required'
where channel = 'email'
  and provider_template_status <> 'not_required';

update public.communication_templates
set category = 'session'
where key in ('session-reminder.email', 'session-reminder.whatsapp')
  and category = 'general';

update public.communication_templates
set category = 'progress_report'
where key in ('progress-report.email', 'progress-report.whatsapp')
  and category = 'general';

create table if not exists public.communication_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.communication_templates(id) on delete cascade,
  template_key text not null,
  version integer not null check (version > 0),
  name text not null,
  channel text not null check (channel in ('email', 'whatsapp')),
  category text not null,
  message_class text not null default 'transactional'
    check (message_class in ('transactional', 'operational', 'marketing')),
  subject text,
  body text not null,
  provider_template_name text,
  provider_template_status text not null default 'approved'
    check (provider_template_status in ('not_required', 'pending_approval', 'approved', 'rejected')),
  provider_language text not null default 'en_ZA',
  variable_names jsonb not null default '[]'::jsonb
    check (jsonb_typeof(variable_names) = 'array'),
  active boolean not null default true,
  requires_human_approval boolean not null default false,
  change_summary text check (char_length(coalesce(change_summary, '')) <= 500),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (template_id, version)
);

create index if not exists communication_template_versions_lookup_idx
  on public.communication_template_versions (template_id, version desc);

alter table public.communication_template_versions enable row level security;

drop policy if exists communication_template_versions_admin_read on public.communication_template_versions;
create policy communication_template_versions_admin_read
  on public.communication_template_versions
  for select to authenticated
  using ((select public.is_platform_admin()));

revoke all on public.communication_template_versions from public, anon, authenticated;
grant select on public.communication_template_versions to authenticated;
grant select, insert, update, delete on public.communication_template_versions to service_role;

insert into public.communication_template_versions (
  template_id, template_key, version, name, channel, category, message_class,
  subject, body, provider_template_name, provider_template_status, provider_language, variable_names,
  active, requires_human_approval, change_summary, created_by, created_at
)
select
  t.id, t.key, t.version, t.name, t.channel, t.category, t.message_class,
  t.subject, t.body, t.provider_template_name, t.provider_template_status, t.provider_language, t.variable_names,
  t.active, t.requires_human_approval, 'Initial version snapshot', t.created_by, t.created_at
from public.communication_templates t
on conflict (template_id, version) do nothing;

create or replace function private.snapshot_communication_template_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.communication_template_versions (
    template_id, template_key, version, name, channel, category, message_class,
    subject, body, provider_template_name, provider_template_status, provider_language, variable_names,
    active, requires_human_approval, change_summary, created_by, created_at
  ) values (
    new.id, new.key, new.version, new.name, new.channel, new.category, new.message_class,
    new.subject, new.body, new.provider_template_name, new.provider_template_status, new.provider_language, new.variable_names,
    new.active, new.requires_human_approval,
    case when tg_op = 'INSERT' then 'Template created' else 'Template updated' end,
    coalesce(public.current_profile_id(), new.created_by),
    coalesce(new.updated_at, now())
  )
  on conflict (template_id, version) do nothing;
  return new;
end;
$$;

revoke all on function private.snapshot_communication_template_version() from public, anon, authenticated, service_role;

drop trigger if exists trg_snapshot_communication_template_version on public.communication_templates;
create trigger trg_snapshot_communication_template_version
  after insert or update of name, subject, body, provider_template_name, provider_template_status, provider_language, variable_names, active, version, category, message_class
  on public.communication_templates
  for each row execute function private.snapshot_communication_template_version();

create or replace function public.save_communication_template(
  p_template_id uuid,
  p_expected_version integer,
  p_name text,
  p_subject text,
  p_body text,
  p_provider_template_name text,
  p_active boolean,
  p_change_summary text default null,
  p_provider_template_status text default null
)
returns public.communication_templates
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.communication_templates%rowtype;
  v_updated public.communication_templates%rowtype;
  v_name text := btrim(coalesce(p_name, ''));
  v_subject text := nullif(btrim(coalesce(p_subject, '')), '');
  v_body text := btrim(coalesce(p_body, ''));
  v_provider_name text := nullif(btrim(coalesce(p_provider_template_name, '')), '');
  v_summary text := nullif(btrim(coalesce(p_change_summary, '')), '');
  v_provider_status text;
begin
  if not public.is_platform_admin() then
    raise exception 'communication_admin_required' using errcode = '42501';
  end if;
  if p_template_id is null or p_expected_version is null or p_expected_version < 1 then
    raise exception 'communication_invalid_request' using errcode = '22023';
  end if;
  if char_length(v_name) not between 2 and 100 or char_length(v_body) not between 1 and 12000 then
    raise exception 'communication_template_invalid' using errcode = '22023';
  end if;
  if char_length(coalesce(v_summary, '')) > 500 then
    raise exception 'communication_template_invalid' using errcode = '22023';
  end if;

  select * into v_current
  from public.communication_templates
  where id = p_template_id
  for update;

  if not found then
    raise exception 'communication_template_unavailable' using errcode = 'P0002';
  end if;
  if v_current.version <> p_expected_version then
    raise exception 'communication_template_stale' using errcode = '40001';
  end if;
  if v_current.channel = 'email' and v_subject is null then
    raise exception 'communication_template_invalid' using errcode = '22023';
  end if;
  if v_current.channel = 'whatsapp' and v_provider_name is null then
    raise exception 'communication_template_invalid' using errcode = '22023';
  end if;

  v_provider_status := case
    when v_current.channel = 'email' then 'not_required'
    else coalesce(nullif(btrim(coalesce(p_provider_template_status, '')), ''), v_current.provider_template_status)
  end;
  if v_current.channel = 'whatsapp' and v_provider_status not in ('pending_approval', 'approved', 'rejected') then
    raise exception 'communication_template_invalid' using errcode = '22023';
  end if;

  update public.communication_templates
  set name = v_name,
      subject = case when v_current.channel = 'email' then v_subject else null end,
      body = v_body,
      provider_template_name = case when v_current.channel = 'whatsapp' then v_provider_name else null end,
      provider_template_status = v_provider_status,
      active = coalesce(p_active, true),
      version = v_current.version + 1,
      updated_at = now()
  where id = p_template_id
    and version = p_expected_version
  returning * into v_updated;

  if not found then
    raise exception 'communication_template_stale' using errcode = '40001';
  end if;

  if v_summary is not null then
    update public.communication_template_versions
    set change_summary = v_summary
    where template_id = v_updated.id
      and version = v_updated.version;
  end if;

  perform public.log_audit_event(
    'communication.template_updated',
    'communication_template',
    v_updated.id::text,
    jsonb_build_object(
      'template_key', v_updated.key,
      'previous_version', p_expected_version,
      'new_version', v_updated.version,
      'active', v_updated.active,
      'provider_template_status', v_updated.provider_template_status
    )
  );

  return v_updated;
end;
$$;

revoke all on function public.save_communication_template(uuid, integer, text, text, text, text, boolean, text, text)
  from public, anon, authenticated;
grant execute on function public.save_communication_template(uuid, integer, text, text, text, text, boolean, text, text)
  to authenticated;

-- ============================================================================
-- 2. Configurable automation & governance rules
-- ============================================================================

create table if not exists public.communication_automation_rules (
  rule_key text primary key check (rule_key ~ '^[a-z0-9][a-z0-9._-]{1,79}$'),
  name text not null check (char_length(name) between 2 and 120),
  description text not null check (char_length(description) between 2 and 500),
  category text not null check (category in (
    'invoice', 'receipt', 'payment_reminder', 'general',
    'onboarding', 'allocation', 'session', 'assignment',
    'progress_report', 'operational_alert', 'escalation'
  )),
  message_class text not null default 'transactional'
    check (message_class in ('transactional', 'operational', 'marketing')),
  enabled boolean not null default true,
  requires_human_approval boolean not null default false,
  governance_policy_approved boolean not null default false,
  channel_strategy text not null default 'email_only'
    check (channel_strategy in ('preferred_single', 'email_only', 'whatsapp_only', 'all_enabled')),
  lead_hours integer check (lead_hours is null or lead_hours between 1 and 720),
  window_tolerance_hours integer check (window_tolerance_hours is null or window_tolerance_hours between 1 and 48),
  cooldown_hours integer not null default 24 check (cooldown_hours between 0 and 720),
  max_reminders_per_entity integer check (max_reminders_per_entity is null or max_reminders_per_entity between 1 and 20),
  send_window_start_hour integer not null default 7 check (send_window_start_hour between 0 and 23),
  send_window_end_hour integer not null default 20 check (send_window_end_hour between 1 and 24 and send_window_end_hour > send_window_start_hour),
  timezone text not null default 'Africa/Johannesburg',
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  -- Structural guardrail: sensitive communications requiring human approval
  -- cannot be enabled for unattended automation without an approved policy.
  check (not requires_human_approval or governance_policy_approved or not enabled)
);

alter table public.communication_automation_rules enable row level security;

drop policy if exists communication_automation_rules_admin_read on public.communication_automation_rules;
create policy communication_automation_rules_admin_read
  on public.communication_automation_rules
  for select to authenticated
  using ((select public.is_platform_admin()));

revoke all on public.communication_automation_rules from public, anon, authenticated;
grant select on public.communication_automation_rules to authenticated;
grant select, insert, update, delete on public.communication_automation_rules to service_role;

insert into public.communication_automation_rules (
  rule_key, name, description, category, message_class, enabled,
  requires_human_approval, governance_policy_approved, channel_strategy,
  lead_hours, window_tolerance_hours, cooldown_hours, max_reminders_per_entity,
  send_window_start_hour, send_window_end_hour
) values
  ('account.invited', 'Account invitation & setup guidance', 'Sends a non-secret welcome and portal sign-in overview via email when an admin invites or creates an account.', 'onboarding', 'transactional', true, false, true, 'email_only', null, null, 24, 3, 0, 24),
  ('account.onboarded', 'Onboarding completion confirmation', 'Confirms learner or tutor onboarding via email once the profile and enrolment record commit.', 'onboarding', 'transactional', true, false, true, 'email_only', null, null, 24, 1, 0, 24),
  ('allocation.changed', 'Tutor allocation & reassignment updates', 'Notifies learners/guardians and assigned tutors via email when an active tutoring allocation is created or reassigned.', 'allocation', 'transactional', true, false, true, 'email_only', null, null, 1, 5, 0, 24),
  ('class.changed', 'Class enrolment & tutor updates', 'Notifies learners/guardians and tutors via email when a learner joins a class or an active class changes tutor.', 'allocation', 'transactional', true, false, true, 'email_only', null, null, 1, 5, 0, 24),
  ('session.reminder', 'Upcoming tutoring session reminders', 'Sends an email reminder in SAST ahead of a confirmed scheduled tutoring session.', 'session', 'transactional', true, false, true, 'email_only', 24, 3, 20, 3, 7, 20),
  ('session.rescheduled', 'Tutoring session rescheduled notices', 'Cancels stale reminders and notifies participants via email when a scheduled session moves to a new SAST slot.', 'session', 'transactional', true, false, true, 'email_only', null, null, 0, 10, 0, 24),
  ('session.cancelled', 'Tutoring session cancellation notices', 'Cancels pending reminders and informs participants via email when a tutoring session is cancelled.', 'session', 'transactional', true, false, true, 'email_only', null, null, 0, 5, 0, 24),
  ('assignment.published', 'Assignment publication notices', 'Notifies targeted active learners/guardians via email when an assignment is published (without answers or memos).', 'assignment', 'transactional', true, false, true, 'email_only', null, null, 0, 3, 0, 24),
  ('assignment.deadline_reminder', 'Upcoming assignment deadline reminders', 'Reminds learners via email who have not yet submitted ahead of the SAST assignment due date.', 'assignment', 'transactional', true, false, true, 'email_only', 24, 3, 20, 2, 7, 20),
  ('invoice.issued', 'Student invoice issued', 'Sends issued invoices with branded PDF attachment via email to the billing recipient.', 'invoice', 'transactional', true, false, true, 'email_only', null, null, 0, 2, 0, 24),
  ('payment.receipt', 'Payment receipt confirmation', 'Confirms posted positive payment receipts via email unless reversed before dispatch.', 'receipt', 'transactional', true, false, true, 'email_only', null, null, 0, 2, 0, 24),
  ('payment.overdue_reminder', 'Overdue invoice reminders', 'Sends bounded weekly email reminders in SAST for unpaid overdue invoices.', 'payment_reminder', 'transactional', true, false, true, 'email_only', null, null, 168, 4, 7, 20),
  ('progress_report.released', 'Released academic progress reports', 'Delivers published guardian-visible progress reports with PDF attachment via email when dispatched by an administrator.', 'progress_report', 'transactional', true, false, true, 'email_only', null, null, 0, 5, 0, 24),
  ('ops.exception_alert', 'Internal operational exception digest', 'Notifies active platform administrators via email with sanitised counts when outbox or privacy jobs fail.', 'operational_alert', 'operational', true, false, true, 'email_only', null, null, 6, 20, 0, 24),
  ('learner_risk.escalation', 'Learner-risk escalation (Human approval required)', 'Sensitive safeguarding/academic-risk escalation. Disabled from unattended automation without an approved policy.', 'escalation', 'transactional', false, true, false, 'email_only', null, null, 168, 1, 8, 17),
  ('disciplinary.notice', 'Disciplinary notices (Human approval required)', 'Sensitive conduct/disciplinary communication. Disabled from unattended automation without an approved policy.', 'escalation', 'transactional', false, true, false, 'email_only', null, null, 168, 1, 8, 17),
  ('financial.escalation', 'Formal financial escalation (Human approval required)', 'Sensitive collections/termination escalation. Disabled from unattended automation without an approved policy.', 'escalation', 'transactional', false, true, false, 'email_only', null, null, 168, 1, 8, 17)
on conflict (rule_key) do nothing;

create or replace function public.update_communication_automation_rule(
  p_rule_key text,
  p_enabled boolean default null,
  p_channel_strategy text default null,
  p_lead_hours integer default null,
  p_cooldown_hours integer default null,
  p_max_reminders_per_entity integer default null,
  p_send_window_start_hour integer default null,
  p_send_window_end_hour integer default null
)
returns public.communication_automation_rules
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.communication_automation_rules%rowtype;
  v_updated public.communication_automation_rules%rowtype;
  v_next_enabled boolean;
begin
  if not public.is_platform_admin() then
    raise exception 'communication_admin_required' using errcode = '42501';
  end if;

  select * into v_rule
  from public.communication_automation_rules
  where rule_key = p_rule_key
  for update;

  if not found then
    raise exception 'communication_rule_not_found' using errcode = 'P0002';
  end if;

  v_next_enabled := coalesce(p_enabled, v_rule.enabled);
  if v_next_enabled and v_rule.requires_human_approval and not v_rule.governance_policy_approved then
    raise exception 'communication_policy_approval_required' using errcode = '42501';
  end if;

  update public.communication_automation_rules
  set enabled = v_next_enabled,
      channel_strategy = coalesce(p_channel_strategy, channel_strategy),
      lead_hours = coalesce(p_lead_hours, lead_hours),
      cooldown_hours = coalesce(p_cooldown_hours, cooldown_hours),
      max_reminders_per_entity = coalesce(p_max_reminders_per_entity, max_reminders_per_entity),
      send_window_start_hour = coalesce(p_send_window_start_hour, send_window_start_hour),
      send_window_end_hour = coalesce(p_send_window_end_hour, send_window_end_hour),
      updated_by = public.current_profile_id(),
      updated_at = now()
  where rule_key = p_rule_key
  returning * into v_updated;

  perform public.log_audit_event(
    'communication.automation_rule_updated',
    'communication_automation_rule',
    v_updated.rule_key,
    jsonb_build_object(
      'enabled', v_updated.enabled,
      'channel_strategy', v_updated.channel_strategy,
      'lead_hours', v_updated.lead_hours,
      'cooldown_hours', v_updated.cooldown_hours,
      'max_reminders_per_entity', v_updated.max_reminders_per_entity
    )
  );

  return v_updated;
end;
$$;

revoke all on function public.update_communication_automation_rule(text, boolean, text, integer, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.update_communication_automation_rule(text, boolean, text, integer, integer, integer, integer, integer)
  to authenticated;

-- ============================================================================
-- 3. Seed transactional & operational templates (plain SA English, no secrets)
-- ============================================================================

insert into public.communication_templates
  (key, name, channel, category, message_class, subject, body, provider_template_name, provider_template_status, provider_language, variable_names, active)
values
  ('account-invited.email', 'Account invitation welcome (Email)', 'email', 'onboarding', 'transactional',
   'Welcome to Project Odysseus — your {{account_role}} account is ready',
   E'Hello {{recipient_name}},\n\nAn administrator has prepared your {{account_role}} account on Project Odysseus.\n\n{{onboarding_instructions}}\n\nYou can sign in through the portal at any time: {{portal_url}}\n\nWarm regards,\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","account_role","onboarding_instructions"]'::jsonb, true),

  ('account-onboarded.email', 'Onboarding completed (Email)', 'email', 'onboarding', 'transactional',
   'Your Project Odysseus {{account_role}} profile is active',
   E'Hello {{recipient_name}},\n\nYour Project Odysseus {{account_role}} onboarding is complete.\n\n{{next_steps}}\n\nSign in here: {{portal_url}}\n\nWarm regards,\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","account_role","next_steps"]'::jsonb, true),

  ('allocation-changed.email', 'Tutor allocation update (Email)', 'email', 'allocation', 'transactional',
   'Tutor allocation updated for {{client_name}}',
   E'Hello {{recipient_name}},\n\n{{client_name}} has been matched with tutor {{tutor_name}} for {{subject_name}} ({{effective_from}}).\n\nSign in to view tutoring details: {{portal_url}}\n\nWarm regards,\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","client_name","tutor_name","subject_name","effective_from"]'::jsonb, true),

  ('allocation-changed.whatsapp', 'Tutor allocation update (WhatsApp)', 'whatsapp', 'allocation', 'transactional',
   null,
   'Hello {{recipient_name}}, {{client_name}} has been allocated to tutor {{tutor_name}} for {{subject_name}} from {{effective_from}}. View details in Project Odysseus.',
   'project_odysseus_allocation_changed', 'pending_approval', 'en_ZA', '["recipient_name","client_name","tutor_name","subject_name","effective_from"]'::jsonb, true),

  ('tutor-allocation-assigned.email', 'Tutor new allocation notice (Email)', 'email', 'allocation', 'transactional',
   'New tutoring allocation: {{assignment_summary}}',
   E'Hello {{recipient_name}},\n\nYou have been assigned to {{assignment_summary}} ({{effective_from}}).\n\nPlease review your schedule and roster in the tutor portal: {{portal_url}}\n\nWarm regards,\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","assignment_summary","effective_from"]'::jsonb, true),

  ('class-changed.email', 'Class allocation update (Email)', 'email', 'allocation', 'transactional',
   'Class update for {{client_name}}: {{class_name}}',
   E'Hello {{recipient_name}},\n\n{{client_name}} is enrolled in {{class_name}} ({{subject_name}}) with tutor {{tutor_name}}.\n\nSign in to review class details: {{portal_url}}\n\nWarm regards,\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","client_name","class_name","subject_name","tutor_name"]'::jsonb, true),

  ('class-changed.whatsapp', 'Class allocation update (WhatsApp)', 'whatsapp', 'allocation', 'transactional',
   null,
   'Hello {{recipient_name}}, {{client_name}} is enrolled in {{class_name}} ({{subject_name}}) with tutor {{tutor_name}}. View details in Project Odysseus.',
   'project_odysseus_class_changed', 'pending_approval', 'en_ZA', '["recipient_name","client_name","class_name","subject_name","tutor_name"]'::jsonb, true),

  ('session-rescheduled.email', 'Session rescheduled notice (Email)', 'email', 'session', 'transactional',
   'Tutoring session moved to {{session_date}} at {{start_time}}',
   E'Hello {{recipient_name}},\n\nThe tutoring session for {{client_name}} with {{tutor_name}} has been rescheduled from {{previous_slot}} to {{session_date}} at {{start_time}} (South African time).\n\nMode: {{mode}}\nLocation or link: {{location}}\n\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","client_name","tutor_name","previous_slot","session_date","start_time","mode","location"]'::jsonb, true),

  ('session-rescheduled.whatsapp', 'Session rescheduled notice (WhatsApp)', 'whatsapp', 'session', 'transactional',
   null,
   'Hello {{recipient_name}}, tutoring for {{client_name}} with {{tutor_name}} moved from {{previous_slot}} to {{session_date}} at {{start_time}} (SA time). Mode: {{mode}}.',
   'project_odysseus_session_rescheduled', 'pending_approval', 'en_ZA', '["recipient_name","client_name","tutor_name","previous_slot","session_date","start_time","mode"]'::jsonb, true),

  ('session-cancelled.email', 'Session cancelled notice (Email)', 'email', 'session', 'transactional',
   'Tutoring session cancelled: {{session_date}} at {{start_time}}',
   E'Hello {{recipient_name}},\n\nThe tutoring session for {{client_name}} with {{tutor_name}} scheduled for {{session_date}} at {{start_time}} (South African time) has been cancelled.\n\nIf you need to arrange a replacement session, please contact your coordinator or sign in to the portal: {{portal_url}}\n\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","client_name","tutor_name","session_date","start_time"]'::jsonb, true),

  ('session-cancelled.whatsapp', 'Session cancelled notice (WhatsApp)', 'whatsapp', 'session', 'transactional',
   null,
   'Hello {{recipient_name}}, the tutoring session for {{client_name}} with {{tutor_name}} on {{session_date}} at {{start_time}} (SA time) has been cancelled. Contact your coordinator to reschedule.',
   'project_odysseus_session_cancelled', 'pending_approval', 'en_ZA', '["recipient_name","client_name","tutor_name","session_date","start_time"]'::jsonb, true),

  ('assignment-published.email', 'Assignment published (Email)', 'email', 'assignment', 'transactional',
   'New {{work_type}}: {{assignment_title}}',
   E'Hello {{recipient_name}},\n\nA new {{work_type}} ({{assignment_title}}) for {{subject_name}} has been published for {{client_name}}.\n\nDue: {{due_at}}\n\nSign in to open the task and submit work: {{portal_url}}\n\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","client_name","work_type","assignment_title","subject_name","due_at"]'::jsonb, true),

  ('assignment-published.whatsapp', 'Assignment published (WhatsApp)', 'whatsapp', 'assignment', 'transactional',
   null,
   'Hello {{recipient_name}}, new {{work_type}} "{{assignment_title}}" ({{subject_name}}) is available for {{client_name}}. Due: {{due_at}}. Open it in Project Odysseus.',
   'project_odysseus_assignment_published', 'pending_approval', 'en_ZA', '["recipient_name","client_name","work_type","assignment_title","subject_name","due_at"]'::jsonb, true),

  ('assignment-reminder.email', 'Assignment deadline reminder (Email)', 'email', 'assignment', 'transactional',
   'Deadline reminder: {{assignment_title}} due {{due_at}}',
   E'Hello {{recipient_name}},\n\nFriendly reminder that {{client_name}} has an upcoming {{work_type}} deadline:\n\nTask: {{assignment_title}} ({{subject_name}})\nDue: {{due_at}} (South African time)\n\nSign in to submit before the deadline: {{portal_url}}\n\nProject Odysseus',
   null, 'not_required', 'en_ZA', '["recipient_name","client_name","work_type","assignment_title","subject_name","due_at"]'::jsonb, true),

  ('assignment-reminder.whatsapp', 'Assignment deadline reminder (WhatsApp)', 'whatsapp', 'assignment', 'transactional',
   null,
   'Hello {{recipient_name}}, reminder: {{client_name}}''s {{work_type}} "{{assignment_title}}" ({{subject_name}}) is due {{due_at}} (SA time).',
   'project_odysseus_assignment_reminder', 'pending_approval', 'en_ZA', '["recipient_name","client_name","work_type","assignment_title","subject_name","due_at"]'::jsonb, true),

  ('ops-exception-alert.email', 'Internal operational exception digest (Email)', 'email', 'operational_alert', 'operational',
   'Project Odysseus operations alert: {{total_exceptions}} items need review',
   E'Hello {{recipient_name}},\n\nProject Odysseus detected {{total_exceptions}} unresolved operational communication or background job exceptions as at {{observed_at}} (South African time).\n\nSummary (sanitised counts only):\n{{exception_summary}}\n\nReview and recover items in the Admin Action Centre and Communications workspace: {{portal_url}}\n\nProject Odysseus Operations',
   null, 'not_required', 'en_ZA', '["recipient_name","total_exceptions","observed_at","exception_summary"]'::jsonb, true)
on conflict (key) do nothing;

-- ============================================================================
-- 4. Preferences, client view & message/outbox schema extensions
-- ============================================================================

alter table public.communication_preferences
  add column if not exists session_reminders_enabled boolean not null default true,
  add column if not exists academic_updates_enabled boolean not null default true,
  add column if not exists marketing_opt_in boolean not null default false;

alter table public.communication_messages
  alter column student_id drop not null,
  alter column organization_id drop not null;

alter table public.communication_messages
  drop constraint if exists communication_messages_category_check;
alter table public.communication_messages
  add constraint communication_messages_category_check
  check (category in (
    'invoice', 'receipt', 'payment_reminder', 'general',
    'onboarding', 'allocation', 'session', 'assignment',
    'progress_report', 'operational_alert'
  ));

alter table public.communication_messages
  drop constraint if exists communication_messages_status_check;
alter table public.communication_messages
  add constraint communication_messages_status_check
  check (status in (
    'scheduled', 'queued', 'processing', 'sent', 'delivered', 'read',
    'failed', 'dead_lettered', 'blocked', 'cancelled', 'unknown'
  ));

alter table public.communication_messages
  add column if not exists recipient_profile_id uuid references public.profiles(id) on delete set null,
  add column if not exists recipient_role text not null default 'guardian',
  add column if not exists trigger_event text not null default 'manual',
  add column if not exists message_class text not null default 'transactional',
  add column if not exists failure_category text,
  add column if not exists processing_started_at timestamptz,
  add column if not exists last_attempted_at timestamptz,
  add column if not exists unknown_at timestamptz,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancellation_reason text,
  add column if not exists manual_retry_count integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'communication_messages_subject_ref_check'
      and conrelid = 'public.communication_messages'::regclass
  ) then
    alter table public.communication_messages
      add constraint communication_messages_subject_ref_check
      check (student_id is not null or recipient_profile_id is not null);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'communication_messages_recipient_role_check'
      and conrelid = 'public.communication_messages'::regclass
  ) then
    alter table public.communication_messages
      add constraint communication_messages_recipient_role_check
      check (recipient_role in ('guardian', 'student', 'tutor', 'admin', 'system'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'communication_messages_message_class_check'
      and conrelid = 'public.communication_messages'::regclass
  ) then
    alter table public.communication_messages
      add constraint communication_messages_message_class_check
      check (message_class in ('transactional', 'operational', 'marketing'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'communication_messages_manual_retry_count_check'
      and conrelid = 'public.communication_messages'::regclass
  ) then
    alter table public.communication_messages
      add constraint communication_messages_manual_retry_count_check
      check (manual_retry_count >= 0);
  end if;
end $$;

-- Backfill trigger_event for existing historical rows.
update public.communication_messages
set trigger_event = case
  when related_type = 'student_invoice' and category = 'invoice' then 'invoice.issued'
  when related_type = 'student_invoice' and category = 'payment_reminder' then 'payment.overdue_reminder'
  when related_type = 'payment_receipt' then 'payment.receipt'
  when related_type = 'tutoring_session' then 'session.reminder'
  when related_type = 'student_progress_report' then 'progress_report.released'
  else 'manual'
end
where trigger_event = 'manual'
  and related_type is not null
  and related_type <> 'manual';

create index if not exists communication_messages_trigger_created_idx
  on public.communication_messages (trigger_event, created_at desc);

create index if not exists communication_messages_attention_idx
  on public.communication_messages (status, updated_at desc)
  where status in ('failed', 'dead_lettered', 'blocked', 'unknown');

create index if not exists communication_messages_recipient_profile_idx
  on public.communication_messages (recipient_profile_id, created_at desc)
  where recipient_profile_id is not null;

-- Ensure POPIA erasure redactions also cancel rows previously in `unknown` state.
create or replace function private.cancel_erased_unknown_communication()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.blocked_reason = 'subject_erased' and new.status = 'unknown' then
    new.status := 'cancelled';
    new.cancelled_at := coalesce(new.cancelled_at, now());
    new.cancellation_reason := 'subject_erased';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_cancel_erased_unknown_communication on public.communication_messages;
create trigger trg_cancel_erased_unknown_communication
  before update of blocked_reason on public.communication_messages
  for each row execute function private.cancel_erased_unknown_communication();

-- Extend notification_outbox_events with cancellation & admin operational visibility.
alter table public.notification_outbox_events
  drop constraint if exists notification_outbox_events_status_check;

alter table public.notification_outbox_events
  add constraint notification_outbox_events_status_check
  check (status in ('pending', 'processing', 'dispatched', 'dead_lettered', 'cancelled'));

alter table public.notification_outbox_events
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancellation_reason text,
  add column if not exists related_type text,
  add column if not exists related_id uuid;

create index if not exists notification_outbox_events_related_idx
  on public.notification_outbox_events (related_type, related_id)
  where related_id is not null and status in ('pending', 'processing');

drop policy if exists notification_outbox_events_admin_read on public.notification_outbox_events;
create policy notification_outbox_events_admin_read
  on public.notification_outbox_events
  for select to authenticated
  using ((select public.is_platform_admin()));

grant select on public.notification_outbox_events to authenticated;

-- ============================================================================
-- 5. Validation, timezone, recipient governance & channel selection helpers
-- ============================================================================

create or replace function private.is_valid_communication_email(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_email is not null
    and char_length(btrim(p_email)) between 5 and 254
    and lower(btrim(p_email)) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
    and lower(btrim(p_email)) not like '%.invalid'
    and lower(btrim(p_email)) <> 'redacted@removed.invalid';
$$;

create or replace function private.normalize_whatsapp_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_digits text;
begin
  if p_phone is null then
    return null;
  end if;
  v_digits := regexp_replace(btrim(p_phone), '\D', '', 'g');
  if v_digits = '' or v_digits ~ '^0+$' then
    return null;
  end if;
  -- Normalise South African 10-digit local format (0XX XXX XXXX -> 27XXXXXXXXX).
  if v_digits ~ '^0[1-9][0-9]{8}$' then
    v_digits := '27' || substr(v_digits, 2);
  end if;
  if char_length(v_digits) between 10 and 15 and v_digits ~ '^[1-9][0-9]{9,14}$' then
    return v_digits;
  end if;
  return null;
end;
$$;

create or replace function private.is_within_sast_send_window(
  p_start_hour integer,
  p_end_hour integer,
  p_at timestamptz default now()
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    extract(hour from (coalesce(p_at, now()) at time zone 'Africa/Johannesburg'))::integer >= coalesce(p_start_hour, 0)
    and extract(hour from (coalesce(p_at, now()) at time zone 'Africa/Johannesburg'))::integer < coalesce(p_end_hour, 24);
$$;

create or replace function private.assert_safe_communication_variables(p_variables jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_key text;
begin
  if p_variables is null or jsonb_typeof(p_variables) <> 'object' then
    raise exception 'communication_invalid_variables' using errcode = '22023';
  end if;
  for v_key in select key from jsonb_object_keys(p_variables) as key loop
    if lower(v_key) ~ '(^|_)(password|temporary_password|temp_password|secret|token|api_key|action_link|magic_link|reset_link|memo_url|marking_memo|answer_key|model_answer|correct_answer|tutor_private_notes|learner_struggles)($|_)' then
      raise exception 'communication_sensitive_payload_forbidden' using errcode = '22023';
    end if;
  end loop;
end;
$$;

revoke all on function private.is_valid_communication_email(text) from public, anon, authenticated, service_role;
revoke all on function private.normalize_whatsapp_phone(text) from public, anon, authenticated, service_role;
revoke all on function private.is_within_sast_send_window(integer, integer, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.assert_safe_communication_variables(jsonb) from public, anon, authenticated, service_role;

-- Update communication_clients view to include archival filtering, billing
-- recipient priority awareness, expanded preferences, and contact validity.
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
  (primary_guardian.id is not null) as has_authorized_guardian
from public.students s
join public.profiles p on p.id = s.profile_id
left join public.communication_preferences cp on cp.student_id = s.id
left join lateral (
  select g.*
  from public.student_guardians sg
  join public.guardians g on g.id = sg.guardian_id
  where sg.student_id = s.id
    and sg.status = 'active'
    and g.status = 'active'
    and g.archived_at is null
    and (sg.can_receive_reports or sg.is_billing_recipient)
  order by sg.is_primary desc, sg.is_billing_recipient desc, sg.created_at, sg.id
  limit 1
) primary_guardian on true
where s.status = 'active'
  and s.archived_at is null
  and p.account_status = 'active'
  and (select public.is_platform_admin());

revoke all on public.communication_clients from public, anon, authenticated;
grant select on public.communication_clients to authenticated;

-- Governance permission check across preferences, guardian permissions,
-- active account state, and transactional vs marketing separation.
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
  v_is_billing boolean := p_category in ('invoice', 'receipt', 'payment_reminder');
begin
  if p_channel not in ('email', 'whatsapp') then
    return false;
  end if;

  -- Internal operational alerts or staff-only messages have no student_id.
  if p_student_id is null then
    return p_message_class <> 'marketing';
  end if;

  -- Student and profile must be active, non-archived, and not pending erasure.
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

  -- When targeting a guardian, verify active non-archived link & authority.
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
      and (
        (v_is_billing and (sg.is_billing_recipient or sg.can_receive_reports))
        or (not v_is_billing and sg.can_receive_reports)
      );

    if not found then
      return false;
    end if;
  end if;

  select * into v_preferences
  from public.communication_preferences
  where student_id = p_student_id;

  -- Marketing messages ALWAYS require explicit opt-in.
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

-- Keep legacy 4-arg signature delegating cleanly to 6-arg helper.
create or replace function private.communication_allowed(
  p_student_id uuid,
  p_guardian_id uuid,
  p_channel text,
  p_category text
)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select private.communication_allowed(p_student_id, p_guardian_id, p_channel, p_category, 'transactional', null);
$$;

revoke all on function private.communication_allowed(uuid, uuid, text, text, text, text) from public, anon, authenticated, service_role;
revoke all on function private.communication_allowed(uuid, uuid, text, text) from public, anon, authenticated, service_role;

-- Resolve the authorised, validated recipient for a student communication.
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
    and (
      (v_is_billing and (sg.is_billing_recipient or sg.can_receive_reports))
      or (not v_is_billing and sg.can_receive_reports)
    )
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

  -- For progress reports, never fall back to an unauthorised guardian; only
  -- fall back to the student's own verified contact when no guardian exists at all.
  select exists (
    select 1 from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where sg.student_id = p_student_id
      and sg.status = 'active'
      and g.status = 'active'
      and g.archived_at is null
  ) into v_has_any_guardian_link;

  if p_category = 'progress_report' and v_has_any_guardian_link then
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

-- Check whether an automation rule's WhatsApp template is active AND confirmed
-- approved in Meta Business Manager before routing automated traffic to WhatsApp.
create or replace function private.whatsapp_template_ready_for_rule(
  p_rule_key text
)
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_template_key text := case p_rule_key
    when 'allocation.changed' then 'allocation-changed.whatsapp'
    when 'class.changed' then 'class-changed.whatsapp'
    when 'session.reminder' then 'session-reminder.whatsapp'
    when 'session.rescheduled' then 'session-rescheduled.whatsapp'
    when 'session.cancelled' then 'session-cancelled.whatsapp'
    when 'assignment.published' then 'assignment-published.whatsapp'
    when 'assignment.deadline_reminder' then 'assignment-reminder.whatsapp'
    when 'invoice.issued' then 'invoice.whatsapp'
    when 'payment.receipt' then 'receipt.whatsapp'
    when 'payment.overdue_reminder' then 'payment-reminder.whatsapp'
    when 'progress_report.released' then 'progress-report.whatsapp'
    else null
  end;
begin
  if v_template_key is null then
    return false;
  end if;
  return exists (
    select 1
    from public.communication_templates t
    where t.key = v_template_key
      and t.channel = 'whatsapp'
      and t.active
      and t.provider_template_status = 'approved'
  );
end;
$$;

revoke all on function private.whatsapp_template_ready_for_rule(text) from public, anon, authenticated, service_role;

-- Select non-redundant channels according to the approved automation rule.
create or replace function private.select_automation_channels(
  p_rule_key text,
  p_student_id uuid,
  p_category text
)
returns text[]
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_rule public.communication_automation_rules%rowtype;
  v_email_rec record;
  v_wa_rec record;
  v_email_ok boolean := false;
  v_wa_ok boolean := false;
  v_wa_template_ready boolean := private.whatsapp_template_ready_for_rule(p_rule_key);
  v_guardian_pref text;
begin
  select * into v_rule
  from public.communication_automation_rules
  where rule_key = p_rule_key;

  if not found or not v_rule.enabled then
    return '{}'::text[];
  end if;
  if v_rule.requires_human_approval and not v_rule.governance_policy_approved then
    return '{}'::text[];
  end if;

  if v_rule.channel_strategy = 'email_only' then
    return array['email'];
  elsif v_rule.channel_strategy = 'whatsapp_only' then
    return case when v_wa_template_ready then array['whatsapp'] else '{}'::text[] end;
  elsif v_rule.channel_strategy = 'all_enabled' then
    return case when v_wa_template_ready then array['email', 'whatsapp'] else array['email'] end;
  end if;

  -- Default 'preferred_single': avoid redundant blasts across both channels.
  select * into v_email_rec from private.resolve_communication_recipient(p_student_id, 'email', p_category);
  if found and private.communication_allowed(p_student_id, v_email_rec.guardian_id, 'email', p_category, v_rule.message_class, p_rule_key) then
    v_email_ok := true;
  end if;

  if v_wa_template_ready then
    select * into v_wa_rec from private.resolve_communication_recipient(p_student_id, 'whatsapp', p_category);
    if found and private.communication_allowed(p_student_id, v_wa_rec.guardian_id, 'whatsapp', p_category, v_rule.message_class, p_rule_key) then
      v_wa_ok := true;
    end if;
  end if;

  if v_wa_ok and not v_email_ok then
    return array['whatsapp'];
  end if;
  if v_email_ok and not v_wa_ok then
    return array['email'];
  end if;
  if v_email_ok and v_wa_ok then
    -- Respect guardian's explicit single-channel preference when both are enabled.
    if v_wa_rec.guardian_id is not null then
      select lower(communication_preference) into v_guardian_pref
      from public.guardians where id = v_wa_rec.guardian_id;
      if v_guardian_pref = 'whatsapp' then
        return array['whatsapp'];
      end if;
    end if;
    return array['email'];
  end if;

  -- If neither channel is currently allowed, return empty so we don't spam
  -- blocked rows on background automation triggers.
  return '{}'::text[];
end;
$$;

revoke all on function private.select_automation_channels(text, uuid, text) from public, anon, authenticated, service_role;

-- ============================================================================
-- 6. Outbox enqueue, pre-dispatch validity, claiming, completion, failure &
--    webhook delivery reconciliation
-- ============================================================================

drop function if exists private.enqueue_communication_message(uuid, text, text, jsonb, text, uuid, text, timestamptz, uuid, text, uuid);

create or replace function private.enqueue_communication_message(
  p_student_id uuid,
  p_channel text,
  p_template_key text,
  p_variables jsonb,
  p_related_type text,
  p_related_id uuid,
  p_idempotency_key text,
  p_scheduled_at timestamptz,
  p_created_by uuid,
  p_document_kind text default null,
  p_document_id uuid default null,
  p_trigger_event text default 'manual',
  p_message_class text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_template public.communication_templates%rowtype;
  v_recipient record;
  v_id uuid;
  v_variables jsonb := coalesce(p_variables, '{}'::jsonb);
  v_subject text;
  v_body text;
  v_key text;
  v_value text;
  v_required text;
  v_allowed boolean;
  v_status text;
  v_class text;
begin
  if p_channel not in ('email', 'whatsapp') then
    raise exception 'communication_invalid_channel' using errcode = '22023';
  end if;
  perform private.assert_safe_communication_variables(v_variables);
  if p_idempotency_key is null or char_length(btrim(p_idempotency_key)) not between 1 and 240 then
    raise exception 'communication_invalid_request' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.students s
    join public.profiles p on p.id = s.profile_id
    where s.id = p_student_id
      and s.status = 'active'
      and s.archived_at is null
      and p.account_status = 'active'
  ) or exists (
    select 1 from public.privacy_requests pr
    where pr.subject_student_id = p_student_id
      and pr.request_type = 'deletion'
      and pr.status = 'pending'
  ) then
    raise exception 'communication_client_unavailable' using errcode = '22023';
  end if;

  select * into v_template
  from public.communication_templates
  where key = p_template_key
    and channel = p_channel
    and active
  order by version desc
  limit 1;
  if not found then
    raise exception 'communication_template_unavailable' using errcode = '22023';
  end if;
  if p_channel = 'whatsapp' and v_template.provider_template_status <> 'approved' then
    raise exception 'communication_template_not_approved' using errcode = '22023';
  end if;

  select * into v_recipient
  from private.resolve_communication_recipient(p_student_id, p_channel, v_template.category);
  if not found then
    return null;
  end if;

  v_variables := v_variables || jsonb_build_object(
    'client_name', v_recipient.student_name,
    'recipient_name', v_recipient.recipient_name
  );
  for v_required in select jsonb_array_elements_text(v_template.variable_names) loop
    if v_required <> 'portal_url' and not (v_variables ? v_required) then
      raise exception 'communication_missing_variable' using errcode = '22023';
    end if;
  end loop;

  v_subject := v_template.subject;
  v_body := v_template.body;
  for v_key, v_value in select key, value from jsonb_each_text(v_variables) loop
    v_subject := replace(coalesce(v_subject, ''), '{{' || v_key || '}}', left(v_value, 2000));
    v_body := replace(v_body, '{{' || v_key || '}}', left(v_value, 10000));
  end loop;

  v_class := coalesce(nullif(btrim(coalesce(p_message_class, '')), ''), v_template.message_class, 'transactional');
  v_allowed := private.communication_allowed(p_student_id, v_recipient.guardian_id, p_channel, v_template.category, v_class, p_trigger_event);
  v_status := case
    when not v_allowed then 'blocked'
    when coalesce(p_scheduled_at, now()) > now() then 'scheduled'
    else 'queued'
  end;

  insert into public.communication_messages (
    organization_id, student_id, guardian_id, recipient_profile_id, recipient_role,
    template_id, template_key, template_version, channel, category, message_class,
    trigger_event, recipient_name, recipient_email, recipient_phone,
    subject_snapshot, body_snapshot, provider_template_name_snapshot,
    provider_language_snapshot, variable_names_snapshot, variables_json,
    related_type, related_id, document_kind, document_id, idempotency_key,
    status, blocked_reason, failure_category, scheduled_at, next_attempt_at, created_by
  ) values (
    v_recipient.organization_id, p_student_id, v_recipient.guardian_id,
    v_recipient.recipient_profile_id, v_recipient.recipient_role,
    v_template.id, v_template.key, v_template.version, v_template.channel, v_template.category, v_class,
    coalesce(nullif(btrim(coalesce(p_trigger_event, '')), ''), 'manual'),
    v_recipient.recipient_name, v_recipient.recipient_email, v_recipient.recipient_phone,
    nullif(v_subject, ''), v_body, v_template.provider_template_name,
    v_template.provider_language, v_template.variable_names, v_variables,
    p_related_type, p_related_id, p_document_kind, p_document_id,
    left(btrim(p_idempotency_key), 240),
    v_status,
    case when v_status = 'blocked' then 'communication_preference' end,
    case when v_status = 'blocked' then 'preference_opt_out' end,
    coalesce(p_scheduled_at, now()), coalesce(p_scheduled_at, now()), p_created_by
  ) on conflict (idempotency_key) do update
    set updated_at = public.communication_messages.updated_at
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function private.enqueue_communication_message(uuid, text, text, jsonb, text, uuid, text, timestamptz, uuid, text, uuid, text, text)
  from public, anon, authenticated, service_role;

-- Enqueue transactional/operational email directly to a profile (tutor, parent,
-- student during onboarding, or active platform admin for ops exceptions).
create or replace function private.enqueue_profile_communication(
  p_profile_id uuid,
  p_template_key text,
  p_variables jsonb,
  p_related_type text,
  p_related_id uuid,
  p_idempotency_key text,
  p_trigger_event text,
  p_created_by uuid default null,
  p_student_id uuid default null,
  p_scheduled_at timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_template public.communication_templates%rowtype;
  v_org_id uuid;
  v_variables jsonb := coalesce(p_variables, '{}'::jsonb);
  v_subject text;
  v_body text;
  v_key text;
  v_value text;
  v_required text;
  v_recipient_role text;
  v_id uuid;
begin
  perform private.assert_safe_communication_variables(v_variables);
  if p_profile_id is null or p_idempotency_key is null or char_length(btrim(p_idempotency_key)) not between 1 and 240 then
    return null;
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = p_profile_id
    and p.account_status = 'active';
  if not found or not private.is_valid_communication_email(v_profile.email) then
    return null;
  end if;

  select * into v_template
  from public.communication_templates
  where key = p_template_key
    and channel = 'email'
    and active
  order by version desc
  limit 1;
  if not found then
    return null;
  end if;

  if p_student_id is not null then
    select s.organization_id into v_org_id from public.students s where s.id = p_student_id;
  end if;
  if v_org_id is null then
    select om.organization_id into v_org_id
    from public.organization_members om
    where om.profile_id = p_profile_id
      and om.status in ('active', 'approved')
    order by om.created_at asc
    limit 1;
  end if;

  v_variables := v_variables || jsonb_build_object('recipient_name', v_profile.full_name);
  for v_required in select jsonb_array_elements_text(v_template.variable_names) loop
    if v_required <> 'portal_url' and not (v_variables ? v_required) then
      raise exception 'communication_missing_variable' using errcode = '22023';
    end if;
  end loop;

  v_subject := v_template.subject;
  v_body := v_template.body;
  for v_key, v_value in select key, value from jsonb_each_text(v_variables) loop
    v_subject := replace(coalesce(v_subject, ''), '{{' || v_key || '}}', left(v_value, 2000));
    v_body := replace(v_body, '{{' || v_key || '}}', left(v_value, 10000));
  end loop;

  v_recipient_role := case v_profile.role::text
    when 'parent' then 'guardian'
    when 'tutor' then 'tutor'
    when 'admin' then 'admin'
    when 'student' then 'student'
    else 'system'
  end;

  insert into public.communication_messages (
    organization_id, student_id, guardian_id, recipient_profile_id, recipient_role,
    template_id, template_key, template_version, channel, category, message_class,
    trigger_event, recipient_name, recipient_email, recipient_phone,
    subject_snapshot, body_snapshot, provider_template_name_snapshot,
    provider_language_snapshot, variable_names_snapshot, variables_json,
    related_type, related_id, idempotency_key, status,
    scheduled_at, next_attempt_at, created_by
  ) values (
    v_org_id, p_student_id, null, v_profile.id, v_recipient_role,
    v_template.id, v_template.key, v_template.version, 'email', v_template.category, v_template.message_class,
    coalesce(nullif(btrim(coalesce(p_trigger_event, '')), ''), 'manual'),
    v_profile.full_name, lower(btrim(v_profile.email)), null,
    nullif(v_subject, ''), v_body, null,
    v_template.provider_language, v_template.variable_names, v_variables,
    p_related_type, p_related_id, left(btrim(p_idempotency_key), 240),
    case when coalesce(p_scheduled_at, now()) > now() then 'scheduled' else 'queued' end,
    coalesce(p_scheduled_at, now()), coalesce(p_scheduled_at, now()), p_created_by
  ) on conflict (idempotency_key) do update
    set updated_at = public.communication_messages.updated_at
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function private.enqueue_profile_communication(uuid, text, jsonb, text, uuid, text, text, uuid, uuid, timestamptz)
  from public, anon, authenticated, service_role;

-- Pre-dispatch business freshness check: returns a sanitised cancellation
-- reason if the message is now stale, superseded, or tied to a deactivated account.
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
        and (
          (p_message.category in ('invoice', 'receipt', 'payment_reminder') and (sg.is_billing_recipient or sg.can_receive_reports))
          or (p_message.category not in ('invoice', 'receipt', 'payment_reminder') and sg.can_receive_reports)
        )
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
      if not found or v_session.scheduling_status = 'cancelled' then
        return 'session_cancelled';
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

-- Update set_communication_preferences (backward-compatible defaulted args).
drop function if exists public.set_communication_preferences(uuid, boolean, boolean, boolean, text);

create or replace function public.set_communication_preferences(
  p_student_id uuid,
  p_email_enabled boolean,
  p_whatsapp_enabled boolean,
  p_payment_reminders_enabled boolean,
  p_notes text default null,
  p_session_reminders_enabled boolean default null,
  p_academic_updates_enabled boolean default null,
  p_marketing_opt_in boolean default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_existing public.communication_preferences%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'communication_admin_required' using errcode = '42501';
  end if;
  if p_student_id is null or p_email_enabled is null or p_whatsapp_enabled is null
     or p_payment_reminders_enabled is null or char_length(coalesce(p_notes, '')) > 1000 then
    raise exception 'communication_invalid_preferences' using errcode = '22023';
  end if;

  select * into v_existing from public.communication_preferences where student_id = p_student_id;

  insert into public.communication_preferences (
    student_id, email_enabled, whatsapp_enabled, payment_reminders_enabled,
    session_reminders_enabled, academic_updates_enabled, marketing_opt_in,
    notes, updated_by, updated_at
  ) values (
    p_student_id,
    p_email_enabled,
    p_whatsapp_enabled,
    p_payment_reminders_enabled,
    coalesce(p_session_reminders_enabled, v_existing.session_reminders_enabled, true),
    coalesce(p_academic_updates_enabled, v_existing.academic_updates_enabled, true),
    coalesce(p_marketing_opt_in, v_existing.marketing_opt_in, false),
    nullif(btrim(p_notes), ''),
    public.current_profile_id(),
    now()
  )
  on conflict (student_id) do update set
    email_enabled = excluded.email_enabled,
    whatsapp_enabled = excluded.whatsapp_enabled,
    payment_reminders_enabled = excluded.payment_reminders_enabled,
    session_reminders_enabled = excluded.session_reminders_enabled,
    academic_updates_enabled = excluded.academic_updates_enabled,
    marketing_opt_in = excluded.marketing_opt_in,
    notes = excluded.notes,
    updated_by = excluded.updated_by,
    updated_at = now()
  returning student_id into v_id;

  perform public.log_audit_event(
    'communication.preferences_updated',
    'student',
    p_student_id::text,
    jsonb_build_object(
      'email_enabled', p_email_enabled,
      'whatsapp_enabled', p_whatsapp_enabled,
      'payment_reminders_enabled', p_payment_reminders_enabled,
      'session_reminders_enabled', coalesce(p_session_reminders_enabled, v_existing.session_reminders_enabled, true),
      'academic_updates_enabled', coalesce(p_academic_updates_enabled, v_existing.academic_updates_enabled, true),
      'marketing_opt_in', coalesce(p_marketing_opt_in, v_existing.marketing_opt_in, false)
    )
  );

  return v_id;
end;
$$;

revoke all on function public.set_communication_preferences(uuid, boolean, boolean, boolean, text, boolean, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.set_communication_preferences(uuid, boolean, boolean, boolean, text, boolean, boolean, boolean)
  to authenticated;

-- Hardened claim_next_communication_message:
-- 1. Safely resolves expired processing leases (WhatsApp or max-attempts -> `unknown`;
--    Resend with Idempotency-Key and remaining attempts -> bounded backoff `queued`).
-- 2. Evaluates freshness/account-active/preference rules per candidate under
--    FOR UPDATE SKIP LOCKED so concurrent workers never contend or send stale items.
create or replace function public.claim_next_communication_message()
returns setof public.communication_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expired public.communication_messages%rowtype;
  v_candidate public.communication_messages%rowtype;
  v_claimed public.communication_messages%rowtype;
  v_invalidation text;
  v_guard integer := 0;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  -- Sweep expired processing leases safely without infinite retries or duplicate WhatsApp sends.
  for v_expired in
    select *
    from public.communication_messages m
    where m.status = 'processing'
      and m.lease_expires_at is not null
      and m.lease_expires_at <= now()
    order by m.lease_expires_at, m.created_at
    limit 25
    for update skip locked
  loop
    if v_expired.channel = 'whatsapp' or v_expired.attempt_count >= v_expired.max_attempts then
      update public.communication_messages
      set status = 'unknown',
          unknown_at = now(),
          failure_category = 'worker_lease_expired',
          last_error = 'worker_lease_expired_ambiguous',
          claim_token = null,
          lease_expires_at = null,
          updated_at = now()
      where id = v_expired.id;

      insert into public.communication_delivery_events
        (message_id, provider, event_type, status, occurred_at, payload_json)
      values (
        v_expired.id,
        coalesce(v_expired.provider, v_expired.channel),
        'worker_lease_expired',
        'unknown',
        now(),
        jsonb_build_object('attempt_count', v_expired.attempt_count, 'reason', 'ambiguous_lease_expiry')
      );
    else
      -- Resend carries deterministic Idempotency-Key per message id; safe to re-queue with backoff.
      update public.communication_messages
      set status = 'queued',
          next_attempt_at = now() + make_interval(secs => least(3600, 30 * (2 ^ least(v_expired.attempt_count, 7))::integer)),
          failure_category = 'worker_lease_expired',
          last_error = 'worker_lease_expired_requeued',
          claim_token = null,
          lease_expires_at = null,
          updated_at = now()
      where id = v_expired.id;

      insert into public.communication_delivery_events
        (message_id, provider, event_type, status, occurred_at, payload_json)
      values (
        v_expired.id,
        coalesce(v_expired.provider, v_expired.channel),
        'worker_lease_requeued',
        'queued',
        now(),
        jsonb_build_object('attempt_count', v_expired.attempt_count)
      );
    end if;
  end loop;

  -- Loop through due rows until we find one valid, allowed message to claim.
  while v_guard < 50 loop
    v_guard := v_guard + 1;

    select m.* into v_candidate
    from public.communication_messages m
    where m.status in ('scheduled', 'queued')
      and m.next_attempt_at <= now()
    order by m.next_attempt_at, m.created_at
    limit 1
    for update skip locked;

    if not found then
      return;
    end if;

    -- 1. Check whether the underlying entity/account/contact is still valid.
    v_invalidation := private.communication_invalidation_reason(v_candidate);
    if v_invalidation is not null then
      update public.communication_messages
      set status = 'cancelled',
          cancelled_at = now(),
          cancellation_reason = v_invalidation,
          failure_category = case when v_invalidation in ('account_deactivated', 'recipient_invalid') then v_invalidation else 'event_superseded' end,
          claim_token = null,
          lease_expires_at = null,
          updated_at = now()
      where id = v_candidate.id;

      insert into public.communication_delivery_events
        (message_id, provider, event_type, status, occurred_at, payload_json)
      values (
        v_candidate.id,
        coalesce(v_candidate.provider, v_candidate.channel),
        'dispatch_cancelled',
        'cancelled',
        now(),
        jsonb_build_object('reason', v_invalidation)
      );
      continue;
    end if;

    -- 2. Re-check preferences & guardian authority right before dispatch.
    if not private.communication_allowed(
      v_candidate.student_id, v_candidate.guardian_id,
      v_candidate.channel, v_candidate.category, v_candidate.message_class, v_candidate.trigger_event
    ) then
      update public.communication_messages
      set status = 'blocked',
          blocked_reason = 'communication_preference',
          failure_category = 'preference_opt_out',
          claim_token = null,
          lease_expires_at = null,
          updated_at = now()
      where id = v_candidate.id;

      insert into public.communication_delivery_events
        (message_id, provider, event_type, status, occurred_at, payload_json)
      values (
        v_candidate.id,
        coalesce(v_candidate.provider, v_candidate.channel),
        'dispatch_blocked',
        'blocked',
        now(),
        jsonb_build_object('reason', 'communication_preference')
      );
      continue;
    end if;

    -- 3. Guard against already-exhausted retries.
    if v_candidate.attempt_count >= v_candidate.max_attempts then
      update public.communication_messages
      set status = 'dead_lettered',
          failed_at = coalesce(failed_at, now()),
          failure_category = coalesce(failure_category, 'retries_exhausted'),
          claim_token = null,
          lease_expires_at = null,
          updated_at = now()
      where id = v_candidate.id;
      continue;
    end if;

    update public.communication_messages
    set status = 'processing',
        attempt_count = attempt_count + 1,
        processing_started_at = now(),
        last_attempted_at = now(),
        claim_token = gen_random_uuid(),
        lease_expires_at = now() + interval '5 minutes',
        updated_at = now()
    where id = v_candidate.id
    returning * into v_claimed;

    return next v_claimed;
    return;
  end loop;
end;
$$;

-- Provider acceptance (sent) is explicitly NOT confirmed recipient delivery.
create or replace function public.complete_communication_message(
  p_message_id uuid,
  p_claim_token uuid,
  p_provider text,
  p_provider_message_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  if p_provider not in ('resend', 'whatsapp') or nullif(btrim(p_provider_message_id), '') is null then
    raise exception 'communication_provider_result_invalid' using errcode = '22023';
  end if;

  update public.communication_messages
  set status = 'sent',
      provider = p_provider,
      provider_message_id = left(p_provider_message_id, 240),
      sent_at = now(),
      claim_token = null,
      lease_expires_at = null,
      last_error = null,
      failure_category = null,
      unknown_at = null,
      updated_at = now()
  where id = p_message_id
    and claim_token = p_claim_token
    and status = 'processing';

  if not found then
    raise exception 'communication_claim_lost' using errcode = '40001';
  end if;

  insert into public.communication_delivery_events
    (message_id, provider, event_type, status, occurred_at, payload_json)
  values (
    p_message_id,
    p_provider,
    'provider_accepted',
    'sent',
    now(),
    jsonb_build_object('confirmed_delivery', false)
  );
end;
$$;

-- Bounded retry / terminal failed / dead-lettered / unknown outcome recorder.
drop function if exists public.fail_communication_message(uuid, uuid, text, boolean);

create or replace function public.fail_communication_message(
  p_message_id uuid,
  p_claim_token uuid,
  p_error_code text,
  p_retryable boolean default true,
  p_failure_category text default null,
  p_outcome text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message public.communication_messages%rowtype;
  v_error text := left(coalesce(nullif(btrim(p_error_code), ''), 'dispatch_failed'), 300);
  v_category text := left(coalesce(nullif(btrim(p_failure_category), ''), case
    when p_outcome = 'unknown' then 'provider_timeout'
    when p_retryable then 'provider_transient_error'
    else 'provider_rejected'
  end), 80);
  v_next_status text;
  v_event_type text;
  v_event_status text;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  select * into v_message
  from public.communication_messages
  where id = p_message_id
    and claim_token = p_claim_token
    and status = 'processing'
  for update;

  if not found then
    raise exception 'communication_claim_lost' using errcode = '40001';
  end if;

  if p_outcome = 'unknown' then
    v_next_status := 'unknown';
    v_event_type := 'dispatch_ambiguous';
    v_event_status := 'unknown';
  elsif coalesce(p_retryable, true) and v_message.attempt_count < v_message.max_attempts then
    v_next_status := 'queued';
    v_event_type := 'dispatch_retry_scheduled';
    v_event_status := 'queued';
  elsif coalesce(p_retryable, true) then
    v_next_status := 'dead_lettered';
    v_event_type := 'dispatch_retries_exhausted';
    v_event_status := 'dead_lettered';
  else
    v_next_status := 'failed';
    v_event_type := 'dispatch_failed';
    v_event_status := 'failed';
  end if;

  update public.communication_messages
  set status = v_next_status,
      next_attempt_at = case
        when v_next_status = 'queued'
          then now() + make_interval(secs => least(3600, 30 * (2 ^ least(v_message.attempt_count, 7))::integer))
        else next_attempt_at
      end,
      claim_token = null,
      lease_expires_at = null,
      last_error = v_error,
      failure_category = v_category,
      failed_at = case when v_next_status in ('queued', 'failed', 'dead_lettered') then now() else failed_at end,
      unknown_at = case when v_next_status = 'unknown' then now() else unknown_at end,
      updated_at = now()
  where id = p_message_id;

  insert into public.communication_delivery_events
    (message_id, provider, event_type, status, occurred_at, payload_json)
  values (
    p_message_id,
    coalesce(v_message.provider, v_message.channel),
    v_event_type,
    v_event_status,
    now(),
    jsonb_build_object(
      'retryable', coalesce(p_retryable, true),
      'failure_category', v_category,
      'error', v_error,
      'attempt_count', v_message.attempt_count
    )
  );
end;
$$;

revoke all on function public.fail_communication_message(uuid, uuid, text, boolean, text, text)
  from public, anon, authenticated;
grant execute on function public.fail_communication_message(uuid, uuid, text, boolean, text, text)
  to service_role;

-- Hardened delivery receipt reconciliation:
-- - Idempotent on (provider, provider_event_id)
-- - Reconciles out-of-order/ambiguous (`unknown`) messages via provider_message_id OR p_message_id
-- - Never re-queues permanent bounces/complaints (`email.bounced`, `email.complained`, provider failure)
-- - Never downgrades `delivered` / `read` or mutates `cancelled` / `subject_erased` rows
drop function if exists public.record_communication_delivery(text, text, text, text, text, timestamptz, jsonb);

create or replace function public.record_communication_delivery(
  p_provider text,
  p_provider_message_id text,
  p_provider_event_id text,
  p_event_type text,
  p_status text,
  p_occurred_at timestamptz default now(),
  p_payload jsonb default '{}'::jsonb,
  p_failure_category text default null,
  p_message_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message public.communication_messages%rowtype;
  v_event_id uuid;
  v_category text := nullif(left(btrim(coalesce(p_failure_category, '')), 80), '');
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  select * into v_message
  from public.communication_messages
  where provider = p_provider
    and provider_message_id = p_provider_message_id
  for update;

  -- Out-of-order / timeout recovery via opaque correlation ID (e.g. WhatsApp biz_opaque_callback_data).
  if not found and p_message_id is not null then
    select * into v_message
    from public.communication_messages
    where id = p_message_id
      and (provider is null or provider = p_provider)
    for update;
  end if;

  if not found then
    raise exception 'communication_message_not_found' using errcode = 'P0002';
  end if;

  if v_message.status = 'cancelled' or v_message.blocked_reason = 'subject_erased' then
    return null;
  end if;

  insert into public.communication_delivery_events
    (message_id, provider, provider_event_id, event_type, status, occurred_at, payload_json)
  values (
    v_message.id,
    p_provider,
    nullif(left(p_provider_event_id, 240), ''),
    left(p_event_type, 120),
    nullif(left(p_status, 40), ''),
    coalesce(p_occurred_at, now()),
    coalesce(p_payload, '{}'::jsonb)
  )
  on conflict (provider, provider_event_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return (
      select id from public.communication_delivery_events
      where provider = p_provider
        and provider_event_id = left(p_provider_event_id, 240)
    );
  end if;

  update public.communication_messages
  set provider = coalesce(provider, p_provider),
      provider_message_id = coalesce(provider_message_id, left(p_provider_message_id, 240)),
      sent_at = case
        when p_status in ('sent', 'delivered', 'read') then coalesce(sent_at, p_occurred_at, now())
        else sent_at
      end,
      delivered_at = case
        when p_status in ('delivered', 'read') then coalesce(delivered_at, p_occurred_at, now())
        else delivered_at
      end,
      read_at = case
        when p_status = 'read' then coalesce(read_at, p_occurred_at, now())
        else read_at
      end,
      failed_at = case
        when p_status = 'failed' and status not in ('delivered', 'read') then coalesce(p_occurred_at, now())
        else failed_at
      end,
      unknown_at = case
        when p_status in ('sent', 'delivered', 'read') then null
        when p_status = 'unknown' and status not in ('delivered', 'read') then coalesce(p_occurred_at, now())
        else unknown_at
      end,
      status = case
        when p_status = 'read' then 'read'
        when p_status = 'delivered' and status <> 'read' then 'delivered'
        when p_status = 'sent' and status in ('processing', 'unknown') then 'sent'
        when p_status = 'failed' and status not in ('delivered', 'read') then 'failed'
        when p_status = 'unknown' and status in ('processing', 'sent') then 'unknown'
        else status
      end,
      failure_category = case
        when p_status in ('delivered', 'read') then null
        when p_status = 'failed' and status not in ('delivered', 'read')
          then coalesce(v_category, case
            when p_event_type = 'email.bounced' then 'recipient_bounce'
            when p_event_type = 'email.complained' then 'recipient_complaint'
            else 'provider_delivery_failed'
          end)
        when p_status = 'unknown' and status not in ('delivered', 'read')
          then coalesce(v_category, 'provider_status_unknown')
        when v_category is not null and status not in ('delivered', 'read') then v_category
        else failure_category
      end,
      last_error = case
        when p_status in ('delivered', 'read') then null
        when p_status in ('failed', 'unknown') and status not in ('delivered', 'read') then left(p_event_type, 300)
        else last_error
      end,
      claim_token = case when p_status in ('sent', 'delivered', 'read', 'failed', 'unknown') then null else claim_token end,
      lease_expires_at = case when p_status in ('sent', 'delivered', 'read', 'failed', 'unknown') then null else lease_expires_at end,
      updated_at = now()
  where id = v_message.id;

  return v_event_id;
end;
$$;

revoke all on function public.record_communication_delivery(text, text, text, text, text, timestamptz, jsonb, text, uuid)
  from public, anon, authenticated;
grant execute on function public.record_communication_delivery(text, text, text, text, text, timestamptz, jsonb, text, uuid)
  to service_role;

-- Safe manual retry: re-verifies freshness, account active state, preference
-- permission, and requires explicit confirmation for ambiguous `unknown` items.
drop function if exists public.retry_communication_message(uuid);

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
  set status = 'queued',
      next_attempt_at = now(),
      attempt_count = 0,
      manual_retry_count = manual_retry_count + 1,
      last_error = null,
      failure_category = null,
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

drop function if exists public.cancel_scheduled_communication(uuid);

create or replace function public.cancel_scheduled_communication(
  p_message_id uuid,
  p_reason text default 'admin_cancelled'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := left(coalesce(nullif(btrim(p_reason), ''), 'admin_cancelled'), 120);
begin
  if not public.is_platform_admin() then
    raise exception 'communication_admin_required' using errcode = '42501';
  end if;

  update public.communication_messages
  set status = 'cancelled',
      cancelled_at = now(),
      cancellation_reason = v_reason,
      claim_token = null,
      lease_expires_at = null,
      updated_at = now()
  where id = p_message_id
    and status in ('scheduled', 'queued', 'blocked', 'failed', 'dead_lettered', 'unknown');

  if not found then
    raise exception 'communication_not_cancellable' using errcode = '22023';
  end if;

  insert into public.communication_delivery_events
    (message_id, provider, event_type, status, occurred_at, payload_json)
  select
    m.id,
    coalesce(m.provider, m.channel),
    'admin_cancelled',
    'cancelled',
    now(),
    jsonb_build_object('reason', v_reason)
  from public.communication_messages m
  where m.id = p_message_id;

  perform public.log_audit_event(
    'communication.cancelled',
    'communication_message',
    p_message_id::text,
    jsonb_build_object('reason', v_reason)
  );

  return p_message_id;
end;
$$;

revoke all on function public.cancel_scheduled_communication(uuid, text) from public, anon, authenticated;
grant execute on function public.cancel_scheduled_communication(uuid, text) to authenticated;

-- Update manual client communication RPC to call the new 13-arg private helper.
create or replace function public.enqueue_client_communication(
  p_request_id uuid,
  p_student_id uuid,
  p_channel text,
  p_template_key text,
  p_variables jsonb default '{}'::jsonb,
  p_scheduled_at timestamptz default now(),
  p_related_type text default null,
  p_related_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_platform_admin() then
    raise exception 'communication_admin_required' using errcode = '42501';
  end if;
  if p_request_id is null then
    raise exception 'communication_invalid_request' using errcode = '22023';
  end if;
  v_id := private.enqueue_communication_message(
    p_student_id, p_channel, p_template_key, p_variables, p_related_type, p_related_id,
    'manual:' || p_request_id::text, p_scheduled_at, public.current_profile_id(),
    null, null, 'manual', null
  );
  if v_id is null then
    raise exception 'communication_contact_unavailable' using errcode = '22023';
  end if;
  return v_id;
end;
$$;

-- ============================================================================
-- 7. In-app notification outbox reliability & multi-student collision fix
-- ============================================================================

create or replace function public.create_student_notification(
  p_student_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_link text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_meta jsonb := coalesce(p_metadata, '{}'::jsonb);
  v_custom_key text := nullif(btrim(coalesce(v_meta ->> 'event_key', '')), '');
  v_event_key text := left(
    coalesce(
      v_custom_key,
      coalesce(nullif(btrim(p_type), ''), 'notification') || ':' ||
      coalesce(nullif(btrim(p_entity_type), ''), 'entity') || ':' ||
      coalesce(p_entity_id::text, encode(extensions.digest(convert_to(
        coalesce(p_student_id::text, '') || ':' || coalesce(p_title, '') || ':' || coalesce(p_body, ''), 'UTF8'
      ), 'sha256'), 'hex'))
    ),
    240
  );
begin
  -- Do not enqueue in-app notifications for inactive/archived/suspended learners.
  if not exists (
    select 1
    from public.students s
    join public.profiles p on p.id = s.profile_id
    where s.id = p_student_id
      and s.status = 'active'
      and s.archived_at is null
      and p.account_status = 'active'
  ) then
    return null;
  end if;

  insert into public.notification_outbox_events (
    event_key, student_id, payload_json, related_type, related_id
  )
  values (
    v_event_key,
    p_student_id,
    jsonb_build_object(
      'student_id', p_student_id,
      'type', p_type,
      'title', p_title,
      'body', p_body,
      'link', p_link,
      'entity_type', p_entity_type,
      'entity_id', p_entity_id,
      'metadata_json', v_meta - 'event_key',
      'created_by', public.current_profile_id()
    ),
    nullif(btrim(coalesce(p_entity_type, '')), ''),
    p_entity_id
  )
  on conflict (event_key) do update
    set updated_at = public.notification_outbox_events.updated_at
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.claim_next_notification_outbox_event()
returns table (id uuid, claim_token uuid, payload_json jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.notification_outbox_events%rowtype;
  v_guard integer := 0;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  -- Dead-letter expired processing leases that have already exhausted retries.
  update public.notification_outbox_events
  set status = 'dead_lettered',
      claim_token = null,
      lease_expires_at = null,
      last_error = coalesce(last_error, 'worker_lease_exhausted'),
      updated_at = now()
  where status = 'processing'
    and lease_expires_at <= now()
    and attempt_count >= 12;

  while v_guard < 50 loop
    v_guard := v_guard + 1;

    select queued.* into v_event
    from public.notification_outbox_events queued
    where ((queued.status = 'pending' and queued.available_at <= now())
       or (queued.status = 'processing' and queued.lease_expires_at <= now()))
      and queued.attempt_count < 12
    order by queued.available_at, queued.created_at
    limit 1
    for update skip locked;

    if not found then
      return;
    end if;

    -- Cancel stale outbox events if the student account was deactivated.
    if not exists (
      select 1
      from public.students s
      join public.profiles p on p.id = s.profile_id
      where s.id = v_event.student_id
        and s.status = 'active'
        and s.archived_at is null
        and p.account_status = 'active'
    ) then
      update public.notification_outbox_events
      set status = 'cancelled',
          cancelled_at = now(),
          cancellation_reason = 'account_deactivated',
          claim_token = null,
          lease_expires_at = null,
          updated_at = now()
      where public.notification_outbox_events.id = v_event.id;
      continue;
    end if;

    update public.notification_outbox_events event
    set status = 'processing',
        attempt_count = event.attempt_count + 1,
        claim_token = gen_random_uuid(),
        lease_expires_at = now() + interval '5 minutes',
        updated_at = now()
    where event.id = v_event.id
    returning event.* into v_event;

    return query select v_event.id, v_event.claim_token, v_event.payload_json;
    return;
  end loop;
end;
$$;

create or replace function public.dispatch_notification_outbox_event(p_event_id uuid, p_claim_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.notification_outbox_events%rowtype;
  v_notification_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  select * into v_event
  from public.notification_outbox_events
  where id = p_event_id and claim_token = p_claim_token and status = 'processing'
  for update;

  if not found then
    raise exception 'notification_outbox_claim_lost' using errcode = '40001';
  end if;

  if not exists (
    select 1
    from public.students s
    join public.profiles p on p.id = s.profile_id
    where s.id = v_event.student_id
      and s.status = 'active'
      and s.archived_at is null
      and p.account_status = 'active'
  ) then
    update public.notification_outbox_events
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'account_deactivated',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where id = v_event.id;
    return null;
  end if;

  insert into public.student_notifications (
    outbox_event_id, student_id, type, title, body, link, entity_type,
    entity_id, metadata_json, dedupe_key, created_by
  ) values (
    v_event.id,
    (v_event.payload_json ->> 'student_id')::uuid,
    v_event.payload_json ->> 'type',
    v_event.payload_json ->> 'title',
    v_event.payload_json ->> 'body',
    v_event.payload_json ->> 'link',
    v_event.payload_json ->> 'entity_type',
    nullif(v_event.payload_json ->> 'entity_id', '')::uuid,
    coalesce(v_event.payload_json -> 'metadata_json', '{}'::jsonb),
    v_event.event_key,
    nullif(v_event.payload_json ->> 'created_by', '')::uuid
  ) on conflict (outbox_event_id) do update
    set outbox_event_id = excluded.outbox_event_id
  returning id into v_notification_id;

  update public.notification_outbox_events
  set status = 'dispatched',
      dispatched_at = now(),
      lease_expires_at = null,
      claim_token = null,
      last_error = null,
      updated_at = now()
  where id = v_event.id and claim_token = p_claim_token;

  return v_notification_id;
end;
$$;

create or replace function public.retry_notification_outbox_event(p_event_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.notification_outbox_events%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'communication_admin_required' using errcode = '42501';
  end if;

  select * into v_event
  from public.notification_outbox_events
  where id = p_event_id
  for update;

  if not found or v_event.status <> 'dead_lettered' then
    raise exception 'notification_not_retryable' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.students s
    join public.profiles p on p.id = s.profile_id
    where s.id = v_event.student_id
      and s.status = 'active'
      and s.archived_at is null
      and p.account_status = 'active'
  ) then
    raise exception 'communication_client_unavailable' using errcode = '22023';
  end if;

  update public.notification_outbox_events
  set status = 'pending',
      attempt_count = 0,
      available_at = now(),
      claim_token = null,
      lease_expires_at = null,
      last_error = null,
      updated_at = now()
  where id = p_event_id;

  perform public.log_audit_event(
    'notification_outbox.manual_retry',
    'notification_outbox_event',
    p_event_id::text,
    jsonb_build_object('student_id', v_event.student_id, 'event_key', v_event.event_key)
  );

  return p_event_id;
end;
$$;

revoke all on function public.retry_notification_outbox_event(uuid) from public, anon, authenticated;
grant execute on function public.retry_notification_outbox_event(uuid) to authenticated;

-- ============================================================================
-- 8. Account deactivation & permission revocation cancellation triggers
-- ============================================================================

create or replace function private.cancel_pending_communications_for_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.account_status = 'suspended' and old.account_status is distinct from 'suspended' then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'account_suspended',
        failure_category = 'account_inactive',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where status in ('scheduled', 'queued')
      and (
        recipient_profile_id = new.id
        or student_id in (select s.id from public.students s where s.profile_id = new.id)
        or guardian_id in (select g.id from public.guardians g where g.profile_id = new.id)
      );

    update public.notification_outbox_events
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'account_suspended',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where status = 'pending'
      and student_id in (select s.id from public.students s where s.profile_id = new.id);
  end if;
  return new;
end;
$$;

revoke all on function private.cancel_pending_communications_for_profile() from public, anon, authenticated, service_role;

drop trigger if exists trg_cancel_comms_on_profile_suspension on public.profiles;
create trigger trg_cancel_comms_on_profile_suspension
  after update of account_status on public.profiles
  for each row execute function private.cancel_pending_communications_for_profile();

create or replace function private.cancel_pending_communications_for_student()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.status <> 'active' or new.archived_at is not null)
     and (old.status = 'active' and old.archived_at is null) then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'student_deactivated',
        failure_category = 'account_inactive',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where student_id = new.id
      and status in ('scheduled', 'queued');

    update public.notification_outbox_events
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'student_deactivated',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where student_id = new.id
      and status = 'pending';
  end if;
  return new;
end;
$$;

revoke all on function private.cancel_pending_communications_for_student() from public, anon, authenticated, service_role;

drop trigger if exists trg_cancel_comms_on_student_deactivation on public.students;
create trigger trg_cancel_comms_on_student_deactivation
  after update of status, archived_at on public.students
  for each row execute function private.cancel_pending_communications_for_student();

create or replace function private.cancel_pending_communications_for_guardian()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.status <> 'active' or new.archived_at is not null)
     and (old.status = 'active' and old.archived_at is null) then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'guardian_deactivated',
        failure_category = 'account_inactive',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where guardian_id = new.id
      and status in ('scheduled', 'queued');
  end if;
  return new;
end;
$$;

revoke all on function private.cancel_pending_communications_for_guardian() from public, anon, authenticated, service_role;

drop trigger if exists trg_cancel_comms_on_guardian_deactivation on public.guardians;
create trigger trg_cancel_comms_on_guardian_deactivation
  after update of status, archived_at on public.guardians
  for each row execute function private.cancel_pending_communications_for_guardian();

create or replace function private.cancel_pending_communications_on_guardian_link_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'active' or (not new.can_receive_reports and old.can_receive_reports) then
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
      and (
        new.status <> 'active'
        or category not in ('invoice', 'receipt', 'payment_reminder')
        or not new.is_billing_recipient
      );
  end if;
  return new;
end;
$$;

revoke all on function private.cancel_pending_communications_on_guardian_link_change() from public, anon, authenticated, service_role;

drop trigger if exists trg_cancel_comms_on_guardian_link_change on public.student_guardians;
create trigger trg_cancel_comms_on_guardian_link_change
  after update of status, can_receive_reports, is_billing_recipient on public.student_guardians
  for each row execute function private.cancel_pending_communications_on_guardian_link_change();

-- ============================================================================
-- 9. Event-driven workflows (committed transactions)
-- ============================================================================

-- 9A. Account invitation & onboarding completion
create or replace function public.enqueue_account_onboarding_communication(
  p_profile_id uuid,
  p_event_type text,
  p_role text,
  p_request_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.communication_automation_rules%rowtype;
  v_student_id uuid;
  v_role_label text := case lower(coalesce(p_role, ''))
    when 'student' then 'learner'
    when 'tutor' then 'tutor'
    when 'parent' then 'guardian'
    when 'admin' then 'administrator'
    else 'portal'
  end;
  v_instructions text;
  v_idempotency text;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  if p_event_type not in ('account.invited', 'account.created', 'account.invitation_resent') then
    raise exception 'communication_invalid_request' using errcode = '22023';
  end if;

  select * into v_rule from public.communication_automation_rules where rule_key = 'account.invited';
  if not found or not v_rule.enabled then
    return null;
  end if;

  select s.id into v_student_id from public.students s where s.profile_id = p_profile_id limit 1;

  v_instructions := case p_event_type
    when 'account.created' then 'Your account has been created. Sign in using the details shared by your administrator and choose your own password when prompted.'
    when 'account.invitation_resent' then 'A fresh sign-in invitation has been issued for your email address. Use the invitation link sent separately by our authentication service to finish setting up your password.'
    else 'Please check your inbox for your separate authentication invitation email to set your password and activate access.'
  end;

  v_idempotency := p_event_type || ':' || p_profile_id::text || ':' || coalesce(p_request_id::text, to_char(now() at time zone 'Africa/Johannesburg', 'YYYY-MM-DD'));

  return private.enqueue_profile_communication(
    p_profile_id,
    'account-invited.email',
    jsonb_build_object(
      'account_role', v_role_label,
      'onboarding_instructions', v_instructions
    ),
    'profile',
    p_profile_id,
    v_idempotency,
    'account.invited',
    null,
    v_student_id,
    now()
  );
end;
$$;

revoke all on function public.enqueue_account_onboarding_communication(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.enqueue_account_onboarding_communication(uuid, text, text, uuid) to service_role;

-- Wrap onboard_current_user so committed onboarding sends a welcome email + learner notification.
alter function public.onboard_current_user(text, text, text, text, text, text, text, text[], text[])
  rename to onboard_current_user_before_17r;
alter function public.onboard_current_user_before_17r(text, text, text, text, text, text, text, text[], text[])
  set schema private;
revoke all on function private.onboard_current_user_before_17r(text, text, text, text, text, text, text, text[], text[])
  from public, anon, authenticated, service_role;

create function public.onboard_current_user(
  p_role text,
  p_full_name text,
  p_phone text default null,
  p_grade text default null,
  p_school text default null,
  p_parent_name text default null,
  p_parent_contact text default null,
  p_subjects text[] default null,
  p_grades text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_rule public.communication_automation_rules%rowtype;
  v_profile_id uuid;
  v_student_id uuid;
  v_next_steps text;
begin
  v_result := private.onboard_current_user_before_17r(
    p_role, p_full_name, p_phone, p_grade, p_school,
    p_parent_name, p_parent_contact, p_subjects, p_grades
  );

  v_profile_id := nullif(v_result -> 'profile' ->> 'id', '')::uuid;
  v_student_id := nullif(v_result -> 'student' ->> 'id', '')::uuid;

  select * into v_rule from public.communication_automation_rules where rule_key = 'account.onboarded';
  if found and v_rule.enabled and v_profile_id is not null then
    v_next_steps := case p_role
      when 'tutor' then 'Your tutor profile has been submitted for administrator review and vetting. We will let you know once learners are allocated.'
      else 'Your learner profile is ready. You can now review your subjects, learning pathway, and assignments in the portal.'
    end;
    perform private.enqueue_profile_communication(
      v_profile_id,
      'account-onboarded.email',
      jsonb_build_object(
        'account_role', case p_role when 'student' then 'learner' else p_role end,
        'next_steps', v_next_steps
      ),
      'profile',
      v_profile_id,
      'account-onboarded:' || v_profile_id::text,
      'account.onboarded',
      v_profile_id,
      v_student_id,
      now()
    );
  end if;

  return v_result;
end;
$$;

revoke all on function public.onboard_current_user(text, text, text, text, text, text, text, text[], text[]) from public, anon;
grant execute on function public.onboard_current_user(text, text, text, text, text, text, text, text[], text[]) to authenticated;

-- 9B. Tutor allocation & class enrolment/tutor change workflows
create or replace function private.handle_tutor_allocation_communications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := public.current_profile_id();
  v_tutor_profile_id uuid;
  v_tutor_name text;
  v_student_name text;
  v_subject_name text;
  v_channel text;
  v_channels text[];
  v_effective text;
begin
  if tg_op = 'UPDATE' and new.status = 'inactive' and old.status is distinct from 'inactive' then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'allocation_deactivated',
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'tutor_student_allocation'
      and related_id = new.id
      and status in ('scheduled', 'queued');
    return new;
  end if;

  -- Only emit automated allocation communications for live authenticated admin mutations.
  if tg_op = 'INSERT' and new.status = 'active' and v_actor is not null then
    select t.profile_id, tp.full_name into v_tutor_profile_id, v_tutor_name
    from public.tutors t
    join public.profiles tp on tp.id = t.profile_id
    where t.id = new.tutor_id;

    select sp.full_name into v_student_name
    from public.students s
    join public.profiles sp on sp.id = s.profile_id
    where s.id = new.student_id;

    select subj.name into v_subject_name
    from public.subjects subj
    where subj.id = new.subject_id;

    v_subject_name := coalesce(v_subject_name, 'Tutoring');
    v_effective := case
      when new.start_date is not null then 'effective ' || to_char(new.start_date, 'DD Mon YYYY')
      else 'effective immediately'
    end;

    perform public.create_student_notification(
      new.student_id,
      'allocation_updated',
      'Tutor allocation updated',
      'You have been matched with ' || coalesce(v_tutor_name, 'your tutor') || ' for ' || v_subject_name || '.',
      '/dashboard/student',
      'tutor_student_allocation',
      new.id,
      jsonb_build_object('event_key', 'allocation_updated:student:' || new.student_id::text || ':' || new.id::text)
    );

    v_channels := private.select_automation_channels('allocation.changed', new.student_id, 'allocation');
    foreach v_channel in array v_channels loop
      perform private.enqueue_communication_message(
        new.student_id,
        v_channel,
        'allocation-changed.' || v_channel,
        jsonb_build_object(
          'tutor_name', coalesce(v_tutor_name, 'Assigned tutor'),
          'subject_name', v_subject_name,
          'effective_from', v_effective
        ),
        'tutor_student_allocation',
        new.id,
        'allocation-changed:' || new.id::text || ':' || v_channel,
        now(),
        v_actor,
        null,
        null,
        'allocation.changed',
        'transactional'
      );
    end loop;

    if v_tutor_profile_id is not null and exists (
      select 1 from public.communication_automation_rules
      where rule_key = 'allocation.changed' and enabled = true
    ) then
      perform private.enqueue_profile_communication(
        v_tutor_profile_id,
        'tutor-allocation-assigned.email',
        jsonb_build_object(
          'assignment_summary', coalesce(v_student_name, 'a learner') || ' (' || v_subject_name || ')',
          'effective_from', v_effective
        ),
        'tutor_student_allocation',
        new.id,
        'tutor-allocation:' || new.id::text || ':email',
        'allocation.changed',
        v_actor,
        new.student_id,
        now()
      );
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.handle_tutor_allocation_communications() from public, anon, authenticated, service_role;

drop trigger if exists trg_tutor_allocation_communications on public.tutor_student_allocations;
create trigger trg_tutor_allocation_communications
  after insert or update of status on public.tutor_student_allocations
  for each row execute function private.handle_tutor_allocation_communications();

create or replace function private.handle_class_enrollment_communications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := public.current_profile_id();
  v_class record;
  v_channels text[];
  v_channel text;
begin
  if tg_op = 'UPDATE' and new.status <> 'active' and old.status = 'active' then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'class_enrollment_deactivated',
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'class_enrollment'
      and related_id = new.id
      and status in ('scheduled', 'queued');
    return new;
  end if;

  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') and v_actor is not null then
    select c.id, c.name, coalesce(subj.name, 'Tutoring') as subject_name,
           coalesce(tp.full_name, 'Assigned tutor') as tutor_name
    into v_class
    from public.classes c
    left join public.subjects subj on subj.id = c.subject_id
    left join public.tutors t on t.id = c.tutor_id
    left join public.profiles tp on tp.id = t.profile_id
    where c.id = new.class_id
      and c.status = 'active';

    if found then
      perform public.create_student_notification(
        new.student_id,
        'class_enrollment_updated',
        'Class enrolment updated',
        'You are enrolled in ' || v_class.name || ' (' || v_class.subject_name || ') with ' || v_class.tutor_name || '.',
        '/dashboard/student',
        'class_enrollment',
        new.id,
        jsonb_build_object('event_key', 'class_enrollment:student:' || new.student_id::text || ':' || new.id::text)
      );

      v_channels := private.select_automation_channels('class.changed', new.student_id, 'allocation');
      foreach v_channel in array v_channels loop
        perform private.enqueue_communication_message(
          new.student_id,
          v_channel,
          'class-changed.' || v_channel,
          jsonb_build_object(
            'class_name', v_class.name,
            'subject_name', v_class.subject_name,
            'tutor_name', v_class.tutor_name
          ),
          'class_enrollment',
          new.id,
          'class-enrollment:' || new.id::text || ':' || coalesce(to_char(new.created_at, 'YYYYMMDDHH24MISS'), 'v1') || ':' || v_channel,
          now(),
          v_actor,
          null,
          null,
          'class.changed',
          'transactional'
        );
      end loop;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.handle_class_enrollment_communications() from public, anon, authenticated, service_role;

drop trigger if exists trg_class_enrollment_communications on public.class_enrollments;
create trigger trg_class_enrollment_communications
  after insert or update of status on public.class_enrollments
  for each row execute function private.handle_class_enrollment_communications();

create or replace function private.handle_class_tutor_change_communications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := public.current_profile_id();
  v_tutor_profile_id uuid;
  v_tutor_name text;
  v_subject_name text;
  v_enrollment record;
  v_channels text[];
  v_channel text;
begin
  if new.status <> 'active' or new.tutor_id is not distinct from old.tutor_id or v_actor is null then
    return new;
  end if;

  select t.profile_id, tp.full_name into v_tutor_profile_id, v_tutor_name
  from public.tutors t
  join public.profiles tp on tp.id = t.profile_id
  where t.id = new.tutor_id;

  select coalesce(subj.name, 'Tutoring') into v_subject_name
  from public.subjects subj
  where subj.id = new.subject_id;
  v_subject_name := coalesce(v_subject_name, 'Tutoring');

  if v_tutor_profile_id is not null and exists (
    select 1 from public.communication_automation_rules
    where rule_key = 'class.changed' and enabled = true
  ) then
    perform private.enqueue_profile_communication(
      v_tutor_profile_id,
      'tutor-allocation-assigned.email',
      jsonb_build_object(
        'assignment_summary', 'class ' || new.name || ' (' || v_subject_name || ')',
        'effective_from', 'effective ' || to_char(now() at time zone 'Africa/Johannesburg', 'DD Mon YYYY')
      ),
      'class',
      new.id,
      'class-tutor:' || new.id::text || ':' || new.tutor_id::text || ':email',
      'class.changed',
      v_actor,
      null,
      now()
    );
  end if;

  for v_enrollment in
    select ce.id, ce.student_id
    from public.class_enrollments ce
    where ce.class_id = new.id
      and ce.status = 'active'
  loop
    perform public.create_student_notification(
      v_enrollment.student_id,
      'class_tutor_updated',
      'Class tutor updated',
      'Your class ' || new.name || ' is now led by ' || coalesce(v_tutor_name, 'your new tutor') || '.',
      '/dashboard/student',
      'class',
      new.id,
      jsonb_build_object('event_key', 'class_tutor:' || new.id::text || ':' || new.tutor_id::text || ':' || v_enrollment.student_id::text)
    );

    v_channels := private.select_automation_channels('class.changed', v_enrollment.student_id, 'allocation');
    foreach v_channel in array v_channels loop
      perform private.enqueue_communication_message(
        v_enrollment.student_id,
        v_channel,
        'class-changed.' || v_channel,
        jsonb_build_object(
          'class_name', new.name,
          'subject_name', v_subject_name,
          'tutor_name', coalesce(v_tutor_name, 'Assigned tutor')
        ),
        'class_enrollment',
        v_enrollment.id,
        'class-tutor:' || new.id::text || ':' || new.tutor_id::text || ':' || v_enrollment.student_id::text || ':' || v_channel,
        now(),
        v_actor,
        null,
        null,
        'class.changed',
        'transactional'
      );
    end loop;
  end loop;

  return new;
end;
$$;

revoke all on function private.handle_class_tutor_change_communications() from public, anon, authenticated, service_role;

drop trigger if exists trg_class_tutor_change_communications on public.classes;
create trigger trg_class_tutor_change_communications
  after update of tutor_id on public.classes
  for each row execute function private.handle_class_tutor_change_communications();

-- 9C. Session reminders (SAST, slot-scoped, frequency-bounded), rescheduling & cancellation
drop function if exists public.enqueue_upcoming_session_reminders();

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
  v_window_start timestamptz;
  v_window_end timestamptz;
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

  -- Enforce Africa/Johannesburg send window so automated reminders do not wake families overnight.
  if not private.is_within_sast_send_window(v_rule.send_window_start_hour, v_rule.send_window_end_hour, v_now) then
    return 0;
  end if;

  v_window_start := v_now + make_interval(hours => greatest(1, coalesce(v_rule.lead_hours, 24) - coalesce(v_rule.window_tolerance_hours, 3)));
  v_window_end := v_now + make_interval(hours => coalesce(v_rule.lead_hours, 24) + coalesce(v_rule.window_tolerance_hours, 3));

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
      and ((s.date + s.start_time) at time zone 'Africa/Johannesburg')
          between v_window_start and v_window_end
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
      -- Enforce per-entity reminder cap across reschedules.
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

-- Wrap reschedule_tutoring_session: cancel outdated reminders and notify participants.
alter function public.reschedule_tutoring_session(uuid, date, time, time, text)
  rename to reschedule_tutoring_session_before_17r;
alter function public.reschedule_tutoring_session_before_17r(uuid, date, time, time, text)
  set schema private;
revoke all on function private.reschedule_tutoring_session_before_17r(uuid, date, time, time, text)
  from public, anon, authenticated, service_role;

create function public.reschedule_tutoring_session(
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
  v_participant record;
  v_channels text[];
  v_channel text;
begin
  select * into v_before from public.sessions where id = p_session_id;

  v_updated := private.reschedule_tutoring_session_before_17r(
    p_session_id, p_date, p_start_time, p_end_time, p_reason
  );

  -- Cancel outdated pending reminders for the superseded slot.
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
    and trigger_event = 'session.reminder'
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
      jsonb_build_object('event_key', 'session_rescheduled:' || p_session_id::text || ':' || v_participant.student_id::text || ':' || v_new_slot_key)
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
        'session-rescheduled:' || p_session_id::text || ':' || v_participant.student_id::text || ':' || v_new_slot_key || ':' || v_channel,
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

-- Wrap cancel_tutoring_session: cancel outdated reminders AND send cancellation notice.
alter function public.cancel_tutoring_session(uuid, text, boolean)
  rename to cancel_tutoring_session_before_17r;
alter function public.cancel_tutoring_session_before_17r(uuid, text, boolean)
  set schema private;
revoke all on function private.cancel_tutoring_session_before_17r(uuid, text, boolean)
  from public, anon, authenticated, service_role;

create function public.cancel_tutoring_session(
  p_session_id uuid,
  p_reason text,
  p_future_series boolean default false
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anchor public.sessions%rowtype;
  v_target_ids uuid[];
  v_count integer;
  v_session record;
  v_participant record;
  v_channels text[];
  v_channel text;
begin
  select * into v_anchor from public.sessions where id = p_session_id;

  select coalesce(array_agg(s.id), '{}'::uuid[])
  into v_target_ids
  from public.sessions s
  where (
    s.id = p_session_id
    or (
      p_future_series
      and v_anchor.series_id is not null
      and s.series_id = v_anchor.series_id
      and s.date >= v_anchor.date
      and s.status <> 'approved'
    )
  )
  and s.scheduling_status <> 'cancelled';

  v_count := private.cancel_tutoring_session_before_17r(p_session_id, p_reason, p_future_series);

  if v_count > 0 and cardinality(v_target_ids) > 0 then
    -- Record cancellation metadata on cancelled pending reminders/reschedules.
    update public.communication_messages
    set cancelled_at = coalesce(cancelled_at, now()),
        cancellation_reason = coalesce(cancellation_reason, 'session_cancelled'),
        failure_category = coalesce(failure_category, 'event_superseded')
    where related_type = 'tutoring_session'
      and related_id = any(v_target_ids)
      and status = 'cancelled'
      and cancellation_reason is null;

    update public.notification_outbox_events
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'session_cancelled',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'session'
      and related_id = any(v_target_ids)
      and status = 'pending';

    for v_session in
      select s.id, s.student_id, s.date, s.start_time, coalesce(tp.full_name, 'Assigned tutor') as tutor_name
      from public.sessions s
      join public.tutors t on t.id = s.tutor_id
      join public.profiles tp on tp.id = t.profile_id
      where s.id = any(v_target_ids)
        and s.scheduling_status = 'cancelled'
    loop
      for v_participant in
        select distinct sp.student_id from public.session_participants sp where sp.session_id = v_session.id
        union
        select v_session.student_id
      loop
        perform public.create_student_notification(
          v_participant.student_id,
          'session_cancelled',
          'Tutoring session cancelled',
          'Your tutoring session with ' || v_session.tutor_name || ' on ' ||
          to_char(v_session.date, 'DD Mon YYYY') || ' at ' || to_char(v_session.start_time, 'HH24:MI') || ' was cancelled.',
          '/dashboard/student',
          'session',
          v_session.id,
          jsonb_build_object('event_key', 'session_cancelled:' || v_session.id::text || ':' || v_participant.student_id::text)
        );

        v_channels := private.select_automation_channels('session.cancelled', v_participant.student_id, 'session');
        foreach v_channel in array v_channels loop
          perform private.enqueue_communication_message(
            v_participant.student_id,
            v_channel,
            'session-cancelled.' || v_channel,
            jsonb_build_object(
              'tutor_name', v_session.tutor_name,
              'session_date', to_char(v_session.date, 'DD Mon YYYY'),
              'start_time', to_char(v_session.start_time, 'HH24:MI')
            ),
            'tutoring_session',
            v_session.id,
            'session-cancelled:' || v_session.id::text || ':' || v_participant.student_id::text || ':' || v_channel,
            now(),
            public.current_profile_id(),
            null,
            null,
            'session.cancelled',
            'transactional'
          );
        end loop;
      end loop;
    end loop;
  end if;

  return v_count;
end;
$$;

revoke all on function public.cancel_tutoring_session(uuid, text, boolean) from public, anon;
grant execute on function public.cancel_tutoring_session(uuid, text, boolean) to authenticated;

-- 9D. Assignment publication & upcoming deadline reminders + superseding cancellation
create or replace function private.resolve_assignment_recipient_students(p_assignment_id uuid)
returns table (student_id uuid)
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_assignment public.assignments%rowtype;
  v_has_targets boolean;
begin
  select * into v_assignment
  from public.assignments
  where id = p_assignment_id;
  if not found or v_assignment.status <> 'published' then
    return;
  end if;

  select exists (
    select 1 from public.assignment_student_targets ast where ast.assignment_id = p_assignment_id
    union all
    select 1 from public.assignment_class_targets act where act.assignment_id = p_assignment_id
  ) into v_has_targets;

  if v_has_targets then
    return query
    select distinct s.id
    from public.students s
    join public.profiles p on p.id = s.profile_id
    where s.status = 'active'
      and s.archived_at is null
      and p.account_status = 'active'
      and s.organization_id = v_assignment.organization_id
      and (v_assignment.grade is null or s.grade = v_assignment.grade)
      and (
        exists (
          select 1 from public.assignment_student_targets ast
          where ast.assignment_id = p_assignment_id and ast.student_id = s.id
        )
        or exists (
          select 1 from public.assignment_class_targets act
          join public.class_enrollments ce on ce.class_id = act.class_id and ce.student_id = s.id and ce.status = 'active'
          where act.assignment_id = p_assignment_id
        )
      );
  elsif not v_assignment.targeted_distribution then
    return query
    select s.id
    from public.students s
    join public.profiles p on p.id = s.profile_id
    where s.status = 'active'
      and s.archived_at is null
      and p.account_status = 'active'
      and s.organization_id = v_assignment.organization_id
      and (v_assignment.grade is null or s.grade = v_assignment.grade);
  end if;
end;
$$;

revoke all on function private.resolve_assignment_recipient_students(uuid) from public, anon, authenticated, service_role;

alter function public.finalize_assignment_publication(
  uuid, text, text, uuid, text, timestamptz, public.assignment_status, text, text, jsonb, integer, uuid[], integer
) rename to finalize_assignment_publication_before_17r;
alter function public.finalize_assignment_publication_before_17r(
  uuid, text, text, uuid, text, timestamptz, public.assignment_status, text, text, jsonb, integer, uuid[], integer
) set schema private;
revoke all on function private.finalize_assignment_publication_before_17r(
  uuid, text, text, uuid, text, timestamptz, public.assignment_status, text, text, jsonb, integer, uuid[], integer
) from public, anon, authenticated, service_role;

create function public.finalize_assignment_publication(
  p_assignment_id uuid,
  p_title text,
  p_description text,
  p_subject_id uuid,
  p_grade text,
  p_due_date timestamptz,
  p_status public.assignment_status,
  p_attachment_url text,
  p_memo_url text,
  p_rubric_json jsonb default '[]'::jsonb,
  p_expected_revision integer default null,
  p_student_ids uuid[] default null,
  p_total_marks integer default null
)
returns public.assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev_status public.assignment_status;
  v_prev_due timestamptz;
  v_prev_recipients uuid[];
  v_next_recipients uuid[];
  v_assignment public.assignments%rowtype;
  v_subject_name text;
  v_due_label text;
  v_student_id uuid;
  v_channels text[];
  v_channel text;
begin
  select status, due_date into v_prev_status, v_prev_due
  from public.assignments
  where id = p_assignment_id;

  select coalesce(array_agg(student_id), '{}'::uuid[])
  into v_prev_recipients
  from private.resolve_assignment_recipient_students(p_assignment_id);

  v_assignment := private.finalize_assignment_publication_before_17r(
    p_assignment_id, p_title, p_description, p_subject_id, p_grade,
    p_due_date, p_status, p_attachment_url, p_memo_url,
    p_rubric_json, p_expected_revision, p_student_ids, p_total_marks
  );

  -- If unpublished/closed/archived, cancel any pending assignment messages & reminders.
  if v_assignment.status <> 'published' then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'assignment_unpublished',
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'assignment'
      and related_id = v_assignment.id
      and status in ('scheduled', 'queued');

    update public.notification_outbox_events
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'assignment_unpublished',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'assignment'
      and related_id = v_assignment.id
      and status = 'pending';

    return v_assignment;
  end if;

  -- If due date changed, cancel stale deadline reminders so the new deadline gets a clean reminder.
  if v_prev_due is distinct from v_assignment.due_date then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'assignment_deadline_changed',
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'assignment'
      and related_id = v_assignment.id
      and trigger_event = 'assignment.deadline_reminder'
      and status in ('scheduled', 'queued');
  end if;

  select coalesce(array_agg(student_id), '{}'::uuid[])
  into v_next_recipients
  from private.resolve_assignment_recipient_students(v_assignment.id);

  -- Cancel pending communications for learners removed from this assignment.
  update public.communication_messages
  set status = 'cancelled',
      cancelled_at = now(),
      cancellation_reason = 'assignment_recipient_removed',
      failure_category = 'event_superseded',
      claim_token = null,
      lease_expires_at = null,
      updated_at = now()
  where related_type = 'assignment'
    and related_id = v_assignment.id
    and status in ('scheduled', 'queued')
    and student_id is not null
    and not (student_id = any(v_next_recipients));

  select coalesce(subj.name, 'General') into v_subject_name
  from public.subjects subj
  where subj.id = v_assignment.subject_id;
  v_subject_name := coalesce(v_subject_name, 'General');

  v_due_label := case
    when v_assignment.due_date is not null
      then to_char(v_assignment.due_date at time zone 'Africa/Johannesburg', 'DD Mon YYYY HH24:MI')
    else 'See assignment details'
  end;

  -- Notify recipients on initial publication OR when newly added to an already-published assignment.
  foreach v_student_id in array v_next_recipients loop
    if v_prev_status is distinct from 'published' or not (v_student_id = any(v_prev_recipients)) then
      perform public.create_student_notification(
        v_student_id,
        'ASSIGNMENT_DUE',
        'New ' || coalesce(v_assignment.work_type, 'assignment') || ': ' || v_assignment.title,
        v_subject_name || ' · Due ' || v_due_label || ' (SA time).',
        '/dashboard/student/assignments',
        'assignment',
        v_assignment.id,
        jsonb_build_object('event_key', 'assignment_published:' || v_assignment.id::text || ':' || v_student_id::text)
      );

      v_channels := private.select_automation_channels('assignment.published', v_student_id, 'assignment');
      foreach v_channel in array v_channels loop
        perform private.enqueue_communication_message(
          v_student_id,
          v_channel,
          'assignment-published.' || v_channel,
          jsonb_build_object(
            'work_type', coalesce(v_assignment.work_type, 'assignment'),
            'assignment_title', v_assignment.title,
            'subject_name', v_subject_name,
            'due_at', v_due_label
          ),
          'assignment',
          v_assignment.id,
          'assignment-published:' || v_assignment.id::text || ':' || v_student_id::text || ':' || v_channel,
          now(),
          public.current_profile_id(),
          null,
          null,
          'assignment.published',
          'transactional'
        );
      end loop;
    end if;
  end loop;

  return v_assignment;
end;
$$;

revoke all on function public.finalize_assignment_publication(
  uuid, text, text, uuid, text, timestamptz, public.assignment_status, text, text, jsonb, integer, uuid[], integer
) from public, anon, authenticated;
grant execute on function public.finalize_assignment_publication(
  uuid, text, text, uuid, text, timestamptz, public.assignment_status, text, text, jsonb, integer, uuid[], integer
) to authenticated;

-- Cancel pending assignment deadline reminders as soon as a learner submits.
create or replace function private.cancel_assignment_reminder_on_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('submitted', 'marked') then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'assignment_submitted',
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'assignment'
      and related_id = new.assignment_id
      and student_id = new.student_id
      and trigger_event = 'assignment.deadline_reminder'
      and status in ('scheduled', 'queued');
  end if;
  return new;
end;
$$;

revoke all on function private.cancel_assignment_reminder_on_submission() from public, anon, authenticated, service_role;

drop trigger if exists trg_cancel_assignment_reminder_on_submission on public.assignment_submissions;
create trigger trg_cancel_assignment_reminder_on_submission
  after insert or update of status on public.assignment_submissions
  for each row execute function private.cancel_assignment_reminder_on_submission();

-- Scheduled upcoming assignment deadline reminders (SAST-aware, skips submitters).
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
  v_window_start timestamptz;
  v_window_end timestamptz;
  v_assignment record;
  v_student record;
  v_channels text[];
  v_channel text;
  v_due_label text;
  v_due_bucket text;
  v_prior_count integer;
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

  v_window_start := v_now + make_interval(hours => greatest(1, coalesce(v_rule.lead_hours, 24) - coalesce(v_rule.window_tolerance_hours, 3)));
  v_window_end := v_now + make_interval(hours => coalesce(v_rule.lead_hours, 24) + coalesce(v_rule.window_tolerance_hours, 3));

  for v_assignment in
    select a.id, a.title, coalesce(a.work_type, 'assignment') as work_type,
           a.due_date, coalesce(subj.name, 'General') as subject_name
    from public.assignments a
    left join public.subjects subj on subj.id = a.subject_id
    where a.status = 'published'
      and a.due_date is not null
      and a.due_date between v_window_start and v_window_end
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
          'assignment-reminder:' || v_assignment.id::text || ':' || v_student.student_id::text || ':' || v_due_bucket || ':' || v_channel,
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

-- 9E. Invoices, payment receipts, reversals, voids, settlement & overdue reminders
create or replace function private.enqueue_invoice_communication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_channels text[];
  v_channel text;
  v_variables jsonb;
begin
  if new.state = 'voided' and old.state is distinct from 'voided' then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'invoice_voided',
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'student_invoice'
      and related_id = new.id
      and status in ('scheduled', 'queued');
    return new;
  end if;

  if new.state <> 'issued' or old.state is not distinct from new.state then
    return new;
  end if;

  v_variables := jsonb_build_object(
    'invoice_number', new.invoice_number,
    'total', to_char(new.total, 'FM9999999990.00'),
    'due_on', to_char(new.due_on, 'DD Mon YYYY'),
    'issuer_name', coalesce(nullif(new.issuer ->> 'company_name', ''), 'Project Odysseus')
  );

  v_channels := private.select_automation_channels('invoice.issued', new.student_id, 'invoice');
  foreach v_channel in array v_channels loop
    perform private.enqueue_communication_message(
      new.student_id, v_channel, 'invoice.' || v_channel, v_variables,
      'student_invoice', new.id,
      'invoice:' || new.id::text || ':' || v_channel,
      now(), public.current_profile_id(), 'invoice', new.id,
      'invoice.issued', 'transactional'
    );
  end loop;
  return new;
end;
$$;

create or replace function private.cancel_invoice_reminders_on_payment_settlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('paid', 'voided') and old.status is distinct from new.status then
    update public.communication_messages m
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = case when new.status = 'paid' then 'invoice_settled' else 'invoice_voided' end,
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    from public.student_invoices i
    where i.payment_id = new.id
      and m.related_type = 'student_invoice'
      and m.related_id = i.id
      and m.status in ('scheduled', 'queued')
      and (new.status = 'voided' or m.trigger_event = 'payment.overdue_reminder');
  end if;
  return new;
end;
$$;

revoke all on function private.cancel_invoice_reminders_on_payment_settlement() from public, anon, authenticated, service_role;

drop trigger if exists trg_cancel_invoice_reminders_on_settlement on public.payments;
create trigger trg_cancel_invoice_reminders_on_settlement
  after update of status on public.payments
  for each row execute function private.cancel_invoice_reminders_on_payment_settlement();

create or replace function private.enqueue_receipt_communication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.student_invoices%rowtype;
  v_channels text[];
  v_channel text;
  v_variables jsonb;
begin
  -- If a payment receipt is reversed before confirmation is dispatched, cancel it.
  if new.reversal_of is not null then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'payment_receipt_reversed',
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'payment_receipt'
      and related_id = new.reversal_of
      and status in ('scheduled', 'queued');
    return new;
  end if;

  if coalesce(new.amount, 0) <= 0 then
    return new;
  end if;

  select * into v_invoice
  from public.student_invoices
  where payment_id = new.payment_id
    and state = 'issued';
  if not found then
    return new;
  end if;

  v_variables := jsonb_build_object(
    'amount', to_char(new.amount, 'FM9999999990.00'),
    'paid_on', to_char(new.received_on, 'DD Mon YYYY'),
    'receipt_number', 'RCPT-' || upper(replace(new.id::text, '-', '')),
    'invoice_number', v_invoice.invoice_number,
    'issuer_name', coalesce(nullif(v_invoice.issuer ->> 'company_name', ''), 'Project Odysseus')
  );

  v_channels := private.select_automation_channels('payment.receipt', v_invoice.student_id, 'receipt');
  foreach v_channel in array v_channels loop
    perform private.enqueue_communication_message(
      v_invoice.student_id, v_channel, 'receipt.' || v_channel, v_variables,
      'payment_receipt', new.id,
      'receipt:' || new.id::text || ':' || v_channel,
      now(), public.current_profile_id(), 'receipt', new.id,
      'payment.receipt', 'transactional'
    );
  end loop;
  return new;
end;
$$;

-- Hardened SAST weekly overdue payment reminders with cooldown, cap & single-channel default.
drop function if exists public.enqueue_overdue_payment_reminders();

create or replace function public.enqueue_overdue_payment_reminders(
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
  v_invoice record;
  v_channels text[];
  v_channel text;
  v_created integer := 0;
  v_id uuid;
  v_week text := to_char(v_now at time zone 'Africa/Johannesburg', 'IYYY-IW');
  v_prior_count integer;
  v_recent_exists boolean;
  v_variables jsonb;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  select * into v_rule
  from public.communication_automation_rules
  where rule_key = 'payment.overdue_reminder';

  if not found or not v_rule.enabled then
    return 0;
  end if;

  if not private.is_within_sast_send_window(v_rule.send_window_start_hour, v_rule.send_window_end_hour, v_now) then
    return 0;
  end if;

  for v_invoice in
    select i.*, c.balance, c.status
    from public.student_invoices i
    join public.finance_charges c on c.id = i.payment_id
    join public.students s on s.id = i.student_id
    join public.profiles p on p.id = s.profile_id
    where i.state = 'issued'
      and c.balance > 0
      and c.status not in ('paid', 'voided')
      and (c.status = 'overdue' or i.due_on < (v_now at time zone 'Africa/Johannesburg')::date)
      and s.status = 'active'
      and s.archived_at is null
      and p.account_status = 'active'
  loop
    select count(*) into v_prior_count
    from public.communication_messages m
    where m.related_type = 'student_invoice'
      and m.related_id = v_invoice.id
      and m.trigger_event = 'payment.overdue_reminder'
      and m.status not in ('cancelled', 'blocked');

    if v_rule.max_reminders_per_entity is not null and v_prior_count >= v_rule.max_reminders_per_entity then
      continue;
    end if;

    if v_rule.cooldown_hours > 0 then
      select exists (
        select 1 from public.communication_messages m
        where m.related_type = 'student_invoice'
          and m.related_id = v_invoice.id
          and m.trigger_event = 'payment.overdue_reminder'
          and m.status not in ('cancelled', 'blocked')
          and m.created_at > v_now - make_interval(hours => v_rule.cooldown_hours)
      ) into v_recent_exists;
      if v_recent_exists then
        continue;
      end if;
    end if;

    v_variables := jsonb_build_object(
      'invoice_number', v_invoice.invoice_number,
      'balance', to_char(v_invoice.balance, 'FM9999999990.00'),
      'due_on', to_char(v_invoice.due_on, 'DD Mon YYYY'),
      'issuer_name', coalesce(nullif(v_invoice.issuer ->> 'company_name', ''), 'Project Odysseus')
    );

    v_channels := private.select_automation_channels('payment.overdue_reminder', v_invoice.student_id, 'payment_reminder');
    foreach v_channel in array v_channels loop
      v_id := private.enqueue_communication_message(
        v_invoice.student_id, v_channel, 'payment-reminder.' || v_channel, v_variables,
        'student_invoice', v_invoice.id,
        'payment-reminder:' || v_invoice.id::text || ':' || v_week || ':' || v_channel,
        now(), null, 'invoice', v_invoice.id,
        'payment.overdue_reminder', 'transactional'
      );
      if v_id is not null then
        v_created := v_created + 1;
      end if;
    end loop;
  end loop;

  return v_created;
end;
$$;

revoke all on function public.enqueue_overdue_payment_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.enqueue_overdue_payment_reminders(timestamptz) to service_role;

-- 9F. Released academic progress reports & visibility withdrawal cancellation
alter function public.generate_student_progress_report(uuid, text, date, date, text, text, boolean)
  rename to generate_student_progress_report_before_17r;
alter function public.generate_student_progress_report_before_17r(uuid, text, date, date, text, text, boolean)
  set schema private;
revoke all on function private.generate_student_progress_report_before_17r(uuid, text, date, date, text, text, boolean)
  from public, anon, authenticated, service_role;

create function public.generate_student_progress_report(
  p_student_id uuid,
  p_period_label text,
  p_period_start date,
  p_period_end date,
  p_summary_comment text default null,
  p_recommended_actions text default null,
  p_guardian_visible boolean default true
)
returns public.student_progress_reports
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.student_progress_reports%rowtype;
begin
  v_report := private.generate_student_progress_report_before_17r(
    p_student_id, p_period_label, p_period_start, p_period_end,
    p_summary_comment, p_recommended_actions, p_guardian_visible
  );

  if v_report.status = 'published' then
    perform public.create_student_notification(
      v_report.student_id,
      'progress_report_released',
      'Progress report published',
      v_report.period_label || ' (' || v_report.report_number || ') is now available in your portal.',
      '/dashboard/student/progress',
      'student_progress_report',
      v_report.id,
      jsonb_build_object('event_key', 'progress_report_released:' || v_report.id::text || ':' || v_report.student_id::text)
    );
  end if;

  return v_report;
end;
$$;

revoke all on function public.generate_student_progress_report(uuid, text, date, date, text, text, boolean) from public, anon;
grant execute on function public.generate_student_progress_report(uuid, text, date, date, text, text, boolean) to authenticated;

alter function public.set_progress_report_visibility(uuid, boolean)
  rename to set_progress_report_visibility_before_17r;
alter function public.set_progress_report_visibility_before_17r(uuid, boolean)
  set schema private;
revoke all on function private.set_progress_report_visibility_before_17r(uuid, boolean)
  from public, anon, authenticated, service_role;

create function public.set_progress_report_visibility(
  p_report_id uuid,
  p_guardian_visible boolean
)
returns public.student_progress_reports
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.student_progress_reports%rowtype;
begin
  v_report := private.set_progress_report_visibility_before_17r(p_report_id, p_guardian_visible);

  if not v_report.guardian_visible then
    update public.communication_messages
    set status = 'cancelled',
        cancelled_at = now(),
        cancellation_reason = 'progress_report_hidden',
        failure_category = 'event_superseded',
        claim_token = null,
        lease_expires_at = null,
        updated_at = now()
    where related_type = 'student_progress_report'
      and related_id = p_report_id
      and status in ('scheduled', 'queued');
  end if;

  return v_report;
end;
$$;

revoke all on function public.set_progress_report_visibility(uuid, boolean) from public, anon;
grant execute on function public.set_progress_report_visibility(uuid, boolean) to authenticated;

create or replace function public.deliver_student_progress_report(
  p_request_id uuid,
  p_report_id uuid,
  p_channels text[] default array['email'],
  p_scheduled_at timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.student_progress_reports%rowtype;
  v_student_name text;
  v_issuer_name text;
  v_channel text;
  v_template_key text;
  v_variables jsonb;
  v_message_id uuid;
  v_message_ids uuid[] := '{}'::uuid[];
  v_avg_label text;
  v_att_label text;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if p_request_id is null or p_report_id is null or coalesce(array_length(p_channels, 1), 0) = 0 then
    raise exception 'progress_report_invalid_request' using errcode = '22023';
  end if;

  select * into v_report from public.student_progress_reports where id = p_report_id;
  if not found then
    raise exception 'progress_report_not_found' using errcode = 'P0002';
  end if;
  if v_report.status <> 'published' or not v_report.guardian_visible then
    raise exception 'progress_report_not_guardian_visible' using errcode = '22023';
  end if;

  select p.full_name into v_student_name
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.id = v_report.student_id;

  select coalesce(details ->> 'company_name', 'Project Odysseus') into v_issuer_name
  from public.invoice_issuer_settings
  where id = true;
  v_issuer_name := coalesce(v_issuer_name, 'Project Odysseus');

  v_avg_label := case
    when v_report.metrics_json ->> 'overall_average' is not null
      then (v_report.metrics_json ->> 'overall_average') || '%'
    else 'Pending marks'
  end;
  v_att_label := case
    when v_report.metrics_json ->> 'attendance_rate' is not null
      then (v_report.metrics_json ->> 'attendance_rate') || '%'
    else 'No sessions recorded'
  end;

  v_variables := jsonb_build_object(
    'student_name', coalesce(v_student_name, 'Learner'),
    'report_number', v_report.report_number,
    'period_label', v_report.period_label,
    'average_mark', v_avg_label,
    'attendance_rate', v_att_label,
    'summary_comment', coalesce(v_report.summary_comment, 'Please see the attached report for full subject progress and next steps.'),
    'issuer_name', v_issuer_name
  );

  foreach v_channel in array p_channels loop
    if v_channel not in ('email', 'whatsapp') then
      raise exception 'communication_invalid_channel' using errcode = '22023';
    end if;
    v_template_key := 'progress-report.' || v_channel;
    v_message_id := private.enqueue_communication_message(
      v_report.student_id,
      v_channel,
      v_template_key,
      v_variables,
      'student_progress_report',
      v_report.id,
      'progress-report:' || v_report.id::text || ':' || v_channel || ':' || p_request_id::text,
      coalesce(p_scheduled_at, now()),
      public.current_profile_id(),
      case when v_channel = 'email' then 'progress_report' else null end,
      case when v_channel = 'email' then v_report.id else null end,
      'progress_report.released',
      'transactional'
    );
    if v_message_id is not null then
      v_message_ids := array_append(v_message_ids, v_message_id);
    end if;
  end loop;

  if coalesce(array_length(v_message_ids, 1), 0) = 0 then
    raise exception 'communication_contact_unavailable' using errcode = '22023';
  end if;

  perform public.log_audit_event(
    'progress_report.delivery_queued',
    'student_progress_report',
    v_report.id::text,
    jsonb_build_object(
      'student_id', v_report.student_id,
      'report_number', v_report.report_number,
      'channels', to_jsonb(p_channels),
      'message_ids', to_jsonb(v_message_ids)
    )
  );

  return jsonb_build_object(
    'report_id', v_report.id,
    'report_number', v_report.report_number,
    'queued_count', coalesce(array_length(v_message_ids, 1), 0),
    'message_ids', to_jsonb(v_message_ids)
  );
end;
$$;

revoke all on function public.deliver_student_progress_report(uuid, uuid, text[], timestamptz) from public, anon;
grant execute on function public.deliver_student_progress_report(uuid, uuid, text[], timestamptz) to authenticated;

-- 9G. Internal operational exception digest for active platform admins
--     (sanitised counts only, zero learner PII, excludes its own category to prevent loops)
create or replace function public.enqueue_operational_exception_alerts(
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
  v_comm_failed integer;
  v_comm_unknown integer;
  v_outbox_dead integer;
  v_privacy_err integer;
  v_tutor_del_err integer;
  v_total integer;
  v_summary text;
  v_bucket bigint;
  v_admin record;
  v_id uuid;
  v_created integer := 0;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  select * into v_rule
  from public.communication_automation_rules
  where rule_key = 'ops.exception_alert';

  if not found or not v_rule.enabled then
    return 0;
  end if;

  select count(*)::integer into v_comm_failed
  from public.communication_messages
  where status in ('failed', 'dead_lettered')
    and category <> 'operational_alert';

  select count(*)::integer into v_comm_unknown
  from public.communication_messages
  where status = 'unknown'
    and category <> 'operational_alert';

  select count(*)::integer into v_outbox_dead
  from public.notification_outbox_events
  where status = 'dead_lettered';

  select count(*)::integer into v_privacy_err
  from public.privacy_requests
  where request_type = 'deletion'
    and processing_state <> 'completed'
    and last_error is not null;

  select count(*)::integer into v_tutor_del_err
  from public.tutor_deletion_requests
  where processing_state <> 'completed'
    and (processing_state = 'failed' or last_error is not null);

  v_total := v_comm_failed + v_comm_unknown + v_outbox_dead + v_privacy_err + v_tutor_del_err;
  if v_total = 0 then
    return 0;
  end if;

  v_summary := concat_ws(
    E'\n',
    case when v_comm_failed > 0 then '- Failed or exhausted client communications: ' || v_comm_failed::text end,
    case when v_comm_unknown > 0 then '- Ambiguous / unknown delivery outcomes: ' || v_comm_unknown::text end,
    case when v_outbox_dead > 0 then '- Dead-lettered in-app notifications: ' || v_outbox_dead::text end,
    case when v_privacy_err > 0 then '- Learner privacy deletion workflow errors: ' || v_privacy_err::text end,
    case when v_tutor_del_err > 0 then '- Tutor deletion workflow errors: ' || v_tutor_del_err::text end
  );

  v_bucket := floor(extract(epoch from v_now) / greatest(3600, coalesce(v_rule.cooldown_hours, 6) * 3600))::bigint;

  for v_admin in
    select p.id
    from public.profiles p
    where p.role = 'admin'
      and p.account_status = 'active'
      and p.auth_user_id is not null
      and private.is_valid_communication_email(p.email)
    order by p.created_at asc, p.id asc
  loop
    v_id := private.enqueue_profile_communication(
      v_admin.id,
      'ops-exception-alert.email',
      jsonb_build_object(
        'total_exceptions', v_total::text,
        'observed_at', to_char(v_now at time zone 'Africa/Johannesburg', 'DD Mon YYYY HH24:MI'),
        'exception_summary', v_summary
      ),
      'operational_exception',
      null,
      'ops-exception-alert:' || v_admin.id::text || ':' || v_bucket::text,
      'ops.exception_alert',
      null,
      null,
      now()
    );
    if v_id is not null then
      v_created := v_created + 1;
    end if;
  end loop;

  return v_created;
end;
$$;

revoke all on function public.enqueue_operational_exception_alerts(timestamptz) from public, anon, authenticated;
grant execute on function public.enqueue_operational_exception_alerts(timestamptz) to service_role;

-- ============================================================================
-- 10. Scheduled job bootstrap (reusing Packet 20R worker_http_headers)
-- ============================================================================

create or replace function private.ensure_communication_schedules()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from vault.secrets where name = 'communication_service_role_key')
    or not exists (select 1 from vault.secrets where name = 'communication_functions_base_url') then
    raise exception 'communication_schedule_secret_missing';
  end if;

  perform cron.unschedule(jobid) from cron.job
    where jobname in (
      'communication-outbox-dispatcher',
      'communication-payment-reminders',
      'communication-session-reminders',
      'communication-assignment-reminders',
      'communication-ops-exception-alerts'
    );

  perform cron.schedule('communication-outbox-dispatcher', '* * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := private.worker_http_headers('communication_service_role_key'),
      body := jsonb_build_object('maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);

  -- 06:00 UTC = 08:00 Africa/Johannesburg (SAST, UTC+2 year-round).
  perform cron.schedule('communication-payment-reminders', '0 6 * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := private.worker_http_headers('communication_service_role_key'),
      body := jsonb_build_object('enqueueReminders', true, 'maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);

  perform cron.schedule('communication-session-reminders', '*/15 * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := private.worker_http_headers('communication_service_role_key'),
      body := jsonb_build_object('enqueueSessionReminders', true, 'maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);

  perform cron.schedule('communication-assignment-reminders', '15 * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := private.worker_http_headers('communication_service_role_key'),
      body := jsonb_build_object('enqueueAssignmentReminders', true, 'maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);

  perform cron.schedule('communication-ops-exception-alerts', '30 * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := private.worker_http_headers('communication_service_role_key'),
      body := jsonb_build_object('enqueueOperationalAlerts', true, 'maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);
end;
$$;

create or replace function private.assert_communication_schedules_ready()
returns void
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  if not exists (select 1 from cron.job where jobname = 'communication-outbox-dispatcher')
    or not exists (select 1 from cron.job where jobname = 'communication-payment-reminders')
    or not exists (select 1 from cron.job where jobname = 'communication-session-reminders')
    or not exists (select 1 from cron.job where jobname = 'communication-assignment-reminders')
    or not exists (select 1 from cron.job where jobname = 'communication-ops-exception-alerts') then
    raise exception 'communication_schedule_missing';
  end if;
end;
$$;

revoke all on function private.ensure_communication_schedules() from public, anon, authenticated;
revoke all on function private.assert_communication_schedules_ready() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from vault.secrets where name = 'communication_service_role_key')
    and exists (select 1 from vault.secrets where name = 'communication_functions_base_url')
    and exists (
      select 1 from cron.job
      where jobname in (
        'communication-outbox-dispatcher',
        'communication-payment-reminders',
        'communication-session-reminders',
        'communication-assignment-reminders',
        'communication-ops-exception-alerts'
      )
    ) then
    perform private.ensure_communication_schedules();
  end if;
end;
$$;

commit;
