# Project Odysseus Packet 17R — Communications and Workflow Automation

**Status:** Implemented on `feat/packet-17r-communications-automation` (base: `origin/main` @ `e113771`)  
**Migration:** `supabase/migrations/20270101120000_packet17r_communications_workflow_automation.sql`  
**Owner:** Platform Operations / Admin Communications

---

## 1. Infrastructure Audit & Classification (Starting Revision `e113771`)

| Component / Workflow | Starting Classification | Audited Findings & Packet 17R Resolution |
| --- | :---: | --- |
| Transactional outbox (`communication_messages`, `communication_templates`, `communication_preferences`, `communication_delivery_events`) | **INCOMPLETE** | Reused and extended non-destructively. Made `student_id` nullable for staff/admin notices (`recipient_profile_id`), added `trigger_event`, `recipient_role`, `message_class`, `failure_category`, `unknown` status, `processing_started_at`, `last_attempted_at`, `unknown_at`, `cancelled_at`, `cancellation_reason`, and `manual_retry_count`. |
| Template versioning (`communication_templates`) | **BROKEN** | Previously overwrote rows in place with no history and no version lock. Added immutable `communication_template_versions` with automatic snapshot trigger and optimistic-locked `save_communication_template` RPC (`40001` on stale version). |
| In-app notification outbox (`notification_outbox_events`, `dispatch-notification-outbox`) | **BROKEN / INCOMPLETE** | `event_key` omitted `student_id` when `entity_id` was present, causing multi-student broadcasts (assignments, group sessions) to collide. Added student-scoped `event_key` support, active-account cancellation, max-attempt dead-lettering for expired leases, admin read visibility, and `retry_notification_outbox_event`. |
| `dispatch-communications` Edge Function | **INCOMPLETE** | Lacked HTTP timeouts, collapsed ambiguous errors into `dead_lettered`, omitted `portal_url` in WhatsApp template parameters, and only triggered payment/session reminders. Added bounded `AbortController` timeouts (`COMMUNICATION_PROVIDER_TIMEOUT_MS`), email & SA phone validation, distinct `unknown` vs retryable vs terminal failure classification, `portal_url` resolution, and assignment/ops-alert scheduler hooks. |
| `communication-webhook` + `record_communication_delivery` | **BROKEN / INCOMPLETE** | Svix and Meta signature verification worked, but `record_communication_delivery` re-queued permanent bounces/complaints (`email.bounced`, `email.complained`) up to `max_attempts`. Bounces and complaints now transition to terminal `failed` with `recipient_bounce`/`recipient_complaint`; unrecognized statuses record `unknown`; Meta `biz_opaque_callback_data` reconciles `unknown` rows out-of-order. |
| Account invitation & onboarding | **INCOMPLETE** | Connected committed `admin-invite-user` (`account.invited`, `account.created`, `account.invitation_resent`) and `onboard_current_user` (`account.onboarded`) to non-secret welcome communications; suspending a profile cancels all pending outbound/in-app messages. |
| Tutor & class allocation changes | **MISSING** | Connected committed `tutor_student_allocations`, `class_enrollments`, and `classes` tutor updates to learner/guardian notices, tutor assignment emails, and in-app notifications; deactivation cancels pending superseded notices. |
| Session reminders, rescheduling & cancellation | **INCOMPLETE** | Added SAST quiet-hours & frequency caps, slot-scoped reminder idempotency keys, automatic cancellation of stale reminders on reschedule/cancel, and committed `session.rescheduled` & `session.cancelled` notices. |
| Assignment publication & upcoming deadlines | **MISSING** | Connected `finalize_assignment_publication` (committed publish, recipient removal, unpublish/archive, due-date changes), submission-driven reminder cancellation, and hourly `enqueue_upcoming_assignment_reminders`. |
| Invoice issuance, settlement & overdue reminders | **INCOMPLETE** | Preserved transactional invoice/receipt triggers, prioritized `is_billing_recipient`, added automatic cancellation on invoice void/settlement and payment receipt reversal, and enforced SAST quiet hours, cooldowns, caps, and single-channel defaults on overdue reminders. |
| Released academic progress reports | **INCOMPLETE** | Preserved explicit admin delivery (`deliver_student_progress_report`), added in-app learner notification on publish, and cancelled pending deliveries if `guardian_visible` is revoked. |
| Internal operational exceptions | **MISSING** | Added `enqueue_operational_exception_alerts` (sanitised aggregate counts only, cooldown-deduplicated, loop-safe) and connected `unknown`, `failed`, `dead_lettered`, `blocked`, and dead-lettered in-app outbox items to the Packet 14R Admin Action Centre. |

---

## 2. Trigger Inventory & Governance Matrix

| Trigger (`trigger_event` / `rule_key`) | Authoritative Source | Recipients | Default Channel Policy | Message Class | Cancellation / Superseding Guard |
| --- | --- | --- | --- | --- | --- |
| `account.invited` | `admin-invite-user` (post-commit) -> `enqueue_account_onboarding_communication` | Invited/created profile (no credentials/links) | `email_only` | `transactional` | Profile suspension (`profiles.account_status = 'suspended'`) |
| `account.onboarded` | `onboard_current_user` (same transaction) | Onboarded student/tutor (single email confirmation; avoids redundant in-app alert) | `email_only` | `transactional` | Profile suspension / student archival |
| `allocation.changed` | `tutor_student_allocations` trigger (authenticated commit) | Authorised guardian/student + assigned tutor (+ in-app) | `email_only` | `transactional` | Allocation deactivated (`status -> 'inactive'`) |
| `class.changed` | `class_enrollments` & `classes.tutor_id` triggers (authenticated commit) | Enrolled learner/guardian + newly assigned tutor (+ in-app) | `email_only` | `transactional` | Enrolment deactivated (`status -> 'inactive'`) |
| `session.reminder` | Scheduled `enqueue_upcoming_session_reminders` (every 15m) | Active `session_participants` guardians/learners | `email_only` | `transactional` | Session cancelled, rescheduled, completed, past start time, or account inactive |
| `session.rescheduled` | `reschedule_tutoring_session` (same transaction) | Session participants (+ in-app) | `email_only` | `transactional` | Subsequent session cancellation or account inactive |
| `session.cancelled` | `cancel_tutoring_session` (same transaction) | Session participants (+ in-app, no private notes) | `email_only` | `transactional` | Account inactive |
| `assignment.published` | `finalize_assignment_publication` (same transaction) | Targeted/eligible active learners (+ in-app, no memos/answers) | `email_only` | `transactional` | Assignment unpublished/archived or learner removed from targets |
| `assignment.deadline_reminder` | Scheduled `enqueue_upcoming_assignment_reminders` (hourly :15) | Eligible learners without latest submission (+ in-app) | `email_only` | `transactional` | Learner submits, assignment unpublished/closed, due date changes, or account inactive |
| `invoice.issued` | `student_invoices` trigger (`state -> 'issued'`) | Billing recipient guardian (`is_billing_recipient` first) | `email_only` | `transactional` | Invoice voided or account inactive |
| `payment.receipt` | `payment_receipts` trigger (positive receipt insert) | Billing recipient guardian | `email_only` | `transactional` | Receipt reversed (`reversal_of` insert) or account inactive |
| `payment.overdue_reminder` | Scheduled `enqueue_overdue_payment_reminders` (daily 06:00 UTC / 08:00 SAST) | Billing recipient guardian | `email_only` | `transactional` | Invoice settled (`payments.status = 'paid'`), voided, balance = 0, or account inactive |
| `progress_report.released` | `generate_student_progress_report` (in-app) + `deliver_student_progress_report` (admin external) | Authorised guardian (`can_receive_reports = true`) | `email_only` | `transactional` | `guardian_visible -> false`, guardian link revoked, or account inactive |
| `ops.exception_alert` | Scheduled `enqueue_operational_exception_alerts` (hourly :30) | Active linked platform admins (aggregate counts only, zero learner PII) | `email_only` | `operational` | Admin account suspended |
| `learner_risk.escalation` | **Human approval required (locked)** | Human-initiated only | `email_only` | `transactional` | DB `CHECK` blocks unattended enabling without `governance_policy_approved = true` |
| `disciplinary.notice` | **Human approval required (locked)** | Human-initiated only | `email_only` | `transactional` | DB `CHECK` blocks unattended enabling without `governance_policy_approved = true` |
| `financial.escalation` | **Human approval required (locked)** | Human-initiated only | `email_only` | `transactional` | DB `CHECK` blocks unattended enabling without `governance_policy_approved = true` |

---

## 3. Delivery State Machine, Retry Policy & Concurrency

### States
- `scheduled` — queued for a future timestamp.
- `queued` — eligible for immediate claiming (or waiting for bounded exponential backoff after a retryable failure).
- `processing` — leased by one worker via `FOR UPDATE SKIP LOCKED` with a unique `claim_token` and 5-minute `lease_expires_at`.
- `sent` — **Provider accepted** (Resend returned an email ID or Meta returned a `wamid`). Explicitly distinguished from confirmed delivery (`confirmed_delivery: false`; `delivered_at` remains `NULL`).
- `delivered` — Provider webhook confirmed recipient delivery.
- `read` — Provider webhook confirmed recipient open/read.
- `failed` — Terminal non-retryable failure (e.g. `recipient_invalid`, `recipient_bounce`, `recipient_complaint`, `provider_rejected`, `provider_not_configured`, `document_unavailable`). Never auto-requeued.
- `dead_lettered` — Retryable failure exhausted `max_attempts` (default 8 for external comms; 12 for in-app notification outbox).
- `unknown` — Ambiguous outcome where the provider may have accepted the message (WhatsApp HTTP timeout/network failure, expired WhatsApp lease, missing provider message ID, post-acceptance completion DB failure, or unrecognised webhook status). Not auto-retried; reconciled automatically if a late webhook arrives (including via WhatsApp `biz_opaque_callback_data`), or manually retried by an admin only with explicit confirmation (`p_confirm_ambiguous = true`).
- `blocked` — Stopped by recipient opt-out, missing marketing opt-in, or guardian permission policy.
- `cancelled` — Stopped before provider dispatch because an admin cancelled it, the account was deactivated, or the underlying business event was reversed/superseded.

### Bounded Backoff & Timeout Rules
- **Provider HTTP timeout:** `COMMUNICATION_PROVIDER_TIMEOUT_MS` (default `15000` ms, bounded `1000`–`45000` ms).
- **Resend retryability:** HTTP `429`, `5xx`, and network/timeout errors are retried with bounded exponential backoff `least(3600, 30 * 2^least(attempt_count, 7))` seconds (60s, 120s, 240s, 480s, 960s, 1920s, 3600s cap) up to `max_attempts` (8), using deterministic `Idempotency-Key: odysseus-communication-<message_id>`.
- **WhatsApp retryability:** HTTP `429` and `5xx` responses are retried with the same bounded backoff. Timeouts, ambiguous network errors, and expired worker leases transition to `unknown` because Meta Cloud API has no HTTP idempotency key.
- **Webhook idempotency:** Enforced by `unique (provider, provider_event_id)` on `communication_delivery_events`. Permanent bounces/complaints never re-queue.

---

## 4. Timezone, Frequency & Channel Controls

- All scheduled windows and date/week boundaries are evaluated in **`Africa/Johannesburg` (SAST, UTC+2 year-round)**.
- Automated reminders (`session.reminder`, `assignment.deadline_reminder`, `payment.overdue_reminder`) enforce configurable SAST send windows (default `07:00–20:00 SAST`), per-entity maximum counts (`max_reminders_per_entity`), and cooldown windows (`cooldown_hours`).
- All active automated workflows default to `channel_strategy = 'email_only'` (**Owner Decision, 2027-01-01**: all external operational communications run through **Email via Resend**, plus automatic in-app notifications for learners). WhatsApp remains dormant/optional in the schema and dispatcher so zero Meta Business Manager maintenance or template approvals are required to run production.

---

## 5. Configuration & Scheduled Jobs

All five scheduled jobs run via `pg_cron` + `pg_net` using `private.worker_http_headers('communication_service_role_key')` (preserving Packet 20R worker-secret auth):
1. `communication-outbox-dispatcher` (`* * * * *`)
2. `communication-payment-reminders` (`0 6 * * *` UTC = `08:00` SAST)
3. `communication-session-reminders` (`*/15 * * * *`)
4. `communication-assignment-reminders` (`15 * * * *`)
5. `communication-ops-exception-alerts` (`30 * * * *`)

Bootstrap and verification:
```sql
select private.ensure_communication_schedules();
select private.assert_communication_schedules_ready();
```

### Edge Function Environment Variables
- Existing: `COMMUNICATION_ENVIRONMENT`, `COMMUNICATION_PUBLIC_APP_URL`, `COMMUNICATION_FROM_EMAIL`, `COMMUNICATION_REPLY_TO`, `RESEND_API_KEY`, `COMMUNICATION_EMAIL_WEBHOOK_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_GRAPH_VERSION`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `COMMUNICATION_TEST_EMAIL`, `COMMUNICATION_TEST_WHATSAPP`, `ODYSSEUS_WORKER_SECRET`.
- New optional: `COMMUNICATION_PROVIDER_TIMEOUT_MS` (default `15000`, valid range `1000`–`45000`).

---

## 6. Active Operating Mode (Email-Only via Resend) & Optional WhatsApp Boundary

1. **Active channel — Email via Resend (+ in-app learner notifications):** Per owner decision (2027-01-01), all 14 active automated workflows default to `channel_strategy = 'email_only'`. Resend handles all outbound email with branded PDF attachments, deterministic `Idempotency-Key` retries, and signed Svix delivery/bounce/complaint webhooks.
2. **WhatsApp — paused / optional (zero required maintenance):** Meta WhatsApp Business Cloud API support remains intact in the schema, dispatcher, and webhook handler for backward compatibility, but is disabled across all default automation rules and hidden by default in the template view. No Meta Business Manager account, WhatsApp secrets, or Meta template approvals are required to operate Project Odysseus communications. If WhatsApp is ever re-enabled later, `provider_template_status` + `ops/communications/meta-whatsapp-templates.json` + `scripts/sync-meta-whatsapp-templates.cjs` guard unapproved templates automatically.
2. **Meta Cloud API lacks an HTTP idempotency header:** Ambiguous WhatsApp timeouts/lease expiries intentionally stop in `unknown` rather than auto-retrying; Meta webhook delivery callbacks reconcile them automatically via `biz_opaque_callback_data`.
3. **Resend `Idempotency-Key` retention window is 24 hours:** Manual retries performed more than 24 hours after an ambiguous send still require operator verification before confirming.
4. **Authentication emails remain Supabase Auth–owned:** Password-reset links and magic-link invite tokens continue to be sent exclusively by Supabase Auth (`inviteUserByEmail` / `resetPasswordForEmail`); the communications outbox sends only non-secret welcome and operational guidance.
5. **Sensitive escalations remain human-triggered:** `learner_risk.escalation`, `disciplinary.notice`, and `financial.escalation` are structurally locked against unattended automation until formal governance policies are approved.
6. **Automated schedule bootstrap in CI/CD:** `.github/workflows/deploy-production.yml` already executes both `select private.ensure_communication_schedules();` and `select private.assert_communication_schedules_ready();` after pushing migrations and Edge Functions (also verified inside `communications_automation_17r.test.sql`).
