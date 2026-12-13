import React, { useState } from 'react';
import type { RoundConfig, TeamRecord, TournamentConfig, TournamentStage } from '@quiz/contracts';
import { formatScoreHalfPoints } from '@quiz/ui-kit';
import {
  buildNextStageHeats,
  evaluateStageAdvancement,
  generateDefaultTournamentPreset,
  validateStageGuards,
} from '../../domain/TournamentBracketEngine';

export interface TournamentBracketViewProps {
  teams: TeamRecord[];
  rounds: RoundConfig[];
  teamScores: Record<string, number>;
  tournament: TournamentConfig;
  useDevanagariNumerals: boolean;
  onChangeTournament: (next: TournamentConfig) => void;
  onConductHeat: (stageId: string, heatId: string, heatTeamIds: string[], heatRoundIds: string[], resetScores: boolean) => void;
}

export const TournamentBracketView: React.FC<TournamentBracketViewProps> = ({
  teams,
  rounds,
  teamScores,
  tournament,
  useDevanagariNumerals,
  onChangeTournament,
  onConductHeat,
}) => {
  const [teamsPerHeat, setTeamsPerHeat] = useState(4);
  const [advancePerHeat, setAdvancePerHeat] = useState(2);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const showMsg = (kind: 'ok' | 'bad', text: string) => setFeedback({ kind, text });

  const handleGeneratePreset = () => {
    if (teams.length < 2) {
      showMsg('bad', 'Enroll at least 2 teams in this quiz before generating tournament heats.');
      return;
    }
    const generated = generateDefaultTournamentPreset(
      teams.map((t) => t.id),
      rounds.map((r) => r.id),
      teamsPerHeat,
      advancePerHeat
    );
    onChangeTournament(generated);
    showMsg('ok', `Generated ${generated.stages.length}-stage tournament for ${teams.length} teams.`);
  };

  const updateStage = (stageId: string, updater: (s: TournamentStage) => TournamentStage) => {
    onChangeTournament({
      ...tournament,
      stages: tournament.stages.map((s) => (s.stageId === stageId ? updater(s) : s)),
    });
  };

  const handleMoveTeamBetweenHeats = (stageId: string, teamId: string, fromHeatId: string, toHeatId: string) => {
    if (fromHeatId === toHeatId) return;
    updateStage(stageId, (st) => ({
      ...st,
      heats: st.heats.map((h) => {
        if (h.heatId === fromHeatId) return { ...h, teamIds: h.teamIds.filter((id) => id !== teamId) };
        if (h.heatId === toHeatId) return { ...h, teamIds: [...h.teamIds.filter((id) => id !== teamId), teamId] };
        return h;
      }),
    }));
  };

  const handleAdvanceToNextStage = (stageIdx: number) => {
    const current = tournament.stages[stageIdx];
    const nextStage = tournament.stages[stageIdx + 1];
    if (!current || !nextStage) return;

    const evalRes = evaluateStageAdvancement(current, teamScores);
    if (!evalRes.canAdvance) {
      showMsg('bad', evalRes.blockingReasons.join(' '));
      return;
    }

    const seededHeats = buildNextStageHeats({
      stagePrefix: nextStage.name.split('—')[0].trim(),
      advancingTeamIds: evalRes.advancingTeamIds,
      targetHeatCount: nextStage.heats.length,
      groupingMode: current.nextStageGrouping,
      roundIds: nextStage.heats[0]?.roundIds ?? rounds.slice(-1).map((r) => r.id),
    });

    onChangeTournament({
      ...tournament,
      activeStageId: nextStage.stageId,
      activeHeatId: seededHeats[0]?.heatId,
      stages: tournament.stages.map((s, idx) => {
        if (idx === stageIdx) return { ...s, advancingTeamIds: evalRes.advancingTeamIds };
        if (idx === stageIdx + 1) return { ...s, heats: seededHeats };
        return s;
      }),
    });
    showMsg(
      'ok',
      `Advanced ${evalRes.advancingTeamIds.length} team(s) into ${nextStage.name} (${current.nextStageGrouping}).`
    );
  };

  return (
    <div className="section-container" style={{ maxWidth: '1320px' }}>
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Multi-Stage Tournament Heats & Elimination</h2>
          <div className="panel-subtext">
            Split large rosters (e.g., 16 → 8 → 4) into parallel heats, advance Top X per heat or overall, regroup before or at runtime, and enforce tie-breaker guards.
          </div>
        </div>
        <span className="status-pill ok">{teams.length} Enrolled Teams</span>
      </div>

      {feedback && (
        <div
          role="status"
          className="quiet-well"
          style={{
            border: `1px solid ${feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)'}`,
            backgroundColor: feedback.kind === 'ok' ? 'var(--color-ok-soft)' : 'var(--color-bad-soft)',
            color: feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)',
            fontWeight: 600,
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Generator Bar */}
      <div className="panel-card" style={{ gap: '10px' }}>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className="form-field" style={{ width: '160px' }}>
            <span className="form-label">Teams Per Heat</span>
            <input
              type="number"
              className="form-input"
              min={2}
              max={12}
              value={teamsPerHeat}
              onChange={(e) => setTeamsPerHeat(Math.max(2, Number(e.target.value)))}
            />
          </label>
          <label className="form-field" style={{ width: '180px' }}>
            <span className="form-label">Advance Per Heat (Top X)</span>
            <input
              type="number"
              className="form-input"
              min={1}
              max={Math.max(1, teamsPerHeat - 1)}
              value={advancePerHeat}
              onChange={(e) => setAdvancePerHeat(Math.max(1, Number(e.target.value)))}
            />
          </label>
          <button type="button" className="tool-btn accent" onClick={handleGeneratePreset}>
            Auto-Build Stages ({teams.length} Teams)
          </button>
          {tournament.stages.length > 0 && (
            <button
              type="button"
              className="tool-btn danger"
              onClick={() => onChangeTournament({ enabled: false, stages: [] })}
            >
              Disable Heats (All Teams Together)
            </button>
          )}
        </div>
      </div>

      {/* Stages List */}
      {tournament.stages.length === 0 ? (
        <div className="panel-card" style={{ textAlign: 'center', padding: '28px' }}>
          <div style={{ fontWeight: 600 }}>No multi-stage heats configured for this quiz.</div>
          <div className="panel-subtext">
            Click "Auto-Build Stages" above to split your enrolled teams into heats (e.g., 4 heats of 4 → Semi-Finals → Grand Finale).
          </div>
        </div>
      ) : (
        tournament.stages.map((stage, stageIdx) => {
          const guardWarnings = validateStageGuards(stage, teams.map((t) => t.id));
          const evalRes = evaluateStageAdvancement(stage, teamScores);
          const hasNextStage = stageIdx < tournament.stages.length - 1;

          return (
            <div key={stage.stageId} className="panel-card" style={{ gap: '12px' }}>
              <div className="panel-card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <span className="panel-title">{stage.name}</span>
                  <div className="panel-subtext">
                    {stage.heats.length} Heat(s) · Rule: {stage.advancementRule.mode} (Top {stage.advancementRule.advanceCount}) · Scores: {stage.scoreCarryOver === 'RESET_TO_ZERO' ? 'Reset to 0' : 'Carry Over'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    className="form-select"
                    style={{ height: '30px', width: 'auto', fontSize: 'var(--text-xs)' }}
                    value={stage.advancementRule.mode}
                    onChange={(e) =>
                      updateStage(stage.stageId, (s) => ({
                        ...s,
                        advancementRule: { ...s.advancementRule, mode: e.target.value as any },
                      }))
                    }
                  >
                    <option value="TOP_X_PER_HEAT">Top X Per Heat</option>
                    <option value="TOP_X_OVERALL">Top X Overall Tally</option>
                    <option value="MANUAL">Manual Selection</option>
                  </select>
                  <input
                    type="number"
                    className="form-input"
                    title="Advance Count (Top X)"
                    style={{ width: '64px', height: '30px' }}
                    min={1}
                    value={stage.advancementRule.advanceCount}
                    onChange={(e) =>
                      updateStage(stage.stageId, (s) => ({
                        ...s,
                        advancementRule: { ...s.advancementRule, advanceCount: Math.max(1, Number(e.target.value)) },
                      }))
                    }
                  />
                  <select
                    className="form-select"
                    style={{ height: '30px', width: 'auto', fontSize: 'var(--text-xs)' }}
                    value={stage.scoreCarryOver}
                    onChange={(e) =>
                      updateStage(stage.stageId, (s) => ({ ...s, scoreCarryOver: e.target.value as any }))
                    }
                  >
                    <option value="RESET_TO_ZERO">Reset Scores Next Stage</option>
                    <option value="CARRY_OVER">Carry Over Scores</option>
                  </select>
                  <select
                    className="form-select"
                    style={{ height: '30px', width: 'auto', fontSize: 'var(--text-xs)' }}
                    value={stage.nextStageGrouping}
                    onChange={(e) =>
                      updateStage(stage.stageId, (s) => ({ ...s, nextStageGrouping: e.target.value as any }))
                    }
                  >
                    <option value="SNAKE_SEED">Next Grouping: Snake Seed</option>
                    <option value="CROSS_HEAT">Next Grouping: Cross-Heat</option>
                    <option value="RANDOM_DRAW">Next Grouping: Random Draw</option>
                    <option value="MANUAL">Next Grouping: Manual</option>
                  </select>
                  {hasNextStage && (
                    <button
                      type="button"
                      className="tool-btn accent"
                      disabled={!evalRes.canAdvance}
                      onClick={() => handleAdvanceToNextStage(stageIdx)}
                    >
                      Advance Qualified →
                    </button>
                  )}
                </div>
              </div>

              {/* Structural & Tie-Breaker Guards */}
              {guardWarnings.length > 0 && (
                <div className="quiet-well" style={{ borderColor: 'var(--color-warn)', backgroundColor: 'var(--color-warn-soft)', padding: '8px 12px', fontSize: 'var(--text-xs)' }}>
                  {guardWarnings.map((w, i) => (
                    <div key={i}>⚠ {w}</div>
                  ))}
                </div>
              )}

              {evalRes.cutoffTies.length > 0 && (
                <div className="quiet-well" style={{ borderColor: 'var(--color-bad)', backgroundColor: 'var(--color-bad-soft)', padding: '10px 12px', gap: '8px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--color-bad)', fontSize: 'var(--text-sm)' }}>
                    Tie-Breaker Guard Triggered — Advancement Blocked Until Resolved
                  </div>
                  {evalRes.cutoffTies.map((tie, idx) => (
                    <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontSize: 'var(--text-xs)' }}>
                        <strong>{tie.scopeLabel}</strong>: Pick <strong>{tie.slotsRemaining}</strong> advancing team(s) tied at{' '}
                        {formatScoreHalfPoints(tie.cutoffScoreHalfPoints, useDevanagariNumerals)} pts:
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {tie.tiedTeamIds.map((tid) => {
                          const picked = (stage.resolvedTieBreakerTeamIds ?? []).includes(tid);
                          return (
                            <button
                              key={tid}
                              type="button"
                              className={`tool-btn ${picked ? 'accent' : ''}`}
                              onClick={() =>
                                updateStage(stage.stageId, (s) => {
                                  const prev = s.resolvedTieBreakerTeamIds ?? [];
                                  return {
                                    ...s,
                                    resolvedTieBreakerTeamIds: prev.includes(tid)
                                      ? prev.filter((x) => x !== tid)
                                      : [...prev, tid],
                                  };
                                })
                              }
                            >
                              {picked ? '✓ ' : '+ '}
                              {teamById.get(tid)?.teamName || tid}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Heats Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                {stage.heats.map((heat) => (
                  <div
                    key={heat.heatId}
                    className="quiet-well"
                    style={{
                      border: `1px solid ${tournament.activeHeatId === heat.heatId ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                      gap: '8px',
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>{heat.name}</span>
                      <span className={`status-pill ${heat.status === 'COMPLETED' ? 'ok' : heat.status === 'LIVE' ? 'warn' : 'cool'}`}>
                        {heat.status}
                      </span>
                    </div>

                    {heat.teamIds.length === 0 ? (
                      <div className="panel-subtext">Awaiting advancing teams from previous stage.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {heat.teamIds.map((tid) => {
                          const t = teamById.get(tid);
                          const pts = heat.heatScores?.[tid] ?? teamScores[tid] ?? 0;
                          const isAdv = evalRes.advancingTeamIds.includes(tid);
                          return (
                            <div
                              key={tid}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '4px 6px',
                                backgroundColor: isAdv ? 'var(--color-ok-soft)' : 'var(--color-paper)',
                                border: '1px solid var(--color-rule)',
                                borderRadius: '4px',
                                fontSize: 'var(--text-xs)',
                              }}
                            >
                              <span style={{ fontWeight: 600 }}>{t?.teamName || tid}</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span className="num">{formatScoreHalfPoints(pts, useDevanagariNumerals)} pts</span>
                                {stage.heats.length > 1 && (
                                  <select
                                    aria-label={`Move ${t?.teamName || tid} to another heat`}
                                    value={heat.heatId}
                                    onChange={(e) => handleMoveTeamBetweenHeats(stage.stageId, tid, heat.heatId, e.target.value)}
                                    style={{ fontSize: '0.68rem', height: '22px' }}
                                  >
                                    {stage.heats.map((optH) => (
                                      <option key={optH.heatId} value={optH.heatId}>
                                        {optH.name.split('—').pop()?.trim() || optH.name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                      <button
                        type="button"
                        className="tool-btn accent"
                        disabled={heat.teamIds.length === 0}
                        onClick={() => {
                          updateStage(stage.stageId, (s) => ({
                            ...s,
                            heats: s.heats.map((h) => (h.heatId === heat.heatId ? { ...h, status: 'LIVE' } : h)),
                          }));
                          onConductHeat(
                            stage.stageId,
                            heat.heatId,
                            heat.teamIds,
                            heat.roundIds,
                            stage.scoreCarryOver === 'RESET_TO_ZERO' && stageIdx > 0
                          );
                        }}
                      >
                        Conduct Heat Live
                      </button>
                      <button
                        type="button"
                        className="tool-btn"
                        disabled={heat.teamIds.length === 0}
                        onClick={() =>
                          updateStage(stage.stageId, (s) => ({
                            ...s,
                            heats: s.heats.map((h) =>
                              h.heatId === heat.heatId
                                ? {
                                    ...h,
                                    status: h.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED',
                                    heatScores: Object.fromEntries(h.teamIds.map((id) => [id, teamScores[id] ?? 0])),
                                  }
                                : h
                            ),
                          }))
                        }
                      >
                        {heat.status === 'COMPLETED' ? 'Reopen Heat' : 'Mark Completed'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
