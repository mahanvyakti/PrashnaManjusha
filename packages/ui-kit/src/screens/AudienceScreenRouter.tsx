import React from 'react';
import type { LanguageCode, PublicAudienceProjection } from '@quiz/contracts';
import { AudienceViewportShell } from '../bento/AudienceViewportShell';
import { QuestionStageDispatcher } from '../stages/QuestionStageDispatcher';
import { StageSeatingGraphic } from './StageSeatingGraphic';
import { AudienceTournamentBracketView } from './AudienceTournamentBracketView';
import { AudienceBracketDrawView } from './AudienceBracketDrawView';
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
    projection.currentQuestionInSubround && projection.totalQuestionsInSubround && projection.currentSubroundTitle
      ? `${resolveLocalizedText(projection.currentSubroundTitle, language, secondaryLanguage).primary} • ${strings.questionLabel} ${formatNumerals(
          projection.currentQuestionInSubround,
          effectiveDevanagari
        )}/${formatNumerals(projection.totalQuestionsInSubround, effectiveDevanagari)}`
      : projection.currentQuestionIndex && projection.totalQuestionsInRound
      ? `${strings.questionLabel} ${formatNumerals(
          projection.currentQuestionIndex,
          effectiveDevanagari
        )}/${formatNumerals(projection.totalQuestionsInRound, effectiveDevanagari)}`
      : undefined;

  const renderLeaderboardGrid = (titleText: string) => {
    const entries = getLeaderboardEntries();
    const isPodiumMode = projection.screenMode === 'FINAL_PODIUM';
    const isSingleCol = entries.length <= 5;
    const maxScore = Math.max(
      1,
      ...entries.map((e: any) => Math.max(0, Number(e.scoreHalfPoints ?? 0)))
    );
    const ptsUnit = language === 'mr' ? 'गुण' : language === 'hi' ? 'अंक' : 'pts';
    const rankPalette = (rank: number): { bg: string; border: string; ink: string } => {
      if (rank === 1) return { bg: '#f59e0b', border: '#fcd34d', ink: '#11141c' };
      if (rank === 2) return { bg: '#cbd5e1', border: '#e2e8f0', ink: '#11141c' };
      if (rank === 3) return { bg: '#d97706', border: '#fdba74', ink: '#F8FAFC' };
      return {
        bg: theme.backgroundHex,
        border: theme.cardBorderHex,
        ink: theme.primaryTextHex,
      };
    };

    return (
      <div
        data-testid={`screen-${projection.screenMode}`}
        style={{
          gridColumn: 'span 12',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.6vh',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            borderBottom: `2px solid ${theme.cardBorderHex}`,
            paddingBottom: '1vh',
          }}
        >
          <h1
            style={{
              fontSize: '4.2vh',
              fontWeight: 900,
              margin: 0,
              color: theme.primaryTextHex,
              letterSpacing: '-0.01em',
            }}
          >
            {titleText}
          </h1>
          <span
            style={{
              fontSize: '2.1vh',
              fontWeight: 700,
              color: theme.accentBrandHex,
              fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
            }}
          >
            {formatNumerals(entries.length, effectiveDevanagari)}{' '}
            {language === 'mr' ? 'संघ' : language === 'hi' ? 'टीमें' : entries.length === 1 ? 'Team' : 'Teams'}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isSingleCol ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            gap: isSingleCol ? '1.4vh' : '1.2vh 1.6vw',
            alignContent: 'start',
          }}
        >
          {entries.map((row: any, rowIdx: number) => {
            const rankNum = Number(row.rank ?? rowIdx + 1);
            const scoreHalf = Number(row.scoreHalfPoints ?? 0);
            const barPct = Math.max(0, Math.min(100, Math.round((Math.max(0, scoreHalf) / maxScore) * 100)));
            const medal = rankPalette(rankNum);
            const isLeader = rankNum === 1 && scoreHalf > 0;
            const isElim = row.status === 'ELIMINATED';
            const rankCount = entries.filter((e: any) => Number(e.rank ?? 0) === rankNum).length;

            return (
              <div
                key={row.teamId}
                data-testid={`leaderboard-row-${row.teamId}`}
                style={{
                  backgroundColor: theme.cardSurfaceHex,
                  color: theme.primaryTextHex,
                  border: `${isLeader || isPodiumMode && rankNum <= 3 ? '2.5px' : '1.5px'} solid ${
                    isElim
                      ? theme.wrongTileBorderHex
                      : isLeader
                      ? theme.accentBrandHex
                      : theme.cardBorderHex
                  }`,
                  borderRadius: '1.4vh',
                  padding: isSingleCol ? '1.5vh 1.8vw' : '1.1vh 1.3vw',
                  display: 'grid',
                  gridTemplateColumns: 'auto minmax(0, 1fr) auto',
                  alignItems: 'center',
                  gap: isSingleCol ? '1.5vw' : '1vw',
                  opacity: isElim ? 0.65 : 1,
                }}
              >
                {/* Zone A: Clean Rank Badge */}
                <div
                  style={{
                    width: isSingleCol ? '6.4vh' : '5.2vh',
                    height: isSingleCol ? '6.4vh' : '5.2vh',
                    borderRadius: '1.2vh',
                    backgroundColor: medal.bg,
                    border: `2px solid ${medal.border}`,
                    color: medal.ink,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                  }}
                >
                  <span style={{ fontSize: isSingleCol ? '3vh' : '2.4vh', fontWeight: 900, lineHeight: 1 }}>
                    #{formatNumerals(rankNum, effectiveDevanagari)}
                  </span>
                  {rankCount > 1 && (
                    <span style={{ fontSize: '1.15vh', fontWeight: 800, opacity: 0.9, marginTop: '0.15vh' }}>
                      {language === 'mr' ? 'बरोबरी' : language === 'hi' ? 'बराबर' : 'TIE'}
                    </span>
                  )}
                </div>

                {/* Zone B + C: Team Name, School/Table Metadata & Proportional Score Bar */}
                <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.45vh' }}>
                  <div
                    style={{
                      fontSize: isSingleCol ? '3.1vh' : '2.35vh',
                      fontWeight: 900,
                      color: theme.primaryTextHex,
                      lineHeight: 1.2,
                      whiteSpace: 'normal',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {row.teamName}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.8vw',
                      flexWrap: 'wrap',
                      fontSize: isSingleCol ? '1.95vh' : '1.6vh',
                      color: theme.secondaryTextHex,
                      fontWeight: 600,
                    }}
                  >
                    <span
                      style={{
                        padding: '0.15vh 0.6vw',
                        borderRadius: '999px',
                        backgroundColor: theme.backgroundHex,
                        border: `1px solid ${theme.cardBorderHex}`,
                        color: theme.primaryTextHex,
                        fontSize: isSingleCol ? '1.65vh' : '1.4vh',
                        fontWeight: 700,
                      }}
                    >
                      {formatTableBadgeLocalized(row.tableBadge, rowIdx + 1)}
                    </span>
                    {row.schoolName && <span style={{ minWidth: 0 }}>{row.schoolName}</span>}
                  </div>
                  {/* Proportional Leader Bar */}
                  <div
                    style={{
                      height: '0.65vh',
                      width: '100%',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(148, 163, 184, 0.22)',
                      overflow: 'hidden',
                      marginTop: '0.2vh',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${barPct}%`,
                        borderRadius: '999px',
                        backgroundColor: isLeader ? theme.accentBrandHex : medal.bg,
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                </div>

                {/* Zone D: Tabular Score Readout */}
                <div
                  style={{
                    textAlign: 'right',
                    flexShrink: 0,
                    paddingLeft: '0.8vw',
                    fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                  }}
                >
                  <div
                    style={{
                      fontSize: isSingleCol ? '4.8vh' : '3.6vh',
                      fontWeight: 900,
                      lineHeight: 1,
                      color: isLeader ? theme.accentBrandHex : theme.primaryTextHex,
                    }}
                  >
                    {formatScoreHalfPoints(scoreHalf, effectiveDevanagari)}
                  </div>
                  <div
                    style={{
                      fontSize: isSingleCol ? '1.65vh' : '1.35vh',
                      fontWeight: 700,
                      color: theme.secondaryTextHex,
                      marginTop: '0.25vh',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    {ptsUnit}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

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

      case 'ROUND_INTRO': {
        const roadmap = projection.subroundIntroView?.upcomingRoadmap;
        return (
          <div
            data-testid="screen-ROUND_INTRO"
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              border: `3px solid ${theme.accentBrandHex}`,
              borderRadius: '2vh',
              padding: '4.5vh 4vw',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              textAlign: 'center',
              gap: '2vh',
            }}
          >
            <div style={{ fontSize: '3.2vh', color: theme.accentBrandHex, fontWeight: 800 }}>
              {strings.roundLabel}{' '}
              {projection.currentRoundIndex
                ? formatNumerals(projection.currentRoundIndex, effectiveDevanagari)
                : ''}
            </div>
            <h1 style={{ fontSize: '5.8vh', fontWeight: 900, margin: 0, color: theme.primaryTextHex }}>
              {roundTitleResolved || strings.roundLabel}
            </h1>
            {roadmap && roadmap.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.2vh', marginTop: '1vh', width: '100%' }}>
                <div style={{ fontSize: '1.85vh', fontWeight: 700, color: theme.secondaryTextHex, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {strings.matchRoadmapLabel}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.2vw', flexWrap: 'wrap' }}>
                  {roadmap.map((item, idx) => (
                    <React.Fragment key={item.index}>
                      <div
                        style={{
                          padding: '1.1vh 1.6vw',
                          borderRadius: '1.2vh',
                          backgroundColor: theme.backgroundHex,
                          border: `2px solid ${item.mode === 'BUZZER' ? theme.accentBrandHex : theme.cardBorderHex}`,
                          color: theme.primaryTextHex,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.6vw',
                        }}
                      >
                        <span style={{ fontSize: '2vh', fontWeight: 900, color: theme.accentBrandHex }}>
                          {formatNumerals(item.index, effectiveDevanagari)}.
                        </span>
                        <span style={{ fontSize: '2.1vh', fontWeight: 800 }}>
                          {resolveLocalizedText(item.title, language).primary}
                        </span>
                        <span style={{ fontSize: '1.65vh', color: theme.secondaryTextHex, fontWeight: 700 }}>
                          ({formatNumerals(item.questionCount, effectiveDevanagari)} Q)
                        </span>
                      </div>
                      {idx < roadmap.length - 1 && (
                        <span style={{ fontSize: '2.4vh', color: theme.accentBrandHex, fontWeight: 900 }}>→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'SUBROUND_INTRO': {
        const sv = projection.subroundIntroView;
        const srTitle = sv
          ? resolveLocalizedText(sv.subroundTitle, language, secondaryLanguage).primary
          : roundTitleResolved || strings.subroundLabel;
        const rBreadcrumb = sv
          ? `${resolveLocalizedText(sv.roundTitle, language).primary}${sv.matchTitle ? ` · ${sv.matchTitle}` : ''}`
          : roundTitleResolved;
        const rulesRaw = sv?.rules ? resolveLocalizedText(sv.rules, language).primary : '';
        const rulesLines = rulesRaw
          .split(/\r?\n/)
          .map((l) => l.replace(/^\s*[\d०-९]+[.)]\s*/, '').replace(/^\s*[-•*]\s*/, '').trim())
          .filter(Boolean);
        const modeLabel =
          sv?.mode === 'BUZZER'
            ? strings.buzzerSubroundLabel
            : sv?.mode === 'DIRECT_ONLY'
            ? strings.noPassLabel
            : sv?.mode === 'RAPID_FIRE'
            ? strings.rapidFireBanner
            : strings.passBounceLabel;
        const ptsUnit = language === 'mr' ? 'गुण' : language === 'hi' ? 'अंक' : 'pts';
        return (
          <div
            data-testid="screen-SUBROUND_INTRO"
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              border: `3px solid ${theme.accentBrandHex}`,
              borderRadius: '2vh',
              padding: '3.2vh 3.6vw',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              textAlign: 'center',
              gap: '2vh',
              minHeight: 0,
            }}
          >
            {/* Match Roadmap Strip */}
            {sv?.upcomingRoadmap && sv.upcomingRoadmap.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.9vw', flexWrap: 'wrap' }}>
                {sv.upcomingRoadmap.map((step, idx) => {
                  const isCurr = step.status === 'CURRENT';
                  const isDone = step.status === 'DONE';
                  return (
                    <React.Fragment key={step.index}>
                      <div
                        style={{
                          padding: '0.55vh 1.1vw',
                          borderRadius: '999px',
                          fontSize: '1.75vh',
                          fontWeight: 800,
                          backgroundColor: isCurr
                            ? theme.accentBrandHex
                            : isDone
                            ? theme.correctTileBgHex
                            : theme.backgroundHex,
                          color: isCurr
                            ? pickContrastInk(theme.accentBrandHex)
                            : isDone
                            ? theme.correctTileTextHex
                            : theme.secondaryTextHex,
                          border: `1.5px solid ${isCurr ? theme.accentBrandHex : isDone ? theme.correctTileBorderHex : theme.cardBorderHex}`,
                        }}
                      >
                        {isDone ? '✓ ' : isCurr ? '● ' : ''}
                        {formatNumerals(step.index, effectiveDevanagari)}. {resolveLocalizedText(step.title, language).primary}
                      </div>
                      {idx < sv.upcomingRoadmap!.length - 1 && (
                        <span style={{ color: theme.accentBrandHex, fontSize: '2vh', fontWeight: 900 }}>→</span>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            <div style={{ fontSize: '2.4vh', color: theme.secondaryTextHex, fontWeight: 700 }}>
              {rBreadcrumb}
              {sv ? ` • ${strings.subroundLabel} ${formatNumerals(sv.subroundIndex, effectiveDevanagari)} / ${formatNumerals(sv.totalSubrounds, effectiveDevanagari)}` : ''}
            </div>

            <h1 style={{ fontSize: '5.8vh', fontWeight: 900, margin: 0, color: theme.primaryTextHex, lineHeight: 1.15 }}>
              {srTitle}
            </h1>

            {/* Rule Pills */}
            {sv && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '1vw', flexWrap: 'wrap' }}>
                <span
                  style={{
                    padding: '0.7vh 1.4vw',
                    borderRadius: '999px',
                    backgroundColor: theme.accentBrandHex,
                    color: pickContrastInk(theme.accentBrandHex),
                    fontSize: '2.1vh',
                    fontWeight: 900,
                  }}
                >
                  {modeLabel}
                </span>
                <span
                  style={{
                    padding: '0.7vh 1.4vw',
                    borderRadius: '999px',
                    backgroundColor: theme.backgroundHex,
                    color: theme.primaryTextHex,
                    border: `2px solid ${theme.cardBorderHex}`,
                    fontSize: '2.1vh',
                    fontWeight: 800,
                  }}
                >
                  ⏱ {formatNumerals(sv.timerSec, effectiveDevanagari)}s
                </span>
                <span
                  style={{
                    padding: '0.7vh 1.4vw',
                    borderRadius: '999px',
                    backgroundColor: theme.correctTileBgHex,
                    color: theme.correctTileTextHex,
                    border: `2px solid ${theme.correctTileBorderHex}`,
                    fontSize: '2.1vh',
                    fontWeight: 800,
                  }}
                >
                  +{formatNumerals(sv.directPts, effectiveDevanagari)} {ptsUnit}
                </span>
                {sv.wrongPenaltyPts > 0 && (
                  <span
                    style={{
                      padding: '0.7vh 1.4vw',
                      borderRadius: '999px',
                      backgroundColor: theme.wrongTileBgHex,
                      color: theme.wrongTileTextHex,
                      border: `2px solid ${theme.wrongTileBorderHex}`,
                      fontSize: '2.1vh',
                      fontWeight: 800,
                    }}
                  >
                    −{formatNumerals(sv.wrongPenaltyPts, effectiveDevanagari)} {ptsUnit}
                  </span>
                )}
                <span
                  style={{
                    padding: '0.7vh 1.4vw',
                    borderRadius: '999px',
                    backgroundColor: theme.backgroundHex,
                    color: theme.primaryTextHex,
                    border: `2px solid ${theme.cardBorderHex}`,
                    fontSize: '2.1vh',
                    fontWeight: 800,
                  }}
                >
                  {formatNumerals(sv.questionCount, effectiveDevanagari)} {strings.questionLabel}
                </span>
              </div>
            )}

            {/* Optional Subround Rules Lines */}
            {rulesLines.length > 0 && (
              <div
                style={{
                  marginTop: '0.6vh',
                  width: '100%',
                  maxWidth: '82%',
                  padding: '1.6vh 2.2vw',
                  borderRadius: '1.4vh',
                  backgroundColor: theme.backgroundHex,
                  border: `1.5px solid ${theme.cardBorderHex}`,
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.7vh',
                }}
              >
                {rulesLines.slice(0, 4).map((line, i) => (
                  <div key={i} style={{ fontSize: '2.2vh', fontWeight: 600, color: theme.primaryTextHex, display: 'flex', gap: '0.8vw' }}>
                    <span style={{ color: theme.accentBrandHex, fontWeight: 900 }}>•</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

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

      case 'SCORESHEET_MATRIX': {
        const ms = projection.matrixScoresheet;
        if (!ms || ms.columns.length === 0) {
          return renderLeaderboardGrid(strings.leaderboardTitle);
        }
        const totalBodyRows =
          ms.rounds.reduce((acc, r) => acc + r.turns.length + 1 + (r.cumulativeRow ? 1 : 0), 0) +
          (ms.tieBreakerRow ? 1 : 0) +
          (ms.manualAdjustmentRow ? 1 : 0);
        const isDense = totalBodyRows > 11;
        const cellFont = isDense ? '1.6vh' : totalBodyRows > 7 ? '1.95vh' : '2.25vh';
        const cellPad = isDense ? '0.42vh 0.55vw' : totalBodyRows > 7 ? '0.7vh 0.8vw' : '0.95vh 0.9vw';
        const fmtCell = (val: number | null | undefined) => {
          if (val === null || val === undefined) return '—';
          return formatScoreHalfPoints(val, effectiveDevanagari);
        };
        const leaderScore = Math.max(0, ...ms.columns.map((c) => c.grandTotalHalf));

        return (
          <div
            data-testid="screen-SCORESHEET_MATRIX"
            style={{
              gridColumn: 'span 12',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.1vh',
              minHeight: 0,
              overflow: 'hidden',
            }}
          >
            {/* Header Strip */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1vw' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '1vw', minWidth: 0 }}>
                <h1 style={{ fontSize: '3.4vh', fontWeight: 900, margin: 0, color: theme.primaryTextHex }}>
                  {ms.sheetTitle}
                </h1>
                {ms.scopeLabel && (
                  <span style={{ fontSize: '1.9vh', fontWeight: 700, color: theme.secondaryTextHex }}>
                    • {ms.scopeLabel}
                  </span>
                )}
              </div>
              <span
                style={{
                  padding: '0.45vh 1.1vw',
                  borderRadius: '999px',
                  fontSize: '1.65vh',
                  fontWeight: 800,
                  backgroundColor: ms.isInProgress ? theme.cardSurfaceHex : theme.correctTileBgHex,
                  color: ms.isInProgress ? theme.accentBrandHex : theme.correctTileTextHex,
                  border: `1.5px solid ${ms.isInProgress ? theme.accentBrandHex : theme.correctTileBorderHex}`,
                  flexShrink: 0,
                }}
              >
                {ms.isInProgress ? '● ' : '✓ '}
                {ms.statusLabel}
              </span>
            </div>

            {/* Matrix Table */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflow: 'hidden',
                borderRadius: '1.2vh',
                border: `2px solid ${theme.cardBorderHex}`,
                backgroundColor: theme.cardSurfaceHex,
              }}
            >
              <table
                style={{
                  width: '100%',
                  height: '100%',
                  borderCollapse: 'collapse',
                  tableLayout: 'fixed',
                  color: theme.primaryTextHex,
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: theme.backgroundHex }}>
                    <th
                      style={{
                        width: '27%',
                        padding: cellPad,
                        fontSize: cellFont,
                        fontWeight: 900,
                        borderBottom: `2px solid ${theme.cardBorderHex}`,
                        borderRight: `1px solid ${theme.cardBorderHex}`,
                        textAlign: 'center',
                      }}
                    >
                      {ms.roundHeaderLabel}
                    </th>
                    <th
                      style={{
                        width: '14%',
                        padding: cellPad,
                        fontSize: cellFont,
                        fontWeight: 900,
                        borderBottom: `2px solid ${theme.cardBorderHex}`,
                        borderRight: `1px solid ${theme.cardBorderHex}`,
                        textAlign: 'center',
                      }}
                    >
                      {ms.turnHeaderLabel}
                    </th>
                    {ms.columns.map((col) => {
                      const isLeader = col.rank === 1 && leaderScore > 0;
                      return (
                        <th
                          key={col.teamId}
                          style={{
                            padding: cellPad,
                            fontSize: isDense ? '2vh' : '2.4vh',
                            fontWeight: 900,
                            borderBottom: `2px solid ${theme.cardBorderHex}`,
                            borderRight: `1px solid ${theme.cardBorderHex}`,
                            textAlign: 'center',
                            color: isLeader ? theme.accentBrandHex : theme.primaryTextHex,
                          }}
                        >
                          {col.code}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {ms.rounds.map((r) => {
                    const rowSpan = r.turns.length + 1;
                    return (
                      <React.Fragment key={r.roundId}>
                        {r.turns.map((turn, tIdx) => (
                          <tr key={`${r.roundId}-t-${turn.turnIndex}`}>
                            {tIdx === 0 && (
                              <td
                                rowSpan={rowSpan}
                                style={{
                                  padding: cellPad,
                                  textAlign: 'center',
                                  verticalAlign: 'middle',
                                  borderBottom: `1.5px solid ${theme.cardBorderHex}`,
                                  borderRight: `1px solid ${theme.cardBorderHex}`,
                                  backgroundColor: theme.backgroundHex,
                                }}
                              >
                                <div style={{ fontSize: cellFont, fontWeight: 800, lineHeight: 1.2 }}>
                                  {r.roundLabel}
                                </div>
                                <div style={{ fontSize: '1.4vh', color: theme.accentBrandHex, fontWeight: 700, marginTop: '0.2vh' }}>
                                  {r.pointsPerQuestionLabel}
                                </div>
                              </td>
                            )}
                            <td
                              style={{
                                padding: cellPad,
                                fontSize: cellFont,
                                fontWeight: 600,
                                textAlign: 'center',
                                color: turn.hasAnyAttempt ? theme.primaryTextHex : theme.secondaryTextHex,
                                borderBottom: `1px solid ${theme.cardBorderHex}`,
                                borderRight: `1px solid ${theme.cardBorderHex}`,
                              }}
                            >
                              {turn.label}
                            </td>
                            {ms.columns.map((col) => {
                              const val = turn.cellsHalf[col.teamId];
                              const isEmpty = val === null || val === undefined;
                              return (
                                <td
                                  key={col.teamId}
                                  style={{
                                    padding: cellPad,
                                    fontSize: cellFont,
                                    fontWeight: isEmpty ? 500 : 800,
                                    textAlign: 'center',
                                    fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                                    color: isEmpty ? theme.secondaryTextHex : theme.primaryTextHex,
                                    opacity: isEmpty ? 0.45 : 1,
                                    borderBottom: `1px solid ${theme.cardBorderHex}`,
                                    borderRight: `1px solid ${theme.cardBorderHex}`,
                                  }}
                                >
                                  {fmtCell(val)}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        {/* Round Subtotal Row */}
                        <tr style={{ backgroundColor: 'rgba(148,163,184,0.12)' }}>
                          <td
                            style={{
                              padding: cellPad,
                              fontSize: cellFont,
                              fontWeight: 800,
                              textAlign: 'center',
                              borderBottom: `1.5px solid ${theme.cardBorderHex}`,
                              borderRight: `1px solid ${theme.cardBorderHex}`,
                            }}
                          >
                            {ms.totalRowLabel}
                          </td>
                          {ms.columns.map((col) => {
                            const sub = r.subtotalHalf[col.teamId];
                            return (
                              <td
                                key={col.teamId}
                                style={{
                                  padding: cellPad,
                                  fontSize: cellFont,
                                  fontWeight: 900,
                                  textAlign: 'center',
                                  fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                                  color: sub === null ? theme.secondaryTextHex : theme.primaryTextHex,
                                  opacity: sub === null ? 0.5 : 1,
                                  borderBottom: `1.5px solid ${theme.cardBorderHex}`,
                                  borderRight: `1px solid ${theme.cardBorderHex}`,
                                }}
                              >
                                {fmtCell(sub)}
                              </td>
                            );
                          })}
                        </tr>
                        {/* Cumulative Running Total Row (after Rounds 2, 3, ...) */}
                        {r.cumulativeRow && (
                          <tr style={{ backgroundColor: theme.backgroundHex }}>
                            <td
                              colSpan={2}
                              style={{
                                padding: cellPad,
                                fontSize: cellFont,
                                fontWeight: 900,
                                textAlign: 'center',
                                color: theme.accentBrandHex,
                                borderBottom: `2px solid ${theme.accentBrandHex}`,
                                borderRight: `1px solid ${theme.cardBorderHex}`,
                              }}
                            >
                              {r.cumulativeRow.label}
                            </td>
                            {ms.columns.map((col) => {
                              const cum = r.cumulativeRow!.totalsHalf[col.teamId];
                              return (
                                <td
                                  key={col.teamId}
                                  style={{
                                    padding: cellPad,
                                    fontSize: isDense ? '1.9vh' : '2.3vh',
                                    fontWeight: 900,
                                    textAlign: 'center',
                                    fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                                    color: cum === null ? theme.secondaryTextHex : theme.accentBrandHex,
                                    opacity: cum === null ? 0.5 : 1,
                                    borderBottom: `2px solid ${theme.accentBrandHex}`,
                                    borderRight: `1px solid ${theme.cardBorderHex}`,
                                  }}
                                >
                                  {fmtCell(cum)}
                                </td>
                              );
                            })}
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {ms.tieBreakerRow && (
                    <tr style={{ backgroundColor: 'rgba(245,158,11,0.12)' }}>
                      <td
                        colSpan={2}
                        style={{
                          padding: cellPad,
                          fontSize: cellFont,
                          fontWeight: 800,
                          textAlign: 'center',
                          color: theme.accentBrandHex,
                          borderBottom: `1.5px solid ${theme.cardBorderHex}`,
                          borderRight: `1px solid ${theme.cardBorderHex}`,
                        }}
                      >
                        {ms.tieBreakerRow.label}
                      </td>
                      {ms.columns.map((col) => {
                        const tv = ms.tieBreakerRow!.cellsHalf[col.teamId];
                        return (
                          <td
                            key={col.teamId}
                            style={{
                              padding: cellPad,
                              fontSize: cellFont,
                              fontWeight: 800,
                              textAlign: 'center',
                              fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                              color: tv === null ? theme.secondaryTextHex : theme.accentBrandHex,
                              opacity: tv === null ? 0.45 : 1,
                              borderBottom: `1.5px solid ${theme.cardBorderHex}`,
                              borderRight: `1px solid ${theme.cardBorderHex}`,
                            }}
                          >
                            {fmtCell(tv)}
                          </td>
                        );
                      })}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Team Code Legend (A - Team Name, B - Team Name, ...) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, ms.columns.length))}, minmax(0, 1fr))`,
                gap: '0.8vw',
              }}
            >
              {ms.columns.map((col) => (
                <div
                  key={col.teamId}
                  style={{
                    backgroundColor: theme.cardSurfaceHex,
                    border: `1.5px solid ${col.rank === 1 && leaderScore > 0 ? theme.accentBrandHex : theme.cardBorderHex}`,
                    borderRadius: '0.9vh',
                    padding: '0.65vh 0.9vw',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5vw',
                    minWidth: 0,
                  }}
                >
                  <div style={{ minWidth: 0, overflow: 'hidden' }}>
                    <span style={{ fontWeight: 900, fontSize: '1.75vh', color: theme.accentBrandHex, marginRight: '0.4vw' }}>
                      {col.code} —
                    </span>
                    <span style={{ fontWeight: 800, fontSize: '1.65vh', color: theme.primaryTextHex }}>
                      {col.teamName}
                    </span>
                  </div>
                  <span
                    style={{
                      fontWeight: 900,
                      fontSize: '1.8vh',
                      color: theme.accentBrandHex,
                      fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                      flexShrink: 0,
                    }}
                  >
                    {formatScoreHalfPoints(col.grandTotalHalf, effectiveDevanagari)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      }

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

      case 'TOURNAMENT_BRACKET':
        return projection.tournamentBracketView ? (
          <AudienceTournamentBracketView
            bracket={projection.tournamentBracketView}
            theme={theme}
            language={language}
            useDevanagariNumerals={effectiveDevanagari}
          />
        ) : (
          renderLeaderboardGrid(strings.leaderboardTitle)
        );

      case 'BRACKET_DRAW_LIVE':
        return projection.bracketDrawState ? (
          <AudienceBracketDrawView
            draw={projection.bracketDrawState}
            theme={theme}
            language={language}
            useDevanagariNumerals={effectiveDevanagari}
          />
        ) : (
          renderLeaderboardGrid(strings.teamDrawTitle)
        );

      case 'QUIZ_WRAPPED_SHOWCASE': {
        const ws = projection.wrappedShowcase;
        if (!ws || !ws.card) {
          return renderLeaderboardGrid(strings.finalPodiumTitle);
        }
        const card = ws.card;
        const slideAccent = card.accentHex || theme.accentBrandHex;
        return (
          <div
            data-testid="screen-QUIZ_WRAPPED_SHOWCASE"
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              color: theme.primaryTextHex,
              border: `2.5px solid ${slideAccent}`,
              borderRadius: '2vh',
              padding: '3vh 3.5vw',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '2vh',
              minHeight: 0,
              overflow: 'hidden',
            }}
          >
            {/* Top Progress Bar & Eyebrow */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2vh' }}>
              <div style={{ display: 'flex', gap: '0.6vw' }}>
                {Array.from({ length: Math.max(1, ws.totalSlides) }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{
                      flex: 1,
                      height: '0.55vh',
                      borderRadius: '999px',
                      backgroundColor: idx <= ws.slideIndex ? slideAccent : 'rgba(148,163,184,0.28)',
                    }}
                  />
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  style={{
                    fontSize: '2vh',
                    fontWeight: 800,
                    color: slideAccent,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                  }}
                >
                  {card.eyebrow}
                </span>
                <span
                  style={{
                    fontSize: '1.8vh',
                    fontWeight: 700,
                    color: theme.secondaryTextHex,
                    fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                  }}
                >
                  {formatNumerals(ws.slideIndex + 1, effectiveDevanagari)} / {formatNumerals(ws.totalSlides, effectiveDevanagari)}
                </span>
              </div>
              <h1 style={{ fontSize: '4.6vh', fontWeight: 900, margin: 0, lineHeight: 1.15 }}>
                {card.headline}
              </h1>
              {card.subheadline && (
                <div style={{ fontSize: '2.4vh', color: theme.secondaryTextHex, fontWeight: 600 }}>
                  {card.subheadline}
                </div>
              )}
            </div>

            {/* Dynamic Slide Body */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2vh', minHeight: 0 }}>
              {card.heroValue && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: '1.6vw',
                    padding: '2vh 2.4vw',
                    borderRadius: '1.6vh',
                    backgroundColor: theme.backgroundHex,
                    border: `2px solid ${slideAccent}`,
                  }}
                >
                  <span
                    style={{
                      fontSize: '7.5vh',
                      fontWeight: 900,
                      color: slideAccent,
                      lineHeight: 1,
                      fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                    }}
                  >
                    {card.heroValue}
                  </span>
                  {card.heroLabel && (
                    <span style={{ fontSize: '2.8vh', fontWeight: 700, color: theme.primaryTextHex }}>
                      {card.heroLabel}
                    </span>
                  )}
                </div>
              )}

              {card.podium && card.podium.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(3, card.podium.length)}, 1fr)`, gap: '1.6vw' }}>
                  {card.podium.slice(0, 3).map((p) => (
                    <div
                      key={`${p.rank}-${p.teamName}`}
                      style={{
                        padding: '2vh 1.6vw',
                        borderRadius: '1.4vh',
                        backgroundColor: theme.backgroundHex,
                        border: `2px solid ${p.rank === 1 ? '#f59e0b' : theme.cardBorderHex}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.6vh',
                      }}
                    >
                      <span style={{ fontSize: '2.2vh', fontWeight: 900, color: p.rank === 1 ? '#f59e0b' : slideAccent }}>
                        #{formatNumerals(p.rank, effectiveDevanagari)}
                      </span>
                      <span style={{ fontSize: '2.7vh', fontWeight: 800, lineHeight: 1.2 }}>{p.teamName}</span>
                      <span style={{ fontSize: '1.8vh', color: theme.secondaryTextHex }}>{p.schoolName}</span>
                      <span
                        style={{
                          fontSize: '3.4vh',
                          fontWeight: 900,
                          color: slideAccent,
                          marginTop: '0.4vh',
                          fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                        }}
                      >
                        {formatNumerals(p.scorePts, effectiveDevanagari)} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {card.bars && card.bars.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2vh' }}>
                  {card.bars.slice(0, 5).map((b) => {
                    const pct = Math.max(4, Math.min(100, Math.round((b.value / Math.max(1, b.max)) * 100)));
                    return (
                      <div key={b.label} style={{ display: 'flex', flexDirection: 'column', gap: '0.4vh' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '2.2vh', fontWeight: 700 }}>
                          <span>{b.label}</span>
                          <span style={{ color: slideAccent, fontFamily: "'JetBrains Mono', monospace" }}>{b.display}</span>
                        </div>
                        <div style={{ height: '1.3vh', borderRadius: '999px', backgroundColor: 'rgba(148,163,184,0.22)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, borderRadius: '999px', backgroundColor: slideAccent }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {card.stats && card.stats.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, card.stats.length)}, 1fr)`, gap: '1.4vw' }}>
                  {card.stats.slice(0, 4).map((st) => (
                    <div
                      key={st.label}
                      style={{
                        padding: '1.6vh 1.4vw',
                        borderRadius: '1.2vh',
                        backgroundColor: theme.backgroundHex,
                        border: `1.5px solid ${theme.cardBorderHex}`,
                      }}
                    >
                      <div style={{ fontSize: '1.7vh', color: theme.secondaryTextHex, fontWeight: 700 }}>{st.label}</div>
                      <div
                        style={{
                          fontSize: '3.4vh',
                          fontWeight: 900,
                          color: slideAccent,
                          marginTop: '0.3vh',
                          fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                        }}
                      >
                        {st.value}
                      </div>
                      {st.sub && <div style={{ fontSize: '1.5vh', color: theme.secondaryTextHex, marginTop: '0.2vh' }}>{st.sub}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Badges / Quote */}
            {(card.quote || (card.badges && card.badges.length > 0)) && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1.5vw',
                  borderTop: `1px solid ${theme.cardBorderHex}`,
                  paddingTop: '1.2vh',
                }}
              >
                {card.quote && (
                  <div style={{ fontSize: '2vh', fontStyle: 'italic', color: theme.secondaryTextHex }}>
                    “{card.quote}”
                  </div>
                )}
                {card.badges && card.badges.length > 0 && (
                  <div style={{ display: 'flex', gap: '0.6vw', flexWrap: 'wrap' }}>
                    {card.badges.slice(0, 4).map((badge) => (
                      <span
                        key={badge}
                        style={{
                          padding: '0.4vh 1vw',
                          borderRadius: '999px',
                          backgroundColor: theme.backgroundHex,
                          border: `1.5px solid ${slideAccent}`,
                          fontSize: '1.7vh',
                          fontWeight: 700,
                        }}
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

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
