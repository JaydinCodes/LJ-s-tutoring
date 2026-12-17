const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const source = fs.readFileSync(path.join(root, 'src/features/admin/AdminAssignmentsRoute.tsx'), 'utf8');
const routes = fs.readFileSync(path.join(root, 'src/app/App.tsx'), 'utf8');
const manifest = require('../../src/app/route-manifest.json');

test('admin assignments opens its protected library directly', () => {
  assert.match(routes, /path="\/dashboard\/admin\/assignments" element=\{<ProtectedRoute roles=\{\['admin'\]\}><AdminAssignmentsRoute/);
  assert.match(source, /Search assignments/);
  assert.match(source, /Create assignment/);
  assert.doesNotMatch(source, /Submission queue|markSubmission/);
});

test('teaching workspace entry points are included in the static route manifest', () => {
  for (const routePath of [
    '/dashboard/admin/assignments', '/dashboard/admin/ai-grading', '/dashboard/admin/results',
    '/dashboard/tutor/assignments', '/dashboard/tutor/submissions', '/dashboard/tutor/results',
  ]) {
    assert.ok(manifest.routes.some((route) => route.path === routePath && route.shell));
  }
  assert.match(routes, /path="\/dashboard\/tutor\/results" element=\{<ProtectedRoute roles=\{\['tutor'\]\}><TutorResultsRoute/);
});
