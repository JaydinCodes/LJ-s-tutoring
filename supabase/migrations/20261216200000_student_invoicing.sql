begin;

create table public.invoice_issuer_settings (
  id boolean primary key default true check (id),
  details jsonb not null check (jsonb_typeof(details) = 'object'),
  updated_at timestamptz not null default now()
);

create sequence private.student_invoice_number_seq;

create table public.student_invoices (
  id uuid primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  payment_id uuid unique references public.payments(id) on delete cascade,
  invoice_number text unique,
  state text not null default 'draft' check (state in ('draft', 'issued', 'voided')),
  issued_on date,
  due_on date not null,
  issuer jsonb,
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0 and discount <= subtotal),
  total numeric(12,2) generated always as (subtotal - discount) stored,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  voided_at timestamptz,
  check (state <> 'issued' or (payment_id is not null and total > 0)),
  check ((payment_id is null and invoice_number is null and issued_on is null and issuer is null) or
         (payment_id is not null and invoice_number is not null and issued_on is not null and issuer is not null)),
  check ((state = 'voided') = (voided_at is not null))
);

create index student_invoices_student_idx on public.student_invoices(student_id);
create index student_invoices_updated_idx on public.student_invoices(updated_at desc, id);

create table public.student_invoice_lines (
  invoice_id uuid not null references public.student_invoices(id) on delete cascade,
  position integer not null check (position > 0),
  session_id uuid references public.sessions(id) on delete set null,
  session_date date,
  minutes integer check (minutes > 0),
  description text not null check (char_length(description) between 1 and 160),
  quantity numeric(8,3) not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  amount numeric(12,2) generated always as (
    round(unit_price * coalesce(minutes / 60.0, quantity), 2)
  ) stored,
  primary key (invoice_id, position)
);

-- A settled charge may age out of the finance ledger while the tutoring
-- session survives. Keep its claim until the session disappears or the bill
-- is voided, so retained sessions cannot accidentally be billed again.
create table public.student_invoice_session_claims (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  invoice_id uuid not null
);
create index student_invoice_claims_invoice_idx on public.student_invoice_session_claims(invoice_id);

alter table public.invoice_issuer_settings enable row level security;
alter table public.student_invoices enable row level security;
alter table public.student_invoice_lines enable row level security;
alter table public.student_invoice_session_claims enable row level security;

create policy invoice_issuer_admin_read on public.invoice_issuer_settings for select to authenticated using ((select public.is_platform_admin()));
create policy student_invoices_admin_read on public.student_invoices for select to authenticated using ((select public.is_platform_admin()));
create policy student_invoice_lines_admin_read on public.student_invoice_lines for select to authenticated using ((select public.is_platform_admin()));
create policy student_invoice_claims_admin_read on public.student_invoice_session_claims for select to authenticated using ((select public.is_platform_admin()));

revoke all on public.invoice_issuer_settings, public.student_invoices, public.student_invoice_lines, public.student_invoice_session_claims from public, anon, authenticated;
grant select on public.invoice_issuer_settings, public.student_invoices, public.student_invoice_lines, public.student_invoice_session_claims to authenticated;

create view public.invoice_billable_sessions with (security_invoker = true) as
select s.id, s.student_id, s.date, s.duration_minutes,
       coalesce(subject.name, 'Tutoring') as subject, l.invoice_id as reserved_by
from public.sessions s
join public.tutor_student_allocations a on a.id = s.tutor_student_allocation_id
left join public.subjects subject on subject.id = a.subject_id
left join public.student_invoice_session_claims l on l.session_id = s.id
where (select public.is_platform_admin()) and s.status = 'approved'
  and s.date + s.end_time <= now() at time zone 'Africa/Johannesburg'
  and coalesce(s.attendance_status, 'present') in ('present', 'late');

create view public.student_invoice_register with (security_invoker = true) as
select i.id, i.student_id, p.full_name as student_name, i.payment_id, i.invoice_number,
  i.issued_on, i.due_on, i.subtotal, i.discount, i.total, i.revision, i.updated_at,
  coalesce(c.received, 0) as received, coalesce(c.balance, 0) as balance,
  case when i.state <> 'issued' then i.state
       when c.status = 'paid' then 'paid'
       when c.status = 'overdue' then 'overdue'
       when c.received > 0 then 'partially_paid'
       else 'issued' end as status
from public.student_invoices i
join public.students s on s.id = i.student_id
join public.profiles p on p.id = s.profile_id
left join public.finance_charges c on c.id = i.payment_id;

create view public.student_invoice_receipts with (security_invoker = true) as
select r.id, i.id as invoice_id, r.received_on, r.amount, r.reversal_of,
       exists (select 1 from public.payment_receipts reversal where reversal.reversal_of = r.id) as reversed
from public.payment_receipts r join public.student_invoices i on i.payment_id = r.payment_id;

revoke all on public.invoice_billable_sessions, public.student_invoice_register, public.student_invoice_receipts from public, anon, authenticated;
grant select on public.invoice_billable_sessions, public.student_invoice_register, public.student_invoice_receipts to authenticated;

create function private.void_linked_student_invoice()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  update public.student_invoices
  set state = 'voided', voided_at = now(), updated_at = now(), revision = revision + 1
  where payment_id = new.id and state = 'issued' returning id into v_id;
  if found then
    delete from public.student_invoice_session_claims where invoice_id = v_id;
    perform public.log_audit_event('finance.invoice.voided', 'finance', v_id::text);
  end if;
  return new;
end;
$$;

revoke all on function private.void_linked_student_invoice() from public, anon, authenticated;
create trigger payments_void_student_invoice after update of status on public.payments
for each row when (new.status = 'voided' and old.status is distinct from new.status)
execute function private.void_linked_student_invoice();

create function public.apply_student_invoice_action(p_request_id uuid, p_action text, p_input jsonb)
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
      v_rate := (v_line.value->>'unit_price')::numeric;
      if v_rate is null or v_rate < 0 or v_rate > 9999999999.99 or v_rate <> round(v_rate, 2) then
        raise exception 'invoice_invalid_lines' using errcode = '22023';
      end if;
      if v_line.value->>'session_id' is not null then
        select s.id, s.date, s.duration_minutes, coalesce(sub.name, 'Tutoring') as subject
        into v_session
        from public.sessions s join public.tutor_student_allocations a on a.id = s.tutor_student_allocation_id
        left join public.subjects sub on sub.id = a.subject_id
        where s.id = (v_line.value->>'session_id')::uuid and s.student_id = v_student
          and s.status = 'approved' and s.date + s.end_time <= now() at time zone 'Africa/Johannesburg'
          and coalesce(s.attendance_status, 'present') in ('present', 'late');
        if not found then raise exception 'invoice_session_unavailable' using errcode = '22023'; end if;
        insert into public.student_invoice_session_claims (session_id, invoice_id) values (v_session.id, v_id);
        insert into public.student_invoice_lines
          (invoice_id, position, session_id, session_date, minutes, description, quantity, unit_price)
        values (v_id, v_line.ordinality, v_session.id, v_session.date, v_session.duration_minutes,
          left(v_session.subject, 130) || ' tutoring - ' || v_session.date, round(v_session.duration_minutes / 60.0, 3), v_rate);
      else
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
      select 1 from public.student_invoice_lines l left join public.sessions s on s.id = l.session_id
      where l.invoice_id = v_id and l.session_date is not null and
        (s.id is null or s.status <> 'approved' or s.student_id <> v_student or s.date <> l.session_date
         or s.duration_minutes <> l.minutes or s.date + s.end_time > now() at time zone 'Africa/Johannesburg'
         or coalesce(s.attendance_status, 'present') not in ('present', 'late'))
    ) then
      raise exception 'invoice_session_unavailable' using errcode = '22023';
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

revoke all on function public.apply_student_invoice_action(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_student_invoice_action(uuid, text, jsonb) to authenticated;

-- The bucket has no client object policies. The Edge Function fetches the
-- document envelope under the caller's JWT before using server-side storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-invoice-documents', 'student-invoice-documents', false, 5242880, array['application/pdf']);

create function public.get_student_invoice_document(p_kind text, p_id uuid)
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
      select jsonb_agg(jsonb_build_object('description', description, 'quantity', quantity, 'minutes', minutes,
        'unit_price', unit_price, 'amount', amount) order by position)
      from public.student_invoice_lines where invoice_id = v_invoice.id
    ) else '[]'::jsonb end
  );
end;
$$;

revoke all on function public.get_student_invoice_document(text, uuid) from public, anon, authenticated;
grant execute on function public.get_student_invoice_document(text, uuid) to authenticated;

create or replace function public.get_student_privacy_storage_manifest(p_request_id uuid)
returns table(bucket_id text, object_name text)
language plpgsql security definer set search_path = '' as $$
declare
  v_student_id uuid;
  v_auth_user_id uuid;
begin
  select pr.subject_student_id, pr.processing_subject_auth_user_id into v_student_id, v_auth_user_id
  from public.privacy_requests pr where pr.id = p_request_id and pr.request_type = 'deletion';
  if v_student_id is null then raise exception 'privacy_request_subject_required' using errcode = '23514'; end if;
  return query
    select distinct o.bucket_id::text, o.name::text from storage.objects o
    where o.owner_id = v_auth_user_id::text
       or (o.bucket_id in ('assignment-submissions', 'student-invoice-documents')
           and (storage.foldername(o.name))[1] = v_student_id::text)
    order by 1, 2;
end;
$$;

alter function public.export_student_data(uuid) rename to export_student_data_before_invoicing;
alter function public.export_student_data_before_invoicing(uuid) set schema private;
revoke all on function private.export_student_data_before_invoicing(uuid) from public, anon, authenticated, service_role;

create function public.export_student_data(p_student_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  return private.export_student_data_before_invoicing(p_student_id) || jsonb_build_object('student_invoices', (
    select coalesce(jsonb_agg(to_jsonb(i) || jsonb_build_object('lines', (
      select coalesce(jsonb_agg(to_jsonb(l) order by l.position), '[]'::jsonb)
      from public.student_invoice_lines l where l.invoice_id = i.id
    )) order by i.created_at), '[]'::jsonb)
    from public.student_invoices i where i.student_id = p_student_id
  ));
end;
$$;

alter function public.erase_student_privacy_data(uuid) rename to erase_student_privacy_data_before_invoicing;
alter function public.erase_student_privacy_data_before_invoicing(uuid) set schema private;
revoke all on function private.erase_student_privacy_data_before_invoicing(uuid) from public, anon, authenticated, service_role;

create function public.erase_student_privacy_data(p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_student_id uuid;
  v_counts jsonb;
begin
  select subject_student_id into v_student_id from public.privacy_requests where id = p_request_id for update;
  v_counts := private.erase_student_privacy_data_before_invoicing(p_request_id);
  update public.student_invoice_lines l set description = 'Manual charge'
  from public.student_invoices i where l.invoice_id = i.id and i.student_id = v_student_id and l.session_date is null;
  delete from public.student_invoice_session_claims l
  using public.student_invoices i where l.invoice_id = i.id and i.student_id = v_student_id and i.state = 'draft';
  update public.student_invoices set state = 'voided', voided_at = now(), revision = revision + 1, updated_at = now()
  where student_id = v_student_id and state = 'draft';
  return v_counts;
end;
$$;

revoke all on function public.export_student_data(uuid), public.erase_student_privacy_data(uuid) from public, anon, authenticated, service_role;
grant execute on function public.export_student_data(uuid) to authenticated;
grant execute on function public.erase_student_privacy_data(uuid) to service_role;

create function public.get_orphaned_student_invoice_objects(p_limit integer)
returns table(object_name text) language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'student-invoice-documents' and o.created_at < now() - interval '1 hour'
    and not exists (
      select 1 from public.student_invoices i
      where o.name in (
        i.student_id::text || '/' || i.invoice_number || '/invoice_' || i.id::text || '-original.pdf',
        i.student_id::text || '/' || i.invoice_number || '/invoice_' || i.id::text || '-voided.pdf'
      )
    )
    and not exists (
      select 1 from public.payment_receipts r join public.student_invoices i on i.payment_id = r.payment_id
      where o.name in (
        i.student_id::text || '/' || i.invoice_number || '/receipt_' || r.id::text || '-original.pdf',
        i.student_id::text || '/' || i.invoice_number || '/receipt_' || r.id::text || '-reversed.pdf'
      )
    )
  order by o.created_at, o.id
  limit least(greatest(coalesce(p_limit, 500), 1), 1000);
$$;

revoke all on function public.get_orphaned_student_invoice_objects(integer) from public, anon, authenticated, service_role;
grant execute on function public.get_orphaned_student_invoice_objects(integer) to service_role;

commit;
