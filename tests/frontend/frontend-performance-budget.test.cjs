const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

function read(...segments) {
  return fs.readFileSync(path.join(root, ...segments), 'utf8');
}

test('student dashboard queries avoid unnecessary refetches', () => {
  const queries = read('src', 'features', 'students', 'studentQueries.ts');

  assert.ok(queries.includes('DEFAULT_STUDENT_STALE_TIME_MS = 60_000'), 'student queries must have an explicit freshness window');
  assert.ok(queries.includes("refetchOnWindowFocus: refreshAssignments ? 'always' : false"), 'dashboard queries must default to not refetching just because the window refocused');
  assert.ok(queries.includes('refetchOnReconnect: refreshAssignments'), 'dashboard queries must default to not refetching just because the network reconnected');
  assert.ok(queries.includes('exact: true'), 'assignment mutation invalidation must stay scoped to the affected dashboard key');
});

test('dashboard visuals stay low-jank', () => {
  const motion = read('src', 'components', 'dashboard', 'DashboardDesignSystem.tsx');

  assert.ok(motion.includes('useReducedMotion'), 'animations must honor reduced-motion users');
  assert.ok(motion.includes('transformOrigin'), 'progress bars must animate via transform instead of layout width changes');
  const dashboard = read('src', 'features', 'students', 'studentDashboardRepository.ts');
  assert.ok(dashboard.includes('DASHBOARD_DETAIL_LIMIT = 100'), 'dashboard presentation lists must be explicitly bounded');
});

test('icons, media, and Lighthouse tracking are covered by the performance budget', () => {
  const pkg = JSON.parse(read('package.json'));
  const shell = read('src', 'components', 'dashboard', 'DashboardShell.tsx');
  const script = read('scripts', 'check-frontend-performance-budget.cjs');
  const docs = read('docs', 'performance', 'frontend-dashboard-budget.md');

  assert.equal(pkg.scripts['perf:budget'], 'node scripts/check-frontend-performance-budget.cjs');
  assert.ok(shell.includes("from 'lucide-react'"), 'dashboard icons must use Lucide named imports');
  assert.ok(script.includes("findHashedReactAppAsset(reactAppDistDir, '.js')"), 'budget checker must inspect the built, content-hashed JS bundle when present');
  assert.ok(script.includes("findHashedReactAppAsset(reactAppDistDir, '.css')"), 'budget checker must inspect the built, content-hashed CSS bundle when present');
  assert.ok(script.includes("reactCss, 'react-app-dist/react-app-<hash>.css', 170_000"), 'raw CSS growth must remain narrowly capped');
  assert.ok(script.includes("reactCss, 'react-app-dist/react-app-<hash>.css', 55_000"), 'compressed CSS transfer must retain its existing cap');
  assert.ok(script.includes("assertGeneratedJsBudget('react-app-dist', 3_500_000, 150_000)"), 'generated JS and per-route budgets must stay bounded');
  assert.ok(script.includes("portalBootstrap, 'PortalApp deferred bootstrap', 175_000"), 'portal bootstrap must have a separate raw cap');
  assert.ok(script.includes("portalBootstrap, 'PortalApp deferred bootstrap', 42_000"), 'portal bootstrap must have a separate transfer cap');
  assert.ok(script.includes('images/odysseus-hero-fallback.webp'), 'budget checker must cap the hero poster');
  assert.ok(script.includes('images/bg_video-optimized.mp4'), 'budget checker must cap the hero video');
  assert.ok(script.includes("500_000, 'tutor portraits'"), 'budget checker must cap tutor portraits as a group');
  assert.ok(docs.includes('Lighthouse before'), 'performance docs must track the before Lighthouse state');
  assert.ok(docs.includes('Lighthouse after'), 'performance docs must track the after Lighthouse state');
});
