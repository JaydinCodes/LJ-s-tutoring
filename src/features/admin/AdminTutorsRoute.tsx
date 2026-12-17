import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { CalendarClock, Check, Download, Mail, Phone, Plus, Send, Trash2, TrendingUp, UserPlus, UsersRound, WalletCards } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { recordAuditEvent } from '../../lib/audit/auditLog';
import { requireSupabase } from '../../lib/supabase/client';
import type { RecordStatus, Tutor } from '../../types/lms';
import { loadAdminDashboard } from './adminDashboardRepository';
import { financeDate, formatZar } from './adminFinanceRepository';
import {
  downloadTutorPayslip,
  formatHoursFromMinutes,
  loadTutorPayrollStatements,
  type TutorWorkSummary,
} from './adminPayrollRepository';
import { assignTutorToStudent, deactivateTutorStudentAllocation } from './allocationManagementMutations';
import { loadAdminAllocationManagement } from './allocationManagementRepository';
import { financePrimary, financeSecondary } from './FinanceActionDialog';
import { financePanel } from './FinanceOverview';
import {
  adminReplaceTutorAvailability,
  deleteTutorAccount,
  recordTutorVetting,
  updateTutorRecord,
  type TutorApprovalStatus,
  type TutorAvailabilitySlotInput,
  type TutorVettingStatus,
} from './rosterMutations';

const tutorSubjects = ['Mathematics', 'Mathematical Literacy', 'Physical Sciences'];
const tutorGrades = ['Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
const qualificationBands = [
  { value: '', label: 'Not specified' },
  { value: 'SENIOR_PHASE', label: 'Senior Phase (Grades 8–9)' },
  { value: 'FET', label: 'FET Phase (Grades 10–12)' },
  { value: 'BOTH', label: 'Senior & FET (Grades 8–12)' },
  { value: 'UNDERGRADUATE', label: 'University Undergraduate' },
  { value: 'POSTGRADUATE', label: 'Postgraduate / Honours' },
  { value: 'QUALIFIED_TEACHER', label: 'Qualified Teacher (BEd / PGCE)' },
];
const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type TutorRow = Tutor & {
  full_name?: string;
  email?: string;
  phone?: string | null;
  qualification_band?: string | null;
  approval_status?: string | null;
  approval_note?: string | null;
};

type TutorVettingSummary = {
  status: string;
  reviewed_at: string | null;
  expires_at: string | null;
  evidence_reference: string | null;
};

type TutorAvailabilityRow = {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  mode: string;
  notes: string | null;
};

type TutorSessionSummary = {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: string;
  attendance_status: string | null;
};

type TutorTab = 'profile' | 'availability' | 'allocations' | 'payroll';

async function loadTutorRosterData() {
  const client = requireSupabase();
  const [dashboard, workSummary] = await Promise.all([
    loadAdminDashboard(),
    client.from('tutor_work_summary').select('*'),
  ]);
  if (workSummary.error) throw workSummary.error;
  const summaryByTutor = new Map<string, TutorWorkSummary>();
  for (const row of workSummary.data ?? []) {
    if (row.tutor_id) summaryByTutor.set(row.tutor_id, row);
  }
  return {
    tutors: dashboard.tutors as TutorRow[],
    summaryByTutor,
  };
}

async function loadTutorVetting(tutorId: string): Promise<TutorVettingSummary | null> {
  const result = await requireSupabase()
    .from('tutor_vetting_records')
    .select('status, reviewed_at, expires_at, evidence_reference')
    .eq('tutor_id', tutorId)
    .maybeSingle();
  if (result.error) throw result.error;
  return result.data;
}

async function loadTutorAvailability(tutorId: string): Promise<TutorAvailabilityRow[]> {
  const { data, error } = await requireSupabase()
    .from('tutor_availability_slots')
    .select('id, day_of_week, start_time, end_time, mode, notes')
    .eq('tutor_id', tutorId)
    .order('day_of_week', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

async function loadTutorSessionsAndStatements(tutorId: string) {
  const client = requireSupabase();
  const [sessions, statements] = await Promise.all([
    client
      .from('sessions')
      .select('id, date, start_time, end_time, duration_minutes, status, attendance_status')
      .eq('tutor_id', tutorId)
      .order('date', { ascending: false })
      .order('start_time', { ascending: false })
      .limit(20),
    loadTutorPayrollStatements({ tutorId, limit: 20 }),
  ]);
  if (sessions.error) throw sessions.error;
  return {
    sessions: (sessions.data ?? []) as TutorSessionSummary[],
    statements,
  };
}

export function AdminTutorsRoute() {
  const [revision, setRevision] = useState(0);
  const { data, loading, error, reload } = useAsyncResource(loadTutorRosterData, [revision]);
  const [selectedTutorId, setSelectedTutorId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const tutors = useMemo(() => {
    const list = data?.tutors ?? [];
    const query = search.trim().toLowerCase();
    return list.filter((tutor) => {
      if (statusFilter && tutor.status !== statusFilter) return false;
      if (!query) return true;
      return [tutor.full_name, tutor.email, ...(tutor.subjects ?? []), tutor.qualification_band]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [data?.tutors, search, statusFilter]);

  const selectedTutor = data?.tutors.find((tutor) => tutor.id === selectedTutorId) ?? null;

  async function refresh() {
    setRevision((value) => value + 1);
    await reload();
  }

  return (
    <DashboardShell title="Tutors" subtitle="Manage tutor profiles, qualifications, weekly availability, custom rates, student allocations and earnings." section="admin">
      {inviteOpen ? (
        <CreateTutorForm
          onCreated={async () => {
            await refresh();
          }}
          onClose={() => setInviteOpen(false)}
        />
      ) : null}

      <section className={`${financePanel} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Tutor roster</h2>
            <p className="mt-0.5 text-sm text-academy-muted">Select a tutor to manage qualifications, availability, student allocations and payslips.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className={financeSecondary} to="/dashboard/admin/allocations"><UsersRound size={15} aria-hidden="true" />Allocations</Link>
            <Link className={financeSecondary} to="/dashboard/admin/payroll"><TrendingUp size={15} aria-hidden="true" />Payroll</Link>
            <button type="button" className={financePrimary} onClick={() => setInviteOpen((open) => !open)}>
              <UserPlus size={15} aria-hidden="true" />{inviteOpen ? 'Hide invite form' : 'Invite tutor'}
            </button>
          </div>
        </div>

        <div className="my-4 flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1">
            <FormField label="Search tutors">
              <TextInput
                type="search"
                maxLength={100}
                placeholder="Name, email, subject or qualification"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Status">
            <select aria-label="Status" className={`${inputClassName} capitalize`} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </FormField>
        </div>

        {loading ? <LoadingState title="Loading tutors" description="Fetching tutor profiles, availability, allocations, and earnings..." /> : null}
        {error ? <ErrorState title="Tutor roster unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/admin" /> : null}

        {data ? (
          <div className="space-y-5">
            {tutors.length > 0 ? (
              // Make the horizontally scrollable table keyboard-accessible.
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10" role="region" tabIndex={0} aria-label="Tutor roster">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                    <tr>
                      {['Tutor', 'Subjects & qualification', 'Rate', 'Students', 'Hours & earnings', 'Availability', 'Status', 'Action'].map((col) => (
                        <th key={col} scope="col" className="whitespace-nowrap px-3 py-2.5">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-academy-navy dark:divide-white/10 dark:text-white">
                    {tutors.map((row) => {
                      const stats = data.summaryByTutor.get(row.id);
                      const active = selectedTutorId === row.id;
                      return (
                        <tr key={row.id} className={`align-top ${active ? 'bg-academy-aegean/[0.04] dark:bg-academy-gold/[0.06]' : ''}`}>
                          <th scope="row" className="min-w-40 px-3 py-2.5 font-semibold">
                            {row.full_name || row.id}
                            <span className="mt-0.5 block text-xs font-normal text-academy-muted">{row.email || 'Email pending'}</span>
                          </th>
                          <td className="min-w-44 px-3 py-2.5">
                            <span className="block">{row.subjects?.join(', ') || 'No subjects'}</span>
                            <span className="mt-0.5 block text-xs text-academy-muted">
                              {formatQualificationBand(row.qualification_band)}{row.grades?.length ? ` · ${row.grades.join(', ')}` : ''}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                            {row.hourly_rate != null ? `${formatZar(row.hourly_rate)}/h` : 'Not set'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{stats?.active_allocations_count ?? 0}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                            <span className="block font-semibold">{formatZar(Number(stats?.approved_earnings ?? 0))}</span>
                            <span className="block text-xs text-academy-muted">{formatHoursFromMinutes(stats?.approved_minutes)} ({stats?.completed_sessions_count ?? 0})</span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-academy-muted">
                            {stats?.availability_slots_count ?? 0} {(stats?.availability_slots_count ?? 0) === 1 ? 'slot' : 'slots'}
                          </td>
                          <td className="px-3 py-2.5"><StatusBadge value={row.status || 'pending'} /></td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 px-3 text-xs font-semibold text-academy-navy hover:border-academy-aegean hover:text-academy-aegean dark:border-white/20 dark:text-white dark:hover:border-academy-gold dark:hover:text-academy-gold"
                              onClick={() => setSelectedTutorId(active ? null : row.id)}
                            >
                              {active ? 'Close' : 'Manage'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="border-y border-slate-200 py-5 text-sm text-academy-muted dark:border-white/10">No matching tutors found.</p>
            )}

            {selectedTutor ? (
              <TutorWorkspace
                key={selectedTutor.id}
                tutor={selectedTutor}
                summary={data.summaryByTutor.get(selectedTutor.id)}
                onSaved={refresh}
                onClose={() => setSelectedTutorId(null)}
              />
            ) : null}
          </div>
        ) : null}
      </section>
    </DashboardShell>
  );
}

function TutorWorkspace({
  tutor,
  summary,
  onSaved,
  onClose,
}: {
  tutor: TutorRow;
  summary?: TutorWorkSummary;
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<TutorTab>('profile');
  const tabs: Array<{ id: TutorTab; label: string }> = [
    { id: 'profile', label: 'Profile & qualifications' },
    { id: 'availability', label: 'Availability' },
    { id: 'allocations', label: 'Allocations & rates' },
    { id: 'payroll', label: 'Sessions & payroll' },
  ];

  return (
    <article className="rounded-xl border border-academy-aegean/30 bg-slate-50/70 p-4 sm:p-5 dark:border-academy-gold/30 dark:bg-slate-950/50">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-semibold text-academy-navy dark:text-white">{tutor.full_name || tutor.id}</h3>
            <StatusBadge value={tutor.status || 'pending'} />
            {tutor.approval_status ? <StatusBadge value={tutor.approval_status} /> : null}
          </div>
          <p className="mt-1 text-sm text-academy-muted">
            {tutor.email || 'Email pending'}
            {tutor.hourly_rate != null ? ` · Default rate ${formatZar(tutor.hourly_rate)}/h` : ' · No default rate'}
          </p>
        </div>
        <button className={financeSecondary} type="button" onClick={onClose}>Close editor</button>
      </div>

      <nav aria-label="Tutor sections" className="mt-3 flex flex-wrap gap-x-4 border-b border-slate-200 dark:border-white/10">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={tab === item.id ? 'page' : undefined}
            className={`min-h-10 border-b-2 px-1 py-2 text-sm font-semibold ${tab === item.id ? 'border-academy-aegean text-academy-navy dark:border-academy-gold dark:text-white' : 'border-transparent text-academy-muted hover:text-academy-navy dark:hover:text-white'}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="mt-4">
        {tab === 'profile' ? <TutorProfileTab tutor={tutor} onSaved={onSaved} /> : null}
        {tab === 'availability' ? <TutorAvailabilityTab tutorId={tutor.id} onSaved={onSaved} /> : null}
        {tab === 'allocations' ? <TutorAllocationsTab tutor={tutor} onSaved={onSaved} /> : null}
        {tab === 'payroll' ? <TutorPayrollTab tutorId={tutor.id} summary={summary} /> : null}
      </div>
    </article>
  );
}

function TutorProfileTab({ tutor, onSaved }: { tutor: TutorRow; onSaved: () => Promise<void> }) {
  const [fullName, setFullName] = useState(tutor.full_name || '');
  const [email, setEmail] = useState(tutor.email || '');
  const [phone, setPhone] = useState(tutor.phone || '');
  const [subjects, setSubjects] = useState(tutor.subjects?.join(', ') || '');
  const [grades, setGrades] = useState(tutor.grades?.join(', ') || '');
  const [hourlyRate, setHourlyRate] = useState(tutor.hourly_rate == null ? '' : String(tutor.hourly_rate));
  const [qualificationBand, setQualificationBand] = useState(tutor.qualification_band || '');
  const [status, setStatus] = useState<RecordStatus>(normalizeStatus(tutor.status));
  const [approvalStatus, setApprovalStatus] = useState<TutorApprovalStatus>(normalizeApprovalStatus(tutor.approval_status));
  const [approvalNote, setApprovalNote] = useState(tutor.approval_note || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await updateTutorRecord({
        tutorId: tutor.id,
        profileId: tutor.profile_id,
        fullName,
        email,
        phone,
        subjects,
        grades,
        hourlyRate,
        status,
        qualificationBand,
        approvalStatus,
        approvalNote,
      });
      setMessage('Tutor profile and qualifications saved.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update tutor record.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <form className="grid gap-3" onSubmit={(event) => void submit(event)}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="Full name"><TextInput required value={fullName} onChange={(event) => setFullName(event.target.value)} /></FormField>
          <FormField label="Email"><TextInput required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></FormField>
          <FormField label="Phone"><TextInput value={phone} onChange={(event) => setPhone(event.target.value)} /></FormField>
          <FormField label="Subjects (comma-separated)"><TextInput value={subjects} onChange={(event) => setSubjects(event.target.value)} placeholder="Mathematics, Physical Sciences" /></FormField>
          <FormField label="Grades (comma-separated)"><TextInput value={grades} onChange={(event) => setGrades(event.target.value)} placeholder="Grade 9, Grade 10" /></FormField>
          <FormField label="Default hourly rate (ZAR/h)"><TextInput type="number" inputMode="decimal" min="0" step="0.01" value={hourlyRate} onChange={(event) => setHourlyRate(event.target.value)} /></FormField>
          <FormField label="Qualification level">
            <select className={inputClassName} value={qualificationBand} onChange={(event) => setQualificationBand(event.target.value)}>
              {qualificationBands.map((band) => <option key={band.value} value={band.value}>{band.label}</option>)}
            </select>
          </FormField>
          <FormField label="Account status"><StatusSelect value={status} onChange={setStatus} /></FormField>
          <FormField label="Approval status">
            <select className={inputClassName} value={approvalStatus} onChange={(event) => setApprovalStatus(event.target.value as TutorApprovalStatus)}>
              <option value="pending">Pending</option>
              <option value="under_review">Under review</option>
              <option value="approved">Approved</option>
              <option value="changes_requested">Changes requested</option>
              <option value="rejected">Rejected</option>
            </select>
          </FormField>
          <div className="sm:col-span-2 lg:col-span-3">
            <FormField label="Qualification & review notes">
              <TextInput maxLength={300} placeholder="e.g. BSc Applied Mathematics (UCT), 4 years CAPS experience" value={approvalNote} onChange={(event) => setApprovalNote(event.target.value)} />
            </FormField>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="submit" disabled={busy} className={financePrimary}>{busy ? 'Saving…' : 'Save tutor profile'}</button>
          {message ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p> : null}
          {error ? <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p> : null}
        </div>
      </form>
      <TutorVettingForm tutorId={tutor.id} onRecorded={onSaved} />
      <ResendInviteButton profileId={tutor.profile_id} email={tutor.email} role="tutor" />
      {!isDeletedTutor(tutor) ? <TutorDeletionAction tutor={tutor} onDeleted={onSaved} /> : null}
    </div>
  );
}

function TutorAvailabilityTab({ tutorId, onSaved }: { tutorId: string; onSaved: () => Promise<void> }) {
  const { data, loading, error, reload } = useAsyncResource(() => loadTutorAvailability(tutorId), [tutorId]);
  const [drafts, setDrafts] = useState<Array<TutorAvailabilitySlotInput & { key: string }> | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const slots = drafts ?? (data ?? []).map((row) => ({
    key: row.id,
    dayOfWeek: row.day_of_week,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    mode: row.mode || 'online',
    notes: row.notes || '',
  }));

  function updateSlot(key: string, patch: Partial<TutorAvailabilitySlotInput>) {
    setDrafts(slots.map((slot) => (slot.key === key ? { ...slot, ...patch } : slot)));
  }

  function addSlot() {
    setDrafts([
      ...slots,
      { key: crypto.randomUUID(), dayOfWeek: 1, startTime: '15:00', endTime: '17:00', mode: 'online', notes: '' },
    ]);
  }

  function removeSlot(key: string) {
    setDrafts(slots.filter((slot) => slot.key !== key));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setSaveError(null);
    try {
      await adminReplaceTutorAvailability(tutorId, slots);
      setDrafts(null);
      setMessage('Weekly availability updated.');
      await Promise.all([reload(), onSaved()]);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save tutor availability.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState title="Loading availability" />;
  if (error) return <ErrorState title="Availability unavailable" description={error} onRetry={() => void reload()} />;

  return (
    <form className="space-y-3" onSubmit={(event) => void save(event)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-academy-muted">Define recurring weekly teaching windows used for scheduling and learner allocation.</p>
        <button type="button" className={financeSecondary} onClick={addSlot}><Plus size={15} aria-hidden="true" />Add availability slot</button>
      </div>

      {slots.length > 0 ? (
        <div className="space-y-2.5">
          {slots.map((slot, index) => (
            <div key={slot.key} className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-[9rem_7rem_7rem_7.5rem_minmax(0,1fr)_auto] sm:items-end dark:border-white/10 dark:bg-slate-900">
              <FormField label="Day">
                <select aria-label={`Slot ${index + 1} day`} className={inputClassName} value={slot.dayOfWeek} onChange={(event) => updateSlot(slot.key, { dayOfWeek: Number(event.target.value) })}>
                  {weekDays.map((day, dayIndex) => <option key={day} value={dayIndex}>{day}</option>)}
                </select>
              </FormField>
              <FormField label="Start">
                <TextInput aria-label={`Slot ${index + 1} start`} type="time" required value={slot.startTime} onChange={(event) => updateSlot(slot.key, { startTime: event.target.value })} />
              </FormField>
              <FormField label="End">
                <TextInput aria-label={`Slot ${index + 1} end`} type="time" required value={slot.endTime} onChange={(event) => updateSlot(slot.key, { endTime: event.target.value })} />
              </FormField>
              <FormField label="Mode">
                <select aria-label={`Slot ${index + 1} mode`} className={inputClassName} value={slot.mode} onChange={(event) => updateSlot(slot.key, { mode: event.target.value })}>
                  <option value="online">Online</option>
                  <option value="in_person">In person</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </FormField>
              <FormField label="Notes">
                <TextInput aria-label={`Slot ${index + 1} notes`} maxLength={200} placeholder="Optional note" value={slot.notes ?? ''} onChange={(event) => updateSlot(slot.key, { notes: event.target.value })} />
              </FormField>
              <button
                type="button"
                aria-label={`Remove slot ${index + 1}`}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-red-50 hover:text-red-700 dark:border-white/15 dark:text-slate-300"
                onClick={() => removeSlot(slot.key)}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-4 text-sm text-academy-muted dark:border-white/15">
          No availability slots configured yet.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button type="submit" disabled={busy} className={financePrimary}>
          <CalendarClock size={15} aria-hidden="true" />{busy ? 'Saving…' : 'Save availability'}
        </button>
        {message ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p> : null}
        {saveError ? <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{saveError}</p> : null}
      </div>
    </form>
  );
}

function TutorAllocationsTab({ tutor, onSaved }: { tutor: TutorRow; onSaved: () => Promise<void> }) {
  const { data, loading, error, reload } = useAsyncResource(loadAdminAllocationManagement, [tutor.id]);
  const [studentId, setStudentId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [rateOverride, setRateOverride] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const tutorAllocations = useMemo(
    () => (data?.allocations ?? []).filter((allocation) => allocation.tutor_id === tutor.id),
    [data?.allocations, tutor.id],
  );

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setSaveError(null);
    try {
      const existing = tutorAllocations.find((allocation) => allocation.student_id === studentId);
      await assignTutorToStudent({
        tutorId: tutor.id,
        studentId,
        subjectId: subjectId || existing?.subject_id || undefined,
        rateOverride: rateOverride.trim() || undefined,
        status: 'active',
        startDate: existing?.start_date || undefined,
        endDate: existing?.end_date || undefined,
        focusNotes: existing?.focus_notes || undefined,
      });
      setStudentId('');
      setSubjectId('');
      setRateOverride('');
      setMessage('Student allocation saved.');
      await Promise.all([reload(), onSaved()]);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save allocation.');
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(id: string) {
    setBusy(true);
    setMessage(null);
    setSaveError(null);
    try {
      await deactivateTutorStudentAllocation(id);
      setMessage('Allocation deactivated.');
      await Promise.all([reload(), onSaved()]);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not deactivate allocation.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState title="Loading student allocations" />;
  if (error) return <ErrorState title="Allocations unavailable" description={error} onRetry={() => void reload()} />;

  return (
    <div className="space-y-4">
      <form className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:grid-cols-4 sm:items-end dark:border-white/10 dark:bg-slate-900" onSubmit={(event) => void assign(event)}>
        <FormField label="Assign student">
          <select required className={inputClassName} value={studentId} onChange={(event) => setStudentId(event.target.value)}>
            <option value="">Choose student</option>
            {(data?.students ?? []).filter((s) => s.status === 'active').map((student) => (
              <option key={student.id} value={student.id}>{student.full_name || student.email || student.id}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Subject (optional)">
          <select className={inputClassName} value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            <option value="">Any subject</option>
            {(data?.subjects ?? []).map((subject) => (
              <option key={subject.id} value={subject.id}>{subject.name}{subject.grade ? ` (${subject.grade})` : ''}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Custom rate (ZAR/h)">
          <TextInput type="number" inputMode="decimal" min="0" step="0.01" placeholder={tutor.hourly_rate != null ? `Default ${tutor.hourly_rate}` : 'e.g. 400.00'} value={rateOverride} onChange={(event) => setRateOverride(event.target.value)} />
        </FormField>
        <button type="submit" disabled={busy} className={financePrimary}>{busy ? 'Saving…' : 'Save allocation'}</button>
      </form>

      {message ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p> : null}
      {saveError ? <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{saveError}</p> : null}

      {tutorAllocations.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
              <tr>
                {['Student', 'Subject', 'Effective hourly rate', 'Status', 'Action'].map((col) => (
                  <th key={col} scope="col" className="whitespace-nowrap px-3 py-2">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {tutorAllocations.map((allocation) => (
                <tr key={allocation.id}>
                  <th scope="row" className="px-3 py-2 font-semibold">{allocation.student_name || allocation.student_id}</th>
                  <td className="px-3 py-2">{allocation.subject_name || allocation.student_grade || 'General'}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                    {allocation.rate_override != null
                      ? <span className="font-semibold text-academy-aegean dark:text-academy-gold">{formatZar(Number(allocation.rate_override))}/h (custom)</span>
                      : tutor.hourly_rate != null
                        ? `${formatZar(Number(tutor.hourly_rate))}/h (default)`
                        : 'Not set'}
                  </td>
                  <td className="px-3 py-2"><StatusBadge value={allocation.status} /></td>
                  <td className="px-3 py-1">
                    {allocation.status === 'active' ? (
                      <button type="button" disabled={busy} className="inline-flex min-h-9 items-center text-xs font-semibold text-red-700 hover:underline dark:text-red-300" onClick={() => void deactivate(allocation.id)}>
                        Deactivate
                      </button>
                    ) : <span className="text-xs text-academy-muted">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-academy-muted">No student allocations assigned to this tutor yet.</p>
      )}
    </div>
  );
}

function TutorPayrollTab({ tutorId, summary }: { tutorId: string; summary?: TutorWorkSummary }) {
  const { data, loading, error, reload } = useAsyncResource(() => loadTutorSessionsAndStatements(tutorId), [tutorId]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');

  async function download(id: string, number: string) {
    if (downloadingId) return;
    setDownloadingId(id);
    setDownloadError('');
    try {
      await downloadTutorPayslip(id, `PAYSLIP-${number}.pdf`);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Could not download payslip.');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-5 dark:border-white/10 dark:bg-white/10">
        {[
          ['Approved sessions', String(summary?.completed_sessions_count ?? 0)],
          ['Hours worked', formatHoursFromMinutes(summary?.approved_minutes)],
          ['Session earnings', formatZar(Number(summary?.approved_earnings ?? 0))],
          ['Pending payouts', formatZar(Number(summary?.pending_payouts ?? 0))],
          ['Paid out', formatZar(Number(summary?.settled_payouts ?? 0))],
        ].map(([label, value]) => (
          <div key={label} className="bg-white px-3 py-2.5 dark:bg-slate-900">
            <dt className="text-xs font-semibold text-academy-muted">{label}</dt>
            <dd className="mt-0.5 text-base font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {downloadError ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">{downloadError}</p> : null}
      {loading ? <LoadingState title="Loading sessions and payslips" /> : null}
      {error ? <ErrorState title="Work history unavailable" description={error} onRetry={() => void reload()} /> : null}

      {data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h4 className="text-sm font-semibold">Payslips &amp; payroll statements</h4>
            {data.statements.length > 0 ? (
              <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                    <tr>
                      <th scope="col" className="px-3 py-2">Period</th>
                      <th scope="col" className="px-3 py-2">Hours</th>
                      <th scope="col" className="px-3 py-2">Net pay</th>
                      <th scope="col" className="px-3 py-2">Status</th>
                      <th scope="col" className="px-3 py-2">Payslip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {data.statements.map((stmt) => (
                      <tr key={stmt.id}>
                        <td className="whitespace-nowrap px-3 py-2">{financeDate(stmt.period_start)}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">{formatHoursFromMinutes(stmt.total_minutes)}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold tabular-nums">{formatZar(Number(stmt.total_amount ?? 0))}</td>
                        <td className="px-3 py-2"><StatusBadge value={stmt.payout_status ?? (stmt.period_status === 'locked' ? 'approved' : 'draft')} /></td>
                        <td className="px-3 py-1">
                          {stmt.id && stmt.invoice_number ? (
                            <button
                              type="button"
                              disabled={Boolean(downloadingId)}
                              className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold"
                              onClick={() => void download(stmt.id!, stmt.invoice_number!)}
                            >
                              <Download size={13} aria-hidden="true" />{downloadingId === stmt.id ? 'PDF…' : 'PDF'}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-sm text-academy-muted">No payroll statements generated yet.</p>
            )}
          </div>

          <div>
            <h4 className="text-sm font-semibold">Recent tutoring sessions</h4>
            {data.sessions.length > 0 ? (
              <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-academy-muted dark:bg-slate-950/60">
                    <tr>
                      <th scope="col" className="px-3 py-2">Date</th>
                      <th scope="col" className="px-3 py-2">Time</th>
                      <th scope="col" className="px-3 py-2">Duration</th>
                      <th scope="col" className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {data.sessions.map((session) => (
                      <tr key={session.id}>
                        <td className="whitespace-nowrap px-3 py-2">{financeDate(session.date)}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">{session.start_time.slice(0, 5)}–{session.end_time.slice(0, 5)}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">{session.duration_minutes} min</td>
                        <td className="px-3 py-2"><StatusBadge value={session.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-sm text-academy-muted">No sessions logged yet.</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CreateTutorForm({ onCreated, onClose }: { onCreated: () => Promise<void>; onClose: () => void }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subjects, setSubjects] = useState<string[]>([]);
  const [grades, setGrades] = useState<string[]>([]);
  const [hourlyRate, setHourlyRate] = useState('');
  const [status, setStatus] = useState<RecordStatus>('pending');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const client = requireSupabase();
      const result = await client.functions.invoke<{ ok: boolean; profileId: string; userId: string }>('admin-invite-user', {
        body: {
          mode: 'invite',
          role: 'tutor',
          fullName,
          email,
          phone: phone.trim() || undefined,
          tutor: {
            subjects,
            grades,
            hourlyRate: hourlyRate.trim() ? Number(hourlyRate) : undefined,
            status,
          },
        },
      });
      if (result.error || !result.data?.ok) throw result.error || new Error('Could not invite tutor.');
      await recordAuditEvent({
        action: 'user.invited',
        entityType: 'profile',
        entityId: result.data.profileId,
        metadata: { role: 'tutor', auth_user_id: result.data.userId },
      });
      setFullName('');
      setEmail('');
      setPhone('');
      setSubjects([]);
      setGrades([]);
      setHourlyRate('');
      setStatus('pending');
      setMessage('Tutor invited and added to the roster.');
      await onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create tutor record.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${financePanel} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-academy-navy dark:text-white">Invite a tutor</h2>
          <p className="mt-0.5 text-sm text-academy-muted">Set up their account, teaching subjects, grades and default hourly rate.</p>
        </div>
        <button type="button" className={financeSecondary} onClick={onClose}>Close</button>
      </div>
      <form className="mt-4" onSubmit={(event) => void submit(event)}>
        <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
          <div className="space-y-3">
            <FormField label="Full name"><TextInput required autoComplete="name" placeholder="e.g. Nandi Mokoena" value={fullName} onChange={(event) => setFullName(event.target.value)} /></FormField>
            <FormField label="Email address"><div className="relative"><Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" /><TextInput required autoComplete="email" className={`${inputClassName} pl-10`} type="email" placeholder="tutor@example.com" value={email} onChange={(event) => setEmail(event.target.value)} /></div></FormField>
            <FormField label="Phone number"><div className="relative"><Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" /><TextInput autoComplete="tel" className={`${inputClassName} pl-10`} placeholder="e.g. 082 123 4567" value={phone} onChange={(event) => setPhone(event.target.value)} /></div></FormField>
          </div>
          <div className="space-y-3 lg:border-l lg:border-slate-200 lg:pl-8 dark:lg:border-white/10">
            <MultiSelect label="Subjects" options={tutorSubjects} value={subjects} onChange={setSubjects} />
            <MultiSelect label="Grades taught" options={tutorGrades} value={grades} onChange={setGrades} />
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Hourly rate (ZAR/h)"><div className="relative"><WalletCards className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" /><TextInput className={`${inputClassName} pl-10`} type="number" min="0" step="0.01" placeholder="350.00" value={hourlyRate} onChange={(event) => setHourlyRate(event.target.value)} /></div></FormField>
              <FormField label="Initial status"><StatusSelect value={status} onChange={setStatus} /></FormField>
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-white/10">
          {message ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p> : null}
          {error ? <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p> : null}
          <button disabled={busy} className={financePrimary} type="submit">
            <Send className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Sending invitation…' : 'Send tutor invite'}
          </button>
        </div>
      </form>
    </section>
  );
}

function MultiSelect({ label, options, value, onChange }: { label: string; options: string[]; value: string[]; onChange: (value: string[]) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-slate-800 dark:text-brand-parchment">{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => {
          const selected = value.includes(option);
          return (
            <button
              key={option}
              aria-pressed={selected}
              className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${selected ? 'border-academy-aegean bg-academy-aegean text-white dark:border-academy-gold dark:bg-academy-gold dark:text-academy-navy' : 'border-slate-200 bg-white text-slate-700 hover:border-academy-aegean/60 dark:border-white/15 dark:bg-slate-900 dark:text-slate-200'}`}
              type="button"
              onClick={() => onChange(selected ? value.filter((item) => item !== option) : [...value, option])}
            >
              <span className={`grid h-3.5 w-3.5 place-items-center rounded-full border ${selected ? 'border-current bg-current text-academy-aegean dark:text-academy-gold' : 'border-current/50'}`} aria-hidden="true">{selected ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : null}</span>
              {option}
            </button>
          );
        })}
      </div>
      <input required value={value.length ? 'selected' : ''} className="sr-only" aria-label={`${label} selection`} onChange={() => undefined} />
    </fieldset>
  );
}

function TutorVettingForm({ tutorId, onRecorded }: { tutorId: string; onRecorded: () => Promise<void> }) {
  const { data: current, loading, error: loadError, reload } = useAsyncResource(() => loadTutorVetting(tutorId), [tutorId]);
  const [status, setStatus] = useState<TutorVettingStatus>('pending');
  const [reviewedAt, setReviewedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiresAt, setExpiresAt] = useState('');
  const [evidenceReference, setEvidenceReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await recordTutorVetting({ tutorId, status, reviewedAt, expiresAt, evidenceReference });
      setMessage('Vetting record saved. Active placements are allowed only while approval remains in date.');
      await reload();
      await onRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record tutor vetting.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 border-t border-amber-200 pt-4 dark:border-amber-400/20">
      <h4 className="font-semibold text-academy-navy dark:text-white">Safeguarding verification</h4>
      <p className="mt-1 text-sm text-academy-muted">Record the decision and restricted-register reference only.</p>
      {loading ? <p className="mt-2 text-sm text-academy-muted">Loading verification…</p> : null}
      {loadError ? <p className="mt-2 text-sm font-semibold text-red-700">{loadError}</p> : null}
      {current ? (
        <p className="mt-2 text-sm">
          Current: <span className="font-semibold capitalize">{current.status}</span>
          {current.reviewed_at ? ` · reviewed ${financeDate(current.reviewed_at.slice(0, 10))}` : ''}
          {current.expires_at ? ` · expires ${financeDate(current.expires_at.slice(0, 10))}` : ''}
          {current.evidence_reference ? ` · ${current.evidence_reference}` : ''}
        </p>
      ) : null}
      <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => void submit(event)}>
        <FormField label="Decision">
          <select className={inputClassName} value={status} onChange={(event) => setStatus(event.target.value as TutorVettingStatus)}>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
          </select>
        </FormField>
        <FormField label="Reviewed date"><TextInput required type="date" value={reviewedAt} onChange={(event) => setReviewedAt(event.target.value)} /></FormField>
        <FormField label="Expiry date"><TextInput required={status === 'approved'} type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></FormField>
        <FormField label="Register reference"><TextInput required={status === 'approved'} value={evidenceReference} onChange={(event) => setEvidenceReference(event.target.value)} placeholder="e.g. SG-2026-0042" /></FormField>
        <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3">
          <button disabled={busy} className={financeSecondary} type="submit">{busy ? 'Saving…' : 'Save safeguarding verification'}</button>
          {message ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p> : null}
          {error ? <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p> : null}
        </div>
      </form>
    </section>
  );
}

function ResendInviteButton({ profileId, email, role }: { profileId: string; email?: string; role: 'tutor' }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const result = await requireSupabase().functions.invoke<{ ok: boolean; inviteUrl?: string }>('admin-invite-user', {
        body: { mode: 'resend_invite', profileId },
      });
      if (result.error || !result.data?.ok || !result.data.inviteUrl) throw result.error || new Error('Could not generate tutor sign-in link.');
      await navigator.clipboard.writeText(result.data.inviteUrl);
      await recordAuditEvent({ action: 'user.invite_resent', entityType: 'profile', entityId: profileId, metadata: { role } });
      setMessage(`A fresh sign-in link for ${email || 'this tutor'} was copied.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate tutor sign-in link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 border-t border-slate-200 pt-4 dark:border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-semibold text-academy-navy dark:text-white">Invitation link</h4>
          <p className="text-xs text-academy-muted">Generate and copy a fresh sign-in link if the original invite expired.</p>
        </div>
        <button type="button" disabled={busy || !email} onClick={() => void resend()} className={financeSecondary}>
          {busy ? 'Generating link…' : 'Copy fresh tutor sign-in link'}
        </button>
      </div>
      {message ? <p role="status" className="mt-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p> : null}
      {error ? <p role="alert" className="mt-2 text-sm font-semibold text-red-700 dark:text-red-300">{error}</p> : null}
    </section>
  );
}

function TutorDeletionAction({
  tutor,
  onDeleted,
}: {
  tutor: Tutor & { full_name?: string; email?: string };
  onDeleted: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function removeTutor() {
    const tutorName = tutor.full_name || 'this tutor';
    const confirmed = window.confirm(
      `Permanently delete ${tutorName}'s account and personal data? Their access and documents will be removed. Finance and audit records are retained without personal details.`,
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      await deleteTutorAccount({ tutorId: tutor.id, reason: 'Deleted by platform administrator' });
      await onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete tutor account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 border-t border-red-200 pt-4 dark:border-red-900/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-semibold text-red-800 dark:text-red-300">Delete tutor account</h4>
          <p className="text-xs text-academy-muted">Removes access, documents, availability and personal details. Financial history is retained.</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void removeTutor()}
          className="inline-flex min-h-10 items-center rounded-lg bg-red-700 px-3.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
        >
          {busy ? 'Deleting tutor…' : 'Delete tutor account'}
        </button>
      </div>
      {error ? <p role="alert" className="mt-2 text-sm font-semibold text-red-700 dark:text-red-300">{error}</p> : null}
    </section>
  );
}

function StatusSelect({ value, onChange }: { value: RecordStatus; onChange: (status: RecordStatus) => void }) {
  return (
    <select className={inputClassName} value={value} onChange={(event) => onChange(event.target.value as RecordStatus)}>
      <option value="pending">Pending</option>
      <option value="active">Active</option>
      <option value="approved">Approved</option>
      <option value="inactive">Inactive</option>
      <option value="suspended">Suspended</option>
    </select>
  );
}

function formatQualificationBand(value: string | null | undefined) {
  if (!value) return 'Qualification pending';
  return qualificationBands.find((band) => band.value === value)?.label ?? value;
}

function normalizeStatus(value: string): RecordStatus {
  return value === 'active' || value === 'inactive' || value === 'approved' || value === 'suspended' ? value : 'pending';
}

function normalizeApprovalStatus(value: string | null | undefined): TutorApprovalStatus {
  return value === 'pending' || value === 'under_review' || value === 'approved' || value === 'rejected' || value === 'changes_requested'
    ? value
    : 'approved';
}

function isDeletedTutor(tutor: { email?: string }) {
  return tutor.email?.endsWith('@removed.invalid') ?? false;
}
