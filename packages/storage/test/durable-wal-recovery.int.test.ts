import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { SqliteEventStore } from '../src/SqliteEventStore';
import { UsbBackupReplicator } from '../src/UsbBackupReplicator';
import { RecoveryManager } from '../src/RecoveryManager';

describe('[CRITICAL PATH 3] SQLite WAL Durability, Immutability Triggers, Async USB Sync & Crash Recovery (TC-I-001..003)', () => {
  let tempDir: string;
  let primaryDbPath: string;
  let usbBackupDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qpms-wal-test-'));
    primaryDbPath = path.join(tempDir, 'host-primary.sqlite');
    usbBackupDir = path.join(tempDir, 'usb-backup');
    fs.mkdirSync(usbBackupDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('TC-I-001 & TC-I-003: enforces PRAGMA synchronous=FULL, blocks UPDATE/DELETE on quiz_events (AC-07), and recovers paused timer after unclean crash (AC-03)', async () => {
    const store = new SqliteEventStore({ dbPath: primaryDbPath });
    store.initializeSchema();

    // Verify WAL and synchronous=FULL pragmas are active (EARS-X-001)
    expect(store.getPragma('journal_mode')).toBe('wal');
    expect(store.getPragma('synchronous')).toBe(2); // 2 === FULL in SQLite

    // Mark quiz live & unclean shutdown flag = 0
    store.beginLiveSession({ quizId: 'quiz-parbhani-2026', eventName: 'Annual GK Quiz 2026' });

    // Append 2 confirmed events + update ephemeral timer checkpoint to 18,250 ms
    store.appendCommittedEvent({
      quizId: 'quiz-parbhani-2026',
      seq: 1,
      eventId: 'evt-1',
      eventType: 'QuizWentLive',
      commandId: 'cmd-1',
      actorRole: 'CONDUCTOR',
      actorName: 'Rajan',
      deviceId: 'HOST_LOCAL',
      payload: { activeTeamIdsInDrawOrder: ['T1', 'T2'] },
      summary: { en: 'Quiz started live' },
    });

    store.appendCommittedEvent({
      quizId: 'quiz-parbhani-2026',
      seq: 2,
      eventId: 'evt-2',
      eventType: 'AttemptRevealedAndScored',
      commandId: 'cmd-2',
      actorRole: 'CONDUCTOR',
      actorName: 'Rajan',
      deviceId: 'HOST_LOCAL',
      payload: { teamId: 'T1', outcome: 'CORRECT', deltaHalfPoints: 20 },
      summary: { en: 'Awarded +10 points to Team 1' },
    });

    store.updateTimerCheckpoint({
      quizId: 'quiz-parbhani-2026',
      questionId: 'qq-2',
      timerStatus: 'RUNNING',
      remainingMs: 18_250,
      updatedMonoMs: 500_000,
    });

    // AC-07: Attempting to mutate or delete any audit row must throw ERR_IMMUTABLE_LOG
    expect(() => store.rawExecute("UPDATE quiz_events SET payload_json = '{}' WHERE seq = 2")).toThrow(
      /ERR_IMMUTABLE_LOG/
    );
    expect(() => store.rawExecute('DELETE FROM quiz_events WHERE seq = 2')).toThrow(
      /ERR_IMMUTABLE_LOG/
    );

    // Simulate power loss (close connection without marking cleanShutdown = 1)
    store.simulateAbruptCrashClose();

    // Reboot RecoveryManager on the same DB file (EARS-X-008, AC-03)
    const recovery = new RecoveryManager({ dbPath: primaryDbPath });
    const status = recovery.inspectStartupState();

    expect(status.uncleanShutdownDetected).toBe(true);
    expect(status.recoveredQuizId).toBe('quiz-parbhani-2026');
    expect(status.lastPersistedSeq).toBe(2);
    expect(status.hashChainVerified).toBe(true);
    expect(status.restoredTimer).toEqual({
      questionId: 'qq-2',
      timerStatus: 'PAUSED', // Running timer MUST restore as PAUSED (FR-F-015)
      remainingMs: 18_250,
    });
    recovery.close();
  });

  it('TC-I-002: continues primary commits without stall when USB backup folder is removed and catches up on reconnect (AC-04, EC-06)', async () => {
    const store = new SqliteEventStore({ dbPath: primaryDbPath });
    store.initializeSchema();
    store.beginLiveSession({ quizId: 'quiz-usb-test', eventName: 'USB Resilience Test' });

    const replicator = new UsbBackupReplicator({
      primaryStore: store,
      backupDirPath: usbBackupDir,
    });

    // 1. Simulate unplugged USB drive by pointing replicator to an inaccessible path
    replicator.simulateDriveDisconnected(true);

    const startMs = performance.now();
    store.appendCommittedEvent({
      quizId: 'quiz-usb-test',
      seq: 1,
      eventId: 'evt-usb-1',
      eventType: 'QuestionShown',
      commandId: 'cmd-usb-1',
      actorRole: 'CONDUCTOR',
      actorName: 'Rajan',
      deviceId: 'HOST_LOCAL',
      payload: { quizQuestionId: 'qq-1' },
      summary: { en: 'Shown Question 1' },
    });
    const elapsedMs = performance.now() - startMs;

    // Primary commit must complete in < 50ms despite disconnected USB backup
    expect(elapsedMs).toBeLessThan(50);
    await replicator.flushPendingCycle();
    expect(replicator.getSyncHealthStatus()).toEqual({
      state: 'DISCONNECTED_ALERT',
      primarySeq: 1,
      backupSeq: 0,
    });

    // 2. Reconnect USB drive -> Replicator streams missing seq 1 and returns to SYNCED
    replicator.simulateDriveDisconnected(false);
    await replicator.flushPendingCycle();

    expect(replicator.getSyncHealthStatus()).toEqual({
      state: 'SYNCED',
      primarySeq: 1,
      backupSeq: 1,
    });
    store.close();
  });
});
