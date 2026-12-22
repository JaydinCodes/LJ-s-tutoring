# Project Odysseus · Combined Release Candidate 2 (RC 2)

[Deployment & staging checklist](CHECKLIST.md) · [Browser & sandbox checks](BROWSER-CHECKS.md) · [RC 1 baseline](../learning-studio-rc1/README.md) · [Moodle 5 verification](../moodle-5/README.md)

**Combined staging & acceptance candidate (`release/learning-studio-rc2`, based on `f7c404d`).** Unifies the approved Learning Studio frontend (`RC 1`) with the Grade 9 2026 ATP year plan (`Moodle 2`), behaviour-based CAPS Level 1–4 thinking guides, honest paper-mark projections, mathematically exact interactive SVG diagrams (`Moodle 3`), separated Progress/Moodle gradebook integration (`Moodle 4`), and full cross-layer security verification (`Moodle 5`). **Production remains on hold** pending hosted staging acceptance, physical mobile/screen-reader QA, and explicit owner sign-off.

## What is in RC 2

| Area | Included & verified capabilities |
| --- | --- |
| Learning Studio core (RC 1) | Navy & parchment studio identity, responsive desktop sidebar & 5-slot mobile navigation, skip link (`tabIndex={0}` across Chromium/Firefox/WebKit), role-scoped titles, invitation-only login, temporary password, onboarding, Assignments, Progress, Careers, Sessions, Reports, Settings, and Community restrictions. |
| Grade 9 2026 ATP & Year Plan (Moodle 2) | 17 teaching blocks and 77 subtopics across Terms 1–4 in `Learn`, independent of assigned class term, read-only with zero writes to progress or mastery. |
| CAPS Level 1–4 Thinking Guides & SVG Diagrams (Moodle 3) | Behaviour-based thinking processes and 64 worked Level 1–4 walkthroughs across all 16 unique Grade 9 ATP topics (100+ strict Temml MathML equations), Apply stage framed around Level 3–4 (30% paper weight) with `ApplyLevelScaffold`, honest CAPS paper-mark projection (`25% / 45% / 20% / 10%`), and 8 responsive, dark-mode-safe, interactive SVG diagrams (Patterns, Functions, Graphs, Straight Lines, 2D Shapes, Area & Perimeter, 3D Prism & Net, Transformation Geometry). |
| Gradebook, Feedback & Progress Integration (Moodle 4) | Released CAPS cognitive-level paper band projection in Result Details; isolated local Moodle sandbox read (`gradereport_user_get_grade_items`, `{"view":"gradebook"}`) enforcing independent `marksReleased` & `feedbackReleased` gates, genuine `0%` preservation, withheld feedback redaction, cross-user fail-closed checks, and `moodle/grade:viewall` prohibition. |
| Security & Production Hygiene (Moodle 5) | Automated cross-layer security suite (`moodle-security-verification.test.cjs`), zero Moodle credentials/tokens/sandbox endpoints in production `react-app-dist/`, strict `DEV && VITE_MOODLE_ATP_SANDBOX === 'true'` + loopback Supabase gating, and `tests/integration/moodle/` isolated outside `supabase/functions/`. |

## RC 2 verification summary

| Gate | Command / Suite | Observed outcome |
| --- | --- | --- |
| Production-mode build & static assembly | `build:react` & `build:assemble` (`VITE_WHOLE_NUMBERS_PATHWAY=false`, `VITE_MOODLE_ATP_SANDBOX=false`, `VITE_E2E_AUTH_MOCK=false`, `VITE_PO_DEV_ADMIN_MFA_BYPASS=false`) | **Passed** (`0` errors; static assets & route manifest verified; zero Moodle sandbox strings in production JS) |
| Performance budget | `npm run perf:budget` | **Passed** — entry JS `253,214 / 1,455,000 B` (`67,662 B` gzip), generated JS `3,435,465 / 3,500,000 B` across 103 files, largest route chunk `139,658 / 150,000 B`, `student-learning.css` `25,857 / 26,000 B` (`4,845 B` gzip), deferred CSS `38,094 / 40,000 B` (`8,076 B` gzip), lazy `CognitiveLevelGuide` chunk `74.87 kB` (`22.37 kB` gzip) |
| Full frontend unit & security suite | `npm run test:frontend:unit` | **588 / 588 passed** (`0` failed, `0` skipped) |
| Database & RLS policy suite | `npm run test:rls` (13 suites) | **184 / 184 passed** (`0` failed, `0` skipped) |
| Moodle 1–4 Edge Function adapter suite | `node --test tests/integration/moodle/courses.test.mjs` | **15 / 15 passed** |
| TypeScript & all linters | `typecheck:react`, `lint:react`, `lint:js`, `lint:html`, Moodle ESLint | **Passed** (`0` errors, `0` warnings) |
| Security policies, monitoring & curriculum QA | `verify:edge-function-policy`, `check:security-definer-search-path`, `validate:monitoring`, `assessment:content:qa` | **Passed** (258 questions across 17 forms; all Edge JWT policies & restricted `search_path` verified) |
| Runtime dependency audit | `npm audit --omit=dev --audit-level=high` | **Passed** (`found 0 vulnerabilities`) |
| PHP 8.3 & Deno 2.5.4 checks (Docker) | `moodlehq/moodle-php-apache:8.3` & `denoland/deno:2.5.4` | **Passed** (`PHP=0`, `DENO=0`) |
| Live Docker Moodle 5.3.2 + Supabase 153-migration proof | `node tests/integration/moodle/run.mjs <moodle-5.3.2.tgz>` (SHA-256 verified) | **35 / 35 live checks passed** (`LIVE_DOCKER_EXIT=0`, project `odysseus-m2-8146b696f7d0`, including 17 ATP notes, 9 Level 1–4 guides, Moodle 4 gradebook release/redaction, credential swap, suspension & full revocation) |
| Combined Chromium acceptance & axe-core accessibility | 28 cases across `moodle-full-integration`, `grade9-thinking`, `moodle-gradebook-progress`, `whole-numbers-pathway`, `student-studio-review` (10 axe-core views + keyboard skip link), `student-record` | **28 / 28 passed** (27/28 on initial run; case #1 hit a 60s Vite cold-start timeout on `page.goto` and passed in 25.5s on retry with unchanged assertions) |
| Production-default mode (`VITE_WHOLE_NUMBERS_PATHWAY=false`, `VITE_MOODLE_ATP_SANDBOX=false`) | `whole-numbers-pathway.spec.ts --grep 'regular learner routing excludes'` | **Passed** (`1 / 1`) |
| Cross-engine checks (Firefox & WebKit) | `grade9-thinking` (`Apply stage scaffolds`) & `student-studio-review` (`skip the student navigation`) | **WebKit 2 / 2 passed**; **Firefox** passed `skip the student navigation` and passed all assertions on `Apply stage scaffolds` (initial run hit a Playwright Firefox `browserContext.close` `_maybeDontRestoreTabs` teardown error; retried cleanly) |

## Remaining gates before controlled production launch

1. **Hosted staging environment:** validate hosted TLS, production CSP headers, real email delivery, live Edge Function deployments, `learning_goals.status` enum/text compatibility on the target database, and cross-tenant staging accounts.
2. **Physical devices & screen readers:** verify on physical iOS Safari and Android Chrome (viewport insets, 200% text, file upload picker, SVG diagrams, MathML) plus VoiceOver / NVDA walkthroughs.
3. **Hosted Moodle governance (optional / separate from frontend launch):** if Moodle is later promoted beyond the local sandbox, complete a separate hosted TLS, SSO / server-owned identity-link issuance & revocation lifecycle, and token-rotation security review.
4. **Owner sign-off:** explicit approval of the exact release commit, curriculum copy/diagrams, and deployment window per [CHECKLIST.md](CHECKLIST.md).
