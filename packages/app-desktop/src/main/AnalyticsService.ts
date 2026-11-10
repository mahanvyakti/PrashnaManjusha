import type { SqliteEventStore } from '@quiz/storage';

export interface QuestionAccuracyStat {
  questionId: string;
  totalAttempts: number;
  correctAttempts: number;
  empiricalAccuracyPercent: number;
  recommendedDifficulty: 'EASY' | 'MEDIUM' | 'HARD';
}

export interface MultiYearAnalyticsSummary {
  includedLiveQuizCount: number;
  excludedPracticeOrDemoQuizCount: number;
  questionAccuracyByQuestionId: Record<string, QuestionAccuracyStat>;
  totalPointsAwardedHalfPoints: number;
}

export class AnalyticsService {
  private readonly eventStore: SqliteEventStore;

  constructor(options: { eventStore: SqliteEventStore }) {
    this.eventStore = options.eventStore;
  }

  /**
   * Computes empirical question difficulty calibration and multi-year analytics
   * across LIVE quizzes while strictly excluding PRACTICE and DEMO runs (FR-AN-001, FR-PR-002).
   */
  public computeMultiYearSummary(): MultiYearAnalyticsSummary {
    const db = this.eventStore.getRawDatabase();
    const quizRows = db
      .prepare(`SELECT id, quiz_type FROM quizzes`)
      .all() as Array<{ id: string; quiz_type: string }>;

    const liveQuizIds: string[] = [];
    let excludedCount = 0;

    for (const q of quizRows) {
      if (q.quiz_type === 'LIVE') {
        liveQuizIds.push(q.id);
      } else {
        excludedCount += 1;
      }
    }

    const questionStats = new Map<string, { total: number; correct: number }>();
    let totalPointsAwardedHalfPoints = 0;

    for (const quizId of liveQuizIds) {
      const events = this.eventStore.getEventsForQuiz(quizId, 0);
      for (const evt of events) {
        if (evt.eventType === 'AttemptRevealedAndScored') {
          const qId = String(evt.payload.quizQuestionId ?? evt.correlationQuestionId ?? 'unknown');
          const outcome = String(evt.payload.outcome ?? '');
          const delta = Number(evt.payload.deltaHalfPoints ?? 0);

          totalPointsAwardedHalfPoints += delta;
          const entry = questionStats.get(qId) ?? { total: 0, correct: 0 };
          entry.total += 1;
          if (outcome === 'CORRECT') {
            entry.correct += 1;
          }
          questionStats.set(qId, entry);
        }
      }
    }

    const questionAccuracyByQuestionId: Record<string, QuestionAccuracyStat> = {};
    for (const [questionId, stat] of questionStats.entries()) {
      const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
      const recommendedDifficulty: 'EASY' | 'MEDIUM' | 'HARD' =
        pct >= 75 ? 'EASY' : pct >= 35 ? 'MEDIUM' : 'HARD';

      questionAccuracyByQuestionId[questionId] = {
        questionId,
        totalAttempts: stat.total,
        correctAttempts: stat.correct,
        empiricalAccuracyPercent: pct,
        recommendedDifficulty,
      };
    }

    return {
      includedLiveQuizCount: liveQuizIds.length,
      excludedPracticeOrDemoQuizCount: excludedCount,
      questionAccuracyByQuestionId,
      totalPointsAwardedHalfPoints,
    };
  }
}
