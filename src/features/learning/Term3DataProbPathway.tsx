import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import { DataHandlingDiscoveryVisual, ProbabilityDiscoveryVisual } from './Term3DataProbVisuals';
import {
  DATA_HANDLING_SECTIONS,
  DATA_HANDLING_TOPIC,
  PROBABILITY_SECTIONS,
  PROBABILITY_TOPIC,
} from './term3DataProbContent';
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

export function DataHandlingPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Data Handling"
      headingId="t3-dh-map-heading"
      subtitle="Organise data, compare statistics and read graphs critically."
      topicCode={DATA_HANDLING_TOPIC}
      sections={DATA_HANDLING_SECTIONS}
      {...props}
    />
  );
}

export function DataHandlingPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={DATA_HANDLING_TOPIC}
      topicLabel="Data handling"
      sections={DATA_HANDLING_SECTIONS}
      renderVisual={(kind) => <DataHandlingDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}

export function ProbabilityPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Probability"
      headingId="t3-pr-map-heading"
      subtitle="List outcomes, use two-way tables and compare predictions with trials."
      topicCode={PROBABILITY_TOPIC}
      sections={PROBABILITY_SECTIONS}
      {...props}
    />
  );
}

export function ProbabilityPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={PROBABILITY_TOPIC}
      topicLabel="Probability"
      sections={PROBABILITY_SECTIONS}
      renderVisual={(kind) => <ProbabilityDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}
