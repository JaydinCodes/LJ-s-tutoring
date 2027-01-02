
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { formatDate, southAfricanDateKey } from '../../lib/utils/format';
import { formatZar } from './adminFinanceRepository';
import { addClassGroupPrice, loadClassGroupPrices, loadUpcomingClassBookings, type AdminClassRecord } from './classManagementRepository';

export function ClassProgrammePanel({ classRecord, pricingInitiallyOpen }: { classRecord: AdminClassRecord; pricingInitiallyOpen: boolean }) {
  const [tab, setTab] = useState<'pricing' | 'roster' | null>(pricingInitiallyOpen ? 'pricing' : null);

  return (
    <section className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-white/10" aria-label={classRecord.name + ' programme'}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" className="min-h-11 text-sm font-semibold underline" aria-expanded={tab === 'pricing'}
          onClick={() => setTab(tab === 'pricing' ? null : 'pricing')}>Group pricing</button>
        <button type="button" className="min-h-11 text-sm font-semibold underline" aria-expanded={tab === 'roster'}
          onClick={() => setTab(tab === 'roster' ? null : 'roster')}>Review future bookings</button>
      </div>
      {tab === 'pricing' ? <GroupPricing classRecord={classRecord} /> : null}
      {tab === 'roster' ? <FutureBookings classRecord={classRecord} /> : null}
    </section>
  );
}

function GroupPricing({ classRecord }: { classRecord: AdminClassRecord }) {
  const prices = useAsyncResource(() => loadClassGroupPrices(classRecord.id), [classRecord.id]);
  const [effectiveOn, setEffectiveOn] = useState(southAfricanDateKey);
  const [studentId, setStudentId] = useState('');
  const [fee, setFee] = useState('');
  const [restoreProgrammeFee, setRestoreProgrammeFee] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const names = new Map(classRecord.enrolled_students.map((item) => [item.id, item.full_name ?? 'Learner']));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setError('');
    setSaving(true);
    try {
      await addClassGroupPrice({ classId: classRecord.id, studentId, effectiveOn, flatFee: restoreProgrammeFee ? null : Number(fee) });
      setFee('');
      setSaved(true);
      await prices.reload();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save the group fee. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold">Fee per learner per group session</h4>
      {prices.loading ? <LoadingState title="Loading group fees" /> : null}
      {prices.error ? <ErrorState description="Group fees could not be loaded." onRetry={() => void prices.reload()} /> : null}
      {prices.data && !prices.data.length ? <p className="text-sm text-academy-muted">Set a programme fee to enable invoicing for eligible sessions.</p> : null}
      {prices.data?.length ? (
        <ul className="divide-y divide-slate-200 text-sm dark:divide-white/10">
          {prices.data.map((row) => (
            <li className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2" key={row.id}>
              <span>{row.student_id ? names.get(row.student_id) ?? 'Former learner' : 'Programme fee'}</span>
              <span>{row.flat_fee == null ? 'Programme fee applies' : formatZar(row.flat_fee)} from {formatDate(row.effective_on)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <form className="grid items-end gap-3 sm:grid-cols-3" onSubmit={save}>
        <FormField label="Applies to">
          <select className={inputClassName} value={studentId} onChange={(event) => {
            setStudentId(event.target.value);
            setRestoreProgrammeFee(false);
          }}>
            <option value="">Whole programme</option>
            {classRecord.enrolled_students.map((learner) => <option key={learner.id} value={learner.id}>{learner.full_name ?? 'Learner'}</option>)}
          </select>
        </FormField>
        <FormField label="Effective from"><TextInput required type="date" value={effectiveOn} onChange={(event) => setEffectiveOn(event.target.value)} /></FormField>
        <FormField label="Flat fee (ZAR)"><TextInput required={!restoreProgrammeFee} disabled={restoreProgrammeFee} type="number"
          inputMode="decimal" min="0" max="9999999999.99" step="0.01" value={fee} onChange={(event) => setFee(event.target.value)} /></FormField>
        {studentId ? (
          <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-3">
            <input type="checkbox" checked={restoreProgrammeFee} onChange={(event) => setRestoreProgrammeFee(event.target.checked)} />
            Use the programme fee from this date
          </label>
        ) : null}
        <p className="text-xs text-academy-muted sm:col-span-3">The session date determines the fee. Issued invoices keep their recorded price.</p>
        <button type="submit" className="min-h-11 w-fit rounded-lg bg-academy-navy px-4 text-sm font-semibold text-white dark:bg-academy-gold dark:text-academy-navy"
          disabled={saving}>{saving ? 'Saving…' : 'Save group fee'}</button>
        {saved ? <p className="text-sm sm:col-span-3" role="status">Group fee saved.</p> : null}
        {error ? <p className="text-sm text-red-700 sm:col-span-3 dark:text-red-300" role="alert">{error}</p> : null}
      </form>
    </div>
  );
}

function FutureBookings({ classRecord }: { classRecord: AdminClassRecord }) {
  const bookings = useAsyncResource(() => loadUpcomingClassBookings(classRecord.id), [classRecord.id, classRecord.updated_at, classRecord.enrolled_students]);
  const roster = new Map(classRecord.enrolled_students.filter((row) => row.enrollment_status === 'active'
    && row.status === 'active' && !row.archived_at).map((row) => [row.id, row.full_name ?? 'Learner']));
  const knownLearners = new Map(classRecord.enrolled_students.map((row) => [row.id, row.full_name ?? 'Learner']));
  const proposals = (bookings.data ?? []).flatMap((session) => {
    const booked = new Set(session.session_participants.map((row) => row.student_id));
    const add = [...roster].filter(([id]) => !booked.has(id)).map(([, name]) => name);
    const remove = [...booked].filter((id) => !roster.has(id)).map((id) => knownLearners.get(id) ?? 'Former or unenrolled learner');
    const tutorChanged = session.tutor_id !== classRecord.tutor_id;
    return add.length || remove.length || tutorChanged ? [{ session, add, remove, tutorChanged }] : [];
  });

  return (
    <div className="space-y-3">
      <p className="text-sm text-academy-muted">Compare future bookings with the current class roster. Open a booking to review the proposed changes.</p>
      {bookings.loading ? <LoadingState title="Checking future bookings" /> : null}
      {bookings.error ? <ErrorState description="Future bookings could not be checked." onRetry={() => void bookings.reload()} /> : null}
      {bookings.data && !bookings.data.length ? <p className="text-sm">No upcoming bookings are linked to this class.</p> : null}
      {bookings.data?.length && !proposals.length ? <p className="text-sm">Future bookings match the current roster and tutor.</p> : null}
      {proposals.length ? (
        <ul className="divide-y divide-slate-200 text-sm dark:divide-white/10">
          {proposals.map(({ session, add, remove, tutorChanged }) => (
            <li className="space-y-1 py-2" key={session.id}>
              <Link className="font-semibold underline" to={'/dashboard/admin/schedule?' + new URLSearchParams({
                date: session.date, session: session.id,
              })}>{formatDate(session.date)} at {session.start_time.slice(0, 5)} SAST</Link>
              {add.length ? <p>Consider adding {add.join(', ')}.</p> : null}
              {remove.length ? <p>Consider removing {remove.join(', ')}.</p> : null}
              {tutorChanged ? <p>Review the booked tutor against the current class tutor.</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
