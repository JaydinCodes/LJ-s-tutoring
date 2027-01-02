import { expect as baseExpect, test } from '@playwright/test';

const realSupabase = process.env.E2E_SUPABASE_RUNTIME === 'true';
test.describe.configure({ timeout: 120_000 });
const expect = baseExpect.configure({ timeout: 25_000 });

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

for (const viewport of viewports) {
  test.describe(`Packet 17R communications operations (${viewport.name})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('Action centre surfaces unknown and in-app failures and opens guided recovery in Communications', async ({ page }) => {
      test.skip(realSupabase, 'uses synthetic mocked outbox fixtures and never sends live messages');
      await page.addInitScript(() => localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
        role: 'admin',
        email: 'admin.e2e@projectodysseus.test',
      })));

      const unknownId = '17171717-1111-4111-8111-111111111111';
      const acceptedId = '17171717-2222-4222-8222-222222222222';
      const outboxId = '17171717-3333-4333-8333-333333333333';
      const templateId = '17171717-4444-4444-8444-444444444444';

      let unknownStatus = 'unknown';
      let outboxStatus = 'dead_lettered';
      const retryCalls: Array<{ path: string; body: unknown }> = [];

      await page.route('**/rest/v1/**', (route) => {
        const url = new URL(route.request().url());

        if (url.pathname.endsWith('/retry_communication_message')) {
          const body = route.request().postDataJSON();
          retryCalls.push({ path: 'retry_communication_message', body });
          unknownStatus = 'queued';
          return route.fulfill({ json: unknownId });
        }

        if (url.pathname.endsWith('/retry_notification_outbox_event')) {
          const body = route.request().postDataJSON();
          retryCalls.push({ path: 'retry_notification_outbox_event', body });
          outboxStatus = 'pending';
          return route.fulfill({ json: outboxId });
        }

        if (url.pathname.endsWith('/communication_clients')) {
          return route.fulfill({
            json: [
              {
                student_id: '17171717-5555-4555-8555-555555555555',
                profile_id: '17171717-5555-4555-8555-555555555556',
                organization_id: null,
                student_name: 'Synthetic Learner Billing Set',
                recipient_name: 'Synthetic Accepted Guardian',
                guardian_id: '17171717-7777-4777-8777-777777777771',
                billing_guardian_id: '17171717-7777-4777-8777-777777777771',
                email: 'synthetic-billing@example.test',
                phone: '27820001111',
                email_enabled: true,
                whatsapp_enabled: false,
                payment_reminders_enabled: true,
                session_reminders_enabled: true,
                academic_updates_enabled: true,
                marketing_opt_in: false,
                preferences_updated_at: '2027-01-01T06:00:00Z',
                email_valid: true,
                phone_valid: true,
                has_authorized_guardian: true,
                has_billing_recipient: true,
              },
              {
                student_id: '17171717-5555-4555-8555-555555555557',
                profile_id: '17171717-5555-4555-8555-555555555558',
                organization_id: null,
                student_name: 'Synthetic Learner Academic Only',
                recipient_name: 'Academic Reports Guardian',
                guardian_id: '17171717-7777-4777-8777-777777777772',
                billing_guardian_id: null,
                email: 'academic-only@example.test',
                phone: null,
                email_enabled: true,
                whatsapp_enabled: false,
                payment_reminders_enabled: true,
                session_reminders_enabled: true,
                academic_updates_enabled: true,
                marketing_opt_in: false,
                preferences_updated_at: '2027-01-01T06:00:00Z',
                email_valid: true,
                phone_valid: false,
                has_authorized_guardian: true,
                has_billing_recipient: false,
              },
            ],
          });
        }

        if (url.pathname.endsWith('/communication_messages')) {
          const allMessages = [
            {
              id: unknownId,
              organization_id: null,
              student_id: '17171717-5555-4555-8555-555555555555',
              guardian_id: null,
              recipient_profile_id: null,
              recipient_role: 'guardian',
              template_id: templateId,
              template_key: 'session-reminder.whatsapp',
              template_version: 2,
              channel: 'whatsapp',
              category: 'session',
              message_class: 'transactional',
              trigger_event: 'session.reminder',
              recipient_name: 'Synthetic Timeout Guardian',
              recipient_email: null,
              recipient_phone: '27820001111',
              subject_snapshot: null,
              body_snapshot: 'Reminder: synthetic session tomorrow at 15:00 SAST.',
              status: unknownStatus,
              failure_category: unknownStatus === 'unknown' ? 'provider_timeout' : null,
              last_error: unknownStatus === 'unknown' ? 'whatsapp_request_timeout' : null,
              attempt_count: 1,
              max_attempts: 8,
              scheduled_at: '2027-01-01T08:00:00Z',
              last_attempted_at: '2027-01-01T08:00:05Z',
              unknown_at: unknownStatus === 'unknown' ? '2027-01-01T08:00:20Z' : null,
              sent_at: null,
              delivered_at: null,
              failed_at: null,
              cancelled_at: null,
              cancellation_reason: null,
              updated_at: '2027-01-01T08:00:20Z',
              created_at: '2027-01-01T08:00:00Z',
            },
            {
              id: acceptedId,
              organization_id: null,
              student_id: '17171717-5555-4555-8555-555555555555',
              guardian_id: null,
              recipient_profile_id: null,
              recipient_role: 'guardian',
              template_id: templateId,
              template_key: 'invoice.email',
              template_version: 1,
              channel: 'email',
              category: 'invoice',
              message_class: 'transactional',
              trigger_event: 'invoice.issued',
              recipient_name: 'Synthetic Accepted Guardian',
              recipient_email: 'synthetic-billing@example.test',
              recipient_phone: null,
              subject_snapshot: 'Invoice ODO-2027-000101',
              body_snapshot: 'Invoice attached.',
              status: 'sent',
              failure_category: null,
              last_error: null,
              attempt_count: 1,
              max_attempts: 8,
              scheduled_at: '2027-01-01T07:00:00Z',
              last_attempted_at: '2027-01-01T07:00:01Z',
              sent_at: '2027-01-01T07:00:02Z',
              delivered_at: null,
              failed_at: null,
              unknown_at: null,
              cancelled_at: null,
              cancellation_reason: null,
              updated_at: '2027-01-01T07:00:02Z',
              created_at: '2027-01-01T07:00:00Z',
            },
          ];
          const idParam = url.searchParams.get('id');
          if (idParam === `eq.${unknownId}`) {
            return route.fulfill({ json: [allMessages[0]] });
          }
          const statusParam = url.searchParams.get('status') ?? '';
          if (statusParam.startsWith('in.')) {
            const allowed = statusParam.slice(4, -1).split(',');
            return route.fulfill({ json: allMessages.filter((m) => allowed.includes(m.status)) });
          }
          return route.fulfill({ json: allMessages });
        }

        if (url.pathname.endsWith('/communication_delivery_events')) {
          return route.fulfill({
            json: [
              {
                id: 'evt-1',
                message_id: unknownId,
                provider: 'whatsapp',
                provider_event_id: null,
                event_type: 'dispatch_ambiguous',
                status: 'unknown',
                occurred_at: '2027-01-01T08:00:20Z',
                payload_json: { failure_category: 'provider_timeout' },
                created_at: '2027-01-01T08:00:20Z',
              },
            ],
          });
        }

        if (url.pathname.endsWith('/notification_outbox_events')) {
          const rows = [{
            id: outboxId,
            event_key: 'assignment_published:a1:s1',
            student_id: '17171717-5555-4555-8555-555555555555',
            payload_json: { title: 'New assignment: Term 1 Algebra', type: 'ASSIGNMENT_DUE' },
            status: outboxStatus,
            attempt_count: 12,
            available_at: '2027-01-01T07:30:00Z',
            last_error: 'worker_failed',
            dispatched_at: null,
            cancelled_at: null,
            cancellation_reason: null,
            related_type: 'assignment',
            related_id: null,
            created_at: '2027-01-01T07:00:00Z',
            updated_at: '2027-01-01T07:30:00Z',
          }];
          const statusParam = url.searchParams.get('status');
          if (statusParam === 'eq.dead_lettered') {
            return route.fulfill({ json: rows.filter((r) => r.status === 'dead_lettered') });
          }
          return route.fulfill({ json: rows });
        }

        if (url.pathname.endsWith('/communication_templates')) {
          return route.fulfill({
            json: [
              {
                id: templateId,
                key: 'session-reminder.email',
                name: 'Session reminder Email',
                channel: 'email',
                category: 'session',
                message_class: 'transactional',
                subject: 'Session reminder',
                body: 'Reminder: synthetic session tomorrow.',
                provider_template_name: null,
                provider_template_status: 'not_required',
                provider_language: 'en_ZA',
                variable_names: ['recipient_name'],
                active: true,
                version: 2,
                requires_human_approval: false,
                created_at: '2027-01-01T06:00:00Z',
                updated_at: '2027-01-01T06:30:00Z',
              },
              {
                id: '17171717-6666-4666-8666-666666666666',
                key: 'allocation-changed.whatsapp',
                name: 'Tutor allocation update (WhatsApp)',
                channel: 'whatsapp',
                category: 'allocation',
                message_class: 'transactional',
                subject: null,
                body: 'Synthetic allocation update.',
                provider_template_name: 'project_odysseus_allocation_changed',
                provider_template_status: 'pending_approval',
                provider_language: 'en_ZA',
                variable_names: ['recipient_name'],
                active: true,
                version: 1,
                requires_human_approval: false,
                created_at: '2027-01-01T06:00:00Z',
                updated_at: '2027-01-01T06:00:00Z',
              },
            ],
          });
        }

        if (url.pathname.endsWith('/communication_template_versions')) {
          return route.fulfill({
            json: [
              {
                id: 'ver-2',
                template_id: templateId,
                template_key: 'session-reminder.whatsapp',
                version: 2,
                name: 'Session reminder WhatsApp',
                channel: 'whatsapp',
                category: 'session',
                message_class: 'transactional',
                subject: null,
                body: 'Reminder v2: synthetic session tomorrow.',
                provider_template_name: 'project_odysseus_session_reminder',
                provider_language: 'en_ZA',
                variable_names: ['recipient_name'],
                active: true,
                requires_human_approval: false,
                change_summary: 'Added SAST timezone clarity',
                created_by: null,
                created_at: '2027-01-01T06:30:00Z',
              },
              {
                id: 'ver-1',
                template_id: templateId,
                template_key: 'session-reminder.whatsapp',
                version: 1,
                name: 'Session reminder WhatsApp',
                channel: 'whatsapp',
                category: 'session',
                message_class: 'transactional',
                subject: null,
                body: 'Reminder v1.',
                provider_template_name: 'project_odysseus_session_reminder',
                provider_language: 'en_ZA',
                variable_names: ['recipient_name'],
                active: true,
                requires_human_approval: false,
                change_summary: 'Initial version snapshot',
                created_by: null,
                created_at: '2027-01-01T06:00:00Z',
              },
            ],
          });
        }

        if (url.pathname.endsWith('/communication_automation_rules')) {
          return route.fulfill({
            json: [
              {
                rule_key: 'session.reminder',
                name: 'Upcoming tutoring session reminders',
                description: 'Single-channel reminder in SAST.',
                category: 'session',
                message_class: 'transactional',
                enabled: true,
                requires_human_approval: false,
                governance_policy_approved: true,
                channel_strategy: 'email_only',
                lead_hours: 24,
                window_tolerance_hours: 3,
                cooldown_hours: 20,
                max_reminders_per_entity: 3,
                send_window_start_hour: 7,
                send_window_end_hour: 20,
                timezone: 'Africa/Johannesburg',
                updated_at: '2027-01-01T06:00:00Z',
              },
              {
                rule_key: 'learner_risk.escalation',
                name: 'Learner-risk escalation (Human approval required)',
                description: 'Disabled without approved policy.',
                category: 'escalation',
                message_class: 'transactional',
                enabled: false,
                requires_human_approval: true,
                governance_policy_approved: false,
                channel_strategy: 'email_only',
                lead_hours: null,
                window_tolerance_hours: null,
                cooldown_hours: 168,
                max_reminders_per_entity: 1,
                send_window_start_hour: 8,
                send_window_end_hour: 17,
                timezone: 'Africa/Johannesburg',
                updated_at: '2027-01-01T06:00:00Z',
              },
            ],
          });
        }

        return route.fulfill({ json: [] });
      });

      // 1. Action Centre surfaces both unknown external delivery and dead-lettered in-app notification
      await page.goto('/dashboard/admin/actions', { waitUntil: 'domcontentloaded' });
      const actions = page.getByRole('region', { name: 'Action centre' });
      await actions.getByLabel('Workflow').selectOption('communications');
      await expect(actions.getByText('Delivery outcome unknown')).toBeVisible();
      await expect(actions.getByText('In-app notification failed')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);

      // 2. Click through to Communications deep link -> auto-opens details & requires explicit confirmation for unknown retry
      await actions.getByRole('link', { name: 'Review delivery for Synthetic Timeout Guardian' }).click();
      await expect(page).toHaveURL(new RegExp(`/dashboard/admin/communications\\?message=${unknownId}`));
      await expect(page.getByRole('region', { name: 'Selected communication details' })).toBeVisible();
      await expect(page.getByText('Provider timeout').first()).toBeVisible();

      await page.getByRole('button', { name: 'Confirm & retry' }).click();
      await expect(page.getByText(/Outcome unknown — provider may have sent this/)).toBeVisible();
      await page.getByRole('button', { name: 'Confirm manual retry' }).click();
      await expect(page.getByText('Message queued for retry.')).toBeVisible();
      expect(retryCalls[0]).toEqual({
        path: 'retry_communication_message',
        body: { p_message_id: unknownId, p_confirm_ambiguous: true },
      });

      // 3. Full Communications workspace: accepted vs delivered distinction, Email-first templates + optional paused WhatsApp view, billing recipient badges, template versions, governance lock, in-app retry
      await page.getByRole('link', { name: 'Show all communications' }).click();
      await expect(page.getByText('Provider accepted').first()).toBeVisible();
      await expect(page.getByText('Human approval required').first()).toBeVisible();
      await expect(page.getByText('Billing recipient set')).toBeVisible();
      await expect(page.getByText('No billing recipient')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Session reminder Email' })).toBeVisible();
      await expect(page.getByText('Pending Meta approval')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);

      await page.getByRole('button', { name: 'Versions', exact: true }).first().click();
      await expect(page.getByRole('region', { name: 'Template version history' })).toBeVisible();
      await expect(page.getByText('Added SAST timezone clarity')).toBeVisible();

      await page.getByRole('tab', { name: 'All (incl. paused WhatsApp)' }).click();
      await expect(page.getByText('Pending Meta approval').first()).toBeVisible();

      await page.getByRole('tab', { name: 'In-app outbox' }).click();
      await expect(page.getByText('New assignment: Term 1 Algebra')).toBeVisible();
      await page.getByRole('button', { name: 'Retry', exact: true }).click();
      await expect(page.getByText('In-app notification queued for retry.')).toBeVisible();
      expect(retryCalls[1]).toEqual({
        path: 'retry_notification_outbox_event',
        body: { p_event_id: outboxId },
      });
    });

    test('Communications workspace shows honest error state and recovery when history is unavailable', async ({ page }) => {
      test.skip(realSupabase, 'uses synthetic mocked API failure');
      await page.addInitScript(() => localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({
        role: 'admin',
        email: 'admin.e2e@projectodysseus.test',
      })));

      let failHistory = true;
      await page.route('**/rest/v1/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/communication_clients')) {
          return route.fulfill({
            json: [
              {
                student_id: '17171717-5555-4555-8555-555555555555',
                profile_id: '17171717-5555-4555-8555-555555555556',
                organization_id: null,
                student_name: 'Synthetic Learner Billing Set',
                recipient_name: 'Synthetic Accepted Guardian',
                guardian_id: '17171717-7777-4777-8777-777777777771',
                billing_guardian_id: '17171717-7777-4777-8777-777777777771',
                email: 'synthetic-billing@example.test',
                phone: '27820001111',
                email_enabled: true,
                whatsapp_enabled: false,
                payment_reminders_enabled: true,
                session_reminders_enabled: true,
                academic_updates_enabled: true,
                marketing_opt_in: false,
                preferences_updated_at: '2027-01-01T06:00:00Z',
                email_valid: true,
                phone_valid: true,
                has_authorized_guardian: true,
                has_billing_recipient: true,
              },
              {
                student_id: '17171717-5555-4555-8555-555555555557',
                profile_id: '17171717-5555-4555-8555-555555555558',
                organization_id: null,
                student_name: 'Synthetic Learner Academic Only',
                recipient_name: 'Academic Reports Guardian',
                guardian_id: '17171717-7777-4777-8777-777777777772',
                billing_guardian_id: null,
                email: 'academic-only@example.test',
                phone: null,
                email_enabled: true,
                whatsapp_enabled: false,
                payment_reminders_enabled: true,
                session_reminders_enabled: true,
                academic_updates_enabled: true,
                marketing_opt_in: false,
                preferences_updated_at: '2027-01-01T06:00:00Z',
                email_valid: true,
                phone_valid: false,
                has_authorized_guardian: true,
                has_billing_recipient: false,
              },
            ],
          });
        }

        if (url.pathname.endsWith('/communication_messages')) {
          if (failHistory) {
            return route.fulfill({ status: 503, json: { message: 'Temporary communications outage' } });
          }
          return route.fulfill({ json: [] });
        }
        return route.fulfill({ json: [] });
      });

      await page.goto('/dashboard/admin/communications', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText('History unavailable')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);

      failHistory = false;
      await page.getByRole('button', { name: 'Retry', exact: true }).click();
      await expect(page.getByText('No communication matches these filters.')).toBeVisible();
    });
  });
}
