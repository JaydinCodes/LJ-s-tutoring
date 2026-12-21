const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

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

test('student dashboard refresh is opt-in and keeps a learner-scoped cache key', () => {
  const queries = read('src', 'features', 'students', 'studentQueries.ts');
  const { outputText } = ts.transpileModule(queries, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const hooks = {};
  const options = [];
  const imports = {
    react: { useCallback: callback => callback },
    '@tanstack/react-query': { useQuery: config => { options.push(config); return {}; } },
    '../auth/AuthProvider': { useAuth: () => ({ profile: { id: 'fixture-student' } }) },
    '../assignments/assignmentMutations': {},
    './studentCareersRepository': {},
    './studentDashboardRepository': {},
    './studentResultsRepository': {},
  };
  vm.runInNewContext(outputText, { exports: hooks, require: name => imports[name] });

  hooks.useStudentDashboardQuery();
  hooks.useStudentDashboardQuery(true);
  const [standard, assignments] = options;
  assert.equal(standard.staleTime, 60_000);
  assert.equal(standard.refetchOnWindowFocus, false);
  assert.equal(standard.refetchOnReconnect, false);
  assert.equal(standard.refetchInterval, false);
  assert.equal(assignments.staleTime, 60_000);
  assert.equal(assignments.refetchOnWindowFocus, 'always');
  assert.equal(assignments.refetchOnReconnect, true);
  assert.equal(assignments.refetchInterval, 30_000);
  assert.deepEqual([...assignments.queryKey], ['student', 'fixture-student', 'dashboard']);
  assert.deepEqual([...standard.queryKey], [...assignments.queryKey]);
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
  for (const name of ['brand-mark.webp', 'odie.webp']) {
    const asset = 'assets/learning-studio/' + name;
    assert.ok(script.includes(`assertSizeIfBuilt('${asset}', 16_000)`), `budget must cover ${name}`);
    const size = fs.statSync(path.join(root, asset)).size;
    assert.ok(size > 0 && size <= 16_000, `${name} must fit the student icon budget`);
  }
  assert.ok(script.includes('images/odysseus-hero-fallback.webp'), 'budget checker must cap the hero poster');
  assert.ok(script.includes('images/bg_video-optimized.mp4'), 'budget checker must cap the hero video');
  assert.ok(script.includes("500_000, 'tutor portraits'"), 'budget checker must cap tutor portraits as a group');
  assert.ok(docs.includes('Lighthouse before'), 'performance docs must track the before Lighthouse state');
  assert.ok(docs.includes('Lighthouse after'), 'performance docs must track the after Lighthouse state');
});
