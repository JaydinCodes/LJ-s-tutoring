const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const source = read('src/features/learning/LearnerMath.tsx');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const math = {};
new Function('exports', 'require', compiled)(math, require);

test('learner text keeps prose and currency around inline and display expressions', () => {
  const children = math.MathText({ value: String.raw`Cost R12. Then \(x=2\).\[\frac{3}{4}\]Done.` }).props.children;
  assert.equal(children[0], 'Cost R12. Then ');
  assert.equal(children[1].type, math.MathEquation);
  assert.deepEqual(children[1].props, { value: 'x=2', display: false });
  assert.equal(children[2], '.');
  assert.equal(children[3].type, math.MathEquation);
  assert.deepEqual(children[3].props, { value: String.raw`\frac{3}{4}`, display: true });
  assert.equal(children[4], 'Done.');
});

test('bridge and assignment math reuse the renderer while assignment feedback stays release-gated', () => {
  const bridge = read('src/features/learning/StudentLearningBridgeRoute.tsx');
  assert.match(bridge, /<WorkedExample><MathText value=\{bridge\.content\.workedExample\}/);
  const assignments = read('src/features/students/StudentAssignmentDetailRoute.tsx');
  assert.match(assignments, /const canShowFeedback = Boolean\(submission\?\.feedback_released\)/);
  assert.match(assignments, /canShowFeedback \? <p[^>]+><MathText value=\{submission\?\.feedback/);
  assert.match(assignments, /<MathText value=\{assignment\.description/);
});
