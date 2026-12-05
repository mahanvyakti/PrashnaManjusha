import React from 'react';
import type { LanguageCode } from '@quiz/contracts';
import {
  HIGH_CONTRAST_DARK_THEME,
  HIGH_CONTRAST_LIGHT_THEME,
  getWashedOutProjectorFilterCss,
  type BentoThemeTokens,
} from './ContrastValidator';
import { formatNumerals, formatScoreHalfPoints, UI_TRANSLATIONS } from '../i18n/translations';

export interface AudienceViewportShellProps {
  themeMode?: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
  language?: LanguageCode;
  useDevanagariNumerals?: boolean;
  washedOutSimulatorEnabled?: boolean;
  isPracticeMode?: boolean;
  organizationName?: string;
  eventTitle?: string;
  roundTitle?: string;
  questionCounterText?: string;
  activeTeamBadge?: string;
  passedToTeamBadge?: string;
  scoreDeltaBadge?: {
    teamId: string;
    teamLabel: string;
    deltaHalfPoints: number;
    newTotalHalfPoints: number;
    outcome: 'CORRECT' | 'PARTIAL' | 'WRONG' | 'NO_ANSWER';
  } | null;
  timerRemainingMs?: number;
  timerStatus?: 'IDLE' | 'RUNNING' | 'PAUSED' | 'EXPIRED';
  sponsorFooterText?: string;
  children: React.ReactNode;
}

export const AudienceViewportShell: React.FC<AudienceViewportShellProps> = ({
  themeMode = 'HIGH_CONTRAST_DARK',
  language = 'mr',
  useDevanagariNumerals = false,
  washedOutSimulatorEnabled = false,
  isPracticeMode = false,
  organizationName = 'प्रश्नमंजुषा (PrashnaManjusha)',
  eventTitle,
  roundTitle,
  questionCounterText,
  activeTeamBadge,
  passedToTeamBadge,
  scoreDeltaBadge,
  timerRemainingMs,
  timerStatus = 'IDLE',
  sponsorFooterText,
  children,
}) => {
  const theme: BentoThemeTokens =
    themeMode === 'HIGH_CONTRAST_LIGHT' ? HIGH_CONTRAST_LIGHT_THEME : HIGH_CONTRAST_DARK_THEME;
  const strings = UI_TRANSLATIONS[language] ?? UI_TRANSLATIONS.mr;

  const timerSeconds =
    typeof timerRemainingMs === 'number' ? Math.max(0, Math.ceil(timerRemainingMs / 1000)) : null;
  const isCriticalTimer = timerSeconds !== null && timerSeconds <= 5 && timerStatus === 'RUNNING';

  return (
    <div
      data-testid="audience-viewport-shell"
      data-theme={theme.id}
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: '5vh 5vw', // Mandatory 5% overscan safe margin (FR-U-001, EARS-U-001)
        backgroundColor: theme.backgroundHex,
        color: theme.primaryTextHex,
        fontFamily: "'Noto Sans Devanagari', 'Inter', system-ui, sans-serif",
        lineHeight: 1.48, // Prevents Devanagari upper/lower matra clipping (FR-U-002)
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'hidden',
        position: 'relative',
        filter: getWashedOutProjectorFilterCss(washedOutSimulatorEnabled),
      }}
    >
      {/* Practice Mode Diagonal Watermark (FR-PR-001) */}
      {isPracticeMode && (
        <div
          data-testid="practice-mode-watermark"
          style={{
            position: 'absolute',
            top: '1.2vh',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'var(--color-accent)',
            color: 'var(--color-accent-ink)',
            fontWeight: 800,
            fontSize: '2.2vh',
            padding: '0.4vh 2vw',
            borderRadius: '999px',
            zIndex: 50,
            letterSpacing: '0.04em',
          }}
        >
          {strings.practiceModeWatermark}
        </div>
      )}

      {/* Top Bento Status Header */}
      <header
        data-testid="audience-bento-header"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(12, 1fr)',
          gap: '1.5vw',
          alignItems: 'center',
          minHeight: '11vh',
          marginBottom: '2vh',
        }}
      >
        {/* Cols 1-5: Organization & Round Info */}
        <div
          style={{
            gridColumn: 'span 5',
            backgroundColor: theme.cardSurfaceHex,
            border: `2px solid ${theme.cardBorderHex}`,
            borderRadius: '1.4vh',
            padding: '1.2vh 1.6vw',
          }}
        >
          <div style={{ fontSize: '2.4vh', fontWeight: 700, color: theme.accentBrandHex }}>
            {organizationName}
            {eventTitle ? ` • ${eventTitle}` : ''}
          </div>
          <div style={{ fontSize: '3vh', fontWeight: 800 }}>
            {roundTitle ?? strings.appName}
            {questionCounterText ? ` : ${questionCounterText}` : ''}
          </div>
        </div>

        {/* Cols 6-9: Active / Passed Team Ownership Banner */}
        <div
          style={{
            gridColumn: 'span 4',
            backgroundColor: theme.cardSurfaceHex,
            border: `2px solid ${
              scoreDeltaBadge
                ? scoreDeltaBadge.outcome === 'CORRECT' || scoreDeltaBadge.outcome === 'PARTIAL'
                  ? theme.correctTileBorderHex
                  : theme.wrongTileBorderHex
                : passedToTeamBadge
                ? 'var(--color-accent)'
                : theme.cardBorderHex
            }`,
            borderRadius: '1.4vh',
            padding: '1.2vh 1.6vw',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1vw',
          }}
        >
          {activeTeamBadge ? (
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '2.2vh', color: theme.secondaryTextHex }}>
                {passedToTeamBadge ? strings.passedToTeamLabel : strings.activeTeamLabel}
              </div>
              <div style={{ fontSize: '3vh', fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {passedToTeamBadge ? `${activeTeamBadge} ➔ ${passedToTeamBadge}` : activeTeamBadge}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: '2.8vh', fontWeight: 700, color: theme.secondaryTextHex }}>
              {strings.appName}
            </div>
          )}

          {scoreDeltaBadge && (
            <div
              data-testid="audience-score-delta-badge"
              style={{
                flexShrink: 0,
                backgroundColor:
                  scoreDeltaBadge.outcome === 'CORRECT' || scoreDeltaBadge.outcome === 'PARTIAL'
                    ? theme.correctTileBgHex
                    : theme.wrongTileBgHex,
                border: `2px solid ${
                  scoreDeltaBadge.outcome === 'CORRECT' || scoreDeltaBadge.outcome === 'PARTIAL'
                    ? theme.correctTileBorderHex
                    : theme.wrongTileBorderHex
                }`,
                borderRadius: '1vh',
                padding: '0.6vh 1vw',
                textAlign: 'right',
                fontFamily: "'JetBrains Mono', 'Noto Sans Devanagari', monospace",
              }}
            >
              <div style={{ fontSize: '3vh', fontWeight: 900, lineHeight: 1.15 }}>
                {scoreDeltaBadge.deltaHalfPoints > 0 ? '+' : ''}
                {formatScoreHalfPoints(scoreDeltaBadge.deltaHalfPoints, useDevanagariNumerals)}{' '}
                {language === 'mr' ? 'गुण' : language === 'hi' ? 'अंक' : 'pts'}
              </div>
              <div style={{ fontSize: '1.8vh', color: theme.secondaryTextHex, fontWeight: 700 }}>
                {language === 'mr' ? 'एकूण:' : language === 'hi' ? 'कुल:' : 'Total:'}{' '}
                {formatScoreHalfPoints(scoreDeltaBadge.newTotalHalfPoints, useDevanagariNumerals)}
              </div>
            </div>
          )}
        </div>

        {/* Cols 10-12: Giant 8vh Countdown Timer */}
        <div
          data-testid="audience-giant-timer"
          style={{
            gridColumn: 'span 3',
            backgroundColor: isCriticalTimer ? 'var(--color-bad-soft)' : theme.cardSurfaceHex,
            border: `3px solid ${isCriticalTimer ? 'var(--color-bad)' : theme.cardBorderHex}`,
            borderRadius: '1.4vh',
            padding: '0.6vh 1.2vw',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: '8vh', // Mandatory 8vh minimum timer height (FR-U-002)
              lineHeight: 1.05,
              fontWeight: 900,
              fontFamily: "var(--font-outlier), 'JetBrains Mono', monospace",
              color: isCriticalTimer ? 'var(--color-bad)' : theme.primaryTextHex,
            }}
          >
            {timerSeconds !== null
              ? `${formatNumerals(timerSeconds, useDevanagariNumerals)}s`
              : '--'}
          </div>
        </div>
      </header>

      {/* Main 12-Column Bento Stage Body */}
      <main
        data-testid="audience-bento-stage"
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(12, 1fr)',
          gap: '1.8vh 1.5vw',
          alignContent: 'stretch',
          overflow: 'hidden',
        }}
      >
        {children}
      </main>

      {/* Sponsor / Event Footer (FR-W-003) */}
      {sponsorFooterText && (
        <footer
          data-testid="audience-bento-footer"
          style={{
            marginTop: '1.5vh',
            paddingTop: '1vh',
            borderTop: `1px solid ${theme.cardBorderHex}`,
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '2.2vh',
            color: theme.secondaryTextHex,
          }}
        >
          <span>{sponsorFooterText}</span>
          <span>{strings.appName}</span>
        </footer>
      )}
    </div>
  );
};
