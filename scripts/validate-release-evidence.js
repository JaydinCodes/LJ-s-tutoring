#!/usr/bin/env node
/* eslint-disable no-console */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const evidenceDir = process.env.RELEASE_EVIDENCE_DIR || path.join(root, 'releases', 'evidence');
const filePath = path.join(evidenceDir, 'latest-release-gates.json');

if (!fs.existsSync(filePath)) {
  console.error('Missing release evidence file: releases/evidence/latest-release-gates.json');
  process.exit(1);
}

let parsed;
try {
  parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
} catch (error) {
  console.error('Release evidence is not valid JSON');
  process.exit(1);
}

const requiredTopLevel = ['schemaVersion', 'generatedAt', 'releaseId', 'ci', 'gates', 'artifacts'];
if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== '2.0' || !Array.isArray(parsed.gates)) {
  console.error('Release evidence does not match schema version 2.0');
  process.exit(1);
}
for (const key of requiredTopLevel) {
  if (!(key in parsed)) {
    console.error(`Missing required field: ${key}`);
    process.exit(1);
  }
}

const requiredGates = [
  'quality',
  'database_runtime',
  'static_qa',
  'lighthouse',
  'mock_browser',
  'rollback_plan_check',
];

const gateMap = new Map();
for (const gate of parsed.gates) {
  if (!gate || typeof gate.name !== 'string' || gateMap.has(gate.name)) {
    console.error('Release evidence contains an invalid or duplicate gate');
    process.exit(1);
  }
  gateMap.set(gate.name, gate.status);
}
const failures = [];
for (const gate of requiredGates) {
  if (!gateMap.has(gate)) {
    failures.push(`Missing required gate evidence: ${gate}`);
  } else if (gateMap.get(gate) !== 'passed') {
    failures.push(`Gate not marked passed: ${gate} (${gateMap.get(gate)})`);
  }
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log('release_evidence_validation_passed');
