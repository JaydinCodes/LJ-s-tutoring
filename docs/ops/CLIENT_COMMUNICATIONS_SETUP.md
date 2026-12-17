# Client communications setup

Project Odysseus uses a database outbox plus Supabase Edge Functions. The browser only queues approved requests; provider credentials remain in Edge Function secrets.

## Providers

### WhatsApp Business Cloud API

1. Create or select a Meta Business app and WhatsApp Business account.
2. Register a business phone number and obtain its phone-number ID.
3. Create and submit these approved templates, matching the variable order in `communication_templates`:
   - `project_odysseus_invoice`
   - `project_odysseus_receipt`
   - `project_odysseus_payment_reminder`
   - `project_odysseus_general`
4. Configure this public webhook URL: `https://<project-ref>.supabase.co/functions/v1/communication-webhook`.
5. Subscribe to WhatsApp message status events. Save the verify token, app secret and permanent access token in Supabase secrets.

Meta requires approved templates for messages outside an active 24-hour customer-service window. Template names can be edited by an admin, but a changed name must already be approved in Meta.

### Email provider

The implemented provider is Resend. Verify the sender domain, configure SPF/DKIM, and create an API key limited to this project. Configure the Resend webhook to the same `communication-webhook` URL and subscribe to sent, delivered, opened, bounced, complained and delivery-delayed events.

## Supabase Edge Function secrets

Set these with `supabase secrets set` for the linked production project:

- `COMMUNICATION_ENVIRONMENT=production`
- `COMMUNICATION_PUBLIC_APP_URL=https://<portal-domain>`
- `COMMUNICATION_FROM_EMAIL=Project Odysseus <billing@verified-domain>`
- `COMMUNICATION_REPLY_TO=billing@verified-domain`
- `RESEND_API_KEY`
- `COMMUNICATION_EMAIL_WEBHOOK_SECRET` (Resend/Svix signing secret)
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_GRAPH_VERSION=v23.0`
- `WHATSAPP_APP_SECRET`
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN`

Never place these values in `VITE_*`, browser configuration, GitHub variables, SQL, or client code. Supabase injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into hosted functions.

## Development safety

Leave `COMMUNICATION_ENVIRONMENT` as `development` locally and set both test recipients:

- `COMMUNICATION_TEST_EMAIL`
- `COMMUNICATION_TEST_WHATSAPP` (digits only, international format)

Outside production, the dispatcher refuses to call a provider unless the relevant test recipient is configured, and it redirects delivery to that test address or number. Use personal or provider sandbox recipients only. Do not place production client data in a shared development provider account.

## Scheduled jobs

Create two Vault secrets in the production database before running the deployment bootstrap:

- `communication_service_role_key`: the production service-role key.
- `communication_functions_base_url`: `https://<project-ref>.supabase.co/functions/v1`

The bootstrap schedules:

- `communication-outbox-dispatcher` every minute.
- `communication-payment-reminders` daily at 06:00 UTC for overdue invoices; one reminder per invoice/channel/ISO week is inserted because of the unique idempotency key.

After deployment, run:

```sql
select private.ensure_communication_schedules();
select private.assert_communication_schedules_ready();
```

The release workflow performs both calls.

## Operational controls

- Invoices and positive receipts are automatically queued after a successful finance transaction.
- Weekly overdue reminders are preference-aware and idempotent.
- Admins can compose, schedule, cancel or retry from `/dashboard/admin/communications`.
- Preference changes are enforced at enqueue time and again immediately before provider dispatch.
- Provider acceptance, delivery/read events, failures, backoff and dead-letter state are retained in communication tables.
- Network responses that make delivery ambiguous are not automatically retried, preventing a known provider call from being duplicated. Known retryable 429/5xx responses use bounded exponential backoff.
- Configure webhook signature secrets before exposing provider webhook callbacks publicly.

## Production verification

1. Confirm both test recipient overrides are absent and `COMMUNICATION_ENVIRONMENT=production` is set.
2. Send one low-value test invoice to a consenting internal test client through both configured channels.
3. Verify provider acceptance, delivery webhook, attached branded PDF email, and admin history.
4. Disable one channel on the client and verify a later queue is marked `blocked` rather than sent.
5. Repeat the same request and confirm the idempotency key creates no duplicate message.
