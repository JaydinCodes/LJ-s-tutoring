'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { lessons, buildPracticeQuestions, explicitFeedbackByQuestion } = require('./grade9-term2-learning-content.cjs');

const requiredGrade9Term2Skills = new Set([
  'G9.ALG.LANGUAGE',
  'G9.ALG.LIKE_TERMS',
  'G9.ALG.SUBSTITUTION',
  'G9.ALG.DISTRIBUTIVE',
  'G9.ALG.EXPAND.MONOMIAL',
  'G9.ALG.EXPAND.BINOMIAL',
  'G9.ALG.EXPAND.BINOMIAL_SQUARE',
  'G9.ALG.FACTOR.COMMON',
  'G9.ALG.FACTOR.DOTS',
  'G9.ALG.FACTOR.TRINOMIAL',
  'G9.ALG.FRACTIONS.SIMPLIFY',
  'G9.EQN.MULTI_STEP',
  'G9.EQN.BRACKETS',
  'G9.EQN.FRACTIONS',
  'G9.EQN.ZERO_PRODUCT',
  'G9.EQN.FACTORISED',
  'G9.EQN.EXPONENTIAL',
  'G9.FUNC.INPUT_OUTPUT',
  'G9.FUNC.RULE_FROM_TABLE',
  'G9.FUNC.EQUIVALENT_FORMS',
]);

const requiredGrade8Term2Bridges = new Set([
  'G8-ALG-LANGUAGE-TERMS',
  'G8-ALG-SIMPLIFY-LIKE-TERMS',
  'G8-EQ-LINEAR-INVERSES',
  'G8-FUNC-INPUT-OUTPUT',
  'G8-GRAPH-PLOT-ORDERED-PAIRS',
]);

const banned = /placeholder|lorem ipsum|tbd|common operation error|unrelated answer/i;
const genericFeedback = /revisit the worked method|choose the correct answer|try again|common operation error|use this check/i;
const normalise = (value) => String(value).toLowerCase().replace(/\s+/g, ' ').trim();
const feedbackKeyFor = (question) => question.code.replace(/^Q\.G[89]\.T2\.PRACTICE\./, '');

function feedbackSemanticReviewChecklist(questions) {
  const rows = [
    '# Grade 9 Term 2 distractor-feedback semantic review checklist',
    '',
    'This checklist is intentionally a human academic review aid. The QA script validates stable mapping, completeness, uniqueness, option integrity and prohibited generic fallbacks; it does not certify that wording diagnoses every misconception correctly.',
    '',
    'For each row, confirm that the feedback identifies the misconception represented by the selected answer, states a correct next mathematical idea, remains grade appropriate, and does not reveal the complete solution too early.',
    '',
  ];
  for (const question of questions) {
    rows.push(`## ${question.code}`);
    rows.push('');
    rows.push(`- Prompt: ${question.prompt}`);
    rows.push(`- Correct answer: ${question.options[question.correctOption]}`);
    rows.push(`- Worked solution: ${question.solution}`);
    for (const [option, feedback] of Object.entries(question.distractorExplanations).sort(([left], [right]) => left.localeCompare(right))) {
      rows.push(`- ${option}. ${question.options[option]} — ${feedback}`);
    }
    rows.push('');
  }
  return `${rows.join('\n')}\n`;
}

function inventory() {
  const questions = buildPracticeQuestions();
  return {
    contentVersion: 'grade9-term2-sprint2-v1-explicit-distractor-feedback',
    generatedAt: '2026-12-01',
    lessons: lessons.map((item) => ({
      skillCode: item.skillCode,
      grade: item.grade,
      title: item.title,
      objective: item.objective,
      explanation: item.explanation,
      workedExample: item.workedExample,
      misconception: item.misconception,
      practiceQuestions: questions
        .filter((question) => question.skillCode === item.skillCode)
        .map((question) => ({
          code: question.code,
          prompt: question.prompt,
          options: question.options,
          correctOption: question.correctOption,
          distractorExplanations: question.distractorExplanations,
          solution: question.solution,
          hint: question.hint,
          reasoning: question.reasoning,
          reviewRecord: question.reviewRecord,
          activityCode: question.activityCode,
          feedbackSource: question.feedbackSource,
          feedbackByWrong: question.feedbackByWrong,
        })),
      publicationStatus: 'draft_requires_admin_review',
    })),
    totals: {
      lessons: lessons.length,
      grade9Lessons: lessons.filter((item) => item.grade === 'Grade 9').length,
      grade8BridgeLessons: lessons.filter((item) => item.grade === 'Grade 8').length,
      practiceQuestions: questions.length,
      activities: lessons.length,
    },
  };
}

function validate() {
  const errors = [];
  const questions = buildPracticeQuestions();
  const source = fs.readFileSync(path.join(__dirname, 'grade9-term2-learning-content.cjs'), 'utf8');
  if (/inferredDistractorFeedback|\|\|\s*inferred|generic.*feedback.*fallback/i.test(source)) {
    errors.push('Publication-ready content retains a generic inferred-feedback fallback.');
  }

  const lessonSkills = new Set(lessons.map((item) => item.skillCode));
  for (const skill of requiredGrade9Term2Skills) {
    if (!lessonSkills.has(skill)) errors.push(`Missing Grade 9 Term 2 lesson for ${skill}.`);
  }
  for (const skill of requiredGrade8Term2Bridges) {
    if (!lessonSkills.has(skill)) errors.push(`Missing Grade 8 Term 2 bridge lesson for ${skill}.`);
  }

  for (const item of lessons) {
    for (const field of ['title', 'objective', 'explanation', 'workedExample', 'misconception']) {
      const minimum = field === 'title' ? 8 : 24;
      if (!item[field] || item[field].trim().length < minimum) {
        errors.push(`${item.skillCode}: missing or too-short ${field}.`);
      }
    }
    if (!/\b(identify|classify|calculate|find|simplify|write|use|evaluate|extend|interpret|represent|decide|describe|explain|apply|model|connect|add|subtract|multiply|compare|expand|factorise|solve|rearrange|derive|translate|read|locate|substitute|recognise|clear)\b/i.test(item.objective)) {
      errors.push(`${item.skillCode}: learning objective needs an observable mathematical action.`);
    }
    const set = questions.filter((question) => question.skillCode === item.skillCode);
    if (set.length !== 4) errors.push(`${item.skillCode}: expected exactly four focused practice questions, found ${set.length}.`);
    if (!set.some((question) => question.reasoning)) errors.push(`${item.skillCode}: needs a misconception or reasoning question.`);
  }

  const codes = new Set();
  const prompts = new Set();
  const feedbackTexts = [];
  const knownSkills = new Set(lessons.map((item) => item.skillCode));

  for (const question of questions) {
    if (codes.has(question.code)) errors.push(`${question.code}: duplicate stable item code.`);
    codes.add(question.code);
    const prompt = normalise(question.prompt);
    if (prompts.has(prompt)) errors.push(`${question.code}: duplicate prompt.`);
    prompts.add(prompt);
    const optionKeys = Object.keys(question.options).sort();
    if (optionKeys.join(',') !== 'A,B,C,D') errors.push(`${question.code}: needs A–D options.`);
    if (new Set(Object.values(question.options)).size !== 4) errors.push(`${question.code}: options must be distinct.`);
    if (!question.options[question.correctOption]) errors.push(`${question.code}: correct option is absent.`);
    if (!knownSkills.has(question.skillCode)) errors.push(`${question.code}: maps to an unknown skill.`);
    const feedbackKey = feedbackKeyFor(question);
    const explicitMap = explicitFeedbackByQuestion[feedbackKey];
    if (question.feedbackSource !== 'explicitly_authored_v3') errors.push(`${question.code}: feedback must declare explicitly_authored_v3.`);
    if (!explicitMap) errors.push(`${question.code}: has no stable authored feedback mapping.`);
    else {
      const wrongValues = optionKeys.filter((key) => key !== question.correctOption).map((key) => question.options[key]).sort();
      if (Object.keys(explicitMap).sort().join('\u0000') !== wrongValues.join('\u0000')) {
        errors.push(`${question.code}: authored feedback keys do not exactly match the current wrong-option values.`);
      }
      for (const option of optionKeys.filter((key) => key !== question.correctOption)) {
        if (question.distractorExplanations[option] !== explicitMap[question.options[option]]) {
          errors.push(`${question.code}: ${option} is not using feedback explicitly authored for its selected wrong value.`);
        }
      }
    }
    const matchingLesson = lessons.find((item) => item.skillCode === question.skillCode);
    if (question.activityCode !== `A.${question.grade === 'Grade 8' ? 'G8' : 'G9'}.T2.${matchingLesson?.slug}`) {
      errors.push(`${question.code}: activity reference does not match its skill.`);
    }
    const expectedDistractors = optionKeys.filter((key) => key !== question.correctOption).sort().join(',');
    if (Object.keys(question.distractorExplanations).sort().join(',') !== expectedDistractors) {
      errors.push(`${question.code}: each distractor needs feedback.`);
    }
    const feedback = Object.values(question.distractorExplanations);
    if (![question.prompt, question.solution, question.hint, ...Object.values(question.options), ...feedback].every((value) => String(value).trim().length && !banned.test(String(value)))) {
      errors.push(`${question.code}: placeholder or incomplete instructional text.`);
    }
    if (feedback.some((value) => genericFeedback.test(String(value)) || String(value).trim().length < 45)) {
      errors.push(`${question.code}: distractor feedback must name a likely misconception and corrective method (min 45 chars).`);
    }
    if (new Set(feedback.map(normalise)).size !== feedback.length) {
      errors.push(`${question.code}: distractor feedback is repeated within the question.`);
    }
    feedback.forEach((value) => feedbackTexts.push({ code: question.code, value }));
    const correctNorm = normalise(question.options[question.correctOption]);
    if (correctNorm.length > 2 && normalise(question.hint).includes(correctNorm)) {
      errors.push(`${question.code}: hint reveals the keyed answer.`);
    }
    if (question.solution.trim().length < 24 || /^answer[:.]?\s*$/i.test(question.solution.trim())) {
      errors.push(`${question.code}: worked solution is not mathematically complete.`);
    }
    if (question.reasoning && question.reviewRecord !== 'mathematics_reviewer_required') {
      errors.push(`${question.code}: conceptual/reasoning item lacks a reviewer record.`);
    }
  }

  for (let left = 0; left < feedbackTexts.length; left += 1) {
    for (let right = left + 1; right < feedbackTexts.length; right += 1) {
      if (feedbackTexts[left].code !== feedbackTexts[right].code && normalise(feedbackTexts[left].value) === normalise(feedbackTexts[right].value)) {
        errors.push(`${feedbackTexts[left].code}/${feedbackTexts[right].code}: duplicate distractor feedback needs independent wording.`);
      }
    }
  }

  // Independent deterministic mathematical spot-checks across all three Term 2 topics.
  const answer = (code) => {
    const item = questions.find((question) => question.code === code);
    return item?.options[item.correctOption];
  };
  if (answer('Q.G9.T2.PRACTICE.ALG-SUB.02') !== '33') errors.push('Substitution check (2(-3)^2 - 5(-3) = 33) failed.');
  if (answer('Q.G9.T2.PRACTICE.ALG-DIST.03') !== '3x + 18') errors.push('Distributive simplification check failed.');
  if (answer('Q.G9.T2.PRACTICE.ALG-BINO.02') !== '2x² + 7x − 4') errors.push('Binomial product check failed.');
  if (answer('Q.G9.T2.PRACTICE.ALG-SQBIN.02') !== '4a² − 12a + 9') errors.push('Square of binomial check failed.');
  if (answer('Q.G9.T2.PRACTICE.ALG-DOTS.03') !== '2(x − 5)(x + 5)') errors.push('HCF + DOTS factorisation check failed.');
  if (answer('Q.G9.T2.PRACTICE.ALG-TRIN.03') !== '2(x − 2)(x − 3)') errors.push('HCF + trinomial factorisation check failed.');
  if (answer('Q.G9.T2.PRACTICE.ALG-FRAC.02') !== 'x − 3') errors.push('Algebraic fraction simplification check failed.');
  if (!questions.find((question) => question.code === 'Q.G9.T2.PRACTICE.ALG-FRAC.02')?.prompt.includes('x ≠ −3')) {
    errors.push('Algebraic fraction domain restriction (x ≠ −3) is missing.');
  }
  if (answer('Q.G9.T2.PRACTICE.EQN-BRAC.04') !== 'x = 5') errors.push('Bracketed negative equation check failed.');
  if (answer('Q.G9.T2.PRACTICE.EQN-FRAC.03') !== 'x = 12') errors.push('Fractional equation LCD check failed.');
  if (answer('Q.G9.T2.PRACTICE.EQN-FACT.03') !== 'x = −2 or x = −4') errors.push('Factorised quadratic equation check failed.');
  if (answer('Q.G9.T2.PRACTICE.EQN-EXP.02') !== 'x = 2') errors.push('Exponential equation check failed.');
  if (answer('Q.G9.T2.PRACTICE.FUNC-IO.03') !== '13') errors.push('Flow diagram signed input check failed.');
  if (answer('Q.G9.T2.PRACTICE.FUNC-RULE.01') !== 'y = 3x + 2') errors.push('Linear table rule check failed.');
  if (answer('Q.G9.T2.PRACTICE.FUNC-EQUIV.03') !== '(4, 11)') errors.push('Equivalent linear representation check failed.');

  return errors;
}

if (require.main === module) {
  const errors = validate();
  if (errors.length) {
    process.stderr.write(`Grade 9 Term 2 content QA failed:\n- ${errors.join('\n- ')}\n`);
    process.exit(1);
  }
  const summary = inventory();
  if (process.argv.includes('--write')) {
    const output = path.join(__dirname, '..', 'docs', 'product', 'GRADE9_TERM2_INSTRUCTIONAL_CONTENT_EXPORT.json');
    fs.writeFileSync(output, `${JSON.stringify(summary, null, 2)}\n`);
    const checklist = path.join(__dirname, '..', 'docs', 'product', 'GRADE9_TERM2_DISTRACTOR_FEEDBACK_SEMANTIC_REVIEW.md');
    fs.writeFileSync(checklist, feedbackSemanticReviewChecklist(buildPracticeQuestions()));
    process.stdout.write(`Wrote ${output}\n`);
    process.stdout.write(`Wrote ${checklist}\n`);
  }
  process.stdout.write(`Grade 9 Term 2 content QA passed: ${summary.totals.grade9Lessons} Grade 9 lessons, ${summary.totals.grade8BridgeLessons} Grade 8 bridges, ${summary.totals.practiceQuestions} practice questions and ${summary.totals.activities} activities.\n`);
}

module.exports = { validate, inventory };
