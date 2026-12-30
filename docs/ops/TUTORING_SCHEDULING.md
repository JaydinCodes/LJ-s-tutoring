# Tutoring scheduling and attendance

## Admin and tutor workflow

- Admin: `/dashboard/admin/schedule`
- Tutor: `/dashboard/tutor/sessions`

The calendar has day, week and month views. All dates and times are displayed and stored as South African local scheduling values (`Africa/Johannesburg`). Actual session timestamps are stored with the timezone conversion applied.

Admins may schedule for any active tutor allocation. Tutors may schedule only their own active allocations. Select multiple allocations to create a group session. A repeat rule creates an atomic daily, weekly or monthly series, with a bounded 104-occurrence limit.

## Conflict and availability rules

- PostgreSQL prevents overlapping sessions for a tutor while a session is active.
- The transaction checks overlapping learner participants across individual and group sessions.
- If a tutor has configured availability slots, the entire session must fit one slot.
- Sessions must satisfy the learner allocation date/window constraints.
- Cancelled and rejected sessions release their time slot.
- Locked payroll weeks cannot receive or reschedule session evidence.

## Completion and attendance

A tutor or admin completes an active session with:

- Actual duration
- Per-participant present/late/absent/excused attendance
- Per-participant attended minutes
- Lesson objective and notes
- Homework/follow-up
- Parent-safe summary
- Private tutor notes

Completion is saved transactionally. The actual duration becomes the canonical duration used by student invoicing and tutor payroll. Tutors submit completed sessions for admin approval. Approved sessions cannot be cancelled because finance evidence is already eligible for invoicing and payroll.

## Finance integration

Approved sessions appear in `invoice_billable_sessions` for student invoicing. `generate_payroll_week()` reads the same evidence duration, so invoice and payroll figures cannot diverge because of planned versus actual duration. Existing idempotency and weekly statement regeneration controls prevent duplicate payroll lines. Student invoice session claims prevent duplicate billing.

## Reminders

The communications outbox queues email and WhatsApp session reminders 20–26 hours before a session. The unique key includes session, learner and channel, so repeated 15-minute scheduler runs do not duplicate reminders. Client communication preferences are rechecked before dispatch. Cancelled sessions cancel queued reminders.

Production uses the same Vault-backed `communication-service` schedule installer as invoice/payment messaging. No additional credentials are required beyond the WhatsApp/Resend configuration in `CLIENT_COMMUNICATIONS_SETUP.md`.

## Verification

Run:

```bash
npm run supabase:reset
export ODYSSEUS_LOCAL_TEST_PASSWORD="$(openssl rand -hex 24)Aa1!"
npm run supabase:seed:auth
npm run test:rls:runtime
npm test
npm run typecheck:react
```

Use the local admin and E2E tutor fixtures to test tutor-owned and admin-managed sessions. External provider messages should remain routed to development test recipients until production configuration is explicitly enabled.
