import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import Fastify from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import { resolveStoragePaths } from './storagePaths.mjs';
import {
  buildVaultZipBuffer,
  createAtomicSqliteBackup,
  getMeta,
  inspectVaultZipBuffer,
  listAutoBackups,
  runDatabaseMigrations,
  setMeta,
  validateSqliteFile,
} from './MigrationEngine.mjs';
import {
  installLicenseString,
  loadInstalledLicense,
  removeInstalledLicense,
} from './LicenseService.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const storage = resolveStoragePaths();
const {
  mode: storageMode,
  isPortableMode,
  isPackagedLayout,
  dataDir,
  dbPath,
  backupsDir,
  uploadsDir,
  logsDir,
  bundledAssetsDir,
  distDir,
  runtimeInfoPath,
  versionInfo,
} = storage;

const preferredPort = Number(process.env.PM_BACKEND_PORT || 4200);
let boundPort = preferredPort;
const host = process.env.PM_BACKEND_HOST || '0.0.0.0';
const serveBuiltUi =
  process.env.PM_SERVE_UI === '1' ||
  process.env.PM_PRODUCTION === '1' ||
  isPackagedLayout;

function logServerEvent(level, message) {
  const line = `[${new Date().toISOString()}] [${level}] ${message}\n`;
  try {
    const logPath = path.join(logsDir, 'server.log');
    if (fs.existsSync(logPath) && fs.statSync(logPath).size > 5 * 1024 * 1024) {
      fs.renameSync(logPath, path.join(logsDir, 'server.prev.log'));
    }
    fs.appendFileSync(logPath, line, 'utf8');
  } catch {
    // ignore log write failures
  }
}

process.on('uncaughtException', (err) => {
  logServerEvent('ERROR', `uncaughtException: ${err?.stack || err}`);
});
process.on('unhandledRejection', (reason) => {
  logServerEvent('ERROR', `unhandledRejection: ${reason?.stack || reason}`);
});

// Initialize SQLite WAL + Transactional Schema Migrations (with automatic pre-upgrade backup)
let db = new DatabaseSync(dbPath);
let migrationStatus = runDatabaseMigrations(db, {
  backupsDir,
  appVersion: versionInfo.appVersion,
  targetSchemaVersion: versionInfo.schemaVersion,
});
if (migrationStatus.backupCreated) {
  logServerEvent('INFO', `Created automatic pre-upgrade snapshot: ${migrationStatus.backupCreated}`);
}
if (migrationStatus.downgradeBlocked) {
  logServerEvent('WARN', migrationStatus.warning || 'Database schema is newer than app binary.');
}

// Verify offline Ed25519 .pmlicense (persisted in isolated userData, survives all upgrades!)
const prevSeenUtcRaw = getMeta(db, 'last_seen_utc_ms', null);
const prevSeenUtcMs = prevSeenUtcRaw ? Number(prevSeenUtcRaw) : null;
let licenseState = loadInstalledLicense(storage, { lastSeenUtcMs: Number.isFinite(prevSeenUtcMs) ? prevSeenUtcMs : null });
try {
  setMeta(db, 'last_seen_utc_ms', String(Math.max(prevSeenUtcMs || 0, Date.now())));
} catch {
  // non-fatal
}

// Auto-harvest existing quiz questions into Global Question Library on first boot (zero data loss)
(() => {
  try {
    const existingCount = db.prepare('SELECT COUNT(*) AS cnt FROM question_library').get()?.cnt ?? 0;
    if (existingCount === 0) {
      const quizRows = db.prepare('SELECT quiz_json FROM quizzes').all();
      const nowIso = new Date().toISOString();
      const insertLib = db.prepare(
        `INSERT OR IGNORE INTO question_library (id, current_version, source_origin, payload_json, updated_at_iso) VALUES (?, 1, 'MANUAL', ?, ?)`
      );
      const insertVer = db.prepare(
        `INSERT OR IGNORE INTO question_versions (id, question_id, version, change_summary, payload_json, created_at_iso) VALUES (?, ?, 1, 'Initial import from existing quiz', ?, ?)`
      );
      for (const r of quizRows) {
        const qz = JSON.parse(r.quiz_json);
        for (const q of Array.isArray(qz.questions) ? qz.questions : []) {
          if (!q?.id) continue;
          const payload = JSON.stringify({ ...q, version: 1, sourceOrigin: q.sourceOrigin || 'MANUAL', updatedAtIso: nowIso });
          insertLib.run(String(q.id), payload, nowIso);
          insertVer.run(`${q.id}_v1`, String(q.id), payload, nowIso);
        }
      }
    }
  } catch {
    // ignore migration errors on empty DB
  }
})();

const DEFAULT_SESSION_ID = 'active_competition';
const DEFAULT_CATALOG_ID = 'primary_catalog';

function readCatalog() {
  const row = db
    .prepare('SELECT catalog_json, updated_at_iso FROM authoring_catalog WHERE catalog_id = ?')
    .get(DEFAULT_CATALOG_ID);
  if (!row) return null;
  try {
    return { ...JSON.parse(row.catalog_json), updatedAtIso: row.updated_at_iso };
  } catch {
    return null;
  }
}

function writeCatalog(catalog) {
  const nowIso = new Date().toISOString();
  const json = JSON.stringify(catalog);
  db.prepare(
    `INSERT INTO authoring_catalog (catalog_id, catalog_json, updated_at_iso)
     VALUES (?, ?, ?)
     ON CONFLICT(catalog_id) DO UPDATE SET
       catalog_json = excluded.catalog_json,
       updated_at_iso = excluded.updated_at_iso`
  ).run(DEFAULT_CATALOG_ID, json, nowIso);
  return nowIso;
}

function readPersistedState() {
  const row = db
    .prepare('SELECT state_json, updated_at_iso FROM live_session_state WHERE session_id = ?')
    .get(DEFAULT_SESSION_ID);
  if (!row) return null;
  try {
    return {
      ...JSON.parse(row.state_json),
      updatedAtIso: row.updated_at_iso,
    };
  } catch {
    return null;
  }
}

function writePersistedState(state, actionType = 'SNAPSHOT') {
  const nowIso = new Date().toISOString();
  const json = JSON.stringify(state);
  db.prepare(
    `INSERT INTO live_session_state (session_id, state_json, updated_at_iso)
     VALUES (?, ?, ?)
     ON CONFLICT(session_id) DO UPDATE SET
       state_json = excluded.state_json,
       updated_at_iso = excluded.updated_at_iso`
  ).run(DEFAULT_SESSION_ID, json, nowIso);

  db.prepare(
    `INSERT INTO live_audit_log (session_id, action_type, payload_json, created_at_iso)
     VALUES (?, ?, ?, ?)`
  ).run(DEFAULT_SESSION_ID, actionType, json, nowIso);

  return nowIso;
}

const app = Fastify({ logger: false, bodyLimit: 100 * 1024 * 1024 });
await app.register(fastifyWebsocket);

// Allow navigator.sendBeacon (text/plain JSON) for instant zero-loss tab-close flushes
app.addContentTypeParser('text/plain', { parseAs: 'string' }, (_req, body, done) => {
  try {
    done(null, JSON.parse(String(body || '{}')));
  } catch {
    done(null, body);
  }
});

const wsClients = new Set();

// Phase D: Role PIN Auth & Single-Active-Conductor Lease State
// In production, require PM_*_PIN env vars (or generate ephemeral random PINs) instead of dev fallbacks.
const isProd = process.env.NODE_ENV === 'production';
const randomPin = () => crypto.randomInt(100000, 999999).toString();
const ROLE_PINS = {
  ADMIN: process.env.PM_ADMIN_PIN || (isProd ? randomPin() : '1234'),
  CONDUCTOR: process.env.PM_CONDUCTOR_PIN || (isProd ? randomPin() : '5678'),
  SCORER: process.env.PM_SCORER_PIN || (isProd ? randomPin() : '9999'),
};
const activeSessions = new Map(); // token -> { token, role, deviceId, deviceName, lastSeenMs }
const failedPinAttempts = new Map(); // deviceId -> { count, lockedUntilMs }
let conductorLease = null; // { deviceId, deviceName, role, lastHeartbeatMs }
const LEASE_TIMEOUT_MS = 5000;

function getEffectiveLease() {
  if (!conductorLease) return null;
  if (Date.now() - conductorLease.lastHeartbeatMs > LEASE_TIMEOUT_MS) {
    conductorLease = null;
    return null;
  }
  return conductorLease;
}

function broadcastLeaseUpdate() {
  const msg = JSON.stringify({
    frameType: 'LEASE_UPDATE',
    lease: getEffectiveLease(),
    connectedDevices: Array.from(activeSessions.values()).map((s) => ({
      deviceId: s.deviceId,
      deviceName: s.deviceName,
      role: s.role,
    })),
  });
  for (const sock of wsClients) {
    if (sock.readyState === 1) sock.send(msg);
  }
}

function broadcastState(state) {
  const msg = JSON.stringify({ frameType: 'STATE_SYNC', state });
  for (const sock of wsClients) {
    if (sock.readyState === 1) {
      sock.send(msg);
    }
  }
}

app.get('/api/v1/health', async () => {
  const journalMode = db.prepare('PRAGMA journal_mode').get();
  return {
    ok: true,
    app: 'PrashnaManjusha',
    service: 'prashnamanjusha-backend',
    appVersion: versionInfo.appVersion,
    schemaVersion: versionInfo.schemaVersion,
    port: boundPort,
    pid: process.pid,
    dbPath,
    journalMode: journalMode?.journal_mode ?? 'wal',
    clientsConnected: wsClients.size,
  };
});

app.get('/api/v1/bootstrap', async () => {
  const persisted = readPersistedState();
  const auditCount = db
    .prepare('SELECT COUNT(*) as count FROM live_audit_log WHERE session_id = ?')
    .get(DEFAULT_SESSION_ID);
  return {
    ok: true,
    hasPersistedState: Boolean(persisted),
    state: persisted,
    auditEventsCount: Number(auditCount?.count ?? 0),
  };
});

app.put('/api/v1/live/snapshot', async (req, reply) => {
  const body = req.body;
  if (!body || typeof body !== 'object') {
    return reply.status(400).send({ ok: false, error: 'Invalid state payload' });
  }
  // P2-1: Monotonic seq guard per clientId so out-of-order concurrent HTTP requests never revert newer state
  const current = readPersistedState();
  if (
    current &&
    body.clientId &&
    current.clientId === body.clientId &&
    typeof body.seq === 'number' &&
    typeof current.seq === 'number' &&
    body.seq <= current.seq
  ) {
    return { ok: true, ignoredStale: true, updatedAtIso: current.updatedAtIso };
  }
  const updatedAtIso = writePersistedState(body, body.actionType || 'STATE_UPDATE');
  broadcastState({ ...body, updatedAtIso });
  return { ok: true, updatedAtIso };
});

// Zero-loss pagehide/beforeunload beacon flush (exact timerRemainingMs at close instant)
app.post('/api/v1/live/snapshot-beacon', async (req, reply) => {
  const body = req.body;
  if (!body || typeof body !== 'object') {
    return reply.status(400).send({ ok: false, error: 'Invalid beacon payload' });
  }
  const updatedAtIso = writePersistedState(body, 'BEACON_FLUSH');
  broadcastState({ ...body, updatedAtIso });
  return { ok: true, updatedAtIso };
});

app.post('/api/v1/live/reset', async () => {
  db.prepare('DELETE FROM live_session_state WHERE session_id = ?').run(DEFAULT_SESSION_ID);
  broadcastState({ reset: true });
  return { ok: true };
});

// Phase D: PIN Auth, Lease Takeover, Heartbeat & Status
app.post('/api/v1/auth/session', async (req, reply) => {
  const body = req.body || {};
  const role = ['ADMIN', 'CONDUCTOR', 'SCORER', 'VIEWER'].includes(body.role) ? body.role : 'VIEWER';
  const deviceId = String(body.deviceId || `dev_${Math.random().toString(36).slice(2, 8)}`);
  const deviceName = String(body.deviceName || `${role} Device`);
  const pin = String(body.pin || '');

  if (role !== 'VIEWER') {
    const rec = failedPinAttempts.get(deviceId) || { count: 0, lockedUntilMs: 0 };
    if (rec.lockedUntilMs > Date.now()) {
      const waitSec = Math.ceil((rec.lockedUntilMs - Date.now()) / 1000);
      return reply.status(423).send({
        ok: false,
        errorCode: 'ERR_PIN_LOCKED',
        message: `Too many failed PIN attempts. Locked for ${waitSec}s.`,
        lockedUntilMs: rec.lockedUntilMs,
      });
    }
    if (pin !== ROLE_PINS[role]) {
      rec.count += 1;
      if (rec.count >= 5) {
        rec.lockedUntilMs = Date.now() + 60_000;
      }
      failedPinAttempts.set(deviceId, rec);
      return reply.status(rec.count >= 5 ? 423 : 401).send({
        ok: false,
        errorCode: rec.count >= 5 ? 'ERR_PIN_LOCKED' : 'ERR_INVALID_PIN',
        message:
          rec.count >= 5
            ? '5 failed PIN attempts. Device locked for 60 seconds.'
            : `Invalid PIN for ${role}. ${5 - rec.count} attempt(s) remaining.`,
        attemptsRemaining: Math.max(0, 5 - rec.count),
      });
    }
    failedPinAttempts.delete(deviceId);
  }

  const token = `tok_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const session = { token, role, deviceId, deviceName, lastSeenMs: Date.now() };
  activeSessions.set(token, session);

  if ((role === 'ADMIN' || role === 'CONDUCTOR') && !getEffectiveLease()) {
    conductorLease = { deviceId, deviceName, role, lastHeartbeatMs: Date.now() };
  }
  broadcastLeaseUpdate();

  return {
    ok: true,
    sessionToken: token,
    role,
    deviceId,
    deviceName,
    lease: getEffectiveLease(),
  };
});

app.get('/api/v1/lan/status', async () => {
  return {
    ok: true,
    lease: getEffectiveLease(),
    wsClientsCount: wsClients.size,
    connectedDevices: Array.from(activeSessions.values()).map((s) => ({
      deviceId: s.deviceId,
      deviceName: s.deviceName,
      role: s.role,
    })),
    defaultPinsHint: 'Default Dev PINs — Admin: 1234, Conductor: 5678, Scorer: 9999',
  };
});

app.post('/api/v1/live/lease/heartbeat', async (req) => {
  const body = req.body || {};
  const lease = getEffectiveLease();
  if (lease && lease.deviceId === body.deviceId) {
    lease.lastHeartbeatMs = Date.now();
  }
  return { ok: true, lease: getEffectiveLease() };
});

app.post('/api/v1/live/lease/takeover', async (req, reply) => {
  const body = req.body || {};
  const pin = String(body.pin || '');
  const deviceId = String(body.deviceId || 'unknown');
  const deviceName = String(body.deviceName || 'Conductor Device');
  if (pin !== ROLE_PINS.ADMIN && pin !== ROLE_PINS.CONDUCTOR) {
    return reply.status(401).send({ ok: false, message: 'Invalid Admin or Conductor PIN for lease takeover.' });
  }
  conductorLease = {
    deviceId,
    deviceName,
    role: pin === ROLE_PINS.ADMIN ? 'ADMIN' : 'CONDUCTOR',
    lastHeartbeatMs: Date.now(),
  };
  broadcastLeaseUpdate();
  return { ok: true, lease: conductorLease };
});

app.get('/api/v1/authoring/catalog', async () => {
  const catalog = readCatalog();
  return {
    ok: true,
    hasCatalog: Boolean(catalog),
    catalog,
  };
});

app.put('/api/v1/authoring/catalog', async (req, reply) => {
  const body = req.body;
  if (!body || typeof body !== 'object') {
    return reply.status(400).send({ ok: false, error: 'Invalid catalog payload' });
  }
  if (!Array.isArray(body.teams) || !Array.isArray(body.rounds) || !Array.isArray(body.questions)) {
    return reply.status(400).send({ ok: false, error: 'Catalog must contain teams, rounds, and questions arrays' });
  }
  const updatedAtIso = writeCatalog(body);
  const msg = JSON.stringify({ frameType: 'CATALOG_SYNC', catalog: { ...body, updatedAtIso } });
  for (const sock of wsClients) {
    if (sock.readyState === 1) sock.send(msg);
  }
  return { ok: true, updatedAtIso };
});

// Print Templates & Audit Artifact Archive (SQLite WAL Persisted)
app.get('/api/v1/print/templates', async () => {
  const rows = db.prepare('SELECT id, name, doc_type, config_json, updated_at_iso FROM print_templates ORDER BY updated_at_iso DESC').all();
  return {
    ok: true,
    templates: rows.map((r) => ({
      id: r.id,
      name: r.name,
      docType: r.doc_type,
      config: JSON.parse(r.config_json),
      updatedAtIso: r.updated_at_iso,
    })),
  };
});

app.post('/api/v1/print/templates', async (req, reply) => {
  const body = req.body || {};
  if (!body.name || !body.docType || !body.config) {
    return reply.status(400).send({ ok: false, error: 'Missing template name, docType, or config' });
  }
  const id = String(body.id || `TPL_${Date.now()}`);
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO print_templates (id, name, doc_type, config_json, updated_at_iso)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       doc_type = excluded.doc_type,
       config_json = excluded.config_json,
       updated_at_iso = excluded.updated_at_iso`
  ).run(id, String(body.name), String(body.docType), JSON.stringify(body.config), nowIso);
  return { ok: true, id, updatedAtIso: nowIso };
});

app.delete('/api/v1/print/templates/:id', async (req) => {
  const { id } = req.params;
  db.prepare('DELETE FROM print_templates WHERE id = ?').run(String(id));
  return { ok: true };
});

app.get('/api/v1/print/artifacts', async () => {
  const rows = db.prepare('SELECT id, title, event_title, template_name, doc_type, page_count, html_markup, created_at_iso FROM print_artifacts ORDER BY created_at_iso DESC').all();
  return {
    ok: true,
    artifacts: rows.map((r) => ({
      id: r.id,
      title: r.title,
      eventTitle: r.event_title,
      templateName: r.template_name,
      docType: r.doc_type,
      pageCount: r.page_count,
      htmlMarkup: r.html_markup,
      createdAtIso: r.created_at_iso,
    })),
  };
});

app.post('/api/v1/print/artifacts', async (req, reply) => {
  const body = req.body || {};
  if (!body.title || !body.htmlMarkup) {
    return reply.status(400).send({ ok: false, error: 'Missing artifact title or htmlMarkup' });
  }
  const id = `ART_${Date.now()}`;
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO print_artifacts (id, title, event_title, template_name, doc_type, page_count, html_markup, created_at_iso)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    String(body.title),
    String(body.eventTitle || ''),
    String(body.templateName || 'Custom'),
    String(body.docType || 'CERTIFICATE'),
    Number(body.pageCount || 1),
    String(body.htmlMarkup),
    nowIso
  );
  return { ok: true, id, createdAtIso: nowIso };
});

app.delete('/api/v1/print/artifacts/:id', async (req) => {
  const { id } = req.params;
  db.prepare('DELETE FROM print_artifacts WHERE id = ?').run(String(id));
  return { ok: true };
});

// Phase E: SHA-256 Content-Addressed Media Asset Store (25 MB limit, MIME allowlist)
const ALLOWED_MIME_PREFIXES = ['image/', 'audio/', 'video/'];
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

app.get('/api/v1/assets', async () => {
  const map = new Map();
  const scanDir = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (map.has(entry.name)) continue;
      map.set(entry.name, {
        assetId: entry.name,
        url: `/assets/${entry.name}`,
        bytes: fs.statSync(path.join(dir, entry.name)).size,
      });
    }
  };
  scanDir(uploadsDir);
  scanDir(bundledAssetsDir);
  return {
    ok: true,
    assets: Array.from(map.values()),
  };
});

app.post('/api/v1/assets/upload', async (req, reply) => {
  const body = req.body || {};
  const filename = String(body.filename || 'upload.bin');
  const mimeType = String(body.mimeType || 'application/octet-stream');
  const base64Data = String(body.base64Data || '');

  if (!ALLOWED_MIME_PREFIXES.some((p) => mimeType.startsWith(p))) {
    return reply.status(415).send({ ok: false, error: `Unsupported media type: ${mimeType}` });
  }
  const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const buf = Buffer.from(cleanBase64, 'base64');
  if (buf.byteLength === 0) {
    return reply.status(400).send({ ok: false, error: 'Cannot upload empty media file (0 bytes).' });
  }
  if (buf.byteLength > MAX_ASSET_BYTES) {
    return reply.status(400).send({ ok: false, error: 'File exceeds 25 MB maximum size limit.' });
  }

  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
  const rawExt = path.extname(filename).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
  const assetId = `sha256_${hash}${rawExt}`;
  // Persist teacher uploads to isolated uploadsDir (never overwritten on app upgrades!)
  const destPath = path.join(uploadsDir, assetId);
  const deduplicated = fs.existsSync(destPath);
  if (!deduplicated) {
    fs.writeFileSync(destPath, buf);
  }
  // In DEV mode, Vite serves /assets/* from public/assets; mirror upload there so previews work seamlessly
  if (storageMode === 'DEV' && bundledAssetsDir && bundledAssetsDir !== uploadsDir) {
    try {
      const devMirror = path.join(bundledAssetsDir, assetId);
      if (!fs.existsSync(devMirror)) fs.writeFileSync(devMirror, buf);
    } catch {
      // non-fatal
    }
  }
  return { ok: true, assetId, url: `/assets/${assetId}`, bytes: buf.byteLength, deduplicated };
});

// Multi-Quiz CRUD (SQLite WAL Persisted)
app.get('/api/v1/quizzes', async () => {
  const rows = db.prepare('SELECT id, quiz_json, updated_at_iso FROM quizzes ORDER BY updated_at_iso DESC').all();
  return {
    ok: true,
    quizzes: rows.map((r) => ({ ...JSON.parse(r.quiz_json), id: r.id, updatedAtIso: r.updated_at_iso })),
  };
});

app.put('/api/v1/quizzes/:id', async (req, reply) => {
  const { id } = req.params;
  const body = req.body;
  if (!body || typeof body !== 'object') {
    return reply.status(400).send({ ok: false, error: 'Invalid quiz payload' });
  }
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO quizzes (id, quiz_json, updated_at_iso)
     VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       quiz_json = excluded.quiz_json,
       updated_at_iso = excluded.updated_at_iso`
  ).run(String(id), JSON.stringify({ ...body, id: String(id) }), nowIso);
  return { ok: true, id: String(id), updatedAtIso: nowIso };
});

app.delete('/api/v1/quizzes/:id', async (req) => {
  const { id } = req.params;
  db.prepare('DELETE FROM quizzes WHERE id = ?').run(String(id));
  return { ok: true };
});

// Master Team Directory CRUD (Global reusable teams across quizzes)
app.get('/api/v1/teams', async () => {
  const rows = db.prepare('SELECT id, team_json, updated_at_iso FROM team_registry ORDER BY updated_at_iso DESC').all();
  return {
    ok: true,
    teams: rows.map((r) => ({ ...JSON.parse(r.team_json), id: r.id, updatedAtIso: r.updated_at_iso })),
  };
});

app.put('/api/v1/teams/:id', async (req, reply) => {
  const { id } = req.params;
  const body = req.body;
  if (!body || typeof body !== 'object') {
    return reply.status(400).send({ ok: false, error: 'Invalid team payload' });
  }
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO team_registry (id, team_json, updated_at_iso)
     VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       team_json = excluded.team_json,
       updated_at_iso = excluded.updated_at_iso`
  ).run(String(id), JSON.stringify({ ...body, id: String(id) }), nowIso);
  return { ok: true, id: String(id), updatedAtIso: nowIso };
});

app.delete('/api/v1/teams/:id', async (req) => {
  const { id } = req.params;
  db.prepare('DELETE FROM team_registry WHERE id = ?').run(String(id));
  return { ok: true };
});

// Audience Stage Templates CRUD (Custom + KBC + Heritage templates persisted in SQLite)
app.get('/api/v1/stage-templates', async () => {
  const rows = db.prepare('SELECT id, template_json, updated_at_iso FROM stage_templates ORDER BY updated_at_iso DESC').all();
  return {
    ok: true,
    templates: rows.map((r) => ({ ...JSON.parse(r.template_json), id: r.id, updatedAtIso: r.updated_at_iso })),
  };
});

app.put('/api/v1/stage-templates/:id', async (req, reply) => {
  const { id } = req.params;
  const body = req.body;
  if (!body || typeof body !== 'object') {
    return reply.status(400).send({ ok: false, error: 'Invalid stage template payload' });
  }
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO stage_templates (id, template_json, updated_at_iso)
     VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       template_json = excluded.template_json,
       updated_at_iso = excluded.updated_at_iso`
  ).run(String(id), JSON.stringify({ ...body, id: String(id) }), nowIso);
  return { ok: true, id: String(id), updatedAtIso: nowIso };
});

app.delete('/api/v1/stage-templates/:id', async (req) => {
  const { id } = req.params;
  db.prepare('DELETE FROM stage_templates WHERE id = ?').run(String(id));
  return { ok: true };
});

// Global Question Library + Immutable Version History API
app.get('/api/v1/questions', async () => {
  const rows = db
    .prepare('SELECT id, current_version, source_origin, payload_json, updated_at_iso FROM question_library ORDER BY updated_at_iso DESC')
    .all();
  const questions = rows.map((r) => {
    const parsed = JSON.parse(r.payload_json);
    return {
      ...parsed,
      id: r.id,
      version: r.current_version,
      sourceOrigin: r.source_origin || parsed.sourceOrigin || 'MANUAL',
      updatedAtIso: r.updated_at_iso,
    };
  });
  return { ok: true, questions };
});

app.put('/api/v1/questions/:id', async (req, reply) => {
  const { id } = req.params;
  const body = req.body;
  if (!body || typeof body !== 'object') {
    return reply.status(400).send({ ok: false, error: 'Invalid question payload' });
  }
  const qId = String(id);
  const nowIso = new Date().toISOString();
  const existing = db.prepare('SELECT current_version, payload_json, source_origin FROM question_library WHERE id = ?').get(qId);
  const nextVersion = existing ? Number(existing.current_version) + 1 : 1;
  const sourceOrigin = body.sourceOrigin || existing?.source_origin || 'MANUAL';
  const changeSummary =
    typeof body.changeSummary === 'string' && body.changeSummary.trim()
      ? body.changeSummary.trim()
      : existing
      ? `Updated question (v${nextVersion})`
      : 'Created question';
  const cleanQuestion = { ...body };
  delete cleanQuestion.changeSummary;
  const persisted = {
    ...cleanQuestion,
    id: qId,
    version: nextVersion,
    sourceOrigin,
    createdAtIso: body.createdAtIso || nowIso,
    updatedAtIso: nowIso,
  };
  const payloadStr = JSON.stringify(persisted);
  db.prepare(
    `INSERT INTO question_library (id, current_version, source_origin, payload_json, updated_at_iso)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       current_version = excluded.current_version,
       source_origin = excluded.source_origin,
       payload_json = excluded.payload_json,
       updated_at_iso = excluded.updated_at_iso`
  ).run(qId, nextVersion, sourceOrigin, payloadStr, nowIso);
  db.prepare(
    `INSERT INTO question_versions (id, question_id, version, change_summary, payload_json, created_at_iso)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(`${qId}_v${nextVersion}_${Date.now()}`, qId, nextVersion, changeSummary, payloadStr, nowIso);
  return { ok: true, question: persisted, version: nextVersion };
});

app.get('/api/v1/questions/:id/versions', async (req) => {
  const { id } = req.params;
  const rows = db
    .prepare('SELECT id, question_id, version, change_summary, payload_json, created_at_iso FROM question_versions WHERE question_id = ? ORDER BY version DESC')
    .all(String(id));
  const versions = rows.map((r) => ({
    id: r.id,
    questionId: r.question_id,
    version: r.version,
    changeSummary: r.change_summary,
    snapshot: JSON.parse(r.payload_json),
    createdAtIso: r.created_at_iso,
  }));
  return { ok: true, versions };
});

app.post('/api/v1/questions/:id/revert/:version', async (req, reply) => {
  const { id, version } = req.params;
  const qId = String(id);
  const targetVer = Number(version);
  const verRow = db
    .prepare('SELECT payload_json FROM question_versions WHERE question_id = ? AND version = ? ORDER BY created_at_iso DESC LIMIT 1')
    .get(qId, targetVer);
  if (!verRow) {
    return reply.status(404).send({ ok: false, error: `Version v${targetVer} not found` });
  }
  const existing = db.prepare('SELECT current_version, source_origin FROM question_library WHERE id = ?').get(qId);
  const nextVersion = existing ? Number(existing.current_version) + 1 : targetVer + 1;
  const nowIso = new Date().toISOString();
  const restored = {
    ...JSON.parse(verRow.payload_json),
    id: qId,
    version: nextVersion,
    updatedAtIso: nowIso,
  };
  const payloadStr = JSON.stringify(restored);
  db.prepare(
    `INSERT INTO question_library (id, current_version, source_origin, payload_json, updated_at_iso)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       current_version = excluded.current_version,
       payload_json = excluded.payload_json,
       updated_at_iso = excluded.updated_at_iso`
  ).run(qId, nextVersion, existing?.source_origin || restored.sourceOrigin || 'MANUAL', payloadStr, nowIso);
  db.prepare(
    `INSERT INTO question_versions (id, question_id, version, change_summary, payload_json, created_at_iso)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(`${qId}_v${nextVersion}_${Date.now()}`, qId, nextVersion, `Reverted to v${targetVer}`, payloadStr, nowIso);
  return { ok: true, question: restored, version: nextVersion };
});

app.delete('/api/v1/questions/:id', async (req) => {
  const { id } = req.params;
  db.prepare('DELETE FROM question_library WHERE id = ?').run(String(id));
  db.prepare('DELETE FROM question_versions WHERE question_id = ?').run(String(id));
  return { ok: true };
});

// LAN Team Buzzer First-Come-First-Served Atomic Lock (SQLite-persisted for crash recovery!)
const DEFAULT_BUZZER_STATE = {
  status: 'OPEN',
  claimedTeamId: null,
  claimedTeamName: null,
  claimedAtMs: null,
  lockedOutTeamIds: [],
};

function loadPersistedBuzzerState() {
  try {
    const raw = getMeta(db, 'live_buzzer_state', null);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.status === 'string') return { ...DEFAULT_BUZZER_STATE, ...parsed };
    }
  } catch {
    // fallback to default
  }
  return { ...DEFAULT_BUZZER_STATE };
}

function savePersistedBuzzerState(state) {
  try {
    setMeta(db, 'live_buzzer_state', JSON.stringify(state));
  } catch {
    // non-fatal
  }
}

let liveBuzzerState = loadPersistedBuzzerState();

app.get('/api/v1/live/buzzer/state', async () => {
  return { ok: true, buzzer: liveBuzzerState };
});

app.post('/api/v1/live/buzzer/press', async (req, reply) => {
  const { teamId, teamName } = req.body || {};
  if (!teamId) return reply.status(400).send({ ok: false, error: 'teamId required' });
  if (liveBuzzerState.status !== 'OPEN') {
    return reply.status(409).send({ ok: false, error: 'Buzzer already claimed or closed', buzzer: liveBuzzerState });
  }
  if (liveBuzzerState.lockedOutTeamIds.includes(teamId)) {
    return reply.status(403).send({ ok: false, error: 'Team is locked out for this question', buzzer: liveBuzzerState });
  }
  liveBuzzerState = {
    ...liveBuzzerState,
    status: 'CLAIMED',
    claimedTeamId: String(teamId),
    claimedTeamName: String(teamName || teamId),
    claimedAtMs: Date.now(),
  };
  savePersistedBuzzerState(liveBuzzerState);
  const frame = JSON.stringify({ frameType: 'BUZZER_UPDATE', buzzer: liveBuzzerState });
  for (const sock of wsClients) {
    if (sock.readyState === 1) sock.send(frame);
  }
  return { ok: true, buzzer: liveBuzzerState };
});

app.post('/api/v1/live/buzzer/reset', async (req) => {
  const { status = 'OPEN', lockedOutTeamIds = [], claimedTeamId = null, claimedTeamName = null } = req.body || {};
  liveBuzzerState = {
    status,
    claimedTeamId,
    claimedTeamName,
    claimedAtMs: claimedTeamId ? Date.now() : null,
    lockedOutTeamIds: Array.isArray(lockedOutTeamIds) ? lockedOutTeamIds : [],
  };
  savePersistedBuzzerState(liveBuzzerState);
  const frame = JSON.stringify({ frameType: 'BUZZER_UPDATE', buzzer: liveBuzzerState });
  for (const sock of wsClients) {
    if (sock.readyState === 1) sock.send(frame);
  }
  return { ok: true, buzzer: liveBuzzerState };
});

app.get('/api/v1/quizzes/:id/audit-events', async (req) => {
  const { id } = req.params || {};
  const rows = db.prepare('SELECT event_json FROM quiz_audit_events WHERE quiz_id = ? ORDER BY seq ASC').all(String(id));
  return { ok: true, events: rows.map((r) => JSON.parse(r.event_json)) };
});

app.post('/api/v1/quizzes/:id/audit-events', async (req, reply) => {
  const { id } = req.params || {};
  const ev = req.body;
  if (!ev || !ev.id) return reply.status(400).send({ ok: false, error: 'Audit event payload required' });
  db.prepare(
    `INSERT OR IGNORE INTO quiz_audit_events (event_id, quiz_id, seq, event_json, created_at_iso) VALUES (?, ?, ?, ?, ?)`
  ).run(String(ev.id), String(id), Number(ev.seq || 0), JSON.stringify(ev), String(ev.timestampIso || new Date().toISOString()));
  return { ok: true };
});

// =========================================================================
// System Info, Versioning, Full SQLite & Complete Vault (.pmvault.zip) APIs
// =========================================================================

function broadcastDbRestored(reason = 'RESTORE') {
  const frame = JSON.stringify({ frameType: 'DB_RESTORED_RELOAD', reason, timestampIso: new Date().toISOString() });
  for (const sock of wsClients) {
    if (sock.readyState === 1) sock.send(frame);
  }
}

function swapDatabaseFileAtomically(sourceSqlitePath, safetyTag) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safetyBackupPath = path.join(backupsDir, `auto-pre-${safetyTag}-v${versionInfo.appVersion}-${stamp}.sqlite`);
  try {
    createAtomicSqliteBackup(db, safetyBackupPath);
  } catch (err) {
    logServerEvent('WARN', `Pre-restore safety backup failed: ${err?.message || err}`);
  }

  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore
  }
  db.close();

  // Remove stale WAL/SHM sidecar files before swapping main SQLite file
  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${dbPath}${suffix}`;
    if (fs.existsSync(sidecar)) {
      try {
        fs.rmSync(sidecar, { force: true });
      } catch {
        // ignore
      }
    }
  }

  fs.copyFileSync(sourceSqlitePath, dbPath);
  db = new DatabaseSync(dbPath);
  migrationStatus = runDatabaseMigrations(db, {
    backupsDir,
    appVersion: versionInfo.appVersion,
    targetSchemaVersion: versionInfo.schemaVersion,
  });
  liveBuzzerState = loadPersistedBuzzerState();
  return { safetyBackupFilename: path.basename(safetyBackupPath), migrationStatus };
}

app.get('/api/v1/system/info', async () => {
  const dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  const seeded = getMeta(db, 'seeded', '0') === '1';
  const dbSchemaVersion = Number.parseInt(getMeta(db, 'schema_version', String(versionInfo.schemaVersion)) || '1', 10);
  return {
    ok: true,
    appVersion: versionInfo.appVersion,
    schemaVersion: versionInfo.schemaVersion,
    dbSchemaVersion,
    releaseChannel: versionInfo.releaseChannel,
    storageMode,
    isPortableMode,
    dataDir,
    dbPath,
    dbSizeBytes,
    seeded,
    downgradeBlocked: Boolean(migrationStatus.downgradeBlocked),
    downgradeWarning: migrationStatus.warning || null,
    lastUpgradeBackup: migrationStatus.backupCreated || null,
    backups: listAutoBackups(backupsDir),
    license: licenseState,
  };
});

function broadcastLicenseUpdated() {
  const frame = JSON.stringify({ frameType: 'LICENSE_UPDATED', license: licenseState });
  for (const sock of wsClients) {
    if (sock.readyState === 1) sock.send(frame);
  }
}

app.get('/api/v1/system/license', async () => {
  const seenRaw = getMeta(db, 'last_seen_utc_ms', null);
  const seenMs = seenRaw ? Number(seenRaw) : null;
  licenseState = loadInstalledLicense(storage, { lastSeenUtcMs: Number.isFinite(seenMs) ? seenMs : null });
  return { ok: true, ...licenseState };
});

app.post('/api/v1/system/license/install', async (req, reply) => {
  const { licenseText } = req.body || {};
  if (!licenseText || typeof licenseText !== 'string') {
    return reply.status(400).send({ ok: false, error: 'Missing licenseText payload.' });
  }
  const seenRaw = getMeta(db, 'last_seen_utc_ms', null);
  const seenMs = seenRaw ? Number(seenRaw) : null;
  const result = installLicenseString(licenseText, dataDir, {
    lastSeenUtcMs: Number.isFinite(seenMs) ? seenMs : null,
  });
  if (!result.valid) {
    return reply.status(400).send({ ok: false, status: result.status, error: result.error });
  }
  licenseState = result;
  logServerEvent('INFO', `Installed valid license ${result.license?.licenseId} for ${result.license?.schoolName}`);
  broadcastLicenseUpdated();
  return { ok: true, ...licenseState };
});

app.delete('/api/v1/system/license', async () => {
  licenseState = removeInstalledLicense(dataDir);
  logServerEvent('INFO', 'Removed installed license (switched to Evaluation Mode).');
  broadcastLicenseUpdated();
  return { ok: true, ...licenseState };
});

app.post('/api/v1/system/mark-seeded', async () => {
  setMeta(db, 'seeded', '1');
  return { ok: true };
});

app.get('/api/v1/system/backup/sqlite', async (_req, reply) => {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const tmpFile = path.join(backupsDir, `.tmp-export-${Date.now()}-${crypto.randomInt(1000, 9999)}.sqlite`);
  try {
    createAtomicSqliteBackup(db, tmpFile);
    const bytes = fs.readFileSync(tmpFile);
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    const filename = `PrashnaManjusha-DB-v${versionInfo.appVersion}-${stamp}.sqlite`;
    reply
      .header('Content-Type', 'application/x-sqlite3')
      .header('Content-Disposition', `attachment; filename="${filename}"`)
      .header('X-PM-SHA256', sha256)
      .send(bytes);
  } finally {
    try {
      fs.rmSync(tmpFile, { force: true });
    } catch {
      // ignore
    }
  }
});

app.post('/api/v1/system/restore/sqlite', async (req, reply) => {
  const { base64Data } = req.body || {};
  if (!base64Data || typeof base64Data !== 'string') {
    return reply.status(400).send({ ok: false, error: 'Missing base64Data for SQLite restore.' });
  }
  const cleanB64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const buf = Buffer.from(cleanB64, 'base64');
  const tmpFile = path.join(backupsDir, `.tmp-restore-${Date.now()}-${crypto.randomInt(1000, 9999)}.sqlite`);
  try {
    fs.writeFileSync(tmpFile, buf);
    const check = validateSqliteFile(tmpFile);
    if (!check.valid) {
      return reply.status(400).send({ ok: false, error: check.error });
    }
    const swapped = swapDatabaseFileAtomically(tmpFile, 'sqlite-restore');
    broadcastDbRestored('SQLITE_RESTORE');
    return {
      ok: true,
      quizCount: check.quizCount,
      questionCount: check.questionCount,
      safetyBackupFilename: swapped.safetyBackupFilename,
      downgradeWarning: swapped.migrationStatus.warning || null,
    };
  } finally {
    try {
      fs.rmSync(tmpFile, { force: true });
    } catch {
      // ignore
    }
  }
});

app.get('/api/v1/system/backup/vault', async (_req, reply) => {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const { buffer, manifest } = await buildVaultZipBuffer(db, uploadsDir, versionInfo, backupsDir);
  const filename = `PrashnaManjusha-Vault-v${versionInfo.appVersion}-${stamp}.pmvault.zip`;
  reply
    .header('Content-Type', 'application/zip')
    .header('Content-Disposition', `attachment; filename="${filename}"`)
    .header('X-PM-SHA256', manifest.databaseSha256)
    .send(buffer);
});

app.post('/api/v1/system/restore/vault', async (req, reply) => {
  const { base64Data } = req.body || {};
  if (!base64Data || typeof base64Data !== 'string') {
    return reply.status(400).send({ ok: false, error: 'Missing base64Data for Vault restore.' });
  }
  const cleanB64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const buf = Buffer.from(cleanB64, 'base64');
  const inspected = await inspectVaultZipBuffer(buf, backupsDir);
  if (!inspected.valid) {
    return reply.status(400).send({ ok: false, error: inspected.error });
  }
  try {
    const swapped = swapDatabaseFileAtomically(inspected.tempDbPath, 'vault-restore');
    let restoredUploads = 0;
    for (const u of inspected.uploads) {
      const target = path.resolve(uploadsDir, u.relPath);
      if (!target.startsWith(path.resolve(uploadsDir))) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, u.bytes);
      restoredUploads += 1;
    }
    broadcastDbRestored('VAULT_RESTORE');
    return {
      ok: true,
      quizCount: inspected.dbValidation.quizCount,
      questionCount: inspected.dbValidation.questionCount,
      restoredUploads,
      safetyBackupFilename: swapped.safetyBackupFilename,
      downgradeWarning: swapped.migrationStatus.warning || null,
    };
  } finally {
    try {
      fs.rmSync(inspected.tempDbPath, { force: true });
    } catch {
      // ignore
    }
  }
});

app.post('/api/v1/system/backups/rollback', async (req, reply) => {
  const { filename } = req.body || {};
  const safeName = path.basename(String(filename || ''));
  if (!safeName || !safeName.endsWith('.sqlite')) {
    return reply.status(400).send({ ok: false, error: 'Invalid backup filename.' });
  }
  const fullPath = path.join(backupsDir, safeName);
  const check = validateSqliteFile(fullPath);
  if (!check.valid) {
    return reply.status(400).send({ ok: false, error: check.error });
  }
  const swapped = swapDatabaseFileAtomically(fullPath, 'rollback');
  broadcastDbRestored('ROLLBACK');
  return {
    ok: true,
    restoredFrom: safeName,
    safetyBackupFilename: swapped.safetyBackupFilename,
  };
});

app.post('/api/v1/system/shutdown', async (_req, reply) => {
  reply.send({ ok: true, message: 'Shutting down PrashnaManjusha server cleanly...' });
  setTimeout(() => {
    void shutdown(0);
  }, 150);
});

app.get('/ws/v1/live', { websocket: true }, (socket) => {
  wsClients.add(socket);
  const current = readPersistedState();
  if (current) {
    socket.send(JSON.stringify({ frameType: 'HELLO_SYNC', state: current }));
  }
  socket.on('close', () => {
    wsClients.delete(socket);
  });
});

// =========================================================================
// Static Media Assets (Uploads -> Bundled -> Built JS/CSS) & Production SPA
// =========================================================================
const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function sendSafeStaticFile(reply, baseDir, relPath) {
  const cleanRel = decodeURIComponent(String(relPath || '')).replace(/^\/+/, '');
  if (!cleanRel || cleanRel.includes('..')) return false;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, cleanRel);
  if (!resolvedTarget.startsWith(resolvedBase)) return false;
  if (!fs.existsSync(resolvedTarget) || !fs.statSync(resolvedTarget).isFile()) return false;
  const ext = path.extname(resolvedTarget).toLowerCase();
  reply.header('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
  reply.send(fs.readFileSync(resolvedTarget));
  return true;
}

app.get('/assets/*', async (req, reply) => {
  const wildcard = req.params?.['*'] || '';
  if (sendSafeStaticFile(reply, uploadsDir, wildcard)) return reply;
  if (sendSafeStaticFile(reply, bundledAssetsDir, wildcard)) return reply;
  if (serveBuiltUi && sendSafeStaticFile(reply, path.join(distDir, 'assets'), wildcard)) return reply;
  return reply.status(404).send({ ok: false, error: 'Asset not found' });
});

if (serveBuiltUi && fs.existsSync(path.join(distDir, 'index.html'))) {
  app.get('/', async (_req, reply) => {
    reply.header('Content-Type', 'text/html; charset=utf-8').send(fs.readFileSync(path.join(distDir, 'index.html')));
    return reply;
  });
  app.setNotFoundHandler(async (req, reply) => {
    if (req.url.startsWith('/api/') || req.url.startsWith('/ws/')) {
      return reply.status(404).send({ ok: false, error: 'Endpoint not found' });
    }
    const clean = req.url.split('?')[0].replace(/^\/+/, '');
    if (clean && sendSafeStaticFile(reply, distDir, clean)) return reply;
    reply.header('Content-Type', 'text/html; charset=utf-8').send(fs.readFileSync(path.join(distDir, 'index.html')));
    return reply;
  });
}

async function startListeningWithFallback() {
  const maxAttempts = serveBuiltUi ? 21 : 1;
  for (let offset = 0; offset < maxAttempts; offset++) {
    const candidatePort = preferredPort + offset;
    try {
      await app.listen({ port: candidatePort, host });
      boundPort = candidatePort;
      try {
        fs.writeFileSync(
          runtimeInfoPath,
          JSON.stringify(
            {
              appVersion: versionInfo.appVersion,
              schemaVersion: versionInfo.schemaVersion,
              port: boundPort,
              pid: process.pid,
              url: `http://127.0.0.1:${boundPort}`,
              startedAtIso: new Date().toISOString(),
            },
            null,
            2
          ),
          'utf8'
        );
      } catch {
        // non-fatal
      }
      logServerEvent(
        'INFO',
        `Listening on http://127.0.0.1:${boundPort} (Mode=${storageMode}, v${versionInfo.appVersion}, Schema v${versionInfo.schemaVersion}, SQLite=${dbPath})`
      );
      console.log(
        `[PrashnaManjusha Backend v${versionInfo.appVersion}] Listening on http://127.0.0.1:${boundPort} (Mode: ${storageMode}, SQLite WAL: ${dbPath})`
      );
      return;
    } catch (err) {
      if (err?.code === 'EADDRINUSE' && offset + 1 < maxAttempts) {
        continue;
      }
      throw err;
    }
  }
}

await startListeningWithFallback();

const shutdown = async (exitCode = 0) => {
  for (const sock of wsClients) {
    try {
      sock.close();
    } catch {
      // ignore
    }
  }
  try {
    await app.close();
  } catch {
    // ignore
  }
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    db.close();
  } catch {
    // ignore
  }
  try {
    if (fs.existsSync(runtimeInfoPath)) fs.rmSync(runtimeInfoPath, { force: true });
  } catch {
    // ignore
  }
  process.exit(exitCode);
};

process.on('SIGINT', () => void shutdown(0));
process.on('SIGTERM', () => void shutdown(0));
