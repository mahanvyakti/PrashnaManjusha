import React from 'react';
import type { LanguageCode, PrivateConductorProjection, PublicAudienceProjection } from '@quiz/contracts';
import { formatScoreHalfPoints, resolveLocalizedText, UI_TRANSLATIONS } from '../i18n/translations';
import type { AutoEvalResult } from './AutoScoreEvaluator';

export interface ConductorControlDispatcherProps {
  projection: PrivateConductorProjection;
  language?: LanguageCode;
  useDevanagariNumerals?: boolean;
  isAutoEvaluated?: boolean;
  isTimerExpired?: boolean;
  isTimerIdle?: boolean;
  canPass?: boolean;
  onStartTimer?: () => void;
  autoEvalPreview?: AutoEvalResult | null;
  scoreTransaction?: PublicAudienceProjection['lastScoreEvent'] | null;
  openEndedAnswerText?: string;
  onChangeOpenEndedAnswerText?: (val: string) => void;
  showDidYouKnowOnAudience?: boolean;
  onToggleShowDidYouKnowOnAudience?: () => void;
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
  isTimerExpired = false,
  isTimerIdle = false,
  canPass = true,
  onStartTimer,
  autoEvalPreview = null,
  scoreTransaction,
  openEndedAnswerText = '',
  onChangeOpenEndedAnswerText,
  showDidYouKnowOnAudience = false,
  onToggleShowDidYouKnowOnAudience,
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

      {/* Private Conductor Answer Key, Clue & "Did You Know?" Knowledge Panel */}
      <div
        data-testid="conductor-private-answer-panel"
        style={{
          backgroundColor: 'var(--color-paper-3)',
          borderLeft: '3px solid var(--color-cool)',
          padding: 'var(--space-sm) var(--space-md)',
          borderRadius: 'var(--radius-pill)',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <div style={{ fontSize: 'var(--text-xs)', textTransform: 'uppercase', color: 'var(--color-cool)', fontWeight: 700, fontFamily: 'var(--font-outlier)' }}>
          Private Conductor Answer Key & Host Knowledge (Host Only)
        </div>
        <div style={{ fontSize: 'var(--text-lg)', fontWeight: 700 }}>
          {resolveLocalizedText(projection.privateCorrectAnswerDisplay, language).primary || '—'}
        </div>
        {projection.privateHostClue && resolveLocalizedText(projection.privateHostClue, language).primary && (
          <div
            data-testid="conductor-host-clue"
            style={{
              fontSize: 'var(--text-sm)',
              color: 'var(--color-ink)',
              backgroundColor: 'var(--color-paper-2)',
              border: '1px solid var(--color-rule)',
              borderRadius: '6px',
              padding: '6px 10px',
            }}
          >
            <strong style={{ color: 'var(--color-accent)', fontSize: 'var(--text-xs)', textTransform: 'uppercase' }}>Clue / Hint: </strong>
            {resolveLocalizedText(projection.privateHostClue, language).primary}
          </div>
        )}
        {(() => {
          const factObj = projection.privateDidYouKnow || projection.privateHostNotes;
          const factText = factObj ? resolveLocalizedText(factObj, language).primary : '';
          if (!factText) return null;
          return (
            <div
              data-testid="conductor-did-you-know"
              style={{
                fontSize: 'var(--text-sm)',
                color: 'var(--color-ink-2)',
                backgroundColor: 'var(--color-paper-2)',
                border: '1px solid var(--color-rule)',
                borderRadius: '6px',
                padding: '6px 10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: '200px' }}>
                <strong style={{ color: 'var(--color-cool)', fontSize: 'var(--text-xs)', textTransform: 'uppercase' }}>
                  More Facts / Did You Know?:{' '}
                </strong>
                {factText}
              </div>
              {stage.phase === 'REVEALED' && onToggleShowDidYouKnowOnAudience && (
                <button
                  type="button"
                  data-testid="conductor-toggle-fact-audience-btn"
                  className={`tool-btn ${showDidYouKnowOnAudience ? 'accent' : ''}`}
                  style={{ padding: '3px 8px', fontSize: '0.72rem', flexShrink: 0 }}
                  onClick={onToggleShowDidYouKnowOnAudience}
                >
                  {showDidYouKnowOnAudience ? '✓ Fact Shown on Projector' : 'Show Fact on Audience Screen'}
                </button>
              )}
            </div>
          );
        })()}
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

      {/* Timer Not Started Guard Banner — prevents accidental option/wrong-buzzer clicks while reading question */}
      {isTimerIdle && stage.phase === 'SHOWN' && (
        <div
          data-testid="conductor-timer-idle-banner"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '8px 12px',
            borderRadius: 'var(--radius-pill)',
            border: '1px solid var(--color-rule-2)',
            backgroundColor: 'var(--color-paper-3)',
            color: 'var(--color-ink-2)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600,
          }}
        >
          <span>⏱ Timer not started — Press <strong>Start (Space)</strong> to unlock answering &amp; scoring.</span>
          {onStartTimer && (
            <button type="button" className="tool-btn accent" onClick={onStartTimer} style={{ padding: '4px 10px', fontSize: 'var(--text-xs)' }}>
              Start Timer
            </button>
          )}
        </div>
      )}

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
            disabled={stage.phase === 'REVEALED' || isTimerIdle}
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
            disabled={stage.phase === 'REVEALED' || isTimerIdle}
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
            disabled={stage.phase === 'REVEALED' || !canPass}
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
          {/* Time-Up Option Freeze Notice */}
          {isTimerExpired && stage.phase !== 'REVEALED' && stage.options && stage.options.length > 0 && (
            <div
              data-testid="conductor-timeup-freeze-banner"
              role="alert"
              style={{
                padding: '8px 12px',
                borderRadius: 'var(--radius-pill)',
                border: '1px solid var(--color-bad)',
                backgroundColor: 'var(--color-bad-soft)',
                color: 'var(--color-bad)',
                fontSize: 'var(--text-xs)',
                fontWeight: 700,
              }}
            >
              ⏱ Time Up — Option selection & Lock are frozen. Pass to next team, Reveal (No Answer), or Reset Timer to grant extra time.
            </div>
          )}

          {/* Option Selection Buttons if Question Has Options */}
          {stage.options && stage.options.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-xs)' }}>
              {stage.options.map((opt: any) => {
                const isSelected = (stage.selectedOptionIds ?? []).includes(opt.optionId);
                return (
                  <button
                    key={opt.optionId}
                    type="button"
                    disabled={stage.phase === 'REVEALED' || stage.phase === 'LOCKED' || isTimerExpired || isTimerIdle}
                    className={`tool-btn ${isSelected ? 'accent' : ''}`}
                    data-testid={`conductor-opt-btn-${opt.optionId}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectOption?.(opt.optionId)}
                    style={{
                      padding: '10px 12px',
                      textAlign: 'left',
                      justifyContent: 'space-between',
                      whiteSpace: 'normal',
                      opacity: (isTimerExpired || isTimerIdle || stage.phase === 'LOCKED') && stage.phase !== 'REVEALED' ? 0.6 : 1,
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

          {/* Open-Ended Spoken Answer Input (Conductor records what the team answered for audit & side-by-side reveal) */}
          {!isAutoEvaluated && stage.typeId !== 'RAPID_FIRE' && (!stage.options || stage.options.length === 0) && (
            <div
              data-testid="conductor-open-ended-capture"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                padding: '10px 12px',
                borderRadius: 'var(--radius-card)',
                border: '1px solid var(--color-rule)',
                backgroundColor: 'var(--color-paper-3)',
              }}
            >
              <label
                htmlFor="open-ended-team-answer-input"
                style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase' }}
              >
                Team&apos;s Spoken Answer (Recorded for Audit &amp; Side-by-Side Reveal)
              </label>
              <input
                id="open-ended-team-answer-input"
                data-testid="conductor-open-ended-input"
                type="text"
                className="form-input"
                disabled={stage.phase === 'REVEALED'}
                placeholder="Type what the team answered (optional) before marking Correct or Wrong..."
                value={openEndedAnswerText}
                onChange={(e) => onChangeOpenEndedAnswerText?.(e.target.value)}
              />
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
                  disabled={
                    stage.phase === 'REVEALED' ||
                    stage.phase === 'LOCKED' ||
                    isTimerExpired ||
                    isTimerIdle ||
                    (stage.selectedOptionIds?.length ?? 0) === 0
                  }
                  onClick={() => onLockSelection?.()}
                >
                  {stage.phase === 'LOCKED' ? '✓ Option Locked' : `${strings.lockOptionButton} (L)`}
                </button>
                <button
                  type="button"
                  className={`tool-btn ${isTimerExpired && stage.phase !== 'LOCKED' ? '' : 'success'}`}
                  data-testid="conductor-auto-score-btn"
                  disabled={stage.phase === 'REVEALED' || isTimerIdle}
                  onClick={() => onRevealAndAutoScore?.()}
                >
                  {isTimerExpired && stage.phase !== 'LOCKED'
                    ? 'Reveal Official Answer (Time Up · 0 pts) (R)'
                    : (stage.selectedOptionIds?.length ?? 0) > 0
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
                  disabled={stage.phase === 'REVEALED' || isTimerIdle || isTimerExpired}
                  onClick={() => onRevealAndScore?.('CORRECT')}
                >
                  Mark Correct (R)
                </button>
                <button
                  type="button"
                  className="tool-btn danger"
                  data-testid="conductor-score-wrong-btn"
                  disabled={stage.phase === 'REVEALED' || isTimerIdle}
                  onClick={() => onRevealAndScore?.('WRONG')}
                >
                  Mark Wrong (W)
                </button>
                <button
                  type="button"
                  className={`tool-btn ${isTimerExpired ? 'accent' : ''}`}
                  data-testid="conductor-reveal-no-answer-btn"
                  disabled={stage.phase === 'REVEALED' || isTimerIdle}
                  onClick={() => onRevealAndAutoScore?.()}
                >
                  {isTimerExpired ? 'Reveal Official Answer (Time Up · 0 pts)' : 'Reveal Only (0 pts)'}
                </button>
              </>
            )}
            <button
              type="button"
              className="tool-btn"
              data-testid="conductor-pass-bounce-btn"
              disabled={stage.phase === 'REVEALED' || !canPass}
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
              {stage.phase === 'LOCKED' ? 'Unlock Option (Ctrl+Z)' : `${strings.undoLastActionButton} (Ctrl+Z)`}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
