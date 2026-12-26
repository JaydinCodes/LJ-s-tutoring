const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..', '..');
const dataDirectory = path.join(root, 'src', 'data', 'odie-careers');
const modules = new Map();

function loadData(name) {
  const filename = path.resolve(dataDirectory, `${name}.ts`);
  if (modules.has(filename)) return modules.get(filename).exports;
  const module = { exports: {} };
  modules.set(filename, module);
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  Function('module', 'exports', 'require', outputText)(module, module.exports, loadData);
  return module.exports;
}

const original = JSON.parse(fs.readFileSync(path.join(dataDirectory, 'careers.v1.json'), 'utf8')).careers;
const { expandCareerCatalogue, careerGuidance, careerSubjectOptions } = loadData('careerCatalogue');
const { careerRoles } = loadData('careerRoles');
const { careerFields } = loadData('careerFields');
const expanded = expandCareerCatalogue(original);

test('the catalogue has at least 100 distinct roles and preserves every existing career', () => {
  assert.ok(expanded.length >= 100);
  assert.equal(new Set(careerRoles.map(role => role.id)).size, careerRoles.length);
  assert.equal(new Set(expanded.map(role => role.id)).size, expanded.length);
  for (const legacy of original) {
    const updated = expanded.find(role => role.id === legacy.id);
    assert.equal(updated.title, legacy.title);
    assert.deepEqual(updated.educationRoutes, legacy.educationRoutes);
  }
});

test('every role has a field, useful subjects and official or provider links', () => {
  assert.ok(Object.keys(careerFields).length >= 25);
  assert.ok(new Set(Object.values(careerFields).map(field => field.sector)).size >= 12);
  const providerTypes = new Set();
  for (const role of expanded) {
    const guidance = careerGuidance(role.id);
    assert.ok(guidance?.subjects.length && guidance.next && guidance.providers.length, role.id);
    assert.ok(guidance.subjects.every(subject => careerSubjectOptions.includes(subject)), role.id);
    for (const width of [400, 960]) {
      assert.ok(fs.existsSync(path.join(root, 'images', 'careers', `${guidance.artwork}-${width}.webp`)), role.id);
    }
    for (const provider of guidance.providers) {
      providerTypes.add(provider.type);
      assert.equal(new URL(provider.url).protocol, 'https:', role.id);
    }
  }
  for (const type of ['University', 'University of technology', 'Public TVET college', 'Private higher education', 'Private skills provider']) {
    assert.ok(providerTypes.has(type), type);
  }
});

test('nail technology and contact-centre work have distinct training routes and searchable wording', () => {
  const nail = careerGuidance('nail-technician');
  assert.ok(nail.providers.some(provider => provider.type === 'Public TVET college'));
  assert.ok(nail.providers.some(provider => provider.title.includes('Nail Therapist') && provider.type === 'Private skills provider'));
  assert.ok(nail.providers.some(provider => new URL(provider.url).searchParams.get('id') === '121670'));
  const contact = expanded.find(role => role.id === 'contact-centre-agent');
  assert.ok(contact.searchTerms.includes('call centre'));
  assert.equal(contact.sectorId, 'customer-service');
  assert.ok(careerGuidance(contact.id).providers.some(provider => /learnership/i.test(provider.title)));
});
