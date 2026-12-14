import React, { useMemo, useState } from 'react';
import type { LanguageCode, QuestionRecord, StageTemplateConfig, TeamRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from './QuizzesHubView';
import {
  analyzePackageImportDiff,
  buildBlankQuestionsTemplateExcel,
  buildBlankTeamsTemplateExcel,
  buildCompleteQuizZipArchive,
  buildMasterAllInOneExcelWorkbook,
  buildPrintableQuestionPaperHtml,
  buildQuestionsCsvBuffer,
  buildScorecardExcelWorkbook,
  buildStructuredJsonExport,
  buildTeamsExcelWorkbook,
  inspectZipPackageBuffer,
  parseStructuredJsonImport,
  parseTeamsExcelBuffer,
  type ConflictResolutionPolicy,
  type PackageDiffReport,
  type ParsedQuizPackage,
} from '../../domain/UniversalPackageService';
import {
  applyDeduplicatedImport,
  buildExcelWorkbookBuffer,
  classifyQuestionDuplicates,
  parseExcelQuestionsBuffer,
  type DuplicateResolution,
  type QuestionImportCandidate,
} from '../../domain/ExcelAndDedupeService';
import { RiskConfirmDialog, type RiskConfirmSpec } from '../components/RiskConfirmDialog';

export interface ImportExportHubViewProps {
  quizzes: StoredQuizRecord[];
  activeQuizId: string;
  questionLibrary: QuestionRecord[];
  masterTeams: TeamRecord[];
  customStageTemplates: StageTemplateConfig[];
  onApplyZipImport: (parsed: ParsedQuizPackage, policy: ConflictResolutionPolicy) => Promise<void>;
  onApplyQuestionsExcelImport: (mergedQuestions: QuestionRecord[], targetQuizId?: string) => void;
  onApplyTeamsExcelImport: (teams: TeamRecord[], policy: ConflictResolutionPolicy) => void;
}

interface ActivityEntry {
  id: string;
  direction: 'EXPORT' | 'IMPORT';
  format: string;
  summary: string;
  timeLabel: string;
}

function triggerDownload(bytes: Uint8Array, filename: string, mime: string) {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ImportExportHubView: React.FC<ImportExportHubViewProps> = ({
  quizzes,
  activeQuizId,
  questionLibrary,
  masterTeams,
  customStageTemplates,
  onApplyZipImport,
  onApplyQuestionsExcelImport,
  onApplyTeamsExcelImport,
}) => {
  const [studioTab, setStudioTab] = useState<'EXPORT' | 'IMPORT' | 'TEMPLATES' | 'VAULT'>('EXPORT');
  const [vaultInfo, setVaultInfo] = useState<{
    appVersion: string;
    schemaVersion: number;
    dbSchemaVersion: number;
    storageMode: string;
    isPortableMode: boolean;
    dataDir: string;
    dbSizeBytes: number;
    downgradeWarning: string | null;
    backups: Array<{ filename: string; sizeBytes: number; createdAtIso: string }>;
  } | null>(null);
  const [vaultBusy, setVaultBusy] = useState(false);

  const refreshVaultInfo = async () => {
    try {
      const res = await fetch('/api/v1/system/info');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok) {
        setVaultInfo({
          appVersion: String(data.appVersion || '1.0.0'),
          schemaVersion: Number(data.schemaVersion || 1),
          dbSchemaVersion: Number(data.dbSchemaVersion || 1),
          storageMode: String(data.storageMode || 'DEV'),
          isPortableMode: Boolean(data.isPortableMode),
          dataDir: String(data.dataDir || ''),
          dbSizeBytes: Number(data.dbSizeBytes || 0),
          downgradeWarning: data.downgradeWarning || null,
          backups: Array.isArray(data.backups) ? data.backups : [],
        });
      }
    } catch {
      // ignore offline
    }
  };

  React.useEffect(() => {
    if (studioTab === 'VAULT') {
      void refreshVaultInfo();
    }
  }, [studioTab]);

  const handleRestoreVaultOrSqliteFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    const isVault = lower.endsWith('.pmvault.zip') || lower.endsWith('.zip');
    const isSqlite = lower.endsWith('.sqlite') || lower.endsWith('.db');
    if (!isVault && !isSqlite) {
      setFeedback({ kind: 'bad', text: 'Please select a .pmvault.zip Vault archive or a .sqlite database file.' });
      return;
    }

    setConfirmSpec({
      title: isVault ? 'Restore Complete Vault (.pmvault.zip)?' : 'Restore Raw SQLite Database (.sqlite)?',
      severity: 'danger',
      message: `This will replace the current local database with "${file.name}"${isVault ? ' and restore all uploaded media assets' : ''}.`,
      consequences: [
        'An automatic safety backup of your current SQLite database will be saved in backups/ BEFORE replacing anything.',
        'If this backup is from an older PrashnaManjusha version, schema migrations will run automatically.',
        'All open browser tabs (Conductor & Audience Projector) will reload cleanly once restored.',
      ],
      confirmLabel: 'Create Safety Backup & Restore',
      onConfirm: async () => {
        setConfirmSpec(null);
        setVaultBusy(true);
        try {
          const buf = await file.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let binary = '';
          const chunkSize = 0x8000;
          for (let i = 0; i < bytes.length; i += chunkSize) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
          }
          const base64Data = btoa(binary);
          const endpoint = isVault ? '/api/v1/system/restore/vault' : '/api/v1/system/restore/sqlite';
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename: file.name, base64Data }),
          });
          const data = await res.json();
          if (!res.ok || !data?.ok) {
            setFeedback({ kind: 'bad', text: data?.error || 'Database restore failed.' });
            return;
          }
          setFeedback({
            kind: 'ok',
            text: `Restored ${data.quizCount ?? 0} quizzes & ${data.questionCount ?? 0} questions cleanly (safety backup: ${data.safetyBackupFilename}). Reloading…`,
          });
          setTimeout(() => window.location.reload(), 900);
        } catch (err: any) {
          setFeedback({ kind: 'bad', text: `Restore error: ${err?.message || 'Unexpected error'}` });
        } finally {
          setVaultBusy(false);
        }
      },
    });
  };

  const handleRollbackBackup = (filename: string) => {
    setConfirmSpec({
      title: 'Roll Back to Automatic Snapshot?',
      severity: 'warn',
      message: `Restore the database to snapshot "${filename}"?`,
      consequences: [
        'Your current database will be backed up automatically before rolling back.',
        'All connected tabs will reload to reflect the restored snapshot.',
      ],
      confirmLabel: 'Roll Back Database',
      onConfirm: async () => {
        setConfirmSpec(null);
        setVaultBusy(true);
        try {
          const res = await fetch('/api/v1/system/backups/rollback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename }),
          });
          const data = await res.json();
          if (!res.ok || !data?.ok) {
            setFeedback({ kind: 'bad', text: data?.error || 'Rollback failed.' });
            return;
          }
          setFeedback({ kind: 'ok', text: `Rolled back cleanly to ${filename}. Reloading…` });
          setTimeout(() => window.location.reload(), 900);
        } catch (err: any) {
          setFeedback({ kind: 'bad', text: `Rollback error: ${err?.message || 'Unexpected error'}` });
        } finally {
          setVaultBusy(false);
        }
      },
    });
  };
  const [exportQuizId, setExportQuizId] = useState<string>(activeQuizId || quizzes[0]?.id || '');
  React.useEffect(() => {
    if (activeQuizId) setExportQuizId(activeQuizId);
  }, [activeQuizId]);

  // Package (.pmquiz.zip) checkboxes
  const [incQuiz, setIncQuiz] = useState(true);
  const [incQuestions, setIncQuestions] = useState(true);
  const [incTeams, setIncTeams] = useState(true);
  const [incScorecard, setIncScorecard] = useState(true);
  const [incTemplates, setIncTemplates] = useState(true);
  const [incAssets, setIncAssets] = useState(true);

  // Granular Questions Export Filters
  const [qExportScope, setQExportScope] = useState<'GLOBAL' | 'QUIZ'>('GLOBAL');
  const [qExportSubject, setQExportSubject] = useState<string>('ALL');
  const [qExportDiff, setQExportDiff] = useState<string>('ALL');
  const [includeAnswerKeys, setIncludeAnswerKeys] = useState<boolean>(true);
  const [paperLang, setPaperLang] = useState<LanguageCode>('mr');

  const [exportBusy, setExportBusy] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [confirmSpec, setConfirmSpec] = useState<RiskConfirmSpec | null>(null);
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);

  // Guarded Import Review State
  const [pendingZip, setPendingZip] = useState<{ parsed: ParsedQuizPackage; diff: PackageDiffReport } | null>(null);
  const [zipPolicy, setZipPolicy] = useState<ConflictResolutionPolicy>('SKIP_EXISTING');
  const [pendingExcelQs, setPendingExcelQs] = useState<QuestionImportCandidate[] | null>(null);
  const [excelQResolutions, setExcelQResolutions] = useState<Record<number, DuplicateResolution>>({});
  const [importTargetQuizId, setImportTargetQuizId] = useState<string>('');
  const [pendingExcelTeams, setPendingExcelTeams] = useState<TeamRecord[] | null>(null);
  const [teamsPolicy, setTeamsPolicy] = useState<ConflictResolutionPolicy>('SKIP_EXISTING');

  const selectedQuiz = quizzes.find((q) => q.id === exportQuizId) || quizzes[0];
  const safeSlug = (selectedQuiz?.title || 'PrashnaManjusha').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 32);

  const recordActivity = (direction: 'EXPORT' | 'IMPORT', format: string, summary: string) => {
    setActivityLog((prev) => [
      { id: `${Date.now()}_${Math.random()}`, direction, format, summary, timeLabel: new Date().toLocaleTimeString() },
      ...prev.slice(0, 14),
    ]);
  };

  const sourceQuestionsPool = useMemo(
    () => (qExportScope === 'GLOBAL' ? questionLibrary : selectedQuiz?.questions || []),
    [qExportScope, questionLibrary, selectedQuiz]
  );

  const uniqueSubjects = useMemo(
    () => Array.from(new Set(sourceQuestionsPool.map((q) => q.subjectTag || 'General'))).sort(),
    [sourceQuestionsPool]
  );

  const filteredExportQuestions = useMemo(() => {
    return sourceQuestionsPool.filter((q) => {
      if (qExportSubject !== 'ALL' && (q.subjectTag || 'General') !== qExportSubject) return false;
      if (qExportDiff !== 'ALL' && (q.difficulty || 'MEDIUM') !== qExportDiff) return false;
      return true;
    });
  }, [sourceQuestionsPool, qExportSubject, qExportDiff]);

  const handleExportCompleteZip = async () => {
    if (!selectedQuiz) return;
    setExportBusy(true);
    setFeedback(null);
    try {
      const bytes = await buildCompleteQuizZipArchive({
        quiz: selectedQuiz,
        questions: incQuestions ? selectedQuiz.questions : [],
        teams: incTeams ? selectedQuiz.teams : [],
        stageTemplates: incTemplates ? customStageTemplates : [],
        selection: {
          includeQuiz: incQuiz,
          includeQuestions: incQuestions,
          includeTeams: incTeams,
          includeScorecard: incScorecard,
          includeStageTemplates: incTemplates,
          includePrintTemplates: incTemplates,
          includeAssets: incAssets,
        },
        fetchAssetBytes: async (url) => {
          const res = await fetch(url);
          if (!res.ok) return null;
          return new Uint8Array(await res.arrayBuffer());
        },
      });
      const filename = `${safeSlug}_${selectedQuiz.year}.pmquiz.zip`;
      triggerDownload(bytes, filename, 'application/zip');
      const msg = `Exported "${filename}" (${Math.round(bytes.length / 1024)} KB).`;
      setFeedback({ kind: 'ok', text: msg });
      recordActivity('EXPORT', '.pmquiz.zip', msg);
    } catch (err: any) {
      setFeedback({ kind: 'bad', text: `Export failed: ${err?.message || 'Unknown error'}` });
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportMasterWorkbook = () => {
    if (!selectedQuiz) return;
    const bytes = buildMasterAllInOneExcelWorkbook(selectedQuiz, includeAnswerKeys);
    const filename = `${safeSlug}_Master_Workbook.xlsx`;
    triggerDownload(bytes, filename, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const msg = `Exported 5-sheet Master Workbook (${selectedQuiz.questions.length} Qs, ${selectedQuiz.teams.length} Teams).`;
    setFeedback({ kind: 'ok', text: msg });
    recordActivity('EXPORT', 'Master .xlsx', msg);
  };

  const handleExportFilteredQuestions = (format: 'XLSX' | 'CSV' | 'JSON' | 'PAPER_HTML') => {
    const list = filteredExportQuestions;
    if (list.length === 0) {
      setFeedback({ kind: 'bad', text: 'No questions match the selected filter.' });
      return;
    }
    const keyTag = includeAnswerKeys ? 'HostKey' : 'Practice';
    if (format === 'XLSX') {
      const buf = buildExcelWorkbookBuffer({ questions: list, includeAnswerKeys });
      triggerDownload(new Uint8Array(buf), `PrashnaManjusha_Questions_${qExportScope}_${keyTag}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      recordActivity('EXPORT', 'Questions .xlsx', `${list.length} questions (${qExportScope})`);
    } else if (format === 'CSV') {
      const bytes = buildQuestionsCsvBuffer(list, includeAnswerKeys);
      triggerDownload(bytes, `PrashnaManjusha_Questions_${qExportScope}_${keyTag}.csv`, 'text/csv;charset=utf-8');
      recordActivity('EXPORT', 'UTF-8 .csv', `${list.length} questions (${keyTag})`);
    } else if (format === 'JSON') {
      const bytes = buildStructuredJsonExport({ scope: 'QUESTIONS_ONLY', questions: list, redactKeys: !includeAnswerKeys });
      triggerDownload(bytes, `PrashnaManjusha_Questions_${qExportScope}_${keyTag}.json`, 'application/json');
      recordActivity('EXPORT', 'Questions .json', `${list.length} questions (${keyTag})`);
    } else {
      const bytes = buildPrintableQuestionPaperHtml({
        title: qExportScope === 'GLOBAL' ? 'Global Question Bank' : selectedQuiz?.title || 'Quiz Paper',
        organizationName: selectedQuiz?.organizationName || 'PrashnaManjusha',
        questions: list,
        includeAnswerKeys,
        includeCluesAndFacts: includeAnswerKeys,
        language: paperLang,
      });
      triggerDownload(bytes, `QuestionPaper_${keyTag}_${paperLang.toUpperCase()}.html`, 'text/html;charset=utf-8');
      recordActivity('EXPORT', 'Paper .html', `${list.length} questions (${paperLang.toUpperCase()}, ${keyTag})`);
    }
    setFeedback({ kind: 'ok', text: `Exported ${list.length} questions as ${format} (${keyTag}).` });
  };

  const handleExportTeams = (scope: 'QUIZ' | 'MASTER', format: 'XLSX' | 'JSON') => {
    const list = scope === 'MASTER' ? masterTeams : selectedQuiz?.teams || [];
    if (format === 'XLSX') {
      triggerDownload(buildTeamsExcelWorkbook(list), `PrashnaManjusha_Teams_POCs_${scope}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    } else {
      triggerDownload(buildStructuredJsonExport({ scope: 'TEAMS_ONLY', teams: list }), `PrashnaManjusha_Teams_${scope}.json`, 'application/json');
    }
    const msg = `Exported ${list.length} teams with POCs (${scope}) as ${format}.`;
    setFeedback({ kind: 'ok', text: msg });
    recordActivity('EXPORT', `Teams .${format.toLowerCase()}`, msg);
  };

  const handleExportScorecard = () => {
    if (!selectedQuiz) return;
    const bytes = buildScorecardExcelWorkbook(selectedQuiz);
    triggerDownload(bytes, `${safeSlug}_Scorecard_Audit.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const msg = `Exported 4-sheet Scorecard & Subject Audit (.xlsx) for "${selectedQuiz.title}".`;
    setFeedback({ kind: 'ok', text: msg });
    recordActivity('EXPORT', 'Scorecard .xlsx', msg);
  };

  const handleFileSelected = async (file: File) => {
    setFeedback(null);
    setPendingZip(null);
    setPendingExcelQs(null);
    setPendingExcelTeams(null);
    setStudioTab('IMPORT');
    const lower = file.name.toLowerCase();
    try {
      const buf = await file.arrayBuffer();
      if (lower.endsWith('.zip')) {
        const parsed = await inspectZipPackageBuffer(buf);
        const diff = analyzePackageImportDiff(parsed, {
          quizzes,
          questions: questionLibrary,
          teams: masterTeams,
          stageTemplates: customStageTemplates,
        });
        setPendingZip({ parsed, diff });
        setZipPolicy('SKIP_EXISTING');
      } else if (lower.endsWith('.json')) {
        const text = new TextDecoder().decode(buf);
        const parsedJson = parseStructuredJsonImport(text);
        if (parsedJson.kind === 'QUIZ' && parsedJson.quiz) {
          const fakeParsed: ParsedQuizPackage = {
            manifest: {
              schemaVersion: '2.0',
              app: 'PrashnaManjusha',
              exportedAtIso: new Date().toISOString(),
              scope: 'COMPLETE_QUIZ',
              includedEntities: { quiz: true, questions: true, teams: true, scorecard: true, stageTemplates: false, printTemplates: false, assets: false },
              counts: { quizzes: 1, questions: parsedJson.quiz.questions.length, teams: parsedJson.quiz.teams.length, stageTemplates: 0, printTemplates: 0, assets: 0 },
              assetManifest: [],
            },
            quiz: parsedJson.quiz,
            questions: parsedJson.quiz.questions || [],
            teams: parsedJson.quiz.teams || [],
            stageTemplates: [],
            printTemplates: [],
            assets: [],
          };
          const diff = analyzePackageImportDiff(fakeParsed, {
            quizzes,
            questions: questionLibrary,
            teams: masterTeams,
            stageTemplates: customStageTemplates,
          });
          setPendingZip({ parsed: fakeParsed, diff });
          setZipPolicy('SKIP_EXISTING');
        } else if (parsedJson.kind === 'QUESTIONS' && parsedJson.questions) {
          const candidates = classifyQuestionDuplicates(
            parsedJson.questions.map((record, i) => ({ rowNumber: i + 1, record })),
            questionLibrary
          );
          const initRes: Record<number, DuplicateResolution> = {};
          candidates.forEach((c, idx) => { initRes[idx] = c.resolution; });
          setPendingExcelQs(candidates);
          setExcelQResolutions(initRes);
        } else if (parsedJson.kind === 'TEAMS' && parsedJson.teams) {
          setPendingExcelTeams(parsedJson.teams);
          setTeamsPolicy('SKIP_EXISTING');
        }
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
        const teamsFound = parseTeamsExcelBuffer(buf);
        const questionsParsed = parseExcelQuestionsBuffer(buf, questionLibrary);
        if (teamsFound.length > 0 && questionsParsed.candidates.length === 0) {
          setPendingExcelTeams(teamsFound);
          setTeamsPolicy('SKIP_EXISTING');
        } else if (questionsParsed.candidates.length > 0) {
          const initRes: Record<number, DuplicateResolution> = {};
          questionsParsed.candidates.forEach((c, idx) => { initRes[idx] = c.resolution; });
          setPendingExcelQs(questionsParsed.candidates);
          setExcelQResolutions(initRes);
        } else {
          setFeedback({ kind: 'bad', text: 'Could not detect valid Questions or Teams columns in this file. Try downloading a Starter Template.' });
        }
      } else {
        setFeedback({ kind: 'bad', text: 'Unsupported file format. Upload .pmquiz.zip, .xlsx, .xls, .csv, or .json.' });
      }
    } catch (err: any) {
      setFeedback({ kind: 'bad', text: `Could not read file: ${err?.message || 'Invalid format'}` });
    }
  };

  return (
    <div className="section-container" style={{ maxWidth: '1320px' }}>
      {/* Header + Studio Mode Switcher */}
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Universal Import &amp; Export Studio</h2>
          <div className="panel-subtext">
            Export complete offline packages, multi-sheet Excel workbooks, UTF-8 Devanagari CSVs, JSON backups, or printable Question Papers — and import with interactive deduplication.
          </div>
        </div>
        <div className="segmented-group" role="tablist" aria-label="Import Export Studio Sections">
          <button type="button" className={`segmented-btn ${studioTab === 'EXPORT' ? 'active' : ''}`} onClick={() => setStudioTab('EXPORT')}>
            Export Studio
          </button>
          <button type="button" className={`segmented-btn ${studioTab === 'IMPORT' ? 'active' : ''}`} onClick={() => setStudioTab('IMPORT')}>
            Import &amp; Dedupe
          </button>
          <button type="button" className={`segmented-btn ${studioTab === 'TEMPLATES' ? 'active' : ''}`} onClick={() => setStudioTab('TEMPLATES')}>
            Templates &amp; Log ({activityLog.length})
          </button>
          <button type="button" className={`segmented-btn ${studioTab === 'VAULT' ? 'active' : ''}`} onClick={() => setStudioTab('VAULT')}>
            Database Vault (SQLite)
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="quiet-well"
          style={{
            border: `1px solid ${feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)'}`,
            backgroundColor: feedback.kind === 'ok' ? 'var(--color-ok-soft)' : 'var(--color-bad-soft)',
            color: feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)',
            fontWeight: 600,
            fontSize: 'var(--text-sm)',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{feedback.text}</span>
          <button type="button" className="tool-btn" style={{ padding: '2px 8px' }} onClick={() => setFeedback(null)}>×</button>
        </div>
      )}

      {/* TAB 1: EXPORT STUDIO */}
      {studioTab === 'EXPORT' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {/* Source Quiz & Live Manifest Preview Strip */}
          <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
              <label className="form-field" style={{ flex: '1 1 320px' }}>
                <span className="form-label">Active Source Quiz for Export</span>
                <select className="form-select" value={exportQuizId} onChange={(e) => setExportQuizId(e.target.value)}>
                  {quizzes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title} ({q.year} · {q.status || 'OPEN'})
                    </option>
                  ))}
                </select>
              </label>
              {selectedQuiz && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="status-pill cool">{selectedQuiz.rounds.length} Rounds</span>
                  <span className="status-pill cool">{selectedQuiz.rounds.reduce((s, r) => s + (r.matches?.length || 1), 0)} Matches</span>
                  <span className="status-pill ok">{selectedQuiz.questions.length} Quiz Qs · {questionLibrary.length} Library Qs</span>
                  <span className="status-pill">{selectedQuiz.teams.length} Teams</span>
                </div>
              )}
            </div>
          </div>

          {/* Row 1: Complete Portable Archive (.pmquiz.zip) + Master All-in-One Workbook */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 'var(--space-md)' }}>
            <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="panel-title">1. Portable Event Package (.pmquiz.zip)</span>
                <span className="status-pill ok">Best for Laptop Transfer</span>
              </div>
              <div className="panel-subtext">
                Bundles your complete quiz, matches, fixtures, teams, POCs, templates, and embedded audio/image assets into one offline archive.
              </div>
              <div className="quiet-well" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', fontSize: 'var(--text-xs)' }}>
                {[
                  { label: 'Quiz, Rounds & Matches', val: incQuiz, set: setIncQuiz },
                  { label: `Questions (${selectedQuiz?.questions.length || 0})`, val: incQuestions, set: setIncQuestions },
                  { label: `Teams & POCs (${selectedQuiz?.teams.length || 0})`, val: incTeams, set: setIncTeams },
                  { label: 'Scores & Attempt Audit', val: incScorecard, set: setIncScorecard },
                  { label: `Stage Templates (${customStageTemplates.length})`, val: incTemplates, set: setIncTemplates },
                  { label: 'Embedded Images & Audio', val: incAssets, set: setIncAssets },
                ].map((opt) => (
                  <label key={opt.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={opt.val} onChange={(e) => opt.set(e.target.checked)} />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: 'auto' }}>
                <button type="button" className="tool-btn accent" disabled={exportBusy || !selectedQuiz} onClick={handleExportCompleteZip}>
                  {exportBusy ? 'Packaging Archive…' : '⬇ Download .pmquiz.zip'}
                </button>
                <button
                  type="button"
                  className="tool-btn"
                  disabled={!selectedQuiz}
                  onClick={() => {
                    if (!selectedQuiz) return;
                    triggerDownload(buildStructuredJsonExport({ scope: 'FULL_QUIZ', quiz: selectedQuiz }), `${safeSlug}_Backup.json`, 'application/json');
                    recordActivity('EXPORT', 'Full Quiz .json', selectedQuiz.title);
                    setFeedback({ kind: 'ok', text: `Exported portable JSON backup for "${selectedQuiz.title}".` });
                  }}
                >
                  ⬇ Full Quiz .json
                </button>
              </div>
            </div>

            <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="panel-title">2. Master All-in-One Excel &amp; Official Audit</span>
                <span className="status-pill cool">Multi-Sheet .xlsx</span>
              </div>
              <div className="panel-subtext">
                Share with school principals, judges, or teachers in Microsoft Excel / Google Sheets — zero software needed to inspect!
              </div>
              <div className="quiet-well" style={{ fontSize: 'var(--text-xs)', gap: '6px' }}>
                <div><strong>Master Workbook (5 Sheets):</strong> Quiz Overview · Rounds &amp; Matches · Teams &amp; POCs · Questions Bank</div>
                <div><strong>Scorecard Audit (4 Sheets):</strong> Team Standings · Rounds · Attempt Log (with Spoken Answers) · Subject Breakdown</div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '4px', cursor: 'pointer', fontWeight: 600 }}>
                  <input type="checkbox" checked={includeAnswerKeys} onChange={(e) => setIncludeAnswerKeys(e.target.checked)} />
                  <span>Include Confidential Answer Keys &amp; Did You Know Facts</span>
                </label>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: 'auto' }}>
                <button type="button" className="tool-btn accent" disabled={!selectedQuiz} onClick={handleExportMasterWorkbook}>
                  ⬇ Master All-in-One .xlsx
                </button>
                <button type="button" className="tool-btn" disabled={!selectedQuiz} onClick={handleExportScorecard}>
                  ⬇ 4-Sheet Scorecard .xlsx
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Granular Questions Bank Exporter + Teams & POCs Exporter */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', gap: 'var(--space-md)' }}>
            <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span className="panel-title">3. Granular Questions Bank Export</span>
                <span className="status-pill ok">{filteredExportQuestions.length} matching questions</span>
              </div>
              <div className="form-grid-3">
                <label className="form-field">
                  <span className="form-label">Source Scope</span>
                  <select className="form-select" value={qExportScope} onChange={(e) => { setQExportScope(e.target.value as any); setQExportSubject('ALL'); }}>
                    <option value="GLOBAL">Global Question Library ({questionLibrary.length})</option>
                    <option value="QUIZ">Selected Quiz Only ({selectedQuiz?.questions.length || 0})</option>
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-label">Filter Subject</span>
                  <select className="form-select" value={qExportSubject} onChange={(e) => setQExportSubject(e.target.value)}>
                    <option value="ALL">All Subjects ({uniqueSubjects.length})</option>
                    {uniqueSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-label">Filter Difficulty</span>
                  <select className="form-select" value={qExportDiff} onChange={(e) => setQExportDiff(e.target.value)}>
                    <option value="ALL">All Difficulties</option>
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '4px' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" className="tool-btn accent" onClick={() => handleExportFilteredQuestions('XLSX')}>⬇ Excel (.xlsx)</button>
                  <button type="button" className="tool-btn" onClick={() => handleExportFilteredQuestions('CSV')}>⬇ UTF-8 CSV (.csv)</button>
                  <button type="button" className="tool-btn" onClick={() => handleExportFilteredQuestions('JSON')}>⬇ JSON (.json)</button>
                  <button type="button" className="tool-btn" onClick={() => handleExportFilteredQuestions('PAPER_HTML')}>
                    🖨 Printable Paper ({paperLang.toUpperCase()})
                  </button>
                </div>
                <div className="segmented-group" aria-label="Printable Paper Language">
                  {(['mr', 'hi', 'en'] as LanguageCode[]).map((lc) => (
                    <button key={lc} type="button" className={`segmented-btn ${paperLang === lc ? 'active' : ''}`} onClick={() => setPaperLang(lc)}>
                      {lc.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
              <span className="panel-title">4. Teams, Members &amp; Multi-POCs</span>
              <div className="panel-subtext">
                Export clean contact rosters with Captain tags, Teacher-in-Charge POC 1 &amp; Alternate POC 2 mobile numbers.
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" className="tool-btn accent" onClick={() => handleExportTeams('MASTER', 'XLSX')}>
                    ⬇ Master Teams .xlsx ({masterTeams.length})
                  </button>
                  <button type="button" className="tool-btn" onClick={() => handleExportTeams('MASTER', 'JSON')}>
                    ⬇ .json
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" className="tool-btn" disabled={!selectedQuiz} onClick={() => handleExportTeams('QUIZ', 'XLSX')}>
                    ⬇ Quiz Roster .xlsx ({selectedQuiz?.teams.length || 0})
                  </button>
                  <button type="button" className="tool-btn" disabled={!selectedQuiz} onClick={() => handleExportTeams('QUIZ', 'JSON')}>
                    ⬇ .json
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SMART IMPORT & DEDUPLICATION WIZARD */}
      {studioTab === 'IMPORT' && (
        <div className="panel-card" style={{ gap: 'var(--space-md)' }}>
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFileSelected(f);
            }}
            style={{
              padding: '28px 20px',
              borderRadius: 'var(--radius-card)',
              border: `2px dashed ${isDraggingFile ? 'var(--color-accent)' : 'var(--color-rule-2)'}`,
              backgroundColor: isDraggingFile ? 'var(--color-accent-soft)' : 'var(--color-paper-3)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px',
              transition: 'border-color 140ms ease, background-color 140ms ease',
            }}
          >
            <div style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
              Drop any PrashnaManjusha Package, Excel, CSV, or JSON file here
            </div>
            <div className="panel-subtext">
              Supports <code>.pmquiz.zip</code> · <code>.xlsx</code> / <code>.xls</code> · <code>.csv</code> (UTF-8 Marathi/Hindi) · <code>.json</code> — every file is inspected &amp; deduplicated before saving.
            </div>
            <label className="tool-btn accent" style={{ cursor: 'pointer' }}>
              Browse Local File…
              <input
                type="file"
                accept=".zip,.xlsx,.xls,.csv,.json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileSelected(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {/* Pre-Import Review: .pmquiz.zip or Full Quiz JSON */}
          {pendingZip && (
            <div className="quiet-well" style={{ gap: '10px', border: '1px solid var(--color-accent)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <strong>Package Ready: {pendingZip.parsed.quiz?.title || 'Global Library Archive'}</strong>
                <span className="status-pill cool">
                  {pendingZip.diff.totalNew} new · {pendingZip.diff.totalIdentical} identical · {pendingZip.diff.totalConflicts} conflict(s)
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                {pendingZip.diff.summaries.map((s) => (
                  <div key={s.entityType} style={{ padding: '8px 10px', borderRadius: 'var(--radius-pill)', backgroundColor: 'var(--color-paper-2)', border: '1px solid var(--color-rule)', fontSize: 'var(--text-xs)' }}>
                    <div style={{ fontWeight: 700 }}>{s.entityType}</div>
                    <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                      <span style={{ color: 'var(--color-ok)', fontWeight: 600 }}>+{s.newCount} new</span>
                      <span style={{ color: 'var(--color-muted)' }}>{s.identicalCount} same</span>
                      <span style={{ color: s.conflictCount > 0 ? 'var(--color-bad)' : 'var(--color-muted)', fontWeight: 600 }}>{s.conflictCount} conflict</span>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <label className="form-field" style={{ flex: '1 1 260px' }}>
                  <span className="form-label">Conflict Guard Policy</span>
                  <select className="form-select" value={zipPolicy} onChange={(e) => setZipPolicy(e.target.value as ConflictResolutionPolicy)}>
                    <option value="SKIP_EXISTING">Skip Existing (Safe Default — Add New Only)</option>
                    <option value="IMPORT_AS_COPY">Import as New Copy (Keep Both)</option>
                    <option value="UPDATE_EXISTING">Overwrite Existing Records</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="tool-btn accent"
                  onClick={async () => {
                    const totalConflicts = pendingZip.diff.summaries.reduce((s, d) => s + d.conflictCount, 0);
                    const applyWith = async (pol: ConflictResolutionPolicy) => {
                      await onApplyZipImport(pendingZip.parsed, pol);
                      recordActivity('IMPORT', 'Package', `${pendingZip.parsed.quiz?.title || 'Archive'} (${pol})`);
                      setPendingZip(null);
                      setFeedback({ kind: 'ok', text: `Imported package using policy "${pol}".` });
                    };
                    if (zipPolicy === 'UPDATE_EXISTING' && totalConflicts > 0) {
                      setConfirmSpec({
                        severity: 'danger',
                        title: `Overwrite ${totalConflicts} Existing Record(s)?`,
                        message: 'You selected "Overwrite Existing Records" and this package has conflicts with existing SQLite records.',
                        consequences: [`${totalConflicts} conflicting record(s) will be overwritten.`],
                        confirmLabel: `Overwrite ${totalConflicts} Conflict(s)`,
                        safeAlternative: { label: 'Skip Conflicts (Safe Merge)', onClick: () => { void applyWith('SKIP_EXISTING'); } },
                        onConfirm: () => { void applyWith('UPDATE_EXISTING'); },
                      });
                      return;
                    }
                    await applyWith(zipPolicy);
                  }}
                >
                  Confirm &amp; Apply Import
                </button>
                <button type="button" className="tool-btn" onClick={() => setPendingZip(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Pre-Import Review: Questions Excel/CSV/JSON with Bulk Conflict Controls */}
          {pendingExcelQs && (
            <div className="quiet-well" style={{ gap: '10px', border: '1px solid var(--color-accent)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <strong>Questions Deduplication Workbench ({pendingExcelQs.length} rows)</strong>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="tool-btn"
                    onClick={() => {
                      const next: Record<number, DuplicateResolution> = {};
                      pendingExcelQs.forEach((c, idx) => { next[idx] = c.matchKind === 'NEW' ? 'KEEP_BOTH' : 'SKIP'; });
                      setExcelQResolutions(next);
                    }}
                  >
                    Skip All Duplicates
                  </button>
                  <button
                    type="button"
                    className="tool-btn"
                    onClick={() => {
                      const next: Record<number, DuplicateResolution> = {};
                      pendingExcelQs.forEach((_, idx) => { next[idx] = 'KEEP_BOTH'; });
                      setExcelQResolutions(next);
                    }}
                  >
                    Keep All as New
                  </button>
                  <button
                    type="button"
                    className="tool-btn"
                    onClick={() => {
                      const next: Record<number, DuplicateResolution> = {};
                      pendingExcelQs.forEach((c, idx) => { next[idx] = c.existingMatch ? 'OVERWRITE' : 'KEEP_BOTH'; });
                      setExcelQResolutions(next);
                    }}
                  >
                    Update All Existing
                  </button>
                </div>
              </div>

              <div style={{ maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {pendingExcelQs.map((c, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: 'var(--text-xs)', padding: '6px 8px', backgroundColor: 'var(--color-paper-2)', borderRadius: 'var(--radius-pill)', border: '1px solid var(--color-rule)' }}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className={`status-pill ${c.matchKind === 'NEW' ? 'ok' : 'warn'}`} style={{ marginRight: '6px' }}>{c.matchKind}</span>
                      <strong>{c.incoming.subjectTag || 'General'}</strong> · {c.incoming.prompt?.mr || c.incoming.prompt?.en}
                    </span>
                    <select
                      className="filter-select"
                      style={{ width: 'auto' }}
                      value={excelQResolutions[idx] || 'SKIP'}
                      onChange={(e) => setExcelQResolutions((p) => ({ ...p, [idx]: e.target.value as DuplicateResolution }))}
                    >
                      <option value="KEEP_BOTH">Import / Keep Both</option>
                      <option value="SKIP">Skip</option>
                      {c.existingMatch && <option value="OVERWRITE">Update Existing</option>}
                    </select>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <label className="form-field" style={{ flex: '1 1 240px' }}>
                  <span className="form-label">Also Assign Imported Questions to Quiz (Optional)</span>
                  <select className="form-select" value={importTargetQuizId} onChange={(e) => setImportTargetQuizId(e.target.value)}>
                    <option value="">Global Question Library Only</option>
                    {quizzes.filter((q) => q.status !== 'COMPLETED').map((q) => (
                      <option key={q.id} value={q.id}>{q.title}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="tool-btn accent"
                  onClick={() => {
                    const updatedCandidates = pendingExcelQs.map((c, idx) => ({ ...c, resolution: excelQResolutions[idx] || c.resolution }));
                    const { changedQuestions, added, overwritten, skipped } = applyDeduplicatedImport(questionLibrary, updatedCandidates);
                    onApplyQuestionsExcelImport(changedQuestions, importTargetQuizId || undefined);
                    const msg = `Imported Questions: ${added} added, ${overwritten} updated, ${skipped} skipped.`;
                    recordActivity('IMPORT', 'Questions', msg);
                    setPendingExcelQs(null);
                    setFeedback({ kind: 'ok', text: msg });
                  }}
                >
                  Confirm Questions Import
                </button>
                <button type="button" className="tool-btn" onClick={() => setPendingExcelQs(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Pre-Import Review: Teams + POCs */}
          {pendingExcelTeams && (
            <div className="quiet-well" style={{ gap: '10px', border: '1px solid var(--color-accent)' }}>
              <strong>Teams &amp; POCs Roster Detected ({pendingExcelTeams.length} teams)</strong>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <label className="form-field" style={{ flex: '1 1 260px' }}>
                  <span className="form-label">Conflict Policy</span>
                  <select className="form-select" value={teamsPolicy} onChange={(e) => setTeamsPolicy(e.target.value as ConflictResolutionPolicy)}>
                    <option value="SKIP_EXISTING">Skip Existing Teams</option>
                    <option value="UPDATE_EXISTING">Overwrite Existing Teams &amp; POCs</option>
                    <option value="IMPORT_AS_COPY">Import All as New Copies</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="tool-btn accent"
                  onClick={() => {
                    const applyTeams = (pol: ConflictResolutionPolicy) => {
                      onApplyTeamsExcelImport(pendingExcelTeams, pol);
                      const msg = `Imported ${pendingExcelTeams.length} team(s) with POCs (${pol}).`;
                      recordActivity('IMPORT', 'Teams', msg);
                      setPendingExcelTeams(null);
                      setFeedback({ kind: 'ok', text: msg });
                    };
                    if (teamsPolicy === 'UPDATE_EXISTING') {
                      setConfirmSpec({
                        severity: 'warn',
                        title: 'Overwrite Existing Teams & POCs?',
                        message: `Matching teams in your Master Directory will be overwritten (${pendingExcelTeams.length} rows).`,
                        consequences: ['Existing POC mobile numbers and member rosters on matching Team IDs will be replaced.'],
                        confirmLabel: 'Overwrite Matching Teams',
                        safeAlternative: { label: 'Skip Existing (Add New Only)', onClick: () => applyTeams('SKIP_EXISTING') },
                        onConfirm: () => applyTeams('UPDATE_EXISTING'),
                      });
                      return;
                    }
                    applyTeams(teamsPolicy);
                  }}
                >
                  Confirm Teams Import
                </button>
                <button type="button" className="tool-btn" onClick={() => setPendingExcelTeams(null)}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STARTER TEMPLATES, QUICK GUIDE & SESSION ACTIVITY LOG */}
      {studioTab === 'TEMPLATES' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 'var(--space-md)' }}>
          <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
            <span className="panel-title">Ready-to-Fill Starter Excel Templates</span>
            <div className="panel-subtext">
              Download pre-formatted Excel spreadsheets with sample Marathi/English rows and column instructions — fill them offline and drop them into the Import tab!
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                className="tool-btn accent"
                onClick={() => {
                  triggerDownload(buildBlankQuestionsTemplateExcel(), 'PrashnaManjusha_Questions_Template.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                  recordActivity('EXPORT', 'Template .xlsx', 'Blank Questions Starter Template');
                  setFeedback({ kind: 'ok', text: 'Downloaded Blank Questions Starter Template (.xlsx).' });
                }}
              >
                ⬇ Download Blank Questions Template (.xlsx)
              </button>
              <button
                type="button"
                className="tool-btn"
                onClick={() => {
                  triggerDownload(buildBlankTeamsTemplateExcel(), 'PrashnaManjusha_Teams_POCs_Template.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                  recordActivity('EXPORT', 'Template .xlsx', 'Blank Teams & POCs Starter Template');
                  setFeedback({ kind: 'ok', text: 'Downloaded Blank Teams & Multi-POCs Starter Template (.xlsx).' });
                }}
              >
                ⬇ Download Blank Teams &amp; POCs Template (.xlsx)
              </button>
            </div>
          </div>

          <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
            <span className="panel-title">When to Use Which Format</span>
            <div className="quiet-well" style={{ fontSize: 'var(--text-xs)', gap: '6px' }}>
              <div><strong>.pmquiz.zip:</strong> Moving an entire quiz + KBC audio + school emblem + portrait to the auditorium laptop.</div>
              <div><strong>Master .xlsx:</strong> Reviewing all rounds, matches, teams, and questions with school teachers in Excel.</div>
              <div><strong>UTF-8 .csv:</strong> Editing Marathi/Hindi questions in Google Sheets with zero font corruption.</div>
              <div><strong>Printable .html Paper:</strong> Printing a physical Host Answer Key or Practice Paper (Ctrl+P ➔ Save as PDF).</div>
            </div>
          </div>

          <div className="panel-card" style={{ gridColumn: '1 / -1', gap: 'var(--space-sm)' }}>
            <span className="panel-title">Session Export &amp; Import Activity ({activityLog.length})</span>
            {activityLog.length === 0 ? (
              <div className="quiet-well" style={{ textAlign: 'center', fontSize: 'var(--text-xs)' }}>
                No exports or imports performed in this session yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {activityLog.map((a) => (
                  <div key={a.id} className="quiet-well" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--text-xs)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={`status-pill ${a.direction === 'EXPORT' ? 'cool' : 'ok'}`}>{a.direction}</span>
                      <span className="status-pill">{a.format}</span>
                      <span>{a.summary}</span>
                    </div>
                    <span className="num" style={{ color: 'var(--color-muted)' }}>{a.timeLabel}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {studioTab === 'VAULT' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
          <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="panel-title">Full SQLite &amp; Vault Backup</span>
              <span className="status-pill ok">
                {vaultInfo ? `v${vaultInfo.appVersion} · Schema v${vaultInfo.dbSchemaVersion}` : 'Loading…'}
              </span>
            </div>
            <div className="panel-subtext">
              Export your entire PrashnaManjusha installation (all quizzes, rounds, matches, question versions, teams, POCs, audit logs &amp; uploaded media) using atomic WAL-safe snapshots.
            </div>
            {vaultInfo && (
              <div className="quiet-well" style={{ fontSize: 'var(--text-xs)', gap: '4px' }}>
                <div><strong>Storage Mode:</strong> {vaultInfo.isPortableMode ? 'USB Portable Mode' : vaultInfo.storageMode}</div>
                <div style={{ wordBreak: 'break-all' }}><strong>Data Directory:</strong> {vaultInfo.dataDir}</div>
                <div><strong>SQLite Size:</strong> {(vaultInfo.dbSizeBytes / 1024).toFixed(1)} KB</div>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
              <a
                href="/api/v1/system/backup/vault"
                download
                className="tool-btn accent"
                style={{ textAlign: 'center', textDecoration: 'none' }}
                onClick={() => recordActivity('EXPORT', '.pmvault.zip', 'Downloaded Complete Database + Media Vault')}
              >
                Download Complete Vault (.pmvault.zip) — Recommended
              </a>
              <a
                href="/api/v1/system/backup/sqlite"
                download
                className="tool-btn"
                style={{ textAlign: 'center', textDecoration: 'none' }}
                onClick={() => recordActivity('EXPORT', '.sqlite', 'Downloaded Atomic SQLite Database Snapshot')}
              >
                Download Raw SQLite Database (.sqlite)
              </a>
            </div>
          </div>

          <div className="panel-card" style={{ gap: 'var(--space-sm)' }}>
            <span className="panel-title">Restore Database or Move to Another PC</span>
            <div className="panel-subtext">
              Upload a <code>.pmvault.zip</code> or <code>.sqlite</code> file from another computer or an older version. An automatic safety backup is always created first, and schema migrations run automatically.
            </div>
            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '22px 16px',
                borderRadius: '10px',
                border: '1.5px dashed var(--color-rule-strong)',
                background: 'var(--color-surface-subtle)',
                cursor: vaultBusy ? 'wait' : 'pointer',
                textAlign: 'center',
              }}
            >
              <strong style={{ fontSize: 'var(--text-sm)' }}>
                {vaultBusy ? 'Restoring & Running Migrations…' : 'Choose .pmvault.zip or .sqlite Backup File'}
              </strong>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                Validated with SHA-256 checksum &amp; SQLite PRAGMA integrity_check before swapping
              </span>
              <input
                type="file"
                accept=".zip,.sqlite,.db"
                disabled={vaultBusy}
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleRestoreVaultOrSqliteFile(file);
                }}
              />
            </label>
          </div>

          <div className="panel-card" style={{ gridColumn: '1 / -1', gap: 'var(--space-sm)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="panel-title">
                Automatic Pre-Upgrade &amp; Pre-Restore Snapshots ({vaultInfo?.backups.length ?? 0})
              </span>
              <button type="button" className="tool-btn" onClick={() => void refreshVaultInfo()}>
                Refresh List
              </button>
            </div>
            {!vaultInfo || vaultInfo.backups.length === 0 ? (
              <div className="quiet-well" style={{ textAlign: 'center', fontSize: 'var(--text-xs)' }}>
                Automatic snapshots appear here whenever you upgrade to a newer app version or restore a backup.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {vaultInfo.backups.map((b) => (
                  <div
                    key={b.filename}
                    className="quiet-well"
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--text-xs)', gap: '10px' }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, wordBreak: 'break-all' }}>{b.filename}</div>
                      <div style={{ color: 'var(--color-muted)' }}>
                        {new Date(b.createdAtIso).toLocaleString()} · {(b.sizeBytes / 1024).toFixed(1)} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      className="tool-btn warn"
                      disabled={vaultBusy}
                      onClick={() => handleRollbackBackup(b.filename)}
                    >
                      Roll Back
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <RiskConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
    </div>
  );
};
