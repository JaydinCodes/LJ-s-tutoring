import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { getE2EAdminDashboard } from '../../lib/e2e/mockRoleData';
import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import { financeToday } from './adminFinanceRepository';

export interface MonthlyFinancePoint {
  month_key: string;
  label: string;
  revenue: number;
  expenses: number;
  payouts: number;
  operating_expenses: number;
  profit: number;
  billed: number;
}

export interface ExecutiveScheduleSession {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  student_name: string;
  tutor_name: string;
  mode: string;
  status: string;
  scheduling_status: string;
  attendance_status: string | null;
  topics_covered: string | null;
}

export interface ExecutiveOverdueInvoice {
  id: string;
  invoice_number: string;
  student_name: string;
  due_on: string;
  balance: number;
  total: number;
  status: string;
}

export interface ExecutivePendingPayroll {
  id: string;
  invoice_number: string;
  tutor_name: string;
  period_start: string;
  period_end: string;
  amount: number;
  status: string;
  payout_status: string | null;
}

export interface ExecutiveNotification {
  id: string;
  severity: 'high' | 'medium' | 'info' | string;
  title: string;
  detail: string;
  count: number;
  to: string;
  action_label: string;
}

export interface ExecutiveActivityItem {
  id: string;
  action: string;
  entity_type: string;
  actor_name: string;
  created_at: string;
  to: string;
}

export interface AdminExecutiveDashboard {
  period: {
    from: string;
    to: string;
    today: string;
  };
  finance: {
    revenue: number;
    expenses: number;
    payouts: number;
    operating_expenses: number;
    profit: number;
    billed: number;
    outstanding_balance: number;
    overdue_balance: number;
    overdue_count: number;
    profit_margin: number | null;
    monthly_series: MonthlyFinancePoint[];
  };
  enrolment: {
    active_students: number;
    pending_students: number;
    archived_students: number;
    total_students: number;
    new_students_in_period: number;
    active_tutors: number;
    pending_tutors: number;
    approved_tutors: number;
    total_tutors: number;
    active_guardians: number;
    active_allocations: number;
    grade_breakdown: Array<{ grade: string; count: number }>;
  };
  schedule: {
    today_count: number;
    upcoming_count: number;
    pending_approvals_count: number;
    completed_hours_in_period: number;
    attendance_rate_in_period: number | null;
    today_sessions: ExecutiveScheduleSession[];
    upcoming_sessions: ExecutiveScheduleSession[];
  };
  attention: {
    overdue_invoices: ExecutiveOverdueInvoice[];
    overdue_invoices_count: number;
    overdue_invoices_total: number;
    pending_payroll: ExecutivePendingPayroll[];
    pending_payroll_count: number;
    pending_payroll_total: number;
    pending_submissions_count: number;
    pending_tutors_count: number;
    pending_sessions_count: number;
    failed_comms_count: number;
    open_privacy_requests_count: number;
    notifications: ExecutiveNotification[];
  };
  academics: {
    average_mark: number | null;
    released_results_count: number;
    pending_grading_count: number;
    published_reports_count: number;
    active_goals_count: number;
    completed_goals_count: number;
    learner_health: {
      on_track: number;
      watch: number;
      at_risk: number;
    };
    subject_averages: Array<{
      subject_name: string;
      average_mark: number;
      count: number;
    }>;
  };
  activity: ExecutiveActivityItem[];
}

export interface GlobalSearchHit {
  id: string;
  title: string;
  subtitle: string;
  status: string;
  to: string;
}

export interface AdminGlobalSearchResult {
  students: GlobalSearchHit[];
  guardians: GlobalSearchHit[];
  tutors: GlobalSearchHit[];
  invoices: GlobalSearchHit[];
  reports: GlobalSearchHit[];
  assignments: GlobalSearchHit[];
}

export async function loadAdminExecutiveDashboard(from?: string, to?: string): Promise<AdminExecutiveDashboard> {
  if (isE2EAuthMockEnabled()) {
    const mock = getE2EAdminDashboard();
    const today = financeToday();
    return {
      period: { from: from || `${today.slice(0, 7)}-01`, to: to || today, today },
      finance: {
        revenue: 12450,
        expenses: 6200,
        payouts: 4800,
        operating_expenses: 1400,
        profit: 6250,
        billed: 14200,
        outstanding_balance: 1750,
        overdue_balance: 0,
        overdue_count: 0,
        profit_margin: 50.2,
        monthly_series: [
          { month_key: today.slice(0, 7), label: 'Current', revenue: 12450, expenses: 6200, payouts: 4800, operating_expenses: 1400, profit: 6250, billed: 14200 },
        ],
      },
      enrolment: {
        active_students: mock.students.filter((s) => s.status === 'active').length,
        pending_students: mock.students.filter((s) => s.status === 'pending').length,
        archived_students: 0,
        total_students: mock.students.length,
        new_students_in_period: mock.students.length,
        active_tutors: mock.tutors.filter((t) => t.status === 'active').length,
        pending_tutors: mock.tutors.filter((t) => t.status === 'pending').length,
        approved_tutors: mock.tutors.length,
        total_tutors: mock.tutors.length,
        active_guardians: mock.guardians.length,
        active_allocations: 1,
        grade_breakdown: [{ grade: 'Grade 11', count: mock.students.length }],
      },
      schedule: {
        today_count: 0,
        upcoming_count: 0,
        pending_approvals_count: 0,
        completed_hours_in_period: 0,
        attendance_rate_in_period: null,
        today_sessions: [],
        upcoming_sessions: [],
      },
      attention: {
        overdue_invoices: [],
        overdue_invoices_count: 0,
        overdue_invoices_total: 0,
        pending_payroll: [],
        pending_payroll_count: 0,
        pending_payroll_total: 0,
        pending_submissions_count: mock.submissions.filter((s) => s.status === 'submitted').length,
        pending_tutors_count: mock.tutors.filter((t) => t.status === 'pending').length,
        pending_sessions_count: 0,
        failed_comms_count: 0,
        open_privacy_requests_count: 0,
        notifications: [],
      },
      academics: {
        average_mark: 78,
        released_results_count: mock.submissions.length,
        pending_grading_count: 0,
        published_reports_count: 0,
        active_goals_count: 0,
        completed_goals_count: 0,
        learner_health: { on_track: mock.students.length, watch: 0, at_risk: 0 },
        subject_averages: [{ subject_name: 'Mathematics', average_mark: 78, count: 1 }],
      },
      activity: [],
    };
  }

  const client = requireSupabase();
  const data = await callRpc(client, 'get_admin_executive_dashboard', {
    p_from: from || undefined,
    p_to: to || undefined,
  });
  return data as unknown as AdminExecutiveDashboard;
}

export async function runAdminGlobalSearch(query: string): Promise<AdminGlobalSearchResult> {
  const empty: AdminGlobalSearchResult = {
    students: [],
    guardians: [],
    tutors: [],
    invoices: [],
    reports: [],
    assignments: [],
  };
  if (query.trim().length < 2 || isE2EAuthMockEnabled()) {
    return empty;
  }
  const client = requireSupabase();
  const data = await callRpc(client, 'admin_global_search', {
    p_query: query.trim(),
    p_limit: 6,
  });
  return (data as unknown as AdminGlobalSearchResult) ?? empty;
}

export function formatActivityAction(action: string): string {
  const labels: Record<string, string> = {
    'student.archived': 'Student profile archived',
    'student.restored': 'Student profile restored',
    'guardian.created': 'Guardian added',
    'guardian.updated': 'Guardian updated',
    'guardian.archived': 'Guardian archived',
    'guardian.restored': 'Guardian restored',
    'guardian_access.upserted': 'Guardian linked to learner',
    'progress_report.generated': 'PDF progress report published',
    'progress_report.delivery_queued': 'Progress report queued via communications',
    'progress_report.visibility_updated': 'Report guardian visibility updated',
    'user.created': 'New portal account created',
    'user_profile.updated': 'Profile updated',
    'tutor_student_allocation.upserted': 'Tutor allocation updated',
    'tutor_student_allocation.created': 'Tutor allocation created',
    'tutor_student_allocation.reassigned': 'Tutor allocation reassigned',
    'tutor_student_allocation.updated': 'Tutor allocation updated',
    'tutor_student_allocation.deactivated': 'Tutor allocation removed',
    'tutor.availability.updated': 'Tutor availability updated',
    'submission.marked': 'Submission marked',
    'result.released': 'Academic result released',
    'payroll.period.locked': 'Payroll period locked',
    'payroll.invoice.paid': 'Tutor payroll settled',
  };
  return labels[action] || action.replace(/[._]/g, ' ');
}
