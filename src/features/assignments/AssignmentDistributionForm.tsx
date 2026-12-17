import { useState, type FormEvent } from 'react';
import { FormField, inputClassName, TextArea, TextInput } from '../../components/ui/FormField';
import { InlineFeedback } from '../../components/ui/State';
import { captureAppError } from '../../lib/monitoring/errorReporting';
import { requireSupabase } from '../../lib/supabase/client';
import type { AssignmentStatus } from '../../types/lms';
import { createAssignment, updateAssignment } from './assignmentMutations';
import { assignmentDocumentAccept, assignmentDocuments, type AssignmentDocument } from './assignmentDocuments';
import type { AssignmentDistribution, AssignmentStaffRole, AssignmentWorkspaceData } from './assignmentDistributionRepository';

const standardGrades = ['Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];

function localDateInput(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
    : '';
}

export function AssignmentDistributionForm({ assignment, workspace, role, onSaved, refresh }: {
  assignment?: AssignmentDistribution;
  workspace: AssignmentWorkspaceData;
  role: AssignmentStaffRole;
  onSaved: (message: string) => Promise<void>;
  refresh: () => Promise<void>;
}) {
  const { organizations, learners } = workspace;
  const currentStatus = assignment && ['draft', 'published', 'closed', 'archived'].includes(assignment.status)
    ? assignment.status as AssignmentStatus
    : 'draft';
  const rubricMarks = Array.isArray(assignment?.rubric_json)
    ? assignment.rubric_json.reduce((total, criterion) => total + Number(criterion?.maxMarks), 0)
    : NaN;
  const initialMarks = assignment?.total_marks ?? (Number.isInteger(rubricMarks) && rubricMarks > 0 && rubricMarks <= 1000 ? rubricMarks : 100);
  const directOrganizations = organizations.filter((organization) => organization.type === 'direct');
  const defaultOrganization = organizations.length === 1 ? organizations[0] : role === 'admin' && directOrganizations.length === 1 ? directOrganizations[0] : undefined;
  const [organizationId, setOrganizationId] = useState(assignment?.organization_id ?? defaultOrganization?.id ?? '');
  const [title, setTitle] = useState(assignment?.title ?? '');
  const [subject, setSubject] = useState(assignment?.subject ?? '');
  const [grade, setGrade] = useState(assignment?.grade ?? '');
  const [description, setDescription] = useState(assignment?.description ?? '');
  const [deadline, setDeadline] = useState(localDateInput(assignment?.due_date));
  const [totalMarks, setTotalMarks] = useState(String(initialMarks));
  const [status, setStatus] = useState<AssignmentStatus>(currentStatus);
  const [studentIds, setStudentIds] = useState(assignment?.studentIds ?? []);
  const [learnerSearch, setLearnerSearch] = useState('');
  const [paper, setPaper] = useState<File | null>(null);
  const [memorandum, setMemorandum] = useState<File | null>(null);
  const [removeMemo, setRemoveMemo] = useState(false);
  const [allowResubmissions, setAllowResubmissions] = useState(assignment?.allow_resubmissions ?? true);
  const [allowLateSubmissions, setAllowLateSubmissions] = useState(assignment?.allow_late_submissions ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const eligible = learners.filter((learner) => learner.organization_id === organizationId && learner.grade === grade);
  const learnerGrades = learners.filter((learner) => learner.organization_id === organizationId).flatMap((learner) => learner.grade ? [learner.grade] : []);
  const gradeOptions = [...new Set([...standardGrades, ...learnerGrades, ...(assignment?.grade ? [assignment.grade] : [])])];
  const query = learnerSearch.trim().toLowerCase();
  const filtered = eligible.filter((learner) => learner.full_name.toLowerCase().includes(query));
  const unavailable = studentIds.filter((id) => !eligible.some((learner) => learner.id === id));
  const changedRecipients = studentIds.length !== assignment?.studentIds.length
    || studentIds.some((id) => !assignment?.studentIds.includes(id));

  function toggleLearner(id: string) {
    setStudentIds((current) => current.includes(id) ? current.filter((studentId) => studentId !== id) : [...current, id]);
  }

  async function openDocument(kind: AssignmentDocument, path: string) {
    setError('');
    try {
      // Use the staff member's Storage session. Memorandums are never signed for sharing.
      const result = await requireSupabase().storage.from(assignmentDocuments[kind].bucket).download(path);
      if (result.error) throw result.error;
      const url = URL.createObjectURL(result.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = path.split('/').at(-1) ?? 'document';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Could not download this document.');
    }
  }

  async function save(nextStatus: AssignmentStatus) {
    if (busy) return;
    setError('');
    const marks = Number(totalMarks);
    const firstPublication = nextStatus === 'published' && currentStatus !== 'published';
    const explicitDistribution = !assignment || assignment.targeted_distribution || firstPublication || changedRecipients;
    if (!title.trim() || (!subject.trim() && !assignment?.subject_id) || !grade || !organizationId) {
      setError('Choose an organisation, title, subject and grade.');
      return;
    }
    if (!Number.isInteger(marks) || marks < 1 || marks > 1000) {
      setError('Enter a whole number between 1 and 1000 for total marks.');
      return;
    }
    if (nextStatus === 'published' && explicitDistribution) {
      if (!studentIds.length && !assignment?.classCount) {
        setError('Select at least one learner to publish this assignment.');
        return;
      }
      if (!description.trim() || !deadline) {
        setError('Add instructions and a deadline before publishing.');
        return;
      }
      if (firstPublication && Date.parse(deadline) <= Date.now()) {
        setError('Choose a deadline in the future.');
        return;
      }
    }
    const recipients = !assignment || changedRecipients || firstPublication ? studentIds : undefined;
    const saveMarks = !assignment || assignment.total_marks != null || marks !== initialMarks
      || (nextStatus === 'published' && explicitDistribution);
    setBusy(true);
    try {
      const fields = {
        title, grade, description, dueDate: deadline, totalMarks: saveMarks ? marks : undefined,
        attachment: paper, memorandum, studentIds: recipients, allowResubmissions, allowLateSubmissions,
      };
      if (assignment) {
        await updateAssignment({
          ...fields, assignmentId: assignment.id, expectedRevision: assignment.revision,
          subjectName: subject === assignment.subject && grade === assignment.grade ? undefined : subject,
          status: nextStatus, removeMemorandum: removeMemo,
        });
      } else {
        await createAssignment({ ...fields, subjectName: subject, organizationId, publish: nextStatus === 'published' });
      }
      await onSaved(nextStatus === 'archived' ? 'Assignment archived.' : nextStatus === 'published' ? 'Assignment published.' : 'Assignment saved.');
    } catch (failure) {
      captureAppError(failure, {
        featureArea: role === 'tutor' ? 'tutors' : 'admin',
        action: assignment ? `${role}_assignment.update_failed` : role === 'admin' ? 'admin_assignment.create_failed' : 'tutor_assignment.create_failed',
        role,
      });
      setError(failure instanceof Error ? failure.message : 'Could not save the assignment.');
      if (!assignment) void refresh();
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(currentStatus === 'draft' ? 'published' : status);
  }

  return (
    <form className="space-y-4" onSubmit={submit} noValidate>
      <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2" disabled={busy}>
        {!assignment && organizations.length > 1 ? <div className="sm:col-span-2">
          <FormField label="Organisation">
            <select className={inputClassName} value={organizationId} onChange={(event) => { setOrganizationId(event.target.value); setStudentIds([]); }}>
              <option value="">Choose organisation</option>
              {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
            </select>
          </FormField>
        </div> : null}
        <FormField label="Title"><TextInput required value={title} onChange={(event) => setTitle(event.target.value)} /></FormField>
        <FormField label="Subject"><TextInput required={!assignment?.subject_id} value={subject} onChange={(event) => setSubject(event.target.value)} /></FormField>
        <div className="grid grid-cols-2 gap-2">
          <FormField label="Grade">
            <select className={inputClassName} required value={grade} onChange={(event) => { setGrade(event.target.value); setStudentIds([]); }}>
              <option value="">Choose grade</option>
              {gradeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </FormField>
          <FormField label="Total marks"><TextInput type="number" min={1} max={1000} step={1} value={totalMarks} onChange={(event) => setTotalMarks(event.target.value)} /></FormField>
        </div>
        <FormField label="Deadline"><TextInput type="datetime-local" className={`${inputClassName} min-w-0 dark:[color-scheme:dark]`} value={deadline} onChange={(event) => setDeadline(event.target.value)} /></FormField>
        <div className="sm:col-span-2"><FormField label="Instructions"><TextArea rows={3} className={`${inputClassName} resize-y`} value={description} onChange={(event) => setDescription(event.target.value)} /></FormField></div>
        <div>
          <FormField label="Question paper" hint="PDF, image, Word, ODT, RTF or text. Up to 20 MB.">
            <TextInput type="file" accept={assignmentDocumentAccept('paper')} onChange={(event) => setPaper(event.target.files?.[0] ?? null)} />
          </FormField>
          {assignment?.attachment_url && !paper ? <button type="button" className="mt-1 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold" onClick={() => void openDocument('paper', assignment.attachment_url!)}>Download current paper</button> : null}
        </div>
        <div>
          <FormField label="Private memorandum or rubric" hint="PDF, JPG, PNG, WebP or text, up to 5 MB. Used by the AI provider to draft marks.">
            <TextInput type="file" accept={assignmentDocumentAccept('marking')} onChange={(event) => { setMemorandum(event.target.files?.[0] ?? null); setRemoveMemo(false); }} />
          </FormField>
          {assignment?.memo_url && !memorandum ? <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
            <button type="button" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold" onClick={() => void openDocument('marking', assignment.memo_url!)}>Download current marking file</button>
            <label className="flex items-center gap-1"><input type="checkbox" checked={removeMemo} onChange={(event) => setRemoveMemo(event.target.checked)} /> Remove on save</label>
          </div> : null}
        </div>
      </fieldset>
      <fieldset disabled={busy} className="min-w-0 space-y-2">
        <legend className="text-sm font-semibold text-slate-900 dark:text-white">Recipients ({studentIds.length} selected)</legend>
        {assignment?.classCount ? <p className="text-xs text-slate-600 dark:text-slate-300">Existing class recipients stay assigned.</p> : null}
        {assignment?.status === 'published' && !assignment.targeted_distribution && !assignment.classCount
          ? <p className="text-xs text-slate-600 dark:text-slate-300">This assignment is available across its grade. Select individual learners to narrow access.</p> : null}
        {eligible.length ? <>
          <div className="flex items-center gap-2">
            <TextInput type="search" aria-label="Search eligible learners" placeholder="Search learners" value={learnerSearch} onChange={(event) => setLearnerSearch(event.target.value)} />
            <button className="academy-btn academy-btn-outline shrink-0" type="button" disabled={!filtered.length} onClick={() => setStudentIds((current) => [...new Set([...current, ...filtered.map((learner) => learner.id)])])}>Select shown</button>
          </div>
          <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700">
            {filtered.length ? filtered.map((learner) => <label className="flex min-h-10 cursor-pointer items-center gap-2 px-3 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800" key={learner.id}>
              <input type="checkbox" checked={studentIds.includes(learner.id)} onChange={() => toggleLearner(learner.id)} /> {learner.full_name}
            </label>) : <p className="px-3 py-2 text-sm">No learners match your search.</p>}
          </div>
        </> : <p className="text-sm text-slate-600 dark:text-slate-300">{grade && organizationId ? 'No eligible learners in this grade and organisation.' : 'Choose an organisation and grade to see eligible learners.'}</p>}
        {unavailable.length ? <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>{unavailable.length} existing recipients are unavailable.</span>
          <button type="button" className="font-semibold text-academy-aegean underline dark:text-academy-gold" onClick={() => setStudentIds((ids) => ids.filter((id) => !unavailable.includes(id)))}>Remove unavailable recipients</button>
        </div> : null}
      </fieldset>
      <details className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">
        <summary className="cursor-pointer text-sm font-semibold">Submission settings</summary>
        <fieldset className="mt-2 grid gap-2 text-sm" disabled={busy}>
          <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={allowResubmissions} onChange={(event) => setAllowResubmissions(event.target.checked)} /> Allow resubmissions</label>
          <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={allowLateSubmissions} onChange={(event) => setAllowLateSubmissions(event.target.checked)} /> Accept late submissions</label>
        </fieldset>
      </details>
      {error ? <InlineFeedback>{error}</InlineFeedback> : null}
      <div className="flex flex-wrap items-end gap-2">
        {currentStatus !== 'draft' ? <FormField label="Status">
          <select className={inputClassName} disabled={busy} value={status} onChange={(event) => setStatus(event.target.value as AssignmentStatus)}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
            <option value="archived">Archived</option>
          </select>
        </FormField> : null}
        <button type="submit" className="academy-btn academy-btn-primary" disabled={busy}>{busy ? 'Saving…' : currentStatus === 'draft' ? 'Publish assignment' : 'Save changes'}</button>
        {currentStatus === 'draft' ? <button type="button" className="academy-btn academy-btn-outline" disabled={busy} onClick={() => void save('draft')}>Save draft</button> : null}
        {assignment && currentStatus !== 'archived' ? <button type="button" className="academy-btn academy-btn-outline" disabled={busy} onClick={() => void save('archived')}>Archive</button> : null}
      </div>
    </form>
  );
}
