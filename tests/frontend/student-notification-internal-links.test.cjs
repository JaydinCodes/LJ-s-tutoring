const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync(path.resolve(__dirname, '../../src/features/students/studentNotificationsRepository.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const repository = {};
new Function('exports', 'require', compiled)(repository, () => ({}));
const destination = repository.studentNotificationHref;

test('notification links keep student query and anchor state and reject unrelated destinations', () => {
  const notification = { type: 'GRADE_RELEASED', entity_type: null, entity_id: null };
  const link = '/dashboard/student/results?term=1#marks';
  assert.equal(destination({ ...notification, link }), link);
  for (const link of ['//example.test', 'https://example.test/dashboard/student/results', '/\\example.test',
    '/dashboard/admin', '/dashboard/student-extra', '/dashboard/student/%2e%2e/tutor']) {
    assert.equal(destination({ ...notification, link }), '/dashboard/student/results', link);
  }
});

test('assignment notifications can fall back to a known assignment or its list', () => {
  const notification = { type: 'ASSIGNMENT_RELEASED', entity_type: 'assignment', link: null };
  const id = '10000000-0000-4000-8000-000000000001';
  assert.equal(destination({ ...notification, entity_id: id }), `/dashboard/student/assignments/${id}`);
  assert.equal(destination({ ...notification, entity_id: '..' }), '/dashboard/student/assignments');
});
