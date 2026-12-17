const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, ...relativePath.split('/')), 'utf8');
}

test('admin account management is routed through the backend-only Supabase admin endpoint', () => {
  const edgeFunction = read('supabase/functions/admin-invite-user/index.ts');
  const accountRoute = read('src/features/admin/AdminAccountManagementRoute.tsx');
  const repository = read('src/features/admin/adminAccountManagementRepository.ts');

  assert.match(edgeFunction, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edgeFunction, /role !== 'admin'/);
  assert.match(edgeFunction, /inviteUserByEmail/);
  assert.match(edgeFunction, /APP_ADMIN_INVITE_REDIRECT_URL/);
  assert.match(edgeFunction, /APP_TUTOR_INVITE_REDIRECT_URL/);
  assert.match(edgeFunction, /APP_STUDENT_INVITE_REDIRECT_URL/);
  assert.match(edgeFunction, /APP_PARENT_INVITE_REDIRECT_URL/);
  assert.match(edgeFunction, /mode: z\.literal\('resend_invite'\)/);
  assert.match(edgeFunction, /mode: z\.literal\('link'\)/);
  assert.match(edgeFunction, /mode: z\.literal\('set_status'\)/);
  assert.match(edgeFunction, /admin\.auth\.admin\.generateLink/);
  assert.match(edgeFunction, /admin\.auth\.admin\.createUser/);
  assert.match(edgeFunction, /from\('guardians'\)/);
  assert.match(edgeFunction, /duplicate_email/);
  assert.match(edgeFunction, /external_onboarding_frozen/);
  assert.match(repository, /functions\.invoke<T>\('admin-invite-user'/);
  assert.match(accountRoute, /Search accounts/);
  assert.match(accountRoute, /Last sign-in/);
  assert.match(accountRoute, /Invitation/);
  assert.doesNotMatch(`${accountRoute}\n${repository}`, /SUPABASE_SERVICE_ROLE_KEY/);
});

test('the central account route is visible without exposing service-role keys', () => {
  const app = read('src/app/App.tsx');
  const shell = read('src/components/dashboard/DashboardShell.tsx');
  const buildStatic = read('scripts/build-static.js');
  const envExample = read('.env.example');

  assert.match(app, /AdminAccountManagementRoute/);
  assert.match(app, /path="\/dashboard\/admin\/users"/);
  assert.match(shell, /to: '\/dashboard\/admin\/users'/);
  assert.match(buildStatic, /dashboard\/admin\/users/);
  assert.match(envExample, /SUPABASE_SERVICE_ROLE_KEY=replace_with_local_service_role_key_from_supabase_status/);
  assert.match(envExample, /EXTERNAL_ONBOARDING_ENABLED=false/);
  assert.match(envExample, /APP_PARENT_INVITE_REDIRECT_URL=/);
});
