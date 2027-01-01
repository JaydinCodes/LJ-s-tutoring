-- Forward-only migration: allow scheduled pg_cron workers to attach an explicit
-- operator-managed `x-odysseus-worker-secret` header from Supabase Vault
-- (`odysseus_worker_secret`) alongside the legacy `service_role` Bearer JWT.
--
-- Why: when Supabase's auto-injected `SUPABASE_SERVICE_ROLE_KEY` inside Edge
-- Functions diverges from the project's legacy `service_role` JWT, gateway JWT
-- verification succeeds while exact string comparison against
-- `SUPABASE_SERVICE_ROLE_KEY` returns HTTP 401. Storing `odysseus_worker_secret`
-- in Vault matching `ODYSSEUS_WORKER_SECRET` in Edge Function secrets restores
-- deterministic, constant-time worker authentication without weakening gateway
-- JWT verification.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function private.worker_http_headers(p_bearer_secret_name text)
returns jsonb
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_bearer text;
  v_worker_secret text;
begin
  select decrypted_secret
    into v_bearer
    from vault.decrypted_secrets
   where name = p_bearer_secret_name;

  select decrypted_secret
    into v_worker_secret
    from vault.decrypted_secrets
   where name = 'odysseus_worker_secret';

  return pg_catalog.jsonb_strip_nulls(
    pg_catalog.jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', case when v_bearer is not null then 'Bearer ' || v_bearer else null end,
      'x-odysseus-worker-secret', v_worker_secret
    )
  );
end;
$$;

revoke all on function private.worker_http_headers(text) from public, anon, authenticated;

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
    'cleanup-orphaned-assignment-submission-assets',
    '23 * * * *',
    $job$
      select net.http_post(
        url := 'https://jscrgpwyniphagitliuz.supabase.co/functions/v1/cleanup-submission-assets',
        headers := private.worker_http_headers('ai_grading_service_role_key'),
        body := jsonb_build_object('limit', 500),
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
    where jobname = 'cleanup-orphaned-assignment-submission-assets'
  ) or not exists (
    select 1 from cron.job
    where jobname = 'privacy-deletion-resumer'
  ) then
    raise exception 'recovery_schedule_install_failed';
  end if;
end;
$$;

create or replace function private.ensure_notification_outbox_schedule()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from vault.secrets where name = 'ai_grading_service_role_key') then
    raise exception 'recovery_schedule_secret_missing';
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname = 'notification-outbox-dispatcher';
  perform cron.schedule('notification-outbox-dispatcher', '* * * * *', $job$
    select net.http_post(
      url := 'https://jscrgpwyniphagitliuz.supabase.co/functions/v1/dispatch-notification-outbox',
      headers := private.worker_http_headers('ai_grading_service_role_key'),
      body := jsonb_build_object('maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);
  if not exists (select 1 from cron.job where jobname = 'notification-outbox-dispatcher') then
    raise exception 'notification_outbox_schedule_install_failed';
  end if;
end;
$$;

create or replace function private.ensure_weekly_report_refresh_schedule()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from vault.secrets where name = 'ai_grading_service_role_key') then
    raise exception 'recovery_schedule_secret_missing';
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname = 'refresh-stale-weekly-reports';
  perform cron.schedule('refresh-stale-weekly-reports', '*/5 * * * *', $job$
    select net.http_post(
      url := 'https://jscrgpwyniphagitliuz.supabase.co/functions/v1/refresh-stale-weekly-reports',
      headers := private.worker_http_headers('ai_grading_service_role_key'),
      body := jsonb_build_object('maxReports', 10),
      timeout_milliseconds := 120000
    );
  $job$);
  if not exists (select 1 from cron.job where jobname = 'refresh-stale-weekly-reports') then
    raise exception 'weekly_report_refresh_schedule_install_failed';
  end if;
end;
$$;

create or replace function private.ensure_communication_schedules()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from vault.secrets where name = 'communication_service_role_key')
    or not exists (select 1 from vault.secrets where name = 'communication_functions_base_url') then
    raise exception 'communication_schedule_secret_missing';
  end if;
  perform cron.unschedule(jobid) from cron.job
    where jobname in ('communication-outbox-dispatcher', 'communication-payment-reminders', 'communication-session-reminders');
  perform cron.schedule('communication-outbox-dispatcher', '* * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := private.worker_http_headers('communication_service_role_key'),
      body := jsonb_build_object('maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);
  perform cron.schedule('communication-payment-reminders', '0 6 * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := private.worker_http_headers('communication_service_role_key'),
      body := jsonb_build_object('enqueueReminders', true, 'maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);
  perform cron.schedule('communication-session-reminders', '*/15 * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := private.worker_http_headers('communication_service_role_key'),
      body := jsonb_build_object('enqueueSessionReminders', true, 'maxJobs', 25),
      timeout_milliseconds := 120000
    );
  $job$);
end;
$$;

revoke all on function private.ensure_recovery_schedules() from public, anon, authenticated;
revoke all on function private.ensure_notification_outbox_schedule() from public, anon, authenticated;
revoke all on function private.ensure_weekly_report_refresh_schedule() from public, anon, authenticated;
revoke all on function private.ensure_communication_schedules() from public, anon, authenticated;

-- Idempotently refresh already-installed schedules when their Vault secrets exist.
do $$
begin
  if exists (select 1 from vault.secrets where name = 'ai_grading_service_role_key') then
    if exists (
      select 1 from cron.job
      where jobname in ('ai-grading-worker', 'cleanup-orphaned-assignment-submission-assets', 'privacy-deletion-resumer')
    ) then
      perform private.ensure_recovery_schedules();
    end if;
    if exists (select 1 from cron.job where jobname = 'notification-outbox-dispatcher') then
      perform private.ensure_notification_outbox_schedule();
    end if;
    if exists (select 1 from cron.job where jobname = 'refresh-stale-weekly-reports') then
      perform private.ensure_weekly_report_refresh_schedule();
    end if;
  end if;

  if exists (select 1 from vault.secrets where name = 'communication_service_role_key')
    and exists (select 1 from vault.secrets where name = 'communication_functions_base_url')
    and exists (
      select 1 from cron.job
      where jobname in ('communication-outbox-dispatcher', 'communication-payment-reminders', 'communication-session-reminders')
    ) then
    perform private.ensure_communication_schedules();
  end if;
end;
$$;
