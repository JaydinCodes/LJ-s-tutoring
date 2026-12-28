import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import {
  evaluateEvidenceMastery, generateRecommendations, selectMasteryQuestions,
  type LearnerMisconceptionSignal, type MasteryEvidencePolicy, type MasteryQuestionEvidence,
  type MasteryState, type RetentionEvidence,
} from '../../../src/features/learning/learningDecisionEngine.ts';

interface EvidenceInput {
  asOf: string;
  evidence: MasteryQuestionEvidence[];
  misconceptions: Array<LearnerMisconceptionSignal & { id: string }>;
  prerequisites: Array<{ id: string; code: string; state: MasteryState }>;
  retention: (RetentionEvidence & { id: string }) | null;
  passedRetentionEvidenceIds?: string[];
}

const integerThresholds = [
  'minimumIndependentQuestions', 'minimumDistinctOccasions', 'minimumFormats', 'minimumComplexSuccesses',
  'minimumDevelopingSuccesses', 'recentWindow', 'maximumRecentErrors', 'maximumScoreQuestions',
  'misconceptionLookbackDays',
] as const;

function probability(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && value <= 1;
}

function readPolicy(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Mastery configuration is missing.');
  const config = value as Record<string, unknown>;
  for (const threshold of integerThresholds) {
    const number = config[threshold];
    if (typeof number !== 'number' || !Number.isSafeInteger(number)
      || number < (threshold === 'maximumRecentErrors' ? 0 : 1)) {
      throw new Error('Mastery evidence threshold is invalid.');
    }
  }
  const policy = config as unknown as MasteryEvidencePolicy & { misconceptionLookbackDays: number };
  if (!probability(policy.minimumIndependentAccuracy) || policy.maximumScoreQuestions < policy.minimumIndependentQuestions
    || policy.maximumRecentErrors >= policy.recentWindow) {
    throw new Error('Mastery evidence thresholds conflict.');
  }
  return policy;
}

export async function updateSkillMastery(client: SupabaseClient, studentId: string, skillIds: string[]) {
  if (!skillIds.length) return;
  const [masteryRule, recommendationRule] = await Promise.all([
    client.from('mastery_rule_sets').select('id,configuration').eq('code','GRADE9-EVIDENCE-MASTERY-V2').eq('is_active',true).maybeSingle(),
    client.from('recommendation_rule_sets').select('id,configuration').eq('code','GRADE9-EVIDENCE-RECOMMENDATIONS-V2').eq('is_active',true).maybeSingle(),
  ]);
  if (masteryRule.error || recommendationRule.error) throw masteryRule.error ?? recommendationRule.error;
  // The feature activates with the versioned migration.
  if (!masteryRule.data || !recommendationRule.data) return;
  const policy = readPolicy(masteryRule.data.configuration);
  const { complexAccuracyThreshold, hintDependencyThreshold } = recommendationRule.data.configuration ?? {};
  if (!probability(complexAccuracyThreshold) || !probability(hintDependencyThreshold)) {
    throw new Error('Learning recommendation thresholds are invalid.');
  }

  for (const skillId of new Set(skillIds)) {
    const { data, error } = await client.rpc('get_skill_mastery_evidence_input', {
      p_student_id: studentId, p_skill_id: skillId, p_misconception_lookback_days: policy.misconceptionLookbackDays,
    });
    if (error) throw error;
    const input = data as EvidenceInput;
    const mastery = evaluateEvidenceMastery(input.evidence, policy, {
      misconceptions: input.misconceptions, retention: input.retention ?? undefined,
      passedRetentionEvidenceIds: input.passedRetentionEvidenceIds,
    });
    const fresh = selectMasteryQuestions(input.evidence).filter((item) =>
      item.isTargetSkill && item.purpose !== 'diagnostic').slice(-policy.maximumScoreQuestions);
    const recommendationEvidence = fresh.map((item) => ({
      ...item,
      independent: item.independent && item.purpose !== 'formative',
    }));
    const recommendation = generateRecommendations({
      mastery, evidence: recommendationEvidence,
      prerequisites: input.prerequisites, misconceptions: input.misconceptions,
      complexAccuracyThreshold, hintDependencyThreshold,
      failedDelayedRetrieval: mastery.reasonCodes.includes('FAILED_DELAYED_RETRIEVAL'),
      partialDelayedRetrieval: input.retention?.signal === 'partial',
      evidencePolicy: 'distinct_questions_v2',
      hasTransferEvidence: fresh.some((item) => item.purpose === 'transfer' && item.independent && item.correct),
    });
    const focus = input.prerequisites.find((item) => item.code === recommendation?.focusSkillCode);
    const fingerprint = JSON.stringify({
      assessmentMasteryV2: true,
      asOf: input.asOf,
      recommendationEvidenceIds: recommendationEvidence.map(({ id }) => id),
      misconceptionIds: input.misconceptions.map(({ id }) => id),
      misconceptions: input.misconceptions,
      retention: input.retention,
      passedRetentionEvidenceIds: input.passedRetentionEvidenceIds,
      prerequisites: input.prerequisites,
      policy,
      recommendationPolicy: { complexAccuracyThreshold, hintDependencyThreshold },
      focus: focus?.id,
      state: mastery.state,
      reasons: mastery.reasonCodes,
      recommendation: recommendation?.reasonCodes,
    });
    const { error: writeError } = await client.rpc('persist_automatic_learning_decision', {
      p_student_id: studentId, p_skill_id: skillId, p_mastery_rule_set_id: masteryRule.data.id,
      p_state: mastery.state, p_reason: mastery.reason, p_reason_codes: mastery.reasonCodes,
      p_evidence_ids: mastery.supportingEvidenceIds, p_fingerprint: fingerprint,
      p_recommendation_rule_set_id: recommendation ? recommendationRule.data.id : null,
      p_recommendation_type: recommendation?.recommendationType ?? null,
      p_recommended_sequence: recommendation?.sequence ?? [],
      p_recommendation_reason: recommendation?.reason ?? null,
      p_recommendation_reason_codes: recommendation?.reasonCodes ?? [],
      p_recommendation_skill_id: focus?.id ?? null,
    });
    if (writeError) throw writeError;
  }
}
