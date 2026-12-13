import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AudienceViewportShell,
  ConductorControlDispatcher,
  KBC_CLASSIC_TEMPLATE,
  QuestionStageDispatcher,
} from '../src/index';

describe('Overhaul Phase 1 & 2 UI Contracts (KBC LEDs, Non-Truncated Teams, Open-Ended Reveal, Time-Up Freeze)', () => {
  it('depletes KBC horizontal PRASHNA LEDs proportionally with timerRemainingMs / timerTotalDurationMs', () => {
    const baseStage: any = {
      quizQuestionId: 'Q_LED_1',
      typeId: 'MCQ_SINGLE',
      phase: 'SHOWN',
      prompt: { en: 'What is H2O?' },
      options: [
        { optionId: 'A', displayKey: 'A', label: { en: 'Water' } },
        { optionId: 'B', displayKey: 'B', label: { en: 'Oxygen' } },
      ],
    };

    const fullHtml = renderToStaticMarkup(
      <QuestionStageDispatcher
        stage={baseStage}
        stageTemplate={KBC_CLASSIC_TEMPLATE}
        timerRemainingMs={30000}
        timerTotalDurationMs={30000}
        language="en"
      />
    );
    expect(fullHtml).toContain('data-lit-dots="14"');

    const halfHtml = renderToStaticMarkup(
      <QuestionStageDispatcher
        stage={baseStage}
        stageTemplate={KBC_CLASSIC_TEMPLATE}
        timerRemainingMs={15000}
        timerTotalDurationMs={30000}
        language="en"
      />
    );
    expect(halfHtml).toContain('data-lit-dots="7"');

    const zeroHtml = renderToStaticMarkup(
      <QuestionStageDispatcher
        stage={baseStage}
        stageTemplate={KBC_CLASSIC_TEMPLATE}
        timerRemainingMs={0}
        timerTotalDurationMs={30000}
        language="en"
      />
    );
    expect(zeroHtml).toContain('data-lit-dots="0"');
  });

  it('renders full team names without ellipsis truncation on AudienceViewportShell', () => {
    const html = renderToStaticMarkup(
      <AudienceViewportShell
        stageTemplate={KBC_CLASSIC_TEMPLATE}
        activeTeamBadge="Table 2 • Team B — Bal Vidyamandir Shivneri House"
        timerRemainingMs={20000}
        timerTotalDurationMs={30000}
        language="en"
      >
        <div>Stage</div>
      </AudienceViewportShell>
    );
    expect(html).toContain('Table 2 • Team B — Bal Vidyamandir Shivneri House');
    expect(html).toContain('word-break:break-word');
  });

  it('renders Open-Ended side-by-side comparison (Team Answer vs Official Answer) and gates Did You Know strictly on reveal', () => {
    const hiddenFactHtml = renderToStaticMarkup(
      <QuestionStageDispatcher
        stage={{
          quizQuestionId: 'Q_OE_1',
          typeId: 'OPEN_ENDED',
          phase: 'SHOWN',
          prompt: { en: 'Who composed the Indian National Anthem?' },
          showDidYouKnow: true,
          revealedDidYouKnow: { en: 'First sung in 1911.' },
        }}
        language="en"
      />
    );
    expect(hiddenFactHtml).not.toContain('audience-did-you-know-banner');

    const revealedHtml = renderToStaticMarkup(
      <QuestionStageDispatcher
        stage={{
          quizQuestionId: 'Q_OE_1',
          typeId: 'OPEN_ENDED',
          phase: 'REVEALED',
          prompt: { en: 'Who composed the Indian National Anthem?' },
          revealedAnswerDisplay: { en: 'Rabindranath Tagore' },
          submittedTeamAnswerText: 'Bankim Chandra Chatterjee',
          submittedTeamOutcome: 'WRONG',
          showDidYouKnow: true,
          revealedDidYouKnow: { en: 'First sung in 1911 at the Calcutta session.' },
        }}
        language="en"
      />
    );
    expect(revealedHtml).toContain('revealed-open-ended-comparison');
    expect(revealedHtml).toContain('data-outcome="WRONG"');
    expect(revealedHtml).toContain('Bankim Chandra Chatterjee');
    expect(revealedHtml).toContain('Rabindranath Tagore');
    expect(revealedHtml).toContain('audience-did-you-know-banner');
    expect(revealedHtml).toContain('First sung in 1911');
  });

  it('freezes option buttons & Lock button on ConductorControlDispatcher when timer is EXPIRED', () => {
    const html = renderToStaticMarkup(
      <ConductorControlDispatcher
        projection={{
          quizId: 'Q1',
          seq: 1,
          privateCorrectAnswerDisplay: { en: 'Water' },
          privateHostClue: { en: 'Essential for life' },
          privateDidYouKnow: { en: 'Covers 71% of Earth.' },
          questionStage: {
            quizQuestionId: 'Q1',
            typeId: 'MCQ_SINGLE',
            phase: 'SHOWN',
            prompt: { en: 'What is H2O?' },
            options: [{ optionId: 'A', displayKey: 'A', label: { en: 'Water' } }],
            selectedOptionIds: ['A'],
          },
        }}
        language="en"
        isAutoEvaluated={true}
        isTimerExpired={true}
      />
    );
    expect(html).toContain('conductor-timeup-freeze-banner');
    expect(html).toContain('conductor-host-clue');
    expect(html).toContain('conductor-did-you-know');
    expect(html).toMatch(/data-testid="conductor-opt-btn-A"[^>]*disabled|disabled=""[^>]*data-testid="conductor-opt-btn-A"/);
    expect(html).toMatch(/data-testid="conductor-lock-btn"[^>]*disabled|disabled=""[^>]*data-testid="conductor-lock-btn"/);
  });
});
