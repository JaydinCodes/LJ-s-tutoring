import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import { TRANSFORM_SECTIONS, TRANSFORM_TOPIC } from './term4TransformContent';
import { TransformDiscoveryVisual } from './Term4TransformVisuals';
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

export function TransformationsPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Transformation Geometry"
      headingId="t4-tr-map-heading"
      subtitle="6 interactive Mafs coordinate boards covering reflections, translations, rotations, rule identification, and enlargements."
      topicCode={TRANSFORM_TOPIC}
      sections={TRANSFORM_SECTIONS}
      {...props}
    />
  );
}

export function TransformationsPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={TRANSFORM_TOPIC}
      topicLabel="Transformation geometry"
      sections={TRANSFORM_SECTIONS}
      renderVisual={(kind) => <TransformDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}
