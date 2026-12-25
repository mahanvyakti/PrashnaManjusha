import React, { useMemo, useRef, useState } from 'react';
import type { QuestionRecord, RoundConfig } from '@quiz/contracts';
import { getQuestionTypeMeta } from '@quiz/ui-kit';

import { getMatchSubroundBuckets, hasExplicitSubrounds } from '../../domain/MatchStructureEngine';

export interface QuizGraphVisualizerProps {
  quizTitle: string;
  rounds: RoundConfig[];
  questionById: Map<string, QuestionRecord>;
  resolveSlotLabel: (slotId: string) => string;
}

type NodeKind = 'QUIZ' | 'ROUND' | 'MATCH' | 'TEAM' | 'QUESTION';

interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  sublabel?: string;
  badge?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  parentId?: string;
  accent: string;
  question?: QuestionRecord;
}

interface GraphEdge {
  id: string;
  from: string;
  to: string;
  color: string;
}

interface GraphGroupHull {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

const SUBJECT_COLORS: Record<string, string> = {
  Science: '#38bdf8',
  History: '#f59e0b',
  Geography: '#34d399',
  Mathematics: '#a78bfa',
  Math: '#a78bfa',
  Literature: '#fb7185',
  Marathi: '#fb923c',
  General: '#94a3b8',
};

function subjectColor(subj?: string): string {
  if (!subj) return '#94a3b8';
  for (const [k, v] of Object.entries(SUBJECT_COLORS)) {
    if (subj.toLowerCase().includes(k.toLowerCase())) return v;
  }
  return '#60a5fa';
}

/**
 * Match-Native Interactive Pan & Zoom Node-Edge Graph Visualizer
 * Plots Quiz -> Rounds -> Matches -> Teams -> Explicitly Owned Match Questions
 */
export const QuizGraphVisualizer: React.FC<QuizGraphVisualizerProps> = ({
  quizTitle,
  rounds,
  questionById,
  resolveSlotLabel,
}) => {
  const [depth, setDepth] = useState<'TEAMS' | 'QUESTIONS'>('QUESTIONS');
  const [focusRoundId, setFocusRoundId] = useState<string>('ALL');
  const [zoom, setZoom] = useState<number>(0.85);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 24, y: 24 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number }>({ x: 0, y: 0, panX: 0, panY: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const visibleRounds = useMemo(
    () => (focusRoundId === 'ALL' ? rounds : rounds.filter((r) => r.id === focusRoundId)),
    [rounds, focusRoundId]
  );

  const { nodes, edges, hulls, canvasW, canvasH, nodeMap, childrenMap } = useMemo(() => {
    const outNodes: GraphNode[] = [];
    const outEdges: GraphEdge[] = [];
    const outHulls: GraphGroupHull[] = [];
    const nMap = new Map<string, GraphNode>();
    const cMap = new Map<string, string[]>();

    const addNode = (n: GraphNode) => {
      outNodes.push(n);
      nMap.set(n.id, n);
    };
    const addEdge = (from: string, to: string, color: string) => {
      outEdges.push({ id: `${from}->${to}`, from, to, color });
      const list = cMap.get(from) || [];
      list.push(to);
      cMap.set(from, list);
    };

    const COL_X = { QUIZ: 30, ROUND: 290, MATCH: 560, TEAM: 840, QUESTION: 1140 };
    let cursorY = 40;
    const roundCenters: number[] = [];

    visibleRounds.forEach((round) => {
      const matches = round.matches || [];
      const isBuzzer = round.mode === 'BUZZER' || round.allocationMode === 'BUZZER';
      const roundStartY = cursorY;
      const matchCenters: number[] = [];

      matches.forEach((match) => {
        const matchStartY = cursorY;
        const teamSlots =
          match.participantSlotIds.length > 0
            ? match.participantSlotIds.map((sid) => ({ key: sid, label: resolveSlotLabel(sid) }))
            : (match.seedSources || []).map((s, i) => ({ key: `SEED_${i}`, label: s.label }));
        const teamCenters: number[] = [];

        teamSlots.forEach((team, tIdx) => {
          const teamNodeId = `T_${match.id}_${tIdx}`;
          const assignedQs = match.questionIds
            .map((qId, localIdx) => ({ qId, localIdx }))
            .filter((item) => isBuzzer || item.localIdx % Math.max(1, teamSlots.length) === tIdx);

          if (depth === 'QUESTIONS' && assignedQs.length > 0) {
            const qStartY = cursorY;
            assignedQs.forEach(({ qId, localIdx }) => {
              const q = questionById.get(qId);
              const qNodeId = `Q_${teamNodeId}_${localIdx}`;
              addNode({
                id: qNodeId,
                kind: 'QUESTION',
                label: q?.prompt?.mr || q?.prompt?.en || qId,
                sublabel: q ? `${getQuestionTypeMeta(q.typeId).shortLabel} · ${q.subjectTag || 'General'} · ${q.difficulty || 'MED'}` : 'Question',
                badge: `Q${localIdx + 1}`,
                x: COL_X.QUESTION,
                y: cursorY,
                w: 280,
                h: 46,
                parentId: teamNodeId,
                accent: subjectColor(q?.subjectTag),
                question: q,
              });
              addEdge(teamNodeId, qNodeId, subjectColor(q?.subjectTag));
              cursorY += 56;
            });
            const qMidY = (qStartY + (cursorY - 56)) / 2;
            teamCenters.push(qMidY);
            addNode({
              id: teamNodeId,
              kind: 'TEAM',
              label: team.label,
              sublabel: `${assignedQs.length} Qs`,
              badge: `${assignedQs.length} Qs`,
              x: COL_X.TEAM,
              y: qMidY,
              w: 225,
              h: 48,
              parentId: `M_${match.id}`,
              accent: '#4ade80',
            });
            addEdge(`M_${match.id}`, teamNodeId, '#34d399');
            cursorY += 10;
          } else {
            teamCenters.push(cursorY);
            addNode({
              id: teamNodeId,
              kind: 'TEAM',
              label: team.label,
              sublabel: `${assignedQs.length} Qs`,
              badge: `${assignedQs.length} Qs`,
              x: COL_X.TEAM,
              y: cursorY,
              w: 225,
              h: 48,
              parentId: `M_${match.id}`,
              accent: '#4ade80',
            });
            addEdge(`M_${match.id}`, teamNodeId, '#34d399');
            cursorY += 62;
          }
        });

        const matchMidY =
          teamCenters.length > 0 ? (teamCenters[0] + teamCenters[teamCenters.length - 1]) / 2 : matchStartY;
        matchCenters.push(matchMidY);

        const matchSrBadge = hasExplicitSubrounds(round)
          ? getMatchSubroundBuckets(round, match)
              .map((b) => `${(b.subround.title?.en || `SR${b.subround.index}`).slice(0, 4)} ${b.questionIds.length}`)
              .join(' · ')
          : undefined;
        addNode({
          id: `M_${match.id}`,
          kind: 'MATCH',
          label: `${round.title?.en || `Round ${round.index}`} · ${match.title}`,
          sublabel: matchSrBadge ? `${teamSlots.length}T · ${matchSrBadge}` : `${teamSlots.length} Teams · ${match.questionIds.length} Qs`,
          badge: match.title,
          x: COL_X.MATCH,
          y: matchMidY,
          w: 215,
          h: 54,
          parentId: `R_${round.id}`,
          accent: '#60a5fa',
        });
        addEdge(`R_${round.id}`, `M_${match.id}`, '#60a5fa');

        outHulls.push({
          id: `HULL_${match.id}`,
          x: COL_X.MATCH - 12,
          y: matchStartY - 12,
          w: (depth === 'QUESTIONS' ? COL_X.QUESTION + 296 : COL_X.TEAM + 240) - (COL_X.MATCH - 12),
          h: Math.max(76, cursorY - matchStartY + 14),
          color: 'rgba(96, 165, 250, 0.08)',
        });
        cursorY += 24;
      });

      const roundMidY =
        matchCenters.length > 0 ? (matchCenters[0] + matchCenters[matchCenters.length - 1]) / 2 : roundStartY;
      roundCenters.push(roundMidY);

      addNode({
        id: `R_${round.id}`,
        kind: 'ROUND',
        label: round.title?.en || round.title?.mr || `Round ${round.index}`,
        sublabel: `${round.mode} · ${matches.reduce((s, m) => s + m.questionIds.length, 0)} Qs`,
        badge: `R${round.index}`,
        x: COL_X.ROUND,
        y: roundMidY,
        w: 210,
        h: 58,
        parentId: 'QUIZ_ROOT',
        accent: '#f5c542',
      });
      addEdge('QUIZ_ROOT', `R_${round.id}`, '#f5c542');
      cursorY += 28;
    });

    const quizMidY =
      roundCenters.length > 0 ? (roundCenters[0] + roundCenters[roundCenters.length - 1]) / 2 : 80;
    addNode({
      id: 'QUIZ_ROOT',
      kind: 'QUIZ',
      label: quizTitle,
      sublabel: `${rounds.length} Rounds · ${rounds.reduce((s, r) => s + (r.matches || []).reduce((ms, m) => ms + m.questionIds.length, 0), 0)} Qs`,
      badge: 'QUIZ',
      x: COL_X.QUIZ,
      y: quizMidY,
      w: 205,
      h: 68,
      accent: '#c88c4b',
    });

    return {
      nodes: outNodes,
      edges: outEdges,
      hulls: outHulls,
      canvasW: depth === 'QUESTIONS' ? COL_X.QUESTION + 340 : COL_X.TEAM + 290,
      canvasH: Math.max(420, cursorY + 40),
      nodeMap: nMap,
      childrenMap: cMap,
    };
  }, [quizTitle, visibleRounds, rounds, questionById, depth, resolveSlotLabel]);

  const highlightedIds = useMemo(() => {
    const activeId = hoveredNodeId || selectedNodeId;
    if (!activeId) return null;
    const set = new Set<string>([activeId]);
    let cur = nodeMap.get(activeId);
    while (cur?.parentId) {
      set.add(cur.parentId);
      cur = nodeMap.get(cur.parentId);
    }
    const stack = [activeId];
    while (stack.length > 0) {
      const id = stack.pop()!;
      for (const ch of childrenMap.get(id) || []) {
        if (!set.has(ch)) {
          set.add(ch);
          stack.push(ch);
        }
      }
    }
    return set;
  }, [hoveredNodeId, selectedNodeId, nodeMap, childrenMap]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) || null : null;

  const jumpToNode = (nodeId: string) => {
    const n = nodeMap.get(nodeId);
    if (!n) return;
    setPan({ x: Math.max(-n.x * zoom + 80, -canvasW * zoom + 300), y: Math.min(40, -n.y * zoom + 180) });
    setSelectedNodeId(nodeId);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div className="quiet-well" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '8px 12px' }}>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 'var(--text-xs)' }}>Graph Depth:</strong>
          <button type="button" className={`tool-btn ${depth === 'TEAMS' ? 'accent' : ''}`} style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={() => setDepth('TEAMS')}>Up to Teams</button>
          <button type="button" className={`tool-btn ${depth === 'QUESTIONS' ? 'accent' : ''}`} style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={() => setDepth('QUESTIONS')}>Full Graph (Questions)</button>
          <select className="filter-select" style={{ height: '26px', fontSize: '0.72rem' }} value={focusRoundId} onChange={(e) => { setFocusRoundId(e.target.value); setPan({ x: 24, y: 24 }); }}>
            <option value="ALL">All Rounds ({rounds.length})</option>
            {rounds.map((r) => (
              <option key={r.id} value={r.id}>Focus: R{r.index} ({r.title?.en || r.title?.mr})</option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            <span className="panel-subtext" style={{ fontSize: '0.68rem' }}>Jump:</span>
            <button type="button" className="tool-btn" style={{ padding: '1px 6px', fontSize: '0.68rem' }} onClick={() => jumpToNode('QUIZ_ROOT')}>Root</button>
            {visibleRounds.map((r) => (
              <button key={r.id} type="button" className="tool-btn" style={{ padding: '1px 6px', fontSize: '0.68rem' }} onClick={() => jumpToNode(`R_${r.id}`)}>R{r.index}</button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <button type="button" className="tool-btn" style={{ padding: '2px 7px', fontSize: '0.72rem' }} onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.12).toFixed(2)))}>−</button>
          <span className="num" style={{ fontSize: '0.72rem', minWidth: '40px', textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
          <button type="button" className="tool-btn" style={{ padding: '2px 7px', fontSize: '0.72rem' }} onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.12).toFixed(2)))}>+</button>
          <button type="button" className="tool-btn" style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={() => { setZoom(0.8); setPan({ x: 24, y: 24 }); setSelectedNodeId(null); }}>Reset View</button>
        </div>
      </div>

      <div
        data-testid="quiz-graph-visualizer"
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('[data-graph-node="true"]')) return;
          setIsPanning(true);
          panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
        }}
        onMouseMove={(e) => {
          if (!isPanning) return;
          setPan({ x: panStartRef.current.panX + (e.clientX - panStartRef.current.x), y: panStartRef.current.panY + (e.clientY - panStartRef.current.y) });
        }}
        onMouseUp={() => setIsPanning(false)}
        onMouseLeave={() => setIsPanning(false)}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom((z) => Math.max(0.4, Math.min(1.4, +(z - e.deltaY * 0.001).toFixed(2))));
          } else {
            setPan((p) => ({ x: p.x - e.deltaX * 0.6, y: p.y - e.deltaY * 0.6 }));
          }
        }}
        style={{
          position: 'relative',
          height: '640px',
          overflow: 'hidden',
          borderRadius: '10px',
          backgroundColor: '#0e1017',
          border: '1px solid #262a38',
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          cursor: isPanning ? 'grabbing' : 'grab',
          userSelect: 'none',
        }}
      >
        <div style={{ position: 'absolute', top: '10px', left: '12px', zIndex: 10, backgroundColor: 'rgba(17, 19, 27, 0.85)', border: '1px solid #2b3042', borderRadius: '6px', padding: '4px 10px', fontSize: '0.68rem', color: '#9ca3af', pointerEvents: 'none' }}>
          Drag background to pan · Scroll to navigate · Hover or click any node to highlight its path
        </div>

        <div style={{ position: 'absolute', top: 0, left: 0, width: `${canvasW}px`, height: `${canvasH}px`, transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0' }}>
          <svg width={canvasW} height={canvasH} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}>
            {hulls.map((h) => (
              <rect key={h.id} x={h.x} y={h.y} width={h.w} height={h.h} rx={10} fill={h.color} stroke="rgba(96, 165, 250, 0.22)" strokeWidth={1} strokeDasharray="4 4" />
            ))}
            {edges.map((e) => {
              const a = nodeMap.get(e.from);
              const b = nodeMap.get(e.to);
              if (!a || !b) return null;
              const x1 = a.x + a.w;
              const y1 = a.y + a.h / 2;
              const x2 = b.x;
              const y2 = b.y + b.h / 2;
              const cx = (x1 + x2) / 2;
              const isLit = !highlightedIds || (highlightedIds.has(e.from) && highlightedIds.has(e.to));
              return (
                <path key={e.id} d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`} fill="none" stroke={isLit ? e.color : '#262b3d'} strokeWidth={isLit ? (highlightedIds ? 2.6 : 1.7) : 1} strokeOpacity={isLit ? 0.92 : 0.25} />
              );
            })}
          </svg>

          {nodes.map((n) => {
            const isSelected = selectedNodeId === n.id;
            const isLit = !highlightedIds || highlightedIds.has(n.id);
            return (
              <div
                key={n.id}
                data-graph-node="true"
                onMouseEnter={() => setHoveredNodeId(n.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                onClick={(ev) => {
                  ev.stopPropagation();
                  setSelectedNodeId((prev) => (prev === n.id ? null : n.id));
                }}
                style={{
                  position: 'absolute',
                  left: `${n.x}px`,
                  top: `${n.y}px`,
                  width: `${n.w}px`,
                  height: `${n.h}px`,
                  borderRadius: '8px',
                  backgroundColor: n.kind === 'QUIZ' ? '#1f1635' : '#161a26',
                  border: `1.5px solid ${isSelected ? '#ffffff' : isLit ? n.accent : '#242938'}`,
                  boxShadow: isSelected ? `0 0 0 2px ${n.accent}` : 'none',
                  opacity: isLit ? 1 : 0.28,
                  padding: '6px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  overflow: 'hidden',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                  {n.badge && (
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#0e1017', backgroundColor: n.accent, padding: '1px 5px', borderRadius: '4px', flexShrink: 0 }}>
                      {n.badge}
                    </span>
                  )}
                  <span style={{ fontSize: n.kind === 'QUIZ' ? '0.8rem' : '0.73rem', fontWeight: 700, color: '#f3f4f6', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {n.label}
                  </span>
                </div>
                {n.sublabel && (
                  <div style={{ fontSize: '0.63rem', color: '#9ca3af', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {n.sublabel}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {selectedNode && (
          <div data-graph-node="true" style={{ position: 'absolute', right: '14px', bottom: '14px', width: '320px', maxWidth: 'calc(100% - 28px)', zIndex: 20, backgroundColor: '#161a26', border: `1.5px solid ${selectedNode.accent}`, borderRadius: '10px', padding: '10px 12px', boxShadow: '0 8px 28px rgba(0,0,0,0.55)', display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, color: selectedNode.accent, textTransform: 'uppercase' }}>
                {selectedNode.kind} INSPECTOR {selectedNode.badge ? `· ${selectedNode.badge}` : ''}
              </span>
              <button type="button" className="tool-btn" style={{ padding: '1px 6px', fontSize: '0.68rem' }} onClick={() => setSelectedNodeId(null)}>×</button>
            </div>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f9fafb', lineHeight: 1.35 }}>{selectedNode.label}</div>
            {selectedNode.sublabel && <div style={{ fontSize: '0.7rem', color: '#9ca3af' }}>{selectedNode.sublabel}</div>}
            {selectedNode.question?.secretPayload?.officialAnswerDisplay && (
              <div style={{ fontSize: '0.72rem', color: '#4ade80', marginTop: '4px', paddingTop: '5px', borderTop: '1px solid #262b3d' }}>
                <strong>Answer Key:</strong> {selectedNode.question.secretPayload.officialAnswerDisplay.mr || selectedNode.question.secretPayload.officialAnswerDisplay.en}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
