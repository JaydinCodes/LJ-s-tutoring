import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { FormField, inputClassName, TextArea, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { RecordStatus } from '../../types/lms';
import { financeToday, formatZar } from './adminFinanceRepository';
import { AllocationPersonSelect, type AllocationPerson } from './AllocationPersonSelect';
import { loadAdminAllocationManagement, type AdminSubjectOption, type AdminTutorStudentAllocation } from './allocationManagementRepository';
import { assignTutorToStudent, deactivateTutorStudentAllocation, updateTutorStudentAllocation, type AllocationInput } from './allocationManagementMutations';

const panel = 'rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900';
const actionButton = 'inline-flex min-h-9 items-center rounded-lg px-2 text-xs font-semibold text-brand-aegean hover:underline focus-visible:outline focus-visible:outline-2 dark:text-brand-gold';
const primaryButton = 'academy-btn academy-btn-primary min-h-11 disabled:cursor-not-allowed disabled:opacity-60';
const errorClass = 'text-sm font-semibold text-red-700 dark:text-red-300';
const cell = 'px-3 py-2';
const pageSize = 25;
type AllocationAction = 'edit' | 'reassign' | 'remove' | 'view';

export function AdminAllocationsRoute() {
  const [params] = useSearchParams();
  const requestedStudent = params.get('student');
  const { data, loading, error, reload } = useAsyncResource(loadAdminAllocationManagement, []);
  const [editor, setEditor] = useState<{ action: AllocationAction; row: AdminTutorStudentAllocation } | null>(null);
  const [notice, setNotice] = useState('');
  const students = data?.students.filter((student) => student.status === 'active').map(toPerson) ?? [];
  const tutors = data?.tutors.filter((tutor) => tutor.eligible).map(toPerson) ?? [];

  async function saved(message: string) {
    setNotice(message);
    await reload();
  }

  return (
    <DashboardShell title="Tutor Allocations" subtitle="Manage student access to tutors." section="admin">
      {!data && loading ? <LoadingState title="Loading tutor allocations" /> : null}
      {error ? <ErrorState title="Could not load allocations" description={error} onRetry={() => void reload()} /> : null}
      {data ? (
        <div className="space-y-4">
          <CreateAllocationForm
            initialStudentId={students.find((student) => student.id === requestedStudent)?.id}
            initialTutorId={tutors.find((tutor) => tutor.id === params.get('tutor'))?.id}
            initialSubjectId={data.subjects.find((subject) => subject.id === params.get('subject'))?.id}
            students={students}
            tutors={tutors}
            subjects={data.subjects}
            onSaved={saved}
          />
          {notice ? <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p> : null}
          <AllocationsTable rows={data.allocations} onAction={(action, row) => {
            setNotice('');
            setEditor({ action, row });
          }} />
          {editor ? (
            <AllocationDialog
              key={`${editor.row.id}-${editor.action}`}
              action={editor.action}
              row={editor.row}
              tutors={tutors}
              subjects={data.subjects}
              onClose={() => setEditor(null)}
              onSaved={saved}
              reload={reload}
            />
          ) : null}
        </div>
      ) : null}
    </DashboardShell>
  );
}

function toPerson(person: { id: string; full_name?: string; email?: string; grade?: string | null }): AllocationPerson {
  return {
    id: person.id,
    name: person.full_name || person.email || person.id,
    detail: [person.grade, person.email].filter(Boolean).join(' · '),
  };
}

function newAllocation(): AllocationInput {
  return { studentId: '', tutorId: '', status: 'active', startDate: financeToday() };
}

function CreateAllocationForm({ initialStudentId, initialTutorId, initialSubjectId, students, tutors, subjects, onSaved }: {
  initialStudentId?: string;
  initialTutorId?: string;
  initialSubjectId?: string;
  students: AllocationPerson[];
  tutors: AllocationPerson[];
  subjects: AdminSubjectOption[];
  onSaved: (message: string) => Promise<void>;
}) {
  const [input, setInput] = useState<AllocationInput>(() => ({
    ...newAllocation(), studentId: initialStudentId ?? '', tutorId: initialTutorId ?? '', subjectId: initialSubjectId,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const details = useRef<HTMLDetailsElement>(null);
  const ready = Boolean(input.studentId && input.tutorId);

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setError('');
    try {
      await assignTutorToStudent(input);
      setInput(newAllocation());
      if (details.current) details.current.open = false;
      await onSaved('Student assigned.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign the student.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panel} aria-labelledby="assign-title">
      <h2 id="assign-title" className="mb-3 text-base font-semibold text-slate-900 dark:text-white">Assign student to tutor</h2>
      <form noValidate onSubmit={(event) => void assign(event)}>
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <AllocationPersonSelect label="Student" options={students} value={input.studentId} onChange={(studentId) => setInput((current) => ({ ...current, studentId }))} />
            <AllocationPersonSelect label="Tutor" options={tutors} value={input.tutorId} onChange={(tutorId) => setInput((current) => ({ ...current, tutorId }))} />
            <button className={primaryButton} type="submit" disabled={!ready || busy}>{busy ? 'Assigning…' : 'Assign'}</button>
          </div>
          <details ref={details} className="group">
            <AdvancedSummary />
            <AdvancedFields input={input} subjects={subjects} onChange={setInput} />
          </details>
        </fieldset>
        {error ? <p role="alert" className={`mt-2 ${errorClass}`}>{error}</p> : null}
      </form>
    </section>
  );
}

function AllocationsTable({ rows, onAction }: {
  rows: AdminTutorStudentAllocation[];
  onAction: (action: AllocationAction, row: AdminTutorStudentAllocation) => void;
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const terms = search.toLocaleLowerCase().trim().split(/\s+/);
  const matches = rows.filter((row) => {
    if (status !== 'all' && row.status !== status) return false;
    const searchable = [row.student_name, row.student_email, row.student_grade, row.tutor_name, row.tutor_email,
      row.subject_name || 'General', row.status].join(' ').toLocaleLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(matches.length / pageSize) - 1));
  const first = visiblePage * pageSize;

  return (
    <section className={panel} aria-labelledby="allocation-table-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="allocation-table-title" className="text-base font-semibold text-slate-900 dark:text-white">Allocations</h2>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <TextInput type="search" className={`${inputClassName} min-h-10 flex-1 sm:w-56`} aria-label="Search allocations" placeholder="Search student, tutor or subject" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
          <select className={`${inputClassName} min-h-10 w-auto`} aria-label="Filter by allocation status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="pending">Pending</option>
            <option value="suspended">Suspended</option>
            <option value="approved">Approved</option>
          </select>
        </div>
      </div>
      {matches.length ? (
        // Enable keyboard scrolling when the table is wider than the viewport.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700" tabIndex={0} role="region" aria-label="Allocation records">
          <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-200">
              <tr>{['Student', 'Tutor', 'Subject', 'Hourly rate', 'Status', 'Actions'].map((label) => <th key={label} scope="col" className={`${cell} whitespace-nowrap`}>{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {matches.slice(first, first + pageSize).map((row) => (
                <tr key={row.id}>
                  <th scope="row" className={`${cell} whitespace-nowrap font-semibold text-slate-900 dark:text-white`}>{studentName(row)}</th>
                  <td className={`${cell} whitespace-nowrap`}>{tutorName(row)}</td>
                  <td className={cell}>{row.subject_name || 'General'}</td>
                  <td className={`${cell} whitespace-nowrap tabular-nums`}>
                    {row.rate_override != null ? `${formatZar(Number(row.rate_override))} custom` : row.tutor_hourly_rate != null ? `${formatZar(row.tutor_hourly_rate)} default` : 'Not set'}
                  </td>
                  <td className={cell}><StatusBadge value={row.status} /></td>
                  <td className="px-1 py-1">
                    <div className="flex items-center">
                      {row.status === 'inactive' ? <button type="button" className={actionButton} onClick={() => onAction('view', row)}>View</button> : (
                        <>
                          <button type="button" className={actionButton} onClick={() => onAction('edit', row)}>Edit</button>
                          {row.status === 'active' ? <button type="button" className={actionButton} onClick={() => onAction('reassign', row)}>Reassign</button> : null}
                          <button type="button" className={actionButton} onClick={() => onAction('remove', row)}>Remove</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="py-4 text-sm text-slate-600 dark:text-slate-300">{rows.length ? 'No allocations match your search.' : 'No tutor allocations yet.'}</p>}
      {matches.length > pageSize ? (
        <nav aria-label="Allocation pages" className="mt-2 flex items-center justify-end gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>{first + 1}–{Math.min(first + pageSize, matches.length)} of {matches.length}</span>
          <button type="button" className={`${actionButton} disabled:opacity-50`} disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>Previous</button>
          <button type="button" className={`${actionButton} disabled:opacity-50`} disabled={first + pageSize >= matches.length} onClick={() => setPage(visiblePage + 1)}>Next</button>
        </nav>
      ) : null}
    </section>
  );
}

function studentName(row: AdminTutorStudentAllocation) {
  return row.student_name || row.student_email || row.student_id;
}

function tutorName(row: AdminTutorStudentAllocation) {
  return row.tutor_name || row.tutor_email || row.tutor_id;
}

const dialogTitle: Record<AllocationAction, string> = {
  edit: 'Edit allocation', reassign: 'Reassign student', remove: 'Remove allocation', view: 'Allocation history',
};

function AllocationDialog({ action, row, tutors, subjects, onClose, onSaved, reload }: {
  action: AllocationAction;
  row: AdminTutorStudentAllocation;
  tutors: AllocationPerson[];
  subjects: AdminSubjectOption[];
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
  reload: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reassigning = action === 'reassign';
  const [input, setInput] = useState<AllocationInput>(() => ({
    tutorId: reassigning ? '' : row.tutor_id,
    studentId: row.student_id,
    subjectId: row.subject_id ?? '',
    rateOverride: reassigning || row.rate_override == null ? '' : String(row.rate_override),
    status: row.status,
    startDate: reassigning ? financeToday() : row.start_date ?? '',
    endDate: reassigning ? '' : row.end_date ?? '',
    focusNotes: reassigning ? '' : row.focus_notes ?? '',
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function close() {
    dialog.current?.close();
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || action === 'view' || !input.tutorId) return;
    setBusy(true);
    setError('');
    try {
      if (action === 'remove') {
        await deactivateTutorStudentAllocation(row.id, row.updated_at);
      } else {
        await updateTutorStudentAllocation(row, input);
      }
      close();
      await onSaved(action === 'remove' ? 'Allocation removed.' : reassigning ? 'Student reassigned.' : 'Allocation updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the allocation.');
      await reload();
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="allocation-dialog-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 backdrop:bg-slate-950/60 dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:p-5"
      onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}
    >
      <h2 id="allocation-dialog-title" className="text-lg font-semibold">{dialogTitle[action]}</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{studentName(row)} · {tutorName(row)}</p>
      <form className="mt-4 space-y-4" noValidate onSubmit={(event) => void submit(event)}>
        {action === 'remove' ? (
          <p className="text-sm text-slate-700 dark:text-slate-200">This removes access granted by the allocation and keeps its session and payroll history.</p>
        ) : (
          <fieldset className="min-w-0 space-y-3" disabled={busy || action === 'view'}>
            {reassigning ? <AllocationPersonSelect label="New tutor" options={tutors.filter((tutor) => tutor.id !== row.tutor_id)} value={input.tutorId} onChange={(tutorId) => setInput((current) => ({ ...current, tutorId }))} /> : null}
            {action === 'view' ? <p className="text-sm text-slate-600 dark:text-slate-300">Ended {new Date(row.updated_at).toLocaleDateString('en-ZA', { timeZone: 'Africa/Johannesburg' })}</p> : null}
            <details open={action !== 'reassign'} className="group">
              <AdvancedSummary />
              <AdvancedFields input={input} subjects={subjects} onChange={setInput} editing={action === 'edit'} />
            </details>
          </fieldset>
        )}
        {error ? <p role="alert" className={errorClass}>{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" disabled={busy} className="academy-btn academy-btn-outline min-h-11" onClick={close}>{action === 'view' ? 'Close' : 'Cancel'}</button>
          {action !== 'view' ? <button type="submit" className={action === 'remove' ? 'min-h-11 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60 dark:bg-red-800 dark:hover:bg-red-700' : primaryButton} disabled={busy || !input.tutorId}>
            {busy ? 'Saving…' : action === 'remove' ? 'Remove allocation' : reassigning ? 'Reassign' : 'Save changes'}
          </button> : null}
        </div>
      </form>
    </dialog>
  );
}

function AdvancedSummary() {
  return <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-brand-aegean focus-visible:outline focus-visible:outline-2 dark:text-brand-gold [&::-webkit-details-marker]:hidden">
    <ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-180" /> Advanced settings
  </summary>;
}

function AdvancedFields({ input, subjects, onChange, editing = false }: {
  input: AllocationInput;
  subjects: AdminSubjectOption[];
  onChange: (input: AllocationInput) => void;
  editing?: boolean;
}) {
  const update = (patch: Partial<AllocationInput>) => onChange({ ...input, ...patch });
  return (
    <div className="mt-2 grid gap-3 border-t border-slate-200 pt-3 dark:border-slate-700 sm:grid-cols-2">
      <FormField label="Subject">
        <select className={inputClassName} value={input.subjectId ?? ''} onChange={(event) => update({ subjectId: event.target.value })}>
          <option value="">General</option>
          {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}{subject.grade ? ` (${subject.grade})` : ''}</option>)}
        </select>
      </FormField>
      <FormField label="Custom hourly rate (ZAR)" hint={editing ? 'Leave blank for the tutor rate. Rate and subject changes apply to newly scheduled sessions.' : undefined}>
        <TextInput inputMode="decimal" placeholder="Use tutor rate" value={input.rateOverride ?? ''} onChange={(event) => update({ rateOverride: event.target.value })} />
      </FormField>
      <FormField label="Start date"><TextInput type="date" value={input.startDate ?? ''} onChange={(event) => update({ startDate: event.target.value })} /></FormField>
      <FormField label="End date (optional)"><TextInput type="date" value={input.endDate ?? ''} onChange={(event) => update({ endDate: event.target.value })} /></FormField>
      {editing ? <FormField label="Status">
        <select className={inputClassName} value={input.status} onChange={(event) => update({ status: event.target.value as RecordStatus })}>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="suspended">Suspended</option>
          {input.status === 'approved' ? <option value="approved">Approved</option> : null}
        </select>
      </FormField> : null}
      <div className="sm:col-span-2"><FormField label="Focus notes (optional)">
        <TextArea rows={2} className={`${inputClassName} resize-y`} value={input.focusNotes ?? ''} onChange={(event) => update({ focusNotes: event.target.value })} />
      </FormField></div>
    </div>
  );
}
