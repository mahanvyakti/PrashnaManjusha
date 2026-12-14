import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LanguageCode } from '@quiz/contracts';
import {
  USER_MANUAL_SECTIONS,
  type ManualArticle,
  type ManualDiagramId,
  type ManualLang,
  type ManualSection,
} from '../../domain/UserManualContent';

export interface UserManualViewProps {
  appLanguage: LanguageCode;
  appVersion?: string;
  onNavigate?: (tab: string) => void;
}

const CHECKLIST_STORAGE_KEY = 'pm_teacher_stage_checklist_v1';

const STAGE_CHECKLIST_ITEMS = [
  {
    id: 'hdmi',
    en: 'HDMI cable connected & display set to Extend (Win + P)',
    mr: 'HDMI केबल जोडली आहे आणि डिस्प्ले Extend मोडवर आहे (Win + P)',
  },
  {
    id: 'f11',
    en: 'Audience tab (#FULL_PROJECTOR) dragged to Projector & pressed F11',
    mr: 'प्रेक्षक टॅब (#FULL_PROJECTOR) प्रोजेक्टरवर नेऊन F11 फुलस्क्रीन केले आहे',
  },
  {
    id: 'audio',
    en: 'Clicked once on Audience Projector tab to unlock KBC/stage audio',
    mr: 'आवाज सुरू करण्यासाठी प्रेक्षक प्रोजेक्टर स्क्रीनवर एकदा क्लिक केले आहे',
  },
  {
    id: 'preflight',
    en: 'Pre-Flight Check shows green for Questions, Teams, Media & Sync',
    mr: 'Pre-Flight Check मध्ये प्रश्न, संघ, मीडिया आणि सिंक हिरव्या रंगात आहेत',
  },
  {
    id: 'vault',
    en: 'Downloaded a Complete Vault (.pmvault.zip) safety backup',
    mr: 'सुरक्षिततेसाठी Complete Vault (.pmvault.zip) बॅकअप डाउनलोड केला आहे',
  },
  {
    id: 'cheat',
    en: 'Practiced the 4-step rhythm: Space (Start) -> Select -> L (Lock) -> R (Reveal)',
    mr: '४ पायऱ्यांचा सराव केला आहे: Space (सुरू) -> पर्याय -> L (लॉक) -> R (उघडा)',
  },
];

const HOTKEY_CARDS = [
  {
    key: 'Space',
    group: 'TIMER',
    title: { en: 'Start / Pause Timer', mr: 'टायमर सुरू / थांबवा' },
    desc: {
      en: 'Starts the countdown and unlocks option selection. Press again to pause both timer and KBC clock audio cleanly.',
      mr: 'वेळ सुरू करतो आणि पर्याय निवड खुली करतो. पुन्हा दाबल्यास टायमर व KBC आवाज तिथेच थांबतो.',
    },
  },
  {
    key: '1–4',
    group: 'OPTION',
    title: { en: 'Select Option A / B / C / D', mr: 'पर्याय A / B / C / D निवडा' },
    desc: {
      en: 'Highlights the team choice silently (no buzzer). In Rapid Fire, 1=Correct, 2=Wrong, 3=Pass.',
      mr: 'संघाचा पर्याय शांतपणे निवडतो (बझर वाजत नाही). रॅपिड फायरमध्ये 1=बरोबर, 2=चूक, 3=पास.',
    },
  },
  {
    key: 'L',
    group: 'LOCK',
    title: { en: 'Lock Selected Option', mr: 'पर्याय निश्चित (Lock) करा' },
    desc: {
      en: 'Freezes the timer immediately, turns the option amber on the projector, and plays the KBC Lock sound.',
      mr: 'टायमर त्वरित थांबवतो, प्रोजेक्टरवर पर्याय पिवळा करतो आणि KBC Lock ध्वनी वाजवतो.',
    },
  },
  {
    key: 'R',
    group: 'SCORE',
    title: { en: 'Reveal & Auto-Score', mr: 'उत्तर उघडा व गुण द्या' },
    desc: {
      en: 'Reveals the official answer, awards or deducts points automatically, and plays Correct/Wrong audio.',
      mr: 'अचूक उत्तर दाखवतो, स्वयंचलित गुणदान करतो आणि बरोबर/चूक ध्वनी वाजवतो.',
    },
  },
  {
    key: 'W',
    group: 'SCORE',
    title: { en: 'Mark Wrong (Open-Ended)', mr: 'चूक नोंदवा (मुक्त प्रश्न)' },
    desc: {
      en: 'Used only on spoken / open-ended questions judged by the conductor.',
      mr: 'फक्त संचालक-निर्णित तोंडी किंवा मुक्त प्रश्नांसाठी वापरले जाते.',
    },
  },
  {
    key: 'P',
    group: 'PASS',
    title: { en: 'Pass / Bounce Turn', mr: 'पुढील संघाकडे पास करा' },
    desc: {
      en: 'Stops the clock and passes the question to the next table with a fresh pass timer (Pass/Bounce rounds only).',
      mr: 'वेळ थांबवून पुढील टेबलकडे प्रश्न पास करतो (फक्त पास/बाउन्स फेरीत).',
    },
  },
  {
    key: 'Ctrl+Z',
    group: 'SAFE',
    title: { en: 'Unlock Option / Undo Score', mr: 'अनलॉक करा / गुण पूर्ववत करा' },
    desc: {
      en: 'Before Reveal: immediately unlocks a mis-locked option. After Reveal: reverses the last score safely.',
      mr: 'उत्तर उघडण्यापूर्वी: चुकीचा लॉक काढतो. उत्तरानंतर: शेवटचे गुणदान सुरक्षितपणे पूर्ववत करतो.',
    },
  },
  {
    key: 'F11',
    group: 'STAGE',
    title: { en: 'Fullscreen Projector', mr: 'फुलस्क्रीन प्रोजेक्टर' },
    desc: {
      en: 'Press on the Audience Projector Chrome tab (#FULL_PROJECTOR) to hide browser toolbars completely.',
      mr: 'प्रेक्षक प्रोजेक्टरच्या Chrome टॅबवर दाबल्यास संपूर्ण 16:9 फुलस्क्रीन दिसते.',
    },
  },
];

function openPrintableCheatSheet() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>PrashnaManjusha — Stage Conductor 1-Page Cheat Sheet</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  body { font-family: 'Inter', 'Anek Devanagari', system-ui, sans-serif; color: #18191C; margin: 0; padding: 16px; }
  h1 { font-size: 20px; margin: 0 0 4px 0; color: #8B5A1E; }
  .sub { font-size: 12px; color: #525763; margin-bottom: 14px; }
  .rhythm { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
  .step { border: 1.5px solid #C8B48E; border-radius: 8px; padding: 10px; background: #FAF7F0; }
  .step strong { display: block; font-size: 13px; color: #111; margin-bottom: 3px; }
  .step span { font-size: 11px; color: #4A4E5A; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
  th, td { border: 1px solid #D4D7DF; padding: 7px 10px; text-align: left; }
  th { background: #F2F0EA; }
  kbd { display: inline-block; padding: 2px 7px; border: 1px solid #8B5A1E; border-radius: 4px; font-weight: 700; background: #FFFBF2; font-family: monospace; }
  .box { border: 1px solid #D4D7DF; border-radius: 8px; padding: 10px 14px; background: #FAFAFA; font-size: 12px; }
  .box ul { margin: 6px 0 0 0; padding-left: 18px; }
  .box li { margin-bottom: 4px; }
</style>
</head>
<body>
  <h1>PrashnaManjusha (प्रश्नमंजुषा) — Stage Conductor Desk Card</h1>
  <div class="sub">Print and keep next to the stage laptop · Bilingual Quick Reference (English STE + मराठी)</div>
  <div class="rhythm">
    <div class="step"><strong>1. Read Aloud</strong><span>Timer Idle (Safe). Answering locked.<br/>प्रश्न वाचून दाखवा.</span></div>
    <div class="step"><strong>2. Start (Space)</strong><span>Starts countdown &amp; unlocks A–D.<br/>वेळ सुरू करा (Space).</span></div>
    <div class="step"><strong>3. Lock (L)</strong><span>Pauses clock &amp; locks choice.<br/>पर्याय निश्चित करा (L).</span></div>
    <div class="step"><strong>4. Reveal (R)</strong><span>Scores &amp; plays result audio.<br/>उत्तर व गुण जाहीर (R).</span></div>
  </div>
  <table>
    <thead><tr><th>Key</th><th>English (STE)</th><th>मराठी</th></tr></thead>
    <tbody>
      ${HOTKEY_CARDS.map(
        (h) => `<tr><td><kbd>${h.key}</kbd></td><td><strong>${h.title.en}</strong> — ${h.desc.en}</td><td><strong>${h.title.mr}</strong> — ${h.desc.mr}</td></tr>`
      ).join('')}
    </tbody>
  </table>
  <div class="box">
    <strong>10-Minute Pre-Stage Checklist (पूर्वतयारी तपासणी):</strong>
    <ul>
      ${STAGE_CHECKLIST_ITEMS.map((i) => `<li>☐ ${i.en} / ${i.mr}</li>`).join('')}
    </ul>
  </div>
  <script>window.onload = () => window.print();</script>
</body>
</html>`;
  const win = window.open('', '_blank', 'width=900,height=780');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}

const ManualVisualDiagram: React.FC<{ diagramId: ManualDiagramId; lang: ManualLang }> = ({ diagramId, lang }) => {
  const isMr = lang === 'mr';

  if (diagramId === 'LIVE_RHYTHM') {
    const steps = [
      { n: '1', label: isMr ? 'प्रश्न वाचा' : 'Read Question', sub: isMr ? 'टायमर बंद · सुरक्षित' : 'Timer Idle · Safe', accent: 'var(--color-muted)' },
      { n: '2', label: isMr ? 'वेळ सुरू (Space)' : 'Start (Space)', sub: isMr ? 'पर्याय A–D निवडा' : 'Select Option A–D', accent: 'var(--color-cool)' },
      { n: '3', label: isMr ? 'लॉक करा (L)' : 'Lock (L)', sub: isMr ? 'वेळ थांबते · KBC ध्वनी' : 'Timer Freezes · Lock', accent: 'var(--color-warn)' },
      { n: '4', label: isMr ? 'उघडा (R)' : 'Reveal (R)', sub: isMr ? 'गुणदान + अधिक माहिती' : 'Score + Fact Banner', accent: 'var(--color-ok)' },
    ];
    return (
      <div className="quiet-well" style={{ padding: '16px', gap: '10px' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-muted)' }}>
          {isMr ? 'सुरक्षित ४-पायऱ्यांचा थेट प्रवाह' : 'Safe 4-Step Live Question Rhythm'}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px' }}>
          {steps.map((s) => (
            <div
              key={s.n}
              style={{
                padding: '12px',
                borderRadius: '10px',
                border: `1.5px solid ${s.accent}`,
                backgroundColor: 'var(--color-paper-2)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <span style={{ fontSize: '11px', fontWeight: 800, color: s.accent }}>
                {isMr ? `पायरी ${s.n}` : `STEP ${s.n}`}
              </span>
              <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--color-ink)' }}>{s.label}</strong>
              <span style={{ fontSize: '11px', color: 'var(--color-muted)' }}>{s.sub}</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: '11px', color: 'var(--color-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <span>↩ <strong>Ctrl+Z</strong>: {isMr ? 'लॉक केलेला पर्याय लगेच अनलॉक करा किंवा गुण पूर्ववत करा' : 'Unlock a locked option before Reveal, or Undo score after Reveal'}</span>
          <span>⇄ <strong>P</strong>: {isMr ? 'पुढील संघाकडे पास करा (पास फेरीत)' : 'Pass / Bounce to next table (Pass rounds)'}</span>
        </div>
      </div>
    );
  }

  if (diagramId === 'HDMI_SETUP') {
    return (
      <div className="quiet-well" style={{ padding: '16px', gap: '10px' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-muted)' }}>
          {isMr ? 'सभागृह दुहेरी स्क्रीन (HDMI) मांडणी' : 'Auditorium Dual-Screen (HDMI) Topology'}
        </div>
        <svg viewBox="0 0 760 150" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="HDMI Dual Screen Setup">
          <rect x="10" y="18" width="220" height="114" rx="12" fill="var(--color-paper-2)" stroke="var(--color-accent)" strokeWidth="2" />
          <text x="120" y="48" textAnchor="middle" fill="var(--color-accent)" fontSize="12" fontWeight="700">
            {isMr ? '१. संचालक लॅपटॉप' : '1. CONDUCTOR LAPTOP'}
          </text>
          <text x="120" y="72" textAnchor="middle" fill="var(--color-ink)" fontSize="13" fontWeight="700">
            #LIVE_CONDUCTOR
          </text>
          <text x="120" y="96" textAnchor="middle" fill="var(--color-muted)" fontSize="11">
            {isMr ? 'खाजगी उत्तरसूची + नियंत्रणे' : 'Private Answer Key + Controls'}
          </text>
          <text x="120" y="114" textAnchor="middle" fill="var(--color-muted)" fontSize="11">
            {isMr ? '(लॅपटॉप स्क्रीनवर ठेवा)' : '(Keep on Laptop Screen)'}
          </text>

          <line x1="230" y1="75" x2="290" y2="75" stroke="var(--color-accent)" strokeWidth="3" />
          <polygon points="290,75 280,69 280,81" fill="var(--color-accent)" />
          <text x="260" y="62" textAnchor="middle" fill="var(--color-ink-2)" fontSize="10" fontWeight="700">HDMI</text>
          <text x="260" y="92" textAnchor="middle" fill="var(--color-muted)" fontSize="10">Extend</text>

          <rect x="292" y="18" width="236" height="114" rx="12" fill="var(--color-paper-2)" stroke="var(--color-ok)" strokeWidth="2" />
          <text x="410" y="48" textAnchor="middle" fill="var(--color-ok)" fontSize="12" fontWeight="700">
            {isMr ? '२. सभागृह प्रोजेक्टर / टीव्ही' : '2. HALL PROJECTOR / TV'}
          </text>
          <text x="410" y="72" textAnchor="middle" fill="var(--color-ink)" fontSize="13" fontWeight="700">
            #FULL_PROJECTOR (F11)
          </text>
          <text x="410" y="96" textAnchor="middle" fill="var(--color-muted)" fontSize="11">
            {isMr ? '16:9 KBC स्टेज + सर्व ध्वनी' : '16:9 KBC Stage + Stage Audio'}
          </text>
          <text x="410" y="114" textAnchor="middle" fill="var(--color-muted)" fontSize="11">
            {isMr ? '(उत्तरे गुप्त · एकदा क्लिक करा)' : '(Zero Spoilers · Click Once for Audio)'}
          </text>

          <line x1="528" y1="75" x2="574" y2="75" stroke="var(--color-cool)" strokeWidth="2" strokeDasharray="5 4" />
          <polygon points="574,75 565,70 565,80" fill="var(--color-cool)" />
          <text x="551" y="62" textAnchor="middle" fill="var(--color-muted)" fontSize="10">Wi-Fi</text>

          <rect x="576" y="28" width="174" height="94" rx="12" fill="var(--color-paper-2)" stroke="var(--color-cool)" strokeWidth="1.5" />
          <text x="663" y="56" textAnchor="middle" fill="var(--color-cool)" fontSize="11" fontWeight="700">
            {isMr ? '३. संघ बझर (ऐच्छिक)' : '3. TEAM BUZZERS'}
          </text>
          <text x="663" y="78" textAnchor="middle" fill="var(--color-ink)" fontSize="12" fontWeight="700">
            /#BUZZER
          </text>
          <text x="663" y="100" textAnchor="middle" fill="var(--color-muted)" fontSize="10.5">
            {isMr ? 'मोबाईल / टॅबलेटवर वापरा' : 'Optional LAN Phones'}
          </text>
        </svg>
      </div>
    );
  }

  if (diagramId === 'BRACKET_16') {
    return (
      <div className="quiet-well" style={{ padding: '16px', gap: '10px' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-muted)' }}>
          {isMr ? '१६ संघांचा ३-टप्प्यांचा स्पर्धा ब्रॅकेट' : '16-Team 3-Stage Tournament Bracket Flow'}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto 1fr', gap: '10px', alignItems: 'center' }}>
          <div style={{ padding: '12px', borderRadius: '10px', border: '1.5px solid var(--color-cool)', backgroundColor: 'var(--color-paper-2)' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--color-cool)' }}>{isMr ? 'फेरी १ · प्राथमिक' : 'ROUND 1 · HEATS'}</div>
            <strong style={{ display: 'block', margin: '4px 0', fontSize: 'var(--text-sm)' }}>{isMr ? '४ सामने × ४ संघ' : '4 Matches × 4 Teams'}</strong>
            <span style={{ fontSize: '11px', color: 'var(--color-muted)' }}>{isMr ? 'एकूण १६ संघ · प्रत्येक सामन्यातून टॉप २ पुढे' : '16 Teams total · Top 2 per match advance'}</span>
          </div>
          <span style={{ fontWeight: 800, color: 'var(--color-accent)', fontSize: '18px' }}>→</span>
          <div style={{ padding: '12px', borderRadius: '10px', border: '1.5px solid var(--color-accent)', backgroundColor: 'var(--color-paper-2)' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--color-accent)' }}>{isMr ? 'फेरी २ · उपांत्य' : 'ROUND 2 · SEMI-FINALS'}</div>
            <strong style={{ display: 'block', margin: '4px 0', fontSize: 'var(--text-sm)' }}>{isMr ? '२ सामने × ४ संघ' : '2 Matches × 4 Teams'}</strong>
            <span style={{ fontSize: '11px', color: 'var(--color-muted)' }}>{isMr ? '८ पात्र संघ · प्रत्येक सामन्यातून टॉप २ पुढे' : '8 Qualified · Top 2 per match advance'}</span>
          </div>
          <span style={{ fontWeight: 800, color: 'var(--color-ok)', fontSize: '18px' }}>→</span>
          <div style={{ padding: '12px', borderRadius: '10px', border: '1.5px solid var(--color-ok)', backgroundColor: 'var(--color-paper-2)' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--color-ok)' }}>{isMr ? 'फेरी ३ · महाअंतिम' : 'ROUND 3 · GRAND FINALE'}</div>
            <strong style={{ display: 'block', margin: '4px 0', fontSize: 'var(--text-sm)' }}>{isMr ? '१ अंतिम सामना × ४ संघ' : '1 Final Match × 4 Teams'}</strong>
            <span style={{ fontSize: '11px', color: 'var(--color-muted)' }}>{isMr ? 'अंतिम विजेते · पोडियम व प्रमाणपत्रे' : 'Champions · Final Podium & Certificates'}</span>
          </div>
        </div>
      </div>
    );
  }

  // VAULT_HANDOVER
  return (
    <div className="quiet-well" style={{ padding: '16px', gap: '10px' }}>
      <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-muted)' }}>
        {isMr ? 'घरून सभागृहापर्यंत सुरक्षित हस्तांतरण आणि अपडेट प्रवाह' : 'Home-to-Auditorium Handover & Safe Upgrade Flow'}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px' }}>
        {[
          { t: isMr ? '१. घरचा लॅपटॉप' : '1. Home Laptop', d: isMr ? 'स्पर्धा, प्रश्न व ब्रँडिंग तयार करा' : 'Build quiz, questions & branding' },
          { t: isMr ? '२. Vault एक्सपोर्ट' : '2. Export Vault', d: isMr ? 'एक .pmvault.zip फाईल सेव्ह करा' : 'Save single .pmvault.zip file' },
          { t: isMr ? '३. सभागृह संगणक' : '3. Auditorium PC', d: isMr ? 'Vault रिस्टोअर करा (ऑडिओ/लोगोसह)' : 'Restore Vault (DB + all media)' },
          { t: isMr ? '४. सुरक्षित अपडेट' : '4. Safe Upgrade', d: isMr ? 'नवीन आवृत्ती आधी ऑटो-बॅकअप घेते' : 'Auto pre-upgrade snapshot + migrate' },
        ].map((box, idx) => (
          <div key={idx} style={{ padding: '11px', borderRadius: '10px', border: '1px solid var(--color-rule-2)', backgroundColor: 'var(--color-paper-2)' }}>
            <strong style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-accent)', marginBottom: '4px' }}>{box.t}</strong>
            <span style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}>{box.d}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const UserManualView: React.FC<UserManualViewProps> = ({
  appLanguage,
  appVersion = '1.0.0',
  onNavigate,
}) => {
  const [lang, setLang] = useState<ManualLang>(appLanguage === 'mr' ? 'mr' : 'en');
  const [search, setSearch] = useState('');
  const [selectedArticleId, setSelectedArticleId] = useState<string>(USER_MANUAL_SECTIONS[0].articles[0].id);
  const [selectedHotkey, setSelectedHotkey] = useState<string>('Space');
  const [lightboxImg, setLightboxImg] = useState<{ src: string; caption: string } | null>(null);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleChecklist = (id: string) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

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
  const completedChecks = STAGE_CHECKLIST_ITEMS.filter((i) => checkedMap[i.id]).length;
  const activeKeyCard = HOTKEY_CARDS.find((h) => h.key === selectedHotkey) || HOTKEY_CARDS[0];

  const quickTasks = [
    {
      articleId: 'auditorium-hdmi-setup',
      tag: { en: 'HDMI + Audio', mr: 'HDMI व ऑडिओ' },
      title: { en: 'Connect Hall Projector', mr: 'सभागृह प्रोजेक्टर जोडा' },
      sub: { en: 'Extend mode, F11 & audio', mr: 'Extend, F11 आणि ऑडिओ' },
    },
    {
      articleId: 'timer-lock-and-scoring',
      tag: { en: 'Live Stage', mr: 'थेट संचालन' },
      title: { en: 'Run a Live Match', mr: 'थेट सामना चालवा' },
      sub: { en: '4-step safe scoring flow', mr: 'सुरक्षित ४-पायरी संचालन' },
    },
    {
      articleId: 'matches-and-brackets',
      tag: { en: '16 Teams', mr: '१६ संघ ब्रॅकेट' },
      title: { en: 'Build Multi-Match Bracket', mr: '१६ संघांचे सामने तयार करा' },
      sub: { en: 'Heats -> Semi-Finals -> Final', mr: 'प्राथमिक -> उपांत्य -> अंतिम' },
    },
    {
      articleId: 'database-vault-backup',
      tag: { en: 'SQLite Vault', mr: 'संपूर्ण बॅकअप' },
      title: { en: 'Backup / Move PC', mr: 'बॅकअप / दुसऱ्या PC वर न्या' },
      sub: { en: '1-click .pmvault.zip', mr: 'एका क्लिकमध्ये .pmvault.zip' },
    },
  ];

  return (
    <div className="section-container" style={{ maxWidth: '1340px' }}>
      {/* Editorial Header */}
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 700, letterSpacing: '-0.01em' }}>
            {isMr ? 'प्रश्नमंजुषा वापरकर्ता मार्गदर्शिका व सराव केंद्र' : 'PrashnaManjusha Interactive User Manual'}
          </h2>
          <div className="panel-subtext">
            {isMr
              ? `शिक्षक आणि स्पर्धा संचालकांसाठी सचित्र ऑफलाइन मार्गदर्शिका · आवृत्ती v${appVersion}`
              : `ASD-STE100 Simplified Technical English guide with visual flows, hotkey trainer & stage checklists · v${appVersion}`}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="segmented-group" role="group" aria-label="Manual Language">
            <button type="button" className={`segmented-btn ${lang === 'mr' ? 'active' : ''}`} onClick={() => setLang('mr')}>
              मराठी
            </button>
            <button type="button" className={`segmented-btn ${lang === 'en' ? 'active' : ''}`} onClick={() => setLang('en')}>
              English (STE)
            </button>
          </div>
          <button type="button" className="tool-btn accent" onClick={openPrintableCheatSheet}>
            {isMr ? '1-पान शॉर्टकट कार्ड प्रिंट करा' : 'Print 1-Page Stage Cheat Sheet'}
          </button>
        </div>
      </div>

      {/* Quick-Task Launcher Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 'var(--space-sm)' }}>
        {quickTasks.map((qt) => {
          const isCurrent = activeEntry.article.id === qt.articleId;
          return (
            <button
              key={qt.articleId}
              type="button"
              onClick={() => setSelectedArticleId(qt.articleId)}
              style={{
                textAlign: 'left',
                padding: '12px 14px',
                borderRadius: '10px',
                border: isCurrent ? '1.5px solid var(--color-accent)' : '1px solid var(--color-rule)',
                backgroundColor: isCurrent ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
              }}
            >
              <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-accent)' }}>
                {qt.tag[lang]}
              </span>
              <strong style={{ fontSize: 'var(--text-sm)', color: 'var(--color-ink)' }}>{qt.title[lang]}</strong>
              <span style={{ fontSize: '11px', color: 'var(--color-muted)' }}>{qt.sub[lang]}</span>
            </button>
          );
        })}
      </div>

      {/* 2-Column Manual Shell */}
      <div style={{ display: 'grid', gridTemplateColumns: '295px minmax(0, 1fr)', gap: 'var(--space-md)', alignItems: 'start' }}>
        {/* Left Navigation + Search + Readiness Pill */}
        <aside
          className="panel-card"
          style={{
            gap: 'var(--space-sm)',
            position: 'sticky',
            top: '12px',
            maxHeight: 'calc(100vh - 150px)',
            overflowY: 'auto',
          }}
        >
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isMr ? 'शोधा (/ दाबा) — उदा. HDMI, KBC, बॅकअप...' : 'Search (press /) — HDMI, KBC, Vault...'}
            aria-label="Search User Manual"
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 'var(--radius-pill)',
              border: '1px solid var(--color-rule-2)',
              backgroundColor: 'var(--color-paper-2)',
              color: 'var(--color-ink)',
              fontSize: 'var(--text-xs)',
            }}
          />
          <div
            className="quiet-well"
            style={{ padding: '8px 10px', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px' }}
          >
            <span>{isMr ? 'स्टेज पूर्वतयारी' : 'Stage Readiness'}</span>
            <span className={`status-pill ${completedChecks === STAGE_CHECKLIST_ITEMS.length ? 'ok' : 'cool'}`}>
              {completedChecks}/{STAGE_CHECKLIST_ITEMS.length}
            </span>
          </div>

          {filteredSections.length === 0 ? (
            <div className="quiet-well" style={{ fontSize: 'var(--text-xs)', textAlign: 'center' }}>
              {isMr ? 'कोणताही विषय सापडला नाही.' : 'No matching topics found.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredSections.map((sec) => (
                <div key={sec.id} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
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

        {/* Right Editorial Article Reader */}
        <article className="panel-card" style={{ gap: '18px', padding: '26px 32px' }}>
          {/* Article Meta & Deep-Link Action */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className="status-pill cool">
                {activeEntry.section.icon} · {activeEntry.section.title[lang]}
              </span>
              <span className="status-pill">
                {isMr ? 'मराठी' : 'ASD-STE100 STE'}
              </span>
              {activeEntry.article.estimatedMin && (
                <span style={{ fontSize: '11px', color: 'var(--color-muted)' }}>
                  ~{activeEntry.article.estimatedMin} {isMr ? 'मिनिट वाचन' : 'min read'}
                </span>
              )}
            </div>
            {activeEntry.article.appTab && onNavigate && (
              <button
                type="button"
                className="tool-btn accent"
                onClick={() => onNavigate(activeEntry.article.appTab!)}
              >
                {activeEntry.article.appTabLabel?.[lang] || (isMr ? 'ही स्क्रीन उघडा' : 'Open This Screen')} →
              </button>
            )}
          </div>

          {/* Editorial Title & Summary */}
          <div style={{ maxWidth: '72ch' }}>
            <h3 style={{ fontSize: '1.55rem', fontWeight: 700, margin: '0 0 8px 0', color: 'var(--color-ink)', lineHeight: 1.28 }}>
              {activeEntry.article.title[lang]}
            </h3>
            <p style={{ margin: 0, fontSize: '0.96rem', lineHeight: 1.65, color: 'var(--color-ink-2)' }}>
              {activeEntry.article.summary[lang]}
            </p>
          </div>

          {/* Native Interactive Visual Flow Diagram */}
          {activeEntry.article.diagramId && (
            <ManualVisualDiagram diagramId={activeEntry.article.diagramId} lang={lang} />
          )}

          {/* Embedded Real App Screenshot + Numbered Zone Annotations */}
          {activeEntry.article.screenshot && (
            <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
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
                  maxHeight: '430px',
                  objectFit: 'contain',
                  borderRadius: '10px',
                  border: '1px solid var(--color-rule-2)',
                  backgroundColor: 'var(--color-paper-3)',
                  cursor: 'zoom-in',
                }}
              />
              <figcaption style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)', textAlign: 'center' }}>
                {activeEntry.article.screenshot.caption[lang]}{' '}
                <span style={{ opacity: 0.75 }}>({isMr ? 'झूम करण्यासाठी क्लिक करा' : 'Click image to zoom'})</span>
              </figcaption>
              {activeEntry.article.screenshot.annotations && activeEntry.article.screenshot.annotations.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                  {activeEntry.article.screenshot.annotations.map((ann) => (
                    <span
                      key={ann.num}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 10px',
                        borderRadius: '999px',
                        border: '1px solid var(--color-rule)',
                        backgroundColor: 'var(--color-paper-3)',
                        fontSize: '11px',
                        color: 'var(--color-ink-2)',
                      }}
                    >
                      <strong
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--color-accent)',
                          color: 'var(--color-accent-ink)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '10px',
                        }}
                      >
                        {ann.num}
                      </strong>
                      {ann.label[lang]}
                    </span>
                  ))}
                </div>
              )}
            </figure>
          )}

          {/* Interactive Tactile Hotkey Trainer */}
          {activeEntry.article.interactiveWidget === 'HOTKEY_TRAINER' && (
            <div className="quiet-well" style={{ padding: '16px', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-muted)' }}>
                  {isMr ? 'इंटरॲक्टिव्ह कीबोर्ड सराव (कोणत्याही कीवर क्लिक करा)' : 'Interactive Keycap Trainer (Click Any Key)'}
                </span>
                <button type="button" className="tool-btn" onClick={openPrintableCheatSheet}>
                  {isMr ? 'A4 डेस्क कार्ड प्रिंट करा' : 'Print A4 Desk Card'}
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {HOTKEY_CARDS.map((h) => {
                  const active = h.key === activeKeyCard.key;
                  return (
                    <button
                      key={h.key}
                      type="button"
                      onClick={() => setSelectedHotkey(h.key)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: '8px',
                        border: active ? '2px solid var(--color-accent)' : '1px solid var(--color-rule-2)',
                        borderBottomWidth: active ? '3px' : '3px',
                        backgroundColor: active ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                        color: 'var(--color-ink)',
                        fontFamily: 'var(--font-outlier)',
                        fontWeight: 800,
                        fontSize: '13px',
                        cursor: 'pointer',
                      }}
                    >
                      {h.key}
                    </button>
                  );
                })}
              </div>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-accent)',
                  backgroundColor: 'var(--color-paper-2)',
                }}
              >
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--color-ink)', marginBottom: '4px' }}>
                  [{activeKeyCard.key}] — {activeKeyCard.title[lang]}
                </div>
                <div style={{ fontSize: 'var(--text-xs)', lineHeight: 1.55, color: 'var(--color-ink-2)' }}>
                  {activeKeyCard.desc[lang]}
                </div>
              </div>
            </div>
          )}

          {/* Interactive Pre-Event Readiness Checklist */}
          {activeEntry.article.interactiveWidget === 'STAGE_CHECKLIST' && (
            <div className="quiet-well" style={{ padding: '16px', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--color-ink)' }}>
                  {isMr ? `इंटरॲक्टिव्ह पूर्वतयारी यादी (${completedChecks}/${STAGE_CHECKLIST_ITEMS.length} पूर्ण)` : `Interactive 10-Minute Stage Readiness Checklist (${completedChecks}/${STAGE_CHECKLIST_ITEMS.length} Ready)`}
                </strong>
                {completedChecks > 0 && (
                  <button
                    type="button"
                    className="tool-btn"
                    style={{ padding: '3px 8px', fontSize: '11px' }}
                    onClick={() => {
                      setCheckedMap({});
                      try {
                        localStorage.removeItem(CHECKLIST_STORAGE_KEY);
                      } catch {
                        // ignore
                      }
                    }}
                  >
                    {isMr ? 'रीसेट' : 'Reset'}
                  </button>
                )}
              </div>
              <div style={{ height: '6px', borderRadius: '999px', backgroundColor: 'var(--color-rule)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.round((completedChecks / STAGE_CHECKLIST_ITEMS.length) * 100)}%`,
                    backgroundColor: completedChecks === STAGE_CHECKLIST_ITEMS.length ? 'var(--color-ok)' : 'var(--color-accent)',
                    transition: 'width 200ms ease',
                  }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {STAGE_CHECKLIST_ITEMS.map((item) => (
                  <label
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: 'var(--text-xs)',
                      color: checkedMap[item.id] ? 'var(--color-muted)' : 'var(--color-ink)',
                      textDecoration: checkedMap[item.id] ? 'line-through' : 'none',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checkedMap[item.id])}
                      onChange={() => toggleChecklist(item.id)}
                    />
                    <span>{isMr ? item.mr : item.en}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Numbered Procedure Steps */}
          {activeEntry.article.steps?.[lang]?.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '72ch' }}>
              <h4 style={{ margin: 0, fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--color-ink)' }}>
                {isMr ? 'पायऱ्या' : 'Step-by-Step Procedure'}
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {activeEntry.article.steps[lang].map((step, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--color-paper-3)',
                      border: '1px solid var(--color-rule)',
                    }}
                  >
                    <span
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--color-accent-soft)',
                        border: '1px solid var(--color-accent)',
                        color: 'var(--color-ink)',
                        fontSize: '11px',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '1px',
                      }}
                    >
                      {i + 1}
                    </span>
                    <span style={{ fontSize: 'var(--text-sm)', lineHeight: 1.55, color: 'var(--color-ink)' }}>
                      {step}
                    </span>
                  </div>
                ))}
              </div>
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
                          padding: '10px 12px',
                          borderBottom: '1.5px solid var(--color-rule-2)',
                          backgroundColor: 'var(--color-paper-3)',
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
                            padding: '10px 12px',
                            borderBottom: '1px solid var(--color-rule)',
                            color: cIdx === 0 ? 'var(--color-ink)' : 'var(--color-ink-2)',
                            fontWeight: cIdx === 0 ? 700 : 400,
                            lineHeight: 1.55,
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
                padding: '14px 16px',
                borderRadius: '10px',
                borderLeft: `4px solid ${
                  activeEntry.article.callout.kind === 'warning'
                    ? 'var(--color-warn)'
                    : activeEntry.article.callout.kind === 'tip'
                    ? 'var(--color-ok)'
                    : 'var(--color-cool)'
                }`,
                backgroundColor: 'var(--color-paper-3)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--color-ink)' }}>
                {activeEntry.article.callout.title[lang]}
              </strong>
              <span style={{ fontSize: 'var(--text-xs)', lineHeight: 1.6, color: 'var(--color-ink-2)' }}>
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
            backgroundColor: 'rgba(10, 12, 18, 0.88)',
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
