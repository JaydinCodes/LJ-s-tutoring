const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const migrationsDir = path.join(root, 'supabase', 'migrations');
// Existing migration history is immutable. Enforce this on every forward
// migration created after the audit remediation landed.
const guardrailSince = '20260812';
// Two immutable Moodle migrations use qualified COALESCE. Their effective
// definitions were corrected by 20261225214500_fix_moodle_rpc_coalesce.sql.
const expressionGuardrailSince = '20261229';
const migrations = fs.readdirSync(migrationsDir).filter((name) => name.endsWith('.sql') && name >= guardrailSince);
const violations = [];
const functionStatements = /\bcreate(?:\s+or\s+replace)?\s+function\s+(?<name>[^\s(]+)(?<declaration>[\s\S]*?)\bas\s+(?<delimiter>\$(?:[a-z_][a-z0-9_]*)?\$)(?<body>[\s\S]*?)\k<delimiter>\s*;/gi;

for (const migration of migrations) {
  const source = fs.readFileSync(path.join(migrationsDir, migration), 'utf8');
  for (const { groups: { name, declaration, body } } of source.matchAll(functionStatements)) {
    if (/security\s+definer/i.test(declaration)
      && !/set\s+search_path\s*=\s*(?:''|pg_catalog)(?!\w|\s*,)/i.test(declaration)) {
      violations.push(`${migration}: ${name} must use an empty or pg_catalog-only search_path`);
    }
    if (migration >= expressionGuardrailSince && /\bpg_catalog\s*\.\s*coalesce\s*\(/i.test(body)) {
      violations.push(`${migration}: ${name} must use unqualified COALESCE SQL syntax`);
    }
  }
}

if (violations.length) {
  throw new Error(violations.join('\n'));
}
process.stdout.write('New SQL functions meet the search_path and COALESCE guardrails.\n');
