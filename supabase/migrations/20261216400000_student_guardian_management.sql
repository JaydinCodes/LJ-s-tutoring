-- Packet 05: Student and Guardian Management
-- Extends students, guardians, and student_guardians with subjects, individual
-- tutoring rates, payment arrangements, household grouping, billing recipient
-- designation, archival workflows, duplicate-email protection, and an admin-only
-- student directory summary view integrating finance (Packet 01), invoicing
-- (Packet 02), attendance, academic results, and tutor allocations (Packet 04).

begin;

-- 1) Student profile extensions: subjects, individual rates, payment arrangements, archival.
alter table public.students
  add column if not exists subjects text[] not null default '{}'::text[],
  add column if not exists default_hourly_rate numeric(12,2),
  add column if not exists payment_arrangement text not null default 'per_session',
  add column if not exists payment_arrangement_notes text,
  add column if not exists enrolment_notes text,
  add column if not exists archived_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'students_default_hourly_rate_check'
      and conrelid = 'public.students'::regclass
  ) then
    alter table public.students
      add constraint students_default_hourly_rate_check
      check (default_hourly_rate is null or (default_hourly_rate >= 0 and default_hourly_rate <= 100000));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'students_payment_arrangement_check'
      and conrelid = 'public.students'::regclass
  ) then
    alter table public.students
      add constraint students_payment_arrangement_check
      check (payment_arrangement in ('per_session', 'monthly', 'termly', 'bursary', 'sponsored'));
  end if;
end $$;

create index if not exists idx_students_archived_status
  on public.students (archived_at, status);

-- 2) Guardian household, billing address, archival, and case-insensitive duplicate protection.
alter table public.guardians
  add column if not exists household_name text,
  add column if not exists billing_address text,
  add column if not exists archived_at timestamptz;

update public.guardians
set
  email = nullif(lower(btrim(email)), ''),
  phone = nullif(btrim(phone), ''),
  household_name = nullif(btrim(household_name), ''),
  billing_address = nullif(btrim(billing_address), '')
where email is not null
   or phone is not null
   or household_name is not null
   or billing_address is not null;

-- Replace legacy case-sensitive unique(email) with a case-insensitive partial unique index
-- on active (non-archived) guardians so duplicate contacts are prevented regardless of case
-- while archived records do not permanently block re-onboarding.
alter table public.guardians drop constraint if exists guardians_email_key;

create unique index if not exists guardians_unique_active_email_idx
  on public.guardians (lower(btrim(email)))
  where email is not null and btrim(email) <> '' and archived_at is null;

create index if not exists idx_guardians_household_archived
  on public.guardians (archived_at, status, household_name);

-- Case-insensitive unique protection on profiles.email to prevent duplicate student/user records.
create unique index if not exists profiles_unique_lower_email_idx
  on public.profiles (lower(btrim(email)));

create or replace function public.normalize_guardian_contact()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.full_name := btrim(coalesce(new.full_name, ''));
  new.email := nullif(lower(btrim(coalesce(new.email, ''))), '');
  new.phone := nullif(btrim(coalesce(new.phone, '')), '');
  new.household_name := nullif(btrim(coalesce(new.household_name, '')), '');
  new.billing_address := nullif(btrim(coalesce(new.billing_address, '')), '');
  return new;
end;
$$;

drop trigger if exists trg_normalize_guardian_contact on public.guardians;
create trigger trg_normalize_guardian_contact
  before insert or update on public.guardians
  for each row execute function public.normalize_guardian_contact();

-- 3) Billing recipient designation on student_guardians.
alter table public.student_guardians
  add column if not exists is_billing_recipient boolean not null default false;

-- Backfill billing recipient for existing students that have an active primary guardian
-- and no billing recipient designated yet.
with primary_candidates as (
  select distinct on (sg.student_id) sg.id
  from public.student_guardians sg
  where sg.status = 'active'::public.record_status
    and sg.is_primary = true
    and not exists (
      select 1
      from public.student_guardians existing
      where existing.student_id = sg.student_id
        and existing.status = 'active'::public.record_status
        and existing.is_billing_recipient = true
    )
  order by sg.student_id, sg.created_at asc, sg.id asc
)
update public.student_guardians sg
set is_billing_recipient = true
from primary_candidates pc
where sg.id = pc.id;

create or replace function public.ensure_single_billing_recipient()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'active'::public.record_status and new.is_billing_recipient = true then
    update public.student_guardians
    set is_billing_recipient = false,
        updated_at = now()
    where student_id = new.student_id
      and status = 'active'::public.record_status
      and is_billing_recipient = true
      and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_ensure_single_billing_recipient on public.student_guardians;
create trigger trg_ensure_single_billing_recipient
  before insert or update on public.student_guardians
  for each row execute function public.ensure_single_billing_recipient();

create unique index if not exists student_guardians_one_billing_recipient_idx
  on public.student_guardians (student_id)
  where status = 'active'::public.record_status and is_billing_recipient = true;

-- 4) Admin-only student directory summary integrating finance, invoicing, attendance,
-- academic submissions, guardians/households, and tutor allocations.
create or replace view public.student_directory_summary with (security_invoker = true) as
select
  s.id as student_id,
  s.profile_id,
  p.full_name,
  p.email,
  p.phone,
  s.grade,
  s.school,
  s.subjects,
  s.parent_name,
  s.parent_contact,
  s.ngo_partner_id,
  ngo.name as ngo_partner_name,
  s.status,
  s.archived_at,
  s.created_at,
  s.default_hourly_rate,
  s.payment_arrangement,
  s.payment_arrangement_notes,
  s.enrolment_notes,
  coalesce(g_agg.active_guardians_count, 0)::integer as active_guardians_count,
  billing_g.guardian_id as billing_guardian_id,
  billing_g.full_name as billing_guardian_name,
  billing_g.email as billing_guardian_email,
  billing_g.phone as billing_guardian_phone,
  billing_g.household_name as household_name,
  coalesce(t_agg.active_tutors_count, 0)::integer as active_tutors_count,
  coalesce(sess_agg.approved_sessions_count, 0)::integer as approved_sessions_count,
  coalesce(sess_agg.present_or_late_count, 0)::integer as present_or_late_count,
  case
    when coalesce(sess_agg.approved_sessions_count, 0) > 0
      then round((sess_agg.present_or_late_count::numeric / sess_agg.approved_sessions_count::numeric) * 100, 1)
    else null
  end as attendance_rate,
  coalesce(sess_agg.approved_hours, 0)::numeric(10,2) as approved_hours,
  coalesce(fin_agg.total_billed, 0)::numeric(12,2) as total_billed,
  coalesce(fin_agg.total_received, 0)::numeric(12,2) as total_received,
  coalesce(fin_agg.outstanding_balance, 0)::numeric(12,2) as outstanding_balance,
  coalesce(fin_agg.overdue_balance, 0)::numeric(12,2) as overdue_balance,
  coalesce(inv_agg.invoice_count, 0)::integer as invoice_count,
  coalesce(acad_agg.submissions_count, 0)::integer as submissions_count,
  acad_agg.average_mark
from public.students s
join public.profiles p on p.id = s.profile_id
left join public.ngo_partners ngo on ngo.id = s.ngo_partner_id
left join lateral (
  select count(*) as active_guardians_count
  from public.student_guardians sg
  join public.guardians g on g.id = sg.guardian_id
  where sg.student_id = s.id
    and sg.status = 'active'::public.record_status
    and g.archived_at is null
) g_agg on true
left join lateral (
  select g.id as guardian_id, g.full_name, g.email, g.phone, g.household_name
  from public.student_guardians sg
  join public.guardians g on g.id = sg.guardian_id
  where sg.student_id = s.id
    and sg.status = 'active'::public.record_status
    and g.archived_at is null
  order by sg.is_billing_recipient desc, sg.is_primary desc, sg.created_at asc, sg.id asc
  limit 1
) billing_g on true
left join lateral (
  select count(*) as active_tutors_count
  from public.tutor_student_allocations a
  where a.student_id = s.id
    and a.status = 'active'::public.record_status
) t_agg on true
left join lateral (
  select
    count(*) filter (where sess.status = 'approved') as approved_sessions_count,
    count(*) filter (
      where sess.status = 'approved'
        and coalesce(sess.attendance_status, 'present') in ('present', 'late')
    ) as present_or_late_count,
    round(
      coalesce(
        sum(sess.duration_minutes) filter (
          where sess.status = 'approved'
            and coalesce(sess.attendance_status, 'present') in ('present', 'late')
        ),
        0
      ) / 60.0,
      2
    ) as approved_hours
  from public.sessions sess
  where sess.student_id = s.id
) sess_agg on true
left join lateral (
  select
    coalesce(sum(c.amount) filter (where c.status <> 'voided'), 0) as total_billed,
    coalesce(sum(c.received) filter (where c.status <> 'voided'), 0) as total_received,
    coalesce(sum(c.balance) filter (where c.status <> 'voided' and c.balance > 0), 0) as outstanding_balance,
    coalesce(sum(c.balance) filter (where c.status = 'overdue'), 0) as overdue_balance
  from public.finance_charges c
  where c.student_id = s.id
) fin_agg on true
left join lateral (
  select count(*) as invoice_count
  from public.student_invoices i
  where i.student_id = s.id
    and i.state <> 'voided'
) inv_agg on true
left join lateral (
  select
    count(*) as submissions_count,
    round(avg(sub.marks_awarded), 1) as average_mark
  from public.assignment_submissions sub
  where sub.student_id = s.id
    and coalesce(sub.is_latest, true) = true
) acad_agg on true
where (select public.is_platform_admin());

revoke all on public.student_directory_summary from public, anon;
grant select on public.student_directory_summary to authenticated;

-- 5) Admin-only archival RPCs with full audit trail.
create or replace function public.archive_student_profile(
  p_student_id uuid,
  p_archive boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student record;
  v_next_status public.record_status;
  v_archived_at timestamptz;
  v_deactivated_allocations integer := 0;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  select s.id, s.profile_id, s.status, s.archived_at
  into v_student
  from public.students s
  where s.id = p_student_id
  for update;

  if not found then
    raise exception 'student_not_found' using errcode = 'P0002';
  end if;

  if p_archive then
    v_next_status := 'inactive'::public.record_status;
    v_archived_at := coalesce(v_student.archived_at, now());

    update public.students
    set status = v_next_status,
        archived_at = v_archived_at
    where id = p_student_id;

    update public.tutor_student_allocations
    set status = 'inactive'::public.record_status,
        end_date = coalesce(end_date, current_date),
        updated_at = now()
    where student_id = p_student_id
      and status = 'active'::public.record_status;
    get diagnostics v_deactivated_allocations = row_count;
  else
    v_next_status := 'active'::public.record_status;
    v_archived_at := null;

    update public.students
    set status = v_next_status,
        archived_at = null
    where id = p_student_id;
  end if;

  perform public.log_audit_event(
    case when p_archive then 'student.archived' else 'student.restored' end,
    'student',
    p_student_id::text,
    jsonb_build_object(
      'previousStatus', v_student.status,
      'nextStatus', v_next_status,
      'archivedAt', v_archived_at,
      'deactivatedAllocations', v_deactivated_allocations,
      'reason', v_reason
    )
  );

  return jsonb_build_object(
    'student_id', p_student_id,
    'archived', p_archive,
    'status', v_next_status,
    'archived_at', v_archived_at,
    'deactivated_allocations', v_deactivated_allocations
  );
end;
$$;

revoke all on function public.archive_student_profile(uuid, boolean, text) from public, anon;
grant execute on function public.archive_student_profile(uuid, boolean, text) to authenticated;

create or replace function public.archive_guardian_record(
  p_guardian_id uuid,
  p_archive boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guardian record;
  v_next_status public.record_status;
  v_archived_at timestamptz;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  select g.id, g.full_name, g.email, g.status, g.archived_at
  into v_guardian
  from public.guardians g
  where g.id = p_guardian_id
  for update;

  if not found then
    raise exception 'guardian_not_found' using errcode = 'P0002';
  end if;

  if p_archive then
    v_next_status := 'inactive'::public.record_status;
    v_archived_at := coalesce(v_guardian.archived_at, now());

    update public.guardians
    set status = v_next_status,
        archived_at = v_archived_at,
        updated_at = now()
    where id = p_guardian_id;
  else
    v_next_status := 'active'::public.record_status;
    v_archived_at := null;

    update public.guardians
    set status = v_next_status,
        archived_at = null,
        updated_at = now()
    where id = p_guardian_id;
  end if;

  perform public.log_audit_event(
    case when p_archive then 'guardian.archived' else 'guardian.restored' end,
    'guardian',
    p_guardian_id::text,
    jsonb_build_object(
      'previousStatus', v_guardian.status,
      'nextStatus', v_next_status,
      'archivedAt', v_archived_at,
      'reason', v_reason
    )
  );

  return jsonb_build_object(
    'guardian_id', p_guardian_id,
    'archived', p_archive,
    'status', v_next_status,
    'archived_at', v_archived_at
  );
end;
$$;

revoke all on function public.archive_guardian_record(uuid, boolean, text) from public, anon;
grant execute on function public.archive_guardian_record(uuid, boolean, text) to authenticated;

commit;
