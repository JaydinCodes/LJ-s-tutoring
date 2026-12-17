begin;

-- Allow tutors to read their own payout history so they can track settlements
-- and download their own payslips while students and other tutors remain blocked.
drop policy if exists tutors_select_own_payouts on public.tutor_payments;
create policy tutors_select_own_payouts on public.tutor_payments
  for select to authenticated
  using (tutor_id = public.current_tutor_id());

-- Keep payroll statement status synchronized when Packet 01 settles or voids
-- the linked tutor payout.
create or replace function private.sync_payroll_invoice_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.payroll_invoice_id is null then
    return new;
  end if;

  if new.status = 'paid' then
    update public.invoices
    set status = 'paid'
    where id = new.payroll_invoice_id and status <> 'paid';
  elsif new.status = 'voided' then
    update public.invoices
    set status = 'issued'
    where id = new.payroll_invoice_id and status = 'paid';
  end if;

  return new;
end;
$$;

revoke all on function private.sync_payroll_invoice_status() from public, anon, authenticated;

drop trigger if exists tutor_payments_sync_payroll_invoice on public.tutor_payments;
create trigger tutor_payments_sync_payroll_invoice
  after insert or update of status on public.tutor_payments
  for each row
  when (new.payroll_invoice_id is not null)
  execute function private.sync_payroll_invoice_status();

-- Admin-managed tutor availability update with audit logging.
create or replace function public.admin_replace_tutor_availability(p_tutor_id uuid, p_slots jsonb)
returns setof public.tutor_availability_slots
language plpgsql security definer set search_path = '' as $$
declare
  v_slot jsonb;
  v_day int;
  v_start time;
  v_end time;
  v_mode text;
  v_notes text;
  v_count int := 0;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_tutor_id is null or not exists (select 1 from public.tutors where id = p_tutor_id) then
    raise exception 'tutor_not_found' using errcode = 'P0002';
  end if;

  if p_slots is null or jsonb_typeof(p_slots) <> 'array' then
    raise exception 'invalid_request' using errcode = '23514';
  end if;

  if jsonb_array_length(p_slots) > 42 then
    raise exception 'invalid_request' using errcode = '23514';
  end if;

  delete from public.tutor_availability_slots where tutor_id = p_tutor_id;

  for v_slot in select * from jsonb_array_elements(p_slots) loop
    v_day := (v_slot->>'dayOfWeek')::int;
    v_start := (v_slot->>'startTime')::time;
    v_end := (v_slot->>'endTime')::time;
    v_mode := btrim(coalesce(v_slot->>'mode', 'online'));
    if v_mode = '' then
      v_mode := 'online';
    end if;
    v_notes := nullif(btrim(coalesce(v_slot->>'notes', '')), '');

    if v_day is null or v_day < 0 or v_day > 6 then
      raise exception 'invalid_request' using errcode = '23514';
    end if;
    if v_start is null or v_end is null or v_end <= v_start then
      raise exception 'invalid_request' using errcode = '23514';
    end if;
    if char_length(v_mode) < 1 or char_length(v_mode) > 40 then
      raise exception 'invalid_request' using errcode = '23514';
    end if;
    if v_notes is not null and char_length(v_notes) > 500 then
      raise exception 'invalid_request' using errcode = '23514';
    end if;

    insert into public.tutor_availability_slots
      (tutor_id, day_of_week, start_time, end_time, mode, notes)
    values
      (p_tutor_id, v_day, v_start, v_end, v_mode, v_notes);
    v_count := v_count + 1;
  end loop;

  perform public.log_audit_event(
    'tutor.availability.updated',
    'tutor',
    p_tutor_id::text,
    jsonb_build_object('slot_count', v_count)
  );

  return query
    select *
    from public.tutor_availability_slots
    where tutor_id = p_tutor_id
    order by day_of_week asc, start_time asc;
end;
$$;

revoke all on function public.admin_replace_tutor_availability(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.admin_replace_tutor_availability(uuid, jsonb) to authenticated;

-- Re-assert payroll calculation RPCs with explicit cent rounding, restricted
-- search_path, and financial audit history entries.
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
      and coalesce(alloc.rate_override, t.hourly_rate) is null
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
    select distinct t.id as tutor_id, t.hourly_rate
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
             coalesce(alloc.rate_override, v_tutor.hourly_rate) as rate,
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
      v_amount := round((v_line.duration_minutes / 60.0) * v_line.rate, 2);
      v_total := v_total + v_amount;
      insert into public.invoice_lines
        (invoice_id, session_id, adjustment_id, line_type, description, minutes, rate, amount)
      values (
        v_invoice.id, v_line.session_id, null, 'session',
        coalesce(v_line.subject_name, 'Session') || ' - ' || coalesce(v_line.student_name, 'Student')
          || ' (' || v_line.date::text || ' ' || v_line.start_time::text || '-' || v_line.end_time::text || ')',
        v_line.duration_minutes, v_line.rate, v_amount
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

create or replace function public.lock_pay_period(p_week_start date)
returns public.pay_periods
language plpgsql security definer set search_path = '' as $$
declare
  v_week_start date := public.payroll_week_start(p_week_start);
  v_period public.pay_periods;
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
    select 1 from public.sessions
    where status = 'submitted'
      and date between v_week_start and v_week_start + 6
  ) then
    raise exception 'pending_sessions' using errcode = '42501';
  end if;

  perform public.generate_payroll_week(v_week_start);

  update public.pay_periods
  set status = 'locked', locked_at = now(), locked_by = public.current_profile_id()
  where id = v_period.id
  returning * into v_period;

  perform public.log_audit_event(
    'finance.payroll.locked',
    'finance',
    v_period.id::text,
    jsonb_build_object('week_start', v_week_start, 'week_end', v_period.period_end_date)
  );

  return v_period;
end;
$$;

create or replace function public.create_adjustment(
  p_tutor_id uuid,
  p_type public.adjustment_type,
  p_amount numeric,
  p_reason text,
  p_related_session_id uuid,
  p_week_start date
)
returns public.adjustments
language plpgsql security definer set search_path = '' as $$
declare
  v_week_start date := public.payroll_week_start(p_week_start);
  v_period public.pay_periods;
  v_adj public.adjustments;
  v_profile uuid := public.current_profile_id();
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not exists (select 1 from public.tutors where id = p_tutor_id) then
    raise exception 'tutor_not_found' using errcode = 'P0002';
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

  if p_related_session_id is not null then
    if not exists (
      select 1 from public.sessions
      where id = p_related_session_id
        and tutor_id = p_tutor_id
        and date between v_week_start and v_week_start + 6
    ) then
      raise exception 'related_session_invalid' using errcode = '23514';
    end if;
  end if;

  insert into public.adjustments
    (tutor_id, pay_period_id, type, amount, reason, status, created_by, approved_by, approved_at, related_session_id)
  values
    (p_tutor_id, v_period.id, p_type, round(p_amount, 2), btrim(p_reason), 'approved', v_profile, v_profile, now(), p_related_session_id)
  returning * into v_adj;

  perform public.log_audit_event(
    'finance.payroll.adjustment_created',
    'finance',
    v_adj.id::text,
    jsonb_build_object('tutor_id', p_tutor_id, 'type', p_type::text, 'amount', v_adj.amount, 'week_start', v_week_start)
  );

  return v_adj;
end;
$$;

create or replace function public.void_adjustment(p_adjustment_id uuid, p_reason text)
returns public.adjustments
language plpgsql security definer set search_path = '' as $$
declare
  v_adj public.adjustments;
  v_period public.pay_periods;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_adj from public.adjustments where id = p_adjustment_id;
  if not found then
    raise exception 'adjustment_not_found' using errcode = 'P0002';
  end if;

  select * into v_period from public.pay_periods where id = v_adj.pay_period_id;
  if not found then
    raise exception 'pay_period_not_found' using errcode = 'P0002';
  end if;

  perform public.lock_payroll_week_mutation(v_period.period_start_date);
  select * into v_period from public.pay_periods where id = v_period.id for update;

  if v_period.status = 'locked' then
    raise exception 'pay_period_locked' using errcode = '42501';
  end if;

  if v_adj.voided_at is not null then
    raise exception 'adjustment_already_voided' using errcode = '42501';
  end if;

  update public.adjustments
  set voided_at = now(),
      voided_by = public.current_profile_id(),
      void_reason = coalesce(nullif(btrim(p_reason), ''), 'deleted_by_admin')
  where id = p_adjustment_id
  returning * into v_adj;

  perform public.log_audit_event(
    'finance.payroll.adjustment_voided',
    'finance',
    v_adj.id::text,
    jsonb_build_object('tutor_id', v_adj.tutor_id, 'reason', v_adj.void_reason)
  );

  return v_adj;
end;
$$;

-- Enriched payroll statement projection for admins and tutors (own rows via RLS).
create view public.tutor_payroll_statements with (security_invoker = true) as
select
  i.id,
  i.tutor_id,
  p.full_name as tutor_name,
  p.email as tutor_email,
  i.invoice_number,
  i.period_start,
  i.period_end,
  coalesce(period.status::text, 'open') as period_status,
  i.status::text as invoice_status,
  coalesce(lines.session_count, 0)::int as session_count,
  coalesce(lines.total_minutes, 0)::int as total_minutes,
  coalesce(lines.session_earnings, 0)::numeric(12, 2) as session_earnings,
  coalesce(lines.bonus_total, 0)::numeric(12, 2) as bonus_total,
  coalesce(lines.deduction_total, 0)::numeric(12, 2) as deduction_total,
  coalesce(lines.correction_total, 0)::numeric(12, 2) as correction_total,
  coalesce(lines.adjustment_total, 0)::numeric(12, 2) as adjustment_total,
  i.total_amount,
  pay.id as payout_id,
  pay.status::text as payout_status,
  pay.paid_at,
  (coalesce(period.status::text, 'open') = 'locked' and i.total_amount > 0 and i.status in ('issued', 'paid') and pay.id is null) as payable,
  i.created_at
from public.invoices i
join public.tutors t on t.id = i.tutor_id
join public.profiles p on p.id = t.profile_id
left join public.pay_periods period on period.period_start_date = i.period_start
left join public.tutor_payments pay on pay.payroll_invoice_id = i.id and pay.status <> 'voided'
left join lateral (
  select
    count(*) filter (where l.line_type = 'session') as session_count,
    coalesce(sum(l.minutes) filter (where l.line_type = 'session'), 0) as total_minutes,
    coalesce(sum(l.amount) filter (where l.line_type = 'session'), 0) as session_earnings,
    coalesce(sum(l.amount) filter (where l.line_type = 'adjustment' and a.type = 'bonus'), 0) as bonus_total,
    coalesce(sum(l.amount) filter (where l.line_type = 'adjustment' and a.type = 'penalty'), 0) as deduction_total,
    coalesce(sum(l.amount) filter (where l.line_type = 'adjustment' and a.type = 'correction'), 0) as correction_total,
    coalesce(sum(l.amount) filter (where l.line_type = 'adjustment'), 0) as adjustment_total
  from public.invoice_lines l
  left join public.adjustments a on a.id = l.adjustment_id
  where l.invoice_id = i.id
) lines on true
where (select public.is_platform_admin()) or i.tutor_id = public.current_tutor_id();

-- Admin summary projection per tutor for simplified tutor management.
create view public.tutor_work_summary with (security_invoker = true) as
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
    coalesce(sum(round((s.duration_minutes / 60.0) * coalesce(a.rate_override, t.hourly_rate, 0), 2)), 0) as approved_earnings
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

revoke all on public.tutor_payroll_statements, public.tutor_work_summary from public, anon, authenticated;
grant select on public.tutor_payroll_statements, public.tutor_work_summary to authenticated;

-- Private storage bucket for generated tutor payslip PDFs (served strictly via Edge Function).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tutor-payslip-documents', 'tutor-payslip-documents', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

-- Payslip PDF document envelope (accessible by platform admins or the owning tutor).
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
        'amount', l.amount
      ) order by l.line_type, l.id)
      from public.invoice_lines l
      where l.invoice_id = v_invoice.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_tutor_payslip_document(uuid) from public, anon, authenticated;
grant execute on function public.get_tutor_payslip_document(uuid) to authenticated;

commit;
