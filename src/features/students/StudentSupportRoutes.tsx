import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Bell, BookOpen, CalendarDays, ChevronRight, Clock, FileText, GraduationCap, Lock, Moon, Shield, UserRound, UsersRound, type LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { ErrorState, PageShell } from '../../components/dashboard/DashboardDesignSystem';
import { toUserFacingError } from '../../lib/utils/errors';
import discoveryStyles from './student-discovery.css?inline';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { formatDate, southAfricanSessionInstant } from '../../lib/utils/format';
import { useAuth } from '../auth/AuthProvider';
import { loadStudentDashboard } from './studentDashboardRepository';
import { useStudentAssignedTutorsQuery, useStudentDashboardQuery } from './studentQueries';
import { generateWeeklyReport, loadWeeklyReport, loadWeeklyReports, type WeeklyReport } from './studentReportsRepository';

// Community is temporarily disabled: organization scoping, role restrictions,
// moderation, and RLS test coverage do not exist yet for the community RPCs
// (studentCommunityRepository.ts), so no room/message/challenge data is
// fetched or rendered here until that safety work lands.

export function StudentCommunityRoute() {
  return <PageShell title="Community" subtitle="" section="student">
    <section className="discovery">
      <style>{discoveryStyles}</style>
      <div className="discovery-head">
        <UsersRound aria-hidden="true" />
        <h2>Community is temporarily unavailable</h2>
        <p>Study rooms and peer discussions are closed. For help with your work, find your tutor and prepare a question for your next session.</p>
        <div className="discovery-actions">
          <Link className="discovery-primary" to="/dashboard/student/sessions#your-tutor">Tutor support</Link>
          <Link to="/dashboard/student">Back to dashboard</Link>
        </div>
      </div>
    </section>
  </PageShell>;
}

export function StudentTutorSessionsRoute() {
  const { data, loading, error, refetching, reload } = useStudentDashboardQuery();
  const assignedTutors = useStudentAssignedTutorsQuery();
  const tutorPanel = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  const hasDashboard = Boolean(data);
  useEffect(() => {
    if (hasDashboard && hash === '#your-tutor') tutorPanel.current?.focus();
  }, [hasDashboard, hash]);
  const tutors = assignedTutors.data ?? data?.assignedTutors ?? [];
  const now = Date.now();
  const sessions = [...(data?.sessions ?? [])].sort((left, right) =>
    `${left.date}${left.start_time}`.localeCompare(`${right.date}${right.start_time}`));
  const previous = sessions.filter((session) => southAfricanSessionInstant(session.date, session.end_time) < now).reverse();
  const upcoming = sessions.filter((session) => southAfricanSessionInstant(session.date, session.end_time) >= now);

  return <PageShell title="Sessions" subtitle="Your tutoring schedule and follow-up work." section="student">
    <section className="discovery">
      <style>{discoveryStyles}</style>
      {loading && <p role="status">Loading sessions…</p>}
      {error && <ErrorState title="Sessions unavailable" description={error} onRetry={() => void reload()} />}
      {data && <div className="discovery-layout">
        <div>
          <SessionList title="Upcoming sessions" empty="No upcoming sessions are scheduled yet." sessions={upcoming} />
          <SessionList title="Recent sessions" empty="Your recent sessions and follow-up work will appear here." sessions={previous.slice(0, 4)} />
          <button disabled={refetching || assignedTutors.isFetching} type="button"
            onClick={() => void Promise.all([reload(), assignedTutors.refetch()])}>
            {refetching || assignedTutors.isFetching ? 'Refreshing…' : 'Refresh sessions'}
          </button>
        </div>
        <aside>
          <section id="your-tutor" ref={tutorPanel} tabIndex={-1} aria-label="Your tutor">
            <h2>Tutor support</h2>
            {tutors.map(tutor => <p className="tutor-name" key={tutor.id}>
              <UserRound aria-hidden="true" /><strong>{tutor.full_name}</strong>
            </p>)}
            {assignedTutors.isError ? <div role="alert">Could not refresh your tutor details.
              <button type="button" onClick={() => void assignedTutors.refetch()}>Try again</button>
            </div> : !tutors.length && <p>{assignedTutors.isLoading ? 'Loading tutor details…' : 'Your tutor will appear here once assigned.'}</p>}
            <p>Bring the question you got stuck on and your working so you can go through it together.</p>
            <Link to="/dashboard/student/assignments">Open my work <ChevronRight aria-hidden="true" /></Link>
          </section>
        </aside>
      </div>}
    </section>
  </PageShell>;
}

function SessionList({ title, empty, sessions }: { title: string; empty: string; sessions: NonNullable<ReturnType<typeof useStudentDashboardQuery>['data']>['sessions'] }) {
  return <section>
    <h2>{title}</h2>
    {sessions.map(session => <article className="discovery-entry session-time" key={session.id}>
      <div>
        <h3><CalendarDays aria-hidden="true" />{formatDate(session.date)}</h3>
        <p><Clock aria-hidden="true" /> {session.start_time.slice(0, 5)}–{session.end_time.slice(0, 5)}
          {session.location || session.mode ? ` · ${session.location || session.mode}` : ''}
          {session.scheduling_status === 'cancelled' && <strong> · Cancelled</strong>}
        </p>
        {session.topics_covered && <p><strong>Focus</strong> {session.topics_covered}</p>}
        {session.homework_assigned && <p><strong>Follow-up</strong> {session.homework_assigned}</p>}
        {session.student_summary && <p>{session.student_summary}</p>}
      </div>
    </article>)}
    {!sessions.length && <p>{empty}</p>}
  </section>;
}

export function StudentReportsRoute() {
  const { data, loading, error, reload } = useAsyncResource(loadStudentDashboard, []);
  const reports = useAsyncResource(loadWeeklyReports, []);
  const [selectedReport, setSelectedReport] = useState<WeeklyReport | null>(null);
  const [pending, setPending] = useState<'generate' | 'view' | null>(null);
  const detail = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selectedReport) detail.current?.focus();
  }, [selectedReport]);
  const [message, setMessage] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  async function displayReport(id?: string) {
    if (pending) return;
    setPending(id ? 'view' : 'generate');
    setMessage(null);
    setReportError(null);
    try {
      const result = id ? await loadWeeklyReport(id) : await generateWeeklyReport();
      setSelectedReport(result.report);
      if (!id) {
        setMessage('Weekly report generated.');
        await reports.reload();
      }
    } catch (err) {
      setReportError(toUserFacingError(err));
    } finally {
      setPending(null);
    }
  }

  return <PageShell title="Reports" subtitle="Weekly summaries of your sessions, topics and next steps." section="student">
    <section className="discovery">
      <style>{discoveryStyles}</style>
      <div className="discovery-layout">
        <div>
          <div className="discovery-line">
            <h2>Weekly learning reports</h2>
            <button className="discovery-primary" disabled={Boolean(pending)} type="button" onClick={() => void displayReport()}>
              {pending === 'generate' ? 'Generating…' : 'Generate this week'}
            </button>
          </div>
          {message && <p role="status">{message}</p>}
          {reportError && <p role="alert">{reportError}</p>}
          {pending === 'view' && <p role="status">Opening report…</p>}
          {selectedReport && <section tabIndex={-1} ref={detail} aria-label="Report details" className="discovery-block">
            <h2>Report details</h2>
            <WeeklyReportDetail report={selectedReport} />
          </section>}
          {reports.loading && <p role="status">Loading weekly reports…</p>}
          {reports.error && <ErrorState title="Weekly reports unavailable" description={reports.error} onRetry={() => void reports.reload()} />}
          {reports.data && <ResourceList groups={[{
            title: 'Report history',
            rows: reports.data.items.map(report => ({
              icon: FileText, title: 'Weekly learning report',
              meta: `${formatDate(report.week_start || report.weekStart)} – ${formatDate(report.week_end || report.weekEnd)}${report.is_stale ? ' · Update pending' : ''}`,
              actionLabel: 'View', disabled: Boolean(pending), onAction: () => void displayReport(report.id),
            })),
          }]} empty={{ title: 'No reports generated yet', description: 'Generate your first weekly summary when you have activity to review.' }}
            trailing={<button type="button" disabled={reports.loading || Boolean(pending)} onClick={() => void reports.reload()}>Refresh</button>} />}
        </div>
        <aside>
          {loading && <p role="status">Loading learning resources…</p>}
          {error && <ErrorState title="Resources unavailable" description={error} onRetry={() => void reload()} />}
          {data && <ResourceList groups={[
            {
              title: 'Learning',
              rows: [
                { icon: BookOpen, title: 'Assignments', meta: `${data.assignments.length} available`, href: '/dashboard/student/assignments' },
                { icon: GraduationCap, title: 'Progress', meta: 'Marks, skills and school records', href: '/dashboard/student/results' },
              ],
            },
            {
              title: 'Schedule',
              rows: data.classes.length
                ? data.classes.map(item => ({ icon: CalendarDays, title: item.name || item.subject || 'Class',
                  meta: [item.day_of_week, item.start_time, item.location].filter(Boolean).join(' · '), href: '/dashboard/student/sessions' }))
                : [{ icon: CalendarDays, title: 'No class schedule yet', meta: 'Your classes will appear here once linked.' }],
            },
          ]} />}
        </aside>
      </div>
    </section>
  </PageShell>;
}

type ResourceGroup = {
  title: string;
  rows: Array<{
    icon: LucideIcon;
    title: string;
    meta: string;
    href?: string;
    actionLabel?: string;
    disabled?: boolean;
    onAction?: () => void;
  }>;
};

export function ResourceList({ groups, empty, trailing }: { groups: ResourceGroup[]; empty?: { title: string; description: string }; trailing?: ReactNode }) {
  return <div>{groups.map(group => <section key={group.title} className="discovery-block">
    <div className="discovery-line"><h2>{group.title}</h2>{trailing}</div>
    {group.rows.map(row => <ResourceRow key={`${group.title}-${row.title}-${row.meta}`} {...row} />)}
    {empty && !group.rows.length && <><h3>{empty.title}</h3><p>{empty.description}</p></>}
  </section>)}</div>;
}

export function ResourceRow({ icon: Icon, title, meta, href, actionLabel, disabled, onAction }: ResourceGroup['rows'][number]) {
  const content = <>
    <Icon aria-hidden="true" />
    <span><strong>{title}</strong><small>{meta}</small></span>
  </>;
  if (href) return <Link className="discovery-row" to={href}>{content}<ChevronRight aria-hidden="true" /></Link>;
  if (actionLabel) return <button className="discovery-row" type="button" disabled={disabled} onClick={onAction}>
    {content}{actionLabel}<ChevronRight aria-hidden="true" />
  </button>;
  return <div className="discovery-row">{content}</div>;
}

export function StudentSettingsRoute() {
  const auth = useAuth();
  const profile = auth.profile;

  return (
    <PageShell
      title="Settings"
      subtitle="Profile, account, notifications, privacy, and appearance preferences."
      section="student"
    >
      <section className="space-y-4">
        <div className="academy-major-surface">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-academy-gold">Student settings</p>
          <h2 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-normal text-white sm:text-5xl">{profile?.full_name || 'Your profile'}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-academy-parchment">Manage the core preferences for your student portal experience.</p>
        </div>
        <SettingsGroup title="Profile">
          <SettingsRow icon={UserRound} label="Name" value={profile?.full_name || 'Pending'} />
          <SettingsRow icon={FileText} label="Email" value={profile?.email || 'Pending'} />
          <SettingsRow icon={GraduationCap} label="Role" value={profile?.role || 'Student'} />
        </SettingsGroup>
        <SettingsGroup title="Account">
          <SettingsRow icon={Bell} label="Notifications" value="Learning reminders enabled" />
          <SettingsRow icon={Lock} label="Password and sign-in" value="Managed by secure login" />
        </SettingsGroup>
        <SettingsGroup title="Privacy">
          <SettingsRow icon={Shield} label="Learner data" value="Private to your account" />
          <SettingsRow icon={FileText} label="Reports" value="Shared only with authorised guardians or partners" />
        </SettingsGroup>
        <SettingsGroup title="Appearance">
          <SettingsRow icon={Moon} label="Theme" value="Uses your device setting" />
        </SettingsGroup>
      </section>
    </PageShell>
  );
}

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-ios-lg border border-white/70 bg-white/[0.48] p-4 shadow-academy-inset backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.035]">
      <h2 className="mb-2 text-lg font-semibold text-academy-ink dark:text-academy-parchment">{title}</h2>
      <div className="divide-y divide-slate-950/5 dark:divide-white/10">{children}</div>
    </section>
  );
}

export function SettingsRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="academy-row">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-ios bg-slate-950/[0.04] text-academy-aegean dark:bg-white/[0.06] dark:text-academy-gold">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-academy-ink dark:text-academy-parchment">{label}</p>
        <p className="truncate text-xs text-academy-muted">{value}</p>
      </div>
    </div>
  );
}


function WeeklyReportDetail({ report }: { report: WeeklyReport }) {
  const payload = report.payload;
  const topicProgress = (payload?.topicProgress || []).map(
    (item) => `${item.subject} — ${item.topic}: ${item.completion}%`,
  );
  return (
    <div className="weekly-summary">
      {report.is_stale ? (
        <p>
          This is a saved snapshot. Updated marks or sessions may not be reflected yet.
        </p>
      ) : null}
      <dl>
        <DetailLine label="Week" value={`${formatDate(report.weekStart || report.week_start)} - ${formatDate(report.weekEnd || report.week_end)}`} />
        <DetailLine label="Generated" value={formatDate(report.createdAt || report.created_at)} />
        <DetailLine label="Snapshot as of" value={formatDate(report.source_watermark || report.createdAt || report.created_at)} />
        <DetailLine label="Sessions attended" value={String(payload?.metrics.sessionsAttended ?? 'Unavailable')} />
        <DetailLine label="Minutes studied" value={String(payload?.metrics.timeStudiedMinutes ?? 'Unavailable')} />
      </dl>
      <ReportList title="Topic progress" items={topicProgress} />
      <ReportList title="Tutor notes this week" items={payload?.tutorNotesSummary || []} />
      <ReportList title="Goals for next week" items={payload?.goalsNextWeek || []} />
    </div>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ReportList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) {
    return null;
  }
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}
      </ul>
    </div>
  );
}
