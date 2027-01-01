begin;

alter table public.tutors
  add column group_session_rate numeric(12,2)
    check (group_session_rate between 0 and 9999999999.99);
comment on column public.tutors.group_session_rate is 'Flat tutor payment in ZAR for one approved group occurrence.';

alter table public.invoice_lines
  add column group_session_flat_rate boolean not null default false;
alter table public.student_invoice_lines
  add column group_rate_applied boolean not null default false;

-- Older claims covered the whole occurrence. Preserve their scope until the
-- original claim is released through the existing void or draft workflow.
alter table public.student_invoice_session_claims
  add column student_id uuid,
  add column legacy_group_claim boolean not null default false;

update public.student_invoice_session_claims claim
set student_id = coalesce(
      (select invoice.student_id from public.student_invoices invoice where invoice.id = claim.invoice_id),
      session.student_id
    ),
    legacy_group_claim = session.session_type = 'group'
from public.sessions session
where session.id = claim.session_id;

alter table public.student_invoice_session_claims
  alter column student_id set not null,
  drop constraint student_invoice_session_claims_pkey,
  add primary key (session_id, student_id);

create or replace view public.invoice_billable_sessions with (security_invoker = true) as
select session.id, learner.student_id, session.date,
       coalesce(session.actual_duration_minutes, session.duration_minutes) as duration_minutes,
       coalesce(subject.name, 'Tutoring') as subject, claim.invoice_id as reserved_by,
       session.session_type,
       case when session.session_type = 'group' then student.default_hourly_rate end as configured_rate,
       case when session.session_type = 'group' and exists (
         select 1 from public.student_invoice_session_claims legacy
         where legacy.session_id = session.id and legacy.legacy_group_claim
       ) then 'legacy_review'
       when session.session_type = 'group' and student.default_hourly_rate is null then 'missing_rate'
       else 'ready' end as billing_status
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
join public.students student on student.id = learner.student_id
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
    for v_line in select value, ordinality from jsonb_array_elements(p_input->'lines') with ordinality loop
      if v_line.value->>'session_id' is not null then
        perform 1 from public.sessions
        where id = (v_line.value->>'session_id')::uuid for share;
        select * into v_session from public.invoice_billable_sessions
        where id = (v_line.value->>'session_id')::uuid and student_id = v_student;
        if not found then raise exception 'invoice_session_unavailable' using errcode = '22023'; end if;
        if v_session.billing_status = 'legacy_review' then
          raise exception 'invoice_legacy_group_claim' using errcode = '22023';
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
          (invoice_id, position, session_id, session_date, minutes, description, quantity, unit_price, group_rate_applied)
        values (v_id, v_line.ordinality, v_session.id, v_session.date, v_session.duration_minutes,
          left(v_session.subject, 130) || ' tutoring - ' || v_session.date,
          round(v_session.duration_minutes / 60.0, 3), v_rate, v_session.session_type = 'group');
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
    if exists (
      select 1 from public.student_invoice_lines l
      left join public.invoice_billable_sessions s on s.id = l.session_id and s.student_id = v_student
      where l.invoice_id = v_id and l.session_date is not null and
        (s.id is null or s.date is distinct from l.session_date or s.duration_minutes is distinct from l.minutes
         or s.reserved_by is distinct from v_id or s.billing_status <> 'ready'
         or (s.session_type = 'group' and not l.group_rate_applied))
    ) then
      raise exception 'invoice_session_unavailable' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.student_invoice_lines l
      join public.invoice_billable_sessions s on s.id = l.session_id and s.student_id = v_student
      where l.invoice_id = v_id and s.session_type = 'group' and s.configured_rate is distinct from l.unit_price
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

create or replace function public.generate_payroll_week(p_week_start date)
returns setof public.invoices
language plpgsql security definer set search_path = '' as $$
declare
  v_week_start date := public.payroll_week_start(p_week_start);
  v_week_end date := v_week_start + 6;
  v_period public.pay_periods;
  v_tutor record;
  v_line record;
  v_adj record;
  v_invoice public.invoices;
  v_invoice_number text;
  v_total numeric(12, 2);
  v_amount numeric(12, 2);
  v_signed numeric(12, 2);
  v_count int := 0;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform public.lock_payroll_week_mutation(v_week_start);
  v_period := public.get_or_create_pay_period(v_week_start);

  select * into v_period
  from public.pay_periods
  where id = v_period.id
  for update;

  if v_period.status = 'locked' then
    raise exception 'pay_period_locked' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.sessions s
    join public.tutors t on t.id = s.tutor_id
    left join public.tutor_student_allocations alloc on alloc.id = s.tutor_student_allocation_id
    where s.status = 'approved'
      and s.date between v_week_start and v_week_end
      and (case when s.session_type = 'group' then t.group_session_rate
                else coalesce(alloc.rate_override, t.hourly_rate) end) is null
  ) then
    raise exception 'missing_tutor_rate'
      using errcode = '23514',
            hint = 'Use get_pay_period_integrity() to identify each approved session without an effective tutor rate.';
  end if;

  delete from public.invoice_lines l
  using public.invoices i
  where l.invoice_id = i.id
    and i.period_start = v_week_start;

  delete from public.invoices
  where period_start = v_week_start;

  for v_tutor in
    select distinct t.id as tutor_id, t.hourly_rate, t.group_session_rate
    from public.tutors t
    where exists (
      select 1 from public.sessions s
      where s.tutor_id = t.id
        and s.status = 'approved'
        and s.date between v_week_start and v_week_end
    )
    or exists (
      select 1 from public.adjustments a
      where a.tutor_id = t.id
        and a.pay_period_id = v_period.id
        and a.status = 'approved'
        and a.voided_at is null
    )
  loop
    v_total := 0;
    v_invoice_number := 'INV-' || replace(v_week_start::text, '-', '') || '-' || substr(v_tutor.tutor_id::text, 1, 8);

    insert into public.invoices (tutor_id, period_start, period_end, invoice_number, total_amount, status)
    values (v_tutor.tutor_id, v_week_start, v_week_end, v_invoice_number, 0, 'issued')
    returning * into v_invoice;

    for v_line in
      select s.id as session_id,
             s.duration_minutes,
             s.date,
             s.start_time,
             s.end_time,
             s.session_type = 'group' as is_group,
             case when s.session_type = 'group' then v_tutor.group_session_rate
                  else coalesce(alloc.rate_override, v_tutor.hourly_rate) end as rate,
             pr.full_name as student_name,
             subj.name as subject_name
      from public.sessions s
      join public.tutor_student_allocations alloc on alloc.id = s.tutor_student_allocation_id
      join public.students st on st.id = s.student_id
      join public.profiles pr on pr.id = st.profile_id
      left join public.subjects subj on subj.id = alloc.subject_id
      where s.tutor_id = v_tutor.tutor_id
        and s.status = 'approved'
        and s.date between v_week_start and v_week_end
      order by s.date asc, s.start_time asc
    loop
      if v_line.rate is null then raise exception 'missing_tutor_rate' using errcode = '23514'; end if;
      v_amount := case when v_line.is_group then v_line.rate
                       else round((v_line.duration_minutes / 60.0) * v_line.rate, 2) end;
      v_total := v_total + v_amount;
      insert into public.invoice_lines
        (invoice_id, session_id, adjustment_id, line_type, description, minutes, rate, amount, group_session_flat_rate)
      values (
        v_invoice.id, v_line.session_id, null, 'session',
        case when v_line.is_group then coalesce(v_line.subject_name || ' ', '') || 'Group session'
             else coalesce(v_line.subject_name, 'Session') || ' - ' || coalesce(v_line.student_name, 'Student') end
          || ' (' || v_line.date::text || ' ' || v_line.start_time::text || '-' || v_line.end_time::text || ')',
        v_line.duration_minutes, v_line.rate, v_amount, v_line.is_group
      );
    end loop;

    for v_adj in
      select a.id, a.type, a.amount, a.reason
      from public.adjustments a
      where a.tutor_id = v_tutor.tutor_id
        and a.pay_period_id = v_period.id
        and a.status = 'approved'
        and a.voided_at is null
      order by a.created_at asc
    loop
      v_signed := case when v_adj.type = 'penalty' then -round(abs(v_adj.amount), 2) else round(abs(v_adj.amount), 2) end;
      v_total := v_total + v_signed;
      insert into public.invoice_lines
        (invoice_id, session_id, adjustment_id, line_type, description, minutes, rate, amount)
      values (
        v_invoice.id, null, v_adj.id, 'adjustment',
        'Adjustment (' || v_adj.type::text || '): ' || v_adj.reason,
        0, 0, v_signed
      );
    end loop;

    update public.invoices set total_amount = v_total where id = v_invoice.id;
    v_invoice.total_amount := v_total;
    v_count := v_count + 1;
    return next v_invoice;
  end loop;

  perform public.log_audit_event(
    'finance.payroll.generated',
    'finance',
    v_period.id::text,
    jsonb_build_object('week_start', v_week_start, 'statement_count', v_count)
  );

  return;
end;
$$;

create or replace function public.get_pay_period_integrity(p_week_start date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_week_start date := public.payroll_week_start(p_week_start);
  v_week_end date := v_week_start + 6;
  v_result jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'normalizedWeekStart', v_week_start,
    'payPeriod', coalesce(
      (select jsonb_build_object('id', id, 'status', status)
       from public.pay_periods where period_start_date = v_week_start),
      jsonb_build_object('status', 'open')
    ),
    'overlaps', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'session_id', s1.id, 'tutor_id', s1.tutor_id, 'student_id', s1.student_id,
        'date', s1.date, 'start_time', s1.start_time, 'end_time', s1.end_time,
        'overlap_id', s2.id
      )), '[]'::jsonb)
      from public.sessions s1
      join public.sessions s2
        on s1.tutor_id = s2.tutor_id
       and s1.id < s2.id
       and s1.date = s2.date
       and not (s1.end_time <= s2.start_time or s1.start_time >= s2.end_time)
      where s1.date between v_week_start and v_week_end
    ),
    'outsideAssignmentWindow', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'tutor_id', s.tutor_id, 'student_id', s.student_id,
        'date', s.date, 'start_time', s.start_time, 'end_time', s.end_time
      )), '[]'::jsonb)
      from public.sessions s
      join public.tutor_student_allocations a on a.id = s.tutor_student_allocation_id
      where s.date between v_week_start and v_week_end
        and not public.session_within_allocation_window(
          s.date, s.start_time, s.end_time,
          a.start_date, a.end_date, a.allowed_days_json, a.allowed_time_ranges_json
        )
    ),
    'missingInvoiceLines', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'tutor_id', s.tutor_id, 'date', s.date
      )), '[]'::jsonb)
      from public.sessions s
      left join public.invoice_lines l on l.session_id = s.id and l.line_type = 'session'
      where s.status = 'approved'
        and s.date between v_week_start and v_week_end
        and l.id is null
    ),
    'invoiceTotalMismatches', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id, 'invoice_number', m.invoice_number,
        'total_amount', m.total_amount, 'line_total', m.line_total
      )), '[]'::jsonb)
      from (
        select i.id, i.invoice_number, i.total_amount, coalesce(sum(l.amount), 0) as line_total
        from public.invoices i
        left join public.invoice_lines l on l.invoice_id = i.id
        where i.period_start = v_week_start
        group by i.id
        having i.total_amount <> coalesce(sum(l.amount), 0)
      ) m
    ),
    'pendingSubmissions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'tutor_id', p.tutor_id, 'tutor_name', p.tutor_name, 'pending', p.pending
      ) order by p.tutor_name asc), '[]'::jsonb)
      from (
        select s.tutor_id, pr.full_name as tutor_name, count(*) as pending
        from public.sessions s
        join public.tutors t on t.id = s.tutor_id
        join public.profiles pr on pr.id = t.profile_id
        where s.status = 'submitted'
          and s.date between v_week_start and v_week_end
        group by s.tutor_id, pr.full_name
      ) p
    ),
    'missingRates', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'session_id', s.id, 'tutor_id', s.tutor_id,
        'tutor_name', pr.full_name, 'date', s.date,
        'hourly_rate', t.hourly_rate, 'rate_override', alloc.rate_override,
        'session_type', s.session_type
      ) order by s.date asc, pr.full_name asc), '[]'::jsonb)
      from public.sessions s
      join public.tutors t on t.id = s.tutor_id
      join public.profiles pr on pr.id = t.profile_id
      left join public.tutor_student_allocations alloc on alloc.id = s.tutor_student_allocation_id
      where s.status = 'approved'
        and s.date between v_week_start and v_week_end
        and (case when s.session_type = 'group' then t.group_session_rate
                else coalesce(alloc.rate_override, t.hourly_rate) end) is null
    ),
    'duplicateSessions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'tutor_id', d.tutor_id, 'student_id', d.student_id, 'date', d.date,
        'start_time', d.start_time, 'end_time', d.end_time, 'count', d.cnt
      ) order by d.date asc), '[]'::jsonb)
      from (
        select tutor_id, student_id, date, start_time, end_time, count(*) as cnt
        from public.sessions
        where date between v_week_start and v_week_end
        group by tutor_id, student_id, date, start_time, end_time
        having count(*) > 1
      ) d
    ),
    'canClose', not exists (
      select 1 from public.sessions s
      where s.status = 'submitted'
        and s.date between v_week_start and v_week_end
    ) and not exists (
      select 1
      from public.sessions s
      join public.tutors t on t.id = s.tutor_id
      left join public.tutor_student_allocations alloc on alloc.id = s.tutor_student_allocation_id
      where s.status = 'approved'
        and s.date between v_week_start and v_week_end
        and (case when s.session_type = 'group' then t.group_session_rate
                else coalesce(alloc.rate_override, t.hourly_rate) end) is null
    )
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.get_tutor_payslip_document(p_invoice_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_invoice public.invoices%rowtype;
  v_tutor_name text;
  v_tutor_email text;
  v_period_status text;
  v_payout public.tutor_payments%rowtype;
  v_issuer jsonb;
  v_state text;
  v_paid_on date;
  v_session_earnings numeric(12, 2);
  v_adjustment_total numeric(12, 2);
  v_total_minutes int;
begin
  select * into v_invoice from public.invoices where id = p_invoice_id;
  if not found then
    raise exception 'payslip_unavailable' using errcode = 'P0002';
  end if;

  if not public.is_platform_admin() and v_invoice.tutor_id is distinct from public.current_tutor_id() then
    raise exception 'payslip_forbidden' using errcode = '42501';
  end if;

  select p.full_name, p.email
  into v_tutor_name, v_tutor_email
  from public.tutors t
  join public.profiles p on p.id = t.profile_id
  where t.id = v_invoice.tutor_id;

  select coalesce(status::text, 'open') into v_period_status
  from public.pay_periods
  where period_start_date = v_invoice.period_start;
  v_period_status := coalesce(v_period_status, 'open');

  select * into v_payout
  from public.tutor_payments
  where payroll_invoice_id = v_invoice.id and status <> 'voided'
  order by paid_at desc nulls last, id desc
  limit 1;

  if v_payout.id is not null and v_payout.status = 'paid' then
    v_state := 'paid';
    v_paid_on := (v_payout.paid_at at time zone 'Africa/Johannesburg')::date;
  elsif v_period_status = 'locked' then
    v_state := 'approved';
  else
    v_state := 'draft';
  end if;

  select details into v_issuer from public.invoice_issuer_settings where id;
  v_issuer := coalesce(
    v_issuer,
    jsonb_build_object(
      'company_name', 'Project Odysseus',
      'address', 'South Africa',
      'email', 'finance@projectodysseus.live'
    )
  );

  select
    coalesce(sum(amount) filter (where line_type = 'session'), 0)::numeric(12, 2),
    coalesce(sum(amount) filter (where line_type = 'adjustment'), 0)::numeric(12, 2),
    coalesce(sum(minutes) filter (where line_type = 'session'), 0)::int
  into v_session_earnings, v_adjustment_total, v_total_minutes
  from public.invoice_lines
  where invoice_id = v_invoice.id;

  return jsonb_build_object(
    'invoice_id', v_invoice.id,
    'number', v_invoice.invoice_number,
    'state', v_state,
    'path', v_invoice.tutor_id::text || '/' || v_invoice.invoice_number || '/payslip_' || v_invoice.id::text || '-' || v_state || coalesce('-' || v_paid_on::text, '') || '.pdf',
    'filename', 'PAYSLIP-' || v_invoice.invoice_number || case when v_state = 'paid' then '-PAID' when v_state = 'draft' then '-DRAFT' else '' end || '.pdf',
    'issuer', v_issuer,
    'tutor_name', coalesce(v_tutor_name, 'Tutor'),
    'tutor_email', coalesce(v_tutor_email, ''),
    'period_start', v_invoice.period_start,
    'period_end', v_invoice.period_end,
    'period_status', v_period_status,
    'paid_on', v_paid_on,
    'total_minutes', v_total_minutes,
    'session_earnings', v_session_earnings,
    'adjustment_total', v_adjustment_total,
    'total_amount', v_invoice.total_amount,
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object(
        'line_type', l.line_type::text,
        'description', l.description,
        'minutes', l.minutes,
        'rate', l.rate,
        'group_session_flat_rate', l.group_session_flat_rate,
        'amount', l.amount
      ) order by l.line_type, l.id)
      from public.invoice_lines l
      where l.invoice_id = v_invoice.id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace view public.tutor_work_summary with (security_invoker = true) as
select
  t.id as tutor_id,
  coalesce(alloc.active_count, 0)::int as active_allocations_count,
  coalesce(avail.slot_count, 0)::int as availability_slots_count,
  coalesce(sess.completed_count, 0)::int as completed_sessions_count,
  coalesce(sess.approved_minutes, 0)::int as approved_minutes,
  coalesce(sess.approved_earnings, 0)::numeric(12, 2) as approved_earnings,
  coalesce(payouts.pending_amount, 0)::numeric(12, 2) as pending_payouts,
  coalesce(payouts.settled_amount, 0)::numeric(12, 2) as settled_payouts
from public.tutors t
left join lateral (
  select count(*) as active_count
  from public.tutor_student_allocations a
  where a.tutor_id = t.id and a.status = 'active'
) alloc on true
left join lateral (
  select count(*) as slot_count
  from public.tutor_availability_slots s
  where s.tutor_id = t.id and s.active = true
) avail on true
left join lateral (
  select
    count(*) as completed_count,
    coalesce(sum(s.duration_minutes), 0) as approved_minutes,
    coalesce(sum(case when s.session_type = 'group' then coalesce(
      (select line.amount from public.invoice_lines line
       where line.session_id = s.id and line.line_type = 'session'
       order by line.id limit 1),
      t.group_session_rate
    ) else round((s.duration_minutes / 60.0) * coalesce(a.rate_override, t.hourly_rate, 0), 2) end), 0) as approved_earnings
  from public.sessions s
  left join public.tutor_student_allocations a on a.id = s.tutor_student_allocation_id
  where s.tutor_id = t.id and s.status = 'approved'
) sess on true
left join lateral (
  select
    coalesce(sum(tp.amount) filter (where tp.status in ('pending', 'overdue')), 0) as pending_amount,
    coalesce(sum(tp.amount) filter (where tp.status = 'paid'), 0) as settled_amount
  from public.tutor_payments tp
  where tp.tutor_id = t.id and tp.status <> 'voided'
) payouts on true
where (select public.is_platform_admin());

commit;
