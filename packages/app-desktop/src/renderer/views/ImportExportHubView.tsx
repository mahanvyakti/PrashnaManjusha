import React, { useState } from 'react';
import type { QuestionRecord, StageTemplateConfig, TeamRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from './QuizzesHubView';
import {
  analyzePackageImportDiff,
  buildCompleteQuizZipArchive,
  buildScorecardExcelWorkbook,
  buildTeamsExcelWorkbook,
  inspectZipPackageBuffer,
  parseTeamsExcelBuffer,
  type ConflictResolutionPolicy,
  type PackageDiffReport,
  type ParsedQuizPackage,
} from '../../domain/UniversalPackageService';
import {
  applyDeduplicatedImport,
  buildExcelWorkbookBuffer,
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
  const [showGuide, setShowGuide] = useState(false);
  const [exportQuizId, setExportQuizId] = useState<string>(activeQuizId || quizzes[0]?.id || '');
  React.useEffect(() => {
    if (activeQuizId) setExportQuizId(activeQuizId);
  }, [activeQuizId]);
  const [incQuiz, setIncQuiz] = useState(true);
  const [incQuestions, setIncQuestions] = useState(true);
  const [incTeams, setIncTeams] = useState(true);
  const [incScorecard, setIncScorecard] = useState(true);
  const [incTemplates, setIncTemplates] = useState(true);
  const [incAssets, setIncAssets] = useState(true);
  const [exportBusy, setExportBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [confirmSpec, setConfirmSpec] = useState<RiskConfirmSpec | null>(null);

  // Guarded Import Review State
  const [pendingZip, setPendingZip] = useState<{ parsed: ParsedQuizPackage; diff: PackageDiffReport } | null>(null);
  const [zipPolicy, setZipPolicy] = useState<ConflictResolutionPolicy>('SKIP_EXISTING');
  const [pendingExcelQs, setPendingExcelQs] = useState<QuestionImportCandidate[] | null>(null);
  const [excelQResolutions, setExcelQResolutions] = useState<Record<number, DuplicateResolution>>({});
  const [pendingExcelTeams, setPendingExcelTeams] = useState<TeamRecord[] | null>(null);
  const [teamsPolicy, setTeamsPolicy] = useState<ConflictResolutionPolicy>('SKIP_EXISTING');

  const selectedQuiz = quizzes.find((q) => q.id === exportQuizId) || quizzes[0];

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
      const safeSlug = selectedQuiz.title.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 36);
      triggerDownload(bytes, `${safeSlug}_${selectedQuiz.year}.pmquiz.zip`, 'application/zip');
      setFeedback({ kind: 'ok', text: `Exported complete self-contained package "${safeSlug}.pmquiz.zip" (${Math.round(bytes.length / 1024)} KB).` });
    } catch (err: any) {
      setFeedback({ kind: 'bad', text: `Export failed: ${err?.message || 'Unknown error'}` });
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportQuestionsExcel = (scope: 'QUIZ' | 'GLOBAL') => {
    const list = scope === 'GLOBAL' ? questionLibrary : selectedQuiz?.questions || [];
    const buf = buildExcelWorkbookBuffer({ questions: list });
    triggerDownload(new Uint8Array(buf), `PrashnaManjusha_Questions_${scope}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    setFeedback({ kind: 'ok', text: `Exported ${list.length} questions to Excel (.xlsx).` });
  };

  const handleExportTeamsExcel = (scope: 'QUIZ' | 'MASTER') => {
    const list = scope === 'MASTER' ? masterTeams : selectedQuiz?.teams || [];
    const bytes = buildTeamsExcelWorkbook(list);
    triggerDownload(bytes, `PrashnaManjusha_Teams_POCs_${scope}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    setFeedback({ kind: 'ok', text: `Exported ${list.length} teams with POC contacts to Excel (.xlsx).` });
  };

  const handleExportScorecardExcel = () => {
    if (!selectedQuiz) return;
    const bytes = buildScorecardExcelWorkbook(selectedQuiz);
    const safeSlug = selectedQuiz.title.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 32);
    triggerDownload(bytes, `${safeSlug}_Scorecard_Audit.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    setFeedback({ kind: 'ok', text: `Exported 3-sheet Scorecard & Audit Report (.xlsx) for "${selectedQuiz.title}".` });
  };

  const handleFileSelected = async (file: File) => {
    setFeedback(null);
    setPendingZip(null);
    setPendingExcelQs(null);
    setPendingExcelTeams(null);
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
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
        // Detect whether it's a Teams roster or Questions workbook by checking parsed teams vs questions
        const teamsFound = parseTeamsExcelBuffer(buf);
        const questionsParsed = parseExcelQuestionsBuffer(buf, questionLibrary);
        if (teamsFound.length > 0 && questionsParsed.candidates.length === 0) {
          setPendingExcelTeams(teamsFound);
          setTeamsPolicy('SKIP_EXISTING');
        } else if (questionsParsed.candidates.length > 0) {
          const initRes: Record<number, DuplicateResolution> = {};
          questionsParsed.candidates.forEach((c, idx) => {
            initRes[idx] = c.resolution;
          });
          setPendingExcelQs(questionsParsed.candidates);
          setExcelQResolutions(initRes);
        } else {
          setFeedback({ kind: 'bad', text: 'Could not detect valid Questions or Teams columns in this spreadsheet.' });
        }
      } else {
        setFeedback({ kind: 'bad', text: 'Unsupported file type. Upload a .pmquiz.zip archive or an .xlsx / .csv workbook.' });
      }
    } catch (err: any) {
      setFeedback({ kind: 'bad', text: `Could not read file: ${err?.message || 'Invalid format'}` });
    }
  };

  return (
    <div className="section-container" style={{ maxWidth: '1260px' }}>
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Universal Import &amp; Export Hub</h2>
          <div className="panel-subtext">
            Export self-contained .pmquiz.zip packages (with audio, images &amp; templates) or Excel workbooks. Every import passes through a conflict-diff guard before modifying data.
          </div>
        </div>
        <button type="button" className="tool-btn" onClick={() => setShowGuide((p) => !p)}>
          {showGuide ? '▾ Hide Usage Guide' : '▸ Quick Guide: What to Use & When'}
        </button>
      </div>

      {/* Collapsible Teacher Quick Guide */}
      {showGuide && (
        <div className="panel-card" style={{ gap: '8px', backgroundColor: 'var(--color-paper-3)' }}>
          <div className="panel-title">Quick Guide — Choosing the Right Export / Import Format</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px', fontSize: 'var(--text-xs)' }}>
            <div>
              <strong>1. Complete Quiz Package (.pmquiz.zip)</strong>
              <p className="panel-subtext">Use when moving a prepared quiz from your home laptop to the school auditorium laptop. Bundles rounds, fixtures, teams, POCs, questions, KBC audio, emblem, president portrait, and templates in one file.</p>
            </div>
            <div>
              <strong>2. Questions Workbook (.xlsx)</strong>
              <p className="panel-subtext">Use when subject teachers prepare or proofread questions in Excel. Re-importing opens a Deduplication Screen so existing questions are never accidentally duplicated.</p>
            </div>
            <div>
              <strong>3. Teams &amp; POC Roster (.xlsx)</strong>
              <p className="panel-subtext">Use to collect school registrations with Teacher-in-Charge POC names &amp; mobile numbers in Excel and bulk-import into the Master Team Directory.</p>
            </div>
            <div>
              <strong>4. Scorecard &amp; Audit Report (.xlsx)</strong>
              <p className="panel-subtext">Use after completing a quiz to hand official 3-sheet standings, round scores, and question-by-question audit logs (including open-ended spoken answers) to judges or the principal.</p>
            </div>
          </div>
        </div>
      )}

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
          }}
        >
          {feedback.text}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)', alignItems: 'start' }}>
        {/* LEFT: UNIVERSAL EXPORT BUILDER */}
        <div className="panel-card" style={{ gap: '12px' }}>
          <span className="panel-title">Export Data &amp; Self-Contained Packages</span>

          <label className="form-field">
            <span className="form-label">Select Quiz to Export</span>
            <select className="form-select" value={exportQuizId} onChange={(e) => setExportQuizId(e.target.value)}>
              {quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title} ({q.year} · {q.status || 'OPEN'})
                </option>
              ))}
            </select>
          </label>

          {/* Complete .pmquiz.zip Builder */}
          <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <strong style={{ fontSize: 'var(--text-sm)' }}>Complete Self-Contained Archive (.pmquiz.zip)</strong>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: 'var(--text-xs)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input type="checkbox" checked={incQuiz} onChange={(e) => setIncQuiz(e.target.checked)} /> Quiz Config, Rounds &amp; Fixtures
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input type="checkbox" checked={incQuestions} onChange={(e) => setIncQuestions(e.target.checked)} /> Questions, Clues &amp; Facts
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input type="checkbox" checked={incTeams} onChange={(e) => setIncTeams(e.target.checked)} /> Teams &amp; POC Contacts
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input type="checkbox" checked={incScorecard} onChange={(e) => setIncScorecard(e.target.checked)} /> Scorecard &amp; Audit Log
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input type="checkbox" checked={incTemplates} onChange={(e) => setIncTemplates(e.target.checked)} /> Stage &amp; Print Templates
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input type="checkbox" checked={incAssets} onChange={(e) => setIncAssets(e.target.checked)} /> Audio, Emblem &amp; Images
              </label>
            </div>
            <button type="button" className="tool-btn accent" disabled={exportBusy || !selectedQuiz} onClick={handleExportCompleteZip}>
              {exportBusy ? 'Packaging Archive...' : 'Download .pmquiz.zip Archive'}
            </button>
          </div>

          {/* Excel Quick Exports */}
          <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <strong style={{ fontSize: 'var(--text-sm)' }}>Excel (.xlsx) Selective Exports</strong>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button type="button" className="tool-btn" onClick={() => handleExportQuestionsExcel('QUIZ')}>
                Quiz Questions (.xlsx)
              </button>
              <button type="button" className="tool-btn" onClick={() => handleExportQuestionsExcel('GLOBAL')}>
                All Library Questions ({questionLibrary.length}) (.xlsx)
              </button>
              <button type="button" className="tool-btn" onClick={() => handleExportTeamsExcel('QUIZ')}>
                Quiz Teams &amp; POCs (.xlsx)
              </button>
              <button type="button" className="tool-btn" onClick={() => handleExportTeamsExcel('MASTER')}>
                Master Teams Directory ({masterTeams.length}) (.xlsx)
              </button>
              <button type="button" className="tool-btn accent" onClick={handleExportScorecardExcel}>
                Scorecard &amp; Audit Report (.xlsx)
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: GUARDED IMPORT & PRE-IMPORT CONFLICT DIFF */}
        <div className="panel-card" style={{ gap: '12px' }}>
          <span className="panel-title">Guarded Import (Zero Accidental Overwrites)</span>
          <div className="panel-subtext">
            Upload any <code>.pmquiz.zip</code> archive or <code>.xlsx / .csv</code> workbook. Nothing changes until you review the conflict diff below and confirm.
          </div>

          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '20px',
              borderRadius: '10px',
              border: '2px dashed var(--color-rule)',
              backgroundColor: 'var(--color-paper-2)',
              cursor: 'pointer',
              textAlign: 'center',
            }}
          >
            <strong style={{ fontSize: 'var(--text-sm)' }}>Click to Choose .pmquiz.zip or .xlsx / .csv File</strong>
            <span className="panel-subtext">Auto-detects Complete Quiz Packages, Questions Workbooks, and Teams+POC Rosters</span>
            <input
              type="file"
              accept=".zip,.xlsx,.xls,.csv"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelected(f);
                e.target.value = '';
              }}
            />
          </label>

          {/* Pre-Import Review: .pmquiz.zip */}
          {pendingZip && (
            <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderColor: 'var(--color-accent)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Archive Inspection Ready</strong>
                <span className="status-pill cool">Schema v{pendingZip.parsed.manifest.schemaVersion}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--text-xs)' }}>
                {pendingZip.diff.summaries.map((s) => (
                  <div key={s.entityType} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 6px', backgroundColor: 'var(--color-paper-2)', borderRadius: '6px' }}>
                    <strong>{s.entityType}</strong>
                    <span>
                      <span style={{ color: 'var(--color-ok)' }}>{s.newCount} new</span> ·{' '}
                      <span>{s.identicalCount} identical</span> ·{' '}
                      <span style={{ color: s.conflictCount > 0 ? 'var(--color-bad)' : 'var(--color-muted)', fontWeight: 700 }}>
                        {s.conflictCount} conflict(s)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
              <label className="form-field">
                <span className="form-label">Conflict Guard Policy</span>
                <select className="form-select" value={zipPolicy} onChange={(e) => setZipPolicy(e.target.value as ConflictResolutionPolicy)}>
                  <option value="SKIP_EXISTING">Skip Existing (Safe Default — Only Add New)</option>
                  <option value="IMPORT_AS_COPY">Import as New Copy (Keep Both Versions)</option>
                  <option value="UPDATE_EXISTING">Update Existing Records</option>
                </select>
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="tool-btn accent"
                  onClick={async () => {
                    const totalConflicts = pendingZip.diff.summaries.reduce((s, d) => s + d.conflictCount, 0);
                    const applyWith = async (pol: ConflictResolutionPolicy) => {
                      await onApplyZipImport(pendingZip.parsed, pol);
                      setPendingZip(null);
                      setFeedback({ kind: 'ok', text: `Imported .pmquiz.zip archive using policy "${pol}".` });
                    };
                    if (zipPolicy === 'UPDATE_EXISTING' && totalConflicts > 0) {
                      setConfirmSpec({
                        severity: 'danger',
                        title: `Overwrite ${totalConflicts} Existing Record(s)?`,
                        message: 'You selected "Update Existing Records" and this package contains conflicts with data already in your SQLite database.',
                        consequences: [
                          `${totalConflicts} conflicting record(s) will be overwritten with the imported file's contents.`,
                        ],
                        confirmLabel: `Overwrite ${totalConflicts} Conflict(s)`,
                        safeAlternative: {
                          label: 'Skip Conflicts (Safe Merge)',
                          onClick: () => { void applyWith('SKIP_EXISTING'); },
                        },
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

          {/* Pre-Import Review: Questions Excel Deduplication */}
          {pendingExcelQs && (
            <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderColor: 'var(--color-accent)' }}>
              <strong>Questions Excel Deduplication ({pendingExcelQs.length} rows)</strong>
              <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {pendingExcelQs.map((c, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '0.72rem', padding: '4px 6px', backgroundColor: 'var(--color-paper-2)', borderRadius: '6px' }}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className={`status-pill ${c.matchKind === 'NEW' ? 'ok' : 'warn'}`} style={{ fontSize: '0.62rem', marginRight: '4px' }}>{c.matchKind}</span>
                      {c.incoming.prompt?.mr || c.incoming.prompt?.en}
                    </span>
                    <select
                      className="filter-select"
                      style={{ height: '24px', fontSize: '0.68rem' }}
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
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="tool-btn accent"
                  onClick={() => {
                    const updatedCandidates = pendingExcelQs.map((c, idx) => ({
                      ...c,
                      resolution: excelQResolutions[idx] || c.resolution,
                    }));
                    const { nextQuestions, added, overwritten, skipped } = applyDeduplicatedImport(
                      questionLibrary,
                      updatedCandidates
                    );
                    onApplyQuestionsExcelImport(nextQuestions, exportQuizId);
                    setPendingExcelQs(null);
                    setFeedback({ kind: 'ok', text: `Excel Import complete: ${added} added, ${overwritten} updated, ${skipped} skipped.` });
                  }}
                >
                  Confirm Questions Import
                </button>
                <button type="button" className="tool-btn" onClick={() => setPendingExcelQs(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Pre-Import Review: Teams + POCs Excel */}
          {pendingExcelTeams && (
            <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderColor: 'var(--color-accent)' }}>
              <strong>Teams &amp; POCs Workbook Detected ({pendingExcelTeams.length} teams)</strong>
              <label className="form-field">
                <span className="form-label">Conflict Policy</span>
                <select className="form-select" value={teamsPolicy} onChange={(e) => setTeamsPolicy(e.target.value as ConflictResolutionPolicy)}>
                  <option value="SKIP_EXISTING">Skip Existing Teams</option>
                  <option value="UPDATE_EXISTING">Update Existing Teams &amp; POCs</option>
                  <option value="IMPORT_AS_COPY">Import All as New Copies</option>
                </select>
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="tool-btn accent"
                  onClick={() => {
                    const applyTeams = (pol: ConflictResolutionPolicy) => {
                      onApplyTeamsExcelImport(pendingExcelTeams, pol);
                      setPendingExcelTeams(null);
                      setFeedback({ kind: 'ok', text: `Imported ${pendingExcelTeams.length} team(s) with POC contacts.` });
                    };
                    if (teamsPolicy === 'UPDATE_EXISTING') {
                      setConfirmSpec({
                        severity: 'warn',
                        title: `Overwrite Existing Teams & POCs from Excel?`,
                        message: `Matching teams in your Master Directory will be overwritten with rows from this spreadsheet (${pendingExcelTeams.length} rows).`,
                        consequences: ['Existing POC mobile numbers and member rosters on matching team IDs will be replaced.'],
                        confirmLabel: 'Overwrite Matching Teams',
                        safeAlternative: {
                          label: 'Skip Existing (Add New Only)',
                          onClick: () => applyTeams('SKIP_EXISTING'),
                        },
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
      </div>
      <RiskConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
    </div>
  );
};
