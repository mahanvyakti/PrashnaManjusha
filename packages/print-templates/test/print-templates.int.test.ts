import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { SqliteEventStore } from '@quiz/storage';
import {
  PrintWorkerService,
  PaperFallbackSyncService,
  ALL_PRINT_TEMPLATE_IDS,
} from '../src/index';
import type { TeamRecord } from '@quiz/contracts';

describe('[PHASE 5B PRINT ENGINE] 19 Multilingual PDF Templates, Per-Team/Per-Member Certificates, 16:9 Slide Deck & Paper Fallback Sync (TC-I-007)', () => {
  it('TC-I-007: generates 8 Per-Team and 24 Per-Member Marathi Devanagari certificates (AC-08, AC-18) with Joint Rank support (EC-15) and 2xN 16:9 Slide-Deck PDF (AC-25)', () => {
    expect(ALL_PRINT_TEMPLATE_IDS).toHaveLength(19);
    const printer = new PrintWorkerService();

    // Create 8 teams, each with 3 members -> 24 members total
    const teams = Array.from({ length: 8 }).map((_, idx) => {
      const teamNum = idx + 1;
      const team: TeamRecord = {
        id: `T${teamNum}`,
        teamName: `संघ ${teamNum} (महाराष्ट्र विद्या मंदिर)`,
        schoolName: 'जिल्हा परिषद प्रशाला, परभणी',
        checkedIn: true,
        members: [
          { id: `m-${teamNum}-1`, fullName: `स्पर्धक ${teamNum}.१ (ज्ञानेश्वर)` },
          { id: `m-${teamNum}-2`, fullName: `स्पर्धक ${teamNum}.२ (मुक्ताबाई)` },
          { id: `m-${teamNum}-3`, fullName: `स्पर्धक ${teamNum}-३ (तुकाराम)` },
        ],
      };
      return {
        team,
        rank: teamNum <= 2 ? 1 : teamNum, // Teams 1 and 2 tied at Rank 1 (EC-15)
        isJointRank: teamNum <= 2,
        scoreHalfPoints: teamNum <= 2 ? 60 : 40,
      };
    });

    // 1. Per-Team Mode -> 8 pages
    const perTeamPdf = printer.renderCertificateBatch({
      templateId: 'CERT_PARTICIPATION',
      mode: 'PER_TEAM',
      language: 'mr',
      useDevanagariNumerals: true,
      organizationName: 'परभणी जिल्हा विज्ञान मंच',
      eventTitle: 'वार्षिक प्रश्नमंजुषा २०२६',
      eventDateText: '१० नोव्हेंबर २०२६',
      signatories: [{ name: 'डॉ. राजन', designation: 'अध्यक्ष' }],
      teams,
    });
    expect(perTeamPdf.pageCount).toBe(8);
    expect(perTeamPdf.pdfBuffer.subarray(0, 8).toString('utf8')).toBe('%PDF-1.4');
    expect(perTeamPdf.htmlMarkup).toContain('Joint Rank #१');

    // 2. Per-Member Mode -> 8 teams * 3 members = 24 pages (AC-18)
    const perMemberPdf = printer.renderCertificateBatch({
      templateId: 'CERT_FIRST_PLACE',
      mode: 'PER_MEMBER',
      language: 'mr',
      useDevanagariNumerals: true,
      organizationName: 'परभणी जिल्हा विज्ञान मंच',
      eventTitle: 'वार्षिक प्रश्नमंजुषा २०२६',
      eventDateText: '१० नोव्हेंबर २०२६',
      signatories: [{ name: 'डॉ. राजन', designation: 'अध्यक्ष' }],
      teams,
    });
    expect(perMemberPdf.pageCount).toBe(24);
    expect(perMemberPdf.htmlMarkup).toContain('स्पर्धक १.१ (ज्ञानेश्वर)');

    // 3. 16:9 Two-Slide-Per-Question Slide Deck PDF (AC-25)
    const slideDeck = printer.renderSlideDeckFallbackPdf({
      quizName: 'District Finals',
      language: 'mr',
      twoSlidesPerQuestion: true,
      questions: [
        {
          id: 'q-1',
          typeId: 'STANDARD_MCQ',
          prompt: { mr: 'गोदावरी नदीचा उगम कोठे होतो?' },
          subjectTag: 'Geography',
          difficulty: 'EASY',
          tags: [],
          options: [
            { optionId: 'A', displayKey: 'A', label: { mr: 'त्र्यंबकेश्वर' } },
            { optionId: 'B', displayKey: 'B', label: { mr: 'भीमाशंकर' } },
          ],
          secretPayload: {
            correctOptionIds: ['A'],
            officialAnswerDisplay: { mr: 'त्र्यंबकेश्वर (नाशिक)' },
          },
          usageCount: 0,
          archived: false,
          createdAtIso: '2026-01-01T00:00:00Z',
          updatedAtIso: '2026-01-01T00:00:00Z',
        },
      ],
    });
    expect(slideDeck.pageCount).toBe(2); // 1 question * 2 slides = 2 pages
    expect(slideDeck.htmlMarkup).toContain('data-slide-type="QUESTION_ONLY"');
    expect(slideDeck.htmlMarkup).toContain('data-slide-type="ANSWER_REVEALED"');
  });

  it('commits Paper Fallback Quick Carry-Over and Full Offline Grid Backfill to the tamper-evident audit log (FR-PF-005, FR-PF-006)', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qpms-pf-sync-'));
    const store = new SqliteEventStore({ dbPath: path.join(tempDir, 'pf.sqlite') });
    store.initializeSchema();
    store.beginLiveSession({ quizId: 'quiz-pf-1', eventName: 'Paper Recovery Test' });

    const syncService = new PaperFallbackSyncService({ eventStore: store });
    const seq1 = syncService.commitQuickRoundCarryOver({
      quizId: 'quiz-pf-1',
      roundId: 'R2',
      actorName: 'Rajan',
      deviceId: 'HOST_LOCAL',
      roundDeltaHalfPointsByTeam: { T1: 40, T2: 20 },
      reason: 'Power outage during Round 2',
    });
    expect(seq1).toBe(1);

    const seq2 = syncService.commitFullOfflineGridBackfill({
      quizId: 'quiz-pf-1',
      roundId: 'R3',
      actorName: 'Rajan',
      deviceId: 'HOST_LOCAL',
      items: [{ quizQuestionId: 'qq-301', teamId: 'T1', outcome: 'CORRECT', deltaHalfPoints: 20 }],
      reason: 'Backfilled Round 3 paper sheet',
    });
    expect(seq2).toBe(2);
    expect(store.verifyQuizIntegrity('quiz-pf-1').valid).toBe(true);

    store.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });
});
