const { execFileSync } = require('node:child_process');
const path = require('node:path');

function readCliStatus() {
  return JSON.parse(execFileSync(process.execPath, [require.resolve('supabase/dist/supabase.js'), 'status', '-o', 'json'], {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8',
    timeout: 25_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  }));
}

function localTestStatus(env = process.env, readStatus = readCliStatus) {
  // Never guess credentials. Either use the explicitly configured disposable
  // stack or read its actual runtime-generated credentials from the CLI.
  let local;
  if (env.SUPABASE_URL) {
    local = {
      API_URL: env.SUPABASE_URL,
      ANON_KEY: env.SUPABASE_ANON_KEY,
      SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
    };
  } else {
    try {
      local = readStatus();
    } catch {
      throw new Error('Start local Supabase or provide SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.');
    }
  }

  if (!local?.API_URL || !local.ANON_KEY || !local.SERVICE_ROLE_KEY) {
    throw new Error('Local Supabase URL, anon key and service-role key are required.');
  }
  const url = new URL(local.API_URL);
  if (!['http:', 'https:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
    throw new Error('Refusing to run verification against a non-local Supabase URL.');
  }
  return local;
}

function localTestPassword(env = process.env) {
  if (!env.ODYSSEUS_LOCAL_TEST_PASSWORD) {
    throw new Error('Set ODYSSEUS_LOCAL_TEST_PASSWORD to the generated password used to seed this disposable stack.');
  }
  return env.ODYSSEUS_LOCAL_TEST_PASSWORD;
}

module.exports = { localTestPassword, localTestStatus };
