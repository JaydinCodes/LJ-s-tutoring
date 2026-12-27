const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const temml = require('temml');

const directory = process.argv[2];
if (!directory) throw new Error('Supply the private worksheet export directory.');
const target = fs.realpathSync(directory);
const repository = fs.realpathSync(path.join(__dirname, '..'));
const relative = path.relative(repository, target);
if (!relative || (!path.isAbsolute(relative) && !relative.startsWith(`..${path.sep}`))) {
  throw new Error('Write the release package outside the repository.');
}

const read = (filename) => JSON.parse(fs.readFileSync(path.join(target, filename), 'utf8'));
const report = read('worksheet-release-audit.json');
const candidates = read('questions-only.json');
if (!Array.isArray(candidates) || report.included !== candidates.length || !/^[a-f0-9]{64}$/.test(report.sourceSnapshot)) {
  throw new Error('The worksheet export does not match its audit.');
}

const rejected = [];
const questions = candidates.filter((record) => {
  try {
    const fragments = [...record.prompt.matchAll(/\\\((.*?)\\\)/g)];
    if ((record.prompt.match(/\\[()]/g) ?? []).length !== fragments.length * 2) throw new Error('Unpaired math');
    for (const fragment of fragments) temml.renderToString(fragment[1], { throwOnError: true });
    return true;
  } catch {
    rejected.push(record.recordId);
    return false;
  }
});
if (!questions.length) throw new Error('No worksheet prompts passed the notation check.');
const payload = gzipSync(JSON.stringify({ snapshot: report.sourceSnapshot, questions }), { level: 9 }).toString('base64');
const midpoint = Math.ceil(payload.length / 2);
if (midpoint > 48_000) throw new Error('The private worksheet package exceeds the deployment secret limits.');
fs.writeFileSync(path.join(target, 'release-01.secret'), payload.slice(0, midpoint));
fs.writeFileSync(path.join(target, 'release-02.secret'), payload.slice(midpoint));
fs.writeFileSync(path.join(target, 'worksheet-package-audit.json'), JSON.stringify({ included: questions.length, rejectedMath: rejected }, null, 2));
console.log(`Notation checked for ${candidates.length} prompts. Packaged ${questions.length}. Held ${rejected.length} for math rendering.`);
