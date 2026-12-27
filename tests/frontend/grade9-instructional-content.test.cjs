const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const temml = require('temml');
const ts = require('typescript');

const root = path.resolve(__dirname, '..', '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

function load(name) {
  const source = read('src/features/learning/' + name + '.ts');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  new Function('exports', 'module', outputText)(module.exports, module);
  return module.exports;
}

const sections = [
  'integersPathwayContent', 'exponentsPathwayContent', 'patternsPathwayContent', 'term2AlgebraExpressionsContent',
  'term2AlgebraEquationsContent', 'term2GraphsGeometryContent', 'term3GeometryContent', 'term3DataProbContent',
  'term4SolidsContent', 'term4TransformContent',
].flatMap((name) => Object.entries(load(name)).filter(([key]) => key.endsWith('_SECTIONS')).flatMap(([, value]) => value));

function assertMath(value, label, displayMode = false) {
  assert.doesNotThrow(() => {
    const output = temml.renderToString(value, { displayMode, trust: false, strict: true, throwOnError: true });
    assert.match(output, /<math[ >]/);
    assert.doesNotMatch(output, /<merror>/);
  }, label);
}

test('every Grade 9 formula section has distinct teaching or Packet 06A instruction and valid notation', () => {
  const prompts = new Set();
  assert.equal(new Set(sections.map(({ id }) => id)).size, sections.length);
  for (const { id, instruction, teaching, formulaCard } of sections) {
    assert.ok(Boolean(instruction) !== Boolean(teaching), id + ' needs one authored instruction path');
    assertMath(formulaCard.primaryFormula, id + ' formula', true);
    if (!teaching) continue;

    const { check, ...notes } = teaching;
    for (const [field, value] of Object.entries({ ...notes, prompt: check.prompt, solution: check.solution })) {
      assert.ok(value.trim(), id + ' is missing ' + field);
      const delimiters = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
      for (const [, inline, displayed] of value.matchAll(delimiters)) {
        assertMath(inline ?? displayed, id + ' ' + field, displayed !== undefined);
      }
      assert.doesNotMatch(value.replace(delimiters, ''), /\\[()[\]a-zA-Z]/, id + ' has raw notation');
    }
    assert.ok(!prompts.has(check.prompt), id + ' duplicated an independent concept check');
    prompts.add(check.prompt);
  }
});

test('the coverage matrix records each ATP topic and subtopic exactly once', () => {
  const { grade9YearPlan } = load('grade9LearningSubtopics');
  const matrix = read('docs/content/GRADE9_INSTRUCTIONAL_COVERAGE.md');
  const rows = [...matrix.matchAll(/^\| (t[1-4]-[a-z0-9-]+) \|/gm)].map(([, id]) => id);
  const subtopics = grade9YearPlan.flatMap(({ subtopics }) => subtopics.map(({ id }) => id));
  assert.deepEqual(rows, subtopics);
  const wholeNumbers = load('wholeNumbersPathwayContent').WHOLE_NUMBERS_SECTIONS;
  for (const { id } of [...wholeNumbers, ...sections]) assert.ok(matrix.includes(id), id + ' is missing from the matrix');
});
