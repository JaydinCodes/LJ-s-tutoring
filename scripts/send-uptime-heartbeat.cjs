const { readFileSync } = require('node:fs');
const { probeNames } = require('./probe-production-health.cjs');

async function sendHeartbeat({ url, revision, reportPath, fetcher = fetch }) {
  if (!url) {
    return 'not_configured';
  }
  if (!/^https:\/\/hc-ping\.com\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(url)) {
    throw new Error('uptime_heartbeat_invalid_config');
  }

  let report;
  try {
    report = JSON.parse(readFileSync(reportPath, 'utf8'));
  } catch {
    throw new Error('uptime_heartbeat_report_missing');
  }
  const observedStates = new Set(['healthy', 'degraded', 'unavailable']);
  const results = Array.isArray(report?.results) ? report.results : [];
  const observedOperations = new Set(results.map((result) => result?.operation));
  if (!revision || report?.monitor_revision !== revision || results.length !== probeNames.length
    || !probeNames.every((name) => observedOperations.has(name))
    || results.some((result) => !observedStates.has(result?.state))) {
    throw new Error('uptime_heartbeat_report_incomplete');
  }

  // The heartbeat reports execution. The existing uptime incident handles
  // degraded or unavailable production services. Send no probe data.
  try {
    const response = await fetcher(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
    });
    if (response.status === 200 && (await response.text()).trim() === 'OK') {
      return 'sent';
    }
  } catch {
    // Network errors can contain the private ping URL.
  }
  throw new Error('uptime_heartbeat_delivery_failed');
}

if (require.main === module) {
  sendHeartbeat({
    url: process.env.UPTIME_HEARTBEAT_URL,
    revision: process.env.GITHUB_SHA,
    reportPath: process.argv[2],
  }).then((status) => {
    process.stdout.write('Uptime heartbeat ' + status + '\n');
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { sendHeartbeat };
