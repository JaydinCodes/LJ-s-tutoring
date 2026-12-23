# Production Moodle 5.3 LTS Hosting & Cutover Runbook

This directory contains the production hosting configuration, one-command Ubuntu 24.04 Azure VM bootstrap script, and hardened REST provisioning CLI for connecting a hosted **Moodle 5.3 LTS** instance to Project Odysseus (`supabase/functions/moodle-courses`).

## Architectural Boundaries

- **Supabase remains authoritative** for learner authentication, active-student status, tenant/class enrolments, assignments, assessments, school records, and skill mastery.
- **Moodle is read-only supplementary delivery** for approved plain-text study notes, CAPS cognitive level guides, and released supplementary gradebook items — plus full tutor/admin authoring at `https://moodle.projectodysseus.live`.
- **Zero Moodle credentials in browser code**: learner tokens live exclusively in `private.moodle_learner_tokens` inside Postgres and are readable only by `service_role` via the `public.get_moodle_learner_context` RPC after the Edge Function verifies the caller's JWT, active student record, organisation, and class enrolments both before and after calling Moodle.
- **Fail-closed default**: until `MOODLE_BASE_URL` is configured in Supabase Edge Function secrets and `VITE_MOODLE_LIVE_ENABLED=true` is enabled in `.do/app.yaml`, the student portal makes zero Moodle calls and `moodle-courses` returns `503 { "status": "retry_later" }`.

---

## Option A (Recommended for $50/mo Azure Budget): Single Azure VM in South Africa North

Running Caddy + Moodle 5.3 LTS + PostgreSQL 17 + cron in Docker on **one** Azure burstable VM avoids paying for a separate managed PostgreSQL instance and fits comfortably inside a **$50/month (~R900/month)** Azure credit allocation while giving South African learners low latency from Johannesburg (`southafricanorth`).

### 1. Create the Azure VM (Azure Cloud Shell or Azure Portal)

Open **https://shell.azure.com** (Bash) and run:

```bash
az group create --name rg-odysseus-moodle --location southafricanorth

az vm create \
  --resource-group rg-odysseus-moodle \
  --name vm-odysseus-moodle \
  --image Ubuntu2404 \
  --size Standard_B2ls_v2 \
  --admin-username azureuser \
  --generate-ssh-keys \
  --public-ip-sku Standard \
  --os-disk-size-gb 64 \
  --storage-sku StandardSSD_LRS

# Open only HTTP (80 for ACME/redirect) and HTTPS (443). Never open 5432.
az vm open-port --resource-group rg-odysseus-moodle --name vm-odysseus-moodle --port 80 --priority 1010
az vm open-port --resource-group rg-odysseus-moodle --name vm-odysseus-moodle --port 443 --priority 1020
```

*(If `Standard_B2ls_v2` is unavailable in your subscription quota, use `--size Standard_B2s`.)*

Note the `publicIpAddress` printed by `az vm create`.

### 2. Add Cloudflare DNS Record

In Cloudflare DNS for `projectodysseus.live`:
- Add an **`A`** record: `moodle` → `<AZURE_VM_PUBLIC_IP>`
- Set **Proxy status = DNS only (grey cloud)** while Caddy issues its automatic Let's Encrypt TLS certificate (or switch to Proxied + **Full (strict)** SSL mode afterwards).

### 3. Upload `ops/moodle/` and Run the Bootstrap Script

From your machine (or Azure Cloud Shell after cloning the repo):

```bash
scp -r ops/moodle azureuser@<AZURE_VM_PUBLIC_IP>:/tmp/odysseus-moodle
ssh azureuser@<AZURE_VM_PUBLIC_IP>
sudo mkdir -p /srv && sudo mv /tmp/odysseus-moodle /srv/odysseus-moodle
sudo MOODLE_DOMAIN=moodle.projectodysseus.live \
     CADDY_ADMIN_EMAIL=ops@projectodysseus.live \
     MOODLE_ADMIN_EMAIL=admin@projectodysseus.live \
     bash /srv/odysseus-moodle/azure-bootstrap.sh
```

`azure-bootstrap.sh` automatically:
1. Installs Docker Engine + Compose v2.
2. Generates mode-`0600` database & admin secrets under `/srv/odysseus-moodle/secrets/`.
3. Downloads official Moodle 5.3.2 LTS and verifies its SHA-256 checksum (`69ba3599264548129277efa3cc1a728c866d05e6ed67d810b4c04f2986b6d9ce`).
4. Initializes PostgreSQL 17 (internal Docker network only) + Moodle 5.3.2 (`$CFG->sslproxy = true`).
5. Starts Caddy automatic HTTPS + Moodle + cron.
6. Runs `provision-service.php setup` (locking REST to the 4 read-only functions and prohibited capabilities).
7. Installs a nightly 02:00 UTC `pg_dump` backup cron retaining 14 days in `/var/backups/odysseus-moodle/`.

---

## Option B: DigitalOcean Droplet (or Any Ubuntu 24.04 VPS)

Use any 2 vCPU / 4 GB RAM Ubuntu 24.04 VM with ports `22`, `80`, and `443` open, point `moodle.projectodysseus.live` to its IPv4 address, copy `ops/moodle/` to `/srv/odysseus-moodle/`, and run the exact same `azure-bootstrap.sh` script above.

---

## Link Classes, Learners, and Tokens

1. Sign in at `https://moodle.projectodysseus.live` using the admin username (`odysseusadmin`) and secret in `/srv/odysseus-moodle/secrets/admin_secret.txt`, create your Grade 9 Mathematics course and learner accounts, and note their Moodle `course.id` and `user.id`.
2. Issue a bounded-expiry token (default 30 days) for each linked learner:

```bash
cd /srv/odysseus-moodle
sudo docker compose -f docker-compose.production.yml exec -T moodle \
  php /opt/odysseus/provision-service.php issue-token <moodle_user_id>
```

3. Insert the server-owned links in the production Supabase SQL Editor (never from client code):

```sql
-- Link a Supabase class to a Moodle course
insert into private.moodle_class_links (organization_id, class_id, moodle_course_id)
values ('<org_uuid>', '<class_uuid>', <moodle_course_id>);

-- Link a Supabase student to a Moodle user + store their bounded-expiry REST token
with link as (
  insert into private.moodle_learner_links (organization_id, student_id, moodle_user_id)
  values ('<org_uuid>', '<student_uuid>', <moodle_user_id>)
  returning id
)
insert into private.moodle_learner_tokens (learner_link_id, ws_token, expires_at)
select id, '<token_from_issue_token>', '<expiresAt_from_issue_token>'::timestamptz
from link;
```

*(Add approved plain-text rows to `private.moodle_resource_mappings` for study notes / CAPS level guides and `private.moodle_grade_item_mappings` for released supplementary gradebook items.)*

## Enable Live Moodle Integration in Production

1. Set the HTTPS Moodle origin in Supabase Edge Function secrets:

```bash
supabase secrets set MOODLE_BASE_URL=https://moodle.projectodysseus.live --project-ref jscrgpwyniphagitliuz
```

2. Confirm `moodle-courses` is deployed with `verify_jwt = true` (`npm run verify:edge-function-policy -- --production`).
3. Add `VITE_MOODLE_LIVE_ENABLED: "true"` to `.do/app.yaml` (both top-level `envs` and `static_sites[0].envs`) and deploy `main`.

## Rotation, Backups & Emergency Kill Switch

- **Rotate a learner token**: re-run `issue-token <moodle_user_id>` and update `private.moodle_learner_tokens` (`ws_token`, `expires_at`, `rotated_at = now()`).
- **Revoke one learner**: run `revoke-user <moodle_user_id>` and set `status = 'revoked', revoked_at = now()` on `private.moodle_learner_links`.
- **Emergency kill switch (immediate)**:
  1. Run `php /opt/odysseus/provision-service.php revoke-all` on the Moodle VM; and/or
  2. Unset `MOODLE_BASE_URL` in Supabase Edge Function secrets (`moodle-courses` immediately fails closed with `503`); and/or
  3. Set `VITE_MOODLE_LIVE_ENABLED=false` in `.do/app.yaml`.
