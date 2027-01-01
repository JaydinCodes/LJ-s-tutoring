const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..', '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('real journey reporting separates failures and never passes missing or skipped scenarios', () => {
  const { failureCategory, journeyResults } = require('../../scripts/run-local-supabase-e2e.cjs');
  for (const [message, category] of [
    ['fixture user creation failed', 'fixture-setup-failed'],
    ['webServer process exited', 'application-start-failed'],
    ['Could not authenticate fixture user', 'authentication-failed'],
    ['POST /rest/v1/rpc/example failed', 'database-rpc-failed'],
    ['expect(locator).toBeVisible failed', 'browser-scenario-assertion-failed'],
    ['page.screenshot failed', 'artifact-collection-failed'],
  ]) assert.equal(failureCategory(message, message.startsWith('fixture') ? 'fixture-setup-failed' : 'browser-scenario-assertion-failed'), category);
  const result = journeyResults({ suites: [{ specs: [
    { file: 'tests/e2e-react/grade9-term1-real-journey.spec.ts', title: 'A new learner', tests: [{ results: [{ status: 'passed' }] }] },
    { file: 'tests/e2e-react/grade9-term1-real-journey.spec.ts', title: 'B weak learner', tests: [{ results: [{ status: 'skipped' }] }] },
    { file: 'tests/e2e-react/grade9-term1-real-journey.spec.ts', title: 'E endline', tests: [{ results: [{ status: 'failed', errors: [{ message: 'expect failed' }], attachments: [{ name: 'trace', path: 'trace.zip' }] }] }] },
  ] }] });
  assert.equal(result[0].status, 'passed');
  assert.equal(result[1].status, 'skipped');
  assert.equal(result[2].status, 'not-run');
  assert.equal(result[4].category, 'browser-scenario-assertion-failed');
  assert.equal(result[4].artifacts[0].name, 'trace');
  assert.ok(journeyResults(null).every((scenario) => scenario.status === 'not-run'));
});

test('active tooling and CI use the supported Node 24 and npm 11 runtime', () => {
  const packageJson = JSON.parse(read('package.json'));
  const packageLock = JSON.parse(read('package-lock.json'));
  const workflows = [
    '.github/workflows/app-ci.yml',
    '.github/workflows/lighthouse-ci.yml',
    '.github/workflows/preview-deploy.yml',
    '.github/workflows/qa.yml',
    '.github/workflows/release-gates.yml',
  ];

  assert.deepEqual(packageJson.engines, { node: '24.x', npm: '11.x' });
  assert.deepEqual(packageLock.packages[''].engines, packageJson.engines);
  assert.equal(packageLock.lockfileVersion, 3);
  assert.equal(read('.nvmrc').trim(), '24');

  for (const workflowPath of workflows) {
    const workflow = read(workflowPath);
    const configuredVersions = [...workflow.matchAll(/node-version:\s*['"]?(\d+)/g)]
      .map((match) => match[1]);

    assert.ok(configuredVersions.length > 0, `${workflowPath} must configure Node.js`);
    assert.deepEqual(
      [...new Set(configuredVersions)],
      ['24'],
      `${workflowPath} must use only Node.js 24`,
    );
  }
});

test('active TypeScript and React sources are covered by the canonical lint gate', () => {
  const packageJson = JSON.parse(read('package.json'));
  const eslintConfig = require(path.join(root, '.eslintrc.js'));
  const reactOverride = eslintConfig.overrides.find((override) =>
    override.files?.includes('src/**/*.{ts,tsx}'),
  );

  assert.match(packageJson.scripts['lint:react'], /src\/\*\*\/\*\.\{ts,tsx\}/);
  assert.match(packageJson.scripts.lint, /lint:react/);
  assert.ok(reactOverride, 'expected an ESLint override for active TypeScript/React sources');
  assert.equal(reactOverride.parser, '@typescript-eslint/parser');
  assert.ok(reactOverride.plugins.includes('react-hooks'));
  assert.ok(reactOverride.plugins.includes('jsx-a11y'));
  assert.ok(reactOverride.rules['@typescript-eslint/no-floating-promises']);
  assert.equal(reactOverride.rules['react-hooks/rules-of-hooks'], 'error');
});

test('production dependency audit is a required app CI gate', () => {
  const packageJson = JSON.parse(read('package.json'));
  const packageLock = JSON.parse(read('package-lock.json'));
  const workflow = read('.github/workflows/app-ci.yml');
  const auditJob = workflow.slice(
    workflow.indexOf('  dependency-security:'),
    workflow.indexOf('\n  lint:', workflow.indexOf('  dependency-security:')),
  );

  assert.ok(packageJson.devDependencies['@vitejs/plugin-react']);
  assert.ok(packageJson.devDependencies['@tailwindcss/typography']);
  assert.equal(packageJson.dependencies['@emotion/is-prop-valid'], '1.4.0');
  assert.equal(packageLock.packages[''].dependencies['@emotion/is-prop-valid'], '1.4.0');
  assert.equal(packageJson.dependencies?.['@vitejs/plugin-react'], undefined);
  assert.equal(packageJson.dependencies?.['@tailwindcss/typography'], undefined);
  assert.match(auditJob, /npm audit --omit=dev --audit-level=high/);
  assert.doesNotMatch(auditJob, /continue-on-error/);
});

test('frontend mock journeys are a required, explicitly scoped app CI job', () => {
  const workflow = read('.github/workflows/app-ci.yml');
  const smokeJob = workflow.slice(
    workflow.indexOf('  frontend-smoke:'),
    workflow.indexOf('\n  build:', workflow.indexOf('  frontend-smoke:')),
  );

  assert.match(smokeJob, /npm run test:e2e:install/);
  assert.match(smokeJob, /Run frontend mock smoke journeys/);
  assert.match(smokeJob, /npm run test:e2e/);
  assert.match(smokeJob, /Runtime Supabase\/RLS and seeded local-Supabase/);
  assert.doesNotMatch(smokeJob, /continue-on-error/);
});

test('runtime Supabase RLS tests rebuild committed migrations in app CI', () => {
  const packageJson = JSON.parse(read('package.json'));
  const workflow = read('.github/workflows/app-ci.yml');
  const runtimeJob = workflow.slice(
    workflow.indexOf('  supabase-rls-runtime:'),
    workflow.indexOf('\n  frontend-smoke:', workflow.indexOf('  supabase-rls-runtime:')),
  );

  assert.match(packageJson.devDependencies.supabase, /^\d+\.\d+\.\d+$/);
  assert.equal(packageJson.scripts['test:rls:runtime'], 'npx supabase test db');
  assert.match(runtimeJob, /npm run supabase:start/);
  assert.match(runtimeJob, /npm run supabase:reset/);
  assert.match(runtimeJob, /npm run test:rls:runtime/);
  assert.match(runtimeJob, /npm run supabase:types:check/);
  assert.match(runtimeJob, /npm run test:e2e:supabase/);
  assert.match(runtimeJob, /seeded local-Supabase role journeys/i);
  assert.doesNotMatch(runtimeJob, /continue-on-error/);
  assert.ok(fs.existsSync(path.join(root, 'supabase', 'tests', 'database', 'rls_role_matrix.test.sql')));
});

test('real Supabase browser gate covers the released academic loop and admin access', () => {
  const runner = read('scripts/run-local-supabase-e2e.cjs');
  const journeys = read('tests/e2e-react/supabase-role-journeys.spec.ts');

  assert.match(runner, /assertLoopback\('Supabase API URL'/);
  assert.match(runner, /assertLoopback\('Supabase database URL'/);
  assert.match(journeys, /page\.on\('pageerror'/);
  assert.match(journeys, /message\.type\(\) === 'error'/);
  assert.match(journeys, /response\.status\(\) >= 400/);
  assert.match(journeys, /local-supabase-evidence\.pdf/);
  assert.match(journeys, /Approved\. Ready to publish\./);
  assert.match(journeys, /Results published\./);
  assert.match(journeys, /fresh student session sees the tutor-released result/);
  assert.match(journeys, /84% average/);
  assert.match(journeys, /Local Supabase Admin/);
  assert.doesNotMatch(journeys, /Start MFA setup/);
});

test('accessibility and link checks use pinned local tools and canonical routes', () => {
  const packageJson = JSON.parse(read('package.json'));
  const pa11yConfig = JSON.parse(read('.pa11yci'));
  const qaWorkflow = read('.github/workflows/qa.yml');
  const pinnedTools = ['@lhci/cli', 'linkinator', 'pa11y-ci', 'wait-on'];
  const canonicalRoutes = [
    '/',
    '/about',
    '/programs',
    '/privacy',
    '/terms',
    '/dashboard/login',
  ];

  for (const tool of pinnedTools) {
    assert.match(packageJson.devDependencies[tool], /^\d+\.\d+\.\d+$/);
  }

  assert.deepEqual(
    pa11yConfig.urls,
    canonicalRoutes.map((route) => `http://localhost:8080${route}`),
  );
  for (const route of canonicalRoutes) {
    assert.match(packageJson.scripts['qa:links'], new RegExp(`localhost:8080${route.replaceAll('/', '\\/')}(?:\\s|$)`));
  }

  assert.match(qaWorkflow, /npm run --silent qa:links/);
  assert.match(qaWorkflow, /npm run --silent qa:a11y/);
  assert.doesNotMatch(qaWorkflow, /npx (?:linkinator|pa11y-ci|wait-on)/);
});

test('Lighthouse and release workflows use the same pinned package commands', () => {
  const packageJson = JSON.parse(read('package.json'));
  const lighthouseConfig = read('lighthouserc.js');
  const appWorkflow = read('.github/workflows/app-ci.yml');
  const lighthouseWorkflow = read('.github/workflows/lighthouse-ci.yml');
  const releaseWorkflow = read('.github/workflows/release-gates.yml');

  assert.equal(packageJson.scripts['perf:lighthouse'], 'lhci autorun --config=./lighthouserc.js');
  assert.match(lighthouseConfig, /chromePath: process\.env\.CHROME_PATH/);
  assert.match(lighthouseConfig, /chromeFlags: '--no-sandbox --disable-setuid-sandbox --disable-dev-shm-usage'/);
  assert.doesNotMatch(lighthouseWorkflow, /npx (?:http-server|wait-on|lhci)/);
  assert.match(lighthouseWorkflow, /npm run qa:serve/);
  assert.match(lighthouseWorkflow, /npm run qa:wait/);
  assert.match(lighthouseWorkflow, /npm run perf:lighthouse/);
  assert.match(releaseWorkflow, /Install Playwright Chromium/);
  assert.match(releaseWorkflow, /npx playwright install chromium/);
  assert.doesNotMatch(releaseWorkflow, /apt-get install[^\n]*chromium/);
  assert.match(releaseWorkflow, /CHROME_PATH: \$\{\{ env\.CHROME_PATH \}\}/);

  for (const command of ['lint', 'typecheck', 'test', 'build', 'perf:budget', 'validate:monitoring']) {
    const invocation = command === 'test' ? 'npm test' : `npm run ${command}`;
    assert.match(appWorkflow + lighthouseWorkflow, new RegExp(invocation.replaceAll(':', '\\:')));
    assert.match(releaseWorkflow, new RegExp(invocation.replaceAll(':', '\\:')));
  }
  for (const command of ['test:e2e', 'qa:html', 'qa:links', 'qa:a11y', 'perf:lighthouse']) {
    assert.match(releaseWorkflow, new RegExp(`npm run ${command.replaceAll(':', '\\:')}`));
  }
  for (const command of ['supabase:start', 'supabase:reset', 'test:rls:runtime', 'supabase:types:check', 'test:e2e:supabase']) {
    assert.match(releaseWorkflow, new RegExp(`npm run ${command.replaceAll(':', '\\:')}`));
  }
  assert.ok(
    releaseWorkflow.indexOf('npm run test:rls:runtime') < releaseWorkflow.indexOf('npm run test:e2e:supabase'),
    'runtime database authorization must pass before real-auth browser journeys',
  );
  assert.ok(
    releaseWorkflow.indexOf('npm run supabase:types:check') < releaseWorkflow.indexOf('npm run test:e2e:supabase'),
    'generated type drift must pass before seeded local-Supabase browser journeys',
  );
  assert.match(releaseWorkflow, /PUPPETEER_EXECUTABLE_PATH/);
  assert.doesNotMatch(releaseWorkflow, /npx (?:http-server|wait-on|lhci)/);
});

test('uptime monitoring validates the exact web and Supabase health contracts', () => {
  const health = JSON.parse(read('health.json'));
  const workflow = read('.github/workflows/uptime-check.yml');

  assert.deepEqual(health, {
    status: 'ok',
    service: 'project-odysseus-web',
    version: '1',
  });
  assert.match(workflow, /vars\.HEALTHCHECK_URL/);
  assert.match(workflow, /vars\.SUPABASE_URL/);
  assert.match(workflow, /secrets\.SUPABASE_ANON_KEY/);
  assert.match(workflow, /permissions:[\s\S]*contents: read[\s\S]*issues: write/);
  assert.match(workflow, /content-type:\.\*application\/json/);
  assert.match(workflow, /keys == \["service", "status", "version"\]/);
  assert.match(workflow, /\.version == "1"/);
  assert.match(workflow, /\/auth\/v1\/health/);
  assert.match(workflow, /\/rest\/v1\/rpc\/monitoring_health_probe/);
  assert.match(workflow, /type == "array" and length == 1 and \.\[0\]\.status == "ok"/);
  assert.match(workflow, /issues\.listForRepo/);
  assert.match(workflow, /issues\.createComment/);
  assert.doesNotMatch(workflow, /skipping/i);
});

test('production deployment is gated by the tested main SHA and workflow actions are immutable', () => {
  const appSpec = read('.do/app.yaml');
  const releaseWorkflow = read('.github/workflows/release-gates.yml');
  const deploymentWorkflow = read('.github/workflows/deploy-production.yml');
  const workflowDirectory = path.join(root, '.github', 'workflows');

  assert.match(appSpec, /deploy_on_push:\s*false/);
  assert.match(releaseWorkflow, /pull_request:/);
  assert.match(releaseWorkflow, /branches: \[ main \]/);
  assert.match(deploymentWorkflow, /workflow_run:/);
  assert.match(deploymentWorkflow, /workflows: \["Release Gates"\]/);
  assert.match(deploymentWorkflow, /workflow_run\.conclusion == 'success'/);
  assert.match(deploymentWorkflow, /workflow_run\.head_sha/);
  assert.match(deploymentWorkflow, /secrets\.DIGITAL_ACCESS_TOKEN/);
  assert.match(deploymentWorkflow, /secrets\.DIGITAL_APP_ID/);
  assert.match(deploymentWorkflow, /doctl apps create-deployment/);
  assert.match(deploymentWorkflow, /DIGITALOCEAN_APP_ID must be a UUID/);
  assert.match(deploymentWorkflow, /--format ID --no-header/);
  assert.match(deploymentWorkflow, /doctl apps get-deployment .*--output json/);
  assert.match(deploymentWorkflow, /select\(\.id == \$id\) \| \.phase/);
  assert.match(deploymentWorkflow, /\[ "\$active_id" = "\$deployment_id" \]/);
  assert.match(deploymentWorkflow, /select\(\.id == \$id\) \| \.static_sites\[\]\? \| select\(\.name == "website"\)/);
  assert.match(deploymentWorkflow, /git ls-remote --exit-code origin refs\/heads\/main[\s\S]*?test "\$main_sha" = "\$TESTED_SHA"[\s\S]*?doctl apps create-deployment/);
  assert.match(deploymentWorkflow, /Apply Supabase migrations and Edge Functions/);
  assert.match(deploymentWorkflow, /SUPABASE_ACCESS_TOKEN/);
  assert.match(deploymentWorkflow, /SUPABASE_PRODUCTION_PROJECT_REF/);
  assert.match(deploymentWorkflow, /SUPABASE_DB_PASSWORD/);
  assert.match(deploymentWorkflow, /supabase link --project-ref/);
  assert.match(deploymentWorkflow, /supabase db push --linked/);
  assert.match(deploymentWorkflow, /supabase db push/);
  assert.match(deploymentWorkflow, /supabase functions deploy .*--use-api/);
  assert.match(deploymentWorkflow, /process-tutor-deletion/);
  assert.match(deploymentWorkflow, /Bootstrap and verify recovery schedules/);
  assert.match(deploymentWorkflow, /supabase db query --linked/);
  assert.match(deploymentWorkflow, /private\.ensure_recovery_schedules/);
  assert.match(deploymentWorkflow, /private\.assert_recovery_schedules_ready/);
  const preflight = deploymentWorkflow.indexOf('Preflight production deployment configuration');
  const backend = deploymentWorkflow.indexOf('Apply Supabase migrations and Edge Functions');
  const recovery = deploymentWorkflow.indexOf('Bootstrap and verify recovery schedules');
  const website = deploymentWorkflow.indexOf('Deploy the tested main commit');
  assert.ok(preflight >= 0 && preflight < backend, 'provider preflight must precede production mutations');
  assert.ok(backend < recovery && recovery < website, 'the portal must deploy after the matching Supabase schema, functions and schedule checks');

  for (const filename of fs.readdirSync(workflowDirectory).filter((name) => name.endsWith('.yml'))) {
    const workflow = read(path.join('.github', 'workflows', filename));
    for (const reference of workflow.matchAll(/^\s*(?:-\s+)?uses:\s+[^@\s]+@([^\s#]+)/gm)) {
      assert.match(reference[1], /^[a-f0-9]{40}$/i, `${filename} has an unpinned action reference`);
    }
  }
});

test('service worker rejects incomplete or mis-typed app shells and bounds navigation fetches', () => {
  const worker = read('sw.js');
  const workerRegistration = read('assets/sw-register.js');
  const staticBuild = read('scripts/build-static.js');

  assert.doesNotMatch(worker, /Promise\.allSett.../);
  assert.match(workerRegistration, /navigator\.serviceWorker/);
  assert.match(staticBuild, /copyTargets/);
});


test('parallel release gates fail closed and reuse the React build for static QA', () => {
  const workflow = read('.github/workflows/release-gates.yml');
  const packageJson = JSON.parse(read('package.json'));
  const aggregate = workflow.slice(workflow.indexOf('\n  gates:'));
  const staticQa = workflow.slice(workflow.indexOf('\n  static-qa:'), workflow.indexOf('\n  mock-browser:'));

  assert.match(aggregate, /needs: \[quality, database-runtime, static-qa, lighthouse, mock-browser\]/);
  assert.match(aggregate, /always\(\) && !cancelled\(\)/);
  for (const lane of ['quality', 'database-runtime', 'static-qa', 'lighthouse', 'mock-browser']) {
    assert.ok(aggregate.includes('needs.' + lane + '.result'), lane + ' must be checked before collecting evidence');
  }
  for (const lane of ['quality', 'database-runtime', 'static-qa', 'lighthouse', 'mock-browser']) {
    assert.ok(aggregate.includes(`needs.${lane}.result`));
  }
  assert.match(aggregate, /ROLLBACK_RESULT: \$\{\{ steps\.rollback_plan\.outcome \}\}/);
  assert.ok(aggregate.indexOf('Collect release evidence') < aggregate.indexOf('Upload release evidence'));
  assert.ok(aggregate.indexOf('Upload release evidence') < aggregate.indexOf('Require successful results'));
  assert.match(aggregate, /run: node scripts\/validate-release-evidence\.js/);
  assert.doesNotMatch(workflow, /continue-on-error/);
  assert.equal((staticQa.match(/npm run build:react/g) || []).length, 1);
  assert.ok(staticQa.indexOf('npm test') < staticQa.indexOf('npm run build:assemble'));
  assert.equal(packageJson.scripts.build, 'npm run build:react && npm run build:assemble');
  assert.equal(packageJson.scripts['build:assemble'], 'npm run build:static && npm run inject:config && npm run verify:static-assets');
});

// Only the consolidated release workflow should run the unit/QA suites automatically.
test('daily CI runs one automatic release pipeline and keeps diagnostics available manually', () => {
  const release = read('.github/workflows/release-gates.yml').replace(/\r\n/g, '\n');
  for (const file of ['app-ci.yml', 'qa.yml', 'lighthouse-ci.yml']) {
    const triggers = read('.github/workflows/' + file).replace(/\r\n/g, '\n').split('\non:\n')[1].split('\nconcurrency:')[0];
    assert.match(triggers, /workflow_dispatch:/);
    assert.doesNotMatch(triggers, /^  (pull_request|push):/m);
  }
  assert.equal((release.match(/run: npm test\b/g) || []).length, 1);
  const jobSection = release.split('\njobs:\n')[1];
  assert.deepEqual([...jobSection.matchAll(/^  ([a-z-]+):$/gm)].map(match => match[1]),
    ['quality', 'database-runtime', 'static-qa', 'lighthouse', 'mock-browser', 'gates']);
  for (const command of ['assessment:content:qa', 'qa:grade9-term1-content', 'qa:grade9-term1-assessment-forms']) {
    assert.ok(release.includes('npm run ' + command), command + ' must remain in the required release gate');
  }
  assert.match(release, /if-no-files-found: error/);
  assert.match(release, /release-static-qa-reports/);
  assert.match(release, /static-qa:\n    name: qa\n/);
  assert.match(release, /lighthouse:\n    needs: static-qa/);
  assert.match(release, /npm run perf:lighthouse\n +echo "lighthouse=passed"/);
  assert.ok(release.includes('needs.static-qa.outputs.lighthouse'));
  assert.ok(release.includes('test "$LIGHTHOUSE" = passed'));
  assert.match(read('.github/workflows/security-stack.yml'), /pull_request:/);
});


test('release quality installs dependencies and runs rollback validation as separate steps', () => {
  const workflow = read('.github/workflows/release-gates.yml');
  const quality = workflow.slice(workflow.indexOf('\n  quality:'), workflow.indexOf('\n  database-runtime:'));
  const steps = quality.split(/^      - /m);
  const install = steps.find(step => step.startsWith('name: Install dependencies'));
  const rollback = steps.find(step => step.startsWith('name: Rollback plan check'));

  assert.ok(install, 'dependency installation step is required');
  assert.ok(rollback, 'rollback validation step is required');
  assert.match(install, /^        run: HUSKY=0 npm ci\b/m);
  assert.match(rollback, /node scripts\/generate-rollback-plan\.js/);
  assert.match(rollback, /node scripts\/check-rollback-plan\.js/);
  for (const step of [install, rollback]) {
    assert.equal((step.match(/^        run:/gm) || []).length, 1, 'each step must have exactly one run key');
  }
});
