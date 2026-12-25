export type LanguageCode = 'mr' | 'hi' | 'en';

export interface LocalizedText {
  mr?: string;
  hi?: string;
  en?: string;
}

export type RoleType = 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER' | 'AUDIENCE' | 'SYSTEM';

export type QuizType = 'LIVE' | 'PRACTICE' | 'DEMO';

export type QuizLifecycleStatus =
  | 'DRAFT'
  | 'READY'
  | 'LIVE_RUNNING'
  | 'LIVE_PAUSED'
  | 'COMPLETED'
  | 'ARCHIVED'
  | 'HANDED_OVER'
  | 'DELETING';

export type RoundLifecycleStatus =
  | 'PENDING'
  | 'SEATING_AND_DRAW_ORDER'
  | 'ROUND_INTRO'
  | 'IN_PROGRESS'
  | 'ROUND_SUMMARY'
  | 'ELIMINATION_REVIEW'
  | 'TIE_BREAKER_SUB_ROUND'
  | 'CLOSED';

export type QuestionLifecyclePhase =
  | 'QUEUED'
  | 'WAGER_COLLECTION'
  | 'SHOWN'
  | 'OPTIONS_REVEALING'
  | 'AWAITING_ANSWER'
  | 'ANSWER_SELECTED'
  | 'CONFIRMED'
  | 'REVEALED'
  | 'EXPLANATION_SHOWN'
  | 'CLOSED';

export type TimerStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'EXPIRED';

export type QuestionTypeId =
  | 'MCQ_SINGLE'
  | 'MCQ_MULTI'
  | 'TRUE_FALSE'
  | 'FILL_BLANK'
  | 'PICTURE'
  | 'AUDIO_VIDEO'
  | 'MATCH'
  | 'RAPID_FIRE'
  | 'OPEN_ENDED'
  | 'SEQUENCE'
  | 'PIC_REVEAL'
  | 'CLUES'
  | 'WORD_REVEAL'
  | 'NUMBER'
  | 'WAGER'
  | 'ODD_ONE_OUT'
  | 'IDENTIFY'
  | string;

export const QUESTION_TYPE_IDS: readonly QuestionTypeId[] = [
  'MCQ_SINGLE',
  'MCQ_MULTI',
  'TRUE_FALSE',
  'FILL_BLANK',
  'PICTURE',
  'AUDIO_VIDEO',
  'MATCH',
  'RAPID_FIRE',
  'OPEN_ENDED',
  'SEQUENCE',
  'PIC_REVEAL',
  'CLUES',
  'WORD_REVEAL',
  'NUMBER',
  'WAGER',
  'ODD_ONE_OUT',
  'IDENTIFY',
] as const;

export type AnswerCaptureMode =
  | 'OPTION_SELECT'
  | 'JUDGED'
  | 'STRUCTURED'
  | 'NUMERIC'
  | 'MULTI_TEAM_NUMERIC'
  | 'RAPID_FIRE_BURST';

export type TeamLifecycleStatus =
  | 'REGISTERED'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'ACTIVE'
  | 'ELIMINATED'
  | 'WITHDRAWN'
  | 'DISQUALIFIED';

export type AttemptOutcome =
  | 'CORRECT'
  | 'PARTIAL'
  | 'WRONG'
  | 'TIMED_OUT'
  | 'PASSED'
  | 'NO_ANSWER'
  | 'NO_BUZZ';

export type TurnMode = 'TURN_BASED' | 'BUZZER';

export type EliminationRuleType =
  | 'NONE'
  | 'TOP_N_ADVANCE'
  | 'BOTTOM_N_OUT'
  | 'THRESHOLD'
  | 'PERCENT_ADVANCE';

export type TieBreakMethod =
  | 'SUDDEN_DEATH'
  | 'CLOSEST_NUMBER'
  | 'HIGHEST_ROUND_SCORE'
  | 'MOST_CORRECT'
  | 'FEWEST_WRONG'
  | 'FASTEST_AVERAGE_TIME'
  | 'CONDUCTOR_DECISION';

export type LanguageDisplayMode = 'SINGLE' | 'STACKED' | 'SIDE_BY_SIDE';

export interface LanguageDisplayConfig {
  mode: LanguageDisplayMode;
  languages: LanguageCode[];
  defaultLanguage: LanguageCode;
}

export interface RoundScoringRules {
  basePointsHalf: number; // 10 points = 20 half-points
  pointsByDifficultyHalf?: Record<string, number>;
  negativePointsHalf: number; // positive integer representing deduction magnitude, e.g., 4 for -2 pts
  applyNegativeOnTimeout: boolean;
  speedBonusMaxHalf: number;
  partialCreditFraction: number; // default 0.5
  bounceMultiplier: number; // default 1.0
  allowHalfPoints: boolean; // default false (rounds half-up to even half-points)
  scoreFloorZero: boolean; // default false
  penalizeBuzzerPass?: boolean; // default false ([UNRESOLVED-03])
}

export interface QuestionScoringOverrides {
  basePointsHalf?: number;
  negativePointsHalf?: number;
  timerDurationMs?: number;
  shuffleOptions?: boolean;
  languageDisplayMode?: LanguageDisplayMode;
  manualReveal?: boolean;
}

export interface RoundRuleSet {
  turnMode: TurnMode;
  participatingTeamsFilter: 'ALL_ACTIVE' | 'ADVANCED_ONLY';
  questionsPerTeamOrTotal: number;
  allowedQuestionTypes: QuestionTypeId[];
  scoring: RoundScoringRules;
  timerMode: 'NONE' | 'ROUND_FIXED' | 'PER_QUESTION';
  roundTimerDurationMs?: number;
  bounceEnabled: boolean;
  maxBounces: number;
  bounceTimerDurationMs: number;
  buzzerLockoutEnabled: boolean;
  allowBuzzerPass: boolean;
  elimination: {
    ruleType: EliminationRuleType;
    targetValue: number; // N, threshold points, or percentage (0..100)
    scoreBasis: 'THIS_ROUND' | 'CUMULATIVE';
    cumulativeRoundIds?: string[];
    tieAction: 'RUN_TIE_BREAKER' | 'INCLUDE_ALL_TIED' | 'ADMIN_DECIDES';
    resetVisibleScoreNextRound: boolean;
  };
  leaderboardVisibility: 'HIDDEN' | 'BETWEEN_QUESTIONS' | 'ALWAYS' | 'AFTER_ROUND';
  revealMode: 'AUTO' | 'MANUAL';
  revealDelayMs: number; // default 1500
  showExplanation: 'PER_QUESTION' | 'SHOW' | 'HIDE';
  languageDisplay: LanguageDisplayConfig;
  soundsEnabled: boolean;
  shuffleOptionsDefault: boolean;
}

export interface EventRecord {
  id: string;
  name: LocalizedText;
  year: number;
  eventDateIso: string;
  venue: LocalizedText;
  organiser: LocalizedText;
  defaultLang: LanguageCode;
  notes?: string;
  isArchived: boolean;
  createdAtIso: string;
}

export interface PublicBrandingConfig {
  productName: LocalizedText; // Default: PrashnaManjusha / प्रश्नमंजुषा
  schoolName: LocalizedText;
  schoolAddress?: LocalizedText;
  affiliationLine?: LocalizedText;
  eventTitle: LocalizedText;
  eventTagline?: LocalizedText;
  footerText?: LocalizedText;
  primaryColorHex: string;
  accentColorHex: string;
  backgroundColorHex: string;
  textColorHex: string;
  logoAssetId?: string;
  sponsorLogoAssetIds: string[];
  theme: 'DARK' | 'LIGHT';
  useDevanagariNumerals: boolean;
}

export interface SignatoryConfig {
  id: string;
  name: LocalizedText;
  title: LocalizedText;
  signatureAssetId?: string;
}

export interface OrganizationProfile extends PublicBrandingConfig {
  contactDetails?: string;
  signatories: SignatoryConfig[];
}

export interface SchoolRecord {
  id: string;
  name: string;
  district?: string;
  state?: string;
  aliases?: string[];
}

export interface TeamPocContact {
  id: string;
  name: string;
  role?: string;
  mobile: string;
  email?: string;
}

export interface QuizFixtureSlot {
  slotId: string;
  slotCode: string; // 'A', 'B', 'C'...
  slotLabel: string; // 'Team A'
  mappedTeamId?: string;
  tableBadge?: string;
}

export interface TeamRecord {
  id: string;
  quizId?: string;
  schoolId?: string;
  schoolName: string;
  district?: string;
  state?: string;
  name?: string;
  teamName: string;
  checkedIn?: boolean;
  tableBadge?: string;
  seatingOrder?: number;
  members: TeamMember[];
  contactTeacher?: string;
  contactPhone?: string;
  contactEmail?: string;
  pocs?: TeamPocContact[];
  fixtureSlotCode?: string;
  registrationNumber?: string;
  buzzerNumber?: number;
  colorHex?: string;
  shapeName?: 'CIRCLE' | 'TRIANGLE' | 'SQUARE' | 'DIAMOND' | 'HEXAGON' | 'STAR' | 'SHIELD' | 'OCTAGON';
  logoAssetId?: string;
  status?: TeamLifecycleStatus;
  registrationSource?: 'PHONE' | 'GOOGLE_FORM' | 'WALK_IN' | 'OTHER';
  registeredOnIso?: string;
  notes?: string;
}

export interface TeamMember {
  id?: string;
  name?: string;
  fullName: string;
  classStandard?: string;
  isCaptain?: boolean;
}

export interface QuestionOption {
  optionId: string;
  displayKey: string;
  label: LocalizedText;
}

export interface QuestionRecord {
  id: string;
  typeId: QuestionTypeId;
  prompt: LocalizedText;
  subjectTag?: string;
  difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
  tags?: string[];
  options: QuestionOption[];
  clues?: LocalizedText[];
  visualRevealConfig?: { rows: number; cols: number };
  wordGraphemeSlots?: Array<{ index: number; character: string; isSpace: boolean; isRevealed: boolean }>;
  mediaAssetId?: string;
  timerDurationSeconds?: number;
  autoStartTimer?: boolean;
  secretPayload: {
    correctOptionIds?: string[];
    acceptedTexts?: string[];
    numericTarget?: number;
    numericTolerance?: number;
    correctSequenceIds?: string[];
    correctMatchMap?: Record<string, string>;
    hotspotBox?: { xMin: number; yMin: number; xMax: number; yMax: number };
    cluePointScheduleHalfPoints?: number[];
    wagerBounds?: { minStakeHalfPoints: number; maxStakeHalfPoints: number };
    wordAnswerText?: string;
    officialAnswerDisplay?: LocalizedText;
    hostNotes?: LocalizedText;
    hostClue?: LocalizedText;
    didYouKnow?: LocalizedText;
  };
  usageCount?: number;
  archived?: boolean;
  version?: number;
  sourceOrigin?: 'MANUAL' | 'EXCEL_CSV' | 'QUIZ_IMPORT';
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface QuestionVersionEntry {
  id: string;
  questionId: string;
  version: number;
  changeSummary: string;
  snapshot: QuestionRecord;
  createdAtIso: string;
}

export interface MatchSeedSource {
  fromRoundId: string;
  fromMatchId: string;
  rank: number; // 1 = 1st place in source match, 2 = 2nd place...
  label: string; // e.g. "R1 Match 1 · #1"
}

export interface SubroundConfig {
  id: string;
  index: number; // 1-based within parent Round
  title: LocalizedText;
  mode: 'PASS_BOUNCE' | 'DIRECT_ONLY' | 'RAPID_FIRE' | 'BUZZER';
  allocationMode: 'TURN_BASED' | 'BUZZER';
  timerDurationSeconds?: number;
  scoringRule?: {
    directCorrectHalfPoints: number;
    directWrongHalfPoints: number;
    passBounceCorrectHalfPoints: number;
    passBounceWrongHalfPoints: number;
    maxPasses: number;
  };
  buzzerCorrectHalfPoints?: number;
  buzzerWrongPenaltyHalfPoints?: number;
  allowRebuzzOnWrong?: boolean;
  targetQuestionsPerTeam?: number;
  rules?: LocalizedText;
  promptMatrixAfter?: boolean;
}

export interface MatchConfig {
  id: string;
  index: number; // 1-based within its Round
  title: string; // e.g. "Match 1" or "Main Match"
  status: 'PENDING' | 'LIVE' | 'COMPLETED';
  participantSlotIds: string[]; // Strictly SLOT_A..SLOT_Z (empty until seeded in R2+)
  seatMapBySlot?: Record<string, number>; // 1-based physical Stage Table (Table 1..K) scoped to THIS Match!
  seedSources?: MatchSeedSource[]; // Explicit upstream winner references for R2+
  questionIds: string[]; // Explicitly owned questions for THIS match (flat ordered union of subround buckets when subrounds exist)
  /** Ordered question buckets keyed by parent RoundConfig.subrounds[].id */
  subroundQuestionIds?: Record<string, string[]>;
  /** Per-question delivery override scoped strictly to THIS match (leaves Question Bank pure). */
  questionDeliveryModes?: Record<string, 'REGULAR' | 'BUZZER'>;
  scoresBySlot: Record<string, number>; // Half-points isolated to THIS match
  advancingSlotIds?: string[]; // Frozen winners when status === 'COMPLETED'
  resolvedTieSlotIds?: string[];
  rules?: LocalizedText; // Optional match-specific rules (mr / hi / en)
}

export interface RoundAdvancementRule {
  mode: 'TOP_X_PER_MATCH' | 'TOP_X_OVERALL' | 'FINAL_WINNERS';
  advanceCount: number;
  scoreCarryOver?: 'RESET_PER_ROUND' | 'CARRY_OVER';
  groupingMode?: 'SNAKE_SEED' | 'CROSS_MATCH' | 'SEQUENTIAL';
}

export interface RoundConfig {
  id: string;
  index: number;
  title: LocalizedText;
  mode: 'PASS_BOUNCE' | 'DIRECT_ONLY' | 'RAPID_FIRE' | 'BUZZER';
  allocationMode: 'TURN_BASED' | 'BUZZER';
  isEliminationRound?: boolean;
  keepTopN?: number;
  shuffleOptions?: boolean;
  enforceSubjectRoundRobin?: boolean;
  buzzerCorrectHalfPoints?: number;
  buzzerWrongPenaltyHalfPoints?: number;
  allowRebuzzOnWrong?: boolean;
  questionIds: string[];
  /** Shared subround blueprint inherited by all Matches in this Round (e.g., Objective, Subjective, Buzzer). */
  subrounds?: SubroundConfig[];
  matches?: MatchConfig[];
  advancementRule?: RoundAdvancementRule;
  rules?: LocalizedText; // Round-specific rules & regulations (mr / hi / en)
  scoringRule?: {
    directCorrectHalfPoints: number;
    directWrongHalfPoints: number;
    passBounceCorrectHalfPoints: number;
    passBounceWrongHalfPoints: number;
    maxPasses: number;
  };
  timerDurationSeconds?: number;
}

export type StageBrandingPlacement = 'TOP_RIBBON' | 'SIDE_RAIL' | 'WATERMARK';
export type StageOptionShape = 'ROUNDED' | 'KBC_HEX' | 'SHARP';
export type StageTimerStyle = 'PILL' | 'KBC_ARC';
export type AudioPackPreset = 'CLASSIC' | 'KBC_DRAMATIC';
export type ConductorLayoutMode = 'STANDARD' | 'SIMPLIFIED';

export interface QuizStageBranding {
  schoolLogoUrl?: string;
  presidentPortraitUrl?: string;
  presidentTributeName?: string;
  presidentTributeSubtitle?: string;
  presidentTributeNameLocalized?: LocalizedText;
  presidentTributeSubtitleLocalized?: LocalizedText;
  backgroundImageUrl?: string;
  backgroundOpacity?: number; // 0.05 to 0.45
  placement?: StageBrandingPlacement;
  /** Configurable per-quiz projector footer text (leave empty to hide footer). */
  footerText?: string;
  /** Optional relative scale multipliers (default 1.0) for auditorium legibility. */
  schoolLogoScale?: number;
  schoolNameScale?: number;
  presidentPortraitScale?: number;
  tributeTextScale?: number;
}

export interface StageTemplateConfig {
  id: string;
  name: string;
  isBuiltIn?: boolean;
  visualPreset: 'SCHOOL_CLASSIC' | 'KBC_CLASSIC' | 'HERITAGE_TRIBUTE' | 'CUSTOM';
  backgroundHex: string;
  surfaceHex: string;
  borderHex: string;
  accentHex: string;
  textHex: string;
  mutedTextHex: string;
  optionLockedHex: string;
  optionCorrectHex: string;
  optionWrongHex: string;
  optionShape: StageOptionShape;
  timerStyle: StageTimerStyle;
  brandingPlacement: StageBrandingPlacement;
  audioPack: AudioPackPreset;
  playQuestionDisplaySound: boolean;
  playRoundEndSound: boolean;
  playSuspenseBed: boolean;
  timerLoopUrl?: string;
  suspenseBedUrl?: string;
  customCueUrls?: Record<string, string>;
  defaultBranding?: QuizStageBranding;
}

export interface BuzzerState {
  status: 'OPEN' | 'CLAIMED' | 'CLOSED';
  claimedTeamId?: string;
  claimedTeamName?: string;
  claimedAtMs?: number;
  lockedOutTeamIds: string[];
}

export interface TournamentHeat {
  heatId: string;
  name: string;
  teamIds: string[];
  roundIds: string[];
  status: 'PENDING' | 'LIVE' | 'COMPLETED';
  heatScores?: Record<string, number>;
}

export interface TournamentStage {
  stageId: string;
  index: number;
  name: string;
  heats: TournamentHeat[];
  advancementRule: {
    mode: 'TOP_X_PER_HEAT' | 'TOP_X_OVERALL' | 'MANUAL';
    advanceCount: number;
  };
  scoreCarryOver: 'RESET_TO_ZERO' | 'CARRY_OVER';
  nextStageGrouping: 'SNAKE_SEED' | 'RANDOM_DRAW' | 'CROSS_HEAT' | 'MANUAL';
  resolvedTieBreakerTeamIds?: string[];
  advancingTeamIds?: string[];
}

export interface TournamentConfig {
  enabled: boolean;
  stages: TournamentStage[];
  activeStageId?: string;
  activeHeatId?: string;
}

export type ScreenMode =
  | 'WELCOME'
  | 'TEAM_DRAW'
  | 'ROUND_SEATING_ORDER'
  | 'STAGE_SEATING'
  | 'RULES_DISPLAY'
  | 'ROUND_INTRO'
  | 'SUBROUND_INTRO'
  | 'WAGER_COLLECTION'
  | 'QUESTION_STAGE'
  | 'LEADERBOARD_INTERSTITIAL'
  | 'SCORESHEET_MATRIX'
  | 'ROUND_SUMMARY'
  | 'ELIMINATION_ANNOUNCEMENT'
  | 'FINAL_PODIUM'
  | 'TOURNAMENT_BRACKET'
  | 'BRACKET_DRAW_LIVE'
  | 'QUIZ_WRAPPED_SHOWCASE'
  | 'HOLD_BLANK'
  | 'PAUSED'
  | 'RECOVERY_WAIT'
  | 'SPOILER_GUARD_HOLD';

export interface PublicQuestionStageView {
  quizQuestionId: string;
  typeId: QuestionTypeId;
  phase: 'SHOWN' | 'LOCKED' | 'REVEALED';
  prompt: LocalizedText;
  activeTeamId?: string;
  passedToTeamId?: string;
  options?: QuestionOption[];
  selectedOptionIds?: string[];
  isSelectionLocked?: boolean;
  revealedCorrectOptionIds?: string[];
  revealedAnswerDisplay?: LocalizedText;
  revealedClues?: LocalizedText[];
  totalCluesCount?: number;
  visualTileMask?: { rows: number; cols: number; revealedTileIndices: number[] };
  wageredHalfPoints?: number;
  orderingSlots?: Array<{ itemId: string; label: LocalizedText }>;
  matchingLeft?: Array<{ id: string; text: LocalizedText }>;
  matchingRight?: Array<{ id: string; text: LocalizedText }>;
  mediaAssetId?: string;
  wordGraphemeSlots?: Array<{ index: number; grapheme?: string; isSpace: boolean; isRevealed: boolean }>;
  showDidYouKnow?: boolean;
  revealedDidYouKnow?: LocalizedText;
  submittedTeamAnswerText?: string;
  submittedTeamOutcome?: 'CORRECT' | 'WRONG' | 'PARTIAL';
}

export interface PublicTeamBadge {
  teamId: string;
  name: string;
  schoolName?: string; // Included only if Admin enabled school name on Audience screen (FR-D-001)
  district?: string;
  buzzerNumber: number;
  colorHex: string;
  shapeName: TeamRecord['shapeName'];
  logoAssetId?: string;
}

export interface AssetRecord {
  assetId: string; // sha256_<64_hex_chars>
  originalFilename: string;
  mimeType: string;
  kind: 'IMAGE' | 'AUDIO' | 'VIDEO' | 'LOGO' | 'SIGNATURE' | 'SOUND' | 'FONT';
  byteSize: number;
  sha256Hex: string;
  tags: string[];
  createdAtIso: string;
}
