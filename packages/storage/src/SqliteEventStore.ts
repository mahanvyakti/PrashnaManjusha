import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType };
import type {
  LocalizedText,
  QuizDomainEventEnvelope,
  QuizEventType,
  TimerStatus,
} from '@quiz/contracts';
import {
  computeEventHash,
  sha256Hex,
  verifyEventHashChain,
} from '@quiz/domain';

export interface SqliteEventStoreOptions {
  dbPath: string;
}

export interface AppendCommittedEventInput {
  quizId: string;
  seq: number;
  eventId: string;
  eventType: QuizEventType;
  commandId: string;
  actorRole: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'SYSTEM';
  actorName: string;
  deviceId: string;
  occurredAtIso?: string;
  monotonicMs?: number;
  questionId?: string;
  roundId?: string;
  teamId?: string;
  reason?: string;
  payload: Record<string, unknown>;
  summary: LocalizedText;
}

export class SqliteEventStore {
  public readonly dbPath: string;
  private db: DatabaseSyncType;
  private isOpen = true;
  private simulateReadOnlyFailure = false;

  constructor(options: SqliteEventStoreOptions) {
    this.dbPath = options.dbPath;
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.applyMandatoryPragmas();
  }

  private applyMandatoryPragmas(): void {
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = FULL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
  }

  public initializeSchema(): void {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const schemaPath = path.join(currentDir, 'schema.sql');
    const ddl = fs.readFileSync(schemaPath, 'utf8');
    this.db.exec(ddl);
  }

  public getPragma(pragmaName: string): string | number {
    const row = this.db.prepare(`PRAGMA ${pragmaName};`).get() as Record<string, any> | undefined;
    if (!row) return '';
    const val = Object.values(row)[0];
    return typeof val === 'string' ? val.toLowerCase() : val;
  }

  public setSimulateStorageFailure(fail: boolean): void {
    this.simulateReadOnlyFailure = fail;
  }

  public beginLiveSession(params: {
    quizId: string;
    eventName: string;
    quizType?: 'LIVE' | 'PRACTICE' | 'DEMO';
  }): void {
    const nowIso = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.db
        .prepare(
          `INSERT INTO quizzes (id, event_id, name, quiz_type, status, settings_json, last_seq, created_at_iso, updated_at_iso)
           VALUES (?, 'evt-default', ?, ?, 'LIVE_RUNNING', '{}', 0, ?, ?)
           ON CONFLICT(id) DO UPDATE SET status = 'LIVE_RUNNING', updated_at_iso = excluded.updated_at_iso`
        )
        .run(params.quizId, params.eventName, params.quizType ?? 'LIVE', nowIso, nowIso);

      this.db
        .prepare(
          `INSERT INTO app_runtime_state (singleton_key, active_quiz_id, event_name, clean_shutdown, updated_at_iso)
           VALUES ('ACTIVE_SESSION', ?, ?, 0, ?)
           ON CONFLICT(singleton_key) DO UPDATE SET
             active_quiz_id = excluded.active_quiz_id,
             event_name = excluded.event_name,
             clean_shutdown = 0,
             updated_at_iso = excluded.updated_at_iso`
        )
        .run(params.quizId, params.eventName, nowIso);

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public markCleanShutdown(): void {
    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE app_runtime_state SET clean_shutdown = 1, updated_at_iso = ? WHERE singleton_key = 'ACTIVE_SESSION'`
      )
      .run(nowIso);
  }

  public appendCommittedEvent(input: AppendCommittedEventInput): QuizDomainEventEnvelope {
    if (this.simulateReadOnlyFailure) {
      throw new Error('ERR_STORAGE_WRITE_FAILED: Simulated primary disk write / ENOSPC failure.');
    }

    const occurredAtIso = input.occurredAtIso ?? new Date().toISOString();
    const monotonicMs = input.monotonicMs ?? Number(process.hrtime.bigint() / 1_000_000n);

    // Fetch previous event hash for this quiz
    const prevRow = this.db
      .prepare(
        `SELECT seq, event_hash FROM quiz_events WHERE quiz_id = ? ORDER BY seq DESC LIMIT 1`
      )
      .get(input.quizId) as { seq: number; event_hash: string } | undefined;

    const expectedSeq = (prevRow?.seq ?? 0) + 1;
    if (input.seq !== expectedSeq) {
      throw new Error(
        `ERR_SEQ_MISMATCH: Expected seq ${expectedSeq}, received ${input.seq} for quiz ${input.quizId}`
      );
    }

    const prevHash = prevRow ? prevRow.event_hash : 'GENESIS';

    const envelopeWithoutHash = {
      eventId: input.eventId,
      quizId: input.quizId,
      seq: input.seq,
      eventType: input.eventType,
      schemaVersion: 1 as const,
      occurredAtIso,
      monotonicMs,
      actorRole: input.actorRole,
      actorName: input.actorName,
      deviceId: input.deviceId,
      commandId: input.commandId,
      correlationQuestionId: input.questionId,
      correlationRoundId: input.roundId,
      correlationTeamId: input.teamId,
      reason: input.reason,
      payload: input.payload,
      summaryText: input.summary,
      prevHash,
    };

    const eventHash = computeEventHash(envelopeWithoutHash);
    const fullEnvelope: QuizDomainEventEnvelope = {
      ...envelopeWithoutHash,
      eventHash,
    };

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.db
        .prepare(
          `INSERT INTO quiz_events (
            quiz_id, seq, event_id, event_type, schema_version,
            occurred_at_iso, monotonic_ms, actor_role, actor_name, device_id,
            command_id, question_id, round_id, team_id, reason,
            payload_json, summary_json, prev_hash, event_hash
          ) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          fullEnvelope.quizId,
          fullEnvelope.seq,
          fullEnvelope.eventId,
          fullEnvelope.eventType,
          fullEnvelope.occurredAtIso,
          fullEnvelope.monotonicMs,
          fullEnvelope.actorRole,
          fullEnvelope.actorName,
          fullEnvelope.deviceId,
          fullEnvelope.commandId,
          fullEnvelope.correlationQuestionId ?? null,
          fullEnvelope.correlationRoundId ?? null,
          fullEnvelope.correlationTeamId ?? null,
          fullEnvelope.reason ?? null,
          JSON.stringify(fullEnvelope.payload),
          JSON.stringify(fullEnvelope.summaryText),
          fullEnvelope.prevHash,
          fullEnvelope.eventHash
        );

      this.db
        .prepare(`UPDATE quizzes SET last_seq = ?, updated_at_iso = ? WHERE id = ?`)
        .run(fullEnvelope.seq, occurredAtIso, fullEnvelope.quizId);

      // Periodic auto-snapshot every 50 actions (FR-X-011, EARS-X-007)
      if (fullEnvelope.seq % 50 === 0) {
        this.saveStateSnapshotInternal(
          fullEnvelope.quizId,
          fullEnvelope.seq,
          'AUTO_PERIODIC',
          { atSeq: fullEnvelope.seq },
          occurredAtIso
        );
      }

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }

    return fullEnvelope;
  }

  public saveStateSnapshot(params: {
    quizId: string;
    atSeq: number;
    label: 'PRE_LIVE' | 'AUTO_PERIODIC' | 'POST_LIVE' | 'PRE_REPLACE' | 'HANDOVER';
    stateObj: unknown;
  }): void {
    const nowIso = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.saveStateSnapshotInternal(params.quizId, params.atSeq, params.label, params.stateObj, nowIso);
      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  private saveStateSnapshotInternal(
    quizId: string,
    atSeq: number,
    label: 'PRE_LIVE' | 'AUTO_PERIODIC' | 'POST_LIVE' | 'PRE_REPLACE' | 'HANDOVER',
    stateObj: unknown,
    nowIso: string
  ): void {
    const stateJson = JSON.stringify(stateObj);
    const stateSha256 = sha256Hex(stateJson);
    const snapshotId = `snap-${quizId}-${atSeq}`;
    this.db
      .prepare(
        `INSERT INTO quiz_state_snapshots (snapshot_id, quiz_id, at_seq, label, created_at_iso, state_json, state_sha256)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(quiz_id, at_seq) DO UPDATE SET
           state_json = excluded.state_json,
           state_sha256 = excluded.state_sha256`
      )
      .run(snapshotId, quizId, atSeq, label, nowIso, stateJson, stateSha256);
  }

  public updateTimerCheckpoint(params: {
    quizId: string;
    questionId: string;
    timerStatus: TimerStatus;
    remainingMs: number;
    updatedMonoMs: number;
  }): void {
    this.db
      .prepare(
        `INSERT INTO timer_checkpoint (quiz_id, question_id, timer_status, remaining_ms, updated_mono_ms)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(quiz_id) DO UPDATE SET
           question_id = excluded.question_id,
           timer_status = excluded.timer_status,
           remaining_ms = excluded.remaining_ms,
           updated_mono_ms = excluded.updated_mono_ms`
      )
      .run(
        params.quizId,
        params.questionId,
        params.timerStatus,
        Math.max(0, Math.floor(params.remainingMs)),
        params.updatedMonoMs
      );
  }

  public getEventsForQuiz(quizId: string, afterSeq = 0): QuizDomainEventEnvelope[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM quiz_events WHERE quiz_id = ? AND seq > ? ORDER BY seq ASC`
      )
      .all(quizId, afterSeq) as Array<Record<string, any>>;

    return rows.map((r) => ({
      eventId: String(r.event_id),
      quizId: String(r.quiz_id),
      seq: Number(r.seq),
      eventType: r.event_type as QuizEventType,
      schemaVersion: 1 as const,
      occurredAtIso: String(r.occurred_at_iso),
      monotonicMs: Number(r.monotonic_ms),
      actorRole: r.actor_role,
      actorName: String(r.actor_name),
      deviceId: String(r.device_id),
      commandId: String(r.command_id),
      correlationQuestionId: r.question_id ? String(r.question_id) : undefined,
      correlationRoundId: r.round_id ? String(r.round_id) : undefined,
      correlationTeamId: r.team_id ? String(r.team_id) : undefined,
      reason: r.reason ? String(r.reason) : undefined,
      payload: JSON.parse(String(r.payload_json)),
      summaryText: JSON.parse(String(r.summary_json)),
      prevHash: String(r.prev_hash),
      eventHash: String(r.event_hash),
    }));
  }

  public getHighestSeq(quizId: string): number {
    const row = this.db
      .prepare(`SELECT MAX(seq) as max_seq FROM quiz_events WHERE quiz_id = ?`)
      .get(quizId) as { max_seq: number | null } | undefined;
    return row?.max_seq ?? 0;
  }

  public deletePracticeQuiz(quizId: string): void {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const quizRow = this.db
        .prepare(`SELECT quiz_type FROM quizzes WHERE id = ?`)
        .get(quizId) as { quiz_type: string } | undefined;
      if (!quizRow || quizRow.quiz_type !== 'PRACTICE') {
        throw new Error('Only PRACTICE quizzes can be hard-deleted (FR-PR-002).');
      }
      this.db.prepare(`UPDATE quizzes SET status = 'DELETING' WHERE id = ?`).run(quizId);
      this.db.prepare(`DELETE FROM quiz_events WHERE quiz_id = ?`).run(quizId);
      this.db.prepare(`DELETE FROM quiz_state_snapshots WHERE quiz_id = ?`).run(quizId);
      this.db.prepare(`DELETE FROM timer_checkpoint WHERE quiz_id = ?`).run(quizId);
      this.db.prepare(`DELETE FROM quizzes WHERE id = ?`).run(quizId);
      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public verifyQuizIntegrity(quizId: string): { valid: boolean; brokenAtSeq?: number; reason?: string } {
    const events = this.getEventsForQuiz(quizId, 0);
    return verifyEventHashChain(events);
  }

  public rawExecute(sql: string): void {
    this.db.exec(sql);
  }

  public getRawDatabase(): DatabaseSyncType {
    return this.db;
  }

  public simulateAbruptCrashClose(): void {
    if (this.isOpen) {
      this.db.close();
      this.isOpen = false;
    }
  }

  public close(): void {
    if (this.isOpen) {
      this.markCleanShutdown();
      this.db.close();
      this.isOpen = false;
    }
  }
}
