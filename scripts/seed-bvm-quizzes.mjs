import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, '../data/prashnamanjusha.sqlite');
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA busy_timeout = 5000;');

const BVM_TEAMS = [
  {
    id: 'BVM_T1',
    teamName: 'Team A — Red House (अग्नी गट)',
    schoolName: 'Bal Vidyamandir High School, Parbhani',
    tableBadge: 'Table 1',
    checkedIn: true,
    seatingOrder: 1,
    members: [
      { id: 'M1', fullName: 'Aarav Deshmukh', isCaptain: true },
      { id: 'M2', fullName: 'Ananya Kulkarni', isCaptain: false },
    ],
  },
  {
    id: 'BVM_T2',
    teamName: 'Team B — Blue House (आकाश गट)',
    schoolName: 'Bal Vidyamandir High School, Parbhani',
    tableBadge: 'Table 2',
    checkedIn: true,
    seatingOrder: 2,
    members: [
      { id: 'M3', fullName: 'Rohan Joshi', isCaptain: true },
      { id: 'M4', fullName: 'Diya Patwardhan', isCaptain: false },
    ],
  },
  {
    id: 'BVM_T3',
    teamName: 'Team C — Green House (पृथ्वी गट)',
    schoolName: 'Bal Vidyamandir High School, Parbhani',
    tableBadge: 'Table 3',
    checkedIn: true,
    seatingOrder: 3,
    members: [
      { id: 'M5', fullName: 'Siddharth Pawar', isCaptain: true },
      { id: 'M6', fullName: 'Tanvi Shinde', isCaptain: false },
    ],
  },
  {
    id: 'BVM_T4',
    teamName: 'Team D — Gold House (तेज गट)',
    schoolName: 'Bal Vidyamandir High School, Parbhani',
    tableBadge: 'Table 4',
    checkedIn: true,
    seatingOrder: 4,
    members: [
      { id: 'M7', fullName: 'Vedant Patil', isCaptain: true },
      { id: 'M8', fullName: 'Meera Gokhale', isCaptain: false },
    ],
  },
  {
    id: 'BVM_T5',
    teamName: 'Team E — Orange House (वायू गट)',
    schoolName: 'Bal Vidyamandir High School, Parbhani',
    tableBadge: 'Table 5',
    checkedIn: true,
    seatingOrder: 5,
    members: [
      { id: 'M9', fullName: 'Omkar More', isCaptain: true },
      { id: 'M10', fullName: 'Rutuja Kale', isCaptain: false },
    ],
  },
  {
    id: 'BVM_T6',
    teamName: 'Team F — Purple House (जल गट)',
    schoolName: 'Bal Vidyamandir High School, Parbhani',
    tableBadge: 'Table 6',
    checkedIn: true,
    seatingOrder: 6,
    members: [
      { id: 'M11', fullName: 'Aditya Bhosale', isCaptain: true },
      { id: 'M12', fullName: 'Prachi Jadhav', isCaptain: false },
    ],
  },
];

function qMcq(id, subjectTag, difficulty, mr, hi, en, opts, correctKey, ansMr, ansEn, extra = {}) {
  const keys = ['A', 'B', 'C', 'D'];
  return {
    id,
    typeId: extra.typeId || 'MCQ_SINGLE',
    subjectTag,
    difficulty,
    timerDurationSeconds: extra.timerDurationSeconds || 30,
    autoStartTimer: Boolean(extra.autoStartTimer),
    prompt: { mr, hi, en },
    options: opts.map((o, i) => ({
      optionId: keys[i],
      displayKey: keys[i],
      label: { mr: o[0], hi: o[0], en: o[1] || o[0] },
    })),
    mediaAssetId: extra.mediaAssetId,
    visualRevealConfig: extra.visualRevealConfig,
    clues: extra.clues,
    secretPayload: {
      correctOptionIds: Array.isArray(correctKey) ? correctKey : [correctKey],
      officialAnswerDisplay: { mr: ansMr, hi: ansMr, en: ansEn },
      hostNotes: extra.note ? { mr: extra.note, en: extra.note } : undefined,
    },
    createdAtIso: '2026-12-12',
  };
}

// 52 Curated Trilingual Questions across 8 subjects and diverse formats
const BVM_QUESTIONS_52 = [
  // --- SCIENCE (10) ---
  qMcq('BVM_Q01', 'Science', 'EASY', 'पाण्याचे रासायनिक सूत्र काय आहे?', 'पानी का रासायनिक सूत्र क्या है?', 'What is the chemical formula of water?', [['H2O', 'H2O'], ['CO2', 'CO2'], ['O2', 'O2'], ['NaCl', 'NaCl']], 'A', 'पर्याय A: H2O', 'Option A: H2O'),
  qMcq('BVM_Q02', 'Science', 'EASY', 'सूर्यमालेतील कोणता ग्रह "लाल ग्रह" म्हणून ओळखला जातो?', 'सौरमंडल का कौन-सा ग्रह "लाल ग्रह" कहलाता है?', 'Which planet in our solar system is known as the Red Planet?', [['मंगळ', 'Mars'], ['शुक्र', 'Venus'], ['गुरू', 'Jupiter'], ['शनी', 'Saturn']], 'A', 'पर्याय A: मंगळ (Mars)', 'Option A: Mars'),
  qMcq('BVM_Q03', 'Science', 'MEDIUM', 'मानवी शरीरातील सर्वात मोठा अवयव कोणता आहे?', 'मानव शरीर का सबसे बड़ा अंग कौन-सा है?', 'Which is the largest organ of the human body?', [['त्वचा', 'Skin'], ['यकृत', 'Liver'], ['मेंदू', 'Brain'], ['हृदय', 'Heart']], 'A', 'पर्याय A: त्वचा (Skin)', 'Option A: Skin'),
  qMcq('BVM_Q04', 'Science', 'MEDIUM', 'प्रकाशसंश्लेषण (Photosynthesis) प्रक्रियेत वनस्पती कोणता वायू सोडतात?', 'प्रकाश संश्लेषण में पौधे कौन-सी गैस छोड़ते हैं?', 'Which gas do plants release during photosynthesis?', [['ऑक्सिजन (O2)', 'Oxygen (O2)'], ['कार्बन डायऑक्साइड', 'Carbon Dioxide'], ['नायट्रोजन', 'Nitrogen'], ['हायड्रोजन', 'Hydrogen']], 'A', 'पर्याय A: ऑक्सिजन', 'Option A: Oxygen'),
  qMcq('BVM_Q05', 'Science', 'EASY', 'रक्त शुद्ध करण्याचे काम कोणता अवयव करतो?', 'रक्त को शुद्ध करने का कार्य कौन-सा अंग करता है?', 'Which organ filters waste from the blood?', [['मूत्रपिंड (Kidney)', 'Kidney'], ['जठर', 'Stomach'], ['फुफ्फुस', 'Lungs'], ['पित्ताशय', 'Gallbladder']], 'A', 'पर्याय A: मूत्रपिंड', 'Option A: Kidney'),
  qMcq('BVM_Q06', 'Science', 'MEDIUM', 'विद्युत धारेचे (Electric Current) SI एकक काय आहे?', 'विद्युत धारा का SI मात्रक क्या है?', 'What is the SI unit of electric current?', [['अँपिअर (Ampere)', 'Ampere'], ['व्होल्ट', 'Volt'], ['वॅट', 'Watt'], ['ओहम', 'Ohm']], 'A', 'पर्याय A: अँपिअर', 'Option A: Ampere'),
  qMcq('BVM_Q07', 'Science', 'HARD', 'ध्वनीचा वेग सर्वात जास्त कोणत्या माध्यमात असतो?', 'ध्वनि की गति सबसे अधिक किस माध्यम में होती है?', 'In which medium does sound travel the fastest?', [['घन पदार्थ (Solids)', 'Solids'], ['द्रव पदार्थ', 'Liquids'], ['वायू', 'Gases'], ['निर्वात पोकळी', 'Vacuum']], 'A', 'पर्याय A: घन पदार्थ (उदा. पोलाद)', 'Option A: Solids (e.g. Steel)'),
  qMcq('BVM_Q08', 'Science', 'EASY', 'जीवनसत्त्व C (Vitamin C) च्या कमतरतेमुळे कोणता रोग होतो?', 'विटामिन C की कमी से कौन-सा रोग होता है?', 'Deficiency of Vitamin C causes which disease?', [['स्कर्व्ही (Scurvy)', 'Scurvy'], ['मुडदूस', 'Rickets'], ['रातांधळेपणा', 'Night Blindness'], ['बेरीबेरी', 'Beriberi']], 'A', 'पर्याय A: स्कर्व्ही', 'Option A: Scurvy'),
  qMcq('BVM_Q09', 'Science', 'MEDIUM', 'भारताची चंद्रयान-३ मोहीम चंद्राच्या दक्षिण ध्रुवाजवळ यशस्वीरीत्या उतरली.', 'भारत का चंद्रयान-3 मिशन चंद्रमा के दक्षिणी ध्रुव के पास सफलतापूर्वक उतरा।', 'India’s Chandrayaan-3 mission successfully landed near the Moon’s South Pole.', [['बरोबर (True)', 'True'], ['चूक (False)', 'False']], 'A', 'बरोबर (२३ ऑगस्ट २०२३)', 'True (23 August 2023)', { typeId: 'TRUE_FALSE' }),
  qMcq('BVM_Q10', 'Science', 'HARD', 'खालीलपैकी कोणते वायू ग्रीनहाऊस वायू आहेत? (अनेक पर्याय निवडा)', 'निम्न में से कौन-सी ग्रीनहाउस गैसें हैं? (एकाधिक चुनें)', 'Which of the following are greenhouse gases? (Select all)', [['कार्बन डायऑक्साइड (CO2)', 'Carbon Dioxide (CO2)'], ['मिथेन (CH4)', 'Methane (CH4)'], ['आर्गॉन (Ar)', 'Argon (Ar)'], ['नायट्रस ऑक्साइड (N2O)', 'Nitrous Oxide (N2O)']], ['A', 'B', 'D'], 'पर्याय A, B आणि D', 'Options A, B, and D', { typeId: 'MCQ_MULTI' }),

  // --- HISTORY (8) ---
  qMcq('BVM_Q11', 'History', 'EASY', 'छत्रपती शिवाजी महाराजांचा राज्याभिषेक १६७४ मध्ये कोणत्या किल्ल्यावर झाला?', 'छत्रपति शिवाजी महाराज का राज्याभिषेक 1674 में किस किले में हुआ?', 'At which fort was Chhatrapati Shivaji Maharaj coronated in 1674?', [['रायगड', 'Raigad'], ['शिवनेरी', 'Shivneri'], ['प्रतापगड', 'Pratapgad'], ['सिंहगड', 'Sinhagad']], 'A', 'पर्याय A: किल्ले रायगड', 'Option A: Raigad Fort'),
  qMcq('BVM_Q12', 'History', 'EASY', 'भारताचे पहिले राष्ट्रपती कोण होते?', 'भारत के प्रथम राष्ट्रपति कौन थे?', 'Who was the first President of India?', [['डॉ. राजेंद्र प्रसाद', 'Dr. Rajendra Prasad'], ['डॉ. सर्वपल्ली राधाकृष्णन', 'Dr. S. Radhakrishnan'], ['पंडित नेहरू', 'Pandit Nehru'], ['सरदार पटेल', 'Sardar Patel']], 'A', 'पर्याय A: डॉ. राजेंद्र प्रसाद', 'Option A: Dr. Rajendra Prasad'),
  qMcq('BVM_Q13', 'History', 'MEDIUM', 'भारतातील पहिली मुलींची शाळा १८४८ मध्ये कोणी सुरू केली?', 'भारत में लड़कियों का पहला स्कूल 1848 में किसने शुरू किया?', 'Who started India’s first school for girls in Pune in 1848?', [['महात्मा जोतीराव व सावित्रीबाई फुले', 'Mahatma & Savitribai Phule'], ['लोकमान्य टिळक', 'Lokmanya Tilak'], ['गोपाळ कृष्ण गोखले', 'G. K. Gokhale'], ['महर्षी कर्वे', 'Maharshi Karve']], 'A', 'पर्याय A: महात्मा जोतीराव व सावित्रीबाई फुले', 'Option A: Mahatma & Savitribai Phule'),
  qMcq('BVM_Q14', 'History', 'MEDIUM', 'भारतीय संविधानाचे शिल्पकार म्हणून कोणाला ओळखले जाते?', 'भारतीय संविधान के शिल्पकार के रूप में किसे जाना जाता है?', 'Who is honored as the Chief Architect of the Indian Constitution?', [['डॉ. बाबासाहेब आंबेडकर', 'Dr. B. R. Ambedkar'], ['महात्मा गांधी', 'Mahatma Gandhi'], ['सुभाषचंद्र बोस', 'Subhas Chandra Bose'], ['भगतसिंग', 'Bhagat Singh']], 'A', 'पर्याय A: डॉ. बाबासाहेब आंबेडकर', 'Option A: Dr. B. R. Ambedkar'),
  qMcq('BVM_Q15', 'History', 'MEDIUM', '१९४२ च्या "चले जाव" (Quit India) चळवळीची घोषणा कोणी केली?', '1942 के "भारत छोड़ो" आंदोलन का आह्वान किसने किया?', 'Who launched the Quit India Movement in August 1942?', [['महात्मा गांधी', 'Mahatma Gandhi'], ['लाला लजपतराय', 'Lala Lajpat Rai'], ['बिपिनचंद्र पाल', 'Bipin Chandra Pal'], ['दादाभाई नौरोजी', 'Dadabhai Naoroji']], 'A', 'पर्याय A: महात्मा गांधी', 'Option A: Mahatma Gandhi'),
  qMcq('BVM_Q16', 'History', 'HARD', 'भारतातील पहिली प्रवासी रेल्वे १८५३ मध्ये कोणत्या दोन स्थानकांदरम्यान धावली?', 'भारत की पहली यात्री ट्रेन 1853 में किन दो स्टेशनों के बीच चली?', 'Between which two stations did India’s first passenger train run in 1853?', [['बोरीबंदर (मुंबई) ते ठाणे', 'Bori Bunder (Mumbai) to Thane'], ['पुणे ते मुंबई', 'Pune to Mumbai'], ['दिल्ली ते आग्रा', 'Delhi to Agra'], ['कोलकाता ते हावडा', 'Kolkata to Howrah']], 'A', 'पर्याय A: बोरीबंदर ते ठाणे (३४ किमी)', 'Option A: Bori Bunder to Thane (34 km)'),
  qMcq('BVM_Q17', 'History', 'MEDIUM', 'मराठीतील पहिले वृत्तपत्र "दर्पण" १८३२ मध्ये कोणी सुरू केले?', 'मराठी का पहला समाचार पत्र "दर्पण" 1832 में किसने शुरू किया?', 'Who founded "Darpan", the first Marathi newspaper, in 1832?', [['बाळशास्त्री जांभेकर', 'Balshastri Jambhekar'], ['लोकमान्य टिळक', 'Lokmanya Tilak'], ['आगरकर', 'Gopal Ganesh Agarkar'], ['प्रबोधनकार ठाकरे', 'Prabodhankar Thackeray']], 'A', 'पर्याय A: आचार्य बाळशास्त्री जांभेकर', 'Option A: Balshastri Jambhekar'),
  qMcq('BVM_Q18', 'History', 'EASY', 'संयुक्त महाराष्ट्र राज्याची अधिकृत स्थापना कोणत्या वर्षी झाली?', 'महाराष्ट्र राज्य की आधिकारिक स्थापना किस वर्ष हुई?', 'In which year was the state of Maharashtra officially formed?', [['१९६० (1 मे 1960)', '1960 (1 May 1960)'], ['१९४७', '1947'], ['१९५०', '1950'], ['१९५६', '1956']], 'A', 'पर्याय A: १ मे १९६०', 'Option A: 1 May 1960', { typeId: 'NUMBER' }),

  // --- GEOGRAPHY (8) ---
  qMcq('BVM_Q19', 'Geography', 'EASY', 'महाराष्ट्रातील सर्वात लांब नदी कोणती आहे?', 'महाराष्ट्र की सबसे लंबी नदी कौन-सी है?', 'Which is the longest river in Maharashtra?', [['गोदावरी', 'Godavari'], ['कृष्णा', 'Krishna'], ['तापी', 'Tapi'], ['भीमा', 'Bhima']], 'A', 'पर्याय A: गोदावरी (दक्षिण गंगा)', 'Option A: Godavari'),
  qMcq('BVM_Q20', 'Geography', 'EASY', 'महाराष्ट्रातील सर्वोच्च शिखर कोणते आहे?', 'महाराष्ट्र की सबसे ऊँची चोटी कौन-सी है?', 'Which is the highest mountain peak in Maharashtra?', [['कळसूबाई (१६४६ मी)', 'Kalsubai (1646 m)'], ['साल्हेर', 'Salher'], ['महाबळेश्वर', 'Mahabaleshwar'], ['हरिश्चंद्रगड', 'Harishchandragad']], 'A', 'पर्याय A: कळसूबाई शिखर', 'Option A: Kalsubai Peak'),
  qMcq('BVM_Q21', 'Geography', 'MEDIUM', 'परभणी जिल्हा महाराष्ट्राच्या कोणत्या विभागात येतो?', 'परभणी जिला महाराष्ट्र के किस संभाग में आता है?', 'Parbhani district belongs to which administrative division of Maharashtra?', [['मराठवाडा (छ. संभाजीनगर विभाग)', 'Marathwada (Chh. Sambhajinagar)'], ['विदर्भ', 'Vidarbha'], ['कोकण', 'Konkan'], ['पश्चिम महाराष्ट्र', 'Western Maharashtra']], 'A', 'पर्याय A: मराठवाडा विभाग', 'Option A: Marathwada Division'),
  qMcq('BVM_Q22', 'Geography', 'MEDIUM', 'वसंतराव नाईक मराठवाडा कृषी विद्यापीठ कोणत्या शहरात आहे?', 'वसंतराव नाइक मराठवाड़ा कृषि विश्वविद्यालय किस शहर में है?', 'In which city is Vasantrao Naik Marathwada Krishi Vidyapeeth located?', [['परभणी', 'Parbhani'], ['नांदेड', 'Nanded'], ['लातूर', 'Latur'], ['बीड', 'Beed']], 'A', 'पर्याय A: परभणी', 'Option A: Parbhani'),
  qMcq('BVM_Q23', 'Geography', 'EASY', 'जगातील सर्वात मोठे वाळवंट (उष्ण) कोणते आहे?', 'विश्व का सबसे बड़ा उष्ण मरुस्थल कौन-सा है?', 'Which is the largest hot desert in the world?', [['सहारा वाळवंट', 'Sahara Desert'], ['थार वाळवंट', 'Thar Desert'], ['गोबी वाळवंट', 'Gobi Desert'], ['कलाहारी', 'Kalahari']], 'A', 'पर्याय A: सहारा वाळवंट', 'Option A: Sahara Desert'),
  qMcq('BVM_Q24', 'Geography', 'MEDIUM', 'भारतातील सर्वात लांब नदी कोणती आहे?', 'भारत की सबसे लंबी नदी कौन-सी है?', 'Which is the longest river flowing through India?', [['गंगा', 'Ganga'], ['यमुना', 'Yamuna'], ['नर्मदा', 'Narmada'], ['कावेरी', 'Kaveri']], 'A', 'पर्याय A: गंगा नदी', 'Option A: River Ganga'),
  qMcq('BVM_Q25', 'Geography', 'HARD', 'लोणार सरोवर (बुलढाणा) कशामुळे निर्माण झाले आहे?', 'लोनार झील (बुलढाणा) का निर्माण कैसे हुआ?', 'How was the famous Lonar Lake in Buldhana formed?', [['उल्कापातामुळे (Meteorite Impact)', 'Meteorite Impact'], ['हिमनदीमुळे', 'Glacier'], ['नदीच्या प्रवाहामुळे', 'River Erosion'], ['भूकंपामुळे', 'Earthquake']], 'A', 'पर्याय A: उल्कापातामुळे (खाऱ्या पाण्याचे विवर सरोवर)', 'Option A: Meteorite Impact Crater'),
  qMcq('BVM_Q26', 'Geography', 'MEDIUM', 'महाराष्ट्रातील कोणते ठिकाण सर्वाधिक पावसासाठी ओळखले जाते?', 'महाराष्ट्र का कौन-सा स्थान सर्वाधिक वर्षा के लिए प्रसिद्ध है?', 'Which place in Maharashtra is famous for receiving the highest rainfall?', [['आंबोली', 'Amboli'], ['माथेरान', 'Matheran'], ['लोणावळा', 'Lonavala'], ['चिखलदरा', 'Chikhaldara']], 'A', 'पर्याय A: आंबोली (सिंधुदुर्ग)', 'Option A: Amboli (Sindhudurg)'),

  // --- VISUAL & PICTURE QUESTIONS (6) ---
  qMcq('BVM_Q27', 'Wildlife', 'EASY', 'चित्रातील महाराष्ट्राचा राज्य प्राणी "शेकरू" कोणत्या अभयारण्यात आढळतो?', 'चित्र में महाराष्ट्र का राज्य पशु "शेकरू" किस अभयारण्य में पाया जाता है?', 'In which sanctuary is the Indian Giant Squirrel (Shekru) pictured here famously preserved?', [['भीमाशंकर अभयारण्य', 'Bhimashankar Sanctuary'], ['ताडोबा', 'Tadoba'], ['कर्नाळा', 'Karnala'], ['राधानगरी', 'Radhanagari']], 'A', 'पर्याय A: भीमाशंकर अभयारण्य', 'Option A: Bhimashankar Sanctuary', { typeId: 'PICTURE', mediaAssetId: '/assets/shekru-squirrel.jpg' }),
  qMcq('BVM_Q28', 'Heritage', 'MEDIUM', 'चौकटी उलगडा: एकाच अखंड खडकात कोरलेले हे जगप्रसिद्ध मंदिर ओळखा.', 'टाइल हटाएँ: एक ही चट्टान को तराशकर बनाया गया यह विश्व प्रसिद्ध मंदिर पहचानें।', 'Tile Reveal: Identify this world-famous monolithic rock-cut temple.', [['कैलास मंदिर, वेरूळ', 'Kailasa Temple, Ellora'], ['अजिंठा लेणी', 'Ajanta Caves'], ['घारापुरी लेणी', 'Elephanta Caves'], ['कोणार्क सूर्य मंदिर', 'Konark Sun Temple']], 'A', 'पर्याय A: कैलास मंदिर, वेरूळ', 'Option A: Kailasa Temple, Ellora', { typeId: 'PIC_REVEAL', mediaAssetId: '/assets/kailasa-temple-ellora.jpg', visualRevealConfig: { rows: 3, cols: 3 } }),
  qMcq('BVM_Q29', 'Wildlife', 'EASY', 'चित्रातील महाराष्ट्राचा राज्य पक्षी कोणता आहे?', 'चित्र में महाराष्ट्र का राज्य पक्षी कौन-सा है?', 'Identify this State Bird of Maharashtra shown in the photograph.', [['हरियाल (पिवळ्या पायाची कबुतरी)', 'Yellow-footed Green Pigeon (Hariyal)'], ['मोर', 'Peacock'], ['माळढोक', 'Great Indian Bustard'], ['किंगफिशर', 'Kingfisher']], 'A', 'पर्याय A: हरियाल (Hariyal)', 'Option A: Hariyal (Green Pigeon)', { typeId: 'PICTURE', mediaAssetId: '/assets/hariyal-green-pigeon.jpg' }),
  qMcq('BVM_Q30', 'Heritage', 'EASY', 'आपल्या संस्थेचे ब्रीदवाक्य "विद्वान् सर्वत्र पूज्यते" कोणत्या बोधचिन्हावर आहे?', 'हमारी संस्था का ध्येयवाक्य "विद्वान् सर्वत्र पूज्यते" किस प्रतीक चिन्ह पर है?', 'Which institution’s emblem carries the motto "Vidwan Sarvatra Pujyate"?', [['बाल विद्यामंदिर शिक्षण संस्था, परभणी', 'Bal Vidyamandir Shikshan Sanstha, Parbhani'], ['पुणे विद्यापीठ', 'Pune University'], ['मुंबई विद्यापीठ', 'Mumbai University'], ['NCERT', 'NCERT']], 'A', 'पर्याय A: बाल विद्यामंदिर शिक्षण संस्था, परभणी', 'Option A: Bal Vidyamandir Shikshan Sanstha, Parbhani', { typeId: 'PICTURE', mediaAssetId: '/assets/bvm-emblem.jpg' }),

  // --- MATHEMATICS (6) ---
  qMcq('BVM_Q31', 'Mathematics', 'EASY', 'त्रिकोणाच्या तीनही कोनांची बेरीज किती अंश असते?', 'त्रिभुज के तीनों कोणों का योग कितने अंश होता है?', 'What is the sum of the interior angles of a triangle?', [['१८०°', '180°'], ['९०°', '90°'], ['२७०°', '270°'], ['३६०°', '360°']], 'A', 'पर्याय A: १८० अंश', 'Option A: 180 degrees'),
  qMcq('BVM_Q32', 'Mathematics', 'EASY', 'सर्वात लहान मूळ संख्या (Smallest Prime Number) कोणती आहे?', 'सबसे छोटी अभाज्य संख्या कौन-सी है?', 'What is the smallest prime number?', [['२', '2'], ['१', '1'], ['३', '3'], ['०', '0']], 'A', 'पर्याय A: २ (एकमेव सम मूळ संख्या)', 'Option A: 2 (only even prime)'),
  qMcq('BVM_Q33', 'Mathematics', 'MEDIUM', 'पायथागोरस प्रमेयानुसार, काटकोन त्रिकोणाच्या बाजू ३ सेमी व ४ सेमी असतील तर कर्ण किती?', 'पाइथागोरस प्रमेय के अनुसार, यदि समकोण त्रिभुज की भुजाएँ 3 सेमी और 4 सेमी हैं, तो कर्ण क्या होगा?', 'In a right triangle with sides 3 cm and 4 cm, what is the length of the hypotenuse?', [['५ सेमी', '5 cm'], ['६ सेमी', '6 cm'], ['७ सेमी', '7 cm'], ['१२ सेमी', '12 cm']], 'A', 'पर्याय A: ५ सेमी', 'Option A: 5 cm'),
  qMcq('BVM_Q34', 'Mathematics', 'MEDIUM', '२५ × १६ चे उत्तर काय येते?', '25 × 16 का मान क्या है?', 'What is the value of 25 × 16?', [['४००', '400'], ['३५०', '350'], ['४५०', '450'], ['३२०', '320']], 'A', 'पर्याय A: ४००', 'Option A: 400', { typeId: 'NUMBER' }),
  qMcq('BVM_Q35', 'Mathematics', 'HARD', 'भारताचा राष्ट्रीय गणित दिन कोणाच्या जयंतीनिमित्त २२ डिसेंबर रोजी साजरा केला जातो?', 'भारत में राष्ट्रीय गणित दिवस 22 दिसंबर को किसकी जयंती पर मनाया जाता है?', 'National Mathematics Day (22 December) in India honors which legendary mathematician?', [['श्रीनिवास रामानुजन', 'Srinivasa Ramanujan'], ['आर्यभट्ट', 'Aryabhata'], ['भास्कराचार्य', 'Bhaskaracharya'], ['शकुंतला देवी', 'Shakuntala Devi']], 'A', 'पर्याय A: श्रीनिवास रामानुजन', 'Option A: Srinivasa Ramanujan'),
  qMcq('BVM_Q36', 'Mathematics', 'EASY', 'एका तासात किती सेकंद असतात?', 'एक घंटे में कितने सेकंड होते हैं?', 'How many seconds are there in one hour?', [['३६०० सेकंद', '3600 seconds'], ['६०० सेकंद', '600 seconds'], ['१८०० सेकंद', '1800 seconds'], ['७२०० सेकंद', '7200 seconds']], 'A', 'पर्याय A: ३६०० सेकंद', 'Option A: 3600 seconds'),

  // --- MARATHI LITERATURE & CULTURE (5) ---
  qMcq('BVM_Q37', 'Marathi Literature', 'EASY', 'मराठी भाषा गौरव दिन कोणत्या कवीच्या जयंतीनिमित्त २७ फेब्रुवारी रोजी साजरा होतो?', 'मराठी भाषा गौरव दिवस 27 फरवरी को किस कवि की जयंती पर मनाया जाता है?', 'Marathi Bhasha Gaurav Din (27 Feb) celebrates the birth anniversary of which poet?', [['वि. वा. शिरवाडकर (कुसुमाग्रज)', 'V. V. Shirwadkar (Kusumagraj)'], ['पु. ल. देशपांडे', 'P. L. Deshpande'], ['केशवसुत', 'Keshavsut'], ['ग. दि. माडगूळकर', 'G. D. Madgulkar']], 'A', 'पर्याय A: कवी कुसुमाग्रज', 'Option A: Kusumagraj'),
  qMcq('BVM_Q38', 'Marathi Literature', 'MEDIUM', '"श्यामची आई" या प्रसिद्ध पुस्तकाचे लेखक कोण आहेत?', '"श्यामची आई" प्रसिद्ध पुस्तक के लेखक कौन हैं?', 'Who authored the classic Marathi book "Shyamchi Aai"?', [['साने गुरुजी', 'Sane Guruji'], ['वि. स. खांडेकर', 'V. S. Khandekar'], ['शिवाजी सावंत', 'Shivaji Sawant'], ['रणजित देसाई', 'Ranjit Desai']], 'A', 'पर्याय A: पांडुरंग सदाशिव साने (साने गुरुजी)', 'Option A: Sane Guruji'),
  qMcq('BVM_Q39', 'Marathi Literature', 'MEDIUM', 'ज्ञानपीठ पुरस्कार मिळवणारे पहिले मराठी साहित्यिक कोण?', 'ज्ञानपीठ पुरस्कार प्राप्त करने वाले पहले मराठी साहित्यकार कौन थे?', 'Who was the first Marathi writer to win the Jnanpith Award?', [['वि. स. खांडेकर (ययाती)', 'V. S. Khandekar (Yayati)'], ['कुसुमाग्रज', 'Kusumagraj'], ['विंदा करंदीकर', 'Vinda Karandikar'], ['भालचंद्र नेमाडे', 'Bhalchandra Nemade']], 'A', 'पर्याय A: वि. स. खांडेकर (१९७४)', 'Option A: V. S. Khandekar (1974)'),
  qMcq('BVM_Q40', 'Marathi Literature', 'EASY', 'संत ज्ञानेश्वरांनी कोणता प्रसिद्ध ग्रंथ लिहिला?', 'संत ज्ञानेश्वर ने कौन-सा प्रसिद्ध ग्रंथ लिखा?', 'Which revered Marathi commentary on the Bhagavad Gita was written by Sant Dnyaneshwar?', [['ज्ञानेश्वरी (भावार्थदीपिका)', 'Dnyaneshwari'], ['दासबोध', 'Dasbodh'], ['गाथा', 'Abhanga Gatha'], ['एकनाथी भागवत', 'Eknathi Bhagavat']], 'A', 'पर्याय A: ज्ञानेश्वरी', 'Option A: Dnyaneshwari'),
  qMcq('BVM_Q41', 'Marathi Literature', 'HARD', '"मृत्युंजय" ही कर्णजीवनावरील कादंबरी कोणी लिहिली?', '"मृत्युंजय" उपन्यास किसने लिखा?', 'Who wrote the acclaimed Marathi novel "Mrityunjay"?', [['शिवाजी सावंत', 'Shivaji Sawant'], ['विश्वास पाटील', 'Vishwas Patil'], ['बाबासाहेब पुरंदरे', 'Babasaheb Purandare'], ['आनंद यादव', 'Anand Yadav']], 'A', 'पर्याय A: शिवाजी सावंत', 'Option A: Shivaji Sawant'),

  // --- CIVICS, SPORTS & GENERAL KNOWLEDGE (11) ---
  qMcq('BVM_Q42', 'Sports', 'EASY', 'भारताला ऑलिम्पिक भालाफेक (Javelin Throw) मध्ये सुवर्णपदक कोणी मिळवून दिले?', 'भारत को ओलंपिक भाला फेंक में स्वर्ण पदक किसने दिलाया?', 'Who won India’s historic Olympic Gold Medal in Javelin Throw at Tokyo 2020?', [['नीरज चोप्रा', 'Neeraj Chopra'], ['अभिनव बिंद्रा', 'Abhinav Bindra'], ['पी. व्ही. सिंधू', 'P. V. Sindhu'], ['बजरंग पुनिया', 'Bajrang Punia']], 'A', 'पर्याय A: नीरज चोप्रा', 'Option A: Neeraj Chopra'),
  qMcq('BVM_Q43', 'Sports', 'MEDIUM', 'भारताचा सर्वोच्च क्रीडा पुरस्कार कोणता आहे?', 'भारत का सर्वोच्च खेल पुरस्कार कौन-सा है?', 'Which is India’s highest sporting honour?', [['मेजर ध्यानचंद खेलरत्न पुरस्कार', 'Major Dhyan Chand Khel Ratna'], ['अर्जुन पुरस्कार', 'Arjuna Award'], ['द्रोणाचार्य पुरस्कार', 'Dronacharya Award'], ['पद्मश्री', 'Padma Shri']], 'A', 'पर्याय A: मेजर ध्यानचंद खेलरत्न पुरस्कार', 'Option A: Major Dhyan Chand Khel Ratna'),
  qMcq('BVM_Q44', 'Civics', 'EASY', 'भारताच्या राष्ट्रीय ध्वजातील अशोक चक्रात किती आरे (Spokes) असतात?', 'भारत के राष्ट्रीय ध्वज के अशोक चक्र में कितनी तीलियाँ होती हैं?', 'How many spokes are there in the Ashoka Chakra of the Indian National Flag?', [['२४', '24'], ['१२', '12'], ['२०', '20'], ['३२', '32']], 'A', 'पर्याय A: २४ आरे', 'Option A: 24 spokes'),
  qMcq('BVM_Q45', 'Civics', 'MEDIUM', 'भारताचे राष्ट्रगीत "जन गण मन" कोणी रचले?', 'भारत का राष्ट्रगान "जन गण मन" किसने लिखा?', 'Who composed India’s National Anthem "Jana Gana Mana"?', [['रवींद्रनाथ टागोर', 'Rabindranath Tagore'], ['बंकिमचंद्र चट्टोपाध्याय', 'Bankim Chandra Chatterjee'], ['सरोजिनी नायडू', 'Sarojini Naidu'], ['मोहम्मद इक्बाल', 'Muhammad Iqbal']], 'A', 'पर्याय A: गुरुदेव रवींद्रनाथ टागोर', 'Option A: Rabindranath Tagore'),
  qMcq('BVM_Q46', 'General Knowledge', 'EASY', 'वेगळा घटक ओळखा (Odd One Out):', 'बेमेल शब्द चुनें (Odd One Out):', 'Find the Odd One Out:', [['प्लुटो (बटुग्रह)', 'Pluto (Dwarf Planet)'], ['पृथ्वी', 'Earth'], ['मंगळ', 'Mars'], ['शुक्र', 'Venus']], 'A', 'पर्याय A: प्लुटो (बटुग्रह)', 'Option A: Pluto (Dwarf Planet)', { typeId: 'ODD_ONE_OUT' }),
  qMcq('BVM_Q47', 'General Knowledge', 'MEDIUM', 'संकेतांवरून व्यक्ती ओळखा (Clues): मिसाईल मॅन ऑफ इंडिया, भारताचे ११ वे राष्ट्रपती, "अग्निपंख" चे लेखक.', 'संकेतों से व्यक्ति पहचानें: मिसाइल मैन ऑफ इंडिया, 11वें राष्ट्रपति, "विंग्स ऑफ फायर" के लेखक।', 'Clues: Known as Missile Man of India, 11th President of India, author of Wings of Fire.', [['डॉ. ए. पी. जे. अब्दुल कलाम', 'Dr. A. P. J. Abdul Kalam'], ['डॉ. होमी भाभा', 'Dr. Homi Bhabha'], ['डॉ. विक्रम साराभाई', 'Dr. Vikram Sarabhai'], ['डॉ. सी. व्ही. रमण', 'Dr. C. V. Raman']], 'A', 'पर्याय A: डॉ. ए. पी. जे. अब्दुल कलाम', 'Option A: Dr. A. P. J. Abdul Kalam', { typeId: 'CLUES', clues: [{ mr: 'संकेत १: भारताचे "मिसाईल मॅन"', en: 'Clue 1: Known as the Missile Man of India' }, { mr: 'संकेत २: भारताचे ११ वे राष्ट्रपती', en: 'Clue 2: 11th President of India' }, { mr: 'संकेत ३: "अग्निपंख" (Wings of Fire) चे लेखक', en: 'Clue 3: Author of Wings of Fire' }] }),
  qMcq('BVM_Q48', 'General Knowledge', 'MEDIUM', 'रॅपिड फायर: भारतातील पहिली महिला अंतराळवीर कोण होत्या?', 'रैपिड फायर: भारत की पहली महिला अंतरिक्ष यात्री कौन थीं?', 'Rapid Fire: Who was the first Indian-origin woman to go to space?', [['कल्पना चावला', 'Kalpana Chawla'], ['सुनीता विल्यम्स', 'Sunita Williams'], ['बचेंद्री पाल', 'Bachendri Pal'], ['पी. टी. उषा', 'P. T. Usha']], 'A', 'पर्याय A: कल्पना चावला', 'Option A: Kalpana Chawla', { typeId: 'RAPID_FIRE', timerDurationSeconds: 15 }),
  qMcq('BVM_Q49', 'General Knowledge', 'MEDIUM', 'योग्य जोडी निवडा: राज्ये आणि त्यांच्या राजधान्या', 'सही मिलान चुनें: राज्य और उनकी राजधानियाँ', 'Match the Indian states with their capitals:', [['राजस्थान-जयपूर, कर्नाटक-बेंगळुरू, केरळ-तिरुअनंतपुरम', 'Rajasthan-Jaipur, Karnataka-Bengaluru, Kerala-Thiruvananthapuram'], ['राजस्थान-उदयपूर, कर्नाटक-म्हैसूर, केरळ-कोची', 'Rajasthan-Udaipur, Karnataka-Mysuru, Kerala-Kochi'], ['राजस्थान-जोधपूर, कर्नाटक-मंगळुरू, केरळ-कोझिकोड', 'Rajasthan-Jodhpur, Karnataka-Mangaluru, Kerala-Kozhikode'], ['राजस्थान-अजमेर, कर्नाटक-हुबळी, केरळ-कन्नूर', 'Rajasthan-Ajmer, Karnataka-Hubli, Kerala-Kannur']], 'A', 'पर्याय A: राजस्थान-जयपूर, कर्नाटक-बेंगळुरू, केरळ-तिरुअनंतपुरम', 'Option A: Rajasthan-Jaipur, Karnataka-Bengaluru, Kerala-Thiruvananthapuram', { typeId: 'MATCH' }),
  qMcq('BVM_Q50', 'General Knowledge', 'HARD', 'योग्य ऐतिहासिक क्रम लावा (जुन्यापासून नवीन):', 'सही ऐतिहासिक क्रम चुनें (पुराने से नए):', 'Arrange these milestones of India in chronological order:', [['स्वातंत्र्य (१९४७) → प्रजासत्ताक (१९५०) → आर्यभट्ट उपग्रह (१९७५) → चंद्रयान-३ (२०२३)', 'Independence (1947) -> Republic (1950) -> Aryabhata (1975) -> Chandrayaan-3 (2023)'], ['प्रजासत्ताक → स्वातंत्र्य → चंद्रयान → आर्यभट्ट', 'Republic -> Independence -> Chandrayaan -> Aryabhata'], ['आर्यभट्ट → स्वातंत्र्य → प्रजासत्ताक → चंद्रयान', 'Aryabhata -> Independence -> Republic -> Chandrayaan'], ['स्वातंत्र्य → आर्यभट्ट → प्रजासत्ताक → चंद्रयान', 'Independence -> Aryabhata -> Republic -> Chandrayaan']], 'A', 'पर्याय A: १९४७ → १९५० → १९७५ → २०२३', 'Option A: 1947 -> 1950 -> 1975 -> 2023', { typeId: 'SEQUENCE' }),
  qMcq('BVM_Q51', 'General Knowledge', 'HARD', 'बाजी प्रश्न (Wager): भारताचे पहिले नोबेल पारितोषिक विजेते कोण होते?', 'बाजी प्रश्न (Wager): भारत के प्रथम नोबेल पुरस्कार विजेता कौन थे?', 'Wager Question: Who was the first Indian to win the Nobel Prize (1913)?', [['रवींद्रनाथ टागोर (साहित्य)', 'Rabindranath Tagore (Literature)'], ['डॉ. सी. व्ही. रमण', 'Dr. C. V. Raman'], ['मदर तेरेसा', 'Mother Teresa'], ['अमर्त्य सेन', 'Amartya Sen']], 'A', 'पर्याय A: रवींद्रनाथ टागोर (गीतांजली, १९१३)', 'Option A: Rabindranath Tagore (Gitanjali, 1913)', { typeId: 'WAGER', timerDurationSeconds: 45 }),
  qMcq('BVM_Q52', 'General Knowledge', 'MEDIUM', 'भारताची पहिली स्वदेशी बनावटीची अणू पाणबुडी कोणती आहे?', 'भारत की पहली स्वदेशी परमाणु पनडुब्बी कौन-सी है?', 'What is the name of India’s first indigenously built nuclear submarine?', [['आयएनएस अरिहंत (INS Arihant)', 'INS Arihant'], ['आयएनएस विक्रांत', 'INS Vikrant'], ['आयएनएस विक्रमादित्य', 'INS Vikramaditya'], ['आयएनएस कलवरी', 'INS Kalvari']], 'A', 'पर्याय A: आयएनएस अरिहंत', 'Option A: INS Arihant', { typeId: 'IDENTIFY' }),
];

const qIds = BVM_QUESTIONS_52.map((q) => q.id);

const BVM_ROUNDS_5 = [
  {
    id: 'BVM_R1',
    index: 1,
    title: { mr: 'फेरी १: विज्ञान, इतिहास व भूगोल (Pass / Bounce)', en: 'Round 1: Science, History & Geography' },
    mode: 'PASS_BOUNCE',
    allocationMode: 'TURN_BASED',
    questionIds: qIds.slice(0, 12),
    timerDurationSeconds: 30,
    scoringRule: { directCorrectHalfPoints: 20, directWrongHalfPoints: 0, passBounceCorrectHalfPoints: 10, passBounceWrongHalfPoints: 0, maxPasses: 2 },
  },
  {
    id: 'BVM_R2',
    index: 2,
    title: { mr: 'फेरी २: दृश्य, चित्र व वारसा फेरी', en: 'Round 2: Visual, Emblem & Heritage' },
    mode: 'PASS_BOUNCE',
    allocationMode: 'TURN_BASED',
    questionIds: [...qIds.slice(26, 30), ...qIds.slice(12, 18)],
    timerDurationSeconds: 35,
    scoringRule: { directCorrectHalfPoints: 30, directWrongHalfPoints: 0, passBounceCorrectHalfPoints: 15, passBounceWrongHalfPoints: 0, maxPasses: 2 },
  },
  {
    id: 'BVM_R3',
    index: 3,
    title: { mr: 'फेरी ३: बझर फेरी (Buzzer Round · -5 Penalty)', en: 'Round 3: Buzzer Showdown' },
    mode: 'BUZZER',
    allocationMode: 'BUZZER',
    buzzerWrongPenaltyHalfPoints: 10,
    allowRebuzzOnWrong: true,
    questionIds: qIds.slice(18, 26).concat(qIds.slice(30, 32)),
    timerDurationSeconds: 25,
    scoringRule: { directCorrectHalfPoints: 40, directWrongHalfPoints: -10, passBounceCorrectHalfPoints: 0, passBounceWrongHalfPoints: 0, maxPasses: 0 },
  },
  {
    id: 'BVM_R4',
    index: 4,
    title: { mr: 'फेरी ४: गणित, साहित्य व जलद फेरी', en: 'Round 4: Math, Marathi Literature & Clues' },
    mode: 'DIRECT_ONLY',
    allocationMode: 'TURN_BASED',
    questionIds: qIds.slice(32, 42),
    timerDurationSeconds: 30,
    scoringRule: { directCorrectHalfPoints: 30, directWrongHalfPoints: 0, passBounceCorrectHalfPoints: 0, passBounceWrongHalfPoints: 0, maxPasses: 0 },
  },
  {
    id: 'BVM_R5',
    index: 5,
    title: { mr: 'फेरी ५: बाजी व महाअंतिम फेरी (Grand Finale)', en: 'Round 5: Wager & Grand Championship Finale' },
    mode: 'DIRECT_ONLY',
    allocationMode: 'TURN_BASED',
    questionIds: qIds.slice(42, 52),
    timerDurationSeconds: 45,
    scoringRule: { directCorrectHalfPoints: 40, directWrongHalfPoints: 0, passBounceCorrectHalfPoints: 0, passBounceWrongHalfPoints: 0, maxPasses: 0 },
  },
];

const BVM_BRANDING = {
  schoolLogoUrl: '/assets/bvm-emblem.jpg',
  presidentPortraitUrl: '/assets/bvm-president.jpg',
  presidentTributeName: 'कै. डॉ. पांडुरंग नावंदर',
  presidentTributeSubtitle: 'माजी अध्यक्ष, बाल विद्यामंदिर शिक्षण संस्था, परभणी',
  presidentTributeNameLocalized: {
    mr: 'कै. डॉ. पांडुरंग नावंदर',
    hi: 'स्व. डॉ. पांडुरंग नावंदर',
    en: 'Late Dr. Pandurang Navandar',
  },
  presidentTributeSubtitleLocalized: {
    mr: 'माजी अध्यक्ष, बाल विद्यामंदिर शिक्षण संस्था, परभणी',
    hi: 'पूर्व अध्यक्ष, बाल विद्यामंदिर शिक्षण संस्था, परभणी',
    en: 'Former President, Bal Vidyamandir Shikshan Sanstha, Parbhani',
  },
  placement: 'TOP_RIBBON',
  backgroundOpacity: 0.14,
};

const quiz1Main = {
  id: 'BVM_QUIZ_2026_MAIN',
  title: 'बाल विद्यामंदिर आंतरशालेय प्रश्नमंजुषा २०२६',
  organizationName: 'बाल विद्यामंदिर शिक्षण संस्था, परभणी',
  year: 2026,
  quizType: 'LIVE',
  status: 'LIVE',
  stageTemplateId: 'tpl-kbc-classic',
  stageBranding: BVM_BRANDING,
  conductorLayout: 'STANDARD',
  soundCueToggles: {
    round_intro: true,
    question_display: true,
    option_lock: true,
    timer_tick: true,
    last_5_sec: true,
    correct_answer: true,
    wrong_answer: true,
    round_end: true,
    buzzer_hit: true,
  },
  teams: BVM_TEAMS,
  rounds: BVM_ROUNDS_5,
  questions: BVM_QUESTIONS_52,
  teamScores: { BVM_T1: 0, BVM_T2: 0, BVM_T3: 0, BVM_T4: 0, BVM_T5: 0, BVM_T6: 0 },
  attemptLog: [],
};

const practiceQs = [...BVM_QUESTIONS_52.slice(0, 8), ...BVM_QUESTIONS_52.slice(30, 34)];
const quiz2Practice = {
  id: 'BVM_QUIZ_2026_PRACTICE',
  title: 'BVM Science & Math Practice Quiz 2026',
  organizationName: 'बाल विद्यामंदिर शिक्षण संस्था, परभणी',
  year: 2026,
  quizType: 'PRACTICE',
  status: 'OPEN',
  stageTemplateId: 'tpl-school-classic',
  stageBranding: BVM_BRANDING,
  conductorLayout: 'SIMPLIFIED',
  teams: BVM_TEAMS.slice(0, 4),
  rounds: [
    {
      id: 'PR_R1',
      index: 1,
      title: { mr: 'सराव फेरी १: विज्ञान', en: 'Practice Round 1: Science' },
      mode: 'PASS_BOUNCE',
      allocationMode: 'TURN_BASED',
      questionIds: practiceQs.slice(0, 8).map((q) => q.id),
      timerDurationSeconds: 30,
      scoringRule: { directCorrectHalfPoints: 20, directWrongHalfPoints: 0, passBounceCorrectHalfPoints: 10, passBounceWrongHalfPoints: 0, maxPasses: 2 },
    },
    {
      id: 'PR_R2',
      index: 2,
      title: { mr: 'सराव फेरी २: गणित', en: 'Practice Round 2: Mathematics' },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      questionIds: practiceQs.slice(8, 12).map((q) => q.id),
      timerDurationSeconds: 30,
      scoringRule: { directCorrectHalfPoints: 20, directWrongHalfPoints: 0, passBounceCorrectHalfPoints: 0, passBounceWrongHalfPoints: 0, maxPasses: 0 },
    },
  ],
  questions: practiceQs,
  teamScores: { BVM_T1: 0, BVM_T2: 0, BVM_T3: 0, BVM_T4: 0 },
  attemptLog: [],
};

const hist2025Qs = BVM_QUESTIONS_52.slice(0, 16);
const hist2025Attempts = [
  { questionId: hist2025Qs[0].id, teamId: 'BVM_T1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 6 },
  { questionId: hist2025Qs[1].id, teamId: 'BVM_T2', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 9 },
  { questionId: hist2025Qs[2].id, teamId: 'BVM_T3', outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 18 },
  { questionId: hist2025Qs[3].id, teamId: 'BVM_T4', outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 8 },
  { questionId: hist2025Qs[4].id, teamId: 'BVM_T1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 7 },
  { questionId: hist2025Qs[5].id, teamId: 'BVM_T2', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 11 },
  { questionId: hist2025Qs[6].id, teamId: 'BVM_T3', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 13 },
  { questionId: hist2025Qs[7].id, teamId: 'BVM_T4', outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 23 },
  { questionId: hist2025Qs[8].id, teamId: 'BVM_T1', outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 5 },
  { questionId: hist2025Qs[9].id, teamId: 'BVM_T2', outcome: 'WRONG', deltaHalfPoints: 0, isPassed: true, responseSec: 21 },
  { questionId: hist2025Qs[10].id, teamId: 'BVM_T3', outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 10 },
  { questionId: hist2025Qs[11].id, teamId: 'BVM_T4', outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 8 },
  { questionId: hist2025Qs[12].id, teamId: 'BVM_T1', outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 9 },
  { questionId: hist2025Qs[13].id, teamId: 'BVM_T2', outcome: 'CORRECT', deltaHalfPoints: 15, isPassed: true, responseSec: 12 },
  { questionId: hist2025Qs[14].id, teamId: 'BVM_T3', outcome: 'CORRECT', deltaHalfPoints: 40, isPassed: false, responseSec: 11 },
  { questionId: hist2025Qs[15].id, teamId: 'BVM_T4', outcome: 'CORRECT', deltaHalfPoints: 40, isPassed: false, responseSec: 7 },
];
const histScores = {};
hist2025Attempts.forEach((a) => {
  histScores[a.teamId] = (histScores[a.teamId] || 0) + a.deltaHalfPoints;
});

const quiz3Hist2025 = {
  id: 'BVM_QUIZ_2025_ARCHIVE',
  title: 'बाल विद्यामंदिर वार्षिक प्रश्नमंजुषा २०२५',
  organizationName: 'बाल विद्यामंदिर शिक्षण संस्था, परभणी',
  year: 2025,
  quizType: 'LIVE',
  status: 'COMPLETED',
  stageTemplateId: 'tpl-heritage-tribute',
  stageBranding: { ...BVM_BRANDING, placement: 'SIDE_RAIL' },
  conductorLayout: 'STANDARD',
  teams: BVM_TEAMS.slice(0, 4),
  rounds: [
    {
      id: 'H25_R1',
      index: 1,
      title: { mr: 'फेरी १: विज्ञान व सामान्य ज्ञान', en: 'Round 1: Science & GK' },
      mode: 'PASS_BOUNCE',
      allocationMode: 'TURN_BASED',
      questionIds: hist2025Qs.slice(0, 8).map((q) => q.id),
      timerDurationSeconds: 30,
    },
    {
      id: 'H25_R2',
      index: 2,
      title: { mr: 'फेरी २: इतिहास व महाअंतिम', en: 'Round 2: History & Finale' },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      questionIds: hist2025Qs.slice(8, 16).map((q) => q.id),
      timerDurationSeconds: 35,
    },
  ],
  questions: hist2025Qs,
  teamScores: histScores,
  attemptLog: hist2025Attempts,
};

// Clean old quizzes & master teams, insert the 3 clean BVM quizzes & 6 House Teams
const nowIso = new Date().toISOString();
db.exec('DELETE FROM quizzes; DELETE FROM team_registry;');

const insertTeam = db.prepare('INSERT INTO team_registry (id, team_json, updated_at_iso) VALUES (?, ?, ?)');
for (const t of BVM_TEAMS) {
  insertTeam.run(t.id, JSON.stringify(t), nowIso);
}

const insertQuiz = db.prepare('INSERT INTO quizzes (id, quiz_json, updated_at_iso) VALUES (?, ?, ?)');
insertQuiz.run(quiz1Main.id, JSON.stringify(quiz1Main), nowIso);
insertQuiz.run(quiz2Practice.id, JSON.stringify(quiz2Practice), nowIso);
insertQuiz.run(quiz3Hist2025.id, JSON.stringify(quiz3Hist2025), nowIso);

console.log('Seeded 6 BVM House Teams and 3 clean BVM Quizzes (52 questions in flagship KBC-branded quiz).');
db.close();
