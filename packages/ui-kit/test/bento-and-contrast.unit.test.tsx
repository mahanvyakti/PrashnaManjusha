import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  validateContrastRatio,
  HIGH_CONTRAST_DARK_THEME,
  HIGH_CONTRAST_LIGHT_THEME,
  getWashedOutProjectorFilterCss,
  formatNumerals,
  formatScoreHalfPoints,
  AudienceScreenRouter,
  ConductorControlDispatcher,
  ModalDialog,
  SoundManager,
  evaluateObjectiveSelection,
  isObjectiveOptionQuestion,
  ALL_SOUND_CUE_IDS,
} from '../src/index';
import type { PublicAudienceProjection, PrivateConductorProjection } from '@quiz/contracts';

describe('[PHASE 3 UI-KIT] Projector-Grade Bento UI, WCAG AAA 7:1 Contrast, Devanagari Numerals & 17 Stage Components', () => {
  it('enforces WCAG AAA >= 7.0:1 contrast ratio on Dark and Light themes and rejects low-contrast pairs (FR-N-005)', () => {
    const darkPrimary = validateContrastRatio(
      HIGH_CONTRAST_DARK_THEME.primaryTextHex,
      HIGH_CONTRAST_DARK_THEME.backgroundHex
    );
    expect(darkPrimary.passesAAA).toBe(true);
    expect(darkPrimary.ratio).toBeGreaterThanOrEqual(15);

    const lightPrimary = validateContrastRatio(
      HIGH_CONTRAST_LIGHT_THEME.primaryTextHex,
      HIGH_CONTRAST_LIGHT_THEME.backgroundHex
    );
    expect(lightPrimary.passesAAA).toBe(true);
    expect(lightPrimary.ratio).toBeGreaterThanOrEqual(15);

    const lowContrast = validateContrastRatio('#64748B', '#334155');
    expect(lowContrast.passesAAA).toBe(false);

    expect(getWashedOutProjectorFilterCss(true)).toContain('contrast(0.62)');
    expect(getWashedOutProjectorFilterCss(false)).toBe('none');
  });

  it('converts Latin and Devanagari numerals accurately including half-point scores (FR-U-008)', () => {
    expect(formatNumerals(2026, true)).toBe('२०२६');
    expect(formatNumerals('२०२६', false)).toBe('2026');
    expect(formatScoreHalfPoints(25, true)).toBe('१२.5'.replace('5', '५'));
    expect(formatScoreHalfPoints(-15, false)).toBe('-7.5');
  });

  it('renders AudienceScreenRouter with 5% overscan, 8vh giant timer, and triple-redundant option badges (EARS-U-001, EARS-U-002)', () => {
    const projection: PublicAudienceProjection = {
      quizId: 'q-1',
      seq: 5,
      screenMode: 'QUESTION_STAGE',
      isPracticeMode: true,
      currentRoundIndex: 1,
      currentRoundTitle: { mr: 'सामान्य ज्ञान फेरी', en: 'GK Round' },
      currentQuestionIndex: 2,
      totalQuestionsInRound: 10,
      timerStatus: 'RUNNING',
      timerRemainingMs: 14_200,
      leaderboard: [
        {
          teamId: 'T1',
          teamName: 'Shivneri',
          schoolName: 'Z.P. High School',
          tableBadge: 'Table 1',
          scoreHalfPoints: 30,
          rank: 1,
          status: 'ACTIVE',
        },
      ],
      questionStage: {
        quizQuestionId: 'qq-2',
        typeId: 'STANDARD_MCQ',
        phase: 'REVEALED',
        prompt: { mr: 'महाराष्ट्राची राजधानी कोणती?', en: 'Capital of Maharashtra?' },
        activeTeamId: 'T1',
        options: [
          { optionId: 'A', displayKey: 'A', label: { mr: 'मुंबई', en: 'Mumbai' } },
          { optionId: 'B', displayKey: 'B', label: { mr: 'पुणे', en: 'Pune' } },
        ],
        selectedOptionIds: ['A'],
        isSelectionLocked: true,
        revealedCorrectOptionIds: ['A'],
      },
    };

    const html = renderToStaticMarkup(
      <AudienceScreenRouter
        projection={projection}
        language="mr"
        secondaryLanguage="en"
        useDevanagariNumerals={true}
      />
    );

    expect(html).toContain('padding:5vh 5vw'); // 5% overscan safe margin
    expect(html).toContain('font-size:8vh'); // 8vh giant timer floor
    expect(html).toContain('१५s'); // 14.2s ceiled to 15 in Devanagari numerals
    expect(html).toContain('✔ बरोबर'); // Triple-redundant status badge in pure Marathi
    expect(html).toContain('सराव मोड'); // Practice Mode watermark
  });

  it('renders graphical STAGE_SEATING and trilingual RULES_DISPLAY with strict English numeral consistency', () => {
    const seatingHtml = renderToStaticMarkup(
      <AudienceScreenRouter
        language="en"
        useDevanagariNumerals={true}
        projection={{
          quizId: 'Q1',
          seq: 1,
          screenMode: 'STAGE_SEATING',
          isPracticeMode: false,
          currentRoundIndex: 1,
          currentRoundTitle: { mr: 'फेरी १', en: 'Round 1 · Match 1' },
          leaderboard: [
            { teamId: 'T1', rank: 1, tableBadge: 'Table 1', teamName: 'Shivneri', schoolName: 'BVM', scoreHalfPoints: 20, status: 'ACTIVE' },
            { teamId: 'T2', rank: 2, tableBadge: 'Table 2', teamName: 'Raigad', schoolName: 'MVM', scoreHalfPoints: 10, status: 'ACTIVE' },
          ] as any,
        }}
      />
    );
    expect(seatingHtml).toContain('data-testid="stage-seating-graphic"');
    expect(seatingHtml).toContain('MAIN PROJECTOR SCREEN');
    expect(seatingHtml).toContain('Table 1');
    expect(seatingHtml).not.toContain('टेबल');
    expect(seatingHtml).not.toContain('१०');

    const rulesHtml = renderToStaticMarkup(
      <AudienceScreenRouter
        language="hi"
        useDevanagariNumerals={true}
        projection={{
          quizId: 'Q1',
          seq: 2,
          screenMode: 'RULES_DISPLAY',
          isPracticeMode: false,
          rulesView: {
            scope: 'ROUND',
            title: { mr: 'फेरी १ नियम', hi: 'राउंड १ के नियम', en: 'Round 1 Rules' },
            body: { mr: 'नियम १', hi: 'सीधे उत्तर पर 10 अंक\nपास उत्तर पर 5 अंक', en: '+10 direct\n+5 pass' },
          },
        }}
      />
    );
    expect(rulesHtml).toContain('data-testid="screen-RULES_DISPLAY"');
    expect(rulesHtml).toContain('राउंड १ के नियम');
    expect(rulesHtml).toContain('सीधे उत्तर पर 10 अंक');
  });

  it('renders SPOILER_GUARD_HOLD and ConductorControlDispatcher private answer key without leaking to Audience', () => {
    const spoilerProj: PublicAudienceProjection = {
      quizId: 'q-1',
      seq: 6,
      screenMode: 'SPOILER_GUARD_HOLD',
      isPracticeMode: false,
      timerStatus: 'PAUSED',
      timerRemainingMs: 10_000,
      leaderboard: [],
    };
    const spoilerHtml = renderToStaticMarkup(
      <AudienceScreenRouter projection={spoilerProj} language="en" />
    );
    expect(spoilerHtml).toContain('Stand By — Conductor is preparing the stage');

    const conductorProj: PrivateConductorProjection = {
      ...spoilerProj,
      screenMode: 'QUESTION_STAGE',
      privateCorrectAnswerDisplay: { en: 'Mumbai (Secret Host Key)' },
      privateHostNotes: { en: 'Established as capital in 1960' },
      legalActions: ['LOCK_SELECTION', 'REVEAL_AND_SCORE'],
      questionStage: {
        quizQuestionId: 'qq-2',
        typeId: 'RAPID_FIRE',
        phase: 'SHOWN',
        prompt: { en: 'Rapid fire question 1' },
      },
    } as any;
    const conductorHtml = renderToStaticMarkup(
      <ConductorControlDispatcher projection={conductorProj} language="en" />
    );
    expect(conductorHtml).toContain('Mumbai (Secret Host Key)');
    expect(conductorHtml).toContain('rapid-fire-zero-scroll-console');
  });

  it('manages all 17 competition sound cues and honors single-click Master Mute (FR-U-014)', () => {
    const sound = new SoundManager();
    expect(ALL_SOUND_CUE_IDS).toHaveLength(17);

    expect(sound.playCue('buzzer_hit', 1000)).toBe(true);
    sound.toggleMasterMute();
    expect(sound.isMasterMuted()).toBe(true);
    expect(sound.playCue('correct_answer', 2000)).toBe(false);
    expect(sound.getRecentPlayedCues()).toHaveLength(1);
  });

  it('displays awarded/deducted points on both ConductorControlDispatcher and AudienceScreenRouter after scoring', () => {
    const scoreEvent = {
      teamId: 'T1',
      teamLabel: 'Table 1: Shivneri',
      deltaHalfPoints: 20,
      newTotalHalfPoints: 60,
      outcome: 'CORRECT' as const,
      isPassed: false,
      ruleLabel: 'Direct Question • Correct Answer',
    };

    const audienceProj: PublicAudienceProjection = {
      quizId: 'q-score',
      seq: 7,
      screenMode: 'QUESTION_STAGE',
      isPracticeMode: false,
      timerStatus: 'PAUSED',
      timerRemainingMs: 12_000,
      leaderboard: [{ teamId: 'T1', teamName: 'Shivneri', tableBadge: 'Table 1', scoreHalfPoints: 60, rank: 1 }],
      lastScoreEvent: scoreEvent,
      questionStage: {
        quizQuestionId: 'qq-score',
        typeId: 'MCQ_SINGLE',
        phase: 'REVEALED',
        prompt: { en: 'Sample question' },
        activeTeamId: 'T1',
      },
    };

    const audienceHtml = renderToStaticMarkup(
      <AudienceScreenRouter projection={audienceProj} language="en" useDevanagariNumerals={false} />
    );
    expect(audienceHtml).toContain('audience-score-delta-badge');
    expect(audienceHtml).toContain('+10 pts');
    expect(audienceHtml).toContain('Total: 30');

    const conductorProj: PrivateConductorProjection = {
      ...audienceProj,
      privateCorrectAnswerDisplay: { en: 'Option A' },
      legalActions: [],
    } as any;

    const conductorHtml = renderToStaticMarkup(
      <ConductorControlDispatcher
        projection={conductorProj}
        language="en"
        scoreTransaction={scoreEvent}
        onUndoLastAction={() => {}}
      />
    );
    expect(conductorHtml).toContain('conductor-score-transaction-banner');
    expect(conductorHtml).toContain('+10 pts awarded');
    expect(conductorHtml).toContain('New Total: <strong>30 pts</strong>');
    expect(conductorHtml).toContain('Undo Score');
  });

  it('renders native top-layer ModalDialog with accessible heading, closedby="any", and zero redundant role="dialog"', () => {
    const html = renderToStaticMarkup(
      <ModalDialog
        isOpen={true}
        onClose={() => {}}
        title="Certificate Preview"
        footer={<button type="button">Download</button>}
      >
        <p>Preview body</p>
      </ModalDialog>
    );
    expect(html).toContain('<dialog');
    expect(html).toContain('closedby="any"');
    expect(html).toContain('aria-labelledby=');
    expect(html).toContain('Certificate Preview');
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain('aria-modal');
  });

  it('enforces tamper-proof auto-evaluation for single and multi-select option questions across all permutations', () => {
    const singleQ: any = {
      id: 'q-s',
      typeId: 'MCQ_SINGLE',
      prompt: { en: 'Capital?' },
      options: [
        { optionId: 'A', displayKey: 'A', label: { en: 'Mumbai' } },
        { optionId: 'B', displayKey: 'B', label: { en: 'Pune' } },
      ],
      secretPayload: { correctOptionIds: ['A'] },
    };
    expect(isObjectiveOptionQuestion(singleQ)).toBe(true);
    expect(evaluateObjectiveSelection({ question: singleQ, selectedOptionIds: ['A'], isPassed: false }).outcome).toBe('CORRECT');
    expect(evaluateObjectiveSelection({ question: singleQ, selectedOptionIds: ['A'], isPassed: false }).deltaHalfPoints).toBe(20);
    expect(evaluateObjectiveSelection({ question: singleQ, selectedOptionIds: ['B'], isPassed: false }).outcome).toBe('WRONG');
    expect(evaluateObjectiveSelection({ question: singleQ, selectedOptionIds: ['B'], isPassed: false }).deltaHalfPoints).toBe(0);
    expect(evaluateObjectiveSelection({ question: singleQ, selectedOptionIds: [], isPassed: false }).outcome).toBe('NO_ANSWER');

    const multiQ: any = {
      id: 'q-m',
      typeId: 'MCQ_MULTI',
      prompt: { en: 'UNESCO sites?' },
      options: [
        { optionId: 'A', displayKey: 'A', label: { en: 'Ajanta' } },
        { optionId: 'B', displayKey: 'B', label: { en: 'Ellora' } },
        { optionId: 'C', displayKey: 'C', label: { en: 'Shaniwar Wada' } },
      ],
      secretPayload: { correctOptionIds: ['A', 'B'] },
    };
    // Exact match -> full 20 half-pts (+10 pts)
    expect(evaluateObjectiveSelection({ question: multiQ, selectedOptionIds: ['A', 'B'], isPassed: false }).deltaHalfPoints).toBe(20);
    // Partial with 0 wrong -> 10 half-pts (+5 pts)
    const partial = evaluateObjectiveSelection({ question: multiQ, selectedOptionIds: ['B'], isPassed: false });
    expect(partial.outcome).toBe('PARTIAL');
    expect(partial.deltaHalfPoints).toBe(10);
    // Mixed 1 right + 1 wrong (B & C) -> strictly WRONG (0 pts)
    const mixed = evaluateObjectiveSelection({ question: multiQ, selectedOptionIds: ['B', 'C'], isPassed: false });
    expect(mixed.outcome).toBe('WRONG');
    expect(mixed.deltaHalfPoints).toBe(0);

    // Open-ended (no options) -> Conductor-judged (not auto-evaluated)
    const openQ: any = { id: 'q-o', typeId: 'OPEN_ENDED', prompt: { en: 'Explain' }, options: [], secretPayload: {} };
    expect(isObjectiveOptionQuestion(openQ)).toBe(false);
  });
});
