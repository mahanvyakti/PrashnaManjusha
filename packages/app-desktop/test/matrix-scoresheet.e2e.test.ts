import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  buildMatrixScoresheetExcelBytes,
  buildMatrixScoresheetHtml,
  computeMatrixScoresheet,
} from '../src/domain/MatrixScoresheetEngine';
import type { StoredQuizRecord } from '../src/renderer/views/QuizzesHubView';

function makeFixtureQuiz(overrides: Partial<StoredQuizRecord> = {}): StoredQuizRecord {
  return {
    id: 'QZ_MATRIX_TEST',
    title: 'जिल्हास्तरीय प्रश्नमंजूषा स्पर्धा २०२६',
    organizationName: 'बाल विद्यामंदिर हायस्कूल, परभणी',
    year: 2026,
    updatedAtIso: '2026-12-19T00:00:00.000Z',
    quizType: 'LIVE',
    status: 'LIVE',
    stageBranding: {
      presidentTributeNameLocalized: {
        mr: 'कै. डॉ. पांडुरंग नावंदर',
        hi: 'स्व. डॉ. पांडुरंग नावंदर',
        en: 'Late Dr. Pandurang Navandar',
      },
    },
    teams: [
      { id: 'T1', teamName: 'शिवनेरी', schoolName: 'शाळा १', fixtureSlotCode: 'A' } as any,
      { id: 'T2', teamName: 'रायगड', schoolName: 'शाळा २', fixtureSlotCode: 'B' } as any,
      { id: 'T3', teamName: 'प्रतापगड', schoolName: 'शाळा ३', fixtureSlotCode: 'C' } as any,
      { id: 'T4', teamName: 'सिंहगड', schoolName: 'शाळा ४', fixtureSlotCode: 'D' } as any,
    ],
    rounds: [
      {
        id: 'R1',
        index: 1,
        title: { mr: 'वस्तुनिष्ठ प्रश्न फेरी', hi: 'वस्तुनिष्ठ राउंड', en: 'Objective Round' },
        questionIds: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8'],
        scoringRule: { directCorrectHalfPoints: 20, passCorrectHalfPoints: 10, wrongPenaltyHalfPoints: 0 },
      } as any,
      {
        id: 'R2',
        index: 2,
        title: { mr: 'बहुपर्यायी प्रश्न फेरी', hi: 'बहुविकल्पीय राउंड', en: 'MCQ Round' },
        questionIds: ['Q9', 'Q10', 'Q11', 'Q12'],
        scoringRule: { directCorrectHalfPoints: 20, passCorrectHalfPoints: 10, wrongPenaltyHalfPoints: 0 },
      } as any,
      {
        id: 'R3',
        index: 3,
        title: { mr: 'बझर राउंड', hi: 'बज़र राउंड', en: 'Buzzer Round' },
        questionIds: ['Q13', 'Q14', 'Q15', 'Q16'],
        scoringRule: { directCorrectHalfPoints: 20, passCorrectHalfPoints: 0, wrongPenaltyHalfPoints: 10 },
      } as any,
    ],
    questions: [],
    teamScores: { T1: 20, T2: 10, T3: 0, T4: 0 },
    attemptLog: [
      // Only Round 1, Turn 1 played (Q1 direct correct by T1 +10 pts, Q2 passed to T2 +5 pts)
      { questionId: 'Q1', teamId: 'T1', roundId: 'R1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4 },
      { questionId: 'Q2', teamId: 'T2', roundId: 'R1', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 6 },
    ],
    ...overrides,
  };
}

describe('MatrixScoresheetEngine (गुणतालिका तक्ता)', () => {
  it('handles in-progress quizzes cleanly without fabricating 0s for unplayed turns or rounds', () => {
    const quiz = makeFixtureQuiz();
    const matrix = computeMatrixScoresheet(quiz, { language: 'mr', useDevanagariNumerals: true });

    expect(matrix.isInProgress).toBe(true);
    expect(matrix.sheetTitle).toBe('गुणतालिका तक्ता');
    expect(matrix.columns.map((c) => c.code)).toEqual(['A', 'B', 'C', 'D']);

    // Round 1 has 8 questions / 4 teams = 2 turns
    const r1 = matrix.rounds[0];
    expect(r1.turns.length).toBe(2);
    expect(r1.turns[0].cellsHalf['T1']).toBe(20); // +10 pts
    expect(r1.turns[0].cellsHalf['T2']).toBe(10); // +5 pts pass
    expect(r1.turns[0].cellsHalf['T3']).toBeNull(); // not yet attempted
    expect(r1.turns[1].hasAnyAttempt).toBe(false);
    expect(r1.turns[1].cellsHalf['T1']).toBeNull(); // future turn stays null!
    expect(r1.subtotalHalf['T1']).toBe(20);
    expect(r1.subtotalHalf['T2']).toBe(10);

    // Round 2 & Round 3 unplayed -> subtotals null, cumulative totals still carry Round 1 running total
    expect(matrix.rounds[1].hasAnyAttempt).toBe(false);
    expect(matrix.rounds[1].subtotalHalf['T1']).toBeNull();
    expect(matrix.rounds[1].cumulativeRow?.label).toBe('एकूण :- १ व २');
    expect(matrix.rounds[1].cumulativeRow?.totalsHalf['T1']).toBe(20);
    expect(matrix.rounds[2].cumulativeRow?.label).toBe('एकूण :- १, २ व ३');
  });

  it('reconciles multi-round cumulative totals, competition tie ranks, and all 3 languages (mr/hi/en)', () => {
    const quiz = makeFixtureQuiz({
      status: 'COMPLETED',
      teamScores: { T1: 50, T2: 50, T3: 30, T4: 10 },
      attemptLog: [
        { questionId: 'Q1', teamId: 'T1', roundId: 'R1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4 },
        { questionId: 'Q2', teamId: 'T2', roundId: 'R1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 5 },
        { questionId: 'Q9', teamId: 'T1', roundId: 'R2', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 3 },
        { questionId: 'Q10', teamId: 'T2', roundId: 'R2', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 6 },
        { questionId: 'Q11', teamId: 'T3', roundId: 'R2', outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 4 },
        { questionId: 'Q13', teamId: 'T1', roundId: 'R3', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: false, responseSec: 2 },
        { questionId: 'Q14', teamId: 'T2', roundId: 'R3', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 2 },
        { questionId: 'Q15', teamId: 'T4', roundId: 'R3', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: false, responseSec: 3 },
      ],
    });

    const mr = computeMatrixScoresheet(quiz, { language: 'mr', useDevanagariNumerals: true });
    const hi = computeMatrixScoresheet(quiz, { language: 'hi', useDevanagariNumerals: true });
    const en = computeMatrixScoresheet(quiz, { language: 'en', useDevanagariNumerals: false });

    expect(mr.isInProgress).toBe(false);
    // Competition ranks: T1=50 (#1), T2=50 (#1), T3=30 (#3), T4=10 (#4)
    expect(mr.columns.map((c) => c.rank)).toEqual([1, 1, 3, 4]);
    expect(mr.rounds[2].cumulativeRow?.totalsHalf['T1']).toBe(50);
    expect(mr.rounds[2].cumulativeRow?.totalsHalf['T2']).toBe(50);
    expect(mr.manualAdjustmentRow).toBeUndefined();

    expect(hi.sheetTitle).toBe('अंकतालिका तक्ता');
    expect(hi.rounds[1].cumulativeRow?.label).toBe('कुल :- १ व २');

    expect(en.sheetTitle).toBe('Official Matrix Scoresheet');
    expect(en.rounds[2].cumulativeRow?.label).toBe('Total: Rounds 1, 2 & 3');

    const html = buildMatrixScoresheetHtml(mr, { language: 'mr', useDevanagariNumerals: true });
    expect(html).toContain('rowspan=');
    expect(html).toContain('colspan="2"');
    expect(html).toContain('एकूण :- १, २ व ३');
    expect(html).toContain('शिवनेरी');
  });

  it('generates a valid .xlsx Excel workbook with real cell merges matching the teacher template', () => {
    const quiz = makeFixtureQuiz();
    const matrix = computeMatrixScoresheet(quiz, { language: 'mr', useDevanagariNumerals: false });
    const bytes = buildMatrixScoresheetExcelBytes(matrix, false);
    expect(bytes.byteLength).toBeGreaterThan(1000);

    const wb = XLSX.read(bytes, { type: 'array' });
    expect(wb.SheetNames).toContain('Matrix Scoresheet');
    const ws = wb.Sheets['Matrix Scoresheet'];
    expect(Array.isArray(ws['!merges'])).toBe(true);
    // Title banner merge (r:0, c:0..5) + 3 round vertical merges + 2 cumulative merges + 4 team legend merges = 10 merges
    expect(ws['!merges']!.length).toBeGreaterThanOrEqual(8);
    expect(ws['!merges']![0]).toEqual({ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } });
  });
});
