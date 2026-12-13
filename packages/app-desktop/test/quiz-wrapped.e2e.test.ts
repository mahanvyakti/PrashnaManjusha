import { describe, expect, it } from 'vitest';
import type { QuestionRecord, TeamRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from '../src/renderer/views/QuizzesHubView';
import { computeQuizWrapped, WRAPPED_PERSONAS } from '../src/domain/WrappedAnalyticsEngine';
import { WRAPPED_DIMENSIONS, WRAPPED_THEMES } from '../src/domain/WrappedPosterRenderer';

function makeTeam(id: string, name: string, school: string, students: string[]): TeamRecord {
  return {
    id,
    teamName: name,
    schoolName: school,
    seatingOrder: 1,
    status: 'ACTIVE',
    members: students.map((fullName, idx) => ({
      id: `${id}-m-${idx}`,
      fullName,
      classStandard: '9th',
      isCaptain: idx === 0,
    })),
  };
}

function makeQuestion(id: string, topic: string, difficulty: 'EASY' | 'MEDIUM' | 'HARD' = 'MEDIUM'): QuestionRecord {
  return {
    id,
    typeId: 'MCQ_SINGLE',
    difficulty,
    subjectTag: topic,
    tags: [topic],
    prompt: { mr: `प्रश्न ${id}`, hi: `प्रश्न ${id}`, en: `Question ${id}` },
    options: [
      { optionId: 'A', displayKey: 'A', label: { mr: 'अ', hi: 'अ', en: 'A' } },
      { optionId: 'B', displayKey: 'B', label: { mr: 'ब', hi: 'ब', en: 'B' } },
    ],
    secretPayload: { correctOptionIds: ['A'] },
    timerDurationSeconds: 30,
  };
}

describe('PrashnaManjusha Wrapped Analytics Engine & Poster Config (12 Quiz / 8 Team)', () => {
  const teams: TeamRecord[] = [
    makeTeam('t1', 'Shivneri', 'BVM Parbhani', ['Aarav Kulkarni', 'Riya Deshmukh']),
    makeTeam('t2', 'Raigad', 'Saraswati Vidyalaya', ['Omkar Joshi', 'Sneha Patil']),
    makeTeam('t3', 'Pratapgad', 'New English School', ['Pranav Shinde']),
  ];

  const questions: QuestionRecord[] = [
    makeQuestion('q1', 'Science', 'EASY'),
    makeQuestion('q2', 'History', 'MEDIUM'),
    makeQuestion('q3', 'Science', 'HARD'),
    makeQuestion('q4', 'Geography', 'MEDIUM'),
    makeQuestion('q5', 'Science', 'HARD'),
    makeQuestion('q6', 'Mathematics', 'EASY'),
  ];

  const richQuiz: StoredQuizRecord = {
    id: 'quiz-wrapped-1',
    title: 'BVM Inter-School Quiz 2026',
    organizationName: 'Bal Vidyamandir High School',
    year: 2026,
    venue: 'BVM Main Auditorium',
    quizType: 'LIVE',
    status: 'COMPLETED',
    teams,
    rounds: [
      {
        id: 'r1',
        index: 1,
        title: { mr: 'फेरी १', hi: 'दौर १', en: 'Round 1' },
        mode: 'PASS_BOUNCE',
        allocationMode: 'TURN_BASED',
        timerDurationSeconds: 30,
        scoringRule: {
          directCorrectHalfPoints: 20,
          directWrongHalfPoints: 0,
          passBounceCorrectHalfPoints: 10,
          passBounceWrongHalfPoints: 0,
          maxPasses: 2,
        },
        questionIds: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'],
      },
    ],
    questions,
    teamScores: { t1: 80, t2: 50, t3: 20 },
    attemptLog: [
      { questionId: 'q1', roundId: 'r1', teamId: 't1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 3.1 },
      { questionId: 'q2', roundId: 'r1', teamId: 't1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4.2 },
      { questionId: 'q3', roundId: 'r1', teamId: 't1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4.0 },
      { questionId: 'q4', roundId: 'r1', teamId: 't1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4.5 },
      { questionId: 'q5', roundId: 'r1', teamId: 't2', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 5.5 },
      { questionId: 'q6', roundId: 'r1', teamId: 't2', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 6.2 },
      { questionId: 'q2', roundId: 'r1', teamId: 't2', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 7.0 },
      { questionId: 'q3', roundId: 'r1', teamId: 't2', outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 6.0 },
      { questionId: 'q4', roundId: 'r1', teamId: 't3', outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 18.0 },
      { questionId: 'q5', roundId: 'r1', teamId: 't3', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 12.0 },
    ],
    updatedAtIso: '2026-12-10T11:00:00Z',
  };

  it('generates all 12 Quiz Wrapped cards with rich visualizations and executive highlights', () => {
    const res = computeQuizWrapped(richQuiz, questions, false);
    expect(res.quizCards).toHaveLength(12);
    expect(res.totalAttempts).toBe(10);
    expect(res.highlights.championName).toBe('Shivneri');
    expect(res.highlights.fastestTeamName).toBe('Shivneri');
    expect(res.highlights.topStealerName).toBe('Raigad');

    const podiumCard = res.quizCards.find((c) => c.kind === 'CHAMPIONS_PODIUM');
    expect(podiumCard?.podium?.[0].teamName).toBe('Shivneri');

    const accCard = res.quizCards.find((c) => c.kind === 'ACCURACY_AND_HEAT');
    expect(accCard?.donut?.primaryPct).toBe(80);
    expect(accCard?.sparkline?.points.length).toBeGreaterThan(0);

    const speedCard = res.quizCards.find((c) => c.kind === 'SPEED_DEMONS');
    expect(speedCard?.heroMetric).toContain('3.1');
    expect(speedCard?.histogram?.bars).toHaveLength(4);

    const stealCard = res.quizCards.find((c) => c.kind === 'STEAL_MASTERS');
    expect(stealCard?.headline.en).toContain('Raigad');

    const subjectCard = res.quizCards.find((c) => c.kind === 'SUBJECT_BATTLEFIELD');
    expect(subjectCard?.radar?.axes.length).toBeGreaterThanOrEqual(3);

    const awardsCard = res.quizCards.find((c) => c.kind === 'SUPERLATIVE_AWARDS');
    expect(awardsCard?.awards).toHaveLength(6);

    const castCard = res.quizCards.find((c) => c.kind === 'TEAM_ARCHETYPES_GALLERY');
    expect(castCard?.archetypeCast?.length).toBe(3);
  });

  it('generates 8 cards per team with 5-axis Radar, Momentum Wave, and distinct Persona Archetypes', () => {
    const res = computeQuizWrapped(richQuiz, questions, false);
    expect(res.teamBundles).toHaveLength(3);

    const shivneri = res.teamBundles[0];
    expect(shivneri.rank).toBe(1);
    expect(shivneri.cards).toHaveLength(8);
    expect(shivneri.accuracyPct).toBe(100);
    expect(shivneri.bestStreak).toBe(4);
    expect(shivneri.persona.id).toBe('LIGHTNING_STRIKER');

    const radarCard = shivneri.cards.find((c) => c.kind === 'TEAM_RADAR_SKILLS');
    expect(radarCard?.radar?.axes).toHaveLength(5);

    const momentumCard = shivneri.cards.find((c) => c.kind === 'TEAM_MOMENTUM');
    expect(momentumCard?.sparkline?.points.length).toBe(4);
    expect(momentumCard?.streakOrbs?.length).toBe(4);

    const raigad = res.teamBundles[1];
    expect(raigad.rank).toBe(2);
    expect(raigad.passSteals).toBe(3);
    expect(raigad.persona.id).toBe('BOUNCE_PREDATOR');

    for (const p of Object.values(WRAPPED_PERSONAS)) {
      expect((p.title.mr || '').length).toBeGreaterThan(0);
      expect((p.title.hi || '').length).toBeGreaterThan(0);
      expect((p.title.en || '').length).toBeGreaterThan(0);
      expect(p.traits.length).toBe(3);
    }
  });

  it('handles 0-attempt draft quizzes gracefully without NaN or crashes', () => {
    const emptyQuiz: StoredQuizRecord = {
      ...richQuiz,
      id: 'quiz-empty',
      status: 'OPEN',
      teamScores: { t1: 0, t2: 0, t3: 0 },
      attemptLog: [],
    };
    const res = computeQuizWrapped(emptyQuiz, questions, false);
    expect(res.quizCards).toHaveLength(12);
    expect(res.teamBundles).toHaveLength(3);
    for (const c of res.quizCards) {
      expect(c.headline.en || '').not.toContain('NaN');
      expect(c.subheadline.en || '').not.toContain('NaN');
    }
    for (const tb of res.teamBundles) {
      expect(tb.accuracyPct).toBeNull();
      expect(tb.avgSpeedSec).toBeNull();
      expect(tb.cards).toHaveLength(8);
    }
  });

  it('exposes all 3 high-DPI poster dimensions and 7 editorial themes', () => {
    expect(WRAPPED_DIMENSIONS.STORY_9_16).toMatchObject({ width: 1080, height: 1920 });
    expect(WRAPPED_DIMENSIONS.SQUARE_1_1).toMatchObject({ width: 1080, height: 1080 });
    expect(WRAPPED_DIMENSIONS.SLIDE_16_9).toMatchObject({ width: 1920, height: 1080 });
    expect(Object.keys(WRAPPED_THEMES)).toHaveLength(7);
  });
});
