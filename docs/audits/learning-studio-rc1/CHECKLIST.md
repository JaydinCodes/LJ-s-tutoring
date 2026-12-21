# Project Odysseus · Frontend release checklist

The owner approved the design through [PR 5](../learning-studio-pr5/README.md) and authorised integration. Preserve the repository’s protected checks and separate production deployment controls. This frontend release excludes Moodle and publication of draft assessments.

## Review the candidate

- [ ] Compare the reviewed base `5055df0578b01a25fd89e028a4ef05aa68694848` with the current GitHub target immediately before integration. Reconcile newer work in a separate branch and repeat affected checks.
- [ ] Check the [change report](README.md) and [approved comparison gallery](../learning-studio-pr5/review.html). Confirm Home, Learn, Assignments, Progress and More, account help, single Progress navigation, tutor support, and restricted Community. Exercise navigation with a keyboard and at 200% text.
- [ ] Confirm the original Whole Numbers working tree remains intact. Keep its ZIP, patch exports, unrelated changes and database compatibility proposal out of this frontend release.
- [ ] Inspect the pending files and ensure no credentials, local environment files, traces, temporary fixture configuration or build directories are included.

## Validate before release

- [ ] Run the required checks in `.github/workflows/app-ci.yml` and `.github/workflows/release-gates.yml` on the exact candidate. The [local browser commands](BROWSER-CHECKS.md) and checks below cover selected parts of that workflow.
- [ ] Use the checked-in lockfile and build the React assets before running the full frontend suite. The prerender test reads those assets. Use a separate terminal with the project's authorised test settings.

```powershell
npm.cmd ci --ignore-scripts --prefer-offline --no-audit --no-fund
npm.cmd run typecheck:react
npm.cmd run lint:react
npm.cmd run lint:js
npm.cmd run lint:html
npm.cmd run build:react
npm.cmd run test:frontend:unit
npm.cmd run assessment:content:qa
npm.cmd run validate:monitoring
npm.cmd run build:assemble
npm.cmd run perf:budget
npm.cmd audit --omit=dev --audit-level=high
```

- [ ] In an approved isolated test project verify the expected migration history, generated types, RLS, role and tenant boundaries, private Storage access, invitation approval, password gates, release-only results, tutor marking, reports and session refresh. Do not run a reset against an existing project.
- [ ] Check the actual target's `learning_goals.status` column type and migration history with the database owner. The clean fixture uses the enum. An older installation may need the separately reviewed compatibility migration from the original worktree. Keep that decision separate from these UI changes.
- [ ] Check Safari on a physical iPhone and Chrome on Android. Test the keyboard, viewport insets, orientation changes, enlarged text, uploading a photograph and returning from the file picker. Test VoiceOver or NVDA for navigation announcements, maths, field errors and focus restoration.
- [ ] Confirm real email delivery and allowed return URLs in approved staging. Use only test recipients and fictional accounts. Confirm live external services are appropriate for that environment.
- [ ] Inspect deployment configuration independently. Build with approved public settings, the draft pathway disabled, no E2E auth or MFA bypass flags and no private credentials in the browser. Never promote local fixture builds. Validate CSP, the signed assignment preview and the route manifest. Keep Odie optional. No Moodle work is included.
- [ ] Obtain owner approval of outstanding risk and of the exact revision and deployment target before any release.

## Rollback and verification

1. Before integration, record the current serving revision, immutable application artifact, configuration version and last verified login, assignment and results behaviour. Preserve that artifact and its matching assets.
2. If the local candidate is rejected, keep its separate branch and worktree for review. All original worktrees remain available.
3. After an authorised deployment, stop the rollout for an access-control error, unreleased marks appearing, a broken login or onboarding loop, failed submissions, unreadable equations or missing route assets. Restrict access and escalate suspected data exposure through the existing incident process.
4. Restore the previous verified frontend artifact with its matching configuration and cache versions through the approved deployment mechanism. If integration was committed, prepare a scoped revert of the reviewed frontend change. Do not reset a developer's checkout.
5. Retest login and sign-out, temporary password and onboarding gates, learner and staff role denials, Learn and mathematics, an assignment preview and submission, released results and tutor visibility. Confirm no duplicate writes and review the relevant error signals.
6. Record the restored revision, time, reason and verification outcome. This candidate requires no database downgrade, record deletion, policy change or Moodle rollback.
