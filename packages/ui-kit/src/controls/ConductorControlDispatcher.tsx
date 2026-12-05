import React from 'react';
import type { LanguageCode, PrivateConductorProjection, PublicAudienceProjection } from '@quiz/contracts';
import { formatScoreHalfPoints, resolveLocalizedText, UI_TRANSLATIONS } from '../i18n/translations';
import type { AutoEvalResult } from './AutoScoreEvaluator';

export interface ConductorControlDispatcherProps {
  projection: PrivateConductorProjection;
  language?: LanguageCode;
  useDevanagariNumerals?: boolean;
  isAutoEvaluated?: boolean;
  autoEvalPreview?: AutoEvalResult | null;
  scoreTransaction?: PublicAudienceProjection['lastScoreEvent'] | null;
  onSelectOption?: (optionId: string) => void;
  onLockSelection?: () => void;
  onRevealAndAutoScore?: () => void;
  onRevealAndScore?: (outcome: 'CORRECT' | 'WRONG') => void;
  onPassOrBounce?: () => void;
  onRevealNextClue?: () => void;
  onRevealTile?: (tileIndex: number) => void;
  onRevealGrapheme?: (graphemeIndex: number) => void;
  onRecordWager?: (wagerHalfPoints: number) => void;
  onRapidFireAttempt?: (outcome: 'CORRECT' | 'WRONG' | 'PASS') => void;
  onUndoLastAction?: () => void;
}

export const ConductorControlDispatcher: React.FC<ConductorControlDispatcherProps> = ({
  projection,
  language = 'mr',
  useDevanagariNumerals = false,
  isAutoEvaluated = false,
  autoEvalPreview = null,
  scoreTransaction,
  onSelectOption,
  onLockSelection,
  onRevealAndAutoScore,
  onRevealAndScore,
  onPassOrBounce,
  onRevealNextClue,
  onRevealTile,
  onRevealGrapheme,
  onRecordWager,
  onRapidFireAttempt,
  onUndoLastAction,
}) => {
  const strings = UI_TRANSLATIONS[language] ?? UI_TRANSLATIONS.mr;
  const stage = projection.questionStage;

  if (!stage) {
    return (
      <div data-testid="conductor-control-idle" style={{ padding: 'var(--space-md)', color: 'var(--color-muted)' }}>
        No active question on stage. Select a question or advance round state.
      </div>
    );
  }

  return (
    <div
      data-testid={`conductor-control-${stage.typeId}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-md)',
        backgroundColor: 'var(--color-paper-2)',
        color: 'var(--color-ink)',
        padding: 'var(--space-md)',
        borderRadius: 'var(--radius-card)',
        border: 'var(--rule-hair) solid var(--color-rule)',
      }}
    >
      {/* Conductor Readable Question Prompt (Always visible so host never squints at mirror) */}
      <div
        data-testid="conductor-question-prompt"
        style={{
          fontSize: 'var(--text-md)',
          fontWeight: 600,
          lineHeight: 1.5,
          color: 'var(--color-ink)',
          paddingBottom: '6px',
          borderBottom: '1px solid var(--color-rule)',
        }}
      >
        {resolveLocalizedText(stage.prompt, language).primary}
      </div>

      {/* Private Conductor Answer Key & Notes Box */}
      <div
        data-testid="conductor-private-answer-panel"
        style={{
          backgroundColor: 'var(--color-paper-3)',
          borderLeft: '3px solid var(--color-cool)',
          padding: 'var(--space-sm) var(--space-md)',
          borderRadius: 'var(--radius-pill)',
        }}
      >
        <div style={{ fontSize: 'var(--text-xs)', textTransform: 'uppercase', color: 'var(--color-cool)', fontWeight: 700, fontFamily: 'var(--font-outlier)' }}>
          Private Conductor Answer Key (Host Only)
        </div>
        <div style={{ fontSize: 'var(--text-lg)', fontWeight: 700, marginTop: 'var(--space-2xs)' }}>
          {resolveLocalizedText(projection.privateCorrectAnswerDisplay, language).primary || '—'}
        </div>
        {projection.privateHostNotes && (
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)', marginTop: 'var(--space-2xs)' }}>
            {resolveLocalizedText(projection.privateHostNotes, language).primary}
          </div>
        )}
        {isAutoEvaluated && autoEvalPreview && stage.phase !== 'REVEALED' && (stage.selectedOptionIds?.length ?? 0) > 0 && (
          <div
            data-testid="conductor-auto-eval-preview"
            style={{
              marginTop: '8px',
              paddingTop: '6px',
              borderTop: '1px solid var(--color-rule)',
              fontSize: 'var(--text-xs)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ color: 'var(--color-muted)', fontWeight: 600 }}>Auto-Grade Preview:</span>
            <span
              className={`status-pill ${
                autoEvalPreview.outcome === 'CORRECT'
                  ? 'ok'
                  : autoEvalPreview.outcome === 'PARTIAL'
                  ? 'warn'
                  : 'bad'
              }`}
            >
              {autoEvalPreview.outcome} ({autoEvalPreview.deltaHalfPoints > 0 ? '+' : ''}
              {formatScoreHalfPoints(autoEvalPreview.deltaHalfPoints, useDevanagariNumerals)} pts)
            </span>
            <span style={{ color: 'var(--color-muted)' }}>{autoEvalPreview.ruleLabel}</span>
          </div>
        )}
      </div>

      {/* Type-Specific Conductor Action Surface */}
      {stage.typeId === 'RAPID_FIRE' ? (
        <div
          data-testid="rapid-fire-zero-scroll-console"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-sm)' }}
        >
          <button
            type="button"
            className="tool-btn success"
            data-testid="rf-btn-correct"
            onClick={() => onRapidFireAttempt?.('CORRECT')}
            style={{
              padding: 'var(--space-md)',
              fontSize: 'var(--text-md)',
              fontWeight: 700,
              justifyContent: 'center',
            }}
          >
            Correct (1)
          </button>
          <button
            type="button"
            className="tool-btn danger"
            data-testid="rf-btn-wrong"
            onClick={() => onRapidFireAttempt?.('WRONG')}
            style={{
              padding: 'var(--space-md)',
              fontSize: 'var(--text-md)',
              fontWeight: 700,
              justifyContent: 'center',
            }}
          >
            Wrong (2)
          </button>
          <button
            type="button"
            className="tool-btn"
            data-testid="rf-btn-pass"
            onClick={() => onRapidFireAttempt?.('PASS')}
            style={{
              padding: 'var(--space-md)',
              fontSize: 'var(--text-md)',
              fontWeight: 700,
              justifyContent: 'center',
            }}
          >
            Pass (3)
          </button>
        </div>
      ) : (
        <>
          {/* Option Selection Buttons if Question Has Options */}
          {stage.options && stage.options.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-xs)' }}>
              {stage.options.map((opt: any) => {
                const isSelected = (stage.selectedOptionIds ?? []).includes(opt.optionId);
                return (
                  <button
                    key={opt.optionId}
                    type="button"
                    className={`tool-btn ${isSelected ? 'accent' : ''}`}
                    data-testid={`conductor-opt-btn-${opt.optionId}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectOption?.(opt.optionId)}
                    style={{
                      padding: '10px 12px',
                      textAlign: 'left',
                      justifyContent: 'space-between',
                      whiteSpace: 'normal',
                    }}
                  >
                    <span>
                      <span style={{ fontFamily: 'var(--font-outlier)', fontWeight: 700, marginRight: '6px' }}>
                        {opt.displayKey}
                      </span>
                      {resolveLocalizedText(opt.label, language).primary}
                    </span>
                    {isSelected && (
                      <span aria-hidden="true" style={{ fontFamily: 'var(--font-outlier)', fontWeight: 700 }}>
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Progressive Clue Controls */}
          {(stage.typeId === 'PROGRESSIVE_CLUE' || stage.typeId === 'CLUES') && (
            <button
              type="button"
              className="tool-btn"
              data-testid="conductor-reveal-clue-btn"
              onClick={() => onRevealNextClue?.()}
              style={{
                padding: 'var(--space-sm) var(--space-md)',
                color: 'var(--color-cool)',
                borderColor: 'var(--color-cool)',
              }}
            >
              {strings.revealHintButton} ({(stage.revealedClues ?? []).length} / {stage.totalCluesCount ?? 0})
            </button>
          )}

          {/* Progressive Visual Tile Reveal Controls */}
          {(stage.typeId === 'PROGRESSIVE_VISUAL_REVEAL' || stage.typeId === 'PIC_REVEAL') && stage.visualTileMask && (
            <div style={{ display: 'flex', gap: 'var(--space-xs)', flexWrap: 'wrap' }}>
              {Array.from({
                length: stage.visualTileMask.rows * stage.visualTileMask.cols,
              }).map((_, idx) => {
                const opened = stage.visualTileMask!.revealedTileIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    className="tool-btn"
                    disabled={opened}
                    onClick={() => onRevealTile?.(idx)}
                    style={{
                      padding: 'var(--space-2xs) var(--space-sm)',
                      fontFamily: 'var(--font-outlier)',
                    }}
                  >
                    Tile #{idx + 1}
                  </button>
                );
              })}
            </div>
          )}

          {/* Word Reveal Grapheme Controls */}
          {stage.typeId === 'WORD_REVEAL' && stage.wordGraphemeSlots && (
            <div style={{ display: 'flex', gap: 'var(--space-xs)', flexWrap: 'wrap' }}>
              {stage.wordGraphemeSlots.map((slot: any) => (
                <button
                  key={slot.index}
                  type="button"
                  className="tool-btn"
                  disabled={slot.isSpace || slot.isRevealed}
                  onClick={() => onRevealGrapheme?.(slot.index)}
                  style={{
                    padding: 'var(--space-2xs) var(--space-sm)',
                    fontFamily: 'var(--font-outlier)',
                  }}
                >
                  Slot #{slot.index + 1} {slot.isRevealed ? `(${slot.grapheme ?? ''})` : ''}
                </button>
              ))}
            </div>
          )}

          {/* Wager Risk Controls */}
          {(stage.typeId === 'WAGER_RISK' || stage.typeId === 'WAGER') && (
            <div style={{ display: 'flex', gap: 'var(--space-xs)', flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="panel-subtext" style={{ fontWeight: 600 }}>Select Stake:</span>
              {[10, 20, 40, 60].map((halfPts) => (
                <button
                  key={halfPts}
                  type="button"
                  className={`tool-btn ${stage.wageredHalfPoints === halfPts ? 'accent' : ''}`}
                  onClick={() => onRecordWager?.(halfPts)}
                  style={{
                    padding: 'var(--space-2xs) var(--space-sm)',
                    fontFamily: 'var(--font-outlier)',
                  }}
                >
                  Stake {halfPts / 2} pts
                </button>
              ))}
            </div>
          )}

          {/* Score Transaction Banner (shown immediately after scoring a question) */}
          {(scoreTransaction ?? projection.lastScoreEvent) && (() => {
            const tx = (scoreTransaction ?? projection.lastScoreEvent)!;
            const isPositive = tx.deltaHalfPoints > 0;
            const isNegative = tx.deltaHalfPoints < 0;
            const accentColor = isPositive
              ? 'var(--color-ok)'
              : isNegative
              ? 'var(--color-bad)'
              : 'var(--color-muted)';
            const bgColor = isPositive
              ? 'var(--color-ok-soft)'
              : isNegative
              ? 'var(--color-bad-soft)'
              : 'var(--color-paper-3)';
            const deltaText = `${tx.deltaHalfPoints > 0 ? '+' : ''}${formatScoreHalfPoints(tx.deltaHalfPoints, useDevanagariNumerals)} pts`;
            const totalText = `${formatScoreHalfPoints(tx.newTotalHalfPoints, useDevanagariNumerals)} pts`;
            return (
              <div
                data-testid="conductor-score-transaction-banner"
                role="status"
                aria-live="polite"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 'var(--space-sm)',
                  padding: 'var(--space-sm) var(--space-md)',
                  borderRadius: 'var(--radius-card)',
                  border: `1px solid ${accentColor}`,
                  backgroundColor: bgColor,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--color-ink)' }}>
                      {tx.teamLabel}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-outlier)',
                        fontWeight: 800,
                        fontSize: 'var(--text-sm)',
                        color: accentColor,
                      }}
                    >
                      {deltaText} {isPositive ? 'awarded' : isNegative ? 'deducted' : '(no change)'}
                    </span>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-ink-2)', fontFamily: 'var(--font-outlier)' }}>
                      New Total: <strong>{totalText}</strong>
                    </span>
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                    Rule: {tx.ruleLabel}
                  </div>
                </div>
                {onUndoLastAction && (
                  <button
                    type="button"
                    className="tool-btn"
                    data-testid="conductor-tx-undo-btn"
                    onClick={() => onUndoLastAction()}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    Undo Score
                  </button>
                )}
              </div>
            );
          })()}

          {/* Core Stage Action Buttons: Auto-Evaluated vs Conductor-Judged */}
          <div style={{ display: 'flex', gap: 'var(--space-xs)', flexWrap: 'wrap', marginTop: 'var(--space-2xs)' }}>
            {isAutoEvaluated ? (
              <>
                <button
                  type="button"
                  className="tool-btn accent"
                  data-testid="conductor-lock-btn"
                  disabled={stage.phase === 'REVEALED' || (stage.selectedOptionIds?.length ?? 0) === 0}
                  onClick={() => onLockSelection?.()}
                >
                  {strings.lockOptionButton} (L)
                </button>
                <button
                  type="button"
                  className="tool-btn success"
                  data-testid="conductor-auto-score-btn"
                  disabled={stage.phase === 'REVEALED'}
                  onClick={() => onRevealAndAutoScore?.()}
                >
                  {(stage.selectedOptionIds?.length ?? 0) > 0
                    ? `${strings.revealAndScoreButton} (R)`
                    : 'Reveal (No Answer · 0 pts) (R)'}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="tool-btn success"
                  data-testid="conductor-score-correct-btn"
                  disabled={stage.phase === 'REVEALED'}
                  onClick={() => onRevealAndScore?.('CORRECT')}
                >
                  Mark Correct (R)
                </button>
                <button
                  type="button"
                  className="tool-btn danger"
                  data-testid="conductor-score-wrong-btn"
                  disabled={stage.phase === 'REVEALED'}
                  onClick={() => onRevealAndScore?.('WRONG')}
                >
                  Mark Wrong (W)
                </button>
              </>
            )}
            <button
              type="button"
              className="tool-btn"
              data-testid="conductor-pass-bounce-btn"
              disabled={stage.phase === 'REVEALED'}
              onClick={() => onPassOrBounce?.()}
            >
              {strings.passBounceButton} (P)
            </button>
            <button
              type="button"
              className="tool-btn"
              data-testid="conductor-undo-btn"
              onClick={() => onUndoLastAction?.()}
            >
              {strings.undoLastActionButton} (Ctrl+Z)
            </button>
          </div>
        </>
      )}
    </div>
  );
};
