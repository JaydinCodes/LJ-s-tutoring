# Project Odysseus · PR 2 · Home and learning

[Open the visual review](review.html) · [Desktop](review.html#screen-1440) · [Tablet](review.html#screen-768) · [Phone](review.html#screen-390) · [Dark appearance](review.html#dark) · [Other states](review.html#states)

**Awaiting visual approval.** The local branch `design/learning-studio-pr2` starts from `886f257`, a checkpoint of the approved PR 1 files on top of the isolated baseline `2222da4`. The original curriculum checkout and the [PR 1 review](../learning-studio-pr1/README.md) remain separate. PR 2 is an uncommitted working diff plus this evidence folder. No remote, deployment, Moodle or database operation.

## What to review

1. **Home** highlights one priority with a reason, a time estimate when supplied, and a route to Learn. Check the assigned tutor, next scheduled session, actionable assignments, learning evidence and latest school result. Explore additional detail on demand.
2. **Learn and topic** distinguish the next available action, published material, practice completion and assessment-backed progress. The topic map retains links to lessons, baseline, endline and review resources according to existing data. No new completion rules.
3. **Whole Numbers preview** groups 19 sections under five assessed skills. Open section 4, try five, six and eight packs, then find the greatest count with the slider. Step through the two trees and compare the shared primes. Try 18 and 30 with a wrong value, a smaller common factor and the correct value. Explain the claim about 24 and 40. The full [content inventory and gaps](../../content/whole-numbers-pathway-integration.md) still apply.
4. **Standard route** keeps approved lessons, Integer and Number Families explorations and recorded questions accessible with the preview disabled. See [practice, recovery and empty states](review.html#states).

All images use isolated fictional browser data. The dashboard uses the repository's example account and dated assignments. Its grade and overdue duration reflect those fixtures. The learning RPC fixtures describe a separate Grade 9 course. Before and after pairs cover seven surfaces at 1440 × 900, 768 × 1024 and 390 × 844. The preview is enabled in both sides of those comparisons.

## Changelog and ownership

All paths below are relative to the repository root.

| Files | Change |
| --- | --- |
| `assets/learning-studio/portal.css` | Extend the scoped PR 1 tokens and styles for the plan, session, learning overview, topic and reading surfaces. Reuse local Inter and Cormorant Garamond, the existing classical study and session artwork, and Lucide icons. |
| `src/components/dashboard/DashboardShell.tsx`, `DashboardDesignSystem.tsx` | Retain grade metadata on desktop account access. Keep student text at full opacity during route entry and skip the entry animation under reduced motion. Other roles retain their normal fade. |
| `src/features/students/StudentDashboardRoute.tsx`, `StudentDashboardComponents.tsx`, `studentDailyInsight.ts` | Reuse `PageShell`, the existing student data hooks, `TodayOdyssey`, the plan and due-task selectors. Offer a genuine activity or work item and fallback to available topics. Count actionable tasks, display the first two with their actual statuses, ignore elapsed session starts, link to Sessions, and expose loading, retry and empty states. Correct singular wording. |
| `src/features/learning/StudentLearningRoute.tsx`, `StudentLearningTopicRoute.tsx`, `LearningMap.tsx`, `student-learning.css` | Responsive next action, path and progress hierarchy, published and unavailable copy, a narrower reading area and matching controls for existing topics. Fallback recommendations check lesson availability. |
| `src/features/learning/StudentLearningLessonRoute.tsx`, `StudentActivityRoute.tsx` | Forward known lesson parameters from the legacy URL and carry the section through practice return links. Continue to validate the topic, skill and activity against existing responses. |
| `src/features/learning/WholeNumbersPathway.tsx`, `HcfSnackPacks.tsx`, `whole-numbers-pathway.css` | Numbered, expandable sections, focused lesson header, four stages, deep-linked example choice and preserved navigation. Original count-based pack artwork and inline SVG trees have text equivalents. Keep the authored naartjies and juice boxes and use the existing HCF helper, `MathText`, `MathEquation` and Temml. |
| `tests/e2e-react/whole-numbers-pathway.spec.ts`, `tests/frontend/student-normalized-data.test.cjs` | Cover presets, keyboard slider, exact leaves, feedback, navigation, lesson URLs, layout, appearance and axe checks. Assert the shared due-task list feeds both the primary assignment and the two-row summary. |
| `AGENTS.MD`, `SPECS.md`, `docs/content/whole-numbers-pathway-integration.md` | Record approval boundaries, the adapted classroom example and draft-state lifecycle. |
| `docs/audits/learning-studio-pr2/` | This report, a local HTML comparison and the images under `screenshots/{before,after,states}`. |

## Routes and data boundaries

- `/dashboard/student` and `/dashboard/student/learning` use the existing dashboard view, normalised tasks, journey, catalogue, mastery, retention and activity queries. Learning actions still come from the current services. No changes to auth providers, role checks, tenancy, RLS, repository contracts, query keys, mutations, grading, curriculum files, packages or lockfile.
- `/dashboard/student/learning/topic/:topicCode` remains the lesson owner. Its `/lesson/:skillCode` alias forwards specific query keys into a fixed local path. `/dashboard/student/learning/activity/:activityCode` remains the recorded practice flow.
- Discover, Guided, Practise and Apply group the existing `discover`, `understand` + `examples`, `guided` + `independent`, and `application` steps. A selected example survives reload via the URL. Reveal steps restart. Pack count, numeric response and written explanation survive step changes within a mounted section. They clear on exit or reload. Self-checks are unscored. Only the existing authorised practice and assessment operations record evidence.
- The draft remains an opt-in development or private staging preview. The topic and parent lesson must be available. The review URL is `/dashboard/student/learning/topic/WHOLE-NUMBERS?lesson=G9-NUM-WHOLE-HCF-LCM&section=T1-WN-04`. Playwright supplies the necessary API fixtures in the test context only.

## Checks and evidence

| Check | Result |
| --- | --- |
| React typecheck and lint | Both exited 0. ESLint runs against `src` with zero warnings permitted. |
| Targeted Node tests | **59 passed, 1 failed** across 18 files, matching the same selection on the approved PR 1 files. `tests/frontend/student-action-metrics.test.cjs` expects assignment detail to show the 5 MiB upload limit. The separate PR 0 [desktop Posted column finding](../learning-studio-pr0/QA.md) remains open. Neither assignment issue was changed here. |
| Standard routes, flag off | **25 passed** in Chromium. New learner, topic choice, unavailable content, loading, empty, error recovery, optional review, formal progress, Number Families keyboard interaction, integer examples, recorded practice, feedback, completion and default preview exclusion. **6 of those passed again** after the final singular and empty-state wording changes. |
| Whole Numbers, flag on | **8 passed** in Chromium. Includes unavailable parent, all 19 discovery screens and their first worked example at 390px, HCF keyboard and feedback, back/forward state, legacy deep link and example reload, assessment save, reload and submission against fixtures. Unit coverage checks all 62 authored examples, five practice prompts per section and strict MathML rendering. |
| Shared roles | **11 passed**. Student mobile navigation and login, plus visible dashboard surfaces and readable headings for student, tutor, admin, parent and NGO in desktop light and mobile dark. |
| Build and sizes | React production build, performance budgets, static assembly and static asset verification passed. No draft module names or sampled HCF preview strings in 105 generated JS, CSS and HTML files. Confirmed the stylesheet in 51 generated root and portal documents and checked the static copy against source. |
| Review assets | 52 images decoded and 63 local links resolved. Gallery reflow passed at 320, 768 and 1440px. |

The first two-worker standard run had two timeouts and two contrast failures during the entrance fade. The student transition now keeps text opaque. The one-worker rerun passed without increasing timeouts or reducing the accessibility rules. The new HCF test initially assumed identical visual order in both trees. It now checks the exact displayed order for the two distinct factorisations. Both contain two twos and one three.

### Accessibility and performance

- The visual test checked document width on Home, Learn, topic and the four HCF stages at 320, 360, 390, 768, 1024 and 1440 CSS pixels with reduced motion. No horizontal overflow or page exceptions surfaced. At 320px the factor trees stack. The heading receives focus on step changes, the range supports arrow keys, and match text and equations supplement colour.
- Axe found no violations under the selected WCAG A and AA tags on those seven main regions at 390px in light and dark. The standard learning tests also check the topic, idea, example, practice, feedback and completion regions at 390, 768 and 1440px in both themes. These are automated Chromium samples. Physical devices, real assistive technology, comprehensive maths pronunciation, live Supabase permissions and network performance remain unverified.
- Generated JavaScript totals 3,483,140 of 3,500,000 bytes. The portal bootstrap uses 172,937 of 175,000 bytes and 40,197 of 42,000 gzip. Entry CSS uses 160,246 of 170,000 bytes. On-demand `student-learning.css` uses 24,901 of 26,000 bytes. Future work should avoid adding eager imports. The separate shared `portal.css` is 15,808 bytes, 3,752 gzip at level 9, compared with PR 1's 11,040 and 2,840. It is outside the Vite entry CSS budget. No new runtime package or external asset request.

## Local reproduction

Use the existing lockfile with `npm.cmd ci --ignore-scripts --no-audit --no-fund` in a fresh isolated checkout with Playwright Chromium installed. The static assembly regenerates `dist`. Run builds in a clean PowerShell session with no development authentication or preview flags. The following placeholders keep this exercise local.

```powershell
npm.cmd run typecheck:react
npm.cmd run lint:react
node --test --test-concurrency=1 tests/frontend/whole-numbers-pathway.test.cjs tests/frontend/core-learning-integrity-closure.test.cjs tests/frontend/student-battle-plan.test.cjs tests/frontend/student-action-metrics.test.cjs tests/frontend/student-concept-art-parity.test.cjs tests/frontend/modern-academic-bento-regressions.test.cjs tests/frontend/student-normalized-data.test.cjs tests/frontend/dashboard-icons-responsive.test.cjs tests/frontend/student-query-cache.test.cjs tests/frontend/student-daily-insight.test.cjs tests/frontend/student-learning-css-loading.test.cjs tests/frontend/grade9-learning-subtopics.test.cjs tests/frontend/sprint3-learning-loop.test.cjs tests/frontend/learning-response-input-accessibility.test.cjs tests/frontend/number-families-lesson.test.cjs tests/frontend/whole-numbers-studio.test.cjs tests/frontend/grade9-term1-learning-journey.test.cjs tests/frontend/learning-response-evaluator.test.cjs
$env:VITE_SUPABASE_URL='http://127.0.0.1:54281'
$env:VITE_SUPABASE_ANON_KEY='fixture-only'
npm.cmd run build:react
npm.cmd run perf:budget
npm.cmd run build:static
npm.cmd run verify:static-assets
```

For the browser tests, use a separate terminal with the indicated ports free. The repository's Playwright config starts Vite with its local mock sign-in. Run the two modes sequentially so the flags cannot leak between servers.

```powershell
$env:REACT_E2E_BASE_URL='http://127.0.0.1:54291'
$env:REACT_E2E_PORT='54291'
$env:VITE_E2E_AUTH_PASSWORD='Odysseus-Review-Only'
$env:VITE_WHOLE_NUMBERS_PATHWAY='false'
$env:PLAYWRIGHT_NO_VIDEO='true'
$env:VITE_SUPABASE_URL='http://127.0.0.1:54291'
$env:VITE_SUPABASE_ANON_KEY='local-fictional'
npm.cmd run test:e2e -- tests/e2e-react/sprint3-learning-journey-visual-qa.spec.ts tests/e2e-react/whole-numbers-pathway.spec.ts tests/e2e-react/modern-academic-bento.spec.ts --grep 'learning overview|topic lesson|lesson loop|topic subtopics|without available|Number Families|regular learner routing|student desktop identity|visual QA|failed question' --workers=1 --output test-results/pr2-journey --reporter=list
npm.cmd run test:e2e -- tests/e2e-react/sprint3-learning-journey-visual-qa.spec.ts tests/e2e-react/whole-numbers-pathway.spec.ts tests/e2e-react/modern-academic-bento.spec.ts --grep 'new learner sees|learning overview gives|unavailable content gives|learning overview has accessible|topic lesson and practice accessibility' --workers=1 --output test-results/pr2-wording --reporter=list
npm.cmd run test:e2e -- tests/e2e-react/role-shell-contrast.spec.ts tests/e2e-react/learning-studio-shell.spec.ts --grep 'desktop light shared surfaces.*shell has|mobile dark shared surfaces.*shell has|branded login' --workers=1 --output test-results/pr2-roles --reporter=list
$env:REACT_E2E_BASE_URL='http://127.0.0.1:54289'
$env:REACT_E2E_PORT='54289'
$env:VITE_E2E_AUTH_PASSWORD='Odysseus-Review-Only'
$env:VITE_WHOLE_NUMBERS_PATHWAY='true'
$env:PLAYWRIGHT_NO_VIDEO='true'
$env:VITE_SUPABASE_URL='http://127.0.0.1:54289'
$env:VITE_SUPABASE_ANON_KEY='local-fictional'
npm.cmd run test:e2e -- tests/e2e-react/whole-numbers-pathway.spec.ts --grep-invert 'regular learner routing' --workers=1 --output test-results/pr2-final --reporter=list
```

## Limits and rollback

The before images were captured on the local PR 1 checkpoint using the same review routes and fixtures. The gallery is static and requires no backend. No live learner records were used. The opt-in material still needs academic moderation. The exercise-book prompts and draft responses provide no completion or mastery evidence. Prior gaps in assessed section coverage remain documented in the content inventory. The full regression suite and production release verification were outside this pass.

To back out locally, leave the PR 2 worktree aside and use the preserved PR 1 checkout. If integrated later, revert the PR 2 frontend, test and documentation changes together and regenerate the static assets. Keep the PR 1 and curriculum checkpoints intact. No schema rollback or learner data conversion is required.

**Review gate** · Please approve the Home and learning direction or identify visual changes. PR 3 has not started.
