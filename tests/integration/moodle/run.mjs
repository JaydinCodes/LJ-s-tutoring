import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { docker, project, secret } from './docker.mjs';
import { migrate, sql } from './migrate.mjs';
import { client, link, moodle, verify } from './verify.mjs';

const digest = '69ba3599264548129277efa3cc1a728c866d05e6ed67d810b4c04f2986b6d9ce';
if (!process.argv[2]) {throw new Error('Supply the path to the official moodle-5.3.2.tgz');}
const archive = resolve(process.argv[2]);
const hash = createHash('sha256');
for await (const chunk of createReadStream(archive)) {hash.update(chunk);}
if (hash.digest('hex') !== digest) {throw new Error('Unrecognised Moodle distribution');}

const context = spawnSync('docker', ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'],
  { encoding: 'utf8', windowsHide: true });
const local = /^(?:npipe|unix):\/\//;
if (context.status || !local.test(context.stdout.trim()) ||
    (process.env.DOCKER_HOST && !local.test(process.env.DOCKER_HOST))) {
  throw new Error('This proof requires a local Docker socket');
}
const env = project();
const dc = (args, data) => docker(env, args, data);

function installMoodle() {
  dc(['cp', archive, 'moodle:/tmp/moodle.tgz']);
  dc(['exec', '-T', 'moodle', 'sh', '-ec',
    'test ! -e /var/www/html/config.php; tar xzf /tmp/moodle.tgz -C /var/www/html --strip-components=1; test -f /var/www/html/public/version.php']);
  // Only this installer needs package downloads. It sees the fresh code volume before config.php exists.
  const result = spawnSync('docker', ['run', '--rm', '--mount',
    'type=volume,source=' + env.COMPOSE_PROJECT_NAME + '_moodle-code,target=/var/www/html',
    '--workdir', '/var/www/html', '--entrypoint', 'composer', 'moodlehq/moodle-php-apache:8.3',
    'install', '--no-dev', '--no-plugins', '--no-scripts', '--no-interaction', '--prefer-dist', '--no-progress'],
  { windowsHide: true, timeout: 600000 });
  if (result.status !== 0) {throw new Error('Moodle Composer installation failed');}
  dc(['exec', '-T', 'moodle', 'sh', '-ec',
    'cd /var/www/html; test -f vendor/autoload.php; cp /fixture/config.php config.php; chown www-data:www-data /var/www/moodledata']);
  dc(['exec', '-T', '-u', 'www-data', 'moodle', 'php', '-d', 'opcache.enable_cli=1', '/fixture/install.php']);
}

async function installPortal() {
  dc(['exec', '-T', 'db', 'sh', '-c', 'PGPASSWORD="$POSTGRES_PASSWORD" psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1'],
    ['supabase_auth_admin', 'supabase_storage_admin', 'authenticator']
      .map(name => 'alter role ' + name + " password '" + env.FIXTURE_DB_PASSWORD + "';").join('\n'));
  dc(['up', '-d', 'auth', 'rest', 'storage', 'probe']);
  for (let attempt = 0; attempt < 60; attempt++) {
    const ready = sql(env, "select to_regclass('auth.schema_migrations') is not null and " +
      "exists (select 1 from information_schema.columns where table_schema='storage' and table_name='buckets' and column_name='public');");
    // The schemas exist before the pinned services finish their own migrations.
    const health = dc(['exec', '-T', 'probe', 'node', '-e',
      "Promise.all(['http://auth:9999/health','http://storage:5000/status'].map(url => " +
      'fetch(url, { signal: AbortSignal.timeout(2000) }))).then(rs => console.log(rs.every(r => r.ok))).catch(() => console.log(false))']);
    if (ready === 't' && health === 'true') {
      process.stdout.write(migrate(env) + ' migrations applied to the empty fixture' + '\n');
      return;
    }
    await wait(1000);
  }
  throw new Error('Local Auth and Storage migrations did not finish');
}

process.stdout.write('Creating isolated project ' + env.COMPOSE_PROJECT_NAME + '\n');
let installed = false;
try {
  dc(['up', '-d', '--wait', 'db', 'moodledb', 'moodle']);
  await installPortal();
  const password = secret() + 'Aa9!';
  const portal = client(env, { seed: true, password });
  process.stdout.write('Installing Moodle 5.3.2 with locked PHP packages' + '\n');
  installMoodle();
  installed = true;
  const site = JSON.parse(moodle(env, 'seed'));
  await verify(env, portal, link(portal, site), password);
} finally {
  try {
    if (installed) { assert.equal(moodle(env, 'revoke'), 'revoked'); }
  } finally {
    // Only this randomly named project. Named data volumes are retained for inspection.
    dc(['down', '--timeout', '10']);
  }
}
