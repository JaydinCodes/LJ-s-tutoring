# Project Odysseus Packet 17R — Communications and Workflow Automation

**Status:** Implemented on `main` (PR #175 `0fd30ee5`) + Post-Merge Remediation on `fix/packet-17r-review-findings`  
**Migrations:**
- `supabase/migrations/20270101120000_packet17r_communications_workflow_automation.sql` (base Packet 17R)
- `supabase/migrations/20270102120000_packet17r_remediation_findings.sql` (Findings 17R.1–17R.4 remediation)  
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
| `session.rescheduled` | `reschedule_tutoring_session` (same transaction) | Session participants (+ in-app) | `email_only` | `transactional` | Subsequent reschedule (cancels prior pending `session.rescheduled` + slot freshness check `session_rescheduled_superseded`), session cancellation, or account inactive |
| `session.cancelled` | `cancel_tutoring_session` (same transaction) | Session participants (+ in-app, no private notes) | `email_only` | `transactional` | Account inactive |
| `assignment.published` | `finalize_assignment_publication` (same transaction) | Targeted/eligible active learners (+ in-app, no memos/answers) | `email_only` | `transactional` | Assignment unpublished/archived or learner removed from targets |
| `assignment.deadline_reminder` | Scheduled `enqueue_upcoming_assignment_reminders` (hourly :15) | Eligible learners without latest submission (+ in-app) | `email_only` | `transactional` | Learner submits, assignment unpublished/closed, due date changes, or account inactive |
| `invoice.issued` | `student_invoices` trigger (`state -> 'issued'`) | Designated billing recipient (`is_billing_recipient = true` ONLY; never falls back to academic-only guardian) | `email_only` | `transactional` | Invoice voided, `is_billing_recipient` revoked, or account inactive |
| `payment.receipt` | `payment_receipts` trigger (positive receipt insert) | Designated billing recipient (`is_billing_recipient = true` ONLY) | `email_only` | `transactional` | Receipt reversed (`reversal_of` insert), `is_billing_recipient` revoked, or account inactive |
| `payment.overdue_reminder` | Scheduled `enqueue_overdue_payment_reminders` (daily 06:00 UTC / 08:00 SAST) | Designated billing recipient (`is_billing_recipient = true` ONLY) | `email_only` | `transactional` | Invoice settled (`payments.status = 'paid'`), voided, balance = 0, `is_billing_recipient` revoked, or account inactive |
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
- **Resend retryability:** HTTP `429`, `5xx`, and network/timeout errors are retried with bounded exponential backoff `least(3600, 30 * 2^least(attempt_count, 7))` seconds (60s, 120s, 240s, 480s, 960s, 1920s, 3600s cap) up to `max_attempts` (8), using deterministic `Idempotency-Key: odysseus-communication-<message_id>` for automatic retries and `odysseus-communication-<message_id>-retry-<manual_retry_count>` when an administrator explicitly triggers manual retry (preventing HTTP 409 payload collisions after fixing a bounced recipient email).
- **WhatsApp retryability:** HTTP `429` and `5xx` responses are retried with the same bounded backoff. Timeouts, ambiguous network errors, and expired worker leases transition to `unknown` because Meta Cloud API has no HTTP idempotency key.
- **Webhook idempotency:** Enforced by `unique (provider, provider_event_id)` on `communication_delivery_events`. Permanent bounces/complaints never re-queue.

---

## 4. Timezone, Frequency & Channel Controls

- All scheduled windows and date/week boundaries are evaluated in **`Africa/Johannesburg` (SAST, UTC+2 year-round)**.
- Automated reminders (`session.reminder`, `assignment.deadline_reminder`, `payment.overdue_reminder`) enforce configurable SAST send windows (default `07:00–20:00 SAST`), per-entity maximum counts (`max_reminders_per_entity`), and cooldown windows (`cooldown_hours`).
- **SAST daytime slot clamping (`private.compute_sast_reminder_send_at` — Finding 17R.1):** Rather than dropping reminders whose `(deadline - lead_hours)` falls inside SAST quiet hours (such as an end-of-day `23:59 SAST` homework deadline), late-evening targets (`>= send_window_end_hour - 2`, i.e. `18:00–23:59 SAST` under the default `07:00–20:00` window) shift to `18:00 SAST` the evening prior, and pre-dawn targets (`00:00–06:59 SAST`) shift to `07:00 SAST` (or previous evening `18:00 SAST` if within 2 hours of the event). Exact due-bucket idempotency keys (`assignment-reminder:<id>:<student>:<YYYYMMDDHH24MI>:<channel>`) and a 2-hour post-publish cooldown (when `>6h` remain) prevent duplicates across hourly runs.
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

---

## 7. Post-PR #175 Review Remediation (`20270102120000_packet17r_remediation_findings.sql`)

### Finding 17R.1 — Assignment & Session Reminders Never Missed for Late-Night Deadlines
- Added `private.compute_sast_reminder_send_at(p_event_at, p_lead_hours, p_window_start_hour, p_window_end_hour)` and wired it into both `public.enqueue_upcoming_assignment_reminders` and `public.enqueue_upcoming_session_reminders`.
- End-of-day deadlines (`20:00`, `22:00`, `23:59 SAST`) now shift cleanly to `18:00 SAST` the evening prior so hourly `:15` runs always have reliable daytime opportunities (`18:15`, `19:15`, and next-day daytime fallback if needed) with exact due-bucket deduplication (0 duplicates).

### Finding 17R.2 — Explicit Guardian Communication Permission Separation
Single authoritative check `private.guardian_authorized_for_category(student_guardians, category)` enforces strict category isolation across queueing, pre-dispatch validation, manual retry, and link-change cancellation:

| Communication Category | Authorised Guardian Permission | Fallback When Guardians Exist |
| --- | --- | --- |
| Academic progress (`progress_report`) | `can_receive_reports = true` | None (fails closed; never leaks to billing-only guardian or learner) |
| Invoices, receipts & overdue reminders (`invoice`, `receipt`, `payment_reminder`) | `is_billing_recipient = true` | None (fails closed; never leaks to academic-only guardian or learner; independent learners with 0 guardians still resolve to their own profile) |
| Session, assignment & allocation notices (`session`, `assignment`, `allocation`) | `coalesce(can_receive_operational_notices, can_receive_reports, false) = true` | Falls back to active learner contact when no guardian is authorised for operational updates |
| Sensitive interventions (`escalation`) | `can_receive_sensitive_notices = true` (default `false`) | None (always requires explicit human-approved guardian authorisation) |

- Revoking `is_billing_recipient`, `can_receive_reports`, `can_receive_operational_notices`, or `can_receive_sensitive_notices` immediately cancels pending queued/scheduled messages for the affected categories (`guardian_permission_revoked`).
- `public.communication_clients` and `/dashboard/admin/communications` now expose `has_billing_recipient` (`Billing recipient set` vs `No billing recipient`) so administrators can spot households missing a designated billing contact before issuing invoices.

### Finding 17R.3 — Multiple Session Reschedules
- `public.reschedule_tutoring_session` now cancels both pending `session.reminder` **and** superseded pending `session.rescheduled` rows (`status in ('scheduled', 'queued')`), and appends the monotonic reschedule count (`:r<seq>`) from `session_history` to `idempotency_key` so moving `09:00 -> 11:00 -> 13:00` or back `13:00 -> 11:00` never delivers conflicting slots or collides.
- `private.communication_invalidation_reason` now validates `session.rescheduled` against `v_session.scheduling_status = 'scheduled'`, future start time, and exact `session_date` / `start_time` match (`session_rescheduled_superseded`).

### Finding 17R.4 — Live Delivery & Failure/Recovery Verification
- `public.retry_communication_message` now refreshes the currently authorised recipient contact via `private.resolve_communication_recipient` (and clears stale `sent_at` and `provider_message_id`) so fixing a bounced guardian email and retrying actually delivers to the corrected contact while still enforcing Finding 17R.2 permission checks.
- `dispatch-communications` scopes Resend `Idempotency-Key` with `-retry-<manual_retry_count>` when `manual_retry_count > 0` so manual bounce retries within 24 hours never collide with Resend HTTP 409 `invalid_idempotent_request`.
- Added synthetic-only verification CLI `scripts/verify-communications-e2e.cjs`:
  - **Executed live against Resend API (`--mode edge-live-resend`, run `40b22912`, 2027-01-02):**
    - Verified domain sender `Project Odysseus <notifications@projectodysseus.live>` (`Reply-To: projectodysseus.maths@gmail.com`).
    - Happy path (`delivered@resend.dev`): live Resend HTTP 200 (`email_id: 01a2d5a2-1ba5-7a5a-96ab-cb74ef6c863c`) -> forged Svix rejected (`401`) -> signed Svix `email.delivered` reconciled `sent -> delivered`.
    - Bounce & recovery path (`bounced@resend.dev` -> `delivered@resend.dev`): live Resend HTTP 200 (`email_id: 01a2d5a2-1d61-7cc8-ba76-94d004a65d08`) -> signed Svix `email.bounced` -> terminal `failed` (`recipient_bounce`, surfaced in Action Centre) -> contact fix + manual retry (`manual_retry_count = 1`, `Idempotency-Key: ...-retry-1`) -> live Resend HTTP 200 (`email_id: 01a2d5a2-1eae-7a9d-9dc1-4a4273b92b5c`, zero 409 conflict) -> signed Svix `email.delivered` -> `delivered` (cleared from Action Centre).
  - **Post-deploy hosted webhook ingress confirmation:** After merging and deploying `20270102120000` + `dispatch-communications`, run:
    ```bash
    node scripts/verify-communications-e2e.cjs --mode supabase --confirm-synthetic-only --supabase-url https://<project-ref>.supabase.co
    ```
    This creates an isolated synthetic learner/billing guardian, issues a committed invoice, triggers live hosted `dispatch-communications`, waits for Resend's real public HTTPS webhook to hit hosted `communication-webhook`, verifies bounce -> Action Centre -> retry -> recovery, and deletes all synthetic records automatically.
