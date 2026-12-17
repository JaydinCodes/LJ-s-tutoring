import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileText,
  Mail,
  MessageCircle,
  Plus,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { FormField, TextArea, TextInput, inputClassName } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { formatDate } from '../../lib/utils/format';
import { financeDate, financeToday } from './adminFinanceRepository';
import { financePrimary, financeSecondary } from './FinanceActionDialog';
import {
  createStudentExamEvent,
  createStudentLearningGoal,
  deliverStudentProgressReport,
  downloadProgressReportPdf,
  generateStudentProgressReport,
  loadPublishedProgressReports,
  loadStudentAcademicAnalytics,
  recordStudentBaselineAssessment,
  setProgressReportVisibility,
  updateStudentLearningGoal,
  type LearningObjectiveRow,
  type PublishedProgressReport,
} from './adminAcademicRepository';

type HubTab = 'analytics' | 'objectives' | 'work' | 'lessons' | 'reports';

const panel = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/75';
const th = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300';
const td = 'px-3 py-2.5 text-sm align-top';

function defaultPeriodStart() {
  const today = new Date(`${financeToday()}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - 90);
  return today.toISOString().slice(0, 10);
}

export function AdminAcademicProgressWorkspace({
  studentId,
  studentName,
  grade,
}: {
  studentId: string;
  studentName: string;
  grade?: string | null;
}) {
  const [periodStart, setPeriodStart] = useState(defaultPeriodStart);
  const [periodEnd, setPeriodEnd] = useState(financeToday);
  const [tab, setTab] = useState<HubTab>('analytics');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deliveringKey, setDeliveringKey] = useState<string | null>(null);

  const analytics = useAsyncResource(
    () => loadStudentAcademicAnalytics(studentId, periodStart, periodEnd),
    [studentId, periodStart, periodEnd],
  );
  const published = useAsyncResource(
    () => loadPublishedProgressReports(studentId, true),
    [studentId],
  );

  // New learning objective form
  const [goalForm, setGoalForm] = useState({
    title: '',
    description: '',
    category: 'academic' as 'academic' | 'attendance' | 'assignment' | 'career' | 'intervention',
    subject: 'Mathematics',
    targetValue: '75',
    currentValue: '',
    dueDate: '',
    visibleToStudent: true,
    visibleToTutor: true,
  });

  // Record baseline assessment form
  const [baselineForm, setBaselineForm] = useState({
    subject: 'Mathematics',
    score: '',
    total: '100',
    levelBand: 'Term diagnostic',
  });

  // Add exam date form
  const [examForm, setExamForm] = useState({
    subject: 'Mathematics',
    title: '',
    examDate: financeToday(),
  });

  // Generate PDF progress report form
  const [reportForm, setReportForm] = useState({
    periodLabel: `Progress Report (${financeToday().slice(0, 7)})`,
    summaryComment: '',
    recommendedActions: '',
    guardianVisible: true,
  });

  // Inline progress update inputs keyed by goal id
  const [goalValues, setGoalValues] = useState<Record<string, string>>({});

  async function refreshAll() {
    await Promise.all([analytics.reload(), published.reload()]);
  }

  async function handleCreateGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await createStudentLearningGoal({
        studentId,
        title: goalForm.title,
        description: goalForm.description,
        category: goalForm.category,
        subject: goalForm.subject,
        targetValue: goalForm.targetValue,
        currentValue: goalForm.currentValue,
        dueDate: goalForm.dueDate || undefined,
        visibleToStudent: goalForm.visibleToStudent,
        visibleToTutor: goalForm.visibleToTutor,
      });
      setGoalForm((c) => ({ ...c, title: '', description: '', currentValue: '', dueDate: '' }));
      await analytics.reload();
      setNotice(`Added learning objective for ${studentName}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to create learning objective.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateGoal(goal: LearningObjectiveRow, markCompleted = false) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      const entered = goalValues[goal.id];
      await updateStudentLearningGoal({
        goalId: goal.id,
        currentValue: markCompleted && goal.target_value != null ? String(goal.target_value) : entered,
        status: markCompleted ? 'completed' : undefined,
      });
      await analytics.reload();
      setNotice(markCompleted ? `Marked "${goal.title}" completed.` : `Updated progress on "${goal.title}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update learning objective.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordBaseline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await recordStudentBaselineAssessment({
        studentId,
        subject: baselineForm.subject,
        score: baselineForm.score,
        total: baselineForm.total,
        grade: grade || undefined,
        levelBand: baselineForm.levelBand,
      });
      setBaselineForm((c) => ({ ...c, score: '' }));
      await analytics.reload();
      setNotice(`Recorded ${baselineForm.subject} assessment for ${studentName}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to record assessment.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await createStudentExamEvent({
        studentId,
        subject: examForm.subject,
        title: examForm.title,
        examDate: examForm.examDate,
      });
      setExamForm((c) => ({ ...c, title: '' }));
      await analytics.reload();
      setNotice(`Scheduled exam milestone for ${studentName}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to schedule exam event.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      const created = await generateStudentProgressReport({
        studentId,
        periodLabel: reportForm.periodLabel,
        periodStart,
        periodEnd,
        summaryComment: reportForm.summaryComment,
        recommendedActions: reportForm.recommendedActions,
        guardianVisible: reportForm.guardianVisible,
      });
      setReportForm((c) => ({ ...c, summaryComment: '', recommendedActions: '' }));
      await published.reload();
      setNotice(`Generated branded progress report ${created.report_number} for ${studentName}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to generate progress report.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleVisibility(report: PublishedProgressReport) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await setProgressReportVisibility(report.id, !report.guardian_visible);
      await published.reload();
      setNotice(
        !report.guardian_visible
          ? `Enabled guardian access for ${report.report_number}.`
          : `Restricted guardian access for ${report.report_number}.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update report visibility.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadPdf(report: PublishedProgressReport) {
    setDownloadingId(report.id);
    setActionError('');
    try {
      const filename = await downloadProgressReportPdf(report.id, `${report.report_number}-Progress-Report.pdf`);
      setNotice(`Downloaded ${filename}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to download progress report PDF.');
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDeliverReport(report: PublishedProgressReport, channel: 'email' | 'whatsapp') {
    const key = `${report.id}:${channel}`;
    setDeliveringKey(key);
    setActionError('');
    setNotice('');
    try {
      const result = await deliverStudentProgressReport(crypto.randomUUID(), report.id, [channel]);
      await published.reload();
      setNotice(
        `Queued ${report.report_number} for ${channel === 'email' ? 'email delivery with branded PDF attachment' : 'WhatsApp notification'} via Client Communications (${result.queued_count} message).`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `Unable to queue ${channel} report delivery.`);
    } finally {
      setDeliveringKey(null);
    }
  }

  const data = analytics.data;
  const reports = published.data ?? [];

  return (
    <section className={panel} aria-label={`Academic progress workspace for ${studentName}`}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-academy-aegean dark:text-academy-gold">
            Academic management &amp; progress tracking
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">{studentName}</h2>
          <p className="mt-1 text-sm text-academy-muted">
            Subject analytics, learning gaps, objectives, tutor lesson feedback, branded PDF reports, and Packet 03 delivery.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-36">
            <FormField label="From">
              <TextInput type="date" value={periodStart} max={periodEnd} onChange={(e) => setPeriodStart(e.target.value)} />
            </FormField>
          </div>
          <div className="w-36">
            <FormField label="To">
              <TextInput type="date" value={periodEnd} min={periodStart} onChange={(e) => setPeriodEnd(e.target.value)} />
            </FormField>
          </div>
          <Link to="/dashboard/admin/assignments" className={financeSecondary}>Assignments</Link>
          <Link to="/dashboard/admin/results" className={financeSecondary}>Markbook</Link>
        </div>
      </div>

      {notice ? (
        <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          {notice}
        </div>
      ) : null}
      {actionError ? (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          {actionError}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-white/10" role="tablist" aria-label="Academic workspace tabs">
        {([
          { id: 'analytics', label: `Analytics & gaps (${data?.gaps.length ?? 0})` },
          { id: 'objectives', label: `Objectives & assessments (${data?.objectives.length ?? 0})` },
          { id: 'work', label: `Assignments & homework (${data?.assignments.length ?? 0})` },
          { id: 'lessons', label: `Tutor feedback (${data?.lessons.length ?? 0})` },
          { id: 'reports', label: `PDF reports & delivery (${reports.length})` },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              tab === item.id
                ? 'bg-academy-navy text-white dark:bg-academy-gold dark:text-academy-navy'
                : 'text-academy-navy hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {analytics.loading ? <div className="mt-4"><LoadingState title="Loading academic analytics" /></div> : null}
      {analytics.error ? (
        <div className="mt-4">
          <ErrorState title="Academic analytics unavailable" description={analytics.error} onRetry={() => void refreshAll()} />
        </div>
      ) : null}

      {!analytics.loading && data ? (
        <div className="mt-5 space-y-5">
          {tab === 'analytics' ? (
            <div className="space-y-5">
              {/* Summary KPIs */}
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Overall average</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">
                    {data.summary.overall_average != null ? `${data.summary.overall_average}%` : '—'}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-academy-muted">
                    {data.summary.trend_direction === 'improving' ? <TrendingUp className="h-3.5 w-3.5 text-emerald-600" /> : null}
                    {data.summary.trend_direction === 'declining' ? <TrendingDown className="h-3.5 w-3.5 text-red-600" /> : null}
                    {data.summary.evidence_count >= 2
                      ? `${data.summary.trend_delta > 0 ? '+' : ''}${data.summary.trend_delta}% (${data.summary.trend_direction})`
                      : `${data.summary.evidence_count} evidence point${data.summary.evidence_count === 1 ? '' : 's'}`}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Attendance &amp; hours</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">
                    {data.summary.attendance_rate != null ? `${data.summary.attendance_rate}%` : '—'}
                  </p>
                  <p className="mt-1 text-xs text-academy-muted">
                    {data.summary.approved_sessions} sessions · {data.summary.approved_hours} h
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Submission &amp; grading</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">
                    {data.summary.submission_rate != null ? `${data.summary.submission_rate}%` : '—'}
                  </p>
                  <p className="mt-1 text-xs text-academy-muted">
                    {data.summary.graded_count} graded · {data.summary.pending_grading} awaiting mark
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Objectives &amp; gaps</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white">
                    {data.summary.achieved_goals}/{data.summary.active_goals + data.summary.achieved_goals}
                  </p>
                  <p className="mt-1 text-xs text-academy-muted">
                    {data.summary.gaps_count} learning gap{data.summary.gaps_count === 1 ? '' : 's'} flagged
                  </p>
                </div>
              </div>

              {/* Subject-Level Performance Analytics */}
              <div>
                <h3 className="mb-2 text-sm font-semibold text-academy-navy dark:text-white">Subject-level performance</h3>
                {data.subjects.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                    <table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
                      <thead className="bg-slate-50 dark:bg-white/5">
                        <tr>
                          <th className={th}>Subject</th>
                          <th className={th}>Average</th>
                          <th className={th}>Start &rarr; Latest</th>
                          <th className={th}>Trend</th>
                          <th className={th}>Items</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                        {data.subjects.map((subject) => (
                          <tr key={subject.subject_name}>
                            <td className={`${td} font-semibold text-academy-navy dark:text-white`}>
                              {subject.subject_name}
                              <div className="mt-1.5 h-1.5 w-36 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                                <div
                                  className={`h-full rounded-full ${subject.average_mark >= 65 ? 'bg-emerald-600' : subject.average_mark >= 50 ? 'bg-amber-500' : 'bg-red-600'}`}
                                  style={{ width: `${Math.min(100, Math.max(0, subject.average_mark))}%` }}
                                />
                              </div>
                            </td>
                            <td className={`${td} tabular-nums font-semibold`}>{subject.average_mark}%</td>
                            <td className={`${td} tabular-nums text-academy-muted`}>
                              {subject.earliest_mark}% &rarr; {subject.latest_mark}%
                            </td>
                            <td className={td}>
                              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                subject.trend_direction === 'improving'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : subject.trend_direction === 'declining'
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-slate-100 text-slate-700'
                              }`}>
                                {subject.trend_direction === 'baseline'
                                  ? 'Baseline'
                                  : `${subject.trend_delta > 0 ? '+' : ''}${subject.trend_delta}% · ${subject.trend_direction}`}
                              </span>
                            </td>
                            <td className={`${td} tabular-nums text-academy-muted`}>{subject.evidence_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
                    No graded assignments, baselines, or topic progress records in this date window yet.
                  </p>
                )}
              </div>

              {/* Identified Learning Gaps & Improvement Trend */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-academy-navy dark:text-white">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Identified learning gaps ({data.gaps.length})
                  </h3>
                  {data.gaps.length > 0 ? (
                    <div className="mt-3 space-y-2.5">
                      {data.gaps.map((gap, index) => (
                        <div key={`${gap.subject_name}-${gap.area}-${index}`} className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-academy-navy dark:text-white">
                              {gap.subject_name} · {gap.area}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                              gap.severity === 'high' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {gap.current_score}% · {gap.severity === 'high' ? 'High priority' : 'Focus area'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-academy-muted">{gap.detail}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-academy-muted">
                      No learning gaps below 65% detected in this period.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-academy-navy dark:text-white">
                    <TrendingUp className="h-4 w-4 text-academy-aegean" />
                    Progress trajectory ({data.trend.length})
                  </h3>
                  {data.trend.length > 0 ? (
                    <div className="mt-3 space-y-2">
                      {data.trend.slice(-8).map((point, idx) => (
                        <div key={`${point.date}-${point.label}-${idx}`} className="flex items-center gap-3 text-xs">
                          <span className="w-20 shrink-0 text-academy-muted">{financeDate(point.date)}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex justify-between gap-2">
                              <span className="truncate font-medium text-academy-navy dark:text-white">
                                {point.subject_name}: {point.label}
                              </span>
                              <span className="font-semibold tabular-nums">{point.score}%</span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                              <div
                                className={`h-full rounded-full ${point.score >= 65 ? 'bg-emerald-600' : point.score >= 50 ? 'bg-amber-500' : 'bg-red-600'}`}
                                style={{ width: `${Math.min(100, Math.max(0, point.score))}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-academy-muted">
                      Record assessments or release marks to visualize improvement trends.
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'objectives' ? (
            <div className="space-y-5">
              {/* Individual Learning Objectives */}
              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-academy-navy dark:text-white">
                  <Target className="h-4 w-4 text-academy-aegean" />
                  Individual learning objectives ({data.objectives.length})
                </h3>
                {data.objectives.length > 0 ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {data.objectives.map((goal) => (
                      <div key={goal.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-academy-navy dark:text-white">{goal.title}</p>
                            <p className="text-xs text-academy-muted">
                              {goal.subject || 'General'} · {goal.category}
                              {goal.due_date ? ` · Due ${financeDate(goal.due_date)}` : ''}
                            </p>
                          </div>
                          <StatusBadge value={goal.status} />
                        </div>
                        {goal.description ? <p className="mt-1.5 text-xs text-academy-muted">{goal.description}</p> : null}
                        {goal.target_value != null ? (
                          <div className="mt-2">
                            <div className="flex justify-between text-xs text-academy-muted">
                              <span>Current: {goal.current_value ?? 0} / Target: {goal.target_value}</span>
                              <span>{goal.progress_pct ?? 0}%</span>
                            </div>
                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                              <div className="h-full rounded-full bg-academy-aegean dark:bg-academy-gold" style={{ width: `${goal.progress_pct ?? 0}%` }} />
                            </div>
                          </div>
                        ) : null}
                        {goal.status === 'active' ? (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <input
                              type="number"
                              step="0.1"
                              aria-label={`Current progress for ${goal.title}`}
                              placeholder={goal.current_value != null ? String(goal.current_value) : 'Progress'}
                              className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-white/20 dark:bg-slate-950"
                              value={goalValues[goal.id] ?? ''}
                              onChange={(e) => setGoalValues((c) => ({ ...c, [goal.id]: e.target.value }))}
                            />
                            <button type="button" className={financeSecondary} disabled={busy} onClick={() => void handleUpdateGoal(goal, false)}>
                              Update
                            </button>
                            <button type="button" className={financePrimary} disabled={busy} onClick={() => void handleUpdateGoal(goal, true)}>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark completed
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
                    No individual learning objectives set for {studentName} yet.
                  </p>
                )}
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {/* Add Learning Objective */}
                <form className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10" onSubmit={(e) => void handleCreateGoal(e)}>
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold text-academy-navy dark:text-white">
                    <Plus className="h-4 w-4" />
                    Add learning objective
                  </h4>
                  <FormField label="Objective title">
                    <TextInput required placeholder="e.g. Reach 75% in quadratic equations" value={goalForm.title} onChange={(e) => setGoalForm((c) => ({ ...c, title: e.target.value }))} />
                  </FormField>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Subject">
                      <TextInput value={goalForm.subject} onChange={(e) => setGoalForm((c) => ({ ...c, subject: e.target.value }))} />
                    </FormField>
                    <FormField label="Category">
                      <select className={inputClassName} value={goalForm.category} onChange={(e) => setGoalForm((c) => ({ ...c, category: e.target.value as typeof goalForm.category }))}>
                        <option value="academic">Academic</option>
                        <option value="assignment">Assignment</option>
                        <option value="attendance">Attendance</option>
                        <option value="intervention">Intervention</option>
                        <option value="career">Career</option>
                      </select>
                    </FormField>
                    <FormField label="Current value">
                      <TextInput type="number" step="0.1" placeholder="e.g. 58" value={goalForm.currentValue} onChange={(e) => setGoalForm((c) => ({ ...c, currentValue: e.target.value }))} />
                    </FormField>
                    <FormField label="Target value">
                      <TextInput type="number" step="0.1" placeholder="e.g. 75" value={goalForm.targetValue} onChange={(e) => setGoalForm((c) => ({ ...c, targetValue: e.target.value }))} />
                    </FormField>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Target date">
                      <TextInput type="date" value={goalForm.dueDate} onChange={(e) => setGoalForm((c) => ({ ...c, dueDate: e.target.value }))} />
                    </FormField>
                    <FormField label="Notes">
                      <TextInput value={goalForm.description} onChange={(e) => setGoalForm((c) => ({ ...c, description: e.target.value }))} />
                    </FormField>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-academy-navy dark:text-slate-200">
                    <label className="inline-flex items-center gap-1.5">
                      <input type="checkbox" checked={goalForm.visibleToStudent} onChange={(e) => setGoalForm((c) => ({ ...c, visibleToStudent: e.target.checked }))} />
                      Visible to student &amp; guardians
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input type="checkbox" checked={goalForm.visibleToTutor} onChange={(e) => setGoalForm((c) => ({ ...c, visibleToTutor: e.target.checked }))} />
                      Visible to tutors
                    </label>
                  </div>
                  <button type="submit" className={financePrimary} disabled={busy}>Save objective</button>
                </form>

                {/* Record Baseline Assessment & Upcoming Exams */}
                <div className="space-y-4">
                  <form className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10" onSubmit={(e) => void handleRecordBaseline(e)}>
                    <h4 className="text-sm font-semibold text-academy-navy dark:text-white">Record diagnostic / baseline assessment</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField label="Subject">
                        <TextInput required value={baselineForm.subject} onChange={(e) => setBaselineForm((c) => ({ ...c, subject: e.target.value }))} />
                      </FormField>
                      <FormField label="Assessment label">
                        <TextInput value={baselineForm.levelBand} onChange={(e) => setBaselineForm((c) => ({ ...c, levelBand: e.target.value }))} />
                      </FormField>
                      <FormField label="Score">
                        <TextInput required type="number" step="0.5" min="0" value={baselineForm.score} onChange={(e) => setBaselineForm((c) => ({ ...c, score: e.target.value }))} />
                      </FormField>
                      <FormField label="Total marks">
                        <TextInput required type="number" step="0.5" min="1" value={baselineForm.total} onChange={(e) => setBaselineForm((c) => ({ ...c, total: e.target.value }))} />
                      </FormField>
                    </div>
                    <button type="submit" className={financeSecondary} disabled={busy}>Record assessment</button>
                  </form>

                  <form className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10" onSubmit={(e) => void handleCreateExam(e)}>
                    <h4 className="text-sm font-semibold text-academy-navy dark:text-white">
                      Upcoming exams ({data.exams.length})
                    </h4>
                    {data.exams.length > 0 ? (
                      <ul className="space-y-1 text-xs text-academy-muted">
                        {data.exams.map((exam) => (
                          <li key={exam.id} className="flex justify-between rounded bg-slate-50 px-2.5 py-1.5 dark:bg-white/5">
                            <span className="font-medium text-academy-navy dark:text-white">{exam.subject}: {exam.title}</span>
                            <span>{financeDate(exam.exam_date)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="grid gap-2 sm:grid-cols-3">
                      <TextInput required placeholder="Subject" value={examForm.subject} onChange={(e) => setExamForm((c) => ({ ...c, subject: e.target.value }))} />
                      <TextInput required placeholder="Exam title" value={examForm.title} onChange={(e) => setExamForm((c) => ({ ...c, title: e.target.value }))} />
                      <TextInput required type="date" value={examForm.examDate} onChange={(e) => setExamForm((c) => ({ ...c, examDate: e.target.value }))} />
                    </div>
                    <button type="submit" className={financeSecondary} disabled={busy}>Add exam date</button>
                  </form>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'work' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-academy-navy dark:text-white">
                  <BookOpen className="h-4 w-4 text-academy-aegean" />
                  Assignments, homework &amp; assessments ({data.assignments.length})
                </h3>
                <div className="flex gap-3 text-xs">
                  <Link to="/dashboard/admin/assignments" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                    Manage assignments &rarr;
                  </Link>
                  <Link to="/dashboard/admin/results" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                    Open markbook &rarr;
                  </Link>
                </div>
              </div>
              {data.assignments.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                  <table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
                    <thead className="bg-slate-50 dark:bg-white/5">
                      <tr>
                        <th className={th}>Work item</th>
                        <th className={th}>Type</th>
                        <th className={th}>Subject</th>
                        <th className={th}>Due</th>
                        <th className={th}>Submission</th>
                        <th className={th}>Mark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {data.assignments.map((item) => (
                        <tr key={item.assignment_id}>
                          <td className={`${td} font-medium text-academy-navy dark:text-white`}>{item.title}</td>
                          <td className={`${td} capitalize text-academy-muted`}>{item.work_type}</td>
                          <td className={`${td} text-academy-muted`}>{item.subject_name}</td>
                          <td className={`${td} text-academy-muted`}>{item.due_date ? formatDate(item.due_date) : '—'}</td>
                          <td className={td}><StatusBadge value={item.submission_status} /></td>
                          <td className={`${td} tabular-nums font-semibold`}>
                            {item.marks_awarded != null ? `${item.marks_awarded}%${item.marks_released ? '' : ' (draft)'}` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
                  No published assignments or homework matched for this learner yet.
                </p>
              )}
            </div>
          ) : null}

          {tab === 'lessons' ? (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-academy-navy dark:text-white">
                Tutor feedback &amp; lesson history ({data.lessons.length})
              </h3>
              {data.lessons.length > 0 ? (
                <div className="space-y-2.5">
                  {data.lessons.map((lesson) => (
                    <article key={lesson.session_id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-white/10 dark:bg-white/5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-academy-navy dark:text-white">
                            {financeDate(lesson.date)} · {lesson.subject_name}
                          </span>
                          <span className="ml-2 text-xs text-academy-muted">
                            {lesson.tutor_name} ({lesson.duration_minutes} min)
                          </span>
                        </div>
                        <StatusBadge value={lesson.attendance_status} />
                      </div>
                      <div className="mt-2 grid gap-1.5 text-xs text-academy-muted">
                        {lesson.topics_covered ? <p><strong className="text-academy-navy dark:text-slate-200">Topics covered:</strong> {lesson.topics_covered}</p> : null}
                        {lesson.homework_assigned ? <p><strong className="text-academy-navy dark:text-slate-200">Homework assigned:</strong> {lesson.homework_assigned}</p> : null}
                        {lesson.learner_struggles ? <p><strong className="text-amber-800 dark:text-amber-300">Observed gaps / struggles:</strong> {lesson.learner_struggles}</p> : null}
                        {lesson.student_summary ? <p><strong className="text-academy-navy dark:text-slate-200">Guardian-safe summary:</strong> {lesson.student_summary}</p> : null}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
                  No approved tutoring lessons recorded in this date window yet.
                </p>
              )}
            </div>
          ) : null}

          {tab === 'reports' ? (
            <div className="space-y-5">
              {/* Generate Branded Progress Report */}
              <form className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5" onSubmit={(e) => void handleGenerateReport(e)}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold text-academy-navy dark:text-white">
                      <FileText className="h-4 w-4 text-academy-aegean" />
                      Generate branded PDF progress report
                    </h3>
                    <p className="text-xs text-academy-muted">
                      Captures released marks, subject analytics, learning gaps, objectives, and parent-safe tutor summaries for {financeDate(periodStart)} to {financeDate(periodEnd)}.
                    </p>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <FormField label="Report period label">
                    <TextInput required value={reportForm.periodLabel} onChange={(e) => setReportForm((c) => ({ ...c, periodLabel: e.target.value }))} />
                  </FormField>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-academy-navy dark:text-slate-200">
                      <input type="checkbox" checked={reportForm.guardianVisible} onChange={(e) => setReportForm((c) => ({ ...c, guardianVisible: e.target.checked }))} />
                      Allow authorised guardians to access this report
                    </label>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <FormField label="Executive summary comment">
                    <TextArea
                      placeholder="Overall progress highlights and strengths…"
                      value={reportForm.summaryComment}
                      onChange={(e) => setReportForm((c) => ({ ...c, summaryComment: e.target.value }))}
                    />
                  </FormField>
                  <FormField label="Recommended next steps">
                    <TextArea
                      placeholder="Specific revision targets and how guardians can support at home…"
                      value={reportForm.recommendedActions}
                      onChange={(e) => setReportForm((c) => ({ ...c, recommendedActions: e.target.value }))}
                    />
                  </FormField>
                </div>
                <div className="flex justify-end">
                  <button type="submit" className={financePrimary} disabled={busy}>
                    {busy ? 'Generating…' : 'Generate progress report'}
                  </button>
                </div>
              </form>

              {/* Published Reports & Packet 03 Delivery */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-academy-navy dark:text-white">
                    Published reports &amp; Packet 03 delivery ({reports.length})
                  </h3>
                  <Link to="/dashboard/admin/communications" className="text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                    Open Client Communications &rarr;
                  </Link>
                </div>

                {published.loading ? <LoadingState title="Loading published reports" /> : null}
                {!published.loading && reports.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-academy-muted dark:border-white/15">
                    No progress reports generated for {studentName} yet. Use the form above to publish the first branded PDF report.
                  </p>
                ) : null}

                {reports.length > 0 ? (
                  <div className="space-y-3">
                    {reports.map((report) => (
                      <article key={report.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-900">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-semibold text-academy-navy dark:text-white">{report.report_number}</span>
                              <span className="text-sm font-medium text-academy-navy dark:text-white">{report.period_label}</span>
                              <StatusBadge value={report.guardian_visible ? 'active' : 'inactive'} />
                              <span className="text-xs text-academy-muted">
                                {report.guardian_visible ? 'Guardian visible' : 'Admin only'}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-academy-muted">
                              {financeDate(report.period_start)} – {financeDate(report.period_end)}
                              {report.metrics_json.overall_average != null ? ` · Average ${report.metrics_json.overall_average}%` : ''}
                              {report.metrics_json.attendance_rate != null ? ` · Attendance ${report.metrics_json.attendance_rate}%` : ''}
                              {` · ${report.gaps_json.length} gap${report.gaps_json.length === 1 ? '' : 's'}`}
                            </p>
                            {report.summary_comment ? <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">{report.summary_comment}</p> : null}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={financeSecondary}
                              disabled={downloadingId === report.id}
                              onClick={() => void handleDownloadPdf(report)}
                            >
                              <Download className="h-3.5 w-3.5" />
                              {downloadingId === report.id ? 'Generating…' : 'Download PDF'}
                            </button>
                            <button
                              type="button"
                              className={financeSecondary}
                              disabled={busy}
                              onClick={() => void handleToggleVisibility(report)}
                            >
                              {report.guardian_visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                              {report.guardian_visible ? 'Hide from guardians' : 'Share with guardians'}
                            </button>
                            <button
                              type="button"
                              className={financePrimary}
                              disabled={!report.guardian_visible || deliveringKey === `${report.id}:email`}
                              onClick={() => void handleDeliverReport(report, 'email')}
                            >
                              <Mail className="h-3.5 w-3.5" />
                              {deliveringKey === `${report.id}:email` ? 'Queueing…' : 'Send Email (PDF)'}
                            </button>
                            <button
                              type="button"
                              className={financeSecondary}
                              disabled={!report.guardian_visible || deliveringKey === `${report.id}:whatsapp`}
                              onClick={() => void handleDeliverReport(report, 'whatsapp')}
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              {deliveringKey === `${report.id}:whatsapp` ? 'Queueing…' : 'Send WhatsApp'}
                            </button>
                          </div>
                        </div>

                        {report.deliveries.length > 0 ? (
                          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-white/10">
                            <span className="font-semibold text-academy-muted">Packet 03 deliveries:</span>
                            {report.deliveries.map((msg) => (
                              <span key={msg.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700 dark:bg-white/10 dark:text-slate-200">
                                <span className="uppercase">{msg.channel}</span>
                                <span>&rarr; {msg.recipient_name}</span>
                                <StatusBadge value={msg.status} />
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </article>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
