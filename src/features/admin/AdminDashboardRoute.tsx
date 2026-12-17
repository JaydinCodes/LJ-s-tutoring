import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  GraduationCap,
  MessageCircle,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  UserPlus,
  WalletCards,
  type LucideIcon,
} from 'lucide-react';
import { ErrorState, SkeletonCard } from '../../components/dashboard/DashboardDesignSystem';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { formatDate } from '../../lib/utils/format';
import { financeDate, financeToday, formatZar } from './adminFinanceRepository';
import {
  formatActivityAction,
  loadAdminExecutiveDashboard,
  type AdminExecutiveDashboard,
} from './adminExecutiveRepository';
import { CompactDistributionBars, FinancialPerformanceChart } from './AdminDashboardCharts';

type DatePreset = 'this_month' | '30d' | '90d' | '6m' | 'ytd' | 'custom';

const surface = 'rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-slate-900/80';

function rangeForPreset(preset: Exclude<DatePreset, 'custom'>): { from: string; to: string } {
  const todayStr = financeToday();
  const today = new Date(`${todayStr}T00:00:00Z`);
  if (preset === 'this_month') {
    return { from: `${todayStr.slice(0, 7)}-01`, to: todayStr };
  }
  if (preset === 'ytd') {
    return { from: `${todayStr.slice(0, 4)}-01-01`, to: todayStr };
  }
  const start = new Date(today);
  if (preset === '30d') start.setUTCDate(start.getUTCDate() - 29);
  else if (preset === '90d') start.setUTCDate(start.getUTCDate() - 89);
  else if (preset === '6m') start.setUTCMonth(start.getUTCMonth() - 5, 1);
  return { from: start.toISOString().slice(0, 10), to: todayStr };
}

export function AdminDashboardRoute() {
  const initial = useMemo(() => rangeForPreset('this_month'), []);
  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);

  const { data, loading, error, reload } = useAsyncResource(
    () => loadAdminExecutiveDashboard(from, to),
    [from, to],
  );

  function selectPreset(next: Exclude<DatePreset, 'custom'>) {
    const range = rangeForPreset(next);
    setPreset(next);
    setFrom(range.from);
    setTo(range.to);
  }

  return (
    <DashboardShell
      title="Today"
      subtitle="Business performance, tutoring operations, billing, payroll, and academic progress in one view."
      section="admin"
    >
      {/* Period filter & Quick actions bar */}
      <section className={`${surface} space-y-3.5`} aria-label="Dashboard controls and quick actions">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Date range presets">
            {([
              { id: 'this_month', label: 'This month' },
              { id: '30d', label: '30 days' },
              { id: '90d', label: '90 days' },
              { id: '6m', label: '6 months' },
              { id: 'ytd', label: 'YTD' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectPreset(item.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  preset === item.id
                    ? 'bg-academy-navy text-white shadow-sm dark:bg-academy-gold dark:text-academy-navy'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 text-academy-muted">
              <span className="font-semibold">From</span>
              <input
                type="date"
                aria-label="Filter from date"
                value={from}
                max={to}
                onChange={(event) => {
                  setPreset('custom');
                  setFrom(event.target.value);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-academy-navy dark:border-white/15 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-academy-muted">
              <span className="font-semibold">To</span>
              <input
                type="date"
                aria-label="Filter to date"
                value={to}
                min={from}
                onChange={(event) => {
                  setPreset('custom');
                  setTo(event.target.value);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-academy-navy dark:border-white/15 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <button
              type="button"
              aria-label="Refresh dashboard"
              onClick={() => void reload()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-academy-navy transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
          <span className="mr-1 text-[0.68rem] font-bold uppercase tracking-wider text-academy-muted">Quick actions</span>
          <QuickActionChip icon={FilePlus2} label="New invoice" to="/dashboard/admin/invoices" primary />
          <QuickActionChip icon={CalendarDays} label="Schedule session" to="/dashboard/admin/schedule" />
          <QuickActionChip icon={UserPlus} label="Students & guardians" to="/dashboard/admin/students" />
          <QuickActionChip icon={WalletCards} label="Run payroll" to="/dashboard/admin/payroll" />
          <QuickActionChip icon={FileText} label="Progress reports" to="/dashboard/admin/reports" />
          <QuickActionChip icon={MessageCircle} label="Send message" to="/dashboard/admin/communications" />
        </div>
      </section>

      {loading && !data ? <AdminDashboardSkeleton /> : null}
      {error ? <ErrorState title="Admin dashboard unavailable" description={error} onRetry={() => void reload()} /> : null}
      {data ? <ExecutiveDashboardBody data={data} /> : null}
    </DashboardShell>
  );
}

function ExecutiveDashboardBody({ data }: { data: AdminExecutiveDashboard }) {
  const [watchlistTab, setWatchlistTab] = useState<'invoices' | 'payroll'>(
    data.attention.overdue_invoices_count > 0 ? 'invoices' : data.attention.pending_payroll_count > 0 ? 'payroll' : 'invoices',
  );
  const [scheduleTab, setScheduleTab] = useState<'today' | 'upcoming'>(
    data.schedule.today_sessions.length > 0 ? 'today' : 'upcoming',
  );
  const [breakdownTab, setBreakdownTab] = useState<'subjects' | 'grades'>(
    data.academics.subject_averages.length > 0 ? 'subjects' : 'grades',
  );

  const health = data.academics.learner_health;
  const healthTotal = Math.max(1, health.on_track + health.watch + health.at_risk);
  const activeSessions = scheduleTab === 'today' ? data.schedule.today_sessions : data.schedule.upcoming_sessions;

  return (
    <div className="space-y-4">
      {/* Row 1: 4 Executive KPI Cards */}
      <section aria-label="Executive financial and operational KPIs" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={TrendingUp}
          label="Revenue collected"
          value={formatZar(data.finance.revenue)}
          helper={`Billed ${formatZar(data.finance.billed)} in selected period`}
          to="/dashboard/admin/payments"
          tone="emerald"
        />
        <KpiCard
          icon={ReceiptText}
          label="Net profit"
          value={formatZar(data.finance.profit)}
          helper={`Expenses ${formatZar(data.finance.expenses)}${data.finance.profit_margin != null ? ` · ${data.finance.profit_margin}% margin` : ''}`}
          to="/dashboard/admin/payments"
          tone={data.finance.profit < 0 ? 'red' : 'navy'}
        />
        <KpiCard
          icon={AlertTriangle}
          label="Outstanding balance"
          value={formatZar(data.finance.outstanding_balance)}
          helper={
            data.finance.overdue_count > 0
              ? `${data.finance.overdue_count} overdue · ${formatZar(data.finance.overdue_balance)}`
              : 'All current invoices on schedule'
          }
          to="/dashboard/admin/invoices"
          tone={data.finance.overdue_count > 0 ? 'red' : 'gold'}
        />
        <KpiCard
          icon={GraduationCap}
          label="Active learners & tutors"
          value={`${data.enrolment.active_students} / ${data.enrolment.active_tutors}`}
          helper={`${data.enrolment.active_guardians} guardians · +${data.enrolment.new_students_in_period} new in period`}
          to="/dashboard/admin/students"
          tone="aegean"
        />
      </section>

      {/* Row 2: Interactive Financial Performance Chart + Actionable Notifications */}
      <section className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(21rem,0.9fr)]">
        <article className={surface} aria-labelledby="exec-finance-chart-title">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="exec-finance-chart-title" className="font-display text-lg font-semibold text-academy-navy dark:text-white">
                Revenue, expenses &amp; profit
              </h2>
              <p className="text-xs text-academy-muted">Click or hover a month to inspect exact ZAR figures.</p>
            </div>
            <Link to="/dashboard/admin/payments" className="inline-flex items-center gap-1 text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
              Full ledger <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <FinancialPerformanceChart series={data.finance.monthly_series} />
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-white/10">
            <div>
              <span className="text-academy-muted">Tutor payouts</span>
              <p className="font-semibold tabular-nums text-academy-navy dark:text-white">{formatZar(data.finance.payouts)}</p>
            </div>
            <div>
              <span className="text-academy-muted">Operating expenses</span>
              <p className="font-semibold tabular-nums text-academy-navy dark:text-white">{formatZar(data.finance.operating_expenses)}</p>
            </div>
            <div>
              <span className="text-academy-muted">Active allocations</span>
              <p className="font-semibold tabular-nums text-academy-navy dark:text-white">{data.enrolment.active_allocations}</p>
            </div>
          </div>
        </article>

        <article className={surface} aria-labelledby="exec-notifications-title" data-testid="admin-attention-queue">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id="exec-notifications-title" className="flex items-center gap-2 font-display text-lg font-semibold text-academy-navy dark:text-white">
              <BellRing className="h-4 w-4 text-academy-aegean dark:text-academy-gold" />
              Actionable notifications
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
              {data.attention.notifications.length}
            </span>
          </div>

          {data.attention.notifications.length > 0 ? (
            <div className="space-y-2">
              {data.attention.notifications.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        item.severity === 'high' ? 'bg-red-500' : 'bg-amber-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-academy-navy dark:text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs text-academy-muted">{item.detail}</p>
                    </div>
                  </div>
                  <Link
                    to={item.to}
                    className="shrink-0 rounded-lg border border-academy-aegean/40 px-2.5 py-1.5 text-xs font-semibold text-academy-aegean transition hover:bg-academy-aegean hover:text-white dark:border-academy-gold/40 dark:text-academy-gold dark:hover:bg-academy-gold dark:hover:text-academy-navy"
                  >
                    {item.action_label}
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-10 text-center dark:border-emerald-500/20 dark:bg-emerald-500/5">
              <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
              <p className="mt-2 text-sm font-semibold text-academy-navy dark:text-white">All queues are clear</p>
              <p className="mt-1 text-xs text-academy-muted">No overdue invoices, pending payroll approvals, or blocked deliveries.</p>
            </div>
          )}
        </article>
      </section>

      {/* Row 3: Overdue Invoices & Pending Payroll + Today's Sessions & Upcoming Appointments */}
      <section className="grid min-w-0 gap-4 xl:grid-cols-2">
        <article className={surface} aria-labelledby="exec-watchlist-title">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-white/10">
            <h2 id="exec-watchlist-title" className="font-display text-lg font-semibold text-academy-navy dark:text-white">
              Invoices &amp; payroll approvals
            </h2>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-white/5" role="tablist" aria-label="Billing and payroll watchlist">
              <button
                type="button"
                role="tab"
                aria-selected={watchlistTab === 'invoices'}
                onClick={() => setWatchlistTab('invoices')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  watchlistTab === 'invoices'
                    ? 'bg-white text-academy-navy shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-academy-muted hover:text-academy-navy dark:hover:text-white'
                }`}
              >
                Overdue invoices ({data.attention.overdue_invoices_count})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={watchlistTab === 'payroll'}
                onClick={() => setWatchlistTab('payroll')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  watchlistTab === 'payroll'
                    ? 'bg-white text-academy-navy shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-academy-muted hover:text-academy-navy dark:hover:text-white'
                }`}
              >
                Pending payroll ({data.attention.pending_payroll_count})
              </button>
            </div>
          </div>

          {watchlistTab === 'invoices' ? (
            <div className="mt-3 space-y-2">
              {data.attention.overdue_invoices.length > 0 ? (
                data.attention.overdue_invoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3 py-2.5 text-xs dark:border-white/10">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-academy-navy dark:text-white">
                        {inv.invoice_number} · {inv.student_name}
                      </p>
                      <p className="text-academy-muted">Due {financeDate(inv.due_on)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="font-semibold tabular-nums text-red-700 dark:text-red-300">{formatZar(inv.balance)}</span>
                      <StatusBadge value={inv.status} />
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-academy-muted">No overdue student invoices.</p>
              )}
              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-white/10">
                <span className="text-academy-muted">
                  Overdue total: <strong className="text-academy-navy dark:text-white">{formatZar(data.attention.overdue_invoices_total)}</strong>
                </span>
                <Link to="/dashboard/admin/invoices" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                  Manage invoices &rarr;
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {data.attention.pending_payroll.length > 0 ? (
                data.attention.pending_payroll.map((pay) => (
                  <div key={pay.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3 py-2.5 text-xs dark:border-white/10">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-academy-navy dark:text-white">
                        {pay.tutor_name} · {pay.invoice_number}
                      </p>
                      <p className="text-academy-muted">
                        {financeDate(pay.period_start)} – {financeDate(pay.period_end)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="font-semibold tabular-nums text-academy-navy dark:text-white">{formatZar(pay.amount)}</span>
                      <StatusBadge value={pay.status} />
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-academy-muted">No tutor payroll statements awaiting approval or settlement.</p>
              )}
              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-white/10">
                <span className="text-academy-muted">
                  Pending payroll: <strong className="text-academy-navy dark:text-white">{formatZar(data.attention.pending_payroll_total)}</strong>
                </span>
                <Link to="/dashboard/admin/payroll" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                  Open payroll &rarr;
                </Link>
              </div>
            </div>
          )}
        </article>

        <article className={surface} aria-labelledby="exec-schedule-title">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-white/10">
            <h2 id="exec-schedule-title" className="flex items-center gap-2 font-display text-lg font-semibold text-academy-navy dark:text-white">
              <Clock className="h-4 w-4 text-academy-aegean dark:text-academy-gold" />
              Tutoring schedule
            </h2>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-white/5" role="tablist" aria-label="Schedule view">
              <button
                type="button"
                role="tab"
                aria-selected={scheduleTab === 'today'}
                onClick={() => setScheduleTab('today')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  scheduleTab === 'today'
                    ? 'bg-white text-academy-navy shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-academy-muted hover:text-academy-navy dark:hover:text-white'
                }`}
              >
                Today ({data.schedule.today_count})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scheduleTab === 'upcoming'}
                onClick={() => setScheduleTab('upcoming')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  scheduleTab === 'upcoming'
                    ? 'bg-white text-academy-navy shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-academy-muted hover:text-academy-navy dark:hover:text-white'
                }`}
              >
                Upcoming 7d ({data.schedule.upcoming_count})
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {activeSessions.length > 0 ? (
              activeSessions.slice(0, 5).map((session) => (
                <div key={session.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3 py-2.5 text-xs dark:border-white/10">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="w-16 shrink-0 text-center">
                      <p className="font-display text-sm font-semibold text-academy-aegean dark:text-academy-gold">
                        {session.start_time.slice(0, 5)}
                      </p>
                      <p className="text-[0.65rem] text-academy-muted">
                        {scheduleTab === 'today' ? `${session.duration_minutes}m` : financeDate(session.date).slice(0, 6)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-academy-navy dark:text-white">
                        {session.student_name} · {session.tutor_name}
                      </p>
                      <p className="truncate text-academy-muted">
                        {session.topics_covered || `${session.mode} session`}
                      </p>
                    </div>
                  </div>
                  <StatusBadge value={session.status} />
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-academy-muted">
                {scheduleTab === 'today' ? 'No tutoring sessions scheduled for today.' : 'No upcoming sessions in the next 7 days.'}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-white/10">
              <span className="text-academy-muted">
                Period: <strong className="text-academy-navy dark:text-white">{data.schedule.completed_hours_in_period}h</strong>
                {data.schedule.attendance_rate_in_period != null ? ` · ${data.schedule.attendance_rate_in_period}% attendance` : ''}
              </span>
              <div className="flex gap-3">
                <Link to="/dashboard/admin/approvals" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                  Approvals ({data.schedule.pending_approvals_count})
                </Link>
                <Link to="/dashboard/admin/schedule" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
                  Open calendar &rarr;
                </Link>
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Row 4: Academic & Enrolment Performance + Recent Operational Activity */}
      <section className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
        <article className={surface} aria-labelledby="exec-academics-title">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-white/10">
            <h2 id="exec-academics-title" className="flex items-center gap-2 font-display text-lg font-semibold text-academy-navy dark:text-white">
              <Award className="h-4 w-4 text-academy-aegean dark:text-academy-gold" />
              Academic performance &amp; enrolment
            </h2>
            <div className="flex gap-3 text-xs">
              <Link to="/dashboard/admin/results" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold">Markbook</Link>
              <Link to="/dashboard/admin/reports" className="font-semibold text-academy-aegean hover:underline dark:text-academy-gold">Progress reports &rarr;</Link>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <MiniStat label="Avg mark" value={data.academics.average_mark != null ? `${data.academics.average_mark}%` : '—'} />
            <MiniStat label="Released marks" value={String(data.academics.released_results_count)} />
            <MiniStat label="PDF reports" value={String(data.academics.published_reports_count)} />
            <MiniStat label="Objectives met" value={`${data.academics.completed_goals_count}/${data.academics.active_goals_count + data.academics.completed_goals_count}`} />
          </div>

          {/* Learner health bar */}
          <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-academy-navy dark:text-white">Learner academic health</span>
              <span className="flex flex-wrap gap-3 text-academy-muted">
                <strong className="text-emerald-700 dark:text-emerald-300">{health.on_track} on track (65%+)</strong>
                <strong className="text-amber-700 dark:text-academy-gold">{health.watch} watch</strong>
                <strong className="text-red-700 dark:text-red-300">{health.at_risk} at risk (&lt;50%)</strong>
              </span>
            </div>
            <div
              className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
              role="img"
              aria-label={`${health.on_track} on track, ${health.watch} watch, ${health.at_risk} at risk`}
            >
              <span className="bg-emerald-500" style={{ width: `${(health.on_track / healthTotal) * 100}%` }} />
              <span className="bg-academy-gold" style={{ width: `${(health.watch / healthTotal) * 100}%` }} />
              <span className="bg-red-500" style={{ width: `${(health.at_risk / healthTotal) * 100}%` }} />
            </div>
          </div>

          {/* Subject averages vs Enrolment by grade toggle */}
          <div className="mt-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-white/5" role="tablist" aria-label="Academic and enrolment breakdown">
                <button
                  type="button"
                  role="tab"
                  aria-selected={breakdownTab === 'subjects'}
                  onClick={() => setBreakdownTab('subjects')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    breakdownTab === 'subjects'
                      ? 'bg-white text-academy-navy shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-academy-muted hover:text-academy-navy dark:hover:text-white'
                  }`}
                >
                  Subject averages
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={breakdownTab === 'grades'}
                  onClick={() => setBreakdownTab('grades')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    breakdownTab === 'grades'
                      ? 'bg-white text-academy-navy shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-academy-muted hover:text-academy-navy dark:hover:text-white'
                  }`}
                >
                  Enrolment by grade
                </button>
              </div>
              <span className="text-xs text-academy-muted">
                {data.enrolment.total_students} total learners · {data.enrolment.pending_students} pending
              </span>
            </div>

            {breakdownTab === 'subjects' ? (
              <CompactDistributionBars
                unit="%"
                maxOverride={100}
                items={data.academics.subject_averages.map((row) => ({
                  label: row.subject_name,
                  value: row.average_mark,
                  meta: `${row.count} mark${row.count === 1 ? '' : 's'}`,
                }))}
              />
            ) : (
              <CompactDistributionBars
                items={data.enrolment.grade_breakdown.map((row) => ({
                  label: row.grade,
                  value: row.count,
                  meta: `learner${row.count === 1 ? '' : 's'}`,
                }))}
              />
            )}
          </div>
        </article>

        <article className={surface} aria-labelledby="exec-activity-title">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-white/10">
            <h2 id="exec-activity-title" className="flex items-center gap-2 font-display text-lg font-semibold text-academy-navy dark:text-white">
              <Activity className="h-4 w-4 text-academy-aegean dark:text-academy-gold" />
              Recent activity
            </h2>
            <Link to="/dashboard/admin/audit" className="text-xs font-semibold text-academy-aegean hover:underline dark:text-academy-gold">
              Audit trail &rarr;
            </Link>
          </div>

          {data.activity.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-white/10">
              {data.activity.slice(0, 7).map((item) => (
                <Link
                  key={item.id}
                  to={item.to}
                  className="flex items-start justify-between gap-3 py-2.5 text-xs transition hover:bg-slate-50/80 dark:hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold capitalize text-academy-navy dark:text-white">
                      {formatActivityAction(item.action)}
                    </p>
                    <p className="mt-0.5 truncate text-academy-muted">
                      {item.actor_name} · {item.entity_type.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <span className="shrink-0 text-[0.68rem] text-academy-muted">{formatDate(item.created_at)}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-academy-muted">
              Operational audit events will appear here as admins, tutors, and learners use the platform.
            </p>
          )}
        </article>
      </section>
    </div>
  );
}

function QuickActionChip({
  icon: Icon,
  label,
  to,
  primary = false,
}: {
  icon: LucideIcon;
  label: string;
  to: string;
  primary?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
        primary
          ? 'bg-academy-navy text-white hover:bg-academy-aegean dark:bg-academy-gold dark:text-academy-navy'
          : 'border border-slate-200 bg-slate-50 text-academy-navy hover:border-academy-aegean hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:hover:border-academy-gold'
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </Link>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  helper,
  to,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  helper: string;
  to: string;
  tone: 'emerald' | 'navy' | 'red' | 'gold' | 'aegean';
}) {
  const iconTone = {
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    navy: 'bg-slate-100 text-academy-navy dark:bg-white/10 dark:text-white',
    red: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
    gold: 'bg-amber-50 text-amber-800 dark:bg-academy-gold/20 dark:text-academy-gold',
    aegean: 'bg-sky-50 text-academy-aegean dark:bg-sky-500/15 dark:text-sky-300',
  }[tone];

  return (
    <Link
      to={to}
      className={`${surface} group flex flex-col justify-between gap-2.5 transition hover:border-academy-aegean/60 hover:shadow-md dark:hover:border-academy-gold/50`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-academy-muted">{label}</span>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${iconTone}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div>
        <p className="font-display text-2xl font-semibold tabular-nums tracking-tight text-academy-navy dark:text-white">
          {value}
        </p>
        <p className="mt-1 truncate text-xs text-academy-muted">{helper}</p>
      </div>
    </Link>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
      <span className="block text-[0.68rem] font-semibold uppercase tracking-wide text-academy-muted">{label}</span>
      <span className="mt-0.5 block font-display text-xl font-semibold tabular-nums text-academy-navy dark:text-white">{value}</span>
    </div>
  );
}

function AdminDashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(21rem,0.9fr)]">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
