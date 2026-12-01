'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { lessons, buildPracticeQuestions } = require('./grade9-term2-learning-content.cjs');

const sql = (value) => `'${String(value).replaceAll("'", "''")}'`;
const json = (value) => `${sql(JSON.stringify(value))}::jsonb`;
const values = (rows) => rows.map((row) => `  (${row.join(', ')})`).join(',\n');

function buildSql() {
  const questions = buildPracticeQuestions();
  const lessonRows = lessons.map((item) => [
    sql(item.skillCode),
    sql(item.title),
    sql(item.objective),
    sql(item.explanation),
    sql(item.workedExample),
    sql(item.misconception),
  ]);
  const questionRows = questions.map((item) => [
    sql(item.code),
    sql(item.skillCode),
    sql(item.grade),
    sql(item.prompt),
    json({
      type: 'multiple_choice',
      options: item.options,
      correct_option: item.correctOption,
      distractor_explanations: item.distractorExplanations,
      feedback_source: item.feedbackSource,
    }),
    sql(item.solution),
    item.reasoning ? "'mathematical_reasoning'" : "'procedural'",
    item.reasoning ? "'complex'" : "'routine'",
  ]);
  const hintRows = questions.map((item) => [sql(item.code), sql(item.hint)]);
  const activityRows = lessons.map((item) => [
    sql(`A.${item.grade === 'Grade 8' ? 'G8' : 'G9'}.T2.${item.slug}`),
    sql(item.skillCode),
    sql(`${item.title}: short practice`),
    sql(`Four focused questions for ${item.title.toLowerCase()}. Start independently, use an optional hint, then read the explanation.`),
  ]);
  const stageRows = lessons.flatMap((item) => [
    [
      sql(`A.${item.grade === 'Grade 8' ? 'G8' : 'G9'}.T2.${item.slug}`),
      "'guided_practice'",
      '1',
      sql('Start with the first question. Use a hint only if you need one.'),
    ],
    [
      sql(`A.${item.grade === 'Grade 8' ? 'G8' : 'G9'}.T2.${item.slug}`),
      "'independent_practice'",
      '2',
      sql('Now apply the idea independently and check the feedback carefully.'),
    ],
  ]);
  const linkRows = questions.map((item, index) => [
    sql(item.activityCode),
    index % 4 < 2 ? '1' : '2',
    sql(item.code),
    String((index % 2) + 1),
  ]);

  return `-- Generated from scripts/grade9-term2-learning-content.cjs. Do not hand-edit.
-- Grade 9 Term 2 instructional content remains draft and review-gated in every production database.

with authored(skill_code,title,learning_objective,explanation,worked_example,common_misconception) as (
values
${values(lessonRows)}
)
insert into public.learning_skill_content(curriculum_skill_id,title,learning_objective,explanation,worked_example,common_misconception,source_tier,review_status,review_notes)
select skill.id, authored.title, authored.learning_objective, authored.explanation, authored.worked_example, authored.common_misconception, 'Odysseus_authored', 'draft', 'Grade 9 Term 2 Sprint 2 authored lesson. Verify mathematics, language, worked example and misconception before approval.'
from authored join public.curriculum_skills skill on skill.skill_code=authored.skill_code
on conflict(curriculum_skill_id) do update set
  title=excluded.title,
  learning_objective=excluded.learning_objective,
  explanation=excluded.explanation,
  worked_example=excluded.worked_example,
  common_misconception=excluded.common_misconception,
  updated_at=now()
where public.learning_skill_content.review_status in ('draft','rejected');

with authored(item_code,skill_code,grade,prompt,answer_config,solution,reasoning_classification,cognitive_level) as (
values
${values(questionRows)}
), items as (
insert into public.question_items(curriculum_version_id,item_code,source_tier,source_notes)
select curriculum.id,authored.item_code,'Odysseus_authored','Grade 9 Term 2 Sprint 2 guided practice; original Odysseus-authored question with worked solution, hint and explicitly authored distractor feedback.'
from authored join public.curriculum_versions curriculum on curriculum.grade=authored.grade and curriculum.is_active
on conflict(curriculum_version_id,item_code) do nothing returning id,item_code
)
insert into public.question_versions(question_item_id,version_number,review_status,activity_type,cognitive_level,representation,difficulty,reasoning_classification,calculator_policy,prompt,answer_config,solution,marks,material_change_note)
select item.id,1,'draft','guided_practice',authored.cognitive_level::public.caps_cognitive_level,'symbolic',case when authored.reasoning_classification='mathematical_reasoning' then 3 else 2 end,authored.reasoning_classification,'not_allowed',authored.prompt,authored.answer_config,authored.solution,1,'Grade 9 Term 2 Sprint 2 guided practice draft: requires authorised content review before learner delivery.'
from items item join authored on authored.item_code=item.item_code
on conflict(question_item_id,version_number) do nothing;

with authored(item_code,skill_code) as (
values
${values(questions.map((item) => [sql(item.code), sql(item.skillCode)]))}
)
insert into public.question_version_skill_links(question_version_id,skill_id,relationship_type)
select version.id,skill.id,'primary'
from authored
join public.question_items item on item.item_code=authored.item_code
join public.question_versions version on version.question_item_id=item.id and version.version_number=1
join public.curriculum_skills skill on skill.skill_code=authored.skill_code
on conflict do nothing;

with authored(item_code,hint) as (
values
${values(hintRows)}
)
insert into public.question_hints(question_version_id,hint_level,prompt)
select version.id,1,authored.hint
from authored
join public.question_items item on item.item_code=authored.item_code
join public.question_versions version on version.question_item_id=item.id and version.version_number=1
on conflict(question_version_id,hint_level) do update set prompt=excluded.prompt;

with authored(code,skill_code,title,description) as (
values
${values(activityRows)}
)
insert into public.learning_activity_templates(curriculum_version_id,target_skill_id,code,title,description,source_tier,review_status,review_notes)
select curriculum.id,skill.id,authored.code,authored.title,authored.description,'Odysseus_authored','draft','Grade 9 Term 2 Sprint 2 guided practice activity. Approve only after every linked question has passed content review.'
from authored
join public.curriculum_skills skill on skill.skill_code=authored.skill_code
join public.curriculum_versions curriculum on curriculum.subject_id=skill.subject_id and curriculum.grade=skill.grade and curriculum.is_active
on conflict(curriculum_version_id,code) do update set title=excluded.title,description=excluded.description
where public.learning_activity_templates.review_status in ('draft','rejected');

with authored(activity_code,stage_type,sequence_number,learner_instruction) as (
values
${values(stageRows)}
)
insert into public.learning_activity_stages(learning_activity_template_id,stage_type,sequence_number,learner_instruction)
select activity.id,authored.stage_type::public.learning_activity_stage_type,authored.sequence_number,authored.learner_instruction
from authored
join public.learning_activity_templates activity on activity.code=authored.activity_code
on conflict(learning_activity_template_id,sequence_number) do update set stage_type=excluded.stage_type,learner_instruction=excluded.learner_instruction;

with authored(activity_code,stage_sequence,item_code,display_order) as (
values
${values(linkRows)}
)
insert into public.learning_activity_stage_questions(learning_activity_stage_id,question_version_id,display_order)
select stage.id,version.id,authored.display_order
from authored
join public.learning_activity_templates activity on activity.code=authored.activity_code
join public.learning_activity_stages stage on stage.learning_activity_template_id=activity.id and stage.sequence_number=authored.stage_sequence
join public.question_items item on item.item_code=authored.item_code
join public.question_versions version on version.question_item_id=item.id and version.version_number=1
on conflict(learning_activity_stage_id,question_version_id) do update set display_order=excluded.display_order;

create or replace function public.get_grade9_term2_content_qa()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.content_admin_required();
  return jsonb_build_object(
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'skillCode', skill.skill_code,
        'status', content.review_status,
        'hasObjective', nullif(btrim(coalesce(content.learning_objective, '')), '') is not null,
        'hasMisconception', nullif(btrim(coalesce(content.common_misconception, '')), '') is not null
      ) order by skill.grade, skill.skill_code)
      from public.learning_skill_content content
      join public.curriculum_skills skill on skill.id = content.curriculum_skill_id
      where skill.skill_code like 'G9.ALG.%'
         or skill.skill_code like 'G9.EQN.%'
         or skill.skill_code like 'G9.FUNC.%'
         or skill.skill_code in (
           'G8-ALG-LANGUAGE-TERMS',
           'G8-ALG-SIMPLIFY-LIKE-TERMS',
           'G8-EQ-LINEAR-INVERSES',
           'G8-FUNC-INPUT-OUTPUT',
           'G8-GRAPH-PLOT-ORDERED-PAIRS'
         )
    ), '[]'::jsonb),
    'practice', coalesce((
      select jsonb_agg(jsonb_build_object(
        'activityCode', activity.code,
        'status', activity.review_status,
        'questionCount', (
          select count(*)
          from public.learning_activity_stage_questions link
          join public.learning_activity_stages stage on stage.id = link.learning_activity_stage_id
          where stage.learning_activity_template_id = activity.id
        ),
        'unapprovedQuestionCount', (
          select count(*)
          from public.learning_activity_stage_questions link
          join public.learning_activity_stages stage on stage.id = link.learning_activity_stage_id
          join public.question_versions version on version.id = link.question_version_id
          where stage.learning_activity_template_id = activity.id
            and version.review_status <> 'approved'
        )
      ) order by activity.code)
      from public.learning_activity_templates activity
      where activity.code like 'A.G9.T2.%' or activity.code like 'A.G8.T2.%'
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_grade9_term2_content_qa() from public, anon;
grant execute on function public.get_grade9_term2_content_qa() to authenticated;
`;
}

if (require.main === module) {
  const output = path.join(__dirname, '..', 'supabase', 'migrations', '20261201130000_grade9_term2_instructional_content.sql');
  fs.writeFileSync(output, buildSql());
  process.stdout.write(`Generated ${output} with ${lessons.length} lessons and ${buildPracticeQuestions().length} practice questions.\n`);
}

module.exports = { buildSql };
