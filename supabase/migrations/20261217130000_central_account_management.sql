-- Centralised account management security boundary.
-- Auth identity mutations remain in the admin-invite-user Edge Function; this
-- migration makes account state durable, keeps profile security columns
-- server-owned, and prevents the final linked administrator from being
-- disabled or repurposed accidentally.

begin;

alter table public.profiles
  add column if not exists account_status text not null default 'active';

alter table public.profiles
  alter column auth_user_id drop not null;

update public.profiles
set account_status = 'active'
where account_status not in ('active', 'suspended');

alter table public.profile_identities
  add column if not exists account_status text not null default 'active';

update public.profile_identities identity
set account_status = profile.account_status
from public.profiles profile
where profile.id = identity.profile_id;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_account_status_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_account_status_check
      check (account_status in ('active', 'suspended'));
  end if;
end $$;

create unique index if not exists profiles_unique_lower_email_idx
  on public.profiles (lower(btrim(email)));
create index if not exists profiles_account_status_role_idx
  on public.profiles (role, account_status, auth_user_id);

-- The identity shadow table is the source used by current_*() RLS helpers. An
-- unlinked profile must not leave a stale auth identity row behind.
create or replace function public.sync_profile_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.profile_identities where profile_id = old.id;
    return old;
  end if;

  delete from public.profile_identities
  where profile_id = new.id
    and auth_user_id is distinct from new.auth_user_id;

  if new.auth_user_id is null then
    return new;
  end if;

  insert into public.profile_identities (auth_user_id, profile_id, role, account_status)
  values (new.auth_user_id, new.id, new.role, new.account_status)
  on conflict (auth_user_id) do update set
    profile_id = excluded.profile_id,
    role = excluded.role,
    account_status = excluded.account_status;
  return new;
end;
$$;

drop trigger if exists trg_sync_profile_identity on public.profiles;
create trigger trg_sync_profile_identity
  after insert or update of auth_user_id, role, account_status or delete on public.profiles
  for each row execute function public.sync_profile_identity();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profile_identities_account_status_check'
      and conrelid = 'public.profile_identities'::regclass
  ) then
    alter table public.profile_identities
      add constraint profile_identities_account_status_check
      check (account_status in ('active', 'suspended'));
  end if;
end $$;

create or replace function public.current_profile_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role
  from public.profile_identities
  where auth_user_id = auth.uid()
    and account_status = 'active'
$$;

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select profile_id
  from public.profile_identities
  where auth_user_id = auth.uid()
    and account_status = 'active'
$$;

-- Keep the AUTH-01 fail-closed operational helpers (current_student_id() and
-- current_tutor_id() delegate to these) and additionally require an active
-- account, so a suspended account loses operational access immediately.
create or replace function public.current_active_student_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
  from public.students s
  join public.profile_identities pi on pi.profile_id = s.profile_id
  where pi.auth_user_id = auth.uid()
    and pi.account_status = 'active'
    and s.status = 'active'::public.record_status
  limit 1
$$;

create or replace function public.current_approved_active_tutor_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.id
  from public.tutors t
  join public.profile_identities pi on pi.profile_id = t.profile_id
  where pi.auth_user_id = auth.uid()
    and pi.account_status = 'active'
    and t.status = 'active'::public.record_status
    and t.approval_status = 'approved'
  limit 1
$$;

-- Declare helper signatures before revocation. The complete hardened bodies
-- below replace these declarations in the same transaction.
create or replace function public.protect_profile_security_fields()
returns trigger
language plpgsql
set search_path = ''
as $$ begin return new; end; $$;

create or replace function public.prevent_final_admin_lockout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$ begin return new; end; $$;

revoke all on function public.protect_profile_security_fields() from public, anon;
revoke all on function public.prevent_final_admin_lockout() from public, anon;

create or replace function public.protect_profile_security_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.auth_user_id is distinct from old.auth_user_id
      or new.role is distinct from old.role
      or new.account_status is distinct from old.account_status)
     and coalesce((auth.jwt() ->> 'role'), '') <> 'service_role'
     and coalesce(auth.role(), '') = 'authenticated'
  then
    raise exception 'security_sensitive_profile_fields_require_service_role'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_security_fields on public.profiles;
drop trigger if exists trg_01_protect_profile_security_fields on public.profiles;
create trigger trg_01_protect_profile_security_fields
  before update on public.profiles
  for each row execute function public.protect_profile_security_fields();

create or replace function public.prevent_final_admin_lockout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin'::public.user_role
     and old.account_status = 'active'
     and (new.role <> 'admin'::public.user_role
          or new.account_status <> 'active'
          or new.auth_user_id is null)
     and not exists (
       select 1
       from public.profiles remaining
       where remaining.id <> new.id
         and remaining.role = 'admin'::public.user_role
         and remaining.account_status = 'active'
         and remaining.auth_user_id is not null
     )
  then
    raise exception 'administrator_lockout_forbidden'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_final_admin_lockout on public.profiles;
drop trigger if exists trg_02_prevent_final_admin_lockout on public.profiles;
create trigger trg_02_prevent_final_admin_lockout
  before update of role, account_status, auth_user_id on public.profiles
  for each row execute function public.prevent_final_admin_lockout();

commit;
