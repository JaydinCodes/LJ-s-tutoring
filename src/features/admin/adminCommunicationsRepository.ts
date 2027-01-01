import { FunctionsHttpError } from '@supabase/supabase-js';
import { requireSupabase } from '../../lib/supabase/client';
import type { Database, Json } from '../../types/database';

export type CommunicationClient = Database['public']['Views']['communication_clients']['Row'];
export type CommunicationMessage = Database['public']['Tables']['communication_messages']['Row'];
export type CommunicationTemplate = Database['public']['Tables']['communication_templates']['Row'];
export type CommunicationEvent = Database['public']['Tables']['communication_delivery_events']['Row'];
export type CommunicationChannel = 'email' | 'whatsapp';

export const communicationChannels: CommunicationChannel[] = ['email', 'whatsapp'];

export async function loadCommunicationClients(search = '') {
  let query = requireSupabase().from('communication_clients').select('*').order('student_name').limit(200);
  const term = search.trim();
  if (term) query = query.ilike('student_name', `%${term.replace(/[\\%_]/g, '\\$&')}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function loadCommunicationMessages(studentId = '', status = '', messageId = '') {
  let query = requireSupabase().from('communication_messages').select('*').order('created_at', { ascending: false }).limit(200);
  if (studentId) query = query.eq('student_id', studentId);
  if (messageId) query = query.eq('id', messageId);
  if (status) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function loadCommunicationTemplates() {
  const { data, error } = await requireSupabase().from('communication_templates').select('*').order('category').order('channel');
  if (error) throw error;
  return data;
}

export async function loadCommunicationEvents(messageId: string) {
  const { data, error } = await requireSupabase().from('communication_delivery_events').select('*')
    .eq('message_id', messageId).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data;
}

const communicationErrors: Record<string, string> = {
  communication_admin_required: 'Sign in with an active administrator account.',
  communication_client_unavailable: 'This client is unavailable for communication.',
  communication_contact_unavailable: 'Add a verified recipient email or WhatsApp number before sending.',
  communication_template_unavailable: 'Select an active template for this channel.',
  communication_missing_variable: 'Complete all template fields before queuing the message.',
  communication_not_retryable: 'Only failed, dead-lettered or preference-blocked messages can be retried.',
  communication_not_cancellable: 'Only scheduled or queued messages can be cancelled.',
  communication_opted_out: 'The client has opted out of this channel or payment reminders.',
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
  const variables = Object.fromEntries(Object.entries(input.variables).filter(([, value]) => value.trim()).map(([key, value]) => [key, value.trim()]));
  const result = await requireSupabase().rpc('enqueue_client_communication', {
    p_request_id: crypto.randomUUID(),
    p_student_id: input.studentId,
    p_channel: input.channel,
    p_template_key: input.templateKey,
    p_variables: variables as Json,
    p_scheduled_at: input.scheduledAt || new Date().toISOString(),
    p_related_type: 'manual',
  });
  if (result.error) throw await communicationError(result.error, 'The message could not be queued. Check the template fields and try again.');
  return result.data;
}

export async function saveCommunicationTemplate(template: CommunicationTemplate, input: {
  name: string;
  subject: string;
  body: string;
  providerTemplateName: string;
  active: boolean;
}) {
  const { data, error } = await requireSupabase().from('communication_templates').update({
    name: input.name.trim(),
    subject: template.channel === 'email' ? input.subject.trim() : null,
    body: input.body.trim(),
    provider_template_name: template.channel === 'whatsapp' ? input.providerTemplateName.trim() : null,
    active: input.active,
    version: template.version + 1,
    updated_at: new Date().toISOString(),
  }).eq('id', template.id).select().single();
  if (error) throw new Error('The template could not be saved. Check the required fields and try again.');
  return data;
}

export async function saveCommunicationPreferences(client: CommunicationClient) {
  if (!client.student_id) throw new Error('The client record is unavailable.');
  const { error } = await requireSupabase().rpc('set_communication_preferences', {
    p_student_id: client.student_id,
    p_email_enabled: Boolean(client.email_enabled),
    p_whatsapp_enabled: Boolean(client.whatsapp_enabled),
    p_payment_reminders_enabled: Boolean(client.payment_reminders_enabled),
  });
  if (error) throw await communicationError(error, 'Communication preferences could not be saved.');
}

export async function retryCommunicationMessage(messageId: string) {
  const { error } = await requireSupabase().rpc('retry_communication_message', { p_message_id: messageId });
  if (error) throw await communicationError(error, 'The message could not be retried.');
}

export async function cancelCommunicationMessage(messageId: string) {
  const { error } = await requireSupabase().rpc('cancel_scheduled_communication', { p_message_id: messageId });
  if (error) throw await communicationError(error, 'The scheduled message could not be cancelled.');
}

export function formatCommunicationDate(value: string | null) {
  return value ? new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Not recorded';
}
