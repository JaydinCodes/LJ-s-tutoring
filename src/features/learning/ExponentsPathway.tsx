import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import { ExponentDiscoveryVisual } from './ExponentsVisuals';
import { EXPONENTS_SECTIONS, EXPONENTS_TOPIC } from './exponentsPathwayContent';
import type { LearningJourney, LearningJourneyTopic, TopicLearningMap } from './studentLearningRepository';

export function ExponentsPathwayMap({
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
      heading="Explore Exponents"
      headingId="exp-map-heading"
      subtitle="4 visual formula-first sections across the three assessed skills."
      topicCode={EXPONENTS_TOPIC}
      sections={EXPONENTS_SECTIONS}
      topicRoute={topicRoute}
      availableSkillCodes={availableSkillCodes}
      map={map}
      journey={journey}
      topic={topic}
    />
  );
}

export function ExponentsPathwayLesson({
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
      topicCode={EXPONENTS_TOPIC}
      topicLabel="Exponents"
      sections={EXPONENTS_SECTIONS}
      renderVisual={(kind) => <ExponentDiscoveryVisual kind={kind} />}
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
