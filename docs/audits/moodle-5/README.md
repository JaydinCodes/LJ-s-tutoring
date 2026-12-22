# Moodle 5 • Full Integration and Security Verification

**Scope** — local review branch `feat/moodle-5-full-verification` on Moodle 4 (`36191b6`). Completes end-to-end integration and security verification across the entire Moodle 0–4 chain (`courses`, `notes`, `question-levels`, `gradebook`), the Project Odysseus React portal, Supabase security guardrails, production bundle hygiene, and cross-role isolation. Production stays on hold pending RC 2 staging acceptance and owner approval.

## Integrated Moodle 0–5 security & authority matrix

| Domain / Layer | Authoritative Owner | Moodle Sandbox Scope | Verified Invariant |
| --- | --- | --- | --- |
| Sign-in, JWT, onboarding, temporary password, roles | Supabase Auth + Portal RLS | None | Caller JWT verified before AND after every Moodle call; non-student roles (`tutor`, `admin`, `parent`, `ngo_partner`), pending onboarding, suspended/inactive accounts and temp-password users fail closed with `401`/`403` before any Moodle request. |
| Tenant & class scope | Supabase `class_enrollments` + org helpers | Server-owned unique links only | Intersection of active portal classes and visible Moodle enrolments; same-school peer with Moodle enrolment alone returns empty list; cross-org/duplicate mappings fail closed. |
| Course content & Level 1–4 thinking guides | Portal curriculum + CAPS Level 1–4 engine (`grade9CognitiveLevels.ts`, `Grade9TopicDiagrams.tsx`) | Read-only `core_course_get_contents` (`excludecontents=1`) | Plain-text allowlist match on server-owned `(section, module)` IDs; zero raw Moodle HTML; `COMPLETION_DISABLED`; reading never writes progress or mastery. |
| Gradebook, feedback & Progress | Supabase `studentResultsRepository.ts`, marking review RPCs & `StudentProgressRoute.tsx` | Read-only `gradereport_user_get_grade_items` (own `userid` only) | Separate `marksReleased` and `feedbackReleased` portal gates; genuine `0%` preserved; withheld feedback redacted; hidden/unmapped items omitted; cross-user rows & HTML tampering fail closed `503`; `moodle/grade:viewall` prohibited; never averaged into official portal marks or exposed to guardians/APS/reports. |
| Production build & deployment boundary | `vite.app.config.ts` + `deploy-production.yml` | Strictly outside `supabase/functions/` | Built `react-app-dist/` contains zero `moodle-courses`, `wstoken`, `MOODLE_FIXTURE`, or `http://moodle` strings; all client hooks require `DEV && VITE_MOODLE_ATP_SANDBOX === 'true'` + loopback Supabase + `gcTime: 0`, `staleTime: 0`, `retry: false`. |

## Full verification evidence

| Gate | Command / Suite | Result |
| --- | --- | --- |
| Full frontend unit & security suite | `npm run test:frontend:unit` (includes [moodle-security-verification.test.cjs](../../../tests/frontend/moodle-security-verification.test.cjs), `grade9-cognitive-levels`, `moodle-gradebook`, `student-results-routes`, RLS, auth & marking tests) | **588 / 588 passed** (`0` failed, `0` skipped) |
| Moodle 1–4 Edge Function adapter unit suite | `node --test tests/integration/moodle/courses.test.mjs` | **15 / 15 passed** |
| Live Docker Moodle 5.3.2 + Supabase 153-migration proof | `node tests/integration/moodle/run.mjs <moodle-5.3.2.tgz>` (SHA-256 verified) | **35 / 35 live assertions passed** (`LIVE_DOCKER_EXIT=0`, including independent sign-ins, 17 ATP notes, 9 Level 1–4 guides, Moodle 4 gradebook release/redaction, credential swap, suspension & full revocation) |
| PHP 8.3 & Deno 2.5.4 checks | `moodlehq/moodle-php-apache:8.3` (`php -l`) & `denoland/deno:2.5.4` (`deno check` + `deno lint`) | **Passed** (`PHP=0`, `DENO=0`) |
| TypeScript & all linters | `typecheck:react`, `lint:react`, `lint:js`, `lint:html`, `eslint "tests/integration/moodle/*.mjs"` | **Passed** (`0` errors, `0` warnings) |
| Production build, static assembly & performance budget | `build:react`, `build:assemble`, `perf:budget` | **Passed** — `student-learning.css` `25,857/26,000 B`, deferred CSS `38,094/40,000 B`, generated JS `3,435,465/3,500,000 B`, route manifest & static assets verified |
| Supabase security & content gates | `verify:edge-function-policy`, `check:security-definer-search-path`, `validate:monitoring`, `assessment:content:qa` | **Passed** (258 questions across 17 forms; all Edge JWT policies & restricted `search_path` verified) |
| Full cross-surface Playwright QA | [moodle-full-integration.spec.ts](../../../tests/e2e-react/moodle-full-integration.spec.ts) | Verified Learn (Moodle 2 notes + Moodle 3 Level 1–4 + SVG diagrams), Apply (Level 3–4 scaffold), Progress (separated Moodle 4 gradebook), non-student role isolation (`tutor` & `parent` = 0 Moodle calls), zero console/page errors, zero overflow |

### Screenshots

- Learn Year Plan + Moodle 2 note + Moodle 3 Level 3 prompt + Patterns SVG diagram: [1440 px](screenshots/m5-learn-1440.png)
- Whole Numbers Apply Level 3–4 thinking scaffold: [390 px](screenshots/m5-apply-390.png)
- Progress with separated Moodle 4 gradebook & feedback: [1440 px](screenshots/m5-progress-1440.png)

## Remaining items before RC 2 / Production launch

- **Hosted staging & RC 2 acceptance:** real hosted TLS, SSO / production identity-link issuance & revocation lifecycle, hosted gateway routing, and physical iOS Safari / Android Chrome + screen-reader verification remain required before any production rollout.
- **Database & curriculum governance:** Terms 3–4 published skill/lesson packs and server-side cognitive-level tagging on formal assessments require separate reviewed migrations and owner publication approval.
- **Rollback:** revert `feat/moodle-5-full-verification` (or any individual Moodle branch back to RC 1 `6d7e13a`). Zero production database migrations, production Edge Functions, or hosted Moodle changes were applied.
