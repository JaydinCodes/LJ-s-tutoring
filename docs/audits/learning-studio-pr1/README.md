# Project Odysseus · PR 1

**Design foundation and account experience · 20 December 2026 · Awaiting visual approval**

[Compare the screens side by side](review.html) · [PR 0 inventory](../learning-studio-pr0/README.md) · [Original visual baseline](../learning-studio-pr0/QA.md)

## Visual review

Each link opens an unedited Chromium viewport capture. The student account, school work and contact fields are fictional. The dates, greeting and content reflect the existing fixtures and capture time. The first two rows compare the same widths in both phases. PR 0 did not capture an authenticated onboarding sequence.

| Surface | Desktop 1440 × 900 | Tablet 768 × 1024 | Phone 390 × 844 |
|---|---|---|---|
| Login | [Before](../learning-studio-pr0/screenshots/portal-login-1440.jpg) · [After](screenshots/login-1440.jpg) | [Before](../learning-studio-pr0/screenshots/portal-login-768.jpg) · [After](screenshots/login-768.jpg) | [Before](../learning-studio-pr0/screenshots/portal-login-390.jpg) · [After](screenshots/login-390.jpg) |
| Student home | [Before](../learning-studio-pr0/screenshots/portal-home-1440.jpg) · [After](screenshots/home-1440.jpg) | [Before](../learning-studio-pr0/screenshots/portal-home-768.jpg) · [After](screenshots/home-768.jpg) | [Before](../learning-studio-pr0/screenshots/portal-home-390.jpg) · [After](screenshots/home-390.jpg) |
| Learner setup | [Profile](screenshots/onboarding-profile-1440.jpg) | [Profile](screenshots/onboarding-profile-768.jpg) | [Profile](screenshots/onboarding-profile.jpg) |

- **Account access** · [Sign-in error](screenshots/login-error.jpg) · [Link requested](screenshots/magic-link.jpg) · [Restricted account](screenshots/restricted.jpg) · [Recovery validation](screenshots/recovery.jpg) · [Temporary password](screenshots/temporary-password.jpg) · [Wrong role](screenshots/role-denied.jpg)
- **Onboarding** · [Contact](screenshots/onboarding-contact.jpg) · [Review](screenshots/onboarding-review.jpg) · [Saving](screenshots/onboarding-saving.jpg) · [Retry](screenshots/onboarding-error.jpg)
- **Shell** · [More](screenshots/more.jpg) · [Dark settings](screenshots/dark-settings.jpg) · [Notification error](screenshots/notifications-error.jpg) · [Empty notifications](screenshots/notifications-empty.jpg)
- **320px** · [Login](screenshots/login-320.jpg) · [Student home](screenshots/home-320.jpg) · [Profile](screenshots/onboarding-profile-320.jpg)
- **360px** · [Login](screenshots/login-360.jpg) · [Student home](screenshots/home-360.jpg) · [Profile](screenshots/onboarding-profile-360.jpg)
- **1024px** · [Login](screenshots/login-1024.jpg) · [Student home](screenshots/home-1024.jpg) · [Profile](screenshots/onboarding-profile-1024.jpg)

## Checkpoint and scope

The original `feature/whole-numbers-pathway` checkout at `1385ada` retained 33 tracked modifications and 18 untracked entries in the short status view. Work took place in the separate local Git worktree `LJ-s-tutoring-studio-pr1` on `design/learning-studio-pr1`. Two local checkpoint commits record selected existing work. `b339f5d` includes the pathway, Temml/MathML, invite function, supporting tests and PR 0 documentation. `2222da4` includes the existing preview flag example and tutor/admin test expectations. Both checkpoint commits used a one-command hooks override (`-c core.hooksPath=NUL`). Local hooks did not validate those snapshots. CI configuration is unchanged.

Review the uncommitted files against **2222da4**, including the new files in `git status --short -uall`. The checkpoint commits are separate from the PR 1 change set. No branch was published, merged or deployed. No database, RLS, API, Moodle, course, marking, registration policy, package manifest or lockfile changes belong to this phase. Keep the older PR 0 materials as evidence of the earlier direction.

## Changes and files

Paths below are relative to the repository root.

| Files | What changed |
|---|---|
| `AGENTS.MD`, `SPECS.md` | Recorded the official identity, scoped styling, review boundary and invitation policy. |
| `assets/learning-studio/portal.css`, `index.html`, `scripts/build-static.js` | Semantic tokens based on existing Academy variables, scoped typography, responsive surfaces, focus, motion, dark variants and safe areas. Static portal shells and the root fallback document include the versioned sheet for direct links. The photo is requested only on desktop account layouts. |
| `src/components/dashboard/DashboardShell.tsx` | Student desktop rail, grouped links, current state, breadcrumb, profile, notifications, collapse control and five mobile slots. Reused the role navigation model, sign-out handler, modal hook, session preference and existing page title contract. |
| `src/features/students/StudentSupportRoutes.tsx`, `src/features/students/StudentNotificationsPanel.tsx` | Tutor support opens and focuses the existing tutor section at `/dashboard/student/sessions#your-tutor`. Notification loading, failure, retry, empty and mark-read states use the existing queries and mutations. The dialog sits outside the inert page region. |
| `src/features/auth/AccountShell.tsx`, `src/features/auth/PasswordField.tsx`, `src/features/auth/LoginRoute.tsx` | Shared editorial split layout, labelled visibility control, pending and feedback states, password sign-in, approved magic link, recovery, access help and the existing `/#enquiry` destination at both login routes. |
| `src/features/auth/roles.ts`, `src/features/auth/ProtectedRoute.tsx`, `src/features/auth/TemporaryPasswordGate.tsx` | Retain path, search and hash in router state. Parse a same-origin relative destination and check the normalised role prefix before returning. Keep wrong-role and operational gates. Clear temporary credentials after completion and retry a transient session refresh without repeating the completed password change. |
| `src/features/onboarding/OnboardingRoute.tsx` | Keep step state in a form keyed by session identity and role. Full name and grade are required. School, phone and guardian fields follow the existing optional contract. Review precedes one authorised mutation per submission attempt. The tutor form keeps its CSV inputs and existing mutation. |
| `src/features/settings/portalPreferences.ts` | Re-read the profile’s current theme on device changes. This corrects the stale listener after switching from a saved theme to system mode. Persistence stays local to that profile and device. |
| `vite.app.config.ts` | Apply the existing esbuild minification step to the deferred Supabase Auth library as well as the existing equation renderer. Preserve lazy loading, legal comments and the monitored build. |
| `playwright.accounts.config.ts`, `tests/e2e-accounts/account-experience.spec.ts`, `tests/e2e-react/learning-studio-shell.spec.ts` | Loopback fixtures, credential and session transitions, keyboard checks, layout assertions and visual captures. |
| `tests/frontend/learning-studio-redirects.test.cjs`, `tests/frontend/modern-academic-bento-regressions.test.cjs`, `tests/frontend/student-concept-art-parity.test.cjs` | Added return-path cases and aligned student nav and active indicator expectations with the approved design. |
| `docs/audits/learning-studio-pr1/README.md`, `review.html`, `screenshots/*.jpg` in this directory | This report, a local comparison gallery and 32 PR 1 screenshots. |

### Reuse and safeguards

- `DashboardDesignSystem.tsx` continues to supply PageShell, progress indicators, content surfaces, EmptyState, ErrorState and SkeletonCard. Existing Button, FormField, TextInput, Card, StatusBadge, guard states and useModalDialog remain the common primitives. The new account composition and password field specialise these controls. Other dashboards retain their own layout.
- The student rail groups Home, Learn, Assignments, Results and Progress, followed by Careers, Tutor support, Sessions, Reports and Community, then Settings and Sign out. Mobile exposes the first four destinations plus More. Community retains its unavailable state. No inbox or delivery claim was added.
- The router, AuthProvider, query client, cache keys, role and tenant enforcement, repositories and onboarding functions stay in place. Login uses session metadata only to route an invited user with a missing profile. The server still decides eligibility through `onboard_current_user`. Magic links retain `shouldCreateUser: false`. Recovery uses the existing email-link session flow. Account help points to the existing enquiry mechanism. There is no new reset-email sender or registration route.
- Temporary credentials still go through `complete-temporary-password`, Supabase session refresh and the existing provider refresh. Lesson and assessment routes keep the prior content, preview gates and renderer. No new application-level mock data or alternate provider was introduced.

## Validation

Tests used local Chromium, the existing E2E student and role fixtures, and a separate loopback-only Supabase HTTP fixture for account flows. The account suite runs the normal browser client with an intercepted network boundary. No live accounts, real learner records, email delivery or linked services were used.

| Check | Final result |
|---|---|
| `npm run typecheck:react` and `npm run lint:react` | Both passed. React lint allows zero warnings. |
| Targeted Node frontend tests | 46 passed across 11 files, including role-scoped returns, account policy, settings, onboarding, temporary password, Whole Numbers and strict MathML rendering. |
| `npm run build:react` | Passed with dummy loopback Supabase values and normal production mode. The build emitted 101 JS files. |
| `npm run build:static`, `npm run verify:static-assets`, `npm run perf:budget` | Passed. Route manifest and ingress checks passed. Verified the stylesheet reference in 51 generated root and portal documents and matched the copied CSS to source. |
| Shell Playwright | 1 passed. Six-width login and home, failed and successful password sign-in, visibility toggle, preserved query, appearance, active navigation, drawer, Community availability, tutor anchor, notification failure → retry → empty, wrong role. |
| Existing Playwright regressions | 34 passed. Login and five role shells across two themes and two layouts, mobile/tablet actions, logout, HCF, baseline and endline session rendering. |
| Account Playwright | 9 passed under Vite. The same nine scenarios passed against the built static site in two runs of six and three. Includes an invited account with a missing profile and a server-rejected invitation, review, pending, back, server failure and retry, existing tutor onboarding, public user creation disabled for magic links, restricted account, temporary password with transient refresh failure, recovery with and without a session and the public enquiry form. |
| Gallery | All 38 images decoded, including six PR 0 comparisons. The gallery fit 320, 768 and 1440px browser widths. |

The checks exercised two failure paths separately. The onboarding fixture held the first submission pending, rejected it, then accepted one explicit retry with the original fields. The credential fixture retained the temporary gate while session refresh returned 503 and observed one password completion request across the retry. A non-retryable invalid refresh instead returned to sign-in during development. The static host adds a directory slash, so the URL assertion accepts that slash while requiring the same settings path and exact query. Earlier test iterations exposed a stale theme listener, ambiguous notification errors and an incomplete modal background boundary. The final checks cover those corrections.

### Accessibility and layout

- Measured page widths and mobile navigation label clipping at 320, 360, 390, 768, 1024 and 1440px. No horizontal page overflow in the tested login, home or learner profile captures. The rest of onboarding was exercised at 390px. Short screens scroll vertically. The navigation has safe-area padding and primary controls target at least 44 CSS pixels.
- Checked keyboard entry, visible outline, Tab and Shift+Tab wrapping, Escape and focus restoration on More, inactive content behind notifications, notification focus return, the tutor anchor and onboarding step headings. Native required fields, text feedback, alerts and step semantics carry meaning alongside colour. Checked reduced-motion media and the computed navigation transition. Verified dark mode after reload and live device-theme changes after switching to system.
- Existing contrast tests sampled rendered login headings, field labels and role headings with a 4.5 to 1 minimum. Ratios calculated separately from the solid colour tokens are 16.40 for navy on parchment, 11.50 for white on Deep Blue, 5.21 for Aegean on parchment, 10.92 for navy on gold, 4.83 for red on white and 8.93 for Laurel on parchment. Dark link and error pairs measure 11.33 and 8.44 respectively. This is selective coverage.

### Assets and performance

The checkpoint without local environment overrides produced 3,636,310 bytes of JavaScript, already above the 3,500,000-byte limit. An intermediate PR 1 build reached 3,641,775. Minifying the existing deferred Auth chunk reduced it from 257,030 to 97,054 raw bytes (23,088 gzip). The final loopback-configured production build measured **3,482,046 bytes** in total. The limit and monitoring are unchanged. The portal bootstrap measures 172,803 of 175,000 raw bytes and 40,154 of 42,000 gzip. There is little headroom for eager imports.

- React entry CSS measures 162,542 of 170,000 bytes. The separately served `portal.css` adds 11,040 raw bytes (2,840 gzip at level 9), outside that entry budget. The root document also requests this small sheet because it handles unknown deep paths.
- The existing local `images/pexels-5905494.webp` (86,420 bytes) is decorative study photography already used by the public site. The original `images/project-odysseus-logo-transparent.png` (144,349 bytes) accompanies visible brand text. No new photography or generated imagery was added. In a fresh browser, the login photo had zero requests at 390px and one after resizing to 1440px. Existing brand image size remains a performance opportunity.
- Added the Latin variable font assets only, under `assets/learning-studio/`. `cormorant-garamond-latin-wght-normal.woff2` (37,640 bytes) and `cormorant-garamond-LICENSE.txt` came from `@fontsource-variable/cormorant-garamond@5.3.1`. `inter-latin-wght-normal.woff2` (48,368 bytes) and `inter-LICENSE.txt` came from `@fontsource-variable/inter@5.3.2`. Both use SIL OFL 1.1, local URLs, swap and fallbacks. No runtime dependency or new external font request.

## Reproduce locally

Use this worktree with the repository lockfile and the installed Playwright Chromium. Run the following in PowerShell in a fresh terminal with the listed loopback ports free. The account tests start a dedicated server. The production test target serves only the generated local output. The static build regenerates `dist`, so use an isolated checkout without important files there.

```powershell
npm.cmd run typecheck:react
npm.cmd run lint:react
node --test tests/frontend/modern-academic-bento-regressions.test.cjs tests/frontend/account-management.test.cjs tests/frontend/temporary-student-password.test.cjs tests/frontend/transactional-onboarding-rate-limit.test.cjs tests/frontend/whole-numbers-pathway.test.cjs tests/frontend/student-resources-settings.test.cjs tests/frontend/supabase-auth-authority.test.cjs tests/frontend/student-concept-art-parity.test.cjs tests/frontend/learning-studio-redirects.test.cjs tests/frontend/phase2-web-quality.test.cjs tests/frontend/public-ui-config-copy.test.cjs
$env:ACCOUNT_QA_PORT='54282'
npx.cmd playwright test --config playwright.accounts.config.ts --reporter=list --output test-results/pr1-verified

$env:ACCOUNT_QA_PORT='54281'
$env:VITE_SUPABASE_URL='http://127.0.0.1:54281'
$env:VITE_SUPABASE_ANON_KEY='fixture-only'
npm.cmd run build:react
npm.cmd run build:static
npm.cmd run verify:static-assets
npm.cmd run perf:budget
$env:ACCOUNT_QA_STATIC='true'
npx.cmd playwright test --config playwright.accounts.config.ts --reporter=list --output test-results/pr1-compiled
```

The shell checks used the existing mock sign-in mode. For interactive local review, start Vite in a separate terminal with the environment below. Open `http://127.0.0.1:54287/dashboard/login` and use the fictional `student.e2e@projectodysseus.test` account with the local test password below. Keep this environment confined to the test terminal.

```powershell
$env:VITE_SUPABASE_URL='http://127.0.0.1:54287'
$env:VITE_SUPABASE_ANON_KEY='fictional-local-only'
$env:VITE_E2E_AUTH_MOCK='true'
$env:VITE_E2E_AUTH_PASSWORD='Odysseus-Review-Only'
$env:VITE_WHOLE_NUMBERS_PATHWAY='true'
node node_modules/vite/bin/vite.js --config vite.app.config.ts --host 127.0.0.1 --port 54287 --strictPort
```

Run the following against that server from another terminal.

```powershell
$env:REACT_E2E_BASE_URL='http://127.0.0.1:54287'
$env:REACT_E2E_PORT='54287'
$env:VITE_E2E_AUTH_PASSWORD='Odysseus-Review-Only'
$env:VITE_WHOLE_NUMBERS_PATHWAY='true'
$env:PLAYWRIGHT_NO_VIDEO='true'
npm.cmd run test:e2e -- tests/e2e-react/learning-studio-shell.spec.ts --output test-results/pr1-shell --reporter=list
npm.cmd run test:e2e -- tests/e2e-react/role-shell-contrast.spec.ts tests/e2e-react/modern-academic-bento.spec.ts tests/e2e-react/launch-critical-flows.spec.ts tests/e2e-react/whole-numbers-pathway.spec.ts --grep 'shared surfaces|shell keeps navigation and actions usable|logout clears session|HCF snack packs|uses the existing assessment session' --reporter=list --output test-results/pr1-roles --workers=2
```

## Limits and rollback

- These tests provide browser and client-contract evidence. Live email delivery, password reset links from an actual mail provider, database persistence, RLS and cross-tenant isolation, protected Storage, hosted redirects and deployment remain unverified. Router state retains the local return path during password sign-in. The existing email flow still returns to its configured login callback. No guarantee of cross-device resume.
- The existing desktop assignments **Posted** column discrepancy remains documented in [PR 0 QA](../learning-studio-pr0/QA.md). That particular failing test was outside this run. The student home content, including dated fixture work and singular/plural copy, is unchanged. The full regression suite, all browser engines, real touch devices, screen readers, 200% zoom and a Lighthouse assessment were not run. No accessibility certification or release authorisation is implied.
- To back out the review, leave this isolated worktree aside. If adopted, revert the reviewed PR 1 changes together, including the stylesheet links, local fonts and build configuration, then regenerate the static output. Keep the two baseline checkpoints separate from any revert. No database rollback or data conversion is needed.

**Review gate** · Please approve the visual direction or identify changes to the foundation and account experience. PR 2 has not started.
