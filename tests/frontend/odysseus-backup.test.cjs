'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const backup = require('../../ops/backup/odysseus-backup.cjs');

test('encryptBuffer and decryptBuffer round-trip cleanly and reject wrong passphrase or tampering', () => {
  const samplePayload = Buffer.from('synthetic-odysseus-archive-payload');
  const passphrase = crypto.randomBytes(16).toString('hex');
  const wrongPassphrase = crypto.randomBytes(16).toString('hex');

  const encrypted = backup.encryptBuffer(samplePayload, passphrase);
  assert.equal(encrypted.subarray(0, 8).toString('ascii'), 'ODYSBK01');
  assert.notEqual(encrypted.toString('utf8'), samplePayload.toString('utf8'));

  const decrypted = backup.decryptBuffer(encrypted, passphrase);
  assert.deepEqual(decrypted, samplePayload);

  assert.throws(
    () => backup.decryptBuffer(encrypted, wrongPassphrase),
    /Decryption failed/,
  );

  const tampered = Buffer.from(encrypted);
  tampered[tampered.length - 1] ^= 0xff;
  assert.throws(
    () => backup.decryptBuffer(tampered, passphrase),
    /Decryption failed/,
  );

  assert.throws(
    () => backup.encryptBuffer(samplePayload, 'short'),
    /at least 12 characters/,
  );
});

test('covers all 7 live private buckets plus pending academic-question-evidence', () => {
  for (const bucket of [
    'assignment-files',
    'assignment-memos',
    'assignment-submissions',
    'tutor-documents',
    'student-invoice-documents',
    'tutor-payslip-documents',
    'student-progress-reports',
    'academic-question-evidence',
  ]) {
    assert.ok(backup.DEFAULT_PRIVATE_BUCKETS.includes(bucket), `missing bucket ${bucket}`);
  }
});

test('parseSupabaseDryRunConn extracts pooler connection info safely', () => {
  const conn = backup.parseSupabaseDryRunConn(
    '#!/usr/bin/env bash\nexport PGHOST="aws-0-eu-west-1.pooler.supabase.com"\nexport PGPORT="5432"\nexport PGUSER="postgres.jscrgpwyniphagitliuz"\nexport PGDATABASE="postgres"\n',
  );
  assert.deepEqual(conn, {
    host: 'aws-0-eu-west-1.pooler.supabase.com',
    port: '5432',
    user: 'postgres.jscrgpwyniphagitliuz',
    database: 'postgres',
  });
});

test('CLI verify and decrypt validate encrypted tar.gz backup with DB, Storage, and Moodle manifests', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-backup-test-'));
  const passphrase = crypto.randomBytes(16).toString('hex');
  try {
    const stageDir = path.join(tmpRoot, 'stage');
    const dbDir = path.join(stageDir, 'supabase-db');
    const storageDir = path.join(stageDir, 'supabase-storage', 'tutor-payslip-documents');
    const moodleDir = path.join(stageDir, 'azure-moodle');
    fs.mkdirSync(dbDir, { recursive: true });
    fs.mkdirSync(storageDir, { recursive: true });
    fs.mkdirSync(moodleDir, { recursive: true });

    const sqlBuf = Buffer.from('-- synthetic schema\nselect 1;\n');
    const pdfBuf = Buffer.from('%PDF-1.4 synthetic payslip\n');
    const zipBuf = Buffer.from('PK\x03\x04synthetic-moodledata');

    fs.writeFileSync(path.join(dbDir, 'schema.sql'), sqlBuf);
    fs.writeFileSync(
      path.join(dbDir, 'manifest.json'),
      JSON.stringify({
        dumps: [{ file: 'schema.sql', bytes: sqlBuf.length, sha256: backup.sha256Buffer(sqlBuf) }],
      }),
    );

    fs.writeFileSync(path.join(storageDir, 'payslip-001.pdf'), pdfBuf);
    fs.writeFileSync(
      path.join(stageDir, 'supabase-storage', 'manifest.json'),
      JSON.stringify({
        objects: [
          {
            bucket: 'tutor-payslip-documents',
            objectPath: 'payslip-001.pdf',
            relativePath: 'supabase-storage/tutor-payslip-documents/payslip-001.pdf',
            bytes: pdfBuf.length,
            sha256: backup.sha256Buffer(pdfBuf),
          },
        ],
      }),
    );

    fs.writeFileSync(path.join(moodleDir, 'home-odysseus-moodle.zip'), zipBuf);
    fs.writeFileSync(
      path.join(moodleDir, 'manifest.json'),
      JSON.stringify({
        file: 'azure-moodle/home-odysseus-moodle.zip',
        bytes: zipBuf.length,
        sha256: backup.sha256Buffer(zipBuf),
      }),
    );

    const tarPath = path.join(tmpRoot, 'bundle.tar.gz');
    const encPath = path.join(tmpRoot, 'bundle.tar.gz.enc');
    backup.packTarGz(stageDir, tarPath);
    const { encryptedSha256 } = backup.encryptFile(tarPath, encPath, passphrase);
    fs.writeFileSync(`${encPath}.sha256`, `${encryptedSha256}  bundle.tar.gz.enc\n`);

    const scriptPath = path.resolve(__dirname, '../../ops/backup/odysseus-backup.cjs');
    const verifyRes = spawnSync(process.execPath, [scriptPath, 'verify', '--in', encPath], {
      env: { ...process.env, BACKUP_PASSPHRASE: passphrase },
      encoding: 'utf8',
    });
    assert.equal(verifyRes.status, 0, verifyRes.stderr);
    assert.match(verifyRes.stdout, /VERIFY_OK/);
    assert.match(verifyRes.stdout, /"dbDumps":1,"storageObjects":1,"moodleArchives":1/);

    const restoreDir = path.join(tmpRoot, 'restored');
    const decryptRes = spawnSync(
      process.execPath,
      [scriptPath, 'decrypt', '--in', encPath, '--out', restoreDir],
      {
        env: { ...process.env, BACKUP_PASSPHRASE: passphrase },
        encoding: 'utf8',
      },
    );
    assert.equal(decryptRes.status, 0, decryptRes.stderr);
    assert.match(decryptRes.stdout, /DECRYPT_OK/);
    assert.deepEqual(
      fs.readFileSync(path.join(restoreDir, 'supabase-storage', 'tutor-payslip-documents', 'payslip-001.pdf')),
      pdfBuf,
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
