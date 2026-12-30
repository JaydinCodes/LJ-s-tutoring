# Production release guardrails

Production deployments are intentionally no longer started by a GitHub push.
`.do/app.yaml` sets `deploy_on_push: false`; `.github/workflows/deploy-production.yml`
starts a DigitalOcean deployment only after the `Release Gates` workflow succeeds
for the current `main` commit. It verifies that `main` still points at that same
SHA immediately before calling DigitalOcean. A later push therefore receives its
own release gate and the older result cannot deploy.

The deployment preflight reads these GitHub secret names from the `production`
environment or repository configuration:

- DigitalOcean `DIGITAL_ACCESS_TOKEN` and `DIGITAL_APP_ID`.
- Supabase `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PRODUCTION_PROJECT_REF`, and `SUPABASE_DB_PASSWORD`.
- Cloudflare `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

`CLOUDFLARE_ORIGIN_URL` is a GitHub Actions variable. The deploy job also requires
the repository variable `ODYSSEUS_GRADE9_PILOT_RELEASE_APPROVED=true`. Keep values
in provider and GitHub controls. The workflow has separate inputs for approved
worksheet releases and a `PRODUCTION_ORIGINS` override for deployment probes.

Set the workflow's `production` environment to require the release approvers your
team chooses. Environment protection is the final human approval point after the
automated release gate.

## Required GitHub branch rules

Branch protection/rulesets are repository settings and cannot be enforced by a
checked-in ZIP. In GitHub, protect `main`, require pull requests, dismiss stale
approvals, block force pushes, and require these checks to pass before merging:

- `Security Stack / secret-scan`
- `Security Stack / sast-codeql`
- `Security Stack / edge-function-static`
- `Security Stack / dependency-policy`
- `Release Gates / gates`

`App CI` and `QA` are workflow-dispatch diagnostics. Use the combined release
gate and Security Stack jobs for required PR checks. The `gates` job aggregates
quality, database runtime, static QA, Lighthouse and browser jobs.

The release evidence artifact records the actual outcome of each required job
and the rollback template check. A local collector run without supplied results
records `not_run`. CI uploads the evidence before rejecting a failed release
gate. The rollback template check confirms the generated document is present.
Complete the release-specific recovery details before approving production.

DigitalOcean App Platform builds the configured GitHub source rather than
accepting a GitHub Actions build artifact. The pre-deployment SHA check plus the
single-concurrency release workflow ensures that source is the commit that passed
Release Gates. If the platform is later changed to support immutable uploaded
artifacts, retain this workflow and replace only its final deployment step.

## Packet 20R production hold

The [Packet 20R release decision](../../releases/evidence/PACKET_20R_RELEASE_CLOSURE.md) is NO-GO. The exact-main Release Gates failed and the deployment job skipped. Current branch rules require only gates and zero approving reviews. Record an independent review, required security check dispositions and final main evidence before granting the environment approval.

The workflow deploys the DigitalOcean static site before Supabase changes and then deploys Edge Functions together. Before approving it for this packet, verify an immutable compatible Moodle plugin and replacement Azure access paths, rehearse the eight migration versions against populated staging, secure the recovery point, and pause and drain deletion processing and affected retention apply triggers. Keep workers paused until their matching RPCs, Edge Functions, Moodle contract and safe retry have passed. The scheduled privacy resumer is active on the production baseline.

## Remediation release order

1. Verify the isolated database replay and approve the standalone curriculum RLS
   migration `20261229095000`. Record a schema snapshot and verify authorised
   student curriculum reads, admin revision access and anonymous denial after release.
2. Verify `20261229100000` against student, tutor, coordinator, guardian and admin
   workflows. Check pending and suspended accounts, direct assignment write denial,
   and the authoring and publishing RPCs.
3. Pair `20261229101000` and `20261229110000` with the deletion and Moodle Edge
   Functions. Upgrade and verify the Moodle plugin and its restricted service
   contract first. During the cutover, pause deletion processing through the
   approved operations procedure, apply both migrations, deploy the matching
   workers, verify the new RPC signatures, then resume pending requests. Preserve
   the Moodle account link until remote suspension has been confirmed.
4. Release independent portal, learning and CI changes after their targeted
   checks and the full release gate. Check the static shell and browser route
   transition for legacy portal URLs on desktop and phone widths.

Before approval, record Supabase backup and Storage restore evidence, exact SHAs
for the frontend and Edge Functions, and the Moodle plugin artifact and version.
Run learner and tutor deletion with authorised synthetic accounts in a staging
environment, including an interrupted external call and a successful retry.
Verify production using approved read-only probes and the existing release gates.

For a rollback, pause affected workers before rolling back Edge or Moodle code
that depends on a changed schema. Recover a compatible artifact, or repair the
database forward with a reviewed migration. Restoring erased personal data
requires a separate approved recovery decision. Preserve privacy processing
receipts, fault evidence and the pending work queue during recovery.
