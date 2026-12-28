#!/usr/bin/env bash
# Project Odysseus — Hardened Moodle 5.3.2 LTS deployment on Azure App Service + PostgreSQL Flexible Server.
#
# Security hardening (Packet 12 / H-04):
#   - Never opens PostgreSQL to `0.0.0.0`; defaults to `--public-access None` and either
#     uses private VNet integration (`USE_PRIVATE_VNET=true`) or binds explicit firewall
#     rules strictly to the Web App's outbound IP addresses.
#   - Uses Azure Container Registry with `--admin-enabled false` and Web App System-Assigned
#     Managed Identity (`AcrPull` role + `acrUseManagedIdentityCreds=true`).
#   - Never prints `MOODLE_ADMIN_PASS` or `DB_PASS` to stdout; writes bootstrap credentials
#     to a mode-0600 (`umask 077`) local file and passes App Service settings via a mode-0600
#     temporary JSON file deleted on exit.
#   - Does not silently overwrite an existing PostgreSQL admin password unless
#     `ROTATE_DB_PASS=true` is explicitly set.
#
# Run in Azure Cloud Shell (https://shell.azure.com, Bash):
#   bash ops/moodle/deploy-azure-appservice.sh

set -euo pipefail
umask 077

RG="${RG:-rg-odysseus-moodle}"
LOCATION="${LOCATION:-swedencentral}"
APP_SKU="${APP_SKU:-B2}"
SUFFIX="${SUFFIX:-$(openssl rand -hex 3)}"
ACR_NAME="${ACR_NAME:-odysseusmoodle${SUFFIX}}"
PG_SERVER="${PG_SERVER:-pg-odysseus-moodle-${SUFFIX}}"
APP_PLAN="${APP_PLAN:-asp-odysseus-moodle}"
WEBAPP_NAME="${WEBAPP_NAME:-odysseus-moodle-${SUFFIX}}"
CUSTOM_DOMAIN="${CUSTOM_DOMAIN:-moodle.projectodysseus.live}"
ADMIN_EMAIL="${ADMIN_EMAIL:-ops@projectodysseus.live}"
USE_PRIVATE_VNET="${USE_PRIVATE_VNET:-false}"
ROTATE_DB_PASS="${ROTATE_DB_PASS:-false}"
SECRETS_OUT_DIR="${SECRETS_OUT_DIR:-${HOME}/.odysseus-moodle-secrets}"

DB_USER="moodleadmin"
DB_NAME="moodle"
DB_PASS="${DB_PASS:-Pg!$(openssl rand -hex 14)9a}"
MOODLE_ADMIN_USER="${MOODLE_ADMIN_USER:-odysseusadmin}"
MOODLE_ADMIN_PASS="${MOODLE_ADMIN_PASS:-Odysseus!$(openssl rand -hex 12)9a}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SETTINGS_FILE="$(mktemp)"
cleanup() {
  rm -f "${SETTINGS_FILE}"
}
trap cleanup EXIT

echo "==> 1/7 Registering providers & ensuring resource group ${RG} (${LOCATION})"
az provider register --namespace Microsoft.ContainerRegistry --wait -o none
az provider register --namespace Microsoft.DBforPostgreSQL --wait -o none
az provider register --namespace Microsoft.Web --wait -o none
az group create --name "${RG}" --location "${LOCATION}" -o none

echo "==> 2/7 Ensuring Azure Container Registry (${ACR_NAME}, admin disabled) and Moodle 5.3.2 LTS image"
if ! az acr show --resource-group "${RG}" --name "${ACR_NAME}" >/dev/null 2>&1; then
  az acr create \
    --resource-group "${RG}" \
    --location "${LOCATION}" \
    --name "${ACR_NAME}" \
    --sku Basic \
    --admin-enabled false -o none
else
  az acr update --resource-group "${RG}" --name "${ACR_NAME}" --admin-enabled false -o none
fi

if ! az acr repository show-tags --name "${ACR_NAME}" --repository odysseus-moodle --query "[?@=='5.3.2']" -o tsv 2>/dev/null | grep -q '^5\.3\.2$'; then
  az acr build \
    --registry "${ACR_NAME}" \
    --image odysseus-moodle:5.3.2 \
    --file "${SCRIPT_DIR}/Dockerfile.appservice" \
    "${SCRIPT_DIR}"
else
  echo "Image ${ACR_NAME}.azurecr.io/odysseus-moodle:5.3.2 already built — reusing it."
fi

ACR_ID="$(az acr show --resource-group "${RG}" --name "${ACR_NAME}" --query id -o tsv)"

echo "==> 3/7 Configuring PostgreSQL database (never --public-access 0.0.0.0)"
PG_PORT="${EXTERNAL_DB_PORT:-5432}"
USING_AZURE_PG=0
if [[ -n "${EXTERNAL_DB_HOST:-}" ]]; then
  PG_HOST="${EXTERNAL_DB_HOST}"
  DB_USER="${EXTERNAL_DB_USER:?Set EXTERNAL_DB_USER when using EXTERNAL_DB_HOST}"
  DB_PASS="${EXTERNAL_DB_PASS:?Set EXTERNAL_DB_PASS when using EXTERNAL_DB_HOST}"
  DB_NAME="${EXTERNAL_DB_NAME:-postgres}"
  echo "Using external PostgreSQL host: ${PG_HOST}:${PG_PORT}/${DB_NAME}"
else
  USING_AZURE_PG=1
  PG_CREATED=0
  PG_CANDIDATE_LOCATIONS="${PG_LOCATION:-northeurope westeurope italynorth spaincentral francecentral eastus2 centralus westus2 southafricanorth}"
  for pg_loc in ${PG_CANDIDATE_LOCATIONS}; do
    CANDIDATE_PG="pg-odysseus-${pg_loc:0:6}-${SUFFIX}"
    echo "Checking PostgreSQL Standard_B1ms (${CANDIDATE_PG}) in ${pg_loc}..."
    if az postgres flexible-server show --resource-group "${RG}" --name "${CANDIDATE_PG}" >/dev/null 2>&1; then
      PG_SERVER="${CANDIDATE_PG}"
      PG_CREATED=1
      echo "Reusing existing PostgreSQL Flexible Server ${PG_SERVER} in ${pg_loc}."
      if [[ "${ROTATE_DB_PASS}" == "true" ]]; then
        echo "ROTATE_DB_PASS=true: rotating PostgreSQL admin password."
        az postgres flexible-server update \
          --resource-group "${RG}" \
          --name "${PG_SERVER}" \
          --admin-password "${DB_PASS}" -o none
      else
        echo "Existing PostgreSQL server reused without rotating admin password (set ROTATE_DB_PASS=true to rotate)."
      fi
      break
    fi

    CREATE_ARGS=(
      --resource-group "${RG}"
      --location "${pg_loc}"
      --name "${CANDIDATE_PG}"
      --tier Burstable
      --sku-name Standard_B1ms
      --version 17
      --storage-size 32
      --admin-user "${DB_USER}"
      --admin-password "${DB_PASS}"
      --public-access None
      --yes
      -o none
    )
    if [[ "${USE_PRIVATE_VNET}" == "true" ]]; then
      : "${PG_SUBNET_ID:?Set PG_SUBNET_ID when USE_PRIVATE_VNET=true}"
      : "${PG_PRIVATE_DNS_ZONE_ID:?Set PG_PRIVATE_DNS_ZONE_ID when USE_PRIVATE_VNET=true}"
      CREATE_ARGS+=(--subnet "${PG_SUBNET_ID}" --private-dns-zone "${PG_PRIVATE_DNS_ZONE_ID}")
    fi

    if az postgres flexible-server create "${CREATE_ARGS[@]}"; then
      PG_SERVER="${CANDIDATE_PG}"
      PG_CREATED=1
      echo "Created PostgreSQL Flexible Server ${PG_SERVER} in ${pg_loc} with --public-access None."
      break
    fi
    az postgres flexible-server delete --resource-group "${RG}" --name "${CANDIDATE_PG}" --yes --no-wait >/dev/null 2>&1 || true
    echo "Capacity unavailable in ${pg_loc}, trying next region..."
  done

  if [[ "${PG_CREATED}" -ne 1 ]]; then
    echo "Could not allocate PostgreSQL Standard_B1ms in any candidate region. Set EXTERNAL_DB_HOST/USER/PASS." >&2
    exit 1
  fi

  if ! az postgres flexible-server db show --resource-group "${RG}" --server-name "${PG_SERVER}" --database-name "${DB_NAME}" >/dev/null 2>&1; then
    az postgres flexible-server db create \
      --resource-group "${RG}" \
      --server-name "${PG_SERVER}" \
      --database-name "${DB_NAME}" -o none
  fi
  PG_HOST="${PG_SERVER}.postgres.database.azure.com"
fi

echo "==> 4/7 Creating Azure App Service Plan (${APP_PLAN}, ${APP_SKU}) and Web App (${WEBAPP_NAME})"
if ! az appservice plan show --resource-group "${RG}" --name "${APP_PLAN}" >/dev/null 2>&1; then
  az appservice plan create \
    --resource-group "${RG}" \
    --location "${LOCATION}" \
    --name "${APP_PLAN}" \
    --is-linux \
    --sku "${APP_SKU}" -o none
fi

if ! az webapp show --resource-group "${RG}" --name "${WEBAPP_NAME}" >/dev/null 2>&1; then
  az webapp create \
    --resource-group "${RG}" \
    --plan "${APP_PLAN}" \
    --name "${WEBAPP_NAME}" \
    --container-image-name "${ACR_NAME}.azurecr.io/odysseus-moodle:5.3.2" \
    --container-registry-url "https://${ACR_NAME}.azurecr.io" -o none
fi

echo "==> 5/7 Binding System-Assigned Managed Identity (AcrPull) & scoped Postgres firewall"
PRINCIPAL_ID="$(az webapp identity assign --resource-group "${RG}" --name "${WEBAPP_NAME}" --query principalId -o tsv)"
az role assignment create \
  --assignee-object-id "${PRINCIPAL_ID}" \
  --assignee-principal-type ServicePrincipal \
  --role AcrPull \
  --scope "${ACR_ID}" -o none 2>/dev/null || true

az webapp config set \
  --resource-group "${RG}" \
  --name "${WEBAPP_NAME}" \
  --always-on true \
  --generic-configurations '{"acrUseManagedIdentityCreds": true}' -o none

if [[ "${USING_AZURE_PG}" -eq 1 && "${USE_PRIVATE_VNET}" != "true" ]]; then
  echo "Scoping PostgreSQL firewall rules strictly to Web App outbound IP addresses..."
  OUTBOUND_IPS="$(az webapp show --resource-group "${RG}" --name "${WEBAPP_NAME}" --query possibleOutboundIpAddresses -o tsv)"
  IFS=',' read -ra IP_LIST <<< "${OUTBOUND_IPS}"
  RULE_IDX=0
  for ip in "${IP_LIST[@]}"; do
    trimmed_ip="$(echo "${ip}" | tr -d '[:space:]')"
    [[ -z "${trimmed_ip}" ]] && continue
    RULE_IDX=$((RULE_IDX + 1))
    az postgres flexible-server firewall-rule create \
      --resource-group "${RG}" \
      --name "${PG_SERVER}" \
      --rule-name "odysseus-webapp-ip-${RULE_IDX}" \
      --start-ip-address "${trimmed_ip}" \
      --end-ip-address "${trimmed_ip}" -o none
  done
elif [[ "${USING_AZURE_PG}" -eq 1 && "${USE_PRIVATE_VNET}" == "true" ]]; then
  : "${APP_SUBNET_ID:?Set APP_SUBNET_ID when USE_PRIVATE_VNET=true}"
  az webapp vnet-integration add \
    --resource-group "${RG}" \
    --name "${WEBAPP_NAME}" \
    --subnet "${APP_SUBNET_ID}" -o none
fi

DEFAULT_HOST="$(az webapp show --resource-group "${RG}" --name "${WEBAPP_NAME}" --query defaultHostName -o tsv)"

echo "==> 6/7 Configuring HTTPS-only and Moodle app settings via mode-0600 temp JSON file"
az webapp update --resource-group "${RG}" --name "${WEBAPP_NAME}" --https-only true -o none

python3 - "${SETTINGS_FILE}" \
  "https://${DEFAULT_HOST}" "${PG_HOST}" "${PG_PORT}" "${DB_NAME}" "${DB_USER}" "${DB_PASS}" \
  "${MOODLE_ADMIN_USER}" "${MOODLE_ADMIN_PASS}" "${ADMIN_EMAIL}" <<'PY'
import json, sys
out_path, wwwroot, db_host, db_port, db_name, db_user, db_pass, admin_user, admin_pass, admin_email = sys.argv[1:11]
settings = [
    {"name": "WEBSITES_PORT", "value": "80"},
    {"name": "WEBSITES_ENABLE_APP_SERVICE_STORAGE", "value": "true"},
    {"name": "WEBSITES_CONTAINER_START_TIME_LIMIT", "value": "600"},
    {"name": "PGSSLMODE", "value": "require"},
    {"name": "MOODLE_WWWROOT", "value": wwwroot},
    {"name": "MOODLE_DB_HOST", "value": db_host},
    {"name": "MOODLE_DB_PORT", "value": db_port},
    {"name": "MOODLE_DB_NAME", "value": db_name},
    {"name": "MOODLE_DB_USER", "value": db_user},
    {"name": "MOODLE_DB_PASS", "value": db_pass},
    {"name": "MOODLE_ADMIN_USER", "value": admin_user},
    {"name": "MOODLE_ADMIN_PASS", "value": admin_pass},
    {"name": "MOODLE_ADMIN_EMAIL", "value": admin_email},
]
with open(out_path, "w", encoding="utf-8") as fh:
    json.dump(settings, fh)
PY
chmod 600 "${SETTINGS_FILE}"
az webapp config appsettings set \
  --resource-group "${RG}" \
  --name "${WEBAPP_NAME}" \
  --settings @"${SETTINGS_FILE}" -o none

mkdir -p "${SECRETS_OUT_DIR}"
chmod 700 "${SECRETS_OUT_DIR}"
SECRETS_FILE="${SECRETS_OUT_DIR}/${WEBAPP_NAME}.env"
cat > "${SECRETS_FILE}" <<EOF
MOODLE_WWWROOT=https://${DEFAULT_HOST}
MOODLE_DB_HOST=${PG_HOST}
MOODLE_DB_NAME=${DB_NAME}
MOODLE_DB_USER=${DB_USER}
MOODLE_DB_PASS=${DB_PASS}
MOODLE_ADMIN_USER=${MOODLE_ADMIN_USER}
MOODLE_ADMIN_PASS=${MOODLE_ADMIN_PASS}
EOF
chmod 600 "${SECRETS_FILE}"

echo "==> 7/7 Restarting web app to run first-time Moodle 5.3.2 install (~2-3 min)"
az webapp restart --resource-group "${RG}" --name "${WEBAPP_NAME}"

VERIFY_ID="$(az webapp show --resource-group "${RG}" --name "${WEBAPP_NAME}" --query customDomainVerificationId -o tsv)"

echo ""
echo "======================================================================"
echo "Moodle 5.3.2 LTS is deploying on Azure App Service!"
echo ""
echo "Temporary HTTPS URL : https://${DEFAULT_HOST}"
echo "Moodle Admin User   : ${MOODLE_ADMIN_USER}"
echo "Credentials File    : ${SECRETS_FILE} (mode 0600 — never echoed to stdout)"
echo "Postgres Host       : ${PG_HOST}"
echo "WebApp Name         : ${WEBAPP_NAME}"
echo ""
echo "To bind https://${CUSTOM_DOMAIN} (Azure Managed TLS):"
echo "  1. In Cloudflare DNS for projectodysseus.live, add/update:"
echo "       CNAME  moodle       -> ${DEFAULT_HOST} (DNS only / grey cloud)"
echo "       TXT    asuid.moodle -> ${VERIFY_ID}"
echo "  2. Run:"
echo "       az webapp config hostname add --resource-group ${RG} --webapp-name ${WEBAPP_NAME} --hostname ${CUSTOM_DOMAIN}"
echo "       TP=\$(az webapp config ssl create --resource-group ${RG} --name ${WEBAPP_NAME} --hostname ${CUSTOM_DOMAIN} --query thumbprint -o tsv)"
echo "       az webapp config ssl bind --resource-group ${RG} --name ${WEBAPP_NAME} --certificate-thumbprint \"\$TP\" --ssl-type SNI"
echo "       az webapp config appsettings set --resource-group ${RG} --name ${WEBAPP_NAME} --settings MOODLE_WWWROOT=https://${CUSTOM_DOMAIN}"
echo "       az webapp restart --resource-group ${RG} --name ${WEBAPP_NAME}"
echo "======================================================================"
