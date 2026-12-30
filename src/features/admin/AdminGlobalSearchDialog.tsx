import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  FileText,
  GraduationCap,
  Home,
  MessageCircle,
  Search,
  TrendingUp,
  UsersRound,
  WalletCards,
  X,
} from 'lucide-react';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useModalDialog } from '../../hooks/useModalDialog';
import { runAdminGlobalSearch, type GlobalSearchHit } from './adminExecutiveRepository';

const adminQuickDestinations = [
  { label: 'Executive Dashboard', subtitle: 'Revenue, schedule, enrolment & alerts', to: '/dashboard/admin', keywords: 'today home overview revenue profit' },
  { label: 'Finance & Ledger', subtitle: 'Charges, receipts, expenses & P&L', to: '/dashboard/admin/payments', keywords: 'payments bills money expenses profit' },
  { label: 'Student Invoices', subtitle: 'Draft, issue, PDF & overdue invoices', to: '/dashboard/admin/invoices', keywords: 'invoice billing pdf overdue receipt' },
  { label: 'Tutor Payroll', subtitle: 'Approvals, adjustments & payslips', to: '/dashboard/admin/payroll', keywords: 'payroll payout payslip salary bonus' },
  { label: 'Students & Guardians', subtitle: 'Profiles, households, rates & history', to: '/dashboard/admin/students', keywords: 'learners parents household archive' },
  { label: 'Tutors', subtitle: 'Profiles, availability & allocations', to: '/dashboard/admin/tutors', keywords: 'teachers vetting rates' },
  { label: 'Tutoring Schedule', subtitle: 'Calendar, appointments & attendance', to: '/dashboard/admin/schedule', keywords: 'calendar sessions bookings recurring' },
  { label: 'Client Communications', subtitle: 'Email, WhatsApp, templates & outbox', to: '/dashboard/admin/communications', keywords: 'messages email whatsapp reminders' },
  { label: 'Academic Progress & PDF Reports', subtitle: 'Analytics, gaps, goals & report delivery', to: '/dashboard/admin/reports', keywords: 'progress report pdf analytics objectives gaps' },
  { label: 'Classes & Moodle Sync', subtitle: 'Cohorts, enrolments & 1-click Moodle course sync', to: '/dashboard/admin/classes', keywords: 'classes cohorts moodle sync enrolments students' },
  { label: 'Assignments', subtitle: 'Create and manage learner assignments', to: '/dashboard/admin/assignments', keywords: 'assignments worksheets drafts homework' },
  { label: 'AI Marking', subtitle: 'Review marks and publish approved results', to: '/dashboard/admin/ai-grading', keywords: 'ai grading pending approval retry' },
  { label: 'Results', subtitle: 'Marks, feedback and result release', to: '/dashboard/admin/results', keywords: 'markbook marks grading submissions' },
  { label: 'Audit Trail', subtitle: 'Complete governance & security log', to: '/dashboard/admin/audit', keywords: 'security log compliance' },
];

export function AdminGlobalSearchControl() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        aria-label="Open global admin search"
        onClick={() => setOpen(true)}
        className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-medium text-academy-muted shadow-sm transition hover:border-academy-aegean hover:text-academy-navy dark:border-white/10 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-academy-gold dark:hover:text-white"
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden md:inline">Search learners, invoices, tutors…</span>
        <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[0.65rem] text-slate-500 dark:border-white/15 dark:bg-white/5 dark:text-slate-400 lg:inline">
          Ctrl K
        </kbd>
      </button>
      {open ? <AdminGlobalSearchDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AdminGlobalSearchDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  useModalDialog({ dialogRef, onClose, open: true });

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setDebouncedQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const search = useAsyncResource(
    () => runAdminGlobalSearch(debouncedQuery),
    [debouncedQuery],
  );

  const matchingPages = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return adminQuickDestinations.slice(0, 6);
    return adminQuickDestinations.filter((item) =>
      `${item.label} ${item.subtitle} ${item.keywords}`.toLowerCase().includes(q),
    );
  }, [deferredQuery]);

  const sections: Array<{ label: string; icon: typeof Search; hits: GlobalSearchHit[] }> = useMemo(() => {
    const data = search.data;
    if (!data) return [];
    return [
      { label: 'Students', icon: GraduationCap, hits: data.students },
      { label: 'Guardians & households', icon: Home, hits: data.guardians },
      { label: 'Tutors', icon: UsersRound, hits: data.tutors },
      { label: 'Invoices', icon: WalletCards, hits: data.invoices },
      { label: 'Progress reports', icon: FileText, hits: data.reports },
      { label: 'Assignments', icon: BookOpen, hits: data.assignments },
    ].filter((group) => group.hits.length > 0);
  }, [search.data]);

  function go(to: string) {
    onClose();
    void navigate(to);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 pt-16 backdrop-blur-[2px]"
      data-lenis-prevent
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Global admin search"
        tabIndex={-1}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-slate-900"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10">
          <Search className="h-5 w-5 shrink-0 text-academy-aegean dark:text-academy-gold" aria-hidden="true" />
          <input
            type="search"
            data-modal-initial-focus
            aria-label="Search across students, guardians, tutors, invoices, reports, and pages"
            placeholder="Search students, guardians, tutors, invoice numbers, reports, or pages…"
            className="w-full bg-transparent text-sm text-academy-navy outline-none placeholder:text-slate-400 dark:text-white"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            type="button"
            aria-label="Close global search"
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto p-4" data-lenis-prevent>
          {query.trim().length >= 2 ? (
            search.loading || debouncedQuery !== query.trim() ? (
              <p role="status" className="py-4 text-center text-sm text-academy-muted">Searching live records…</p>
            ) : search.error ? (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">
                {search.error}
              </p>
            ) : sections.length > 0 ? (
              sections.map((section) => {
                const Icon = section.icon;
                return (
                  <div key={section.label}>
                    <p className="mb-1.5 flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wider text-academy-muted">
                      <Icon className="h-3.5 w-3.5" />
                      {section.label}
                    </p>
                    <div className="space-y-1">
                      {section.hits.map((hit) => (
                        <button
                          key={`${section.label}-${hit.id}`}
                          type="button"
                          onClick={() => go(hit.to)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-white/10"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-academy-navy dark:text-white">{hit.title}</p>
                            <p className="truncate text-xs text-academy-muted">{hit.subtitle}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <StatusBadge value={hit.status} />
                            <ArrowRight className="h-3.5 w-3.5 text-academy-muted" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="py-2 text-center text-xs text-academy-muted">No database records matched “{debouncedQuery}”.</p>
            )
          ) : null}

          {matchingPages.length > 0 ? (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wider text-academy-muted">
                <TrendingUp className="h-3.5 w-3.5" />
                {deferredQuery.trim() ? 'Matching admin workspaces' : 'Quick jump'}
              </p>
              <div className="grid gap-1 sm:grid-cols-2">
                {matchingPages.map((dest) => (
                  <button
                    key={dest.to}
                    type="button"
                    onClick={() => go(dest.to)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-3 py-2 text-left transition hover:border-academy-aegean hover:bg-slate-50 dark:border-white/10 dark:hover:border-academy-gold dark:hover:bg-white/5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-academy-navy dark:text-white">{dest.label}</p>
                      <p className="truncate text-[0.7rem] text-academy-muted">{dest.subtitle}</p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-academy-muted" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[0.7rem] text-academy-muted dark:border-white/10 dark:bg-slate-950/60">
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" /> Schedule</span>
            <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" /> Comms</span>
          </span>
          <span>Press Esc to close</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
