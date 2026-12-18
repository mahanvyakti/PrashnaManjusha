import React from 'react';
import type { BuzzerState, LanguageCode, QuizStageBranding, StageTemplateConfig } from '@quiz/contracts';
import {
  HIGH_CONTRAST_DARK_THEME,
  HIGH_CONTRAST_LIGHT_THEME,
  getWashedOutProjectorFilterCss,
  type BentoThemeTokens,
} from './ContrastValidator';
import { formatNumerals, formatScoreHalfPoints, UI_TRANSLATIONS } from '../i18n/translations';

export interface AudienceViewportShellProps {
  themeMode?: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
  stageTemplate?: StageTemplateConfig;
  stageBranding?: QuizStageBranding;
  buzzerState?: BuzzerState;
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
  timerTotalDurationMs?: number;
  timerStatus?: 'IDLE' | 'RUNNING' | 'PAUSED' | 'EXPIRED';
  sponsorFooterText?: string;
  children: React.ReactNode;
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

export const AudienceViewportShell: React.FC<AudienceViewportShellProps> = ({
  themeMode = 'HIGH_CONTRAST_DARK',
  stageTemplate,
  stageBranding,
  buzzerState,
  language = 'mr',
  useDevanagariNumerals = false,
  washedOutSimulatorEnabled = false,
  isPracticeMode = false,
  organizationName,
  eventTitle,
  roundTitle,
  questionCounterText,
  activeTeamBadge,
  passedToTeamBadge,
  scoreDeltaBadge,
  timerRemainingMs,
  timerTotalDurationMs,
  timerStatus = 'IDLE',
  sponsorFooterText,
  children,
}) => {
  const baseTheme: BentoThemeTokens =
    themeMode === 'HIGH_CONTRAST_LIGHT' ? HIGH_CONTRAST_LIGHT_THEME : HIGH_CONTRAST_DARK_THEME;
  const isCustomOrKbc = Boolean(stageTemplate && stageTemplate.visualPreset !== 'SCHOOL_CLASSIC');
  const theme: BentoThemeTokens = isCustomOrKbc && stageTemplate
    ? {
        ...baseTheme,
        backgroundHex: stageTemplate.backgroundHex,
        cardSurfaceHex: stageTemplate.surfaceHex,
        cardBorderHex: stageTemplate.borderHex,
        accentBrandHex: stageTemplate.accentHex,
        primaryTextHex: stageTemplate.textHex,
        secondaryTextHex: stageTemplate.mutedTextHex,
        correctTileBgHex: stageTemplate.optionCorrectHex,
        correctTileBorderHex: '#86efac',
        correctTileTextHex: pickContrastInk(stageTemplate.optionCorrectHex),
        wrongTileBgHex: stageTemplate.optionWrongHex,
        wrongTileBorderHex: '#fca5a5',
        wrongTileTextHex: pickContrastInk(stageTemplate.optionWrongHex),
      }
    : baseTheme;
  const strings = UI_TRANSLATIONS[language] ?? UI_TRANSLATIONS.mr;
  const branding: QuizStageBranding = {
    ...(stageTemplate?.defaultBranding || {}),
    ...(stageBranding || {}),
  };
  const placement = branding.placement || stageTemplate?.brandingPlacement || 'TOP_RIBBON';
  const rawTributeNameAlias = (branding as any).tributeName;
  const rawTributeSubAlias = (branding as any).tributeSubtitle;
  const resolvedTributeName =
    branding.presidentTributeNameLocalized?.[language] ||
    (typeof rawTributeNameAlias === 'object' ? rawTributeNameAlias?.[language] : rawTributeNameAlias) ||
    branding.presidentTributeName ||
    branding.presidentTributeNameLocalized?.mr ||
    branding.presidentTributeNameLocalized?.en ||
    (typeof rawTributeNameAlias === 'object' ? rawTributeNameAlias?.mr || rawTributeNameAlias?.en : undefined);
  const resolvedTributeSubtitle =
    branding.presidentTributeSubtitleLocalized?.[language] ||
    (typeof rawTributeSubAlias === 'object' ? rawTributeSubAlias?.[language] : rawTributeSubAlias) ||
    branding.presidentTributeSubtitle ||
    branding.presidentTributeSubtitleLocalized?.mr ||
    branding.presidentTributeSubtitleLocalized?.en ||
    (typeof rawTributeSubAlias === 'object' ? rawTributeSubAlias?.mr || rawTributeSubAlias?.en : undefined);
  const hasLogo = Boolean(branding.schoolLogoUrl);
  const hasPortrait = Boolean(branding.presidentPortraitUrl || resolvedTributeName);
  const logoScale = Math.max(0.7, Math.min(1.6, branding.schoolLogoScale ?? 1));
  const schoolNameScale = Math.max(0.75, Math.min(1.6, branding.schoolNameScale ?? 1));
  const portraitScale = Math.max(0.8, Math.min(1.6, branding.presidentPortraitScale ?? 1));
  const tributeScale = Math.max(0.75, Math.min(1.5, branding.tributeTextScale ?? 1));
  const effectiveFooterText =
    branding.footerText !== undefined ? branding.footerText.trim() : (sponsorFooterText || '').trim();
  const isKbc = stageTemplate?.visualPreset === 'KBC_CLASSIC';
  const isKbcTimer = stageTemplate?.timerStyle === 'KBC_ARC';

  const timerSeconds =
    typeof timerRemainingMs === 'number' ? Math.max(0, Math.ceil(timerRemainingMs / 1000)) : null;
  const isCriticalTimer = timerSeconds !== null && timerSeconds <= 5 && timerStatus === 'RUNNING';
  const hasPortraitSlot = placement !== 'SIDE_RAIL' && hasPortrait;
  const hasTimerSlot = timerSeconds !== null;
  const headerGridColumns = hasPortraitSlot
    ? hasTimerSlot
      ? 'minmax(0, 4.1fr) minmax(0, 3.2fr) auto minmax(0, 3.5fr)'
      : 'minmax(0, 4.2fr) minmax(0, 2.6fr) minmax(0, 3.8fr)'
    : 'repeat(12, 1fr)';

  return (
    <div
      data-testid="audience-viewport-shell"
      data-theme={theme.id}
      data-stage-template={stageTemplate?.id || 'tpl-school-classic'}
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: '5vh 5vw', // Mandatory 5% overscan safe margin (FR-U-001, EARS-U-001)
        backgroundColor: theme.backgroundHex,
        color: theme.primaryTextHex,
        fontFamily: "'Plus Jakarta Sans', 'Anek Devanagari', 'Inter', 'Noto Sans Devanagari', system-ui, sans-serif",
        lineHeight: 1.48, // Prevents Devanagari upper/lower matra clipping (FR-U-002)
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'hidden',
        position: 'relative',
        filter: getWashedOutProjectorFilterCss(washedOutSimulatorEnabled),
      }}
    >
      {/* Optional Custom Background Image or Watermark (Safe behind stage content) */}
      {(branding.backgroundImageUrl || (placement === 'WATERMARK' && branding.presidentPortraitUrl)) && (
        <div
          data-testid="audience-stage-background"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `url(${branding.backgroundImageUrl || branding.presidentPortraitUrl})`,
            backgroundSize: placement === 'WATERMARK' && !branding.backgroundImageUrl ? 'contain' : 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            opacity: branding.backgroundOpacity ?? (placement === 'WATERMARK' ? 0.14 : 0.18),
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}

      {/* KBC Authentic Studio Vertical Spotlight Pillars & Gold Frame */}
      {isKbc && (
        <>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'radial-gradient(ellipse 65% 55% at 50% 24%, rgba(126, 34, 206, 0.42) 0%, rgba(45, 14, 96, 0.25) 45%, rgba(13, 4, 30, 0.92) 100%)',
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: '1.8vh 1.8vw',
              border: `1.5px solid ${theme.cardBorderHex}`,
              borderRadius: '1.4vh',
              opacity: 0.4,
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
        </>
      )}
      {/* Practice Mode Diagonal Watermark (FR-PR-001) */}
      {isPracticeMode && (
        <div
          data-testid="practice-mode-watermark"
          style={{
            position: 'absolute',
            top: '1.2vh',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: theme.accentBrandHex,
            color: pickContrastInk(theme.accentBrandHex),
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

      {/* Top Bento Status Header (Zero-Overlap Safe Zones: Emblem+Org Left, Team+Clock Center, President Right) */}
      <header
        data-testid="audience-bento-header"
        style={{
          display: 'grid',
          gridTemplateColumns: headerGridColumns,
          gap: '1.1vw',
          alignItems: 'stretch',
          minHeight: '13.2vh',
          marginBottom: '1.6vh',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {/* Zone 1: School Emblem + Organization & Round Info */}
        <div
          style={{
            gridColumn: hasPortraitSlot ? 'auto' : hasTimerSlot ? 'span 5' : 'span 7',
            backgroundColor: theme.cardSurfaceHex,
            border: `2px solid ${theme.cardBorderHex}`,
            borderRadius: '1.4vh',
            padding: '1vh 1.2vw',
            display: 'flex',
            alignItems: 'center',
            gap: '1vw',
            minWidth: 0,
          }}
        >
          {hasLogo && (
            <img
              data-testid="audience-school-logo"
              src={branding.schoolLogoUrl}
              alt="School Emblem"
              style={{
                height: `${(10.2 * logoScale).toFixed(2)}vh`,
                width: `${(10.2 * logoScale).toFixed(2)}vh`,
                maxHeight: '15.5vh',
                maxWidth: '15.5vh',
                objectFit: 'contain',
                borderRadius: '0.9vh',
                flexShrink: 0,
                backgroundColor: 'rgba(255,255,255,0.08)',
                padding: '0.35vh',
              }}
            />
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              data-testid="audience-school-name"
              style={{
                fontSize: `${(2.7 * schoolNameScale).toFixed(2)}vh`,
                fontWeight: 800,
                color: theme.accentBrandHex,
                lineHeight: 1.22,
                whiteSpace: 'normal',
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
              }}
            >
              {organizationName}
            </div>
            <div
              style={{
                fontSize: '2.35vh',
                fontWeight: 800,
                lineHeight: 1.22,
                marginTop: '0.25vh',
                whiteSpace: 'normal',
                overflowWrap: 'anywhere',
              }}
            >
              {roundTitle ?? strings.appName}
              {questionCounterText ? ` • ${questionCounterText}` : ''}
            </div>
          </div>
        </div>

        {/* Zone 2: Active / Passed Team OR Buzzer Status OR Event Banner */}
        <div
          style={{
            gridColumn: hasPortraitSlot ? 'auto' : hasTimerSlot ? 'span 4' : 'span 5',
            backgroundColor: theme.cardSurfaceHex,
            border: `2px solid ${
              buzzerState?.status === 'OPEN'
                ? theme.accentBrandHex
                : scoreDeltaBadge
                ? scoreDeltaBadge.outcome === 'CORRECT' || scoreDeltaBadge.outcome === 'PARTIAL'
                  ? theme.correctTileBorderHex
                  : theme.wrongTileBorderHex
                : passedToTeamBadge
                ? theme.accentBrandHex
                : theme.cardBorderHex
            }`,
            borderRadius: '1.4vh',
            padding: '1vh 1.2vw',
            display: 'flex',
            justifyContent: !activeTeamBadge && !(buzzerState && (buzzerState.status === 'OPEN' || buzzerState.status === 'CLAIMED')) ? 'center' : 'space-between',
            alignItems: 'center',
            gap: '0.8vw',
            minWidth: 0,
          }}
        >
          {buzzerState && buzzerState.status === 'OPEN' ? (
            <div data-testid="audience-buzzer-open-banner" style={{ minWidth: 0 }}>
              <div style={{ fontSize: '2vh', color: theme.accentBrandHex, fontWeight: 800, letterSpacing: '0.04em' }}>
                BUZZER ROUND
              </div>
              <div style={{ fontSize: '2.8vh', fontWeight: 900 }}>
                BUZZER OPEN — ALL TEAMS
              </div>
            </div>
          ) : buzzerState && buzzerState.status === 'CLAIMED' && buzzerState.claimedTeamName ? (
            <div data-testid="audience-buzzer-claimed-banner" style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '2.1vh', color: theme.accentBrandHex, fontWeight: 800, letterSpacing: '0.03em' }}>
                BUZZER CLAIMED
              </div>
              <div
                style={{
                  fontSize: buzzerState.claimedTeamName.length <= 22 ? '3.2vh' : buzzerState.claimedTeamName.length <= 36 ? '2.7vh' : '2.25vh',
                  fontWeight: 900,
                  lineHeight: 1.22,
                  marginTop: '0.35vh',
                  whiteSpace: 'normal',
                  wordBreak: 'break-word',
                }}
              >
                {buzzerState.claimedTeamName}
              </div>
            </div>
          ) : activeTeamBadge ? (() => {
            const fullTeamLabel = passedToTeamBadge ? `${activeTeamBadge} ➔ ${passedToTeamBadge}` : activeTeamBadge;
            const teamFontSize =
              fullTeamLabel.length <= 22
                ? '3.3vh'
                : fullTeamLabel.length <= 36
                ? '2.8vh'
                : fullTeamLabel.length <= 50
                ? '2.4vh'
                : '2.1vh';
            return (
              <div data-testid="audience-active-team-box" style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: '2.1vh',
                    fontWeight: 800,
                    color: theme.accentBrandHex,
                    lineHeight: 1.15,
                    letterSpacing: '0.02em',
                  }}
                >
                  {passedToTeamBadge ? strings.passedToTeamLabel : strings.activeTeamLabel}
                </div>
                <div
                  style={{
                    fontSize: teamFontSize,
                    fontWeight: 900,
                    lineHeight: 1.22,
                    marginTop: '0.4vh',
                    whiteSpace: 'normal',
                    wordBreak: 'break-word',
                  }}
                >
                  {fullTeamLabel}
                </div>
              </div>
            );
          })() : (
            <div style={{ textAlign: 'center', minWidth: 0, width: '100%' }}>
              <div
                style={{
                  fontSize: '2.9vh',
                  fontWeight: 900,
                  color: theme.primaryTextHex,
                  lineHeight: 1.2,
                  whiteSpace: 'normal',
                  overflowWrap: 'anywhere',
                }}
              >
                {strings.appName}
              </div>
              {eventTitle && (
                <div
                  style={{
                    fontSize: '1.75vh',
                    fontWeight: 600,
                    color: theme.secondaryTextHex,
                    marginTop: '0.35vh',
                    lineHeight: 1.2,
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {eventTitle}
                </div>
              )}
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
                fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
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

        {/* Zone 3: Giant 8vh Countdown Timer (Hidden cleanly on non-question screens like Round Summary / Podium) */}
        {timerSeconds !== null && (
        <div
          style={{
            gridColumn: placement !== 'SIDE_RAIL' && hasPortrait ? 'auto' : 'span 3',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            alignSelf: 'center',
          }}
        >
          {isKbcTimer ? (
            <div
              data-testid="audience-giant-timer"
              style={{
                position: 'relative',
                width: '13.5vh',
                height: '13.5vh',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg viewBox="0 0 140 140" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                <circle cx="70" cy="70" r="56" fill="#0c041c" stroke={theme.cardBorderHex} strokeWidth="2.5" />
                {Array.from({ length: 12 }).map((_, i) => (
                  <ellipse
                    key={i}
                    cx="70"
                    cy="70"
                    rx="44"
                    ry="13"
                    fill="none"
                    stroke={theme.cardBorderHex}
                    strokeWidth="0.6"
                    strokeOpacity="0.35"
                    transform={`rotate(${i * 15} 70 70)`}
                  />
                ))}
                {Array.from({ length: 36 }).map((_, i) => {
                  const angle = ((i * 10 - 90) * Math.PI) / 180;
                  const cx = 70 + Math.cos(angle) * 63;
                  const cy = 70 + Math.sin(angle) * 63;
                  const totalSec = timerTotalDurationMs && timerTotalDurationMs > 0 ? timerTotalDurationMs / 1000 : 30;
                  const ratio = timerSeconds !== null ? Math.max(0, Math.min(1, timerSeconds / totalSec)) : 1;
                  const lit = i / 36 < ratio;
                  const dotColor = i < 12 ? '#22c55e' : i < 26 ? '#facc15' : '#ef4444';
                  return (
                    <circle
                      key={i}
                      cx={cx}
                      cy={cy}
                      r={lit ? 2.8 : 2.1}
                      fill={lit ? dotColor : 'rgba(255,255,255,0.16)'}
                    />
                  );
                })}
              </svg>
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  fontSize: '5.8vh',
                  lineHeight: 1,
                  fontWeight: 900,
                  fontFamily: "var(--font-outlier), 'JetBrains Mono', monospace",
                  color: isCriticalTimer ? '#f87171' : '#ffffff',
                  textShadow: '0 2px 8px rgba(0,0,0,0.85)',
                }}
              >
                {timerSeconds !== null ? formatNumerals(timerSeconds, useDevanagariNumerals) : '--'}
              </div>
            </div>
          ) : (
            <div
              data-testid="audience-giant-timer"
              style={{
                width: '100%',
                minWidth: '10vw',
                backgroundColor: isCriticalTimer ? theme.wrongTileBgHex : theme.cardSurfaceHex,
                border: `3px solid ${isCriticalTimer ? theme.wrongTileBorderHex : theme.cardBorderHex}`,
                borderRadius: '1.4vh',
                padding: '0.6vh 1vw',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: '8vh', // Mandatory 8vh minimum timer height (FR-U-002)
                  lineHeight: 1.05,
                  fontWeight: 900,
                  fontFamily: "var(--font-outlier), 'JetBrains Mono', monospace",
                  color: isCriticalTimer ? theme.wrongTileTextHex : theme.primaryTextHex,
                }}
              >
                {timerSeconds !== null
                  ? `${formatNumerals(timerSeconds, useDevanagariNumerals)}s`
                  : '--'}
              </div>
            </div>
          )}
        </div>
        )}

        {/* Zone 4: Former School President Portrait + Tribute (Dedicated Right Column, Zero Overlap) */}
        {placement !== 'SIDE_RAIL' && hasPortrait && (
          <div
            data-testid="audience-president-tribute"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.9vw',
              backgroundColor: theme.cardSurfaceHex,
              border: `2px solid ${theme.accentBrandHex}`,
              borderRadius: '1.4vh',
              padding: '0.8vh 1.1vw',
              minWidth: 0,
            }}
          >
            {branding.presidentPortraitUrl && (
              <img
                data-testid="audience-president-portrait"
                src={branding.presidentPortraitUrl}
                alt={resolvedTributeName || 'Former School President'}
                style={{
                  height: `${(11.6 * portraitScale).toFixed(2)}vh`,
                  width: `${(10.2 * portraitScale).toFixed(2)}vh`,
                  maxHeight: '16.5vh',
                  maxWidth: '15vh',
                  objectFit: 'cover',
                  objectPosition: 'center top',
                  borderRadius: '0.9vh',
                  border: `2px solid ${theme.accentBrandHex}`,
                  flexShrink: 0,
                }}
              />
            )}
            {resolvedTributeName && (
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: `${(2.6 * tributeScale).toFixed(2)}vh`,
                    fontWeight: 800,
                    color: theme.accentBrandHex,
                    lineHeight: 1.22,
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                    wordBreak: 'break-word',
                  }}
                >
                  {resolvedTributeName}
                </div>
                {resolvedTributeSubtitle && (
                  <div
                    style={{
                      fontSize: `${(1.8 * tributeScale).toFixed(2)}vh`,
                      color: theme.secondaryTextHex,
                      lineHeight: 1.25,
                      marginTop: '0.3vh',
                      whiteSpace: 'normal',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {resolvedTributeSubtitle}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Stage Body (with optional Side Tribute Rail safe-zone) */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          gap: '1.6vw',
          position: 'relative',
          zIndex: 2,
          overflow: 'hidden',
        }}
      >
        <main
          data-testid="audience-bento-stage"
          style={{
            flex: 1,
            minWidth: 0,
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: 'repeat(12, 1fr)',
            gap: '1.8vh 1.5vw',
            alignContent: 'stretch',
            overflow: 'hidden',
          }}
        >
          {children}
        </main>

        {placement === 'SIDE_RAIL' && (hasPortrait || hasLogo) && (
          <aside
            data-testid="audience-president-tribute"
            style={{
              width: '15vw',
              minWidth: '150px',
              flexShrink: 0,
              backgroundColor: theme.cardSurfaceHex,
              border: `2px solid ${theme.accentBrandHex}`,
              borderRadius: '1.6vh',
              padding: '1.8vh 1.2vw',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '1.4vh',
            }}
          >
            {branding.presidentPortraitUrl && (
              <img
                src={branding.presidentPortraitUrl}
                alt={resolvedTributeName || 'Former School President'}
                style={{
                  width: '100%',
                  maxHeight: '28vh',
                  objectFit: 'cover',
                  borderRadius: '1.2vh',
                  border: `2px solid ${theme.accentBrandHex}`,
                }}
              />
            )}
            {resolvedTributeName && (
              <div>
                <div style={{ fontSize: '2.2vh', fontWeight: 800, color: theme.accentBrandHex }}>
                  {resolvedTributeName}
                </div>
                {resolvedTributeSubtitle && (
                  <div style={{ fontSize: '1.7vh', color: theme.secondaryTextHex, marginTop: '0.4vh' }}>
                    {resolvedTributeSubtitle}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Sponsor / Event Footer (FR-W-003 — Configurable per quiz, hidden when empty) */}
      {effectiveFooterText && (
        <footer
          data-testid="audience-bento-footer"
          style={{
            marginTop: '1.2vh',
            paddingTop: '0.8vh',
            borderTop: `1px solid ${theme.cardBorderHex}`,
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '2vh',
            color: theme.secondaryTextHex,
            position: 'relative',
            zIndex: 2,
          }}
        >
          <span>{effectiveFooterText}</span>
          <span>{strings.appName}</span>
        </footer>
      )}
    </div>
  );
};
