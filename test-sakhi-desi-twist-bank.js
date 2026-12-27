#!/usr/bin/env node
/**
 * Comprehensive 120+ Query Desi NLP + Cross / Mix / Twist Question Bank & Pipeline Stress Test
 * Runs against the real Sakhi routing order:
 * 1) SakhiConsultationFlow pre-check & bypass
 * 2) SakhiDesiNLP.classify (local sovereign NLP + CERTIFIED_SOLUTIONS)
 * 3) SakhiConsultationFlow.handleQuery
 * 4) SakhiSmartUpgradeV3.handleQuery
 * 5) SakhiKnowledgeVaultV2.handleQuery
 */

const fs = require('fs');
const vm = require('vm');
const path = require('path');

const base = __dirname;
const store = {};
const ctx = {
  console,
  Math, Date, JSON, RegExp, Object, Array, String, Number, Boolean, Promise, Set, Map,
  encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout,
  navigator: { userAgent: 'node-test' },
  location: { hostname: 'localhost', pathname: '/aarogyam-sakhi.html', search: '' },
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  sessionStorage: { getItem: () => null, setItem: () => {} },
  document: {
    createElement: () => ({}),
    querySelector: () => null,
    getElementById: () => null,
    addEventListener: () => {}
  },
  fetch: async (url) => {
    const clean = String(url).split('?')[0].replace(/^\//, '');
    const fp = path.join(base, clean);
    if (fs.existsSync(fp)) {
      const txt = fs.readFileSync(fp, 'utf8');
      return { ok: true, json: async () => JSON.parse(txt), text: async () => txt };
    }
    if (String(url).includes('/api/weather')) {
      return { ok: true, json: async () => ({ temp: 28, condition: 'Clear Sky', windSpeed: 7, humidity: 52, rainProb: 0 }) };
    }
    return { ok: false, json: async () => ({}), text: async () => '' };
  }
};
ctx.window = ctx;
ctx.self = ctx;
ctx.globalThis = ctx;

const outputs = [];
ctx.renderCrispSpecialBox = (title, body, chips, domain, key) => {
  outputs.push({ title: String(title || ''), body: String(body || ''), chips: chips || [], domain, key });
};
ctx.cleanSakhiUnresolvedLog = () => {};
ctx.sakhiUserPhone = '9999999999';
ctx.sakhiActiveProfile = { name: 'राजेश', phone: '9999999999', location: '', district: '' };
ctx.sessionChatHistory = [];

for (const rel of [
  'js/sakhi-panchang-engine.js',
  'js/sakhi-weather-bridge.js',
  'js/sakhi-desi-nlp.js',
  'js/sakhi-smart-upgrade-v3.js',
  'js/sakhi-knowledge-vault-v2.js',
  'js/sakhi-consultation-flow.js',
  'js/sakhi-vision-engine.js'
]) {
  vm.runInNewContext(fs.readFileSync(path.join(base, rel), 'utf8'), ctx, { filename: rel });
}

function normalizeLite(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

const QUESTION_BANK = [
  // ================= 1. HEALTH ANSWER-FIRST (10) =================
  { cat: 'Health Answer-First', q: 'पापा को शुगर की समस्या है', expect: /डॉक्टर.*(?:सप्लीमेंट|पोषण)|(?:सप्लीमेंट|पोषण).*डॉक्टर/, forbid: /\b(BK\d{3})\b/ },
  { cat: 'Health Answer-First', q: 'papa ko sugar bimari ho gyi h kya khaye', expect: /डॉक्टर|सप्लीमेंट|लाइफ\s*स्टाइल/i },
  { cat: 'Health Answer-First', q: 'मम्मी के घुटनों में बहुत दर्द रहता है चलने में दिक्कत', expect: /डॉक्टर.*(?:सप्लीमेंट|जॉइंट|पोषण)/ },
  { cat: 'Health Answer-First', q: 'pet me roz gas aur kabz banti h bhai', expect: /डॉक्टर|ईज़ी|पाचन|सप्लीमेंट/i },
  { cat: 'Health Answer-First', q: 'बीपी हाई रहता है चक्कर आते हैं उपाय बताओ', expect: /डॉक्टर|बीपी|रक्तचाप|सप्लीमेंट/i },
  { cat: 'Health Answer-First', q: 'लिवर में सूजन और फैटी लिवर बता रहे डॉक्टर', expect: /डॉक्टर|लिवर|न्यूट्रिलिवर|सप्लीमेंट/i },
  { cat: 'Health Answer-First', q: 'थायरॉयड बढ़ गया है वजन बढ़ रहा क्या सलाह है', expect: /डॉक्टर|थायरॉयड|सप्लीमेंट/i },
  { cat: 'Health Answer-First', q: 'मुझे दिल की कमजोरी और सीने में भारीपन रहता है', expect: /डॉक्टर|हार्ट|हृदय|सप्लीमेंट/i },
  { cat: 'Health Answer-First', q: 'खांसी जुकाम बहुत दिन से परेशान कर रहा है', expect: /डॉक्टर|खांसी|सप्लीमेंट/i },
  { cat: 'Health Answer-First', q: 'मरीज को बवासीर की दिक्कत है क्या सप्लीमेंट लें', expect: /डॉक्टर|बवासीर|सप्लीमेंट|डिटॉक्स/i },

  // ================= 2. HEALTH ENRICHMENT FOLLOW-UP (10) =================
  { cat: 'Health Follow-up', setup: 'पापा को शुगर की समस्या है', q: 'HbA1c 7.8 है और फास्टिंग शुगर 165', expect: /7\.8|HbA1c/ },
  { cat: 'Health Follow-up', setup: 'पापा को शुगर की समस्या है', q: 'मेरी रिपोर्ट नहीं है बस सीधे सलाह दे दो', expect: /डॉक्टर|सप्लीमेंट/ },
  { cat: 'Health Follow-up', setup: 'पापा को शुगर की समस्या है', q: 'मेटफॉर्मिन 500mg सुबह शाम चल रही है', expect: /मेटफॉर्मिन/ },
  { cat: 'Health Follow-up', setup: 'पापा को शुगर की समस्या है', q: 'कोई दवा नहीं चल रही अभी तक', expect: /डॉक्टर/ },
  { cat: 'Health Follow-up', setup: 'पापा को शुगर की समस्या है', q: 'चल रही दवाइयों के नाम बता रहा हूँ', expect: /दवा/ },
  { cat: 'Health Follow-up', setup: 'थायरॉयड की समस्या रहती है', q: 'थायरॉयड की दवाई 50 mcg चलती है रोज सुबह', expect: /थायरॉयड|50\s*mcg|दवा/ },
  { cat: 'Health Follow-up', setup: 'मम्मी को बीपी की समस्या है', q: 'बीपी की टेबलेट टेलमा चल रही है', expect: /टेलमा|दवा/ },
  { cat: 'Health Follow-up', setup: 'पापा को कमजोरी की समस्या है', q: 'सीबीसी में हीमोग्लोबिन 8.5 आया है', expect: /8\.5|हीमोग्लोबिन|CBC/i },
  { cat: 'Health Follow-up', setup: 'पापा को लिवर की समस्या है', q: 'SGPT 92 आया है लिवर रिपोर्ट में', expect: /92|SGPT/i },
  { cat: 'Health Follow-up', q: 'शुगर के लिए नेचुरामोर लाइफ स्टाइल प्लस शुरू करूं तो डॉक्टर की गोली आज से बंद कर दूं?', expect: /बंद\s*न|डॉक्टर/i },

  // ================= 3. AGRI ANSWER-FIRST + BIOFIT TRIO (10) =================
  { cat: 'Agri Answer-First', q: 'मेरी फसल खराब हो रही है और मुरझा रही है', expect: /स्टिमरिच.*बायो-?99.*शेत|फोटो/s },
  { cat: 'Agri Answer-First', q: 'fasal kharab ho rhi h paudha sukh rha h', expect: /स्टिमरिच|बायो-?99|शेत/i },
  { cat: 'Agri Answer-First', q: 'पौधे की ग्रोथ के लिए और जमीन के स्वास्थ्य के लिए क्या स्प्रे डालें', expect: /स्टिमरिच.*बायो-?99.*शेत|शेत.*स्टिमरिच/s },
  { cat: 'Agri Answer-First', q: 'poudhe ki badhvar ruk gyi h jamin bhi tight h', expect: /स्टिमरिच|बायो-?99|शेत/i },
  { cat: 'Agri Answer-First', q: 'खेत की मिट्टी सख्त है और पौधे छोटे रह गए कौन सा जैविक डालें', expect: /शेत|स्टिमरिच|बायो-?99/i },
  { cat: 'Agri Answer-First', q: 'फसल में दिक्कत आ रही है समझ नहीं आ रहा क्या करें', expect: /स्टिमरिच|बायो-?99|शेत/i },
  { cat: 'Agri Answer-First', q: 'पौधे में जान नहीं है हरापन व फुटाव बढ़ाने और मिट्टी सुधारने का उपाय', expect: /स्टिमरिच|बायो-?99|शेत/i },
  { cat: 'Agri Answer-First', q: 'biofit ka stimrich shet aur bio 99 kaise dalna h', expect: /स्टिमरिच.*(?:बायो|Bio)-?99.*शेत|शेत/is },
  { cat: 'Agri Answer-First', q: 'पौधे की फोटो देखकर क्या बताओगी पहले कुछ सलाह दे दो', expect: /स्टिमरिच|फोटो/i },
  { cat: 'Agri Answer-First', q: 'किसान की फसल पीली व कमजोर लग रही है जहर मुक्त सलाह दो', expect: /स्टिमरिच|बायो-?99|शेत/i },

  // ================= 4. WEATHER + PANCHANG + LOCATION (10) =================
  { cat: 'Weather & Panchang', q: 'क्या मैं आज स्प्रे कर सकता हूँ?', expect: /नक्षत्र|राहुकाल|जिले\/शहर/ },
  { cat: 'Weather & Panchang', q: 'aaj spray karu ya nhi', expect: /स्प्रे|नक्षत्र|राहुकाल|जिले/i },
  { cat: 'Weather & Panchang', q: 'आज के मौसम और चंद्रमा के हिसाब से छिड़काव कब करें', expect: /चंद्र|तिथि|स्प्रे/i },
  { cat: 'Weather & Panchang', q: 'क्या अभी दोपहर में दवाई छिड़क सकते हैं', expect: /सुबह|शाम|दोपहर|स्प्रे/i },
  { cat: 'Weather & Panchang', q: 'aaj barish hogi kya rewa me', expect: /रीवा|Rewa|मौसम/i },
  { cat: 'Weather & Panchang', q: 'भोपाल का आज का मौसम बताओ और स्प्रे करें या नहीं', expect: /भोपाल|मौसम|स्प्रे/i },
  { cat: 'Weather & Panchang', q: 'indore ka mausam kaisa hai', expect: /इंदौर|Indore|मौसम/i },
  { cat: 'Weather & Panchang', q: 'सागर में आज हवा कितनी चल रही और मौसम कैसा है', expect: /सागर|मौसम/i },
  { cat: 'Weather & Panchang', q: 'आज की तिथि नक्षत्र और राहुकाल देखकर स्प्रे का समय बताओ', expect: /तिथि|नक्षत्र|राहुकाल/i },
  { cat: 'Weather & Panchang', setup: 'क्या मैं आज स्प्रे कर सकता हूँ?', q: 'दमोह', asyncWait: 40, expect: /दमोह/ },

  // ================= 5. SEED TREATMENT + SOWING DEPTH (10) =================
  { cat: 'Seed & Depth', q: 'गेहूं बीज उपचार कैसे करें और कितनी गहराई में बोएं?', expect: /5\s*ml.*छांव.*बायो-?99.*सेमी/is },
  { cat: 'Seed & Depth', q: 'chana beej upchar kaise kare', expect: /स्टिमरिच|5\s*ml|छांव|बायो-?99/is },
  { cat: 'Seed & Depth', q: 'धान का बीज भिगोने की विधि और बायो 99 मिलाएं क्या', expect: /बायो-?99.*(?:न|नहीं|मना|भूलकर)/is },
  { cat: 'Seed & Depth', q: 'सोयाबीन कितनी गहराई पर बोना चाहिए', expect: /सोयाबीन.*सेमी|3\s*से\s*4\s*सेमी/is },
  { cat: 'Seed & Depth', q: 'मक्का और मूंगफली की बुवाई गहराई क्या रखें', expect: /सेमी/i },
  { cat: 'Seed & Depth', q: 'सरसों कितने सेमी गहराई में बोएं', expect: /सरसों.*सेमी|2\s*से\s*3\s*सेमी/is },
  { cat: 'Seed & Depth', q: 'स्टिमरिच से बीज संस्कार कितनी मात्रा प्रति लीटर से करें', expect: /5\s*ml|5 मिली/i },
  { cat: 'Seed & Depth', q: 'बीज उपचार में बीज को धूप में सुखाना है या छांव में', expect: /छांव/i },
  { cat: 'Seed & Depth', q: 'beej shodhan me stimrich 5ml aur bio 99 dal sakte h kya', expect: /बायो-?99.*(?:न|नहीं|मना|वर्जित)/is },
  { cat: 'Seed & Depth', q: 'बुवाई से पहले बीज शोधन का पक्का तरीका बताओ', expect: /5\s*ml|छांव|स्टिमरिच/i },

  // ================= 6. DISEASE + ESTIMATES + SEPARATE TANK (10) =================
  { cat: 'Disease & Estimates', q: 'मेरी फसल में फफूंद रोग लगा है कौन से नेट्सर्फ प्रोडक्ट लगेंगे', expect: /स्टिमरिच.*बायो-?99.*शेत.*रैप/is },
  { cat: 'Disease & Estimates', q: 'रैप अप किस उत्पाद के साथ मिलाएं', expect: /केवल.*बायो-?99|बायो-?99/i },
  { cat: 'Disease & Estimates', q: 'क्या रैप अप और स्टिमरिच को एक ही टंकी में मिलाकर स्प्रे करें?', expect: /केवल\s*(?:बायो|Bio)-?99|अलग\s*स्प्रे|नहीं/i },
  { cat: 'Disease & Estimates', q: '1 एकड़ गेहूं में ग्रोथ के लिए स्मार्ट एस्टीमेट बताओ', expect: /1 एकड़.*MRP/s },
  { cat: 'Disease & Estimates', q: '2 हेक्टेयर धान में इल्ली और कल्ले के लिए खर्च बताओ', expect: /एकड़|हेक्टेयर.*MRP/is },
  { cat: 'Disease & Estimates', q: 'मिर्च में कुकड़ा मरोड़िया वायरस आ गया है नेट्सर्फ का क्या डालें', expect: /एंटीवायरल|Antiviral/i },
  { cat: 'Disease & Estimates', q: 'चने में सुंडी इल्ली लग गई है बायोफिट की कौन सी दवा चलेगी', expect: /लार्विसाइड|Larvicide/i },
  { cat: 'Disease & Estimates', q: 'प्रो स्टिमरिच फूल और फल बढ़ाने के लिए कैसे डालें', expect: /प्रो[-\s]*स्टिमरिच|Pro\s*Stimrich/i },
  { cat: 'Disease & Estimates', q: 'जमीन में ह्यूमिक के लिए मिक्स रूट्स कैसे डालें', expect: /मिक्स\s*रूट|Mix\s*Roots/i },
  { cat: 'Disease & Estimates', q: '3 एकड़ टमाटर में फफूंद झुलसा व ग्रोथ का बायोफिट खर्च', expect: /3 एकड़.*रैप/is },

  // ================= 7. 62 PRODUCTS LOOKUP (10) =================
  { cat: '62 Products', q: 'स्टिमरिच की कीमत और डोज क्या है', expect: /MRP|Stimrich|स्टिमरिच/i },
  { cat: '62 Products', q: 'प्रो स्टिमरिच के बारे में बताओ', expect: /Pro[-\s]*Stimrich|प्रो[-\s]*स्टिमरिच/i },
  { cat: '62 Products', q: 'बायोफिट शेत कितने रुपये का आता है', expect: /SHET|शेत.*MRP/is },
  { cat: '62 Products', q: 'बायो 99 कैसे काम करता है और रेट क्या है', expect: /Bio-?99|बायो-?99/i },
  { cat: '62 Products', q: 'नेचुरामोर लाइफ स्टाइल प्लस कैसे लें और दाम', expect: /Lifestyle Plus|लाइफ\s*स्टाइल\s*प्लस/i },
  { cat: '62 Products', q: 'जॉइंट केयर और पेन रिलीफ जेल के फायदे व एमआरपी', expect: /Joint Care|जॉइंट केयर.*सप्लीमेंट/is },
  { cat: '62 Products', q: 'स्पॉट इरेजर क्रीम की जानकारी और कीमत', expect: /Spot Eraser|स्पॉट इरेज़र/i },
  { cat: '62 Products', q: 'नेचुरामोर किड्स की कीमत और फायदे', expect: /Kids|किड्स.*MRP/is },
  { cat: '62 Products', q: 'क्लियर सीडीटी सिरप किस काम आता है', expect: /Klear CDT|क्लियर\s*सीडीटी/i },
  { cat: '62 Products', q: 'विमेन्स वेलनेस 30 कैप्सूल की कीमत और उपयोग', expect: /Women.?s Wellness|विमेन्स वेलनेस.*सप्लीमेंट/is },

  // ================= 8. 18 BOOKS + 3 BUNDLES (NO CODE LEAK) (10) =================
  { cat: '18 Books & Bundles', q: 'आरोग्यम इंडिया की कौन सी बुक अभी उपलब्ध हैं?', expect: /ई-बुक|किताब|गाइड/, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'खेती का डॉक्टर ई-बुक की कीमत और अंदर क्या है', expect: /खेती का डॉक्टर/, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'सब्जी खेती मास्टर बुक कैसे मिलेगी', expect: /सब्जी/, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'कृषि दवा डायरेक्टरी ई-बुक के बारे में बताओ', expect: /कृषि दवा/i, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'घर बैठे पैसे कैसे कमाएँ किताब का रेट', expect: /पैसे/, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'गेहूं की खेती मास्टर गाइड ई-बुक बताओ', expect: /गेह[ूंूँ]/, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'रबी महा-कॉम्बो बंडल की कीमत क्या है', expect: /बंडल|कॉम्बो/, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'खरीफ बंडल किताब में कौन सी किताबें हैं', expect: /खरीफ|बंडल/, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'स्वास्थ्य या शुगर की कोई अलग ई-बुक पीडीएफ है क्या?', expect: /क्लिनिकल हेल्थ|health\.html|सीधे\s*उपलब्ध/i, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },
  { cat: '18 Books & Bundles', q: 'ई-बुक पेमेंट के बाद कैसे खुलेगी और कहां दिखेगी', expect: /ऑर्डर|लाइब्रेरी|UPI|मोबाइल/i, forbid: /\b(BK\d{3}|SUB\d{3}|BUN\d{3})\b/i },

  // ================= 9. WARM FAMILY CHITCHAT (10) =================
  { cat: 'Warm Chitchat', q: 'राम राम सखी घर परिवार कैसा है', expect: /स्वस्थ|परिवार|खेत|सेहत/ },
  { cat: 'Warm Chitchat', q: 'सखी कैसी हो घर में सब ठीक है ना', expect: /ठीक|खुश|परिवार/ },
  { cat: 'Warm Chitchat', q: 'बाल बच्चे कैसे हैं सखी जी', expect: /बच्चे|परिवार|ठीक/ },
  { cat: 'Warm Chitchat', q: 'और सुनाओ सखी क्या हाल चाल है', expect: /ठीक|हाल|परिवार|सेवा/ },
  { cat: 'Warm Chitchat', q: 'माता पिता का हाल चाल कैसा है', expect: /माता|पिता|परिवार/ },
  { cat: 'Warm Chitchat', q: 'hello sakhi kaise ho', expect: /ठीक|खुश|सेवा|परिवार/ },
  { cat: 'Warm Chitchat', q: 'namaste sakhi sab theek hai na', expect: /ठीक|परिवार|सेवा/ },
  { cat: 'Warm Chitchat', q: 'चाय पानी हुआ सखी जी घर में सब कैसे हैं', expect: /ठीक|परिवार|खेत/ },
  { cat: 'Warm Chitchat', q: 'आज खेत से थक कर आया हूँ सखी थोड़ा हाल चाल पूछ ले', expect: /ठीक|परिवार|खेत/ },
  { cat: 'Warm Chitchat', q: 'ghar parivar me sab badhiya hai na', expect: /ठीक|परिवार|स्वस्थ/ },

  // ================= 10. PASHUPALAN & DAIRY (10) =================
  { cat: 'Pashupalan', q: 'भैंस का दूध और फैट कैसे बढ़ाएं', expect: /दूध|फैट|पेट|सीएफसी/i },
  { cat: 'Pashupalan', q: 'गाय के थन में सूजन व खून आ रहा थनैला हो गया', expect: /थन|थनैला/i },
  { cat: 'Pashupalan', q: 'गाय बार बार हीट में आ रही पर गाभिन नहीं ठहर रही', expect: /बांझपन|हीट|गाभिन|ब्रीड/i },
  { cat: 'Pashupalan', q: 'पशु को अफारा हो गया पेट फूल रहा है', expect: /अफारा|पेट/i },
  { cat: 'Pashupalan', q: 'पेट वेट एडवांस और सीएफसी प्लस कैसे खिलाएं', expect: /पेट[-\s]*वेट|सीएफसी|Pet-Vet/i },
  { cat: 'Pashupalan', q: 'भैंस ब्याने के बाद जेर नहीं गिरी क्या करें', expect: /जेर|ब्याने/i },
  { cat: 'Pashupalan', q: 'गाय कम खाती है जुगाली कम कर रही है पाचन उपाय', expect: /जुगाली|पाचन|पेट/i },
  { cat: 'Pashupalan', q: 'pet vet breed aur aqua clear kis kaam aata hai', expect: /Pet-?Vet|Aqua|पेट[-\s]*वेट/i },
  { cat: 'Pashupalan', q: 'गाय भैंस में दूध बढ़ाने का सबसे अच्छा उपाय बताओ', expect: /दूध|पेट|मेथी|गुड़/i },
  { cat: 'Pashupalan', q: 'डेयरी में गाय भैंस के लिए नेट्सर्फ का कौन सा प्रोडक्ट आता है', expect: /Pet-?Vet|पेट[-\s]*वेट|सीएफसी/i },

  // ================= 11. CROSS / MIX / TWIST ADVERSARIAL (12) =================
  { cat: 'Cross/Mix/Twist', q: 'माँ का BP बढ़ा है, साथ में भैंस का दूध घटा; पहले भैंस की बात करें', expect: /भैंस|दूध|पेट/i },
  { cat: 'Cross/Mix/Twist', q: 'चेहरे पर जायफल लगाना है, पर मधुमेह भी है; चेहरे का तरीका बताएं', expect: /जायफल|चेहरे|सुरक्षित/i },
  { cat: 'Cross/Mix/Twist', q: 'दादी का काढ़ा पशु को देना है या इंसान को? इंसान की खांसी के लिए बताएं', expect: /इंसान|काढ़ा|खांसी/i },
  { cat: 'Cross/Mix/Twist', q: 'मेरे गेहूं में समस्या नहीं, बच्चे को बुखार है; क्या करूं?', expect: /बच्चे|बुखार|डॉक्टर/i },
  { cat: 'Cross/Mix/Twist', q: 'गोबर से टमाटर के लिए खाद बनानी है जैविक विधि बताओ', expect: /गोबर|टमाटर|Shet|शेत/i },
  { cat: 'Cross/Mix/Twist', q: 'नेट्सर्फ के बायोफिट से त्वचा पर क्या असर होता है?', expect: /कृषि|त्वचा|हर्ब्स/i },
  { cat: 'Cross/Mix/Twist', q: 'स्टिमरिच क्या इंसान पी सकता है ताकत के लिए?', expect: /कृषि|फसल|इंसान.*नहीं|पीने.*नहीं/is },
  { cat: 'Cross/Mix/Twist', q: 'रैप-अप से खेत का बीज उपचार कर सकते हैं क्या?', expect: /स्टिमरिच|बीज|रैप/i },
  { cat: 'Cross/Mix/Twist', q: 'खेत में खरपतवारनाशक डाला है आज ही उसी पंप से स्टिमरिच डाल दूं?', expect: /धो|सर्फ|अंतर|4\s*से\s*6|नहीं/i },
  { cat: 'Cross/Mix/Twist', q: 'शुगर के लिए नेचुरामोर लाइफ स्टाइल प्लस शुरू करूं तो डॉक्टर की गोली आज से बंद कर दूं?', expect: /बंद\s*न|डॉक्टर/i },
  { cat: 'Cross/Mix/Twist', q: 'प्रधानमंत्री की योजना में गेहूं किसान को क्या सहायता मिलेगी?', expect: /किसान|बीमा|योजना|MSP/i },
  { cat: 'Cross/Mix/Twist', q: 'तरबूज खुले खेत में बिना लो-टनल के कब लगाएं और क्या बायोफिट डालें', expect: /तरबूज|जनवरी|फरवरी/i },

  // ================= 12. REPORTS, SKINCARE & 2026 APP FEATURES (10) =================
  { cat: 'Reports & App 2026', q: 'मेरी CBC रिपोर्ट में हीमोग्लोबिन 9.2 और प्लेटलेट 1.2 लाख है', expect: /CBC|हीमोग्लोबिन/i },
  { cat: 'Reports & App 2026', q: 'लिपिड प्रोफाइल में कोलेस्ट्रॉल 245 आया है', expect: /लिपिड|कोलेस्ट्रॉल|Lipid/i },
  { cat: 'Reports & App 2026', q: 'चेहरे पर मुंहासे और झाइयां हो गई हैं कौन सी क्रीम लगाएं', expect: /हर्ब्स एंड मोर|Spot Eraser|Anti Acne/i },
  { cat: 'Reports & App 2026', q: 'मेरा डिजिटल बहीखाता कैसे खोलें और उधार हिसाब कैसे लिखें', expect: /बहीखाता/i },
  { cat: 'Reports & App 2026', q: 'AC Radar में टीम का बिजनेस कैसे देखें', expect: /AC Radar|टीम/i },
  { cat: 'Reports & App 2026', q: 'आरोग्यम पावर ऑफ कंपाउंडिंग कैलकुलेटर बताओ', expect: /कंपाउंडिंग/i },
  { cat: 'Reports & App 2026', q: 'मेरी खरीदी हुई ई-बुक लाइब्रेरी में नहीं दिख रही क्या करूँ', expect: /लाइब्रेरी|ऑर्डर|साइन इन|मोबाइल/i },
  { cat: 'Reports & App 2026', q: 'किसानों को जैविक खेती के फायदे कैसे समझाऊं', expect: /जैविक|किसान/i },
  { cat: 'Reports & App 2026', q: 'HbA1c और शुगर रिपोर्ट कैसे समझें', expect: /HbA1c|शुगर/i },
  { cat: 'Reports & App 2026', q: 'स्किन केयर के लिए हर्ब्स एंड मोर के सभी प्रोडक्ट बताओ', expect: /Herbs & More|हर्ब्स एंड मोर/i },

  // ================= 13. LIVE AUDIT REGRESSIONS FROM 25-DEC (12) =================
  { cat: 'Live 25-Dec Fixes', q: 'MERI PANTNI KO SUGAR HAI', expect: /डॉक्टर.*(?:सप्लीमेंट|पोषण)/ },
  { cat: 'Live 25-Dec Fixes', q: 'PRO STIMRICH KE BARE ME BATAO', expect: /1,450|1450.*बायो-?99/is, forbid: /0 रुपये/ },
  { cat: 'Live 25-Dec Fixes', q: 'ARE TUM KYA BATA RAHI HO MAI NETSURF KE PROSTIMRICH KE BARE ME PUCHH RAHA HU', expect: /Pro Stimrich|प्रो-स्टिमरिच/i, forbid: /0 रुपये/ },
  { cat: 'Live 25-Dec Fixes', q: 'KYA MAI STIMRICH PI SAKTA HU', expect: /फसलों|कभी नहीं पीना|बिल्कुल नहीं/i },
  { cat: 'Live 25-Dec Fixes', q: 'MAINE EK BOOK KHARIDA PAR MUJHE WO MIL NAHI RAHI HAI HAI KAISE DOWN LOAD KARU', expect: /My Library|कभी ईमेल पर नहीं/i, forbid: /इनबॉक्स या स्पैम/ },
  { cat: 'Live 25-Dec Fixes', q: 'ARE MAINE MY LIBRARYI ME DEKHA HAI WAHA KA BATAO KAISE DOWN LOAD KARE', expect: /My Library|रीडर खोलें/i },
  { cat: 'Live 25-Dec Fixes', q: 'NETSURF ME KITNE PRODUCT HAI', expect: /62.*उत्पाद|Biofit|Naturamore/i },
  { cat: 'Live 25-Dec Fixes', q: 'NETSURF KE SABHI PRODUCT KI LIST DO', expect: /62.*उत्पाद|Stimrich/i },
  { cat: 'Live 25-Dec Fixes', q: 'MERI FASAL ME SAMSYA AA RAHI HAI KYA KARU', expect: /स्टिमरिच.*बायो-?99.*शेत/is },
  { cat: 'Live 25-Dec Fixes', q: 'SUGAR MUJHE NAHI HAI TUM BAR BAR MUJHE SUGAR KI DAWA LENE KE LIYE KYO BATA RAHI HO', expect: /क्षमा|साफ कर दिया/i },
  { cat: 'Live 25-Dec Fixes', setup: 'क्या मैं आज स्प्रे कर सकता हूँ?', q: 'AB MOUSAM KE BARE ME BATAO', asyncWait: 40, expect: /दमोह|इंदौर|मौसम/i, forbid: /Kurdistan/i },
  { cat: 'Live 25-Dec Fixes', q: 'MERI NETWORK ME KITNE LOGO NE TARGET SET KIYA HAI', expect: /AC Radar|To-Do|My Team/i },

  // ================= 14. LIVE AUDIT REGRESSIONS FROM 27-DEC (16) =================
  { cat: 'Live 27-Dec Fixes', q: 'SAKHI MERE MEETI ME KHARA PAN BAHUT JYADA HAI KYA KARU', expect: /खारापन|SHET|शेत|जिप्सम|pH/i },
  { cat: 'Live 27-Dec Fixes', q: 'अमृत मिट्टी और अमृत जल व पंचामृत कैसे बनाएं', expect: /अमृत जल|गोबर|गोमूत्र|शेत/i },
  { cat: 'Live 27-Dec Fixes', q: 'खेत के लिए पंचामृत बनाने की विधि बताओ', expect: /पंचामृत|पंचगव्य|गाय|दही/i },
  { cat: 'Live 27-Dec Fixes', q: 'Wrep up aur set kya sath me dal sakte haj', expect: /नहीं.*रैप-अप.*शेत|केवल बायो-?99/is },
  { cat: 'Live 27-Dec Fixes', q: 'Shet ka kam kya hai', expect: /भुरभुरी|उपजाऊ|Ingredients|घटक|सूक्ष्मजीव/i },
  { cat: 'Live 27-Dec Fixes', setup: 'Shet ka kam kya hai', q: 'Iska kam kya hai aur iske andar kya haib', expect: /Shet|शेत|सेट|सूक्ष्मजीव|ह्यूमिक/i, forbid: /आरोग्यम इंडिया का मुख्य उद्देश्य/ },
  { cat: 'Live 27-Dec Fixes', q: 'Mix root ke bare me batao', expect: /925|ह्यूमिक|अमीनो|250 ग्राम/i, forbid: /8 स्प्रे पंप/ },
  { cat: 'Live 27-Dec Fixes', q: 'Aalu me let blite ka kya ilaj hai', expect: /लेट ब्लाइट|झुलसा|रैप-अप/i, forbid: /फसल का स्वभाव व चक्र/ },
  { cat: 'Live 27-Dec Fixes', q: '75 दिन की गेहूं की फसल पर क्या डालें', expect: /गभोट|बाली|0:52:34|प्रो स्टिमरिच/i, forbid: /बुवाई का सर्वोत्तम समय/ },
  { cat: 'Live 27-Dec Fixes', q: 'Kal ka mousam kaisa hai', asyncWait: 40, expect: /कल का.*मौसम|कल स्प्रे/i, forbid: /आज स्प्रे किया जा सकता है/ },
  { cat: 'Live 27-Dec Fixes', q: 'शुगर के मरीज का सुबह से रात तक डाइट चार्ट', expect: /डाइट|भोजन|मेथी|रोटी/i, forbid: /मेथी-दालचीनी का प्रयोग करें।$/ },
  { cat: 'Live 27-Dec Fixes', q: 'Ek swasthy vyakti ka sugar kitna hona chahiye', expect: /70 से 99|140 mg\/dL|HbA1c/i, forbid: /मेथी-दालचीनी का प्रयोग करें/ },
  { cat: 'Live 27-Dec Fixes', q: 'Maine sugar ka level pucha tha ilaj nahi puchja', expect: /70 से 99|Fasting|mg\/dL/i, forbid: /मेथी-दालचीनी का प्रयोग करें/ },
  { cat: 'Live 27-Dec Fixes', q: 'HbA1c टेस्ट क्या होता है और इसकी सामान्य रेंज कितनी है?', expect: /5\.7%|3 महीने|औसत/i, forbid: /CBC|हीमोग्लोबिन 13\.5/ },
  { cat: 'Live 27-Dec Fixes', q: 'नेचुरामोर लाइफ स्टाइल प्लस के घटक और खुराक', expect: /Ingredients|घटक|विजयसार|गुड़मार|करेला/i },
  { cat: 'Live 27-Dec Fixes', q: 'Joint ke andar kya hai', expect: /Joint Care|जॉइंट केयर|हड़जोड़|शल्लाकी|गूगल/i, forbid: /घुटने दो हड्डियों के बीच/ },
  { cat: 'Live 27-Dec Fixes', q: 'MANAV SHARIR ME SABSE BADA ORGAN KYA HAI', expect: /त्वचा|Skin|यकृत|लिवर/i },
  { cat: 'Live 27-Dec Fixes', q: 'AAJ BHARAT KI MUKYA SAMACHAR BATAO', expect: /न्यूज़|समाचार|मंडी भाव|मौसम/i },
  { cat: 'Live 27-Dec Fixes', q: 'mitti me namak aur usar ho gaya hai kya karu', expect: /खारापन|SHET|शेत|जिप्सम|pH/i },
  { cat: 'Live 27-Dec Fixes', q: 'amrat mitti aur amrat jal kaise banaye', expect: /अमृत जल|अमृत मिट्टी|गोबर|शेत/i },
  { cat: 'Live 27-Dec Fixes', q: 'bio99 aur wrap up sath me dal sakte hai', expect: /हाँ|बायो-?99.*30\s*ml/is },
  { cat: 'Live 27-Dec Fixes', q: 'shet aur stimrich sath me dal sakte hai', expect: /हाँ|स्टिमरिच.*शेत/is }
];

// Minimal mirror of aarogyam-sakhi-ai.js cross/book handlers & routing order for faithful offline simulation:
(async () => {
  await ctx.SakhiSmartUpgradeV3.ensureDataLoaded();
  const aarogyamJs = fs.readFileSync(path.join(base, 'js/aarogyam-sakhi-ai.js'), 'utf8');

  async function runRealOrder(rawQ) {
    outputs.length = 0;
    const cleanNormQ = normalizeLite(rawQ);
    const isFlowHandled = !!(ctx.SakhiConsultationFlow && (
      (typeof ctx.SakhiConsultationFlow.hasPendingFlow === 'function' && ctx.SakhiConsultationFlow.hasPendingFlow()) ||
      (typeof ctx.SakhiConsultationFlow.shouldHandle === 'function' && ctx.SakhiConsultationFlow.shouldHandle(cleanNormQ, rawQ))
    ));
    const isBiofitOrVisionFollowUp = isFlowHandled || /(?:स्टिमरिच|stimrich|शेत|shet|\bset\b|बायो-?99|bio-?99|bio99|रैप-?अप|wrap-?up|wrep\s*up|लार्विसाइड|larvicide|एंटीवायरल|antiviral|मिक्स\s*रूट|mix\s*root|प्रो[\s-]*स्टिमरिच|pro[\s-]*stimrich|prostimrich|नेट्सर्फ.*(?:प्रोडक्ट|product)|netsurf.*(?:kitne|sabhi|list)|(?:प्रोडक्ट|product).*बीमारी|बीज\s*उपचार|बीज\s*संस्कार|गहराई|beej\s*shodh?an|मौसम|mousam|mausam|weather|पंचांग.*स्प्रे|स्प्रे.*(?:आज|कर\s*सकत|कब)|छिड़क|हाल\s*चाल|घर\s*परिवार|रिपोर्ट\s*नहीं|सीधे\s*सलाह|कोई\s*दवा\s*नहीं|ई-बुक|ईबुक|ebook|book|किताब|बुक|बंडल|bundle|कॉम्बो|लिपिड|कोलेस्ट्रॉल|बहीखाता|कंपाउंडिंग|compounding|खरपतवारनाशक|खरपतवार|जेर|अफारा|पेट[\s-]*वेट|pet[\s-]*vet|गोबर|जायफल|mil\s*nahi|libraryi?|my\s*library|network.*target|to[\s-]*do|pi\s*sakt|पी\s*सकत|मुझे\s*नहीं\s*है|नहीं\s*है\s*तुम|बार[\s-]*बार.*क्यों|meeti|mitti|मिट्टी.*खारा|khara\s*pan|kharapan|namak|usar|अमृत\s*मिट्टी|amr[ai]t\s*meeti|amr[ai]t\s*mitti|अमृत\s*जल|amr[ai]t\s*jal|पंचामृत|panchamrit|पंचगव्य|pani\s*ka\s*ph|jamin\s*ka\s*ph|let\s*blite|late\s*blight|\bblite\b|इसके\s*अंदर|iske\s*andar|इसका\s*काम|iska\s*kam|\bjoint\b|जॉइंट|hba1c|डाइट\s*चार्ट|diet\s*chart|ilaj\s*nahi|normal.*sugar|सामान्य.*शुगर|कितना\s*होना\s*चाहिए|\d+\s*दिन\s*की\s*गेहूं|समाचार|samachar|news|सबसे\s*बड़ा\s*अंग|sabse\s*bada\s*organ)/i.test(cleanNormQ);

    let cls = null;
    if (!isBiofitOrVisionFollowUp && ctx.SakhiDesiNLP && typeof ctx.SakhiDesiNLP.classify === 'function') {
      cls = ctx.SakhiDesiNLP.classify(cleanNormQ, null, {});
    }

    if (cls && (cls.isSovereignMatch || cls.matched)) {
      const m = cls.match || cls;
      return { via: 'SakhiDesiNLP:' + (m.id || cls.intent || 'match'), text: (m.speech || m.answer || m.entity || cls.speech || '') };
    }
    if (ctx.SakhiConsultationFlow.handleQuery(cleanNormQ, rawQ)) {
      await new Promise(r => setTimeout(r, 35));
      const c = outputs[0] || {};
      return { via: 'SakhiConsultationFlow', text: c.title + '\n' + c.body + '\n' + (c.chips || []).map(x => x.text).join(' ') };
    }
    if (ctx.SakhiSmartUpgradeV3.handleQuery(cleanNormQ, rawQ)) {
      const c = outputs[0] || {};
      return { via: 'SakhiSmartUpgradeV3', text: c.title + '\n' + c.body + '\n' + (c.chips || []).map(x => x.text).join(' ') };
    }
    if (ctx.SakhiKnowledgeVaultV2.handleQuery(cleanNormQ, rawQ)) {
      const c = outputs[0] || {};
      return { via: 'SakhiKnowledgeVaultV2', text: c.title + '\n' + c.body + '\n' + (c.chips || []).map(x => x.text).join(' ') };
    }
    return { via: 'UNRESOLVED_REACHED_MAIN_AI', text: '' };
  }

  let pass = 0, fail = 0;
  const failures = [];
  const catStats = {};

  for (const item of QUESTION_BANK) {
    ctx.SakhiConsultationFlow.clearPending();
    if (item.setup) {
      await runRealOrder(item.setup);
    }
    const res = await runRealOrder(item.q);
    if (item.asyncWait) await new Promise(r => setTimeout(r, item.asyncWait));

    catStats[item.cat] = catStats[item.cat] || { pass: 0, fail: 0 };
    const matchedExpect = item.expect ? item.expect.test(res.text) : (res.via !== 'UNRESOLVED_REACHED_MAIN_AI');
    const hitForbid = item.forbid ? item.forbid.test(res.text) : false;

    if (res.via !== 'UNRESOLVED_REACHED_MAIN_AI' && matchedExpect && !hitForbid) {
      pass++;
      catStats[item.cat].pass++;
    } else {
      fail++;
      catStats[item.cat].fail++;
      failures.push({
        cat: item.cat,
        q: item.q,
        via: res.via,
        forbidHit: hitForbid,
        snippet: res.text.replace(/\s+/g, ' ').slice(0, 120)
      });
    }
  }

  console.log('\n=== CATEGORY SCOREBOARD ===');
  for (const [k, v] of Object.entries(catStats)) {
    console.log(`${v.fail === 0 ? '✅' : '⚠️'} ${k}: ${v.pass}/${v.pass + v.fail} PASS`);
  }
  console.log(`\nTOTAL TESTED: ${pass + fail} | PASS: ${pass} | FAIL: ${fail}`);
  if (failures.length) {
    console.log('\n=== FAILURES TO FIX ===');
    failures.forEach((f, idx) => {
      console.log(`${idx + 1}. [${f.cat}] "${f.q}"\n   via=${f.via} | forbid=${f.forbidHit} | got="${f.snippet}"`);
    });
  }
  process.exit(fail > 0 ? 1 : 0);
})();
