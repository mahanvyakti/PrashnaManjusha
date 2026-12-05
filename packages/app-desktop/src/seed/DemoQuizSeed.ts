import {
  QUESTION_TYPE_IDS,
  type QuestionRecord,
  type RoundConfig,
  type TeamRecord,
} from '@quiz/contracts';

export interface DemoQuizPackage {
  quizId: string;
  quizName: string;
  teams: TeamRecord[];
  questions: QuestionRecord[];
  rounds: RoundConfig[];
}

/**
 * Generates the built-in 3-Language (Marathi, Hindi, English) Demo Quiz seed
 * with 17 real, authentic competition questions across Maharashtra history,
 * science, geography, literature, and Indian space exploration.
 */
export function createBuiltInDemoQuizSeed(): DemoQuizPackage {
  const nowIso = '2026-01-01T00:00:00.000Z';

  const teams: TeamRecord[] = [
    {
      id: 'DEMO_T1',
      teamName: 'शिवनेरी (Shivneri)',
      schoolName: 'जिल्हा परिषद प्रशाला, परभणी',
      tableBadge: 'Table 1',
      seatingOrder: 1,
      checkedIn: true,
      members: [
        { id: 'dm-1', fullName: 'ओंकार देशमुख (Omkar Deshmukh)', isCaptain: true },
        { id: 'dm-2', fullName: 'सानिका कुलकर्णी (Sanika Kulkarni)' },
      ],
    },
    {
      id: 'DEMO_T2',
      teamName: 'रायगड (Raigad)',
      schoolName: 'महाराष्ट्र विद्या मंदिर, पुणे',
      tableBadge: 'Table 2',
      seatingOrder: 2,
      checkedIn: true,
      members: [
        { id: 'dm-3', fullName: 'आदित्य पाटील (Aditya Patil)', isCaptain: true },
        { id: 'dm-4', fullName: 'गौरी जोशी (Gauri Joshi)' },
      ],
    },
    {
      id: 'DEMO_T3',
      teamName: 'प्रतापगड (Pratapgad)',
      schoolName: 'सरस्वती विद्यालय, नाशिक',
      tableBadge: 'Table 3',
      seatingOrder: 3,
      checkedIn: true,
      members: [{ id: 'dm-5', fullName: 'रोहन शिंदे (Rohan Shinde)', isCaptain: true }],
    },
    {
      id: 'DEMO_T4',
      teamName: 'सिंहगड (Sinhagad)',
      schoolName: 'ज्ञानप्रबोधिनी प्रशाला, कोल्हापूर',
      tableBadge: 'Table 4',
      seatingOrder: 4,
      checkedIn: true,
      members: [{ id: 'dm-6', fullName: 'तन्वी चव्हाण (Tanvi Chavan)', isCaptain: true }],
    },
    {
      id: 'DEMO_T5',
      teamName: 'तोरणा (Torna)',
      schoolName: 'विवेकानंद हायस्कूल, छ. संभाजीनगर',
      tableBadge: 'Table 5',
      seatingOrder: 5,
      checkedIn: true,
      members: [
        { id: 'dm-7', fullName: 'प्रणव जाधव (Pranav Jadhav)', isCaptain: true },
        { id: 'dm-8', fullName: 'ईशा मोरे (Isha More)' },
      ],
    },
    {
      id: 'DEMO_T6',
      teamName: 'पुरंदर (Purandar)',
      schoolName: 'न्यू इंग्लिश स्कूल, सातारा',
      tableBadge: 'Table 6',
      seatingOrder: 6,
      checkedIn: true,
      members: [
        { id: 'dm-9', fullName: 'सिद्धार्थ काळे (Siddharth Kale)', isCaptain: true },
        { id: 'dm-10', fullName: 'अन्विता गोखले (Anvita Gokhale)' },
      ],
    },
  ];

  const questions: QuestionRecord[] = [
    // 1. MCQ_SINGLE
    {
      id: 'demo-q-1-MCQ_SINGLE',
      typeId: 'MCQ_SINGLE',
      prompt: {
        mr: 'छत्रपती शिवाजी महाराजांचा राज्याभिषेक १६७४ मध्ये कोणत्या ऐतिहासिक किल्ल्यावर संपन्न झाला?',
        hi: 'छत्रपति शिवाजी महाराज का राज्याभिषेक 1674 में किस ऐतिहासिक किले पर संपन्न हुआ था?',
        en: 'On which historic fort was the grand coronation of Chhatrapati Shivaji Maharaj held in 1674?',
      },
      subjectTag: 'History',
      difficulty: 'EASY',
      tags: ['history', 'shivaji-maharaj', 'forts'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'किल्ले रायगड (Raigad)', hi: 'किला रायगढ़ (Raigad)', en: 'Fort Raigad' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'किल्ले शिवनेरी (Shivneri)', hi: 'किला शिवनेरी (Shivneri)', en: 'Fort Shivneri' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'किल्ले प्रतापगड (Pratapgad)', hi: 'किला प्रतापगढ़ (Pratapgad)', en: 'Fort Pratapgad' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'किल्ले सिंहगड (Sinhagad)', hi: 'किला सिंहगढ़ (Sinhagad)', en: 'Fort Sinhagad' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: किल्ले रायगड (६ जून १६७४ रोजी ज्येष्ठ शुद्ध त्रयोदशीला राज्याभिषेक झाला)',
          hi: 'विकल्प ए: किला रायगढ़ (6 जून 1674 को ज्येष्ठ शुद्ध त्रयोदशी को राज्याभिषेक हुआ)',
          en: 'Option A: Fort Raigad (Coronation held on 6 June 1674 by Pandit Gaga Bhatt)',
        },
        hostNotes: {
          mr: 'संचालक टीप: गागाभट्टांच्या उपस्थितीत ३२ मण सोन्याच्या सिंहासनावर महाराज आरूढ झाले.',
          hi: 'संचालक टिप्पणी: गागाभट्ट की उपस्थिति में 32 मन स्वर्ण सिंहासन पर महाराज आरूढ़ हुए।',
          en: 'Conductor Note: Gaga Bhatt officiated the coronation with the 32-maund golden throne.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 2. MCQ_MULTI
    {
      id: 'demo-q-2-MCQ_MULTI',
      typeId: 'MCQ_MULTI',
      prompt: {
        mr: 'खालीलपैकी कोणती ठिकाणे महाराष्ट्रातील युनेस्को (UNESCO) जागतिक वारसा स्थळे आहेत? (दोन योग्य पर्याय निवडा)',
        hi: 'निम्नलिखित में से कौन से स्थल महाराष्ट्र में यूनेस्को विश्व धरोहर स्थल हैं? (दो सही विकल्प चुनें)',
        en: 'Which of the following sites are UNESCO World Heritage Sites in Maharashtra? (Select two)',
      },
      subjectTag: 'Heritage',
      difficulty: 'MEDIUM',
      tags: ['unesco', 'caves', 'heritage'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'अजिंठा लेणी (Ajanta Caves)', hi: 'अजंता गुफाएं (Ajanta)', en: 'Ajanta Caves' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'वेरूळ लेणी (Ellora Caves)', hi: 'एलोरा गुफाएं (Ellora)', en: 'Ellora Caves' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'शनिवार वाडा (Shaniwar Wada)', hi: 'शनिवार वाड़ा (Pune)', en: 'Shaniwar Wada' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'लोणार सरोवर (Lonar Crater)', hi: 'लोनार झील (Buldhana)', en: 'Lonar Crater Lake' } },
      ],
      secretPayload: {
        correctOptionIds: ['A', 'B'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ व ब: अजिंठा आणि वेरूळ लेणी (१९८३ मध्ये भारताची पहिली युनेस्को स्थळे घोषित)',
          hi: 'विकल्प ए एवं बी: अजंता और एलोरा गुफाएं (1983 में घोषित)',
          en: 'Options A & B: Ajanta and Ellora Caves (Inscribed in 1983 as India’s first UNESCO sites)',
        },
        hostNotes: {
          mr: 'संचालक टीप: अजिंठा ही बौद्ध लेणी तर वेरूळ ही बौद्ध, हिंदू आणि जैन अशा ३४ लेण्यांचा समूह आहे.',
          hi: 'संचालक टिप्पणी: अजंता बौद्ध गुफाएं हैं और एलोरा बौद्ध, हिंदू और जैन 34 गुफाओं का संगम है।',
          en: 'Conductor Note: Ajanta features Buddhist murals; Ellora contains 34 Buddhist, Hindu, and Jain monuments.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 3. TRUE_FALSE
    {
      id: 'demo-q-3-TRUE_FALSE',
      typeId: 'TRUE_FALSE',
      prompt: {
        mr: 'चंद्रयान-३ मोहिमेअंतर्गत भारताचे विक्रम लँडर चंद्राच्या दक्षिण ध्रुवाजवळ उतरले आणि भारत हा पराक्रम करणारा जगातील पहिला देश ठरला. हे विधान सत्य आहे की असत्य?',
        hi: 'चंद्रयान-3 मिशन के तहत भारत का विक्रम लैंडर चंद्रमा के दक्षिणी ध्रुव पर उतरा और भारत यह उपलब्धि हासिल करने वाला विश्व का पहला देश बना। यह कथन सत्य है या असत्य?',
        en: 'Under Chandrayaan-3, India became the first country in the world to successfully soft-land a spacecraft near the Moon’s South Pole. Is this True or False?',
      },
      subjectTag: 'Science & Space',
      difficulty: 'EASY',
      tags: ['space', 'isro', 'chandrayaan'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'सत्य (True)', hi: 'सत्य (True)', en: 'True' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'असत्य (False)', hi: 'असत्य (False)', en: 'False' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'सत्य (True): २३ ऑगस्ट २०२३ रोजी इस्रोने शिवशक्ती पॉईंटवर यशस्वी लँडिंग केले.',
          hi: 'सत्य (True): 23 अगस्त 2023 को इसरो ने शिव शक्ति पॉइंट पर ऐतिहासिक लैंडिंग की।',
          en: 'True: On 23 August 2023, ISRO made historic touchdown at Shiv Shakti Point.',
        },
        hostNotes: {
          mr: 'संचालक टीप: या ऐतिहासिक यशाच्या स्मरणार्थ २३ ऑगस्ट हा भारतात "राष्ट्रीय अंतराळ दिन" घोषित करण्यात आला आहे.',
          hi: 'संचालक टिप्पणी: 23 अगस्त को भारत में "राष्ट्रीय अंतरिक्ष दिवस" घोषित किया गया है।',
          en: 'Conductor Note: 23 August is now celebrated across India as National Space Day.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 4. FILL_BLANK
    {
      id: 'demo-q-4-FILL_BLANK',
      typeId: 'FILL_BLANK',
      prompt: {
        mr: '६ जानेवारी १८३२ रोजी मराठी भाषेतील पहिले वृत्तपत्र ‘दर्पण’ कोणी सुरू केले?',
        hi: '6 जनवरी 1832 को मराठी भाषा का पहला समाचार पत्र ‘दर्पण’ किसने शुरू किया था?',
        en: 'Who founded the first Marathi newspaper \'Darpan\' on 6 January 1832?',
      },
      subjectTag: 'Literature & Media',
      difficulty: 'MEDIUM',
      tags: ['media', 'journalism', 'pioneers'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'बाळशास्त्री जांभेकर (Balshastri Jambhekar)', hi: 'बालशास्त्री जांभेकर', en: 'Balshastri Jambhekar' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'गोपाळ गणेश आगरकर (Gopal Ganesh Agarkar)', hi: 'गोपाल गणेश आगरकर', en: 'Gopal Ganesh Agarkar' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'लोकमान्य बाळ गंगाधर टिळक (Lokmanya Tilak)', hi: 'लोकमान्य तिलक', en: 'Lokmanya Tilak' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'महात्मा ज्योतिराव फुले (Jyotirao Phule)', hi: 'महात्मा ज्योतिराव फुले', en: 'Mahatma Jyotirao Phule' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: बाळशास्त्री जांभेकर (त्यामुळे ६ जानेवारी हा मराठी पत्रकार दिन साजरा होतो)',
          hi: 'विकल्प ए: बालशास्त्री जांभेकर (6 जनवरी को मराठी पत्रकारिता दिवस मनाया जाता है)',
          en: 'Option A: Balshastri Jambhekar (Hence 6 January is observed as Marathi Journalism Day)',
        },
        hostNotes: {
          mr: 'संचालक टीप: दर्पण हे मराठी आणि इंग्रजी अशा दोन्ही भाषांतून प्रसिद्ध होणारे वृत्तपत्र होते.',
          hi: 'संचालक टिप्पणी: दर्पण मराठी और अंग्रेजी दोनों भाषाओं में छपता था।',
          en: 'Conductor Note: Darpan was published bilingual in parallel columns of Marathi and English.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 5. PICTURE
    {
      id: 'demo-q-5-PICTURE',
      typeId: 'PICTURE',
      prompt: {
        mr: 'महाराष्ट्राचा राज्य प्राणी असलेला ‘शेकरू’ (मोठी खार) प्रामुख्याने कोणत्या अभयारण्यात आढळतो?',
        hi: 'महाराष्ट्र का राज्य पशु ‘शेकरू’ (विशालकाय गिलहरी) मुख्य रूप से किस वन्यजीव अभयारण्य में पाया जाता है?',
        en: 'The Indian Giant Squirrel (\'Shekru\'), the state animal of Maharashtra, is famously preserved in which sanctuary?',
      },
      subjectTag: 'Environment & Wildlife',
      difficulty: 'EASY',
      tags: ['wildlife', 'nature', 'sanctuary'],
      mediaAssetId: 'shekru-squirrel.jpg',
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'भीमाशंकर अभयारण्य, पुणे (Bhimashankar)', hi: 'भीमाशंकर अभयारण्य, पुणे', en: 'Bhimashankar Sanctuary, Pune' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'ताडोबा राष्ट्रीय उद्यान, चंद्रपूर (Tadoba)', hi: 'ताडोबा राष्ट्रीय उद्यान', en: 'Tadoba National Park, Chandrapur' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'कर्नाळा पक्षी अभयारण्य, रायगड (Karnala)', hi: 'कर्नाला पक्षी अभयारण्य', en: 'Karnala Bird Sanctuary, Raigad' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'राधानगरी अभयारण्य, कोल्हापूर (Radhanagari)', hi: 'राधानगरी अभयारण्य', en: 'Radhanagari Sanctuary, Kolhapur' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: भीमाशंकर वन्यजीव अभयारण्य (पुणे जिल्हा)',
          hi: 'विकल्प ए: भीमाशंकर वन्यजीव अभयारण्य (पुणे)',
          en: 'Option A: Bhimashankar Wildlife Sanctuary (Pune District)',
        },
        hostNotes: {
          mr: 'संचालक टीप: शेकरू ही झाडांच्या उंच फांद्यांवर राहणारी लांब शेपटीची वैशिष्ट्यपूर्ण खार आहे.',
          hi: 'संचालक टिप्पणी: शेकरू ऊँचे पेड़ों पर रहने वाली खूबसूरत बड़ी गिलहरी है।',
          en: 'Conductor Note: The Shekru can make leaps of up to 6 meters between forest canopies.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 6. AUDIO_VIDEO
    {
      id: 'demo-q-6-AUDIO_VIDEO',
      typeId: 'AUDIO_VIDEO',
      prompt: {
        mr: 'भारतरत्न पंडित भीमसेन जोशी हे भारतीय शास्त्रीय संगीताच्या कोणत्या प्रसिद्ध घराण्याचे अध्वर्यू होते?',
        hi: 'भारत रत्न पंडित भीमसेन जोशी हिंदुस्तानी शास्त्रीय संगीत के किस प्रसिद्ध घराने के अग्रणी गायक थे?',
        en: 'Bharat Ratna Pandit Bhimsen Joshi was the foremost doyen of which classical music Gharana?',
      },
      subjectTag: 'Music & Arts',
      difficulty: 'MEDIUM',
      tags: ['music', 'bharat-ratna', 'classical'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'किराणा घराणे (Kirana Gharana)', hi: 'किराना घराना', en: 'Kirana Gharana' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'ग्वालियर घराणे (Gwalior Gharana)', hi: 'ग्वालियर घराना', en: 'Gwalior Gharana' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'जयपूर-अत्रौली घराणे (Jaipur Gharana)', hi: 'जयपुर घराना', en: 'Jaipur-Atrauli Gharana' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'आग्रा घराणे (Agra Gharana)', hi: 'आगरा घराना', en: 'Agra Gharana' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: किराणा घराणे (सवाई गंधर्वांचे पट्टशिष्य, २००८ मध्ये भारतरत्न प्राप्त)',
          hi: 'विकल्प ए: किराना घराना (2008 में भारत रत्न से सम्मानित)',
          en: 'Option A: Kirana Gharana (Disciple of Sawai Gandharva, awarded Bharat Ratna in 2008)',
        },
        hostNotes: {
          mr: 'संचालक टीप: पंडितजींचे ‘मिले सूर मेरा तुम्हारा’ आणि ‘संतवाणी’ आजही अवघ्या भारताच्या हृदयात गुंजत आहे.',
          hi: 'संचालक टिप्पणी: उनका ‘मिले सुर मेरा तुम्हारा’ आज भी घर-घर में प्रसिद्ध है।',
          en: 'Conductor Note: He popularized devotional Abhangs and established the annual Sawai Gandharva festival.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 7. MATCH
    {
      id: 'demo-q-7-MATCH',
      typeId: 'MATCH',
      prompt: {
        mr: 'योग्य जोडी निवडा: ऐतिहासिक किल्ले आणि त्यांचे जिल्हे (Match Forts with Districts):',
        hi: 'सही जोड़ी चुनें: ऐतिहासिक किले और उनके संबंधित जिले:',
        en: 'Choose the correct match: Historic forts of Maharashtra and their districts:',
      },
      subjectTag: 'Geography & Forts',
      difficulty: 'MEDIUM',
      tags: ['geography', 'forts', 'districts'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'सिंहगड-पुणे, पन्हाळा-कोल्हापूर, देवगिरी-छ.संभाजीनगर', hi: 'सिंहगढ़-पुणे, पन्हाळा-कोल्हापुर, देवगिरि-छ.संभाजीनगर', en: 'Sinhagad-Pune, Panhala-Kolhapur, Devgiri-Sambhajinagar' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'सिंहगड-नाशिक, पन्हाळा-पुणे, देवगिरी-रायगड', hi: 'सिंहगढ़-नासिक, पन्हाळा-पुणे, देवगिरि-रायगढ़', en: 'Sinhagad-Nashik, Panhala-Pune, Devgiri-Raigad' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'सिंहगड-सातारा, पन्हाळा-ठाणे, देवगिरी-नागपूर', hi: 'सिंहगढ़-सतारा, पन्हाळा-ठाणे, देवगिरि-नागपुर', en: 'Sinhagad-Satara, Panhala-Thane, Devgiri-Nagpur' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'सिंहगड-कोल्हापूर, पन्हाळा-पुणे, देवगिरी-रत्नागिरी', hi: 'सिंहगढ़-कोल्हापुर, पन्हाळा-पुणे, देवगिरि-रत्नागिरी', en: 'Sinhagad-Kolhapur, Panhala-Pune, Devgiri-Ratnagiri' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: सिंहगड (पुणे), पन्हाळगड (कोल्हापूर), दौलताबाद/देवगिरी (छत्रपती संभाजीनगर)',
          hi: 'विकल्प ए: सिंहगढ़ (पुणे), पन्हाळा (कोल्हापुर), देवगिरि (छत्रपति संभाजीनगर)',
          en: 'Option A: Sinhagad (Pune), Panhala (Kolhapur), Devgiri (Chhatrapati Sambhajinagar)',
        },
        hostNotes: {
          mr: 'संचालक टीप: पन्हाळा किल्ला छत्रपती शिवाजी महाराजांच्या पावनखिंड संग्रामाशी जोडलेला आहे.',
          hi: 'संचालक टिप्पणी: पन्हाळा किला पावनखिंड के ऐतिहासिक बलिदान से जुड़ा है।',
          en: 'Conductor Note: Panhala is linked to Baji Prabhu Deshpande’s historic stand at Pavankhind.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 8. RAPID_FIRE
    {
      id: 'demo-q-8-RAPID_FIRE',
      typeId: 'RAPID_FIRE',
      prompt: {
        mr: 'रॅपिड फायर: आशियातील पहिले व्यावसायिक अणुऊर्जा केंद्र (Atomic Power Station) ‘तारापूर’ कोणत्या जिल्ह्यात आहे?',
        hi: 'रैपिड फायर: एशिया का पहला वाणिज्यिक परमाणु ऊर्जा केंद्र ‘तारापुर’ किस जिले में स्थित है?',
        en: 'Rapid Fire: In which district is Asia’s first commercial nuclear power station, Tarapur, situated?',
      },
      subjectTag: 'Energy & Science',
      difficulty: 'HARD',
      tags: ['nuclear', 'science', 'palghar'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'पालघर जिल्हा (Palghar)', hi: 'पालघर जिला', en: 'Palghar District' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'ठाणे जिल्हा (Thane)', hi: 'ठाणे जिला', en: 'Thane District' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'रत्नागिरी जिल्हा (Ratnagiri)', hi: 'रत्नागिरी जिला', en: 'Ratnagiri District' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'रायगड जिल्हा (Raigad)', hi: 'रायगढ़ जिला', en: 'Raigad District' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: पालघर जिल्हा (पूर्वीच्या ठाणे जिल्ह्याचे विभाजन होऊन २०१४ मध्ये पालघर बनले)',
          hi: 'विकल्प ए: पालघर जिला (2014 में ठाणे से अलग होकर नया जिला बना)',
          en: 'Option A: Palghar District (Carved out of Thane as 36th district of Maharashtra in 2014)',
        },
        hostNotes: {
          mr: 'संचालक टीप: २८ ऑक्टोबर १९६९ रोजी अमेरिकेच्या सहकार्याने तारापूर अणुऊर्जा केंद्र सुरू झाले.',
          hi: 'संचालक टिप्पणी: 28 अक्टूबर 1969 को तारापुर शुरू हुआ था।',
          en: 'Conductor Note: Commissioned in October 1969 with two boiling water reactor units.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 9. OPEN_ENDED
    {
      id: 'demo-q-9-OPEN_ENDED',
      typeId: 'OPEN_ENDED',
      prompt: {
        mr: 'भारतीय संविधानाच्या मसुदा समितीचे (Drafting Committee) अध्यक्ष कोण होते?',
        hi: 'भारतीय संविधान की मसौदा समिति (प्रारूप समिति) के अध्यक्ष कौन थे?',
        en: 'Who served as the Chairman of the Drafting Committee of the Constitution of India?',
      },
      subjectTag: 'Civics & Polity',
      difficulty: 'EASY',
      tags: ['constitution', 'ambedkar', 'polity'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'डॉ. बाबासाहेब आंबेडकर (Dr. B. R. Ambedkar)', hi: 'डॉ. बी. आर. आंबेडकर', en: 'Dr. B. R. Ambedkar' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'डॉ. राजेंद्र प्रसाद (Dr. Rajendra Prasad)', hi: 'डॉ. राजेंद्र प्रसाद', en: 'Dr. Rajendra Prasad' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'पंडित जवाहरलाल नेहरू (Pt. Jawaharlal Nehru)', hi: 'पंडित जवाहरलाल नेहरू', en: 'Pt. Jawaharlal Nehru' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'सरदार वल्लभभाई पटेल (Sardar Patel)', hi: 'सरदार वल्लभभाई पटेल', en: 'Sardar Vallabhbhai Patel' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: भारतरत्न डॉ. बाबासाहेब आंबेडकर (भारतीय राज्यघटनेचे शिल्पकार)',
          hi: 'विकल्प ए: भारत रत्न डॉ. बी. आर. आंबेडकर (संविधान निर्माता)',
          en: 'Option A: Bharat Ratna Dr. B. R. Ambedkar (Chief Architect of the Indian Constitution)',
        },
        hostNotes: {
          mr: 'संचालक टीप: २९ ऑगस्ट १९४७ रोजी डॉ. आंबेडकरांच्या अध्यक्षतेखाली ७ सदस्यीय मसुदा समिती स्थापन झाली.',
          hi: 'संचालक टिप्पणी: 29 अगस्त 1947 को 7 सदस्यीय प्रारूप समिति का गठन हुआ था।',
          en: 'Conductor Note: Formed on 29 August 1947, finalizing the world’s longest written constitution.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 10. SEQUENCE
    {
      id: 'demo-q-10-SEQUENCE',
      typeId: 'SEQUENCE',
      prompt: {
        mr: 'छत्रपती शिवाजी महाराजांच्या कारकिर्दीतील घटनांचा योग्य कालानुक्रम कोणता आहे?',
        hi: 'छत्रपति शिवाजी महाराज के जीवन काल की ऐतिहासिक घटनाओं का सही कालानुक्रम कौन सा है?',
        en: 'Which is the correct chronological sequence of these landmark events in Maratha history?',
      },
      subjectTag: 'Chronology',
      difficulty: 'HARD',
      tags: ['history', 'timeline', 'maratha'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: '१६५९ (प्रतापगड) ➔ १६६५ (पुरंदर) ➔ १६७० (सिंहगड) ➔ १६७४ (राज्याभिषेक)', hi: '1659 (प्रतापगढ़) ➔ 1665 (पुरंदर) ➔ 1670 (सिंहगढ़) ➔ 1674 (राज्याभिषेक)', en: '1659 (Pratapgad) ➔ 1665 (Purandar) ➔ 1670 (Sinhagad) ➔ 1674 (Coronation)' } },
        { optionId: 'B', displayKey: 'B', label: { mr: '१६६५ (पुरंदर) ➔ १६५९ (प्रतापगड) ➔ १६७४ (राज्याभिषेक) ➔ १६७० (सिंहगड)', hi: '1665 (पुरंदर) ➔ 1659 (प्रतापगढ़) ➔ 1674 (राज्याभिषेक) ➔ 1670 (सिंहगढ़)', en: '1665 (Purandar) ➔ 1659 (Pratapgad) ➔ 1674 (Coronation) ➔ 1670 (Sinhagad)' } },
        { optionId: 'C', displayKey: 'C', label: { mr: '१६७० (सिंहगड) ➔ १६५९ (प्रतापगड) ➔ १६६५ (पुरंदर) ➔ १६७४ (राज्याभिषेक)', hi: '1670 (सिंहगढ़) ➔ 1659 (प्रतापगढ़) ➔ 1665 (पुरंदर) ➔ 1674 (राज्याभिषेक)', en: '1670 (Sinhagad) ➔ 1659 (Pratapgad) ➔ 1665 (Purandar) ➔ 1674 (Coronation)' } },
        { optionId: 'D', displayKey: 'D', label: { mr: '१६५९ (प्रतापगड) ➔ १६७४ (राज्याभिषेक) ➔ १६६५ (पुरंदर) ➔ १६७० (सिंहगड)', hi: '1659 (प्रतापगढ़) ➔ 1674 (राज्याभिषेक) ➔ 1665 (पुरंदर) ➔ 1670 (सिंहगढ़)', en: '1659 (Pratapgad) ➔ 1674 (Coronation) ➔ 1665 (Purandar) ➔ 1670 (Sinhagad)' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: १६५९ (प्रतापगड युद्ध) ➔ १६६५ (पुरंदरचा तह) ➔ १६७० (सिंहगड विजय) ➔ १६७४ (राज्याभिषेक)',
          hi: 'विकल्प ए: 1659 (प्रतापगढ़) ➔ 1665 (पुरंदर) ➔ 1670 (सिंहगढ़) ➔ 1674 (राज्याभिषेक)',
          en: 'Option A: 1659 (Pratapgad) ➔ 1665 (Purandar) ➔ 1670 (Sinhagad) ➔ 1674 (Coronation)',
        },
        hostNotes: {
          mr: 'संचालक टीप: अफजलखान वध (१० नोव्हेंबर १६५९), मिर्झाराजांसोबत तह (१६६५), तानाजी मालुसरेंचे शौर्य (४ फेब्रुवारी १६७०).',
          hi: 'संचालक टिप्पणी: तानाजी मालुसरे का सिंहगढ़ विजय 1670 और राज्याभिषेक 1674 में हुआ।',
          en: 'Conductor Note: Afzal Khan defeat (1659), Purandar treaty (1665), Sinhagad conquest (1670), Coronation (1674).',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 11. PIC_REVEAL
    {
      id: 'demo-q-11-PIC_REVEAL',
      typeId: 'PIC_REVEAL',
      prompt: {
        mr: 'चौकटी उलगडून ओळखा: एकाच अखंड खडकात कोरलेले जगातील सर्वात भव्य ‘कैलास मंदिर’ कोठे वसलेले आहे?',
        hi: 'टाइल्स खोलकर पहचानें: एक ही अखंड चट्टान को तराशकर बना विश्वप्रसिद्ध ‘कैलाश मंदिर’ कहाँ स्थित है?',
        en: 'Reveal the tiles and identify: Where is the monolithic rock-cut Kailasa Temple located?',
      },
      subjectTag: 'Architecture & Wonder',
      difficulty: 'MEDIUM',
      tags: ['ellora', 'kailasa', 'monolithic'],
      mediaAssetId: 'kailasa-temple-ellora.jpg',
      visualRevealConfig: { rows: 3, cols: 3 },
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'वेरूळ लेणी क्र. १६, छ. संभाजीनगर (Ellora Cave 16)', hi: 'एलोरा गुफा सं. 16', en: 'Ellora Cave 16 (Kailasa)' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'अजिंठा लेणी क्र. १ (Ajanta Cave 1)', hi: 'अजंता गुफा सं. 1', en: 'Ajanta Cave 1' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'एलिफंटा लेणी, उरण (Elephanta Caves)', hi: 'एलिफेंटा गुफाएं', en: 'Elephanta Caves' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'कार्ले लेणी, लोणावळा (Karla Caves)', hi: 'कार्ला गुफाएं', en: 'Karla Caves, Lonavala' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: वेरूळ लेणी क्र. १६ (राष्ट्रकूट राजा कृष्ण प्रथम यांनी ८ व्या शतकात निर्माण केले)',
          hi: 'विकल्प ए: एलोरा गुफा सं. 16 (राष्ट्रकूट राजा कृष्ण प्रथम द्वारा 8वीं शताब्दी में निर्मित)',
          en: 'Option A: Ellora Cave 16 (Constructed under Rashtrakuta King Krishna I in 8th century CE)',
        },
        hostNotes: {
          mr: 'संचालक टीप: हे मंदिर वरून खाली अशा दिशेने अखंड कातळात कोरलेले जगातील एकमेव आश्चर्य आहे.',
          hi: 'संचालक टिप्पणी: यह मंदिर ऊपर से नीचे की ओर चट्टान तराशकर बनाया गया वास्तुकला का चमत्कार है।',
          en: 'Conductor Note: Carved top-down from an enormous basalt cliff, removing over 200,000 tonnes of rock.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 12. CLUES
    {
      id: 'demo-q-12-CLUES',
      typeId: 'CLUES',
      prompt: {
        mr: 'संकेतांवरून महान विभूती ओळखा (Identify the Legendary Personality from Clues):',
        hi: 'संकेतों के आधार पर महान विभूति की पहचान करें:',
        en: 'Identify the legendary personality using progressive clues (30, 20, 10 pts):',
      },
      subjectTag: 'Inspiration & Pioneers',
      difficulty: 'MEDIUM',
      tags: ['clues', 'personality', 'kalam'],
      clues: [
        {
          mr: 'संकेत १ (३० गुण): मी भारताचा ११ वा राष्ट्रपती होतो; मला ‘मिसाईल मॅन’ म्हणून गौरवले जाते.',
          hi: 'संकेत 1 (30 अंक): मैं भारत का 11वां राष्ट्रपति था; मुझे ‘मिसाइल मैन’ के नाम से जाना जाता है।',
          en: 'Clue 1 (30 pts): I served as the 11th President of India and am revered as the \'Missile Man\'.',
        },
        {
          mr: 'संकेत २ (२० गुण): माझे आत्मचरित्र ‘अग्निपंख’ (Wings of Fire) हे युवकांचे दीपस्तंभ आहे.',
          hi: 'संकेत 2 (20 अंक): मेरी आत्मकथा ‘विंग्स ऑफ फायर’ (अग्नि की उड़ान) विश्वप्रसिद्ध है।',
          en: 'Clue 2 (20 pts): My autobiography \'Wings of Fire\' has inspired millions of youth worldwide.',
        },
        {
          mr: 'संकेत ३ (१० गुण): माझा जन्मदिवस १५ ऑक्टोबर हा संपूर्ण महाराष्ट्रात ‘वाचन प्रेरणा दिन’ म्हणून साजरा केला जातो.',
          hi: 'संकेत 3 (10 अंक): मेरा जन्मदिन 15 अक्टूबर पूरे महाराष्ट्र में ‘वाचन प्रेरणा दिवस’ के रूप में मनाया जाता है।',
          en: 'Clue 3 (10 pts): My birthday on 15 October is celebrated across schools as \'Vachan Prerana Din\'.',
        },
      ],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'डॉ. ए. पी. जे. अब्दुल कलाम (Dr. A. P. J. Abdul Kalam)', hi: 'डॉ. ए. पी. जे. अब्दुल कलाम', en: 'Dr. A. P. J. Abdul Kalam' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'डॉ. होमी भाभा (Dr. Homi Bhabha)', hi: 'डॉ. होमी भाभा', en: 'Dr. Homi Bhabha' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'डॉ. विक्रम साराभाई (Dr. Vikram Sarabhai)', hi: 'डॉ. विक्रम साराभाई', en: 'Dr. Vikram Sarabhai' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'डॉ. सी. व्ही. रामन (Dr. C. V. Raman)', hi: 'डॉ. सी. वी. रमन', en: 'Dr. C. V. Raman' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: भारतरत्न डॉ. ए. पी. जे. अब्दुल कलाम (जनतेचे राष्ट्रपती)',
          hi: 'विकल्प ए: भारत रत्न डॉ. ए. पी. जे. अब्दुल कलाम (जनता के राष्ट्रपति)',
          en: 'Option A: Bharat Ratna Dr. A. P. J. Abdul Kalam (People’s President)',
        },
        hostNotes: {
          mr: 'संचालक टीप: डॉ. कलाम यांचा जन्म १५ ऑक्टोबर १९३१ रोजी रामेश्वरम (तमिळनाडू) येथे झाला होता.',
          hi: 'संचालक टिप्पणी: डॉ. कलाम का जन्म 15 अक्टूबर 1931 को रामेश्वरम में हुआ था।',
          en: 'Conductor Note: 15 October promotes reading habits among students across Maharashtra.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 13. WORD_REVEAL
    {
      id: 'demo-q-13-WORD_REVEAL',
      typeId: 'WORD_REVEAL',
      prompt: {
        mr: 'अक्षरे उलगडून ओळखा: महाराष्ट्रातील सर्वोच्च पर्वत शिखर कोणते?',
        hi: 'अक्षर खोलकर पहचानें: महाराष्ट्र राज्य की सबसे ऊँची पर्वत चोटी कौन सी है?',
        en: 'Reveal the graphemes: Which is the highest mountain peak in Maharashtra?',
      },
      subjectTag: 'Geography & Peaks',
      difficulty: 'EASY',
      tags: ['peak', 'kalsubai', 'geography'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'कळसूबाई शिखर (Kalsubai Peak)', hi: 'कलसुबाई शिखर', en: 'Kalsubai Peak' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'साल्हेर शिखर (Salher Peak)', hi: 'साल्हेर शिखर', en: 'Salher Peak' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'महाबळेश्वर शिखर (Wilson Point)', hi: 'महाबलेश्वर शिखर', en: 'Mahabaleshwar' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'हरिश्चंद्रगड (Harishchandragad)', hi: 'हरिश्चंद्रगढ़', en: 'Harishchandragad' } },
      ],
      wordGraphemeSlots: [
        { index: 0, character: 'क', isSpace: false, isRevealed: true },
        { index: 1, character: 'ळ', isSpace: false, isRevealed: false },
        { index: 2, character: 'सू', isSpace: false, isRevealed: true },
        { index: 3, character: 'बा', isSpace: false, isRevealed: false },
        { index: 4, character: 'ई', isSpace: false, isRevealed: true },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: कळसूबाई शिखर (समुद्रसपाटीपासून उंची: १,६४६ मीटर / ५,४०० फूट)',
          hi: 'विकल्प ए: कलसुबाई शिखर (ऊंचाई: 1,646 मीटर, अहमदनगर जिला)',
          en: 'Option A: Kalsubai Peak (Height: 1,646 meters / 5,400 feet in Western Ghats)',
        },
        hostNotes: {
          mr: 'संचालक टीप: हे शिखर अहमदनगर (अहिल्यानगर) जिल्ह्यातील अकोले तालुक्यात सह्याद्री पर्वतरांगेत आहे.',
          hi: 'संचालक टिप्पणी: यह चोटी पश्चिमी घाट के कलसुबाई-हरिश्चंद्रगढ़ वन्यजीव अभयारण्य में स्थित है।',
          en: 'Conductor Note: Situated in the Kalsubai Harishchandragad Wildlife Sanctuary.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 14. NUMBER
    {
      id: 'demo-q-14-NUMBER',
      typeId: 'NUMBER',
      prompt: {
        mr: 'संख्या अंदाज: संयुक्त महाराष्ट्र चळवळीनंतर महाराष्ट्र राज्याची अधिकृत स्थापना कोणत्या वर्षी झाली?',
        hi: 'संख्या अनुमान: संयुक्त महाराष्ट्र आंदोलन के पश्चात महाराष्ट्र राज्य की स्थापना किस वर्ष हुई?',
        en: 'Numerical Target: In which year was the state of Maharashtra officially formed?',
      },
      subjectTag: 'Modern History',
      difficulty: 'EASY',
      tags: ['maharashtra-din', '1960', 'history'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: '१९६० (1 May 1960)', hi: '1960 (1 मई 1960)', en: '1960 (1 May 1960)' } },
        { optionId: 'B', displayKey: 'B', label: { mr: '१९४७ (15 Aug 1947)', hi: '1947', en: '1947' } },
        { optionId: 'C', displayKey: 'C', label: { mr: '१९५६ (State Reorg Act)', hi: '1956', en: '1956' } },
        { optionId: 'D', displayKey: 'D', label: { mr: '१९६२ (First Assembly)', hi: '1962', en: '1962' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        numericTarget: 1960,
        numericTolerance: 0,
        officialAnswerDisplay: {
          mr: 'पर्याय अ: १ मे १९६० (कामगार दिन व महाराष्ट्र दिन)',
          hi: 'विकल्प ए: 1 मई 1960 (महाराष्ट्र दिवस)',
          en: 'Option A: 1 May 1960 (Celebrated as Maharashtra Day & International Workers\' Day)',
        },
        hostNotes: {
          mr: 'संचालक टीप: पंडित नेहरूंच्या हस्ते मुंबईत राज्याची घोषणा झाली आणि यशवंतराव चव्हाण पहिले मुख्यमंत्री बनले.',
          hi: 'संचालक टिप्पणी: यशवंतराव चव्हाण महाराष्ट्र के प्रथम मुख्यमंत्री बने थे।',
          en: 'Conductor Note: Yashwantrao Chavan was sworn in as the first Chief Minister of Maharashtra.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 15. WAGER
    {
      id: 'demo-q-15-WAGER',
      typeId: 'WAGER',
      prompt: {
        mr: 'बाजी फेरी (Wager Risk): भारताची राष्ट्रीय अंतराळ संशोधन संस्था ‘इस्रो’ (ISRO) चे मुख्यालय कोणत्या शहरात आहे?',
        hi: 'दांव राउंड (Wager Risk): भारतीय अंतरिक्ष अनुसंधान संगठन (ISRO) का मुख्यालय किस शहर में स्थित है?',
        en: 'Wager Risk Round: In which city is the headquarters of ISRO (Indian Space Research Organisation) located?',
      },
      subjectTag: 'Science & Governance',
      difficulty: 'MEDIUM',
      tags: ['isro', 'space', 'bengaluru'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'बंगळुरू, कर्नाटक (Bengaluru)', hi: 'बेंगलुरु (Bengaluru)', en: 'Bengaluru, Karnataka' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'नवी दिल्ली (New Delhi)', hi: 'नई दिल्ली (New Delhi)', en: 'New Delhi' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'श्रीहरिकोटा, आंध्र प्रदेश (Sriharikota)', hi: 'श्रीहरिकोटा', en: 'Sriharikota, AP' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'तिरुवनंतपुरम, केरळ (Thiruvananthapuram)', hi: 'तिरुवनंतपुरम', en: 'Thiruvananthapuram, Kerala' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        wagerBounds: { minStakeHalfPoints: 10, maxStakeHalfPoints: 60 },
        officialAnswerDisplay: {
          mr: 'पर्याय अ: बंगळुरू (अंतराळ भवन) — प्रक्षेपण केंद्र मात्र श्रीहरिकोटा (SDSC) येथे आहे',
          hi: 'विकल्प ए: बेंगलुरु (अंतरिक्ष भवन)',
          en: 'Option A: Bengaluru (Antariksh Bhavan) — Launch port is Satish Dhawan Space Centre at Sriharikota',
        },
        hostNotes: {
          mr: 'संचालक टीप: इस्रोची स्थापना १५ ऑगस्ट १९६९ रोजी डॉ. विक्रम साराभाई यांच्या नेतृत्वाखाली झाली.',
          hi: 'संचालक टिप्पणी: 15 अगस्त 1969 को डॉ. विक्रम साराभाई के नेतृत्व में इसरो की स्थापना हुई।',
          en: 'Conductor Note: Founded on 15 August 1969 by Dr. Vikram Sarabhai.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 16. ODD_ONE_OUT
    {
      id: 'demo-q-16-ODD_ONE_OUT',
      typeId: 'ODD_ONE_OUT',
      prompt: {
        mr: 'गटात न बसणारा पर्याय ओळखा: खालीलपैकी कोणती नदी पश्चिमेकडे (अरबी समुद्राला) वाहणारी पश्चिमवाहिनी नदी आहे?',
        hi: 'विषम विकल्प पहचानें: निम्नलिखित में से कौन सी नदी पश्चिम की ओर (अरब सागर में) बहने वाली नदी है?',
        en: 'Identify the Odd One Out: Which of the following is a west-flowing river that drains into the Arabian Sea?',
      },
      subjectTag: 'Physical Geography',
      difficulty: 'HARD',
      tags: ['rivers', 'tapi', 'geography'],
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'तापी नदी (Tapi River)', hi: 'तापी नदी (Tapi)', en: 'Tapi River' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'गोदावरी नदी (Godavari River)', hi: 'गोदावरी नदी', en: 'Godavari River' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'कृष्णा नदी (Krishna River)', hi: 'कृष्णा नदी', en: 'Krishna River' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'भीमा नदी (Bhima River)', hi: 'भीमा नदी', en: 'Bhima River' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: तापी नदी (तापी व नर्मदा या पश्चिमवाहिनी आहेत; गोदावरी, कृष्णा व भीमा या बंगालच्या उपसागराला मिळतात)',
          hi: 'विकल्प ए: तापी नदी (तापी और नर्मदा पश्चिम वाहिनी हैं; गोदावरी, कृष्णा, भीमा पूर्व वाहिनी हैं)',
          en: 'Option A: Tapi River (Tapi & Narmada flow west into Arabian Sea; others flow east into Bay of Bengal)',
        },
        hostNotes: {
          mr: 'संचालक टीप: गोदावरी महाराष्ट्रातील सर्वात लांब नदी असून तिचा उगम नाशिकच्या त्र्यंबकेश्वर येथे होतो.',
          hi: 'संचालक टिप्पणी: गोदावरी नदी त्र्यंबकेश्वर से निकलकर पूर्व की ओर बहती है।',
          en: 'Conductor Note: Godavari is known as Dakshin Ganga, originating at Trimbakeshwar.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },

    // 17. IDENTIFY
    {
      id: 'demo-q-17-IDENTIFY',
      typeId: 'IDENTIFY',
      prompt: {
        mr: 'ओळखा पाहू: महाराष्ट्र शासनाने अधिकृत राज्य फुलपाखरू (State Butterfly) म्हणून कोणास घोषित केले आहे?',
        hi: 'पहचानें: महाराष्ट्र सरकार ने आधिकारिक राज्य तितली (State Butterfly) के रूप में किसे घोषित किया है?',
        en: 'Identify: Which species has been declared as the official State Butterfly of Maharashtra?',
      },
      subjectTag: 'Nature & Symbols',
      difficulty: 'EASY',
      tags: ['butterfly', 'blue-mormon', 'state-symbols'],
      mediaAssetId: 'hariyal-green-pigeon.jpg',
      options: [
        { optionId: 'A', displayKey: 'A', label: { mr: 'ब्लू मॉर्मॉन (Blue Mormon)', hi: 'ब्लू मॉर्मन (Blue Mormon)', en: 'Blue Mormon (Papilio polymnestor)' } },
        { optionId: 'B', displayKey: 'B', label: { mr: 'कॉमन नवाब (Common Nawab)', hi: 'कॉमन नवाब', en: 'Common Nawab' } },
        { optionId: 'C', displayKey: 'C', label: { mr: 'टायगर बटरफ्लाय (Plain Tiger)', hi: 'प्लेन टाइगर', en: 'Plain Tiger Butterfly' } },
        { optionId: 'D', displayKey: 'D', label: { mr: 'गोल्डन बर्डविंग (Golden Birdwing)', hi: 'गोल्डन बर्डविंग', en: 'Golden Birdwing' } },
      ],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: {
          mr: 'पर्याय अ: ब्लू मॉर्मॉन (राज्य फुलपाखरू घोषित करणारे महाराष्ट्र हे देशातील पहिले राज्य ठरले)',
          hi: 'विकल्प ए: ब्लू मॉर्मन (राज्य तितली घोषित करने वाला महाराष्ट्र देश का पहला राज्य है)',
          en: 'Option A: Blue Mormon (Maharashtra became India\'s first state to declare a state butterfly in 2015)',
        },
        hostNotes: {
          mr: 'संचालक टीप: ब्लू मॉर्मॉन हे मखमली काळ्या रंगावर चमकदार निळ्या रंगाची नक्षी असलेले भव्य फुलपाखरू आहे.',
          hi: 'संचालक टिप्पणी: जून 2015 में राज्य वन्यजीव बोर्ड द्वारा इसे राज्य तितली का दर्जा दिया गया।',
          en: 'Conductor Note: Second largest butterfly in India after the Southern Birdwing.',
        },
      },
      usageCount: 0,
      archived: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },
  ];

  const rounds: RoundConfig[] = [
    {
      id: 'DEMO_R1',
      index: 1,
      title: {
        mr: 'फेरी १: वारसा, इतिहास व सामान्य ज्ञान',
        hi: 'राउंड १: विरासत, इतिहास एवं सामान्य ज्ञान',
        en: 'Round 1: Heritage, History & General Knowledge',
      },
      mode: 'PASS_BOUNCE',
      allocationMode: 'TURN_BASED',
      isEliminationRound: false,
      shuffleOptions: false,
      questionIds: questions.slice(0, 5).map((q) => q.id),
      scoringRule: {
        directCorrectHalfPoints: 20,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 10,
        passBounceWrongHalfPoints: 0,
        maxPasses: 3,
      },
      timerDurationSeconds: 30,
    },
    {
      id: 'DEMO_R2',
      index: 2,
      title: {
        mr: 'फेरी २: दृकश्राव्य, जोड्या लावा व जलद फेरी',
        hi: 'राउंड २: ऑडियो-वीडियो, मिलान एवं रैपिड फायर',
        en: 'Round 2: Audio-Visual, Puzzles & Rapid Fire',
      },
      mode: 'PASS_BOUNCE',
      allocationMode: 'TURN_BASED',
      isEliminationRound: false,
      shuffleOptions: false,
      questionIds: questions.slice(5, 10).map((q) => q.id),
      scoringRule: {
        directCorrectHalfPoints: 30,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 15,
        passBounceWrongHalfPoints: 0,
        maxPasses: 2,
      },
      timerDurationSeconds: 35,
    },
    {
      id: 'DEMO_R3',
      index: 3,
      title: {
        mr: 'फेरी ३: चौकट उलगडा, संकेत व बाद फेरी (Elimination)',
        hi: 'राउंड ३: चित्र-संकेत एवं एलिमिनेशन राउंड',
        en: 'Round 3: Tile Reveal, Clues & Elimination (Top 4 Advance)',
      },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      isEliminationRound: true,
      keepTopN: 4,
      shuffleOptions: false,
      questionIds: questions.slice(10, 14).map((q) => q.id),
      scoringRule: {
        directCorrectHalfPoints: 40,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 20,
        passBounceWrongHalfPoints: 0,
        maxPasses: 0,
      },
      timerDurationSeconds: 40,
    },
    {
      id: 'DEMO_R4',
      index: 4,
      title: {
        mr: 'फेरी ४: बाजी आणि महाअंतिम अजिंक्यपद सामना',
        hi: 'राउंड ४: दांव एवं महाअंतिम चैंपियनशिप',
        en: 'Round 4: Wager Stakes & Grand Championship Finale',
      },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      isEliminationRound: false,
      shuffleOptions: false,
      questionIds: questions.slice(14).map((q) => q.id),
      scoringRule: {
        directCorrectHalfPoints: 50,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 25,
        passBounceWrongHalfPoints: 0,
        maxPasses: 0,
      },
      timerDurationSeconds: 45,
    },
  ];

  return {
    quizId: 'demo-quiz-17-types',
    quizName: 'जिल्हास्तरीय प्रश्नमंजुषा स्पर्धा २०२६ (Live Mock Championship)',
    teams,
    questions,
    rounds,
  };
}
