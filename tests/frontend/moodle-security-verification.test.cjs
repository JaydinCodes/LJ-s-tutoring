const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), 'utf8');

function collectFiles(directory, predicate) {
  const out = [];
  if (!fs.existsSync(directory)) return out;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full, predicate));
    else if (predicate(full)) out.push(full);
  }
  return out;
}

test('React client source never embeds Moodle credentials, tokens, internal hosts or unsafe HTML rendering', () => {
  const files = collectFiles(path.join(root, 'src'), file => /\.(ts|tsx)$/.test(file));
  assert.ok(files.length > 50);
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file);
    assert.doesNotMatch(content, /wstoken|MOODLE_FIXTURE|http:\/\/moodle|webservice\/rest\/server\.php/i,
      `${rel} must not contain Moodle credentials or internal endpoints`);
    assert.doesNotMatch(content, /SUPABASE_SERVICE_ROLE_KEY/i,
      `${rel} must not reference a service-role key`);
  }
});

test('all client Moodle hooks enforce explicit opt-in flags, strict origins, and bounded scoped caching', () => {
  for (const relativePath of [
    ['src', 'features', 'learning', 'useGrade9StudyNotes.ts'],
    ['src', 'features', 'students', 'moodleGradebook.ts'],
  ]) {
    const source = read(...relativePath);
    assert.match(source, /import\.meta\.env\.VITE_MOODLE_LIVE_ENABLED === 'true'/);
    assert.match(source, /\/\^https:\\\/\\\/\[\^\/\]\+\/i\.test\(supabaseUrl \?\? ''\)/);
    assert.match(source, /import\.meta\.env\.DEV && import\.meta\.env\.VITE_MOODLE_ATP_SANDBOX === 'true'/);
    assert.match(source, /127\\\.0\\\.0\\\.1\|localhost/);
    assert.match(source, /retry:\s*false/);
    assert.match(source, /const MOODLE_GC_TIME_MS = 10 \* 60 \* 1000/);
    assert.match(source, /const MOODLE_STALE_TIME_MS = 5 \* 60 \* 1000/);
    assert.match(source, /gcTime:\s*MOODLE_GC_TIME_MS/);
    assert.match(source, /staleTime:\s*MOODLE_STALE_TIME_MS/);
    assert.match(source, /refetchOnWindowFocus:\s*false/);
    assert.match(source, /\[<>\\p\{Cc\}\]/u, 'must reject HTML angle brackets and control characters');
  }
});

test('production and sandbox Moodle Edge Functions enforce fail-closed JWT, HTTPS, and least-privilege invariants', () => {
  // Production Edge Function is registered with gateway JWT verification and deployed via CI
  const configToml = read('supabase', 'config.toml');
  assert.match(configToml, /\[functions\.moodle-courses\][\s\S]*?verify_jwt\s*=\s*true/);

  assert.equal(require('../../scripts/verify-edge-function-policy.cjs').readLocalPolicy().get('moodle-courses'), true);

  const deployProd = read('.github', 'workflows', 'deploy-production.yml');
  assert.match(deployProd, /\bmoodle-courses\b/);

  const prodHandler = read('supabase', 'functions', 'moodle-courses', 'handler.ts');
  const core = read('supabase', 'functions', '_shared', 'moodle-core.ts');
  assert.match(prodHandler, /'cache-control': 'no-store'/);
  assert.match(core, /redirect: 'error'/);
  assert.match(prodHandler, /timeoutMs: 8000/);
  assert.match(core, /AbortSignal\.timeout\(adapter\.timeoutMs \?\? 8000\)/);
  assert.match(prodHandler, /normalizeHttpsMoodleBaseUrl/);
  assert.match(core, /const before = await [^\r\n]*verifyCaller\(/);
  assert.match(core, /const after = await [^\r\n]*verifyCaller\(/);
  assert.match(core, /site\.downloadfiles === 0[\s\S]{0,60}site\.uploadfiles === 0/);
  assert.match(core, /userRow\.userid === expectedUserId/);
  assert.match(core, /if \(!mapping\.marksReleased && !mapping\.feedbackReleased\) continue/);

  // Local Docker sandbox adapter remains intact and strictly caller-JWT-only
  const sandboxAdapter = read('tests', 'integration', 'moodle', 'supabase', 'functions', 'moodle-courses', 'courses.mts');
  assert.match(sandboxAdapter, /'cache-control': 'no-store'/);
  assert.match(sandboxAdapter, /redirect: 'error'/);
  assert.match(sandboxAdapter, /const before = await caller\(fetchLocal, authorization\)/);
  assert.match(sandboxAdapter, /const after = await caller\(fetchLocal, authorization\)/);
  assert.doesNotMatch(sandboxAdapter, /SERVICE_ROLE|service_role/i, 'sandbox adapter must use caller JWT + RLS only, never service role');
});

test('Moodle sandbox fixture enforces least-privilege prohibitions, disabled completion and clean revocation', () => {
  const php = read('tests', 'integration', 'moodle', 'moodle', 'fixture.php');
  for (const prohibited of [
    'moodle/course:viewparticipants',
    'moodle/course:viewhiddencourses',
    'moodle/course:viewhiddenactivities',
    'moodle/grade:viewall',
  ]) {
    assert.ok(php.includes(prohibited), `fixture must prohibit ${prohibited}`);
  }
  assert.match(php, /'restrictedusers' => 1/);
  assert.match(php, /'downloadfiles' => 0/);
  assert.match(php, /'uploadfiles' => 0/);
  assert.match(php, /COMPLETION_DISABLED/);
  assert.match(php, /if \(\$argv\[1\] === 'revoke'\)/);
  assert.match(php, /set_config\('enablewebservices', 0\)/);
});

test('environment defaults and built production JS exclude Moodle calls and credentials when disabled', () => {
  const envExample = read('.env.example');
  assert.match(envExample, /VITE_WHOLE_NUMBERS_PATHWAY=false/);
  assert.match(envExample, /VITE_MOODLE_LIVE_ENABLED=false/);
  assert.doesNotMatch(envExample, /VITE_MOODLE_ATP_SANDBOX=true/);

  const distDir = path.join(root, 'react-app-dist');
  if (!fs.existsSync(distDir)) return;
  const jsFiles = collectFiles(distDir, file => file.endsWith('.js'));
  assert.ok(jsFiles.length > 10);
  for (const file of jsFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const name = path.basename(file);
    assert.doesNotMatch(content, /moodle-courses|wstoken|MOODLE_FIXTURE|http:\/\/moodle/,
      `Default production bundle ${name} must not contain Moodle endpoints or credentials`);
  }
});
