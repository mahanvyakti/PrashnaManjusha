import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { QuestionRecord, TeamRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from '../src/renderer/views/QuizzesHubView';
import {
  appendAuditEvent,
  resolveOrSynthesizeAuditLog,
  verifyAuditChain,
  type QuizAuditEvent,
} from '../src/domain/AuditEventService';
import {
  buildAuditCsvBytes,
  buildCommitteeReportExcelBytes,
  buildCommitteeReportHtml,
  computeCommitteeReportBundle,
  type CommitteeReportOptions,
} from '../src/domain/CommitteeReportEngine';

describe('School Committee Reports & Tamper-Evident Audit Trail', () => {
  const teams: TeamRecord[] = [
    {
      id: 't1',
      teamName: 'Shivneri',
      schoolName: 'BVM High School, Parbhani',
      members: [{ id: 'm1', fullName: 'Aarav Kulkarni', classStandard: '9th', isCaptain: true }],
      pocs: [{ id: 'p1', name: 'Prof. Patil', mobile: '9876543210' }],
    },
    {
      id: 't2',
      teamName: 'Raigad',
      schoolName: 'Saraswati Vidyalaya',
      members: [{ id: 'm2', fullName: 'Riya Deshmukh', classStandard: '10th', isCaptain: true }],
    },
  ];

  const questions: QuestionRecord[] = [
    {
      id: 'q1',
      typeId: 'MCQ_SINGLE',
      difficulty: 'EASY',
      subjectTag: 'Science',
      prompt: { mr: 'पाण्याचे सूत्र काय?', hi: 'पानी का सूत्र?', en: 'Chemical formula of water?' },
      options: [
        { optionId: 'A', displayKey: 'A', label: { en: 'H2O', mr: 'H2O', hi: 'H2O' } },
        { optionId: 'B', displayKey: 'B', label: { en: 'CO2', mr: 'CO2', hi: 'CO2' } },
      ],
      secretPayload: { correctOptionIds: ['A'] },
      timerDurationSeconds: 30,
    },
    {
      id: 'q2',
      typeId: 'OPEN_ENDED',
      difficulty: 'HARD',
      subjectTag: 'History',
      prompt: { mr: 'शिवाजी महाराजांचा राज्याभिषेक कोठे झाला?', en: 'Where was Shivaji Maharaj crowned?' },
      options: [],
      secretPayload: { officialAnswerDisplay: { en: 'Raigad Fort', mr: 'रायगड किल्ला' } },
      timerDurationSeconds: 30,
    },
  ];

  it('builds a verifiable SHA-256 audit hash chain and detects tampering immediately', () => {
    let log: QuizAuditEvent[] = [];
    ({ nextLog: log } = appendAuditEvent(log, {
      quizId: 'qz-1',
      category: 'LIFECYCLE',
      actionType: 'QUIZ_STATUS_LIVE',
      actorRole: 'CONDUCTOR',
      actorName: 'Prof. Deshmukh',
      summary: 'Started quiz live',
    }));
    ({ nextLog: log } = appendAuditEvent(log, {
      quizId: 'qz-1',
      category: 'ANSWER_SCORING',
      actionType: 'ANSWER_SCORED_CORRECT',
      actorRole: 'PARTICIPANT',
      actorName: 'Shivneri (Judged by Prof. Deshmukh)',
      teamId: 't1',
      teamLabel: 'Shivneri',
      scoreBeforeHalf: 0,
      scoreAfterHalf: 20,
      deltaHalfPoints: 20,
      summary: 'Shivneri answered CORRECT (+10 pts)',
    }));
    ({ nextLog: log } = appendAuditEvent(log, {
      quizId: 'qz-1',
      category: 'OVERRIDE_UNDO',
      actionType: 'SCORE_UNDONE',
      severity: 'EXCEPTION',
      actorRole: 'CONDUCTOR',
      actorName: 'Prof. Deshmukh',
      teamId: 't1',
      teamLabel: 'Shivneri',
      scoreBeforeHalf: 20,
      scoreAfterHalf: 0,
      deltaHalfPoints: -20,
      summary: 'Undid score for Shivneri',
      reason: 'Accidental click',
    }));

    const ok = verifyAuditChain(log);
    expect(ok.valid).toBe(true);
    expect(ok.totalEvents).toBe(3);

    // Tamper with event #2 score delta — verification MUST fail at seq 2!
    const tampered = log.map((ev, idx) => (idx === 1 ? { ...ev, deltaHalfPoints: 99 } : ev));
    const bad = verifyAuditChain(tampered);
    expect(bad.valid).toBe(false);
    expect(bad.brokenAtSeq).toBe(2);
  });

  it('reconstructs valid audit trail for legacy quizzes without auditLog', () => {
    const legacyQuiz: StoredQuizRecord = {
      id: 'qz-legacy',
      title: 'Annual Quiz 2025',
      organizationName: 'BVM Parbhani',
      year: 2025,
      quizType: 'LIVE',
      status: 'COMPLETED',
      teams,
      rounds: [
        {
          id: 'r1',
          index: 1,
          title: { en: 'Round 1', mr: 'फेरी १' },
          mode: 'PASS_BOUNCE',
          allocationMode: 'TURN_BASED',
          questionIds: ['q1', 'q2'],
        },
      ],
      questions,
      teamScores: { t1: 20, t2: 10 },
      attemptLog: [
        { questionId: 'q1', roundId: 'r1', teamId: 't1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4 },
        { questionId: 'q2', roundId: 'r1', teamId: 't2', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 9, submittedAnswerText: 'Raigad' },
      ],
    };

    const reconstructed = resolveOrSynthesizeAuditLog(legacyQuiz);
    expect(reconstructed.length).toBeGreaterThanOrEqual(4);
    expect(reconstructed.every((e) => e.isReconstructed)).toBe(true);
    expect(verifyAuditChain(reconstructed).valid).toBe(true);
  });

  it('generates all 4 Committee Reports (HTML, 6-sheet Excel, UTF-8 CSV) accurately', () => {
    let auditLog: QuizAuditEvent[] = [];
    ({ nextLog: auditLog } = appendAuditEvent(auditLog, {
      quizId: 'qz-full',
      category: 'LIFECYCLE',
      actionType: 'QUIZ_STATUS_LIVE',
      actorRole: 'CONDUCTOR',
      actorName: 'Dr. Kulkarni',
      summary: 'Quiz started live',
    }));
    ({ nextLog: auditLog } = appendAuditEvent(auditLog, {
      quizId: 'qz-full',
      category: 'OVERRIDE_UNDO',
      actionType: 'SCORE_UNDONE',
      severity: 'EXCEPTION',
      actorRole: 'CONDUCTOR',
      actorName: 'Dr. Kulkarni',
      teamId: 't1',
      teamLabel: 'Shivneri',
      scoreBeforeHalf: 20,
      scoreAfterHalf: 0,
      deltaHalfPoints: -20,
      summary: 'Reverted accidental score',
      reason: 'Correction',
    }));

    const quiz: StoredQuizRecord = {
      id: 'qz-full',
      title: 'BVM Inter-School Finals 2026',
      organizationName: 'Bal Vidyamandir High School',
      year: 2026,
      venue: 'BVM Auditorium',
      quizType: 'LIVE',
      status: 'COMPLETED',
      officials: [{ id: 'o1', name: 'Dr. Kulkarni', role: 'Conductor' }],
      prizeDetails: { first: 'Gold Trophy + ₹5000', second: 'Silver Trophy' },
      teams,
      rounds: [
        {
          id: 'r1',
          index: 1,
          title: { en: 'Round 1', mr: 'फेरी १' },
          mode: 'PASS_BOUNCE',
          allocationMode: 'TURN_BASED',
          questionIds: ['q1', 'q2'],
        },
      ],
      questions,
      teamScores: { t1: 20, t2: 10 },
      attemptLog: [
        { questionId: 'q1', roundId: 'r1', teamId: 't1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4 },
        { questionId: 'q2', roundId: 'r1', teamId: 't2', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 9, submittedAnswerText: 'Raigad Fort' },
      ],
      auditLog,
    };

    const bundle = computeCommitteeReportBundle(quiz, questions, 'en');
    expect(bundle.chainVerification.valid).toBe(true);
    expect(bundle.exceptionEvents).toHaveLength(1);
    expect(bundle.standings[0].team.teamName).toBe('Shivneri');
    expect(bundle.standings[0].prizeLabel).toContain('Gold Trophy');
    expect(bundle.itemAnalysis).toHaveLength(2);

    const opts: CommitteeReportOptions = {
      language: 'en',
      useDevanagariNumerals: false,
      includePocContacts: true,
      includeSvgCharts: true,
      includeFullAuditLedger: true,
      includeSchoolLogo: true,
      includePresidentTribute: true,
      customRemarks: 'Approved unanimously by Committee.',
      signatories: [{ name: 'Dr. Kulkarni', role: 'Conductor' }],
    };

    const auditHtml = buildCommitteeReportHtml(bundle, 'AUDIT_REPORT', opts);
    expect(auditHtml).toContain('Tamper-Evident SHA-256 Chain Verified');
    expect(auditHtml).toContain('Reverted accidental score');

    const summaryHtml = buildCommitteeReportHtml(bundle, 'SUMMARY_REPORT', opts);
    expect(summaryHtml).toContain('Gold Trophy');
    expect(summaryHtml).toContain('<svg');
    expect(summaryHtml).toContain('Prof. Patil');

    const itemHtml = buildCommitteeReportHtml(bundle, 'ITEM_ANALYSIS_REPORT', opts);
    expect(itemHtml).toContain('Raigad Fort');

    const fairHtml = buildCommitteeReportHtml(bundle, 'FAIRNESS_CERTIFICATE', opts);
    expect(fairHtml).toContain('VERIFIED');

    // Verify 6-sheet Excel workbook parses cleanly
    const xlsxBytes = buildCommitteeReportExcelBytes(bundle);
    const wb = XLSX.read(xlsxBytes, { type: 'array' });
    expect(wb.SheetNames).toEqual([
      'Executive Summary',
      'Winners & Teams',
      'Round & Match Matrix',
      'Item Analysis',
      'Full Audit Ledger',
      'Exceptions & Overrides',
    ]);

    // Verify UTF-8 BOM CSV (0xEF, 0xBB, 0xBF)
    const csvBytes = buildAuditCsvBytes(bundle.auditEvents);
    expect(csvBytes[0]).toBe(0xef);
    expect(csvBytes[1]).toBe(0xbb);
    expect(csvBytes[2]).toBe(0xbf);
    const csvText = new TextDecoder('utf-8', { ignoreBOM: true }).decode(csvBytes);
    expect(csvText).toContain('SCORE_UNDONE');
  });
});
