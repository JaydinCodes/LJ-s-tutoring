const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const temml = require('temml');

const root = path.resolve(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

function loadModule(file) {
  const output = ts.transpileModule(read(`src/features/learning/${file}`), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'require', 'module', output)(mod.exports, require, mod);
  return mod.exports;
}

test('Integers pathway maps 4 concise sections onto the 2 real CAPS assessed skills', () => {
  const { INTEGERS_SECTIONS: sections, INTEGERS_TOPIC, selectIntegersSection } = loadModule('integersPathwayContent.ts');
  assert.equal(INTEGERS_TOPIC, 'INTEGERS');
  assert.equal(sections.length, 4);
  assert.deepEqual(sections.map((s) => s.id), ['T1-INT-01', 'T1-INT-02', 'T1-INT-03', 'T1-INT-04']);
  assert.deepEqual(sections.map((s) => s.subtopicId), [
    't1-integer-operations',
    't1-integer-products',
    't1-integer-properties',
    't1-integer-powers',
  ]);
  assert.deepEqual(sections.map((s) => s.skillCode), [
    'G9-NUM-INTEGERS-OPERATIONS',
    'G9-NUM-INTEGERS-OPERATIONS',
    'G9-NUM-INTEGERS-OPERATIONS',
    'G9-NUM-INTEGERS-POWERS-ROOTS',
  ]);

  for (const section of sections) {
    assert.ok(section.goal.split(/\s+/).length <= 20, `${section.id} goal should stay concise`);
    assert.ok(section.hook.split(/\s+/).length <= 20, `${section.id} hook should stay concise`);
    assert.ok(section.formulaCard.primaryFormula.trim());
    assert.ok(section.formulaCard.alignedDerivation.includes('\\begin{aligned}'));
    assert.equal(section.examples.length, 3);
    assert.ok(section.guided.hint.trim());
    assert.equal(section.independent.length, 3);
    assert.ok(section.application.solution.trim());
  }

  // Section selection cannot jump across assessed skills.
  assert.equal(selectIntegersSection('G9-NUM-INTEGERS-OPERATIONS', 'T1-INT-02').id, 'T1-INT-02');
  assert.equal(selectIntegersSection('G9-NUM-INTEGERS-OPERATIONS', 'T1-INT-04').id, 'T1-INT-01');
  assert.equal(selectIntegersSection('G9-NUM-INTEGERS-POWERS-ROOTS', null).id, 'T1-INT-04');
  assert.equal(selectIntegersSection('NOT_A_SKILL', null), undefined);
});

test('all Integers TeX expressions render as strict MathML without errors or raw delimiters', () => {
  const { INTEGERS_SECTIONS: sections } = loadModule('integersPathwayContent.ts');
  let equationCount = 0;

  function assertTex(expr, displayMode) {
    const out = temml.renderToString(expr, {
      displayMode,
      trust: false,
      strict: true,
      throwOnError: true,
      maxExpand: 200,
      maxSize: [10, 100],
    });
    assert.match(out, /<math[ >]/);
    assert.doesNotMatch(out, /<merror>/);
    equationCount++;
  }

  function walk(val) {
    if (typeof val === 'string') {
      const delimited = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
      for (const match of val.matchAll(delimited)) {
        assertTex(match[1] ?? match[2], match[2] !== undefined);
      }
      assert.doesNotMatch(val.replace(delimited, ''), /\\[a-zA-Z([\]]/);
    } else if (Array.isArray(val)) {
      for (const item of val) walk(item);
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) {
        if ((k === 'primaryFormula' || k === 'alignedDerivation' || k === 'tex' || k === 'math') && typeof v === 'string') {
          assertTex(v, k !== 'tex');
        } else {
          walk(v);
        }
      }
    }
  }

  walk(sections);
  assert.ok(equationCount >= 60, `Expected >= 60 strict MathML equations, got ${equationCount}`);
});

test('Integers pathway preserves safety, recorded practice routing, and replaces legacy map cleanly', () => {
  const route = read('src/features/learning/StudentLearningTopicRoute.tsx');
  const shared = read('src/features/learning/FormulaPathway.tsx');
  const pathway = read('src/features/learning/IntegersPathway.tsx');
  const visuals = read('src/features/learning/IntegersVisuals.tsx');

  assert.match(route, /IntegersPathwayMap[\s\S]*?<\/Suspense>\s*:\s*/);
  assert.match(route, /IntegersPathwayLesson/);
  assert.match(shared, /PATHWAY_VISUAL_SLOTS/);
  assert.match(shared, /recorded practice/);
  assert.doesNotMatch(shared, /submitLearningAttempt|completeLearnerActivity|localStorage|dangerouslySetInnerHTML/);
  assert.doesNotMatch(pathway, /submitLearningAttempt|completeLearnerActivity|localStorage|dangerouslySetInnerHTML/);
  assert.doesNotMatch(visuals, /dangerouslySetInnerHTML|localStorage/);
});
