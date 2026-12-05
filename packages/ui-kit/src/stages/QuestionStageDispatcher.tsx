import React from 'react';
import type { LanguageCode, PublicQuestionStageView, QuestionTypeId } from '@quiz/contracts';
import {
  HIGH_CONTRAST_DARK_THEME,
  HIGH_CONTRAST_LIGHT_THEME,
  type BentoThemeTokens,
} from '../bento/ContrastValidator';
import {
  formatNumerals,
  resolveLocalizedText,
  UI_TRANSLATIONS,
} from '../i18n/translations';

export interface QuestionStageDispatcherProps {
  stage: PublicQuestionStageView;
  language?: LanguageCode;
  secondaryLanguage?: LanguageCode;
  useDevanagariNumerals?: boolean;
  themeMode?: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
}

export const QuestionStageDispatcher: React.FC<QuestionStageDispatcherProps> = ({
  stage,
  language = 'mr',
  secondaryLanguage,
  useDevanagariNumerals = false,
  themeMode = 'HIGH_CONTRAST_DARK',
}) => {
  const theme: BentoThemeTokens =
    themeMode === 'HIGH_CONTRAST_LIGHT' ? HIGH_CONTRAST_LIGHT_THEME : HIGH_CONTRAST_DARK_THEME;
  const strings = UI_TRANSLATIONS[language] ?? UI_TRANSLATIONS.mr;
  const promptResolved = resolveLocalizedText(stage.prompt, language, secondaryLanguage);

  const renderOptionsGrid = (compact = false) => {
    const options = stage.options ?? [];
    return (
      <div
        data-testid={`stage-options-${stage.typeId}`}
        style={{
          gridColumn: 'span 12',
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : 'repeat(2, 1fr)',
          gap: compact ? '1.1vh' : '1.8vh 1.8vw',
        }}
      >
        {options.map((opt) => {
          const isSelected = (stage.selectedOptionIds ?? []).includes(opt.optionId);
          const isLocked = isSelected && Boolean(stage.isSelectionLocked);
          const isCorrectRevealed =
            stage.phase === 'REVEALED' &&
            (stage.revealedCorrectOptionIds ?? []).includes(opt.optionId);
          const isWrongRevealed =
            stage.phase === 'REVEALED' && isSelected && !isCorrectRevealed;

          let bg = theme.cardSurfaceHex;
          let border = `2px solid ${theme.cardBorderHex}`;
          let color = theme.primaryTextHex;
          let badgeText: string | null = null;

          if (isCorrectRevealed) {
            bg = theme.correctTileBgHex;
            border = `4px solid ${theme.correctTileBorderHex}`;
            color = theme.correctTileTextHex;
            badgeText = strings.statusCorrect;
          } else if (isWrongRevealed) {
            bg = theme.wrongTileBgHex;
            border = `4px dashed ${theme.wrongTileBorderHex}`;
            color = theme.wrongTileTextHex;
            badgeText = strings.statusWrong;
          } else if (isLocked) {
            bg = theme.selectedTileBgHex;
            border = `4px solid ${theme.selectedTileBorderHex}`;
            color = theme.selectedTileTextHex;
            badgeText = strings.statusLocked;
          } else if (isSelected) {
            bg = theme.selectedTileBgHex;
            border = `3px dotted ${theme.selectedTileBorderHex}`;
            color = theme.selectedTileTextHex;
            badgeText = strings.statusSelected;
          }

          const optText = resolveLocalizedText(opt.label, language, secondaryLanguage);

          return (
            <div
              key={opt.optionId}
              data-testid={`option-tile-${opt.optionId}`}
              data-status={
                isCorrectRevealed
                  ? 'CORRECT'
                  : isWrongRevealed
                  ? 'WRONG'
                  : isLocked
                  ? 'LOCKED'
                  : isSelected
                  ? 'SELECTED'
                  : 'IDLE'
              }
              style={{
                backgroundColor: bg,
                border,
                color,
                borderRadius: compact ? '1.2vh' : '1.6vh',
                padding: compact ? '1.1vh 1.4vw' : '2vh 2vw',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: compact ? 'auto' : '11vh',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: compact ? '0.9vw' : '1.2vw' }}>
                <span
                  style={{
                    fontSize: compact ? '2.2vh' : '3.2vh',
                    fontWeight: 900,
                    padding: compact ? '0.25vh 0.7vw' : '0.4vh 1vw',
                    borderRadius: '0.8vh',
                    backgroundColor: 'rgba(255,255,255,0.1)',
                    flexShrink: 0,
                  }}
                >
                  {opt.displayKey}
                </span>
                <span style={{ fontSize: compact ? '2.2vh' : '3.2vh', fontWeight: 700, lineHeight: 1.3 }}>
                  {optText.primary}
                  {optText.secondary ? ` / ${optText.secondary}` : ''}
                </span>
              </div>

              {/* Triple-redundant non-color status badge (FR-N-005, EARS-U-002) */}
              {badgeText && (
                <div
                  data-testid={`option-badge-${opt.optionId}`}
                  style={{
                    marginTop: '1vh',
                    alignSelf: 'flex-end',
                    fontSize: '2.4vh',
                    fontWeight: 900,
                    letterSpacing: '0.03em',
                  }}
                >
                  {badgeText}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderTypeSpecificStage = (typeId: QuestionTypeId) => {
    switch (typeId) {
      case 'STANDARD_MCQ':
      case 'MCQ_SINGLE':
      case 'TRUE_FALSE':
      case 'MULTI_SELECT':
      case 'MCQ_MULTI':
      case 'ODD_ONE_OUT':
        return renderOptionsGrid();

      case 'RAPID_FIRE':
        return (
          <div
            data-testid="stage-RAPID_FIRE"
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              border: `3px solid ${theme.accentBrandHex}`,
              borderRadius: '1.6vh',
              padding: '3vh 3vw',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '2vh',
            }}
          >
            <div style={{ fontSize: '3vh', fontWeight: 900, color: theme.accentBrandHex, letterSpacing: '0.04em' }}>
              {strings.rapidFireBanner}
            </div>
            <div style={{ fontSize: '2.6vh', color: theme.secondaryTextHex }}>
              Spoken Speed Round — Answer aloud before time expires
            </div>
            {stage.phase === 'REVEALED' && stage.revealedAnswerDisplay && (
              <div
                data-testid="revealed-official-answer"
                style={{
                  backgroundColor: theme.correctTileBgHex,
                  border: `4px solid ${theme.correctTileBorderHex}`,
                  color: theme.correctTileTextHex,
                  padding: '2vh 3vw',
                  borderRadius: '1.4vh',
                  fontSize: '3.6vh',
                  fontWeight: 900,
                }}
              >
                {strings.statusCorrect}:{' '}
                {resolveLocalizedText(stage.revealedAnswerDisplay, language, secondaryLanguage).primary}
              </div>
            )}
          </div>
        );

      case 'SHORT_TEXT':
      case 'FILL_BLANK':
      case 'OPEN_ENDED':
      case 'NUMERICAL_RANGE':
      case 'NUMBER':
      case 'BUZZER_OPEN':
      case 'WAGER_RISK':
      case 'WAGER':
        return (
          <div
            data-testid={`stage-${typeId}`}
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              border: `2px solid ${theme.cardBorderHex}`,
              borderRadius: '1.6vh',
              padding: '2.5vh 2.5vw',
            }}
          >
            {(typeId === 'WAGER_RISK' || typeId === 'WAGER') && typeof stage.wageredHalfPoints === 'number' && (
              <div style={{ fontSize: '3.2vh', fontWeight: 800, color: 'var(--color-accent)', marginBottom: '1.5vh' }}>
                Stake Locked: {formatNumerals(stage.wageredHalfPoints / 2, useDevanagariNumerals)} pts
              </div>
            )}
            {stage.options && stage.options.length > 0 && renderOptionsGrid()}
            {stage.phase === 'REVEALED' && stage.revealedAnswerDisplay && (
              <div
                data-testid="revealed-official-answer"
                style={{
                  marginTop: '2vh',
                  backgroundColor: theme.correctTileBgHex,
                  border: `4px solid ${theme.correctTileBorderHex}`,
                  color: theme.correctTileTextHex,
                  padding: '2vh 2vw',
                  borderRadius: '1.4vh',
                  fontSize: '3.6vh',
                  fontWeight: 900,
                }}
              >
                {strings.statusCorrect}:{' '}
                {resolveLocalizedText(stage.revealedAnswerDisplay, language, secondaryLanguage).primary}
              </div>
            )}
          </div>
        );

      case 'ORDERING_SEQUENCE':
      case 'SEQUENCE':
        return (
          <div
            data-testid="stage-ORDERING_SEQUENCE"
            style={{
              gridColumn: 'span 12',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.2vh',
            }}
          >
            {(stage.orderingSlots ?? []).map((item, idx) => (
              <div
                key={item.itemId}
                style={{
                  backgroundColor: theme.cardSurfaceHex,
                  border: `2px solid ${theme.cardBorderHex}`,
                  borderRadius: '1.2vh',
                  padding: '1.6vh 2vw',
                  fontSize: '3vh',
                  fontWeight: 700,
                }}
              >
                {formatNumerals(idx + 1, useDevanagariNumerals)}.{' '}
                {resolveLocalizedText(item.label, language, secondaryLanguage).primary}
              </div>
            ))}
            {stage.options && stage.options.length > 0 && renderOptionsGrid()}
          </div>
        );

      case 'MATCH_FOLLOWING':
      case 'MATCH':
        return (
          <div
            data-testid="stage-MATCH_FOLLOWING"
            style={{
              gridColumn: 'span 12',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.6vh',
            }}
          >
            {((stage.matchingLeft?.length ?? 0) > 0 || (stage.matchingRight?.length ?? 0) > 0) && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2vw' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2vh' }}>
                  {(stage.matchingLeft ?? []).map((left, idx) => (
                    <div
                      key={left.id}
                      style={{
                        backgroundColor: theme.cardSurfaceHex,
                        border: `2px solid ${theme.cardBorderHex}`,
                        borderRadius: '1.2vh',
                        padding: '1.5vh 1.8vw',
                        fontSize: '3vh',
                        fontWeight: 700,
                      }}
                    >
                      {formatNumerals(idx + 1, useDevanagariNumerals)}.{' '}
                      {resolveLocalizedText(left.text, language, secondaryLanguage).primary}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2vh' }}>
                  {(stage.matchingRight ?? []).map((right, idx) => (
                    <div
                      key={right.id}
                      style={{
                        backgroundColor: theme.cardSurfaceHex,
                        border: `2px solid ${theme.cardBorderHex}`,
                        borderRadius: '1.2vh',
                        padding: '1.5vh 1.8vw',
                        fontSize: '3vh',
                        fontWeight: 700,
                      }}
                    >
                      {String.fromCharCode(65 + idx)}.{' '}
                      {resolveLocalizedText(right.text, language, secondaryLanguage).primary}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {stage.options && stage.options.length > 0 && renderOptionsGrid()}
          </div>
        );

      case 'IMAGE_IDENTIFICATION':
      case 'PICTURE':
      case 'IDENTIFY':
      case 'IMAGE_HOTSPOT':
      case 'PROGRESSIVE_VISUAL_REVEAL':
      case 'PIC_REVEAL': {
        const imgSrc = stage.mediaAssetId
          ? stage.mediaAssetId.startsWith('/') || stage.mediaAssetId.startsWith('http') || stage.mediaAssetId.startsWith('data:')
            ? stage.mediaAssetId
            : `/assets/${stage.mediaAssetId}`
          : undefined;
        return (
          <div
            data-testid={`stage-${typeId}`}
            style={{
              gridColumn: 'span 12',
              display: 'grid',
              gridTemplateColumns: stage.options && stage.options.length > 0 ? '6fr 6fr' : '1fr',
              gap: '2vw',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                position: 'relative',
                backgroundColor: 'var(--color-paper-3)',
                borderRadius: '1.6vh',
                border: `2px solid ${theme.cardBorderHex}`,
                height: '44vh',
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt="Quiz visual prompt"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <div style={{ fontSize: '2.4vh', color: theme.secondaryTextHex }}>
                  Visual Media Stage
                </div>
              )}
              {(typeId === 'PROGRESSIVE_VISUAL_REVEAL' || typeId === 'PIC_REVEAL') && stage.visualTileMask && (
                <div
                  data-testid="progressive-visual-mask-grid"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    gridTemplateColumns: `repeat(${stage.visualTileMask.cols}, 1fr)`,
                    gridTemplateRows: `repeat(${stage.visualTileMask.rows}, 1fr)`,
                  }}
                >
                  {Array.from({
                    length: stage.visualTileMask.rows * stage.visualTileMask.cols,
                  }).map((_, tileIdx) => {
                    const isRevealed =
                      stage.phase === 'REVEALED' ||
                      stage.visualTileMask!.revealedTileIndices.includes(tileIdx);
                    return (
                      <div
                        key={tileIdx}
                        data-testid={`visual-tile-${tileIdx}`}
                        data-revealed={isRevealed}
                        style={{
                          backgroundColor: isRevealed ? 'transparent' : theme.cardSurfaceHex,
                          border: isRevealed ? 'none' : `1px solid ${theme.cardBorderHex}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '2.6vh',
                          fontWeight: 800,
                        }}
                      >
                        {!isRevealed ? formatNumerals(tileIdx + 1, useDevanagariNumerals) : ''}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            {stage.options && stage.options.length > 0 && (
              <div>{renderOptionsGrid(true)}</div>
            )}
          </div>
        );
      }

      case 'AUDIO_CLIP':
      case 'AUDIO_VIDEO':
      case 'VIDEO_CLIP': {
        const mediaUrl = stage.mediaAssetId
          ? stage.mediaAssetId.startsWith('/') || stage.mediaAssetId.startsWith('http') || stage.mediaAssetId.startsWith('data:')
            ? stage.mediaAssetId
            : `/assets/${stage.mediaAssetId}`
          : undefined;
        const isVideo =
          typeId === 'VIDEO_CLIP' ||
          Boolean(mediaUrl && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(mediaUrl));
        return (
          <div
            data-testid={`stage-${typeId}`}
            style={{
              gridColumn: 'span 12',
              backgroundColor: theme.cardSurfaceHex,
              border: `2px solid ${theme.cardBorderHex}`,
              borderRadius: '1.6vh',
              padding: '2vh 2.2vw',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.6vh',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1.5vw', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '2.6vh', fontWeight: 700 }}>
                {isVideo ? 'Video Media Stage' : 'Audio Media Stage'}
                {stage.mediaAssetId ? ` · ${stage.mediaAssetId}` : ' · Attach audio/video in Admin Studio'}
              </div>
              {mediaUrl && !isVideo && (
                <audio controls src={mediaUrl} style={{ height: '4.5vh', minWidth: '280px' }} />
              )}
            </div>
            {mediaUrl && isVideo && (
              <video
                controls
                src={mediaUrl}
                style={{ maxHeight: '28vh', width: '100%', borderRadius: '1vh', backgroundColor: '#000' }}
              />
            )}
            {stage.options && stage.options.length > 0 && renderOptionsGrid(true)}
          </div>
        );
      }

      case 'PROGRESSIVE_CLUE':
      case 'CLUES':
        return (
          <div
            data-testid="stage-PROGRESSIVE_CLUE"
            style={{
              gridColumn: 'span 12',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.4vh',
            }}
          >
            {(stage.revealedClues ?? []).map((clue, idx) => (
              <div
                key={idx}
                data-testid={`progressive-clue-${idx}`}
                style={{
                  backgroundColor: theme.cardSurfaceHex,
                  border: `2px solid ${theme.accentBrandHex}`,
                  borderRadius: '1.2vh',
                  padding: '1.8vh 2vw',
                  fontSize: '3.2vh',
                  fontWeight: 700,
                }}
              >
                Clue {formatNumerals(idx + 1, useDevanagariNumerals)}:{' '}
                {resolveLocalizedText(clue, language, secondaryLanguage).primary}
              </div>
            ))}
            {stage.options && stage.options.length > 0 && renderOptionsGrid(true)}
          </div>
        );

      case 'WORD_REVEAL':
        return (
          <div
            data-testid="stage-WORD_REVEAL"
            style={{
              gridColumn: 'span 12',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.6vh',
            }}
          >
            {(stage.wordGraphemeSlots?.length ?? 0) > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.2vw', justifyContent: 'center', alignItems: 'center', padding: '1.5vh 2vw' }}>
                {(stage.wordGraphemeSlots ?? []).map((slot) => (
                  <div
                    key={slot.index}
                    data-testid={`word-slot-${slot.index}`}
                    style={{
                      minWidth: slot.isSpace ? '3vw' : '5.5vw',
                      height: '8vh',
                      backgroundColor: slot.isSpace ? 'transparent' : theme.cardSurfaceHex,
                      border: slot.isSpace ? 'none' : `3px solid ${theme.accentBrandHex}`,
                      borderRadius: '1.2vh',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '4vh',
                      fontWeight: 900,
                    }}
                  >
                    {slot.isRevealed && slot.grapheme ? slot.grapheme : slot.isSpace ? ' ' : '_'}
                  </div>
                ))}
              </div>
            )}
            {stage.options && stage.options.length > 0 && renderOptionsGrid()}
          </div>
        );

      default:
        if (stage.options && stage.options.length > 0) {
          return renderOptionsGrid();
        }
        return null;
    }
  };

  return (
    <>
      {/* Question Stem Bento Tile (Minimum 4vh font floor per FR-U-002) */}
      <section
        data-testid="question-stem-tile"
        style={{
          gridColumn: 'span 12',
          backgroundColor: theme.cardSurfaceHex,
          border: `2px solid ${theme.cardBorderHex}`,
          borderRadius: '1.8vh',
          padding: '2.4vh 2.4vw',
        }}
      >
        <div
          style={{
            fontSize: '4.2vh', // Exceeds 4vh stem minimum
            fontWeight: 800,
            lineHeight: 1.48,
          }}
        >
          {promptResolved.primary}
        </div>
        {promptResolved.secondary && (
          <div
            style={{
              fontSize: '3.2vh',
              fontWeight: 600,
              color: theme.secondaryTextHex,
              marginTop: '0.8vh',
            }}
          >
            {promptResolved.secondary}
          </div>
        )}
      </section>

      {/* Type-Specific Interactive Stage */}
      {renderTypeSpecificStage(stage.typeId)}
    </>
  );
};
