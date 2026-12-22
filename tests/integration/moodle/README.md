# Moodle 1 and 2 local course and content proof

This directory is a disposable integration test of the [Moodle 0 proposal](../../../docs/audits/moodle-0/SANDBOX.md). The Edge Function runs directly in Supabase Edge Runtime, outside the application's deployment inventory. There is no public route, production credential, deployable configuration change or second login UI. The test client signs into local Supabase Auth and forwards the learner's access token. No Moodle credential goes to the client.

## Run locally

Use Node 24, Docker with Linux containers and Compose v2 or newer. Use a local Docker context. The runner provisions a randomly named project on an internal network with no host ports. The only container allowed to download PHP packages is a separate, temporary Composer installer. It mounts the fresh Moodle code volume before the site configuration exists. Allocate time for the initial image downloads and Moodle schema setup.

1. Download the [official Moodle 5.3.2 archive](https://download.moodle.org/download.php/direct/stable503/moodle-5.3.2.tgz) outside the repository. The runner verifies SHA-256 against the [published checksum](https://download.moodle.org/download.php/direct/stable503/moodle-5.3.2.tgz.sha256) before extraction. This pin is for reproducing the proof. Review [supported patches](https://moodledev.io/general/releases) before wider use.
2. From the repository root run the following commands with the actual path to the archive.

```sh
node --test tests/integration/moodle/courses.test.mjs
node tests/integration/moodle/run.mjs /path/to/moodle-5.3.2.tgz
```

The script creates two PostgreSQL databases in separate containers. One uses the Supabase image with GoTrue, Storage and PostgREST for the portal's committed migration chain. The second is dedicated to Moodle with its own PostgreSQL 17 volume, code volume and separate persistent file volume. No existing project is linked, seeded, reset or upgraded. The setup uses the Moodle distribution's licence acceptance option and its locked Composer dependencies. It disables mail and public Supabase signup.

Configure only a local Docker engine. The complete project is private to that engine. A local Docker administrator can inspect container environments, so never substitute real credentials here.

The runner checks the internal Auth and Storage health endpoints and schema prerequisites before applying portal migrations. The test-only bootstrap client runs in a short-lived container using the Storage service configuration. It can finish independently of the Storage API process. The learner client runs separately without the admin key. Every probe logs in independently. The Edge Function gets only the fixture link map and short-lived Moodle tokens. HTTP is restricted to the private Docker network. The direct Auth and PostgREST service addresses are local equivalents of the hosted gateway. There is no hosted gateway, SSO or production token lifecycle test here.

## What the proof checks

- Two tenants have courses with the same name but different mapped classes. A peer in the first school is enrolled in Moodle alone. A hidden course and an unmapped course must not appear.
- Current Supabase identity, profile role, account status, student status, organisation and active class membership are checked with the user's JWT. The portal treats a missing profile as incomplete onboarding. Unexpected input, missing credentials and unresolved links fail closed.
- The [adapter](supabase/functions/moodle-courses/courses.mts) checks the returned Moodle site, exact learner ID, release, file permissions and service allowlist before calling the course function. It checks local access again after the remote call. An empty JSON object returns class IDs and plain-text titles. The fixed request `{"outline":"grade9-maths-2026"}` selects a single authorised, mapped source and returns only stable subtopic identifiers and verified plain text. A request cannot supply an identity, course or module.
- Moodle 2 adds only `core_course_get_contents` to the original two-function service. The caller explicitly excludes file contents. Only learner-visible text-and-media activities on visible sections qualify. The server checks module and section IDs and requires an exact copy match with the seeded [study notes](moodle/notes.json). Editing an activity after review fails closed. Hidden and unmapped activities are tested separately.
- The [live checks](verify.mjs) cover independent sessions, permission denials, swapped Moodle credentials, removal of a portal enrolment, suspension of a Moodle enrolment and service revocation. The [unit suite](courses.test.mjs) covers malformed responses, provider errors, hidden and duplicate records, redirect policy and revocation during a read.
- Runtime failures return no course data. An empty list represents a successful check with no eligible courses. Never copy tokens, full Moodle responses or SQL diagnostics into test reports.

## Shutdown and limitations

The runner revokes fixture tokens, removes service authorisations and disables the fixture service before tearing down its own containers. Named volumes remain scoped to that run. Treat them as sensitive even with fictional accounts. An interrupted run may require manual revocation. Use only the exact sandbox project name printed by the runner to identify its containers and volumes. Do not use global Docker cleanup. The Moodle tokens expire after one hour. Restricted user membership is removed on teardown. Container credentials are generated anew per run.

The optional [Learn test](../../../docs/audits/moodle-2/README.md) uses Playwright to relay an isolated request and its validated response. The browser has no access to Docker services. The portal still owns login, the learning journey and progress. This proof grants no Moodle domain ownership and has no grade, file, attendance, quiz or submission integration. A hosted implementation needs a reviewed identity-link and credential lifecycle, hosted trust boundary, TLS, browser session tests and a separate decision on content permissions. Preserve existing portal contracts and release gates.
