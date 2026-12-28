begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

create view practice_seed as
select i.id as item_id, v.id as version_id, v.prompt, v.answer_config, v.solution,
  v.review_status, link.skill_id
from public.question_items i
join public.question_versions v on v.question_item_id = i.id and v.version_number = 1
join public.question_version_skill_links link on link.question_version_id = v.id and link.relationship_type = 'primary'
where i.item_code like 'Q.G9.PRACTICE.%' and i.retired_at is null
  and v.material_change_note = 'Original Grade 9 starter practice, first release.';

select is((select count(*) from practice_seed), 102::bigint, 'the starter bank has 102 versioned questions');
select is_empty($$
  select s.skill_code from public.curriculum_skills s
  join public.grade9_skill_metadata m on m.curriculum_skill_id = s.id and m.valid_until is null
  join public.curriculum_topics t on t.id = m.curriculum_topic_id and t.is_active
  join public.curriculum_versions cv on cv.id = m.curriculum_version_id and cv.code = 'CAPS-MATH-G9-2026'
  left join practice_seed seed on seed.skill_id = s.id
  where s.is_active
  group by s.skill_code having count(seed.version_id) < 2
$$, 'every active mapped Grade 9 skill has practice');
select is_empty($$
  select seed.version_id from practice_seed seed
  where cardinality(public.validate_learning_answer_config(seed.answer_config)) <> 0
    or nullif(btrim(seed.solution), '') is null
    or not exists (select 1 from public.question_hints hint where hint.question_version_id = seed.version_id)
$$, 'practice questions have a valid answer configuration, explanation and hint');
select is_empty($$
  select seed.version_id from practice_seed seed
  where exists (
    select 1 from public.learning_assessment_definition_questions link
    join public.question_versions exam on exam.id = link.question_version_id
    where regexp_replace(exam.prompt, '[[:space:]]+', ' ', 'g') = regexp_replace(seed.prompt, '[[:space:]]+', ' ', 'g')
  )
$$, 'starter prompts do not repeat formal assessment prompts');
select is_empty($$
  select seed.version_id from practice_seed seed
  where seed.review_status = 'approved' and not exists (
    select 1 from public.independent_practice_pool() pool where pool.version_id = seed.version_id
  )
$$, 'the practice pool serves every approved starter version');
select is_empty($$
  select seed.version_id from practice_seed seed
  where seed.review_status = 'approved' and not exists (
    select 1 from public.question_review_events event
    where event.question_version_id = seed.version_id and event.action = 'approved' and event.reviewer_id is not null
  )
$$, 'approved starter content has an auditable release attribution');

select * from finish();
rollback;
