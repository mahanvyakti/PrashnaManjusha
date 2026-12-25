import React, { useMemo, useState } from 'react';
import type { QuestionRecord, RoundConfig } from '@quiz/contracts';
import { getQuestionTypeMeta } from '@quiz/ui-kit';
import { computeMatchQuestionTurnAssignments, getMatchSubroundBuckets, hasExplicitSubrounds } from '../../domain/MatchStructureEngine';

export interface QuizMindmapCanvasProps {
  quizTitle: string;
  rounds: RoundConfig[];
  questionById: Map<string, QuestionRecord>;
  isCompleted: boolean;
  resolveSlotLabel: (slotId: string) => string;
  onMoveQuestionToMatch: (qId: string, fromRoundId: string, fromMatchId: string, toRoundId: string, toMatchId: string) => void;
  onRemoveQuestionFromMatch: (qId: string, roundId: string, matchId: string) => void;
  onDistributeRoundEvenly: (roundId: string) => void;
  onOpenAddQuestionsForMatch: (roundId: string, matchId: string) => void;
}

/**
 * Match-Native Actionable Mindmap Hierarchy:
 * Quiz -> Round -> Match Containers -> Team Containers (inside each Match) -> Explicitly Owned Question Cards
 */
export const QuizMindmapCanvas: React.FC<QuizMindmapCanvasProps> = ({
  quizTitle,
  rounds,
  questionById,
  isCompleted,
  resolveSlotLabel,
  onMoveQuestionToMatch,
  onRemoveQuestionFromMatch,
  onDistributeRoundEvenly,
  onOpenAddQuestionsForMatch,
}) => {
  const [selectedRoundId, setSelectedRoundId] = useState<string>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [collapsedMatches, setCollapsedMatches] = useState<Record<string, boolean>>({});
  const [zoom, setZoom] = useState<number>(1);

  const uniqueSubjects = useMemo(() => {
    const s = new Set<string>();
    rounds.forEach((r) =>
      (r.matches || []).forEach((m) =>
        m.questionIds.forEach((qid) => {
          const q = questionById.get(qid);
          if (q?.subjectTag) s.add(q.subjectTag);
        })
      )
    );
    return Array.from(s).sort();
  }, [rounds, questionById]);

  const allMatchOptions = useMemo(
    () =>
      rounds.flatMap((r) =>
        (r.matches || []).map((m) => ({
          key: `${r.id}::${m.id}`,
          roundId: r.id,
          matchId: m.id,
          label: `R${r.index} · ${m.title}`,
        }))
      ),
    [rounds]
  );

  const visibleRounds = selectedRoundId === 'ALL' ? rounds : rounds.filter((r) => r.id === selectedRoundId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="quiet-well" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '8px 12px' }}>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 'var(--text-xs)' }}>Hierarchy:</strong>
          <span className="panel-subtext" style={{ fontSize: '0.72rem' }}>
            {quizTitle} ➔ Round ➔ Match ➔ Teams ➔ Questions
          </span>
          <select className="filter-select" style={{ height: '26px', fontSize: '0.72rem' }} value={selectedRoundId} onChange={(e) => setSelectedRoundId(e.target.value)}>
            <option value="ALL">All Rounds ({rounds.length})</option>
            {rounds.map((r) => (
              <option key={r.id} value={r.id}>
                R{r.index}: {r.title?.en || r.title?.mr} ({(r.matches || []).reduce((s, m) => s + m.questionIds.length, 0)} Qs)
              </option>
            ))}
          </select>
          <select className="filter-select" style={{ height: '26px', fontSize: '0.72rem' }} value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
            <option value="ALL">All Subjects</option>
            {uniqueSubjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <span className="panel-subtext" style={{ fontSize: '0.7rem' }}>Zoom:</span>
          {[0.85, 1, 1.1].map((z) => (
            <button key={z} type="button" className={`tool-btn ${zoom === z ? 'accent' : ''}`} style={{ padding: '2px 7px', fontSize: '0.68rem' }} onClick={() => setZoom(z)}>
              {Math.round(z * 100)}%
            </button>
          ))}
        </div>
      </div>

      <div
        data-testid="quiz-mindmap-canvas"
        style={{
          overflow: 'auto',
          maxHeight: '680px',
          padding: '16px',
          borderRadius: '10px',
          backgroundColor: '#11131b',
          border: '1px solid #262a38',
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {visibleRounds.map((round) => {
            const matches = round.matches || [];
            const isBuzzer = round.mode === 'BUZZER' || round.allocationMode === 'BUZZER';
            const totalRoundQs = matches.reduce((s, m) => s + m.questionIds.length, 0);

            return (
              <div
                key={round.id}
                style={{
                  borderRadius: '10px',
                  border: '1.5px solid #c88c4b',
                  backgroundColor: '#161924',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid #262b3d', paddingBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#111827', backgroundColor: '#f5c542', padding: '2px 8px', borderRadius: '4px' }}>
                      ROUND {round.index}
                    </span>
                    <strong style={{ fontSize: '0.92rem', color: '#f9fafb' }}>{round.title?.en || round.title?.mr}</strong>
                    <span style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                      {round.mode} · {totalRoundQs} Questions · {matches.length} {matches.length === 1 ? 'Match' : 'Matches'}
                    </span>
                  </div>
                  {matches.length > 1 && (
                    <button
                      type="button"
                      className="tool-btn"
                      disabled={isCompleted || totalRoundQs === 0}
                      style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                      onClick={() => onDistributeRoundEvenly(round.id)}
                    >
                      Distribute Qs Evenly Across Matches
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '12px' }}>
                  {matches.map((match) => {
                    const isMatchCollapsed = Boolean(collapsedMatches[match.id]);
                    const teamSlots =
                      match.participantSlotIds.length > 0
                        ? match.participantSlotIds.map((sid) => ({ key: sid, label: resolveSlotLabel(sid) }))
                        : (match.seedSources || []).map((s, i) => ({ key: `SEED_${i}`, label: s.label }));

                    const turnAssignments = computeMatchQuestionTurnAssignments(
                      round,
                      match,
                      teamSlots.map((t) => t.key)
                    );

                    const matchesFilter = (qId: string) =>
                      subjectFilter === 'ALL' || (questionById.get(qId)?.subjectTag || 'General') === subjectFilter;

                    const openBuzzerItems = turnAssignments
                      .filter((a) => a.isBuzzer && matchesFilter(a.questionId))
                      .map((a) => ({ qId: a.questionId, localIdx: a.positionInMatch }));

                    const teamBuckets = teamSlots.map((team, tIdx) => {
                      const assigned = turnAssignments
                        .filter((a) => !a.isBuzzer && a.assignedTeamIndex === tIdx && matchesFilter(a.questionId))
                        .map((a) => ({ qId: a.questionId, localIdx: a.positionInMatch }));
                      return { team, assigned };
                    });

                    const counts = teamBuckets.map((b) => b.assigned.length);
                    const isUneven = !isBuzzer && counts.length > 1 && Math.max(...counts) - Math.min(...counts) > 0;
                    const displayBuckets =
                      openBuzzerItems.length > 0
                        ? [
                            ...teamBuckets.filter((b) => b.assigned.length > 0 || !isBuzzer),
                            {
                              team: { key: `${match.id}_OPEN_BUZZER`, label: '⚡ Open Buzzer Pool (All Teams)' },
                              assigned: openBuzzerItems,
                            },
                          ]
                        : teamBuckets;

                    return (
                      <div
                        key={match.id}
                        style={{
                          borderRadius: '8px',
                          border: '1px solid #2e3447',
                          backgroundColor: '#1b1f2d',
                          padding: '10px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.8rem', color: '#93c5fd' }}>
                              {round.title?.en || `Round ${round.index}`} · {match.title}
                            </strong>
                            <span style={{ fontSize: '0.68rem', color: '#9ca3af' }}>
                              ({teamSlots.length} Teams · {match.questionIds.length} Qs)
                            </span>
                            {isUneven && (
                              <span style={{ fontSize: '0.64rem', color: '#fbbf24', backgroundColor: 'rgba(251,191,36,0.14)', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                                ⚠ Uneven Qs/Team
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                              type="button"
                              className="tool-btn accent"
                              disabled={isCompleted}
                              style={{ padding: '1px 6px', fontSize: '0.66rem' }}
                              onClick={() => onOpenAddQuestionsForMatch(round.id, match.id)}
                            >
                              + Add Q
                            </button>
                            <button
                              type="button"
                              className="tool-btn"
                              style={{ padding: '1px 6px', fontSize: '0.66rem' }}
                              onClick={() => setCollapsedMatches((p) => ({ ...p, [match.id]: !p[match.id] }))}
                            >
                              {isMatchCollapsed ? '▸' : '▾'}
                            </button>
                          </div>
                        </div>

                        {!isMatchCollapsed && hasExplicitSubrounds(round) && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {getMatchSubroundBuckets(round, match).map((bucket) => {
                              const sr = bucket.subround;
                              const srTitle = sr.title?.en || sr.title?.mr || `Subround ${sr.index}`;
                              const srIsBuzzer = sr.mode === 'BUZZER' || sr.allocationMode === 'BUZZER';
                              return (
                                <div
                                  key={sr.id}
                                  style={{
                                    borderRadius: '7px',
                                    border: `1px solid ${srIsBuzzer ? 'rgba(245,197,66,0.45)' : '#334155'}`,
                                    backgroundColor: '#131620',
                                    padding: '8px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '6px',
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', borderBottom: '1px solid #222738', paddingBottom: '4px' }}>
                                    <span style={{ fontSize: '0.74rem', fontWeight: 800, color: srIsBuzzer ? '#f5c542' : '#93c5fd' }}>
                                      {sr.index}. {srIsBuzzer ? '⚡ ' : ''}{srTitle}
                                    </span>
                                    <span style={{ fontSize: '0.65rem', color: '#9ca3af', fontWeight: 700 }}>
                                      {sr.mode} · {sr.timerDurationSeconds ?? 30}s · {bucket.questionIds.length} Qs
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    {bucket.questionIds.filter(matchesFilter).map((qId, qIdx) => {
                                      const q = questionById.get(qId);
                                      return (
                                        <span
                                          key={`${qId}-${qIdx}`}
                                          style={{
                                            fontSize: '0.64rem',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            backgroundColor: '#1e2433',
                                            color: '#e2e8f0',
                                            border: '1px solid #2e3447',
                                          }}
                                          title={q?.prompt?.mr || q?.prompt?.en || qId}
                                        >
                                          Q{qIdx + 1}: {q?.subjectTag || 'General'}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {!isMatchCollapsed && !hasExplicitSubrounds(round) && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                            {displayBuckets.map(({ team, assigned }) => {
                              const subjectMix = Array.from(
                                assigned.reduce((acc, item) => {
                                  const subj = questionById.get(item.qId)?.subjectTag || 'General';
                                  acc.set(subj, (acc.get(subj) || 0) + 1);
                                  return acc;
                                }, new Map<string, number>())
                              );

                              return (
                                <div
                                  key={team.key}
                                  style={{
                                    borderRadius: '7px',
                                    border: '1px solid #2f364a',
                                    backgroundColor: '#131620',
                                    padding: '8px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '6px',
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px', borderBottom: '1px solid #222738', paddingBottom: '5px' }}>
                                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#4ade80' }}>{team.label}</span>
                                    <span style={{ fontSize: '0.66rem', color: '#9ca3af', fontWeight: 700, flexShrink: 0 }}>{assigned.length} Qs</span>
                                  </div>

                                  {subjectMix.length > 0 && (
                                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                      {subjectMix.map(([subj, cnt]) => (
                                        <span key={subj} style={{ fontSize: '0.62rem', color: '#cbd5e1', backgroundColor: '#1e2433', padding: '1px 5px', borderRadius: '4px' }}>
                                          {subj} ×{cnt}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  {assigned.length === 0 ? (
                                    <div style={{ fontSize: '0.68rem', color: '#6b7280', fontStyle: 'italic' }}>No questions assigned</div>
                                  ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                      {assigned.map(({ qId, localIdx }) => {
                                        const q = questionById.get(qId);
                                        return (
                                          <div
                                            key={`${qId}-${localIdx}`}
                                            style={{
                                              padding: '5px 7px',
                                              borderRadius: '5px',
                                              backgroundColor: '#191e2b',
                                              border: '1px solid #262d40',
                                              display: 'flex',
                                              flexDirection: 'column',
                                              gap: '3px',
                                            }}
                                          >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                                              <span style={{ fontSize: '0.64rem', fontWeight: 800, color: '#93c5fd' }}>
                                                Q{localIdx + 1} · {q ? getQuestionTypeMeta(q.typeId).shortLabel : 'Q'}
                                              </span>
                                              <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
                                                {allMatchOptions.length > 1 && (
                                                  <select
                                                    disabled={isCompleted}
                                                    value={`${round.id}::${match.id}`}
                                                    onChange={(e) => {
                                                      const [toR, toM] = e.target.value.split('::');
                                                      if (toR && toM) onMoveQuestionToMatch(qId, round.id, match.id, toR, toM);
                                                    }}
                                                    style={{ height: '19px', fontSize: '0.6rem', background: '#11131b', color: '#e5e7eb', border: '1px solid #334155', borderRadius: '3px' }}
                                                    title="Move question to another match"
                                                  >
                                                    {allMatchOptions.map((opt) => (
                                                      <option key={opt.key} value={opt.key}>{opt.label}</option>
                                                    ))}
                                                  </select>
                                                )}
                                                <button
                                                  type="button"
                                                  disabled={isCompleted}
                                                  onClick={() => onRemoveQuestionFromMatch(qId, round.id, match.id)}
                                                  style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '0.72rem', padding: '0 3px' }}
                                                  title="Remove from match"
                                                >
                                                  ×
                                                </button>
                                              </div>
                                            </div>
                                            <div style={{ fontSize: '0.71rem', color: '#e5e7eb', lineHeight: 1.25 }}>
                                              {q?.prompt?.mr || q?.prompt?.en || qId}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
