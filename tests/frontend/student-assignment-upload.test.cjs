const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.resolve(__dirname, '../../src/features/assignments/submissionFiles.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exportsForTest = {};
vm.runInNewContext(compiled, { exports: exportsForTest });
const { validateSubmissionFiles, SUBMISSION_FILE_BYTES } = exportsForTest;

function asset(name, type, size = 10) {
  return { name, type, size };
}

test('upload validates file type and size before the API call', () => {
  assert.doesNotThrow(() => validateSubmissionFiles([
    asset('photo.JPG', 'image/jpeg'), asset('working.png', 'image/png'), asset('pages.pdf', 'application/pdf'),
  ]));
  assert.throws(() => validateSubmissionFiles([asset('photo.jpg', 'image/png')]), /Choose a PDF/);
  assert.throws(() => validateSubmissionFiles([asset('empty.pdf', 'application/pdf', 0)]), /1 byte/);
  assert.throws(() => validateSubmissionFiles([asset('large.pdf', 'application/pdf', SUBMISSION_FILE_BYTES + 1)]), /5 MiB/);
});

test('upload bounds the combined bytes and page count', () => {
  assert.doesNotThrow(() => validateSubmissionFiles(Array.from({ length: 8 }, (_, index) => asset(`page-${index}.png`, 'image/png', 1024 * 1024))));
  assert.throws(() => validateSubmissionFiles(Array.from({ length: 9 }, () => asset('page.png', 'image/png'))), /up to 8 files/);
  assert.throws(() => validateSubmissionFiles([
    asset('first.pdf', 'application/pdf', SUBMISSION_FILE_BYTES),
    asset('second.pdf', 'application/pdf', SUBMISSION_FILE_BYTES),
  ]), /total 8 MiB/);
});
