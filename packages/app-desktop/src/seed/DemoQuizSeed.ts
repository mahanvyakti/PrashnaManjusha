import {
  QUESTION_TYPE_IDS,
  type QuestionRecord,
  type RoundConfig,
  type TeamRecord,
} from '@quiz/contracts';

export interface DemoQuizPackage {
  quizId: string;
  quizName: string;
  teams: TeamRecord[];
  questions: QuestionRecord[];
  rounds: RoundConfig[];
}

/**
 * Generates the built-in 3-Language (Marathi, Hindi, English) Demo Quiz seed
 * containing all 17 First-Class Question Types (FR-G-002).
 */
export function createBuiltInDemoQuizSeed(): DemoQuizPackage {
  const nowIso = '2026-01-01T00:00:00.000Z';

  const teams: TeamRecord[] = [
    {
      id: 'DEMO_T1',
      teamName: 'शिवनेरी (Shivneri)',
      schoolName: 'जिल्हा परिषद प्रशाला, परभणी',
      tableBadge: 'Table 1',
      seatingOrder: 1,
      checkedIn: true,
      members: [
        { id: 'dm-1', fullName: 'ओंकार देशमुख (Omkar Deshmukh)', isCaptain: true },
        { id: 'dm-2', fullName: 'सानिका कुलकर्णी (Sanika Kulkarni)' },
      ],
    },
    {
      id: 'DEMO_T2',
      teamName: 'रायगड (Raigad)',
      schoolName: 'महाराष्ट्र विद्या मंदिर, पुणे',
      tableBadge: 'Table 2',
      seatingOrder: 2,
      checkedIn: true,
      members: [
        { id: 'dm-3', fullName: 'आदित्य पाटील (Aditya Patil)', isCaptain: true },
        { id: 'dm-4', fullName: 'गौरी जोशी (Gauri Joshi)' },
      ],
    },
    {
      id: 'DEMO_T3',
      teamName: 'प्रतापगड (Pratapgad)',
      schoolName: 'सरस्वती विद्यालय, नाशिक',
      tableBadge: 'Table 3',
      seatingOrder: 3,
      checkedIn: true,
      members: [{ id: 'dm-5', fullName: 'रोहन शिंदे (Rohan Shinde)', isCaptain: true }],
    },
    {
      id: 'DEMO_T4',
      teamName: 'सिंहगड (Sinhagad)',
      schoolName: 'ज्ञानप्रबोधिनी प्रशाला, कोल्हापूर',
      tableBadge: 'Table 4',
      seatingOrder: 4,
      checkedIn: true,
      members: [{ id: 'dm-6', fullName: 'तन्वी चव्हाण (Tanvi Chavan)', isCaptain: true }],
    },
  ];

  const questions: QuestionRecord[] = QUESTION_TYPE_IDS.map((typeId, index) => {
    const qNum = index + 1;
    return {
      id: `demo-q-${qNum}-${typeId}`,
      typeId,
      prompt: {
        mr: `[डेमो प्रश्न ${qNum} - ${typeId}] महाराष्ट्रातील ऐतिहासिक व वैज्ञानिक वारसा प्रश्न क्रमांक ${qNum}?`,
        hi: `[डेमो प्रश्न ${qNum} - ${typeId}] महाराष्ट्र की ऐतिहासिक एवं वैज्ञानिक विरासत प्रश्न संख्या ${qNum}?`,
        en: `[Demo Question ${qNum} - ${typeId}] Sample trilingual competition question #${qNum}?`,
      },
      subjectTag: 'General Knowledge',
      difficulty: qNum % 3 === 0 ? 'HARD' : qNum % 2 === 0 ? 'MEDIUM' : 'EASY',
      tags: ['demo', typeId.toLowerCase()],
      options: [
        {
          optionId: 'A',
          displayKey: 'A',
          label: { mr: 'पर्याय अ (मुंबई)', hi: 'विकल्प ए (मुंबई)', en: 'Option A (Mumbai)' },
        },
        {
          optionId: 'B',
          displayKey: 'B',
          label: { mr: 'पर्याय ब (पुणे)', hi: 'विकल्प बी (पुणे)', en: 'Option B (Pune)' },
        },
        {
          optionId: 'C',
          displayKey: 'C',
          label: { mr: 'पर्याय क (नागपूर)', hi: 'विकल्प सी (नागपुर)', en: 'Option C (Nagpur)' },
        },
        {
          optionId: 'D',
          displayKey: 'D',
          label: { mr: 'पर्याय ड (नाशिक)', hi: 'विकल्प डी (नासिक)', en: 'Option D (Nashik)' },
        },
      ],
      clues:
        typeId === 'PROGRESSIVE_CLUE'
          ? [
              { mr: 'पहिले संकेत ( ३० गुण )', hi: 'पहला संकेत', en: 'First Clue (30 pts)' },
              { mr: 'दुसरे संकेत ( २० गुण )', hi: 'दूसरा संकेत', en: 'Second Clue (20 pts)' },
              { mr: 'तिसरे संकेत ( १० गुण )', hi: 'तीसरा संकेत', en: 'Third Clue (10 pts)' },
            ]
          : undefined,
      visualRevealConfig:
        typeId === 'PROGRESSIVE_VISUAL_REVEAL' ? { rows: 3, cols: 3 } : undefined,
      secretPayload: {
        correctOptionIds: typeId === 'MULTI_SELECT' ? ['A', 'B'] : ['A'],
        acceptedTexts: ['मुंबई', 'Mumbai', 'महाराष्ट्र'],
        numericTarget: 1960,
        numericTolerance: 0,
        correctSequenceIds: ['A', 'B', 'C', 'D'],
        correctMatchMap: { L1: 'R1', L2: 'R2' },
        hotspotBox: { xMin: 10, yMin: 10, xMax: 50, yMax: 50 },
        cluePointScheduleHalfPoints: [60, 40, 20],
        wagerBounds: { minStakeHalfPoints: 10, maxStakeHalfPoints: 40 },
        wordAnswerText: 'महाराष्ट्र',
        officialAnswerDisplay: {
          mr: 'पर्याय अ — मुंबई (महाराष्ट्र)',
          hi: 'विकल्प ए — मुंबई (महाराष्ट्र)',
          en: 'Option A — Mumbai (Maharashtra)',
        },
        hostNotes: {
          mr: 'संचालक टीप: १ मे १९६० रोजी महाराष्ट्र राज्याची स्थापना झाली.',
          hi: 'संचालक टिप्पणी: 1 मई 1960 को महाराष्ट्र राज्य की स्थापना हुई।',
          en: 'Conductor Note: Maharashtra state was formed on 1 May 1960.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
  });

  const rounds: RoundConfig[] = [
    {
      id: 'DEMO_R1',
      index: 1,
      title: {
        mr: 'फेरी १: बहुपर्यायी व दृकश्राव्य फेरी',
        hi: 'राउंड १: बहुविकल्पीय एवं दृश्य-श्रव्य राउंड',
        en: 'Round 1: Standard & Multimedia Showcase',
      },
      mode: 'PASS_BOUNCE',
      allocationMode: 'TURN_BASED',
      isEliminationRound: false,
      shuffleOptions: false,
      questionIds: questions.slice(0, 14).map((q) => q.id),
      scoringRule: {
        directCorrectHalfPoints: 20,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 10,
        passBounceWrongHalfPoints: 0,
        maxPasses: 3,
      },
      timerDurationSeconds: 30,
    },
    {
      id: 'DEMO_R2',
      index: 2,
      title: {
        mr: 'फेरी २: जलद फेरी, बाजी व शब्द ओळखा',
        hi: 'राउंड २: रैपिड फायर, दांव एवं शब्द पहचान',
        en: 'Round 2: Rapid-Fire, Wager & Word Reveal Finale',
      },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      isEliminationRound: false,
      shuffleOptions: false,
      questionIds: questions.slice(14).map((q) => q.id),
      scoringRule: {
        directCorrectHalfPoints: 20,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 10,
        passBounceWrongHalfPoints: 0,
        maxPasses: 0,
      },
      timerDurationSeconds: 60,
    },
  ];

  return {
    quizId: 'demo-quiz-17-types',
    quizName: 'सराव प्रश्नमंजुषा — १७ प्रश्न प्रकार (Built-In Demo Quiz)',
    teams,
    questions,
    rounds,
  };
}
