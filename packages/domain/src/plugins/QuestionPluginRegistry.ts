import type {
  AnswerCaptureMode,
  LanguageCode,
  LocalizedText,
  QuestionLifecyclePhase,
  QuestionTypeId,
  RoundScoringRules,
} from '@quiz/contracts';
import {
  evaluateQuestionAttempt,
  type AttemptContext,
  type EvaluateAttemptOutput,
} from '../scoring/ScoringEvaluator';

export interface ValidationIssue {
  field: string;
  severity: 'ERROR' | 'WARNING';
  message: string;
}

export interface QuestionTypePlugin<
  TTypeId extends QuestionTypeId = QuestionTypeId,
  TConfig extends Record<string, any> = Record<string, any>,
  TResponse extends Record<string, any> = Record<string, any>,
  TPublicPayload = Record<string, any>
> {
  readonly typeId: TTypeId;
  readonly displayName: LocalizedText;
  readonly captureMode: AnswerCaptureMode;
  validateAuthoring(config: TConfig, defaultLang: LanguageCode): ValidationIssue[];
  createSnapshotConfig(config: TConfig, shuffleEnabled: boolean, prngSeed: string): TConfig;
  isResponseComplete(config: TConfig, response: Partial<TResponse>): boolean;
  evaluateAttempt(params: {
    config: TConfig;
    response: TResponse;
    roundRules: RoundScoringRules;
    attemptContext: AttemptContext;
  }): EvaluateAttemptOutput;
  projectPublicStage(params: {
    config: TConfig;
    phase: QuestionLifecyclePhase;
    revealedOptionCount: number;
    revealedProgressiveStep: number;
    provisionalResponse?: Partial<TResponse>;
  }): TPublicPayload;
}

/**
 * Deterministic xmur3 + mulberry32 seeded PRNG for reproducible option/sequence shuffling
 * and team draws (FR-A-022, FR-D-005).
 */
export function createSeededRng(seedStr: string): () => number {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    const t = (h ^= h >>> 16) >>> 0;
    return t / 4294967296;
  };
}

export function deterministicShuffle<T>(items: ReadonlyArray<T>, seedStr: string): T[] {
  const arr = [...items];
  const rng = createSeededRng(seedStr);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Segments Devanagari / Latin text into orthographic grapheme clusters (aksharas)
 * so consonant + virama + consonant + matra (e.g., ष्ट्र, क्ष, ज्ञ, द्या) are never broken mid-cluster (FR-P-009, TC-U-009).
 */
export function segmentDevanagariGraphemes(text: string, locale: string = 'mr-IN'): string[] {
  if (!text) return [];
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(locale, { granularity: 'grapheme' });
    const rawSegments = Array.from(segmenter.segment(text), (s) => s.segment);
    // In some Unicode engines, Devanagari conjuncts with halant/virama (\u094D) can still be emitted
    // as two adjacent segments if not coalesced; coalesce any segment ending with \u094D (or \u094D + ZWJ/ZWNJ) with the following consonant cluster!
    const coalesced: string[] = [];
    for (let i = 0; i < rawSegments.length; i++) {
      let current = rawSegments[i];
      while (
        i + 1 < rawSegments.length &&
        /[\u094D\u200C\u200D]$/.test(current)
      ) {
        current += rawSegments[++i];
      }
      coalesced.push(current);
    }
    return coalesced;
  }
  return Array.from(text);
}

function validatePromptLength(
  prompt: LocalizedText | undefined,
  defaultLang: LanguageCode
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const defaultText = prompt?.[defaultLang]?.trim();
  if (!defaultText) {
    issues.push({
      field: `prompt.${defaultLang}`,
      severity: 'ERROR',
      message: `Question prompt is required in default language (${defaultLang}).`,
    });
  } else if (defaultText.length > 220) {
    issues.push({
      field: `prompt.${defaultLang}`,
      severity: 'WARNING',
      message: `Question text exceeds 220 characters (${defaultText.length}); Audience screen will use Text-Focus layout (FR-P-006).`,
    });
  }
  return issues;
}

function sanitizeOptionsForPublic(
  options: ReadonlyArray<Record<string, any>> | undefined,
  revealedCount: number
): Array<{ id: string; text?: LocalizedText; imageMediaId?: string }> {
  if (!Array.isArray(options)) return [];
  return options.slice(0, Math.max(0, revealedCount)).map((opt) => ({
    id: String(opt.id),
    text: opt.text,
    ...(opt.imageMediaId ? { imageMediaId: String(opt.imageMediaId) } : {}),
  }));
}

function createPlugin(
  typeId: QuestionTypeId,
  displayName: LocalizedText,
  captureMode: AnswerCaptureMode
): QuestionTypePlugin {
  return {
    typeId,
    displayName,
    captureMode,
    validateAuthoring(config, defaultLang) {
      const issues = validatePromptLength(config.prompt ?? config.statement, defaultLang);

      if (typeId === 'MCQ_SINGLE' || typeId === 'MCQ_MULTI') {
        const opts = Array.isArray(config.options) ? config.options : [];
        if (opts.length < 2 || opts.length > 10) {
          issues.push({
            field: 'options',
            severity: 'ERROR',
            message: 'MCQ questions must have between 2 and 10 options (FR-C-006).',
          });
        }
        for (const opt of opts) {
          const t = opt?.text?.[defaultLang] ?? '';
          if (t.length > 80) {
            issues.push({
              field: `options.${opt.id}`,
              severity: 'WARNING',
              message: `Option ${opt.id} exceeds comfortable 80-character limit (FR-P-006).`,
            });
          }
        }
        if (typeId === 'MCQ_SINGLE' && !config.correctOptionId) {
          issues.push({
            field: 'correctOptionId',
            severity: 'ERROR',
            message: 'Single-correct MCQ requires exactly 1 correctOptionId.',
          });
        }
        if (
          typeId === 'MCQ_MULTI' &&
          (!Array.isArray(config.correctOptionIds) || config.correctOptionIds.length < 1)
        ) {
          issues.push({
            field: 'correctOptionIds',
            severity: 'ERROR',
            message: 'Multi-correct MCQ requires at least 1 correct option.',
          });
        }
      } else if (typeId === 'MATCH') {
        const left = Array.isArray(config.leftItems) ? config.leftItems : [];
        const right = Array.isArray(config.rightItems) ? config.rightItems : [];
        if (left.length < 2 || right.length < left.length) {
          issues.push({
            field: 'correctPairs',
            severity: 'ERROR',
            message: 'Match-the-following requires at least 2 left items and >= right items.',
          });
        }
      } else if (typeId === 'SEQUENCE') {
        const items = Array.isArray(config.items) ? config.items : [];
        if (items.length < 3 || items.length > 8) {
          issues.push({
            field: 'items',
            severity: 'ERROR',
            message: 'Sequence questions require 3 to 8 items.',
          });
        }
      } else if (typeId === 'NUMBER') {
        if (typeof config.targetNumber !== 'number' || Number.isNaN(config.targetNumber)) {
          issues.push({
            field: 'targetNumber',
            severity: 'ERROR',
            message: 'Closest-number question requires a valid numeric targetNumber.',
          });
        }
      } else if (typeId === 'PIC_REVEAL') {
        if (!config.imageMediaId) {
          issues.push({
            field: 'imageMediaId',
            severity: 'ERROR',
            message: 'Picture reveal requires an imageMediaId.',
          });
        }
      } else if (typeId === 'CLUES') {
        if (!Array.isArray(config.clues) || config.clues.length < 2 || config.clues.length > 6) {
          issues.push({
            field: 'clues',
            severity: 'ERROR',
            message: 'Clue-based questions require between 2 and 6 clues.',
          });
        }
      }
      return issues;
    },

    createSnapshotConfig(config, shuffleEnabled, prngSeed) {
      const cloned = JSON.parse(JSON.stringify(config));
      if (shuffleEnabled && Array.isArray(cloned.options)) {
        cloned.options = deterministicShuffle(cloned.options, prngSeed);
      }
      if (typeId === 'SEQUENCE' && Array.isArray(cloned.items)) {
        cloned.displayedShuffledOrderIds = deterministicShuffle(
          cloned.items.map((it: any) => it.id),
          prngSeed
        );
      }
      return cloned;
    },

    isResponseComplete(_config, response) {
      if (!response) return false;
      switch (captureMode) {
        case 'OPTION_SELECT':
          if (typeId === 'MCQ_MULTI') {
            return Array.isArray(response.selectedOptionIds) && response.selectedOptionIds.length > 0;
          }
          if (typeId === 'TRUE_FALSE') {
            return typeof response.value === 'boolean';
          }
          if (typeId === 'ODD_ONE_OUT') {
            return Boolean(response.selectedItemId || response.selectedOptionId);
          }
          return Boolean(response.selectedOptionId);
        case 'JUDGED':
          return (
            response.judgment === 'CORRECT' ||
            response.judgment === 'PARTIAL' ||
            response.judgment === 'WRONG'
          );
        case 'STRUCTURED':
          if (typeId === 'MATCH') {
            return Boolean(response.pairs && Object.keys(response.pairs).length > 0);
          }
          return Array.isArray(response.orderedIds) && response.orderedIds.length > 0;
        case 'NUMERIC':
        case 'MULTI_TEAM_NUMERIC':
          return (
            typeof response.numericValue === 'number' ||
            typeof response.guess === 'number' ||
            Boolean(response.guessesByTeamId && Object.keys(response.guessesByTeamId).length > 0)
          );
        case 'RAPID_FIRE_BURST':
          return Array.isArray(response.subAttempts);
      }
    },

    evaluateAttempt({ config, response, roundRules, attemptContext }) {
      return evaluateQuestionAttempt({
        typeId,
        config,
        response,
        roundRules,
        attemptContext,
      });
    },

    projectPublicStage({
      config,
      phase,
      revealedOptionCount,
      revealedProgressiveStep,
      provisionalResponse,
    }) {
      // Strictly strip all secret fields (correctOptionId, correctOptionIds, acceptedAnswers, explanation, modelAnswer, answer, oddItemId, targetNumber)
      if (phase === 'WAGER_COLLECTION') {
        return {
          typeId,
          wagerOnly: true,
        };
      }

      const basePublic: Record<string, any> = {
        typeId,
      };

      if (Array.isArray(config.options)) {
        basePublic.visibleOptions = sanitizeOptionsForPublic(config.options, revealedOptionCount);
        basePublic.totalOptionCount = config.options.length;
      }

      if (typeId === 'PICTURE' || typeId === 'IDENTIFY') {
        basePublic.mediaIds = config.mediaIds ?? (config.mediaId ? [config.mediaId] : []);
      }

      if (typeId === 'AUDIO_VIDEO') {
        basePublic.mediaId = config.mediaId;
        basePublic.startSec = config.startSec;
        basePublic.endSec = config.endSec;
      }

      if (typeId === 'MATCH') {
        basePublic.leftItems = config.leftItems ?? [];
        basePublic.rightItems = config.rightItems ?? [];
      }

      if (typeId === 'SEQUENCE') {
        basePublic.displayedShuffledOrderIds =
          config.displayedShuffledOrderIds ?? (config.items ?? []).map((i: any) => i.id);
        basePublic.items = (config.items ?? []).map((i: any) => ({ id: i.id, text: i.text }));
      }

      if (typeId === 'CLUES') {
        const allClues = Array.isArray(config.clues) ? config.clues : [];
        basePublic.visibleClues = allClues.slice(0, Math.max(1, revealedProgressiveStep));
        basePublic.totalClues = allClues.length;
      }

      if (typeId === 'PIC_REVEAL') {
        basePublic.imageMediaId = config.imageMediaId;
        basePublic.revealStyle = config.revealStyle ?? 'BLUR';
        basePublic.currentStep = Math.max(1, revealedProgressiveStep);
        basePublic.totalSteps = config.totalSteps ?? 5;
      }

      if (typeId === 'WORD_REVEAL') {
        const phrase = config.targetPhrase?.mr ?? config.targetPhrase?.en ?? '';
        const graphemes = segmentDevanagariGraphemes(phrase);
        const revealedIndices = new Set<number>(
          (config.revealOrderIndices ?? []).slice(0, revealedProgressiveStep)
        );
        basePublic.maskedTiles = graphemes.map((g, idx) =>
          g.trim() === '' ? ' ' : revealedIndices.has(idx) ? g : '_'
        );
      }

      if (typeId === 'ODD_ONE_OUT') {
        basePublic.items = sanitizeOptionsForPublic(
          config.items ?? config.options,
          revealedOptionCount || (config.items?.length ?? 0)
        );
      }

      // Include provisional selection highlight (neutral amber on Audience screen — never reveals correctness!)
      if (
        provisionalResponse &&
        (phase === 'ANSWER_SELECTED' || phase === 'CONFIRMED' || phase === 'REVEALED' || phase === 'EXPLANATION_SHOWN')
      ) {
        basePublic.provisionalSelection = {
          selectedOptionId: provisionalResponse.selectedOptionId,
          selectedOptionIds: provisionalResponse.selectedOptionIds,
          selectedItemId: provisionalResponse.selectedItemId,
          value: provisionalResponse.value,
          pairs: provisionalResponse.pairs,
          orderedIds: provisionalResponse.orderedIds,
        };
      }

      return basePublic;
    },
  };
}

export const QUESTION_PLUGIN_REGISTRY: Record<QuestionTypeId, QuestionTypePlugin> = {
  MCQ_SINGLE: createPlugin('MCQ_SINGLE', { en: 'Single-Correct MCQ', mr: 'एक-पर्यायी बहुपर्यायी प्रश्न' }, 'OPTION_SELECT'),
  MCQ_MULTI: createPlugin('MCQ_MULTI', { en: 'Multi-Correct MCQ', mr: 'बहु-पर्यायी प्रश्न' }, 'OPTION_SELECT'),
  TRUE_FALSE: createPlugin('TRUE_FALSE', { en: 'True / False', mr: 'चूक की बरोबर' }, 'OPTION_SELECT'),
  FILL_BLANK: createPlugin('FILL_BLANK', { en: 'Fill in the Blank', mr: 'रिकाम्या जागा भरा' }, 'JUDGED'),
  PICTURE: createPlugin('PICTURE', { en: 'Picture-Based', mr: 'चित्र आधारित प्रश्न' }, 'OPTION_SELECT'),
  AUDIO_VIDEO: createPlugin('AUDIO_VIDEO', { en: 'Audio / Video', mr: 'ध्वनी / चित्रफीत प्रश्न' }, 'OPTION_SELECT'),
  MATCH: createPlugin('MATCH', { en: 'Match the Following', mr: 'जोड्या जुळवा' }, 'STRUCTURED'),
  RAPID_FIRE: createPlugin('RAPID_FIRE', { en: 'Rapid Fire', mr: 'जलद फेरी (रॅपिड फायर)' }, 'RAPID_FIRE_BURST'),
  OPEN_ENDED: createPlugin('OPEN_ENDED', { en: 'Open-Ended', mr: 'मुक्तोत्तरी प्रश्न' }, 'JUDGED'),
  SEQUENCE: createPlugin('SEQUENCE', { en: 'Sequence / Ordering', mr: 'योग्य क्रम लावा' }, 'STRUCTURED'),
  PIC_REVEAL: createPlugin('PIC_REVEAL', { en: 'Picture Reveal', mr: 'टप्प्याटप्प्याने चित्र ओळखा' }, 'JUDGED'),
  CLUES: createPlugin('CLUES', { en: 'Connect the Clues', mr: 'दुवे जोडून ओळखा' }, 'JUDGED'),
  WORD_REVEAL: createPlugin('WORD_REVEAL', { en: 'Word Reveal', mr: 'शब्द ओळखा' }, 'JUDGED'),
  NUMBER: createPlugin('NUMBER', { en: 'Closest Number', mr: 'जवळची संख्या ओळखा' }, 'MULTI_TEAM_NUMERIC'),
  WAGER: createPlugin('WAGER', { en: 'Wager Question', mr: 'बाजी (वेजर) प्रश्न' }, 'NUMERIC'),
  ODD_ONE_OUT: createPlugin('ODD_ONE_OUT', { en: 'Odd One Out', mr: 'गटात न बसणारा शब्द/चित्र' }, 'OPTION_SELECT'),
  IDENTIFY: createPlugin('IDENTIFY', { en: 'Identify', mr: 'ओळखा पाहू' }, 'JUDGED'),
};

export function getQuestionPlugin(typeId: QuestionTypeId): QuestionTypePlugin {
  return QUESTION_PLUGIN_REGISTRY[typeId];
}
