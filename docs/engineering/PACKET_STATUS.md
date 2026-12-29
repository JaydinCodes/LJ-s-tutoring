# Project Odysseus — Development Packet Status Register

**Last Updated:** 2026-12-29

**Authoritative Production Commit:** `main` @ `d6e7560` (deployed `2026-12-28T01:10:40Z`, GitHub Actions run `52200277216`, tree `a66f4a66...` = `feat/packet-09-educational-quality` `eb2d462`)

**Checked-Out Local Workspace:** `feature/whole-numbers-pathway` @ `1385ada` + uncommitted local Academic Ingestion / Question Bank / Analytics files (**31 PRs behind `main`**)

> **Purpose:** Maintain a single truthful record across all Project Odysseus workstreams so subsequent packets do not repeat completed work, re-introduce fixed bugs, or collide on migration timestamps.

---

## 1. Completed & Deployed Tracks (Do Not Repeat)

### Track A — Platform & Operations Packets (`01`–`08` + Account/Assignment Closure)
Delivered in commits `99d1e40` and `0a4d539` (merged via PR `#146`, Dec 17, 2026). All migrations applied on remote Supabase (`jscrgpwyniphagitliuz`).

| Packet / Module | Scope Delivered | Status | Remaining Audited Follow-Ups |
| --- | --- | :---: | --- |
| **Ops Packet 01 — Admin Finance** | 4-tab ledger, `admin-finance` Edge Function, ZAR cent-safe totals, CSV export | **DEPLOYED** | Wildcard CORS (`Packet 11A`), `ErrorState` `dashboardHref` (`Packet 13`) |
| **Ops Packet 02 — Student Invoicing** | Draft/issue/void lifecycle, billable session claiming, `admin-invoicing` PDF + storage | **DEPLOYED** | Unpaid invoices in retention cleanup (`Packet 11A`) |
| **Ops Packet 03 — Tutor Management & Payroll** | Weekly payroll, integrity checks, period locking, `admin-payroll-payslip` PDF | **DEPLOYED** | Remove `"Packet 01 Finance"` UI text, fix TZ & negative corrections (`Packet 13`); add payslip bucket to tutor deletion (`Packet 11A`) |
| **Ops Packet 04 — Client Communications** | Transactional outbox, Resend + WhatsApp Cloud API, `dispatch-communications`, `communication-webhook` | **DEPLOYED** | Fix webhook `NaN` Svix bypass & swallowed RPC errors (`Packet 11A`); add pagination & template version lock (`Packet 13`); POPIA erasure coverage (`Packet 11A`) |
| **Ops Packet 05 — Student & Guardian Management** | Guardian directory, history panels, notes & enrolment metadata | **DEPLOYED** | Clean unreachable create forms (`Packet 15`); add new `students` PII columns to erasure (`Packet 11A`) |
| **Ops Packet 06 — Tutoring Scheduling & Attendance** | Atomic recurrence, group sessions, conflicts, attendance, approvals | **DEPLOYED** | Fix month overflow window, deallocated UUID fallback, modal a11y & retire duplicate `/session-reports` (`Packet 13`); add `session_participants` to POPIA (`Packet 11A`) |
| **Ops Packet 07 — Academic Progress & Reports** | `student_progress_reports`, `progress-report-pdf`, admin/parent views | **DEPLOYED** | Add `student-progress-reports` bucket & table to POPIA erasure (`Packet 11A`); surface Parent error state (`Packet 13`) |
| **Ops Packet 08 — Admin Executive Dashboard & Readiness** | Executive KPIs, charts, global search, readiness indexes | **DEPLOYED** | Debounce global search, fix negative profit clamp & chart keyboard a11y (`Packet 13`) |
| **Ops Closure — Accounts, Allocations & Math Marking** | Central account management, allocation history, assignment distribution, Gemini/OpenAI math marking reviews (`0a4d539`) | **DEPLOYED** | Fix remaining `current_*` `account_status` helpers (`Packet 11A`); unify marking `learningAction` & rubric decision (`Packet 14`) |

### Track B — Learning Studio UI Redesign, Moodle 5.3 LTS & Grade 9 Terms 1–4 Pathways
Delivered in PRs `#147`–`#165` (Dec 21–27, 2026; merged and deployed to `main`).

| Workstream | PRs | Status | Remaining Audited Follow-Ups |
| --- | --- | :---: | --- |
| **Learning Studio UI Redesign (`PR 0`–`5` / `RC1`–`RC2`)** | `#147`, `#148`, `#154`, `#155` | **DEPLOYED** | Fix `isPortalRoute` shell split, `queryClient.clear()`, recovery flow, orphan routes & static shells (`Packet 13`); eliminate `?inline` CSS budget evasion (`Packet 15`) |
| **Moodle 5.3 LTS Integration (`Moodle 0`–`5`)** | `#149`, `#150`, `#151`, `#152`, `#153`, `#155`, `#156` | **DEPLOYED (NEEDS STABILISATION)** | POPIA erasure for Moodle links/tokens/accounts (`Packet 11A`); fix live 403 unlinked banners, `<p>` label 503, `admin-moodle-sync` partial failures & Azure hardening (`Packet 12`) |
| **Grade 9 Term 1–4 Formula Pathways & Graphing (`mafs`, `chart.js`, 3D)** | `#150`, `#157`, `#158`, `#159`, `#161`, `#163` | **DEPLOYED** | Reconcile ~450 KB hardcoded TS content vs DB `learning_skill_content`; retire `WholeNumbersStudio`/`WholeNumbersPathway` overlap (`Packet 14`) |
| **Careers Catalogue Expansion & Artwork** | `#160`, `#162` | **DEPLOYED** | Fix Odie concurrent stream & 1,200-char bug (`Packet 13`); optimise 9.9 MB `images/careers/` & 1.2 MB `odie-pathway-mascot.png` (`Packet 15`) |
| **Grade 9 Independent Practice & Worksheet Library** | `#164`, `#165` | **DEPLOYED (POPIA BLOCKER)** | Fix `independent_practice_questions` `ON DELETE RESTRICT` POPIA crash (`Packet 11A`); preserve retry UUID (`Packet 14`) |

### Track C — Grade 9 Learning Delivery, Mastery, Revision & Quality (`Packets 06A`–`09`)
Delivered in PR `#168` (`d6e7560`, merged & deployed Dec 28, 2026; migrations `20261228100000`–`20261228140000` live on remote DB).

| Packet | Scope Delivered | Status | Remaining Audited Follow-Ups |
| --- | --- | :---: | --- |
| **Packet 06A — Learning Delivery Standards** | `docs/content/LEARNING_DELIVERY_STANDARDS.md`, delivery structure | **DEPLOYED** | None blocking |
| **Packet 06B — Grade 9 Instructional Coverage** | Follow-through practice items & release (`20261228100000`, `20261228101000`) | **DEPLOYED** | Reconcile static vs DB content ownership (`Packet 14`) |
| **Packet 06C — Guided Bank Progression** | Stable pinned practice versions & dynamic hint limits (`20261228110000`) | **DEPLOYED** | Fix POPIA FK blocker on practice tables (`Packet 11A`) |
| **Packet 07 — Assessment & Mastery Intelligence** | `GRADE9-EVIDENCE-MASTERY-V2` + `evaluate-learning-attempt/masteryEvidence.ts` (`20261228120000`) | **DEPLOYED** | Fix idempotent replay returning `evaluation: null`, DB `question_type`, input validation & rate limit (`Packet 14`) |
| **Packet 08 — Spaced Revision** | `StudentRevisionArea.tsx`, 4/14/28/56-day retention cadence + 51 variants (`20261228130000`, `20261228131000`) | **DEPLOYED** | Re-assert explicit grants on `SECURITY DEFINER` `get_skill_mastery_evidence_input` (`Packet 11A`) |
| **Packet 09 — Educational Quality Reporting** | `AdminEducationalQuality.tsx`, `20261228140000`, `docs/content/EDUCATIONAL_QUALITY.md` | **DEPLOYED** | Add `/dashboard/admin/assessments` static shell & nav link (`Packet 13`) |

---

## 2. Unmerged / In-Flight Local Work (Requires Reconciliation)

### Track D — Academic Content Ingestion, Question Bank & Analytics

Recovery uses the current `main` schema. The original `feature/whole-numbers-pathway` workspace remains intact for comparing unpublished work.

| Local Packet | Files in Dirty Workspace | Status | Blocker / Conflict |
| --- | --- | :---: | --- |
| **Academic Packet 01 — Document Ingestion CLI** | `scripts/academic_ingestion/*`, `tests/academic_ingestion/*`, `docs/content/ACADEMIC_DOCUMENT_INGESTION.md` | **RECOVERED LOCALLY (`94f09e7`)** | 20 synthetic unit tests passed. Source pilot still below the bulk gate for memo matching, notation and diagram localisation. |
| **Academic Packet 02 — Question Bank & Review UI** | `src/features/admin/AcademicQuestionBank*.tsx`, `20261229130000_academic_question_bank_review.sql` | **RECOVERED LOCALLY (`ab0d3c1`, `b6b58d0`)** | The reviewed migration uses a unique version and Question Bank previews share the learner maths renderer. Draft import and review passed isolated checks. |
| **Academic Packet 03 — Library Batch Processing** | `scripts/academic_ingestion/{library_reporting,review_packets,coverage,packages}.py` | **CORE RECOVERED LOCALLY (`94f09e7`)** | Packaging breadth and unplaced-skill reconciliation remain open. |
| **Academic Packet 04 — Independent Practice (Early Draft)** | `20261227120000_independent_learning_practice.sql` | **SUPERSEDED BY PR #164** | Preserved the released SQL and the original workspace copy. The differences include catalogue availability and the practice-start RPC contract. |
| **Academic Packet 06 — Content Analytics** | `src/features/learning/AcademicContentAnalytics.tsx`, `20261227130000_academic_content_analytics.sql` | **SUPERSEDED BY PACKET 09** | Reconciled in `docs/content/EDUCATIONAL_QUALITY.md`. Retired reserved timestamp `20261229131000`; tutor/class cohort analytics and short incorrect response text deferred as separate privacy decisions; per-attempt `observations` dropped. |

### Open GitHub PRs (Observed `2026-12-28`)
- **PR `#167`** (`fix/student-hover-sidebar`): Hover-reveal desktop sidebar rail — review against `main`.
- **PR `#166`** (`fix/grade9-practice-availability`): Explain Grade 9 practice access errors — review against `main`.
- **13 open Dependabot PRs** (`#70`–`#126`, Sept–Nov 2026): Refresh after Packet 15 tooling upgrades.

---

## 3. Current Packet

| Packet | Title | Status | Outputs |
| --- | --- | :---: | --- |
| **Packet 10** | **Full Project Odysseus System Audit** | **COMPLETED (`2026-12-28`)** | `docs/audits/SYSTEM_AUDIT.md`, `docs/architecture/FEATURE_INVENTORY.md`, `docs/engineering/TECHNICAL_DEBT.md`, `docs/engineering/PACKET_STATUS.md` |
| **Packet 11A** | Security, authorization and privacy | **VERIFIED (OWNER DECISION PENDING)** | Verified on isolated WSL Supabase stack (`http://127.0.0.1:58321`, built from `b8e8323` with all 177 migrations & 1,479 pgTAP assertions): `scripts/verify-local-retention-e2e.cjs` passed end to end (dry-run manifest, fail-closed `55000`, partial Storage cleanup retry, tenant isolation, retained record preservation); `scripts/test-local-edge-function-auth.cjs` passed all 19 Edge Functions plus unallocated-tutor, learner-restricted-memo, and cross-org negative checks; `verify:edge-function-policy` and `check:security-definer-search-path` passed. Approved/paid payslip PDFs remain under existing policy pending finance-owner retention/disposition decision documented in `docs/compliance/DATA_RETENTION_AND_DELETION.md`. |
| **Packet 11B** | Repository and migration reconciliation | **COMPLETED** | Reused `b8e8323` evidence (177 migrations, 42 pgTAP suites / 1,479 assertions, exact CLI `2.111.0` public type match). Older Content Analytics draft reconciled against Packet 09 in `docs/content/EDUCATIONAL_QUALITY.md`; reserved timestamp `20261229131000` retired; `supabase:docs:check` passed. |
| **Packet 12** | Moodle stabilisation | **LOCAL VERIFIED (CUTOVER APPROVAL PENDING)** | 22/22 Moodle unit/contract tests and 3/3 Playwright Moodle E2E tests passed; read-only HTTPS probes confirmed `https://moodle.projectodysseus.live` login (200) and REST token rejection (200 `invalidtoken`). Azure Managed Identity ACR pull, PostgreSQL outbound-IP/VNet firewall replacement, dual-location `VITE_MOODLE_LIVE_ENABLED` kill switch, and `< 2026122900` fail-closed rollback documented in `ops/moodle/README.md`. Blocked on owner approval for Azure cutover + approved synthetic learner/token for deployed plugin verification. |
| **Packet 13** | Portal reliability and role UX | **IN PROGRESS (FIXES APPLIED, FINAL RERUN PENDING DOCKER)** | Fixed `SchedulingCalendar` modal Escape/focus trap and deallocated learner label, added 250ms debounce to `AdminGlobalSearchDialog`, and fixed a real tutor Teach Calendar RLS join bug in `schedulingRepository.ts` (queries `sessions` directly instead of `security_invoker` view joining `students`). `playwright.accounts.config.ts` passed 10/10 across desktop and 390px mobile. Real-Supabase `packet13-portal-journeys.spec.ts` passed account switching (desktop & mobile) and parent/NGO isolation (desktop) before exposing the calendar bug; final 8/8 rerun pending local Docker/Supabase restart after host reboot. |
| **Packet 14** | Learning, curriculum and assessment | **COMPLETED (BULK INGESTION FAIL-CLOSED)** | Recorded full `T1-WN-01`..`T1-WN-19` & Term 1–4 pathway equivalence matrix in `docs/content/GRADE9_INSTRUCTIONAL_COVERAGE.md` (preserving `WholeNumbersStudio` & `studentLearningPresentation` until curriculum sign-off). Added `<MathText>` across `AssignmentMarkingWorkspace`, `TutorSubmissionReviewCard`, `StudentAssignmentDetailRoute`, `StudentResultsRoute`; clarified `Overall percentage (%)` labels; gated `learningAction` on `feedback_released`; removed unused `RubricBuilder.tsx`; 8/8 marking tests passed. Small ingestion pilot on Grade 9 source docs ran cleanly (20/20 unit tests; 4-doc exploratory + 8-doc benchmark pilots recorded in `docs/content/ACADEMIC_DOCUMENT_INGESTION.md`; bulk mode remains fail-closed on notation 14/19, memo links 0/3, diagrams 0/5). |
| **Packet 15** | Build, CI/CD and hygiene | **LOCAL GATES VERIFIED (CI RUN PENDING PUSH)** | Removed unused `@gsap/react`, `sonner`, `overrides.vitest`, `Reveal.tsx`, `AdminUsersRoute.tsx`, unreachable create-student form, and 3.39 MB of unreferenced/oversized assets (`IMG_0021.heic`, `project-odysseus-logo-crisp.png`, `odie-pathway-mascot.png`, `bg_video-optimized.mp4`, `jaydin-morrison.webp`). Passed `typecheck`, `lint`, `test:unit` (666/666), `build`, `perf:budget`, `test:release:evidence` (6/6), `assessment:content:qa`, `qa:html`, `qa:links`, `npm audit --omit=dev --audit-level=high`, `validate:monitoring`, and rollback plan checks. Measured 5 public/learner/admin pages on Slow 4G mobile (`390x844`) and desktop (`1440x900`) via `scripts/measure-mobile-portal-budgets.cjs`. Remote CI run, push, merge, and deploy await explicit owner authorization. |

### Local database review

Docker Desktop stalled during service initialization. A standalone `supabase db reset --local` then exited successfully on a dedicated WSL Docker engine, using the existing local Auth and Storage versions and explicit Docker hostname mappings for that engine. A separate clean replay helped isolate the issues before the standalone run. The updated assessment, Moodle, assignment and question fixtures exercise the current RPC and authorization contracts. Gateway-level Auth checks remain open.

---

## 4. Recommended Next Packets (Prioritised Execution Order)

| Packet | Priority | Objective & Concrete Scope | Primary Audit IDs |
| --- | :---: | --- | --- |
| **Packet 11A** | **P0 (Critical)** | **Security, RLS & POPIA Integrity Closure:** Enable RLS on `grade9_skill_metadata` & `learning_skill_content_revisions`; fix `independent_practice_questions` `ON DELETE RESTRICT` erasure crash; add Moodle links/tokens/revocation + `communication_*` + `student_progress_reports` (+ bucket) + `tutor-payslip-documents` + remaining PII tables to POPIA export/erasure/retention; drop `assignments_coordinator_manage` write bypass; tighten tutor RLS on approved questions; enforce `account_status = 'active'` in all remaining `current_*` helpers & Edge handlers; fix `communication-webhook` Svix `NaN`/error handling & `process-*-deletion` `claim_token`/CT checks; tighten `tutor-documents` bucket & CORS allowlists; resolve AAL2 MFA decision; add pgTAP guardrails. | `C-01`, `C-02`, `C-03`, `C-06`, `H-05`, `H-06`, `H-08`, `M-02`, `M-03`, `M-04`, `L-06` |
| **Packet 11B** | **P0 (Critical)** | **Workspace, Branch & Migration Reconciliation:** Create clean base from `main` (`d6e7560`); re-timestamp unmerged `academic_question_bank_review` and `academic_content_analytics` (if retained alongside `Packet 09`) after `20261228140000`; drop superseded local copies of `20261218100000`, `20261227120000`, and `feature/whole-numbers-pathway` drift; restore clean `tsc`, `supabase:types:check`, and `supabase:docs:check`; prune stale git worktrees. | `C-04` |
| **Packet 12** | **P1 (High)** | **Moodle Live Stabilisation & Ops Hardening:** Eliminate HTTP 403 banners for unlinked learners under `VITE_MOODLE_LIVE_ENABLED="true"`; unify HTML stripping between `admin-moodle-sync` and `moodle-courses`; fix `revoke_student` silent failure, `sync_class_students` batching/rollback/admin-email `CAP_PROHIBIT` guard, and org scoping; harden `ops/moodle/deploy-azure-appservice.sh` & `appservice-entrypoint.sh`; retire or repair broken VM compose kit; deduplicate Moodle integration function copy. | `H-01`, `H-02`, `H-03`, `H-04` |
| **Packet 13** | **P1 (High)** | **Frontend Routing, Auth, Role UX & State Integrity:** Fix `isPortalRoute` shell split & subdomain ingress; add `queryClient.clear()` on sign-out/switch; fix password recovery stale role & expired-link dead-end; extend `TemporaryPasswordGate` to all roles; fix `ErrorState` `dashboardHref` & dark mode; remove/complete Admin `Reconciliation` & `Ops Runbook` stubs; fix `AdminTutorsRoute` 25-tutor cap & `AdminApprovalsRoute` cancel-reject bug; fix NGO hardcoded zeros/suppression & `StudentProgressRoute` bar; wire orphan routes & missing static shells; unify `SchedulingCalendar` / retire duplicate `/session-reports`; fix Odie concurrent stream & 1,200-char limit; fix Payroll copy/TZ, Comms pagination/lock, SAST dates, polling, and missing error states. | `C-05`, `H-10`, `H-11`, `H-12`, `M-01`, `M-07`, `M-08`, `M-12`, `M-13`, `L-01` |
| **Packet 14** | **P1 (High)** | **Learning Evaluator, Math Rendering & Content Consolidation:** Fix `evaluate-learning-attempt` idempotent replay (`evaluation: null`), DB `question_type` reading, Zod validation, rate limiting, and `StudentIndependentPracticeRoute` retry UUID; unify `<MathText>` across Admin/Bridge/Topic/Activity/Assignments; resolve hardcoded Term 1–4 TS content vs DB `learning_skill_content` ownership & retire `WholeNumbersStudio`/duplicate pathway shell; unify assignment marking `learningAction`/mark units & resolve `RubricBuilder`; retire unused client decision helpers. | `H-07`, `H-09`, `H-13`, `H-14`, `M-10` |
| **Packet 15** | **P2 (Medium)** | **Build, CI/CD, Asset, Docs & Repo Hygiene:** Replace theatrical `collect-release-evidence.js` & Fastify/Arcade rollback template; fix `PRODUCTION_RELEASE_GUARDRAILS.md`, `README.md`, `ARCHITECTURE.md`, `PRODUCTION_READINESS_REGISTER.md`, and `DEPENDENCY_EXCEPTION.md`; expand `verify-edge-function-policy.cjs`, `test-local-edge-function-auth.cjs`, `lint:js`, and Term 2 CI QA; fix `sw.js` cache-first fallback, `/login` SEO conflict, Windows CRLF docs check, and `mockRoleData.ts` prod tree-shaking; remove dead code/deps/assets/scratch folders & `?inline` CSS evasion; optimise oversized images; prune retired GitHub secrets; plan Vite 5 / ESLint 8 / QA-runner upgrades. | `H-15`, `M-05`, `M-06`, `M-09`, `M-11`, `L-02`–`L-05`, `L-07` |
