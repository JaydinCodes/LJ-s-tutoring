import type { FormEvent } from 'react';
import { useState } from 'react';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { Card } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { FormField, TextArea, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { RecordStatus } from '../../types/lms';
import { formatZar } from './adminFinanceRepository';
import type { AdminAllocationManagementView, AdminTutorStudentAllocation } from './allocationManagementRepository';
import { loadAdminAllocationManagement } from './allocationManagementRepository';
import { assignTutorToStudent, deactivateTutorStudentAllocation, updateTutorStudentAllocation, type AllocationInput } from './allocationManagementMutations';

export function AdminAllocationsRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadAdminAllocationManagement, []);
  const [selectedAllocationId, setSelectedAllocationId] = useState<string | null>(null);
  const selectedAllocation = data?.allocations.find((allocation) => allocation.id === selectedAllocationId) || null;

  return (
    <DashboardShell title="Tutor Allocations" subtitle="Assign learners to tutors and preserve allocation history for operations and reporting." section="admin">
      <CreateAllocationForm data={data ?? undefined} onSaved={reload} />
      <Card>
        {loading ? <LoadingState title="Loading tutor allocations" description="Fetching learner-to-tutor access links..." /> : null}
        {error ? <ErrorState title="Allocations unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/admin" /> : null}
        {data ? (
          <div className="space-y-5">
            <DataTable<AdminTutorStudentAllocation>
              rows={data.allocations}
              empty="No tutor-student allocations have been created yet."
              columns={[
                { key: 'student', label: 'Student', render: (row) => <span className="font-semibold text-slate-950 dark:text-white">{row.student_name || row.student_email || row.student_id}</span> },
                { key: 'tutor', label: 'Tutor', render: (row) => row.tutor_name || row.tutor_email || row.tutor_id },
                { key: 'subject', label: 'Subject', render: (row) => row.subject_name || row.student_grade || 'Pending' },
                {
                  key: 'rate',
                  label: 'Hourly rate',
                  render: (row) => row.rate_override != null
                    ? <span className="font-semibold text-academy-aegean dark:text-academy-gold">{formatZar(Number(row.rate_override))}/h <span className="text-xs font-normal text-academy-muted">(custom)</span></span>
                    : row.tutor_hourly_rate != null
                      ? <span>{formatZar(Number(row.tutor_hourly_rate))}/h <span className="text-xs text-academy-muted">(default)</span></span>
                      : 'Not set',
                },
                { key: 'startDate', label: 'Assigned from', render: (row) => row.start_date || 'Not recorded' },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
                { key: 'action', label: 'Action', render: (row) => <ManageButton label={selectedAllocationId === row.id ? 'Managing' : 'Manage'} onClick={() => setSelectedAllocationId(row.id)} /> },
              ]}
            />
            {selectedAllocation ? <AllocationCard key={selectedAllocation.id} allocation={selectedAllocation} data={data} onSaved={reload} onClose={() => setSelectedAllocationId(null)} /> : <SelectionHint label="an allocation" />}
          </div>
        ) : null}
      </Card>
    </DashboardShell>
  );
}

function CreateAllocationForm({ data, onSaved }: { data?: AdminAllocationManagementView; onSaved: () => Promise<void> }) {
  const [input, setInput] = useState<AllocationInput>(emptyAllocationInput());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await assignTutorToStudent(input);
      setInput(emptyAllocationInput());
      setMessage('Tutor allocated to student.');
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create allocation.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">Assign student to tutor</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Allocations control which learners a tutor can see outside class-specific cohorts.</p>
        </div>
        <StatusBadge value="admin_only" />
      </div>
      <AllocationFields data={data} input={input} onChange={setInput} onSubmit={submit} busy={busy} submitLabel="Assign tutor" message={message} error={error} />
    </Card>
  );
}

function AllocationCard({ allocation, data, onSaved, onClose }: { allocation: AdminTutorStudentAllocation; data: AdminAllocationManagementView; onSaved: () => Promise<void>; onClose: () => void }) {
  const [input, setInput] = useState<AllocationInput>(allocationInputFromRecord(allocation));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await action();
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Allocation update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      await updateTutorStudentAllocation(allocation.id, input);
      setMessage('Allocation updated.');
    });
  }

  return (
    <article className="rounded-2xl border border-brand-aegean/30 bg-brand-aegean/[0.04] p-4 shadow-sm dark:border-brand-gold/30 dark:bg-brand-gold/[0.06]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-950">{allocation.student_name || allocation.student_email || allocation.student_id}</h3>
          <p className="mt-1 text-sm text-slate-600">{allocation.tutor_name || allocation.tutor_email || allocation.tutor_id}</p>
        </div>
        <div className="flex items-center gap-2"><StatusBadge value={allocation.status} /><button className="text-sm font-semibold text-brand-aegean underline dark:text-brand-gold" type="button" onClick={onClose}>Close editor</button></div>
      </div>
      <AllocationFields data={data} input={input} onChange={setInput} onSubmit={submit} busy={busy} submitLabel="Save allocation" message={message} error={error} />
      <button disabled={busy || allocation.status === 'inactive'} className="mt-3 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={() => void run(async () => {
        await deactivateTutorStudentAllocation(allocation.id);
        setMessage('Allocation deactivated.');
      })}>
        Deactivate allocation
      </button>
    </article>
  );
}

function ManageButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-brand-aegean hover:text-brand-aegean dark:border-white/20 dark:text-slate-200 dark:hover:border-brand-gold dark:hover:text-brand-gold" type="button" onClick={onClick}>{label}</button>;
}

function SelectionHint({ label }: { label: string }) {
  return <p className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 dark:border-white/15 dark:text-slate-300">Select {label} from the table to edit it. This keeps the roster easy to scan as it grows.</p>;
}

function AllocationFields({
  data,
  input,
  onChange,
  onSubmit,
  busy,
  submitLabel,
  message,
  error,
}: {
  data?: AdminAllocationManagementView;
  input: AllocationInput;
  onChange: (input: AllocationInput) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  submitLabel: string;
  message: string | null;
  error: string | null;
}) {
  const update = (patch: Partial<AllocationInput>) => onChange({ ...input, ...patch });
  return (
    <form className="mt-5 grid gap-4 lg:grid-cols-2" onSubmit={onSubmit}>
      <FormField label="Tutor">
        <select required className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950" value={input.tutorId} onChange={(event) => update({ tutorId: event.target.value })}>
          <option value="">Choose tutor</option>
          {(data?.tutors || []).map((tutor) => <option key={tutor.id} value={tutor.id}>{tutor.full_name || tutor.email || tutor.id}</option>)}
        </select>
      </FormField>
      <FormField label="Student">
        <select required className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950" value={input.studentId} onChange={(event) => update({ studentId: event.target.value })}>
          <option value="">Choose student</option>
          {(data?.students || []).map((student) => <option key={student.id} value={student.id}>{student.full_name || student.email || student.id}</option>)}
        </select>
      </FormField>
      <FormField label="Subject (optional)">
        <select className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 dark:border-white/15 dark:bg-slate-950 dark:text-white" value={input.subjectId || ''} onChange={(event) => update({ subjectId: event.target.value })}>
          <option value="">General / all allocated subjects</option>
          {(data?.subjects || []).map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}{subject.grade ? ` (${subject.grade})` : ''}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Custom hourly rate (ZAR/h)" hint="Optional override for payroll; leave blank to use tutor's default rate.">
        <TextInput type="number" inputMode="decimal" min="0" step="0.01" placeholder="Use tutor default rate" value={input.rateOverride || ''} onChange={(event) => update({ rateOverride: event.target.value })} />
      </FormField>
      <FormField label="Assigned from"><TextInput type="date" value={input.startDate || ''} onChange={(event) => update({ startDate: event.target.value })} /></FormField>
      <FormField label="End date (optional)"><TextInput type="date" value={input.endDate || ''} onChange={(event) => update({ endDate: event.target.value })} /></FormField>
      <FormField label="Status"><StatusSelect value={input.status} onChange={(status) => update({ status })} /></FormField>
      <div className="lg:col-span-2">
        <FormField label="Focus notes" hint="Internal operational notes for this allocation.">
          <TextArea value={input.focusNotes || ''} onChange={(event) => update({ focusNotes: event.target.value })} />
        </FormField>
      </div>
      <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
        <button disabled={busy} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60" type="submit">
          {busy ? 'Saving...' : submitLabel}
        </button>
        {message ? <p className="text-sm font-semibold text-emerald-700">{message}</p> : null}
        {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}
      </div>
    </form>
  );
}

function StatusSelect({ value, onChange }: { value: RecordStatus; onChange: (status: RecordStatus) => void }) {
  return (
    <select className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950" value={value} onChange={(event) => onChange(event.target.value as RecordStatus)}>
      <option value="active">Active</option>
      <option value="pending">Pending</option>
      <option value="inactive">Inactive</option>
      <option value="suspended">Suspended</option>
    </select>
  );
}

function emptyAllocationInput(): AllocationInput {
  return { tutorId: '', studentId: '', subjectId: '', rateOverride: '', status: 'active', startDate: '', endDate: '', focusNotes: '' };
}

function allocationInputFromRecord(allocation: AdminTutorStudentAllocation): AllocationInput {
  return {
    tutorId: allocation.tutor_id,
    studentId: allocation.student_id,
    subjectId: allocation.subject_id || '',
    rateOverride: allocation.rate_override == null ? '' : String(allocation.rate_override),
    status: allocation.status,
    startDate: allocation.start_date || '',
    endDate: allocation.end_date || '',
    focusNotes: allocation.focus_notes || '',
  };
}
