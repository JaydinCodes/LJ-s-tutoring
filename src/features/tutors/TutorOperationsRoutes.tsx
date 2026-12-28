import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { Card } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { FormField, TextArea } from '../../components/ui/FormField';
import { ErrorState, InlineFeedback, LoadingState } from '../../components/ui/State';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { toUserFacingError } from '../../lib/utils/errors';
import { formatDate } from '../../lib/utils/format';
import {
  loadTutorReport,
  loadTutorReports,
  loadTutorRiskScores,
  loadTutorSessions,
  regenerateTutorReport,
  saveTutorSessionReport,
  submitTutorSession,
  type TutorRiskScore,
  type TutorSession,
  type TutorWeeklyReport,
} from './tutorOperationsRepository';

const emptySessions: TutorSession[] = [];

export function TutorSessionsRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadTutorSessions, []);
  const sessions = data?.sessions ?? emptySessions;
  const [selected, setSelected] = useState<TutorSession | null>(null);
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const studentId = searchParams.get('studentId');
    if (studentId && !selected) setSelected(sessions.find((session) => session.student_id === studentId) || null);
  }, [searchParams, selected, sessions]);

  return (
    <DashboardShell title="Teach" subtitle="Record session evidence, set a specific follow-up, and prepare the learner’s next step." section="tutor">
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_460px]">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Sessions</h2>
              <p className="mt-1 text-sm text-slate-600">Open a draft session to capture the objective, misconception, evidence, follow-up, and parent-safe summary.</p>
            </div>
            <button className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white" onClick={() => void reload()}>Refresh</button>
          </div>
          {loading ? <LoadingState title="Loading sessions" description="Fetching tutor sessions and report workflow status..." /> : null}
          {error ? <ErrorState title="Sessions unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/tutor" /> : null}
          <div className="mt-5">
            <DataTable<TutorSession>
              rows={sessions}
              empty="No tutor sessions are available yet."
              columns={[
                { key: 'student', label: 'Student', render: (row) => <span className="font-semibold text-slate-950">{row.student_name || row.studentName || 'Student'}</span> },
                { key: 'date', label: 'Date', render: (row) => formatDate(row.date) },
                { key: 'time', label: 'Time', render: (row) => `${String(row.start_time || row.startTime || '').slice(0, 5)}-${String(row.end_time || row.endTime || '').slice(0, 5)}` },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
                { key: 'action', label: 'Action', render: (row) => <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800" onClick={() => setSelected(row)}>Open</button> },
              ]}
            />
          </div>
        </Card>

        <SessionReportPanel session={selected} onSaved={async () => { await reload(); }} />
      </section>
    </DashboardShell>
  );
}

export function TutorReportsRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadTutorReports, []);
  const [selectedReport, setSelectedReport] = useState<TutorWeeklyReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function openReport(reportId: string) {
    setBusy(true);
    setActionError(null);
    try {
      const result = await loadTutorReport(reportId);
      setSelectedReport(result.report);
    } catch (err) {
      setActionError(toUserFacingError(err));
    } finally {
      setBusy(false);
    }
  }

  async function regenerate(studentId?: string, weekStart?: string) {
    if (!studentId || !weekStart) {
      return;
    }
    setBusy(true);
    setMessage(null);
    setActionError(null);
    try {
      const result = await regenerateTutorReport(studentId, weekStart);
      setSelectedReport(result.report);
      setMessage('Report regenerated.');
      await reload();
    } catch (err) {
      setActionError(toUserFacingError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardShell title="Tutor Reports" subtitle="Weekly learner reports for tutor-linked students." section="tutor">
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Report history</h2>
              <p className="mt-1 text-sm text-slate-600">Review generated weekly reports and regenerate for linked students when needed.</p>
            </div>
            <button className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white" onClick={() => void reload()}>Refresh</button>
          </div>
          {loading ? <LoadingState title="Loading reports" description="Fetching weekly reports for linked learners..." /> : null}
          {error ? <ErrorState title="Reports unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/tutor" /> : null}
          {message ? <p className="mt-4 text-sm font-semibold text-emerald-700">{message}</p> : null}
          {actionError ? <InlineFeedback>{actionError}</InlineFeedback> : null}
          <div className="mt-5 space-y-3">
            {(data?.items || []).map((report) => (
              <article key={report.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-950">{report.student_name || 'Student report'}</p>
                    <p className="mt-1 text-sm text-slate-600">{formatDate(report.week_start || report.weekStart)} - {formatDate(report.week_end || report.weekEnd)}</p>
                    <p className="mt-1 text-xs text-slate-500">Created {formatDate(report.created_at || report.createdAt)}</p>
                    {report.is_stale ? <p className="mt-2 text-xs font-semibold text-amber-700">Update pending — regenerate to reflect changed source data.</p> : null}
                  </div>
                  <div className="flex gap-2">
                    <button disabled={busy} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 disabled:opacity-60" onClick={() => void openReport(report.id)}>View</button>
                    <button disabled={busy || !report.student_id || !(report.week_start || report.weekStart)} className="rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60" onClick={() => void regenerate(report.student_id, report.week_start || report.weekStart)}>Regenerate</button>
                  </div>
                </div>
              </article>
            ))}
            {data && !data.items.length ? <EmptyState title="No reports yet" description="Weekly reports will appear for linked students once generated." /> : null}
          </div>
        </Card>

        <Card>
          <h2 className="text-xl font-semibold text-slate-950">Report details</h2>
          {selectedReport ? <ReportDetail report={selectedReport} /> : <EmptyState title="No report selected" description="Open a report to inspect its weekly summary." />}
        </Card>
      </section>
    </DashboardShell>
  );
}

export function TutorRiskRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadTutorRiskScores, []);

  return (
    <DashboardShell title="Learner Risk Monitor" subtitle="Risk and momentum signals for students linked to the current tutor." section="tutor">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">Risk scores</h2>
            <p className="mt-1 text-sm text-slate-600">Use these as support prompts, not as labels for learners.</p>
          </div>
          <button className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white" onClick={() => void reload()}>Refresh</button>
        </div>
        {loading ? <LoadingState title="Loading risk scores" description="Preparing learner support signals..." /> : null}
        {error ? <ErrorState title="Risk scores unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/tutor" /> : null}
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          {(data?.items || []).map((score, index) => <RiskCard key={score.id || score.studentId || score.student_id || index} score={score} />)}
          {data && !data.items.length ? <EmptyState title="No risk scores available" description="Predictive signals will appear once enough learner activity exists." /> : null}
        </div>
      </Card>
    </DashboardShell>
  );
}

function SessionReportPanel({ session, onSaved }: { session: TutorSession | null; onSaved: () => Promise<void> }) {
  const [attendanceStatus, setAttendanceStatus] = useState('present');
  const [topicsCovered, setTopicsCovered] = useState('');
  const [learnerStruggles, setLearnerStruggles] = useState('');
  const [homeworkAssigned, setHomeworkAssigned] = useState('');
  const [studentSummary, setStudentSummary] = useState('');
  const [tutorPrivateNotes, setTutorPrivateNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    hydrate(session);
  }, [session]);

  function hydrate(next: TutorSession | null) {
    setAttendanceStatus(next?.attendance_status || 'present');
    setTopicsCovered(next?.topics_covered || '');
    setLearnerStruggles(next?.learner_struggles || '');
    setHomeworkAssigned(next?.homework_assigned || '');
    setStudentSummary(next?.student_summary || next?.notes || '');
    setTutorPrivateNotes(next?.tutor_private_notes || '');
    setMessage(null);
    setError(null);
  }

  async function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!session) {
      setError('Select a session first.');
      return;
    }
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await saveTutorSessionReport(session.id, { attendanceStatus, topicsCovered, learnerStruggles, homeworkAssigned, studentSummary, tutorPrivateNotes });
      setMessage('Report draft saved.');
      await onSaved();
    } catch (err) {
      setError(toUserFacingError(err));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!session) {
      setError('Select a session first.');
      return;
    }
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await submitTutorSession(session.id);
      setMessage('Report submitted for admin review.');
      await onSaved();
    } catch (err) {
      setError(toUserFacingError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="text-xl font-semibold text-slate-950">Session report</h2>
      {session ? (
        <p className="mt-1 text-sm text-slate-600">{session.student_name || session.studentName || 'Student'} | {formatDate(session.date)} | <StatusBadge value={session.status} /></p>
      ) : <p className="mt-1 text-sm text-slate-600">Select a session to edit its report.</p>}
      <form className="mt-5 grid gap-4" onSubmit={(event) => void save(event)}>
        <FormField label="Attendance">
          <select className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950" value={attendanceStatus} onChange={(event) => setAttendanceStatus(event.target.value)}>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="absent">Absent</option>
            <option value="excused">Excused</option>
          </select>
        </FormField>
        <FormField label="Topics and objective" hint="What did you teach, and what should the learner be able to do next?"><TextArea value={topicsCovered} onChange={(event) => setTopicsCovered(event.target.value)} placeholder="Factorisation: expand and simplify two binomials independently." /></FormField>
        <FormField label="Misconception or struggle" hint="Capture one specific issue that should shape the next lesson."><TextArea value={learnerStruggles} onChange={(event) => setLearnerStruggles(event.target.value)} placeholder="Confuses a negative coefficient when expanding brackets." /></FormField>
        <FormField label="Follow-up action" hint="Homework, targeted practice, correction, or discussion to check next time."><TextArea value={homeworkAssigned} onChange={(event) => setHomeworkAssigned(event.target.value)} placeholder="Redo worksheet questions 4–6 without notes; bring one question to discuss." /></FormField>
        <FormField label="Parent-safe summary" hint="Plain, encouraging wording that can appear in the learner’s report."><TextArea value={studentSummary} onChange={(event) => setStudentSummary(event.target.value)} placeholder="We practised factorisation. The next step is a short revision block on signs when expanding brackets." /></FormField>
        <FormField label="Private tutor notes"><TextArea value={tutorPrivateNotes} onChange={(event) => setTutorPrivateNotes(event.target.value)} /></FormField>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy || !session || session.status !== 'DRAFT'} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60" type="submit">
            {busy ? 'Saving...' : 'Save draft'}
          </button>
          <button disabled={busy || !session || session.status !== 'DRAFT'} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={() => void submit()}>
            Submit report
          </button>
        </div>
        {message ? <p className="text-sm font-semibold text-emerald-700">{message}</p> : null}
        {error ? <InlineFeedback>{error}</InlineFeedback> : null}
      </form>
    </Card>
  );
}

function ReportDetail({ report }: { report: TutorWeeklyReport }) {
  const payload = report.payload;
  return (
    <div className="mt-4 space-y-4">
      {report.is_stale ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          This saved snapshot is stale. Regenerate it before relying on it for a current review.
        </p>
      ) : null}
      <dl className="grid gap-3 text-sm">
        <DetailLine label="Week" value={`${formatDate(report.weekStart || report.week_start)} - ${formatDate(report.weekEnd || report.week_end)}`} />
        <DetailLine label="Generated" value={formatDate(report.createdAt || report.created_at)} />
        <DetailLine label="Snapshot as of" value={formatDate(report.source_watermark || report.createdAt || report.created_at)} />
        <DetailLine label="Sessions" value={String(payload?.metrics.sessionsAttended ?? 0)} />
        <DetailLine label="Minutes" value={String(payload?.metrics.timeStudiedMinutes ?? 0)} />
      </dl>
      {(payload?.topicProgress || []).map((item, index) => (
        <p key={`${item.subject}-${item.topic}-${index}`} className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          {item.subject} — {item.topic}: {item.completion}%
        </p>
      ))}
      {(payload?.tutorNotesSummary || []).length ? (
        <div>
          <p className="text-sm font-semibold text-slate-950">Tutor notes this week</p>
          <ul className="mt-2 space-y-2 text-sm text-slate-600">
            {(payload?.tutorNotesSummary || []).map((note, index) => (
              <li key={index} className="rounded-lg bg-slate-50 p-3">{note}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {(payload?.goalsNextWeek || []).length ? (
        <div>
          <p className="text-sm font-semibold text-slate-950">Goals for next week</p>
          <ul className="mt-2 space-y-2 text-sm text-slate-600">
            {(payload?.goalsNextWeek || []).map((goal, index) => (
              <li key={index} className="rounded-lg bg-slate-50 p-3">{goal}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

function RiskCard({ score }: { score: TutorRiskScore }) {
  const reasons = score.reasons || score.modelReasons || [];
  const risk = score.riskScore ?? score.risk_score;
  const momentum = score.momentumScore ?? score.momentum_score;
  return (
    <article className="rounded-lg border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-950">{score.studentName || score.student_name || 'Student'}</h3>
          <p className="mt-1 text-sm text-slate-600">Momentum: {momentum ?? 'Pending'}</p>
        </div>
        <StatusBadge value={risk == null ? 'pending' : risk >= 70 ? 'high_risk' : risk >= 40 ? 'watch' : 'stable'} />
      </div>
      <div className="mt-4 h-2 rounded-full bg-slate-100">
        <div className="h-2 rounded-full bg-amber-500" style={{ width: `${Math.max(0, Math.min(100, Number(risk || 0)))}%` }} />
      </div>
      <div className="mt-4 space-y-2 text-sm text-slate-600">
        {reasons.map((reason, index) => (
          <p key={index} className="rounded-lg bg-slate-50 p-3">
            {typeof reason === 'string' ? reason : reason.label || reason.detail || 'Support signal'}
          </p>
        ))}
        {!reasons.length ? <p>No model reasons supplied yet.</p> : null}
      </div>
    </article>
  );
}
