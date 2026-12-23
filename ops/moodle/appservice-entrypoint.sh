#!/usr/bin/env bash
# Idempotent runtime entrypoint for Moodle 5.3.2 LTS on Azure App Service for Containers.
# Persists moodledata and config.php under /home (WEBSITES_ENABLE_APP_SERVICE_STORAGE=true).

set -euo pipefail

export PGSSLMODE="${PGSSLMODE:-require}"
MOODLE_WWWROOT="${MOODLE_WWWROOT:?Set MOODLE_WWWROOT in Azure App Service settings}"
MOODLE_DB_HOST="${MOODLE_DB_HOST:?Set MOODLE_DB_HOST in Azure App Service settings}"
MOODLE_DB_PORT="${MOODLE_DB_PORT:-5432}"
MOODLE_DB_NAME="${MOODLE_DB_NAME:-moodle}"
MOODLE_DB_USER="${MOODLE_DB_USER:?Set MOODLE_DB_USER in Azure App Service settings}"
MOODLE_DB_PASS="${MOODLE_DB_PASS:?Set MOODLE_DB_PASS in Azure App Service settings}"
MOODLE_ADMIN_USER="${MOODLE_ADMIN_USER:-odysseusadmin}"
MOODLE_ADMIN_PASS="${MOODLE_ADMIN_PASS:?Set MOODLE_ADMIN_PASS in Azure App Service settings}"
MOODLE_ADMIN_EMAIL="${MOODLE_ADMIN_EMAIL:-ops@projectodysseus.live}"

PERSIST_ROOT="/home/odysseus-moodle"
DATAROOT="${PERSIST_ROOT}/moodledata"
CONFIG_FILE="${PERSIST_ROOT}/config.php"

mkdir -p "${DATAROOT}"
chown -R www-data:www-data "${PERSIST_ROOT}" 2>/dev/null || true
chmod 770 "${DATAROOT}" 2>/dev/null || true

if [[ ! -f "${CONFIG_FILE}" ]]; then
  echo "==> First boot: running Moodle 5.3.2 CLI installer against ${MOODLE_DB_HOST}"
  rm -f /var/www/html/config.php
  su -s /bin/bash www-data -c "PGSSLMODE=require php /var/www/html/admin/cli/install.php \
    --non-interactive \
    --agree-license \
    --lang=en \
    --wwwroot=\"${MOODLE_WWWROOT}\" \
    --dataroot=\"${DATAROOT}\" \
    --dbtype=pgsql \
    --dbhost=\"${MOODLE_DB_HOST}\" \
    --dbport=\"${MOODLE_DB_PORT}\" \
    --dbname=\"${MOODLE_DB_NAME}\" \
    --dbuser=\"${MOODLE_DB_USER}\" \
    --dbpass=\"${MOODLE_DB_PASS}\" \
    --fullname=\"Project Odysseus Learning Studio\" \
    --shortname=\"Odysseus\" \
    --adminuser=\"${MOODLE_ADMIN_USER}\" \
    --adminpass=\"${MOODLE_ADMIN_PASS}\" \
    --adminemail=\"${MOODLE_ADMIN_EMAIL}\""

  sed -i "/require_once/i \$CFG->sslproxy = true;\n\$CFG->reverseproxy = false;" /var/www/html/config.php
  mv /var/www/html/config.php "${CONFIG_FILE}"
  chown www-data:www-data "${CONFIG_FILE}" 2>/dev/null || true
  chmod 640 "${CONFIG_FILE}" 2>/dev/null || true
fi

ln -sfn "${CONFIG_FILE}" /var/www/html/config.php

# Keep wwwroot synced when switching from *.azurewebsites.net to https://moodle.projectodysseus.live
sed -i "s|\$CFG->wwwroot[[:space:]]*=.*;|\$CFG->wwwroot   = '${MOODLE_WWWROOT}';|" "${CONFIG_FILE}"

echo "==> Ensuring Odysseus restricted 4-function read-only REST service is configured"
PGSSLMODE=require php /opt/odysseus/provision-service.php setup || true

echo "==> Starting background Moodle cron loop"
(
  while true; do
    su -s /bin/bash www-data -c "PGSSLMODE=require php /var/www/html/admin/cli/cron.php" >/dev/null 2>&1 || true
    sleep 60
  done
) &

echo "==> Starting Apache on port 80"
exec apache2-foreground
