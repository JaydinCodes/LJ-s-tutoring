# PR 0 visual baseline and checks

**Baseline for the working copy at `1385ada`, 20 December 2026.** Images are local Chromium viewport captures. Portal account and dashboard data come from the development-only E2E fixtures. The general dashboard fixture is Grade 11. The Whole Numbers fixture supplies the Grade 9 topic and approved parent lesson through intercepted RPCs. These illustrate different test scenarios. The standalone reference runs entirely from the supplied HTML file.

## Compare the screens

| Surface | Desktop · 1440 × 900 | Tablet · 768 × 1024 | Phone · 390 × 844 |
| --- | --- | --- | --- |
| Login | [Desktop](screenshots/portal-login-1440.jpg) | [Tablet](screenshots/portal-login-768.jpg) | [Phone](screenshots/portal-login-390.jpg) |
| Student home | [Desktop](screenshots/portal-home-1440.jpg) | [Tablet](screenshots/portal-home-768.jpg) | [Phone](screenshots/portal-home-390.jpg) |
| Assignment list | [Desktop](screenshots/portal-assignments-1440.jpg) | [Tablet](screenshots/portal-assignments-768.jpg) | [Phone](screenshots/portal-assignments-390.jpg) |
| HCF guided reveal · scrolled to the final tree step | [Desktop](screenshots/portal-hcf-guided-1440.jpg) | [Tablet](screenshots/portal-hcf-guided-768.jpg) | [Phone](screenshots/portal-hcf-guided-390.jpg) |

| Additional state | Evidence |
| --- | --- |
| Prototype | [Split login](screenshots/reference-login-1440.jpg) · [HCF Discover and goal panel](screenshots/reference-lesson-1440.jpg) |
| Account failures | [Invalid fixture credentials](screenshots/portal-login-error-390.jpg) · [Student opening a tutor route](screenshots/portal-role-denied-390.jpg) |
| Absent or unavailable content | [Empty assignments](screenshots/portal-assignments-empty-390.jpg) · [Closed Community](screenshots/portal-community-unavailable-390.jpg) |

The capture browser blocked requests outside the Vite origin, allowed the local reference file and blocked service workers. External fonts could therefore fall back. No real Supabase endpoint or student session supplied the images. The HCF screenshot shows the preview at its actual route. The environment variable enables it only in development or staging mode. These are before images. PR 1 should compare account and shell states at the same widths.

## Results

| Check run | Result |
| --- | --- |
| `npm run typecheck:react` | Passed. |
| `npm run lint:react` | Passed with the configured zero-warning limit. |
| `npm run build:react -- --outDir <fresh temp directory>` | Passed in 20.73s, placeholder Supabase configuration, preview and mock auth off. Used a fresh output path to protect existing build artifacts. The build emitted a separate RenderedEquation chunk (51.13 kB gzip). This covers the Vite React build only. |
| Targeted Node tests, eight files listed below | **27 passed, 0 failed**. Includes five-skill mapping, 19 sections, authored MathML parsing, studio calculations, results routes, assignment detail, career save queue, settings and auth/onboarding contracts. Includes source-contract tests. |
| Targeted Playwright tests, six cases | **5 passed, 1 failed** on the final mock-only run. Passed mobile list→detail, empty/submitted-only lists, baseline and endline session save/resume/submit with rendered question math, and mobile HCF discovery, tree reveal/restart, invalid/valid practice and Apply. |
| Desktop assignments regression | Reproduced twice. `tests/e2e-react/student-smart-task-queue.spec.ts:32` expects a visible **Posted** column. The rendered desktop list and `StudentAssignmentsRoute.tsx` have five columns: Assignment Title, Status, Due Date, Submitted Date and Grade. The test stops before its desktop detail assertions. Resolve the intended column contract in PR 3. The mobile detail assertions passed. |
| Additional browser checks | Signed-out settings redirected to login, invalid credentials showed an error, valid fixture login returned to settings, dark preference survived reload, student→tutor access produced the denied state. At 390px, Enter opened More and Escape closed it and restored focus to the trigger. Login, home and assignments had document width equal to viewport at 390, 768 and 1440px. HCF mobile overflow assertion passed. |

**Fixture setup observations.** The first run used a dummy API on a different loopback port. The dev CSP permits specific loopback origins. The two assessment cases and the HCF case could not load their fixture data. Pointing the mock API at the **same origin as the disposable Vite server** allowed the tests to intercept the RPCs, and all three passed. One capture retry also timed out waiting for the browser load event. A direct capture of the HCF route after DOM readiness produced the three lesson images. No application code, security policy or tests were altered to obtain these results.

**Verification limits.** No database resets, live enrolment reads, hosted account operations, uploads, reports, messages, marking or releases were performed. Mocked session resume and theme reload do not establish hosted persistence or tenant isolation. Full unit suite, static assembly/production rewrites, RLS integration, real private Storage, tutor release→student results, authenticated onboarding completion, all-role smoke, complete historical notation, measured contrast, assistive technology, 200% zoom, touch hardware, Lighthouse and production asset-budget gates remain unverified in PR 0.

## Local reproduction

From the repository root, use the existing install (Node 24.19.0 / npm 11.17.0 for this run). The following PowerShell commands use fresh temporary outputs and a dedicated mock Vite process. Select a free port for the browser suite. The Supabase URL below deliberately resolves to the frontend fixture server.

```powershell
npm run typecheck:react
npm run lint:react
$unitFiles = @(
  'whole-numbers-pathway', 'whole-numbers-studio', 'student-results-routes',
  'student-resources-settings', 'career-profile-save-queue', 'student-assignment-detail',
  'temporary-student-password', 'transactional-onboarding-rate-limit'
) | ForEach-Object { "tests/frontend/$_.test.cjs" }
node --test @unitFiles

$env:REACT_E2E_PORT = '54174'
$env:REACT_E2E_BASE_URL = "http://127.0.0.1:$env:REACT_E2E_PORT"
$env:VITE_SUPABASE_URL = $env:REACT_E2E_BASE_URL
$env:VITE_SUPABASE_ANON_KEY = 'pr0-public-placeholder'
$env:VITE_E2E_AUTH_MOCK = 'false'
$env:VITE_WHOLE_NUMBERS_PATHWAY = 'false'
$buildDir = Join-Path $env:TEMP ('lj-pr0-build-' + [guid]::NewGuid())
npm run build:react -- --outDir $buildDir

$env:VITE_WHOLE_NUMBERS_PATHWAY = 'true'
$env:PLAYWRIGHT_NO_VIDEO = 'true'
$outputDir = Join-Path $env:TEMP ('lj-pr0-e2e-' + [guid]::NewGuid())
$cases = 'HCF snack packs|uses the existing assessment session|desktop LMS|mobile retains|empty and submitted-only'
npm run test:e2e -- tests/e2e-react/student-smart-task-queue.spec.ts tests/e2e-react/whole-numbers-pathway.spec.ts --grep $cases --reporter=list --workers=1 --output $outputDir
```

Playwright’s React config starts Vite with its development auth fixture and the environment above. The assignment suite signs in through the form. The Whole Numbers suite provides its fictional topic, assessment and session responses in `useWholeNumbersPathway`. The standalone HCF screen by itself needs those topic responses to render. Open the linked JPEGs for immediate review. [Test configuration](../../../playwright.react.config.ts) · [Assignment fixtures](../../../tests/e2e-react/student-smart-task-queue.spec.ts) · [Lesson fixtures](../../../tests/e2e-react/whole-numbers-pathway.spec.ts)
