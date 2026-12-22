const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '..', '..');

function loadGradebookModule() {
  const source = fs.readFileSync(path.join(root, 'src/features/students/moodleGradebook.ts'), 'utf8');
  // Replace import.meta.env for Node execution outside Vite
  const patched = source.replace(/import\.meta\.env/g, '({ DEV: false, VITE_MOODLE_ATP_SANDBOX: "false" })');
  const output = ts.transpileModule(patched, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  const fakeRequire = name => {
    if (name === '@tanstack/react-query') return { useQuery: () => ({}) };
    if (name === '../../lib/supabase/client') return { requireSupabase: () => ({}), supabaseUrl: '' };
    if (name === './studentQueries') return { studentQueryKeys: { all: ['student'] }, useStudentScope: () => 'anonymous' };
    return require(name);
  };
  new Function('exports', 'require', 'module', output)(mod.exports, fakeRequire, mod);
  return mod.exports;
}

const { parseMoodleGradebookResponse, projectReleasedCognitivePaperBand } = loadGradebookModule();
const classId = '00000000-0000-4000-8000-000000000004';

test('parseMoodleGradebookResponse preserves genuine zero and separate mark/feedback release gates', () => {
  const parsed = parseMoodleGradebookResponse({
    status: 'ready',
    gradebook: [
      {
        classId, itemId: 101, title: 'Whole Numbers assignment',
        marksObtained: 18, marksAvailable: 20, percentage: 90, marksReleased: true,
        feedback: 'Clear prime factor trees.', feedbackReleased: true,
      },
      {
        classId, itemId: 102, title: 'Integers sign check',
        marksObtained: 0, marksAvailable: 10, percentage: 0, marksReleased: true,
        feedback: null, feedbackReleased: false,
      },
      {
        classId, itemId: 104, title: 'Patterns feedback only',
        marksObtained: null, marksAvailable: null, percentage: null, marksReleased: false,
        feedback: 'Check step 4.', feedbackReleased: true,
      },
    ],
  });
  assert.equal(parsed.length, 3);
  assert.equal(parsed[1].marksObtained, 0);
  assert.equal(parsed[1].percentage, 0);
  assert.equal(parsed[1].feedback, null);
  assert.equal(parsed[2].marksObtained, null);
  assert.equal(parsed[2].feedback, 'Check step 4.');
});

test('parseMoodleGradebookResponse rejects HTML, tampered scores, duplicates and malformed payloads', () => {
  const invalidPayloads = [
    null,
    { status: 'unavailable' },
    { status: 'ready', gradebook: [{ classId: 'bad-uuid', itemId: 1, title: 'A', marksReleased: false, feedbackReleased: true, feedback: 'Ok' }] },
    { status: 'ready', gradebook: [{ classId, itemId: 1, title: '<b>XSS</b>', marksReleased: false, feedbackReleased: true, feedback: 'Ok' }] },
    { status: 'ready', gradebook: [{ classId, itemId: 1, title: 'A', marksReleased: true, marksObtained: 25, marksAvailable: 20, percentage: 125, feedbackReleased: false, feedback: null }] },
    { status: 'ready', gradebook: [{ classId, itemId: 1, title: 'A', marksReleased: false, feedbackReleased: true, feedback: '<script>x</script>' }] },
    { status: 'ready', gradebook: [
      { classId, itemId: 1, title: 'A', marksReleased: true, marksObtained: 5, marksAvailable: 10, percentage: 50, feedbackReleased: false, feedback: null },
      { classId, itemId: 1, title: 'A', marksReleased: true, marksObtained: 5, marksAvailable: 10, percentage: 50, feedbackReleased: false, feedback: null },
    ] },
  ];
  for (const payload of invalidPayloads) {
    assert.throws(() => parseMoodleGradebookResponse(payload));
  }
});

test('projectReleasedCognitivePaperBand stays honest when empty and computes CAPS weighted bands from released scores', () => {
  assert.equal(projectReleasedCognitivePaperBand([]), null);
  assert.equal(projectReleasedCognitivePaperBand([{ level: 'Knowledge', score: null }]), null);

  const l1l2 = projectReleasedCognitivePaperBand([
    { level: 'Knowledge', score: 80, marksObtained: 8, marksAvailable: 10 },
    { level: 'Routine Procedure', score: 80, marksObtained: 16, marksAvailable: 20 },
  ]);
  assert.equal(l1l2.coveredPaperWeight, 70);
  assert.deepEqual(l1l2.evidencedLevels, ['Knowledge', 'Routine Procedure']);
  assert.equal(l1l2.nextUnlockLevel, 'Complex Procedure');
  assert.equal(l1l2.nextUnlockWeight, 20);
  assert.ok(l1l2.projectedLow >= 50 && l1l2.projectedHigh <= 62);

  const full = projectReleasedCognitivePaperBand([
    { level: 'Knowledge', score: 100 },
    { level: 'Routine Procedure', score: 90 },
    { level: 'Complex Procedure', score: 80 },
    { level: 'Problem Solving', score: 80 },
  ]);
  assert.equal(full.coveredPaperWeight, 100);
  assert.equal(full.nextUnlockLevel, null);
  assert.ok(full.projectedLow >= 80 && full.projectedHigh <= 98);
});

test('Moodle 4 gradebook fixture covers all four independent release states', () => {
  const items = JSON.parse(fs.readFileSync(path.join(root, 'tests/integration/moodle/moodle/gradebook.json'), 'utf8'));
  assert.ok(items.some(i => i.marksReleased && i.feedbackReleased && i.marksObtained > 0));
  assert.ok(items.some(i => i.marksReleased && !i.feedbackReleased && i.marksObtained === 0));
  assert.ok(items.some(i => !i.marksReleased && !i.feedbackReleased));
  assert.ok(items.some(i => !i.marksReleased && i.feedbackReleased));
});
