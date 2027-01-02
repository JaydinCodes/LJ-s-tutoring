import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Ban,
  Bell,
  Check,
  Clock,
  History,
  Mail,
  MessageSquareText,
  RefreshCcw,
  Save,
  Send,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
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
  channelStrategyLabels,
  communicationStatuses,
  communicationTriggerLabels,
  describeRetryEligibility,
  enqueueClientCommunication,
  formatCommunicationDate,
  formatFailureCategory,
  formatTriggerEvent,
  loadCommunicationAutomationRules,
  loadCommunicationClients,
  loadCommunicationEvents,
  loadCommunicationMessages,
  loadCommunicationSummary,
  loadCommunicationTemplates,
  loadCommunicationTemplateVersions,
  loadNotificationOutboxEvents,
  retryCommunicationMessage,
  retryNotificationOutboxEvent,
  saveCommunicationPreferences,
  saveCommunicationTemplate,
  updateCommunicationAutomationRule,
  type CommunicationAutomationRule,
  type CommunicationChannel,
  type CommunicationChannelStrategy,
  type CommunicationClient,
  type CommunicationMessage,
  type CommunicationTemplate,
} from './adminCommunicationsRepository';

type HistoryTab = 'all' | 'queued' | 'attention' | 'in-app';

function variableNames(template: CommunicationTemplate | undefined) {
  return Array.isArray(template?.variable_names)
    ? (template.variable_names as unknown[]).filter((value): value is string => typeof value === 'string')
    : [];
}

function statusActions(message: CommunicationMessage) {
  return {
    retry: ['failed', 'dead_lettered', 'blocked', 'unknown'].includes(message.status),
    cancel: ['scheduled', 'queued'].includes(message.status),
  };
}

export function AdminCommunicationsRoute() {
  const [params, setParams] = useSearchParams();
  const messageId = params.get('message') ?? '';
  const outboxId = params.get('outbox') ?? '';
  const initialTab = params.get('tab') === 'in-app' ? 'in-app' : 'all';

  const [revision, setRevision] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [historyTab, setHistoryTab] = useState<HistoryTab>(initialTab);
  const [clientFilter, setClientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [triggerFilter, setTriggerFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [historyLimit, setHistoryLimit] = useState(50);
  const [selectedMessage, setSelectedMessage] = useState<CommunicationMessage | null>(null);
  const [confirmingUnknownId, setConfirmingUnknownId] = useState<string | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<CommunicationTemplate | null>(null);
  const [historyTemplate, setHistoryTemplate] = useState<CommunicationTemplate | null>(null);
  const [templateChannelFilter, setTemplateChannelFilter] = useState<'email' | 'all'>('email');
  const [outboxStatusFilter, setOutboxStatusFilter] = useState(outboxId ? '' : 'dead_lettered');

  useEffect(() => {
    if (params.get('tab') === 'in-app') {
      setHistoryTab('in-app');
    }
  }, [params]);

  const clients = useAsyncResource(() => loadCommunicationClients(), [revision]);
  const summary = useAsyncResource(loadCommunicationSummary, [revision]);
  const templates = useAsyncResource(loadCommunicationTemplates, [revision]);
  const automationRules = useAsyncResource(loadCommunicationAutomationRules, [revision]);
  const messages = useAsyncResource(
    () => loadCommunicationMessages({
      studentId: clientFilter,
      status: statusFilter,
      triggerEvent: triggerFilter,
      channel: channelFilter,
      messageId,
      view: historyTab === 'queued' || historyTab === 'attention' ? historyTab : 'all',
      limit: historyLimit,
    }),
    [clientFilter, statusFilter, triggerFilter, channelFilter, messageId, historyTab, historyLimit, revision],
  );
  const outboxEvents = useAsyncResource(
    () => historyTab === 'in-app' ? loadNotificationOutboxEvents(outboxStatusFilter, outboxId) : Promise.resolve([]),
    [historyTab, outboxStatusFilter, outboxId, revision],
  );
  const events = useAsyncResource(
    () => selectedMessage ? loadCommunicationEvents(selectedMessage.id) : Promise.resolve([]),
    [selectedMessage?.id, revision],
  );
  const templateVersions = useAsyncResource(
    () => historyTemplate ? loadCommunicationTemplateVersions(historyTemplate.id) : Promise.resolve([]),
    [historyTemplate?.id, revision],
  );

  // Automatically open message details when deep-linked from the Action Centre.
  useEffect(() => {
    if (!messageId || !messages.data?.length) return;
    const focused = messages.data.find((row) => row.id === messageId);
    if (focused) setSelectedMessage(focused);
  }, [messageId, messages.data]);

  const clientRows = (clients.data ?? []).filter(
    (client): client is CommunicationClient & { student_id: string; student_name: string } =>
      Boolean(client.student_id && client.student_name),
  );
  const templateRows = useMemo(() => templates.data ?? [], [templates.data]);
  const visibleTemplates = useMemo(
    () => templateChannelFilter === 'all'
      ? templateRows
      : templateRows.filter((template) => template.channel === 'email'),
    [templateChannelFilter, templateRows],
  );
  const ruleRows = automationRules.data ?? [];

  async function retry(message: CommunicationMessage, confirmed = false) {
    setActionError('');
    setFeedback('');
    if (message.status === 'unknown' && !confirmed) {
      setConfirmingUnknownId(message.id);
      return;
    }
    try {
      await retryCommunicationMessage(message.id, message.status === 'unknown' && confirmed);
      setConfirmingUnknownId(null);
      setFeedback('Message queued for retry.');
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The message could not be retried.');
    }
  }

  async function cancel(id: string) {
    setActionError('');
    setFeedback('');
    try {
      await cancelCommunicationMessage(id);
      setFeedback('Scheduled message cancelled.');
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The message could not be cancelled.');
    }
  }

  async function retryOutbox(id: string) {
    setActionError('');
    setFeedback('');
    try {
      await retryNotificationOutboxEvent(id);
      setFeedback('In-app notification queued for retry.');
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The in-app notification could not be retried.');
    }
  }

  function selectHistoryTab(next: HistoryTab) {
    setHistoryTab(next);
    setStatusFilter('');
    if (next !== 'in-app' && (params.get('tab') || params.get('outbox'))) {
      const nextParams = new URLSearchParams(params);
      nextParams.delete('tab');
      nextParams.delete('outbox');
      setParams(nextParams, { replace: true });
    }
  }

  return (
    <DashboardShell
      title="Communications"
      subtitle="Manage automated email workflows (Resend), templates, recipient preferences, and delivery reliability across email and in-app notifications."
      section="admin"
    >
      {feedback ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800">{feedback}</p> : null}
      {actionError ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">{actionError}</p> : null}

      {messageId || outboxId ? (
        <div className="flex flex-wrap items-center gap-3">
          <Link className={financeSecondary} to="/dashboard/admin/communications">Show all communications</Link>
          <Link className={financeSecondary} to="/dashboard/admin">Back to Action centre</Link>
        </div>
      ) : null}

      {!messageId && !outboxId ? (
        <section aria-label="Communications operational status" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            icon={Clock}
            label="Scheduled & queued"
            value={summary.loading ? '—' : String(summary.data?.queuedOrScheduled ?? 0)}
            helper="Waiting for SAST schedule or next worker run"
            onClick={() => selectHistoryTab('queued')}
          />
          <SummaryCard
            icon={Send}
            label="Provider accepted"
            value={summary.loading ? '—' : String(summary.data?.acceptedPendingDelivery ?? 0)}
            helper="Accepted by provider; awaiting delivery receipt"
            onClick={() => {
              setHistoryTab('all');
              setStatusFilter('sent');
            }}
          />
          <SummaryCard
            icon={Check}
            label="Confirmed delivered"
            value={summary.loading ? '—' : String(summary.data?.deliveredOrRead ?? 0)}
            helper="Delivery or read webhook reconciled"
            onClick={() => {
              setHistoryTab('all');
              setStatusFilter('delivered');
            }}
          />
          <SummaryCard
            icon={AlertTriangle}
            label="Needs attention"
            value={summary.loading ? '—' : String(summary.data?.needsAttention ?? 0)}
            helper={
              summary.data?.inAppFailures
                ? `Includes ${summary.data.inAppFailures} dead-lettered in-app ${summary.data.inAppFailures === 1 ? 'notification' : 'notifications'}`
                : 'Failed, unknown outcome, exhausted, or blocked'
            }
            tone={(summary.data?.needsAttention ?? 0) > 0 ? 'danger' : 'neutral'}
            onClick={() => selectHistoryTab('attention')}
          />
        </section>
      ) : null}

      <section className={`${financePanel} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Communication history</h2>
            <p className="mt-1 text-sm text-academy-muted">
              Distinguishes queued, provider accepted, confirmed delivered, failed, cancelled, and unknown outcomes in South African time (SAST).
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Communication history views">
            {([
              ['all', 'All messages'],
              ['queued', 'Scheduled & queued'],
              ['attention', 'Needs attention'],
              ['in-app', 'In-app outbox'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={historyTab === key}
                onClick={() => selectHistoryTab(key)}
                className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  historyTab === key
                    ? 'bg-academy-navy text-white dark:bg-academy-gold dark:text-academy-navy'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {historyTab !== 'in-app' ? (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              <select aria-label="Filter communication client" className={inputClassName} value={clientFilter} onChange={(event) => setClientFilter(event.target.value)}>
                <option value="">All clients</option>
                {clientRows.map((client) => <option key={client.student_id} value={client.student_id}>{client.student_name}</option>)}
              </select>
              <select aria-label="Filter communication status" className={inputClassName} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                {communicationStatuses.map((status) => (
                  <option key={status} value={status}>{status === 'sent' ? 'provider accepted (sent)' : status.replaceAll('_', ' ')}</option>
                ))}
              </select>
              <select aria-label="Filter communication trigger" className={inputClassName} value={triggerFilter} onChange={(event) => setTriggerFilter(event.target.value)}>
                <option value="">All triggers</option>
                {Object.entries(communicationTriggerLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              <select aria-label="Filter communication channel" className={inputClassName} value={channelFilter} onChange={(event) => setChannelFilter(event.target.value)}>
                <option value="">All channels</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
              </select>
            </div>

            {messages.loading ? <div className="mt-4"><LoadingState title="Loading communication history" /></div> : null}
            {messages.error ? <div className="mt-4"><ErrorState title="History unavailable" description={messages.error} onRetry={() => void messages.reload()} /></div> : null}
            {!messages.loading && !messages.error ? (
              <>
                <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                      <tr>
                        {['Recipient', 'Trigger & template', 'Scheduled / processed', 'Delivery status', 'Retry eligibility', 'Actions'].map((label) => (
                          <th className="whitespace-nowrap px-3 py-2.5" key={label} scope="col">{label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {(messages.data ?? []).map((message) => {
                        const actions = statusActions(message);
                        const eligibility = describeRetryEligibility(message);
                        const failureLabel = formatFailureCategory(message.failure_category);
                        return (
                          <tr className="align-top" key={message.id}>
                            <td className="px-3 py-2.5">
                              <button className="text-left font-semibold text-academy-aegean hover:underline dark:text-academy-gold" type="button" onClick={() => setSelectedMessage(message)}>
                                {message.recipient_name}
                              </button>
                              <div className="text-xs text-academy-muted">
                                <span className="capitalize">{message.channel}</span>
                                {message.recipient_role ? ` · ${message.recipient_role}` : ''}
                                {' · '}
                                {message.channel === 'email' ? message.recipient_email : message.recipient_phone}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-medium text-academy-navy dark:text-white">{formatTriggerEvent(message.trigger_event)}</p>
                              <p className="text-xs text-academy-muted">{message.template_key} · v{message.template_version}</p>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                              <div>{formatCommunicationDate(message.delivered_at || message.sent_at || message.last_attempted_at || message.scheduled_at)}</div>
                              {message.delivered_at ? <div className="text-emerald-700 dark:text-emerald-300">Delivered confirmed</div>
                                : message.sent_at ? <div className="text-sky-700 dark:text-sky-300">Accepted (unconfirmed delivery)</div>
                                  : message.cancelled_at ? <div className="text-academy-muted">Cancelled: {(message.cancellation_reason || 'cancelled').replaceAll('_', ' ')}</div>
                                    : null}
                            </td>
                            <td className="px-3 py-2.5">
                              <StatusBadge value={message.status} />
                              {failureLabel ? <p className="mt-1 max-w-52 text-xs font-medium text-red-700 dark:text-red-300">{failureLabel}</p> : null}
                              {message.last_error && !failureLabel ? <p className="mt-1 max-w-52 text-xs text-red-700 dark:text-red-300">{message.last_error}</p> : null}
                            </td>
                            <td className="px-3 py-2.5 text-xs">
                              <p className="font-medium text-academy-navy dark:text-white">{eligibility.label}</p>
                              <p className="tabular-nums text-academy-muted">Attempts: {message.attempt_count}/{message.max_attempts}</p>
                            </td>
                            <td className="px-3 py-1.5">
                              <div className="flex flex-wrap gap-1.5">
                                {actions.retry && confirmingUnknownId !== message.id ? (
                                  <button type="button" className="inline-flex min-h-9 items-center gap-1 px-2 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold" onClick={() => void retry(message, false)}>
                                    <RefreshCcw size={13} aria-hidden="true" />
                                    {message.status === 'unknown' ? 'Confirm & retry' : 'Retry'}
                                  </button>
                                ) : null}
                                {confirmingUnknownId === message.id ? (
                                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950">
                                    <p className="font-semibold">Outcome unknown — provider may have sent this.</p>
                                    <div className="mt-1.5 flex gap-2">
                                      <button type="button" className="font-bold text-red-800 underline" onClick={() => void retry(message, true)}>Confirm manual retry</button>
                                      <button type="button" className="text-slate-700 underline" onClick={() => setConfirmingUnknownId(null)}>Keep paused</button>
                                    </div>
                                  </div>
                                ) : null}
                                {actions.cancel ? (
                                  <button type="button" className="inline-flex min-h-9 items-center gap-1 px-2 text-xs font-semibold text-red-700 hover:underline dark:text-red-300" onClick={() => void cancel(message.id)}>
                                    <Ban size={13} aria-hidden="true" />Cancel
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {!messages.data?.length ? (
                        <tr><td className="px-3 py-6 text-center text-academy-muted" colSpan={6}>No communication matches these filters.</td></tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
                {(messages.data?.length ?? 0) >= historyLimit && historyLimit < 200 ? (
                  <div className="mt-3 flex justify-center">
                    <button type="button" className={financeSecondary} onClick={() => setHistoryLimit((current) => Math.min(200, current + 50))}>
                      Load more history
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
          </>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-academy-muted">Transactional in-app learner notifications queued in <code>notification_outbox_events</code>.</p>
              <select aria-label="Filter in-app outbox status" className={inputClassName} value={outboxStatusFilter} onChange={(event) => setOutboxStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                {['pending', 'processing', 'dispatched', 'dead_lettered', 'cancelled'].map((status) => (
                  <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                ))}
              </select>
            </div>
            {outboxEvents.loading ? <LoadingState title="Loading in-app notification outbox" /> : null}
            {outboxEvents.error ? <ErrorState title="In-app outbox unavailable" description={outboxEvents.error} onRetry={() => void outboxEvents.reload()} /> : null}
            {!outboxEvents.loading && !outboxEvents.error ? (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                    <tr>{['Event', 'Status', 'Attempts', 'Updated', 'Actions'].map((label) => <th className="whitespace-nowrap px-3 py-2.5" key={label} scope="col">{label}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {(outboxEvents.data ?? []).map((eventRow) => {
                      const payload = (eventRow.payload_json && typeof eventRow.payload_json === 'object' && !Array.isArray(eventRow.payload_json))
                        ? eventRow.payload_json as Record<string, unknown>
                        : {};
                      return (
                        <tr key={eventRow.id} className="align-top">
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-academy-navy dark:text-white">{String(payload.title || eventRow.event_key)}</p>
                            <p className="text-xs text-academy-muted">{String(payload.type || eventRow.related_type || 'notification')} · {eventRow.event_key}</p>
                            {eventRow.last_error ? <p className="mt-1 text-xs text-red-700 dark:text-red-300">{eventRow.last_error}</p> : null}
                            {eventRow.cancellation_reason ? <p className="mt-1 text-xs text-academy-muted">Cancelled: {eventRow.cancellation_reason.replaceAll('_', ' ')}</p> : null}
                          </td>
                          <td className="px-3 py-2.5"><StatusBadge value={eventRow.status} /></td>
                          <td className="px-3 py-2.5 tabular-nums">{eventRow.attempt_count}/12</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-xs">{formatCommunicationDate(eventRow.dispatched_at || eventRow.updated_at)}</td>
                          <td className="px-3 py-1.5">
                            {eventRow.status === 'dead_lettered' ? (
                              <button type="button" className="inline-flex min-h-9 items-center gap-1 px-2 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold" onClick={() => void retryOutbox(eventRow.id)}>
                                <RefreshCcw size={13} aria-hidden="true" />Retry
                              </button>
                            ) : <span className="text-xs text-academy-muted">—</span>}
                          </td>
                        </tr>
                      );
                    })}
                    {!outboxEvents.data?.length ? (
                      <tr><td className="px-3 py-6 text-center text-academy-muted" colSpan={5}>No in-app notification outbox events match this filter.</td></tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {selectedMessage ? (
        <section className={`${financePanel} border-academy-aegean/35 p-4 sm:p-5`} aria-label="Selected communication details">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-academy-aegean dark:text-academy-gold">
                {formatTriggerEvent(selectedMessage.trigger_event)} · {selectedMessage.message_class || 'transactional'}
              </p>
              <h2 className="mt-1 font-display text-xl font-semibold">
                {selectedMessage.recipient_name} · {selectedMessage.template_key} (v{selectedMessage.template_version})
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-academy-muted">
                <StatusBadge value={selectedMessage.status} />
                <span>Channel: {selectedMessage.channel}</span>
                <span>Role: {selectedMessage.recipient_role || 'guardian'}</span>
                {selectedMessage.failure_category ? <span className="font-semibold text-red-700 dark:text-red-300">Category: {formatFailureCategory(selectedMessage.failure_category)}</span> : null}
                {selectedMessage.cancellation_reason ? <span>Cancellation: {selectedMessage.cancellation_reason.replaceAll('_', ' ')}</span> : null}
              </div>
            </div>
            <button type="button" className={financeSecondary} onClick={() => setSelectedMessage(null)}>Close details</button>
          </div>
          {selectedMessage.subject_snapshot ? (
            <p className="mt-3 text-sm font-semibold text-academy-navy dark:text-white">Subject: {selectedMessage.subject_snapshot}</p>
          ) : null}
          <p className="mt-2 whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-sm text-academy-muted dark:border-white/10 dark:bg-slate-950/40">
            {selectedMessage.body_snapshot}
          </p>
          <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <DetailStat label="Scheduled" value={formatCommunicationDate(selectedMessage.scheduled_at)} />
            <DetailStat label="Last attempted" value={formatCommunicationDate(selectedMessage.last_attempted_at)} />
            <DetailStat label="Provider accepted" value={formatCommunicationDate(selectedMessage.sent_at)} />
            <DetailStat label="Confirmed delivered" value={formatCommunicationDate(selectedMessage.delivered_at)} />
          </dl>
          <h3 className="mt-4 text-sm font-semibold">Delivery events</h3>
          <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200 text-sm dark:divide-white/10 dark:border-white/10">
            {(events.data ?? []).map((event) => (
              <li className="flex flex-wrap justify-between gap-2 px-3 py-2" key={event.id}>
                <span>
                  <strong>{event.event_type === 'provider_accepted' ? 'Accepted by provider (awaiting delivery receipt)' : event.event_type.replaceAll('_', ' ')}</strong>
                  {event.status ? ` · ${event.status}` : ''}
                </span>
                <span className="text-xs text-academy-muted">{formatCommunicationDate(event.occurred_at)}</span>
              </li>
            ))}
            {!events.data?.length ? <li className="px-3 py-3 text-academy-muted">No provider events recorded yet.</li> : null}
          </ul>
        </section>
      ) : null}

      {!messageId && !outboxId ? (
        <>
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

          <AutomationRulesPanel
            rules={ruleRows}
            loading={automationRules.loading}
            error={automationRules.error}
            onReload={() => void automationRules.reload()}
            onUpdated={(message) => {
              setFeedback(message);
              setRevision((value) => value + 1);
            }}
          />

          <section className={`${financePanel} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Reusable templates</h2>
                <p className="mt-1 text-sm text-academy-muted">Versioned snapshots keep queued and historical messages consistent with an immutable audit trail. Active delivery runs via email (Resend).</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div role="tablist" aria-label="Template channel filter" className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-semibold dark:border-white/10 dark:bg-white/5">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={templateChannelFilter === 'email'}
                    onClick={() => setTemplateChannelFilter('email')}
                    className={`rounded-md px-2.5 py-1 ${templateChannelFilter === 'email' ? 'bg-white text-academy-navy shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    Email templates
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={templateChannelFilter === 'all'}
                    onClick={() => setTemplateChannelFilter('all')}
                    className={`rounded-md px-2.5 py-1 ${templateChannelFilter === 'all' ? 'bg-white text-academy-navy shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    All (incl. paused WhatsApp)
                  </button>
                </div>
                <span className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                  <Settings2 size={15} aria-hidden="true" /> Provider names are server-side configuration
                </span>
              </div>
            </div>
            {templates.loading ? <div className="mt-4"><LoadingState title="Loading templates" /></div> : null}
            {templates.error ? <div className="mt-4"><ErrorState title="Templates unavailable" description={templates.error} onRetry={() => void templates.reload()} /></div> : null}
            {!templates.loading && !templates.error ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {visibleTemplates.map((template) => (
                  <article className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-950/35" key={template.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-academy-aegean">{template.category.replaceAll('_', ' ')}</p>
                        <h3 className="mt-1 font-semibold text-academy-navy dark:text-white">{template.name}</h3>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1">
                        <span className={`rounded-full px-2 py-1 text-[0.65rem] font-bold ${template.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                          {template.active ? 'Active' : 'Paused'}
                        </span>
                        {template.channel === 'whatsapp' ? (
                          <span className={`rounded-full px-2 py-1 text-[0.65rem] font-bold ${
                            template.provider_template_status === 'approved'
                              ? 'bg-sky-100 text-sky-900'
                              : template.provider_template_status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-900'
                          }`}>
                            {template.provider_template_status === 'approved'
                              ? 'Meta approved'
                              : template.provider_template_status === 'rejected'
                                ? 'Meta rejected'
                                : 'Pending Meta approval'}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-academy-muted">{template.body}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-academy-muted">
                      <span className="capitalize">{template.channel} · v{template.version}</span>
                      <div className="flex gap-2">
                        <button type="button" className="min-h-9 font-semibold text-slate-700 hover:underline dark:text-slate-300" onClick={() => setHistoryTemplate(template)}>
                          Versions
                        </button>
                        <button type="button" className="min-h-9 font-semibold text-academy-aegean hover:underline dark:text-academy-gold" onClick={() => setEditingTemplate(template)}>
                          Edit template
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      {historyTemplate ? (
        <section className={`${financePanel} border-academy-aegean/35 p-4 sm:p-5`} aria-label="Template version history">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
                <History size={18} aria-hidden="true" />
                Version history · {historyTemplate.key}
              </h2>
              <p className="mt-1 text-sm text-academy-muted">Previous snapshots are retained when templates change.</p>
            </div>
            <button type="button" className={financeSecondary} onClick={() => setHistoryTemplate(null)}>Close history</button>
          </div>
          {templateVersions.loading ? <div className="mt-4"><LoadingState title="Loading template versions" /></div> : null}
          {templateVersions.error ? <div className="mt-4"><ErrorState title="Template history unavailable" description={templateVersions.error} onRetry={() => void templateVersions.reload()} /></div> : null}
          {!templateVersions.loading && !templateVersions.error ? (
            <ul className="mt-4 space-y-3">
              {(templateVersions.data ?? []).map((version) => (
                <li key={version.id} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-academy-navy dark:text-white">
                      v{version.version} · {version.name} ({version.active ? 'Active' : 'Paused'})
                    </span>
                    <span className="text-xs text-academy-muted">{formatCommunicationDate(version.created_at)}</span>
                  </div>
                  {version.change_summary ? <p className="mt-1 text-xs font-medium text-academy-aegean dark:text-academy-gold">{version.change_summary}</p> : null}
                  {version.subject ? <p className="mt-1 text-xs font-semibold">Subject: {version.subject}</p> : null}
                  <p className="mt-1 whitespace-pre-line text-xs text-academy-muted">{version.body}</p>
                </li>
              ))}
              {!templateVersions.data?.length ? <li className="text-sm text-academy-muted">No recorded versions yet.</li> : null}
            </ul>
          ) : null}
        </section>
      ) : null}

      {editingTemplate ? (
        <TemplateEditor
          template={editingTemplate}
          onClose={() => setEditingTemplate(null)}
          onSaved={() => {
            setEditingTemplate(null);
            setFeedback('Template saved as a new version.');
            setRevision((value) => value + 1);
          }}
        />
      ) : null}
    </DashboardShell>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  helper,
  tone = 'neutral',
  onClick,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  helper: string;
  tone?: 'neutral' | 'danger';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${financePanel} flex flex-col justify-between gap-2 p-4 text-left transition hover:border-academy-aegean/60`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-academy-muted">{label}</span>
        <Icon size={16} className={tone === 'danger' ? 'text-red-700 dark:text-red-300' : 'text-academy-aegean dark:text-academy-gold'} aria-hidden="true" />
      </div>
      <p className={`font-display text-2xl font-semibold tabular-nums ${tone === 'danger' ? 'text-red-700 dark:text-red-300' : 'text-academy-navy dark:text-white'}`}>{value}</p>
      <p className="text-xs text-academy-muted">{helper}</p>
    </button>
  );
}

function DetailStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 px-3 py-2 dark:border-white/10">
      <dt className="font-semibold text-academy-muted">{label}</dt>
      <dd className="mt-0.5 text-academy-navy dark:text-white">{value}</dd>
    </div>
  );
}

function AutomationRulesPanel({
  rules,
  loading,
  error,
  onReload,
  onUpdated,
}: {
  rules: CommunicationAutomationRule[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onUpdated: (message: string) => void;
}) {
  const [busyKey, setBusyKey] = useState('');
  const [ruleError, setRuleError] = useState('');

  async function toggleRule(rule: CommunicationAutomationRule) {
    setBusyKey(rule.rule_key);
    setRuleError('');
    try {
      await updateCommunicationAutomationRule(rule.rule_key, { enabled: !rule.enabled });
      onUpdated(`${rule.name} ${!rule.enabled ? 'enabled' : 'paused'}.`);
    } catch (err) {
      setRuleError(err instanceof Error ? err.message : 'The automation rule could not be updated.');
    } finally {
      setBusyKey('');
    }
  }

  async function changeStrategy(rule: CommunicationAutomationRule, strategy: CommunicationChannelStrategy) {
    setBusyKey(rule.rule_key);
    setRuleError('');
    try {
      await updateCommunicationAutomationRule(rule.rule_key, { channelStrategy: strategy });
      onUpdated(`Updated channel rule for ${rule.name}.`);
    } catch (err) {
      setRuleError(err instanceof Error ? err.message : 'The channel strategy could not be updated.');
    } finally {
      setBusyKey('');
    }
  }

  return (
    <section className={`${financePanel} p-4 sm:p-5`} aria-label="Automation and reminder rules">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Automation &amp; reminder rules</h2>
          <p className="mt-1 text-sm text-academy-muted">
            Controls SAST sending windows, frequency limits, single-channel deduplication, and human-approval boundaries.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
          <Bell size={14} aria-hidden="true" /> Africa/Johannesburg (SAST)
        </span>
      </div>
      {ruleError ? <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{ruleError}</p> : null}
      {loading ? <div className="mt-4"><LoadingState title="Loading automation rules" /></div> : null}
      {error ? <div className="mt-4"><ErrorState title="Automation rules unavailable" description={error} onRetry={onReload} /></div> : null}
      {!loading && !error ? (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
              <tr>{['Workflow rule', 'Schedule & limits (SAST)', 'Channel policy', 'Governance & state'].map((label) => <th className="whitespace-nowrap px-3 py-2.5" key={label} scope="col">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {rules.map((rule) => {
                const locked = rule.requires_human_approval && !rule.governance_policy_approved;
                return (
                  <tr key={rule.rule_key} className="align-top">
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-academy-navy dark:text-white">{rule.name}</p>
                      <p className="text-xs text-academy-muted">{rule.description}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-academy-muted">
                      <div>Window: {String(rule.send_window_start_hour).padStart(2, '0')}:00–{String(rule.send_window_end_hour).padStart(2, '0')}:00 SAST</div>
                      {rule.lead_hours != null ? <div>Lead time: {rule.lead_hours}h ahead</div> : null}
                      <div>Cooldown: {rule.cooldown_hours}h{rule.max_reminders_per_entity ? ` · Max ${rule.max_reminders_per_entity}` : ''}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Channel policy for ${rule.name}`}
                        className={`${inputClassName} text-xs`}
                        disabled={locked || busyKey === rule.rule_key}
                        value={rule.channel_strategy}
                        onChange={(event) => void changeStrategy(rule, event.target.value as CommunicationChannelStrategy)}
                      >
                        {Object.entries(channelStrategyLabels).map(([key, label]) => (
                          <option key={key} value={key}>{label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5">
                      {locked ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
                          <ShieldAlert size={13} aria-hidden="true" /> Human approval required
                        </span>
                      ) : (
                        <button
                          type="button"
                          aria-pressed={rule.enabled}
                          disabled={busyKey === rule.rule_key}
                          onClick={() => void toggleRule(rule)}
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                            rule.enabled
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-slate-300 bg-white text-slate-600'
                          }`}
                        >
                          {rule.enabled ? 'Automated' : 'Paused'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!rules.length ? <tr><td className="px-3 py-6 text-center text-academy-muted" colSpan={4}>No automation rules configured.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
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
  const activeTemplates = templates.filter(
    (template) => template.active
      && template.channel === channel
      && template.category !== 'operational_alert'
      && (channel !== 'whatsapp' || template.provider_template_status !== 'pending_approval' && template.provider_template_status !== 'rejected'),
  );
  const selectedTemplate = activeTemplates.find((template) => template.key === templateKey);
  const fields = variableNames(selectedTemplate).filter((name) => !['recipient_name', 'client_name', 'portal_url'].includes(name));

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
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${financePanel} p-4 sm:p-5`}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-academy-navy text-white"><Send size={18} /></span>
        <div>
          <h2 className="font-display text-xl font-semibold">Compose message</h2>
          <p className="mt-1 text-sm text-academy-muted">Queue now or schedule a future delivery. Recipient preferences and active account status are re-checked before dispatch.</p>
        </div>
      </div>
      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
      <form className="mt-4 grid gap-3" onSubmit={submit}>
        <FormField label="Client">
          <select required className={inputClassName} value={clientId} onChange={(event) => setClientId(event.target.value)}>
            <option value="">Select a client</option>
            {clients.map((client) => <option key={client.student_id} value={client.student_id}>{client.student_name} · {client.recipient_name}</option>)}
          </select>
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Channel">
            <select className={inputClassName} value={channel} onChange={(event) => setChannel(event.target.value as CommunicationChannel)}>
              <option value="email">Email (Resend — active)</option>
              <option value="whatsapp">WhatsApp (paused)</option>
            </select>
          </FormField>
          <FormField label="Template">
            <select required className={inputClassName} value={selectedTemplate?.key || ''} onChange={(event) => { setTemplateKey(event.target.value); setValues({}); }}>
              {activeTemplates.map((template) => <option key={template.id} value={template.key}>{template.name}</option>)}
            </select>
          </FormField>
        </div>
        {fields.map((field) => (
          <FormField label={field.replaceAll('_', ' ')} key={field}>
            {field === 'message'
              ? <textarea required className={`${inputClassName} min-h-28 resize-y`} maxLength={4000} value={values[field] || ''} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))} />
              : <TextInput required maxLength={300} value={values[field] || ''} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))} />}
          </FormField>
        ))}
        <FormField label="Schedule (optional)">
          <TextInput type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} />
        </FormField>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-academy-muted">Development sends require a configured test recipient.</p>
          <button type="submit" className={financePrimary} disabled={busy || !clientId || !selectedTemplate}>
            <Send size={15} />{busy ? 'Queuing…' : scheduledAt ? 'Schedule message' : 'Send message'}
          </button>
        </div>
      </form>
    </section>
  );
}

function CommunicationPreferencesPanel({ clients, onChanged }: {
  clients: Array<CommunicationClient & { student_id: string; student_name: string }>;
  onChanged: () => void;
}) {
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const filtered = useMemo(() => clients.filter((client) => client.student_name.toLowerCase().includes(query.toLowerCase())).slice(0, 30), [clients, query]);

  async function update(
    client: CommunicationClient,
    field: 'email_enabled' | 'whatsapp_enabled' | 'payment_reminders_enabled' | 'session_reminders_enabled' | 'academic_updates_enabled' | 'marketing_opt_in',
    value: boolean,
  ) {
    setBusyId(client.student_id || '');
    setError('');
    try {
      await saveCommunicationPreferences({ ...client, [field]: value });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preferences could not be saved.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className={`${financePanel} p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Client preferences</h2>
          <p className="mt-1 text-sm text-academy-muted">
            Opt-outs are enforced when a message is queued and again when it is dispatched. Invoices and payment notices go strictly to the designated billing recipient; marketing opt-in stays separate from transactional updates.
          </p>
        </div>
        <span className="rounded-full bg-brand-gold/15 p-2 text-brand-navy"><MessageSquareText size={18} /></span>
      </div>
      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4">
        <TextInput aria-label="Search communication clients" placeholder="Search clients" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="mt-3 max-h-[31rem] divide-y divide-slate-200 overflow-auto rounded-lg border border-slate-200 dark:divide-white/10 dark:border-white/10">
        {filtered.map((client) => (
          <div className="flex flex-col gap-2 px-3 py-3" key={client.student_id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-36">
                <p className="font-semibold">{client.student_name}</p>
                <p className="text-xs text-academy-muted">
                  {client.recipient_name || 'Primary profile'}
                  {client.has_authorized_guardian ? ' · Authorised guardian' : ' · Learner contact'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[0.7rem]">
                <span className={`rounded-full px-2 py-0.5 font-semibold ${client.email_valid !== false && client.email ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                  {client.email_valid !== false && client.email ? 'Email verified format' : 'Email missing/invalid'}
                </span>
                {client.has_authorized_guardian ? (
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${client.has_billing_recipient ? 'bg-sky-50 text-sky-800' : 'bg-amber-50 text-amber-800'}`}>
                    {client.has_billing_recipient ? 'Billing recipient set' : 'No billing recipient'}
                  </span>
                ) : null}
                {client.whatsapp_enabled ? (
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${client.phone_valid && client.phone ? 'bg-slate-100 text-slate-700' : 'bg-amber-50 text-amber-800'}`}>
                    {client.phone_valid && client.phone ? 'WhatsApp (paused)' : 'WhatsApp invalid'}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ['email_enabled', 'Email', Mail, Boolean(client.email_enabled)],
                ['payment_reminders_enabled', 'Billing reminders', RefreshCcw, Boolean(client.payment_reminders_enabled)],
                ['session_reminders_enabled', 'Session reminders', Clock, client.session_reminders_enabled ?? true],
                ['academic_updates_enabled', 'Academic updates', Bell, client.academic_updates_enabled ?? true],
                ['marketing_opt_in', 'Marketing opt-in', Send, Boolean(client.marketing_opt_in)],
                ['whatsapp_enabled', 'WhatsApp (paused)', MessageSquareText, Boolean(client.whatsapp_enabled)],
              ] as const).map(([field, label, Icon, enabled]) => (
                <button
                  aria-pressed={enabled}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${enabled ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-white text-slate-600'}`}
                  disabled={busyId === client.student_id}
                  key={field}
                  onClick={() => void update(client, field, !enabled)}
                  type="button"
                >
                  {enabled ? <Check size={13} /> : <Icon size={13} />}{label}
                </button>
              ))}
            </div>
          </div>
        ))}
        {!filtered.length ? <p className="px-3 py-6 text-center text-sm text-academy-muted">No matching active clients.</p> : null}
      </div>
    </section>
  );
}

function TemplateEditor({ template, onClose, onSaved }: {
  template: CommunicationTemplate;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(template.name);
  const [subject, setSubject] = useState(template.subject || '');
  const [body, setBody] = useState(template.body);
  const [providerName, setProviderName] = useState(template.provider_template_name || '');
  const [providerStatus, setProviderStatus] = useState<'not_required' | 'pending_approval' | 'approved' | 'rejected'>(
    template.channel === 'whatsapp'
      ? (template.provider_template_status && template.provider_template_status !== 'not_required'
        ? template.provider_template_status
        : 'pending_approval')
      : 'not_required',
  );
  const [active, setActive] = useState(template.active);
  const [changeSummary, setChangeSummary] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await saveCommunicationTemplate(template, {
        name,
        subject,
        body,
        providerTemplateName: providerName,
        providerTemplateStatus: template.channel === 'whatsapp' ? providerStatus : 'not_required',
        active,
        changeSummary,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The template could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${financePanel} p-4 sm:p-5`}>
      <form onSubmit={save}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">Edit {template.key} (v{template.version})</h2>
            <p className="mt-1 text-xs text-academy-muted">Variables: {variableNames(template).map((variable) => `{{${variable}}}`).join(', ')}</p>
          </div>
          <button type="button" className={financeSecondary} onClick={onClose}>Close</button>
        </div>
        {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
        <div className="mt-4 grid gap-3">
          <FormField label="Template name">
            <TextInput required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
          </FormField>
          {template.channel === 'email' ? (
            <FormField label="Subject">
              <TextInput required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} />
            </FormField>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Approved WhatsApp template name">
                <TextInput required maxLength={100} value={providerName} onChange={(event) => setProviderName(event.target.value)} />
              </FormField>
              <FormField label="Meta Business approval status">
                <select
                  className={inputClassName}
                  value={providerStatus}
                  onChange={(event) => setProviderStatus(event.target.value as 'pending_approval' | 'approved' | 'rejected')}
                >
                  <option value="pending_approval">Pending Meta approval (falls back to email)</option>
                  <option value="approved">Approved in Meta Business Manager</option>
                  <option value="rejected">Rejected in Meta</option>
                </select>
              </FormField>
            </div>
          )}
          <FormField label="Message body">
            <textarea required className={`${inputClassName} min-h-40 resize-y`} maxLength={12000} value={body} onChange={(event) => setBody(event.target.value)} />
          </FormField>
          <FormField label="Change summary (optional)">
            <TextInput maxLength={500} placeholder="Briefly note why this version changed" value={changeSummary} onChange={(event) => setChangeSummary(event.target.value)} />
          </FormField>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input checked={active} onChange={(event) => setActive(event.target.checked)} type="checkbox" /> Active template
          </label>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="submit" className={financePrimary} disabled={busy}>
            <Save size={15} />{busy ? 'Saving…' : 'Save new version'}
          </button>
        </div>
      </form>
    </section>
  );
}
