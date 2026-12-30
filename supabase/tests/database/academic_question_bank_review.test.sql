begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.identity(n integer) returns uuid language sql immutable as $$
  select ('bd720000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.actor(n integer) returns text language sql as $$
  select set_config('request.jwt.claim.sub',pg_temp.identity(n)::text,true)
$$;
create function pg_temp.records()
returns jsonb language sql immutable as $$
  select '[{
    "itemCode":"Q.INGEST.TEST.0:1#2",
    "skillCode":"G9-BANK-FIXTURE-HCF",
    "supportingSkillCodes":["G9-BANK-FIXTURE-RATIOS"],
    "prompt":"Find the HCF of 12 and 18.",
    "answerConfig":{"type":"numeric","accepted":["6"]},
    "marks":1,
    "difficulty":2,
    "activityType":"independent_practice",
    "cognitiveLevel":"routine",
    "representation":"verbal",
    "calculatorPolicy":"not_applicable",
    "solution":"The largest common factor is 6.",
    "sourceTier":"Odysseus_authored",
    "hints":[{"level":1,"prompt":"List the factors of both numbers."}],
    "source":{"path":"fixtures/worksheet.pdf","sha256":"1111111111111111111111111111111111111111111111111111111111111111",
      "confidence":"medium","warnings":["visual_association_review"],"locations":[{"page":1}],"sourceAnswer":"6"}
  }]'::jsonb
$$;
create function pg_temp.batch(p_records jsonb, dry_run boolean default true, n integer default 91)
returns jsonb language sql as $$
  select public.import_academic_question_drafts(p_records,dry_run,pg_temp.identity(n),'Synthetic academic batch')
$$;
create function pg_temp.version_id() returns uuid language sql as $$
  select id from public.question_versions where question_item_id in (
    select id from public.question_items where item_code='Q.INGEST.TEST.0-1_D2'
  ) and version_number=1
$$;

insert into auth.users(id,aud,role,email)
select pg_temp.identity(n),'authenticated','authenticated','bank-'||n||'@example.test' from generate_series(1,4) n;
insert into public.profiles(id,auth_user_id,role,email,full_name,account_status)
select pg_temp.identity(n+10),pg_temp.identity(n),kind::public.user_role,'bank-'||n||'@example.test','Question bank test',status
from (values (1,'admin','active'),(2,'student','active'),(3,'tutor','active'),(4,'admin','suspended')) people(n,kind,status);

insert into public.organizations(id,name,type,status)
values (pg_temp.identity(22),'Question bank fixture school','school','active');
insert into public.students(id,profile_id,grade,school,status,organization_id)
values (pg_temp.identity(21),pg_temp.identity(12),'Grade 9','Synthetic School','active',pg_temp.identity(22));

insert into public.subjects(name,grade,curriculum)
values ('Mathematics','Grade 9','CAPS') on conflict (name,grade,curriculum) do nothing;
insert into public.curriculum_versions(id,subject_id,code,grade,name,valid_from)
select pg_temp.identity(23),id,'G9-BANK-FIXTURE','Grade 9','Question bank fixture',current_date
from public.subjects where name='Mathematics' and grade='Grade 9' and curriculum='CAPS';
insert into public.curriculum_skills(id,subject_id,grade,strand,topic,skill_code,title)
select pg_temp.identity(fixture.id),subject.id,'Grade 9','Number',fixture.title,fixture.code,fixture.title
from public.subjects subject
cross join (values
  (24,'G9-BANK-FIXTURE-HCF','Factors'),
  (25,'G9-BANK-FIXTURE-RATIOS','Ratios')
) fixture(id,code,title)
where subject.name='Mathematics' and subject.grade='Grade 9' and subject.curriculum='CAPS';

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select pg_temp.actor(1);

select is(pg_temp.batch('[]')->'errors'->0->>'code','BATCH_REQUIRES_1_TO_100_RECORDS','empty Packet 01 import batch fails safely');
select is((pg_temp.batch(pg_temp.records())->>'valid')::boolean,true,'valid synthetic input passes the dry run');
select is(pg_temp.batch(pg_temp.records())->'preview'->0->>'itemCode','Q.INGEST.TEST.0-1_D2','normalises Packet 01 labels to the bank constraint');
select is(pg_temp.version_id(),null::uuid,'dry run creates no question version');
select is((public.import_learning_question_drafts(
  jsonb_set(pg_temp.records() #- '{0,source}','{0,itemCode}','"Q.G9.MANUAL.PREVIEW"'),true)->>'valid')::boolean,
  true,'existing manual draft preview accepts the pre-existing shape without source evidence');
select ok(pg_temp.batch(jsonb_set(pg_temp.records(),'{0,itemCode}','"Q.G9.PRACTICE.UNREVIEWED"'))->'errors'
  @> '[{"code":"INVALID_ITEM_CODE","index":1}]','source-backed intake cannot use first-party learner delivery codes');
select is(pg_temp.batch(jsonb_set(pg_temp.records(),'{0,source,warnings}','[null,3]'))->'preview'->0->'warnings',
  '[]'::jsonb,'malformed warning fields cannot break the preview response');
select is(jsonb_array_length(public.get_learning_question_import_batches()),0,'dry run creates no import receipt');
select ok(pg_temp.batch(jsonb_set(pg_temp.records(),'{0,skillCode}','"UNKNOWN"'))->'errors'
  @> '[{"code":"UNKNOWN_OR_INACTIVE_SKILL","index":1}]','unknown skills are flagged');
select ok(pg_temp.batch(jsonb_set(pg_temp.records(),'{0,answerConfig}','{"type":"numeric","accepted":["six"]}'))->'errors'
  @> '[{"code":"INVALID_ACCEPTED_ANSWER","index":1}]','malformed numeric answers are flagged');
select ok(pg_temp.batch(jsonb_set(pg_temp.records(),'{0,answerConfig}','{"type":"numeric","accepted":[null]}'))->'errors'
  @> '[{"code":"INVALID_ACCEPTED_ANSWER","index":1}]','JSON null is not an accepted answer');
select ok(pg_temp.batch(jsonb_set(pg_temp.records(),'{0,source,warnings}','["source_answer_conflict"]'))->'errors'
  @> '[{"code":"UNRESOLVED_EXTRACTION_CONFLICT","index":1}]','source conflicts prevent import');
select ok(pg_temp.batch(jsonb_set(pg_temp.records(),'{0,source,path}','"../private.pdf"'))->'errors'
  @> '[{"code":"INVALID_SOURCE_PROVENANCE","index":1}]','source references cannot escape the authorised library path');
select ok(pg_temp.batch(jsonb_set(pg_temp.records(),'{0,hints}','[{"level":2,"prompt":"Oops"}]'))->'errors'
  @> '[{"code":"INVALID_HINT_LADDER","index":1}]','invalid hint ordering fails validation');
select is((pg_temp.batch(pg_temp.records() || jsonb_set(pg_temp.records(),'{0,skillCode}','"UNKNOWN"'),false)->>'valid')::boolean,false,
  'mixed-validity batch is rejected atomically');
select is(pg_temp.version_id(),null::uuid,'atomic rejection leaves no question behind');

select is((pg_temp.batch(pg_temp.records(),false)->>'valid')::boolean,true,'explicit commit succeeds');
select is((select review_status::text from public.question_versions where id=pg_temp.version_id()),'draft','commit creates a canonical draft');
select is((select count(*) from public.question_version_skill_links where question_version_id=pg_temp.version_id()),2::bigint,
  'primary and supporting skills use canonical links');
select is((select prompt from public.question_hints where question_version_id=pg_temp.version_id()),'List the factors of both numbers.','hints use canonical records');
select is((pg_temp.batch(pg_temp.records(),false)->>'replayed')::boolean,true,'same request key safely replays');
select is((pg_temp.batch(pg_temp.records(),false,92)->>'replayed')::boolean,true,'identical content in a new session also replays');
select is(jsonb_array_length(public.get_learning_question_import_batches()),1,'only one import receipt exists');
select throws_ok($$select pg_temp.batch(jsonb_set(pg_temp.records(),'{0,prompt}','"Changed"'),false)$$,
  '23505','import_request_key_reused_with_different_payload','mutating a used request key fails');
select is((public.get_academic_question_catalog('{"grade":"Grade 9","subject":"Mathematics","skill":"G9-BANK-FIXTURE-HCF",
  "difficulty":"2","cognitiveLevel":"routine","status":"draft","search":"Q.INGEST.TEST.0-1_D2"}',1)->>'total')::int,1,
  'combined catalog filters return the expected draft');
select is(public.get_academic_question_review(pg_temp.version_id())->'source'->>'confidence','medium','source evidence loads inside review bundle');

select lives_ok($$select public.review_question_version_action(pg_temp.version_id(),'submit_for_review','Submission note')$$,'existing transition submits draft');
select throws_ok($$select public.review_question_version_action(pg_temp.version_id(),'approve')$$,
  '23514','publication_permission_and_extraction_resolution_required','canonical approval requires source clearance');
select lives_ok($$select public.clear_academic_question_for_approval(pg_temp.version_id(),'Permission fixture','Compared the diagram and source answer.')$$,
  'administrator records source clearance');
select lives_ok($$select public.review_question_version_action(pg_temp.version_id(),'reject','Review evidence needs a second check')$$,'existing rejection works');
select is(public.get_academic_question_review(pg_temp.version_id())->>'clearance',null,'rejection invalidates clearance');
select lives_ok($$select public.review_question_version_action(pg_temp.version_id(),'submit_for_review')$$,'rejected version may return to review');
select lives_ok($$select public.clear_academic_question_for_approval(pg_temp.version_id(),'Permission fixture','Warnings resolved.')$$,'clearance can be recorded again');
select lives_ok($$select public.review_question_version_action(pg_temp.version_id(),'approve','Academic approval')$$,'cleared question approves through existing RPC');
select is((select event->>'reviewerId' from jsonb_array_elements(
  public.get_academic_question_review(pg_temp.version_id())->'reviewHistory') event where event->>'action'='approved'),
  pg_temp.identity(11)::text,
  'review history exposes authenticated reviewer identity');
select throws_ok($$select public.save_academic_question_edits(pg_temp.version_id(),
  '{"primarySkillId":"bd720000-0000-4000-8000-000000000011","answerConfig":{"type":"numeric","accepted":["6"]}}','')$$,
  '55000','draft_not_editable_create_revision','approved content cannot be edited');
with deleted as (
  delete from public.question_version_skill_links where question_version_id=pg_temp.version_id() returning skill_id
) select is((select count(*) from deleted),0::bigint,'direct deletion cannot change the approved skill links');
with deleted as (
  delete from public.question_hints where question_version_id=pg_temp.version_id() returning id
) select is((select count(*) from deleted),0::bigint,'direct deletion cannot change an approved hint ladder');
select lives_ok($$select public.create_learning_question_revision(pg_temp.version_id(),'Correct a hint')$$,'approved source yields an editable revision');
select lives_ok($$select public.create_learning_question_revision(pg_temp.version_id(),'Additional revision')$$,'revision numbering is safe when revisiting an older version');
select results_eq($$
  select version_number,review_status::text from public.question_versions where question_item_id=(
    select id from public.question_items where item_code='Q.INGEST.TEST.0-1_D2') order by version_number
  $$,$$values (1,'approved'::text),(2,'draft'::text),(3,'draft'::text)$$,'prior approved content stays immutable');

select lives_ok($$
  select public.save_academic_question_edits(v.id, jsonb_build_object(
    'itemCode',i.item_code,'primarySkillId',k.id,'activityType','independent_practice',
    'cognitiveLevel','routine','representation','verbal','calculatorPolicy','not_applicable',
    'prompt','Find the HCF of 12 and 18.','answerConfig','{"type":"numeric","accepted":["6"]}'::jsonb,
    'marks',1,'solution','Compare the common factors.','materialChangeNote','Clarify the method',
    'hints','[{"level":1,"prompt":"Start with the factors of 12."}]'::jsonb),
    'Source answer 6 was independently checked.')
  from public.question_items i
  join public.question_versions v on v.question_item_id=i.id and v.version_number=2
  cross join public.curriculum_skills k
  where i.item_code='Q.INGEST.TEST.0-1_D2' and k.skill_code='G9-BANK-FIXTURE-HCF'
$$,'edit RPC saves a revision and its memorandum through the canonical draft path');
select is((select public.get_academic_question_review(v.id)->>'academicMemo' from public.question_versions v
  where v.question_item_id=(select question_item_id from public.question_versions where id=pg_temp.version_id())
    and v.version_number=2),'Source answer 6 was independently checked.','revision stores the edited memorandum');
select is((select solution from public.question_versions where id=pg_temp.version_id()),
  'The largest common factor is 6.','editing a revision preserves the approved solution');
select throws_ok($$select public.save_academic_question_edits(pg_temp.version_id(),
  '{}'::jsonb,'Updated memo')$$,'55000','draft_not_editable_create_revision','approved memorandum remains immutable');
select set_config('packet02.approved_version',pg_temp.version_id()::text,true);
select set_config('packet02.draft_version', (select v.id::text from public.question_versions v
  where v.question_item_id=(select question_item_id from public.question_versions where id=pg_temp.version_id())
    and v.version_number=2), true);
select lives_ok($$select public.review_question_version_action(current_setting('packet02.draft_version')::uuid,'submit_for_review')$$,
  'edited draft can be submitted through the established review workflow');
select lives_ok($$select public.review_question_version_action(current_setting('packet02.draft_version')::uuid,'reject','Needs further review')$$,
  'edited version can be rejected without affecting the earlier approval');

select lives_ok($$insert into storage.objects(bucket_id,name) select 'academic-question-evidence',id::text||'/diagram.png'
  from public.question_items where item_code='Q.INGEST.TEST.0-1_D2'$$,'administrator can attach approved-format private evidence');
select is((select count(*) from storage.objects where bucket_id='academic-question-evidence'),1::bigint,'administrator can inspect private evidence');

select pg_temp.actor(2);
select throws_ok($$select public.get_academic_question_catalog()$$,'42501','not_authorized','learner cannot search unpublished bank');
select throws_ok($$select pg_temp.batch(pg_temp.records(),false)$$,'42501','not_authorized','learner cannot import drafts');
select throws_ok($$select public.get_academic_question_review(pg_temp.identity(90))$$,'42501','not_authorized','learner cannot see answer keys or source notes');
select is((select count(*) from public.question_versions where prompt='Find the HCF of 12 and 18.'),0::bigint,'learner cannot read question table rows');
select is((select count(*) from public.get_learning_question(current_setting('packet02.approved_version')::uuid)),
  1::bigint,'cleared and approved content still uses the canonical learner question projection');
select is((select count(*) from public.get_learning_question(current_setting('packet02.draft_version')::uuid)),
  0::bigint,'learner question endpoint does not serve a rejected revision');
select is((select count(*) from storage.objects where bucket_id='academic-question-evidence'),0::bigint,'learner cannot list evidence');
select pg_temp.actor(3);
select is((select count(*) from public.question_versions where prompt='Find the HCF of 12 and 18.'),0::bigint,
  'existing tutor access does not expose imported content');
select throws_ok($$select public.get_learning_question_import_batches()$$,'42501','not_authorized','tutor cannot inspect staff import receipts');
select pg_temp.actor(4);
select throws_ok($$select public.get_academic_question_filters()$$,'42501','not_authorized','suspended administrator cannot access the bank');
select is((select count(*) from storage.objects where bucket_id='academic-question-evidence'),0::bigint,
  'suspended administrator cannot read the evidence bucket');
reset role;
set local role anon;
select throws_ok($$select public.get_academic_question_filters()$$,'42501',null,'anon lacks execute on academic catalogue RPCs');
reset role;
select is((select public from storage.buckets where id='academic-question-evidence'),false,'evidence bucket is private');

select * from finish();
rollback;
