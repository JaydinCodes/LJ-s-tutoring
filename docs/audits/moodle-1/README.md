# Moodle 1 — read-only course integration proof

**Scope** · 21 December 2026 · [Discovery](../moodle-0/README.md) · [Proposed contract](../moodle-0/SANDBOX.md) · [Reproduction instructions](../../../tests/integration/moodle/README.md)

**Decision for review.** A signed-in learner can retrieve only their eligible Moodle courses through a Supabase Edge Function on an isolated network. Keep production on hold. The next decision is whether to evaluate course resources in the same sandbox. A production identity link, browser experience and wider permissions are separate decisions.

## What the proof demonstrates

The [fixture client](../../../tests/integration/moodle/client.mjs) first creates fictional accounts with a sandbox-only administrator credential. A separate unprivileged container signs in with each fictional learner’s password and runs the checks. The [Edge handler](../../../tests/integration/moodle/supabase/functions/moodle-courses/courses.mts) verifies the bearer token with Auth, then calls PostgREST with that token. Existing account helpers and RLS establish the learner, their organisation and active classes. There is no service-role override inside the Edge Function.

The fixture makes explicit, unique links between portal students and Moodle users, and between portal classes and Moodle courses. The adapter first verifies the site, user, release, absence of file permissions and exact function allowlist via `core_webservice_get_site_info`. It calls `core_enrol_get_users_courses` for that same user, intersects visible courses with current class membership, rechecks Supabase access and returns only a portal class UUID and a plain-text title. The request body must be an empty JSON object. Responses use `Cache-Control: no-store`.

| Fictional scenario | Expected and observed behaviour |
| --- | --- |
| Learners in two schools, same course title | Distinct class IDs. The first learner received two courses and the second received one. Neither received the hidden or unmapped course. |
| Same-school peer with Moodle access only | 200 with an empty list. A Moodle enrolment alone gave no portal access. |
| Pending onboarding, required password change, inactive student, suspended profile, missing link | 403 with no course payload. |
| Tutor, admin, parent and NGO roles | 403 on this learner-only operation. |
| Invalid bearer or caller-supplied user ID | 401 or 400 respectively. |
| Two learners' Moodle credentials swapped | 403. No second user's courses returned. |
| Portal enrolment deactivated, then Moodle enrolment suspended | Two courses became one and then zero. The other organisation retained its course. |
| Restricted service disabled and tokens revoked | 503 with a retry status and no data. The outage could not be mistaken for an empty list. |

## Implementation and evidence

- **Stack.** Official [Moodle 5.3.2](https://moodledev.io/general/releases/5.3/5.3.2), build 20261207, PHP 8.3, PostgreSQL 17 and the distribution's Composer lock. A separate Supabase Postgres 15.8 stack used the 153 committed portal migrations, GoTrue, PostgREST, Storage and Edge Runtime v1.74.2. The [Compose project](../../../tests/integration/moodle/compose.yaml) has no published ports. The PHP installer is separate from the application network and receives no portal credentials.
- **Least privilege.** The [Moodle fixture](../../../tests/integration/moodle/moodle/fixture.php) restricts service membership to three fictional users. It prohibits participant browsing, hidden courses and gradebook-wide viewing. No admin token is used for Moodle reads. The test never grants the broad mobile service. The first live call returned an access error with expiry set on both the service-user record and token. The successful configuration uses a one-hour token and explicit membership teardown. The first run independently confirmed zero tokens, zero authorised service members and the service disabled after revocation.
- **Runtime checks.** [19 live assertions](../../../tests/integration/moodle/verify.mjs) passed twice, first during integration and then through the packaged runner in a new project with fresh identities, volumes and credentials. The test covers the adapter directly, without the hosted gateway. No student-facing page, authentication provider, migration, repository contract, dependency manifest or deployment workflow changed.
- **Local checks.** Seven [adapter tests](../../../tests/integration/moodle/courses.test.mjs) and 61 existing portal tests passed. They cover current permissions, tenant boundaries, account state, assessments, assignments, released results, query scope and deployment safeguards. In-flight revocation, malformed Moodle replies, HTTP 200 exceptions, timeouts, duplicate mappings and HTML or control characters in titles were exercised with isolated transport doubles. Deno 2.5.4 type-check and lint, strict TypeScript for the handler, ESLint on the Node modules, Node syntax checks and PHP syntax checks passed.
- **Review limits.** This proof accepts up to 100 active classes per learner and caps the Moodle response at 512 KiB. Larger responses fail closed. The eight-second upstream deadline is a sandbox setting. No hosted TLS, SSO, mobile UI, screen reader, production performance or real data test was attempted. No screenshots apply to this API-only change. The Learning Studio release and all publication gates remain unchanged.

## Checks to reproduce

Use the locked development dependencies with Node 24 and the repository CI version of Deno. The first run used the existing matching Node tool installation and the locally cached Deno executable. The following commands are relative to the worktree root. See the [harness instructions](../../../tests/integration/moodle/README.md) for the Moodle download.

```sh
node --test tests/integration/moodle/courses.test.mjs \
  tests/frontend/account-management.test.cjs \
  tests/frontend/supabase-auth-authority.test.cjs \
  tests/frontend/temporary-student-password.test.cjs \
  tests/frontend/transactional-onboarding-rate-limit.test.cjs \
  tests/frontend/multi-org-rls-isolation.test.cjs \
  tests/frontend/student-assignment-upload.test.cjs \
  tests/frontend/assignment-marking-review.test.cjs \
  tests/frontend/student-results-routes.test.cjs \
  tests/frontend/student-query-cache.test.cjs \
  tests/frontend/grade9-term1-assessment-engine.test.cjs \
  tests/frontend/edge-function-auth-hardening.test.cjs \
  tests/frontend/production-edge-deploy.test.cjs
deno check --no-lock --node-modules-dir=none tests/integration/moodle/supabase/functions/moodle-courses/index.ts
deno lint tests/integration/moodle/supabase/functions/moodle-courses/courses.mts tests/integration/moodle/supabase/functions/moodle-courses/index.ts
npx --no-install eslint "tests/integration/moodle/*.mjs" --max-warnings=0
node tests/integration/moodle/run.mjs /path/to/moodle-5.3.2.tgz
```

## Review and rollback

Review the server-owned mappings, two-function scope and revocation evidence before extending access. Retain separate sources of truth for learning, course membership, assignments and grades. Never treat Moodle enrolment as an assignment permission or Moodle progress as mastery.

The [runner](../../../tests/integration/moodle/run.mjs) disables the fixture service and tears down its own randomly named project. Its named data volumes remain isolated for recovery. Revert only the Moodle 1 files and the corresponding link in [SPECS.md](../../../SPECS.md) to remove the proof. No application or database rollback is required.
