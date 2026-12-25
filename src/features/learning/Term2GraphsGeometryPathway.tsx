import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import {
  FunctionsDiscoveryVisual,
  GraphsDiscoveryVisual,
  StraightLinesDiscoveryVisual,
} from './Term2GraphsGeometryVisuals';
import {
  FUNCTIONS_SECTIONS,
  FUNCTIONS_TOPIC,
  LINEAR_GRAPHS_SECTIONS,
  LINEAR_GRAPHS_TOPIC,
  STRAIGHT_LINES_SECTIONS,
  STRAIGHT_LINES_TOPIC,
} from './term2GraphsGeometryContent';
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

export function FunctionsPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Functions and Relationships"
      headingId="fn-map-heading"
      subtitle="3 visual formula-first sections across flow diagrams, tables, and equivalent representations."
      topicCode={FUNCTIONS_TOPIC}
      sections={FUNCTIONS_SECTIONS}
      {...props}
    />
  );
}

export function FunctionsPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={FUNCTIONS_TOPIC}
      topicLabel="Functions and relationships"
      sections={FUNCTIONS_SECTIONS}
      renderVisual={(kind) => <FunctionsDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}

export function LinearGraphsPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Graphs"
      headingId="gr-map-heading"
      subtitle="4 visual formula-first sections covering plotting, gradient, intercepts, and line equations."
      topicCode={LINEAR_GRAPHS_TOPIC}
      sections={LINEAR_GRAPHS_SECTIONS}
      {...props}
    />
  );
}

export function LinearGraphsPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={LINEAR_GRAPHS_TOPIC}
      topicLabel="Graphs"
      sections={LINEAR_GRAPHS_SECTIONS}
      renderVisual={(kind) => <GraphsDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}

export function StraightLinesPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Geometry of Straight Lines"
      headingId="gl-map-heading"
      subtitle="3 visual formula-first sections covering intersecting lines, F·Z·U parallel rules, and formal proofs."
      topicCode={STRAIGHT_LINES_TOPIC}
      sections={STRAIGHT_LINES_SECTIONS}
      {...props}
    />
  );
}

export function StraightLinesPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={STRAIGHT_LINES_TOPIC}
      topicLabel="Geometry of straight lines"
      sections={STRAIGHT_LINES_SECTIONS}
      renderVisual={(kind) => <StraightLinesDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}
