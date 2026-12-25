-- Fix runtime SQL error in Moodle service-role RPCs:
-- PostgreSQL `COALESCE(...)` is a built-in SQL construct, not a function in `pg_catalog`.
-- Schema-qualifying it as `pg_catalog.coalesce(...)` passes CREATE FUNCTION parsing but
-- fails at runtime with `42883: function pg_catalog.coalesce(...) does not exist`.
--
-- This additive migration replaces all 7 Moodle service-role RPCs using standard `coalesce(...)`
-- while keeping `SECURITY DEFINER`, `SET search_path = pg_catalog`, and `service_role`-only grants.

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
  v_learner jsonb;
  v_classes jsonb;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required'
      using errcode = '42501';
  end if;

  if p_organization_id is null or p_student_id is null then
    return pg_catalog.jsonb_build_object(
      'learner', null,
      'classes', '[]'::jsonb
    );
  end if;

  select pg_catalog.jsonb_build_object(
    'org', l.organization_id,
    'student', l.student_id,
    'userId', l.moodle_user_id,
    'token', t.ws_token,
    'expiresAt', t.expires_at
  )
  into v_learner
  from private.moodle_learner_links l
  join private.moodle_learner_tokens t
    on t.learner_link_id = l.id
  where l.organization_id = p_organization_id
    and l.student_id = p_student_id
    and l.status = 'active'
    and l.revoked_at is null
    and t.expires_at > pg_catalog.now()
  limit 1;

  if v_learner is null then
    return pg_catalog.jsonb_build_object(
      'learner', null,
      'classes', '[]'::jsonb
    );
  end if;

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
    'learner', v_learner,
    'classes', v_classes
  );
end;
$$;

create or replace function public.admin_moodle_get_sync_state()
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
    ), '[]'::jsonb),
    'learnerLinks', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', l.id,
          'organizationId', l.organization_id,
          'studentId', l.student_id,
          'moodleUserId', l.moodle_user_id,
          'status', l.status,
          'hasActiveToken', (t.learner_link_id is not null and t.expires_at > pg_catalog.now()),
          'tokenExpiresAt', t.expires_at
        )
        order by l.created_at desc
      )
      from private.moodle_learner_links l
      left join private.moodle_learner_tokens t on t.learner_link_id = l.id
      where l.status = 'active'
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
      where r.status = 'active' and c.status = 'active'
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
      where g.status = 'active' and c.status = 'active'
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_moodle_upsert_class_link(
  p_organization_id uuid,
  p_class_id uuid,
  p_moodle_course_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.classes c
    where c.id = p_class_id and c.organization_id = p_organization_id
  ) then
    raise exception 'class_not_found' using errcode = '22023';
  end if;

  insert into private.moodle_class_links (organization_id, class_id, moodle_course_id, status)
  values (p_organization_id, p_class_id, p_moodle_course_id, 'active')
  on conflict (organization_id, class_id) do update
    set moodle_course_id = excluded.moodle_course_id,
        status = 'active'
  returning id into v_id;

  return pg_catalog.jsonb_build_object(
    'classLinkId', v_id,
    'classId', p_class_id,
    'moodleCourseId', p_moodle_course_id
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

  if not exists (
    select 1 from public.students s
    where s.id = p_student_id and s.organization_id = p_organization_id and s.status = 'active'
  ) then
    raise exception 'active_student_not_found' using errcode = '22023';
  end if;

  insert into private.moodle_learner_links (organization_id, student_id, moodle_user_id, status, revoked_at)
  values (p_organization_id, p_student_id, p_moodle_user_id, 'active', null)
  on conflict (organization_id, student_id) do update
    set moodle_user_id = excluded.moodle_user_id,
        status = 'active',
        revoked_at = null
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
  v_link_id uuid;
  v_moodle_user_id bigint;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  update private.moodle_learner_links
  set status = 'revoked',
      revoked_at = pg_catalog.now()
  where organization_id = p_organization_id
    and student_id = p_student_id
  returning id, moodle_user_id into v_link_id, v_moodle_user_id;

  if v_link_id is not null then
    delete from private.moodle_learner_tokens where learner_link_id = v_link_id;
  end if;

  return pg_catalog.jsonb_build_object(
    'revoked', v_link_id is not null,
    'moodleUserId', v_moodle_user_id
  );
end;
$$;

create or replace function public.admin_moodle_upsert_resource_mapping(
  p_organization_id uuid,
  p_class_id uuid,
  p_resource_kind text,
  p_moodle_section_id bigint,
  p_moodle_module_id bigint,
  p_topic_code text,
  p_subtopic_id text,
  p_cognitive_level smallint,
  p_approved_plain_text text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_class_link_id uuid;
  v_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  select id into v_class_link_id
  from private.moodle_class_links
  where organization_id = p_organization_id
    and class_id = p_class_id
    and status = 'active'
  limit 1;

  if v_class_link_id is null then
    raise exception 'class_link_not_found' using errcode = '22023';
  end if;

  update private.moodle_resource_mappings
  set status = 'revoked'
  where class_link_id = v_class_link_id
    and resource_kind = p_resource_kind
    and moodle_module_id = p_moodle_module_id
    and status = 'active';

  insert into private.moodle_resource_mappings (
    class_link_id, resource_kind, moodle_section_id, moodle_module_id,
    topic_code, subtopic_id, cognitive_level, approved_plain_text, status
  )
  values (
    v_class_link_id, p_resource_kind, p_moodle_section_id, p_moodle_module_id,
    p_topic_code, p_subtopic_id, p_cognitive_level, p_approved_plain_text, 'active'
  )
  returning id into v_id;

  return pg_catalog.jsonb_build_object('mappingId', v_id);
end;
$$;

create or replace function public.admin_moodle_upsert_grade_item_mapping(
  p_organization_id uuid,
  p_class_id uuid,
  p_moodle_item_id bigint,
  p_title text,
  p_marks_released boolean,
  p_feedback_released boolean,
  p_approved_feedback_text text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_class_link_id uuid;
  v_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_jwt_required' using errcode = '42501';
  end if;

  select id into v_class_link_id
  from private.moodle_class_links
  where organization_id = p_organization_id
    and class_id = p_class_id
    and status = 'active'
  limit 1;

  if v_class_link_id is null then
    raise exception 'class_link_not_found' using errcode = '22023';
  end if;

  insert into private.moodle_grade_item_mappings (
    class_link_id, moodle_item_id, title, marks_released, feedback_released, approved_feedback_text, status
  )
  values (
    v_class_link_id, p_moodle_item_id, p_title, p_marks_released, p_feedback_released,
    coalesce(p_approved_feedback_text, ''), 'active'
  )
  on conflict (class_link_id, moodle_item_id) do update
    set title = excluded.title,
        marks_released = excluded.marks_released,
        feedback_released = excluded.feedback_released,
        approved_feedback_text = excluded.approved_feedback_text,
        status = 'active'
  returning id into v_id;

  return pg_catalog.jsonb_build_object('mappingId', v_id);
end;
$$;

revoke all on function public.get_moodle_learner_context(uuid, uuid, uuid[]) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_get_sync_state() from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_upsert_class_link(uuid, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_upsert_learner_link(uuid, uuid, bigint, text, timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_revoke_learner_link(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_upsert_resource_mapping(uuid, uuid, text, bigint, bigint, text, text, smallint, text) from public, anon, authenticated, service_role;
revoke all on function public.admin_moodle_upsert_grade_item_mapping(uuid, uuid, bigint, text, boolean, boolean, text) from public, anon, authenticated, service_role;

grant execute on function public.get_moodle_learner_context(uuid, uuid, uuid[]) to service_role;
grant execute on function public.admin_moodle_get_sync_state() to service_role;
grant execute on function public.admin_moodle_upsert_class_link(uuid, uuid, bigint) to service_role;
grant execute on function public.admin_moodle_upsert_learner_link(uuid, uuid, bigint, text, timestamptz) to service_role;
grant execute on function public.admin_moodle_revoke_learner_link(uuid, uuid) to service_role;
grant execute on function public.admin_moodle_upsert_resource_mapping(uuid, uuid, text, bigint, bigint, text, text, smallint, text) to service_role;
grant execute on function public.admin_moodle_upsert_grade_item_mapping(uuid, uuid, bigint, text, boolean, boolean, text) to service_role;
