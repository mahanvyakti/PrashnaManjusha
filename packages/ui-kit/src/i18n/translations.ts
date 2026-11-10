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
  const primary =
    text[lang] ?? text.mr ?? text.hi ?? text.en ?? '';
  const secondary =
    secondaryLang && secondaryLang !== lang && text[secondaryLang]
      ? text[secondaryLang]
      : undefined;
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
    appName: 'प्रश्नमंजुषा (PrashnaManjusha)',
    practiceModeWatermark: 'सराव मोड — अधिकृत निकाल नाही (PRACTICE MODE)',
    statusSelected: '◆ निवडलेले (SELECTED)',
    statusLocked: '🔒 लॉक केलेले (LOCKED)',
    statusCorrect: '✔ बरोबर (CORRECT)',
    statusWrong: '✖ चूक (WRONG)',
    roundLabel: 'फेरी',
    questionLabel: 'प्रश्न',
    activeTeamLabel: 'सक्रिय संघ',
    passedToTeamLabel: 'पास केलेला संघ',
    timerRemainingLabel: 'वेळ बाकी',
    leaderboardTitle: 'गुणफलक (Leaderboard)',
    roundSummaryTitle: 'फेरीचा गोषवारा',
    eliminationTitle: 'पुढील फेरीसाठी पात्र संघ',
    advancingTeamsLabel: 'पात्र संघ (Advancing)',
    eliminatedTeamsLabel: 'स्पर्धेतून बाहेर (Eliminated)',
    finalPodiumTitle: 'अंतिम विजेते (Final Podium)',
    spoilerGuardHoldMessage: 'कृपया प्रतीक्षा करा — संचालक पुढील प्रश्नाची तयारी करत आहेत',
    holdBlankMessage: 'प्रश्नमंजुषा लवकरच सुरू होईल',
    pausedBannerMessage: 'स्पर्धा तात्पुरती थांबवली आहे (PAUSED)',
    recoveryWaitMessage: 'सिस्टम पूर्ववत होत आहे — कृपया प्रतीक्षा करा',
    wagerCollectionTitle: 'बाजीचे गुण नोंदणी (Wager Collection)',
    rapidFireBanner: 'जलद फेरी (Rapid Fire)',
    revealHintButton: 'पुढील हिंट दाखवा',
    revealTileButton: 'पुढील टाइल उघडा',
    revealLetterButton: 'पुढील अक्षर दाखवा',
    lockOptionButton: 'पर्याय लॉक करा',
    revealAndScoreButton: 'उत्तर दाखवा आणि गुण द्या',
    passBounceButton: 'पुढील संघाकडे पास करा',
    undoLastActionButton: 'मागील कृती रद्द करा (Undo)',
  },
  hi: {
    appName: 'प्रश्नमंजुषा (PrashnaManjusha)',
    practiceModeWatermark: 'अभ्यास मोड — आधिकारिक परिणाम नहीं (PRACTICE MODE)',
    statusSelected: '◆ चयनित (SELECTED)',
    statusLocked: '🔒 लॉक किया गया (LOCKED)',
    statusCorrect: '✔ सही (CORRECT)',
    statusWrong: '✖ गलत (WRONG)',
    roundLabel: 'राउंड',
    questionLabel: 'प्रश्न',
    activeTeamLabel: 'सक्रिय टीम',
    passedToTeamLabel: 'पास की गई टीम',
    timerRemainingLabel: 'शेष समय',
    leaderboardTitle: 'अंक तालिका (Leaderboard)',
    roundSummaryTitle: 'राउंड सारांश',
    eliminationTitle: 'अगले राउंड के लिए चयनित टीमें',
    advancingTeamsLabel: 'चयनित टीमें (Advancing)',
    eliminatedTeamsLabel: 'बाहर हुई टीमें (Eliminated)',
    finalPodiumTitle: 'अंतिम विजेता (Final Podium)',
    spoilerGuardHoldMessage: 'कृपया प्रतीक्षा करें — संचालक अगले प्रश्न की तैयारी कर रहे हैं',
    holdBlankMessage: 'प्रश्नोत्तरी शीघ्र शुरू होगी',
    pausedBannerMessage: 'प्रतियोगिता अस्थायी रूप से रुकी हुई है (PAUSED)',
    recoveryWaitMessage: 'सिस्टम पुनर्प्राप्त हो रहा है — कृपया प्रतीक्षा करें',
    wagerCollectionTitle: 'दांव अंक संग्रह (Wager Collection)',
    rapidFireBanner: 'रैपिड फायर राउंड (Rapid Fire)',
    revealHintButton: 'अगला संकेत दिखाएं',
    revealTileButton: 'अगली टाइल खोलें',
    revealLetterButton: 'अगला अक्षर दिखाएं',
    lockOptionButton: 'विकल्प लॉक करें',
    revealAndScoreButton: 'उत्तर दिखाएं और अंक दें',
    passBounceButton: 'अगली टीम को पास करें',
    undoLastActionButton: 'पिछली क्रिया पूर्ववत करें (Undo)',
  },
  en: {
    appName: 'PrashnaManjusha (प्रश्नमंजुषा)',
    practiceModeWatermark: 'PRACTICE MODE — NOT AN OFFICIAL RESULT',
    statusSelected: '◆ SELECTED',
    statusLocked: '🔒 LOCKED',
    statusCorrect: '✔ CORRECT',
    statusWrong: '✖ WRONG',
    roundLabel: 'Round',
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
    revealHintButton: 'Reveal Next Clue',
    revealTileButton: 'Reveal Next Tile',
    revealLetterButton: 'Reveal Next Letter',
    lockOptionButton: 'Lock Option',
    revealAndScoreButton: 'Reveal Answer & Score',
    passBounceButton: 'Pass / Bounce',
    undoLastActionButton: 'Undo Last Action',
  },
};
