import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SqliteEventStore } from './SqliteEventStore';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType };

export type UsbSyncHealthState = 'SYNCED' | 'CATCHING_UP' | 'DISCONNECTED_ALERT';

export interface UsbSyncHealthStatus {
  state: UsbSyncHealthState;
  primarySeq: number;
  backupSeq: number;
  lastError?: string;
}

export interface UsbBackupReplicatorOptions {
  primaryStore: SqliteEventStore;
  backupDirPath: string;
}

/**
 * Asynchronous USB Backup Replicator (FR-F-013, EARS-X-003, AC-04, EC-06)
 * Streams newly committed quiz_events from primary SQLite store to a secondary
 * USB/SD folder replica without ever blocking the primary Host commit thread.
 */
export class UsbBackupReplicator {
  private readonly primaryStore: SqliteEventStore;
  private readonly backupDirPath: string;
  private readonly backupDbPath: string;
  private simulatedDisconnected = false;
  private backupSeq = 0;
  private state: UsbSyncHealthState = 'SYNCED';
  private lastError?: string;

  constructor(options: UsbBackupReplicatorOptions) {
    this.primaryStore = options.primaryStore;
    this.backupDirPath = options.backupDirPath;
    this.backupDbPath = path.join(this.backupDirPath, 'qpms-usb-replica.sqlite');
  }

  public simulateDriveDisconnected(disconnected: boolean): void {
    this.simulatedDisconnected = disconnected;
  }

  private getActivePrimarySeq(): { quizId: string | null; maxSeq: number } {
    const rawPrimary = this.primaryStore.getRawDatabase();
    const activeRow = rawPrimary
      .prepare(`SELECT active_quiz_id FROM app_runtime_state WHERE singleton_key = 'ACTIVE_SESSION'`)
      .get() as { active_quiz_id: string | null } | undefined;

    const quizId = activeRow?.active_quiz_id ?? null;
    if (!quizId) {
      return { quizId: null, maxSeq: 0 };
    }
    const maxSeq = this.primaryStore.getHighestSeq(quizId);
    return { quizId, maxSeq };
  }

  public async flushPendingCycle(): Promise<UsbSyncHealthStatus> {
    const { quizId, maxSeq: primarySeq } = this.getActivePrimarySeq();

    if (this.simulatedDisconnected || !fs.existsSync(this.backupDirPath)) {
      this.state = 'DISCONNECTED_ALERT';
      this.lastError = 'USB backup directory disconnected or unreachable';
      return {
        state: this.state,
        primarySeq,
        backupSeq: this.backupSeq,
      };
    }

    if (!quizId || primarySeq <= this.backupSeq) {
      this.state = 'SYNCED';
      this.lastError = undefined;
      return {
        state: this.state,
        primarySeq,
        backupSeq: this.backupSeq,
      };
    }

    try {
      const replicaDb = new DatabaseSync(this.backupDbPath);
      try {
        replicaDb.exec('PRAGMA journal_mode = WAL;');
        replicaDb.exec('PRAGMA synchronous = NORMAL;');
        const currentDir = path.dirname(fileURLToPath(import.meta.url));
        const schemaDdl = fs.readFileSync(path.join(currentDir, 'schema.sql'), 'utf8');
        replicaDb.exec(schemaDdl);

        // Ensure quiz header exists in replica
        const nowIso = new Date().toISOString();
        replicaDb
          .prepare(
            `INSERT INTO quizzes (id, event_id, name, quiz_type, status, settings_json, last_seq, created_at_iso, updated_at_iso)
             VALUES (?, 'evt-default', 'Replica Quiz', 'LIVE', 'LIVE_RUNNING', '{}', ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET last_seq = excluded.last_seq, updated_at_iso = excluded.updated_at_iso`
          )
          .run(quizId, primarySeq, nowIso, nowIso);

        // Fetch missing events from primary store
        const missingEvents = this.primaryStore.getEventsForQuiz(quizId, this.backupSeq);
        replicaDb.exec('BEGIN IMMEDIATE;');
        try {
          const insertStmt = replicaDb.prepare(
            `INSERT OR IGNORE INTO quiz_events (
              quiz_id, seq, event_id, event_type, schema_version,
              occurred_at_iso, monotonic_ms, actor_role, actor_name, device_id,
              command_id, question_id, round_id, team_id, reason,
              payload_json, summary_json, prev_hash, event_hash
            ) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          );

          for (const evt of missingEvents) {
            insertStmt.run(
              evt.quizId,
              evt.seq,
              evt.eventId,
              evt.eventType,
              evt.occurredAtIso,
              evt.monotonicMs,
              evt.actorRole,
              evt.actorName,
              evt.deviceId,
              evt.commandId,
              evt.correlationQuestionId ?? null,
              evt.correlationRoundId ?? null,
              evt.correlationTeamId ?? null,
              evt.reason ?? null,
              JSON.stringify(evt.payload),
              JSON.stringify(evt.summaryText),
              evt.prevHash,
              evt.eventHash
            );
            this.backupSeq = evt.seq;
          }
          replicaDb.exec('COMMIT;');
        } catch (err) {
          replicaDb.exec('ROLLBACK;');
          throw err;
        }
      } finally {
        replicaDb.close();
      }

      this.state = 'SYNCED';
      this.lastError = undefined;
      return {
        state: this.state,
        primarySeq,
        backupSeq: this.backupSeq,
      };
    } catch (err: any) {
      this.state = 'DISCONNECTED_ALERT';
      this.lastError = err?.message ?? 'USB replica write error';
      return {
        state: this.state,
        primarySeq,
        backupSeq: this.backupSeq,
      };
    }
  }

  public getSyncHealthStatus(): UsbSyncHealthStatus {
    const { maxSeq: primarySeq } = this.getActivePrimarySeq();
    return {
      state: this.state,
      primarySeq,
      backupSeq: this.backupSeq,
    };
  }
}
