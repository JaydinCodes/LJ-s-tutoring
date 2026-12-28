-- Packet 11A (Migration 2 of 3): POPIA Erasure, Access Export, Tutor Deletion,
-- Deletion Stage Lease-Token Validation, and Hosted-Safe Retention Cleanup.
--
-- Addresses: C-02, C-03.
-- Key fixes:
-- - Fixes independent_practice_questions -> learning_attempts ON DELETE RESTRICT
--   FK crash during student erasure and retention cleanup.
-- - Adds independent practice, Moodle learner links/tokens, student progress
--   reports (+ Storage bucket), communications (delete non-financial, redact
--   financial delivery proof), session_participants, submission attempts,
--   notification outbox, legacy adaptive learning tables, and extended
--   students/profiles/sessions columns to erasure/export/retention.
-- - Retains issued/paid student-invoice-documents PDFs under 7-year SARS hold
--   while deleting draft/unissued invoice PDFs and student-progress-reports PDFs.
-- - Hardens erase_tutor_data (account_status, organization_members, audit_log,
--   tutor_recommendation_decisions; retains safeguarding tutor_vetting_records).
-- - Adds optional p_claim_token lease verification to all student & tutor
--   deletion stage RPCs (preserving existing 1-arg/2-arg test callers while
--   enforcing active lease checks whenever p_claim_token is supplied).
-- - Removes SQL DELETE FROM storage.objects from execute_retention_cleanup and
--   returns expired_storage_manifest for service-role Storage API cleanup, plus
--   90-day rolling cleanup for edge_function_rate_limit_events.

begin;

-- ===========================================================================
-- 1. Extend private.student_learning_privacy_manifest() in strict FK order
-- ===========================================================================
create or replace function private.student_learning_privacy_manifest()
returns table(table_name text, subject_filter text, activity_column text)
language sql immutable set search_path = '' as $$
  values
    ('topic_mastery_evaluation_evidence', 'topic_mastery_evaluation_id in (select id from public.topic_mastery_evaluations where student_id = $1)', null),
    ('topic_mastery_evaluation_skill_evidence', 'topic_mastery_evaluation_id in (select id from public.topic_mastery_evaluations where student_id = $1)', null),
    ('topic_mastery_evaluations', 'student_id = $1', 'created_at'),
    ('learning_assessment_reassessment_authorizations', 'student_id = $1', 'authorised_at'),
    ('learning_assessment_session_extensions', 'learning_assessment_session_id in (select id from public.learning_assessment_sessions where student_id = $1)', 'authorised_at'),
    ('learning_assessment_session_question_results', 'learning_assessment_session_id in (select id from public.learning_assessment_sessions where student_id = $1)', 'created_at'),
    ('learning_assessment_session_answers', 'learning_assessment_session_question_id in (select question.id from public.learning_assessment_session_questions question join public.learning_assessment_sessions session on session.id = question.learning_assessment_session_id where session.student_id = $1)', 'updated_at'),
    ('learning_assessment_session_answer_events', 'learning_assessment_session_id in (select id from public.learning_assessment_sessions where student_id = $1)', 'created_at'),
    ('learning_assessment_session_questions', 'learning_assessment_session_id in (select id from public.learning_assessment_sessions where student_id = $1)', null),
    ('learning_assessment_sessions', 'student_id = $1', 'greatest(created_at, started_at, expires_at, submitted_at, finalised_at)'),
    ('qualifying_assignment_mastery_evidence', 'student_id = $1', 'greatest(created_at, qualified_at)'),
    ('learning_retention_check_events', 'retention_check_id in (select id from public.learning_retention_checks where student_id = $1)', 'occurred_at'),
    ('learning_retention_checks', 'student_id = $1', 'greatest(created_at, due_at, completed_at)'),
    ('intervention_outcomes', 'tutor_intervention_id in (select id from public.tutor_interventions where student_id = $1)', 'recorded_at'),
    ('tutor_interventions', 'student_id = $1', 'greatest(created_at, planned_at, delivered_at)'),
    ('learning_recommendation_reasons', 'recommendation_id in (select id from public.grade9_learning_recommendations where student_id = $1)', null),
    ('grade9_learning_recommendations', 'student_id = $1', 'greatest(created_at, closed_at)'),
    ('skill_mastery_evaluation_evidence', 'mastery_evaluation_id in (select id from public.skill_mastery_evaluations where student_id = $1)', null),
    ('skill_mastery_evaluations', 'student_id = $1', 'greatest(created_at, determined_at)'),
    ('learner_misconception_evidence', 'learner_misconception_id in (select id from public.learner_misconceptions where student_id = $1)', 'created_at'),
    ('learner_misconceptions', 'student_id = $1', 'greatest(created_at, determined_at)'),
    ('learning_attempt_reviews', 'learning_attempt_id in (select id from public.learning_attempts where student_id = $1)', 'greatest(created_at, reviewed_at)'),
    ('learning_attempt_skill_evidence', 'learning_attempt_id in (select id from public.learning_attempts where student_id = $1)', 'recorded_at'),
    ('learning_attempt_hint_events', 'learning_attempt_id in (select id from public.learning_attempts where student_id = $1)', 'opened_at'),
    -- Must precede learning_attempts because independent_practice_questions.attempt_id
    -- references public.learning_attempts(id) ON DELETE RESTRICT.
    ('independent_practice_questions', 'session_id in (select id from public.independent_practice_sessions where student_id = $1)', 'assigned_at'),
    ('independent_practice_sessions', 'student_id = $1', 'greatest(created_at, completed_at)'),
    ('learning_attempts', 'student_id = $1', 'greatest(created_at, occurred_at, evaluated_at)'),
    ('learner_activity_progress', 'student_id = $1', 'greatest(started_at, completed_at)'),
    ('student_learning_journey_context', 'student_id = $1', 'updated_at'),
    -- Legacy adaptive-learning foundation tables (FK-ordered: decisions before recommendations).
    ('tutor_recommendation_decisions', 'recommendation_id in (select id from public.learning_recommendations where student_id = $1)', 'decided_at'),
    ('recommendation_decisions', 'recommendation_id in (select id from public.learning_recommendations where student_id = $1)', 'decided_at'),
    ('learning_recommendations', 'student_id = $1', 'greatest(proposed_at, decided_at)'),
    ('learner_question_type_state', 'student_id = $1', 'computed_at'),
    ('learner_skill_state', 'student_id = $1', 'computed_at'),
    ('learning_evidence', 'student_id = $1', 'greatest(created_at, observed_at, reviewed_at)');
$$;

revoke all on function private.student_learning_privacy_manifest()
from public, anon, authenticated, service_role;

-- ===========================================================================
-- 2. Storage manifest: include student-progress-reports; retain issued/paid
--    student-invoice-documents under 7-year SARS financial hold (delete drafts only)
-- ===========================================================================
create or replace function public.get_student_privacy_storage_manifest(p_request_id uuid)
returns table(bucket_id text, object_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_auth_user_id uuid;
begin
  select pr.subject_student_id, pr.processing_subject_auth_user_id
  into v_student_id, v_auth_user_id
  from public.privacy_requests pr
  where pr.id = p_request_id
    and pr.request_type = 'deletion';

  if v_student_id is null then
    raise exception 'privacy_request_subject_required' using errcode = '23514';
  end if;

  return query
  select distinct o.bucket_id::text, o.name::text
  from storage.objects o
  where (
      (
        v_auth_user_id is not null
        and o.owner_id = v_auth_user_id::text
        and o.bucket_id <> 'student-invoice-documents'
      )
      or (
        o.bucket_id = 'assignment-submissions'
        and (storage.foldername(o.name))[1] = v_student_id::text
      )
      or (
        o.bucket_id = 'student-progress-reports'
        and (
          (storage.foldername(o.name))[1] = v_student_id::text
          or exists (
            select 1
            from public.student_progress_reports r
            where r.student_id = v_student_id
              and o.name in (
                r.pdf_storage_path,
                r.student_id::text || '/' || r.report_number || '.pdf'
              )
          )
        )
      )
      or (
        -- Delete ONLY draft/unissued invoice PDFs; issued/voided invoice and
        -- payment receipt PDFs are retained under 7-year statutory financial hold.
        o.bucket_id = 'student-invoice-documents'
        and (storage.foldername(o.name))[1] = v_student_id::text
        and not exists (
          select 1
          from public.student_invoices i
          where i.student_id = v_student_id
            and i.state in ('issued', 'voided')
            and i.invoice_number is not null
            and o.name in (
              i.student_id::text || '/' || i.invoice_number || '/invoice_' || i.id::text || '-original.pdf',
              i.student_id::text || '/' || i.invoice_number || '/invoice_' || i.id::text || '-voided.pdf'
            )
        )
        and not exists (
          select 1
          from public.payment_receipts r
          join public.student_invoices i on i.payment_id = r.payment_id
          where i.student_id = v_student_id
            and i.invoice_number is not null
            and o.name in (
              i.student_id::text || '/' || i.invoice_number || '/receipt_' || r.id::text || '-original.pdf',
              i.student_id::text || '/' || i.invoice_number || '/receipt_' || r.id::text || '-reversed.pdf'
            )
        )
      )
    )
  order by 1, 2;
end;
$$;

revoke all on function public.get_student_privacy_storage_manifest(uuid)
from public, anon, authenticated, service_role;
grant execute on function public.get_student_privacy_storage_manifest(uuid)
to service_role;

-- ===========================================================================
-- 3. Extend public.export_student_data(uuid) to cover all student-linked domains
-- ===========================================================================
alter function public.export_student_data(uuid)
  rename to export_student_data_before_packet11a;
alter function public.export_student_data_before_packet11a(uuid)
  set schema private;
revoke all on function private.export_student_data_before_packet11a(uuid)
from public, anon, authenticated, service_role;

create function public.export_student_data(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  return private.export_student_data_before_packet11a(p_student_id)
    || jsonb_build_object(
      'competency_evidence', (
        select coalesce(jsonb_agg(to_jsonb(ce) order by ce.recorded_at, ce.id), '[]'::jsonb)
        from public.competency_evidence ce
        where ce.student_id = p_student_id
      ),
      'assignment_marking_reviews', (
        select coalesce(jsonb_agg(to_jsonb(mr) order by mr.created_at, mr.submission_id, mr.submission_revision), '[]'::jsonb)
        from public.assignment_marking_reviews mr
        join public.assignment_submissions s on s.id = mr.submission_id
        where s.student_id = p_student_id
      ),
      'assignment_submission_attempts', (
        select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at, a.id), '[]'::jsonb)
        from public.assignment_submission_attempts a
        where a.student_id = p_student_id
      ),
      'assignment_student_targets', (
        select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at, t.assignment_id), '[]'::jsonb)
        from public.assignment_student_targets t
        where t.student_id = p_student_id
      ),
      'student_progress_reports', (
        select coalesce(jsonb_agg(to_jsonb(r) order by r.period_start, r.id), '[]'::jsonb)
        from public.student_progress_reports r
        where r.student_id = p_student_id
      ),
      'communication_preferences', (
        select to_jsonb(cp)
        from public.communication_preferences cp
        where cp.student_id = p_student_id
      ),
      'communication_messages', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', cm.id,
              'channel', cm.channel,
              'category', cm.category,
              'recipient_name', cm.recipient_name,
              'recipient_email', cm.recipient_email,
              'recipient_phone', cm.recipient_phone,
              'subject', cm.subject_snapshot,
              'body', cm.body_snapshot,
              'document_kind', cm.document_kind,
              'document_id', cm.document_id,
              'status', cm.status,
              'created_at', cm.created_at,
              'sent_at', cm.sent_at,
              'delivery_events', (
                select coalesce(jsonb_agg(jsonb_build_object(
                  'event_type', de.event_type,
                  'status', de.status,
                  'occurred_at', de.occurred_at
                ) order by de.created_at, de.id), '[]'::jsonb)
                from public.communication_delivery_events de
                where de.message_id = cm.id
              )
            )
            order by cm.created_at, cm.id
          ),
          '[]'::jsonb
        )
        from public.communication_messages cm
        where cm.student_id = p_student_id
      ),
      'session_participants', (
        select coalesce(jsonb_agg(to_jsonb(sp) order by sp.created_at, sp.id), '[]'::jsonb)
        from public.session_participants sp
        where sp.student_id = p_student_id
      ),
      -- Export non-secret Moodle linkage metadata only; never expose ws_token.
      'moodle_learner_links', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', l.id,
              'organization_id', l.organization_id,
              'student_id', l.student_id,
              'moodle_user_id', l.moodle_user_id,
              'status', l.status,
              'created_at', l.created_at,
              'revoked_at', l.revoked_at
            )
            order by l.created_at, l.id
          ),
          '[]'::jsonb
        )
        from private.moodle_learner_links l
        where l.student_id = p_student_id
      )
    );
end;
$$;

revoke all on function public.export_student_data(uuid)
from public, anon, authenticated, service_role;
grant execute on function public.export_student_data(uuid)
to authenticated;

-- ===========================================================================
-- 4. Student deletion stage RPCs with optional p_claim_token lease verification
--    + full POPIA erasure coverage in erase_student_privacy_data
-- ===========================================================================
drop function if exists public.mark_student_privacy_auth_banned(uuid);
create function public.mark_student_privacy_auth_banned(
  p_request_id uuid,
  p_claim_token uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.privacy_requests%rowtype;
begin
  select * into v_req
  from public.privacy_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'privacy_request_not_found' using errcode = 'P0002';
  end if;

  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'privacy_deletion_lease_lost' using errcode = '55P03';
  end if;

  if v_req.processing_state not in ('locked', 'auth_banned') then
    raise exception 'invalid_privacy_deletion_stage:%', v_req.processing_state
      using errcode = '23514';
  end if;

  update public.privacy_requests
  set processing_state = 'auth_banned',
      last_error = null,
      updated_at = now()
  where id = p_request_id;
end;
$$;

drop function if exists public.record_student_privacy_storage_manifest(uuid, integer);
create function public.record_student_privacy_storage_manifest(
  p_request_id uuid,
  p_files_expected integer,
  p_claim_token uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.privacy_requests%rowtype;
begin
  if p_files_expected < 0 then
    raise exception 'invalid_storage_files_expected' using errcode = '23514';
  end if;

  select * into v_req
  from public.privacy_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'privacy_request_not_found' using errcode = 'P0002';
  end if;

  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'privacy_deletion_lease_lost' using errcode = '55P03';
  end if;

  if v_req.processing_state not in ('auth_banned', 'storage_deleted') then
    raise exception 'invalid_privacy_deletion_stage' using errcode = '23514';
  end if;

  update public.privacy_requests
  set storage_files_expected = greatest(storage_files_expected, p_files_expected),
      updated_at = now()
  where id = p_request_id;
end;
$$;

drop function if exists public.mark_student_privacy_storage_deleted(uuid, integer);
create function public.mark_student_privacy_storage_deleted(
  p_request_id uuid,
  p_files_removed integer,
  p_claim_token uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.privacy_requests%rowtype;
begin
  if p_files_removed < 0 then
    raise exception 'invalid_storage_files_removed' using errcode = '23514';
  end if;

  select * into v_req
  from public.privacy_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'privacy_request_not_found' using errcode = 'P0002';
  end if;

  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'privacy_deletion_lease_lost' using errcode = '55P03';
  end if;

  if v_req.processing_state not in ('auth_banned', 'storage_deleted') then
    raise exception 'invalid_privacy_deletion_stage:%', v_req.processing_state using errcode = '23514';
  end if;

  update public.privacy_requests
  set processing_state = 'storage_deleted',
      storage_files_removed = greatest(storage_files_removed, p_files_removed, v_req.storage_files_expected),
      last_error = null,
      updated_at = now()
  where id = p_request_id;
end;
$$;

alter function public.erase_student_privacy_data(uuid)
  rename to erase_student_privacy_data_before_packet11a;
alter function public.erase_student_privacy_data_before_packet11a(uuid)
  set schema private;
revoke all on function private.erase_student_privacy_data_before_packet11a(uuid)
from public, anon, authenticated, service_role;

create function public.erase_student_privacy_data(
  p_request_id uuid,
  p_claim_token uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.privacy_requests%rowtype;
  v_student_id uuid;
  v_profile_id uuid;
  v_counts jsonb;
  v_extra jsonb := '{}'::jsonb;
  v_count integer;
begin
  select * into v_req
  from public.privacy_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'privacy_request_not_found' using errcode = 'P0002';
  end if;

  if v_req.request_type <> 'deletion' then
    raise exception 'privacy_request_is_not_deletion' using errcode = '23514';
  end if;

  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'privacy_deletion_lease_lost' using errcode = '55P03';
  end if;

  if v_req.processing_state = 'db_erased' then
    return coalesce(v_req.result -> 'db_erasure_counts', '{}'::jsonb);
  end if;

  if v_req.processing_state <> 'storage_deleted' then
    raise exception 'invalid_privacy_deletion_stage:%', v_req.processing_state using errcode = '23514';
  end if;

  v_student_id := v_req.subject_student_id;
  v_profile_id := v_req.subject_profile_id;
  if v_student_id is null or v_profile_id is null then
    raise exception 'privacy_request_subject_required' using errcode = '23514';
  end if;

  -- Resolve Moodle before erasing its retry state. The Packet 12 migration
  -- adds the confirmation column and must ship with this worker contract.
  if exists (
    select 1 from private.moodle_learner_links
    where student_id = v_student_id and privacy_suspended_at is null
  ) then
    raise exception 'moodle_privacy_suspension_required' using errcode = '23514';
  end if;

  -- Run prior learning + core + invoicing erasure chain (learning manifest now
  -- deletes independent_practice_questions/sessions before learning_attempts).
  v_counts := private.erase_student_privacy_data_before_packet11a(p_request_id);

  -- Delete Moodle tokens and learner identity links (students row is tombstoned,
  -- not deleted, so ON DELETE CASCADE never triggers).
  delete from private.moodle_learner_tokens
  where learner_link_id in (
    select l.id from private.moodle_learner_links l where l.student_id = v_student_id
  );
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('moodle_learner_tokens_deleted', v_count);

  delete from private.moodle_learner_links where student_id = v_student_id;
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('moodle_learner_links_deleted', v_count);

  -- Delete academic progress reports (PDFs already deleted via storage manifest).
  delete from public.student_progress_reports where student_id = v_student_id;
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('student_progress_reports_deleted', v_count);

  -- Communications: delete preferences & non-financial messages; redact financial
  -- invoice/receipt messages in-place while retaining status/timestamp/invoice link.
  delete from public.communication_preferences where student_id = v_student_id;
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('communication_preferences_deleted', v_count);

  delete from public.communication_delivery_events
  where message_id in (
    select m.id from public.communication_messages m
    where m.student_id = v_student_id
      and m.category not in ('invoice', 'receipt')
  );
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('communication_delivery_events_deleted', v_count);

  delete from public.communication_messages
  where student_id = v_student_id
    and category not in ('invoice', 'receipt');
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('communication_messages_deleted', v_count);

  update public.communication_messages
  set guardian_id = null,
      recipient_name = '[redacted]',
      recipient_email = case when channel = 'email' then 'redacted@removed.invalid' else null end,
      recipient_phone = case when channel = 'whatsapp' then '0000000000' else null end,
      subject_snapshot = case when subject_snapshot is not null then '[redacted]' else null end,
      body_snapshot = '[redacted]',
      variables_json = '{}'::jsonb,
      status = case when status in ('scheduled', 'queued', 'processing', 'failed', 'dead_lettered', 'blocked')
        then 'cancelled' else status end,
      claim_token = null,
      lease_expires_at = null,
      blocked_reason = 'subject_erased',
      last_error = null,
      updated_at = now()
  where student_id = v_student_id
    and category in ('invoice', 'receipt');
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('financial_communication_messages_redacted', v_count);

  update public.communication_delivery_events
  set payload_json = '{}'::jsonb
  where message_id in (
    select m.id from public.communication_messages m
    where m.student_id = v_student_id
      and m.category in ('invoice', 'receipt')
  );

  -- Delete submission staging attempts, explicit assignment targets, and outbox rows.
  delete from public.assignment_submission_attempts where student_id = v_student_id;
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('assignment_submission_attempts_deleted', v_count);

  delete from public.assignment_student_targets where student_id = v_student_id;
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('assignment_student_targets_deleted', v_count);

  delete from public.notification_outbox_events where student_id = v_student_id;
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('notification_outbox_events_deleted', v_count);

  -- Strip free-text notes from session_participants & newer session columns.
  update public.session_participants
  set lesson_notes = null,
      updated_at = now()
  where student_id = v_student_id;
  get diagnostics v_count = row_count;
  v_extra := v_extra || jsonb_build_object('session_participants_anonymized', v_count);

  update public.sessions
  set cancellation_reason = null
  where student_id = v_student_id
    and cancellation_reason is not null;

  update public.session_history h
  set before_json = case
        when h.before_json is null then null
        else h.before_json - 'cancellation_reason'
      end,
      after_json = case
        when h.after_json is null then null
        else h.after_json - 'cancellation_reason'
      end
  where exists (
    select 1 from public.sessions s
    where s.id = h.session_id and s.student_id = v_student_id
  );

  -- Scrub newer students PII/billing columns and mark profile suspended.
  update public.students
  set subjects = '{}'::text[],
      default_hourly_rate = null,
      payment_arrangement_notes = null,
      enrolment_notes = null,
      archived_at = coalesce(archived_at, now())
  where id = v_student_id;

  update public.profiles
  set account_status = 'suspended',
      updated_at = now()
  where id = v_profile_id;

  v_counts := coalesce(v_counts, '{}'::jsonb) || v_extra;

  update public.privacy_requests
  set result = coalesce(result, '{}'::jsonb) || jsonb_build_object('db_erasure_counts', v_counts),
      updated_at = now()
  where id = p_request_id;

  return v_counts;
end;
$$;

drop function if exists public.mark_student_privacy_auth_deleted(uuid);
create function public.mark_student_privacy_auth_deleted(
  p_request_id uuid,
  p_claim_token uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.privacy_requests%rowtype;
begin
  select * into v_req
  from public.privacy_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'privacy_request_not_found' using errcode = 'P0002';
  end if;

  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'privacy_deletion_lease_lost' using errcode = '55P03';
  end if;

  if v_req.processing_state not in ('db_erased', 'auth_deleted') then
    raise exception 'invalid_privacy_deletion_stage:%', v_req.processing_state
      using errcode = '23514';
  end if;

  update public.privacy_requests
  set processing_state = 'auth_deleted',
      last_error = null,
      updated_at = now()
  where id = p_request_id;
end;
$$;

drop function if exists public.finalize_student_privacy_deletion(uuid);
create function public.finalize_student_privacy_deletion(
  p_request_id uuid,
  p_claim_token uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.privacy_requests%rowtype;
  v_receipt public.privacy_deletion_receipts%rowtype;
  v_financial_hold boolean;
  v_counts jsonb;
begin
  select * into v_req
  from public.privacy_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'privacy_request_not_found' using errcode = 'P0002';
  end if;

  if v_req.processing_state = 'completed' then
    select * into v_receipt from public.privacy_deletion_receipts where request_id = p_request_id;
    return jsonb_build_object('completed', true, 'receipt_id', v_receipt.id, 'completed_at', v_receipt.completed_at);
  end if;

  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'privacy_deletion_lease_lost' using errcode = '55P03';
  end if;

  if v_req.processing_state <> 'auth_deleted' then
    raise exception 'invalid_privacy_deletion_stage:%', v_req.processing_state using errcode = '23514';
  end if;

  v_financial_hold := coalesce((v_req.result ->> 'financial_hold')::boolean, false);
  v_counts := coalesce(v_req.result -> 'db_erasure_counts', '{}'::jsonb);

  insert into public.privacy_deletion_receipts (
    request_id, manifest_version, financial_hold, storage_files_removed,
    db_erasure_counts, auth_account_deleted
  ) values (
    p_request_id,
    coalesce(v_req.result ->> 'manifest_version', 'PRIV-02-learning-v1'),
    v_financial_hold,
    greatest(v_req.storage_files_removed, v_req.storage_files_expected),
    v_counts,
    true
  ) on conflict (request_id) do nothing;

  select * into v_receipt from public.privacy_deletion_receipts where request_id = p_request_id;

  update public.privacy_requests
  set status = 'approved',
      processing_state = 'completed',
      subject_student_id = null,
      subject_profile_id = null,
      processing_subject_auth_user_id = null,
      processing_claim_token = null,
      processing_lease_expires_at = null,
      notes = null,
      result = jsonb_build_object(
        'completed', true,
        'manifest_version', v_receipt.manifest_version,
        'receipt_id', v_receipt.id,
        'completed_at', v_receipt.completed_at
      ),
      processing_completed_at = v_receipt.completed_at,
      last_error = null,
      updated_at = now()
  where id = p_request_id;

  perform public.log_audit_event(
    'privacy.deletion_completed',
    'privacy_request',
    p_request_id::text,
    jsonb_build_object('stage', 'completed', 'manifest_version', v_receipt.manifest_version, 'receipt_id', v_receipt.id)
  );

  return jsonb_build_object('completed', true, 'receipt_id', v_receipt.id, 'completed_at', v_receipt.completed_at);
end;
$$;

revoke all on function public.mark_student_privacy_auth_banned(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.record_student_privacy_storage_manifest(uuid, integer, uuid) from public, anon, authenticated, service_role;
revoke all on function public.mark_student_privacy_storage_deleted(uuid, integer, uuid) from public, anon, authenticated, service_role;
revoke all on function public.erase_student_privacy_data(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.mark_student_privacy_auth_deleted(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.finalize_student_privacy_deletion(uuid, uuid) from public, anon, authenticated, service_role;

grant execute on function public.mark_student_privacy_auth_banned(uuid, uuid) to service_role;
grant execute on function public.record_student_privacy_storage_manifest(uuid, integer, uuid) to service_role;
grant execute on function public.mark_student_privacy_storage_deleted(uuid, integer, uuid) to service_role;
grant execute on function public.erase_student_privacy_data(uuid, uuid) to service_role;
grant execute on function public.mark_student_privacy_auth_deleted(uuid, uuid) to service_role;
grant execute on function public.finalize_student_privacy_deletion(uuid, uuid) to service_role;

-- ===========================================================================
-- 5. Tutor deletion stage RPCs with claim_token verification & complete erasure
-- ===========================================================================
drop function if exists public.mark_tutor_deletion_auth_banned(uuid);
create function public.mark_tutor_deletion_auth_banned(
  p_request_id uuid,
  p_claim_token uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.tutor_deletion_requests%rowtype;
begin
  select * into v_req from public.tutor_deletion_requests where id = p_request_id for update;
  if not found then raise exception 'tutor_deletion_request_not_found' using errcode = 'P0002'; end if;
  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'tutor_deletion_lease_lost' using errcode = '55P03';
  end if;
  if v_req.processing_state not in ('locked', 'auth_banned') then
    raise exception 'invalid_tutor_deletion_stage:%', v_req.processing_state using errcode = '23514';
  end if;
  update public.tutor_deletion_requests set processing_state = 'auth_banned', last_error = null where id = p_request_id;
end;
$$;

drop function if exists public.record_tutor_deletion_storage_manifest(uuid, integer);
create function public.record_tutor_deletion_storage_manifest(
  p_request_id uuid,
  p_files_expected integer,
  p_claim_token uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.tutor_deletion_requests%rowtype;
begin
  if p_files_expected < 0 then raise exception 'invalid_storage_files_expected' using errcode = '23514'; end if;
  select * into v_req from public.tutor_deletion_requests where id = p_request_id for update;
  if not found then raise exception 'tutor_deletion_request_not_found' using errcode = 'P0002'; end if;
  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'tutor_deletion_lease_lost' using errcode = '55P03';
  end if;
  if v_req.processing_state not in ('auth_banned', 'storage_deleted') then
    raise exception 'invalid_tutor_deletion_stage' using errcode = '23514';
  end if;
  update public.tutor_deletion_requests
  set storage_files_expected = greatest(storage_files_expected, p_files_expected)
  where id = p_request_id;
end;
$$;

drop function if exists public.mark_tutor_deletion_storage_deleted(uuid, integer);
create function public.mark_tutor_deletion_storage_deleted(
  p_request_id uuid,
  p_files_removed integer,
  p_claim_token uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.tutor_deletion_requests%rowtype;
begin
  if p_files_removed < 0 then raise exception 'invalid_storage_files_removed' using errcode = '23514'; end if;
  select * into v_req from public.tutor_deletion_requests where id = p_request_id for update;
  if not found then raise exception 'tutor_deletion_request_not_found' using errcode = 'P0002'; end if;
  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'tutor_deletion_lease_lost' using errcode = '55P03';
  end if;
  if v_req.processing_state not in ('auth_banned', 'storage_deleted') then
    raise exception 'invalid_tutor_deletion_stage:%', v_req.processing_state using errcode = '23514';
  end if;
  if p_files_removed < v_req.storage_files_expected then
    raise exception 'tutor_storage_delete_count_mismatch' using errcode = '23514';
  end if;
  update public.tutor_deletion_requests
  set processing_state = 'storage_deleted',
      storage_files_removed = greatest(storage_files_removed, p_files_removed),
      last_error = null
  where id = p_request_id;
end;
$$;

drop function if exists public.erase_tutor_data(uuid);
create function public.erase_tutor_data(
  p_request_id uuid,
  p_claim_token uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.tutor_deletion_requests%rowtype;
  v_profile_id uuid;
  v_auth_user_id uuid;
  v_counts jsonb := '{}'::jsonb;
  v_count integer;
begin
  select * into v_request from public.tutor_deletion_requests where id = p_request_id for update;
  if not found then raise exception 'tutor_deletion_request_not_found' using errcode = 'P0002'; end if;
  if p_claim_token is not null
     and (
       v_request.processing_claim_token is distinct from p_claim_token
       or v_request.processing_lease_expires_at is null
       or v_request.processing_lease_expires_at <= now()
     ) then
    raise exception 'tutor_deletion_lease_lost' using errcode = '55P03';
  end if;
  if v_request.processing_state = 'database_erased' then return v_request.db_erasure_counts; end if;
  if v_request.processing_state <> 'storage_deleted' then
    raise exception 'invalid_tutor_deletion_stage:%', v_request.processing_state using errcode = '23514';
  end if;
  if v_request.storage_files_removed < v_request.storage_files_expected then
    raise exception 'tutor_storage_delete_count_mismatch' using errcode = '23514';
  end if;

  select profile_id into v_profile_id from public.tutors where id = v_request.tutor_id for update;
  if not found then raise exception 'tutor_not_found' using errcode = 'P0002'; end if;
  v_auth_user_id := coalesce(v_request.processing_subject_auth_user_id, v_request.auth_user_id);

  delete from public.tutor_documents where tutor_id = v_request.tutor_id; get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('tutor_documents_deleted', v_count);
  delete from public.tutor_availability_slots where tutor_id = v_request.tutor_id; get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('availability_slots_deleted', v_count);
  delete from public.tutor_applications where tutor_id = v_request.tutor_id; get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('applications_deleted', v_count);
  delete from public.volunteer_logs where tutor_id = v_request.tutor_id; get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('volunteer_logs_deleted', v_count);
  delete from public.organization_members where profile_id = v_profile_id; get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('organization_memberships_deleted', v_count);
  delete from public.community_answers where profile_id = v_profile_id;
  delete from public.community_challenge_submissions where profile_id = v_profile_id;
  delete from public.community_questions where profile_id = v_profile_id;
  delete from public.community_room_messages where profile_id = v_profile_id;
  delete from public.community_room_members where profile_id = v_profile_id;

  -- Scrub free-text rationale on tutor recommendation decisions.
  update public.tutor_recommendation_decisions
  set reason = '[redacted by tutor deletion]'
  where tutor_id = v_request.tutor_id;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('tutor_recommendation_decisions_anonymized', v_count);

  -- Retain safeguarding tutor_vetting_records reference (no free-text PII
  -- columns exist on the table); record retention count for compliance audit.
  select count(*) into v_count from public.tutor_vetting_records where tutor_id = v_request.tutor_id;
  v_counts := v_counts || jsonb_build_object('tutor_vetting_records_retained', v_count);

  -- Scrub identifiers and metadata from audit_log entries referencing the tutor.
  update public.audit_log a
  set actor_user_id = case
        when v_auth_user_id is not null and a.actor_user_id = v_auth_user_id then null
        else a.actor_user_id
      end,
      entity_id = case
        when a.entity_id in (
          v_request.tutor_id::text,
          v_profile_id::text,
          coalesce(v_auth_user_id::text, '')
        ) then null
        else a.entity_id
      end,
      metadata = '{}'::jsonb
  where (v_auth_user_id is not null and a.actor_user_id = v_auth_user_id)
     or a.entity_id in (
       v_request.tutor_id::text,
       v_profile_id::text,
       coalesce(v_auth_user_id::text, '')
     )
     or a.metadata @> jsonb_build_object('tutor_id', v_request.tutor_id)
     or a.metadata @> jsonb_build_object('profile_id', v_profile_id)
     or (v_auth_user_id is not null and a.metadata @> jsonb_build_object('auth_user_id', v_auth_user_id));
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('audit_rows_anonymized', v_count);

  update public.tutors
  set status = 'inactive', approval_status = 'rejected', approval_note = 'Deleted tutor account',
      hourly_rate = null, subjects = '{}'::text[], grades = '{}'::text[], qualification_band = null,
      qualified_subjects_json = null, teaching_preferences_json = null
  where id = v_request.tutor_id;

  delete from public.profile_identities where profile_id = v_profile_id;

  update public.profiles
  set auth_user_id = null,
      account_status = 'suspended',
      full_name = 'Deleted tutor',
      email = 'deleted-tutor+' || v_profile_id::text || '@removed.invalid',
      phone = null,
      updated_at = now()
  where id = v_profile_id;

  select count(*) into v_count from public.tutor_payments where tutor_id = v_request.tutor_id;
  v_counts := v_counts || jsonb_build_object('profile_anonymized', 1, 'tutor_tombstoned', 1, 'tutor_payments_retained', v_count);

  update public.tutor_deletion_requests
  set processing_state = 'database_erased', db_erasure_counts = v_counts, last_error = null
  where id = p_request_id;

  perform public.log_audit_event('tutor.deletion_database_erased', 'tutor_deletion_request', p_request_id::text, jsonb_build_object('stage', 'database_erased'));
  return v_counts;
end;
$$;

drop function if exists public.mark_tutor_deletion_auth_deleted(uuid);
create function public.mark_tutor_deletion_auth_deleted(
  p_request_id uuid,
  p_claim_token uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.tutor_deletion_requests%rowtype;
begin
  select * into v_req from public.tutor_deletion_requests where id = p_request_id for update;
  if not found then raise exception 'tutor_deletion_request_not_found' using errcode = 'P0002'; end if;
  if p_claim_token is not null
     and (
       v_req.processing_claim_token is distinct from p_claim_token
       or v_req.processing_lease_expires_at is null
       or v_req.processing_lease_expires_at <= now()
     ) then
    raise exception 'tutor_deletion_lease_lost' using errcode = '55P03';
  end if;
  if v_req.processing_state not in ('database_erased', 'auth_deleted') then
    raise exception 'invalid_tutor_deletion_stage:%', v_req.processing_state using errcode = '23514';
  end if;
  update public.tutor_deletion_requests set processing_state = 'auth_deleted', last_error = null where id = p_request_id;
end;
$$;

drop function if exists public.finalize_tutor_deletion(uuid);
create function public.finalize_tutor_deletion(
  p_request_id uuid,
  p_claim_token uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.tutor_deletion_requests%rowtype;
  v_receipt public.tutor_deletion_receipts%rowtype;
begin
  select * into v_request from public.tutor_deletion_requests where id = p_request_id for update;
  if not found then raise exception 'tutor_deletion_request_not_found' using errcode = 'P0002'; end if;
  if v_request.processing_state = 'completed' then
    select * into v_receipt from public.tutor_deletion_receipts where request_id = p_request_id;
    return jsonb_build_object('completed', true, 'receipt_id', v_receipt.id, 'completed_at', v_receipt.completed_at);
  end if;
  if p_claim_token is not null
     and (
       v_request.processing_claim_token is distinct from p_claim_token
       or v_request.processing_lease_expires_at is null
       or v_request.processing_lease_expires_at <= now()
     ) then
    raise exception 'tutor_deletion_lease_lost' using errcode = '55P03';
  end if;
  if v_request.processing_state <> 'auth_deleted' then
    raise exception 'invalid_tutor_deletion_stage:%', v_request.processing_state using errcode = '23514';
  end if;
  insert into public.tutor_deletion_receipts (request_id, manifest_version, storage_files_removed, db_erasure_counts, auth_account_deleted)
  values (p_request_id, 'TUT-DEL-01-v1', greatest(v_request.storage_files_removed, v_request.storage_files_expected), v_request.db_erasure_counts, true)
  on conflict (request_id) do nothing;
  select * into v_receipt from public.tutor_deletion_receipts where request_id = p_request_id;
  update public.tutor_deletion_requests
  set status = 'approved', processing_state = 'completed', processing_subject_auth_user_id = null,
      auth_user_id = null, processing_claim_token = null, processing_lease_expires_at = null,
      reason = null, processing_completed_at = v_receipt.completed_at, last_error = null
  where id = p_request_id;
  perform public.log_audit_event('tutor.deletion_completed', 'tutor_deletion_request', p_request_id::text, jsonb_build_object('stage', 'completed', 'receipt_id', v_receipt.id));
  return jsonb_build_object('completed', true, 'receipt_id', v_receipt.id, 'completed_at', v_receipt.completed_at);
end;
$$;

revoke all on function public.mark_tutor_deletion_auth_banned(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.record_tutor_deletion_storage_manifest(uuid, integer, uuid) from public, anon, authenticated, service_role;
revoke all on function public.mark_tutor_deletion_storage_deleted(uuid, integer, uuid) from public, anon, authenticated, service_role;
revoke all on function public.erase_tutor_data(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.mark_tutor_deletion_auth_deleted(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.finalize_tutor_deletion(uuid, uuid) from public, anon, authenticated, service_role;

grant execute on function public.mark_tutor_deletion_auth_banned(uuid, uuid) to service_role;
grant execute on function public.record_tutor_deletion_storage_manifest(uuid, integer, uuid) to service_role;
grant execute on function public.mark_tutor_deletion_storage_deleted(uuid, integer, uuid) to service_role;
grant execute on function public.erase_tutor_data(uuid, uuid) to service_role;
grant execute on function public.mark_tutor_deletion_auth_deleted(uuid, uuid) to service_role;
grant execute on function public.finalize_tutor_deletion(uuid, uuid) to service_role;

-- A stale or competing worker must not clear the current owner's lease or
-- overwrite its failure state. Record and release the lease atomically.
drop function public.record_student_privacy_deletion_error(uuid, text, text);
create function public.record_student_privacy_deletion_error(
  p_request_id uuid,
  p_stage text,
  p_error text,
  p_claim_token uuid
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.privacy_requests
  set last_error = left(
        coalesce(nullif(btrim(p_stage), ''), 'unknown') || ': ' ||
        coalesce(nullif(regexp_replace(btrim(p_error), '[^A-Za-z0-9_.:-]', '_', 'g'), ''), 'worker_failed'),
        240
      ),
      processing_claim_token = null,
      processing_lease_expires_at = null,
      updated_at = now()
  where id = p_request_id
    and processing_state <> 'completed'
    and processing_claim_token = p_claim_token
    and processing_lease_expires_at > now();

  if found then
    perform public.log_audit_event('privacy.deletion_failed', 'privacy_request', p_request_id::text,
      jsonb_build_object('stage', coalesce(nullif(btrim(p_stage), ''), 'unknown')));
  end if;
end;
$$;

drop function public.record_tutor_deletion_error(uuid, text, text);
create function public.record_tutor_deletion_error(
  p_request_id uuid,
  p_stage text,
  p_error text,
  p_claim_token uuid
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.tutor_deletion_requests
  set last_error = left(
        coalesce(nullif(btrim(p_stage), ''), 'unknown') || ': ' ||
        coalesce(nullif(regexp_replace(btrim(p_error), '[^A-Za-z0-9_.:-]', '_', 'g'), ''), 'worker_failed'),
        240
      ),
      processing_claim_token = null,
      processing_lease_expires_at = null
  where id = p_request_id
    and processing_state <> 'completed'
    and processing_claim_token = p_claim_token
    and processing_lease_expires_at > now();

  if found then
    perform public.log_audit_event('tutor.deletion_failed', 'tutor_deletion_request', p_request_id::text,
      jsonb_build_object('stage', coalesce(nullif(btrim(p_stage), ''), 'unknown')));
  end if;
end;
$$;

revoke all on function public.record_student_privacy_deletion_error(uuid, text, text, uuid) from public, anon, authenticated, service_role;
revoke all on function public.record_tutor_deletion_error(uuid, text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.record_student_privacy_deletion_error(uuid, text, text, uuid) to service_role;
grant execute on function public.record_tutor_deletion_error(uuid, text, text, uuid) to service_role;

-- Provider retries must be idempotent and must not enqueue redacted messages.
create or replace function public.record_communication_delivery(
  p_provider text,
  p_provider_message_id text,
  p_provider_event_id text,
  p_event_type text,
  p_status text,
  p_occurred_at timestamptz default now(),
  p_payload jsonb default '{}'::jsonb
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_message public.communication_messages%rowtype;
  v_event_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  select * into v_message from public.communication_messages
  where provider = p_provider and provider_message_id = p_provider_message_id for update;
  if not found then raise exception 'communication_message_not_found' using errcode = 'P0002'; end if;
  if v_message.status = 'cancelled' or v_message.blocked_reason = 'subject_erased' then return null; end if;

  insert into public.communication_delivery_events
    (message_id, provider, provider_event_id, event_type, status, occurred_at, payload_json)
  values (v_message.id, p_provider, nullif(left(p_provider_event_id, 240), ''), left(p_event_type, 120),
    nullif(left(p_status, 40), ''), p_occurred_at, coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, provider_event_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return (select id from public.communication_delivery_events
      where provider = p_provider and provider_event_id = left(p_provider_event_id, 240));
  end if;

  update public.communication_messages
  set delivered_at = case when p_status in ('delivered', 'read') then coalesce(delivered_at, p_occurred_at) else delivered_at end,
      read_at = case when p_status = 'read' then coalesce(read_at, p_occurred_at) else read_at end,
      failed_at = case when p_status = 'failed' then p_occurred_at else failed_at end,
      status = case
        when p_status = 'read' then 'read'
        when p_status = 'delivered' and status <> 'read' then 'delivered'
        when p_status = 'failed' and status not in ('delivered', 'read')
          then case when attempt_count < max_attempts then 'queued' else 'dead_lettered' end
        else status
      end,
      next_attempt_at = case when p_status = 'failed' and status not in ('delivered', 'read')
        then greatest(next_attempt_at, now() + interval '15 minutes') else next_attempt_at end,
      last_error = case when p_status = 'failed' then left(p_event_type, 300) else last_error end,
      updated_at = now()
  where id = v_message.id;

  return v_event_id;
end;
$$;

-- ===========================================================================
-- 6. Hosted-safe retention cleanup: return expired_storage_manifest instead of
--    attempting SQL DELETE FROM storage.objects, plus 90-day rate-limit & newer
--    domain cleanup
-- ===========================================================================
create or replace function private.execute_retention_cleanup(p_apply boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_security_cut timestamptz := now() - interval '90 days';
  v_academic_cut timestamptz := now() - interval '3 years';
  v_audit_cut timestamptz := now() - interval '5 years';
  v_financial_cut timestamptz := now() - interval '7 years';
  v_student record;
  v_entry record;
  v_latest timestamptz;
  v_activity timestamptz;
  v_eligible_students uuid[] := '{}';
  v_learning_counts jsonb := '{}'::jsonb;
  v_counts jsonb;
  v_count integer;
  v_submissions integer;
  v_submission_attempts integer;
  v_progress integer;
  v_progress_reports integer;
  v_comms_non_financial integer;
  v_comms_financial integer;
  v_outbox integer;
  v_rate_limits integer;
  v_audit integer;
  v_payments integer;
  v_tutor_payments integer;
  v_storage_manifest jsonb := '[]'::jsonb;
begin
  for v_student in select id from public.students order by id for update loop
    v_latest := null;
    for v_entry in select * from private.student_learning_privacy_manifest() where activity_column is not null loop
      execute format('select max(%s) from public.%I where %s', v_entry.activity_column, v_entry.table_name, v_entry.subject_filter)
        into v_activity using v_student.id;
      v_latest := greatest(v_latest, v_activity);
    end loop;
    if v_latest < v_academic_cut then
      v_eligible_students := array_append(v_eligible_students, v_student.id);
      for v_entry in select * from private.student_learning_privacy_manifest() loop
        execute format('select count(*) from public.%I where %s', v_entry.table_name, v_entry.subject_filter)
          into v_count using v_student.id;
        v_learning_counts := jsonb_set(
          v_learning_counts,
          array[v_entry.table_name],
          to_jsonb(coalesce((v_learning_counts ->> v_entry.table_name)::integer, 0) + v_count)
        );
      end loop;
    end if;
  end loop;

  select count(*) into v_submissions
  from public.assignment_submissions submission
  where submitted_at < v_academic_cut
    and not exists (
      select 1 from public.qualifying_assignment_mastery_evidence evidence
      where evidence.assignment_submission_id = submission.id
        and not (evidence.student_id = any(v_eligible_students))
    );

  select count(*) into v_submission_attempts
  from public.assignment_submission_attempts
  where created_at < v_academic_cut;

  select count(*) into v_progress from public.student_progress where recorded_at < v_academic_cut;
  select count(*) into v_progress_reports from public.student_progress_reports where created_at < v_academic_cut;
  select count(*) into v_comms_non_financial from public.communication_messages where category not in ('invoice', 'receipt') and created_at < v_academic_cut;
  select count(*) into v_comms_financial from public.communication_messages where category in ('invoice', 'receipt') and created_at < v_financial_cut;
  select count(*) into v_outbox from public.notification_outbox_events where status in ('dispatched', 'dead_lettered') and created_at < v_security_cut;
  select count(*) into v_rate_limits from public.edge_function_rate_limit_events where created_at < v_security_cut;
  select count(*) into v_audit from public.audit_log where created_at < v_audit_cut;
  select count(*) into v_payments from public.payments where paid_at < v_financial_cut;
  select count(*) into v_tutor_payments from public.tutor_payments where paid_at < v_financial_cut;

  -- Collect expired Storage object paths for service-role Storage API removal
  -- instead of attempting direct SQL DELETE FROM storage.objects.
  select coalesce(
    jsonb_agg(jsonb_build_object('bucket_id', expired.bucket_id, 'object_name', expired.object_name) order by expired.bucket_id, expired.object_name),
    '[]'::jsonb
  )
  into v_storage_manifest
  from (
    select distinct o.bucket_id::text as bucket_id, o.name::text as object_name
    from storage.objects o
    where (
      o.bucket_id = 'assignment-submissions'
      and exists (
        select 1 from public.assignment_submissions submission
        where submission.submitted_at < v_academic_cut
          and (storage.foldername(o.name))[1] = submission.student_id::text
          and (storage.foldername(o.name))[3] = submission.id::text
          and not exists (
            select 1 from public.qualifying_assignment_mastery_evidence evidence
            where evidence.assignment_submission_id = submission.id
              and not (evidence.student_id = any(v_eligible_students))
          )
      )
    )
    or (
      o.bucket_id = 'student-progress-reports'
      and exists (
        select 1 from public.student_progress_reports r
        where r.created_at < v_academic_cut
          and o.name in (r.pdf_storage_path, r.student_id::text || '/' || r.report_number || '.pdf')
      )
    )
  ) expired;

  if p_apply then
    -- The SQL scheduler cannot delete Storage objects. Retain the source rows
    -- until a Storage API cleanup confirms removal so the next run can retry.
    if jsonb_array_length(v_storage_manifest) > 0 then
      raise exception 'retention_storage_cleanup_required' using errcode = '55000';
    end if;

    for v_student in select unnest(v_eligible_students) as id loop
      perform private.erase_student_learning_data(v_student.id);
    end loop;

    delete from public.assignment_submissions submission
    where submitted_at < v_academic_cut
      and not exists (
        select 1 from public.qualifying_assignment_mastery_evidence evidence
        where evidence.assignment_submission_id = submission.id
      );

    delete from public.assignment_submission_attempts where created_at < v_academic_cut;
    delete from public.student_progress where recorded_at < v_academic_cut;
    delete from public.student_progress_reports where created_at < v_academic_cut;
    delete from public.communication_messages where category not in ('invoice', 'receipt') and created_at < v_academic_cut;
    delete from public.communication_messages where category in ('invoice', 'receipt') and created_at < v_financial_cut;
    delete from public.notification_outbox_events where status in ('dispatched', 'dead_lettered') and created_at < v_security_cut;
    delete from public.edge_function_rate_limit_events where created_at < v_security_cut;
    delete from public.payments where paid_at < v_financial_cut;
    delete from public.tutor_payments where paid_at < v_financial_cut;
    delete from public.audit_log where created_at < v_audit_cut;
  end if;

  v_counts := jsonb_build_object(
    'submissions', v_submissions,
    'submission_attempts', v_submission_attempts,
    'progress', v_progress,
    'progress_reports', v_progress_reports,
    'communications_non_financial', v_comms_non_financial,
    'communications_financial', v_comms_financial,
    'notification_outbox', v_outbox,
    'rate_limit_events', v_rate_limits,
    'audit', v_audit,
    'payments', v_payments,
    'tutor_payments', v_tutor_payments,
    'learning_students', cardinality(v_eligible_students),
    'learning_records', v_learning_counts
  );

  if p_apply then
    perform public.log_audit_event(
      'retention.cleanup_applied',
      'system',
      null,
      v_counts || jsonb_build_object('expired_storage_objects', jsonb_array_length(v_storage_manifest))
    );
  end if;

  return jsonb_build_object(
    'applied', p_apply,
    'as_of', v_now,
    'windows_years', jsonb_build_object(
      'submissions', 3,
      'progress', 3,
      'progress_reports', 3,
      'learning_inactivity', 3,
      'communications_non_financial', 3,
      'audit', 5,
      'financial', 7
    ),
    'windows_days', jsonb_build_object(
      'rate_limit_events', 90,
      'notification_outbox', 90
    ),
    'eligible', v_counts,
    'files_removed', case when p_apply then 0 else null end,
    'expired_storage_manifest', v_storage_manifest
  );
end;
$$;

revoke all on function private.execute_retention_cleanup(boolean)
from public, anon, authenticated, service_role;

commit;
