import React from 'react';
import type { LanguageCode, PublicAudienceProjection } from '@quiz/contracts';
import { AudienceViewportShell } from '../bento/AudienceViewportShell';
import { QuestionStageDispatcher } from '../stages/QuestionStageDispatcher';
import { StageSeatingGraphic } from './StageSeatingGraphic';
import {
  formatNumerals,
  formatScoreHalfPoints,
  resolveLocalizedText,
  UI_TRANSLATIONS,
} from '../i18n/translations';
import {
  HIGH_CONTRAST_DARK_THEME,
  HIGH_CONTRAST_LIGHT_THEME,
} from '../bento/ContrastValidator';

export interface AudienceScreenRouterProps {
  projection: PublicAudienceProjection;
  language?: LanguageCode;
  secondaryLanguage?: LanguageCode;
  useDevanagariNumerals?: boolean;
  themeMode?: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
  washedOutSimulatorEnabled?: boolean;
  organizationName?: string;
  eventTitle?: string;
  sponsorFooterText?: string;
}

function pickContrastInk(hex: string): '#11141c' | '#F8FAFC' {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#11141c';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.54 ? '#11141c' : '#F8FAFC';
}

export const AudienceScreenRouter: React.FC<AudienceScreenRouterProps> = React.memo(({
  projection,
  language = 'mr',
  secondaryLanguage,
  useDevanagariNumerals = false,
  themeMode = 'HIGH_CONTRAST_DARK',
  washedOutSimulatorEnabled = false,
  organizationName,
  eventTitle,
  sponsorFooterText,
}) => {
  const strings = UI_TRANSLATIONS[language] ?? UI_TRANSLATIONS.mr;
  const effectiveDevanagari = language === 'en' ? false : useDevanagariNumerals;
  const baseTheme =
    themeMode === 'HIGH_CONTRAST_LIGHT' ? HIGH_CONTRAST_LIGHT_THEME : HIGH_CONTRAST_DARK_THEME;
  const tpl = projection.stageTemplate;
  const isCustomOrKbc = Boolean(tpl && tpl.visualPreset !== 'SCHOOL_CLASSIC');
  const theme =
    isCustomOrKbc && tpl
      ? {
          ...baseTheme,
          backgroundHex: tpl.backgroundHex,
          cardSurfaceHex: tpl.surfaceHex,
          cardBorderHex: tpl.borderHex,
          accentBrandHex: tpl.accentHex,
          primaryTextHex: tpl.textHex,
          secondaryTextHex: tpl.mutedTextHex,
          correctTileBgHex: tpl.optionCorrectHex,
          correctTileBorderHex: '#86efac',
          correctTileTextHex: pickContrastInk(tpl.optionCorrectHex),
          wrongTileBgHex: tpl.optionWrongHex,
          wrongTileBorderHex: '#fca5a5',
          wrongTileTextHex: pickContrastInk(tpl.optionWrongHex),
        }
      : baseTheme;

  const formatTableBadgeLocalized = (raw?: string, fallbackNum = 1): string => {
    const match = String(raw || '').match(/(\d+|[०-९]+)/);
    const numStr = match ? match[1] : String(fallbackNum);
    return `${strings.tableLabel} ${formatNumerals(numStr, effectiveDevanagari)}`;
  };

  const getLeaderboardEntries = (): any[] => {
    if (!projection.leaderboard) return [];
    if (Array.isArray(projection.leaderboard)) return projection.leaderboard;
    return (projection.leaderboard as any).entries ?? [];
  };

  const findTeamLabel = (teamId?: string): string | undefined => {
    if (!teamId) return undefined;
    const entries = getLeaderboardEntries();
    const idx = entries.findIndex((t: any) => t.teamId === teamId);
    const found = idx >= 0 ? entries[idx] : undefined;
    return found ? `${formatTableBadgeLocalized(found.tableBadge, idx + 1)} • ${found.teamName}` : teamId;
  };

  const activeTeamBadge = findTeamLabel(projection.questionStage?.activeTeamId);
  const passedToTeamBadge = findTeamLabel(projection.questionStage?.passedToTeamId);
  const roundTitleResolved = resolveLocalizedText(
    projection.currentRoundTitle,
    language,
    secondaryLanguage
  ).primary;
  const questionCounterText =
    projection.currentQuestionIndex && projection.totalQuestionsInRound
      ? `${strings.questionLabel} ${formatNumerals(
          projection.currentQuestionIndex,
          effectiveDevanagari
        )}/${formatNumerals(projection.totalQuestionsInRound, effectiveDevanagari)}`
      : undefined;

  const renderLeaderboardGrid = (titleText: string) => (
    <div
      data-testid={`screen-${projection.screenMode}`}
      style={{
        gridColumn: 'span 12',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.8vh',
      }}
    >
      <h1 style={{ fontSize: '4.5vh', fontWeight: 900, margin: 0 }}>{titleText}</h1>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '1.6vh 2vw',
        }}
      >
        {getLeaderboardEntries().map((row: any, rowIdx: number) => (
          <div
            key={row.teamId}
            data-testid={`leaderboard-row-${row.teamId}`}
            style={{
              backgroundColor: theme.cardSurfaceHex,
              color: theme.primaryTextHex,
              border: `2px solid ${row.status === 'ELIMINATED' ? theme.wrongTileBorderHex : theme.cardBorderHex}`,
              borderRadius: '1.4vh',
              padding: '1.8vh 2vw',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '3.2vh', fontWeight: 900, color: theme.primaryTextHex }}>
                #{formatNumerals(row.rank, effectiveDevanagari)} • {formatTableBadgeLocalized(row.tableBadge, rowIdx + 1)}:{' '}
                {row.teamName}
              </div>
              <div style={{ fontSize: '2.2vh', color: theme.secondaryTextHex }}>
                {row.schoolName}
              </div>
            </div>
            <div
              style={{
                fontSize: '4.8vh',
                fontWeight: 900,
                fontFamily: "'JetBrains Mono', monospace",
                color: theme.accentBrandHex,
              }}
            >
              {formatScoreHalfPoints(row.scoreHalfPoints, effectiveDevanagari)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderScreenContent = () => {
    switch (projection.screenMode) {
      case 'WELCOME':
        return (
          <div
            data-testid="screen-WELCOME"
            style={{
              gridColumn: 'span 12',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '6vh 4vw',
            }}
          >
            <h1 style={{ fontSize: '6.5vh', fontWeight: 900, marginBottom: '2vh' }}>
              {organizationName ?? strings.appName}
            </h1>
            {eventTitle && (
              <h2 style={{ fontSize: '4.2vh', color: theme.accentBrandHex, margin: 0 }}>
                {eventTitle}
              </h2>
            )}
          </div>
        );

      case 'TEAM_DRAW':
      case 'ROUND_SEATING_ORDER':
      case 'STAGE_SEATING': {
        const entries = getLeaderboardEntries();
        const seatingTeams = entries.map((row: any, idx: number) => {
          const m = String(row.tableBadge || '').match(/(\d+)/);
          const tableNumber = m ? Number(m[1]) : idx + 1;
          return {
            teamId: row.teamId,
            tableNumber,
            teamName: row.teamName,
            schoolName: row.schoolName,
            scoreHalfPoints: row.scoreHalfPoints,
            isActiveTurn: row.teamId === projection.questionStage?.activeTeamId,
          };
        });
        return (
          <div
            data-testid={`screen-${projection.screenMode}`}
            style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '1.4vh' }}
          >
            <h1 style={{ fontSize: '4vh', fontWeight: 900, margin: 0, textAlign: 'center' }}>
              {projection.screenMode === 'TEAM_DRAW' ? strings.teamDrawTitle : strings.stageSeatingTitle}
            </h1>
            <StageSeatingGraphic
              teams={seatingTeams}
              roundAndMatchTitle={roundTitleResolved}
              language={language}
              useDevanagariNumerals={effectiveDevanagari}
              accentHex={theme.accentBrandHex}
              surfaceHex={theme.cardSurfaceHex}
              borderHex={theme.cardBorderHex}
              textHex={theme.primaryTextHex}
              mutedTextHex={theme.secondaryTextHex}
            />
          </div>
        );
      }

      case 'RULES_DISPLAY': {
        const rv = projection.rulesView;
        const scopeTitle = rv
          ? resolveLocalizedText(rv.title, language).primary
          : strings.rulesTitle;
        const rawBody = rv ? resolveLocalizedText(rv.body, language).primary : '';
        const lines = rawBody
          .split(/\r?\n/)
          .map((l) => l.replace(/^\s*[\d०-९]+[.)]\s*/, '').replace(/^\s*[-•*]\s*/, '').trim())
          .filter(Boolean);
        return (
          <div
            data-testid="screen-RULES_DISPLAY"
            style={{
              gridColumn: 'span 12',
              display: 'flex',
              flexDirection: 'column',
              gap: '2vh',
              padding: '2vh 2.5vw',
              borderRadius: '1.8vh',
              backgroundColor: theme.cardSurfaceHex,
              color: theme.primaryTextHex,
              border: `2.5px solid ${theme.accentBrandHex}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1.5px solid ${theme.cardBorderHex}`, paddingBottom: '1.2vh' }}>
              <h1 style={{ fontSize: '4.4vh', fontWeight: 900, margin: 0, color: theme.accentBrandHex }}>
                {scopeTitle || strings.rulesTitle}
              </h1>
              {roundTitleResolved && (
                <span style={{ fontSize: '2.2vh', fontWeight: 700, color: theme.secondaryTextHex }}>
                  {roundTitleResolved}
                </span>
              )}
            </div>
            {lines.length === 0 ? (
              <div style={{ fontSize: '3vh', color: theme.secondaryTextHex, textAlign: 'center', padding: '5vh 0' }}>
                {strings.noRulesConfiguredLabel}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4vh' }}>
                {lines.slice(0, 8).map((line, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '1.4vw',
                      padding: '1.4vh 1.6vw',
                      borderRadius: '1.2vh',
                      backgroundColor: theme.backgroundHex,
                      color: theme.primaryTextHex,
                      border: `1px solid ${theme.cardBorderHex}`,
                    }}
                  >
                    <span
                      style={{
                        minWidth: '4.2vh',
                        height: '4.2vh',
                        borderRadius: '50%',
                        backgroundColor: theme.accentBrandHex,
                        color: pickContrastInk(theme.accentBrandHex),
                        fontWeight: 900,
                        fontSize: '2.3vh',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {formatNumerals(idx + 1, effectiveDevanagari)}
                    </span>
                    <span style={{ fontSize: '2.7vh', fontWeight: 600, lineHeight: 1.4 }}>{line}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'ROUND_INTRO':
        return (
          <div
            data-testid="screen-ROUND_INTRO"
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              border: `3px solid ${theme.accentBrandHex}`,
              borderRadius: '2vh',
              padding: '5vh 4vw',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '3.2vh', color: theme.accentBrandHex, fontWeight: 800 }}>
              {strings.roundLabel}{' '}
              {projection.currentRoundIndex
                ? formatNumerals(projection.currentRoundIndex, effectiveDevanagari)
                : ''}
            </div>
            <h1 style={{ fontSize: '6vh', fontWeight: 900, marginTop: '1vh' }}>
              {roundTitleResolved || strings.roundLabel}
            </h1>
          </div>
        );

      case 'WAGER_COLLECTION':
        return (
          <div
            data-testid="screen-WAGER_COLLECTION"
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              color: theme.primaryTextHex,
              border: `3px solid ${theme.accentBrandHex}`,
              borderRadius: '2vh',
              padding: '5vh 4vw',
              textAlign: 'center',
            }}
          >
            <h1 style={{ fontSize: '5vh', fontWeight: 900 }}>{strings.wagerCollectionTitle}</h1>
          </div>
        );

      case 'QUESTION_STAGE':
        return projection.questionStage ? (
          <QuestionStageDispatcher
            stage={projection.questionStage}
            stageTemplate={projection.stageTemplate}
            timerRemainingMs={projection.timerRemainingMs}
            timerTotalDurationMs={projection.timerTotalDurationMs}
            language={language}
            secondaryLanguage={secondaryLanguage}
            useDevanagariNumerals={effectiveDevanagari}
            themeMode={themeMode}
          />
        ) : (
          <div data-testid="screen-QUESTION_STAGE-empty" style={{ gridColumn: 'span 12' }} />
        );

      case 'LEADERBOARD_INTERSTITIAL':
        return renderLeaderboardGrid(strings.leaderboardTitle);

      case 'ROUND_SUMMARY':
        return renderLeaderboardGrid(strings.roundSummaryTitle);

      case 'ELIMINATION_ANNOUNCEMENT':
        return (
          <div
            data-testid="screen-ELIMINATION_ANNOUNCEMENT"
            style={{
              gridColumn: 'span 12',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '2.5vw',
            }}
          >
            <div
              style={{
                backgroundColor: theme.correctTileBgHex,
                color: theme.correctTileTextHex,
                border: `3px solid ${theme.correctTileBorderHex}`,
                borderRadius: '1.6vh',
                padding: '2.5vh 2vw',
              }}
            >
              <h2 style={{ fontSize: '3.8vh', fontWeight: 900, marginTop: 0 }}>
                {strings.advancingTeamsLabel}
              </h2>
              {getLeaderboardEntries()
                .filter((t: any) =>
                  (projection.eliminationView?.advancingTeamIds ?? []).includes(t.teamId)
                )
                .map((t: any) => (
                  <div key={t.teamId} style={{ fontSize: '3.2vh', fontWeight: 800, marginTop: '1vh' }}>
                    {t.tableBadge}: {t.teamName} (
                    {formatScoreHalfPoints(t.scoreHalfPoints, useDevanagariNumerals)})
                  </div>
                ))}
            </div>
            <div
              style={{
                backgroundColor: theme.wrongTileBgHex,
                color: theme.wrongTileTextHex,
                border: `3px solid ${theme.wrongTileBorderHex}`,
                borderRadius: '1.6vh',
                padding: '2.5vh 2vw',
              }}
            >
              <h2 style={{ fontSize: '3.8vh', fontWeight: 900, marginTop: 0 }}>
                {strings.eliminatedTeamsLabel}
              </h2>
              {getLeaderboardEntries()
                .filter((t: any) =>
                  (projection.eliminationView?.eliminatedTeamIds ?? []).includes(t.teamId)
                )
                .map((t: any) => (
                  <div key={t.teamId} style={{ fontSize: '3.2vh', fontWeight: 800, marginTop: '1vh' }}>
                    {t.tableBadge}: {t.teamName} (
                    {formatScoreHalfPoints(t.scoreHalfPoints, useDevanagariNumerals)})
                  </div>
                ))}
            </div>
          </div>
        );

      case 'FINAL_PODIUM':
        return renderLeaderboardGrid(strings.finalPodiumTitle);

      case 'SPOILER_GUARD_HOLD':
        return (
          <div
            data-testid="screen-SPOILER_GUARD_HOLD"
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              color: theme.primaryTextHex,
              border: `4px solid ${theme.accentBrandHex}`,
              borderRadius: '2vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '6vh 4vw',
            }}
          >
            <h1 style={{ fontSize: '4.6vh', fontWeight: 900 }}>
              {strings.spoilerGuardHoldMessage}
            </h1>
          </div>
        );

      case 'PAUSED':
      case 'HOLD_BLANK':
      case 'RECOVERY_WAIT':
      default:
        return (
          <div
            data-testid={`screen-${projection.screenMode}`}
            style={{
              gridColumn: 'span 12',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
            }}
          >
            <h1 style={{ fontSize: '4.6vh', fontWeight: 900 }}>
              {projection.screenMode === 'PAUSED'
                ? strings.pausedBannerMessage
                : projection.screenMode === 'RECOVERY_WAIT'
                ? strings.recoveryWaitMessage
                : strings.holdBlankMessage}
            </h1>
          </div>
        );
    }
  };

  const showTimerOnScreen =
    projection.screenMode === 'QUESTION_STAGE' || projection.screenMode === 'WAGER_COLLECTION';

  return (
    <AudienceViewportShell
      themeMode={themeMode}
      stageTemplate={projection.stageTemplate}
      stageBranding={projection.stageBranding}
      buzzerState={showTimerOnScreen ? projection.buzzerState : undefined}
      language={language}
      useDevanagariNumerals={effectiveDevanagari}
      washedOutSimulatorEnabled={washedOutSimulatorEnabled}
      isPracticeMode={projection.isPracticeMode}
      organizationName={organizationName}
      eventTitle={eventTitle}
      roundTitle={roundTitleResolved}
      questionCounterText={showTimerOnScreen ? questionCounterText : undefined}
      activeTeamBadge={showTimerOnScreen ? activeTeamBadge : undefined}
      passedToTeamBadge={showTimerOnScreen ? passedToTeamBadge : undefined}
      scoreDeltaBadge={showTimerOnScreen ? projection.lastScoreEvent : undefined}
      timerRemainingMs={showTimerOnScreen ? projection.timerRemainingMs : undefined}
      timerTotalDurationMs={showTimerOnScreen ? projection.timerTotalDurationMs : undefined}
      timerStatus={showTimerOnScreen ? projection.timerStatus : 'IDLE'}
      sponsorFooterText={sponsorFooterText}
    >
      {renderScreenContent()}
    </AudienceViewportShell>
  );
});
