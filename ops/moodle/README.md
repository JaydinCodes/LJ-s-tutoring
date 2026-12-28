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

### Existing Azure deployment verification

The public login returned HTTP 200, and the Azure App Service was running with HTTPS-only enabled. Read-only Azure inspection found the registry admin account enabled, managed-identity image pulls disabled, and PostgreSQL using the Azure-wide firewall rule. Schedule an approved cutover that verifies the managed-identity image pull and the scoped database connection before removing the existing access paths.

The candidate erasure worker requires a response with `privacyconfirmed` from the Moodle sync plugin. Before enabling that worker in production, check plugin version `2026122900` or later and verify suspension and repeat requests with an authorised synthetic learner. A successful login-page check only confirms the public HTTPS route.

Use the Admin portal (**Classes & Moodle → Moodle 1-Click Sync**) once `MOODLE_BASE_URL` and `MOODLE_ADMIN_TOKEN` are configured in Supabase Edge Function secrets.

For CLI fallback / token rotation on the Moodle host:

```bash
php /opt/odysseus/provision-service.php setup
php /opt/odysseus/provision-service.php setup-admin-sync
php /opt/odysseus/provision-service.php issue-token <moodle_user_id>
php /opt/odysseus/provision-service.php revoke-user <moodle_user_id>
```

*(Both `local_odysseus_sync_issue_learner_token` and `provision-service.php issue-token` refuse to assign the system-level `odysseusrest` `CAP_PROHIBIT` role to Moodle site admins, managers, course creators, or teachers.)*

## Rotation, Backups & Emergency Kill Switch

- **Rotate a learner token**: re-sync the class in Admin portal or re-run `issue-token <moodle_user_id>`.
- **Revoke one learner**: click **Revoke** in Admin portal (`admin-moodle-sync` fails loudly and keeps the learner in retryable `revoking` state if Moodle is unreachable). POPIA erasure invokes `local_odysseus_sync_revoke_learner` with `suspenduser=1` to delete tokens, unenrol manual courses, destroy sessions, and suspend the Moodle account.
- **Emergency kill switch (immediate)**:
  1. Run `php /opt/odysseus/provision-service.php revoke-all` on the Moodle host; and/or
  2. Unset `MOODLE_BASE_URL` in Supabase Edge Function secrets (`moodle-courses` immediately fails closed with `503`); and/or
  3. Set `VITE_MOODLE_LIVE_ENABLED=false` in `.do/app.yaml`.
