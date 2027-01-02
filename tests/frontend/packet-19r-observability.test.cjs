const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, writeFileSync, rmSync, rmdirSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { collectHealth, probeNames } = require('../../scripts/probe-production-health.cjs');
const { sendHeartbeat } = require('../../scripts/send-uptime-heartbeat.cjs');
const { routeHealthAlert } = require('../../scripts/route-production-health-alert.cjs');
const { withOperationTelemetry } = require('../../supabase/functions/_shared/operation-telemetry.mts');

const anonKey = `eyJ0eXAiOiJKV1QifQ.${Buffer.from('{"role":"anon"}').toString('base64url')}.fixture`;
const env = { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_ANON_KEY: anonKey };
const json = (body, status = 200) => Response.json(body, { status });
const html = (body) => new Response(body, { headers: { 'content-type': 'text/html' } });
const shell = (title) => html(`<title>${title} | Project Odysseus</title><script type="module" src="/react-app-dist/react-app-fixture.js"></script>`);

function healthyResponse(url, options) {
  const { hostname, pathname } = url;
  if (hostname !== 'test.supabase.co') assert.equal(options.headers.authorization, undefined);
  if (pathname === '/health.json') return json({ status: 'ok', version: '1', service: 'project-odysseus-web' });
  if (pathname === '/auth/v1/health') return json({ name: 'GoTrue' });
  if (pathname === '/rest/v1/rpc/monitoring_health_probe') {
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.authorization, 'Bearer ' + anonKey);
    assert.equal(options.redirect, 'manual');
    return json([{ status: 'ok' }]);
  }
  if (pathname.endsWith('/moodle-courses')) {
    assert.equal(options.method, 'OPTIONS');
    return new Response(null, { status: 204, headers: {
      'access-control-allow-origin': 'https://projectodysseus.live',
      'access-control-allow-methods': 'POST, OPTIONS',
    } });
  }
  if (pathname.endsWith('/communication-webhook')) {
    assert.equal(options.method, 'GET');
    return json({ error: 'webhook_verification_failed' }, 403);
  }
  if (pathname.startsWith('/functions/v1/')) {
    assert.equal(options.method, 'GET');
    return json({ error: 'method_not_allowed' }, 405);
  }
  if (pathname === '/login/index.php') return html('<form id="login">');
  if (pathname === '/webservice/rest/server.php') return json({ errorcode: 'invalidtoken' });
  const role = hostname.split('.')[0];
  if (['admin', 'tutor', 'student'].includes(role)) {
    if (pathname === '/') return Response.redirect(`https://${hostname}/dashboard/${role}/`, 302);
    return shell(role[0].toUpperCase() + role.slice(1));
  }
  return shell('CAPS Tutoring');
}

test('public contracts pass independently without a signed-in identity', async () => {
  const results = await collectHealth(env, { fetcher: healthyResponse, retryDelayMs: 0 });
  assert.equal(results.length, 20);
  assert.ok(results.every((result) => result.state === 'healthy' && result.retry_count === 0));
  assert.ok(!JSON.stringify(results).includes(anonKey));
});

test('detects misleading 200, provider timeout, retry recovery and an invalid API key', async () => {
  let authAttempts = 0;
  const results = await collectHealth(env, {
    retryDelayMs: 0,
    fetcher: (url, options) => {
      if (url.pathname === '/health.json') return html('<html>healthy</html>');
      if (url.pathname === '/dashboard/tutor/') return shell('Student');
      if (url.pathname === '/auth/v1/health' && authAttempts++ === 0) return new Response(null, { status: 503 });
      if (url.pathname === '/webservice/rest/server.php') throw new DOMException('private detail', 'TimeoutError');
      return healthyResponse(url, options);
    },
  });
  const byName = Object.fromEntries(results.map((result) => [result.operation, result]));
  assert.equal(byName['supabase-auth'].category, 'passed_after_retry');
  assert.equal(byName['supabase-auth'].retry_count, 1);
  assert.equal(byName['public-health-file'].category, 'unexpected_contract');
  assert.equal(byName['portal-tutor-shell'].state, 'degraded');
  assert.equal(byName['portal-student-shell'].state, 'healthy');
  assert.equal(byName['moodle-rest-boundary'].state, 'unavailable');
  assert.equal(byName['moodle-rest-boundary'].category, 'timeout');
  assert.ok(!JSON.stringify(results).includes('private detail'));

  const invalid = { ...env, SUPABASE_ANON_KEY: 'sb_secret_rejected-fixture' };
  const states = await collectHealth(invalid, { fetcher: healthyResponse, retryDelayMs: 0 });
  assert.equal(states.find((r) => r.operation === 'supabase-auth').state, 'unknown');
  assert.equal(states.find((r) => r.operation === 'edge-process-privacy-deletion').state, 'healthy');
});

test('routes one incident, suppresses unchanged notifications, updates scope and closes on recovery', async () => {
  let issue;
  const calls = [];
  const github = { paginate: async () => issue ? [issue] : [], rest: { issues: {
    listForRepo: () => {},
    create: async ({ title, body, assignees }) => {
      assert.deepEqual(assignees, ['platform-owner']);
      calls.push('create');
      issue = { title, body, number: 23 };
    },
    createComment: async ({ issue_number }) => {
      assert.equal(issue_number, 23);
      calls.push('comment');
    },
    update: async ({ state, body }) => {
      calls.push(state === 'closed' ? 'close' : 'update');
      if (body) issue.body = body;
    },
  } } };
  const context = { repo: { owner: 'test', repo: 'repo' }, serverUrl: 'https://github.com', runId: 7, sha: 'fixture' };
  const route = (results, probeOutcome = 'success') => routeHealthAlert({
    github, context, results, probeOutcome, headerOutcome: 'success', owner: 'platform-owner',
  });

  assert.equal(await route(null, 'failure'), 'opened');
  const failure = [{ operation: 'supabase-auth', state: 'unavailable', category: 'timeout' }];
  assert.equal(await route(failure, 'failure'), 'updated');
  assert.equal(await route(failure, 'failure'), 'duplicate');
  assert.equal(await route([{ operation: 'supabase-auth', state: 'healthy' }]), 'recovered');
  assert.deepEqual(calls, ['create', 'comment', 'update', 'comment', 'close']);
});

test('Edge telemetry records job failure and rethrows exceptions without logging content', async (t) => {
  const log = t.mock.method(console, 'log', () => {});
  const request = new Request('https://fixture.test/?token=sensitive', {
    method: 'POST', body: 'private input', headers: { authorization: 'Bearer secret' },
  });
  const worker = withOperationTelemetry('worker', 'fixture_3', (_request, record) => {
    record({ dispatched: 2, failed: 1 });
    return new Response('private output');
  });
  assert.equal(await (await worker(request)).text(), 'private output');
  const serialized = log.mock.calls[0].arguments[0];
  assert.doesNotMatch(serialized, /secret|sensitive|private/);
  assert.deepEqual(JSON.parse(serialized).category, 'job_failures');
  assert.equal(JSON.parse(serialized).failed, 1);
  assert.equal(JSON.parse(serialized).deployment_id, 'fixture_3');

  const uncertain = withOperationTelemetry('worker', undefined, (_request, record) => {
    record({ dispatched: 0, failed: 0, unknown: 1 });
    return new Response(null);
  });
  await uncertain(request);
  assert.equal(JSON.parse(log.mock.calls[1].arguments[0]).category, 'job_outcomes_unknown');
  assert.equal(JSON.parse(log.mock.calls[1].arguments[0]).unknown, 1);


  const error = new Error('private exception');
  const failing = withOperationTelemetry('worker', undefined, () => { throw error; });
  await assert.rejects(failing(request), (thrown) => thrown === error);
  assert.equal(JSON.parse(log.mock.calls[2].arguments[0]).category, 'unhandled_exception');
  assert.ok(!log.mock.calls[2].arguments[0].includes(error.message));
});

test('optional uptime heartbeat measures scheduled probe coverage and sends no report data', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'odysseus-heartbeat-'));
  const reportPath = join(directory, 'production-health.json');
  t.after(() => {
    rmSync(reportPath, { force: true });
    rmdirSync(directory);
  });
  const url = ['https://hc-ping.com', '01234567-89ab-4def-8012-3456789abcde'].join('/');
  const revision = 'test-monitor-revision';
  const writeReport = (results) => writeFileSync(reportPath, JSON.stringify({ monitor_revision: revision, results }));
  const results = probeNames.map((operation) => ({ operation, state: 'healthy' }));
  const fetcher = t.mock.fn(async () => new Response('OK'));

  assert.equal(await sendHeartbeat({ fetcher }), 'not_configured');
  assert.equal(fetcher.mock.callCount(), 0);
  await assert.rejects(sendHeartbeat({ url, revision, reportPath, fetcher }), /report_missing/);
  await assert.rejects(sendHeartbeat({ url: 'https://other.example/fixture', revision, reportPath, fetcher }), /invalid_config/);

  writeReport(results.slice(1));
  await assert.rejects(sendHeartbeat({ url, revision, reportPath, fetcher }), /report_incomplete/);
  writeReport([{ ...results[0], state: 'unknown' }, ...results.slice(1)]);
  await assert.rejects(sendHeartbeat({ url, revision, reportPath, fetcher }), /report_incomplete/);
  writeReport([{ ...results[0], state: 'unavailable' }, ...results.slice(1)]);
  await assert.rejects(sendHeartbeat({ url, revision: 'previous-revision', reportPath, fetcher }), /report_incomplete/);

  assert.equal(await sendHeartbeat({ url, revision, reportPath, fetcher }), 'sent');
  assert.equal(fetcher.mock.callCount(), 1);
  assert.equal(fetcher.mock.calls[0].arguments[0], url);
  const options = fetcher.mock.calls[0].arguments[1];
  assert.equal(options.method, 'POST');
  assert.equal(options.redirect, 'error');
  assert.equal(options.body, undefined);
  assert.equal(options.headers, undefined);

  await assert.rejects(sendHeartbeat({
    url, revision, reportPath, fetcher: async () => new Response('not found'),
  }), /delivery_failed/);
  await assert.rejects(sendHeartbeat({
    url, revision, reportPath, fetcher: async () => { throw new Error(url); },
  }), { message: 'uptime_heartbeat_delivery_failed' });
});
