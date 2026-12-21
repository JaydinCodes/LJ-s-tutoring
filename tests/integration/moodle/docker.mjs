import { spawnSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const directory = fileURLToPath(new URL('.', import.meta.url));
export const secret = () => randomBytes(32).toString('hex');

// Only the local Auth fixture bootstrap uses an admin JWT. The function never receives it.
export function project() {
  const key = secret();
  const jwt = role => {
    const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const message = encode({ alg: 'HS256', typ: 'JWT' }) + '.' +
      encode({ role, iss: 'supabase', exp: Math.floor(Date.now() / 1000) + 3600 });
    return message + '.' + createHmac('sha256', key).update(message).digest('base64url');
  };
  return {
    COMPOSE_PROJECT_NAME: 'odysseus-m2-' + secret().slice(0, 12),
    FIXTURE_DB_PASSWORD: secret(),
    FIXTURE_MOODLE_PASSWORD: secret(),
    FIXTURE_MOODLE_ADMIN: secret() + 'Az1!',
    FIXTURE_JWT_SECRET: key,
    FIXTURE_ADMIN: jwt('service_role'),
    FIXTURE_ANON: jwt('anon'),
    MOODLE_FIXTURE: 'disabled',
  };
}

export function docker(env, args, input) {
  const result = spawnSync('docker', ['compose', '--project-name', env.COMPOSE_PROJECT_NAME,
    '--file', 'compose.yaml', ...args], {
    cwd: directory, env: { ...process.env, ...env }, input, encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024, windowsHide: true, timeout: 1800000,
  });
  if (result.error || result.status !== 0) {
    // The output can include passwords, tokens and SQL parameters. Report only a safe label.
    const sqlState = result.stderr?.match(/ERROR:\s+([0-9A-Z]{5}):/)?.[1];
    const migration = result.stdout?.match(/^\d{14}_[\w-]+\.sql$/gm)?.at(-1);
    const diagnostic = sqlState ? ' SQLSTATE ' + sqlState + ' in ' + (migration ?? 'fixture SQL') : '';
    throw new Error('Local Compose step failed (' + args[0] + '), status ' + result.status + diagnostic);
  }
  return result.stdout.trim();
}
