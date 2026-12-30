import { lazy, useDeferredValue, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ExternalLink, Minus, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { DataTable } from '../../components/ui/DataTable';
import { FormField, TextArea, TextInput } from '../../components/ui/FormField';
import { ErrorState, InlineFeedback, LoadingState } from '../../components/ui/State';
import { formatDate } from '../../lib/utils/format';
import { useAuth } from '../auth/AuthProvider';
import { MathText } from '../learning/LearnerMath';
import { loadMarkingQueue, loadMarkingReview, saveMarkingReview, type MarkingScope, type ReviewAction } from './assignmentMarkingReview';
import { calculateReviewScores } from './assignmentReviewScores';

const scopes = [
  { value: 'pending', label: 'To review' }, { value: 'approved', label: 'Approved' }, { value: 'closed', label: 'Previous reviews' },
] as const;
const reviewLabels: Record<string, string> = {
  pending: 'Awaiting marking', save: 'Draft saved', approve: 'Tutor approved', reject: 'Rejected', reopen: 'Re-marking', publish: 'Published', legacy: 'Previously marked',
};
const flagLabels = { unreadable: 'Unreadable', ambiguous: 'Ambiguous answer', uncertain: 'Uncertain grading', missing_working: 'Missing working' };
const actionMessages: Record<ReviewAction, string> = {
  save: 'Draft saved.', approve: 'Approved. Ready to publish.', reject: 'Review rejected.', reopen: 'Re-marking opened.', publish: 'Results published.',
};
const AdminMarkingJobs = lazy(() => import('../admin/AdminOperationsRoutes').then((module) => ({ default: module.AdminAiGradingRoute })));

export function AdminMarkingWorkspace() {
  const [params] = useSearchParams();
  return params.get('view') === 'jobs' ? <AdminMarkingJobs /> : <AssignmentMarkingWorkspace role="admin" />;
}

export function AssignmentMarkingWorkspace({ role }: { role: 'admin' | 'tutor' }) {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const scope = scopes.find((item) => item.value === params.get('scope'))?.value ?? 'pending';
  const selected = params.get('submission');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search.trim());
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const queue = useQuery({ queryKey: ['assignment-marking-queue', profile?.id, scope, deferredSearch, page], queryFn: () => loadMarkingQueue(scope, deferredSearch, page), enabled: Boolean(profile?.id) });
  const detail = useQuery({ queryKey: ['assignment-marking-review', profile?.id, selected], queryFn: () => loadMarkingReview(selected!), enabled: Boolean(profile?.id && selected) });
  const queryClient = useQueryClient();
  const next = queue.data?.rows[(queue.data.rows.findIndex((item) => item.submission_id === selected)) + 1];

  function navigate(nextScope: MarkingScope, submission?: string) {
    setParams({ ...(nextScope === 'pending' ? {} : { scope: nextScope }), ...(submission ? { submission } : {}) });
  }

  return (
    <DashboardShell title="AI Marking" subtitle="Submission review" section={role}>
      {notice ? <p role="status" className="mb-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p> : null}
      {selected ? (
        <section className="space-y-3" aria-label="Submission review workspace">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="academy-btn academy-btn-outline inline-flex gap-2" onClick={() => { setNotice(''); navigate(scope); }}><ArrowLeft size={16} /> Queue</button>
            {next ? <button type="button" className="academy-btn academy-btn-outline inline-flex gap-2" onClick={() => { setNotice(''); navigate(scope, next.submission_id); }}>Next in queue <ArrowRight size={16} /></button> : null}
          </div>
          {detail.isPending ? <LoadingState title="Loading learner work" /> : null}
          {detail.error ? <ErrorState title="Review unavailable" description={detail.error.message} onRetry={() => void detail.refetch()} /> : null}
          {detail.data ? <MarkingEditor key={detail.data.row.id} detail={detail.data} role={role} onSaved={async (action) => {
            setNotice(actionMessages[action]);
            await Promise.all([detail.refetch(), queryClient.invalidateQueries({ queryKey: ['assignment-marking-queue', profile?.id] })]);
          }} /> : null}
        </section>
      ) : (
        <section className="space-y-3" aria-label="Marking queue">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-1" role="group" aria-label="Queue status">
              {scopes.map((item) => <button key={item.value} type="button" aria-pressed={scope === item.value} className={`academy-btn ${scope === item.value ? 'academy-btn-primary' : 'academy-btn-outline'}`} onClick={() => { setPage(0); setNotice(''); navigate(item.value); }}>{item.label}</button>)}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <FormField label="Find a submission"><TextInput type="search" value={search} maxLength={120} placeholder="Learner or assignment" onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></FormField>
              <button type="button" className="academy-btn academy-btn-outline" disabled={queue.isFetching} aria-label="Refresh queue" title="Refresh queue" onClick={() => void queue.refetch()}><RefreshCw size={17} /></button>
              {role === 'admin' ? <Link className="academy-btn academy-btn-outline" to="?view=jobs">AI jobs</Link> : null}
            </div>
          </div>
          {queue.isPending ? <LoadingState title="Loading marking queue" /> : null}
          {queue.error ? <ErrorState title="Queue unavailable" description={queue.error.message} onRetry={() => void queue.refetch()} /> : null}
          {queue.data ? <DataTable compact rows={queue.data.rows} empty="No submissions in this queue." columns={[
            { key: 'learner', label: 'Learner', render: (row) => <strong>{row.student_label}</strong> },
            { key: 'assignment', label: 'Assignment', render: (row) => row.assignment_title },
            { key: 'received', label: 'Submitted', render: (row) => formatDate(row.submitted_at) },
            { key: 'state', label: 'Review', render: (row) => <>{reviewLabels[row.review_state]}{row.requires_attention && scope === 'pending' ? <span className="ml-2 inline-flex items-center gap-1 text-amber-800 dark:text-amber-200"><TriangleAlert size={14} /> Flagged</span> : null}{row.review_state === 'pending' && row.grading_status !== 'completed' ? <p className="text-xs text-slate-600 dark:text-slate-300">{['pending', 'in_progress'].includes(row.grading_status) ? 'AI draft pending' : 'No AI draft'}</p> : null}</> },
            { key: 'action', label: 'Action', render: (row) => <button type="button" className="academy-btn academy-btn-outline" onClick={() => { setNotice(''); navigate(scope, row.submission_id); }}>Review</button> },
          ]} /> : null}
          {page || queue.data?.hasMore ? <div className="flex justify-end gap-2">
            <button type="button" aria-label="Previous queue page" title="Previous queue page" className="academy-btn academy-btn-outline" disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></button>
            <button type="button" aria-label="Next queue page" title="Next queue page" className="academy-btn academy-btn-outline" disabled={!queue.data?.hasMore} onClick={() => setPage(page + 1)}><ChevronRight size={17} /></button>
          </div> : null}
        </section>
      )}
    </DashboardShell>
  );
}

type Detail = Awaited<ReturnType<typeof loadMarkingReview>>;
type EvidenceTarget = { index: number; page: number };

function initialEdits(detail: Detail) {
  const history = detail.history[0];
  const stored = history?.scores as Record<string, number | null> | null;
  return Object.fromEntries(detail.questions.map((question) => {
    const previousMark = question.id === 'overall' && detail.row.marks_awarded != null
      ? Math.round(detail.row.marks_awarded * question.maxMarks) / 100 : null;
    return [question.id, stored && question.id in stored ? String(stored[question.id] ?? '')
      : question.flags.length ? '' : String(previousMark ?? question.marksAwarded ?? '')];
  }));
}

function initialFeedback(detail: Detail) {
  return detail.history.length ? detail.history[0].feedback ?? '' : detail.row.feedback ?? detail.row.ai_feedback ?? '';
}

function MarkingEditor({ detail, role, onSaved }: { detail: Detail; role: 'admin' | 'tutor'; onSaved: (action: ReviewAction) => Promise<void> }) {
  const { row, history, questions } = detail;
  const [edits, setEdits] = useState(() => initialEdits(detail));
  const [feedback, setFeedback] = useState(() => initialFeedback(detail));
  const [reasonAction, setReasonAction] = useState<'reject' | 'reopen' | null>(null);
  const [reason, setReason] = useState('');
  const [target, setTarget] = useState<EvidenceTarget>({ index: detail.files.length ? 0 : -1, page: 1 });
  const [dirty, setDirty] = useState(false);
  const [revision, setRevision] = useState(row.revision);
  const state = history[0]?.action ?? (row.status === 'marked' || row.status === 'returned' ? 'legacy' : 'pending');
  const editable = ['pending', 'save', 'reopen'].includes(state);
  const calculated = calculateReviewScores(questions, edits);

  useEffect(() => {
    if (!dirty) {
      setRevision(detail.row.revision);
      setEdits(initialEdits(detail));
      setFeedback(initialFeedback(detail));
    }
  }, [detail, dirty]);

  const review = useMutation({
    mutationFn: (action: ReviewAction) => saveMarkingReview({
      submissionId: row.id, revision, action,
      ...(action === 'save' || action === 'approve' ? { scores: calculated.scores, feedback } : {}),
      ...(action === 'reject' || action === 'reopen' ? { reason: reason.trim() } : {}),
    }),
    onSuccess: async (_result, action) => { setReason(''); setReasonAction(null); setDirty(false); await onSaved(action); },
  });
  const apply = (action: ReviewAction) => review.mutate(action);
  const busy = review.isPending;

  return <>
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-700">
      <div className="min-w-0 break-words"><h2 className="text-lg font-semibold">{row.assignments?.title ?? 'Submission'}</h2><p className="text-sm text-slate-600 dark:text-slate-300">{row.students?.profiles?.full_name ?? 'Learner'}</p></div>
      <p className="text-sm font-semibold">{reviewLabels[state]}</p>
    </header>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <DocumentPane detail={detail} target={target} onTarget={setTarget} />
      <section className="min-w-0 space-y-3" aria-label="Marks and feedback">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-700">
          <h3 className="font-semibold">Marks</h3>
          <output aria-live="polite" className="text-sm font-semibold tabular-nums">{calculated.earned} / {calculated.available} · {calculated.percentage}%{calculated.missing ? ' (incomplete)' : ''}</output>
        </div>
        <ol className="max-h-[55vh] divide-y divide-slate-200 overflow-auto pr-2 dark:divide-slate-700">
          {questions.map((question) => <li key={question.id} className={`space-y-1 px-2 py-2 [overflow-wrap:anywhere] ${question.flags.length ? 'border-l-2 border-amber-500 bg-amber-50/60 dark:bg-amber-950/30' : 'border-l-2 border-transparent'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h4 className="text-sm font-semibold">{question.id === 'overall' ? 'Overall' : `Question ${question.id}`}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">AI {question.marksAwarded ?? '—'} / {question.maxMarks}{question.alternative ? ' · Alternative method' : ''}</p>
              </div>
              <label className="flex items-center gap-2 text-sm"><span className="sr-only">{question.id === 'overall' ? 'Overall mark' : `Mark for question ${question.id}`}</span>
                <TextInput className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1.5 tabular-nums dark:border-slate-600 dark:bg-slate-900" type="number" min="0" max={question.maxMarks} step="0.01" disabled={!editable || busy}
                  aria-invalid={Boolean(edits[question.id]?.trim()) && calculated.scores[question.id] === null}
                  value={edits[question.id] ?? ''} onChange={(event) => { setDirty(true); setEdits({ ...edits, [question.id]: event.target.value }); }} /> / {question.maxMarks}
              </label>
            </div>
            {question.flags.length ? <p className="flex items-start gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200"><TriangleAlert size={14} className="shrink-0" />{question.flags.map((flag) => flagLabels[flag]).join(', ')}</p> : null}
            {question.reasoningIssue ? <p className="text-sm"><MathText value={question.reasoningIssue} /></p> : null}
            {question.feedback ? <p className="text-sm text-slate-700 dark:text-slate-200"><MathText value={question.feedback} /></p> : null}
            {question.awards.length ? <details className="text-xs"><summary className="cursor-pointer font-semibold">AI reasoning and evidence</summary>
              <ul className="mt-1 space-y-1">{question.awards.map((award, index) => <li key={`${question.id}-${index}`}>
                <button type="button" className="font-semibold text-brand-aegean underline dark:text-brand-gold" onClick={() => setTarget({ index: award.source === 'student_text' ? -1 : Number(award.source.replace('student_file_', '')) - 1, page: award.page })}>
                  {award.source === 'student_text' ? 'Typed work' : `File ${award.source.replace('student_file_', '')}, page ${award.page}`}
                </button> · {award.marks} {award.kind}: <q><MathText value={award.working} /></q>. <MathText value={award.reason} />
              </li>)}</ul>
            </details> : null}
          </li>)}
        </ol>
        {calculated.invalid ? <InlineFeedback>Enter a mark within each question’s maximum, using up to two decimal places.</InlineFeedback> : null}
        <FormField label="Learner feedback"><TextArea value={feedback} maxLength={5000} readOnly={!editable || busy} onChange={(event) => { setDirty(true); setFeedback(event.target.value); }} /></FormField>
        {row.ai_feedback && feedback !== row.ai_feedback ? <details className="text-sm"><summary className="cursor-pointer font-semibold">Original AI feedback</summary><p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]"><MathText value={row.ai_feedback} /></p></details> : null}
        {reasonAction ? <div className="space-y-2 border-b border-slate-200 pb-3 dark:border-slate-700">
          <FormField label={reasonAction === 'reopen' ? 'Reason for re-marking' : 'Reason for rejection'}><TextArea value={reason} maxLength={1000} onChange={(event) => setReason(event.target.value)} /></FormField>
          <div className="flex flex-wrap gap-2"><button className="academy-btn academy-btn-primary" type="button" disabled={busy || !reason.trim()} onClick={() => apply(reasonAction)}>{reasonAction === 'reopen' ? 'Confirm re-marking' : 'Confirm rejection'}</button>
            <button className="academy-btn academy-btn-outline" type="button" disabled={busy} onClick={() => { setReasonAction(null); setReason(''); }}>Cancel</button></div>
        </div> : <div className="flex flex-wrap items-center gap-2">
          {editable ? <>
            {role === 'tutor' ? <button className="academy-btn academy-btn-primary" type="button" disabled={busy || calculated.missing || calculated.invalid} onClick={() => apply('approve')}>Approve</button> : null}
            <button className="academy-btn academy-btn-outline" type="button" disabled={busy || calculated.invalid} onClick={() => apply('save')}>Save draft</button>
            <button className="academy-btn academy-btn-outline" type="button" disabled={busy} onClick={() => setReasonAction('reject')}>Reject</button>
            {role === 'admin' ? <p className="text-xs text-slate-600 dark:text-slate-300">Awaiting tutor approval</p> : null}
          </> : <>
            {state === 'approve' ? <button className="academy-btn academy-btn-primary" type="button" disabled={busy} onClick={() => apply('publish')}>Publish results</button> : null}
            <button className="academy-btn academy-btn-outline" type="button" disabled={busy} onClick={() => setReasonAction('reopen')}>Re-mark</button>
          </>}
          {busy ? <span role="status" className="text-sm">Saving…</span> : null}
        </div>}
        {review.error ? <InlineFeedback>{review.error.message === 'submission_revision_conflict' ? 'Another reviewer changed this submission. Reopen it from the queue before saving again.' : review.error.message}</InlineFeedback> : null}
        {history.length ? <details className="border-t border-slate-200 pt-2 text-sm dark:border-slate-700">
          <summary className="cursor-pointer font-semibold">Review history</summary>
          <ol className="mt-2 space-y-1">{history.map((event) => <li className="[overflow-wrap:anywhere]" key={event.submission_revision}>
            <strong>{reviewLabels[event.action]}</strong> · {new Date(event.created_at).toLocaleString()}{event.percentage != null ? ` · ${event.percentage}%` : ''}{event.reason ? ` · ${event.reason}` : ''}
          </li>)}</ol>
        </details> : null}
      </section>
    </div>
  </>;
}

function DocumentPane({ detail, target, onTarget }: { detail: Detail; target: EvidenceTarget; onTarget: (target: EvidenceTarget) => void }) {
  const [zoom, setZoom] = useState(100);
  const file = detail.files[target.index];
  const image = file?.mime && ['image/jpeg', 'image/png', 'image/webp'].includes(file.mime);
  return <section className="min-w-0 space-y-2 xl:sticky xl:top-3" aria-label="Learner work">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-700">
      <h3 className="font-semibold">Learner work</h3>
      <div className="flex items-center gap-1">
        {image ? <>
          <button type="button" title="Zoom out" aria-label="Zoom out" className="academy-btn academy-btn-outline" disabled={zoom === 100} onClick={() => setZoom(zoom - 25)}><Minus size={16} /></button>
          <button type="button" title="Zoom in" aria-label="Zoom in" className="academy-btn academy-btn-outline" disabled={zoom === 250} onClick={() => setZoom(zoom + 25)}><Plus size={16} /></button>
        </> : null}
        {file?.url ? <a className="academy-btn academy-btn-outline" href={file.url} target="_blank" rel="noreferrer" aria-label="Open file in new tab" title="Open file in new tab"><ExternalLink size={16} /></a> : null}
      </div>
    </div>
    <div className="flex flex-wrap gap-1" role="group" aria-label="Submission files">
      {detail.files.map((entry, index) => <button type="button" key={`${entry.name}-${index}`} title={entry.name} aria-pressed={target.index === index} className={`academy-btn ${target.index === index ? 'academy-btn-primary' : 'academy-btn-outline'}`} onClick={() => { setZoom(100); onTarget({ index, page: 1 }); }}>File {index + 1}</button>)}
      {detail.row.text_answer ? <button type="button" aria-pressed={target.index === -1} className={`academy-btn ${target.index === -1 ? 'academy-btn-primary' : 'academy-btn-outline'}`} onClick={() => onTarget({ index: -1, page: 1 })}>Typed work</button> : null}
    </div>
    <div className="max-h-[75vh] overflow-auto rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
      {file?.url && image ? <img src={file.url} alt={file.name} className="mx-auto block max-w-none" style={{ width: `${zoom}%` }} />
        : file?.url && file.mime === 'application/pdf' ? <iframe key={`${target.index}:${target.page}`} className="block h-[65vh] w-full" src={`${file.url}#page=${target.page}`} title={file.name} referrerPolicy="no-referrer" />
        : target.index === -1 && detail.row.text_answer ? <p className="min-h-36 whitespace-pre-wrap p-4 text-base leading-relaxed [overflow-wrap:anywhere]"><MathText value={detail.row.text_answer} /></p>
        : <p className="p-4 text-sm">{file?.url ? 'Open the file in a new tab to view it.' : 'No preview available.'}</p>}
    </div>
  </section>;
}