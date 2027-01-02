import type { ReactNode, Ref } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  ListChecks,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock,
  Compass,
  Ellipsis,
  FileText,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserPlus,
  UsersRound,
  WalletCards,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigationType } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthProvider';
import { signOut } from '../../features/auth/authService';
import { AdminGlobalSearchControl } from '../../features/admin/AdminGlobalSearchDialog';
import { useStudentNotifications } from '../../features/students/useStudentNotifications';
import { NotificationDialog } from '../../features/students/StudentNotificationsPanel';
import { useModalDialog } from '../../hooks/useModalDialog';

type DashboardNavItem = {
  to: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
};

type DashboardNavGroup = {
  label: string;
  items: DashboardNavItem[];
};

const navigation = {
  student: [
    {
      label: 'Learning',
      items: [
        { to: '/dashboard/student', label: 'Home', icon: Home },
        { to: '/dashboard/student/learning', label: 'Learn', icon: BookOpen },
        { to: '/dashboard/student/assignments', label: 'Assignments', icon: ClipboardList },
        { to: '/dashboard/student/results', label: 'Progress', icon: Trophy },
      ],
    },
    { label: 'Discovery and support', items: [
      { to: '/dashboard/student/careers', label: 'Careers', icon: Compass },
      { to: '/dashboard/student/sessions#your-tutor', label: 'Tutor support', icon: GraduationCap },
      { to: '/dashboard/student/sessions', label: 'Sessions', icon: CalendarDays },
      { to: '/dashboard/student/reports', label: 'Reports', icon: FileText },
      { to: '/dashboard/student/community', label: 'Community', icon: UsersRound },
    ] },
    { label: 'Account', items: [{ to: '/dashboard/student/settings', label: 'Settings', icon: Settings }] },
  ],
  tutor: [
    {
      label: 'Overview',
      items: [{ to: '/dashboard/tutor', label: 'Today', icon: LayoutDashboard }],
    },
    {
      label: 'Teaching',
      items: [
        { to: '/dashboard/tutor/assignments', label: 'Assignments', icon: ClipboardList },
        { to: '/dashboard/tutor/submissions', label: 'AI Marking', icon: Sparkles },
        { to: '/dashboard/tutor/results', label: 'Results', icon: Trophy },
      ],
    },
    {
      label: 'Account',
      items: [{ to: '/dashboard/tutor/settings', label: 'Settings', icon: Settings }],
    },
  ],
  admin: [
    {
      label: 'Overview',
      items: [
        { to: '/dashboard/admin', label: 'Today', icon: LayoutDashboard },
        { to: '/dashboard/admin/actions', label: 'Action centre', icon: ListChecks },
      ],
    },
    {
      label: 'Client care',
      items: [
        { to: '/dashboard/admin/communications', label: 'Communications', icon: MessageCircle },
        { to: '/dashboard/admin/schedule', label: 'Tutoring schedule', icon: CalendarDays },
      ],
    },
    {
      label: 'Finance',
      items: [
        { to: '/dashboard/admin/payments', label: 'Finance', icon: WalletCards },
        { to: '/dashboard/admin/invoices', label: 'Invoices', icon: FileText },
        { to: '/dashboard/admin/payroll', label: 'Payroll', icon: TrendingUp },
      ],
    },
    {
      label: 'Learners',
      items: [
        { to: '/dashboard/admin/students', label: 'Learners & guardians', shortLabel: 'Learners', icon: GraduationCap },
        { to: '/dashboard/admin/tutors', label: 'Tutors', icon: UsersRound },
        { to: '/dashboard/admin/allocations', label: 'Allocations', icon: Target },
        { to: '/dashboard/admin/users', label: 'Accounts', icon: UserPlus },
      ],
    },
    {
      label: 'Teaching',
      items: [
        { to: '/dashboard/admin/classes', label: 'Classes & Moodle', shortLabel: 'Classes', icon: BookOpen },
        { to: '/dashboard/admin/assignments', label: 'Assignments', icon: ClipboardList },
        { to: '/dashboard/admin/ai-grading', label: 'AI Marking', icon: Sparkles },
        { to: '/dashboard/admin/results', label: 'Results', icon: Trophy },
      ],
    },
    {
      label: 'Governance',
      items: [
        { to: '/dashboard/admin/audit', label: 'Audit trail', shortLabel: 'Governance', icon: ShieldCheck },
        { to: '/dashboard/admin/privacy-requests', label: 'Privacy requests', icon: Target },
        { to: '/dashboard/admin/retention', label: 'Retention', icon: Clock },
        { to: '/dashboard/admin/ops-runbook', label: 'Operations runbook', icon: Compass },
      ],
    },
    {
      label: 'Reports',
      items: [{ to: '/dashboard/admin/reports', label: 'Reports', icon: BookOpen }],
    },
  ],
  parent: [
    { label: 'Overview', items: [{ to: '/dashboard/parent/reports', label: 'My child', icon: ScrollText }] },
  ],
  ngo: [
    { label: 'Overview', items: [{ to: '/dashboard/ngo/reports', label: 'Cohort impact', shortLabel: 'Impact', icon: UsersRound }] },
  ],
} satisfies Record<string, DashboardNavGroup[]>;

export type DashboardSection = keyof typeof navigation;

type ShellProps = {
  title: string;
  subtitle: string;
  section: DashboardSection;
  children: ReactNode;
  identity?: DashboardIdentity;
};

export type DashboardIdentity = {
  name?: string;
  meta?: string;
};

const mobilePrimaryLabels: Partial<Record<DashboardSection, string[]>> = {
  student: ['Home', 'Learn', 'Assignments', 'Progress'],
  tutor: ['Today', 'Assignments', 'AI Marking', 'Results'],
  admin: ['Today', 'Learners & guardians', 'Assignments', 'Finance'],
};

function flattenNavigation(groups: DashboardNavGroup[]) {
  return groups.flatMap((group) => group.items);
}

function getInitials(name?: string) {
  if (!name) return 'PO';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function isCurrentPath(currentPath: string, item: DashboardNavItem, hash = '') {
  const pathname = currentPath.replace(/\/$/, '');
  if (item.to === '/dashboard/student/results' && (pathname === '/dashboard/student/progress' || /^\/student\/results(?:\/|$)/.test(pathname))) return true;
  if (item.to.includes('#')) return pathname + hash === item.to;
  if (item.to === '/dashboard/student/sessions' && hash === '#your-tutor') return false;
  const roleHomes = ['/dashboard/student', '/dashboard/admin', '/dashboard/tutor'];
  if (roleHomes.includes(item.to)) return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function getSectionHome(section: DashboardSection) {
  if (section === 'parent') return '/dashboard/parent/reports';
  if (section === 'ngo') return '/dashboard/ngo/reports';
  return `/dashboard/${section}`;
}

function dayGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function useDashboardSignOut(refreshAuth: () => Promise<void>) {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      await refreshAuth();
      window.location.assign('/dashboard/login');
    } catch {
      setSignOutError('We could not sign you out. Check your connection and try again.');
    } finally {
      setIsSigningOut(false);
    }
  }

  return { handleSignOut, isSigningOut, signOutError };
}

export function DashboardShell({ title, subtitle, section, children, identity }: ShellProps) {
  const auth = useAuth();
  const location = useLocation();
  const navigationType = useNavigationType();
  const contentRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Settings uses DashboardShell directly, without the PageShell wrapper.
  useEffect(() => {
    document.title = `${title} | Project Odysseus`;
  }, [title]);

  // Leave history traversal, deep links and lesson-specific focus to their owners.
  useEffect(() => {
    if (section !== 'student' || navigationType !== 'PUSH' || location.hash || location.search) return;
    if (document.activeElement !== document.body) return;
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [section, navigationType, location.pathname, location.hash, location.search]);

  const [adminSidebarCollapsed, setAdminSidebarCollapsed] = useState(() => {
    try {
      return section === 'admin' && localStorage.getItem('odysseus.admin.sidebar') === 'collapsed';
    } catch {
      return false;
    }
  });
  const collapsed = section === 'admin' && adminSidebarCollapsed;
  const groups = navigation[section];
  const navItems = useMemo(() => flattenNavigation(groups), [groups]);
  const homeHref = getSectionHome(section);
  const isHome = location.pathname.replace(/\/$/, '') === homeHref;
  const useGreeting = isHome && (section === 'student' || section === 'tutor' || section === 'admin');
  const displayTitle = useGreeting
    ? `${dayGreeting()}, ${auth.profile?.full_name?.split(' ')[0] || (section === 'admin' ? 'Admin' : section === 'tutor' ? 'Tutor' : 'Student')}`
    : title;
  const { handleSignOut, isSigningOut, signOutError } = useDashboardSignOut(auth.refresh);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  useEffect(() => {
    if (!mobileNavigationOpen) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileNavigationOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [mobileNavigationOpen]);

  const sidebarColumns = {
    admin: collapsed ? 'lg:grid-cols-[4.25rem_minmax(0,1fr)]' : 'lg:grid-cols-[13.75rem_minmax(0,1fr)]',
    student: 'lg:grid-cols-[4.25rem_minmax(0,1fr)]',
  };

  function toggleAdminSidebar() {
    setAdminSidebarCollapsed(!collapsed);
    try {
      localStorage.setItem('odysseus.admin.sidebar', collapsed ? 'expanded' : 'collapsed');
    } catch {
      // The local choice remains usable if browser storage is unavailable.
    }
  }

  return (
    <div className={`academy-app-bg overflow-x-clip ${section === 'student' ? 'studio-shell' : ''}`}>
      <div className={`mx-auto grid min-h-screen w-full max-w-[1720px] grid-cols-1 transition-[grid-template-columns] duration-200 motion-reduce:transition-none ${section === 'admin' || section === 'student' ? sidebarColumns[section] : 'lg:grid-cols-[16.5rem_minmax(0,1fr)]'}`} data-modal-background>
        {section === 'student' && (
          // WebKit skips links on Tab in its default keyboard mode without an explicit tab stop.
          <a className="studio-skip" href="#student-content" tabIndex={0} onClick={event => {
            event.preventDefault();
            contentRef.current?.focus();
          }}>Skip to content</a>
        )}
        <DesktopSidebar groups={groups} homeHref={homeHref} role={section} onSignOut={() => void handleSignOut()} signingOut={isSigningOut} collapsed={collapsed} onToggle={section === 'admin' ? toggleAdminSidebar : undefined} />
        <main className={`min-w-0 px-4 pb-[calc(6.75rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 lg:pb-8 lg:pt-5 ${section === 'student' ? 'lg:px-9 xl:px-12' : 'lg:px-7 xl:px-9'}`}>
          <DashboardHeader
            title={displayTitle}
            headingRef={headingRef}
            subtitle={subtitle}
            name={identity?.name || auth.profile?.full_name}
            role={identity?.meta || auth.profile?.role}
            section={section}
            notificationControl={
              section === 'student'
                ? <StudentNotificationControl onOpen={() => setNotificationsOpen(true)} />
                : section === 'admin'
                  ? <AdminGlobalSearchControl />
                  : undefined
            }
            mobileNavigationOpen={mobileNavigationOpen}
            onOpenMobileNavigation={() => setMobileNavigationOpen(true)}
          />
          {signOutError ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-400/30 dark:bg-red-950/40 dark:text-red-100" role="alert">
              <p>{signOutError}</p>
              <button className="min-h-11 rounded-xl border border-current px-4 font-semibold" disabled={isSigningOut} onClick={() => void handleSignOut()} type="button">Try again</button>
            </div>
          ) : null}
          <div className="mt-5 min-w-0 space-y-4" ref={contentRef}
            id={section === 'student' ? 'student-content' : undefined}
            tabIndex={section === 'student' ? -1 : undefined}>
            {children}
          </div>
        </main>
      </div>
      {section === 'student' && (
        <NotificationDialog open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      )}
      <MobileRoleNavigation
        homeHref={homeHref}
        navItems={navItems}
        onSignOut={() => {
          setMobileNavigationOpen(false);
          void handleSignOut();
        }}
        signingOut={isSigningOut}
        section={section}
        open={mobileNavigationOpen}
        onOpenChange={setMobileNavigationOpen}
      />
    </div>
  );
}

function DashboardHeader({
  title,
  headingRef,
  subtitle,
  name,
  role,
  section,
  notificationControl,
  mobileNavigationOpen,
  onOpenMobileNavigation,
}: {
  headingRef: Ref<HTMLHeadingElement>;
  title: string;
  subtitle: string;
  name?: string;
  role?: string;
  section: DashboardSection;
  notificationControl?: ReactNode;
  mobileNavigationOpen: boolean;
  onOpenMobileNavigation: () => void;
}) {
  const location = useLocation();
  if (section === 'student') {
    const pathname = location.pathname.replace(/\/$/, '');
    const parent = navigation.student.flatMap(group => group.items).find(item =>
      item.to !== '/dashboard/student' && pathname.startsWith(item.to + '/'));
    return <header className="studio-header">
      <div className="studio-header-tools">
        <button aria-label="Open navigation" aria-controls="student-more-navigation" aria-expanded={mobileNavigationOpen} aria-haspopup="dialog"
          className="studio-icon inline-flex lg:hidden" onClick={onOpenMobileNavigation} type="button"><PanelLeftOpen size={19} /></button>
        <nav aria-label="Breadcrumb" className="studio-breadcrumb">
          <Link to="/dashboard/student">Student portal</Link>
          {parent && <><ChevronRight size={14} aria-hidden="true" /><Link to={parent.to}>{parent.label}</Link></>}
        </nav>
        <div className="studio-account-controls">{notificationControl}
          <NavLink to="/dashboard/student/settings" aria-label="Open student settings" className="studio-profile">
            <span>{getInitials(name)}</span><span className="hidden sm:inline">{name || 'My account'}{role && role.toLowerCase() !== 'student' ? ` · ${role}` : ''}</span>
          </NavLink>
        </div>
      </div>
      <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </header>;
  }
  return (
    <header className="flex min-w-0 items-start justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
      <div className="flex min-w-0 items-start gap-2 sm:gap-3">
        <div className="min-w-0">
        <p className={`text-[0.7rem] font-bold uppercase tracking-[0.2em] text-academy-aegean dark:text-academy-gold ${section === 'admin' ? 'lg:hidden' : ''}`}>Project Odysseus</p>
        <h1 className="mt-1 break-words font-display font-semibold leading-tight text-academy-navy dark:text-academy-parchment text-[clamp(1.8rem,3vw,2.65rem)]">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-academy-muted max-w-3xl">{subtitle}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {notificationControl}
          <div className="flex h-11 min-w-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1 pr-1 shadow-sm dark:border-white/10 dark:bg-slate-900 sm:pr-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-academy-navy text-xs font-bold text-white dark:bg-academy-aegean">{getInitials(name)}</span>
            <span className="hidden min-w-0 sm:block">
              <span className="block max-w-36 truncate text-xs font-semibold text-academy-navy dark:text-white">{name || 'Project Odysseus'}</span>
              <span className="block text-[0.65rem] capitalize text-academy-muted">{role || 'Portal'}</span>
            </span>
          </div>
      </div>
    </header>
  );
}

function StudentNotificationControl({ onOpen }: { onOpen: () => void }) {
  const { data: notifications } = useStudentNotifications();
  const unreadCount = (notifications ?? []).filter((notification) => !notification.is_read).length;

  return (
    <button
      aria-label={unreadCount > 0 ? `Open notifications, ${unreadCount} unread` : 'Open notifications'}
      className="studio-icon relative inline-flex text-academy-navy dark:text-white"
      aria-haspopup="dialog"
      onClick={onOpen}
      type="button"
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      {unreadCount > 0 ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-academy-gold px-1 text-[0.65rem] font-bold text-academy-navy">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
    </button>
  );
}

function DesktopSidebar({
  collapsed,
  groups,
  homeHref,
  role,
  onSignOut,
  signingOut,
  onToggle,
}: {
  collapsed: boolean;
  groups: DashboardNavGroup[];
  homeHref: string;
  role: DashboardSection;
  onSignOut: () => void;
  signingOut: boolean;
  onToggle?: () => void;
}) {
  const location = useLocation();
  const [hoverExpanded, setHoverExpanded] = useState(false);
  const studentHoverRail = role === 'student';
  const adminHoverRail = role === 'admin' && collapsed;
  const hoverRail = adminHoverRail || studentHoverRail;
  const railCollapsed = collapsed || studentHoverRail;
  const visuallyCollapsed = railCollapsed && !(hoverRail && hoverExpanded);
  const floatingExpanded = hoverRail && hoverExpanded;

  useEffect(() => {
    if (!railCollapsed) setHoverExpanded(false);
  }, [railCollapsed]);

  useEffect(() => {
    if (studentHoverRail) setHoverExpanded(false);
  }, [studentHoverRail, location.pathname, location.hash]);

  return (
    <div className={`sticky top-0 hidden h-screen min-h-0 min-w-0 lg:block ${floatingExpanded ? 'z-30' : 'z-20'}`}>
      <aside
        onMouseEnter={hoverRail ? () => setHoverExpanded(true) : undefined}
        onMouseLeave={hoverRail ? () => setHoverExpanded(false) : undefined}
        onFocus={hoverRail ? () => setHoverExpanded(true) : undefined}
        onBlur={hoverRail ? (event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setHoverExpanded(false);
          }
        } : undefined}
        onKeyDown={hoverRail ? (event) => {
          if (event.key === 'Escape' && hoverExpanded) {
            setHoverExpanded(false);
            // Keep keyboard focus on the student link after dismissing the overlay.
            if (!studentHoverRail && document.activeElement instanceof HTMLElement && event.currentTarget.contains(document.activeElement)) {
              document.activeElement.blur();
            }
          }
        } : undefined}
        className={`${role === 'student' ? 'studio-rail' : ''} flex h-full min-h-0 flex-col overflow-hidden bg-academy-navy text-white [color-scheme:dark] transition-[width,box-shadow] duration-200 motion-reduce:transition-none ${floatingExpanded ? 'w-[14.5rem] border-r border-white/15 shadow-2xl shadow-black/50' : 'w-full'}`}
        data-lenis-prevent
        data-rail-expanded={hoverRail ? String(floatingExpanded) : undefined}
        data-testid={`${role}-desktop-sidebar`}
      >
      <NavLink end={role === 'student'} aria-label={(role === 'admin' || role === 'student') && visuallyCollapsed ? `Project Odysseus ${role} home` : undefined} className={`shrink-0 border-b border-white/10 ${role === 'student' ? 'studio-rail-brand flex h-20 items-center gap-2.5 px-3' : 'flex items-center gap-3 px-5 py-5'} ${role === 'admin' ? '!gap-2 !px-3 !py-3' : ''} ${visuallyCollapsed ? 'justify-center' : ''}`} to={homeHref}>
        <img className={role === 'student' ? 'h-10 w-10 shrink-0 object-contain' : role === 'admin' ? 'h-10 w-10 shrink-0 object-contain' : 'h-12 w-12 shrink-0 object-contain'} loading={role === 'student' ? 'lazy' : undefined} src={role === 'student' ? '/assets/learning-studio/brand-mark.webp' : '/images/project-odysseus-logo-transparent.png'} alt="" />
        <span className={visuallyCollapsed ? 'sr-only' : 'min-w-0'}>
          <span className="block truncate font-display text-xl font-semibold text-white">{role === 'student' ? 'Project Odysseus' : 'Odysseus'}</span>
          <span className={`block font-semibold uppercase text-academy-gold ${role === 'student' ? 'truncate text-[0.65rem] tracking-[0.13em]' : 'text-[0.65rem] tracking-[0.16em]'}`}>{role} portal</span>
        </span>
      </NavLink>
      {onToggle ? (
        <button aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} title={collapsed ? 'Pin sidebar open (hover auto-reveals)' : 'Switch to hover auto-hide sidebar'} type="button" onClick={onToggle}
          className={`mx-3 mt-2 flex min-h-10 shrink-0 items-center gap-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white ${visuallyCollapsed ? 'justify-center' : 'px-2.5'}`}>
          {collapsed ? (
            visuallyCollapsed
              ? <PanelLeftOpen size={18} aria-hidden="true" />
              : <><PanelLeftOpen size={18} aria-hidden="true" /> Pin sidebar</>
          ) : (
            <><PanelLeftClose size={18} aria-hidden="true" /> Collapse sidebar</>
          )}
        </button>
      ) : null}
      <nav aria-label={`${role} dashboard`} className={`sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain ${studentHoverRail || visuallyCollapsed ? 'px-1.5' : 'px-2.5'} ${role === 'admin' ? 'py-2.5' : 'py-3.5'}`} data-lenis-prevent data-testid={`${role}-desktop-navigation`} id={`${role}-desktop-navigation`}>
        {groups.map((group) => (
          <div className={role === 'admin' || role === 'student' ? 'mb-3 border-b border-white/[0.06] pb-2.5 last:mb-0 last:border-b-0 last:pb-0' : 'mb-5 last:mb-0'} key={group.label}>
            {/* Student rail headings reserve the same row height in both states so hover never moves click targets. */}
            <p className={studentHoverRail
              ? `mb-1.5 h-4 truncate px-2.5 text-[0.62rem] font-bold uppercase leading-4 tracking-[0.16em] text-slate-400/90 ${visuallyCollapsed ? 'opacity-0' : ''}`
              : visuallyCollapsed ? 'sr-only' : 'mb-1.5 px-2.5 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-slate-400/90'}>{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                if (role === 'student') return <Link key={item.to} to={item.to}
                  title={visuallyCollapsed ? item.label : undefined}
                  aria-current={isCurrentPath(location.pathname, item, location.hash) ? 'page' : undefined}
                  className={`studio-rail-item ${visuallyCollapsed ? 'studio-rail-item-compact' : ''}`}>
                  <Icon size={18} className="shrink-0" aria-hidden="true" />
                  <span className={visuallyCollapsed ? 'sr-only' : 'min-w-0 flex-1 truncate'}>{item.label}</span>
                </Link>;
                return (
                  <NavLink
                    key={item.to}
                    title={visuallyCollapsed ? item.label : undefined}
                    className={({ isActive }) => `flex items-center gap-2.5 rounded-lg font-medium transition-all ${role === 'admin' ? 'min-h-8 text-[0.8125rem]' : 'min-h-11 text-sm font-semibold'} ${visuallyCollapsed ? 'justify-center' : 'px-2.5'} ${isActive ? 'bg-white/[0.14] font-semibold text-white shadow-sm ring-1 ring-white/15 border-l-2 border-academy-gold' : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'}`}
                    end={item.to === homeHref}
                    to={item.to}
                  >
                    {({ isActive }) => <>
                      <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-academy-gold' : 'text-current opacity-85'}`} aria-hidden="true" />
                      <span className={visuallyCollapsed ? 'sr-only' : 'min-w-0 flex-1 truncate'}>{item.label}</span>
                      {role !== 'admin' ? <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-40" aria-hidden="true" /> : null}
                    </>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-white/10 p-2.5">
        <button title={visuallyCollapsed ? 'Sign out' : undefined} className={`flex min-h-11 w-full items-center gap-3 rounded-xl text-sm font-semibold text-slate-300 hover:bg-white/[0.07] hover:text-white ${visuallyCollapsed ? 'justify-center' : 'px-3'}`} disabled={signingOut} onClick={onSignOut} type="button">
          <LogOut className="h-[1.1rem] w-[1.1rem] shrink-0" aria-hidden="true" />
          <span className={visuallyCollapsed ? 'sr-only' : 'truncate'}>{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
      </div>
      </aside>
    </div>
  );
}

function MobileRoleNavigation({
  homeHref,
  navItems,
  onSignOut,
  signingOut,
  section,
  open,
  onOpenChange,
}: {
  homeHref: string;
  navItems: DashboardNavItem[];
  onSignOut: () => void;
  signingOut: boolean;
  section: DashboardSection;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const location = useLocation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const requestedLabels = mobilePrimaryLabels[section];
  const primaryItems = requestedLabels
    ? requestedLabels.map((label) => navItems.find((item) => item.label === label)).filter((item): item is DashboardNavItem => Boolean(item))
    : navItems.slice(0, 4);
  const primaryPaths = new Set(primaryItems.map((item) => item.to));
  const overflowItems = navItems.filter((item) => !primaryPaths.has(item.to));
  const visibleItems = navItems.length <= 5 && !requestedLabels ? navItems : primaryItems;
  const showMore = overflowItems.length > 0 || section !== 'student';
  const activeOverflow = overflowItems.some((item) => isCurrentPath(location.pathname, item, location.hash));
  const dialogId = `${section}-more-navigation`;
  const dialogTitleId = `${dialogId}-title`;
  useModalDialog({ dialogRef, onClose: () => onOpenChange(false), open });

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-50 bg-slate-950/45 lg:hidden" onMouseDown={(event) => { if (event.currentTarget === event.target) onOpenChange(false); }}>
          <div
            aria-labelledby={dialogTitleId}
            aria-modal="true"
            className="fixed inset-y-0 left-0 w-[min(20rem,calc(100vw-2.5rem))] overflow-y-auto border-r border-slate-200 bg-academy-parchment p-4 shadow-2xl dark:border-white/10 dark:bg-slate-950"
            id={dialogId}
            ref={dialogRef}
            role="dialog"
            tabIndex={-1}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10">
              <div>
                <p className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-academy-aegean dark:text-academy-gold">Project Odysseus</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-academy-navy dark:text-white" id={dialogTitleId}>Navigation</h2>
              </div>
              <button aria-label="Close navigation" className="grid h-11 w-11 place-items-center rounded-2xl border border-slate-200 bg-white text-academy-navy dark:border-white/10 dark:bg-slate-900 dark:text-white" data-modal-initial-focus onClick={() => onOpenChange(false)} type="button">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label={`${section} navigation`} className="mt-3 grid gap-2">
              {(section === 'student' ? overflowItems : navItems).map((item) => {
                const Icon = item.icon;
                const active = isCurrentPath(location.pathname, item, location.hash);
                return (
                  <Link
                    key={item.to}
                    className="flex min-h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-academy-navy data-[active=true]:border-academy-aegean data-[active=true]:bg-academy-navy data-[active=true]:text-white dark:border-white/10 dark:bg-slate-900 dark:text-white dark:data-[active=true]:bg-academy-aegean"
                    aria-current={active ? 'page' : undefined}
                    data-active={active}
                    onClick={() => onOpenChange(false)}
                    to={item.to}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <button className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white text-sm font-semibold text-academy-navy dark:border-white/10 dark:bg-slate-900 dark:text-white" disabled={signingOut} onClick={onSignOut} type="button">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {signingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>
      ) : null}
      <nav aria-label={`${section} dashboard`} className="academy-bottom-nav lg:hidden" data-modal-background data-testid={`${section}-mobile-navigation`} id={`${section}-mobile-navigation`}>
        <div className="grid gap-1" style={section === 'student' ? undefined : { gridTemplateColumns: `repeat(${visibleItems.length + (showMore ? 1 : 0)}, minmax(0, 1fr))` }}>
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = isCurrentPath(location.pathname, item, location.hash);
            const content = (
              <>
                <Icon className="mx-auto mb-1 h-[1.15rem] w-[1.15rem] text-current" aria-hidden="true" />
                <span className="block truncate">{item.shortLabel ?? item.label}</span>
              </>
            );
            const linkProps = { 'aria-label': item.label, className: 'academy-nav-item', 'data-active': active, to: item.to };
            return section === 'student'
              ? <Link key={item.to} {...linkProps} aria-current={active ? 'page' : undefined}>{content}</Link>
              : <NavLink key={item.to} {...linkProps} end={item.to === homeHref}>{content}</NavLink>;
          })}
          {showMore ? (
            <button aria-controls={dialogId} aria-expanded={open} aria-haspopup="dialog" className="academy-nav-item" data-active={activeOverflow} onClick={() => onOpenChange(true)} type="button">
              <Ellipsis className="mx-auto mb-1 h-[1.15rem] w-[1.15rem] text-current" aria-hidden="true" />
              <span className="block truncate">More</span>
            </button>
          ) : null}
        </div>
      </nav>
    </>
  );
}
