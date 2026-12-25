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
  function assertTex(expr, displayMode, context) {
    let out;
    try {
      out = temml.renderToString(expr, {
        displayMode,
        trust: false,
        strict: true,
        throwOnError: true,
        maxExpand: 200,
        maxSize: [10, 100],
      });
    } catch (error) {
      assert.fail(`Invalid TeX at ${context}: ${expr}\n${error.message}`);
    }
    assert.match(out, /<math[ >]/, `Missing <math> at ${context}`);
    assert.doesNotMatch(out, /<merror>/, `Rendered <merror> at ${context}: ${expr}`);
    equationCount++;
  }

  function walk(val, context) {
    if (typeof val === 'string') {
      const delimited = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
      for (const match of val.matchAll(delimited)) {
        assertTex(match[1] ?? match[2], match[2] !== undefined, context);
      }
      const leftover = val.replace(delimited, '');
      assert.doesNotMatch(leftover, /\\[a-zA-Z([\]]/, `Raw TeX outside delimiters at ${context}: ${leftover}`);
    } else if (Array.isArray(val)) {
      val.forEach((item, index) => walk(item, `${context}[${index}]`));
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) {
        const nextContext = val.id ? `${val.id}.${k}` : `${context}.${k}`;
        if ((k === 'primaryFormula' || k === 'alignedDerivation' || k === 'tex' || k === 'math') && typeof v === 'string') {
          assertTex(v, k !== 'tex', nextContext);
        } else {
          walk(v, nextContext);
        }
      }
    }
  }

  walk(sections, 'root');
  assert.ok(equationCount >= minCount, `Expected >= ${minCount} strict MathML expressions, got ${equationCount}`);
}

function assertConciseStructuredSections(sections, expectedIds) {
  assert.deepEqual(sections.map((s) => s.id), expectedIds);
  for (const s of sections) {
    assert.ok(s.goal.split(/\s+/).length <= 20, `${s.id} goal too wordy (${s.goal.split(/\s+/).length} words)`);
    assert.ok(s.hook.split(/\s+/).length <= 20, `${s.id} hook too wordy (${s.hook.split(/\s+/).length} words)`);
    assert.ok(s.formulaCard.primaryFormula.trim(), `${s.id} missing primaryFormula`);
    assert.ok(s.formulaCard.alignedDerivation.includes('\\begin{aligned}'), `${s.id} missing aligned derivation`);
    assert.equal(s.examples.length, 3, `${s.id} must have 3 graduated examples`);
    assert.equal(s.independent.length, 3, `${s.id} must have 3 independent questions`);
    assert.ok(s.guided.hint.trim() && s.guided.solution.trim(), `${s.id} guided incomplete`);
    assert.ok(s.application.prompt.trim() && s.application.solution.trim(), `${s.id} application incomplete`);
  }
}

test('Term 2 Algebraic Expressions pathway maps all 11 CAPS skills with strict MathML', () => {
  const { ALG_EXPR_SECTIONS: sections, ALG_EXPR_TOPIC } = loadModule('term2AlgebraExpressionsContent.ts');
  assert.equal(ALG_EXPR_TOPIC, 'ALGEBRAIC-EXPRESSIONS');
  assert.equal(sections.length, 11);
  assertConciseStructuredSections(sections, Array.from({ length: 11 }, (_, i) => `T2-AE-${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(sections.map((s) => s.skillCode), [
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
  ]);
  assertAllStrictMathML(sections, 200);
});

test('Term 2 Algebraic Equations pathway maps all 6 CAPS skills with strict MathML', () => {
  const { ALG_EQN_SECTIONS: sections, ALG_EQN_TOPIC } = loadModule('term2AlgebraEquationsContent.ts');
  assert.equal(ALG_EQN_TOPIC, 'ALGEBRAIC-EQUATIONS');
  assert.equal(sections.length, 6);
  assertConciseStructuredSections(sections, Array.from({ length: 6 }, (_, i) => `T2-EQ-${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(sections.map((s) => s.skillCode), [
    'G9.EQN.MULTI_STEP',
    'G9.EQN.BRACKETS',
    'G9.EQN.FRACTIONS',
    'G9.EQN.ZERO_PRODUCT',
    'G9.EQN.FACTORISED',
    'G9.EQN.EXPONENTIAL',
  ]);
  assertAllStrictMathML(sections, 110);
});

test('Term 2 Functions, Graphs, and Straight Lines pathways map 10 sections with strict MathML', () => {
  const {
    FUNCTIONS_SECTIONS,
    FUNCTIONS_TOPIC,
    LINEAR_GRAPHS_SECTIONS,
    LINEAR_GRAPHS_TOPIC,
    STRAIGHT_LINES_SECTIONS,
    STRAIGHT_LINES_TOPIC,
  } = loadModule('term2GraphsGeometryContent.ts');

  assert.equal(FUNCTIONS_TOPIC, 'FUNCTIONS-RELATIONSHIPS');
  assert.equal(LINEAR_GRAPHS_TOPIC, 'LINEAR-GRAPHS');
  assert.equal(STRAIGHT_LINES_TOPIC, 'GEOMETRY-OF-STRAIGHT-LINES');

  assertConciseStructuredSections(FUNCTIONS_SECTIONS, ['T2-FN-01', 'T2-FN-02', 'T2-FN-03']);
  assertConciseStructuredSections(LINEAR_GRAPHS_SECTIONS, ['T2-GR-01', 'T2-GR-02', 'T2-GR-03', 'T2-GR-04']);
  assertConciseStructuredSections(STRAIGHT_LINES_SECTIONS, ['T2-GL-01', 'T2-GL-02', 'T2-GL-03']);

  assertAllStrictMathML(FUNCTIONS_SECTIONS, 55);
  assertAllStrictMathML(LINEAR_GRAPHS_SECTIONS, 80);
  assertAllStrictMathML(STRAIGHT_LINES_SECTIONS, 65);
});

test('Term 2 pathways wire cleanly into StudentLearningTopicRoute without unsafe code', () => {
  const route = read('src/features/learning/StudentLearningTopicRoute.tsx');
  for (const symbol of [
    'AlgebraExpressionsPathwayMap',
    'AlgebraEquationsPathwayMap',
    'FunctionsPathwayMap',
    'LinearGraphsPathwayMap',
    'StraightLinesPathwayMap',
  ]) {
    assert.match(route, new RegExp(symbol));
  }
  for (const file of [
    'Term2AlgebraVisuals.tsx',
    'Term2AlgebraPathway.tsx',
    'Term2GraphsGeometryVisuals.tsx',
    'Term2GraphsGeometryPathway.tsx',
  ]) {
    const src = read(`src/features/learning/${file}`);
    assert.doesNotMatch(src, /dangerouslySetInnerHTML|localStorage|submitLearningAttempt|completeLearnerActivity/);
  }
});
