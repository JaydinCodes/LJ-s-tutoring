import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Lightbulb } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, PageShell } from '../../components/dashboard/DashboardDesignSystem';
import { useStudentScope } from '../students/studentQueries';
import { grade9YearPlan } from './grade9LearningSubtopics';
import { PracticeConceptArt, PracticeQuestionFigure } from './IndependentPracticeVisuals';
import { MathText } from './LearnerMath';
import { QuestionResponseInput } from './QuestionResponseInput';
import { independentPracticeLink, practiceLessonReturn } from './independentPracticeLinks';
import { getMisconceptionExplanation } from './misconceptionExplanations';
import { WorksheetQuestionLibrary } from './WorksheetQuestionLibrary';
import {
  advanceIndependentPractice, checkIndependentPracticeAnswer, loadIndependentPractice, loadIndependentPracticeCatalogue, openIndependentPracticeHint,
  startIndependentPractice, type PracticeCognition, type PracticeSession,
} from './independentPracticeRepository';
import { studentLearningQueryKeys } from './studentLearningQueries';
import './student-learning.css';

const cognitiveLabels: Record<PracticeCognition, string> = {
  knowledge: 'L1 · Knowledge', routine: 'L2 · Routine procedures',
  complex: 'L3 · Complex procedures', problem_solving: 'L4 · Problem-solving',
};
const levels = ['Gentle start', 'Core practice', 'Moderate', 'Demanding', 'Challenge'];
const learningPath = '/dashboard/student/learning';
const selectStyle = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-white/20 dark:bg-slate-900';

function PracticeSetup({ topicCode, skillCode, subtopicId, requestedTerm, fromLesson, application, onStart }: {
  topicCode: string; skillCode: string; subtopicId: string; requestedTerm: number; fromLesson: boolean;
  application: boolean; onStart: (id: string) => void;
}) {
  const studentScope = useStudentScope();
  const catalogue = useQuery({ queryKey: ['independent-practice-catalogue', studentScope], queryFn: loadIndependentPracticeCatalogue });
  const [chosenTerm, setChosenTerm] = useState<number>();
  const [chosenTopic, setChosenTopic] = useState(topicCode);
  const [chosenSkill, setChosenSkill] = useState(skillCode);
  const [cognitive, setCognitive] = useState<PracticeCognition | ''>(application ? 'problem_solving' : '');
  const [difficulty, setDifficulty] = useState(1);
  const [count, setCount] = useState(4);
  const requestId = useRef<string | null>(null);
  const allTopics = catalogue.data ?? [];
  const terms = [...new Set(allTopics.map((topic) => topic.term))].sort((a, b) => a - b);
  const matchingTerm = allTopics.find((topic) => topic.topicCode === topicCode)?.term;
  const requestedAvailableTerm = terms.includes(requestedTerm) ? requestedTerm : terms[0];
  const term = chosenTerm ?? matchingTerm ?? requestedAvailableTerm;
  const topics = allTopics.filter((topic) => term === topic.term);
  const topic = topics.find((entry) => entry.topicCode === chosenTopic) ?? topics[0];
  const lessonSubtopic = fromLesson
    ? grade9YearPlan.filter((entry) => entry.topicCode === topicCode)
      .flatMap((entry) => entry.subtopics).find((entry) => entry.id === subtopicId)
    : undefined;
  const subtopic = topic?.topicCode === topicCode ? lessonSubtopic : undefined;
  const skills = topic?.skills.filter((entry) => !subtopic
    || entry.skillCode === skillCode || subtopic.skillCodes.includes(entry.skillCode)) ?? [];
  const skill = skills.find((entry) => entry.skillCode === chosenSkill) ?? (subtopic ? skills[0] : undefined);
  const availableLevels = skill?.levels ?? skills.flatMap((entry) => entry.levels);
  const unavailableLevel = Boolean(cognitive && !availableLevels.includes(cognitive));
  const start = useMutation({ mutationFn: startIndependentPractice, onSuccess: onStart });
  const changeSettings = () => { requestId.current = null; start.reset(); };

  if (catalogue.isPending) return <p role="status">Loading practice topics…</p>;
  if (catalogue.isError) return <ErrorState title="Practice topics could not be loaded"
    description="Check your connection and try again." onRetry={() => { void catalogue.refetch(); }} />;
  if (fromLesson && !allTopics.some((entry) => entry.topicCode === topicCode
    && entry.skills.some((item) => item.skillCode === skillCode || lessonSubtopic?.skillCodes.includes(item.skillCode)))) {
    return <EmptyState title="No reviewed questions for this skill yet"
      description="You can return to the lesson or choose another skill to practise."
      actionLabel="Choose another skill" actionHref={independentPracticeLink(topicCode)} />;
  }
  if (!topic) return <EmptyState title="Practice topics are unavailable"
    description="Reviewed topics will appear here when they are ready." />;

  return <section className="learning-question">
    <h2>Choose your practice</h2>
    {subtopic ? <p>Lesson focus <strong>{subtopic.title}</strong></p>
      : <p className="learning-muted">Work on any term at your own pace. Your next question adjusts to your answers.</p>}
    <form className="learning-answer-form" aria-busy={start.isPending} onSubmit={(event) => {
      event.preventDefault();
      if (start.isPending || unavailableLevel) return;
      requestId.current ??= crypto.randomUUID();
      start.mutate({
        topic: topic.topicCode, skill: skill?.skillCode ?? null, cognitive: cognitive || null,
        difficulty, count, requestId: requestId.current,
      });
    }}>
      <fieldset disabled={start.isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="sr-only">Practice settings</legend>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Term
          <select className={selectStyle} value={term} onChange={(event) => {
            setChosenTerm(Number(event.target.value)); setChosenTopic(''); setChosenSkill(''); setCognitive(''); changeSettings();
          }}>
            {terms.map((number) => <option key={number} value={number}>Term {number}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Topic
          <select className={selectStyle} value={topic.topicCode}
            onChange={(event) => { setChosenTopic(event.target.value); setChosenSkill(''); setCognitive(''); changeSettings(); }}>
            {topics.map((entry) => <option key={entry.topicCode} value={entry.topicCode}>{entry.topicName}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Skill
          <select className={selectStyle} value={skill?.skillCode ?? ''}
            onChange={(event) => { setChosenSkill(event.target.value); setCognitive(''); changeSettings(); }}>
            {!subtopic && <option value="">Mix skills in this topic</option>}
            {skills.map((entry) => <option key={entry.skillCode} value={entry.skillCode}>{entry.skillName}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Thinking level
          <select className={selectStyle} value={cognitive}
            onChange={(event) => { setCognitive(event.target.value as PracticeCognition | ''); changeSettings(); }}>
            <option value="">Any level</option>
            {unavailableLevel && cognitive && <option value={cognitive}>{cognitiveLabels[cognitive]} (unavailable)</option>}
            {Object.entries(cognitiveLabels).filter(([value]) => availableLevels.includes(value as PracticeCognition))
              .map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Starting difficulty
          <select className={selectStyle} value={difficulty}
            onChange={(event) => { setDifficulty(Number(event.target.value)); changeSettings(); }}>
            {levels.map((label, index) => <option key={label} value={index + 1}>{index + 1} · {label}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Questions
          <select className={selectStyle} value={count}
            onChange={(event) => { setCount(Number(event.target.value)); changeSettings(); }}>
            {[2, 4, 6, 10].map((value) => <option value={value} key={value}>Up to {value}</option>)}
          </select>
        </label>
      </fieldset>
      {start.isError && <p className="learning-error" role="alert">Practice could not start. Check your connection or choose a different topic.</p>}
      {unavailableLevel && <p className="learning-muted" role="status">
        There are no approved questions at this thinking level for the selected skill. Choose another level or return to your lesson.
      </p>}
      <div><button disabled={start.isPending || unavailableLevel} className="learning-primary" type="submit">
        {start.isPending ? 'Starting practice…' : 'Start practice'} <ArrowRight size={16} aria-hidden="true" />
      </button></div>
    </form>
    <PracticeConceptArt topicCode={topic.topicCode} />
  </section>;
}

type PracticeFeedbackCue = Awaited<ReturnType<typeof checkIndependentPracticeAnswer>>;

function CurrentPracticeQuestion({ state, cue, busy, onAnswer, onAdvance, onHint }: {
  state: PracticeSession;
  cue?: PracticeFeedbackCue;
  busy: boolean;
  onAnswer: (answer: string, seconds: number) => void;
  onAdvance: () => void;
  onHint: () => void;
}) {
  const [answer, setAnswer] = useState('');
  const [startedAt] = useState(Date.now);
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = state.feedback;
  const matchedCue = feedback?.status === 'incorrect' && cue?.attemptId === feedback.attemptId ? cue : undefined;
  const misconceptionCode = feedback?.misconceptionCode ?? matchedCue?.misconceptionCode;
  const misconception = misconceptionCode ? getMisconceptionExplanation(misconceptionCode) : null;
  useEffect(() => { heading.current?.focus(); }, [feedback?.status]);
  const question = state.question;
  if (!question) {
    return <section className="learning-question">
      <h2 ref={heading} tabIndex={-1}>This question is unavailable</h2>
      <button type="button" disabled={busy} className="learning-primary" onClick={onAdvance}>Continue</button>
    </section>;
  }
  const check = (value: string) => onAnswer(value, Math.max(0, Math.round((Date.now() - startedAt) / 1000)));

  return <section className="learning-question" aria-labelledby="practice-heading">
    <div className="learning-question-progress">
      <span>{question.skillName}</span><span>Question {state.position} of up to {state.limit}</span>
      <progress aria-label="Questions answered" value={state.counts.answered} max={state.limit} />
    </div>
    {question.reason === 'prerequisite' && <p className="learning-muted">This skill supports the topic you chose.</p>}
    {question.reason === 'weakness' && <p className="learning-muted">Here’s another way to practise a skill that needs more work.</p>}
    <h2 id="practice-heading" className="whitespace-pre-wrap" ref={!feedback ? heading : undefined} tabIndex={-1}>
      <MathText value={question.prompt} />
    </h2>
    <p className="learning-muted text-sm">{cognitiveLabels[question.cognitive]} · Difficulty {question.difficulty}</p>
    <PracticeQuestionFigure figure={question.figure} />
    <div className="contents" aria-live="polite">
      {question.hints.map((hint) => <aside key={hint.id} className="learning-hint"><h3>Hint {hint.level}</h3><p className="whitespace-pre-wrap"><MathText value={hint.prompt} /></p></aside>)}
    </div>
    {feedback ? <div className="learning-feedback" data-result={feedback.status}>
      <h3 ref={heading} tabIndex={-1}>{{
        correct: 'Answer correct', incorrect: 'Not quite yet', needs_review: 'Saved for tutor review', checking: 'Answer saved',
      }[feedback.status]}</h3>
      <p>Your answer <strong><MathText value={question.options?.find((option) => option.value === feedback.answer)?.label ?? feedback.answer} /></strong></p>
      <p className="learning-muted">{(feedback.assisted ?? question.hints.length > 0) ? 'Attempt with hints' : 'Independent attempt'}</p>
      {feedback.status === 'incorrect' && <div className="learning-feedback-reason">
        <h4>What to check</h4>
        <p className="whitespace-pre-wrap"><MathText value={feedback.distractorExplanation || matchedCue?.distractor || misconception?.guidance
          || 'Revisit the rule you chose. Check that it applies to this question, then review each step of your working.'} /></p>
      </div>}
      {feedback.solution && <details className="learning-feedback-reason">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">Show worked explanation</summary>
        <p className="whitespace-pre-wrap"><MathText value={feedback.solution} /></p>
      </details>}
      {feedback.status === 'needs_review' && <p>This answer is awaiting review. You can keep practising.</p>}
      {feedback.status === 'checking'
        ? <button disabled={busy} className="learning-primary" type="button" onClick={() => check(feedback.answer)}>Retry answer check</button>
        : <button disabled={busy} className="learning-primary" type="button" onClick={onAdvance}>
          {feedback.status === 'incorrect' && (state.position ?? state.limit) < state.limit ? 'Try a follow-up' : 'Continue'}
          <ArrowRight size={16} aria-hidden="true" />
        </button>}
      <PracticeConceptArt topicCode={question.topicCode} />
    </div> : <form className="learning-answer-form" aria-busy={busy}
      onSubmit={(event) => { event.preventDefault(); if (answer.trim() && !busy) check(answer); }}>
      <fieldset className="learning-answer-fieldset" disabled={busy}>
        <legend>Your answer</legend>
        {question.answerInstruction && <p className="learning-muted"><MathText value={question.answerInstruction} /></p>}
        {question.hintSupport === 'independent' && <p className="learning-muted">Try this one on your own. You can review the working after you answer.</p>}
        <QuestionResponseInput questionType={question.type} options={question.options ?? undefined}
          value={answer} onChange={setAnswer} disabled={busy} />
      </fieldset>
      <div className="learning-feedback-actions">
        <button disabled={busy || !answer.trim() || answer.length > 1000} type="submit" className="learning-primary">
          {busy ? 'Saving…' : 'Check answer'} <ArrowRight size={16} aria-hidden="true" />
        </button>
        {question.hasNextHint && <button disabled={busy} className="learning-text-link" type="button" onClick={onHint}>
          <Lightbulb size={16} aria-hidden="true" />{question.hints.length ? 'Show another hint' : 'Show a hint'}
        </button>}
      </div>
    </form>}
  </section>;
}

function PracticeRunner({ session, lessonReturn }: { session: string; lessonReturn?: string }) {
  const scope = useStudentScope();
  const client = useQueryClient();
  const pendingAnswer = useRef<{ position: number; version: string; answer: string; seconds: number; requestId: string } | null>(null);
  const key = [...studentLearningQueryKeys.all, scope, 'independent-practice', session];
  const state = useQuery({ queryKey: key, queryFn: () => loadIndependentPractice(session), retry: false, staleTime: 0 });
  const action = useMutation({
    mutationFn: async (request: { action: 'advance' } | { action: 'hint' } | { action: 'answer'; answer: string; seconds: number }) => {
      const current = state.data;
      if (!current?.position) throw new Error('This question is unavailable.');
      if (request.action === 'advance') {
        const next = await advanceIndependentPractice(session, current.position);
        pendingAnswer.current = null;
        return { session: next };
      }
      if (!current.question) throw new Error('This question is unavailable.');
      if (request.action === 'hint') {
        return { session: await openIndependentPracticeHint(session, current.position, current.question.hints.length) };
      }
      const answer = request.answer.trim();
      const version = current.question.id;
      let submission = pendingAnswer.current;
      if (!submission || submission.position !== current.position || submission.version !== version || submission.answer !== answer) {
        submission = { position: current.position, version, answer, seconds: request.seconds, requestId: crypto.randomUUID() };
        pendingAnswer.current = submission;
      }
      let cue: PracticeFeedbackCue;
      try {
        cue = await checkIndependentPracticeAnswer({ session, ...submission });
      } catch (error) {
        // The response may have been saved before the evaluator was interrupted.
        const refreshed = await loadIndependentPractice(session);
        if (!refreshed.feedback) throw error;
        return { session: refreshed };
      }
      return { session: await loadIndependentPractice(session), cue };
    },
    onSuccess: (result) => {
      client.setQueryData(key, result.session);
      void client.invalidateQueries({ queryKey: studentLearningQueryKeys.mastery(scope) });
      void client.invalidateQueries({ queryKey: studentLearningQueryKeys.nextStep(scope) });
    },
  });

  if (state.isPending) return <p role="status">Opening your practice session…</p>;
  if (state.isError) return <ErrorState title="Practice session could not be opened"
    description="Check your connection or start a new practice session."
    onRetry={() => { void state.refetch(); }} />;
  const current = state.data;
  const topic = learningPath + '/topic/' + encodeURIComponent(current.topicCode);
  return <>
    <Link className="learning-text-link" to={lessonReturn ?? topic}>
      <ArrowLeft size={16} aria-hidden="true" />{lessonReturn ? 'Back to lesson' : current.topicName}
    </Link>
    {current.complete ? current.counts.answered ? <section className="learning-question">
      <h2>Practice complete</h2>
      <p>{current.counts.answered} answered · {current.counts.correct} correct · {current.counts.incorrect} to revisit</p>
      <p className="learning-muted">{current.counts.hinted} with hints · {current.counts.needsReview} awaiting tutor review</p>
      <p className="learning-muted">Your practice is saved. Formal assessments record topic mastery.</p>
      <Link className="learning-primary" to={independentPracticeLink(current.topicCode)}>Start another session</Link>
    </section> : <EmptyState title="No reviewed questions for these settings"
      description="Try another skill, topic or thinking level."
      actionLabel="Change practice settings" actionHref={independentPracticeLink(current.topicCode)} /> :
      <CurrentPracticeQuestion key={current.position} state={current} cue={action.data?.cue} busy={action.isPending}
        onAnswer={(answer, seconds) => action.mutate({ action: 'answer', answer, seconds })}
        onHint={() => action.mutate({ action: 'hint' })}
        onAdvance={() => action.mutate({ action: 'advance' })} />}
    {action.isError && <p className="learning-error" role="alert">That step could not be saved. Check your connection and try again.</p>}
  </>;
}

export function StudentIndependentPracticeRoute() {
  const [params, setParams] = useSearchParams();
  const session = params.get('session');
  const topic = params.get('topic') ?? '';
  const skill = params.get('skill') ?? '';
  const term = Number(params.get('term'));
  const subtopic = params.get('subtopic') ?? '';
  const step = params.get('step');
  const application = step === 'apply' || step === 'application';
  const worksheets = params.get('view') === 'worksheets';
  const lessonReturn = practiceLessonReturn(params);
  const practiceOptions = new URLSearchParams(params);
  practiceOptions.delete('view');
  const worksheetOptions = new URLSearchParams(practiceOptions);
  worksheetOptions.set('view', 'worksheets');
  return <PageShell title="Independent practice" subtitle="Grade 9 Mathematics" section="student">
    <div className="learning-overview learning-lesson learning-practice">
      {session ? <PracticeRunner key={session} session={session} lessonReturn={lessonReturn} /> : <>
        <Link className="learning-text-link" to={lessonReturn ?? learningPath}>
          <ArrowLeft size={16} aria-hidden="true" />{lessonReturn ? 'Back to lesson' : 'Learning Studio'}
        </Link>
        <nav aria-label="Practice choices" className="learning-term-tabs">
          <Link className={'learning-term-tab' + (!worksheets ? ' is-active' : '')} aria-current={!worksheets ? 'page' : undefined}
            to={'?' + practiceOptions}>Check my answers</Link>
          <Link className={'learning-term-tab' + (worksheets ? ' is-active' : '')} aria-current={worksheets ? 'page' : undefined}
            to={'?' + worksheetOptions}>Worksheet questions</Link>
        </nav>
        {worksheets ? <WorksheetQuestionLibrary key={topic} initialTopic={topic} />
          : <PracticeSetup key={`${topic}:${skill}:${term}:${subtopic}:${step}`} topicCode={topic} skillCode={skill}
            subtopicId={subtopic} requestedTerm={term} fromLesson={Boolean(lessonReturn)} application={application}
            onStart={(id) => {
              const next = new URLSearchParams({ session: id });
              if (lessonReturn) {
                next.set('topic', topic);
                next.set('skill', skill);
                next.set('section', params.get('section') ?? '');
                if (subtopic) next.set('subtopic', subtopic);
                if (step) next.set('step', step);
              }
              setParams(next, { replace: true });
            }} />}
      </>}
    </div>
  </PageShell>;
}
