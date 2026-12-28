const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

const protectedRoutes = [
  '/dashboard/student',
  '/dashboard/student/assignments',
  '/dashboard/student/progress',
  '/dashboard/student/results',
  '/dashboard/student/careers',
  '/dashboard/student/sessions',
  '/dashboard/student/settings',
  '/dashboard/student/learning',
  '/dashboard/student/reports',
  '/dashboard/student/community',
  '/dashboard/parent',
  '/dashboard/parent/reports',
  '/dashboard/ngo',
  '/dashboard/ngo/reports',
  '/dashboard/admin',
  '/dashboard/admin/users',
  '/dashboard/admin/students',
  '/dashboard/admin/tutors',
  '/dashboard/admin/allocations',
  '/dashboard/admin/classes',
  '/dashboard/admin/approvals',
  '/dashboard/admin/payments',
  '/dashboard/admin/payroll',
  '/dashboard/admin/reconciliation',
  '/dashboard/admin/reports',
  '/dashboard/admin/results',
  '/dashboard/admin/assessments',
  '/dashboard/admin/audit',
  '/dashboard/admin/privacy-requests',
  '/dashboard/admin/retention',
  '/dashboard/admin/ops-runbook',
  '/dashboard/tutor',
  '/dashboard/tutor/classes',
  '/dashboard/tutor/assignments',
  '/dashboard/tutor/sessions',
  '/dashboard/tutor/submissions',
  '/dashboard/tutor/reports',
  '/dashboard/tutor/risk',
];

const publicRoutes = [
  '/',
  '/login',
  '/about',
  '/programs',
  '/privacy',
  '/terms',
  '/dashboard/login',
  '/onboarding/student',
  '/onboarding/tutor',
];

test('unified React app registers migrated public and protected routes', () => {
  const app = fs.readFileSync(path.join(root, 'src', 'app', 'App.tsx'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src', 'app', 'route-manifest.json'), 'utf8'));

  for (const route of [...publicRoutes, ...protectedRoutes]) {
    if (route === '/') {
      assert.match(app, /<Route path="\/" element=/, 'root route must be registered');
    } else {
      assert.ok(
        app.includes(`path="${route}"`) || manifest.routes.some((entry) => entry.path === route),
        `${route} must be registered in App.tsx or the route manifest`,
      );
    }
  }

  assert.ok(!app.includes('PlaceholderRoute'), 'migrated public routes must not use PlaceholderRoute');
});

test('build-static generates direct shell files for every nested React route', () => {
  const buildStatic = fs.readFileSync(path.join(root, 'scripts', 'build-static.js'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src', 'app', 'route-manifest.json'), 'utf8'));
  assert.equal(manifest.routes.find((route) => route.path === '/login').public, undefined);
  const shellRoutes = [...publicRoutes, ...protectedRoutes]
    .filter((route) => route !== '/')
    .map((route) => route.replace(/^\//, ''));

  for (const route of shellRoutes) {
    assert.ok(
      manifest.routes.some((entry) => entry.path === `/${route}` && entry.shell),
      `${route} must be a shell route in the route manifest for direct static loads`,
    );
  }

  assert.match(buildStatic, /routeManifest\.routes/, 'static shell generation must read the route manifest');

  assert.ok(buildStatic.includes('/react-app-dist/${reactAppJsFile}'), 'React shell must load the content-hashed unified React bundle');
  assert.ok(buildStatic.includes('/react-app-dist/${reactAppCssFile}'), 'React shell must load the content-hashed unified React stylesheet');
  assert.ok(buildStatic.includes("''"), 'React shell generation must replace dist/index.html for root cutover');
  assert.ok(buildStatic.includes('routeMeta'), 'React shell generation must provide public route metadata');
  assert.ok(buildStatic.includes('/assets/analytics.js'), 'Public React shells must load the fail-safe analytics bridge');
  assert.ok(!buildStatic.includes("'student-app-dist'"), 'final build must not ship the retired student-app bundle');
  assert.ok(!buildStatic.includes("'admin'"), 'final build must not copy legacy admin HTML');
  assert.ok(!buildStatic.includes("'tutor'"), 'final build must not copy legacy tutor HTML');
  assert.ok(!buildStatic.includes("'dashboard'"), 'final build must not copy legacy dashboard HTML');
  assert.ok(buildStatic.includes('noindex, nofollow, noarchive, nosnippet'), 'Protected React shells must be noindexed');
  assert.ok(buildStatic.includes('https://projectodysseus.live/${canonicalPath}'), 'Public React shells must emit canonical URLs');
});

test('React migration docs name the cleanup checklist and active route families', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

  assert.ok(readme.includes('docs/REACT_MIGRATION_CLEANUP_CHECKLIST.md'));
  assert.ok(readme.includes('/dashboard/student/community'));
  assert.ok(readme.includes('/dashboard/admin/users'));
  assert.ok(readme.includes('/dashboard/admin/allocations'));
  assert.ok(readme.includes('/dashboard/admin/classes'));
  assert.ok(readme.includes('/dashboard/admin/payroll'));
  assert.ok(readme.includes('/dashboard/tutor/risk'));
});
