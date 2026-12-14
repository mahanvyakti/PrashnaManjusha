import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import JSZip from 'jszip';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

export const SQLITE_MAGIC_HEADER = 'SQLite format 3\0';
export const MAX_AUTO_BACKUPS = 15;

/**
 * Strictly append-only, idempotent forward SQLite migrations.
 * NEVER modify or delete an already-shipped migration!
 */
export const MIGRATIONS = [
  {
    version: 1,
    name: 'baseline_schema_v1',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS live_session_state (
          session_id TEXT PRIMARY KEY,
          state_json TEXT NOT NULL,
          updated_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS live_audit_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id TEXT NOT NULL,
          action_type TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          created_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS authoring_catalog (
          catalog_id TEXT PRIMARY KEY,
          catalog_json TEXT NOT NULL,
          updated_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS print_templates (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          doc_type TEXT NOT NULL,
          config_json TEXT NOT NULL,
          updated_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS print_artifacts (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          event_title TEXT NOT NULL,
          template_name TEXT NOT NULL,
          doc_type TEXT NOT NULL,
          page_count INTEGER NOT NULL,
          html_markup TEXT NOT NULL,
          created_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS quizzes (
          id TEXT PRIMARY KEY,
          quiz_json TEXT NOT NULL,
          updated_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS team_registry (
          id TEXT PRIMARY KEY,
          team_json TEXT NOT NULL,
          updated_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS stage_templates (
          id TEXT PRIMARY KEY,
          template_json TEXT NOT NULL,
          updated_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS question_library (
          id TEXT PRIMARY KEY,
          current_version INTEGER NOT NULL DEFAULT 1,
          source_origin TEXT NOT NULL DEFAULT 'MANUAL',
          payload_json TEXT NOT NULL,
          updated_at_iso TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS question_versions (
          id TEXT PRIMARY KEY,
          question_id TEXT NOT NULL,
          version INTEGER NOT NULL,
          change_summary TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          created_at_iso TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_qver_qid ON question_versions(question_id, version);
        CREATE TABLE IF NOT EXISTS quiz_audit_events (
          event_id TEXT PRIMARY KEY,
          quiz_id TEXT NOT NULL,
          seq INTEGER NOT NULL,
          event_json TEXT NOT NULL,
          created_at_iso TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_qaudit_quiz ON quiz_audit_events(quiz_id, seq);
      `);
    },
  },
];

export function getMeta(db, key, fallback = null) {
  try {
    const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get(String(key));
    return row ? String(row.value) : fallback;
  } catch {
    return fallback;
  }
}

export function setMeta(db, key, value) {
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO app_meta (key, value, updated_at_iso)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at_iso = excluded.updated_at_iso`
  ).run(String(key), String(value), nowIso);
}

/**
 * Creates a guaranteed-consistent, WAL-safe standalone SQLite snapshot using VACUUM INTO.
 */
export function createAtomicSqliteBackup(db, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  if (fs.existsSync(destPath)) {
    fs.rmSync(destPath, { force: true });
  }
  const escaped = destPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}';`);
  return destPath;
}

export function pruneAutoBackups(backupsDir, maxKeep = MAX_AUTO_BACKUPS) {
  if (!backupsDir || !fs.existsSync(backupsDir)) return;
  const entries = fs
    .readdirSync(backupsDir)
    .filter((name) => name.startsWith('auto-') && name.endsWith('.sqlite'))
    .map((name) => {
      const full = path.join(backupsDir, name);
      const stat = fs.statSync(full);
      return { name, full, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const stale of entries.slice(maxKeep)) {
    try {
      fs.rmSync(stale.full, { force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}

export function listAutoBackups(backupsDir) {
  if (!backupsDir || !fs.existsSync(backupsDir)) return [];
  return fs
    .readdirSync(backupsDir)
    .filter((name) => name.endsWith('.sqlite'))
    .map((name) => {
      const full = path.join(backupsDir, name);
      const stat = fs.statSync(full);
      return {
        filename: name,
        sizeBytes: stat.size,
        createdAtIso: new Date(stat.mtimeMs).toISOString(),
      };
    })
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
}

function dbHasAnyUserTables(db) {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM sqlite_master WHERE type = 'table' AND name IN ('quizzes', 'question_library', 'team_registry')`
    )
    .get();
  return Number(row?.cnt || 0) > 0;
}

/**
 * Runs transactional forward schema migrations with automatic pre-upgrade VACUUM INTO snapshot
 * and strict downgrade protection.
 */
export function runDatabaseMigrations(db, options = {}) {
  const {
    backupsDir,
    appVersion = '1.0.0',
    targetSchemaVersion = MIGRATIONS[MIGRATIONS.length - 1].version,
  } = options;

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at_iso TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      app_version TEXT NOT NULL,
      applied_at_iso TEXT NOT NULL
    );
  `);

  const hadExistingData = dbHasAnyUserTables(db);
  const rawSchemaStr = getMeta(db, 'schema_version', '0');
  const currentSchemaVersion = Number.parseInt(rawSchemaStr || '0', 10) || 0;
  const lastAppVersion = getMeta(db, 'last_app_version', null);

  // Downgrade Guard: NEVER silently mutate a DB created by a newer schema version!
  if (currentSchemaVersion > targetSchemaVersion) {
    return {
      ok: false,
      downgradeBlocked: true,
      fromSchemaVersion: currentSchemaVersion,
      toSchemaVersion: targetSchemaVersion,
      lastAppVersion,
      backupCreated: null,
      appliedMigrations: [],
      warning: `This database uses Schema v${currentSchemaVersion} (created by PrashnaManjusha v${lastAppVersion || 'newer'}), which is newer than this app (v${appVersion}, Schema v${targetSchemaVersion}). Please install the newer build to avoid data loss.`,
    };
  }

  let backupCreated = null;
  const needsMigration = currentSchemaVersion < targetSchemaVersion;
  const appVersionChanged = Boolean(lastAppVersion && lastAppVersion !== appVersion);

  if (hadExistingData && backupsDir && (needsMigration || appVersionChanged)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fromTag = lastAppVersion ? `v${lastAppVersion}` : `schema${currentSchemaVersion}`;
    const backupFile = path.join(
      backupsDir,
      `auto-pre-upgrade-${fromTag}-to-v${appVersion}-${stamp}.sqlite`
    );
    try {
      createAtomicSqliteBackup(db, backupFile);
      backupCreated = path.basename(backupFile);
      pruneAutoBackups(backupsDir, MAX_AUTO_BACKUPS);
    } catch {
      // Do not crash boot if backup disk is temporarily full; still proceed carefully
    }
  }

  const appliedMigrations = [];
  const pending = MIGRATIONS.filter((m) => m.version > currentSchemaVersion && m.version <= targetSchemaVersion);

  for (const migration of pending) {
    db.exec('BEGIN IMMEDIATE;');
    try {
      migration.up(db);
      db.prepare(
        `INSERT OR REPLACE INTO schema_migrations (version, name, app_version, applied_at_iso)
         VALUES (?, ?, ?, ?)`
      ).run(migration.version, migration.name, String(appVersion), new Date().toISOString());
      setMeta(db, 'schema_version', String(migration.version));
      db.exec('COMMIT;');
      appliedMigrations.push(migration.version);
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw new Error(`Migration v${migration.version} (${migration.name}) failed: ${err?.message || err}`);
    }
  }

  if (!getMeta(db, 'install_id')) {
    setMeta(db, 'install_id', crypto.randomUUID());
  }
  setMeta(db, 'last_app_version', String(appVersion));
  setMeta(db, 'schema_version', String(Math.max(currentSchemaVersion, targetSchemaVersion)));

  // Mark seeded=1 automatically if quizzes already exist (so future upgrades NEVER re-seed deleted demos!)
  if (getMeta(db, 'seeded') !== '1') {
    const qCnt = Number(db.prepare('SELECT COUNT(*) AS cnt FROM quizzes').get()?.cnt || 0);
    if (qCnt > 0) {
      setMeta(db, 'seeded', '1');
    }
  }

  return {
    ok: true,
    downgradeBlocked: false,
    fromSchemaVersion: currentSchemaVersion,
    toSchemaVersion: Math.max(currentSchemaVersion, targetSchemaVersion),
    lastAppVersion,
    backupCreated,
    appliedMigrations,
    warning: null,
  };
}

/**
 * Validates that a file on disk is a genuine, non-corrupt PrashnaManjusha SQLite database.
 */
export function validateSqliteFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { valid: false, error: 'Database file not found.' };
  }
  const stat = fs.statSync(filePath);
  if (stat.size < 100) {
    return { valid: false, error: 'File is too small to be a valid SQLite database.' };
  }
  const fd = fs.openSync(filePath, 'r');
  try {
    const headerBuf = Buffer.alloc(16);
    fs.readSync(fd, headerBuf, 0, 16, 0);
    if (headerBuf.toString('utf8') !== SQLITE_MAGIC_HEADER) {
      return { valid: false, error: 'Invalid file format — not a SQLite 3 database.' };
    }
  } finally {
    fs.closeSync(fd);
  }

  let checkDb = null;
  try {
    checkDb = new DatabaseSync(filePath, { readOnly: true });
    const integrity = checkDb.prepare('PRAGMA integrity_check').get();
    if (integrity?.integrity_check !== 'ok') {
      return { valid: false, error: `SQLite integrity check failed: ${integrity?.integrity_check}` };
    }
    const tables = checkDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((r) => String(r.name));
    if (!tables.includes('quizzes') && !tables.includes('question_library') && !tables.includes('live_session_state')) {
      return {
        valid: false,
        error: 'SQLite file does not appear to be a PrashnaManjusha database (missing core tables).',
      };
    }
    const quizCount = tables.includes('quizzes')
      ? Number(checkDb.prepare('SELECT COUNT(*) AS cnt FROM quizzes').get()?.cnt || 0)
      : 0;
    const questionCount = tables.includes('question_library')
      ? Number(checkDb.prepare('SELECT COUNT(*) AS cnt FROM question_library').get()?.cnt || 0)
      : 0;
    let schemaVersion = 0;
    if (tables.includes('app_meta')) {
      const sRow = checkDb.prepare("SELECT value FROM app_meta WHERE key = 'schema_version'").get();
      schemaVersion = Number.parseInt(String(sRow?.value || '0'), 10) || 0;
    }
    return { valid: true, error: null, schemaVersion, quizCount, questionCount };
  } catch (err) {
    return { valid: false, error: `Could not open SQLite file: ${err?.message || err}` };
  } finally {
    try {
      checkDb?.close();
    } catch {
      // ignore
    }
  }
}

/**
 * Recursively collects files under a directory as relative POSIX paths.
 */
function walkFiles(baseDir, currentDir = baseDir, acc = []) {
  if (!fs.existsSync(currentDir)) return acc;
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(baseDir, full, acc);
    } else if (entry.isFile()) {
      acc.push({
        full,
        rel: path.relative(baseDir, full).split(path.sep).join('/'),
      });
    }
  }
  return acc;
}

/**
 * Builds a complete `.pmvault.zip` archive containing:
 * - `database.sqlite` (atomic VACUUM INTO snapshot)
 * - `uploads/**` (all teacher-uploaded logos, portraits, audio, video)
 * - `vault-manifest.json` (version metadata + SHA-256 checksum)
 */
export async function buildVaultZipBuffer(db, uploadsDir, versionInfo, tempDir) {
  fs.mkdirSync(tempDir, { recursive: true });
  const tempSqlite = path.join(tempDir, `vault-export-${Date.now()}-${crypto.randomInt(1000, 9999)}.sqlite`);
  try {
    createAtomicSqliteBackup(db, tempSqlite);
    const dbBytes = fs.readFileSync(tempSqlite);
    const dbSha256 = crypto.createHash('sha256').update(dbBytes).digest('hex');

    const zip = new JSZip();
    zip.file('database.sqlite', dbBytes);

    const uploadFiles = walkFiles(uploadsDir);
    for (const f of uploadFiles) {
      zip.file(`uploads/${f.rel}`, fs.readFileSync(f.full));
    }

    const manifest = {
      format: 'PRASHNAMANJUSHA_VAULT_V1',
      appVersion: versionInfo.appVersion,
      schemaVersion: versionInfo.schemaVersion,
      createdAtIso: new Date().toISOString(),
      databaseSha256: dbSha256,
      databaseSizeBytes: dbBytes.length,
      uploadFileCount: uploadFiles.length,
    };
    zip.file('vault-manifest.json', JSON.stringify(manifest, null, 2));

    const out = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    return { buffer: out, manifest };
  } finally {
    try {
      fs.rmSync(tempSqlite, { force: true });
    } catch {
      // ignore
    }
  }
}

/**
 * Extracts and validates a `.pmvault.zip` buffer into a temp directory.
 */
export async function inspectVaultZipBuffer(zipBytes, tempDir) {
  fs.mkdirSync(tempDir, { recursive: true });
  const zip = await JSZip.loadAsync(zipBytes);
  const manifestFile = zip.file('vault-manifest.json');
  const dbEntry = zip.file('database.sqlite');
  if (!dbEntry) {
    return { valid: false, error: 'Vault archive is missing database.sqlite.' };
  }

  let manifest = null;
  if (manifestFile) {
    try {
      manifest = JSON.parse(await manifestFile.async('string'));
    } catch {
      return { valid: false, error: 'Vault manifest is corrupted JSON.' };
    }
  }

  const dbBuf = await dbEntry.async('nodebuffer');
  if (manifest?.databaseSha256) {
    const actualHash = crypto.createHash('sha256').update(dbBuf).digest('hex');
    if (actualHash !== manifest.databaseSha256) {
      return { valid: false, error: 'Vault database SHA-256 checksum mismatch — archive may be corrupted.' };
    }
  }

  const tempDbPath = path.join(tempDir, `vault-inspect-${Date.now()}-${crypto.randomInt(1000, 9999)}.sqlite`);
  fs.writeFileSync(tempDbPath, dbBuf);
  const check = validateSqliteFile(tempDbPath);
  if (!check.valid) {
    fs.rmSync(tempDbPath, { force: true });
    return { valid: false, error: check.error };
  }

  const uploads = [];
  for (const [relPath, entry] of Object.entries(zip.files)) {
    if (entry.dir || !relPath.startsWith('uploads/')) continue;
    const subPath = relPath.slice('uploads/'.length);
    if (!subPath || subPath.includes('..') || path.isAbsolute(subPath)) continue;
    uploads.push({
      relPath: subPath,
      bytes: await entry.async('nodebuffer'),
    });
  }

  return {
    valid: true,
    error: null,
    manifest,
    tempDbPath,
    dbValidation: check,
    uploads,
  };
}
