import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const dbPath = path.join(repoRoot, 'data', 'prashnamanjusha.sqlite');

// Also keep bvm-president.jpg synced to the new high-res portrait
const newPortrait = path.join(repoRoot, 'public', 'assets', 'bvm-president-portrait.jpg');
const legacyPortrait = path.join(repoRoot, 'public', 'assets', 'bvm-president.jpg');
if (fs.existsSync(newPortrait)) {
  fs.copyFileSync(newPortrait, legacyPortrait);
}

const nowIso = new Date().toISOString();
const today = nowIso.slice(0, 10);

function mkMcq(id, subjectTag, difficulty, timer, prompt, opts, correctKey, dyk) {
  const keys = ['A', 'B', 'C', 'D'];
  const options = opts.map((o, idx) => ({
    optionId: keys[idx],
    displayKey: keys[idx],
    label: typeof o === 'string' ? { mr: o, hi: o, en: o } : { mr: o[0], hi: o[1], en: o[2] },
  }));
  const corrOpt = options.find((o) => o.optionId === correctKey) || options[0];
  return {
    id,
    typeId: 'MCQ_SINGLE',
    subjectTag,
    tags: [subjectTag, 'BVM_Teacher_Archive'],
    difficulty,
    timerDurationSeconds: timer,
    autoStartTimer: false,
    sourceOrigin: 'IMPORTED_ARCHIVE',
    version: 1,
    createdAtIso: today,
    updatedAtIso: nowIso,
    prompt: { mr: prompt[0], hi: prompt[1], en: prompt[2] },
    options,
    secretPayload: {
      correctOptionIds: [correctKey],
      officialAnswerDisplay: {
        mr: `पर्याय ${correctKey}: ${corrOpt.label.mr}`,
        hi: `विकल्प ${correctKey}: ${corrOpt.label.hi}`,
        en: `Option ${correctKey}: ${corrOpt.label.en}`,
      },
      didYouKnow: dyk ? { mr: dyk[0], hi: dyk[1], en: dyk[2] } : undefined,
    },
  };
}

function mkOpen(id, subjectTag, difficulty, timer, prompt, answer, dyk) {
  return {
    id,
    typeId: 'OPEN_ENDED',
    subjectTag,
    tags: [subjectTag, 'BVM_Teacher_Archive'],
    difficulty,
    timerDurationSeconds: timer,
    autoStartTimer: false,
    sourceOrigin: 'IMPORTED_ARCHIVE',
    version: 1,
    createdAtIso: today,
    updatedAtIso: nowIso,
    prompt: { mr: prompt[0], hi: prompt[1], en: prompt[2] },
    options: [],
    secretPayload: {
      officialAnswerDisplay: { mr: answer[0], hi: answer[1], en: answer[2] },
      didYouKnow: dyk ? { mr: dyk[0], hi: dyk[1], en: dyk[2] } : undefined,
    },
  };
}

// ============================================================================
// PART 1: 60 VERIFIED TRILINGUAL GK, CURRENT AFFAIRS, LITERATURE, GEOGRAPHY & SPORTS
// (Deduplicated from both Unicode & Shree-Lipi teacher docs; verified 2025-2026)
// ============================================================================
const GK_QUESTIONS = [
  mkMcq('BVM_GK_01', 'Sports', 'MEDIUM', 30,
    ['भारतीय क्रिकेट नियामक मंडळाचे (BCCI) विद्यमान सचिव कोण आहेत?', 'भारतीय क्रिकेट कंट्रोल बोर्ड (BCCI) के वर्तमान सचिव कौन हैं?', 'Who is the current Secretary of the Board of Control for Cricket in India (BCCI)?'],
    [['देवजित सैकिया', 'देवजीत सैकिया', 'Devajit Saikia'], ['जय शाह', 'जय शाह', 'Jay Shah'], ['राजीव शुक्ला', 'राजीव शुक्ला', 'Rajeev Shukla'], ['आशिष शेलार', 'आशीष शेलार', 'Ashish Shelar']],
    'A', ['देवजित सैकिया यांनी जानेवारी २०२५ मध्ये BCCI चे सचिव म्हणून पदभार स्वीकारला.', 'देवजीत सैकिया ने जनवरी 2025 में BCCI सचिव का पदभार संभाला।', 'Devajit Saikia assumed office as BCCI Secretary in January 2025, succeeding Jay Shah.']),

  mkMcq('BVM_GK_02', 'Sports', 'MEDIUM', 30,
    ['भारतीय क्रिकेट नियामक मंडळाचे (BCCI) विद्यमान अध्यक्ष कोण आहेत?', 'भारतीय क्रिकेट कंट्रोल बोर्ड (BCCI) के वर्तमान अध्यक्ष कौन हैं?', 'Who is the current President of BCCI?'],
    [['रॉजर बिन्नी', 'रोजर बिन्नी', 'Roger Binny'], ['मिथुन मन्हास', 'मिथुन मन्हास', 'Mithun Manhas'], ['सौरव गांगुली', 'सौरव गांगुली', 'Sourav Ganguly'], ['व्ही. व्ही. एस. लक्ष्मण', 'वी. वी. एस. लक्ष्मण', 'VVS Laxman']],
    'B', ['मिथुन मन्हास यांची सप्टेंबर २०२५ मध्ये BCCI अध्यक्षपदी निवड झाली.', 'मिथुन मन्हास सितंबर 2025 में BCCI अध्यक्ष चुने गए।', 'Mithun Manhas was elected BCCI President in September 2025.']),

  mkMcq('BVM_GK_03', 'Sports', 'EASY', 30,
    ['आंतरराष्ट्रीय क्रिकेट परिषदेचे (ICC) विद्यमान अध्यक्ष कोण आहेत?', 'अंतर्राष्ट्रीय क्रिकेट परिषद (ICC) के वर्तमान अध्यक्ष कौन हैं?', 'Who is the current Chairman of the International Cricket Council (ICC)?'],
    [['ग्रेग बार्कले', 'ग्रेग बार्कले', 'Greg Barclay'], ['जय शाह', 'जय शाह', 'Jay Shah'], ['शशांक मनोहर', 'शशांक मनोहर', 'Shashank Manohar'], ['इम्रान ख्वाजा', 'इमरान ख्वाजा', 'Imran Khwaja']],
    'B', ['जय शाह हे ICC चे आजवरचे सर्वात तरुण अध्यक्ष आहेत.', 'जय शाह ICC के अब तक के सबसे युवा अध्यक्ष हैं।', 'Jay Shah became the youngest Chairman in ICC history in December 2024.']),

  mkMcq('BVM_GK_04', 'Sports', 'MEDIUM', 30,
    ['२०२३–२०२६ दरम्यान भारतीय पुरुष क्रिकेट निवड समितीचे अध्यक्ष म्हणून कोणी काम पाहिले?', '2023–2026 के दौरान भारतीय पुरुष क्रिकेट चयन समिति के अध्यक्ष कौन रहे?', 'Who served as Chairman of the BCCI Senior Men’s Selection Committee (2023–2026)?'],
    [['अजित आगरकर', 'अजीत अगरकर', 'Ajit Agarkar'], ['चेतन शर्मा', 'चेतन शर्मा', 'Chetan Sharma'], ['सुनील जोशी', 'सुनील जोशी', 'Sunil Joshi'], ['एम. एस. के. प्रसाद', 'एम. एस. के. प्रसाद', 'MSK Prasad']],
    'A', ['अजित आगरकर यांनी जुलै २०२३ ते ऑक्टोबर २०२६ पर्यंत मुख्य निवडकर्ता म्हणून काम पाहिले.', 'अजीत अगरकर ने जुलाई 2023 से अक्टूबर 2026 तक मुख्य चयनकर्ता के रूप में कार्य किया।', 'Former India pacer Ajit Agarkar served as BCCI Chief Selector from July 2023 to October 2026.']),

  mkMcq('BVM_GK_05', 'Current Affairs', 'EASY', 30,
    ['महाराष्ट्र राज्याचे विद्यमान महसूलमंत्री कोण आहेत?', 'महाराष्ट्र राज्य के वर्तमान राजस्व मंत्री कौन हैं?', 'Who is the current Revenue Minister of Maharashtra?'],
    [['चंद्रशेखर बावनकुळे', 'चंद्रशेखर बावनकुले', 'Chandrashekhar Bawankule'], ['राधाकृष्ण विखे पाटील', 'राधाकृष्ण विखे पाटिल', 'Radhakrishna Vikhe Patil'], ['गिरीश महाजन', 'गिरीश महाजन', 'Girish Mahajan'], ['सुधीर मुनगंटीवार', 'सुधीर मुनगंटीवार', 'Sudhir Mungantiwar']],
    'A', ['चंद्रशेखर बावनकुळे यांनी डिसेंबर २०२४ मध्ये महाराष्ट्राचे महसूलमंत्री म्हणून कार्यभार स्वीकारला.', 'चंद्रशेखर बावनकुले ने दिसंबर 2024 में महाराष्ट्र के राजस्व मंत्री का पद संभाला।', 'Chandrashekhar Bawankule took charge as Revenue Minister of Maharashtra in the 2024–2026 cabinet.']),

  mkMcq('BVM_GK_06', 'Current Affairs', 'EASY', 30,
    ['महाराष्ट्र राज्याचे विद्यमान शालेय शिक्षणमंत्री कोण आहेत?', 'महाराष्ट्र राज्य के वर्तमान विद्यालयी शिक्षा मंत्री कौन हैं?', 'Who is the current School Education Minister of Maharashtra?'],
    [['दीपक केसरकर', 'दीपक केसरकर', 'Deepak Kesarkar'], ['दादाजी भुसे', 'दादाजी भुसे', 'Dadaji Bhuse'], ['उदय सामंत', 'उदय सामंत', 'Uday Samant'], ['आशिष शेलार', 'आशीष शेलार', 'Ashish Shelar']],
    'B', ['दादाजी भुसे हे महाराष्ट्राचे विद्यमान शालेय शिक्षणमंत्री आहेत.', 'दादाजी भुसे महाराष्ट्र के वर्तमान विद्यालयी शिक्षा मंत्री हैं।', 'Dadaji Bhuse holds the School Education portfolio in Maharashtra.']),

  mkMcq('BVM_GK_07', 'Current Affairs', 'EASY', 30,
    ['महाराष्ट्र राज्याचे विद्यमान उद्योगमंत्री कोण आहेत?', 'महाराष्ट्र राज्य के वर्तमान उद्योग मंत्री कौन हैं?', 'Who is the current Industries Minister of Maharashtra?'],
    [['उदय सामंत', 'उदय सामंत', 'Uday Samant'], ['प्रताप सरनाईक', 'प्रताप सरनाईक', 'Pratap Sarnaik'], ['शंभूराज देसाई', 'शंभूराज देसाई', 'Shambhuraj Desai'], ['धनंजय मुंडे', 'धनंजय मुंडे', 'Dhananjay Munde']],
    'A', ['उदय सामंत यांच्याकडे महाराष्ट्राचे उद्योग व मराठी भाषा खाते आहे.', 'उदय सामंत महाराष्ट्र के उद्योग एवं मराठी भाषा मंत्री हैं।', 'Uday Samant serves as Maharashtra’s Minister of Industries and Marathi Language.']),

  mkMcq('BVM_GK_08', 'Current Affairs', 'EASY', 30,
    ['महाराष्ट्र राज्याचे विद्यमान परिवहनमंत्री कोण आहेत?', 'महाराष्ट्र राज्य के वर्तमान परिवहन मंत्री कौन हैं?', 'Who is the current Transport Minister of Maharashtra?'],
    [['प्रताप सरनाईक', 'प्रताप सरनाईक', 'Pratap Sarnaik'], ['गुलाबराव पाटील', 'गुलाबराव पाटिल', 'Gulabrao Patil'], ['संजय राठोड', 'संजय राठौड़', 'Sanjay Rathod'], ['अतुल सावे', 'अतुल सावे', 'Atul Save']],
    'A', ['प्रताप सरनाईक हे महाराष्ट्र राज्य मार्ग परिवहन महामंडळाचे (ST) अध्यक्षही आहेत.', 'प्रताप सरनाईक महाराष्ट्र राज्य सड़क परिवहन निगम के अध्यक्ष भी हैं।', 'Pratap Sarnaik is Maharashtra’s Transport Minister and MSRTC Chairman.']),

  mkMcq('BVM_GK_09', 'Marathi Literature', 'MEDIUM', 30,
    ['९८ वे अखिल भारतीय मराठी साहित्य संमेलन कोणत्या शहरात पार पडले?', '98वां अखिल भारतीय मराठी साहित्य सम्मेलन किस शहर में आयोजित हुआ?', 'In which city was the 98th Akhil Bharatiya Marathi Sahitya Sammelan held?'],
    [['पुणे', 'पुणे', 'Pune'], ['नवी दिल्ली', 'नई दिल्ली', 'New Delhi'], ['अमळनेर', 'अमलनेर', 'Amalner'], ['नाशिक', 'नासिक', 'Nashik']],
    'B', ['फेब्रुवारी २०२५ मध्ये तब्बल ७० वर्षांनंतर नवी दिल्लीतील विज्ञान भवनात हे संमेलन पार पडले.', 'फरवरी 2025 में 70 वर्षों के बाद नई दिल्ली के विज्ञान भवन में यह सम्मेलन आयोजित हुआ।', 'Held in New Delhi in February 2025 after a gap of 70 years.']),

  mkMcq('BVM_GK_10', 'Marathi Literature', 'MEDIUM', 30,
    ['९८ व्या अखिल भारतीय मराठी साहित्य संमेलनाच्या अध्यक्ष कोण होत्या?', '98वें अखिल भारतीय मराठी साहित्य सम्मेलन की अध्यक्ष कौन थीं?', 'Who was the President of the 98th Akhil Bharatiya Marathi Sahitya Sammelan?'],
    [['डॉ. तारा भवाळकर', 'डॉ. तारा भवालकर', 'Dr. Tara Bhawalkar'], ['डॉ. रवींद्र शोभणे', 'डॉ. रवींद्र शोभने', 'Dr. Ravindra Shobhane'], ['अरुणा ढेरे', 'अरुणा ढेरे', 'Aruna Dhere'], ['भारत सासणे', 'भारत सासने', 'Bharat Sasne']],
    'A', ['ज्येष्ठ लोकसाहित्य अभ्यासक डॉ. तारा भवाळकर या संमेलनाच्या अध्यक्ष होत्या.', 'वरिष्ठ लोकसाहित्य विदुषी डॉ. तारा भवालकर इस सम्मेलन की अध्यक्ष थीं।', 'Renowned folklore scholar Dr. Tara Bhawalkar presided over the 98th Sammelan.']),

  mkMcq('BVM_GK_11', 'Marathi Literature', 'MEDIUM', 30,
    ['९९ वे अखिल भारतीय मराठी साहित्य संमेलन कोणत्या शहरात घेण्यात आले?', '99वां अखिल भारतीय मराठी साहित्य सम्मेलन किस शहर में आयोजित हुआ?', 'In which city was the 99th Akhil Bharatiya Marathi Sahitya Sammelan held?'],
    [['सातारा', 'सतारा', 'Satara'], ['कोल्हापूर', 'कोल्हापुर', 'Kolhapur'], ['नागपूर', 'नागपुर', 'Nagpur'], ['छत्रपती संभाजीनगर', 'छत्रपति संभाजीनगर', 'Chhatrapati Sambhajinagar']],
    'A', ['ऐतिहासिक सातारा शहरात ९९ वे अखिल भारतीय मराठी साहित्य संमेलन पार पडले.', 'ऐतिहासिक सतारा शहर में 99वां मराठी साहित्य सम्मेलन आयोजित हुआ।', 'The historic city of Satara hosted the 99th Akhil Bharatiya Marathi Sahitya Sammelan.']),

  mkMcq('BVM_GK_12', 'Marathi Literature', 'MEDIUM', 30,
    ['९९ व्या अखिल भारतीय मराठी साहित्य संमेलनाचे अध्यक्ष कोण होते?', '99वें अखिल भारतीय मराठी साहित्य सम्मेलन के अध्यक्ष कौन थे?', 'Who was the President of the 99th Akhil Bharatiya Marathi Sahitya Sammelan?'],
    [['विश्वास पाटील', 'विश्वास पाटिल', 'Vishwas Patil'], ['सदानंद मोरे', 'सदानंद मोरे', 'Sadanand More'], ['अच्युत गोडबोले', 'अच्युत गोडबोले', 'Achyut Godbole'], ['लक्ष्मीकांत देशमुख', 'लक्ष्मीकांत देशमुख', 'Laxmikant Deshmukh']],
    'A', ['‘पानिपत’ व ‘झाडाझडती’कार प्रसिद्ध कादंबरीकार विश्वास पाटील हे ९९ व्या संमेलनाचे अध्यक्ष होते.', 'प्रसिद्ध उपन्यासकार विश्वास पाटिल 99वें सम्मेलन के अध्यक्ष थे।', 'Celebrated Marathi novelist Vishwas Patil (author of Panipat) presided over the 99th Sammelan.']),

  mkMcq('BVM_GK_13', 'Current Affairs', 'EASY', 30,
    ['भारताचे विद्यमान संरक्षणमंत्री कोण आहेत?', 'भारत के वर्तमान रक्षा मंत्री कौन हैं?', 'Who is the current Defence Minister of India?'],
    [['राजनाथ सिंह', 'राजनाथ सिंह', 'Rajnath Singh'], ['अमित शाह', 'अमित शाह', 'Amit Shah'], ['मनोहर लाल खट्टर', 'मनोहर लाल खट्टर', 'Manohar Lal Khattar'], ['पीयूष गोयल', 'पीयूष गोयल', 'Piyush Goyal']],
    'A', ['राजनाथ सिंह २०१९ पासून भारताचे संरक्षणमंत्री आहेत.', 'राजनाथ सिंह 2019 से भारत के रक्षा मंत्री हैं।', 'Rajnath Singh has served as India’s Defence Minister since 2019.']),

  mkMcq('BVM_GK_14', 'Current Affairs', 'EASY', 30,
    ['भारताच्या विद्यमान अर्थमंत्री कोण आहेत?', 'भारत की वर्तमान वित्त मंत्री कौन हैं?', 'Who is the current Finance Minister of India?'],
    [['निर्मला सीतारामन', 'निर्मला सीतारमण', 'Nirmala Sitharaman'], ['स्मृती इराणी', 'स्मृति ईरानी', 'Smriti Irani'], ['अन्नपूर्णा देवी', 'अन्नपूर्णा देवी', 'Annapurna Devi'], ['सुषमा स्वराज', 'सुषमा स्वराज', 'Sushma Swaraj']],
    'A', ['निर्मला सीतारामन या भारताच्या पहिल्या पूर्णवेळ महिला अर्थमंत्री आहेत.', 'निर्मला सीतारमण भारत की पहली पूर्णकालिक महिला वित्त मंत्री हैं।', 'Nirmala Sitharaman is India’s first full-time female Finance Minister.']),

  mkMcq('BVM_GK_15', 'Current Affairs', 'EASY', 30,
    ['भारताचे विद्यमान रस्ते वाहतूक व महामार्ग मंत्री कोण आहेत?', 'भारत के वर्तमान सड़क परिवहन एवं राजमार्ग मंत्री कौन हैं?', 'Who is the current Minister of Road Transport and Highways of India?'],
    [['नितीन गडकरी', 'नितिन गडकरी', 'Nitin Gadkari'], ['अश्विनी वैष्णव', 'अश्विनी वैष्णव', 'Ashwini Vaishnaw'], ['ज्योतिरादित्य सिंधिया', 'ज्योतिरादित्य सिंधिया', 'Jyotiraditya Scindia'], ['हरदीप सिंग पुरी', 'हरदीप सिंह पुरी', 'Hardeep Singh Puri']],
    'A', ['नितीन गडकरी हे २०१४ पासून भारताचे रस्ते वाहतूक व महामार्ग मंत्री आहेत.', 'नितिन गडकरी 2014 से भारत के सड़क परिवहन मंत्री हैं।', 'Nitin Gadkari has led the Ministry of Road Transport and Highways since 2014.']),

  mkMcq('BVM_GK_16', 'Current Affairs', 'EASY', 30,
    ['भारताचे विद्यमान परराष्ट्रमंत्री कोण आहेत?', 'भारत के वर्तमान विदेश मंत्री कौन हैं?', 'Who is the current External Affairs Minister of India?'],
    [['डॉ. एस. जयशंकर', 'डॉ. एस. जयशंकर', 'Dr. S. Jaishankar'], ['अजित डोभाल', 'अजीत डोभाल', 'Ajit Doval'], ['विक्रम मिस्री', 'विक्रम मिस्री', 'Vikram Misri'], ['किरेन रिजिजू', 'किरेन रिजिजू', 'Kiren Rijiju']],
    'A', ['डॉ. सुब्रमण्यम जयशंकर हे भारताचे माजी परराष्ट्र सचिव होते.', 'डॉ. सुब्रह्मण्यम जयशंकर भारत के पूर्व विदेश सचिव रह चुके हैं।', 'Dr. S. Jaishankar previously served as Foreign Secretary of India.']),

  mkMcq('BVM_GK_17', 'Marathi Literature', 'MEDIUM', 30,
    ['‘किमयागार’ या लोकप्रिय विज्ञान ग्रंथाचे लेखक कोण आहेत?', '‘किमयागार’ प्रसिद्ध विज्ञान पुस्तक के लेखक कौन हैं?', 'Who is the author of the celebrated Marathi science book "Kimayagar"?'],
    [['अच्युत गोडबोले', 'अच्युत गोडबोले', 'Achyut Godbole'], ['जयंत नारळीकर', 'जयंत नारलीकर', 'Jayant Narlikar'], ['निरंजन घाटे', 'निरंजन घाटे', 'Niranjan Ghate'], ['माधव गाडगीळ', 'माधव गाडगिल', 'Madhav Gadgil']],
    'A', ['‘किमयागार’मध्ये विज्ञान व तंत्रज्ञानाचा इतिहास सोप्या मराठीत मांडला आहे.', '‘किमयागार’ में विज्ञान का इतिहास सरल मराठी में प्रस्तुत किया गया है।', 'Achyut Godbole’s "Kimayagar" introduces major scientific breakthroughs in lucid Marathi.']),

  mkMcq('BVM_GK_18', 'Marathi Literature', 'EASY', 30,
    ['‘गुलामगिरी’ या क्रांतिकारी ग्रंथाचे लेखक कोण आहेत?', '‘गुलामगिरी’ ग्रंथ के लेखक कौन हैं?', 'Who wrote the landmark book "Gulamgiri" (Slavery)?'],
    [['महात्मा जोतीराव फुले', 'महात्मा ज्योतिराव फुले', 'Mahatma Jyotirao Phule'], ['डॉ. बाबासाहेब आंबेडकर', 'डॉ. बाबासाहेब आंबेडकर', 'Dr. B. R. Ambedkar'], ['गोपाळ गणेश आगरकर', 'गोपाल गणेश आगरकर', 'Gopal Ganesh Agarkar'], ['लोकमान्य टिळक', 'लोकमान्य तिलक', 'Lokmanya Tilak']],
    'A', ['महात्मा फुले यांनी १८७३ मध्ये ‘गुलामगिरी’ हा ग्रंथ प्रकाशित केला.', 'महात्मा फुले ने 1873 में ‘गुलामगिरी’ प्रकाशित किया था।', 'Published in 1873, Gulamgiri was dedicated to the abolitionist movement.']),

  mkMcq('BVM_GK_19', 'Marathi Literature', 'EASY', 30,
    ['‘गीताई’ या ग्रंथाचे लेखक कोण आहेत?', '‘गीताई’ ग्रंथ के लेखक कौन हैं?', 'Who wrote "Gitai", the Marathi poetic translation of the Bhagavad Gita?'],
    [['आचार्य विनोबा भावे', 'आचार्य विनोबा भावे', 'Acharya Vinoba Bhave'], ['संत ज्ञानेश्वर', 'संत ज्ञानेश्वर', 'Sant Dnyaneshwar'], ['साने गुरुजी', 'साने गुरुजी', 'Sane Guruji'], ['स्वातंत्र्यवीर सावरकर', 'स्वातंत्र्यवीर सावरकर', 'Veer Savarkar']],
    'A', ['विनोबा भावे यांनी आपल्या आईच्या प्रेरणेने १९३० मध्ये धुळे तुरुंगात ‘गीताई’ लिहिली.', 'विनोबा भावे ने 1930 में धुले जेल में ‘गीताई’ की रचना की।', 'Acharya Vinoba Bhave composed Gitai in 1930 in simple Marathi verse.']),

  mkMcq('BVM_GK_20', 'Marathi Literature', 'MEDIUM', 30,
    ['‘बलुतं’ हे प्रसिद्ध आत्मचरित्र कोणी लिहिले आहे?', '‘बलुतं’ प्रसिद्ध आत्मकथा किसने लिखी है?', 'Who wrote the acclaimed Marathi autobiography "Baluta"?'],
    [['दया पवार', 'दया पवार', 'Daya Pawar'], ['लक्ष्मण माने', 'लक्ष्मण माने', 'Laxman Mane'], ['शरणकुमार लिंबाळे', 'शरणकुमार लिंबाले', 'Sharankumar Limbale'], ['नामदेव ढसाळ', 'नामदेव ढसाल', 'Namdeo Dhasal']],
    'A', ['१९७८ मध्ये प्रकाशित झालेले ‘बलुतं’ हे मराठी दलित साहित्यातील मैलाचा दगड मानले जाते.', '1978 में प्रकाशित ‘बलुतं’ मराठी साहित्य की एक ऐतिहासिक आत्मकथा है।', 'Published in 1978, Daya Pawar’s Baluta is a milestone in Indian autobiographical literature.']),

  mkMcq('BVM_GK_21', 'Marathi Literature', 'MEDIUM', 30,
    ['‘अनटचेबल’ (Untouchable) या जगप्रसिद्ध कादंबरीचे लेखक कोण आहेत?', 'प्रसिद्ध उपन्यास ‘अनटचेबल’ (Untouchable) के लेखक कौन हैं?', 'Who is the author of the famous novel "Untouchable"?'],
    [['मुल्कराज आनंद', 'मुल्क राज आनंद', 'Mulk Raj Anand'], ['आर. के. नारायण', 'आर. के. नारायण', 'R. K. Narayan'], ['राजा राव', 'राजा राव', 'Raja Rao'], ['मुन्शी प्रेमचंद', 'मुंशी प्रेमचंद', 'Munshi Premchand']],
    'A', ['१९३५ मध्ये प्रकाशित झालेल्या या कादंबरीला ई. एम. फॉर्स्टर यांची प्रस्तावना लाभली होती.', '1935 में प्रकाशित इस उपन्यास की प्रस्तावना ई. एम. फॉर्स्टर ने लिखी थी।', 'Published in 1935, Mulk Raj Anand’s Untouchable is a classic of Indian English literature.']),

  mkMcq('BVM_GK_22', 'Current Affairs', 'HARD', 30,
    ['भारताचे विद्यमान संरक्षण प्रमुख (Chief of Defence Staff — CDS) कोण आहेत?', 'भारत के वर्तमान चीफ ऑफ डिफेंस स्टाफ (CDS) कौन हैं?', 'Who is the current Chief of Defence Staff (CDS) of India?'],
    [['जनरल एन. एस. राजा सुब्रमणी', 'जनरल एन. एस. राजा सुब्रमणि', 'Gen. N. S. Raja Subramani'], ['जनरल अनिल चौहान', 'जनरल अनिल चौहान', 'Gen. Anil Chauhan'], ['जनरल मनोज पांडे', 'जनरल मनोज पांडे', 'Gen. Manoj Pande'], ['अ‍ॅडमिरल दिनेश त्रिपाठी', 'एडमिरल दिनेश त्रिपाठी', 'Adm. Dinesh Tripathi']],
    'A', ['जनरल एन. एस. राजा सुब्रमणी यांनी मे २०२६ मध्ये भारताचे तिसरे CDS म्हणून पदभार स्वीकारला.', 'जनरल एन. एस. राजा सुब्रमणि ने मई 2026 में तीसरे CDS का कार्यभार संभाला।', 'Gen. N. S. Raja Subramani assumed office as India’s third CDS in May 2026.']),

  mkMcq('BVM_GK_23', 'Current Affairs', 'MEDIUM', 30,
    ['भारताच्या सर्वोच्च न्यायालयाचे विद्यमान सरन्यायाधीश (CJI) कोण आहेत?', 'भारत के सर्वोच्च न्यायालय के वर्तमान मुख्य न्यायाधीश (CJI) कौन हैं?', 'Who is the current Chief Justice of India (CJI)?'],
    [['न्या. सूर्य कांत', 'न्या. सूर्य कांत', 'Justice Surya Kant'], ['न्या. संजीव खन्ना', 'न्या. संजीव खन्ना', 'Justice Sanjiv Khanna'], ['न्या. बी. आर. गवई', 'न्या. बी. आर. गवई', 'Justice B. R. Gavai'], ['न्या. धनंजय चंद्रचूड', 'न्या. धनंजय चंद्रचूड़', 'Justice D. Y. Chandrachud']],
    'A', ['न्या. सूर्य कांत यांनी नोव्हेंबर २०२५ मध्ये भारताचे ५३ वे सरन्यायाधीश म्हणून शपथ घेतली.', 'न्या. सूर्य कांत ने नवंबर 2025 में भारत के 53वें मुख्य न्यायाधीश के रूप में शपथ ली।', 'Justice Surya Kant was sworn in as the 53rd Chief Justice of India in November 2025.']),

  mkMcq('BVM_GK_24', 'Science & Space', 'MEDIUM', 30,
    ['इस्रोचे (ISRO) विद्यमान अध्यक्ष कोण आहेत?', 'इसरो (ISRO) के वर्तमान अध्यक्ष कौन हैं?', 'Who is the current Chairman of ISRO?'],
    [['डॉ. व्ही. नारायणन', 'डॉ. वी. नारायणन', 'Dr. V. Narayanan'], ['डॉ. एस. सोमनाथ', 'डॉ. एस. सोमनाथ', 'Dr. S. Somanath'], ['डॉ. के. सिवन', 'डॉ. के. सिवन', 'Dr. K. Sivan'], ['डॉ. ए. एस. किरण कुमार', 'डॉ. ए. एस. किरण कुमार', 'Dr. A. S. Kiran Kumar']],
    'A', ['क्रायोजेनिक इंजिन तज्ज्ञ डॉ. व्ही. नारायणन यांनी जानेवारी २०२५ मध्ये ISRO चे अध्यक्षपद स्वीकारले.', 'क्रायोजेनिक इंजन विशेषज्ञ डॉ. वी. नारायणन जनवरी 2025 में ISRO के अध्यक्ष बने।', 'Rocket propulsion scientist Dr. V. Narayanan became ISRO Chairman in January 2025.']),

  mkMcq('BVM_GK_25', 'Current Affairs', 'HARD', 30,
    ['भारताचे विद्यमान भूदल प्रमुख (Chief of Army Staff) कोण आहेत?', 'भारत के वर्तमान थल सेनाध्यक्ष (Chief of Army Staff) कौन हैं?', 'Who is the current Chief of the Army Staff of India?'],
    [['जनरल धीरज सेठ', 'जनरल धीरज सेठ', 'Gen. Dhiraj Seth'], ['जनरल उपेंद्र द्विवेदी', 'जनरल उपेंद्र द्विवेदी', 'Gen. Upendra Dwivedi'], ['जनरल मनोज मुकुंद नरवणे', 'जनरल मनोज मुकुंद नरवणे', 'Gen. M. M. Naravane'], ['जनरल बिपिन रावत', 'जनरल बिपिन रावत', 'Gen. Bipin Rawat']],
    'A', ['जनरल धीरज सेठ यांनी जून २०२६ मध्ये भारताचे भूदल प्रमुख म्हणून पदभार स्वीकारला.', 'जनरल धीरज सेठ ने जून 2026 में भारतीय थल सेना प्रमुख का पदभार संभाला।', 'Gen. Dhiraj Seth assumed charge as Chief of the Army Staff in June 2026.']),

  mkMcq('BVM_GK_26', 'Technology', 'EASY', 30,
    ['HTML चे विस्तारित रूप काय आहे?', 'HTML का पूर्ण रूप क्या है?', 'What is the full form of HTML?'],
    [['HyperText Markup Language', 'HyperText Markup Language', 'HyperText Markup Language'], ['HighText Machine Language', 'HighText Machine Language', 'HighText Machine Language'], ['Hyperlink Text Management Language', 'Hyperlink Text Management Language', 'Hyperlink Text Management Language'], ['Home Tool Markup Language', 'Home Tool Markup Language', 'Home Tool Markup Language']],
    'A', ['टिम बर्नर्स-ली यांनी १९९१ मध्ये HTML ची निर्मिती केली.', 'टिम बर्नर्स-ली ने 1991 में HTML का आविष्कार किया।', 'HTML was invented by Tim Berners-Lee to structure web pages.']),

  mkMcq('BVM_GK_27', 'Technology', 'EASY', 30,
    ['HTTP चे विस्तारित रूप काय आहे?', 'HTTP का पूर्ण रूप क्या है?', 'What is the full form of HTTP?'],
    [['HyperText Transfer Protocol', 'HyperText Transfer Protocol', 'HyperText Transfer Protocol'], ['High Transfer Text Program', 'High Transfer Text Program', 'High Transfer Text Program'], ['Hyper Terminal Transport Path', 'Hyper Terminal Transport Path', 'Hyper Terminal Transport Path'], ['Host Transmission Text Protocol', 'Host Transmission Text Protocol', 'Host Transmission Text Protocol']],
    'A', ['HTTPS मधील ‘S’ म्हणजे Secure (सुरक्षित एन्क्रिप्टेड संवाद).', 'HTTPS में ‘S’ का अर्थ Secure (सुरक्षित) होता है।', 'The "S" in HTTPS stands for Secure encrypted communication.']),

  mkMcq('BVM_GK_28', 'Technology', 'EASY', 30,
    ['UPI चे विस्तारित रूप काय आहे?', 'UPI का पूर्ण रूप क्या है?', 'What is the full form of UPI?'],
    [['Unified Payments Interface', 'Unified Payments Interface', 'Unified Payments Interface'], ['Universal Payment Index', 'Universal Payment Index', 'Universal Payment Index'], ['United Personal Identifier', 'United Personal Identifier', 'United Personal Identifier'], ['Unique Pay Integration', 'Unique Pay Integration', 'Unique Pay Integration']],
    'A', ['NPCI ने २०१६ मध्ये सुरू केलेली UPI प्रणाली आज जगातील सर्वात मोठी रिअल-टाइम पेमेंट प्रणाली आहे.', 'NPCI द्वारा 2016 में शुरू UPI आज विश्व की सबसे बड़ी रियल-टाइम भुगतान प्रणाली है।', 'Launched by NPCI in 2016, UPI powers billions of instant digital payments every month.']),

  mkMcq('BVM_GK_29', 'General Knowledge', 'EASY', 30,
    ['NCC चे विस्तारित रूप काय आहे?', 'NCC का पूर्ण रूप क्या है?', 'What is the full form of NCC?'],
    [['National Cadet Corps', 'National Cadet Corps', 'National Cadet Corps'], ['National Civil Council', 'National Civil Council', 'National Civil Council'], ['National Cultural Committee', 'National Cultural Committee', 'National Cultural Committee'], ['New Cadet Command', 'New Cadet Command', 'New Cadet Command']],
    'A', ['NCC चे ब्रीदवाक्य "एकता आणि शिस्त" (Unity and Discipline) असे आहे.', 'NCC का आदर्श वाक्य "एकता और अनुशासन" (Unity and Discipline) है।', 'NCC was established in 1948 with the motto "Unity and Discipline".']),

  mkMcq('BVM_GK_30', 'General Knowledge', 'EASY', 30,
    ['भारताच्या हरितक्रांतीचे जनक म्हणून कोणास ओळखले जाते?', 'भारत की हरित क्रांति के जनक के रूप में किसे जाना जाता है?', 'Who is known as the Father of the Green Revolution in India?'],
    [['डॉ. एम. एस. स्वामिनाथन', 'डॉ. एम. एस. स्वामीनाथन', 'Dr. M. S. Swaminathan'], ['डॉ. वर्गीस कुरियन', 'डॉ. वर्गीज कुरियन', 'Dr. Verghese Kurien'], ['डॉ. नॉर्मन बोरलॉग', 'डॉ. नॉर्मन बोरलॉग', 'Dr. Norman Borlaug'], ['डॉ. सी. व्ही. रामन', 'डॉ. सी. वी. रमन', 'Dr. C. V. Raman']],
    'A', ['डॉ. एम. एस. स्वामिनाथन यांना २०२४ मध्ये भारतरत्न (मरणोत्तर) सन्मानाने गौरविण्यात आले.', 'डॉ. एम. एस. स्वामीनाथन को 2024 में भारत रत्न (मरणोपरांत) से सम्मानित किया गया।', 'Dr. M. S. Swaminathan was posthumously awarded the Bharat Ratna in 2024.']),

  mkMcq('BVM_GK_31', 'General Knowledge', 'EASY', 30,
    ['भारताच्या धवलक्रांतीचे (श्वेतक्रांतीचे) जनक म्हणून कोणास ओळखले जाते?', 'भारत की श्वेत क्रांति (दुग्ध क्रांति) के जनक किसे कहा जाता है?', 'Who is known as the Father of the White Revolution in India?'],
    [['डॉ. वर्गीस कुरियन', 'डॉ. वर्गीज कुरियन', 'Dr. Verghese Kurien'], ['डॉ. एम. एस. स्वामिनाथन', 'डॉ. एम. एस. स्वामीनाथन', 'Dr. M. S. Swaminathan'], ['त्रिभुवनदास पटेल', 'त्रिभुवनदास पटेल', 'Tribhuvandas Patel'], ['डॉ. होमी भाभा', 'डॉ. होमी भाभा', 'Dr. Homi Bhabha']],
    'A', ['डॉ. वर्गीस कुरियन यांच्या ‘ऑपरेशन फ्लड’मुळे भारत जगातील सर्वाधिक दूध उत्पादक देश बनला.', 'डॉ. वर्गीज कुरियन के ‘ऑपरेशन फ्लड’ से भारत विश्व का सबसे बड़ा दुग्ध उत्पादक बना।', 'Dr. Verghese Kurien’s Operation Flood made India the world’s largest milk producer.']),

  mkMcq('BVM_GK_32', 'General Knowledge', 'EASY', 30,
    ['भारतीय चित्रपटसृष्टीचे जनक म्हणून कोणास ओळखले जाते?', 'भारतीय सिनेमा के जनक के रूप में किसे जाना जाता है?', 'Who is known as the Father of Indian Cinema?'],
    [['दादासाहेब फाळके', 'दादासाहेब फाल्के', 'Dadasaheb Phalke'], ['व्ही. शांताराम', 'वी. शांताराम', 'V. Shantaram'], ['सत्यजित रे', 'सत्यजीत रे', 'Satyajit Ray'], ['बाबुराव पेंटर', 'बाबूराव पेंटर', 'Baburao Painter']],
    'A', ['दादासाहेब फाळके यांनी १९१३ मध्ये भारतातील पहिला पूर्ण लांबीचा चित्रपट ‘राजा हरिश्चंद्र’ बनवला.', 'दादासाहेब फाल्के ने 1913 में भारत की पहली फीचर फिल्म ‘राजा हरिश्चंद्र’ बनाई।', 'Dadasaheb Phalke directed India’s first full-length feature film, Raja Harishchandra, in 1913.']),

  mkMcq('BVM_GK_33', 'History', 'MEDIUM', 30,
    ['भारताच्या स्थानिक स्वराज्य संस्थेचे जनक म्हणून कोणास ओळखले जाते?', 'भारत में स्थानीय स्वशासन के जनक के रूप में किसे जाना जाता है?', 'Who is known as the Father of Local Self-Government in India?'],
    [['लॉर्ड रिपन', 'लॉर्ड रिपन', 'Lord Ripon'], ['लॉर्ड डलहौसी', 'लॉर्ड डलहौजी', 'Lord Dalhousie'], ['लॉर्ड कर्झन', 'लॉर्ड कर्जन', 'Lord Curzon'], ['लॉर्ड मेयो', 'लॉर्ड मेयो', 'Lord Mayo']],
    'A', ['लॉर्ड रिपन यांनी १८८२ मध्ये स्थानिक स्वराज्य संस्थांचा ऐतिहासिक ठराव मंजूर केला.', 'लॉर्ड रिपन ने 1882 में स्थानीय स्वशासन का ऐतिहासिक प्रस्ताव पारित किया।', 'Lord Ripon passed the historic Local Self-Government Resolution in 1882.']),

  mkMcq('BVM_GK_34', 'General Knowledge', 'EASY', 30,
    ['आंतरराष्ट्रीय महिला दिन कोणत्या दिवशी साजरा केला जातो?', 'अंतर्राष्ट्रीय महिला दिवस किस तारीख को मनाया जाता है?', 'On which date is International Women’s Day celebrated?'],
    [['८ मार्च', '8 मार्च', '8 March'], ['१४ सप्टेंबर', '14 सितंबर', '14 September'], ['१० डिसेंबर', '10 दिसंबर', '10 December'], ['२१ जून', '21 जून', '21 June']],
    'A', ['संयुक्त राष्ट्रांनी १९७५ पासून ८ मार्च हा आंतरराष्ट्रीय महिला दिन म्हणून साजरा करण्यास सुरुवात केली.', 'संयुक्त राष्ट्र ने 1975 से 8 मार्च को अंतर्राष्ट्रीय महिला दिवस मनाना प्रारंभ किया।', 'The United Nations officially began celebrating International Women’s Day on 8 March 1975.']),

  mkMcq('BVM_GK_35', 'Mathematics', 'EASY', 30,
    ['राष्ट्रीय (भारतीय) गणित दिवस कोणत्या दिवशी साजरा केला जातो?', 'राष्ट्रीय गणित दिवस किस तारीख को मनाया जाता है?', 'On which date is National Mathematics Day celebrated in India?'],
    [['२२ डिसेंबर', '22 दिसंबर', '22 December'], ['२८ फेब्रुवारी', '28 फरवरी', '28 February'], ['१४ मार्च', '14 मार्च', '14 March'], ['१५ सप्टेंबर', '15 सितंबर', '15 September']],
    'A', ['महान भारतीय गणितज्ज्ञ श्रीनिवास रामानुजन यांच्या जयंतीनिमित्त २२ डिसेंबर रोजी गणित दिन साजरा होतो.', 'महान गणितज्ञ श्रीनिवास रामानुजन की जयंती पर 22 दिसंबर को राष्ट्रीय गणित दिवस मनाया जाता है।', 'Celebrated on 22 December to honor the birth anniversary of genius mathematician Srinivasa Ramanujan.']),

  mkMcq('BVM_GK_36', 'General Knowledge', 'EASY', 30,
    ['राष्ट्रीय हिंदी दिवस कोणत्या दिवशी साजरा केला जातो?', 'राष्ट्रीय हिंदी दिवस किस तारीख को मनाया जाता है?', 'On which date is National Hindi Diwas celebrated in India?'],
    [['१४ सप्टेंबर', '14 सितंबर', '14 September'], ['१० जानेवारी', '10 जनवरी', '10 January'], ['२७ फेब्रुवारी', '27 फरवरी', '27 February'], ['२६ नोव्हेंबर', '26 नवंबर', '26 November']],
    'A', ['१४ सप्टेंबर १९४९ रोजी संविधान सभेने हिंदीला राजभाषेचा दर्जा दिला.', '14 सितंबर 1949 को संविधान सभा ने हिंदी को राजभाषा स्वीकार किया।', 'On 14 September 1949, the Constituent Assembly adopted Hindi as an official language of India.']),

  mkMcq('BVM_GK_37', 'General Knowledge', 'MEDIUM', 30,
    ['राष्ट्रीय सद्भावना दिन कोणत्या दिवशी साजरा केला जातो?', 'राष्ट्रीय सद्भावना दिवस किस तारीख को मनाया जाता है?', 'On which date is National Sadbhavana Diwas celebrated in India?'],
    [['२० ऑगस्ट', '20 अगस्त', '20 August'], ['३१ ऑक्टोबर', '31 अक्टूबर', '31 October'], ['२ ऑक्टोबर', '2 अक्टूबर', '2 October'], ['१२ जानेवारी', '12 जनवरी', '12 January']],
    'A', ['माजी पंतप्रधान राजीव गांधी यांच्या जयंतीनिमित्त २० ऑगस्ट रोजी सद्भावना दिन साजरा केला जातो.', 'पूर्व प्रधानमंत्री राजीव गांधी की जयंती पर 20 अगस्त को सद्भावना दिवस मनाया जाता है।', 'Observed on 20 August to commemorate the birth anniversary of former PM Rajiv Gandhi.']),

  mkMcq('BVM_GK_38', 'Geography', 'EASY', 30,
    ['संयुक्त राष्ट्र संघटनेचे (UNO) मुख्यालय कोणत्या शहरात आहे?', 'संयुक्त राष्ट्र संघ (UNO) का मुख्यालय किस शहर में स्थित है?', 'In which city is the headquarters of the United Nations (UNO) located?'],
    [['न्यूयॉर्क', 'न्यूयॉर्क', 'New York'], ['जिनिव्हा', 'जिनेवा', 'Geneva'], ['पॅरिस', 'पेरिस', 'Paris'], ['लंडन', 'लंदन', 'London']],
    'A', ['UNO ची स्थापना २४ ऑक्टोबर १९४५ रोजी झाली.', 'संयुक्त राष्ट्र की स्थापना 24 अक्टूबर 1945 को हुई थी।', 'The United Nations was founded on 24 October 1945.']),

  mkMcq('BVM_GK_39', 'Geography', 'EASY', 30,
    ['जागतिक आरोग्य संघटनेचे (WHO) मुख्यालय कोणत्या शहरात आहे?', 'विश्व स्वास्थ्य संगठन (WHO) का मुख्यालय किस शहर में स्थित है?', 'In which city is the headquarters of the World Health Organization (WHO) located?'],
    [['जिनिव्हा (स्वित्झर्लंड)', 'जिनेवा (स्विट्जरलैंड)', 'Geneva (Switzerland)'], ['न्यूयॉर्क (अमेरिका)', 'न्यूयॉर्क (अमेरिका)', 'New York (USA)'], ['रोम (इटली)', 'रोम (इटली)', 'Rome (Italy)'], ['व्हिएन्ना (ऑस्ट्रिया)', 'वियना (ऑस्ट्रिया)', 'Vienna (Austria)']],
    'A', ['WHO आणि WTO (World Trade Organization) या दोन्ही संघटनांची मुख्यालये जिनिव्हा येथे आहेत.', 'WHO और WTO दोनों संगठनों के मुख्यालय जिनेवा में स्थित हैं।', 'Both WHO (World Health Organization) and WTO (World Trade Organization) are headquartered in Geneva.']),

  mkMcq('BVM_GK_40', 'Geography', 'EASY', 30,
    ['सार्क (SAARC) संघटनेचे मुख्यालय कोणत्या शहरात आहे?', 'सार्क (SAARC) का मुख्यालय किस शहर में स्थित है?', 'In which city is the headquarters of SAARC located?'],
    [['काठमांडू (नेपाळ)', 'काठमांडू (नेपाल)', 'Kathmandu (Nepal)'], ['नवी दिल्ली (भारत)', 'नई दिल्ली (भारत)', 'New Delhi (India)'], ['ढाका (बांगलादेश)', 'ढाका (बांग्लादेश)', 'Dhaka (Bangladesh)'], ['कोलंबो (श्रीलंका)', 'कोलंबो (श्रीलंका)', 'Colombo (Sri Lanka)']],
    'A', ['सार्कची स्थापना १९८५ मध्ये ढाका येथे झाली; त्याचे सचिवालय काठमांडू येथे आहे.', 'सार्क की स्थापना 1985 में हुई और इसका सचिवालय काठमांडू में है।', 'SAARC has 8 South Asian member nations, with its secretariat in Kathmandu, Nepal.']),

  mkMcq('BVM_GK_41', 'Geography', 'EASY', 30,
    ['युनेस्को (UNESCO) चे मुख्यालय कोणत्या शहरात आहे?', 'यूनेस्को (UNESCO) का मुख्यालय किस शहर में स्थित है?', 'In which city is the headquarters of UNESCO located?'],
    [['पॅरिस (फ्रान्स)', 'पेरिस (फ्रांस)', 'Paris (France)'], ['जिनिव्हा (स्वित्झर्लंड)', 'जिनेवा (स्विट्जरलैंड)', 'Geneva (Switzerland)'], ['लंडन (इंग्लंड)', 'लंदन (इंग्लैंड)', 'London (UK)'], ['ब्रुसेल्स (बेल्जियम)', 'ब्रसेल्स (बेल्जियम)', 'Brussels (Belgium)']],
    'A', ['युनेस्को जगभरातील ऐतिहासिक व नैसर्गिक स्थळांना जागतिक वारसा स्थळाचा दर्जा देते.', 'यूनेस्को विश्व भर के ऐतिहासिक स्थलों को विश्व धरोहर का दर्जा देता है।', 'UNESCO designates World Heritage Sites including Ajanta & Ellora Caves in Maharashtra.']),

  mkMcq('BVM_GK_42', 'Geography', 'EASY', 30,
    ['आग्रा हे शहर कोणत्या नदीकाठी वसलेले आहे?', 'आगरा शहर किस नदी के किनारे बसा है?', 'On the banks of which river is the city of Agra situated?'],
    [['यमुना', 'यमुना', 'Yamuna'], ['गंगा', 'गंगा', 'Ganga'], ['चंबळ', 'चंबल', 'Chambal'], ['गोमती', 'गोमती', 'Gomti']],
    'A', ['जगप्रसिद्ध ताजमहाल आग्रा येथे यमुना नदीच्या दक्षिण तीरावर आहे.', 'विश्व प्रसिद्ध ताजमहल आगरा में यमुना नदी के किनारे स्थित है।', 'The Taj Mahal stands on the southern bank of the Yamuna River in Agra.']),

  mkMcq('BVM_GK_43', 'Geography', 'EASY', 30,
    ['प्रयागराज (अलाहाबाद) हे शहर कोणत्या नद्यांच्या संगमावर वसलेले आहे?', 'प्रयागराज (इलाहाबाद) शहर किन नदियों के संगम पर बसा है?', 'At the confluence of which rivers is Prayagraj (Allahabad) located?'],
    [['गंगा आणि यमुना (त्रिवेणी संगम)', 'गंगा और यमुना (त्रिवेणी संगम)', 'Ganga & Yamuna (Triveni Sangam)'], ['नर्मदा आणि तापी', 'नर्मदा और तापी', 'Narmada & Tapi'], ['कृष्णा आणि कोयना', 'कृष्णा और कोयना', 'Krishna & Koyna'], ['गोदावरी आणि प्रवरा', 'गोदावरी और प्रवरा', 'Godavari & Pravara']],
    'A', ['प्रयागराज येथे गंगा, यमुना आणि पौराणिक सरस्वती यांचा त्रिवेणी संगम होतो.', 'प्रयागराज में गंगा, यमुना और सरस्वती का त्रिवेणी संगम होता है।', 'Prayagraj is renowned for the Triveni Sangam of the Ganga, Yamuna, and mythical Saraswati.']),

  mkMcq('BVM_GK_44', 'Geography', 'MEDIUM', 30,
    ['हैदराबाद हे शहर कोणत्या नदीकाठी वसलेले आहे?', 'हैदराबाद शहर किस नदी के किनारे बसा है?', 'On the banks of which river is the city of Hyderabad situated?'],
    [['मुसी', 'मूसी', 'Musi'], ['कृष्णा', 'कृष्णा', 'Krishna'], ['गोदावरी', 'गोदावरी', 'Godavari'], ['कावेरी', 'कावेरी', 'Kaveri']],
    'A', ['मुसी ही कृष्णा नदीची उपनदी आहे.', 'मूसी नदी कृष्णा नदी की सहायक नदी है।', 'The Musi River is a tributary of the Krishna River flowing through Hyderabad.']),

  mkMcq('BVM_GK_45', 'Geography', 'EASY', 30,
    ['अयोध्या हे शहर कोणत्या नदीकाठी वसलेले आहे?', 'अयोध्या शहर किस नदी के किनारे बसा है?', 'On the banks of which river is the city of Ayodhya situated?'],
    [['सरयू', 'सरयू', 'Saryu'], ['गंगा', 'गंगा', 'Ganga'], ['यमुना', 'यमुना', 'Yamuna'], ['गोमती', 'गोमती', 'Gomti']],
    'A', ['सरयू नदी ही घाघरा नदीचाच प्राचीन व पवित्र प्रवाह आहे.', 'सरयू नदी उत्तर प्रदेश के अयोध्या से होकर बहती है।', 'Ayodhya stands on the sacred banks of the Saryu River in Uttar Pradesh.']),

  mkMcq('BVM_GK_46', 'Geography', 'EASY', 30,
    ['महाबळेश्वर हे प्रसिद्ध थंड हवेचे ठिकाण कोणत्या जिल्ह्यात आहे?', 'महाबलेश्वर पर्यटन स्थल महाराष्ट्र के किस जिले में है?', 'In which district of Maharashtra is the hill station Mahabaleshwar located?'],
    [['सातारा', 'सतारा', 'Satara'], ['पुणे', 'पुणे', 'Pune'], ['रत्नागिरी', 'रत्नागिरी', 'Ratnagiri'], ['रायगड', 'रायगढ़', 'Raigad']],
    'A', ['कृष्णा, कोयना, वेण्णा, सावित्री व गायत्री या पाच नद्यांचा उगम महाबळेश्वर येथे होतो.', 'कृष्णा सहित पाँच नदियों का उद्गम महाबलेश्वर से होता है।', 'Five rivers including the Krishna originate in Mahabaleshwar, Satara district.']),

  mkMcq('BVM_GK_47', 'Geography', 'EASY', 30,
    ['‘श्री क्षेत्र माहूरगड’ हे धार्मिक तीर्थक्षेत्र महाराष्ट्रातील कोणत्या जिल्ह्यात आहे?', '‘श्री क्षेत्र माहूरगढ़’ तीर्थस्थल महाराष्ट्र के किस जिले में है?', 'In which district of Maharashtra is the pilgrimage site Mahurgad located?'],
    [['नांदेड', 'नांदेड़', 'Nanded'], ['परभणी', 'परभणी', 'Parbhani'], ['यवतमाळ', 'यवतमाल', 'Yavatmal'], ['हिंगोली', 'हिंगोली', 'Hingoli']],
    'A', ['माहूरगड येथे श्री रेणुका मातेचे साडेतीन शक्तिपीठांपैकी एक प्रमुख पीठ आहे.', 'माहूरगढ़ में श्री रेणुका माता का प्रसिद्ध शक्तिपीठ स्थित है।', 'Mahurgad in Nanded district is one of the 3.5 Shakti Peethas of Maharashtra (Renuka Devi).']),

  mkMcq('BVM_GK_48', 'Geography', 'MEDIUM', 30,
    ['अष्टविनायकांपैकी ‘सिद्धटेक’ (श्री सिद्धिविनायक) हे स्थळ कोणत्या जिल्ह्यात आहे?', 'अष्टविनायक में से ‘सिद्धटेक’ स्थान महाराष्ट्र के किस जिले में है?', 'In which district is Siddhatek, one of the Ashtavinayak temples, located?'],
    [['अहिल्यानगर (अहमदनगर)', 'अहिल्यानगर (अहमदनगर)', 'Ahilyanagar (Ahmednagar)'], ['पुणे', 'पुणे', 'Pune'], ['रायगड', 'रायगढ़', 'Raigad'], ['सातारा', 'सतारा', 'Satara']],
    'A', ['सिद्धटेक येथील गणपतीची सोंड उजव्या बाजूला असून हे मंदिर भीमा नदीकाठी आहे.', 'सिद्धटेक मंदिर भीमा नदी के किनारे अहिल्यानगर जिले में स्थित है।', 'Siddhatek sits on the banks of the Bhima River in Ahilyanagar (formerly Ahmednagar) district.']),

  mkMcq('BVM_GK_49', 'Geography', 'EASY', 30,
    ['‘भीमाशंकर’ हे बारा ज्योतिर्लिंगांपैकी एक तीर्थक्षेत्र कोणत्या जिल्ह्यात आहे?', '‘भीमाशंकर’ ज्योतिर्लिंग महाराष्ट्र के किस जिले में स्थित है?', 'In which district of Maharashtra is the Bhimashankar Jyotirlinga located?'],
    [['पुणे', 'पुणे', 'Pune'], ['नाशिक', 'नासिक', 'Nashik'], ['छत्रपती संभाजीनगर', 'छत्रपति संभाजीनगर', 'Chhatrapati Sambhajinagar'], ['हिंगोली', 'हिंगोली', 'Hingoli']],
    'A', ['भीमाशंकर अभयारण्य हे महाराष्ट्राचा राज्य प्राणी ‘शेकरू’साठी प्रसिद्ध आहे.', 'भीमाशंकर अभयारण्य महाराष्ट्र के राज्य पशु ‘शेकरू’ के लिए प्रसिद्ध है।', 'Bhimashankar in Pune district is both a Jyotirlinga and a sanctuary for the Indian Giant Squirrel (Shekru).']),

  mkMcq('BVM_GK_50', 'Sports', 'EASY', 30,
    ['भारतीय महिला क्रिकेट संघाची कर्णधार कोण आहे?', 'भारतीय महिला क्रिकेट टीम की कप्तान कौन हैं?', 'Who is the captain of the Indian Women’s Cricket Team?'],
    [['हरमनप्रीत कौर', 'हरमनप्रीत कौर', 'Harmanpreet Kaur'], ['स्मृती मानधना', 'स्मृति मंधाना', 'Smriti Mandhana'], ['मिताली राज', 'मिताली राज', 'Mithali Raj'], ['दीप्ती शर्मा', 'दीप्ति शर्मा', 'Deepti Sharma']],
    'A', ['हरमनप्रीत कौरच्या नेतृत्वाखाली भारताने २०२५ चा महिला एकदिवसीय विश्वचषक जिंकला.', 'हरमनप्रीत कौर की कप्तानी में भारत ने 2025 महिला वनडे विश्व कप जीता।', 'Harmanpreet Kaur led India to their historic maiden Women’s ODI World Cup triumph in 2025.']),

  mkMcq('BVM_GK_51', 'Sports', 'EASY', 30,
    ['२०२३ च्या पुरुष एकदिवसीय क्रिकेट विश्वचषकाचा अंतिम सामना कोणत्या मैदानावर खेळविण्यात आला?', '2023 के पुरुष वनडे क्रिकेट विश्व कप का फाइनल किस स्टेडियम में खेला गया था?', 'At which stadium was the 2023 ICC Men’s Cricket World Cup Final played?'],
    [['नरेंद्र मोदी स्टेडियम, अहमदाबाद', 'नरेंद्र मोदी स्टेडियम, अहमदाबाद', 'Narendra Modi Stadium, Ahmedabad'], ['वानखेडे स्टेडियम, मुंबई', 'वानखेड़े स्टेडियम, मुंबई', 'Wankhede Stadium, Mumbai'], ['ईडन गार्डन्स, कोलकाता', 'ईडन गार्डन्स, कोलकाता', 'Eden Gardens, Kolkata'], ['एम. चिन्नास्वामी स्टेडियम, बेंगळुरू', 'एम. चिन्नास्वामी स्टेडियम, बेंगलुरु', 'M. Chinnaswamy Stadium, Bengaluru']],
    'A', ['अहमदाबाद येथील नरेंद्र मोदी स्टेडियम हे जगातील सर्वात मोठे क्रिकेट स्टेडियम आहे.', 'नरेंद्र मोदी स्टेडियम विश्व का सबसे बड़ा क्रिकेट स्टेडियम है।', 'Narendra Modi Stadium in Ahmedabad is the world’s largest cricket stadium (1,32,000 capacity).']),

  mkMcq('BVM_GK_52', 'Sports', 'MEDIUM', 30,
    ['२०२५ मधील महिला एकदिवसीय क्रिकेट विश्वचषकाचा अंतिम सामना कोणत्या दोन संघांदरम्यान झाला?', '2025 महिला वनडे क्रिकेट विश्व कप का फाइनल किन दो टीमों के बीच खेला गया?', 'Which two teams played the 2025 ICC Women’s Cricket World Cup Final?'],
    [['भारत आणि दक्षिण आफ्रिका', 'भारत और दक्षिण अफ्रीका', 'India and South Africa'], ['भारत आणि ऑस्ट्रेलिया', 'भारत और ऑस्ट्रेलिया', 'India and Australia'], ['ऑस्ट्रेलिया आणि इंग्लंड', 'ऑस्ट्रेलिया और इंग्लैंड', 'Australia and England'], ['भारत आणि न्यूझीलंड', 'भारत और न्यूजीलैंड', 'India and New Zealand']],
    'A', ['नवी मुंबईतील डी. वाय. पाटील स्टेडियमवर भारताने दक्षिण आफ्रिकेला ५२ धावांनी हरवून पहिला विश्वचषक जिंकला.', 'नवी मुंबई में भारत ने दक्षिण अफ्रीका को 52 रनों से हराकर पहला विश्व कप जीता।', 'India defeated South Africa by 52 runs at DY Patil Stadium, Navi Mumbai to lift their first World Cup!']),

  mkMcq('BVM_GK_53', 'Sports', 'MEDIUM', 30,
    ['आयपीएल (IPL) २०२५ चा पुरुषांचा अंतिम सामना कोणत्या दोन संघांत झाला?', 'IPL 2025 (पुरुष) का फाइनल किन दो टीमों के बीच खेला गया?', 'Which two teams played the IPL 2025 Men’s Final?'],
    [['रॉयल चॅलेंजर्स बेंगळुरू (RCB) आणि पंजाब किंग्ज (PBKS)', 'रॉयल चैलेंजर्स बेंगलुरु (RCB) और पंजाब किंग्स (PBKS)', 'Royal Challengers Bengaluru (RCB) and Punjab Kings (PBKS)'], ['चेन्नई सुपर किंग्ज आणि मुंबई इंडियन्स', 'चेन्नई सुपर किंग्स और मुंबई इंडियंस', 'Chennai Super Kings and Mumbai Indians'], ['कोलकाता नाइट रायडर्स आणि सनरायझर्स हैदराबाद', 'कोलकाता नाइट राइडर्स और सनराइजर्स हैदराबाद', 'Kolkata Knight Riders and Sunrisers Hyderabad'], ['गुजरात टायटन्स आणि राजस्थान रॉयल्स', 'गुजरात टाइटंस और राजस्थान रॉयल्स', 'Gujarat Titans and Rajasthan Royals']],
    'A', ['अहमदाबाद येथे झालेल्या अंतिम सामन्यात RCB ने PBKS वर ६ धावांनी विजय मिळवून पहिले विजेतेपद पटकावले.', 'RCB ने PBKS को 6 रनों से हराकर अपना पहला IPL खिताब जीता।', 'RCB defeated PBKS by 6 runs in Ahmedabad to win their maiden IPL title.']),

  mkMcq('BVM_GK_54', 'Civics', 'EASY', 30,
    ['लोकसभेचे विद्यमान अध्यक्ष कोण आहेत?', 'लोकसभा के वर्तमान अध्यक्ष कौन हैं?', 'Who is the current Speaker of the Lok Sabha?'],
    [['ओम बिर्ला', 'ओम बिरला', 'Om Birla'], ['जगदीप धनखड', 'जगदीप धनखड़', 'Jagdeep Dhankhar'], ['राहुल नार्वेकर', 'राहुल नार्वेकर', 'Rahul Narwekar'], ['हरिवंश नारायण सिंह', 'हरिवंश नारायण सिंह', 'Harivansh Narayan Singh']],
    'A', ['ओम बिर्ला हे सलग दोन वेळा (१७ वी आणि १८ वी लोकसभा) लोकसभेचे अध्यक्ष निवडून आले आहेत.', 'ओम बिरला लगातार दो बार (17वीं व 18वीं लोकसभा) लोकसभा अध्यक्ष चुने गए हैं।', 'Om Birla was re-elected as Speaker of the 18th Lok Sabha in June 2024.']),

  mkMcq('BVM_GK_55', 'Civics', 'EASY', 30,
    ['महाराष्ट्र विधानसभेचे विद्यमान अध्यक्ष कोण आहेत?', 'महाराष्ट्र विधानसभा के वर्तमान अध्यक्ष कौन हैं?', 'Who is the current Speaker of the Maharashtra Legislative Assembly?'],
    [['राहुल नार्वेकर', 'राहुल नार्वेकर', 'Rahul Narwekar'], ['नाना पटोले', 'नाना पटोले', 'Nana Patole'], ['राम शिंदे', 'राम शिंदे', 'Ram Shinde'], ['अण्णा बनसोडे', 'अन्ना बनसोडे', 'Anna Bansode']],
    'A', ['राहुल नार्वेकर हे सलग दुसऱ्यांदा महाराष्ट्र विधानसभेचे अध्यक्ष झाले आहेत.', 'राहुल नार्वेकर लगातार दूसरी बार महाराष्ट्र विधानसभा के अध्यक्ष बने हैं।', 'Rahul Narwekar was re-elected unopposed as Speaker of the Maharashtra Legislative Assembly.']),

  mkMcq('BVM_GK_56', 'Civics', 'MEDIUM', 30,
    ['भारताचे विद्यमान उपराष्ट्रपती कोण आहेत?', 'भारत के वर्तमान उपराष्ट्रपति कौन हैं?', 'Who is the current Vice President of India?'],
    [['सी. पी. राधाकृष्णन', 'सी. पी. राधाकृष्णन', 'C. P. Radhakrishnan'], ['जगदीप धनखड', 'जगदीप धनखड़', 'Jagdeep Dhankhar'], ['एम. व्यंकय्या नायडू', 'एम. वेंकैया नायडू', 'M. Venkaiah Naidu'], ['ओम बिर्ला', 'ओम बिरला', 'Om Birla']],
    'A', ['सी. पी. राधाकृष्णन यांनी सप्टेंबर २०२५ मध्ये भारताचे १५ वे उपराष्ट्रपती म्हणून शपथ घेतली; यापूर्वी ते महाराष्ट्राचे राज्यपाल होते.', 'सी. पी. राधाकृष्णन ने सितंबर 2025 में भारत के 15वें उपराष्ट्रपति के रूप में शपथ ली।', 'C. P. Radhakrishnan took office as India’s 15th Vice President in September 2025.']),

  mkMcq('BVM_GK_57', 'Civics', 'MEDIUM', 30,
    ['राज्यसभेचे विद्यमान पदसिद्ध सभापती (अध्यक्ष) कोण आहेत?', 'राज्यसभा के वर्तमान पदेन सभापति कौन हैं?', 'Who is the current ex-officio Chairman of the Rajya Sabha?'],
    [['सी. पी. राधाकृष्णन', 'सी. पी. राधाकृष्णन', 'C. P. Radhakrishnan'], ['हरिवंश नारायण सिंह', 'हरिवंश नारायण सिंह', 'Harivansh Narayan Singh'], ['ओम बिर्ला', 'ओम बिरला', 'Om Birla'], ['अमित शाह', 'अमित शाह', 'Amit Shah']],
    'A', ['भारतीय राज्यघटनेच्या कलम ६४ नुसार भारताचे उपराष्ट्रपती हे राज्यसभेचे पदसिद्ध सभापती असतात.', 'संविधान के अनुच्छेद 64 के अनुसार भारत के उपराष्ट्रपति राज्यसभा के पदेन सभापति होते हैं।', 'Under Article 64 of the Constitution, the Vice President of India is the ex-officio Chairman of the Rajya Sabha.']),

  mkOpen('BVM_GK_58', 'Marathi Literature', 'EASY', 30,
    ['सुप्रसिद्ध साहित्यिक प्र. के. अत्रे यांना कोणत्या टोपण नावाने ओळखले जाते?', 'प्रसिद्ध साहित्यकार प्र. के. अत्रे को किस उपनाम से जाना जाता है?', 'By what pen name is renowned Marathi writer P. K. Atre known?'],
    ['केशवकुमार (आचार्य अत्रे)', 'केशवकुमार (आचार्य अत्रे)', 'Keshavkumar (Acharya Atre)'],
    ['प्रल्हाद केशव अत्रे यांनी ‘झेंडूची फुले’ हा प्रसिद्ध विडंबन काव्यसंग्रह केशवकुमार या नावाने लिहिला.', 'प्रह्लाद केशव अत्रे ने ‘केशवकुमार’ उपनाम से हास्य-व्यंग्य कविताएँ लिखीं।', 'P. K. Atre wrote satirical poetry under the pen name Keshavkumar.']),

  mkOpen('BVM_GK_59', 'Marathi Literature', 'EASY', 30,
    ['सुप्रसिद्ध साहित्यिक राम गणेश गडकरी यांना कोणत्या टोपण नावाने ओळखले जाते?', 'प्रसिद्ध साहित्यकार राम गणेश गडकरी को किस उपनाम से जाना जाता है?', 'By what pen name is renowned Marathi poet & playwright Ram Ganesh Gadkari known?'],
    ['गोविंदाग्रज (कवितेसाठी) व बाळकराम (विनोदी लेखनासाठी)', 'गोविंदाग्रज (कविता) एवं बालकराम (हास्य लेखन)', 'Govindagraj (poetry) & Balakram (humour)'],
    ['‘एकच प्याला’ हे अजरामर मराठी नाटक राम गणेश गडकरी यांनी लिहिले.', '‘एकच प्याला’ प्रसिद्ध मराठी नाटक राम गणेश गडकरी ने लिखा।', 'Gadkari wrote poetry as Govindagraj and humorous essays as Balakram.']),

  mkOpen('BVM_GK_60', 'Marathi Literature', 'MEDIUM', 30,
    ['कवी ‘ग्रेस’ यांचे मूळ नाव काय आहे?', 'कवि ‘ग्रेस’ का मूल नाम क्या है?', 'What is the real name of the celebrated Marathi poet "Grace"?'],
    ['माणिक सीताराम गोडघाटे', 'माणिक सीताराम गोडघाटे', 'Manik Sitaram Godghate'],
    ['कवी ग्रेस यांना २०११ मध्ये ‘वाऱ्याने हलते रान’साठी साहित्य अकादमी पुरस्कार मिळाला.', 'कवि ग्रेस को 2011 में साहित्य अकादमी पुरस्कार मिला।', 'Manik Godghate (Grace) won the 2011 Sahitya Akademi Award for "Varyane Halate Raan".']),

  mkOpen('BVM_GK_61', 'Marathi Literature', 'MEDIUM', 30,
    ['कवी ‘आरती प्रभू’ यांचे मूळ नाव काय आहे?', 'कवि ‘आरती प्रभु’ का मूल नाम क्या है?', 'What is the real name of the famous Marathi poet "Aarti Prabhu"?'],
    ['चिंतामणी त्र्यंबक खानोलकर', 'चिंतामणि त्र्यंबक खानोलकर', 'Chintamani Tryambak Khanolkar'],
    ['चिं. त्र्यं. खानोलकर यांना ‘नक्षत्रांचे देणे’ या काव्यसंग्रहासाठी साहित्य अकादमी पुरस्कार मिळाला.', 'चिं. त्र्यं. खानोलकर को ‘नक्षत्रांचे देणे’ के लिए साहित्य अकादमी पुरस्कार मिला।', 'C. T. Khanolkar wrote acclaimed Marathi poetry under the pen name Aarti Prabhu.']),
];

// ============================================================================
// PART 2: 22 UNIQUE TRILINGUAL BIOLOGY MCQs
// ============================================================================
const BIOLOGY_QUESTIONS = [
  mkMcq('BVM_BIO_01', 'Biology', 'EASY', 30,
    ['पंचसृष्टी वर्गीकरण पद्धती (Five Kingdom Classification) कोणी मांडली?', 'पाँच जगत वर्गीकरण (Five Kingdom Classification) किसने प्रस्तावित किया?', 'Five Kingdom Classification was proposed by —'],
    [['रॉबर्ट व्हिटाकर', 'रॉबर्ट व्हिटेकर', 'Robert Whittaker'], ['रॉबर्ट हुक', 'रॉबर्ट हुक', 'Robert Hooke'], ['रॉबर्ट ब्राऊन', 'रॉबर्ट ब्राउन', 'Robert Brown'], ['रॉबर्ट फ्रॉस्ट', 'रॉबर्ट फ्रॉस्ट', 'Robert Frost']],
    'A', ['१९६९ मध्ये रॉबर्ट व्हिटाकर यांनी मोनेरा, प्रोटिस्टा, कवक, वनस्पती व प्राणी या पाच सृष्टी मांडल्या.', '1969 में रॉबर्ट व्हिटेकर ने पाँच जगत वर्गीकरण प्रस्तुत किया।', 'Robert Whittaker proposed Monera, Protista, Fungi, Plantae, and Animalia in 1969.']),

  mkMcq('BVM_BIO_02', 'Biology', 'MEDIUM', 30,
    ['खालीलपैकी कोणती वनस्पती टेरिडोफायटा (Pteridophyta) गटातील नाही?', 'निम्नलिखित में से कौन-सा पौधा टेरिडोफाइटा (Pteridophyta) समूह का नहीं है?', 'Which of the following does not belong to Pteridophyta?'],
    [['नेफ्रोलेपिस', 'नेफ्रोलेपिस', 'Nephrolepis'], ['अँथोसिरॉस', 'एंथोसिरोस', 'Anthoceros'], ['लायकोपोडियम', 'लाइकोपोडियम', 'Lycopodium'], ['सेलॅजिनेला', 'सेलैजिनेला', 'Selaginella']],
    'B', ['अँथोसिरॉस (Anthoceros) ही ब्रायोफायटा गटातील वनस्पती आहे.', 'एंथोसिरोस ब्रायोफाइटा समूह का पौधा है।', 'Anthoceros (hornwort) belongs to Bryophyta, not Pteridophyta.']),

  mkMcq('BVM_BIO_03', 'Biology', 'MEDIUM', 30,
    ['खालीलपैकी कोणत्या वनस्पती गटात त्रिभागी (Trimerous) फुले आढळतात?', 'निम्नलिखित में से किस पादप समूह में त्रिभागी (Trimerous) फूल पाए जाते हैं?', 'Which of the following plant groups possesses trimerous flowers?'],
    [['अनावृत्तबीजी (Gymnosperm)', 'अनावृतबीजी (Gymnosperm)', 'Gymnosperm'], ['टेरिडोफायटा', 'टेरिडोफाइटा', 'Pteridophytes'], ['एकबीजपत्री (Monocotyledons)', 'एकबीजपत्री (Monocotyledons)', 'Monocotyledons'], ['द्विबीजपत्री (Dicotyledons)', 'द्विबीजपत्री (Dicotyledons)', 'Dicotyledons']],
    'C', ['एकबीजपत्री वनस्पतींच्या फुलांचे भाग ३ किंवा ३ च्या पटीत असतात.', 'एकबीजपत्री पौधों के फूलों के भाग 3 या उसके गुणज में होते हैं।', 'Monocots typically have flower parts in multiples of 3, while dicots have 4 or 5.']),

  mkMcq('BVM_BIO_04', 'Biology', 'EASY', 30,
    ['वनस्पती सृष्टीतील ‘उभयचर’ (Amphibians of Plant Kingdom) म्हणून कोणत्या गटाला ओळखले जाते?', 'पादप जगत के ‘उभयचर’ किस समूह को कहा जाता है?', 'Which group of plants is known as the Amphibians of the plant kingdom?'],
    [['थॅलोफायटा', 'थैलोफाइटा', 'Thallophyta'], ['ब्रायोफायटा', 'ब्रायोफाइटा', 'Bryophyta'], ['फिओफायटा', 'फियोफाइटा', 'Phaeophyta'], ['रोडोफायटा', 'रोडोफाइटा', 'Rhodophyta']],
    'B', ['ब्रायोफायटा जमिनीवर वाढतात, परंतु प्रजननासाठी त्यांना पाण्याची आवश्यकता असते.', 'ब्रायोफाइटा भूमि पर उगते हैं, लेकिन निषेचन के लिए जल आवश्यक होता है।', 'Bryophytes live on land but need water for sexual reproduction, just like amphibians.']),

  mkMcq('BVM_BIO_05', 'Biology', 'EASY', 30,
    ['ज्या सूक्ष्मजीवांना ऑक्सिजनची गरज नसते त्यांना काय म्हणतात?', 'जिन सूक्ष्मजीवों को ऑक्सीजन की आवश्यकता नहीं होती, उन्हें क्या कहते हैं?', 'Microbes that do not need oxygen are called —'],
    [['विनाऑक्सिजीवी (Anaerobes)', 'अवायवीय (Anaerobes)', 'Anaerobes'], ['ऑक्सिजीवी (Aerobes)', 'वायवीय (Aerobes)', 'Aerobes'], ['रोगजंतू (Pathogens)', 'रोगजनक (Pathogens)', 'Pathogens'], ['क्षपणकारक (Reducing)', 'अपचायक (Reducing)', 'Reducing']],
    'A', ['गोबरगॅस निर्मितीतील मिथेनोजेन्स हे विनाऑक्सिजीवी जीवाणू आहेत.', 'बायोगैस बनाने वाले जीवाणु अवायवीय (Anaerobes) होते हैं।', 'Anaerobic bacteria thrive without oxygen and are used in biogas production.']),

  mkMcq('BVM_BIO_06', 'Biology', 'EASY', 30,
    ['एका पोषण पातळीवरून पुढील पोषण पातळीकडे किती टक्के ऊर्जेचे वहन होते?', 'एक पोषण स्तर से अगले पोषण स्तर में कितने प्रतिशत ऊर्जा स्थानांतरित होती है?', 'How many percent of energy is transferred from one trophic level to another?'],
    [['१०%', '10%', '10%'], ['२०%', '20%', '20%'], ['३०%', '30%', '30%'], ['१००%', '100%', '100%']],
    'A', ['लिंडमन यांच्या १०% नियमानुसार फक्त १०% ऊर्जा पुढील पोषण पातळीत जाते.', 'लिंडमैन के 10% नियम के अनुसार केवल 10% ऊर्जा अगले स्तर तक जाती है।', 'According to Lindeman’s 10% Law, 90% of energy is lost as heat at each trophic level.']),

  mkMcq('BVM_BIO_07', 'Biology', 'EASY', 30,
    ['शिंबावर्गीय वनस्पतींच्या मुळांच्या गाठीत राहणारे जीवाणू कोणते?', 'फलीदार पौधों की जड़ों की गाँठों में कौन-से जीवाणु रहते हैं?', 'Name the bacteria that live in the root nodules of leguminous plants.'],
    [['क्लॉस्ट्रिडियम', 'क्लोस्ट्रीडियम', 'Clostridium'], ['साल्मोनेला', 'साल्मोनेला', 'Salmonella'], ['लॅक्टोबॅसिलाय', 'लैक्टोबैसिली', 'Lactobacilli'], ['रायझोबियम', 'राइजोबियम', 'Rhizobium']],
    'D', ['रायझोबियम जीवाणू हवेतील नायट्रोजनचे स्थिरीकरण करून जमिनीची सुपीकता वाढवतात.', 'राइजोबियम वायुमंडलीय नाइट्रोजन का स्थिरीकरण कर मिट्टी को उपजाऊ बनाते हैं।', 'Rhizobium fixes atmospheric nitrogen into usable nitrates for the host plant.']),

  mkMcq('BVM_BIO_08', 'Biology', 'EASY', 30,
    ['पहिल्या प्रतिजैविकाचा (Antibiotic — पेनिसिलिन) शोध कोणी लावला?', 'प्रथम प्रतिजैविक (एंटीबायोटिक) की खोज किसने की?', 'Who discovered the first antibiotic?'],
    [['डॉ. हरगोविंद खुराणा', 'डॉ. हरगोविंद खुराना', 'Dr. Hargovind Khurana'], ['डॉ. वर्गीस कुरियन', 'डॉ. वर्गीज कुरियन', 'Dr. Verghese Kurien'], ['डॉ. अलेक्झांडर फ्लेमिंग', 'डॉ. अलेक्जेंडर फ्लेमिंग', 'Dr. Alexander Fleming'], ['डॉ. जोसेफ लिस्टर', 'डॉ. जोसेफ लिस्टर', 'Dr. Joseph Lister']],
    'C', ['१९२८ मध्ये अलेक्झांडर फ्लेमिंग यांनी पेनिसिलियम कवकापासून पेनिसिलिनचा शोध लावला.', '1928 में अलेक्जेंडर फ्लेमिंग ने पेनिसिलिन की खोज की।', 'Sir Alexander Fleming discovered Penicillin in 1928, earning the 1945 Nobel Prize.']),

  mkMcq('BVM_BIO_09', 'Biology', 'EASY', 30,
    ['मानवामध्ये मलेरिया (हिवताप) कशामुळे होतो?', 'मनुष्यों में मलेरिया किसके कारण होता है?', 'What causes Malaria in human beings?'],
    [['जीवाणू (Bacteria)', 'जीवाणु (Bacteria)', 'Bacteria'], ['कवक (Fungi)', 'कवक (Fungi)', 'Fungi'], ['विषाणू (Viruses)', 'विषाणु (Viruses)', 'Viruses'], ['आदिजीव (Protozoan)', 'प्रोटोजोआ (Protozoan)', 'Protozoan']],
    'D', ['प्लाझ्मोडियम या आदिजीवामुळे आणि मादी अ‍ॅनॉफिलीस डासाच्या दंशाने मलेरिया पसरतो.', 'प्लाज्मोडियम प्रोटोजोआ और मादा एनोफिलीज मच्छर से मलेरिया फैलता है।', 'Malaria is caused by the Plasmodium protozoan transmitted by female Anopheles mosquitoes.']),

  mkMcq('BVM_BIO_10', 'Biology', 'MEDIUM', 30,
    ['अन्नविषबाधेसाठी (Food Poisoning) खालीलपैकी कोणता सूक्ष्मजीव जबाबदार असतो?', 'भोजन विषाक्तता (Food Poisoning) के लिए कौन-सा सूक्ष्मजीव जिम्मेदार है?', 'Which organism is responsible for food poisoning?'],
    [['अमिबा', 'अमीबा', 'Amoeba'], ['क्लॉस्ट्रिडियम', 'क्लोस्ट्रीडियम', 'Clostridium'], ['पेनिसिलियम', 'पेनिसिलियम', 'Penicillium'], ['किण्व (Yeast)', 'यीस्ट (Yeast)', 'Yeast']],
    'B', ['क्लॉस्ट्रिडियम जीवाणू शिळ्या अन्नात विषारी द्रव्ये तयार करतात.', 'क्लोस्ट्रीडियम जीवाणु बासी भोजन में विषैले तत्व उत्पन्न करते हैं।', 'Clostridium species produce potent toxins in improperly stored food.']),

  mkMcq('BVM_BIO_11', 'Biology', 'EASY', 30,
    ['बाळाच्या जन्मानंतर पहिल्या आठ दिवसांत कोणती लस दिली जाते?', 'जन्म के पहले आठ दिनों के भीतर कौन-सा टीका दिया जाता है?', 'Which vaccine is given within the first eight days after birth?'],
    [['MMR', 'MMR', 'MMR'], ['DPT', 'DPT', 'DPT'], ['BCG', 'BCG', 'BCG'], ['पोलिओ (Polio)', 'पोलियो (Polio)', 'Polio']],
    'C', ['BCG (Bacillus Calmette–Guérin) ही लस क्षयरोगापासून (TB) संरक्षण देते.', 'BCG का टीका क्षयरोग (TB) से सुरक्षा प्रदान करता है।', 'BCG protects newborns against tuberculosis (TB).']),

  mkMcq('BVM_BIO_12', 'Biology', 'EASY', 30,
    ['किण्व (Yeast) मध्ये प्रजनन कोणत्या पद्धतीने होते?', 'यीस्ट (Yeast) में प्रजनन किस विधि से होता है?', 'Yeast reproduces by which method?'],
    [['मुकुलायन (Budding)', 'मुकुलन (Budding)', 'Budding'], ['बहुविभाजन (Multiple fission)', 'बहुविखंडन (Multiple fission)', 'Multiple fission'], ['द्विविभाजन (Binary fission)', 'द्विविखंडन (Binary fission)', 'Binary fission'], ['खंडीभवन (Fragmentation)', 'खंडन (Fragmentation)', 'Fragmentation']],
    'A', ['किण्व हे एकपेशीय कवक असून बेकरी उद्योगात वापरले जाते.', 'यीस्ट एककोशिकीय कवक है जिसका उपयोग बेकरी में होता है।', 'Yeast is a unicellular fungus that reproduces asexually via budding.']),

  mkMcq('BVM_BIO_13', 'Biology', 'EASY', 30,
    ['खालीलपैकी कोणता सूक्ष्मजीव प्रोबायोटिक्स (Probiotics) म्हणून वापरला जातो?', 'निम्नलिखित में से किस सूक्ष्मजीव का उपयोग प्रोबायोटिक्स के रूप में किया जाता है?', 'Which of the following microorganisms is used as probiotics?'],
    [['रायझोबियम', 'राइजोबियम', 'Rhizobium'], ['लॅक्टोबॅसिलस', 'लैक्टोबैसिलस', 'Lactobacillus'], ['क्लॉस्ट्रिडियम', 'क्लोस्ट्रीडियम', 'Clostridium'], ['अ‍ॅझोटोबॅक्टर', 'एजोटोबैक्टर', 'Azotobacter']],
    'B', ['दही व ताकातील लॅक्टोबॅसिलस जीवाणू पचनसंस्थेसाठी अत्यंत उपयुक्त असतात.', 'दही और छाछ में पाया जाने वाला लैक्टोबैसिलस पाचन के लिए लाभदायक है।', 'Lactobacillus converts milk into curd and supports healthy gut flora.']),

  mkMcq('BVM_BIO_14', 'Geography', 'EASY', 30,
    ['भारतीय हवामानशास्त्र विभागाचे (IMD) ऐतिहासिक व प्रमुख केंद्र महाराष्ट्रात कोठे आहे? (मुख्यालय नवी दिल्ली)', 'भारतीय मौसम विज्ञान विभाग (IMD) का प्रमुख कार्यालय कहाँ स्थित है?', 'Where is the Head Office of the India Meteorological Department (IMD) situated?'],
    [['पुणे', 'पुणे', 'Pune'], ['मुंबई', 'मुंबई', 'Mumbai'], ['कोलकाता', 'कोलकाता', 'Kolkata'], ['नवी दिल्ली', 'नई दिल्ली', 'New Delhi']],
    'D', ['IMD ची स्थापना १८७५ मध्ये झाली; त्याचे मुख्यालय नवी दिल्ली येथे तर प्रमुख हवामान केंद्र (शिमला ऑफिस) पुणे येथे आहे.', 'IMD का मुख्यालय नई दिल्ली में है और प्रमुख मौसम केंद्र पुणे में स्थित है।', 'IMD’s headquarters moved from Pune to New Delhi in 1944; Pune remains its major climate & forecasting hub.']),

  mkMcq('BVM_BIO_15', 'Biology', 'HARD', 30,
    ['अळूच्या (Colocasia) पानांमध्ये कॅल्शियम ऑक्झॅलेटच्या रूपात कोणता टाकाऊ पदार्थ असतो?', 'अरबी (Colocasia) के पत्तों में कैल्शियम ऑक्सालेट के रूप में कौन-सा अपशिष्ट पदार्थ होता है?', 'Which waste material is present in Colocasia leaves in the form of Calcium oxalate?'],
    [['ग्रॅफाईड', 'ग्रैफाइड', 'Graphide'], ['ऑक्झॅलेट', 'ऑक्सालेट', 'Oxalate'], ['क्रिस्टलाईट', 'क्रिस्टलाइट', 'Crystallite'], ['रॅफाईड्स (Raphides)', 'रैफाइड्स (Raphides)', 'Raphides']],
    'D', ['सुईसारख्या आकाराच्या रॅफाईड्समुळे अळूची पाने खाल्ल्यास घशाला खवखव जाणवते.', 'सुई के आकार के रैफाइड्स के कारण कच्ची अरबी के पत्तों से गले में खुजली होती है।', 'Needle-shaped calcium oxalate crystals called raphides cause itchiness in raw Colocasia leaves.']),

  mkMcq('BVM_BIO_16', 'Biology', 'EASY', 30,
    ['पर्णरंध्रांची (Stomata) उघडझाप कोणत्या पेशींद्वारे नियंत्रित केली जाते?', 'रंध्रों (Stomata) का खुलना और बंद होना किन कोशिकाओं द्वारा नियंत्रित होता है?', 'Opening and closing of stomata is controlled by which cells?'],
    [['पर्णरंध्र पेशी', 'रंध्र कोशिकाएँ', 'Stomatal cells'], ['रक्षक पेशी (Guard cells)', 'द्वार कोशिकाएँ (Guard cells)', 'Guard cells'], ['संरक्षक पेशी', 'सुरक्षा कोशिकाएँ', 'Protective cells'], ['सुरक्षा पेशी', 'सिक्योरिटी कोशिकाएँ', 'Security cells']],
    'B', ['रक्षक पेशींमध्ये पाणी शिरल्यास त्या फुगतात आणि पर्णरंध्र उघडते.', 'द्वार कोशिकाओं में जल प्रवेश करने पर रंध्र खुल जाते हैं।', 'Kidney-shaped guard cells swell or shrink with water pressure to open or close stomata.']),

  mkMcq('BVM_BIO_17', 'Biology', 'EASY', 30,
    ['मूत्रपिंडाचे (Kidney) कार्यात्मक एकक कोणते आहे?', 'वृक्क (किडनी) की कार्यात्मक इकाई क्या है?', 'What is the functional unit of the kidney?'],
    [['चेतापेशी (Neuron)', 'न्यूरॉन (Neuron)', 'Neuron'], ['वृक्काणू (Nephron)', 'नेफ्रॉन (Nephron)', 'Nephron'], ['सायटॉन (Cyton)', 'साइटोन (Cyton)', 'Cyton'], ['अक्षतंतू (Axon)', 'एक्सॉन (Axon)', 'Axon']],
    'B', ['प्रत्येक मानवी मूत्रपिंडात सुमारे १० लाख वृक्काणू (Nephrons) रक्त गाळण्याचे काम करतात.', 'प्रत्येक मानव किडनी में लगभग 10 लाख नेफ्रॉन रक्त छानने का कार्य करते हैं।', 'Each human kidney contains about 1 million nephrons that filter blood.']),

  mkMcq('BVM_BIO_18', 'Biology', 'MEDIUM', 30,
    ['प्रसूतीदरम्यान गर्भाशयाच्या आकुंचनासाठी कोणते संप्रेरक जबाबदार असते?', 'प्रसव के दौरान गर्भाशय के संकुचन के लिए कौन-सा हार्मोन जिम्मेदार है?', 'Which hormone is responsible for contraction of the uterus during parturition?'],
    [['व्हॅसोप्रेसिन', 'वैसोप्रेसिन', 'Vasopressin'], ['ADH संप्रेरक', 'ADH हार्मोन', 'ADH'], ['ऑक्सिटोसिन (Oxytocin)', 'ऑक्सीटोसिन (Oxytocin)', 'Oxytocin'], ['थायरॉक्सिन', 'थायरॉक्सिन', 'Thyroxin']],
    'C', ['ऑक्सिटोसिन हे संप्रेरक पियुषिका ग्रंथीद्वारे (Pituitary gland) स्रवले जाते.', 'ऑक्सीटोसिन पीयूष ग्रंथि (Pituitary gland) से स्रावित होता है।', 'Oxytocin is released by the posterior pituitary gland during childbirth.']),

  mkMcq('BVM_BIO_19', 'Biology', 'EASY', 30,
    ['दोन लगतच्या चेतापेशींमधील सूक्ष्म जागेला काय म्हणतात?', 'दो समीपवर्ती तंत्रिका कोशिकाओं के बीच के सूक्ष्म स्थान को क्या कहते हैं?', 'What is the minute space between two adjacent neurons called?'],
    [['स्पेसिंग', 'स्पेसिंग', 'Spacing'], ['सिनॅप्सिस', 'सिनैप्सिस', 'Synapsis'], ['सिनर्जी', 'सिनर्जी', 'Synergy'], ['संपर्कस्थान (Synapse)', 'अंतर्ग्रथन (Synapse)', 'Synapse']],
    'D', ['सिनॅप्समध्ये रासायनिक संदेशवाहकांद्वारे (Neurotransmitters) आवेगाचे वहन होते.', 'सिनैप्स में न्यूरोट्रांसमीटर द्वारा संकेतों का संचरण होता है।', 'Electrical signals cross the synapse via chemical messengers called neurotransmitters.']),

  mkMcq('BVM_BIO_20', 'Biology', 'MEDIUM', 30,
    ['मानवी शरीरात कर्पर चेतांच्या (Cranial Nerves) किती जोड्या असतात?', 'मानव शरीर में कपाल तंत्रिकाओं (Cranial Nerves) के कितने जोड़े होते हैं?', 'How many pairs of cranial nerves are present in the human body?'],
    [['२०', '20', '20'], ['१२', '12', '12'], ['३१', '31', '31'], ['४१', '41', '41']],
    'B', ['मानवामध्ये १२ जोड्या कर्पर चेता (Cranial) आणि ३१ जोड्या मेरू चेता (Spinal) असतात.', 'मनुष्य में 12 जोड़ी कपाल तंत्रिकाएँ और 31 जोड़ी मेरुरज्जु तंत्रिकाएँ होती हैं।', 'Humans have 12 pairs of cranial nerves and 31 pairs of spinal nerves.']),

  mkMcq('BVM_BIO_21', 'Biology', 'MEDIUM', 30,
    ['२१ व्या गुणसूत्राच्या त्रिगुणिततेमुळे (Trisomy) कोणता विकार होतो?', '21वें गुणसूत्र की त्रिसूत्रता (Trisomy) को किस नाम से जाना जाता है?', 'Trisomy of the 21st chromosome is known as —'],
    [['टर्नर सिंड्रोम', 'टर्नर सिंड्रोम', 'Turner syndrome'], ['क्लाइनफेल्टर सिंड्रोम', 'क्लाइनफेल्टर सिंड्रोम', 'Klinefelter syndrome'], ['डाऊन सिंड्रोम (Down’s syndrome)', 'डाउन सिंड्रोम (Down’s syndrome)', 'Down’s syndrome'], ['हचिन्सन विकार', 'हचिंसन रोग', 'Hutchinson’s disease']],
    'C', ['डाऊन सिंड्रोममध्ये ४६ ऐवजी ४७ गुणसूत्रे असतात.', 'डाउन सिंड्रोम में 46 के बजाय 47 गुणसूत्र होते हैं।', 'Individuals with Down’s syndrome have 47 chromosomes instead of the usual 46.']),

  mkMcq('BVM_BIO_22', 'Biology', 'HARD', 30,
    ['कोणते आनुवंशिक विकार केवळ आईकडूनच संततीकडे संक्रमित होतात?', 'कौन-से विकार केवल माता से ही संतान में वंशागत होते हैं?', 'Which disorders are inherited from the mother only?'],
    [['गुणसूत्रीय (Chromosomal)', 'गुणसूत्रीय (Chromosomal)', 'Chromosomal'], ['जनुकीय (Genetic)', 'आनुवंशिक (Genetic)', 'Genetic'], ['तंतुकणिकीय (Mitochondrial)', 'माइटोकॉन्ड्रियल (Mitochondrial)', 'Mitochondrial'], ['शारीरिक (Physical)', 'शारीरिक (Physical)', 'Physical']],
    'C', ['गर्भधारणेवेळी तंतुकणिका (Mitochondria) केवळ अंडपेशीमार्फत म्हणजेच आईकडून मिळतात.', 'निषेचन के समय माइटोकॉन्ड्रिया केवल माता के अंडाणु से प्राप्त होते हैं।', 'Mitochondrial DNA is passed exclusively from the mother’s egg cell.']),
];

// ============================================================================
// PART 3: 19 UNIQUE TRILINGUAL PHYSICS MCQs (Fixes Aryabhata date -> 19 April 1975!)
// ============================================================================
const PHYSICS_QUESTIONS = [
  mkMcq('BVM_PHY_01', 'Physics', 'EASY', 30,
    ['तापमापीमध्ये (Thermometer) कोणता द्रव वापरला जातो?', 'थर्मामीटर में किस द्रव का उपयोग किया जाता है?', 'Which of the following is used as a thermometric liquid?'],
    [['पाणी', 'जल', 'Water'], ['तेल', 'तेल', 'Oil'], ['ब्रोमीन', 'ब्रोमीन', 'Bromine'], ['पारा (Mercury)', 'पारा (Mercury)', 'Mercury']],
    'D', ['पारा हा कक्ष तापमानाला द्रवरूपात असणारा एकमेव धातू असून तो काचेला चिकटत नाही.', 'पारा कमरे के तापमान पर द्रव रहने वाली एकमात्र धातु है और काँच से नहीं चिपकता।', 'Mercury expands uniformly with temperature and does not wet glass.']),

  mkMcq('BVM_PHY_02', 'Physics', 'EASY', 30,
    ['उष्णतेच्या कोणत्या संक्रमणासाठी माध्यमाची गरज नसते?', 'ऊष्मा संचरण की किस विधि के लिए किसी माध्यम की आवश्यकता नहीं होती?', 'The mode of heat transfer which does not need any medium is —'],
    [['वहन (Conduction)', 'चालन (Conduction)', 'Conduction'], ['अभिसरण (Convection)', 'संवहन (Convection)', 'Convection'], ['प्रारण (Radiation)', 'विकिरण (Radiation)', 'Radiation'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'C', ['सूर्याची उष्णता निर्वात अवकाशातून प्रारणाद्वारे पृथ्वीवर पोहोचते.', 'सूर्य की ऊष्मा निर्वात अंतरिक्ष से विकिरण द्वारा पृथ्वी तक पहुँचती है।', 'Heat from the Sun reaches Earth across the vacuum of space via radiation.']),

  mkMcq('BVM_PHY_03', 'Physics', 'EASY', 30,
    ['मानवी शरीराचे सामान्य तापमान फॅरेनहाइट मापनात किती असते?', 'फारेनहाइट पैमाने पर मानव शरीर का सामान्य तापमान कितना होता है?', 'The normal temperature of the human body on the Fahrenheit scale is —'],
    [['३२° F', '32° F', '32° F'], ['९८.६° F', '98.6° F', '98.6° F'], ['२१२° F', '212° F', '212° F'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'B', ['९८.६° F म्हणजेच सेल्सिअसमध्ये ३७° C होय.', '98.6° F सेल्सियस पैमाने पर 37° C के बराबर होता है।', '98.6° F corresponds to 37° C on the Celsius scale.']),

  mkMcq('BVM_PHY_04', 'Physics', 'EASY', 30,
    ['श्राव्यातीत (Ultrasonic) ध्वनी तरंगांची वारंवारता किती असते?', 'पराश्रव्य (Ultrasonic) ध्वनि तरंगों की आवृत्ति कितनी होती है?', 'The frequency of ultrasonic sound waves is —'],
    [['२० kHz पेक्षा जास्त', '20 kHz से अधिक', 'Greater than 20 kHz'], ['२० Hz पेक्षा कमी', '20 Hz से कम', 'Less than 20 Hz'], ['२० Hz ते २० kHz दरम्यान', '20 Hz से 20 kHz के बीच', 'Between 20 Hz & 20 kHz'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'A', ['वटवाघूळ अंधारात दिशा शोधण्यासाठी श्राव्यातीत ध्वनीचा (Echolocation) वापर करते.', 'चमगादड़ अंधेरे में उड़ने के लिए पराश्रव्य ध्वनि का उपयोग करते हैं।', 'Bats and SONAR systems use ultrasonic waves above 20,000 Hz.']),

  mkMcq('BVM_PHY_05', 'Physics', 'EASY', 30,
    ['ध्वनीचा वेग सर्वात जास्त कशामध्ये असतो?', 'ध्वनि की चाल सबसे अधिक किसमें होती है?', 'The speed of sound is maximum in —'],
    [['पोलाद (Steel)', 'इस्पात (Steel)', 'Steel'], ['पाणी', 'जल', 'Water'], ['हवा', 'वायु', 'Air'], ['निर्वात पोकळी', 'निर्वात', 'Vacuum']],
    'A', ['स्थायू पदार्थात रेणू अत्यंत जवळ असल्याने ध्वनीचा वेग सर्वाधिक (पोलादात ~५९०० m/s) असतो.', 'ठोस में कण पास-पास होने के कारण ध्वनि की चाल अधिकतम होती है।', 'Sound travels fastest in solids (~5,900 m/s in steel) and cannot travel in a vacuum.']),

  mkMcq('BVM_PHY_06', 'Physics', 'EASY', 30,
    ['विद्युतधारेचे (Electric Current) SI एकक कोणते आहे?', 'विद्युत धारा का SI मात्रक क्या है?', 'What is the SI unit of electric current?'],
    [['ओहम (Ohm)', 'ओम (Ohm)', 'Ohm'], ['अ‍ॅम्पिअर (Ampere)', 'एम्पियर (Ampere)', 'Ampere'], ['व्होल्ट (Volt)', 'वोल्ट (Volt)', 'Volt'], ['न्यूटन (Newton)', 'न्यूटन (Newton)', 'Newton']],
    'B', ['फ्रेंच भौतिकशास्त्रज्ञ आंद्रे-मेरी अ‍ॅम्पिअर यांच्या सन्मानार्थ हे एकक दिले गेले.', 'फ्रांसीसी वैज्ञानिक आंद्रे-मेरी एम्पियर के सम्मान में यह मात्रक रखा गया।', 'Named after French physicist André-Marie Ampère; measured using an ammeter.']),

  mkMcq('BVM_PHY_07', 'Physics', 'EASY', 30,
    ['वस्तूवर कार्य करणाऱ्या गुरुत्वीय बलाचे मापन म्हणजे काय?', 'किसी वस्तु पर लगने वाले गुरुत्वाकर्षण बल की माप क्या कहलाती है?', '______ is a measure of the gravitational force acting on an object.'],
    [['दाब (Pressure)', 'दाब (Pressure)', 'Pressure'], ['वस्तुमान (Mass)', 'द्रव्यमान (Mass)', 'Mass'], ['वजन (Weight)', 'भार (Weight)', 'Weight'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'C', ['वजन = वस्तुमान × गुरुत्वत्वरण (W = m × g); चंद्रावर वजन पृथ्वीच्या १/६ असते.', 'भार = द्रव्यमान × गुरुत्वीय त्वरण (W = m × g)।', 'Weight (W = mg) varies with gravity, whereas mass stays constant everywhere.']),

  mkMcq('BVM_PHY_08', 'Physics', 'EASY', 30,
    ['घर्षण बल (Force of Friction) खालीलपैकी कोणत्या घटकांवर अवलंबून असते?', 'घर्षण बल निम्नलिखित में से किन कारकों पर निर्भर करता है?', 'On which of the following parameters does the force of friction depend?'],
    [['वस्तूचे वस्तुमान', 'वस्तु का द्रव्यमान', 'Mass of body'], ['पृष्ठभागाचा प्रकार', 'सतह की प्रकृति', 'Nature of surface'], ['(a) आणि (b) दोन्ही', '(a) और (b) दोनों', 'Both (a) & (b)'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'C', ['घर्षण बल नसते तर आपण जमिनीवर चालूही शकलो नसतो.', 'घर्षण बल के बिना पृथ्वी पर चलना संभव नहीं है।', 'Friction depends on both the normal force (mass) and the roughness of the surfaces.']),

  mkMcq('BVM_PHY_09', 'Physics', 'MEDIUM', 30,
    ['कॉपर सल्फेटच्या विद्युत अपघटनात तांब्याचे आयन (Cu²⁺) कोणत्या दिशेने जातात?', 'कॉपर सल्फेट के विद्युत अपघटन में कॉपर आयन किस ओर जाते हैं?', 'In the electrolysis of copper sulphate, copper ions move towards the —'],
    [['ऋणाग्र (Cathode)', 'कैथोड (Cathode)', 'Cathode'], ['धनाग्र (Anode)', 'एनोड (Anode)', 'Anode'], ['तळाशी', 'नीचे की ओर', 'Bottom'], ['स्थिर राहतात', 'स्थिर रहते हैं', 'Remain stationary']],
    'A', ['धन प्रभारित तांब्याचे आयन ऋण प्रभारित ऋणाग्राकडे (Cathode) आकर्षित होतात.', 'धनावेशित कॉपर आयन ऋणावेशित कैथोड की ओर आकर्षित होते हैं।', 'Positively charged Cu²⁺ ions are attracted to the negatively charged cathode.']),

  mkMcq('BVM_PHY_10', 'Physics', 'EASY', 30,
    ['भूकंपाची तीव्रता कोणत्या मापनावर मोजली जाते?', 'भूकंप की तीव्रता किस पैमाने पर मापी जाती है?', 'The magnitude of an earthquake is measured on the —'],
    [['सिस्मोग्राफ', 'सीस्मोग्राफ', 'Seismograph'], ['इलेक्ट्रोस्कोप', 'इलेक्ट्रोस्कोप', 'Electroscope'], ['रिश्टर स्केल (Richter scale)', 'रिक्टर स्केल (Richter scale)', 'Richter scale'], ['यापैकी सर्व', 'उपरोक्त सभी', 'All of these']],
    'C', ['भूकंप लहरींची नोंद सिस्मोग्राफवर होते, तर तीव्रता रिश्टर स्केलवर मोजली जाते.', 'भूकंप तरंगें सीस्मोग्राफ से दर्ज होती हैं और तीव्रता रिक्टर स्केल पर मापी जाती है।', 'Charles Richter developed the Richter magnitude scale in 1935.']),

  mkMcq('BVM_PHY_11', 'Physics', 'MEDIUM', 30,
    ['वस्तूपेक्षा मोठी आभासी प्रतिमा कशामुळे तयार होऊ शकते?', 'वस्तु से बड़ा आभासी प्रतिबिंब किसके द्वारा बनाया जा सकता है?', 'A virtual image larger than the object can be produced by a —'],
    [['अंतर्वक्र भिंग (Concave lens)', 'अवतल लेंस (Concave lens)', 'Concave lens'], ['बहिर्वक्र आरसा (Convex mirror)', 'उत्तल दर्पण (Convex mirror)', 'Convex mirror'], ['सपाट आरसा (Plane mirror)', 'समतल दर्पण (Plane mirror)', 'Plane mirror'], ['अंतर्वक्र आरसा (Concave mirror)', 'अवतल दर्पण (Concave mirror)', 'Concave mirror']],
    'D', ['दाढीचा आरसा आणि दंतवैद्याचा आरसा म्हणून अंतर्वक्र आरसा वापरला जातो.', 'दंत चिकित्सक और शेविंग मिरर के रूप में अवतल दर्पण का उपयोग होता है।', 'When an object is between the pole and focus of a concave mirror, a magnified virtual image forms.']),

  mkMcq('BVM_PHY_12', 'Physics', 'EASY', 30,
    ['प्रकाशाच्या अपस्करणामध्ये (Dispersion) कोणता रंग सर्वाधिक वळतो?', 'प्रकाश के वर्ण विक्षेपण (Dispersion) में कौन-सा रंग सबसे अधिक मुड़ता है?', 'In dispersion of light, which colour bends the most?'],
    [['तांबडा (Red)', 'लाल (Red)', 'Red'], ['जांभळा (Violet)', 'बैंगनी (Violet)', 'Violet'], ['हिरवा (Green)', 'हरा (Green)', 'Green'], ['पिवळा (Yellow)', 'पीला (Yellow)', 'Yellow']],
    'B', ['जांभळ्या रंगाची तरंगलांबी सर्वात कमी असल्याने तो सर्वाधिक वळतो, तर तांबडा सर्वात कमी वळतो.', 'बैंगनी रंग की तरंगदैर्घ्य सबसे कम होने के कारण वह सर्वाधिक मुड़ता है।', 'Violet has the shortest visible wavelength (~400 nm) and bends the most through a prism.']),

  mkMcq('BVM_PHY_13', 'Science & Space', 'EASY', 30,
    ['चंद्रावर मानवाला पाठविण्यासाठी कोणत्या अंतराळयानाचा वापर केला गेला?', 'चंद्रमा पर मनुष्य को भेजने के लिए किस अंतरिक्ष यान का उपयोग किया गया था?', 'Which space programme / vehicle was used to send humans to the Moon?'],
    [['जेमिनी (Gemini)', 'जेमिनी (Gemini)', 'Gemini'], ['अपोलो (Apollo)', 'अपोलो (Apollo)', 'Apollo'], ['स्पुतनिक (Sputnik)', 'स्पुतनिक (Sputnik)', 'Sputnik'], ['डिस्कव्हरी (Discovery)', 'डिस्कवरी (Discovery)', 'Discovery']],
    'B', ['२० जुलै १९६९ रोजी अपोलो ११ मधून नील आर्मस्ट्राँग यांनी चंद्रावर पहिले पाऊल ठेवले.', '20 जुलाई 1969 को अपोलो 11 से नील आर्मस्ट्रांग ने चंद्रमा पर पहला कदम रखा।', 'Apollo 11 landed Neil Armstrong and Buzz Aldrin on the Moon on 20 July 1969.']),

  mkMcq('BVM_PHY_14', 'Physics', 'EASY', 30,
    ['वाहनाने कापलेले एकूण अंतर मोजणारे उपकरण कोणते?', 'वाहनों द्वारा तय की गई दूरी को कौन-सा यंत्र मापता है?', 'Which instrument records the distance travelled by a vehicle?'],
    [['मॅनोमीटर', 'मैनोमीटर', 'Manometer'], ['ओडोमीटर (Odometer)', 'ओडोमीटर (Odometer)', 'Odometer'], ['स्पीडोमीटर', 'स्पीडोमीटर', 'Speedometer'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'B', ['स्पीडोमीटर वाहनाचा तात्कालिक वेग दाखवतो, तर ओडोमीटर एकूण कापलेले अंतर नोंदवतो.', 'स्पीडोमीटर चाल बताता है और ओडोमीटर तय की गई कुल दूरी दर्ज करता है।', 'An odometer measures distance travelled, while a speedometer measures instantaneous speed.']),

  mkMcq('BVM_PHY_15', 'Physics', 'MEDIUM', 30,
    ['विद्युतधारेभोवती चुंबकीय क्षेत्र निर्माण होते, याचा शोध कोणी लावला?', 'विद्युत धारा के साथ चुंबकीय क्षेत्र जुड़ा होता है, इसकी खोज किसने की?', 'The fact that electric current produces a magnetic field was discovered by —'],
    [['मॅक्सवेल', 'मैक्सवेल', 'Maxwell'], ['फॅराडे', 'फैराडे', 'Faraday'], ['ओहम', 'ओम', 'Ohm'], ['ओर्स्टेड (Oersted)', 'ओर्स्टेड (Oersted)', 'Oersted']],
    'D', ['हॅन्स ख्रिश्चन ओर्स्टेड यांनी १८२० मध्ये विद्युतचुंबकत्वाचा हा मूलभूत शोध लावला.', 'हैंस क्रिश्चियन ओर्स्टेड ने 1820 में विद्युत चुंबकत्व की खोज की।', 'Hans Christian Oersted discovered electromagnetism in 1820 when a current deflected a compass needle.']),

  mkMcq('BVM_PHY_16', 'Physics', 'MEDIUM', 30,
    ['चुंबकीय क्षेत्रातील विद्युतधारा वाहक तारेवरील बलाची दिशा कोणत्या नियमाने मिळते?', 'चुंबकीय क्षेत्र में धारावाही चालक पर लगने वाले बल की दिशा किस नियम से ज्ञात होती है?', 'The direction of force on a current-carrying conductor in a magnetic field is given by —'],
    [['उजव्या हाताच्या अंगठ्याचा नियम', 'दाएँ हाथ के अंगूठे का नियम', 'Right-hand thumb rule'], ['फ्लेमिंगचा उजव्या हाताचा नियम', 'फ्लेमिंग का दाएँ हाथ का नियम', 'Fleming’s right-hand rule'], ['फ्लेमिंगचा डाव्या हाताचा नियम', 'फ्लेमिंग का बाएँ हाथ का नियम', 'Fleming’s left-hand rule'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'C', ['विद्युत मोटार फ्लेमिंगच्या डाव्या हाताच्या नियमावर कार्य करते.', 'विद्युत मोटर फ्लेमिंग के बाएँ हाथ के नियम पर कार्य करती है।', 'Electric motors work on Fleming’s left-hand rule (Force–Field–Current).']),

  mkMcq('BVM_PHY_17', 'Physics', 'EASY', 30,
    ['खालीलपैकी गटात न बसणारी (वेगळी) राशी कोणती?', 'निम्नलिखित में से कौन-सी भौतिक राशि अन्य से भिन्न है?', 'Which of the following physical quantities is different from the others?'],
    [['वस्तुमान (Mass)', 'द्रव्यमान (Mass)', 'Mass'], ['लांबी (Length)', 'लंबाई (Length)', 'Length'], ['वेळ (Time)', 'समय (Time)', 'Time'], ['घनता (Density)', 'घनत्व (Density)', 'Density']],
    'D', ['वस्तुमान, लांबी व वेळ या मूलभूत राशी आहेत, तर घनता ही साधित राशी (Derived quantity) आहे.', 'द्रव्यमान, लंबाई और समय मूल राशियाँ हैं, जबकि घनत्व व्युत्पन्न राशि है।', 'Mass, length, and time are fundamental quantities; density (mass/volume) is a derived quantity.']),

  mkMcq('BVM_PHY_18', 'Science & Space', 'MEDIUM', 30,
    ['भारताचा पहिला कृत्रिम उपग्रह ‘आर्यभट्ट’ कधी प्रक्षेपित करण्यात आला?', 'भारत का पहला उपग्रह ‘आर्यभट्ट’ कब प्रक्षेपित किया गया था?', 'When was India’s first satellite (Aryabhata) launched?'],
    [['१९ एप्रिल १९७५', '19 अप्रैल 1975', '19 April 1975'], ['४ ऑक्टोबर १९५७', '4 अक्टूबर 1957', '4 October 1957'], ['७ जून १९७९', '7 जून 1979', '7 June 1979'], ['१८ जुलै १९८०', '18 जुलाई 1980', '18 July 1980']],
    'A', ['१९ एप्रिल १९७५ रोजी सोव्हिएत रशियाच्या मदतीने ‘आर्यभट्ट’ उपग्रह अवकाशात सोडण्यात आला.', '19 अप्रैल 1975 को भारत का प्रथम उपग्रह ‘आर्यभट्ट’ प्रक्षेपित हुआ।', 'Aryabhata was launched on 19 April 1975, marking India’s entry into the space age.']),

  mkMcq('BVM_PHY_19', 'Physics', 'EASY', 30,
    ['विजा चमकताना हवेत तयार होणारा आणि सूर्याच्या अतिनील किरणांना शोषणारा वायू कोणता?', 'बिजली चमकने पर वायु में बनने वाली कौन-सी गैस सूर्य की पराबैंगनी किरणों को अवशोषित करती है?', 'Which gas is produced during lightning and absorbs ultraviolet radiation from sunlight?'],
    [['कार्बन डायऑक्साइड', 'कार्बन डाइऑक्साइड', 'Carbon dioxide'], ['हायड्रोजन', 'हाइड्रोजन', 'Hydrogen'], ['ओझोन (Ozone)', 'ओजोन (Ozone)', 'Ozone'], ['ऑक्सिजन', 'ऑक्सीजन', 'Oxygen']],
    'C', ['ओझोनचे (O₃) थर पृथ्वीचे हानिकारक अतिनील (UV) किरणांपासून संरक्षण करते.', 'ओजोन परत (O₃) पृथ्वी को हानिकारक पराबैंगनी किरणों से बचाती है।', 'Ozone (O₃) forms the protective stratospheric shield against harmful UV rays.']),
];

// ============================================================================
// PART 4: 19 UNIQUE TRILINGUAL CHEMISTRY MCQs
// ============================================================================
const CHEMISTRY_QUESTIONS = [
  mkMcq('BVM_CHM_01', 'Chemistry', 'EASY', 30,
    ['वस्तुमानाचे ऊर्जेत रूपांतर होऊ शकते (E = mc²), हे तत्त्व कोणी मांडले?', 'द्रव्यमान को ऊर्जा में बदला जा सकता है, यह सिद्धांत किसने दिया?', 'Who stated that mass can be converted into energy?'],
    [['लॅव्हॉझिए', 'लैवोजियर', 'Lavoisier'], ['मॅक्सवेल', 'मैक्सवेल', 'Maxwell'], ['जॉन डाल्टन', 'जॉन डाल्टन', 'John Dalton'], ['अल्बर्ट आइनस्टाईन', 'अल्बर्ट आइंस्टीन', 'Albert Einstein']],
    'D', ['अल्बर्ट आइनस्टाईन यांनी १९०५ मध्ये E = mc² हे जगप्रसिद्ध समीकरण मांडले.', 'अल्बर्ट आइंस्टीन ने 1905 में E = mc² का सिद्धांत दिया।', 'Albert Einstein published E = mc² in 1905 as part of Special Relativity.']),

  mkMcq('BVM_CHM_02', 'Chemistry', 'EASY', 30,
    ['खालीलपैकी कोणते ‘वायूमधील स्थायूचे’ मिश्रण आहे?', 'निम्नलिखित में से कौन गैस में ठोस का मिश्रण है?', 'Which of the following is a mixture of solid in gas?'],
    [['धूर (Smoke)', 'धुआँ (Smoke)', 'Smoke'], ['माती', 'मिट्टी', 'Soil'], ['समुद्राचे पाणी', 'समुद्र का जल', 'Sea water'], ['मसाल्यांचे मिश्रण', 'मसालों का मिश्रण', 'Mixture of spices']],
    'A', ['धुरामध्ये सूक्ष्म कार्बनचे स्थायू कण हवेत (वायूत) तरंगत असतात.', 'धुएँ में ठोस कार्बन कण वायु (गैस) में निलंबित रहते हैं।', 'Smoke is an aerosol of tiny solid carbon particles dispersed in air.']),

  mkMcq('BVM_CHM_03', 'Chemistry', 'MEDIUM', 30,
    ['इलेक्ट्रॉनवरील विद्युतप्रभार किती कूलॉम्ब (Coulomb) असतो?', 'इलेक्ट्रॉन पर आवेश कितने कूलॉम होता है?', 'The charge on an electron is ______ coulomb.'],
    [['1.6 × 10⁻¹⁹', '1.6 × 10⁻¹⁹', '1.6 × 10⁻¹⁹'], ['9.1 × 10⁻²⁷', '9.1 × 10⁻²⁷', '9.1 × 10⁻²⁷'], ['1.6 × 10⁻³¹', '1.6 × 10⁻³¹', '1.6 × 10⁻³¹'], ['9.1 × 10⁻³¹', '9.1 × 10⁻³¹', '9.1 × 10⁻³¹']],
    'A', ['इलेक्ट्रॉनचा ऋण प्रभार -1.6 × 10⁻¹⁹ C आणि वस्तुमान 9.1 × 10⁻³¹ kg असते.', 'इलेक्ट्रॉन का आवेश -1.6 × 10⁻¹⁹ C और द्रव्यमान 9.1 × 10⁻³¹ kg होता है।', 'Robert Millikan measured the elementary electron charge (1.6 × 10⁻¹⁹ C) in his oil-drop experiment.']),

  mkMcq('BVM_CHM_04', 'Chemistry', 'MEDIUM', 30,
    ['खालीलपैकी कोणते मूलद्रव्य परिवर्ती संयुजा (Variable Valency) दर्शविते?', 'निम्नलिखित में से कौन-सा तत्व परिवर्ती संयोजकता (Variable Valency) दर्शाता है?', 'Which of the following elements shows variable valency?'],
    [['सोडियम (Na)', 'सोडियम (Na)', 'Sodium'], ['तांबे (Copper — Cu)', 'ताँबा (Copper — Cu)', 'Copper'], ['मॅग्नेशियम (Mg)', 'मैग्नीशियम (Mg)', 'Magnesium'], ['जस्त (Zn)', 'जस्ता (Zn)', 'Zinc']],
    'B', ['तांबे (Cu) हे +1 (क्युप्रस) आणि +2 (क्युप्रिक) अशा दोन संयुजा दर्शविते.', 'ताँबा (Cu) +1 और +2 दोनों संयोजकताएँ दर्शाता है।', 'Copper exhibits variable valencies of +1 (Cuprous) and +2 (Cupric).']),

  mkMcq('BVM_CHM_05', 'Chemistry', 'EASY', 30,
    ['कोणत्याही कक्षेत सामावणाऱ्या कमाल इलेक्ट्रॉनची संख्या कोणत्या सूत्राने दिली जाते?', 'किसी भी कक्षा में अधिकतम इलेक्ट्रॉनों की संख्या किस सूत्र से दी जाती है?', 'The maximum number of electrons in any orbit (shell) is given by —'],
    [['2n', '2n', '2n'], ['2n²', '2n²', '2n²'], ['n²', 'n²', 'n²'], ['n', 'n', 'n']],
    'B', ['बोर-बरी नियमानुसार K, L, M, N कक्षांमध्ये अनुक्रमे २, ८, १८, ३२ इलेक्ट्रॉन मावतात.', 'बोर-बरी नियम के अनुसार K, L, M, N कक्षाओं में अधिकतम 2, 8, 18, 32 इलेक्ट्रॉन होते हैं।', 'By Bohr-Bury’s 2n² rule, shells hold up to 2, 8, 18, and 32 electrons.']),

  mkMcq('BVM_CHM_06', 'Chemistry', 'EASY', 30,
    ['अणूचे केंद्रकीय प्रारूप (Nuclear Model of Atom) कोणी मांडले?', 'परमाणु का नाभिकीय मॉडल किसने प्रस्तावित किया?', 'The nuclear model of the atom was proposed by —'],
    [['ई. गोल्डस्टीन', 'ई. गोल्डस्टीन', 'E. Goldstein'], ['नील्स बोर', 'नील्स बोर', 'Niels Bohr'], ['जे. जे. थॉमसन', 'जे. जे. थॉमसन', 'J. J. Thomson'], ['अर्नेस्ट रुदरफोर्ड', 'अर्नेस्ट रदरफोर्ड', 'Ernest Rutherford']],
    'D', ['१९११ मध्ये सुवर्णपत्र प्रयोगाद्वारे रुदरफोर्ड यांनी अणूकेंद्रकाचा शोध लावला.', '1911 में स्वर्ण-पन्नी प्रयोग से रदरफोर्ड ने परमाणु नाभिक की खोज की।', 'Rutherford discovered the dense atomic nucleus via his famous 1911 gold-foil experiment.']),

  mkMcq('BVM_CHM_07', 'Chemistry', 'MEDIUM', 30,
    ['खालीलपैकी कोणते आम्लारीधर्मी मूलक (Basic Radical) आहे?', 'निम्नलिखित में से कौन क्षारीय मूलक (Basic Radical) है?', 'Which of the following is a basic radical?'],
    [['HCO₃⁻', 'HCO₃⁻', 'HCO₃⁻'], ['NH₄⁺ (अमोनियम)', 'NH₄⁺ (अमोनियम)', 'NH₄⁺'], ['OH⁻', 'OH⁻', 'OH⁻'], ['NO₃⁻', 'NO₃⁻', 'NO₃⁻']],
    'B', ['धन प्रभारित आयनांना आम्लारीधर्मी मूलके (Basic radicals / Cations) म्हणतात.', 'धनावेशित आयनों को क्षारीय मूलक (Basic radicals) कहते हैं।', 'Positively charged ions (cations) like NH₄⁺ are called basic radicals.']),

  mkMcq('BVM_CHM_08', 'Chemistry', 'EASY', 30,
    ['सिल्व्हर नायट्रेटचे रेणुसूत्र कोणते आहे?', 'सिल्वर नाइट्रेट का रासायनिक सूत्र क्या है?', 'What is the molecular formula of silver nitrate?'],
    [['AgCl', 'AgCl', 'AgCl'], ['NaNO₃', 'NaNO₃', 'NaNO₃'], ['AgNO₃', 'AgNO₃', 'AgNO₃'], ['NaCl', 'NaCl', 'NaCl']],
    'C', ['मतदानाच्या वेळी बोटावर लावल्या जाणाऱ्या न पुसल्या जाणाऱ्या शाईत AgNO₃ असते.', 'मतदान की अमिट स्याही में सिल्वर नाइट्रेट (AgNO₃) का उपयोग होता है।', 'Silver nitrate (AgNO₃) is the key compound in indelible election ink.']),

  mkMcq('BVM_CHM_09', 'Chemistry', 'EASY', 30,
    ['सोडियम ऑक्साईडचे अचूक रासायनिक सूत्र कोणते?', 'सोडियम ऑक्साइड का सही रासायनिक सूत्र क्या है?', 'What is the correct formula of sodium oxide?'],
    [['NaO', 'NaO', 'NaO'], ['Na₂O', 'Na₂O', 'Na₂O'], ['NaO₂', 'NaO₂', 'NaO₂'], ['Na₂O₂', 'Na₂O₂', 'Na₂O₂']],
    'B', ['सोडियमची संयुजा १ आणि ऑक्सिजनची संयुजा २ असल्याने सूत्र Na₂O तयार होते.', 'सोडियम की संयोजकता 1 और ऑक्सीजन की 2 होने से सूत्र Na₂O बनता है।', 'With Na⁺ and O²⁻ ions, sodium oxide has the formula Na₂O.']),

  mkMcq('BVM_CHM_10', 'Chemistry', 'EASY', 30,
    ['कोणता धातू प्रखर पांढऱ्या प्रकाशाने जळून पांढरी भुकटी तयार करतो?', 'कौन-सी धातु चमकदार सफेद प्रकाश के साथ जलकर सफेद चूर्ण बनाती है?', 'Which metal burns with a dazzling white light giving a white powder?'],
    [['सोडियम', 'सोडियम', 'Sodium'], ['अ‍ॅल्युमिनियम', 'एल्यूमीनियम', 'Aluminium'], ['लोखंड', 'लोहा', 'Iron'], ['मॅग्नेशियम (Magnesium)', 'मैग्नीशियम (Magnesium)', 'Magnesium']],
    'D', ['मॅग्नेशियमची फीत हवेत जळाल्यावर मॅग्नेशियम ऑक्साईडची (MgO) पांढरी राख तयार होते.', 'मैग्नीशियम रिबन जलने पर मैग्नीशियम ऑक्साइड (MgO) का सफेद चूर्ण बनता है।', 'Burning magnesium ribbon produces white Magnesium Oxide (MgO) ash.']),

  mkMcq('BVM_CHM_11', 'Chemistry', 'MEDIUM', 30,
    ['खालीलपैकी कोणत्या पदार्थाचे उष्णतेमुळे अपघटन (Thermal Decomposition) होते?', 'निम्नलिखित में से किस पदार्थ का ऊष्मीय अपघटन होता है?', 'Which of the following substances undergoes thermal decomposition?'],
    [['KClO₃', 'KClO₃', 'KClO₃'], ['HgO', 'HgO', 'HgO'], ['(a) आणि (b) दोन्ही', '(a) और (b) दोनों', 'Both (a) & (b)'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'C', ['KClO₃ आणि HgO या दोन्हींना उष्णता दिल्यास ऑक्सिजन वायू मुक्त होतो.', 'KClO₃ और HgO दोनों को गर्म करने पर ऑक्सीजन गैस निकलती है।', 'Both Potassium chlorate (KClO₃) and Mercuric oxide (HgO) decompose on heating to release O₂.']),

  mkMcq('BVM_CHM_12', 'Chemistry', 'MEDIUM', 30,
    ['खालीलपैकी कोणता पदार्थ ऑक्सिडीकारक (Oxidising Agent) आहे?', 'निम्नलिखित में से कौन ऑक्सीकारक (Oxidising Agent) है?', 'Which of the following is an oxidising agent?'],
    [['हायड्रोजन पेरॉक्साइड (H₂O₂)', 'हाइड्रोजन पेरोक्साइड (H₂O₂)', 'Hydrogen peroxide'], ['कार्बन मोनॉक्साइड (CO)', 'कार्बन मोनोऑक्साइड (CO)', 'Carbon monoxide'], ['हायड्रोजन (H₂)', 'हाइड्रोजन (H₂)', 'Hydrogen'], ['स्टॅनस क्लोराईड (SnCl₂)', 'स्टैनस क्लोराइड (SnCl₂)', 'Stannous chloride']],
    'A', ['हायड्रोजन पेरॉक्साइड (H₂O₂) जखम स्वच्छ करण्यासाठी व विरंजनासाठी वापरले जाते.', 'हाइड्रोजन पेरोक्साइड (H₂O₂) एक प्रबल ऑक्सीकारक और रोगाणुरोधक है।', 'Hydrogen peroxide (H₂O₂) readily donates oxygen and acts as a strong oxidising agent.']),

  mkMcq('BVM_CHM_13', 'Chemistry', 'MEDIUM', 30,
    ['खालीलपैकी कोणते उभयधर्मी (आम्लधर्मी व आम्लारीधर्मी दोन्ही) ऑक्साईड आहे?', 'निम्नलिखित में से कौन उभयधर्मी (अम्लीय तथा क्षारीय दोनों) ऑक्साइड है?', 'Which of the following is an amphoteric (both basic and acidic) oxide?'],
    [['CaO', 'CaO', 'CaO'], ['MgO', 'MgO', 'MgO'], ['ZnO (झिंक ऑक्साईड)', 'ZnO (जिंक ऑक्साइड)', 'ZnO'], ['यापैकी नाही', 'इनमें से कोई नहीं', 'None of these']],
    'C', ['झिंक ऑक्साईड (ZnO) व अ‍ॅल्युमिनियम ऑक्साईड (Al₂O₃) ही दोन्ही आम्ल व आम्लारीशी अभिक्रिया करतात.', 'ZnO और Al₂O₃ दोनों अम्ल और क्षार दोनों से अभिक्रिया करते हैं।', 'Amphoteric oxides like ZnO and Al₂O₃ react with both acids and bases to form salt and water.']),

  mkMcq('BVM_CHM_14', 'Chemistry', 'EASY', 30,
    ['रासायनिक अभिक्रियेचा वेग बदलणाऱ्या पण स्वतः न बदलणाऱ्या पदार्थाला काय म्हणतात?', 'रासायनिक अभिक्रिया की दर को बदलने वाले पदार्थ को क्या कहते हैं?', 'The substance which alters the rate of a chemical reaction is called —'],
    [['ऑक्सिडीकारक', 'ऑक्सीकारक', 'Oxidizing agent'], ['उत्प्रेरक (Catalyst)', 'उत्प्रेरक (Catalyst)', 'Catalyst'], ['ऑक्सिडीकरण', 'ऑक्सीकरण', 'Oxidation'], ['क्षपण', 'अपचयन', 'Reduction']],
    'B', ['उत्प्रेरक अभिक्रियेचा वेग वाढवतो पण स्वतः अभिक्रियेत खर्च होत नाही.', 'उत्प्रेरक अभिक्रिया की गति बढ़ाता है और स्वयं अपरिवर्तित रहता है।', 'A catalyst speeds up a reaction by lowering activation energy without being consumed.']),

  mkMcq('BVM_CHM_15', 'Chemistry', 'HARD', 30,
    ['खालीलपैकी कोणते उदासीन ऑक्साईड (Neutral Oxide) आहे?', 'निम्नलिखित में से कौन उदासीन ऑक्साइड (Neutral Oxide) है?', 'Which of the following is a neutral oxide?'],
    [['SO₂', 'SO₂', 'SO₂'], ['CaO', 'CaO', 'CaO'], ['Al₂O₃', 'Al₂O₃', 'Al₂O₃'], ['NO (नायट्रिक ऑक्साईड)', 'NO (नाइट्रिक ऑक्साइड)', 'NO']],
    'D', ['NO, N₂O आणि CO ही उदासीन ऑक्साईड्स आहेत; ती लिटमस कागदाचा रंग बदलत नाहीत.', 'NO, N₂O और CO उदासीन ऑक्साइड हैं जो लिटमस पर कोई प्रभाव नहीं डालते।', 'Nitric oxide (NO), CO, and N₂O are neutral oxides — neither acidic nor basic.']),

  mkMcq('BVM_CHM_16', 'Chemistry', 'MEDIUM', 30,
    ['खालीलपैकी कोणते स्फटिकजलयुक्त क्षार (Hydrated Salt) आहे?', 'निम्नलिखित में से कौन जलयोजित लवण (Hydrated Salt) है?', 'Which of the following is a hydrated salt?'],
    [['पोटॅशियम सल्फेट', 'पोटैशियम सल्फेट', 'Potassium sulphate'], ['अमोनियम सल्फेट', 'अमोनियम सल्फेट', 'Ammonium sulphate'], ['सोडियम नायट्रेट', 'सोडियम नाइट्रेट', 'Sodium nitrate'], ['फेरस सल्फेट (FeSO₄·7H₂O)', 'फेरस सल्फेट (FeSO₄·7H₂O)', 'Ferrous sulphate']],
    'D', ['हिरव्या रंगाच्या फेरस सल्फेटला (FeSO₄·7H₂O) ‘हिरवा कसीस’ असेही म्हणतात.', 'फेरस सल्फेट (FeSO₄·7H₂O) को हरा कसीस (Green Vitriol) भी कहते हैं।', 'Ferrous sulphate heptahydrate (FeSO₄·7H₂O) is also known as green vitriol.']),

  mkMcq('BVM_CHM_17', 'Chemistry', 'MEDIUM', 30,
    ['पाण्याला कायमचा जडपणा (Permanent Hardness) कोणत्या क्षारामुळे येतो?', 'जल में स्थायी कठोरता किस लवण के कारण होती है?', 'Which salt causes permanent hardness in water?'],
    [['CaSO₄ (कॅल्शियम सल्फेट)', 'CaSO₄ (कैल्शियम सल्फेट)', 'CaSO₄'], ['CaCO₃', 'CaCO₃', 'CaCO₃'], ['MgCO₃', 'MgCO₃', 'MgCO₃'], ['KNO₃', 'KNO₃', 'KNO₃']],
    'A', ['कॅल्शियम व मॅग्नेशियमच्या सल्फेट व क्लोराईड क्षारांमुळे पाण्याला कायमचा जडपणा येतो.', 'कैल्शियम व मैग्नीशियम के सल्फेट और क्लोराइड से जल में स्थायी कठोरता आती है।', 'Permanent hardness is caused by dissolved sulphates and chlorides of Ca and Mg (like CaSO₄).']),

  mkMcq('BVM_CHM_18', 'Chemistry', 'MEDIUM', 30,
    ['ऑक्झॅलिक आम्लाचे (Oxalic Acid) रासायनिक सूत्र कोणते?', 'ऑक्सालिक अम्ल का रासायनिक सूत्र क्या है?', 'What is the chemical formula of oxalic acid?'],
    [['H-COOH', 'H-COOH', 'H-COOH'], ['(COOH)₂', '(COOH)₂', '(COOH)₂'], ['CH₃COOH', 'CH₃COOH', 'CH₃COOH'], ['H₂CO₃', 'H₂CO₃', 'H₂CO₃']],
    'B', ['टोमॅटो आणि पालक यांमध्ये नैसर्गिकरीत्या ऑक्झॅलिक आम्ल आढळते.', 'टमाटर और पालक में प्राकृतिक रूप से ऑक्सालिक अम्ल पाया जाता है।', 'Oxalic acid ((COOH)₂) occurs naturally in spinach and tomatoes.']),

  mkMcq('BVM_CHM_19', 'Chemistry', 'EASY', 30,
    ['धातूंची हायड्रोजनशी अभिक्रिया होऊन तयार होणाऱ्या संयुगांना काय म्हणतात?', 'धातुओं की हाइड्रोजन से अभिक्रिया द्वारा बने यौगिक क्या कहलाते हैं?', 'Compounds formed by the reaction of metals with hydrogen are called —'],
    [['ऑक्साईड्स (Oxides)', 'ऑक्साइड (Oxides)', 'Oxides'], ['हायड्राईड्स (Hydrides)', 'हाइड्राइड (Hydrides)', 'Hydrides'], ['नायट्राईड्स (Nitrides)', 'नाइट्राइड (Nitrides)', 'Nitrides'], ['हॅलाईड्स (Halides)', 'हैलाइड (Halides)', 'Halides']],
    'B', ['सोडियम हायड्राईड (NaH) व कॅल्शियम हायड्राईड (CaH₂) ही धातू हायड्राईड्सची उदाहरणे आहेत.', 'NaH और CaH₂ धातु हाइड्राइड के उदाहरण हैं।', 'Metals react with hydrogen to form metal hydrides such as NaH and CaH₂.']),
];

const ALL_NEW_TEACHER_QUESTIONS = [
  ...GK_QUESTIONS,
  ...BIOLOGY_QUESTIONS,
  ...PHYSICS_QUESTIONS,
  ...CHEMISTRY_QUESTIONS,
];

console.log(`[import] Prepared ${ALL_NEW_TEACHER_QUESTIONS.length} verified trilingual teacher questions.`);

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;');

// 1. Upsert all 121 teacher questions into Global Question Library + Question Versions
const upsertLib = db.prepare(
  `INSERT INTO question_library (id, current_version, source_origin, payload_json, updated_at_iso)
   VALUES (?, 1, 'IMPORTED_ARCHIVE', ?, ?)
   ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at_iso = excluded.updated_at_iso`
);
const upsertVer = db.prepare(
  `INSERT OR REPLACE INTO question_versions (id, question_id, version, change_summary, payload_json, created_at_iso)
   VALUES (?, ?, 1, 'Imported & verified trilingual teacher archive question', ?, ?)`
);

db.exec('BEGIN IMMEDIATE;');
for (const q of ALL_NEW_TEACHER_QUESTIONS) {
  const payload = JSON.stringify(q);
  upsertLib.run(q.id, payload, nowIso);
  upsertVer.run(`${q.id}_v1`, q.id, payload, nowIso);
}
db.exec('COMMIT;');
console.log(`[import] Saved ${ALL_NEW_TEACHER_QUESTIONS.length} questions into SQLite question_library.`);

// 2. Ensure 16 rich Maharashtra school teams exist in team_registry
const existingTeamRows = db.prepare('SELECT id, team_json FROM team_registry').all();
const existingTeams = existingTeamRows.map((r) => JSON.parse(r.team_json));

const EXTRA_SCHOOL_TEAMS = [
  { id: 'BVM_T01', teamName: 'शिवनेरी (Shivneri)', schoolName: 'बाल विद्यामंदिर हायस्कूल, परभणी', members: [{ id: 'm1', fullName: 'आरव कुलकर्णी', isCaptain: true }, { id: 'm2', fullName: 'अनन्या देशमुख' }], pocs: [{ id: 'p1', name: 'प्रा. देशपांडे', role: 'शिक्षक प्रतिनिधी', mobile: '9822011001' }] },
  { id: 'BVM_T02', teamName: 'रायगड (Raigad)', schoolName: 'सरस्वती विद्यालय, परभणी', members: [{ id: 'm3', fullName: 'ओमकार जोशी', isCaptain: true }, { id: 'm4', fullName: 'रिया पाटील' }], pocs: [{ id: 'p2', name: 'श्रीमती कुलकर्णी', role: 'शिक्षक प्रतिनिधी', mobile: '9822011002' }] },
  { id: 'BVM_T03', teamName: 'प्रतापगड (Pratapgad)', schoolName: 'ज्ञानप्रबोधिनी प्रशाला, परभणी', members: [{ id: 'm5', fullName: 'प्रणव शिंदे', isCaptain: true }, { id: 'm6', fullName: 'तन्वी चव्हाण' }], pocs: [{ id: 'p3', name: 'श्री. जाधव', role: 'शिक्षक प्रतिनिधी', mobile: '9822011003' }] },
  { id: 'BVM_T04', teamName: 'सिंहगड (Sinhagad)', schoolName: 'न्यू इंग्लिश स्कूल, पूर्णा', members: [{ id: 'm7', fullName: 'वेदांत पवार', isCaptain: true }, { id: 'm8', fullName: 'सई मोरे' }], pocs: [{ id: 'p4', name: 'श्री. गायकवाड', role: 'शिक्षक प्रतिनिधी', mobile: '9822011004' }] },
  { id: 'BVM_T05', teamName: 'तोरणा (Torna)', schoolName: 'शारदा विद्यालय, जिंतूर', members: [{ id: 'm9', fullName: 'अथर्व साठे', isCaptain: true }, { id: 'm10', fullName: 'काव्या गोखले' }], pocs: [{ id: 'p5', name: 'प्रा. काळे', role: 'शिक्षक प्रतिनिधी', mobile: '9822011005' }] },
  { id: 'BVM_T06', teamName: 'पुरंदर (Purandar)', schoolName: 'गांधी विद्यालय, सेलू', members: [{ id: 'm11', fullName: 'सिद्धार्थ काळे', isCaptain: true }, { id: 'm12', fullName: 'ईशा भोसले' }], pocs: [{ id: 'p6', name: 'श्रीमती सावंत', role: 'शिक्षक प्रतिनिधी', mobile: '9822011006' }] },
  { id: 'BVM_T07', teamName: 'पन्हाळा (Panhala)', schoolName: 'विद्यावर्धिनी हायस्कूल, मानवत', members: [{ id: 'm13', fullName: 'आदित्य माने', isCaptain: true }, { id: 'm14', fullName: 'मीरा महाजन' }], pocs: [{ id: 'p7', name: 'श्री. शिंदे', role: 'शिक्षक प्रतिनिधी', mobile: '9822011007' }] },
  { id: 'BVM_T08', teamName: 'सिंधुदुर्ग (Sindhudurg)', schoolName: 'स्वामी विवेकानंद विद्यालय, पाथरी', members: [{ id: 'm15', fullName: 'यश बर्वे', isCaptain: true }, { id: 'm16', fullName: 'श्रुती आपटे' }], pocs: [{ id: 'p8', name: 'प्रा. मोरे', role: 'शिक्षक प्रतिनिधी', mobile: '9822011008' }] },
  { id: 'BVM_T09', teamName: 'देवगिरी (Devgiri)', schoolName: 'जिल्हा परिषद प्रशाला, गंगाखेड', members: [{ id: 'm17', fullName: 'रोहन कदम', isCaptain: true }, { id: 'm18', fullName: 'आरोही निकम' }], pocs: [{ id: 'p9', name: 'श्री. राठोड', role: 'शिक्षक प्रतिनिधी', mobile: '9822011009' }] },
  { id: 'BVM_T10', teamName: 'राजगड (Rajgad)', schoolName: 'मॉडेल हायस्कूल, सोनपेठ', members: [{ id: 'm19', fullName: 'तेजस नाईक', isCaptain: true }, { id: 'm20', fullName: 'प्रांजल दळवी' }], pocs: [{ id: 'p10', name: 'श्रीमती जोशी', role: 'शिक्षक प्रतिनिधी', mobile: '9822011010' }] },
  { id: 'BVM_T11', teamName: 'विजयदुर्ग (Vijaydurg)', schoolName: 'शिवाजी विद्यालय, पालम', members: [{ id: 'm21', fullName: 'निखिल गद्रे', isCaptain: true }, { id: 'm22', fullName: 'मानसी वर्तक' }], pocs: [{ id: 'p11', name: 'श्री. पाटील', role: 'शिक्षक प्रतिनिधी', mobile: '9822011011' }] },
  { id: 'BVM_T12', teamName: 'जंजिरा (Janjira)', schoolName: 'भारतमाता विद्यालय, वसमत', members: [{ id: 'm23', fullName: 'सौरभ दातार', isCaptain: true }, { id: 'm24', fullName: 'नंदिनी केळकर' }], pocs: [{ id: 'p12', name: 'प्रा. पवार', role: 'शिक्षक प्रतिनिधी', mobile: '9822011012' }] },
  { id: 'BVM_T13', teamName: 'लोहगड (Lohagad)', schoolName: 'संस्कार पब्लिक स्कूल, नांदेड', members: [{ id: 'm25', fullName: 'कबीर साळुंखे', isCaptain: true }, { id: 'm26', fullName: 'दिशा ताम्हणकर' }], pocs: [{ id: 'p13', name: 'श्रीमती चव्हाण', role: 'शिक्षक प्रतिनिधी', mobile: '9822011013' }] },
  { id: 'BVM_T14', teamName: 'सज्जनगड (Sajjangad)', schoolName: 'महाराष्ट्र विद्यालय, हिंगोली', members: [{ id: 'm27', fullName: 'ईशान भिडे', isCaptain: true }, { id: 'm28', fullName: 'अन्विता लिमये' }], pocs: [{ id: 'p14', name: 'श्री. देसाई', role: 'शिक्षक प्रतिनिधी', mobile: '9822011014' }] },
  { id: 'BVM_T15', teamName: 'विशालगड (Vishalgad)', schoolName: 'संत ज्ञानेश्वर विद्यालय, जालना', members: [{ id: 'm29', fullName: 'अर्जुन गोळे', isCaptain: true }, { id: 'm30', fullName: 'अदिती पटवर्धन' }], pocs: [{ id: 'p15', name: 'प्रा. भोसले', role: 'शिक्षक प्रतिनिधी', mobile: '9822011015' }] },
  { id: 'BVM_T16', teamName: 'अजिंक्यतारा (Ajinkyatara)', schoolName: 'लोकमान्य टिळक प्रशाला, बीड', members: [{ id: 'm31', fullName: 'ध्रुव फडके', isCaptain: true }, { id: 'm32', fullName: 'सान्वी रानडे' }], pocs: [{ id: 'p16', name: 'श्रीमती अभ्यंकर', role: 'शिक्षक प्रतिनिधी', mobile: '9822011016' }] },
];

const upsertTeam = db.prepare(
  `INSERT INTO team_registry (id, team_json, updated_at_iso)
   VALUES (?, ?, ?)
   ON CONFLICT(id) DO UPDATE SET team_json = excluded.team_json, updated_at_iso = excluded.updated_at_iso`
);

const sixteenTeams = EXTRA_SCHOOL_TEAMS.map((t, idx) => ({
  ...t,
  tableBadge: `Table ${(idx % 4) + 1}`,
  seatingOrder: idx + 1,
  status: 'ACTIVE',
}));

db.exec('BEGIN IMMEDIATE;');
for (const t of sixteenTeams) {
  upsertTeam.run(t.id, JSON.stringify(t), nowIso);
}
db.exec('COMMIT;');

// 3. Pull up to 12 existing rich multimedia/special questions (Picture, Clues, Wager, Audio) from question_library
const existingLibRows = db.prepare('SELECT payload_json FROM question_library').all();
const existingSpecialQs = existingLibRows
  .map((r) => JSON.parse(r.payload_json))
  .filter(
    (q) =>
      q &&
      !String(q.id).startsWith('BVM_') &&
      (q.mediaAssetId || ['VISUAL_REVEAL', 'PIC_REVEAL', 'PROGRESSIVE_CLUE', 'CLUES', 'WAGER', 'WORD_REVEAL', 'IMAGE_IDENTIFICATION'].includes(q.typeId))
  )
  .slice(0, 12);

// Combine all 121 teacher questions + up to 12 existing multimedia questions for this quiz
const quizQuestions = [...ALL_NEW_TEACHER_QUESTIONS, ...existingSpecialQs];

// Build 16 Fixture Slots (SLOT_A..SLOT_P) mapped 1:1 to sixteenTeams
const fixtureSlots = sixteenTeams.map((t, idx) => {
  const code = String.fromCharCode(65 + idx);
  return {
    slotId: `SLOT_${code}`,
    slotCode: code,
    slotLabel: `Team ${code}`,
    mappedTeamId: t.id,
  };
});

const materializedTeams = fixtureSlots.map((slot, idx) => {
  const t = sixteenTeams[idx];
  return {
    ...t,
    teamName: `${slot.slotLabel} — ${t.teamName}`,
    fixtureSlotCode: slot.slotCode,
    fixtureSlotId: slot.slotId,
  };
});

// Round 1 (4 Matches x 4 Teams = 16 Teams): 48 Questions (12 per match: 3 Bio + 3 Phy + 3 Chm + 3 GK!)
const r1M1Qs = [
  ...BIOLOGY_QUESTIONS.slice(0, 3),
  ...PHYSICS_QUESTIONS.slice(0, 3),
  ...CHEMISTRY_QUESTIONS.slice(0, 3),
  ...GK_QUESTIONS.slice(0, 3),
].map((q) => q.id);

const r1M2Qs = [
  ...BIOLOGY_QUESTIONS.slice(3, 6),
  ...PHYSICS_QUESTIONS.slice(3, 6),
  ...CHEMISTRY_QUESTIONS.slice(3, 6),
  ...GK_QUESTIONS.slice(3, 6),
].map((q) => q.id);

const r1M3Qs = [
  ...BIOLOGY_QUESTIONS.slice(6, 9),
  ...PHYSICS_QUESTIONS.slice(6, 9),
  ...CHEMISTRY_QUESTIONS.slice(6, 9),
  ...GK_QUESTIONS.slice(6, 9),
].map((q) => q.id);

const r1M4Qs = [
  ...BIOLOGY_QUESTIONS.slice(9, 12),
  ...PHYSICS_QUESTIONS.slice(9, 12),
  ...CHEMISTRY_QUESTIONS.slice(9, 12),
  ...GK_QUESTIONS.slice(9, 12),
].map((q) => q.id);

// Round 2 (2 Semi-Final Matches x 4 Teams = 8 Teams): 32 Questions (16 per match)
const r2M1Qs = [
  ...GK_QUESTIONS.slice(12, 22),
  ...BIOLOGY_QUESTIONS.slice(12, 14),
  ...PHYSICS_QUESTIONS.slice(12, 14),
  ...CHEMISTRY_QUESTIONS.slice(12, 14),
].map((q) => q.id);

const r2M2Qs = [
  ...GK_QUESTIONS.slice(22, 32),
  ...BIOLOGY_QUESTIONS.slice(14, 16),
  ...PHYSICS_QUESTIONS.slice(14, 16),
  ...CHEMISTRY_QUESTIONS.slice(14, 16),
].map((q) => q.id);

// Round 3 (Grand Finale — 1 Final Match x 4 Teams): 24 Questions (Teacher Finale GK/Sci + Open-Ended + Existing Multimedia)
const r3FinalQs = [
  ...GK_QUESTIONS.slice(32, 44),
  ...GK_QUESTIONS.slice(57, 61), // 4 Open-Ended Marathi Literature questions!
  ...BIOLOGY_QUESTIONS.slice(16, 18),
  ...PHYSICS_QUESTIONS.slice(16, 18),
  ...existingSpecialQs.slice(0, 4),
].map((q) => q.id);

function mkSeatMap(slotIds) {
  return Object.fromEntries(slotIds.map((sid, i) => [sid, i + 1]));
}
function mkZeroScores(slotIds) {
  return Object.fromEntries(slotIds.map((sid) => [sid, 0]));
}

const r1Matches = [
  { id: 'BVM16_R1_M1', index: 1, title: 'Match 1', status: 'PENDING', participantSlotIds: ['SLOT_A', 'SLOT_B', 'SLOT_C', 'SLOT_D'], seatMapBySlot: mkSeatMap(['SLOT_A', 'SLOT_B', 'SLOT_C', 'SLOT_D']), questionIds: r1M1Qs, scoresBySlot: mkZeroScores(['SLOT_A', 'SLOT_B', 'SLOT_C', 'SLOT_D']) },
  { id: 'BVM16_R1_M2', index: 2, title: 'Match 2', status: 'PENDING', participantSlotIds: ['SLOT_E', 'SLOT_F', 'SLOT_G', 'SLOT_H'], seatMapBySlot: mkSeatMap(['SLOT_E', 'SLOT_F', 'SLOT_G', 'SLOT_H']), questionIds: r1M2Qs, scoresBySlot: mkZeroScores(['SLOT_E', 'SLOT_F', 'SLOT_G', 'SLOT_H']) },
  { id: 'BVM16_R1_M3', index: 3, title: 'Match 3', status: 'PENDING', participantSlotIds: ['SLOT_I', 'SLOT_J', 'SLOT_K', 'SLOT_L'], seatMapBySlot: mkSeatMap(['SLOT_I', 'SLOT_J', 'SLOT_K', 'SLOT_L']), questionIds: r1M3Qs, scoresBySlot: mkZeroScores(['SLOT_I', 'SLOT_J', 'SLOT_K', 'SLOT_L']) },
  { id: 'BVM16_R1_M4', index: 4, title: 'Match 4', status: 'PENDING', participantSlotIds: ['SLOT_M', 'SLOT_N', 'SLOT_O', 'SLOT_P'], seatMapBySlot: mkSeatMap(['SLOT_M', 'SLOT_N', 'SLOT_O', 'SLOT_P']), questionIds: r1M4Qs, scoresBySlot: mkZeroScores(['SLOT_M', 'SLOT_N', 'SLOT_O', 'SLOT_P']) },
];

const r2Matches = [
  {
    id: 'BVM16_R2_M1',
    index: 1,
    title: 'Semi-Final 1',
    status: 'PENDING',
    participantSlotIds: [],
    seatMapBySlot: {},
    questionIds: r2M1Qs,
    scoresBySlot: {},
    seedSources: [
      { fromRoundId: 'BVM16_R1', fromMatchId: 'BVM16_R1_M1', rank: 1, label: 'R1 Match 1 · #1' },
      { fromRoundId: 'BVM16_R1', fromMatchId: 'BVM16_R1_M2', rank: 2, label: 'R1 Match 2 · #2' },
      { fromRoundId: 'BVM16_R1', fromMatchId: 'BVM16_R1_M3', rank: 1, label: 'R1 Match 3 · #1' },
      { fromRoundId: 'BVM16_R1', fromMatchId: 'BVM16_R1_M4', rank: 2, label: 'R1 Match 4 · #2' },
    ],
  },
  {
    id: 'BVM16_R2_M2',
    index: 2,
    title: 'Semi-Final 2',
    status: 'PENDING',
    participantSlotIds: [],
    seatMapBySlot: {},
    questionIds: r2M2Qs,
    scoresBySlot: {},
    seedSources: [
      { fromRoundId: 'BVM16_R1', fromMatchId: 'BVM16_R1_M2', rank: 1, label: 'R1 Match 2 · #1' },
      { fromRoundId: 'BVM16_R1', fromMatchId: 'BVM16_R1_M1', rank: 2, label: 'R1 Match 1 · #2' },
      { fromRoundId: 'BVM16_R1', fromMatchId: 'BVM16_R1_M4', rank: 1, label: 'R1 Match 4 · #1' },
      { fromRoundId: 'BVM16_R1', fromMatchId: 'BVM16_R1_M3', rank: 2, label: 'R1 Match 3 · #2' },
    ],
  },
];

const r3Matches = [
  {
    id: 'BVM16_R3_M1',
    index: 1,
    title: 'Grand Finale',
    status: 'PENDING',
    participantSlotIds: [],
    seatMapBySlot: {},
    questionIds: r3FinalQs,
    scoresBySlot: {},
    seedSources: [
      { fromRoundId: 'BVM16_R2', fromMatchId: 'BVM16_R2_M1', rank: 1, label: 'Semi-Final 1 · #1' },
      { fromRoundId: 'BVM16_R2', fromMatchId: 'BVM16_R2_M2', rank: 1, label: 'Semi-Final 2 · #1' },
      { fromRoundId: 'BVM16_R2', fromMatchId: 'BVM16_R2_M1', rank: 2, label: 'Semi-Final 1 · #2' },
      { fromRoundId: 'BVM16_R2', fromMatchId: 'BVM16_R2_M2', rank: 2, label: 'Semi-Final 2 · #2' },
    ],
  },
];

const newQuizId = 'QUIZ_BVM_KBC_16_2026';
const newQuiz = {
  id: newQuizId,
  title: 'बाल विद्यामंदिर आंतरशालेय प्रश्नमंजुषा २०२६ (१६ संघ · KBC)',
  organizationName: 'बाल विद्यामंदिर शिक्षण संस्था, परभणी',
  year: 2026,
  eventStartDate: '2026-12-20',
  eventEndDate: '2026-12-20',
  venue: 'बाल विद्यामंदिर मुख्य सभागृह, परभणी',
  officials: [
    { id: 'off_1', name: 'प्रा. देशमुख', role: 'मुख्य प्रश्नसंचालक (Quizmaster)' },
    { id: 'off_2', name: 'श्रीमती कुलकर्णी', role: 'गुणलेखक (Scorekeeper)' },
    { id: 'off_3', name: 'श्री. मोरे सर', role: 'विज्ञान प्रश्न तज्ज्ञ' },
  ],
  prizeDetails: 'प्रथम क्रमांक: फिरता करंडक + प्रमाणपत्रे · द्वितीय व तृतीय क्रमांक: स्मृतिचिन्हे + प्रमाणपत्रे',
  quizType: 'OFFICIAL',
  status: 'OPEN',
  stageTemplateId: 'tpl-kbc-classic',
  conductorLayout: 'STANDARD',
  stageBranding: {
    schoolLogoUrl: '/assets/bvm-emblem.jpg',
    presidentPortraitUrl: '/assets/bvm-president-portrait.jpg',
    tributeName: {
      mr: 'कै. डॉ. पांडुरंग नावंदर',
      hi: 'स्व. डॉ. पांडुरंग नावंदर',
      en: 'Late Dr. Pandurang Navandar',
    },
    tributeSubtitle: {
      mr: 'माजी अध्यक्ष, बाल विद्यामंदिर शिक्षण संस्था',
      hi: 'पूर्व अध्यक्ष, बाल विद्यामंदिर शिक्षण संस्था',
      en: 'Former President, Bal Vidyamandir Shikshan Sanstha',
    },
    placement: 'TOP_RIBBON',
  },
  rulesText: {
    mr: '१. प्रत्येक सामन्यात ४ संघ सहभागी होतील.\n२. प्राथमिक फेरीतून प्रत्येक सामन्यातील टॉप २ संघ उपांत्य फेरीत जातील.\n३. थेट बरोबर उत्तरास +१० गुण व पास उत्तरास +५ गुण मिळतील.\n४. संचालक व निर्णायक मंडळाचा निर्णय अंतिम राहील.',
    hi: '1. प्रत्येक मैच में 4 टीमें भाग लेंगी।\n2. प्रथम दौर के प्रत्येक मैच से शीर्ष 2 टीमें सेमीफाइनल में जाएंगी।\n3. सीधे सही उत्तर पर +10 अंक तथा पास उत्तर पर +5 अंक मिलेंगे।\n4. संचालक एवं निर्णायक मंडल का निर्णय अंतिम होगा।',
    en: '1. Each match features 4 school teams on stage.\n2. The top 2 teams from each Primary Heat advance to the Semi-Finals.\n3. Direct correct answers award +10 pts; Pass/Bounce correct answers award +5 pts.\n4. The Quizmaster’s decision is final.',
  },
  fixtureSlots,
  teams: materializedTeams,
  rounds: [
    {
      id: 'BVM16_R1',
      index: 1,
      title: { mr: 'प्राथमिक फेरी (४ सामने)', hi: 'प्रथम दौर (4 मैच)', en: 'Round 1 — Primary Heats' },
      mode: 'PASS_BOUNCE',
      allocationMode: 'TURN_BASED',
      timerDurationSeconds: 30,
      scoringRule: { directCorrectHalfPoints: 20, directWrongHalfPoints: 0, passBounceCorrectHalfPoints: 10, passBounceWrongHalfPoints: 0, maxPasses: 2 },
      advancementRule: { mode: 'TOP_X_PER_MATCH', advanceCount: 2, scoreCarryOver: 'RESET_PER_ROUND', groupingMode: 'SNAKE_SEED' },
      questionIds: [...r1M1Qs, ...r1M2Qs, ...r1M3Qs, ...r1M4Qs],
      matches: r1Matches,
    },
    {
      id: 'BVM16_R2',
      index: 2,
      title: { mr: 'उपांत्य फेरी (२ सामने)', hi: 'सेमीफाइनल (2 मैच)', en: 'Round 2 — Semi-Finals' },
      mode: 'PASS_BOUNCE',
      allocationMode: 'TURN_BASED',
      timerDurationSeconds: 30,
      scoringRule: { directCorrectHalfPoints: 20, directWrongHalfPoints: 0, passBounceCorrectHalfPoints: 10, passBounceWrongHalfPoints: 0, maxPasses: 2 },
      advancementRule: { mode: 'TOP_X_PER_MATCH', advanceCount: 2, scoreCarryOver: 'RESET_PER_ROUND', groupingMode: 'SNAKE_SEED' },
      questionIds: [...r2M1Qs, ...r2M2Qs],
      matches: r2Matches,
    },
    {
      id: 'BVM16_R3',
      index: 3,
      title: { mr: 'महाअंतिम फेरी (KBC Finale)', hi: 'महाअंतिम दौर (KBC Finale)', en: 'Round 3 — KBC Grand Finale' },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      timerDurationSeconds: 30,
      scoringRule: { directCorrectHalfPoints: 40, directWrongHalfPoints: 10, passBounceCorrectHalfPoints: 0, passBounceWrongHalfPoints: 0, maxPasses: 0 },
      advancementRule: { mode: 'FINAL_WINNERS', advanceCount: 1, scoreCarryOver: 'RESET_PER_ROUND' },
      questionIds: r3FinalQs,
      matches: r3Matches,
    },
  ],
  questions: quizQuestions,
  teamScores: Object.fromEntries(materializedTeams.map((t) => [t.id, 0])),
  attemptLog: [],
  auditLog: [],
  updatedAtIso: nowIso,
};

db.prepare(
  `INSERT INTO quizzes (id, quiz_json, updated_at_iso)
   VALUES (?, ?, ?)
   ON CONFLICT(id) DO UPDATE SET quiz_json = excluded.quiz_json, updated_at_iso = excluded.updated_at_iso`
).run(newQuiz.id, JSON.stringify(newQuiz), nowIso);

const totalLib = db.prepare('SELECT COUNT(*) AS cnt FROM question_library').get().cnt;
const totalQuizzes = db.prepare('SELECT COUNT(*) AS cnt FROM quizzes').get().cnt;
const totalTeams = db.prepare('SELECT COUNT(*) AS cnt FROM team_registry').get().cnt;

db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
db.close();

console.log(`[import] Created 16-Team KBC Quiz: "${newQuiz.title}" (${newQuiz.id})`);
console.log(`[import] Quiz Rounds: R1 (${r1Matches.length} matches, ${newQuiz.rounds[0].questionIds.length} Qs) -> R2 (${r2Matches.length} matches, ${newQuiz.rounds[1].questionIds.length} Qs) -> R3 (${r3Matches.length} match, ${newQuiz.rounds[2].questionIds.length} Qs)`);
console.log(`[import] SQLite Totals -> Question Library: ${totalLib} | Quizzes: ${totalQuizzes} | Master Teams: ${totalTeams}`);
