const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const collectPath = path.join(root, 'scripts', 'collect-release-evidence.js');
const validatePath = path.join(root, 'scripts', 'validate-release-evidence.js');

function runValidator(env) {
  return spawnSync(process.execPath, [validatePath], { cwd: root, env, encoding: 'utf8' });
}

function prepareEvidence(t, overrides = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-release-negative-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const env = {
    ...process.env, RELEASE_EVIDENCE_DIR: directory, QUALITY_RESULT: 'success', DATABASE_RESULT: 'success',
    STATIC_RESULT: 'success', LIGHTHOUSE_RESULT: 'success', MOCK_RESULT: 'success', ROLLBACK_RESULT: 'success',
    ...overrides,
  };
  const collected = spawnSync(process.execPath, [collectPath], { cwd: root, env, encoding: 'utf8' });
  assert.equal(collected.status, 0, collected.stderr);
  return { env, evidencePath: path.join(directory, 'latest-release-gates.json') };
}

test('validator fails when a required gate is missing', (t) => {
  const { env, evidencePath } = prepareEvidence(t);
  const parsed = JSON.parse(fs.readFileSync(evidencePath, 'utf8'));
  parsed.gates = parsed.gates.filter((gate) => gate.name !== 'lighthouse');
  fs.writeFileSync(evidencePath, JSON.stringify(parsed), 'utf8');
  const result = runValidator(env);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Missing required gate evidence: lighthouse/);
});

test('validator fails when required evidence file is missing', (t) => {
  const { env, evidencePath } = prepareEvidence(t);
  fs.unlinkSync(evidencePath);
  const result = runValidator(env);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Missing release evidence file/);
});

test('validator fails when a required gate failed or was never run', (t) => {
  const { env } = prepareEvidence(t, { DATABASE_RESULT: 'failure', MOCK_RESULT: '' });
  const result = runValidator(env);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Gate not marked passed: database_runtime \(failed\)/);
  assert.match(result.stderr, /Gate not marked passed: mock_browser \(not_run\)/);
});

test('validator fails when evidence is invalid JSON', (t) => {
  const { env, evidencePath } = prepareEvidence(t);
  fs.writeFileSync(evidencePath, '{invalid-json', 'utf8');
  const result = runValidator(env);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not valid JSON/i);
});
