# Project Odysseus — Feature & Architecture Inventory

**Last Verified:** 2026-12-28 (Packet 10 Full System Audit)

**Baselines Compared:** Deployed `main` (`d6e7560` / `eb2d462`) and checked-out workspace (`feature/whole-numbers-pathway` @ `1385ada` + uncommitted files).

## Classification Legend

The matrix records the Packet 10 audit baseline. The remediation branch now has
local implementations for reactive portal shell selection, session-cache cleanup,
unlinked Moodle handling and offline ingestion recovery. Verification and
remaining scope are listed in the [remediation tracker](../engineering/REMEDIATION_TRACKER.md).
- **EXISTING** — Implemented, functional, and aligned with architecture; **reuse and extend, do not rebuild**.
- **INCOMPLETE** — Partially implemented or missing key states, coverage, pagination, or hardening.
- **BROKEN** — Present but exhibits verified runtime, compile, security, privacy, or navigation defects.
- **LEGACY** — Superseded implementation, dead file, or empty shell retained from earlier phases.
- **DUPLICATED** — Overlapping or competing implementation of the same capability.
- **MISSING** — Required or referenced capability not implemented.

---

## 1. Architectural Boundaries

```text
Browser (projectodysseus.live & {student,tutor,admin}.projectodysseus.live)
  └── Cloudflare Worker (cloudflare/src/worker.mjs) [Security headers, CSP nonces, portal shell rewrites]
        └── DigitalOcean App Platform Static Site (.do/app.yaml) [dist/ HTML shells + react-app-dist/]
              ├── PublicApp (src/app/PublicApp.tsx) -> /, /about, /programs, /privacy, /terms
              └── PortalApp (src/app/PortalApp.tsx -> App.tsx) -> AuthProvider, QueryClient, ProtectedRoute
                    ├── Direct RLS reads / scoped uploads -> Supabase Postgres & Storage (8 private buckets)
                    ├── Privileged mutations -> PostgreSQL SECURITY DEFINER RPCs
                    └── Trusted / secret-bearing work -> 19 Supabase Edge Functions
                          ├── AI Providers: Groq (Odie), Gemini / OpenAI (Math & Assignment Grading)
                          ├── Comms Providers: Resend (Email), Meta WhatsApp Cloud API
                          └── External LMS: Azure App Service Moodle 5.3.2 (moodle-courses, admin-moodle-sync)
```

**Core Principle — Functional Systems to Reuse (Never Rebuild):**
- Supabase Auth + `profiles` / `profile_identities` identity model (repair `current_*` active checks; do not introduce a second auth system).
- Assignment distribution, version-locked submission RPCs, SHA-256 digest verification, and AI/math grading queue (`grade-submission`).
- Admin Finance ledger, Student Invoicing (draft/issue/void + immutable PDF), Tutor Payroll + Payslip PDFs, and Client Communications outbox/webhooks.
- `DATA-01` unreleased marks/progress redaction, `AUTH-02` Community lockdown, and `security_invoker = true` reporting views.
- Temml MathML renderer (`LearnerMath` / `RenderedEquation`), lazy Mafs/Chart.js/3D graph chunks, Grade 9 Independent Practice engine, Spaced Revision (`Packet 08`), and Educational Quality reporting (`Packet 09`).
- Student Careers Hub (`StudentCareersRoute`, `StudentFuturePathway`, Odie rate-limited streaming proxy).

---

## 2. Feature Classification Matrix

### 2.1 Public Website, App Shell & Authentication
| Feature | Anchors | Status | Notes |
| --- | --- | :---: | --- |
| Dual-shell boot (`PublicApp` / `PortalApp`) | `src/app/main.tsx`, `PublicApp.tsx`, `PortalApp.tsx` | **BROKEN** | `isPortalRoute` omits `/admin`, `/tutor`, `/reports` -> compatibility redirects 404. |
| Public marketing site & enquiries | `src/app/routes/PublicRoutes.tsx`, `AboutContent.tsx` | **EXISTING** | Live with Formspree/WhatsApp/email; minor defects: placeholder SVG `og:image`, nested `<main>` on legal routes, draft privacy disclaimer. |
| Login, magic link & password recovery | `src/features/auth/{LoginRoute,AuthProvider,authService,ProtectedRoute,roles}.ts(x)` | **BROKEN / INCOMPLETE** | Recovery reads stale `auth.profile?.role` and dead-ends on expired links; `queryClient.clear()` never called on sign-out/switch; `roles.ts` rejects `/student/*` & `/onboarding/*` return paths. |
| Temporary password gate | `src/features/auth/TemporaryPasswordGate.tsx`, `supabase/functions/complete-temporary-password` | **INCOMPLETE** | Enforced for `student` only (admins can create temp passwords for staff/parents); Edge Function skips `account_status` check. |
| Student & tutor onboarding | `src/features/onboarding/{OnboardingRoute.tsx,onboardingMutations.ts}` | **EXISTING** | Transactional `onboard_current_user` RPC with rate limiting; 3-step student flow in `[PROD]`; blocked on portal subdomains by `.do/app.yaml`. |
| Portal settings & theme | `src/features/settings/{PortalSettingsRoute.tsx,portalPreferences.ts}` | **INCOMPLETE / DUPLICATED** | `assignmentReminders` toggle is dead (never read); system theme listener captures stale pref; dead duplicate `StudentSettingsRoute` in `StudentSupportRoutes.tsx`. |

### 2.2 Student Portal & Careers
| Feature | Anchors | Status | Notes |
| --- | --- | :---: | --- |
| Student Home / Dashboard | `src/features/students/{StudentDashboardRoute,StudentDashboardComponents,studentQueries}.ts(x)` | **EXISTING** | Functional; duplicate 20s/30s polling with `AssignedTutors`; "Next session" falls back to oldest past session; 8 legacy dashboard components unused in `StudentDashboardComponents.tsx`. |
| Student Results & Progress | `StudentResultsRoute.tsx`, `StudentProgressRoute.tsx`, `studentResultsRepository.ts` | **INCOMPLETE / BROKEN** | `StudentProgressRoute:239` misapplies classes to `AnimatedProgressBar` (hiding fill); `studentResultsRepository` hardcodes empty topic/cognitive breakdowns; `[PROD]` aliases `/progress` into `StudentResultsRoute`. |
| Student Assignments & Upload | `StudentAssignmentsRoute.tsx`, `StudentAssignmentDetailRoute.tsx`, `AssignmentUploadPanel.tsx` | **EXISTING** | Strong multi-file/camera upload, version history, and pending-attempt recovery; lacks `<MathText>` in instructions/feedback/typed answers. |
| Student Sessions & Weekly Reports | `src/features/students/{StudentSupportRoutes,studentReportsRepository}.ts(x)` | **INCOMPLETE** | `/dashboard/student/sessions` missing from `route-manifest.json` & sidebar; UTC vs SAST today-split bug; `StudentReportsRoute` counts unreleased marks (`marks_awarded != null`) and lacks sidebar link. |
| Student Notifications | `StudentNotificationsPanel.tsx`, `studentNotificationsRepository.ts` | **INCOMPLETE** | Silently hides fetch/mark-read errors as `"No notifications yet."`; unvalidated `notification.link`; missing E2E mock guard. |
| Student Community | `StudentSupportRoutes.tsx:16-35`, `studentCommunityRepository.ts`, `20260809000458_*` | **MISSING (LOCKED)** | Intentionally disabled pending safeguarding/moderation (`AUTH-02` verified intact); repository (128 LOC) and `assets/student/community.js` remain unused. |
| Careers Hub, Pathways & Artwork | `StudentCareersRoute.tsx`, `StudentFuturePathway.tsx`, `StudentPathwayBuilderComponents.tsx`, `src/data/odie-careers/*`, `images/careers/` (`[PROD]`) | **EXISTING / DUPLICATED** | Core journey & APS calculator work; `[PROD]` expanded catalogue & artwork (9.9 MB WebPs). `StudentPathwayBuilderComponents.tsx` is ~70% dead; `careerProfileSaveQueue` is online-only (loses offline edits on reload). |
| Odie Careers AI Chat | `OdieCareerDialog.tsx`, `OdieMarkdown.tsx`, `supabase/functions/odie-careers-chat-stream` | **BROKEN** | Pressing Enter while streaming starts concurrent streams; profile prefix causes silent 1,200-char 400 errors; `429` rate limit shown as connection error. |

### 2.3 Learning Studio, Curriculum, Question Bank & Analytics
| Feature | Anchors | Status | Notes |
| --- | --- | :---: | --- |
| DB-backed Learning Runner (Topics, Activities, Diagnostics, Grade 8 Bridge, Assessments) | `StudentLearningRoute`, `StudentLearningTopicRoute`, `StudentActivityRoute`, `StudentDiagnosticRoute`, `StudentLearningBridgeRoute`, `StudentAssessmentRoutes` | **EXISTING** | Production-grade RPC-backed journeys, timed baseline/endline assessments, and Grade 8 bridges. Bridge & several sub-views bypass `<MathText>`. |
| Grade 9 Term 1–4 Formula Pathways (`[PROD]`) | `FormulaPathway.tsx`, `WholeNumbersPathway.tsx`, `HcfSnackPacks.tsx`, 10 `*Content.ts` files, `MathGraphCanvas` (`mafs`), `StatChartCanvas` (`chart.js`), `Canvas3DViewer` | **DUPLICATED** | Rich 4-stage interactive pathways live in `[PROD]`, but ~450 KB hardcoded TS content overrides DB `learning_skill_content`. `WholeNumbersPathway` duplicates `FormulaPathway`. |
| Legacy `WholeNumbersStudio` | `src/features/learning/{WholeNumbersStudio.tsx,whole-numbers-studio.css,wholeNumbersStudioMath.ts}` | **LEGACY / DUPLICATED** | Active by default in `[WORKSPACE]`; kept as `?legacy=1` fallback in `[PROD]` overlapping `WholeNumbersPathway` & `FormulaPathway`. |
| Independent Practice (`Packet 04` / `06C`) | `StudentIndependentPracticeRoute.tsx`, `20261227120000_*`, `20261228110000_*` | **EXISTING (POPIA BROKEN)** | Adaptive server-driven practice live in `[PROD]` across Terms 1–4; **`ON DELETE RESTRICT` FK breaks POPIA deletion**; retry generates new UUID. |
| Grade 9 Worksheet Question Library (`PR #165` `[PROD]`) | `WorksheetQuestionLibrary.tsx`, `20261227122000_*` | **EXISTING** | Ungraded (`marks = 0`) library live in `[PROD]`; published via `publish-grade9-worksheet-questions.cjs` in `deploy-production.yml`. |
| Spaced Revision (`Packet 08` `[PROD]`) | `StudentRevisionArea.tsx`, `20261228130000_*`, `20261228131000_*` | **EXISTING** | 4/14/28/56-day cadence with 51 revision variants reusing privacy-covered `learning_retention_checks`. |
| Attempt Evaluation & Mastery Engine (`Packet 07`) | `supabase/functions/evaluate-learning-attempt/*`, `learningResponseEvaluator.ts`, `learningDecisionEngine.ts` | **BROKEN** | Idempotent replay returns `evaluation: null` -> UI shows `needs_review`; `inferQuestionType()` ignores DB `question_type` (breaks `x=2/3`); no Zod validation/rate limit; 4 legacy client decision modules (`learningJourneyDecision`, `olaNextStepSelector`, `activityResolver`, `instructionalValidationHarness`) unused in runtime. |
| Math Rendering (`temml`) | `LearnerMath.tsx`, `RenderedEquation.tsx` vs `AcademicQuestionIntakePanels.tsx:16` | **INCOMPLETE / DUPLICATED** | Strict MathML via lazy Temml works well where used, but `QuestionMath` in Admin auto-converts bare formulas while student `LearnerMath` requires `\(...\)`/`\[...\]`, and Bridge/Assignments/Topic misconceptions bypass it. |
| Educational Quality Reporting (`Packet 09` `[PROD]`) | `src/features/admin/AdminEducationalQuality.tsx`, `20261228140000_*` | **EXISTING** | Live in `[PROD]` at `/dashboard/admin/reports?view=educational-quality` with `>= 10` learner suppression and build-generated coverage JSON. |
| Academic Document Ingestion CLI (`[WORKSPACE]` only) | `scripts/academic_ingestion/*`, `tests/academic_ingestion/*` | **INCOMPLETE (UNMERGED)** | Offline Python CLI; Grade 9 pilot failed bulk gate (`0/3` memo links, `0/5` diagram crops); packager limited to symbolic algebraic expressions. Not on `main`. |
| Academic Question Bank & Content Analytics (`[WORKSPACE]` only) | `src/features/admin/AcademicQuestionBank*.tsx`, `src/features/learning/AcademicContentAnalytics.tsx`, `20261226120000_*`, `20261227130000_*` | **INCOMPLETE (UNMERGED / COLLIDING)** | Well-built admin catalogue/import/clearance UI and question analytics, but **uncommitted on stale branch** and collides on `20261226120000` with `main`. |

### 2.4 Assignments, Sessions, Tutor, Admin, Finance, Parent, NGO & Moodle
| Feature | Anchors | Status | Notes |
| --- | --- | :---: | --- |
| Assignment Distribution & AI/Math Grading | `src/features/assignments/*`, `AdminAssignmentsRoute`, `TutorAssignmentsRoute`, `supabase/functions/grade-submission/*` | **EXISTING / DUPLICATED** | Distribution, locking, and Gemini/OpenAI grading work well. `RubricBuilder.tsx` is dead (0 imports); two parallel marking UIs (`AssignmentMarkingWorkspace` vs `TutorSubmissionReviewCard`) diverge on `learningAction` & mark labels. |
| Scheduling & Attendance Calendar | `src/features/scheduling/*` | **EXISTING (WITH BUGS)** | Atomic recurrence, conflicts, attendance, and approvals work; month view drops overflow weeks, ignores `tutor_availability_slots`, renders UUIDs for deallocated learners, lacks modal a11y. |
| Tutor Session Reports & Risk/Reports | `src/features/tutors/{TutorOperationsRoutes,TutorLearnerBriefRoute,TutorDashboardRoute,TutorClassesRoute}.tsx` | **INCOMPLETE / DUPLICATED / BROKEN** | `/dashboard/tutor/session-reports` duplicates `SchedulingCalendar` and is orphaned; `TutorLearnerBriefRoute` links `?studentId=` to wrong route; stale `'DRAFT'` after submit; wrong-week report regen; 4 tutor routes orphaned from sidebar. |
| Admin Accounts, Students, Tutors, Classes, Allocations | `src/features/admin/{AdminAccountManagement,AdminStudents,AdminTutors,AdminClasses,AdminAllocations}Route.tsx` | **EXISTING / BROKEN / LEGACY** | Central account management & allocation history work; `AdminTutorsRoute` truncates at 25 tutors; `AdminUsersRoute.tsx` dead duplicate; ~370 LOC unreachable create forms in Students/Tutors; `AdminApprovalsRoute` rejects on prompt cancel. |
| Admin Reconciliation & Ops Runbook | `src/features/admin/AdminOperationsRoutes.tsx:217-230,327-342` | **LEGACY / BROKEN** | Live Admin sidebar links to unfinished stub screens with false `"Legacy finance API: Connected"` copy. |
| Admin Finance, Invoicing & Tutor Payroll | `AdminPaymentsRoute`, `AdminInvoicesRoute`, `AdminPayrollRoute`, `supabase/functions/{admin-finance,admin-invoicing,admin-payroll-payslip}` | **EXISTING** | Production-grade ledger, invoicing, payroll, and PDF generation. Minor defects: `"Packet 01 Finance"` UI jargon, local-TZ week start, no negative correction entry; empty `src/features/payments/` dir. |
| Admin Client Communications | `AdminCommunicationsRoute.tsx`, `dispatch-communications`, `communication-webhook` | **EXISTING / INCOMPLETE** | Transactional outbox + Resend/WhatsApp + PDFs; hard 200-row cap (no pagination), template lost-update race, webhook `NaN` Svix bypass & swallowed DB errors. |
| Parent Portal | `src/features/parents/{ParentReportsRoute,parentReportsRepository}.ts(x)` | **EXISTING** | Guardian-linked released reports work; silently swallows `student_progress_reports` errors; broken dark mode; RPC skips `guardians.status`/`archived_at`. |
| NGO Partner Portal | `src/features/ngo/{NgoReportsRoute,ngoReportsRepository}.ts(x)` | **BROKEN / INCOMPLETE** | Hardcodes `active_classes: 0` & `progress_topic_count: 0` in production while displaying columns; hides `suppressed`/`suppression_reason`; broken dark mode. |
| Moodle 5.3 LTS Integration (`[PROD]`) | `ops/moodle/*`, `supabase/functions/{moodle-courses,admin-moodle-sync}`, `AdminMoodleSyncPanel.tsx`, `20261222*`–`20261225*` | **BROKEN / INCOMPLETE** | Read boundary & SSRF checks are well-designed, but live flag causes 403 banners for unlinked students, `<p>` label mismatch triggers 503, `admin-moodle-sync` has silent-revoke/timeout/admin-email-lockout/tenant-scope defects, Azure script needs hardening, VM kit broken, POPIA erasure missing. |

---

## 3. Route & Navigation Coverage Audit

| Route (`src/app/App.tsx`) | Static Shell (`route-manifest.json`) | Sidebar Nav (`DashboardShell.tsx`) | Status / Issue |
| --- | :---: | :---: | --- |
| `/`, `/about`, `/programs`, `/privacy`, `/terms` | Yes | Public Nav | Existing (`LegalRoute` nested `<main>`) |
| `/login`, `/dashboard/login` | Yes | — | `/login` in `sitemap.xml` & `robots.txt` Disallow |
| `/onboarding/student`, `/onboarding/tutor` | Yes | Direct link | Blocked on portal subdomains by `.do/app.yaml` |
| `/admin/*`, `/tutor/*`, `/reports/*` | Redirects | — | **BROKEN**: 404 via `PublicApp` (`isPortalRoute`) |
| `/dashboard/student`, `/learning`, `/learning/practice`, `/assignments`, `/results`, `/progress`, `/careers`, `/settings` | Yes | Yes (`[PROD]` merges `/progress` tab into `/results`) | Existing (see domain defects above) |
| `/dashboard/student/sessions` | **MISSING** | **MISSING** | Linked only from `StudentDashboardRoute:140` |
| `/dashboard/student/reports` | Yes | **MISSING** | Orphan in nav (only via broken `/reports/*`) |
| `/dashboard/student/community` | Yes | **MISSING** | Disabled (`AUTH-02`) |
| `/dashboard/tutor`, `/assignments`, `/submissions`, `/results`, `/settings` | Yes | Yes | Existing |
| `/dashboard/tutor/sessions`, `/risk` | Yes | **MISSING** | Linked from Tutor Dashboard only |
| `/dashboard/tutor/classes`, `/session-reports`, `/reports`, `/learning` | Yes | **MISSING** | **4 complete orphan routes** (0 UI links) |
| `/dashboard/admin`, `/accounts`, `/students`, `/tutors`, `/allocations`, `/assignments`, `/ai-grading`, `/results`, `/payments`, `/invoices`, `/payroll`, `/communications`, `/sessions`, `/reports`, `/audit`, `/privacy`, `/retention` | Yes | Yes (`[PROD]` adds `/classes` as `Classes & Moodle`) | Existing (note `/reconciliation` & `/ops-runbook` are live stubs) |
| `/dashboard/admin/classes` | Yes | `[PROD]` Yes / `[WORKSPACE]` No | Fixed in `[PROD]` PR #155 |
| `/dashboard/admin/assessments` | **MISSING** | **MISSING** | Orphan in `[WORKSPACE]`; linked from `AdminEducationalQuality` in `[PROD]`, still no static shell or sidebar link |
| `/dashboard/admin/learning-content` | Yes | **MISSING** | Reachable only via deep link from analytics |
| `/dashboard/admin/approvals` | Yes | **MISSING** | Linked from Admin Dashboard only |
| `/dashboard/parent/reports`, `/dashboard/ngo/reports` | Yes | Yes | Existing / Incomplete (see §2.4) |

---

## 4. Backend Infrastructure Inventory (Supabase)

### Edge Functions (19 Deployed in `[PROD]` / 17 in `[WORKSPACE]`)
- **Gateway `verify_jwt = true` (16 in `[PROD]`):** `admin-finance`, `admin-invite-user`, `admin-invoicing`, `admin-moodle-sync` (`[PROD]`), `admin-payroll-payslip`, `cleanup-submission-assets`, `complete-temporary-password`, `dispatch-communications`, `dispatch-notification-outbox` (**missing from policy verifier**), `evaluate-learning-attempt` (**missing from policy verifier**), `grade-submission`, `materialize-learning-retention`, `moodle-courses` (`[PROD]`), `odie-careers-chat-stream`, `progress-report-pdf`, `refresh-stale-weekly-reports`.
- **Gateway `verify_jwt = false` (3):** `communication-webhook` (HMAC webhook), `process-privacy-deletion` (**risk**: non-CT `===`, no `account_status` check), `process-tutor-deletion` (**risk**: same).

### Storage Buckets (8 Private Buckets — All `public = false`)
| Bucket | Limits / MIME | Privacy Deletion | Notes |
| --- | --- | :---: | --- |
| `assignment-files` | 20 MiB / docs & images | N/A (staff) | Missing staging-path insert guard & `to authenticated` |
| `assignment-memos` | 5 MiB / PDF, images, TXT | N/A (staff) | Properly staging-scoped |
| `assignment-submissions` | 5 MiB / PDF, images, text | Covered | Signed preview CSP fixed in `[PROD]` |
| `tutor-documents` | **None (50 MiB, any MIME)** | Covered | Needs size/MIME cap & `account_status` check on read |
| `student-invoice-documents` | 5 MiB / PDF | Covered | Service-role only |
| `tutor-payslip-documents` | 5 MiB / PDF | **MISSING** | Omitted from `process-tutor-deletion` |
| `student-progress-reports` | 10 MiB / PDF | **MISSING** | Omitted from `get_student_privacy_storage_manifest` |
| `academic-question-evidence` (`[WORKSPACE]`) | 12 MiB / PDF, PNG, JPEG, WebP | N/A (content) | Unmerged with `20261226120000` collision |
