import React, { useState } from 'react';
import type {
  AudioPackPreset,
  LanguageCode,
  PublicAudienceProjection,
  QuizStageBranding,
  ScreenMode,
  StageBrandingPlacement,
  StageOptionShape,
  StageTemplateConfig,
  StageTimerStyle,
} from '@quiz/contracts';
import {
  AudienceScreenRouter,
  BUILT_IN_STAGE_TEMPLATES,
  ProjectorStageScaler,
  type SoundCueId,
  type SoundManager,
} from '@quiz/ui-kit';

export interface StageTemplateStudioViewProps {
  activeTemplate: StageTemplateConfig;
  customTemplates: StageTemplateConfig[];
  stageBranding: QuizStageBranding;
  organizationName: string;
  eventTitle: string;
  language: LanguageCode;
  useDevanagariNumerals: boolean;
  themeMode: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
  sampleProjection: PublicAudienceProjection;
  sound: SoundManager;
  onSelectTemplateForQuiz: (templateId: string) => void;
  onSaveCustomTemplate: (tpl: StageTemplateConfig) => void;
  onDeleteCustomTemplate: (templateId: string) => void;
  onUpdateStageBranding: (branding: QuizStageBranding) => void;
}

const KEY_AUDIO_CUES: Array<{ id: SoundCueId; label: string }> = [
  { id: 'question_display', label: 'Question Display (Optional)' },
  { id: 'option_lock', label: 'Option Select / Lock' },
  { id: 'timer_tick', label: 'Timer Tick (1s)' },
  { id: 'last_5_sec', label: 'Last 5 Seconds' },
  { id: 'correct_answer', label: 'Correct Answer' },
  { id: 'wrong_answer', label: 'Wrong Answer' },
  { id: 'buzzer_hit', label: 'Buzzer Hit' },
  { id: 'round_end', label: 'Round End (Optional)' },
  { id: 'podium_fanfare', label: 'Final Podium' },
];

export const StageTemplateStudioView: React.FC<StageTemplateStudioViewProps> = ({
  activeTemplate,
  customTemplates,
  stageBranding,
  organizationName,
  eventTitle,
  language,
  useDevanagariNumerals,
  themeMode,
  sampleProjection,
  sound,
  onSelectTemplateForQuiz,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onUpdateStageBranding,
}) => {
  const allTemplates = [...BUILT_IN_STAGE_TEMPLATES, ...customTemplates];
  const [previewScreen, setPreviewScreen] = useState<ScreenMode>('QUESTION_STAGE');
  const [draft, setDraft] = useState<StageTemplateConfig>(activeTemplate);
  const [branding, setBranding] = useState<QuizStageBranding>(stageBranding);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);

  React.useEffect(() => {
    setDraft(activeTemplate);
  }, [activeTemplate.id]);

  React.useEffect(() => {
    setBranding(stageBranding);
  }, [stageBranding]);

  const showMsg = (kind: 'ok' | 'bad', text: string) => setFeedback({ kind, text });

  const uploadAssetFile = async (file: File): Promise<string | null> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await fetch('/api/v1/assets/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              filename: file.name,
              mimeType: file.type || 'application/octet-stream',
              base64Data: String(reader.result || ''),
            }),
          });
          const data = await res.json();
          if (res.ok && data.ok && data.url) {
            resolve(data.url);
          } else {
            showMsg('bad', data.error || 'Upload failed.');
            resolve(null);
          }
        } catch {
          // Offline fallback to data URL
          resolve(String(reader.result || ''));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSaveBranding = () => {
    onUpdateStageBranding(branding);
    showMsg('ok', 'Saved school logo, president portrait, and stage background for this quiz.');
  };

  const handleSaveAsCustomTemplate = () => {
    const isBuiltIn = Boolean(draft.isBuiltIn);
    const id = isBuiltIn ? `tpl_custom_${Date.now()}` : draft.id;
    const name = isBuiltIn ? `${draft.name} (Custom)` : draft.name;
    const saved: StageTemplateConfig = {
      ...draft,
      id,
      name,
      isBuiltIn: false,
      visualPreset: draft.visualPreset === 'KBC_CLASSIC' ? 'KBC_CLASSIC' : 'CUSTOM',
      defaultBranding: branding,
    };
    onSaveCustomTemplate(saved);
    onSelectTemplateForQuiz(saved.id);
    setDraft(saved);
    showMsg('ok', `Saved template "${saved.name}" and applied to this quiz.`);
  };

  const previewProjection: PublicAudienceProjection = {
    ...sampleProjection,
    screenMode: previewScreen,
    stageTemplate: draft,
    stageBranding: branding,
  };

  return (
    <div className="section-container" style={{ maxWidth: '1340px' }}>
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Audience Stage Themes, Branding & Audio</h2>
          <div className="panel-subtext">
            Customize school logo, former school president portrait, KBC theme, custom layouts, and per-template audio cues.
          </div>
        </div>
        <span className="status-pill ok">Active: {activeTemplate.name}</span>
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
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Template Picker Strip */}
      <div className="panel-card" style={{ gap: '10px' }}>
        <div className="panel-card-header">
          <span className="panel-title">Stage Layout Templates ({allTemplates.length})</span>
          <button type="button" className="tool-btn accent" onClick={handleSaveAsCustomTemplate}>
            {draft.isBuiltIn ? 'Save Custom Copy' : 'Save Template Changes'}
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
          {allTemplates.map((tpl) => {
            const isActive = tpl.id === activeTemplate.id;
            return (
              <div
                key={tpl.id}
                className="quiet-well"
                style={{
                  border: `1px solid ${isActive ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                  backgroundColor: isActive ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                  padding: '10px 12px',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>{tpl.name}</span>
                  <span
                    style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '4px',
                      backgroundColor: tpl.backgroundHex,
                      border: `2px solid ${tpl.accentHex}`,
                      flexShrink: 0,
                    }}
                  />
                </div>
                <div className="panel-subtext">
                  {tpl.optionShape} · {tpl.timerStyle} · {tpl.audioPack === 'KBC_DRAMATIC' ? 'KBC Audio' : 'Classic Audio'}
                </div>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '2px' }}>
                  <button
                    type="button"
                    className={`tool-btn ${isActive ? 'accent' : ''}`}
                    style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                    onClick={() => {
                      onSelectTemplateForQuiz(tpl.id);
                      setDraft(tpl);
                      showMsg('ok', `Applied "${tpl.name}" to this quiz.`);
                    }}
                  >
                    {isActive ? 'Active' : 'Use for Quiz'}
                  </button>
                  {!tpl.isBuiltIn && (
                    <button
                      type="button"
                      className="tool-btn danger"
                      style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                      onClick={() => {
                        onDeleteCustomTemplate(tpl.id);
                        showMsg('ok', `Deleted custom template "${tpl.name}".`);
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left Branding & Theme Controls | Right Live 16:9 Stage Preview */}
      <div className="analytics-grid-2" style={{ alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {/* Per-Quiz Branding: School Logo + Former School President + Background */}
          <div className="panel-card" style={{ gap: '10px' }}>
            <div className="panel-card-header">
              <span className="panel-title">School Emblem, Former President & Background (Per Quiz)</span>
              <button type="button" className="tool-btn accent" onClick={handleSaveBranding}>
                Save Branding
              </button>
            </div>

            <div className="form-grid-2">
              <label className="form-field">
                <span className="form-label">Placement Safe-Zone</span>
                <select
                  className="form-select"
                  value={branding.placement || draft.brandingPlacement}
                  onChange={(e) => {
                    const p = e.target.value as StageBrandingPlacement;
                    setBranding((prev) => ({ ...prev, placement: p }));
                    setDraft((prev) => ({ ...prev, brandingPlacement: p }));
                  }}
                >
                  <option value="TOP_RIBBON">Top Ribbon (Logo Left · President Right)</option>
                  <option value="SIDE_RAIL">Side Tribute Rail (Dedicated Side Column)</option>
                  <option value="WATERMARK">Subtle Watermark + Corner Crest</option>
                </select>
              </label>

              <label className="form-field">
                <span className="form-label">Background Opacity ({Math.round((branding.backgroundOpacity ?? 0.16) * 100)}%)</span>
                <input
                  type="range"
                  min={5}
                  max={45}
                  value={Math.round((branding.backgroundOpacity ?? 0.16) * 100)}
                  onChange={(e) => setBranding((prev) => ({ ...prev, backgroundOpacity: Number(e.target.value) / 100 }))}
                />
              </label>
            </div>

            <div className="form-grid-2">
              <label className="form-field">
                <span className="form-label">Former President Name / Tribute</span>
                <input
                  className="form-input"
                  value={branding.presidentTributeName ?? ''}
                  onChange={(e) => setBranding((prev) => ({ ...prev, presidentTributeName: e.target.value }))}
                  placeholder="e.g. कै. श्री. ..."
                />
              </label>
              <label className="form-field">
                <span className="form-label">Tribute Subtitle</span>
                <input
                  className="form-input"
                  value={branding.presidentTributeSubtitle ?? ''}
                  onChange={(e) => setBranding((prev) => ({ ...prev, presidentTributeSubtitle: e.target.value }))}
                  placeholder="e.g. Former School President"
                />
              </label>
            </div>

            <label className="form-field">
              <span className="form-label">Projector Footer / Sponsor Text (Per Quiz — leave blank to hide)</span>
              <input
                className="form-input"
                value={branding.footerText ?? ''}
                onChange={(e) => setBranding((prev) => ({ ...prev, footerText: e.target.value }))}
                placeholder="e.g. Hosted by Bal Vidya Mandir Shikshan Sanstha, Parbhani"
              />
            </label>

            {/* Resizable Header Proportions for Large Auditorium Projectors */}
            <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px 12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="panel-title" style={{ fontSize: 'var(--text-xs)' }}>
                  Header Element Sizing (Auto-Wraps Text Safely)
                </span>
                <button
                  type="button"
                  className="tool-btn"
                  style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                  onClick={() => {
                    const next = {
                      ...branding,
                      schoolLogoScale: 1,
                      schoolNameScale: 1,
                      presidentPortraitScale: 1,
                      tributeTextScale: 1,
                    };
                    setBranding(next);
                    onUpdateStageBranding(next);
                    showMsg('ok', 'Reset header branding sizes to default.');
                  }}
                >
                  Reset Sizes
                </button>
              </div>
              <div className="form-grid-2">
                <label className="form-field">
                  <span className="form-label">School Logo ({Math.round((branding.schoolLogoScale ?? 1) * 100)}%)</span>
                  <input
                    type="range"
                    min={70}
                    max={150}
                    value={Math.round((branding.schoolLogoScale ?? 1) * 100)}
                    onChange={(e) =>
                      setBranding((prev) => ({ ...prev, schoolLogoScale: Number(e.target.value) / 100 }))
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">School Name ({Math.round((branding.schoolNameScale ?? 1) * 100)}%)</span>
                  <input
                    type="range"
                    min={75}
                    max={150}
                    value={Math.round((branding.schoolNameScale ?? 1) * 100)}
                    onChange={(e) =>
                      setBranding((prev) => ({ ...prev, schoolNameScale: Number(e.target.value) / 100 }))
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">President Photo ({Math.round((branding.presidentPortraitScale ?? 1) * 100)}%)</span>
                  <input
                    type="range"
                    min={80}
                    max={150}
                    value={Math.round((branding.presidentPortraitScale ?? 1) * 100)}
                    onChange={(e) =>
                      setBranding((prev) => ({ ...prev, presidentPortraitScale: Number(e.target.value) / 100 }))
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">President Name ({Math.round((branding.tributeTextScale ?? 1) * 100)}%)</span>
                  <input
                    type="range"
                    min={75}
                    max={145}
                    value={Math.round((branding.tributeTextScale ?? 1) * 100)}
                    onChange={(e) =>
                      setBranding((prev) => ({ ...prev, tributeTextScale: Number(e.target.value) / 100 }))
                    }
                  />
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <label className="tool-btn" style={{ cursor: 'pointer' }}>
                {branding.schoolLogoUrl ? 'Change School Logo' : '+ Upload School Logo'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadAssetFile(f);
                    if (url) {
                      const next = { ...branding, schoolLogoUrl: url };
                      setBranding(next);
                      onUpdateStageBranding(next);
                      showMsg('ok', 'Uploaded School Logo.');
                    }
                  }}
                />
              </label>
              {branding.schoolLogoUrl && (
                <button
                  type="button"
                  className="tool-btn danger"
                  onClick={() => {
                    const next = { ...branding, schoolLogoUrl: undefined };
                    setBranding(next);
                    onUpdateStageBranding(next);
                  }}
                >
                  Clear Logo
                </button>
              )}

              <label className="tool-btn" style={{ cursor: 'pointer' }}>
                {branding.presidentPortraitUrl ? 'Change President Photo' : '+ Upload President Photo'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadAssetFile(f);
                    if (url) {
                      const next = { ...branding, presidentPortraitUrl: url };
                      setBranding(next);
                      onUpdateStageBranding(next);
                      showMsg('ok', 'Uploaded Former President Portrait.');
                    }
                  }}
                />
              </label>
              {branding.presidentPortraitUrl && (
                <button
                  type="button"
                  className="tool-btn danger"
                  onClick={() => {
                    const next = { ...branding, presidentPortraitUrl: undefined };
                    setBranding(next);
                    onUpdateStageBranding(next);
                  }}
                >
                  Clear Photo
                </button>
              )}

              <label className="tool-btn" style={{ cursor: 'pointer' }}>
                {branding.backgroundImageUrl ? 'Change Stage BG' : '+ Upload Stage BG'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadAssetFile(f);
                    if (url) {
                      const next = { ...branding, backgroundImageUrl: url };
                      setBranding(next);
                      onUpdateStageBranding(next);
                      showMsg('ok', 'Uploaded Stage Background Image.');
                    }
                  }}
                />
              </label>
              {branding.backgroundImageUrl && (
                <button
                  type="button"
                  className="tool-btn danger"
                  onClick={() => {
                    const next = { ...branding, backgroundImageUrl: undefined };
                    setBranding(next);
                    onUpdateStageBranding(next);
                  }}
                >
                  Clear BG
                </button>
              )}
            </div>
          </div>

          {/* Visual Styling & Template Audio Config */}
          <div className="panel-card" style={{ gap: '10px' }}>
            <span className="panel-title">Template Style & Audio Pack</span>
            <div className="form-grid-2">
              <label className="form-field">
                <span className="form-label">Template Name</span>
                <input
                  className="form-input"
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                />
              </label>
              <label className="form-field">
                <span className="form-label">Audio Pack</span>
                <select
                  className="form-select"
                  value={draft.audioPack}
                  onChange={(e) => {
                    const pack = e.target.value as AudioPackPreset;
                    setDraft((p) => ({ ...p, audioPack: pack }));
                    sound.setAudioPack(pack);
                  }}
                >
                  <option value="CLASSIC">Classic Clean Synth</option>
                  <option value="KBC_DRAMATIC">KBC Dramatic Sound Pack</option>
                </select>
              </label>
            </div>

            <div className="form-grid-2">
              <label className="form-field">
                <span className="form-label">Option Box Shape</span>
                <select
                  className="form-select"
                  value={draft.optionShape}
                  onChange={(e) => setDraft((p) => ({ ...p, optionShape: e.target.value as StageOptionShape }))}
                >
                  <option value="ROUNDED">Rounded Bento Cards</option>
                  <option value="KBC_HEX">KBC Classic Lozenges (Gold Borders)</option>
                  <option value="SHARP">Sharp Academic Frames</option>
                </select>
              </label>
              <label className="form-field">
                <span className="form-label">Timer Dial Style</span>
                <select
                  className="form-select"
                  value={draft.timerStyle}
                  onChange={(e) => setDraft((p) => ({ ...p, timerStyle: e.target.value as StageTimerStyle }))}
                >
                  <option value="PILL">Standard Rectangular Box</option>
                  <option value="KBC_ARC">KBC Gold Oval / Arc Clock</option>
                </select>
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
              {[
                { key: 'backgroundHex' as const, label: 'Stage BG' },
                { key: 'surfaceHex' as const, label: 'Card Fill' },
                { key: 'borderHex' as const, label: 'Border' },
                { key: 'accentHex' as const, label: 'Accent' },
              ].map((c) => (
                <label key={c.key} className="form-field">
                  <span className="form-label">{c.label}</span>
                  <input
                    type="color"
                    value={draft[c.key]}
                    onChange={(e) => setDraft((p) => ({ ...p, [c.key]: e.target.value }))}
                    style={{ width: '100%', height: '32px', border: '1px solid var(--color-rule)', borderRadius: '4px', cursor: 'pointer' }}
                  />
                </label>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={draft.playQuestionDisplaySound}
                  onChange={(e) => setDraft((p) => ({ ...p, playQuestionDisplaySound: e.target.checked }))}
                />
                <span>Play sound when question displays</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={draft.playRoundEndSound}
                  onChange={(e) => setDraft((p) => ({ ...p, playRoundEndSound: e.target.checked }))}
                />
                <span>Play sound at end of round</span>
              </label>
            </div>

            {/* Per-Template Audio Cue Tester & Custom MP3/WAV Upload */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto', borderTop: '1px solid var(--color-rule)', paddingTop: '8px' }}>
              {KEY_AUDIO_CUES.map((cue) => {
                const customUrl = draft.customCueUrls?.[cue.id];
                return (
                  <div
                    key={cue.id}
                    className="quiet-well"
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px' }}
                  >
                    <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>
                      {cue.label}
                      {customUrl && <span className="status-pill ok" style={{ marginLeft: '6px' }}>Custom MP3/WAV</span>}
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        className="tool-btn"
                        style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                        onClick={() => {
                          sound.setAudioPack(draft.audioPack);
                          sound.setTemplateCueOverrides(draft.customCueUrls);
                          sound.playCue(cue.id);
                        }}
                      >
                        Test
                      </button>
                      <label className="tool-btn" style={{ padding: '2px 8px', fontSize: '0.7rem', cursor: 'pointer' }}>
                        Upload
                        <input
                          type="file"
                          accept="audio/*"
                          style={{ display: 'none' }}
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const url = await uploadAssetFile(f);
                            if (url) {
                              setDraft((p) => ({
                                ...p,
                                customCueUrls: { ...(p.customCueUrls || {}), [cue.id]: url },
                              }));
                              showMsg('ok', `Attached custom audio for "${cue.label}". Click Save Template to persist.`);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Live 16:9 Multi-Screen Preview */}
        <div className="panel-card" style={{ gap: '10px', position: 'sticky', top: '12px' }}>
          <div className="panel-card-header">
            <span className="panel-title">Live 16:9 Stage Preview</span>
            <div className="segmented-group">
              {(
                [
                  { id: 'QUESTION_STAGE' as const, label: 'Question' },
                  { id: 'PAUSED' as const, label: 'Paused' },
                  { id: 'LEADERBOARD_INTERSTITIAL' as const, label: 'Scores' },
                  { id: 'FINAL_PODIUM' as const, label: 'Podium' },
                ]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`segmented-btn ${previewScreen === m.id ? 'active' : ''}`}
                  onClick={() => setPreviewScreen(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <ProjectorStageScaler className="mirror-frame">
            <AudienceScreenRouter
              projection={previewProjection}
              language={language}
              useDevanagariNumerals={useDevanagariNumerals}
              themeMode={themeMode}
              organizationName={organizationName}
              eventTitle={eventTitle}
              sponsorFooterText={branding.footerText ?? ''}
            />
          </ProjectorStageScaler>

          <div className="panel-subtext">
            Switch between Question, Paused, Scores, and Podium above to verify that your school logo and former president portrait stay crisp and never block any text.
          </div>
        </div>
      </div>
    </div>
  );
};
