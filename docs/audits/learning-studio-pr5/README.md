# PR 5 · Final UI polish, accessibility and performance

[Visual review](review.html) · [Phone](review.html#screen-390) · [Tablet](review.html#screen-768) · [Desktop](review.html#screen-1440) · [Dark appearance](review.html#dark) · [Other states](review.html#states) · [Home at 200% text](review.html#large-text)

**PR 5 visual design approved. Integration and release require separate authorisation.** The isolated local branch `design/learning-studio-pr5` starts at `e1696cf`, the checkpoint containing the [approved PR 4 work](../learning-studio-pr4/README.md). PR 5 remains uncommitted in `LJ-s-tutoring-studio-pr5`. The original checkout and earlier PR 0–4 reviews remain separate. No changes were deployed, merged or pushed. Moodle, database schemas, RLS, package dependencies and the lockfile are unchanged.

## What changed

- Keyboard users can skip navigation, identify the page in its browser tab and continue from the heading after opening a new student destination. Back and forward navigation, lesson focus and deep links keep their existing behaviour.
- The session link and progress recommendation fit their available space at 200% text. The More drawer wraps long labels. On a narrow lesson screen the breadcrumb keeps the parent link, leaving room for notifications and profile access.
- Sign-in, navigation, notifications and Home status labels use readable foreground and background colours in both themes. Reduced motion suppresses transitions on account, student and Odie surfaces.
- Odie shows “Nothing is sent automatically” in full on phones. The input has a visible focus ring and a larger touch target. Only a scrollable conversation adds a keyboard stop.
- The brand mark and Odie thumbnail together weigh 25,916 bytes, down from 1,375,572 bytes for the two original PNGs. This 98.1% reduction compares the files. The two assets are used on different screens. Actual transfer depends on which screens a learner visits and what the browser has cached.

## Routes and files

The visual review covers `/dashboard/login`, `/dashboard/student` and its `/learning`, `/learning/topic/WHOLE-NUMBERS`, `/assignments`, `/results`, `/careers`, `/settings` and `/sessions` pages. **Progress** remains the single destination for marks, skills and school records. Both `/dashboard/student/results` and `/dashboard/student/progress` still work. Additional checks cover account setup, restricted routes, notifications and Reports.

| Area | Implementation |
| --- | --- |
| Scoped tokens and reflow | `assets/learning-studio/portal.css` (18,387 bytes raw, 4,278 bytes gzip) extends tokens to `.studio-odie`, adds `.studio-skip`, mobile `scroll-padding-bottom`, header/bottom-nav container queries, wrapping `#student-more-navigation` labels, synchronous theme transition properties and zero-duration reduced-motion rules scoped to student, account and Odie surfaces. |
| Student shell and titles | `src/components/dashboard/DashboardShell.tsx` and `src/components/dashboard/DashboardDesignSystem.tsx` centralise `document.title`, add `"Skip to content"`, focus `<h1>` on student `PUSH` navigation, suppress empty `<p>` subtitles, use exact `end` matching and lazy `brand-mark.webp` on the student brand link, and unify `StudentNotificationControl` with `.studio-icon`. Non-student roles keep their existing layouts, icons and branding. |
| Account and route loading | `src/features/auth/AccountShell.tsx` syncs `document.title` and uses `brand-mark.webp`. `src/app/App.tsx` updates `RouteLoadingFallback` to `brand-mark.webp` (`56×56`) so lazy student/account loads never fetch the 144 KB PNG. |
| Student home | `src/features/students/StudentDashboardRoute.tsx` keeps `"View session details"` and “Review progress” within their columns at 200% text size, restores dark-mode contrast on that button, and adds dark-mode styling on Home assignment status badges. |
| Odie career dialog | `src/features/students/OdieCareerDialog.tsx` adopts `.studio-odie`, uses `odie.webp` (`40×40`), keeps composer controls at 44 px minimum height, preserves the draft notice on phones, and conditionally sets `tabIndex = 0` on the transcript only when it overflows vertically. |
| Assets and budgets | `assets/learning-studio/brand-mark.webp` (12,322 bytes) and `assets/learning-studio/odie.webp` (13,594 bytes) are locally optimised WebP conversions of the existing `images/project-odysseus-logo-transparent.png` and `images/dashboard/odie-pathway-mascot.png`, both decorative (`alt=""`) and capped at 16,000 bytes each in `scripts/check-frontend-performance-budget.cjs`. |
| Performance regression coverage | `tests/frontend/frontend-performance-budget.test.cjs` checks the default and assignment refresh settings passed to TanStack Query and verifies the two thumbnail files and budgets. |
| Browser matrix and docs | `tests/e2e-react/student-studio-review.spec.ts` covers the 10-screen device/text/theme/axe/asset matrix and keyboard skip/title/reflow journey. `AGENTS.MD`, `SPECS.md` and `docs/audits/learning-studio-pr5/` record the final review gate, evidence and comparison gallery. |

All existing routes, auth guards, role checks, repositories, query keys, mutations, assessment rules, release checks and Whole Numbers gates remain in place. Shared tab titles and the route loading logo also apply to other roles. Their workspace layouts are unchanged.

## Verification

| Check | Evidence |
| --- | --- |
| TypeScript & React ESLint | `npm run typecheck:react` and `npm run lint:react` (`--max-warnings=0`) both exited 0. An initial lint pass caught `jsx-a11y/no-noninteractive-tabindex` on the static `tabIndex={0}` in `OdieCareerDialog.tsx`; replacing it with conditional `ResizeObserver` focusability resolved the error while keeping overflowing logs keyboard-accessible. |
| Focused Node frontend tests | **70 passed** across 20 files. The pre-existing performance test failed because it searched for literal `false` values even when a caller explicitly opts into assignment updates. The revised test captures the actual hook options. It checks the one-minute freshness window, disabled default focus, reconnect and interval refresh, and the existing opt-in focus, reconnect and 30-second refresh settings. No runtime query code changed. |
| PR 5 studio review suite (`VITE_WHOLE_NUMBERS_PATHWAY=true`) | **11 passed** in Chromium. Login, Home, Learn, Guided HCF, Assignments, Progress, Careers, Settings and Odie were exercised at 320, 360, 390, 768, 1024 and 1440 CSS pixels. More uses the four widths below 1024. Across 116 measurements at 100% and 200% root text size the page and sampled controls fit. The 38 light and dark axe scans at 390 and 1440 (390 only for More) reported no violations of the selected rules. No page errors or legacy PNG requests were observed. The keyboard test covers skip, title, heading and More focus restoration at 640 × 450, the CSS viewport equivalent of 1280 × 900 at 200% zoom. |
| Cross-role & student regressions (`VITE_WHOLE_NUMBERS_PATHWAY=false`) | **20 of 20 passed** in Chromium (`learning-studio-shell.spec.ts`, `role-shell-contrast.spec.ts`, `student-discovery.spec.ts`, `student-record.spec.ts`, `whole-numbers-pathway.spec.ts`). Covers branded login, mobile nav, notifications error/retry/empty, wrong-role denial, desktop light and mobile dark shells for all five roles (student, tutor, admin, parent, NGO), Careers rollback/reconnect/persistence, Settings keyboard & storage error, Reports recovery, combined Progress navigation, and default exclusion of the Whole Numbers preview. |
| Compiled static account suite (`dist/`) | **9 of 9 passed** in Chromium (`playwright.accounts.config.ts` with `ACCOUNT_QA_STATIC=true`) against the built static site, covering invited student onboarding/retry, temporary password gate and transient refresh retry, magic link policy, restricted account help, recovery validation, server-rejected invite, tutor onboarding and public enquiry fallback. |
| Production build and budgets | `build:react`, `perf:budget`, `build:static` and `verify:static-assets` passed with the preview disabled. Generated JS totalled 3,439,313 of 3,500,000 bytes across 101 files. The largest route was 139,658 of 150,000 bytes. Entry JS used 253,214 bytes (67,663 gzip) and entry CSS used 153,187 bytes (52,972 gzip). The portal bootstrap used 172,295 of 175,000 bytes (40,168 of 42,000 gzip). The equation renderer used 168,793 of 180,000 bytes (51,164 of 52,000 gzip). Deferred CSS used 37,138 of 40,000 bytes (7,830 of 12,000 gzip). Both student icons fit their 16,000-byte budgets. |
| Static output & gallery checks | Verified 53 generated HTML shells include `/assets/learning-studio/portal.css`, both WebP assets are copied to `dist/assets/learning-studio/`, and zero sampled Whole Numbers preview identifiers (`WholeNumbersPathway`, `HcfSnackPacks`, `T1-WN-04`) appear in 170 generated JS/CSS/HTML files. Chromium verified `review.html` decoded all 84 images (39 before, 39 after, 6 states), resolved all 126 links and had zero horizontal overflow at all six widths. |

The first diagnostic run flagged a screen-reader heading clipped to one pixel on Guided. The test excludes deliberately hidden headings and checks the visible controls and document width. Waiting for the root text to actually reach 32px exposed a further overflow in the Home recommendation at 1024px. The action now wraps below the explanation when needed. The [large-text screenshot](review.html#large-text) records the fix.

The cross-role and compiled account runs preceded the final Home wrapping adjustment. The student matrix, focused unit checks and production compilation were repeated after that adjustment.

## Reproduction

Run in PowerShell from the PR 5 worktree root with the checked-in lockfile and installed Playwright Chromium, using separate clean terminals for builds and browser checks.

```powershell
npm.cmd run typecheck:react
npm.cmd run lint:react
node --test --test-concurrency=2 tests/frontend/dashboard-design-system.test.cjs tests/frontend/dashboard-icons-responsive.test.cjs tests/frontend/dashboard-motion.test.cjs tests/frontend/learning-studio-redirects.test.cjs tests/frontend/modern-academic-bento-regressions.test.cjs tests/frontend/odie-career-dialog.test.cjs tests/frontend/phase2-web-quality.test.cjs tests/frontend/react-route-shells.test.cjs tests/frontend/student-action-metrics.test.cjs tests/frontend/student-careers-cockpit.test.cjs tests/frontend/student-concept-art-parity.test.cjs tests/frontend/student-polish-responsive.test.cjs tests/frontend/student-qa-smoke.test.cjs tests/frontend/student-resources-settings.test.cjs tests/frontend/student-results-routes.test.cjs tests/frontend/student-learning-css-loading.test.cjs tests/frontend/whole-numbers-pathway.test.cjs tests/frontend/student-normalized-data.test.cjs tests/frontend/student-query-cache.test.cjs tests/frontend/frontend-performance-budget.test.cjs
$env:VITE_SUPABASE_URL='http://127.0.0.1:54281'
$env:VITE_SUPABASE_ANON_KEY='fixture-only'
$env:VITE_WHOLE_NUMBERS_PATHWAY='false'
npm.cmd run build:react
npm.cmd run perf:budget
npm.cmd run build:static
npm.cmd run verify:static-assets
$env:ACCOUNT_QA_PORT='54281'
$env:ACCOUNT_QA_STATIC='true'
npx.cmd playwright test --config playwright.accounts.config.ts --reporter=list --output test-results/pr5-compiled-accounts
```

```powershell
$env:REACT_E2E_BASE_URL='http://127.0.0.1:54331'
$env:REACT_E2E_PORT='54331'
$env:VITE_E2E_AUTH_PASSWORD=[guid]::NewGuid().ToString()
$env:VITE_WHOLE_NUMBERS_PATHWAY='true'
$env:PLAYWRIGHT_NO_VIDEO='true'
$env:VITE_SUPABASE_URL='http://127.0.0.1:54331'
$env:VITE_SUPABASE_ANON_KEY='local-fictional'
npm.cmd run test:e2e -- tests/e2e-react/student-studio-review.spec.ts --workers=1 --output test-results/pr5-after-pass --reporter=list

$env:REACT_E2E_BASE_URL='http://127.0.0.1:54332'
$env:REACT_E2E_PORT='54332'
$env:VITE_WHOLE_NUMBERS_PATHWAY='false'
$env:VITE_SUPABASE_URL='http://127.0.0.1:54332'
npm.cmd run test:e2e -- tests/e2e-react/learning-studio-shell.spec.ts tests/e2e-react/role-shell-contrast.spec.ts tests/e2e-react/student-discovery.spec.ts tests/e2e-react/student-record.spec.ts tests/e2e-react/whole-numbers-pathway.spec.ts --grep 'branded login|desktop light shared surfaces|mobile dark shared surfaces|student-discovery|marks, subjects|regular learner routing' --workers=1 --output test-results/pr5-crossrole --reporter=list
```

Open `docs/audits/learning-studio-pr5/review.html` directly to compare all 39 before/after pairs and 6 interaction states offline.

## Limits, risks and rollback

The deferred equation renderer has 836 bytes of compressed budget remaining. The portal bootstrap has 2,705 bytes of raw headroom. Recheck these figures before adding shared dependencies. The visual examples retain the original fixture dates, so some fictional deadlines appear far in the past.

- Browser evidence uses local Chromium with fictional student/role fixtures and loopback RPC responses. Real mobile hardware, Safari/Firefox engines, manual screen-reader testing (NVDA/VoiceOver), live Supabase RLS/Storage/Auth calls, email delivery, Lighthouse field telemetry and the full 500+ test release suite were not executed in this phase.
- Automated axe scans under WCAG 2A/2AA/2.1A/2.1AA/2.2AA rules provide strong regression coverage but do not constitute formal accessibility certification.
- The Whole Numbers draft preview remains opt-in (`VITE_WHOLE_NUMBERS_PATHWAY=true`), excluded from normal builds, and still requires academic moderation before production enablement.
- For rollback, leave the isolated `LJ-s-tutoring-studio-pr5` worktree aside and use the preserved PR 4 checkpoint (`e1696cf`). After integration, revert the scoped PR 5 diff cleanly and re-run `npm run build`. No database rollback or data migration is needed.
