const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, ...file.split('/')), 'utf8');

test('student temporary passwords are set by an admin and replaced before portal access', () => {
  const adminFunction = read('supabase/functions/admin-invite-user/index.ts');
  const completionFunction = read('supabase/functions/complete-temporary-password/index.ts');
  const studentRoute = read('src/features/admin/AdminStudentsRoute.tsx');
  const accountRoute = read('src/features/admin/AdminAccountManagementRoute.tsx');
  const passwordGate = read('src/features/auth/TemporaryPasswordGate.tsx');
  const protectedRoute = read('src/features/auth/ProtectedRoute.tsx');

  assert.match(adminFunction, /mode: z\.literal\('reset_student_password'\)/);
  assert.match(adminFunction, /require_password_change: true/);
  assert.match(adminFunction, /email_confirm: true/);
  assert.match(accountRoute, /mode === 'create'/);
  assert.match(studentRoute, /Temporary password/);
  assert.match(studentRoute, /mode: 'reset_student_password'/);
  assert.match(accountRoute, /Temporary password/);
  assert.match(completionFunction, /user\.app_metadata\?\.require_password_change !== true/);
  assert.match(completionFunction, /require_password_change: false/);
  assert.match(completionFunction, /check_and_record_edge_function_rate_limit/);
  assert.match(passwordGate, /complete-temporary-password/);
  assert.match(protectedRoute, /TemporaryPasswordGate/);
});

test('temporary passwords require the same profile-bound change flow across portal roles', () => {
  const invitation = read('supabase/functions/admin-invite-user/index.ts');
  const completion = read('supabase/functions/complete-temporary-password/index.ts');
  const provider = read('src/features/auth/AuthProvider.tsx');
  const authService = read('src/features/auth/authService.ts');
  const guard = read('src/features/auth/ProtectedRoute.tsx');

  assert.match(invitation, /input\.mode === 'create' \? \{ require_password_change: true \}/);
  for (const source of [provider, authService]) {
    assert.match(source, /mustChangeTemporaryPassword: session\.user\.app_metadata\?\.require_password_change === true/);
  }
  assert.match(guard, /return <TemporaryPasswordGate key=\{auth\.session\.user\.id\}>\{children\}<\/TemporaryPasswordGate>/);
  assert.doesNotMatch(guard, /if \(currentRole === 'student'\) \{\s*return <TemporaryPasswordGate/);
  assert.match(completion, /\.eq\('auth_user_id', user\.id\)\s*\.eq\('account_status', 'active'\)/);
  assert.doesNotMatch(completion, /student_required/);
});

test('temporary-password completion signs in with the new password instead of refreshing a revoked token', () => {
  const gate = read('src/features/auth/TemporaryPasswordGate.tsx');
  const journey = read('tests/e2e-react/packet13-portal-journeys.spec.ts');
  assert.match(gate, /complete-temporary-password[\s\S]*signInWithPassword\(\{ email, password: submittedPassword \}\)/);
  assert.doesNotMatch(gate, /\.auth\.refreshSession\(/);
  assert.match(gate, /Sign in with new password/);
  assert.match(journey, /Confirm the recovered password works for a fresh sign-in[\s\S]*expect\(runtimeFailures\)\.toEqual\(\[\]\)/);
});
