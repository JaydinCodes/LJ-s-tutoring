begin;

create table public.communication_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9][a-z0-9._-]{1,79}$'),
  name text not null check (char_length(name) between 2 and 100),
  channel text not null check (channel in ('email', 'whatsapp')),
  category text not null check (category in ('invoice', 'receipt', 'payment_reminder', 'general')),
  subject text,
  body text not null check (char_length(body) between 1 and 12000),
  provider_template_name text,
  provider_language text not null default 'en_ZA',
  variable_names jsonb not null default '[]'::jsonb check (jsonb_typeof(variable_names) = 'array'),
  active boolean not null default true,
  version integer not null default 1 check (version > 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (channel <> 'email' or nullif(btrim(subject), '') is not null),
  check (channel <> 'whatsapp' or nullif(btrim(provider_template_name), '') is not null)
);

create table public.communication_preferences (
  student_id uuid primary key references public.students(id) on delete cascade,
  email_enabled boolean not null default true,
  whatsapp_enabled boolean not null default false,
  payment_reminders_enabled boolean not null default true,
  notes text,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(coalesce(notes, '')) <= 1000)
);

create table public.communication_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  student_id uuid not null references public.students(id) on delete cascade,
  guardian_id uuid references public.guardians(id) on delete set null,
  template_id uuid references public.communication_templates(id) on delete set null,
  template_key text not null,
  template_version integer not null,
  channel text not null check (channel in ('email', 'whatsapp')),
  category text not null check (category in ('invoice', 'receipt', 'payment_reminder', 'general')),
  recipient_name text not null,
  recipient_email text,
  recipient_phone text,
  subject_snapshot text,
  body_snapshot text not null,
  provider_template_name_snapshot text,
  provider_language_snapshot text not null default 'en_ZA',
  variable_names_snapshot jsonb not null default '[]'::jsonb,
  variables_json jsonb not null default '{}'::jsonb check (jsonb_typeof(variables_json) = 'object'),
  related_type text,
  related_id uuid,
  document_kind text check (document_kind is null or document_kind in ('invoice', 'receipt')),
  document_id uuid,
  idempotency_key text not null unique check (char_length(idempotency_key) between 1 and 240),
  status text not null default 'queued' check (status in (
    'scheduled', 'queued', 'processing', 'sent', 'delivered', 'read', 'failed',
    'dead_lettered', 'blocked', 'cancelled'
  )),
  blocked_reason text,
  scheduled_at timestamptz not null default now(),
  next_attempt_at timestamptz not null default now(),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  max_attempts integer not null default 8 check (max_attempts between 1 and 20),
  claim_token uuid,
  lease_expires_at timestamptz,
  provider text,
  provider_message_id text,
  last_error text,
  sent_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  failed_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (channel <> 'email' or recipient_email is not null),
  check (channel <> 'whatsapp' or recipient_phone is not null)
);

create index communication_messages_due_idx
  on public.communication_messages (next_attempt_at, created_at)
  where status in ('scheduled', 'queued', 'processing');
create index communication_messages_client_history_idx
  on public.communication_messages (student_id, created_at desc);
create index communication_messages_related_idx
  on public.communication_messages (related_type, related_id, created_at desc)
  where related_id is not null;
create index communication_messages_provider_idx
  on public.communication_messages (provider, provider_message_id)
  where provider_message_id is not null;

create table public.communication_delivery_events (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.communication_messages(id) on delete cascade,
  provider text not null,
  provider_event_id text,
  event_type text not null,
  status text,
  occurred_at timestamptz,
  payload_json jsonb not null default '{}'::jsonb check (jsonb_typeof(payload_json) = 'object'),
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);
create index communication_delivery_events_message_idx
  on public.communication_delivery_events (message_id, created_at desc);

alter table public.communication_templates enable row level security;
alter table public.communication_preferences enable row level security;
alter table public.communication_messages enable row level security;
alter table public.communication_delivery_events enable row level security;

create policy communication_templates_admin_read on public.communication_templates
  for select to authenticated using ((select public.is_platform_admin()));
create policy communication_templates_admin_insert on public.communication_templates
  for insert to authenticated with check ((select public.is_platform_admin()));
create policy communication_templates_admin_update on public.communication_templates
  for update to authenticated using ((select public.is_platform_admin())) with check ((select public.is_platform_admin()));
create policy communication_templates_admin_delete on public.communication_templates
  for delete to authenticated using ((select public.is_platform_admin()));

create policy communication_preferences_admin_read on public.communication_preferences
  for select to authenticated using ((select public.is_platform_admin()));
create policy communication_preferences_admin_insert on public.communication_preferences
  for insert to authenticated with check ((select public.is_platform_admin()));
create policy communication_preferences_admin_update on public.communication_preferences
  for update to authenticated using ((select public.is_platform_admin())) with check ((select public.is_platform_admin()));

create policy communication_messages_admin_read on public.communication_messages
  for select to authenticated using ((select public.is_platform_admin()));
create policy communication_delivery_events_admin_read on public.communication_delivery_events
  for select to authenticated using ((select public.is_platform_admin()));

revoke all on public.communication_templates, public.communication_preferences,
  public.communication_messages, public.communication_delivery_events from public, anon, authenticated;
grant select, insert, update, delete on public.communication_templates to authenticated;
grant select, insert, update on public.communication_preferences to authenticated;
grant select on public.communication_messages, public.communication_delivery_events to authenticated;
grant select, insert, update, delete on public.communication_templates, public.communication_preferences,
  public.communication_messages, public.communication_delivery_events to service_role;

create view public.communication_clients with (security_invoker = true) as
select s.id as student_id, s.profile_id, s.organization_id, p.full_name as student_name,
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
  cp.updated_at as preferences_updated_at
from public.students s
join public.profiles p on p.id = s.profile_id
left join public.communication_preferences cp on cp.student_id = s.id
left join lateral (
  select g.*
  from public.student_guardians sg
  join public.guardians g on g.id = sg.guardian_id
  where sg.student_id = s.id and sg.status = 'active' and g.status = 'active'
    and sg.can_receive_reports
  order by sg.is_primary desc, sg.created_at, sg.id
  limit 1
) primary_guardian on true
where s.status = 'active' and (select public.is_platform_admin());

revoke all on public.communication_clients from public, anon, authenticated;
grant select on public.communication_clients to authenticated;

insert into public.communication_templates
  (key, name, channel, category, subject, body, provider_template_name, variable_names)
values
  ('invoice.email', 'Invoice email', 'email', 'invoice', 'Invoice {{invoice_number}} from {{issuer_name}}',
   E'Hello {{recipient_name}},\n\nPlease find invoice {{invoice_number}} for {{client_name}} attached. The amount due is R{{total}} by {{due_on}}.\n\nSign in to review the invoice: {{portal_url}}\n\nThank you,\n{{issuer_name}}', null,
   '["recipient_name","client_name","invoice_number","total","due_on","issuer_name"]'::jsonb),
  ('invoice.whatsapp', 'Invoice WhatsApp', 'whatsapp', 'invoice', null,
   'Hello {{recipient_name}}, invoice {{invoice_number}} for {{client_name}} is ready. Amount due: R{{total}} by {{due_on}}. Thank you, {{issuer_name}}.',
   'project_odysseus_invoice', '["recipient_name","invoice_number","client_name","total","due_on","issuer_name"]'::jsonb),
  ('receipt.email', 'Receipt email', 'email', 'receipt', 'Payment receipt {{receipt_number}}',
   E'Hello {{recipient_name}},\n\nWe received R{{amount}} for {{client_name}} on {{paid_on}}. Receipt {{receipt_number}} relates to invoice {{invoice_number}}.\n\nThank you,\n{{issuer_name}}', null,
   '["recipient_name","amount","client_name","paid_on","receipt_number","invoice_number","issuer_name"]'::jsonb),
  ('receipt.whatsapp', 'Receipt WhatsApp', 'whatsapp', 'receipt', null,
   'Hello {{recipient_name}}, payment of R{{amount}} for {{client_name}} was received on {{paid_on}}. Receipt {{receipt_number}} is ready. Thank you, {{issuer_name}}.',
   'project_odysseus_receipt', '["recipient_name","amount","client_name","paid_on","receipt_number","issuer_name"]'::jsonb),
  ('payment-reminder.email', 'Payment reminder email', 'email', 'payment_reminder', 'Payment reminder: {{invoice_number}}',
   E'Hello {{recipient_name}},\n\nA friendly reminder that invoice {{invoice_number}} for {{client_name}} has an outstanding balance of R{{balance}}. It was due on {{due_on}}.\n\nPlease use {{invoice_number}} as your payment reference. If payment was made, you can ignore this reminder.\n\nThank you,\n{{issuer_name}}', null,
   '["recipient_name","invoice_number","client_name","balance","due_on","issuer_name"]'::jsonb),
  ('payment-reminder.whatsapp', 'Payment reminder WhatsApp', 'whatsapp', 'payment_reminder', null,
   'Hello {{recipient_name}}, invoice {{invoice_number}} for {{client_name}} has an outstanding balance of R{{balance}} and was due on {{due_on}}. Payment reference: {{invoice_number}}. Thank you, {{issuer_name}}.',
   'project_odysseus_payment_reminder', '["recipient_name","invoice_number","client_name","balance","due_on","issuer_name"]'::jsonb),
  ('general.email', 'General client email', 'email', 'general', '{{subject}}',
   E'Hello {{recipient_name}},\n\n{{message}}\n\nProject Odysseus', null,
   '["recipient_name","subject","message"]'::jsonb),
  ('general.whatsapp', 'General client WhatsApp', 'whatsapp', 'general', null,
   'Hello {{recipient_name}}, {{message}}', 'project_odysseus_general', '["recipient_name","message"]'::jsonb)
on conflict (key) do nothing;

create function private.communication_allowed(
  p_student_id uuid,
  p_guardian_id uuid,
  p_channel text,
  p_category text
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
  if p_category = 'payment_reminder' and exists (
    select 1 from public.communication_preferences cp
    where cp.student_id = p_student_id and not cp.payment_reminders_enabled
  ) then return false; end if;

  select * into v_preferences from public.communication_preferences where student_id = p_student_id;
  if found then
    return case p_channel
      when 'email' then v_preferences.email_enabled
      when 'whatsapp' then v_preferences.whatsapp_enabled
      else false
    end;
  end if;

  select lower(g.communication_preference) into v_guardian_preference
  from public.guardians g where g.id = p_guardian_id and g.status = 'active';
  if not found then return p_channel = 'email'; end if;
  return v_guardian_preference = 'both'
    or v_guardian_preference = p_channel;
end;
$$;

create function private.enqueue_communication_message(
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
  p_document_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_template public.communication_templates%rowtype;
  v_student public.students%rowtype;
  v_profile public.profiles%rowtype;
  v_guardian public.guardians%rowtype;
  v_id uuid;
  v_variables jsonb := coalesce(p_variables, '{}'::jsonb);
  v_subject text;
  v_body text;
  v_key text;
  v_value text;
  v_required text;
  v_allowed boolean;
  v_email text;
  v_phone text;
  v_recipient text;
  v_guardian_id uuid;
  v_status text;
begin
  if p_channel not in ('email', 'whatsapp') then raise exception 'communication_invalid_channel' using errcode = '22023'; end if;
  if jsonb_typeof(v_variables) <> 'object' then raise exception 'communication_invalid_variables' using errcode = '22023'; end if;
  if p_idempotency_key is null or char_length(btrim(p_idempotency_key)) not between 1 and 240 then
    raise exception 'communication_invalid_request' using errcode = '22023';
  end if;

  select * into v_student from public.students s where s.id = p_student_id and s.status = 'active' for share;
  if not found or exists (
    select 1 from public.privacy_requests pr
    where pr.subject_student_id = p_student_id and pr.request_type = 'deletion' and pr.status = 'pending'
  ) then raise exception 'communication_client_unavailable' using errcode = '22023'; end if;
  select * into v_profile from public.profiles p where p.id = v_student.profile_id;
  select g.* into v_guardian
  from public.student_guardians sg join public.guardians g on g.id = sg.guardian_id
  where sg.student_id = p_student_id and sg.status = 'active' and g.status = 'active' and sg.can_receive_reports
    and ((p_channel = 'email' and g.email is not null) or (p_channel = 'whatsapp' and g.phone is not null))
  order by sg.is_primary desc, sg.created_at, sg.id limit 1;

  if found then
    v_guardian_id := v_guardian.id;
    v_recipient := v_guardian.full_name;
    v_email := v_guardian.email;
    v_phone := v_guardian.phone;
  else
    v_guardian_id := null;
    v_recipient := v_profile.full_name;
    v_email := v_profile.email;
    v_phone := v_profile.phone;
  end if;
  if (p_channel = 'email' and coalesce(v_email, '') = '') or (p_channel = 'whatsapp' and coalesce(v_phone, '') = '') then
    return null;
  end if;

  select * into v_template from public.communication_templates
  where key = p_template_key and channel = p_channel and active
  order by version desc limit 1;
  if not found then raise exception 'communication_template_unavailable' using errcode = '22023'; end if;

  v_variables := v_variables || jsonb_build_object('client_name', v_profile.full_name, 'recipient_name', v_recipient);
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

  v_allowed := private.communication_allowed(p_student_id, v_guardian_id, p_channel, v_template.category);
  v_status := case when not v_allowed then 'blocked'
                   when coalesce(p_scheduled_at, now()) > now() then 'scheduled' else 'queued' end;

  insert into public.communication_messages (
    organization_id, student_id, guardian_id, template_id, template_key, template_version,
    channel, category, recipient_name, recipient_email, recipient_phone, subject_snapshot,
    body_snapshot, provider_template_name_snapshot, provider_language_snapshot, variable_names_snapshot,
    variables_json, related_type, related_id, document_kind, document_id, idempotency_key, status,
    blocked_reason, scheduled_at, next_attempt_at, created_by
  ) values (
    v_student.organization_id, p_student_id, v_guardian_id, v_template.id, v_template.key, v_template.version,
    v_template.channel, v_template.category, v_recipient, v_email, v_phone, nullif(v_subject, ''),
    v_body, v_template.provider_template_name, v_template.provider_language, v_template.variable_names,
    v_variables, p_related_type, p_related_id, p_document_kind, p_document_id, left(btrim(p_idempotency_key), 240),
    v_status, case when v_status = 'blocked' then 'communication_preference' end,
    coalesce(p_scheduled_at, now()), coalesce(p_scheduled_at, now()), p_created_by
  ) on conflict (idempotency_key) do update
    set updated_at = public.communication_messages.updated_at
  returning id into v_id;
  return v_id;
end;
$$;

create function public.enqueue_client_communication(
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
declare v_id uuid;
begin
  if not public.is_platform_admin() then raise exception 'communication_admin_required' using errcode = '42501'; end if;
  if p_request_id is null then raise exception 'communication_invalid_request' using errcode = '22023'; end if;
  v_id := private.enqueue_communication_message(
    p_student_id, p_channel, p_template_key, p_variables, p_related_type, p_related_id,
    'manual:' || p_request_id::text, p_scheduled_at, public.current_profile_id(), null, null
  );
  if v_id is null then raise exception 'communication_contact_unavailable' using errcode = '22023'; end if;
  return v_id;
end;
$$;

create function public.set_communication_preferences(
  p_student_id uuid,
  p_email_enabled boolean,
  p_whatsapp_enabled boolean,
  p_payment_reminders_enabled boolean,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_platform_admin() then raise exception 'communication_admin_required' using errcode = '42501'; end if;
  if p_student_id is null or p_email_enabled is null or p_whatsapp_enabled is null or p_payment_reminders_enabled is null
      or char_length(coalesce(p_notes, '')) > 1000 then
    raise exception 'communication_invalid_preferences' using errcode = '22023';
  end if;
  insert into public.communication_preferences
    (student_id, email_enabled, whatsapp_enabled, payment_reminders_enabled, notes, updated_by, updated_at)
  values (p_student_id, p_email_enabled, p_whatsapp_enabled, p_payment_reminders_enabled, nullif(btrim(p_notes), ''), public.current_profile_id(), now())
  on conflict (student_id) do update set
    email_enabled = excluded.email_enabled,
    whatsapp_enabled = excluded.whatsapp_enabled,
    payment_reminders_enabled = excluded.payment_reminders_enabled,
    notes = excluded.notes,
    updated_by = excluded.updated_by,
    updated_at = now()
  returning student_id into v_id;
  return v_id;
end;
$$;

create function public.claim_next_communication_message()
returns setof public.communication_messages
language plpgsql
security definer
set search_path = ''
as $$
declare v_message public.communication_messages%rowtype;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  update public.communication_messages m
  set status = 'blocked', blocked_reason = 'communication_preference', claim_token = null,
      lease_expires_at = null, updated_at = now()
  where m.status in ('scheduled', 'queued', 'processing')
    and m.next_attempt_at <= now()
    and not private.communication_allowed(m.student_id, m.guardian_id, m.channel, m.category);

  with candidate as (
    select m.id
    from public.communication_messages m
    where ((m.status in ('scheduled', 'queued') and m.next_attempt_at <= now())
      or (m.status = 'processing' and m.lease_expires_at <= now()))
      and private.communication_allowed(m.student_id, m.guardian_id, m.channel, m.category)
    order by m.next_attempt_at, m.created_at
    limit 1 for update skip locked
  )
  update public.communication_messages m
  set status = 'processing', attempt_count = m.attempt_count + 1,
      claim_token = gen_random_uuid(), lease_expires_at = now() + interval '5 minutes', updated_at = now()
  from candidate c where m.id = c.id
  returning m.* into v_message;
  if not found then return; end if;
  return next v_message;
end;
$$;

create function public.complete_communication_message(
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
  set status = 'sent', provider = p_provider, provider_message_id = left(p_provider_message_id, 240),
      sent_at = now(), claim_token = null, lease_expires_at = null, last_error = null, updated_at = now()
  where id = p_message_id and claim_token = p_claim_token and status = 'processing';
  if not found then raise exception 'communication_claim_lost' using errcode = '40001'; end if;
  insert into public.communication_delivery_events (message_id, provider, event_type, status, occurred_at)
  values (p_message_id, p_provider, 'provider_accepted', 'sent', now());
end;
$$;

create function public.fail_communication_message(
  p_message_id uuid,
  p_claim_token uuid,
  p_error_code text,
  p_retryable boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_message public.communication_messages%rowtype;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  select * into v_message from public.communication_messages
  where id = p_message_id and claim_token = p_claim_token and status = 'processing' for update;
  if not found then raise exception 'communication_claim_lost' using errcode = '40001'; end if;
  update public.communication_messages
  set status = case when p_retryable and attempt_count < max_attempts then 'queued' else 'dead_lettered' end,
      next_attempt_at = now() + make_interval(secs => least(3600, 30 * (2 ^ least(attempt_count, 7))::integer)),
      claim_token = null, lease_expires_at = null,
      last_error = left(coalesce(nullif(btrim(p_error_code), ''), 'dispatch_failed'), 300),
      failed_at = now(), updated_at = now()
  where id = p_message_id;
  insert into public.communication_delivery_events (message_id, provider, event_type, status, occurred_at, payload_json)
  values (p_message_id, coalesce(v_message.provider, v_message.channel), 'dispatch_failed', 'failed', now(),
          jsonb_build_object('retryable', coalesce(p_retryable, true), 'error', left(coalesce(p_error_code, ''), 300)));
end;
$$;

create function public.record_communication_delivery(
  p_provider text,
  p_provider_message_id text,
  p_provider_event_id text,
  p_event_type text,
  p_status text,
  p_occurred_at timestamptz default now(),
  p_payload jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_message public.communication_messages%rowtype; v_event_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  select * into v_message from public.communication_messages
  where provider = p_provider and provider_message_id = p_provider_message_id for update;
  if not found then raise exception 'communication_message_not_found' using errcode = 'P0002'; end if;
  insert into public.communication_delivery_events
    (message_id, provider, provider_event_id, event_type, status, occurred_at, payload_json)
  values (v_message.id, p_provider, nullif(left(p_provider_event_id, 240), ''), left(p_event_type, 120),
          nullif(left(p_status, 40), ''), p_occurred_at, coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, provider_event_id) do update set payload_json = public.communication_delivery_events.payload_json
  returning id into v_event_id;

  update public.communication_messages
  set delivered_at = case when p_status in ('delivered', 'read') then coalesce(delivered_at, p_occurred_at) else delivered_at end,
      read_at = case when p_status = 'read' then coalesce(read_at, p_occurred_at) else read_at end,
      failed_at = case when p_status = 'failed' then p_occurred_at else failed_at end,
      status = case
        when p_status = 'read' then 'read'
        when p_status = 'delivered' and status <> 'read' then 'delivered'
        when p_status = 'failed' then case when attempt_count < max_attempts then 'queued' else 'dead_lettered' end
        else status
      end,
      next_attempt_at = case when p_status = 'failed' then greatest(next_attempt_at, now() + interval '15 minutes') else next_attempt_at end,
      last_error = case when p_status = 'failed' then left(p_event_type, 300) else last_error end,
      updated_at = now()
  where id = v_message.id;
  return v_event_id;
end;
$$;

create function public.retry_communication_message(p_message_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_message public.communication_messages%rowtype;
begin
  if not public.is_platform_admin() then raise exception 'communication_admin_required' using errcode = '42501'; end if;
  select * into v_message from public.communication_messages where id = p_message_id for update;
  if not found or v_message.status not in ('failed', 'dead_lettered', 'blocked') then
    raise exception 'communication_not_retryable' using errcode = '22023';
  end if;
  if not private.communication_allowed(v_message.student_id, v_message.guardian_id, v_message.channel, v_message.category) then
    raise exception 'communication_opted_out' using errcode = '22023';
  end if;
  update public.communication_messages
  set status = 'queued', next_attempt_at = now(), attempt_count = 0, last_error = null,
      failed_at = null, provider_message_id = null, blocked_reason = null, updated_at = now()
  where id = p_message_id;
  return p_message_id;
end;
$$;

create function public.cancel_scheduled_communication(p_message_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then raise exception 'communication_admin_required' using errcode = '42501'; end if;
  update public.communication_messages set status = 'cancelled', updated_at = now()
  where id = p_message_id and status in ('scheduled', 'queued');
  if not found then raise exception 'communication_not_cancellable' using errcode = '22023'; end if;
  return p_message_id;
end;
$$;

create function private.enqueue_invoice_communication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_channel text; v_variables jsonb;
begin
  if new.state <> 'issued' or old.state is not distinct from new.state then return new; end if;
  v_variables := jsonb_build_object(
    'invoice_number', new.invoice_number,
    'total', to_char(new.total, 'FM9999999990.00'),
    'due_on', to_char(new.due_on, 'DD Mon YYYY'),
    'issuer_name', coalesce(nullif(new.issuer ->> 'company_name', ''), 'Project Odysseus')
  );
  foreach v_channel in array array['email', 'whatsapp'] loop
    perform private.enqueue_communication_message(
      new.student_id, v_channel, 'invoice.' || v_channel, v_variables, 'student_invoice', new.id,
      'invoice:' || new.id::text || ':' || v_channel, now(), public.current_profile_id(), 'invoice', new.id
    );
  end loop;
  return new;
end;
$$;

create trigger student_invoice_communication after update of state on public.student_invoices
for each row execute function private.enqueue_invoice_communication();

create function private.enqueue_receipt_communication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_invoice public.student_invoices%rowtype; v_channel text; v_variables jsonb;
begin
  if new.reversal_of is not null or coalesce(new.amount, 0) <= 0 then return new; end if;
  select * into v_invoice from public.student_invoices where payment_id = new.payment_id and state <> 'draft';
  if not found then return new; end if;
  v_variables := jsonb_build_object(
    'amount', to_char(new.amount, 'FM9999999990.00'),
    'paid_on', to_char(new.received_on, 'DD Mon YYYY'),
    'receipt_number', 'RCPT-' || upper(replace(new.id::text, '-', '')),
    'invoice_number', v_invoice.invoice_number,
    'issuer_name', coalesce(nullif(v_invoice.issuer ->> 'company_name', ''), 'Project Odysseus')
  );
  foreach v_channel in array array['email', 'whatsapp'] loop
    perform private.enqueue_communication_message(
      v_invoice.student_id, v_channel, 'receipt.' || v_channel, v_variables, 'payment_receipt', new.id,
      'receipt:' || new.id::text || ':' || v_channel, now(), public.current_profile_id(), 'receipt', new.id
    );
  end loop;
  return new;
end;
$$;

create trigger payment_receipt_communication after insert on public.payment_receipts
for each row execute function private.enqueue_receipt_communication();

create function public.enqueue_overdue_payment_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice record;
  v_channel text;
  v_created integer := 0;
  v_id uuid;
  v_week text := to_char(now() at time zone 'Africa/Johannesburg', 'IYYY-IW');
  v_variables jsonb;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  for v_invoice in
    select i.*, c.balance, c.status
    from public.student_invoices i
    join public.finance_charges c on c.id = i.payment_id
    where i.state = 'issued' and c.status = 'overdue' and c.balance > 0
  loop
    v_variables := jsonb_build_object(
      'invoice_number', v_invoice.invoice_number,
      'balance', to_char(v_invoice.balance, 'FM9999999990.00'),
      'due_on', to_char(v_invoice.due_on, 'DD Mon YYYY'),
      'issuer_name', coalesce(nullif(v_invoice.issuer ->> 'company_name', ''), 'Project Odysseus')
    );
    foreach v_channel in array array['email', 'whatsapp'] loop
      v_id := private.enqueue_communication_message(
        v_invoice.student_id, v_channel, 'payment-reminder.' || v_channel, v_variables,
        'student_invoice', v_invoice.id,
        'payment-reminder:' || v_invoice.id::text || ':' || v_week || ':' || v_channel,
        now(), null, 'invoice', v_invoice.id
      );
      if v_id is not null then v_created := v_created + 1; end if;
    end loop;
  end loop;
  return v_created;
end;
$$;

revoke all on function private.communication_allowed(uuid, uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function private.enqueue_communication_message(uuid, text, text, jsonb, text, uuid, text, timestamptz, uuid, text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function private.enqueue_invoice_communication() from public, anon, authenticated, service_role;
revoke all on function private.enqueue_receipt_communication() from public, anon, authenticated, service_role;
revoke all on function public.enqueue_client_communication(uuid, uuid, text, text, jsonb, timestamptz, text, uuid)
  from public, anon, authenticated;
revoke all on function public.set_communication_preferences(uuid, boolean, boolean, boolean, text)
  from public, anon, authenticated;
revoke all on function public.claim_next_communication_message() from public, anon, authenticated;
revoke all on function public.complete_communication_message(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.fail_communication_message(uuid, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.record_communication_delivery(text, text, text, text, text, timestamptz, jsonb)
  from public, anon, authenticated;
revoke all on function public.retry_communication_message(uuid) from public, anon, authenticated;
revoke all on function public.cancel_scheduled_communication(uuid) from public, anon, authenticated;
revoke all on function public.enqueue_overdue_payment_reminders() from public, anon, authenticated;

grant execute on function public.enqueue_client_communication(uuid, uuid, text, text, jsonb, timestamptz, text, uuid) to authenticated;
grant execute on function public.set_communication_preferences(uuid, boolean, boolean, boolean, text) to authenticated;
grant execute on function public.retry_communication_message(uuid), public.cancel_scheduled_communication(uuid) to authenticated;
grant execute on function public.claim_next_communication_message() to service_role;
grant execute on function public.complete_communication_message(uuid, uuid, text, text) to service_role;
grant execute on function public.fail_communication_message(uuid, uuid, text, boolean) to service_role;
grant execute on function public.record_communication_delivery(text, text, text, text, text, timestamptz, jsonb) to service_role;
grant execute on function public.enqueue_overdue_payment_reminders() to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net;

create function private.ensure_communication_schedules()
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
    where jobname in ('communication-outbox-dispatcher', 'communication-payment-reminders');
  perform cron.schedule('communication-outbox-dispatcher', '* * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'communication_service_role_key')
      ),
      body := jsonb_build_object('maxJobs', 25), timeout_milliseconds := 120000
    );
  $job$);
  perform cron.schedule('communication-payment-reminders', '0 6 * * *', $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url') || '/dispatch-communications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'communication_service_role_key')
      ),
      body := jsonb_build_object('enqueueReminders', true, 'maxJobs', 25), timeout_milliseconds := 120000
    );
  $job$);
  if not exists (select 1 from cron.job where jobname in ('communication-outbox-dispatcher', 'communication-payment-reminders') having count(*) = 2) then
    raise exception 'communication_schedule_install_failed';
  end if;
end;
$$;

create function private.assert_communication_schedules_ready()
returns void
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  if not exists (select 1 from cron.job where jobname = 'communication-outbox-dispatcher')
    or not exists (select 1 from cron.job where jobname = 'communication-payment-reminders') then
    raise exception 'communication_schedule_missing';
  end if;
end;
$$;

revoke all on function private.ensure_communication_schedules() from public, anon, authenticated;
revoke all on function private.assert_communication_schedules_ready() from public, anon, authenticated;

commit;
