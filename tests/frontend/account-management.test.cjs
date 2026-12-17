const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, ...file.split('/')), 'utf8');

test('account management has one admin interface for every portal role', () => {
  const route = read('src/features/admin/AdminAccountManagementRoute.tsx');
  const app = read('src/app/App.tsx');
  const shell = read('src/components/dashboard/DashboardShell.tsx');

  assert.match(app, /AdminAccountManagementRoute/);
  assert.match(app, /path="\/dashboard\/admin\/users"/);
  assert.match(shell, /to: '\/dashboard\/admin\/users'/);
  for (const role of ['student', 'tutor', 'parent', 'admin']) {
    assert.match(route, new RegExp(role));
  }
  assert.match(route, /Search accounts/);
  assert.match(route, /Invitation/);
  assert.match(route, /Last sign-in/);
  assert.match(route, /<details/);
});

test('privileged account operations stay in the server function', () => {
  const edge = read('supabase/functions/admin-invite-user/index.ts');
  const repository = read('src/features/admin/adminAccountManagementRepository.ts');
  const frontend = read('src/features/admin/AdminAccountManagementRoute.tsx');

  assert.match(edge, /admin\.auth\.admin\.listUsers/);
  assert.match(edge, /mode: z\.literal\('link'\)/);
  assert.match(edge, /mode: z\.literal\('set_status'\)/);
  assert.match(edge, /mode: z\.literal\('reset_password_email'\)/);
  assert.match(edge, /self_suspension_forbidden/);
  assert.match(edge, /administrator_lockout_forbidden/);
  assert.match(edge, /resetPasswordForEmail/);
  assert.match(repository, /admin-invite-user/);
  assert.doesNotMatch(`${repository}\n${frontend}`, /SUPABASE_SERVICE_ROLE_KEY/);
});

test('sensitive profile authorization fields are protected in the database', () => {
  const migration = read('supabase/migrations/20261217130000_central_account_management.sql');

  assert.match(migration, /account_status text not null default 'active'/);
  assert.match(migration, /alter column auth_user_id drop not null/);
  assert.match(migration, /security_sensitive_profile_fields_require_service_role/);
  assert.match(migration, /administrator_lockout_forbidden/);
  assert.match(migration, /profiles_unique_lower_email_idx/);
});

test('post-login redirects remain role-scoped and password recovery stays inside the app', () => {
  const roles = read('src/features/auth/roles.ts');
  const login = read('src/features/auth/LoginRoute.tsx');

  assert.match(roles, /getPostLoginPath/);
  assert.match(login, /getPostLoginPath/);
  assert.match(login, /updateRecoveredPassword/);
  assert.match(login, /Set a new password/);
});
