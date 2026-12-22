# Moodle 4 • Gradebook, Feedback and Progress Integration

**Scope** — local review branch `feat/moodle-4-progress-gradebook` on Moodle 3 (`b6cdfd0`). Proves a least-privilege, fail-closed Moodle gradebook read boundary that preserves separate mark-release and feedback-release gates, genuine zeros, and Supabase authority over Progress, released averages, school records and skill mastery. Also wires released CAPS cognitive-level breakdowns in Result Details to an honest projected exam paper band. No live Moodle site, production database, RLS policy, schema or release control was changed.

## What the learner sees

- **Progress · Marks (`/dashboard/student/results`)** — Authoritative Supabase released marks, subject breakdown, weakest-topic guidance, mark history and anonymous class analytics stay completely intact.
- **Moodle gradebook & feedback (local sandbox only)** — When `import.meta.env.DEV && VITE_MOODLE_ATP_SANDBOX === 'true'` against loopback Supabase, [StudentResultsRoute.tsx](../../../src/features/students/StudentResultsRoute.tsx) renders a clearly separated **Moodle gradebook & feedback** section using [moodleGradebook.ts](../../../src/features/students/moodleGradebook.ts) (`useMoodleGradebook()`):
  - Displays explicit loading, empty, error/retry and ready states.
  - Preserves genuine zero marks (`0% (0 / 10)`) without confusing them with missing grades.
  - Redacts withheld feedback independently of mark release (`No written feedback released yet.`), and supports feedback-only entries (`Mark withheld`) when a mark is not yet released.
  - States clearly that official portal averages, school records and skill mastery remain authoritative on Supabase.
  - In production builds (`npm run build:react`), the `moodle-courses` invocation is dead-code eliminated and zero Moodle requests ever run.
- **Result Detail · Released CAPS Projected Paper Band (`/dashboard/student/results/:resultId`)** — Inside `CAPS cognitive levels`, `projectReleasedCognitivePaperBand()` converts real released cognitive-level scores (`Knowledge` 25%, `Routine Procedure` 45%, `Complex Procedure` 20%, `Problem Solving` 10%) into a transparent projected CAPS exam paper band and highlights the highest-impact cognitive level to strengthen next. Older results without cognitive breakdowns keep their existing empty fallback without inventing numbers.

## Moodle 4 sandbox read boundary

Extends [courses.mts](../../../tests/integration/moodle/supabase/functions/moodle-courses/courses.mts), [fixture.php](../../../tests/integration/moodle/moodle/fixture.php), [gradebook.json](../../../tests/integration/moodle/moodle/gradebook.json) and [verify.mjs](../../../tests/integration/moodle/verify.mjs):
- Keeps `{}` (Moodle 1 courses), `{"outline":"grade9-maths-2026"}` (Moodle 2 study notes), and `{"outline":"grade9-maths-2026","view":"question-levels"}` (Moodle 3 level guides) unchanged.
- Adds fixed request `{"view":"gradebook"}` (rejects any caller-supplied user/course/item IDs with `400 invalid_request` before I/O).
- Adds ONLY `gradereport_user_get_grade_items` to the restricted sandbox service (`4` read-only functions total; `downloadfiles=0`, `uploadfiles=0`, and `CAP_PROHIBIT` on `moodle/grade:viewall`, `moodle/course:viewparticipants`, `moodle/course:viewhiddencourses`, `moodle/course:viewhiddenactivities` remain enforced).
- Calls `gradereport_user_get_grade_items` strictly with the verified learner's own `userid` and allowlisted `courseid`, verifies `usergrades` contains ONLY `expectedUserId` (failing closed `503` if another user's row appears), skips hidden and unmapped grade items, enforces independent `marksReleased` and `feedbackReleased` portal flags, verifies released feedback text against server-owned plain text (rejecting HTML/tampering with `503`), and rechecks Supabase access before returning `Cache-Control: no-store`.

## Verification evidence

| Check | Result |
| --- | --- |
| Unit, results & Moodle 1–4 adapter suite (`moodle-gradebook`, `student-results-routes`, `student-query-cache`, `grade9-cognitive-levels`, `frontend-performance-budget`, `phase2-web-quality`, `tests/integration/moodle/courses.test.mjs`) | Passed (44/44) |
| Auth, RLS & marking review regressions (`account-management`, `supabase-auth-authority`, `temporary-student-password`, `multi-org-rls-isolation`, `assignment-marking-review`, `student-assignment-upload`) | Passed (26/26) |
| `npm run typecheck:react`, `npm run lint:react`, Moodle ESLint | Passed (0 errors, 0 warnings) |
| `npm run build:react` & `npm run perf:budget` | Passed — `student-learning.css` 25,857/26,000 B (4,845 B gzip); deferred CSS 38,094/40,000 B; generated JS 3,435,465/3,500,000 B; `moodle-courses` omitted from production `StudentResultsRoute` chunk |
| PHP 8.3 lint (`moodlehq/moodle-php-apache:8.3`) & Deno 2.5.4 (`denoland/deno:2.5.4`) | Passed — `php -l` zero syntax errors on `fixture.php`, `install.php`, `config.php`; `deno check` & `deno lint` clean on `index.ts` and `courses.mts` |
| Live Docker Moodle 5.3.2 + Supabase 153-migration sandbox (`node tests/integration/moodle/run.mjs`) | Passed (`LIVE_DOCKER_EXIT=0`, project `odysseus-m2-8146b696f7d0`) — 35 live sandbox checks passed: independent sign-ins, restricted roles, 17 ATP study notes, 9 Level 1–4 guides, Moodle 4 gradebook release & redaction (genuine `0%`, withheld feedback, feedback-only, hidden/unmapped redaction), credential swap, enrolment suspension and full token/service revocation |
| Playwright E2E (`tests/e2e-react/moodle-gradebook-progress.spec.ts`) | Passed (`1/1`) — verified error/retry, released mark + feedback, genuine `0%` with withheld feedback, feedback-only with withheld mark, and zero overflow at 390, 768, 1440 px + dark 390 px |

### Screenshots

- Progress with separated Moodle gradebook: [390 px](screenshots/progress-gradebook-390.png) · [768 px](screenshots/progress-gradebook-768.png) · [1440 px](screenshots/progress-gradebook-1440.png) · [Dark 390 px](screenshots/progress-gradebook-dark-390.png)

## Review limits and rollback

- The live Moodle 5.3.2 Docker run exercises the isolated Compose network and disposable local Supabase stack; hosted TLS, SSO, gateway routing and production credential lifecycles remain out of scope until separately reviewed.
- Production authority remains strictly on Supabase (`studentResultsRepository.ts`, `StudentProgressRoute.tsx`, and marking review RPCs). No Moodle grade is ever written to Supabase, averaged into portal marks, or exposed to guardians/APS/reports.
- Roll back cleanly by reverting branch `feat/moodle-4-progress-gradebook` relative to Moodle 3 (`b6cdfd0`).
