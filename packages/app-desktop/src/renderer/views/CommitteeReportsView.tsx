import React, { useEffect, useMemo, useState } from 'react';
import type { LanguageCode, QuestionRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from './QuizzesHubView';
import type { AuditEventCategory } from '../../domain/AuditEventService';
import {
  buildAuditCsvBytes,
  buildCommitteeReportExcelBytes,
  buildCommitteeReportHtml,
  computeCommitteeReportBundle,
  type CommitteeReportOptions,
  type CommitteeReportType,
  type CommitteeSignatory,
} from '../../domain/CommitteeReportEngine';
import {
  buildAllMatchesMatrixPrintHtml,
  buildAllMatchesMatrixWorkbookBytes,
  buildMatrixScoresheetExcelBytes,
  buildMatrixScoresheetHtml,
  computeMatrixScoresheet,
} from '../../domain/MatrixScoresheetEngine';
import { hasExplicitSubrounds } from '../../domain/MatchStructureEngine';

type ExtendedReportTab = CommitteeReportType | 'MATRIX_SCORESHEET';

export interface CommitteeReportsViewProps {
  quizzes: StoredQuizRecord[];
  activeQuizId: string;
  questionLibrary: QuestionRecord[];
  language: LanguageCode;
  useDevanagariNumerals: boolean;
}

function downloadBytes(bytes: Uint8Array, filename: string, mime: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugName(s: string): string {
  return s.replace(/[^a-zA-Z0-9\u0900-\u097F]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 44) || 'Report';
}

export const CommitteeReportsView: React.FC<CommitteeReportsViewProps> = ({
  quizzes,
  activeQuizId,
  questionLibrary,
  language,
  useDevanagariNumerals,
}) => {
  const [selectedQuizId, setSelectedQuizId] = useState<string>(activeQuizId || quizzes[0]?.id || '');
  const [reportType, setReportType] = useState<ExtendedReportTab>('SUMMARY_REPORT');
  const [selectedMatrixMatchId, setSelectedMatrixMatchId] = useState<string>('ALL');
  const [reportLang, setReportLang] = useState<LanguageCode>(language);

  // Customization options
  const [includeSchoolLogo, setIncludeSchoolLogo] = useState(true);
  const [includePresidentTribute, setIncludePresidentTribute] = useState(true);
  const [includePocContacts, setIncludePocContacts] = useState(true);
  const [includeSvgCharts, setIncludeSvgCharts] = useState(true);
  const [includeFullAuditLedger, setIncludeFullAuditLedger] = useState(true);
  const [customRemarks, setCustomRemarks] = useState('');
  const [signatories, setSignatories] = useState<CommitteeSignatory[]>([
    { name: 'Quiz Conductor', role: 'Conducting Officer' },
    { name: 'Chief Scorer', role: 'Score Verification' },
    { name: 'Committee Observer', role: 'School Management' },
    { name: 'Principal / President', role: 'Final Approval' },
  ]);

  // Interactive Audit Explorer filters
  const [auditCatFilter, setAuditCatFilter] = useState<AuditEventCategory | 'ALL'>('ALL');
  const [auditSeverityFilter, setAuditSeverityFilter] = useState<'ALL' | 'EXCEPTION'>('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!quizzes.some((q) => q.id === selectedQuizId)) {
      setSelectedQuizId(activeQuizId || quizzes[0]?.id || '');
    }
  }, [activeQuizId, quizzes, selectedQuizId]);

  useEffect(() => {
    setReportLang(language);
  }, [language]);

  const targetQuiz = useMemo(
    () => quizzes.find((q) => q.id === selectedQuizId) || quizzes[0],
    [quizzes, selectedQuizId]
  );

  // Pre-populate signatories from quiz officials when switching quiz
  useEffect(() => {
    if (!targetQuiz) return;
    if (targetQuiz.officials && targetQuiz.officials.length > 0) {
      const mapped = targetQuiz.officials.slice(0, 4).map((o) => ({ name: o.name, role: o.role }));
      if (mapped.length < 2) {
        mapped.push({ name: 'Principal / Committee Chair', role: 'Final Approval' });
      }
      setSignatories(mapped);
    }
  }, [targetQuiz?.id]);

  const bundle = useMemo(() => {
    if (!targetQuiz) return null;
    return computeCommitteeReportBundle(targetQuiz, questionLibrary, reportLang);
  }, [targetQuiz, questionLibrary, reportLang]);

  const options: CommitteeReportOptions = useMemo(
    () => ({
      language: reportLang,
      useDevanagariNumerals: reportLang === 'en' ? false : useDevanagariNumerals,
      includePocContacts,
      includeSvgCharts,
      includeFullAuditLedger,
      includeSchoolLogo,
      includePresidentTribute,
      customRemarks,
      signatories,
    }),
    [
      reportLang,
      useDevanagariNumerals,
      includePocContacts,
      includeSvgCharts,
      includeFullAuditLedger,
      includeSchoolLogo,
      includePresidentTribute,
      customRemarks,
      signatories,
    ]
  );

  const availableMatches = useMemo(() => {
    if (!targetQuiz) return [];
    const out: Array<{ id: string; label: string }> = [];
    for (const r of targetQuiz.rounds || []) {
      const rName = r.title?.[reportLang] || r.title?.en || r.title?.mr || `Round ${r.index}`;
      for (const m of r.matches || []) {
        out.push({ id: m.id, label: `${rName} · ${m.title} (${m.participantSlotIds?.length ?? 0}T)` });
      }
    }
    return out;
  }, [targetQuiz, reportLang]);

  useEffect(() => {
    if (!targetQuiz) return;
    if (availableMatches.length > 1) {
      setSelectedMatrixMatchId(availableMatches[0].id);
    } else {
      setSelectedMatrixMatchId('ALL');
    }
  }, [targetQuiz?.id]);

  const matrixData = useMemo(() => {
    if (!targetQuiz) return null;
    return computeMatrixScoresheet(targetQuiz, {
      language: reportLang,
      useDevanagariNumerals: reportLang === 'en' ? false : useDevanagariNumerals,
      matchId: selectedMatrixMatchId !== 'ALL' ? selectedMatrixMatchId : undefined,
    });
  }, [targetQuiz, reportLang, useDevanagariNumerals, selectedMatrixMatchId]);

  const reportHtml = useMemo(() => {
    if (reportType === 'MATRIX_SCORESHEET' && matrixData) {
      return buildMatrixScoresheetHtml(matrixData, {
        language: reportLang,
        useDevanagariNumerals: reportLang === 'en' ? false : useDevanagariNumerals,
        schoolLogoUrl: includeSchoolLogo ? targetQuiz?.stageBranding?.schoolLogoUrl : undefined,
        customRemarks,
        signatories,
      });
    }
    if (!bundle) return '';
    return buildCommitteeReportHtml(bundle, reportType as CommitteeReportType, options);
  }, [bundle, reportType, options, matrixData, reportLang, useDevanagariNumerals, includeSchoolLogo, targetQuiz, customRemarks, signatories]);

  const filteredAuditEvents = useMemo(() => {
    if (!bundle) return [];
    const q = auditSearch.trim().toLowerCase();
    return bundle.auditEvents.filter((ev) => {
      if (auditCatFilter !== 'ALL' && ev.category !== auditCatFilter) return false;
      if (auditSeverityFilter === 'EXCEPTION' && ev.severity !== 'EXCEPTION') return false;
      if (q) {
        const hay = `${ev.actionType} ${ev.actorName} ${ev.teamLabel || ''} ${ev.summary} ${ev.reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bundle, auditCatFilter, auditSeverityFilter, auditSearch]);

  if (!targetQuiz || !bundle) {
    return (
      <section className="panel-card" style={{ padding: 24 }}>
        <h2 style={{ margin: 0 }}>School Committee Reports</h2>
        <p style={{ color: 'var(--color-muted)' }}>Create or select a quiz to generate official Audit and Summary dossiers.</p>
      </section>
    );
  }

  const handlePrintPdf = () => {
    const win = window.open('', '_blank', 'width=980,height=760');
    if (!win) {
      setStatusMsg('Popup blocked — please allow popups or download the .html dossier and print it.');
      return;
    }
    win.document.open();
    win.document.write(reportHtml);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 350);
    setStatusMsg('Opened A4 Print / Save-as-PDF dialog.');
  };

  const handleDownloadHtml = () => {
    const bytes = new TextEncoder().encode(reportHtml);
    const fname = `${slugName(targetQuiz.title)}_${reportType}.html`;
    downloadBytes(bytes, fname, 'text/html;charset=utf-8');
    setStatusMsg(`Downloaded archival dossier: ${fname}`);
  };

  const handleDownloadExcel = () => {
    const bytes = buildCommitteeReportExcelBytes(bundle);
    const fname = `${slugName(targetQuiz.title)}_Committee_Audit_Workbook.xlsx`;
    downloadBytes(bytes, fname, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    setStatusMsg(`Exported 6-sheet Excel Audit Workbook: ${fname}`);
  };

  const handleDownloadMatrixExcel = () => {
    if (!matrixData) return;
    const bytes = buildMatrixScoresheetExcelBytes(
      matrixData,
      reportLang === 'en' ? false : useDevanagariNumerals
    );
    const fname = `${slugName(targetQuiz.title)}_Matrix_Scoresheet_${reportLang}.xlsx`;
    downloadBytes(bytes, fname, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    setStatusMsg(`Exported merged-cell Matrix Scoresheet Excel: ${fname}`);
  };

  const handleDownloadAllMatchesMatrixExcel = () => {
    if (!targetQuiz) return;
    const bytes = buildAllMatchesMatrixWorkbookBytes(targetQuiz, {
      language: reportLang,
      useDevanagariNumerals: reportLang === 'en' ? false : useDevanagariNumerals,
    });
    const fname = `${slugName(targetQuiz.title)}_All_Matches_Matrix_${reportLang}.xlsx`;
    downloadBytes(bytes, fname, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    setStatusMsg(`Exported multi-sheet All Matches Matrix workbook: ${fname}`);
  };

  const handlePrintAllMatchesMatrixBooklet = () => {
    if (!targetQuiz) return;
    const bookletHtml = buildAllMatchesMatrixPrintHtml(targetQuiz, {
      language: reportLang,
      useDevanagariNumerals: reportLang === 'en' ? false : useDevanagariNumerals,
      schoolLogoUrl: includeSchoolLogo ? targetQuiz.stageBranding?.schoolLogoUrl : undefined,
      customRemarks,
      signatories,
    });
    const win = window.open('', '_blank', 'width=980,height=760');
    if (!win) {
      setStatusMsg('Popup blocked — please allow popups to print the All Matches Matrix Booklet.');
      return;
    }
    win.document.open();
    win.document.write(bookletHtml);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 350);
    setStatusMsg('Opened A4 All Matches Matrix Booklet Print / Save-as-PDF dialog.');
  };

  const handleDownloadCsv = () => {
    const bytes = buildAuditCsvBytes(bundle.auditEvents);
    const fname = `${slugName(targetQuiz.title)}_Audit_Ledger.csv`;
    downloadBytes(bytes, fname, 'text/csv;charset=utf-8');
    setStatusMsg(`Exported Audit Ledger CSV: ${fname}`);
  };

  const handleSaveToSqliteArchive = async () => {
    try {
      const payload = {
        id: `rep_${targetQuiz.id}_${reportType}_${Date.now()}`,
        title: `${reportType.replace(/_/g, ' ')} — ${targetQuiz.title}`,
        eventTitle: targetQuiz.title,
        templateName: `Committee ${reportType}`,
        docType: reportType,
        pageCount: Math.max(1, Math.ceil(bundle.auditEvents.length / 25)),
        htmlMarkup: reportHtml,
      };
      const res = await fetch('/api/v1/print/artifacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatusMsg('Archived immutable report snapshot to SQLite Audit Archive.');
    } catch (err) {
      setStatusMsg(`Archive save failed: ${(err as Error).message}`);
    }
  };

  const cv = bundle.chainVerification;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Governance Header */}
      <div className="panel-card" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--color-accent)' }}>
              📋 SCHOOL COMMITTEE GOVERNANCE &amp; REPORTING STUDIO
            </div>
            <h2 style={{ margin: '3px 0 0', fontSize: '1.3rem', fontWeight: 800 }}>
              {targetQuiz.title} · Official Reports
            </h2>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-muted)', marginTop: 3 }}>
              {cv.valid
                ? cv.reconstructedCount > 0
                  ? `🟡 Reconstructed from Attempt Log (${cv.totalEvents} events · SHA-256 Verified)`
                  : `🟢 Tamper-Evident SHA-256 Hash Chain Verified (${cv.totalEvents} events)`
                : `🔴 Hash Chain Tampering Detected at Seq #${cv.brokenAtSeq}`}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <select
              aria-label="Select Quiz for Committee Reports"
              value={selectedQuizId}
              onChange={(e) => setSelectedQuizId(e.target.value)}
              style={{
                minWidth: 220,
                padding: '7px 10px',
                borderRadius: 8,
                background: 'var(--color-paper)',
                color: 'var(--color-ink)',
                border: '1px solid var(--color-rule)',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              {quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title} ({q.status || 'OPEN'})
                </option>
              ))}
            </select>

            <div style={{ display: 'inline-flex', gap: 4, background: 'var(--color-paper)', border: '1px solid var(--color-rule)', borderRadius: 8, padding: 3 }}>
              {(['mr', 'hi', 'en'] as LanguageCode[]).map((lc) => (
                <button
                  key={lc}
                  type="button"
                  className={reportLang === lc ? 'tool-btn accent' : 'tool-btn'}
                  style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                  onClick={() => setReportLang(lc)}
                >
                  {lc === 'mr' ? 'मराठी' : lc === 'hi' ? 'हिन्दी' : 'English'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 5 Report Type Switcher Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {(
            [
              { id: 'SUMMARY_REPORT', label: '📋 Executive Committee Summary' },
              { id: 'MATRIX_SCORESHEET', label: '📊 Matrix Scoresheet (गुणतालिका तक्ता)' },
              { id: 'AUDIT_REPORT', label: `🔍 Forensic Audit Report (${bundle.auditEvents.length})` },
              { id: 'ITEM_ANALYSIS_REPORT', label: `📝 Question Item Analysis (${bundle.itemAnalysis.length})` },
              { id: 'FAIRNESS_CERTIFICATE', label: '🛡️ 1-Page Fairness Clearance' },
            ] as Array<{ id: ExtendedReportTab; label: string }>
          ).map((rt) => (
            <button
              key={rt.id}
              type="button"
              className={reportType === rt.id ? 'tool-btn accent' : 'tool-btn'}
              style={{ padding: '7px 14px', fontSize: '0.8rem', fontWeight: reportType === rt.id ? 700 : 500 }}
              onClick={() => setReportType(rt.id)}
            >
              {rt.label}
            </button>
          ))}
        </div>

        {/* Matrix Scoresheet Match Scope Selector */}
        {reportType === 'MATRIX_SCORESHEET' && availableMatches.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingTop: 4 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-muted)' }}>
              Scoresheet Scope (Teams &amp; Match):
            </span>
            <select
              aria-label="Select Match Scope for Matrix Scoresheet"
              value={selectedMatrixMatchId}
              onChange={(e) => setSelectedMatrixMatchId(e.target.value)}
              style={{
                minWidth: 260,
                padding: '6px 10px',
                borderRadius: 8,
                background: 'var(--color-paper)',
                color: 'var(--color-ink)',
                border: '1px solid var(--color-rule)',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              {availableMatches.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              {!(targetQuiz.rounds || []).some((r) => hasExplicitSubrounds(r)) && (
                <option value="ALL">All Enrolled Teams ({targetQuiz.teams?.length ?? 0} Teams)</option>
              )}
            </select>
            {availableMatches.length > 1 && (
              <>
                <button type="button" className="tool-btn accent" style={{ fontSize: '0.74rem', padding: '5px 10px' }} onClick={handleDownloadAllMatchesMatrixExcel}>
                  📥 All Matches Matrix (.xlsx)
                </button>
                <button type="button" className="tool-btn" style={{ fontSize: '0.74rem', padding: '5px 10px' }} onClick={handlePrintAllMatchesMatrixBooklet}>
                  🖨️ All Matches Booklet (PDF)
                </button>
              </>
            )}
            {matrixData && (
              <span className={`status-pill ${matrixData.isInProgress ? '' : 'ok'}`} style={{ fontSize: '0.74rem' }}>
                {matrixData.statusLabel}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Interactive Audit Event Explorer (Shown in Audit Report mode for fast filtering before printing) */}
      {reportType === 'AUDIT_REPORT' && (
        <div className="panel-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
              🔎 Interactive Audit Event Inspector ({filteredAuditEvents.length} / {bundle.auditEvents.length} events)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <select
                value={auditCatFilter}
                onChange={(e) => setAuditCatFilter(e.target.value as AuditEventCategory | 'ALL')}
                style={{ padding: '5px 8px', borderRadius: 6, background: 'var(--color-paper)', color: 'var(--color-ink)', border: '1px solid var(--color-rule)', fontSize: '0.76rem' }}
              >
                <option value="ALL">All Categories</option>
                <option value="LIFECYCLE">Lifecycle</option>
                <option value="ROUND_MATCH">Round &amp; Match</option>
                <option value="ANSWER_SCORING">Answer &amp; Scoring</option>
                <option value="TIMER">Timer</option>
                <option value="BUZZER_PASS">Buzzer &amp; Pass</option>
                <option value="SEATING_BRACKET">Seating &amp; Bracket</option>
                <option value="OVERRIDE_UNDO">Overrides &amp; Undos</option>
              </select>
              <button
                type="button"
                className={auditSeverityFilter === 'EXCEPTION' ? 'tool-btn accent' : 'tool-btn'}
                style={{ fontSize: '0.75rem', padding: '5px 10px' }}
                onClick={() => setAuditSeverityFilter((p) => (p === 'EXCEPTION' ? 'ALL' : 'EXCEPTION'))}
              >
                ⚠ Exceptions Only ({bundle.exceptionEvents.length})
              </button>
              <input
                type="text"
                placeholder="Search actor, team, action…"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                style={{ padding: '5px 9px', borderRadius: 6, background: 'var(--color-paper)', color: 'var(--color-ink)', border: '1px solid var(--color-rule)', fontSize: '0.76rem', minWidth: 180 }}
              />
            </div>
          </div>

          <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--color-rule)', borderRadius: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
              <thead>
                <tr style={{ background: 'var(--color-paper)', textAlign: 'left' }}>
                  <th style={{ padding: '6px 8px' }}>Seq</th>
                  <th style={{ padding: '6px 8px' }}>Time</th>
                  <th style={{ padding: '6px 8px' }}>Actor</th>
                  <th style={{ padding: '6px 8px' }}>Action</th>
                  <th style={{ padding: '6px 8px' }}>Team</th>
                  <th style={{ padding: '6px 8px' }}>Summary</th>
                </tr>
              </thead>
              <tbody>
                {filteredAuditEvents.slice(0, 60).map((ev) => (
                  <tr
                    key={ev.id}
                    style={{
                      borderTop: '1px solid var(--color-rule)',
                      background: ev.severity === 'EXCEPTION' ? 'var(--color-bad-soft)' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '5px 8px', fontFamily: 'var(--font-mono)' }}>#{ev.seq}</td>
                    <td style={{ padding: '5px 8px', fontFamily: 'var(--font-mono)' }}>{new Date(ev.timestampIso).toLocaleTimeString()}</td>
                    <td style={{ padding: '5px 8px' }}>{ev.actorName}</td>
                    <td style={{ padding: '5px 8px', fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>{ev.actionType}</td>
                    <td style={{ padding: '5px 8px' }}>{ev.teamLabel || '—'}</td>
                    <td style={{ padding: '5px 8px' }}>{ev.summary}</td>
                  </tr>
                ))}
                {filteredAuditEvents.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: 14, textAlign: 'center', color: 'var(--color-muted)' }}>
                      No audit events match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace: Live A4 Print Preview + Customization & Export Panel */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(300px, 0.8fr)', gap: 16, alignItems: 'start' }}>
        {/* Live A4 Dossier Preview */}
        <div className="panel-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>📄 Live A4 Print Preview (WYSIWYG)</div>
            <button type="button" className="tool-btn accent" onClick={handlePrintPdf}>
              🖨️ Print / Save as PDF
            </button>
          </div>
          <div style={{ background: '#1E2430', padding: 14, borderRadius: 10, border: '1px solid var(--color-rule)' }}>
            <iframe
              title="Committee Report A4 Preview"
              srcDoc={reportHtml}
              style={{
                width: '100%',
                height: 760,
                border: 'none',
                borderRadius: 6,
                background: '#FFFFFF',
                boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
              }}
            />
          </div>
        </div>

        {/* Right Controls: Report Sections, Signatories & Multi-Format Export */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="panel-card" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 800 }}>⚙️ Report Sections &amp; Signatories</div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.79rem' }}>
              {[
                { label: 'Include School Emblem / Logo', val: includeSchoolLogo, set: setIncludeSchoolLogo },
                { label: 'Include President Tribute Portrait', val: includePresidentTribute, set: setIncludePresidentTribute },
                { label: 'Include Teacher / POC Mobile Numbers', val: includePocContacts, set: setIncludePocContacts },
                { label: 'Include Print-Sharp SVG Charts', val: includeSvgCharts, set: setIncludeSvgCharts },
                { label: 'Include Full Chronological Audit Ledger', val: includeFullAuditLedger, set: setIncludeFullAuditLedger },
              ].map((opt) => (
                <label key={opt.label} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={opt.val} onChange={(e) => opt.set(e.target.checked)} />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <div>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase', display: 'block', marginBottom: 4 }}>
                Committee Remarks / Resolution Note
              </label>
              <textarea
                rows={2}
                placeholder="Optional note printed above signatures (e.g., Approved by School Quiz Committee)..."
                value={customRemarks}
                onChange={(e) => setCustomRemarks(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 9px',
                  borderRadius: 7,
                  background: 'var(--color-paper)',
                  color: 'var(--color-ink)',
                  border: '1px solid var(--color-rule)',
                  fontSize: '0.78rem',
                  resize: 'vertical',
                }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase' }}>
                  Signatories ({signatories.length})
                </span>
                <button
                  type="button"
                  className="tool-btn"
                  style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                  onClick={() => setSignatories((prev) => [...prev, { name: 'Official Name', role: 'Committee Member' }])}
                >
                  + Add
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {signatories.map((sig, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 5 }}>
                    <input
                      type="text"
                      value={sig.name}
                      onChange={(e) =>
                        setSignatories((prev) => prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)))
                      }
                      style={{ padding: '5px 7px', borderRadius: 6, background: 'var(--color-paper)', color: 'var(--color-ink)', border: '1px solid var(--color-rule)', fontSize: '0.74rem' }}
                    />
                    <input
                      type="text"
                      value={sig.role}
                      onChange={(e) =>
                        setSignatories((prev) => prev.map((s, i) => (i === idx ? { ...s, role: e.target.value } : s)))
                      }
                      style={{ padding: '5px 7px', borderRadius: 6, background: 'var(--color-paper)', color: 'var(--color-ink)', border: '1px solid var(--color-rule)', fontSize: '0.74rem' }}
                    />
                    <button
                      type="button"
                      className="tool-btn"
                      style={{ padding: '4px 7px', fontSize: '0.72rem' }}
                      onClick={() => setSignatories((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="panel-card" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 800 }}>📤 Export &amp; Committee Archival</div>
            <button type="button" className="tool-btn accent" style={{ width: '100%', justifyContent: 'center', padding: '9px 12px' }} onClick={handlePrintPdf}>
              🖨️ Print / Save as A4 PDF
            </button>
            <button type="button" className="tool-btn" style={{ width: '100%', justifyContent: 'center', padding: '8px 12px' }} onClick={handleDownloadMatrixExcel}>
              📋 Export Matrix Scoresheet (.xlsx)
            </button>
            <button type="button" className="tool-btn" style={{ width: '100%', justifyContent: 'center', padding: '8px 12px' }} onClick={handleDownloadHtml}>
              📄 Download Archival Dossier (.html)
            </button>
            <button type="button" className="tool-btn" style={{ width: '100%', justifyContent: 'center', padding: '8px 12px' }} onClick={handleDownloadExcel}>
              📊 Export 6-Sheet Audit Workbook (.xlsx)
            </button>
            <button type="button" className="tool-btn" style={{ width: '100%', justifyContent: 'center', padding: '8px 12px' }} onClick={handleDownloadCsv}>
              🧾 Export Audit Event Ledger (.csv)
            </button>
            <button type="button" className="tool-btn" style={{ width: '100%', justifyContent: 'center', padding: '8px 12px' }} onClick={handleSaveToSqliteArchive}>
              🗄️ Save Snapshot to SQLite Archive
            </button>

            {statusMsg && (
              <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--color-ok-soft)', border: '1px solid var(--color-ok)', color: 'var(--color-ink)', fontSize: '0.76rem' }}>
                {statusMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
