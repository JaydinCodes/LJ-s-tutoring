import generatedCoverage from './grade9PathwayCoverage.generated.json';

type PathwayCoverage = { sections: number; examples: number; application: number; visual: boolean };

const coverage: ReadonlyMap<string, PathwayCoverage> = new Map(Object.entries(generatedCoverage));

export function authoredPathwayCoverage(skillCode: string) {
  return coverage.get(skillCode);
}
