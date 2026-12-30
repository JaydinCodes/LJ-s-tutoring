# Production Moodle 5.3.2 LTS Hosting & Cutover Runbook

This directory contains the hardened production hosting kits, `local_odysseus_sync` Moodle plugin, and restricted REST provisioning CLI for connecting a hosted **Moodle 5.3.2 LTS** instance to Project Odysseus (`supabase/functions/moodle-courses` and `supabase/functions/admin-moodle-sync`).

## Architectural Boundaries

- **Supabase remains authoritative** for learner authentication, active-student status, tenant/class enrolments, assignments, assessments, school records, and skill mastery.
- **Moodle is read-only supplementary delivery** for approved plain-text study notes, CAPS cognitive level guides, and released supplementary gradebook items — plus full tutor/admin authoring at `https://moodle.projectodysseus.live`.
- **Zero Moodle credentials in browser code**: learner tokens live exclusively in `private.moodle_learner_tokens` inside Postgres and are readable only by `service_role` via the `public.get_moodle_learner_context` RPC after the Edge Function verifies the caller's JWT, active student record, organisation, and class enrolments both before and after calling Moodle.
- **Native fallback**: verified active learners without a Moodle link receive HTTP `200 { "status": "not_linked" }` (zero Moodle calls and zero alert banners); revoked or expired links fail closed with `403`, and unset `MOODLE_BASE_URL` fails closed with `503`.

---

## Option A (Primary Production Target): Azure App Service + PostgreSQL Flexible Server

`ops/moodle/deploy-azure-appservice.sh` builds `ops/moodle/Dockerfile.appservice` (Moodle 5.3.2 LTS with `/var/www/html/public` webroot and `local_odysseus_sync` plugin) and deploys it with Packet 12 security hardening:

- **Azure Container Registry**: created with `--admin-enabled false`; Web App pulls via System-Assigned Managed Identity (`AcrPull` + `acrUseManagedIdentityCreds=true`).
- **PostgreSQL Flexible Server**: created with `--public-access None` (never `0.0.0.0`); either uses private VNet integration (`USE_PRIVATE_VNET=true`, `PG_SUBNET_ID`, `PG_PRIVATE_DNS_ZONE_ID`, `APP_SUBNET_ID`) or binds explicit per-IP firewall rules restricted to the Web App's `possibleOutboundIpAddresses`.
- **Secrets hygiene**: never echoes `MOODLE_ADMIN_PASS` or `DB_PASS` to stdout; passes App Settings via a mode-`0600` temp JSON file deleted on exit and writes bootstrap secrets to `${SECRETS_OUT_DIR:-$HOME/.odysseus-moodle-secrets}/${WEBAPP_NAME}.env` (`chmod 600`).
- **Runtime hardening (`appservice-entrypoint.sh`)**: mode-`0750` temp/cache dirs, positional `su` args without shell interpolation, and version-gated `upgrade.php --non-interactive` (never `--allow-unstable`; set `MOODLE_RUN_UPGRADE=true` for intentional manual upgrades).

```bash
# Run in Azure Cloud Shell (https://shell.azure.com, Bash)
bash ops/moodle/deploy-azure-appservice.sh
```

---

## Option B (Secondary / Self-Hosted VM): Single Ubuntu 24.04 VM / Droplet

`ops/moodle/docker-compose.production.yml` + `ops/moodle/azure-bootstrap.sh` provide an updated Moodle 5.3.2 LTS Docker Compose stack (Caddy automatic HTTPS + `moodlehq/moodle-php-apache:8.3` serving `/var/www/html/public` with `./local_odysseus_sync` mounted + PostgreSQL 17 on an `internal: true` network + cron).

```bash
scp -r ops/moodle azureuser@<VM_PUBLIC_IP>:/tmp/odysseus-moodle
ssh azureuser@<VM_PUBLIC_IP>
sudo mkdir -p /srv && sudo mv /tmp/odysseus-moodle /srv/odysseus-moodle
sudo MOODLE_DOMAIN=moodle.projectodysseus.live \
     CADDY_ADMIN_EMAIL=ops@projectodysseus.live \
     MOODLE_ADMIN_EMAIL=admin@projectodysseus.live \
     bash /srv/odysseus-moodle/azure-bootstrap.sh
```

---

## Link Classes, Learners, and Tokens

### Azure deployment verification and cutover sequence

The public login route (`https://moodle.projectodysseus.live/login/index.php`) returns HTTP 200 with HTTPS-only enabled, and `/webservice/rest/server.php` rejects unauthenticated calls with `invalidtoken`. Read-only Azure inspection previously found the ACR admin account enabled, managed-identity image pulls disabled, and PostgreSQL using the Azure-wide `0.0.0.0` firewall rule.

Obtain a recorded infrastructure change approval before this cutover. Use this sequence to prove replacement access before removing legacy paths. The bootstrap script can disable ACR admin access on an existing registry and reuse the old 5.3.2 image tag. Use the staged steps below for an existing production deployment.

1. **ACR Managed Identity cutover (replace ACR admin credentials)**:
   - Record and retain the current image digest in ACR for rollback. Build and publish a separately tagged immutable image containing `local_odysseus_sync` `2026122900`.
   - Assign System-Assigned Managed Identity to the Web App (`az webapp identity assign`), grant `AcrPull` on the ACR scope (`az role assignment create --role AcrPull`), and enable `acrUseManagedIdentityCreds=true` (`az webapp config set --generic-configurations '{"acrUseManagedIdentityCreds": true}'`).
   - Prove a fresh image pull and successful boot via Managed Identity in a slot or isolated validation app under the replacement configuration. Record the pull identity and artifact digest. Then switch production to the verified configuration and confirm a healthy pull before removing legacy registry settings.
   - **Only after** the replacement path is verified in production, disable the ACR admin user (`az acr update --admin-enabled false`).
2. **PostgreSQL Flexible Server cutover (replace `0.0.0.0` Azure-wide firewall rule)**:
   - Either add explicit per-IP firewall rules for every address in `az webapp show --query possibleOutboundIpAddresses -o tsv` (`odysseus-webapp-ip-<n>`, matching `deploy-azure-appservice.sh`), **or** attach VNet integration (`USE_PRIVATE_VNET=true`, `APP_SUBNET_ID`, `PG_SUBNET_ID`, `PG_PRIVATE_DNS_ZONE_ID`).
   - Prove a TLS database connection from the replacement network path in a slot or isolated target without the Azure-wide rule. Reconcile outbound IP inventory or VNet and private DNS before production cutover. Confirm Moodle database connectivity after the production switch.
   - **Only after** scoped connectivity is verified, delete the legacy `0.0.0.0` (`AllowAllAzureServicesAndResourcesWithinAzureIps`) firewall rule.
3. **Plugin version `2026122900` & synthetic learner verification**:
   - Confirm `/var/www/html/public/local/odysseus_sync/version.php` on the running container reports `$plugin->version = 2026122900` (or later).
   - Using an **approved synthetic learner** and the restricted `MOODLE_ADMIN_TOKEN`, invoke `local_odysseus_sync_revoke_learner` with `userid=<synthetic_moodle_user_id>&suspenduser=1` against `https://moodle.projectodysseus.live/webservice/rest/server.php` (never log or commit the token):
     - First call must return `{"revoked":true,"userid":<id>,"privacyconfirmed":true}` and suspend the synthetic Moodle account, delete its tokens, unenrol manual courses, and destroy active sessions.
     - Repeat call must also return `{"revoked":true,"userid":<id>,"privacyconfirmed":true}` (idempotent retry confirmation).
   - A successful login-page check only confirms the public HTTPS route; do not enable `process-privacy-deletion` against Moodle in production until the `2026122900` plugin and synthetic learner checks pass.

Use the Admin portal (**Classes & Moodle → Moodle 1-Click Sync**) once `MOODLE_BASE_URL` and `MOODLE_ADMIN_TOKEN` are configured in Supabase Edge Function secrets.

For CLI fallback / token rotation on the Moodle host:

```bash
php /opt/odysseus/provision-service.php setup
php /opt/odysseus/provision-service.php setup-admin-sync
php /opt/odysseus/provision-service.php issue-token <moodle_user_id>
php /opt/odysseus/provision-service.php revoke-user <moodle_user_id>
```

*(Both `local_odysseus_sync_issue_learner_token` and `provision-service.php issue-token` refuse to assign the system-level `odysseusrest` `CAP_PROHIBIT` role to Moodle site admins, managers, course creators, or teachers.)*

## Rotation, Backups, Rollback & Emergency Kill Switch

- **Rotate a learner token**: re-sync the class in Admin portal or re-run `issue-token <moodle_user_id>`.
- **Revoke one learner**: click **Revoke** in Admin portal (`admin-moodle-sync` fails loudly and keeps the learner in retryable `revoking` state if Moodle is unreachable). POPIA erasure invokes `local_odysseus_sync_revoke_learner` with `suspenduser=1` to delete tokens, unenrol manual courses, destroy sessions, and suspend the Moodle account.
- **Emergency kill switch (immediate vs. build-time)**:
  1. **Immediate server-side cutoff**: unset `MOODLE_BASE_URL` in Supabase Edge Function secrets (`moodle-courses` immediately fails closed with `503`; native fallback remains unaffected); and/or
  2. **Immediate Moodle token revocation**: run `php /opt/odysseus/provision-service.php revoke-all` on the Moodle host; and/or
  3. **Frontend feature-flag cutoff**: set `VITE_MOODLE_LIVE_ENABLED: "false"` in **both** top-level `envs` and `static_sites[0].envs` in `.do/app.yaml` and redeploy via the release workflow (this is a build-time flag).
- **Azure App Service image / slot rollback**:
  1. Pause `process-privacy-deletion` worker processing first (per `docs/deployment/PRODUCTION_RELEASE_GUARDRAILS.md`).
  2. If using an App Service deployment slot, swap back to the previous known-good slot; otherwise repoint the Web App container to the previous immutable ACR image tag (`az webapp config container set --container-image-name <acr>.azurecr.io/odysseus-moodle:<previous-tag>`) and run `az webapp restart`.
  3. Verify the rollback image against the installed Moodle database and plugin versions before starting it. The hardened entrypoint rejects an image older than its persisted plugin marker before Apache starts, even with MOODLE_RUN_UPGRADE enabled. The marker is a startup safeguard. Confirm the installed version independently, particularly when rolling back to an older image with an earlier entrypoint. Use a compatible image or a reviewed forward repair when the database has advanced.
- **Fail-closed behavior if Moodle plugin is older than `2026122900`**:
  - `process-privacy-deletion` calls `revokeMoodleLearner(..., mode: 'privacy_erasure')` (`supabase/functions/_shared/moodle-revocation.ts`), which requires `privacyconfirmed === true` from `local_odysseus_sync_revoke_learner`.
  - If the deployed plugin is older than `2026122900` (or rolled back below `2026122900`), Moodle does not return `privacyconfirmed: true`; the worker fails closed with `moodle_remote_revocation_unconfirmed` (HTTP `503`), leaves the learner link in retryable `revoking` state, preserves the local Moodle link and pending privacy queue, and does **not** erase DB records or delete the Auth user until a compatible plugin (`>= 2026122900`) confirms suspension.
