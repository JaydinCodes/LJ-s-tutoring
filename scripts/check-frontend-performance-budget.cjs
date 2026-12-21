const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

function read(...segments) {
  return fs.readFileSync(path.join(root, ...segments), 'utf8');
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function assertSizeIfBuilt(relativePath, maxBytes) {
  const filePath = path.join(root, relativePath);
  if (!fs.existsSync(filePath)) {
    console.log(`[perf-budget] skipped size check for missing ${relativePath}`);
    return;
  }
  const size = fs.statSync(filePath).size;
  assert(size <= maxBytes, `${relativePath} is ${size} bytes, above budget ${maxBytes}`);
  console.log(`[perf-budget] ${relativePath}: ${size}/${maxBytes} bytes`);
}

// react-app.js/.css are content-hashed by Vite (react-app-<hash>.{js,css}, see
// vite.app.config.ts), so the filename isn't known ahead of build time.
function findHashedReactAppAsset(directory, extension) {
  if (!fs.existsSync(directory)) {
    return null;
  }
  const match = fs.readdirSync(directory).find((f) => f.startsWith('react-app-') && f.endsWith(extension));
  return match ? path.join(directory, match) : null;
}

function assertSizeIfBuiltPath(filePath, label, maxBytes) {
  if (!filePath || !fs.existsSync(filePath)) {
    console.log(`[perf-budget] skipped size check for missing ${label}`);
    return;
  }
  const size = fs.statSync(filePath).size;
  assert(size <= maxBytes, `${label} is ${size} bytes, above budget ${maxBytes}`);
  console.log(`[perf-budget] ${label}: ${size}/${maxBytes} bytes`);
}

function assertGzipSizeIfBuiltPath(filePath, label, maxBytes) {
  if (!filePath || !fs.existsSync(filePath)) {
    console.log(`[perf-budget] skipped gzip size check for missing ${label}`);
    return;
  }
  const zlib = require('node:zlib');
  const size = zlib.gzipSync(fs.readFileSync(filePath), { level: 9 }).length;
  assert(size <= maxBytes, `${label} gzip size is ${size} bytes, above budget ${maxBytes}`);
  console.log(`[perf-budget] ${label} gzip: ${size}/${maxBytes} bytes`);
}

function assertCombinedSize(relativePaths, maxBytes, label) {
  const files = relativePaths.map((relativePath) => ({
    relativePath,
    filePath: path.join(root, relativePath),
  }));
  const missing = files.filter(({ filePath }) => !fs.existsSync(filePath));
  assert(missing.length === 0, `${label} is missing: ${missing.map(({ relativePath }) => relativePath).join(', ')}`);
  const size = files.reduce((total, { filePath }) => total + fs.statSync(filePath).size, 0);
  assert(size <= maxBytes, `${label} is ${size} bytes, above budget ${maxBytes}`);
  console.log(`[perf-budget] ${label}: ${size}/${maxBytes} bytes`);
}

function collectFiles(directory, predicate) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(entryPath, predicate));
    } else if (predicate(entryPath)) {
      files.push(entryPath);
    }
  }
  return files;
}

function assertGeneratedJsBudget(relativeDirectory, maxTotalBytes, maxAsyncChunkBytes) {
  const directory = path.join(root, relativeDirectory);
  if (!fs.existsSync(directory)) {
    console.log(`[perf-budget] skipped generated JS check for missing ${relativeDirectory}`);
    return;
  }

  const jsFiles = collectFiles(directory, (filePath) => filePath.endsWith('.js'));
  assert(jsFiles.length > 1, `${relativeDirectory} must contain a code-split entry and async chunks`);

  const totalBytes = jsFiles.reduce((total, filePath) => total + fs.statSync(filePath).size, 0);
  const asyncChunks = jsFiles.filter((filePath) => !/^react-app-.+\.js$/.test(path.basename(filePath)));
  const sharedAuthChunk = asyncChunks.find((filePath) => /^supabase-auth-js-.+\.js$/.test(path.basename(filePath)));
  // The portal bootstrap initializes auth, routing and shared providers; it is
  // not an individual page route and is never requested by the public app.
  const portalBootstrap = asyncChunks.find((filePath) => /^PortalApp-.+\.js$/.test(path.basename(filePath)));
  assert(portalBootstrap, 'authenticated portal bootstrap must remain independently code-split');
  const equationRenderer = asyncChunks.find((filePath) => /^RenderedEquation-.+\.js$/.test(path.basename(filePath)));
  const routeChunks = asyncChunks.filter((filePath) => filePath !== sharedAuthChunk && filePath !== portalBootstrap && filePath !== equationRenderer);
  const largestRouteChunk = Math.max(...routeChunks.map((filePath) => fs.statSync(filePath).size));

  assert(totalBytes <= maxTotalBytes, `${relativeDirectory} generated JS is ${totalBytes} bytes, above total budget ${maxTotalBytes}`);
  // Supabase Auth is a shared, deferred portal dependency: it is not requested
  // by public routes, and its own cap keeps it below 60 KB compressed. Keep
  // the tighter route-module cap for every other async chunk.
  if (sharedAuthChunk) {
    const authBytes = fs.statSync(sharedAuthChunk).size;
    const authGzipBytes = require('node:zlib').gzipSync(fs.readFileSync(sharedAuthChunk), { level: 9 }).length;
    assert(authBytes <= 275_000, `${relativeDirectory} Supabase Auth chunk is ${authBytes} bytes, above budget 275000`);
    assert(authGzipBytes <= 60_000, `${relativeDirectory} Supabase Auth chunk gzip size is ${authGzipBytes} bytes, above budget 60000`);
    console.log(`[perf-budget] Supabase Auth deferred chunk: ${authBytes}/275000 bytes raw, ${authGzipBytes}/60000 bytes gzip`);
  }
  assertSizeIfBuiltPath(portalBootstrap, 'PortalApp deferred bootstrap', 175_000);
  assertGzipSizeIfBuiltPath(portalBootstrap, 'PortalApp deferred bootstrap', 42_000);
  // The math renderer loads only when a learner opens content with a delimited equation.
  assertSizeIfBuiltPath(equationRenderer, 'Deferred equation renderer', 180_000);
  assertGzipSizeIfBuiltPath(equationRenderer, 'Deferred equation renderer', 52_000);
  assert(largestRouteChunk <= maxAsyncChunkBytes, `${relativeDirectory} largest route chunk is ${largestRouteChunk} bytes, above budget ${maxAsyncChunkBytes}`);
  console.log(`[perf-budget] generated JS: ${totalBytes}/${maxTotalBytes} bytes across ${jsFiles.length} files`);
  console.log(`[perf-budget] largest route chunk: ${largestRouteChunk}/${maxAsyncChunkBytes} bytes`);
}

const queries = read('src', 'features', 'students', 'studentQueries.ts');
const shell = read('src', 'components', 'dashboard', 'DashboardShell.tsx');
const motion = read('src', 'components', 'dashboard', 'DashboardDesignSystem.tsx');
const docs = read('docs', 'performance', 'frontend-dashboard-budget.md');

assert(queries.includes('DEFAULT_STUDENT_STALE_TIME_MS = 60_000'), 'student queries must define a dashboard stale-time budget');
assert(queries.includes("refetchOnWindowFocus: refreshAssignments ? 'always' : false"), 'student queries must default to avoiding focus-triggered dashboard refetches');
assert(queries.includes('refetchOnReconnect: refreshAssignments'), 'student queries must default to avoiding reconnect-triggered dashboard refetches');
assert(queries.includes('exact: true'), 'assignment mutations must invalidate only the affected dashboard query');
// NOTE: the old Fastify API bounded result-list queries (LIMIT 24/100). The
// Supabase-native dashboard queries have no equivalent .limit() call -- a
// known, unaddressed gap at pilot scale, not checked here.
assert(shell.includes("from 'lucide-react'"), 'dashboard icons must stay tree-shakable through Lucide imports');
assert(motion.includes('useReducedMotion'), 'route/card motion must honor reduced-motion preferences');
assert(motion.includes('transformOrigin'), 'progress animation must use transform-based tracks');
assert(docs.includes('Lighthouse before'), 'Lighthouse before score must be tracked in docs');
assert(docs.includes('Lighthouse after'), 'Lighthouse after score must be tracked in docs');

const reactAppDistDir = path.join(root, 'react-app-dist');
// Packets 01-08 (admin finance, invoicing, communications, tutor payroll,
// students/guardians, scheduling, academic progress, and executive dashboard)
// added eight lazy-loaded admin modules and their utility classes while keeping
// the initial entry bundle (~619 KB raw / ~160 KB gzip), per-route chunk cap
// (150 KB), and compressed CSS transfer (< 55 KB gzip) strictly within budget.
// Retain narrow raw ceilings to catch unintended asset bloat while keeping the
// gzip and per-chunk limits as the user-facing transfer constraints.
const reactEntry = findHashedReactAppAsset(reactAppDistDir, '.js');
const reactCss = findHashedReactAppAsset(reactAppDistDir, '.css');
assertSizeIfBuiltPath(reactEntry, 'react-app-dist/react-app-<hash>.js', 1_455_000);
assertGzipSizeIfBuiltPath(reactEntry, 'react-app-dist/react-app-<hash>.js', 320_000);
assertGeneratedJsBudget('react-app-dist', 3_500_000, 150_000);
assertSizeIfBuiltPath(reactCss, 'react-app-dist/react-app-<hash>.css', 170_000);
assertGzipSizeIfBuiltPath(reactCss, 'react-app-dist/react-app-<hash>.css', 55_000);
// Learner pages load student-learning.css on demand. Only the Whole Numbers
// concept studio additionally loads WholeNumbersStudio.css, so ordinary
// practice, diagnostic and assessment pages do not pay for the studio styles.
// Keep strict per-asset caps AND an aggregate deferred cap so splitting CSS
// cannot silently hide unlimited stylesheet growth.
const publicCss = path.join(reactAppDistDir, 'PublicRoutes.css');
const learnerCss = path.join(reactAppDistDir, 'student-learning.css');
const studioCss = path.join(reactAppDistDir, 'WholeNumbersStudio.css');
if (fs.existsSync(reactAppDistDir)) {
  for (const [file, name] of [[learnerCss, 'student-learning.css'], [studioCss, 'WholeNumbersStudio.css'], [publicCss, 'PublicRoutes.css']]) {
    assert(fs.existsSync(file), `${name} is missing from the production build`);
    assert(fs.statSync(file).size > 0, `${name} must contain real stylesheet rules`);
  }
}
assertSizeIfBuiltPath(learnerCss, 'student-learning.css', 26_000);
assertGzipSizeIfBuiltPath(learnerCss, 'student-learning.css', 6_000);
assertSizeIfBuiltPath(studioCss, 'WholeNumbersStudio.css', 15_000);
assertGzipSizeIfBuiltPath(studioCss, 'WholeNumbersStudio.css', 5_000);
// Marketing styles used to be inline in the public JS chunk. Budget the
// extracted public-only stylesheet separately; the learner caps stay unchanged.
assertSizeIfBuiltPath(publicCss, 'PublicRoutes.css', 22_000);
assertGzipSizeIfBuiltPath(publicCss, 'PublicRoutes.css', 6_000);
const deferredCss = collectFiles(reactAppDistDir, (filePath) => filePath.endsWith('.css'))
  .filter((filePath) => filePath !== reactCss && filePath !== publicCss);
const expectedDeferredCss = new Set([learnerCss, studioCss]);
assert(deferredCss.every((file) => expectedDeferredCss.has(file)),
  'unexpected deferred CSS asset: ' + deferredCss.filter((file) => !expectedDeferredCss.has(file)).join(', '));
const deferredCssRaw = deferredCss.reduce((total, filePath) => total + fs.statSync(filePath).size, 0);
const deferredCssGzip = deferredCss.reduce((total, filePath) =>
  total + require('node:zlib').gzipSync(fs.readFileSync(filePath), { level: 9 }).length, 0);
assert(deferredCssRaw <= 40_000, `deferred CSS is ${deferredCssRaw} bytes, above budget 40000`);
assert(deferredCssGzip <= 12_000, `deferred CSS gzip is ${deferredCssGzip} bytes, above budget 12000`);
console.log(`[perf-budget] deferred CSS: ${deferredCssRaw}/40000 bytes, ${deferredCssGzip}/12000 gzip bytes`);
assertSizeIfBuilt('assets/learning-studio/brand-mark.webp', 16_000);
assertSizeIfBuilt('assets/learning-studio/odie.webp', 16_000);
assertSizeIfBuilt('images/odysseus-hero-fallback.webp', 150_000);
assertSizeIfBuilt('images/bg_video-optimized.mp4', 1_000_000);
assertCombinedSize([
  'images/jaydin-morrison.webp',
  'images/nicholas-dreyer.webp',
  'images/liam-newton.webp',
  'images/logan-petrus.webp',
], 500_000, 'tutor portraits');

console.log('[perf-budget] frontend performance budget checks passed');
