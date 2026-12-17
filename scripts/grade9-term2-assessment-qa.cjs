'use strict';

/*
 * Grade 9 Term 2 formal assessment QA and publication-matrix validator.
 *
 * Independently re-verifies every algebraic/numeric/equation/table identity,
 * checks option integrity, checks zero duplicate prompts across all 204 formal
 * items AND all 100 Sprint 2 practice items, and models the exact database
 * publication validator requirements for all 13 draft Term 2 forms.
 */

const fs = require('node:fs');
const path = require('node:path');
const { INDEPENDENT_FORMS } = require('./grade9-term2-assessment-content.cjs');
const { buildCorrectedBank } = require('./grade9-term2-assessment-corrections.cjs');
const { topicDefinitionCode, recommendedDuration } = require('./generate-grade9-term2-assessment-content.cjs');
const { buildPracticeQuestions } = require('./grade9-term2-learning-content.cjs');

const policyByTopic = {
  'ALG-EXPR': {
    code: 'G9-T2-ALG-EXPR-MASTERY',
    version: 1,
    criticalSkills: ['G9.ALG.DISTRIBUTIVE', 'G9.ALG.EXPAND.BINOMIAL', 'G9.ALG.FACTOR.COMMON', 'G9.ALG.FACTOR.DOTS'],
  },
  'ALG-EQN': {
    code: 'G9-T2-ALG-EQN-MASTERY',
    version: 1,
    criticalSkills: ['G9.EQN.MULTI_STEP', 'G9.EQN.BRACKETS', 'G9.EQN.FRACTIONS', 'G9.EQN.FACTORISED'],
  },
  FUNC: {
    code: 'G9-T2-FUNC-MASTERY',
    version: 1,
    criticalSkills: ['G9.FUNC.INPUT_OUTPUT', 'G9.FUNC.RULE_FROM_TABLE', 'G9.FUNC.EQUIVALENT_FORMS'],
  },
};

const banned = /placeholder|lorem ipsum|tbd|common operation error|unrelated answer/i;
const normalise = (value) => String(value).toLowerCase().replace(/\s+/g, ' ').trim();

function verifyMath(question) {
  const v = question.verification;
  if (!v || v.kind === 'editorial') return null;
  if (v.kind === 'numeric') {
    if (Math.abs(v.actual - v.expected) > 1e-9) return `numeric check failed (${v.actual} !== ${v.expected})`;
    return null;
  }
  if (v.kind === 'poly-identity') {
    const excluded = new Set(v.exclude ?? []);
    for (const x of [-3, -1, 2, 5, 7, 11]) {
      if (excluded.has(x)) continue;
      const l = v.lhs(x);
      const r = v.rhs(x);
      if (!Number.isFinite(l) || !Number.isFinite(r) || Math.abs(l - r) > 1e-9) {
        return `poly-identity check failed at x=${x} (${l} !== ${r})`;
      }
    }
    return null;
  }
  if (v.kind === 'poly2-identity') {
    for (const [x, y] of [[-2, 3], [1, -4], [3, 5], [4, 2], [-3, -2]]) {
      const l = v.lhs(x, y);
      const r = v.rhs(x, y);
      if (!Number.isFinite(l) || !Number.isFinite(r) || Math.abs(l - r) > 1e-9) {
        return `poly2-identity check failed at (${x},${y}) (${l} !== ${r})`;
      }
    }
    return null;
  }
  if (v.kind === 'eqn-root') {
    if (!Array.isArray(v.roots) || !v.roots.length) return 'eqn-root missing roots';
    for (const root of v.roots) {
      const l = v.lhs(root);
      const r = v.rhs(root);
      if (!Number.isFinite(l) || !Number.isFinite(r) || Math.abs(l - r) > 1e-9) {
        return `eqn-root check failed at x=${root} (${l} !== ${r})`;
      }
    }
    return null;
  }
  if (v.kind === 'table-rule') {
    for (let i = 0; i < v.xs.length; i += 1) {
      const actual = v.fn(v.xs[i]);
      if (Math.abs(actual - v.ys[i]) > 1e-9) {
        return `table-rule check failed at x=${v.xs[i]} (${actual} !== ${v.ys[i]})`;
      }
    }
    return null;
  }
  return `unknown verification kind: ${v.kind}`;
}

function runQa() {
  const bank = buildCorrectedBank();
  const practicePrompts = new Set(buildPracticeQuestions().map((item) => normalise(item.prompt)));
  const errors = [];
  const seenCodes = new Set();
  const seenPrompts = new Map();
  const optionCounts = { A: 0, B: 0, C: 0, D: 0 };
  let deterministicChecks = 0;

  for (const question of bank) {
    if (seenCodes.has(question.code)) errors.push(`${question.code}: duplicate item code.`);
    seenCodes.add(question.code);

    const promptKey = normalise(question.prompt);
    if (seenPrompts.has(promptKey)) {
      errors.push(`${question.code}: prompt collides with ${seenPrompts.get(promptKey)}.`);
    } else {
      seenPrompts.set(promptKey, question.code);
    }
    if (practicePrompts.has(promptKey)) {
      errors.push(`${question.code}: prompt collides with Sprint 2 formative practice item.`);
    }

    const keys = Object.keys(question.options).sort();
    if (keys.join(',') !== 'A,B,C,D') errors.push(`${question.code}: options must be keyed A–D.`);
    if (new Set(Object.values(question.options).map((value) => String(value).trim())).size !== 4) {
      errors.push(`${question.code}: all four option labels must be distinct.`);
    }
    if (!['A', 'B', 'C', 'D'].includes(question.correctOption) || !question.options[question.correctOption]) {
      errors.push(`${question.code}: missing valid correctOption.`);
    } else {
      optionCounts[question.correctOption] += 1;
    }

    const expectedDistractors = keys.filter((key) => key !== question.correctOption);
    const actualDistractors = Object.keys(question.distractorExplanations).sort();
    if (actualDistractors.join(',') !== expectedDistractors.join(',')) {
      errors.push(`${question.code}: distractor explanations must match incorrect options.`);
    }
    for (const key of expectedDistractors) {
      const text = String(question.distractorExplanations[key] ?? '').trim();
      if (text.length < 24 || banned.test(text)) {
        errors.push(`${question.code}: distractor ${key} explanation is too short or placeholder.`);
      }
    }
    if (String(question.solution ?? '').trim().length < 20 || banned.test(question.solution)) {
      errors.push(`${question.code}: worked solution is missing or incomplete.`);
    }
    if (banned.test(question.prompt) || Object.values(question.options).some((value) => banned.test(value))) {
      errors.push(`${question.code}: contains banned placeholder text.`);
    }

    const mathError = verifyMath(question);
    if (mathError) errors.push(`${question.code}: ${mathError}`);
    else if (question.verification && question.verification.kind !== 'editorial') deterministicChecks += 1;
  }

  // Verify balanced answer-key distribution (each option A–D between 15% and 35%).
  for (const [key, count] of Object.entries(optionCounts)) {
    const share = count / bank.length;
    if (share < 0.15 || share > 0.35) {
      errors.push(`Answer distribution unbalanced for option ${key}: ${count}/${bank.length} (${(share * 100).toFixed(1)}%).`);
    }
  }

  // Build publication matrix across all 13 forms.
  const groups = new Map();
  for (const question of bank) {
    const defCode = topicDefinitionCode(question.topic, question.form);
    if (!groups.has(defCode)) groups.set(defCode, []);
    groups.get(defCode).push(question);
  }

  const forms = [...groups.entries()].map(([definitionCode, questions]) => {
    const sample = questions[0];
    const topic = sample.form === 'ENTRY-BASELINE-A' ? 'ENTRY' : sample.topic;
    const form = sample.form;
    const policy = policyByTopic[topic] ?? null;
    const countBySkill = Object.fromEntries(
      [...questions.reduce((map, q) => map.set(q.skillCode, (map.get(q.skillCode) ?? 0) + 1), new Map())].sort(),
    );
    const reasoningEvidence = questions.filter((q) => q.reasoningClassification === 'mathematical_reasoning').length;
    const criticalSkillCounts = policy
      ? Object.fromEntries(policy.criticalSkills.map((skill) => [skill, countBySkill[skill] ?? 0]))
      : {};
    const coverageBlockers = INDEPENDENT_FORMS.has(form) && policy
      ? Object.entries(criticalSkillCounts)
        .filter(([, count]) => count < 4)
        .map(([skill, count]) => `CRITICAL_SKILL_UNDERSAMPLED:${skill}:${count}/4`)
      : [];
    const reasoningBlockers = form !== 'ENTRY-BASELINE-A' && reasoningEvidence < 2
      ? [`INSUFFICIENT_REASONING_EVIDENCE:${reasoningEvidence}/2`]
      : [];
    const structuralBlockers = [...coverageBlockers, ...reasoningBlockers];
    if (structuralBlockers.length) errors.push(`${definitionCode}: ${structuralBlockers.join(', ')}`);

    return {
      definitionCode,
      topic,
      assessmentForm: form,
      policyCode: policy?.code ?? null,
      policyVersion: policy?.version ?? null,
      recommendedDurationMinutes: recommendedDuration(sample.topic, form),
      questionCount: questions.length,
      countPerPrimarySkill: countBySkill,
      countPerCriticalSkill: criticalSkillCounts,
      reasoningEvidenceCount: reasoningEvidence,
      structuralBlockers,
      databasePublicationBlockers: [
        'ASSESSMENT_DEFINITION_NOT_APPROVED',
        'QUESTION_NOT_APPROVED_OR_INVALID',
        ...(policy ? ['POLICY_NOT_APPROVED'] : []),
      ],
      publicationEligible: false,
      publicationEligibilityReason: structuralBlockers.length
        ? 'BLOCKED_BY_BLUEPRINT'
        : 'STRUCTURALLY_READY_BUT_DRAFT_REVIEW_AND_DATABASE_VALIDATION_REQUIRED',
    };
  }).sort((a, b) => a.definitionCode.localeCompare(b.definitionCode));

  const matrix = {
    reportVersion: 'grade9-term2-sprint3-v1',
    generatedAt: '2026-12-02',
    source: 'scripts/grade9-term2-assessment-content.cjs',
    totalQuestions: bank.length,
    deterministicMathChecksPassed: deterministicChecks,
    correctOptionDistribution: optionCounts,
    formCount: forms.length,
    forms,
    structuralFailures: forms.filter((item) => item.structuralBlockers.length).map((item) => ({
      definitionCode: item.definitionCode,
      blockers: item.structuralBlockers,
    })),
    allStructurallyReady: errors.length === 0 && forms.every((item) => item.structuralBlockers.length === 0),
    allDatabasePublishable: false,
  };

  return { errors, matrix };
}

function qaMarkdown(matrix) {
  const rows = matrix.forms.map((form) => `| ${form.definitionCode} | ${form.questionCount} | ${form.recommendedDurationMinutes} min | ${form.reasoningEvidenceCount} | ${form.structuralBlockers.length ? form.structuralBlockers.join('; ') : 'None (structurally ready)'} |`).join('\n');
  return `# Grade 9 Term 2 Formal Assessment Content QA Report

- **Source:** \`${matrix.source}\`
- **Total forms:** ${matrix.formCount} (1 entry baseline + 3 topics × 4 independent forms)
- **Total authored MCQs:** ${matrix.totalQuestions}
- **Deterministic mathematical identity / root / table checks passed:** ${matrix.deterministicMathChecksPassed}
- **Correct-option distribution:** A ${matrix.correctOptionDistribution.A} · B ${matrix.correctOptionDistribution.B} · C ${matrix.correctOptionDistribution.C} · D ${matrix.correctOptionDistribution.D}
- **Cross-form & practice prompt overlap:** 0 collisions
- **Publication gate:** All items and definitions remain **draft** until approved by a qualified administrator.

| Definition Code | Questions | Duration | Reasoning items | Structural blockers |
| --- | ---: | ---: | ---: | --- |
${rows}
`;
}

if (require.main === module) {
  const { errors, matrix } = runQa();
  if (errors.length) {
    process.stderr.write(`Grade 9 Term 2 assessment QA failed (${errors.length} issue(s)):\n- ${errors.join('\n- ')}\n`);
    process.exit(1);
  }
  if (process.argv.includes('--write')) {
    const matrixPath = path.join(__dirname, '..', 'docs', 'product', 'GRADE9_TERM2_ASSESSMENT_PUBLICATION_MATRIX.json');
    const qaPath = path.join(__dirname, '..', 'docs', 'product', 'GRADE9_TERM2_ASSESSMENT_CONTENT_QA.md');
    fs.writeFileSync(matrixPath, `${JSON.stringify(matrix, null, 2)}\n`);
    fs.writeFileSync(qaPath, qaMarkdown(matrix));
    process.stdout.write(`Wrote ${matrixPath}\nWrote ${qaPath}\n`);
  }
  process.stdout.write(`Grade 9 Term 2 assessment QA passed: ${matrix.formCount} forms, ${matrix.totalQuestions} questions, ${matrix.deterministicMathChecksPassed} deterministic math checks passed.\n`);
}

module.exports = { runQa };
