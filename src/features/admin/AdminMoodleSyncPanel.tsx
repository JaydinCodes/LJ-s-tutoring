import { ExternalLink, RefreshCw, CheckCircle2, AlertCircle, Link2, Users, BookOpen } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { requireSupabase } from '../../lib/supabase/client';
import { grade9YearPlan } from '../learning/grade9LearningSubtopics';
import type { AdminClassRecord } from './classManagementRepository';

type MoodleCourseOption = {
  id: number;
  fullname: string;
  shortname: string;
  visible: boolean;
};

type SyncState = {
  classLinks: Array<{ id: string; organizationId: string; classId: string; moodleCourseId: number; status: string }>;
  learnerLinks: Array<{ id: string; organizationId: string; studentId: string; moodleUserId: number; hasActiveToken: boolean; tokenExpiresAt: string | null }>;
  resourceMappings: Array<{ id: string; classId: string; resourceKind: string; sectionId: number; moduleId: number; topicCode: string | null; subtopicId: string; cognitiveLevel: number | null; approvedPlainText: string }>;
  gradeItemMappings: Array<{ id: string; classId: string; moodleItemId: number; title: string; marksReleased: boolean; feedbackReleased: boolean; approvedFeedbackText: string }>;
};

type OverviewResponse = {
  configured: boolean;
  connected?: boolean;
  moodleBaseUrl: string | null;
  missingSecret?: string;
  connectionError?: string;
  warning?: string;
  site: { sitename: string; release: string; siteurl: string } | null;
  moodleCourses: MoodleCourseOption[];
  state: SyncState;
};

type DiscoveredLabel = {
  sectionId: number;
  sectionName: string;
  moduleId: number;
  name: string;
  plainText: string;
};

type DiscoveredGradeItem = {
  itemId: number;
  title: string;
  maxMarks: number | null;
};

type DiscoveredContent = {
  classId: string;
  moodleCourseId: number;
  labels: DiscoveredLabel[];
  gradeItems: DiscoveredGradeItem[];
};

async function invokeAdminMoodleSync<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke<T & { error?: string; detail?: string }>('admin-moodle-sync', {
    body,
  });
  if (error) {
    let detailedMessage = error instanceof Error ? error.message : 'Moodle sync request failed.';
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.clone === 'function') {
      try {
        const payload = await ctx.clone().json() as { error?: string; detail?: string; message?: string };
        if (payload?.detail) detailedMessage = `${payload.error ?? 'Error'}: ${payload.detail}`;
        else if (payload?.error) detailedMessage = String(payload.error);
        else if (payload?.message) detailedMessage = String(payload.message);
      } catch {
        // Fall back to default error message when response body is not JSON.
      }
    }
    throw new Error(detailedMessage);
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(data.detail ? `${data.error}: ${data.detail}` : String(data.error));
  }
  return data as T;
}

export function AdminMoodleSyncPanel({ classes }: { classes: AdminClassRecord[] }) {
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedCourses, setSelectedCourses] = useState<Record<string, string>>({});
  const [discovered, setDiscovered] = useState<Record<string, DiscoveredContent>>({});
  const [noteTargets, setNoteTargets] = useState<Record<string, { kind: 'study_note' | 'level_guide'; subtopicId: string; level: 1 | 2 | 3 | 4 }>>({});
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { marksReleased: boolean; feedbackReleased: boolean; feedbackText: string }>>({});

  const subtopicOptions = useMemo(
    () => grade9YearPlan.flatMap((topic) => topic.subtopics.map((sub) => ({
      topicCode: topic.topicCode,
      topicTitle: topic.title,
      subtopicId: sub.id,
      label: `${topic.title} — ${sub.title}`,
    }))),
    [],
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await invokeAdminMoodleSync<OverviewResponse>({ action: 'overview' });
      setOverview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Moodle sync status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const runAction = async (key: string, fn: () => Promise<string>) => {
    setBusyKey(key);
    setNotice(null);
    setError(null);
    try {
      const msg = await fn();
      setNotice(msg);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moodle sync action failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const activeClasses = useMemo(() => classes.filter((cls) => cls.status === 'active'), [classes]);
  const learnerLinkByStudent = useMemo(
    () => new Map((overview?.state.learnerLinks ?? []).map((item) => [item.studentId, item])),
    [overview],
  );
  const classLinkByClass = useMemo(
    () => new Map((overview?.state.classLinks ?? []).map((item) => [item.classId, item])),
    [overview],
  );

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-950 dark:text-white">Moodle 1-Click Sync</h2>
            {overview?.configured && overview.connected !== false ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                <CheckCircle2 size={14} aria-hidden="true" />
                Connected{overview.site?.release ? ` · Moodle ${overview.site.release.split(' ')[0]}` : ''}
              </span>
            ) : overview?.configured && overview.connected === false ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                <AlertCircle size={14} aria-hidden="true" />
                Connection issue
              </span>
            ) : (
              <StatusBadge value="pending" />
            )}
          </div>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Admin portal stays the single source of truth: link or create Moodle courses, auto-enrol active students with rotated read-only tokens, and approve Moodle notes or grades in one click.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {overview?.moodleBaseUrl ? (
            <a
              href={overview.moodleBaseUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              Open Moodle <ExternalLink size={14} aria-hidden="true" />
            </a>
          ) : null}
          <button
            type="button"
            disabled={loading || busyKey !== null}
            onClick={() => void loadOverview()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : undefined} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {notice ? (
        <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}

      {loading && !overview ? (
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300" role="status">Checking Moodle connection…</p>
      ) : null}

      {overview && !overview.configured ? (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          <p className="font-semibold">Server secret required: <code>{overview.missingSecret}</code></p>
          <p className="mt-1">
            Add <code>{overview.missingSecret}</code> in Supabase Project Settings → Edge Functions → Secrets to activate 1-click Moodle course, student, and content sync.
          </p>
        </div>
      ) : null}

      {overview?.connectionError ? (
        <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-100">
          <p className="flex items-center gap-2 font-semibold">
            <AlertCircle size={16} aria-hidden="true" />
            Could not authenticate with Moodle admin service
          </p>
          <p className="mt-1 font-mono text-xs opacity-90">{overview.connectionError}</p>
          <p className="mt-2 text-xs text-rose-800/90 dark:text-rose-200/80">
            Verify that <code>MOODLE_ADMIN_TOKEN</code> in Supabase Edge Function Secrets matches an active token for <strong>Admin User</strong> on the <strong>Odysseus Admin Sync</strong> service in Moodle.
          </p>
        </div>
      ) : null}

      {overview?.warning ? (
        <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100">
          {overview.warning}
        </p>
      ) : null}

      {overview?.configured ? (
        <div className="mt-5 space-y-4">
          {!activeClasses.length ? (
            <p className="text-sm text-slate-600 dark:text-slate-300">Create an active class above first, then link and sync it with Moodle here.</p>
          ) : null}

          {activeClasses.map((cls) => {
            const classLink = classLinkByClass.get(cls.id);
            const activeEnrolled = cls.enrolled_students.filter((s) => s.enrollment_status === 'active');
            const syncedEnrolledCount = activeEnrolled.filter((s) => learnerLinkByStudent.get(s.id)?.hasActiveToken).length;
            const publishedNotes = overview.state.resourceMappings.filter((m) => m.classId === cls.id);
            const publishedGrades = overview.state.gradeItemMappings.filter((m) => m.classId === cls.id);
            const selectedCourseId = selectedCourses[cls.id] ?? (classLink ? String(classLink.moodleCourseId) : String(overview.moodleCourses[0]?.id ?? ''));
            const classContent = discovered[cls.id];

            return (
              <section key={cls.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-950 dark:text-white">{cls.name}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {classLink ? `Linked to Moodle Course #${classLink.moodleCourseId}` : 'Not linked to a Moodle course yet'}
                      {' · '}
                      {syncedEnrolledCount}/{activeEnrolled.length} enrolled students synced
                      {' · '}
                      {publishedNotes.length} notes/guides · {publishedGrades.length} grade items published
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Select Moodle course for ${cls.name}`}
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourses((prev) => ({ ...prev, [cls.id]: e.target.value }))}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {overview.moodleCourses.map((mc) => (
                        <option key={mc.id} value={String(mc.id)}>
                          #{mc.id} — {mc.fullname}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedCourseId || busyKey !== null}
                      onClick={() => void runAction(`link:${cls.id}`, async () => {
                        await invokeAdminMoodleSync({ action: 'link_class', classId: cls.id, moodleCourseId: Number(selectedCourseId) });
                        return `Linked ${cls.name} to Moodle Course #${selectedCourseId}.`;
                      })}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <Link2 size={14} aria-hidden="true" />
                      {classLink ? 'Update Link' : 'Link Selected'}
                    </button>
                    {!classLink ? (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void runAction(`create:${cls.id}`, async () => {
                          const res = await invokeAdminMoodleSync<{ result: { moodleCourseId: number } }>({ action: 'create_and_link_course', classId: cls.id });
                          return `Created & linked Moodle Course #${res.result.moodleCourseId} for ${cls.name}.`;
                        })}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-academy-gold px-3 py-1.5 text-sm font-semibold text-academy-navy hover:bg-academy-gold/90 disabled:opacity-50"
                      >
                        Create & Link in Moodle
                      </button>
                    ) : null}
                  </div>
                </div>

                {classLink ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                    <button
                      type="button"
                      disabled={busyKey !== null || activeEnrolled.length === 0}
                      onClick={() => void runAction(`students:${cls.id}`, async () => {
                        const res = await invokeAdminMoodleSync<{ syncedCount: number; total: number }>({ action: 'sync_class_students', classId: cls.id });
                        return `Synced ${res.syncedCount} of ${res.total} active students in ${cls.name} with Moodle Course #${classLink.moodleCourseId}.`;
                      })}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-academy-gold px-3.5 py-1.5 text-sm font-semibold text-academy-navy hover:bg-academy-gold/90 disabled:opacity-50"
                    >
                      <Users size={15} aria-hidden="true" />
                      {busyKey === `students:${cls.id}` ? 'Syncing students…' : `Sync All Enrolled Students (${activeEnrolled.length})`}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void runAction(`discover:${cls.id}`, async () => {
                        const res = await invokeAdminMoodleSync<DiscoveredContent>({ action: 'discover_course_content', classId: cls.id });
                        setDiscovered((prev) => ({ ...prev, [cls.id]: res }));
                        return `Found ${res.labels.length} visible Moodle notes and ${res.gradeItems.length} grade items in Course #${res.moodleCourseId}.`;
                      })}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <BookOpen size={15} aria-hidden="true" />
                      {busyKey === `discover:${cls.id}` ? 'Scanning Moodle…' : 'Discover Moodle Notes & Grades'}
                    </button>
                  </div>
                ) : null}

                {classLink && activeEnrolled.length > 0 ? (
                  <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-100 text-xs dark:divide-slate-800 dark:border-slate-800">
                    {activeEnrolled.map((student) => {
                      const link = learnerLinkByStudent.get(student.id);
                      return (
                        <li key={student.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                          <div>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{student.full_name || student.email}</span>
                            <span className="ml-2 text-slate-500 dark:text-slate-400">
                              {link?.hasActiveToken
                                ? `Moodle #${link.moodleUserId} · token active${link.tokenExpiresAt ? ` until ${new Date(link.tokenExpiresAt).toLocaleDateString('en-ZA')}` : ''}`
                                : 'Not synced yet'}
                            </span>
                          </div>
                          {link ? (
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => void runAction(`revoke:${student.id}`, async () => {
                                await invokeAdminMoodleSync({ action: 'revoke_student', studentId: student.id });
                                return `Revoked Moodle access for ${student.full_name || student.email}.`;
                              })}
                              className="rounded border border-rose-200 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300"
                            >
                              Revoke
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}

                {classContent ? (
                  <div className="mt-4 space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Moodle Course #{classContent.moodleCourseId} — Ready to Approve & Publish
                    </h4>
                    {classContent.labels.length === 0 ? (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        No visible Text &amp; Media notes found in this Moodle course yet. Add a &ldquo;Text and media area&rdquo; in Moodle, then click Discover again.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {classContent.labels.map((label) => {
                          const targetKey = `${cls.id}:${label.moduleId}`;
                          const draft = noteTargets[targetKey] ?? {
                            kind: 'study_note' as const,
                            subtopicId: subtopicOptions[0]?.subtopicId ?? 'hcf-lcm-factors',
                            level: 1 as const,
                          };
                          const chosenSubtopic = subtopicOptions.find((s) => s.subtopicId === draft.subtopicId);
                          const alreadyPublished = publishedNotes.some((m) => m.moduleId === label.moduleId);
                          return (
                            <div key={label.moduleId} className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-950">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {label.sectionName} · Module #{label.moduleId}
                                </span>
                                {alreadyPublished ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Published</span> : null}
                              </div>
                              <p className="mt-1 text-slate-700 dark:text-slate-300">{label.plainText}</p>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <select
                                  aria-label="Resource type"
                                  value={draft.kind}
                                  onChange={(e) => setNoteTargets((prev) => ({
                                    ...prev,
                                    [targetKey]: { ...draft, kind: e.target.value as 'study_note' | 'level_guide' },
                                  }))}
                                  className="min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                                >
                                  <option value="study_note">Study note (Year Plan)</option>
                                  <option value="level_guide">CAPS Level Guide</option>
                                </select>
                                <select
                                  aria-label="Target Grade 9 subtopic"
                                  value={draft.subtopicId}
                                  onChange={(e) => setNoteTargets((prev) => ({
                                    ...prev,
                                    [targetKey]: { ...draft, subtopicId: e.target.value },
                                  }))}
                                  className="min-h-[36px] max-w-xs rounded border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                                >
                                  {subtopicOptions.map((opt) => (
                                    <option key={opt.subtopicId} value={opt.subtopicId}>{opt.label}</option>
                                  ))}
                                </select>
                                {draft.kind === 'level_guide' ? (
                                  <select
                                    aria-label="CAPS cognitive level"
                                    value={draft.level}
                                    onChange={(e) => setNoteTargets((prev) => ({
                                      ...prev,
                                      [targetKey]: { ...draft, level: Number(e.target.value) as 1 | 2 | 3 | 4 },
                                    }))}
                                    className="min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                                  >
                                    <option value={1}>Level 1 (Knowledge)</option>
                                    <option value={2}>Level 2 (Routine)</option>
                                    <option value={3}>Level 3 (Complex)</option>
                                    <option value={4}>Level 4 (Problem Solving)</option>
                                  </select>
                                ) : null}
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() => void runAction(`pub-note:${targetKey}`, async () => {
                                    await invokeAdminMoodleSync({
                                      action: 'publish_resource',
                                      classId: cls.id,
                                      resourceKind: draft.kind,
                                      sectionId: label.sectionId,
                                      moduleId: label.moduleId,
                                      topicCode: chosenSubtopic?.topicCode ?? null,
                                      subtopicId: draft.subtopicId,
                                      cognitiveLevel: draft.kind === 'level_guide' ? draft.level : null,
                                      approvedPlainText: label.plainText,
                                    });
                                    return `Approved & published Moodle Module #${label.moduleId} to ${chosenSubtopic?.label ?? draft.subtopicId}.`;
                                  })}
                                  className="min-h-[36px] rounded bg-academy-gold px-3 py-1 font-semibold text-academy-navy hover:bg-academy-gold/90 disabled:opacity-50"
                                >
                                  Approve &amp; Publish
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {classContent.gradeItems.length > 0 ? (
                      <div className="space-y-2 pt-2">
                        <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                          Moodle Gradebook Items (Release Gates)
                        </h5>
                        {classContent.gradeItems.map((item) => {
                          const gKey = `${cls.id}:${item.itemId}`;
                          const existing = publishedGrades.find((g) => g.moodleItemId === item.itemId);
                          const draft = gradeDrafts[gKey] ?? {
                            marksReleased: existing?.marksReleased ?? false,
                            feedbackReleased: existing?.feedbackReleased ?? false,
                            feedbackText: existing?.approvedFeedbackText ?? '',
                          };
                          return (
                            <div key={item.itemId} className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-950">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                #{item.itemId} — {item.title}{item.maxMarks != null ? ` (/${item.maxMarks})` : ''}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-3">
                                <label className="inline-flex items-center gap-1.5">
                                  <input
                                    type="checkbox"
                                    checked={draft.marksReleased}
                                    onChange={(e) => setGradeDrafts((prev) => ({
                                      ...prev,
                                      [gKey]: { ...draft, marksReleased: e.target.checked },
                                    }))}
                                  />
                                  Release marks
                                </label>
                                <label className="inline-flex items-center gap-1.5">
                                  <input
                                    type="checkbox"
                                    checked={draft.feedbackReleased}
                                    onChange={(e) => setGradeDrafts((prev) => ({
                                      ...prev,
                                      [gKey]: { ...draft, feedbackReleased: e.target.checked },
                                    }))}
                                  />
                                  Release feedback
                                </label>
                                {draft.feedbackReleased ? (
                                  <input
                                    type="text"
                                    placeholder="Reviewed plain-text feedback"
                                    value={draft.feedbackText}
                                    onChange={(e) => setGradeDrafts((prev) => ({
                                      ...prev,
                                      [gKey]: { ...draft, feedbackText: e.target.value },
                                    }))}
                                    className="min-h-[36px] flex-1 rounded border border-slate-300 px-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                                  />
                                ) : null}
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() => void runAction(`pub-grade:${gKey}`, async () => {
                                    await invokeAdminMoodleSync({
                                      action: 'publish_grade_item',
                                      classId: cls.id,
                                      moodleItemId: item.itemId,
                                      title: item.title,
                                      marksReleased: draft.marksReleased,
                                      feedbackReleased: draft.feedbackReleased,
                                      approvedFeedbackText: draft.feedbackText,
                                    });
                                    return `Saved release gates for Moodle grade item #${item.itemId}.`;
                                  })}
                                  className="min-h-[36px] rounded bg-academy-gold px-3 py-1 font-semibold text-academy-navy hover:bg-academy-gold/90 disabled:opacity-50"
                                >
                                  Save Gate
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      ) : null}
    </Card>
  );
}
