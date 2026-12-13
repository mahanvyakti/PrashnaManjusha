import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AudienceScreenRouter,
  KBC_CLASSIC_TEMPLATE,
  SoundManager,
} from '../src/index';

describe('[BVM MVP] KBC Stage Template, Persistent Branding & Audio Pack', () => {
  const branding = {
    schoolLogoUrl: '/assets/school-logo.png',
    presidentPortraitUrl: '/assets/president.jpg',
    presidentTributeName: 'Late Shri Founder President',
    presidentTributeSubtitle: 'Former School President',
    placement: 'TOP_RIBBON' as const,
  };

  it('renders School Logo, Former President Portrait, and KBC theme across QUESTION_STAGE, PAUSED, and FINAL_PODIUM', () => {
    const baseProj: any = {
      quizId: 'bvm-1',
      seq: 1,
      screenMode: 'QUESTION_STAGE',
      isPracticeMode: false,
      stageTemplate: KBC_CLASSIC_TEMPLATE,
      stageBranding: branding,
      currentRoundTitle: { en: 'Round 1' },
      timerRemainingMs: 25_000,
      timerStatus: 'RUNNING',
      leaderboard: [{ teamId: 'T1', teamName: 'Shivneri', tableBadge: 'Table 1', scoreHalfPoints: 40, rank: 1 }],
      questionStage: {
        quizQuestionId: 'Q1',
        typeId: 'MCQ_SINGLE',
        phase: 'LOCKED',
        prompt: { en: 'Which planet is known as the Red Planet?' },
        options: [
          { optionId: 'A', displayKey: 'A', label: { en: 'Mars' } },
          { optionId: 'B', displayKey: 'B', label: { en: 'Venus' } },
        ],
        selectedOptionIds: ['A'],
        isSelectionLocked: true,
      },
    };

    for (const mode of ['QUESTION_STAGE', 'PAUSED', 'FINAL_PODIUM'] as const) {
      const html = renderToStaticMarkup(
        <AudienceScreenRouter
          projection={{ ...baseProj, screenMode: mode }}
          language="en"
          organizationName="BVM High School"
        />
      );
      expect(html).toContain('data-testid="audience-school-logo"');
      expect(html).toContain('data-testid="audience-president-tribute"');
      expect(html).toContain('Late Shri Founder President');
      expect(html).toContain('data-stage-template="tpl-kbc-classic"');
    }
  });

  it('supports KBC_DRAMATIC audio pack and optional question_display / round_end cues', () => {
    const sm = new SoundManager();
    sm.setAudioPack('KBC_DRAMATIC');
    expect(sm.getAudioPack()).toBe('KBC_DRAMATIC');
    expect(sm.getCueProfile('question_display').label).toContain('KBC');
    expect(sm.playCue('question_display')).toBe(true);
    expect(sm.playCue('round_end')).toBe(true);
  });
});
