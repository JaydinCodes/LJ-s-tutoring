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

function assertAllStrictMathML(sections, minCount) {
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
  assert.ok(equationCount >= minCount, `Expected >= ${minCount} strict MathML expressions, got ${equationCount}`);
}

test('Exponents pathway maps 4 concise sections onto the 3 real CAPS skills with strict MathML', () => {
  const { EXPONENTS_SECTIONS: sections, EXPONENTS_TOPIC } = loadModule('exponentsPathwayContent.ts');
  assert.equal(EXPONENTS_TOPIC, 'EXPONENTS');
  assert.equal(sections.length, 4);
  assert.deepEqual(sections.map((s) => s.id), ['T1-EXP-01', 'T1-EXP-02', 'T1-EXP-03', 'T1-EXP-04']);
  assert.deepEqual(sections.map((s) => s.skillCode), [
    'G9-EXP-LAWS-EXTENDED',
    'G9-EXP-LAWS-EXTENDED',
    'G9-EXP-NEGATIVE-SCI',
    'G9-EXP-SCI-NOTATION-EXTENSION',
  ]);
  for (const s of sections) {
    assert.ok(s.goal.split(/\s+/).length <= 20, `${s.id} goal concise`);
    assert.ok(s.hook.split(/\s+/).length <= 20, `${s.id} hook concise`);
    assert.ok(s.formulaCard.alignedDerivation.includes('\\begin{aligned}'));
    assert.equal(s.examples.length, 3);
    assert.equal(s.independent.length, 3);
  }
  assertAllStrictMathML(sections, 65);
});

test('Numeric & Geometric Patterns pathway maps 3 concise sections onto the 3 real CAPS skills with strict MathML', () => {
  const { PATTERNS_SECTIONS: sections, PATTERNS_TOPIC } = loadModule('patternsPathwayContent.ts');
  assert.equal(PATTERNS_TOPIC, 'NUMERIC-GEOMETRIC-PATTERNS');
  assert.equal(sections.length, 3);
  assert.deepEqual(sections.map((s) => s.id), ['T1-PAT-01', 'T1-PAT-02', 'T1-PAT-03']);
  assert.deepEqual(sections.map((s) => s.skillCode), [
    'G9-PAT-NUMERIC-STRUCTURE',
    'G9-PAT-GEOMETRIC-VISUAL',
    'G9-PAT-GENERAL-RULE',
  ]);
  for (const s of sections) {
    assert.ok(s.goal.split(/\s+/).length <= 20, `${s.id} goal concise`);
    assert.ok(s.hook.split(/\s+/).length <= 20, `${s.id} hook concise`);
    assert.ok(s.formulaCard.alignedDerivation.includes('\\begin{aligned}'));
    assert.equal(s.examples.length, 3);
    assert.equal(s.independent.length, 3);
  }
  assertAllStrictMathML(sections, 50);
});

test('Exponents and Patterns pathways wire cleanly into StudentLearningTopicRoute without unsafe code', () => {
  const route = read('src/features/learning/StudentLearningTopicRoute.tsx');
  assert.match(route, /ExponentsPathwayMap/);
  assert.match(route, /ExponentsPathwayLesson/);
  assert.match(route, /PatternsPathwayMap/);
  assert.match(route, /PatternsPathwayLesson/);
  for (const file of ['ExponentsVisuals.tsx', 'PatternsVisuals.tsx', 'ExponentsPathway.tsx', 'PatternsPathway.tsx']) {
    const src = read(`src/features/learning/${file}`);
    assert.doesNotMatch(src, /dangerouslySetInnerHTML|localStorage|submitLearningAttempt/);
  }
});
