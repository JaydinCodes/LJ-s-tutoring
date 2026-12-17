const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..', '..');
const migrationPath = path.join(root, 'supabase', 'migrations', '20261201120000_grade9_term2_learning_foundation.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');

function loadContracts() {
  const source = fs.readFileSync(
    path.join(root, 'src', 'features', 'learning', 'grade9Term1FoundationContracts.ts'),
    'utf8',
  );
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('exports', 'require', 'module', '__filename', '__dirname', output)(module.exports, require, module, '', '');
  return module.exports;
}

test('Grade 9 Term 2 foundation migration maps the DBE CAPS Term 2 sequence, bridges, misconceptions, policies and draft forms', () => {
  for (const topic of ['ALGEBRAIC-EXPRESSIONS', 'ALGEBRAIC-EQUATIONS', 'FUNCTIONS-RELATIONSHIPS']) {
    assert.match(migration, new RegExp(`'${topic}'`), `missing Term 2 topic ${topic}`);
  }

  for (const skill of [
    'G9.EQN.EXPONENTIAL',
    'G9.FUNC.INPUT_OUTPUT',
    'G9.FUNC.RULE_FROM_TABLE',
    'G9.FUNC.EQUIVALENT_FORMS',
  ]) {
    assert.match(migration, new RegExp(`'${skill.replace(/\./g, '\\.')}'`), `missing Term 2 skill ${skill}`);
  }

  for (const bridge of [
    'G8-ALG-LANGUAGE-TERMS',
    'G8-ALG-SIMPLIFY-LIKE-TERMS',
    'G8-EQ-LINEAR-INVERSES',
    'G8-FUNC-INPUT-OUTPUT',
    'G8-GRAPH-PLOT-ORDERED-PAIRS',
    'G9-EXP-LAWS-EXTENDED',
    'G9-PAT-GENERAL-RULE',
  ]) {
    assert.match(migration, new RegExp(`'${bridge}'`), `missing prerequisite bridge ${bridge}`);
  }

  for (const policy of [
    'G9-T2-ALG-EXPR-MASTERY',
    'G9-T2-ALG-EQN-MASTERY',
    'G9-T2-FUNC-MASTERY',
  ]) {
    assert.match(migration, new RegExp(`'${policy}'`), `missing Term 2 policy ${policy}`);
  }

  assert.match(migration, /'G9-T2-ENTRY-BASELINE-A'/);
  assert.match(migration, /'-ENDLINE-REASSESSMENT-B'/);
  assert.match(migration, /alter table public\.learning_assessment_definitions[\s\S]*add column if not exists term smallint/);
  assert.match(migration, /No new[\s\S]*Term 2 content is published/i);
  assert.doesNotMatch(migration, /insert into public\.topic_mastery_policies[^;]*'approved'/i);
  assert.doesNotMatch(migration, /insert into public\.learning_assessment_definitions[^;]*'approved'/i);
});

test('multi-term RPCs enforce security definer search_path, role guards and explicit grants', () => {
  for (const fn of [
    'set_my_grade9_learning_context',
    'get_my_grade9_topic_learning_map',
    'get_my_grade9_learning_journey',
    'get_my_grade9_term1_learning_journey',
    'get_grade9_learning_journey_readiness',
    'get_grade9_term2_assessment_content_coverage',
  ]) {
    assert.match(
      migration,
      new RegExp(`create or replace function public\\.${fn}\\([\\s\\S]*?security definer set search_path = ''`),
      `${fn} must use security definer with empty search_path`,
    );
    assert.match(
      migration,
      new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public, anon`),
      `${fn} must revoke public and anon execute`,
    );
    assert.match(
      migration,
      new RegExp(`grant execute on function public\\.${fn}\\([^)]*\\) to authenticated`),
      `${fn} must grant authenticated execute`,
    );
  }

  assert.match(migration, /public\.current_profile_role\(\) <> 'student'/);
  assert.match(migration, /perform public\.content_admin_required\(\)/);
  assert.match(migration, /invalid_curriculum_term/);
});

test('Term 2 mastery evaluation reuses the pure Term 1 policy contract without relaxing reasoning or critical-skill gates', () => {
  const { evaluateTopicMastery, determineTopicProgression } = loadContracts();
  const term2Policy = {
    overallAchievementThreshold: 80,
    criticalSkillCoverageThreshold: 100,
    minimumReasoningEvidenceCount: 2,
    minimumReasoningAchievementThreshold: 80,
    strongBaselineThreshold: 90,
    formalScoredAttemptsPerQuestion: 1,
    practiceAttemptsPerQuestion: 3,
    requiresMasteryChallenge: true,
  };

  const incomplete = evaluateTopicMastery(term2Policy, {
    overallAchievement: 90,
    criticalSkills: [
      { skillCode: 'G9.ALG.DISTRIBUTIVE', isCritical: true, state: 'secure' },
      { skillCode: 'G9.ALG.EXPAND.BINOMIAL', isCritical: true, state: 'secure' },
      { skillCode: 'G9.ALG.FACTOR.COMMON', isCritical: true, state: 'secure' },
      { skillCode: 'G9.ALG.FACTOR.DOTS', isCritical: true, state: 'unknown' },
    ],
    mathematicalReasoningEvidence: [
      { independentlyCompleted: true, correct: true },
      { independentlyCompleted: true, correct: true },
    ],
    masteryChallengePassed: true,
  });
  assert.equal(incomplete.status, 'evidence_incomplete');

  const mastered = evaluateTopicMastery(term2Policy, {
    overallAchievement: 88,
    criticalSkills: [
      { skillCode: 'G9.FUNC.INPUT_OUTPUT', isCritical: true, state: 'secure' },
      { skillCode: 'G9.FUNC.RULE_FROM_TABLE', isCritical: true, state: 'secure' },
      { skillCode: 'G9.FUNC.EQUIVALENT_FORMS', isCritical: true, state: 'secure' },
    ],
    mathematicalReasoningEvidence: [
      { independentlyCompleted: true, correct: true },
      { independentlyCompleted: true, correct: true },
    ],
    masteryChallengePassed: true,
  });
  assert.equal(mastered.status, 'mastered');

  const bridgeRecommended = determineTopicProgression(
    term2Policy,
    [{ skillCode: 'G8-EQ-LINEAR-INVERSES', state: 'not_secure' }],
    null,
    null,
  );
  assert.equal(bridgeRecommended.action, 'targeted_remediation');
  assert.deepEqual(bridgeRecommended.focusSkillCodes, ['G8-EQ-LINEAR-INVERSES']);
});

test('frontend learning routes and admin readiness support Term 1 and Term 2 while keeping Term 1 RPC compatibility', () => {
  const repo = fs.readFileSync(path.join(root, 'src', 'features', 'learning', 'studentLearningRepository.ts'), 'utf8');
  const home = fs.readFileSync(path.join(root, 'src', 'features', 'learning', 'StudentLearningRoute.tsx'), 'utf8');
  const topic = fs.readFileSync(path.join(root, 'src', 'features', 'learning', 'StudentLearningTopicRoute.tsx'), 'utf8');
  const map = fs.readFileSync(path.join(root, 'src', 'features', 'learning', 'LearningMap.tsx'), 'utf8');
  const adminRepo = fs.readFileSync(path.join(root, 'src', 'features', 'admin', 'learningContentRepository.ts'), 'utf8');
  const adminRoute = fs.readFileSync(path.join(root, 'src', 'features', 'admin', 'AdminLearningContentRoute.tsx'), 'utf8');

  assert.match(repo, /get_my_grade9_learning_journey/);
  assert.match(repo, /get_my_grade9_term1_learning_journey/);
  assert.match(repo, /get_my_grade9_topic_learning_map/);
  assert.match(repo, /get_my_grade9_term1_topic_learning_map/);
  assert.match(repo, /set_my_grade9_learning_context/);
  assert.match(repo, /set_my_grade9_term1_learning_context/);

  assert.match(home, /learning-term-tabs/);
  assert.match(home, /Grade 9 Mathematics terms/);
  assert.match(home, /Term \$\{activeTerm\}/);
  assert.match(topic, /Grade 9 Mathematics · Term \$\{topicTerm\}/);
  assert.match(map, /Grade 9 Term \$\{term\} topic map/);

  assert.match(adminRepo, /get_grade9_learning_journey_readiness/);
  assert.match(adminRoute, /Grade 9 Term 2 learner readiness/);
  assert.match(adminRoute, /Grade 9 Term 1 learner readiness/);
});
