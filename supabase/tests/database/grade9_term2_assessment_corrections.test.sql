begin;

select plan(4);

select is(
  (select count(*) from public.question_items item
   join public.question_versions version on version.question_item_id = item.id
   where item.item_code like 'Q.G9.T2F.%'
     and version.answer_config::text like '%does not divide%evenly as written here%'),
  0::bigint,
  'Term 2 formal feedback does not make the incorrect divisibility claim'
);

select is(
  (select count(*) from public.question_items item
   join public.question_versions version on version.question_item_id = item.id
   where item.item_code = any (array[
     'Q.G9.T2F.ALG-EXPR.TOPIC-BASELINE.5',
     'Q.G9.T2F.ALG-EXPR.ENDLINE.9',
     'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.9',
     'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.9'
   ]) and version.answer_config::text like '%Expanding doubles the constant%'),
  4::bigint,
  'all four affected questions explain the actual expansion error'
);

select is(
  (select count(*) from public.question_items item
   join public.question_versions version on version.question_item_id = item.id
   where item.item_code = any (array[
     'Q.G9.T2F.ALG-EXPR.ENDLINE.11',
     'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.11',
     'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.11'
   ]) and version.prompt like 'Factorise by taking out the common bracket:%'),
  3::bigint,
  'common-bracket prompts match the keyed level of factorisation'
);

select is(
  (select count(*) from public.question_items item
   join public.question_versions version on version.question_item_id = item.id
   where item.item_code = any (array[
     'Q.G9.T2F.ALG-EXPR.TOPIC-BASELINE.5',
     'Q.G9.T2F.ALG-EXPR.ENDLINE.9',
     'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.9',
     'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.9',
     'Q.G9.T2F.ALG-EXPR.ENDLINE.11',
     'Q.G9.T2F.ALG-EXPR.MASTERY-CHALLENGE.11',
     'Q.G9.T2F.ALG-EXPR.ENDLINE-REASSESSMENT-B.11'
   ]) and cardinality(public.validate_learning_answer_config(version.answer_config)) = 0),
  7::bigint,
  'the corrected questions retain valid answer configurations'
);

select * from finish();
rollback;