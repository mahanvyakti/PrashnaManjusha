import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { afterAll, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');
// @ts-expect-error - ESM .mjs runtime module
import { resolveStoragePaths } from '../src/main/storagePaths.mjs';
import {
  buildVaultZipBuffer,
  createAtomicSqliteBackup,
  getMeta,
  inspectVaultZipBuffer,
  listAutoBackups,
  runDatabaseMigrations,
  setMeta,
  validateSqliteFile,
  // @ts-expect-error - ESM .mjs runtime module
} from '../src/main/MigrationEngine.mjs';

const tempRoots: string[] = [];
function mkTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempRoots.push(dir);
  return dir;
}

afterAll(() => {
  for (const d of tempRoots) {
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // ignore Windows handle cleanup timing
    }
  }
});

describe('App Delivery, OS User-Data Isolation, Migrations, Vault Backup & Crash Recovery', () => {
  it('resolves isolated OS User-Data paths across Windows, macOS, Linux and USB Portable Mode', () => {
    const fakeHome = mkTmp('pm-home-');
    const fakeApp = mkTmp('pm-app-');

    const win = resolveStoragePaths({
      platform: 'win32',
      homeDir: fakeHome,
      appRoot: fakeApp,
      env: { PM_PRODUCTION: '1', LOCALAPPDATA: path.join(fakeHome, 'LocalApp') },
      ensureDirs: false,
    });
    expect(win.mode).toBe('PRODUCTION');
    expect(win.isPortableMode).toBe(false);
    expect(win.dataDir).toBe(path.join(fakeHome, 'LocalApp', 'PrashnaManjusha'));

    const mac = resolveStoragePaths({
      platform: 'darwin',
      homeDir: fakeHome,
      appRoot: fakeApp,
      env: { PM_PRODUCTION: '1' },
      ensureDirs: false,
    });
    expect(mac.dataDir).toBe(path.join(fakeHome, 'Library', 'Application Support', 'PrashnaManjusha'));

    const linux = resolveStoragePaths({
      platform: 'linux',
      homeDir: fakeHome,
      appRoot: fakeApp,
      env: { PM_PRODUCTION: '1' },
      ensureDirs: false,
    });
    expect(linux.dataDir).toBe(path.join(fakeHome, '.local', 'share', 'PrashnaManjusha'));

    // USB Portable Mode triggered by portable.mode file
    fs.writeFileSync(path.join(fakeApp, 'portable.mode'), '', 'utf8');
    const portable = resolveStoragePaths({
      platform: 'win32',
      homeDir: fakeHome,
      appRoot: fakeApp,
      env: { PM_PRODUCTION: '1', LOCALAPPDATA: path.join(fakeHome, 'LocalApp') },
      ensureDirs: false,
    });
    expect(portable.mode).toBe('PORTABLE');
    expect(portable.isPortableMode).toBe(true);
    expect(portable.dataDir).toBe(path.join(fakeApp, 'PrashnaManjushaData'));
  });

  it('auto-backs up legacy v0 DB before migrating to v1, preserves data, marks seeded=1, and enforces Downgrade Guard', () => {
    const dir = mkTmp('pm-mig-');
    const dbPath = path.join(dir, 'prashnamanjusha.sqlite');
    const backupsDir = path.join(dir, 'backups');

    // Simulate legacy v0 database with existing teacher quiz (before app_meta existed)
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE quizzes (id TEXT PRIMARY KEY, quiz_json TEXT NOT NULL, updated_at_iso TEXT NOT NULL);
      INSERT INTO quizzes (id, quiz_json, updated_at_iso) VALUES ('Q_OLD', '{"id":"Q_OLD","title":"Legacy School Quiz"}', '2026-01-01T00:00:00Z');
    `);

    const res = runDatabaseMigrations(db, {
      backupsDir,
      appVersion: '1.0.0',
      targetSchemaVersion: 1,
    });

    expect(res.ok).toBe(true);
    expect(res.downgradeBlocked).toBe(false);
    expect(res.appliedMigrations).toEqual([1]);
    expect(res.backupCreated).toBeTruthy();
    expect(listAutoBackups(backupsDir).length).toBe(1);
    expect(getMeta(db, 'seeded')).toBe('1');
    expect(getMeta(db, 'schema_version')).toBe('1');

    // Legacy quiz row 100% preserved
    const row = db.prepare('SELECT quiz_json FROM quizzes WHERE id = ?').get('Q_OLD') as { quiz_json: string };
    expect(JSON.parse(row.quiz_json).title).toBe('Legacy School Quiz');

    // Simulate Downgrade Guard: DB claims schema v99, app only understands v1
    setMeta(db, 'schema_version', '99');
    setMeta(db, 'last_app_version', '9.0.0');
    const downgrade = runDatabaseMigrations(db, {
      backupsDir,
      appVersion: '1.0.0',
      targetSchemaVersion: 1,
    });
    expect(downgrade.ok).toBe(false);
    expect(downgrade.downgradeBlocked).toBe(true);
    expect(downgrade.warning).toContain('Schema v99');
    db.close();
  });

  it('rejects corrupt SQLite files and round-trips a complete .pmvault.zip with SHA-256 & uploaded media', async () => {
    const dir = mkTmp('pm-vault-');
    const dbPath = path.join(dir, 'prashnamanjusha.sqlite');
    const uploadsDir = path.join(dir, 'uploads');
    const backupsDir = path.join(dir, 'backups');
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.mkdirSync(backupsDir, { recursive: true });

    // 1. Corrupt non-SQLite file must be rejected cleanly
    const badFile = path.join(dir, 'not-a-db.sqlite');
    fs.writeFileSync(badFile, 'This is definitely not a SQLite database file at all!', 'utf8');
    expect(validateSqliteFile(badFile).valid).toBe(false);

    // 2. Build valid DB + uploaded school emblem PNG
    const db = new DatabaseSync(dbPath);
    runDatabaseMigrations(db, { backupsDir, appVersion: '1.0.0', targetSchemaVersion: 1 });
    db.prepare(`INSERT INTO quizzes (id, quiz_json, updated_at_iso) VALUES (?, ?, ?)`).run(
      'QZ_VAULT_1',
      JSON.stringify({ id: 'QZ_VAULT_1', title: 'BVM Finals' }),
      new Date().toISOString()
    );
    fs.writeFileSync(path.join(uploadsDir, 'sha256_emblem.png'), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

    // Atomic SQLite export check
    const rawBackup = path.join(dir, 'export.sqlite');
    createAtomicSqliteBackup(db, rawBackup);
    const rawCheck = validateSqliteFile(rawBackup);
    expect(rawCheck.valid).toBe(true);
    expect(rawCheck.quizCount).toBe(1);

    // Complete Vault (.pmvault.zip) export + inspect check
    const { buffer, manifest } = await buildVaultZipBuffer(
      db,
      uploadsDir,
      { appVersion: '1.0.0', schemaVersion: 1 },
      backupsDir
    );
    expect(manifest.uploadFileCount).toBe(1);
    expect(manifest.databaseSha256).toHaveLength(64);

    const inspected = await inspectVaultZipBuffer(buffer, backupsDir);
    expect(inspected.valid).toBe(true);
    expect(inspected.dbValidation?.quizCount).toBe(1);
    expect(inspected.uploads).toHaveLength(1);
    expect(inspected.uploads[0].relPath).toBe('sha256_emblem.png');

    try {
      fs.rmSync(inspected.tempDbPath, { force: true });
    } catch {
      // ignore
    }
    db.close();
  });

  it('recovers 100% of live quiz state & buzzer claim after full server kill and restart', async () => {
    const dataDir = mkTmp('pm-crash-');
    const serverScript = path.resolve(__dirname, '../src/main/devBackendServer.mjs');
    const testPort = 4388;

    const startServer = async () => {
      const child = spawn(process.execPath, [serverScript], {
        env: {
          ...process.env,
          PM_DATA_DIR: dataDir,
          PM_BACKEND_PORT: String(testPort),
          PM_BACKEND_HOST: '127.0.0.1',
          PM_SERVE_UI: '0',
          PM_PRODUCTION: '0',
        },
        stdio: 'ignore',
      });
      // Wait for health endpoint
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        try {
          const r = await fetch(`http://127.0.0.1:${testPort}/api/v1/health`);
          if (r.ok) return child;
        } catch {
          // retry
        }
        await new Promise((res) => setTimeout(res, 150));
      }
      child.kill();
      throw new Error('Server did not become healthy in time');
    };

    // Boot 1: Flush exact mid-question state via beacon + claim buzzer
    const srv1 = await startServer();
    try {
      const beaconRes = await fetch(`http://127.0.0.1:${testPort}/api/v1/live/snapshot-beacon`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          quizId: 'QZ_CRASH_1',
          activeRoundIdx: 1,
          activeMatchId: 'R2_M1',
          currentQuestionIdx: 4,
          activeTeamIdx: 2,
          passedToTeamIdx: 3,
          passCount: 1,
          screenMode: 'QUESTION_STAGE',
          selectedOptionIds: ['B'],
          isSelectionLocked: true,
          revealedPhase: 'LOCKED',
          timerStatus: 'RUNNING',
          timerRemainingMs: 17500,
          timerTotalDurationMs: 30000,
          revealedCluesCount: 2,
          teamScores: { T1: 40, T2: 60 },
          attemptLog: [],
        }),
      });
      expect(beaconRes.ok).toBe(true);

      const buzzRes = await fetch(`http://127.0.0.1:${testPort}/api/v1/live/buzzer/press`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: 'T2', teamName: 'Team B — Raigad' }),
      });
      expect(buzzRes.ok).toBe(true);
    } finally {
      srv1.kill();
      await new Promise((res) => setTimeout(res, 400));
    }

    // Boot 2: Fresh server process against same SQLite WAL dir
    const srv2 = await startServer();
    try {
      const bootRes = await fetch(`http://127.0.0.1:${testPort}/api/v1/bootstrap`);
      const bootJson = await bootRes.json();
      expect(bootJson.hasPersistedState).toBe(true);
      expect(bootJson.state.quizId).toBe('QZ_CRASH_1');
      expect(bootJson.state.activeMatchId).toBe('R2_M1');
      expect(bootJson.state.currentQuestionIdx).toBe(4);
      expect(bootJson.state.passCount).toBe(1);
      expect(bootJson.state.isSelectionLocked).toBe(true);
      expect(bootJson.state.timerRemainingMs).toBe(17500);
      expect(bootJson.state.revealedCluesCount).toBe(2);
      expect(bootJson.state.teamScores).toEqual({ T1: 40, T2: 60 });

      const buzzStateRes = await fetch(`http://127.0.0.1:${testPort}/api/v1/live/buzzer/state`);
      const buzzStateJson = await buzzStateRes.json();
      expect(buzzStateJson.buzzer.status).toBe('CLAIMED');
      expect(buzzStateJson.buzzer.claimedTeamId).toBe('T2');
    } finally {
      srv2.kill();
    }
  }, 20000);

  it('scripts/bump-version.mjs --dry-run calculates accurate SemVer and schema bumps', () => {
    const bumpScript = path.resolve(__dirname, '../../../scripts/bump-version.mjs');
    const out = execFileSync(process.execPath, [bumpScript, 'minor', '--schema', '--dry-run', '--note', 'Test bump'], {
      encoding: 'utf8',
    });
    const parsed = JSON.parse(out);
    expect(parsed.dryRun).toBe(true);
    expect(parsed.toSchema).toBe(parsed.fromSchema + 1);
    expect(parsed.toVersion).not.toBe(parsed.fromVersion);
  });
});
