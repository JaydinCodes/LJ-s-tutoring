import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import { AlgEqnDiscoveryVisual, AlgExprDiscoveryVisual } from './Term2AlgebraVisuals';
import { ALG_EXPR_SECTIONS, ALG_EXPR_TOPIC } from './term2AlgebraExpressionsContent';
import { ALG_EQN_SECTIONS, ALG_EQN_TOPIC } from './term2AlgebraEquationsContent';
import type { LearningJourney, LearningJourneyTopic, TopicLearningMap } from './studentLearningRepository';

type MapProps = {
  topicRoute: string;
  availableSkillCodes: readonly string[];
  map?: TopicLearningMap;
  journey?: LearningJourney;
  topic?: LearningJourneyTopic | null;
};

type LessonProps = {
  skillCode: string;
  sectionId: string | null;
  topicRoute: string;
  availableSkillCodes: readonly string[];
  rawStep: string | null;
  practiceRoute?: string;
  context: URLSearchParams;
  legacyRoute: string;
};

export function AlgebraExpressionsPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Algebraic Expressions"
      headingId="ae-map-heading"
      subtitle="11 visual formula-first sections from algebraic language to factorisation and fractions."
      topicCode={ALG_EXPR_TOPIC}
      sections={ALG_EXPR_SECTIONS}
      {...props}
    />
  );
}

export function AlgebraExpressionsPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={ALG_EXPR_TOPIC}
      topicLabel="Algebraic expressions"
      sections={ALG_EXPR_SECTIONS}
      renderVisual={(kind) => <AlgExprDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}

export function AlgebraEquationsPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Algebraic Equations"
      headingId="eq-map-heading"
      subtitle="6 visual formula-first sections covering balances, fractions, quadratics, and exponential equations."
      topicCode={ALG_EQN_TOPIC}
      sections={ALG_EQN_SECTIONS}
      {...props}
    />
  );
}

export function AlgebraEquationsPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={ALG_EQN_TOPIC}
      topicLabel="Algebraic equations"
      sections={ALG_EQN_SECTIONS}
      renderVisual={(kind) => <AlgEqnDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}
