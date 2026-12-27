/**
 * =========================================================================
 * AAROGYAM SAKHI — MODULAR CONSULTATION, WEATHER-PANCHANG & SEED FLOW v1.0
 * Compliance: SAKHI_MANAS.md (Rule 1 & 2 Modular, Zero-Egress, Safe Guardrails)
 *
 * Features:
 * 1. Health Consultation Flow:
 *    - Step 1: Empathetic Check + Ask Report (or direct bypass)
 *    - Step 2: Ask Running Doctor/Allopathic Medicines List (or direct bypass)
 *    - Step 3: Doctor-First Advisory + Naturamore as Nutritional Supplement ONLY
 *    - Direct Bypass whenever user wants immediate answer or skips steps
 * 2. Agriculture Consultation Flow:
 *    - Ask Crop Photo + Acres/Stage (with 1-tap "Direct Advice" bypass)
 *    - Combined Live Weather + Moon/Panchang (Shukla/Krishna, Choghadiya, Rahu Kaal) + Real-time Clock
 *    - Missing Location Ask -> Save to Profile (`location` & `district`) -> Auto-answer
 * 3. Seed Treatment (Stimrich 5ml/L soak + shade dry + crop-wise sowing depth)
 * 4. 3-Line Quick Summary + 1-Tap Clean WhatsApp Share Slip
 * 5. Warm Human Chitchat + Session Health/Agri Context
 * =========================================================================
 */

(function (window) {
  'use strict';

  const Flow = {};

  const DEFAULT_SEED_DATA = {
    soak_method: 'प्रति 1 लीटर पानी में **5 ml स्टिमरिच (Stimrich)** का घोल बनाकर बीज को अच्छी तरह भिगोएं/लेप करें (अतिरिक्त मिट्टी सुरक्षा हेतु 10 ml शेत प्रति किलो बीज और दलहन फसलों में 5 ml रैप-अप प्रति किलो मिलाएं)। इसके बाद बीज को **4 घंटे छांव में सुखाकर** ही बुवाई करें।',
    bio99_rule: '🚫 सख्त नियम: बीज उपचार में बायो-99 (Bio-99) बिल्कुल न मिलाएं — यह केवल पत्तियों पर स्प्रे के लिए है।',
    crops: [
      { keys: ['सरसों', 'sarso', 'mustard', 'तिल', 'til'], name: 'सरसों / तिल', depth: '1.5 से 2 सेमी (लगभग 0.5 से 0.75 इंच)', note: 'बारीक बीज होने से ज़्यादा गहरी बुवाई पर अंकुरण रुक जाता है; नमी वाली हल्की मिट्टी में उथली बुवाई करें।' },
      { keys: ['धान', 'dhan', 'paddy', 'rice'], name: 'धान (सीधी बुवाई / नर्सरी)', depth: '2 से 3 सेमी (लगभग 1 इंच)', note: 'नर्सरी में हल्की परत और सीधी बुवाई में 2–3 सेमी गहराई सर्वोत्तम है।' },
      { keys: ['सोयाबीन', 'soyabean', 'soybean', 'मूंग', 'moong', 'उड़द', 'urad'], name: 'सोयाबीन / मूंग / उड़द', depth: '3 से 4 सेमी (लगभग 1.5 इंच)', note: '4 सेमी से अधिक गहराई न रखें और दलहन में स्टिमरिच (5ml/L) + शेत + रैप-अप उपचार अवश्य करें।' },
      { keys: ['गेहूं', 'गेहूँ', 'gehu', 'wheat', 'जौ', 'barley', 'मक्का', 'makka', 'maize'], name: 'गेहूँ / जौ / मक्का', depth: '4 से 5 सेमी (लगभग 1.5 से 2 इंच)', note: 'मक्का 4–5 सेमी और गेहूँ 4–5 सेमी (हल्की सिंचाई/पलेवा नमी में) बोएं; 6 सेमी से गहरा न जाने दें।' },
      { keys: ['चना', 'chana', 'gram', 'मटर', 'matar', 'pea', 'अरहर', 'arhar', 'मूंगफली', 'groundnut'], name: 'चना / मटर / अरहर / मूंगफली', depth: '5 से 7 सेमी (लगभग 2 से 2.5 इंच)', note: 'बड़े दाने वाली दलहन फसलों को अच्छी जड़ व नमी के लिए 5–7 सेमी गहराई पर बोना उत्तम रहता है।' },
      { keys: ['आलू', 'aloo', 'alu', 'potato', 'लहसुन', 'lahsun', 'प्याज', 'pyaz'], name: 'आलू / लहसुन / प्याज (कंद/रोपाई)', depth: 'आलू 7–10 सेमी (मेड़ पर) | लहसुन 3–4 सेमी | प्याज पौध 2 सेमी', note: 'कंद को स्टिमरिच (5ml/L) घोल में 10–15 मिनट डुबोकर छांव में सुखाने के बाद रोपें।' }
    ]
  };

  // Pending lightweight state
  let pendingFlow = null; // { type: 'health_report'|'health_meds'|'agri_photo'|'weather_location', condition, symptom, reportText, medsText, age, duration, originalQuery }
  let healthSession = {
    condition: '',
    age: '',
    duration: '',
    reportText: '',
    medsText: '',
    updatedAt: 0
  };

  function getUserIdentity() {
    let u = {}, p = {}, persona = {};
    try { u = JSON.parse(localStorage.getItem('AI_USER') || '{}'); } catch (_) { }
    try { p = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}'); } catch (_) { }
    try { persona = JSON.parse(localStorage.getItem('SAKHI_USER_PERSONA') || '{}'); } catch (_) { }
    const name = (u.full_name || u.name || p.full_name || p.name || localStorage.getItem('aarogyam_user_name') || 'साथी').trim();
    const phone = String(u.mobile || p.mobile || localStorage.getItem('aarogyam_user_phone') || localStorage.getItem('aim_user_mobile') || '7974422572').replace(/\D/g, '').slice(-10);
    const shareId = u.share_id || u.referral_code || p.share_id || (phone ? 'AI' + phone.slice(-6) : 'AI000004');
    const acres = u.khet_acres || p.khet_acres || persona.khet_acres || null;
    const age = p.age || u.age || null;
    return { name, phone, shareId, acres, age, userObj: u, profObj: p };
  }

  function getSavedLocation() {
    try {
      const p = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}');
      const u = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      const persona = JSON.parse(localStorage.getItem('SAKHI_USER_PERSONA') || '{}');
      let loc = p.location || p.district || u.district || persona.user_district || '';
      if (!loc) {
        const wLoc = localStorage.getItem('AAROGYAM_USER_WEATHER_LOCATION') || '';
        if (wLoc && !wLoc.startsWith('{')) loc = wLoc;
        else if (wLoc.startsWith('{')) {
          try { loc = JSON.parse(wLoc).cityName || ''; } catch (_) { }
        }
      }
      loc = String(loc || '').trim();
      if (!loc || /दर्ज नहीं|अज्ञात|null|undefined|\{/i.test(loc)) return '';
      return loc;
    } catch (_) {
      return '';
    }
  }

  function saveLocationToProfile(cityName) {
    const clean = String(cityName || '').replace(/[?,.!।]+/g, '').trim();
    if (!clean || clean.length < 2) return;
    try {
      const p = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}');
      p.location = clean;
      if (!p.district) p.district = clean;
      localStorage.setItem('AI_PROFILE', JSON.stringify(p));
    } catch (_) { }
    try {
      const u = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      if (!u.district) u.district = clean;
      localStorage.setItem('AI_USER', JSON.stringify(u));
    } catch (_) { }
    try {
      localStorage.setItem('AAROGYAM_USER_WEATHER_LOCATION', clean);
      localStorage.setItem('SAKHI_LOCATION_PROFILE_SET_ONCE', 'true');
    } catch (_) { }
    try {
      if (window.sakhiActiveProfile && typeof window.sakhiActiveProfile === 'object') {
        window.sakhiActiveProfile.location = clean;
        if (!window.sakhiActiveProfile.district) window.sakhiActiveProfile.district = clean;
      }
    } catch (_) { }
    try {
      if (window.SakhiWeatherBridge && typeof window.SakhiWeatherBridge.updateSakhiHeaderTemperature === 'function') {
        window.SakhiWeatherBridge.updateSakhiHeaderTemperature();
      }
    } catch (_) { }
  }

  function buildWhatsAppShareUrl(title, summaryLine1, summaryLine2, summaryLine3) {
    const id = getUserIdentity();
    const shareLink = `https://aarogyamindia.online/aarogyam-sakhi.html?ref=${encodeURIComponent(id.shareId)}`;
    const msg =
      `🌸 *आरोग्यम सखी AI — संक्षिप्त सलाह पर्ची*\n` +
      `📌 *विषय:* ${title}\n\n` +
      `✅ *क्या करें:* ${summaryLine1}\n` +
      `⏱️ *मात्रा / समय:* ${summaryLine2}\n` +
      `⚠️ *ज़रूरी सावधानी:* ${summaryLine3}\n\n` +
      `👤 *सलाहकार:* ${id.name} (${id.phone})\n` +
      `🔗 *अपनी फसल/स्वास्थ्य पूछें:* ${shareLink}`;
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
  }

  function makeQuickSummaryBlock(doLine, doseLine, safetyLine) {
    const id = getUserIdentity();
    const loc = getSavedLocation();
    const barParts = [];
    if (loc) barParts.push(`📍 ${loc}`);
    if (id.acres) barParts.push(`🌾 ${id.acres} एकड़`);
    const ctxBar = barParts.length ? `*${barParts.join(' | ')}*\n\n` : '';
    return (
      `${ctxBar}• **मुख्य सलाह:** ${doLine}\n` +
      `• **सही मात्रा / समय:** ${doseLine}\n` +
      `• **सावधानी:** ${safetyLine}\n\n━━━━━━━━━━━━━━━━━━━━\n\n`
    );
  }

  function renderBox(title, body, chips, domain, key) {
    if (typeof window.SakhiSmartUpgradeV3?.applyManasSafety === 'function') {
      title = window.SakhiSmartUpgradeV3.applyManasSafety(title);
      body = window.SakhiSmartUpgradeV3.applyManasSafety(body);
    }
    if (typeof window.renderCrispSpecialBox === 'function') {
      window.renderCrispSpecialBox(title, body, chips || [], domain || 'omni', key || 'sakhi_flow');
      return true;
    }
    return false;
  }

  // =========================================================================
  // 1. COMBINED LIVE WEATHER + PANCHANG (MOON/CHOGHADIYA/RAHU KAAL) + LOCATION ASK
  // =========================================================================
  function extractExplicitCity(rawQ) {
    const stop = new Set([
      'का', 'की', 'के', 'में', 'को', 'से', 'पर', 'पे', 'अब', 'बारे', 'लिए', 'मौसम', 'तापमान', 'बारिश', 'वर्षा', 'हवा', 'वेदर',
      'weather', 'temp', 'temperature', 'rain', 'बताओ', 'बताइए', 'बताएं', 'बता', 'दो', 'दिखाओ', 'कैसा', 'कैसी', 'कैसी', 'भी', 'और', 'तो', 'ही', 'ना', 'दोपहर', 'सुबह', 'शाम', 'रात', 'दवा', 'दवाई', 'पानी',
      'कितना', 'कितनी', 'क्या', 'कब', 'क्यों', 'कैसे', 'है', 'हैं', 'होंगी', 'होगा', 'रहेगा', 'रही', 'रहा', 'आज', 'कल', 'परसों', 'दिन', 'लाइव',
      'रिपोर्ट', 'सखी', 'जी', 'कृपया', 'स्प्रे', 'छिड़काव', 'छिड़क', 'सकते', 'कर', 'सकता', 'सकती', 'हूँ', 'हूं', 'करूं', 'करें',
      'पंचांग', 'चंद्रमा', 'मुहूर्त', 'चौघड़िया', 'फसल', 'अभी', 'जिला', 'गाँव', 'गांव', 'शहर', 'मेरा', 'मेरी',
      'मैं', 'हम', 'हमारा', 'हमारी', 'यह', 'वह', 'कोई', 'जरा', 'प्लीज', 'please', 'can', 'i', 'today', 'should', 'about', 'tell', 'now',
      'ka', 'ki', 'ke', 'me', 'mein', 'ko', 'se', 'par', 'pe', 'ab', 'abhi', 'bare', 'baare', 'baarey', 'liye', 'bhi', 'aur', 'to', 'hi', 'na',
      'mousam', 'mosam', 'mausam', 'tapman', 'barish', 'hawa', 'kaisa', 'kaisi', 'kya', 'kab', 'kaha', 'kahan', 'kaise', 'hai', 'hogi', 'hoga',
      'batao', 'bataye', 'batayen', 'bata', 'do', 'aaj', 'kal', 'spray', 'kar', 'sakta', 'sakte', 'hu', 'hoon', 'mai', 'main', 'hum', 'aap', 'tum',
      'chhidkav', 'chhidak', 'panchang', 'jila', 'gaon', 'city', 'district', 'mera', 'location', 'dopahar', 'subah', 'shaam', 'raat', 'dawa', 'dawai',
      '7', 'दिनों', 'हफ्ते', 'के', 'बारे', 'में', 'की', 'से', 'हुं'
    ]);
    const tokens = String(rawQ || '').split(/\s+/).map(w => w.replace(/[?,.!।;:"'()\[\]]/g, '').trim()).filter(Boolean);
    const cand = tokens.filter(w => !stop.has(w.toLowerCase()) && !stop.has(w)).join(' ').trim();
    if (!cand || cand.length < 3) return '';
    if (/^(?:हाँ|हा|yes|ok|नहीं|nahi|सीधे|ab|ke|me|bare|bata|karu|haan)$/i.test(cand)) return '';
    return cand;
  }

  function getRealTimeWindowAdvice(pData) {
    const now = new Date();
    const hour = now.getHours();
    const mins = now.getMinutes();
    const timeStr = `${String(hour).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    let slotNote = '';
    if (hour < 6) {
      slotNote = `अभी सुबह के ${timeStr} बजे हैं — हल्की धूप निकलने पर **सुबह 7:00 से 10:00 बजे** के बीच स्प्रे करना सर्वोत्तम रहेगा।`;
    } else if (hour >= 6 && hour < 11) {
      slotNote = `अभी सुबह के ${timeStr} बजे हैं — यह समय पत्ती पर स्प्रे के लिए बहुत अच्छा है (10:30–11:00 से पहले पूरा कर लें)।`;
    } else if (hour >= 11 && hour < 16) {
      slotNote = `अभी दोपहर (${timeStr}) है — कड़ी धूप में स्प्रे करने से दवा भाप बनकर उड़ सकती है। **शाम 4:00 से 6:30 बजे** के बीच स्प्रे करें।`;
    } else if (hour >= 16 && hour <= 19) {
      slotNote = `अभी शाम के ${timeStr} बजे हैं — यह पत्ती पर स्प्रे (खासकर इल्ली/कीट व स्टिमरिच) के लिए **सबसे उत्तम समय** है!`;
    } else {
      slotNote = `अभी रात (${timeStr}) है — रात में स्प्रे न करें; **कल सुबह 7:00 से 10:00 बजे** या शाम 4 बजे के बाद छिड़काव करें।`;
    }
    const rahu = pData && pData.rahuKaal ? pData.rahuKaal : '';
    return { timeStr, slotNote, rahu };
  }

  async function runCombinedWeatherPanchangReport(cityQuery, rawQuery) {
    if (typeof window.appendTypingIndicator === 'function') {
      window.appendTypingIndicator('सखी लाइव मौसम, चंद्रमा व पंचांग जोड़ रही है... ⛅🌙');
    }

    let lat = 24.5362, lon = 81.3038, displayName = cityQuery;
    let geoOk = false;

    const COORDS = {
      'damoh': { name: 'दमोह (म.प्र.)', lat: 23.8323, lon: 79.4422 },
      'दमोह': { name: 'दमोह (म.प्र.)', lat: 23.8323, lon: 79.4422 },
      'rewa': { name: 'रीवा (म.प्र.)', lat: 24.5362, lon: 81.3038 },
      'रीवा': { name: 'रीवा (म.प्र.)', lat: 24.5362, lon: 81.3038 },
      'satna': { name: 'सतना (म.प्र.)', lat: 24.5804, lon: 80.8293 },
      'सतना': { name: 'सतना (म.प्र.)', lat: 24.5804, lon: 80.8293 },
      'bhopal': { name: 'भोपाल (म.प्र.)', lat: 23.2599, lon: 77.4126 },
      'भोपाल': { name: 'भोपाल (म.प्र.)', lat: 23.2599, lon: 77.4126 },
      'indore': { name: 'इंदौर (म.प्र.)', lat: 22.7196, lon: 75.8577 },
      'इंदौर': { name: 'इंदौर (म.प्र.)', lat: 22.7196, lon: 75.8577 },
      'jabalpur': { name: 'जबलपुर (म.प्र.)', lat: 23.1815, lon: 79.9864 },
      'जबलपुर': { name: 'जबलपुर (म.प्र.)', lat: 23.1815, lon: 79.9864 },
      'sagar': { name: 'सागर (म.प्र.)', lat: 23.8388, lon: 78.7378 },
      'सागर': { name: 'सागर (म.प्र.)', lat: 23.8388, lon: 78.7378 },
      'katni': { name: 'कटनी (म.प्र.)', lat: 23.8343, lon: 80.3995 },
      'कटनी': { name: 'कटनी (म.प्र.)', lat: 23.8343, lon: 80.3995 },
      'ujjain': { name: 'उज्जैन (म.प्र.)', lat: 23.1765, lon: 75.7885 },
      'उज्जैन': { name: 'उज्जैन (म.प्र.)', lat: 23.1765, lon: 75.7885 },
      'gwalior': { name: 'ग्वालियर (म.प्र.)', lat: 26.2183, lon: 78.1828 },
      'ग्वालियर': { name: 'ग्वालियर (म.प्र.)', lat: 26.2183, lon: 78.1828 },
      'varanasi': { name: 'वाराणसी (उ.प्र.)', lat: 25.3176, lon: 82.9739 },
      'वाराणसी': { name: 'वाराणसी (उ.प्र.)', lat: 25.3176, lon: 82.9739 },
      'lucknow': { name: 'लखनऊ (उ.प्र.)', lat: 26.8467, lon: 80.9462 },
      'लखनऊ': { name: 'लखनऊ (उ.प्र.)', lat: 26.8467, lon: 80.9462 },
      'patna': { name: 'पटना (बिहार)', lat: 25.5941, lon: 85.1376 },
      'पटना': { name: 'पटना (बिहार)', lat: 25.5941, lon: 85.1376 },
      'jaipur': { name: 'जयपुर (राजस्थान)', lat: 26.9124, lon: 75.7873 },
      'जयपुर': { name: 'जयपुर (राजस्थान)', lat: 26.9124, lon: 75.7873 },
      'pune': { name: 'पुणे (महाराष्ट्र)', lat: 18.5204, lon: 73.8567 },
      'पुणे': { name: 'पुणे (महाराष्ट्र)', lat: 18.5204, lon: 73.8567 }
    };

    const lowerCity = String(cityQuery || '').toLowerCase();
    for (const k of Object.keys(COORDS)) {
      if (lowerCity.includes(k)) {
        lat = COORDS[k].lat;
        lon = COORDS[k].lon;
        displayName = COORDS[k].name;
        geoOk = true;
        break;
      }
    }

    if (!geoOk) {
      try {
        const gRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery)}&count=5&format=json`);
        if (gRes.ok) {
          const gData = await gRes.json();
          const inHit = Array.isArray(gData?.results) ? gData.results.find(r => r.country_code === 'IN') : null;
          if (inHit) {
            lat = inHit.latitude;
            lon = inHit.longitude;
            displayName = `${inHit.name}${inHit.admin1 ? ', ' + inHit.admin1 : ''}`;
            geoOk = true;
          }
        }
      } catch (_) { }
    }
    if (!geoOk) {
      const fallbackCity = getSavedLocation();
      if (fallbackCity && fallbackCity.toLowerCase() !== lowerCity) {
        const fbLow = fallbackCity.toLowerCase();
        for (const k of Object.keys(COORDS)) {
          if (fbLow.includes(k)) {
            lat = COORDS[k].lat;
            lon = COORDS[k].lon;
            displayName = COORDS[k].name;
            geoOk = true;
            break;
          }
        }
        if (!geoOk) displayName = fallbackCity;
      }
    }

    const isTomorrowAsk = /(?:\bkal\b|कल|tomorrow|अगले\s*दिन)/i.test(rawQuery || '');
    const dayIdx = isTomorrowAsk ? 1 : 0;
    const dayWord = isTomorrowAsk ? 'कल' : 'आज';

    let weatherData = null;
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tid = controller ? setTimeout(() => controller.abort(), 5000) : null;
      const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto`;
      const wRes = await fetch(wUrl, controller ? { signal: controller.signal } : undefined);
      if (tid) clearTimeout(tid);
      if (wRes.ok) weatherData = await wRes.json();
    } catch (_) { }

    if (typeof window.removeTypingIndicator === 'function') window.removeTypingIndicator();

    const curr = weatherData?.current || null;
    const daily = weatherData?.daily || null;
    const bridgeW = (!curr && window.SakhiWeatherBridge) ? window.SakhiWeatherBridge.getWeatherDataForLocation(cityQuery) : null;

    const maxT = daily && daily.temperature_2m_max?.[dayIdx] != null ? Math.round(daily.temperature_2m_max[dayIdx]) : null;
    const minT = daily && daily.temperature_2m_min?.[dayIdx] != null ? Math.round(daily.temperature_2m_min[dayIdx]) : null;
    const temp = isTomorrowAsk
      ? (maxT != null && minT != null ? `${minT}–${maxT}` : (bridgeW ? bridgeW.temp : 28))
      : (curr ? Math.round(curr.temperature_2m) : (bridgeW ? bridgeW.temp : 28));
    const humidity = curr ? Math.round(curr.relative_humidity_2m) : (bridgeW ? bridgeW.humidity : 58);
    const wind = isTomorrowAsk && daily?.wind_speed_10m_max?.[dayIdx] != null
      ? Math.round(daily.wind_speed_10m_max[dayIdx])
      : (curr ? Math.round(curr.wind_speed_10m) : (bridgeW ? bridgeW.windSpeed : 10));
    const rainProb = daily ? Math.round(daily.precipitation_probability_max?.[dayIdx] ?? 0) : (bridgeW ? bridgeW.rainProb : 10);

    // Real-time Panchang & Moon Phase (Today or Tomorrow)
    const targetDateObj = isTomorrowAsk ? new Date(Date.now() + 86400000) : new Date();
    let pData = null;
    if (window.SakhiPanchang && typeof window.SakhiPanchang.getPanchangForDate === 'function') {
      try { pData = window.SakhiPanchang.getPanchangForDate(targetDateObj); } catch (_) { }
    }
    const isShukla = pData?.agriGuidance ? !!pData.agriGuidance.isShukla : true;
    const tithiTxt = pData?.tithi || (isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष');
    const nakshatraTxt = pData?.nakshatra || 'रोहिणी';
    const rahuTxt = pData?.rahuKaal || 'दोपहर राहुकाल से बचें';
    const rt = getRealTimeWindowAdvice(pData);
    const slotNoteTxt = isTomorrowAsk
      ? `कल **सुबह 7:00 से 10:00 बजे** या **शाम 4:00 से 6:30 बजे** के बीच स्प्रे करना सर्वोत्तम रहेगा।`
      : rt.slotNote;

    const canSpray = rainProb < 40 && wind < 18;
    const sprayStatus = rainProb >= 40
      ? `🔴 **${dayWord} स्प्रे टालें** (बारिश संभावना ${rainProb}% है — दवा धुल सकती है)`
      : (wind >= 18
        ? `🟡 **सावधानी से स्प्रे करें** (तेज हवा ${wind} km/h — हवा शांत होने पर शाम 4 बजे बाद करें)`
        : `🟢 **${dayWord} स्प्रे के लिए उत्तम मौसम** (तापमान ${temp}°C, हवा ${wind} km/h, बारिश ${rainProb}%)`);

    const moonAgriRule = isShukla
      ? `🌕 **चंद्रमा स्थिति (${tithiTxt} — ऊपर की ओर ऊर्जा):** ${dayWord} पत्तियों में रस ऊपर की ओर चलता है, इसलिए **स्टिमरिच (30ml) + बायो-99 (5ml)** प्रति 15L पंप फोलियर स्प्रे का असर दोगुना मिलता है।`
      : `🌑 **चंद्रमा स्थिति (${tithiTxt} — जड़ की ओर ऊर्जा):** ${dayWord} ऊर्जा ज़मीन व जड़ों की तरफ़ केंद्रित रहती है, इसलिए सिंचाई के साथ ज़मीन में **बायोफिट शेत (1L/एकड़)** चलाना और कंद फसलों की देखभाल अति उत्तम है।`;

    const id = getUserIdentity();
    const acresNote = id.acres ? `\n• **आपके ${id.acres} एकड़ खेत हेतु:** लगभग **${Math.round(id.acres * 8)} पंप** (स्टिमरिच ${Math.round(id.acres * 240)} ml + बायो-99 ${Math.round(id.acres * 40)} ml) और ज़मीन में **शेत ${id.acres} लीटर** लगेगा।` : '';

    const doLine = canSpray ? `${displayName} में ${dayWord} स्प्रे किया जा सकता है` : `${displayName} में ${dayWord} स्प्रे रोकें`;
    const doseLine = canSpray ? `${slotNoteTxt.replace(/\*\*/g, '')}` : `मौसम साफ होने का इंतजार करें (बारिश ${rainProb}%, हवा ${wind} km/h)`;
    const safetyLine = `राहुकाल (${rahuTxt}) से बचें; स्प्रे में बायो-99 (5ml/15L) सबसे अंत में डालें।`;

    const body =
      makeQuickSummaryBlock(doLine, doseLine, safetyLine) +
      `⛅ **1. ${dayWord} का लाइव मौसम (${displayName}):**\n` +
      `• स्थिति: ${sprayStatus}\n` +
      `• तापमान: **${temp}°C** | नमी: **${humidity}%** | हवा: **${wind} km/h** | वर्षा जोखिम: **${rainProb}%**\n\n` +
      `⏰ **2. ${dayWord} का स्प्रे समय व पंचांग सलाह (${isTomorrowAsk ? 'कल पूर्वानुमान' : rt.timeStr}):**\n` +
      `• ${slotNoteTxt}\n` +
      `• **तिथि व नक्षत्र:** ${tithiTxt} | नक्षत्र: **${nakshatraTxt}**\n` +
      `• **राहुकाल (बचाव समय):** ${rahuTxt}\n\n` +
      `🌙 **3. चंद्रमा व फसल अनुसार सलाह:**\n` +
      `• ${moonAgriRule}${acresNote}`;

    const waUrl = buildWhatsAppShareUrl(`${displayName} — ${dayWord} मौसम व चंद्र पंचांग स्प्रे सलाह`, doLine, doseLine, safetyLine);

    renderBox(
      `⛅🌙 ${displayName} — ${dayWord} का मौसम, पंचांग व स्प्रे निर्णय`,
      body,
      [
        { text: '📲 साफ़ पर्ची WhatsApp पर भेजें', url: waUrl, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
        { text: isTomorrowAsk ? '⛅ आज का मौसम देखें' : '⛅ कल का मौसम देखें', query: isTomorrowAsk ? 'आज का मौसम कैसा है' : 'कल का मौसम कैसा रहेगा' },
        { text: '⛅ 7-दिन मौसम पेज खोलें', url: '/weather.html', isExternal: true },
        { text: '🚩 आज का पूरा पंचांग देखें', url: '/krishi-panchang.html', isExternal: true }
      ],
      'agri',
      isTomorrowAsk ? 'combined_weather_tomorrow_spray' : 'combined_weather_panchang_spray'
    );
    return true;
  }

  function handleSmartWeatherPanchangSpray(cleanQ, rawQ) {
    const q = (cleanQ || '').toLowerCase();
    const raw = (rawQ || '').trim();

    // Never intercept an active health enrichment / medical report follow-up (e.g. "कोई दवा नहीं चल रही अभी तक")
    if (pendingFlow && (pendingFlow.type === 'health_enrich_report' || pendingFlow.type === 'health_enrich_meds')) {
      return false;
    }

    // 1. Check if we are waiting for user's location reply
    if (pendingFlow && pendingFlow.type === 'weather_location') {
      const city = extractExplicitCity(raw) || raw.replace(/[?,.!।]+/g, '').trim();
      const looksLikeNewTopic = /(?:शुगर|मधुमेह|दर्द|कल्ले|गेहूं|चना|इल्ली|नेट्सर्फ|बुक|ई-बुक|बीज)/i.test(raw);
      if (city && city.length >= 2 && !looksLikeNewTopic) {
        pendingFlow = null;
        saveLocationToProfile(city);
        runCombinedWeatherPanchangReport(city, raw);
        return true;
      }
      pendingFlow = null; // Escape cleanly to process new topic
    }

    const hasDiseasePest = /(?:इल्ली|सुंडी|माहू|चेपा|कुकड़ा|वायरस|फफूंद|रतुआ|झुलसा|उकठा|खरपतवारनाशक)/.test(q);
    const isCompatibilityAsk = /(?:रैप[\s-]*अप|wrap[\s-]*up|wrapup|शेत|shet|स्टिमरिच|stimrich|बायो[\s-]*99|bio[\s-]*99|bio99)/i.test(q) &&
      /(?:साथ\s*में|sath\s*me|ek\s*sath|एक\s*साथ|मिला\s*सक|mila\s*sak|मिला\s*कर|mila\s*kar|मिक्स|mix)/i.test(q);
    const asksWeatherOrSprayTiming = !hasDiseasePest && !isCompatibilityAsk && (
      /(?:मौसम|mousam|mausam|weather|तापमान|बारिश|barish)/i.test(q) ||
      /(?:पंचांग|panchang|चंद्रमा|मुहूर्त|चौघड़िया).*(?:स्प्रे|फसल|मौसम|खेती)/i.test(q) ||
      (/(?:स्प्रे|छिड़काव|छिड़क(?:ना|ने|ूं|े|\s*सकत)?|spray|chhid(?:ak|kav))/i.test(q) && /(?:आज|aaj|कर\s*सकत|kar\s*sakt|करूं|karu|कब|समय|अभी|abhi|दोपहर|शाम|सुबह|हवा|hawa|सुरक्षित|surakshit|tez|तेज)/i.test(q)) ||
      (/(?:दवाई|दवा).*(?:हवा|tez|तेज)/i.test(q))
    );

    if (!asksWeatherOrSprayTiming) return false;

    const explicitCity = extractExplicitCity(raw);
    const savedLoc = getSavedLocation();

    if (explicitCity) {
      runCombinedWeatherPanchangReport(explicitCity, raw);
      return true;
    }

    if (savedLoc) {
      runCombinedWeatherPanchangReport(savedLoc, raw);
      return true;
    }

    // Missing Location -> ANSWER FIRST (Real-Time Panchang + Moon + General Spray Rules), THEN ask district for Live Satellite Weather!
    pendingFlow = { type: 'weather_location', originalQuery: raw };
    let pData = null;
    if (window.SakhiPanchang && typeof window.SakhiPanchang.getPanchangForDate === 'function') {
      try { pData = window.SakhiPanchang.getPanchangForDate(new Date()); } catch (_) { }
    }
    const isShukla = pData?.agriGuidance ? !!pData.agriGuidance.isShukla : true;
    const tithiTxt = pData?.tithi || (isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष');
    const nakshatraTxt = pData?.nakshatra || 'रोहिणी';
    const rahuTxt = pData?.rahuKaal || 'दोपहर राहुकाल से बचें';
    const rt = getRealTimeWindowAdvice(pData);
    const moonRule = isShukla
      ? `🌕 **चंद्रमा स्थिति (${tithiTxt}):** ऊर्जा ऊपर की ओर है — पत्तियों पर **स्टिमरिच (30ml) + बायो-99 (5ml)** प्रति 15L पंप स्प्रे उत्तम रहेगा।`
      : `🌑 **चंद्रमा स्थिति (${tithiTxt}):** ऊर्जा जड़ों की ओर है — सिंचाई के साथ ज़मीन में **बायोफिट शेत (1L/एकड़)** चलाना अति उत्तम रहेगा।`;

    const doLine = `सुबह 7–10 या शाम 4–6:30 बजे स्प्रे करें (तेज हवा या बारिश होने पर टालें)`;
    const doseLine = `${rt.slotNote.replace(/\*\*/g, '')} | बायो-99 (5ml/15L) अंत में मिलाएं`;
    const safetyLine = `राहुकाल (${rahuTxt}) से बचें; पक्का लाइव मौसम जानने के लिए नीचे अपना जिला बताएं।`;

    const waUrl = buildWhatsAppShareUrl('आज का स्प्रे समय व चंद्र पंचांग सलाह', doLine, doseLine, safetyLine);

    renderBox(
      '⛅🌙 आज की स्प्रे सलाह, समय व चंद्र पंचांग (अपना जिला जोड़ें)',
      makeQuickSummaryBlock(doLine, doseLine, safetyLine) +
      `⏰ **1. अभी का सही समय व पंचांग (${rt.timeStr}):**\n` +
      `• ${rt.slotNote}\n` +
      `• **तिथि व नक्षत्र:** ${tithiTxt} | नक्षत्र: **${nakshatraTxt}** | **राहुकाल:** ${rahuTxt}\n` +
      `• ${moonRule}\n\n` +
      `📍 **2. और सटीक लाइव मौसम जांच के लिए (वैकल्पिक):**\n` +
      `• अभी आपकी प्रोफ़ाइल में जिला दर्ज नहीं है — नीचे **अपने जिले/शहर का नाम** लिखें (जैसे *दमोह, भोपाल, इंदौर*) ताकि मैं आपके क्षेत्र की लाइव हवा, तापमान और बारिश देखकर पक्का बता सकूँ!`,
      [
        { text: '📲 साफ़ पर्ची WhatsApp पर भेजें', url: waUrl, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
        { text: '📍 दमोह', query: 'दमोह' },
        { text: '📍 भोपाल', query: 'भोपाल' },
        { text: '📍 इंदौर', query: 'इंदौर' },
        { text: '📍 रीवा', query: 'रीवा' }
      ],
      'agri',
      'ask_location_for_weather'
    );
    return true;
  }

  // =========================================================================
  // 2. SEED TREATMENT (STIMRICH 5ML/L SOAK + SHADE DRY + CROP-WISE DEPTH)
  // =========================================================================
  function handleSeedTreatmentAndDepth(cleanQ, rawQ) {
    const q = (cleanQ || '').toLowerCase() + ' ' + (rawQ || '').toLowerCase();
    const isSeedOrDepth = /(?:बीज\s*उपचार|बीज\s*संस्कार|beej\s*upchar|beej\s*shodh?an|beej\s*shoshan|seed\s*treatment|बीज\s*शोधन|बीज.*भिगो|(?:छांव|धूप)\s*में\s*सुख|कितनी\s*गहराई|गहराई\s*(?:पर|में)\s*बो|गहराई\s*क्या|sowing\s*depth|seed\s*depth)/i.test(q);
    if (!isSeedOrDepth) return false;

    const extSeed = (window.SakhiSmartUpgradeV3?.getCache?.()?.ext?.seed_treatment_and_depth) || DEFAULT_SEED_DATA;
    const matchedCrop = (extSeed.crops || []).find(c => c.keys.some(k => q.includes(k)));

    const cropTitle = matchedCrop ? matchedCrop.name : 'सभी प्रमुख फसलें';
    const depthText = matchedCrop
      ? `📏 **${matchedCrop.name} की बुवाई गहराई:** **${matchedCrop.depth}**\n• 💡 *विशेष ध्यान:* ${matchedCrop.note}`
      : `📏 **अलग-अलग फसलों की सही बुवाई गहराई (सेमी व इंच):**\n` +
        (extSeed.crops || []).map(c => `• **${c.name}:** ${c.depth}`).join('\n');

    const doLine = `स्टिमरिच 5 ml/लीटर पानी घोल से बीज उपचार कर 4 घंटे छांव में सुखाएं`;
    const doseLine = matchedCrop ? `${matchedCrop.name} बुवाई गहराई: ${matchedCrop.depth}` : `सरसों 1.5–2cm | सोयाबीन 3–4cm | गेहूँ 4–5cm | चना 5–7cm`;
    const safetyLine = `बीज उपचार में बायो-99 बिल्कुल न मिलाएं और बीज को धूप में न सुखाएं।`;

    const body =
      makeQuickSummaryBlock(doLine, doseLine, safetyLine) +
      `🌱 **1. स्टिमरिच (5ml/लीटर) बीज उपचार व छांव में सुखाने की विधि:**\n` +
      `• ${extSeed.soak_method}\n` +
      `• **${extSeed.bio99_rule}**\n\n` +
      `🕳️ **2. बीज की सही बुवाई गहराई:**\n${depthText}\n\n` +
      `✨ **लाभ:** 95–98% एकसमान अंकुरण, जड़ गलन/उकठा से सुरक्षा और मज़बूत शुरुआती जड़ें।`;

    const waUrl = buildWhatsAppShareUrl(`बीज उपचार व गहराई (${cropTitle})`, doLine, doseLine, safetyLine);

    renderBox(
      `🌱 बीज उपचार (स्टिमरिच 5ml/L) व गहराई गाइड — ${cropTitle}`,
      body,
      [
        { text: '📲 साफ़ पर्ची WhatsApp पर भेजें', url: waUrl, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
        { text: '🌾 गेहूँ गहराई व उपचार', query: 'गेहूं का बीज उपचार और कितनी गहराई पर बोएं' },
        { text: '🟡 चना गहराई व उपचार', query: 'चना का बीज उपचार और कितनी गहराई पर बोएं' },
        { text: '🌻 सरसों गहराई व उपचार', query: 'सरसों का बीज उपचार और कितनी गहराई पर बोएं' }
      ],
      'agri',
      'seed_treatment_depth_guide'
    );
    return true;
  }

  // =========================================================================
  // 3. HEALTH 3-STEP CONSULTATION FLOW (WITH DIRECT BYPASS!)
  // =========================================================================
  function isEmergencyHealth(q) {
    return /(?:सीने\s*में\s*तेज\s*दर्द|हार्ट\s*अटैक|सांस\s*नहीं\s*आ|बेहोश|जहर|poison|अस्पताल|खून\s*की\s*उल्टी|लकवा|stroke)/i.test(q);
  }

  function detectHealthCondition(q) {
    const map = [
      [/शुगर|डायबिटीज|मधुमेह|diabetes|sugar/i, 'मधुमेह (डायबिटीज)'],
      [/घुटने|घुटनों|जोड़|जोड़ों|गठिया|कमर\s*दर्द|joint|arthritis/i, 'जोड़ों व घुटनों का दर्द'],
      [/बीपी|ब्लड\s*प्रेशर|रक्तचाप|bp\b/i, 'ब्लड प्रेशर (BP)'],
      [/लिवर|फैटी\s*लिवर|पीलिया|liver|sgpt|sgot/i, 'लिवर व पाचन स्वास्थ्य'],
      [/गैस|कब्ज|एसिडिटी|पेट|बवासीर|पाइल्स|piles|babasir/i, 'पाचन, गैस / कब्ज / बवासीर'],
      [/थायरॉयड|thyroid|tsh/i, 'थायरॉयड असंतुलन'],
      [/किडनी|पथरी|creatinine|kidney/i, 'किडनी / मूत्र स्वास्थ्य'],
      [/स्वप्नदोष|कमजोरी|थकान|चक्कर|झुनझुनी|kam[jz]ori|thakan|chakkar/i, 'कमजोरी व नसों की थकान'],
      [/दिल|हार्ट|कोलेस्ट्रॉल|heart|cholesterol/i, 'हृदय व कोलेस्ट्रॉल स्वास्थ्य'],
      [/बुखार|खांसी|जुकाम|fever|cough/i, 'मौसमी बुखार / खांसी']
    ];
    for (const [rx, label] of map) if (rx.test(q)) return label;
    return '';
  }

  function buildSupplementRecommendation(conditionLabel) {
    const c = conditionLabel || '';
    if (/मधुमेह|डायबिटीज/i.test(c)) {
      return `• **नेचुरामोर लाइफ स्टाइल प्लस** (1 कैप्सूल सुबह-शाम भोजन से 30 मिनट पहले) व **प्री-मील फाइबर** — यह डॉक्टर के इलाज व डाइट के साथ मेटाबोलिज्म और शुगर संतुलन में सहायक **पोषण सप्लीमेंट** है।`;
    }
    if (/जोड़|घुटने/i.test(c)) {
      return `• **नेचुरामोर जॉइंट केयर** (1 कैप्सूल सुबह-शाम भोजन बाद) + बाहरी आराम के लिए **मस्कुलर पेन रिलीफ जेल** — हड्डियों व जोड़ों के पोषण हेतु सहायक सप्लीमेंट है।`;
    }
    if (/लिवर|पाचन|बवासीर/i.test(c)) {
      return `• **न्यूट्रिलिवर** (पाचन व लिवर सहयोग हेतु) + **नेचुरामोर ईज़ी डिटॉक्स / प्री-मील फाइबर** — आहार पूरक सप्लीमेंट के रूप में।`;
    }
    if (/हृदय|बीपी|ब्लड\s*प्रेशर/i.test(c)) {
      return `• **नेचुरामोर न्यूट्री हार्ट** या **ओमेगा ट्रिपल स्ट्रेंथ** — कम नमक, नियमित सैर और डॉक्टर की दवा के साथ हृदय पोषण सहयोग के रूप में।`;
    }
    if (/कमजोरी|थकान/i.test(c)) {
      return `• **नेचुरामोर ओरिजिनल / फॉर विमेन / मेन्स वेलनेस** (जरूरत अनुसार 1 चम्मच/कैप्सूल दूध या पानी से) — दैनिक विटामिन, प्रोटीन व मिनरल पोषण सप्लीमेंट के रूप में।`;
    }
    return `• **नेचुरामोर दैनिक पोषण (Original / Plus)** व संतुलित घर का आहार — शरीर की रोग-प्रतिरोधक क्षमता व पोषण सहयोग हेतु सहायक सप्लीमेंट के रूप में।`;
  }

  function renderFinalHealthAdvisory(ctx, includeEnrichAsk) {
    const cond = ctx.condition || 'स्वास्थ्य समस्या';
    const suppLine = buildSupplementRecommendation(cond);
    const medNote = ctx.medsText && !/कोई\s*दवा\s*नहीं|नहीं\s*चल/i.test(ctx.medsText)
      ? `• **आपकी चल रही दवाएँ (${ctx.medsText}):** डॉक्टर द्वारा दी गई कोई भी दवा **अपने मन से बिल्कुल बंद या कम न करें**। सप्लीमेंट व दवा के बीच कम से कम **30–45 मिनट का अंतर** रखें।`
      : `• **डॉक्टर की सलाह सर्वोपरि:** अपनी चल रही कोई भी डॉक्टर की दवा अपने मन से बंद न करें; यदि लक्षण लगातार बने रहें तो योग्य डॉक्टर से जांच अवश्य कराएँ।`;

    const reportNote = ctx.reportText && !/नहीं\s*है|रिपोर्ट\s*नहीं/i.test(ctx.reportText)
      ? `• **आपकी रिपोर्ट/जांच संदर्भ:** ${ctx.reportText} *(अंतिम चिकित्सीय पुष्टि हमेशा डॉक्टर से कराएँ)*`
      : '';

    const enrichFooter = includeEnrichAsk
      ? `\n\n🔬 **और भी सटीक व व्यक्तिगत सलाह के लिए (वैकल्पिक):**\n• बेहतर मार्गदर्शन हेतु आप अपनी **📷 मेडिकल रिपोर्ट फोटो/मान** (जैसे शुगर/HbA1c/CBC) या **अभी चल रही डॉक्टर की दवाइयों के नाम** लिखकर भेजें — मैं उसी के अनुसार सलाह को और बेहतर कर दूँगी।`
      : '';

    const doLine = `${cond} में पहले योग्य डॉक्टर की सलाह सर्वोपरि रखें और दिनचर्या-आहार सुधारें`;
    const doseLine = `डॉक्टर की दवा जारी रखते हुए नेचुरामोर को केवल पोषण सप्लीमेंट के रूप में लें`;
    const safetyLine = `नेचुरामोर कोई बीमारी मिटाने की दवा नहीं है; डॉक्टर की दवा कभी अचानक बंद न करें।`;

    const body =
      makeQuickSummaryBlock(doLine, doseLine, safetyLine) +
      `🩺 **1. डॉक्टर सर्वोपरि नियम (मुख्य सुरक्षा):**\n` +
      `${medNote}${reportNote ? '\n' + reportNote : ''}\n\n` +
      `🥗 **2. नेट्सर्फ नेचुरामोर — केवल पोषण सप्लीमेंट (आहार सहयोग):**\n` +
      `*(स्पष्ट नियम: नेचुरामोर किसी बीमारी का चिकित्सीय इलाज नहीं, बल्कि शरीर को विटामिन-पोषण देने वाला सहायक सप्लीमेंट है)*\n` +
      `${suppLine}\n\n` +
      `🌿 **3. घरेलू व जीवनशैली सावधानी:**\n` +
      `• ताज़ा सुपाच्य भोजन, पर्याप्त पानी, हल्की सैर और 7 घंटे की नींद लें; तला-भुना व अधिक मीठा/नमक कम रखें।` +
      enrichFooter;

    const waUrl = buildWhatsAppShareUrl(`${cond} — सुरक्षित पोषण व डॉक्टर सलाह पर्ची`, doLine, doseLine, safetyLine);

    healthSession = { ...ctx, updatedAt: Date.now() };

    const chips = [
      { text: '📲 साफ़ पर्ची WhatsApp पर भेजें', url: waUrl, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' }
    ];
    if (includeEnrichAsk) {
      chips.push({ text: '💊 चल रही दवा बताकर और सटीक सलाह लें', query: 'चल रही दवाइयों के नाम बता रहा हूँ' });
    }
    chips.push({ text: '💬 डॉक्टर / विशेषज्ञ सहायता', query: 'आरोग्यम डॉक्टर से संपर्क' });

    renderBox(
      `🩺 ${cond} — सुरक्षित सलाह (डॉक्टर सर्वोपरि + पोषण सप्लीमेंट)`,
      body,
      chips,
      'health',
      includeEnrichAsk ? 'health_answer_first_with_followup' : 'health_consultation_final'
    );
    return true;
  }

  function handleHealthConsultationFlow(cleanQ, rawQ) {
    const q = (cleanQ || '').toLowerCase();
    const raw = (rawQ || '').trim();
    if (isEmergencyHealth(q)) return false;

    // 1. Optional enrichment follow-up AFTER initial answer was already given!
    if (pendingFlow && (pendingFlow.type === 'health_enrich_report' || pendingFlow.type === 'health_enrich_meds')) {
      if (/(?:गेहूं|चना|सरसों|फसल|स्प्रे|बायोफिट|स्टिमरिच|शेत|मौसम|पंचांग|ई-बुक|बंडल|मंडी|किताब|प्रोडक्ट)/i.test(raw)) {
        pendingFlow = null;
        return false;
      }

      if (/चल\s*रही\s*दवाइयों\s*के\s*नाम\s*बता/i.test(raw)) {
        pendingFlow.type = 'health_enrich_meds';
        renderBox(
          `💊 अपनी चल रही दवाइयों के नाम लिखें (${pendingFlow.condition})`,
          `जी बिल्कुल! 🙏 अभी मरीज़ की **कौन-सी डॉक्टर की/अंग्रेजी दवाइयाँ** (जैसे मेटफॉर्मिन, बीपी की गोली, पेनकिलर आदि) चल रही हैं? नाम लिखें या पर्ची की 📷 फोटो भेजें — ताकि मैं सुरक्षित पोषण तालमेल बता सकूँ।`,
          [{ text: 'कोई दवा नहीं चल रही', query: 'कोई दवा नहीं चल रही' }],
          'health',
          'health_enrich_ask_meds_prompt'
        );
        return true;
      }

      const looksLikeReportInfo = /(?:hba1c|cbc|\bhb\b|शुगर\s*\d|sugar\s*\d|bp\s*\d|sgpt|sgot|tsh|creatinine|रिपोर्ट|report|\d{2,3})/i.test(raw);
      const looksLikeMedsInfo = /(?:चल\s*रही|गोली|टेबलेट|tablet|capsule|दवा|insulin|इंसुलिन|मेटफॉर्मिन|metformin|amlodipine|कोई\s*दवा\s*नहीं|mg\b)/i.test(raw);

      if (pendingFlow.type === 'health_enrich_report' && looksLikeReportInfo && !looksLikeMedsInfo) {
        pendingFlow.reportText = raw;
        pendingFlow.type = 'health_enrich_meds';
        return renderFinalHealthAdvisory({ ...pendingFlow }, true);
      }

      if (looksLikeMedsInfo || looksLikeReportInfo) {
        if (looksLikeReportInfo && !pendingFlow.reportText) pendingFlow.reportText = raw;
        else pendingFlow.medsText = raw;
        const finalCtx = { ...pendingFlow };
        pendingFlow = null;
        return renderFinalHealthAdvisory(finalCtx, false);
      }

      pendingFlow = null;
      return false;
    }

    // 2. New Health Complaint -> ANSWER FIRST immediately, then politely invite optional report & medicine list!
    // Handle user explicitly correcting/rejecting a health suggestion ("शुगर मुझे नहीं है, बार बार क्यों बता रही हो" OR "papa ko sugar nahi hai bas kamzori hai")
    if (/(?:शुगर|sugar|मधुमेह|बीपी|दर्द).*(?:नहीं\s*है|nahi\s*hai|mat\s*bata|मत\s*बता)|बार[\s-]*बार.*(?:दवा|क्यों\s*बता|ky[oa]\s*bata)/i.test(raw)) {
      pendingFlow = null;
      healthSession = { condition: '', reportText: '', medsText: '', updatedAt: 0 };
      const negatedSugar = /(?:शुगर|sugar|मधुमेह)/i.test(raw);
      const negatedBp = /(?:बीपी|\bbp\b|ब्लड\s*प्रेशर)/i.test(raw);
      const residualRaw = raw
        .replace(/(?:पापा|मम्मी|मुझे|मेरे|पिताजी|माताजी)?\s*(?:को)?\s*(?:शुगर|sugar|मधुमेह|बीपी|bp|ब्लड\s*प्रेशर|दर्द).{0,25}?(?:नहीं\s*है|nahi\s*hai|mat\s*bata\w*|मत\s*बता\w*)/gi, ' ')
        .replace(/(?:बार[\s-]*बार.*(?:क्यों\s*बता\w*|ky[oa]\s*bata\w*))/gi, ' ')
        .replace(/(?:शुगर|sugar|मधुमेह)\s*(?:की\s*दवा)?/gi, negatedSugar ? ' ' : '$&')
        .trim();
      const residualCond = detectHealthCondition(residualRaw.toLowerCase());
      const sameAsNegated = (negatedSugar && /मधुमेह|डायबिटीज/i.test(residualCond)) || (negatedBp && /ब्लड\s*प्रेशर/i.test(residualCond));
      if (residualCond && !sameAsNegated) {
        pendingFlow = {
          type: 'health_enrich_report',
          condition: residualCond,
          reportText: '',
          medsText: '',
          originalQuery: residualRaw
        };
        return renderFinalHealthAdvisory(pendingFlow, true);
      }
      renderBox(
        '🙏 क्षमा कीजिए — मैंने संदर्भ साफ कर दिया है!',
        `आपकी बात बिल्कुल समझ आ गई है — अब मैं पुरानी **शुगर/बीमारी** की बात नहीं दोहराऊँगी।\n\nबताइए, अभी आपको **फसल, पशुपालन, मौसम या किसी अन्य उत्पाद/ई-बुक** के बारे में क्या जानकारी चाहिए?`,
        [
          { text: '🌾 फसल व बायोफिट सलाह', query: 'फसल की ग्रोथ और जमीन सुधार का सही तरीका' },
          { text: '⛅ आज का मौसम व स्प्रे', query: 'मौसम के बारे में बताओ' }
        ],
        'casual',
        'health_negation_apology_reset'
      );
      return true;
    }

    if (/(?:गाय|भैंस|पशु|बछड़|बकरी|थन|थनैला|पेट[\s-]*वेट|pet[\s-]*vet|सीएफसी|cfc|अफारा|जेर|ब्याने|गाभिन|हीट\s*में|जायफल.*चेहरे|चेहरे.*जायफल|ई-बुक|ebook|book|किताब|पीडीएफ|pdf|लिपिड|कोलेस्ट्रॉल\s*\d|cbc|hb\s*\d)/i.test(raw)) return false;

    const condition = detectHealthCondition(q);
    if (!condition) return false;

    const asksStopMedsTwist = /(?:गोली|दवा).*(?:बंद\s*कर|छोड़\s*दूं)|(?:बंद\s*कर|छोड़\s*दूं).*(?:गोली|दवा)/i.test(raw);
    const wantsSpecificProductOrCatalog = !asksStopMedsTwist && /(?:नेचुरामोर|naturamore|लाइफ\s*स्टाइल|जॉइंट\s*केयर|न्यूट्री\s*हार्ट|पेन\s*(?:जेल|क्रीम)|ईज़ी\s*डिटॉक्स|प्री-?मील|मेन्स\s*वेलनेस|विमेन|किड्स|क्लियर|कीमत|mrp|rate|price|डाइट\s*चार्ट)/i.test(raw);
    if (wantsSpecificProductOrCatalog) return false;

    const isIllnessAsk = asksStopMedsTwist || /(?:रहता\s*है|रहती\s*है|रहा\s*है|रही\s*है|हो\s*गया|हो\s*गई|की\s*समस्या|परेशान|तबीयत|लक्षण|मरीज|पापा|मम्मी|माता|पिता|पत्नी|pantni|patni|wife|पति|बच्चे|बेटी|बेटा|इलाज|दवा|सलाह|उपाय|बता\s*रहे|सूजन|फैटी\s*लिवर|चलने\s*में\s*दिक्कत|बढ़\s*गया|भारीपन|दिक्कत|तकलीफ|banti\s*h|ho\s*gyi|ko\s+(?:sugar|शुगर|bp|बीपी|dard|दर्द|gas|गैस|kabz|कब्ज)\s+h(?:ai)?|kya\s*khaye|bimari|upay|मुझे\s*.*(?:दर्द|शुगर|बीपी|गैस|कब्ज|थायरॉयड|लिवर|बुखार))/i.test(raw);
    if (!isIllnessAsk) return false;

    pendingFlow = {
      type: 'health_enrich_report',
      condition,
      reportText: '',
      medsText: asksStopMedsTwist ? 'डॉक्टर की चल रही दवा (बंद बिल्कुल न करें)' : '',
      originalQuery: raw
    };

    return renderFinalHealthAdvisory(pendingFlow, !asksStopMedsTwist);
  }

  // =========================================================================
  // 4. AGRICULTURE FLOW: ANSWER FIRST, THEN ASK PHOTO FOR EVEN BETTER ACCURACY!
  // =========================================================================
  function handleAgriPhotoPromptFlow(cleanQ, rawQ) {
    const raw = (rawQ || '').trim();

    const hasSpecificDetail = /(?:स्टिमरिच|stimrich|शेत|shet|बायो-?99|bio-?99|रैप|लार्विसाइड|एंटीवायरल|मिक्स\s*रूट|npk|प्रो[\s-]*स्टिमरिच|pro[\s-]*stimrich|नेट्सर्फ|netsurf|प्रोडक्ट|product|दवा|एस्टीमेट|कैलेंडर|चार्ट|डोज|मात्रा|कीमत|mrp|बीज|कल्ले|सिंचाई|इल्ली|माहू|कुकड़ा|झुलसा|उकठा|फफूंद|दीमक|सफेद\s*मक्खी|एकड़|हेक्टेयर|खाद|गोबर|तरबूज|योजना|खरपतवारनाशक|त्वचा|बच्चे\s*को\s*बुखार)/i.test(raw);
    if (hasSpecificDetail) return false;

    const isVagueCropProblem = /(?:फसल|पौध[ाे]|खेती|खेत|fasal|poudh[ae]|khet|मिट्टी|jamin).*(?:खराब|kharab|दिक्कत|dikkat|समस्या|samasya|samsya|रोग\s*लग|बीमार|सूख|sukh|मुरझा|murjha|रुक|ruk|छोटे|सख्त|tight|पीली|pili|कमजोर|kamjor|जान\s*नहीं|jaan\s*nhi|फोटो\s*देखकर|सलाह|kya\s*karu)/i.test(raw);
    if (!isVagueCropProblem) return false;

    const doLine = `पौधे की ग्रोथ के लिए स्टिमरिच + बायो-99 स्प्रे और ज़मीन के स्वास्थ्य के लिए शेत दें`;
    const doseLine = `स्टिमरिच 30ml + बायो-99 5ml प्रति 15L पंप | शेत 1L/एकड़ सिंचाई से`;
    const safetyLine = `यदि पत्तियों पर फफूंद/धब्बे हों तो रैप-अप 30ml केवल बायो-99 (5ml) के साथ अलग स्प्रे करें।`;
    const waUrl = buildWhatsAppShareUrl('फसल समस्या — प्राथमिक जैविक सलाह', doLine, doseLine, safetyLine);

    renderBox(
      '🌾 फसल समस्या — प्राथमिक जैविक सलाह (फोटो भेजकर और सटीक जांच कराएं)',
      makeQuickSummaryBlock(doLine, doseLine, safetyLine) +
      `🌱 **1. तुरंत करने योग्य सुरक्षित बायोफिट उपाय:**\n` +
      `• **पौधे की ग्रोथ व हरापन हेतु:** **बायोफिट स्टिमरिच (30ml) + बायो-99 (5ml)** प्रति 15 लीटर पंप का स्प्रे करें।\n` +
      `• **ज़मीन व जड़ों के स्वास्थ्य हेतु:** **बायोफिट शेत (SHET 1 लीटर/एकड़)** सिंचाई/ड्रिप या खाद के साथ दें।\n` +
      `• **कीट/इल्ली दिखने पर:** **बायोफिट लार्विसाइड 30ml + बायो-99 5ml** शाम 4 बजे बाद स्प्रे करें।\n\n` +
      `📸 **और भी 100% पक्की व सटीक दवा जानने के लिए (अगला कदम):**\n` +
      `• कृपया नीचे **📷 कैमरे बटन** से अपने पौधे या पत्ती की साफ़ फोटो भेजें और बताएं कि **फसल का नाम, कितने दिन की है व कितने एकड़** है!`,
      [
        { text: '📲 साफ़ पर्ची WhatsApp पर भेजें', url: waUrl, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
        { text: '🧮 1 एकड़ स्मार्ट एस्टीमेट', query: '1 एकड़ फसल में ग्रोथ और पैदावार के लिए स्मार्ट एस्टीमेट बताओ' },
        { text: '⛅ आज स्प्रे करें या नहीं?', query: 'क्या मैं आज स्प्रे कर सकता हूँ?' }
      ],
      'agri',
      'agri_answer_first_with_photo_ask'
    );
    return true;
  }

  // =========================================================================
  // 5. WARM HUMAN-LIKE FAMILY & GENERAL CHITCHAT (NO HEAVY MENU DUMP)
  // =========================================================================
  function handleWarmHumanChitchat(cleanQ, rawQ) {
    const q = (cleanQ || '').toLowerCase().trim();
    const isThanks = /(?:धन्यवाद|शुक्रिया|thank\s*you|thanks|dhanyawad|dhanyavad|shukriya|bahut\s*badhiya\s*jankari)/i.test(q);
    if (isThanks && !/(?:कीमत|कैसे|बनाएं|डोज)/i.test(q)) {
      const id = getUserIdentity();
      renderBox(
        `🙏 आपका स्वागत है, ${id.name} जी!`,
        `धन्यवाद! 🙏 मुझे बहुत खुशी हुई कि जानकारी आपके काम आई।\n\nमैं **आरोग्यम सखी AI** खेती, मौसम, पशुपालन और स्वास्थ्य से जुड़े हर सवाल में 24×7 आपकी मदद के लिए यहाँ हूँ। बताइए, आगे किस विषय में सहायता करूँ?`,
        [
          { text: '⛅ आज का मौसम व स्प्रे', query: 'आज का मौसम कैसा रहेगा' },
          { text: '🌾 फसल रोग व बायोफिट', query: 'फसलों का संपूर्ण स्प्रे कैलेंडर' }
        ],
        'casual',
        'warm_thanks_closing'
      );
      return true;
    }
    const isFamilyOrWarm = /(?:घर\s*(?:परिवार|में\s*सब)|परिवार\s*कैसा|ghar\s*parivar|बाल\s*बच्चे|मम्मी\s*पापा|माता\s*पिता|हाल\s*चाल|कैसे\s*हो(?!त[ाी])|कैसी\s*हो|क्या\s*हाल\s*है|सब\s*ठीक|sab\s*theek|sab\s*badhiya|(?:hello|hi|namaste|ram\s*ram)\s*sakhi|\bkaise\s*ho\b(?!ta)|चाय\s*पानी)/i.test(q);
    if (!isFamilyOrWarm) return false;

    const id = getUserIdentity();
    const loc = getSavedLocation();
    const locPart = loc ? ` (${loc})` : '';
    const lastHealthNote = healthSession.condition ? `\n\nपिछली बार **${healthSession.condition}** पर बात हुई थी — अब कैसी तबीयत है?` : '';

    renderBox(
      `🌸 नमस्ते / राम-राम ${id.name} जी!`,
      `नमस्ते जी! 🙏 मैं बिल्कुल ठीक और आपकी सेवा में खुश हूँ! 😊\n\nआशा है आपके घर-परिवार में माता-पिता, बच्चे और सभी लोग स्वस्थ व प्रसन्न होंगे${locPart}। बताइए, आज खेत-खलिहान में क्या काम चल रहा है या परिवार में किसी की सेहत के बारे में पूछना है?${lastHealthNote}`,
      [
        { text: '⛅ आज मौसम व स्प्रे सलाह', query: 'क्या मैं आज स्प्रे कर सकता हूँ?' },
        { text: '🩺 परिवार की सेहत पूछें', query: 'स्वास्थ्य निदान' }
      ],
      'casual',
      'warm_human_chitchat'
    );
    return true;
  }

  // =========================================================================
  // MASTER ROUTER & PRE-NLP DETECTOR
  // =========================================================================
  function shouldHandle(cleanQ, rawQ) {
    if (pendingFlow) return true;
    const raw = (rawQ || '').trim();
    const q = (cleanQ || '').toLowerCase();
    const both = (q + ' ' + raw.toLowerCase()).trim();
    if (!both) return false;

    if (/(?:बीज\s*उपचार|बीज\s*संस्कार|beej\s*upchar|beej\s*shodh?an|beej\s*shoshan|seed\s*treatment|बीज\s*शोधन|बीज.*भिगो|(?:छांव|धूप)\s*में\s*सुख|कितनी\s*गहराई|गहराई\s*(?:पर|में)\s*बो|गहराई\s*क्या|sowing\s*depth|seed\s*depth)/i.test(both)) return true;

    const hasDiseasePest = /(?:इल्ली|सुंडी|माहू|चेपा|कुकड़ा|वायरस|फफूंद|रतुआ|झुलसा|उकठा|खरपतवारनाशक)/.test(q);
    const isCompat = /(?:रैप[\s-]*अप|wrap[\s-]*up|wrapup|शेत|shet|स्टिमरिच|stimrich|बायो[\s-]*99|bio[\s-]*99|bio99)/i.test(q) &&
      /(?:साथ\s*में|sath\s*me|ek\s*sath|एक\s*साथ|मिला\s*सक|mila\s*sak|मिला\s*कर|mila\s*kar|मिक्स|mix)/i.test(q);
    if (!hasDiseasePest && !isCompat && (
      /(?:मौसम|mousam|mausam|weather|तापमान|बारिश|barish)/i.test(q) ||
      /(?:पंचांग|panchang|चंद्रमा|मुहूर्त|चौघड़िया).*(?:स्प्रे|फसल|मौसम|खेती)/i.test(q) ||
      (/(?:स्प्रे|छिड़काव|छिड़क(?:ना|ने|ूं|े|\s*सकत)?|spray|chhid(?:ak|kav))/i.test(q) && /(?:आज|aaj|कर\s*सकत|kar\s*sakt|करूं|karu|कब|समय|अभी|abhi|दोपहर|शाम|सुबह|हवा|hawa|सुरक्षित|surakshit|tez|तेज)/i.test(q)) ||
      (/(?:दवाई|दवा).*(?:हवा|tez|तेज)/i.test(q))
    )) return true;

    if (/(?:शुगर|sugar|मधुमेह|बीपी|दर्द).*(?:नहीं\s*है|nahi\s*hai|mat\s*bata|मत\s*बता)|बार[\s-]*बार.*(?:दवा|क्यों\s*बता|ky[oa]\s*bata)/i.test(raw)) return true;

    const isAnimalOrOtherExcluded = /(?:गाय|भैंस|पशु|बछड़|बकरी|थन|थनैला|पेट[\s-]*वेट|pet[\s-]*vet|सीएफसी|cfc|अफारा|जेर|ब्याने|गाभिन|हीट\s*में|जायफल.*चेहरे|चेहरे.*जायफल|ई-बुक|ebook|book|किताब|पीडीएफ|pdf|लिपिड|कोलेस्ट्रॉल\s*\d|cbc|hb\s*\d)/i.test(raw);
    if (!isAnimalOrOtherExcluded && !isEmergencyHealth(q) && detectHealthCondition(q)) {
      const asksStopMedsTwist = /(?:गोली|दवा).*(?:बंद\s*कर|छोड़\s*दूं)|(?:बंद\s*कर|छोड़\s*दूं).*(?:गोली|दवा)/i.test(raw);
      const wantsSpecificProductOrCatalog = !asksStopMedsTwist && /(?:नेचुरामोर|naturamore|लाइफ\s*स्टाइल|जॉइंट\s*केयर|न्यूट्री\s*हार्ट|पेन\s*(?:जेल|क्रीम)|ईज़ी\s*डिटॉक्स|प्री-?मील|मेन्स\s*वेलनेस|विमेन|किड्स|क्लियर|कीमत|mrp|rate|price|डाइट\s*चार्ट)/i.test(raw);
      const isIllnessAsk = asksStopMedsTwist || /(?:रहता\s*है|रहती\s*है|रहा\s*है|रही\s*है|हो\s*गया|हो\s*गई|की\s*समस्या|परेशान|तबीयत|लक्षण|मरीज|पापा|मम्मी|माता|पिता|पत्नी|pantni|patni|wife|पति|बच्चे|बेटी|बेटा|इलाज|दवा|सलाह|उपाय|बता\s*रहे|सूजन|फैटी\s*लिवर|चलने\s*में\s*दिक्कत|बढ़\s*गया|भारीपन|दिक्कत|तकलीफ|banti\s*h|ho\s*gyi|ko\s+(?:sugar|शुगर|bp|बीपी|dard|दर्द|gas|गैस|kabz|कब्ज)\s+h(?:ai)?|kya\s*khaye|bimari|upay|मुझे\s*.*(?:दर्द|शुगर|बीपी|गैस|कब्ज|थायरॉयड|लिवर|बुखार))/i.test(raw);
      if (!wantsSpecificProductOrCatalog && isIllnessAsk) return true;
    }

    const hasAgriDetail = /(?:स्टिमरिच|stimrich|शेत|shet|बायो-?99|bio-?99|रैप|लार्विसाइड|एंटीवायरल|मिक्स\s*रूट|npk|प्रो[\s-]*स्टिमरिच|pro[\s-]*stimrich|नेट्सर्फ|netsurf|प्रोडक्ट|product|दवा|एस्टीमेट|कैलेंडर|चार्ट|डोज|मात्रा|कीमत|mrp|बीज|कल्ले|सिंचाई|इल्ली|माहू|कुकड़ा|झुलसा|उकठा|फफूंद|दीमक|सफेद\s*मक्खी|एकड़|हेक्टेयर|खाद|गोबर|तरबूज|योजना|खरपतवारनाशक|त्वचा|बच्चे\s*को\s*बुखार)/i.test(raw);
    if (!hasAgriDetail && /(?:फसल|पौध[ाे]|खेती|खेत|fasal|poudh[ae]|khet|मिट्टी|jamin).*(?:खराब|kharab|दिक्कत|dikkat|समस्या|samasya|samsya|रोग\s*लग|बीमार|सूख|sukh|मुरझा|murjha|रुक|ruk|छोटे|सख्त|tight|पीली|pili|कमजोर|kamjor|जान\s*नहीं|jaan\s*nhi|फोटो\s*देखकर|सलाह|kya\s*karu)/i.test(raw)) return true;

    if (/(?:धन्यवाद|शुक्रिया|thank\s*you|thanks|dhanyawad|dhanyavad|shukriya|bahut\s*badhiya\s*jankari|घर\s*(?:परिवार|में\s*सब)|परिवार\s*कैसा|ghar\s*parivar|बाल\s*बच्चे|मम्मी\s*पापा|माता\s*पिता|हाल\s*चाल|कैसे\s*हो(?!त[ाी])|कैसी\s*हो|क्या\s*हाल\s*है|सब\s*ठीक|sab\s*theek|sab\s*badhiya|(?:hello|hi|namaste|ram\s*ram)\s*sakhi|\bkaise\s*ho\b(?!ta)|चाय\s*पानी)/i.test(q.trim())) return true;

    return false;
  }

  function handleQuery(cleanQ, rawQ) {
    if (!rawQ && !cleanQ) return false;
    if (handleSeedTreatmentAndDepth(cleanQ, rawQ)) return true;
    if (handleSmartWeatherPanchangSpray(cleanQ, rawQ)) return true;
    if (handleHealthConsultationFlow(cleanQ, rawQ)) return true;
    if (handleAgriPhotoPromptFlow(cleanQ, rawQ)) return true;
    if (handleWarmHumanChitchat(cleanQ, rawQ)) return true;
    return false;
  }

  Flow.handleQuery = handleQuery;
  Flow.shouldHandle = shouldHandle;
  Flow.hasPendingFlow = () => !!pendingFlow;
  Flow.getHealthSession = () => healthSession;
  Flow.getSavedLocation = getSavedLocation;
  Flow.clearPending = () => { pendingFlow = null; };
  Flow.setHealthReportFromVision = (summary) => {
    if (pendingFlow && (pendingFlow.type === 'health_enrich_report' || pendingFlow.type === 'health_report')) {
      pendingFlow.reportText = String(summary || '').slice(0, 180);
      pendingFlow.type = 'health_enrich_meds';
    } else {
      healthSession.reportText = String(summary || '').slice(0, 180);
      healthSession.updatedAt = Date.now();
    }
  };

  window.SakhiConsultationFlow = Flow;
})(window);
