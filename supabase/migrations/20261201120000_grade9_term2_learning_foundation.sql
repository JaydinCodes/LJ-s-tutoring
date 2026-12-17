-- Project Odysseus: Grade 9 Term 2 learning foundation & multi-term journey support.
--
-- Aligns Grade 9 Term 2 to the South African DBE CAPS / 2026 ATP sequence:
--   1. Algebraic Expressions (ALGEBRAIC-EXPRESSIONS)
--   2. Algebraic Equations (ALGEBRAIC-EQUATIONS)
--   3. Functions and Relationships (FUNCTIONS-RELATIONSHIPS)
--
-- This extends the existing CAPS-MATH-G9-2026 curriculum version, skill graph,
-- mastery-policy engine, and formal-assessment engine without creating a second
-- learning system. All new skills/question types remain teacher_review, and all
-- new mastery policies and formal assessment definitions remain drafts. No new
-- learner-facing Grade 9 Term 2 content is published by this migration.

-- 1. Complete the Grade 9 Term 2 topic definitions under CAPS-MATH-G9-2026.
insert into public.curriculum_topics (curriculum_area_id, code, name, description, term, display_order)
select area.id, seed.code, seed.name, seed.description, 2::smallint, seed.display_order
from public.curriculum_areas area
join public.curriculum_versions version on version.id = area.curriculum_version_id
join (values
  ('PATTERNS-ALGEBRA', 'ALGEBRAIC-EXPRESSIONS', 'Algebraic Expressions', 'Use algebraic language, expand products, factorise expressions and simplify algebraic fractions.', 1),
  ('PATTERNS-ALGEBRA', 'ALGEBRAIC-EQUATIONS', 'Algebraic Equations', 'Solve linear equations with brackets or fractions, factorised equations and simple exponential equations.', 2),
  ('FUNCTIONS-GRAPHS', 'FUNCTIONS-RELATIONSHIPS', 'Functions and Relationships', 'Determine inputs, outputs and rules across flow diagrams, tables, formulae, equations and graphs.', 3)
) as seed(area_code, code, name, description, display_order) on seed.area_code = area.code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_area_id, code) do update
set name = excluded.name,
    description = excluded.description,
    term = excluded.term,
    display_order = excluded.display_order,
    updated_at = now();

-- 2. Add the missing atomic Grade 9 Term 2 skills (exponential equations and
-- Functions & Relationships) alongside the 16 already-seeded G9.ALG.* and
-- G9.EQN.* skills. All remain in teacher_review until reviewed.
with term2_new_skills(topic_code, skill_code, strand, topic, title, description, cognitive_level, representation) as (
  values
    ('ALGEBRAIC-EQUATIONS', 'G9.EQN.EXPONENTIAL', 'Patterns, Functions and Algebra', 'Algebraic Equations', 'Simple exponential equations', 'Solve simple exponential equations by expressing both sides with a common base and applying exponent laws.', 'procedure', 'symbolic'),
    ('FUNCTIONS-RELATIONSHIPS', 'G9.FUNC.INPUT_OUTPUT', 'Functions and Graphs', 'Functions and Relationships', 'Input and output values', 'Determine input values, output values or missing entries using flow diagrams, tables, formulae and equations.', 'procedure', 'table'),
    ('FUNCTIONS-RELATIONSHIPS', 'G9.FUNC.RULE_FROM_TABLE', 'Functions and Graphs', 'Functions and Relationships', 'Determine a functional rule', 'Find and verify an algebraic rule or formula from a flow diagram or table of input-output values.', 'application', 'table'),
    ('FUNCTIONS-RELATIONSHIPS', 'G9.FUNC.EQUIVALENT_FORMS', 'Functions and Graphs', 'Functions and Relationships', 'Equivalent representations', 'Interpret and justify the equivalence of verbal descriptions, flow diagrams, tables, formulae, equations and graphs.', 'reasoning', 'mixed')
), inserted as (
  insert into public.curriculum_skills (subject_id, grade, curriculum, strand, topic, skill_code, title, description, cognitive_level, review_status)
  select subject.id, 'Grade 9', 'CAPS', term2_new_skills.strand, term2_new_skills.topic, term2_new_skills.skill_code,
    term2_new_skills.title, term2_new_skills.description, term2_new_skills.cognitive_level, 'teacher_review'
  from term2_new_skills
  join public.subjects subject on subject.name = 'Mathematics' and subject.grade = 'Grade 9' and subject.curriculum = 'CAPS'
  on conflict (skill_code) do update set
    strand = excluded.strand,
    topic = excluded.topic,
    title = excluded.title,
    description = excluded.description,
    cognitive_level = excluded.cognitive_level,
    updated_at = now()
  returning id, skill_code, title, description, cognitive_level
)
insert into public.curriculum_question_types (skill_id, question_type_code, title, description, representation, cognitive_demand, source_reference, review_status)
select inserted.id, inserted.skill_code || '-FORM', inserted.title || ' question family', inserted.description,
  term2_new_skills.representation,
  case when inserted.cognitive_level = 'reasoning' then 'reasoning'
       when inserted.cognitive_level = 'application' then 'application'
       else 'procedure' end,
  'Project Odysseus Grade 9 Term 2 curriculum foundation; teacher verification required.', 'teacher_review'
from inserted
join term2_new_skills using (skill_code)
on conflict (question_type_code) do update set
  title = excluded.title,
  description = excluded.description,
  representation = excluded.representation,
  cognitive_demand = excluded.cognitive_demand,
  source_reference = excluded.source_reference,
  updated_at = now();

-- Ensure every active already-seeded Term 2 skill (G9.ALG.* and G9.EQN.*) also has a
-- matching review-gated question-type evidence stream.
insert into public.curriculum_question_types (skill_id, question_type_code, title, description, representation, cognitive_demand, source_reference, review_status)
select skill.id, skill.skill_code || '-FORM', skill.title || ' question family', coalesce(skill.description, skill.title),
  'symbolic',
  case when skill.skill_code in ('G9.ALG.EXPAND.BINOMIAL', 'G9.ALG.EXPAND.BINOMIAL_SQUARE', 'G9.ALG.FACTOR.DOTS', 'G9.ALG.FACTOR.TRINOMIAL', 'G9.ALG.FRACTIONS.SIMPLIFY', 'G9.EQN.FRACTIONS', 'G9.EQN.FACTORISED') then 'reasoning'
       else 'procedure' end,
  'Project Odysseus Grade 9 Term 2 curriculum foundation; teacher verification required.', 'teacher_review'
from public.curriculum_skills skill
where skill.grade = 'Grade 9'
  and skill.is_active
  and (skill.skill_code like 'G9.ALG.%' or skill.skill_code like 'G9.EQN.%')
on conflict (question_type_code) do nothing;

-- 3. Replace the three softly-retired pilot skills in grade9_skill_metadata with
--    their canonical active replacements from 20260826123020, and map the four
--    new Term 2 skills under CAPS-MATH-G9-2026 so every Term 2 skill is active.
delete from public.grade9_skill_metadata metadata
using public.curriculum_skills skill, public.curriculum_versions version
where metadata.curriculum_skill_id = skill.id
  and metadata.curriculum_version_id = version.id
  and version.code = 'CAPS-MATH-G9-2026'
  and metadata.term = 2
  and skill.skill_code in ('G9.ALG.SUBSTITUTE', 'G9.ALG.SQUARE.BINOMIAL', 'G9.EQN.LINEAR');

insert into public.grade9_skill_metadata (curriculum_skill_id, curriculum_version_id, curriculum_topic_id, term, valid_from, display_order)
select skill.id, version.id, topic.id, 2::smallint, date '2026-01-01', seed.display_order
from public.curriculum_versions version
join public.curriculum_areas area on area.curriculum_version_id = version.id
join public.curriculum_topics topic on topic.curriculum_area_id = area.id
join (values
  ('ALGEBRAIC-EXPRESSIONS', 'G9.ALG.SUBSTITUTION', 3),
  ('ALGEBRAIC-EXPRESSIONS', 'G9.ALG.EXPAND.BINOMIAL_SQUARE', 7),
  ('ALGEBRAIC-EQUATIONS', 'G9.EQN.MULTI_STEP', 1),
  ('ALGEBRAIC-EQUATIONS', 'G9.EQN.EXPONENTIAL', 6),
  ('FUNCTIONS-RELATIONSHIPS', 'G9.FUNC.INPUT_OUTPUT', 1),
  ('FUNCTIONS-RELATIONSHIPS', 'G9.FUNC.RULE_FROM_TABLE', 2),
  ('FUNCTIONS-RELATIONSHIPS', 'G9.FUNC.EQUIVALENT_FORMS', 3)
) as seed(topic_code, skill_code, display_order) on seed.topic_code = topic.code
join public.curriculum_skills skill on skill.skill_code = seed.skill_code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_version_id, curriculum_skill_id) do update
set curriculum_topic_id = excluded.curriculum_topic_id,
    term = excluded.term,
    display_order = excluded.display_order;

-- 4. Directional prerequisite graph for Term 2:
--    - Targeted Grade 8 bridges (never a mandatory Grade 8 restart)
--    - Term 1 -> Term 2 continuity links (exponents, linear patterns)
--    - Internal Term 2 teaching dependencies (strictly acyclic DAG)
with links(skill_code, prerequisite_skill_code, strength) as (
  values
    -- Grade 8 bridges -> Algebraic Expressions
    ('G9.ALG.LANGUAGE', 'G8-ALG-LANGUAGE-TERMS', 1.00::numeric),
    ('G9.ALG.LIKE_TERMS', 'G8-ALG-SIMPLIFY-LIKE-TERMS', 1.00::numeric),
    ('G9.ALG.SUBSTITUTION', 'G8-NUM-INTEGERS-OPERATIONS', 0.90::numeric),
    ('G9.ALG.DISTRIBUTIVE', 'G8-NUM-INTEGERS-OPERATIONS', 0.85::numeric),
    ('G9.ALG.EXPAND.MONOMIAL', 'G8-EXP-LAWS-SCI', 0.90::numeric),
    -- Term 1 -> Algebraic Expressions
    ('G9.ALG.EXPAND.MONOMIAL', 'G9-EXP-LAWS-EXTENDED', 0.90::numeric),
    -- Internal Algebraic Expressions factorisation -> fractions links
    ('G9.ALG.FRACTIONS.SIMPLIFY', 'G9.ALG.FACTOR.DOTS', 0.90::numeric),
    ('G9.ALG.FRACTIONS.SIMPLIFY', 'G9.ALG.FACTOR.TRINOMIAL', 0.90::numeric),
    -- Grade 8 bridges -> Algebraic Equations
    ('G9.EQN.MULTI_STEP', 'G8-EQ-LINEAR-INVERSES', 1.00::numeric),
    ('G9.EQN.FRACTIONS', 'G8-NUM-FRACTIONS-OPERATIONS', 0.95::numeric),
    -- Term 1 & Term 2 -> Algebraic Equations
    ('G9.EQN.FACTORISED', 'G9.ALG.FACTOR.TRINOMIAL', 0.95::numeric),
    ('G9.EQN.EXPONENTIAL', 'G9.EQN.MULTI_STEP', 0.90::numeric),
    ('G9.EQN.EXPONENTIAL', 'G9-EXP-LAWS-EXTENDED', 1.00::numeric),
    ('G9.EQN.EXPONENTIAL', 'G9-EXP-NEGATIVE-SCI', 0.90::numeric),
    -- Grade 8 bridges & Term 1 -> Functions and Relationships
    ('G9.FUNC.INPUT_OUTPUT', 'G8-FUNC-INPUT-OUTPUT', 1.00::numeric),
    ('G9.FUNC.INPUT_OUTPUT', 'G9.ALG.SUBSTITUTION', 0.90::numeric),
    ('G9.FUNC.RULE_FROM_TABLE', 'G9.FUNC.INPUT_OUTPUT', 1.00::numeric),
    ('G9.FUNC.RULE_FROM_TABLE', 'G8-PAT-REPRESENT-RULE', 0.90::numeric),
    ('G9.FUNC.RULE_FROM_TABLE', 'G9-PAT-GENERAL-RULE', 0.90::numeric),
    ('G9.FUNC.EQUIVALENT_FORMS', 'G9.FUNC.RULE_FROM_TABLE', 1.00::numeric),
    ('G9.FUNC.EQUIVALENT_FORMS', 'G8-GRAPH-PLOT-ORDERED-PAIRS', 0.85::numeric)
)
insert into public.skill_prerequisites (skill_id, prerequisite_skill_id, strength)
select skill.id, prerequisite.id, links.strength
from links
join public.curriculum_skills skill on skill.skill_code = links.skill_code
join public.curriculum_skills prerequisite on prerequisite.skill_code = links.prerequisite_skill_code
on conflict (skill_id, prerequisite_skill_id) do update set strength = excluded.strength;

-- 5. Term 2 misconceptions extending the six already seeded in 20260826120612.
insert into public.misconceptions (skill_id, code, name, description, diagnostic_notes, default_intervention_type)
select skill.id, seed.code, seed.name, seed.description, seed.notes, seed.intervention::public.intervention_type
from public.curriculum_skills skill
join (values
  ('G9.ALG.EXPAND.BINOMIAL_SQUARE', 'BINOMIAL_SQUARE_OMITS_MIDDLE_TERM', 'Middle term omitted when squaring a binomial', 'Squares each term separately and writes (a + b)² as a² + b² without the 2ab middle term.', 'Rewrite (a + b)² as (a + b)(a + b) and use an area model.', 'contrasting_examples'),
  ('G9.ALG.FRACTIONS.SIMPLIFY', 'ALGEBRAIC_FRACTION_TERM_CANCELLATION', 'Cancelling addends instead of factors', 'Cancels a single term across a sum or difference in a numerator or denominator without factorising first.', 'Contrast (2x + 4)/2 with a numeric check using x = 3.', 'error_analysis'),
  ('G9.EQN.FRACTIONS', 'EQUATION_FRACTION_PARTIAL_LCD', 'Partial LCD multiplication in fractional equations', 'Multiplies only the fraction terms by the lowest common denominator and leaves integer terms unchanged.', 'Require every term on both sides to be multiplied by the LCD.', 'worked_example'),
  ('G9.EQN.EXPONENTIAL', 'EXPONENTIAL_EQUATION_DIVIDES_BY_BASE', 'Dividing by base in an exponential equation', 'Treats a^x = b as a·x = b and divides by the base instead of expressing both sides with an equal base.', 'Contrast 2^x = 8 with 2x = 8.', 'contrasting_examples'),
  ('G9.FUNC.INPUT_OUTPUT', 'FUNCTION_INPUT_OUTPUT_REVERSED', 'Input and output roles reversed', 'Substitutes a given output value into the input variable instead of solving for the input.', 'Label the input and output columns explicitly before substituting.', 'guided_practice'),
  ('G9.FUNC.RULE_FROM_TABLE', 'FUNCTION_RULE_CONSTANT_ONLY', 'Rule fit to one row only', 'Guesses a rule that matches the first table entry without checking whether the constant rate of change holds for every pair.', 'Require testing the proposed rule on at least three table pairs.', 'error_analysis'),
  ('G9.FUNC.EQUIVALENT_FORMS', 'FUNCTION_REPRESENTATION_MISMATCH', 'Inconsistent representation matching', 'Matches a formula, table or graph by a single superficial number instead of verifying matching ordered pairs.', 'Generate two ordered pairs from each form and compare.', 'representation_translation')
) as seed(skill_code, code, name, description, notes, intervention) on seed.skill_code = skill.skill_code
on conflict (skill_id, code) do nothing;

-- 6. Draft pilot topic mastery policies for the three Grade 9 Term 2 topics.
--    All policies remain draft-only until reviewed and approved by a content
--    administrator. Thresholds mirror the Term 1 pilot defaults.
insert into public.topic_mastery_policies (
  curriculum_topic_id, code, version, name, overall_achievement_threshold,
  critical_skill_coverage_threshold, minimum_reasoning_evidence_count,
  minimum_reasoning_achievement_threshold, strong_baseline_threshold,
  requires_mastery_challenge, formal_scored_attempts_per_question,
  practice_attempts_per_question, allow_qualifying_assignment_evidence
)
select topic.id, seed.code, 1, seed.name, 80, 100, 2, 80, 90, true, 1, 3, false
from public.curriculum_topics topic
join public.curriculum_areas area on area.id = topic.curriculum_area_id
join public.curriculum_versions version on version.id = area.curriculum_version_id
join (values
  ('ALGEBRAIC-EXPRESSIONS', 'G9-T2-ALG-EXPR-MASTERY', 'Grade 9 Term 2 Algebraic Expressions pilot policy'),
  ('ALGEBRAIC-EQUATIONS', 'G9-T2-ALG-EQN-MASTERY', 'Grade 9 Term 2 Algebraic Equations pilot policy'),
  ('FUNCTIONS-RELATIONSHIPS', 'G9-T2-FUNC-MASTERY', 'Grade 9 Term 2 Functions and Relationships pilot policy')
) as seed(topic_code, code, name) on seed.topic_code = topic.code
where version.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_topic_id, code, version) do nothing;

insert into public.topic_mastery_policy_skills (topic_mastery_policy_id, skill_id, is_essential, is_critical, requires_reasoning_evidence)
select policy.id, skill.id, seed.is_essential, seed.is_critical, seed.requires_reasoning_evidence
from public.topic_mastery_policies policy
join (values
  -- Algebraic Expressions (11 essential skills; 4 critical capstone skills keep
  -- independent formal forms balanced at 4 samples per critical skill).
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.LANGUAGE', true, false, false),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.LIKE_TERMS', true, false, false),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.SUBSTITUTION', true, false, false),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.DISTRIBUTIVE', true, true, false),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.EXPAND.MONOMIAL', true, false, false),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.EXPAND.BINOMIAL', true, true, true),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.EXPAND.BINOMIAL_SQUARE', true, false, true),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.FACTOR.COMMON', true, true, false),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.FACTOR.DOTS', true, true, true),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.FACTOR.TRINOMIAL', true, false, true),
  ('G9-T2-ALG-EXPR-MASTERY', 'G9.ALG.FRACTIONS.SIMPLIFY', true, false, true),
  -- Algebraic Equations (6 essential skills; 4 critical skills).
  ('G9-T2-ALG-EQN-MASTERY', 'G9.EQN.MULTI_STEP', true, true, false),
  ('G9-T2-ALG-EQN-MASTERY', 'G9.EQN.BRACKETS', true, true, false),
  ('G9-T2-ALG-EQN-MASTERY', 'G9.EQN.FRACTIONS', true, true, true),
  ('G9-T2-ALG-EQN-MASTERY', 'G9.EQN.ZERO_PRODUCT', true, false, false),
  ('G9-T2-ALG-EQN-MASTERY', 'G9.EQN.FACTORISED', true, true, true),
  ('G9-T2-ALG-EQN-MASTERY', 'G9.EQN.EXPONENTIAL', true, false, true),
  -- Functions and Relationships (3 essential skills; all 3 critical).
  ('G9-T2-FUNC-MASTERY', 'G9.FUNC.INPUT_OUTPUT', true, true, false),
  ('G9-T2-FUNC-MASTERY', 'G9.FUNC.RULE_FROM_TABLE', true, true, true),
  ('G9-T2-FUNC-MASTERY', 'G9.FUNC.EQUIVALENT_FORMS', true, true, true)
) as seed(policy_code, skill_code, is_essential, is_critical, requires_reasoning_evidence) on seed.policy_code = policy.code
join public.curriculum_skills skill on skill.skill_code = seed.skill_code
on conflict (topic_mastery_policy_id, skill_id) do update set
  is_essential = excluded.is_essential,
  is_critical = excluded.is_critical,
  requires_reasoning_evidence = excluded.requires_reasoning_evidence;

-- 7. Add explicit term metadata to formal assessment definitions so entry
--    baselines (which have no single topic) and topic forms can be scoped
--    cleanly per term.
alter table public.learning_assessment_definitions
  add column if not exists term smallint check (term between 1 and 4);

update public.learning_assessment_definitions definition
set term = topic.term
from public.curriculum_topics topic
where definition.curriculum_topic_id = topic.id
  and definition.term is null;

update public.learning_assessment_definitions
set term = 1
where term is null and code like 'G9-T1-%';

update public.learning_assessment_definitions
set term = 2
where term is null and code like 'G9-T2-%';

-- Seed the 13 draft Grade 9 Term 2 formal assessment definitions:
--   1 entry baseline + 3 topics × (topic baseline, endline, mastery challenge,
--   independent reassessment Form B). All remain drafts with no questions yet.
insert into public.learning_assessment_definitions (
  curriculum_version_id, curriculum_topic_id, topic_mastery_policy_id, code, form_code,
  name, assessment_type, description, duration_minutes, scored_attempts_per_question, term
)
select version.id, null, null, 'G9-T2-ENTRY-BASELINE-A', 'A', 'Grade 9 Term 2 entry baseline — Form A',
  'entry_baseline', 'Balanced diagnostic across the reviewed Grade 9 Term 2 skill map.', 20, 1, 2::smallint
from public.curriculum_versions version where version.code = 'CAPS-MATH-G9-2026'
on conflict (code) do nothing;

insert into public.learning_assessment_definitions (
  curriculum_version_id, curriculum_topic_id, topic_mastery_policy_id, code, form_code,
  name, assessment_type, description, duration_minutes, scored_attempts_per_question, term
)
select version.id, topic.id, policy.id,
  policy.code || '-' || suffix.code, 'A', topic.name || ' — ' || suffix.name || ' Form A',
  suffix.assessment_type, suffix.description, suffix.duration_minutes, 1, 2::smallint
from public.curriculum_versions version
join public.curriculum_areas area on area.curriculum_version_id = version.id
join public.curriculum_topics topic on topic.curriculum_area_id = area.id
join public.topic_mastery_policies policy on policy.curriculum_topic_id = topic.id
cross join (values
  ('TOPIC-BASELINE', 'topic baseline', 'topic_baseline', 'Short diagnostic before independent study or targeted support.', 12::smallint),
  ('ENDLINE', 'endline', 'endline', 'Independent coverage check after learning activity and remediation.', 20::smallint),
  ('MASTERY-CHALLENGE', 'mastery challenge', 'mastery_challenge', 'Independent challenge that samples critical skills and mathematical reasoning.', 15::smallint)
) as suffix(code, name, assessment_type, description, duration_minutes)
where version.code = 'CAPS-MATH-G9-2026'
  and policy.code in ('G9-T2-ALG-EXPR-MASTERY', 'G9-T2-ALG-EQN-MASTERY', 'G9-T2-FUNC-MASTERY')
on conflict (code) do nothing;

insert into public.learning_assessment_definitions (
  curriculum_version_id, curriculum_topic_id, topic_mastery_policy_id, code, form_code, name,
  assessment_type, assessment_route, reassessment_of_definition_id, description,
  duration_minutes, scored_attempts_per_question, term
)
select d.curriculum_version_id, d.curriculum_topic_id, d.topic_mastery_policy_id,
  replace(d.code, '-ENDLINE', '-ENDLINE-REASSESSMENT-B'), 'B',
  replace(d.name, 'endline Form A', 'endline reassessment — Form B'), 'endline', 'reassessment', d.id,
  'Independent authorised reassessment form. It is available only after a controlled administrator authorisation.',
  d.duration_minutes, 1, 2::smallint
from public.learning_assessment_definitions d
where d.code in (
  'G9-T2-ALG-EXPR-MASTERY-ENDLINE',
  'G9-T2-ALG-EQN-MASTERY-ENDLINE',
  'G9-T2-FUNC-MASTERY-ENDLINE'
)
on conflict (code) do nothing;

-- 8. Extend existing learner-safe read RPCs with additive term metadata while
--    keeping all existing fields, filters and authorization guards intact.
create or replace function public.get_my_available_learning_assessments()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if public.current_profile_role() <> 'student' or public.current_student_id() is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'definitionId', definition.id, 'formVersionId', form.id, 'name', definition.name,
      'assessmentType', definition.assessment_type, 'topicCode', topic.code, 'topicName', topic.name,
      'term', coalesce(topic.term, definition.term, 1),
      'durationMinutes', form.duration_minutes, 'questionCount', form.blueprint_snapshot->>'questionCount',
      'eligibilityReason', eligibility.payload->>'reasonCode'
    ) order by coalesce(topic.term, definition.term, 1), topic.display_order nulls first, definition.name)
    from public.learning_assessment_form_versions form
    join public.learning_assessment_definitions definition on definition.id = form.learning_assessment_definition_id
    left join public.curriculum_topics topic on topic.id = definition.curriculum_topic_id
    cross join lateral (select public.learning_assessment_eligibility(public.current_student_id(), definition.id) as payload) eligibility
    where form.review_status = 'approved' and form.retired_at is null and definition.review_status = 'approved'
      and (form.topic_mastery_policy_id is null or exists (select 1 from public.topic_mastery_policies policy where policy.id = form.topic_mastery_policy_id and policy.review_status = 'approved'))
      and coalesce((eligibility.payload->>'eligible')::boolean, false)
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_my_grade9_learning_catalogue()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_profile_role() <> 'student' then raise exception 'not_authorized' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'topicCode', topic.code, 'topicName', topic.name, 'topicDescription', topic.description,
      'areaName', area.name, 'term', topic.term, 'skills', coalesce((select jsonb_agg(jsonb_build_object(
        'skillCode', skill.skill_code, 'skillName', skill.title, 'skillDescription', skill.description,
        'activityCode', activity.code, 'hasExplanation', content.id is not null
      ) order by metadata.display_order, skill.skill_code)
      from public.grade9_skill_metadata metadata
      join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id and skill.is_active
      left join lateral (
        select template.code from public.learning_activity_templates template
        where template.target_skill_id = skill.id and template.review_status = 'approved'
          and not exists (select 1 from public.learning_activity_stage_questions link join public.learning_activity_stages stage on stage.id = link.learning_activity_stage_id join public.question_versions version on version.id = link.question_version_id join public.question_items item on item.id = version.question_item_id where stage.learning_activity_template_id = template.id and (version.review_status <> 'approved' or item.retired_at is not null))
        order by template.code limit 1
      ) activity on true
      left join public.learning_skill_content content on content.curriculum_skill_id = skill.id and content.review_status = 'approved'
      where metadata.curriculum_topic_id = topic.id and metadata.valid_until is null and (activity.code is not null or content.id is not null)
      ), '[]'::jsonb)
    ) order by coalesce(topic.term, 99), area.display_order, topic.display_order)
    from public.curriculum_versions curriculum
    join public.curriculum_areas area on area.curriculum_version_id = curriculum.id and area.is_active
    join public.curriculum_topics topic on topic.curriculum_area_id = area.id and topic.is_active
    where curriculum.code = 'CAPS-MATH-G9-2026' and curriculum.is_active
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_my_grade9_learning_topic(p_topic_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_profile_role() <> 'student' then raise exception 'not_authorized' using errcode = '42501'; end if;
  return (
    select jsonb_build_object(
      'topicCode', topic.code, 'topicName', topic.name, 'topicDescription', topic.description,
      'areaName', area.name, 'term', topic.term,
      'skills', coalesce((select jsonb_agg(jsonb_build_object(
        'skillCode', skill.skill_code, 'skillName', skill.title, 'skillDescription', skill.description,
        'activityCode', activity.code, 'activityName', activity.title,
        'content', case when content.id is null then null else jsonb_build_object(
          'title', content.title, 'learningObjective', content.learning_objective, 'explanation', content.explanation,
          'workedExample', content.worked_example, 'commonMisconception', content.common_misconception,
          'videoUrl', content.video_url, 'worksheetUrl', content.worksheet_url, 'worksheetPermissionNote', content.worksheet_permission_note) end
      ) order by metadata.display_order, skill.skill_code)
      from public.grade9_skill_metadata metadata
      join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id and skill.is_active
      left join lateral (select template.code, template.title from public.learning_activity_templates template where template.target_skill_id = skill.id and template.review_status = 'approved' and not exists (select 1 from public.learning_activity_stage_questions link join public.learning_activity_stages stage on stage.id = link.learning_activity_stage_id join public.question_versions version on version.id = link.question_version_id join public.question_items item on item.id = version.question_item_id where stage.learning_activity_template_id = template.id and (version.review_status <> 'approved' or item.retired_at is not null)) order by template.code limit 1) activity on true
      left join public.learning_skill_content content on content.curriculum_skill_id = skill.id and content.review_status = 'approved'
      where metadata.curriculum_topic_id = topic.id and metadata.valid_until is null and (activity.code is not null or content.id is not null)
      ), '[]'::jsonb)
    )
    from public.curriculum_topics topic join public.curriculum_areas area on area.id = topic.curriculum_area_id join public.curriculum_versions curriculum on curriculum.id = area.curriculum_version_id
    where topic.code = p_topic_code and curriculum.code = 'CAPS-MATH-G9-2026' and curriculum.is_active and topic.is_active
  );
end;
$$;

-- 9. Multi-term Grade 9 learner journey, topic map, context, and readiness RPCs.
--    Existing Term 1 RPC signatures remain intact for backwards compatibility.
create or replace function public.set_my_grade9_learning_context(
  p_topic_code text,
  p_focus_skill_code text default null,
  p_origin_topic_code text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_student_id uuid := public.current_student_id();
  v_topic_id uuid;
  v_focus_skill_id uuid;
  v_origin_topic_id uuid;
begin
  if public.current_profile_role() <> 'student' or v_student_id is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  select topic.id into v_topic_id
  from public.curriculum_topics topic
  join public.curriculum_areas area on area.id = topic.curriculum_area_id
  join public.curriculum_versions version on version.id = area.curriculum_version_id and version.code = 'CAPS-MATH-G9-2026' and version.is_active
  join public.grade9_skill_metadata metadata on metadata.curriculum_topic_id = topic.id and metadata.valid_until is null
  where topic.code = p_topic_code and topic.is_active
  limit 1;
  if v_topic_id is null then raise exception 'grade9_topic_not_found' using errcode = 'P0002'; end if;

  if nullif(btrim(coalesce(p_focus_skill_code, '')), '') is not null then
    select skill.id into v_focus_skill_id from public.curriculum_skills skill where skill.skill_code = p_focus_skill_code;
    if v_focus_skill_id is null then raise exception 'learning_focus_skill_not_found' using errcode = 'P0002'; end if;
  end if;

  if nullif(btrim(coalesce(p_origin_topic_code, '')), '') is not null then
    select topic.id into v_origin_topic_id from public.curriculum_topics topic where topic.code = p_origin_topic_code;
    if v_origin_topic_id is null then raise exception 'learning_origin_topic_not_found' using errcode = 'P0002'; end if;
  end if;

  insert into public.student_learning_journey_context(student_id, selected_topic_id, focus_skill_id, origin_topic_id)
  values(v_student_id, v_topic_id, v_focus_skill_id, coalesce(v_origin_topic_id, v_topic_id))
  on conflict (student_id) do update set
    selected_topic_id = excluded.selected_topic_id,
    focus_skill_id = excluded.focus_skill_id,
    origin_topic_id = excluded.origin_topic_id,
    updated_at = now();
end;
$$;

create or replace function public.get_my_grade9_topic_learning_map(p_topic_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_student_id uuid := public.current_student_id();
  v_topic public.curriculum_topics;
  v_available_assessments jsonb := '[]'::jsonb;
begin
  if public.current_profile_role() <> 'student' or v_student_id is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  select topic.* into v_topic
  from public.curriculum_topics topic
  join public.curriculum_areas area on area.id = topic.curriculum_area_id
  join public.curriculum_versions version on version.id = area.curriculum_version_id
    and version.code = 'CAPS-MATH-G9-2026'
    and version.is_active
  join public.grade9_skill_metadata metadata
    on metadata.curriculum_topic_id = topic.id
   and metadata.valid_until is null
  where topic.code = p_topic_code
    and topic.is_active
  limit 1;

  if v_topic.id is null then
    raise exception 'grade9_topic_not_found' using errcode = 'P0002';
  end if;

  v_available_assessments := public.get_my_available_learning_assessments();

  return jsonb_build_object(
    'topicCode', v_topic.code,
    'topicName', v_topic.name,
    'term', v_topic.term,
    'skills', coalesce((
      select jsonb_agg(jsonb_build_object(
        'skillCode', skill.skill_code,
        'skillName', skill.title,
        'skillDescription', skill.description,
        'lessonAvailable', content.id is not null,
        'activityCode', activity.code,
        'practiceStatus', coalesce(progress.status, 'not_started'),
        'practiceAttempted', exists (
          select 1
          from public.learning_attempts attempt
          join public.learning_activity_stage_questions question_link
            on question_link.question_version_id = attempt.question_version_id
          join public.learning_activity_stages stage
            on stage.id = question_link.learning_activity_stage_id
          where attempt.student_id = v_student_id
            and stage.learning_activity_template_id = activity.id
        ),
        'skillEvidenceState', mastery.state,
        'skillEvidenceAt', mastery.determined_at
      ) order by metadata.display_order, skill.skill_code)
      from public.grade9_skill_metadata metadata
      join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id
      left join public.learning_skill_content content
        on content.curriculum_skill_id = skill.id
       and content.review_status = 'approved'
      left join lateral (
        select template.id, template.code
        from public.learning_activity_templates template
        where template.target_skill_id = skill.id
          and template.review_status = 'approved'
          and not exists (
            select 1
            from public.learning_activity_stage_questions question_link
            join public.learning_activity_stages stage
              on stage.id = question_link.learning_activity_stage_id
            join public.question_versions version
              on version.id = question_link.question_version_id
            join public.question_items item on item.id = version.question_item_id
            where stage.learning_activity_template_id = template.id
              and (version.review_status <> 'approved' or item.retired_at is not null)
          )
        order by template.code
        limit 1
      ) activity on true
      left join public.learner_activity_progress progress
        on progress.learning_activity_template_id = activity.id
       and progress.student_id = v_student_id
      left join lateral (
        select evaluation.state, evaluation.determined_at
        from public.skill_mastery_evaluations evaluation
        where evaluation.student_id = v_student_id
          and evaluation.skill_id = skill.id
        order by evaluation.determined_at desc, evaluation.id desc
        limit 1
      ) mastery on true
      where metadata.curriculum_topic_id = v_topic.id
        and metadata.term = v_topic.term
        and metadata.valid_until is null
    ), '[]'::jsonb),
    'baseline', jsonb_build_object(
      'status', case
        when exists (
          select 1 from public.learning_assessment_sessions session
          where session.student_id = v_student_id
            and session.curriculum_topic_id = v_topic.id
            and session.assessment_type = 'topic_baseline'
            and session.status = 'in_progress'
        ) then 'in_progress'
        when exists (
          select 1 from public.learning_assessment_sessions session
          where session.student_id = v_student_id
            and session.curriculum_topic_id = v_topic.id
            and session.assessment_type = 'topic_baseline'
            and session.status in ('submitted', 'timed_out')
        ) then 'completed'
        when exists (
          select 1 from jsonb_array_elements(v_available_assessments) assessment
          where assessment->>'topicCode' = v_topic.code
            and assessment->>'assessmentType' = 'topic_baseline'
        ) then 'available'
        else 'unavailable'
      end
    ),
    'endline', jsonb_build_object(
      'status', case
        when exists (
          select 1 from public.learning_assessment_sessions session
          where session.student_id = v_student_id
            and session.curriculum_topic_id = v_topic.id
            and session.assessment_type = 'endline'
            and session.status = 'in_progress'
        ) then 'in_progress'
        when exists (
          select 1 from public.learning_assessment_sessions session
          where session.student_id = v_student_id
            and session.curriculum_topic_id = v_topic.id
            and session.assessment_type = 'endline'
            and session.status in ('submitted', 'timed_out')
        ) then 'completed'
        when exists (
          select 1 from jsonb_array_elements(v_available_assessments) assessment
          where assessment->>'topicCode' = v_topic.code
            and assessment->>'assessmentType' = 'endline'
        ) then 'available'
        else 'unavailable'
      end
    )
  );
end;
$$;

create or replace function public.get_my_grade9_learning_journey(p_term smallint default 1)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_student_id uuid := public.current_student_id();
  v_active_session record;
  v_active_activity record;
  v_selected_topic_code text;
  v_selected_topic_in_term text;
  v_retention jsonb := 'null'::jsonb;
  v_all_assessments jsonb := '[]'::jsonb;
  v_assessments jsonb := '[]'::jsonb;
  v_ola jsonb := 'null'::jsonb;
  v_ola_in_term boolean := false;
  v_topics jsonb := '[]'::jsonb;
  v_available_terms jsonb := '[]'::jsonb;
  v_context jsonb := '{}'::jsonb;
  v_recommendation_reason_codes jsonb := '[]'::jsonb;
  v_last_progress_at timestamptz;
  v_primary jsonb;
  v_selected_baseline jsonb;
begin
  if public.current_profile_role() <> 'student' or v_student_id is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_term is null or p_term not between 1 and 4 then
    raise exception 'invalid_curriculum_term' using errcode = '22023';
  end if;

  -- Active timed formal sessions are always resumable so a server timer is
  -- never hidden if the learner switches terms.
  select session.id, definition.id as definition_id, definition.assessment_type, topic.code as topic_code,
    topic.name as topic_name, session.learner_recommendation
  into v_active_session
  from public.learning_assessment_sessions session
  join public.learning_assessment_definitions definition on definition.id = session.learning_assessment_definition_id
  left join public.curriculum_topics topic on topic.id = session.curriculum_topic_id
  where session.student_id = v_student_id and session.status = 'in_progress'
  order by case when coalesce(topic.term, definition.term, 1) = p_term then 0 else 1 end, session.started_at desc
  limit 1;

  select topic.code into v_selected_topic_code
  from public.student_learning_journey_context context
  join public.curriculum_topics topic on topic.id = context.selected_topic_id
  where context.student_id = v_student_id;

  select topic.code into v_selected_topic_in_term
  from public.student_learning_journey_context context
  join public.curriculum_topics topic on topic.id = context.selected_topic_id
  join public.grade9_skill_metadata metadata on metadata.curriculum_topic_id = topic.id
    and metadata.term = p_term and metadata.valid_until is null
  where context.student_id = v_student_id
  limit 1;

  -- Resume in-progress activity belonging to the requested term (or a Grade 8
  -- bridge activity supporting a selected/origin topic in this term).
  select activity.code, activity.title, activity.description, topic.code as topic_code
  into v_active_activity
  from public.learner_activity_progress progress
  join public.learning_activity_templates activity on activity.id = progress.learning_activity_template_id
  join public.curriculum_skills skill on skill.id = activity.target_skill_id
  left join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id = skill.id
    and metadata.term = p_term and metadata.valid_until is null
  left join public.curriculum_topics topic on topic.id = metadata.curriculum_topic_id
  where progress.student_id = v_student_id and progress.status = 'in_progress'
    and activity.review_status = 'approved'
    and (
      metadata.curriculum_topic_id is not null
      or (skill.grade = 'Grade 8' and (
        v_selected_topic_in_term is not null
        or exists (
          select 1 from public.skill_prerequisites dep
          join public.grade9_skill_metadata target_meta on target_meta.curriculum_skill_id = dep.skill_id
            and target_meta.term = p_term and target_meta.valid_until is null
          where dep.prerequisite_skill_id = skill.id
        )
      ))
    )
  order by case when metadata.curriculum_topic_id is null then 1 else 0 end, progress.started_at desc
  limit 1;

  v_retention := public.get_my_due_learning_retention_step();
  if v_retention <> 'null'::jsonb and nullif(v_retention->>'targetSkillCode', '') is not null then
    if not exists (
      select 1 from public.grade9_skill_metadata metadata
      join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id
      where skill.skill_code = v_retention->>'targetSkillCode'
        and metadata.term = p_term and metadata.valid_until is null
    ) then
      v_retention := 'null'::jsonb;
    end if;
  end if;

  v_all_assessments := public.get_my_available_learning_assessments();
  v_assessments := coalesce((
    select jsonb_agg(item)
    from jsonb_array_elements(v_all_assessments) item
    where coalesce((item->>'term')::smallint, 1) = p_term
  ), '[]'::jsonb);

  v_ola := public.get_my_next_learning_step();
  select coalesce(to_jsonb(array_agg(distinct reason.reason_code order by reason.reason_code) filter (where reason.reason_code is not null)), '[]'::jsonb)
  into v_recommendation_reason_codes
  from public.grade9_learning_recommendations recommendation
  left join public.learning_recommendation_reasons reason on reason.recommendation_id = recommendation.id
  where recommendation.id = (
    select latest.id from public.grade9_learning_recommendations latest
    where latest.student_id = v_student_id and latest.status = 'open'
    order by latest.created_at desc, latest.id desc limit 1
  );

  if v_ola <> 'null'::jsonb and nullif(v_ola->>'targetSkillCode', '') is not null then
    select exists (
      select 1 from public.grade9_skill_metadata metadata
      join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id
      where skill.skill_code = v_ola->>'targetSkillCode'
        and metadata.term = p_term and metadata.valid_until is null
    ) or (
      (v_ola->>'targetSkillCode') like 'G8-%'
      and exists (
        select 1 from public.skill_prerequisites dep
        join public.curriculum_skills prereq on prereq.id = dep.prerequisite_skill_id
        join public.grade9_skill_metadata target_meta on target_meta.curriculum_skill_id = dep.skill_id
          and target_meta.term = p_term and target_meta.valid_until is null
        where prereq.skill_code = v_ola->>'targetSkillCode'
      )
      and (v_selected_topic_in_term is not null or p_term = 1)
    ) into v_ola_in_term;
  end if;

  if v_active_session.id is not null then
    v_primary := jsonb_build_object(
      'action', 'resume_assessment', 'topicCode', v_active_session.topic_code, 'assessmentDefinitionId', v_active_session.definition_id,
      'title', 'Resume your assessment',
      'description', 'Your saved answers and the server timer are waiting for you.',
      'route', '/dashboard/student/learning/assessment/session/' || v_active_session.id::text,
      'reasonCodes', jsonb_build_array('FORMAL_SESSION_IN_PROGRESS')
    );
  elsif v_active_activity.code is not null then
    v_primary := jsonb_build_object(
      'action', 'continue_learning', 'topicCode', coalesce(v_active_activity.topic_code, v_selected_topic_in_term), 'activityCode', v_active_activity.code,
      'title', coalesce(v_active_activity.title, 'Continue your activity'),
      'description', coalesce(v_active_activity.description, 'Pick up the reviewed activity where you left off.'),
      'route', '/dashboard/student/learning/activity/' || v_active_activity.code,
      'reasonCodes', jsonb_build_array('LEARNING_ACTIVITY_IN_PROGRESS')
    );
  elsif v_retention <> 'null'::jsonb and nullif(v_retention->>'activityCode', '') is not null then
    v_primary := jsonb_build_object(
      'action', 'retention_review', 'topicCode', null, 'activityCode', v_retention->>'activityCode',
      'title', coalesce(v_retention->>'name', 'Quick review'),
      'description', coalesce(v_retention->>'learnerReason', 'A short review can help keep this skill fresh.'),
      'route', '/dashboard/student/learning/activity/' || (v_retention->>'activityCode') || '?retentionCheck=' || (v_retention->>'retentionCheckId'),
      'reasonCodes', jsonb_build_array('RETRIEVAL_DUE')
    );
  elsif exists (
    select 1 from jsonb_array_elements(v_assessments) item
    where item->>'assessmentType' in ('entry_baseline', 'topic_baseline')
  ) then
    -- Honour an explicit selected topic baseline in this term before the
    -- cross-topic entry baseline (preserving Sprint 3 visual-QA precedence).
    if v_selected_topic_in_term is not null then
      select item into v_selected_baseline
      from jsonb_array_elements(v_assessments) item
      where item->>'assessmentType' = 'topic_baseline'
        and item->>'topicCode' = v_selected_topic_in_term
      order by item->>'definitionId'
      limit 1;
    end if;

    if v_selected_baseline is not null then
      v_primary := jsonb_build_object(
        'action', 'start_baseline',
        'topicCode', v_selected_baseline->>'topicCode',
        'assessmentDefinitionId', v_selected_baseline->>'definitionId',
        'title', 'Understand your starting point',
        'description', 'Take a short independent baseline so we can recommend the most useful next step.',
        'route', '/dashboard/student/learning/assessment/' || (v_selected_baseline->>'definitionId'),
        'reasonCodes', jsonb_build_array(coalesce(v_selected_baseline->>'eligibilityReason', 'BASELINE_AVAILABLE'))
      );
    else
      select jsonb_build_object(
        'action', 'start_baseline',
        'topicCode', item->>'topicCode', 'assessmentDefinitionId', item->>'definitionId',
        'title', case item->>'assessmentType'
          when 'entry_baseline' then 'Understand your Term ' || p_term::text || ' starting point'
          else 'Understand your starting point' end,
        'description', case item->>'assessmentType'
          when 'entry_baseline' then 'Take a short independent entry baseline so we can recommend a useful Grade 9 Term ' || p_term::text || ' starting point.'
          else 'Take a short independent baseline so we can recommend the most useful next step.' end,
        'route', '/dashboard/student/learning/assessment/' || (item->>'definitionId'),
        'reasonCodes', jsonb_build_array(coalesce(item->>'eligibilityReason', 'ASSESSMENT_AVAILABLE'))
      ) into v_primary
      from jsonb_array_elements(v_assessments) item
      where item->>'assessmentType' in ('entry_baseline', 'topic_baseline')
      order by case item->>'assessmentType' when 'entry_baseline' then 1 else 2 end,
        case when item->>'topicCode' = v_selected_topic_in_term then 0 else 1 end,
        item->>'topicCode'
      limit 1;
    end if;
  elsif exists (
    select 1 from jsonb_array_elements(v_assessments) item
    where item->>'assessmentType' = 'mastery_challenge'
  ) then
    select jsonb_build_object(
      'action', 'start_mastery_challenge', 'topicCode', item->>'topicCode', 'assessmentDefinitionId', item->>'definitionId',
      'title', 'Your mastery challenge is ready',
      'description', 'Your strong baseline has opened an independent mastery challenge.',
      'route', '/dashboard/student/learning/assessment/' || (item->>'definitionId'),
      'reasonCodes', jsonb_build_array(coalesce(item->>'eligibilityReason', 'STRONG_BASELINE_CHALLENGE_AVAILABLE'))
    ) into v_primary
    from jsonb_array_elements(v_assessments) item
    where item->>'assessmentType' = 'mastery_challenge'
    order by case when item->>'topicCode' = v_selected_topic_in_term then 0 else 1 end, item->>'topicCode'
    limit 1;
  elsif v_ola_in_term and nullif(v_ola->>'activityCode', '') is not null then
    v_primary := jsonb_build_object(
      'action', 'continue_learning', 'topicCode', v_selected_topic_in_term, 'activityCode', v_ola->>'activityCode',
      'title', coalesce(v_ola->>'name', 'Continue learning'),
      'description', coalesce(v_ola->>'learnerReason', 'A focused activity is ready for you.'),
      'route', '/dashboard/student/learning/activity/' || (v_ola->>'activityCode'),
      'reasonCodes', coalesce(nullif(v_recommendation_reason_codes, '[]'::jsonb), jsonb_build_array('OLA_RECOMMENDATION'))
    );
  elsif exists (
    select 1 from jsonb_array_elements(v_assessments) item
    where item->>'assessmentType' = 'endline'
  ) then
    select jsonb_build_object(
      'action', 'start_endline', 'topicCode', item->>'topicCode', 'assessmentDefinitionId', item->>'definitionId',
      'title', 'Show what you have learned',
      'description', 'You are ready for an independent endline assessment.',
      'route', '/dashboard/student/learning/assessment/' || (item->>'definitionId'),
      'reasonCodes', jsonb_build_array(coalesce(item->>'eligibilityReason', 'BASELINE_COMPLETE'))
    ) into v_primary
    from jsonb_array_elements(v_assessments) item
    where item->>'assessmentType' = 'endline'
    order by case when item->>'topicCode' = v_selected_topic_in_term then 0 else 1 end, item->>'topicCode'
    limit 1;
  else
    v_primary := jsonb_build_object(
      'action', 'explore_topic', 'topicCode', null,
      'title', 'Choose a Grade 9 topic',
      'description', 'Reviewed learning and assessments will appear here when they are available.',
      'route', '/dashboard/student/learning',
      'reasonCodes', jsonb_build_array('NO_APPROVED_CONTENT')
    );
  end if;

  v_topics := coalesce((
      with term_topics as (
        select distinct topic.id, topic.code, topic.name, topic.description, topic.display_order
        from public.curriculum_topics topic
        join public.curriculum_areas area on area.id = topic.curriculum_area_id
        join public.curriculum_versions version on version.id = area.curriculum_version_id
          and version.code = 'CAPS-MATH-G9-2026' and version.is_active
        join public.grade9_skill_metadata metadata on metadata.curriculum_topic_id = topic.id
          and metadata.term = p_term and metadata.valid_until is null
        where topic.is_active
      ), latest_evaluation as (
        select distinct on (evaluation.curriculum_topic_id) evaluation.curriculum_topic_id, evaluation.status, evaluation.reason_codes, evaluation.determined_at, session.learner_recommendation
        from public.topic_mastery_evaluations evaluation
        join public.learning_assessment_sessions session on session.id = evaluation.assessment_session_id
        where evaluation.student_id = v_student_id
        order by evaluation.curriculum_topic_id, evaluation.determined_at desc, evaluation.id desc
      ), content as (
        select metadata.curriculum_topic_id,
          bool_or(skill_content.id is not null or activity.id is not null) as available
        from public.grade9_skill_metadata metadata
        join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id
        left join public.learning_skill_content skill_content on skill_content.curriculum_skill_id = skill.id and skill_content.review_status = 'approved'
        left join public.learning_activity_templates activity on activity.target_skill_id = skill.id and activity.review_status = 'approved'
        where metadata.term = p_term and metadata.valid_until is null
        group by metadata.curriculum_topic_id
      ), available as (
        select item->>'topicCode' as topic_code, item->>'assessmentType' as assessment_type, item->>'definitionId' as definition_id
        from jsonb_array_elements(v_assessments) item
      )
      select jsonb_agg(jsonb_build_object(
        'topicCode', topic.code, 'topicName', topic.name, 'topicDescription', topic.description,
        'status', case
          when evaluation.status = 'mastered' then 'mastered'
          when exists (select 1 from public.learning_assessment_sessions session where session.student_id = v_student_id and session.curriculum_topic_id = topic.id and session.status = 'in_progress') then 'assessment_in_progress'
          when exists (select 1 from available where topic_code = topic.code and assessment_type = 'mastery_challenge') then 'mastery_challenge_available'
          when exists (select 1 from available where topic_code = topic.code and assessment_type = 'endline') then 'ready_for_endline'
          when exists (select 1 from available where topic_code = topic.code and assessment_type = 'topic_baseline') then 'baseline_available'
          when evaluation.status in ('evidence_incomplete', 'not_yet_mastered') then 'learning_in_progress'
          when exists (
            select 1 from public.learner_activity_progress progress
            join public.learning_activity_templates activity on activity.id = progress.learning_activity_template_id
            join public.grade9_skill_metadata activity_metadata on activity_metadata.curriculum_skill_id = activity.target_skill_id
              and activity_metadata.term = p_term and activity_metadata.valid_until is null
            where progress.student_id = v_student_id and progress.status = 'in_progress'
              and activity_metadata.curriculum_topic_id = topic.id
          ) then 'learning_in_progress'
          when coalesce(content.available, false) then 'not_started'
          else 'content_unavailable' end,
        'topicMasteryStatus', evaluation.status,
        'reasonCodes', coalesce(to_jsonb(evaluation.reason_codes), '[]'::jsonb),
        'lastUpdatedAt', evaluation.determined_at,
        'contentAvailable', coalesce(content.available, false),
        'availableAssessmentTypes', coalesce((select jsonb_agg(available.assessment_type order by available.assessment_type) from available where available.topic_code = topic.code), '[]'::jsonb),
        'focusSkillCode', evaluation.learner_recommendation->>'focusSkillCode'
      ) order by topic.display_order, topic.code)
      from term_topics topic
      left join latest_evaluation evaluation on evaluation.curriculum_topic_id = topic.id
      left join content on content.curriculum_topic_id = topic.id
    ), '[]'::jsonb);

  v_available_terms := coalesce((
    select jsonb_agg(term_row.term order by term_row.term)
    from (
      select distinct topic.term
      from public.curriculum_topics topic
      join public.curriculum_areas area on area.id = topic.curriculum_area_id
      join public.curriculum_versions version on version.id = area.curriculum_version_id
        and version.code = 'CAPS-MATH-G9-2026' and version.is_active
      join public.topic_mastery_policies policy on policy.curriculum_topic_id = topic.id
      where topic.is_active and topic.term between 1 and 4
    ) term_row
  ), '[1]'::jsonb);

  select coalesce(
    (select max(session.started_at) from public.learning_assessment_sessions session where session.student_id = v_student_id),
    (select max(progress.completed_at) from public.learner_activity_progress progress where progress.student_id = v_student_id),
    (select updated_at from public.student_learning_journey_context context where context.student_id = v_student_id)
  ) into v_last_progress_at;

  v_context := coalesce((
    select jsonb_build_object('selectedTopicCode', selected.code, 'focusSkillCode', skill.skill_code, 'originTopicCode', origin.code, 'updatedAt', context.updated_at)
    from public.student_learning_journey_context context
    left join public.curriculum_topics selected on selected.id = context.selected_topic_id
    left join public.curriculum_skills skill on skill.id = context.focus_skill_id
    left join public.curriculum_topics origin on origin.id = context.origin_topic_id
    where context.student_id = v_student_id
  ), '{}'::jsonb);

  return jsonb_build_object(
    'term', p_term,
    'availableTerms', v_available_terms,
    'primary', v_primary,
    'topics', v_topics,
    'currentTopic', coalesce((
      select topic from jsonb_array_elements(v_topics) topic
      where topic->>'topicCode' = coalesce(v_primary->>'topicCode', v_selected_topic_in_term)
      limit 1
    ), 'null'::jsonb),
    'alternatives', coalesce((
      select jsonb_agg(jsonb_build_object(
        'assessmentDefinitionId', item->>'definitionId', 'assessmentType', item->>'assessmentType',
        'topicCode', item->>'topicCode', 'name', item->>'name',
        'route', '/dashboard/student/learning/assessment/' || (item->>'definitionId'),
        'reasonCode', item->>'eligibilityReason'
      ) order by item->>'assessmentType', item->>'topicCode')
      from jsonb_array_elements(v_assessments) item
      where item->>'definitionId' is distinct from v_primary->>'assessmentDefinitionId'
    ), '[]'::jsonb),
    'prerequisiteRecommendation', case
      when v_ola_in_term and v_recommendation_reason_codes ? 'PREREQUISITE_NOT_SECURE' then
        jsonb_build_object('activityCode', v_ola->>'activityCode', 'skillCode', v_ola->>'targetSkillCode',
          'reasonCodes', v_recommendation_reason_codes, 'originTopicCode', v_context->>'originTopicCode')
      else 'null'::jsonb end,
    'lastProgressAt', v_last_progress_at,
    'contentAvailable', exists (select 1 from jsonb_array_elements(v_topics) topic where coalesce((topic->>'contentAvailable')::boolean, false)),
    'context', v_context
  );
end;
$$;

-- Keep the Term 1 wrapper delegating cleanly to the multi-term implementation.
create or replace function public.get_my_grade9_term1_learning_journey()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  return public.get_my_grade9_learning_journey(1::smallint);
end;
$$;

create or replace function public.get_grade9_learning_journey_readiness(p_term smallint default 1)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.content_admin_required();
  if p_term is null or p_term not between 1 and 4 then
    raise exception 'invalid_curriculum_term' using errcode = '22023';
  end if;
  return coalesce((
    with term_topics as (
      select distinct topic.id, topic.code, topic.name, topic.display_order
      from public.curriculum_topics topic
      join public.curriculum_areas area on area.id = topic.curriculum_area_id
      join public.curriculum_versions version on version.id = area.curriculum_version_id
        and version.code = 'CAPS-MATH-G9-2026' and version.is_active
      join public.grade9_skill_metadata metadata on metadata.curriculum_topic_id = topic.id
        and metadata.term = p_term and metadata.valid_until is null
      where topic.is_active
    ), readiness as (
      select topic.id, topic.code, topic.name, topic.display_order,
        (select count(distinct content.id) from public.grade9_skill_metadata metadata
          join public.learning_skill_content content on content.curriculum_skill_id = metadata.curriculum_skill_id
            and content.review_status = 'approved'
          where metadata.curriculum_topic_id = topic.id and metadata.term = p_term and metadata.valid_until is null) as approved_lesson_count,
        (select count(distinct activity.id) from public.grade9_skill_metadata metadata
          join public.learning_activity_templates activity on activity.target_skill_id = metadata.curriculum_skill_id
            and activity.review_status = 'approved'
          where metadata.curriculum_topic_id = topic.id and metadata.term = p_term and metadata.valid_until is null) as approved_activity_count,
        (select count(distinct definition.id) from public.learning_assessment_definitions definition
          join public.learning_assessment_form_versions form on form.learning_assessment_definition_id = definition.id
            and form.review_status = 'approved' and form.retired_at is null
          where definition.curriculum_topic_id = topic.id and definition.review_status = 'approved') as published_assessment_count,
        (select count(*) from public.learning_assessment_definitions definition
          where definition.curriculum_topic_id = topic.id and definition.review_status <> 'approved') as draft_assessment_count
      from term_topics topic
    )
    select jsonb_agg(jsonb_build_object(
      'topicCode', code, 'topicName', name, 'term', p_term,
      'approvedLessonCount', approved_lesson_count,
      'approvedActivityCount', approved_activity_count,
      'publishedAssessmentCount', published_assessment_count,
      'draftAssessmentCount', draft_assessment_count,
      'learnerContentReady', approved_lesson_count > 0 or approved_activity_count > 0,
      'assessmentReady', published_assessment_count > 0,
      'blockers', to_jsonb(array_remove(array[
        case when approved_lesson_count = 0 and approved_activity_count = 0 then 'NO_APPROVED_LESSON_OR_ACTIVITY' end,
        case when published_assessment_count = 0 then 'NO_PUBLISHED_ASSESSMENT_FORM' end
      ], null))
    ) order by display_order, code)
    from readiness
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_grade9_term2_assessment_content_coverage()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.content_admin_required();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'code', d.code,
      'route', d.assessment_route,
      'assessmentType', d.assessment_type,
      'questionCount', (select count(*) from public.learning_assessment_definition_questions q where q.learning_assessment_definition_id = d.id),
      'publicationValidation', public.get_learning_assessment_publication_validation(d.id)
    ) order by d.code)
    from public.learning_assessment_definitions d
    where d.code like 'G9-T2-%'
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.set_my_grade9_learning_context(text, text, text) from public, anon;
revoke all on function public.get_my_grade9_topic_learning_map(text) from public, anon;
revoke all on function public.get_my_grade9_learning_journey(smallint) from public, anon;
revoke all on function public.get_my_grade9_term1_learning_journey() from public, anon;
revoke all on function public.get_grade9_learning_journey_readiness(smallint) from public, anon;
revoke all on function public.get_grade9_term2_assessment_content_coverage() from public, anon;

grant execute on function public.set_my_grade9_learning_context(text, text, text) to authenticated;
grant execute on function public.get_my_grade9_topic_learning_map(text) to authenticated;
grant execute on function public.get_my_grade9_learning_journey(smallint) to authenticated;
grant execute on function public.get_my_grade9_term1_learning_journey() to authenticated;
grant execute on function public.get_grade9_learning_journey_readiness(smallint) to authenticated;
grant execute on function public.get_grade9_term2_assessment_content_coverage() to authenticated;
