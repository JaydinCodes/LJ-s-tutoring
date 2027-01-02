import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Clock3, MapPin, Plus, RefreshCcw, UsersRound, X } from 'lucide-react';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { Card } from '../../components/ui/Card';
import { FormField, TextArea, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useModalDialog } from '../../hooks/useModalDialog';
import {
  addCalendarDays,
  cancelTutoringSession,
  completeTutoringSession,
  loadSchedulingClasses,
  linkGroupSessionClass,
  loadSchedulingContext,
  rescheduleTutoringSession,
  scheduleTutoringSession,
  schedulingError,
  schedulingToday,
  startOfWeek,
  submitScheduledSession,
  type CalendarSession,
  type CalendarView,
  type RecurrenceInput,
  type SchedulingAllocation,
  type SessionParticipant,
} from './schedulingRepository';

type CalendarContext = Awaited<ReturnType<typeof loadSchedulingContext>>;
const saTime = new Intl.DateTimeFormat('en-ZA', { timeStyle: 'short', timeZone: 'Africa/Johannesburg' });
const saDateLabel = new Intl.DateTimeFormat('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Johannesburg' });
const monthLabel = new Intl.DateTimeFormat('en-ZA', { month: 'long', year: 'numeric', timeZone: 'Africa/Johannesburg' });

function parseSaDate(value: string) {
  return new Date(`${value}T12:00:00+02:00`);
}

function dateLabel(value: string) {
  return saDateLabel.format(parseSaDate(value));
}

function calendarMonthStart(anchor: string, offset = 0) {
  const [year, month] = anchor.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
}

function rangeFor(view: CalendarView, anchor: string) {
  if (view === 'day') return { from: anchor, to: anchor };
  if (view === 'week') {
    const from = startOfWeek(anchor);
    return { from, to: addCalendarDays(from, 6) };
  }
  const from = startOfWeek(calendarMonthStart(anchor));
  return { from, to: addCalendarDays(from, 41) };
}

function shiftAnchor(view: CalendarView, anchor: string, direction: number) {
  if (view === 'day') return addCalendarDays(anchor, direction);
  if (view === 'week') return addCalendarDays(anchor, direction * 7);
  return calendarMonthStart(anchor, direction);
}

export function SchedulingCalendar({ role, initialDate, initialSessionId }: {
  role: 'admin' | 'tutor';
  initialDate?: string;
  initialSessionId?: string | null;
}) {
  const [view, setView] = useState<CalendarView>('week');
  const [anchor, setAnchor] = useState(() => initialDate ?? schedulingToday());
  const [revision, setRevision] = useState(0);
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState(initialSessionId ?? null);
  const range = rangeFor(view, anchor);
  const resource = useAsyncResource(() => loadSchedulingContext(range.from, range.to), [range.from, range.to, revision]);
  const selected = (resource.data?.sessions || []).find((session) => session.id === selectedId) || null;

  function changed() {
    setCreating(false);
    setSelectedId(null);
    setRevision((value) => value + 1);
  }

  return (
    <DashboardShell
      title={role === 'admin' ? 'Tutoring schedule' : 'Teach calendar'}
      subtitle="Plan individual, group and recurring lessons in South African time, then capture attendance and completion evidence."
      section={role}
    >
      <section className="grid gap-4">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button aria-label="Previous period" className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300" type="button" onClick={() => setAnchor(shiftAnchor(view, anchor, -1))}><ChevronLeft size={18} /></button>
              <button className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold" type="button" onClick={() => setAnchor(schedulingToday())}>Today</button>
              <button aria-label="Next period" className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300" type="button" onClick={() => setAnchor(shiftAnchor(view, anchor, 1))}><ChevronRight size={18} /></button>
              <div className="ml-2"><p className="text-xs font-bold uppercase tracking-[0.16em] text-academy-aegean">South African time</p><h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">{view === 'month' ? monthLabel.format(parseSaDate(anchor)) : `${dateLabel(range.from)}${range.from !== range.to ? ` – ${dateLabel(range.to)}` : ''}`}</h2></div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border border-slate-300 bg-white p-1 dark:border-white/15 dark:bg-slate-950">
                {(['day', 'week', 'month'] as CalendarView[]).map((item) => <button className={`rounded-md px-3 py-1.5 text-sm font-semibold capitalize ${view === item ? 'bg-academy-navy text-white dark:bg-academy-gold dark:text-academy-navy' : 'text-slate-600'}`} key={item} type="button" onClick={() => setView(item)}>{item}</button>)}
              </div>
              <button className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold" type="button" onClick={() => void resource.reload()}><RefreshCcw size={15} />Refresh</button>
              <button className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-academy-navy px-3.5 text-sm font-semibold text-white" type="button" onClick={() => setCreating(true)}><Plus size={16} />New session</button>
            </div>
          </div>
        </Card>

        {resource.loading ? <Card><LoadingState title="Loading tutoring calendar" description="Checking sessions, learner allocations and tutor availability..." /></Card> : null}
        {resource.error ? <ErrorState title="Calendar unavailable" description={resource.error} onRetry={() => void resource.reload()} /> : null}
        {!resource.loading && !resource.error && selectedId && !selected ? (
          <p role="status" className="text-sm text-academy-muted">The selected session is no longer in this calendar view.</p>
        ) : null}
        {resource.data ? <CalendarGrid context={resource.data} anchor={anchor} view={view} onSelect={setSelectedId} /> : null}
      </section>

      {creating && resource.data ? <ScheduleEditor allocations={resource.data.allocations} role={role} initialDate={anchor} onClose={() => setCreating(false)} onSaved={changed} /> : null}
      {selected && resource.data ? <SessionEditor session={selected} role={role} learnerNames={resource.data.learnerNames} participants={resource.data.participants.filter((item) => item.session_id === selected.id)} onClose={() => setSelectedId(null)} onSaved={changed} /> : null}
    </DashboardShell>
  );
}

function CalendarGrid({ context, anchor, view, onSelect }: { context: CalendarContext; anchor: string; view: CalendarView; onSelect: (id: string) => void }) {
  const dates = useMemo(() => {
    if (view === 'day') return [anchor];
    const { from } = rangeFor(view, anchor);
    return Array.from({ length: view === 'week' ? 7 : 42 }, (_, index) => addCalendarDays(from, index));
  }, [anchor, view]);

  if (view === 'day') {
    const daySessions = context.sessions.filter((session) => session.date === anchor);
    return <Card><h2 className="text-lg font-semibold text-academy-navy dark:text-white">{dateLabel(anchor)}</h2><div className="mt-4 space-y-2">{daySessions.map((session) => <SessionCard key={session.id || ''} session={session} onSelect={onSelect} />)}{!daySessions.length ? <p className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-academy-muted">No sessions planned for this day.</p> : null}</div></Card>;
  }

  return (
    <Card>
      <div className={`grid ${view === 'week' ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-7' : 'grid-cols-7'} gap-px overflow-hidden rounded-xl bg-slate-200 dark:bg-white/10`}>
        {view === 'week' ? dates.map((date) => <CalendarColumn date={date} key={date} sessions={context.sessions.filter((session) => session.date === date)} onSelect={onSelect} compact={false} />) : dates.map((date) => <CalendarColumn date={date} key={date} sessions={context.sessions.filter((session) => session.date === date)} onSelect={onSelect} compact />)}
      </div>
    </Card>
  );
}

function CalendarColumn({ date, sessions, onSelect, compact }: { date: string; sessions: CalendarSession[]; onSelect: (id: string) => void; compact: boolean }) {
  const today = date === schedulingToday();
  return (
    <section className={`min-w-0 bg-white p-2 dark:bg-slate-950 ${compact ? 'min-h-28' : 'min-h-56'}`}>
      <div className="flex items-center justify-between gap-2"><p className={`text-xs font-semibold ${today ? 'text-academy-aegean dark:text-academy-gold' : 'text-academy-muted'}`}>{dateLabel(date)}</p>{today ? <span className="rounded-full bg-academy-aegean px-2 py-0.5 text-[0.65rem] font-bold text-white">Today</span> : null}</div>
      <div className="mt-2 space-y-2">{sessions.map((session) => compact ? (
        <button className="block w-full truncate rounded-md bg-academy-aegean/10 px-1.5 py-1 text-left text-[0.68rem] font-semibold text-academy-navy hover:bg-academy-aegean/20 dark:text-white" key={session.id || ''} type="button" onClick={() => session.id && onSelect(session.id)}>{String(session.start_time).slice(0, 5)} · {session.student_names}</button>
      ) : <SessionCard key={session.id || ''} session={session} onSelect={onSelect} />)}</div>
    </section>
  );
}

function SessionCard({ session, onSelect }: { session: CalendarSession; onSelect: (id: string) => void }) {
  return (
    <button className={`block w-full rounded-lg border p-2.5 text-left transition hover:border-academy-aegean ${session.scheduling_status === 'cancelled' ? 'border-slate-200 bg-slate-50 opacity-65 line-through dark:bg-slate-900' : 'border-slate-200 bg-[#fcfbf8] dark:border-white/10 dark:bg-white/[0.04]'}`} type="button" onClick={() => session.id && onSelect(session.id)}>
      <div className="flex items-start justify-between gap-2"><p className="truncate text-sm font-semibold text-academy-navy dark:text-white">{session.student_names || 'Tutoring session'}</p><StatusBadge value={session.scheduling_status || session.status || 'scheduled'} /></div>
      <p className="mt-1 flex items-center gap-1 text-xs text-academy-muted"><Clock3 size={12} />{String(session.start_time).slice(0, 5)}–{String(session.end_time).slice(0, 5)}</p>
      <p className="mt-1 truncate text-xs text-academy-muted">{session.tutor_name} · {session.session_type === 'group' ? 'Group' : 'Individual'}</p>
    </button>
  );
}

function ScheduleEditor({ allocations, role, initialDate, onClose, onSaved }: { allocations: SchedulingAllocation[]; role: 'admin' | 'tutor'; initialDate: string; onClose: () => void; onSaved: () => void }) {
  const tutors = useMemo(() => Array.from(new Map(allocations.map((item) => [item.tutor_id, item.tutor_name])).entries()), [allocations]);
  const [tutorId, setTutorId] = useState(tutors[0]?.[0] || '');
  const [classId, setClassId] = useState('');
  const classes = useAsyncResource(() => role === 'admin' ? loadSchedulingClasses() : Promise.resolve([]), [role]);
  const selectedClass = classes.data?.find((item) => item.id === classId);
  const [allocationIds, setAllocationIds] = useState<string[]>([]);
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState('15:00');
  const [endTime, setEndTime] = useState('16:00');
  const [mode, setMode] = useState('online');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [interval, setInterval] = useState(1);
  const [count, setCount] = useState(4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const eligible = useMemo(() => {
    const enrolled = new Set(selectedClass?.class_enrollments.filter((item) => item.status === 'active').map((item) => item.student_id));
    return allocations.filter((item) => item.tutor_id === tutorId && (!selectedClass
      || (item.subject_id === selectedClass.subject_id && enrolled.has(item.student_id))));
  }, [allocations, tutorId, selectedClass]);

  useEffect(() => setAllocationIds((current) => current.filter((id) => eligible.some((item) => item.id === id))), [eligible]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const recurrence: RecurrenceInput = recurring ? { frequency, interval, count } : null;
      await scheduleTutoringSession({ classId: classId || undefined, tutorId, allocationIds, date, startTime, endTime, mode, location, notes, recurrence });
      onSaved();
    } catch (err) { setError(schedulingError(err)); } finally { setBusy(false); }
  }

  function toggle(id: string) {
    setAllocationIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current.filter((value) => eligible.find((item) => item.id === value)?.student_id !== eligible.find((item) => item.id === id)?.student_id), id]);
  }

  return (
    <Overlay title="Plan tutoring session" onClose={onClose}>
      <form className="grid gap-4" onSubmit={save}>
        {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
        {role === 'admin' ? (
          <FormField label="Class programme">
            <select className={inputClassName} value={classId} onChange={(event) => {
              const id = event.target.value;
              const selected = classes.data?.find((item) => item.id === id);
              setClassId(id);
              if (selected) setTutorId(selected.tutor_id);
              setAllocationIds([]);
            }}>
              <option value="">No class programme</option>
              {classes.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            {classes.error ? <span role="alert" className="text-sm">Class programmes unavailable. <button type="button" className="underline" onClick={() => void classes.reload()}>Retry</button></span> : null}
          </FormField>
        ) : null}
        {role === 'admin' ? <FormField label="Tutor"><select required disabled={Boolean(selectedClass)} className={inputClassName} value={tutorId} onChange={(event) => { setTutorId(event.target.value); setAllocationIds([]); }}>{tutors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></FormField> : <p className="text-sm text-academy-muted">Scheduling for your active allocations.</p>}
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Learners</legend>
          {selectedClass && !eligible.length ? (
            <p className="text-sm text-academy-muted">No learners have a matching class subject allocation.</p>
          ) : null}
          <div className="grid gap-2 sm:grid-cols-2">
            {eligible.map((allocation) => (
              <label className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 text-sm ${
                allocationIds.includes(allocation.id) ? 'border-academy-aegean bg-academy-aegean/5' : 'border-slate-200'
              }`} key={allocation.id}>
                <input aria-label={`Select ${allocation.student_name}`} aria-describedby={`schedule-subject-${allocation.id}`}
                  checked={allocationIds.includes(allocation.id)} type="checkbox" onChange={() => toggle(allocation.id)} />
                <span>
                  <span className="block font-semibold">{allocation.student_name}</span>
                  <span id={`schedule-subject-${allocation.id}`} className="block text-xs text-academy-muted">{allocation.subject_name || 'Tutoring'}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3"><FormField label="Date (SA)"><TextInput required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></FormField><FormField label="Start (SAST)"><TextInput required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></FormField><FormField label="End (SAST)"><TextInput required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></FormField></div>
        <div className="grid gap-3 sm:grid-cols-2"><FormField label="Mode"><select className={inputClassName} value={mode} onChange={(event) => setMode(event.target.value)}><option value="online">Online</option><option value="in_person">In person</option><option value="hybrid">Hybrid</option></select></FormField><FormField label="Location or meeting link"><TextInput maxLength={120} value={location} onChange={(event) => setLocation(event.target.value)} /></FormField></div>
        <FormField label="Planning notes"><TextArea maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} /></FormField>
        <label htmlFor="schedule-recurring" className="flex items-center gap-2 text-sm font-medium"><input id="schedule-recurring" checked={recurring} type="checkbox" onChange={(event) => setRecurring(event.target.checked)} />Repeat this session</label>
        {recurring ? <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3 dark:border-white/10 dark:bg-slate-950/40"><FormField label="Frequency"><select className={inputClassName} value={frequency} onChange={(event) => setFrequency(event.target.value as typeof frequency)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></FormField><FormField label="Every"><TextInput min={1} max={12} type="number" value={interval} onChange={(event) => setInterval(Number(event.target.value))} /></FormField><FormField label="Occurrences"><TextInput min={2} max={104} type="number" value={count} onChange={(event) => setCount(Number(event.target.value))} /></FormField></div> : null}
        <div className="flex justify-end gap-2"><button className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold" type="button" onClick={onClose}>Cancel</button><button className="min-h-10 rounded-lg bg-academy-navy px-4 text-sm font-semibold text-white disabled:opacity-50" disabled={busy || !tutorId || allocationIds.length < (selectedClass ? 2 : 1)} type="submit">{busy ? 'Checking conflicts…' : recurring ? 'Create series' : 'Schedule session'}</button></div>
      </form>
    </Overlay>
  );
}

function SessionEditor({ session, role, learnerNames, participants, onClose, onSaved }: { session: CalendarSession; role: 'admin' | 'tutor'; learnerNames: ReadonlyMap<string, string>; participants: SessionParticipant[]; onClose: () => void; onSaved: () => void }) {
  const [tab, setTab] = useState<'details' | 'reschedule' | 'complete'>('details');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [futureSeries, setFutureSeries] = useState(false);
  const [date, setDate] = useState(session.date || schedulingToday());
  const [startTime, setStartTime] = useState(String(session.start_time).slice(0, 5));
  const [endTime, setEndTime] = useState(String(session.end_time).slice(0, 5));
  const [actualMinutes, setActualMinutes] = useState(session.actual_duration_minutes || session.duration_minutes || 60);
  const [topics, setTopics] = useState(session.topics_covered || '');
  const [lessonNotes, setLessonNotes] = useState(session.notes || '');
  const [homework, setHomework] = useState(session.homework_assigned || '');
  const [privateNotes, setPrivateNotes] = useState(session.tutor_private_notes || '');
  const [summary, setSummary] = useState(session.student_summary || '');
  const group = session.session_type === 'group';
  const [confirmed, setConfirmed] = useState(false);
  const [linking, setLinking] = useState(false);
  const [programmeId, setProgrammeId] = useState('');
  const programmes = useAsyncResource(() => linking ? loadSchedulingClasses() : Promise.resolve([]), [linking]);
  const [attendance, setAttendance] = useState(() => Object.fromEntries(participants.map((item) => [
    item.student_id, {
      attendanceStatus: item.attendance_status || (group ? '' : 'present'),
      attendedMinutes: item.attendance_status === 'absent' || item.attendance_status === 'excused' ? 0 : item.attended_minutes,
      lessonNotes: item.lesson_notes || '',
    },
  ])));
  const attendanceComplete = participants.length > 0 && participants.every((item) => attendance[item.student_id]?.attendanceStatus);

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await action(); onSaved(); } catch (err) { setError(schedulingError(err)); } finally { setBusy(false); }
  }

  function patchAttendance(id: string, patch: Partial<(typeof attendance)[string]>) {
    setConfirmed(false);
    setAttendance((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  }

  function saveAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || session.scheduling_status !== 'scheduled' || (group && (!confirmed || !attendanceComplete))) return;
    void run(() => completeTutoringSession({
      sessionId: String(session.id), actualMinutes, topicsCovered: topics, lessonNotes,
      homeworkAssigned: homework, tutorPrivateNotes: privateNotes, studentSummary: summary,
      attendance: Object.entries(attendance).map(([studentId, item]) => ({
        studentId, ...item, attendedMinutes: item.attendedMinutes ?? actualMinutes,
      })),
    }));
  }

  return (
    <Overlay title={session.student_names || 'Tutoring session'} onClose={onClose}>
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-white/10">{(['details', 'reschedule', 'complete'] as const).map((item) => <button className={`rounded-lg px-3 py-2 text-sm font-semibold capitalize ${tab === item ? 'bg-academy-navy text-white' : 'border border-slate-300'}`} key={item} type="button" onClick={() => setTab(item)}>{item}</button>)}</div>
      {error ? <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      {tab === 'details' ? <div className="mt-4 space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Detail label="When">{dateLabel(String(session.date))} · {String(session.start_time).slice(0, 5)}–{String(session.end_time).slice(0, 5)} SAST</Detail><Detail label="Tutor">{session.tutor_name}</Detail><Detail label="Type">{session.session_type} · {session.mode}</Detail><Detail label="Approval">{session.status}</Detail></div>{session.location ? <p className="flex items-center gap-2 text-sm text-academy-muted"><MapPin size={15} />{session.location}</p> : null}<p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm dark:bg-white/5">{session.notes || 'No planning notes.'}</p><div className="flex flex-wrap gap-2">{session.scheduling_status === 'scheduled' ? <button className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700" disabled={busy || !reason.trim()} type="button" onClick={() => void run(() => cancelTutoringSession(String(session.id), reason, futureSeries))}>Cancel session</button> : null}{session.scheduling_status === 'completed' && session.status === 'draft' && role === 'tutor' ? <button className="rounded-lg bg-academy-navy px-3 py-2 text-sm font-semibold text-white" disabled={busy} type="button" onClick={() => void run(() => submitScheduledSession(String(session.id)))}>Submit for approval</button> : null}</div><div><FormField label="Cancellation reason"><TextInput maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></FormField>{session.series_id ? <label className="mt-2 flex items-center gap-2 text-sm"><input checked={futureSeries} type="checkbox" onChange={(event) => setFutureSeries(event.target.checked)} />Cancel this and future sessions in the series</label> : null}</div></div> : null}
      {tab === 'details' && role === 'admin' && group && !session.class_id && session.scheduling_status !== 'cancelled' ? (
        <div className="space-y-2">
          <button type="button" className="min-h-11 text-sm font-semibold underline" aria-expanded={linking}
            onClick={() => setLinking((open) => !open)}>Link class programme</button>
          {linking ? (
            <form className="space-y-3" onSubmit={(event) => {
              event.preventDefault();
              if (programmeId && session.id) void run(() => linkGroupSessionClass(String(session.id), programmeId));
            }}>
              <FormField label="Class programme">
                <select className={inputClassName} required value={programmeId} onChange={(event) => setProgrammeId(event.target.value)}>
                  <option value="">{programmes.loading ? 'Loading classes?' : 'Select a class'}</option>
                  {programmes.data?.filter((item) => item.tutor_id === session.tutor_id)
                    .map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </FormField>
              {programmes.error ? <p role="alert" className="text-sm">Class programmes unavailable. <button type="button" className="underline" onClick={() => void programmes.reload()}>Retry</button></p> : null}
              <button type="submit" disabled={busy || !programmeId} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50">Save programme</button>
            </form>
          ) : null}
        </div>
      ) : null}
      {tab === 'details' && session.session_type === 'group' ? (
        <section aria-label="Group attendance" className="mt-4 space-y-2 border-t border-slate-200 pt-4 dark:border-white/10">
          <h3 className="text-sm font-semibold">Group attendance</h3>
          {participants.length > 0 ? (
            <ul className="divide-y divide-slate-200 dark:divide-white/10">
              {participants.map((participant) => (
                <li key={participant.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>{learnerNames.get(participant.student_id) ?? 'Former learner'}
                    {role === 'admin' && participant.student_id === session.student_id ? (
                      <span className="ml-2 text-xs text-academy-muted">Primary learner</span>
                    ) : null}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <StatusBadge value={participant.attendance_status ?? 'unrecorded'} />
                    {participant.attended_minutes != null ? <span>{participant.attended_minutes} min</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-academy-muted">No participants found for this group session.</p>}
        </section>
      ) : null}
      {tab === 'reschedule' ? <form className="mt-4 grid gap-4" onSubmit={(event) => { event.preventDefault(); void run(() => rescheduleTutoringSession(String(session.id), date, startTime, endTime, reason)); }}><div className="grid gap-3 sm:grid-cols-3"><FormField label="New date"><TextInput required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></FormField><FormField label="Start (SAST)"><TextInput required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></FormField><FormField label="End (SAST)"><TextInput required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></FormField></div><FormField label="Reason"><TextInput maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></FormField><div className="flex justify-end"><button className="rounded-lg bg-academy-navy px-4 py-2 text-sm font-semibold text-white" disabled={busy} type="submit">Check and reschedule</button></div></form> : null}
      {tab === 'complete' ? (
        <form className="mt-4 grid gap-4" onSubmit={saveAttendance}>
          <FormField label="Actual duration (minutes)">
            <TextInput min={1} max={720} required type="number" value={actualMinutes} onChange={(event) => {
              setConfirmed(false);
              setActualMinutes(Number(event.target.value));
            }} />
          </FormField>
          <fieldset className="min-w-0 space-y-3">
            <legend className="mb-2 text-sm font-semibold">Attendance</legend>
            {group && !attendanceComplete ? <p className="text-sm text-academy-muted">Record a status for each learner before confirming attendance.</p> : null}
            {participants.map((participant) => {
              const learnerLabel = learnerNames.get(participant.student_id) || 'Former learner';
              const row = attendance[participant.student_id];
              const off = row.attendanceStatus === 'absent' || row.attendanceStatus === 'excused';
              return (
                <div className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_10rem_8rem] dark:border-white/10" key={participant.student_id}>
                  <strong className="text-sm">{learnerLabel}</strong>
                  <select required aria-label={`Attendance for ${learnerLabel}`} className={inputClassName} value={row.attendanceStatus}
                    onChange={(event) => {
                      const status = event.target.value;
                      patchAttendance(participant.student_id, {
                        attendanceStatus: status,
                        attendedMinutes: status === 'absent' || status === 'excused' ? 0 : off ? null : row.attendedMinutes,
                      });
                    }}>
                    {group ? <option value="">Select status</option> : null}
                    <option value="present">Present</option><option value="late">Late</option>
                    <option value="absent">Absent</option><option value="excused">Excused</option>
                  </select>
                  <TextInput aria-label={`Minutes attended by ${learnerLabel}`} min={group && !off ? 1 : 0} max={actualMinutes} type="number"
                    required={Boolean(row.attendanceStatus) && !off} disabled={!row.attendanceStatus || off}
                    value={row.attendanceStatus ? row.attendedMinutes ?? actualMinutes : ''}
                    onChange={(event) => patchAttendance(participant.student_id, { attendedMinutes: Number(event.target.value) })} />
                </div>
              );
            })}
          </fieldset>
          {group ? (
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <input type="checkbox" checked={confirmed} disabled={!attendanceComplete} onChange={(event) => setConfirmed(event.target.checked)} />
              I confirm attendance for all learners
            </label>
          ) : null}
          <FormField label="Topics and lesson objective"><TextArea maxLength={3000} value={topics} onChange={(event) => setTopics(event.target.value)} /></FormField>
          <FormField label="Lesson notes"><TextArea maxLength={3000} value={lessonNotes} onChange={(event) => setLessonNotes(event.target.value)} /></FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Homework / follow-up"><TextArea maxLength={3000} value={homework} onChange={(event) => setHomework(event.target.value)} /></FormField>
            <FormField label="Parent-safe summary"><TextArea maxLength={3000} value={summary} onChange={(event) => setSummary(event.target.value)} /></FormField>
          </div>
          <FormField label="Private tutor notes"><TextArea maxLength={3000} value={privateNotes} onChange={(event) => setPrivateNotes(event.target.value)} /></FormField>
          <div className="flex justify-end">
            <button className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-academy-navy px-4 text-sm font-semibold text-white disabled:opacity-50"
              disabled={busy || session.scheduling_status !== 'scheduled' || (group && (!confirmed || !attendanceComplete))} type="submit">
              <UsersRound size={15} aria-hidden="true" />Complete session
            </button>
          </div>
        </form>
      ) : null}
    </Overlay>
  );
}

function Overlay({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog({ dialogRef, onClose, open: true });
  return <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-slate-950/55 p-3" data-lenis-prevent onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}><section ref={dialogRef} aria-modal="true" aria-label={title} tabIndex={-1} className="max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/15 dark:bg-slate-900" role="dialog"><div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10"><h2 className="font-display text-2xl font-semibold text-academy-navy dark:text-white">{title}</h2><button aria-label="Close scheduling dialog" className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300" type="button" onClick={onClose}><X size={18} /></button></div>{children}</section></div>;
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-white/5"><dt className="text-xs font-semibold uppercase tracking-wide text-academy-muted">{label}</dt><dd className="mt-1 text-sm font-medium text-academy-navy dark:text-white">{children}</dd></div>;
}
