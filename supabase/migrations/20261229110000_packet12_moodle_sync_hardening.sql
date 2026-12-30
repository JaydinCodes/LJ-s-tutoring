-- Packet 12: Moodle Live Stabilisation & Sync Hardening (H-01, H-03, C-03).
--
-- Additive, forward-only migration:
-- 1. Adds retryable `'revoking'` status, `remote_revoked_at`, and `revocation_error`
--    columns to `private.moodle_learner_links` so remote Moodle revocation failures
--    never disappear silently and can be retried idempotently.
-- 2. Adds two-phase service-role revocation RPCs used by both `admin-moodle-sync`
--    and `process-privacy-deletion` (C-03).
-- 3. Scopes `admin_moodle_get_sync_state` by optional `p_organization_ids uuid[]`
--    and exposes `'active'` + `'revoking'` links (never raw `ws_token`).
-- 4. Enhances `get_moodle_learner_context` with explicit `linkState`
--    (`'linked' | 'not_linked' | 'revoked' | 'token_expired'`) so unlinked active
--    learners receive a clean 200 empty state without weakening fail-closed checks
--    for revoked or expired tokens.

alter table private.moodle_learner_links
  add column if not exists remote_revoked_at timestamptz,
  add column if not exists privacy_suspended_at timestamptz,
  add column if not exists revocation_error text;

alter table private.moodle_learner_links
  drop constraint moodle_learner_links_status_check,
  add constraint moodle_learner_links_status_check
    check (status in ('active', 'revoking', 'revoked')),
  add constraint moodle_learner_links_privacy_suspension_check
    check (privacy_suspended_at is null or (status = 'revoked' and remote_revoked_at is not null));

create index moodle_learner_links_pending_privacy_idx
  on private.moodle_learner_links (student_id, organization_id)
  where privacy_suspended_at is null;

create or replace function public.get_moodle_learner_context(
  p_organization_id uuid,
  p_student_id uuid,
  p_class_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_link record;
  v_learner jsonb;
  v_classes jsonb;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required'
      using errcode = '42501';
  end if;

  if p_organization_id is null or p_student_id is null then
    return pg_catalog.jsonb_build_object(
      'linkState', 'not_linked',
      'learner', null,
      'classes', '[]'::jsonb
    );
  end if;

  select
    l.organization_id,
    l.student_id,
    l.moodle_user_id,
    l.status,
    l.revoked_at,
    t.ws_token,
    t.expires_at
  into v_link
  from private.moodle_learner_links l
  left join private.moodle_learner_tokens t
    on t.learner_link_id = l.id
  where l.organization_id = p_organization_id
    and l.student_id = p_student_id
  limit 1;

  if not found then
    return pg_catalog.jsonb_build_object(
      'linkState', 'not_linked',
      'learner', null,
      'classes', '[]'::jsonb
    );
  end if;

  if v_link.status <> 'active' or v_link.revoked_at is not null then
    return pg_catalog.jsonb_build_object(
      'linkState', 'revoked',
      'learner', null,
      'classes', '[]'::jsonb
    );
  end if;

  if v_link.ws_token is null or v_link.expires_at is null or v_link.expires_at <= pg_catalog.now() then
    return pg_catalog.jsonb_build_object(
      'linkState', 'token_expired',
      'learner', null,
      'classes', '[]'::jsonb
    );
  end if;

  v_learner := pg_catalog.jsonb_build_object(
    'org', v_link.organization_id,
    'student', v_link.student_id,
    'userId', v_link.moodle_user_id,
    'token', v_link.ws_token,
    'expiresAt', v_link.expires_at
  );

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'org', c.organization_id,
        'classId', c.class_id,
        'courseId', c.moodle_course_id,
        'readings', coalesce((
          select pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'section', r.moodle_section_id,
              'module', r.moodle_module_id,
              'subtopic', r.subtopic_id,
              'text', r.approved_plain_text
            )
            order by r.moodle_section_id, r.moodle_module_id
          )
          from private.moodle_resource_mappings r
          where r.class_link_id = c.id
            and r.resource_kind = 'study_note'
            and r.status = 'active'
        ), '[]'::jsonb),
        'levelGuides', coalesce((
          select pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'section', r.moodle_section_id,
              'module', r.moodle_module_id,
              'topicCode', r.topic_code,
              'subtopic', r.subtopic_id,
              'level', r.cognitive_level,
              'prompt', r.approved_plain_text
            )
            order by r.moodle_section_id, r.moodle_module_id
          )
          from private.moodle_resource_mappings r
          where r.class_link_id = c.id
            and r.resource_kind = 'level_guide'
            and r.status = 'active'
        ), '[]'::jsonb),
        'gradeItems', coalesce((
          select pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'itemId', g.moodle_item_id,
              'title', g.title,
              'marksReleased', g.marks_released,
              'feedbackReleased', g.feedback_released,
              'reviewedFeedback', g.approved_feedback_text
            )
            order by g.moodle_item_id
          )
          from private.moodle_grade_item_mappings g
          where g.class_link_id = c.id
            and g.status = 'active'
        ), '[]'::jsonb)
      )
      order by c.class_id
    ),
    '[]'::jsonb
  )
  into v_classes
  from private.moodle_class_links c
  where c.organization_id = p_organization_id
    and c.status = 'active'
    and c.class_id = any(coalesce(p_class_ids, array[]::uuid[]));

  return pg_catalog.jsonb_build_object(
    'linkState', 'linked',
    'learner', v_learner,
    'classes', v_classes
  );
end;
$$;

-- Replace 0-arg admin_moodle_get_sync_state() with org-scoped version supporting optional p_organization_ids.
drop function if exists public.admin_moodle_get_sync_state();

create or replace function public.admin_moodle_get_sync_state(
  p_organization_ids uuid[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  return pg_catalog.jsonb_build_object(
    'classLinks', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', c.id,
          'organizationId', c.organization_id,
          'classId', c.class_id,
          'moodleCourseId', c.moodle_course_id,
          'status', c.status
        )
        order by c.created_at desc
      )
      from private.moodle_class_links c
      where c.status = 'active'
        and (p_organization_ids is null or c.organization_id = any(p_organization_ids))
    ), '[]'::jsonb),
    'learnerLinks', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', l.id,
          'organizationId', l.organization_id,
          'studentId', l.student_id,
          'moodleUserId', l.moodle_user_id,
          'status', l.status,
          'hasActiveToken', (
            l.status = 'active'
            and t.learner_link_id is not null
            and t.expires_at > pg_catalog.now()
          ),
          'tokenExpiresAt', t.expires_at,
          'revocationError', l.revocation_error
        )
        order by l.created_at desc
      )
      from private.moodle_learner_links l
      left join private.moodle_learner_tokens t on t.learner_link_id = l.id
      where l.status in ('active', 'revoking')
        and (p_organization_ids is null or l.organization_id = any(p_organization_ids))
    ), '[]'::jsonb),
    'resourceMappings', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', r.id,
          'classId', c.class_id,
          'resourceKind', r.resource_kind,
          'sectionId', r.moodle_section_id,
          'moduleId', r.moodle_module_id,
          'topicCode', r.topic_code,
          'subtopicId', r.subtopic_id,
          'cognitiveLevel', r.cognitive_level,
          'approvedPlainText', r.approved_plain_text
        )
        order by r.created_at desc
      )
      from private.moodle_resource_mappings r
      join private.moodle_class_links c on c.id = r.class_link_id
      where r.status = 'active'
        and c.status = 'active'
        and (p_organization_ids is null or c.organization_id = any(p_organization_ids))
    ), '[]'::jsonb),
    'gradeItemMappings', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', g.id,
          'classId', c.class_id,
          'moodleItemId', g.moodle_item_id,
          'title', g.title,
          'marksReleased', g.marks_released,
          'feedbackReleased', g.feedback_released,
          'approvedFeedbackText', g.approved_feedback_text
        )
        order by g.created_at desc
      )
      from private.moodle_grade_item_mappings g
      join private.moodle_class_links c on c.id = g.class_link_id
      where g.status = 'active'
        and c.status = 'active'
        and (p_organization_ids is null or c.organization_id = any(p_organization_ids))
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_moodle_upsert_learner_link(
  p_organization_id uuid,
  p_student_id uuid,
  p_moodle_user_id bigint,
  p_ws_token text,
  p_expires_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_link_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  perform 1
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.id = p_student_id and s.organization_id = p_organization_id
    and s.status = 'active' and p.account_status = 'active'
  for update of s, p;
  if not found then
    raise exception 'active_student_not_found' using errcode = '22023';
  end if;

  insert into private.moodle_learner_links (
    organization_id, student_id, moodle_user_id, status, revoked_at, remote_revoked_at, revocation_error
  )
  values (
    p_organization_id, p_student_id, p_moodle_user_id, 'active', null, null, null
  )
  on conflict (organization_id, student_id) do update
    set moodle_user_id = excluded.moodle_user_id,
        status = 'active',
        revoked_at = null,
        remote_revoked_at = null,
        privacy_suspended_at = null,
        revocation_error = null
  returning id into v_link_id;

  insert into private.moodle_learner_tokens (learner_link_id, ws_token, expires_at, rotated_at)
  values (v_link_id, p_ws_token, p_expires_at, pg_catalog.now())
  on conflict (learner_link_id) do update
    set ws_token = excluded.ws_token,
        expires_at = excluded.expires_at,
        rotated_at = pg_catalog.now();

  return pg_catalog.jsonb_build_object(
    'learnerLinkId', v_link_id,
    'studentId', p_student_id,
    'moodleUserId', p_moodle_user_id,
    'tokenExpiresAt', p_expires_at
  );
end;
$$;

create or replace function public.admin_moodle_begin_revoke_learner_link(
  p_organization_id uuid,
  p_student_id uuid,
  p_privacy_erasure boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_row record;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  select id, organization_id, moodle_user_id, status, remote_revoked_at, privacy_suspended_at
  into v_row
  from private.moodle_learner_links
  where organization_id = p_organization_id
    and student_id = p_student_id
  for update;

  if not found then
    return pg_catalog.jsonb_build_object(
      'found', false,
      'alreadyRevoked', false,
      'learnerLinkId', null,
      'organizationId', p_organization_id,
      'moodleUserId', null
    );
  end if;

  delete from private.moodle_learner_tokens where learner_link_id = v_row.id;

  if v_row.status = 'revoked' and v_row.remote_revoked_at is not null
    and (not p_privacy_erasure or v_row.privacy_suspended_at is not null) then
    return pg_catalog.jsonb_build_object(
      'found', true,
      'alreadyRevoked', true,
      'learnerLinkId', v_row.id,
      'organizationId', v_row.organization_id,
      'moodleUserId', v_row.moodle_user_id
    );
  end if;

  if p_privacy_erasure and exists (
    select 1 from private.moodle_learner_links link
    where link.moodle_user_id = v_row.moodle_user_id and link.student_id <> p_student_id
      and link.status in ('active', 'revoking')
  ) then
    raise exception 'moodle_privacy_conflicting_learner_link' using errcode = '23514';
  end if;

  update private.moodle_learner_links
  set status = 'revoking',
      revoked_at = coalesce(revoked_at, pg_catalog.now()),
      revocation_error = null
  where id = v_row.id;

  return pg_catalog.jsonb_build_object(
    'found', true,
    'alreadyRevoked', false,
    'learnerLinkId', v_row.id,
    'organizationId', v_row.organization_id,
    'moodleUserId', v_row.moodle_user_id
  );
end;
$$;

create or replace function public.admin_moodle_begin_revoke_student_by_id(
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_row record;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  select id, organization_id, moodle_user_id, status, remote_revoked_at
  into v_row
  from private.moodle_learner_links
  where student_id = p_student_id
  order by case status when 'active' then 0 when 'revoking' then 1 else 2 end, created_at desc
  limit 1
  for update;

  if not found then
    return pg_catalog.jsonb_build_object(
      'found', false,
      'alreadyRevoked', false,
      'learnerLinkId', null,
      'organizationId', null,
      'moodleUserId', null
    );
  end if;

  delete from private.moodle_learner_tokens where learner_link_id = v_row.id;

  if v_row.status = 'revoked' and v_row.remote_revoked_at is not null then
    return pg_catalog.jsonb_build_object(
      'found', true,
      'alreadyRevoked', true,
      'learnerLinkId', v_row.id,
      'organizationId', v_row.organization_id,
      'moodleUserId', v_row.moodle_user_id
    );
  end if;

  update private.moodle_learner_links
  set status = 'revoking',
      revoked_at = coalesce(revoked_at, pg_catalog.now()),
      revocation_error = null
  where id = v_row.id;

  return pg_catalog.jsonb_build_object(
    'found', true,
    'alreadyRevoked', false,
    'learnerLinkId', v_row.id,
    'organizationId', v_row.organization_id,
    'moodleUserId', v_row.moodle_user_id
  );
end;
$$;

create or replace function public.admin_moodle_complete_revoke_learner_link(
  p_organization_id uuid,
  p_student_id uuid,
  p_moodle_user_id bigint,
  p_remote_ok boolean,
  p_error text default null,
  p_privacy_erasure boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_link_id uuid;
  v_status text;
  v_privacy_suspended_at timestamptz;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  if p_remote_ok then
    update private.moodle_learner_links
    set status = 'revoked',
        revoked_at = coalesce(revoked_at, pg_catalog.now()),
        remote_revoked_at = pg_catalog.now(),
        privacy_suspended_at = case
          when p_privacy_erasure then coalesce(privacy_suspended_at, pg_catalog.now())
          else privacy_suspended_at
        end,
        revocation_error = null
    where organization_id = p_organization_id
      and student_id = p_student_id
      and moodle_user_id = p_moodle_user_id
      and status in ('revoking', 'revoked')
    returning id, status, privacy_suspended_at into v_link_id, v_status, v_privacy_suspended_at;
  else
    update private.moodle_learner_links
    set status = 'revoking',
        revoked_at = coalesce(revoked_at, pg_catalog.now()),
        revocation_error = pg_catalog.left(
          coalesce(nullif(pg_catalog.btrim(p_error), ''), 'remote_revocation_failed'),
          200
        )
    where organization_id = p_organization_id
      and student_id = p_student_id
      and moodle_user_id = p_moodle_user_id
      and status = 'revoking'
    returning id, status, privacy_suspended_at into v_link_id, v_status, v_privacy_suspended_at;
  end if;

  return pg_catalog.jsonb_build_object(
    'updated', v_link_id is not null,
    'status', v_status,
    'privacySuspended', v_privacy_suspended_at is not null
  );
end;
$$;

create or replace function public.get_student_moodle_privacy_links(p_student_id uuid)
returns table (organization_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  return query
    select link.organization_id
    from private.moodle_learner_links link
    where link.student_id = p_student_id and link.privacy_suspended_at is null
    order by link.organization_id;
end;
$$;

-- Keep legacy RPC aligned with retryable `'revoking'` state so no direct caller
-- silently marks remote revocation complete without Moodle confirmation.
create or replace function public.admin_moodle_revoke_learner_link(
  p_organization_id uuid,
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_begin jsonb;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  v_begin := public.admin_moodle_begin_revoke_learner_link(p_organization_id, p_student_id);
  return pg_catalog.jsonb_build_object(
    'revoked', coalesce((v_begin ->> 'found')::boolean, false),
    'alreadyRevoked', coalesce((v_begin ->> 'alreadyRevoked')::boolean, false),
    'moodleUserId', (v_begin -> 'moodleUserId')
  );
end;
$$;

revoke all on function public.get_moodle_learner_context(uuid, uuid, uuid[]) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_get_sync_state(uuid[]) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_upsert_learner_link(uuid, uuid, bigint, text, timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_begin_revoke_learner_link(uuid, uuid, boolean) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_begin_revoke_student_by_id(uuid) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_complete_revoke_learner_link(uuid, uuid, bigint, boolean, text, boolean) from public, anon, authenticated, service_role;
revoke all on function public.get_student_moodle_privacy_links(uuid) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_revoke_learner_link(uuid, uuid) from public, anon, authenticated, service_role;

grant execute on function public.get_moodle_learner_context(uuid, uuid, uuid[]) to service_role;
grant execute on function public.admin_moodle_get_sync_state(uuid[]) to service_role;
grant execute on function public.admin_moodle_upsert_learner_link(uuid, uuid, bigint, text, timestamptz) to service_role;
grant execute on function public.admin_moodle_begin_revoke_learner_link(uuid, uuid, boolean) to service_role;
grant execute on function public.admin_moodle_begin_revoke_student_by_id(uuid) to service_role;
grant execute on function public.admin_moodle_complete_revoke_learner_link(uuid, uuid, bigint, boolean, text, boolean) to service_role;
grant execute on function public.get_student_moodle_privacy_links(uuid) to service_role;
grant execute on function public.admin_moodle_revoke_learner_link(uuid, uuid) to service_role;
