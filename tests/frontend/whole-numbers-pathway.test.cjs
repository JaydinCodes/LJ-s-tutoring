const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const temml = require('temml');
const root = path.resolve(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
function content(file = 'wholeNumbersPathwayContent.ts') {
  const output = ts.transpileModule(read(`src/features/learning/${file}`), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function('exports', 'require', 'module', output)(module.exports, require, module);
  return module.exports;
}
test('nineteen teaching sections map to the real five Whole Numbers skill IDs and contain a reasoning example', () => {
  const { WHOLE_NUMBERS_SECTIONS: sections, WHOLE_NUMBERS_TOPIC, WHOLE_NUMBERS_PATHWAY_REVIEW_STATUS } = content();
  assert.equal(WHOLE_NUMBERS_TOPIC, 'WHOLE-NUMBERS');
  assert.equal(WHOLE_NUMBERS_PATHWAY_REVIEW_STATUS, 'draft');
  assert.equal(sections.length, 19);
  assert.deepEqual(sections.map(s => s.id), Array.from({length: 19}, (_,i) => 'T1-WN-' + String(i+1).padStart(2,'0')));
  const expected = {
    'G9-NUM-REAL-IRRATIONAL': 2,
    'G9-NUM-WHOLE-HCF-LCM': 3,
    'G9-NUM-RATIO-RATE': 2,
    'G9-NUM-DIRECT-INVERSE-PROPORTION': 2,
    'G9-NUM-FINANCIAL-APPLICATIONS': 10,
  };
  const counts = {};
  for (const section of sections) {
    counts[section.skillCode] = (counts[section.skillCode] || 0) + 1;
    for (const field of ['goal','discover','notice','explanation','rule','misconception','visual','visualTask']) assert.ok(section[field].trim(), section.id + ':' + field);
    assert.ok(section.examples.length >= 3);
    for(const example of section.examples) {
      assert.ok(example.prompt.trim() && example.answer.trim());
      assert.equal(example.steps.length, 3);
      assert.ok(example.steps.every(step => step.title.trim() && step.text.trim()));
    }
  }
  assert.deepEqual(counts, expected);
  assert.equal(sections.reduce((sum,s)=>sum+s.examples.length,0), 62);
  assert.equal(new Set(sections.map(s=>s.visual)).size, 19);
});
test('section selection cannot jump to a different assessed skill', () => {
  const { selectWholeNumbersSection } = content();
  assert.equal(selectWholeNumbersSection('G9-NUM-WHOLE-HCF-LCM', 'T1-WN-04').id, 'T1-WN-04');
  assert.equal(selectWholeNumbersSection('G9-NUM-WHOLE-HCF-LCM', 'T1-WN-19').id, 'T1-WN-03');
  assert.equal(selectWholeNumbersSection('G9-NUM-REAL-IRRATIONAL', null).id, 'T1-WN-01');
  assert.equal(selectWholeNumbersSection('NOT_A_SKILL', null), undefined);
});
test('the draft route is opt-in and preserves server content, assessment and legacy routes', () => {
  const route = read('src/features/learning/StudentLearningTopicRoute.tsx');
  const component = read('src/features/learning/WholeNumbersPathway.tsx');
  const gate = read('src/features/learning/wholeNumbersPreview.ts');
  assert.match(gate, /VITE_WHOLE_NUMBERS_PATHWAY === 'true'/);
  assert.match(route, /skill\.content && studioSkillCodes\.has\(skill\.skillCode\)\s*&& map\.skills\.some\(.+entry\.lessonAvailable/);
  assert.match(route, /pathwayEnabled && lesson\.content && pathwaySkills\.includes/);
  assert.match(route, /searchParams\.get\('legacy'\) !== '1'/);
  assert.match(route, /<TopicLearningMap map=\{map\}/);
  assert.match(route, /WholeNumbersPathwayMap[\s\S]*?<\/Suspense>\s*:\s*<TopicLearningMap map=\{map\}/);
  assert.match(route, /practiceRoute=\{practiceRoute\}/);
  assert.match(component, /recorded practice/);
  assert.doesNotMatch(component, /submitLearningAttempt|completeLearnerActivity|localStorage|dangerouslySetInnerHTML/);
  assert.match(read('.env.example'), /VITE_WHOLE_NUMBERS_PATHWAY=false/);
});

test('every section has a guided hint, three independent problems and a distinct application', () => {
  const { WHOLE_NUMBERS_SECTIONS: sections } = content();
  const { wholeNumbersPathwayPractice: practice } = content('wholeNumbersPathwayPractice.ts');
  assert.deepEqual(Object.keys(practice), sections.map(({ id }) => id));
  for (const { id, examples } of sections) {
    const { guided, independent, application } = practice[id];
    assert.ok(guided.hint, id);
    assert.equal(independent.length, 3, id);
    const prompts = [...examples, guided, ...independent, application].map(({ prompt }) => prompt);
    assert.equal(new Set(prompts).size, prompts.length, id);
    for (const question of [guided, ...independent, application]) assert.ok(question.solution, id);
  }
});

test('all authored TeX renders as strict MathML', () => {
  const { WHOLE_NUMBERS_SECTIONS: sections } = content();
  const { wholeNumbersPathwayPractice: practice } = content('wholeNumbersPathwayPractice.ts');
  let expressionCount = 0;
  function assertEquation(expression, displayMode) {
    const output = temml.renderToString(expression, { displayMode, trust: false, strict: true, throwOnError: true, maxExpand: 200, maxSize: [10, 100] });
    assert.match(output, /<math[ >]/);
    assert.doesNotMatch(output, /<merror>/);
    expressionCount++;
  }
  function validateText(text) {
    if (typeof text === 'string') {
      const delimited = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
      for (const match of text.matchAll(delimited)) assertEquation(match[1] ?? match[2], match[2] !== undefined);
      assert.doesNotMatch(text.replace(delimited, ''), /\\[a-zA-Z([\]]/);
    } else if (text && typeof text === 'object') {
      for (const [key, value] of Object.entries(text)) {
        if (key === 'math' && value) assertEquation(value, true);
        else validateText(value);
      }
    }
  }
  validateText(sections);
  validateText(practice);
  assert.ok(expressionCount > 180);
});
