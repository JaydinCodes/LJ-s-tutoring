const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');
const { chromium } = require('@playwright/test');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const SUPABASE_ORIGIN = 'http://127.0.0.1:54321';
const SUPABASE_STORAGE_KEY = 'sb-127-auth-token';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt']);

function resolveDistFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split('?')[0]);
  const relative = cleanPath.replace(/^\/+/, '');
  const candidates = [
    path.join(distDir, relative),
    path.join(distDir, relative, 'index.html'),
    path.join(distDir, 'index.html'),
  ];
  for (const candidate of candidates) {
    if (candidate.startsWith(distDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return path.join(distDir, 'index.html');
}

function startStaticGzipServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const filePath = resolveDistFile(req.url || '/');
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      let raw = fs.readFileSync(filePath);
      if (ext === '.html') {
        const html = raw
          .toString('utf8')
          .replace("connect-src 'self'", `connect-src 'self' ${SUPABASE_ORIGIN}`);
        raw = Buffer.from(html, 'utf8');
      }
      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      const shouldGzip = COMPRESSIBLE_EXTS.has(ext) && acceptEncoding.includes('gzip');

      if (shouldGzip) {
        const gzipped = zlib.gzipSync(raw, { level: 6 });
        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Encoding': 'gzip',
          'Content-Length': gzipped.length,
          'Cache-Control': 'no-store',
          'X-Raw-Bytes': String(raw.length),
        });
        res.end(gzipped);
      } else {
        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Length': raw.length,
          'Cache-Control': 'no-store',
          'X-Raw-Bytes': String(raw.length),
        });
        res.end(raw);
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function makeSessionPayload(role) {
  const isAdmin = role === 'admin';
  const userId = isAdmin
    ? 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    : 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const email = isAdmin
    ? 'admin.perf@projectodysseus.test'
    : 'student.perf@projectodysseus.test';
  const fullName = isAdmin ? 'Admin Perf' : 'Learner Perf';
  const nowSec = Math.floor(Date.now() / 1000);

  return {
    access_token: 'perf-mock-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: nowSec + 3600,
    refresh_token: 'perf-mock-refresh-token',
    user: {
      id: userId,
      aud: 'authenticated',
      role: 'authenticated',
      email,
      email_confirmed_at: '2026-01-01T00:00:00Z',
      app_metadata: { provider: 'email', providers: ['email'], role },
      user_metadata: { full_name: fullName, role },
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  };
}

function makeProfileRow(role) {
  const session = makeSessionPayload(role);
  return {
    id: session.user.id,
    auth_user_id: session.user.id,
    organization_id: '00000000-0000-4000-8000-000000000001',
    email: session.user.email,
    full_name: session.user.user_metadata.full_name,
    role,
    account_status: 'active',
    must_change_password: false,
    onboarding_completed: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

async function attachSupabaseMocks(page, role) {
  if (!role) return;
  const session = makeSessionPayload(role);
  const profile = makeProfileRow(role);

  await page.addInitScript(
    ({ storageKey, sessionJson }) => {
      window.localStorage.setItem(storageKey, sessionJson);
    },
    { storageKey: SUPABASE_STORAGE_KEY, sessionJson: JSON.stringify(session) },
  );

  await page.route(`${SUPABASE_ORIGIN}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;

    if (pathname.startsWith('/auth/v1/user')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(session.user) });
    }
    if (pathname.startsWith('/auth/v1/token')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(session) });
    }
    if (pathname === '/rest/v1/profiles') {
      const accept = req.headers()['accept'] || '';
      const isSingle = accept.includes('vnd.pgrst.object+json');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(isSingle ? profile : [profile]),
      });
    }
    if (pathname === '/rest/v1/rpc/current_active_student_id') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify('11111111-1111-4111-8111-111111111111'),
      });
    }
    if (pathname === '/rest/v1/rpc/get_admin_grade9_educational_quality') {
      const empty = { status: 'empty', learners: 0, observations: 0, value: null };
      const supported = { status: 'available', learners: 12, observations: 14, value: 64.3 };
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          term: 1,
          days: 90,
          grade: 'Grade 9',
          subject: 'Mathematics',
          minimumLearners: 10,
          topics: [{ code: 'WHOLE-NUMBERS', name: 'Whole Numbers', baselineForms: 1, endlineForms: 1, unpublishedForms: 0 }],
          skills: [{
            code: 'G9-NUM-WHOLE-HCF-LCM',
            title: 'Factors and multiples',
            topicCode: 'WHOLE-NUMBERS',
            theory: 'published',
            objective: true,
            workedExample: true,
            misconceptionNote: true,
            guided: 2,
            diagram: true,
            practice: 6,
            application: 2,
            formats: 3,
            duplicatePrompts: 0,
            cognitive: [2, 2, 2, 2],
            pendingQuestions: 0,
            missingPrerequisites: 0,
            baselineForms: 1,
            endlineForms: 1,
            measures: {
              independent: supported,
              first: supported,
              hints: empty,
              unanswered: empty,
              unfinishedActivity: empty,
              afterInstruction: supported,
              transfer: supported,
              baseline: supported,
              endline: supported,
              retention: empty,
              remediation: empty,
            },
            misconceptions: [],
          }],
          questions: [],
        }),
      });
    }
    if (pathname === '/rest/v1/rpc/get_admin_progress_reports') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ students: [], ngoReports: [], summary: {} }),
      });
    }
    if (pathname.startsWith('/rest/v1/rpc/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) });
    }
    if (pathname.startsWith('/rest/v1/')) {
      const accept = req.headers()['accept'] || '';
      const isSingle = accept.includes('vnd.pgrst.object+json');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(isSingle ? null : []),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
}

function classifyAsset(url, mimeType, resourceType) {
  const lowerUrl = url.toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  if (resourceType === 'Script' || lowerMime.includes('javascript') || lowerUrl.endsWith('.js')) return 'js';
  if (resourceType === 'Stylesheet' || lowerMime.includes('css') || lowerUrl.endsWith('.css')) return 'css';
  if (resourceType === 'Image' || lowerMime.startsWith('image/') || /\.(webp|png|jpg|jpeg|svg|gif|avif)(\?|$)/.test(lowerUrl)) return 'image';
  if (resourceType === 'Font' || lowerMime.includes('font') || /\.(woff2|woff|ttf|otf)(\?|$)/.test(lowerUrl)) return 'font';
  if (resourceType === 'Document' || lowerMime.includes('html')) return 'html';
  return 'other';
}

const TARGET_PAGES = [
  { name: 'Public landing', path: '/', role: null },
  { name: 'Learner dashboard', path: '/dashboard/student', role: 'student' },
  { name: 'Learner Whole Numbers', path: '/dashboard/student/learning/topic/WHOLE-NUMBERS', role: 'student' },
  { name: 'Admin dashboard', path: '/dashboard/admin', role: 'admin' },
  { name: 'Admin Educational Quality', path: '/dashboard/admin/reports?view=educational-quality', role: 'admin' },
];

const PROFILES = [
  {
    name: 'mobile-slow-4g',
    label: 'Mobile Slow 4G (390x844, 1.6Mbps/750Kbps, 150ms RTT)',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    network: {
      offline: false,
      latency: 150,
      downloadThroughput: Math.round((1.6 * 1024 * 1024) / 8),
      uploadThroughput: Math.round((750 * 1024) / 8),
    },
  },
  {
    name: 'desktop-unthrottled',
    label: 'Desktop Unthrottled (1440x900)',
    viewport: { width: 1440, height: 900 },
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1,
    network: null,
  },
];

async function measurePage(browser, baseUrl, profile, target) {
  const context = await browser.newContext({
    viewport: profile.viewport,
    isMobile: profile.isMobile,
    hasTouch: profile.hasTouch,
    deviceScaleFactor: profile.deviceScaleFactor,
    ignoreHTTPSErrors: true,
  });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (profile.network) {
    await cdp.send('Network.emulateNetworkConditions', profile.network);
  }

  // Install LCP observer before navigation
  await page.addInitScript(() => {
    window.__perfLcpMs = null;
    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) {
          window.__perfLcpMs = Math.round(last.startTime);
        }
      });
      observer.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // ignore
    }
  });

  await attachSupabaseMocks(page, target.role);

  const requests = new Map();
  cdp.on('Network.requestWillBeSent', (params) => {
    if (!params.request.url.startsWith(baseUrl)) return;
    requests.set(params.requestId, {
      url: params.request.url,
      type: params.type || 'Other',
      mimeType: '',
      transferBytes: 0,
      rawBytes: 0,
    });
  });
  cdp.on('Network.responseReceived', (params) => {
    const rec = requests.get(params.requestId);
    if (!rec) return;
    rec.mimeType = params.response.mimeType || '';
    const rawHeader = params.response.headers['x-raw-bytes'] || params.response.headers['X-Raw-Bytes'];
    if (rawHeader) {
      rec.rawBytes = Number(rawHeader) || 0;
    }
  });
  cdp.on('Network.loadingFinished', (params) => {
    const rec = requests.get(params.requestId);
    if (!rec) return;
    rec.transferBytes = Math.round(params.encodedDataLength || 0);
  });

  const targetUrl = `${baseUrl}${target.path}`;
  await page.goto(targetUrl, { waitUntil: 'load', timeout: 60_000 });
  await page.waitForSelector('h1', { timeout: 15_000 }).catch(() => {});
  // Give lazy chunks & LCP a brief settle window
  await page.waitForTimeout(1500);

  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const h1 = document.querySelector('h1');
    return {
      finalPath: window.location.pathname + window.location.search,
      heading: h1 ? h1.textContent.trim().slice(0, 80) : '',
      dclMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
      lcpMs: window.__perfLcpMs,
    };
  });

  const totals = {
    requests: 0,
    totalTransferBytes: 0,
    totalRawBytes: 0,
    jsTransferBytes: 0,
    jsRawBytes: 0,
    cssTransferBytes: 0,
    cssRawBytes: 0,
    imageTransferBytes: 0,
    imageRawBytes: 0,
    fontTransferBytes: 0,
    htmlTransferBytes: 0,
    otherTransferBytes: 0,
  };

  for (const rec of requests.values()) {
    totals.requests += 1;
    totals.totalTransferBytes += rec.transferBytes;
    totals.totalRawBytes += rec.rawBytes;
    const cat = classifyAsset(rec.url, rec.mimeType, rec.type);
    if (cat === 'js') {
      totals.jsTransferBytes += rec.transferBytes;
      totals.jsRawBytes += rec.rawBytes;
    } else if (cat === 'css') {
      totals.cssTransferBytes += rec.transferBytes;
      totals.cssRawBytes += rec.rawBytes;
    } else if (cat === 'image') {
      totals.imageTransferBytes += rec.transferBytes;
      totals.imageRawBytes += rec.rawBytes;
    } else if (cat === 'font') {
      totals.fontTransferBytes += rec.transferBytes;
    } else if (cat === 'html') {
      totals.htmlTransferBytes += rec.transferBytes;
    } else {
      totals.otherTransferBytes += rec.transferBytes;
    }
  }

  await context.close();
  return {
    profile: profile.name,
    page: target.name,
    path: target.path,
    ...timing,
    ...totals,
  };
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function main() {
  if (!fs.existsSync(distDir)) {
    throw new Error(`dist/ not found at ${distDir}. Run npm run build first.`);
  }

  const { server, baseUrl } = await startStaticGzipServer();
  const browser = await chromium.launch({ headless: true });

  try {
    const results = [];
    for (const profile of PROFILES) {
      console.log(`\n=== ${profile.label} ===`);
      for (const target of TARGET_PAGES) {
        const result = await measurePage(browser, baseUrl, profile, target);
        results.push(result);
        console.log(
          `${result.page} (${result.finalPath}) | req=${result.requests} | total=${kb(result.totalTransferBytes)} (${kb(result.totalRawBytes)} raw) | JS=${kb(result.jsTransferBytes)} (${kb(result.jsRawBytes)} raw) | CSS=${kb(result.cssTransferBytes)} (${kb(result.cssRawBytes)} raw) | IMG=${kb(result.imageTransferBytes)} | DCL=${result.dclMs}ms | Load=${result.loadMs}ms | LCP=${result.lcpMs}ms | H1="${result.heading}"`,
        );
      }
    }
    console.log('\n=== JSON_SUMMARY ===');
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
