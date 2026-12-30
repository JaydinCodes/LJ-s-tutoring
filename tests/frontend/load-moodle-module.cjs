const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function loadMoodleModule(filename) {
  const sourcePath = path.resolve(__dirname, '../../supabase/functions', filename);
  const { outputText } = ts.transpileModule(fs.readFileSync(sourcePath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: sourcePath,
  });
  const exports = {};
  const loadImport = (specifier) => loadMoodleModule(path.resolve(path.dirname(sourcePath), specifier));
  new Function('exports', 'require', outputText)(exports, loadImport);
  return exports;
}

module.exports = { loadMoodleModule };
