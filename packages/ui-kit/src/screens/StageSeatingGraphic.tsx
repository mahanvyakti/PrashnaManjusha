import React from 'react';
import type { LanguageCode } from '@quiz/contracts';
import { formatNumerals, formatScoreHalfPoints, UI_TRANSLATIONS } from '../i18n/translations';

export interface StageSeatingTeamItem {
  teamId: string;
  tableNumber: number;
  teamName: string;
  schoolName?: string;
  scoreHalfPoints?: number;
  isActiveTurn?: boolean;
  memberCount?: number;
}

export interface StageSeatingGraphicProps {
  teams: StageSeatingTeamItem[];
  roundAndMatchTitle?: string;
  language?: LanguageCode;
  useDevanagariNumerals?: boolean;
  compact?: boolean;
  accentHex?: string;
  surfaceHex?: string;
  borderHex?: string;
  textHex?: string;
  mutedTextHex?: string;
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

export const StageSeatingGraphic: React.FC<StageSeatingGraphicProps> = React.memo(({
  teams,
  roundAndMatchTitle,
  language = 'mr',
  useDevanagariNumerals = false,
  compact = false,
  accentHex = '#d4a14c',
  surfaceHex = '#171c28',
  borderHex = '#313a4d',
  textHex = '#f5f7fa',
  mutedTextHex = '#9ba7bc',
}) => {
  const strings = UI_TRANSLATIONS[language] ?? UI_TRANSLATIONS.mr;
  const sorted = [...teams].sort((a, b) => a.tableNumber - b.tableNumber);
  const count = Math.max(1, sorted.length);
  const cols = count <= 4 ? count : count <= 6 ? 3 : 4;

  return (
    <div
      data-testid="stage-seating-graphic"
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: compact ? '14px' : '2.2vh',
        padding: compact ? '14px' : '1.4vh 1vw',
        borderRadius: compact ? '12px' : '1.8vh',
        background:
          'radial-gradient(ellipse 85% 65% at 50% 10%, rgba(212, 161, 76, 0.14) 0%, rgba(16, 20, 32, 0.72) 55%, rgba(10, 12, 20, 0.9) 100%)',
        border: `1.5px solid ${borderHex}`,
        boxSizing: 'border-box',
      }}
    >
      {/* Top: Glowing Main Auditorium Projector Screen */}
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: compact ? '4px' : '0.6vh' }}>
        <div
          style={{
            width: compact ? '78%' : '68%',
            padding: compact ? '8px 14px' : '1.3vh 2vw',
            borderRadius: '0 0 18px 18px',
            border: `2px solid ${accentHex}`,
            borderTop: `4px solid ${accentHex}`,
            background: 'linear-gradient(180deg, rgba(212, 161, 76, 0.24) 0%, rgba(20, 26, 42, 0.92) 100%)',
            boxShadow: `0 12px 30px -8px ${accentHex}55`,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: compact ? '0.66rem' : '1.6vh',
              letterSpacing: '0.16em',
              fontWeight: 800,
              color: accentHex,
              textTransform: 'uppercase',
            }}
          >
            {strings.stageScreenLabel}
          </div>
          {roundAndMatchTitle && (
            <div style={{ fontSize: compact ? '0.84rem' : '2.3vh', fontWeight: 800, color: textHex, marginTop: '2px' }}>
              {roundAndMatchTitle}
            </div>
          )}
        </div>
        {/* Subtle projector light cone */}
        <div
          style={{
            width: compact ? '60%' : '54%',
            height: compact ? '10px' : '1.4vh',
            background: `linear-gradient(180deg, ${accentHex}28 0%, transparent 100%)`,
            clipPath: 'polygon(12% 0%, 88% 0%, 100% 100%, 0% 100%)',
          }}
        />
      </div>

      {/* Middle Stage Platform: Quizmaster Podium + Physical Contestant Tables (Table 1..K) */}
      <div
        style={{
          width: '100%',
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : 'auto minmax(0, 1fr)',
          gap: compact ? '10px' : '1.8vw',
          alignItems: 'center',
          padding: compact ? '10px' : '1.8vh 1.6vw',
          borderRadius: compact ? '10px' : '1.6vh',
          background: 'rgba(255, 255, 255, 0.03)',
          border: `1px dashed ${borderHex}`,
          boxSizing: 'border-box',
        }}
      >
        {/* Quizmaster / Conductor Podium */}
        <div
          style={{
            display: 'flex',
            flexDirection: compact ? 'row' : 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            padding: compact ? '6px 12px' : '1.6vh 1.1vw',
            borderRadius: '10px',
            backgroundColor: surfaceHex,
            border: `1.5px solid ${accentHex}88`,
            minWidth: compact ? undefined : '10vw',
          }}
        >
          <svg width={compact ? 26 : 38} height={compact ? 26 : 38} viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <circle cx="20" cy="11" r="6" fill={accentHex} />
            <path d="M9 28C9 22.5 13.5 19 20 19C26.5 19 31 22.5 31 28V31H9V28Z" fill={accentHex} fillOpacity="0.85" />
            <rect x="6" y="30" width="28" height="6" rx="2" fill={borderHex} stroke={accentHex} strokeWidth="1.5" />
          </svg>
          <span
            style={{
              fontSize: compact ? '0.7rem' : '1.5vh',
              fontWeight: 700,
              color: accentHex,
              textAlign: 'center',
            }}
          >
            {strings.quizmasterLabel}
          </span>
        </div>

        {/* Contestant Tables Grid (Physical Stage Tables 1..K facing screen & audience) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gap: compact ? '10px' : '1.4vw',
            width: '100%',
          }}
        >
          {sorted.map((team) => {
            const seatIcons = Math.max(2, Math.min(3, team.memberCount || 2));
            return (
              <div
                key={team.teamId}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: compact ? '5px' : '0.8vh',
                }}
              >
                {/* Participant Chair Silhouettes Seated Behind Desk */}
                <div style={{ display: 'flex', gap: compact ? '8px' : '0.9vw', alignItems: 'flex-end' }}>
                  {Array.from({ length: seatIcons }).map((_, sIdx) => (
                    <svg
                      key={sIdx}
                      width={compact ? 22 : 34}
                      height={compact ? 22 : 34}
                      viewBox="0 0 32 32"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle cx="16" cy="9" r="5" fill={team.isActiveTurn ? accentHex : mutedTextHex} />
                      <path
                        d="M7 25C7 20 11 16.5 16 16.5C21 16.5 25 20 25 25V27H7V25Z"
                        fill={team.isActiveTurn ? accentHex : mutedTextHex}
                        fillOpacity="0.85"
                      />
                    </svg>
                  ))}
                </div>

                {/* Physical Quiz Desk / Buzzer Podium */}
                <div
                  style={{
                    width: '100%',
                    padding: compact ? '8px 10px' : '1.5vh 1vw',
                    borderRadius: compact ? '8px' : '1.2vh',
                    backgroundColor: surfaceHex,
                    border: `2px solid ${team.isActiveTurn ? accentHex : borderHex}`,
                    boxShadow: team.isActiveTurn ? `0 0 22px -4px ${accentHex}99` : '0 6px 16px rgba(0,0,0,0.35)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    gap: compact ? '3px' : '0.5vh',
                    position: 'relative',
                    boxSizing: 'border-box',
                  }}
                >
                  {/* Top Desk Surface Lip */}
                  <div
                    style={{
                      width: '52%',
                      height: '4px',
                      borderRadius: '999px',
                      backgroundColor: team.isActiveTurn ? accentHex : borderHex,
                      marginBottom: '2px',
                    }}
                  />
                  <span
                    style={{
                      fontSize: compact ? '0.68rem' : '1.65vh',
                      fontWeight: 800,
                      padding: compact ? '1px 7px' : '0.25vh 0.7vw',
                      borderRadius: '999px',
                      backgroundColor: team.isActiveTurn ? accentHex : `${accentHex}24`,
                      color: team.isActiveTurn ? pickContrastInk(accentHex) : accentHex,
                    }}
                  >
                    {strings.tableLabel} {formatNumerals(team.tableNumber, useDevanagariNumerals)}
                  </span>
                  <div
                    style={{
                      fontSize: compact ? '0.78rem' : '2.1vh',
                      fontWeight: 800,
                      color: textHex,
                      lineHeight: 1.25,
                      wordBreak: 'break-word',
                    }}
                  >
                    {team.teamName}
                  </div>
                  {team.schoolName && (
                    <div
                      style={{
                        fontSize: compact ? '0.66rem' : '1.45vh',
                        color: mutedTextHex,
                        lineHeight: 1.2,
                      }}
                    >
                      {team.schoolName}
                    </div>
                  )}
                  {typeof team.scoreHalfPoints === 'number' && !compact && (
                    <div
                      style={{
                        marginTop: '0.3vh',
                        fontSize: '2.1vh',
                        fontWeight: 900,
                        fontFamily: "'JetBrains Mono', monospace",
                        color: accentHex,
                      }}
                    >
                      {formatScoreHalfPoints(team.scoreHalfPoints, useDevanagariNumerals)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom: Subtle Auditorium Audience Seating Rows for Venue Ambiance */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: compact ? '4px' : '0.6vh',
          opacity: 0.72,
        }}
      >
        <div style={{ display: 'flex', gap: compact ? '6px' : '0.9vw', justifyContent: 'center', flexWrap: 'wrap' }}>
          {Array.from({ length: compact ? 10 : 14 }).map((_, idx) => (
            <div
              key={idx}
              style={{
                width: compact ? '14px' : '1.4vw',
                height: compact ? '8px' : '0.9vh',
                borderRadius: '4px 4px 1px 1px',
                backgroundColor: borderHex,
              }}
            />
          ))}
        </div>
        <span
          style={{
            fontSize: compact ? '0.62rem' : '1.35vh',
            letterSpacing: '0.16em',
            color: mutedTextHex,
            fontWeight: 700,
            textTransform: 'uppercase',
          }}
        >
          {strings.audienceAreaLabel}
        </span>
      </div>
    </div>
  );
});
