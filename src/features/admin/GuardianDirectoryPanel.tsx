import { useMemo, useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, Home, Link2, Mail, Phone, Receipt, Search, UserPlus } from 'lucide-react';
import { FormField, TextInput, inputClassName } from '../../components/ui/FormField';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Guardian, RecordStatus, StudentGuardian } from '../../types/lms';
import { financePrimary, financeSecondary } from './FinanceActionDialog';
import {
  archiveGuardianRecord,
  deactivateGuardianLink,
  linkGuardianToStudent,
  updateGuardianRecord,
} from './guardianMutations';
import type { StudentDirectoryRow } from './adminStudentsRepository';

interface GuardianDirectoryPanelProps {
  guardians: Guardian[];
  studentGuardians: StudentGuardian[];
  students: StudentDirectoryRow[];
  onRefresh: () => Promise<void>;
  onSelectStudent: (studentId: string) => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

export function GuardianDirectoryPanel({
  guardians,
  studentGuardians,
  students,
  onRefresh,
  onSelectStudent,
  onNotice,
  onError,
}: GuardianDirectoryPanelProps) {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [editingGuardianId, setEditingGuardianId] = useState<string | null>(null);
  const [linkingGuardianId, setLinkingGuardianId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editForm, setEditForm] = useState({
    fullName: '',
    householdName: '',
    email: '',
    phone: '',
    billingAddress: '',
    communicationPreference: 'email',
    notes: '',
    status: 'active' as RecordStatus,
  });

  const [linkForm, setLinkForm] = useState({
    studentId: '',
    relationshipType: 'parent',
    isPrimary: false,
    isBillingRecipient: false,
    canReceiveReports: true,
  });

  const studentById = useMemo(
    () => new Map(students.map((student) => [student.student_id, student])),
    [students],
  );

  const linksByGuardianId = useMemo(() => {
    const map = new Map<string, StudentGuardian[]>();
    for (const link of studentGuardians) {
      if (link.status !== 'active') continue;
      const list = map.get(link.guardian_id) ?? [];
      list.push(link);
      map.set(link.guardian_id, list);
    }
    return map;
  }, [studentGuardians]);

  const filteredGuardians = useMemo(() => {
    const query = search.trim().toLowerCase();
    return guardians.filter((guardian) => {
      const isArchived = Boolean(guardian.archived_at);
      if (!showArchived && isArchived) return false;
      if (!query) return true;
      const linkedNames = (linksByGuardianId.get(guardian.id) ?? [])
        .map((link) => studentById.get(link.student_id)?.full_name ?? '')
        .join(' ');
      const haystack = [
        guardian.full_name,
        guardian.household_name ?? '',
        guardian.email ?? '',
        guardian.phone ?? '',
        guardian.billing_address ?? '',
        linkedNames,
      ].join(' ').toLowerCase();
      return haystack.includes(query);
    });
  }, [guardians, linksByGuardianId, search, showArchived, studentById]);

  const activeStudents = useMemo(
    () => students.filter((student) => !student.archived_at),
    [students],
  );

  function startEdit(guardian: Guardian) {
    setEditingGuardianId(guardian.id);
    setLinkingGuardianId(null);
    setEditForm({
      fullName: guardian.full_name,
      householdName: guardian.household_name ?? '',
      email: guardian.email ?? '',
      phone: guardian.phone ?? '',
      billingAddress: guardian.billing_address ?? '',
      communicationPreference: guardian.communication_preference || 'email',
      notes: guardian.notes ?? '',
      status: guardian.status,
    });
  }

  function startLink(guardianId: string) {
    setLinkingGuardianId(guardianId);
    setEditingGuardianId(null);
    const alreadyLinked = new Set((linksByGuardianId.get(guardianId) ?? []).map((link) => link.student_id));
    const firstAvailable = activeStudents.find((s) => !alreadyLinked.has(s.student_id));
    setLinkForm({
      studentId: firstAvailable?.student_id ?? '',
      relationshipType: 'parent',
      isPrimary: false,
      isBillingRecipient: false,
      canReceiveReports: true,
    });
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, guardian: Guardian) {
    event.preventDefault();
    setBusyId(guardian.id);
    onError('');
    try {
      await updateGuardianRecord({
        guardianId: guardian.id,
        profileId: guardian.profile_id ?? undefined,
        fullName: editForm.fullName,
        householdName: editForm.householdName,
        email: editForm.email,
        phone: editForm.phone,
        billingAddress: editForm.billingAddress,
        communicationPreference: editForm.communicationPreference,
        notes: editForm.notes,
        status: editForm.status,
      });
      setEditingGuardianId(null);
      await onRefresh();
      onNotice(`Saved guardian profile for ${editForm.fullName}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update guardian record.');
    } finally {
      setBusyId(null);
    }
  }

  async function saveLink(event: FormEvent<HTMLFormElement>, guardian: Guardian) {
    event.preventDefault();
    if (!linkForm.studentId) {
      onError('Select a learner to link to this guardian.');
      return;
    }
    setBusyId(guardian.id);
    onError('');
    try {
      await linkGuardianToStudent({
        studentId: linkForm.studentId,
        guardianId: guardian.id,
        relationshipType: linkForm.relationshipType,
        isPrimary: linkForm.isPrimary,
        isBillingRecipient: linkForm.isBillingRecipient,
        canReceiveReports: linkForm.canReceiveReports,
        status: 'active',
      });
      setLinkingGuardianId(null);
      await onRefresh();
      const learnerName = studentById.get(linkForm.studentId)?.full_name ?? 'learner';
      onNotice(`Linked ${guardian.full_name} to ${learnerName}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to link learner.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleArchiveToggle(guardian: Guardian) {
    const archive = !guardian.archived_at;
    setBusyId(guardian.id);
    onError('');
    try {
      await archiveGuardianRecord(guardian.id, archive);
      if (editingGuardianId === guardian.id) setEditingGuardianId(null);
      await onRefresh();
      onNotice(archive ? `Archived guardian ${guardian.full_name}.` : `Restored guardian ${guardian.full_name}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update guardian archive status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnlink(link: StudentGuardian, guardianName: string) {
    setBusyId(link.id);
    onError('');
    try {
      await deactivateGuardianLink(link.id);
      await onRefresh();
      onNotice(`Unlinked learner from ${guardianName}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to remove learner link.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/75">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-academy-muted" />
          <TextInput
            aria-label="Search guardians and households"
            placeholder="Search by guardian, household, email, phone, or linked learner…"
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-academy-navy dark:text-slate-200">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
          />
          Show archived guardians
        </label>
      </div>

      {filteredGuardians.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-academy-muted dark:border-white/15 dark:bg-slate-900/75">
          No guardians match the current filter. Use “Add guardian” above to create a contact or household.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredGuardians.map((guardian) => {
            const links = linksByGuardianId.get(guardian.id) ?? [];
            const isArchived = Boolean(guardian.archived_at);
            const isEditing = editingGuardianId === guardian.id;
            const isLinking = linkingGuardianId === guardian.id;
            const isBusy = busyId === guardian.id;

            return (
              <article
                key={guardian.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/75"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-academy-navy dark:text-white">{guardian.full_name}</h3>
                        <StatusBadge value={isArchived ? 'archived' : guardian.status} />
                      </div>
                      {guardian.household_name ? (
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-academy-aegean dark:text-academy-gold">
                          <Home className="h-3.5 w-3.5" />
                          {guardian.household_name}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {!isArchived ? (
                        <>
                          <button
                            type="button"
                            className={financeSecondary}
                            disabled={isBusy}
                            onClick={() => (isEditing ? setEditingGuardianId(null) : startEdit(guardian))}
                          >
                            {isEditing ? 'Close edit' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            className={financeSecondary}
                            disabled={isBusy}
                            onClick={() => (isLinking ? setLinkingGuardianId(null) : startLink(guardian.id))}
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Link learner
                          </button>
                        </>
                      ) : null}
                      <button
                        type="button"
                        className={financeSecondary}
                        disabled={isBusy}
                        onClick={() => void handleArchiveToggle(guardian)}
                      >
                        {isArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                        {isArchived ? 'Restore' : 'Archive'}
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-1.5 text-xs text-academy-muted sm:grid-cols-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      {guardian.email || 'No email on file'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      {guardian.phone || 'No phone on file'}
                    </span>
                    <span className="sm:col-span-2">
                      Preferred channel: <strong className="text-academy-navy dark:text-slate-200">{guardian.communication_preference}</strong>
                      {guardian.billing_address ? ` · Billing address: ${guardian.billing_address}` : ''}
                    </span>
                    {guardian.notes ? <p className="sm:col-span-2 italic">{guardian.notes}</p> : null}
                  </div>

                  <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-white/10">
                    <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">
                      Household learners ({links.length})
                    </p>
                    {links.length > 0 ? (
                      <div className="space-y-2">
                        {links.map((link) => {
                          const learner = studentById.get(link.student_id);
                          return (
                            <div
                              key={link.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                            >
                              <div>
                                <button
                                  type="button"
                                  className="font-semibold text-academy-navy hover:underline dark:text-white"
                                  onClick={() => onSelectStudent(link.student_id)}
                                >
                                  {learner?.full_name ?? link.student_id}
                                </button>
                                <span className="ml-2 text-academy-muted">
                                  {learner?.grade || 'No grade'} · {link.relationship_type}
                                </span>
                                <div className="mt-1 flex flex-wrap gap-1.5">
                                  {link.is_primary ? (
                                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-academy-navy dark:bg-white/15 dark:text-white">
                                      Primary
                                    </span>
                                  ) : null}
                                  {link.is_billing_recipient ? (
                                    <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                                      <Receipt className="h-3 w-3" />
                                      Billing recipient
                                    </span>
                                  ) : null}
                                  {link.can_receive_reports ? (
                                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[11px] font-medium text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                                      Reports
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="text-xs font-semibold text-red-700 hover:underline dark:text-red-300"
                                disabled={busyId === link.id}
                                onClick={() => void handleUnlink(link, guardian.full_name)}
                              >
                                Unlink
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-academy-muted">No learners linked yet.</p>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <form
                    className="space-y-3 border-t border-slate-200 pt-3 dark:border-white/10"
                    onSubmit={(event) => void saveEdit(event, guardian)}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Edit guardian profile</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField label="Full name">
                        <TextInput required value={editForm.fullName} onChange={(event) => setEditForm((c) => ({ ...c, fullName: event.target.value }))} />
                      </FormField>
                      <FormField label="Household name">
                        <TextInput placeholder="e.g. Mokoena Household" value={editForm.householdName} onChange={(event) => setEditForm((c) => ({ ...c, householdName: event.target.value }))} />
                      </FormField>
                      <FormField label="Email">
                        <TextInput type="email" value={editForm.email} onChange={(event) => setEditForm((c) => ({ ...c, email: event.target.value }))} />
                      </FormField>
                      <FormField label="Phone">
                        <TextInput value={editForm.phone} onChange={(event) => setEditForm((c) => ({ ...c, phone: event.target.value }))} />
                      </FormField>
                      <FormField label="Communication preference">
                        <select className={inputClassName} value={editForm.communicationPreference} onChange={(event) => setEditForm((c) => ({ ...c, communicationPreference: event.target.value }))}>
                          <option value="email">Email</option>
                          <option value="whatsapp">WhatsApp</option>
                          <option value="phone">Phone</option>
                          <option value="sms">SMS</option>
                        </select>
                      </FormField>
                      <FormField label="Status">
                        <select className={inputClassName} value={editForm.status} onChange={(event) => setEditForm((c) => ({ ...c, status: event.target.value as RecordStatus }))}>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="pending">Pending</option>
                        </select>
                      </FormField>
                    </div>
                    <FormField label="Billing address">
                      <TextInput value={editForm.billingAddress} onChange={(event) => setEditForm((c) => ({ ...c, billingAddress: event.target.value }))} />
                    </FormField>
                    <FormField label="Notes">
                      <TextInput value={editForm.notes} onChange={(event) => setEditForm((c) => ({ ...c, notes: event.target.value }))} />
                    </FormField>
                    <div className="flex justify-end gap-2">
                      <button type="button" className={financeSecondary} onClick={() => setEditingGuardianId(null)}>Cancel</button>
                      <button type="submit" className={financePrimary} disabled={isBusy}>{isBusy ? 'Saving…' : 'Save guardian'}</button>
                    </div>
                  </form>
                ) : null}

                {isLinking ? (
                  <form
                    className="space-y-3 border-t border-slate-200 pt-3 dark:border-white/10"
                    onSubmit={(event) => void saveLink(event, guardian)}
                  >
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-academy-muted">
                      <Link2 className="h-3.5 w-3.5" />
                      Link learner to {guardian.household_name || guardian.full_name}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField label="Learner">
                        <select className={inputClassName} required value={linkForm.studentId} onChange={(event) => setLinkForm((c) => ({ ...c, studentId: event.target.value }))}>
                          <option value="">Choose learner</option>
                          {activeStudents.map((learner) => (
                            <option key={learner.student_id} value={learner.student_id}>
                              {learner.full_name} ({learner.grade || 'No grade'})
                            </option>
                          ))}
                        </select>
                      </FormField>
                      <FormField label="Relationship">
                        <TextInput value={linkForm.relationshipType} onChange={(event) => setLinkForm((c) => ({ ...c, relationshipType: event.target.value }))} />
                      </FormField>
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-academy-navy dark:text-slate-200">
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={linkForm.isPrimary} onChange={(event) => setLinkForm((c) => ({ ...c, isPrimary: event.target.checked }))} />
                        Primary guardian
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={linkForm.isBillingRecipient} onChange={(event) => setLinkForm((c) => ({ ...c, isBillingRecipient: event.target.checked }))} />
                        Billing recipient
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={linkForm.canReceiveReports} onChange={(event) => setLinkForm((c) => ({ ...c, canReceiveReports: event.target.checked }))} />
                        Can receive reports
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" className={financeSecondary} onClick={() => setLinkingGuardianId(null)}>Cancel</button>
                      <button type="submit" className={financePrimary} disabled={isBusy}>{isBusy ? 'Linking…' : 'Link learner'}</button>
                    </div>
                  </form>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
