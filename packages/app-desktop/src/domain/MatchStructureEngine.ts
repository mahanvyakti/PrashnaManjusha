import type {
  LanguageCode,
  MatchConfig,
  MatchSeedSource,
  PublicAudienceProjection,
  QuizFixtureSlot,
  RoundAdvancementRule,
  RoundConfig,
  TeamRecord,
} from '@quiz/contracts';
import type { StoredQuizRecord } from '../renderer/views/QuizzesHubView';
import {
  formatFixtureTeamLabel,
  generateFixtureSlots,
  materializeQuizTeamsFromFixtures,
} from './FixtureSlotService';

export interface MatchIntegrityWarning {
  severity: 'ERROR' | 'WARN';
  message: string;
}

export interface MatchCompletionEvaluation {
  canComplete: boolean;
  advancingSlotIds: string[];
  tiedSlotIdsAtCutoff: string[];
  rankedSlots: Array<{ slotId: string; scoreHalfPoints: number; rank: number }>;
  reason?: string;
}

/**
 * Resolves a stable Fixture Slot ID (`SLOT_A`) to its display label (`Team A — Shivneri` or `Team A (Unassigned)`).
 */
export function resolveSlotDisplayLabel(
  slotId: string,
  fixtureSlots: QuizFixtureSlot[],
  teams: TeamRecord[],
  masterTeams: TeamRecord[] = []
): string {
  const slot = fixtureSlots.find((s) => s.slotId === slotId);
  if (!slot) return slotId;
  if (!slot.mappedTeamId) return formatFixtureTeamLabel(slot, null);
  const team =
    masterTeams.find((t) => t.id === slot.mappedTeamId) ||
    teams.find((t) => t.id === slot.mappedTeamId || t.fixtureSlotCode === slot.slotCode);
  return formatFixtureTeamLabel(slot, team || null);
}

/**
 * Ensures a quiz has clean, deduplicated fixtureSlots (SLOT_A..SLOT_Z) and every Round has
 * explicit, first-class `matches: MatchConfig[]` with strictly disjoint `participantSlotIds`
 * (NEVER mixing raw team IDs with SLOT_* IDs!).
 */
export function migrateQuizToMatchArchitecture(
  quiz: StoredQuizRecord,
  masterTeams: TeamRecord[] = []
): StoredQuizRecord {
  // 1. Clean Fixture Slots (deduplicated, never mapping a slot to another SLOT_* placeholder!)
  const realTeamCount = Math.max(
    quiz.fixtureSlots?.length || 0,
    quiz.teams?.length || 0,
    4
  );
  const baseSlots =
    quiz.fixtureSlots && quiz.fixtureSlots.length > 0
      ? quiz.fixtureSlots.map((s, i) => ({
          ...s,
          slotId: s.slotId || `SLOT_${String.fromCharCode(65 + i)}`,
          slotCode: s.slotCode || String.fromCharCode(65 + i),
          slotLabel: s.slotLabel || `Team ${String.fromCharCode(65 + i)}`,
          tableBadge: s.tableBadge || `Table ${i + 1}`,
        }))
      : generateFixtureSlots(realTeamCount);

  // If fixtureSlots had no mappedTeamId yet, hydrate cleanly from quiz.teams (skipping placeholder SLOT_* IDs)
  const seenMappedIds = new Set<string>();
  const cleanSlots: QuizFixtureSlot[] = baseSlots.map((slot, idx) => {
    let candidateId = slot.mappedTeamId;
    if (!candidateId && quiz.teams[idx]) {
      candidateId = quiz.teams[idx].id;
    }
    if (
      !candidateId ||
      candidateId.startsWith('SLOT_') ||
      seenMappedIds.has(candidateId)
    ) {
      return { ...slot, mappedTeamId: undefined };
    }
    const foundTeam =
      masterTeams.find((t) => t.id === candidateId) ||
      quiz.teams.find((t) => t.id === candidateId);
    if (foundTeam && foundTeam.schoolName === 'Pending Registration') {
      return { ...slot, mappedTeamId: undefined };
    }
    seenMappedIds.add(candidateId);
    return { ...slot, mappedTeamId: candidateId };
  });

  const allSlotIds = cleanSlots.map((s) => s.slotId);

  // 2. Check if rounds already have valid, disjoint `matches[]`
  const alreadyHasMatches =
    quiz.rounds.length > 0 &&
    quiz.rounds.every((r) => Array.isArray(r.matches) && r.matches.length > 0);

  let nextRounds: RoundConfig[];
  if (alreadyHasMatches) {
    // Sanitize participantSlotIds to strictly valid slotIds and keep round.questionIds in sync
    nextRounds = quiz.rounds.map((r, rIdx) => {
      const seenInRound = new Set<string>();
      const validSlotSet = new Set(allSlotIds);
      const cleanMatches: MatchConfig[] = (r.matches || []).map((m, mIdx) => {
        const dedupedSlots = (m.participantSlotIds || []).filter((sid) => {
          if (!validSlotSet.has(sid) || seenInRound.has(sid)) return false;
          seenInRound.add(sid);
          return true;
        });
        return {
          ...m,
          index: mIdx + 1,
          participantSlotIds: dedupedSlots,
          questionIds: Array.isArray(m.questionIds) ? m.questionIds : [],
          scoresBySlot: m.scoresBySlot || {},
        };
      });
      const unionQIds = Array.from(new Set(cleanMatches.flatMap((m) => m.questionIds)));
      return {
        ...r,
        index: rIdx + 1,
        matches: cleanMatches,
        questionIds: unionQIds.length > 0 ? unionQIds : r.questionIds,
      };
    });
  } else if (quiz.tournament?.enabled && quiz.tournament.stages.length > 0) {
    // Migrate legacy multi-stage tournament into clean Round -> Match architecture!
    const teamsPerMatch = Math.max(
      2,
      Math.ceil(allSlotIds.length / Math.max(1, quiz.tournament.stages[0]?.heats?.length || 1))
    );
    const advCount = quiz.tournament.stages[0]?.advancementRule?.advanceCount || 2;
    nextRounds = buildMatchesForRounds({
      rounds: quiz.rounds,
      fixtureSlots: cleanSlots,
      teamsPerMatch,
      advancePerMatch: advCount,
    });
  } else {
    // Single-match-per-round quiz (e.g. 6-team BVM main quiz)
    nextRounds = quiz.rounds.map((r, rIdx) => {
      const isFinal = rIdx === quiz.rounds.length - 1;
      const scoresBySlot: Record<string, number> = {};
      cleanSlots.forEach((s) => {
        const key = s.mappedTeamId || s.slotId;
        scoresBySlot[s.slotId] = quiz.teamScores?.[key] ?? quiz.teamScores?.[s.slotId] ?? 0;
      });
      const singleMatch: MatchConfig = {
        id: `${r.id}_M1`,
        index: 1,
        title: 'Main Match',
        status: quiz.status === 'COMPLETED' ? 'COMPLETED' : 'PENDING',
        participantSlotIds: [...allSlotIds],
        questionIds: [...(r.questionIds || [])],
        scoresBySlot,
      };
      return {
        ...r,
        index: rIdx + 1,
        matches: [singleMatch],
        advancementRule: r.advancementRule || {
          mode: isFinal ? 'FINAL_WINNERS' : 'TOP_X_OVERALL',
          advanceCount: isFinal ? 1 : cleanSlots.length,
          scoreCarryOver: 'CARRY_OVER',
        },
      };
    });
  }

  const materializedTeams = materializeQuizTeamsFromFixtures(cleanSlots, masterTeams, quiz.teams);

  return {
    ...quiz,
    fixtureSlots: cleanSlots,
    teams: materializedTeams,
    rounds: nextRounds,
  };
}

/**
 * Builds a guaranteed-disjoint, multi-match Round -> Match hierarchy across all Rounds of a Quiz:
 * - Round 1 partitions `fixtureSlots` (`SLOT_A..SLOT_P`) cleanly into `ceil(N / teamsPerMatch)` disjoint Matches.
 * - Round 2+ computes exact upstream `seedSources` (`R1 Match 1 · #1`, `R1 Match 1 · #2`, ...) and match counts.
 * - Distributes each Round's existing `questionIds` evenly across its Matches!
 */
export function buildMatchesForRounds(params: {
  rounds: RoundConfig[];
  fixtureSlots: QuizFixtureSlot[];
  teamsPerMatch: number;
  advancePerMatch: number;
}): RoundConfig[] {
  const { rounds, fixtureSlots } = params;
  const allSlotIds = fixtureSlots.map((s) => s.slotId);
  const safeTeamsPerMatch = Math.max(2, Math.min(allSlotIds.length, Math.round(params.teamsPerMatch || 4)));
  const safeAdvance = Math.max(1, Math.min(safeTeamsPerMatch - 1, Math.round(params.advancePerMatch || 2)));

  const builtRounds: RoundConfig[] = [];

  for (let rIdx = 0; rIdx < rounds.length; rIdx++) {
    const r = rounds[rIdx];
    const isFinalRound = rIdx === rounds.length - 1;
    const allRoundQs = Array.from(
      new Set([
        ...(r.questionIds || []),
        ...((r.matches || []).flatMap((m) => m.questionIds || [])),
      ])
    );

    if (rIdx === 0) {
      // P1-11: Balanced disjoint partition across matchCount (e.g., 5 -> 3+2, 9 -> 3+3+3, never 4+1!)
      const matchCount = Math.max(1, Math.ceil(allSlotIds.length / safeTeamsPerMatch));
      const baseSize = Math.floor(allSlotIds.length / matchCount);
      const rem = allSlotIds.length % matchCount;
      const matches: MatchConfig[] = [];
      let cursor = 0;
      for (let mIdx = 0; mIdx < matchCount; mIdx++) {
        const size = baseSize + (mIdx < rem ? 1 : 0);
        const slice = allSlotIds.slice(cursor, cursor + size);
        cursor += size;
        matches.push({
          id: `${r.id}_M${mIdx + 1}`,
          index: mIdx + 1,
          title: matchCount === 1 ? 'Main Match' : `Match ${mIdx + 1}`,
          status: 'PENDING',
          participantSlotIds: slice,
          seatMapBySlot: buildDefaultSeatMap(slice),
          questionIds: [],
          scoresBySlot: Object.fromEntries(slice.map((sid) => [sid, 0])),
        });
      }
      const minMatchSize = Math.min(...matches.map((m) => m.participantSlotIds.length));
      const clampedAdvance = matchCount > 1 ? Math.max(1, Math.min(safeAdvance, Math.max(1, minMatchSize - 1))) : safeAdvance;
      const distributed = distributeQuestionsEvenlyAcrossMatches(matches, allRoundQs);
      const advRule: RoundAdvancementRule = {
        mode: isFinalRound ? 'FINAL_WINNERS' : matchCount > 1 ? 'TOP_X_PER_MATCH' : 'TOP_X_OVERALL',
        advanceCount: isFinalRound ? 1 : clampedAdvance,
        scoreCarryOver: 'RESET_PER_ROUND',
        groupingMode: 'SNAKE_SEED',
      };
      builtRounds.push({
        ...r,
        index: 1,
        matches: distributed,
        questionIds: allRoundQs,
        advancementRule: advRule,
      });
    } else {
      // Round K > 1: Derive exact incoming seedSources from Round K-1's matches!
      const prevRound = builtRounds[rIdx - 1];
      const prevMatches = prevRound.matches || [];
      const prevRule = prevRound.advancementRule || { mode: 'TOP_X_PER_MATCH', advanceCount: safeAdvance };
      const incomingSeeds: MatchSeedSource[] = [];

      if (prevRule.mode === 'TOP_X_PER_MATCH') {
        prevMatches.forEach((pm) => {
          for (let rank = 1; rank <= prevRule.advanceCount; rank++) {
            incomingSeeds.push({
              fromRoundId: prevRound.id,
              fromMatchId: pm.id,
              rank,
              label: `R${prevRound.index} Match ${pm.index} · #${rank}`,
            });
          }
        });
      } else {
        for (let rank = 1; rank <= prevRule.advanceCount; rank++) {
          incomingSeeds.push({
            fromRoundId: prevRound.id,
            fromMatchId: prevMatches[0]?.id || '',
            rank,
            label: `R${prevRound.index} Overall · #${rank}`,
          });
        }
      }

      const matchCount = isFinalRound
        ? 1
        : Math.max(1, Math.ceil(incomingSeeds.length / safeTeamsPerMatch));
      const matches: MatchConfig[] = [];
      for (let mIdx = 0; mIdx < matchCount; mIdx++) {
        // Cross-match / snake distribution so winners from the same R1 match don't immediately face each other if possible
        const matchSeeds = incomingSeeds.filter((_, idx) => idx % matchCount === mIdx);
        matches.push({
          id: `${r.id}_M${mIdx + 1}`,
          index: mIdx + 1,
          title: isFinalRound ? 'Grand Finale' : `Match ${mIdx + 1}`,
          status: 'PENDING',
          participantSlotIds: [],
          seedSources: matchSeeds,
          questionIds: [],
          scoresBySlot: {},
        });
      }

      const distributed = distributeQuestionsEvenlyAcrossMatches(matches, allRoundQs);
      const advRule: RoundAdvancementRule = {
        mode: isFinalRound ? 'FINAL_WINNERS' : matchCount > 1 ? 'TOP_X_PER_MATCH' : 'TOP_X_OVERALL',
        advanceCount: isFinalRound ? 1 : Math.min(safeAdvance, Math.max(1, safeTeamsPerMatch - 1)),
        scoreCarryOver: 'RESET_PER_ROUND',
        groupingMode: 'SNAKE_SEED',
      };
      builtRounds.push({
        ...r,
        index: rIdx + 1,
        matches: distributed,
        questionIds: allRoundQs,
        advancementRule: advRule,
      });
    }
  }

  return builtRounds;
}

/**
 * Rebuilds downstream Round K+1..N seedSources whenever Round K's advancementRule changes!
 */
export function refreshDownstreamSeedSources(rounds: RoundConfig[]): RoundConfig[] {
  const copy: RoundConfig[] = rounds.map((r) => ({
    ...r,
    matches: (r.matches || []).map((m) => ({ ...m })),
  }));

  for (let rIdx = 1; rIdx < copy.length; rIdx++) {
    const prev = copy[rIdx - 1];
    const curr = copy[rIdx];
    const prevMatches = prev.matches || [];
    const prevRule = prev.advancementRule || { mode: 'TOP_X_PER_MATCH', advanceCount: 2 };
    const incomingSeeds: MatchSeedSource[] = [];

    if (prevRule.mode === 'TOP_X_PER_MATCH') {
      prevMatches.forEach((pm) => {
        for (let rank = 1; rank <= prevRule.advanceCount; rank++) {
          incomingSeeds.push({
            fromRoundId: prev.id,
            fromMatchId: pm.id,
            rank,
            label: `R${prev.index} Match ${pm.index} · #${rank}`,
          });
        }
      });
    } else {
      for (let rank = 1; rank <= prevRule.advanceCount; rank++) {
        incomingSeeds.push({
          fromRoundId: prev.id,
          fromMatchId: '__OVERALL__',
          rank,
          label: `R${prev.index} Overall · #${rank}`,
        });
      }
    }

    const currMatches = curr.matches || [];
    const matchCount = Math.max(1, currMatches.length);
    curr.matches = currMatches.map((m, mIdx) => ({
      ...m,
      seedSources: incomingSeeds.filter((_, idx) => idx % matchCount === mIdx),
    }));
  }

  return copy;
}

/**
 * Distributes a list of question IDs evenly across Matches (round-robin chunks so counts differ by at most 1).
 */
export function distributeQuestionsEvenlyAcrossMatches(
  matches: MatchConfig[],
  questionIds: string[]
): MatchConfig[] {
  if (matches.length === 0) return [];
  const buckets: string[][] = matches.map(() => []);
  questionIds.forEach((qId, idx) => {
    buckets[idx % matches.length].push(qId);
  });
  return matches.map((m, idx) => ({
    ...m,
    questionIds: buckets[idx],
  }));
}

/**
 * Moves a Fixture Slot cleanly between two Matches in the SAME Round, preserving strict disjointness.
 */
export function moveSlotBetweenRoundMatches(
  round: RoundConfig,
  slotId: string,
  fromMatchId: string,
  toMatchId: string
): RoundConfig {
  if (fromMatchId === toMatchId) return round;
  return {
    ...round,
    matches: (round.matches || []).map((m) => {
      if (m.id === fromMatchId) {
        const nextSlots = m.participantSlotIds.filter((id) => id !== slotId);
        const nextScores = { ...m.scoresBySlot };
        delete nextScores[slotId];
        return {
          ...m,
          participantSlotIds: nextSlots,
          seatMapBySlot: buildDefaultSeatMap(nextSlots, m.seatMapBySlot),
          scoresBySlot: nextScores,
        };
      }
      if (m.id === toMatchId) {
        const nextSlots = m.participantSlotIds.includes(slotId)
          ? m.participantSlotIds
          : [...m.participantSlotIds, slotId];
        return {
          ...m,
          participantSlotIds: nextSlots,
          seatMapBySlot: buildDefaultSeatMap(nextSlots, m.seatMapBySlot),
          scoresBySlot: { ...m.scoresBySlot, [slotId]: m.scoresBySlot[slotId] ?? 0 },
        };
      }
      return m;
    }),
  };
}

/**
 * Evaluates a Match's standings, detects ties at the advancement cutoff, and returns advancingSlotIds.
 */
export function evaluateMatchCompletion(
  match: MatchConfig,
  advanceCount: number
): MatchCompletionEvaluation {
  const ranked = [...match.participantSlotIds]
    .map((slotId) => ({ slotId, scoreHalfPoints: match.scoresBySlot?.[slotId] ?? 0 }))
    .sort((a, b) => b.scoreHalfPoints - a.scoreHalfPoints)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  if (ranked.length === 0) {
    return {
      canComplete: false,
      advancingSlotIds: [],
      tiedSlotIdsAtCutoff: [],
      rankedSlots: [],
      reason: 'Match has no teams assigned.',
    };
  }

  const cutoff = Math.min(Math.max(1, advanceCount), ranked.length);
  if (cutoff < ranked.length && ranked[cutoff - 1].scoreHalfPoints === ranked[cutoff].scoreHalfPoints) {
    const cutoffScore = ranked[cutoff - 1].scoreHalfPoints;
    const tied = ranked.filter((r) => r.scoreHalfPoints === cutoffScore).map((r) => r.slotId);
    const resolved = match.resolvedTieSlotIds || [];
    if (resolved.length === cutoff) {
      return {
        canComplete: true,
        advancingSlotIds: resolved,
        tiedSlotIdsAtCutoff: [],
        rankedSlots: ranked,
      };
    }
    return {
      canComplete: false,
      advancingSlotIds: [],
      tiedSlotIdsAtCutoff: tied,
      rankedSlots: ranked,
      reason: `Tie at cutoff (${cutoffScore / 2} pts) between ${tied.join(', ')}. Resolve tie-breaker first.`,
    };
  }

  return {
    canComplete: true,
    advancingSlotIds: ranked.slice(0, cutoff).map((r) => r.slotId),
    tiedSlotIdsAtCutoff: [],
    rankedSlots: ranked,
  };
}

/**
 * Seeds Round K+1's Matches directly from Round K's completed Matches' advancingSlotIds!
 */
export function advanceRoundWinnersToNextRound(
  rounds: RoundConfig[],
  completedRoundIdx: number
): { ok: boolean; rounds: RoundConfig[]; error?: string } {
  const curr = rounds[completedRoundIdx];
  const next = rounds[completedRoundIdx + 1];
  if (!curr || !next) return { ok: false, rounds, error: 'No next round exists.' };

  const currMatches = curr.matches || [];
  const incomplete = currMatches.filter((m) => m.status !== 'COMPLETED');
  if (incomplete.length > 0) {
    return {
      ok: false,
      rounds,
      error: `Complete all matches in Round ${curr.index} first (${incomplete.map((m) => m.title).join(', ')} pending).`,
    };
  }

  // P2-3: Guard against silently overwriting a next round that is already LIVE or COMPLETED
  if ((next.matches || []).some((m) => m.status === 'LIVE' || m.status === 'COMPLETED')) {
    return {
      ok: false,
      rounds,
      error: `Round ${next.index} already has LIVE or COMPLETED matches. Reset them before re-advancing.`,
    };
  }

  // Build map: `${fromMatchId}#${rank}` -> winning slotId
  const winnerBySource = new Map<string, string>();
  const allWinners: string[] = [];

  // P0-8: True cross-match pooling & tie-check for TOP_X_OVERALL mode!
  if (curr.advancementRule?.mode === 'TOP_X_OVERALL') {
    const pooled: Array<{ slotId: string; scoreHalfPoints: number }> = [];
    for (const pm of currMatches) {
      for (const sid of pm.participantSlotIds) {
        pooled.push({ slotId: sid, scoreHalfPoints: pm.scoresBySlot?.[sid] ?? 0 });
      }
    }
    pooled.sort((a, b) => b.scoreHalfPoints - a.scoreHalfPoints);
    const cutoff = Math.min(Math.max(1, curr.advancementRule.advanceCount || 1), pooled.length);
    if (cutoff < pooled.length && pooled[cutoff - 1].scoreHalfPoints === pooled[cutoff].scoreHalfPoints) {
      const tieScore = pooled[cutoff - 1].scoreHalfPoints;
      const tied = pooled.filter((p) => p.scoreHalfPoints === tieScore).map((p) => p.slotId);
      return {
        ok: false,
        rounds,
        error: `Overall tie at cutoff (${tieScore / 2} pts) across matches between ${tied.join(', ')}. Resolve tie before advancing.`,
      };
    }
    pooled.slice(0, cutoff).forEach((entry, idx) => {
      winnerBySource.set(`__OVERALL__#${idx + 1}`, entry.slotId);
      if (!allWinners.includes(entry.slotId)) allWinners.push(entry.slotId);
    });
  } else {
    for (const pm of currMatches) {
      const adv = pm.advancingSlotIds || [];
      adv.forEach((slotId, idx) => {
        winnerBySource.set(`${pm.id}#${idx + 1}`, slotId);
        if (!allWinners.includes(slotId)) allWinners.push(slotId);
      });
    }
  }

  const nextMatches = (next.matches || []).map((nm, mIdx) => {
    let seeded: string[] = [];
    if (nm.seedSources && nm.seedSources.length > 0) {
      seeded = nm.seedSources
        .map((src) => winnerBySource.get(`${src.fromMatchId}#${src.rank}`))
        .filter((x): x is string => Boolean(x));
    }
    if (seeded.length === 0) {
      seeded = allWinners.filter((_, idx) => idx % Math.max(1, (next.matches || []).length) === mIdx);
    }
    const carryOver = curr.advancementRule?.scoreCarryOver === 'CARRY_OVER';
    const nextScores: Record<string, number> = {};
    seeded.forEach((sid) => {
      if (carryOver) {
        const srcMatch = currMatches.find((pm) => pm.participantSlotIds.includes(sid));
        nextScores[sid] = srcMatch?.scoresBySlot?.[sid] ?? 0;
      } else {
        nextScores[sid] = 0;
      }
    });
    return {
      ...nm,
      participantSlotIds: seeded,
      seatMapBySlot: buildDefaultSeatMap(seeded),
      scoresBySlot: nextScores,
      status: 'PENDING' as const,
    };
  });

  const updated = rounds.map((r, idx) => (idx === completedRoundIdx + 1 ? { ...r, matches: nextMatches } : r));
  return { ok: true, rounds: updated };
}

/**
 * Guarantees a clean 1-to-1 bijection of physical Stage Tables (Table 1..K) for a Match's participants.
 * Physical stage tables are scoped strictly per Match (Match 1 sits at Table 1..4, Match 2 sits at Table 1..4, etc.).
 */
export function buildDefaultSeatMap(
  participantSlotIds: string[],
  existing?: Record<string, number>
): Record<string, number> {
  const k = participantSlotIds.length;
  const result: Record<string, number> = {};
  const usedTables = new Set<number>();

  // Preserve valid, non-colliding existing assignments in 1..K
  if (existing) {
    for (const sid of participantSlotIds) {
      const tNum = existing[sid];
      if (Number.isInteger(tNum) && tNum >= 1 && tNum <= k && !usedTables.has(tNum)) {
        result[sid] = tNum;
        usedTables.add(tNum);
      }
    }
  }

  // Assign remaining slots to the lowest available physical Table 1..K
  let nextTable = 1;
  for (const sid of participantSlotIds) {
    if (result[sid] !== undefined) continue;
    while (usedTables.has(nextTable)) nextTable += 1;
    result[sid] = nextTable;
    usedTables.add(nextTable);
  }
  return result;
}

/**
 * Performs a fair Fisher-Yates random draw of physical Stage Tables (Table 1..K) for a Match.
 */
export function shuffleMatchSeats(match: MatchConfig): MatchConfig {
  const slots = [...match.participantSlotIds];
  const tableNumbers = slots.map((_, idx) => idx + 1);
  for (let i = tableNumbers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tableNumbers[i], tableNumbers[j]] = [tableNumbers[j], tableNumbers[i]];
  }
  const seatMap: Record<string, number> = {};
  slots.forEach((sid, idx) => {
    seatMap[sid] = tableNumbers[idx];
  });
  return { ...match, seatMapBySlot: seatMap };
}

/**
 * Assigns a specific physical Stage Table (1..K) to a slot inside a Match, cleanly swapping if another team holds that table.
 */
export function assignMatchSeat(
  match: MatchConfig,
  slotId: string,
  targetTableNum: number
): MatchConfig {
  const k = match.participantSlotIds.length;
  if (!match.participantSlotIds.includes(slotId) || targetTableNum < 1 || targetTableNum > k) {
    return match;
  }
  const currentMap = buildDefaultSeatMap(match.participantSlotIds, match.seatMapBySlot);
  const oldTable = currentMap[slotId];
  if (oldTable === targetTableNum) return { ...match, seatMapBySlot: currentMap };

  const occupantSlot = Object.keys(currentMap).find((sid) => currentMap[sid] === targetTableNum);
  const nextMap = { ...currentMap, [slotId]: targetTableNum };
  if (occupantSlot && occupantSlot !== slotId) {
    nextMap[occupantSlot] = oldTable;
  }
  return { ...match, seatMapBySlot: nextMap };
}

/**
 * Single Source of Truth Structural Guard Validator across Quiz -> Rounds -> Matches -> Fixture Slots.
 */
export function validateQuizMatchIntegrity(params: {
  rounds: RoundConfig[];
  fixtureSlots: QuizFixtureSlot[];
}): MatchIntegrityWarning[] {
  const warnings: MatchIntegrityWarning[] = [];
  const { rounds, fixtureSlots } = params;

  if (rounds.length === 0) {
    warnings.push({ severity: 'ERROR', message: 'Quiz has 0 rounds. Add at least one round.' });
    return warnings;
  }

  // 1. Check duplicate real team mappings
  const seenMapped = new Map<string, string>();
  let unmapped = 0;
  for (const slot of fixtureSlots) {
    if (!slot.mappedTeamId) {
      unmapped += 1;
      continue;
    }
    const prev = seenMapped.get(slot.mappedTeamId);
    if (prev) {
      warnings.push({ severity: 'ERROR', message: `Duplicate team mapping: same school mapped to ${prev} and ${slot.slotLabel}.` });
    } else {
      seenMapped.set(slot.mappedTeamId, slot.slotLabel);
    }
  }
  if (fixtureSlots.length > 0 && unmapped > 0) {
    warnings.push({ severity: 'WARN', message: `${unmapped} of ${fixtureSlots.length} fixture slot(s) are not mapped to registered teams yet.` });
  }

  // 2. Check Round -> Match disjointness, question counts, and advancement rules
  rounds.forEach((r, rIdx) => {
    const matches = r.matches || [];
    if (matches.length === 0) {
      warnings.push({ severity: 'ERROR', message: `Round ${r.index} ("${r.title?.en || r.title?.mr}") has 0 matches.` });
      return;
    }
    const seenSlotsInRound = new Set<string>();
    const prevRoundCompleted =
      rIdx === 0 || (rounds[rIdx - 1]?.matches || []).every((m) => m.status === 'COMPLETED');

    for (const m of matches) {
      if (prevRoundCompleted && m.participantSlotIds.length < 2) {
        warnings.push({ severity: 'WARN', message: `Round ${r.index} · ${m.title} has fewer than 2 teams.` });
      }
      if (m.questionIds.length === 0) {
        warnings.push({ severity: 'WARN', message: `Round ${r.index} · ${m.title} has 0 questions assigned.` });
      }
      for (const sid of m.participantSlotIds) {
        if (seenSlotsInRound.has(sid)) {
          warnings.push({
            severity: 'ERROR',
            message: `Round ${r.index}: Slot ${sid} appears in multiple matches!`,
          });
        }
        seenSlotsInRound.add(sid);
      }
      if (
        r.advancementRule?.mode === 'TOP_X_PER_MATCH' &&
        m.participantSlotIds.length > 0 &&
        r.advancementRule.advanceCount >= m.participantSlotIds.length
      ) {
        warnings.push({
          severity: 'ERROR',
          message: `Round ${r.index} · ${m.title}: Pick Top ${r.advancementRule.advanceCount} must be less than match size (${m.participantSlotIds.length}).`,
        });
      }
    }
  });

  return warnings;
}

/**
 * Single source of truth for whether a specific question inside a specific match is a Buzzer question.
 * Priority: MatchConfig.questionDeliveryModes[questionId] > RoundConfig default mode.
 * Never mutates the underlying global QuestionRecord.
 */
export function isQuestionBuzzerInMatch(
  round: RoundConfig | undefined,
  match: MatchConfig | undefined,
  questionId: string | undefined
): boolean {
  if (questionId && match?.questionDeliveryModes && match.questionDeliveryModes[questionId]) {
    return match.questionDeliveryModes[questionId] === 'BUZZER';
  }
  return round?.mode === 'BUZZER' || round?.allocationMode === 'BUZZER';
}

export function roundHasAnyBuzzerQuestion(round: RoundConfig | undefined): boolean {
  if (!round) return false;
  if (round.mode === 'BUZZER' || round.allocationMode === 'BUZZER') return true;
  return (round.matches || []).some((m) =>
    Object.values(m.questionDeliveryModes || {}).some((mode) => mode === 'BUZZER')
  );
}

export interface MatchQuestionTurnAssignment {
  questionId: string;
  positionInMatch: number; // 0-based
  isBuzzer: boolean;
  assignedSlotId: string | null;
  assignedTeamIndex: number | null; // 0-based index into orderedSlotIds
  regularTurnNumber: number | null; // 1-based turn cycle for regular questions
}

/**
 * Computes fair round-robin question-to-team assignments for a Match.
 * CRITICAL FAIRNESS RULE: Buzzer questions NEVER consume a team's round-robin turn!
 */
export function computeMatchQuestionTurnAssignments(
  round: RoundConfig | undefined,
  match: MatchConfig | undefined,
  orderedSlotIds?: string[]
): MatchQuestionTurnAssignment[] {
  const qIds = match?.questionIds || round?.questionIds || [];
  const slots = orderedSlotIds && orderedSlotIds.length > 0 ? orderedSlotIds : match?.participantSlotIds || [];
  const n = slots.length;
  let regularCounter = 0;

  return qIds.map((qid, pos) => {
    const isBuzzer = isQuestionBuzzerInMatch(round, match, qid);
    if (isBuzzer || n === 0) {
      return {
        questionId: qid,
        positionInMatch: pos,
        isBuzzer,
        assignedSlotId: null,
        assignedTeamIndex: null,
        regularTurnNumber: null,
      };
    }
    const teamIdx = regularCounter % n;
    const turnNum = Math.floor(regularCounter / n) + 1;
    regularCounter += 1;
    return {
      questionId: qid,
      positionInMatch: pos,
      isBuzzer: false,
      assignedSlotId: slots[teamIdx],
      assignedTeamIndex: teamIdx,
      regularTurnNumber: turnNum,
    };
  });
}

/**
 * Hard pre-quiz lock check for the Live Transparent Team Draw & Bracket Allocation.
 * Strictly blocks once any question has been scored, any match has started/completed, or quiz is COMPLETED.
 */
export function canRunPreQuizBracketDraw(quiz: StoredQuizRecord | undefined): {
  allowed: boolean;
  reason?: string;
} {
  if (!quiz) return { allowed: false, reason: 'No quiz loaded.' };
  if (quiz.status === 'COMPLETED') {
    return { allowed: false, reason: 'Bracket is locked because this quiz is already COMPLETED.' };
  }
  if ((quiz.attemptLog || []).length > 0) {
    return {
      allowed: false,
      reason: `Bracket is locked — competition has already started (${quiz.attemptLog.length} scored attempt(s) recorded).`,
    };
  }
  const hasStartedMatch = (quiz.rounds || []).some((r) =>
    (r.matches || []).some((m) => m.status === 'LIVE' || m.status === 'COMPLETED')
  );
  if (hasStartedMatch) {
    return {
      allowed: false,
      reason: 'Bracket is locked — one or more matches are already LIVE or COMPLETED.',
    };
  }
  const hasNonZeroMatchScore = (quiz.rounds || []).some((r) =>
    (r.matches || []).some((m) => Object.values(m.scoresBySlot || {}).some((v) => v !== 0))
  );
  if (hasNonZeroMatchScore) {
    return {
      allowed: false,
      reason: 'Bracket is locked — non-zero match scores already exist.',
    };
  }
  const r1Matches = quiz.rounds?.[0]?.matches || [];
  if (r1Matches.length === 0) {
    return { allowed: false, reason: 'Round 1 has no matches configured yet.' };
  }
  return { allowed: true };
}

function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const arr = new Uint32Array(1);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(arr);
    return arr[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function cryptoShuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function makeDrawSeedCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += chars[cryptoRandomInt(chars.length)];
    part2 += chars[cryptoRandomInt(chars.length)];
  }
  return `${part1}-${part2}`;
}

export interface TransparentBracketDrawPlan {
  drawNumber: number;
  seedCode: string;
  avoidSameSchoolClash: boolean;
  isSingleMatchSeatingDraw: boolean;
  partialWarning?: string;
  /** Ordered reveal steps (round-robin across matches so all heats fill evenly on stage!). */
  revealOrder: Array<{
    matchId: string;
    matchTitle: string;
    slotId: string;
    slotCode: string;
    label: string;
    schoolName?: string;
    tableNumber: number;
  }>;
  /** Final matchId -> ordered participantSlotIds (and seatMapBySlot 1..K). */
  assignmentsByMatchId: Record<string, string[]>;
  poolSlots: Array<{
    slotId: string;
    slotCode: string;
    label: string;
    schoolName?: string;
  }>;
  matchCapacities: Array<{ matchId: string; title: string; capacity: number }>;
}

/**
 * Generates a cryptographically shuffled, balanced, transparent Round 1 draw plan.
 * - Registered teams are distributed evenly across all Round 1 matches first.
 * - Unassigned placeholder slots fill the tail evenly (with an explicit warning).
 * - When `avoidSameSchoolClash` is true, minimizes same-school collisions within the same match.
 * - Produces a round-robin `revealOrder` (M1-T1, M2-T1, M3-T1, M4-T1, M1-T2...) for dramatic live projection.
 */
export function generateTransparentBracketDraw(params: {
  quiz: StoredQuizRecord;
  drawNumber: number;
  avoidSameSchoolClash?: boolean;
  masterTeams?: TeamRecord[];
}): TransparentBracketDrawPlan {
  const { quiz, drawNumber, avoidSameSchoolClash = true, masterTeams = [] } = params;
  const r1 = quiz.rounds?.[0];
  const r1Matches = r1?.matches || [];
  const fixtureSlots = quiz.fixtureSlots || [];
  const teams = quiz.teams || [];

  const allSlotIds = Array.from(
    new Set([
      ...r1Matches.flatMap((m) => m.participantSlotIds || []),
      ...fixtureSlots.map((s) => s.slotId),
    ])
  );

  const resolveInfo = (slotId: string) => {
    const slot = fixtureSlots.find((s) => s.slotId === slotId);
    const team = slot?.mappedTeamId
      ? masterTeams.find((t) => t.id === slot.mappedTeamId) ||
        teams.find((t) => t.id === slot.mappedTeamId)
      : teams.find((t) => t.fixtureSlotCode && slot?.slotCode && t.fixtureSlotCode === slot.slotCode);
    const isRegistered = Boolean(team && team.schoolName && team.schoolName !== 'Pending Registration');
    const schoolNorm = isRegistered ? (team?.schoolName || '').trim().toLowerCase() : '';
    return {
      slotId,
      slotCode: slot?.slotCode || slotId.replace(/^SLOT_/, ''),
      label: resolveSlotDisplayLabel(slotId, fixtureSlots, teams, masterTeams),
      schoolName: isRegistered ? team?.schoolName : undefined,
      schoolNorm,
      isRegistered,
    };
  };

  const slotInfos = allSlotIds.map(resolveInfo);
  const registered = cryptoShuffle(slotInfos.filter((s) => s.isRegistered));
  const unregistered = cryptoShuffle(slotInfos.filter((s) => !s.isRegistered));

  const matchCount = Math.max(1, r1Matches.length);
  const totalSlots = slotInfos.length;
  const baseCap = Math.floor(totalSlots / matchCount);
  const extraCap = totalSlots % matchCount;
  const capacities = r1Matches.map((m, idx) => ({
    matchId: m.id,
    title: m.title,
    capacity: baseCap + (idx < extraCap ? 1 : 0),
  }));

  const buckets: Array<typeof slotInfos> = capacities.map(() => []);

  // Place registered teams evenly with optional same-school separation
  for (const item of registered) {
    // Eligible matches with remaining capacity
    let candidates = capacities
      .map((c, idx) => ({ idx, len: buckets[idx].length, cap: c.capacity }))
      .filter((c) => c.len < c.cap);
    if (candidates.length === 0) break;

    const minLen = Math.min(...candidates.map((c) => c.len));
    // Prefer least-filled matches first to guarantee even distribution
    let best = candidates.filter((c) => c.len === minLen);

    if (avoidSameSchoolClash && item.schoolNorm) {
      const noClash = best.filter(
        (c) => !buckets[c.idx].some((existing) => existing.schoolNorm === item.schoolNorm)
      );
      if (noClash.length > 0) {
        best = noClash;
      } else {
        // Check any candidate with capacity that avoids clash
        const anyNoClash = candidates.filter(
          (c) => !buckets[c.idx].some((existing) => existing.schoolNorm === item.schoolNorm)
        );
        if (anyNoClash.length > 0) best = anyNoClash;
      }
    }

    const chosen = best[cryptoRandomInt(best.length)];
    buckets[chosen.idx].push(item);
  }

  // Place any unregistered placeholder slots evenly at the tail
  for (const item of unregistered) {
    const candidates = capacities
      .map((c, idx) => ({ idx, len: buckets[idx].length, cap: c.capacity }))
      .filter((c) => c.len < c.cap);
    if (candidates.length === 0) break;
    const minLen = Math.min(...candidates.map((c) => c.len));
    const best = candidates.filter((c) => c.len === minLen);
    const chosen = best[cryptoRandomInt(best.length)];
    buckets[chosen.idx].push(item);
  }

  // Build round-robin revealOrder across matches (M1-T1, M2-T1, ..., M1-T2, M2-T2...)
  const maxBucketLen = Math.max(0, ...buckets.map((b) => b.length));
  const revealOrder: TransparentBracketDrawPlan['revealOrder'] = [];
  for (let tableIdx = 0; tableIdx < maxBucketLen; tableIdx++) {
    for (let mIdx = 0; mIdx < buckets.length; mIdx++) {
      const item = buckets[mIdx][tableIdx];
      if (!item) continue;
      revealOrder.push({
        matchId: capacities[mIdx].matchId,
        matchTitle: capacities[mIdx].title,
        slotId: item.slotId,
        slotCode: item.slotCode,
        label: item.label,
        schoolName: item.schoolName,
        tableNumber: tableIdx + 1,
      });
    }
  }

  const assignmentsByMatchId: Record<string, string[]> = {};
  capacities.forEach((c, idx) => {
    assignmentsByMatchId[c.matchId] = buckets[idx].map((b) => b.slotId);
  });

  const partialWarning =
    unregistered.length > 0
      ? `${registered.length} of ${totalSlots} slots have registered schools; ${unregistered.length} open slot(s) were distributed evenly across matches.`
      : undefined;

  return {
    drawNumber,
    seedCode: makeDrawSeedCode(),
    avoidSameSchoolClash,
    isSingleMatchSeatingDraw: r1Matches.length <= 1,
    partialWarning,
    revealOrder,
    assignmentsByMatchId,
    poolSlots: cryptoShuffle(slotInfos).map((s) => ({
      slotId: s.slotId,
      slotCode: s.slotCode,
      label: s.label,
      schoolName: s.schoolName,
    })),
    matchCapacities: capacities,
  };
}

/**
 * Atomically applies a confirmed Transparent Bracket Draw Plan to Round 1 matches.
 * Preserves all questionIds, questionDeliveryModes, rules, and R2+ seedSources!
 */
export function applyBracketDrawToQuiz(
  quiz: StoredQuizRecord,
  plan: TransparentBracketDrawPlan
): StoredQuizRecord {
  const nextRounds = (quiz.rounds || []).map((r, rIdx) => {
    if (rIdx === 0) {
      return {
        ...r,
        matches: (r.matches || []).map((m) => {
          const assigned = plan.assignmentsByMatchId[m.id] || m.participantSlotIds;
          const seatMapBySlot: Record<string, number> = {};
          const scoresBySlot: Record<string, number> = {};
          assigned.forEach((sid, idx) => {
            seatMapBySlot[sid] = idx + 1;
            scoresBySlot[sid] = 0;
          });
          return {
            ...m,
            status: 'PENDING' as const,
            participantSlotIds: [...assigned],
            seatMapBySlot,
            scoresBySlot,
            advancingSlotIds: undefined,
            resolvedTieSlotIds: undefined,
          };
        }),
      };
    }
    // Clear any stale pre-seeded R2+ participant slots while keeping seedSources & questions untouched
    return {
      ...r,
      matches: (r.matches || []).map((m) => ({
        ...m,
        status: 'PENDING' as const,
        participantSlotIds: [],
        seatMapBySlot: undefined,
        scoresBySlot: {},
        advancingSlotIds: undefined,
        resolvedTieSlotIds: undefined,
      })),
    };
  });

  return {
    ...quiz,
    rounds: nextRounds,
  };
}

/**
 * Builds the pure read-only Tournament Bracket projection for the Audience Projector (`TOURNAMENT_BRACKET`).
 */
export function buildTournamentBracketView(
  quiz: StoredQuizRecord,
  language: LanguageCode,
  masterTeams: TeamRecord[] = []
): NonNullable<PublicAudienceProjection['tournamentBracketView']> {
  const fixtureSlots = quiz.fixtureSlots || [];
  const teams = quiz.teams || [];
  const totalRounds = (quiz.rounds || []).length;

  return {
    quizTitle: quiz.title,
    isCompleted: quiz.status === 'COMPLETED',
    rounds: (quiz.rounds || []).map((r, rIdx) => {
      const roundTitle =
        r.title?.[language] || r.title?.mr || r.title?.en || r.title?.hi || `Round ${r.index ?? rIdx + 1}`;
      const isFinalRound = rIdx === totalRounds - 1;
      const advanceCount = r.advancementRule?.advanceCount ?? (isFinalRound ? 1 : 2);

      return {
        roundId: r.id,
        roundIndex: r.index ?? rIdx + 1,
        roundTitle,
        advanceCount,
        isFinalRound,
        matches: (r.matches || []).map((m) => {
          const advancingSet = new Set(m.advancingSlotIds || []);
          const hasParticipants = (m.participantSlotIds || []).length > 0;

          const slots = hasParticipants
            ? m.participantSlotIds.map((sid) => {
                const slot = fixtureSlots.find((s) => s.slotId === sid);
                const team = slot?.mappedTeamId
                  ? masterTeams.find((t) => t.id === slot.mappedTeamId) ||
                    teams.find((t) => t.id === slot.mappedTeamId)
                  : undefined;
                const isAdvancing = m.status === 'COMPLETED' && advancingSet.has(sid);
                const isEliminated = m.status === 'COMPLETED' && advancingSet.size > 0 && !advancingSet.has(sid);
                return {
                  slotId: sid,
                  label: resolveSlotDisplayLabel(sid, fixtureSlots, teams, masterTeams),
                  schoolName: team?.schoolName && team.schoolName !== 'Pending Registration' ? team.schoolName : undefined,
                  scoreHalfPoints: m.scoresBySlot?.[sid] ?? 0,
                  isAdvancing,
                  isEliminated,
                  isPlaceholder: false,
                };
              })
            : (m.seedSources || []).map((src, sIdx) => ({
                slotId: `${m.id}_seed_${sIdx}`,
                label: src.label,
                scoreHalfPoints: 0,
                isAdvancing: false,
                isEliminated: false,
                isPlaceholder: true,
              }));

          return {
            matchId: m.id,
            matchIndex: m.index,
            title: m.title,
            status: m.status,
            questionCount: (m.questionIds || []).length,
            slots,
          };
        }),
      };
    }),
  };
}
