-- Additive, non-destructive schema for live Moodle 5.3 LTS read-only integration.
--
-- Security model:
-- - All Moodle identity links, class links, reviewed resource mappings, grade item
--   release mappings, and learner REST tokens live in the unexposed `private` schema.
-- - `anon` and `authenticated` have zero privileges on `private` or its tables, and
--   RLS is enabled on every table with no client policies (fail closed).
-- - The production `moodle-courses` Edge Function first authenticates the learner via
--   their caller JWT + RLS (`current_profile_role`, `current_active_student_id`,
--   `current_student_org_id`, active `class_enrollments`), and only then calls the
--   `service_role`-only RPC `public.get_moodle_learner_context` scoped strictly to
--   that verified `(organization_id, student_id, class_ids)`.

create schema if not exists private;

revoke all on schema private
from public, anon, authenticated, service_role;

-- 1. Server-owned learner identity link (Supabase student <-> Moodle user ID).
create table if not exists private.moodle_learner_links (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  moodle_user_id bigint not null check (moodle_user_id > 0),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (organization_id, student_id)
);

create unique index if not exists moodle_learner_links_active_moodle_user_uidx
  on private.moodle_learner_links (moodle_user_id)
  where status = 'active';

-- 2. Isolated learner REST token (bounded expiry, rotated via ops/moodle/provision-service.php).
create table if not exists private.moodle_learner_tokens (
  learner_link_id uuid primary key references private.moodle_learner_links(id) on delete cascade,
  ws_token text not null check (char_length(ws_token) between 16 and 128 and ws_token ~ '^[A-Za-z0-9]+$'),
  expires_at timestamptz not null,
  rotated_at timestamptz not null default now()
);

-- 3. Server-owned class link (Supabase class <-> Moodle course ID).
create table if not exists private.moodle_class_links (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  moodle_course_id bigint not null check (moodle_course_id > 0),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  unique (organization_id, class_id)
);

create unique index if not exists moodle_class_links_active_course_uidx
  on private.moodle_class_links (moodle_course_id)
  where status = 'active';

-- 4. Reviewed plain-text study notes & CAPS cognitive level guide mappings.
create table if not exists private.moodle_resource_mappings (
  id uuid primary key default gen_random_uuid(),
  class_link_id uuid not null references private.moodle_class_links(id) on delete cascade,
  resource_kind text not null check (resource_kind in ('study_note', 'level_guide')),
  moodle_section_id bigint not null check (moodle_section_id > 0),
  moodle_module_id bigint not null check (moodle_module_id > 0),
  topic_code text check (topic_code is null or topic_code ~ '^[A-Z0-9-]{2,48}$'),
  subtopic_id text not null check (subtopic_id ~ '^[a-z][a-z0-9-]{1,59}$'),
  cognitive_level smallint check (cognitive_level is null or cognitive_level between 1 and 4),
  approved_plain_text text not null check (
    char_length(btrim(approved_plain_text)) between 1 and 500
    and approved_plain_text !~ '[<>]'
  ),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  check (
    (resource_kind = 'study_note' and cognitive_level is null)
    or (resource_kind = 'level_guide' and topic_code is not null and cognitive_level between 1 and 4)
  )
);

create unique index if not exists moodle_resource_mappings_active_module_uidx
  on private.moodle_resource_mappings (class_link_id, resource_kind, moodle_module_id)
  where status = 'active';

-- 5. Reviewed supplementary gradebook item mappings with independent mark/feedback release gates.
create table if not exists private.moodle_grade_item_mappings (
  id uuid primary key default gen_random_uuid(),
  class_link_id uuid not null references private.moodle_class_links(id) on delete cascade,
  moodle_item_id bigint not null check (moodle_item_id > 0),
  title text not null check (char_length(btrim(title)) between 1 and 200 and title !~ '[<>]'),
  marks_released boolean not null default false,
  feedback_released boolean not null default false,
  approved_feedback_text text not null default '' check (
    char_length(approved_feedback_text) <= 500
    and approved_feedback_text !~ '[<>]'
  ),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  unique (class_link_id, moodle_item_id)
);

-- Enable RLS with zero client policies and revoke direct table privileges.
alter table private.moodle_learner_links enable row level security;
alter table private.moodle_learner_tokens enable row level security;
alter table private.moodle_class_links enable row level security;
alter table private.moodle_resource_mappings enable row level security;
alter table private.moodle_grade_item_mappings enable row level security;

revoke all on all tables in schema private
from public, anon, authenticated, service_role;

-- Service-role-only lookup RPC used exclusively by the `moodle-courses` Edge Function
-- AFTER verifying the learner's JWT, active student status, organisation, and class enrolments.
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
  if pg_catalog.coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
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

  select pg_catalog.coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'org', c.organization_id,
        'classId', c.class_id,
        'courseId', c.moodle_course_id,
        'readings', pg_catalog.coalesce((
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
        'levelGuides', pg_catalog.coalesce((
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
        'gradeItems', pg_catalog.coalesce((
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
    and c.class_id = any(pg_catalog.coalesce(p_class_ids, array[]::uuid[]));

  return pg_catalog.jsonb_build_object(
    'learner', v_learner,
    'classes', v_classes
  );
end;
$$;

revoke all on function public.get_moodle_learner_context(uuid, uuid, uuid[])
from public, anon, authenticated, service_role;

grant execute on function public.get_moodle_learner_context(uuid, uuid, uuid[])
to service_role;

comment on function public.get_moodle_learner_context(uuid, uuid, uuid[]) is
  'Service-role-only lookup of server-owned Moodle links and active learner token for a verified student scope.';
