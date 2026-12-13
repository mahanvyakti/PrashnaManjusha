import type { QuizFixtureSlot, RoundConfig, TeamRecord, TournamentConfig } from '@quiz/contracts';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function generateFixtureSlots(count: number, existing: QuizFixtureSlot[] = []): QuizFixtureSlot[] {
  const clamped = Math.max(2, Math.min(26, Math.round(count || 4)));
  const result: QuizFixtureSlot[] = [];
  for (let i = 0; i < clamped; i++) {
    const code = LETTERS[i] || String(i + 1);
    const prev = existing[i];
    result.push({
      slotId: prev?.slotId || `SLOT_${code}`,
      slotCode: code,
      slotLabel: prev?.slotLabel || `Team ${code}`,
      mappedTeamId: prev?.mappedTeamId,
      tableBadge: prev?.tableBadge || `Table ${i + 1}`,
    });
  }
  return result;
}

/**
 * Formats a team consistently across Builder, Conductor, Audience, Analytics & Certificates:
 * - Mapped: "Team A — Shivneri" (avoids duplicating "Team A" if already prefixed)
 * - Unmapped: "Team A (Unassigned)"
 */
export function formatFixtureTeamLabel(slot: QuizFixtureSlot, mappedTeam?: TeamRecord | null): string {
  if (!mappedTeam) return `${slot.slotLabel} (Unassigned)`;
  const rawName = (mappedTeam.teamName || mappedTeam.name || '').trim();
  if (!rawName) return slot.slotLabel;
  // Strip any stale "Team X — " prefix from a previous quiz so remapping never produces "Team G — Team A — Red House"
  const stripped = rawName.replace(/^Team\s+[A-Z]\s*[—–-]\s*/i, '').trim() || rawName;
  return `${slot.slotLabel} — ${stripped}`;
}

/**
 * Produces the live TeamRecord[] for a quiz from its Fixture Slots + Master Team Directory,
 * preserving real team metadata (school, members, POCs) while guaranteeing `Team A — <Name>` formatting.
 */
export function materializeQuizTeamsFromFixtures(
  fixtureSlots: QuizFixtureSlot[],
  masterTeams: TeamRecord[],
  existingQuizTeams: TeamRecord[] = []
): TeamRecord[] {
  const masterById = new Map(masterTeams.map((t) => [t.id, t]));
  const existingById = new Map(existingQuizTeams.map((t) => [t.id, t]));

  return fixtureSlots.map((slot, idx) => {
    const realTeam = slot.mappedTeamId
      ? masterById.get(slot.mappedTeamId) || existingById.get(slot.mappedTeamId)
      : undefined;
    if (realTeam) {
      return {
        ...JSON.parse(JSON.stringify(realTeam)),
        id: realTeam.id,
        teamName: formatFixtureTeamLabel(slot, realTeam),
        tableBadge: slot.tableBadge || `Table ${idx + 1}`,
        seatingOrder: idx + 1,
        fixtureSlotCode: slot.slotCode,
      };
    }
    return {
      id: slot.slotId,
      teamName: formatFixtureTeamLabel(slot, null),
      schoolName: 'Pending Registration',
      tableBadge: slot.tableBadge || `Table ${idx + 1}`,
      seatingOrder: idx + 1,
      fixtureSlotCode: slot.slotCode,
      members: [],
      pocs: [],
    };
  });
}

export interface QuizStructureGuardWarning {
  severity: 'ERROR' | 'WARN';
  message: string;
}

export function validateQuizStructureGuards(params: {
  rounds: RoundConfig[];
  fixtureSlots: QuizFixtureSlot[];
  tournament?: TournamentConfig;
}): QuizStructureGuardWarning[] {
  const warnings: QuizStructureGuardWarning[] = [];
  const { rounds, fixtureSlots, tournament } = params;

  if (rounds.length === 0) {
    warnings.push({ severity: 'ERROR', message: 'Quiz has 0 rounds. Add at least one round.' });
  }
  rounds.forEach((r) => {
    if (!r.questionIds || r.questionIds.length === 0) {
      warnings.push({ severity: 'WARN', message: `Round ${r.index} ("${r.title?.en || r.title?.mr}") has 0 questions assigned.` });
    }
  });

  // Check duplicate real-team mappings across fixture slots
  const seenMapped = new Map<string, string>();
  let unmappedCount = 0;
  for (const slot of fixtureSlots) {
    if (!slot.mappedTeamId) {
      unmappedCount += 1;
      continue;
    }
    const prevSlot = seenMapped.get(slot.mappedTeamId);
    if (prevSlot) {
      warnings.push({
        severity: 'ERROR',
        message: `Duplicate team mapping: same real team is mapped to both ${prevSlot} and ${slot.slotLabel}.`,
      });
    } else {
      seenMapped.set(slot.mappedTeamId, slot.slotLabel);
    }
  }
  if (fixtureSlots.length > 0 && unmappedCount > 0) {
    warnings.push({
      severity: 'WARN',
      message: `${unmappedCount} of ${fixtureSlots.length} fixture slot(s) are not yet mapped to registered teams.`,
    });
  }

  // Tournament heat guards (only warn about < 2 teams on Stage 1 or already-seeded stages)
  if (tournament?.enabled && tournament.stages.length > 0) {
    tournament.stages.forEach((st, sIdx) => {
      const seenInStage = new Set<string>();
      const prevAdvanced = sIdx === 0 || (tournament.stages[sIdx - 1]?.advancingTeamIds?.length ?? 0) > 0;
      for (const h of st.heats) {
        if (prevAdvanced && h.teamIds.length < 2) {
          warnings.push({ severity: 'WARN', message: `${st.name} / ${h.name} has fewer than 2 teams.` });
        }
        if (st.advancementRule?.mode === 'TOP_X_PER_HEAT' && h.teamIds.length > 0 && st.advancementRule.advanceCount >= h.teamIds.length) {
          warnings.push({
            severity: 'ERROR',
            message: `${st.name} / ${h.name}: Advance Top ${st.advancementRule.advanceCount} must be less than heat size (${h.teamIds.length}).`,
          });
        }
        for (const tid of h.teamIds) {
          if (seenInStage.has(tid)) {
            warnings.push({ severity: 'ERROR', message: `${st.name}: Team/Slot "${tid}" is assigned to multiple heats.` });
          }
          seenInStage.add(tid);
        }
      }
    });
  }

  return warnings;
}
