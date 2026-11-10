import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { SqliteEventStore } from '@quiz/storage';
import {
  PreFlightValidator,
  AnalyticsService,
  createBuiltInDemoQuizSeed,
  AppShell,
} from '../src/index';

describe('[PHASE 6 DESKTOP E2E] Pre-Flight Readiness Check, Multi-Year Analytics (Practice Exclusion) & 17-Type Demo Quiz Seed', () => {
  it('validates built-in 17-question-type trilingual Demo Quiz seed and blocks invalid Pre-Flight configurations (AC-06, FR-G-002)', () => {
    const demo = createBuiltInDemoQuizSeed();
    expect(demo.questions).toHaveLength(17);

    const questionsById = Object.fromEntries(demo.questions.map((q) => [q.id, q]));
    const validator = new PreFlightValidator();

    // 1. Valid demo quiz passes Pre-Flight with 0 blockers
    const reportOk = validator.validateQuizReadiness({
      teams: demo.teams,
      rounds: demo.rounds,
      questionsById,
      externalDisplayConnected: true,
      usbBackupConfigured: true,
      paperFallbackExported: true,
    });
    expect(reportOk.canGoLive).toBe(true);
    expect(reportOk.blockers).toHaveLength(0);

    // 2. Fewer than 2 checked-in teams + invalid elimination keepTopN blocks Go Live (AC-06)
    const reportBlocked = validator.validateQuizReadiness({
      teams: [demo.teams[0]],
      rounds: [
        {
          ...demo.rounds[0],
          isEliminationRound: true,
          keepTopN: 4,
          questionIds: [],
        },
      ],
      questionsById,
      externalDisplayConnected: false,
      usbBackupConfigured: false,
      paperFallbackExported: false,
    });
    expect(reportBlocked.canGoLive).toBe(false);
    expect(reportBlocked.blockers.map((b) => b.code)).toContain('ERR_PREFLIGHT_MIN_TEAMS');
    expect(reportBlocked.blockers.map((b) => b.code)).toContain('ERR_PREFLIGHT_EMPTY_ROUND');
    expect(reportBlocked.warnings.map((w) => w.code)).toContain('WARN_NO_EXTERNAL_PROJECTOR');
  });

  it('computes Multi-Year Analytics from LIVE quizzes while strictly excluding PRACTICE and DEMO quizzes (FR-AN-001, FR-PR-002)', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qpms-analytics-'));
    const store = new SqliteEventStore({ dbPath: path.join(tempDir, 'analytics.sqlite') });
    store.initializeSchema();

    // 1. Live quiz with 1 correct attempt (+20 half-points)
    store.beginLiveSession({
      quizId: 'quiz-live-2026',
      eventName: 'Official District Quiz',
      quizType: 'LIVE',
    });
    store.appendCommittedEvent({
      quizId: 'quiz-live-2026',
      seq: 1,
      eventId: 'evt-live-1',
      eventType: 'AttemptRevealedAndScored',
      commandId: 'cmd-live-1',
      actorRole: 'CONDUCTOR',
      actorName: 'Rajan',
      deviceId: 'HOST_LOCAL',
      questionId: 'q-101',
      payload: { quizQuestionId: 'q-101', teamId: 'T1', outcome: 'CORRECT', deltaHalfPoints: 20 },
      summary: { en: 'Scored +10 pts in live quiz' },
    });

    // 2. Practice quiz with +100 half-points (MUST be excluded from analytics per FR-PR-002)
    store.beginLiveSession({
      quizId: 'quiz-practice-2026',
      eventName: 'Dry Run Practice',
      quizType: 'PRACTICE',
    });
    store.appendCommittedEvent({
      quizId: 'quiz-practice-2026',
      seq: 1,
      eventId: 'evt-prac-1',
      eventType: 'AttemptRevealedAndScored',
      commandId: 'cmd-prac-1',
      actorRole: 'CONDUCTOR',
      actorName: 'Rajan',
      deviceId: 'HOST_LOCAL',
      questionId: 'q-101',
      payload: { quizQuestionId: 'q-101', teamId: 'T1', outcome: 'WRONG', deltaHalfPoints: 100 },
      summary: { en: 'Practice score' },
    });

    const analytics = new AnalyticsService({ eventStore: store });
    const summary = analytics.computeMultiYearSummary();

    expect(summary.includedLiveQuizCount).toBe(1);
    expect(summary.excludedPracticeOrDemoQuizCount).toBe(1);
    expect(summary.totalPointsAwardedHalfPoints).toBe(20);
    expect(summary.questionAccuracyByQuestionId['q-101'].empiricalAccuracyPercent).toBe(100);

    // Practice quiz can be hard-deleted cleanly (FR-PR-002)
    store.deletePracticeQuiz('quiz-practice-2026');
    expect(store.getEventsForQuiz('quiz-practice-2026')).toHaveLength(0);

    store.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('renders AppShell in Guided and Live Conductor modes with Mini-Projector Mirror', () => {
    const html = renderToStaticMarkup(
      <AppShell
        mode="GUIDED"
        activeTab="LIVE_CONDUCTOR"
        language="mr"
        usbSyncStatus="SYNCED"
        lanClientCount={2}
        conductorProjection={{
          quizId: 'demo-1',
          seq: 1,
          screenMode: 'WELCOME',
          isPracticeMode: true,
          timerStatus: 'IDLE',
          timerRemainingMs: 30_000,
          leaderboard: [],
          legalActions: ['SHOW_QUESTION'],
        } as any}
      />
    );
    expect(html).toContain('Guided Step-by-Step Mode');
    expect(html).toContain('live-mini-projector-mirror');
    expect(html).toContain('LAN Devices Connected: 2');
  });
});
