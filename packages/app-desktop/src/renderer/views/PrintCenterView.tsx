import React, { useEffect, useMemo, useState } from 'react';
import type { LanguageCode, QuestionRecord, RoundConfig, TeamRecord } from '@quiz/contracts';
import { ModalDialog, formatNumerals, formatScoreHalfPoints, resolveLocalizedText } from '@quiz/ui-kit';

export interface PrintCenterViewProps {
  organizationName: string;
  eventTitle: string;
  teams: TeamRecord[];
  rounds?: RoundConfig[];
  questions: QuestionRecord[];
  teamScores: Record<string, number>;
  language: LanguageCode;
  useDevanagariNumerals: boolean;
}

type DocType = 'CERTIFICATE' | 'SLIDE_DECK' | 'CONDUCTOR_BOOKLET' | 'SCORE_SHEET';
type BorderStyle = 'double' | 'hairline' | 'architectural' | 'none';

interface SavedPrintTemplate {
  id: string;
  name: string;
  docType: DocType;
  updatedAtIso: string;
  config: {
    certHeading: string;
    citationText: string;
    eventDate: string;
    venue: string;
    borderStyle: BorderStyle;
    accentHex: string;
    orientation: 'landscape' | 'portrait';
    showRank: boolean;
    showScore: boolean;
    showSchool: boolean;
    showMembers: boolean;
    twoSlidesPerQuestion: boolean;
    signatories: Array<{ name: string; role: string }>;
    logoDataUrl: string;
    photoDataUrl: string;
  };
}

interface SavedArtifact {
  id: string;
  title: string;
  eventTitle: string;
  templateName: string;
  docType: string;
  pageCount: number;
  htmlMarkup: string;
  createdAtIso: string;
}

const ACCENT_PRESETS = [
  { id: 'bronze', label: 'Muted Bronze', hex: '#8F6532' },
  { id: 'navy', label: 'Slate Navy', hex: '#2B4A78' },
  { id: 'emerald', label: 'Forest Emerald', hex: '#1F6345' },
  { id: 'mono', label: 'Monochrome Ink', hex: '#18191C' },
] as const;

export const PrintCenterView: React.FC<PrintCenterViewProps> = ({
  organizationName,
  eventTitle,
  teams,
  rounds: _rounds,
  questions,
  teamScores,
  language,
  useDevanagariNumerals,
}) => {
  const [docType, setDocType] = useState<DocType>('CERTIFICATE');
  const [dataSourceMode, setDataSourceMode] = useState<'ACTIVE_QUIZ' | 'CUSTOM_EVENT'>('ACTIVE_QUIZ');
  const [customOrg, setCustomOrg] = useState(organizationName);
  const [customEvent, setCustomEvent] = useState(eventTitle);
  const [customRecipientsText, setCustomRecipientsText] = useState(
    'Aarav Deshmukh | Z.P. High School, Parbhani | 1 | 25\nDiya Kulkarni | Maharashtra Vidya Mandir, Pune | 2 | 20'
  );

  // Template Customization State
  const [templateName, setTemplateName] = useState('District Finals Classic');
  const [certHeading, setCertHeading] = useState(
    language === 'mr' ? 'प्रशस्तीपत्र (Certificate of Achievement)' : 'Certificate of Achievement'
  );
  const [citationText, setCitationText] = useState(
    'In recognition of outstanding performance and excellence in the Annual Inter-School Quiz Competition.'
  );
  const [eventDate, setEventDate] = useState('१० नोव्हेंबर २०२६');
  const [venue, setVenue] = useState('परभणी जिल्हा सभागृह');
  const [borderStyle, setBorderStyle] = useState<BorderStyle>('double');
  const [accentHex, setAccentHex] = useState<string>('#8F6532');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [showRank, setShowRank] = useState(true);
  const [showScore, setShowScore] = useState(true);
  const [showSchool, setShowSchool] = useState(true);
  const [showMembers, setShowMembers] = useState(true);
  const [twoSlidesPerQuestion, setTwoSlidesPerQuestion] = useState(true);
  const [signatories, setSignatories] = useState<Array<{ name: string; role: string }>>([
    { name: 'Mr. A. Borade Sir', role: 'Principal (मुख्याध्यापक)' },
    { name: 'Mr. N. Tiwtankar Sir', role: 'Quiz Conductor (स्पर्धा संचालक)' },
  ]);
  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');

  // Persisted Templates & Audit Archive
  const [savedTemplates, setSavedTemplates] = useState<SavedPrintTemplate[]>([]);
  const [savedArtifacts, setSavedArtifacts] = useState<SavedArtifact[]>([]);
  const [showPrintCustomizer, setShowPrintCustomizer] = useState(true);
  const [showAuditArchive, setShowAuditArchive] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [fullPreviewHtml, setFullPreviewHtml] = useState<{ title: string; html: string; pages: number } | null>(null);

  const loadPersisted = async () => {
    try {
      const [tRes, aRes] = await Promise.all([fetch('/api/v1/print/templates'), fetch('/api/v1/print/artifacts')]);
      if (tRes.ok) {
        const td = await tRes.json();
        setSavedTemplates(td.templates || []);
      }
      if (aRes.ok) {
        const ad = await aRes.json();
        setSavedArtifacts(ad.artifacts || []);
      }
    } catch {
      // Standalone mode without backend
    }
  };

  useEffect(() => {
    loadPersisted();
  }, []);

  const handleImageUpload = (setter: (val: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const activeOrg = dataSourceMode === 'CUSTOM_EVENT' ? customOrg : organizationName;
  const activeEvent = dataSourceMode === 'CUSTOM_EVENT' ? customEvent : eventTitle;

  const rankedRecipients = useMemo(() => {
    if (dataSourceMode === 'CUSTOM_EVENT') {
      return customRecipientsText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const [name, school, rankStr, scoreStr] = line.split('|').map((s) => s.trim());
          return {
            rank: Number(rankStr) || idx + 1,
            scoreHalfPoints: Math.round((Number(scoreStr) || 0) * 2),
            team: {
              id: `CUST_${idx}`,
              teamName: name || `Recipient ${idx + 1}`,
              schoolName: school || '',
              tableBadge: '',
              members: [],
            } as TeamRecord,
          };
        });
    }
    const sorted = [...teams]
      .map((t) => ({ team: t, scoreHalfPoints: teamScores[t.id] ?? 0 }))
      .sort((a, b) => b.scoreHalfPoints - a.scoreHalfPoints || a.team.teamName.localeCompare(b.team.teamName));
    // P1-19: Standard competition ranking (1, 1, 3) so tied teams share rank on certificates & score sheets
    let lastRank = 1;
    return sorted.map((row, idx) => {
      if (idx > 0 && row.scoreHalfPoints < sorted[idx - 1].scoreHalfPoints) {
        lastRank = idx + 1;
      }
      return { ...row, rank: lastRank };
    });
  }, [dataSourceMode, customRecipientsText, teams, teamScores]);

  const borderCss =
    borderStyle === 'double'
      ? `border: 6px double ${accentHex}; outline: 1px solid ${accentHex}; outline-offset: -12px;`
      : borderStyle === 'hairline'
      ? `border: 1.5px solid ${accentHex};`
      : borderStyle === 'architectural'
      ? `border: 3px solid ${accentHex}; border-top-width: 10px;`
      : `border: none;`;

  const generatedDoc = useMemo(() => {
    // P2-5: Escape all user-authored text before interpolating into printable HTML
    const esc = (raw: string | number | undefined | null): string =>
      String(raw ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const safeUrl = (url: string): string => {
      const trimmed = (url || '').trim();
      if (/^(data:image\/|https?:\/\/|\/assets\/|\/api\/)/i.test(trimmed)) {
        return esc(trimmed);
      }
      return '';
    };
    const safeLogo = safeUrl(logoDataUrl);
    const safePhoto = safeUrl(photoDataUrl);
    const safeOrg = esc(activeOrg);
    const safeEvent = esc(activeEvent);
    const safeCertHeading = esc(certHeading);
    const safeCitation = esc(citationText);
    const safeDate = esc(eventDate);
    const safeVenue = esc(venue);

    const baseStyle = `
      @page { size: A4 ${orientation}; margin: 14mm; }
      * { box-sizing: border-box; }
      body { margin: 0; padding: 20px; background: #F4F4F2; color: #18191C; font-family: 'Inter', 'Anek Devanagari', 'Noto Sans Devanagari', system-ui, sans-serif; line-height: 1.56; }
      .event, .cert-heading, .recipient { font-family: 'Plus Jakarta Sans', 'Anek Devanagari', 'Inter', sans-serif; }
      .page { background: #FFFFFF; max-width: ${orientation === 'landscape' ? '980px' : '720px'}; margin: 0 auto 24px auto; padding: 40px 48px; page-break-after: always; ${borderCss} }
      .brand-row { display: flex; justify-content: center; align-items: center; gap: 16px; margin-bottom: 10px; }
      .brand-logo { max-height: 64px; max-width: 120px; object-fit: contain; }
      .recipient-photo { width: 84px; height: 84px; border-radius: 50%; object-fit: cover; border: 2px solid ${accentHex}; margin: 8px auto; display: block; }
      .org { font-size: 15px; font-weight: 600; color: ${accentHex}; letter-spacing: 0.04em; text-transform: uppercase; }
      .event { font-size: 22px; font-weight: 700; margin-top: 4px; color: #18191C; }
      .cert-heading { font-size: 28px; font-weight: 700; margin: 18px 0 8px 0; color: ${accentHex}; }
      .recipient { font-size: 30px; font-weight: 700; margin: 12px 0 4px 0; color: #111316; }
      .school { font-size: 16px; color: #4B5262; margin-bottom: 8px; }
      .citation { font-size: 14px; color: #3F434D; max-width: 68ch; margin: 10px auto; }
      .meta-row { display: flex; justify-content: center; gap: 18px; margin-top: 14px; font-size: 14px; font-weight: 600; }
      .pill { padding: 4px 12px; border: 1px solid ${accentHex}; border-radius: 4px; color: ${accentHex}; }
      .footer-grid { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 36px; padding-top: 16px; border-top: 1px solid #E2E3DF; gap: 24px; }
      .sig-block { text-align: center; min-width: 150px; }
      .sig-line { border-top: 1px solid #8E95A5; margin-bottom: 6px; width: 100%; }
      .sig-name { font-weight: 700; font-size: 14px; }
      .sig-role { font-size: 12px; color: #656B76; }
      table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
      th, td { border: 1px solid #D5D8DE; padding: 8px 10px; text-align: left; }
      th { background: #F0F1F4; font-weight: 600; }
      @media print { body { background: #FFFFFF; padding: 0; } .page { margin: 0; max-width: none; } }
    `;

    let bodyHtml = '';
    let pageCount = 1;
    let filename = 'prashnamanjusha-document.html';

    if (docType === 'CERTIFICATE') {
      pageCount = Math.max(1, rankedRecipients.length);
      filename = `Certificates-${activeEvent.slice(0, 24).replace(/\s+/g, '-')}.html`;
      bodyHtml = rankedRecipients
        .map((row) => {
          const membersLine =
            showMembers && row.team.members?.length
              ? `<div style="font-size:13px;color:#4B5262;margin-top:4px;">Members: ${row.team.members.map((m) => esc(m.fullName)).join(', ')}</div>`
              : '';
          return `
            <section class="page" style="text-align:center;">
              <div class="brand-row">
                ${safeLogo ? `<img class="brand-logo" src="${safeLogo}" alt="Logo" />` : ''}
                <div>
                  <div class="org">${safeOrg}</div>
                  <div class="event">${safeEvent}</div>
                </div>
              </div>
              <div class="cert-heading">${safeCertHeading}</div>
              ${safePhoto ? `<img class="recipient-photo" src="${safePhoto}" alt="Event or Recipient Photo" />` : ''}
              <div class="citation">${safeCitation}</div>
              <div class="recipient">${esc(row.team.teamName)}</div>
              ${showSchool && row.team.schoolName ? `<div class="school">${esc(row.team.schoolName)}${row.team.tableBadge ? ` (${esc(row.team.tableBadge)})` : ''}</div>` : ''}
              ${membersLine}
              <div class="meta-row">
                ${showRank ? `<span class="pill">Rank #${esc(formatNumerals(row.rank, useDevanagariNumerals))}</span>` : ''}
                ${showScore ? `<span class="pill">Score: ${esc(formatScoreHalfPoints(row.scoreHalfPoints, useDevanagariNumerals))} pts</span>` : ''}
              </div>
              <div class="footer-grid">
                <div style="text-align:left;font-size:13px;color:#4B5262;">
                  <div><strong>Date:</strong> ${safeDate}</div>
                  <div><strong>Venue:</strong> ${safeVenue}</div>
                </div>
                <div style="display:flex;gap:24px;">
                  ${signatories.map((s) => `<div class="sig-block"><div class="sig-line"></div><div class="sig-name">${esc(s.name)}</div><div class="sig-role">${esc(s.role)}</div></div>`).join('')}
                </div>
              </div>
            </section>
          `;
        })
        .join('');
    } else if (docType === 'SLIDE_DECK') {
      pageCount = twoSlidesPerQuestion ? questions.length * 2 : questions.length;
      filename = `SlideDeck-16x9-${language.toUpperCase()}.html`;
      bodyHtml = questions
        .map((q, idx) => {
          const prompt = esc(resolveLocalizedText(q.prompt, language).primary);
          const optsHtml = (q.options || [])
            .map((o) => `<div style="padding:12px 16px;border:1px solid #C8CCD4;border-radius:6px;font-size:16px;"><strong>${esc(o.displayKey)}.</strong> ${esc(resolveLocalizedText(o.label, language).primary)}</div>`)
            .join('');
          const ansText = esc(resolveLocalizedText(q.secretPayload.officialAnswerDisplay, language).primary);
          const qSlide = `
            <section class="page">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="org">${safeOrg} · ${safeEvent}</span>
                <span class="pill">Q${esc(formatNumerals(idx + 1, useDevanagariNumerals))}</span>
              </div>
              <h2 style="font-size:24px;margin:22px 0 16px 0;">${prompt}</h2>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">${optsHtml}</div>
            </section>
          `;
          if (!twoSlidesPerQuestion) return qSlide;
          return `${qSlide}<section class="page"><div class="org">${safeOrg} · Official Answer</div><h2 style="font-size:20px;color:#4B5262;margin:18px 0 12px 0;">${prompt}</h2><div style="padding:18px;border:2px solid #1F6E43;background:#ECF6F0;border-radius:6px;font-size:22px;font-weight:700;color:#1F6E43;">${ansText}</div></section>`;
        })
        .join('');
    } else if (docType === 'CONDUCTOR_BOOKLET') {
      pageCount = Math.max(1, Math.ceil(questions.length / 6));
      filename = `Master-Conductor-Booklet-${language.toUpperCase()}.html`;
      const rows = questions
        .map((q, idx) => `<tr><td>${idx + 1}</td><td>${esc(q.typeId)}</td><td>${esc(resolveLocalizedText(q.prompt, language).primary)}</td><td><strong>${esc(resolveLocalizedText(q.secretPayload.officialAnswerDisplay, language).primary)}</strong></td></tr>`)
        .join('');
      bodyHtml = `<section class="page"><div class="org">${safeOrg} — HOST CONFIDENTIAL</div><div class="event">${safeEvent} · Master Booklet</div><table><thead><tr><th>#</th><th>Format</th><th>Question</th><th>Official Key</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    } else {
      pageCount = 1;
      filename = `Official-Score-Sheet-${language.toUpperCase()}.html`;
      const rows = rankedRecipients
        .map((r) => `<tr><td>#${esc(formatNumerals(r.rank, useDevanagariNumerals))}</td><td><strong>${esc(r.team.teamName)}</strong></td><td>${esc(r.team.schoolName)}</td><td><strong>${esc(formatScoreHalfPoints(r.scoreHalfPoints, useDevanagariNumerals))} pts</strong></td></tr>`)
        .join('');
      bodyHtml = `<section class="page"><div class="org">${safeOrg}</div><div class="event">${safeEvent} · Official Score Sheet</div><table><thead><tr><th>Rank</th><th>Team / Recipient</th><th>School</th><th>Final Score</th></tr></thead><tbody>${rows}</tbody></table><div class="footer-grid"><div style="font-size:12px;color:#656B76;">Date: ${safeDate} · ${safeVenue}</div><div style="display:flex;gap:24px;">${signatories.map((s) => `<div class="sig-block"><div class="sig-line"></div><div class="sig-name">${esc(s.name)}</div><div class="sig-role">${esc(s.role)}</div></div>`).join('')}</div></div></section>`;
    }

    const htmlMarkup = `<!DOCTYPE html><html lang="${esc(language)}"><head><meta charset="utf-8"/><title>${safeEvent}</title><link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/><link href="https://fonts.googleapis.com/css2?family=Anek+Devanagari:wght@400..800&family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet"/><style>${baseStyle}</style></head><body>${bodyHtml}</body></html>`;
    return { htmlMarkup, pageCount, filename };
  }, [
    docType,
    activeOrg,
    activeEvent,
    certHeading,
    citationText,
    eventDate,
    venue,
    borderCss,
    accentHex,
    orientation,
    showRank,
    showScore,
    showSchool,
    showMembers,
    twoSlidesPerQuestion,
    signatories,
    logoDataUrl,
    photoDataUrl,
    rankedRecipients,
    questions,
    language,
    useDevanagariNumerals,
  ]);

  const handleSaveTemplate = async () => {
    if (!templateName.trim()) {
      setStatusMsg({ kind: 'bad', text: 'Enter a template name before saving.' });
      return;
    }
    try {
      const res = await fetch('/api/v1/print/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: templateName.trim(),
          docType,
          config: {
            certHeading,
            citationText,
            eventDate,
            venue,
            borderStyle,
            accentHex,
            orientation,
            showRank,
            showScore,
            showSchool,
            showMembers,
            twoSlidesPerQuestion,
            signatories,
            logoDataUrl,
            photoDataUrl,
          },
        }),
      });
      if (res.ok) {
        setStatusMsg({ kind: 'ok', text: `Template "${templateName.trim()}" saved to SQLite.` });
        loadPersisted();
      }
    } catch {
      setStatusMsg({ kind: 'bad', text: 'Backend unreachable — start backend to save templates.' });
    }
  };

  const applySavedTemplate = (tpl: SavedPrintTemplate) => {
    setTemplateName(tpl.name);
    setDocType(tpl.docType);
    const c = tpl.config;
    setCertHeading(c.certHeading);
    setCitationText(c.citationText);
    setEventDate(c.eventDate);
    setVenue(c.venue);
    setBorderStyle(c.borderStyle);
    setAccentHex(c.accentHex);
    setOrientation(c.orientation);
    setShowRank(c.showRank);
    setShowScore(c.showScore);
    setShowSchool(c.showSchool);
    setShowMembers(c.showMembers);
    setTwoSlidesPerQuestion(c.twoSlidesPerQuestion);
    setSignatories(c.signatories || []);
    setLogoDataUrl(c.logoDataUrl || '');
    setPhotoDataUrl(c.photoDataUrl || '');
    setStatusMsg({ kind: 'ok', text: `Loaded template "${tpl.name}".` });
  };

  const handleSaveAuditArtifact = async () => {
    try {
      const res = await fetch('/api/v1/print/artifacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${docType} — ${activeEvent}`,
          eventTitle: activeEvent,
          templateName: templateName.trim() || 'Custom Template',
          docType,
          pageCount: generatedDoc.pageCount,
          htmlMarkup: generatedDoc.htmlMarkup,
        }),
      });
      if (res.ok) {
        setStatusMsg({ kind: 'ok', text: 'Final populated artifact archived in SQLite Audit Log.' });
        loadPersisted();
      }
    } catch {
      setStatusMsg({ kind: 'bad', text: 'Backend unreachable — start backend to archive artifacts.' });
    }
  };

  const downloadHtml = (html: string, filename: string) => {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printHtml = async (html: string) => {
    const desktopApi = (window as any).prashnaDesktop;
    if (desktopApi?.exportPdfFromHtml) {
      const res = await desktopApi.exportPdfFromHtml(html, generatedDoc.filename.replace(/\.html$/i, '.pdf'));
      if (res?.ok) {
        setStatusMsg({ kind: 'ok', text: `Saved offline binary PDF to ${res.filePath}` });
      }
      return;
    }
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (win) {
      win.focus();
      setTimeout(() => win.print(), 450);
    }
  };

  return (
    <div className="section-container" style={{ maxWidth: '1280px' }}>
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Print & Certificate Studio</h2>
          <div className="panel-subtext">
            Save unlimited reusable templates, upload logos/photos, generate for any event, and archive final populated outputs.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-xs)', flexWrap: 'wrap' }}>
          <span className="status-pill ok">{generatedDoc.pageCount} Page(s)</span>
          <button type="button" className="tool-btn" onClick={handleSaveAuditArtifact}>
            Save Final Artifact (Audit)
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={() => setFullPreviewHtml({ title: `${docType} Preview`, html: generatedDoc.htmlMarkup, pages: generatedDoc.pageCount })}
          >
            Full Preview
          </button>
          <button type="button" className="tool-btn" onClick={() => downloadHtml(generatedDoc.htmlMarkup, generatedDoc.filename)}>
            Download HTML
          </button>
          <button type="button" className="tool-btn accent" onClick={() => printHtml(generatedDoc.htmlMarkup)}>
            Print / Save PDF
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="quiet-well"
          style={{
            border: `1px solid ${statusMsg.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)'}`,
            backgroundColor: statusMsg.kind === 'ok' ? 'var(--color-ok-soft)' : 'var(--color-bad-soft)',
            color: statusMsg.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)',
            fontWeight: 600,
            fontSize: 'var(--text-sm)',
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Top Selectors: Document Type & Event Source */}
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        <div className="segmented-group" role="tablist">
          {[
            { id: 'CERTIFICATE' as const, label: 'Certificates' },
            { id: 'SLIDE_DECK' as const, label: '16:9 Slide Deck' },
            { id: 'CONDUCTOR_BOOKLET' as const, label: 'Conductor Booklet' },
            { id: 'SCORE_SHEET' as const, label: 'Score Sheet' },
          ].map((t) => (
            <button key={t.id} type="button" className={`segmented-btn ${docType === t.id ? 'active' : ''}`} onClick={() => setDocType(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="segmented-group" role="group" aria-label="Event Data Source">
          <button type="button" className={`segmented-btn ${dataSourceMode === 'ACTIVE_QUIZ' ? 'active' : ''}`} onClick={() => setDataSourceMode('ACTIVE_QUIZ')}>
            Current Active Quiz
          </button>
          <button type="button" className={`segmented-btn ${dataSourceMode === 'CUSTOM_EVENT' ? 'active' : ''}`} onClick={() => setDataSourceMode('CUSTOM_EVENT')}>
            Custom / Any Event
          </button>
        </div>
      </div>

      {/* Main 2-Column Studio (Left Customizer Collapsible) */}
      <div style={{ display: 'grid', gridTemplateColumns: showPrintCustomizer ? 'minmax(340px, 5fr) minmax(0, 7fr)' : '1fr', gap: 'var(--space-md)', alignItems: 'start' }}>
        {/* Left Customizer */}
        {showPrintCustomizer && (
        <div className="panel-card" style={{ gap: '12px' }}>
          {/* Save / Load Custom Template Bar */}
          <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-end' }}>
            <label className="form-field" style={{ flex: 1 }}>
              <span className="form-label">Template Name</span>
              <input className="form-input" value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="e.g. Annual Science Fest Gold" />
            </label>
            <button type="button" className="tool-btn accent" style={{ height: '36px' }} onClick={handleSaveTemplate}>
              Save Template
            </button>
          </div>

          {savedTemplates.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span className="form-label">Saved Templates ({savedTemplates.length})</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {savedTemplates.map((tpl) => (
                  <div key={tpl.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <button type="button" className="tool-btn" onClick={() => applySavedTemplate(tpl)}>
                      {tpl.name}
                    </button>
                    <button
                      type="button"
                      className="tool-btn danger"
                      style={{ padding: '4px 7px' }}
                      onClick={async () => {
                        await fetch(`/api/v1/print/templates/${tpl.id}`, { method: 'DELETE' });
                        loadPersisted();
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Custom Event Override Inputs */}
          {dataSourceMode === 'CUSTOM_EVENT' && (
            <div className="quiet-well" style={{ border: '1px solid var(--color-rule)', gap: '8px' }}>
              <span className="panel-title">Custom Event Target</span>
              <div className="form-grid-2">
                <input className="form-input" value={customOrg} onChange={(e) => setCustomOrg(e.target.value)} placeholder="Organization Name" />
                <input className="form-input" value={customEvent} onChange={(e) => setCustomEvent(e.target.value)} placeholder="Event Title" />
              </div>
              <label className="form-field">
                <span className="form-label">Recipients (Name | School | Rank | Score per line)</span>
                <textarea className="form-textarea" rows={3} value={customRecipientsText} onChange={(e) => setCustomRecipientsText(e.target.value)} />
              </label>
            </div>
          )}

          {/* Generic Image Uploads (Logo + Photo) */}
          <div className="form-grid-2">
            <label className="form-field">
              <span className="form-label">School / Org Logo</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <label className="tool-btn" style={{ cursor: 'pointer', flex: 1 }}>
                  {logoDataUrl ? 'Change Logo' : 'Upload Logo'}
                  <input type="file" accept="image/*" onChange={handleImageUpload(setLogoDataUrl)} style={{ display: 'none' }} />
                </label>
                {logoDataUrl && <button type="button" className="tool-btn danger" onClick={() => setLogoDataUrl('')}>Clear</button>}
              </div>
            </label>
            <label className="form-field">
              <span className="form-label">Candidate / Event Photo</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <label className="tool-btn" style={{ cursor: 'pointer', flex: 1 }}>
                  {photoDataUrl ? 'Change Photo' : 'Upload Photo'}
                  <input type="file" accept="image/*" onChange={handleImageUpload(setPhotoDataUrl)} style={{ display: 'none' }} />
                </label>
                {photoDataUrl && <button type="button" className="tool-btn danger" onClick={() => setPhotoDataUrl('')}>Clear</button>}
              </div>
            </label>
          </div>

          <div className="form-grid-2">
            <label className="form-field">
              <span className="form-label">Border Style</span>
              <select className="form-select" value={borderStyle} onChange={(e) => setBorderStyle(e.target.value as BorderStyle)}>
                <option value="double">Classic Double</option>
                <option value="hairline">Minimal Hairline</option>
                <option value="architectural">Architectural Frame</option>
                <option value="none">No Border</option>
              </select>
            </label>
            <label className="form-field">
              <span className="form-label">Orientation</span>
              <select className="form-select" value={orientation} onChange={(e) => setOrientation(e.target.value as any)}>
                <option value="landscape">A4 Landscape</option>
                <option value="portrait">A4 Portrait</option>
              </select>
            </label>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {ACCENT_PRESETS.map((p) => (
              <button key={p.id} type="button" className={`tool-btn ${accentHex === p.hex ? 'accent' : ''}`} onClick={() => setAccentHex(p.hex)}>
                <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: p.hex }} />
                {p.label}
              </button>
            ))}
          </div>

          {docType === 'CERTIFICATE' && (
            <>
              <label className="form-field">
                <span className="form-label">Certificate Heading</span>
                <input className="form-input" value={certHeading} onChange={(e) => setCertHeading(e.target.value)} />
              </label>
              <label className="form-field">
                <span className="form-label">Citation Text</span>
                <textarea className="form-textarea" rows={2} value={citationText} onChange={(e) => setCitationText(e.target.value)} />
              </label>
            </>
          )}

          <div className="form-grid-2">
            <label className="form-field">
              <span className="form-label">Event Date</span>
              <input className="form-input" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </label>
            <label className="form-field">
              <span className="form-label">Venue</span>
              <input className="form-input" value={venue} onChange={(e) => setVenue(e.target.value)} />
            </label>
          </div>

          {/* Toggles */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: 'var(--text-xs)' }}>
            {docType === 'CERTIFICATE' && (
              <>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><input type="checkbox" checked={showRank} onChange={(e) => setShowRank(e.target.checked)} /> Rank</label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><input type="checkbox" checked={showScore} onChange={(e) => setShowScore(e.target.checked)} /> Score</label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><input type="checkbox" checked={showSchool} onChange={(e) => setShowSchool(e.target.checked)} /> School</label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><input type="checkbox" checked={showMembers} onChange={(e) => setShowMembers(e.target.checked)} /> Members</label>
              </>
            )}
            {docType === 'SLIDE_DECK' && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><input type="checkbox" checked={twoSlidesPerQuestion} onChange={(e) => setTwoSlidesPerQuestion(e.target.checked)} /> 2 Slides / Question (with Answer)</label>
            )}
          </div>

          {/* Signatories */}
          {(docType === 'CERTIFICATE' || docType === 'SCORE_SHEET') && (
            <div style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="form-label">Signatories ({signatories.length})</span>
                <button type="button" className="tool-btn" disabled={signatories.length >= 3} onClick={() => setSignatories((p) => [...p, { name: 'नवीन स्वाक्षरी', role: 'सदस्य' }])}>+ Add</button>
              </div>
              {signatories.map((sig, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '6px' }}>
                  <input className="form-input" value={sig.name} onChange={(e) => setSignatories((p) => p.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)))} />
                  <input className="form-input" value={sig.role} onChange={(e) => setSignatories((p) => p.map((s, i) => (i === idx ? { ...s, role: e.target.value } : s)))} />
                  <button type="button" className="tool-btn danger" disabled={signatories.length <= 1} onClick={() => setSignatories((p) => p.filter((_, i) => i !== idx))}>×</button>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* Right: Live Document Preview + Audit Archive */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <div className="panel-card" style={{ padding: '12px', gap: '8px' }}>
            <div className="panel-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button type="button" className="tool-btn" style={{ padding: '3px 8px' }} onClick={() => setShowPrintCustomizer((p) => !p)}>
                  {showPrintCustomizer ? '« Expand Preview' : '» Show Controls'}
                </button>
                <span className="panel-title">Live Print Preview</span>
              </div>
              <span className="panel-subtext">{activeEvent}</span>
            </div>
            <iframe
              srcDoc={generatedDoc.htmlMarkup}
              title="Live Print Preview"
              style={{ width: '100%', height: '540px', border: '1px solid var(--color-rule)', borderRadius: 'var(--radius-pill)', backgroundColor: '#FFFFFF' }}
            />
          </div>

          {/* Saved Audit Artifacts Archive (Collapsible) */}
          <div className="panel-card">
            <button
              type="button"
              onClick={() => setShowAuditArchive((p) => !p)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                color: 'var(--color-ink)',
                width: '100%',
              }}
            >
              <span className="panel-title">{showAuditArchive ? '▾' : '▸'} Saved Artifacts Audit Archive ({savedArtifacts.length})</span>
              <span className="panel-subtext">Final populated documents stored in SQLite</span>
            </button>
            {showAuditArchive && (savedArtifacts.length === 0 ? (
              <div className="quiet-well" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                Click "Save Final Artifact (Audit)" above to store a permanent populated copy of any generated certificate, deck, or score sheet.
              </div>
            ) : (
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Artifact</th>
                      <th scope="col">Template</th>
                      <th scope="col">Saved At</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {savedArtifacts.map((art) => (
                      <tr key={art.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{art.title}</div>
                          <div className="panel-subtext">{art.pageCount} page(s)</div>
                        </td>
                        <td>{art.templateName}</td>
                        <td className="num" style={{ fontSize: 'var(--text-xs)' }}>{new Date(art.createdAtIso).toLocaleString()}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button type="button" className="tool-btn" onClick={() => setFullPreviewHtml({ title: art.title, html: art.htmlMarkup, pages: art.pageCount })}>View</button>
                            <button type="button" className="tool-btn" onClick={() => downloadHtml(art.htmlMarkup, `${art.id}.html`)}>Download</button>
                            <button
                              type="button"
                              className="tool-btn danger"
                              onClick={async () => {
                                await fetch(`/api/v1/print/artifacts/${art.id}`, { method: 'DELETE' });
                                loadPersisted();
                              }}
                            >
                              Del
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ModalDialog
        isOpen={Boolean(fullPreviewHtml)}
        onClose={() => setFullPreviewHtml(null)}
        title={fullPreviewHtml?.title ?? 'Preview'}
        headerMeta={fullPreviewHtml && <span className="status-pill ok">{fullPreviewHtml.pages} Page(s)</span>}
        maxWidth="1020px"
        height="88vh"
        bodyPadding="0"
        footer={
          fullPreviewHtml && (
            <>
              <button type="button" className="tool-btn" onClick={() => downloadHtml(fullPreviewHtml.html, 'archived-document.html')}>Download HTML</button>
              <button type="button" className="tool-btn accent" onClick={() => printHtml(fullPreviewHtml.html)}>Print / Save PDF</button>
              <button type="button" className="tool-btn" onClick={() => setFullPreviewHtml(null)}>Close</button>
            </>
          )
        }
      >
        {fullPreviewHtml && (
          <iframe srcDoc={fullPreviewHtml.html} title="Full Artifact Preview" style={{ width: '100%', height: '100%', border: 'none', backgroundColor: '#FFFFFF' }} />
        )}
      </ModalDialog>
    </div>
  );
};
