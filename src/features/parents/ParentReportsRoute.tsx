import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { StatCard } from '../../components/dashboard/StatCard';
import { Card } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { formatDate } from '../../lib/utils/format';
import type { DashboardMetric } from '../../types/lms';
import { downloadProgressReportPdf } from '../admin/adminAcademicRepository';
import { loadParentProgressReports, type ParentPublishedReport, type ParentReportStudent } from './parentReportsRepository';

export function ParentReportsRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadParentProgressReports, []);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const students = data?.students || [];
  const publishedCount = students.reduce((total, student) => total + (student.published_reports?.length ?? 0), 0);
  const metrics: DashboardMetric[] = [
    { label: 'Linked learners', value: String(students.length), helper: 'Learners linked to your guardian profile.', tone: 'teal' },
    { label: 'Released results', value: String(students.reduce((total, student) => total + student.released_results.length, 0)), helper: 'Only tutor/admin released results are shown.', tone: 'amber' },
    { label: 'Published PDF reports', value: String(publishedCount), helper: 'Official progress reports available for download.', tone: 'violet' },
    { label: 'Average mark', value: formatAverage(students.flatMap((student) => student.released_results.map((resultRow) => resultRow.marks_awarded))), helper: 'Across visible released marks.', tone: 'blue' },
  ];

  async function handleDownload(report: ParentPublishedReport) {
    setDownloadingId(report.id);
    setDownloadError(null);
    try {
      await downloadProgressReportPdf(report.id, `${report.report_number}-Progress-Report.pdf`);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Unable to download progress report PDF.');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <DashboardShell title="My child" subtitle="Guardian Reports: a parent-safe learning update with recent evidence, published PDF progress reports, and a clear way to support the next step." section="parent">
      {data ? <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{metrics.map((metric) => <StatCard key={metric.label} metric={metric} />)}</section> : null}
      {downloadError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {downloadError}
        </div>
      ) : null}
      {loading ? <LoadingState title="Loading guardian reports" description="Checking linked learners and released results..." /> : null}
      {error ? <ErrorState title="Guardian reports unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/parent/reports" /> : null}
      {data && !students.length ? (
        <EmptyState title="No reports available" description="Reports appear after an admin links your guardian profile to an active learner and releases results for guardian access." />
      ) : null}
      <section className="grid gap-4">
        {students.map((student) => (
          <ParentStudentReport
            key={student.student_id}
            student={student}
            downloadingId={downloadingId}
            onDownload={(report) => void handleDownload(report)}
          />
        ))}
      </section>
    </DashboardShell>
  );
}

function ParentStudentReport({
  student,
  downloadingId,
  onDownload,
}: {
  student: ParentReportStudent;
  downloadingId: string | null;
  onDownload: (report: ParentPublishedReport) => void;
}) {
  const publishedReports = student.published_reports ?? [];

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-aegean">Parent report</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-950">{student.student_name}</h2>
          <p className="mt-1 text-sm text-slate-600">{[student.grade, student.school].filter(Boolean).join(' | ') || 'Learner profile'}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Average released mark</p>
          <p className="mt-2 text-2xl font-semibold text-slate-950">{student.average_mark == null ? '--' : `${student.average_mark}%`}</p>
        </div>
      </div>

      {publishedReports.length > 0 ? (
        <section className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-brand-aegean" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-900">
              Published progress reports ({publishedReports.length})
            </h3>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {publishedReports.map((report) => (
              <article key={report.id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-950">{report.period_label}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">{report.report_number}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {report.period_start} to {report.period_end}
                    {report.overall_average != null ? ` · Average ${report.overall_average}%` : ''}
                    {report.attendance_rate != null ? ` · Attendance ${report.attendance_rate}%` : ''}
                  </p>
                  {report.summary_comment ? <p className="text-sm text-slate-700">{report.summary_comment}</p> : null}
                  {report.recommended_actions ? (
                    <p className="text-xs text-slate-600">
                      <strong className="text-slate-900">Next steps:</strong> {report.recommended_actions}
                    </p>
                  ) : null}
                  {report.subjects.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {report.subjects.map((subj) => (
                        <span key={subj.subject_name} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                          {subj.subject_name}: {subj.average_mark}%
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <span className="text-xs text-slate-500">
                    {report.published_at ? `Published ${formatDate(report.published_at)}` : 'Published'}
                  </span>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-aegean disabled:opacity-50"
                    disabled={downloadingId === report.id}
                    onClick={() => onDownload(report)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloadingId === report.id ? 'Preparing PDF…' : 'Download PDF'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {student.latest_topic ? (
        <section className="mt-4 rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700">
          <p className="font-semibold text-slate-950">What to focus on now</p>
          <p className="mt-1"><span className="font-semibold">{student.latest_topic.topic}</span> is the current focus area ({student.latest_topic.score}%). Ask your child to explain one worked example, then encourage a short independent practice block.</p>
        </section>
      ) : null}
      {student.learning_progress?.length ? <section className="mt-4 rounded-lg bg-slate-50 p-4 text-sm"><p className="font-semibold text-slate-950">Learning progress</p><p className="mt-1 text-slate-600">{student.completed_learning_activities ?? 0} learning activit{student.completed_learning_activities === 1 ? 'y' : 'ies'} completed.</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{student.learning_progress.slice(0, 4).map((skill) => <div className="rounded-lg bg-white p-3" key={skill.skillName}><p className="font-medium text-slate-950">{skill.skillName}</p><p className="text-slate-600">{parentMasteryLabel(skill.state)}</p></div>)}</div></section> : null}
      <section className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Recent engagement</p><p className="mt-2 font-semibold text-slate-950">{student.session_count} session{student.session_count === 1 ? '' : 's'} · {student.attendance_rate == null ? 'attendance pending' : `${student.attendance_rate}% attendance`}</p><p className="mt-1 text-sm text-slate-600">{student.completed_work_count} task{student.completed_work_count === 1 ? '' : 's'} submitted in the past two weeks.</p></div>
        <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Next tutoring session</p><p className="mt-2 font-semibold text-slate-950">{student.next_session_date ? formatDate(student.next_session_date) : 'Not scheduled yet'}</p><p className="mt-1 text-sm text-slate-600">{student.latest_student_summary || 'Ask your child: “What is the one thing you are fixing next?”'}</p></div>
      </section>
      <div className="mt-5">
        <DataTable
          rows={student.released_results}
          empty="No released results are visible for this learner yet."
          columns={[
            { key: 'assignment', label: 'Assignment', render: (row) => <span className="font-semibold text-slate-950">{row.assignment_title}</span> },
            { key: 'mark', label: 'Mark', render: (row) => `${row.marks_awarded}%` },
            { key: 'feedback', label: 'Feedback', render: (row) => row.feedback || 'Not released' },
            { key: 'released', label: 'Released', render: (row) => formatDate(row.released_at) },
          ]}
        />
      </div>
    </Card>
  );
}

function parentMasteryLabel(state: string) {
  return ({ unassessed: 'Not assessed yet', emerging: 'Building foundations', developing: 'Making progress', secure: 'Confident', retained: 'Secure over time' } as Record<string, string>)[state] ?? 'Learning in progress';
}

function formatAverage(values: number[]) {
  const cleanValues = values.filter(Number.isFinite);
  if (!cleanValues.length) return '--';
  return `${Math.round((cleanValues.reduce((total, value) => total + value, 0) / cleanValues.length) * 10) / 10}%`;
}
