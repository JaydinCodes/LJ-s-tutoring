# Moodle 1 proposal — prove a learner can read their own courses

[Return to the Moodle 0 audit](README.md)

**For review.** No sandbox, token, account, endpoint, schema change or synchronisation was created in Moodle 0. The scope of the proposed proof is a course list for fictional learners. Exclude course content, attachments, accounts, gradebook, quiz attempts, messages and all write operations.

## Source inventory

These are **candidates found in the local 5.0.12 code**. The installed site's functions, capabilities and responses must be checked again against the selected sandbox release. A function in a PHP file is not evidence that a service enables it or that a particular role can call it.

| Candidate | Source path relative to local Moodle root | Decision |
| --- | --- | --- |
| `core_webservice_get_site_info` | `lib/db/services.php`, `webservice/externallib.php` | First read. Verify expected site, user, supported release and service function list. Treat the response as private. Never return it to the client. |
| `core_enrol_get_users_courses` | `lib/db/services.php`, `enrol/externallib.php` | Second read. The source requests active enrolments and checks access per course. Supply the verified Moodle user's own ID and `returnusercount=false`. Exclude hidden courses. |
| `core_course_get_contents` | `lib/db/services.php`, `course/externallib.php` | Defer. Section and activity visibility, availability, rich content, media and protected file URLs need separate rules. |
| `mod_assign_get_assignments`, `mod_assign_get_submission_status`, `mod_assign_get_grades` | `mod/assign/db/services.php`, `mod/assign/externallib.php` | Defer. Assignment lists, individual feedback and grader data have different audiences. Never use a staff grade feed for a student view. |
| `mod_quiz_get_quizzes_by_courses`, `mod_quiz_get_user_attempts` | `mod/quiz/db/services.php`, `mod/quiz/classes/external.php` | Defer. A quiz or attempt ID does not establish a portal assessment definition, version, result or release. |
| `gradereport_user_get_grade_items`, `core_completion_get_activities_completion_status` | `grade/report/user/db/services.php`, `grade/report/user/classes/external/user.php`, `lib/db/services.php` | Defer. A course grade, activity completion and independently demonstrated skill are distinct evidence. |
| File download and draft upload | `webservice/pluginfile.php`, `webservice/upload.php` | Disable both service permissions. No tokenised file URLs in the browser. A later file design must check ownership on every access, respect private previews and define retention. |

**Capability check.** The local registration for `core_enrol_get_users_courses` lists `moodle/course:viewparticipants`. The implementation separately checks participant and profile visibility when the requested user differs from the caller. Test the self-read with the least privileges available. Do not grant roster browsing, user search, hidden course access or grader rights to make the proof pass. If the target release cannot isolate self-reads, stop and review a smaller Moodle-side function. Do not substitute a shared administrator token.

## Isolation and identity

1. Use a new local project, separate ports, a fresh code checkout, explicit persistent volumes for both PostgreSQL and `moodledata`, and a separate disposable Supabase project. Keep published ports on loopback and restrict the server connection to the isolated network. Use no real account, production backup, linked database, live email or external grading service. Leave the reference containers and volumes alone.
2. Pin a supported release, check the [upgrade and environment requirements](https://docs.moodle.org/503/en/Upgrading) and verify installation status. In the sandbox only, inspect the site's API documentation and configure a [restricted custom web service](https://docs.moodle.org/503/en/Using_web_services). Allow only the first two functions above and explicitly authorised fictional accounts. Use REST, disable file transfers and inspect effective capabilities. Do not enable the broad mobile service for this exercise.
3. Use separate, expiring credentials for each fictional Moodle learner. Keep them in server-only fixture configuration with a revocation and cleanup step. Do not reuse Supabase passwords, forward a Supabase JWT to Moodle, collect learner passwords or put Moodle secrets in client variables, URLs, logs or screenshots. This tests isolation only. A production credential lifecycle and any single sign-on mechanism require separate design.
4. Record an explicit server-owned mapping for the fixture. Map `(site key, organisation ID, student ID)` to one Moodle user ID and `(site key, organisation ID, class ID)` to one Moodle course ID. Scope numeric IDs to the configured site. The local `get_site_info` implementation returns `SITEID` for `siteid`, so that number cannot identify a unique installation. For this proof, reject duplicate, conflicting, revoked or cross-organisation links in either direction. No automatic matching by email, display name or title. Do not map an assignment, topic, score or activity by inference.
5. Keep the proof independent of the existing dashboard. [Student queries](../../../src/features/students/studentQueries.ts) and [learning queries](../../../src/features/learning/studentLearningQueries.ts) already have learner-scoped keys. Do not populate those caches with external data or use a truncated dashboard list as the access check.

## Proposed read contract

A test client sends an authenticated POST to a dedicated local Supabase Edge Function with exactly `{}` as the JSON body. It cannot choose the site, user, class, organisation, role or Moodle function. Use a fixed server-configured origin, keep credentials in the server request body, require TLS beyond a strictly isolated local test network and reject redirects. The function performs no domain writes. Normal provider access logs may still change.

```ts
type CourseSummary = Readonly<{
  classId: string
  title: string
}>

type CourseListResponse =
  | { status: 'ready', courses: readonly CourseSummary[] }
  | { status: 'unauthenticated' }
  | { status: 'unavailable' }
  | { status: 'invalid_request' }
  | { status: 'retry_later' }
```

| HTTP | Response | Contract |
| --- | --- | --- |
| 200 | `ready` | Only authorised courses. `classId` is the portal class UUID. A verified empty intersection is `courses: []`. |
| 400 | `invalid_request` | Reject extra keys, non-empty input, wrong content type or malformed JSON before any Moodle request. |
| 401 | `unauthenticated` | Missing, expired or invalid Supabase session. |
| 403 | `unavailable` | Account, enrolment scope, mapping or remote identity cannot be trusted. Give the same response for inaccessible and non-existent links. |
| 503 | `retry_later` | Upstream timeout, service misconfiguration, rate limit, invalid response or unavailable dependency. Never present an outage as an empty course list. |

### Validation order

1. Verify the bearer token with Supabase Auth. Use a caller-scoped client and authoritative state. Require current student role, active profile and student, a known organisation, completed onboarding and no pending password change. Recheck [the password requirement](../../../supabase/functions/complete-temporary-password/index.ts) against current trusted metadata. Never trust client-decoded claims alone.
2. Derive the current student and organisation using the [existing SQL helpers](../../../supabase/migrations/20261217130000_central_account_management.sql) and [organisation lookup](../../../supabase/migrations/20260808222743_enforce_active_principal_authorization.sql). Confirm the organisation matches the learner, the class belongs to that organisation, and both class and enrolment are active. Use caller-visible authorised rows. If the existing policies cannot establish scope, stop for review. No service-role fallback.
3. Verify a unique, current fixture identity. No local class membership means an empty list for an otherwise authorised and linked user. A missing required mapping is an access failure. Resolve the credential on the server. Check the allowlisted site URL and Moodle user ID from the first read before requesting courses. Reject a wrong identity, unexpected service privileges or unsupported version.
4. Validate Moodle responses at runtime, including exception objects returned with HTTP 200. Accept only positive safe integer IDs, the expected visibility values and bounded plain-text names. Project only approved fields. Reject duplicate IDs and malformed responses. Never render remote HTML or echo an upstream error. Keep Moodle IDs, staff, counts, progress, descriptions and URLs private.
5. Intersect visible Moodle enrolments with the explicitly linked active portal classes. Ignore unrelated remote courses. Revalidate access before returning if the account or enrolment could have changed during the call. Return a deterministic list ordered by title then class ID. No persisted cache or stale fallback. Log only the request correlation ID, outcome category and timing. Use `Cache-Control: no-store`, bounded request time and one explicit user retry. Keep the existing portal usable if Moodle is unavailable.

## Acceptance evidence for the next review

Use fictional learners A and B in separate organisations, a second learner in A's organisation, two courses with identical names and one hidden course. Exercise the actual local API with separate signed-in sessions. Never record raw responses or credentials.

| Test | Expected observation |
| --- | --- |
| Linked A and B, including repeated titles | Each receives only their own active mapped classes. Changing session in the same browser shows no previous results. |
| Another learner in A's organisation | No access based on matching organisation alone. No course access follows a direct assignment target. |
| Caller supplies a different user, role, site URL or course ID | 400 and zero outbound Moodle requests. |
| Expired token, wrong role, paused account, inactive student, missing onboarding or pending password change | 401 or 403 before Moodle. Include tutor, parent, NGO and admin sessions. |
| Missing, duplicate or revoked learner link | 403 before Moodle. Switching the two server fixture credentials fails the first identity check with no course read. |
| Learner removed from class, Moodle enrolment suspended, course hidden or expired | No corresponding course returned. Confirm revocation on a fresh request and during an in-flight read. |
| No eligible courses | 200 with an empty list, distinguishable from upstream failure. |
| Missing capability, unexpected functions, Moodle error object, malformed data, timeout or rate limit | No course data or raw error. No broadening permissions. Retry only after the cause is resolved. |
| Privacy and regression check | Only the two agreed read functions are reachable. No secrets, raw Moodle records or hidden data in responses or diagnostics. The [existing role journeys](../../../tests/e2e-react/supabase-role-journeys.spec.ts) and [Grade 9 journeys](../../../tests/e2e-react/grade9-term1-real-journey.spec.ts) remain independent. |

**Stop after the proof.** Record the tested versions, effective roles, sanitised pass/fail counts, outstanding limitations and revocation result. Disable the test service and revoke its credentials when finished. A course-list proof does not authorise production links, grade sync, file transfer or publication.
