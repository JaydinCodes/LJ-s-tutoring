import { createPortal } from 'react-dom';
import { useModalDialog } from '../../hooks/useModalDialog';
import { MathText } from './LearnerMath';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Send } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { EmptyState, ErrorState, PageShell, SkeletonCard } from '../../components/dashboard/DashboardDesignSystem';
import { AssessmentNavigation, LearnerResultSummary } from './LearningExperienceDesignSystem';
import { isGrade9Term1TopicCode } from './studentLearningRepository';
import { useAvailableLearningAssessments, useGrade9LearningCatalogue, useGrade9Term1LearningJourney, useLearningAssessmentSession, useSaveLearningAssessmentAnswerMutation, useStartLearningAssessmentMutation, useSubmitLearningAssessmentMutation } from './studentLearningQueries';

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function formatRemaining(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}

const assessmentPurpose = {
  entry_baseline: { label: 'Entry diagnostic', description: 'Check the foundations you will use in this term.' },
  topic_baseline: { label: 'Topic diagnostic', description: 'Check what you already understand before working through the topic.' },
  endline: { label: 'Independent topic assessment', description: 'Show what you can do across the skills in this topic.' },
  mastery_challenge: { label: 'Topic mastery challenge', description: 'Use what you know across the topic to choose answers in a fresh set of questions.' },
} as const;

export function StudentAssessmentIntroductionRoute() {
  const definitionId = useParams().definitionId ?? '';
  const navigate = useNavigate();
  const assessments = useAvailableLearningAssessments();
  const start = useStartLearningAssessmentMutation();
  const assessment = assessments.data?.find((item) => item.definitionId === definitionId) ?? null;
  async function begin() {
    if (!assessment || start.isPending) return;
    try {
      const sessionId = await start.mutateAsync({ definitionId: assessment.definitionId, idempotencyKey: crypto.randomUUID() });
      await navigate(`/dashboard/student/learning/assessment/session/${encodeURIComponent(sessionId)}`, { replace: true });
    } catch { /* The mutation error remains visible on this screen. */ }
  }
  if (assessments.isPending) return <PageShell title="Assessment" subtitle="Preparing your assessment." section="student"><SkeletonCard className="min-h-80" /></PageShell>;
  if (assessments.isError) return <PageShell title="Assessment" subtitle="Your independent assessment." section="student"><ErrorState title="Assessment unavailable" description="Check your connection and try again." onRetry={() => void assessments.refetch()} /></PageShell>;
  if (!assessment) return <PageShell title="Assessment" subtitle="Your independent assessment." section="student"><EmptyState title="Assessment unavailable" description="This assessment may still be under review or no longer be open." /></PageShell>;

  const purpose = assessmentPurpose[assessment.assessmentType];
  return (
    <PageShell title={assessment.name} subtitle={purpose.label} section="student">
      <div className="studio-assessment">
        <h2>Ready when you are</h2>
        <p>{purpose.description}</p>
        <dl className="assessment-facts">
          <div><dt>Questions</dt><dd>{assessment.questionCount}</dd></div>
          <div><dt>Time</dt><dd>{assessment.durationMinutes} min</dd></div>
          <div><dt>Answers</dt><dd>Saved as you go</dd></div>
        </dl>
        <p>The timer starts when your session opens. Refreshing keeps your saved choices and the same deadline.</p>
        <details>
          <summary>Assessment rules</summary>
          <p>Work independently. Use your exercise book for calculations. Hints and correct answers are hidden during the assessment. Unanswered questions receive zero marks.</p>
        </details>
        <div className="assessment-actions">
          <Link className="record-link" to="/dashboard/student/learning">Back to Learning</Link>
          <button className="assessment-action" disabled={start.isPending} onClick={() => void begin()} type="button">
            {start.isPending ? 'Starting securely…' : 'Start assessment'} <ArrowRight aria-hidden="true" />
          </button>
        </div>
        {start.isError && <p role="alert">{message(start.error)}</p>}
      </div>
    </PageShell>
  );
}

function SubmitAssessmentDialog({ answered, total, pending, onClose, onConfirm }: {
  answered: number; total: number; pending: boolean; onClose: () => void; onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const savedSummary = total === 1
    ? (answered ? 'Your answer is saved.' : 'You have not answered this question.')
    : `You have saved ${answered} of ${total} answers.`;
  useModalDialog({ dialogRef, open: true, onClose: () => { if (!pending) onClose(); } });
  return createPortal(
    <div className="studio-shell assessment-backdrop">
      <section ref={dialogRef} tabIndex={-1} aria-labelledby="submit-assessment-title" aria-describedby="submit-assessment-copy" aria-modal="true" role="alertdialog">
        <h2 id="submit-assessment-title">Submit assessment?</h2>
        <p id="submit-assessment-copy">{savedSummary} Unanswered questions receive zero marks. You cannot change answers after submitting.</p>
        <div className="assessment-actions">
          <button type="button" data-modal-initial-focus disabled={pending} onClick={onClose}>Keep reviewing</button>
          <button className="assessment-action" type="button" disabled={pending} onClick={onConfirm}>
            {pending ? 'Submitting…' : 'Submit now'} <Send aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>, document.body,
  );
}

export function StudentAssessmentSessionRoute() {
  const sessionId = useParams().sessionId ?? '';
  const sessionQuery = useLearningAssessmentSession(sessionId);
  const save = useSaveLearningAssessmentAnswerMutation(sessionId);
  const submit = useSubmitLearningAssessmentMutation(sessionId);
  const [activeIndex, setActiveIndex] = useState(0);
  const [clock, setClock] = useState(Date.now);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  useEffect(() => { const timer = window.setInterval(() => setClock(Date.now()), 1_000); return () => window.clearInterval(timer); }, []);
  const session = sessionQuery.data;
  // Anchor server time to the response, so the display counts down between polls.
  const elapsed = Math.max(0, clock - sessionQuery.dataUpdatedAt);
  const remaining = session ? Date.parse(session.expiresAt) - Date.parse(session.serverNow) - elapsed : 0;
  const expired = session?.status === 'in_progress' && remaining <= 0;
  const { refetch } = sessionQuery;
  useEffect(() => { if (expired) void refetch(); }, [expired, refetch]);
  const questions = session?.questions ?? [];
  const current = questions[Math.min(activeIndex, Math.max(0, questions.length - 1))] ?? null;
  const answered = questions.filter((item) => item.selectedOption).length;
  async function select(option: 'A' | 'B' | 'C' | 'D') {
    if (!current || session?.status !== 'in_progress' || save.isPending || submit.isPending || expired) return;
    setSaveError(null);
    try { await save.mutateAsync({ sessionQuestionId: current.sessionQuestionId, selectedOption: option, idempotencyKey: crypto.randomUUID() }); await sessionQuery.refetch(); } catch (error) { setSaveError(message(error)); await sessionQuery.refetch(); }
  }
  async function finalise() {
    if (!session || submit.isPending || save.isPending || expired) return;
    try { await submit.mutateAsync(); setConfirmSubmit(false); await sessionQuery.refetch(); } catch (error) { setSaveError(message(error)); setConfirmSubmit(false); await sessionQuery.refetch(); }
  }
  if (sessionQuery.isPending) return <PageShell title="Assessment" subtitle="Restoring your secure session." section="student"><SkeletonCard className="min-h-80" /></PageShell>;
  if (sessionQuery.isError || !session) return <PageShell title="Assessment" subtitle="Independent assessment" section="student"><ErrorState title="Session unavailable" description="Your saved assessment may have expired or your connection was interrupted." onRetry={() => void sessionQuery.refetch()} /></PageShell>;
  if (session.status === 'submitted' || session.status === 'timed_out') return <AssessmentResult session={session} />;
  if (!current) return <PageShell title="Assessment" subtitle="Independent assessment" section="student"><EmptyState title="No questions available" description="This form is incomplete and cannot be completed." /></PageShell>;

  const busy = save.isPending || submit.isPending || expired;
  return (
    <PageShell title="Assessment" subtitle={session.assessment.name} section="student">
      <div className="studio-assessment">
        <AssessmentNavigation current={activeIndex + 1} total={questions.length} remaining={formatRemaining(remaining)} />
        <div className="assessment-layout">
          <section aria-labelledby="question-prompt">
            <p className="assessment-prompt" id="question-prompt"><MathText value={current.prompt} /></p>
            <fieldset aria-label={`Answer choices for question ${activeIndex + 1}`} disabled={busy}>
              <legend className="sr-only">Choose one answer</legend>
              {(['A', 'B', 'C', 'D'] as const).map(key => (
                <label key={key}>
                  <input checked={current.selectedOption === key} name={`assessment-${current.sessionQuestionId}`}
                    onChange={() => void select(key)} type="radio" value={key} />
                  <strong>{key}</strong><span><MathText value={current.options[key]} /></span>
                </label>
              ))}
            </fieldset>
            <p className="assessment-receipt" role="status">
              {expired ? 'Time is up. Checking your session…' : save.isPending ? 'Saving answer…'
                : current.selectedOption ? <><CheckCircle2 aria-hidden="true" /> Answer saved</> : 'Choose one answer to save it.'}
            </p>
            {saveError && <p role="alert">{saveError}</p>}
            <div className="assessment-actions">
              <button disabled={activeIndex === 0 || busy} onClick={() => setActiveIndex(index => index - 1)} type="button">
                <ArrowLeft aria-hidden="true" /> Previous
              </button>
              {activeIndex < questions.length - 1
                ? <button className="assessment-action" disabled={busy} onClick={() => setActiveIndex(index => index + 1)} type="button">Next <ArrowRight aria-hidden="true" /></button>
                : <button className="assessment-action" disabled={busy} onClick={() => setConfirmSubmit(true)} type="button"><Send aria-hidden="true" /> Submit assessment</button>}
            </div>
          </section>
          <aside>
            <h2>Review answers</h2>
            <p>{answered} of {questions.length} saved</p>
            <div className="assessment-jump">
              {questions.map((question, index) => (
                <button aria-label={`Question ${index + 1}${question.selectedOption ? ', answered' : ', unanswered'}`}
                  aria-current={index === activeIndex ? 'step' : undefined} disabled={busy} key={question.sessionQuestionId}
                  onClick={() => setActiveIndex(index)} type="button">
                  {index + 1}{question.selectedOption && <CheckCircle2 aria-hidden="true" />}
                </button>
              ))}
            </div>
            <p>Use your exercise book for calculations. There are no hints or instant results in an assessment.</p>
          </aside>
        </div>
        {confirmSubmit && !expired && <SubmitAssessmentDialog answered={answered} total={questions.length} pending={submit.isPending}
          onClose={() => setConfirmSubmit(false)} onConfirm={() => void finalise()} />}
      </div>
    </PageShell>
  );
}

function AssessmentResult({ session }: { session: NonNullable<ReturnType<typeof useLearningAssessmentSession>['data']> }) {
  const result = session.result;
  const resultTerm = session.assessment.topicCode && !isGrade9Term1TopicCode(session.assessment.topicCode) ? 2 : 1;
  const journeyQuery = useGrade9Term1LearningJourney(resultTerm);
  const catalogueQuery = useGrade9LearningCatalogue();
  if (!result) return <PageShell title="Assessment submitted" subtitle={session.assessment.name} section="student"><EmptyState title="Your result is being prepared" description="Refresh shortly to see the recorded assessment outcome." /></PageShell>;
  const skills = result.skillBreakdown;
  const sampledSkills = skills.filter((skill) => skill.total > 1);
  const strongest = [...sampledSkills].sort((a, b) => b.percentage - a.percentage)[0];
  const weakest = [...sampledSkills].sort((a, b) => a.percentage - b.percentage)[0];
  const focusSkill = result.recommendation?.focusSkillCode;
  const lesson = catalogueQuery.data?.flatMap((topic) => topic.skills.map((skill) => ({ topic, skill }))).find(({ skill }) => skill.skillCode === focusSkill);
  const nextTopic = journeyQuery.data?.topics.find((topic) => topic.status !== 'mastered' && topic.topicCode !== session.assessment.topicCode) ?? null;
  const fallbackTopicRoute = session.assessment.topicCode ? `/dashboard/student/learning/topic/${encodeURIComponent(session.assessment.topicCode)}` : '/dashboard/student/learning';
  const nextRoute = lesson ? `/dashboard/student/learning/topic/${encodeURIComponent(lesson.topic.topicCode)}/lesson/${encodeURIComponent(lesson.skill.skillCode)}` : result.recommendation?.nextStep === 'advance_to_dependent_topic' && nextTopic ? `/dashboard/student/learning/topic/${encodeURIComponent(nextTopic.topicCode)}` : journeyQuery.data?.primary.route || fallbackTopicRoute;
  const buildNext = lesson?.skill.skillName ?? weakest?.skillName ?? null;
  const topicMastered = result.topicMastery?.status === 'mastered';
  const outcome = topicMastered ? `You've mastered ${session.assessment.topicName ?? 'this topic'}.` : result.recommendation?.nextStep === 'offer_mastery_challenge' || result.recommendation?.nextStep === 'mastery_challenge_available' ? 'You are ready for your mastery challenge.' : buildNext ? `Let's work on ${buildNext}.` : 'Your result is saved. Keep following your learning pathway.';
  const nextLabel = topicMastered ? 'Continue to next topic' : lesson ? 'Open recommended lesson' : result.recommendation?.nextStep === 'offer_mastery_challenge' || result.recommendation?.nextStep === 'mastery_challenge_available' ? 'Open mastery challenge' : 'Continue learning';
  return (
    <PageShell title={session.status === 'timed_out' ? 'Time is up' : 'Assessment submitted'} subtitle={session.assessment.name} section="student">
      <div className="studio-assessment">
        <LearnerResultSummary label="Assessment result" score={`${result.percentage}%`} title={outcome}
          message={`You scored ${result.rawScore} out of ${result.totalMarks}.`} strongest={strongest?.skillName} buildNext={topicMastered ? null : buildNext} />
        <section>
          <h2>What to do next</h2>
          <p>{topicMastered ? 'Move forward when you are ready.' : buildNext ? `A focused lesson and practice path can help with ${buildNext}.` : 'Return to your pathway for the next available step.'}</p>
          <Link className="record-link" to={nextRoute}>{nextLabel} <ArrowRight aria-hidden="true" /></Link>
        </section>
        <details>
          <summary>View assessment details</summary>
          <p>These results describe the questions on this form. A skill sampled once needs more evidence before drawing a conclusion.</p>
          {skills.map(skill => <article key={skill.skillCode}>
            <h3>{skill.skillName}</h3>
            <p>{skill.correct} of {skill.total} correct · {skill.percentage}%</p>
          </article>)}
          {result.questionFeedback.length > 0 && <section>
            <h3>Released solutions</h3>
            {result.questionFeedback.map((feedback, index) => <article key={feedback.sessionQuestionId}>
              <p>Question {index + 1} · {feedback.isCorrect ? 'Correct' : `Correct answer: ${feedback.correctOption}`}</p>
              {feedback.distractorExplanation && <p><MathText value={feedback.distractorExplanation} /></p>}
              <p><MathText value={feedback.workedSolution} /></p>
            </article>)}
          </section>}
        </details>
        <Link className="record-link" to="/dashboard/student/results?view=skills">Review skill progress <ArrowRight aria-hidden="true" /></Link>
      </div>
    </PageShell>
  );
}
