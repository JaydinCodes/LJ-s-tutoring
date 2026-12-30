import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { getE2ENgoReports } from '../../lib/e2e/mockRoleData';
import { captureAppError } from '../../lib/monitoring/errorReporting';
import { requireSupabase } from '../../lib/supabase/client';

export interface NgoAggregateReport {
  ngo_partner_id: string;
  ngo_partner_name: string;
  student_count: number;
  marked_submissions: number | null;
  session_count: number | null;
  attended_session_count: number | null;
  attendance_rate: number | null;
  competency_evidence_count: number | null;
  average_competency_score: number | null;
  intervention_count: number | null;
  suppressed: boolean;
}

type CohortRpcReport = {
  organization_id: string;
  learner_count: number;
  suppressed: boolean;
  marked_submission_count?: number | null;
  session_count?: number | null;
  attended_session_count?: number | null;
  attendance_rate?: number | null;
  competency_evidence_count?: number | null;
  average_competency_score?: number | null;
  intervention_count?: number | null;
};
type NgoMembership = { organization_id: string; organizations: { name?: string } | null };

const MEMBERSHIP_PAGE_SIZE = 100;

async function loadNgoMemberships(client: ReturnType<typeof requireSupabase>): Promise<NgoMembership[]> {
  const rows: NgoMembership[] = [];
  for (let offset = 0; ; offset += MEMBERSHIP_PAGE_SIZE) {
    const page = await client
      .from('organization_members')
      .select('organization_id, organizations(name)')
      .eq('org_role', 'partner_viewer')
      .eq('status', 'active')
      .order('organization_id')
      .range(offset, offset + MEMBERSHIP_PAGE_SIZE - 1);
    if (page.error) throw page.error;
    const pageRows = (page.data || []) as unknown as NgoMembership[];
    rows.push(...pageRows);
    if (pageRows.length < MEMBERSHIP_PAGE_SIZE) return rows;
  }
}

export async function loadNgoReports(): Promise<{ reports: NgoAggregateReport[] }> {
  if (import.meta.env.DEV && isE2EAuthMockEnabled()) return getE2ENgoReports();

  const client = requireSupabase();
  // An NGO partner may see only its own membership rows. Every cohort metric
  // comes from the SECURITY DEFINER aggregate RPC; do not join learner data in
  // the browser, even for counts.
  let memberRows: NgoMembership[];
  try {
    memberRows = await loadNgoMemberships(client);
  } catch (error) {
    captureAppError(error, { featureArea: 'ngo', action: 'ngo_reports.memberships_load_failed', role: 'ngo_partner' });
    throw error;
  }
  const reports = await Promise.all(memberRows.map(async (membership) => {
    const result = await client.rpc('get_org_cohort_report', { p_org_id: membership.organization_id });
    if (result.error) {
      captureAppError(result.error, { featureArea: 'ngo', action: 'ngo_reports.aggregate_load_failed', role: 'ngo_partner' });
      throw result.error;
    }
    const aggregate = result.data as Partial<CohortRpcReport> | null;
    if (!aggregate || typeof aggregate.learner_count !== 'number' || typeof aggregate.suppressed !== 'boolean') {
      throw new Error('The cohort report could not be read.');
    }
    const available = (value: number | null | undefined) => !aggregate.suppressed && Number.isFinite(value) ? value ?? null : null;
    const organization = membership.organizations;
    return {
      ngo_partner_id: membership.organization_id,
      ngo_partner_name: organization?.name || 'Partner cohort',
      student_count: aggregate.learner_count,
      marked_submissions: available(aggregate.marked_submission_count),
      suppressed: aggregate.suppressed,
      session_count: available(aggregate.session_count),
      attended_session_count: available(aggregate.attended_session_count),
      attendance_rate: available(aggregate.attendance_rate),
      competency_evidence_count: available(aggregate.competency_evidence_count),
      average_competency_score: available(aggregate.average_competency_score),
      intervention_count: available(aggregate.intervention_count),
    } satisfies NgoAggregateReport;
  }));

  return { reports };
}
