import { useQuery } from '@tanstack/react-query';

import { requireSupabase, supabaseUrl } from '../../lib/supabase/client';
import { useStudentScope } from '../students/studentQueries';
import type { CognitiveLevel } from './grade9CognitiveLevels';
import { grade9YearPlan } from './grade9LearningSubtopics';
import { studentLearningQueryKeys } from './studentLearningQueries';

const liveMoodle = import.meta.env.VITE_MOODLE_LIVE_ENABLED === 'true'
  && /^https:\/\/[^/]+/i.test(supabaseUrl ?? '');
const sandbox = import.meta.env.DEV && import.meta.env.VITE_MOODLE_ATP_SANDBOX === 'true'
  && /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/.test(supabaseUrl ?? '');
const moodleEnabled = liveMoodle || sandbox;

export type MoodleLevelGuide = Readonly<{
  topicCode: string;
  subtopic: string;
  level: CognitiveLevel;
  prompt: string;
}>;

function parseNotes(value: unknown) {
  if (!value || typeof value !== 'object' || !('status' in value) || value.status !== 'ready'
    || !('notes' in value) || !Array.isArray(value.notes)) throw new Error('Invalid study notes');

  const ids = new Set(grade9YearPlan.flatMap(topic => topic.subtopics.map(item => item.id)));
  const notes = new Map<string, string>();
  for (const item of value.notes as unknown[]) {
    if (!item || typeof item !== 'object' || !('subtopic' in item) || typeof item.subtopic !== 'string'
      || !ids.has(item.subtopic) || notes.has(item.subtopic) || !('text' in item)
      || typeof item.text !== 'string' || !item.text.trim() || item.text.length > 500
      || /[<>\p{Cc}]/u.test(item.text)) throw new Error('Invalid study note');
    notes.set(item.subtopic, item.text);
  }
  return notes;
}

function parseLevelGuides(value: unknown): readonly MoodleLevelGuide[] {
  if (!value || typeof value !== 'object' || !('status' in value) || value.status !== 'ready'
    || !('levelGuides' in value) || !Array.isArray(value.levelGuides)) throw new Error('Invalid Moodle level guides');

  const topicCodes = new Set(grade9YearPlan.map(topic => topic.topicCode));
  const subtopicIds = new Set(grade9YearPlan.flatMap(topic => topic.subtopics.map(item => item.id)));
  const seen = new Set<string>();
  const guides: MoodleLevelGuide[] = [];
  for (const item of value.levelGuides as unknown[]) {
    if (!item || typeof item !== 'object') throw new Error('Invalid Moodle level guide');
    const candidate = item as Record<string, unknown>;
    const level = candidate.level;
    if (typeof candidate.topicCode !== 'string' || !topicCodes.has(candidate.topicCode)
      || typeof candidate.subtopic !== 'string' || !subtopicIds.has(candidate.subtopic)
      || (level !== 1 && level !== 2 && level !== 3 && level !== 4)
      || typeof candidate.prompt !== 'string' || !candidate.prompt.trim() || candidate.prompt.length > 500
      || /[<>\p{Cc}]/u.test(candidate.prompt)) {
      throw new Error('Invalid Moodle level guide entry');
    }
    const key = `${candidate.topicCode}:${candidate.subtopic}:${level}`;
    if (seen.has(key)) throw new Error('Duplicate Moodle level guide');
    seen.add(key);
    guides.push({
      topicCode: candidate.topicCode,
      subtopic: candidate.subtopic,
      level,
      prompt: candidate.prompt,
    });
  }
  return guides;
}

async function loadNotes({ signal }: { signal: AbortSignal }) {
  if (!moodleEnabled) throw new Error('Moodle study notes are disabled');
  const { data, error } = await requireSupabase().functions.invoke<unknown>('moodle-courses', {
    signal,
    body: { outline: 'grade9-maths-2026' },
  });
  if (error) throw error;
  return parseNotes(data);
}

async function loadLevelGuides({ signal }: { signal: AbortSignal }) {
  if (!moodleEnabled) throw new Error('Moodle level guides are disabled');
  const { data, error } = await requireSupabase().functions.invoke<unknown>('moodle-courses', {
    signal,
    body: { outline: 'grade9-maths-2026', view: 'question-levels' },
  });
  if (error) throw error;
  return parseLevelGuides(data);
}

export function useGrade9StudyNotes() {
  const scope = useStudentScope();
  const enabled = moodleEnabled && scope !== 'anonymous';
  const query = useQuery({
    queryKey: [...studentLearningQueryKeys.all, scope, 'grade9-maths-2026', 'study-notes'],
    queryFn: loadNotes,
    enabled,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  if (!enabled) return null;
  // Do not show an earlier response while access is being rechecked or after a failed refresh.
  if (query.fetchStatus === 'paused' || query.isError) return { state: 'error' as const, retry: query.refetch };
  if (query.isFetching || query.isPending) return { state: 'loading' as const };
  return { state: 'ready' as const, notes: query.data };
}

export function useGrade9MoodleLevelGuides() {
  const scope = useStudentScope();
  const enabled = moodleEnabled && scope !== 'anonymous';
  const query = useQuery({
    queryKey: [...studentLearningQueryKeys.all, scope, 'grade9-maths-2026', 'level-guides'],
    queryFn: loadLevelGuides,
    enabled,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  if (!enabled) return null;
  if (query.fetchStatus === 'paused' || query.isError) return { state: 'error' as const, retry: query.refetch };
  if (query.isFetching || query.isPending) return { state: 'loading' as const };
  return { state: 'ready' as const, guides: query.data };
}

