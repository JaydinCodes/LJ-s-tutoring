# Rollback Plan

Release: <release-id>
Date: <yyyy-mm-dd>
Owner: <name>

## Scope

- Record the release SHA, last known-good DigitalOcean deployment and Cloudflare Worker version.
- List the Supabase migration versions, affected Edge Functions and any Moodle plugin changes.
- Record the responsible decision-maker, backup evidence, and the database versions supported by each rollback artifact.

## Rollback Steps

1. Pause the rollout and affected workers. Record the first failed probe and the component versions currently deployed.
2. Restore the approved DigitalOcean App Platform deployment, Cloudflare Worker version or Edge Function build only after confirming compatibility with the applied schema.
3. Reconcile migration or contract failures with a reviewed forward repair. Obtain separate owner approval before any backup restore or data recovery.
4. Resume workers after the required checks pass. Preserve queued work and verify that retries reconcile partial external changes.

## Validation Checklist

- Check `/health.json`, production headers and the released React module graph on the affected origins.
- Verify authorised sign-in, role isolation, learner marks visibility and assignment or payroll actions affected by the release.
- Verify affected Edge Function policies, migration history and Moodle access or revocation with approved test accounts.

## Risks

- Confirm the recovery point and impact of any restore.
- Check older cached frontend builds for compatibility with the chosen Edge Function version and schema.

## Communication
- Incident channel
- Status page update
