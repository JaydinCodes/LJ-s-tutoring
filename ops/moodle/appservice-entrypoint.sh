#!/usr/bin/env bash
# Idempotent, hardened runtime entrypoint for Moodle 5.3.2 LTS on Azure App Service for Containers.
#
# Security hardening (Packet 12 / H-04):
# - Sets mode 0750 (never 0777) on local cache and temp directories owned by www-data.
# - Passes install credentials via positional arguments to `su` (zero double-quoted shell interpolation).
# - Removes `--allow-unstable` from `upgrade.php` and runs `upgrade.php --non-interactive` ONLY
#   when explicitly enabled via `MOODLE_RUN_UPGRADE=true` or when `local_odysseus_sync` version advances.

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
MOODLE_RUN_UPGRADE="${MOODLE_RUN_UPGRADE:-false}"

PERSIST_ROOT="/home/odysseus-moodle"
DATAROOT="${PERSIST_ROOT}/moodledata"
CONFIG_FILE="${PERSIST_ROOT}/config.php"
DONE_MARKER="${PERSIST_ROOT}/.install_v532_done"
PLUGIN_VERSION_FILE="/var/www/html/public/local/odysseus_sync/version.php"
UPGRADE_MARKER="${PERSIST_ROOT}/.odysseus_sync_version"

CURRENT_PLUGIN_VER="$(grep -Eo '[0-9]{10}' "${PLUGIN_VERSION_FILE}" | head -n 1 || true)"
if [[ ! "${CURRENT_PLUGIN_VER}" =~ ^[0-9]{10}$ ]]; then
  echo "Cannot determine the local_odysseus_sync plugin version." >&2
  exit 1
fi

APPLIED_PLUGIN_VER=0
if [[ -f "${UPGRADE_MARKER}" ]]; then
  APPLIED_PLUGIN_VER="$(<"${UPGRADE_MARKER}")"
  if [[ ! "${APPLIED_PLUGIN_VER}" =~ ^[0-9]{10}$ ]]; then
    echo "Invalid local_odysseus_sync upgrade marker. Verify the database before starting Moodle." >&2
    exit 1
  fi
fi
if (( 10#${CURRENT_PLUGIN_VER} < 10#${APPLIED_PLUGIN_VER} )); then
  echo "This Moodle image has an older local_odysseus_sync plugin than the applied version. Restore a compatible image." >&2
  exit 1
fi

mkdir -p "${DATAROOT}" /tmp/moodle-localcache /tmp/moodle-temp
rm -rf /tmp/moodle-localcache/* /tmp/moodle-temp/*
chown -R www-data:www-data "${PERSIST_ROOT}" /tmp/moodle-localcache /tmp/moodle-temp 2>/dev/null || true
chmod 770 "${DATAROOT}" 2>/dev/null || true
chmod 750 /tmp/moodle-localcache /tmp/moodle-temp 2>/dev/null || true

# Write config.php reading credentials from environment variables (never hardcoded on disk).
cat > "${CONFIG_FILE}" <<'PHP'
<?php
unset($CFG);
global $CFG;
$CFG = new stdClass();

$CFG->dbtype    = 'pgsql';
$CFG->dblibrary = 'native';
$CFG->dbhost    = getenv('MOODLE_DB_HOST');
$CFG->dbname    = getenv('MOODLE_DB_NAME') ?: 'moodle';
$CFG->dbuser    = getenv('MOODLE_DB_USER');
$CFG->dbpass    = getenv('MOODLE_DB_PASS');
$CFG->prefix    = 'mdl_';
$CFG->dboptions = array(
  'dbpersist' => 0,
  'dbport' => (int)(getenv('MOODLE_DB_PORT') ?: 5432),
  'dbsocket' => '',
);

$CFG->wwwroot   = getenv('MOODLE_WWWROOT');
$CFG->dataroot  = '/home/odysseus-moodle/moodledata';
$CFG->localcachedir = '/tmp/moodle-localcache';
$CFG->tempdir   = '/tmp/moodle-temp';
$CFG->session_handler_class = '\core\session\database';
$CFG->admin     = 'admin';
$CFG->directorypermissions = 0770;
$CFG->sslproxy  = true;
$CFG->reverseproxy = false;

require_once('/var/www/html/lib/setup.php');
PHP

chown www-data:www-data "${CONFIG_FILE}" 2>/dev/null || true
chmod 640 "${CONFIG_FILE}" 2>/dev/null || true
cp -f "${CONFIG_FILE}" /var/www/html/config.php
chown www-data:www-data /var/www/html/config.php 2>/dev/null || true
chmod 640 /var/www/html/config.php 2>/dev/null || true

# Run first-time database installation + restricted REST setup in the background
# so Apache binds port 80 immediately and Azure never aborts startup mid-install.
(
  set -euo pipefail
  if [[ ! -f "${DONE_MARKER}" ]]; then
    echo "==> Background: installing Moodle 5.3.2 database schema against ${MOODLE_DB_HOST}..."
    su -s /bin/bash www-data -c '
      PGSSLMODE=require exec php /var/www/html/admin/cli/install_database.php \
        --agree-license \
        --lang=en \
        --fullname="Project Odysseus Learning Studio" \
        --shortname="Odysseus" \
        --adminuser="$1" \
        --adminpass="$2" \
        --adminemail="$3"
    ' -- _ "${MOODLE_ADMIN_USER}" "${MOODLE_ADMIN_PASS}" "${MOODLE_ADMIN_EMAIL}"
    touch "${DONE_MARKER}"
    echo "==> Background: install_database.php completed."
  fi

  if [[ "${MOODLE_RUN_UPGRADE}" == "true" ]] || (( 10#${CURRENT_PLUGIN_VER} > 10#${APPLIED_PLUGIN_VER} )); then
    echo "==> Background: running gated plugin upgrade (local_odysseus_sync ${CURRENT_PLUGIN_VER:-manual})..."
    su -s /bin/bash www-data -c 'PGSSLMODE=require exec php /var/www/html/admin/cli/upgrade.php --non-interactive'
    printf '%s\n' "${CURRENT_PLUGIN_VER}" > "${UPGRADE_MARKER}"
    chown www-data:www-data "${UPGRADE_MARKER}" 2>/dev/null || true
    chmod 640 "${UPGRADE_MARKER}" 2>/dev/null || true
  else
    echo "==> Background: skipping upgrade.php (plugin version ${CURRENT_PLUGIN_VER:-unknown} already applied; set MOODLE_RUN_UPGRADE=true to force)."
  fi

  echo "==> Background: configuring Odysseus restricted read-only & admin sync services..."
  su -s /bin/bash www-data -c 'PGSSLMODE=require exec php /opt/odysseus/provision-service.php setup'
  su -s /bin/bash www-data -c 'PGSSLMODE=require exec php /opt/odysseus/provision-service.php setup-admin-sync'

  echo "==> Background: starting Moodle cron loop"
  while true; do
    su -s /bin/bash www-data -c 'PGSSLMODE=require exec php /var/www/html/admin/cli/cron.php' >/dev/null 2>&1 || true
    sleep 60
  done
) &

echo "==> Starting Apache immediately on port 80 (DocumentRoot=${APACHE_DOCUMENT_ROOT:-/var/www/html/public})"
exec apache2-foreground
