import { FormulaPathwayLesson, FormulaPathwayMap } from './FormulaPathway';
import {
  SOLIDS_3D_SECTIONS,
  SOLIDS_3D_TOPIC,
  SURFACE_VOLUME_SECTIONS,
  SURFACE_VOLUME_TOPIC,
} from './term4SolidsContent';
import { Solids3DDiscoveryVisual, SurfaceVolumeDiscoveryVisual } from './Term4SolidsVisuals';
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

export function Solids3DPathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Geometry of 3D Objects"
      headingId="t4-3d-map-heading"
      subtitle="3 interactive 3D Canvas sections covering Platonic solids, curved surfaces, and hinged folding nets."
      topicCode={SOLIDS_3D_TOPIC}
      sections={SOLIDS_3D_SECTIONS}
      {...props}
    />
  );
}

export function Solids3DPathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={SOLIDS_3D_TOPIC}
      topicLabel="Geometry of 3D objects"
      sections={SOLIDS_3D_SECTIONS}
      renderVisual={(kind) => <Solids3DDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}

export function SurfaceVolumePathwayMap(props: MapProps) {
  return (
    <FormulaPathwayMap
      heading="Explore Surface Area and Volume"
      headingId="t4-sv-map-heading"
      subtitle="4 interactive 3D Canvas and Chart.js sections covering SI units, surface area nets, volume, and 3D scaling."
      topicCode={SURFACE_VOLUME_TOPIC}
      sections={SURFACE_VOLUME_SECTIONS}
      {...props}
    />
  );
}

export function SurfaceVolumePathwayLesson(props: LessonProps) {
  return (
    <FormulaPathwayLesson
      topicCode={SURFACE_VOLUME_TOPIC}
      topicLabel="Surface area and volume of 3D objects"
      sections={SURFACE_VOLUME_SECTIONS}
      renderVisual={(kind) => <SurfaceVolumeDiscoveryVisual kind={kind} />}
      {...props}
    />
  );
}
