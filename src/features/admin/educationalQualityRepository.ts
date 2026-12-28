import { jsonArray, jsonObject } from '../../lib/schema/json';
import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';

export type QualityMeasure = {
  status: 'empty' | 'insufficient' | 'available';
  value: number | null;
  learners: number | null;
  observations: number | null;
};

export const measureLabels = {
  independent: 'Independent accuracy',
  first: 'First-attempt accuracy',
  hints: 'Hint use',
  unanswered: 'Inactive unanswered slots',
  unfinishedActivity: 'Unfinished learning activities',
  afterInstruction: 'Change after guided work',
  transfer: 'Independent L4 accuracy',
  baseline: 'Topic baseline mark',
  endline: 'Endline and challenge mark',
  retention: 'Independent retention pass rate',
  remediation: 'Emerging or developing',
} as const;

export type QualitySkill = {
  code: string;
  title: string;
  topicCode: string;
  theory: string;
  objective: boolean;
  workedExample: boolean;
  misconceptionNote: boolean;
  guided: number;
  diagram: boolean;
  practice: number;
  application: number;
  formats: number;
  duplicatePrompts: number;
  cognitive: [number, number, number, number];
  pendingQuestions: number;
  missingPrerequisites: number;
  baselineForms: number;
  endlineForms: number;
  measures: Record<keyof typeof measureLabels, QualityMeasure>;
  misconceptions: Array<{ code: string; name: string; learners: number }>;
};

export const questionSignals = {
  memo_configuration: 'Check the memorandum and marking configuration',
  low_first_accuracy: 'Check wording, prerequisites and the memorandum',
  high_hints: 'Check whether the prompt and hints give learners a clear start',
  unanswered: 'Check question length, clarity and access to the runner',
} as const;

export type QualityQuestion = {
  versionId: string;
  itemCode: string;
  version: number;
  skillCode: string;
  prompt: string;
  signals: Array<keyof typeof questionSignals>;
  first: QualityMeasure;
  hints: QualityMeasure;
  unanswered: QualityMeasure;
};

export type QualityReport = {
  term: number;
  days: number;
  grade: string;
  subject: string;
  minimumLearners: number;
  topics: Array<{ code: string; name: string; baselineForms: number; endlineForms: number; unpublishedForms: number }>;
  skills: QualitySkill[];
  questions: QualityQuestion[];
};

export async function loadGrade9EducationalQuality(term: number, days: number) {
  const data = await callRpc(requireSupabase(), 'get_admin_grade9_educational_quality', { p_term: term, p_days: days });
  const report = jsonObject(data, 'educational quality report');
  jsonArray(report.topics, 'quality topics');
  jsonArray(report.skills, 'quality skills');
  jsonArray(report.questions, 'quality questions');
  if (report.term !== term || report.days !== days || typeof report.minimumLearners !== 'number') {
    throw new Error('The educational quality report has an invalid scope.');
  }
  return report as unknown as QualityReport;
}
