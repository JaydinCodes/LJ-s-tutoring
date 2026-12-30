import { useQuery } from '@tanstack/react-query';

import { requireSupabase, supabaseUrl } from '../../lib/supabase/client';
import { studentQueryKeys, useStudentScope } from './studentQueries';
import type { CognitiveLevelName, StudentResultCognitiveLevel } from './studentResultsRepository';

const liveMoodle = import.meta.env.VITE_MOODLE_LIVE_ENABLED === 'true'
  && /^https:\/\/[^/]+/i.test(supabaseUrl ?? '');
const sandbox = import.meta.env.DEV && import.meta.env.VITE_MOODLE_ATP_SANDBOX === 'true'
  && /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/.test(supabaseUrl ?? '');
const moodleEnabled = liveMoodle || sandbox;
const MOODLE_STALE_TIME_MS = 5 * 60 * 1000;
const MOODLE_GC_TIME_MS = 10 * 60 * 1000;

const uuidPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

export type MoodleGradebookEntry = Readonly<{
  classId: string;
  itemId: number;
  title: string;
  marksObtained: number | null;
  marksAvailable: number | null;
  percentage: number | null;
  marksReleased: boolean;
  feedback: string | null;
  feedbackReleased: boolean;
}>;

export type ReleasedPaperProjection = Readonly<{
  coveredPaperWeight: number;
  evidencedLevels: readonly CognitiveLevelName[];
  projectedLow: number;
  projectedHigh: number;
  nextUnlockLevel: CognitiveLevelName | null;
  nextUnlockWeight: number;
  summary: string;
}>;

const CAPS_WEIGHT_BY_NAME: Readonly<Record<CognitiveLevelName, number>> = {
  Knowledge: 25,
  'Routine Procedure': 45,
  'Complex Procedure': 20,
  'Problem Solving': 10,
};

const LEVEL_ORDER: readonly CognitiveLevelName[] = [
  'Knowledge',
  'Routine Procedure',
  'Complex Procedure',
  'Problem Solving',
];

function isSafeText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength && !/[<>\p{Cc}]/u.test(value);
}

export function parseMoodleGradebookResponse(value: unknown): readonly MoodleGradebookEntry[] {
  if (!value || typeof value !== 'object' || !('status' in value) || value.status !== 'ready'
    || !('gradebook' in value) || !Array.isArray(value.gradebook)) {
    throw new Error('Invalid Moodle gradebook response');
  }

  const seen = new Set<string>();
  const items: MoodleGradebookEntry[] = [];
  for (const raw of value.gradebook as unknown[]) {
    if (!raw || typeof raw !== 'object') throw new Error('Invalid gradebook entry');
    const row = raw as Record<string, unknown>;
    if (typeof row.classId !== 'string' || !uuidPattern.test(row.classId)) throw new Error('Invalid classId');
    if (typeof row.itemId !== 'number' || !Number.isSafeInteger(row.itemId) || row.itemId <= 0) throw new Error('Invalid itemId');
    if (!isSafeText(row.title, 200)) throw new Error('Invalid title');
    if (typeof row.marksReleased !== 'boolean' || typeof row.feedbackReleased !== 'boolean') {
      throw new Error('Invalid release flags');
    }

    const key = `${row.classId}:${row.itemId}`;
    if (seen.has(key)) throw new Error('Duplicate gradebook entry');
    seen.add(key);

    let marksObtained: number | null = null;
    let marksAvailable: number | null = null;
    let percentage: number | null = null;
    if (row.marksReleased) {
      if (typeof row.marksObtained !== 'number' || !Number.isFinite(row.marksObtained) || row.marksObtained < 0
        || typeof row.marksAvailable !== 'number' || !Number.isFinite(row.marksAvailable) || row.marksAvailable <= 0
        || row.marksObtained > row.marksAvailable
        || typeof row.percentage !== 'number' || !Number.isFinite(row.percentage)
        || row.percentage < 0 || row.percentage > 100) {
        throw new Error('Invalid released mark');
      }
      marksObtained = row.marksObtained;
      marksAvailable = row.marksAvailable;
      percentage = row.percentage;
    }

    let feedback: string | null = null;
    if (row.feedbackReleased) {
      if (!isSafeText(row.feedback, 500)) throw new Error('Invalid released feedback');
      feedback = row.feedback.trim();
    }

    if (marksObtained === null && feedback === null) continue;
    items.push({
      classId: row.classId,
      itemId: row.itemId,
      title: row.title.trim(),
      marksObtained,
      marksAvailable,
      percentage,
      marksReleased: row.marksReleased,
      feedback,
      feedbackReleased: row.feedbackReleased,
    });
  }
  return items;
}

/**
 * Projects a CAPS exam paper percentage band strictly from released
 * cognitive-level scores (25% Knowledge, 45% Routine, 20% Complex, 10% Problem Solving).
 * Returns null when no released cognitive-level evidence is present.
 */
export function projectReleasedCognitivePaperBand(
  levels: readonly StudentResultCognitiveLevel[],
): ReleasedPaperProjection | null {
  const evidenced: Array<{ level: CognitiveLevelName; weight: number; ratio: number }> = [];

  for (const level of LEVEL_ORDER) {
    const match = levels.find(item => item.level === level);
    if (!match) continue;
    let ratio: number | null = null;
    if (match.marksAvailable != null && Number.isFinite(match.marksAvailable) && match.marksAvailable > 0
      && match.marksObtained != null && Number.isFinite(match.marksObtained)) {
      ratio = Math.min(1, Math.max(0, match.marksObtained / match.marksAvailable));
    } else if (match.score != null && Number.isFinite(match.score)) {
      ratio = Math.min(1, Math.max(0, match.score / 100));
    }
    if (ratio !== null) {
      evidenced.push({ level, weight: CAPS_WEIGHT_BY_NAME[level], ratio });
    }
  }

  if (!evidenced.length) return null;

  const coveredPaperWeight = evidenced.reduce((sum, item) => sum + item.weight, 0);
  let rawLow = 0;
  let rawHigh = 0;
  for (const item of evidenced) {
    const exact = item.weight * item.ratio;
    rawLow += Math.max(0, exact - item.weight * 0.08);
    rawHigh += Math.min(item.weight, exact + item.weight * 0.08);
  }

  const projectedLow = Math.max(0, Math.min(100, Math.round(rawLow)));
  const projectedHigh = Math.max(projectedLow, Math.min(100, Math.round(rawHigh)));

  const nextUnlock = LEVEL_ORDER.find(level => {
    const item = evidenced.find(e => e.level === level);
    return !item || item.ratio < 0.7;
  }) ?? null;

  const nextUnlockWeight = nextUnlock ? CAPS_WEIGHT_BY_NAME[nextUnlock] : 0;
  const nextNote = nextUnlock
    ? ` Strengthening ${nextUnlock} (${nextUnlockWeight}% of a CAPS paper) offers the clearest lift.`
    : ' All four CAPS cognitive levels show strong released evidence.';

  return {
    coveredPaperWeight,
    evidencedLevels: evidenced.map(item => item.level),
    projectedLow,
    projectedHigh,
    nextUnlockLevel: nextUnlock,
    nextUnlockWeight,
    summary: `Based on ${coveredPaperWeight}% of CAPS paper weights evidenced in this released result, projected paper band is ${projectedLow}%–${projectedHigh}%.${nextNote}`,
  };
}

async function loadMoodleGradebook({ signal }: { signal: AbortSignal }) {
  if (!moodleEnabled) throw new Error('Moodle gradebook is disabled');
  const { data, error } = await requireSupabase().functions.invoke<unknown>('moodle-courses', {
    signal,
    body: { view: 'gradebook' },
  });
  if (error) throw error;
  if (data && typeof data === 'object' && 'status' in data && data.status === 'not_linked') return null;
  return parseMoodleGradebookResponse(data);
}

export function useMoodleGradebook() {
  const scope = useStudentScope();
  const enabled = moodleEnabled && scope !== 'anonymous';
  const query = useQuery({
    queryKey: [...studentQueryKeys.all, scope, 'moodle-gradebook'],
    queryFn: loadMoodleGradebook,
    enabled,
    retry: false,
    gcTime: MOODLE_GC_TIME_MS,
    staleTime: MOODLE_STALE_TIME_MS,
    refetchOnWindowFocus: false,
  });
  if (!enabled) return null;
  if (query.fetchStatus === 'paused' || query.isError) return { state: 'error' as const, retry: query.refetch };
  if (query.isPending) return { state: 'loading' as const };
  if (query.data === null) return { state: 'unlinked' as const };
  return { state: 'ready' as const, entries: query.data };
}
