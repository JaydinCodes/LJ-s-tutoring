import { ArrowLeft, ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AssessmentCheckpoint, firstAssessmentRoute } from './LearningMap';
import { independentPracticeLink } from './independentPracticeLinks';
import { MathEquation, MathText } from './LearnerMath';
import { ConceptTeachingNotes, LessonDiscover, LessonTransfer, UnscoredCheck } from './LessonInstructionBlocks';
import type { ConceptTeaching, LessonInstruction, TransferActivity } from './lessonInstruction';
import { PATHWAY_VISUAL_SLOTS } from './pathwayVisualSlots';
import type { LearningJourney, LearningJourneyTopic, TopicLearningMap } from './studentLearningRepository';
import formulaStyles from './integers-pathway.css?inline';

const ApplyLevelScaffold = lazy(() =>
  import('./CognitiveLevelGuide').then((module) => ({ default: module.ApplyLevelScaffold })),
);

export type FormulaCard = {
  title: string;
  primaryFormula: string;
  chips: readonly { label: string; tex: string }[];
  alignedDerivation: string;
  trap: string;
};

export type FormulaExampleStep = {
  title: string;
  note: string;
  math: string;
};

export type FormulaWorkedExample = {
  completionPrompt?: string;
  levelTag: 'Level 1' | 'Level 2' | 'Level 3';
  prompt: string;
  steps: readonly [FormulaExampleStep, FormulaExampleStep, FormulaExampleStep];
  answer: string;
};

export type FormulaPracticeItem = {
  prompt: string;
  hint?: string;
  solution: string;
};

export type FormulaPathwaySection<TVisual extends string = string> = {
  id: string;
  subtopicId: string;
  group: string;
  skillCode: string;
  aliasSkillCodes?: readonly string[];
  title: string;
  goal: string;
  hook: string;
  visualPrompt: string;
  visual: TVisual;
  formulaCard: FormulaCard;
  examples: readonly [FormulaWorkedExample, FormulaWorkedExample, FormulaWorkedExample];
  guided: FormulaPracticeItem & { hint: string };
  independent: readonly [FormulaPracticeItem, FormulaPracticeItem, FormulaPracticeItem];
  application: FormulaPracticeItem;
  instruction?: LessonInstruction;
  teaching?: ConceptTeaching;
  extensionExamples?: readonly FormulaWorkedExample[];
  practicalActivity?: TransferActivity;
};

const stages = [
  { value: 'discover', label: 'Discover' },
  { value: 'guided', label: 'Guided' },
  { value: 'practise', label: 'Practise' },
  { value: 'apply', label: 'Apply' },
] as const;

export type FormulaStage = (typeof stages)[number]['value'];

export function formulaPathwayRoute(
  topicRoute: string,
  section: Pick<FormulaPathwaySection, 'id' | 'skillCode'>,
  step: FormulaStage = 'discover',
  context?: URLSearchParams,
) {
  const params = new URLSearchParams({ lesson: section.skillCode, section: section.id, step });
  for (const key of ['subtopic', 'retentionCheck', 'question']) {
    const value = context?.get(key);
    if (value) params.set(key, value);
  }
  return `${topicRoute}?${params}`;
}

export function sectionMatchesSkill(
  section: Pick<FormulaPathwaySection, 'skillCode' | 'aliasSkillCodes'>,
  skillCode: string,
): boolean {
  return section.skillCode === skillCode || Boolean(section.aliasSkillCodes?.includes(skillCode));
}

export function resolveAvailableSectionSkill(
  section: Pick<FormulaPathwaySection, 'skillCode' | 'aliasSkillCodes'>,
  availableSkillCodes: readonly string[],
): string | null {
  if (availableSkillCodes.includes(section.skillCode)) return section.skillCode;
  return section.aliasSkillCodes?.find((code) => availableSkillCodes.includes(code)) ?? null;
}

export function selectFormulaSection<TSection extends Pick<FormulaPathwaySection, 'id' | 'skillCode' | 'aliasSkillCodes'>>(
  sections: readonly TSection[],
  skillCode: string,
  sectionId: string | null,
): TSection | undefined {
  if (sectionId) {
    const exact = sections.find((section) => section.id === sectionId && sectionMatchesSkill(section, skillCode));
    if (exact) return exact;
  }
  return sections.find((section) => sectionMatchesSkill(section, skillCode));
}

export function FormulaCardView({ card }: { card: FormulaCard }) {
  return (
    <section className="int-formula-card" aria-label={`Formula card: ${card.title}`}>
      <header className="int-formula-head">
        <span className="int-pill">Key formula</span>
        <h3>{card.title}</h3>
      </header>
      <div className="int-formula-primary">
        <MathEquation value={card.primaryFormula} display />
      </div>
      <div className="int-formula-chips">
        {card.chips.map((chip) => (
          <div className="int-formula-chip" key={chip.label}>
            <span className="int-chip-label">{chip.label}</span>
            <MathEquation value={chip.tex} />
          </div>
        ))}
      </div>
      <div className="int-formula-aligned">
        <span className="int-chip-label">Aligned steps</span>
        <MathEquation value={card.alignedDerivation} display />
      </div>
      <p className="int-formula-trap">
        <strong>Watch the trap:</strong> <MathText value={card.trap} />
      </p>
    </section>
  );
}

function OptionalVisualSlot({ sectionId }: { sectionId: string }) {
  const slot = PATHWAY_VISUAL_SLOTS[sectionId];
  if (!slot) return null;
  if (slot.kind === 'component') return <div className="int-visual-slot">{slot.render()}</div>;
  return (
    <figure className="int-visual-slot">
      <img src={slot.src} alt={slot.alt} loading="lazy" />
      {slot.caption ? <figcaption>{slot.caption}</figcaption> : null}
    </figure>
  );
}

function FormulaExampleCard({ example, index }: { example: FormulaWorkedExample; index: number }) {
  const completionPrompt = example.completionPrompt ?? (index === 2
    ? 'The first step is started for you. Finish the working in your book and explain why your next step follows.'
    : undefined);
  const startingSteps = completionPrompt ? 1 : 0;
  const [visible, setVisible] = useState(startingSteps);
  const done = visible >= example.steps.length;

  return (
    <article className="int-example">
      <p className="learning-eyebrow">Example {index + 1} · {example.levelTag}</p>
      <h3><MathText value={example.prompt} /></h3>
      {visible === 0 ? <p className="learning-muted">Predict the first step before revealing.</p> : null}
      <ol className="int-steps-list">
        {example.steps.slice(0, visible).map((step, i) => (
          <li key={step.title}>
            <span className="int-step-num" aria-hidden="true">{i + 1}</span>
            <div>
              <h4>{step.title}</h4>
              <p><MathText value={step.note} /></p>
              <div className="int-math-box"><MathEquation value={step.math} display /></div>
            </div>
          </li>
        ))}
      </ol>
      {visible === startingSteps && completionPrompt && (
        <p className="learning-muted"><MathText value={completionPrompt} /></p>
      )}
      {done ? (
        <div className="int-answer" role="status">
          <strong>Answer: </strong><MathText value={example.answer} />
        </div>
      ) : (
        <button className="learning-secondary" type="button" onClick={() => setVisible((v) => v + 1)}>
          {visible === 0 ? 'Show first step' : visible === startingSteps && completionPrompt ? 'Compare the next step' : 'Show next step'}
        </button>
      )}
      {index === 0 && !done && <button className="learning-text-link" type="button"
        onClick={() => setVisible(example.steps.length)}>Show all steps</button>}
      {visible > startingSteps ? (
        <button className="learning-text-link" type="button" onClick={() => setVisible(startingSteps)}>Reset steps</button>
      ) : null}
    </article>
  );
}

export function FormulaPathwayMap<TVisual extends string>({
  heading,
  headingId,
  subtitle,
  topicCode,
  sections,
  topicRoute,
  availableSkillCodes,
  map,
  journey,
  topic,
}: {
  heading: string;
  headingId: string;
  subtitle: string;
  topicCode: string;
  sections: readonly FormulaPathwaySection<TVisual>[];
  topicRoute: string;
  availableSkillCodes: readonly string[];
  map?: TopicLearningMap;
  journey?: LearningJourney;
  topic?: LearningJourneyTopic | null;
}) {
  const groups = [...new Set(sections.map((section) => section.group))];
  const prerequisite = journey?.prerequisiteRecommendation;
  const returnTopic = prerequisite?.originTopicCode || topic?.topicCode || map?.topicCode || topicCode;
  const baselineRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'topic_baseline') : undefined;
  const endlineRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'endline') : undefined;
  const challengeRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'mastery_challenge') : undefined;
  const challengeAvailable = topic?.status === 'mastery_challenge_available';
  const skillStatusByCode = new Map((map?.skills ?? []).map((skill) => [skill.skillCode, skill]));

  return (
    <section className="int-map" aria-labelledby={headingId}>
      <style>{formulaStyles}</style>
      <div className="learning-section-heading">
        <div>
          <h2 id={headingId}>{heading}</h2>
          <p className="learning-muted">{subtitle}</p>
        </div>
        {map ? <span className="learning-muted">{map.skills.length} {map.skills.length === 1 ? 'skill' : 'skills'}</span> : null}
      </div>
      {map ? (
        <>
          <p className="learning-path-start">Start</p>
          <AssessmentCheckpoint node={{ label: 'Baseline assessment', status: map.baseline.status, route: baselineRoute, explanation: map.baseline.status === 'available' ? 'Find your starting point.' : map.baseline.status === 'completed' ? 'Your starting evidence is saved.' : map.baseline.status === 'in_progress' ? 'Resume your saved assessment.' : 'Not available yet.' }} />
          {prerequisite ? <Link to={`/dashboard/student/learning/bridge/${encodeURIComponent(prerequisite.skillCode)}?returnTopic=${encodeURIComponent(returnTopic)}`} className="learning-topic-foundation"><span className="learning-text-link">Helpful Grade 8 detour <ArrowRight size={16} aria-hidden="true" /></span><span className="learning-muted">Review this foundation, then return to {map.topicName}.</span></Link> : null}
        </>
      ) : null}
      {groups.map((group) => {
        const groupSections = sections.filter((section) => section.group === group);
        const groupSkill = groupSections[0] ? skillStatusByCode.get(groupSections[0].skillCode) : undefined;
        const statusPrefix = groupSkill?.practiceStatus === 'completed'
          ? 'Completed · '
          : groupSkill?.practiceStatus === 'in_progress'
            ? 'In progress · '
            : groupSkill?.practiceAttempted
              ? 'Attempted · '
              : '';
        return (
          <details key={group} open>
            <summary>
              <BookOpen size={18} aria-hidden="true" />
              {group}
              <span className="learning-muted">{statusPrefix}{groupSections.length}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <ol>
              {groupSections.map((section) => {
                const resolvedSkill = resolveAvailableSectionSkill(section, availableSkillCodes);
                return (
                  <li key={section.id}>
                    {resolvedSkill ? (
                      <Link to={formulaPathwayRoute(topicRoute, { id: section.id, skillCode: resolvedSkill })}>
                        <span className="int-index" aria-hidden="true">{sections.indexOf(section) + 1}</span>
                        <span>{section.title}</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </Link>
                    ) : (
                      <span>{section.title} — awaiting publication</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </details>
        );
      })}
      {map ? (
        <>
          <AssessmentCheckpoint node={{ label: challengeAvailable ? 'Mastery challenge' : 'Mastery milestone', status: challengeAvailable ? 'available' : topic?.status === 'mastered' ? 'completed' : 'unavailable', route: challengeRoute, explanation: challengeAvailable ? 'Your independent challenge is ready.' : topic?.status === 'mastered' ? 'Formal evidence has recorded mastery.' : 'Available when your assessment evidence makes it eligible.' }} />
          <AssessmentCheckpoint node={{ label: 'Endline assessment', status: map.endline.status, route: endlineRoute, explanation: map.endline.status === 'available' ? 'Your independent endline is ready.' : map.endline.status === 'completed' ? 'Your endline evidence is saved.' : map.endline.status === 'in_progress' ? 'Resume your saved endline.' : 'Available when you are eligible.' }} />
          <p className="learning-muted learning-notice">Practice builds skills. Only formal assessments record topic mastery.</p>
        </>
      ) : null}
    </section>
  );
}

export function FormulaPathwayLesson<TVisual extends string>({
  topicCode,
  topicLabel,
  sections,
  renderVisual,
  skillCode,
  sectionId,
  topicRoute,
  availableSkillCodes,
  rawStep,
  practiceRoute,
  context,
  legacyRoute,
}: {
  topicCode: string;
  topicLabel: string;
  sections: readonly FormulaPathwaySection<TVisual>[];
  renderVisual: (visual: TVisual) => ReactNode;
  skillCode: string;
  sectionId: string | null;
  topicRoute: string;
  availableSkillCodes: readonly string[];
  rawStep: string | null;
  practiceRoute?: string;
  context: URLSearchParams;
  legacyRoute: string;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [search, setSearch] = useSearchParams();
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [rawStep, sectionId]);

  const section = selectFormulaSection(sections, skillCode, sectionId);
  if (!section) return <Link to={legacyRoute}>Open reviewed lesson</Link>;

  const normalizedStep = rawStep === 'example' || rawStep === 'understand' || rawStep === 'examples'
    ? 'guided'
    : rawStep === 'independent'
      ? 'practise'
      : rawStep === 'application'
        ? 'apply'
        : rawStep;
  const stage = stages.find(({ value }) => value === normalizedStep) ?? stages[0];
  const index = sections.indexOf(section);
  const previous = sections.slice(0, index).reverse().find((item) => resolveAvailableSectionSkill(item, availableSkillCodes) !== null);
  const next = sections.slice(index + 1).find((item) => resolveAvailableSectionSkill(item, availableSkillCodes) !== null);
  const route = (target: FormulaStage) => formulaPathwayRoute(topicRoute, { id: section.id, skillCode }, target, context);
  const nextSkillCode = next ? resolveAvailableSectionSkill(next, availableSkillCodes) : null;
  const previousSkillCode = previous ? resolveAvailableSectionSkill(previous, availableSkillCodes) : null;
  const nextSectionRoute = next && nextSkillCode
    ? formulaPathwayRoute(topicRoute, { id: next.id, skillCode: nextSkillCode }, 'discover', nextSkillCode === skillCode ? context : undefined)
    : topicRoute;

  const examples = [...section.examples, ...(section.extensionExamples ?? [])];
  const requestedExample = Number(search.get('example'));
  const exampleIndex = Number.isInteger(requestedExample) && requestedExample >= 0 && requestedExample < examples.length ? requestedExample : 0;
  const setExampleIndex = (value: number) => {
    const params = new URLSearchParams(search);
    params.set('example', String(value));
    setSearch(params);
  };

  const recordedPractice = practiceRoute ? `${practiceRoute}&section=${encodeURIComponent(section.id)}` : undefined;
  const previousStage = stages[stages.indexOf(stage) - 1];
  const { instruction, teaching } = section;
  const bankPractice = independentPracticeLink(topicCode, skillCode, section.id, section.subtopicId);
  const thinkingGuide = (
    <Suspense fallback={<p role="status" className="learning-muted">Loading Level 3–4 thinking guide…</p>}>
      <ApplyLevelScaffold topicCode={topicCode} />
    </Suspense>
  );

  return (
    <div className="learning-overview learning-lesson int-lesson">
      <style>{formulaStyles}</style>
      <div className="int-top">
        <Link className="learning-text-link" to={topicRoute}><ArrowLeft size={16} aria-hidden="true" /> {topicLabel}</Link>
        <span className="learning-muted">Section {index + 1} of {sections.length}</span>
      </div>

      <nav aria-label="Learning stages">
        <ol className="learning-lesson-steps">
          {stages.map((item) => (
            <li key={item.value} aria-current={stage.value === item.value ? 'step' : undefined}>
              <Link to={route(item.value)}>{item.label}</Link>
            </li>
          ))}
        </ol>
      </nav>

      <div className="int-brief">
        <h2 id="int-title" tabIndex={-1} ref={headingRef}>{section.title}</h2>
        <p className="int-goal"><MathText value={section.goal} /></p>
      </div>

      <section className="int-stage" aria-labelledby="int-title">
        {stage.value === 'discover' ? (
          <>
            {instruction ? (
              <LessonDiscover blocks={instruction.discover} formula={section.formulaCard.primaryFormula}
                renderIllustration={() => renderVisual(section.visual)} />
            ) : (
              <>
                <p className="int-hook"><MathText value={section.hook} /></p>
                {teaching && <section className="int-instruction">
                  <h3>Start with what you know</h3>
                  <p><MathText value={teaching.prerequisite} /></p>
                </section>}
                <OptionalVisualSlot sectionId={section.id} />
                <p className="learning-muted">{section.visualPrompt}</p>
                {renderVisual(section.visual)}
                {teaching && <ConceptTeachingNotes teaching={teaching} formula={section.formulaCard.primaryFormula} />}
              </>
            )}
            {instruction && <OptionalVisualSlot sectionId={section.id} />}
            <Link className="learning-primary int-primary" to={route('guided')}>
              {instruction ? 'Work through examples' : 'See formula & examples'} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </>
        ) : null}

        {stage.value === 'guided' ? (
          <>
            {instruction ? (
              <details className="int-disclosure">
                <summary>Review formula and examples of its use</summary>
                <FormulaCardView card={section.formulaCard} />
              </details>
            ) : <FormulaCardView card={section.formulaCard} />}
            <div className="int-toggle-row" role="group" aria-label="Choose a worked example">
              {examples.map((ex, i) => (
                <button key={ex.prompt} type="button" aria-pressed={exampleIndex === i} onClick={() => setExampleIndex(i)}>
                  Example {i + 1} · {ex.levelTag}
                </button>
              ))}
            </div>
            <FormulaExampleCard key={`${section.id}-${exampleIndex}`} example={examples[exampleIndex]} index={exampleIndex} />
            {exampleIndex < examples.length - 1 ? (
              <button className="learning-primary int-primary" type="button" onClick={() => setExampleIndex(exampleIndex + 1)}>
                Next example <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <>
                <details className="int-disclosure">
                  <summary>Try a guided problem</summary>
                  <UnscoredCheck {...section.guided} />
                </details>
                <Link className="learning-primary int-primary" to={route('practise')}>
                  Practise now <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </>
            )}
          </>
        ) : null}

        {stage.value === 'practise' ? (
          <>
            <div className="int-instruction">
              <h3>Practise this skill</h3>
              {instruction && <p><MathText value={instruction.practiceFocus} /></p>}
              <p>Your starting level and answers help choose what to practise next. Use a hint when you get stuck.</p>
            </div>
            <Link className="learning-primary int-primary" to={bankPractice}>
              Start question-bank practice <ArrowRight size={16} aria-hidden="true" />
            </Link>
            {teaching && <section className="int-instruction">
              <h3>Quick concept check</h3>
              <p className="learning-muted">Try this unscored check before opening the comparison.</p>
              <UnscoredCheck {...teaching.check} />
            </section>}
            <details className="int-disclosure">
              <summary>Try extra self-checks</summary>
              <p className="learning-muted">These checks are unscored. Try them in your book before comparing.</p>
              <ol className="int-practice-list">
                {section.independent.map((item) => (
                  <li key={item.prompt}><UnscoredCheck {...item} /></li>
                ))}
              </ol>
            </details>
            <div className="int-between">
              <Link className="learning-secondary" to={route('apply')}>
                Apply what you learnt <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {recordedPractice ? (
                <Link className="learning-secondary" to={recordedPractice}>
                  Open recorded practice <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </>
        ) : null}

        {stage.value === 'apply' ? (
          <>
            {section.practicalActivity && <LessonTransfer activity={section.practicalActivity} />}
            {instruction ? (
              <>
                <LessonTransfer activity={instruction.apply} summary={instruction.summary} />
                <details className="int-disclosure">
                  <summary>Open the Apply thinking guide</summary>
                  {thinkingGuide}
                </details>
                <details className="int-disclosure">
                  <summary>Try another application</summary>
                  <UnscoredCheck {...section.application} />
                </details>
              </>
            ) : (
              <>
                {thinkingGuide}
                <UnscoredCheck {...section.application} />
              </>
            )}
            <Link className="learning-secondary"
              to={independentPracticeLink(topicCode, skillCode, section.id, section.subtopicId, 'apply')}>
              Find a bank problem-solving question
            </Link>
            <div className="int-between">
              {recordedPractice ? (
                <Link className="learning-primary int-primary" to={recordedPractice}>
                  Start recorded practice <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : null}
              <Link className={recordedPractice ? 'learning-secondary' : 'learning-primary int-primary'} to={nextSectionRoute}>
                {next ? `Next: ${next.title}` : `Return to ${topicLabel}`} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </>
        ) : null}
      </section>

      <footer className="int-footer">
        <div className="int-between">
          {previousStage ? (
            <Link className="learning-text-link" to={route(previousStage.value)}>
              <ArrowLeft size={16} aria-hidden="true" /> Back: {previousStage.label}
            </Link>
          ) : previous && previousSkillCode ? (
            <Link className="learning-text-link" to={formulaPathwayRoute(topicRoute, { id: previous.id, skillCode: previousSkillCode })}>
              <ArrowLeft size={16} aria-hidden="true" /> Previous: {previous.title}
            </Link>
          ) : (
            <Link className="learning-text-link" to={topicRoute}>
              <ArrowLeft size={16} aria-hidden="true" /> {topicLabel} overview
            </Link>
          )}
          <div className="int-between">
            {recordedPractice ? <Link className="learning-text-link" to={recordedPractice}>Open recorded practice</Link> : null}
            <Link className="learning-text-link" to={legacyRoute}>Reviewed lesson and resources</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
