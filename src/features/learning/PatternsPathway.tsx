import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import { PatternDiscoveryVisual } from './PatternsVisuals';
import { PATTERNS_SECTIONS, PATTERNS_TOPIC } from './patternsPathwayContent';
import type { LearningJourney, LearningJourneyTopic, TopicLearningMap } from './studentLearningRepository';

export function PatternsPathwayMap({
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
  return (
    <FormulaPathwayMap
      heading="Explore Numeric and Geometric Patterns"
      headingId="pat-map-heading"
      subtitle="3 visual formula-first sections across the three assessed skills."
      topicCode={PATTERNS_TOPIC}
      sections={PATTERNS_SECTIONS}
      topicRoute={topicRoute}
      availableSkillCodes={availableSkillCodes}
      map={map}
      journey={journey}
      topic={topic}
    />
  );
}

export function PatternsPathwayLesson({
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
  return (
    <FormulaPathwayLesson
      topicCode={PATTERNS_TOPIC}
      topicLabel="Numeric and geometric patterns"
      sections={PATTERNS_SECTIONS}
      renderVisual={(kind) => <PatternDiscoveryVisual kind={kind} />}
      skillCode={skillCode}
      sectionId={sectionId}
      topicRoute={topicRoute}
      availableSkillCodes={availableSkillCodes}
      rawStep={rawStep}
      practiceRoute={practiceRoute}
      context={context}
      legacyRoute={legacyRoute}
    />
  );
}
