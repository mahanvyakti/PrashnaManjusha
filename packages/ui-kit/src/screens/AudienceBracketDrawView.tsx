import React from 'react';
import type { LanguageCode, PublicAudienceProjection } from '@quiz/contracts';
import type { BentoThemeTokens } from '../bento/ContrastValidator';
import { formatNumerals } from '../i18n/translations';

export interface AudienceBracketDrawViewProps {
  draw: NonNullable<PublicAudienceProjection['bracketDrawState']>;
  theme: BentoThemeTokens;
  language: LanguageCode;
  useDevanagariNumerals: boolean;
}

const DRAW_STRINGS: Record<
  LanguageCode,
  {
    bracketTitle: string;
    seatingTitle: string;
    poolHeading: string;
    drawBadge: (num: number, seed: string) => string;
    waitingSlot: string;
    tablePrefix: string;
    assignedProgress: (done: number, total: number) => string;
    completeTag: string;
    animatingTag: string;
    readyTag: string;
  }
> = {
  mr: {
    bracketTitle: 'पारदर्शक संघ निवड व सामना सोडत (Live Draw)',
    seatingTitle: 'पारदर्शक टेबल क्रमांक सोडत (Live Draw)',
    poolHeading: 'सहभागी संघ यादी',
    drawBadge: (n, seed) => `सोडत #${n} · सीड ${seed}`,
    waitingSlot: 'निवडीच्या प्रतीक्षेत...',
    tablePrefix: 'टेबल',
    assignedProgress: (d, t) => `${d} / ${t} संघ निश्चित`,
    completeTag: '✓ सोडत पूर्ण',
    animatingTag: '🎲 निवड सुरू...',
    readyTag: 'सज्ज',
  },
  hi: {
    bracketTitle: 'पारदर्शी टीम एवं मैच ड्रॉ (Live Draw)',
    seatingTitle: 'पारदर्शी टेबल सीटिंग ड्रॉ (Live Draw)',
    poolHeading: 'प्रतिभागी टीम सूची',
    drawBadge: (n, seed) => `ड्रॉ #${n} · सीड ${seed}`,
    waitingSlot: 'चयन की प्रतीक्षा...',
    tablePrefix: 'टेबल',
    assignedProgress: (d, t) => `${d} / ${t} टीमें आवंटित`,
    completeTag: '✓ ड्रॉ पूर्ण',
    animatingTag: '🎲 चयन जारी...',
    readyTag: 'तैयार',
  },
  en: {
    bracketTitle: 'Live Transparent Bracket & Team Draw',
    seatingTitle: 'Live Transparent Stage Table Draw',
    poolHeading: 'Participating Teams Pool',
    drawBadge: (n, seed) => `Draw #${n} · Seed ${seed}`,
    waitingSlot: 'Awaiting draw...',
    tablePrefix: 'Table',
    assignedProgress: (d, t) => `${d} / ${t} Assigned`,
    completeTag: '✓ Draw Complete',
    animatingTag: '🎲 Drawing Live...',
    readyTag: 'Ready',
  },
};

export const AudienceBracketDrawView: React.FC<AudienceBracketDrawViewProps> = ({
  draw,
  theme,
  language,
  useDevanagariNumerals,
}) => {
  const S = DRAW_STRINGS[language] ?? DRAW_STRINGS.en;
  const matchCount = Math.max(1, draw.matches.length);
  const gridCols = matchCount <= 1 ? 1 : matchCount === 2 ? 2 : 2;
  const isDense = draw.matches.length >= 4 || draw.poolSlots.length > 12;

  return (
    <div
      data-testid="screen-BRACKET_DRAW_LIVE"
      style={{
        gridColumn: 'span 12',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.2vh',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      {/* Top Ceremony Banner */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1vw',
          borderBottom: `2px solid ${theme.cardBorderHex}`,
          paddingBottom: '0.8vh',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1vw', minWidth: 0 }}>
          <h1 style={{ fontSize: '3.2vh', fontWeight: 900, margin: 0, color: theme.primaryTextHex }}>
            {draw.isSingleMatchSeatingDraw ? S.seatingTitle : S.bracketTitle}
          </h1>
          <span
            style={{
              padding: '0.35vh 0.9vw',
              borderRadius: '999px',
              backgroundColor: theme.cardSurfaceHex,
              border: `1.5px solid ${theme.accentBrandHex}`,
              color: theme.accentBrandHex,
              fontSize: '1.6vh',
              fontWeight: 800,
              fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
              flexShrink: 0,
            }}
          >
            {S.drawBadge(draw.drawNumber, draw.seedCode)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8vw', flexShrink: 0 }}>
          <span
            style={{
              fontSize: '1.75vh',
              fontWeight: 800,
              color: theme.secondaryTextHex,
              fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
            }}
          >
            {S.assignedProgress(draw.revealedCount, draw.totalToReveal)}
          </span>
          <span
            style={{
              padding: '0.4vh 1vw',
              borderRadius: '999px',
              fontSize: '1.6vh',
              fontWeight: 900,
              backgroundColor: draw.phase === 'REVEALED' ? theme.correctTileBgHex : theme.cardSurfaceHex,
              color: draw.phase === 'REVEALED' ? theme.correctTileTextHex : theme.accentBrandHex,
              border: `1.5px solid ${draw.phase === 'REVEALED' ? theme.correctTileBorderHex : theme.accentBrandHex}`,
            }}
          >
            {draw.phase === 'REVEALED' ? S.completeTag : draw.phase === 'ANIMATING' ? S.animatingTag : S.readyTag}
          </span>
        </div>
      </div>

      {/* Main Split: Left Teams Pool (34%) | Right Match Draw Buckets (66%) */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 3.4fr) minmax(0, 6.6fr)',
          gap: '1.5vw',
          overflow: 'hidden',
        }}
      >
        {/* Left: Participating Teams Pool */}
        <div
          style={{
            backgroundColor: theme.cardSurfaceHex,
            border: `2px solid ${theme.cardBorderHex}`,
            borderRadius: '1.3vh',
            padding: '1.1vh 1vw',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.8vh',
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          <div style={{ fontSize: '1.8vh', fontWeight: 900, color: theme.accentBrandHex }}>
            {S.poolHeading} ({formatNumerals(draw.poolSlots.length, useDevanagariNumerals)})
          </div>
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: 'grid',
              gridTemplateColumns: draw.poolSlots.length > 8 ? 'repeat(2, minmax(0, 1fr))' : '1fr',
              gap: '0.55vh 0.6vw',
              alignContent: 'start',
              overflow: 'hidden',
            }}
          >
            {draw.poolSlots.map((slot) => {
              const isHighlighted = draw.highlightSlotId === slot.slotId;
              return (
                <div
                  key={slot.slotId}
                  style={{
                    padding: isDense ? '0.45vh 0.55vw' : '0.65vh 0.8vw',
                    borderRadius: '0.8vh',
                    backgroundColor: isHighlighted ? theme.accentBrandHex : theme.backgroundHex,
                    color: isHighlighted ? '#11141c' : theme.primaryTextHex,
                    border: `1.5px solid ${isHighlighted ? '#ffffff' : theme.cardBorderHex}`,
                    opacity: slot.isAssigned && !isHighlighted ? 0.34 : 1,
                    transform: isHighlighted ? 'scale(1.04)' : 'scale(1)',
                    transition: 'all 0.22s ease',
                    fontSize: isDense ? '1.35vh' : '1.65vh',
                    fontWeight: isHighlighted ? 900 : 700,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {slot.isAssigned ? '✓ ' : ''}
                  {slot.label}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Round 1 Match Draw Buckets */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
            gap: '1.1vh 1.2vw',
            alignContent: 'stretch',
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          {draw.matches.map((m) => (
            <div
              key={m.matchId}
              style={{
                backgroundColor: theme.cardSurfaceHex,
                border: `2px solid ${theme.cardBorderHex}`,
                borderRadius: '1.3vh',
                padding: '1vh 1vw',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.6vh',
                minHeight: 0,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderBottom: `1px solid ${theme.cardBorderHex}`,
                  paddingBottom: '0.5vh',
                }}
              >
                <span style={{ fontSize: isDense ? '1.85vh' : '2.2vh', fontWeight: 900, color: theme.accentBrandHex }}>
                  {m.title}
                </span>
                <span style={{ fontSize: '1.45vh', fontWeight: 700, color: theme.secondaryTextHex }}>
                  {formatNumerals(m.assignedSlots.length, useDevanagariNumerals)} / {formatNumerals(m.capacity, useDevanagariNumerals)}
                </span>
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-around', gap: '0.5vh' }}>
                {Array.from({ length: m.capacity }).map((_, idx) => {
                  const assigned = m.assignedSlots[idx];
                  const isNew = Boolean(assigned?.isNewlyRevealed);
                  return (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.7vw',
                        padding: isDense ? '0.55vh 0.7vw' : '0.85vh 1vw',
                        borderRadius: '0.9vh',
                        backgroundColor: isNew ? 'rgba(245, 158, 11, 0.22)' : theme.backgroundHex,
                        border: `1.5px solid ${isNew ? theme.accentBrandHex : assigned ? theme.correctTileBorderHex : theme.cardBorderHex}`,
                        transition: 'all 0.28s ease',
                        transform: isNew ? 'scale(1.02)' : 'scale(1)',
                      }}
                    >
                      <span
                        style={{
                          padding: '0.2vh 0.55vw',
                          borderRadius: '0.6vh',
                          backgroundColor: assigned ? theme.accentBrandHex : 'rgba(148,163,184,0.2)',
                          color: assigned ? '#11141c' : theme.secondaryTextHex,
                          fontSize: isDense ? '1.35vh' : '1.55vh',
                          fontWeight: 900,
                          fontFamily: "'JetBrains Mono', 'Anek Devanagari', monospace",
                          flexShrink: 0,
                        }}
                      >
                        {S.tablePrefix} {formatNumerals(idx + 1, useDevanagariNumerals)}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: isDense ? '1.65vh' : '2.05vh',
                            fontWeight: assigned ? 900 : 600,
                            color: assigned ? theme.primaryTextHex : theme.secondaryTextHex,
                            opacity: assigned ? 1 : 0.55,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {assigned ? assigned.label : S.waitingSlot}
                        </div>
                        {assigned?.schoolName && !isDense && (
                          <div style={{ fontSize: '1.35vh', color: theme.secondaryTextHex, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {assigned.schoolName}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
