export type ManualLang = 'en' | 'mr';

export interface BilingualStr {
  en: string;
  mr: string;
}

export interface ManualCallout {
  kind: 'tip' | 'warning' | 'note';
  title: BilingualStr;
  text: BilingualStr;
}

export interface ManualTable {
  headers: { en: string[]; mr: string[] };
  rows: Array<{ en: string[]; mr: string[] }>;
}

export type ManualDiagramId = 'HDMI_SETUP' | 'LIVE_RHYTHM' | 'BRACKET_16' | 'VAULT_HANDOVER';
export type ManualInteractiveWidget = 'HOTKEY_TRAINER' | 'STAGE_CHECKLIST';

export interface ManualScreenshot {
  filename: string; // e.g. 'live-conductor.png' -> /assets/manual/... in app, assets/images/... in Jekyll docs
  caption: BilingualStr;
  annotations?: Array<{ num: string; label: BilingualStr }>;
}

export interface ManualArticle {
  id: string;
  slug: string;
  title: BilingualStr;
  summary: BilingualStr;
  estimatedMin?: number;
  appTab?: string;
  appTabLabel?: BilingualStr;
  diagramId?: ManualDiagramId;
  interactiveWidget?: ManualInteractiveWidget;
  steps?: { en: string[]; mr: string[] };
  bullets?: { en: string[]; mr: string[] };
  callout?: ManualCallout;
  screenshot?: ManualScreenshot;
  mermaid?: string;
  table?: ManualTable;
  keywords: string[];
}

export interface ManualSection {
  id: string;
  order: number;
  slug: string;
  icon: string;
  title: BilingualStr;
  subtitle: BilingualStr;
  articles: ManualArticle[];
}

/**
 * Shared Bilingual User Manual Content
 * - English strictly follows ASD-STE100 Simplified Technical English (STE):
 *   short active sentences, imperative procedure steps, simple unambiguous words.
 * - Marathi uses natural, easy-to-read school-teacher terminology.
 *
 * Powers BOTH:
 * 1) In-App User Manual View (#USER_MANUAL)
 * 2) Jekyll `just-the-docs` Documentation Site (/docs/) via `scripts/build-docs.mjs`
 */
export const USER_MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'getting-started',
    order: 1,
    slug: '01-getting-started',
    icon: '01',
    title: { en: 'Getting Started', mr: 'सुरुवात करा' },
    subtitle: {
      en: 'Launch the app, connect the projector, and check readiness.',
      mr: 'ॲप सुरू करा, प्रोजेक्टर जोडा आणि पूर्वतयारी तपासा.',
    },
    articles: [
      {
        id: 'install-and-launch',
        slug: 'install-and-launch',
        title: { en: 'Launch, Upgrades, and Safe Data', mr: 'सुरुवात, अपडेट आणि सुरक्षित डेटा' },
        summary: {
          en: 'Start PrashnaManjusha with one click. No extra software installation is necessary.',
          mr: 'एका क्लिकमध्ये प्रश्नमंजुषा सुरू करा. कोणतेही अतिरिक्त सॉफ्टवेअर लागणार नाही.',
        },
        steps: {
          en: [
            'Make sure Google Chrome is installed on the computer.',
            'Open the PrashnaManjusha folder.',
            'Double-click PrashnaManjusha.vbs (Windows), PrashnaManjusha.app (macOS), or PrashnaManjusha.sh (Linux).',
            'Wait 2 seconds. Google Chrome opens automatically to the Live Conductor screen.',
            'To upgrade later, extract the new version folder and launch it. Your saved quizzes and logos stay safe.',
          ],
          mr: [
            'संगणकावर Google Chrome इन्स्टॉल असल्याची खात्री करा.',
            'PrashnaManjusha फोल्डर उघडा.',
            'PrashnaManjusha.vbs (Windows), PrashnaManjusha.app (macOS), किंवा PrashnaManjusha.sh (Linux) वर डबल-क्लिक करा.',
            '२ सेकंद थांबा. Google Chrome आपोआप Live Conductor स्क्रीनसह उघडेल.',
            'नवीन आवृत्ती आल्यास ती थेट सुरू करा. तुमच्या जुन्या स्पर्धा, प्रश्न आणि लोगो पूर्णपणे सुरक्षित राहतात.',
          ],
        },
        callout: {
          kind: 'tip',
          title: { en: 'USB Portable Mode', mr: 'पेन-ड्राईव्ह (USB) पोर्टेबल मोड' },
          text: {
            en: 'Create an empty file named portable.mode in the app folder to save all data directly on a USB drive.',
            mr: 'अ‍ॅप फोल्डरमध्ये portable.mode नावाची रिकामी फाईल ठेवल्यास सर्व डेटा थेट पेन-ड्राईव्हमध्ये सेव्ह होतो.',
          },
        },
        keywords: ['install', 'launch', 'upgrade', 'chrome', 'usb', 'portable', 'data'],
      },
      {
        id: 'auditorium-hdmi-setup',
        slug: 'auditorium-hdmi-setup',
        title: { en: 'Auditorium HDMI and Audio Setup', mr: 'सभागृह HDMI आणि ऑडिओ सेटअप' },
        summary: {
          en: 'Show the Audience Projector on the hall screen while you control the quiz privately on your laptop.',
          mr: 'लॅपटॉपवर स्पर्धा खाजगीरित्या नियंत्रित करा आणि सभागृहाच्या स्क्रीनवर प्रेक्षक दृश्य दाखवा.',
        },
        estimatedMin: 2,
        appTab: 'FULL_PROJECTOR',
        appTabLabel: { en: 'Open Audience Projector', mr: 'प्रेक्षक प्रोजेक्टर उघडा' },
        diagramId: 'HDMI_SETUP',
        interactiveWidget: 'STAGE_CHECKLIST',
        mermaid: `flowchart LR
  L["Conductor Laptop\n#LIVE_CONDUCTOR\n(Private Answer Key)"] ==>|"HDMI · Extend Mode"| P["Hall Projector / TV\n#FULL_PROJECTOR (F11)\n(KBC Stage + Audio)"]
  L -.->|"Local Wi-Fi (Optional)"| B["Team Buzzer Phones\n/#BUZZER"]`,
        steps: {
          en: [
            'Connect the auditorium projector or TV to your laptop with an HDMI cable.',
            'Set your display mode to Extend (Windows key + P, then select Extend).',
            'In the left menu, click Audience Projector to open the audience screen.',
            'Open a second Chrome tab at the same address ending with #FULL_PROJECTOR.',
            'Drag that second Chrome tab to the projector monitor and press F11 for fullscreen.',
            'Click once on the projector screen to unlock browser audio.',
          ],
          mr: [
            'HDMI केबलने सभागृहाचा प्रोजेक्टर किंवा टीव्ही लॅपटॉपला जोडा.',
            'डिस्प्ले मोड Extend वर ठेवा (Windows + P दाबून Extend निवडा).',
            'डाव्या मेनूमधून Audience Projector उघडा किंवा दुसऱ्या Chrome टॅबमध्ये #FULL_PROJECTOR उघडा.',
            'दुसरी Chrome टॅब प्रोजेक्टरच्या स्क्रीनवर ओढा आणि फुलस्क्रीनसाठी F11 दाबा.',
            'ब्राउझरचा आवाज सुरू होण्यासाठी प्रोजेक्टर स्क्रीनवर एकदा क्लिक करा.',
          ],
        },
        screenshot: {
          filename: 'audience-projector.png',
          caption: {
            en: 'Audience Projector Stage with KBC theme, school emblem, and timer.',
            mr: 'KBC थीम, शाळेचे बोधचिन्ह आणि टायमरसह प्रेक्षक प्रोजेक्टर स्क्रीन.',
          },
          annotations: [
            { num: '1', label: { en: 'School Emblem & Round Header', mr: 'शाळेचे बोधचिन्ह व फेरी शीर्षक' } },
            { num: '2', label: { en: 'Active Team & Circular Countdown', mr: 'चालू संघ व गोलाकार टायमर' } },
            { num: '3', label: { en: 'President Tribute Portrait', mr: 'माजी अध्यक्ष आदरांजली फोटो' } },
            { num: '4', label: { en: 'Depleting LED Bar & KBC Options', mr: 'LED प्रगती पट्टी व KBC पर्याय' } },
          ],
        },
        callout: {
          kind: 'warning',
          title: { en: 'Avoid Duplicate Audio', mr: 'दुहेरी आवाज टाळा' },
          text: {
            en: 'The app routes clock ticks and sound effects to the Audience Projector tab automatically so the two tabs do not echo.',
            mr: 'टायमरची टिक-टिक आणि ध्वनी फक्त प्रेक्षक टॅबवर वाजतात, त्यामुळे दोन्ही टॅबमधून दुहेरी आवाज येत नाही.',
          },
        },
        keywords: ['hdmi', 'projector', 'fullscreen', 'f11', 'audio', 'extend', 'display'],
      },
      {
        id: 'language-and-preflight',
        slug: 'language-and-preflight',
        title: { en: 'Language Switch and Pre-Flight Check', mr: 'भाषा निवड आणि पूर्व-तपासणी' },
        summary: {
          en: 'Switch between Marathi, Hindi, and English at any time. Run Pre-Flight Check 10 minutes before the event.',
          mr: 'केव्हाही मराठी, हिंदी किंवा इंग्रजी भाषा बदला. कार्यक्रमापूर्वी १० मिनिटे Pre-Flight Check तपासा.',
        },
        estimatedMin: 1,
        appTab: 'PRE_FLIGHT',
        appTabLabel: { en: 'Open Pre-Flight Check', mr: 'Pre-Flight Check उघडा' },
        interactiveWidget: 'STAGE_CHECKLIST',
        steps: {
          en: [
            'Click मराठी, हिं, or En in the top-right bar to change the display language immediately.',
            'Click Pre-Flight Check in the left menu before the quiz starts.',
            'Verify that all checks show green: Questions, Teams, Media Assets, Audio, and Projector Sync.',
            'Fix any amber warning before you set the quiz status to Live.',
          ],
          mr: [
            'वरच्या उजव्या बाजूला मराठी, हिं, किंवा En वर क्लिक करून तात्काळ भाषा बदला.',
            'स्पर्धा सुरू होण्यापूर्वी डाव्या मेनूमधून Pre-Flight Check उघडा.',
            'प्रश्न, संघ, मीडिया फाईल्स, ऑडिओ आणि प्रोजेक्टर सिंक सर्व हिरव्या चिन्हात असल्याची खात्री करा.',
            'कोणताही इशारा असल्यास तो दुरुस्त करा आणि नंतरच स्पर्धा Live करा.',
          ],
        },
        keywords: ['language', 'marathi', 'hindi', 'english', 'preflight', 'checklist'],
      },
    ],
  },
  {
    id: 'questions',
    order: 2,
    slug: '02-managing-questions',
    icon: '02',
    title: { en: 'Managing Questions', mr: 'प्रश्न व्यवस्थापन' },
    subtitle: {
      en: 'Create, search, filter, version, and import questions from Excel.',
      mr: 'प्रश्न तयार करा, शोधा, आवृत्त्या जपा आणि Excel मधून आयात करा.',
    },
    articles: [
      {
        id: 'question-studio',
        slug: 'question-studio',
        title: { en: 'Use the Question Studio', mr: 'प्रश्न स्टुडिओ कसा वापरावा' },
        summary: {
          en: 'Store all school questions in one searchable library. Assign questions to any quiz or round.',
          mr: 'शाळेचे सर्व प्रश्न एकाच प्रश्नसंचात ठेवा आणि कोणत्याही स्पर्धेला किंवा फेरीला जोडा.',
        },
        estimatedMin: 2,
        appTab: 'QUESTION_STUDIO',
        appTabLabel: { en: 'Open Question Studio', mr: 'प्रश्न स्टुडिओ उघडा' },
        steps: {
          en: [
            'Open Question Studio from the left menu.',
            'Use the search box and filters (Subject, Difficulty, Format, Quiz) to find questions quickly.',
            'Click + New Question to create a question in Marathi, Hindi, and English.',
            'Click any question row to edit its prompt, options, timer, or answer key immediately.',
            'Select multiple checkboxes and use Bulk Assign to add questions to a round in one step.',
          ],
          mr: [
            'डाव्या मेनूमधून Question Studio उघडा.',
            'विषय, काठिण्य पातळी, प्रकार किंवा स्पर्धेनुसार प्रश्न शोधण्यासाठी फिल्टर वापरा.',
            'नवीन प्रश्न तयार करण्यासाठी + New Question वर क्लिक करा.',
            'कोणत्याही प्रश्नावर क्लिक करून मजकूर, पर्याय, वेळ किंवा अचूक उत्तर त्वरित बदला.',
            'अनेक प्रश्न निवडून Bulk Assign द्वारे एकाच वेळी फेरीमध्ये जोडा.',
          ],
        },
        screenshot: {
          filename: 'question-studio.png',
          caption: {
            en: 'Unified Question Studio with subject filters, quick edit, and version history.',
            mr: 'विषय फिल्टर, त्वरित संपादन आणि आवृत्ती इतिहासासह प्रश्न स्टुडिओ.',
          },
          annotations: [
            { num: '1', label: { en: 'Instant Search & Subject/Difficulty Filters', mr: 'त्वरित शोध व विषय/काठिण्य फिल्टर्स' } },
            { num: '2', label: { en: 'Bulk Select & Assign to Any Round', mr: 'एकत्रित निवड व कोणत्याही फेरीत समावेश' } },
            { num: '3', label: { en: 'Trilingual Quick Editor & Version History', mr: 'त्रिभाषिक संपादन व आवृत्ती इतिहास' } },
          ],
        },
        keywords: ['question', 'studio', 'filter', 'search', 'edit', 'bulk', 'assign'],
      },
      {
        id: 'question-formats-and-facts',
        slug: 'question-formats-and-facts',
        title: { en: 'Question Formats, Open-Ended, and Facts', mr: 'प्रश्नांचे प्रकार, मुक्त उत्तरे आणि अधिक माहिती' },
        summary: {
          en: 'Use auto-scored MCQs or conductor-judged Open-Ended questions. Add trivia facts to share after reveal.',
          mr: 'स्वयंचलित MCQ किंवा संचालक-निर्णित मुक्त प्रश्न वापरा. उत्तरानंतर सांगण्यासाठी अधिक माहिती जोडा.',
        },
        table: {
          headers: {
            en: ['Format', 'How It Works', 'Scoring'],
            mr: ['प्रकार', 'कसे काम करते', 'गुणदान'],
          },
          rows: [
            {
              en: ['Single / Multi MCQ', 'Shows 4 options (A–D). Lock the team choice, then reveal.', 'Automatic'],
              mr: ['एक / अनेक अचूक पर्याय', '४ पर्याय (A–D) दिसतात. पर्याय निश्चित करून उत्तर उघडा.', 'स्वयंचलित'],
            },
            {
              en: ['Picture / Audio / Video', 'Plays media on the stage with options or spoken answer.', 'Auto or Conductor'],
              mr: ['चित्र / ऑडिओ / व्हिडिओ', 'प्रोजेक्टरवर मीडिया दाखवून प्रश्न विचारता येतो.', 'स्वयंचलित / संचालक'],
            },
            {
              en: ['Open-Ended / Spoken', 'No options shown. Type the team answer, then mark Correct or Wrong.', 'Conductor Judged'],
              mr: ['मुक्त / तोंडी उत्तर', 'पर्याय दिसत नाहीत. संघाचे उत्तर नोंदवून बरोबर/चूक ठरवा.', 'संचालक निर्णित'],
            },
            {
              en: ['Clues / Tile Reveal / Wager', 'Reveal clues or image tiles step-by-step, or set wager points.', 'Auto or Conductor'],
              mr: ['संकेत / चित्र उलगडा / पैज', 'टप्प्याटप्प्याने संकेत किंवा चित्राचे भाग उघडा.', 'स्वयंचलित / संचालक'],
            },
          ],
        },
        callout: {
          kind: 'tip',
          title: { en: 'Show "Did You Know?" on Projector', mr: 'प्रोजेक्टरवर "अधिक माहिती" दाखवा' },
          text: {
            en: 'Add a short fact in the Did You Know field. After you reveal the answer, click Show Fact on Audience Screen to display it at the bottom of the projector.',
            mr: 'प्रश्नात अधिक माहिती (Did You Know) भरा. उत्तर जाहीर झाल्यावर Show Fact on Audience Screen दाबून ती प्रेक्षकांना दाखवा.',
          },
        },
        keywords: ['mcq', 'open-ended', 'picture', 'audio', 'video', 'clues', 'wager', 'fact', 'did you know'],
      },
      {
        id: 'versions-and-excel-import',
        slug: 'versions-and-excel-import',
        title: { en: 'Version History and Excel Bulk Import', mr: 'प्रश्न आवृत्त्या आणि Excel आयात' },
        summary: {
          en: 'Revert accidental edits with one click. Import dozens of questions from Excel without duplicates.',
          mr: 'चुकून झालेले बदल एका क्लिकवर पूर्ववत करा. Excel मधून शेकडो प्रश्न नक्कल न होता आयात करा.',
        },
        steps: {
          en: [
            'Every time you save a question edit, the app stores a version snapshot automatically.',
            'Open the History tab in the question editor and click Restore to revert to an older version.',
            'To import from Excel, open Import & Export -> Templates & Log and download the Blank Questions Template.',
            'Fill your questions in Excel and upload the file in Import & Dedupe.',
            'Review any duplicate matches (Skip, Overwrite, or Keep Both), then click Apply Import.',
          ],
          mr: [
            'प्रश्न बदलून सेव्ह केल्यावर त्याची मागील आवृत्ती आपोआप जतन होते.',
            'चूक दुरुस्त करण्यासाठी History टॅबमधून जुन्या आवृत्तीवर Restore क्लिक करा.',
            'Excel मधून प्रश्न आणण्यासाठी Import & Export -> Templates मधून नमुना Excel फाईल डाउनलोड करा.',
            'प्रश्न भरून Import & Dedupe मध्ये फाईल अपलोड करा.',
            'सारखे प्रश्न असल्यास Skip किंवा Overwrite निवडा आणि Apply Import दाबा.',
          ],
        },
        keywords: ['version', 'revert', 'history', 'excel', 'xlsx', 'import', 'deduplicate'],
      },
    ],
  },
  {
    id: 'quizzes-rounds',
    order: 3,
    slug: '03-building-a-quiz',
    icon: '03',
    title: { en: 'Building Quizzes & Brackets', mr: 'स्पर्धा, फेऱ्या आणि सामने' },
    subtitle: {
      en: 'Set up rounds, multi-match brackets, question order, and KBC branding.',
      mr: 'फेऱ्या, सामने, प्रश्नांचा क्रम आणि KBC थीम व शाळेचे ब्रँडिंग सेट करा.',
    },
    articles: [
      {
        id: 'create-quiz-and-rounds',
        slug: 'create-quiz-and-rounds',
        title: { en: 'Create a Quiz and Configure Rounds', mr: 'नवीन स्पर्धा आणि फेऱ्या तयार करा' },
        summary: {
          en: 'Every round and match belongs to a parent quiz. Set dates, venue, officials, scoring rules, and rules text.',
          mr: 'प्रत्येक फेरी आणि सामना स्पर्धेशी जोडलेला असतो. तारीख, ठिकाण, पंच आणि गुणदान नियम येथे ठरवा.',
        },
        estimatedMin: 2,
        appTab: 'QUIZZES',
        appTabLabel: { en: 'Open Quizzes & Builder', mr: 'Quizzes & Builder उघडा' },
        steps: {
          en: [
            'Open Quizzes & Builder from the left menu.',
            'Click + New Quiz. Enter the quiz title, organization, venue, dates, and team slot count (for example, 16).',
            'Open tab 1 (Details & Branding) to upload your School Emblem and President Tribute portrait.',
            'Open tab 2 (Rounds & Matches) to add rounds and set Direct, Pass/Bounce, Buzzer, or Rapid Fire rules.',
            'Drag rounds by their handle to change round order.',
          ],
          mr: [
            'डाव्या मेनूमधून Quizzes & Builder उघडा.',
            '+ New Quiz वर क्लिक करा. स्पर्धेचे नाव, संस्था, ठिकाण, तारीख आणि एकूण संघ संख्या (उदा. १६) भरा.',
            'टॅब १ मध्ये शाळेचा लोगो आणि माजी अध्यक्षांचा फोटो अपलोड करा.',
            'टॅब २ मध्ये फेऱ्या जोडा आणि थेट, पास/बाउन्स, बझर किंवा रॅपिड फायर नियम ठरवा.',
            'फेऱ्यांचा क्रम बदलण्यासाठी कार्ड ओढून (Drag & Drop) मागे-पुढे करा.',
          ],
        },
        screenshot: {
          filename: 'quiz-builder.png',
          caption: {
            en: 'Quizzes & Builder workspace showing quiz details, branding, and round configuration.',
            mr: 'स्पर्धा तपशील, ब्रँडिंग आणि फेऱ्यांच्या सेटिंग्जसह Quizzes & Builder.',
          },
        },
        keywords: ['quiz', 'builder', 'round', 'scoring', 'venue', 'officials', 'rules'],
      },
      {
        id: 'matches-and-brackets',
        slug: 'matches-and-brackets',
        title: { en: 'Multi-Match Heats and Tournament Brackets', mr: 'अनेक सामने आणि स्पर्धा ब्रॅकेट' },
        summary: {
          en: 'Split 16 teams into 4 matches of 4 teams. Advance the top teams automatically to Semi-Finals and Finals.',
          mr: '१६ संघांचे ४-४ चे चार सामने तयार करा आणि विजेत्यांना आपोआप उपांत्य व अंतिम फेरीत पाठवा.',
        },
        estimatedMin: 2,
        appTab: 'QUIZZES',
        appTabLabel: { en: 'Open Bracket Builder', mr: 'ब्रॅकेट बिल्डर उघडा' },
        diagramId: 'BRACKET_16',
        mermaid: `flowchart LR
  R1["Round 1 · 16 Teams\n4 Matches x 4 Teams"] -->|"Top 2 per Match"| R2["Round 2 · 8 Teams\n2 Semi-Finals x 4 Teams"]
  R2 -->|"Top 2 per Match"| R3["Round 3 · 4 Teams\nGrand Finale"]`,
        steps: {
          en: [
            'In Quizzes & Builder -> tab 2 (Rounds & Matches), set Teams per Match (for example, 4) and Advance Count (for example, 2).',
            'Choose Top X per Match or Top X Overall for advancement, then click Build Bracket to create balanced heats.',
            'Before the quiz starts, click 🎲 Live Transparent Draw (from Tab 2 or Live Conductor) to run an animated, auditable random team draw live on the Audience Projector. Re-run if needed, then click Accept & Apply.',
            'During the quiz, click Bracket in Live Conductor -> Projector Screen Mode anytime to show the read-only Tournament Bracket with live scores.',
            'In Tab 3 (Round Questions & Mindmap), click the Regular / ⚡ Buzzer toggle on any question to mix Physical Buzzer questions inside a regular round without changing the Question Bank. Configure custom Buzzer + / - points in Tab 2.',
          ],
          mr: [
            'Quizzes & Builder मधील टॅब २ मध्ये एका सामन्यातील संघ (उदा. ४) आणि पुढे जाणारे विजेते (उदा. २) ठरवा.',
            'विजेते निवडण्याची पद्धत निवडा आणि संतुलित सामने तयार करण्यासाठी Build Bracket वर क्लिक करा.',
            'स्पर्धा सुरू होण्यापूर्वी 🎲 Live Transparent Draw वर क्लिक करून प्रेक्षकांसमोर पारदर्शक व अ‍ॅनिमेटेड संघ सोडत घ्या. आवश्यक असल्यास पुन्हा सोडत घ्या आणि Accept & Apply दाबा.',
            'स्पर्धेदरम्यान Live Conductor मधील Bracket बटणावर क्लिक करून प्रेक्षकांना फक्त पाहण्यायोग्य (Read-Only) स्पर्धा ब्रॅकेट व थेट गुण दाखवा.',
            'टॅब ३ मध्ये कोणत्याही प्रश्नापुढील Regular / ⚡ Buzzer बटण वापरून एकाच फेरीत साधे आणि बझर प्रश्न एकत्र ठेवा (मूळ प्रश्नसंग्रह न बदलता) आणि टॅब २ मध्ये बझरचे + / - गुण ठरवा.',
          ],
        },
        keywords: ['match', 'heat', 'bracket', 'tournament', 'advance', '16 teams', 'elimination', 'draw', 'buzzer', 'mix', 'transparent'],
      },
      {
        id: 'stage-themes-and-kbc',
        slug: 'stage-themes-and-kbc',
        title: { en: 'Question Templates, KBC Theme, and Audio', mr: 'प्रश्न टेम्पलेट्स, KBC थीम आणि ऑडिओ' },
        summary: {
          en: 'Select the authentic KBC theme or create custom school themes with custom sound effects.',
          mr: 'अस्सल KBC थीम निवडा किंवा शाळेसाठी स्वतःची रंगसंगती व ध्वनी असलेले टेम्पलेट तयार करा.',
        },
        estimatedMin: 2,
        appTab: 'STAGE_THEMES',
        appTabLabel: { en: 'Open Question Templates', mr: 'प्रश्न टेम्पलेट्स उघडा' },
        steps: {
          en: [
            'Open Question Templates from the left menu.',
            'Select KBC Midnight Gold for hexagonal options, depleting LED timer dots, and KBC 30-second countdown audio.',
            'Click + Duplicate Template to customize colors, option shapes, or upload custom MP3 audio cues.',
            'Assign your chosen template to any quiz in Quizzes & Builder -> tab 1.',
          ],
          mr: [
            'डाव्या मेनूमधून Question Templates उघडा.',
            'षटकोनी पर्याय, LED टायमर आणि KBC ३०-सेकंद आवाजासाठी KBC Midnight Gold निवडा.',
            'स्वतःचे रंग किंवा MP3 ध्वनी जोडण्यासाठी + Duplicate Template वापरा.',
            'Quizzes & Builder मधील टॅब १ मधून ही थीम तुमच्या स्पर्धेला लागू करा.',
          ],
        },
        keywords: ['kbc', 'template', 'theme', 'audio', 'mp3', 'logo', 'president', 'tribute'],
      },
    ],
  },
  {
    id: 'teams',
    order: 4,
    slug: '04-teams-and-registration',
    icon: '04',
    title: { en: 'Teams & Registration', mr: 'संघ आणि नोंदणी' },
    subtitle: {
      en: 'Manage school teams, teacher POC mobile numbers, fixtures, and stage tables.',
      mr: 'शाळांचे संघ, शिक्षक संपर्क क्रमांक, फिक्स्चर आणि स्टेज टेबल व्यवस्थापित करा.',
    },
    articles: [
      {
        id: 'teams-and-pocs',
        slug: 'teams-and-pocs',
        title: { en: 'Master Team Directory and POC Contacts', mr: 'संघ यादी आणि शिक्षक संपर्क (POC)' },
        summary: {
          en: 'Register teams once and reuse them across quizzes. Record student rosters and teacher mobile numbers.',
          mr: 'संघ एकदा नोंदवा आणि कोणत्याही स्पर्धेत वापरा. विद्यार्थी नावे व शिक्षक मोबाईल क्रमांक जतन करा.',
        },
        estimatedMin: 2,
        appTab: 'TEAMS',
        appTabLabel: { en: 'Open Teams & POCs', mr: 'संघ व संपर्क उघडा' },
        steps: {
          en: [
            'Open Teams & POCs from the left menu.',
            'Click + Register Team to enter Team Name, School Name, Student Members, and Teacher POC Name + Mobile.',
            'Click any team card to inspect its multi-quiz performance, accuracy, speed, and subject strengths.',
            'Use Quizzes & Builder -> tab 4 (Fixtures & Team Mapping) to map real teams to Team A, Team B, Team C slots.',
          ],
          mr: [
            'डाव्या मेनूमधून Teams & POCs उघडा.',
            '+ Register Team वर क्लिक करून संघाचे नाव, शाळा, विद्यार्थी आणि शिक्षकाचे नाव व मोबाईल नंबर भरा.',
            'कोणत्याही संघावर क्लिक करून त्याची आजवरची कामगिरी, अचूकता आणि प्रबळ विषय पहा.',
            'Quizzes & Builder मधील टॅब ४ मधून नोंदणीकृत संघांना Team A, Team B, Team C मध्ये मॅप करा.',
          ],
        },
        screenshot: {
          filename: 'teams-hub.png',
          caption: {
            en: 'Teams & POCs directory with student rosters, teacher contacts, and performance insights.',
            mr: 'विद्यार्थी यादी, शिक्षक संपर्क आणि कामगिरी विश्लेषणासह संघ विभाग.',
          },
        },
        callout: {
          kind: 'note',
          title: { en: 'Plan Before Registration Closes', mr: 'नोंदणी आधीच नियोजन करा' },
          text: {
            en: 'You can build all rounds and brackets using placeholder slots (Team A..P) days before schools register, then map real team names on event morning.',
            mr: 'शाळांची नोंदणी पूर्ण होण्यापूर्वीच Team A..P वापरून संपूर्ण स्पर्धा तयार ठेवा आणि स्पर्धेच्या दिवशी खरी नावे जोडा.',
          },
        },
        keywords: ['teams', 'poc', 'mobile', 'fixture', 'mapping', 'seating', 'table'],
      },
    ],
  },
  {
    id: 'live-stage',
    order: 5,
    slug: '05-conducting-live-quiz',
    icon: '05',
    title: { en: 'Conducting a Live Quiz', mr: 'थेट स्पर्धा संचालन' },
    subtitle: {
      en: 'Operate the Live Conductor desk, timer, lock, scoring, buzzer, and projector modes.',
      mr: 'संचालक डेस्क, टायमर, पर्याय लॉक, गुणदान, बझर आणि प्रोजेक्टर मोड्स हाताळा.',
    },
    articles: [
      {
        id: 'conductor-desk',
        slug: 'conductor-desk',
        title: { en: 'Live Conductor Desk (Standard and Simplified)', mr: 'थेट संचालक डेस्क (स्टँडर्ड आणि सोपे दृश्य)' },
        summary: {
          en: 'Control matches, stage tables, questions, and the live 16:9 projector mirror from one screen.',
          mr: 'एकाच स्क्रीनवरून सामने, टेबल, प्रश्न आणि प्रोजेक्टरचे थेट प्रतिबिंब नियंत्रित करा.',
        },
        estimatedMin: 2,
        appTab: 'LIVE_CONDUCTOR',
        appTabLabel: { en: 'Open Live Conductor', mr: 'Live Conductor उघडा' },
        steps: {
          en: [
            'Set the quiz status dropdown at the top to Live.',
            'Open Live Conductor from the left menu.',
            'Select the active Match pill at the top (for example, Match 1). Only that match’s 4 tables appear.',
            'Click Simplified in the top toolbar if you want a distraction-free single-column view.',
            'Click Tables (1–4) to shuffle or assign stage seating before starting the match.',
          ],
          mr: [
            'वरच्या बाजूला स्पर्धेची स्थिती Live निवडा.',
            'डाव्या मेनूमधून Live Conductor उघडा.',
            'वरच्या पट्टीवरून चालू सामना निवडा (उदा. Match 1). त्या सामन्यातीलच संघ खाली दिसतील.',
            'अधिक साध्या दृश्यासाठी वरच्या बारमधील Simplified मोड निवडा.',
            'सामना सुरू करण्यापूर्वी Tables (1–4) वर क्लिक करून स्टेजवरील बसण्याची व्यवस्था ठरवा.',
          ],
        },
        screenshot: {
          filename: 'live-conductor.png',
          caption: {
            en: 'Live Conductor Desk with match switcher, stage tables, private answer key, and 16:9 live mirror.',
            mr: 'सामना निवड, स्टेज टेबल, खाजगी उत्तरसूची आणि प्रोजेक्टर मिररसह Live Conductor डेस्क.',
          },
          annotations: [
            { num: '1', label: { en: 'Match Switcher & Finish Match', mr: 'सामना निवड व सामना पूर्ण करा' } },
            { num: '2', label: { en: 'Active Match Stage Tables (Turn & Pts)', mr: 'सध्याच्या सामन्यातील टेबल व गुण' } },
            { num: '3', label: { en: 'Private Answer Key & Did You Know Toggle', mr: 'खाजगी उत्तरसूची व अधिक माहिती बटण' } },
            { num: '4', label: { en: 'Live 16:9 Projector Mirror & Screen Modes', mr: 'थेट 16:9 प्रोजेक्टर मिरर व स्क्रीन मोड्स' } },
          ],
        },
        keywords: ['conductor', 'live', 'simplified', 'mirror', 'tables', 'match'],
      },
      {
        id: 'timer-lock-and-scoring',
        slug: 'timer-lock-and-scoring',
        title: { en: 'Timer, Lock, Reveal, Pass, and Undo', mr: 'टायमर, पर्याय लॉक, गुणदान, पास आणि पूर्ववत (Undo)' },
        summary: {
          en: 'Follow a safe 4-step rhythm for every question so no accidental clicks or wrong buzzers happen.',
          mr: 'चुकून क्लिक किंवा चुकीचा बझर टाळण्यासाठी प्रत्येक प्रश्नासाठी सुरक्षित ४ पायऱ्या वापरा.',
        },
        estimatedMin: 2,
        appTab: 'LIVE_CONDUCTOR',
        appTabLabel: { en: 'Practice on Live Conductor', mr: 'Live Conductor वर सराव करा' },
        diagramId: 'LIVE_RHYTHM',
        mermaid: `flowchart LR
  S1["1. Read Question\n(Timer Idle · Safe)"] -->|"Press Space"| S2["2. Timer Running\n(Select Option A-D)"]
  S2 -->|"Press L"| S3["3. Option Locked\n(Timer Paused)"]
  S3 -->|"Press R"| S4["4. Revealed & Scored\n(Audio + Points)"]
  S3 -.->|"Ctrl+Z"| S2`,
        steps: {
          en: [
            'Read the question aloud. Answering buttons stay safely locked until you start the timer.',
            'Press Space or click Start to begin the countdown timer.',
            'Click the team’s chosen option (A–D), then press L or click Lock Option. Locking pauses the timer immediately.',
            'If you locked the wrong option before Reveal, press Ctrl+Z to unlock it cleanly.',
            'Press R or click Reveal & Auto-Score to reveal the answer, play audio, and update scores.',
            'If the team passes (in Pass/Bounce rounds), press P to bounce the question to the next table.',
          ],
          mr: [
            'प्रश्न मोठ्याने वाचून दाखवा. टायमर सुरू होईपर्यंत पर्याय आणि गुणदान बटणे सुरक्षितपणे बंद राहतात.',
            'वेळ सुरू करण्यासाठी Space दाबा किंवा Start वर क्लिक करा.',
            'संघाने सांगितलेला पर्याय (A–D) निवडा आणि L दाबून किंवा Lock Option क्लिक करून निश्चित करा. लॉक करताच टायमर थांबतो.',
            'उत्तर उघडण्यापूर्वी चुकीचा पर्याय लॉक झाल्यास Ctrl+Z दाबून तो लगेच अनलॉक करा.',
            'उत्तर जाहीर करून गुण देण्यासाठी R दाबा किंवा Reveal & Auto-Score क्लिक करा.',
            'पास/बाउन्स फेरीत पुढील संघाकडे प्रश्न देण्यासाठी P दाबा.',
          ],
        },
        callout: {
          kind: 'warning',
          title: { en: 'Time-Up Freeze Guard', mr: 'वेळ संपल्यावर पर्याय बंद' },
          text: {
            en: 'When the timer reaches 0s, option buttons freeze automatically. Click Pass (P), Reveal (No Answer), or Reset Timer to grant extra time.',
            mr: 'वेळ ० सेकंद झाल्यावर पर्याय निवडणे आपोआप बंद होते. त्यानंतर Pass (P), Reveal (No Answer), किंवा Reset Timer वापरा.',
          },
        },
        keywords: ['timer', 'lock', 'reveal', 'score', 'pass', 'bounce', 'undo', 'pause'],
      },
      {
        id: 'keyboard-shortcuts',
        slug: 'keyboard-shortcuts',
        title: { en: 'Conductor Keyboard Shortcuts Card', mr: 'संचालक कीबोर्ड शॉर्टकट्स' },
        summary: {
          en: 'Operate the entire stage without touching the mouse.',
          mr: 'माऊस न वापरता संपूर्ण स्पर्धा कीबोर्डवरून वेगाने चालवा.',
        },
        estimatedMin: 1,
        interactiveWidget: 'HOTKEY_TRAINER',
        table: {
          headers: {
            en: ['Key', 'Action'],
            mr: ['की (Key)', 'कृती'],
          },
          rows: [
            { en: ['Space', 'Start or Pause the question timer (pauses & resumes KBC clock audio)'], mr: ['Space', 'टायमर सुरू किंवा थांबवा (KBC आवाजही तिथेच थांबतो व पुन्हा सुरू होतो)'] },
            { en: ['1, 2, 3, 4', 'Select Option A, B, C, or D (or Rapid Fire Correct / Wrong / Pass)'], mr: ['1, 2, 3, 4', 'पर्याय A, B, C, D निवडा (किंवा रॅपिड फायरमध्ये बरोबर / चूक / पास)'] },
            { en: ['L', 'Lock the selected option and freeze the timer'], mr: ['L', 'निवडलेला पर्याय निश्चित (Lock) करा आणि वेळ थांबवा'] },
            { en: ['R', 'Reveal answer & Auto-Score (or Mark Correct on Open-Ended)'], mr: ['R', 'उत्तर जाहीर करून गुण द्या (मुक्त प्रश्नावर बरोबर नोंदवा)'] },
            { en: ['W', 'Mark Wrong on Open-Ended / Conductor-Judged questions'], mr: ['W', 'मुक्त / तोंडी प्रश्नावर चूक नोंदवा'] },
            { en: ['P', 'Pass / Bounce question to the next team'], mr: ['P', 'प्रश्न पुढील संघाकडे पास करा'] },
            { en: ['Ctrl + Z', 'Unlock option (before Reveal) or Undo last score (after Reveal)'], mr: ['Ctrl + Z', 'पर्याय अनलॉक करा किंवा शेवटचे गुणदान पूर्ववत करा'] },
            { en: ['F11', 'Toggle Fullscreen on the Audience Projector Chrome tab'], mr: ['F11', 'प्रेक्षक प्रोजेक्टर स्क्रीन फुलस्क्रीन करा'] },
          ],
        },
        keywords: ['shortcut', 'hotkey', 'keyboard', 'space', 'ctrl+z', 'f11'],
      },
    ],
  },
  {
    id: 'after-quiz',
    order: 6,
    slug: '06-after-the-quiz',
    icon: '06',
    title: { en: 'After the Quiz & Backups', mr: 'स्पर्धेनंतरचे अहवाल आणि बॅकअप' },
    subtitle: {
      en: 'Generate Quiz Wrapped posters, Committee Reports, Certificates, and full SQLite Vault backups.',
      mr: 'रॅप्ड पोस्टर्स, समिती अहवाल, प्रमाणपत्रे आणि संपूर्ण डेटाबेस बॅकअप तयार करा.',
    },
    articles: [
      {
        id: 'quiz-wrapped-studio',
        slug: 'quiz-wrapped-studio',
        title: { en: 'Quiz Wrapped Posters & Student Souvenirs', mr: 'क्विझ रॅप्ड (Wrapped) पोस्टर्स आणि स्मृतिचिन्हे' },
        summary: {
          en: 'Create shareable visual recap cards for the entire quiz, every team, and every participating student.',
          mr: 'संपूर्ण स्पर्धा, प्रत्येक संघ आणि प्रत्येक विद्यार्थ्याच्या नावाने सुंदर पोस्टर्स तयार करा.',
        },
        estimatedMin: 1,
        appTab: 'WRAPPED',
        appTabLabel: { en: 'Open Quiz Wrapped', mr: 'Quiz Wrapped उघडा' },
        steps: {
          en: [
            'Open Quiz Wrapped from the left menu.',
            'Select the quiz and switch between Quiz Wrapped (12 cards) and Team & Student (8 cards per team).',
            'Choose an Aspect Ratio (9:16 Story, 1:1 Post, or 16:9 Slide) and Editorial Theme.',
            'Click Download Current Card (.png) or Export Bulk ZIP to share on WhatsApp or school notice boards.',
          ],
          mr: [
            'डाव्या मेनूमधून Quiz Wrapped उघडा.',
            'स्पर्धा निवडा आणि Quiz Wrapped (१२ कार्ड्स) किंवा Team & Student (प्रत्येक संघासाठी ८ कार्ड्स) पहा.',
            'आकार (9:16 स्टोरी, 1:1 पोस्ट, किंवा 16:9 स्लाईड) आणि थीम निवडा.',
            'WhatsApp किंवा शाळेच्या फलकावर शेअर करण्यासाठी PNG किंवा एकत्रित ZIP डाउनलोड करा.',
          ],
        },
        screenshot: {
          filename: 'quiz-wrapped.png',
          caption: {
            en: 'PrashnaManjusha Wrapped Studio with live canvas preview and bulk ZIP exports.',
            mr: 'थेट प्रिव्ह्यू आणि एकत्रित ZIP एक्सपोर्टसह क्विझ रॅप्ड स्टुडिओ.',
          },
        },
        keywords: ['wrapped', 'poster', 'souvenir', 'student', 'png', 'zip', 'whatsapp'],
      },
      {
        id: 'committee-reports-and-certificates',
        slug: 'committee-reports-and-certificates',
        title: { en: 'Committee Reports, Audit Trail, and Certificates', mr: 'समिती अहवाल, ऑडिट नोंद आणि प्रमाणपत्रे' },
        summary: {
          en: 'Present tamper-evident official reports to the school committee and print custom certificates.',
          mr: 'शाळा समितीसाठी अधिकृत ऑडिट व सारांश अहवाल आणि सानुकूल प्रमाणपत्रे तयार करा.',
        },
        estimatedMin: 2,
        appTab: 'REPORTS',
        appTabLabel: { en: 'Open Committee Reports', mr: 'समिती अहवाल उघडा' },
        steps: {
          en: [
            'Open Committee Reports from the left menu to view the Executive Summary, Detailed Scorecard, Round-by-Round Audit, and Tamper-Evident Event Log.',
            'Click Print / Save PDF (A4), Export 6-Sheet Excel, or Download Audit CSV.',
            'Open Print & Certificates to customize school logos, borders, and signatory lines, then print A4 certificates for every team.',
          ],
          mr: [
            'डाव्या मेनूमधून Committee Reports उघडून अधिकृत सारांश, गुणपत्रक आणि प्रत्येक कृतीचा वेळेसह ऑडिट अहवाल पहा.',
            'A4 PDF प्रिंट करा, ६-शीट Excel मिळवा किंवा Audit CSV डाउनलोड करा.',
            'Print & Certificates मधून शाळेचा लोगो आणि स्वाक्षरीसह प्रत्येक संघासाठी प्रमाणपत्रे तयार करा.',
          ],
        },
        screenshot: {
          filename: 'committee-reports.png',
          caption: {
            en: 'School Committee Reports with SHA-256 verified audit trail and A4 print preview.',
            mr: 'SHA-256 प्रमाणित ऑडिट नोंद आणि A4 प्रिंट प्रिव्ह्यूसह शाळा समिती अहवाल.',
          },
        },
        keywords: ['committee', 'report', 'audit', 'pdf', 'excel', 'certificate', 'print'],
      },
      {
        id: 'database-vault-backup',
        slug: 'database-vault-backup',
        title: { en: 'Database Vault (Full SQLite Export & Restore)', mr: 'डेटाबेस व्हॉल्ट (संपूर्ण SQLite बॅकअप व रिस्टोअर)' },
        summary: {
          en: 'Back up your entire installation—every quiz, question, score, logo, and audio file—in one click.',
          mr: 'एका क्लिकमध्ये सर्व स्पर्धा, प्रश्न, गुण, लोगो आणि ऑडिओ फाईल्सचा संपूर्ण बॅकअप घ्या.',
        },
        estimatedMin: 2,
        appTab: 'IMPORT_BACKUP',
        appTabLabel: { en: 'Open Database Vault', mr: 'Database Vault उघडा' },
        diagramId: 'VAULT_HANDOVER',
        steps: {
          en: [
            'Open Import & Export from the left menu, then click the Database Vault (SQLite) tab.',
            'Click Download Complete Vault (.pmvault.zip) to save your full SQLite database plus all uploaded media.',
            'To move to another computer, open Database Vault on the new PC and upload the .pmvault.zip file.',
            'To undo a bad import or upgrade, click Roll Back next to any automatic pre-upgrade snapshot.',
          ],
          mr: [
            'डाव्या मेनूमधून Import & Export उघडा आणि Database Vault (SQLite) टॅब निवडा.',
            'सर्व डेटा व अपलोड केलेल्या फाईल्ससाठी Download Complete Vault (.pmvault.zip) वर क्लिक करा.',
            'दुसऱ्या संगणकावर सर्व डेटा नेण्यासाठी तेथे ही .pmvault.zip फाईल अपलोड करा.',
            'जुन्या स्थितीवर परत जाण्यासाठी खालील Automatic Snapshots यादीतून Roll Back दाबा.',
          ],
        },
        screenshot: {
          filename: 'import-export-vault.png',
          caption: {
            en: 'Universal Import & Export Studio with Excel deduplication and Database Vault.',
            mr: 'Excel आयात आणि संपूर्ण SQLite डेटाबेस व्हॉल्टसह Import & Export स्टुडिओ.',
          },
        },
        keywords: ['vault', 'sqlite', 'backup', 'restore', 'rollback', 'zip', 'export', 'import'],
      },
    ],
  },
  {
    id: 'playbooks',
    order: 7,
    slug: '07-real-world-workflows',
    icon: '07',
    title: { en: 'School Event Playbooks', mr: 'प्रत्यक्ष शाळा स्पर्धा कार्यपद्धती' },
    subtitle: {
      en: 'Proven step-by-step checklists for real inter-school and classroom events.',
      mr: 'आंतरशालेय स्पर्धा आणि वर्ग सरावासाठी अनुभवी कार्यपद्धती.',
    },
    articles: [
      {
        id: 'inter-school-playbook',
        slug: 'inter-school-playbook',
        title: { en: 'Playbook: 16-Team Annual Inter-School Quiz', mr: 'कार्यपद्धती: १६ संघांची वार्षिक आंतरशालेय स्पर्धा' },
        summary: {
          en: 'From preparation at home to handing over the stage laptop and printing final certificates.',
          mr: 'घरून प्रश्नतयारीपासून ते सभागृहात स्पर्धा घेणे आणि प्रमाणपत्रे वाटपापर्यंतचा संपूर्ण क्रम.',
        },
        estimatedMin: 3,
        appTab: 'QUIZZES',
        appTabLabel: { en: 'Start Building a Quiz', mr: 'नवीन स्पर्धा तयार करा' },
        diagramId: 'VAULT_HANDOVER',
        mermaid: `flowchart TD
  A["1. Home Laptop: Build Quiz, 3 Rounds & 16 Slots"] --> B["2. Export Complete Vault (.pmvault.zip)"]
  B --> C["3. Auditorium PC: Restore Vault & Check HDMI"]
  C --> D["4. Event Morning: Map Registered Schools to Team A..P"]
  D --> E["5. Run Match 1..4 -> Advance Winners -> Grand Finale"]
  E --> F["6. Print Certificates, Committee Report & Wrapped Posters"]`,
        steps: {
          en: [
            '3 Days Before: Create the quiz with 16 slots (Team A..P), 3 rounds, and KBC school branding.',
            '1 Day Before: Export Complete Vault (.pmvault.zip) onto a USB drive and restore it on the auditorium computer.',
            'Event Morning: Map arriving schools to Team A..P in Fixtures & Team Mapping and run Pre-Flight Check.',
            'During Event: Conduct Match 1 through Match 4, click Finish Match after each, and advance top teams to Round 2 and Finals.',
            'After Finale: Mark quiz Completed, print Committee Reports + Certificates, and share Quiz Wrapped PNGs.',
          ],
          mr: [
            '३ दिवस आधी: १६ स्लॉट्स (Team A..P), ३ फेऱ्या आणि शाळेच्या ब्रँडिंगसह स्पर्धा तयार ठेवा.',
            '१ दिवस आधी: Complete Vault (.pmvault.zip) पेन-ड्राईव्हमध्ये घेऊन सभागृहातील संगणकावर रिस्टोअर करा.',
            'स्पर्धेच्या सकाळी: आलेल्या शाळा Team A..P मध्ये मॅप करा आणि Pre-Flight Check तपासा.',
            'स्पर्धेदरम्यान: Match 1 ते 4 पूर्ण करा, विजेते पुढील फेरीत पाठवा आणि अंतिम फेरी घ्या.',
            'समारोप: स्पर्धा Completed करा, समिती अहवाल व प्रमाणपत्रे प्रिंट करा आणि Wrapped पोस्टर्स शेअर करा.',
          ],
        },
        keywords: ['playbook', 'workflow', 'inter-school', 'handover', 'auditorium', 'checklist'],
      },
    ],
  },
  {
    id: 'troubleshooting',
    order: 8,
    slug: '08-troubleshooting-faq',
    icon: '08',
    title: { en: 'Troubleshooting & Glossary', mr: 'अडचणींचे निराकरण आणि शब्दकोश' },
    subtitle: {
      en: 'Instant fixes for power cuts, browser crashes, audio, ties, and key terms.',
      mr: 'वीज जाणे, ब्राउझर बंद होणे, आवाज, समसमान गुण आणि महत्त्वाच्या संज्ञा.',
    },
    articles: [
      {
        id: 'crash-and-common-fixes',
        slug: 'crash-and-common-fixes',
        title: { en: 'Crash Recovery and Common Fixes', mr: 'क्रॅश रिकव्हरी आणि नेहमीच्या अडचणी' },
        summary: {
          en: 'Your quiz survives sudden Chrome closes, server stops, and power cuts without losing a single point.',
          mr: 'अचानक Chrome बंद झाले किंवा वीज गेली तरी एकही गुण किंवा प्रश्न गमावला जात नाही.',
        },
        table: {
          headers: {
            en: ['Situation', 'What To Do'],
            mr: ['परिस्थिती', 'काय करावे'],
          },
          rows: [
            {
              en: ['Chrome closed or computer restarted mid-question', 'Reopen PrashnaManjusha. The exact match, question, scores, and locked options resume automatically, with the timer safely paused at the last second. Press Space to continue.'],
              mr: ['प्रश्नादरम्यान Chrome किंवा संगणक बंद झाला', 'PrashnaManjusha पुन्हा सुरू करा. तोच सामना, प्रश्न, गुण आणि टायमर अगदी शेवटच्या सेकंदावर सुरक्षितपणे थांबलेला दिसेल. पुढे सुरू करण्यासाठी Space दाबा.'],
            },
            {
              en: ['No sound on the Audience Projector', 'Click once anywhere on the Audience Projector Chrome tab to unlock browser audio, and verify Audio is not muted in the top bar.'],
              mr: ['प्रोजेक्टरवर आवाज येत नाही', 'प्रेक्षक प्रोजेक्टरच्या Chrome टॅबवर एकदा क्लिक करा आणि वरच्या बारमध्ये Audio सुरू असल्याची खात्री करा.'],
            },
            {
              en: ['Two teams are tied at the advancement cutoff', 'Finish Match warns you about the tie. Run a tie-breaker question or adjust the advancing tie manually before opening the next round.'],
              mr: ['पुढील फेरीसाठी दोन संघांचे गुण समान आहेत', 'Finish Match तुम्हाला समसमान गुणांचा इशारा देईल. टाय-ब्रेकर प्रश्न विचारून विजेता निश्चित करा.'],
            },
            {
              en: ['Wrong score awarded by mistake', 'Press Ctrl+Z (or click Undo Score) to reverse the points and restore the question immediately.'],
              mr: ['चुकून चुकीचे गुण दिले गेले', 'तात्काळ Ctrl+Z दाबा किंवा Undo Score वर क्लिक करून गुण पूर्ववत करा.'],
            },
          ],
        },
        keywords: ['crash', 'power', 'recovery', 'audio', 'muted', 'tie', 'undo', 'troubleshooting'],
      },
      {
        id: 'glossary',
        slug: 'glossary',
        title: { en: 'Plain-Language Glossary', mr: 'सोपा शब्दकोश' },
        summary: {
          en: 'Simple definitions of the terms used in PrashnaManjusha.',
          mr: 'प्रश्नमंजुषा ॲपमधील प्रमुख शब्दांचे सोपे अर्थ.',
        },
        table: {
          headers: {
            en: ['Term', 'Meaning'],
            mr: ['शब्द', 'अर्थ'],
          },
          rows: [
            { en: ['Fixture Slot (Team A..P)', 'A planned seat in the bracket that you map to a real school team once registration completes.'], mr: ['फिक्स्चर स्लॉट (Team A..P)', 'स्पर्धा ब्रॅकेटमधील नियोजित जागा, जिथे नोंदणीनंतर खऱ्या शाळेचा संघ जोडला जातो.'] },
            { en: ['Match / Heat', 'One group of teams (for example, 4 teams) playing together on stage inside a round.'], mr: ['सामना (Match / Heat)', 'एका फेरीअंतर्गत स्टेजवर एकत्र खेळणाऱ्या संघांचा गट (उदा. ४ संघ).'] },
            { en: ['Spoiler Guard', 'A neutral holding screen shown on the projector to hide the answer key while the conductor fixes something.'], mr: ['स्पॉयलर गार्ड (Spoiler Guard)', 'संचालक दुरुस्ती करत असताना प्रोजेक्टरवर उत्तर लपवून ठेवणारी सुरक्षित स्क्रीन.'] },
            { en: ['Complete Vault (.pmvault.zip)', 'One backup file containing your entire SQLite database plus all uploaded school logos, portraits, and audio.'], mr: ['कम्प्लीट व्हॉल्ट (.pmvault.zip)', 'संपूर्ण SQLite डेटाबेस आणि सर्व अपलोड केलेले लोगो, फोटो व ऑडिओ असलेली एकच बॅकअप फाईल.'] },
          ],
        },
        keywords: ['glossary', 'fixture', 'heat', 'match', 'spoiler guard', 'vault'],
      },
    ],
  },
];
