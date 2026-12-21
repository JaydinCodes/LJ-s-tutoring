# PR 3 · Results & progress, assignments and assessments

[Visual review](review.html) · [Guided](review.html#guided-390) · [Results & progress](review.html#results-390) · [Assignments](review.html#assignments-390) · [Assessment](review.html#question-390) · [Tablet](review.html#screen-768) · [Desktop](review.html#screen-1440)

**Awaiting visual approval.** The review uses the isolated local branch `design/learning-studio-pr3`. The base is `c8ba934`, a checkpoint of the [approved PR 2 changes](../learning-studio-pr2/README.md) copied into this worktree and checked by file hash. PR 3 remains uncommitted. The original curriculum checkout and earlier review worktrees are separate. No PR 4 work, deployment, remote change or migration.

## What to look for

- **Guided** presents the trees, equations and explanation directly on the parchment canvas. Only the shared factors are highlighted. The four-stage controls use an underline. The review flag, all 19 sections, HCF example and distinction between recorded work and unscored self-checks remain.
- **Results & progress** has one navigation entry, one page heading and three views. On phones the bottom label stays **Results**. The old Progress destination opens Skills. The More menu has no duplicate entry. Each view loads only its existing data query. Browser navigation and direct links work independently of component state.
- **Assignments** displays six columns on desktop. The same table reflows into labelled rows on smaller screens. The detail view puts released feedback before resubmission, keeps version history, and shows the file limits beside the controls.
- **Assessments** keep the question, saved answer state and review controls on a single surface. The timer now counts down between server refreshes. Submission confirmation uses the shared modal hook with keyboard focus, Escape and focus restoration.

| Student route | Behaviour and source |
| --- | --- |
| `/dashboard/student/results` and `/student/results` | Marks from `useStudentResultsQuery` and the redacted dashboard submissions. Only released, non-null marks enter the average. Written feedback independently requires `feedback_released`. The subject links and detail use the existing subject name and submission ID. |
| Both results prefixes with `/subjects/:subject` and `/:resultId` | Subject history and released result with available tutor feedback and next learning action. Unknown or unreleased IDs show an unavailable result. The class comparison requires both availability and the existing anonymity threshold. |
| `/dashboard/student/results?view=skills` and `/dashboard/student/progress` | The existing mastery summary supplies the state of each skill and its update date. Unassessed skills retain an explicit label. |
| `/dashboard/student/results?view=school` | The existing dashboard school progress list retains subject filters and recorded dates. Missing scores remain unscored. School results are separate from the released assignment average. |
| `/dashboard/student/assignments`, `/dashboard/student/assignments/:assignmentId` and existing short links | Existing student-accessible assignment projection, status calculation, normalised submissions, receipt, retries and locks. The Posted column uses `created_at`, the only creation date in the learner contract. It may precede publication. |
| `/dashboard/student/learning/assessment/:definitionId` and `/session/:sessionId` under the same assessment prefix | Existing definition, session, start, save and submit hooks. Time remaining uses server expiry minus server time, then elapsed time since the last query result. The service enforces expiry, validates answers and determines outcomes. |

## Files and architecture

| Path | Change |
| --- | --- |
| `src/app/App.tsx`, `src/components/dashboard/DashboardShell.tsx` | One guarded results page, aliases, desktop and mobile active links. |
| `src/app/main.tsx`, `src/features/students/student-record.css` | Scoped, responsive layouts using existing semantic tokens. The library build does not inject lazy styles. A single entry import ensures the styles ship with the existing build. |
| `src/features/students/StudentResultsRoute.tsx`, `StudentProgressRoute.tsx`, `studentResultsRepository.ts` | Combine navigation, remove repeated headers and nested metrics, keep the existing subject, skill, feedback and school data contracts and tighten the release check. |
| `src/features/students/StudentAssignmentsRoute.tsx`, `StudentAssignmentDetailRoute.tsx`, `AssignmentUploadPanel.tsx` | Restore Posted, improve mobile reading order and feedback placement, retain the 5 MiB per-file and 8 MiB combined limits, camera, upload and confirmation controls. |
| `src/features/learning/StudentAssessmentRoutes.tsx`, `RenderedEquation.tsx`, `whole-numbers-pathway.css` | Assessment layout, timer and accessible confirmation. Preserve Temml and MathML, make overflowing expressions keyboard reachable, flatten the preview. |
| `tests/e2e-react/student-record.spec.ts`, `fixtures/wholeNumbersReview.ts`, `whole-numbers-pathway.spec.ts` | Extract the existing isolated RPC fixture. Share it with visual, navigation, assessment and upload coverage. The fixture uses one expiry across session reads. |
| `tests/e2e-react/learning-studio-shell.spec.ts`, `supabase-role-journeys.spec.ts` | Check the single navigation destination and the new results heading and subject average. The live-service suite was not run. |
| `tests/frontend/assignment-versioning-locking.test.cjs`, `dashboard-design-system.test.cjs`, `dashboard-motion.test.cjs`, `student-results-routes.test.cjs` | Verify the current per-file digest and attempt flow, existing motion wrapper, one results shell, semantic chart colour, released zero marks and independent feedback gating. |
| `AGENTS.MD`, `SPECS.md`, `docs/audits/learning-studio-pr3/` | Review boundary, visual guidance, implementation report and comparison gallery. |

No new dependencies, brand assets, migrations, provider, repository, query key, assessment definition, scoring rule or upload service. Icons and fonts come from the existing Lucide, Inter and Cormorant Garamond assets. No mock data was added to production.

## Test results

| Check | Outcome |
| --- | --- |
| TypeScript, React ESLint | Both passed. The first lint pass flagged redundant table roles. The final markup uses the native elements. |
| Focused Node tests | 79 passed across 19 files. The PR 2 baseline was 71 of 75 across 18 files. Two tests were tied to the older upload implementation, one to the previous route transition wrapper and one expected the 5 MiB limit in assignment detail. Updated the source checks and restored the visible file limit. |
| Chromium, review flag enabled | 14 of 14 passed. Includes the full 19-section walkthrough, HCF interactions, baseline and endline session entry, maths, save and reload, submission, aliases, the combined record, sign-in, resubmission, file upload and interrupted upload retry. |
| Chromium, review flag disabled | 13 of 13 passed. The six-column table, search and status filters, detail navigation, dark mode, missing dates, empty, loading and error states, mobile dark shells for all five roles and exclusion of the review pathway were exercised. |
| Responsive and accessibility | Eight screens at 320, 360, 390, 768, 1024 and 1440 CSS pixels with reduced motion and no page overflow. At 390 and 1440, all 32 axe scans of the main landmark across light and dark themes returned zero violations under the selected WCAG A and AA rules. Keyboard checks include initial focus, Escape and focus restoration. These checks cover selected states and do not establish WCAG conformance. |
| React build, performance budget, static assembly and asset verification | Passed, including the route manifest and deployment ingress consistency check. The build used a loopback URL, a fictional key and the default curriculum flag. |
| Review evidence | 61 screenshots with fictional data. There are 24 before and after comparisons at 390, 768 and 1440 pixels, eight additional dark phone screens and five interaction states. Chromium decoded all 61 images, checked 95 links and found no page overflow in the gallery at 320, 768 and 1440 pixels. |

The first combined browser run passed 16 of 19. The failures identified a maths overflow region that needed keyboard access, the missing current-page attribute for the Progress alias, and a test checking the controlled radio before the simulated save response. The fixes use conditional focus for overflowing maths, a shared active route for the mobile link, and an assertion on the saved choice after selection. A subsequent 10-test run passed. The school records test also checks the final width of both school marks before capturing them, so the image reflects the scores once the animation settles.

The production budget check measured 3,459,617 of 3,500,000 bytes of JavaScript, 171,799 of 175,000 bytes for the deferred portal bootstrap (39,943 of 42,000 gzip) and 165,983 of 170,000 bytes for entry CSS (54,280 of 55,000 gzip). Deferred CSS used 37,138 of 40,000 bytes. Only 720 compressed bytes remain in the entry CSS allowance. Keep future route styles out of the entry bundle where possible and verify that the build actually loads any split stylesheet. The compiled entry stylesheet contains the new student selectors. The static output check found the shared portal stylesheet on 51 route documents and no draft module names or sampled draft strings in 104 production JS, CSS and HTML files. These are size and packaging checks. No network or field performance figures were collected.

## Reproduction

Run in the isolated worktree with the checked-in lockfile and Playwright Chromium. Use a fresh PowerShell terminal with free loopback ports. The static assembly regenerates `dist`.

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run typecheck:react
npm.cmd run lint:react
node --test --test-concurrency=2 tests/frontend/student-results-routes.test.cjs tests/frontend/student-progress-list.test.cjs tests/frontend/student-action-metrics.test.cjs tests/frontend/student-assignment-detail.test.cjs tests/frontend/student-assignment-upload.test.cjs tests/frontend/student-smart-task-queue.test.cjs tests/frontend/student-normalized-data.test.cjs tests/frontend/student-qa-smoke.test.cjs tests/frontend/student-polish-responsive.test.cjs tests/frontend/student-query-cache.test.cjs tests/frontend/core-learning-integrity-closure.test.cjs tests/frontend/dashboard-design-system.test.cjs tests/frontend/dashboard-motion.test.cjs tests/frontend/dashboard-icons-responsive.test.cjs tests/frontend/grade9-term1-assessment-engine.test.cjs tests/frontend/whole-numbers-pathway.test.cjs tests/frontend/react-route-shells.test.cjs tests/frontend/assignment-versioning-locking.test.cjs tests/frontend/student-learning-css-loading.test.cjs
$env:VITE_SUPABASE_URL='http://127.0.0.1:54281'
$env:VITE_SUPABASE_ANON_KEY='fixture-only'
npm.cmd run build:react
npm.cmd run perf:budget
npm.cmd run build:static
npm.cmd run verify:static-assets
```

Use a separate terminal for Playwright. These commands use the repository's development sign-in and fictional RPC responses. The production build above uses neither the sign-in mock nor the curriculum preview.

```powershell
$env:REACT_E2E_BASE_URL='http://127.0.0.1:54309'
$env:REACT_E2E_PORT='54309'
$env:VITE_E2E_AUTH_PASSWORD=[guid]::NewGuid().ToString()
$env:VITE_WHOLE_NUMBERS_PATHWAY='true'
$env:PLAYWRIGHT_NO_VIDEO='true'
$env:VITE_SUPABASE_URL='http://127.0.0.1:54309'
$env:VITE_SUPABASE_ANON_KEY='local-fictional'
npm.cmd run test:e2e -- tests/e2e-react/student-record.spec.ts tests/e2e-react/whole-numbers-pathway.spec.ts tests/e2e-react/launch-critical-flows.spec.ts tests/e2e-react/learning-studio-shell.spec.ts --grep 'student record visual review|marks, subjects|assessment counts down|resubmission validates|student can view and upload|student safely retries|uses the existing assessment session|Whole Numbers review pathway|review pathway blocks|all 19 section|lesson alias keeps|HCF snack packs|branded login' --workers=1 --output test-results/pr3-preview --reporter=list
$env:VITE_WHOLE_NUMBERS_PATHWAY='false'
npm.cmd run test:e2e -- tests/e2e-react/student-smart-task-queue.spec.ts tests/e2e-react/role-shell-contrast.spec.ts tests/e2e-react/whole-numbers-pathway.spec.ts --grep 'student-smart-task-queue|mobile dark shared surfaces.*shell has|regular learner routing' --workers=1 --output test-results/pr3-normal --reporter=list
```

## Limitations and rollback

- The active results adapter treats released assignment marks as percentages out of 100 and uses submission time. Verify the source units before changing this convention. No independent publication timestamp, student rubric, general assessment history feed or paired baseline and endline score history was available in the inspected student projections. The assessment outcome remains in its authorised session. No staff-only rubric or memorandum data was fetched.
- This is local Chromium coverage. No production data, real Supabase storage, live permissions, physical devices or manual screen-reader verification were used. The full regression suite was outside this pass. Academic moderation is still required before enabling the draft curriculum.
- Keep the original checkout and previous reviews intact. To back out locally, use the existing PR 2 worktree. After integration, revert the PR 3 frontend, tests and documentation together and rebuild the static output. No data conversion or database rollback is required.

**Review gate** · Approve the combined record, simpler Guided layout and assessment flow before beginning PR 4.
