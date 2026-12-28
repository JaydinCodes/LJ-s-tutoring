import type { UserRole } from '../../types/lms';

export type SupportedDashboardRole = Extract<UserRole, 'student' | 'tutor' | 'admin' | 'parent' | 'ngo_partner'>;

export const DASHBOARD_ROLES: readonly SupportedDashboardRole[] = ['student', 'tutor', 'admin', 'parent', 'ngo_partner'];

const DASHBOARD_PATHS: Record<SupportedDashboardRole, string> = {
  admin: '/dashboard/admin',
  ngo_partner: '/dashboard/ngo/reports',
  parent: '/dashboard/parent/reports',
  tutor: '/dashboard/tutor',
  student: '/dashboard/student',
};

const DASHBOARD_PREFIXES: Record<SupportedDashboardRole, string> = {
  admin: '/dashboard/admin',
  ngo_partner: '/dashboard/ngo',
  parent: '/dashboard/parent',
  tutor: '/dashboard/tutor',
  student: '/dashboard/student',
};

export function normalizeUserRole(value: unknown): SupportedDashboardRole | null {
  if (typeof value !== 'string') {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  return DASHBOARD_ROLES.includes(normalized as SupportedDashboardRole)
    ? normalized as SupportedDashboardRole
    : null;
}

export function getDashboardPath(role?: UserRole | null) {
  const normalized = normalizeUserRole(role);
  return normalized ? DASHBOARD_PATHS[normalized] : DASHBOARD_PATHS.student;
}

export function formatRoleList(roles: readonly SupportedDashboardRole[]) {
  return roles.map((role) => role.replace('_', ' ')).join(', ');
}

export function getPostLoginPath(role?: UserRole | null, requestedPath?: string | null) {
  const destination = getDashboardPath(role);
  const normalized = normalizeUserRole(role);
  if (!normalized || !requestedPath) return destination;

  const prefix = DASHBOARD_PREFIXES[normalized];
  // Parse the pathname separately so query parameters can never change the role boundary.
  const origin = 'https://portal.invalid';
  if (!requestedPath.startsWith('/') || requestedPath.startsWith('//')) return destination;
  try {
    const url = new URL(requestedPath, origin);
    if (url.origin !== origin) return destination;
    const path = url.pathname.replace(/\/$/, '');
    if (path === prefix || path.startsWith(`${prefix}/`)
      || (normalized === 'student' && ['/student', '/student/assignments', '/onboarding/student'].includes(path))
      || (normalized === 'tutor' && path === '/onboarding/tutor')) {
      return url.pathname + url.search + url.hash;
    }
    return destination;
  } catch {
    return destination;
  }
}
