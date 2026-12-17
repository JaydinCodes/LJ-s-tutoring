const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..', '..');
const source = fs.readFileSync(path.join(root, 'src/features/learning/grade9LearningSubtopics.ts'), 'utf8');
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const loaded = { exports: {} };
new Function('exports', 'require', 'module', output)(loaded.exports, require, loaded);
const { groupTopicSkills } = loaded.exports;

const skill = (skillCode) => ({ skillCode, lessonAvailable: true, activityCode: null });

test('known skills appear in their subtopics and missing subtopics have no invented lesson', () => {
  const skills = [skill('G9.ALG.FACTOR.COMMON'), skill('G9.ALG.EXPAND.BINOMIAL'), skill('G9.ALG.LANGUAGE')];
  const groups = groupTopicSkills('ALGEBRAIC-EXPRESSIONS', skills);
  assert.ok(groups.find((group) => group.title === 'Common factors').skills.includes(skills[0]));
  assert.ok(groups.find((group) => group.title === 'Distributive law and expansion').skills.includes(skills[1]));
  assert.deepEqual(new Set(groups.flatMap((group) => group.skills)), new Set(skills));
  assert.ok(groups.some((group) => group.skills.length === 0));
});

test('unknown skills and unknown topics remain accessible in their original order', () => {
  const skills = [skill('CUSTOM-ONE'), skill('CUSTOM-TWO')];
  for (const topic of ['INTEGERS', 'UNKNOWN-TOPIC']) {
    const groups = groupTopicSkills(topic, skills);
    assert.deepEqual(groups.flatMap((group) => group.skills), skills);
  }
});

test('the Grade 9 term 1 and 2 outline contains forty distinct subtopics', () => {
  const topicCodes = ['WHOLE-NUMBERS', 'INTEGERS', 'EXPONENTS', 'NUMERIC-GEOMETRIC-PATTERNS', 'FUNCTIONS-RELATIONSHIPS', 'ALGEBRAIC-EXPRESSIONS', 'ALGEBRAIC-EQUATIONS', 'LINEAR-GRAPHS', 'GEOMETRY-OF-STRAIGHT-LINES'];
  const groups = topicCodes.flatMap((topic) => groupTopicSkills(topic, []));
  assert.equal(groups.length, 40);
  assert.ok(groups.every((group) => group.title && group.skills.length === 0));
});

test('worked examples keep authored numbered lines and decimals intact', () => {
  const { workedExampleSteps } = loaded.exports;
  assert.deepEqual(workedExampleSteps('Expand 4(x + 3).\n1. Multiply 4 by x.\n2. Multiply 4 by 3.'), [
    'Expand 4(x + 3).', 'Multiply 4 by x.', 'Multiply 4 by 3.',
  ]);
  assert.deepEqual(workedExampleSteps('Use 0.25 as a fraction. It equals 1/4.'), [
    'Use 0.25 as a fraction.', 'It equals 1/4.',
  ]);
  assert.deepEqual(workedExampleSteps(''), []);
});

test('one existing lesson can support several subtopics without becoming separate progress', () => {
  const operations = skill('G9-NUM-INTEGERS-OPERATIONS');
  const groups = groupTopicSkills('INTEGERS', [operations]);
  for (const title of ['Addition and subtraction', 'Multiplication and division', 'Properties and order']) {
    assert.deepEqual(groups.find((group) => group.title === title).skills, [operations]);
  }
  assert.equal(groups.find((group) => group.title === 'Integer powers and roots').skills.length, 0);
});