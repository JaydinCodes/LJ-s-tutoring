begin;

-- Price a programme by occurrence. A learner-specific term takes precedence
-- from its start date. A null fee on an override returns the learner to the
-- programme rate from that date. Entries are append-only for administrators.
create table public.class_group_prices (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid references public.students(id) on delete cascade,
  effective_on date not null check (isfinite(effective_on)),
  flat_fee numeric(12,2) check (flat_fee >= 0 and flat_fee <> 'NaN'::numeric),
  created_at timestamptz not null default now(),
  check (student_id is not null or flat_fee is not null),
  unique nulls not distinct (class_id, student_id, effective_on)
);
create index class_group_prices_student_idx on public.class_group_prices (student_id) where student_id is not null;
alter table public.class_group_prices enable row level security;
revoke all on public.class_group_prices from public, anon, authenticated;
grant select on public.class_group_prices to authenticated;
create policy class_group_prices_admin_read on public.class_group_prices
  for select to authenticated using ((select public.is_platform_admin()));

-- The invoice retains the amount and price version even if an override is
-- later removed as part of learner erasure. Existing financial lines stand.
alter table public.student_invoice_lines
  add column group_price_id uuid,
  add column group_approved_minutes integer,
  add constraint student_invoice_line_group_minutes check (
    (group_price_id is null and group_approved_minutes is null) or
    (group_price_id is not null and group_approved_minutes is not null and group_approved_minutes between 1 and 720)
  ),
  add constraint student_invoice_line_flat_group_snapshot check (
    group_price_id is null or (group_rate_applied and quantity = 1 and minutes is null and session_date is not null)
  );

create function public.admin_add_class_group_price(
  p_class_id uuid, p_effective_on date, p_flat_fee numeric default null, p_student_id uuid default null
)
returns public.class_group_prices
language plpgsql security definer set search_path = ''
as $$
declare
  v_price public.class_group_prices%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if p_effective_on is null or not isfinite(p_effective_on)
     or (p_flat_fee is null and p_student_id is null)
     or (p_flat_fee is not null and (p_flat_fee < 0 or p_flat_fee > 9999999999.99
         or p_flat_fee <> round(p_flat_fee, 2))) then
    raise exception 'group_price_invalid' using errcode = '22023';
  end if;

  perform 1 from public.classes where id = p_class_id for update;
  if not found then raise exception 'group_price_class_unavailable' using errcode = '22023'; end if;
  if p_student_id is not null and not exists (
    select 1 from public.class_enrollments where class_id = p_class_id and student_id = p_student_id
  ) then
    raise exception 'group_price_learner_unavailable' using errcode = '22023';
  end if;

  insert into public.class_group_prices (class_id, student_id, effective_on, flat_fee)
  values (p_class_id, p_student_id, p_effective_on, p_flat_fee)
  returning * into v_price;
  insert into public.audit_log (actor_user_id, actor_role, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'admin', 'class.group_price_added', 'class', p_class_id::text,
    jsonb_build_object('price_id', v_price.id, 'learner_override', p_student_id is not null,
      'effective_on', p_effective_on, 'flat_fee', p_flat_fee));
  return v_price;
end;
$$;
revoke all on function public.admin_add_class_group_price(uuid, date, numeric, uuid) from public, anon, authenticated;
grant execute on function public.admin_add_class_group_price(uuid, date, numeric, uuid) to authenticated;

-- Resolve the most recent override and programme fee independently so a
-- later 'use programme rate' entry cancels an older learner-specific price.
create or replace view public.invoice_billable_sessions with (security_invoker = true) as
select session.id, learner.student_id, session.date,
       coalesce(session.actual_duration_minutes, session.duration_minutes) as duration_minutes,
       coalesce(subject.name, 'Tutoring') as subject, claim.invoice_id as reserved_by,
       session.session_type,
       case when session.session_type = 'group' then price.flat_fee end as configured_rate,
       case when session.session_type = 'group' and exists (
         select 1 from public.student_invoice_session_claims legacy
         where legacy.session_id = session.id and legacy.legacy_group_claim
       ) then 'legacy_review'
       when session.session_type = 'group' and session.class_id is null then 'missing_programme'
       when session.session_type = 'group' and price.id is null then 'missing_rate'
       else 'ready' end as billing_status,
       session.class_id, price.id as group_price_id
from public.sessions session
cross join lateral (
  select session.student_id, session.tutor_student_allocation_id as allocation_id
  where session.session_type is distinct from 'group'
    and coalesce(session.attendance_status, 'present') in ('present', 'late')
  union all
  select participant.student_id, participant.allocation_id
  from public.session_participants participant
  where session.session_type = 'group'
    and participant.session_id = session.id
    and participant.attendance_status in ('present', 'late')
) learner
left join lateral (
  select p.id, p.flat_fee
  from public.class_group_prices p
  where session.session_type = 'group' and p.class_id = session.class_id
    and p.effective_on <= session.date and (
      p.student_id is null or p.id = (
        select override_price.id
        from public.class_group_prices override_price
        where override_price.class_id = session.class_id and override_price.student_id = learner.student_id
          and override_price.effective_on <= session.date
        order by override_price.effective_on desc
        limit 1
      )
    ) and p.flat_fee is not null
  order by (p.student_id is not null) desc, p.effective_on desc
  limit 1
) price on true
left join public.tutor_student_allocations allocation on allocation.id = learner.allocation_id
left join public.subjects subject on subject.id = allocation.subject_id
left join public.student_invoice_session_claims claim
  on claim.session_id = session.id and claim.student_id = learner.student_id
where (select public.is_platform_admin())
  and session.status = 'approved' and session.scheduling_status <> 'cancelled'
  and session.date + session.end_time <= now() at time zone 'Africa/Johannesburg'
  and (session.session_type = 'group' or allocation.id is not null);


create or replace function public.apply_student_invoice_action(p_request_id uuid, p_action text, p_input jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v_id uuid;
  v_student uuid;
  v_due date;
  v_discount numeric;
  v_subtotal numeric;
  v_version integer;
  v_number text;
  v_serial text;
  v_issuer jsonb;
  v_key text;
  v_line record;
  v_session record;
  v_amount numeric;
  v_rate numeric;
  v_quantity numeric;
  v_description text;
  v_invoice public.student_invoices%rowtype;
  v_action text := 'finance.invoice.' || p_action;
  v_hash text := md5(p_input::text);
begin
  if not public.is_platform_admin() then raise exception 'invoice_admin_required' using errcode = '42501'; end if;
  if p_request_id is null or jsonb_typeof(p_input) is distinct from 'object' or
      p_action is null or p_action not in ('settings', 'save', 'issue', 'void') then
    raise exception 'invoice_invalid_details' using errcode = '22023';
  end if;

  v_id := coalesce((p_input->>'id')::uuid, p_request_id);
  v_version := (p_input->>'revision')::integer;

  insert into public.audit_log (id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
  values (p_request_id, auth.uid(), 'admin', v_action, 'finance',
          case when p_action <> 'settings' then v_id::text end, jsonb_build_object('request_hash', v_hash))
  on conflict (id) do nothing;
  if not found then
    if exists (select 1 from public.audit_log
      where id = p_request_id and actor_user_id = auth.uid() and action = v_action and metadata->>'request_hash' = v_hash) then
      return v_id;
    end if;
    raise exception 'invoice_request_conflict' using errcode = '23505';
  end if;

  if p_action = 'settings' then
    v_issuer := '{}'::jsonb;
    foreach v_key in array array['company_name', 'address', 'email', 'registration', 'bank', 'account_holder', 'account_number', 'branch_code'] loop
      v_description := nullif(btrim(p_input->>v_key), '');
      if char_length(v_description) > 240 or (v_description is null and v_key <> 'registration') then
        raise exception 'invoice_invalid_issuer' using errcode = '22023';
      end if;
      v_issuer := v_issuer || jsonb_build_object(v_key, v_description);
    end loop;
    if (v_issuer->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or
       (v_issuer->>'account_number') !~ '^[0-9]{4,30}$' or (v_issuer->>'branch_code') !~ '^[0-9]{6}$' then
      raise exception 'invoice_invalid_issuer' using errcode = '22023';
    end if;
    insert into public.invoice_issuer_settings (id, details) values (true, v_issuer)
    on conflict (id) do update set details = excluded.details, updated_at = now();
    return v_id;
  end if;

  if p_action = 'void' then
    -- Lock a posted invoice through the charge first, matching Packet 01.
    select * into v_invoice from public.student_invoices where id = v_id;
    if v_invoice.state = 'issued' then
      perform public.apply_finance_action(gen_random_uuid(), 'void_charge', jsonb_build_object('id', v_invoice.payment_id));
    else
      update public.student_invoices set state = 'voided', voided_at = now(), updated_at = now(), revision = revision + 1
      where id = v_id and state = 'draft' and revision = v_version;
      if not found then raise exception 'invoice_stale' using errcode = '22023'; end if;
      delete from public.student_invoice_session_claims where invoice_id = v_id;
    end if;
    return v_id;
  end if;

  select * into v_invoice from public.student_invoices where id = v_id for update;
  if found then
    if v_invoice.state <> 'draft' or v_invoice.revision is distinct from v_version then
      raise exception 'invoice_stale' using errcode = '22023';
    end if;
    v_student := v_invoice.student_id;
  elsif p_action = 'save' and not (p_input ? 'id') then
    v_student := (p_input->>'student_id')::uuid;
  else
    raise exception 'invoice_stale' using errcode = '22023';
  end if;

  perform 1 from public.students s where s.id = v_student and s.status = 'active' for share;
  if not found or exists (select 1 from public.privacy_requests p where p.subject_student_id = v_student
       and p.request_type = 'deletion' and p.status = 'pending') then
    raise exception 'invoice_student_unavailable' using errcode = '22023';
  end if;

  if p_action = 'save' then
    v_due := (p_input->>'due_on')::date;
    v_discount := coalesce((p_input->>'discount')::numeric, 0);
    if v_due is null or v_due < date '1900-01-01' or v_due > date '9999-12-31'
       or v_discount < 0 or v_discount > 9999999999.99 or v_discount <> round(v_discount, 2)
       or jsonb_typeof(p_input->'lines') is distinct from 'array' then
      raise exception 'invoice_invalid_details' using errcode = '22023';
    end if;
    if jsonb_array_length(p_input->'lines') not between 1 and 100 then
      raise exception 'invoice_invalid_lines' using errcode = '22023';
    end if;
    if v_invoice.id is null then
      insert into public.student_invoices (id, student_id, due_on) values (v_id, v_student, v_due);
    else
      delete from public.student_invoice_session_claims where invoice_id = v_id;
      delete from public.student_invoice_lines where invoice_id = v_id;
    end if;
    perform s.id from public.sessions s
      where s.id in (select (line->>'session_id')::uuid from jsonb_array_elements(p_input->'lines') line)
      order by s.id for share;
    perform c.id from public.classes c
      where c.id in (
        select s.class_id from public.sessions s
        join jsonb_array_elements(p_input->'lines') line on s.id = (line->>'session_id')::uuid
      ) order by c.id for share;
    for v_line in select value, ordinality from jsonb_array_elements(p_input->'lines') with ordinality loop
      if v_line.value->>'session_id' is not null then
        select * into v_session from public.invoice_billable_sessions
        where id = (v_line.value->>'session_id')::uuid and student_id = v_student;
        if not found then raise exception 'invoice_session_unavailable' using errcode = '22023'; end if;
        if v_session.billing_status = 'legacy_review' then
          raise exception 'invoice_legacy_group_claim' using errcode = '22023';
        end if;
        if v_session.billing_status = 'missing_programme' then
          raise exception 'invoice_group_programme_required' using errcode = '22023';
        end if;
        if v_session.billing_status = 'missing_rate' then
          raise exception 'invoice_group_rate_required' using errcode = '22023';
        end if;
        v_rate := case when v_session.session_type = 'group' then v_session.configured_rate
                       else (v_line.value->>'unit_price')::numeric end;
        if v_rate is null or v_rate < 0 or v_rate > 9999999999.99 or v_rate <> round(v_rate, 2) then
          raise exception 'invoice_invalid_lines' using errcode = '22023';
        end if;
        insert into public.student_invoice_session_claims (session_id, student_id, invoice_id)
        values (v_session.id, v_student, v_id);
        insert into public.student_invoice_lines
          (invoice_id, position, session_id, session_date, minutes, description, quantity, unit_price,
           group_rate_applied, group_price_id, group_approved_minutes)
        values (v_id, v_line.ordinality, v_session.id, v_session.date,
          case when v_session.session_type <> 'group' then v_session.duration_minutes end,
          left(v_session.subject, 128) || case when v_session.session_type = 'group'
            then ' group session - ' else ' tutoring - ' end || v_session.date,
          case when v_session.session_type = 'group' then 1
               else round(v_session.duration_minutes / 60.0, 3) end,
          v_rate, v_session.session_type = 'group', v_session.group_price_id,
          case when v_session.session_type = 'group' then v_session.duration_minutes end);
      else
        v_rate := (v_line.value->>'unit_price')::numeric;
        if v_rate is null or v_rate < 0 or v_rate > 9999999999.99 or v_rate <> round(v_rate, 2) then
          raise exception 'invoice_invalid_lines' using errcode = '22023';
        end if;
        v_quantity := (v_line.value->>'quantity')::numeric;
        v_description := nullif(btrim(v_line.value->>'description'), '');
        if v_quantity is null or v_quantity <= 0 or v_quantity > 99999.999
           or v_quantity <> round(v_quantity, 3) or v_description is null or char_length(v_description) > 160 then
          raise exception 'invoice_invalid_lines' using errcode = '22023';
        end if;
        insert into public.student_invoice_lines (invoice_id, position, description, quantity, unit_price)
        values (v_id, v_line.ordinality, v_description, v_quantity, v_rate);
      end if;
    end loop;
    select sum(amount) into v_subtotal from public.student_invoice_lines where invoice_id = v_id;
    if v_discount > v_subtotal or v_subtotal > 9999999999.99 then
      raise exception 'invoice_invalid_discount' using errcode = '22023';
    end if;
    update public.student_invoices set subtotal = v_subtotal, discount = v_discount, due_on = v_due,
      revision = revision + 1, updated_at = now() where id = v_id;
  else
    if v_invoice.due_on < v_today or v_invoice.total <= 0 then
      raise exception 'invoice_invalid_issue' using errcode = '22023';
    end if;
    select details into v_issuer from public.invoice_issuer_settings where id;
    if not found then raise exception 'invoice_issuer_required' using errcode = '22023'; end if;
    perform s.id from public.sessions s join public.student_invoice_lines l on l.session_id = s.id
      where l.invoice_id = v_id order by s.id for share of s;
    perform c.id from public.classes c
      where c.id in (
        select s.class_id from public.sessions s
        join public.student_invoice_lines l on l.session_id = s.id where l.invoice_id = v_id
      ) order by c.id for share;
    if exists (
      select 1 from public.student_invoice_lines l
      left join public.invoice_billable_sessions s on s.id = l.session_id and s.student_id = v_student
      where l.invoice_id = v_id and l.session_date is not null and
        (s.id is null or s.date is distinct from l.session_date or s.duration_minutes is distinct from coalesce(l.group_approved_minutes, l.minutes)
         or s.reserved_by is distinct from v_id or s.billing_status <> 'ready'
         or (s.session_type = 'group' and not l.group_rate_applied))
    ) then
      raise exception 'invoice_session_unavailable' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.student_invoice_lines l
      join public.invoice_billable_sessions s on s.id = l.session_id and s.student_id = v_student
      where l.invoice_id = v_id and s.session_type = 'group' and (
        s.configured_rate is distinct from l.unit_price or s.group_price_id is distinct from l.group_price_id or l.quantity <> 1
      )
    ) then
      raise exception 'invoice_group_rate_changed' using errcode = '22023';
    end if;
    v_serial := nextval('private.student_invoice_number_seq')::text;
    v_number := 'ODO-' || extract(year from v_today)::integer || '-' || lpad(v_serial, greatest(6, length(v_serial)), '0');
    insert into public.payments (id, student_id, amount, payment_type, billed_on, due_date)
    values (v_id, v_student, v_invoice.total, v_number, v_today, v_invoice.due_on);
    update public.student_invoices set state = 'issued', payment_id = v_id, issued_on = v_today,
      issuer = v_issuer, invoice_number = v_number, revision = revision + 1, updated_at = now() where id = v_id;
  end if;

  select total into v_amount from public.student_invoices where id = v_id;
  update public.audit_log set metadata = metadata || jsonb_strip_nulls(jsonb_build_object('invoice_number', v_number, 'amount', v_amount))
  where id = p_request_id;
  return v_id;
end;
$$;

create or replace function public.get_student_invoice_document(p_kind text, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_invoice public.student_invoices%rowtype;
  v_student_name text;
  v_receipt public.payment_receipts%rowtype;
  v_state text;
  v_number text;
begin
  if not public.is_platform_admin() then raise exception 'invoice_admin_required' using errcode = '42501'; end if;
  if p_kind = 'receipt' then
    select * into v_receipt from public.payment_receipts
    where id = p_id and reversal_of is null and received_on is not null and amount > 0;
    if found then select * into v_invoice from public.student_invoices where payment_id = v_receipt.payment_id; end if;
  elsif p_kind = 'invoice' then
    select * into v_invoice from public.student_invoices where id = p_id;
  end if;

  if v_invoice.issued_on is null then raise exception 'invoice_document_unavailable' using errcode = 'P0002'; end if;
  select p.full_name into v_student_name from public.students s join public.profiles p on p.id = s.profile_id
  where s.id = v_invoice.student_id and p.email not like '%@removed.invalid'
    and not exists (
      select 1 from public.privacy_requests pr where pr.subject_student_id = s.id
        and pr.request_type = 'deletion' and pr.status = 'pending'
    );
  if v_student_name is null then raise exception 'invoice_document_unavailable' using errcode = 'P0002'; end if;

  if p_kind = 'receipt' then
    v_number := 'RCPT-' || upper(replace(v_receipt.id::text, '-', ''));
    v_state := case when exists (
      select 1 from public.payment_receipts r where r.reversal_of = v_receipt.id
    ) then 'reversed' else 'original' end;
  else
    v_number := v_invoice.invoice_number;
    v_state := case when v_invoice.state = 'voided' then 'voided' else 'original' end;
  end if;

  return jsonb_build_object(
    'kind', p_kind, 'state', v_state, 'number', v_number,
    'path', v_invoice.student_id::text || '/' || v_invoice.invoice_number || '/' || p_kind || '_' || p_id::text || '-' || v_state || '.pdf',
    'filename', v_number || case when v_state = 'original' then '' else '-' || upper(v_state) end || '.pdf',
    'issuer', v_invoice.issuer, 'student', v_student_name,
    'invoice_number', v_invoice.invoice_number,
    'date', coalesce(v_receipt.received_on, v_invoice.issued_on),
    'due_on', v_invoice.due_on, 'subtotal', v_invoice.subtotal, 'discount', v_invoice.discount,
    'total', coalesce(v_receipt.amount, v_invoice.total),
    'lines', case when p_kind = 'invoice' then (
      select jsonb_agg(jsonb_build_object('description', description, 'quantity', quantity, 'minutes', coalesce(group_approved_minutes, minutes),
        'unit_price', unit_price, 'amount', amount, 'flat_group_fee', group_price_id is not null) order by position)
      from public.student_invoice_lines where invoice_id = v_invoice.id
    ) else '[]'::jsonb end
  );
end;
$$;

commit;
