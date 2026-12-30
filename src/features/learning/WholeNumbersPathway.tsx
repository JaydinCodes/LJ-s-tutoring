import { ArrowLeft, ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AssessmentCheckpoint, firstAssessmentRoute } from './LearningMap';
import { MathEquation, MathText } from './LearnerMath';
import { grade9YearPlan } from './grade9LearningSubtopics';
import { independentPracticeLink } from './independentPracticeLinks';
import { HcfApply, HcfDiscovery, HcfFactorTrees, HcfPractice } from './HcfSnackPacks';
import type { LearningJourney, LearningJourneyTopic, TopicLearningMap } from './studentLearningRepository';
import { wholeNumbersPathwayPractice, type PracticeQuestion } from './wholeNumbersPathwayPractice';
import { highestCommonFactor, lowestCommonMultiple, primeFactors, primeFactorNotation } from './wholeNumbersStudioMath';
import { WHOLE_NUMBERS_SECTIONS, selectWholeNumbersSection, type PathwayExample, type PathwaySection } from './wholeNumbersPathwayContent';
import pathwayStyles from './whole-numbers-pathway.css?inline';

const ApplyLevelScaffold = lazy(() =>
  import('./CognitiveLevelGuide').then(module => ({ default: module.ApplyLevelScaffold })),
);

const stages = [
  { value: 'discover', label: 'Discover' },
  { value: 'understand', label: 'Understand' },
  { value: 'examples', label: 'Worked examples' },
  { value: 'guided', label: 'Guided practice' },
  { value: 'independent', label: 'Independent practice' },
  { value: 'application', label: 'Higher-order application' },
] as const;

type TeachingStep = typeof stages[number]['value'];

export function pathwayRoute(topicRoute: string, section: PathwaySection, step: TeachingStep = 'discover', context?: URLSearchParams) {
  const params = new URLSearchParams({ lesson: section.skillCode, section: section.id, step });
  for (const key of ['subtopic', 'retentionCheck', 'question']) {
    const value = context?.get(key);
    if (value) params.set(key, value);
  }
  return `${topicRoute}?${params}`;
}

const money = (amount: number) => 'R' + amount.toFixed(2);
const valueText = (amount: number) => Number(amount.toFixed(2)).toString();
type Bar = { label: string; value: number; display: string };
function Bars({ bars }: { bars: Bar[] }) {
  const largest = Math.max(1, ...bars.map((bar) => Math.abs(bar.value)));
  return <div className="wn-bars">{bars.map((bar) => <div className="wn-bar" key={bar.label}><div><span>{bar.label}</span><strong>{bar.display}</strong></div><div className="wn-bar-track" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.abs(bar.value) / largest * 100)}%` }} /></div></div>)}</div>;
}

const familyOptions = [
  ['3', ['Natural', 'Whole', 'Integer', 'Rational', 'Real'], '3 is a counting number.'],
  ['0', ['Whole', 'Integer', 'Rational', 'Real'], 'Zero is whole, but this course starts natural numbers at 1.'],
  ['−2', ['Integer', 'Rational', 'Real'], 'Negative whole-valued numbers are integers.'],
  ['2.5', ['Rational', 'Real'], '2.5 = 5/2, so it is rational.'],
  ['√2', ['Irrational', 'Real'], '√2 cannot be written as a fraction of integers.'],
] as const;
const decimalOptions = [
  ['1/4', '0.25', 'Rational: stops.'], ['1/3', '0.333333…', 'Rational: repeats.'], ['√2', '1.41421356…', 'Irrational: never stops or repeats.'], ['π', '3.14159265…', 'Irrational: never stops or repeats.'],
] as const;
function NumberFamilyVisual({ decimals }: { decimals: boolean }) {
  const [index, setIndex] = useState(0);
  const choices = decimals ? decimalOptions : familyOptions;
  return <div className="wn-explorer"><div className="wn-choices" role="group" aria-label="Choose a number">{choices.map((item, i) => <button type="button" key={item[0]} aria-pressed={index === i} onClick={() => setIndex(i)}>{item[0]}</button>)}</div>
    {decimals ? <div className="wn-number-display" aria-live="polite"><strong>{decimalOptions[index][1]}</strong><p>{decimalOptions[index][2]}</p></div>
      : <div aria-live="polite"><div className="wn-set-visual">{familyOptions[index][1].reduce<ReactNode>((child, name, i) => <div className="wn-set" key={name}>{name}{i === 0 ? <strong> · {familyOptions[index][0]}</strong> : child}</div>, null)}</div><p>{familyOptions[index][2]}</p></div>}
  </div>;
}

function FactorVisual({ mode }: { mode: string }) {
  const [a, setA] = useState(mode === 'lcm' ? 4 : 24);
  const [b, setB] = useState(mode === 'lcm' ? 6 : 36);
  const hcf = highestCommonFactor(a, b);
  const lcm = lowestCommonMultiple(a, b);
  const nums = primeFactors(a);
  const factor = nums[0] ?? a;
  const pair = a / factor;
  return <div className="wn-explorer">
    <label className="wn-slider-label" htmlFor="wn-factor-a">First number <strong>{a}</strong></label><input id="wn-factor-a" className="wn-slider" type="range" min="2" max={mode === 'lcm' ? 10 : 60} value={a} onChange={(e) => setA(Number(e.target.value))} />
    {mode !== 'factorTree' ? <><label className="wn-slider-label" htmlFor="wn-factor-b">Second number <strong>{b}</strong></label><input id="wn-factor-b" className="wn-slider" type="range" min="2" max={mode === 'lcm' ? 10 : 60} value={b} onChange={(e) => setB(Number(e.target.value))} /></> : null}
    {mode === 'factorTree' ? <div className="wn-factor-tree" aria-live="polite"><strong>{a}</strong>{nums.length > 1 ? <div className="wn-branches"><span>{factor}</span><span>{pair}</span></div> : null}<p>{nums.length > 1 ? "Keep splitting until only primes remain:" : "This number is already prime."}</p><div className="wn-factor-nodes">{nums.map((n, i) => <span key={i}>{n}</span>)}</div><p className="wn-result">{a} = {primeFactorNotation(a)}</p></div>
      : mode === 'hcf' ? <div aria-live="polite"><p>Largest shared factor: <strong>{hcf}</strong></p><Bars bars={[{ label: `${a} = ${a / hcf} groups of ${hcf}`, value: a, display: String(a) }, { label: `${b} = ${b / hcf} groups of ${hcf}`, value: b, display: String(b) }]} /><p>{a} ÷ {hcf} = {a / hcf}; {b} ÷ {hcf} = {b / hcf}</p></div>
      : <div aria-live="polite"><div className="wn-timeline">{[a, b].map((n, i) => <div key={i}><span>Every {n}</span><div className="wn-timeline-track" aria-hidden="true">{Array.from({ length: lcm / n + 1 }, (_, j) => <i key={j} style={{ left: `${j * n / lcm * 100}%` }} />)}</div></div>)}</div><div className="wn-between"><span>0</span><strong>Meet at {lcm}</strong></div><p className="wn-result">LCM = {lcm}</p></div>}
  </div>;
}

type Model = { label: string; min: number; max: number; initial: number; step?: number; calculate: (n: number) => { summary: string; bars?: Bar[]; receipt?: [string, string][] } };
const models: Record<string, Model> = {
  ratio: { label: 'Batches of juice', min: 1, max: 6, initial: 2, calculate: n => ({ summary: `${2 * n} cups concentrate : ${3 * n} cups water = 2:3`, bars: [{ label: 'Concentrate', value: 2*n, display: `${2*n} cups` }, { label: 'Water', value: 3*n, display: `${3*n} cups` }] }) },
  rate: { label: 'Snacks in R24 pack', min: 2, max: 12, initial: 6, calculate: n => ({ summary: (24/n===Number((24/n).toFixed(2))?'':'About ') + money(24/n) + ' per snack', receipt: [['Total', 'R24.00'], ['Number of snacks', String(n)], ['Price per snack', money(24/n)]] }) },
  direct: { label: 'Pages', min: 0, max: 12, initial: 4, calculate: n => ({ summary: `${n} × R2 = ${money(n*2)}` }) },
  inverse: { label: 'Workers', min: 1, max: 12, initial: 4, calculate: n => ({ summary: `24 ÷ ${n} ${24/n===Number((24/n).toFixed(2))?"=":"≈"} ${valueText(24/n)} hours`, bars: [{ label: 'Hours needed', value: 24/n, display: valueText(24/n) }, { label: 'One worker', value: 24, display: '24 hours' }] }) },
  percent: { label: 'Percentage', min: 0, max: 100, initial: 25, calculate: n => ({ summary: `${n} out of 100 = ${valueText(n/100)} = ${n}%` }) },
  discount: { label: 'Discount (%)', min: 0, max: 50, initial: 20, step: 5, calculate: n => ({ summary: 'Sale price ' + money(250*(1-n/100)), receipt: [['Original price', 'R250.00'], ['Saving', money(250*n/100)], ['Sale price', money(250*(1-n/100))]] }) },
  profit: { label: 'Selling price (rand)', min: 40, max: 160, initial: 100, step: 5, calculate: n => ({ summary: n >= 80 ? money(n-80) + ' profit' : money(80-n) + ' loss', bars: [{ label: 'Cost', value: 80, display: money(80) }, { label: 'Sales', value: n, display: money(n) }] }) },
  budget: { label: 'Transport spending (rand)', min: 0, max: 200, initial: 100, step: 10, calculate: n => ({ summary: money(300-80-60-n) + ' balance', receipt: [['Income', 'R300.00'], ['Data', 'R80.00'], ['Transport', money(n)], ['Snacks', 'R60.00'], ['Balance', money(160-n)]] }) },
  simple: { label: 'Years', min: 0, max: 6, initial: 3, calculate: n => ({ summary: `${money(500+50*n)} total`, bars: Array.from({length:n+1}, (_,i) => ({ label: `Year ${i}`, value: 500+50*i, display: money(500+50*i) })) }) },
  compound: { label: 'Years', min: 0, max: 6, initial: 3, calculate: n => ({ summary: money(500*1.1**n - (500+50*n)) + ' extra from compounding', bars: [{ label: 'Simple interest total', value: 500+50*n, display: money(500+50*n) }, { label: 'Compound interest total', value: 500*1.1**n, display: money(500*1.1**n) }] }) },
  hire: { label: 'Monthly instalments', min: 1, max: 24, initial: 12, calculate: n => ({ summary: money(200+100*n) + ' paid altogether', receipt: [['Deposit', 'R200.00'], [`${n} × R100`, money(100*n)], ['Total', money(200+100*n)]] }) },
  exchange: { label: 'US dollars (example rate)', min: 1, max: 25, initial: 5, calculate: n => ({ summary: `US$${n} × 18 = ${money(n*18)}`, receipt: [['Given rate', 'R18 per US$1'], ['Dollars', 'US$'+n], ['Rand', money(n*18)]] }) },
  rental: { label: 'Rental days', min: 1, max: 12, initial: 4, calculate: n => ({ summary: money(50+30*n) + ' total rental cost', receipt: [['Fixed charge', 'R50.00'], ['Day charges', money(30*n)], ['Total', money(50+30*n)]] }) },
  mixed: { label: 'Shop A discount (%)', min: 0, max: 35, initial: 20, step: 5, calculate: n => { const a=400*(1-n/100)+30; return { summary: Math.abs(a-360)<.005 ? 'Both options cost the same.' : `Shop ${a<360?'A':'B'} costs ${money(Math.abs(a-360))} less.`, receipt: [['Shop A after discount', money(a-30)], ['Shop A delivery', 'R30.00'], ['Shop A total', money(a)], ['Shop B all-in', 'R360.00']] }; } },
};

function ModelVisual({ mode }: { mode: string }) {
  const model = models[mode];
  const [n, setN] = useState(model.initial);
  const result = model.calculate(n);
  return <div className="wn-explorer"><label className="wn-slider-label" htmlFor="wn-model-value">{model.label} <strong>{n}</strong></label><input id="wn-model-value" className="wn-slider" type="range" min={model.min} max={model.max} step={model.step ?? 1} value={n} onChange={(e) => setN(Number(e.target.value))} />
    {mode === 'percent' ? <div className="wn-hundred-grid" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <span key={i} className={i<n?'filled':undefined} />)}</div> : null}
    {mode === 'direct' ? <svg className="wn-graph" viewBox="0 0 300 190" role="img" aria-label={`Direct proportion graph, ${n} pages cost ${2*n} rand`}><path d="M35 15V155H275" fill="none" stroke="currentColor"/><path d="M35 155L275 15" stroke="var(--learning-accent)" strokeWidth="3" fill="none"/><circle cx={35+n*20} cy={155-n*140/12} r="6" fill="var(--learning-accent)"/><text x="10" y="14" fontSize="10" fill="currentColor">R24</text><text x="15" y="165" fontSize="10" fill="currentColor">0</text><text x="253" y="174" fontSize="10" fill="currentColor">12 pages</text></svg> : null}
    {result.bars ? <Bars bars={result.bars} /> : null}
    {result.receipt ? <dl className="wn-receipt">{result.receipt.map(([label, val]) => <div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}</dl> : null}
    <p className="wn-result" aria-live="polite">{result.summary}</p></div>;
}

function DiscoveryVisual({ section }: { section: PathwaySection }) {
  if (section.visual === 'families' || section.visual === 'decimals') return <NumberFamilyVisual decimals={section.visual === 'decimals'} />;
  if (['factorTree','hcf','lcm'].includes(section.visual)) return <FactorVisual mode={section.visual} />;
  return <ModelVisual mode={section.visual} />;
}

function ExampleCard({ example, index, challenge }: { example: PathwayExample; index: number; challenge: boolean }) {
  const startingSteps = challenge && example.steps.length > 1 ? 1 : 0;
  const [visible, setVisible] = useState(startingSteps);
  const done = visible >= example.steps.length;
  return <article className="wn-example"><p className="learning-eyebrow">{challenge ? 'Think a little deeper' : `Example ${index + 1}`}</p><h3><MathText value={example.prompt} /></h3>
    {visible === 0 ? <p className="learning-muted">Take a moment to work out how you would start.</p> : null}
    <ol className="wn-reasoning">{example.steps.slice(0, visible).map((step, i) => <li key={i}><span>{i+1}</span><div><h4>{step.title}</h4><p><MathText value={step.text} /></p>{step.math ? <div className="wn-math-line"><MathEquation value={step.math} display /></div> : null}</div></li>)}</ol>
    {startingSteps > 0 && visible === startingSteps && <p className="learning-muted">
      Use the first step to finish the example in your book, then compare your working.
    </p>}
    {done ? <div className="wn-answer" role="status"><strong>Answer</strong><p><MathText value={example.answer} /></p></div> :
      <button className="learning-secondary" type="button" onClick={() => setVisible(v => v + 1)}>
        {visible === 0 ? 'Show the first step' : 'Show the next step'}
      </button>}
    {index === 0 && !done && <button className="learning-text-link" type="button"
      onClick={() => setVisible(example.steps.length)}>Show all steps</button>}
    {visible > startingSteps ? <button className="learning-text-link wn-reset" type="button"
      onClick={() => setVisible(startingSteps)}>Start again</button> : null}
  </article>;
}

export function WholeNumbersPathwayMap({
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
  const groups = [...new Set(WHOLE_NUMBERS_SECTIONS.map(section => section.group))];
  const prerequisite = journey?.prerequisiteRecommendation;
  const returnTopic = prerequisite?.originTopicCode || topic?.topicCode || map?.topicCode || 'WHOLE-NUMBERS';
  const baselineRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'topic_baseline') : undefined;
  const endlineRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'endline') : undefined;
  const challengeRoute = map ? firstAssessmentRoute(journey, map.topicCode, 'mastery_challenge') : undefined;
  const challengeAvailable = topic?.status === 'mastery_challenge_available';
  const skillStatusByCode = new Map((map?.skills ?? []).map((skill) => [skill.skillCode, skill]));

  return <section className="wn-map" aria-labelledby="wn-map-heading"><style>{pathwayStyles}</style>
    <div className="learning-section-heading">
      <div>
        <h2 id="wn-map-heading">Explore Whole Numbers</h2>
        <p className="learning-muted">19 learning sections across the five assessed skills.</p>
      </div>
      {map ? <span className="learning-muted">{map.skills.length} {map.skills.length === 1 ? 'skill' : 'skills'}</span> : null}
    </div>
    {map ? <>
      <p className="learning-path-start">Start</p>
      <AssessmentCheckpoint node={{ label: 'Baseline assessment', status: map.baseline.status, route: baselineRoute, explanation: map.baseline.status === 'available' ? 'Find your starting point.' : map.baseline.status === 'completed' ? 'Your starting evidence is saved.' : map.baseline.status === 'in_progress' ? 'Resume your saved assessment.' : 'Not available yet.' }} />
      {prerequisite ? <Link to={`/dashboard/student/learning/bridge/${encodeURIComponent(prerequisite.skillCode)}?returnTopic=${encodeURIComponent(returnTopic)}`} className="learning-topic-foundation"><span className="learning-text-link">Helpful Grade 8 detour <ArrowRight size={16} aria-hidden="true" /></span><span className="learning-muted">Review this foundation, then return to {map.topicName}.</span></Link> : null}
    </> : null}
    {groups.map((group, index) => {
      const sections = WHOLE_NUMBERS_SECTIONS.filter(section => section.group === group);
      const groupSkill = sections[0] ? skillStatusByCode.get(sections[0].skillCode) : undefined;
      const statusSuffix = groupSkill?.practiceStatus === 'completed'
        ? 'Completed · '
        : groupSkill?.practiceStatus === 'in_progress'
          ? 'In progress · '
          : groupSkill?.practiceAttempted
            ? 'Attempted · '
            : '';
      return <details key={group} open={index === 0 || undefined}>
        <summary><BookOpen size={18} aria-hidden="true" />{group}
          <span className="learning-muted">{statusSuffix}{sections.length}</span><ChevronDown size={16} aria-hidden="true" />
        </summary>
        <ol>{sections.map(section => <li key={section.id}>
          {availableSkillCodes.includes(section.skillCode)
            ? <Link to={pathwayRoute(topicRoute, section)}>
                <span className="wn-index" aria-hidden="true">{WHOLE_NUMBERS_SECTIONS.indexOf(section) + 1}</span>
                <span>{section.title}</span><ArrowRight size={16} aria-hidden="true" />
              </Link>
            : <span>{section.title} — awaiting publication</span>}
        </li>)}</ol>
      </details>;
    })}
    {map ? <>
      <AssessmentCheckpoint node={{ label: challengeAvailable ? 'Mastery challenge' : 'Mastery milestone', status: challengeAvailable ? 'available' : topic?.status === 'mastered' ? 'completed' : 'unavailable', route: challengeRoute, explanation: challengeAvailable ? 'Your independent challenge is ready.' : topic?.status === 'mastered' ? 'Formal evidence has recorded mastery.' : 'Available when your assessment evidence makes it eligible.' }} />
      <AssessmentCheckpoint node={{ label: 'Endline assessment', status: map.endline.status, route: endlineRoute, explanation: map.endline.status === 'available' ? 'Your independent endline is ready.' : map.endline.status === 'completed' ? 'Your endline evidence is saved.' : map.endline.status === 'in_progress' ? 'Resume your saved endline.' : 'Available when you are eligible.' }} />
      <p className="learning-muted learning-notice">Practice builds skills. Only formal assessments record topic mastery.</p>
    </> : null}
  </section>;
}

function PracticeCard({ question, hint }: { question: PracticeQuestion; hint?: string }) {
  return <article className="wn-self-check">
    <p><MathText value={question.prompt} /></p>
    {hint ? <details><summary>Show a hint</summary><p><MathText value={hint} /></p></details> : null}
    <details><summary>Check your reasoning</summary><p><MathText value={question.solution} /></p></details>
  </article>;
}

export function WholeNumbersPathwayLesson({ skillCode, sectionId, topicRoute, availableSkillCodes, rawStep, practiceRoute, context, legacyRoute }: {
  skillCode: string; sectionId: string | null; topicRoute: string; availableSkillCodes: readonly string[]; rawStep: string | null;
  practiceRoute?: string; context: URLSearchParams; legacyRoute: string;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [search, setSearch] = useSearchParams();
  const [packs, setPacks] = useState(6);
  const [answer, setAnswer] = useState('');
  const [explanation, setExplanation] = useState('');
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [rawStep, sectionId]);
  const section = selectWholeNumbersSection(skillCode, sectionId);
  if (!section) return <Link to={legacyRoute}>Open reviewed lesson</Link>;
  const requestedStage = rawStep === 'example' ? 'examples' : rawStep === 'practise' ? 'independent' : rawStep;
  const stage = stages.find(({ value }) => value === requestedStage) ?? stages[0];
  const index = WHOLE_NUMBERS_SECTIONS.indexOf(section);
  const subtopicId = grade9YearPlan.find(({ topicCode }) => topicCode === 'WHOLE-NUMBERS')?.subtopics
    .find(({ pathwaySections }) => pathwaySections?.includes(index + 1))?.id;
  const previous = WHOLE_NUMBERS_SECTIONS.slice(0, index).reverse().find(({ skillCode }) => availableSkillCodes.includes(skillCode));
  const next = WHOLE_NUMBERS_SECTIONS.slice(index + 1).find(({ skillCode }) => availableSkillCodes.includes(skillCode));
  const nextRoute = next ? pathwayRoute(topicRoute, next, 'discover', next.skillCode === section.skillCode ? context : undefined) : topicRoute;
  const route = (target: TeachingStep) => pathwayRoute(topicRoute, section, target, context);
  const requestedExample = Number(search.get('example'));
  const exampleIndex = Number.isInteger(requestedExample) && requestedExample >= 0 && requestedExample < section.examples.length ? requestedExample : 0;
  const setExampleIndex = (value: number) => {
    const params = new URLSearchParams(search);
    params.set('example', String(value));
    setSearch(params);
  };
  const previousStage = stages[stages.indexOf(stage) - 1];
  const tasks = wholeNumbersPathwayPractice[section.id];
  const isHcf = section.id === 'T1-WN-04';
  const stageGroups = [
    { value: 'discover', label: 'Discover', members: ['discover'] },
    { value: 'understand', label: 'Guided', members: ['understand', 'examples'] },
    { value: 'guided', label: 'Practise', members: ['guided', 'independent'] },
    { value: 'application', label: 'Apply', members: ['application'] },
  ] as const;
  const recordedPractice = practiceRoute && `${practiceRoute}&section=${encodeURIComponent(section.id)}`;
  const applicationLeadsToPractice = recordedPractice && next?.skillCode !== section.skillCode;
  const afterStage = (target: TeachingStep, label: string) => <Link className="learning-primary wn-primary" to={route(target)}>{label} <ArrowRight size={16} aria-hidden="true" /></Link>;

  return <div className="learning-overview learning-lesson wn-lesson">
    <style>{pathwayStyles}</style>
    <div className="wn-top">
      <Link className="learning-text-link" to={topicRoute}><ArrowLeft size={16} aria-hidden="true" /> Whole Numbers</Link>
      <span className="learning-muted">Section {index + 1} of {WHOLE_NUMBERS_SECTIONS.length}</span>
    </div>
    <nav aria-label="Learning stages"><ol className="learning-lesson-steps">
      {stageGroups.map(({ value, label, members }) => <li key={value} aria-current={(members as readonly string[]).includes(stage.value) ? 'step' : undefined}><Link to={route(value)}>{label}</Link></li>)}
    </ol></nav>
    <div className="wn-workspace">
      <div className="wn-brief">
        <h2 id="wn-title" tabIndex={-1} ref={headingRef}>{section.title}</h2>
        <p className="wn-goal">{section.goal}</p>
        <p className="wn-preview-notice">Self-checks are unscored. Use recorded practice to log progress.</p>
      </div>
      <section className="wn-stage" aria-labelledby="wn-title">
      {stage.value !== 'discover' && <p className="learning-eyebrow">{stage.label}</p>}
      {stage.value === 'discover' ? <>
        {isHcf ? <>
          <div className="wn-problem">
            <h3>Try it yourself</h3>
            <p>For sports day, share <strong>24 naartjies</strong> and <strong>36 juice boxes</strong> equally. Which of 5, 6 or 8 packs leaves nothing over? Can you make even more?</p>
          </div>
          <HcfDiscovery packs={packs} onChange={setPacks} />
        </> : <>
          <div className="wn-context"><h3>Let's start here</h3><p><MathText value={section.discover} /></p><p><strong><MathText value={section.notice} /></strong></p></div>
          <div><h3>Try it yourself</h3><p><MathText value={section.visualTask} /></p></div>
          <DiscoveryVisual section={section} />
        </>}
        {afterStage('understand', 'Understand the maths')}
      </> : null}
      {stage.value === 'understand' ? <>
        {isHcf && <HcfFactorTrees />}
        <p className="wn-copy"><MathText value={section.explanation} /></p>
        <div className="wn-rule"><h3>The maths</h3><p><MathText value={section.rule} /></p></div>
        <aside className="wn-check"><h3>Watch out for this</h3><p><MathText value={section.misconception} /></p></aside>
        {afterStage('examples', 'See worked examples')}
      </> : null}
      {stage.value === 'examples' ? <>
        <div className="wn-choices" role="group" aria-label="Choose a worked example">
          {section.examples.map((_, i) => <button type="button" aria-pressed={exampleIndex === i} key={i} onClick={() => setExampleIndex(i)}>{i + 1}</button>)}
        </div>
        <ExampleCard key={exampleIndex} example={section.examples[exampleIndex]} index={exampleIndex} challenge={exampleIndex === section.examples.length - 1} />
        {exampleIndex < section.examples.length - 1
          ? <button className="learning-primary wn-primary" type="button" onClick={() => setExampleIndex(exampleIndex + 1)}>Next example <ArrowRight size={16} aria-hidden="true" /></button>
          : afterStage('guided', 'Try guided practice')}
      </> : null}
      {stage.value === 'guided' ? <>
        <p className="learning-muted"><strong>CAPS Level 1–2 focus:</strong> Knowledge and routine procedures (70% of a typical paper).</p>
        {isHcf && <HcfPractice answer={answer} onChange={setAnswer} />}
        <PracticeCard question={tasks.guided} hint={tasks.guided.hint} />
        {afterStage('independent', 'Try independent practice')}
      </> : null}
      {stage.value === 'independent' ? <>
        <p className="learning-muted"><strong>CAPS Level 2–3 bridge:</strong> Build reliable routine accuracy before stepping into complex problems.</p>
        <p>Work these out in your exercise book before checking your reasoning.{isHcf && ' List the shared prime factors and explain why no larger number divides every total.'}</p>
        <ol className="wn-practice-list">{tasks.independent.map((question) => <li key={question.prompt}><PracticeCard question={question} /></li>)}</ol>
        <Link className="learning-secondary" to={independentPracticeLink('WHOLE-NUMBERS', section.skillCode, section.id, subtopicId)}>
          Start question-bank practice <ArrowRight size={16} aria-hidden="true" />
        </Link>
        {afterStage('application', 'Try the application problem')}
      </> : null}
      {stage.value === 'application' ? <>
        <Suspense fallback={<p role="status" className="learning-muted">Loading Level 3–4 thinking guide…</p>}>
          <ApplyLevelScaffold topicCode="WHOLE-NUMBERS" />
        </Suspense>
        {isHcf && <HcfApply explanation={explanation} onChange={setExplanation} />}
        <PracticeCard question={tasks.application} />
        <Link className="learning-secondary"
          to={independentPracticeLink('WHOLE-NUMBERS', section.skillCode, section.id, subtopicId, 'application')}>
          Find a bank problem-solving question
        </Link>
        {recordedPractice && applicationLeadsToPractice
          ? <Link className="learning-primary wn-primary" to={recordedPractice}>Start recorded practice <ArrowRight size={16} aria-hidden="true" /></Link>
          : <Link className="learning-primary wn-primary" to={nextRoute}>{next ? 'Next section' : 'Return to topic and assessments'} <ArrowRight size={16} aria-hidden="true" /></Link>}
      </> : null}
      {previousStage && <Link className="learning-text-link" to={route(previousStage.value)}><ArrowLeft size={16} aria-hidden="true" /> Back to {previousStage.label.toLowerCase()}</Link>}
      </section>
    </div>
    <footer className="wn-footer">
      <div className="wn-between">
        {previous ? <Link className="learning-text-link" to={pathwayRoute(topicRoute, previous, 'discover', previous.skillCode === section.skillCode ? context : undefined)}><ArrowLeft size={16} aria-hidden="true" /> Previous section</Link> : <span />}
        {next && (stage.value !== 'application' || applicationLeadsToPractice) ? <Link className="learning-text-link" to={nextRoute}>Next section <ArrowRight size={16} aria-hidden="true" /></Link> : null}
      </div>
      <div className="wn-between">
        <Link className="learning-text-link" to={legacyRoute}>Reviewed lesson and resources</Link>
        {recordedPractice && !(stage.value === 'application' && applicationLeadsToPractice) ? <Link className="learning-text-link" to={recordedPractice}>Open recorded practice</Link> : null}
      </div>
    </footer>
  </div>;
}
