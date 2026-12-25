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
    // P1-20: Strip scorecard/audit data when includeScorecard === false
    const exportedQuiz = selection.includeScorecard
      ? quiz
      : { ...quiz, teamScores: {}, attemptLog: [], auditLog: [] };
    zip.file('quiz.json', JSON.stringify(exportedQuiz, null, 2));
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
  const utf8Decoder = new TextDecoder('utf-8');
  const readUtf8 = async (entry: JSZip.JSZipObject | null | undefined): Promise<string | undefined> => {
    if (!entry) return undefined;
    const raw = await entry.async('uint8array');
    return utf8Decoder.decode(raw);
  };
  const zip = await JSZip.loadAsync(buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer), {
    decodeFileName: (bytes) => {
      if (typeof bytes === 'string') return bytes;
      if (bytes instanceof Uint8Array) return utf8Decoder.decode(bytes);
      if (Array.isArray(bytes)) {
        return typeof bytes[0] === 'number'
          ? utf8Decoder.decode(new Uint8Array(bytes as unknown as number[]))
          : bytes.join('');
      }
      return String(bytes);
    },
  });
  const manifestEntry =
    zip.file('manifest.json') ||
    Object.values(zip.files).find((f) => !f.dir && f.name.toLowerCase().endsWith('manifest.json'));
  const manifestText = await readUtf8(manifestEntry);
  if (!manifestText) {
    throw new Error('Invalid .pmquiz.zip archive: missing manifest.json');
  }
  const manifest = JSON.parse(manifestText) as PackageManifestV2;

  const readJson = async <T,>(name: string, fallback: T): Promise<T> => {
    const f = zip.file(name);
    if (!f) return fallback;
    const txt = await readUtf8(f);
    return txt ? (JSON.parse(txt) as T) : fallback;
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

  // 1. Quiz (P1-20: compare status, questions, attempts, and scores so live/completed conflicts are never missed!)
  if (parsed.quiz) {
    const found = existing.quizzes.find((q) => q.id === parsed.quiz!.id);
    const isIdentical = Boolean(
      found &&
        found.title === parsed.quiz.title &&
        found.status === parsed.quiz.status &&
        found.rounds.length === parsed.quiz.rounds.length &&
        found.questions.length === parsed.quiz.questions.length &&
        (found.attemptLog?.length || 0) === (parsed.quiz.attemptLog?.length || 0) &&
        JSON.stringify(found.teamScores || {}) === JSON.stringify(parsed.quiz.teamScores || {})
    );
    summaries.push({
      entityType: 'QUIZ',
      newCount: found ? 0 : 1,
      identicalCount: isIdentical ? 1 : 0,
      conflictCount: found && !isIdentical ? 1 : 0,
      conflictIds: found && !isIdentical ? [parsed.quiz.id] : [],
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

  // Sheet 4: Subject Breakdown
  const subjMap = new Map<string, { total: number; correct: number; wrong: number; speedSum: number }>();
  for (const a of quiz.attemptLog || []) {
    const q = qById.get(a.questionId);
    const subj = q?.subjectTag || 'General';
    const cur = subjMap.get(subj) || { total: 0, correct: 0, wrong: 0, speedSum: 0 };
    cur.total += 1;
    if (a.outcome === 'CORRECT') cur.correct += 1;
    else cur.wrong += 1;
    cur.speedSum += a.responseSec || 0;
    subjMap.set(subj, cur);
  }
  const subjectRows = Array.from(subjMap.entries()).map(([subject, s]) => ({
    Subject: subject,
    Attempts: s.total,
    Correct: s.correct,
    Wrong: s.wrong,
    'Accuracy %': s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    'Avg Response (sec)': s.total > 0 ? Number((s.speedSum / s.total).toFixed(1)) : 0,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(subjectRows.length > 0 ? subjectRows : [{ Subject: 'No attempts yet', Attempts: 0 }]),
    'Subject_Breakdown'
  );

  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}

/**
 * Exports a 5-sheet Master All-in-One Excel Workbook (.xlsx) for a complete Quiz:
 * Quiz_Overview, Rounds_&_Matches, Teams_&_POCs, Questions_Bank, Scorecard_Audit.
 */
export function buildMasterAllInOneExcelWorkbook(
  quiz: StoredQuizRecord,
  includeAnswerKeys = true
): Uint8Array {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Quiz Overview
  const overviewRows = [
    { Field: 'Quiz Title', Value: quiz.title },
    { Field: 'Organization', Value: quiz.organizationName },
    { Field: 'Year', Value: quiz.year },
    { Field: 'Venue', Value: quiz.venue || '—' },
    { Field: 'Status', Value: quiz.status || 'OPEN' },
    { Field: 'Total Rounds', Value: quiz.rounds.length },
    { Field: 'Total Matches', Value: quiz.rounds.reduce((s, r) => s + (r.matches?.length || 1), 0) },
    { Field: 'Total Questions', Value: quiz.questions.length },
    { Field: 'Total Teams', Value: quiz.teams.length },
    { Field: 'Exported At', Value: new Date().toLocaleString() },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(overviewRows), 'Quiz_Overview');

  // Sheet 2: Rounds & Matches
  const rmRows: any[] = [];
  for (const r of quiz.rounds || []) {
    const matches = r.matches && r.matches.length > 0 ? r.matches : [{ id: `${r.id}_M1`, index: 1, title: 'Main Match', status: 'PENDING', participantSlotIds: [], questionIds: r.questionIds }];
    for (const m of matches) {
      rmRows.push({
        'Round #': r.index,
        'Round Title': r.title?.en || r.title?.mr || `Round ${r.index}`,
        'Round Mode': r.mode,
        'Match': m.title,
        'Match Status': m.status,
        'Teams Count': m.participantSlotIds.length,
        'Questions Count': m.questionIds.length,
        'Timer (sec)': r.timerDurationSeconds || 30,
      });
    }
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rmRows), 'Rounds_Matches');

  // Sheet 3: Teams & POCs
  const teamRows = (quiz.teams || []).map((t, idx) => ({
    'Fixture Slot': t.fixtureSlotCode ? `Team ${t.fixtureSlotCode}` : `Slot ${idx + 1}`,
    'Team Name': t.teamName,
    School: t.schoolName,
    Participants: (t.members || []).map((m) => (m.isCaptain ? `${m.fullName} (C)` : m.fullName)).join(', '),
    'POC 1 Name': t.pocs?.[0]?.name || t.contactTeacher || '',
    'POC 1 Mobile': t.pocs?.[0]?.mobile || t.contactPhone || '',
    'POC 2 Name': t.pocs?.[1]?.name || '',
    'POC 2 Mobile': t.pocs?.[1]?.mobile || '',
    'Current Score': (quiz.teamScores?.[t.id] || 0) / 2,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(teamRows), 'Teams_POCs');

  // Sheet 4: Questions Bank
  const qRows = (quiz.questions || []).map((q, idx) => {
    const row: Record<string, any> = {
      '#': idx + 1,
      ID: q.id,
      Type: q.typeId,
      Subject: q.subjectTag || 'General',
      Difficulty: q.difficulty || 'MEDIUM',
      'Timer (s)': q.timerDurationSeconds || 30,
      'Prompt (Marathi)': q.prompt?.mr || '',
      'Prompt (Hindi)': q.prompt?.hi || '',
      'Prompt (English)': q.prompt?.en || '',
      'Option A': q.options?.[0]?.label?.en || q.options?.[0]?.label?.mr || '',
      'Option B': q.options?.[1]?.label?.en || q.options?.[1]?.label?.mr || '',
      'Option C': q.options?.[2]?.label?.en || q.options?.[2]?.label?.mr || '',
      'Option D': q.options?.[3]?.label?.en || q.options?.[3]?.label?.mr || '',
    };
    if (includeAnswerKeys) {
      row['Correct Key'] = (q.secretPayload?.correctOptionIds || []).join(',');
      row['Official Answer'] = q.secretPayload?.officialAnswerDisplay?.en || q.secretPayload?.officialAnswerDisplay?.mr || '';
      row['Did You Know'] = q.secretPayload?.didYouKnow?.en || q.secretPayload?.didYouKnow?.mr || '';
    }
    return row;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(qRows), 'Questions_Bank');

  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}

/**
 * Exports Questions as a UTF-8 with BOM (.csv) file so Marathi & Hindi Devanagari open cleanly in Excel/Sheets!
 */
export function buildQuestionsCsvBuffer(questions: QuestionRecord[], includeAnswerKeys = true): Uint8Array {
  const esc = (val: any) => {
    const s = String(val ?? '').replace(/\r?\n/g, ' ');
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const headers = [
    'ID', 'Type', 'Subject', 'Difficulty', 'Timer',
    'Prompt_MR', 'Prompt_HI', 'Prompt_EN',
    'Option_A', 'Option_B', 'Option_C', 'Option_D',
    ...(includeAnswerKeys ? ['Correct_Key', 'Official_Answer_MR', 'Official_Answer_EN', 'Did_You_Know'] : []),
  ];
  const lines = [headers.join(',')];
  for (const q of questions) {
    const cols = [
      q.id, q.typeId, q.subjectTag || 'General', q.difficulty || 'MEDIUM', q.timerDurationSeconds || 30,
      q.prompt?.mr || '', q.prompt?.hi || '', q.prompt?.en || '',
      q.options?.[0]?.label?.mr || q.options?.[0]?.label?.en || '',
      q.options?.[1]?.label?.mr || q.options?.[1]?.label?.en || '',
      q.options?.[2]?.label?.mr || q.options?.[2]?.label?.en || '',
      q.options?.[3]?.label?.mr || q.options?.[3]?.label?.en || '',
      ...(includeAnswerKeys
        ? [
            (q.secretPayload?.correctOptionIds || []).join('|'),
            q.secretPayload?.officialAnswerDisplay?.mr || '',
            q.secretPayload?.officialAnswerDisplay?.en || '',
            q.secretPayload?.didYouKnow?.en || q.secretPayload?.didYouKnow?.mr || '',
          ]
        : []),
    ];
    lines.push(cols.map(esc).join(','));
  }
  return new TextEncoder().encode('\uFEFF' + lines.join('\r\n'));
}

/**
 * Exports portable structured JSON backup (Full Quiz, Questions Only, or Teams Only).
 */
export function buildStructuredJsonExport(params: {
  scope: 'FULL_QUIZ' | 'QUESTIONS_ONLY' | 'TEAMS_ONLY';
  quiz?: StoredQuizRecord;
  questions?: QuestionRecord[];
  teams?: TeamRecord[];
  redactKeys?: boolean;
}): Uint8Array {
  const cleanQuestions = (qs: QuestionRecord[]) =>
    params.redactKeys
      ? qs.map((q) => ({ ...q, secretPayload: { officialAnswerDisplay: { mr: '', en: '' } } }))
      : qs;

  const payload: any = {
    schemaVersion: '2.0',
    app: 'PrashnaManjusha',
    exportedAtIso: new Date().toISOString(),
    scope: params.scope,
  };
  if (params.scope === 'FULL_QUIZ' && params.quiz) {
    payload.quiz = {
      ...params.quiz,
      questions: cleanQuestions(params.quiz.questions || []),
    };
  } else if (params.scope === 'QUESTIONS_ONLY') {
    payload.questions = cleanQuestions(params.questions || []);
  } else if (params.scope === 'TEAMS_ONLY') {
    payload.teams = params.teams || [];
  }
  return new TextEncoder().encode(JSON.stringify(payload, null, 2));
}

/**
 * Parses a structured JSON export back into typed Quiz, Questions, or Teams for guarded import.
 */
export function parseStructuredJsonImport(jsonText: string): {
  kind: 'QUIZ' | 'QUESTIONS' | 'TEAMS';
  quiz?: StoredQuizRecord;
  questions?: QuestionRecord[];
  teams?: TeamRecord[];
} {
  const parsed = JSON.parse(jsonText);
  if (Array.isArray(parsed)) {
    if (parsed[0]?.prompt) return { kind: 'QUESTIONS', questions: parsed };
    if (parsed[0]?.teamName) return { kind: 'TEAMS', teams: parsed };
  }
  if (parsed?.quiz && parsed.quiz.id && Array.isArray(parsed.quiz.rounds)) {
    return { kind: 'QUIZ', quiz: parsed.quiz };
  }
  if (Array.isArray(parsed?.questions) && parsed.questions.length > 0) {
    return { kind: 'QUESTIONS', questions: parsed.questions };
  }
  if (Array.isArray(parsed?.teams) && parsed.teams.length > 0) {
    return { kind: 'TEAMS', teams: parsed.teams };
  }
  throw new Error('Unrecognized JSON structure. Expected PrashnaManjusha Quiz, Questions, or Teams JSON.');
}

/**
 * Generates a standalone, print-ready A4 HTML Question Paper (Host Key Edition or Student Practice Edition).
 */
export function buildPrintableQuestionPaperHtml(params: {
  title: string;
  organizationName: string;
  questions: QuestionRecord[];
  includeAnswerKeys: boolean;
  includeCluesAndFacts: boolean;
  language: 'mr' | 'hi' | 'en';
}): Uint8Array {
  const { title, organizationName, questions, includeAnswerKeys, includeCluesAndFacts, language } = params;
  const escHtml = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  const pick = (lt?: { mr?: string; hi?: string; en?: string }) =>
    escHtml((lt?.[language] && lt[language]!.trim()) || lt?.mr || lt?.en || lt?.hi || '');
  const editionBadge = includeAnswerKeys ? 'HOST ANSWER KEY EDITION (CONFIDENTIAL)' : 'PARTICIPANT / PRACTICE PAPER';

  const itemsHtml = questions
    .map((q, idx) => {
      const optsHtml =
        q.options && q.options.length > 0
          ? `<div class="opts">${q.options
              .map((o) => {
                const isCorr = includeAnswerKeys && q.secretPayload?.correctOptionIds?.includes(o.optionId);
                return `<div class="opt ${isCorr ? 'corr' : ''}"><strong>${escHtml(o.displayKey)}.</strong> ${pick(o.label)}</div>`;
              })
              .join('')}</div>`
          : '';
      const keyHtml = includeAnswerKeys
        ? `<div class="ans"><strong>Official Answer:</strong> ${pick(q.secretPayload?.officialAnswerDisplay)}</div>`
        : '';
      const factHtml =
        includeCluesAndFacts && (pick(q.secretPayload?.didYouKnow) || pick(q.secretPayload?.hostClue))
          ? `<div class="fact">${pick(q.secretPayload?.didYouKnow) || pick(q.secretPayload?.hostClue)}</div>`
          : '';
      return `<article class="q-item"><div class="q-meta"><span>Q${idx + 1}</span><span>${escHtml(q.subjectTag || 'General')} · ${escHtml(q.difficulty || 'MEDIUM')} · ${escHtml(q.typeId)} · ${q.timerDurationSeconds || 30}s</span></div><div class="q-stem">${pick(q.prompt)}</div>${optsHtml}${keyHtml}${factHtml}</article>`;
    })
    .join('');

  const html = `<!DOCTYPE html><html lang="${escHtml(language)}"><head><meta charset="utf-8"/><title>${escHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
  <link href="https://fonts.googleapis.com/css2?family=Anek+Devanagari:wght@400..700&family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet"/>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; font-family: 'Inter', 'Anek Devanagari', sans-serif; color: #16181d; background: #f6f5f1; line-height: 1.52; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; padding: 36px 42px; border: 1px solid #dfdcd4; }
    header { border-bottom: 2px solid #8c602b; padding-bottom: 14px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; }
    h1 { font-family: 'Plus Jakarta Sans', 'Anek Devanagari', sans-serif; font-size: 22px; margin: 4px 0 0 0; }
    .org { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #8c602b; font-weight: 700; }
    .badge { font-size: 11px; padding: 4px 10px; border: 1px solid #8c602b; color: #8c602b; border-radius: 4px; font-weight: 700; }
    .q-item { padding: 12px 0; border-bottom: 1px solid #eceae4; break-inside: avoid; }
    .q-meta { display: flex; justify-content: space-between; font-size: 11px; color: #5f6673; font-weight: 600; margin-bottom: 4px; }
    .q-stem { font-size: 15px; font-weight: 600; margin-bottom: 8px; }
    .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 13.5px; margin-bottom: 6px; }
    .opt { padding: 5px 8px; border: 1px solid #e2dfd7; border-radius: 5px; }
    .opt.corr { background: #ebf6ef; border-color: #1e6a40; color: #144d2d; font-weight: 600; }
    .ans { font-size: 13px; color: #1e6a40; margin-top: 4px; }
    .fact { font-size: 12px; color: #4b5262; font-style: italic; margin-top: 3px; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 0; } }
  </style></head><body><div class="sheet"><header><div><div class="org">${organizationName}</div><h1>${title} (${questions.length} Questions)</h1></div><span class="badge">${editionBadge}</span></header>${itemsHtml}</div></body></html>`;
  return new TextEncoder().encode(html);
}

/**
 * Generates a ready-to-fill Blank Questions Starter Template (.xlsx) with 2 bilingual sample rows & instructions.
 */
export function buildBlankQuestionsTemplateExcel(): Uint8Array {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      ID: 'Q_CUSTOM_01',
      Type: 'MCQ_SINGLE',
      Subject: 'Science',
      Difficulty: 'EASY',
      Timer: 30,
      Prompt_MR: 'पाण्याचे रासायनिक सूत्र काय आहे?',
      Prompt_EN: 'What is the chemical formula of water?',
      Option_A: 'H2O',
      Option_B: 'CO2',
      Option_C: 'O2',
      Option_D: 'NaCl',
      Correct_Key: 'A',
      Official_Answer: 'H2O',
      Did_You_Know: 'Water expands when it freezes.',
    },
    {
      ID: 'Q_CUSTOM_02',
      Type: 'OPEN_ENDED',
      Subject: 'History',
      Difficulty: 'MEDIUM',
      Timer: 30,
      Prompt_MR: 'भारताचे पहिले राष्ट्रपती कोण होते?',
      Prompt_EN: 'Who was the first President of India?',
      Option_A: '',
      Option_B: '',
      Option_C: '',
      Option_D: '',
      Correct_Key: '',
      Official_Answer: 'Dr. Rajendra Prasad',
      Did_You_Know: 'He served two full terms from 1950 to 1962.',
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sampleRows), 'Questions');
  const guideRows = [
    { Column: 'Type', Allowed_Values: 'MCQ_SINGLE, MCQ_MULTI, TRUE_FALSE, OPEN_ENDED, CLUES, WAGER, WORD_REVEAL' },
    { Column: 'Difficulty', Allowed_Values: 'EASY, MEDIUM, HARD' },
    { Column: 'Correct_Key', Allowed_Values: 'A / B / C / D (for MCQ_MULTI separate by comma e.g. A,C)' },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(guideRows), 'Instructions');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}

/**
 * Generates a ready-to-fill Blank Teams & Multi-POCs Starter Template (.xlsx).
 */
export function buildBlankTeamsTemplateExcel(): Uint8Array {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      'Team ID': 'TEAM_NEW_01',
      'Team Name': 'Shivneri House',
      'School / Institution': 'Bal Vidyamandir High School, Parbhani',
      'Table Badge': 'Table 1',
      Participants: 'Aarav Deshmukh, Ananya Joshi',
      'POC 1 Name': 'Prof. Deshpande',
      'POC 1 Role': 'Teacher-in-Charge',
      'POC 1 Mobile': '9822001122',
      'POC 2 Name': 'Mrs. Kulkarni',
      'POC 2 Role': 'Alternate POC',
      'POC 2 Mobile': '9822003344',
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sampleRows), 'Teams_POCs');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}
