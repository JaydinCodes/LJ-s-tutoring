begin;

select no_plan();

insert into auth.users(id, aud, role, email, created_at, updated_at) values
  ('fa270000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'term2-release-admin@example.test', now(), now()),
  ('fa270000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'term2-release-student@example.test', now(), now());
insert into public.profiles(id, auth_user_id, full_name, email, role) values
  ('fa270000-0000-4000-8000-000000000011', 'fa270000-0000-4000-8000-000000000001', 'Release admin', 'term2-release-admin@example.test', 'admin'),
  ('fa270000-0000-4000-8000-000000000012', 'fa270000-0000-4000-8000-000000000002', 'Release student', 'term2-release-student@example.test', 'student');

select ok(not has_function_privilege('anon', 'public.release_grade9_term2_content(boolean,text,text,boolean,text)', 'execute'), 'anonymous users cannot release content');
select set_config('request.jwt.claim.sub', 'fa270000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"fa270000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select throws_ok(
  $$select public.release_grade9_term2_content(false, null, null, true, null)$$,
  '42501', 'not_authorized', 'students cannot preview or publish the pack'
);
reset role;

select set_config('request.jwt.claim.sub', 'fa270000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"fa270000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;

select is((public.release_grade9_term2_content(false, null, null, true, null)->>'lessons')::integer, 25, 'preview includes all lessons');
select is((public.release_grade9_term2_content(false, null, null, true, null)->>'formal_forms')::integer, 13, 'preview includes all formal definitions');
select throws_ok(
  $$select public.release_grade9_term2_content(true, 'stale', 'Owner approved', true, 'Owner approved')$$,
  '40001', 'grade9_term2_release_preview_stale', 'a stale manifest cannot be released'
);
select throws_ok(
  $$select public.release_grade9_term2_content(true, public.release_grade9_term2_content(false, null, null, true, null)->>'fingerprint', null, true, 'Owner approved')$$,
  '23514', 'academic_review_reference_required', 'an instructional approval reference is required'
);
select throws_ok(
  $$select public.release_grade9_term2_content(true, public.release_grade9_term2_content(false, null, null, true, null)->>'fingerprint', 'Owner approved', true, null)$$,
  '23514', 'formal_academic_signoff_reference_required', 'a separate formal approval reference is required'
);
select lives_ok(
  $$select public.release_grade9_term2_content(true, public.release_grade9_term2_content(false, null, null, true, null)->>'fingerprint', 'Owner approved', true, 'Owner approved')$$,
  'an authorised release passes all existing validators'
);
select is(
  (public.release_grade9_term2_content(true, public.release_grade9_term2_content(false, null, null, true, null)->>'fingerprint', 'Owner approved', true, 'Owner approved')->>'forms_published')::integer,
  0, 'repeating a release does not publish duplicate forms'
);

reset role;
select is(
  (select count(*) from public.learning_assessment_form_versions form
   join public.learning_assessment_definitions definition on definition.id = form.learning_assessment_definition_id
   where definition.code like 'G9-T2-%' and form.review_status = 'approved' and form.retired_at is null),
  13::bigint, 'all thirteen forms have one active approved version'
);

select * from finish();
rollback;