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
  SoundManager,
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
    expect(html).toContain('✔ बरोबर (CORRECT)'); // Triple-redundant status badge
    expect(html).toContain('सराव मोड'); // Practice Mode watermark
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

  it('manages all 15 competition sound cues and honors single-click Master Mute (FR-U-014)', () => {
    const sound = new SoundManager();
    expect(ALL_SOUND_CUE_IDS).toHaveLength(15);

    expect(sound.playCue('buzzer_hit', 1000)).toBe(true);
    sound.toggleMasterMute();
    expect(sound.isMasterMuted()).toBe(true);
    expect(sound.playCue('correct_answer', 2000)).toBe(false);
    expect(sound.getRecentPlayedCues()).toHaveLength(1);
  });
});
