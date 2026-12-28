import { MathText } from './LearnerMath';
import { ArrowLeft, ArrowRight, ChevronDown, ExternalLink } from 'lucide-react';
import { type CSSProperties, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';

import { EmptyState, ErrorState, PageShell } from '../../components/dashboard/DashboardDesignSystem';
import { GRADE9_DIAGRAM_TOPICS, grade9YearPlan, groupTopicSkills, workedExampleSteps } from './grade9LearningSubtopics';
import { LessonSteps, TopicLearningMap } from './LearningMap';
import { isGrade9Term1TopicCode } from './studentLearningRepository';
import { NumberFamiliesExplorer, WorkedExampleVisual } from './NumberFamiliesVisuals';
import { learnerSkillPresentation, learnerTopicDescription, lessonPresentation, type ConceptStep, type WorkedExample } from './studentLearningPresentation';
import { useApprovedLearningVideos, useGrade9LearningTopic, useGrade9Term1LearningJourney, useGrade9Term1TopicLearningMap, useSetGrade9Term1LearningContextMutation } from './studentLearningQueries';
import { useGrade9MoodleLevelGuides } from './useGrade9StudyNotes';
import { wholeNumbersPreviewEnabled } from './wholeNumbersPreview';
import './student-learning.css';

// The six interactive studio scenes load only when a matching lesson is opened.
// Keeping them in their own async module also keeps their stylesheet out of
// the base learning CSS bundle used by other lessons and assessments.
const WholeNumbersStudio = lazy(() => import('./WholeNumbersStudio').then((module) => ({ default: module.WholeNumbersStudio })));
const CognitiveLevelGuide = lazy(() => import('./CognitiveLevelGuide').then((module) => ({ default: module.CognitiveLevelGuide })));
const WholeNumbersPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./WholeNumbersPathway').then((module) => ({ default: module.WholeNumbersPathwayMap }))) : null;
const WholeNumbersPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./WholeNumbersPathway').then((module) => ({ default: module.WholeNumbersPathwayLesson }))) : null;
const IntegersPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./IntegersPathway').then((module) => ({ default: module.IntegersPathwayMap }))) : null;
const IntegersPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./IntegersPathway').then((module) => ({ default: module.IntegersPathwayLesson }))) : null;
const ExponentsPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./ExponentsPathway').then((module) => ({ default: module.ExponentsPathwayMap }))) : null;
const ExponentsPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./ExponentsPathway').then((module) => ({ default: module.ExponentsPathwayLesson }))) : null;
const PatternsPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./PatternsPathway').then((module) => ({ default: module.PatternsPathwayMap }))) : null;
const PatternsPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./PatternsPathway').then((module) => ({ default: module.PatternsPathwayLesson }))) : null;
const AlgebraExpressionsPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2AlgebraPathway').then((module) => ({ default: module.AlgebraExpressionsPathwayMap }))) : null;
const AlgebraExpressionsPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2AlgebraPathway').then((module) => ({ default: module.AlgebraExpressionsPathwayLesson }))) : null;
const AlgebraEquationsPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2AlgebraPathway').then((module) => ({ default: module.AlgebraEquationsPathwayMap }))) : null;
const AlgebraEquationsPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2AlgebraPathway').then((module) => ({ default: module.AlgebraEquationsPathwayLesson }))) : null;
const FunctionsPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2GraphsGeometryPathway').then((module) => ({ default: module.FunctionsPathwayMap }))) : null;
const FunctionsPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2GraphsGeometryPathway').then((module) => ({ default: module.FunctionsPathwayLesson }))) : null;
const LinearGraphsPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2GraphsGeometryPathway').then((module) => ({ default: module.LinearGraphsPathwayMap }))) : null;
const LinearGraphsPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2GraphsGeometryPathway').then((module) => ({ default: module.LinearGraphsPathwayLesson }))) : null;
const StraightLinesPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2GraphsGeometryPathway').then((module) => ({ default: module.StraightLinesPathwayMap }))) : null;
const StraightLinesPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term2GraphsGeometryPathway').then((module) => ({ default: module.StraightLinesPathwayLesson }))) : null;
const Shapes2DPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term3GeometryPathway').then((module) => ({ default: module.Shapes2DPathwayMap }))) : null;
const Shapes2DPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term3GeometryPathway').then((module) => ({ default: module.Shapes2DPathwayLesson }))) : null;
const AreaPerimeterPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term3GeometryPathway').then((module) => ({ default: module.AreaPerimeterPathwayMap }))) : null;
const AreaPerimeterPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term3GeometryPathway').then((module) => ({ default: module.AreaPerimeterPathwayLesson }))) : null;
const DataHandlingPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term3DataProbPathway').then((module) => ({ default: module.DataHandlingPathwayMap }))) : null;
const DataHandlingPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term3DataProbPathway').then((module) => ({ default: module.DataHandlingPathwayLesson }))) : null;
const ProbabilityPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term3DataProbPathway').then((module) => ({ default: module.ProbabilityPathwayMap }))) : null;
const ProbabilityPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term3DataProbPathway').then((module) => ({ default: module.ProbabilityPathwayLesson }))) : null;
const Solids3DPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term4SolidsPathway').then((module) => ({ default: module.Solids3DPathwayMap }))) : null;
const Solids3DPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term4SolidsPathway').then((module) => ({ default: module.Solids3DPathwayLesson }))) : null;
const SurfaceVolumePathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term4SolidsPathway').then((module) => ({ default: module.SurfaceVolumePathwayMap }))) : null;
const SurfaceVolumePathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term4SolidsPathway').then((module) => ({ default: module.SurfaceVolumePathwayLesson }))) : null;
const TransformationsPathwayMap = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term4TransformPathway').then((module) => ({ default: module.TransformationsPathwayMap }))) : null;
const TransformationsPathwayLesson = wholeNumbersPreviewEnabled
  ? lazy(() => import('./Term4TransformPathway').then((module) => ({ default: module.TransformationsPathwayLesson }))) : null;
const studioSkillCodes = new Set([
  'G9-NUM-REAL-IRRATIONAL',
  'G9-NUM-WHOLE-HCF-LCM',
  'G9-NUM-RATIO-RATE',
  'G9-NUM-DIRECT-INVERSE-PROPORTION',
  'G9-NUM-FINANCIAL-APPLICATIONS',
]);
const integersSkillCodes = new Set([
  'G9-NUM-INTEGERS-OPERATIONS',
  'G9-NUM-INTEGERS-POWERS-ROOTS',
]);
const exponentsSkillCodes = new Set([
  'G9-EXP-LAWS-EXTENDED',
  'G9-EXP-NEGATIVE-SCI',
  'G9-EXP-SCI-NOTATION-EXTENSION',
]);
const patternsSkillCodes = new Set([
  'G9-PAT-NUMERIC-STRUCTURE',
  'G9-PAT-GEOMETRIC-VISUAL',
  'G9-PAT-GENERAL-RULE',
]);
const term2PathwayRegistry = {
  'ALGEBRAIC-EXPRESSIONS': {
    Map: AlgebraExpressionsPathwayMap,
    Lesson: AlgebraExpressionsPathwayLesson,
    skillCodes: new Set([
      'G9.ALG.LANGUAGE',
      'G9.ALG.LIKE_TERMS',
      'G9.ALG.SUBSTITUTION',
      'G9.ALG.SUBSTITUTE',
      'G9.ALG.DISTRIBUTIVE',
      'G9.ALG.EXPAND.MONOMIAL',
      'G9.ALG.EXPAND.BINOMIAL',
      'G9.ALG.EXPAND.BINOMIAL_SQUARE',
      'G9.ALG.SQUARE.BINOMIAL',
      'G9.ALG.FACTOR.COMMON',
      'G9.ALG.FACTOR.DOTS',
      'G9.ALG.FACTOR.TRINOMIAL',
      'G9.ALG.FRACTIONS.SIMPLIFY',
    ]),
  },
  'ALGEBRAIC-EQUATIONS': {
    Map: AlgebraEquationsPathwayMap,
    Lesson: AlgebraEquationsPathwayLesson,
    skillCodes: new Set([
      'G9.EQN.MULTI_STEP',
      'G9.EQN.LINEAR',
      'G9.EQN.ONE_STEP',
      'G9.EQN.BRACKETS',
      'G9.EQN.FRACTIONS',
      'G9.EQN.ZERO_PRODUCT',
      'G9.EQN.FACTORISED',
      'G9.EQN.EXPONENTIAL',
    ]),
  },
  'FUNCTIONS-RELATIONSHIPS': {
    Map: FunctionsPathwayMap,
    Lesson: FunctionsPathwayLesson,
    skillCodes: new Set([
      'G9.FUNC.INPUT_OUTPUT',
      'G9.FUNC.RULE_FROM_TABLE',
      'G9.FUNC.EQUIVALENT_FORMS',
      'G9-FUNC-EQUIVALENT-FORMS',
    ]),
  },
  'LINEAR-GRAPHS': {
    Map: LinearGraphsPathwayMap,
    Lesson: LinearGraphsPathwayLesson,
    skillCodes: new Set([
      'G9.GRAPH.CARTESIAN',
      'G9.GRAPH.CARTESIAN_PLANE',
      'G9.GRAPH.ORDERED_PAIRS',
      'G9.GRAPH.TABLE_EQUATION',
      'G9.GRAPH.TABLE_FROM_RULE',
      'G9.GRAPH.PLOT_POINTS',
      'G9.GRAPH.GRADIENT',
      'G9.GRAPH.X_INTERCEPT',
      'G9.GRAPH.Y_INTERCEPT',
      'G9.GRAPH.DRAW_LINEAR',
      'G9.GRAPH.LINEAR_DRAW',
      'G9.GRAPH.EQUATION_FROM_GRAPH',
      'G9.GRAPH.COMPARE_LINEAR',
      'G9.GRAPH.RULE_FROM_TABLE',
      'G9.GRAPH.COMPARE_RELATIONSHIPS',
      'G9.GRAPH.REPRESENTATION_TRANSLATE',
    ]),
  },
  'GEOMETRY-OF-STRAIGHT-LINES': {
    Map: StraightLinesPathwayMap,
    Lesson: StraightLinesPathwayLesson,
    skillCodes: new Set([
      'G9-GEOM-LINES-REASONS',
    ]),
  },
  'GEOMETRY-OF-2D-SHAPES': {
    Map: Shapes2DPathwayMap,
    Lesson: Shapes2DPathwayLesson,
    skillCodes: new Set([
      'G9-GEOM-TRIANGLE-EXTERIOR',
    ]),
  },
  'AREA-AND-PERIMETER': {
    Map: AreaPerimeterPathwayMap,
    Lesson: AreaPerimeterPathwayLesson,
    skillCodes: new Set([
      'G9-MEAS-POLYGON-CIRCLE-SCALE',
    ]),
  },
  'DATA-HANDLING': {
    Map: DataHandlingPathwayMap,
    Lesson: DataHandlingPathwayLesson,
    skillCodes: new Set([
      'G9-DATA-DISPERSION-OUTLIERS',
    ]),
  },
  PROBABILITY: {
    Map: ProbabilityPathwayMap,
    Lesson: ProbabilityPathwayLesson,
    skillCodes: new Set([
      'G9-PROB-TWO-WAY-TABLE',
      'G9-PROB-TREE-RELATIVE-FREQ',
    ]),
  },
  'GEOMETRY-OF-3D-OBJECTS': {
    Map: Solids3DPathwayMap,
    Lesson: Solids3DPathwayLesson,
    skillCodes: new Set([
      'G9.3D.PLATONIC_NETS',
    ]),
  },
  'SURFACE-AREA-AND-VOLUME': {
    Map: SurfaceVolumePathwayMap,
    Lesson: SurfaceVolumePathwayLesson,
    skillCodes: new Set([
      'G9.VOL.UNITS_SURFACE_AREA',
      'G9.VOL.VOLUME_SCALING',
    ]),
  },
  'TRANSFORMATION-GEOMETRY': {
    Map: TransformationsPathwayMap,
    Lesson: TransformationsPathwayLesson,
    skillCodes: new Set([
      'G9.TRANS.RIGID_MOTIONS',
      'G9.TRANS.IDENTIFY_RULE',
      'G9.TRANS.ENLARGEMENT_SCALE',
    ]),
  },
} as const;
const term3TopicCodes = new Set([
  'LINEAR-GRAPHS',
  'GEOMETRY-OF-STRAIGHT-LINES',
  'GEOMETRY-OF-2D-SHAPES',
  'AREA-AND-PERIMETER',
  'DATA-HANDLING',
  'PROBABILITY',
]);
const term4TopicCodes = new Set([
  'GEOMETRY-OF-3D-OBJECTS',
  'SURFACE-AREA-AND-VOLUME',
  'TRANSFORMATION-GEOMETRY',
]);
const isWholeNumbersStudioLesson = (skillCode: string) => studioSkillCodes.has(skillCode);

function WorkedExamples({ examples, skillCode, activeIndex, exampleRoute }: { examples: WorkedExample[]; skillCode: string; activeIndex: number; exampleRoute: string }) {
  const example = examples[activeIndex];
  const [visibleStepCount, setVisibleStepCount] = useState(1);
  useEffect(() => setVisibleStepCount(1), [example.title]);
  const previousRoute = activeIndex > 0 ? `${exampleRoute}&example=${activeIndex - 1}` : null;
  const nextRoute = activeIndex < examples.length - 1 ? `${exampleRoute}&example=${activeIndex + 1}` : null;

  return <div className="learning-worked-examples" aria-label="Worked examples">
    <ol className="learning-example-progress" aria-label={`${examples.length} worked examples`}>
      {examples.map((item, index) => <li aria-current={index === activeIndex ? 'step' : undefined} key={`${skillCode}-${item.title}`}><span>{index + 1}</span><span className="sr-only">{item.title}: {item.subtitle}</span></li>)}
      <li className="learning-example-practice"><span aria-hidden="true">✎</span><span className="sr-only">Your turn</span></li>
    </ol>
    <article className="learning-worked-example" key={`${skillCode}-${example.title}`}>
      <p className="learning-eyebrow">{example.title} <span aria-hidden="true">·</span> {example.subtitle}</p>
      <h3><MathText value={example.prompt} /></h3>
      {example.setup ? <p className="learning-example-setup"><MathText value={example.setup} /></p> : null}
      <WorkedExampleVisual example={example} />
      <ol className="learning-example-steps" aria-label={`${example.title} reasoning`}>
        {example.steps.slice(0, visibleStepCount).map((item, index) => <li key={`${example.title}-${item.title}`}><span aria-hidden="true">{index + 1}</span><div><h4>{item.title}</h4><p><MathText value={item.body} /></p></div></li>)}
      </ol>
      {visibleStepCount < example.steps.length ? <button className="learning-secondary" type="button" onClick={() => setVisibleStepCount((count) => Math.min(count + 1, example.steps.length))}>Reveal the next reasoning step</button> : <><p className="learning-example-answer"><strong>Answer</strong><MathText value={example.answer} /></p>{example.keyIdea ? <p className="learning-example-key-idea"><strong>Key idea</strong><MathText value={example.keyIdea} /></p> : null}</>}
      <nav className="learning-example-navigation" aria-label="Worked example navigation">
        {previousRoute ? <Link className="learning-text-link" to={previousRoute}><ArrowLeft size={16} aria-hidden="true" /> Previous example</Link> : <span />}
        {nextRoute ? <Link className="learning-primary" to={nextRoute}>Next example <ArrowRight size={16} aria-hidden="true" /></Link> : <p className="learning-example-ready">You have seen the full pattern. Ready to try it?</p>}
      </nav>
    </article>
  </div>;
}

function ConceptSteps({ items }: { items: ConceptStep[] | undefined }) {
  if (!items?.length) return null;

  return <ol className="learning-concept-steps" aria-label="Building the number system">
    {items.map((item, index) => <li key={item.title} style={{ '--concept-depth': item.depth } as CSSProperties}><span aria-hidden="true">{index + 1}</span><div><h4>{item.title}</h4><p><MathText value={item.body} /></p><p className="learning-concept-example"><strong>Picture it</strong><MathText value={item.example} /></p></div></li>)}
  </ol>;
}

function NumberSetHierarchy({ items }: { items: NonNullable<ReturnType<typeof lessonPresentation>>['numberHierarchy'] }) {
  if (!items?.length) return null;

  return <section className="learning-number-hierarchy" aria-label="How number sets fit together">
    <p className="learning-eyebrow">How the sets fit together</p>
    <ol>{items.map((item) => <li key={item.label} style={{ '--number-set-depth': item.depth } as CSSProperties}><strong>{item.label}</strong>{item.detail ? <span>{item.detail}</span> : null}</li>)}</ol>
  </section>;
}

export function StudentLearningTopicRoute() {
  const topicCode = useParams().topicCode ?? '';
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const topicQuery = useGrade9LearningTopic(topicCode);
  const mapQuery = useGrade9Term1TopicLearningMap(topicCode);
  const videosQuery = useApprovedLearningVideos();
  const [thinkingGuideOpen, setThinkingGuideOpen] = useState(false);
  const moodleGuides = useGrade9MoodleLevelGuides(thinkingGuideOpen);
  const topicTerm = mapQuery.data?.term ?? topicQuery.data?.term ?? (isGrade9Term1TopicCode(topicCode) ? 1 : term4TopicCodes.has(topicCode) ? 4 : term3TopicCodes.has(topicCode) ? 3 : 2);
  const journeyQuery = useGrade9Term1LearningJourney(topicTerm);
  const setContext = useSetGrade9Term1LearningContextMutation();
  const lessonHeading = useRef<HTMLHeadingElement>(null);
  const lessonCode = searchParams.get('lesson');
  const lesson = topicQuery.data?.skills.find((skill) => lessonCode
    ? skill.skillCode === lessonCode
    : location.hash === `#skill-${encodeURIComponent(skill.skillCode)}`);
  const rawStep = searchParams.get('step');
  const sectionId = searchParams.get('section');
  const discovery = searchParams.get('discovery');
  const showReviewedLesson = searchParams.get('legacy') === '1' && !discovery;
  const step = rawStep === 'example' ? 'example' : 'concept';
  const exampleParam = searchParams.get('example');
  const lessonReady = topicQuery.isSuccess && mapQuery.isSuccess && journeyQuery.isSuccess;

  useEffect(() => {
    if (!lessonReady) return;
    window.scrollTo(0, 0);
    if (lesson?.skillCode) lessonHeading.current?.focus({ preventScroll: true });
  }, [topicCode, lesson?.skillCode, rawStep, sectionId, exampleParam, showReviewedLesson, lessonReady]);

  const subtitle = `Grade 9 Mathematics · Term ${topicTerm}`;
  const learningHomeRoute = topicTerm > 1 ? `/dashboard/student/learning?term=${topicTerm}` : '/dashboard/student/learning';
  if (topicQuery.isPending || mapQuery.isPending || journeyQuery.isPending) {
    return <PageShell title="Learning topic" subtitle={subtitle} section="student"><div className="learning-overview" role="status" aria-busy="true"><span className="sr-only">Loading your topic...</span><div className="learning-placeholder" aria-hidden="true" /></div></PageShell>;
  }
  if (topicQuery.isError || mapQuery.isError || journeyQuery.isError) {
    return <PageShell title="Learning topic" subtitle={subtitle} section="student"><ErrorState title="Topic could not be loaded" description="Check your connection and try again." onRetry={() => { void topicQuery.refetch(); void mapQuery.refetch(); void journeyQuery.refetch(); }} /></PageShell>;
  }

  const topic = topicQuery.data;
  const map = mapQuery.data;
  const journey = journeyQuery.data;
  const journeyTopic = journey?.topics.find((item) => item.topicCode === topicCode);
  if (!topic || !journeyTopic || !map) {
    return <PageShell title="Learning topic" subtitle={subtitle} section="student"><div className="learning-overview"><EmptyState title="This topic is not ready yet" description="Reviewed content for this topic is not available." actionLabel="Back to Learning" actionHref={learningHomeRoute} /></div></PageShell>;
  }

  const topicRoute = `/dashboard/student/learning/topic/${encodeURIComponent(topicCode)}`;
  // Opt-in only: the new teaching copy is a review candidate. The existing
  // approved-content RPC and map remain the source of availability.
  const pathwayEnabled = wholeNumbersPreviewEnabled && topicCode === 'WHOLE-NUMBERS';
  const pathwaySkills = topic.skills.filter((skill) => skill.content && studioSkillCodes.has(skill.skillCode)
    && map.skills.some((entry) => entry.skillCode === skill.skillCode && entry.lessonAvailable)).map((skill) => skill.skillCode);
  const integersPathwayEnabled = wholeNumbersPreviewEnabled && topicCode === 'INTEGERS';
  const integersPathwaySkills = topic.skills.filter((skill) => skill.content && integersSkillCodes.has(skill.skillCode)
    && map.skills.some((entry) => entry.skillCode === skill.skillCode && entry.lessonAvailable)).map((skill) => skill.skillCode);
  const exponentsPathwayEnabled = wholeNumbersPreviewEnabled && topicCode === 'EXPONENTS';
  const exponentsPathwaySkills = topic.skills.filter((skill) => skill.content && exponentsSkillCodes.has(skill.skillCode)
    && map.skills.some((entry) => entry.skillCode === skill.skillCode && entry.lessonAvailable)).map((skill) => skill.skillCode);
  const patternsPathwayEnabled = wholeNumbersPreviewEnabled && topicCode === 'NUMERIC-GEOMETRIC-PATTERNS';
  const patternsPathwaySkills = topic.skills.filter((skill) => skill.content && patternsSkillCodes.has(skill.skillCode)
    && map.skills.some((entry) => entry.skillCode === skill.skillCode && entry.lessonAvailable)).map((skill) => skill.skillCode);
  const term2Pathway = wholeNumbersPreviewEnabled && topicCode in term2PathwayRegistry
    ? term2PathwayRegistry[topicCode as keyof typeof term2PathwayRegistry]
    : null;
  const term2PathwaySkills = term2Pathway
    ? topic.skills.filter((skill) => skill.content && term2Pathway.skillCodes.has(skill.skillCode)
      && map.skills.some((entry) => entry.skillCode === skill.skillCode && entry.lessonAvailable)).map((skill) => skill.skillCode)
    : [];

  const nextSkill = map.skills.find((skill) => skill.lessonAvailable && skill.practiceStatus !== 'completed' && topic.skills.some((item) => item.skillCode === skill.skillCode && item.content))
    ?? map.skills.find((skill) => skill.lessonAvailable && topic.skills.some((item) => item.skillCode === skill.skillCode && item.content));
  const recommended = journey?.primary.topicCode === topicCode && journey.primary.action !== 'explore_topic' ? journey.primary : null;
  const completedSkills = map.skills.filter((skill) => skill.practiceStatus === 'completed').length;
  const completionLabel = map.skills.length === 1 ? 'skill completed' : 'skills completed';
  const selectedTopic = journey?.context.selectedTopicCode === topicCode;
  const topicDescription = learnerTopicDescription(topicCode, topic.topicDescription);
  const nextPresentation = nextSkill ? learnerSkillPresentation(topicCode, nextSkill.skillCode, { title: nextSkill.skillName, description: nextSkill.skillDescription }) : null;

  if (lessonCode && !lesson) {
    return <PageShell title={map.topicName} subtitle={subtitle} section="student"><div className="learning-overview"><EmptyState title="This lesson is not available" description="Return to the topic to choose a published lesson." actionLabel="Return to topic" actionHref={topicRoute} /></div></PageShell>;
  }

  if (lesson) {
    const lessonIndex = topic.skills.findIndex((skill) => skill.skillCode === lesson.skillCode);
    const skillVideos = (videosQuery.data ?? []).filter((video) => video.skillCode === lesson.skillCode);
    const authoredExample = lesson.content?.workedExample ?? '';
    const exampleSteps = /\n\s*\d+[.)]\s/.test(authoredExample) ? workedExampleSteps(authoredExample) : [];
    const lessonGroups = groupTopicSkills(topicCode, topic.skills);
    const matchesLesson = (group: (typeof lessonGroups)[number]) => group.skills.some((skill) => skill.skillCode === lesson.skillCode);
    const lessonGroup = lessonGroups.find((group) => group.title === searchParams.get('subtopic') && matchesLesson(group)) ?? lessonGroups.find(matchesLesson);
    const availableLessons = [...new Map(lessonGroups.flatMap((group) => group.skills).filter((skill) => skill.content).map((skill) => [skill.skillCode, skill])).values()];
    const availableIndex = availableLessons.findIndex((skill) => skill.skillCode === lesson.skillCode);
    const previousLesson = availableIndex > 0 ? availableLessons[availableIndex - 1] : null;
    const nextLesson = availableIndex >= 0 ? availableLessons[availableIndex + 1] : null;
    const presentation = showReviewedLesson ? null : lessonPresentation(lesson.skillCode);
    const exampleCount = presentation?.examples?.length ?? 0;
    const requestedExample = Number(exampleParam);
    const activeExampleIndex = Number.isInteger(requestedExample) && requestedExample >= 0 && requestedExample < exampleCount ? requestedExample : 0;
    const lessonParams = new URLSearchParams({ lesson: lesson.skillCode });
    if (lessonGroup) lessonParams.set('subtopic', lessonGroup.title);
    if (showReviewedLesson || (discovery && (pathwayEnabled || integersPathwayEnabled || exponentsPathwayEnabled || patternsPathwayEnabled || term2Pathway))) lessonParams.set('legacy', '1');
    const retentionCheck = searchParams.get('retentionCheck');
    if (retentionCheck) lessonParams.set('retentionCheck', retentionCheck);
    const practiceQuestion = searchParams.get('question');
    if (practiceQuestion) lessonParams.set('question', practiceQuestion);
    const conceptRoute = `${topicRoute}?${lessonParams}`;
    const exampleRoute = `${conceptRoute}&step=example`;
    const practiceParams = new URLSearchParams({ topic: topicCode, skill: lesson.skillCode });
    if (lessonGroup) practiceParams.set('subtopic', lessonGroup.title);
    if (retentionCheck) practiceParams.set('retentionCheck', retentionCheck);
    if (practiceQuestion) practiceParams.set('question', practiceQuestion);
    const practiceRoute = lesson.activityCode ? `/dashboard/student/learning/activity/${encodeURIComponent(lesson.activityCode)}?${practiceParams}` : undefined;
    const studioLesson = !showReviewedLesson && isWholeNumbersStudioLesson(lesson.skillCode);
    const showPathway = pathwayEnabled && lesson.content && pathwaySkills.includes(lesson.skillCode)
      && searchParams.get('legacy') !== '1' && !discovery
      && (sectionId || (!rawStep && !retentionCheck && !practiceQuestion));
    if (showPathway && WholeNumbersPathwayLesson) {
      const legacyParams = new URLSearchParams(lessonParams);
      legacyParams.set('legacy', '1');
      return <PageShell title={map.topicName} subtitle={subtitle} section="student">
        <Suspense fallback={<div role="status">Loading lesson…</div>}>
          <WholeNumbersPathwayLesson key={`${lesson.skillCode}:${sectionId}`} skillCode={lesson.skillCode}
            sectionId={sectionId} topicRoute={topicRoute} availableSkillCodes={pathwaySkills} rawStep={rawStep}
            context={lessonParams} practiceRoute={practiceRoute} legacyRoute={`${topicRoute}?${legacyParams}`} />
        </Suspense>
      </PageShell>;
    }
    const showIntegersPathway = integersPathwayEnabled && lesson.content && integersPathwaySkills.includes(lesson.skillCode)
      && searchParams.get('legacy') !== '1' && !discovery
      && (sectionId || (!rawStep && !retentionCheck && !practiceQuestion));
    if (showIntegersPathway && IntegersPathwayLesson) {
      const legacyParams = new URLSearchParams(lessonParams);
      legacyParams.set('legacy', '1');
      return <PageShell title={map.topicName} subtitle={subtitle} section="student">
        <Suspense fallback={<div role="status">Loading lesson…</div>}>
          <IntegersPathwayLesson key={`${lesson.skillCode}:${sectionId}`} skillCode={lesson.skillCode}
            sectionId={sectionId} topicRoute={topicRoute} availableSkillCodes={integersPathwaySkills} rawStep={rawStep}
            context={lessonParams} practiceRoute={practiceRoute} legacyRoute={`${topicRoute}?${legacyParams}`} />
        </Suspense>
      </PageShell>;
    }
    const showExponentsPathway = exponentsPathwayEnabled && lesson.content && exponentsPathwaySkills.includes(lesson.skillCode)
      && searchParams.get('legacy') !== '1' && !discovery
      && (sectionId || (!rawStep && !retentionCheck && !practiceQuestion));
    if (showExponentsPathway && ExponentsPathwayLesson) {
      const legacyParams = new URLSearchParams(lessonParams);
      legacyParams.set('legacy', '1');
      return <PageShell title={map.topicName} subtitle={subtitle} section="student">
        <Suspense fallback={<div role="status">Loading lesson…</div>}>
          <ExponentsPathwayLesson key={`${lesson.skillCode}:${sectionId}`} skillCode={lesson.skillCode}
            sectionId={sectionId} topicRoute={topicRoute} availableSkillCodes={exponentsPathwaySkills} rawStep={rawStep}
            context={lessonParams} practiceRoute={practiceRoute} legacyRoute={`${topicRoute}?${legacyParams}`} />
        </Suspense>
      </PageShell>;
    }
    const showPatternsPathway = patternsPathwayEnabled && lesson.content && patternsPathwaySkills.includes(lesson.skillCode)
      && searchParams.get('legacy') !== '1' && !discovery
      && (sectionId || (!rawStep && !retentionCheck && !practiceQuestion));
    if (showPatternsPathway && PatternsPathwayLesson) {
      const legacyParams = new URLSearchParams(lessonParams);
      legacyParams.set('legacy', '1');
      return <PageShell title={map.topicName} subtitle={subtitle} section="student">
        <Suspense fallback={<div role="status">Loading lesson…</div>}>
          <PatternsPathwayLesson key={`${lesson.skillCode}:${sectionId}`} skillCode={lesson.skillCode}
            sectionId={sectionId} topicRoute={topicRoute} availableSkillCodes={patternsPathwaySkills} rawStep={rawStep}
            context={lessonParams} practiceRoute={practiceRoute} legacyRoute={`${topicRoute}?${legacyParams}`} />
        </Suspense>
      </PageShell>;
    }
    const showTerm2Pathway = Boolean(term2Pathway) && lesson.content && term2PathwaySkills.includes(lesson.skillCode)
      && searchParams.get('legacy') !== '1' && !discovery
      && (sectionId || (!rawStep && !retentionCheck && !practiceQuestion));
    if (showTerm2Pathway && term2Pathway?.Lesson) {
      const Term2Lesson = term2Pathway.Lesson;
      const legacyParams = new URLSearchParams(lessonParams);
      legacyParams.set('legacy', '1');
      return <PageShell title={map.topicName} subtitle={subtitle} section="student">
        <Suspense fallback={<div role="status">Loading lesson…</div>}>
          <Term2Lesson key={`${lesson.skillCode}:${sectionId}`} skillCode={lesson.skillCode}
            sectionId={sectionId} topicRoute={topicRoute} availableSkillCodes={term2PathwaySkills} rawStep={rawStep}
            context={lessonParams} practiceRoute={practiceRoute} legacyRoute={`${topicRoute}?${legacyParams}`} />
        </Suspense>
      </PageShell>;
    }


    const reviewedParams = new URLSearchParams(lessonParams);
    reviewedParams.set('legacy', '1');
    if (step === 'example') reviewedParams.set('step', 'example');
    return <PageShell title={presentation?.learnerTitle ?? (showReviewedLesson ? lesson.content?.title : null) ?? lesson.skillName} subtitle={`${map.topicName} · Lesson ${availableIndex >= 0 ? availableIndex + 1 : lessonIndex + 1} of ${availableIndex >= 0 ? availableLessons.length : topic.skills.length}`} section="student">
      <div className="learning-overview learning-lesson studio-reading">
        <Link className="learning-text-link" to={topicRoute}><ArrowLeft size={16} aria-hidden="true" /> {map.topicName}</Link>
        {lessonGroup && lessonGroup.title !== 'Lessons' ? <p className="learning-muted">Subtopic: {lessonGroup.title}</p> : null}
        <LessonSteps stage={step} conceptRoute={conceptRoute} exampleRoute={exampleRoute} practiceRoute={practiceRoute} />
        {lesson.content && (studioLesson || presentation) ? <Link className="learning-text-link" to={`${topicRoute}?${reviewedParams}`}>Reviewed lesson and resources</Link> : null}
        {lesson.content ? <>
          <section className={`learning-reading${step === 'concept' && studioLesson ? ' learning-reading-studio' : ''}`} aria-labelledby="lesson-content-heading">
            <p className="learning-eyebrow">{step === 'concept' ? 'The idea' : 'See it'}</p>
            <h2 id="lesson-content-heading" className={step === 'concept' && studioLesson ? 'sr-only' : undefined} ref={lessonHeading} tabIndex={-1}>{step === 'concept' ? presentation?.learnerTitle ?? lesson.content.title : presentation?.examples?.length ? 'Worked examples' : 'Worked example'}</h2>
            {step === 'concept' && studioLesson ? <Suspense fallback={<p role="status">Preparing your interactive maths studio…</p>}><WholeNumbersStudio skillCode={lesson.skillCode} discovery={discovery} lessonRoute={conceptRoute} practiceRoute={practiceRoute} /></Suspense> : step === 'concept' ? <>
              {presentation?.learnerSummary ? <p className="learning-lesson-objective"><MathText value={presentation.learnerSummary} /></p> : lesson.content.learningObjective ? <p className="learning-lesson-objective"><MathText value={lesson.content.learningObjective} /></p> : null}
              {presentation?.hook ? <aside className="learning-lesson-hook"><h3>{presentation.hook.title}</h3><p><MathText value={presentation.hook.body} /></p></aside> : null}
              {presentation?.idea ? <><h3 className="learning-idea-heading">{presentation.idea.title}</h3><p className="learning-lesson-copy"><MathText value={presentation.idea.body} /></p><ConceptSteps items={presentation.conceptSteps} />{lesson.skillCode === 'G9-NUM-REAL-IRRATIONAL' ? <NumberFamiliesExplorer /> : <NumberSetHierarchy items={presentation.numberHierarchy} />}</> : <p className="learning-lesson-copy"><MathText value={lesson.content.explanation} /></p>}
            </> : <>
              {presentation?.examples?.length ? <WorkedExamples activeIndex={activeExampleIndex} exampleRoute={exampleRoute} examples={presentation.examples} skillCode={lesson.skillCode} /> : <div className="learning-worked-example">{exampleSteps.length ? <ol aria-label="Worked example reasoning">{exampleSteps.map((exampleStep, index) => <li key={index}><MathText value={exampleStep} /></li>)}</ol> : <p><MathText value={lesson.content.workedExample} /></p>}</div>}
              {lesson.content.commonMisconception ? <aside className="learning-useful-check"><h3>A useful check</h3><p><MathText value={lesson.content.commonMisconception} /></p></aside> : null}
            </>}
          </section>
          <details className="learning-lesson-resources">
            <summary>Videos & resources <ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="learning-resource-list">
              {lesson.content.videoUrl ? <a className="learning-text-link" href={lesson.content.videoUrl} target="_blank" rel="noreferrer">Watch the reviewed lesson <ExternalLink size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a> : null}
              {skillVideos.map((video) => <div key={video.resourceCode}><a className="learning-text-link" href={video.youtubeUrl} target="_blank" rel="noreferrer">{video.title}<ExternalLink size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a><p className="learning-muted">{video.channelName}</p></div>)}
              {videosQuery.isPending ? <p role="status">Loading videos...</p> : videosQuery.isError ? <p className="learning-muted">Optional videos could not be loaded. <button className="learning-text-link" type="button" onClick={() => { void videosQuery.refetch(); }}>Try again</button></p> : !lesson.content.videoUrl && !skillVideos.length ? <p className="learning-muted">No additional videos for this lesson.</p> : null}
              {lesson.content.worksheetUrl ? <div><a className="learning-text-link" href={lesson.content.worksheetUrl} target="_blank" rel="noreferrer">Open permitted worksheet <ExternalLink size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a><p className="learning-muted">{lesson.content.worksheetPermissionNote}</p></div> : null}
            </div>
          </details>
          <nav className="learning-lesson-footer" aria-label="Lesson navigation">
            <Link className="learning-text-link" to={step === 'example' ? conceptRoute : topicRoute}><ArrowLeft size={16} aria-hidden="true" />{step === 'example' ? 'Back to the idea' : 'Topic overview'}</Link>
            {step === 'concept' ? <Link className="learning-primary" to={`${exampleRoute}&example=0`}>See examples <ArrowRight size={16} aria-hidden="true" /></Link>
              : presentation?.examples?.length && activeExampleIndex < presentation.examples.length - 1 ? <Link className="learning-primary" to={`${exampleRoute}&example=${activeExampleIndex + 1}`}>Next example <ArrowRight size={16} aria-hidden="true" /></Link>
                : practiceRoute ? <Link className="learning-primary" to={practiceRoute}>Move up a level <ArrowRight size={16} aria-hidden="true" /></Link>
                : <div><p className="learning-muted">Practice is awaiting publication.</p><Link className="learning-text-link" to={topicRoute}>Return to topic <ArrowRight size={16} aria-hidden="true" /></Link></div>}
          </nav>
          {previousLesson || nextLesson ? <nav className="learning-lesson-neighbours" aria-label="Other lessons">
            {previousLesson ? <Link className="learning-text-link" to={`${topicRoute}?${new URLSearchParams({ lesson: previousLesson.skillCode })}`}><ArrowLeft size={16} aria-hidden="true" /> Previous: {previousLesson.skillName}</Link> : <span />}
            {nextLesson ? <Link className="learning-text-link" to={`${topicRoute}?${new URLSearchParams({ lesson: nextLesson.skillCode })}`}>Next: {nextLesson.skillName} <ArrowRight size={16} aria-hidden="true" /></Link> : null}
          </nav> : null}
        </> : <div><h2 ref={lessonHeading} tabIndex={-1}>This lesson is being reviewed</h2><p className="learning-muted learning-notice">The explanation will appear when it has been approved.</p>{practiceRoute ? <Link className="learning-primary" to={practiceRoute}>Open available practice <ArrowRight size={16} aria-hidden="true" /></Link> : null}</div>}
      </div>
    </PageShell>;
  }

  return <PageShell title={map.topicName} subtitle={subtitle} section="student">
    <div className="learning-overview studio-topic">
      <Link className="learning-text-link" to={learningHomeRoute}><ArrowLeft size={16} aria-hidden="true" /> All learning topics</Link>
      <div className="studio-topic-lead">
      <section className="learning-topic-intro" aria-labelledby="topic-overview-heading">
        <div>
          <h2 id="topic-overview-heading">Topic progress</h2>
          {topicDescription && <p className="learning-description">{topicDescription}</p>}
          {map.skills.length > 0 && <>
            <p className="learning-topic-completion"><strong>{completedSkills} / {map.skills.length}</strong> {completionLabel}</p>
            <progress max={map.skills.length} value={completedSkills} aria-label={`${completedSkills} of ${map.skills.length} ${completionLabel}`} />
          </>}
          <p className="learning-muted learning-topic-evidence">Practice helps you build each skill. <strong>Assessments confirm mastery.</strong>{journeyTopic.status === 'mastered' ? ' This topic has been mastered.' : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link className="learning-text-link" to={'/dashboard/student/learning/practice?' + new URLSearchParams({ topic: topicCode })}>
            Practise this topic <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <button className="learning-secondary" type="button" disabled={setContext.isPending || selectedTopic} onClick={() => setContext.mutate({ topicCode })}>{setContext.isPending ? 'Saving focus...' : selectedTopic ? 'This is my current topic' : 'Make this my current topic'}</button>
        </div>
        {setContext.isError ? <p className="learning-error" role="alert">Your current topic could not be saved. Please try again.</p> : null}
      </section>
      {recommended ? <section className="learning-topic-next" aria-label="Recommended next action"><p className="learning-eyebrow">Up next</p><h2>{recommended.title}</h2><p className="learning-muted">{recommended.description}</p><Link className="learning-primary" to={recommended.route}>{recommended.action === 'resume_assessment' ? 'Resume assessment' : recommended.action === 'start_baseline' ? 'Start your baseline' : recommended.action === 'start_endline' ? 'Start your endline' : recommended.action === 'start_mastery_challenge' ? 'Open mastery challenge' : 'Continue lesson'}<ArrowRight size={16} aria-hidden="true" /></Link></section>
        : nextSkill && nextPresentation ? <section className="learning-topic-next" aria-label="Next lesson"><p className="learning-eyebrow">{completedSkills === map.skills.length ? 'Revisit a lesson' : 'Up next'}</p><h2>{nextPresentation.title}</h2><p className="learning-muted">{nextPresentation.description}</p><Link className="learning-primary" to={`${topicRoute}?${new URLSearchParams({ lesson: nextSkill.skillCode })}`}>{completedSkills === map.skills.length ? 'Review lesson' : 'Continue lesson'}<ArrowRight size={16} aria-hidden="true" /></Link></section> : null}
      </div>
      {pathwayEnabled && WholeNumbersPathwayMap && pathwaySkills.length > 0 ? <Suspense fallback={<div role="status">Loading roadmap…</div>}>
        <WholeNumbersPathwayMap topicRoute={topicRoute} availableSkillCodes={pathwaySkills} map={map} journey={journey} topic={journeyTopic} />
      </Suspense> : integersPathwayEnabled && IntegersPathwayMap && integersPathwaySkills.length > 0 ? <Suspense fallback={<div role="status">Loading roadmap…</div>}>
        <IntegersPathwayMap topicRoute={topicRoute} availableSkillCodes={integersPathwaySkills} map={map} journey={journey} topic={journeyTopic} />
      </Suspense> : exponentsPathwayEnabled && ExponentsPathwayMap && exponentsPathwaySkills.length > 0 ? <Suspense fallback={<div role="status">Loading roadmap…</div>}>
        <ExponentsPathwayMap topicRoute={topicRoute} availableSkillCodes={exponentsPathwaySkills} map={map} journey={journey} topic={journeyTopic} />
      </Suspense> : patternsPathwayEnabled && PatternsPathwayMap && patternsPathwaySkills.length > 0 ? <Suspense fallback={<div role="status">Loading roadmap…</div>}>
        <PatternsPathwayMap topicRoute={topicRoute} availableSkillCodes={patternsPathwaySkills} map={map} journey={journey} topic={journeyTopic} />
      </Suspense> : term2Pathway?.Map && term2PathwaySkills.length > 0 ? <Suspense fallback={<div role="status">Loading roadmap…</div>}>
        <term2Pathway.Map topicRoute={topicRoute} availableSkillCodes={term2PathwaySkills} map={map} journey={journey} topic={journeyTopic} />
      </Suspense> : <TopicLearningMap map={map} journey={journey} topic={journeyTopic} />}
      {grade9YearPlan.some((item) => item.topicCode === topicCode) ? (
        <section className="learning-lesson-resources" aria-label="Level 1 to 4 thinking guide">
          <button
            type="button"
            className="flex min-h-[48px] w-full items-center gap-2 text-left font-semibold"
            aria-expanded={thinkingGuideOpen}
            onClick={() => setThinkingGuideOpen((open) => !open)}
          >
            <span>Level 1–4 thinking guide{GRADE9_DIAGRAM_TOPICS.has(topicCode) ? ' & diagram' : ''}</span>
            <ChevronDown size={16} className="ml-auto" aria-hidden="true" />
          </button>
          {thinkingGuideOpen ? (
            <div className="pt-2">
              <Suspense fallback={<p role="status" className="learning-muted">Loading Level 1–4 thinking guide…</p>}>
                <CognitiveLevelGuide
                  topicCode={topicCode}
                  moodleState={moodleGuides
                    ? moodleGuides.state === 'error'
                      ? { state: 'error', retry: () => void moodleGuides.retry() }
                      : moodleGuides
                    : null}
                />
              </Suspense>
            </div>
          ) : null}
        </section>
      ) : null}
      {!topic.skills.length ? <div className="learning-empty"><h2>Learning content is being reviewed</h2><p className="learning-muted learning-notice">Lessons and practice will appear when approved content is published.</p></div> : null}
    </div>
  </PageShell>;
}
