#!/usr/bin/env node
/* eslint-disable no-console */

const fs = require('fs');
const path = require('path');

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function readEnv(name, fallback = '') {
  const value = process.env[name];
  return value === null || value === undefined || value === '' ? fallback : value;
}

const root = path.join(__dirname, '..');
const outDir = path.resolve(readEnv('RELEASE_EVIDENCE_DIR', path.join(root, 'releases', 'evidence')));
ensureDir(outDir);

const now = new Date();
const timestamp = now.toISOString();
const date = timestamp.slice(0, 10);
const runId = readEnv('GITHUB_RUN_ID', 'local');
const sha = readEnv('GITHUB_SHA', 'local');
const ref = readEnv('GITHUB_REF_NAME', 'local');
const lanes = [
  ['quality', 'QUALITY_RESULT'],
  ['database_runtime', 'DATABASE_RESULT'],
  ['static_qa', 'STATIC_RESULT'],
  ['lighthouse', 'LIGHTHOUSE_RESULT'],
  ['mock_browser', 'MOCK_RESULT'],
  ['rollback_plan_check', 'ROLLBACK_RESULT'],
];
const statuses = new Map([
  ['success', 'passed'],
  ['failure', 'failed'],
  ['skipped', 'skipped'],
  ['cancelled', 'blocked'],
]);

const evidence = {
  schemaVersion: '2.0',
  generatedAt: timestamp,
  releaseId: `release-${date}`,
  ci: {
    runId,
    ref,
    sha,
    workflow: readEnv('GITHUB_WORKFLOW', 'release-gates'),
  },
  gates: lanes.map(([name, envName]) => ({ name, status: statuses.get(readEnv(envName)) ?? 'not_run' })),
  artifacts: {
    rollbackPlan: 'releases/rollback/latest.md',
    lighthouseConfig: 'lighthouserc.js',
  },
};

const outJson = path.join(outDir, `release-gates-${runId}.json`);
const outLatest = path.join(outDir, 'latest-release-gates.json');

fs.writeFileSync(outJson, JSON.stringify(evidence, null, 2), 'utf8');
fs.writeFileSync(outLatest, JSON.stringify(evidence, null, 2), 'utf8');

console.log(`release_evidence_written=${path.relative(root, outJson)}`);
