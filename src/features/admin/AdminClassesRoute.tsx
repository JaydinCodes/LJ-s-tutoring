import { BookOpen, ChevronDown, ChevronUp, Plus, Search, Users, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { Card } from '../../components/ui/Card';
import { FormField, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { RecordStatus } from '../../types/lms';
import {
  archiveClassRecord,
  assignStudentToClass,
  createClassRecord,
  removeStudentFromClass,
  updateClassRecord,
  type ClassInput,
} from './classManagementMutations';
import type { AdminClassManagementView, AdminClassRecord } from './classManagementRepository';
import { ClassProgrammePanel } from './ClassProgrammePanel';
import { loadAdminClassManagement } from './classManagementRepository';

const AdminMoodleSyncPanel = lazy(() =>
  import('./AdminMoodleSyncPanel').then((module) => ({ default: module.AdminMoodleSyncPanel })),
);

const selectClassName =
  'min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-academy-aegean focus:outline-none focus:ring-2 focus:ring-academy-aegean/25 dark:border-white/15 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-academy-gold dark:focus:ring-academy-gold/25';

export function AdminClassesRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadAdminClassManagement, []);
  const [searchParams, setSearchParams] = useSearchParams();
  const classId = searchParams.get('class');
  const activeTab = searchParams.get('tab') === 'moodle' ? 'moodle' : 'classes';
  const [createOpen, setCreateOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const setTab = (tab: 'classes' | 'moodle') => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'moodle') next.set('tab', 'moodle');
    else next.delete('tab');
    setSearchParams(next, { replace: true });
  };

  const stats = useMemo(() => {
    const classes = data?.classes ?? [];
    const activeClasses = classes.filter((item) => item.status === 'active');
    const totalEnrolments = activeClasses.reduce(
      (sum, item) => sum + item.enrolled_students.filter((s) => s.enrollment_status === 'active').length,
      0,
    );
    const assignedTutors = new Set(activeClasses.map((item) => item.tutor_id).filter(Boolean)).size;
    return {
      activeCount: activeClasses.length,
      totalCount: classes.length,
      totalEnrolments,
      assignedTutors,
    };
  }, [data]);

  const filteredClasses = useMemo(() => {
    const classes = data?.classes ?? [];
    const term = search.trim().toLowerCase();
    return classes.filter((cls) => {
      if (classId && cls.id !== classId) return false;
      if (statusFilter === 'active' && cls.status !== 'active') return false;
      if (statusFilter === 'inactive' && cls.status === 'active') return false;
      if (!term) return true;
      return [cls.name, cls.tutor_name, cls.subject_name, cls.grade, cls.location]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [classId, data, search, statusFilter]);

  return (
    <DashboardShell
      title="Classes & Moodle"
      subtitle="Manage cohorts, tutor assignments, student enrolments, and 1-click Moodle course sync."
      section="admin"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Classes workspace views"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-slate-900"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'classes'}
            onClick={() => setTab('classes')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
              activeTab === 'classes'
                ? 'bg-academy-navy text-white shadow-sm dark:bg-white/15 dark:text-white'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Users size={15} aria-hidden="true" />
            Classes &amp; enrolments
            {data ? (
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs tabular-nums">
                {stats.activeCount}
              </span>
            ) : null}
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'moodle'}
            onClick={() => setTab('moodle')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
              activeTab === 'moodle'
                ? 'bg-academy-navy text-white shadow-sm dark:bg-white/15 dark:text-white'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <BookOpen size={15} aria-hidden="true" />
            Moodle 1-Click Sync
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen((open) => !open)}
          aria-expanded={createOpen}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-academy-gold px-4 py-2 text-sm font-semibold text-academy-navy shadow-sm transition hover:bg-academy-gold/90"
        >
          {createOpen ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
          {createOpen ? 'Close form' : 'New class'}
        </button>
      </div>

      {data ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm dark:border-white/10 dark:bg-slate-900/90">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active classes</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
              {stats.activeCount}
              <span className="ml-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">of {stats.totalCount} total</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm dark:border-white/10 dark:bg-slate-900/90">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active enrolments</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950 dark:text-white">{stats.totalEnrolments}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm dark:border-white/10 dark:bg-slate-900/90">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Assigned tutors</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950 dark:text-white">{stats.assignedTutors}</p>
          </div>
        </div>
      ) : null}

      {createOpen ? (
        <CreateClassForm
          data={data ?? undefined}
          onSaved={async () => {
            await reload();
            setCreateOpen(false);
          }}
        />
      ) : null}

      {loading ? (
        <Card>
          <LoadingState title="Loading classes" description="Fetching cohorts, enrolments, tutors, and NGO links..." />
        </Card>
      ) : null}

      {error ? (
        <Card>
          <ErrorState title="Classes unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/admin" />
        </Card>
      ) : null}

      {data && activeTab === 'moodle' ? (
        <Suspense
          fallback={
            <Card>
              <p className="text-sm text-slate-600 dark:text-slate-300" role="status">
                Loading Moodle 1-click sync…
              </p>
            </Card>
          }
        >
          <AdminMoodleSyncPanel classes={data.classes} />
        </Suspense>
      ) : null}

      {data && activeTab === 'classes' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-[220px] flex-1">
              <span className="sr-only">Search classes</span>
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search class, tutor, subject, or grade…"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-academy-aegean focus:outline-none focus:ring-2 focus:ring-academy-aegean/25 dark:border-white/15 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-academy-gold"
              />
            </label>
            <select
              aria-label="Filter classes by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as 'all' | 'active' | 'inactive')}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 dark:border-white/15 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">All statuses ({stats.totalCount})</option>
              <option value="active">Active only ({stats.activeCount})</option>
              <option value="inactive">Archived / other ({stats.totalCount - stats.activeCount})</option>
            </select>
          </div>

          {classId ? <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" to="/dashboard/admin/classes">Show all classes</Link> : null}
          {!filteredClasses.length ? (
            <Card>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {data.classes.length === 0
                  ? 'No classes or cohorts have been created yet. Use "New class" above to create your first cohort.'
                  : 'No classes match your current search or filter.'}
              </p>
            </Card>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {filteredClasses.map((classRecord) => (
                <ClassCard
                  key={classRecord.id}
                  classRecord={classRecord}
                  data={data}
                  onSaved={reload}
                  onOpenMoodle={() => setTab('moodle')}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </DashboardShell>
  );
}

function CreateClassForm({ data, onSaved }: { data?: AdminClassManagementView; onSaved: () => Promise<void> }) {
  const empty = emptyClassInput();
  const [input, setInput] = useState<ClassInput>(empty);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await createClassRecord(input);
      setInput(emptyClassInput());
      setMessage('Class created.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create class.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Create class or cohort</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Group learners, tutors, subjects, schedules, and NGO rollout context. You can link it to Moodle immediately after creation.
          </p>
        </div>
        <StatusBadge value="admin_only" />
      </div>
      <ClassFields
        data={data}
        input={input}
        onChange={setInput}
        onSubmit={submit}
        busy={busy}
        submitLabel="Create class"
        message={message}
        error={error}
      />
    </Card>
  );
}

function ClassCard({
  classRecord,
  data,
  onSaved,
  onOpenMoodle,
}: {
  classRecord: AdminClassRecord;
  data: AdminClassManagementView;
  onSaved: () => Promise<void>;
  onOpenMoodle: () => void;
}) {
  const [params] = useSearchParams();
  const [input, setInput] = useState<ClassInput>(classInputFromRecord(classRecord));
  const [studentId, setStudentId] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      await updateClassRecord(classRecord.id, input);
      setMessage('Class updated.');
      setEditing(false);
    });
  }

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await action();
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Class update failed.');
    } finally {
      setBusy(false);
    }
  }

  const activeStudents = classRecord.enrolled_students.filter((student) => student.enrollment_status === 'active');
  const enrolledIds = new Set(activeStudents.map((s) => s.id));
  const assignableStudents = data.students.filter((s) => !enrolledIds.has(s.id));
  const scheduleSummary = [classRecord.day_of_week, classRecord.start_time, classRecord.end_time].filter(Boolean).join(' · ');

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/90">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-950 dark:text-white">{classRecord.name}</h3>
            <StatusBadge value={classRecord.status} />
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {[classRecord.tutor_name || 'No tutor', classRecord.subject_name, classRecord.grade].filter(Boolean).join(' · ')}
          </p>
          {scheduleSummary || classRecord.location ? (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {[scheduleSummary, classRecord.location].filter(Boolean).join(' · ')}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {classRecord.status === 'active' ? (
            <button
              type="button"
              onClick={onOpenMoodle}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <BookOpen size={13} aria-hidden="true" />
              Moodle sync
            </button>
          ) : null}
          <button
            type="button"
            aria-expanded={editing}
            onClick={() => setEditing((open) => !open)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
          >
            {editing ? 'Close' : 'Edit'}
            {editing ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <ClassProgrammePanel classRecord={classRecord}
        pricingInitiallyOpen={params.get('class') === classRecord.id && params.get('programme') === 'pricing'} />

      {message ? (
        <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </p>
      ) : null}

      {editing ? (
        <div className="mt-4 border-t border-slate-200 pt-4 dark:border-white/10">
          <ClassFields
            data={data}
            input={input}
            onChange={setInput}
            onSubmit={submit}
            busy={busy}
            submitLabel="Save class"
            message={null}
            error={null}
          />
          <div className="mt-3 flex justify-end border-t border-slate-100 pt-3 dark:border-white/5">
            <button
              disabled={busy || classRecord.status === 'inactive'}
              className="min-h-[38px] rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/70 dark:text-rose-300 dark:hover:bg-rose-950/40"
              type="button"
              onClick={() =>
                void runAction(async () => {
                  await archiveClassRecord(classRecord.id);
                  setMessage('Class archived.');
                  setEditing(false);
                })
              }
            >
              Archive class
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-4 border-t border-slate-200/80 pt-4 dark:border-white/10">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Enrolled students ({activeStudents.length})
          </h4>
        </div>

        {activeStudents.length ? (
          <div className="mt-2.5 grid gap-1.5">
            {activeStudents.map((student) => (
              <div
                key={student.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/[0.04]"
              >
                <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                  {student.full_name || student.email || student.id}
                </span>
                <button
                  disabled={busy}
                  className="text-xs font-semibold text-rose-700 hover:underline disabled:opacity-50 dark:text-rose-300"
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      await removeStudentFromClass(classRecord.id, student.id);
                      setMessage('Student removed from class.');
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2.5 text-sm text-slate-500 dark:text-slate-400">No active students assigned yet.</p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <select
            aria-label={`Assign student to ${classRecord.name}`}
            className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-slate-950 dark:text-slate-100"
            value={studentId}
            onChange={(event) => setStudentId(event.target.value)}
          >
            <option value="">Add student to class…</option>
            {assignableStudents.map((student) => (
              <option key={student.id} value={student.id}>
                {student.full_name || student.email || student.id}
              </option>
            ))}
          </select>
          <button
            disabled={busy || !studentId}
            className="min-h-[42px] rounded-xl bg-academy-navy px-4 py-2 text-sm font-semibold text-white transition hover:bg-academy-navy/90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-academy-gold dark:text-academy-navy dark:hover:bg-academy-gold/90"
            type="button"
            onClick={() =>
              void runAction(async () => {
                await assignStudentToClass(classRecord.id, studentId);
                setStudentId('');
                setMessage('Student assigned.');
              })
            }
          >
            Assign
          </button>
        </div>
      </div>
    </article>
  );
}

function ClassFields({
  data,
  input,
  onChange,
  onSubmit,
  busy,
  submitLabel,
  message,
  error,
}: {
  data?: AdminClassManagementView;
  input: ClassInput;
  onChange: (input: ClassInput) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  submitLabel: string;
  message: string | null;
  error: string | null;
}) {
  const update = (patch: Partial<ClassInput>) => onChange({ ...input, ...patch });
  return (
    <form className="mt-4 grid gap-4 lg:grid-cols-2" onSubmit={onSubmit}>
      <FormField label="Class name">
        <TextInput required value={input.name} onChange={(event) => update({ name: event.target.value })} />
      </FormField>
      <FormField label="Tutor">
        <select required className={selectClassName} value={input.tutorId} onChange={(event) => update({ tutorId: event.target.value })}>
          <option value="">Choose tutor</option>
          {(data?.tutors || []).map((tutor) => (
            <option key={tutor.id} value={tutor.id}>
              {tutor.full_name || tutor.email || tutor.id}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Subject">
        <select className={selectClassName} value={input.subjectId || ''} onChange={(event) => update({ subjectId: event.target.value })}>
          <option value="">No subject</option>
          {(data?.subjects || []).map((subject) => (
            <option key={subject.id} value={subject.id}>
              {[subject.name, subject.grade].filter(Boolean).join(' | ')}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Grade">
        <TextInput value={input.grade || ''} onChange={(event) => update({ grade: event.target.value })} placeholder="Grade 9" />
      </FormField>
      <FormField label="Location">
        <TextInput value={input.location || ''} onChange={(event) => update({ location: event.target.value })} />
      </FormField>
      <FormField label="Day of week">
        <TextInput value={input.dayOfWeek || ''} onChange={(event) => update({ dayOfWeek: event.target.value })} placeholder="Tuesday" />
      </FormField>
      <FormField label="Start time">
        <TextInput type="time" value={input.startTime || ''} onChange={(event) => update({ startTime: event.target.value })} />
      </FormField>
      <FormField label="End time">
        <TextInput type="time" value={input.endTime || ''} onChange={(event) => update({ endTime: event.target.value })} />
      </FormField>
      <FormField label="NGO partner">
        <select className={selectClassName} value={input.ngoPartnerId || ''} onChange={(event) => update({ ngoPartnerId: event.target.value })}>
          <option value="">Direct / none</option>
          {(data?.ngoPartners || []).map((partner) => (
            <option key={partner.id} value={partner.id}>
              {partner.name}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Status">
        <StatusSelect value={input.status} onChange={(status) => update({ status })} />
      </FormField>
      <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
        <button
          disabled={busy}
          className="min-h-[42px] rounded-xl bg-academy-gold px-5 py-2 text-sm font-semibold text-academy-navy transition hover:bg-academy-gold/90 disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
        >
          {busy ? 'Saving...' : submitLabel}
        </button>
        {message ? <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p> : null}
        {error ? <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">{error}</p> : null}
      </div>
    </form>
  );
}

function StatusSelect({ value, onChange }: { value: RecordStatus; onChange: (status: RecordStatus) => void }) {
  return (
    <select className={selectClassName} value={value} onChange={(event) => onChange(event.target.value as RecordStatus)}>
      <option value="active">Active</option>
      <option value="pending">Pending</option>
      <option value="inactive">Archived / inactive</option>
      <option value="suspended">Suspended</option>
    </select>
  );
}

function emptyClassInput(): ClassInput {
  return {
    name: '',
    tutorId: '',
    subjectId: '',
    grade: '',
    location: '',
    dayOfWeek: '',
    startTime: '',
    endTime: '',
    ngoPartnerId: '',
    status: 'active',
  };
}

function classInputFromRecord(classRecord: AdminClassRecord): ClassInput {
  return {
    name: classRecord.name,
    tutorId: classRecord.tutor_id,
    subjectId: classRecord.subject_id || '',
    grade: classRecord.grade || '',
    location: classRecord.location || '',
    dayOfWeek: classRecord.day_of_week || '',
    startTime: classRecord.start_time || '',
    endTime: classRecord.end_time || '',
    ngoPartnerId: classRecord.ngo_partner_id || '',
    status: classRecord.status,
  };
}
