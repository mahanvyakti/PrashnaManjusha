import * as XLSX from 'xlsx';
import type { QuestionRecord, QuestionTypeId, RoundConfig, TeamRecord } from '@quiz/contracts';

export type DuplicateResolution = 'SKIP' | 'OVERWRITE' | 'KEEP_BOTH';

export interface QuestionImportCandidate {
  rowNumber: number;
  incoming: QuestionRecord;
  matchKind: 'NEW' | 'EXACT_ID' | 'EXACT_PROMPT' | 'FUZZY_PROMPT';
  similarity: number;
  existingMatch?: QuestionRecord;
  resolution: DuplicateResolution;
}

export interface QuestionImportParseResult {
  candidates: QuestionImportCandidate[];
  errors: Array<{ rowNumber: number; message: string }>;
}

export function normalizePromptText(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(normalizePromptText(a).split(' ').filter(Boolean));
  const setB = new Set(normalizePromptText(b).split(' ').filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const tok of setA) {
    if (setB.has(tok)) inter += 1;
  }
  return inter / (setA.size + setB.size - inter);
}

/**
 * Classifies incoming questions against existing quiz questions using 3-tier deduplication:
 * 1) Exact Question ID match
 * 2) Exact normalized prompt match (Marathi / English / Hindi)
 * 3) High-similarity Jaccard fuzzy match (>= 0.85)
 */
export function classifyQuestionDuplicates(
  incomingList: Array<{ rowNumber: number; record: QuestionRecord }>,
  existingQuestions: QuestionRecord[]
): QuestionImportCandidate[] {
  return incomingList.map(({ rowNumber, record }) => {
    const byId = existingQuestions.find((eq) => eq.id === record.id);
    if (byId) {
      return {
        rowNumber,
        incoming: record,
        matchKind: 'EXACT_ID',
        similarity: 1,
        existingMatch: byId,
        resolution: 'SKIP',
      };
    }

    const incPrimary = normalizePromptText(record.prompt.mr || record.prompt.en || record.prompt.hi || '');
    const exactPrompt = existingQuestions.find((eq) => {
      const exPrimary = normalizePromptText(eq.prompt.mr || eq.prompt.en || eq.prompt.hi || '');
      return incPrimary.length > 0 && incPrimary === exPrimary;
    });
    if (exactPrompt) {
      return {
        rowNumber,
        incoming: record,
        matchKind: 'EXACT_PROMPT',
        similarity: 1,
        existingMatch: exactPrompt,
        resolution: 'SKIP',
      };
    }

    let bestFuzzy: { q: QuestionRecord; sim: number } | null = null;
    for (const eq of existingQuestions) {
      const sim = jaccardSimilarity(
        record.prompt.mr || record.prompt.en || '',
        eq.prompt.mr || eq.prompt.en || ''
      );
      if (sim >= 0.85 && (!bestFuzzy || sim > bestFuzzy.sim)) {
        bestFuzzy = { q: eq, sim };
      }
    }
    if (bestFuzzy) {
      return {
        rowNumber,
        incoming: record,
        matchKind: 'FUZZY_PROMPT',
        similarity: Number(bestFuzzy.sim.toFixed(2)),
        existingMatch: bestFuzzy.q,
        resolution: 'SKIP',
      };
    }

    return {
      rowNumber,
      incoming: record,
      matchKind: 'NEW',
      similarity: 0,
      resolution: 'KEEP_BOTH',
    };
  });
}

/**
 * Applies user-chosen deduplication resolutions (SKIP / OVERWRITE / KEEP_BOTH) cleanly.
 */
export function applyDeduplicatedImport(
  existingQuestions: QuestionRecord[],
  candidates: QuestionImportCandidate[]
): {
  nextQuestions: QuestionRecord[];
  changedQuestions: QuestionRecord[];
  added: number;
  overwritten: number;
  skipped: number;
} {
  const next = [...existingQuestions];
  const changedQuestions: QuestionRecord[] = [];
  let added = 0;
  let overwritten = 0;
  let skipped = 0;

  for (const c of candidates) {
    // P1-18: Always honor SKIP first, even for NEW rows!
    if (c.resolution === 'SKIP') {
      skipped += 1;
      continue;
    }
    if (c.matchKind === 'NEW') {
      next.push(c.incoming);
      changedQuestions.push(c.incoming);
      added += 1;
      continue;
    }
    if (c.resolution === 'OVERWRITE' && c.existingMatch) {
      const idx = next.findIndex((q) => q.id === c.existingMatch!.id);
      if (idx >= 0) {
        const merged = { ...c.incoming, id: c.existingMatch.id };
        next[idx] = merged;
        changedQuestions.push(merged);
        overwritten += 1;
      } else {
        next.push(c.incoming);
        changedQuestions.push(c.incoming);
        added += 1;
      }
    } else {
      // KEEP_BOTH: ensure unique ID so it never collides
      const uniqueId = next.some((q) => q.id === c.incoming.id)
        ? `${c.incoming.id}_DUP_${Date.now()}_${added}`
        : c.incoming.id;
      const copy = { ...c.incoming, id: uniqueId };
      next.push(copy);
      changedQuestions.push(copy);
      added += 1;
    }
  }

  return { nextQuestions: next, changedQuestions, added, overwritten, skipped };
}

function questionToExcelRow(q: QuestionRecord, includeAnswerKeys = true): Record<string, string | number | boolean> {
  const opt = (idx: number) => q.options?.[idx];
  const base: Record<string, string | number | boolean> = {
    ID: q.id,
    Type: q.typeId,
    Subject: q.subjectTag ?? 'General',
    Difficulty: q.difficulty ?? 'MEDIUM',
    TimerSec: q.timerDurationSeconds ?? 30,
    AutoStart: Boolean(q.autoStartTimer),
    MediaAsset: q.mediaAssetId ?? '',
    Prompt_MR: q.prompt.mr ?? '',
    Prompt_HI: q.prompt.hi ?? '',
    Prompt_EN: q.prompt.en ?? '',
    OptA_MR: opt(0)?.label.mr ?? '',
    OptA_EN: opt(0)?.label.en ?? '',
    OptB_MR: opt(1)?.label.mr ?? '',
    OptB_EN: opt(1)?.label.en ?? '',
    OptC_MR: opt(2)?.label.mr ?? '',
    OptC_EN: opt(2)?.label.en ?? '',
    OptD_MR: opt(3)?.label.mr ?? '',
    OptD_EN: opt(3)?.label.en ?? '',
  };
  if (includeAnswerKeys) {
    base.CorrectKeys = (q.secretPayload.correctOptionIds ?? []).join('|');
    base.AnswerKey_MR = q.secretPayload.officialAnswerDisplay?.mr ?? '';
    base.AnswerKey_EN = q.secretPayload.officialAnswerDisplay?.en ?? '';
    base.HostNotes = q.secretPayload.hostNotes?.en ?? q.secretPayload.hostNotes?.mr ?? '';
  }
  return base;
}

/**
 * Builds an offline Excel (.xlsx) ArrayBuffer for either Questions-Only or Multi-Sheet Selective Export.
 */
export function buildExcelWorkbookBuffer(params: {
  questions?: QuestionRecord[];
  teams?: TeamRecord[];
  rounds?: RoundConfig[];
  teamScores?: Record<string, number>;
  includeAnswerKeys?: boolean;
}): Uint8Array {
  const wb = XLSX.utils.book_new();
  const includeKeys = params.includeAnswerKeys ?? true;

  if (params.questions && params.questions.length > 0) {
    const wsQ = XLSX.utils.json_to_sheet(params.questions.map((q) => questionToExcelRow(q, includeKeys)));
    XLSX.utils.book_append_sheet(wb, wsQ, 'Questions');
  }
  if (params.teams && params.teams.length > 0) {
    const wsT = XLSX.utils.json_to_sheet(
      params.teams.map((t) => ({
        ID: t.id,
        TableBadge: t.tableBadge ?? '',
        TeamName: t.teamName,
        SchoolName: t.schoolName,
        Members: (t.members ?? []).map((m) => m.fullName).join(', '),
        ScorePts: params.teamScores ? (params.teamScores[t.id] ?? 0) / 2 : 0,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsT, 'Teams');
  }
  if (params.rounds && params.rounds.length > 0) {
    const wsR = XLSX.utils.json_to_sheet(
      params.rounds.map((r) => ({
        ID: r.id,
        Index: r.index,
        Title_MR: r.title.mr ?? '',
        Title_EN: r.title.en ?? '',
        Mode: r.mode,
        TimerSec: r.timerDurationSeconds ?? 30,
        QuestionCount: (r.questionIds ?? []).length,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsR, 'Rounds');
  }

  if (wb.SheetNames.length === 0) {
    const wsEmpty = XLSX.utils.json_to_sheet([questionToExcelRow({
      id: 'SAMPLE_Q1',
      typeId: 'MCQ_SINGLE',
      subjectTag: 'Science',
      difficulty: 'EASY',
      timerDurationSeconds: 30,
      prompt: { mr: 'पाण्याचे रासायनिक सूत्र काय आहे?', hi: 'पानी का रासायनिक सूत्र क्या है?', en: 'What is the chemical formula of water?' },
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'H2O', en: 'H2O' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'CO2', en: 'CO2' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'O2', en: 'O2' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'NaCl', en: 'NaCl' } },
      ],
      secretPayload: { correctOptionIds: ['A'], officialAnswerDisplay: { mr: 'पर्याय A: H2O', en: 'Option A: H2O' } },
    })]);
    XLSX.utils.book_append_sheet(wb, wsEmpty, 'Questions');
  }

  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}

/**
 * Parses an uploaded Excel (.xlsx/.xls) ArrayBuffer into validated QuestionImportCandidates
 * ready for the Deduplication Review modal.
 */
export function parseExcelQuestionsBuffer(
  buffer: ArrayBuffer | Uint8Array,
  existingQuestions: QuestionRecord[]
): QuestionImportParseResult {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('question')) || wb.SheetNames[0];
  if (!sheetName) {
    return { candidates: [], errors: [{ rowNumber: 0, message: 'Workbook contains no sheets.' }] };
  }
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[sheetName], { defval: '' });
  const validIncoming: Array<{ rowNumber: number; record: QuestionRecord }> = [];
  const errors: Array<{ rowNumber: number; message: string }> = [];

  rows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // 1-based Excel row with header
    const mr = String(raw.Prompt_MR ?? raw.PromptMR ?? raw.prompt_mr ?? '').trim();
    const en = String(raw.Prompt_EN ?? raw.PromptEN ?? raw.prompt_en ?? '').trim();
    const hi = String(raw.Prompt_HI ?? raw.PromptHI ?? raw.prompt_hi ?? '').trim();
    if (!mr && !en && !hi) {
      errors.push({ rowNumber, message: 'Missing prompt text (Prompt_MR or Prompt_EN).' });
      return;
    }

    const typeId = (String(raw.Type ?? raw.typeId ?? 'MCQ_SINGLE').trim() || 'MCQ_SINGLE') as QuestionTypeId;
    const subjectTag = String(raw.Subject ?? raw.subjectTag ?? 'General').trim() || 'General';
    const rawDiff = String(raw.Difficulty ?? 'MEDIUM').trim().toUpperCase();
    const difficulty = (['EASY', 'MEDIUM', 'HARD'].includes(rawDiff) ? rawDiff : 'MEDIUM') as 'EASY' | 'MEDIUM' | 'HARD';
    const timerSec = Math.max(5, Math.min(300, Number(raw.TimerSec ?? raw.Timer ?? raw.Timer_Sec) || 30));
    const autoStartTimer = String(raw.AutoStart ?? raw.Auto_Start).toLowerCase() === 'true' || raw.AutoStart === true || raw.AutoStart === 1;

    const buildOpt = (key: string, mrVal: any, enVal: any) => {
      const m = String(mrVal ?? '').trim();
      const e = String(enVal ?? '').trim();
      if (!m && !e) return null;
      return { optionId: key, displayKey: key, label: { mr: m || e, hi: m || e, en: e || m } };
    };

    const optAFallback = raw.OptA ?? raw.Option_A ?? raw['Option A'];
    const optBFallback = raw.OptB ?? raw.Option_B ?? raw['Option B'];
    const optCFallback = raw.OptC ?? raw.Option_C ?? raw['Option C'];
    const optDFallback = raw.OptD ?? raw.Option_D ?? raw['Option D'];

    const options = [
      buildOpt('A', raw.OptA_MR ?? optAFallback, raw.OptA_EN ?? optAFallback),
      buildOpt('B', raw.OptB_MR ?? optBFallback, raw.OptB_EN ?? optBFallback),
      buildOpt('C', raw.OptC_MR ?? optCFallback, raw.OptC_EN ?? optCFallback),
      buildOpt('D', raw.OptD_MR ?? optDFallback, raw.OptD_EN ?? optDFallback),
    ].filter((x): x is NonNullable<typeof x> => x !== null);

    const correctKeysRaw = String(raw.CorrectKeys ?? raw.CorrectKey ?? raw.Correct_Key ?? raw['Correct Key'] ?? 'A').trim();
    const correctOptionIds = correctKeysRaw
      .split(/[|,]/)
      .map((k) => k.trim().toUpperCase())
      .filter((k) => options.length === 0 || options.some((o) => o.optionId === k));

    const ansMr = String(raw.AnswerKey_MR ?? raw.Official_Answer_MR ?? raw.Official_Answer ?? raw['Official Answer'] ?? raw.AnswerDisplay ?? '').trim();
    const ansEn = String(raw.AnswerKey_EN ?? raw.Official_Answer_EN ?? raw.Official_Answer ?? raw['Official Answer'] ?? raw.AnswerDisplay ?? '').trim();
    const hostNotes = String(raw.HostNotes ?? raw.Host_Notes ?? raw.Host_Clue ?? '').trim();
    const didYouKnowText = String(raw.Did_You_Know ?? raw['Did You Know'] ?? raw.DidYouKnow ?? '').trim();
    const mediaAssetRaw = String(raw.MediaAsset ?? raw.mediaAssetId ?? raw.Media ?? '').trim();

    const record: QuestionRecord = {
      id: String(raw.ID ?? raw.Question_ID ?? '').trim() || `XLSX_${Date.now()}_${idx}`,
      typeId,
      subjectTag,
      difficulty,
      timerDurationSeconds: timerSec,
      autoStartTimer,
      ...(mediaAssetRaw ? { mediaAssetId: mediaAssetRaw } : {}),
      prompt: { mr: mr || en || hi, hi: hi || mr || en, en: en || mr || hi },
      options,
      secretPayload: {
        correctOptionIds: correctOptionIds.length > 0 ? correctOptionIds : undefined,
        officialAnswerDisplay: {
          mr: ansMr || ansEn || `पर्याय ${correctOptionIds.join(', ') || '—'}`,
          en: ansEn || ansMr || `Option ${correctOptionIds.join(', ') || '—'}`,
        },
        ...(didYouKnowText ? { didYouKnow: { mr: didYouKnowText, en: didYouKnowText, hi: didYouKnowText } } : {}),
        hostNotes: hostNotes ? { mr: hostNotes, en: hostNotes } : undefined,
      },
      createdAtIso: new Date().toISOString().slice(0, 10),
    };

    validIncoming.push({ rowNumber, record });
  });

  const candidates = classifyQuestionDuplicates(validIncoming, existingQuestions);
  return { candidates, errors };
}
