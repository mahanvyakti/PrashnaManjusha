import { describe, expect, it } from 'vitest';
import type { QuestionRecord, TeamRecord } from '@quiz/contracts';
import {
  formatFixtureTeamLabel,
  generateFixtureSlots,
  materializeQuizTeamsFromFixtures,
  validateQuizStructureGuards,
} from '../src/domain/FixtureSlotService';
import {
  analyzePackageImportDiff,
  buildCompleteQuizZipArchive,
  buildScorecardExcelWorkbook,
  buildTeamsExcelWorkbook,
  inspectZipPackageBuffer,
  parseTeamsExcelBuffer,
} from '../src/domain/UniversalPackageService';

describe('Overhaul Phase 4 & 5 Domain Contracts (Fixtures, Multi-POC Teams, .pmquiz.zip & Conflict Diff)', () => {
  it('generates Team A..Z fixtures, formats Team A — <Name>, and catches duplicate mappings', () => {
    const slots = generateFixtureSlots(4);
    expect(slots.map((s) => s.slotLabel)).toEqual(['Team A', 'Team B', 'Team C', 'Team D']);

    const shivneri: TeamRecord = {
      id: 'T_SHIVNERI',
      teamName: 'Shivneri',
      schoolName: 'Bal Vidyamandir, Parbhani',
      members: [{ fullName: 'Aarav' }],
      pocs: [{ id: 'P1', name: 'Prof. Kulkarni', role: 'Teacher', mobile: '9822011122' }],
    };

    slots[0].mappedTeamId = shivneri.id;
    expect(formatFixtureTeamLabel(slots[0], shivneri)).toBe('Team A — Shivneri');
    expect(formatFixtureTeamLabel(slots[1], null)).toBe('Team B (Unassigned)');

    const liveTeams = materializeQuizTeamsFromFixtures(slots, [shivneri]);
    expect(liveTeams[0].teamName).toBe('Team A — Shivneri');
    expect(liveTeams[0].pocs?.[0]?.mobile).toBe('9822011122');
    expect(liveTeams[1].teamName).toBe('Team B (Unassigned)');

    // Duplicate mapping guard
    slots[2].mappedTeamId = shivneri.id;
    const warnings = validateQuizStructureGuards({
      rounds: [{ id: 'R1', index: 1, title: { en: 'R1' }, mode: 'PASS_BOUNCE', allocationMode: 'TURN_BASED', questionIds: ['Q1'] }],
      fixtureSlots: slots,
    });
    expect(warnings.some((w) => w.severity === 'ERROR' && w.message.includes('Duplicate team mapping'))).toBe(true);
  });

  it('round-trips a self-contained .pmquiz.zip archive with binary assets and computes NEW/CONFLICT diff', async () => {
    const sampleQ: QuestionRecord = {
      id: 'Q_ZIP_1',
      typeId: 'OPEN_ENDED',
      prompt: { mr: 'भारताची राजधानी कोणती?', en: 'What is the capital of India?' },
      subjectTag: 'Geography',
      difficulty: 'EASY',
      options: [],
      mediaAssetId: '/assets/sample.jpg',
      secretPayload: {
        officialAnswerDisplay: { en: 'New Delhi' },
        didYouKnow: { en: 'Inaugurated in 1931.' },
      },
    };
    const sampleTeam: TeamRecord = {
      id: 'T_ZIP_1',
      teamName: 'Team A — Raigad',
      schoolName: 'BVM Parbhani',
      members: [{ fullName: 'Riya' }],
      pocs: [{ id: 'P1', name: 'Deshmukh Sir', role: 'Teacher', mobile: '9822099988' }],
    };
    const sampleQuiz: any = {
      id: 'QUIZ_ZIP_1',
      title: 'BVM 2026 Test',
      organizationName: 'BVM',
      year: 2026,
      quizType: 'LIVE',
      status: 'OPEN',
      teams: [sampleTeam],
      rounds: [{ id: 'R1', index: 1, title: { en: 'R1' }, mode: 'PASS_BOUNCE', allocationMode: 'TURN_BASED', questionIds: ['Q_ZIP_1'] }],
      questions: [sampleQ],
      teamScores: { T_ZIP_1: 20 },
      attemptLog: [{ questionId: 'Q_ZIP_1', teamId: 'T_ZIP_1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 8, submittedAnswerText: 'New Delhi' }],
    };

    const zipBytes = await buildCompleteQuizZipArchive({
      quiz: sampleQuiz,
      questions: [sampleQ],
      teams: [sampleTeam],
      stageTemplates: [],
      selection: {
        includeQuiz: true,
        includeQuestions: true,
        includeTeams: true,
        includeScorecard: true,
        includeStageTemplates: true,
        includePrintTemplates: true,
        includeAssets: true,
      },
      fetchAssetBytes: async () => new Uint8Array([1, 2, 3, 4]),
    });

    const parsed = await inspectZipPackageBuffer(zipBytes);
    expect(parsed.manifest.schemaVersion).toBe('2.0');
    expect(parsed.quiz?.id).toBe('QUIZ_ZIP_1');
    expect(parsed.questions).toHaveLength(1);
    expect(parsed.teams[0].pocs?.[0]?.mobile).toBe('9822099988');
    expect(parsed.assets).toHaveLength(1);
    expect(Array.from(parsed.assets[0].bytes)).toEqual([1, 2, 3, 4]);

    // Diff against modified existing question detects CONFLICT
    const diff = analyzePackageImportDiff(parsed, {
      quizzes: [],
      questions: [{ ...sampleQ, prompt: { mr: 'Changed', en: 'Changed' } }],
      teams: [sampleTeam],
      stageTemplates: [],
    });
    expect(diff.totalNew).toBe(2); // 1 quiz + 1 asset
    expect(diff.totalIdentical).toBe(1); // 1 team
    expect(diff.totalConflicts).toBe(1); // 1 modified question

    // Teams + POC Excel round-trip & 3-sheet Scorecard Excel build
    const teamXlsx = buildTeamsExcelWorkbook([sampleTeam]);
    const parsedTeams = parseTeamsExcelBuffer(teamXlsx.buffer as ArrayBuffer);
    expect(parsedTeams).toHaveLength(1);
    expect(parsedTeams[0].pocs?.[0]?.name).toBe('Deshmukh Sir');
    expect(parsedTeams[0].pocs?.[0]?.mobile).toBe('9822099988');

    const scorecardXlsx = buildScorecardExcelWorkbook(sampleQuiz);
    expect(scorecardXlsx.length).toBeGreaterThan(500);
  });
});
