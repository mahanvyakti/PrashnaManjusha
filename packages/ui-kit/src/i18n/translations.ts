import type { LanguageCode, LocalizedText } from '@quiz/contracts';

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'] as const;
const LATIN_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/**
 * Formats numbers or numeric strings into either Latin (0-9) or Devanagari (०-९) numerals
 * per quiz typography preference (FR-U-008).
 */
export function formatNumerals(value: number | string, useDevanagari: boolean): string {
  const str = String(value);
  if (!useDevanagari) {
    return str.replace(/[०-९]/g, (ch) => {
      const idx = DEVANAGARI_DIGITS.indexOf(ch as any);
      return idx >= 0 ? LATIN_DIGITS[idx] : ch;
    });
  }
  return str.replace(/[0-9]/g, (ch) => {
    const idx = Number(ch);
    return DEVANAGARI_DIGITS[idx] ?? ch;
  });
}

/**
 * Formats Signed Half-Points (e.g. 25 -> "12.5", 20 -> "10") with optional Devanagari numerals.
 */
export function formatScoreHalfPoints(halfPoints: number, useDevanagari = false): string {
  const isNeg = halfPoints < 0;
  const abs = Math.abs(halfPoints);
  const whole = Math.floor(abs / 2);
  const rem = abs % 2;
  const raw = `${isNeg ? '-' : ''}${whole}${rem === 1 ? '.5' : ''}`;
  return formatNumerals(raw, useDevanagari);
}

/**
 * Resolves a LocalizedText object using the primary language with fallback order mr -> hi -> en.
 */
export function resolveLocalizedText(
  text: LocalizedText | undefined | null,
  lang: LanguageCode = 'mr',
  secondaryLang?: LanguageCode
): { primary: string; secondary?: string } {
  if (!text) return { primary: '' };
  const clean = (v?: string) => (v && v.trim().length > 0 ? v : undefined);
  const primary =
    clean(text[lang]) ?? clean(text.mr) ?? clean(text.hi) ?? clean(text.en) ?? '';
  const secondaryVal = secondaryLang && secondaryLang !== lang ? clean(text[secondaryLang]) : undefined;
  const secondary = secondaryVal && secondaryVal !== primary ? secondaryVal : undefined;
  return { primary, secondary };
}

export interface UIStringDictionary {
  appName: string;
  practiceModeWatermark: string;
  statusSelected: string;
  statusLocked: string;
  statusCorrect: string;
  statusWrong: string;
  roundLabel: string;
  subroundLabel: string;
  subroundRulesLabel: string;
  noPassLabel: string;
  buzzerSubroundLabel: string;
  passBounceLabel: string;
  tieBreakerRowLabel: string;
  matchRoadmapLabel: string;
  questionLabel: string;
  activeTeamLabel: string;
  passedToTeamLabel: string;
  timerRemainingLabel: string;
  leaderboardTitle: string;
  roundSummaryTitle: string;
  eliminationTitle: string;
  advancingTeamsLabel: string;
  eliminatedTeamsLabel: string;
  finalPodiumTitle: string;
  spoilerGuardHoldMessage: string;
  holdBlankMessage: string;
  pausedBannerMessage: string;
  recoveryWaitMessage: string;
  wagerCollectionTitle: string;
  rapidFireBanner: string;
  teamDrawTitle: string;
  stageSeatingTitle: string;
  rulesTitle: string;
  quizRulesLabel: string;
  roundRulesLabel: string;
  matchRulesLabel: string;
  stageScreenLabel: string;
  quizmasterLabel: string;
  tableLabel: string;
  audienceAreaLabel: string;
  noRulesConfiguredLabel: string;
  revealHintButton: string;
  revealTileButton: string;
  revealLetterButton: string;
  lockOptionButton: string;
  revealAndScoreButton: string;
  passBounceButton: string;
  undoLastActionButton: string;
}

export const UI_TRANSLATIONS: Record<LanguageCode, UIStringDictionary> = {
  mr: {
    appName: 'प्रश्नमंजुषा',
    practiceModeWatermark: 'सराव मोड — अधिकृत निकाल नाही',
    statusSelected: '◆ निवडलेले',
    statusLocked: '🔒 लॉक केलेले',
    statusCorrect: '✔ बरोबर',
    statusWrong: '✖ चूक',
    roundLabel: 'फेरी',
    subroundLabel: 'उपफेरी',
    subroundRulesLabel: 'उपफेरीचे नियम',
    noPassLabel: 'पास नाही',
    buzzerSubroundLabel: '⚡ बझर राउंड',
    passBounceLabel: 'पास / बाउन्स',
    tieBreakerRowLabel: '⚖ टाय-ब्रेकर',
    matchRoadmapLabel: 'सामन्यातील उपफेऱ्यांचा क्रम',
    questionLabel: 'प्रश्न',
    activeTeamLabel: 'सक्रिय संघ',
    passedToTeamLabel: 'पास केलेला संघ',
    timerRemainingLabel: 'वेळ बाकी',
    leaderboardTitle: 'गुणफलक',
    roundSummaryTitle: 'फेरीचा गोषवारा',
    eliminationTitle: 'पुढील फेरीसाठी पात्र संघ',
    advancingTeamsLabel: 'पात्र संघ',
    eliminatedTeamsLabel: 'स्पर्धेतून बाहेर',
    finalPodiumTitle: 'अंतिम विजेते',
    spoilerGuardHoldMessage: 'कृपया प्रतीक्षा करा — संचालक पुढील प्रश्नाची तयारी करत आहेत',
    holdBlankMessage: 'प्रश्नमंजुषा लवकरच सुरू होईल',
    pausedBannerMessage: 'स्पर्धा तात्पुरती थांबवली आहे',
    recoveryWaitMessage: 'सिस्टम पूर्ववत होत आहे — कृपया प्रतीक्षा करा',
    wagerCollectionTitle: 'बाजीचे गुण नोंदणी',
    rapidFireBanner: 'जलद फेरी',
    teamDrawTitle: 'संघ निवड व मंच बैठक व्यवस्था',
    stageSeatingTitle: 'मंच बैठक व्यवस्था (सभागृह आराखडा)',
    rulesTitle: 'नियम व अटी',
    quizRulesLabel: 'स्पर्धेचे नियम',
    roundRulesLabel: 'फेरीचे नियम',
    matchRulesLabel: 'सामन्याचे नियम',
    stageScreenLabel: 'मुख्य प्रोजेक्टर पडदा',
    quizmasterLabel: 'संचालक मंच',
    tableLabel: 'टेबल',
    audienceAreaLabel: 'प्रेक्षक सभागृह',
    noRulesConfiguredLabel: 'या विभागासाठी नियम अद्याप नोंदवलेले नाहीत.',
    revealHintButton: 'पुढील हिंट दाखवा',
    revealTileButton: 'पुढील टाइल उघडा',
    revealLetterButton: 'पुढील अक्षर दाखवा',
    lockOptionButton: 'पर्याय लॉक करा',
    revealAndScoreButton: 'उत्तर दाखवा आणि गुण द्या',
    passBounceButton: 'पुढील संघाकडे पास करा',
    undoLastActionButton: 'मागील कृती रद्द करा',
  },
  hi: {
    appName: 'प्रश्नमंजुषा',
    practiceModeWatermark: 'अभ्यास मोड — आधिकारिक परिणाम नहीं',
    statusSelected: '◆ चयनित',
    statusLocked: '🔒 लॉक किया गया',
    statusCorrect: '✔ सही',
    statusWrong: '✖ गलत',
    roundLabel: 'राउंड',
    subroundLabel: 'उप-राउंड',
    subroundRulesLabel: 'उप-राउंड नियम',
    noPassLabel: 'पास नहीं',
    buzzerSubroundLabel: '⚡ बज़र राउंड',
    passBounceLabel: 'पास / बाउंस',
    tieBreakerRowLabel: '⚖ टाई-ब्रेकर',
    matchRoadmapLabel: 'मैच के उप-राउंड का क्रम',
    questionLabel: 'प्रश्न',
    activeTeamLabel: 'सक्रिय टीम',
    passedToTeamLabel: 'पास की गई टीम',
    timerRemainingLabel: 'शेष समय',
    leaderboardTitle: 'अंक तालिका',
    roundSummaryTitle: 'राउंड सारांश',
    eliminationTitle: 'अगले राउंड के लिए चयनित टीमें',
    advancingTeamsLabel: 'चयनित टीमें',
    eliminatedTeamsLabel: 'बाहर हुई टीमें',
    finalPodiumTitle: 'अंतिम विजेता',
    spoilerGuardHoldMessage: 'कृपया प्रतीक्षा करें — संचालक अगले प्रश्न की तैयारी कर रहे हैं',
    holdBlankMessage: 'प्रश्नोत्तरी शीघ्र शुरू होगी',
    pausedBannerMessage: 'प्रतियोगिता अस्थायी रूप से रुकी हुई है',
    recoveryWaitMessage: 'सिस्टम पुनर्प्राप्त हो रहा है — कृपया प्रतीक्षा करें',
    wagerCollectionTitle: 'दांव अंक संग्रह',
    rapidFireBanner: 'रैपिड फायर राउंड',
    teamDrawTitle: 'टीम ड्रॉ एवं मंच बैठक व्यवस्था',
    stageSeatingTitle: 'मंच बैठक व्यवस्था (सभागार मानचित्र)',
    rulesTitle: 'नियम एवं दिशानिर्देश',
    quizRulesLabel: 'प्रतियोगिता के नियम',
    roundRulesLabel: 'राउंड के नियम',
    matchRulesLabel: 'मैच के नियम',
    stageScreenLabel: 'मुख्य प्रोजेक्टर स्क्रीन',
    quizmasterLabel: 'संचालक पोडियम',
    tableLabel: 'टेबल',
    audienceAreaLabel: 'दर्शक दीर्घा',
    noRulesConfiguredLabel: 'इस अनुभाग के लिए नियम अभी नहीं जोड़े गए हैं।',
    revealHintButton: 'अगला संकेत दिखाएं',
    revealTileButton: 'अगली टाइल खोलें',
    revealLetterButton: 'अगला अक्षर दिखाएं',
    lockOptionButton: 'विकल्प लॉक करें',
    revealAndScoreButton: 'उत्तर दिखाएं और अंक दें',
    passBounceButton: 'अगली टीम को पास करें',
    undoLastActionButton: 'पिछली क्रिया पूर्ववत करें',
  },
  en: {
    appName: 'PrashnaManjusha',
    practiceModeWatermark: 'PRACTICE MODE — NOT AN OFFICIAL RESULT',
    statusSelected: '◆ SELECTED',
    statusLocked: '🔒 LOCKED',
    statusCorrect: '✔ CORRECT',
    statusWrong: '✖ WRONG',
    roundLabel: 'Round',
    subroundLabel: 'Subround',
    subroundRulesLabel: 'Subround Rules',
    noPassLabel: 'No Pass',
    buzzerSubroundLabel: '⚡ Buzzer',
    passBounceLabel: 'Pass / Bounce',
    tieBreakerRowLabel: '⚖ Tie-Breaker',
    matchRoadmapLabel: 'Match Subround Roadmap',
    questionLabel: 'Question',
    activeTeamLabel: 'Active Team',
    passedToTeamLabel: 'Passed To',
    timerRemainingLabel: 'Time Left',
    leaderboardTitle: 'Leaderboard',
    roundSummaryTitle: 'Round Summary',
    eliminationTitle: 'Elimination & Qualification Results',
    advancingTeamsLabel: 'Advancing Teams',
    eliminatedTeamsLabel: 'Eliminated Teams',
    finalPodiumTitle: 'Final Podium — Champions',
    spoilerGuardHoldMessage: 'Stand By — Conductor is preparing the stage',
    holdBlankMessage: 'Quiz Presentation Standby',
    pausedBannerMessage: 'QUIZ PAUSED',
    recoveryWaitMessage: 'System Recovering — Please Stand By',
    wagerCollectionTitle: 'Wager Stake Collection',
    rapidFireBanner: 'Rapid Fire Burst',
    teamDrawTitle: 'Team Draw & Stage Seating Assignment',
    stageSeatingTitle: 'Auditorium Stage Seating Layout',
    rulesTitle: 'Rules & Regulations',
    quizRulesLabel: 'Quiz Rules',
    roundRulesLabel: 'Round Rules',
    matchRulesLabel: 'Match Rules',
    stageScreenLabel: 'MAIN PROJECTOR SCREEN',
    quizmasterLabel: 'Quizmaster Podium',
    tableLabel: 'Table',
    audienceAreaLabel: 'AUDIENCE SEATING GALLERY',
    noRulesConfiguredLabel: 'No rules configured for this section yet.',
    revealHintButton: 'Reveal Next Clue',
    revealTileButton: 'Reveal Next Tile',
    revealLetterButton: 'Reveal Next Letter',
    lockOptionButton: 'Lock Option',
    revealAndScoreButton: 'Reveal Answer & Score',
    passBounceButton: 'Pass / Bounce',
    undoLastActionButton: 'Undo Last Action',
  },
};
