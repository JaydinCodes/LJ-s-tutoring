begin;

select no_plan();

select is(
  (select count(*) from public.curriculum_topics topic
   join public.curriculum_areas area on area.id = topic.curriculum_area_id
   join public.curriculum_versions version on version.id = area.curriculum_version_id
   where version.code = 'CAPS-MATH-G9-2026' and topic.term = 4
     and topic.code in (
       'GEOMETRY-OF-3D-OBJECTS',
       'SURFACE-AREA-AND-VOLUME',
       'TRANSFORMATION-GEOMETRY'
     )),
  3::bigint,
  'all three Grade 9 Term 4 interactive pathway topics are registered under CAPS-MATH-G9-2026'
);

select is(
  (select count(*) from public.grade9_skill_metadata metadata
   join public.curriculum_versions version on version.id = metadata.curriculum_version_id
   join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id
   where version.code = 'CAPS-MATH-G9-2026' and metadata.term = 4 and metadata.valid_until is null and skill.is_active),
  6::bigint,
  'all six Grade 9 Term 4 atomic skills mapped under CAPS-MATH-G9-2026 are active'
);

-- Admin fixture approves any draft Term 4 learning explanations via the real review RPC.
insert into auth.users(id, aud, role, email, created_at, updated_at)
  values('fa460000-0000-4000-8000-000000000011', 'authenticated', 'authenticated', 'term4-admin@example.test', now(), now());
insert into public.profiles(id, auth_user_id, full_name, email, role)
  values('fa460000-0000-4000-8000-000000000012', 'fa460000-0000-4000-8000-000000000011', 'Term 4 admin fixture', 'term4-admin@example.test', 'admin');

select set_config('request.jwt.claim.sub', 'fa460000-0000-4000-8000-000000000011', true);
select set_config('request.jwt.claims', '{"sub":"fa460000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;

do $$
declare
  v_id uuid;
begin
  for v_id in
    select content.id
    from public.learning_skill_content content
    join public.curriculum_skills skill on skill.id = content.curriculum_skill_id
    where skill.skill_code in (
      'G9.3D.PLATONIC_NETS',
      'G9.VOL.UNITS_SURFACE_AREA',
      'G9.VOL.VOLUME_SCALING',
      'G9.TRANS.RIGID_MOTIONS',
      'G9.TRANS.IDENTIFY_RULE',
      'G9.TRANS.ENLARGEMENT_SCALE'
    )
      and content.review_status = 'draft'
  loop
    perform public.review_learning_skill_content_action(v_id, 'submit_for_review', 'Disposable Term 4 pgTAP check');
    perform public.review_learning_skill_content_action(v_id, 'approve', 'Disposable Term 4 pgTAP check');
  end loop;
end;
$$;

reset role;

insert into auth.users(id, aud, role, email, created_at, updated_at)
  values('fa460000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'term4-student@example.test', now(), now());
insert into public.profiles(id, auth_user_id, full_name, email, role)
  values('fa460000-0000-4000-8000-000000000002', 'fa460000-0000-4000-8000-000000000001', 'Term 4 student fixture', 'term4-student@example.test', 'student');
insert into public.students(id, profile_id, grade, school, status)
  values('fa460000-0000-4000-8000-000000000003', 'fa460000-0000-4000-8000-000000000002', 'Grade 9', 'Fixture High', 'active');

select set_config('request.jwt.claim.sub', 'fa460000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"fa460000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;

select ok(
  (public.get_my_grade9_learning_journey(1::smallint)->'availableTerms') @> '[1, 2, 3, 4]'::jsonb,
  'learner journey advertises Terms 1, 2, 3, and 4'
);

select is(
  jsonb_array_length(public.get_my_grade9_learning_journey(4::smallint)->'topics'),
  3,
  'Term 4 journey projects all three topics'
);

select is(
  (public.get_my_grade9_learning_journey(4::smallint)->>'contentAvailable')::boolean,
  true,
  'Term 4 journey marks interactive content available after approval'
);

select is(
  jsonb_array_length(public.get_my_grade9_topic_learning_map('GEOMETRY-OF-3D-OBJECTS')->'skills'),
  1,
  'Geometry of 3D objects topic map exposes its Platonic solids and nets skill'
);

select is(
  jsonb_array_length(public.get_my_grade9_topic_learning_map('SURFACE-AREA-AND-VOLUME')->'skills'),
  2,
  'Surface area and volume topic map exposes both measurement skills'
);

select is(
  jsonb_array_length(public.get_my_grade9_topic_learning_map('TRANSFORMATION-GEOMETRY')->'skills'),
  3,
  'Transformation geometry topic map exposes all three transformation skills'
);

select lives_ok(
  $$select public.set_my_grade9_learning_context('TRANSFORMATION-GEOMETRY', null, null)$$,
  'student can focus a Term 4 topic in learning context'
);

select * from finish();
rollback;
