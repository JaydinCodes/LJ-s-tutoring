import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import { AreaPerimeterDiscoveryVisual, Shapes2DDiscoveryVisual } from './Term3GeometryVisuals';
import {
  AREA_PERIMETER_SECTIONS,
  AREA_PERIMETER_TOPIC,
  SHAPES_2D_SECTIONS,
  SHAPES_2D_TOPIC,
} from './term3GeometryContent';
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

export function Shapes2DPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Geometry of 2D Shapes"
      headingId="t3-2d-map-heading"
      subtitle="7 interactive Mafs geometry sections across triangles, quadrilaterals, congruence, and similarity."
      topicCode={SHAPES_2D_TOPIC}
      sections={SHAPES_2D_SECTIONS}
      {...props}
    />
  );
}

export function Shapes2DPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={SHAPES_2D_TOPIC}
      topicLabel="Geometry of 2D shapes"
      sections={SHAPES_2D_SECTIONS}
      renderVisual={(kind) => <Shapes2DDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}

export function AreaPerimeterPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Area and Perimeter"
      headingId="t3-ap-map-heading"
      subtitle="4 interactive Mafs measurement sections covering SI area units, polygons, circles, and dimensional scaling."
      topicCode={AREA_PERIMETER_TOPIC}
      sections={AREA_PERIMETER_SECTIONS}
      {...props}
    />
  );
}

export function AreaPerimeterPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={AREA_PERIMETER_TOPIC}
      topicLabel="Area and perimeter"
      sections={AREA_PERIMETER_SECTIONS}
      renderVisual={(kind) => <AreaPerimeterDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}
