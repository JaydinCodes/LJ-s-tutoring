begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.fixture_id(n integer) returns uuid
language sql immutable as $$
  select ('a110ca7e-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;

insert into auth.users (id, aud, role, email)
select pg_temp.fixture_id(n), 'authenticated', 'authenticated', 'allocations-' || n || '@example.test'
from generate_series(1, 5) as n;

insert into public.profiles (id, auth_user_id, role, email, full_name)
select pg_temp.fixture_id(n + 10), pg_temp.fixture_id(n), role::public.user_role,
       'allocations-' || n || '@example.test', name
from (values (1, 'admin', 'Allocation Admin'), (2, 'student', 'Allocation Student'),
  (3, 'tutor', 'Original Tutor'), (4, 'tutor', 'Replacement Tutor'), (5, 'tutor', 'Unvetted Tutor')) as users(n, role, name);

insert into public.students (id, profile_id, grade, status)
values (pg_temp.fixture_id(22), pg_temp.fixture_id(12), 'Grade 10', 'active');

insert into public.tutors (id, profile_id, status, approval_status, hourly_rate)
select pg_temp.fixture_id(n), pg_temp.fixture_id(n - 10), 'active', 'approved', 200
from generate_series(23, 25) as n;

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference)
select pg_temp.fixture_id(n), 'approved', now() - interval '1 day', now() + interval '1 year', 'test-vetting-reference'
from generate_series(23, 24) as n;

select set_config('request.jwt.claim.sub', pg_temp.fixture_id(1)::text, true);
set local role authenticated;

select lives_ok(
  $$select public.admin_save_tutor_allocation(pg_temp.fixture_id(23), pg_temp.fixture_id(22))$$,
  'admin creates an allocation with only a student and tutor'
);
select results_eq(
  $$select status::text, start_date, end_date, subject_id, rate_override, focus_notes
    from public.tutor_student_allocations where student_id = pg_temp.fixture_id(22)$$,
  $$select 'active'::text, (now() at time zone 'Africa/Johannesburg')::date,
    null::date, null::uuid, null::numeric, null::text$$,
  'defaults grant access immediately and keep the tutor hourly rate as the fallback'
);
select throws_matching(
  $$select public.admin_save_tutor_allocation(pg_temp.fixture_id(23), pg_temp.fixture_id(22))$$,
  'tutor_student_allocations_active_subject_idx',
  'creating another general allocation for the same active pair is rejected'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture_id(3)::text, true);
select results_eq(
  $$select student_id from public.get_tutor_allocated_students()$$,
  $$select pg_temp.fixture_id(22)$$,
  'the original tutor gains access on creation'
);
select throws_ok(
  $$select public.admin_save_tutor_allocation(pg_temp.fixture_id(24), pg_temp.fixture_id(22))$$,
  '42501', 'admin_required', 'a tutor cannot assign a student'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture_id(2)::text, true);
select results_eq(
  $$select id from public.get_student_assigned_tutors()$$,
  $$select pg_temp.fixture_id(23)$$,
  'the student sees the original tutor'
);
select is((select count(*) from public.tutor_student_allocations), 0::bigint, 'the student cannot read private allocation rows');

reset role;
insert into public.sessions (
  id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time,
  duration_minutes, mode, status, attendance_status
)
select pg_temp.fixture_id(41), tutor_id, student_id, id, start_date, '12:00', '13:00', 60, 'online', 'approved', 'present'
from public.tutor_student_allocations where student_id = pg_temp.fixture_id(22);

select set_config('request.jwt.claim.sub', pg_temp.fixture_id(1)::text, true);
set local role authenticated;
select throws_ok(
  $$select public.admin_save_tutor_allocation(pg_temp.fixture_id(25), student_id,
    p_allocation_id => id, p_expected_updated_at => updated_at)
    from public.tutor_student_allocations where student_id = pg_temp.fixture_id(22) and status = 'active'$$,
  '42501', 'tutor_vetting_required', 'reassignment still requires vetted tutors'
);
select is(
  (select status::text from public.tutor_student_allocations where student_id = pg_temp.fixture_id(22)),
  'active', 'failed reassignment leaves the original link active'
);
select lives_ok(
  $$select public.admin_save_tutor_allocation(pg_temp.fixture_id(24), student_id, p_rate_override => 275.50,
    p_allocation_id => id, p_expected_updated_at => updated_at)
    from public.tutor_student_allocations where student_id = pg_temp.fixture_id(22) and status = 'active'$$,
  'admin reassigns the student to another tutor'
);
select results_eq(
  $$select a.tutor_id, a.status::text, coalesce(a.rate_override, t.hourly_rate)
    from public.sessions s join public.tutor_student_allocations a on a.id = s.tutor_student_allocation_id
    join public.tutors t on t.id = a.tutor_id where s.id = pg_temp.fixture_id(41)$$,
  $$select pg_temp.fixture_id(23), 'inactive'::text, 200::numeric$$,
  'existing sessions and their payroll terms still point to the original allocation'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture_id(3)::text, true);
select is((select count(*) from public.get_tutor_allocated_students()), 0::bigint, 'the previous tutor loses access');
select is((select count(*) from public.tutor_student_allocations), 0::bigint, 'the previous tutor cannot read ended allocation rows');
select set_config('request.jwt.claim.sub', pg_temp.fixture_id(4)::text, true);
select results_eq(
  $$select student_id from public.get_tutor_allocated_students()$$,
  $$select pg_temp.fixture_id(22)$$,
  'the replacement tutor gains access'
);
select throws_ok(
  $$select public.admin_remove_tutor_allocation(id) from public.tutor_student_allocations$$,
  '42501', 'admin_required', 'a tutor cannot remove their allocation'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture_id(2)::text, true);
select results_eq(
  $$select id from public.get_student_assigned_tutors()$$,
  $$select pg_temp.fixture_id(24)$$,
  'the student sees only the replacement tutor'
);

select set_config('request.jwt.claim.sub', pg_temp.fixture_id(1)::text, true);
select lives_ok(
  $$select public.admin_remove_tutor_allocation(id, updated_at) from public.tutor_student_allocations
    where student_id = pg_temp.fixture_id(22) and status = 'active'$$,
  'admin removes the active allocation without deleting it'
);
select is(
  (select count(*) from public.tutor_student_allocations where student_id = pg_temp.fixture_id(22) and status = 'inactive'),
  2::bigint, 'both allocation records remain in history'
);
select set_config('request.jwt.claim.sub', pg_temp.fixture_id(2)::text, true);
select is((select count(*) from public.get_student_assigned_tutors()), 0::bigint, 'removal clears the student tutor directory');
select set_config('request.jwt.claim.sub', pg_temp.fixture_id(4)::text, true);
select is((select count(*) from public.get_tutor_allocated_students()), 0::bigint, 'removal revokes the replacement tutor directory access');

select set_config('request.jwt.claim.sub', pg_temp.fixture_id(1)::text, true);
select lives_ok(
  $$select public.admin_save_tutor_allocation(pg_temp.fixture_id(23), pg_temp.fixture_id(22))$$,
  'an ended pair can be assigned again as a new record'
);
select is(
  (select count(*) from public.tutor_student_allocations where student_id = pg_temp.fixture_id(22) and tutor_id = pg_temp.fixture_id(23)),
  2::bigint, 'assigning the same pair again keeps its earlier engagement'
);

select * from finish();
rollback;
