# Client communications setup

Project Odysseus uses a database outbox (`communication_messages`) plus an in-app notification outbox (`notification_outbox_events`) processed by Supabase Edge Functions. The browser only queues approved requests; provider credentials remain in Edge Function secrets.

See [COMMUNICATIONS_AUTOMATION_17R.md](../engineering/COMMUNICATIONS_AUTOMATION_17R.md) for the full trigger inventory, retry policy, governance controls, and delivery state machine.

## Providers

### Email provider — Resend (Active primary channel)

Project Odysseus runs all automated communications and operational notifications through **Email via Resend** (plus in-app notifications in `notification_outbox_events`).

1. Verify your sender domain in Resend and configure SPF/DKIM DNS records.
2. Create a sending-only API key limited to this domain (`RESEND_API_KEY`).
3. Configure a Resend webhook pointing to `https://<project-ref>.supabase.co/functions/v1/communication-webhook`, subscribed to `email.sent`, `email.delivered`, `email.opened`, `email.bounced`, `email.complained`, and `email.delivery_delayed`, and save the signing secret (`whsec_...`) as `COMMUNICATION_EMAIL_WEBHOOK_SECRET`.

### WhatsApp Business Cloud API (Paused / Optional)

WhatsApp is **paused by default** across all automation rules (`channel_strategy = 'email_only'`) and is not required for staging or production operation. Leave all `WHATSAPP_*` secrets unset unless you choose to activate WhatsApp later.

If re-enabled in the future:
1. Create or select a Meta Business app and WhatsApp Business account.
2. Register a business phone number and obtain its phone-number ID.
3. Submit and verify the 12 templates in [ops/communications/meta-whatsapp-templates.json](../../ops/communications/meta-whatsapp-templates.json) using [scripts/sync-meta-whatsapp-templates.cjs](../../scripts/sync-meta-whatsapp-templates.cjs).
4. Configure the webhook URL `https://<project-ref>.supabase.co/functions/v1/communication-webhook` subscribed to `messages`.

## Supabase Edge Function secrets

Set these with `supabase secrets set` for the linked project (only the Email / Resend secrets are required):

- `COMMUNICATION_ENVIRONMENT=production` (use `development` while testing with `COMMUNICATION_TEST_EMAIL`)
- `COMMUNICATION_PUBLIC_APP_URL=https://<portal-domain>`
- `COMMUNICATION_FROM_EMAIL=Project Odysseus <notifications@verified-domain>`
- `COMMUNICATION_REPLY_TO=support@verified-domain`
- `COMMUNICATION_PROVIDER_TIMEOUT_MS=15000` (optional; bounded `1000`–`45000`)
- `RESEND_API_KEY`
- `COMMUNICATION_EMAIL_WEBHOOK_SECRET` (Resend/Svix signing secret `whsec_...`)
- `ODYSSEUS_WORKER_SECRET` (matching Vault secret `odysseus_worker_secret`)

Optional (only if WhatsApp is later enabled):
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_GRAPH_VERSION=v23.0`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`

Never place these values in `VITE_*`, browser configuration, GitHub variables, SQL, or client code. Supabase injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into hosted functions.

## Development safety

Leave `COMMUNICATION_ENVIRONMENT` as `development` locally and set both test recipients:

- `COMMUNICATION_TEST_EMAIL`
- `COMMUNICATION_TEST_WHATSAPP` (digits only, international format)

Outside production, the dispatcher refuses to call a provider unless the relevant test recipient is configured, and it redirects delivery to that test address or number. Use personal or provider sandbox recipients only. Do not place production client data in a shared development provider account.

## Scheduled jobs

Create these Vault secrets in the production database before running the deployment bootstrap:

- `communication_service_role_key`: the production service-role key.
- `communication_functions_base_url`: `https://<project-ref>.supabase.co/functions/v1`
- `odysseus_worker_secret`: matching `ODYSSEUS_WORKER_SECRET` (at least 32 characters).

The bootstrap schedules five jobs:

- `communication-outbox-dispatcher` every minute.
- `communication-payment-reminders` daily at 06:00 UTC (08:00 SAST) for overdue invoices; SAST send-window, weekly ISO key, cooldown, and cap enforced.
- `communication-session-reminders` every 15 minutes for upcoming confirmed sessions within the configured SAST lead window.
- `communication-assignment-reminders` hourly at :15 for published assignments with upcoming SAST deadlines (skipping learners who already submitted).
- `communication-ops-exception-alerts` hourly at :30 to alert active administrators with sanitised counts when outbox or privacy jobs fail.

After deployment, run:

```sql
select private.ensure_communication_schedules();
select private.assert_communication_schedules_ready();
```

The release workflow performs both calls.

## Operational controls

- Authoritative committed events queue communications for onboarding, tutor/class allocations, session reminders/reschedules/cancellations, assignment publication/deadlines, invoices, receipts, overdue reminders, released progress reports, and internal operational exceptions.
- Outdated reminders and confirmations are automatically cancelled when a session is rescheduled/cancelled, an assignment is submitted/unpublished, an invoice is settled/voided, a payment receipt is reversed, a progress report is hidden, or an account is deactivated.
- Routine notifications default to `email_only` (Email via Resend + in-app learner notifications) to avoid redundant multi-channel messages unless an approved rule explicitly enables another channel.
- Financial notices (`invoice`, `receipt`, `payment_reminder`) route strictly to the designated `is_billing_recipient` guardian and never fall back to an academic-only guardian.
- Late-evening deadlines (e.g. `23:59 SAST`) automatically shift their reminder slot into the permitted daytime window (`18:00 SAST` by default) with duplicate prevention.
- Provider acceptance (`sent`) is never presented as confirmed recipient delivery (`delivered` / `read`).
- Permanent email bounces and complaints mark messages `failed` (`recipient_bounce` / `recipient_complaint`) without re-queue loops.
- Ambiguous provider timeouts or expired WhatsApp leases enter `unknown`, reconcile automatically via webhooks when possible, and require explicit operator confirmation before manual retry.
- Sensitive escalations (`learner_risk.escalation`, `disciplinary.notice`, `financial.escalation`) remain locked behind human approval.
- All failures (`failed`, `dead_lettered`, `unknown`, `blocked`, and dead-lettered in-app notifications) surface in the Admin Action Centre and deep-link directly to `/dashboard/admin/communications`.

## Production verification

1. Confirm `COMMUNICATION_ENVIRONMENT=production` is set (or `development` with `COMMUNICATION_TEST_EMAIL` for staged verification) and Resend's webhook points to `https://<project-ref>.supabase.co/functions/v1/communication-webhook`.
2. Run the automated synthetic-only E2E verifier (never contacts real learners and cleans up all synthetic records automatically):
   ```bash
   node scripts/verify-communications-e2e.cjs --mode supabase --confirm-synthetic-only --supabase-url https://<project-ref>.supabase.co
   ```
3. Confirm the verifier passes both journeys:
   - **Happy path:** Committed invoice issue -> `communication_messages` (`queued`) -> `dispatch-communications` -> Resend acceptance (`sent`) -> live Resend `email.delivered` webhook -> Admin status `delivered`.
   - **Failure & recovery path:** `bounced@resend.dev` -> `email.bounced` -> terminal `failed` (`recipient_bounce`) surfaced in Action Centre -> guardian email updated -> `retry_communication_message` -> re-dispatch (`-retry-1` idempotency key) -> `email.delivered` -> cleared from Action Centre.
4. For manual spot-checks, verify `Billing recipient set` / `No billing recipient` badges in `/dashboard/admin/communications` and confirm template version history is preserved on edits.
