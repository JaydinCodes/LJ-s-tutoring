begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

create temp view followthrough_versions as
select v.id, v.review_status, v.reviewed_by, i.item_code, l.skill_id
from public.question_versions v
join public.question_items i on i.id = v.question_item_id
join public.question_version_skill_links l on l.question_version_id = v.id and l.relationship_type = 'primary'
where i.item_code like 'Q.G9.FOLLOWUP.%' and v.version_number = 1;

select is((select count(*) from followthrough_versions), 31::bigint, 'the original batch imports all 31 versions');
select is((select count(distinct skill_id) from followthrough_versions), 21::bigint, 'all 21 existing curriculum skills resolve');
select is_empty($$
  select id from followthrough_versions where cardinality(public.validate_question_version_for_approval(id)) <> 0
$$, 'all versions pass the existing content validator');
select is_empty($$
  select v.id from followthrough_versions v
  left join public.question_hints hint on hint.question_version_id = v.id
  group by v.id having count(hint.id) <> 2
$$, 'every version has two hints');
select ok((
  select count(*) filter (where review_status = 'approved') in (0, 31) from followthrough_versions
), 'clean fixture has the complete automatic release or no release attribution');
select is(
  (select count(*) from followthrough_versions v where v.id in (select version_id from public.independent_practice_pool())),
  (select count(*) from followthrough_versions where review_status = 'approved')::bigint,
  'exactly the released versions enter the learner pool'
);
select is_empty($$
  select v.id from followthrough_versions v
  left join public.question_review_events event on event.question_version_id = v.id and event.action = 'approved'
  group by v.id, v.review_status, v.reviewed_by
  having count(event.question_version_id) <> case when v.review_status = 'approved' then 1 else 0 end
    or count(event.question_version_id) filter (
      where event.reviewer_id is distinct from v.reviewed_by
        or event.review_notes is distinct from 'Owner-authorised automated release of the original Grade 9 follow-through practice.'
    ) > 0
$$, 'each released version has one attributed automatic release event');

select set_config('followthrough.version', coalesce((
  select id::text from followthrough_versions where item_code = 'Q.G9.FOLLOWUP.EXP-03' and review_status = 'approved'
), ''), true);

insert into auth.users(id, aud, role, email) values
  ('e2060000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'followthrough-learner@example.test');

insert into public.profiles(id, auth_user_id, role, email, full_name, account_status) values
  ('e2060000-0000-4000-8000-000000000012', 'e2060000-0000-4000-8000-000000000002', 'student',
    'followthrough-learner@example.test', 'Synthetic learner fixture', 'active');

insert into public.students(id, profile_id, grade, school, status) values
  ('e2060000-0000-4000-8000-000000000022', 'e2060000-0000-4000-8000-000000000012', 'Grade 9', 'Test school', 'active');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'e2060000-0000-4000-8000-000000000002', true);

-- On fresh installs migrations precede administrator provisioning. Only an
-- installation with a released batch can exercise the following learner flow.
select set_config('followthrough.session', case when current_setting('followthrough.version') <> '' then
  public.start_my_independent_practice(
    'EXPONENTS', 3::smallint, 2::smallint, 'e2060000-0000-4000-8000-000000000025', 'G9-EXP-NEGATIVE-SCI', 'complex'
  )::text
else '' end, true);

select case when current_setting('followthrough.session') = '' then skip('release attribution unavailable in this installation', 1)
  else is(public.get_my_independent_practice(nullif(current_setting('followthrough.session'), '')::uuid)#>>'{question,id}',
    current_setting('followthrough.version'), 'the automatically released negative-exponent item loads through learner practice')
end;
select case when current_setting('followthrough.session') = '' then skip('release attribution unavailable in this installation', 1)
  else ok(not ((public.get_my_independent_practice(nullif(current_setting('followthrough.session'), '')::uuid)->'question')
    ?| array['answerConfig','solution','correct','sourceAnswer']), 'learner question excludes answers and working')
end;
select case when current_setting('followthrough.session') = '' then skip('release attribution unavailable in this installation', 1)
  else is(jsonb_array_length(public.open_my_independent_practice_hint(
    nullif(current_setting('followthrough.session'), '')::uuid, 1::smallint, 0::smallint
  )#>'{question,hints}'), 1, 'the learner can open the first hint through the existing practice RPC')
end;

select set_config('followthrough.attempt', case when current_setting('followthrough.session') <> '' then (
  select attempt_id::text from public.submit_my_independent_practice_attempt(
    nullif(current_setting('followthrough.session'), '')::uuid, 1::smallint, nullif(current_setting('followthrough.version'), '')::uuid,
    '{"answer":"1/8"}'::jsonb, 30, 'e2060000-0000-4000-8000-000000000026'
  )
) else '' end, true);
select case when current_setting('followthrough.session') = '' then skip('release attribution unavailable in this installation', 1)
  else is(public.get_my_independent_practice(nullif(current_setting('followthrough.session'), '')::uuid)#>>'{feedback,solution}',
    null::text, 'submitting an answer alone does not reveal the worked solution')
end;

reset role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.apply_automatic_learning_evaluation(nullif(current_setting('followthrough.attempt'), '')::uuid, true, 1)
where current_setting('followthrough.attempt') <> '';
select case when current_setting('followthrough.session') = '' then skip('release attribution unavailable in this installation', 1)
  else ok(exists (
    select 1 from public.learning_attempts attempt
    join public.learning_attempt_skill_evidence evidence on evidence.learning_attempt_id = attempt.id
    where attempt.id = nullif(current_setting('followthrough.attempt'), '')::uuid and attempt.evidence_context = 'formative'
      and evidence.is_target_skill and evidence.independence = 'assisted'
  ), 'the hint is reflected in formative evidence for the existing skill')
end;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select case when current_setting('followthrough.session') = '' then skip('release attribution unavailable in this installation', 1)
  else ok(public.get_my_independent_practice(nullif(current_setting('followthrough.session'), '')::uuid)#>>'{feedback,solution}' is not null,
    'worked feedback becomes available after evaluation')
end;

reset role;
select case when current_setting('followthrough.session') = '' then skip('release attribution unavailable in this installation', 1)
  else ok(
    exists (select 1 from followthrough_versions v join public.question_review_events event on event.question_version_id = v.id
      where v.id = nullif(current_setting('followthrough.version'), '')::uuid and event.from_status = 'draft' and event.to_status = 'approved'),
    'the release proceeds directly from draft to eligible without a manual review transition')
end;

select * from finish();
rollback;
