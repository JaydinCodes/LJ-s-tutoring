const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const temml = require('temml');

const root = path.resolve(__dirname, '..', '..');

function loadTs(relativePath) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'require', 'module', output)(mod.exports, require, mod);
  return mod.exports;
}

const cognitive = loadTs('src/features/learning/grade9CognitiveLevels.ts');
const subtopics = loadTs('src/features/learning/grade9LearningSubtopics.ts');

test('CAPS cognitive levels sum to 100% with four behaviour-based thinking processes', () => {
  const { CAPS_COGNITIVE_LEVELS: levels, CAPS_TOTAL_PAPER_WEIGHT } = cognitive;
  assert.equal(CAPS_TOTAL_PAPER_WEIGHT, 100);
  assert.deepEqual(levels.map(l => [l.level, l.paperWeight]), [
    [1, 25],
    [2, 45],
    [3, 20],
    [4, 10],
  ]);
  for (const level of levels) {
    assert.ok(level.name.trim() && level.capsSummary.trim() && level.behaviourGoal.trim());
    assert.ok(level.thinkingProcess.length >= 3, `Level ${level.level} needs at least 3 thinking steps`);
    assert.ok(level.thinkingProcess.every(step => step.trim().length > 10));
  }
});

test('every 2026 Grade 9 ATP topic has a complete Level 1-4 walkthrough and diagram-heavy topics map to exact SVG diagrams', () => {
  const { getTopicCognitiveGuide } = cognitive;
  const uniqueTopics = [...new Set(subtopics.grade9YearPlan.map(topic => topic.topicCode))];
  for (const topicCode of uniqueTopics) {
    const guide = getTopicCognitiveGuide(topicCode);
    assert.ok(guide, `Missing cognitive guide for ${topicCode}`);
    for (const lvl of [1, 2, 3, 4]) {
      const entry = guide.levels[lvl];
      assert.equal(entry.level, lvl);
      assert.ok(entry.prompt.trim(), `${topicCode} L${lvl} prompt`);
      assert.ok(entry.thinkingSteps.length >= 1, `${topicCode} L${lvl} steps`);
      assert.ok(entry.answer.trim(), `${topicCode} L${lvl} answer`);
      assert.ok(entry.whyThisLevel.trim(), `${topicCode} L${lvl} reason`);
    }
  }

  const expectedDiagrams = {
    'NUMERIC-GEOMETRIC-PATTERNS': 'patterns-tiles',
    'FUNCTIONS-RELATIONSHIPS': 'functions-machine',
    'LINEAR-GRAPHS': 'linear-graph',
    'GEOMETRY-OF-STRAIGHT-LINES': 'parallel-transversal',
    'GEOMETRY-OF-2D-SHAPES': 'triangle-angles',
    'AREA-AND-PERIMETER': 'composite-area',
    'GEOMETRY-OF-3D-OBJECTS': 'prism-net',
    'SURFACE-AREA-AND-VOLUME': 'prism-net',
    'TRANSFORMATION-GEOMETRY': 'transform-grid',
  };
  for (const [topicCode, diagramId] of Object.entries(expectedDiagrams)) {
    assert.equal(getTopicCognitiveGuide(topicCode).diagramId, diagramId, topicCode);
  }
});

test('all authored TeX in grade9CognitiveLevels renders as strict Temml MathML with zero raw commands', () => {
  let equations = 0;
  function checkMath(expr, displayMode) {
    const html = temml.renderToString(expr, {
      displayMode, trust: false, strict: true, throwOnError: true, maxExpand: 200, maxSize: [10, 100],
    });
    assert.match(html, /<math[ >]/);
    assert.doesNotMatch(html, /<merror>/);
    equations++;
  }
  function walk(value) {
    if (typeof value === 'string') {
      const delimited = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
      for (const match of value.matchAll(delimited)) {
        checkMath(match[1] ?? match[2], match[2] !== undefined);
      }
      assert.doesNotMatch(value.replace(delimited, ''), /\\[a-zA-Z([\]]/, `Raw TeX outside delimiters: ${value}`);
    } else if (Array.isArray(value)) {
      value.forEach(walk);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(walk);
    }
  }
  walk(cognitive.GRADE9_TOPIC_COGNITIVE_GUIDES);
  assert.ok(equations >= 100, `Expected 100+ verified equations, saw ${equations}`);
});

test('projectCapsPaperMark stays honest with no evidence and computes accurate CAPS projected bands', () => {
  const { projectCapsPaperMark } = cognitive;

  const empty = projectCapsPaperMark({});
  assert.equal(empty.state, 'no_evidence');
  assert.equal(empty.projectedLow, null);
  assert.equal(empty.projectedHigh, null);
  assert.equal(empty.coveredPaperWeight, 0);
  assert.equal(empty.nextUnlockLevel, 1);

  const l1l2 = projectCapsPaperMark({
    1: { kind: 'self_check', readiness: 'ready' },
    2: { kind: 'self_check', readiness: 'ready' },
  });
  assert.equal(l1l2.state, 'projected');
  assert.equal(l1l2.sourceKind, 'self_check');
  assert.equal(l1l2.coveredPaperWeight, 70);
  assert.equal(l1l2.projectedLow, 56);
  assert.equal(l1l2.projectedHigh, 70);
  assert.equal(l1l2.nextUnlockLevel, 3);
  assert.equal(l1l2.nextUnlockWeight, 20);
  assert.match(l1l2.disclaimer, /do not replace formal recorded marks/i);

  const allFour = projectCapsPaperMark({
    1: { kind: 'self_check', readiness: 'ready' },
    2: { kind: 'self_check', readiness: 'ready' },
    3: { kind: 'self_check', readiness: 'ready' },
    4: { kind: 'self_check', readiness: 'ready' },
  });
  assert.equal(allFour.coveredPaperWeight, 100);
  assert.equal(allFour.projectedLow, 80);
  assert.equal(allFour.projectedHigh, 100);
  assert.equal(allFour.nextUnlockLevel, null);

  const recorded = projectCapsPaperMark({
    1: { kind: 'recorded', earnedMarks: 10, availableMarks: 10 },
    2: { kind: 'recorded', earnedMarks: 16, availableMarks: 20 },
    3: { kind: 'recorded', earnedMarks: 0, availableMarks: 0 }, // invalid denominator ignored safely
  });
  assert.equal(recorded.state, 'projected');
  assert.equal(recorded.sourceKind, 'recorded');
  assert.deepEqual(recorded.evidencedLevels, [1, 2]);
  assert.equal(recorded.coveredPaperWeight, 70);
  assert.ok(recorded.projectedLow >= 50 && recorded.projectedHigh <= 70);
});

test('Moodle level-guides fixture maps cleanly to Grade 9 ATP topics, subtopics and levels 1-4', () => {
  const guides = JSON.parse(fs.readFileSync(path.join(root, 'tests/integration/moodle/moodle/level-guides.json'), 'utf8'));
  const validTopics = new Set(subtopics.grade9YearPlan.map(t => t.topicCode));
  const validSubtopics = new Set(subtopics.grade9YearPlan.flatMap(t => t.subtopics.map(s => s.id)));
  assert.ok(guides.length >= 8);
  for (const entry of guides) {
    assert.ok(validTopics.has(entry.topicCode), entry.topicCode);
    assert.ok(validSubtopics.has(entry.subtopic), entry.subtopic);
    assert.ok([1, 2, 3, 4].includes(entry.level));
    assert.ok(entry.prompt.trim().length > 10 && entry.prompt.length <= 500);
    assert.doesNotMatch(entry.prompt, /[<>]/);
  }
});
