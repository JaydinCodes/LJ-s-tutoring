#!/usr/bin/env bash
# Project Odysseus — Deploy Moodle 5.3.2 LTS on Azure App Service + PostgreSQL Flexible Server.
#
# Uses ZERO Azure VM core quotas (never hits QuotaExceeded or ZonalAllocationFailed) and
# fits comfortably inside a $50/month (~R900) Azure subscription credit:
#   - Azure App Service Linux (B1 ~$13/mo or B2 ~$26/mo)
#   - Azure Database for PostgreSQL Flexible Server (Standard_B1ms ~$13/mo)
#   - Azure Container Registry (Basic ~$5/mo)
#
# Run in Azure Cloud Shell (https://shell.azure.com, Bash):
#   bash ops/moodle/deploy-azure-appservice.sh

set -euo pipefail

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

DB_USER="moodleadmin"
DB_NAME="moodle"
DB_PASS="Pg!$(openssl rand -hex 14)9a"
MOODLE_ADMIN_USER="odysseusadmin"
MOODLE_ADMIN_PASS="Odysseus!$(openssl rand -hex 12)9a"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> 1/6 Registering providers & ensuring resource group ${RG} (${LOCATION})"
az provider register --namespace Microsoft.ContainerRegistry --wait -o none
az provider register --namespace Microsoft.DBforPostgreSQL --wait -o none
az provider register --namespace Microsoft.Web --wait -o none
az group create --name "${RG}" --location "${LOCATION}" -o none

echo "==> 2/6 Ensuring Azure Container Registry (${ACR_NAME}) and Moodle 5.3.2 LTS image"
if ! az acr show --resource-group "${RG}" --name "${ACR_NAME}" >/dev/null 2>&1; then
  az acr create --resource-group "${RG}" --location "${LOCATION}" --name "${ACR_NAME}" --sku Basic --admin-enabled true -o none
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

ACR_USER="$(az acr credential show --name "${ACR_NAME}" --query username -o tsv)"
ACR_PASS="$(az acr credential show --name "${ACR_NAME}" --query 'passwords[0].value' -o tsv)"

echo "==> 3/6 Configuring PostgreSQL database"
PG_PORT="${EXTERNAL_DB_PORT:-5432}"
if [[ -n "${EXTERNAL_DB_HOST:-}" ]]; then
  PG_HOST="${EXTERNAL_DB_HOST}"
  DB_USER="${EXTERNAL_DB_USER:?Set EXTERNAL_DB_USER when using EXTERNAL_DB_HOST}"
  DB_PASS="${EXTERNAL_DB_PASS:?Set EXTERNAL_DB_PASS when using EXTERNAL_DB_HOST}"
  DB_NAME="${EXTERNAL_DB_NAME:-postgres}"
  echo "Using external PostgreSQL host: ${PG_HOST}:${PG_PORT}/${DB_NAME}"
else
  PG_CREATED=0
  PG_CANDIDATE_LOCATIONS="${PG_LOCATION:-northeurope westeurope italynorth spaincentral francecentral eastus2 centralus westus2 southafricanorth}"
  for pg_loc in ${PG_CANDIDATE_LOCATIONS}; do
    CANDIDATE_PG="pg-odysseus-${pg_loc:0:6}-${SUFFIX}"
    echo "Trying PostgreSQL Standard_B1ms (${CANDIDATE_PG}) in ${pg_loc}..."
    if az postgres flexible-server show --resource-group "${RG}" --name "${CANDIDATE_PG}" >/dev/null 2>&1; then
      PG_SERVER="${CANDIDATE_PG}"
      PG_CREATED=1
      echo "Reusing existing PostgreSQL Flexible Server ${PG_SERVER} in ${pg_loc} and syncing admin password."
      az postgres flexible-server update \
        --resource-group "${RG}" \
        --name "${PG_SERVER}" \
        --admin-password "${DB_PASS}" -o none
      break
    fi
    if az postgres flexible-server create \
      --resource-group "${RG}" \
      --location "${pg_loc}" \
      --name "${CANDIDATE_PG}" \
      --tier Burstable \
      --sku-name Standard_B1ms \
      --version 17 \
      --storage-size 32 \
      --admin-user "${DB_USER}" \
      --admin-password "${DB_PASS}" \
      --public-access 0.0.0.0 \
      --yes -o none; then
      PG_SERVER="${CANDIDATE_PG}"
      PG_CREATED=1
      echo "Created PostgreSQL Flexible Server ${PG_SERVER} in ${pg_loc}."
      break
    fi
    az postgres flexible-server delete --resource-group "${RG}" --name "${CANDIDATE_PG}" --yes --no-wait >/dev/null 2>&1 || true
    echo "Capacity unavailable in ${pg_loc}, trying next region..."
  done

  if [[ "${PG_CREATED}" -ne 1 ]]; then
    echo "Could not allocate PostgreSQL Standard_B1ms in any candidate region. Set EXTERNAL_DB_HOST/USER/PASS to use a free Neon or dedicated Supabase Postgres database." >&2
    exit 1
  fi

  if ! az postgres flexible-server db show --resource-group "${RG}" --server-name "${PG_SERVER}" --database-name "${DB_NAME}" >/dev/null 2>&1; then
    az postgres flexible-server db create \
      --resource-group "${RG}" \
      --server-name "${PG_SERVER}" \
      --database-name "${DB_NAME}" -o none 2>/dev/null || \
    az postgres flexible-server db create \
      --resource-group "${RG}" \
      --server-name "${PG_SERVER}" \
      --name "${DB_NAME}" -o none
  fi
  PG_HOST="${PG_SERVER}.postgres.database.azure.com"
fi

echo "==> 4/6 Creating Azure App Service Plan (${APP_PLAN}, ${APP_SKU}) and Web App (${WEBAPP_NAME})"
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
    --container-registry-url "https://${ACR_NAME}.azurecr.io" \
    --container-registry-user "${ACR_USER}" \
    --container-registry-password "${ACR_PASS}" -o none
fi

DEFAULT_HOST="$(az webapp show --resource-group "${RG}" --name "${WEBAPP_NAME}" --query defaultHostName -o tsv)"

echo "==> 5/6 Configuring persistent storage, HTTPS-only, and Moodle app settings"
az webapp update --resource-group "${RG}" --name "${WEBAPP_NAME}" --https-only true -o none
az webapp config set --resource-group "${RG}" --name "${WEBAPP_NAME}" --always-on true -o none
az webapp config appsettings set --resource-group "${RG}" --name "${WEBAPP_NAME}" --settings \
  WEBSITES_PORT=80 \
  WEBSITES_ENABLE_APP_SERVICE_STORAGE=true \
  WEBSITES_CONTAINER_START_TIME_LIMIT=600 \
  PGSSLMODE=require \
  MOODLE_WWWROOT="https://${DEFAULT_HOST}" \
  MOODLE_DB_HOST="${PG_HOST}" \
  MOODLE_DB_PORT="${PG_PORT}" \
  MOODLE_DB_NAME="${DB_NAME}" \
  MOODLE_DB_USER="${DB_USER}" \
  MOODLE_DB_PASS="${DB_PASS}" \
  MOODLE_ADMIN_USER="${MOODLE_ADMIN_USER}" \
  MOODLE_ADMIN_PASS="${MOODLE_ADMIN_PASS}" \
  MOODLE_ADMIN_EMAIL="${ADMIN_EMAIL}" -o none

echo "==> 6/6 Restarting web app to run first-time Moodle 5.3.2 install (~2-3 min)"
az webapp restart --resource-group "${RG}" --name "${WEBAPP_NAME}"

VERIFY_ID="$(az webapp show --resource-group "${RG}" --name "${WEBAPP_NAME}" --query customDomainVerificationId -o tsv)"

echo ""
echo "======================================================================"
echo "Moodle 5.3.2 LTS is deploying on Azure App Service!"
echo ""
echo "Temporary HTTPS URL : https://${DEFAULT_HOST}"
echo "Moodle Admin User   : ${MOODLE_ADMIN_USER}"
echo "Moodle Admin Pass   : ${MOODLE_ADMIN_PASS}"
echo "Postgres Host       : ${PG_HOST}"
echo "WebApp Name         : ${WEBAPP_NAME}"
echo ""
echo "To bind https://${CUSTOM_DOMAIN} (free Azure Managed TLS):"
echo "  1. In Cloudflare DNS for projectodysseus.live, REPLACE the 'moodle' A record with:"
echo "       CNAME  moodle       -> ${DEFAULT_HOST} (DNS only / grey cloud)"
echo "       TXT    asuid.moodle -> ${VERIFY_ID}"
echo "  2. Run:"
echo "       az webapp config hostname add --resource-group ${RG} --webapp-name ${WEBAPP_NAME} --hostname ${CUSTOM_DOMAIN}"
echo "       TP=\$(az webapp config ssl create --resource-group ${RG} --name ${WEBAPP_NAME} --hostname ${CUSTOM_DOMAIN} --query thumbprint -o tsv)"
echo "       az webapp config ssl bind --resource-group ${RG} --name ${WEBAPP_NAME} --certificate-thumbprint \"\$TP\" --ssl-type SNI"
echo "       az webapp config appsettings set --resource-group ${RG} --name ${WEBAPP_NAME} --settings MOODLE_WWWROOT=https://${CUSTOM_DOMAIN}"
echo "       az webapp restart --resource-group ${RG} --name ${WEBAPP_NAME}"
echo "======================================================================"
