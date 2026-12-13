import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import type {
  QuestionRecord,
  StageTemplateConfig,
  TeamPocContact,
  TeamRecord,
} from '@quiz/contracts';
import type { StoredQuizRecord } from '../renderer/views/QuizzesHubView';

export interface PackageManifestV2 {
  schemaVersion: '2.0';
  app: 'PrashnaManjusha';
  exportedAtIso: string;
  scope: 'COMPLETE_QUIZ' | 'GLOBAL_LIBRARY' | 'SELECTIVE';
  includedEntities: {
    quiz: boolean;
    questions: boolean;
    teams: boolean;
    scorecard: boolean;
    stageTemplates: boolean;
    printTemplates: boolean;
    assets: boolean;
  };
  counts: {
    quizzes: number;
    questions: number;
    teams: number;
    stageTemplates: number;
    printTemplates: number;
    assets: number;
  };
  assetManifest: Array<{ originalUrl: string; zipPath: string }>;
}

export interface PackageExportSelection {
  includeQuiz: boolean;
  includeQuestions: boolean;
  includeTeams: boolean;
  includeScorecard: boolean;
  includeStageTemplates: boolean;
  includePrintTemplates: boolean;
  includeAssets: boolean;
}

export interface ParsedQuizPackage {
  manifest: PackageManifestV2;
  quiz?: StoredQuizRecord;
  questions: QuestionRecord[];
  teams: TeamRecord[];
  stageTemplates: StageTemplateConfig[];
  printTemplates: any[];
  scorecard?: { teamScores: Record<string, number>; attemptLog: any[] };
  assets: Array<{ originalUrl: string; zipPath: string; bytes: Uint8Array }>;
}

export type ConflictResolutionPolicy = 'SKIP_EXISTING' | 'UPDATE_EXISTING' | 'IMPORT_AS_COPY';

export interface EntityDiffSummary {
  entityType: 'QUIZ' | 'QUESTION' | 'TEAM' | 'STAGE_TEMPLATE' | 'ASSET';
  newCount: number;
  identicalCount: number;
  conflictCount: number;
  conflictIds: string[];
}

export interface PackageDiffReport {
  summaries: EntityDiffSummary[];
  totalNew: number;
  totalIdentical: number;
  totalConflicts: number;
}

function collectReferencedAssetUrls(params: {
  quiz?: StoredQuizRecord;
  questions: QuestionRecord[];
  stageTemplates: StageTemplateConfig[];
}): string[] {
  const urls = new Set<string>();
  const addIfLocal = (u?: string) => {
    if (!u || typeof u !== 'string') return;
    const trimmed = u.trim();
    if (trimmed.startsWith('/assets/') || trimmed.startsWith('/api/v1/assets/')) {
      urls.add(trimmed);
    }
  };
  if (params.quiz?.stageBranding) {
    addIfLocal(params.quiz.stageBranding.schoolLogoUrl);
    addIfLocal(params.quiz.stageBranding.presidentPortraitUrl);
    addIfLocal(params.quiz.stageBranding.backgroundImageUrl);
  }
  for (const q of params.questions) {
    addIfLocal(q.mediaAssetId);
  }
  for (const tpl of params.stageTemplates) {
    addIfLocal(tpl.timerLoopUrl);
    addIfLocal(tpl.suspenseBedUrl);
    if (tpl.customCueUrls) {
      Object.values(tpl.customCueUrls).forEach(addIfLocal);
    }
  }
  return Array.from(urls);
}

/**
 * Builds a complete, self-contained .pmquiz.zip archive with manifest, JSON payloads,
 * and embedded binary assets (images, audio, branding).
 */
export async function buildCompleteQuizZipArchive(params: {
  quiz?: StoredQuizRecord;
  questions: QuestionRecord[];
  teams: TeamRecord[];
  stageTemplates: StageTemplateConfig[];
  printTemplates?: any[];
  selection: PackageExportSelection;
  fetchAssetBytes?: (url: string) => Promise<Uint8Array | null>;
}): Promise<Uint8Array> {
  const zip = new JSZip();
  const { quiz, questions, teams, stageTemplates, printTemplates = [], selection, fetchAssetBytes } = params;

  const assetManifest: Array<{ originalUrl: string; zipPath: string }> = [];
  if (selection.includeAssets && fetchAssetBytes) {
    const urls = collectReferencedAssetUrls({ quiz, questions, stageTemplates });
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      try {
        const bytes = await fetchAssetBytes(url);
        if (bytes && bytes.length > 0) {
          const safeName = decodeURIComponent(url.split('/').pop() || `asset_${i}`).replace(/[^a-zA-Z0-9._-]/g, '_');
          const zipPath = `assets/${i}_${safeName}`;
          zip.file(zipPath, bytes);
          assetManifest.push({ originalUrl: url, zipPath });
        }
      } catch {
        // Skip unreachable asset cleanly
      }
    }
  }

  const manifest: PackageManifestV2 = {
    schemaVersion: '2.0',
    app: 'PrashnaManjusha',
    exportedAtIso: new Date().toISOString(),
    scope: selection.includeQuiz ? 'COMPLETE_QUIZ' : 'SELECTIVE',
    includedEntities: {
      quiz: Boolean(selection.includeQuiz && quiz),
      questions: selection.includeQuestions,
      teams: selection.includeTeams,
      scorecard: Boolean(selection.includeScorecard && quiz),
      stageTemplates: selection.includeStageTemplates,
      printTemplates: selection.includePrintTemplates,
      assets: selection.includeAssets,
    },
    counts: {
      quizzes: selection.includeQuiz && quiz ? 1 : 0,
      questions: selection.includeQuestions ? questions.length : 0,
      teams: selection.includeTeams ? teams.length : 0,
      stageTemplates: selection.includeStageTemplates ? stageTemplates.length : 0,
      printTemplates: selection.includePrintTemplates ? printTemplates.length : 0,
      assets: assetManifest.length,
    },
    assetManifest,
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  if (selection.includeQuiz && quiz) {
    zip.file('quiz.json', JSON.stringify(quiz, null, 2));
  }
  if (selection.includeQuestions) {
    zip.file('questions.json', JSON.stringify(questions, null, 2));
  }
  if (selection.includeTeams) {
    zip.file('teams.json', JSON.stringify(teams, null, 2));
  }
  if (selection.includeScorecard && quiz) {
    zip.file(
      'scorecard_and_audit.json',
      JSON.stringify({ teamScores: quiz.teamScores || {}, attemptLog: quiz.attemptLog || [] }, null, 2)
    );
  }
  if (selection.includeStageTemplates) {
    zip.file('stage_templates.json', JSON.stringify(stageTemplates, null, 2));
  }
  if (selection.includePrintTemplates) {
    zip.file('print_templates.json', JSON.stringify(printTemplates, null, 2));
  }

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/**
 * Inspects a .pmquiz.zip archive without mutating any application state.
 */
export async function inspectZipPackageBuffer(buffer: ArrayBuffer | Uint8Array): Promise<ParsedQuizPackage> {
  const zip = await JSZip.loadAsync(buffer);
  const manifestText = await zip.file('manifest.json')?.async('string');
  if (!manifestText) {
    throw new Error('Invalid .pmquiz.zip archive: missing manifest.json');
  }
  const manifest = JSON.parse(manifestText) as PackageManifestV2;

  const readJson = async <T,>(name: string, fallback: T): Promise<T> => {
    const f = zip.file(name);
    if (!f) return fallback;
    return JSON.parse(await f.async('string')) as T;
  };

  const quiz = await readJson<StoredQuizRecord | undefined>('quiz.json', undefined);
  const questions = await readJson<QuestionRecord[]>('questions.json', []);
  const teams = await readJson<TeamRecord[]>('teams.json', []);
  const stageTemplates = await readJson<StageTemplateConfig[]>('stage_templates.json', []);
  const printTemplates = await readJson<any[]>('print_templates.json', []);
  const scorecard = await readJson<{ teamScores: Record<string, number>; attemptLog: any[] } | undefined>(
    'scorecard_and_audit.json',
    undefined
  );

  const assets: Array<{ originalUrl: string; zipPath: string; bytes: Uint8Array }> = [];
  for (const entry of manifest.assetManifest || []) {
    const f = zip.file(entry.zipPath);
    if (f) {
      const bytes = await f.async('uint8array');
      assets.push({ originalUrl: entry.originalUrl, zipPath: entry.zipPath, bytes });
    }
  }

  return { manifest, quiz, questions, teams, stageTemplates, printTemplates, scorecard, assets };
}

/**
 * Computes a pre-import diff report so users never accidentally overwrite existing data.
 */
export function analyzePackageImportDiff(
  parsed: ParsedQuizPackage,
  existing: {
    quizzes: StoredQuizRecord[];
    questions: QuestionRecord[];
    teams: TeamRecord[];
    stageTemplates: StageTemplateConfig[];
  }
): PackageDiffReport {
  const summaries: EntityDiffSummary[] = [];

  // 1. Quiz
  if (parsed.quiz) {
    const found = existing.quizzes.find((q) => q.id === parsed.quiz!.id);
    summaries.push({
      entityType: 'QUIZ',
      newCount: found ? 0 : 1,
      identicalCount: found && found.title === parsed.quiz.title && found.rounds.length === parsed.quiz.rounds.length ? 1 : 0,
      conflictCount: found && (found.title !== parsed.quiz.title || found.rounds.length !== parsed.quiz.rounds.length) ? 1 : 0,
      conflictIds: found ? [parsed.quiz.id] : [],
    });
  }

  // 2. Questions
  if (parsed.questions.length > 0) {
    const existingById = new Map(existing.questions.map((q) => [q.id, q]));
    let newCount = 0;
    let identicalCount = 0;
    let conflictCount = 0;
    const conflictIds: string[] = [];
    for (const q of parsed.questions) {
      const ex = existingById.get(q.id);
      if (!ex) {
        newCount += 1;
      } else if ((ex.prompt?.mr || '') === (q.prompt?.mr || '') && (ex.prompt?.en || '') === (q.prompt?.en || '')) {
        identicalCount += 1;
      } else {
        conflictCount += 1;
        conflictIds.push(q.id);
      }
    }
    summaries.push({ entityType: 'QUESTION', newCount, identicalCount, conflictCount, conflictIds });
  }

  // 3. Teams
  if (parsed.teams.length > 0) {
    const existingById = new Map(existing.teams.map((t) => [t.id, t]));
    let newCount = 0;
    let identicalCount = 0;
    let conflictCount = 0;
    const conflictIds: string[] = [];
    for (const t of parsed.teams) {
      const ex = existingById.get(t.id);
      if (!ex) newCount += 1;
      else if (ex.teamName === t.teamName && ex.schoolName === t.schoolName) identicalCount += 1;
      else {
        conflictCount += 1;
        conflictIds.push(t.id);
      }
    }
    summaries.push({ entityType: 'TEAM', newCount, identicalCount, conflictCount, conflictIds });
  }

  // 4. Stage Templates
  if (parsed.stageTemplates.length > 0) {
    const existingById = new Map(existing.stageTemplates.map((t) => [t.id, t]));
    let newCount = 0;
    let identicalCount = 0;
    let conflictCount = 0;
    const conflictIds: string[] = [];
    for (const tpl of parsed.stageTemplates) {
      const ex = existingById.get(tpl.id);
      if (!ex) newCount += 1;
      else if (ex.name === tpl.name) identicalCount += 1;
      else {
        conflictCount += 1;
        conflictIds.push(tpl.id);
      }
    }
    summaries.push({ entityType: 'STAGE_TEMPLATE', newCount, identicalCount, conflictCount, conflictIds });
  }

  // 5. Assets
  if (parsed.assets.length > 0) {
    summaries.push({
      entityType: 'ASSET',
      newCount: parsed.assets.length,
      identicalCount: 0,
      conflictCount: 0,
      conflictIds: [],
    });
  }

  return {
    summaries,
    totalNew: summaries.reduce((s, x) => s + x.newCount, 0),
    totalIdentical: summaries.reduce((s, x) => s + x.identicalCount, 0),
    totalConflicts: summaries.reduce((s, x) => s + x.conflictCount, 0),
  };
}

/**
 * Exports Teams + Multi-POC contacts to Excel (.xlsx).
 */
export function buildTeamsExcelWorkbook(teams: TeamRecord[]): Uint8Array {
  const rows = teams.map((t, idx) => {
    const poc1 = t.pocs?.[0];
    const poc2 = t.pocs?.[1];
    return {
      'Sr No': idx + 1,
      'Team ID': t.id,
      'Fixture Slot': t.fixtureSlotCode ? `Team ${t.fixtureSlotCode}` : '',
      'Table Badge': t.tableBadge || `Table ${idx + 1}`,
      'Team Name': t.teamName,
      'School / Institution': t.schoolName,
      'Participants': (t.members || []).map((m) => m.fullName).join(', '),
      'POC 1 Name': poc1?.name || t.contactTeacher || '',
      'POC 1 Role': poc1?.role || 'Teacher-in-Charge',
      'POC 1 Mobile': poc1?.mobile || t.contactPhone || '',
      'POC 2 Name': poc2?.name || '',
      'POC 2 Role': poc2?.role || '',
      'POC 2 Mobile': poc2?.mobile || '',
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Teams_and_POCs');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}

/**
 * Parses Teams + Multi-POC contacts from Excel (.xlsx) or CSV.
 */
export function parseTeamsExcelBuffer(buffer: ArrayBuffer): TeamRecord[] {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);
  return rows
    .filter((r) => String(r['Team Name'] || r.teamName || '').trim())
    .map((r, idx) => {
      const pocs: TeamPocContact[] = [];
      const p1Name = String(r['POC 1 Name'] || r.contactTeacher || '').trim();
      const p1Mob = String(r['POC 1 Mobile'] || r.contactPhone || '').trim();
      if (p1Name || p1Mob) {
        pocs.push({
          id: `POC_IMP_${idx}_1`,
          name: p1Name,
          role: String(r['POC 1 Role'] || 'Teacher-in-Charge').trim(),
          mobile: p1Mob,
        });
      }
      const p2Name = String(r['POC 2 Name'] || '').trim();
      const p2Mob = String(r['POC 2 Mobile'] || '').trim();
      if (p2Name || p2Mob) {
        pocs.push({
          id: `POC_IMP_${idx}_2`,
          name: p2Name,
          role: String(r['POC 2 Role'] || 'Alternate POC').trim(),
          mobile: p2Mob,
        });
      }
      const membersRaw = String(r['Participants'] || r.members || '');
      return {
        id: String(r['Team ID'] || `TEAM_IMP_${Date.now()}_${idx}`),
        teamName: String(r['Team Name'] || r.teamName).trim(),
        schoolName: String(r['School / Institution'] || r.schoolName || '').trim() || 'School',
        tableBadge: String(r['Table Badge'] || `Table ${idx + 1}`).trim(),
        contactTeacher: pocs[0]?.name || undefined,
        contactPhone: pocs[0]?.mobile || undefined,
        pocs,
        members: membersRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((fullName, mIdx) => ({ id: `M_${idx}_${mIdx}`, fullName, isCaptain: mIdx === 0 })),
      };
    });
}

/**
 * Exports a 3-sheet Scorecard & Audit Workbook (.xlsx): Standings, Round Summary, and Attempt Audit Log.
 */
export function buildScorecardExcelWorkbook(quiz: StoredQuizRecord): Uint8Array {
  const wb = XLSX.utils.book_new();
  const teamById = new Map(quiz.teams.map((t) => [t.id, t]));
  const qById = new Map(quiz.questions.map((q) => [q.id, q]));

  // Sheet 1: Standings
  const standings = [...quiz.teams]
    .sort((a, b) => (quiz.teamScores?.[b.id] || 0) - (quiz.teamScores?.[a.id] || 0))
    .map((t, idx) => {
      const logs = (quiz.attemptLog || []).filter((a) => a.teamId === t.id);
      const poc = t.pocs?.[0];
      return {
        Rank: idx + 1,
        'Table': t.tableBadge || `Table ${idx + 1}`,
        'Team Name': t.teamName,
        'School': t.schoolName,
        'POC Name': poc?.name || t.contactTeacher || '',
        'POC Mobile': poc?.mobile || t.contactPhone || '',
        'Total Points': (quiz.teamScores?.[t.id] || 0) / 2,
        'Correct': logs.filter((a) => a.outcome === 'CORRECT').length,
        'Wrong': logs.filter((a) => a.outcome === 'WRONG').length,
      };
    });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(standings), 'Team_Standings');

  // Sheet 2: Rounds & Matches
  const matchTitleById = new Map<string, string>();
  (quiz.rounds || []).forEach((r) => {
    (r.matches || []).forEach((m) => matchTitleById.set(m.id, `R${r.index} · ${m.title}`));
  });
  const roundsRows = (quiz.rounds || []).map((r) => ({
    'Round #': r.index,
    'Title (EN)': r.title?.en || '',
    'Title (MR)': r.title?.mr || '',
    Mode: r.mode,
    'Matches Count': r.matches?.length || 1,
    'Questions Count': r.questionIds.length,
    'Timer (sec)': r.timerDurationSeconds || 30,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(roundsRows), 'Rounds');

  // Sheet 3: Attempt Audit Log (includes Match & Open-Ended Spoken Answers!)
  const auditRows = (quiz.attemptLog || []).map((a, idx) => {
    const t = teamById.get(a.teamId);
    const q = qById.get(a.questionId);
    return {
      'Sr No': idx + 1,
      'Match': a.matchId ? (matchTitleById.get(a.matchId) || a.matchId) : 'Main Match',
      'Question ID': a.questionId,
      'Question Prompt': q?.prompt?.en || q?.prompt?.mr || a.questionId,
      'Team': t?.teamName || a.teamId,
      'Outcome': a.outcome,
      'Spoken Answer (Open-Ended)': a.submittedAnswerText || '',
      'Points Delta': a.deltaHalfPoints / 2,
      'Passed': a.isPassed ? 'Yes' : 'No',
      'Response (sec)': a.responseSec,
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(auditRows), 'Audit_Log');

  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}
