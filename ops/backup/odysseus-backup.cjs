#!/usr/bin/env node
'use strict';

/**
 * Project Odysseus — Encrypted Off-Platform Backup & Verification CLI (Google Drive / Local)
 *
 * Bundles:
 *   1. Supabase Postgres dump (roles, schema, data) via `supabase db dump`
 *   2. All private Supabase Storage buckets + SHA-256 manifest
 *   3. Azure Moodle `/home/odysseus-moodle/` (`moodledata` + `.odysseus_sync_version`) via Kudu ZIP API
 *
 * Encrypts the resulting `.tar.gz` archive locally with scrypt + AES-256-GCM before writing
 * to the destination directory (e.g. `G:\My Drive\Project-Odysseus-Backups`), and always
 * removes the unencrypted temporary staging directory in a `finally` block.
 *
 * Zero secrets or passphrases are ever printed or written to disk.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const MAGIC = Buffer.from('ODYSBK01', 'ascii');
const SALT_LEN = 16;
const IV_LEN = 12;
const TAG_LEN = 16;
const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const DEFAULT_PRIVATE_BUCKETS = [
  'assignment-files',
  'assignment-memos',
  'assignment-submissions',
  'tutor-documents',
  'student-invoice-documents',
  'tutor-payslip-documents',
  'student-progress-reports',
  'academic-question-evidence',
];

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  try {
    const chunk = Buffer.allocUnsafe(64 * 1024);
    let bytesRead = 0;
    while ((bytesRead = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0) {
      hash.update(chunk.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

function encryptBuffer(plaintext, passphrase) {
  if (!passphrase || passphrase.length < 12) {
    throw new Error('BACKUP_PASSPHRASE must be at least 12 characters long.');
  }
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = crypto.scryptSync(passphrase, salt, 32, SCRYPT_PARAMS);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([MAGIC, salt, iv, encrypted, tag]);
}

function decryptBuffer(payload, passphrase) {
  const minLen = MAGIC.length + SALT_LEN + IV_LEN + TAG_LEN;
  if (!Buffer.isBuffer(payload) || payload.length < minLen) {
    throw new Error('Encrypted archive is truncated or malformed.');
  }
  if (!payload.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error('Invalid archive header (expected ODYSBK01).');
  }
  let offset = MAGIC.length;
  const salt = payload.subarray(offset, offset + SALT_LEN);
  offset += SALT_LEN;
  const iv = payload.subarray(offset, offset + IV_LEN);
  offset += IV_LEN;
  const tag = payload.subarray(payload.length - TAG_LEN);
  const ciphertext = payload.subarray(offset, payload.length - TAG_LEN);

  const key = crypto.scryptSync(passphrase, salt, 32, SCRYPT_PARAMS);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error('Decryption failed: wrong passphrase or corrupted archive.');
  }
}

function encryptFile(inputPath, outputPath, passphrase) {
  const data = fs.readFileSync(inputPath);
  const encrypted = encryptBuffer(data, passphrase);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, encrypted);
  return {
    encryptedBytes: encrypted.length,
    encryptedSha256: sha256Buffer(encrypted),
  };
}

function decryptFile(inputPath, outputPath, passphrase) {
  const payload = fs.readFileSync(inputPath);
  const plaintext = decryptBuffer(payload, passphrase);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, plaintext);
  return {
    plaintextBytes: plaintext.length,
    plaintextSha256: sha256Buffer(plaintext),
  };
}

function parseArgs(argv) {
  const command = argv[0];
  const opts = {};
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      opts[key] = true;
    } else {
      opts[key] = next;
      i += 1;
    }
  }
  return { command, opts };
}

function resolveSupabaseInvocation(workdir) {
  const jsCandidates = [
    path.join(__dirname, '..', '..', 'node_modules', 'supabase', 'dist', 'supabase.js'),
    path.join(workdir, 'node_modules', 'supabase', 'dist', 'supabase.js'),
  ];
  for (const candidate of jsCandidates) {
    if (fs.existsSync(candidate)) {
      return { cmd: process.execPath, prefixArgs: [candidate] };
    }
  }
  const ext = process.platform === 'win32' ? '.cmd' : '';
  return { cmd: `supabase${ext}`, prefixArgs: [] };
}

function runCommandChecked(cmd, args, options = {}) {
  let execCmd = cmd;
  let execArgs = args;
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(cmd)) {
    execCmd = process.env.ComSpec || 'cmd.exe';
    execArgs = ['/d', '/c', cmd, ...args];
  }
  const res = spawnSync(execCmd, execArgs, {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    shell: false,
    timeout: 180_000,
    ...options,
  });
  if (res.error) {
    if (res.error.code === 'ETIMEDOUT') {
      throw new Error(`Command timed out (${path.basename(cmd)}). Check Docker Desktop / network and retry.`);
    }
    throw new Error(`Command failed to start (${path.basename(cmd)}): ${res.error.message}`);
  }
  if (res.status !== 0) {
    const stderr = (res.stderr || '').trim().split(/\r?\n/).slice(-6).join(' | ');
    throw new Error(`Command exited ${res.status} (${path.basename(cmd)}): ${stderr || 'no stderr'}`);
  }
  return res.stdout || '';
}

function detectDirectPgDump() {
  const direct = spawnSync('pg_dump', ['--version'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: 5_000,
  });
  if (!direct.error && direct.status === 0) {
    return { mode: 'native', version: (direct.stdout || '').trim() };
  }
  if (process.platform === 'win32') {
    const wsl = spawnSync('wsl', ['-d', 'Ubuntu', '-e', 'pg_dump', '--version'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      timeout: 8_000,
    });
    if (!wsl.error && wsl.status === 0) {
      return { mode: 'wsl', version: (wsl.stdout || '').trim() };
    }
  }
  return null;
}

function parseSupabaseDryRunConn(dryRunScript) {
  const get = (name) => {
    const m = new RegExp(`^export\\s+${name}="([^"]+)"`, 'm').exec(dryRunScript);
    return m ? m[1] : '';
  };
  const host = get('PGHOST');
  const port = get('PGPORT') || '5432';
  const user = get('PGUSER');
  const database = get('PGDATABASE') || 'postgres';
  if (!host || !user) {
    throw new Error('Could not parse PGHOST/PGUSER from `supabase db dump --dry-run`.');
  }
  return { host, port, user, database };
}

function assertDockerResponsive() {
  const res = spawnSync('docker', ['ps', '-q'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: 8_000,
  });
  if (res.error || res.status !== 0) {
    throw new Error(
      'Docker Desktop container engine is unresponsive (`docker ps` failed/timed out). Install `postgresql-client` in WSL Ubuntu (so backups skip Docker completely), restart Docker Desktop, or pass --skip-db.',
    );
  }
}

function dumpViaDirectPgDump(dbDir, { mode, conn, dbPassword }) {
  const schemaFlags = [
    '--no-owner',
    '--no-privileges',
    '--schema=public',
    '--schema=private',
    '--schema=auth',
    '--schema=storage',
    '--schema=supabase_migrations',
  ];
  const jobs = [
    { file: 'schema.sql', extraArgs: ['--schema-only', ...schemaFlags] },
    { file: 'data.sql', extraArgs: ['--data-only', ...schemaFlags] },
  ];
  const baseEnv = {
    ...process.env,
    PGHOST: conn.host,
    PGPORT: conn.port,
    PGUSER: conn.user,
    PGDATABASE: conn.database,
    PGPASSWORD: dbPassword,
    PGSSLMODE: 'require',
  };
  if (mode === 'wsl') {
    const existing = process.env.WSLENV ? `${process.env.WSLENV}:` : '';
    baseEnv.WSLENV = `${existing}PGHOST:PGPORT:PGUSER:PGDATABASE:PGPASSWORD:PGSSLMODE`;
  }

  const manifest = [];
  for (const job of jobs) {
    const outPath = path.join(dbDir, job.file);
    console.log(`   - dumping ${job.file} directly via ${mode} pg_dump (no Docker)...`);
    const cmd = mode === 'wsl' ? 'wsl' : 'pg_dump';
    const args = mode === 'wsl' ? ['-d', 'Ubuntu', '-e', 'pg_dump', ...job.extraArgs] : job.extraArgs;
    const res = spawnSync(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 256 * 1024 * 1024,
      env: baseEnv,
      timeout: 180_000,
    });
    if (res.error) {
      throw new Error(`Direct pg_dump failed (${job.file}): ${res.error.message}`);
    }
    if (res.status !== 0) {
      const stderr = (res.stderr ? res.stderr.toString('utf8') : '').trim().split(/\r?\n/).slice(-6).join(' | ');
      throw new Error(`Direct pg_dump exited ${res.status} (${job.file}): ${stderr || 'no stderr'}`);
    }
    fs.writeFileSync(outPath, res.stdout);
    const stat = fs.statSync(outPath);
    console.log(`   - ${job.file} done (${stat.size} bytes)`);
    manifest.push({
      file: job.file,
      bytes: stat.size,
      sha256: sha256File(outPath),
    });
  }
  return manifest;
}

function dumpSupabaseDatabase(stageDir, { workdir, dbPassword }) {
  if (!dbPassword) {
    throw new Error('Set SUPABASE_DB_PASSWORD in environment (or pass --skip-db).');
  }
  const supa = resolveSupabaseInvocation(workdir);
  const dbDir = path.join(stageDir, 'supabase-db');
  fs.mkdirSync(dbDir, { recursive: true });

  const direct = detectDirectPgDump();
  let manifest;
  if (direct) {
    const dryRunOut = runCommandChecked(
      supa.cmd,
      [...supa.prefixArgs, '--workdir', workdir, 'db', 'dump', '--linked', '--role-only', '--dry-run'],
      { env: { ...process.env, SUPABASE_DB_PASSWORD: crypto.randomBytes(12).toString('hex') }, timeout: 30_000 },
    );
    const conn = parseSupabaseDryRunConn(dryRunOut);
    manifest = dumpViaDirectPgDump(dbDir, { mode: direct.mode, conn, dbPassword });
  } else {
    assertDockerResponsive();
    const env = { ...process.env, SUPABASE_DB_PASSWORD: dbPassword };
    const dumps = [
      { file: 'roles.sql', extraArgs: ['--role-only'] },
      { file: 'schema.sql', extraArgs: [] },
      { file: 'data.sql', extraArgs: ['--data-only', '--use-copy'] },
    ];
    manifest = [];
    for (const dump of dumps) {
      const outPath = path.join(dbDir, dump.file);
      console.log(`   - dumping ${dump.file}...`);
      runCommandChecked(
        supa.cmd,
        [...supa.prefixArgs, '--workdir', workdir, 'db', 'dump', '--linked', ...dump.extraArgs, '-f', outPath],
        { env, timeout: 180_000 },
      );
      const stat = fs.statSync(outPath);
      console.log(`   - ${dump.file} done (${stat.size} bytes)`);
      manifest.push({
        file: dump.file,
        bytes: stat.size,
        sha256: sha256File(outPath),
      });
    }
  }

  fs.writeFileSync(
    path.join(dbDir, 'manifest.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), dumps: manifest }, null, 2),
  );
  return manifest;
}

async function listBucketObjectsRecursive(baseUrl, serviceRoleKey, bucket, prefix = '') {
  const results = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const res = await fetch(`${baseUrl}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        prefix,
        limit,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      }),
    });

    if (res.status === 400 || res.status === 404) {
      const text = await res.text();
      if (/not\s+found|does\s+not\s+exist/i.test(text)) {
        return { missingBucket: true, objects: [] };
      }
      throw new Error(`Storage list failed for bucket ${bucket} (${res.status}): ${text.slice(0, 160)}`);
    }
    if (!res.ok) {
      throw new Error(`Storage list failed for bucket ${bucket} (${res.status})`);
    }

    const entries = await res.json();
    if (!Array.isArray(entries) || entries.length === 0) break;

    for (const entry of entries) {
      if (!entry || !entry.name || entry.name === '.emptyFolderPlaceholder') continue;
      const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) {
        const nested = await listBucketObjectsRecursive(baseUrl, serviceRoleKey, bucket, fullPath);
        results.push(...nested.objects);
      } else {
        results.push({ path: fullPath, updatedAt: entry.updated_at || null });
      }
    }

    if (entries.length < limit) break;
    offset += limit;
  }

  return { missingBucket: false, objects: results };
}

async function backupPrivateStorage(stageDir, { projectRef, serviceRoleKey, buckets }) {
  if (!serviceRoleKey) {
    throw new Error('Set SUPABASE_SERVICE_ROLE_KEY in environment (or pass --skip-storage).');
  }
  const baseUrl = `https://${projectRef}.supabase.co`;
  const storageDir = path.join(stageDir, 'supabase-storage');
  fs.mkdirSync(storageDir, { recursive: true });

  const bucketSummaries = [];
  const entries = [];

  for (const bucket of buckets) {
    const listed = await listBucketObjectsRecursive(baseUrl, serviceRoleKey, bucket);
    if (listed.missingBucket) {
      bucketSummaries.push({ bucket, status: 'not_present_yet', count: 0, bytes: 0 });
      continue;
    }

    let bucketBytes = 0;
    for (const obj of listed.objects) {
      const encodedPath = obj.path.split('/').map(encodeURIComponent).join('/');
      const res = await fetch(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`, {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      });
      if (!res.ok) {
        throw new Error(`Storage download failed for ${bucket}/${obj.path} (${res.status})`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      const destPath = path.join(storageDir, bucket, ...obj.path.split('/'));
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.writeFileSync(destPath, buf);
      bucketBytes += buf.length;
      entries.push({
        bucket,
        objectPath: obj.path,
        relativePath: path.posix.join('supabase-storage', bucket, obj.path),
        bytes: buf.length,
        sha256: sha256Buffer(buf),
        updatedAt: obj.updatedAt,
      });
    }

    bucketSummaries.push({ bucket, status: 'backed_up', count: listed.objects.length, bytes: bucketBytes });
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    projectRef,
    buckets: bucketSummaries,
    totalObjects: entries.length,
    objects: entries,
  };
  fs.writeFileSync(path.join(storageDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

async function backupMoodleData(stageDir, { resourceGroup, webAppName }) {
  const azBin = process.platform === 'win32' ? 'az.cmd' : 'az';
  const accessToken = runCommandChecked(azBin, [
    'account',
    'get-access-token',
    '--resource',
    'https://management.azure.com',
    '--query',
    'accessToken',
    '-o',
    'tsv',
  ]).trim();
  if (!accessToken) {
    throw new Error('Could not obtain Azure Entra access token via `az account get-access-token`.');
  }

  // Kudu VFS/ZIP API is rooted at /home, so /home/odysseus-moodle/ maps to /api/zip/odysseus-moodle/.
  const kuduUrl = `https://${webAppName}.scm.azurewebsites.net/api/zip/odysseus-moodle/`;
  const res = await fetch(kuduUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) {
    throw new Error(`Azure Kudu download failed (${res.status}) for ${webAppName}`);
  }
  const zipBuf = Buffer.from(await res.arrayBuffer());
  const moodleDir = path.join(stageDir, 'azure-moodle');
  fs.mkdirSync(moodleDir, { recursive: true });
  const zipPath = path.join(moodleDir, 'home-odysseus-moodle.zip');
  fs.writeFileSync(zipPath, zipBuf);

  const manifest = {
    generatedAt: new Date().toISOString(),
    resourceGroup,
    webAppName,
    file: 'azure-moodle/home-odysseus-moodle.zip',
    bytes: zipBuf.length,
    sha256: sha256Buffer(zipBuf),
  };
  fs.writeFileSync(path.join(moodleDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

function packTarGz(sourceDir, tarGzPath) {
  runCommandChecked('tar', ['-czf', tarGzPath, '-C', sourceDir, '.']);
}

function unpackTarGz(tarGzPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  runCommandChecked('tar', ['-xzf', tarGzPath, '-C', destDir]);
}

function verifyExtractedDirectory(rootDir) {
  const checked = { dbDumps: 0, storageObjects: 0, moodleArchives: 0 };

  const dbManifestPath = path.join(rootDir, 'supabase-db', 'manifest.json');
  if (fs.existsSync(dbManifestPath)) {
    const dbManifest = JSON.parse(fs.readFileSync(dbManifestPath, 'utf8'));
    for (const item of dbManifest.dumps || []) {
      const fullPath = path.join(rootDir, 'supabase-db', item.file);
      if (!fs.existsSync(fullPath)) throw new Error(`Missing DB dump file: ${item.file}`);
      const actual = sha256File(fullPath);
      if (actual !== item.sha256) throw new Error(`Checksum mismatch for ${item.file}`);
      checked.dbDumps += 1;
    }
  }

  const storageManifestPath = path.join(rootDir, 'supabase-storage', 'manifest.json');
  if (fs.existsSync(storageManifestPath)) {
    const storageManifest = JSON.parse(fs.readFileSync(storageManifestPath, 'utf8'));
    for (const item of storageManifest.objects || []) {
      const fullPath = path.join(rootDir, ...item.relativePath.split('/'));
      if (!fs.existsSync(fullPath)) throw new Error(`Missing Storage object: ${item.relativePath}`);
      const actual = sha256File(fullPath);
      if (actual !== item.sha256) throw new Error(`Checksum mismatch for ${item.relativePath}`);
      checked.storageObjects += 1;
    }
  }

  const moodleManifestPath = path.join(rootDir, 'azure-moodle', 'manifest.json');
  if (fs.existsSync(moodleManifestPath)) {
    const moodleManifest = JSON.parse(fs.readFileSync(moodleManifestPath, 'utf8'));
    const fullPath = path.join(rootDir, ...moodleManifest.file.split('/'));
    if (!fs.existsSync(fullPath)) throw new Error(`Missing Moodle archive: ${moodleManifest.file}`);
    const actual = sha256File(fullPath);
    if (actual !== moodleManifest.sha256) throw new Error(`Checksum mismatch for ${moodleManifest.file}`);
    checked.moodleArchives += 1;
  }

  return checked;
}

async function cmdBackup(opts) {
  const passphrase = process.env.BACKUP_PASSPHRASE || '';
  if (passphrase.length < 12) {
    throw new Error('Set BACKUP_PASSPHRASE (at least 12 characters) before running backup.');
  }

  const outDir = path.resolve(opts.out || path.join(os.homedir(), 'odysseus-backups'));
  try {
    fs.mkdirSync(outDir, { recursive: true });
  } catch (err) {
    throw new Error(
      `Destination folder "${outDir}" is not accessible (${err.message}). Mount Google Drive or use a local folder like --out "${path.join(os.homedir(), 'odysseus-backups')}" and upload the encrypted .tar.gz.enc file to Google Drive.`,
    );
  }
  const workdir = path.resolve(opts.workdir || process.cwd());
  const projectRef = opts['project-ref'] || 'jscrgpwyniphagitliuz';
  const resourceGroup = opts.rg || 'rg-odysseus-moodle';
  const webAppName = opts.webapp || 'odysseus-moodle-050b4c';
  const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-backup-'));
  const stageDir = path.join(tmpRoot, 'stage');
  const tarPath = path.join(tmpRoot, `odysseus-backup-${timestamp}.tar.gz`);
  fs.mkdirSync(stageDir, { recursive: true });

  const summary = {
    startedAt: new Date().toISOString(),
    projectRef,
    webAppName,
    included: { db: false, storage: false, moodle: false },
  };

  try {
    if (!opts['skip-db']) {
      console.log('1/4 Dumping Supabase Postgres (roles, schema, data)...');
      const dumps = dumpSupabaseDatabase(stageDir, {
        workdir,
        dbPassword: process.env.SUPABASE_DB_PASSWORD || '',
      });
      summary.included.db = true;
      summary.dbFiles = dumps.map((d) => ({ file: d.file, bytes: d.bytes }));
    }

    if (!opts['skip-storage']) {
      console.log('2/4 Downloading private Supabase Storage buckets & computing SHA-256 manifest...');
      const storageManifest = await backupPrivateStorage(stageDir, {
        projectRef,
        serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
        buckets: DEFAULT_PRIVATE_BUCKETS,
      });
      summary.included.storage = true;
      summary.storageBuckets = storageManifest.buckets;
      summary.storageObjects = storageManifest.totalObjects;
    }

    if (!opts['skip-moodle']) {
      console.log('3/4 Downloading Azure Moodle persistent files (/home/odysseus-moodle)...');
      const moodleManifest = await backupMoodleData(stageDir, { resourceGroup, webAppName });
      summary.included.moodle = true;
      summary.moodleArchiveBytes = moodleManifest.bytes;
    }

    summary.completedStageAt = new Date().toISOString();
    fs.writeFileSync(path.join(stageDir, 'backup-summary.json'), JSON.stringify(summary, null, 2));

    console.log('4/4 Compressing & encrypting archive (scrypt + AES-256-GCM)...');
    packTarGz(stageDir, tarPath);
    const encFileName = `odysseus-backup-${timestamp}.tar.gz.enc`;
    const encOutPath = path.join(outDir, encFileName);
    const { encryptedBytes, encryptedSha256 } = encryptFile(tarPath, encOutPath, passphrase);
    fs.writeFileSync(`${encOutPath}.sha256`, `${encryptedSha256}  ${encFileName}\n`, 'utf8');

    console.log(`BACKUP_OK path=${encOutPath} bytes=${encryptedBytes} sha256=${encryptedSha256}`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function cmdDecrypt(opts) {
  const passphrase = process.env.BACKUP_PASSPHRASE || '';
  if (!opts.in || !opts.out) {
    throw new Error('Usage: decrypt --in <archive.tar.gz.enc> --out <dest-dir>');
  }
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-decrypt-'));
  try {
    const tarPath = path.join(tmpRoot, 'decrypted.tar.gz');
    decryptFile(path.resolve(opts.in), tarPath, passphrase);
    const outDir = path.resolve(opts.out);
    unpackTarGz(tarPath, outDir);
    const verified = verifyExtractedDirectory(outDir);
    console.log(`DECRYPT_OK out=${outDir} verified=${JSON.stringify(verified)}`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function cmdVerify(opts) {
  const passphrase = process.env.BACKUP_PASSPHRASE || '';
  if (!opts.in) {
    throw new Error('Usage: verify --in <archive.tar.gz.enc>');
  }
  const encPath = path.resolve(opts.in);
  const shaSidecar = `${encPath}.sha256`;
  if (fs.existsSync(shaSidecar)) {
    const expected = fs.readFileSync(shaSidecar, 'utf8').trim().split(/\s+/)[0];
    const actual = sha256File(encPath);
    if (actual !== expected) {
      throw new Error(`Outer archive SHA-256 mismatch (expected ${expected}, got ${actual}).`);
    }
  }
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-verify-'));
  try {
    const tarPath = path.join(tmpRoot, 'decrypted.tar.gz');
    const extractDir = path.join(tmpRoot, 'extracted');
    decryptFile(encPath, tarPath, passphrase);
    unpackTarGz(tarPath, extractDir);
    const verified = verifyExtractedDirectory(extractDir);
    console.log(`VERIFY_OK archive=${encPath} verified=${JSON.stringify(verified)}`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

async function main() {
  const { command, opts } = parseArgs(process.argv.slice(2));
  if (command === 'backup') {
    await cmdBackup(opts);
  } else if (command === 'decrypt') {
    cmdDecrypt(opts);
  } else if (command === 'verify') {
    cmdVerify(opts);
  } else {
    console.error(
      'Usage:\n' +
        '  node ops/backup/odysseus-backup.cjs backup --out "G:\\My Drive\\Project-Odysseus-Backups" [--workdir <dir>] [--skip-db] [--skip-storage] [--skip-moodle]\n' +
        '  node ops/backup/odysseus-backup.cjs verify --in <file.tar.gz.enc>\n' +
        '  node ops/backup/odysseus-backup.cjs decrypt --in <file.tar.gz.enc> --out <dir>',
    );
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  });
}

module.exports = {
  DEFAULT_PRIVATE_BUCKETS,
  encryptBuffer,
  decryptBuffer,
  encryptFile,
  decryptFile,
  packTarGz,
  unpackTarGz,
  parseSupabaseDryRunConn,
  verifyExtractedDirectory,
  sha256Buffer,
  sha256File,
};
