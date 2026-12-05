import type { QuestionTypeId } from '@quiz/contracts';

export interface QuestionTypeMetadata {
  id: QuestionTypeId;
  label: string;
  shortLabel: string;
  category: 'Choice & Binary' | 'Visual & Media' | 'Interactive & Puzzle' | 'Speed & Open';
  description: string;
}

export const QUESTION_TYPE_META_LIST: readonly QuestionTypeMetadata[] = [
  {
    id: 'MCQ_SINGLE',
    label: 'Single Choice (MCQ)',
    shortLabel: 'Single MCQ',
    category: 'Choice & Binary',
    description: 'Four options (A–D) with exactly one correct answer.',
  },
  {
    id: 'MCQ_MULTI',
    label: 'Multiple Choice (Select All)',
    shortLabel: 'Multi MCQ',
    category: 'Choice & Binary',
    description: 'Two or more options can be selected as correct answers.',
  },
  {
    id: 'TRUE_FALSE',
    label: 'True or False',
    shortLabel: 'True / False',
    category: 'Choice & Binary',
    description: 'Binary factual statement judged True or False.',
  },
  {
    id: 'ODD_ONE_OUT',
    label: 'Odd One Out',
    shortLabel: 'Odd One Out',
    category: 'Choice & Binary',
    description: 'Identify the one item that does not belong to the group.',
  },
  {
    id: 'PICTURE',
    label: 'Picture Identification',
    shortLabel: 'Picture',
    category: 'Visual & Media',
    description: 'Show a photograph or diagram on stage with options or open answer.',
  },
  {
    id: 'PIC_REVEAL',
    label: 'Tile-by-Tile Picture Reveal',
    shortLabel: 'Tile Reveal',
    category: 'Visual & Media',
    description: 'Uncover a hidden photo tile-by-tile (3×3 grid) until a team identifies it.',
  },
  {
    id: 'IDENTIFY',
    label: 'Identify Symbol / Person',
    shortLabel: 'Identify',
    category: 'Visual & Media',
    description: 'Visual recognition of a landmark, emblem, flora, fauna, or personality.',
  },
  {
    id: 'AUDIO_VIDEO',
    label: 'Audio / Video Clip',
    shortLabel: 'Audio / Video',
    category: 'Visual & Media',
    description: 'Play an offline audio or video clip for teams to identify.',
  },
  {
    id: 'CLUES',
    label: 'Progressive Clues (Hints)',
    shortLabel: 'Clues',
    category: 'Interactive & Puzzle',
    description: 'Reveal clues one at a time with decreasing points per hint.',
  },
  {
    id: 'MATCH',
    label: 'Match the Following',
    shortLabel: 'Match Pairs',
    category: 'Interactive & Puzzle',
    description: 'Pair items from Column A with their matching items in Column B.',
  },
  {
    id: 'SEQUENCE',
    label: 'Chronological / Sequence Order',
    shortLabel: 'Sequence',
    category: 'Interactive & Puzzle',
    description: 'Arrange historical events or steps in the correct sequence.',
  },
  {
    id: 'WORD_REVEAL',
    label: 'Word / Letter Reveal',
    shortLabel: 'Word Reveal',
    category: 'Interactive & Puzzle',
    description: 'Reveal Devanagari graphemes or letters slot-by-slot.',
  },
  {
    id: 'FILL_BLANK',
    label: 'Fill in the Blank',
    shortLabel: 'Fill Blank',
    category: 'Speed & Open',
    description: 'Complete the missing word or phrase in a statement.',
  },
  {
    id: 'OPEN_ENDED',
    label: 'Direct Open Answer',
    shortLabel: 'Open Answer',
    category: 'Speed & Open',
    description: 'Spoken answer judged directly by the conductor against the host key.',
  },
  {
    id: 'NUMBER',
    label: 'Closest Number / Estimate',
    shortLabel: 'Number',
    category: 'Speed & Open',
    description: 'Numeric answer scored by exact match or closest tolerance.',
  },
  {
    id: 'RAPID_FIRE',
    label: 'Rapid Fire (Speed Round)',
    shortLabel: 'Rapid Fire',
    category: 'Speed & Open',
    description: 'High-speed consecutive questions with instant Correct / Wrong / Pass.',
  },
  {
    id: 'WAGER',
    label: 'Wager / Risk Stake',
    shortLabel: 'Wager Stake',
    category: 'Speed & Open',
    description: 'Team stakes points before seeing the question; double or lose stake.',
  },
] as const;

const META_BY_ID = new Map<string, QuestionTypeMetadata>(
  QUESTION_TYPE_META_LIST.map((m) => [m.id, m])
);

export function getQuestionTypeMeta(typeId: string): QuestionTypeMetadata {
  return (
    META_BY_ID.get(typeId) ?? {
      id: typeId,
      label: typeId,
      shortLabel: typeId,
      category: 'Speed & Open',
      description: 'Custom quiz question format.',
    }
  );
}
