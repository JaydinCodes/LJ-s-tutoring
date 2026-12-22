# Browser & Sandbox Checks for Combined RC 2

Run from the RC 2 worktree root (`C:\Users\jmorrison\projects\LJ-s-tutoring-rc2`) in PowerShell with no production credentials in the environment.

## 1. Combined Student Portal + Moodle Sandbox + Accessibility (Chromium)

```powershell
$env:REACT_E2E_PORT='56620'
$env:REACT_E2E_BASE_URL='http://127.0.0.1:56620'
$env:VITE_SUPABASE_URL=$env:REACT_E2E_BASE_URL
$env:VITE_SUPABASE_ANON_KEY='local-fixture-only'
$env:PLAYWRIGHT_NO_VIDEO='true'
$env:VITE_WHOLE_NUMBERS_PATHWAY='true'
$env:VITE_MOODLE_ATP_SANDBOX='true'

npx.cmd --no-install playwright test -c playwright.react.config.ts --browser=chromium --workers=1 --reporter=list `
  moodle-full-integration.spec.ts `
  grade9-thinking.spec.ts `
  moodle-gradebook-progress.spec.ts `
  whole-numbers-pathway.spec.ts `
  student-studio-review.spec.ts `
  student-record.spec.ts `
  --grep-invert 'regular learner routing excludes'
```

## 2. Cross-Engine Verification (Firefox & WebKit)

```powershell
foreach ($engine in @('firefox','webkit')) {
  npx.cmd --no-install playwright test -c playwright.react.config.ts --browser=$engine --workers=1 --timeout=150000 --reporter=list `
    grade9-thinking.spec.ts student-studio-review.spec.ts `
    --grep 'Apply stage scaffolds|skip the student navigation'
}
```

## 3. Production-Default Mode (Draft Pathway & Moodle Sandbox Disabled)

```powershell
$env:REACT_E2E_PORT='56622'
$env:REACT_E2E_BASE_URL='http://127.0.0.1:56622'
$env:VITE_SUPABASE_URL=$env:REACT_E2E_BASE_URL
$env:VITE_WHOLE_NUMBERS_PATHWAY='false'
$env:VITE_MOODLE_ATP_SANDBOX='false'

npx.cmd --no-install playwright test -c playwright.react.config.ts --browser=chromium --workers=1 --timeout=120000 --reporter=list `
  whole-numbers-pathway.spec.ts --grep 'regular learner routing excludes'
```

## 4. Isolated Live Docker Moodle 5.3.2 + Supabase 153-Migration Proof

```powershell
docker run --rm -v "${PWD}/tests/integration/moodle/moodle:/fixture:ro" moodlehq/moodle-php-apache:8.3 sh -c "php -l /fixture/fixture.php && php -l /fixture/install.php && php -l /fixture/config.php"
docker run --rm -v "${PWD}/tests/integration/moodle/supabase/functions/moodle-courses:/fn:ro" denoland/deno:2.5.4 sh -c "deno check --no-lock --node-modules-dir=none /fn/index.ts && deno lint /fn/courses.mts /fn/index.ts"
node tests/integration/moodle/run.mjs C:/Users/jmorrison/AppData/Local/Temp/moodle-5.3.2.tgz
```
