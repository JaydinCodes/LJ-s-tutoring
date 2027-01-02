import { FunctionsHttpError } from '@supabase/supabase-js';
import { requireSupabase } from '../../lib/supabase/client';
import type { Database, Json } from '../../types/database';

type BaseClient = Database['public']['Views']['communication_clients']['Row'];
type BaseMessage = Database['public']['Tables']['communication_messages']['Row'];
type BaseTemplate = Database['public']['Tables']['communication_templates']['Row'];

export type CommunicationChannel = 'email' | 'whatsapp';
export type CommunicationMessageClass = 'transactional' | 'operational' | 'marketing';
export type CommunicationChannelStrategy = 'preferred_single' | 'email_only' | 'whatsapp_only' | 'all_enabled';

export type CommunicationClient = BaseClient & {
  session_reminders_enabled?: boolean | null;
  academic_updates_enabled?: boolean | null;
  marketing_opt_in?: boolean | null;
  email_valid?: boolean | null;
  phone_valid?: boolean | null;
  has_authorized_guardian?: boolean | null;
  billing_guardian_id?: string | null;
  has_billing_recipient?: boolean | null;
};

export type CommunicationMessage = BaseMessage & {
  recipient_profile_id?: string | null;
  recipient_role?: string | null;
  trigger_event?: string | null;
  message_class?: string | null;
  failure_category?: string | null;
  processing_started_at?: string | null;
  last_attempted_at?: string | null;
  unknown_at?: string | null;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  manual_retry_count?: number | null;
};

export type CommunicationTemplate = BaseTemplate & {
  message_class?: string | null;
  requires_human_approval?: boolean | null;
  provider_template_status?: 'not_required' | 'pending_approval' | 'approved' | 'rejected' | null;
};

export type CommunicationTemplateVersion = {
  id: string;
  template_id: string;
  template_key: string;
  version: number;
  name: string;
  channel: CommunicationChannel;
  category: string;
  message_class: CommunicationMessageClass;
  subject: string | null;
  body: string;
  provider_template_name: string | null;
  provider_template_status?: 'not_required' | 'pending_approval' | 'approved' | 'rejected' | null;
  provider_language: string;
  variable_names: Json;
  active: boolean;
  requires_human_approval: boolean;
  change_summary: string | null;
  created_by: string | null;
  created_at: string;
};

export type CommunicationAutomationRule = {
  rule_key: string;
  name: string;
  description: string;
  category: string;
  message_class: CommunicationMessageClass;
  enabled: boolean;
  requires_human_approval: boolean;
  governance_policy_approved: boolean;
  channel_strategy: CommunicationChannelStrategy;
  lead_hours: number | null;
  window_tolerance_hours: number | null;
  cooldown_hours: number;
  max_reminders_per_entity: number | null;
  send_window_start_hour: number;
  send_window_end_hour: number;
  timezone: string;
  updated_at: string;
};

export type NotificationOutboxEvent = {
  id: string;
  event_key: string;
  student_id: string;
  payload_json: Json;
  status: 'pending' | 'processing' | 'dispatched' | 'dead_lettered' | 'cancelled';
  attempt_count: number;
  available_at: string;
  last_error: string | null;
  dispatched_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  related_type: string | null;
  related_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CommunicationEvent = Database['public']['Tables']['communication_delivery_events']['Row'];

export type CommunicationSummary = {
  queuedOrScheduled: number;
  acceptedPendingDelivery: number;
  deliveredOrRead: number;
  needsAttention: number;
  inAppFailures: number;
};

export const communicationChannels: CommunicationChannel[] = ['email', 'whatsapp'];

export const communicationStatuses = [
  'scheduled',
  'queued',
  'processing',
  'sent',
  'delivered',
  'read',
  'unknown',
  'failed',
  'dead_lettered',
  'blocked',
  'cancelled',
] as const;

export const communicationTriggerLabels: Record<string, string> = {
  manual: 'Manual send',
  'account.invited': 'Account invited',
  'account.onboarded': 'Onboarding complete',
  'allocation.changed': 'Tutor allocation changed',
  'class.changed': 'Class allocation changed',
  'session.reminder': 'Session reminder',
  'session.rescheduled': 'Session rescheduled',
  'session.cancelled': 'Session cancelled',
  'assignment.published': 'Assignment published',
  'assignment.deadline_reminder': 'Assignment deadline reminder',
  'invoice.issued': 'Invoice issued',
  'payment.receipt': 'Payment confirmation',
  'payment.overdue_reminder': 'Overdue invoice reminder',
  'progress_report.released': 'Progress report released',
  'ops.exception_alert': 'Operational exception digest',
};

export const failureCategoryLabels: Record<string, string> = {
  provider_rate_limit: 'Provider rate limit (429)',
  provider_server_error: 'Provider server error (5xx)',
  provider_timeout: 'Provider timeout',
  provider_rejected: 'Rejected by provider',
  provider_delivery_failed: 'Delivery failed at provider',
  provider_delivery_delayed: 'Provider reported delay',
  provider_status_unknown: 'Unrecognised provider status',
  provider_not_configured: 'Provider secrets not configured',
  test_recipient_missing: 'Non-production test recipient missing',
  recipient_bounce: 'Recipient address bounced',
  recipient_complaint: 'Recipient spam complaint',
  recipient_invalid: 'Invalid email or WhatsApp number',
  recipient_rejected: 'Recipient rejected by WhatsApp',
  template_not_approved: 'WhatsApp template awaiting Meta approval',
  document_unavailable: 'Attached PDF document unavailable',
  worker_lease_expired: 'Worker lease expired during attempt',
  ambiguous_network_error: 'Ambiguous network response',
  ambiguous_provider_response: 'Provider did not return a message ID',
  completion_record_failed: 'Accepted by provider; state save failed',
  preference_opt_out: 'Recipient opted out or permission revoked',
  account_inactive: 'Account or student deactivated',
  event_superseded: 'Underlying event changed or cancelled',
  retries_exhausted: 'Maximum retry attempts reached',
};

export const channelStrategyLabels: Record<CommunicationChannelStrategy, string> = {
  preferred_single: 'Preferred single channel',
  email_only: 'Email only',
  whatsapp_only: 'WhatsApp only',
  all_enabled: 'All enabled channels',
};

export async function loadCommunicationClients(search = ''): Promise<CommunicationClient[]> {
  let query = requireSupabase().from('communication_clients').select('*').order('student_name').limit(200);
  const term = search.trim();
  if (term) query = query.ilike('student_name', `%${term.replace(/[\\%_]/g, '\\$&')}%`);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CommunicationClient[];
}

export type MessageFilterOptions = {
  studentId?: string;
  status?: string;
  triggerEvent?: string;
  channel?: string;
  messageId?: string;
  view?: 'all' | 'queued' | 'attention';
  limit?: number;
};

export async function loadCommunicationMessages(
  studentIdOrOptions: string | MessageFilterOptions = '',
  status = '',
  messageId = '',
): Promise<CommunicationMessage[]> {
  const options: MessageFilterOptions = typeof studentIdOrOptions === 'string'
    ? { studentId: studentIdOrOptions, status, messageId }
    : studentIdOrOptions;
  const limit = Math.min(200, Math.max(10, options.limit ?? 50));

  let query = requireSupabase()
    .from('communication_messages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (options.studentId) query = query.eq('student_id', options.studentId);
  if (options.messageId) query = query.eq('id', options.messageId);
  if (options.status) {
    query = query.eq('status', options.status);
  } else if (options.view === 'queued') {
    query = query.in('status', ['scheduled', 'queued', 'processing']);
  } else if (options.view === 'attention') {
    query = query.in('status', ['failed', 'dead_lettered', 'unknown', 'blocked']);
  }
  if (options.triggerEvent) query = query.eq('trigger_event', options.triggerEvent);
  if (options.channel) query = query.eq('channel', options.channel);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CommunicationMessage[];
}

export async function loadCommunicationSummary(): Promise<CommunicationSummary> {
  const client = requireSupabase();
  const [messagesRes, outboxRes] = await Promise.all([
    client.from('communication_messages').select('status').limit(1000),
    client.from('notification_outbox_events').select('status').eq('status', 'dead_lettered').limit(200),
  ]);
  if (messagesRes.error) throw messagesRes.error;
  const rows = (messagesRes.data ?? []) as Array<{ status: string }>;
  const inAppFailures = outboxRes.error ? 0 : (outboxRes.data ?? []).length;
  return {
    queuedOrScheduled: rows.filter((row) => ['scheduled', 'queued', 'processing'].includes(row.status)).length,
    acceptedPendingDelivery: rows.filter((row) => row.status === 'sent').length,
    deliveredOrRead: rows.filter((row) => ['delivered', 'read'].includes(row.status)).length,
    needsAttention: rows.filter((row) => ['failed', 'dead_lettered', 'unknown', 'blocked'].includes(row.status)).length + inAppFailures,
    inAppFailures,
  };
}

export async function loadCommunicationTemplates(): Promise<CommunicationTemplate[]> {
  const { data, error } = await requireSupabase()
    .from('communication_templates')
    .select('*')
    .order('category')
    .order('channel')
    .order('key');
  if (error) throw error;
  return (data ?? []) as CommunicationTemplate[];
}

export async function loadCommunicationTemplateVersions(templateId: string): Promise<CommunicationTemplateVersion[]> {
  const client = requireSupabase() as unknown as {
    from: (table: string) => {
      select: (cols: string) => {
        eq: (col: string, val: string) => {
          order: (col: string, opts: { ascending: boolean }) => {
            limit: (n: number) => Promise<{ data: unknown[] | null; error: unknown }>;
          };
        };
      };
    };
  };
  const { data, error } = await client
    .from('communication_template_versions')
    .select('*')
    .eq('template_id', templateId)
    .order('version', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as CommunicationTemplateVersion[];
}

export async function loadCommunicationAutomationRules(): Promise<CommunicationAutomationRule[]> {
  const client = requireSupabase() as unknown as {
    from: (table: string) => {
      select: (cols: string) => {
        order: (col: string) => Promise<{ data: unknown[] | null; error: unknown }>;
      };
    };
  };
  const { data, error } = await client
    .from('communication_automation_rules')
    .select('*')
    .order('rule_key');
  if (error) throw error;
  return (data ?? []) as CommunicationAutomationRule[];
}

export async function loadNotificationOutboxEvents(statusFilter = '', eventId = ''): Promise<NotificationOutboxEvent[]> {
  let query = requireSupabase()
    .from('notification_outbox_events')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (eventId) query = query.eq('id', eventId);
  if (statusFilter) query = query.eq('status', statusFilter);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as NotificationOutboxEvent[];
}

export async function loadCommunicationEvents(messageId: string): Promise<CommunicationEvent[]> {
  const { data, error } = await requireSupabase()
    .from('communication_delivery_events')
    .select('*')
    .eq('message_id', messageId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

const communicationErrors: Record<string, string> = {
  communication_admin_required: 'Sign in with an active administrator account.',
  communication_client_unavailable: 'This client is inactive, archived, suspended, or pending privacy erasure.',
  communication_contact_unavailable: 'Add a valid email address or South African WhatsApp number before sending.',
  communication_template_unavailable: 'Select an active template for this channel.',
  communication_template_not_approved: 'This WhatsApp template is pending Meta Business Manager approval. Use email or approve the template in Meta first.',
  communication_template_stale: 'Another administrator updated this template first. Reload before saving your changes.',
  communication_template_invalid: 'Complete the template name, message body, and required channel settings.',
  communication_missing_variable: 'Complete all template fields before queuing the message.',
  communication_sensitive_payload_forbidden: 'Sensitive credentials, answers, or private tutor notes cannot be included in messages.',
  communication_not_retryable: 'Only failed, retries-exhausted, unknown, or preference-blocked messages can be retried.',
  communication_ambiguous_confirmation_required: 'Confirm that you verified provider delivery status before retrying an unknown outcome.',
  communication_superseded: 'This message can no longer be retried because its underlying session, invoice, assignment, or account changed.',
  communication_not_cancellable: 'This message can no longer be cancelled because it has already been sent or completed.',
  communication_opted_out: 'The recipient has opted out of this channel or message category.',
  communication_policy_approval_required: 'Sensitive escalation workflows require formal policy approval and remain human-triggered.',
  communication_rule_not_found: 'The requested automation rule could not be found.',
  notification_not_retryable: 'Only dead-lettered in-app notifications can be retried manually.',
};

async function communicationError(error: unknown, fallback: string) {
  if (error instanceof FunctionsHttpError) {
    const body: unknown = await error.context.json().catch(() => null);
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      return new Error(communicationErrors[body.error] ?? fallback);
    }
  }
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    const message = error.message;
    return new Error(communicationErrors[message] ?? fallback);
  }
  return new Error(fallback);
}

export async function enqueueClientCommunication(input: {
  studentId: string;
  channel: CommunicationChannel;
  templateKey: string;
  variables: Record<string, string>;
  scheduledAt?: string | null;
}) {
  const variables = Object.fromEntries(
    Object.entries(input.variables)
      .filter(([, value]) => value.trim())
      .map(([key, value]) => [key, value.trim()]),
  );
  const result = await requireSupabase().rpc('enqueue_client_communication', {
    p_request_id: crypto.randomUUID(),
    p_student_id: input.studentId,
    p_channel: input.channel,
    p_template_key: input.templateKey,
    p_variables: variables as Json,
    p_scheduled_at: input.scheduledAt || new Date().toISOString(),
    p_related_type: 'manual',
  });
  if (result.error) {
    throw await communicationError(result.error, 'The message could not be queued. Check the template fields and try again.');
  }
  return result.data;
}

export async function saveCommunicationTemplate(
  template: CommunicationTemplate,
  input: {
    name: string;
    subject: string;
    body: string;
    providerTemplateName: string;
    providerTemplateStatus?: 'not_required' | 'pending_approval' | 'approved' | 'rejected';
    active: boolean;
    changeSummary?: string;
  },
) {
  const client = requireSupabase() as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await client.rpc('save_communication_template', {
    p_template_id: template.id,
    p_expected_version: template.version,
    p_name: input.name.trim(),
    p_subject: template.channel === 'email' ? input.subject.trim() : null,
    p_body: input.body.trim(),
    p_provider_template_name: template.channel === 'whatsapp' ? input.providerTemplateName.trim() : null,
    p_active: input.active,
    p_change_summary: input.changeSummary?.trim() || null,
    p_provider_template_status: template.channel === 'whatsapp'
      ? (input.providerTemplateStatus ?? template.provider_template_status ?? 'pending_approval')
      : 'not_required',
  });
  if (error) {
    throw await communicationError(error, 'The template could not be saved. Check the required fields and try again.');
  }
  return data as CommunicationTemplate;
}

export async function updateCommunicationAutomationRule(
  ruleKey: string,
  patch: {
    enabled?: boolean;
    channelStrategy?: CommunicationChannelStrategy;
    leadHours?: number | null;
    cooldownHours?: number;
    maxRemindersPerEntity?: number | null;
  },
) {
  const client = requireSupabase() as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await client.rpc('update_communication_automation_rule', {
    p_rule_key: ruleKey,
    p_enabled: patch.enabled ?? null,
    p_channel_strategy: patch.channelStrategy ?? null,
    p_lead_hours: patch.leadHours ?? null,
    p_cooldown_hours: patch.cooldownHours ?? null,
    p_max_reminders_per_entity: patch.maxRemindersPerEntity ?? null,
  });
  if (error) {
    throw await communicationError(error, 'The automation rule could not be updated.');
  }
  return data as CommunicationAutomationRule;
}

export async function saveCommunicationPreferences(clientRow: CommunicationClient) {
  if (!clientRow.student_id) throw new Error('The client record is unavailable.');
  const client = requireSupabase() as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
  };
  const { error } = await client.rpc('set_communication_preferences', {
    p_student_id: clientRow.student_id,
    p_email_enabled: Boolean(clientRow.email_enabled),
    p_whatsapp_enabled: Boolean(clientRow.whatsapp_enabled),
    p_payment_reminders_enabled: Boolean(clientRow.payment_reminders_enabled),
    p_session_reminders_enabled: clientRow.session_reminders_enabled ?? true,
    p_academic_updates_enabled: clientRow.academic_updates_enabled ?? true,
    p_marketing_opt_in: clientRow.marketing_opt_in ?? false,
  });
  if (error) throw await communicationError(error, 'Communication preferences could not be saved.');
}

export async function retryCommunicationMessage(messageId: string, confirmAmbiguous = false) {
  const client = requireSupabase() as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
  };
  const args: Record<string, unknown> = confirmAmbiguous
    ? { p_message_id: messageId, p_confirm_ambiguous: true }
    : { p_message_id: messageId };
  const { error } = await client.rpc('retry_communication_message', args);
  if (error) throw await communicationError(error, 'The message could not be retried.');
}

export async function retryNotificationOutboxEvent(eventId: string) {
  const client = requireSupabase() as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
  };
  const { error } = await client.rpc('retry_notification_outbox_event', { p_event_id: eventId });
  if (error) throw await communicationError(error, 'The in-app notification could not be retried.');
}

export async function cancelCommunicationMessage(messageId: string, reason?: string) {
  const client = requireSupabase() as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
  };
  const args: Record<string, unknown> = reason
    ? { p_message_id: messageId, p_reason: reason }
    : { p_message_id: messageId };
  const { error } = await client.rpc('cancel_scheduled_communication', args);
  if (error) throw await communicationError(error, 'The scheduled message could not be cancelled.');
}

export function formatCommunicationDate(value: string | null | undefined) {
  if (!value) return 'Not recorded';
  return `${new Intl.DateTimeFormat('en-ZA', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Johannesburg',
  }).format(new Date(value))} SAST`;
}

export function formatTriggerEvent(value: string | null | undefined) {
  if (!value) return 'Manual send';
  return communicationTriggerLabels[value] ?? value.replace(/[._]/g, ' ');
}

export function formatFailureCategory(value: string | null | undefined) {
  if (!value) return null;
  return failureCategoryLabels[value] ?? value.replace(/_/g, ' ');
}

export function describeRetryEligibility(message: CommunicationMessage): {
  canRetry: boolean;
  requiresConfirmation: boolean;
  label: string;
} {
  if (message.status === 'unknown') {
    return {
      canRetry: true,
      requiresConfirmation: true,
      label: 'Verify provider first',
    };
  }
  if (message.status === 'blocked') {
    return {
      canRetry: true,
      requiresConfirmation: false,
      label: 'Retry after preference update',
    };
  }
  if (message.status === 'failed' || message.status === 'dead_lettered') {
    if (message.failure_category === 'template_not_approved') {
      return {
        canRetry: true,
        requiresConfirmation: false,
        label: 'Approve template in Meta first',
      };
    }
    if (message.failure_category === 'recipient_bounce' || message.failure_category === 'recipient_complaint') {
      return {
        canRetry: true,
        requiresConfirmation: false,
        label: 'Update contact before retry',
      };
    }
    return {
      canRetry: true,
      requiresConfirmation: false,
      label: 'Retry eligible',
    };
  }
  if (message.status === 'queued' && message.attempt_count > 0 && message.attempt_count < message.max_attempts) {
    return {
      canRetry: false,
      requiresConfirmation: false,
      label: 'Auto-retry scheduled',
    };
  }
  if (message.status === 'sent') {
    return {
      canRetry: false,
      requiresConfirmation: false,
      label: 'Awaiting delivery receipt',
    };
  }
  return {
    canRetry: false,
    requiresConfirmation: false,
    label: 'No retry needed',
  };
}
