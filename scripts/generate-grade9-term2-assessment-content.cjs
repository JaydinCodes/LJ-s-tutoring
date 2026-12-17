/*
 * Generates review-only Grade 9 Term 2 formal assessment artefacts and the
 * additive draft database migration from scripts/grade9-term2-assessment-content.cjs.
 * Do not hand-edit the generated migration or reviewer exports.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { buildBank, INDEPENDENT_FORMS } = require('./grade9-term2-assessment-content.cjs');
const { buildCorrectedBank } = require('./grade9-term2-assessment-corrections.cjs');

const root = path.resolve(__dirname, '..');
const migrationPath = path.join(root, 'supabase', 'migrations', '20261202000000_grade9_term2_assessment_bank.sql');
const exportPath = path.join(root, 'docs', 'product', 'GRADE9_TERM2_ASSESSMENT_CONTENT_EXPORT.json');
const reviewPath = path.join(root, 'docs', 'product', 'GRADE9_TERM2_ASSESSMENT_CONTENT_REVIEW.md');

function sql(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function topicDefinitionCode(topic, form) {
  if (form === 'ENTRY-BASELINE-A') return 'G9-T2-ENTRY-BASELINE-A';
  const suffix = {
    'TOPIC-BASELINE': 'MASTERY-TOPIC-BASELINE',
    ENDLINE: 'MASTERY-ENDLINE',
    'MASTERY-CHALLENGE': 'MASTERY-MASTERY-CHALLENGE',
    'ENDLINE-REASSESSMENT-B': 'MASTERY-ENDLINE-REASSESSMENT-B',
  }[form];
  return `G9-T2-${topic}-${suffix}`;
}

function recommendedDuration(topic, form) {
  if (form === 'ENTRY-BASELINE-A') return 20;
  if (form === 'TOPIC-BASELINE') return 15;
  if (INDEPENDENT_FORMS.has(form)) return topic === 'FUNC' ? 25 : 30;
  return 20;
}

function row(question) {
  const answerConfig = JSON.stringify({
    type: 'multiple_choice',
    options: question.options,
    correct_option: question.correctOption,
    distractor_explanations: question.distractorExplanations,
  });
  return `(${[
    sql(question.code),
    sql(topicDefinitionCode(question.topic, question.form)),
    question.sequence,
    sql(question.skillCode),
    sql(question.prompt),
    sql(answerConfig),
    sql(question.solution),
    question.difficulty,
    sql(question.reasoningClassification),
    sql(question.reasoningClassification === 'mathematical_reasoning' ? 'complex' : 'routine'),
    sql(question.reasoningClassification === 'mathematical_reasoning' ? 'verbal' : 'symbolic'),
  ].join(', ')})`;
}

function buildSql(bank = buildBank()) {
  const values = bank.map(row).join(',\n  ');
  return `-- Generated from scripts/grade9-term2-assessment-content.cjs. Do not hand-edit.
-- All 204 formal assessment items and 13 Term 2 draft definitions remain
-- review-gated drafts until separately reviewed, approved, and published.

-- Align draft Term 2 form durations with the 12/16/18-item blueprints (draft-only).
update public.learning_assessment_definitions
set duration_minutes = case
  when code = 'G9-T2-ENTRY-BASELINE-A' then 20
  when code like 'G9-T2-%-TOPIC-BASELINE' then 15
  when code like 'G9-T2-FUNC-MASTERY-%' then 25
  else 30
end,
updated_at = now()
where code like 'G9-T2-%'
  and review_status in ('draft', 'rejected');

create temporary table grade9_term2_formal_assessment_bank (
  item_code text not null,
  definition_code text not null,
  display_order smallint not null,
  skill_code text not null,
  prompt text not null,
  answer_config text not null,
  solution text not null,
  difficulty smallint not null,
  reasoning_classification text not null,
  cognitive_level text not null,
  representation text not null
) on commit drop;

insert into grade9_term2_formal_assessment_bank(
  item_code, definition_code, display_order, skill_code, prompt, answer_config,
  solution, difficulty, reasoning_classification, cognitive_level, representation
) values
  ${values};

insert into public.question_items(curriculum_version_id, item_code, source_tier, source_notes)
select curriculum.id, content.item_code, 'Odysseus_authored',
  'Grade 9 Term 2 Sprint 3 formal assessment candidate; requires authorised mathematical review before publication.'
from grade9_term2_formal_assessment_bank content
join public.curriculum_versions curriculum on curriculum.code = 'CAPS-MATH-G9-2026'
on conflict (curriculum_version_id, item_code) do nothing;

insert into public.question_versions(
  question_item_id, version_number, review_status, activity_type, cognitive_level,
  representation, difficulty, reasoning_classification, calculator_policy, prompt,
  answer_config, solution, marks, material_change_note
)
select item.id, 1, 'draft', 'independent_practice',
  content.cognitive_level::public.caps_cognitive_level,
  content.representation::public.math_representation, content.difficulty,
  content.reasoning_classification, 'not_allowed', content.prompt,
  content.answer_config::jsonb, content.solution, 1,
  'Grade 9 Term 2 Sprint 3 formal assessment draft; independent mathematical review required before publication.'
from grade9_term2_formal_assessment_bank content
join public.question_items item on item.item_code = content.item_code
left join public.question_versions version
  on version.question_item_id = item.id and version.version_number = 1
where version.id is null;

insert into public.question_version_skill_links(question_version_id, skill_id, relationship_type)
select version.id, skill.id, 'primary'
from grade9_term2_formal_assessment_bank content
join public.question_items item on item.item_code = content.item_code
join public.question_versions version
  on version.question_item_id = item.id and version.version_number = 1
join public.curriculum_skills skill on skill.skill_code = content.skill_code
on conflict (question_version_id, skill_id) do nothing;

insert into public.learning_assessment_definition_questions(
  learning_assessment_definition_id, question_version_id, display_order
)
select definition.id, version.id, content.display_order
from grade9_term2_formal_assessment_bank content
join public.learning_assessment_definitions definition on definition.code = content.definition_code
join public.question_items item on item.item_code = content.item_code
join public.question_versions version
  on version.question_item_id = item.id and version.version_number = 1
where definition.review_status in ('draft', 'rejected')
on conflict (learning_assessment_definition_id, question_version_id)
  do update set display_order = excluded.display_order;

do $$
declare
  v_missing_versions integer;
  v_missing_links integer;
begin
  select count(*) into v_missing_versions
  from grade9_term2_formal_assessment_bank content
  left join public.question_items item on item.item_code = content.item_code
  left join public.question_versions version
    on version.question_item_id = item.id and version.version_number = 1
  where version.id is null;

  select count(*) into v_missing_links
  from grade9_term2_formal_assessment_bank content
  join public.learning_assessment_definitions definition on definition.code = content.definition_code
  join public.question_items item on item.item_code = content.item_code
  join public.question_versions version
    on version.question_item_id = item.id and version.version_number = 1
  left join public.learning_assessment_definition_questions link
    on link.learning_assessment_definition_id = definition.id
   and link.question_version_id = version.id
  where definition.review_status in ('draft', 'rejected')
    and link.question_version_id is null;

  if v_missing_versions > 0 or v_missing_links > 0 then
    raise exception 'grade9_term2_formal_bank_incomplete:versions=%:links=%', v_missing_versions, v_missing_links
      using errcode = '23514';
  end if;
end;
$$;

-- Admin-only structural QA summary for Grade 9 Term 2 formal forms.
-- Never approves or publishes content.
create or replace function public.get_grade9_term2_assessment_content_qa()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.content_admin_required();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'definitionId', grouped.definition_id,
      'code', grouped.code,
      'durationMinutes', grouped.duration_minutes,
      'questionCount', grouped.question_count,
      'reasoningQuestionCount', grouped.reasoning_question_count,
      'correctOptionDistribution', jsonb_build_object(
        'A', grouped.option_a_count,
        'B', grouped.option_b_count,
        'C', grouped.option_c_count,
        'D', grouped.option_d_count
      ),
      'invalidQuestionCount', grouped.invalid_question_count,
      'publicationValidation', public.get_learning_assessment_publication_validation(grouped.definition_id)
    ) order by grouped.code)
    from (
      select
        definition.id as definition_id,
        definition.code,
        definition.duration_minutes,
        count(link.question_version_id)::integer as question_count,
        count(link.question_version_id) filter (where version.reasoning_classification = 'mathematical_reasoning')::integer as reasoning_question_count,
        count(*) filter (where version.answer_config->>'correct_option' = 'A')::integer as option_a_count,
        count(*) filter (where version.answer_config->>'correct_option' = 'B')::integer as option_b_count,
        count(*) filter (where version.answer_config->>'correct_option' = 'C')::integer as option_c_count,
        count(*) filter (where version.answer_config->>'correct_option' = 'D')::integer as option_d_count,
        count(*) filter (where cardinality(public.validate_learning_answer_config(version.answer_config)) > 0)::integer as invalid_question_count
      from public.learning_assessment_definitions definition
      left join public.learning_assessment_definition_questions link on link.learning_assessment_definition_id = definition.id
      left join public.question_versions version on version.id = link.question_version_id
      where definition.code like 'G9-T2-%'
      group by definition.id, definition.code, definition.duration_minutes
    ) grouped
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.get_grade9_term2_assessment_content_qa() from public, anon;
grant execute on function public.get_grade9_term2_assessment_content_qa() to authenticated;
`;
}

function countBy(items, key) {
  return Object.fromEntries([...items.reduce((map, item) => map.set(key(item), (map.get(key(item)) ?? 0) + 1), new Map())].sort());
}

function reviewText(bank) {
  const byDefinition = new Map();
  for (const question of bank) {
    const code = topicDefinitionCode(question.topic, question.form);
    if (!byDefinition.has(code)) byDefinition.set(code, []);
    byDefinition.get(code).push(question);
  }
  const rows = [...byDefinition].sort().map(([code, questions]) => {
    const distribution = countBy(questions, (q) => q.correctOption);
    const reasoning = questions.filter((q) => q.reasoningClassification === 'mathematical_reasoning').length;
    const skills = Object.keys(countBy(questions, (q) => q.skillCode)).join(', ');
    return `| ${code} | ${questions.length} | ${reasoning} | A ${distribution.A ?? 0} · B ${distribution.B ?? 0} · C ${distribution.C ?? 0} · D ${distribution.D ?? 0} | ${skills} | Seeded as draft |`;
  }).join('\n');

  const byTopic = Object.entries(countBy(bank, (q) => q.topic))
    .map(([topic, count]) => `| ${topic} | ${count} | ${Object.keys(countBy(bank.filter((q) => q.topic === topic), (q) => q.skillCode)).join(', ')} |`)
    .join('\n');

  const count = (form) => bank.filter((question) => question.form === form).length;

  return `# Grade 9 Term 2 assessment-content review pack

Generated from [grade9-term2-assessment-content.cjs](../../scripts/grade9-term2-assessment-content.cjs) and its [forward-correction overlay](../../scripts/grade9-term2-assessment-corrections.cjs). Seed status does not establish current database publication status. The owner is the educator and may authorise release through the existing administrator workflow; no independent sign-off is claimed. The complete answer-key-bearing inspection export is [GRADE9_TERM2_ASSESSMENT_CONTENT_EXPORT.json](GRADE9_TERM2_ASSESSMENT_CONTENT_EXPORT.json), a repository/admin review artefact and never a student static asset.

## Inventory

- **13 formal assessment definitions**; **${bank.length} authored MCQs** (zero overlap across all forms and practice items).
- Entry baseline: **${count('ENTRY-BASELINE-A')}** questions.
- Three topic baselines: **${count('TOPIC-BASELINE')}** questions (12 each).
- Three endlines: **${count('ENDLINE')}** questions (18, 18, 16).
- Three mastery challenges: **${count('MASTERY-CHALLENGE')}** questions (18, 18, 16).
- Three independent endline reassessments (Form B): **${count('ENDLINE-REASSESSMENT-B')}** questions (18, 18, 16).

| Topic code | Questions | Primary-skill coverage |
| --- | ---: | --- |
${byTopic}

## Form blueprints and automated QA summary

| Form | Questions | Reasoning | Correct-option distribution | Primary skills | Initial status |
| --- | ---: | ---: | --- | --- | --- |
${rows}

## Blueprint sufficiency

- **Algebraic Expressions (4 critical skills):** Every independent form (Endline, Mastery Challenge, Reassessment B) contains 18 questions (30 minutes) — 4 distinct items per critical skill (\`G9.ALG.DISTRIBUTIVE\`, \`G9.ALG.EXPAND.BINOMIAL\`, \`G9.ALG.FACTOR.COMMON\`, \`G9.ALG.FACTOR.DOTS\`) plus 2 essential reasoning items (\`G9.ALG.FACTOR.TRINOMIAL\`, \`G9.ALG.FRACTIONS.SIMPLIFY\`).
- **Algebraic Equations (4 critical skills):** Every independent form contains 18 questions (30 minutes) — 4 distinct items per critical skill (\`G9.EQN.MULTI_STEP\`, \`G9.EQN.BRACKETS\`, \`G9.EQN.FRACTIONS\`, \`G9.EQN.FACTORISED\`) plus 2 essential reasoning items (\`G9.EQN.ZERO_PRODUCT\`, \`G9.EQN.EXPONENTIAL\`).
- **Functions and Relationships (3 critical skills):** Every independent form contains 16 questions (25 minutes) — 5 items on \`G9.FUNC.INPUT_OUTPUT\`, 5 on \`G9.FUNC.RULE_FROM_TABLE\`, and 6 on \`G9.FUNC.EQUIVALENT_FORMS\`.

## Review gate

The initial migration seeds questions, policies and definitions as drafts. An authorised content administrator applies the owner's approval through the audited release workflow. Check the target environment's readiness and publication state; this document does not itself publish content.
`;
}

function serializeBank(bank) {
  return bank.map((item) => ({
    code: item.code,
    definitionCode: topicDefinitionCode(item.topic, item.form),
    recommendedDurationMinutes: recommendedDuration(item.topic, item.form),
    topic: item.topic,
    form: item.form,
    sequence: item.sequence,
    skillCode: item.skillCode,
    prompt: item.prompt,
    options: item.options,
    correctOption: item.correctOption,
    distractorExplanations: item.distractorExplanations,
    solution: item.solution,
    difficulty: item.difficulty,
    reasoningClassification: item.reasoningClassification,
    verificationKind: item.verification?.kind ?? 'editorial',
  }));
}

if (require.main === module) {
  const bank = buildCorrectedBank();
  const historicalSql = buildSql();
  if (fs.existsSync(migrationPath) && fs.readFileSync(migrationPath, 'utf8').replace(/\r\n/g, '\n') !== historicalSql.replace(/\r\n/g, '\n')) {
    throw new Error('The historical Term 2 migration differs from its frozen generator; do not overwrite it.');
  }
  if (!fs.existsSync(migrationPath)) fs.writeFileSync(migrationPath, historicalSql);
  fs.writeFileSync(exportPath, `${JSON.stringify({ generatedAt: '2026-12-02', source: 'scripts/grade9-term2-assessment-content.cjs with grade9-term2-assessment-corrections.cjs', totalQuestions: bank.length, questions: serializeBank(bank) }, null, 2)}\n`);
  fs.writeFileSync(reviewPath, reviewText(bank));
  process.stdout.write(`Verified ${migrationPath}; generated ${exportPath} and ${reviewPath} (${bank.length} formal questions across 13 forms).\n`);
}

module.exports = { buildSql, topicDefinitionCode, recommendedDuration, serializeBank, reviewText };
