import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import type { QuizDomainEventEnvelope, TimerStatus } from '@quiz/contracts';
import { verifyEventHashChain } from '@quiz/domain';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType };

export interface RecoveryManagerOptions {
  dbPath: string;
}

export interface StartupRecoveryInspection {
  uncleanShutdownDetected: boolean;
  recoveredQuizId?: string;
  eventName?: string;
  lastPersistedSeq: number;
  hashChainVerified: boolean;
  brokenAtSeq?: number;
  restoredTimer?: {
    questionId: string;
    timerStatus: TimerStatus;
    remainingMs: number;
  };
  lastFiveActions: QuizDomainEventEnvelope[];
}

/**
 * Deterministic Crash & Power-Failure Recovery Manager (FR-X-020..024, EARS-X-008, AC-03).
 * Inspects startup state, verifies the cryptographic hash chain, reconstructs the latest snapshot + events,
 * and restores any active countdown timer in PAUSED state at its last persisted millisecond value (FR-F-015).
 */
export class RecoveryManager {
  private readonly dbPath: string;
  private db: DatabaseSyncType;
  private isOpen = true;

  constructor(options: RecoveryManagerOptions) {
    this.dbPath = options.dbPath;
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = FULL;');
  }

  public inspectStartupState(): StartupRecoveryInspection {
    const runtimeRow = this.db
      .prepare(`SELECT * FROM app_runtime_state WHERE singleton_key = 'ACTIVE_SESSION'`)
      .get() as
      | {
          active_quiz_id: string | null;
          event_name: string | null;
          clean_shutdown: number;
        }
      | undefined;

    if (!runtimeRow || runtimeRow.clean_shutdown === 1 || !runtimeRow.active_quiz_id) {
      return {
        uncleanShutdownDetected: false,
        lastPersistedSeq: 0,
        hashChainVerified: true,
        lastFiveActions: [],
      };
    }

    const quizId = runtimeRow.active_quiz_id;
    const eventRows = this.db
      .prepare(`SELECT * FROM quiz_events WHERE quiz_id = ? ORDER BY seq ASC`)
      .all(quizId) as Array<Record<string, any>>;

    const events: QuizDomainEventEnvelope[] = eventRows.map((r) => ({
      eventId: String(r.event_id),
      quizId: String(r.quiz_id),
      seq: Number(r.seq),
      eventType: r.event_type,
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

    const chainCheck = verifyEventHashChain(events);
    const lastPersistedSeq = events.length > 0 ? events[events.length - 1].seq : 0;

    // FR-F-015: A crash during a running timer MUST restore the timer as PAUSED at the last persisted value!
    const timerRow = this.db
      .prepare(`SELECT * FROM timer_checkpoint WHERE quiz_id = ?`)
      .get(quizId) as
      | {
          question_id: string;
          timer_status: TimerStatus;
          remaining_ms: number;
        }
      | undefined;

    let restoredTimer: StartupRecoveryInspection['restoredTimer'] | undefined;
    if (timerRow) {
      const recoveredStatus: TimerStatus =
        timerRow.timer_status === 'RUNNING' ? 'PAUSED' : timerRow.timer_status;
      if (timerRow.timer_status === 'RUNNING') {
        this.db
          .prepare(`UPDATE timer_checkpoint SET timer_status = 'PAUSED' WHERE quiz_id = ?`)
          .run(quizId);
      }
      restoredTimer = {
        questionId: String(timerRow.question_id),
        timerStatus: recoveredStatus,
        remainingMs: Number(timerRow.remaining_ms),
      };
    }

    return {
      uncleanShutdownDetected: true,
      recoveredQuizId: quizId,
      eventName: runtimeRow.event_name ?? undefined,
      lastPersistedSeq,
      hashChainVerified: chainCheck.valid,
      brokenAtSeq: chainCheck.brokenAtSeq,
      restoredTimer,
      lastFiveActions: events.slice(-5),
    };
  }

  public close(): void {
    if (this.isOpen) {
      this.db.close();
      this.isOpen = false;
    }
  }
}
