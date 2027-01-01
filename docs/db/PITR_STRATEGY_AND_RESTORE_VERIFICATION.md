# Supabase Backup, PITR, And Restore Verification

This is the production recovery procedure for Project Odysseus' Supabase
Postgres database and Supabase Storage. It replaces the retired Fastify/Prisma
backup scripts. Do not describe a restore as verified until the evidence listed
below has been recorded from an isolated exercise.

## Objectives and ownership

- **RPO:** at most 15 minutes for database records, subject to the backup/PITR
  entitlement of the production Supabase plan.
- **RTO:** 60 minutes for a usable, security-verified restore target.
- **Recovery lead:** the production release lead. A separate verifier performs
  the post-restore access checks.
- **Authoritative sources:** Supabase dashboard backup/PITR controls and the
  private Storage buckets: seven live buckets (`assignment-files`,
  `assignment-memos`, `assignment-submissions`, `tutor-documents`,
  `student-invoice-documents`, `tutor-payslip-documents`, and
  `student-progress-reports`) plus the pending Packet 20R private bucket
  `academic-question-evidence` (`20261229130000`). Database PITR covers
  `storage.objects` metadata only and does not replace Storage-object blob
  recovery. Combined recovery must also account for Azure Moodle PostgreSQL
  (`pg-odysseus-northe-050b4c`) and persistent Moodle files
  (`/home/odysseus-moodle/moodledata` and `.odysseus_sync_version`, which
  currently lack native backup on Basic `B1` App Service).

Before accepting these objectives, the release lead must record the production
project's actual backup/PITR entitlement, recovery window, region, and support
path in the drill evidence. Do not infer those details from this repository.

## Preconditions

1. Freeze production writes or put the application into the approved read-only
   incident mode. Preserve the incident timestamp in UTC.
2. Open a recovery incident, name the recovery lead and independent verifier,
   and capture the desired recovery point in UTC.
3. Confirm that the restore target is an isolated project/environment with its
   own URL, Auth configuration, secrets, and no production webhooks, cron jobs,
   email, or payment integrations enabled.
4. Record the current production release SHA, the last successful release-gate
   artifact, and the current Supabase migration history.
5. List the Storage prefixes required for the drill. Never copy a production
   bucket into a public bucket or use production client keys in the target.

## Database recovery

1. In Supabase, use the managed backup or point-in-time-recovery flow for the
   selected UTC point. Use Supabase Support if the plan/dashboard lacks
   self-service recovery or if the restore target would start copied cron or
   network jobs before isolation. Confirm the provider can isolate those jobs
   and inherited secrets before the target starts. Nine of ten `pg_cron` jobs
   invoke `net.http_post` (six hardcode the production Edge Functions hostname
   `jscrgpwyniphagitliuz.supabase.co` directly in `cron.job.command`, and three
   fire every 60 seconds using `vault.secrets`: `ai_grading_service_role_key`,
   `communication_service_role_key`, and `communication_functions_base_url`).
   Immediately before enabling any network egress or application access on the
   restored target: unschedule every row in `cron.job`, delete production
   entries from `vault.secrets`, truncate `net.http_request_queue` and revoke
   `net` schema execution, truncate `auth.sessions`/`auth.refresh_tokens` and
   `private.moodle_learner_tokens`, mark inherited Moodle links revoked, cancel
   queued/retrying `public.communication_messages`, and clear in-flight
   deletion leases. Confirm zero remaining `cron.job` rows, zero production
   Vault references, zero inherited sessions, and zero inherited Moodle tokens.
2. Restrict target project access to the recovery team. Rotate or remove any
   inherited service keys before application access begins, and keep
   `MOODLE_BASE_URL`, `MOODLE_ADMIN_TOKEN`, `RESEND_API_KEY`, `WHATSAPP_*`,
   `GEMINI_API_KEY`, `GROQ_API_KEY`, and `EXTERNAL_ONBOARDING_ENABLED` unset.
3. Compare the restored target's migration history with the recorded source
   history. Do not run `supabase db push` blindly against a restored target;
   first account for every migration that occurred after the chosen recovery
   point.
4. Link the local CLI only to the isolated project and run the non-destructive
   checks that apply to that target: `npm run supabase:types:check`, the
   migration-history comparison, and the protected RLS test plan. Never point
   a drill command at production by copying a target URL into an environment
   file.
5. Verify critical objects: `profiles`, `students`, `guardians`,
   `student_guardians`, `tutors`, active allocations, `sessions`, `payments`,
   `payment_receipts`, `student_invoices`, `invoices`, `tutor_payments`,
   `finance_expenses`, `student_progress_reports`, `communication_messages`,
   `audit_log`, released submission records, and the recovery, notification,
   weekly-report, and communication scheduler assertions used by the deployment
   workflow.

## Storage recovery

1. Inventory the expected objects and checksums/prefix counts before recovery.
2. Restore only to the isolated target's private buckets using the approved
   Storage backup/export mechanism. Preserve bucket privacy; do not use public
   URLs as a verification shortcut.
3. Sample each protected bucket using a service credential in the isolated
   target and confirm that a student, tutor, and parent session cannot read an
   object outside its policy scope.
4. Compare counts and selected object hashes/prefixes with the source
   inventory. Record every expected omission caused by the chosen point in
   time.

## Acceptance checks

- The target accepts only its own Auth credentials and secrets.
- A platform administrator can read the expected operational and financial
  records; cross-organisation users receive zero unauthorised rows.
- A learner sees only released marks and feedback; a guardian/parent sees only
  linked learner progress reports and authorised billing records.
- Tutor allocation is blocked unless the tutor has an approved, unexpired
  vetting record.
- Private Storage buckets remain private and their RLS policies work on the
  restored target.
- No target scheduler, Edge Function, webhook, or integration can contact a
  real learner or production provider.

## Evidence required for a successful drill

Record the following in the incident/change system, not in the repository:

- source project and isolated target identifiers (redact secrets), UTC recovery
  point, start/end times, and measured RPO/RTO;
- operators, independent verifier, and approval to destroy the target;
- Supabase backup/PITR screenshots or support ticket, migration-history
  comparison, and Storage inventory comparison;
- output from the access/security acceptance checks and any deviations;
- a signed pass/fail decision, follow-up owner, and due date.

Destroy the isolated target and revoke drill credentials after evidence is
accepted. A drill with missing evidence is **not verified**.
