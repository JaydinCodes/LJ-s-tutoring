# PR 4 · Careers and student services

[Visual review](review.html) · [Careers](review.html#careers-1440) · [My Future Plan](review.html#plan-390) · [Settings](review.html#settings-390) · [Sessions](review.html#sessions-390) · [Reports](review.html#reports-390) · [Progress](review.html#progress-390) · [Interaction states](review.html#states)

**Awaiting visual approval.** The isolated local branch `design/learning-studio-pr4` starts at `e87fbb4`. That checkpoint contains the [approved PR 3 work](../learning-studio-pr3/README.md), verified by file hash in this worktree. PR 4 remains uncommitted. The original checkout and all earlier reviews remain separate.

## What changed

- **Progress** is the single student navigation label and page title. It covers Marks, Skills and School records. The short name fits the phone bar and encompasses all three views. The Results and Progress URLs, grade notifications, direct subject and result links still work. Tutor and administrator labels stay the same.
- **Careers** pairs the catalogue with a shortlist and existing career targets. The optional Compass produces suggestions from learner selections. A subject or mark alone cannot prove admission. The plan keeps institution links, programme comparisons, missing evidence and the existing guidance APS calculation. Odie prompts remain editable until explicitly sent.
- **Settings** shows the signed-in profile, sign-out action, native theme choices and browser reminder preference. An unavailable storage write leaves the previous selection in place and shows a retry message. Themes still follow system changes. No new notification subscription.
- **Sessions** uses the existing safe session summary and assigned tutor data. Tutor support still opens the tutor section. Community remains unavailable and directs students to this support option. There is no private messaging or send action. The notification panel keeps its mark-one and mark-all actions.
- **Reports** leads with the weekly history, opens the selected report with keyboard focus and keeps its learning and class links. Generation and loading use the existing report repository. Overlapping requests are blocked while a report is opening or being generated.

## Routes and files

| Area | Implementation |
| --- | --- |
| Shell and `/dashboard/student/results`, `/dashboard/student/progress` | `src/components/dashboard/DashboardShell.tsx` supplies one student label and exports the existing sign-out hook. `src/features/students/StudentResultsRoute.tsx` uses the same name for the title and back links. No changes to role gates, release checks or query identities. |
| `/dashboard/student/careers` | `StudentCareersRoute.tsx`, `StudentCareersExperienceComponents.tsx`, `StudentFuturePathway.tsx`, `StudentPathwayBuilderComponents.tsx` retain the home, compass, worlds, career and pathway query parameters and older career-only links. The same catalogue, subject evidence, profile queue, APS functions and Odie service remain authoritative. |
| `/dashboard/student/settings` | `src/features/settings/PortalSettingsRoute.tsx` and `portalPreferences.ts` share the stored profile key and validate the reminder type. The active route is shared with tutors, whose original layout is retained. |
| `/dashboard/student/sessions`, `#your-tutor`, `/community`, `/reports` | `StudentSupportRoutes.tsx` keeps the existing dashboard, tutor and report reads and generation RPC. `src/types/lms.ts` now includes the optional scheduling status already returned by `get_student_sessions`. `StudentDashboardRoute.tsx` skips cancelled sessions in its next-session prompt. `StudentNotificationsPanel.tsx` simplifies the notification list. |
| Styles and assets | `src/features/students/student-discovery.css` uses the existing tokens and the Vite inline CSS convention used by the Whole Numbers preview. It is imported by the affected route modules. `assets/learning-studio/exploration.svg` is an original decorative compass drawn for this review. It carries no essential text, uses an empty alt attribute and makes no external requests. No added packages, fonts, migrations or service changes. |
| Direct loads | `src/app/route-manifest.json` adds the static Sessions shell for the existing guarded React route. `tests/frontend/react-route-shells.test.cjs` checks Sessions, Settings and Learn alongside the other student paths. |
| Browser tests under `tests/e2e-react/` | `student-discovery.spec.ts` covers the new journeys and screenshot matrix with fictional responses. `student-careers-phase3.spec.ts` writes its captures to the run output directory to keep earlier tracked evidence intact. `learning-studio-shell.spec.ts`, `student-record.spec.ts` and `supabase-role-journeys.spec.ts` reflect the updated titles and native controls. The live-service suite was excluded. |
| Frontend tests under `tests/frontend/` | `dashboard-design-system.test.cjs`, `modern-academic-bento-regressions.test.cjs`, `student-careers-cockpit.test.cjs`, `student-resources-settings.test.cjs` check the single destination, plan component, shared shell and Reports heading. |
| Guidance | `SPECS.md`, `AGENTS.MD` and `docs/audits/learning-studio-pr4/` record the current review gate, evidence and visual direction. |

Student component paths in the table are relative to `src/features/students/` unless specified.

## Verification

| Check | Evidence |
| --- | --- |
| Focused Node tests | 65 passed across 19 files. The initial 17-file PR 3 baseline passed 49 tests. The old plan title assertion was updated to check the new heading, empty state and primary action. The new Sessions static route assertion reproduced the missing shell before the manifest change and passed after it. |
| Browser checks | 15 of 15 passed in the final single-worker run with the curriculum preview disabled. Includes three existing Careers journeys, five new visual and interaction tests, account and mobile navigation, the combined Progress route and mobile dark shell checks for student, tutor, parent, administrator and NGO. |
| Accessibility | 40 axe scans in the main landmark at 390 and 1440 pixels across light and dark themes returned zero violations under the selected WCAG A and AA rules. Tests also covered radio keyboard controls, the plan tab list, focus on opened reports and tutor support, Escape and focus restoration in the mobile menu and notifications. The review used reduced motion. |
| Layout | All ten comparison screens passed page overflow checks at 320, 360, 390, 768, 1024 and 1440 CSS pixels. The gallery contains 30 before and after pairs, ten dark phone views and four additional states. |
| React checks | TypeScript and React ESLint passed. The first lint run identified the search label association and read the notification component while it was being edited. The final checks ran against the saved component source. After adding the Sessions manifest entry the route test and static assembly passed. |
| Packaging | Production React build, performance limits, static assembly and asset verification passed. The entry stylesheet is 154,363 bytes (53,084 gzip against 55,000 allowed). Generated JS is 3,438,799 bytes out of 3,500,000. The deferred bootstrap is 171,329 bytes (39,820 gzip) and deferred CSS is 37,138 bytes (7,830 gzip). The route stylesheet is compiled into a lazy JS chunk and included in the JS budget. These measurements cover bundle size only. |
| Static checks | The screenshot viewer decoded 74 images, passed overflow checks at 320, 768 and 1440 pixels and resolved 114 image and navigation links. Verified the shared stylesheet on 52 generated documents, the new Sessions page, the local compass, styles in the compiled route chunk and absence of sampled Whole Numbers draft identifiers in 105 production JS, CSS and HTML files. With requests served exclusively from the compiled files, signed-out requests for Sessions with the tutor anchor, Settings, Careers Compass, Reports, Progress and Learn all reached the login form. |

The first report fixture seeded a mock session too early and stalled the access guard. The working fixture loads the existing development student first, then seeds fictional local data for report reads. A cold Careers load also exceeded the initial five-second focus assertion. The test now waits for the input to appear before checking focus. No production guard was changed.

The fixture exercises failed bookmark writes, rollback, offline edits, explicit retry after reconnect, removal and APS target retention across reload. It verifies that the programme disclosure links to a stored HTTPS source without contacting the institution. The reports check covers loading a saved report, rejected generation, retry and an empty history. The notification check covers marking one and all read, the feedback link and the Community restriction.

## Reproduction

Use PowerShell from the isolated worktree. Use separate fresh terminals for the production build and browser checks. Keep the test port free. These scripts use the checked-in dependency versions and an installed Playwright Chromium. The build commands regenerate static output.

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
node --test --test-concurrency=2 tests/frontend/career-pathway-subject-overview.test.cjs tests/frontend/career-profile-save-queue.test.cjs tests/frontend/odie-career-dialog.test.cjs tests/frontend/student-careers-backend.test.cjs tests/frontend/student-careers-cockpit.test.cjs tests/frontend/student-careers-experience.test.cjs tests/frontend/student-resources-settings.test.cjs tests/frontend/student-results-routes.test.cjs tests/frontend/student-progress-list.test.cjs tests/frontend/student-action-metrics.test.cjs tests/frontend/student-qa-smoke.test.cjs tests/frontend/student-polish-responsive.test.cjs tests/frontend/react-route-shells.test.cjs tests/frontend/dashboard-design-system.test.cjs tests/frontend/dashboard-icons-responsive.test.cjs tests/frontend/student-query-cache.test.cjs tests/frontend/student-learning-css-loading.test.cjs tests/frontend/modern-academic-bento-regressions.test.cjs tests/frontend/phase2-web-quality.test.cjs
npm.cmd run typecheck:react
npm.cmd run lint:react
$env:VITE_SUPABASE_URL='http://127.0.0.1:54281'
$env:VITE_SUPABASE_ANON_KEY='fixture-only'
npm.cmd run build:react
npm.cmd run perf:budget
npm.cmd run build:static
npm.cmd run verify:static-assets
```

```powershell
$env:REACT_E2E_BASE_URL='http://127.0.0.1:54319'
$env:REACT_E2E_PORT='54319'
$env:VITE_E2E_AUTH_PASSWORD=[guid]::NewGuid().ToString()
$env:VITE_WHOLE_NUMBERS_PATHWAY='false'
$env:PLAYWRIGHT_NO_VIDEO='true'
$env:VITE_SUPABASE_URL='http://127.0.0.1:54319'
$env:VITE_SUPABASE_ANON_KEY='local-fictional'
npm.cmd run test:e2e -- tests/e2e-react/student-discovery.spec.ts tests/e2e-react/student-careers-phase3.spec.ts tests/e2e-react/learning-studio-shell.spec.ts tests/e2e-react/student-record.spec.ts tests/e2e-react/role-shell-contrast.spec.ts --grep 'student-discovery|student-careers-phase3|branded login|marks, subjects|mobile dark shared surfaces.*shell has' --workers=1 --output test-results/pr4-final --reporter=list
```

Open `docs/audits/learning-studio-pr4/review.html` directly for an offline review. To run the portal locally with fictional accounts, use the browser terminal environment above, then start the Vite development server with the same E2E auth flag used by Playwright. Use these values only for a local development session.

```powershell
$env:VITE_E2E_AUTH_MOCK='true'
npx.cmd --no-install vite --config vite.app.config.ts --host 127.0.0.1 --port 54319 --strictPort
```

Open `http://127.0.0.1:54319/dashboard/login` and use `student.e2e@projectodysseus.test` with the session’s generated test password. Playwright supplies the additional weekly report and notification fixtures during its tests.

## Limits and rollback

Browser evidence is from Chromium with development-only fictional data, local RPC responses and loopback URLs. The cancellation display follows the existing scheduling field. The fixture includes an upcoming session and does not exercise a cancelled session. No live learner details, provider calls, hosted RLS checks, email, push delivery or production writes were used. Device emulation and automated scans do not cover physical devices or manual screen-reader testing. Programme listings still need to be checked with the institution for the intended intake. The full regression suite and release checks remain outside PR 4.

For local rollback use the preserved PR 3 worktree. After integration revert the scoped PR 4 changes and rebuild. No database rollback is required. Wait for approval before PR 5.
