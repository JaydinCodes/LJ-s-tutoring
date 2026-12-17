do $$
begin
  if exists (
    select 1
    from public.question_items item
    join public.question_versions version on version.question_item_id = item.id
    where item.item_code = any (array[
      'Q.G9.T2F.ALG-EXPR.TOPIC-BASELINE.5',
      'Q.G9.T2F.ALG-EXPR.ENDLINE.9',
      'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.9',
      'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.9',
      'Q.G9.T2F.ALG-EXPR.ENDLINE.11',
      'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.11',
      'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.11'
    ])
      and version.version_number = 1
      and version.review_status not in ('draft', 'rejected')
  ) then
    raise exception 'grade9_term2_correction_requires_new_question_versions' using errcode = '55000';
  end if;
end;
$$;

update public.question_versions version
set answer_config = jsonb_set(
  version.answer_config,
  '{distractor_explanations}',
  (select jsonb_object_agg(explanation.key,
    case when explanation.value #>> '{}' like '%does not divide%evenly as written here%'
      then to_jsonb('Expanding doubles the constant inside the brackets, so it no longer matches the original expression.'::text)
      else explanation.value end)
   from jsonb_each(version.answer_config -> 'distractor_explanations') explanation),
  false
)
from public.question_items item
where item.id = version.question_item_id
  and item.item_code = any (array[
    'Q.G9.T2F.ALG-EXPR.TOPIC-BASELINE.5',
    'Q.G9.T2F.ALG-EXPR.ENDLINE.9',
    'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.9',
    'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.9'
  ])
  and version.version_number = 1
  and version.review_status in ('draft', 'rejected')
  and exists (select 1 from jsonb_each_text(version.answer_config -> 'distractor_explanations') explanation
    where explanation.value like '%does not divide%evenly as written here%');

update public.question_versions version
set prompt = replace(version.prompt, 'Factorise completely:', 'Factorise by taking out the common bracket:')
from public.question_items item
where item.id = version.question_item_id
  and item.item_code = any (array[
    'Q.G9.T2F.ALG-EXPR.ENDLINE.11',
    'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.11',
    'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.11'
  ])
  and version.version_number = 1
  and version.review_status in ('draft', 'rejected')
  and version.prompt like 'Factorise completely:%';