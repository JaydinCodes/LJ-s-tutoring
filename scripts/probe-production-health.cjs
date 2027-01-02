const { randomUUID } = require('node:crypto');
const { appendFileSync, writeFileSync } = require('node:fs');
const { setTimeout: delay } = require('node:timers/promises');

const publicSite = 'https://projectodysseus.live';
const portals = [
  ['admin', 'Admin'],
  ['tutor', 'Tutor'],
  ['student', 'Student'],
];
const edgeFunctions = [
  ['evaluate-learning-attempt', true],
  ['grade-submission', true],
  ['moodle-courses', true],
  ['admin-moodle-sync', true],
  ['dispatch-communications', true],
  ['communication-webhook', false],
  ['process-privacy-deletion', false],
];
const html = (response) => response.headers.get('content-type')?.startsWith('text/html');
const isOk = (response) => response.status === 200;
const hasShell = async (response) =>
  html(response) && /<script\b[^>]+type="module"[^>]+src="\/react-app-dist\/react-app-[\w-]+\.js"/i.test(await response.text());
const hasJson = (response) => response.headers.get('content-type')?.includes('application/json');
const canRetry = (status) => status === 408 || status === 429 || status >= 500;

function httpsOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.href === url.origin + '/' ? url.origin : null;
  } catch {
    return null;
  }
}

// Only browser-public anon JWTs or publishable keys belong in this runner.
function publicApiKey(value) {
  if (/^sb_publishable_[\w-]+$/.test(value || '')) {
    return value;
  }
  if (!/^ey[\w-]+\.[\w-]+\.[\w-]+$/.test(value || '')) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(value.split('.')[1], 'base64url')).role === 'anon' ? value : null;
  } catch {
    return null;
  }
}

function probes(env) {
  const site = httpsOrigin(env.HEALTHCHECK_URL || publicSite);
  const origin = httpsOrigin(env.CLOUDFLARE_ORIGIN_URL || 'https://octopus-app-ff7m3.ondigitalocean.app');
  const supabase = httpsOrigin(env.SUPABASE_URL);
  const moodle = httpsOrigin(env.MOODLE_PUBLIC_URL || 'https://moodle.projectodysseus.live');
  const key = publicApiKey(env.SUPABASE_ANON_KEY);
  const headers = key ? { apikey: key } : {};
  const legacyHeaders = key?.startsWith('ey') ? { ...headers, authorization: 'Bearer ' + key } : headers;
  const health = async (response) => {
    if (!isOk(response) || !hasJson(response)) {
      return false;
    }
    const body = await response.json();
    return body?.status === 'ok' && body?.service === 'project-odysseus-web'
      && body?.version === '1' && Object.keys(body).sort().join() === 'service,status,version';
  };

  return [
    { name: 'public-website', base: site, path: '/', check: async (r) => isOk(r) && await hasShell(r) },
    { name: 'public-health-file', base: site, path: '/health.json', check: health },
    { name: 'digitalocean-origin', base: origin, path: '/health.json', check: health },
    ...portals.flatMap(([role, title]) => {
      const base = httpsOrigin(env[`PORTAL_${role.toUpperCase()}_URL`] || `https://${role}.projectodysseus.live`);
      const path = `/dashboard/${role}/`;
      return [
        { name: `portal-${role}-redirect`, base, path: '/', check: (r) => {
          const target = r.headers.get('location');
          return r.status === 302 && (target === path || target === base + path);
        } },
        { name: `portal-${role}-shell`, base, path, check: async (r) => {
          if (!isOk(r) || !html(r) || r.headers.get('x-origin-status') === '404') {
            return false;
          }
          const body = await r.text();
          return body.includes(`<title>${title} | Project Odysseus</title>`)
            && /<script\b[^>]+type="module"[^>]+src="\/react-app-dist\/react-app-[\w-]+\.js"/i.test(body);
        } },
      ];
    }),
    { name: 'supabase-auth', base: key && supabase, path: '/auth/v1/health', headers, check: async (r) =>
      isOk(r) && hasJson(r) && (await r.json())?.name === 'GoTrue' },
    { name: 'supabase-database-api', base: key && supabase, path: '/rest/v1/rpc/monitoring_health_probe', method: 'POST',
      headers: { ...legacyHeaders, 'content-type': 'application/json' }, body: '{}', check: async (r) => {
        if (!isOk(r) || !hasJson(r)) {
          return false;
        }
        const body = await r.json();
        return Array.isArray(body) && body.length === 1 && body[0]?.status === 'ok';
      } },
    ...edgeFunctions.map(([name, requiresJwt]) => ({
      name: `edge-${name}`, base: (!requiresJwt || key?.startsWith('ey')) && supabase,
      path: `/functions/v1/${name}`, headers: requiresJwt ? legacyHeaders : {},
      method: name === 'moodle-courses' ? 'OPTIONS' : 'GET',
      check: async (r) => {
        if (name === 'moodle-courses') {
          return r.status === 204 && r.headers.get('access-control-allow-methods') === 'POST, OPTIONS'
            && r.headers.get('access-control-allow-origin') === publicSite;
        }
        if (!hasJson(r)) {
          return false;
        }
        if (name === 'communication-webhook') {
          return r.status === 403 && (await r.json())?.error === 'webhook_verification_failed';
        }
        return r.status === 405 && (await r.json())?.error === 'method_not_allowed';
      },
    })),
    { name: 'moodle-login', base: moodle, path: '/login/index.php', check: async (r) =>
      isOk(r) && html(r) && /<form\b[^>]*\bid="login"/i.test(await r.text()) },
    { name: 'moodle-rest-boundary', base: moodle, path: '/webservice/rest/server.php?moodlewsrestformat=json',
      check: async (r) => isOk(r) && (await r.json())?.errorcode === 'invalidtoken' },
  ];
}

async function runProbe(probe, { fetcher, retryDelayMs, timeoutMs }) {
  const request_id = randomUUID();
  const started = performance.now();
  const finish = (state, category, retry_count, http_status = null, upstream_request_id = null) => ({
    operation: probe.name, state, category, retry_count, http_status, request_id, upstream_request_id,
    duration_ms: Math.round(performance.now() - started),
  });
  if (!probe.base) {
    return finish('unknown', 'missing_or_invalid_configuration', 0);
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response;
    try {
      response = await fetcher(new URL(probe.path, probe.base), {
        method: probe.method || 'GET', body: probe.body, redirect: 'manual',
        headers: { 'cache-control': 'no-cache', ...probe.headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const upstreamId = response.headers.get('sb-request-id') || response.headers.get('cf-ray');
      const requestReference = /^[a-f0-9-]{16,40}(?:-[A-Z]{3})?$/i.test(upstreamId || '') ? upstreamId : null;
      if (canRetry(response.status)) {
        await response.body?.cancel().catch(() => {});
        if (attempt === 0) {
          await delay(retryDelayMs);
          continue;
        }
        return finish('unavailable', 'retryable_http_failure', attempt, response.status, requestReference);
      }
      let valid;
      try {
        valid = await probe.check(response);
      } catch (error) {
        if (!(error instanceof SyntaxError)) {
          throw error;
        }
        valid = false;
      }
      if (!response.bodyUsed) {await response.body?.cancel().catch(() => {});}
      if (!valid) {
        const category = [401, 403].includes(response.status) ? 'probe_access_denied' : 'unexpected_contract';
        return finish('degraded', category, attempt, response.status, requestReference);
      }
      return finish(attempt === 0 ? 'healthy' : 'degraded', attempt === 0 ? 'contract_passed' : 'passed_after_retry',
        attempt, response.status, requestReference);
    } catch (error) {
      if (attempt === 0) {
        await delay(retryDelayMs);
        continue;
      }
      const category = ['TimeoutError', 'AbortError'].includes(error?.name) ? 'timeout' : 'transport_failure';
      return finish('unavailable', category, attempt, response?.status);
    }
  }
}

async function collectHealth(env, options = {}) {
  const config = { fetcher: fetch, retryDelayMs: 750, timeoutMs: 8_000, ...options };
  return Promise.all(probes(env).map((probe) => runProbe(probe, config)));
}

async function main() {
  const results = await collectHealth(process.env);
  const source = process.env.GITHUB_SHA;
  const monitor_revision = /^[a-f0-9]{40}$/i.test(source || '') ? source : null;
  const generated_at = new Date().toISOString();
  for (const result of results) {
    process.stdout.write(JSON.stringify({ ...result, monitor_revision, generated_at }) + '\n');
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results.map((r) => `| ${r.operation} | ${r.state} | ${r.category} | ${r.http_status ?? '—'} | ${r.duration_ms} | ${r.retry_count} |`);
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
      '### Production health', '', '| Operation | State | Category | HTTP | ms | Retries |',
      '| --- | --- | --- | ---: | ---: | ---: |', ...rows, '',
      'Scope covers public contracts. Signed-in journeys, private Storage, job completion and provider delivery require separate evidence.', '',
    ].join('\n'));
  }
  if (process.argv[2]) {writeFileSync(process.argv[2], JSON.stringify({ generated_at, monitor_revision, results }));}
  if (results.some(({ state }) => state !== 'healthy')) {
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error('production_health_runner_failed');
    process.exitCode = 1;
  });
}

module.exports = { collectHealth, probeNames: probes({}).map(({ name }) => name) };
