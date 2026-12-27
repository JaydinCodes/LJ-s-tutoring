import { requireSupabase } from '../../lib/supabase/client';
import type { Database } from '../../../supabase/types/public.generated';
import type { LearnerHint, LearnerQuestion } from './studentLearningRepository';

export type PracticeCognition = Database['public']['Enums']['caps_cognitive_level'];

interface PracticeTopic {
  topicCode: string;
  topicName: string;
  term: number;
  skills: { skillCode: string; skillName: string; levels: PracticeCognition[] }[];
}

export async function loadIndependentPracticeCatalogue(): Promise<PracticeTopic[]> {
  const { data, error } = await requireSupabase().rpc('get_my_independent_practice_catalogue');
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Practice topics were unavailable');
  return data as unknown as PracticeTopic[];
}

type WorksheetQuestionPage = {
  total: number;
  topics: { code: string; term: number | null; name: string; total: number }[];
  questions: { id: string; prompt: string; topic: string | null }[];
};

export async function loadWorksheetQuestionPage(topic: string, page: number): Promise<WorksheetQuestionPage> {
  const { data, error } = await requireSupabase().rpc('get_my_grade9_worksheet_questions', {
    p_topic: topic || undefined,
    p_page: page,
  });
  if (error) throw error;
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.total !== 'number'
    || !Array.isArray(data.topics) || !Array.isArray(data.questions)) {
    throw new Error('The worksheet library was unavailable');
  }
  return data as unknown as WorksheetQuestionPage;
}

export interface PracticeSettings {
  topic: string;
  skill: string | null;
  cognitive: PracticeCognition | null;
  difficulty: number;
  count: number;
  requestId: string;
}

export interface PracticeQuestion {
  id: string;
  prompt: string;
  marks: number;
  type: LearnerQuestion['questionType'];
  options: LearnerQuestion['options'] | null;
  difficulty: number;
  cognitive: PracticeCognition;
  skillCode: string;
  skillName: string;
  topicCode: string;
  figure: unknown;
  reason: 'focus' | 'weakness' | 'prerequisite' | 'variation';
  hints: LearnerHint[];
  hasNextHint: boolean;
  hintSupport?: 'full' | 'limited' | 'independent';
  answerInstruction?: string | null;
}

export interface PracticeSession {
  id: string;
  topicCode: string;
  topicName: string;
  limit: number;
  position: number | null;
  complete: boolean;
  question: PracticeQuestion | null;
  feedback: {
    attemptId: string;
    answer: string;
    status: 'correct' | 'incorrect' | 'needs_review' | 'checking';
    solution: string | null;
    assisted?: boolean;
    misconceptionCode?: string | null;
    distractorExplanation?: string | null;
  } | null;
  counts: {
    presented: number;
    answered: number;
    correct: number;
    incorrect: number;
    needsReview: number;
    checking: number;
    hinted: number;
  };
}

function readSession(value: unknown): PracticeSession {
  if (!value || typeof value !== 'object' || !('id' in value) || typeof value.id !== 'string'
    || !('complete' in value) || typeof value.complete !== 'boolean' || !('counts' in value)) {
    throw new Error('The practice session could not be loaded.');
  }
  return value as PracticeSession;
}

export async function startIndependentPractice(settings: PracticeSettings) {
  const { data, error } = await requireSupabase().rpc('start_my_independent_practice', {
    p_topic: settings.topic,
    p_skill: settings.skill ?? undefined,
    p_cognitive: settings.cognitive ?? undefined,
    p_difficulty: settings.difficulty,
    p_count: settings.count,
    p_request: settings.requestId,
  });
  if (error) throw error;
  return data;
}

export async function loadIndependentPractice(session: string) {
  const { data, error } = await requireSupabase().rpc('get_my_independent_practice', { p_session: session });
  if (error) throw error;
  return readSession(data);
}

export async function openIndependentPracticeHint(session: string, position: number, opened: number) {
  const { data, error } = await requireSupabase().rpc('open_my_independent_practice_hint', {
    p_session: session, p_position: position, p_opened: opened,
  });
  if (error) throw error;
  return readSession(data);
}

export async function advanceIndependentPractice(session: string, position: number) {
  const { data, error } = await requireSupabase().rpc('advance_my_independent_practice', {
    p_session: session, p_position: position,
  });
  if (error) throw error;
  return readSession(data);
}

export async function checkIndependentPracticeAnswer(input: {
  session: string;
  position: number;
  version: string;
  answer: string;
  seconds: number;
  requestId: string;
}) {
  const { data, error } = await requireSupabase().functions.invoke('evaluate-learning-attempt', {
    body: {
      p_practice_session_id: input.session,
      p_position: input.position,
      p_question_version_id: input.version,
      p_response: { answer: input.answer.trim() },
      p_time_spent_seconds: Math.min(input.seconds, 86400),
      p_idempotency_key: input.requestId,
    },
  });
  if (error) throw error;

  const payload: unknown = data;
  if (!payload || typeof payload !== 'object' || !('attempt_id' in payload)
    || typeof payload.attempt_id !== 'string' || !('evaluation' in payload)) return undefined;

  const evaluation = payload.evaluation;
  if (!evaluation || typeof evaluation !== 'object' || !('status' in evaluation)
    || evaluation.status !== 'incorrect') return undefined;

  const distractor = 'distractorExplanation' in evaluation && typeof evaluation.distractorExplanation === 'string'
    ? evaluation.distractorExplanation : null;
  const matches = 'misconceptionMatches' in evaluation && Array.isArray(evaluation.misconceptionMatches)
    ? (evaluation.misconceptionMatches as unknown[]) : [];
  const match = matches.find((item): item is { code: string } =>
    !!item && typeof item === 'object' && 'code' in item && typeof item.code === 'string');
  return { attemptId: payload.attempt_id, distractor, misconceptionCode: match?.code };
}
