import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PublicAudienceProjection, TeamRecord } from '@quiz/contracts';
import { ModalDialog } from '@quiz/ui-kit';
import type { StoredQuizRecord } from '../views/QuizzesHubView';
import {
  canRunPreQuizBracketDraw,
  generateTransparentBracketDraw,
  type TransparentBracketDrawPlan,
} from '../../domain/MatchStructureEngine';

export interface LiveBracketDrawModalProps {
  isOpen: boolean;
  quiz: StoredQuizRecord | undefined;
  masterTeams?: TeamRecord[];
  onClose: () => void;
  onSyncDrawStateToProjector: (
    state: PublicAudienceProjection['bracketDrawState'] | null,
    showOnProjector: boolean
  ) => void;
  onApplyDrawPlan: (plan: TransparentBracketDrawPlan) => void;
}

function buildProjectionFromPlan(
  plan: TransparentBracketDrawPlan,
  revealedCount: number,
  phase: 'READY' | 'ANIMATING' | 'REVEALED',
  highlightSlotId: string | null
): NonNullable<PublicAudienceProjection['bracketDrawState']> {
  const revealedItems = plan.revealOrder.slice(0, revealedCount);
  const assignedSet = new Set(revealedItems.map((r) => r.slotId));
  const latestItem = revealedItems.length > 0 ? revealedItems[revealedItems.length - 1] : null;

  return {
    phase,
    drawNumber: plan.drawNumber,
    seedCode: plan.seedCode,
    avoidSameSchoolClash: plan.avoidSameSchoolClash,
    isSingleMatchSeatingDraw: plan.isSingleMatchSeatingDraw,
    revealedCount,
    totalToReveal: plan.revealOrder.length,
    highlightSlotId,
    poolSlots: plan.poolSlots.map((p) => ({
      ...p,
      isAssigned: assignedSet.has(p.slotId),
    })),
    matches: plan.matchCapacities.map((mc) => {
      const items = revealedItems
        .filter((r) => r.matchId === mc.matchId)
        .sort((a, b) => a.tableNumber - b.tableNumber);
      return {
        matchId: mc.matchId,
        title: mc.title,
        capacity: mc.capacity,
        assignedSlots: items.map((it) => ({
          slotId: it.slotId,
          slotCode: it.slotCode,
          label: it.label,
          schoolName: it.schoolName,
          tableNumber: it.tableNumber,
          isNewlyRevealed: latestItem?.slotId === it.slotId,
        })),
      };
    }),
  };
}

export const LiveBracketDrawModal: React.FC<LiveBracketDrawModalProps> = ({
  isOpen,
  quiz,
  masterTeams = [],
  onClose,
  onSyncDrawStateToProjector,
  onApplyDrawPlan,
}) => {
  const [avoidSameSchoolClash, setAvoidSameSchoolClash] = useState(true);
  const [projectLive, setProjectLive] = useState(true);
  const [drawNumber, setDrawNumber] = useState(0);
  const [plan, setPlan] = useState<TransparentBracketDrawPlan | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [highlightSlotId, setHighlightSlotId] = useState<string | null>(null);
  const animTimerRef = useRef<number | null>(null);

  const eligibility = useMemo(() => canRunPreQuizBracketDraw(quiz), [quiz]);

  const stopAnimation = () => {
    if (animTimerRef.current !== null) {
      window.clearInterval(animTimerRef.current);
      animTimerRef.current = null;
    }
    setIsAnimating(false);
    setHighlightSlotId(null);
  };

  // Reset cleanly when modal closes or active quiz changes
  useEffect(() => {
    if (!isOpen) {
      stopAnimation();
      setPlan(null);
      setRevealedCount(0);
    }
    return () => stopAnimation();
  }, [isOpen, quiz?.id]);

  // Sync live draw projection to Audience Projector whenever state changes
  useEffect(() => {
    if (!isOpen || !plan) return;
    const phase: 'READY' | 'ANIMATING' | 'REVEALED' =
      revealedCount >= plan.revealOrder.length
        ? 'REVEALED'
        : isAnimating
        ? 'ANIMATING'
        : 'READY';
    const proj = buildProjectionFromPlan(plan, revealedCount, phase, highlightSlotId);
    onSyncDrawStateToProjector(proj, projectLive);
  }, [isOpen, plan, revealedCount, isAnimating, highlightSlotId, projectLive]);

  const createFreshPlan = (): TransparentBracketDrawPlan | null => {
    if (!quiz || !eligibility.allowed) return null;
    stopAnimation();
    const nextNum = drawNumber + 1;
    const nextPlan = generateTransparentBracketDraw({
      quiz,
      drawNumber: nextNum,
      avoidSameSchoolClash,
      masterTeams,
    });
    setDrawNumber(nextNum);
    setPlan(nextPlan);
    setRevealedCount(0);
    setHighlightSlotId(null);
    return nextPlan;
  };

  const handleRunAnimatedDraw = () => {
    const activePlan = createFreshPlan();
    if (!activePlan || activePlan.revealOrder.length === 0) return;
    setIsAnimating(true);

    let revealed = 0;
    let spinTick = 0;
    const total = activePlan.revealOrder.length;

    animTimerRef.current = window.setInterval(() => {
      spinTick += 1;
      const unassigned = activePlan.revealOrder.slice(revealed);
      if (unassigned.length === 0) {
        stopAnimation();
        return;
      }
      // 2 quick visual spin ticks, then lock in the next drawn team on tick 3 (~540ms per team)
      if (spinTick % 3 !== 0) {
        const pick = unassigned[spinTick % unassigned.length];
        setHighlightSlotId(pick.slotId);
      } else {
        const nextItem = activePlan.revealOrder[revealed];
        revealed += 1;
        setHighlightSlotId(nextItem.slotId);
        setRevealedCount(revealed);
        if (revealed >= total) {
          stopAnimation();
        }
      }
    }, 180);
  };

  const handleStepNext = () => {
    stopAnimation();
    const activePlan = plan && revealedCount < plan.revealOrder.length ? plan : createFreshPlan();
    if (!activePlan) return;
    const nextCount = Math.min(activePlan.revealOrder.length, (plan && revealedCount < plan.revealOrder.length ? revealedCount : 0) + 1);
    setRevealedCount(nextCount);
    setHighlightSlotId(activePlan.revealOrder[nextCount - 1]?.slotId ?? null);
  };

  const handleInstantShuffle = () => {
    const activePlan = createFreshPlan();
    if (!activePlan) return;
    setRevealedCount(activePlan.revealOrder.length);
    setHighlightSlotId(null);
  };

  const handleAcceptAndApply = () => {
    if (!plan || !eligibility.allowed) return;
    stopAnimation();
    onApplyDrawPlan(plan);
    onClose();
  };

  const handleCloseModal = () => {
    stopAnimation();
    onSyncDrawStateToProjector(null, false);
    onClose();
  };

  const isFullyRevealed = Boolean(plan && revealedCount >= plan.revealOrder.length && plan.revealOrder.length > 0);

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={handleCloseModal}
      title="🎲 Live Transparent Team Draw & Bracket Allocation"
      maxWidth="820px"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {!eligibility.allowed ? (
          <div
            className="quiet-well"
            style={{
              borderColor: 'var(--color-warn)',
              backgroundColor: 'var(--color-warn-soft)',
              color: 'var(--color-ink)',
              padding: '12px 14px',
              fontWeight: 600,
            }}
          >
            🔒 {eligibility.reason}
          </div>
        ) : (
          <>
            <div
              className="quiet-well"
              style={{
                padding: '10px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                fontSize: 'var(--text-sm)',
              }}
            >
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={avoidSameSchoolClash}
                    onChange={(e) => setAvoidSameSchoolClash(e.target.checked)}
                  />
                  Avoid same-school clash in Round 1
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={projectLive}
                    onChange={(e) => setProjectLive(e.target.checked)}
                  />
                  📽 Project Live Draw on Audience Screen
                </label>
              </div>
              {plan && (
                <span className="status-pill ok" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                  Draw #{plan.drawNumber} · Seed {plan.seedCode}
                </span>
              )}
            </div>

            {plan?.partialWarning && (
              <div
                className="quiet-well"
                style={{
                  borderColor: 'var(--color-warn)',
                  backgroundColor: 'var(--color-warn-soft)',
                  color: 'var(--color-ink)',
                  padding: '8px 12px',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                }}
              >
                ⚠ {plan.partialWarning}
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="tool-btn accent"
                data-testid="draw-run-animated-btn"
                onClick={handleRunAnimatedDraw}
              >
                {plan ? '🔄 Re-Run Animated Draw' : '🎲 Run Animated Draw'}
              </button>
              <button
                type="button"
                className="tool-btn"
                data-testid="draw-step-next-btn"
                onClick={handleStepNext}
              >
                ⏭ Draw Next Team ({revealedCount}/{plan?.revealOrder.length ?? quiz?.fixtureSlots?.length ?? 0})
              </button>
              <button
                type="button"
                className="tool-btn"
                data-testid="draw-instant-shuffle-btn"
                onClick={handleInstantShuffle}
              >
                ⚡ Instant Shuffle All
              </button>
              {isAnimating && (
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => {
                    stopAnimation();
                    if (plan) setRevealedCount(plan.revealOrder.length);
                  }}
                >
                  ⏩ Reveal Rest Now
                </button>
              )}
            </div>

            {/* Live Draft Match Preview Grid */}
            {plan ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                  gap: '10px',
                  maxHeight: '360px',
                  overflowY: 'auto',
                }}
              >
                {plan.matchCapacities.map((mc) => {
                  const revealedForMatch = plan.revealOrder
                    .slice(0, revealedCount)
                    .filter((r) => r.matchId === mc.matchId)
                    .sort((a, b) => a.tableNumber - b.tableNumber);
                  return (
                    <div
                      key={mc.matchId}
                      className="quiet-well"
                      style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 'var(--text-sm)', color: 'var(--color-accent)' }}>{mc.title}</strong>
                        <span style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>
                          {revealedForMatch.length}/{mc.capacity}
                        </span>
                      </div>
                      {Array.from({ length: mc.capacity }).map((_, idx) => {
                        const item = revealedForMatch[idx];
                        return (
                          <div
                            key={idx}
                            style={{
                              padding: '5px 8px',
                              borderRadius: '6px',
                              border: `1px solid ${item ? 'var(--color-ok)' : 'var(--color-rule)'}`,
                              backgroundColor: item ? 'var(--color-paper)' : 'transparent',
                              fontSize: '0.76rem',
                              display: 'flex',
                              gap: '6px',
                              alignItems: 'center',
                            }}
                          >
                            <span className="num" style={{ fontWeight: 700, color: 'var(--color-muted)', flexShrink: 0 }}>
                              T{idx + 1}
                            </span>
                            <span style={{ fontWeight: item ? 700 : 400, color: item ? 'var(--color-ink)' : 'var(--color-muted)' }}>
                              {item ? item.label : 'Waiting...'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="quiet-well" style={{ padding: '24px', textAlign: 'center', color: 'var(--color-muted)', fontSize: 'var(--text-sm)' }}>
                Click <strong>🎲 Run Animated Draw</strong> (or <strong>⏭ Draw Next Team</strong>) to randomly assign participating schools into Round 1 matches transparently in front of the audience.
                <br />
                Your existing bracket is <strong>not</strong> modified until you click <strong>Accept &amp; Apply</strong>.
              </div>
            )}

            {/* Footer Commit Row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--color-rule)', paddingTop: '12px', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--color-muted)' }}>
                You can re-run as many times as needed before starting the quiz. Applying logs a SHA-256 audit event.
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="tool-btn" onClick={handleCloseModal}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="tool-btn success"
                  data-testid="draw-accept-apply-btn"
                  disabled={!isFullyRevealed}
                  onClick={handleAcceptAndApply}
                >
                  ✓ Accept &amp; Apply Draw to Bracket
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </ModalDialog>
  );
};
