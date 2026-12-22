# Production Moodle 5.3 LTS Hosting & Cutover Runbook

This directory contains the production hosting configuration and hardened REST provisioning CLI for connecting a hosted **Moodle 5.3 LTS** instance to Project Odysseus (`supabase/functions/moodle-courses`).

## Architectural Boundaries

- **Supabase remains authoritative** for learner authentication, active-student status, tenant/class enrolments, assignments, assessments, school records, and skill mastery.
- **Moodle is read-only supplementary delivery** for approved plain-text study notes, CAPS cognitive level guides, and released supplementary gradebook items.
- **Zero Moodle credentials in browser code**: learner tokens live exclusively in `private.moodle_learner_tokens` inside Postgres and are readable only by `service_role` via the `public.get_moodle_learner_context` RPC after the Edge Function verifies the caller's JWT, active student record, organisation, and class enrolments both before and after calling Moodle.
- **Fail-closed default**: until `MOODLE_BASE_URL` is configured in Supabase Edge Function secrets and `VITE_MOODLE_LIVE_ENABLED=true` is enabled in the frontend build, the student portal makes zero Moodle calls and `moodle-courses` returns `503 { "status": "retry_later" }`.

## 1. Provision the Moodle Host (DigitalOcean Droplet + Cloudflare DNS)

1. Create a DigitalOcean Ubuntu 24.04 Droplet (2 vCPU / 4 GB RAM minimum, Cape Town/Frankfurt/London region nearest your Supabase region) with Docker Engine and Compose v2 installed.
2. Open only ports `22` (SSH, key-only), `80` (ACME HTTP-01 redirect), and `443` (HTTPS) in the DigitalOcean Cloud Firewall. Do **not** expose PostgreSQL (`5432`).
3. In Cloudflare DNS, add an `A` record for `moodle.projectodysseus.live` pointing to the Droplet IPv4 address (DNS-only initially while Caddy issues its Let's Encrypt certificate, or Full Strict TLS if proxied).
4. Copy `ops/moodle/` onto the Droplet at `/srv/odysseus-moodle/`, create an untracked `/srv/odysseus-moodle/.env`, and create a mode-`0600` database secret file `/srv/odysseus-moodle/secrets/db_secret.txt`:

```env
MOODLE_DOMAIN=moodle.projectodysseus.live
CADDY_ADMIN_EMAIL=ops@projectodysseus.live
MOODLE_DB_NAME=moodle
MOODLE_DB_USER=moodle
```

```bash
mkdir -p /srv/odysseus-moodle/secrets
openssl rand -base64 32 | tr -d '\n' > /srv/odysseus-moodle/secrets/db_secret.txt
chmod 600 /srv/odysseus-moodle/secrets/db_secret.txt
```

## 2. Install Verified Moodle 5.3.2 LTS

1. Start the database container first and verify `moodledb` is healthy:

```bash
cd /srv/odysseus-moodle
docker compose -f docker-compose.production.yml up -d moodledb
```

2. Download official Moodle 5.3.2 LTS and verify its SHA-256 checksum (`69ba3599264548129277efa3cc1a728c866d05e6ed67d810b4c04f2986b6d9ce`):

```bash
curl -fsSLO https://download.moodle.org/download.php/direct/stable503/moodle-5.3.2.tgz
echo "69ba3599264548129277efa3cc1a728c866d05e6ed67d810b4c04f2986b6d9ce  moodle-5.3.2.tgz" | sha256sum -c -
```

3. Extract Moodle into the `moodle-code` volume, run `admin/cli/install.php` with `--wwwroot="https://moodle.projectodysseus.live"`, `--dbtype=pgsql`, `--dbhost=moodledb`, and set `$CFG->sslproxy = true;` in `/var/www/html/config.php` because Caddy terminates TLS in front of Apache.
4. Start the full stack (`caddy`, `moodle`, `moodle-cron`, `moodledb`):

```bash
docker compose -f docker-compose.production.yml up -d
```

## 3. Configure the Restricted Read-Only REST Service

Run the idempotent provisioning CLI inside the `moodle` container:

```bash
docker compose -f docker-compose.production.yml exec -T moodle \
  php /opt/odysseus/provision-service.php setup
```

This enables REST web services, locks `odysseus_live_readonly` to strictly 4 read-only functions (`core_webservice_get_site_info`, `core_enrol_get_users_courses`, `core_course_get_contents`, `gradereport_user_get_grade_items`), disables file upload/download, and creates the `odysseusrest` role with explicit `CAP_PROHIBIT` on participant lists, hidden courses/activities, and cross-learner gradebook reads.

## 4. Link Classes, Learners, and Tokens

1. Issue a bounded-expiry token (default 30 days) for an enrolled Moodle learner:

```bash
docker compose -f docker-compose.production.yml exec -T moodle \
  php /opt/odysseus/provision-service.php issue-token <moodle_user_id>
```

2. Insert the corresponding server-owned mappings into Supabase (`private.moodle_class_links`, `private.moodle_learner_links`, `private.moodle_learner_tokens`, `private.moodle_resource_mappings`, and `private.moodle_grade_item_mappings`) using a privileged SQL session (never from client code).

## 5. Enable Live Moodle Integration in Production

1. Set the HTTPS Moodle origin in Supabase Edge Function secrets:

```bash
supabase secrets set MOODLE_BASE_URL=https://moodle.projectodysseus.live --project-ref <prod-ref>
```

2. Confirm `moodle-courses` is deployed with `verify_jwt = true` (`npm run verify:edge-function-policy -- --production`).
3. Add `VITE_MOODLE_LIVE_ENABLED: "true"` to `.do/app.yaml` (in both top-level `envs` and the `website` static site `envs`) and deploy `main` through Release Gates + Production Deploy.

## 6. Rotation, Backups & Emergency Kill Switch

- **Rotate a learner token**: re-run `issue-token <moodle_user_id>` and update `private.moodle_learner_tokens` (`ws_token`, `expires_at`, `rotated_at = now()`).
- **Revoke one learner**: run `revoke-user <moodle_user_id>` and set `status = 'revoked', revoked_at = now()` on `private.moodle_learner_links`.
- **Emergency kill switch (immediate)**:
  1. Run `php /opt/odysseus/provision-service.php revoke-all` on the Moodle host; and/or
  2. Unset `MOODLE_BASE_URL` in Supabase Edge Function secrets (`moodle-courses` immediately fails closed with `503`); and/or
  3. Set `VITE_MOODLE_LIVE_ENABLED=false` so the React portal renders cleanly without calling Moodle.
- **Database backups**: schedule nightly `pg_dump` from `moodledb` and encrypted off-host backup of `/var/www/moodledata`.
