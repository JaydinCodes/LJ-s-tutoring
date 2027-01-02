-- Forward-only migration: move orphaned assignment asset cleanup (`assignment-files`,
-- `assignment-memos`) off direct SQL `DELETE FROM storage.objects` (which Supabase's
-- `storage.protect_delete()` trigger rejects in production) onto the existing
-- Storage API Edge worker (`cleanup-submission-assets`).
--
-- Keeps all existing `public.*` RPC signatures identical so generated public
-- TypeScript types do not drift.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Extend the existing Storage-API orphan manifest RPC to include orphaned
-- assignment-files and assignment-memos objects alongside assignment-submissions,
-- preserving all snapshot protection and 24-hour grace-window predicates.
create or replace function public.get_orphaned_assignment_submission_objects(p_limit integer default 500)
returns table (bucket_id text, object_name text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  return query
  select o.bucket_id, o.name
  from storage.objects o
  where o.created_at < now() - interval '24 hours'
    and (
      (
        o.bucket_id = 'assignment-submissions'
        and (
          o.name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/submission[.][A-Za-z0-9]+$'
          or o.name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-f]{64}/submission[.][A-Za-z0-9]+$'
        )
        and not exists (
          select 1 from public.assignment_submissions s
          where s.storage_key = o.name or s.file_url = o.name
            or s.additional_files @> jsonb_build_array(jsonb_build_object('storage_key', o.name))
        )
      )
      or (
        o.bucket_id in ('assignment-files', 'assignment-memos')
        and o.name ~ '^[0-9a-fA-F-]{36}/(staging/)?'
        and not exists (
          select 1 from public.assignments a
          where (o.bucket_id = 'assignment-files' and a.attachment_url = o.name)
             or (o.bucket_id = 'assignment-memos' and a.memo_url = o.name)
        )
        and not private.assignment_asset_is_snapshotted(o.bucket_id, o.name)
      )
    )
  order by o.created_at asc
  limit greatest(1, least(coalesce(p_limit, 500), 1000));
end;
$$;

revoke all on function public.get_orphaned_assignment_submission_objects(integer) from public, anon, authenticated;
grant execute on function public.get_orphaned_assignment_submission_objects(integer) to service_role;

-- Direct SQL `DELETE FROM storage.objects` is forbidden by Supabase's
-- `storage.protect_delete()` trigger. Retain the legacy RPC signature as a
-- safe service-role-only no-op while scheduled cleanup uses the Storage API
-- through the `cleanup-submission-assets` Edge Function.
create or replace function public.cleanup_orphaned_assignment_assets()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  return 0;
end;
$$;

revoke all on function public.cleanup_orphaned_assignment_assets() from public, anon, authenticated;
grant execute on function public.cleanup_orphaned_assignment_assets() to service_role;

create or replace function private.ensure_recovery_schedules()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from vault.secrets where name = 'ai_grading_service_role_key'
  ) then
    raise exception 'recovery_schedule_secret_missing';
  end if;

  perform cron.unschedule(jobid)
    from cron.job
   where jobname in (
     'ai-grading-worker',
     'cleanup-orphaned-assignment-assets',
     'cleanup-orphaned-assignment-submission-assets',
     'privacy-deletion-resumer'
   );

  perform cron.schedule(
    'ai-grading-worker',
    '* * * * *',
    $job$
      select net.http_post(
        url := 'https://jscrgpwyniphagitliuz.supabase.co/functions/v1/grade-submission',
        headers := private.worker_http_headers('ai_grading_service_role_key'),
        body := jsonb_build_object('maxJobs', 1),
        timeout_milliseconds := 120000
      );
    $job$
  );

  perform cron.schedule(
    'cleanup-orphaned-assignment-assets',
    '17 3 * * *',
    $job$
      select net.http_post(
        url := 'https://jscrgpwyniphagitliuz.supabase.co/functions/v1/cleanup-submission-assets',
        headers := private.worker_http_headers('ai_grading_service_role_key'),
        body := jsonb_build_object('limit', 500, 'scope', 'assignment_assets'),
        timeout_milliseconds := 60000
      );
    $job$
  );

  perform cron.schedule(
    'cleanup-orphaned-assignment-submission-assets',
    '23 * * * *',
    $job$
      select net.http_post(
        url := 'https://jscrgpwyniphagitliuz.supabase.co/functions/v1/cleanup-submission-assets',
        headers := private.worker_http_headers('ai_grading_service_role_key'),
        body := jsonb_build_object('limit', 500, 'scope', 'submissions'),
        timeout_milliseconds := 60000
      );
    $job$
  );

  perform cron.schedule(
    'privacy-deletion-resumer',
    '*/5 * * * *',
    $job$
      select net.http_post(
        url := 'https://jscrgpwyniphagitliuz.supabase.co/functions/v1/process-privacy-deletion',
        headers := private.worker_http_headers('ai_grading_service_role_key'),
        body := jsonb_build_object('resume', true),
        timeout_milliseconds := 120000
      );
    $job$
  );

  if not exists (
    select 1 from cron.job
    where jobname = 'ai-grading-worker'
  ) or not exists (
    select 1 from cron.job
    where jobname = 'cleanup-orphaned-assignment-assets'
  ) or not exists (
    select 1 from cron.job
    where jobname = 'cleanup-orphaned-assignment-submission-assets'
  ) or not exists (
    select 1 from cron.job
    where jobname = 'privacy-deletion-resumer'
  ) then
    raise exception 'recovery_schedule_install_failed';
  end if;
end;
$$;

create or replace function private.assert_recovery_schedules_ready()
returns void
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  if not exists (
    select 1 from vault.secrets where name = 'ai_grading_service_role_key'
  ) then
    raise exception 'recovery_schedule_secret_missing';
  end if;
  if not exists (select 1 from cron.job where jobname = 'ai-grading-worker') then
    raise exception 'ai_grading_worker_schedule_missing';
  end if;
  if not exists (
    select 1 from cron.job
    where jobname = 'cleanup-orphaned-assignment-assets'
      and command ilike '%cleanup-submission-assets%'
  ) then
    raise exception 'assignment_asset_orphan_schedule_missing';
  end if;
  if not exists (
    select 1 from cron.job
    where jobname = 'cleanup-orphaned-assignment-submission-assets'
  ) or not exists (
    select 1 from cron.job
    where jobname = 'privacy-deletion-resumer'
  ) then
    raise exception 'submission_orphan_schedule_missing';
  end if;
end;
$$;

revoke all on function private.ensure_recovery_schedules() from public, anon, authenticated;
revoke all on function private.assert_recovery_schedules_ready() from public, anon, authenticated;

-- Remove any legacy direct-SQL `cleanup-orphaned-assignment-assets` cron job
-- and refresh HTTP recovery schedules idempotently when Vault secrets exist.
do $$
begin
  perform cron.unschedule(jobid)
    from cron.job
   where jobname = 'cleanup-orphaned-assignment-assets'
     and command ilike '%cleanup_orphaned_assignment_assets%';

  if exists (select 1 from vault.secrets where name = 'ai_grading_service_role_key')
    and exists (
      select 1 from cron.job
      where jobname in (
        'ai-grading-worker',
        'cleanup-orphaned-assignment-assets',
        'cleanup-orphaned-assignment-submission-assets',
        'privacy-deletion-resumer'
      )
    ) then
    perform private.ensure_recovery_schedules();
  end if;
end;
$$;
