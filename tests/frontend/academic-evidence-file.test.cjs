const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

const source = fs.readFileSync(require.resolve('../../src/features/admin/academicEvidenceFile.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exportsObject = {};
new Function('exports', compiled)(exportsObject);
const { selectEvidenceFile, releaseEvidenceFile, downloadEvidenceFile } = exportsObject;

test('only inert raster images receive preview URLs', async () => {
  for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
    const selection = selectEvidenceFile(new Blob(['fixture'], { type }), 'image');
    assert.ok(selection.previewUrl);
    assert.equal((await fetch(selection.previewUrl)).headers.get('content-type'), type);
    releaseEvidenceFile(selection);
    await assert.rejects(fetch(selection.previewUrl));
  }
  for (const type of ['text/html', 'image/svg+xml', 'application/pdf', '']) {
    const selection = selectEvidenceFile(new Blob(['<script>alert(1)</script>'], { type }), 'source');
    assert.equal(selection.previewUrl, null);
    releaseEvidenceFile(selection);
  }
});

test('download always uses a binary blob, even for source HTML', async (t) => {
  let download;
  let release;
  const link = { click() { download = this.href; } };
  t.mock.method(globalThis, 'setTimeout', (fn) => { release = fn; });
  globalThis.document = { createElement: () => link };
  globalThis.window = { setTimeout };
  try {
    downloadEvidenceFile(selectEvidenceFile(new Blob(['fixture'], { type: 'text/html' }), '../source.html'));
    const response = await fetch(download);
    assert.equal(response.headers.get('content-type'), 'application/octet-stream');
    assert.equal(await response.text(), 'fixture');
    assert.equal(link.download, '.._source.html');
    release();
    await assert.rejects(fetch(download));
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});
