import type { Json, Database } from '../../../supabase/types/public.generated';
import { requireSupabase } from '../../lib/supabase/client';
import { questionDraftPayload, type QuestionDraft } from './learningContentRepository';

type ReviewStatus = Database['public']['Enums']['question_review_status'];
export type ReviewAction = 'submit_for_review' | 'approve' | 'reject' | 'return_for_revision' | 'retire';
export type BankFilters = { search: string; grade: string; subject: string; topic: string; skill: string; difficulty: string; cognitiveLevel: string; status: string };
export type BankQuestion = {
  id: string;
  version_number: number;
  item_code: string;
  prompt: string;
  review_status: ReviewStatus;
  grade: string;
  subject_name: string;
  topic: string | null;
  primary_skill_code: string | null;
  difficulty: number | null;
  cognitive_level: string;
  confidence: string | null;
};
export type SkillFilter = { code: string; name: string; grade: string; topic: string; subject: string };
type EvidenceLocation = { page?: number; bbox?: number[]; locator?: string; method?: string };
type StoredSource = {
  source_path: string;
  source_sha256: string;
  locator: EvidenceLocation[];
  warnings: string[];
  confidence: string;
  source_answer: string | null;
  evidence_note: string | null;
};
export type AcademicReview = {
  id: string;
  itemId: string;
  itemCode: string;
  reviewStatus: ReviewStatus;
  versionNumber: number;
  primarySkill: string;
  primarySkillId: string;
  supportingSkillIds: string[];
  misconceptionIds: string[];
  prompt: string;
  answerConfig: { type?: string; accepted?: (string | number)[]; accepted_answers?: (string | number)[]; tolerance?: number; options?: Record<string, string>; correct_option?: string; distractor_explanations?: Record<string, string>; required_form?: string };
  marks: number;
  difficulty: number | null;
  activityType: string;
  cognitiveLevel: string;
  representation: string;
  calculatorPolicy: string;
  reasoningClassification: string;
  solution: string | null;
  sourceTier: string;
  sourceNotes: string | null;
  academicMemo: string | null;
  materialChangeNote: string | null;
  hints: { level: number; prompt: string }[];
  approvalErrors: string[];
  source: StoredSource | null;
  clearance: { publication_reference: string; resolution_note: string; recorded_by: string; recorded_at: string } | null;
  reviewHistory: { action: string; reviewerId: string | null; at: string; notes?: string }[];
  revisions: { id: string; number: number; status: ReviewStatus; note: string | null }[];
};
export type ImportPreview = {
  valid: boolean;
  errors: { index: number; code: string }[];
  preview: { index: number; itemCode: string | null; prompt: string | null; skillCode: string | null; warnings: string[] }[];
  created: string[];
  batchId: string | null;
  replayed: boolean;
};
type ImportBatch = { id: string; label: string; created_at: string; requested_by: string; item_count: number };
export type EvidenceAsset = { name: string; id: string };

export async function loadAcademicCatalog(filters: BankFilters, page: number) {
  const { data, error } = await requireSupabase().rpc('get_academic_question_catalog', { p_filters: filters, p_page: page });
  if (error) throw error;
  const raw = (data && typeof data === 'object' ? data : null) as { items?: BankQuestion[]; total?: number } | null;
  const items = Array.isArray(raw?.items) ? raw.items : [];
  const total = typeof raw?.total === 'number' ? raw.total : items.length;
  return { items, total };
}

export async function loadAcademicFilters() {
  const { data, error } = await requireSupabase().rpc('get_academic_question_filters');
  if (error) throw error;
  return Array.isArray(data) ? (data as unknown as SkillFilter[]) : [];
}

export async function loadAcademicReview(version: string) {
  const { data, error } = await requireSupabase().rpc('get_academic_question_review', { p_version: version });
  if (error) throw error;
  if (!data) throw new Error('This question version is unavailable.');
  return data as unknown as AcademicReview;
}

export async function loadImportBatches() {
  const { data, error } = await requireSupabase().rpc('get_learning_question_import_batches');
  if (error) throw error;
  return data as unknown as ImportBatch[];
}

export async function importAcademicBatch(records: Json[], label: string, key: string, dryRun: boolean) {
  const { data, error } = await requireSupabase().rpc('import_academic_question_drafts', {
    p_records: records, p_dry_run: dryRun, p_request_key: key, p_label: label,
  });
  if (error) throw error;
  return data as unknown as ImportPreview;
}

export async function saveAcademicReview(version: string, draft: QuestionDraft, memo: string, changeNote: string) {
  const { error } = await requireSupabase().rpc('save_academic_question_edits', {
    p_version: version, p_payload: { ...questionDraftPayload(draft), materialChangeNote: changeNote }, p_memo: memo,
  });
  if (error) throw error;
}

export async function recordAcademicClearance(version: string, reference: string, resolution: string) {
  const { error } = await requireSupabase().rpc('clear_academic_question_for_approval', {
    p_version: version, p_reference: reference.trim(), p_resolution: resolution.trim(),
  });
  if (error) throw error;
}

const evidenceBucket = 'academic-question-evidence';

export async function listAcademicEvidence(item: string) {
  const { data, error } = await requireSupabase().storage.from(evidenceBucket).list(item, {
    limit: 100, sortBy: { column: 'name', order: 'asc' },
  });
  if (error) throw error;
  return data.filter((row) => row.id !== null) as EvidenceAsset[];
}

export async function readAcademicEvidence(item: string, name: string) {
  const { data, error } = await requireSupabase().storage.from(evidenceBucket).download(item + '/' + name);
  if (error) throw error;
  return data;
}

export async function uploadAcademicEvidence(item: string, file: File) {
  const formats: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
  const ext = formats[file.type];
  if (!ext || file.size > 12 * 1024 * 1024 || file.size === 0) {
    throw new Error('Choose a PDF, PNG, JPEG or WebP file up to 12 MB.');
  }
  const name = file.name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 70) || 'evidence';
  const path = item + '/' + name + '-' + crypto.randomUUID() + '.' + ext;
  const { error } = await requireSupabase().storage.from(evidenceBucket).upload(path, file, { contentType: file.type });
  if (error) throw error;
}

export function draftFromReview(review: AcademicReview): QuestionDraft {
  const answer = review.answerConfig;
  const keyed = (value?: Record<string, string>) => Object.entries(value ?? {}).map(([key, detail]) => key + ': ' + detail).join('\n');
  return {
    itemCode: review.itemCode, primarySkillId: review.primarySkillId, supportingSkillIds: review.supportingSkillIds,
    misconceptionIds: review.misconceptionIds, prompt: review.prompt, questionType: answer.type ?? 'numeric',
    expected: (answer.accepted ?? answer.accepted_answers ?? []).join('\n'), optionsText: keyed(answer.options),
    distractorExplanationsText: keyed(answer.distractor_explanations), tolerance: String(answer.tolerance ?? ''),
    correctOption: answer.correct_option ?? '', requiredForm: answer.required_form ?? '', marks: String(review.marks),
    difficulty: String(review.difficulty ?? ''), reasoningClassification: review.reasoningClassification,
    activityType: review.activityType, cognitiveLevel: review.cognitiveLevel, representation: review.representation,
    calculatorPolicy: review.calculatorPolicy, solution: review.solution ?? '', sourceTier: review.sourceTier,
    sourceNotes: review.sourceNotes ?? '', hints: review.hints.map((hint) => hint.prompt),
  };
}
