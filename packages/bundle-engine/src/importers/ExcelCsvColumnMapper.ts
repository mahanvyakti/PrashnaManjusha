import { QUESTION_TYPE_IDS, type QuestionRecord, type QuestionTypeId } from '@quiz/contracts';

export interface RawSpreadsheetRow {
  rowNumber: number; // 1-based Excel row number
  cells: Record<string, string | number | boolean | null | undefined>;
  hasMergedCells?: boolean;
}

export interface RowValidationDiagnostic {
  rowNumber: number;
  columnName: string;
  errorCode:
    | 'ERR_MERGED_CELL_DETECTED'
    | 'ERR_FORMULA_CELL_DETECTED'
    | 'ERR_MISSING_PROMPT'
    | 'ERR_INVALID_QUESTION_TYPE'
    | 'ERR_MISSING_CORRECT_ANSWER';
  message: string;
}

export interface ImportDryRunResult {
  totalRows: number;
  validRowsCount: number;
  invalidRowsCount: number;
  validQuestions: QuestionRecord[];
  diagnostics: RowValidationDiagnostic[];
}

export type ColumnMappingDict = Record<string, string>;

/**
 * Default Marathi / Hindi / English / Google Forms header aliases mapped to canonical fields (FR-IE-003).
 */
export const DEFAULT_HEADER_ALIASES: Record<string, string> = {
  // Prompt
  'prompt_mr': 'prompt.mr',
  'प्रश्न': 'prompt.mr',
  'प्रश्न (मराठी)': 'prompt.mr',
  'prompt_hi': 'prompt.hi',
  'प्रश्न (हिंदी)': 'prompt.hi',
  'prompt_en': 'prompt.en',
  'question': 'prompt.en',
  'question (english)': 'prompt.en',

  // Question Type
  'type': 'typeId',
  'type_id': 'typeId',
  'प्रकार': 'typeId',
  'प्रश्न प्रकार': 'typeId',

  // Options A, B, C, D
  'option_a': 'option.A',
  'पर्याय अ': 'option.A',
  'पर्याय १': 'option.A',
  'option_b': 'option.B',
  'पर्याय ब': 'option.B',
  'पर्याय २': 'option.B',
  'option_c': 'option.C',
  'पर्याय क': 'option.C',
  'पर्याय ३': 'option.C',
  'option_d': 'option.D',
  'पर्याय ड': 'option.D',
  'पर्याय ४': 'option.D',

  // Correct Answer
  'correct_option': 'correctAnswer',
  'correct_answer': 'correctAnswer',
  'बरोबर पर्याय': 'correctAnswer',
  'बरोबर उत्तर': 'correctAnswer',
  'सही उत्तर': 'correctAnswer',

  // Subject & Difficulty
  'subject': 'subjectTag',
  'विषय': 'subjectTag',
  'difficulty': 'difficulty',
  'कठीण पातळी': 'difficulty',
};

const MARATHI_OPTION_KEY_MAP: Record<string, string> = {
  'अ': 'A',
  'ब': 'B',
  'क': 'C',
  'ड': 'D',
  '१': 'A',
  '२': 'B',
  '३': 'C',
  '४': 'D',
  '1': 'A',
  '2': 'B',
  '3': 'C',
  '4': 'D',
  'A': 'A',
  'B': 'B',
  'C': 'C',
  'D': 'D',
};

export class ExcelCsvColumnMapper {
  /**
   * Executes a dry-run validation and normalization of imported spreadsheet rows (FR-IE-002, EC-22, TC-I-005).
   */
  public dryRunValidateRows(
    rows: RawSpreadsheetRow[],
    customHeaderMap: ColumnMappingDict = {}
  ): ImportDryRunResult {
    const mergedMap: Record<string, string> = { ...DEFAULT_HEADER_ALIASES };
    for (const [rawHeader, canonical] of Object.entries(customHeaderMap)) {
      mergedMap[rawHeader.trim().toLowerCase()] = canonical;
    }

    const validQuestions: QuestionRecord[] = [];
    const diagnostics: RowValidationDiagnostic[] = [];
    const invalidRowSet = new Set<number>();

    for (const row of rows) {
      let rowHasError = false;

      if (row.hasMergedCells) {
        diagnostics.push({
          rowNumber: row.rowNumber,
          columnName: '*',
          errorCode: 'ERR_MERGED_CELL_DETECTED',
          message: `Row ${row.rowNumber} contains merged spreadsheet cells. Please unmerge before importing (EC-22).`,
        });
        invalidRowSet.add(row.rowNumber);
        continue;
      }

      const canonicalCells: Record<string, string> = {};

      for (const [colName, rawVal] of Object.entries(row.cells)) {
        const strVal = rawVal === null || rawVal === undefined ? '' : String(rawVal).trim();

        // Detect uncalculated formula strings starting with '=' (EC-22)
        if (strVal.startsWith('=')) {
          diagnostics.push({
            rowNumber: row.rowNumber,
            columnName: colName,
            errorCode: 'ERR_FORMULA_CELL_DETECTED',
            message: `Row ${row.rowNumber}, Column "${colName}" contains an unevaluated Excel formula (${strVal}).`,
          });
          rowHasError = true;
        }

        const canonicalKey =
          customHeaderMap[colName] ??
          mergedMap[colName.trim().toLowerCase()] ??
          colName.trim();
        canonicalCells[canonicalKey] = strVal;
      }

      const promptMr = canonicalCells['prompt.mr'] || '';
      const promptHi = canonicalCells['prompt.hi'] || '';
      const promptEn = canonicalCells['prompt.en'] || '';

      if (!promptMr && !promptHi && !promptEn) {
        diagnostics.push({
          rowNumber: row.rowNumber,
          columnName: 'prompt',
          errorCode: 'ERR_MISSING_PROMPT',
          message: `Row ${row.rowNumber} is missing a question prompt in Marathi, Hindi, or English.`,
        });
        rowHasError = true;
      }

      const rawType = (canonicalCells['typeId'] || 'MCQ_SINGLE').toUpperCase() as QuestionTypeId;
      if (!QUESTION_TYPE_IDS.includes(rawType) && rawType !== 'STANDARD_MCQ') {
        diagnostics.push({
          rowNumber: row.rowNumber,
          columnName: 'typeId',
          errorCode: 'ERR_INVALID_QUESTION_TYPE',
          message: `Row ${row.rowNumber} has unknown question type "${rawType}".`,
        });
        rowHasError = true;
      }

      const rawCorrect = canonicalCells['correctAnswer'] || '';
      if (!rawCorrect) {
        diagnostics.push({
          rowNumber: row.rowNumber,
          columnName: 'correctAnswer',
          errorCode: 'ERR_MISSING_CORRECT_ANSWER',
          message: `Row ${row.rowNumber} is missing a correct answer key.`,
        });
        rowHasError = true;
      }

      if (rowHasError) {
        invalidRowSet.add(row.rowNumber);
        continue;
      }

      const normalizedCorrectKey = MARATHI_OPTION_KEY_MAP[rawCorrect] ?? rawCorrect;
      const nowIso = new Date().toISOString();

      const options = ['A', 'B', 'C', 'D']
        .map((key) => {
          const val = canonicalCells[`option.${key}`];
          if (!val) return null;
          return {
            optionId: key,
            displayKey: key,
            label: {
              mr: promptMr ? val : undefined,
              hi: promptHi ? val : undefined,
              en: val,
            },
          };
        })
        .filter((o): o is NonNullable<typeof o> => o !== null);

      validQuestions.push({
        id: `q-import-row-${row.rowNumber}`,
        typeId: rawType,
        prompt: {
          mr: promptMr || undefined,
          hi: promptHi || undefined,
          en: promptEn || promptMr || promptHi,
        },
        subjectTag: canonicalCells['subjectTag'] || 'General',
        difficulty:
          (canonicalCells['difficulty']?.toUpperCase() as 'EASY' | 'MEDIUM' | 'HARD') || 'MEDIUM',
        tags: [],
        options,
        secretPayload: {
          correctOptionIds: [normalizedCorrectKey],
          acceptedTexts: [rawCorrect],
          officialAnswerDisplay: {
            mr: rawCorrect,
            en: normalizedCorrectKey,
          },
        },
        usageCount: 0,
        archived: false,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      });
    }

    return {
      totalRows: rows.length,
      validRowsCount: validQuestions.length,
      invalidRowsCount: invalidRowSet.size,
      validQuestions,
      diagnostics,
    };
  }

  /**
   * Serializes tabular records to CSV prefixed with the UTF-8 Byte Order Mark (\uFEFF)
   * so Microsoft Excel on Windows opens Devanagari text without corruption (FR-IE-004, AC-09).
   */
  public exportToCsvWithUtf8Bom(headers: string[], rows: Array<Array<string | number>>): string {
    const escapeCsvCell = (val: string | number): string => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ];
    return `\uFEFF${lines.join('\r\n')}\r\n`;
  }
}
