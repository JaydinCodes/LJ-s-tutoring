begin;

-- Keep the existing student charge and tutor payout records. New cash receipts
-- are separate because one charge can be settled by several transactions.
alter table public.payments
  add column billed_on date,
  add column recorded_on date not null default ((now() at time zone 'Africa/Johannesburg')::date),
  add column voided_on date;
alter table public.tutor_payments
  add column recorded_on date,
  add column payroll_invoice_id uuid references public.invoices(id),
  add column voided_on date;

create unique index tutor_payments_live_payroll_invoice_idx
  on public.tutor_payments(payroll_invoice_id)
  where payroll_invoice_id is not null and status <> 'voided';

create table public.payment_receipts (
  id uuid primary key,
  payment_id uuid not null references public.payments(id) on delete cascade,
  amount numeric(12,2) not null,
  received_on date,
  reversal_of uuid unique references public.payment_receipts(id),
  legacy boolean not null default false,
  created_at timestamptz not null default now(),
  check ((reversal_of is null and amount >= 0) or (reversal_of is not null and amount < 0)),
  check (legacy or (received_on is not null and amount <> 0))
);

create index payment_receipts_charge_date_idx on public.payment_receipts(payment_id, received_on);
create index payment_receipts_date_idx on public.payment_receipts(received_on);

insert into public.payment_receipts (id, payment_id, amount, received_on, legacy)
select id, id, amount, (paid_at at time zone 'Africa/Johannesburg')::date, true
from public.payments where status = 'paid';

create table public.finance_expenses (
  id uuid primary key,
  category text not null check (char_length(category) between 1 and 100),
  amount numeric(12,2) not null check (amount > 0),
  spent_on date not null,
  notes text,
  voided_on date check (voided_on >= spent_on),
  created_at timestamptz not null default now()
);

create index finance_expenses_date_idx on public.finance_expenses(spent_on);

-- RPCs own the write path. Existing owner-executed privacy and retention
-- routines retain access, including cascading retention for receipts.
drop policy if exists admin_finance_access on public.payments;
drop policy if exists admin_tutor_payment_access on public.tutor_payments;
create policy finance_charges_admin_read on public.payments
  for select to authenticated using ((select public.is_platform_admin()));
create policy finance_payouts_admin_read on public.tutor_payments
  for select to authenticated using ((select public.is_platform_admin()));

alter table public.payment_receipts enable row level security;
alter table public.finance_expenses enable row level security;
create policy finance_receipts_admin_read on public.payment_receipts
  for select to authenticated using ((select public.is_platform_admin()));
create policy finance_expenses_admin_read on public.finance_expenses
  for select to authenticated using ((select public.is_platform_admin()));

revoke insert, update, delete, truncate, references, trigger on public.payments, public.tutor_payments
  from public, anon, authenticated;
revoke all on public.payment_receipts, public.finance_expenses from public, anon, authenticated;
grant select on public.payment_receipts, public.finance_expenses to authenticated;

create view public.finance_contacts with (security_invoker = true) as
select s.id, 'student'::text as kind, p.full_name as label
from public.students s join public.profiles p on p.id = s.profile_id
where s.status = 'active' and (select public.is_platform_admin())
union all
select t.id, 'tutor', p.full_name
from public.tutors t join public.profiles p on p.id = t.profile_id
where t.status = 'active' and (select public.is_platform_admin());

create view public.finance_payroll_items with (security_invoker = true) as
select i.id, i.tutor_id, p.full_name as tutor_name, i.invoice_number,
  i.period_start, i.period_end, i.total_amount, pay.id as payout_id, pay.status as payout_status,
  period.status = 'locked' and i.total_amount > 0 and i.status = 'issued' as payable
from public.invoices i
join public.pay_periods period on period.period_start_date = i.period_start
join public.tutors t on t.id = i.tutor_id
join public.profiles p on p.id = t.profile_id
left join public.tutor_payments pay on pay.payroll_invoice_id = i.id and pay.status <> 'voided'
where (select public.is_platform_admin());

create view public.finance_charges with (security_invoker = true) as
select charge.id, charge.student_id, p.full_name as student_name, charge.payment_type,
  charge.amount, charge.billed_on, charge.due_date, charge.notes,
  receipts.total as received,
  case when charge.status = 'voided' then 0 else charge.amount - receipts.total end as balance,
  case
    when charge.status = 'voided' then 'voided'
    when charge.status = 'paid' then 'paid'
    when charge.due_date < (now() at time zone 'Africa/Johannesburg')::date
      or (charge.due_date is null and charge.status = 'overdue') then 'overdue'
    when receipts.total > 0 then 'partial'
    else 'pending'
  end as status
from public.payments charge
join public.students s on s.id = charge.student_id
join public.profiles p on p.id = s.profile_id
cross join lateral (
  select coalesce(sum(r.amount), 0) as total from public.payment_receipts r where r.payment_id = charge.id
) receipts;

create view public.finance_entries with (security_invoker = true) as
select entries.*, concat_ws(' ', label, detail, id, related_id) as search_text
from (
select c.id, 'billing'::text as kind, c.student_id as account_id, c.student_name as label,
  c.payment_type as detail, coalesce(c.due_date,c.billed_on) as entry_date,
  c.amount, c.received, c.balance, c.status, c.notes, null::uuid as related_id
from public.finance_charges c
union all
select r.id, 'receipts', c.student_id, c.student_name, c.payment_type, r.received_on,
  r.amount, null, null,
  case when r.reversal_of is not null then 'reversal'
       when exists (select 1 from public.payment_receipts correction where correction.reversal_of = r.id) then 'reversed'
       when r.legacy then 'legacy' else 'received' end, null, r.payment_id
from public.payment_receipts r join public.finance_charges c on c.id = r.payment_id
union all
select pay.id, 'payouts', pay.tutor_id, p.full_name,
  coalesce(i.invoice_number, pay.payment_period),
  coalesce((pay.paid_at at time zone 'Africa/Johannesburg')::date, pay.recorded_on),
  pay.amount, null, null, pay.status::text, pay.notes, pay.payroll_invoice_id
from public.tutor_payments pay
join public.tutors t on t.id = pay.tutor_id
join public.profiles p on p.id = t.profile_id
left join public.invoices i on i.id = pay.payroll_invoice_id
union all
select e.id, 'expenses', null, e.category, null, e.spent_on, e.amount, null, null,
  case when e.voided_on is null then 'recorded' else 'voided' end, e.notes, null
from public.finance_expenses e
) entries;

revoke all on public.finance_contacts, public.finance_payroll_items, public.finance_charges, public.finance_entries from public, anon, authenticated;
grant select on public.finance_contacts, public.finance_payroll_items, public.finance_charges, public.finance_entries to authenticated;

create function public.finance_monthly_report(p_from date, p_to date)
returns table (
  month date, revenue numeric, payroll numeric, operating_expenses numeric,
  expenses numeric, profit numeric, outstanding numeric, overdue numeric, overdue_count bigint,
  undated_receipts bigint, undated_payouts bigint
)
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  if not public.is_platform_admin() then
    raise exception 'finance_admin_required' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_from > p_to or p_from < date '1900-01-01'
      or p_to > (p_from + interval '24 months')::date or p_to > v_today then
    raise exception 'finance_invalid_range' using errcode = '22023';
  end if;

  return query
  with calendar as (
    select m::date as month_start, greatest(m::date, p_from) as starts,
      least((m + interval '1 month - 1 day')::date, p_to) as ends
    from generate_series(date_trunc('month', p_from::timestamp), date_trunc('month', p_to::timestamp), interval '1 month') m
  ), cash as (
    select r.received_on as entry_date, 'revenue' as kind, r.amount from public.payment_receipts r
    union all
    select (t.paid_at at time zone 'Africa/Johannesburg')::date, 'payroll', t.amount
    from public.tutor_payments t where t.paid_at is not null and (t.status = 'paid' or t.voided_on is not null)
    union all
    select t.voided_on, 'payroll', -t.amount
    from public.tutor_payments t where t.voided_on is not null and t.paid_at is not null
    union all
    select e.spent_on, 'expense', e.amount from public.finance_expenses e
    union all
    select e.voided_on, 'expense', -e.amount from public.finance_expenses e where e.voided_on is not null
  ), undated as (
    select (select count(*) from public.payment_receipts where received_on is null) as receipts,
      (select count(*) from public.tutor_payments where status = 'paid' and paid_at is null) as payouts
  )
  select c.month_start, flows.income, flows.pay, flows.cost, flows.pay + flows.cost,
    flows.income - flows.pay - flows.cost, debt.outstanding, debt.overdue, debt.overdue_count,
    undated.receipts, undated.payouts
  from calendar c cross join undated
  cross join lateral (
    select coalesce(sum(amount) filter (where kind = 'revenue'), 0) as income,
      coalesce(sum(amount) filter (where kind = 'payroll'), 0) as pay,
      coalesce(sum(amount) filter (where kind = 'expense'), 0) as cost
    from cash where entry_date between c.starts and c.ends
  ) flows
  cross join lateral (
    select coalesce(sum(b.balance), 0) as outstanding,
      coalesce(sum(b.balance) filter (where b.late), 0) as overdue,
      count(*) filter (where b.late and b.balance > 0) as overdue_count
    from (
      select charge.amount - coalesce(r.total, 0) as balance,
        (charge.due_date < c.ends or (charge.due_date is null and charge.status = 'overdue')) as late
      from public.payments charge
      left join lateral (
        select sum(receipt.amount) filter (where receipt.received_on <= c.ends or receipt.received_on is null) as total,
          min(receipt.received_on) filter (where receipt.amount > 0) as first_receipt
        from public.payment_receipts receipt where receipt.payment_id = charge.id
      ) r on true
      where (charge.status <> 'voided' or charge.voided_on > c.ends)
        and coalesce(charge.billed_on, least(charge.due_date, r.first_receipt), charge.recorded_on) <= c.ends
    ) b
  ) debt order by c.month_start;
end;
$$;

-- Each request ID is claimed in the existing audit log in the same
-- transaction as the write. Retries return without reapplying an action.
create function public.apply_finance_action(p_request_id uuid, p_action text, p_input jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v_id uuid;
  v_account uuid;
  v_amount numeric;
  v_date date;
  v_due date;
  v_label text;
  v_notes text;
  v_balance numeric;
  v_settled_at timestamptz;
  v_charge public.payments%rowtype;
  v_receipt public.payment_receipts%rowtype;
  v_payout public.tutor_payments%rowtype;
  v_expense public.finance_expenses%rowtype;
  v_payroll public.invoices%rowtype;
  v_audit_id uuid;
begin
  if not public.is_platform_admin() then
    raise exception 'finance_admin_required' using errcode = '42501';
  end if;
  if p_request_id is null or p_action is null or jsonb_typeof(p_input) is distinct from 'object'
      or p_action not in ('create_charge', 'record_receipt', 'reverse_receipt', 'void_charge',
                          'create_payout', 'settle_payout', 'void_payout', 'create_expense', 'void_expense') then
    raise exception 'finance_invalid_action' using errcode = '22023';
  end if;
  v_id := (p_input->>'id')::uuid;
  v_account := (p_input->>'account_id')::uuid;
  v_amount := (p_input->>'amount')::numeric;
  v_date := (p_input->>'date')::date;
  v_due := (p_input->>'due_date')::date;
  v_label := nullif(btrim(p_input->>'label'), '');
  v_notes := nullif(btrim(p_input->>'notes'), '');
  if (p_action in ('create_charge', 'record_receipt', 'create_expense') or
      (p_action = 'create_payout' and v_id is null)) and
      (v_amount is null or v_amount <= 0 or v_amount > 9999999999.99 or v_amount <> round(v_amount, 2)) then
    raise exception 'finance_invalid_amount' using errcode = '22023';
  end if;
  if (v_date is not null and (v_date < date '1900-01-01' or v_date > v_today))
      or (v_due is not null and (v_due < date '1900-01-01' or v_due > date '9999-12-31'))
      or char_length(v_label) > 100 or char_length(v_notes) > 500 then
    raise exception 'finance_invalid_details' using errcode = '22023';
  end if;

  insert into public.audit_log (id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
  values (p_request_id, auth.uid(), 'admin', 'finance.' || p_action, 'finance',
    coalesce(v_id, p_request_id)::text, jsonb_build_object('request_hash', md5(p_input::text)))
  on conflict (id) do nothing returning id into v_audit_id;
  if v_audit_id is null then
    if exists (
      select 1 from public.audit_log a where a.id = p_request_id and a.actor_user_id = auth.uid()
        and a.action = 'finance.' || p_action and a.entity_type = 'finance'
        and a.entity_id = coalesce(v_id, p_request_id)::text and a.metadata->>'request_hash' = md5(p_input::text)
    ) then
      return;
    end if;
    raise exception 'finance_request_conflict' using errcode = '23505';
  end if;

  case p_action
  when 'create_charge' then
    if v_date is null or v_label is null or v_due < v_date or not exists (
      select 1 from public.students s where s.id = v_account and s.status = 'active'
    ) then
      raise exception 'finance_invalid_charge' using errcode = '22023';
    end if;
    insert into public.payments (id, student_id, amount, payment_type, billed_on, due_date, notes)
    values (p_request_id, v_account, v_amount, v_label, v_date, v_due, v_notes);
  when 'record_receipt', 'reverse_receipt', 'void_charge' then
    if p_action = 'reverse_receipt' then
      select * into v_receipt from public.payment_receipts where id = v_id;
      if not found or v_receipt.amount <= 0 or v_receipt.received_on is null then
        raise exception 'finance_invalid_reversal' using errcode = '22023';
      end if;
      v_id := v_receipt.payment_id;
    end if;
    -- Serialize receipts, reversals and voids on the charge row.
    select * into v_charge from public.payments where id = v_id for update;
    if not found or v_charge.status = 'voided' then
      raise exception 'finance_charge_unavailable' using errcode = '22023';
    end if;
    select v_charge.amount - coalesce(sum(amount), 0) into v_balance
    from public.payment_receipts where payment_id = v_id;
    if p_action = 'void_charge' then
      if v_balance <> v_charge.amount or v_charge.status = 'paid' then
        raise exception 'finance_charge_has_receipts' using errcode = '22023';
      end if;
      update public.payments set status = 'voided', voided_on = v_today, paid_at = null where id = v_id;
    else
      if v_date is null or v_date < v_charge.billed_on or
          (p_action = 'reverse_receipt' and v_date < v_receipt.received_on) then
        raise exception 'finance_invalid_receipt_date' using errcode = '22023';
      end if;
      if p_action = 'record_receipt' and (v_charge.status = 'paid' or v_amount > v_balance) then
        raise exception 'finance_amount_exceeds_balance' using errcode = '22023';
      end if;
      if p_action = 'record_receipt' and exists (
        select 1 from (
          select coalesce(received_on, '-infinity'::date) as day,
            sum(sum(amount)) over (order by coalesce(received_on, '-infinity'::date)) as running_total
          from public.payment_receipts where payment_id = v_id
          group by coalesce(received_on, '-infinity'::date)
        ) history where day >= v_date and running_total + v_amount > v_charge.amount
      ) then
        raise exception 'finance_amount_exceeds_balance' using errcode = '22023';
      end if;
      if p_action = 'record_receipt' and v_amount + (
        select coalesce(sum(amount), 0) from public.payment_receipts
        where payment_id = v_id and (received_on is null or received_on <= v_date)
      ) > v_charge.amount then
        raise exception 'finance_amount_exceeds_balance' using errcode = '22023';
      end if;
      if p_action = 'reverse_receipt' then v_amount := -v_receipt.amount; end if;
      insert into public.payment_receipts (id, payment_id, amount, received_on, reversal_of)
      values (p_request_id, v_id, v_amount, v_date, v_receipt.id);
      if v_amount = v_balance then
        select max(r.received_on)::timestamp at time zone 'Africa/Johannesburg' into v_settled_at
        from public.payment_receipts r
        where r.payment_id = v_id and not exists (
          select 1 from public.payment_receipts reversal where reversal.reversal_of = r.id
        );
      end if;
      update public.payments
      set status = case when v_amount = v_balance then 'paid'::public.payment_status else 'pending' end,
        paid_at = v_settled_at
      where id = v_id;
    end if;
  when 'create_payout' then
    if v_id is not null then
      select i.* into v_payroll from public.invoices i
      join public.pay_periods p on p.period_start_date = i.period_start
      where i.id = v_id and p.status = 'locked' and i.status = 'issued' and i.total_amount > 0;
      if not found then raise exception 'finance_payroll_unavailable' using errcode = '22023'; end if;
      v_account := v_payroll.tutor_id;
      v_amount := v_payroll.total_amount;
      v_label := v_payroll.period_start::text;
    elsif v_label is null or v_label !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or not exists (
      select 1 from public.tutors t where t.id = v_account and t.status = 'active'
    ) then
      raise exception 'finance_invalid_payout' using errcode = '22023';
    end if;
    insert into public.tutor_payments (id, tutor_id, amount, payment_period, recorded_on, payroll_invoice_id, notes)
    values (p_request_id, v_account, v_amount, v_label, v_today, v_payroll.id, v_notes);
  when 'settle_payout', 'void_payout' then
    select * into v_payout from public.tutor_payments where id = v_id for update;
    if not found or v_payout.status = 'voided' or (p_action = 'settle_payout' and v_payout.status = 'paid') then
      raise exception 'finance_payout_unavailable' using errcode = '22023';
    end if;
    if p_action = 'settle_payout' then
      if v_date is null or v_payout.amount <= 0 then
        raise exception 'finance_invalid_payout' using errcode = '22023';
      end if;
      update public.tutor_payments set status = 'paid', paid_at = v_date::timestamp at time zone 'Africa/Johannesburg'
      where id = v_id;
    else
      if v_payout.status = 'paid' and v_payout.paid_at is null then
        raise exception 'finance_payout_date_unknown' using errcode = '22023';
      end if;
      update public.tutor_payments set status = 'voided', voided_on = v_today,
        paid_at = case when v_payout.status = 'paid' then v_payout.paid_at end where id = v_id;
    end if;
    v_amount := v_payout.amount;
  when 'create_expense' then
    if v_date is null or v_label is null then
      raise exception 'finance_invalid_expense' using errcode = '22023';
    end if;
    insert into public.finance_expenses (id, category, amount, spent_on, notes)
    values (p_request_id, v_label, v_amount, v_date, v_notes);
  when 'void_expense' then
    update public.finance_expenses set voided_on = v_today where id = v_id and voided_on is null
    returning * into v_expense;
    if not found then raise exception 'finance_expense_unavailable' using errcode = '22023'; end if;
    v_amount := v_expense.amount;
  end case;

  update public.audit_log set metadata = metadata || jsonb_strip_nulls(
    jsonb_build_object('amount', coalesce(v_amount, v_charge.amount), 'date', coalesce(v_date, v_today))
  ) where id = v_audit_id;
end;
$$;

revoke all on function public.apply_finance_action(uuid, text, jsonb), public.finance_monthly_report(date, date) from public, anon, authenticated;
grant execute on function public.apply_finance_action(uuid, text, jsonb), public.finance_monthly_report(date, date) to authenticated;

-- Only the transaction RPC can produce finance audit entries. Retain the
-- existing generic audit behavior for the other admin and tutor operations.
create or replace function public.record_audit_event(
  p_action text, p_entity_type text, p_entity_id text, p_metadata jsonb default '{}'::jsonb
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_role public.user_role := public.current_profile_role();
begin
  if v_role is null then
    raise exception 'audit_actor_required' using errcode = '42501';
  end if;
  if lower(btrim(p_action)) like 'finance.%' or lower(btrim(p_entity_type)) = 'finance' then
    raise exception 'audit_action_not_allowed' using errcode = '42501';
  end if;
  if v_role = 'admin' or (
    v_role = 'tutor' and public.current_approved_active_tutor_id() is not null
    and p_action in ('assignment.created', 'assignment.updated', 'assignment.attachment_replaced')
    and exists (select 1 from public.assignments a where a.id::text = p_entity_id and a.created_by = public.current_profile_id())
  ) then
    return public.log_audit_event(p_action, p_entity_type, p_entity_id, p_metadata);
  end if;
  raise exception 'audit_action_not_allowed' using errcode = '42501';
end;
$$;

create or replace function public.export_student_data(p_student_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  return private.export_student_data_before_learning(p_student_id)
    || jsonb_build_object(
      'learning_records', private.export_student_learning_data(p_student_id),
      'payment_receipts', (
        select coalesce(jsonb_agg(to_jsonb(r) order by r.received_on, r.id), '[]'::jsonb)
        from public.payment_receipts r join public.payments p on p.id = r.payment_id
        where p.student_id = p_student_id
      )
    );
end;
$$;

commit;
