import React, { useMemo, useState } from 'react';
import type { LanguageCode } from '@quiz/contracts';
import {
  USER_MANUAL_SECTIONS,
  type ManualArticle,
  type ManualLang,
  type ManualSection,
} from '../../domain/UserManualContent';

export interface UserManualViewProps {
  appLanguage: LanguageCode;
  appVersion?: string;
}

export const UserManualView: React.FC<UserManualViewProps> = ({ appLanguage, appVersion = '1.0.0' }) => {
  const [lang, setLang] = useState<ManualLang>(appLanguage === 'mr' ? 'mr' : 'en');
  const [search, setSearch] = useState('');
  const [selectedArticleId, setSelectedArticleId] = useState<string>(
    USER_MANUAL_SECTIONS[0].articles[0].id
  );
  const [lightboxImg, setLightboxImg] = useState<{ src: string; caption: string } | null>(null);

  const flatArticles = useMemo(() => {
    const list: Array<{ section: ManualSection; article: ManualArticle }> = [];
    for (const section of USER_MANUAL_SECTIONS) {
      for (const article of section.articles) {
        list.push({ section, article });
      }
    }
    return list;
  }, []);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return USER_MANUAL_SECTIONS;
    return USER_MANUAL_SECTIONS.map((sec) => ({
      ...sec,
      articles: sec.articles.filter((a) => {
        const hay = [
          a.title.en,
          a.title.mr,
          a.summary.en,
          a.summary.mr,
          ...(a.steps?.en || []),
          ...(a.steps?.mr || []),
          ...a.keywords,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }),
    })).filter((s) => s.articles.length > 0);
  }, [search]);

  const activeEntry = useMemo(() => {
    return (
      flatArticles.find((e) => e.article.id === selectedArticleId) ||
      (filteredSections[0]?.articles[0]
        ? { section: filteredSections[0], article: filteredSections[0].articles[0] }
        : flatArticles[0])
    );
  }, [flatArticles, filteredSections, selectedArticleId]);

  const activeFlatIdx = flatArticles.findIndex((e) => e.article.id === activeEntry.article.id);
  const prevEntry = activeFlatIdx > 0 ? flatArticles[activeFlatIdx - 1] : null;
  const nextEntry = activeFlatIdx >= 0 && activeFlatIdx < flatArticles.length - 1 ? flatArticles[activeFlatIdx + 1] : null;

  const isMr = lang === 'mr';

  return (
    <div className="section-container" style={{ maxWidth: '1320px' }}>
      {/* Header */}
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>
            {isMr ? 'प्रश्नमंजुषा वापरकर्ता मार्गदर्शिका' : 'PrashnaManjusha User Manual (STE)'}
          </h2>
          <div className="panel-subtext">
            {isMr
              ? `शिक्षक आणि स्पर्धा संचालकांसाठी सोपी ऑफलाइन मार्गदर्शिका · आवृत्ती v${appVersion}`
              : `ASD-STE100 Simplified Technical English offline guide for teachers and conductors · v${appVersion}`}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="segmented-group" role="group" aria-label="Manual Language">
            <button
              type="button"
              className={`segmented-btn ${lang === 'mr' ? 'active' : ''}`}
              onClick={() => setLang('mr')}
            >
              मराठी
            </button>
            <button
              type="button"
              className={`segmented-btn ${lang === 'en' ? 'active' : ''}`}
              onClick={() => setLang('en')}
            >
              English (STE)
            </button>
          </div>
          <button type="button" className="tool-btn" onClick={() => window.print()}>
            {isMr ? 'प्रिंट करा' : 'Print Guide'}
          </button>
        </div>
      </div>

      {/* 2-Column Manual Shell */}
      <div style={{ display: 'grid', gridTemplateColumns: '300px minmax(0, 1fr)', gap: 'var(--space-md)', alignItems: 'start' }}>
        {/* Left Navigation + Search */}
        <aside className="panel-card" style={{ gap: 'var(--space-sm)', position: 'sticky', top: '12px', maxHeight: 'calc(100vh - 140px)', overflowY: 'auto' }}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isMr ? 'मार्गदर्शिकेत शोधा (उदा. HDMI, KBC, बॅकअप)...' : 'Search manual (e.g. HDMI, KBC, Vault)...'}
            aria-label="Search User Manual"
            style={{ width: '100%' }}
          />
          {filteredSections.length === 0 ? (
            <div className="quiet-well" style={{ fontSize: 'var(--text-xs)', textAlign: 'center' }}>
              {isMr ? 'कोणताही विषय सापडला नाही.' : 'No matching topics found.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredSections.map((sec) => (
                <div key={sec.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                      color: 'var(--color-muted)',
                      padding: '2px 6px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span className="num" style={{ color: 'var(--color-accent)' }}>{sec.icon}</span>
                    <span>{sec.title[lang]}</span>
                  </div>
                  {sec.articles.map((art) => {
                    const isActive = art.id === activeEntry.article.id;
                    return (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => setSelectedArticleId(art.id)}
                        style={{
                          textAlign: 'left',
                          padding: '7px 10px',
                          borderRadius: '7px',
                          border: isActive ? '1px solid var(--color-accent)' : '1px solid transparent',
                          backgroundColor: isActive ? 'var(--color-accent-soft)' : 'transparent',
                          color: isActive ? 'var(--color-ink)' : 'var(--color-ink-2)',
                          fontWeight: isActive ? 700 : 500,
                          fontSize: 'var(--text-xs)',
                          cursor: 'pointer',
                        }}
                      >
                        {art.title[lang]}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* Right Article Reader */}
        <article className="panel-card" style={{ gap: 'var(--space-md)', padding: '24px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="status-pill cool">
              {activeEntry.section.icon} · {activeEntry.section.title[lang]}
            </span>
            <span className="status-pill">
              {isMr ? 'मराठी' : 'ASD-STE100 STE'}
            </span>
          </div>

          <div>
            <h3 style={{ fontSize: '1.45rem', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--color-ink)' }}>
              {activeEntry.article.title[lang]}
            </h3>
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', lineHeight: 1.6, color: 'var(--color-ink-2)' }}>
              {activeEntry.article.summary[lang]}
            </p>
          </div>

          {/* Embedded Real App Screenshot */}
          {activeEntry.article.screenshot && (
            <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <img
                src={`/assets/manual/${activeEntry.article.screenshot.filename}`}
                alt={activeEntry.article.screenshot.caption[lang]}
                onClick={() =>
                  setLightboxImg({
                    src: `/assets/manual/${activeEntry.article.screenshot!.filename}`,
                    caption: activeEntry.article.screenshot!.caption[lang],
                  })
                }
                style={{
                  width: '100%',
                  maxHeight: '420px',
                  objectFit: 'contain',
                  borderRadius: '10px',
                  border: '1px solid var(--color-rule-strong)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  cursor: 'zoom-in',
                }}
              />
              <figcaption style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)', textAlign: 'center' }}>
                {activeEntry.article.screenshot.caption[lang]}{' '}
                <span style={{ opacity: 0.75 }}>({isMr ? 'मोठे पाहण्यासाठी क्लिक करा' : 'Click image to zoom'})</span>
              </figcaption>
            </figure>
          )}

          {/* Numbered Procedure Steps */}
          {activeEntry.article.steps?.[lang]?.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h4 style={{ margin: 0, fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--color-ink)' }}>
                {isMr ? 'पायऱ्या (Procedure)' : 'Procedure'}
              </h4>
              <ol style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {activeEntry.article.steps[lang].map((step, i) => (
                  <li key={i} style={{ fontSize: 'var(--text-sm)', lineHeight: 1.55, color: 'var(--color-ink)' }}>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {/* Reference Table */}
          {activeEntry.article.table && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-xs)' }}>
                <thead>
                  <tr>
                    {activeEntry.article.table.headers[lang].map((h, idx) => (
                      <th
                        key={idx}
                        style={{
                          textAlign: 'left',
                          padding: '9px 12px',
                          borderBottom: '1.5px solid var(--color-rule-strong)',
                          backgroundColor: 'var(--color-surface-subtle)',
                          color: 'var(--color-ink)',
                          fontWeight: 700,
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeEntry.article.table.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row[lang].map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            padding: '9px 12px',
                            borderBottom: '1px solid var(--color-rule)',
                            color: cIdx === 0 ? 'var(--color-ink)' : 'var(--color-ink-2)',
                            fontWeight: cIdx === 0 ? 700 : 400,
                            lineHeight: 1.5,
                          }}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Callout Box */}
          {activeEntry.article.callout && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: '10px',
                borderLeft: `4px solid ${
                  activeEntry.article.callout.kind === 'warning'
                    ? 'var(--color-warn)'
                    : activeEntry.article.callout.kind === 'tip'
                    ? 'var(--color-ok)'
                    : 'var(--color-cool)'
                }`,
                backgroundColor: 'var(--color-surface-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--color-ink)' }}>
                {activeEntry.article.callout.title[lang]}
              </strong>
              <span style={{ fontSize: 'var(--text-xs)', lineHeight: 1.55, color: 'var(--color-ink-2)' }}>
                {activeEntry.article.callout.text[lang]}
              </span>
            </div>
          )}

          {/* Prev / Next Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              paddingTop: '14px',
              marginTop: '6px',
              borderTop: '1px solid var(--color-rule)',
            }}
          >
            {prevEntry ? (
              <button type="button" className="tool-btn" onClick={() => setSelectedArticleId(prevEntry.article.id)}>
                ← {prevEntry.article.title[lang]}
              </button>
            ) : (
              <span />
            )}
            {nextEntry ? (
              <button type="button" className="tool-btn accent" onClick={() => setSelectedArticleId(nextEntry.article.id)}>
                {nextEntry.article.title[lang]} →
              </button>
            ) : (
              <span />
            )}
          </div>
        </article>
      </div>

      {/* Click-to-Zoom Screenshot Lightbox */}
      {lightboxImg && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImg(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(10, 12, 18, 0.86)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            gap: '12px',
            cursor: 'zoom-out',
          }}
        >
          <img
            src={lightboxImg.src}
            alt={lightboxImg.caption}
            style={{ maxWidth: '94vw', maxHeight: '84vh', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.2)' }}
          />
          <div style={{ color: '#F3F4F6', fontSize: '14px', fontWeight: 600 }}>{lightboxImg.caption}</div>
        </div>
      )}
    </div>
  );
};
