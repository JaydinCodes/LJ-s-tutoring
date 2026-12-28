const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync(path.resolve(__dirname, '../../src/features/auth/roles.ts'), 'utf8');
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const roles = {};
new Function('exports', output)(roles);

test('return paths preserve role-scoped filters, root queries and fragments', () => {
  for (const href of ['/dashboard/student?week=2', '/dashboard/student/sessions#your-tutor',
    '/dashboard/student/careers?view=career&career=example%20one#overview']) {
    assert.equal(roles.getPostLoginPath('student', href), href);
  }
  assert.equal(roles.getPostLoginPath('ngo_partner', '/dashboard/ngo?report=a'), '/dashboard/ngo?report=a');
});

test('invalid, cross-role and non-local returns fall back to the signed-in role home', () => {
  for (const href of ['//other.test/dashboard/student', 'https://other.test/dashboard/student',
    '/dashboard/student-extra', '/dashboard/admin?from=/dashboard/student',
    '/dashboard/student/../admin', '/dashboard/student/%2e%2e/tutor', '/\\other.test/dashboard/student']) {
    assert.equal(roles.getPostLoginPath('student', href), '/dashboard/student');
  }
  assert.equal(roles.getPostLoginPath('parent', '/dashboard/student'), '/dashboard/parent/reports');
});

test('registered compatibility and onboarding links stay scoped to their role', () => {
  assert.equal(roles.getPostLoginPath('student', '/student/assignments?view=due#list'), '/student/assignments?view=due#list');
  assert.equal(roles.getPostLoginPath('student', '/onboarding/student/'), '/onboarding/student/');
  assert.equal(roles.getPostLoginPath('tutor', '/onboarding/tutor'), '/onboarding/tutor');
  assert.equal(roles.getPostLoginPath('tutor', '/onboarding/student'), '/dashboard/tutor');
  assert.equal(roles.getPostLoginPath('student', '/onboarding/tutor'), '/dashboard/student');
});
