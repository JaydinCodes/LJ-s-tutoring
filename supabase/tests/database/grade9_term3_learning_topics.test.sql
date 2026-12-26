begin;

select no_plan();

select is(
  (select count(*) from public.curriculum_topics topic
   join public.curriculum_areas area on area.id = topic.curriculum_area_id
   join public.curriculum_versions version on version.id = area.curriculum_version_id
   where version.code = 'CAPS-MATH-G9-2026' and topic.term = 3
     and topic.code in (
       'LINEAR-GRAPHS',
       'GEOMETRY-OF-STRAIGHT-LINES',
       'GEOMETRY-OF-2D-SHAPES',
       'AREA-AND-PERIMETER',
       'DATA-HANDLING',
       'PROBABILITY'
     )),
  6::bigint,
  'all six Grade 9 Term 3 interactive pathway topics are registered under CAPS-MATH-G9-2026'
);

-- Admin fixture approves any draft Term 3 learning explanations via the real review RPC.
insert into auth.users(id, aud, role, email, created_at, updated_at)
  values('fa360000-0000-4000-8000-000000000011', 'authenticated', 'authenticated', 'term3-admin@example.test', now(), now());
insert into public.profiles(id, auth_user_id, full_name, email, role)
  values('fa360000-0000-4000-8000-000000000012', 'fa360000-0000-4000-8000-000000000011', 'Term 3 admin fixture', 'term3-admin@example.test', 'admin');

select set_config('request.jwt.claim.sub', 'fa360000-0000-4000-8000-000000000011', true);
select set_config('request.jwt.claims', '{"sub":"fa360000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}', true);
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
      'G9.GRAPH.CARTESIAN_PLANE',
      'G9.GRAPH.GRADIENT',
      'G9.GRAPH.X_INTERCEPT',
      'G9.GRAPH.EQUATION_FROM_GRAPH',
      'G9-GEOM-LINES-REASONS',
      'G9-GEOM-TRIANGLE-EXTERIOR',
      'G9-MEAS-POLYGON-CIRCLE-SCALE',
      'G9-DATA-DISPERSION-OUTLIERS',
      'G9-PROB-TWO-WAY-TABLE',
      'G9-PROB-TREE-RELATIVE-FREQ'
    )
      and content.review_status = 'draft'
  loop
    perform public.review_learning_skill_content_action(v_id, 'submit_for_review', 'Disposable Term 3 pgTAP check');
    perform public.review_learning_skill_content_action(v_id, 'approve', 'Disposable Term 3 pgTAP check');
  end loop;
end;
$$;

reset role;

insert into auth.users(id, aud, role, email, created_at, updated_at)
  values('fa360000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'term3-student@example.test', now(), now());
insert into public.profiles(id, auth_user_id, full_name, email, role)
  values('fa360000-0000-4000-8000-000000000002', 'fa360000-0000-4000-8000-000000000001', 'Term 3 student fixture', 'term3-student@example.test', 'student');
insert into public.students(id, profile_id, grade, school, status)
  values('fa360000-0000-4000-8000-000000000003', 'fa360000-0000-4000-8000-000000000002', 'Grade 9', 'Fixture High', 'active');

select set_config('request.jwt.claim.sub', 'fa360000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"fa360000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;

select ok(
  (public.get_my_grade9_learning_journey(1::smallint)->'availableTerms') @> '[1, 2, 3]'::jsonb,
  'learner journey advertises Terms 1, 2, and 3'
);

select is(
  jsonb_array_length(public.get_my_grade9_learning_journey(3::smallint)->'topics'),
  6,
  'Term 3 journey projects all six topics'
);

select is(
  (public.get_my_grade9_learning_journey(3::smallint)->>'contentAvailable')::boolean,
  true,
  'Term 3 journey marks interactive content available after approval'
);

select is(
  jsonb_array_length(public.get_my_grade9_topic_learning_map('PROBABILITY')->'skills'),
  2,
  'Probability topic map exposes both compound probability skills'
);

select is(
  jsonb_array_length(public.get_my_grade9_topic_learning_map('GEOMETRY-OF-2D-SHAPES')->'skills'),
  1,
  'Geometry of 2D shapes topic map exposes its CAPS spine skill'
);

select lives_ok(
  $$select public.set_my_grade9_learning_context('DATA-HANDLING', null, null)$$,
  'student can focus a Term 3 topic in learning context'
);

select * from finish();
rollback;
