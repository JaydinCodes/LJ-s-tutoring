import { INTEGERS_SECTIONS } from '../learning/integersPathwayContent';
import { EXPONENTS_SECTIONS } from '../learning/exponentsPathwayContent';
import { PATTERNS_SECTIONS } from '../learning/patternsPathwayContent';
import { ALG_EQN_SECTIONS } from '../learning/term2AlgebraEquationsContent';
import { ALG_EXPR_SECTIONS } from '../learning/term2AlgebraExpressionsContent';
import { FUNCTIONS_SECTIONS, LINEAR_GRAPHS_SECTIONS, STRAIGHT_LINES_SECTIONS } from '../learning/term2GraphsGeometryContent';
import { DATA_HANDLING_SECTIONS, PROBABILITY_SECTIONS } from '../learning/term3DataProbContent';
import { AREA_PERIMETER_SECTIONS, SHAPES_2D_SECTIONS } from '../learning/term3GeometryContent';
import { SOLIDS_3D_SECTIONS, SURFACE_VOLUME_SECTIONS } from '../learning/term4SolidsContent';
import { TRANSFORM_SECTIONS } from '../learning/term4TransformContent';
import { WHOLE_NUMBERS_SECTIONS } from '../learning/wholeNumbersPathwayContent';
import { wholeNumbersPathwayPractice } from '../learning/wholeNumbersPathwayPractice';

type PathwayCoverage = { sections: number; examples: number; application: number; visual: boolean };
type CoverageSection = {
  skillCode: string; aliasSkillCodes?: readonly string[]; visual: string;
  examples: readonly unknown[]; extensionExamples?: readonly unknown[];
  application?: unknown; instruction?: unknown; practicalActivity?: unknown;
};

const sections: readonly CoverageSection[] = [
  ...INTEGERS_SECTIONS, ...EXPONENTS_SECTIONS, ...PATTERNS_SECTIONS,
  ...ALG_EQN_SECTIONS, ...ALG_EXPR_SECTIONS, ...FUNCTIONS_SECTIONS,
  ...LINEAR_GRAPHS_SECTIONS, ...STRAIGHT_LINES_SECTIONS, ...DATA_HANDLING_SECTIONS,
  ...PROBABILITY_SECTIONS, ...AREA_PERIMETER_SECTIONS, ...SHAPES_2D_SECTIONS,
  ...SOLIDS_3D_SECTIONS, ...SURFACE_VOLUME_SECTIONS, ...TRANSFORM_SECTIONS,
  ...WHOLE_NUMBERS_SECTIONS.map((section) => ({ ...section, application: wholeNumbersPathwayPractice[section.id]?.application })),
];

const coverage = new Map<string, PathwayCoverage>();
for (const section of sections) {
  for (const code of new Set([section.skillCode, ...(section.aliasSkillCodes ?? [])])) {
    const current = coverage.get(code) ?? { sections: 0, examples: 0, application: 0, visual: false };
    coverage.set(code, {
      sections: current.sections + 1,
      examples: current.examples + section.examples.length + (section.extensionExamples?.length ?? 0),
      application: current.application + Number(Boolean(section.application))
        + Number(Boolean(section.instruction)) + Number(Boolean(section.practicalActivity)),
      visual: current.visual || Boolean(section.visual),
    });
  }
}

export function authoredPathwayCoverage(skillCode: string) {
  return coverage.get(skillCode);
}
