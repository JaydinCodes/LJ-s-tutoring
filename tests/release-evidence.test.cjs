const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
function collectEvidence(t, outcomeOverrides = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-release-evidence-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const env = {
    ...process.env, RELEASE_EVIDENCE_DIR: directory,
    QUALITY_RESULT: 'success', DATABASE_RESULT: 'success', STATIC_RESULT: 'success',
    LIGHTHOUSE_RESULT: 'success', MOCK_RESULT: 'success', ROLLBACK_RESULT: 'success',
    ...outcomeOverrides,
  };
  execFileSync(process.execPath, [path.join(root, 'scripts', 'collect-release-evidence.js')], { cwd: root, env });
  return { parsed: JSON.parse(fs.readFileSync(path.join(directory, 'latest-release-gates.json'), 'utf8')), env };
}

test('release evidence validator accepts passed results for every required lane', (t) => {
  const { parsed, env } = collectEvidence(t);
  execFileSync(process.execPath, [path.join(root, 'scripts', 'validate-release-evidence.js')], { cwd: root, env });
  assert.equal(parsed.schemaVersion, '2.0');
  assert.equal(parsed.gates.length, 6);
  assert.ok(parsed.gates.every((gate) => gate.status === 'passed'));
});

test('the collector records failed, skipped, blocked and absent results without declaring success', (t) => {
  const { parsed } = collectEvidence(t, { QUALITY_RESULT: 'failure', DATABASE_RESULT: 'skipped', STATIC_RESULT: 'cancelled', LIGHTHOUSE_RESULT: '' });
  assert.deepEqual(Object.fromEntries(parsed.gates.map(({ name, status }) => [name, status])), {
    quality: 'failed', database_runtime: 'skipped', static_qa: 'blocked', lighthouse: 'not_run',
    mock_browser: 'passed', rollback_plan_check: 'passed',
  });
});
