import { describe, it, expect } from 'vitest';
import {
  createInitialLiveQuizState,
  executeLiveCommand,
  projectPublicAudienceState,
  verifyEventHashChain,
  assertNoSecretLeak,
  SecretLeakSecurityError,
  segmentDevanagariGraphemes,
  selectNextTieBreakMethod,
} from '../src/index';

describe('[CRITICAL PATH 1B & 2B] Rapid-Fire Burst, Bounce Turn Pointer, Hash Chain Tamper, Secrecy Guard & Devanagari Segmenter (TC-U-004, TC-U-005, TC-U-008, TC-U-009)', () => {
  it('TC-U-004: advances primary turn pointer by 1 on new question regardless of bounces (FR-RD-001)', () => {
    let state = createInitialLiveQuizState({
      quizId: 'quiz-bounce',
      teamsInDrawOrder: ['T1', 'T2', 'T3', 'T4'],
      roundId: 'r1',
      bounceEnabled: true,
      maxBounces: 3,
      questions: [
        {
          quizQuestionId: 'q1',
          typeId: 'MCQ_SINGLE',
          isWager: false,
          category: 'GK',
          difficulty: 'Easy',
          tags: [],
          config: {
            prompt: { en: 'Q1' },
            options: [{ id: 'A' }, { id: 'B' }],
            correctOptionId: 'B',
          },
        },
        {
          quizQuestionId: 'q2',
          typeId: 'MCQ_SINGLE',
          isWager: false,
          category: 'GK',
          difficulty: 'Easy',
          tags: [],
          config: {
            prompt: { en: 'Q2' },
            options: [{ id: 'A' }, { id: 'B' }],
            correctOptionId: 'A',
          },
        },
      ],
    });

    // Q1 starts assigned to T1
    state = executeLiveCommand(state, {
      commandId: 'c1',
      quizId: 'quiz-bounce',
      expectedSeq: state.lastSeq,
      commandType: 'ShowQuestion',
      payload: { quizQuestionId: 'q1' },
    }).nextState;
    expect(state.activeQuestion?.assignedTeamId).toBe('T1');

    // T1 answers wrong -> bounce to T2 -> T2 answers wrong -> bounce to T3 -> T3 answers right
    state = executeLiveCommand(state, {
      commandId: 'c2',
      quizId: 'quiz-bounce',
      expectedSeq: state.lastSeq,
      commandType: 'SelectProvisionalAnswer',
      payload: { quizQuestionId: 'q1', response: { selectedOptionId: 'A' } },
    }).nextState;
    state = executeLiveCommand(state, {
      commandId: 'c3',
      quizId: 'quiz-bounce',
      expectedSeq: state.lastSeq,
      commandType: 'ConfirmAndRevealAnswer',
      payload: { quizQuestionId: 'q1' },
    }).nextState;
    state = executeLiveCommand(state, {
      commandId: 'c4',
      quizId: 'quiz-bounce',
      expectedSeq: state.lastSeq,
      commandType: 'TriggerBounceOrReopen',
      payload: { quizQuestionId: 'q1' },
    }).nextState;
    expect(state.activeQuestion?.assignedTeamId).toBe('T2');

    // Close Q1 -> Q2 MUST be assigned to T2 (turn pointer advanced by 1 from T1 -> T2, despite bounce!)
    state = executeLiveCommand(state, {
      commandId: 'c5',
      quizId: 'quiz-bounce',
      expectedSeq: state.lastSeq,
      commandType: 'SelectProvisionalAnswer',
      payload: { quizQuestionId: 'q1', response: { selectedOptionId: 'B' } },
    }).nextState;
    state = executeLiveCommand(state, {
      commandId: 'c6',
      quizId: 'quiz-bounce',
      expectedSeq: state.lastSeq,
      commandType: 'ConfirmAndRevealAnswer',
      payload: { quizQuestionId: 'q1' },
    }).nextState;
    state = executeLiveCommand(state, {
      commandId: 'c7',
      quizId: 'quiz-bounce',
      expectedSeq: state.lastSeq,
      commandType: 'CloseQuestion',
      payload: { quizQuestionId: 'q1' },
    }).nextState;

    state = executeLiveCommand(state, {
      commandId: 'c8',
      quizId: 'quiz-bounce',
      expectedSeq: state.lastSeq,
      commandType: 'ShowQuestion',
      payload: { quizQuestionId: 'q2' },
    }).nextState;
    expect(state.activeQuestion?.assignedTeamId).toBe('T2');
  });

  it('TC-U-005: executes Rapid-Fire burst with Pass cycling, mid-burst Undo without rewinding live burst clock, and lump-sum score (EARS-F-010)', () => {
    let state = createInitialLiveQuizState({
      quizId: 'quiz-rf',
      teamsInDrawOrder: ['T1', 'T2'],
      roundId: 'r-rf',
      questions: [
        {
          quizQuestionId: 'rf-1',
          typeId: 'RAPID_FIRE',
          isWager: false,
          category: 'Speed',
          difficulty: 'Medium',
          tags: [],
          config: {
            burstDurationSec: 60,
            pointsPerItemPts: 10,
            negativePerItemPts: 0,
            cyclePassedItems: true,
            items: [
              { id: 'i1', prompt: { en: '1' } },
              { id: 'i2', prompt: { en: '2' } },
              { id: 'i3', prompt: { en: '3' } },
            ],
          },
        },
      ],
    });

    state = executeLiveCommand(state, {
      commandId: 'rf-start',
      quizId: 'quiz-rf',
      expectedSeq: state.lastSeq,
      commandType: 'StartRapidFireBurst',
      payload: { quizQuestionId: 'rf-1', teamId: 'T1' },
    }).nextState;

    // Item 0: CORRECT at 52s left
    state = executeLiveCommand(state, {
      commandId: 'rf-i0',
      quizId: 'quiz-rf',
      expectedSeq: state.lastSeq,
      commandType: 'RecordRapidFireItem',
      payload: { itemIndex: 0, status: 'CORRECT', remainingMs: 52_000 },
    }).nextState;

    // Item 1: PASSED at 48s left -> cycles to end of queue!
    state = executeLiveCommand(state, {
      commandId: 'rf-i1',
      quizId: 'quiz-rf',
      expectedSeq: state.lastSeq,
      commandType: 'RecordRapidFireItem',
      payload: { itemIndex: 1, status: 'PASSED', remainingMs: 48_000 },
    }).nextState;
    expect(state.activeQuestion?.rapidFireState?.queueItemIndices).toEqual([2, 1]);

    // Item 2: Accidentally marked WRONG at 40s left
    state = executeLiveCommand(state, {
      commandId: 'rf-i2-wrong',
      quizId: 'quiz-rf',
      expectedSeq: state.lastSeq,
      commandType: 'RecordRapidFireItem',
      payload: { itemIndex: 2, status: 'WRONG', remainingMs: 40_000 },
    }).nextState;

    // Undo Item 2 mark -> Item 2 returns to front of queue, AND burst clock stays at 40,000ms (does NOT rewind to 48,000ms!)
    state = executeLiveCommand(state, {
      commandId: 'rf-undo',
      quizId: 'quiz-rf',
      expectedSeq: state.lastSeq,
      commandType: 'UndoLastAction',
      payload: {},
    }).nextState;
    expect(state.activeQuestion?.rapidFireState?.queueItemIndices).toEqual([2, 1]);
    expect(state.activeQuestion?.rapidFireState?.remainingMs).toBe(40_000);

    // Mark Item 2 CORRECT and cycled Item 1 CORRECT, then complete burst
    state = executeLiveCommand(state, {
      commandId: 'rf-i2-right',
      quizId: 'quiz-rf',
      expectedSeq: state.lastSeq,
      commandType: 'RecordRapidFireItem',
      payload: { itemIndex: 2, status: 'CORRECT', remainingMs: 35_000 },
    }).nextState;
    state = executeLiveCommand(state, {
      commandId: 'rf-i1-right',
      quizId: 'quiz-rf',
      expectedSeq: state.lastSeq,
      commandType: 'RecordRapidFireItem',
      payload: { itemIndex: 1, status: 'CORRECT', remainingMs: 25_000 },
    }).nextState;

    // Score is still 0 until burst completes
    expect(state.teamScoresHalf['T1']).toBe(0);

    state = executeLiveCommand(state, {
      commandId: 'rf-complete',
      quizId: 'quiz-rf',
      expectedSeq: state.lastSeq,
      commandType: 'CompleteRapidFireBurst',
      payload: { quizQuestionId: 'rf-1' },
    }).nextState;
    // 3 items * 10 pts = 30 pts = 60 half-points
    expect(state.teamScoresHalf['T1']).toBe(60);
  });

  it('TC-U-008: detects 1-bit event payload tampering in SHA-256 hash chain and blocks secret leaks (AC-07, AC-08, AC-09)', () => {
    let state = createInitialLiveQuizState({
      quizId: 'quiz-sec',
      teamsInDrawOrder: ['T1', 'T2'],
      roundId: 'r1',
      questions: [
        {
          quizQuestionId: 'q-sec',
          typeId: 'MCQ_SINGLE',
          isWager: false,
          category: 'TopSecretCat',
          difficulty: 'ExtremeDiff',
          tags: ['hidden-tag'],
          config: {
            prompt: { en: 'Capital?' },
            options: [{ id: 'opt1' }, { id: 'opt2' }],
            correctOptionId: 'opt2',
            explanation: { en: 'Confidential explanation text' },
          },
        },
      ],
    });

    state = executeLiveCommand(state, {
      commandId: 's1',
      quizId: 'quiz-sec',
      expectedSeq: 0,
      commandType: 'ShowQuestion',
      payload: { quizQuestionId: 'q-sec' },
    }).nextState;

    expect(verifyEventHashChain(state.events).valid).toBe(true);

    // Tamper with event 1 payload
    const tamperedEvents = JSON.parse(JSON.stringify(state.events));
    tamperedEvents[0].payload.quizQuestionId = 'q-tampered';
    const check = verifyEventHashChain(tamperedEvents);
    expect(check.valid).toBe(false);
    expect(check.brokenAtSeq).toBe(1);

    // Verify assertNoSecretLeak throws if a broken projection leaks correctOptionId before REVEALED
    const pub = projectPublicAudienceState(state);
    (pub.activeQuestionStage!.stagePayload as any).correctOptionId = 'opt2';
    expect(() => assertNoSecretLeak(pub, state.questionsById['q-sec'])).toThrow(
      SecretLeakSecurityError
    );
  });

  it('TC-U-009 & EC-13: segments Marathi Devanagari aksharas without breaking conjuncts/matras and falls back when Sudden Death reserve pool is empty', () => {
    const graphemes = segmentDevanagariGraphemes('महाराष्ट्र विद्या मंदिर');
    expect(graphemes).toEqual([
      'म',
      'हा',
      'रा',
      'ष्ट्र',
      ' ',
      'वि',
      'द्या',
      ' ',
      'मं',
      'दि',
      'र',
    ]);

    // EC-13: Sudden death configured first, but reserveQuestionCountAvailable = 0 -> falls back to CLOSEST_NUMBER
    const fallback = selectNextTieBreakMethod({
      tiedTeamIds: ['T2', 'T3'],
      configuredOrder: ['SUDDEN_DEATH', 'CLOSEST_NUMBER', 'CONDUCTOR_DECISION'],
      reserveQuestionCountAvailable: 0,
      hasClosestNumberQuestionAvailable: true,
    });
    expect(fallback.selectedMethod).toBe('CLOSEST_NUMBER');
  });
});
