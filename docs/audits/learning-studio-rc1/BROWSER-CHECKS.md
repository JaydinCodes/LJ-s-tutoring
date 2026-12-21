# Browser checks for the local release candidate

Run the commands in PowerShell from the candidate root with the lockfile dependencies installed. Use a clean shell without production credentials. The tests use fictional accounts and fixture responses. No Supabase service role is needed for these browser checks.

## Student portal

Use a free loopback port each time the preview flag changes. Playwright may reuse an existing Vite server when running outside CI. Close a prior test server before changing its mode. The keyboard test covers the skip link, page focus, title and Escape from More.

```powershell
$env:REACT_E2E_BASE_URL='http://127.0.0.1:56389'
$env:REACT_E2E_PORT='56389'
$env:VITE_SUPABASE_URL=$env:REACT_E2E_BASE_URL
$env:VITE_SUPABASE_ANON_KEY='local-fixture-only'
$env:VITE_E2E_AUTH_PASSWORD=[guid]::NewGuid().ToString()
$env:PLAYWRIGHT_NO_VIDEO='true'
$env:VITE_WHOLE_NUMBERS_PATHWAY='true'

node_modules\.bin\playwright.cmd test --config playwright.react.config.ts --browser=chromium student-studio-review.spec.ts whole-numbers-pathway.spec.ts student-record.spec.ts student-smart-task-queue.spec.ts student-careers-phase3.spec.ts student-discovery.spec.ts learning-studio-shell.spec.ts role-shell-contrast.spec.ts --grep 'student-studio-review|whole-numbers-pathway|student-record|student-smart-task-queue|student-careers-phase3|student-discovery|branded login|desktop light shared surfaces|mobile dark shared surfaces' --grep-invert 'regular learner routing excludes' --workers=2 --output test-results/rc1-chrome --reporter=list
node_modules\.bin\playwright.cmd test --config playwright.react.config.ts --browser=chromium student-discovery.spec.ts student-record.spec.ts --grep 'career save rollback|notification read actions|marks, subjects' --workers=1 --output test-results/rc1-repeat --reporter=list
foreach ($engine in @('firefox','webkit')) {
  node_modules\.bin\playwright.cmd test --config playwright.react.config.ts --browser=$engine whole-numbers-pathway.spec.ts student-studio-review.spec.ts --grep 'HCF snack packs|uses the existing assessment session|skip the student navigation|accessibility .* guided' --workers=1 --timeout=150000 --output "test-results/rc1-$engine" --reporter=list
}

$env:REACT_E2E_BASE_URL='http://127.0.0.1:56487'
$env:REACT_E2E_PORT='56487'
$env:VITE_SUPABASE_URL=$env:REACT_E2E_BASE_URL
$env:VITE_WHOLE_NUMBERS_PATHWAY='false'
node_modules\.bin\playwright.cmd test --config playwright.react.config.ts --browser=chromium student-discovery.spec.ts student-record.spec.ts whole-numbers-pathway.spec.ts --grep 'career save rollback|notification read actions|marks, subjects|regular learner routing excludes' --workers=1 --output test-results/rc1-serial --reporter=list
node_modules\.bin\playwright.cmd test --config playwright.react.config.ts --browser=all student-studio-review.spec.ts --grep 'skip the student navigation' --workers=1 --output test-results/rc1-keyboard --reporter=list
```

## Compiled account routes

Use a separate clean terminal and build only the local test distribution. These values intentionally direct the frontend to the test-owned server. Do not publish the output. The compiled checks cover invitation, recovery, password, support and onboarding UI with controlled HTTP responses.

```powershell
$env:ACCOUNT_QA_PORT='54281'
$env:ACCOUNT_QA_STATIC='true'
$env:VITE_SUPABASE_URL='http://127.0.0.1:54281'
$env:VITE_SUPABASE_ANON_KEY='fixture-only'
$env:VITE_WHOLE_NUMBERS_PATHWAY='false'
$env:VITE_E2E_AUTH_MOCK='false'
$env:VITE_PO_DEV_ADMIN_MFA_BYPASS='false'
npm.cmd run build:react
npm.cmd run build:assemble
node_modules\.bin\playwright.cmd test --config playwright.accounts.config.ts --browser=all --workers=1 --timeout=150000 --reporter=list --output test-results/rc1-account-matrix
```
