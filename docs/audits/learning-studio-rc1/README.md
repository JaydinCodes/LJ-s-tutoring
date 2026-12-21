# Project Odysseus · Learning Studio release candidate 1

[Visual evidence](review.html) · [File inventory](FILES.md) · [Browser checks](BROWSER-CHECKS.md) · [Deployment and rollback checklist](CHECKLIST.md) · [PR 5 review](../learning-studio-pr5/review.html)

**Integration candidate based on PR 146.** The reviewed baseline is `5055df0578b01a25fd89e028a4ef05aa68694848`. This report records local verification before the GitHub release gates. The candidate was reconstructed from a binary Git patch using an isolated index. The original worktrees and earlier review evidence were preserved. Consult the pull request for the current CI status and follow the [release checklist](CHECKLIST.md) for deployment.

## What is in the candidate

| Scope | Integrated changes |
| --- | --- |
| Account and shell | Approved navy and parchment identity, responsive sidebar and bottom navigation, notification access, skip link, role-specific titles, approved access, recovery, temporary password and three-step student onboarding. |
| Home and Learn | Guided next action, topic pathways, existing Temml and MathML, opt-in Whole Numbers review with 19 sections and HCF interaction. No automatic publication, fabricated progress or additional score writes. |
| Assignments and Progress | Existing upload, submission, assessment and released-only evidence contracts, a single Progress destination and retained result and progress links. |
| Discovery and support | Careers, saved choices, APS guidance, optional Odie, device preferences, tutor support, Sessions, Reports, notifications and existing Community restrictions. |
| Foundation | Approved fonts, WebP artwork, theme and reduced-motion changes, keyboard navigation and mobile reflow. The candidate carries the approved Temml 0.14.1 dependency and lockfile. Integration introduced no new runtime package. |

### Reconciliation

- The original `feature/whole-numbers-pathway` checkout at `1385ada` and the five separate review worktrees remain in place. No original file or index was used as the integration target. The cached `origin/main` was behind the GitHub branch, so this candidate starts directly from the verified PR 146 merge commit.
- The checkpoint sequence was `2222da4`, `886f257`, `c8ba934`, `e87fbb4`, `e1696cf` plus the approved PR 5 working changes. The PR 1–4 working changes matched the next local checkpoint after Git normalisation. The PR 5 comparison retained the newer signed submission preview restrictions, invitation types, upload assertions and browser checks from main. The single mobile label conflict in `modern-academic-bento-regressions.test.cjs` keeps Home, Learn, Assignments and Progress.
- The local IDE workspace file, archives, old patch exports, unrelated documentation changes and the original untracked learning goal compatibility migration and test remain outside this frontend candidate. No Supabase schema, RLS, Edge Function or Moodle files changed from the selected base. No live learner data, production environment or hosted database was used.

## Integration findings and fixes

1. The first frontend run passed 564 of 571 tests. Static prerendering requires the React output first. The two Term 2 generator comparisons now normalise only CRLF to LF and retain full SQL and review-gate checks. The learning summary test verifies the visible capitalisation and the actual progress value. Both canonical migrations are unchanged.
2. `RenderedEquation.tsx` now uses Temml’s DOM renderer with trust disabled, strict parsing and the existing size and expansion bounds. A parse error or oversized input falls back to plain text. The original project-wide raw HTML guard passes unchanged. The math tests cover HCF, all 19 discoveries and worked examples, baseline and endline sessions.
3. `AssignmentUploadPanel.tsx` gives the enforced limits before selection, including 5 MiB per file, eight files and 8 MiB total. Validation, submission and grading remain unchanged.
4. The static asset test and `scripts/build-static.js` enumerate the eight approved studio assets individually, including font licences. The Community script stays excluded. The performance tests retain the main-branch checks and verify both refresh modes and the thumbnail budgets.
5. WebKit initially skipped the student skip link. A minimal keyboard check reproduced the behaviour. Setting `tabIndex={0}` on that link kept its natural order and made it reachable in all three engines. The existing keyboard test passed in Chromium, Firefox and WebKit after the change.

## Verification

| Check | Local outcome |
| --- | --- |
| Focused tests and full frontend suite | 29 focused tests passed. After building, 571 of 571 frontend tests passed with zero skips. The final build and full suite passed again after the keyboard fix. |
| Code quality | React type checking, React lint, asset/script JS lint, HTML lint, changed shell lint and monitoring asset validation passed. |
| Curriculum | Assessment QA passed for 258 questions across 17 forms. This is technical validation. Academic moderation remains required. |
| Build | React build, static assembly, route manifest, distribution references and performance budgets passed. 170 generated JS, CSS and HTML files had no sampled draft module, content or E2E auth marker. All builds used local fixture settings. Rebuild with approved deployment configuration before release. |
| Dependency audit | `npm audit --omit=dev --audit-level=high` returned zero reported runtime vulnerabilities at check time. Development advisories are outside this result. |
| Chromium student and role checks | 48 of 51 passed initially with two workers. The Careers save, Community notifications and Progress navigation assertions hit five-second waits. All three passed serially with the preview both disabled and enabled. The separate default-route test passed with the preview off. No assertions or timeouts for those three checks changed. Parallel timing remains a risk. |
| Learning and keyboard checks | Firefox passed all five focused checks. WebKit initially passed four of five, then passed the corrected keyboard test. The checks included axe on the guided lesson, rendered MathML, keyboard focus, mobile HCF activities and both assessment types. The student matrix covered 320, 360, 390, 768, 1024 and 1440 CSS pixels, including doubled root text and reduced motion. |
| Account journeys | All 27 compiled account checks passed. Nine scenarios ran in each of Chromium, Firefox and WebKit, covering invitation-only access, learner and tutor onboarding, temporary-password completion, refresh retry, recovery, rejected invitations and enquiries. These use test-owned HTTP responses. |
| Database | 557 pgTAP assertions passed across 12 transaction-scoped suites. Generated types matched `supabase/types/public.generated.ts`. See the fixture notes below. |

### Local Supabase evidence

A separate project named `odysseus-rc1` used the selected base migrations on API port 56321 and database port 56432. The project was created in a temporary directory without hosted credentials or project links. Sign-up was disabled. Local email sign-in was enabled for admin-created fictional accounts. The standard demo reset and local seed script were not run. The existing database was neither seeded nor reset. The separate fixture was stopped with its local backup preserved after the checks.

The default local stack did not start successfully. The database, Auth, REST, storage and supporting services ran with the Edge runtime and optional management services omitted. The initial pgTAP run needed an isolated database network alias and the pgTAP extension in the test transactions. The passing run used temporary test copies with `create extension if not exists pgtap with schema extensions;` immediately after `begin;`. Test bodies and rollbacks were otherwise unchanged. The following list identifies the 12 suites.

- `rls_role_matrix.test.sql`
- `student_assignment_submissions.test.sql`
- `assignment_marking_reviews.test.sql`
- `assignment_distribution.test.sql`
- `grade9_term1_learning_journey_runtime.test.sql`
- `grade9_term1_assessment_runtime.test.sql`
- `grade9_term2_batch_content_release.test.sql`
- `academic_progress_and_reports.test.sql`
- `account_management.test.sql`
- `student_guardian_management.test.sql`
- `grade9_term1_learning_foundation.test.sql`
- `grade9_term2_learning_foundation.test.sql`

The API check used two fictional students, a normal password session and the authenticated learner identity. The query requesting both student records returned only the caller’s row. Accessible assignments, redacted submissions, sessions and assigned tutors all returned successfully. Chromium used the real Supabase client with mocks and MFA bypass disabled. Playwright forwarded the browser’s local API requests to the isolated API without replacing response bodies. Home, Assignments, Progress, Learning, Careers and Settings loaded. The student was denied the admin route. The final run observed 24 distinct API paths with no HTTP failures or page errors. A first browser check expected the navigation label Learn where the page heading reads Learning. Correcting the test locator resolved that timeout.

This verifies the local server path. Direct hosted origins, production CSP, external mail, deployed Edge Functions, cross-tenant staging data, real file uploads, TOTP and the full live role journey remain separate release checks. The normal clean schema uses the enum for `learning_goals.status`. The older text-column variant remains unverified.

## Release decision

The final JavaScript total was 3,439,452 of 3,500,000 bytes. The portal bootstrap used 172,402 of 175,000 bytes. The deferred equation renderer used 51,139 of 52,000 compressed bytes. These budgets pass with limited headroom. Neither a field performance study nor a formal accessibility audit was performed.

The browser work used Playwright on Windows. It did not include physical iOS or Android hardware, Safari itself, NVDA or VoiceOver. The full 571-test frontend suite ran. Browser and database testing was scoped to the affected journeys. The entire CI release workflow, hosted integration and a production deployment were not run. The [checklist](CHECKLIST.md) records the remaining approvals, staging checks and rollback procedure.
