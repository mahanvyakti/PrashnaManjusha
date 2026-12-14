import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import Fastify from 'fastify';
import fastifyWebsocket from '@fastify/websocket';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../../../');
const dataDir = path.join(repoRoot, 'data');
const assetsDir = path.join(repoRoot, 'public', 'assets');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(assetsDir, { recursive: true });

const dbPath = process.env.PM_DB_PATH || path.join(dataDir, 'prashnamanjusha.sqlite');
const port = Number(process.env.PM_BACKEND_PORT || 4200);
const host = process.env.PM_BACKEND_HOST || '0.0.0.0';

// Initialize SQLite WAL with synchronous=FULL durability
const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = FULL;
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

const app = Fastify({ logger: false });
await app.register(fastifyWebsocket);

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
    service: 'prashnamanjusha-backend',
    port,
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
  const files = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
  return {
    ok: true,
    assets: files.map((file) => ({
      assetId: file,
      url: `/assets/${file}`,
      bytes: fs.statSync(path.join(assetsDir, file)).size,
    })),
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
  const destPath = path.join(assetsDir, assetId);
  const deduplicated = fs.existsSync(destPath);
  if (!deduplicated) {
    fs.writeFileSync(destPath, buf);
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

// LAN Team Buzzer First-Come-First-Served Atomic Lock
let liveBuzzerState = { status: 'OPEN', claimedTeamId: null, claimedTeamName: null, claimedAtMs: null, lockedOutTeamIds: [] };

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

await app.listen({ port, host });
console.log(`[PrashnaManjusha Backend] Listening on http://127.0.0.1:${port} (SQLite WAL: ${dbPath})`);

const shutdown = async () => {
  for (const sock of wsClients) {
    sock.close();
  }
  await app.close();
  db.close();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
