const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

function read(...segments) {
  return fs.readFileSync(path.join(root, ...segments), 'utf8');
}

test('dashboard design system exports the shared component inventory', () => {
  const source = read('src', 'components', 'dashboard', 'DashboardDesignSystem.tsx');
  const components = [
    'PageShell',
    'GreekHeroCard',
    'MetricCard',
    'InsightCard',
    'ProgressRing',
    'TimelineCard',
    'EmptyState',
    'ErrorState',
    'SkeletonCard',
    'PremiumButton',
  ];

  for (const component of components) {
    assert.ok(source.includes(`export function ${component}`), `${component} must be exported`);
  }

  assert.ok(source.includes('dark:'), 'dashboard primitives must define dark-mode contrast rules');
});

test('dashboard surfaces use the homepage brand palette and shared visual rules', () => {
  const tailwind = read('tailwind.config.js');
  const styles = read('src', 'components', 'dashboard', 'dashboardStyles.ts');
  const shell = read('src', 'components', 'dashboard', 'DashboardShell.tsx');
  const design = read('src', 'components', 'dashboard', 'DashboardDesignSystem.tsx');
  const card = read('src', 'components', 'ui', 'Card.tsx');

  for (const token of ['navy', 'aegean', 'gold', 'parchment', 'marble', 'obsidian']) {
    assert.match(tailwind, new RegExp(`${token}:`), `brand.${token} must remain configured`);
    assert.ok(shell.includes(`brand-${token}`) || shell.includes(`academy-${token}`) || styles.includes(`brand-${token}`) || design.includes(`brand-${token}`), `dashboard must use brand.${token}`);
  }

  assert.ok(styles.includes('rounded-[1.5rem]'), 'shared cards must use one radius rule');
  assert.ok(styles.includes('border-slate-200'), 'shared cards must use a thin solid border rule');
  assert.ok(!styles.includes('backdrop-blur-2xl'), 'shared cards must avoid excessive glass blur');
  assert.ok(styles.includes('shadow-[0_10px_28px_rgba(15,23,42,0.055)]'), 'shared cards must use the quiet elevation rule');
  assert.ok(card.includes('dashboardSurfaceClass'), 'legacy Card imports must inherit shared surface rules');
});

test('student pages use PageShell and shared dashboard primitives', () => {
  const primaryRoutes = [
    'StudentDashboardRoute.tsx',
    'StudentAssignmentsRoute.tsx',
    'StudentResultsRoute.tsx',
    'StudentCareersRoute.tsx',
    'StudentSupportRoutes.tsx',
  ];
  const joined = [
    ...primaryRoutes.map((file) => read('src', 'features', 'students', file)),
    read('src', 'features', 'students', 'StudentDashboardComponents.tsx'),
  ].join('\n');

  for (const file of primaryRoutes) {
    const source = read('src', 'features', 'students', file);
    assert.ok(source.includes('<PageShell'), `${file} must use PageShell`);
    assert.ok(!source.includes('<DashboardShell'), `${file} must not bypass PageShell`);
  }

  const results = read('src', 'features', 'students', 'StudentResultsRoute.tsx');
  const progress = read('src', 'features', 'students', 'StudentProgressRoute.tsx');
  assert.match(results, /<PageShell title="Progress"[\s\S]+<StudentProgressRoute view=/);
  assert.doesNotMatch(progress, /<(?:PageShell|DashboardShell)/, 'embedded progress must not create a second shell');
  assert.match(results, /<ResultsHero[\s\S]*<SubjectResultRows/);
  for (const primitive of ['GreekHeroCard', 'MetricCard', 'InsightCard', 'TimelineCard', 'ErrorState', 'SkeletonCard', 'PremiumButton']) {
    assert.ok(joined.includes(primitive), `student pages must use ${primitive}`);
  }
});
