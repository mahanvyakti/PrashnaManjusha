import React, { useState } from 'react';
import type { RoundAdvancementRule, RoundConfig } from '@quiz/contracts';

export interface TournamentBracketCanvasProps {
  rounds: RoundConfig[];
  isCompleted: boolean;
  resolveSlotLabel: (slotId: string) => string;
  onMoveSlotBetweenMatches: (roundId: string, slotId: string, fromMatchId: string, toMatchId: string) => void;
  onUpdateRoundAdvancement: (roundId: string, rule: RoundAdvancementRule) => void;
  onAdvanceRound: (roundIdx: number) => void;
}

/**
 * Match-Native Left-to-Right Visual Bracket Canvas
 * Reads directly from `rounds[].matches[]` (strictly disjoint SLOT_A..SLOT_Z participants + explicit seedSources).
 */
export const TournamentBracketCanvas: React.FC<TournamentBracketCanvasProps> = ({
  rounds,
  isCompleted,
  resolveSlotLabel,
  onMoveSlotBetweenMatches,
  onUpdateRoundAdvancement,
  onAdvanceRound,
}) => {
  const [dragged, setDragged] = useState<{ roundId: string; fromMatchId: string; slotId: string } | null>(null);
  const [dropTargetMatchId, setDropTargetMatchId] = useState<string | null>(null);

  const hasMatches = rounds.some((r) => (r.matches?.length ?? 0) > 0);
  if (!hasMatches) {
    return (
      <div className="quiet-well" style={{ padding: '18px', fontSize: 'var(--text-xs)', textAlign: 'center' }}>
        Choose <strong>Teams / Match</strong> and <strong>Top X Advance</strong> above, then click{' '}
        <strong>Build Match Structure</strong> to generate disjoint matches across all rounds.
      </div>
    );
  }

  const finalRound = rounds[rounds.length - 1];
  const finalMatch = finalRound?.matches?.[0];
  const championSlotId = finalMatch?.advancingSlotIds?.[0];

  return (
    <div
      data-testid="tournament-bracket-canvas"
      style={{
        overflowX: 'auto',
        padding: '16px',
        borderRadius: '10px',
        backgroundColor: '#11131b',
        border: '1px solid #262a38',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'stretch', gap: '0px', minWidth: 'max-content' }}>
        {rounds.map((round, rIdx) => {
          const matches = round.matches || [];
          const isFinalRound = rIdx === rounds.length - 1;
          const nextRound = rounds[rIdx + 1];
          const nextMatches = nextRound?.matches || [];
          const roundName = round.title?.en || round.title?.mr || `Round ${round.index}`;
          const advRule: RoundAdvancementRule = round.advancementRule || {
            mode: isFinalRound ? 'FINAL_WINNERS' : matches.length > 1 ? 'TOP_X_PER_MATCH' : 'TOP_X_OVERALL',
            advanceCount: isFinalRound ? 1 : 2,
          };

          return (
            <React.Fragment key={round.id}>
              {/* Round Column */}
              <div style={{ width: '286px', display: 'flex', flexDirection: 'column', gap: '12px', flexShrink: 0 }}>
                {/* Round Header + Inline Per-Round Advancement Config */}
                <div
                  style={{
                    backgroundColor: '#1e2230',
                    border: '1px solid #2e3447',
                    borderRadius: '6px',
                    padding: '8px 10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f3f4f6' }}>
                      Round {round.index}: {roundName}
                    </div>
                    <span
                      style={{
                        fontSize: '0.64rem',
                        fontWeight: 700,
                        color: '#f5c542',
                        backgroundColor: 'rgba(245, 197, 66, 0.12)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        flexShrink: 0,
                      }}
                    >
                      {matches.length} {matches.length === 1 ? 'Match' : 'Matches'}
                    </span>
                  </div>

                  {/* Per-Round Winner / Advancement Rule Editor */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.68rem', color: '#9ca3af' }}>
                    <span>Pick Top</span>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      disabled={isCompleted}
                      value={advRule.advanceCount}
                      onChange={(e) =>
                        onUpdateRoundAdvancement(round.id, {
                          ...advRule,
                          advanceCount: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      style={{
                        width: '44px',
                        height: '22px',
                        backgroundColor: '#11131b',
                        color: '#f5c542',
                        border: '1px solid #3b4259',
                        borderRadius: '4px',
                        padding: '0 4px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                      }}
                    />
                    <select
                      disabled={isCompleted}
                      value={advRule.mode}
                      onChange={(e) =>
                        onUpdateRoundAdvancement(round.id, {
                          ...advRule,
                          mode: e.target.value as RoundAdvancementRule['mode'],
                        })
                      }
                      style={{
                        flex: 1,
                        height: '22px',
                        backgroundColor: '#11131b',
                        color: '#e5e7eb',
                        border: '1px solid #3b4259',
                        borderRadius: '4px',
                        fontSize: '0.68rem',
                      }}
                    >
                      {!isFinalRound && <option value="TOP_X_PER_MATCH">per match</option>}
                      {!isFinalRound && <option value="TOP_X_OVERALL">overall</option>}
                      {isFinalRound && <option value="FINAL_WINNERS">final winner(s)</option>}
                    </select>
                  </div>
                </div>

                {/* Matches Vertical Stack (Containment isolates drag-drop reflow per round column) */}
                <div className="contained-column" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-around', gap: '14px' }}>
                  {matches.map((match) => {
                    const isDropHere = dropTargetMatchId === match.id;
                    const advSet = new Set(match.advancingSlotIds || []);
                    const hasDecided = match.status === 'COMPLETED' && advSet.size > 0;
                    const seeds = match.seedSources || [];

                    return (
                      <div
                        key={match.id}
                        onDragOver={(e) => {
                          if (dragged && dragged.roundId === round.id && dragged.fromMatchId !== match.id) {
                            e.preventDefault();
                            setDropTargetMatchId(match.id);
                          }
                        }}
                        onDragLeave={() => setDropTargetMatchId(null)}
                        onDrop={() => {
                          if (dragged && dragged.roundId === round.id) {
                            onMoveSlotBetweenMatches(round.id, dragged.slotId, dragged.fromMatchId, match.id);
                          }
                          setDragged(null);
                          setDropTargetMatchId(null);
                        }}
                        style={{
                          backgroundColor: '#191d28',
                          border: `1.5px solid ${isDropHere ? '#f5c542' : match.status === 'COMPLETED' ? '#22c55e' : '#2b3042'}`,
                          borderRadius: '6px',
                          overflow: 'hidden',
                          boxShadow: isDropHere ? '0 0 0 2px rgba(245,197,66,0.28)' : 'none',
                        }}
                      >
                        <div
                          style={{
                            padding: '5px 10px',
                            backgroundColor: '#151822',
                            borderBottom: '1px solid #262b3b',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.68rem',
                            color: '#9ca3af',
                            fontWeight: 700,
                          }}
                        >
                          <span>
                            {roundName} · {match.title}
                          </span>
                          <span>
                            {match.questionIds.length} Qs ·{' '}
                            {match.status === 'COMPLETED'
                              ? '✓ Done'
                              : match.participantSlotIds.length > 0
                              ? `${match.participantSlotIds.length} Teams`
                              : `${seeds.length} Slots`}
                          </span>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          {match.participantSlotIds.length > 0
                            ? match.participantSlotIds.map((slotId, tIdx) => {
                                const isAdv = hasDecided && advSet.has(slotId);
                                const isElim = hasDecided && !advSet.has(slotId);
                                const edgeColor = isAdv ? '#22c55e' : isElim ? '#ef4444' : '#4b5563';
                                const scorePts = (match.scoresBySlot?.[slotId] ?? 0) / 2;
                                return (
                                  <div
                                    key={slotId}
                                    draggable={!isCompleted && match.status !== 'COMPLETED'}
                                    onDragStart={() =>
                                      setDragged({ roundId: round.id, fromMatchId: match.id, slotId })
                                    }
                                    onDragEnd={() => {
                                      setDragged(null);
                                      setDropTargetMatchId(null);
                                    }}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      padding: '7px 10px',
                                      borderBottom: tIdx < match.participantSlotIds.length - 1 ? '1px solid #242938' : 'none',
                                      borderRight: `4px solid ${edgeColor}`,
                                      backgroundColor: isAdv ? 'rgba(34, 197, 94, 0.08)' : 'transparent',
                                      cursor: isCompleted || match.status === 'COMPLETED' ? 'default' : 'grab',
                                      gap: '8px',
                                    }}
                                  >
                                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: isElim ? '#9ca3af' : '#f3f4f6' }}>
                                      <span style={{ color: '#6b7280', marginRight: '5px' }}>⋮⋮</span>
                                      {resolveSlotLabel(slotId)}
                                    </span>
                                    <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: isAdv ? '#4ade80' : '#9ca3af', fontWeight: 700 }}>
                                      {scorePts > 0 || match.status === 'COMPLETED' ? `${scorePts}` : '—'}
                                    </span>
                                  </div>
                                );
                              })
                            : seeds.map((seed, pIdx) => (
                                <div
                                  key={`${seed.fromMatchId}-${seed.rank}-${pIdx}`}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '7px 10px',
                                    borderBottom: pIdx < seeds.length - 1 ? '1px solid #242938' : 'none',
                                    borderRight: '4px solid #374151',
                                    color: '#9ca3af',
                                    fontSize: '0.72rem',
                                    fontStyle: 'italic',
                                  }}
                                >
                                  <span>{seed.label}</span>
                                  <span style={{ color: '#6b7280' }}>TBD</span>
                                </div>
                              ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!isFinalRound && (
                  <button
                    type="button"
                    className="tool-btn accent"
                    disabled={isCompleted}
                    style={{ fontSize: '0.72rem', justifyContent: 'center' }}
                    onClick={() => onAdvanceRound(rIdx)}
                  >
                    Advance Top {advRule.advanceCount} ➔ {nextRound?.title?.en || `Round ${round.index + 1}`}
                  </button>
                )}
              </div>

              {/* SVG Elbow Connector Column */}
              {nextRound && (
                <div style={{ width: '48px', flexShrink: 0, display: 'flex', alignItems: 'center', paddingTop: '68px', paddingBottom: '36px' }}>
                  <svg viewBox="0 0 48 200" preserveAspectRatio="none" style={{ width: '48px', height: '100%', minHeight: '140px' }}>
                    {matches.map((_, mIdx) => {
                      const fromY = ((mIdx + 0.5) / Math.max(1, matches.length)) * 200;
                      const targetIdx = Math.min(
                        Math.max(0, nextMatches.length - 1),
                        Math.floor((mIdx / Math.max(1, matches.length)) * Math.max(1, nextMatches.length))
                      );
                      const toY = ((targetIdx + 0.5) / Math.max(1, nextMatches.length)) * 200;
                      return (
                        <path
                          key={mIdx}
                          d={`M 0 ${fromY} H 24 V ${toY} H 48`}
                          fill="none"
                          stroke="#3b4259"
                          strokeWidth="2"
                        />
                      );
                    })}
                  </svg>
                </div>
              )}
            </React.Fragment>
          );
        })}

        {/* Final Champion Winner Card */}
        <div style={{ width: '44px', flexShrink: 0, display: 'flex', alignItems: 'center', paddingTop: '68px' }}>
          <svg viewBox="0 0 44 100" preserveAspectRatio="none" style={{ width: '44px', height: '60px' }}>
            <path d="M 0 50 H 44" fill="none" stroke="#f5c542" strokeWidth="2.5" />
          </svg>
        </div>
        <div style={{ width: '215px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px', flexShrink: 0 }}>
          <span style={{ fontSize: '0.7rem', color: '#f5c542', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Final Winner(s) · Top {finalRound?.advancementRule?.advanceCount ?? 1}
          </span>
          <div
            style={{
              backgroundColor: championSlotId ? '#facc15' : '#1e2230',
              color: championSlotId ? '#111827' : '#e5e7eb',
              border: `2px solid ${championSlotId ? '#fde047' : '#f5c542'}`,
              borderRadius: '6px',
              padding: '10px 12px',
              fontWeight: 800,
              fontSize: '0.8rem',
            }}
          >
            {championSlotId
              ? `🏆 ${resolveSlotLabel(championSlotId)}`
              : `🏆 ${finalRound?.title?.en || 'Finale'} Winner`}
          </div>
        </div>
      </div>
    </div>
  );
};
