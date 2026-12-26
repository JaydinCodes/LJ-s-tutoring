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

test('Term 4 Geometry of 3D Objects & Surface Area/Volume map 7 sections onto Term 4 skills with strict MathML', () => {
  const {
    SOLIDS_3D_SECTIONS,
    SOLIDS_3D_TOPIC,
    SURFACE_VOLUME_SECTIONS,
    SURFACE_VOLUME_TOPIC,
  } = loadModule('term4SolidsContent.ts');

  assert.equal(SOLIDS_3D_TOPIC, 'GEOMETRY-OF-3D-OBJECTS');
  assert.equal(SURFACE_VOLUME_TOPIC, 'SURFACE-AREA-AND-VOLUME');
  assertConciseSections(SOLIDS_3D_SECTIONS, ['T4-3D-01', 'T4-3D-02', 'T4-3D-03']);
  assertConciseSections(SURFACE_VOLUME_SECTIONS, ['T4-SV-01', 'T4-SV-02', 'T4-SV-03', 'T4-SV-04']);
  assert.ok(SOLIDS_3D_SECTIONS.every((s) => s.skillCode === 'G9.3D.PLATONIC_NETS'));
  assert.deepEqual(SURFACE_VOLUME_SECTIONS.map((s) => s.skillCode), [
    'G9.VOL.UNITS_SURFACE_AREA',
    'G9.VOL.UNITS_SURFACE_AREA',
    'G9.VOL.VOLUME_SCALING',
    'G9.VOL.VOLUME_SCALING',
  ]);
  assertAllStrictMathML(SOLIDS_3D_SECTIONS, 65);
  assertAllStrictMathML(SURFACE_VOLUME_SECTIONS, 95);
});

test('Term 4 Transformation Geometry maps 6 sections onto Term 4 skills with strict MathML', () => {
  const { TRANSFORM_SECTIONS, TRANSFORM_TOPIC } = loadModule('term4TransformContent.ts');

  assert.equal(TRANSFORM_TOPIC, 'TRANSFORMATION-GEOMETRY');
  assertConciseSections(TRANSFORM_SECTIONS, [
    'T4-TR-01',
    'T4-TR-02',
    'T4-TR-03',
    'T4-TR-04',
    'T4-TR-05',
    'T4-TR-06',
  ]);
  assert.deepEqual(TRANSFORM_SECTIONS.map((s) => s.skillCode), [
    'G9.TRANS.RIGID_MOTIONS',
    'G9.TRANS.RIGID_MOTIONS',
    'G9.TRANS.RIGID_MOTIONS',
    'G9.TRANS.IDENTIFY_RULE',
    'G9.TRANS.ENLARGEMENT_SCALE',
    'G9.TRANS.ENLARGEMENT_SCALE',
  ]);
  assertAllStrictMathML(TRANSFORM_SECTIONS, 140);
});

test('Term 4 visuals use interactive HTML5 3D Canvas, Chart.js, and Mafs with zero raw hand-coded SVGs', () => {
  for (const file of ['Canvas3DViewer.tsx', 'Term4SolidsVisuals.tsx', 'Term4TransformVisuals.tsx']) {
    const src = read(`src/features/learning/${file}`);
    assert.doesNotMatch(src, /<svg\b/, `${file} must not contain raw hand-coded <svg> diagrams`);
    assert.doesNotMatch(src, /dangerouslySetInnerHTML|localStorage|submitLearningAttempt/);
  }
  assert.match(read('src/features/learning/Term4SolidsVisuals.tsx'), /from '\.\/Canvas3DViewer'/);
  assert.match(read('src/features/learning/Term4SolidsVisuals.tsx'), /from '\.\/StatChartCanvas'/);
  assert.match(read('src/features/learning/Term4TransformVisuals.tsx'), /from '\.\/MathGraphCanvas'/);

  const route = read('src/features/learning/StudentLearningTopicRoute.tsx');
  for (const symbol of [
    'Solids3DPathwayMap',
    'SurfaceVolumePathwayMap',
    'TransformationsPathwayMap',
  ]) {
    assert.match(route, new RegExp(symbol));
  }
});
