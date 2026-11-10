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
