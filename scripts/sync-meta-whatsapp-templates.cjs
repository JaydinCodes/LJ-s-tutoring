#!/usr/bin/env node
/**
 * Project Odysseus — Meta WhatsApp Business template manifest validator & sync tool.
 *
 * Modes:
 *   --check              Offline validation of ops/communications/meta-whatsapp-templates.json
 *                        against committed Supabase migrations (zero network calls).
 *   --verify             Query Meta Graph API for current approval status of all 12 templates.
 *   --submit             Idempotently submit missing templates to Meta Business Manager.
 *   --emit-approval-sql  Print idempotent SQL updating provider_template_status = 'approved'
 *                        for every template confirmed APPROVED in Meta (requires --verify).
 *
 * Live Meta calls require environment variables (never store in git or browser bundles):
 *   WHATSAPP_BUSINESS_ACCOUNT_ID
 *   WHATSAPP_ACCESS_TOKEN
 *   WHATSAPP_GRAPH_VERSION (optional, default v23.0)
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'ops', 'communications', 'meta-whatsapp-templates.json');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');

function loadManifest() {
  const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.templates) || parsed.templates.length === 0) {
    throw new Error('Meta template manifest must contain a non-empty templates array.');
  }
  return parsed;
}

function validateManifestOffline(manifest) {
  const errors = [];
  const migrationsSql = fs.readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'))
    .join('\n');

  const seenKeys = new Set();
  const seenNames = new Set();

  for (const tpl of manifest.templates) {
    if (!tpl.db_key || !tpl.db_key.endsWith('.whatsapp')) {
      errors.push(`Invalid db_key: ${tpl.db_key}`);
    }
    if (seenKeys.has(tpl.db_key)) errors.push(`Duplicate db_key: ${tpl.db_key}`);
    seenKeys.add(tpl.db_key);

    if (!tpl.name || !/^[a-z0-9_]{3,128}$/.test(tpl.name)) {
      errors.push(`Invalid Meta template name for ${tpl.db_key}: ${tpl.name}`);
    }
    if (seenNames.has(tpl.name)) errors.push(`Duplicate Meta template name: ${tpl.name}`);
    seenNames.add(tpl.name);

    if (!Array.isArray(tpl.variable_names) || tpl.variable_names.length === 0) {
      errors.push(`Missing variable_names for ${tpl.db_key}`);
    }
    if (!Array.isArray(tpl.body_examples) || tpl.body_examples.length !== tpl.variable_names.length) {
      errors.push(`body_examples length mismatch for ${tpl.db_key} (expected ${tpl.variable_names.length})`);
    }
    for (let i = 1; i <= tpl.variable_names.length; i += 1) {
      if (!tpl.body_text.includes(`{{${i}}}`)) {
        errors.push(`body_text for ${tpl.db_key} is missing placeholder {{${i}}} (${tpl.variable_names[i - 1]})`);
      }
    }
    if (!migrationsSql.includes(`'${tpl.db_key}'`)) {
      errors.push(`Template key '${tpl.db_key}' not found in supabase/migrations/*.sql`);
    }
    if (!migrationsSql.includes(`'${tpl.name}'`)) {
      errors.push(`Meta template name '${tpl.name}' not found in supabase/migrations/*.sql`);
    }
  }

  return {
    ok: errors.length === 0,
    count: manifest.templates.length,
    errors,
  };
}

function buildMetaSubmissionPayload(tpl) {
  return {
    name: tpl.name,
    language: tpl.language || 'en_ZA',
    category: tpl.category || 'UTILITY',
    components: [
      {
        type: 'BODY',
        text: tpl.body_text,
        example: {
          body_text: [tpl.body_examples],
        },
      },
    ],
  };
}

async function fetchRemoteTemplates(wabaId, accessToken, graphVersion) {
  const results = new Map();
  let nextUrl = `https://graph.facebook.com/${graphVersion}/${wabaId}/message_templates?fields=name,language,status,category,rejected_reason&limit=200`;
  while (nextUrl) {
    const res = await fetch(nextUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`Meta Graph API error (${res.status}): ${body?.error?.message || 'unknown_error'}`);
    }
    for (const item of body.data || []) {
      results.set(`${item.name}:${item.language}`, item);
    }
    nextUrl = body?.paging?.next || null;
  }
  return results;
}

async function submitTemplate(wabaId, accessToken, graphVersion, tpl) {
  const res = await fetch(`https://graph.facebook.com/${graphVersion}/${wabaId}/message_templates`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildMetaSubmissionPayload(tpl)),
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Submit failed for ${tpl.name} (${res.status}): ${body?.error?.message || 'unknown_error'}`);
  }
  return body;
}

function buildApprovalSql(statuses) {
  const lines = [
    '-- Generated by scripts/sync-meta-whatsapp-templates.cjs',
    'begin;',
  ];
  for (const row of statuses) {
    const mapped = row.remoteStatus === 'APPROVED'
      ? 'approved'
      : row.remoteStatus === 'REJECTED'
        ? 'rejected'
        : 'pending_approval';
    lines.push(
      `update public.communication_templates set provider_template_status = '${mapped}', updated_at = now() where key = '${row.db_key}' and channel = 'whatsapp' and provider_template_status <> '${mapped}';`,
    );
  }
  lines.push('commit;');
  return lines.join('\n');
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const manifest = loadManifest();
  const check = validateManifestOffline(manifest);

  if (!check.ok) {
    for (const err of check.errors) process.stderr.write(`ERROR: ${err}\n`);
    process.exit(1);
  }

  if (args.has('--check') || (!args.has('--verify') && !args.has('--submit'))) {
    process.stdout.write(`Validated ${check.count} Meta WhatsApp template definitions against Supabase migrations.\n`);
    if (!args.has('--verify') && !args.has('--submit')) return;
  }

  const wabaId = (process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '').trim();
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const graphVersion = (process.env.WHATSAPP_GRAPH_VERSION || manifest.graph_version_default || 'v23.0').trim();
  if (!wabaId || !accessToken) {
    process.stderr.write('WHATSAPP_BUSINESS_ACCOUNT_ID and WHATSAPP_ACCESS_TOKEN are required for --verify / --submit.\n');
    process.exit(2);
  }

  const remote = await fetchRemoteTemplates(wabaId, accessToken, graphVersion);
  const statuses = [];

  for (const tpl of manifest.templates) {
    const key = `${tpl.name}:${tpl.language || 'en_ZA'}`;
    let hit = remote.get(key);
    if (!hit && args.has('--submit')) {
      const created = await submitTemplate(wabaId, accessToken, graphVersion, tpl);
      hit = { status: created.status || 'PENDING' };
      process.stdout.write(`SUBMITTED ${tpl.name} (${tpl.language}) -> ${hit.status}\n`);
    }
    const remoteStatus = hit ? String(hit.status || 'PENDING').toUpperCase() : 'MISSING';
    statuses.push({ db_key: tpl.db_key, name: tpl.name, language: tpl.language, remoteStatus });
    process.stdout.write(`${remoteStatus.padEnd(10)} ${tpl.name.padEnd(40)} (${tpl.db_key})\n`);
  }

  if (args.has('--emit-approval-sql')) {
    process.stdout.write('\n' + buildApprovalSql(statuses) + '\n');
  }
}

if (require.main === module) {
  main().catch((err) => {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  });
}

module.exports = {
  loadManifest,
  validateManifestOffline,
  buildMetaSubmissionPayload,
  buildApprovalSql,
};
