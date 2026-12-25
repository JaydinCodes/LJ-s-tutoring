import { ArrowLeft, ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AssessmentCheckpoint, firstAssessmentRoute } from './LearningMap';
import { MathEquation, MathText } from './LearnerMath';
import { IntegerDiscoveryVisual, IntegerFormulaCardView } from './IntegersVisuals';
import {
  INTEGERS_SECTIONS,
  selectIntegersSection,
  type IntegerPathwaySection,
  type IntegerPracticeItem,
  type IntegerWorkedExample,
} from './integersPathwayContent';
import { PATHWAY_VISUAL_SLOTS } from './pathwayVisualSlots';
import type { LearningJourney, LearningJourneyTopic, TopicLearningMap } from './studentLearningRepository';
import integersStyles from './integers-pathway.css?inline';

const ApplyLevelScaffold = lazy(() =>
  import('./CognitiveLevelGuide').then((module) => ({ default: module.ApplyLevelScaffold })),
);

const stages = [
  { value: 'discover', label: 'Discover' },
  { value: 'guided', label: 'Guided' },
  { value: 'practise', label: 'Practise' },
  { value: 'apply', label: 'Apply' },
] as const;

type IntegerStage = (typeof stages)[number]['value'];

export function integerPathwayRoute(
  topicRoute: string,
  section: IntegerPathwaySection,
  step: IntegerStage = 'discover',
  context?: URLSearchParams,
) {
  const params = new URLSearchParams({ lesson: section.skillCode, section: section.id, step });
  for (const key of ['subtopic', 'retentionCheck', 'question']) {
    const value = context?.get(key);
    if (value) params.set(key, value);
  }
  return `${topicRoute}?${params}`;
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

function IntegerExampleCard({ example, index }: { example: IntegerWorkedExample; index: number }) {
  const [visible, setVisible] = useState(0);
  const done = visible >= example.steps.length;

  return (
    <article className="int-example">
      <p className="learning-eyebrow">Example {index + 1} · {example.levelTag}</p>
      <h3><MathText value={example.prompt} /></h3>
      {visible === 0 ? <p className="learning-muted">Predict the sign and first step before revealing.</p> : null}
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
      {done ? (
        <div className="int-answer" role="status">
          <strong>Answer: </strong><MathText value={example.answer} />
        </div>
      ) : (
        <button className="learning-secondary" type="button" onClick={() => setVisible((v) => v + 1)}>
          {visible === 0 ? 'Show first step' : 'Show next step'}
        </button>
      )}
      {visible > 0 ? (
        <button className="learning-text-link" type="button" onClick={() => setVisible(0)}>Reset steps</button>
      ) : null}
    </article>
  );
}

function SelfCheck({ item }: { item: IntegerPracticeItem }) {
  return (
    <article className="int-check">
      <p><MathText value={item.prompt} /></p>
      {item.hint ? (
        <details>
          <summary>Hint</summary>
          <p><MathText value={item.hint} /></p>
        </details>
      ) : null}
      <details>
        <summary>Check solution</summary>
        <p><MathText value={item.solution} /></p>
      </details>
    </article>
  );
}

export function IntegersPathwayMap({
  topicRoute,
  availableSkillCodes,
  map,
  journey,
  topic,
}: {
  topicRoute: string;
  availableSkillCodes: readonly string[];
  map?: TopicLearningMap;
  journey?: LearningJourney;
  topic?: LearningJourneyTopic | null;
}) {
  const groups = [...new Set(INTEGERS_SECTIONS.map((section) => section.group))];
  const prerequisite = journey?.prerequisiteRecommendation;
  const returnTopic = prerequisite?.originTopicCode || topic?.topicCode || map?.topicCode || 'INTEGERS';
  const baselineRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'topic_baseline') : undefined;
  const endlineRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'endline') : undefined;
  const challengeRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'mastery_challenge') : undefined;
  const challengeAvailable = topic?.status === 'mastery_challenge_available';
  const skillStatusByCode = new Map((map?.skills ?? []).map((skill) => [skill.skillCode, skill]));

  return (
    <section className="int-map" aria-labelledby="int-map-heading">
      <style>{integersStyles}</style>
      <div className="learning-section-heading">
        <div>
          <h2 id="int-map-heading">Explore Integers</h2>
          <p className="learning-muted">4 visual formula-first sections across the two assessed skills.</p>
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
        const sections = INTEGERS_SECTIONS.filter((section) => section.group === group);
        const groupSkill = sections[0] ? skillStatusByCode.get(sections[0].skillCode) : undefined;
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
              <span className="learning-muted">{statusPrefix}{sections.length}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <ol>
              {sections.map((section) => (
                <li key={section.id}>
                  {availableSkillCodes.includes(section.skillCode) ? (
                    <Link to={integerPathwayRoute(topicRoute, section)}>
                      <span className="int-index" aria-hidden="true">{INTEGERS_SECTIONS.indexOf(section) + 1}</span>
                      <span>{section.title}</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  ) : (
                    <span>{section.title} — awaiting publication</span>
                  )}
                </li>
              ))}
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

export function IntegersPathwayLesson({
  skillCode,
  sectionId,
  topicRoute,
  availableSkillCodes,
  rawStep,
  practiceRoute,
  context,
  legacyRoute,
}: {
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

  const section = selectIntegersSection(skillCode, sectionId);
  if (!section) return <Link to={legacyRoute}>Open reviewed lesson</Link>;

  const normalizedStep = rawStep === 'example' || rawStep === 'understand' || rawStep === 'examples'
    ? 'guided'
    : rawStep === 'independent'
      ? 'practise'
      : rawStep === 'application'
        ? 'apply'
        : rawStep;
  const stage = stages.find(({ value }) => value === normalizedStep) ?? stages[0];
  const index = INTEGERS_SECTIONS.indexOf(section);
  const previous = INTEGERS_SECTIONS.slice(0, index).reverse().find((item) => availableSkillCodes.includes(item.skillCode));
  const next = INTEGERS_SECTIONS.slice(index + 1).find((item) => availableSkillCodes.includes(item.skillCode));
  const route = (target: IntegerStage) => integerPathwayRoute(topicRoute, section, target, context);
  const nextSectionRoute = next
    ? integerPathwayRoute(topicRoute, next, 'discover', next.skillCode === section.skillCode ? context : undefined)
    : topicRoute;

  const requestedExample = Number(search.get('example'));
  const exampleIndex = Number.isInteger(requestedExample) && requestedExample >= 0 && requestedExample < section.examples.length ? requestedExample : 0;
  const setExampleIndex = (value: number) => {
    const params = new URLSearchParams(search);
    params.set('example', String(value));
    setSearch(params);
  };

  const recordedPractice = practiceRoute ? `${practiceRoute}&section=${encodeURIComponent(section.id)}` : undefined;
  const previousStage = stages[stages.indexOf(stage) - 1];

  return (
    <div className="learning-overview learning-lesson int-lesson">
      <style>{integersStyles}</style>
      <div className="int-top">
        <Link className="learning-text-link" to={topicRoute}><ArrowLeft size={16} aria-hidden="true" /> Integers</Link>
        <span className="learning-muted">Section {index + 1} of {INTEGERS_SECTIONS.length}</span>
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
            <p className="int-hook"><MathText value={section.hook} /></p>
            <OptionalVisualSlot sectionId={section.id} />
            <p className="learning-muted">{section.visualPrompt}</p>
            <IntegerDiscoveryVisual kind={section.visual} />
            <Link className="learning-primary int-primary" to={route('guided')}>
              See formula &amp; examples <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </>
        ) : null}

        {stage.value === 'guided' ? (
          <>
            <IntegerFormulaCardView card={section.formulaCard} />
            <div className="int-toggle-row" role="group" aria-label="Choose a worked example">
              {section.examples.map((ex, i) => (
                <button key={ex.levelTag} type="button" aria-pressed={exampleIndex === i} onClick={() => setExampleIndex(i)}>
                  Example {i + 1} · {ex.levelTag}
                </button>
              ))}
            </div>
            <IntegerExampleCard key={`${section.id}-${exampleIndex}`} example={section.examples[exampleIndex]} index={exampleIndex} />
            {exampleIndex < section.examples.length - 1 ? (
              <button className="learning-primary int-primary" type="button" onClick={() => setExampleIndex(exampleIndex + 1)}>
                Next example <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <Link className="learning-primary int-primary" to={route('practise')}>
                Practise now <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </>
        ) : null}

        {stage.value === 'practise' ? (
          <>
            <p className="learning-muted"><strong>Quick self-check</strong> (unscored) — try in your book before revealing.</p>
            <SelfCheck item={section.guided} />
            <ol className="int-practice-list">
              {section.independent.map((item) => (
                <li key={item.prompt}><SelfCheck item={item} /></li>
              ))}
            </ol>
            <div className="int-between">
              <Link className="learning-primary int-primary" to={route('apply')}>
                Apply problem <ArrowRight size={16} aria-hidden="true" />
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
            <Suspense fallback={<p role="status" className="learning-muted">Loading Level 3–4 thinking guide…</p>}>
              <ApplyLevelScaffold topicCode="INTEGERS" />
            </Suspense>
            <SelfCheck item={section.application} />
            <div className="int-between">
              {recordedPractice ? (
                <Link className="learning-primary int-primary" to={recordedPractice}>
                  Start recorded practice <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : null}
              <Link className={recordedPractice ? 'learning-secondary' : 'learning-primary int-primary'} to={nextSectionRoute}>
                {next ? `Next: ${next.title}` : 'Return to Integers'} <ArrowRight size={16} aria-hidden="true" />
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
          ) : previous ? (
            <Link className="learning-text-link" to={integerPathwayRoute(topicRoute, previous)}>
              <ArrowLeft size={16} aria-hidden="true" /> Previous: {previous.title}
            </Link>
          ) : (
            <Link className="learning-text-link" to={topicRoute}>
              <ArrowLeft size={16} aria-hidden="true" /> Integers overview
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
