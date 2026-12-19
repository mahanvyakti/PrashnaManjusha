import React from 'react';
import type { LanguageCode, PublicAudienceProjection } from '@quiz/contracts';
import type { BentoThemeTokens } from '../bento/ContrastValidator';
import { formatNumerals, formatScoreHalfPoints } from '../i18n/translations';

export interface AudienceTournamentBracketViewProps {
  bracket: NonNullable<PublicAudienceProjection['tournamentBracketView']>;
  theme: BentoThemeTokens;
  language: LanguageCode;
  useDevanagariNumerals: boolean;
}

const BRACKET_STRINGS: Record<
  LanguageCode,
  {
    title: string;
    topAdvance: (n: number) => string;
    finalWinner: (n: number) => string;
    live: string;
    done: string;
    pending: string;
    championBanner: string;
  }
> = {
  mr: {
    title: 'स्पर्धा ब्रॅकेट व सामने',
    topAdvance: (n) => `अव्वल ${n} संघ पुढे`,
    finalWinner: (n) => `अंतिम विजेते (${n})`,
    live: 'थेट सुरू',
    done: 'पूर्ण',
    pending: 'आगामी',
    championBanner: '🏆 अंतिम विजेता',
  },
  hi: {
    title: 'प्रतियोगिता ब्रैकेट एवं मैच',
    topAdvance: (n) => `शीर्ष ${n} आगे`,
    finalWinner: (n) => `अंतिम विजेता (${n})`,
    live: 'लाइव',
    done: 'पूर्ण',
    pending: 'आगामी',
    championBanner: '🏆 अंतिम विजेता',
  },
  en: {
    title: 'Official Tournament Bracket',
    topAdvance: (n) => `Top ${n} Advance`,
    finalWinner: (n) => `Top ${n} Winner${n === 1 ? '' : 's'}`,
    live: 'LIVE',
    done: 'DONE',
    pending: 'UPCOMING',
    championBanner: '🏆 Champion',
  },
};

export const AudienceTournamentBracketView: React.FC<AudienceTournamentBracketViewProps> = ({
  bracket,
  theme,
  language,
  useDevanagariNumerals,
}) => {
  const S = BRACKET_STRINGS[language] ?? BRACKET_STRINGS.en;
  const maxMatchesInAnyRound = Math.max(1, ...bracket.rounds.map((r) => r.matches.length));
  const isDense = maxMatchesInAnyRound >= 4;
  const slotFont = isDense ? '1.45vh' : maxMatchesInAnyRound >= 2 ? '1.75vh' : '2.1vh';
  const slotPad = isDense ? '0.38vh 0.6vw' : '0.6vh 0.8vw';

  return (
    <div
      data-testid="screen-TOURNAMENT_BRACKET"
      style={{
        gridColumn: 'span 12',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.2vh',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: `2px solid ${theme.cardBorderHex}`,
          paddingBottom: '0.8vh',
        }}
      >
        <h1 style={{ fontSize: '3.4vh', fontWeight: 900, margin: 0, color: theme.primaryTextHex }}>
          {S.title}
        </h1>
        <span
          style={{
            fontSize: '1.8vh',
            fontWeight: 800,
            color: theme.accentBrandHex,
            fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
          }}
        >
          {formatNumerals(bracket.rounds.length, useDevanagariNumerals)}{' '}
          {language === 'mr' ? 'फेऱ्या' : language === 'hi' ? 'राउंड' : 'Rounds'}
        </span>
      </div>

      {/* Multi-Round Horizontal Bracket Columns */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, bracket.rounds.length)}, minmax(0, 1fr))`,
          gap: '1.8vw',
          alignItems: 'stretch',
          overflow: 'hidden',
        }}
      >
        {bracket.rounds.map((round, rIdx) => {
          const isLastCol = rIdx === bracket.rounds.length - 1;
          return (
            <div
              key={round.roundId}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9vh',
                minHeight: 0,
                position: 'relative',
              }}
            >
              {/* Round Column Header */}
              <div
                style={{
                  backgroundColor: theme.cardSurfaceHex,
                  border: `1.5px solid ${round.isFinalRound ? theme.accentBrandHex : theme.cardBorderHex}`,
                  borderRadius: '1vh',
                  padding: '0.7vh 0.9vw',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5vw',
                  flexShrink: 0,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '1.85vh', fontWeight: 900, color: theme.primaryTextHex, lineHeight: 1.15 }}>
                    {round.roundTitle}
                  </div>
                  <div style={{ fontSize: '1.35vh', fontWeight: 700, color: theme.accentBrandHex, marginTop: '0.15vh' }}>
                    {round.isFinalRound
                      ? S.finalWinner(round.advanceCount)
                      : S.topAdvance(round.advanceCount)}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '1.35vh',
                    fontWeight: 800,
                    padding: '0.25vh 0.6vw',
                    borderRadius: '999px',
                    backgroundColor: theme.backgroundHex,
                    border: `1px solid ${theme.cardBorderHex}`,
                    color: theme.secondaryTextHex,
                    flexShrink: 0,
                  }}
                >
                  {formatNumerals(round.matches.length, useDevanagariNumerals)}M
                </span>
              </div>

              {/* Match Cards Stack (evenly spaced vertically for tree symmetry) */}
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-around',
                  gap: isDense ? '0.65vh' : '1.2vh',
                }}
              >
                {round.matches.map((match) => {
                  const statusColor =
                    match.status === 'LIVE'
                      ? theme.accentBrandHex
                      : match.status === 'COMPLETED'
                      ? theme.correctTileBorderHex
                      : theme.cardBorderHex;
                  const statusLabel =
                    match.status === 'LIVE' ? S.live : match.status === 'COMPLETED' ? S.done : S.pending;

                  return (
                    <div
                      key={match.matchId}
                      style={{
                        backgroundColor: theme.cardSurfaceHex,
                        border: `2px solid ${statusColor}`,
                        borderRadius: '1.1vh',
                        overflow: 'hidden',
                        position: 'relative',
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      {/* Match Card Top Strip */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: isDense ? '0.35vh 0.65vw' : '0.55vh 0.8vw',
                          backgroundColor: theme.backgroundHex,
                          borderBottom: `1px solid ${theme.cardBorderHex}`,
                        }}
                      >
                        <span style={{ fontSize: isDense ? '1.35vh' : '1.55vh', fontWeight: 800, color: theme.primaryTextHex }}>
                          {match.title}
                        </span>
                        <span
                          style={{
                            fontSize: '1.2vh',
                            fontWeight: 800,
                            color: match.status === 'LIVE' ? theme.accentBrandHex : match.status === 'COMPLETED' ? theme.correctTileBorderHex : theme.secondaryTextHex,
                          }}
                        >
                          {match.status === 'LIVE' ? '● ' : match.status === 'COMPLETED' ? '✓ ' : ''}
                          {statusLabel}
                        </span>
                      </div>

                      {/* Team Rows */}
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        {match.slots.map((slot, sIdx) => (
                          <div
                            key={slot.slotId}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '0.6vw',
                              padding: slotPad,
                              borderTop: sIdx > 0 ? `1px solid ${theme.cardBorderHex}` : 'none',
                              backgroundColor: slot.isAdvancing
                                ? 'rgba(34, 197, 94, 0.16)'
                                : 'transparent',
                              opacity: slot.isEliminated ? 0.48 : slot.isPlaceholder ? 0.72 : 1,
                            }}
                          >
                            <div
                              style={{
                                minWidth: 0,
                                flex: 1,
                                fontSize: slotFont,
                                fontWeight: slot.isAdvancing ? 900 : slot.isPlaceholder ? 600 : 700,
                                fontStyle: slot.isPlaceholder ? 'italic' : 'normal',
                                color: slot.isAdvancing ? theme.correctTileBorderHex : theme.primaryTextHex,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {slot.isAdvancing ? '★ ' : ''}
                              {slot.label}
                            </div>
                            <span
                              style={{
                                fontSize: slotFont,
                                fontWeight: 900,
                                fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                                color: slot.isAdvancing ? theme.accentBrandHex : theme.secondaryTextHex,
                                flexShrink: 0,
                              }}
                            >
                              {slot.isPlaceholder
                                ? 'TBD'
                                : match.status === 'PENDING' && slot.scoreHalfPoints === 0
                                ? '—'
                                : formatScoreHalfPoints(slot.scoreHalfPoints, useDevanagariNumerals)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Subtle stage progression connector indicator */}
              {!isLastCol && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    right: '-1.2vw',
                    top: '52%',
                    transform: 'translateY(-50%)',
                    fontSize: '2.4vh',
                    fontWeight: 900,
                    color: theme.accentBrandHex,
                    opacity: 0.75,
                    pointerEvents: 'none',
                  }}
                >
                  ➔
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
