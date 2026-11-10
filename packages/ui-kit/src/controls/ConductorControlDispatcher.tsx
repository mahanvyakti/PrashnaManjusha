import React from 'react';
import type { LanguageCode, PrivateConductorProjection } from '@quiz/contracts';
import { resolveLocalizedText, UI_TRANSLATIONS } from '../i18n/translations';

export interface ConductorControlDispatcherProps {
  projection: PrivateConductorProjection;
  language?: LanguageCode;
  onSelectOption?: (optionId: string) => void;
  onLockSelection?: () => void;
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
  onSelectOption,
  onLockSelection,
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
      <div data-testid="conductor-control-idle" style={{ padding: '16px', color: '#94A3B8' }}>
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
        gap: '16px',
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        padding: '20px',
        borderRadius: '12px',
        border: '1px solid #334155',
      }}
    >
      {/* Private Conductor Answer Key & Notes Box (NEVER sent to Audience) */}
      <div
        data-testid="conductor-private-answer-panel"
        style={{
          backgroundColor: '#1E293B',
          borderLeft: '4px solid #38BDF8',
          padding: '12px 16px',
          borderRadius: '8px',
        }}
      >
        <div style={{ fontSize: '12px', textTransform: 'uppercase', color: '#38BDF8', fontWeight: 700 }}>
          Private Conductor Answer Key (Host Only)
        </div>
        <div style={{ fontSize: '18px', fontWeight: 800, marginTop: '4px' }}>
          {resolveLocalizedText(projection.privateCorrectAnswerDisplay, language).primary || '—'}
        </div>
        {projection.privateHostNotes && (
          <div style={{ fontSize: '14px', color: '#CBD5E1', marginTop: '4px' }}>
            {resolveLocalizedText(projection.privateHostNotes, language).primary}
          </div>
        )}
      </div>

      {/* Type-Specific Conductor Action Surface */}
      {stage.typeId === 'RAPID_FIRE' ? (
        <div
          data-testid="rapid-fire-zero-scroll-console"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}
        >
          <button
            type="button"
            data-testid="rf-btn-correct"
            onClick={() => onRapidFireAttempt?.('CORRECT')}
            style={{
              padding: '20px',
              fontSize: '20px',
              fontWeight: 900,
              backgroundColor: '#059669',
              color: '#FFF',
              border: 'none',
              borderRadius: '10px',
              cursor: 'pointer',
            }}
          >
            ✓ CORRECT (1)
          </button>
          <button
            type="button"
            data-testid="rf-btn-wrong"
            onClick={() => onRapidFireAttempt?.('WRONG')}
            style={{
              padding: '20px',
              fontSize: '20px',
              fontWeight: 900,
              backgroundColor: '#DC2626',
              color: '#FFF',
              border: 'none',
              borderRadius: '10px',
              cursor: 'pointer',
            }}
          >
            ✗ WRONG (2)
          </button>
          <button
            type="button"
            data-testid="rf-btn-pass"
            onClick={() => onRapidFireAttempt?.('PASS')}
            style={{
              padding: '20px',
              fontSize: '20px',
              fontWeight: 900,
              backgroundColor: '#D97706',
              color: '#FFF',
              border: 'none',
              borderRadius: '10px',
              cursor: 'pointer',
            }}
          >
            ⏭ PASS (3)
          </button>
        </div>
      ) : (
        <>
          {/* Option Selection Buttons if Question Has Options */}
          {stage.options && stage.options.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
              {stage.options.map((opt: any) => {
                const isSelected = (stage.selectedOptionIds ?? []).includes(opt.optionId);
                return (
                  <button
                    key={opt.optionId}
                    type="button"
                    data-testid={`conductor-opt-btn-${opt.optionId}`}
                    onClick={() => onSelectOption?.(opt.optionId)}
                    style={{
                      padding: '12px 16px',
                      textAlign: 'left',
                      backgroundColor: isSelected ? '#F59E0B' : '#1E293B',
                      color: isSelected ? '#090D16' : '#F8FAFC',
                      border: '1px solid #475569',
                      borderRadius: '8px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.displayKey}: {resolveLocalizedText(opt.label, language).primary}
                  </button>
                );
              })}
            </div>
          )}

          {/* Progressive Clue Controls */}
          {stage.typeId === 'PROGRESSIVE_CLUE' && (
            <button
              type="button"
              data-testid="conductor-reveal-clue-btn"
              onClick={() => onRevealNextClue?.()}
              style={{
                padding: '12px 16px',
                backgroundColor: '#0284C7',
                color: '#FFF',
                fontWeight: 700,
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              💡 {strings.revealHintButton} ({(stage.revealedClues ?? []).length} / {stage.totalCluesCount ?? 0})
            </button>
          )}

          {/* Progressive Visual Tile Reveal Controls */}
          {stage.typeId === 'PROGRESSIVE_VISUAL_REVEAL' && stage.visualTileMask && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {Array.from({
                length: stage.visualTileMask.rows * stage.visualTileMask.cols,
              }).map((_, idx) => {
                const opened = stage.visualTileMask!.revealedTileIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={opened}
                    onClick={() => onRevealTile?.(idx)}
                    style={{
                      padding: '8px 12px',
                      backgroundColor: opened ? '#334155' : '#0284C7',
                      color: '#FFF',
                      borderRadius: '6px',
                      border: 'none',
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
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {stage.wordGraphemeSlots.map((slot: any) => (
                <button
                  key={slot.index}
                  type="button"
                  disabled={slot.isSpace || slot.isRevealed}
                  onClick={() => onRevealGrapheme?.(slot.index)}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: slot.isRevealed ? '#334155' : '#0284C7',
                    color: '#FFF',
                    borderRadius: '6px',
                    border: 'none',
                  }}
                >
                  Slot #{slot.index + 1}
                </button>
              ))}
            </div>
          )}

          {/* Wager Risk Controls */}
          {stage.typeId === 'WAGER_RISK' && (
            <div style={{ display: 'flex', gap: '8px' }}>
              {[10, 20, 40, 60].map((halfPts) => (
                <button
                  key={halfPts}
                  type="button"
                  onClick={() => onRecordWager?.(halfPts)}
                  style={{
                    padding: '8px 14px',
                    backgroundColor: '#7C3AED',
                    color: '#FFF',
                    borderRadius: '6px',
                    border: 'none',
                    fontWeight: 700,
                  }}
                >
                  Stake {halfPts / 2} pts
                </button>
              ))}
            </div>
          )}

          {/* Core Stage Action Buttons: Lock, Reveal Correct, Reveal Wrong, Pass/Bounce, Undo */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px' }}>
            <button
              type="button"
              data-testid="conductor-lock-btn"
              onClick={() => onLockSelection?.()}
              style={{
                padding: '12px 18px',
                backgroundColor: '#D97706',
                color: '#FFF',
                fontWeight: 800,
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              🔒 {strings.lockOptionButton} (L)
            </button>
            <button
              type="button"
              data-testid="conductor-score-correct-btn"
              onClick={() => onRevealAndScore?.('CORRECT')}
              style={{
                padding: '12px 18px',
                backgroundColor: '#059669',
                color: '#FFF',
                fontWeight: 800,
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              ✔ {strings.revealAndScoreButton} — Correct (R)
            </button>
            <button
              type="button"
              data-testid="conductor-score-wrong-btn"
              onClick={() => onRevealAndScore?.('WRONG')}
              style={{
                padding: '12px 18px',
                backgroundColor: '#DC2626',
                color: '#FFF',
                fontWeight: 800,
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              ✖ Wrong
            </button>
            <button
              type="button"
              data-testid="conductor-pass-bounce-btn"
              onClick={() => onPassOrBounce?.()}
              style={{
                padding: '12px 18px',
                backgroundColor: '#475569',
                color: '#FFF',
                fontWeight: 800,
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              ⏭ {strings.passBounceButton} (P)
            </button>
            <button
              type="button"
              data-testid="conductor-undo-btn"
              onClick={() => onUndoLastAction?.()}
              style={{
                padding: '12px 18px',
                backgroundColor: '#334155',
                color: '#F8FAFC',
                fontWeight: 700,
                borderRadius: '8px',
                border: '1px solid #64748B',
                cursor: 'pointer',
              }}
            >
              ↩ {strings.undoLastActionButton} (Ctrl+Z)
            </button>
          </div>
        </>
      )}
    </div>
  );
};
