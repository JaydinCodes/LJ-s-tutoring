begin;

select plan(8);

select ok(
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'auth_user_id'
      and is_nullable = 'YES'
  ),
  'profiles can exist before their Auth account is linked'
);
select ok(
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'account_status'
      and column_default is not null
  ),
  'new profiles receive an explicit account state'
);
select ok(
  exists (
    select 1
    from pg_constraint
    where conname = 'profiles_account_status_check'
      and conrelid = 'public.profiles'::regclass
      and pg_get_constraintdef(oid) like '%account_status%'
  ),
  'account status is constrained to active or suspended'
);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, email_change,
  email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000',
  'b1000000-0000-0000-0000-000000000001',
  'authenticated', 'authenticated', 'account-admin@example.test', '',
  now(), '{"provider":"email","providers":["email"]}', '{}',
  now(), now(), '', '', '', ''
);
insert into public.profiles (id, auth_user_id, full_name, email, role)
values (
  'b2000000-0000-0000-0000-000000000001',
  'b1000000-0000-0000-0000-000000000001',
  'Account Admin', 'account-admin@example.test', 'admin'
);

select is(
  (select account_status from public.profiles where id = 'b2000000-0000-0000-0000-000000000001'),
  'active',
  'existing administrator starts active'
);

create function pg_temp.authenticate_as(p_user_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', p_user_id::text, 'role', 'authenticated', 'aal', 'aal1')::text,
    true
  );
end;
$$;

select pg_temp.authenticate_as('b1000000-0000-0000-0000-000000000001');
select is(
  public.current_profile_role(),
  'admin'::public.user_role,
  'active linked administrators remain authorized through RLS helpers'
);
select throws_ok(
  $$update public.profiles set account_status = 'suspended' where id = 'b2000000-0000-0000-0000-000000000001'$$,
  '42501',
  'security_sensitive_profile_fields_require_service_role',
  'authenticated clients cannot suspend profiles directly'
);
select throws_ok(
  $$update public.profiles set role = 'tutor' where id = 'b2000000-0000-0000-0000-000000000001'$$,
  '42501',
  'security_sensitive_profile_fields_require_service_role',
  'authenticated clients cannot change their own role directly'
);

select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);
update public.profiles
set account_status = 'suspended'
where role = 'admin'
  and id <> 'b2000000-0000-0000-0000-000000000001';
select throws_ok(
  $$update public.profiles set account_status = 'suspended' where id = 'b2000000-0000-0000-0000-000000000001'$$,
  '42501',
  'administrator_lockout_forbidden',
  'the final linked administrator cannot be suspended'
);

select * from finish();
rollback;
