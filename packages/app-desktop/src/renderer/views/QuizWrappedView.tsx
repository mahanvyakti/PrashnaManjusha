import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LanguageCode, LocalizedText, QuestionRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from './QuizzesHubView';
import {
  computeQuizWrapped,
  type TeamWrappedBundle,
  type WrappedCardData,
} from '../../domain/WrappedAnalyticsEngine';
import {
  WRAPPED_DIMENSIONS,
  WRAPPED_THEMES,
  drawWrappedCardToCanvas,
  exportAllTeamsWrappedZip,
  exportWrappedCardsZip,
  preloadBrandingImages,
  renderWrappedCardToPngBytes,
  type BulkTeamWrappedMode,
  type LoadedWrappedBrandingImages,
  type WrappedAspectRatio,
  type WrappedExportConfig,
  type WrappedThemeId,
} from '../../domain/WrappedPosterRenderer';

export interface QuizWrappedViewProps {
  quizzes: StoredQuizRecord[];
  activeQuizId: string;
  questionLibrary: QuestionRecord[];
  language: LanguageCode;
  useDevanagariNumerals: boolean;
  onPresentOnProjector?: (slideIdx: number) => void;
}

function pickLocalized(lt: LocalizedText | undefined, lang: LanguageCode): string {
  if (!lt) return '';
  return (lt[lang] && lt[lang]!.trim()) || lt.mr || lt.en || lt.hi || '';
}

function triggerBytesDownload(bytes: Uint8Array, filename: string, mimeType: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugFile(s: string): string {
  return s.replace(/[^a-zA-Z0-9\u0900-\u097F]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'PrashnaManjusha';
}

const ToggleSwitchRow: React.FC<{
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    aria-pressed={checked}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      padding: '7px 10px',
      borderRadius: 8,
      cursor: 'pointer',
      background: checked ? 'var(--color-accent-soft)' : 'var(--color-paper)',
      border: `1px solid ${checked ? 'var(--color-accent)' : 'var(--color-rule)'}`,
      color: checked ? 'var(--color-ink)' : 'var(--color-muted)',
      fontSize: '0.78rem',
      fontWeight: checked ? 600 : 500,
      textAlign: 'left',
      transition: 'all 0.15s ease',
    }}
  >
    <span>{label}</span>
    <span
      style={{
        width: 28,
        height: 16,
        borderRadius: 99,
        padding: 2,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: checked ? 'flex-end' : 'flex-start',
        background: checked ? 'var(--color-accent)' : 'var(--color-rule-2)',
        flexShrink: 0,
        transition: 'background 0.15s ease',
      }}
    >
      <span
        style={{
          width: 12,
          height: 12,
          borderRadius: 99,
          background: checked ? 'var(--color-accent-ink)' : 'var(--color-paper-2)',
        }}
      />
    </span>
  </button>
);

export const QuizWrappedView: React.FC<QuizWrappedViewProps> = ({
  quizzes,
  activeQuizId,
  questionLibrary,
  language,
  useDevanagariNumerals,
  onPresentOnProjector,
}) => {
  const [selectedQuizId, setSelectedQuizId] = useState<string>(activeQuizId || quizzes[0]?.id || '');
  const [scopeMode, setScopeMode] = useState<'QUIZ' | 'TEAM'>('QUIZ');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [spotlightStudent, setSpotlightStudent] = useState<string>('');
  const [activeCardIdx, setActiveCardIdx] = useState<number>(0);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [theaterOpen, setTheaterOpen] = useState<boolean>(false);
  const [selectedCardIds, setSelectedCardIds] = useState<Record<string, boolean>>({});

  // Export & visual customization state
  const [aspect, setAspect] = useState<WrappedAspectRatio>('STORY_9_16');
  const [themeId, setThemeId] = useState<WrappedThemeId>('OBSIDIAN_BRASS');
  const [cardLanguage, setCardLanguage] = useState<LanguageCode>(language);
  const [showSchoolLogo, setShowSchoolLogo] = useState<boolean>(true);
  const [showPresidentTribute, setShowPresidentTribute] = useState<boolean>(true);
  const [showMemberNames, setShowMemberNames] = useState<boolean>(true);
  const [showSchoolName, setShowSchoolName] = useState<boolean>(true);
  const [showRankAndPoints, setShowRankAndPoints] = useState<boolean>(true);
  const [showPersonaBadge, setShowPersonaBadge] = useState<boolean>(true);
  const [showFooterStamp, setShowFooterStamp] = useState<boolean>(true);
  const [customFooterTagline, setCustomFooterTagline] = useState<string>('');

  const [brandingImages, setBrandingImages] = useState<LoadedWrappedBrandingImages>({});
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const theaterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!quizzes.some((q) => q.id === selectedQuizId)) {
      setSelectedQuizId(activeQuizId || quizzes[0]?.id || '');
    }
  }, [activeQuizId, quizzes, selectedQuizId]);

  useEffect(() => {
    setCardLanguage(language);
  }, [language]);

  const targetQuiz = useMemo(
    () => quizzes.find((q) => q.id === selectedQuizId) || quizzes[0],
    [quizzes, selectedQuizId]
  );

  const effectiveDevanagari = cardLanguage === 'en' ? false : useDevanagariNumerals;

  const wrapped = useMemo(() => {
    if (!targetQuiz) return null;
    return computeQuizWrapped(targetQuiz, questionLibrary, effectiveDevanagari);
  }, [targetQuiz, questionLibrary, effectiveDevanagari]);

  useEffect(() => {
    let cancelled = false;
    const logoUrl = targetQuiz?.stageBranding?.schoolLogoUrl;
    const presUrl = targetQuiz?.stageBranding?.presidentPortraitUrl;
    preloadBrandingImages(logoUrl, presUrl).then((imgs) => {
      if (!cancelled) setBrandingImages(imgs);
    });
    return () => {
      cancelled = true;
    };
  }, [targetQuiz?.id, targetQuiz?.stageBranding?.schoolLogoUrl, targetQuiz?.stageBranding?.presidentPortraitUrl]);

  useEffect(() => {
    if (!wrapped) return;
    if (!wrapped.teamBundles.some((tb) => tb.team.id === selectedTeamId)) {
      setSelectedTeamId(wrapped.teamBundles[0]?.team.id || '');
      setSpotlightStudent('');
    }
  }, [wrapped, selectedTeamId]);

  const activeTeamBundle: TeamWrappedBundle | undefined = useMemo(
    () => wrapped?.teamBundles.find((tb) => tb.team.id === selectedTeamId) || wrapped?.teamBundles[0],
    [wrapped, selectedTeamId]
  );

  const activeDeck: WrappedCardData[] = useMemo(() => {
    if (!wrapped) return [];
    if (scopeMode === 'QUIZ') return wrapped.quizCards;
    if (!activeTeamBundle) return [];
    return activeTeamBundle.cards.map((c) =>
      spotlightStudent ? { ...c, spotlightStudentName: spotlightStudent } : c
    );
  }, [wrapped, scopeMode, activeTeamBundle, spotlightStudent]);

  useEffect(() => {
    setActiveCardIdx(0);
    setAutoPlay(false);
    const nextSel: Record<string, boolean> = {};
    for (const c of activeDeck) nextSel[c.id] = true;
    setSelectedCardIds(nextSel);
  }, [targetQuiz?.id, scopeMode, activeTeamBundle?.team.id]);

  const currentCard: WrappedCardData | undefined = activeDeck[activeCardIdx] || activeDeck[0];
  const activePalette = WRAPPED_THEMES[themeId];

  const exportConfig: WrappedExportConfig = useMemo(
    () => ({
      aspect,
      themeId,
      language: cardLanguage,
      useDevanagariNumerals: effectiveDevanagari,
      showSchoolLogo,
      showPresidentTribute,
      showMemberNames,
      showSchoolName,
      showRankAndPoints,
      showPersonaBadge,
      showFooterStamp,
      customFooterTagline: customFooterTagline.trim() || undefined,
    }),
    [
      aspect,
      themeId,
      cardLanguage,
      effectiveDevanagari,
      showSchoolLogo,
      showPresidentTribute,
      showMemberNames,
      showSchoolName,
      showRankAndPoints,
      showPersonaBadge,
      showFooterStamp,
      customFooterTagline,
    ]
  );

  // Render live WYSIWYG canvas (both main studio and theater modal when open)
  useEffect(() => {
    if (!currentCard) return;
    let cancelled = false;
    const render = async () => {
      if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
        await (document as any).fonts.ready;
      }
      if (cancelled) return;
      if (canvasRef.current) {
        drawWrappedCardToCanvas(canvasRef.current, currentCard, exportConfig, brandingImages);
      }
      if (theaterOpen && theaterCanvasRef.current) {
        drawWrappedCardToCanvas(theaterCanvasRef.current, currentCard, exportConfig, brandingImages);
      }
    };
    render();
    return () => {
      cancelled = true;
    };
  }, [currentCard, exportConfig, brandingImages, theaterOpen]);

  useEffect(() => {
    if (!autoPlay || activeDeck.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveCardIdx((prev) => (prev + 1) % activeDeck.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoPlay, activeDeck.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' && activeDeck.length > 0) {
        setActiveCardIdx((prev) => (prev + 1) % activeDeck.length);
      } else if (e.key === 'ArrowLeft' && activeDeck.length > 0) {
        setActiveCardIdx((prev) => (prev - 1 + activeDeck.length) % activeDeck.length);
      } else if (e.key === 'Escape' && theaterOpen) {
        setTheaterOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDeck.length, theaterOpen]);

  const selectedDeckCards = useMemo(
    () => activeDeck.filter((c) => selectedCardIds[c.id]),
    [activeDeck, selectedCardIds]
  );

  const totalStudentsCount = useMemo(() => {
    if (!wrapped) return 0;
    return wrapped.teamBundles.reduce((s, tb) => s + Math.max(1, tb.team.members?.length || 0), 0);
  }, [wrapped]);

  const handleDownloadCurrentPng = async () => {
    if (!currentCard || !targetQuiz) return;
    try {
      setExportStatus(null);
      setExportProgress({ done: 0, total: 1, label: 'Rendering High-DPI PNG…' });
      const bytes = await renderWrappedCardToPngBytes(currentCard, exportConfig, brandingImages);
      const fname = `${slugFile(targetQuiz.title)}_${String(currentCard.order).padStart(2, '0')}_${currentCard.kind}.png`;
      triggerBytesDownload(bytes, fname, 'image/png');
      setExportStatus(`Saved ${fname}`);
    } catch (err) {
      setExportStatus(`Export failed: ${(err as Error).message}`);
    } finally {
      setExportProgress(null);
    }
  };

  const handleExportSelectedZip = async () => {
    if (!targetQuiz || selectedDeckCards.length === 0) return;
    try {
      setExportStatus(null);
      setExportProgress({ done: 0, total: selectedDeckCards.length, label: 'Rendering selected cards…' });
      const zipBytes = await exportWrappedCardsZip({
        cards: selectedDeckCards,
        config: exportConfig,
        images: brandingImages,
        folderName: `${slugFile(targetQuiz.title)}_Wrapped_Selected`,
        onProgress: (done, total) => setExportProgress({ done, total, label: `Rendering card ${done}/${total}…` }),
      });
      const fname = `${slugFile(targetQuiz.title)}_Wrapped_Selected_${selectedDeckCards.length}.zip`;
      triggerBytesDownload(zipBytes, fname, 'application/zip');
      setExportStatus(`Exported ${selectedDeckCards.length} cards to ${fname}`);
    } catch (err) {
      setExportStatus(`ZIP export failed: ${(err as Error).message}`);
    } finally {
      setExportProgress(null);
    }
  };

  const handleExportAllQuizWrappedZip = async () => {
    if (!wrapped || !targetQuiz) return;
    try {
      setExportStatus(null);
      setExportProgress({ done: 0, total: wrapped.quizCards.length, label: 'Packaging Quiz Wrapped…' });
      const zipBytes = await exportWrappedCardsZip({
        cards: wrapped.quizCards,
        config: exportConfig,
        images: brandingImages,
        folderName: `${slugFile(targetQuiz.title)}_Quiz_Wrapped`,
        onProgress: (done, total) => setExportProgress({ done, total, label: `Rendering Quiz card ${done}/${total}…` }),
      });
      const fname = `${slugFile(targetQuiz.title)}_Quiz_Wrapped_All${wrapped.quizCards.length}.zip`;
      triggerBytesDownload(zipBytes, fname, 'application/zip');
      setExportStatus(`Exported all ${wrapped.quizCards.length} Quiz Wrapped posters to ${fname}`);
    } catch (err) {
      setExportStatus(`ZIP export failed: ${(err as Error).message}`);
    } finally {
      setExportProgress(null);
    }
  };

  const handleBulkTeamsExport = async (mode: BulkTeamWrappedMode) => {
    if (!wrapped || !targetQuiz || wrapped.teamBundles.length === 0) return;
    const modeLabel =
      mode === 'HERO_PER_TEAM'
        ? 'Team Hero Posters'
        : mode === 'FULL_PACK_PER_TEAM'
          ? 'Full 8-Card Team Packs'
          : 'Student Souvenir Cards';
    try {
      setExportStatus(null);
      setExportProgress({ done: 0, total: wrapped.teamBundles.length, label: `Building ${modeLabel}…` });
      const zipBytes = await exportAllTeamsWrappedZip({
        teamBundles: wrapped.teamBundles,
        mode,
        config: exportConfig,
        images: brandingImages,
        onProgress: (done, total) => setExportProgress({ done, total, label: `${modeLabel}: ${done}/${total}…` }),
      });
      const suffix =
        mode === 'HERO_PER_TEAM'
          ? 'All_Teams_Hero_Cards'
          : mode === 'FULL_PACK_PER_TEAM'
            ? 'All_Teams_Full_8Card_Packs'
            : 'All_Student_Souvenir_Cards';
      const fname = `${slugFile(targetQuiz.title)}_${suffix}.zip`;
      triggerBytesDownload(zipBytes, fname, 'application/zip');
      setExportStatus(`Bulk export complete: ${fname}`);
    } catch (err) {
      setExportStatus(`Bulk export failed: ${(err as Error).message}`);
    } finally {
      setExportProgress(null);
    }
  };

  if (!targetQuiz || !wrapped) {
    return (
      <section className="panel-card" style={{ padding: 28 }}>
        <h2 style={{ margin: 0 }}>Quiz Wrapped</h2>
        <p style={{ color: 'var(--color-muted)', marginTop: 8 }}>
          Create or select a quiz first to generate Quiz &amp; Participant Wrapped recaps.
        </p>
      </section>
    );
  }

  const dims = WRAPPED_DIMENSIONS[aspect];
  const isBusy = exportProgress !== null;
  const hl = wrapped.highlights;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Editorial Top Header Card */}
      <div
        className="panel-card"
        style={{
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          background: 'linear-gradient(125deg, var(--color-accent-soft) 0%, var(--color-paper-2) 60%)',
          borderColor: 'var(--color-rule)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-accent)' }}>
              ✨ PRASHNAMANJUSHA WRAPPED STUDIO
            </div>
            <h2 style={{ margin: '3px 0 0', fontSize: '1.35rem', fontWeight: 800, color: 'var(--color-ink)' }}>
              {wrapped.quizTitle} · {wrapped.year}
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginTop: 2 }}>
              {wrapped.quizCards.length} Event Story Posters · {wrapped.teamBundles.length} Team Packs (8 Cards each) · High-DPI Offline PNG &amp; Bulk ZIP
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <select
              aria-label="Select Quiz for Wrapped"
              value={selectedQuizId}
              onChange={(e) => setSelectedQuizId(e.target.value)}
              style={{
                minWidth: 220,
                padding: '7px 12px',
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

            <div
              style={{
                display: 'inline-flex',
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                borderRadius: 9,
                padding: 3,
                gap: 4,
              }}
            >
              <button
                type="button"
                className={scopeMode === 'QUIZ' ? 'tool-btn accent' : 'tool-btn'}
                style={{ padding: '6px 13px', fontSize: '0.8rem' }}
                onClick={() => setScopeMode('QUIZ')}
              >
                🏆 Quiz Wrapped ({wrapped.quizCards.length})
              </button>
              <button
                type="button"
                className={scopeMode === 'TEAM' ? 'tool-btn accent' : 'tool-btn'}
                style={{ padding: '6px 13px', fontSize: '0.8rem' }}
                onClick={() => setScopeMode('TEAM')}
                disabled={wrapped.teamBundles.length === 0}
              >
                👥 Team &amp; Student ({wrapped.teamBundles.length})
              </button>
            </div>
          </div>
        </div>

        {/* Live Executive Insights Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          {[
            { icon: '🏆', label: 'LEADER / CHAMPION', value: hl.championName, sub: hl.championPoints },
            { icon: '🎯', label: 'TOURNAMENT ACCURACY', value: `${hl.overallAccPct}%`, sub: `${wrapped.totalAttempts} scored attempts` },
            { icon: '⚡', label: 'FASTEST STRIKE', value: hl.fastestSecText, sub: hl.fastestTeamName },
            { icon: '🦅', label: 'TOP STEAL PREDATOR', value: hl.topStealerName, sub: hl.topStealsCount > 0 ? `${hl.topStealsCount} pass steals` : 'Direct-hit dominance' },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                padding: '10px 13px',
                borderRadius: 10,
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <div style={{ fontSize: '0.67rem', fontWeight: 700, letterSpacing: '0.07em', color: 'var(--color-muted)' }}>
                {item.icon} {item.label}
              </div>
              <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--color-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {item.value}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--color-accent)', fontFamily: 'var(--font-mono)' }}>
                {item.sub}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Team & Student Selector Bar (Only in TEAM scope) */}
      {scopeMode === 'TEAM' && activeTeamBundle && (
        <div
          className="panel-card"
          style={{
            padding: '12px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase' }}>Team</label>
            <select
              aria-label="Select Team for Wrapped"
              value={activeTeamBundle.team.id}
              onChange={(e) => {
                setSelectedTeamId(e.target.value);
                setSpotlightStudent('');
              }}
              style={{
                minWidth: 250,
                padding: '7px 10px',
                borderRadius: 8,
                background: 'var(--color-paper)',
                color: 'var(--color-ink)',
                border: '1px solid var(--color-rule)',
                fontSize: '0.82rem',
              }}
            >
              {wrapped.teamBundles.map((tb) => (
                <option key={tb.team.id} value={tb.team.id}>
                  #{tb.rank} · {tb.team.teamName} ({tb.persona.icon} {pickLocalized(tb.persona.title, cardLanguage)})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase' }}>Student Spotlight</label>
            <select
              aria-label="Select Student Spotlight"
              value={spotlightStudent}
              onChange={(e) => setSpotlightStudent(e.target.value)}
              style={{
                minWidth: 210,
                padding: '7px 10px',
                borderRadius: 8,
                background: 'var(--color-paper)',
                color: 'var(--color-ink)',
                border: '1px solid var(--color-rule)',
                fontSize: '0.82rem',
              }}
            >
              <option value="">All Team Members (Team Card)</option>
              {(activeTeamBundle.team.members || []).map((m) => (
                <option key={m.id || m.fullName} value={m.fullName}>
                  🎓 {m.fullName} {m.classStandard ? `(${m.classStandard})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div
            style={{
              marginLeft: 'auto',
              padding: '5px 12px',
              borderRadius: 99,
              background: `${activeTeamBundle.persona.accentHex}22`,
              border: `1px solid ${activeTeamBundle.persona.accentHex}77`,
              fontSize: '0.78rem',
              fontWeight: 700,
              color: 'var(--color-ink)',
            }}
          >
            {activeTeamBundle.persona.icon} {pickLocalized(activeTeamBundle.persona.title, cardLanguage)} · Top {activeTeamBundle.percentileTop}% · {activeTeamBundle.topSubject}
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace: Spotlight Stage + Customization & Export Studio */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.38fr) minmax(330px, 0.92fr)',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* LEFT COLUMN: Ambient Spotlight Story Stage + Rich Card Gallery */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            className="panel-card"
            style={{
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {/* Spotify-Style Segmented Story Progress Bars */}
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, activeDeck.length)}, 1fr)`, gap: 5 }}>
              {activeDeck.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  title={`${c.order}. ${pickLocalized(c.headline, cardLanguage)}`}
                  onClick={() => setActiveCardIdx(idx)}
                  style={{
                    height: 6,
                    borderRadius: 99,
                    border: 'none',
                    cursor: 'pointer',
                    background:
                      idx === activeCardIdx
                        ? activePalette.accent
                        : idx < activeCardIdx
                          ? `${activePalette.accent}66`
                          : 'var(--color-rule-2)',
                    transition: 'all 0.2s ease',
                  }}
                />
              ))}
            </div>

            {/* Stage Controls Toolbar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => setActiveCardIdx((prev) => (prev - 1 + activeDeck.length) % Math.max(1, activeDeck.length))}
                  disabled={activeDeck.length <= 1}
                >
                  ◀ Prev
                </button>
                <button
                  type="button"
                  className={autoPlay ? 'tool-btn accent' : 'tool-btn'}
                  onClick={() => setAutoPlay((p) => !p)}
                  disabled={activeDeck.length <= 1}
                >
                  {autoPlay ? '⏸ Pause' : '▶ Auto-Play'}
                </button>
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => setActiveCardIdx((prev) => (prev + 1) % Math.max(1, activeDeck.length))}
                  disabled={activeDeck.length <= 1}
                >
                  Next ▶
                </button>
                <button
                  type="button"
                  className="tool-btn accent"
                  onClick={() => setTheaterOpen(true)}
                  title="Present Wrapped Story Fullscreen on This Screen"
                >
                  ⛶ Present Story
                </button>
                {onPresentOnProjector && scopeMode === 'QUIZ' && (
                  <button
                    type="button"
                    className="tool-btn accent"
                    data-testid="wrapped-send-to-projector-btn"
                    onClick={() => onPresentOnProjector(activeCardIdx)}
                    title="Project this Quiz Wrapped deck live onto the connected Audience Projector tab"
                  >
                    📽 Project to Audience
                  </button>
                )}
              </div>
              <div
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--color-muted)',
                  fontFamily: 'var(--font-mono)',
                  padding: '4px 10px',
                  borderRadius: 99,
                  background: 'var(--color-paper)',
                  border: '1px solid var(--color-rule)',
                }}
              >
                {activeCardIdx + 1} / {activeDeck.length} · {dims.width}×{dims.height}px
              </div>
            </div>

            {/* Atmospheric Spotlight Canvas Showcase */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: `radial-gradient(circle at 50% 45%, ${activePalette.glow1}, #07090F 74%)`,
                borderRadius: 14,
                padding: '22px 16px',
                minHeight: 460,
                border: `1px solid ${activePalette.hairline}`,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <canvas
                ref={canvasRef}
                style={{
                  maxWidth: '100%',
                  maxHeight: aspect === 'STORY_9_16' ? 620 : aspect === 'SQUARE_1_1' ? 540 : 440,
                  width: 'auto',
                  height: 'auto',
                  borderRadius: 14,
                  boxShadow: `0 24px 64px rgba(0,0,0,0.68), 0 0 0 1px ${activePalette.hairline}`,
                  display: 'block',
                }}
              />
            </div>
          </div>

          {/* Rich Card Gallery Strip */}
          <div className="panel-card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--color-ink)' }}>
                🗂️ Story Card Gallery ({selectedDeckCards.length}/{activeDeck.length} selected for ZIP)
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="tool-btn"
                  style={{ fontSize: '0.73rem', padding: '4px 10px' }}
                  onClick={() => {
                    const all: Record<string, boolean> = {};
                    activeDeck.forEach((c) => (all[c.id] = true));
                    setSelectedCardIds(all);
                  }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  className="tool-btn"
                  style={{ fontSize: '0.73rem', padding: '4px 10px' }}
                  onClick={() => setSelectedCardIds({})}
                >
                  Clear
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
              {activeDeck.map((c, idx) => {
                const isCurrent = idx === activeCardIdx;
                const isChecked = !!selectedCardIds[c.id];
                return (
                  <div
                    key={c.id}
                    onClick={() => setActiveCardIdx(idx)}
                    style={{
                      cursor: 'pointer',
                      padding: '10px 11px',
                      borderRadius: 10,
                      background: isCurrent ? `${activePalette.accent}1C` : 'var(--color-paper)',
                      border: isCurrent ? `1.5px solid ${activePalette.accent}` : '1px solid var(--color-rule)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: activePalette.accent, fontWeight: 800 }}>
                        {c.categoryIcon} #{String(c.order).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        aria-label={`Toggle select card ${c.order}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCardIds((prev) => ({ ...prev, [c.id]: !isChecked }));
                        }}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 5,
                          border: `1.5px solid ${isChecked ? activePalette.accent : 'var(--color-rule)'}`,
                          background: isChecked ? activePalette.accent : 'transparent',
                          color: activePalette.isLight ? '#FFFFFF' : '#0B0D12',
                          fontSize: 11,
                          fontWeight: 900,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        {isChecked ? '✓' : ''}
                      </button>
                    </div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, lineHeight: 1.25, color: 'var(--color-ink)' }}>
                      {pickLocalized(c.eyebrow, cardLanguage)}
                    </div>
                    <div
                      style={{
                        fontSize: '0.72rem',
                        color: 'var(--color-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {pickLocalized(c.headline, cardLanguage)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Design Studio + Bulk Export Hub */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Visual & Aspect Customization Card */}
          <div className="panel-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--color-ink)' }}>🎨 Poster Design &amp; Customization</div>

            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Aspect Ratio &amp; Resolution
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {(['STORY_9_16', 'SQUARE_1_1', 'SLIDE_16_9'] as WrappedAspectRatio[]).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    className={aspect === ar ? 'tool-btn accent' : 'tool-btn'}
                    style={{ fontSize: '0.76rem', padding: '7px 8px', justifyContent: 'center' }}
                    onClick={() => setAspect(ar)}
                  >
                    {ar === 'STORY_9_16' ? '📱 9:16 Story' : ar === 'SQUARE_1_1' ? '🟦 1:1 Post' : '🖥️ 16:9 Slide'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Editorial Color Palette (7 Themes)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                {(Object.keys(WRAPPED_THEMES) as WrappedThemeId[]).map((tid) => {
                  const t = WRAPPED_THEMES[tid];
                  const active = themeId === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => setThemeId(tid)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 10px',
                        borderRadius: 9,
                        cursor: 'pointer',
                        background: active ? `${t.accent}22` : 'var(--color-paper)',
                        border: active ? `1.5px solid ${t.accent}` : '1px solid var(--color-rule)',
                        color: 'var(--color-ink)',
                        fontSize: '0.76rem',
                        fontWeight: active ? 700 : 500,
                        textAlign: 'left',
                      }}
                    >
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 99,
                          flexShrink: 0,
                          background: `linear-gradient(135deg, ${t.bgStart} 20%, ${t.accent} 80%)`,
                          border: `1.5px solid ${t.accent}`,
                        }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Poster Language
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {(['mr', 'hi', 'en'] as LanguageCode[]).map((lc) => (
                  <button
                    key={lc}
                    type="button"
                    className={cardLanguage === lc ? 'tool-btn accent' : 'tool-btn'}
                    style={{ fontSize: '0.78rem', padding: '7px 8px', justifyContent: 'center' }}
                    onClick={() => setCardLanguage(lc)}
                  >
                    {lc === 'mr' ? 'मराठी' : lc === 'hi' ? 'हिन्दी' : 'English'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Include on Exported Posters
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <ToggleSwitchRow label="School Logo" checked={showSchoolLogo} onChange={setShowSchoolLogo} />
                <ToggleSwitchRow label="President Tribute" checked={showPresidentTribute} onChange={setShowPresidentTribute} />
                <ToggleSwitchRow label="Student Names" checked={showMemberNames} onChange={setShowMemberNames} />
                <ToggleSwitchRow label="School Name" checked={showSchoolName} onChange={setShowSchoolName} />
                <ToggleSwitchRow label="Rank & KPIs" checked={showRankAndPoints} onChange={setShowRankAndPoints} />
                <ToggleSwitchRow label="Persona Crest" checked={showPersonaBadge} onChange={setShowPersonaBadge} />
                <div style={{ gridColumn: '1 / -1' }}>
                  <ToggleSwitchRow label="Footer Stamp & Event Tagline" checked={showFooterStamp} onChange={setShowFooterStamp} />
                </div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>
                Custom Footer Tagline (optional)
              </div>
              <input
                type="text"
                placeholder={`${wrapped.quizTitle} · ${wrapped.year}`}
                value={customFooterTagline}
                onChange={(e) => setCustomFooterTagline(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 11px',
                  borderRadius: 8,
                  background: 'var(--color-paper)',
                  color: 'var(--color-ink)',
                  border: '1px solid var(--color-rule)',
                  fontSize: '0.8rem',
                }}
              />
            </div>
          </div>

          {/* Export & Bulk ZIP Hub */}
          <div className="panel-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--color-ink)' }}>📤 Export &amp; Bulk Distribution</div>

            <button
              type="button"
              className="tool-btn accent"
              disabled={isBusy || !currentCard}
              onClick={handleDownloadCurrentPng}
              style={{ width: '100%', justifyContent: 'center', padding: '10px 12px', fontWeight: 700 }}
            >
              ⬇ Download Current Poster (.png)
            </button>

            <button
              type="button"
              className="tool-btn"
              disabled={isBusy || selectedDeckCards.length === 0}
              onClick={handleExportSelectedZip}
              style={{ width: '100%', justifyContent: 'center', padding: '9px 12px' }}
            >
              📦 Export Selected Cards ({selectedDeckCards.length}) (.zip)
            </button>

            <button
              type="button"
              className="tool-btn"
              disabled={isBusy || wrapped.quizCards.length === 0}
              onClick={handleExportAllQuizWrappedZip}
              style={{ width: '100%', justifyContent: 'center', padding: '9px 12px' }}
            >
              🏆 Export All Quiz Wrapped ({wrapped.quizCards.length} Posters .zip)
            </button>

            <div style={{ borderTop: '1px solid var(--color-rule)', margin: '4px 0', paddingTop: 10 }}>
              <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--color-accent)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                Bulk Participant Exports · All {wrapped.teamBundles.length} Teams
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <button
                  type="button"
                  className="tool-btn"
                  disabled={isBusy || wrapped.teamBundles.length === 0}
                  onClick={() => handleBulkTeamsExport('HERO_PER_TEAM')}
                  style={{ width: '100%', justifyContent: 'space-between', padding: '9px 12px' }}
                >
                  <span>🎖️ All Teams — Hero Souvenir Cards</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: 'var(--color-accent)' }}>
                    {wrapped.teamBundles.length} PNGs
                  </span>
                </button>
                <button
                  type="button"
                  className="tool-btn"
                  disabled={isBusy || wrapped.teamBundles.length === 0}
                  onClick={() => handleBulkTeamsExport('FULL_PACK_PER_TEAM')}
                  style={{ width: '100%', justifyContent: 'space-between', padding: '9px 12px' }}
                >
                  <span>📚 All Teams — Full 8-Card Packs</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: 'var(--color-accent)' }}>
                    {wrapped.teamBundles.length * 8} PNGs
                  </span>
                </button>
                <button
                  type="button"
                  className="tool-btn"
                  disabled={isBusy || wrapped.teamBundles.length === 0}
                  onClick={() => handleBulkTeamsExport('STUDENT_SOUVENIR_CARDS')}
                  style={{ width: '100%', justifyContent: 'space-between', padding: '9px 12px' }}
                >
                  <span>🎓 Individual Student Souvenir Cards</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: 'var(--color-accent)' }}>
                    {totalStudentsCount} PNGs
                  </span>
                </button>
              </div>
            </div>

            {exportProgress && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 9,
                  background: 'var(--color-accent-soft)',
                  border: '1px solid var(--color-accent)',
                  fontSize: '0.78rem',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 5 }}>{exportProgress.label}</div>
                <div style={{ height: 6, borderRadius: 99, background: 'var(--color-paper-3)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.round((exportProgress.done / Math.max(1, exportProgress.total)) * 100)}%`,
                      height: '100%',
                      background: 'var(--color-accent)',
                      transition: 'width 0.15s ease',
                    }}
                  />
                </div>
              </div>
            )}

            {exportStatus && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 9,
                  background:
                    exportStatus.startsWith('Export failed') || exportStatus.startsWith('ZIP') || exportStatus.startsWith('Bulk export failed')
                      ? 'var(--color-bad-soft)'
                      : 'var(--color-ok-soft)',
                  border: `1px solid ${
                    exportStatus.startsWith('Export failed') || exportStatus.startsWith('ZIP') || exportStatus.startsWith('Bulk export failed')
                      ? 'var(--color-bad)'
                      : 'var(--color-ok)'
                  }`,
                  fontSize: '0.78rem',
                  color: 'var(--color-ink)',
                }}
              >
                {exportStatus}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Screen Theater Presentation Mode (Live Auditorium Wrapped Story) */}
      {theaterOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: `radial-gradient(circle at 50% 45%, ${activePalette.glow1}, #05060A 78%)`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '18px 24px',
          }}
        >
          {/* Top Story Bars + Close */}
          <div style={{ width: '100%', maxWidth: 920, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, activeDeck.length)}, 1fr)`, gap: 6 }}>
              {activeDeck.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCardIdx(idx)}
                  style={{
                    height: 6,
                    borderRadius: 99,
                    border: 'none',
                    cursor: 'pointer',
                    background: idx <= activeCardIdx ? activePalette.accent : 'rgba(255,255,255,0.2)',
                  }}
                />
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#F8FAFC' }}>
                ✨ {wrapped.quizTitle} · Card {activeCardIdx + 1} / {activeDeck.length}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className={autoPlay ? 'tool-btn accent' : 'tool-btn'}
                  onClick={() => setAutoPlay((p) => !p)}
                >
                  {autoPlay ? '⏸ Pause Story' : '▶ Auto-Play'}
                </button>
                <button type="button" className="tool-btn" onClick={() => setTheaterOpen(false)}>
                  ✕ Exit Theater (Esc)
                </button>
              </div>
            </div>
          </div>

          {/* Giant Center Canvas */}
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 0, padding: '12px 0' }}>
            <canvas
              ref={theaterCanvasRef}
              style={{
                maxWidth: '92vw',
                maxHeight: '78vh',
                width: 'auto',
                height: 'auto',
                borderRadius: 16,
                boxShadow: `0 30px 90px rgba(0,0,0,0.85), 0 0 0 1px ${activePalette.hairline}`,
              }}
            />
          </div>

          {/* Bottom Theater Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="tool-btn"
              onClick={() => setActiveCardIdx((prev) => (prev - 1 + activeDeck.length) % Math.max(1, activeDeck.length))}
            >
              ◀ Previous Card
            </button>
            <button
              type="button"
              className="tool-btn accent"
              onClick={() => setActiveCardIdx((prev) => (prev + 1) % Math.max(1, activeDeck.length))}
            >
              Next Card ▶
            </button>
            <button type="button" className="tool-btn" onClick={handleDownloadCurrentPng}>
              ⬇ Save PNG
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
