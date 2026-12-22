# Project Odysseus · Combined RC 2 Staging & Release Checklist

**Candidate branch:** `release/learning-studio-rc2` (built on RC 1 `6d7e13a` + Moodle 0–5 `f7c404d`).  
**Production status:** On hold pending owner approval, hosted staging acceptance and physical device/screen-reader sign-off.

## 1. Pre-merge & artifact checks

- [ ] Confirm `release/learning-studio-rc2` reconciles cleanly with the target GitHub `main` branch before merging.
- [ ] Confirm the original `feature/whole-numbers-pathway` checkout and its local archives/patches remain untouched outside the release branch.
- [ ] Run the full CI verification matrix on the exact merge candidate:
  ```powershell
  $env:VITE_WHOLE_NUMBERS_PATHWAY='false'
  $env:VITE_MOODLE_ATP_SANDBOX='false'
  $env:VITE_E2E_AUTH_MOCK='false'
  $env:VITE_PO_DEV_ADMIN_MFA_BYPASS='false'
  npm.cmd run build:react
  npm.cmd run build:assemble
  npm.cmd run perf:budget
  npm.cmd run test:frontend:unit
  npm.cmd run test:rls
  node --test tests/integration/moodle/courses.test.mjs
  npm.cmd run typecheck:react
  npm.cmd run lint:react
  npm.cmd run lint:js
  npm.cmd run lint:html
  npm.cmd run verify:edge-function-policy
  npm.cmd run check:security-definer-search-path
  npm.cmd run validate:monitoring
  npm.cmd run assessment:content:qa
  npm.cmd audit --omit=dev --audit-level=high
  ```
- [ ] Confirm production build output (`react-app-dist/` and `dist/`) contains zero `moodle-courses`, `wstoken`, `MOODLE_FIXTURE`, `http://moodle`, or E2E auth bypass strings (verified by `tests/frontend/moodle-security-verification.test.cjs`).
- [ ] Confirm `tests/integration/moodle/` remains strictly outside `supabase/functions/` so `deploy-production.yml` never deploys local sandbox code to production.

## 2. Hosted staging acceptance (required before controlled launch)

- [ ] **Supabase staging:** verify migration history, RLS policies, invitation-only sign-up, temporary-password gate, student/tutor onboarding, private Storage signed previews, release-only assignment marks & feedback, and `learning_goals.status` column compatibility.
- [ ] **Real device & assistive-technology QA:** verify physical iOS Safari and Android Chrome (keyboard, safe-area insets, orientation, 200% text, file upload picker, SVG diagrams, Temml MathML) plus VoiceOver or NVDA announcements for skip link, headings, cognitive-level controls, diagrams, and form errors.
- [ ] **Hosted Moodle decision (if enabling Moodle beyond local sandbox):**
  - Complete a separate security & operations review for hosted TLS, production SSO / server-owned identity-link issuance & revocation, Moodle token rotation/expiry, and hosted Edge gateway routing.
  - Keep Supabase authoritative for auth, tenant/class scope, assignments, assessments, released marks, school records, and skill mastery; never enable Moodle write permissions or `moodle/grade:viewall`.
- [ ] **Curriculum moderation:** owner/educator review of the 77 Grade 9 ATP subtopics, 64 Level 1–4 thinking walkthroughs, 8 interactive SVG diagrams, and Terms 3–4 publication readiness before flipping draft flags or publishing new term packs.
- [ ] Obtain explicit owner sign-off on exact commit SHA and deployment target before releasing Production from hold.

## 3. Controlled launch & rollback

1. Record the currently serving production revision, immutable build artifact, and configuration snapshot before deployment.
2. Halt rollout immediately on any auth/role leak, unreleased mark/feedback exposure, broken onboarding/login loop, broken equation/diagram rendering, or missing static route asset.
3. Roll back by redeploying the previous verified immutable artifact and matching config (or reverting the RC 2 merge commit). RC 2 applies zero production database migrations, zero RLS changes, and zero hosted Moodle mutations, so no database downgrade is required.
4. Re-verify login/sign-out, temporary password, role isolation, Learn & Temml equations, assignment submission/preview, and released-only Progress after rollback.
