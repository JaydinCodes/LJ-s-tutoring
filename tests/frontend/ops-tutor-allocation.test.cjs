const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, ...relativePath.split('/')), 'utf8');
}

test('admin allocation workflow is routed and supports assign update deactivate', () => {
  const route = read('src/features/admin/AdminAllocationsRoute.tsx');
  const mutations = read('src/features/admin/allocationManagementMutations.ts');
  const repository = read('src/features/admin/allocationManagementRepository.ts');
  const app = read('src/app/App.tsx');
  const shell = read('src/components/dashboard/DashboardShell.tsx');

  assert.match(app, /path="\/dashboard\/admin\/allocations"/);
  assert.match(shell, /to: '\/dashboard\/admin\/allocations'/);
  assert.match(route, /Assign student to tutor/);
  assert.match(route, /deactivateTutorStudentAllocation/);
  assert.match(mutations, /callRpc\(requireSupabase\(\), 'admin_save_tutor_allocation'/);
  assert.match(mutations, /p_expected_updated_at: previous\?\.updated_at/);
  assert.match(mutations, /callRpc\(requireSupabase\(\), 'admin_remove_tutor_allocation'/);
  assert.match(repository, /from\('tutor_student_allocations'\)\.select\('\*'\)/);
});

test('tutor and student dashboards consume allocation-scoped data', () => {
  const tutorRepo = read('src/features/tutors/tutorDashboardRepository.ts');
  const tutorRoute = read('src/features/tutors/TutorDashboardRoute.tsx');
  const studentRepo = read('src/features/students/studentDashboardRepository.ts');

  assert.match(tutorRepo, /from\('tutor_student_allocations'\)\.select\('\*'\)\.eq\('tutor_id', tutor\.id\)\.eq\('status', 'active'\)/);
  assert.match(tutorRepo, /allocatedStudents:/);
  assert.match(tutorRoute, /Learners needing attention/);
  assert.match(tutorRoute, /learnerProgress/);
  // The student read is deliberately narrowed to a SECURITY DEFINER RPC (NOT a
  // direct table read) so the tutor's `rate_override` pay rate and other
  // sensitive allocation/tutor fields never reach a student's dashboard
  // response. See allocation-contract-fields.test.cjs and
  // tutor-onboarding-migration.test.cjs.
  assert.doesNotMatch(studentRepo, /from\('tutor_student_allocations'\)/);
  assert.match(studentRepo, /rpc\('get_student_assigned_tutors'\)/);
  // Shorthand property syntax now that the RPC result is used as-is.
  assert.match(studentRepo, /\bassignedTutors\b/);
});
