#!/usr/bin/env bash
# Project Odysseus — Single-VM Production Moodle 5.3.2 LTS Bootstrap (Ubuntu 24.04)
#
# Secondary / self-hosted Docker Compose option (Azure App Service via
# deploy-azure-appservice.sh is the primary production deployment target).
# Updated for Moodle 5.3.2 `/var/www/html/public` webroot, `local_odysseus_sync`
# plugin provisioning, and positional argument secret passing (no double-quoted su -c).
#
# Usage (on the Ubuntu 24.04 VM after copying ops/moodle/ to /srv/odysseus-moodle):
#   sudo MOODLE_DOMAIN=moodle.projectodysseus.live \
#        CADDY_ADMIN_EMAIL=ops@projectodysseus.live \
#        MOODLE_ADMIN_EMAIL=admin@projectodysseus.live \
#        bash /srv/odysseus-moodle/azure-bootstrap.sh

set -euo pipefail
umask 077

APP_DIR="${APP_DIR:-/srv/odysseus-moodle}"
MOODLE_DOMAIN="${MOODLE_DOMAIN:?Set MOODLE_DOMAIN (e.g. moodle.projectodysseus.live)}"
CADDY_ADMIN_EMAIL="${CADDY_ADMIN_EMAIL:?Set CADDY_ADMIN_EMAIL (e.g. ops@projectodysseus.live)}"
MOODLE_ADMIN_EMAIL="${MOODLE_ADMIN_EMAIL:-$CADDY_ADMIN_EMAIL}"
MOODLE_ADMIN_USER="${MOODLE_ADMIN_USER:-odysseusadmin}"
MOODLE_DB_NAME="${MOODLE_DB_NAME:-moodle}"
MOODLE_DB_USER="${MOODLE_DB_USER:-moodle}"

MOODLE_TGZ_URL="https://download.moodle.org/download.php/direct/stable503/moodle-5.3.2.tgz"
MOODLE_TGZ_SHA256="69ba3599264548129277efa3cc1a728c866d05e6ed67d810b4c04f2986b6d9ce"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run this script with sudo." >&2
  exit 1
fi

echo "==> 1/7 Installing Docker Engine & Compose v2 (if needed)"
if ! command -v docker >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg openssl
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
  systemctl enable --now docker
fi

echo "==> 2/7 Preparing secrets and .env in ${APP_DIR}"
cd "${APP_DIR}"
mkdir -p "${APP_DIR}/secrets" /var/backups/odysseus-moodle
chmod 700 "${APP_DIR}/secrets"

if [[ ! -f "${APP_DIR}/secrets/db_secret.txt" ]]; then
  openssl rand -hex 24 | tr -d '\n' > "${APP_DIR}/secrets/db_secret.txt"
  chmod 600 "${APP_DIR}/secrets/db_secret.txt"
fi
if [[ ! -f "${APP_DIR}/secrets/admin_secret.txt" ]]; then
  printf 'Odysseus!%s9a' "$(openssl rand -hex 12)" > "${APP_DIR}/secrets/admin_secret.txt"
  chmod 600 "${APP_DIR}/secrets/admin_secret.txt"
fi

cat > "${APP_DIR}/.env" <<EOF
MOODLE_DOMAIN=${MOODLE_DOMAIN}
CADDY_ADMIN_EMAIL=${CADDY_ADMIN_EMAIL}
MOODLE_DB_NAME=${MOODLE_DB_NAME}
MOODLE_DB_USER=${MOODLE_DB_USER}
EOF
chmod 600 "${APP_DIR}/.env"

echo "==> 3/7 Downloading and verifying official Moodle 5.3.2 LTS tarball"
TMP_TGZ="/tmp/moodle-5.3.2.tgz"
if [[ ! -f "${TMP_TGZ}" ]] || ! echo "${MOODLE_TGZ_SHA256}  ${TMP_TGZ}" | sha256sum -c - >/dev/null 2>&1; then
  curl -fsSL "${MOODLE_TGZ_URL}" -o "${TMP_TGZ}"
  echo "${MOODLE_TGZ_SHA256}  ${TMP_TGZ}" | sha256sum -c -
fi

echo "==> 4/7 Starting PostgreSQL 17 on internal Docker network"
docker compose -f docker-compose.production.yml up -d moodledb
echo "Waiting for PostgreSQL health..."
for _ in $(seq 1 30); do
  if docker compose -f docker-compose.production.yml exec -T moodledb pg_isready -U "${MOODLE_DB_USER}" -d "${MOODLE_DB_NAME}" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

echo "==> 5/7 Installing Moodle 5.3.2 LTS into Docker volumes (idempotent, /var/www/html/public webroot)"
docker compose -f docker-compose.production.yml run --rm --no-deps \
  -v "${TMP_TGZ}:/tmp/moodle-5.3.2.tgz:ro" \
  -e MOODLE_DOMAIN="${MOODLE_DOMAIN}" \
  -e MOODLE_DB_NAME="${MOODLE_DB_NAME}" \
  -e MOODLE_DB_USER="${MOODLE_DB_USER}" \
  -e MOODLE_ADMIN_USER="${MOODLE_ADMIN_USER}" \
  -e MOODLE_ADMIN_EMAIL="${MOODLE_ADMIN_EMAIL}" \
  -v "${APP_DIR}/secrets/admin_secret.txt:/run/secrets/moodle_admin_secret:ro" \
  moodle bash -euo pipefail -c '
    if [[ ! -f /var/www/html/public/version.php ]]; then
      tar -xzf /tmp/moodle-5.3.2.tgz --strip-components=1 -C /var/www/html
      chown -R www-data:www-data /var/www/html /var/www/moodledata
    fi
    if [[ ! -f /var/www/html/config.php ]]; then
      DB_PASS="$(cat /run/secrets/moodle_db_secret)"
      ADMIN_PASS="$(cat /run/secrets/moodle_admin_secret)"
      su -s /bin/bash www-data -c '\''
        exec php /var/www/html/admin/cli/install.php \
          --non-interactive \
          --agree-license \
          --lang=en \
          --wwwroot="https://$1" \
          --dataroot=/var/www/moodledata \
          --dbtype=pgsql \
          --dbhost=moodledb \
          --dbname="$2" \
          --dbuser="$3" \
          --dbpass="$4" \
          --fullname="Project Odysseus Learning Studio" \
          --shortname="Odysseus" \
          --adminuser="$5" \
          --adminpass="$6" \
          --adminemail="$7"
      '\'' -- _ "${MOODLE_DOMAIN}" "${MOODLE_DB_NAME}" "${MOODLE_DB_USER}" "${DB_PASS}" "${MOODLE_ADMIN_USER}" "${ADMIN_PASS}" "${MOODLE_ADMIN_EMAIL}"
      sed -i "/require_once/i \$CFG->sslproxy = true;\n\$CFG->reverseproxy = false;" /var/www/html/config.php
    fi
  '

echo "==> 6/7 Starting full stack (Caddy HTTPS + Moodle + Cron + Postgres) and provisioning REST services"
docker compose -f docker-compose.production.yml up -d
sleep 5
docker compose -f docker-compose.production.yml exec -T -u www-data moodle \
  php /var/www/html/admin/cli/upgrade.php --non-interactive
docker compose -f docker-compose.production.yml exec -T -u www-data moodle \
  php /opt/odysseus/provision-service.php setup
docker compose -f docker-compose.production.yml exec -T -u www-data moodle \
  php /opt/odysseus/provision-service.php setup-admin-sync

echo "==> 7/7 Installing daily 02:00 UTC encrypted-disk PostgreSQL backup cron"
cat > /etc/cron.d/odysseus-moodle-backup <<EOF
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
0 2 * * * root cd ${APP_DIR} && docker compose -f docker-compose.production.yml exec -T moodledb pg_dump -U ${MOODLE_DB_USER} ${MOODLE_DB_NAME} | gzip > /var/backups/odysseus-moodle/moodle-\$(date +\%Y\%m\%d).sql.gz && find /var/backups/odysseus-moodle -type f -mtime +14 -delete
EOF
chmod 644 /etc/cron.d/odysseus-moodle-backup

echo ""
echo "================================================================="
echo "Moodle 5.3.2 LTS is configured at: https://${MOODLE_DOMAIN}"
echo "Admin username: ${MOODLE_ADMIN_USER}"
echo "Admin secret stored (mode 600): ${APP_DIR}/secrets/admin_secret.txt"
echo "Next: set MOODLE_BASE_URL and MOODLE_ADMIN_TOKEN in Supabase secrets."
echo "================================================================="
