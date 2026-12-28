const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const outputPath = path.join(root, 'src/features/admin/grade9PathwayCoverage.generated.json');

function loadContent(name) {
  const source = fs.readFileSync(path.join(root, 'src/features/learning', name + '.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function('exports', outputText)(exports);
  return exports;
}

const sections = [
  'integersPathwayContent', 'exponentsPathwayContent', 'patternsPathwayContent',
  'term2AlgebraEquationsContent', 'term2AlgebraExpressionsContent', 'term2GraphsGeometryContent',
  'term3DataProbContent', 'term3GeometryContent', 'term4SolidsContent', 'term4TransformContent',
].flatMap((name) => Object.entries(loadContent(name))
  .filter(([key]) => key.endsWith('_SECTIONS'))
  .flatMap(([, value]) => value));

const { WHOLE_NUMBERS_SECTIONS } = loadContent('wholeNumbersPathwayContent');
const { wholeNumbersPathwayPractice } = loadContent('wholeNumbersPathwayPractice');
sections.push(...WHOLE_NUMBERS_SECTIONS.map((section) => ({
  ...section,
  application: wholeNumbersPathwayPractice[section.id]?.application,
})));

const coverage = new Map();
for (const section of sections) {
  for (const code of new Set([section.skillCode, ...(section.aliasSkillCodes ?? [])])) {
    const current = coverage.get(code) ?? { sections: 0, examples: 0, application: 0, visual: false };
    coverage.set(code, {
      sections: current.sections + 1,
      examples: current.examples + section.examples.length + (section.extensionExamples?.length ?? 0),
      application: current.application + Number(Boolean(section.application))
        + Number(Boolean(section.instruction)) + Number(Boolean(section.practicalActivity)),
      visual: current.visual || Boolean(section.visual),
    });
  }
}

const rows = [...coverage.keys()].sort().map((code) => (
  '  ' + JSON.stringify(code) + ': ' + JSON.stringify(coverage.get(code))
));
const output = '{\n' + rows.join(',\n') + '\n}\n';

if (process.argv.includes('--check')) {
  const current = fs.existsSync(outputPath) && fs.readFileSync(outputPath, 'utf8').replace(/\r\n/g, '\n');
  if (current !== output) {
    console.error('Run node scripts/generate-grade9-pathway-coverage.cjs to update the dashboard coverage summary.');
    process.exitCode = 1;
  }
} else {
  fs.writeFileSync(outputPath, output);
}
