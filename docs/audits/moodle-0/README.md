# Moodle 0 — Learning Studio integration review

**21 December 2026 · Discovery only · [Portal baseline 6d7e13a](https://github.com/JaydinCodes/LJ-s-tutoring/commit/6d7e13a934467601c4c06e48ee9c68ae4e7fa6a1)**

**Recommendation.** Keep the student portal on its existing Supabase contracts. Use a separate Moodle 5.3 LTS sandbox to answer one question first. Can a signed-in learner see just the courses that both systems allow, without another login or access to another learner's records?

The owner selected the local Moodle setup as the reference. No hosted instance is assumed. No integration, authority transfer, pilot publication or production deployment is authorised by this review. The [sandbox proposal](SANDBOX.md) defines the first read, expected failures and evidence for the next decision.

## What is actually present

| Evidence | Finding | Implication |
| --- | --- | --- |
| Portal source, scripts, Edge Functions, package manifest, example environment and workflows | No active Moodle client or integration configuration found. React uses Supabase Auth, RPC, RLS, Storage and Edge Functions. | Keep the browser on its current trust boundary. See [architecture](../../architecture/ARCHITECTURE.md) and [ADR-0003](../../architecture/ADR-0003-single-stack-supabase.md). |
| Local `moodle-docker` checkout `f0583ec8` and its web root | The bound source is `MOODLE_500_STABLE`, commit `2d62d8b15891ee5c491e89713e079d96e47c918f`. `version.php` declares **5.0.12**, build **20261112**, internal version **2025041412.00**. No Odysseus plugin was found in `local/`. | This identifies the source on disk. The database upgrade level, installed plugins, users, roles, enrolments, web services and live API version remain unverified. |
| Docker metadata | All five containers were stopped. The webserver image is tagged PHP 8.3, bound to loopback port 8085. PostgreSQL is tagged 17 with no published port. Mailpit, Selenium and external tests are present. | No Moodle process was started. No account, course, log, database row, file payload or credential was requested. |
| Storage | PostgreSQL has a volume. Moodle config points to `/var/www/moodledata`. The inspected webserver mounts cover the code and Apache configuration, with no mount covering that data directory. | **Preserve the stopped webserver container.** Its writable layer may hold uploaded files. A database volume alone cannot establish recoverability. Do not recreate the stack or attach it to a new version. Before any future maintenance, require matching database, code, configuration and file backups with an isolated restore check. |

The [Moodle release schedule](https://moodledev.io/general/releases) dates the end of routine 5.0 security fixes to 5 October 2026. The later November 5.0.12 patch was unscheduled. Use a supported, pinned 5.3 LTS patch for new work and confirm the patch at setup. Its [PHP and PostgreSQL requirements](https://moodledev.io/general/releases/5.3) start at 8.3 and 17 respectively. Image tags alone do not verify compatibility. Check extensions, Composer, routing and the [new public web root](https://moodledev.io/docs/5.3/guides/restructure) before any test. Do not point new code at the existing database.

## Authority by domain

The middle column describes the merged code. The last column is a recommendation for review. A Moodle course, a portal class and a curriculum topic carry different meanings.

| Domain | Current authority and evidence | Proposed boundary |
| --- | --- | --- |
| Sign-in and account state | [AuthProvider](../../../src/features/auth/AuthProvider.tsx), [ProtectedRoute](../../../src/features/auth/ProtectedRoute.tsx), [temporary password](../../../src/features/auth/TemporaryPasswordGate.tsx), [onboarding](../../../src/features/onboarding/onboardingMutations.ts) and Supabase Auth | Keep invitation, password change, session refresh, role and onboarding rules. A Moodle link cannot activate or create a portal account. |
| Identity and tenant | [Account SQL](../../../supabase/migrations/20261217130000_central_account_management.sql) and [active identity helpers](../../../supabase/migrations/20260808222743_enforce_active_principal_authorization.sql) derive the caller from `auth.uid()`, profile identity and active student. | Supabase remains authoritative for organisation, student, staff, guardian and NGO scope. Do not grant portal permissions from Moodle roles. |
| Classes and courses | [Dashboard repository](../../../src/features/students/studentDashboardRepository.ts) reads active class enrolments and assigned tutors. [Distribution and submission SQL](../../../supabase/migrations/20261217150000_student_assignment_submissions.sql) evaluates assignment access separately. | Test mapped course names only where active class membership and Moodle enrolment agree. Never infer class membership from course titles, grade or email. An explicit individual assignment can exist independently of a class. |
| Learning and mastery | [Learning repository](../../../src/features/learning/studentLearningRepository.ts) and [Grade 9 catalogue](../../../supabase/migrations/20261201120000_grade9_term2_learning_foundation.sql) supply topics, activities, evidence and review state. | Keep the four-stage loop, Temml, preview gate, practice evaluator and mastery logic. A Moodle completion flag cannot award mastery. Future resource links require separate content approval. |
| Assessments and question banks | [Assessment engine](../../../supabase/migrations/20261107120000_grade9_term1_assessment_engine.sql) and the learning repository own session start, answer save, submission and eligibility. | Keep baseline/endline, timing, versioned questions and idempotency together. Evaluate Moodle quizzes only after demonstrating equivalent publication, resume, accessibility and scoring rules. |
| Assignments and files | [Assignment mutations](../../../src/features/assignments/assignmentMutations.ts) upload to private Storage and commit through `submit_assignment_submission`. Access depends on organisation, grade, publication, targets, availability and late policy. | Keep the existing sole submission path, attempt versions, recovery and signed previews. A Moodle enrolment cannot authorise an upload or download. |
| Marking and Progress | [Review RPC](../../../supabase/migrations/20261217170000_assignment_marking_reviews.sql), [review policy](../../../supabase/migrations/20261217172000_fix_assignment_review_policy.sql), [results](../../../src/features/students/studentResultsRepository.ts) and [skills and school records](../../../src/features/students/StudentProgressRoute.tsx) | Keep tutor review, approval, release and all Progress views on Supabase. Do not publish a Moodle grade directly to a learner, guardian, report or APS calculation. |
| Other services | [Careers](../../../src/features/students/studentCareersRepository.ts), [reports](../../../src/features/students/studentReportsRepository.ts), notifications, sessions, Odie, invoicing and payroll remain in the existing platform. | No Moodle data sharing for these domains. Preserve existing restrictions on Community and the other role workspaces. |

### Two constraints that affect the design

1. **Mark visibility and feedback visibility are separate decisions.** The current review action publishes both together after approval of the same revision. The student read contract still redacts the mark and feedback independently. `get_student_assignment_submissions` also hides rubric scores until feedback release. The Progress repository only counts released, non-null marks. A future import must preserve those flags, including a genuine zero, withheld feedback and later revisions. A Moodle grade item's visibility alone cannot establish that contract.
2. **A portal session alone cannot select a Moodle user.** The [local Supabase configuration](../../../supabase/config.toml) enables signup for local Auth and email. That setting does not establish hosted policy or give anyone an approved learner profile. Keep public registration closed. Use only administrator-created fictional accounts in a fresh isolated fixture with signup disabled. Check current account status, active student, role, organisation, onboarding and password state on the server. The [organisation helper](../../../supabase/migrations/20260808222743_enforce_active_principal_authorization.sql) alone does not check every one of those conditions.

## Architecture decision proposed for Moodle 1

```mermaid
flowchart LR
  A[Learning Studio session] --> B[Supabase Edge Function]
  B --> C[Caller-scoped identity and class checks]
  C --> D[Server-owned fixture mapping]
  D --> E[Moodle restricted course read]
  E --> F[Intersect permitted courses and project safe fields]
  F --> A
```

Use one narrow server-side adapter within the existing Edge Function infrastructure. It can enforce the portal's rules, protect the Moodle credential and return a small typed response. Keep the existing React shell and query contracts. The first proof can use a test client without a production route.

A Moodle plugin becomes worth considering if the standard API needs excessive permission, returns more sensitive data than the deployment can accept or cannot enforce learner context. That would require its own reviewed design, install and upgrade plan. A browser token, direct Moodle database access, a second auth service or two independent grading writers would undermine the existing boundaries.

## Decision and release record

- **Verified here** — Read-only source and Docker metadata inspection. On Node 24.19.0, 54 existing tests passed with zero skips across the ten files below. These exercise portal behaviour and source contracts. The local run reused the locked TypeScript installation from the identical RC1 source tree through `NODE_PATH`. A separate check matched each of the ten named API functions to a local PHP read registration and type-checked the proposed response against six valid and two invalid examples. These checks establish neither a live service grant nor runtime response validation.
- **Open** — Confirm the proposed sandbox and read scope. Before any wider pilot, decide how verified identity links are issued, revoked and audited, how multiple classes map to courses, and whether Moodle should own any teaching or assessment domain. No durable mapping table is proposed in this packet.
- **Production stays on hold.** The [production workflow](../../../.github/workflows/deploy-production.yml) also applies database migrations and deploys functions. Keep the [release checklist](../learning-studio-rc1/CHECKLIST.md) and [academic release gate](../../product/GRADE9_TERM1_PILOT_RELEASE_GATE.md) independent. Integrated testing can inform one launch date while keeping rollback separate.
- **Rollback** — Remove this audit directory and its link in [SPECS.md](../../../SPECS.md). No runtime, schema, permissions, dependencies, data or hosting settings changed.

Run the focused checks at the repository root with the locked development dependencies available.

```sh
node --test tests/frontend/account-management.test.cjs \
  tests/frontend/supabase-auth-authority.test.cjs \
  tests/frontend/temporary-student-password.test.cjs \
  tests/frontend/transactional-onboarding-rate-limit.test.cjs \
  tests/frontend/multi-org-rls-isolation.test.cjs \
  tests/frontend/student-assignment-upload.test.cjs \
  tests/frontend/assignment-marking-review.test.cjs \
  tests/frontend/student-results-routes.test.cjs \
  tests/frontend/student-query-cache.test.cjs \
  tests/frontend/grade9-term1-assessment-engine.test.cjs
```
