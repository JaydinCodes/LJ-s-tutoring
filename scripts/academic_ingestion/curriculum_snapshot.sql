-- Read-only CAPS and question-bank metadata export. No learner records, prompts or answer keys.
begin transaction isolation level repeatable read read only;

with active_versions as (
  select c.id, c.code, c.grade, s.id as subject_id, s.name as subject
  from public.curriculum_versions c join public.subjects s on s.id=c.subject_id
  where c.is_active and c.code like 'CAPS-%' and s.name='Mathematics'
    and current_date between c.valid_from and coalesce(c.valid_until,'infinity'::date)
), active_topics as (
  select a.curriculum_version_id as version_id, t.id, t.code, t.name, t.term
  from public.curriculum_topics t join public.curriculum_areas a on a.id=t.curriculum_area_id
  join active_versions v on v.id=a.curriculum_version_id
  where t.is_active and a.is_active
), scoped_skills as (
  select s.id, s.skill_code, s.title, v.id as version_id, v.code as version, v.grade, v.subject,
    t.code as topic_code, coalesce(t.name,s.topic) as topic, coalesce(meta.term,t.term) as term,
    case when t.id is not null then 'mapped' else 'missing_term_topic_placement' end as placement
  from public.curriculum_skills s
  join active_versions v on v.subject_id=s.subject_id and v.grade=s.grade
  left join public.grade9_skill_metadata meta on meta.curriculum_skill_id=s.id
    and current_date between meta.valid_from and coalesce(meta.valid_until,'infinity'::date)
  left join active_topics t on t.id=meta.curriculum_topic_id and t.version_id=v.id
  where s.is_active and s.curriculum='CAPS' and (
    (meta.curriculum_version_id=v.id and t.id is not null)
    or (not exists (select 1 from active_versions other
                    where other.subject_id=v.subject_id and other.grade=v.grade and other.id<>v.id)
        and t.id is null)
  )
), skill_metrics as (
  select s.*,
    (select count(*) from public.skill_prerequisites edge join public.curriculum_skills dependent
      on dependent.id=edge.skill_id and dependent.is_active
      where edge.prerequisite_skill_id=s.id) as direct_dependents,
    exists (select 1 from public.topic_mastery_policy_skills link
      join public.topic_mastery_policies policy on policy.id=link.topic_mastery_policy_id
      join active_topics topic on topic.id=policy.curriculum_topic_id and topic.version_id=s.version_id
      where link.skill_id=s.id and link.is_critical and policy.review_status in ('draft','in_review','approved')) as assessment_critical,
    (select count(distinct definition.id) from public.learning_assessment_definition_questions link
      join public.question_version_skill_links primary_link on primary_link.question_version_id=link.question_version_id
        and primary_link.relationship_type='primary' and primary_link.skill_id=s.id
      join public.learning_assessment_definitions definition on definition.id=link.learning_assessment_definition_id
      where definition.curriculum_version_id=s.version_id and definition.review_status in ('draft','in_review','approved')) as assessment_forms,
    exists(select 1 from public.learning_skill_content content
      where content.curriculum_skill_id=s.id and content.review_status='approved') as studio_lesson,
    (select count(distinct activity.id) from public.learning_activity_templates activity
      where activity.target_skill_id=s.id and activity.curriculum_version_id=s.version_id
        and activity.review_status='approved') as studio_activities
  from scoped_skills s
), bank as (
  select i.item_code, c.code as version, c.grade, c.subject, skill.skill_code,
    v.id as version_id, v.version_number,
    case when i.retired_at is not null then 'retired' else v.review_status::text end as status,
    v.activity_type::text as activity_type, v.cognitive_level::text as cognitive_level, v.difficulty,
    case when v.answer_config ? 'type' or v.answer_config ? 'accepted' or v.answer_config ? 'accepted_answers'
      then cardinality(public.validate_learning_answer_config(v.answer_config))=0 else false end as has_answer,
    nullif(btrim(coalesce(v.solution,'')),'') is not null as has_solution,
    exists(select 1 from public.learning_activity_stage_questions stage_link
      join public.learning_activity_stages stage on stage.id=stage_link.learning_activity_stage_id
      join public.learning_activity_templates activity on activity.id=stage.learning_activity_template_id
      where stage_link.question_version_id=v.id and activity.review_status='approved'
        and activity.curriculum_version_id=c.id) as studio_linked,
    i.source_tier::text as source_tier
  from public.question_items i join active_versions c on c.id=i.curriculum_version_id
  join public.question_versions v on v.question_item_id=i.id
  left join public.question_version_skill_links l on l.question_version_id=v.id and l.relationship_type='primary'
  left join public.curriculum_skills skill on skill.id=l.skill_id and skill.is_active
), latest_bank as (
  select distinct on (version,item_code,status) * from bank
  order by version,item_code,status,version_number desc
)
select jsonb_build_object(
  'schema_version',1,'snapshot_date',current_date,
  'versions',coalesce((select jsonb_agg(to_jsonb(v)-'id'-'subject_id' order by grade,code) from active_versions v),'[]'),
  'topics',coalesce((select jsonb_agg(jsonb_build_object('version',v.code,'grade',v.grade,'subject',v.subject,
    'code',t.code,'topic',t.name,'term',t.term) order by v.code,t.term,t.code)
    from active_topics t join active_versions v on v.id=t.version_id),'[]'),
  'skills',coalesce((select jsonb_agg(to_jsonb(s)-'id'-'version_id' order by version,term,topic,skill_code) from skill_metrics s),'[]'),
  'bank',coalesce((select jsonb_agg(to_jsonb(q)-'version_id' order by version,item_code,status) from latest_bank q),'[]'),
  'existing_item_codes',coalesce((select jsonb_agg(item_code order by item_code) from public.question_items),'[]')
);

rollback;
