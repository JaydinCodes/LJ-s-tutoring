import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Send, ShieldCheck } from 'lucide-react';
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
      void navigate(`/dashboard/student/learning/assessment/session/${encodeURIComponent(sessionId)}`, { replace: true });
      await navigate(`/dashboard/student/learning/assessment/session/${encodeURIComponent(sessionId)}`, { replace: true });
    } catch { /* The mutation error remains visible on this screen. */ }
  }
  if (assessments.isPending) return <PageShell title="Assessment" subtitle="Preparing your assessment." section="student"><SkeletonCard className="min-h-80" /></PageShell>;
  if (assessments.isError) return <PageShell title="Assessment" subtitle="Your independent assessment." section="student"><ErrorState title="Assessment unavailable" description="Check your connection and try again." onRetry={() => void assessments.refetch()} /></PageShell>;
  if (!assessment) return <PageShell title="Assessment" subtitle="Your independent assessment." section="student"><EmptyState title="Assessment unavailable" description="This assessment may still be under review or no longer be open." /></PageShell>;

  return <PageShell title={assessment.name} subtitle="Independent assessment" section="student"><main className="mx-auto max-w-3xl"><section className="rounded-[1.75rem] border border-brand-gold/30 bg-brand-navy p-6 text-brand-parchment sm:p-8"><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-gold"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Independent assessment</p><h1 className="mt-3 font-display text-3xl font-semibold text-white">Ready when you are</h1><p className="mt-2 max-w-2xl leading-7 text-brand-marble">Show what you know about {assessment.topicName ?? 'Grade 9 Mathematics'} in a focused, timed session.</p><dl className="mt-5 grid grid-cols-3 gap-2"><div className="rounded-xl bg-white/5 p-3"><dt className="text-xs text-brand-marble">Questions</dt><dd className="mt-1 font-semibold text-white">{assessment.questionCount}</dd></div><div className="rounded-xl bg-white/5 p-3"><dt className="text-xs text-brand-marble">Time</dt><dd className="mt-1 font-semibold text-white">{assessment.durationMinutes} min</dd></div><div className="rounded-xl bg-white/5 p-3"><dt className="text-xs text-brand-marble">Answers</dt><dd className="mt-1 font-semibold text-white">Saved as you go</dd></div></dl><button className="academy-btn-primary mt-6 inline-flex min-h-12 items-center gap-2 rounded-full px-6" disabled={start.isPending} onClick={() => void begin()} type="button">{start.isPending ? 'Starting securely…' : 'Start assessment'} <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>{start.isError ? <p className="mt-3 text-sm text-red-200" role="alert">{message(start.error)}</p> : null}<details className="mt-5 border-t border-white/10 pt-4 text-sm text-brand-marble"><summary className="cursor-pointer font-semibold text-white">Assessment rules</summary><ul className="mt-3 space-y-2 leading-6"><li>The timer starts only after your secure session is created.</li><li>Refreshing does not reset the timer; saved choices return when you reconnect.</li><li>There are no hints or instant correctness results during an assessment.</li></ul></details></section><Link className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-brand-aegean hover:underline" to="/dashboard/student/learning">Back to Learning</Link></main></PageShell>;
}

export function StudentAssessmentSessionRoute() {
  const sessionId = useParams().sessionId ?? '';
  const sessionQuery = useLearningAssessmentSession(sessionId);
  const save = useSaveLearningAssessmentAnswerMutation(sessionId);
  const submit = useSubmitLearningAssessmentMutation(sessionId);
  const [activeIndex, setActiveIndex] = useState(0);
  const [clock, setClock] = useState(Date.now());
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  useEffect(() => { const timer = window.setInterval(() => setClock(Date.now()), 1_000); return () => window.clearInterval(timer); }, []);
  const session = sessionQuery.data;
  const offset = session ? Date.parse(session.serverNow) - Date.now() : 0;
  const remaining = session ? Date.parse(session.expiresAt) - (clock + offset) : 0;
  useEffect(() => { if (session?.status === 'in_progress' && remaining <= 0) void sessionQuery.refetch(); }, [remaining, session?.status, sessionQuery]);
  const questions = session?.questions ?? [];
  const current = questions[Math.min(activeIndex, Math.max(0, questions.length - 1))] ?? null;
  const answered = questions.filter((item) => item.selectedOption).length;
  async function select(option: 'A' | 'B' | 'C' | 'D') {
    if (!current || session?.status !== 'in_progress' || save.isPending) return;
    setSaveError(null);
    try { await save.mutateAsync({ sessionQuestionId: current.sessionQuestionId, selectedOption: option, idempotencyKey: crypto.randomUUID() }); await sessionQuery.refetch(); } catch (error) { setSaveError(message(error)); await sessionQuery.refetch(); }
  }
  async function finalise() {
    if (!session || submit.isPending) return;
    try { await submit.mutateAsync(); setConfirmSubmit(false); await sessionQuery.refetch(); } catch (error) { setSaveError(message(error)); setConfirmSubmit(false); await sessionQuery.refetch(); }
  }
  if (sessionQuery.isPending) return <PageShell title="Assessment" subtitle="Restoring your secure session." section="student"><SkeletonCard className="min-h-80" /></PageShell>;
  if (sessionQuery.isError || !session) return <PageShell title="Assessment" subtitle="Independent assessment" section="student"><ErrorState title="Session unavailable" description="Your saved assessment may have expired or your connection was interrupted." onRetry={() => void sessionQuery.refetch()} /></PageShell>;
  if (session.status === 'submitted' || session.status === 'timed_out') return <AssessmentResult session={session} />;
  if (!current) return <PageShell title="Assessment" subtitle="Independent assessment" section="student"><EmptyState title="No questions available" description="This form is incomplete and cannot be completed." /></PageShell>;

  return <PageShell title="Assessment" subtitle={session.assessment.name} section="student"><main className="mx-auto max-w-5xl"><AssessmentNavigation current={activeIndex + 1} total={questions.length} remaining={formatRemaining(remaining)} /><div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]"><section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-900 sm:p-8"><p className="whitespace-pre-wrap text-xl font-semibold leading-8 text-brand-navy dark:text-brand-parchment sm:text-2xl">{current.prompt}</p><fieldset className="mt-7 space-y-3" aria-label={`Answer choices for question ${activeIndex + 1}`}><legend className="sr-only">Choose one answer</legend>{(['A', 'B', 'C', 'D'] as const).map((key) => <label className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border p-4 transition ${current.selectedOption === key ? 'border-brand-aegean bg-brand-aegean/10 dark:border-brand-gold dark:bg-brand-gold/10' : 'border-slate-200 hover:border-brand-aegean/50 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-slate-800'} ${save.isPending ? 'opacity-70' : ''}`} key={key}><input checked={current.selectedOption === key} className="h-5 w-5" disabled={save.isPending} name={`assessment-${current.sessionQuestionId}`} onChange={() => void select(key)} type="radio" value={key} /><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-bold text-brand-navy dark:bg-white/10 dark:text-white">{key}</span><span className="text-base font-medium text-brand-navy dark:text-brand-parchment">{current.options[key]}</span></label>)}</fieldset>{current.selectedOption ? <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Answer saved</p> : <p className="mt-4 text-sm text-slate-500 dark:text-brand-marble">Choose one answer to save it.</p>}{saveError ? <p className="mt-4 text-sm text-red-700 dark:text-red-200" role="alert">{saveError}</p> : null}<div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-white/10"><button className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 font-semibold disabled:opacity-50" disabled={activeIndex === 0} onClick={() => setActiveIndex((index) => index - 1)} type="button"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Previous</button>{activeIndex < questions.length - 1 ? <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-navy px-4 font-semibold text-white" onClick={() => setActiveIndex((index) => index + 1)} type="button">Next <ArrowRight className="h-4 w-4" aria-hidden="true" /></button> : <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 font-semibold text-white disabled:opacity-50" disabled={submit.isPending} onClick={() => setConfirmSubmit(true)} type="button"><Send className="h-4 w-4" aria-hidden="true" /> Submit assessment</button>}</div></section><aside className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-900"><h2 className="font-semibold text-brand-navy dark:text-brand-parchment">Review answers</h2><p className="mt-1 text-sm text-slate-600 dark:text-brand-marble">{answered} of {questions.length} saved</p><div className="mt-4 grid grid-cols-4 gap-2">{questions.map((question, index) => <button aria-label={`Question ${index + 1}${question.selectedOption ? ', answered' : ', unanswered'}`} className={`min-h-11 rounded-xl border text-sm font-bold ${index === activeIndex ? 'border-brand-aegean bg-brand-aegean text-white' : question.selectedOption ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200' : 'border-slate-200 text-slate-600 dark:border-white/10 dark:text-brand-marble'}`} key={question.sessionQuestionId} onClick={() => setActiveIndex(index)} type="button">{index + 1}</button>)}</div><p className="mt-5 text-sm leading-6 text-slate-600 dark:text-brand-marble">Use your exercise book for calculations. There are no hints or instant results in an assessment.</p></aside></div>{confirmSubmit ? <section aria-labelledby="submit-assessment-title" aria-modal="true" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-3xl border border-brand-gold/40 bg-white p-5 shadow-2xl dark:bg-slate-900" role="alertdialog"><h2 id="submit-assessment-title" className="text-lg font-semibold text-brand-navy dark:text-brand-parchment">Submit assessment?</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-brand-marble">You have saved {answered} of {questions.length} answers. Unanswered questions receive zero marks. You cannot change answers after submitting.</p><div className="mt-5 flex justify-end gap-3"><button className="min-h-11 rounded-xl px-4 font-semibold text-slate-700 dark:text-brand-marble" onClick={() => setConfirmSubmit(false)} type="button">Keep reviewing</button><button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 font-semibold text-white disabled:opacity-50" disabled={submit.isPending} onClick={() => void finalise()} type="button">{submit.isPending ? 'Submitting…' : 'Submit now'} <Send className="h-4 w-4" aria-hidden="true" /></button></div></section> : null}</main></PageShell>;
}

function AssessmentResult({ session }: { session: NonNullable<ReturnType<typeof useLearningAssessmentSession>['data']> }) {
  const result = session.result;
  const resultTerm = session.assessment.topicCode && !isGrade9Term1TopicCode(session.assessment.topicCode) ? 2 : 1;
  const journeyQuery = useGrade9Term1LearningJourney(resultTerm);
  const catalogueQuery = useGrade9LearningCatalogue();
  if (!result) return <PageShell title="Assessment submitted" subtitle={session.assessment.name} section="student"><EmptyState title="Your result is being prepared" description="Refresh shortly to see the recorded assessment outcome." /></PageShell>;
  const skills = result.skillBreakdown;
  const strongest = skills.length ? [...skills].sort((a, b) => b.percentage - a.percentage)[0] : null;
  const weakest = skills.length ? [...skills].sort((a, b) => a.percentage - b.percentage)[0] : null;
  const focusSkill = result.recommendation?.focusSkillCode;
  const lesson = catalogueQuery.data?.flatMap((topic) => topic.skills.map((skill) => ({ topic, skill }))).find(({ skill }) => skill.skillCode === focusSkill);
  const nextTopic = journeyQuery.data?.topics.find((topic) => topic.status !== 'mastered' && topic.topicCode !== session.assessment.topicCode) ?? null;
  const fallbackTopicRoute = session.assessment.topicCode ? `/dashboard/student/learning/topic/${encodeURIComponent(session.assessment.topicCode)}` : '/dashboard/student/learning';
  const nextRoute = lesson ? `/dashboard/student/learning/topic/${encodeURIComponent(lesson.topic.topicCode)}/lesson/${encodeURIComponent(lesson.skill.skillCode)}` : result.recommendation?.nextStep === 'advance_to_dependent_topic' && nextTopic ? `/dashboard/student/learning/topic/${encodeURIComponent(nextTopic.topicCode)}` : journeyQuery.data?.primary.route || fallbackTopicRoute;
  const buildNext = lesson?.skill.skillName ?? weakest?.skillName ?? null;
  const topicMastered = result.topicMastery?.status === 'mastered';
  const outcome = topicMastered ? `You've mastered ${session.assessment.topicName ?? 'this topic'}.` : result.recommendation?.nextStep === 'offer_mastery_challenge' || result.recommendation?.nextStep === 'mastery_challenge_available' ? 'You are ready for your mastery challenge.' : buildNext ? `Let's work on ${buildNext}.` : 'Your result is saved. Keep following your learning pathway.';
  const nextLabel = topicMastered ? 'Continue to next topic' : lesson ? 'Open recommended lesson' : result.recommendation?.nextStep === 'offer_mastery_challenge' || result.recommendation?.nextStep === 'mastery_challenge_available' ? 'Open mastery challenge' : 'Continue learning';
  return <PageShell title={session.status === 'timed_out' ? 'Time is up' : 'Assessment submitted'} subtitle={session.assessment.name} section="student"><main className="mx-auto max-w-3xl space-y-5"><LearnerResultSummary label="Assessment result" score={`${result.percentage}%`} title={outcome} message={`${result.rawScore} of ${result.totalMarks} marks.`} strongest={strongest?.skillName} buildNext={topicMastered ? null : buildNext} /><section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-900"><h2 className="font-semibold text-brand-navy dark:text-brand-parchment">What to do next</h2><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-brand-marble">{topicMastered ? 'Move forward when you are ready.' : buildNext ? `A focused lesson and practice path can help with ${buildNext}.` : 'Return to your pathway for the next available step.'}</p><Link className="academy-btn-primary mt-4 inline-flex min-h-12 items-center gap-2 rounded-full px-5" to={nextRoute}>{nextLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></section><details className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-900"><summary className="cursor-pointer font-semibold text-brand-navy dark:text-brand-parchment">View assessment details</summary><div className="mt-4 space-y-5"><div className="grid gap-3 sm:grid-cols-2">{skills.map((skill) => <article className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/50" key={skill.skillCode}><p className="font-semibold text-brand-navy dark:text-brand-parchment">{skill.skillName}</p><p className="mt-1 text-sm text-slate-600 dark:text-brand-marble">{skill.correct} of {skill.total} correct · {skill.percentage}%</p></article>)}</div>{result.questionFeedback.length ? <section><h3 className="font-semibold text-brand-navy dark:text-brand-parchment">Released solutions</h3><div className="mt-3 space-y-3">{result.questionFeedback.map((feedback, index) => <article className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-950/50" key={feedback.sessionQuestionId}><p className="font-semibold text-brand-navy dark:text-brand-parchment">Question {index + 1} · {feedback.isCorrect ? 'Correct' : `Correct answer: ${feedback.correctOption}`}</p>{feedback.distractorExplanation ? <p className="mt-2 text-slate-600 dark:text-brand-marble">{feedback.distractorExplanation}</p> : null}<p className="mt-2 whitespace-pre-wrap text-slate-700 dark:text-brand-marble">{feedback.workedSolution}</p></article>)}</div></section> : null}</div></details></main></PageShell>;
}
