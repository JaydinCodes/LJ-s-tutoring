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

test('2026 ATP covers all teaching blocks with separate language and manipulation goals', () => {
  const { grade9YearPlan: plan } = loaded.exports;
  const byTerm = [1, 2, 3, 4].map(term => plan.filter(topic => topic.term === term));
  assert.deepEqual(byTerm.map(topics => topics.map(topic => topic.hours)), [
    [7, 4.5, 9, 7, 4.5, 4.5], [11.5, 9, 9, 9], [9, 4.5, 10.5, 4.5], [4.5, 4.5, 9],
  ]);
  assert.deepEqual(byTerm.map(topics => topics.flatMap(topic => topic.subtopics).length), [22, 18, 24, 13]);
  const all = plan.flatMap(topic => topic.subtopics);
  assert.equal(new Set(all.map(item => item.id)).size, all.length);
  for (const topic of plan) {
    assert.ok(topic.subtopics.length > 1);
    for (const item of topic.subtopics) {
      assert.ok(item.id.startsWith('t' + topic.term + '-') && item.title && item.goal);
    }
  }
  const algebra = plan.filter(topic => topic.topicCode === 'ALGEBRAIC-EXPRESSIONS');
  assert.deepEqual(algebra.map(topic => topic.subtopics[0].title), ['Parts of an expression', 'Simplification and substitution']);
  assert.ok(byTerm.slice(2).flat().every(topic => groupTopicSkills(topic.topicCode, []).every(group => !group.skills.length)));
});

test('all 19 Whole Numbers sections align with their existing skills', () => {
  const content = fs.readFileSync(path.join(root, 'src/features/learning/wholeNumbersPathwayContent.ts'), 'utf8');
  const js = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const pathway = { exports: {} };
  new Function('exports', 'require', 'module', js)(pathway.exports, require, pathway);
  const sections = pathway.exports.WHOLE_NUMBERS_SECTIONS;
  const groups = loaded.exports.grade9YearPlan[0].subtopics;
  assert.deepEqual(groups.flatMap(group => group.pathwaySections), Array.from({ length: 19 }, (_, i) => i + 1));
  for (const group of groups) {
    for (const number of group.pathwaySections) {
      const actual = sections[number - 1];
      assert.equal(actual.id, 'T1-WN-' + String(number).padStart(2, '0'));
      assert.ok(group.skillCodes.includes(actual.skillCode));
    }
  }
});

test('each Moodle example belongs to a distinct teaching block and a stable subtopic ID', () => {
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'tests/integration/moodle/moodle/notes.json'), 'utf8'));
  const { grade9YearPlan: plan } = loaded.exports;
  assert.equal(Object.keys(notes).length, plan.length);
  for (const topic of plan) {
    const examples = topic.subtopics.filter(item => Object.hasOwn(notes, item.id));
    assert.equal(examples.length, 1, topic.title);
    assert.ok(notes[examples[0].id].trim());
  }
});
