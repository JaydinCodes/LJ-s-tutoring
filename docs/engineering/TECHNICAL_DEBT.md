# Project Odysseus — Technical Debt Register

**Last Updated:** 2026-12-28 (Packet 10 Full System Audit)

Prioritised register of structural, dead-code, duplication, build, schema, asset, and test debt. Each item maps to a remediation packet without recommending rewrites of functional subsystems.

---

## 1. Repository, Branch & Migration Hygiene Debt

| Sev | Item & Files | Evidence / Impact | Recommended Action | Packet |
| --- | --- | --- | --- | --- |
| **Critical** | **Unfinished academic migration reconciliation** | The integration branch uses `d6e7560` and recovered the offline ingestion CLI. The preserved `1385ada` workspace still contains the conflicting `20261226120000` copy. | Verify the forward Question Bank candidate against the current schema, then reconcile remaining Content Analytics with Packet 09. | Packet 11B |
| **Medium** | **Oversized binary/review artifacts in repo** (`artifacts/` 271 MB local [50 tracked + 1,193 untracked incl. 90 MB ZIPs], `docs/audits/` 32.3 MB in `main`, root `Odysseus-Student-Portal-Whole-Numbers-Integrated.zip` 28 MB + 4 `.patch` files) | Bloats clone/fetch times and mixes scratch review zips with source. `.mypy_cache/` (15.1 MB) and `.ruff_cache/` are also unignored. | Remove root ZIPs/patches (`PRIV-01_frontend.patch`, `sec-01-retention-cleanup.patch`), archive visual audit screenshots outside git, ignore `artifacts/`, `.mypy_cache/`, `.ruff_cache/`. | Packet 15 |
| **Medium** | **Tracked historical scratch/snapshot folders** (`migration-hold/secure_retention_cleanup.sql`, `local-supabase-snapshot/`, `work/`, `output/`, `reports/qa/`, `supabase/migrations/supabase/migrations/20260830014000_student_learning_runner.sql`, `.openai/hosting.json`) | Confuses recursive searches, migration tooling, and audits. Nested migration is a byte-identical duplicate. | Verify zero CI/doc references and delete obsolete scratch directories and nested duplicate migration. | Packet 15 |
| **Medium** | **Schema snapshot and type drift** | The schema inventory check now normalises checkout line endings. Historical snapshots and the generated public API type need reconciliation with the integrated migrations. | Verify references before removing or archiving stale snapshots. Generate `public.generated.ts` against the isolated database. | Packet 15 |
| **Low** | **Case-sensitive filename & encoding hygiene** (`AGENTS.MD` uppercase; `scripts/check-migration-encoding.sh` unwired & fails on historical `??` comments) | Case-sensitive Linux tools expecting `AGENTS.md` miss `AGENTS.MD` (which also concatenates 3 doc blocks); mojibake checker is never run in CI. | Rename `AGENTS.MD` -> `AGENTS.md` and consolidate sections; scope `check-migration-encoding.sh` to new migrations and wire into CI. | Packet 15 |

---

## 2. Legacy Shells, Dead Code & Unused Assets

### 2.1 Dead / Unreferenced Source Files (`0` Runtime Imports in `src/`)
| File | Size / LOC | Notes | Target Packet |
| --- | --- | --- | --- |
| `src/features/admin/AdminUsersRoute.tsx` | 306 LOC | Replaced by `AdminAccountManagementRoute.tsx` (1 legacy regex test ref) | Packet 15 |
| `src/features/assignments/RubricBuilder.tsx` | ~180 LOC | Removed from `AssignmentDistributionForm`; decide to re-enable or delete | Packet 14 |
| `src/features/students/studentCommunityRepository.ts` | 128 LOC | Dormant while Community is locked (`AUTH-02`) | Retain only if behind explicit feature plan; otherwise archive |
| `src/types/studentApiContracts.ts` | 185 LOC | Legacy Fastify API response parser (unused import in `studentResultsRepository.ts:2`) | Packet 15 |
| `src/components/animations/Reveal.tsx` | ~70 LOC | Only consumer of `@gsap/react`; dead `data-reveal-child` attrs left in `PublicRoutes.tsx` | Packet 15 |
| `src/components/ui/Button.tsx` | ~60 LOC | Superseded by `PremiumButton` / `.academy-btn` | Packet 15 |
| `src/features/payments/` | Empty dir | Zero files; finance/invoicing/payroll live under `src/features/admin/` | Packet 15 |
| `src/features/learning/{activityResolver,learningJourneyDecision,olaNextStepSelector}.ts` | ~500 LOC | Test-only legacy decision helpers superseded by Postgres RPCs / `learningDecisionEngine.ts` | Packet 14 |
| `assets/{student/community.js,analytics-module.js,lib/sanitize.js,tailwind-input.css}` | ~8.3 KB | `community.js` imports nonexistent `/assets/common.js`; `sanitize.js` & `tailwind-input.css` have 0 runtime consumers | Packet 15 |

### 2.2 Dead Exports & Unreachable Blocks Inside Active Files
- `src/features/students/StudentPathwayBuilderComponents.tsx` (25.4 KB): **7 of 11 exports unused** (`ApsSummaryPanel`, `SubjectEvidencePanel`, `PathwayJourney`, `ProgrammeComparison`, `ImprovementPanel`, `AlternativeRoutes`, `OdiePathwayCallout`).
- `src/features/students/StudentDashboardComponents.tsx`: **8 legacy components unused** (`StudentWelcomeCard`, `ProgressSummaryCards`, `TodayBattlePlan`, `AssignmentsDueSection`, `AssignmentDueCard`, `SubmissionPreview`, `SubmittedAssignmentsList`, `LatestResultsCard`), stranding `GreekHeroCard`, `InsightCard`, `TimelineCard` in `DashboardDesignSystem.tsx`.
- `src/features/students/StudentSupportRoutes.tsx:274-403`: Dead duplicate `StudentSettingsRoute` (hardcoded fake preferences), `SettingsGroup`, `SettingsRow`, `ReportHistoryCard`, `ReportTile`, plus 4 unused form imports.
- `src/features/students/StudentResultsRoute.tsx`: Dead helpers `consistencyScore`, `PremiumResultMetric`, `ClassAnalyticsSummary`, `DistributionBars`, `SubjectSummaryGrid`.
- `src/features/admin/AdminOperationsRoutes.tsx:232-244`: Dead duplicate `AdminResultsRoute` stub (plus live placeholder stubs `AdminReconciliationRoute` & `AdminOpsRunbookRoute`).
- `src/features/admin/AdminStudentsRoute.tsx:816-964` (~250 LOC) & `AdminTutorsRoute.tsx:816-940` (~125 LOC): Unreachable create-user forms (`showCreateStudent` / `inviteOpen` never set `true`).
- `src/features/learning/LearningExperienceDesignSystem.tsx`: `PrimaryNextStep`, `PracticeQuestionFrame`, `PracticeFeedback` have 0 callers.
- `src/features/learning/learningDecisionEngine.ts:332-454`: `evaluateMisconceptionEvidence` & `evaluateDiagnosticEvidence` have 0 runtime callers.
- `src/app/routeManifest.ts` (`appRoutes`, `routePath`), `src/components/dashboard/dashboardStyles.ts` (4 unused class exports), `src/styles/tailwind.css` (`.split-title`, `.safe-bottom-padding`).

### 2.3 Unreferenced & Oversized Static Media (`images/`)
| File | Size | Issue | Action |
| --- | ---: | --- | --- |
| `images/dashboard/odie-pathway-mascot.png` | 1,202 KB | Unoptimized PNG rendered in 4 career/pathway views; unbudgeted | Convert to responsive WebP (< 80 KB) |
| `images/IMG_0021.heic` | 1,191 KB | Unreferenced raw iPhone photo copied to `dist/images/` | Delete |
| `images/aaliyah.jpeg` | 786 KB | Unoptimized tutor portrait (`PublicRoutes.tsx:91`); omitted from `perf:budget` | Convert to WebP (~60 KB) & add to budget |
| `images/bg_video-optimized.mp4` | 696 KB | Unreferenced in `src/` (budget/test ref only); shipped to `dist/` | Delete & update budget test |
| `images/tutoring-study-pexels-6503156.jpg` | 209 KB | Unoptimized JPEG (`AboutContent.tsx:114`) | Convert to WebP |
| `images/project-odysseus-logo-crisp.png` | 148 KB | Zero references anywhere; shipped to `dist/` | Delete |
| `images/odysseus-hero-fallback.webp` | 95 KB | Zero `src/` refs (budget/test ref only) | Delete & update budget test |
| `images/jaydin-morrison.webp` | 77 KB | Replaced by `jaydin-morrison-20260812.webp`, yet still budgeted instead of active file | Delete & budget active filename |
| `images/og-image-placeholder.svg` | 1.3 KB | Placeholder SVG used as production `og:image` (unsupported by social crawlers) | Replace with 1200×630 PNG/JPG |
| `images/careers/*` (`[PROD]`) | 9,910 KB | 138 WebP files copied into `dist/`; largest `-960.webp` files reach 189 KB | Audit compression & consider CDN/object-storage serving |

---

## 3. Duplicated Business Logic & Competing Implementations

| Domain | Competing Implementations | Risk / Cost | Consolidation Direction | Packet |
| --- | --- | --- | --- | --- |
| **Lesson UI & Curriculum Content** | DB-backed runner vs `WholeNumbersStudio.tsx` vs `WholeNumbersPathway.tsx` vs `FormulaPathway.tsx` (10 hardcoded `*Content.ts` files overriding DB `learning_skill_content`) | Admin content edits ignored; 3 overlapping lesson shells; ~450 KB hardcoded TS | Retire `WholeNumbersStudio`, merge `WholeNumbersPathway` onto `FormulaPathway`, define clear DB vs code ownership | Packet 14 |
| **Math Rendering** | `LearnerMath.tsx` (strict `\(...\)`/`\[...\]`) vs `AcademicQuestionIntakePanels.tsx:16` (`QuestionMath` heuristic auto-conversion) | Questions passing Admin preview render raw LaTeX for learners | Single shared `<MathText>`; normalise TeX delimiters on save/import | Packet 14 |
| **Assignment Marking** | `AssignmentMarkingWorkspace.tsx` (AI/maths) vs `TutorSubmissionReviewCard.tsx` / `AdminResultsRoute:MarkEditPanel` | Missing `learningAction` in workspace; mismatched mark vs `%` labels | Unify feedback contract & mark units across marking surfaces | Packet 14 |
| **Tutor Session Management** | `SchedulingCalendar.tsx` (`/dashboard/tutor/sessions`) vs `TutorOperationsRoutes.tsx` (`/dashboard/tutor/session-reports`) | Orphaned route, broken `TutorLearnerBriefRoute` link, drifted `learnerStruggles` field, missing group-session support | Merge `learnerStruggles` into `SchedulingCalendar` completion workflow & retire legacy route | Packet 13 |
| **UI Primitives & Shells** | Two `ErrorState`s (`State.tsx` vs `DashboardDesignSystem.tsx`); `PageShell` vs raw `DashboardShell`; 3 modal implementations (2 missing focus trap/Escape) | Inconsistent tab titles, broken dark mode, a11y defects, 403 error buttons | Standardise on one accessible `ErrorState`, shell title sync (partially done in `[PROD]`), and `useModalDialog` / `<dialog>` | Packet 13 |
| **Data Fetching & Date Helpers** | TanStack Query vs `useAsyncResource`; duplicated UTC-buggy `mondayOf()` (`studentReportsRepository`, `tutorOperationsRepository`) & local-TZ `normalizePayrollWeekStart` | Stale caches, duplicate polling, midnight–02:00 SAST date drift | Extract shared SAST date utility; migrate remaining dashboard reads to shared query keys | Packet 13 |
| **Moodle Function Copy (`[PROD]`)** | `supabase/functions/moodle-courses/` vs `tests/integration/moodle/supabase/functions/moodle-courses/` | Test harness can drift from deployed Edge Function | Import production handler directly in integration test harness | Packet 12 |

---

## 4. Dependencies, Build & Performance Debt

- **Unused / redundant runtime dependencies (`package.json`):** `@gsap/react` (dead), `sonner` (`<Toaster />` mounted with 0 `toast()` calls), `overrides.vitest` (not installed), `@emotion/is-prop-valid` (0 direct imports; peer-dep pin), `gsap` + `lenis` (`SmoothScroll` runs only in `PortalApp` dashboards, causing `data-lenis-prevent` hacks on 8 modals), `motion` (used in 1 file only; `vite.app.config.ts:104` hardcodes `/node_modules/framer-motion/` chunk matching).
- **Dead CSS build & `?inline` budget evasion:** `npm run build:css` builds unused `dist/assets/tailwind-input.css`; `[PROD]` hides CSS inside JS chunks via `?inline` `<style>` in 6 components (entrenching `style-src 'unsafe-inline'`) and bundles Mafs CSS globally into entry `tailwind.css:284-381`; `App.tsx:77` loads `/react-app-dist/student-learning.css` without `?v=` cache-busting; `build-static.js:291` preloads `PublicRoutes.css?v=...` (verify exact match).
- **Bundle leakage:** `src/lib/e2e/mockRoleData.ts` (~600 LOC) is retained in production chunk `react-app-dist/chunks/assignment-mutations-*.js` because `isE2EAuthMockEnabled()` is an imported helper rather than an inline `import.meta.env.DEV` guard.
- **Dev/QA dependency advisories:** Full `npm audit` = **45 vulnerabilities** (2 low, 17 moderate, 25 high, 1 critical across `vite@5`, `@lhci/cli`, `pa11y-ci`, `puppeteer`, `linkinator`, `@typescript-eslint`; prod `--omit=dev` = **0**). `eslint@8.57.0` is EOL.

---

## 5. CI/CD, Scripts & Test Infrastructure Debt

- **Theatrical release gates:** `scripts/collect-release-evidence.js:27-45` hardcodes 6 `'passed'` statuses; `scripts/generate-rollback-plan.js` stamps `Owner: TBD` from retired Fastify/Arcade `ROLLBACK_PLAN_TEMPLATE.md`.
- **Static-only unit tests:** 96/121 (`79.3%`) files in `tests/frontend/` are pure `fs.readFileSync` string/regex checks (only 2/121 are pure behavioral). `tests/audit/visual-sweep.spec.ts:114` has a fatal syntax error and is unwired; `tests/release-evidence*.test.cjs` and `tests/academic_ingestion/*.py` are not run in CI.
- **CI blind spots & waste:** `verify-edge-function-policy.cjs` omits 2 JWT functions (`evaluate-learning-attempt`, `dispatch-notification-outbox`); `test-local-edge-function-auth.cjs` omits 7–8 functions; `check-security-definer-search-path.cjs` skips `< 20260812` (64 functions) and misses `$tag$` delimiters; `lint:js` skips 38 `.cjs` scripts, `sw.js`, and `worker.mjs`; `.eslintrc.js:179` disables `@typescript-eslint/no-unused-vars` for `src/`; `.husky/` has 0 active hooks; `release-gates.yml` downloads Chromium 3× without cache, mutates docs via `--write` QA scripts, skips Term 2 QA, and duplicates Deno checks with `security-stack.yml`; `preview-deploy.yml:67` uses empty `github.event.pull_request.number` on `workflow_dispatch`; `lighthouserc.js` uploads reports to public storage and audits only `/`.
- **Database pgTAP gaps:** Missing schema-wide `relrowsecurity = true` invariant; missing suspended-`account_status` helper tests; missing post-Nov-2026 POPIA deletion integration test; zero pgTAP suites for `client_communications`, `tutoring_scheduling_and_attendance`, `tutor_deletion_workflow`, and `math_marking_engine`.
- **One-off scripts & legacy secrets:** 8 one-off Grade 9 generator/publish scripts left in `scripts/` (including `publish-grade9-term1-owner-authorized.sql`); 3 retired April-2026 GitHub production secrets (`API_DEPLOY_COMMAND`, `DATABASE_URL`, `DATABASE_TEST_URL`).
