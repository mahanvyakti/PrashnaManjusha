import { describe, expect, it } from 'vitest';
import type { QuestionRecord } from '@quiz/contracts';
import { auditSubjectRoundRobin, autoOrderBySubjectCycles } from '../src/domain/SubjectFairnessPlanner';
import {
  buildNextStageHeats,
  evaluateStageAdvancement,
  generateDefaultTournamentPreset,
  validateStageGuards,
} from '../src/domain/TournamentBracketEngine';
import {
  applyDeduplicatedImport,
  buildExcelWorkbookBuffer,
  parseExcelQuestionsBuffer,
} from '../src/domain/ExcelAndDedupeService';

function makeQ(id: string, subjectTag: string, promptMr: string): QuestionRecord {
  return {
    id,
    typeId: 'MCQ_SINGLE',
    subjectTag,
    difficulty: 'MEDIUM',
    prompt: { mr: promptMr, en: promptMr },
    options: [
      { optionId: 'A', displayKey: 'A', label: { mr: 'Opt A', en: 'Opt A' } },
      { optionId: 'B', displayKey: 'B', label: { mr: 'Opt B', en: 'Opt B' } },
    ],
    secretPayload: {
      correctOptionIds: ['A'],
      officialAnswerDisplay: { mr: 'A', en: 'A' },
    },
  };
}

describe('[BVM MVP] Subject Round-Robin Fairness, Tournament Bracket & Excel Deduplication', () => {
  it('detects imbalanced subject cycles and auto-orders 12 questions for 4 teams into 3 balanced cycles', () => {
    const qs: QuestionRecord[] = [
      makeQ('Q1', 'Science', 'S1'),
      makeQ('Q2', 'History', 'H1'),
      makeQ('Q3', 'Math', 'M1'),
      makeQ('Q4', 'Science', 'S2'),
      makeQ('Q5', 'History', 'H2'),
      makeQ('Q6', 'Math', 'M2'),
      makeQ('Q7', 'Science', 'S3'),
      makeQ('Q8', 'History', 'H3'),
      makeQ('Q9', 'Math', 'M3'),
      makeQ('Q10', 'Science', 'S4'),
      makeQ('Q11', 'History', 'H4'),
      makeQ('Q12', 'Math', 'M4'),
    ];
    const map = new Map(qs.map((q) => [q.id, q]));
    const rawIds = qs.map((q) => q.id);

    const before = auditSubjectRoundRobin(rawIds, map, 4);
    expect(before.isBalanced).toBe(false);
    expect(before.completeCycles).toBe(3);

    const ordered = autoOrderBySubjectCycles(rawIds, map, 4);
    const after = auditSubjectRoundRobin(ordered, map, 4);
    expect(after.isBalanced).toBe(true);
    expect(after.cycles).toHaveLength(3);
    expect(after.cycles.every((c) => c.isUniformSubject)).toBe(true);
  });

  it('builds a 16->8->4 tournament, blocks on cutoff tie, and advances once resolved', () => {
    const teamIds = Array.from({ length: 16 }, (_, i) => `T${i + 1}`);
    const preset = generateDefaultTournamentPreset(teamIds, ['R1', 'R2', 'R3'], 4, 2);
    expect(preset.stages).toHaveLength(3);
    expect(preset.stages[0].heats).toHaveLength(4);
    expect(preset.stages[1].heats).toHaveLength(2);
    expect(preset.stages[2].heats).toHaveLength(1);
    expect(validateStageGuards(preset.stages[0], teamIds)).toEqual([]);

    // Mark all 4 Stage-1 heats completed, with a 2-way tie for 2nd place in Heat 1
    const stage1 = {
      ...preset.stages[0],
      heats: preset.stages[0].heats.map((h) => ({ ...h, status: 'COMPLETED' as const })),
    };
    const scores: Record<string, number> = {};
    stage1.heats.forEach((h, hIdx) => {
      scores[h.teamIds[0]] = 60;
      scores[h.teamIds[1]] = 40;
      scores[h.teamIds[2]] = hIdx === 0 ? 40 : 20; // Cutoff tie in Heat 0!
      scores[h.teamIds[3]] = 10;
    });

    const blocked = evaluateStageAdvancement(stage1, scores);
    expect(blocked.canAdvance).toBe(false);
    expect(blocked.cutoffTies).toHaveLength(1);

    // Resolve the tie explicitly
    const resolvedStage1 = {
      ...stage1,
      resolvedTieBreakerTeamIds: [stage1.heats[0].teamIds[1]],
    };
    const ok = evaluateStageAdvancement(resolvedStage1, scores);
    expect(ok.canAdvance).toBe(true);
    expect(ok.advancingTeamIds).toHaveLength(8);

    const stage2Heats = buildNextStageHeats({
      stagePrefix: 'Stage 2',
      advancingTeamIds: ok.advancingTeamIds,
      targetHeatCount: 2,
      groupingMode: 'SNAKE_SEED',
      roundIds: ['R2'],
    });
    expect(stage2Heats).toHaveLength(2);
    expect(stage2Heats[0].teamIds).toHaveLength(4);
    expect(stage2Heats[1].teamIds).toHaveLength(4);
  });

  it('round-trips Marathi/English questions via Excel (.xlsx) and deduplicates on re-import', () => {
    const existing: QuestionRecord[] = [
      makeQ('Q_EXISTING_1', 'History', 'छत्रपती शिवाजी महाराजांचा राज्याभिषेक कोणत्या किल्ल्यावर झाला?'),
      makeQ('Q_EXISTING_2', 'Science', 'पाण्याचे रासायनिक सूत्र काय आहे?'),
    ];
    const buf = buildExcelWorkbookBuffer({ questions: existing });
    expect(buf.byteLength).toBeGreaterThan(100);

    // Re-importing the exact same Excel should flag both as EXACT_ID duplicates and default to SKIP
    const parsed = parseExcelQuestionsBuffer(buf, existing);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.candidates).toHaveLength(2);
    expect(parsed.candidates.every((c) => c.matchKind === 'EXACT_ID')).toBe(true);

    const skippedRes = applyDeduplicatedImport(existing, parsed.candidates);
    expect(skippedRes.added).toBe(0);
    expect(skippedRes.skipped).toBe(2);
    expect(skippedRes.nextQuestions).toHaveLength(2);

    // Changing resolution to OVERWRITE updates in place without duplicating
    const overwriteCands = parsed.candidates.map((c) => ({ ...c, resolution: 'OVERWRITE' as const }));
    const overRes = applyDeduplicatedImport(existing, overwriteCands);
    expect(overRes.overwritten).toBe(2);
    expect(overRes.nextQuestions).toHaveLength(2);
  });
});
