const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync(path.resolve(__dirname, '../../src/features/admin/allocationManagementRepository.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

test('the tutor roster fetches every page and keeps summaries and removed accounts scoped', async () => {
  const tutors = Array.from({ length: 251 }, (_, index) => ({
    id: `tutor-${index}`,
    profiles: { full_name: `Tutor ${index}`, email: `tutor-${index}@example.test`, phone: null },
  }));
  tutors[1].profiles.email = 'deleted@removed.invalid';
  const summaries = [{ tutor_id: 'tutor-250', total_minutes: 60 }];
  const requests = [];
  const client = {
    from(table) {
      const rows = table === 'tutors' ? tutors : summaries;
      const query = {
        select: () => query,
        order: () => query,
        range(from, to) {
          requests.push([table, from, to]);
          return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
        },
      };
      return query;
    },
  };
  const repository = {};
  new Function('exports', 'require', compiled)(repository, () => ({ requireSupabase: () => client }));

  const result = await repository.loadAdminTutorRoster();
  assert.equal(result.tutors.length, 250);
  assert.ok(result.tutors.some(({ id, full_name }) => id === 'tutor-250' && full_name === 'Tutor 250'));
  assert.ok(result.tutors.every(({ id }) => id !== 'tutor-1'));
  assert.deepEqual(result.workSummary, summaries);
  assert.deepEqual(requests.filter(([table]) => table === 'tutors'), [
    ['tutors', 0, 249],
    ['tutors', 250, 499],
  ]);
});
