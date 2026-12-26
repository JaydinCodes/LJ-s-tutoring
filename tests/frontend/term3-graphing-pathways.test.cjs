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

function assertConciseSections(sections, expectedIds) {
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

test('Term 3 Geometry of 2D Shapes & Area/Perimeter map 11 sections onto real CAPS skills with strict MathML', () => {
  const {
    SHAPES_2D_SECTIONS,
    SHAPES_2D_TOPIC,
    AREA_PERIMETER_SECTIONS,
    AREA_PERIMETER_TOPIC,
  } = loadModule('term3GeometryContent.ts');

  assert.equal(SHAPES_2D_TOPIC, 'GEOMETRY-OF-2D-SHAPES');
  assert.equal(AREA_PERIMETER_TOPIC, 'AREA-AND-PERIMETER');
  assertConciseSections(SHAPES_2D_SECTIONS, Array.from({ length: 7 }, (_, i) => `T3-2D-0${i + 1}`));
  assertConciseSections(AREA_PERIMETER_SECTIONS, Array.from({ length: 4 }, (_, i) => `T3-AP-0${i + 1}`));
  assert.ok(SHAPES_2D_SECTIONS.every((s) => s.skillCode === 'G9-GEOM-TRIANGLE-EXTERIOR'));
  assert.ok(AREA_PERIMETER_SECTIONS.every((s) => s.skillCode === 'G9-MEAS-POLYGON-CIRCLE-SCALE'));
  assertAllStrictMathML(SHAPES_2D_SECTIONS, 140);
  assertAllStrictMathML(AREA_PERIMETER_SECTIONS, 85);
});

test('Term 3 Data Handling & Probability map 7 sections onto real CAPS skills with strict MathML', () => {
  const {
    DATA_HANDLING_SECTIONS,
    DATA_HANDLING_TOPIC,
    PROBABILITY_SECTIONS,
    PROBABILITY_TOPIC,
  } = loadModule('term3DataProbContent.ts');

  assert.equal(DATA_HANDLING_TOPIC, 'DATA-HANDLING');
  assert.equal(PROBABILITY_TOPIC, 'PROBABILITY');
  assertConciseSections(DATA_HANDLING_SECTIONS, ['T3-DH-01', 'T3-DH-02', 'T3-DH-03', 'T3-DH-04']);
  assertConciseSections(PROBABILITY_SECTIONS, ['T3-PR-01', 'T3-PR-02', 'T3-PR-03']);
  assert.ok(DATA_HANDLING_SECTIONS.every((s) => s.skillCode === 'G9-DATA-DISPERSION-OUTLIERS'));
  assert.deepEqual(PROBABILITY_SECTIONS.map((s) => s.skillCode), [
    'G9-PROB-TWO-WAY-TABLE',
    'G9-PROB-TWO-WAY-TABLE',
    'G9-PROB-TREE-RELATIVE-FREQ',
  ]);
  assertAllStrictMathML(DATA_HANDLING_SECTIONS, 70);
  assertAllStrictMathML(PROBABILITY_SECTIONS, 65);
});

test('Term 2 upgraded graphs/geometry and all Term 3 visuals use real Mafs and Chart.js engines (no hand-coded raw SVGs)', () => {
  for (const file of ['Term2GraphsGeometryVisuals.tsx', 'Term3GeometryVisuals.tsx']) {
    const src = read(`src/features/learning/${file}`);
    assert.match(src, /from '\.\/MathGraphCanvas'/);
    assert.doesNotMatch(src, /<svg\b/);
    assert.doesNotMatch(src, /dangerouslySetInnerHTML|localStorage|submitLearningAttempt/);
  }
  const dataProbVisuals = read('src/features/learning/Term3DataProbVisuals.tsx');
  assert.match(dataProbVisuals, /from '\.\/StatChartCanvas'/);
  assert.doesNotMatch(dataProbVisuals, /<svg\b/);
  assert.doesNotMatch(dataProbVisuals, /dangerouslySetInnerHTML|localStorage|submitLearningAttempt/);

  const route = read('src/features/learning/StudentLearningTopicRoute.tsx');
  for (const symbol of [
    'Shapes2DPathwayMap',
    'AreaPerimeterPathwayMap',
    'DataHandlingPathwayMap',
    'ProbabilityPathwayMap',
  ]) {
    assert.match(route, new RegExp(symbol));
  }
});
