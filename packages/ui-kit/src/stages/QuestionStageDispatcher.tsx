import React from 'react';
import type { LanguageCode, PublicQuestionStageView, QuestionTypeId, StageTemplateConfig } from '@quiz/contracts';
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
  stageTemplate?: StageTemplateConfig;
  timerRemainingMs?: number;
  timerTotalDurationMs?: number;
  language?: LanguageCode;
  secondaryLanguage?: LanguageCode;
  useDevanagariNumerals?: boolean;
  themeMode?: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
}

function pickContrastInk(hex: string): '#111827' | '#F8FAFC' {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#111827';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.54 ? '#111827' : '#F8FAFC';
}

export const QuestionStageDispatcher: React.FC<QuestionStageDispatcherProps> = React.memo(({
  stage,
  stageTemplate,
  timerRemainingMs,
  timerTotalDurationMs,
  language = 'mr',
  secondaryLanguage,
  useDevanagariNumerals = false,
  themeMode = 'HIGH_CONTRAST_DARK',
}) => {
  const baseTheme: BentoThemeTokens =
    themeMode === 'HIGH_CONTRAST_LIGHT' ? HIGH_CONTRAST_LIGHT_THEME : HIGH_CONTRAST_DARK_THEME;
  const isCustomOrKbc = Boolean(stageTemplate && stageTemplate.visualPreset !== 'SCHOOL_CLASSIC');
  const isKbcHex = stageTemplate?.optionShape === 'KBC_HEX';
  const theme: BentoThemeTokens = isCustomOrKbc && stageTemplate
    ? {
        ...baseTheme,
        backgroundHex: stageTemplate.backgroundHex,
        cardSurfaceHex: stageTemplate.surfaceHex,
        cardBorderHex: stageTemplate.borderHex,
        accentBrandHex: stageTemplate.accentHex,
        primaryTextHex: stageTemplate.textHex,
        secondaryTextHex: stageTemplate.mutedTextHex,
        selectedTileBgHex: stageTemplate.optionLockedHex,
        selectedTileBorderHex: stageTemplate.accentHex,
        selectedTileTextHex: pickContrastInk(stageTemplate.optionLockedHex),
        correctTileBgHex: stageTemplate.optionCorrectHex,
        correctTileBorderHex: '#86efac',
        correctTileTextHex: pickContrastInk(stageTemplate.optionCorrectHex),
        wrongTileBgHex: stageTemplate.optionWrongHex,
        wrongTileBorderHex: '#fca5a5',
        wrongTileTextHex: pickContrastInk(stageTemplate.optionWrongHex),
      }
    : baseTheme;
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
          gap: compact ? '0.8vh' : '1.8vh 1.8vw',
          alignContent: 'center',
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
          const showSecondary = Boolean(
            optText.secondary && optText.secondary.trim().toLowerCase() !== optText.primary.trim().toLowerCase()
          );
          const primaryLen = optText.primary.length;
          const adaptivePrimaryVh = compact
            ? primaryLen <= 20
              ? '2.45vh'
              : '2.0vh'
            : primaryLen <= 16
            ? '4.8vh'
            : primaryLen <= 36
            ? '3.8vh'
            : '2.9vh';
          const adaptiveKeyVh = compact ? '2.45vh' : primaryLen <= 16 ? '4.8vh' : '3.8vh';

          if (isKbcHex) {
            const hexClip = 'polygon(3.2% 0%, 96.8% 0%, 100% 50%, 96.8% 100%, 3.2% 100%, 0% 50%)';
            const outerRimColor = isCorrectRevealed
              ? '#86efac'
              : isWrongRevealed
              ? '#fca5a5'
              : isLocked || isSelected
              ? '#fde047'
              : theme.cardBorderHex;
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
                  position: 'relative',
                  padding: '2.5px',
                  backgroundColor: outerRimColor,
                  clipPath: hexClip,
                  height: compact ? 'auto' : '13.5vh',
                  alignSelf: 'center',
                  display: 'flex',
                }}
              >
                <div
                  style={{
                    flex: 1,
                    backgroundColor: bg,
                    color,
                    clipPath: hexClip,
                    padding: compact ? '0.68vh 2vw' : '1.4vh 2.8vw',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1vw',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.1vw', minWidth: 0 }}>
                    <span
                      style={{
                        fontSize: adaptiveKeyVh,
                        fontWeight: 900,
                        color: !isSelected && !isCorrectRevealed && !isWrongRevealed ? theme.accentBrandHex : color,
                        flexShrink: 0,
                      }}
                    >
                      {opt.displayKey}:
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: adaptivePrimaryVh, fontWeight: 700, lineHeight: compact ? 1.18 : 1.25 }}>
                        {optText.primary}
                      </div>
                      {showSecondary && (
                        <div style={{ fontSize: compact ? '1.55vh' : '2.5vh', opacity: 0.85, marginTop: compact ? '0.1vh' : '0.2vh', lineHeight: 1.15 }}>
                          {optText.secondary}
                        </div>
                      )}
                    </div>
                  </div>
                  {badgeText && (
                    <span style={{ fontSize: '2.3vh', fontWeight: 900, flexShrink: 0 }}>{badgeText}</span>
                  )}
                </div>
              </div>
            );
          }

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
                borderRadius: isKbcHex ? '999px' : stageTemplate?.optionShape === 'SHARP' ? '0.4vh' : compact ? '1.2vh' : '1.6vh',
                padding: compact ? '1.1vh 1.6vw' : isKbcHex ? '1.8vh 2.8vw' : '2vh 2vw',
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
                    borderRadius: isKbcHex ? '999px' : '0.8vh',
                    backgroundColor: isKbcHex ? 'rgba(245, 197, 66, 0.18)' : 'rgba(255,255,255,0.1)',
                    color: isKbcHex && !isSelected && !isCorrectRevealed && !isWrongRevealed ? theme.accentBrandHex : color,
                    flexShrink: 0,
                  }}
                >
                  {opt.displayKey}
                </span>
                <span style={{ fontSize: adaptivePrimaryVh, fontWeight: 700, lineHeight: 1.3 }}>
                  {optText.primary}
                  {showSecondary ? ` / ${optText.secondary}` : ''}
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
              <div style={{ fontSize: '3.2vh', fontWeight: 800, color: theme.accentBrandHex, marginBottom: '1.5vh' }}>
                Stake Locked: {formatNumerals(stage.wageredHalfPoints / 2, useDevanagariNumerals)} pts
              </div>
            )}
            {stage.options && stage.options.length > 0 && renderOptionsGrid()}
            {stage.phase === 'REVEALED' && (stage.revealedAnswerDisplay || stage.submittedTeamAnswerText) && (
              stage.submittedTeamAnswerText || stage.submittedTeamOutcome ? (
                <div
                  data-testid="revealed-open-ended-comparison"
                  style={{
                    marginTop: '2vh',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '2vw',
                  }}
                >
                  {/* Team's Answer Box (Green if Correct, Red if Wrong) */}
                  <div
                    data-testid="revealed-team-answer-box"
                    data-outcome={stage.submittedTeamOutcome || 'WRONG'}
                    style={{
                      backgroundColor:
                        stage.submittedTeamOutcome === 'CORRECT' || stage.submittedTeamOutcome === 'PARTIAL'
                          ? theme.correctTileBgHex
                          : theme.wrongTileBgHex,
                      border: `4px solid ${
                        stage.submittedTeamOutcome === 'CORRECT' || stage.submittedTeamOutcome === 'PARTIAL'
                          ? theme.correctTileBorderHex
                          : theme.wrongTileBorderHex
                      }`,
                      color:
                        stage.submittedTeamOutcome === 'CORRECT' || stage.submittedTeamOutcome === 'PARTIAL'
                          ? theme.correctTileTextHex
                          : theme.wrongTileTextHex,
                      padding: '2vh 2vw',
                      borderRadius: '1.4vh',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.8vh',
                    }}
                  >
                    <div style={{ fontSize: '2.1vh', fontWeight: 800, opacity: 0.9, textTransform: 'uppercase' }}>
                      {language === 'mr' ? 'संघाचे उत्तर' : language === 'hi' ? 'टीम का उत्तर' : "Team's Answer"}{' '}
                      ({stage.submittedTeamOutcome === 'CORRECT' || stage.submittedTeamOutcome === 'PARTIAL' ? '✓' : '✗'})
                    </div>
                    <div style={{ fontSize: '3.4vh', fontWeight: 900, lineHeight: 1.25, wordBreak: 'break-word' }}>
                      {stage.submittedTeamAnswerText?.trim() ||
                        (language === 'mr' ? 'उत्तर नोंदवले नाही' : language === 'hi' ? 'उत्तर दर्ज नहीं' : 'No spoken answer recorded')}
                    </div>
                  </div>

                  {/* Official Correct Answer Box (Always Green) */}
                  <div
                    data-testid="revealed-official-answer"
                    style={{
                      backgroundColor: theme.correctTileBgHex,
                      border: `4px solid ${theme.correctTileBorderHex}`,
                      color: theme.correctTileTextHex,
                      padding: '2vh 2vw',
                      borderRadius: '1.4vh',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.8vh',
                    }}
                  >
                    <div style={{ fontSize: '2.1vh', fontWeight: 800, opacity: 0.9, textTransform: 'uppercase' }}>
                      {strings.statusCorrect} ✓
                    </div>
                    <div style={{ fontSize: '3.4vh', fontWeight: 900, lineHeight: 1.25, wordBreak: 'break-word' }}>
                      {stage.revealedAnswerDisplay
                        ? resolveLocalizedText(stage.revealedAnswerDisplay, language, secondaryLanguage).primary
                        : '—'}
                    </div>
                  </div>
                </div>
              ) : (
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
              )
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
                backgroundColor: theme.cardSurfaceHex,
                borderRadius: '1.6vh',
                border: `2px solid ${theme.cardBorderHex}`,
                height: 'clamp(160px, 34vh, 38vh)',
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
        const hasOptions = Boolean(stage.options && stage.options.length > 0);
        if (isVideo && mediaUrl) {
          return (
            <div
              data-testid={`stage-${typeId}`}
              style={{
                gridColumn: 'span 12',
                display: 'grid',
                gridTemplateColumns: hasOptions ? '6fr 6fr' : '1fr',
                gap: '2vw',
                alignItems: 'center',
                minHeight: 0,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 'clamp(160px, 34vh, 38vh)',
                  borderRadius: '1.4vh',
                  overflow: 'hidden',
                  border: `2px solid ${theme.cardBorderHex}`,
                  backgroundColor: '#000',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <video
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  src={mediaUrl}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#000' }}
                />
              </div>
              {hasOptions && (
                <div style={{ minWidth: 0 }}>{renderOptionsGrid(true)}</div>
              )}
            </div>
          );
        }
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
            {hasOptions && renderOptionsGrid(false)}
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
      {/* Question Stem Bento Tile (KBC Double-Rimmed Pointed Hexagon OR Standard Bento Tile) */}
      {isKbcHex ? (
        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '0.8vh' }}>
          {/* KBC Horizontal Green-Gold-Red LED Progress Bar (Dynamically depletes with timer) */}
          {(() => {
            const totalDots = 14;
            const totalMs = timerTotalDurationMs && timerTotalDurationMs > 0 ? timerTotalDurationMs : 30000;
            const remMs = typeof timerRemainingMs === 'number' ? Math.max(0, timerRemainingMs) : totalMs;
            const timerRatio = Math.max(0, Math.min(1, remMs / totalMs));
            const litCount = remMs <= 0 ? 0 : Math.ceil(timerRatio * totalDots);
            return (
              <div
                data-testid="kbc-horizontal-led-bar"
                data-lit-dots={litCount}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.55vw', paddingInline: '6vw' }}
              >
                {Array.from({ length: totalDots }).map((_, i) => {
                  // Deplete from outer left (green, i=0) inward toward center (red, i=13)
                  const isLit = i >= totalDots - litCount;
                  const dotColor = i < 4 ? '#22c55e' : i < 10 ? '#facc15' : '#ef4444';
                  return (
                    <span
                      key={`l-${i}`}
                      data-led-lit={isLit ? 'true' : 'false'}
                      style={{
                        width: '1.1vh',
                        height: '1.1vh',
                        borderRadius: '999px',
                        backgroundColor: isLit ? dotColor : 'rgba(255,255,255,0.14)',
                        boxShadow: isLit ? `0 0 6px ${dotColor}` : 'none',
                        opacity: isLit ? 0.95 : 0.35,
                        transition: 'background-color 180ms ease, opacity 180ms ease',
                      }}
                    />
                  );
                })}
                <span
                  style={{
                    padding: '0.2vh 1.4vw',
                    borderRadius: '999px',
                    border: `2px solid ${theme.cardBorderHex}`,
                    backgroundColor: theme.cardSurfaceHex,
                    color: theme.accentBrandHex,
                    fontSize: '1.8vh',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                  }}
                >
                  PRASHNA
                </span>
                {Array.from({ length: totalDots }).map((_, i) => {
                  // Mirror symmetrically: deplete from outer right (green, i=13) inward toward center (red, i=0)
                  const isLit = i < litCount;
                  const dotColor = i < 4 ? '#ef4444' : i < 10 ? '#facc15' : '#22c55e';
                  return (
                    <span
                      key={`r-${i}`}
                      data-led-lit={isLit ? 'true' : 'false'}
                      style={{
                        width: '1.1vh',
                        height: '1.1vh',
                        borderRadius: '999px',
                        backgroundColor: isLit ? dotColor : 'rgba(255,255,255,0.14)',
                        boxShadow: isLit ? `0 0 6px ${dotColor}` : 'none',
                        opacity: isLit ? 0.95 : 0.35,
                        transition: 'background-color 180ms ease, opacity 180ms ease',
                      }}
                    />
                  );
                })}
              </div>
            );
          })()}

          <section
            data-testid="question-stem-tile"
            style={{
              padding: '3px',
              backgroundColor: theme.cardBorderHex,
              clipPath: 'polygon(2.2% 0%, 97.8% 0%, 100% 50%, 97.8% 100%, 2.2% 100%, 0% 50%)',
            }}
          >
            <div
              style={{
                backgroundColor: theme.cardSurfaceHex,
                clipPath: 'polygon(2.2% 0%, 97.8% 0%, 100% 50%, 97.8% 100%, 2.2% 100%, 0% 50%)',
                padding: '2.2vh 4vw',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: promptResolved.primary.length <= 55 ? '5.2vh' : promptResolved.primary.length <= 105 ? '4.4vh' : '3.6vh', fontWeight: 800, lineHeight: 1.38, color: theme.primaryTextHex }}>
                {promptResolved.primary}
              </div>
              {promptResolved.secondary && promptResolved.secondary.trim().toLowerCase() !== promptResolved.primary.trim().toLowerCase() && (
                <div style={{ fontSize: promptResolved.secondary.length <= 65 ? '3.4vh' : '2.8vh', fontWeight: 600, color: theme.secondaryTextHex, marginTop: '0.6vh' }}>
                  {promptResolved.secondary}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        <section
          data-testid="question-stem-tile"
          style={{
            gridColumn: 'span 12',
            backgroundColor: theme.cardSurfaceHex,
            border: `2px solid ${theme.cardBorderHex}`,
            borderRadius: stageTemplate?.optionShape === 'SHARP' ? '0.6vh' : '1.8vh',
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
      )}

      {/* Type-Specific Interactive Stage */}
      {renderTypeSpecificStage(stage.typeId)}

      {/* Optional Post-Reveal "Did You Know?" Knowledge Strip (Docked lower-third overlay so it is NEVER clipped by tall Picture/Video/MCQ stages!) */}
      {stage.phase === 'REVEALED' && stage.showDidYouKnow && stage.revealedDidYouKnow && (() => {
        const factResolved = resolveLocalizedText(stage.revealedDidYouKnow, language, secondaryLanguage);
        if (!factResolved.primary) return null;
        return (
          <div
            data-testid="audience-did-you-know-banner"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 25,
              backgroundColor: theme.cardSurfaceHex,
              border: `2.5px solid ${theme.accentBrandHex}`,
              borderRadius: '1.4vh',
              padding: '1.5vh 2vw',
              display: 'flex',
              alignItems: 'center',
              gap: '1.4vw',
              boxShadow: '0 -12px 32px rgba(0, 0, 0, 0.48), 0 6px 18px rgba(0, 0, 0, 0.35)',
            }}
          >
            <span
              style={{
                backgroundColor: theme.accentBrandHex,
                color: pickContrastInk(theme.accentBrandHex),
                fontWeight: 900,
                fontSize: '2.1vh',
                padding: '0.55vh 1.2vw',
                borderRadius: '999px',
                flexShrink: 0,
                letterSpacing: '0.03em',
              }}
            >
              {language === 'mr' ? 'अधिक माहिती' : language === 'hi' ? 'क्या आप जानते हैं?' : 'DID YOU KNOW?'}
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: factResolved.primary.length > 120 ? '2.2vh' : '2.7vh', fontWeight: 700, lineHeight: 1.35, color: theme.primaryTextHex }}>
                {factResolved.primary}
              </div>
              {factResolved.secondary &&
                factResolved.secondary.trim().toLowerCase() !== factResolved.primary.trim().toLowerCase() && (
                  <div style={{ fontSize: '1.9vh', fontWeight: 600, lineHeight: 1.3, color: theme.secondaryTextHex, marginTop: '0.35vh' }}>
                    {factResolved.secondary}
                  </div>
                )}
            </div>
          </div>
        );
      })()}
    </>
  );
});
