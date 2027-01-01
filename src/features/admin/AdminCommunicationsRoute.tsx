import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Ban, Check, Mail, MessageSquareText, RefreshCcw, Save, Send, Settings2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { financePrimary, financeSecondary } from './FinanceActionDialog';
import { financePanel } from './FinanceOverview';
import {
  cancelCommunicationMessage,
  enqueueClientCommunication,
  formatCommunicationDate,
  loadCommunicationClients,
  loadCommunicationEvents,
  loadCommunicationMessages,
  loadCommunicationTemplates,
  retryCommunicationMessage,
  saveCommunicationPreferences,
  saveCommunicationTemplate,
  type CommunicationChannel,
  type CommunicationClient,
  type CommunicationMessage,
  type CommunicationTemplate,
} from './adminCommunicationsRepository';

function variableNames(template: CommunicationTemplate | undefined) {
  return Array.isArray(template?.variable_names)
    ? (template.variable_names as unknown[]).filter((value): value is string => typeof value === 'string')
    : [];
}

function statusActions(message: CommunicationMessage) {
  return {
    retry: ['failed', 'dead_lettered', 'blocked'].includes(message.status),
    cancel: ['scheduled', 'queued'].includes(message.status),
  };
}

export function AdminCommunicationsRoute() {
  const [params] = useSearchParams();
  const messageId = params.get('message') ?? '';
  const [revision, setRevision] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedMessage, setSelectedMessage] = useState<CommunicationMessage | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<CommunicationTemplate | null>(null);

  const clients = useAsyncResource(() => loadCommunicationClients(), [revision]);
  const templates = useAsyncResource(loadCommunicationTemplates, [revision]);
  const messages = useAsyncResource(() => loadCommunicationMessages(clientFilter, statusFilter, messageId), [clientFilter, statusFilter, messageId, revision]);
  const events = useAsyncResource(() => selectedMessage ? loadCommunicationEvents(selectedMessage.id) : Promise.resolve([]), [selectedMessage?.id, revision]);
  const clientRows = (clients.data ?? []).filter((client): client is CommunicationClient & { student_id: string; student_name: string } => Boolean(client.student_id && client.student_name));
  const templateRows = templates.data ?? [];

  async function retry(id: string) {
    setActionError('');
    try {
      await retryCommunicationMessage(id);
      setFeedback('Message queued for retry.');
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The message could not be retried.');
    }
  }

  async function cancel(id: string) {
    setActionError('');
    try {
      await cancelCommunicationMessage(id);
      setFeedback('Scheduled message cancelled.');
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The message could not be cancelled.');
    }
  }

  return (
    <DashboardShell title="Communications" subtitle="Send branded client messages, manage preferences and review a single delivery history across email and WhatsApp." section="admin">
      {feedback ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800">{feedback}</p> : null}
      {actionError ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">{actionError}</p> : null}

      {messageId ? <Link className={financeSecondary} to="/dashboard/admin/communications">Show all communications</Link> : null}
      {!messageId ? <>
      <section className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <ManualCommunicationPanel
          clients={clientRows}
          templates={templateRows}
          onQueued={(scheduled) => {
            setFeedback(scheduled ? 'Message scheduled successfully.' : 'Message queued for delivery.');
            setRevision((value) => value + 1);
          }}
        />
        <CommunicationPreferencesPanel clients={clientRows} onChanged={() => setRevision((value) => value + 1)} />
      </section>

      <section className={`${financePanel} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Reusable templates</h2>
            <p className="mt-1 text-sm text-academy-muted">Versioned snapshots keep queued and historical messages consistent.</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
            <Settings2 size={15} aria-hidden="true" /> Provider names are server-side configuration
          </span>
        </div>
        {templates.loading ? <div className="mt-4"><LoadingState title="Loading templates" /></div> : null}
        {templates.error ? <div className="mt-4"><ErrorState title="Templates unavailable" description={templates.error} onRetry={() => void templates.reload()} /></div> : null}
        {!templates.loading && !templates.error ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {templateRows.map((template) => (
              <article className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-950/35" key={template.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-academy-aegean">{template.category.replaceAll('_', ' ')}</p>
                    <h3 className="mt-1 font-semibold text-academy-navy dark:text-white">{template.name}</h3>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-[0.65rem] font-bold ${template.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>{template.active ? 'Active' : 'Paused'}</span>
                </div>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-academy-muted">{template.body}</p>
                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-academy-muted">
                  <span className="capitalize">{template.channel} · v{template.version}</span>
                  <button type="button" className="min-h-9 font-semibold text-academy-aegean hover:underline dark:text-academy-gold" onClick={() => setEditingTemplate(template)}>Edit template</button>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>

      </> : null}
      <section className={`${financePanel} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Communication history</h2>
            <p className="mt-1 text-sm text-academy-muted">Delivery, webhook events, failures and retries are retained per client.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter communication client" className={inputClassName} value={clientFilter} onChange={(event) => setClientFilter(event.target.value)}>
              <option value="">All clients</option>
              {clientRows.map((client) => <option key={client.student_id} value={client.student_id}>{client.student_name}</option>)}
            </select>
            <select aria-label="Filter communication status" className={inputClassName} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All statuses</option>
              {['scheduled', 'queued', 'processing', 'sent', 'delivered', 'read', 'failed', 'dead_lettered', 'blocked', 'cancelled'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
            </select>
          </div>
        </div>

        {messages.loading ? <div className="mt-4"><LoadingState title="Loading communication history" /></div> : null}
        {messages.error ? <div className="mt-4"><ErrorState title="History unavailable" description={messages.error} onRetry={() => void messages.reload()} /></div> : null}
        {!messages.loading && !messages.error ? (
          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                <tr>{['Client', 'Channel', 'Template', 'Scheduled / sent', 'Status', 'Attempts', 'Actions'].map((label) => <th className="whitespace-nowrap px-3 py-2.5" key={label} scope="col">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {(messages.data ?? []).map((message) => {
                  const actions = statusActions(message);
                  return (
                    <tr className="align-top" key={message.id}>
                      <td className="px-3 py-2.5"><button className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold" type="button" onClick={() => setSelectedMessage(message)}>{message.recipient_name}</button><div className="text-xs text-academy-muted">{message.channel === 'email' ? message.recipient_email : message.recipient_phone}</div></td>
                      <td className="whitespace-nowrap px-3 py-2.5 capitalize">{message.channel}</td>
                      <td className="px-3 py-2.5">{message.template_key}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{formatCommunicationDate(message.sent_at || message.scheduled_at)}</td>
                      <td className="px-3 py-2.5"><StatusBadge value={message.status} />{message.last_error ? <p className="mt-1 max-w-48 text-xs text-red-700">{message.last_error}</p> : null}</td>
                      <td className="px-3 py-2.5 tabular-nums">{message.attempt_count}/{message.max_attempts}</td>
                      <td className="px-3 py-1"><div className="flex gap-1">
                        {actions.retry ? <button type="button" className="inline-flex min-h-9 items-center gap-1 px-2 text-xs font-semibold text-academy-aegean hover:underline" onClick={() => void retry(message.id)}><RefreshCcw size={13} />Retry</button> : null}
                        {actions.cancel ? <button type="button" className="inline-flex min-h-9 items-center gap-1 px-2 text-xs font-semibold text-red-700 hover:underline" onClick={() => void cancel(message.id)}><Ban size={13} />Cancel</button> : null}
                      </div></td>
                    </tr>
                  );
                })}
                {!messages.data?.length ? <tr><td className="px-3 py-6 text-center text-academy-muted" colSpan={7}>No communication matches these filters.</td></tr> : null}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      {selectedMessage ? (
        <section className={`${financePanel} border-academy-aegean/35 p-4 sm:p-5`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="font-display text-xl font-semibold">{selectedMessage.recipient_name} · {selectedMessage.template_key}</h2><p className="mt-1 whitespace-pre-line text-sm text-academy-muted">{selectedMessage.body_snapshot}</p></div>
            <button type="button" className={financeSecondary} onClick={() => setSelectedMessage(null)}>Close details</button>
          </div>
          <h3 className="mt-4 text-sm font-semibold">Delivery events</h3>
          <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200 text-sm dark:divide-white/10 dark:border-white/10">
            {(events.data ?? []).map((event) => <li className="flex flex-wrap justify-between gap-2 px-3 py-2" key={event.id}><span>{event.event_type} · {event.status}</span><span className="text-academy-muted">{formatCommunicationDate(event.occurred_at)}</span></li>)}
            {!events.data?.length ? <li className="px-3 py-3 text-academy-muted">No provider events recorded yet.</li> : null}
          </ul>
        </section>
      ) : null}

      {editingTemplate ? <TemplateEditor template={editingTemplate} onClose={() => setEditingTemplate(null)} onSaved={() => { setEditingTemplate(null); setFeedback('Template saved as a new version.'); setRevision((value) => value + 1); }} /> : null}
    </DashboardShell>
  );
}

function ManualCommunicationPanel({ clients, templates, onQueued }: {
  clients: Array<CommunicationClient & { student_id: string; student_name: string }>;
  templates: CommunicationTemplate[];
  onQueued: (scheduled: boolean) => void;
}) {
  const [clientId, setClientId] = useState('');
  const [channel, setChannel] = useState<CommunicationChannel>('email');
  const [templateKey, setTemplateKey] = useState('general.email');
  const [scheduledAt, setScheduledAt] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activeTemplates = templates.filter((template) => template.active && template.channel === channel);
  const selectedTemplate = activeTemplates.find((template) => template.key === templateKey);
  const fields = variableNames(selectedTemplate).filter((name) => !['recipient_name', 'client_name'].includes(name));

  useEffect(() => {
    if (!activeTemplates.some((template) => template.key === templateKey)) setTemplateKey(`general.${channel}`);
  }, [activeTemplates, channel, templateKey]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clientId || !selectedTemplate || busy) return;
    setBusy(true);
    setError('');
    try {
      await enqueueClientCommunication({
        studentId: clientId,
        channel,
        templateKey: selectedTemplate.key,
        variables: values,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      });
      onQueued(Boolean(scheduledAt));
      setValues({});
      setScheduledAt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The message could not be queued.');
    } finally { setBusy(false); }
  }

  return (
    <section className={`${financePanel} p-4 sm:p-5`}>
      <div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-academy-navy text-white"><Send size={18} /></span><div><h2 className="font-display text-xl font-semibold">Compose message</h2><p className="mt-1 text-sm text-academy-muted">Queue now or schedule a future delivery. Recipient preferences are checked again by the worker.</p></div></div>
      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
      <form className="mt-4 grid gap-3" onSubmit={submit}>
        <FormField label="Client"><select required className={inputClassName} value={clientId} onChange={(event) => setClientId(event.target.value)}><option value="">Select a client</option>{clients.map((client) => <option key={client.student_id} value={client.student_id}>{client.student_name} · {client.recipient_name}</option>)}</select></FormField>
        <div className="grid gap-3 sm:grid-cols-2"><FormField label="Channel"><select className={inputClassName} value={channel} onChange={(event) => setChannel(event.target.value as CommunicationChannel)}><option value="email">Email</option><option value="whatsapp">WhatsApp</option></select></FormField><FormField label="Template"><select required className={inputClassName} value={selectedTemplate?.key || ''} onChange={(event) => { setTemplateKey(event.target.value); setValues({}); }}>{activeTemplates.map((template) => <option key={template.id} value={template.key}>{template.name}</option>)}</select></FormField></div>
        {fields.map((field) => <FormField label={field.replaceAll('_', ' ')} key={field}>{field === 'message' ? <textarea required className={`${inputClassName} min-h-28 resize-y`} maxLength={4000} value={values[field] || ''} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))} /> : <TextInput required maxLength={300} value={values[field] || ''} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))} />}</FormField>)}
        <FormField label="Schedule (optional)"><TextInput type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} /></FormField>
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-academy-muted">Development sends require a configured test recipient.</p><button type="submit" className={financePrimary} disabled={busy || !clientId || !selectedTemplate}><Send size={15} />{busy ? 'Queuing…' : scheduledAt ? 'Schedule message' : 'Send message'}</button></div>
      </form>
    </section>
  );
}

function CommunicationPreferencesPanel({ clients, onChanged }: { clients: Array<CommunicationClient & { student_id: string; student_name: string }>; onChanged: () => void }) {
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const filtered = useMemo(() => clients.filter((client) => client.student_name.toLowerCase().includes(query.toLowerCase())).slice(0, 30), [clients, query]);
  async function update(client: CommunicationClient, field: 'email_enabled' | 'whatsapp_enabled' | 'payment_reminders_enabled', value: boolean) {
    setBusyId(client.student_id || ''); setError('');
    try { await saveCommunicationPreferences({ ...client, [field]: value }); onChanged(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Preferences could not be saved.'); }
    finally { setBusyId(''); }
  }
  return (
    <section className={`${financePanel} p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Client preferences</h2><p className="mt-1 text-sm text-academy-muted">Opt-outs are enforced when a message is queued and again when it is dispatched.</p></div><span className="rounded-full bg-brand-gold/15 p-2 text-brand-navy"><MessageSquareText size={18} /></span></div>
      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4"><TextInput aria-label="Search communication clients" placeholder="Search clients" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <div className="mt-3 max-h-[31rem] divide-y divide-slate-200 overflow-auto rounded-lg border border-slate-200 dark:divide-white/10 dark:border-white/10">
        {filtered.map((client) => <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3" key={client.student_id}><div className="min-w-36"><p className="font-semibold">{client.student_name}</p><p className="text-xs text-academy-muted">{client.recipient_name || 'Primary profile'}</p></div><div className="flex flex-wrap items-center gap-2">{[
          ['email_enabled', 'Email', Mail],
          ['whatsapp_enabled', 'WhatsApp', MessageSquareText],
          ['payment_reminders_enabled', 'Reminders', RefreshCcw],
        ].map(([field, label, Icon]) => {
          const enabled = Boolean(client[field as keyof CommunicationClient]);
          return <button aria-pressed={enabled} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${enabled ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-white text-slate-600'}`} disabled={busyId === client.student_id} key={field as string} onClick={() => void update(client, field as 'email_enabled' | 'whatsapp_enabled' | 'payment_reminders_enabled', !enabled)} type="button">{enabled ? <Check size={13} /> : <Icon size={13} />}{label as string}</button>;
        })}</div></div>)}
        {!filtered.length ? <p className="px-3 py-6 text-center text-sm text-academy-muted">No matching active clients.</p> : null}
      </div>
    </section>
  );
}

function TemplateEditor({ template, onClose, onSaved }: { template: CommunicationTemplate; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(template.name);
  const [subject, setSubject] = useState(template.subject || '');
  const [body, setBody] = useState(template.body);
  const [providerName, setProviderName] = useState(template.provider_template_name || '');
  const [active, setActive] = useState(template.active);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try { await saveCommunicationTemplate(template, { name, subject, body, providerTemplateName: providerName, active }); onSaved(); }
    catch (err) { setError(err instanceof Error ? err.message : 'The template could not be saved.'); }
    finally { setBusy(false); }
  }
  return <section className={`${financePanel} p-4 sm:p-5`}><form onSubmit={save}><div className="flex items-center justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Edit {template.key}</h2><p className="mt-1 text-xs text-academy-muted">Variables: {variableNames(template).map((name) => `{{${name}}}`).join(', ')}</p></div><button type="button" className={financeSecondary} onClick={onClose}>Close</button></div>{error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}<div className="mt-4 grid gap-3"><FormField label="Template name"><TextInput required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></FormField>{template.channel === 'email' ? <FormField label="Subject"><TextInput required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} /></FormField> : <FormField label="Approved WhatsApp template name"><TextInput required maxLength={100} value={providerName} onChange={(event) => setProviderName(event.target.value)} /></FormField>}<FormField label="Message body"><textarea required className={`${inputClassName} min-h-40 resize-y`} maxLength={12000} value={body} onChange={(event) => setBody(event.target.value)} /></FormField><label className="flex items-center gap-2 text-sm font-medium"><input checked={active} onChange={(event) => setActive(event.target.checked)} type="checkbox" /> Active template</label></div><div className="mt-4 flex justify-end"><button type="submit" className={financePrimary} disabled={busy}><Save size={15} />{busy ? 'Saving…' : 'Save new version'}</button></div></form></section>;
}
