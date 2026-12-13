import React from 'react';
import type { LanguageCode, PublicAudienceProjection } from '@quiz/contracts';
import { AudienceViewportShell } from '../bento/AudienceViewportShell';
import { QuestionStageDispatcher } from '../stages/QuestionStageDispatcher';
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

export const AudienceScreenRouter: React.FC<AudienceScreenRouterProps> = ({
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
  const theme =
    themeMode === 'HIGH_CONTRAST_LIGHT' ? HIGH_CONTRAST_LIGHT_THEME : HIGH_CONTRAST_DARK_THEME;

  const getLeaderboardEntries = (): any[] => {
    if (!projection.leaderboard) return [];
    if (Array.isArray(projection.leaderboard)) return projection.leaderboard;
    return (projection.leaderboard as any).entries ?? [];
  };

  const findTeamLabel = (teamId?: string): string | undefined => {
    if (!teamId) return undefined;
    const found = getLeaderboardEntries().find((t: any) => t.teamId === teamId);
    return found ? `${found.tableBadge} • ${found.teamName}` : teamId;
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
          useDevanagariNumerals
        )}/${formatNumerals(projection.totalQuestionsInRound, useDevanagariNumerals)}`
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
        {getLeaderboardEntries().map((row: any) => (
          <div
            key={row.teamId}
            data-testid={`leaderboard-row-${row.teamId}`}
            style={{
              backgroundColor: theme.cardSurfaceHex,
              border: `2px solid ${row.status === 'ELIMINATED' ? 'var(--color-bad)' : theme.cardBorderHex}`,
              borderRadius: '1.4vh',
              padding: '1.8vh 2vw',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '3.2vh', fontWeight: 900 }}>
                #{formatNumerals(row.rank, useDevanagariNumerals)} • {row.tableBadge}:{' '}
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
              {formatScoreHalfPoints(row.scoreHalfPoints, useDevanagariNumerals)}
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
        return renderLeaderboardGrid(
          projection.screenMode === 'TEAM_DRAW'
            ? 'Team Draw & Stage Seating Assignment'
            : 'Stage Seating Order'
        );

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
                ? formatNumerals(projection.currentRoundIndex, useDevanagariNumerals)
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
              border: `3px solid var(--color-accent)`,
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
            language={language}
            secondaryLanguage={secondaryLanguage}
            useDevanagariNumerals={useDevanagariNumerals}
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
              border: `4px solid var(--color-accent)`,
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

  return (
    <AudienceViewportShell
      themeMode={themeMode}
      stageTemplate={projection.stageTemplate}
      stageBranding={projection.stageBranding}
      buzzerState={projection.buzzerState}
      language={language}
      useDevanagariNumerals={useDevanagariNumerals}
      washedOutSimulatorEnabled={washedOutSimulatorEnabled}
      isPracticeMode={projection.isPracticeMode}
      organizationName={organizationName}
      eventTitle={eventTitle}
      roundTitle={roundTitleResolved}
      questionCounterText={questionCounterText}
      activeTeamBadge={activeTeamBadge}
      passedToTeamBadge={passedToTeamBadge}
      scoreDeltaBadge={projection.lastScoreEvent}
      timerRemainingMs={projection.timerRemainingMs}
      timerStatus={projection.timerStatus}
      sponsorFooterText={sponsorFooterText}
    >
      {renderScreenContent()}
    </AudienceViewportShell>
  );
};
