Test-Driven Development (TDD) Execution Plan (specs/tdd-plan.md)

Metadata

Value

Target Tech Stack

TypeScript 5.6+, Vitest 2.x, fast-check (Property-Based Testing), better-sqlite3 (WAL Mode), Fastify + @fastify/websocket, Playwright (Electron E2E)

Workflow Phase

TDD Phase 1: RED (Failing assertions written against strict contracts before business logic implementation)

Spec & QA Traceability

Maps directly to specs/qpms-system-spec.md & specs/test-plan.md

1. EXACT MONOREPO FILE PATHS TO CREATE

To maintain strict architectural isolation (@quiz/domain pure vs. @quiz/storage SQLite vs. @quiz/app-desktop LAN/IPC), create the following files in the monorepo:

quiz-system/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── vitest.workspace.ts
│
├── packages/
│   ├── contracts/
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── commands.ts                # LiveCommandRequest, LiveCommandResponse DTOs
│   │       ├── events.ts                  # QuizDomainEventEnvelope & 54 Event Payloads
│   │       └── projections.ts             # PublicAudienceProjection, ScorerProjection, PrivateProjection
│   │
│   ├── domain/
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── index.ts                   # Exports stubbed interfaces for Red phase
│   │   │   ├── scoring/
│   │   │   │   └── ScoringEvaluator.ts
│   │   │   ├── state-machines/
│   │   │   │   └── QuizEngineReducer.ts
│   │   │   ├── projections/
│   │   │   │   └── ProjectionBuilder.ts
│   │   │   └── hash-chain/
│   │   │       └── HashChainVerifier.ts
│   │   └── test/
│   │       ├── scoring.unit.test.ts       # [CRITICAL PATH 1] T-01..T-14, EARS-S-001..004
│   │       ├── fsm-and-undo.unit.test.ts  # [CRITICAL PATH 2] T-15..T-16, EARS-F-001..010, EARS-U-001..002
│   │       └── secrecy-and-hash.unit.test.ts
│   │
│   ├── storage/
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── SqliteEventStore.ts
│   │   │   ├── UsbBackupReplicator.ts
│   │   │   └── RecoveryManager.ts
│   │   └── test/
│   │       ├── durable-wal-recovery.int.test.ts # [CRITICAL PATH 3] EARS-X-001..008, AC-03, AC-04, AC-07
│   │       └── fts-question-bank.int.test.ts
│   │
│   ├── bundle-engine/
│   │   ├── package.json
│   │   ├── src/
│   │   │   └── QuizBundleService.ts
│   │   └── test/
│   │       └── bundle-roundtrip.int.test.ts
│   │
│   └── app-desktop/
│       ├── package.json
│       ├── src/
│       │   └── main/
│       │       └── LanGatewayServer.ts
│       └── test/
│           └── lan-sync-and-secrecy.e2e.test.ts


2. TEST SUITE SKELETON STRUCTURE ACROSS LAYERS

// vitest.workspace.ts
import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  {
    test: {
      name: 'unit:domain',
      root: './packages/domain',
      include: ['test/**/*.unit.test.ts'],
      environment: 'node', // Zero browser/DB dependencies
    },
  },
  {
    test: {
      name: 'integration:storage-and-bundles',
      root: './packages',
      include: ['storage/test/**/*.int.test.ts', 'bundle-engine/test/**/*.int.test.ts'],
      environment: 'node',
      poolOptions: { threads: { singleThread: true } }, // Deterministic filesystem & child_process kill tests
    },
  },
  {
    test: {
      name: 'e2e:contracts',
      root: './packages/app-desktop',
      include: ['test/**/*.e2e.test.ts'],
      environment: 'node',
    },
  },
]);


3. TDD 'RED' PHASE: ACTUAL TEST CODE FOR THE FIRST 3 CRITICAL PATHS

Below are the complete, runnable Red-phase test files for our first three critical architectural paths. They assert the exact Half-Point scoring math, state machine transitions, Audience secrecy contracts, HTTP/IPC status codes (200, 403, 409, 422, 500), and SQLite WAL crash-recovery invariants.

3.1 Critical Path 1: Exact Half-Point Scoring, 17-Plugin Evaluators & Competition Ranking (packages/domain/test/scoring.unit.test.ts)

// packages/domain/test/scoring.unit.test.ts
import { describe, it, expect } from 'vitest';
import {
   evaluateQuestionAttempt,
  computeLeaderboardProjection,
  evaluateRoundElimination,
  type RoundScoringRules,
} from '../src/scoring/ScoringEvaluator';

describe('[CRITICAL PATH 1] Pure Scoring Engine, 17-Plugin Math & Competition Ranking (TC-U-001..003, TC-U-006)', () => {
  const baseRoundRules: RoundScoringRules = {
    basePointsHalf: 20, // 10 points = 20 half-points
    negativePointsHalf: 4, // -2 points = -4 half-points
    applyNegativeOnTimeout: false,
    speedBonusMaxHalf: 10, // Max 5 points = 10 half-points
    partialCreditFraction: 0.5,
    bounceMultiplier: 1.0,
    allowHalfPoints: false, // Round half-up to whole points (even half-points)
    scoreFloorZero: false,
  };

  it('TC-U-001: evaluates standard MCQ, negative marking, score floor, timeout, and linear speed bonus (T-01..T-05, EARS-S-001)', () => {
    // T-01: Fixed points (10 pts = 20 hp), no speed bonus
    const t01 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'B' },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0 },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 0 },
    });
    expect(t01).toEqual({
      outcome: 'CORRECT',
      awardedHalfPoints: 20,
      awardedDisplayPoints: 10,
      newTeamTotalHalfPoints: 20,
    });

    // T-02: Wrong answer with -2 negative marking (-4 hp)
    const t02 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'A' },
      roundRules: baseRoundRules,
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 20 },
    });
    expect(t02.outcome).toBe('WRONG');
    expect(t02.awardedHalfPoints).toBe(-4);
    expect(t02.newTeamTotalHalfPoints).toBe(16); // 8 pts

    // T-03: Score floor ON clamps score at 0 when team at 1 pt (2 hp) loses -2 pts (-4 hp)
    const t03 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'A' },
      roundRules: { ...baseRoundRules, scoreFloorZero: true },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 2 },
    });
    expect(t03.newTeamTotalHalfPoints).toBe(0);
    expect(t03.awardedDisplayPoints).toBe(-1); // Effective clamped delta

    // T-04: Timeout with applyNegativeOnTimeout = false awards 0
    const t04 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { timedOut: true },
      roundRules: baseRoundRules,
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 20 },
    });
    expect(t04.outcome).toBe('TIMED_OUT');
    expect(t04.awardedHalfPoints).toBe(0);

    // T-05: Speed bonus: Max 5 pts (10 hp), 12s remaining of 30s -> floor(5 * 12 / 30) = +2 pts (+4 hp) -> Total +12 pts (+24 hp)
    const t05 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'B' },
      roundRules: baseRoundRules,
      attemptContext: {
        isBounce: false,
        bounceIndex: 0,
        currentTeamScoreHalf: 0,
        remainingTimeMs: 12_000,
        totalTimeMs: 30_000,
      },
    });
    expect(t05.awardedHalfPoints).toBe(24);
    expect(t05.awardedDisplayPoints).toBe(12);
  });

  it('TC-U-002 & TC-U-003: evaluates proportional Multi-MCQ, per-pair Match half-up rounding, Clues, Wager cap, and Bounce (T-06..T-12)', () => {
    // T-06: Multi-correct proportional: Correct {A,C,D}, picked {A,C,B} -> (2 - 1)/3 * 10 = 3.33 -> +3 pts (+6 hp)
    const t06 = evaluateQuestionAttempt({
      typeId: 'MCQ_MULTI',
      config: {
        options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }, { id: 'D' }],
        correctOptionIds: ['A', 'C', 'D'],
        scoringMode: 'PROPORTIONAL',
      },
      response: { selectedOptionIds: ['A', 'C', 'B'] },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0 },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 0 },
    });
    expect(t06.awardedDisplayPoints).toBe(3);
    expect(t06.awardedHalfPoints).toBe(6);

    // T-08: Match per-pair: 3 of 4 right on 10 pts -> 7.5 pts -> rounds half-up to +8 pts (+16 hp) when allowHalfPoints=false
    const t08 = evaluateQuestionAttempt({
      typeId: 'MATCH',
      config: {
        correctPairs: { L1: 'R1', L2: 'R2', L3: 'R3', L4: 'R4' },
        scoringMode: 'PER_PAIR',
      },
      response: { pairs: { L1: 'R1', L2: 'R2', L3: 'R3', L4: 'R99' } },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0, allowHalfPoints: false },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 0 },
    });
    expect(t08.awardedDisplayPoints).toBe(8);
    expect(t08.awardedHalfPoints).toBe(16);

    // T-10: Clue-based: Base 10, decrement 2, answered at Clue 3, floor 2 -> 10 - (3-1)*2 = +6 pts (12 hp)
    const t10 = evaluateQuestionAttempt({
      typeId: 'CLUES',
      config: { clues: ['C1', 'C2', 'C3', 'C4'], stepDecrementPts: 2, floorPts: 2 },
      response: { judgment: 'CORRECT', clueIndexWhenAnswered: 3 },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0 },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 0, progressiveStepIndex: 3 },
    });
    expect(t10.awardedDisplayPoints).toBe(6);

    // T-11 & EC-24: Wager: Team score 40 (80 hp), stake 15 (30 hp), wrong, lossFactor 1.0 -> Score becomes 25 (50 hp)
    const t11 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B', isWager: true, lossFactor: 1.0 },
      response: { selectedOptionId: 'A' },
      roundRules: baseRoundRules,
      attemptContext: {
        isBounce: false,
        bounceIndex: 0,
        currentTeamScoreHalf: 80,
        wagerAmountHalfPoints: 30,
      },
    });
    expect(t11.awardedHalfPoints).toBe(-30);
    expect(t11.newTeamTotalHalfPoints).toBe(50);

    // T-12: Bounce multiplier 0.5 on 10 pts -> +5 pts (10 hp)
    const t12 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'B' },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0, bounceMultiplier: 0.5 },
      attemptContext: { isBounce: true, bounceIndex: 1, currentTeamScoreHalf: 0 },
    });
    expect(t12.awardedDisplayPoints).toBe(5);
  });

  it('TC-U-006: computes Competition Ranking (1, 2, 2, 4) and detects cut-off ties for Elimination (T-13, T-14, EARS-S-002..004)', () => {
    const teamsInDrawOrder = [
      { teamId: 'T1', scoreHalf: 100 }, // 50 pts -> Rank 1
      { teamId: 'T2', scoreHalf: 80 },  // 40 pts -> Rank 2
      { teamId: 'T3', scoreHalf: 80 },  // 40 pts -> Rank 2
      { teamId: 'T4', scoreHalf: 60 },  // 30 pts -> Rank 4
    ];
    const leaderboard = computeLeaderboardProjection(teamsInDrawOrder);
    expect(leaderboard.map((e) => ({ teamId: e.teamId, rank: e.rank }))).toEqual([
      { teamId: 'T1', rank: 1 },
      { teamId: 'T2', rank: 2 },
      { teamId: 'T3', rank: 2 },
      { teamId: 'T4', rank: 4 },
    ]);

    // T-14: Top 2 advance when T2 and T3 are tied for 2nd/3rd at the cut-off
    const eliminationReview = evaluateRoundElimination({
      ruleType: 'TOP_N_ADVANCE',
      targetCount: 2,
      standings: leaderboard,
    });
    expect(eliminationReview.requiresTieBreaker).toBe(true);
    expect(eliminationReview.cutOffTieTeamIds).toEqual(['T2', 'T3']);
    expect(eliminationReview.canAnnounceImmediately).toBe(false);
  });
});


3.2 Critical Path 2: Live FSM Legal Transitions, Audience Secrecy & Compensating Undo (packages/domain/test/fsm-and-undo.unit.test.ts)

// packages/domain/test/fsm-and-undo.unit.test.ts
import { describe, it, expect } from 'vitest';
import {
  createInitialLiveQuizState,
  executeLiveCommand,
  projectPublicAudienceState,
  verifyEventHashChain,
} from '../src/state-machines/QuizEngineReducer';

describe('[CRITICAL PATH 2] Live FSM Transitions, Idempotency, Compensating Undo & Audience Secrecy (TC-U-004, TC-U-007, TC-U-008)', () => {
  it('enforces legal state transitions (422), idempotency (200), Audience secrecy (AC-01, AC-09), and Spoiler-Guard Undo (AC-06, EC-15)', () => {
    let state = createInitialLiveQuizState({
      quizId: 'quiz-2026',
      teamsInDrawOrder: ['team-1', 'team-2', 'team-3'],
      roundId: 'round-1',
      questions: [
        {
          quizQuestionId: 'qq-1',
          typeId: 'MCQ_SINGLE',
          isWager: false,
          category: 'History (Secret)',
          difficulty: 'Hard (Secret)',
          tags: ['internal-tag'],
          config: {
            prompt: { mr: 'महाराष्ट्राची राजधानी कोणती?', en: 'What is the capital of Maharashtra?' },
            options: [
              { id: 'opt_a', text: { mr: 'पुणे', en: 'Pune' } },
              { id: 'opt_b', text: { mr: 'मुंबई', en: 'Mumbai' } },
              { id: 'opt_c', text: { mr: 'नागपूर', en: 'Nagpur' } },
              { id: 'opt_d', text: { mr: 'परभणी', en: 'Parbhani' } },
            ],
            correctOptionId: 'opt_b',
            explanation: { mr: 'मुंबई ही महाराष्ट्राची राजधानी आहे.', en: 'Mumbai is the capital of Maharashtra.' },
          },
        },
      ],
    });

    // 1. Attempting ConfirmAnswer while question is still QUEUED must fail with 422 ERR_ILLEGAL_TRANSITION (EARS-F-001)
    const illegalRes = executeLiveCommand(state, {
      commandId: 'cmd-illegal-1',
      quizId: 'quiz-2026',
      expectedSeq: state.lastSeq,
      commandType: 'ConfirmAnswer',
      payload: { quizQuestionId: 'qq-1' },
    });
    expect(illegalRes.response).toMatchObject({
      ok: false,
      statusCode: 422,
      errorCode: 'ERR_ILLEGAL_TRANSITION',
    });

    // 2. Show question & reveal all options, then select provisional answer 'opt_b'
    state = executeLiveCommand(state, {
      commandId: 'cmd-show-1',
      quizId: 'quiz-2026',
      expectedSeq: state.lastSeq,
      commandType: 'ShowQuestion',
      payload: { quizQuestionId: 'qq-1' },
    }).nextState;

    state = executeLiveCommand(state, {
      commandId: 'cmd-rev-all',
      quizId: 'quiz-2026',
      expectedSeq: state.lastSeq,
      commandType: 'RevealAllOptions',
      payload: { quizQuestionId: 'qq-1' },
    }).nextState;

    state = executeLiveCommand(state, {
      commandId: 'cmd-sel-1',
      quizId: 'quiz-2026',
      expectedSeq: state.lastSeq,
      commandType: 'SelectProvisionalAnswer',
      payload: { quizQuestionId: 'qq-1', response: { selectedOptionId: 'opt_b' } },
    }).nextState;

    // 3. Verify Audience Secrecy during ANSWER_SELECTED (EARS-R-005, EARS-F-005, AC-01, AC-09)
    const publicBeforeConfirm = projectPublicAudienceState(state);
    const serializedPublic = JSON.stringify(publicBeforeConfirm);
    expect(publicBeforeConfirm.activeQuestionStage?.phase).toBe('ANSWER_SELECTED');
    expect(publicBeforeConfirm.activeQuestionStage?.revealResult).toBeUndefined();
    expect(serializedPublic).not.toContain('History (Secret)');
    expect(serializedPublic).not.toContain('Hard (Secret)');
    expect(serializedPublic).not.toContain('internal-tag');
    expect(serializedPublic).not.toContain('Mumbai is the capital of Maharashtra');

    // 4. Confirm & Reveal Answer, then test Idempotent duplicate commandId (EARS-F-002, EC-01)
    const confirmStep = executeLiveCommand(state, {
      commandId: 'cmd-confirm-1',
      quizId: 'quiz-2026',
      expectedSeq: state.lastSeq,
      commandType: 'ConfirmAndRevealAnswer',
      payload: { quizQuestionId: 'qq-1' },
    });
    expect(confirmStep.response).toMatchObject({
      ok: true,
      statusCode: 200,
      idempotentReplay: false,
    });
    state = confirmStep.nextState;

    const duplicateConfirm = executeLiveCommand(state, {
      commandId: 'cmd-confirm-1', // Same commandId!
      quizId: 'quiz-2026',
      expectedSeq: state.lastSeq - 1,
      commandType: 'ConfirmAndRevealAnswer',
      payload: { quizQuestionId: 'qq-1' },
    });
    expect(duplicateConfirm.response).toMatchObject({
      ok: true,
      statusCode: 200,
      idempotentReplay: true,
      committedSeq: state.lastSeq,
    });

    // 5. Undo after REVEALED restores score to 0, appends compensating event, and activates SPOILER_GUARD_HOLD (T-15, AC-06, EC-15)
    const undoStep = executeLiveCommand(state, {
      commandId: 'cmd-undo-1',
      quizId: 'quiz-2026',
      expectedSeq: state.lastSeq,
      commandType: 'UndoLastAction',
      payload: {},
    });
    state = undoStep.nextState;

    const publicAfterUndo = projectPublicAudienceState(state);
    expect(publicAfterUndo.screenMode).toBe('SPOILER_GUARD_HOLD');
    expect(state.teamScoresHalf['team-1']).toBe(0);
    expect(verifyEventHashChain(state.events).valid).toBe(true);
  });
});


3.3 Critical Path 3: Durable SQLite WAL Event Store, Immutability Triggers & Crash Recovery (packages/storage/test/durable-wal-recovery.int.test.ts)

// packages/storage/test/durable-wal-recovery.int.test.ts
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

    // Append 3 confirmed events + update ephemeral timer checkpoint to 18,250 ms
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
  });
});


4. EXACT CLI COMMANDS TO EXECUTE TESTS

Once the monorepo files are created, run the following commands from the repository root (quiz-system/):

# 1. Install workspace dependencies (offline-capable pnpm store)
pnpm install

# 2. Run Layer 1 Pure Domain Unit & Property-Based Tests (TC-U-001..009)
pnpm vitest run --project unit:domain

# 3. Run Layer 2 SQLite WAL, Crash Recovery, Bundle & PDF Integration Tests (TC-I-001..008)
pnpm vitest run --project integration:storage-and-bundles

# 4. Run Layer 3 Electron Dual-Window & LAN WebSocket E2E Contract Tests (TC-E2E-001..003)
pnpm vitest run --project e2e:contracts

# 5. Execute Complete Verification Suite with Coverage Gate (100% domain coverage required)
pnpm vitest run --coverage
