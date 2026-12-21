import { useQuery } from '@tanstack/react-query';

import { requireSupabase, supabaseUrl } from '../../lib/supabase/client';
import { useStudentScope } from '../students/studentQueries';
import { grade9YearPlan } from './grade9LearningSubtopics';
import { studentLearningQueryKeys } from './studentLearningQueries';

const sandbox = import.meta.env.DEV && import.meta.env.VITE_MOODLE_ATP_SANDBOX === 'true'
  && /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/.test(supabaseUrl ?? '');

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

async function loadNotes({ signal }: { signal: AbortSignal }) {
  if (!sandbox) throw new Error('Local study notes are disabled');
  const { data, error } = await requireSupabase().functions.invoke<unknown>('moodle-courses', {
    signal,
    body: { outline: 'grade9-maths-2026' },
  });
  if (error) throw error;
  return parseNotes(data);
}

export function useGrade9StudyNotes() {
  const scope = useStudentScope();
  const enabled = sandbox && scope !== 'anonymous';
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
