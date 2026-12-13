import type { StageTemplateConfig } from '@quiz/contracts';

export const SCHOOL_CLASSIC_TEMPLATE: StageTemplateConfig = {
  id: 'tpl-school-classic',
  name: 'School Classic (Default)',
  isBuiltIn: true,
  visualPreset: 'SCHOOL_CLASSIC',
  backgroundHex: '#101216',
  surfaceHex: '#171a21',
  borderHex: '#2a303c',
  accentHex: '#c88c4b',
  textHex: '#f3f4f6',
  mutedTextHex: '#9ca3af',
  optionLockedHex: '#b47734',
  optionCorrectHex: '#1f8a52',
  optionWrongHex: '#c0392b',
  optionShape: 'ROUNDED',
  timerStyle: 'PILL',
  brandingPlacement: 'TOP_RIBBON',
  audioPack: 'CLASSIC',
  playQuestionDisplaySound: false,
  playRoundEndSound: false,
  playSuspenseBed: false,
};

export const KBC_CLASSIC_TEMPLATE: StageTemplateConfig = {
  id: 'tpl-kbc-classic',
  name: 'Kaun Banega Crorepati (KBC Studio)',
  isBuiltIn: true,
  visualPreset: 'KBC_CLASSIC',
  backgroundHex: '#15082e',
  surfaceHex: '#1f0d47',
  borderHex: '#d4af37',
  accentHex: '#f5c542',
  textHex: '#ffffff',
  mutedTextHex: '#d8c9f5',
  optionLockedHex: '#e59400',
  optionCorrectHex: '#16a34a',
  optionWrongHex: '#dc2626',
  optionShape: 'KBC_HEX',
  timerStyle: 'KBC_ARC',
  brandingPlacement: 'TOP_RIBBON',
  audioPack: 'KBC_DRAMATIC',
  playQuestionDisplaySound: true,
  playRoundEndSound: true,
  playSuspenseBed: true,
  timerLoopUrl: '/assets/kbc-audio/Phone%20a%20friend%20-%20Clock%20ticking.mp3',
  suspenseBedUrl: '/assets/kbc-audio/Suspense%201-4.mp3',
  customCueUrls: {
    round_intro: '/assets/kbc-audio/KBC%20Intro.mp3',
    question_display: '/assets/kbc-audio/Question.mp3',
    option_lock: '/assets/kbc-audio/Lock.mp3',
    correct_answer: '/assets/kbc-audio/Right%20answer.mp3',
    wrong_answer: '/assets/kbc-audio/Wrong%20Answer.mp3',
    time_up: '/assets/kbc-audio/Hooter.mp3',
    rapid_fire_start: '/assets/kbc-audio/Fastest%20Finger%20First.mp3',
    podium_fanfare: '/assets/kbc-audio/Winning%20song.mp3',
    round_end: '/assets/kbc-audio/Winning%20song.mp3',
    drumroll: '/assets/kbc-audio/Suspense%201-4.mp3',
    timer_tick: '/assets/kbc-audio/Phone%20a%20friend%20-%20Clock%20ticking.mp3',
  },
};

export const HERITAGE_TRIBUTE_TEMPLATE: StageTemplateConfig = {
  id: 'tpl-heritage-tribute',
  name: 'Heritage Tribute (Daylight Projector)',
  isBuiltIn: true,
  visualPreset: 'HERITAGE_TRIBUTE',
  backgroundHex: '#f8f5ee',
  surfaceHex: '#ffffff',
  borderHex: '#c4b59d',
  accentHex: '#8b4513',
  textHex: '#1c1917',
  mutedTextHex: '#57534e',
  optionLockedHex: '#b45309',
  optionCorrectHex: '#15803d',
  optionWrongHex: '#b91c1c',
  optionShape: 'SHARP',
  timerStyle: 'PILL',
  brandingPlacement: 'SIDE_RAIL',
  audioPack: 'CLASSIC',
  playQuestionDisplaySound: false,
  playRoundEndSound: true,
  playSuspenseBed: false,
};

export const BUILT_IN_STAGE_TEMPLATES: readonly StageTemplateConfig[] = [
  SCHOOL_CLASSIC_TEMPLATE,
  KBC_CLASSIC_TEMPLATE,
  HERITAGE_TRIBUTE_TEMPLATE,
];

export function resolveStageTemplate(
  templateId: string | undefined,
  customTemplates: StageTemplateConfig[] = []
): StageTemplateConfig {
  if (!templateId) return SCHOOL_CLASSIC_TEMPLATE;
  return (
    customTemplates.find((t) => t.id === templateId) ||
    BUILT_IN_STAGE_TEMPLATES.find((t) => t.id === templateId) ||
    SCHOOL_CLASSIC_TEMPLATE
  );
}
