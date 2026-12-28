import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { StatCard } from '../../components/dashboard/StatCard';
import { Card } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { DashboardMetric } from '../../types/lms';
import { loadNgoReports, type NgoAggregateReport } from './ngoReportsRepository';

export function NgoReportsRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadNgoReports, []);
  const reports = data?.reports || [];
  const hasSuppressedReports = reports.some((report) => report.suppressed);
  const sessions = sumReported(reports.map((report) => report.session_count));
  const attendance = sumReported(reports.map((report) => report.attended_session_count));
  const metrics: DashboardMetric[] = [
    { label: 'Partner reports', value: String(reports.length), helper: 'Aggregate rows visible to your partner role.', tone: 'teal' },
    { label: 'Learners', value: String(reports.reduce((total, report) => total + report.student_count, 0)), helper: 'Learner count only, no names exposed.', tone: 'blue' },
    { label: 'Marked submissions', value: formatMetric(sumReported(reports.map((report) => report.marked_submissions))), helper: 'Total marked work across your cohorts.', tone: 'amber' },
  ];

  return (
    <DashboardShell title="Cohort impact" subtitle="NGO Cohort Reports: privacy-protected programme evidence for partner-linked learner cohorts." section="ngo">
      {data ? <section className="grid gap-4 md:grid-cols-3">{metrics.map((metric) => <StatCard key={metric.label} metric={metric} />)}</section> : null}
      {loading ? <LoadingState title="Loading NGO cohort reports" description="Preparing anonymized aggregate rows for visible cohorts..." /> : null}
      {error ? <ErrorState title="NGO reports unavailable" description={error} onRetry={() => void reload()} dashboardHref="/dashboard/ngo/reports" /> : null}
      {data && !reports.length ? (
        <EmptyState title="No cohort reports available" description="Aggregate reports appear after an NGO partner, linked learners, and released results are visible to your account." />
      ) : null}
      {data && reports.length ? (
        <>
        {hasSuppressedReports ? <p role="status">Some outcomes are withheld because the cohort is below the minimum reporting size.</p> : null}
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <ImpactMetric label="Session delivery" value={formatMetric(sessions)} helper="Tutor sessions recorded across your cohorts." />
          <ImpactMetric label="Attendance" value={formatMetric(sessions && attendance != null ? Math.round(attendance / sessions * 100) : null, '%')} helper="Present or late sessions as a share of recorded sessions." />
          <ImpactMetric label="Competency evidence" value={formatMetric(sumReported(reports.map((report) => report.competency_evidence_count)))} helper="Recorded competency evidence across your cohorts." />
          <ImpactMetric label="Interventions shared" value={formatMetric(sumReported(reports.map((report) => report.intervention_count)))} helper="Released feedback items with a next learning action." />
        </section>
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Aggregate reports</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">Rows intentionally exclude learner names, guardian contacts, individual feedback, and raw submission details.</p>
            </div>
          </div>
          <div className="mt-5">
            <DataTable<NgoAggregateReport>
              rows={reports}
              empty="No NGO cohort reports are available yet."
              columns={[
                { key: 'partner', label: 'Partner', render: (row) => <span className="font-semibold text-slate-950">{row.ngo_partner_name}</span> },
                { key: 'learners', label: 'Learners', render: (row) => row.student_count },
                { key: 'availability', label: 'Outcomes', render: (row) => row.suppressed ? 'Withheld' : 'Available' },
                { key: 'results', label: 'Marked work', render: (row) => formatMetric(row.marked_submissions) },
                { key: 'average', label: 'Average competency score', render: (row) => formatMetric(row.average_competency_score, '%') },
                { key: 'attendance', label: 'Attendance', render: (row) => formatMetric(row.attendance_rate, '%') },
                { key: 'evidence', label: 'Competency evidence', render: (row) => formatMetric(row.competency_evidence_count) },
              ]}
            />
          </div>
        </Card>
        </>
      ) : null}
    </DashboardShell>
  );
}

function ImpactMetric({ label, value, helper }: { label: string; value: string; helper: string }) { return <Card><p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-aegean">Delivery & outcomes</p><p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p><p className="mt-1 font-semibold text-slate-950">{label}</p><p className="mt-2 text-sm leading-6 text-slate-600">{helper}</p></Card>; }
function sumReported(values: (number | null)[]): number | null {
  let total = 0;
  for (const value of values) {
    if (value === null) return null;
    total += value;
  }
  return total;
}

function formatMetric(value: number | null, suffix = '') {
  return value === null ? '—' : `${value}${suffix}`;
}
