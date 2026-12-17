import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { getE2EAdminDashboard, getE2ETutorDashboard } from '../../lib/e2e/mockRoleData';
import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import type { Assignment } from '../../types/lms';

export type AssignmentStaffRole = 'admin' | 'tutor';

export type AssignmentDistribution = Assignment & {
  organization_id: string;
  studentIds: string[];
  classCount: number;
  submissionCount: number;
};

type DistributionOptions = {
  organizations: Array<{ id: string; name: string; type: string }>;
  learners: Array<{ id: string; organization_id: string; full_name: string; grade: string | null }>;
};

export type AssignmentWorkspaceData = DistributionOptions & { assignments: AssignmentDistribution[] };

export async function loadAssignmentWorkspace(role: AssignmentStaffRole): Promise<AssignmentWorkspaceData> {
  if (isE2EAuthMockEnabled()) {
    const dashboard = role === 'admin' ? getE2EAdminDashboard() : getE2ETutorDashboard();
    return {
      assignments: dashboard.assignments.map((assignment) => ({
        ...assignment,
        organization_id: 'demo',
        studentIds: [],
        classCount: 0,
        submissionCount: dashboard.submissions.filter((submission) => submission.assignment_id === assignment.id).length,
      })),
      organizations: [{ id: 'demo', name: 'Project Odysseus', type: 'direct' }],
      learners: getE2ETutorDashboard().allocatedStudents.map(({ student_id, full_name, grade }) => ({
        id: student_id, full_name, grade: grade ?? null, organization_id: 'demo',
      })),
    };
  }

  const client = requireSupabase();
  const [library, options] = await Promise.all([
    callRpc(client, 'get_assignment_distribution_library', {}),
    callRpc(client, 'get_assignment_distribution_options', {}),
  ]);
  const distribution = options as DistributionOptions;
  return {
    ...distribution,
    assignments: (library ?? []).map((row) => ({
      ...row.assignment as Assignment & { organization_id: string },
      subject: row.subject_name,
      studentIds: row.student_ids,
      classCount: row.class_count,
      submissionCount: row.submission_count,
    })),
  };
}
