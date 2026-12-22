# Moodle 2 • Grade 9 Mathematics in Learn

**Scope** — local review branch `feat/moodle-2-atp-subtopics` on Moodle 1 (`514de28`). This is a teaching outline and a restricted read proof. No existing Moodle site, linked Supabase project, enrolment, student work or published curriculum was changed.

## What the learner sees

[Learn](../../../src/features/learning/StudentLearningRoute.tsx) at `/dashboard/student/learning` keeps the assigned learning path first. Open **Grade 9 year plan** to explore each term and topic, then read its subtopic goals. The plan uses the [2026 Grade 9 ATP](../../product/GRADE9_2026_ATP.md). It covers 17 teaching blocks and 77 goals. The two algebra blocks share a topic code, with language in Term 1 and manipulation in Term 2. Revision, projects, investigations and tests remain separate.

- The plan appears alongside a learner’s available journey. Its term selector changes only the open outline. It never selects a different assigned term, starts an assessment or writes a progress event.
- A topic link requires an available journey topic and an entry in the active term’s catalogue with an explanation or activity. The existing topic route and server keep their access checks. The assigned term can differ from the ATP. The published catalogue is authoritative.
- The [map](../../../src/features/learning/grade9LearningSubtopics.ts) retains the 40 first-half groups. Terms 3 and 4 add 37 planned groups. Unmapped lessons remain visible under the existing fallback. Multiple goals can refer to one approved skill and its one progress record. The 19 Whole Numbers sections, five skills, HCF interactions, draft gate, Temml and existing topic baselines and endlines stay intact.
- The [year-plan component](../../../src/features/learning/Grade9YearPlan.tsx) uses native disclosures, real buttons and links. Its [stylesheet](../../../src/features/learning/grade9-year-plan.css) inherits the existing studio type, colour and focus tokens. The [study note hook](../../../src/features/learning/useGrade9StudyNotes.ts) uses the existing student query scope. Examples are optional and only requested in an explicitly enabled local development session.

## Read boundary

The [sandbox function](../../../tests/integration/moodle/supabase/functions/moodle-courses/courses.mts) still accepts `{}` for the Moodle 1 course list. For `{"outline":"grade9-maths-2026"}` it returns a ready status and a list of subtopic IDs and short plain-text examples. It accepts no caller-selected learner, tenant, class, course or module ID.

1. The server resolves the signed-in learner, organisation and active classes with the existing Supabase JWT and RLS checks. It verifies the pinned Moodle site, identity, release, exact function list and file restrictions.
2. The restricted service adds only `core_course_get_contents`. The server chooses at most one mapped source in the intersection of visible Moodle enrolments and current portal classes. Ambiguous sources fail closed. One course call excludes file contents.
3. A resource must match the server-owned section and activity IDs, be visible to this learner and on the course page, and contain the exact reviewed text. Other activities, hidden sections and unrecognised mappings never become content. Moodle HTML, arbitrary URLs, progress and credentials never reach the component. The adapter rechecks portal access before returning a no-store response.
4. The [fixture](../../../tests/integration/moodle/moodle/fixture.php) creates 17 original examples for testing, one per teaching block, plus hidden and unmapped controls. These examples require educator review before any publication. Reads never write completion or mastery.

The Playwright bridge starts the disposable runner on the browser request and receives only the verified response over a parent-child process channel. The portal shell uses the existing fictional browser sign-in. The separate probe signs in as fictional Alfa against the local Supabase stack. No Docker service publishes a port. This checks the UI response contract and live reads with a test transport. It does not test a shared browser session, a production gateway, hosted TLS, SSO or a live rollout.

## Reproduce

Use the locked Node dependencies and the [sandbox prerequisites](../../../tests/integration/moodle/README.md). The archive must stay outside Git. The commands below use PowerShell in this worktree. Choose a free local port. Omit `MOODLE_ATP_ARCHIVE` to run only the fast UI fixtures.

```powershell
$env:REACT_E2E_PORT='56595'
$env:REACT_E2E_BASE_URL='http://127.0.0.1:56595'
$env:VITE_SUPABASE_URL=$env:REACT_E2E_BASE_URL
$env:VITE_SUPABASE_ANON_KEY='local-fixture-only'
$env:VITE_E2E_AUTH_PASSWORD=[guid]::NewGuid().ToString()
$env:VITE_MOODLE_ATP_SANDBOX='true'
$env:MOODLE_ATP_ARCHIVE='C:/path/to/moodle-5.3.2.tgz'
npx.cmd --no-install playwright test -c playwright.react.config.ts sprint3-learning-journey-visual-qa.spec.ts --workers=1 --browser=chromium -g "Grade 9 ATP|live Moodle example|topic subtopics"
```

Set `ATP_SCREENSHOTS` to a fresh local directory to capture the browser evidence. Set `VITE_MOODLE_ATP_SANDBOX=false` and omit the archive to exercise the normal plan with zero Moodle queries. No production environment variable is required.

## Review evidence

All screenshots show fictional learners on the existing Learn route. The local example switch was enabled for the open plan. The first two columns show the same journey and scroll target.

| Width | Earlier view | Plan closed | Plan open |
| --- | --- | --- | --- |
| 390 px | [Before](screenshots/before-390.png) | [After](screenshots/after-390.png) | [Subtopics](screenshots/year-plan-390.png) |
| 768 px | [Before](screenshots/before-768.png) | [After](screenshots/after-768.png) | [Subtopics](screenshots/year-plan-768.png) |
| 1440 px | [Before](screenshots/before-1440.png) | [After](screenshots/after-1440.png) | [Subtopics](screenshots/year-plan-1440.png) |

Also checked [320 px](screenshots/year-plan-320.png), [360 px](screenshots/year-plan-360.png), [1024 px](screenshots/year-plan-1024.png), [dark appearance](screenshots/dark-390.png) and [unavailable examples](screenshots/unavailable-1280.png). The two-digit numbering initially wrapped inside its column. The revised marker stays on one line. The automated check covers wrapping, page width, keyboard disclosure and focus, distinct term content, unavailable links and unchanged route selection.

- `npm run typecheck:react`, `npm run lint:react`, `npm run build:react` and `npm run perf:budget` passed. The first build emitted a separate stylesheet outside the existing budget allowlist. Importing the small plan rules through `student-learning.css` and reusing Tailwind layout utilities kept the guard intact. Measured learner CSS was 25,857 bytes (4,845 gzip). The Learn route chunk was 23.83 kB (5.39 kB gzip). Total deferred CSS was 38,094 bytes (8,076 gzip). A production build with the local flag set contained no sandbox function name, Moodle credential markers or sample ribbon text in JS.
- The 90 focused Node tests passed. Run the [Moodle 1 test selection](../moodle-1/README.md#checks-to-reproduce) with `tests/frontend/grade9-learning-subtopics.test.cjs`, `tests/frontend/grade9-term1-learning-journey.test.cjs`, `tests/frontend/whole-numbers-studio.test.cjs` and `tests/frontend/whole-numbers-pathway.test.cjs`. This includes 11 adapter cases. PHP syntax checks, Deno check and lint, strict TypeScript on the adapter and ESLint on fixture modules passed. The repository ESLint TypeScript override covers `src` only. Use strict TypeScript for the Playwright file. A standalone ESLint invocation on that file hit the default JavaScript parser at its existing type import.
- The isolated runner passed 27 live checks against Moodle 5.3.2 and a fresh Supabase stack with 153 repository migrations. Cases included a peer with no portal access, a different school with the same course title, hidden and unmapped resources, denied roles, swapped credentials, suspension and revocation. Earlier browser attempts encountered a stopped bootstrap container and a migration failure. The runner now uses a one-off seed process, checks service readiness and reports sanitised SQL state on failure. One subsequent run was interrupted by the local environment restart. Only the stopped containers from that exact fixture project were removed. Its named volumes were retained. A later run returned 503 on the first authorised read. The test now warms the Moodle login page and probes the learner service before the original assertions. A startup 503 is reported separately. The eight-second application deadline and all 27 required assertions remain unchanged.
- Thirteen distinct Chromium cases passed across the final fixture runs with the sandbox enabled and disabled. The initial disabled run passed 10 of 12. The enabled run passed 2 of 3. Cold-start timeouts affected the core error, unavailable topic and shared subtopic cases. The first retry passed five of six, and the final focused retry passed six of six. The three affected cases all passed with unchanged assertions. The existing axe-core checks also exercised an expanded topic at 390, 768 and 1440 px in light and dark mode. No full-suite run was attempted.
- The [live HCF example](screenshots/live-moodle-1280.png) reached Learn in Chromium through the test bridge. The final cold start returned 503 on the readiness probe, followed by 27 passing assertions and all 17 expected example texts. The Playwright run took 21.3 minutes including provisioning and teardown. Readiness delays on this Windows host remain a limitation. No hosted service was exercised.

## Changed areas

| Area | Files |
| --- | --- |
| Portal | `src/features/learning/` — `StudentLearningRoute.tsx`, `Grade9YearPlan.tsx`, `LearningMap.tsx`, `grade9LearningSubtopics.ts`, `useGrade9StudyNotes.ts`, `grade9-year-plan.css`, `student-learning.css` |
| Sandbox | `tests/integration/moodle/` — `README.md`, `docker.mjs`, `migrate.mjs`, `run.mjs`, `verify.mjs`, `courses.test.mjs`, `moodle/fixture.php`, `moodle/notes.json`, `supabase/functions/moodle-courses/courses.mts` |
| Portal tests | `tests/frontend/grade9-learning-subtopics.test.cjs`, `tests/e2e-react/sprint3-learning-journey-visual-qa.spec.ts` |
| Documentation | `SPECS.md`, `docs/product/GRADE9_2026_ATP.md`, `docs/product/GRADE9_TERMS_1_2_MODULE_AND_LESSON_PLAN.md`, this report and screenshots |


## Review limits and rollback

No additional runtime dependencies, external assets, routes, database migrations, Moodle plugins, deployment steps or public registration. The teaching breakdown and examples need curriculum review. Terms 3 and 4 have no new published lessons or assessments. The static example allowlist is specific to this local proof. Production use still needs a reviewed resource lifecycle, server-side identity links, credential handling and hosted session tests. No screen reader certification or production performance measurement is claimed.

To roll back, revert only this branch’s change relative to Moodle 1. The local runner disables its service, revokes credentials and tears down its own containers. Named volumes are retained for recovery. No live data rollback is needed.
