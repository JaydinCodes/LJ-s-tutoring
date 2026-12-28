const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const configPath = path.join(root, 'supabase', 'config.toml');
const functionsPath = path.join(root, 'supabase', 'functions');
const gatewayExceptions = new Map([
  ['communication-webhook', 'provider signatures authenticate callbacks'],
  ['process-privacy-deletion', 'trusted service key or verified administrator JWT in handler'],
  ['process-tutor-deletion', 'trusted service key or verified administrator JWT in handler'],
]);

function readLocalPolicy(configFile = configPath, functionsDir = functionsPath) {
  const config = fs.readFileSync(configFile, 'utf8');
  const sections = new Map();
  const headings = [...config.matchAll(/^[\t ]*\[([^\]\r\n]+)\][\t ]*(?:#[^\r\n]*)?$/gm)];
  for (const [index, heading] of headings.entries()) {
    const functionName = /^functions\.([a-z0-9-]+)$/.exec(heading[1])?.[1];
    if (!functionName) {
      continue;
    }
    if (sections.has(functionName)) {
      throw new Error(`Duplicate Edge Function section: ${functionName}`);
    }
    sections.set(functionName, config.slice(heading.index, headings[index + 1]?.index));
  }

  const names = new Set(fs.readdirSync(functionsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
    .filter((entry) => fs.existsSync(path.join(functionsDir, entry.name, 'index.ts')))
    .map((entry) => entry.name));
  if (names.size === 0) {
    throw new Error('No Edge Function entrypoints found');
  }
  for (const name of sections.keys()) {
    if (!names.has(name)) {
      throw new Error(`Edge Function ${name} has no index.ts entrypoint`);
    }
  }

  const policy = new Map();
  for (const name of [...names].sort()) {
    const expected = !gatewayExceptions.has(name);
    const section = sections.get(name) ?? '';
    const jwtSettings = [...section.matchAll(/^[\t ]*verify_jwt[\t ]*=[\t ]*(true|false)[\t ]*(?:#[^\r\n]*)?$/gm)];
    if (jwtSettings.length !== 1 || jwtSettings[0][1] !== String(expected)) {
      throw new Error(`${name} must explicitly set verify_jwt = ${expected} in supabase/config.toml`);
    }
    policy.set(name, expected);
  }
  for (const name of gatewayExceptions.keys()) {
    if (!policy.has(name)) {
      throw new Error(`Remove the obsolete Edge Function exception for ${name}`);
    }
  }
  return policy;
}

function verifyDeployedPolicy(policy) {
  const projectRef = process.env.SUPABASE_PRODUCTION_PROJECT_REF;
  if (!projectRef) {
    throw new Error('SUPABASE_PRODUCTION_PROJECT_REF is required for deployed policy verification');
  }
  if (!process.env.SUPABASE_ACCESS_TOKEN) {
    throw new Error('SUPABASE_ACCESS_TOKEN is required for deployed policy verification');
  }

  const cli = require.resolve('supabase/dist/supabase.js');
  const stdout = execFileSync(process.execPath, [cli, 'functions', 'list', '--project-ref', projectRef, '--output', 'json'], {
    cwd: root,
    encoding: 'utf8',
    env: process.env,
  });
  const rows = JSON.parse(stdout);
  if (!Array.isArray(rows)) {
    throw new Error('Supabase functions list did not return an array');
  }
  for (const [name, expected] of policy) {
    const row = rows.find((candidate) => candidate.slug === name || candidate.name === name);
    if (!row) {
      throw new Error(`Deployed Edge Function is missing: ${name}`);
    }
    const verified = row.verify_jwt ?? row.verifyJwt;
    if (verified !== expected) {
      throw new Error(`Deployed ${name} must set verify_jwt = ${expected}`);
    }
  }
  for (const row of rows) {
    const name = row.slug ?? row.name;
    if (!policy.has(name)) {
      throw new Error(`Deployed Edge Function is missing from the repository policy: ${name}`);
    }
  }
}

if (require.main === module) {
  const policy = readLocalPolicy();
  if (process.argv.includes('--production')) {
    verifyDeployedPolicy(policy);
  }
  process.stdout.write(`Verified gateway JWT policy for ${policy.size} Edge Functions (${gatewayExceptions.size} handler-authenticated exceptions).\n`);
}

module.exports = { readLocalPolicy };
