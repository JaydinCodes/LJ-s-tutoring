import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Card } from '../../components/ui/Card';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { createRevision, reviewQuestion, type QuestionDraft } from './learningContentRepository';
import {
  draftFromReview, loadAcademicReview, recordAcademicClearance, saveAcademicReview,
  type AcademicReview, type ReviewAction,
} from './academicQuestionBankRepository';
import { academicMessage, humanise } from './academicQuestionIntake';
import { buttonStyle, EvidenceViewer, inputStyle, LocationList, primaryStyle, QuestionMath } from './AcademicQuestionIntakePanels';

const answerTypes = ['numeric', 'fraction', 'multiple_choice', 'coordinate', 'linear_equation_solution', 'algebraic_expression', 'factorised_expression'];

function DraftEditor({ review, busy, onSave }: {
  review: AcademicReview;
  busy: boolean;
  onSave: (draft: QuestionDraft, memo: string, note: string) => void;
}) {
  const [draft, setDraft] = useState(() => draftFromReview(review));
  const [memo, setMemo] = useState(review.academicMemo ?? '');
  const [changeNote, setChangeNote] = useState(review.materialChangeNote ?? '');
  const [hintCount, setHintCount] = useState(Math.max(1, draft.hints.length));
  const change = (key: keyof QuestionDraft, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const control = (label: string, name: keyof QuestionDraft, value: string, required = false) =>
    <label className="grid gap-1 text-sm font-medium">{label}
      <textarea className={inputStyle} required={required} value={value} onChange={(event) => change(name, event.target.value)} />
    </label>;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave(draft, memo, changeNote.trim());
  }

  return <form onSubmit={submit} className="space-y-3">
    <fieldset disabled={busy} className="grid gap-3 md:grid-cols-2">
      <legend className="mb-3 text-lg font-semibold">Edit draft</legend>
      {control('Question prompt', 'prompt', draft.prompt, true)}
      <div className="space-y-1 rounded-lg border p-3 text-sm">
        <span className="font-semibold">Live question preview</span>
        <p className="whitespace-pre-wrap break-words"><QuestionMath value={draft.prompt} /></p>
      </div>
      <label className="grid gap-1 text-sm font-medium">Answer type
        <select className={inputStyle} value={draft.questionType} onChange={(event) => change('questionType', event.target.value)}>
          {answerTypes.map((type) => <option key={type} value={type}>{humanise(type)}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Marks
        <input className={inputStyle} type="number" min="0.01" max="9999.99" step="0.01" required
          value={draft.marks} onChange={(event) => change('marks', event.target.value)} />
      </label>
      {draft.questionType === 'multiple_choice' ? <>
        {control('Answer options (A–D, one per line)', 'optionsText', draft.optionsText, true)}
        {control('Distractor explanations (key and explanation)', 'distractorExplanationsText', draft.distractorExplanationsText, true)}
        <label className="grid gap-1 text-sm font-medium">Correct option
          <select className={inputStyle} required value={draft.correctOption} onChange={(event) => change('correctOption', event.target.value)}>
            <option value="">Select option</option>
            {['A','B','C','D'].map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Reasoning classification
          <select className={inputStyle} required value={draft.reasoningClassification} onChange={(event) => change('reasoningClassification', event.target.value)}>
            <option value="not_classified">Select classification</option>
            <option value="procedural">Procedural</option>
            <option value="mathematical_reasoning">Mathematical reasoning</option>
          </select>
        </label>
      </> : control('Accepted answers (one per line)', 'expected', draft.expected, true)}
      {draft.questionType === 'numeric' && <label className="grid gap-1 text-sm font-medium">Tolerance
        <input className={inputStyle} type="number" min="0" step="any" value={draft.tolerance} onChange={(event) => change('tolerance', event.target.value)} />
      </label>}
      <label className="grid gap-1 text-sm font-medium">Difficulty
        <select className={inputStyle} value={draft.difficulty} onChange={(event) => change('difficulty', event.target.value)}>
          <option value="">Unspecified</option>{[1,2,3,4,5].map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
        </select>
      </label>
      {control('Worked solution', 'solution', draft.solution, true)}
      <label className="grid gap-1 text-sm font-medium">Academic memorandum
        <textarea className={inputStyle} maxLength={16000} value={memo} onChange={(event) => setMemo(event.target.value)} />
      </label>
      {Array.from({ length: hintCount }, (_, index) => <label className="grid gap-1 text-sm font-medium" key={index}>
        Hint {index + 1}
        <textarea className={inputStyle} maxLength={4000} value={draft.hints[index] ?? ''} onChange={(event) => {
          const hints = [...draft.hints];
          hints[index] = event.target.value;
          setDraft((current) => ({ ...current, hints }));
        }} />
      </label>)}
      <button type="button" className={buttonStyle + ' self-end'} disabled={hintCount >= 5} onClick={() => setHintCount(hintCount + 1)}>
        Add hint
      </button>
      <label className="grid gap-1 text-sm font-medium md:col-span-2">Revision note
        <textarea className={inputStyle} required maxLength={4000} value={changeNote} onChange={(event) => setChangeNote(event.target.value)} />
      </label>
    </fieldset>
    <button className={primaryStyle} disabled={busy}>Save draft changes</button>
  </form>;
}

export function ReviewPanel({ version, onOpen, onClose, onChanged }: {
  version: string;
  onOpen: (id: string) => void;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const resource = useAsyncResource(() => loadAcademicReview(version), [version]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [note, setNote] = useState('');
  const [reference, setReference] = useState('');
  const [resolution, setResolution] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [version]);
  const review = resource.data?.id === version ? resource.data : null;

  async function perform(action: () => Promise<void>, success: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(success);
      await Promise.all([resource.reload(), onChanged()]);
    } catch (cause) {
      setError(academicMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function decide(action: ReviewAction) {
    if (['reject','return_for_revision','retire'].includes(action) && !note.trim()) {
      setError('Add a reviewer note for this decision.');
      return;
    }
    await perform(async () => {
      await reviewQuestion(version, action, note.trim());
      setNote('');
    }, 'Review decision recorded.');
  }

  return <Card className="space-y-4" aria-label="Question review">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 ref={heading} tabIndex={-1} className="break-all text-xl font-semibold">{review ? review.itemCode : 'Question review'}</h3>
        {review && <p className="text-sm">Version {review.versionNumber} · {humanise(review.reviewStatus)} · {review.primarySkill || 'Skill unassigned'}</p>}
      </div>
      <button type="button" className={buttonStyle} onClick={onClose}>Close review</button>
    </div>
    {resource.loading && <p role="status">Loading question review…</p>}
    {resource.error && <p role="alert">{resource.error} <button className={buttonStyle} onClick={() => void resource.reload()}>Retry</button></p>}
    {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    {notice && <p role="status" className="text-emerald-700 dark:text-emerald-300">{notice}</p>}
    {review && <>
      <section className="space-y-3 rounded-xl border p-4" aria-label="Mathematical preview">
        <p className="whitespace-pre-wrap break-words"><QuestionMath value={review.prompt} /></p>
        {!!review.answerConfig.options && <ul className="space-y-1">{Object.entries(review.answerConfig.options).map(([key, value]) =>
          <li className="break-words" key={key}>{key}. <QuestionMath value={value} /></li>)}</ul>}
        <dl className="space-y-1 text-sm">
          <dt className="font-semibold">Accepted answer</dt>
          <dd className="break-words"><QuestionMath value={review.answerConfig.correct_option ??
            (review.answerConfig.accepted ?? review.answerConfig.accepted_answers ?? []).join(' · ')} /></dd>
          <dt className="font-semibold">Worked solution</dt>
          <dd className="whitespace-pre-wrap break-words"><QuestionMath value={review.solution ?? 'Unavailable'} /></dd>
          <dt className="font-semibold">Academic memorandum</dt>
          <dd className="whitespace-pre-wrap break-words"><QuestionMath value={review.academicMemo ?? 'No reviewer memorandum recorded.'} /></dd>
          <dt className="font-semibold">Hints</dt>
          <dd>{review.hints.length ? <ol className="list-decimal pl-5">
            {review.hints.map((hint) => <li key={hint.level} className="whitespace-pre-wrap break-words"><QuestionMath value={hint.prompt} /></li>)}
          </ol> : 'No hints recorded.'}</dd>
        </dl>
      </section>
      {review.source && <section className="space-y-2 rounded-xl border p-4" aria-label="Source provenance">
        <h4 className="font-semibold">Source provenance</h4>
        <p className="break-all text-sm">{review.source.source_path}</p>
        <p className="break-all text-xs">SHA-256 {review.source.source_sha256}</p>
        <p className="text-sm">{humanise(review.source.confidence)} extraction confidence</p>
        <p className="whitespace-pre-wrap break-words text-sm">Source answer · {review.source.source_answer
          ? <QuestionMath value={review.source.source_answer} /> : 'No source answer recorded.'}</p>
        {review.source.evidence_note && <p className="break-words text-sm">{review.source.evidence_note}</p>}
        <LocationList locations={review.source.locator} />
        {!!review.source.warnings.length && <ul className="list-disc pl-5 text-sm">
          {review.source.warnings.map((warning, index) => <li key={index}>{humanise(warning)}</li>)}
        </ul>}
        <EvidenceViewer key={review.itemId} item={review.itemId} />
      </section>}
      {!!review.approvalErrors.length && <section aria-label="Approval blockers" className="space-y-2 text-sm text-amber-800 dark:text-amber-200">
        <h4 className="font-semibold">Approval blockers</h4>
        <ul className="list-disc pl-5">{review.approvalErrors.map((code) => <li key={code}>{humanise(code)}</li>)}</ul>
      </section>}
      {review.reviewStatus === 'draft' && <DraftEditor
        key={review.id} review={review} busy={busy}
        onSave={(draft, memo, changeNote) => void perform(
          () => saveAcademicReview(version, draft, memo, changeNote), 'Draft changes saved.',
        )} />}
      {review.reviewStatus === 'in_review' && review.source && <section className="space-y-2 rounded-xl border p-4">
        <h4 className="font-semibold">Publication permission and extraction clearance</h4>
        {review.clearance && <p className="break-words text-sm">Recorded reference · {review.clearance.publication_reference}</p>}
        <label className="grid gap-1 text-sm font-medium">Publication permission reference
          <input className={inputStyle} maxLength={400} value={reference} onChange={(event) => setReference(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium">How extraction warnings were resolved
          <textarea className={inputStyle} maxLength={4000} value={resolution} onChange={(event) => setResolution(event.target.value)} />
        </label>
        <button type="button" className={buttonStyle} disabled={busy || !reference.trim() || !resolution.trim()}
          onClick={() => void perform(() => recordAcademicClearance(version, reference, resolution), 'Clearance recorded.')}>Record clearance</button>
      </section>}
      <label className="grid gap-1 text-sm font-medium">Reviewer note
        <textarea className={inputStyle} maxLength={4000} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        {(review.reviewStatus === 'draft' || review.reviewStatus === 'rejected') &&
          <button className={buttonStyle} disabled={busy} onClick={() => void decide('submit_for_review')}>Submit for review</button>}
        {review.reviewStatus === 'in_review' && <>
          <button className={primaryStyle} disabled={busy || review.approvalErrors.length > 0 || Boolean(review.source && !review.clearance)}
            onClick={() => void decide('approve')}>Approve question</button>
          <button className={buttonStyle} disabled={busy} onClick={() => void decide('return_for_revision')}>Return to draft</button>
          <button className={buttonStyle} disabled={busy} onClick={() => void decide('reject')}>Reject</button>
        </>}
        {(review.reviewStatus === 'approved' || review.reviewStatus === 'retired' || review.reviewStatus === 'rejected') &&
          <button className={buttonStyle} disabled={busy} onClick={() => void perform(async () => {
            const next = await createRevision(version);
            if (next) onOpen(next);
          }, 'Revision draft created.')}>Create revision draft</button>}
        {review.reviewStatus === 'approved' && <button className={buttonStyle} disabled={busy} onClick={() => void decide('retire')}>Retire</button>}
      </div>
      <div className="grid gap-3 border-t pt-3 md:grid-cols-2">
        <section aria-label="Revision history">
          <h4 className="font-semibold">Revision history</h4>
          <ul className="space-y-1">{review.revisions.map((revision) => <li className="break-words text-sm" key={revision.id}>
            <button className="font-medium underline disabled:no-underline" disabled={revision.id === version}
              onClick={() => onOpen(revision.id)}>Version {revision.number} · {humanise(revision.status)}</button>
            {revision.note && <p>{revision.note}</p>}
          </li>)}</ul>
        </section>
        <section aria-label="Reviewer decisions">
          <h4 className="font-semibold">Review decisions</h4>
          {review.reviewHistory.length === 0 && <p className="text-sm">No decisions recorded.</p>}
          <ol className="space-y-2">{review.reviewHistory.map((entry, index) => <li className="break-words text-sm" key={index}>
            <p>{humanise(entry.action)} · {new Date(entry.at).toLocaleString()}</p>
            <p className="break-all text-xs">Reviewer {entry.reviewerId ?? 'Unavailable'}</p>
            {entry.notes && <p>{entry.notes}</p>}
          </li>)}</ol>
        </section>
      </div>
    </>}
  </Card>;
}
