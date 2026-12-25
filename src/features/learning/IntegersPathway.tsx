import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import { IntegerDiscoveryVisual } from './IntegersVisuals';
import { INTEGERS_SECTIONS, INTEGERS_TOPIC } from './integersPathwayContent';
import type { LearningJourney, LearningJourneyTopic, TopicLearningMap } from './studentLearningRepository';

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
  return (
    <FormulaPathwayMap
      heading="Explore Integers"
      headingId="int-map-heading"
      subtitle="4 visual formula-first sections across the two assessed skills."
      topicCode={INTEGERS_TOPIC}
      sections={INTEGERS_SECTIONS}
      topicRoute={topicRoute}
      availableSkillCodes={availableSkillCodes}
      map={map}
      journey={journey}
      topic={topic}
    />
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
  return (
    <FormulaPathwayLesson
      topicCode={INTEGERS_TOPIC}
      topicLabel="Integers"
      sections={INTEGERS_SECTIONS}
      renderVisual={(kind) => <IntegerDiscoveryVisual kind={kind} />}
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
