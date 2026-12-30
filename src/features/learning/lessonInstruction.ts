export type NotationEntry = {
  term: string;
  meaning: string;
};

export type LessonInstructionBlock =
  | { kind: 'concept'; title: string; body: string }
  | { kind: 'prerequisite'; prompt: string; explanation: string }
  | { kind: 'notation'; title: string; entries: readonly NotationEntry[] }
  | { kind: 'formula'; symbols: readonly NotationEntry[]; conditions: string; units?: string }
  | { kind: 'illustration'; prompt: string }
  | { kind: 'misconception'; title: string; example: string; counterexample: string };

export type TransferActivity = {
  title: string;
  scenario: string;
  tasks: readonly string[];
  reasoning: readonly string[];
};

export type LessonInstruction = {
  discover: readonly LessonInstructionBlock[];
  practiceFocus: string;
  apply: TransferActivity;
  summary: readonly string[];
};

export type ConceptTeaching = {
  prerequisite: string;
  reasoning: string;
  notation: string;
  conditions: string;
  misconception: string;
  check: { prompt: string; solution: string };
};
