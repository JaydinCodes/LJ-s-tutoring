import type { Page } from '@playwright/test';

export const topicCode = 'WHOLE-NUMBERS';
export const skills = [
  ['G9-NUM-REAL-IRRATIONAL', 'Understanding number families'],
  ['G9-NUM-WHOLE-HCF-LCM', 'Factors, prime factors, HCF and LCM'],
  ['G9-NUM-RATIO-RATE', 'Ratios and rates'],
  ['G9-NUM-DIRECT-INVERSE-PROPORTION', 'Direct and inverse proportion'],
  ['G9-NUM-FINANCIAL-APPLICATIONS', 'Financial mathematics'],
] as const;

export async function useWholeNumbersPathway(page: Page, unavailableSkill?: string, assessmentType?: 'topic_baseline' | 'endline') {
  let expiresAt: string | undefined;
  let selectedOption: string | null = null;
  let submitted = false;
  const assessment = { definitionId: 'whole-form', formVersionId: 'whole-form-v1', topicCode, topicName: 'Whole Numbers', name: 'Whole Numbers test form', assessmentType, questionCount: 1, durationMinutes: 15 };
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth', JSON.stringify({ role: 'student', email: 'studio.e2e@projectodysseus.test' })));
  await page.route('**/rest/v1/rpc/**', async (route) => {
    const rpc = route.request().url().split('/').pop() ?? '';
    const input = route.request().postDataJSON() as { p_topic_code?: string; p_selected_option?: string } | null;
    const lessonSkills = skills.map(([skillCode, skillName], index) => ({
      skillCode, skillName, skillDescription: `Test-only reviewed ${skillName} content.`, activityCode: `ACT.STUDIO.${index + 1}`,
      content: skillCode === unavailableSkill ? null : { title: skillName, learningObjective: 'Explore the visual before independent practice.', explanation: 'Reviewed test-only content.', workedExample: 'Reviewed test-only example.' },
    }));
    const topic = { topicCode: input?.p_topic_code ?? topicCode, topicName: 'Whole Numbers', topicDescription: 'Test-only studio content.', areaName: 'Numbers', skills: lessonSkills };
    const map = { topicCode, topicName: 'Whole Numbers', skills: lessonSkills.map((skill) => ({ ...skill, lessonAvailable: skill.skillCode !== unavailableSkill, practiceStatus: 'not_started', practiceAttempted: false, skillEvidenceState: null, skillEvidenceAt: null })), baseline: { status: assessmentType === 'endline' ? 'completed' : 'available' }, endline: { status: assessmentType === 'endline' ? 'available' : 'unavailable' } };
    const journey = { primary: { action: 'continue_learning', topicCode, title: 'Continue learning', description: 'Four focused questions', route: '/dashboard/student/learning/activity/ACT.STUDIO.1', reasonCodes: [] }, topics: [{ topicCode, topicName: 'Whole Numbers', status: 'learning_in_progress', topicMasteryStatus: null, reasonCodes: [], lastUpdatedAt: '2026-11-23T00:00:00.000Z', contentAvailable: true, availableAssessmentTypes: [], focusSkillCode: null }], currentTopic: null, alternatives: [], prerequisiteRecommendation: null, lastProgressAt: '2026-11-23T00:00:00.000Z', contentAvailable: true, context: {} };
    if (rpc === 'get_my_learning_assessment_session') expiresAt ??= new Date(Date.now() + 900_000).toISOString();
    const answers: Record<string, unknown> = {
      get_my_grade9_learning_topic: topic,
      get_my_grade9_learning_catalogue: [{ ...topic, skills: lessonSkills.map((skill) => ({ ...skill, hasExplanation: !!skill.content })) }],
      get_my_grade9_term1_topic_learning_map: map,
      get_my_grade9_term1_learning_journey: journey,
      get_my_approved_learning_video_resources: [],
      set_my_grade9_term1_learning_context: null,
      get_my_available_learning_assessments: assessmentType ? [assessment] : [],
      start_my_learning_assessment: 'whole-session',
      save_my_learning_assessment_answer: null,
      submit_my_learning_assessment: 'whole-session',
      get_my_learning_assessment_session: {
        sessionId: 'whole-session', assessment, status: submitted ? 'submitted' : 'in_progress',
        serverNow: new Date().toISOString(), expiresAt,
        questions: [{ sessionQuestionId: 'whole-question', sequenceNumber: 1, prompt: 'Simplify \\(\\sqrt{\\frac{9}{16}}\\).',
          options: { A: '\\(\\frac{3}{4}\\)', B: '\\(\\frac{9}{16}\\)', C: '1', D: '0' }, selectedOption }],
        result: submitted ? { rawScore: 1, totalMarks: 1, percentage: 100, questionFeedback: [], skillBreakdown: [] } : null,
      },
    };
    if (assessmentType && !submitted) {
      Object.assign(journey.primary, { action: assessmentType === 'endline' ? 'start_endline' : 'start_baseline',
        topicCode, route: '/dashboard/student/learning/assessment/whole-form', title: 'Assessment ready' });
    }
    if (rpc === 'save_my_learning_assessment_answer') selectedOption = input?.p_selected_option ?? null;
    if (rpc === 'submit_my_learning_assessment') submitted = true;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answers[rpc] ?? null) });
  });
}
