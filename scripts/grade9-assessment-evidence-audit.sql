-- Read-only audit of current Grade 9 mappings, authored forms and pinned releases.
-- Run against a migrated local database using psql.
with selected_skills as (
  select distinct metadata.term, skill.id, skill.skill_code, topic.code as topic
  from public.grade9_skill_metadata metadata
  join public.curriculum_versions curriculum on curriculum.id = metadata.curriculum_version_id
    and curriculum.code = 'CAPS-MATH-G9-2026' and curriculum.is_active
  join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id and skill.is_active
  join public.curriculum_topics topic on topic.id = metadata.curriculum_topic_id and topic.is_active
  where current_date between metadata.valid_from and coalesce(metadata.valid_until, 'infinity'::date)
), authored as (
  select distinct link.skill_id, version.id, version.cognitive_level, definition.assessment_type
  from public.learning_assessment_definitions definition
  join public.learning_assessment_definition_questions question on question.learning_assessment_definition_id = definition.id
  join public.question_versions version on version.id = question.question_version_id
  join public.question_version_skill_links link on link.question_version_id = version.id and link.relationship_type = 'primary'
  where definition.review_status <> 'retired'
), released as (
  select distinct question.primary_skill_id as skill_id
  from public.learning_assessment_form_versions form
  join public.learning_assessment_form_questions question on question.learning_assessment_form_version_id = form.id
  join public.learning_assessment_definitions definition on definition.id = form.learning_assessment_definition_id
  where form.review_status = 'approved' and form.retired_at is null and definition.review_status = 'approved'
    and definition.assessment_type in ('endline','mastery_challenge')
)
select skills.term, skills.topic, skills.skill_code,
  count(*) filter (where authored.assessment_type in ('entry_baseline','topic_baseline')) as diagnostic_items,
  count(*) filter (where authored.assessment_type in ('endline','mastery_challenge') and authored.cognitive_level = 'knowledge') as l1,
  count(*) filter (where authored.assessment_type in ('endline','mastery_challenge') and authored.cognitive_level = 'routine') as l2,
  count(*) filter (where authored.assessment_type in ('endline','mastery_challenge') and authored.cognitive_level = 'complex') as l3,
  count(*) filter (where authored.assessment_type in ('endline','mastery_challenge') and authored.cognitive_level = 'problem_solving') as l4,
  bool_or(released.skill_id is not null) as released_topic_evidence
from selected_skills skills
left join authored on authored.skill_id = skills.id
left join released on released.skill_id = skills.id
group by skills.term, skills.topic, skills.skill_code
order by skills.term, skills.topic, skills.skill_code;

-- Compare percentages by mark, not item count. DBE Senior Phase CAPS gives
-- approximately 25/45/20/10 for a formal paper, not for a single skill.
with forms as (
  select definition.code, definition.assessment_type, definition.review_status,
    sum(version.marks) as marks,
    coalesce(sum(version.marks) filter (where version.cognitive_level = 'knowledge'), 0) as l1,
    coalesce(sum(version.marks) filter (where version.cognitive_level = 'routine'), 0) as l2,
    coalesce(sum(version.marks) filter (where version.cognitive_level = 'complex'), 0) as l3,
    coalesce(sum(version.marks) filter (where version.cognitive_level = 'problem_solving'), 0) as l4
  from public.learning_assessment_definitions definition
  join public.curriculum_versions curriculum on curriculum.id = definition.curriculum_version_id
    and curriculum.code = 'CAPS-MATH-G9-2026'
  join public.learning_assessment_definition_questions question on question.learning_assessment_definition_id = definition.id
  join public.question_versions version on version.id = question.question_version_id
  where definition.review_status <> 'retired'
  group by definition.id
)
select code, assessment_type, review_status, marks, round(100 * l1 / marks, 1) as l1_pct,
  round(100 * l2 / marks, 1) as l2_pct, round(100 * l3 / marks, 1) as l3_pct, round(100 * l4 / marks, 1) as l4_pct
from forms order by code;
