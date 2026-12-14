import React, { useState } from 'react';
import type { LanguageCode } from '@quiz/contracts';
import { ModalDialog } from '@quiz/ui-kit';

export interface TeacherTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
  language?: LanguageCode;
}

type GuideRole = 'CONDUCTOR' | 'SETTER';

interface VisualTourStep {
  tab: string;
  screenshot: string;
  badge: { en: string; mr: string };
  title: { en: string; mr: string };
  summary: { en: string; mr: string };
  steps: { en: string[]; mr: string[] };
  hotkeys?: string[];
}

const TOUR_BY_ROLE: Record<GuideRole, VisualTourStep[]> = {
  CONDUCTOR: [
    {
      tab: 'FULL_PROJECTOR',
      screenshot: 'audience-projector.png',
      badge: { en: '1. Projector & Audio', mr: '१. प्रोजेक्टर व ऑडिओ' },
      title: { en: 'Connect Hall Projector (HDMI Extend)', mr: 'सभागृह प्रोजेक्टर जोडा (HDMI Extend)' },
      summary: {
        en: 'Keep controls private on your laptop. Show the clean 16:9 KBC stage on the auditorium screen.',
        mr: 'लॅपटॉपवर नियंत्रणे गुप्त ठेवा आणि सभागृहाच्या स्क्रीनवर स्वच्छ 16:9 KBC स्टेज दाखवा.',
      },
      steps: {
        en: [
          'Press Win + P and choose Extend.',
          'Open Audience Projector in a second Chrome tab and drag it to the hall monitor.',
          'Press F11 for fullscreen and click once on that screen to unlock audio.',
        ],
        mr: [
          'Win + P दाबा आणि Extend निवडा.',
          'दुसऱ्या Chrome टॅबमध्ये Audience Projector उघडून तो प्रोजेक्टर स्क्रीनवर ओढा.',
          'फुलस्क्रीनसाठी F11 दाबा आणि आवाज सुरू होण्यासाठी स्क्रीनवर एकदा क्लिक करा.',
        ],
      },
      hotkeys: ['Win+P', 'F11'],
    },
    {
      tab: 'LIVE_CONDUCTOR',
      screenshot: 'live-conductor.png',
      badge: { en: '2. Live 4-Step Rhythm', mr: '२. थेट ४-पायरी संचालन' },
      title: { en: 'Conduct Every Question Safely', mr: 'प्रत्येक प्रश्न सुरक्षितपणे चालवा' },
      summary: {
        en: 'Follow one calm rhythm on stage so no accidental clicks or wrong buzzers ever happen.',
        mr: 'चुकून क्लिक किंवा चुकीचा बझर टाळण्यासाठी स्टेजवर सोप्या ४ पायऱ्या वापरा.',
      },
      steps: {
        en: [
          'Read the question aloud (answering stays safely locked until timer starts).',
          'Press Space to start the countdown timer.',
          'Select Option A–D, press L to Lock (pauses timer), then press R to Reveal & Score.',
          'Press Ctrl+Z anytime to unlock a locked option or undo the last score.',
        ],
        mr: [
          'प्रश्न मोठ्याने वाचा (वेळ सुरू होईपर्यंत पर्याय सुरक्षितपणे बंद राहतात).',
          'टायमर सुरू करण्यासाठी Space दाबा.',
          'पर्याय A–D निवडा, L दाबून लॉक करा (वेळ थांबते), नंतर R दाबून उत्तर व गुण जाहीर करा.',
          'चुकीचा लॉक काढण्यासाठी किंवा गुण पूर्ववत करण्यासाठी केव्हाही Ctrl+Z दाबा.',
        ],
      },
      hotkeys: ['Space', '1–4', 'L', 'R', 'P', 'Ctrl+Z'],
    },
    {
      tab: 'WRAPPED',
      screenshot: 'quiz-wrapped.png',
      badge: { en: '3. Wrapped & Reports', mr: '३. रॅप्ड व अहवाल' },
      title: { en: 'Share Posters, Reports, and Certificates', mr: 'पोस्टर्स, अहवाल आणि प्रमाणपत्रे द्या' },
      summary: {
        en: 'After the finale, generate official committee reports, A4 certificates, and WhatsApp-ready Quiz Wrapped posters.',
        mr: 'समारोपानंतर शाळा समितीसाठी अधिकृत अहवाल, प्रमाणपत्रे आणि WhatsApp साठी Wrapped पोस्टर्स तयार करा.',
      },
      steps: {
        en: [
          'Set the quiz status to Completed to lock final scores.',
          'Open Committee Reports for A4 PDF summary + SHA-256 verified audit trail.',
          'Open Quiz Wrapped to download team & student souvenir PNGs in bulk.',
        ],
        mr: [
          'अंतिम गुण सुरक्षित करण्यासाठी स्पर्धेची स्थिती Completed करा.',
          'Committee Reports मधून A4 PDF सारांश व ऑडिट अहवाल प्रिंट करा.',
          'Quiz Wrapped मधून सर्व संघ व विद्यार्थ्यांचे स्मृतिचिन्ह पोस्टर्स ZIP मध्ये डाउनलोड करा.',
        ],
      },
    },
  ],
  SETTER: [
    {
      tab: 'QUIZZES',
      screenshot: 'quiz-builder.png',
      badge: { en: '1. Quiz & Brackets', mr: '१. स्पर्धा व सामने' },
      title: { en: 'Build Your Quiz, Rounds, and Branding', mr: 'स्पर्धा, फेऱ्या आणि शाळेचे ब्रँडिंग सेट करा' },
      summary: {
        en: 'Create multi-round competitions with 4-team heats, school emblem, president tribute, and KBC audio.',
        mr: 'अनेक फेऱ्या, ४ संघांचे सामने, शाळेचा लोगो, माजी अध्यक्ष फोटो आणि KBC ऑडिओसह स्पर्धा तयार करा.',
      },
      steps: {
        en: [
          'Click + New Quiz and choose total team slots (for example, 16).',
          'Upload School Emblem & President Tribute portrait in tab 1.',
          'Configure Rounds, Matches, and advancement rules in tab 2.',
        ],
        mr: [
          '+ New Quiz वर क्लिक करून एकूण संघ स्लॉट्स (उदा. १६) निवडा.',
          'टॅब १ मध्ये शाळेचा लोगो आणि माजी अध्यक्षांचा फोटो अपलोड करा.',
          'टॅब २ मध्ये फेऱ्या, सामने आणि पुढे जाण्याचे नियम ठरवा.',
        ],
      },
    },
    {
      tab: 'QUESTION_STUDIO',
      screenshot: 'question-studio.png',
      badge: { en: '2. Questions & Excel', mr: '२. प्रश्न व Excel' },
      title: { en: 'Author or Import Questions Without Duplicates', mr: 'नक्कल न होता प्रश्न तयार किंवा आयात करा' },
      summary: {
        en: 'Manage Marathi, Hindi, and English questions with full version history and Excel bulk import.',
        mr: 'मराठी, हिंदी व इंग्रजी प्रश्न आवृत्ती इतिहासासह जपा किंवा Excel मधून एकत्र आयात करा.',
      },
      steps: {
        en: [
          'Filter by Subject, Difficulty, or Format in Question Studio.',
          'Add optional "Did You Know?" facts to display on the projector after Reveal.',
          'Use Import & Export to bulk-import Excel sheets with duplicate checks.',
        ],
        mr: [
          'Question Studio मध्ये विषय, काठिण्य किंवा प्रकारानुसार प्रश्न निवडा.',
          'उत्तरानंतर प्रोजेक्टरवर दाखवण्यासाठी "अधिक माहिती" (Did You Know) जोडा.',
          'Import & Export मधून Excel फाईलमधील प्रश्न डुप्लिकेट तपासणीसह आयात करा.',
        ],
      },
    },
    {
      tab: 'TEAMS',
      screenshot: 'teams-hub.png',
      badge: { en: '3. Teams & POCs', mr: '३. संघ व संपर्क' },
      title: { en: 'Register Schools, POCs, and Map Fixtures', mr: 'शाळा, शिक्षक संपर्क नोंदवा व स्लॉट मॅप करा' },
      summary: {
        en: 'Keep student rosters and teacher mobile numbers organized. Map schools to Team A..P on event morning.',
        mr: 'विद्यार्थी यादी व शिक्षक मोबाईल क्रमांक जतन करा आणि स्पर्धेच्या दिवशी Team A..P मध्ये मॅप करा.',
      },
      steps: {
        en: [
          'Register teams once in Teams & POCs and reuse across future quizzes.',
          'Map real school teams to Team A..P in Quizzes & Builder -> tab 4.',
        ],
        mr: [
          'Teams & POCs मध्ये संघ एकदा नोंदवा आणि पुढील कोणत्याही स्पर्धेत वापरा.',
          'Quizzes & Builder मधील टॅब ४ मध्ये खरे संघ Team A..P स्लॉटला जोडा.',
        ],
      },
    },
    {
      tab: 'IMPORT_BACKUP',
      screenshot: 'import-export-vault.png',
      badge: { en: '4. Vault Handover', mr: '४. बॅकअप हस्तांतरण' },
      title: { en: 'Move Everything Safely to the Auditorium PC', mr: 'सर्व डेटा सुरक्षितपणे सभागृह संगणकावर न्या' },
      summary: {
        en: 'Export one .pmvault.zip file containing your entire SQLite database plus all logos, photos, and audio.',
        mr: 'संपूर्ण SQLite डेटाबेस आणि सर्व लोगो, फोटो व ऑडिओ असलेली एकच .pmvault.zip फाईल सेव्ह करा.',
      },
      steps: {
        en: [
          'Open Import & Export -> Database Vault (SQLite).',
          'Click Download Complete Vault (.pmvault.zip) and copy it to a USB drive.',
          'Restore that single file on the auditorium computer — 100% ready offline.',
        ],
        mr: [
          'Import & Export -> Database Vault (SQLite) उघडा.',
          'Download Complete Vault (.pmvault.zip) वर क्लिक करून पेन-ड्राईव्हमध्ये घ्या.',
          'सभागृहातील संगणकावर ही फाईल रिस्टोअर करा — ऑफलाइन स्पर्धेसाठी १००% तयार.',
        ],
      },
    },
  ],
};

export const TeacherTutorialModal: React.FC<TeacherTutorialModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  language = 'en',
}) => {
  const [guideLang, setGuideLang] = useState<'en' | 'mr'>(language === 'mr' ? 'mr' : 'en');
  const [role, setRole] = useState<GuideRole>('CONDUCTOR');
  const [stepIdx, setStepIdx] = useState(0);

  const steps = TOUR_BY_ROLE[role];
  const safeIdx = Math.min(stepIdx, steps.length - 1);
  const step = steps[safeIdx];
  const isMr = guideLang === 'mr';

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title={isMr ? 'शिक्षक व संचालक झटपट मार्गदर्शक' : 'Teacher & Conductor Quick-Start Studio'}
      headerMeta={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div className="segmented-group" role="group" aria-label="Guide Language">
            <button
              type="button"
              className={`segmented-btn ${guideLang === 'mr' ? 'active' : ''}`}
              onClick={() => setGuideLang('mr')}
              style={{ padding: '3px 8px', fontSize: '11px' }}
            >
              मराठी
            </button>
            <button
              type="button"
              className={`segmented-btn ${guideLang === 'en' ? 'active' : ''}`}
              onClick={() => setGuideLang('en')}
              style={{ padding: '3px 8px', fontSize: '11px' }}
            >
              English
            </button>
          </div>
          <span className="status-pill cool">
            {isMr ? `पायरी ${safeIdx + 1} / ${steps.length}` : `Step ${safeIdx + 1} of ${steps.length}`}
          </span>
        </div>
      }
      footer={
        <>
          <button
            type="button"
            className="tool-btn"
            onClick={() => {
              onNavigate('USER_MANUAL');
              onClose();
            }}
          >
            {isMr ? 'संपूर्ण मार्गदर्शिका उघडा' : 'Open Full User Manual'}
          </button>
          <div style={{ flex: 1 }} />
          <button
            type="button"
            className="tool-btn"
            disabled={safeIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          >
            ← {isMr ? 'मागे' : 'Back'}
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={() => {
              onNavigate(step.tab);
              onClose();
            }}
          >
            {isMr ? 'ही स्क्रीन उघडा →' : 'Open Screen →'}
          </button>
          {safeIdx < steps.length - 1 ? (
            <button
              type="button"
              className="tool-btn accent"
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
            >
              {isMr ? 'पुढील पायरी →' : 'Next Step →'}
            </button>
          ) : (
            <button type="button" className="tool-btn accent" onClick={onClose}>
              {isMr ? 'पूर्ण झाले ✓' : 'Ready for Stage ✓'}
            </button>
          )}
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 'min(820px, 84vw)' }}>
        {/* Role Path Selector + Step Pills */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div className="segmented-group" role="tablist" aria-label="Choose Your Role">
            <button
              type="button"
              className={`segmented-btn ${role === 'CONDUCTOR' ? 'active' : ''}`}
              onClick={() => {
                setRole('CONDUCTOR');
                setStepIdx(0);
              }}
            >
              {isMr ? 'स्पर्धा संचालक (कार्यक्रम दिवस)' : 'Stage Conductor (Event Day)'}
            </button>
            <button
              type="button"
              className={`segmented-btn ${role === 'SETTER' ? 'active' : ''}`}
              onClick={() => {
                setRole('SETTER');
                setStepIdx(0);
              }}
            >
              {isMr ? 'प्रश्नसंच तयार करणारे (पूर्वतयारी)' : 'Quiz Setter (Before Event)'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {steps.map((s, idx) => (
              <button
                key={idx}
                type="button"
                className={`tool-btn ${idx === safeIdx ? 'accent' : ''}`}
                style={{ padding: '4px 10px', fontSize: '11px' }}
                onClick={() => setStepIdx(idx)}
              >
                {s.badge[guideLang]}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Split Body: Left = STE Steps & Hotkeys, Right = Real Screenshot */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: '16px', alignItems: 'stretch' }}>
          <div className="quiet-well" style={{ padding: '16px', gap: '10px', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-ink)' }}>
                {step.title[guideLang]}
              </h3>
              <p style={{ margin: 0, fontSize: 'var(--text-xs)', lineHeight: 1.55, color: 'var(--color-ink-2)' }}>
                {step.summary[guideLang]}
              </p>
              <ol style={{ margin: '4px 0 0 0', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: 'var(--text-xs)', lineHeight: 1.5, color: 'var(--color-ink)' }}>
                {step.steps[guideLang].map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>
            </div>
            {step.hotkeys && step.hotkeys.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid var(--color-rule)' }}>
                <span style={{ fontSize: '11px', color: 'var(--color-muted)', fontWeight: 600 }}>
                  {isMr ? 'कीज:' : 'Keys:'}
                </span>
                {step.hotkeys.map((k) => (
                  <kbd
                    key={k}
                    style={{
                      padding: '2px 7px',
                      borderRadius: '5px',
                      border: '1px solid var(--color-accent)',
                      backgroundColor: 'var(--color-surface)',
                      color: 'var(--color-ink)',
                      fontFamily: 'var(--font-outlier)',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            )}
          </div>

          <div
            style={{
              borderRadius: '10px',
              border: '1px solid var(--color-rule-strong)',
              backgroundColor: 'var(--color-surface-subtle)',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px',
            }}
          >
            <img
              src={`/assets/manual/${step.screenshot}`}
              alt={step.title[guideLang]}
              style={{ width: '100%', height: 'auto', maxHeight: '300px', objectFit: 'contain', borderRadius: '6px' }}
            />
          </div>
        </div>
      </div>
    </ModalDialog>
  );
};
