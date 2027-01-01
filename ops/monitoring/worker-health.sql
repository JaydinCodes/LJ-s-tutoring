-- Operator-only, read-only PostgreSQL snapshot. Output contains aggregate counts.
begin read only;
set local statement_timeout = '10s';

-- Cron success can mean an HTTP request was only enqueued.
select j.jobname, j.schedule, j.active,
       count(r.runid) filter (where r.status = 'succeeded') as succeeded_24h,
       count(r.runid) filter (where r.status = 'failed') as failed_24h,
       max(r.end_time) filter (where r.status = 'succeeded') as last_success_at
from cron.job j
left join cron.job_run_details r
  on r.jobid = j.jobid and r.start_time >= now() - interval '24 hours'
where j.jobname in (
  'ai-grading-worker', 'cleanup-orphaned-assignment-assets', 'cleanup-orphaned-assignment-submission-assets',
  'privacy-deletion-resumer', 'notification-outbox-dispatcher',
  'materialize-learning-retention', 'refresh-stale-weekly-reports', 'communication-outbox-dispatcher',
  'communication-payment-reminders', 'communication-session-reminders',
  'communication-assignment-reminders', 'communication-ops-exception-alerts'
)
group by j.jobname, j.schedule, j.active
order by j.jobname;

-- pg_net's short-lived response table is project-wide. Use Edge invocation
-- logs to attribute these statuses to a worker. Do not select response bodies.
select status_code, timed_out, count(*) as responses_1h
from net._http_response
where created >= now() - interval '1 hour'
group by status_code, timed_out
order by status_code, timed_out;

select processing_state, count(*) as requests,
       count(*) filter (where processing_lease_expires_at < now()) as expired_leases,
       floor(extract(epoch from (now() - min(created_at))) / 60)::bigint as oldest_minutes
from public.privacy_requests
where request_type = 'deletion' and processing_state <> 'completed'
group by processing_state
order by processing_state;

select channel, status, count(*) as messages,
       max(attempt_count) as max_attempts,
       floor(extract(epoch from (now() - min(next_attempt_at) filter (where status <> 'unknown'))) / 60)::bigint as oldest_due_minutes
from public.communication_messages
where (status in ('queued', 'scheduled', 'failed') and next_attempt_at <= now())
   or status = 'unknown'
group by channel, status
order by channel, status;

rollback;
