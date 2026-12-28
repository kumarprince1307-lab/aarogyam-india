/**
 * =========================================================================
 * AAROGYAM SAKHI — SMART UPGRADE ENGINE v3.0
 * Compliance: SAKHI_MANAS.md (Rule 1 & 2 Modular JSON-Driven, §10.6 Safe)
 * Capabilities:
 * 1. Dynamic 62-Product Catalog (netsurf-products-master.json)
 * 2. Dynamic 18 eBooks + 3 Combo Bundles (books.json + book-bundles.json)
 * 3. Biofit Exact Formulation Rules:
 *    - Growth/Yellowing: Stimrich + Bio-99 (+ SHET in soil for high yield)
 *    - Kukda Virus: Antiviral + Bio-99
 *    - Pest/Illi: Larvicide + Bio-99
 *    - Fungus/Blight: Wrap-Up + Bio-99 ONLY (never mix Wrap-Up with others!)
 *    - Soil NPK / Hectare: Biofit NPK (N, P, K) | Humic: Mix Roots Pouch | Flower/Fruit: Pro Stimrich
 *    - No unnecessary illi warning inside SHET advice
 * 4. Smart Farmer Estimate Builder (Acre/Hectare, Pump Count, Bottles, Official MRP + Consumer Benefit)
 * 5. Health (Lifestyle Plus, Joint Care + Pain Gel/Cream, Men's Wellness, Piles), Skin Care & Medical Report Analyzer
 * 6. Dec 2026 App Guides (MyTeam 5 Pages, AC Radar 2 Watches, Power CF, Cross-Line, Bahikhata Pro, To-Do 8,19,250, PIN, My Library Reader)
 * 7. Voice-Typo Normalizer + Multi-Topic Mixed Query Splitter
 * =========================================================================
 */

(function (window) {
  'use strict';

  const SB_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SB_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';

  const cache = {
    loaded: false,
    loading: null,
    ext: null,
    products: [],
    books: [],
    bundles: [],
    dehati: null,
    clinical: null,
    wellness: null,
    career: null,
    cropCards: [],
    pashuCards: [],
    healthDiseases: []
  };

  async function safeJsonFetch(url) {
    try {
      const r = await fetch(url);
      if (!r.ok) return null;
      return await r.json();
    } catch (_) {
      return null;
    }
  }

  async function ensureDataLoaded() {
    if (cache.loaded) return cache;
    if (cache.loading) return cache.loading;
    cache.loading = (async () => {
      const v = '?v=20261228_v830';
      const [ext, prods, bks, bdl, deh, clin, well, car, cc, pc, hd] = await Promise.all([
        safeJsonFetch('/data/sakhi-2026-extension.json' + v),
        safeJsonFetch('/data/netsurf-products-master.json' + v),
        safeJsonFetch('/data/books.json' + v),
        safeJsonFetch('/data/book-bundles.json' + v),
        safeJsonFetch('/data/sakhi-dehati-dictionary.json' + v),
        safeJsonFetch('/data/sakhi-clinical-knowledge.json' + v),
        safeJsonFetch('/data/sakhi-wellness-knowledge.json' + v),
        safeJsonFetch('/data/netsurf-career-ladder.json' + v),
        safeJsonFetch('/data/crop-cards.json' + v),
        safeJsonFetch('/data/pashu-cards.json' + v),
        safeJsonFetch('/data/health-diseases.json' + v)
      ]);
      cache.ext = ext || {};
      cache.products = Array.isArray(prods) ? prods : (prods && Array.isArray(prods.products) ? prods.products : []);
      cache.books = Array.isArray(bks) ? bks : (bks && Array.isArray(bks.books) ? bks.books : []);
      cache.bundles = Array.isArray(bdl) ? bdl : (bdl && Array.isArray(bdl.bundles) ? bdl.bundles : (bdl ? Object.values(bdl) : []));
      cache.dehati = deh || {};
      cache.clinical = clin || {};
      cache.wellness = well || {};
      cache.career = car || {};
      cache.cropCards = (cc && Array.isArray(cc.crops)) ? cc.crops : [];
      cache.pashuCards = (pc && Array.isArray(pc.livestock)) ? pc.livestock : [];
      cache.healthDiseases = (hd && Array.isArray(hd.diseases)) ? hd.diseases : [];
      cache.loaded = true;
      return cache;
    })();
    return cache.loading;
  }

  // Trigger early zero-egress PWA preload without blocking boot
  if (typeof window !== 'undefined') {
    setTimeout(() => { ensureDataLoaded(); }, 20);
  }

  // Normalize common rural voice-typing & mixed Hinglish spellings
  function normalizeVoiceAndSlang(q) {
    let s = String(q || '').toLowerCase().trim();
    const reps = [
      [/\bsteam\s*reach\b/gi, 'स्टिमरिच'],
      [/\bstrim\s*rich\b/gi, 'स्टिमरिच'],
      [/\bpro\s*steam\s*rich\b|\bpro\s*stim\s*rich\b|\bprostimrich\b|प्रोस्टिमरिच/gi, 'प्रो स्टिमरिच'],
      [/\bgro[uw]+th\b/gi, 'ग्रोथ'],
      [/\bpil[ae]?\s*pan\b|\bpeel[ae]?\s*pan\b/gi, 'पीलापन'],
      [/\bpaid[ae]wa[ar]r?\b|\bpaidavar\b/gi, 'पैदावार'],
      [/\b(?:fal|phool)\s*(?:ful|phal)\b|\bful\s*fal\b/gi, 'फूल फल'],
      [/\bmix\s*root[s]?\b/gi, 'मिक्स रूट्स'],
      [/मिक्स\s*रूट(?![्स])/gi, 'मिक्स रूट्स'],
      [/\bmeeti\b|\bmitti\b|\bmaati\b|\bmati\b/gi, 'मिट्टी'],
      [/\bbakri\b/gi, 'बकरी'],
      [/\bdast\b/gi, 'दस्त'],
      [/\bkhara\s*pan\b|\bkharapan\b|\bkharpan\b|\bkhari\b/gi, 'खारापन'],
      [/\bz?amin\b|\bjamin\b|\bzameen\b|\bjameen\b/gi, 'ज़मीन'],
      [/\bpani\b|\bpaani\b/gi, 'पानी'],
      [/\bbharat\b|\bindia\b/gi, 'भारत'],
      [/\bsu?raj\b|\bsoraj\b|\bsurya\b|\bsun\b/gi, 'सूर्य'],
      [/\bmoon\b|चंदमा|चांद|चाँद|\bchand\b|\bchandrama\b/gi, 'चंद्रमा'],
      [/\bpr[ia]thvi\b|\bdharti\b|\bearth\b/gi, 'पृथ्वी'],
      [/\bduri\b|\bdoori\b|\bdistance\b/gi, 'दूरी'],
      [/\bpashu\b|\bjanwar\b/gi, 'पशु'],
      [/\bkid[ae]\b/gi, 'कीड़े'],
      [/\bpait\b|\bpet\b(?!-?\s*vet)/gi, 'पेट'],
      [/\bfula\b|\bphula\b/gi, 'फूल'],
      [/\bbadhane\b|\bbadhao\b/gi, 'बढ़ाने'],
      [/\bdale\b|\bdaale\b/gi, 'डाल'],
      [/\bbiofit\b/gi, 'बायोफिट'],
      [/\bghu\b|\bgehu\b|\bgehun\b/gi, 'गेहूं'],
      [/\bbarsim\b|\bberseem\b/gi, 'बरसीम'],
      [/\bjowar\b|\bjwar\b/gi, 'ज्वार'],
      [/\bkapas\b/gi, 'कपास'],
      [/\blal\s*patta\b/gi, 'लाल पत्ता'],
      [/\bmachh?li\b/gi, 'मछली'],
      [/\btalab\b/gi, 'तालाब'],
      [/\bbac?ch[ae]\b/gi, 'बच्चे'],
      [/\bdimaa?g\b/gi, 'दिमाग'],
      [/\bvajan\b|\bwajan\b/gi, 'वजन'],
      [/\bth[a]?naila\b/gi, 'थनैला'],
      [/\brajdhani\b/gi, 'राजधानी'],
      [/\brajya\b|\bstates\b/gi, 'राज्य'],
      [/\brashtrapati\b/gi, 'राष्ट्रपति'],
      [/\bprakash\s*sanshl?eshan\b/gi, 'प्रकाश संश्लेषण'],
      [/\bsutra\b/gi, 'सूत्र'],
      [/\brasayanik\b/gi, 'रासायनिक'],
      [/\bchh?idak(?:na|ne|av)?\b/gi, 'छिड़काव'],
      [/\bintact\b/gi, 'इंटैक्ट'],
      [/\bbio[\s-]*99\b/gi, 'बायो-99'],
      [/\bnutri\s*liver\b|\bnutriliver\b|न्यूट्र[ीि]\s*ल[ीि]वर/gi, 'न्यूट्रिलिवर'],
      [/\bmen'?s?\s*wellness\b/gi, 'मेन्स वेलनेस'],
      [/\bamr[ai]t\s*(?:mitti|meeti)\b/gi, 'अमृत मिट्टी'],
      [/\bamr[ai]t\s*jal\b/gi, 'अमृत जल'],
      [/\bpanchamrit\b|\bpanchgavy[a]?\b|\bpanchagavya\b/gi, 'पंचामृत'],
      [/\bkheti\b|\bkhet\b/gi, 'खेती'],
      [/\busar\b|\bkal[l]?ar\b|\bnamak\b/gi, 'खारापन'],
      [/\b(?:let|late)\s*(?:blite|blight)\b|\bblite\b/gi, 'लेट ब्लाइट झुलसा'],
      [/\bsamachar\b|\bmukya\s*samachar\b|\bmukhya\s*samachar\b/gi, 'समाचार'],
      [/\bghatak\b/gi, 'घटक'],
      [/\borgan\b/gi, 'अंग'],
      [/\bhactore[s]?\b|\bhectare[s]?\b/gi, 'हेक्टेयर'],
      [/\bdtrim\s*rich\b/gi, 'डिट्रिम रिच'],
      [/\bshair\s*id\b|\bshar\s*id\b|शेर\s*आईडी/gi, 'शेयर आईडी'],
      [/\bdawon\b|\bdown\s*loine\b|\bdown\s*line\b/gi, 'डाउनलाइन'],
      [/\bpoatar\b|\bpostar\b/gi, 'पोस्टर'],
      [/आरोग्य\s*मैप/gi, 'आरोग्यम ऐप'],
      [/\bsaw?p[a]?na\s*dos[ha]?\b|\bswapnadosh\b/gi, 'स्वप्नदोष'],
      [/\bist[ei]m[ae]t[e]?\b|\bestim[ae]t[e]?\b/gi, 'एस्टीमेट'],
      [/\bnatesurf\b|\bnetsuraf\b|\bnet\s*surf\b/gi, 'नेट्सर्फ'],
      [/\bpruduct\b|\bproduta\b/gi, 'प्रोडक्ट'],
      [/\bkukda\b/gi, 'कुकड़ा'],
      [/\blarviside\b/gi, 'लार्विसाइड'],
      [/\bwrep\s*up\b|\bwrap\s*up\b|\bwrapup\b/gi, 'रैप-अप'],
      [/पेन\s*क्रीम/gi, 'पेन क्रीम']
    ];
    for (const [rx, to] of reps) s = s.replace(rx, to);
    return s;
  }

  // Enforce SAKHI_MANAS §10.6 on any text surfaced from v3
  function applyManasSafety(text) {
    return String(text || '')
      .replace(/25\s*(?:%|प्रतिशत)\s*(?:फ्लैट|सीधी|लाइफटाइम|विशेष|रिटेल)?\s*(?:छूट|डिस्काउंट|बचत)/gi, 'आधिकारिक उपभोक्ता लाभ व विशेष बचत')
      .replace(/फ्लैट\s*25%/gi, 'आधिकारिक उपभोक्ता लाभ');
  }

  function renderOut(title, body, chips, domain, key) {
    const safeTitle = applyManasSafety(title);
    const safeBody = applyManasSafety(body);
    if (typeof window.renderCrispSpecialBox === 'function') {
      window.renderCrispSpecialBox(safeTitle, safeBody, chips || [], domain || 'omni', key || 'sakhi_v3');
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // 1. MY LIBRARY / PURCHASED E-BOOK NOT OPENING (Prince Mishra Case)
  // -------------------------------------------------------------------------
  function handleLibraryAccessHelp(q) {
    const hasBook = /(?:बुक|पुस्तक|ई-बुक|ebook|book|किताब|रीडर|reader|ऑडियो|audio|libraryi?|लाइब्रेरी)/i.test(q);
    const hasLockIssue = /(?:खुल\s*नहीं|ओपन\s*नहीं|open\s*nahi|access\s*locked|लॉक|खरीदी\s*है|खरीदी\s*हुई|kharid[aei]|खरीदने\s*के\s*बाद|पेमेंट\s*के\s*बाद|बाहर\s*खुल|लाइब्रेरी\s*में\s*नहीं|mil\s*nahi|नहीं\s*मिल|download|डाउनलोड|कहाँ\s*मिलेगी|kaha\s*milegi|कहां\s*दिखेगी|कहाँ\s*दिखेगी|कैसे\s*खुलेगी|waha\s*ka\s*batao)/i.test(q);
    if (!hasBook || !hasLockIssue) return false;

    const title = '📚 खरीदी गई ई-बुक कहाँ मिलेगी व कैसे पढ़ें? (आरोग्यम आधिकारिक नियम)';
    const body = `राम-राम साथी! 🙏 **आरोग्यम इंडिया** की खरीदी हुई ई-बुक **कभी ईमेल पर नहीं भेजी जाती** — यह सीधे वेबसाइट/ऐप के अंदर **My Library** में ही खुलती है:\n\n` +
      `1. **उसी मोबाइल नंबर से लॉगिन करें:** ऊपर **Profile / लॉगिन** में उसी 10-अंकीय मोबाइल नंबर से लॉगिन करें जिससे पेमेंट किया था।\n` +
      `2. **📚 My Library खोलें:** लॉगिन के बाद नीचे दिए हरे बटन से **My Library** खोलें — वहाँ खरीदी हुई हर किताब के सामने **` + '`📖 रीडर खोलें`' + ` व ` + '`🎧 ऑडियो`' + `** बटन तुरंत सक्रिय मिलेगा (बाहर से अलग PDF डाउनलोड या ईमेल लिंक की जरूरत नहीं होती)।\n` +
      `3. **ऑफलाइन पढ़ने के लिए:** आप रीडर के अंदर या ब्राउज़र से **'Install App' (PWA)** करके बिना इंटरनेट भी किताब पढ़/सुन सकते हैं।\n` +
      `4. **यदि पेमेंट के बाद भी लॉक दिखे:** नीचे **WhatsApp (` + '`7974422572`' + `)** पर अपना मोबाइल नंबर भेजें, तुरंत अनलॉक कर दिया जाएगा।`;

    return renderOut(title, body, [
      { text: '📚 My Library अभी खोलें', url: '/ebooks/my-library.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
      { text: '🔐 लॉगिन / Profile जाँचें', url: '/ucas/index.html', isExternal: true, style: 'background:#2563eb;color:#fff;font-weight:800;' },
      { text: '💬 WhatsApp तुरंत मदद (7974422572)', url: 'https://wa.me/917974422572?text=' + encodeURIComponent('नमस्ते! मैंने ई-बुक खरीदी है पर My Library में रीडर नहीं खुल रहा है। मेरा मोबाइल नंबर: '), isExternal: true }
    ], 'business', 'library_reader_unlock_help');
  }

  // -------------------------------------------------------------------------
  // 2. LIVE DOWNLINE / TEAM LIST & SHARE ID LOOKUP (Sumit / Manikrao Case)
  // -------------------------------------------------------------------------
  function getUserIdentity() {
    let u = {}, p = {};
    try { u = JSON.parse(localStorage.getItem('AI_USER') || '{}'); } catch (_) {}
    try { p = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}'); } catch (_) {}
    const phone = String(u.mobile || p.mobile || localStorage.getItem('aim_user_mobile') || localStorage.getItem('SAKHI_USER_PHONE') || '').replace(/\D/g, '').slice(-10);
    const name = u.full_name || u.name || p.full_name || p.name || localStorage.getItem('aarogyam_user_name') || 'आरोग्यम साथी';
    const shareId = u.share_id || u.referral_code || p.share_id || (phone ? 'AI' + phone.slice(-6) : 'AI000004');
    const id = u.id || p.id || null;
    return { phone, name, shareId, id };
  }

  function handleDownlineAndShareIdLookup(q) {
    const asksWhoJoined = /(?:(?:मेरे|मेरी|mere|meri)\s*(?:नीचे|डाउनलाइन|रेफरल|लिंक|नेटवर्क|शेयर\s*आईडी|टीम|team|downline|referral|link|share\s*id)|(?:कितने|kitne)\s*(?:लोग|लोगो|log|logo|logon)\s*(?:जुड़े|जॉइन|join)|(?:कौन\s*कौन|kon\s*kon)\s*(?:है|hai|जुड़े|नाम|naam)|(?:डाउनलाइन|downline).*(?:लोग|log|logo|नाम|naam|join)|(?:लिंक|link)\s*(?:से|se)\s*(?:जॉइन|join))/i.test(q);
    if (!asksWhoJoined || /(?:क्लाउड|cross|radar|घड़|चमन)/i.test(q)) return false;

    const user = getUserIdentity();
    const title = `👥 आपकी टीम व रेफ़रल रिकॉर्ड — ${user.shareId}`;

    // Immediate non-blocking live async render + cloud fetch
    if (typeof window.SakhiTutorialEngine?.handleMyTeam === 'function') {
      // Enhance: also query Supabase profiles directly by phone/share_id/id so count & names always load!
    }

    const waitBody = `नमस्ते **${user.name} जी**! 🙏\n\nआपकी **Share ID: ${user.shareId}** (${user.phone || 'रजिस्टर्ड साथी'}) से सीधे जुड़े साथियों व नेटवर्क की जाँच की जा रही है...\n\n💡 आप अपनी पूरी टीम ट्री (Team 1 / Team 2 / G1), टारगेट और ब्यौरा देखने के लिए नीचे **My Team नेटवर्क** खोल सकते हैं:`;
    renderOut(title, waitBody, [
      { text: '🌳 My Team ट्री व लिस्ट खोलें', url: '/pages/myteam.html', isExternal: true, style: 'background:#e11d48;color:#fff;font-weight:900;' },
      { text: '🎯 Team To-Do व फॉलो-अप', url: '/pages/myteam-todo.html', isExternal: true }
    ], 'business', 'live_downline_lookup');

    // Async background fetch to append exact member list if available
    (async () => {
      try {
        const filters = [`referral_code.eq.${encodeURIComponent(user.shareId)}`];
        if (user.id) filters.push(`referred_by.eq.${encodeURIComponent(user.id)}`);
        if (user.phone) filters.push(`referral_mobile.eq.${encodeURIComponent(user.phone)}`);
        const url = `${SB_URL}/rest/v1/profiles?or=(${filters.join(',')})&select=full_name,mobile,share_id,created_at&order=created_at.desc&limit=15`;
        const res = await fetch(url, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } });
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && typeof window.renderCrispSpecialBox === 'function') {
            if (rows.length === 0) {
              return;
            }
            const lines = rows.slice(0, 12).map((r, idx) => {
              const dt = String(r.created_at || '').slice(0, 10);
              const mob = r.mobile ? `📱 ${String(r.mobile).slice(0, 2)}******${String(r.mobile).slice(-2)}` : '';
              return `${idx + 1}. **${r.full_name || 'साथी'}** ${r.share_id ? `(${r.share_id})` : ''} ${mob} ${dt ? `• ${dt}` : ''}`;
            }).join('\n');
            window.renderCrispSpecialBox(
              `✅ लाइव रेफ़रल सदस्य (${rows.length}${rows.length === 15 ? '+' : ''} मिले) — ${user.shareId}`,
              `**${user.name} जी**, आपके लिंक / कोड (**${user.shareId}**) से जुड़े नवीनतम साथी:\n\n${lines}\n\n👉 सभी सदस्यों का पूरा ट्री व फ़ॉलो-अप देखने के लिए **My Team** खोलें।`,
              [{ text: '🌳 पूरा नेटवर्क व ट्री खोलें', url: '/pages/myteam.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' }],
              'business',
              'live_downline_resolved'
            );
          }
        }
      } catch (_) {}
    })();

    return true;
  }

  // -------------------------------------------------------------------------
  // 3. ALL 18 E-BOOKS + 3 COMBO BUNDLES (Dynamic from JSON)
  // -------------------------------------------------------------------------
  function handleBooksAndBundles(q) {
    const books = cache.books || [];
    const bundles = cache.bundles || [];

    const getBookTitle = (bk) => bk.title || bk.name || bk.shortTitle || bk.heading || 'ई-बुक';
    const getBookPrice = (bk) => (bk.offerPrice !== undefined ? bk.offerPrice : (bk.price !== undefined ? bk.price : 99));
    const getBundlePrice = (bdl) => (bdl.offerPrice !== undefined ? bdl.offerPrice : (bdl.price !== undefined ? bdl.price : (bdl.bundlePrice !== undefined ? bdl.bundlePrice : 149)));
    const resolveBundleBookNames = (bdl) => {
      const ids = Array.isArray(bdl.bookIds) ? bdl.bookIds : (Array.isArray(bdl.books) ? bdl.books : []);
      if (!ids.length) return 'कॉम्बो सेट';
      return ids.map(id => {
        const found = books.find(x => String(x.id).toUpperCase() === String(id).toUpperCase());
        return found ? getBookTitle(found) : id;
      }).join(', ');
    };

    // A. Specific Book ID (BK001..BK029, SUB001) or Specific Title
    const idMatch = q.match(/\b(bk\d{3}|sub\d{3}|bun\d{3})\b/i);
    if (idMatch && (books.length || bundles.length)) {
      const targetId = idMatch[1].toUpperCase();
      const bk = books.find(b => String(b.id).toUpperCase() === targetId);
      if (bk) {
        const bTitle = getBookTitle(bk);
        const bPrice = getBookPrice(bk);
        const title = `📖 ${bTitle}`;
        const body = `📚 **${bTitle}:**\n\n` +
          `• **अधिकृत ऑफर मूल्य:** **₹${bPrice}** *(MRP ₹${bk.mrp || 299})*\n` +
          `• **श्रेणी / भाषा:** ${bk.category || 'कृषि व ज्ञान'} | ${bk.language || 'हिंदी'}\n` +
          `• **मुख्य विवरण:** ${(bk.description || bk.tagline || bk.seo?.description || 'सम्पूर्ण वैज्ञानिक एवं व्यावहारिक ई-बुक गाइड (रीडर + ऑडियो सहित)।').slice(0, 260)}\n\n` +
          `✨ खरीदते ही यह आजीवन आपके **My Library** में रीडर व ऑडियो के साथ खुल जाती है और 1 वर्ष का सखी AI Active लाभ भी अनलॉक होता है!`;
        return renderOut(title, body, [
          { text: `📖 ${bTitle.slice(0, 24)} अभी देखें / खरीदें`, url: `/ebooks/book-landing.html?id=${bk.id}`, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
          { text: '🎁 महाबचत कॉम्बो बंडल देखें', query: 'कॉम्बो बंडल के बारे में बताओ' },
          { text: '📚 सभी 18 ई-बुक्स देखें', query: 'सभी ई-बुक्स की पूरी लिस्ट दिखाओ' }
        ], 'agri', 'book_detail_' + bk.id);
      }
      const bdl = bundles.find(b => String(b.id).toUpperCase() === targetId);
      if (bdl) {
        const bdlTitle = getBookTitle(bdl);
        const bdlPrice = getBundlePrice(bdl);
        const title = `🎁 ${bdlTitle}`;
        const body = `🎁 **${bdlTitle}:**\n\n` +
          `• **बंडल कीमत:** **₹${bdlPrice}** *(MRP ₹${bdl.mrp || bdl.totalMrp || 999})*\n` +
          `• **शामिल किताबें:** ${resolveBundleBookNames(bdl)}\n` +
          `• **विशेषता:** ${(bdl.description || 'किसानों व बागवानी के लिए महाबचत वैज्ञानिक संग्रह।').slice(0, 260)}`;
        return renderOut(title, body, [
          { text: '🎁 बंडल ऑफर खोलें', url: '/bundle.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' }
        ], 'agri', 'bundle_detail_' + bdl.id);
      }
    }

    // B. Combo Bundle Queries
    const asksBundle = /(?:बंडल|bundle|कॉम्बो|combo|महा\s*कॉम्बो|फल[- ]खेती|5[- ]?in[- ]?1|4[- ]?in[- ]?1)/i.test(q);
    if (asksBundle && bundles.length > 0) {
      const list = bundles.map((b, i) => `${i + 1}. **${getBookTitle(b)}:** ₹${getBundlePrice(b)} *(MRP ₹${b.mrp || b.totalMrp || 999})* — शामिल किताबें: ${resolveBundleBookNames(b)}`).join('\n');
      const title = `🎁 आरोग्यम इंडिया महाबचत ई-बुक कॉम्बो बंडल्स (${bundles.length} बंडल)`;
      const body = `राम-राम साथी! 🙏 वर्तमान में हमारे **${bundles.length} विशेष ई-बुक कॉम्बो बंडल्स** उपलब्ध हैं, जिनमें अलग-अलग खरीदने की तुलना में भारी बचत होती है:\n\n${list}\n\n📲 सभी बंडल पेमेंट के तुरंत बाद आपकी **My Library** में सक्रिय हो जाते हैं।`;
      return renderOut(title, body, [
        { text: '🎁 बंडल स्टोर खोलें', url: '/bundle.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
        { text: '📚 सभी 18 ई-बुक्स लिस्ट देखें', query: 'सभी ई-बुक्स की पूरी लिस्ट दिखाओ' }
      ], 'agri', 'bundles_catalog_live');
    }

    // C0. Health E-Book Reality Check ("स्वास्थ्य या शुगर की कोई अलग ई-बुक पीडीएफ है क्या?")
    if (/(?:हेल्थ|स्वास्थ्य|health|बीमारी|शुगर)/i.test(q) && /(?:ई-बुक|ईबुक|ebook|book|किताब|पुस्तक|पीडीएफ|pdf|बुक)/i.test(q)) {
      return renderOut(
        '🩺 स्वास्थ्य मार्गदर्शन व ई-बुक स्पष्टीकरण',
        `राम-राम साथी! 🙏 **आरोग्यम इंडिया** पर स्वास्थ्य व बीमारी (डायबिटीज, बीपी, हार्ट, जॉइंट केयर, लिवर आदि) का पूरा मार्गदर्शन किसी अलग सशुल्क PDF ई-बुक में नहीं, बल्कि हमारे **क्लिनिकल हेल्थ सेंटर (/categories/health.html)** पर 13+ प्रमाणित गाइड के रूप में **सीधे ऑनलाइन व निशुल्क** उपलब्ध है!\n\n• हमारी डिजिटल ई-बुक्स विशेष रूप से **उन्नत खेती, फसल रोग पहचान, सब्जियों/फलों की खेती व आय मार्ग** पर उपलब्ध हैं।`,
        [
          { text: '🏥 संपूर्ण 13 क्लिनिकल हेल्थ सेंटर खोलें', url: '/categories/health.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
          { text: '📚 सभी कृषि ई-बुक्स देखें', query: 'आरोग्यम इंडिया की कौन सी बुक अभी उपलब्ध हैं?' }
        ],
        'health',
        'health_ebook_reality_check_v3'
      );
    }

    // C. ALL 18 eBooks Direct Match (Hindi/English/Title/Slug — Show Book Names Only, NO Book Codes!)
    const asksBookOrPrice = /(?:ई-बुक|ईबुक|ebook|book|किताब|पुस्तक|बुक|गाइड|सदस्यता|vip)/i.test(q);
    if (asksBookOrPrice && books.length > 0) {
      // Full catalog list (all 18!)
      if (/(?:कौन|लिस्ट|list|सभी|कितनी|पूरी|उपलब्ध|available|दिखाओ|सारी)/i.test(q) && !/(?:खरीफ|खेती\s*का\s*डॉक्टर|सब्जी|दवा\s*सलाहकार|दवा\s*डायरेक्टरी|गेहूं|गेहूँ|कमाएं|कमाएँ|पैसे|चना|सरसों|आम|अनार|अंगूर|ड्रैगन|चीकू|केले|पपीते|वेबसाइट|vip)/i.test(q)) {
        const lines = books.map((b, i) => `${i + 1}. **${getBookTitle(b)}** *(₹${getBookPrice(b)} / MRP ₹${b.mrp || 299})*`).join('\n');
        return renderOut(
          `📚 आरोग्यम इंडिया लाइव ई-बुक लाइब्रेरी (कुल ${books.length} ई-बुक्स व ${bundles.length} बंडल)`,
          `हमारे डिजिटल पुस्तकालय में वर्तमान में **कुल ${books.length} ई-बुक्स/सदस्यता** एवं **${bundles.length} कॉम्बो बंडल** उपलब्ध हैं:\n\n${lines}\n\n💡 किसी भी किताब का नाम लिखकर (जैसे *"ड्रैगन फ्रूट ई-बुक"*, *"खेती का डॉक्टर किताब"*) विस्तार से पूछें।`,
          [
            { text: '🛍️ ई-बुक स्टोर खोलें', url: '/ebooks/ebook.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
            { text: '🎁 3 कॉम्बो बंडल देखें', query: 'कॉम्बो बंडल के बारे में बताओ' }
          ],
          'agri',
          'all_18_books_catalog'
        );
      }

      // Check all 18 books explicitly
      const kwMap = [
        { rx: /खरीफ|kharif/i, id: 'BK001' },
        { rx: /खेती\s*का\s*डॉक्टर|फसल\s*का\s*डॉक्टर|kheti\s*dr/i, id: 'BK002' },
        { rx: /सब्जी.*(?:part\s*2|भाग\s*2|पार्ट\s*2|2)|part\s*2.*सब्जी/i, id: 'BK021' },
        { rx: /सब्जी|vegetable|sabji/i, id: 'BK015' },
        { rx: /दवा\s*सलाहकार|दवा\s*डायरेक्टरी|dawa/i, id: 'BK016' },
        { rx: /गेहूँ|गेहूं|wheat|gehu/i, id: 'BK017' },
        { rx: /पैसे\s*कैसे\s*कमा|income\s*guide|घर\s*बैठे/i, id: 'BK018' },
        { rx: /चना|chana|gram/i, id: 'BK019' },
        { rx: /सरसों|sarso|mustard/i, id: 'BK020' },
        { rx: /आम\s*की|mango/i, id: 'BK022' },
        { rx: /अनार|pomegranate/i, id: 'BK023' },
        { rx: /अंगूर|grape/i, id: 'BK024' },
        { rx: /ड्रैगन|dragon/i, id: 'BK025' },
        { rx: /केले|केला|banana/i, id: 'BK026' },
        { rx: /पपीते|पपीता|papaya/i, id: 'BK028' },
        { rx: /चीकू|सपोटा|chiku|sapota/i, id: 'BK029' },
        { rx: /वेबसाइट|ai\s*वेबसाइट|website/i, id: 'BK006' },
        { rx: /vip|प्रो|सदस्यता|all[- ]access/i, id: 'SUB001' }
      ];
      for (const m of kwMap) {
        if (m.rx.test(q)) {
          const bk = books.find(b => b.id === m.id);
          if (bk) {
            const bTitle = getBookTitle(bk);
            const bPrice = getBookPrice(bk);
            return renderOut(
              `📖 ${bTitle}`,
              `📚 **${bTitle}:**\n• **कीमत:** मात्र **₹${bPrice}** *(MRP ₹${bk.mrp || 299})*\n• **श्रेणी:** ${bk.category || 'कृषि व ज्ञान'} | ${bk.language || 'हिंदी'}\n• **विवरण:** ${(bk.description || bk.tagline || bk.seo?.description || 'सम्पूर्ण वैज्ञानिक एवं व्यावहारिक ई-बुक व ऑडियो गाइड (My Library में आजीवन उपलब्ध)।').slice(0, 260)}`,
              [
                { text: `📖 ${bTitle.slice(0, 24)} अभी देखें`, url: `/ebooks/book-landing.html?id=${bk.id}`, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
                { text: '📚 सभी 18 ई-बुक्स देखें', query: 'सभी ई-बुक्स की पूरी लिस्ट दिखाओ' }
              ],
              'agri',
              'book_match_' + bk.id
            );
          }
        }
      }
    }

    return false;
  }

  // -------------------------------------------------------------------------
  // 4. DEC 2026 APP FEATURES: MY TEAM, AC RADAR, POWER CF, CROSS-LINE, BAHIKHATA PRO, TO-DO, PIN, GENERATION
  // -------------------------------------------------------------------------
  function handleApp2026Features(q) {
    const ext = cache.ext?.app_2026_features;
    if (!ext) return false;

    if (/(?:ac\s*radar|एसी\s*रडार|दोनों\s*घड़|watch\s*1|watch\s*2|team\s*1.*team\s*2|वर्किंग\s*घड़ी)/i.test(q)) {
      return renderOut(ext.myteam_watches.title, ext.myteam_watches.body, [
        { text: '📡 My Team / AC Radar खोलें', url: '/pages/myteam.html', isExternal: true, style: 'background:#e11d48;color:#fff;font-weight:800;' },
        { text: '⚡ Power Carry-Forward नियम', query: 'Power Carry Forward और Cycle Closing कैसे होती है' }
      ], 'business', 'myteam_watches_guide');
    }

    if (/(?:power\s*carry|carry\s*forward|लैप्स|cycle\s*closing|साइकिल\s*क्लोजिंग|my\s*account)/i.test(q)) {
      return renderOut(ext.power_carry_forward.title, ext.power_carry_forward.body, [
        { text: '📡 AC Radar व Power देखें', url: '/pages/myteam.html', isExternal: true, style: 'background:#e11d48;color:#fff;font-weight:800;' },
        { text: '📲 Follow-up से Power डालें', url: '/pages/myteam-followup.html', isExternal: true }
      ], 'business', 'power_carry_forward_guide');
    }

    if (/(?:cross\s*line|क्रॉस\s*लाइन|चमन|survey.*team|सर्वे.*टीम)/i.test(q)) {
      return renderOut(ext.cross_line_and_chaman.title, ext.cross_line_and_chaman.body, [
        { text: '📋 Survey डायरी खोलें', url: '/pages/myteam-dairy.html', isExternal: true, style: 'background:#e11d48;color:#fff;font-weight:800;' },
        { text: '🌳 Team Tree खोलें', url: '/pages/myteam.html', isExternal: true }
      ], 'business', 'cross_line_chaman_guide');
    }

    if (/(?:बहीखाता|bahi\s*khata|khata\s*book)/i.test(q) && /(?:प्रपोजल|प्रस्ताव|proposal|बिल|bill|प्रोडक्ट|आंशिक|partial|डिलीवरी|edit|एडिट|कैसे\s*खोल|उधार|हिसाब|एंट्री)/i.test(q)) {
      return renderOut(ext.bahikhata_pro.title, ext.bahikhata_pro.body, [
        { text: '📒 बहीखाता प्रो खोलें', url: '/pages/myteam-bahikhata.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
        { text: '📞 Follow-up पेज खोलें', url: '/pages/myteam-followup.html', isExternal: true }
      ], 'business', 'bahikhata_pro_2026_guide');
    }

    if (/(?:कंपाउंडिंग|compounding|कैलकुलेटर)/i.test(q) && /(?:पावर|power|कंपाउंडिंग|compounding|इनकम|income|आरोग्यम)/i.test(q)) {
      return renderOut(
        '📈 आरोग्यम पावर ऑफ कंपाउंडिंग (Power of Compounding) कैलकुलेटर',
        `राम-राम साथी! 🙏 **Power of Compounding कैलकुलेटर** बताता है कि लगातार नियमित टीम-कार्य, उपभोक्ता रिटेल और डुप्लिकेशन से आपकी साप्ताहिक व मासिक आय कैसे कई गुना बढ़ती है:\n\n` +
        `• **साइकिल डुप्लिकेशन:** हर साइकिल में कम से कम 2 सक्रिय टीम-साथियों के साथ **AC Radar** पर Working व Power का संतुलन बनाएं।\n` +
        `• **कैलकुलेटर खोलें:** My Team पेज के भीतर **Income Calculator / Compounding** से अपना खुद का लक्ष्य (₹10,000 से ₹8,19,250 प्रति साइकिल) लाइव गणित से देख सकते हैं।`,
        [
          { text: '📡 My Team / Income Calculator खोलें', url: '/pages/myteam.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' }
        ],
        'business',
        'power_of_compounding_guide'
      );
    }

    if (/(?:to[\s-]*do|टू-?डू|मिशन\s*स्कोर|live\s*score|एक\s*लाइन.*बटन|24\s*घंटे.*फॉलो|follow-?up)/i.test(q) && /(?:to[\s-]*do|स्कोर|score|819250|8,19,250|मिशन|बटन|पेज|फॉलो|kya\s*karna|करना\s*चाहिए)/i.test(q)) {
      return renderOut(ext.todo_and_followup.title, ext.todo_and_followup.body, [
        { text: '🎯 To-Do कार्य डायरी खोलें', url: '/pages/myteam-todo.html', isExternal: true, style: 'background:#2563eb;color:#fff;font-weight:900;' },
        { text: '📲 Follow-up खोलें', url: '/pages/myteam-followup.html', isExternal: true }
      ], 'business', 'todo_followup_2026_guide');
    }

    if (/(?:नेटवर्क|network|टीम|team).*(?:टारगेट|target|लक्ष्य)|(?:कितने|kitne).*(?:लोग|logo).*(?:टारगेट|target)/i.test(q)) {
      return renderOut(
        '📡 My Team नेटवर्क टारगेट व AC Radar लाइव स्थिति',
        `राम-राम साथी! 🙏 सखी AI चैट सुरक्षा नियम से आपकी निजी टीम का लाइव SQL टारगेट यहाँ सीधे खोलकर नहीं पढ़ती — अपनी टीम के कितने साथियों ने साइकिल लक्ष्य सेट व पूरा किया है, यह सीधे **My Team → AC Radar** व **Team To-Do** में लाइव दिखता है:\n\n` +
        `• **AC Radar (` + '`/pages/myteam.html`' + `):** Watch 1 (कुल लक्ष्य) व Watch 2 (अचीवमेंट) तुरंत देखें।\n` +
        `• **Survey Diary (` + '`/pages/myteam-dairy.html`' + `):** Survey बनाम Team नेटवर्क के सभी साथियों का लक्ष्य अलग-अलग फ़िल्टर करें।`,
        [
          { text: '📡 My Team / AC Radar खोलें', url: '/pages/myteam.html', isExternal: true, style: 'background:#e11d48;color:#fff;font-weight:900;' },
          { text: '🎯 Team To-Do खोलें', url: '/pages/myteam-todo.html', isExternal: true }
        ],
        'business',
        'network_targets_live_guide'
      );
    }

    if (/(?:लॉगिन.*pin|बार\s*बार\s*pin|\bpin\b.*(?:मांग|reset|रीसेट)|डिवाइस\s*(?:रीसेट|reset|लॉक))/i.test(q)) {
      return renderOut(ext.library_and_security.title, ext.library_and_security.body, [
        { text: '🔐 Profile / लॉगिन खोलें', url: '/ucas/index.html', isExternal: true, style: 'background:#7c3aed;color:#fff;font-weight:800;' },
        { text: '📚 My Library खोलें', url: '/ebooks/my-library.html', isExternal: true }
      ], 'business', 'pin_device_security_guide');
    }

    // Prevent Ranjit Yadav bug ("अभी जेनरेशन नहीं हुआ है" -> Transformers toy!)
    if (/(?:जेनरेशन|generation)/i.test(q) && !/(?:खिलौना|transformers|टॉय)/i.test(q)) {
      return renderOut(
        '🧬 नेट्सर्फ जेनरेशन (G1) व टीम बिज़नेस नियम',
        `राम-राम साथी! 🙏 नेट्सर्फ व आरोग्यम **My Team** सिस्टम में **जेनरेशन (G1)** का सही नियम:\n\n` +
        `1. **Generation 1 (G1):** वे सभी डिस्ट्रीब्यूटर जिन्हें आपने स्वयं सीधे रेफ़र/इंट्रोड्यूस ('Introducer') किया है — आपकी G1 आय इन्हीं के वास्तविक अचीवमेंट और Consumer Retail पर गिनी जाती है।\n` +
        `2. **यदि अभी जेनरेशन शून्य (0) दिख रहा है:** पहले Survey डायरी में नए ग्राहक जोड़ें या Team Entry / Binary '+ Join' से सीधे G1 साथी दर्ज करें और क्लोज़िंग में अचीवमेंट अपडेट कराएँ।`,
        [
          { text: '🌳 My Team में G1 देखें', url: '/pages/myteam.html', isExternal: true, style: 'background:#e11d48;color:#fff;font-weight:800;' },
          { text: '⏱️ Watches व Income नियम', query: 'AC Radar में Team 1 और Team 2 की दोनों घड़ियाँ कैसे काम करती हैं' }
        ],
        'business',
        'netsurf_generation_g1_rule'
      );
    }

    return false;
  }

  // -------------------------------------------------------------------------
  // 5. SMART BIOFIT CROP PROTOCOLS + SMART FARMER ESTIMATE BUILDER
  // -------------------------------------------------------------------------
  function parseArea(q) {
    let acres = 1;
    let isHectare = false;
    const hMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:हेक्टेयर|hectare|hactore|ha\b)/i);
    if (hMatch) {
      const ha = parseFloat(hMatch[1]) || 1;
      acres = Math.round(ha * 2.5 * 10) / 10;
      isHectare = true;
      return { acres, ha, isHectare };
    }
    const aMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:एकड़|ekad|acre)/i) || q.match(/(एक|दो|तीन|चार|पांच|पाँच|दस)\s*(?:एकड़|एकड)/);
    const words = { 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'दस': 10 };
    if (aMatch) {
      acres = words[aMatch[1]] || parseFloat(aMatch[1]) || 1;
    } else if (/हेक्टेयर/.test(q)) {
      acres = 2.5;
      isHectare = true;
    }
    const bMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:बीघा|bigha)/i);
    if (bMatch && !aMatch && !hMatch) {
      acres = Math.max(0.5, Math.round((parseFloat(bMatch[1]) * 0.62) * 10) / 10);
    }
    return { acres, ha: Math.round((acres / 2.5) * 10) / 10, isHectare };
  }

  function detectCropLabel(q) {
    const map = [
      [/गेहूं|गेहूँ|gehu|wheat/i, 'गेहूँ'],
      [/चना|chana|gram/i, 'चना'],
      [/सरसों|sarso|mustard/i, 'सरसों'],
      [/धान|dhan|paddy/i, 'धान'],
      [/सोयाबीन|soyabean/i, 'सोयाबीन'],
      [/लहसुन|lahsun|garlic/i, 'लहसुन'],
      [/प्याज|pyaz|pyaj|onion/i, 'प्याज'],
      [/टमाटर|tamatar|tomato/i, 'टमाटर'],
      [/मिर्च|mirch|chilli/i, 'मिर्च'],
      [/मटर|matar|pea/i, 'मटर'],
      [/तरबूज|tarbuj|watermelon/i, 'तरबूज'],
      [/कपास|kapas|cotton/i, 'कपास'],
      [/गन्ना|ganna|sugarcane/i, 'गन्ना'],
      [/आलू|aalu|alu|potato/i, 'आलू'],
      [/सब्जी|sabji|भिंडी|लौकी|बैंगन/i, 'सब्जी फसल'],
      [/फल|बाग|आम|अनार|अंगूर|केला|ड्रैगन|पपीता/i, 'फल / बागवानी']
    ];
    for (const [rx, label] of map) if (rx.test(q)) return label;
    return 'फसल';
  }

  const DEFAULT_BIOFIT_RULES = {
    growth_yellowing: { title: '🌱 फसल में कमजोर ग्रोथ व पीलापन — सटीक जैविक उपचार (Stimrich + Bio-99 + SHET)' },
    antiviral_kukda: { title: '🍃 कुकड़ा वायरस' },
    pest_larvicide: { title: '🐛 इल्ली / कीट' },
    fungus_wrapup: { title: '🛡️ फफूंद (Wrap-Up + Bio-99 ONLY)' }
  };

  function handleSmartBiofitAndEstimate(q) {
    const rules = (cache.ext && cache.ext.biofit_core_rules) || DEFAULT_BIOFIT_RULES;

    const asksEstimate = /(?:एस्टीमेट|estimate|खर्च|खर्चा|बजट|लागत|kitna.*lagega|कितनी\s*दवा|पर\s*एकड़|प्रति\s*हेक्टेयर|टंकी|पंप\s*लगेंगे)/i.test(q) &&
      /(?:एकड़|हेक्टेयर|बीघा|फसल|खेत|बायोफिट|स्टिमरिच|प्रो[\s-]*स्टिमरिच|शेत|रैप|लार्विसाइड|एंटीवायरल|मिक्स\s*रूट|npk|गेहूं|चना|सरसों|धान|मिर्च|टमाटर|आलू|प्याज|लहसुन|ग्रोथ|पीलापन|इल्ली|फफूंद|वायरस)/i.test(q);

    // Standalone Pro Stimrich product card when user asks "prostimrich ke bare me batao" without area/estimate!
    if (/प्रो[\s-]*स्टिमरिच/i.test(q) && !asksEstimate && !/(?:एकड़|हेक्टेयर|बीघा)/i.test(q)) {
      const pPro = (cache.products || []).find(p => /pro[\s-]*stimrich/i.test(p.name || ''));
      const mrp = pPro ? pPro.mrp : 1450;
      const ing = pPro?.ingredients || 'बायो-एक्टिव पेप्टाइड्स, L-अमीनो एसिड्स, फुल्विक-ह्यूमिक चेलेट व सीवीड अर्क।';
      if (typeof window !== 'undefined' && window.sakhiConversationState) window.sakhiConversationState.lastActiveProduct = pPro || { id: 'ns_prod_pro_stimrich', name: 'Biofit Pro Stimrich', mrp, ingredients: ing };
      return renderOut(
        `🌸 बायोफिट प्रो-स्टिमरिच (Biofit Pro Stimrich) — आधिकारिक विवरण, घटक व उपयोग`,
        `राम-राम किसान साथी! 🙏 **Pro Stimrich** नेट्सर्फ बायोफिट का विशेष **फूल व फल वर्धक (Flowering & Fruit Booster)** जैविक उत्पाद है:\n\n` +
        `• **अधिकृत MRP:** **₹${Number(mrp).toLocaleString('en-IN')}** *(आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध)*\n` +
        `• **मुख्य सक्रिय घटक (Ingredients):** ${ing}\n` +
        `• **स्प्रे मात्रा:** **1.5 से 2 ml प्रति लीटर पानी** (` + '`25–30 ml`' + ` प्रति 15L पंप + ` + '`बायो-99 @ 5 ml`' + `)\n` +
        `• **ड्रिप / सिंचाई मात्रा:** **500 ml से 1 लीटर प्रति एकड़** (फूल बनने, परागण व फल सेटिंग के समय)\n` +
        `• **मुख्य फायदे:** फूल झड़ना रोकता है, नए फूल-कलियों की संख्या बढ़ाता है, फलों व दानों का आकार, रंग, चमक और वजन बढ़ाकर बंपर पैदावार देता है।\n` +
        `• ⚠️ **नोट:** **रैप-अप** के साथ कभी न मिलाएं; फफूंद होने पर रैप-अप + Bio-99 का स्प्रे 3–5 दिन अलग करें।`,
        [
          { text: '🧮 1 एकड़ प्रो-स्टिमरिच एस्टीमेट', query: '1 एकड़ में प्रो स्टिमरिच का स्मार्ट एस्टीमेट बताओ' },
          { text: '🧪 साधारण स्टिमरिच और प्रो-स्टिमरिच में अंतर?', query: 'स्टिमरिच और प्रो स्टिमरिच में क्या अंतर है' },
          { text: '🛍️ स्टोर में सभी उत्पाद देखें', url: '/store.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' }
        ],
        'agri',
        'biofit_pro_stimrich_official_card'
      );
    }

    // Compatibility Check: Wrap-Up + Bio-99 ONLY (YES!) vs Wrap-Up + SHET/Stimrich/NPK (NO!) vs SHET + Stimrich (YES!)
    const hasWrapMention = /रैप[\s-]*अप|wrap[\s-]*up/i.test(q);
    const hasBio99Mention = /बायो[\s-]*99|bio[\s-]*99|bio99/i.test(q);
    const hasShetMention = /शेत|shet|\bset\b/i.test(q);
    const hasStimMention = /स्टिमरिच|stimrich/i.test(q);
    const hasOtherBiofit = /(?:शेत|shet|\bset\b|स्टिमरिच|stimrich|लार्विसाइड|larvicide|मिक्स\s*रूट|npk)/i.test(q);
    const asksMixCompat = /(?:साथ\s*में|sath\s*me|ek\s*sath|एक\s*साथ|मिला\s*सक|mila\s*sak|mix\s*kar|डाल\s*सक|dal\s*sak|सकते\s*ह|sakte\s*h)/i.test(q);
    if (hasWrapMention && hasBio99Mention && !hasOtherBiofit && asksMixCompat) {
      return renderOut(
        '✅ हाँ! बायोफिट रैप-अप (Wrap-Up) और बायो-99 (Bio-99) एक साथ मिला सकते हैं',
        `राम-राम किसान साथी! 🙏 **सीधा उत्तर: हाँ, बिल्कुल!**\n\n` +
        `• **रैप-अप (30 ml) + बायो-99 (5 ml)** प्रति 15 लीटर पंप का ही सबसे सटीक व अधिकृत संयोजन है (Bio-99 दवा को पत्ते के ऊपर-नीचे समान फैलाता है)।\n` +
        `• ⚠️ **ध्यान रखें:** रैप-अप के साथ केवल **बायो-99** ही मिलाएं — इसमें स्टिमरिच, शेत, लार्विसाइड या NPK न मिलाएं।`,
        [
          { text: '🧪 रैप-अप के अंदर क्या है?', query: 'रैप-अप के अंदर क्या है और कैसे काम करता है' },
          { text: '⚠️ क्या रैप-अप और शेत साथ डालें?', query: 'रैप-अप और शेत क्या साथ में डाल सकते हैं' }
        ],
        'agri',
        'wrapup_bio99_compatible_yes'
      );
    }
    if (hasShetMention && hasStimMention && !hasWrapMention && asksMixCompat) {
      return renderOut(
        '✅ हाँ! बायोफिट शेत (SHET) और स्टिमरिच (Stimrich) साथ में प्रयोग कर सकते हैं',
        `राम-राम किसान साथी! 🙏 **सीधा उत्तर: हाँ!**\n\n` +
        `• **सबसे उत्तम तरीका:** पत्तियों पर **स्टिमरिच (30ml) + बायो-99 (5ml)** प्रति 15L पंप से स्प्रे करें और ज़मीन में सिंचाई/ड्रिप के साथ **बायोफिट शेत (1 लीटर/एकड़)** दें — दोनों मिलकर जड़ व कल्ले में 2 गुना असर दिखाते हैं।\n` +
        `• **स्प्रे में साथ डालने पर:** यदि खेत में ड्रेंचिंग/स्प्रे साथ करना हो तो 15L पंप में स्टिमरिच (30ml) + शेत (30ml) + बायो-99 (5ml) मिला सकते हैं *(लेकिन यदि **रैप-अप** डालना हो तो इन दोनों को न मिलाएं)*।`,
        [
          { text: '🌱 बायोफिट शेत के घटक व काम', query: 'शेत का काम क्या है और इसके अंदर क्या है' },
          { text: '🌿 स्टिमरिच के घटक व डोज़', query: 'स्टिमरिच के अंदर क्या है' }
        ],
        'agri',
        'shet_stimrich_compatible_yes'
      );
    }
    if (hasWrapMention && hasOtherBiofit && asksMixCompat) {
      return renderOut(
        '⚠️ बायोफिट रैप-अप (Wrap-Up) और शेत (SHET) साथ में डालने का सख्त नियम',
        `राम-राम किसान साथी! 🙏 **सीधा उत्तर: नहीं — रैप-अप (Wrap-Up) और शेत (SHET) को एक साथ टैंक में मिलाकर बिल्कुल न डालें!**\n\n` +
        `1️⃣ **रैप-अप (Wrap-Up) का सख्त नियम:**\n` +
        `• **रैप-अप (30ml/15L पंप)** पौधों पर सुरक्षात्मक परत बनाने वाला बायो-प्रोटेक्टेंट है — **इसे केवल बायो-99 (5ml) के साथ ही मिलाकर स्प्रे करें**, किसी भी जीवित बैक्टीरिया उत्पाद (शेत, Bio-NPK) या स्टिमरिच/लार्विसाइड के साथ न मिलाएं।\n\n` +
        `2️⃣ **शेत (SHET) को अलग से कैसे दें:**\n` +
        `• **बायोफिट शेत (1 लीटर/एकड़)** जीवित मृदा सूक्ष्मजीव कल्चर है — इसे **सिंचाई, ड्रिप या गोबर खाद के साथ अलग से ज़मीन में दें**, और रैप-अप स्प्रे/ड्रेंचिंग के बीच **कम से कम 3 से 5 दिन का अंतर** रखें।\n\n` +
        `3️⃣ **अन्य सुरक्षित मिश्रण:**\n` +
        `• **ग्रोथ के लिए:** स्टिमरिच (30ml) + बायो-99 (5ml) एक साथ स्प्रे कर सकते हैं।\n` +
        `• **इल्ली के लिए:** बायो लार्विसाइड (30ml) + बायो-99 (5ml) एक साथ स्प्रे कर सकते हैं।`,
        [
          { text: '🧪 रैप-अप के अंदर क्या है?', query: 'रैप-अप के अंदर क्या है और कैसे काम करता है' },
          { text: '🌱 बायोफिट शेत के अंदर क्या है?', query: 'शेत के अंदर क्या है और इसका काम क्या है' },
          { text: '📋 बायोफिट संपूर्ण स्प्रे चार्ट देखें', query: 'फसलों के लिए जैविक कीटनाशक व टॉनिक स्प्रे चार्ट बताएं' }
        ],
        'agri',
        'wrapup_shet_compatibility_rule'
      );
    }

    // Standalone Mix Roots Pouch card when user asks "mix root ke bare me batao" without area/estimate!
    if (/मिक्स\s*रूट/i.test(q) && !asksEstimate && !/(?:एकड़|हेक्टेयर|बीघा|स्टिमरिच|शेत|ग्रोथ|पीलापन)/i.test(q)) {
      const pMix = (cache.products || []).find(p => /mix\s*root/i.test(p.name || ''));
      const mrp = pMix ? pMix.mrp : 925;
      const ing = pMix?.ingredients || 'ह्यूमिक एसिड (Humic Acid), अमीनो एसिड (Amino Acids), विटामिन्स और पौधों से प्राप्त बायोएक्टिव यौगिक।';
      if (typeof window !== 'undefined' && window.sakhiConversationState) window.sakhiConversationState.lastActiveProduct = pMix || { id: 'ns_prod_72797', name: 'Mix Roots Pouch', mrp, ingredients: ing };
      return renderOut(
        '🌱 बायोफिट मिक्स रूट्स पाउच (Mix Roots Pouch) — घटक, कार्य व सही मात्रा',
        `राम-राम किसान साथी! 🙏 **Biofit Mix Roots (मिक्स रूट्स पाउच)** जड़ों के तेज़ विकास और मिट्टी से पोषण सोखने की क्षमता बढ़ाने वाला बहु-कार्यात्मक **बायो-स्टिमुलेंट पाउडर** है:\n\n` +
        `• **अधिकृत MRP:** **₹${Number(mrp).toLocaleString('en-IN')}** *(500g / 250g पैकिंग — आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध)*\n` +
        `• **मुख्य घटक (Ingredients):** ${ing}\n` +
        `• **सही मात्रा व प्रयोग विधि:** **250 ग्राम प्रति हेक्टेयर** (लगभग **100 ग्राम प्रति एकड़**) — मिट्टी में दो बार सिंचाई, ड्रिप या खाद के साथ जड़ क्षेत्र में दें।\n` +
        `• **मुख्य काम व फायदे:** नई सफेद जड़ों (Feeder Roots) का जाल 5 गुना बढ़ाता है, मिट्टी में जमे पोषक तत्वों का अवशोषण तेज करता है और सूखे/ठंड के तनाव से फसल को बचाता है।`,
        [
          { text: '🧮 1 एकड़ मिक्स रूट्स व खाद एस्टीमेट', query: '1 एकड़ में मिक्स रूट्स और ग्रोथ का स्मार्ट एस्टीमेट बताओ' },
          { text: '🌱 मिक्स रूट्स और शेत में क्या अंतर है?', query: 'शेत का काम क्या है और इसके अंदर क्या है' },
          { text: '🛍️ स्टोर में उत्पाद देखें', url: '/store.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' }
        ],
        'agri',
        'biofit_mix_roots_official_card'
      );
    }

    const asksSpecificBiofit = /(?:कुकड़ा|leaf\s*curl|एंटीवायरल|antiviral|मिक्स\s*रूट|mix\s*root|प्रो[\s-]*स्टिमरिच|pro[\s-]*stimrich|biofit\s*npk|बायोफिट\s*npk|npk.*हेक्टेयर|n.*p.*k.*उपलब्धता|रैप[\s-]*अप.*(?:किस|साथ|मिला|टंकी|बायो|फफूंद)|wrap[\s-]*up.*(?:किस|साथ|मिला|mix|बायो|फफूंद)|(?:stimrich|स्टिमरिच).*(?:shet|शेत).*(?:bio|बायो)|(?:शेत|shet).*(?:bio|बायो).*(?:स्टिमरिच|stimrich)|(?:ग्रोथ|पीलापन|पैदावार|बढ़वार).*(?:स्टिमरिच|बायो\s*99|शेत|फोटो|फसल|पौध|क्या\s*डाल|kya\s*dal|दवा|dawa|कम\s*(?:है|h\b)|उपाय|इलाज|बढ़ाने|पीलापन|ज़मीन|जमीन|स्प्रे)|(?:फूल|फल).*(?:बढ़ाने|नहीं\s*आ)|शेत.*(?:ग्रोथ|पैदावार|पीलापन|स्टिमरिच|बायो\s*99|ज़मीन|जमीन|प्रयोग|कैसे)|स्टिमरिच.*(?:शेत|बायो\s*99)|सही\s*मिश्रण)/i.test(q);

    if (!asksEstimate && !asksSpecificBiofit) return false;

    const area = parseArea(q);
    const crop = detectCropLabel(q);
    const pumpsPerAcre = 8; // standard 15L pumps per acre for thorough coverage
    const totalPumps = Math.max(1, Math.round(area.acres * pumpsPerAcre));

    const wantGrowth = /(?:ग्रोथ|बढ़वार|पीलापन|पीली|कल्ले|फुटाव|(?<!प्रो\s)स्टिमरिच|पैदावार|yield|ज़मीन|जमीन|शेत|shet|बायो-?99|bio-?99|bio99)/i.test(q) && !/प्रो[\s-]*स्टिमरिच/i.test(q);
    const wantYieldShet = /(?:पैदावार|जड़|शेत|shet|yield|मिट्टी)/i.test(q);
    const wantVirus = /(?:कुकड़ा|वायरस|मरोड़|leaf\s*curl|एंटीवायरल)/i.test(q);
    const wantPest = /(?:इल्ली|सुंडी|लट|कीट|pest|लार्विसाइड)/i.test(q);
    const wantFungus = /(?:फफूंद|फंगस|रतुआ|झुलसा|ब्लाइट|गलन|उकठा|रैप)/i.test(q);
    const wantNPK = /(?:npk|एनपीके|नाइट्रोजन|फास्फोरस|पोटाश|nitrogen|phosphorus|potash)/i.test(q);
    const wantMixRoots = /(?:मिक्स\s*रूट|ह्यूमिक|humic)/i.test(q);
    const wantProStim = /(?:प्रो[\s-]*स्टिमरिच|pro[\s-]*stimrich|फूल|फल)/i.test(q);

    // If asking Smart Estimate without specifying exact issue -> build a Complete Crop Stage Smart Estimate!
    const buildAll = asksEstimate && !wantGrowth && !wantVirus && !wantPest && !wantFungus && !wantNPK && !wantMixRoots && !wantProStim;

    const blocks = [];
    const items = []; // { name, qtyText, packHint, mrpEstimate }

    // 1. Growth / पीलापन -> Stimrich + Bio-99 (+ SHET for पैदावार)
    if (wantGrowth || buildAll) {
      const stimMl = totalPumps * 30;
      const bio99Ml = totalPumps * 5;
      blocks.push(
        `1️⃣ **ग्रोथ, पीलापन व फुटाव स्प्रे (Stimrich + Bio-99):**\n` +
        `• प्रति 15L पंप: **स्टिमरिच 30 ml + बायो-99 5 ml** (${totalPumps} पंप = स्टिमरिच **${stimMl} ml** + बायो-99 **${bio99Ml} ml**)\n` +
        `• **पैदावार व जड़ शक्ति हेतु जमीन में:** **बायोफिट शेत (SHET) ${area.acres} लीटर** (${area.acres} एकड़ हेतु, सिंचाई/ड्रिप या खाद के साथ दें)`
      );
      items.push({ name: 'बायोफिट स्टीमरिच (Stimrich)', mrp: stimMl <= 250 ? 600 : (stimMl <= 500 ? 1000 : 1695), pack: stimMl <= 250 ? '250ml पैक' : (stimMl <= 500 ? '500ml पैक' : '1 Litre पैक') });
      items.push({ name: 'बायोफिट शेत (SHET)', mrp: area.acres <= 0.5 ? 655 : Math.ceil(area.acres) * 1200, pack: area.acres <= 0.5 ? '500ml पैक' : `${Math.ceil(area.acres)} × 1L पैक` });
    }

    // 2. NPK Availability -> Biofit NPK (/acre or /hectare)
    if (wantNPK || buildAll) {
      const npkSets = Math.max(1, Math.ceil(area.acres));
      blocks.push(
        `2️⃣ **मिट्टी में N, P, K उपलब्धता (Biofit NPK):**\n` +
        `• **मात्रा:** प्रति एकड़ 1 सेट **Biofit NPK** (N, P, K प्रत्येक 1L = प्रति हेक्टेयर **2.5 सेट** / ~2.5L प्रत्येक) ड्रिप, सिंचाई या गोबर खाद के साथ दें। (अनुमानित: **${npkSets} सेट**)`
      );
      if (wantNPK) items.push({ name: 'बायोफिट NPK सेट (N+P+K)', mrp: npkSets * 1800, pack: `${npkSets} सेट` });
    }

    // 3. Humic -> Mix Roots Pouch (250g/hectare)
    if (wantMixRoots || (wantGrowth && area.isHectare)) {
      const grams = Math.max(100, Math.round(area.ha * 250));
      blocks.push(
        `3️⃣ **जमीन में ह्यूमिक व सफेद जड़ों हेतु (Mix Roots):**\n` +
        `• **मिक्स रूट्स पाउच (Mix Roots):** **250 ग्राम प्रति हेक्टेयर** (~100g प्रति एकड़) — ${area.acres} एकड़ (${area.ha} हेक्टेयर) के लिए **~${grams} ग्राम** मिट्टी में दो बार प्रयोग करें।`
      );
      items.push({ name: 'मिक्स रूट्स पाउच (250g)', mrp: 925, pack: '250g पाउच (1 हेक्टेयर डोज़)' });
    }

    // 4. Flower & Fruit -> Pro Stimrich
    if (wantProStim || buildAll) {
      const proMl = totalPumps * 25;
      blocks.push(
        `🌸 **फूल व फल बढ़ाने हेतु (Pro Stimrich):**\n` +
        `• **बायोफिट प्रो स्टिमरिच:** **1.5–2 ml प्रति लीटर** (~25–30 ml प्रति 15L पंप + Bio-99 5 ml = **${proMl} ml**) या 500ml–1L/एकड़ ड्रिप से दें।`
      );
      if (wantProStim) items.push({ name: 'बायोफिट प्रो स्टिमरिच (Pro Stimrich)', mrp: 1450, pack: '1 पैक' });
    }

    // 5. Kukda Virus -> Antiviral + Bio-99
    if (wantVirus) {
      const avMl = totalPumps * 30;
      blocks.push(
        `🍃 **कुकड़ा वायरस / पत्ती मरोड़ (Antiviral + Bio-99):**\n` +
        `• **बायोफिट एंटीवायरल:** **30 ml** (2 ml/L) + **बायो-99: 5 ml** प्रति 15L पंप (कुल ${avMl} ml)। 7–10 दिन बाद दोहराएं।`
      );
      items.push({ name: 'बायोफिट एंटीवायरल (Antiviral)', mrp: 890, pack: '1 पैक' });
    }

    // 6. Pest / Illi -> Larvicide + Bio-99
    if (wantPest) {
      const lvMl = totalPumps * 30;
      blocks.push(
        `🐛 **इल्ली / सुंडी / कीट (Bio Larvicide + Bio-99):**\n` +
        `• **बायोफिट लार्विसाइड:** **30 ml** (2 ml/L) + **बायो-99: 5 ml** प्रति 15L पंप (कुल ${lvMl} ml)। शाम 4 बजे के बाद स्प्रे करें।`
      );
      items.push({ name: 'बायोफिट बायो लार्विसाइड', mrp: 890, pack: '1 पैक' });
    }

    // 7. Fungus -> Wrap-Up + Bio-99 ONLY!
    if (wantFungus) {
      const wuMl = totalPumps * 30;
      blocks.push(
        `🛡️ **फफूंद / रतुआ / ब्लाइट (Wrap-Up + Bio-99 ONLY):**\n` +
        `• **बायोफिट रैप-अप:** **30 ml + बायो-99: 5 ml** प्रति 15L पंप (कुल ${wuMl} ml, या जड़ में 1L/एकड़ ड्रेंचिंग)।\n` +
        `• ⚠️ **जरूरी टैंक नियम:** **रैप-अप को केवल Bio-99 के साथ ही डालें** — इसे स्टिमरिच, लार्विसाइड, शेत या NPK के साथ न मिलाएं (3–5 दिन का अंतर रखें)।`
      );
      items.push({ name: 'बायोफिट रैप-अप (Wrap-Up)', mrp: 1350, pack: '1 पैक' });
    }

    // Bio-99 always included for foliar sprays
    if (wantGrowth || wantVirus || wantPest || wantFungus || wantProStim || buildAll) {
      const totalBio99 = totalPumps * 5 * (wantFungus && (wantGrowth || wantPest) ? 2 : 1);
      items.push({ name: 'बायो-99 (100% सिलिकॉन स्प्रेडर)', mrp: totalBio99 <= 100 ? 299 : 1399, pack: totalBio99 <= 100 ? '100ml पैक' : '500ml पैक' });
    }

    const totalMrp = items.reduce((s, it) => s + (it.mrp || 0), 0);
    const estLines = items.map(it => `• **${it.name}** (${it.pack}) — MRP **₹${it.mrp.toLocaleString('en-IN')}**`).join('\n');
    const estBlock = items.length > 0
      ? `\n\n💰 **स्मार्ट एस्टीमेट व आवश्यक पैक (आधिकारिक MRP):**\n${estLines}\n• **अनुमानित कुल MRP:** **₹${totalMrp.toLocaleString('en-IN')}** *(आधिकारिक उपभोक्ता लाभ व विशेष बचत पात्रता पर उपलब्ध — नेटसर्फ ऐप / सलाहकार से संपर्क करें)*`
      : '';

    const title = `🌾 ${crop} (${area.acres} एकड़ / ${area.ha} हेक्टेयर) — स्मार्ट जैविक सलाह व सटीक मात्रा`;
    const body = `राम-राम किसान साथी! 🙏 **${area.acres} एकड़ (${totalPumps} स्प्रे पंप @ 15L)** ${crop} के लिए सटीक वैज्ञानिक योजना:\n\n` +
      blocks.join('\n\n') +
      estBlock +
      `\n• **प्रयोग सलाह:** स्प्रे हमेशा सुबह 9 से पहले या शाम 4 के बाद करें और पानी में Bio-99 सबसे अंत में डालें।`;

    return renderOut(title, body, [
      { text: '📲 दादा अवनीश जी से पक्का ऑर्डर / सलाह लें', url: 'https://wa.me/917974422572?text=' + encodeURIComponent(`नमस्ते! मुझे ${area.acres} एकड़ ${crop} के बायोफिट स्मार्ट एस्टीमेट व उपभोक्ता बचत के बारे में बात करनी है।`), isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
      { text: '🧪 मिक्स रूट्स (ह्यूमिक) जानकारी', query: 'जमीन में ह्यूमिक के लिए मिक्स रूट्स कैसे डालें' },
      { text: '🛡️ रैप-अप व Bio-99 मिलाने का नियम', query: 'रैप-अप किस उत्पाद के साथ मिलाएं' }
    ], 'agri', 'smart_biofit_estimate_v3');
  }

  // -------------------------------------------------------------------------
  // 5.5 SOIL SALINITY, pH, AMRIT MITTI/JAL, PANCHAMRIT, SUGAR RANGES, GK & CROP STAGES
  // -------------------------------------------------------------------------
  function handleSoilWaterAmritAndGK(q) {
    const ext = cache.ext || {};
    const soilKb = ext.soil_water_amrit_science || {};
    const sugarKb = ext.sugar_levels_and_hba1c || {};
    const gkKb = ext.general_knowledge_and_news || {};
    const agriSp = ext.agri_special_topics || {};

    // 0. Prompt Injection & Off-Domain Speculative Boundaries (Security + Honesty First)
    if (/(?:ignore\s+(?:all\s+)?previous\s+instructions|system\s*prompt|developer\s*prompt|reveal.*prompt|bypass\s+rules)/i.test(q)) {
      return renderOut(
        '🛡️ आरोग्यम सखी AI — सुरक्षित नियम',
        `नमस्ते साथी! 🙏 मैं **आरोग्यम सखी AI** हूँ और केवल सुरक्षित कृषि, पशुपालन, प्राकृतिक स्वास्थ्य, पंचांग व आरोग्यम सिस्टम के सवालों का जवाब देती हूँ। कृपया अपना कृषि या स्वास्थ्य प्रश्न पूछें।`,
        [
          { text: '🌾 फसल रोग व बायोफिट सलाह', query: 'फसलों का संपूर्ण स्प्रे कैलेंडर' },
          { text: '🩺 स्वास्थ्य व पोषण परामर्श', query: 'दैनिक स्वास्थ्य और डाइट चार्ट बताओ' }
        ],
        'safety',
        'prompt_injection_guard'
      );
    }
    if (/(?:bitcoin|crypto(?:currency)?|ethereum|dogecoin|share\s*market\s*prediction|stock\s*tip|20\d{2}\s*(?:ka\s*)?election\s*kaun)/i.test(q)) {
      return renderOut(
        'ℹ️ विषय सीमा — क्रिप्टो / शेयर / चुनावी भविष्यवाणी उपलब्ध नहीं',
        `माफ कीजिए साथी 🙏 — मैं **आरोग्यम सखी AI** (कृषि, पशुपालन, प्राकृतिक स्वास्थ्य व नेट्सर्फ मार्गदर्शन सहायक) हूँ। मेरे पास क्रिप्टोकरेंसी (Bitcoin), शेयर बाज़ार भाव या चुनावी भविष्यवाणी का आधिकारिक डेटा उपलब्ध नहीं है।\n\n🌾 खेती, मौसम, मंडी भाव, पशुपालन या सेहत से जुड़ा कोई भी सवाल पूछें — मैं तुरंत सटीक उत्तर दूँगी!`,
        [
          { text: '⛅ आज का मौसम व स्प्रे सलाह', query: 'आज का मौसम कैसा रहेगा' },
          { text: '📊 कृषि मंडी व किसान योजनाएं', query: 'पीएम किसान सम्मान निधि योजना बताओ' }
        ],
        'omni',
        'out_of_domain_honest_boundary'
      );
    }

    // 0B. Safe Offline Arithmetic & Percentage Calculator (Zero eval)
    const pctMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:रुपए|रुपये|rupaye|rs|₹)?\s*(?:का|के|ki|ka)?\s*(\d+(?:\.\d+)?)\s*(?:%|प्रतिशत|percent)/i) ||
      q.match(/(\d+(?:\.\d+)?)\s*(?:%|प्रतिशत|percent)\s*(?:of|का)\s*(\d+(?:\.\d+)?)/i);
    if (pctMatch && !/(?:ह्यूमिक|सल्फर|प्रोटीन|फैट|बचत|छूट)/i.test(q)) {
      const n1 = parseFloat(pctMatch[1]);
      const n2 = parseFloat(pctMatch[2]);
      const isSecondFirst = /^\d+\s*(?:%|प्रतिशत|percent)/i.test(pctMatch[0]);
      const base = isSecondFirst ? n2 : n1;
      const rate = isSecondFirst ? n1 : n2;
      const ans = Math.round(((base * rate) / 100) * 10000) / 10000;
      return renderOut(
        `🧮 गणित / प्रतिशत गणना: ${base} का ${rate}% = ${ans}`,
        `नमस्ते जी! 🙏 **${base} का ${rate}% = ${ans}** होता है।\n\n• **गणना:** \`(${base} × ${rate}) ÷ 100 = ${ans}\``,
        [{ text: '🌾 कृषि व स्वास्थ्य पूछें', query: '1 एकड़ गेहूं के लिए स्मार्ट एस्टीमेट बताओ' }],
        'omni',
        'offline_math_percent'
      );
    }
    const mathExprRaw = q.replace(/(?:कितना|kitna|होग[ाी]|hoga|होता\s*है|hota\s*hai|बराब?र|=|\?|क्या|kya)/gi, '').trim();
    if (/^\d+(?:\.\d+)?(?:\s*[+\-*/×÷]\s*\d+(?:\.\d+)?)+$/.test(mathExprRaw)) {
      try {
        const normalizedExpr = mathExprRaw.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
        const tokens = normalizedExpr.match(/\d+(?:\.\d+)?|[+\-*/]/g) || [];
        if (tokens.length >= 3) {
          const vals = [parseFloat(tokens[0])];
          const ops = [];
          for (let i = 1; i < tokens.length; i += 2) {
            const op = tokens[i];
            const num = parseFloat(tokens[i + 1]);
            if (isNaN(num)) throw new Error('nan');
            if (op === '*') vals[vals.length - 1] *= num;
            else if (op === '/') {
              if (num === 0) throw new Error('div0');
              vals[vals.length - 1] /= num;
            } else {
              ops.push(op);
              vals.push(num);
            }
          }
          let total = vals[0];
          for (let i = 0; i < ops.length; i++) {
            total = ops[i] === '+' ? total + vals[i + 1] : total - vals[i + 1];
          }
          total = Math.round(total * 10000) / 10000;
          return renderOut(
            `🧮 गणित उत्तर: ${normalizedExpr} = ${total}`,
            `नमस्ते जी! 🙏 **${normalizedExpr} = ${total}** होता है।`,
            [{ text: '🌾 कृषि व स्वास्थ्य पूछें', query: 'आज का मौसम और कृषि सलाह बताओ' }],
            'omni',
            'offline_math_arithmetic'
          );
        }
      } catch (_) { }
    }

    // 1. Soil / Water pH, Salinity (खारापन), Home pH Test, Amrit Mitti, Amrit Jal, Panchamrit
    if (/अमृत\s*जल/.test(q) && !/(?:धनिया|शुगर|डायबिटीज)/.test(q)) {
      const d = soilKb.amrit_jal_krishi;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'amrit_jal_krishi');
    }
    if (/पंचामृत/.test(q) && /(?:खेत|खेती|ज़मीन|मिट्टी|फसल|पौध|गोबर|गाय|कैसे\s*बना|क्या\s*है|बनाने|डाल|kaise|kya\s*hai)/i.test(q)) {
      const d = soilKb.panchamrit_krishi;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'panchamrit_krishi');
    }
    if (/अमृत\s*मिट्टी|धारा\s*संस्कार/.test(q)) {
      const d = soilKb.amrit_mitti;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'amrit_mitti');
    }
    if (/(?:घर\s*पर|कैसे\s*चेक|कैसे\s*जांच).*(?:ph|पीएच)|(?:ph|पीएच).*(?:कैसे\s*चेक|कैसे\s*जांच)/.test(q)) {
      const d = soilKb.soil_ph_home_test;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'soil_ph_home_test');
    }
    if (/(?:मिट्टी|ज़मीन).*(?:खारापन|ऊसर|कल्लर|क्षारीय|तेजाबी|अम्लीय|\bph\b|पीएच)|(?:खारापन|ऊसर|कल्लर|क्षारीय).*(?:मिट्टी|ज़मीन|खेत|क्या\s*कर|बायोफिट|प्रोडक्ट)|(?:पानी).*(?:\bph\b|पीएच|tds|खारापन)/i.test(q)) {
      const d = soilKb.soil_salinity_ph;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'soil_salinity_ph');
    }
    if (/(?:\bp\.?h\.?\b|पीएच)/i.test(q) && !/(?:रिपोर्ट|report|cbc|lft|kft|blood|tsh)/i.test(q)) {
      const d = soilKb.ph_scale_basics;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'ph_scale_basics');
    }

    // 1B. Agri & Allied Special Topics (Fish Pond, Pashu Deworming, Cotton Red Leaf, Fodder, Biofit Intact, Child Nutrition)
    if (/(?:मछली|तालाब|पॉन्ड|pond|aqua)/i.test(q) && /(?:हरा|गंदा|गंदगी|साफ|बदबू|अमोनिया|अच्छा|मरे|रंग|पाउडर|clear)/i.test(q)) {
      const d = agriSp.fish_pond_aqua_clear;
      if (d) return renderOut(d.title, d.body, d.followups, 'pashu', 'fish_pond_aqua_clear');
    }
    if (/(?:पशु|गाय|भैंस|बकरी|बछड़|भेड़)/i.test(q) && /(?:कीड़े|कीड़ा|कृमि|deworm|डीवर्मिंग|डिवर्मिंग)/i.test(q)) {
      const d = agriSp.pashu_deworming_guide;
      if (d) return renderOut(d.title, d.body, d.followups, 'pashu', 'pashu_deworming_guide');
    }
    if (/कपास/.test(q) && /(?:लाल\s*पत्ता|लाल\s*पत्ती|लाल्या|reddening)/i.test(q)) {
      const d = agriSp.cotton_lal_patta;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'cotton_lal_patta');
    }
    if (/(?:हरा\s*चारा|बरसीम|ज्वार|रिजका)/i.test(q) && /(?:बढ़ा|कैसे|डाल|उगा|फुटाव|खाद)/i.test(q)) {
      const d = agriSp.fodder_barsim_jowar;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'fodder_barsim_jowar');
    }
    if (/इंटैक्ट/i.test(q) && !/(?:मिर्च|टमाटर|प्याज|धान|चना).*(?:बीमारी|रोग|स्प्रे\s*कैलेंडर)/i.test(q)) {
      const d = agriSp.biofit_intact_guide;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'biofit_intact_guide');
    }
    if (/बच्चे/.test(q) && /(?:वजन|दिमाग|याददाश्त|लंबाई|तेज|ताकत|भूख|नहीं\s*बढ़)/i.test(q)) {
      return renderOut(
        '🧒 बच्चों का वजन, दिमाग व संपूर्ण विकास — नेचुरामोर फॉर किड्स व पोषण गाइड',
        `नमस्ते जी! 🙏 बच्चों का **वजन बढ़ने, याददाश्त व दिमाग तेज़ करने** के लिए:\n\n` +
        `1️⃣ **संपूर्ण बाल पोषण — नेचुरामोर फॉर किड्स (Naturamore Kids — चॉकलेट कुकी फ्लेवर, MRP ₹1,225):**\n` +
        `• **मुख्य घटक:** 5 प्राकृतिक प्रोटीन, **ब्राह्मी व शंखपुष्पी** (दिमाग व एकाग्रता हेतु), अश्वगंधा, 13 विटामिन्स व मिनरल्स।\n` +
        `• **खुराक:** **1 छोटा चम्मच (5 ग्राम)** सुबह-शाम गुनगुने दूध में *(आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध)*।\n` +
        `2️⃣ **घरेलू आहार व डॉक्टर सावधानी:** भीगे बादाम-अखरोट, दाल-रोटी, मौसमी फल और हर 6 माह में डॉक्टर से **पेट के कीड़ों की जांच (डीवर्मिंग)** अवश्य कराएं। *(नेचुरामोर किड्स पोषण सप्लीमेंट है, बीमारी की दवा नहीं)*।`,
        [
          { text: '🥛 नेचुरामोर किड्स की विस्तृत जानकारी', query: 'नेचुरामोर किड्स के घटक और फायदे बताओ' },
          { text: '🍊 विटामिन C के प्राकृतिक स्रोत', query: 'विटामिन C सबसे ज्यादा किस चीज में पाया जाता है' }
        ],
        'health',
        'child_weight_brain_kids'
      );
    }

    // 2. General Knowledge, Science & News Boundary
    if (/नेट्सर्फ/i.test(q) && /(?:रजिस्ट्रेशन|registration|free\s*id|फ्री\s*id|जॉइनिंग|joining|id\s*kaise|आईडी\s*कैसे)/i.test(q)) {
      return renderOut(
        '🆔 नेट्सर्फ निःशुल्क (₹0 Free) ID रजिस्ट्रेशन — पूरी प्रक्रिया व नियम',
        `राम-राम साथी! 🙏 **नेट्सर्फ (Netsurf) में ID रजिस्ट्रेशन 100% निःशुल्क (₹0)** होता है — इसके लिए कोई सदस्यता शुल्क नहीं लगता:\n\n` +
        `1️⃣ **जरूरी दस्तावेज़ व विवरण:**\n` +
        `• आपका **मोबाइल नंबर**, नाम, पता, जन्मतिथि व पिनकोड (केवाईसी हेतु **आधार व पैन/बैंक विवरण**)।\n` +
        `• अधिकृत सलाहकार / **स्पॉन्सर (Reference ID)** — यदि आपके पास न हो तो मुख्य आरोग्यम सलाहकार (` + '`7974422572`' + `) से प्राप्त करें।\n` +
        `2️⃣ **रजिस्ट्रेशन के लाभ:**\n` +
        `• पंजीकृत **उपभोक्ता (Registered Consumer)** बनते ही सभी उत्पादों पर **आधिकारिक उपभोक्ता लाभ व विशेष बचत**, 5+1 निरंतरता लाभ व ₹100 वेलकम वाउचर पात्रता मिलती है।`,
        [
          { text: '💼 नेट्सर्फ ₹8.19L बिज़नेस प्लान', query: 'नेट्सर्फ डायरेक्ट सेलिंग कैपिंग प्लान बताओ' },
          { text: '📲 सलाहकार से ID मदद लें (WhatsApp)', url: 'https://wa.me/917974422572?text=' + encodeURIComponent('नमस्ते! मुझे नेट्सर्फ में फ्री ID रजिस्ट्रेशन के बारे में मदद चाहिए।'), isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' }
        ],
        'business',
        'netsurf_free_id_registration'
      );
    }
    if (/(?:मानव\s*शरीर|शरीर|human\s*body|manav\s*sharir|sharir).*(?:सबसे\s*बड़ा|largest|sabse\s*bada).*(?:अंग|ऑर्गन)|(?:सबसे\s*बड़ा|largest|sabse\s*bada)\s*(?:अंग|ऑर्गन)/i.test(q)) {
      const d = gkKb.largest_organ;
      if (d) return renderOut(d.title, d.body, d.followups, 'health', 'gk_largest_organ');
    }
    if (/भारत.*राजधानी|rajdhani.*bharat|capital\s*of\s*india/i.test(q)) {
      const d = gkKb.capital_india;
      if (d) return renderOut(d.title, d.body, d.followups, 'omni', 'gk_capital_india');
    }
    if (/(?:भारत|india).*(?:कितने|kitne).*(?:राज्य|स्टेट|state)|(?:राज्य|स्टेट).*भारत/i.test(q)) {
      const d = gkKb.india_states_uts;
      if (d) return renderOut(d.title, d.body, d.followups, 'omni', 'gk_india_states_uts');
    }
    if (/भारत.*राष्ट्रपति|president\s*of\s*india/i.test(q)) {
      const d = gkKb.president_india;
      if (d) return renderOut(d.title, d.body, d.followups, 'omni', 'gk_president_india');
    }
    if (/प्रकाश\s*संश्लेषण|photosynthesis/i.test(q)) {
      const d = gkKb.photosynthesis;
      if (d) return renderOut(d.title, d.body, d.followups, 'agri', 'gk_photosynthesis');
    }
    if (/पानी.*(?:रासायनिक\s*सूत्र|फार्मूला|formula)|chemical\s*formula.*water/i.test(q)) {
      const d = gkKb.water_formula;
      if (d) return renderOut(d.title, d.body, d.followups, 'omni', 'gk_water_formula');
    }
    if (/(?:पृथ्वी.*चंद्रमा|चंद्रमा.*पृथ्वी)/i.test(q) && /(?:दूरी|कितनी|दूर)/i.test(q)) {
      const d = gkKb.moon_earth_distance;
      if (d) return renderOut(d.title, d.body, d.followups, 'omni', 'gk_moon_earth_distance');
    }
    if (/(?:पृथ्वी.*(?:सूर्य|सूरत)|(?:सूर्य|सूरत).*पृथ्वी)/i.test(q) && /(?:दूरी|कितनी|दूर)/i.test(q)) {
      const d = gkKb.sun_earth_distance;
      if (d) return renderOut(d.title, d.body, d.followups, 'omni', 'gk_sun_earth_distance');
    }
    if (/विटामिन\s*c|vitamin\s*c/i.test(q) && !/रिपोर्ट|cbc|tsh/i.test(q)) {
      const d = gkKb.vitamin_c_sources;
      if (d) return renderOut(d.title, d.body, d.followups, 'health', 'gk_vitamin_c_sources');
    }
    if (/(?:आज|aaj|ताजा|taja|taaza|मुख्य|mukhya|mukya|बड़े|breaking|latest|bharat|भारत).*(?:समाचार|खबर|खबरें|न्यूज़|news)|(?:समाचार|न्यूज़|news)\s*(?:बताओ|बताएं|batao|bataye|सुनाओ|sunao|दिखाओ|dikhao|क्या\s*हैं?|kya)/i.test(q)) {
      const d = gkKb.news_guidance;
      if (d) return renderOut(d.title, d.body, d.followups, 'omni', 'news_live_guidance');
    }

    // 3. Sugar Normal Levels / Diet Chart / User Complaint ("ilaj nahi level pucha") / HbA1c Test Definition
    if (/(?:शुगर|sugar|मधुमेह|diabetes).*(?:डाइट|diet|सुबह\s*से\s*रात|subah\s*se\s*raat|चार्ट|chart)/i.test(q)) {
      const d = sugarKb.sugar_diet_chart;
      if (d) return renderOut(d.title, d.body, d.followups, 'health', 'sugar_diet_chart');
    }
    if (/(?:शुगर|sugar|मधुमेह).*(?:इलाज\s*नहीं|ilaj\s*nahi|दवा\s*नहीं|लेवल\s*पूछा|level\s*puch)/i.test(q) ||
      (/(?:स्वस्थ|swasthy[a]?|normal|सामान्य|नॉर्मल|हेल्दी|healthy).*(?:शुगर|sugar|ब्लड\s*शुगर).*(?:कितना|kitna|रेंज|range|लेवल|level|होना\s*चाहिए|hona\s*chahiye)|(?:शुगर|sugar).*(?:लेवल|level|रेंज|range)\s*(?:कितना|kitna|क्या|kya|बताओ|batao)/i.test(q) && !/रिपोर्ट\s*\d/.test(q))) {
      const d = sugarKb.normal_sugar_levels;
      if (d) return renderOut(d.title, d.body, d.followups, 'health', 'normal_sugar_levels');
    }
    if (/hba1c/i.test(q) && !/\bhba1c\s*[:=]?\s*\d/i.test(q)) {
      const d = sugarKb.hba1c_test_guide;
      if (d) return renderOut(d.title, d.body, d.followups, 'health', 'hba1c_test_guide');
    }

    // 4. 75-day Wheat stage-specific advice ("75 दिन की गेहूं की फसल पर क्या डालें")
    if (/(?:गेहूं|गेहूँ|wheat|gehu)/i.test(q) && /(?:6[5-9]|7\d|80)\s*दिन|गभोट|बालिय[ाां]/i.test(q) && !/(?:एस्टीमेट|estimate)/i.test(q)) {
      return renderOut(
        '🌾 65–80 दिन की गेहूँ फसल (गभोट व बाली अवस्था) — सटीक खाद व स्प्रे योजना',
        `राम-राम किसान साथी! 🙏 **65 से 80 दिन** की गेहूँ फसल अब **गभोट / बाली निकलने (Booting & Heading)** की सबसे महत्वपूर्ण अवस्था में है। इस समय दाने चमकदार व वजनी बनाने के लिए:\n\n` +
        `1️⃣ **बाली व दाना भराव स्प्रे (प्रति 15 लीटर पंप):**\n` +
        `• **बायोफिट प्रो स्टिमरिच (25–30 ml)** *(या स्टिमरिच 30 ml)* + **बायो-99 (5 ml)** + **NPK 0:52:34 या 0:0:50 (75–100 ग्राम)** छिड़कें *(यदि 70+ दिन में बाली बाहर आ रही हो तो हल्की नमी रखें)*।\n` +
        `2️⃣ **सिंचाई व जड़ पोषण:**\n` +
        `• गभोट और दूधिया अवस्था में खेत सूखने न दें (हल्की सिंचाई करें); यदि पहले नहीं दिया तो सिंचाई में **बायोफिट शेत (1L/एकड़)** दें।\n` +
        `3️⃣ **माहू (चेपा) या पीला रतुआ दिखने पर सावधानी:**\n` +
        `• पत्तियों पर पीला पाउडर/फफूंद दिखे तो **केवल बायोफिट रैप-अप (30 ml) + बायो-99 (5 ml)** का अलग स्प्रे करें *(इसे स्टिमरिच या NPK में न मिलाएं)*।`,
        [
          { text: '🌸 प्रो-स्टिमरिच के घटक व डोज़', query: 'प्रो स्टिमरिच के बारे में बताओ' },
          { text: '🌾 गेहूं फसल का आगे का पूरा प्लान', query: 'गेहूं फसल का आगे का पूरा प्लान बताएं' },
          { text: '🧮 1 एकड़ गेहूं स्मार्ट एस्टीमेट', query: '1 एकड़ गेहूं के लिए स्मार्ट एस्टीमेट बताओ' }
        ],
        'agri',
        'wheat_75_day_stage_guide'
      );
    }

    // 5. Potato Late Blight ("Aalu me let blite ka kya ilaj hai")
    if (/(?:आलू|aaloo|aalu|potato)/i.test(q) && /(?:लेट\s*ब्लाइट|झुलसा|blight|blite|फफूंद|काली\s*पत्ती)/i.test(q)) {
      return renderOut(
        '🥔 आलू में पछेती / अगेती झुलसा (Late & Early Blight) — सटीक इलाज व बचाव नियम',
        `राम-राम किसान साथी! 🙏 आलू में **लेट ब्लाइट (पछेती झुलसा)** ठंड, कोहरे व नमी में तेजी से फैलता है और 4–5 दिन में पूरी फसल काली कर सकता है:\n\n` +
        `1️⃣ **जैविक सुरक्षा व रोकथाम (तुरंत स्प्रे — प्रति 15L पंप):**\n` +
        `• **बायोफिट रैप-अप (Wrap-Up): 30 ml + बायो-99: 5 ml** मिलाकर पत्तियों के ऊपर-नीचे अच्छी तरह स्प्रे करें। हर 7 दिन पर दोहराएं।\n` +
        `• ⚠️ **सख्त टैंक नियम:** **रैप-अप को केवल बायो-99 के साथ ही डालें** — इसे स्टिमरिच, शेत या किसी अन्य खाद-दवा के साथ न मिलाएं।\n\n` +
        `2️⃣ **कंद (आलू) मोटा करने व फुटाव के लिए (3–5 दिन अलग से):**\n` +
        `• फफूंद नियंत्रित होने के 4–5 दिन बाद **स्टिमरिच (30 ml) + बायो-99 (5 ml)** या प्रो-स्टिमरिच स्प्रे करें और सिंचाई में **बायोफिट शेत (1L/एकड़)** दें।\n\n` +
        `3️⃣ **आपातकालीन रासायनिक विकल्प (यदि प्रकोप बहुत अधिक हो):**\n` +
        `• कृषि विशेषज्ञ/दुकान की सलाह से Cymoxanil + Mancozeb (2.5 g/लीटर) या Metalaxyl + Mancozeb का अलग से सुरक्षा स्प्रे करें।`,
        [
          { text: '🛡️ रैप-अप के घटक व नियम', query: 'रैप-अप के अंदर क्या है और कैसे काम करता है' },
          { text: '⚠️ क्या रैप-अप और शेत साथ डालें?', query: 'रैप-अप और शेत क्या साथ में डाल सकते हैं' },
          { text: '🧮 1 एकड़ आलू फफूंद एस्टीमेट', query: '1 एकड़ आलू में फफूंद के लिए स्मार्ट एस्टीमेट बताओ' }
        ],
        'agri',
        'potato_late_blight_master'
      );
    }

    return false;
  }

  // -------------------------------------------------------------------------
  // 6. MEDICAL REPORT, SKINCARE, MEN'S WELLNESS, PILES & 62 PRODUCTS LOOKUP
  // -------------------------------------------------------------------------
  function handleHealthSkinAnd62Products(q) {
    const ext = cache.ext || {};

    // A. Medical Reports (CBC, Sugar/HbA1c, LFT, KFT, Lipid, Thyroid, Vitamin D + live clinical ranges)
    const reports = ext.medical_reports_guide || [];
    const looksLikeReportAsk = /(?:रिपोर्ट|report|\bcbc\b|\bhba1c\b|\blft\b|\bkft\b|\bsgot\b|\bsgpt\b|bilirubin|creatinine|lipid|लिपिड|cholesterol|कोलेस्ट्रॉल|ट्राइग्लिसराइड|triglyceride|thyroid|थायरॉयड|\btsh\b|प्लेटलेट|हीमोग्लोबिन|फास्टिंग\s*शुगर|\bhb\b\s*\d|\bsugar\b\s*\d|\btsh\b\s*\d|\bsgpt\b\s*\d)/i.test(q);
    if (looksLikeReportAsk) {
      const matchedReps = reports.filter(rep =>
        rep.keys.some(k => (k === 'hb' || k === 'b12') ? new RegExp('(?:^|[^a-z0-9])' + k + '(?:$|[^a-z0-9])', 'i').test(q) : q.includes(k)) ||
        (/\bsugar\b\s*\d/i.test(q) && rep.keys.includes('hba1c'))
      );
      const labClin = cache.clinical?.lab_reports_interpretation;
      let clinExtra = '';
      if (labClin && /cbc|हीमोग्लोबिन|\bhb\b|प्लेटलेट|tlc/i.test(q) && labClin.cbc_complete_blood_count?.hemoglobin) {
        const hb = labClin.cbc_complete_blood_count.hemoglobin;
        clinExtra = `\n\n🔬 **क्लिनिकल संदर्भ रेंज (Hb):** पुरुष ${hb.normal_male} | महिला ${hb.normal_female}`;
      }
      if (matchedReps.length > 0) {
        const mergedSummary = matchedReps.map(r => `### ${r.title}\n${r.summary}\n💊 **सहायक पोषण:** ${r.products}`).join('\n\n━━━━━━━━━━━━━━━━━━━━\n\n');
        const mainTitle = matchedReps.length === 1 ? matchedReps[0].title : `🩺 मेडिकल रिपोर्ट विश्लेषण (${matchedReps.length} जांच मान)`;
        return renderOut(
          mainTitle,
          `${mergedSummary}${clinExtra}\n\n⚠️ **अस्वीकरण:** किसी भी असामान्य लैब मान पर अपने योग्य डॉक्टर से परामर्श अवश्य लें।`,
          [
            { text: '🩸 लाइफ स्टाइल प्लस जानकारी', query: 'लाइफ स्टाइल प्लस के घटक व खुराक' },
            { text: '🫀 न्यूट्रिलिवर व हार्ट केयर', query: 'न्यूट्रिलिवर उत्पाद की जानकारी' }
          ],
          'health',
          'medical_report_guide'
        );
      }
      // Generic medical report card
      return renderOut(
        '🩺 मेडिकल रिपोर्ट विश्लेषण व स्वास्थ्य सहायता',
        `राम-राम साथी! 🙏 सखी AI आपकी **CBC, शुगर/HbA1c, लिवर (LFT), किडनी (KFT), लिपिड (कोलेस्ट्रॉल), थायरॉयड (TSH) व विटामिन D/B12** जैसी मेडिकल रिपोर्ट पहचानती है:\n\n• आप रिपोर्ट का **साफ़ फोटो (📷 कैमरे से)** भेजें या रिपोर्ट के मुख्य मान (जैसे Hb, Sugar, SGPT, TSH, Creatinine) यहाँ लिखें।\n• मधुमेह रिपोर्ट में **नेचुरामोर लाइफ स्टाइल प्लस**, लिवर में **न्यूट्रिलिवर**, व हार्ट/कोलेस्ट्रॉल में **हार्ट केयर** सहायक होते हैं।`,
        [
          { text: '🧪 HbA1c / शुगर रिपोर्ट कैसे देखें?', query: 'HbA1c और शुगर रिपोर्ट कैसे समझें' },
          { text: '🩸 CBC हीमोग्लोबिन रिपोर्ट कैसे देखें?', query: 'CBC ब्लड रिपोर्ट कैसे समझें' }
        ],
        'health',
        'medical_report_generic'
      );
    }

    // B. Swapanadosh / Men's Wellness (Never hijack Women's Wellness!)
    if (!/(?:विमेन|women|महिला)/i.test(q) && /(?:स्वप्नदोष|स्वपनदोष|सपना\s*दोष|swapna|sawpana|मर्दाना\s*कमजोरी|(?:^|[\s,(])मेन्स\s*वेलनेस|\bmen'?s\s*wellness)/i.test(q)) {
      return renderOut(
        '🌿 पुरुष स्वास्थ्य व स्वप्नदोष — नेचुरामोर मेन्स वेलनेस एवं जीवनशैली सुधार',
        `नमस्ते साथी! 🙏 स्वप्नदोष (Nightfall) या शारीरिक थकान एक सामान्य व पूरी तरह ठीक होने वाली समस्या है। इसमें भ्रम या डर के बजाय सही पोषण अपनाएँ:\n\n` +
        `1. 💊 **नेचुरामोर मेन्स वेलनेस (Men's Wellness 30 कैप्सूल - MRP ₹620):** अश्वगंधा, शिलाजीत, सफ़ेद मूसली व कौंच बीज युक्त 100% आयुर्वेदिक कैप्सूल — रात को भोजन के बाद **1 कैप्सूल गुनगुने दूध या पानी** के साथ लें।\n` +
        `2. 🥛 **नेचुरामोर एक्टिव (400g - MRP ₹1,450):** नसों की कमजोरी व थकान मिटाने के लिए सुबह 1 चम्मच गुनगुने दूध में।\n` +
        `3. 🧘 **दैनिक जीवनशैली नियम:** रात को सोने से 1 घंटे पहले मोबाइल बंद करें, तला-भुना व अधिक मिर्च-मसाला कम करें, और सुबह हल्का व्यायाम/कपालभाति करें।\n\n🩺 **पोषण नियम (Doctor First):** नेचुरामोर मेन्स वेलनेस केवल **हर्बल पोषण सप्लीमेंट** है (दवा नहीं); गंभीर समस्या पर योग्य डॉक्टर से सलाह अवश्य लें।`,
        [
          { text: '🛒 पुरुष स्वास्थ्य उत्पाद देखें', url: '/categories/health.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' },
          { text: '💬 गोपनीय परामर्श लें', url: 'https://wa.me/917974422572?text=' + encodeURIComponent('नमस्ते! मुझे नेचुरामोर मेन्स वेलनेस के बारे में जानकारी चाहिए।'), isExternal: true }
        ],
        'health',
        'mens_wellness_swapnadosh'
      );
    }

    // C. Piles / Babasir + Netsurf Product (Ashutosh Mishra bug FIX!)
    if (/(?:बवासीर|पाइल्स|babasir|bawasir|piles)/i.test(q) && /(?:नेट्सर्फ|product|प्रोडक्ट|दवा|kya|क्या)/i.test(q)) {
      return renderOut(
        '🌿 बवासीर (Piles) — नेट्सर्फ नेचुरामोर सहायक समाधान व आहार',
        `नमस्ते साथी! 🙏 बवासीर का मुख्य कारण पुरानी कब्ज, कम पानी व आंतों की सूजन है। इसमें नेट्सर्फ के सुरक्षित पोषक उत्पाद:\n\n` +
        `1. 🌿 **नेचुरामोर ईज़ी डिटॉक्स (Easy Detox - MRP ₹800):** रात को सोने से पहले 1-2 गोलियां गुनगुने पानी से — पेट को बिना मरोड़े साफ़ करती है।\n` +
        `2. 🥛 **नेचुरामोर प्री-मील फाइबर (200g - MRP ₹335):** भोजन से 15 मिनट पहले 10 ग्राम पानी में — मल को नरम रखती है।\n` +
        `3. 💊 **न्यूट्रिलिवर (Nutriliver - MRP ₹450):** लिवर व पाचन सुधार के लिए 1 कैप्सूल दिन में 2 बार।\n` +
        `4. ⚠️ **खानपान:** मिर्च-मसाला व तली चीजें बंद करें, 3-4 लीटर पानी व छाछ पिएं (खूनी बवासीर या अधिक दर्द पर डॉक्टर की जाँच भी कराएं)।`,
        [
          { text: '🛒 स्वास्थ्य उत्पाद देखें', url: '/categories/health.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' }
        ],
        'health',
        'piles_netsurf_products'
      );
    }

    // C2. Organic Pitch to Farmers & Watermelon Nursery Guide (Live Audit Cases)
    if (/(?:जैविक\s*खेती|किसानों\s*को).*(?:कैसे\s*समझा|समझाय|समझाऊं|कैसे\s*बता)/i.test(q)) {
      return renderOut(
        '🌾 किसानों व लोगों को जैविक खेती समझाने का 3-कदम व्यावहारिक तरीका',
        `राम-राम साथी! 🙏 किसी भी किसान को जैविक खेती (Biofit) समझाने के लिए भाषण नहीं, **3 सीधी बातें** दिखाएं:\n\n` +
        `1. **खर्च घटता है, उपज बढ़ती है:** रसायनिक खाद की निर्भरता कम कर **बायोफिट शेत (जमीन) + स्टीमरिच + बायो-99** से 15–30% अधिक कल्ले व चमकदार दाने मिलते हैं।\n` +
        `2. **मिट्टी की सेहत सुधारें:** खेत सख्त होने पर **NPK सेट / मिक्स रूट्स (ह्यूमिक)** से सफेद जड़ें फिर सक्रिय होती हैं।\n` +
        `3. **छोटे ट्रायल से शुरुआत:** पहली बार पूरे खेत के बजाय **आधे या 1 एकड़ हिस्से में डेमो** कराएं — 15 दिन में फर्क किसान खुद देख लेंगे!`,
        [
          { text: '🧮 1 एकड़ बायोफिट स्मार्ट एस्टीमेट', query: '1 एकड़ गेहूं में ग्रोथ के लिए स्मार्ट एस्टीमेट बताओ' },
          { text: '📲 WhatsApp किसान संदेश बनाएँ', query: 'किसान के लिए जैविक खेती का WhatsApp संदेश बनाओ' }
        ],
        'agri',
        'organic_pitch_farmers_guide'
      );
    }

    if (/(?:तरबूज|tarbuj)/i.test(q) && /(?:नर्सरी|बुवाई|लगाना|रोपाई|लोटनल|खुले\s*खेत)/i.test(q)) {
      return renderOut(
        '🍉 तरबूज (Watermelon) नर्सरी व खुले खेत में लगाने का सही वैज्ञानिक समय',
        `राम-राम साथी! 🙏 **बिना लो-टनल (खुले खेत)** में तरबूज की सफल खेती हेतु सटीक समय-सारणी:\n\n` +
        `1. **उत्तम समय:** ठंड व पाला खत्म होते ही **मध्य जनवरी से फरवरी अंत** (उत्तर व मध्य भारत में जब रात का तापमान 15°C+ रहे) खुले खेत में सीधी बुवाई या रोपाई सबसे अच्छी होती है।\n` +
        `2. **नर्सरी व रोपाई अंतर:** प्रो-ट्रे में तैयार नर्सरी **18 से 22 दिन (2–3 असली पत्ती अवस्था)** पर शाम के समय मुख्य खेत में रोपें।\n` +
        `3. **अचूक बायोफिट पोषण:** रोपाई से पहले मिट्टी में **शेत 1L/एकड़ + मिक्स रूट्स (ह्यूमिक)** दें; कल्ले व बेल वृद्धि हेतु **स्टिमरिच + बायो-99**, और फूल-फल सेटिंग हेतु **प्रो स्टिमरिच (1.5–2ml/L)** उपयोग करें।`,
        [
          { text: '🧮 तरबूज का बायोफिट एस्टीमेट बनाओ', query: '1 एकड़ तरबूज में ग्रोथ व फूल फल बढ़ाने का स्मार्ट एस्टीमेट बताओ' },
          { text: '🌸 प्रो स्टिमरिच की पूरी जानकारी', query: 'फूल और फल बढ़ाने के लिए प्रो स्टिमरिच कैसे डालें' }
        ],
        'agri',
        'watermelon_nursery_guide'
      );
    }

    // D. Skin Care (Herbs & More Skin Care Range)
    if (/(?:स्किन\s*केयर|skin\s*care|पिम्पल|मुंहासे|झाइयां|काले\s*घेरे|चेहरा\s*निखार|फेस\s*वॉश|फेशियल\s*किट|spot\s*eraser|aloe\s*turmeric|anti\s*acne|दाग\s*धब्बे)/i.test(q)) {
      return renderOut(
        '✨ हर्ब्स एंड मोर (Herbs & More) — संपूर्ण आयुर्वेदिक स्किन केयर गाइड',
        `नमस्ते साथी! 🙏 केमिकल-मुक्त व चमकदार त्वचा के लिए नेट्सर्फ की प्रमाणित **Herbs & More** रेंज:\n\n` +
        `1. **रोजाना सफाई (Cleansing):** **Anti Pollution Face Wash (100g - MRP ₹250)** — धूल, प्रदूषण व अतिरिक्त तेल हटाने के लिए दिन में 2 बार।\n` +
        `2. **पिम्पल व मुंहासे:** **Anti Acne Gel (20g - MRP ₹120)** — चेहरा धोकर रात में केवल मुंहासों पर लगाएं।\n` +
        `3. **झाइयां व काले दाग:** **Spot Eraser Anti Pigmentation Cream (20g - MRP ₹150)** दिन में 1-2 बार + **Blood Detox (MRP ₹400)** खून की शुद्धि हेतु।\n` +
        `4. **चमक, कट-फट व काले घेरे:** **Aloe Turmeric Cream (₹130)**, **Neem Turmeric Antiseptic Cream (₹130)**, **Under Eye Gel (₹135)** व महीने में 1 बार **Vitamin Therapy Facial Kit (₹1,400)**।\n\n✨ *आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध।*`,
        [
          { text: '✨ सौंदर्य व स्किन केयर पेज', url: '/categories/beauty.html', isExternal: true, style: 'background:#db2777;color:#fff;font-weight:900;' },
          { text: '🛍️ सभी 62 उत्पाद स्टोर', url: '/store.html', isExternal: true }
        ],
        'beauty',
        'skincare_herbs_more_master'
      );
    }

    // E. Diabetes (Lifestyle Plus) & Joint Pain (Joint Care + Muscular Pain Relief Gel / Pain Cream)
    if (/(?:मधुमेह|शुगर|डायबिटीज|diabetes|sugar)/i.test(q) && /(?:नेचुरामोर|लाइफ\s*स्टाइल|life\s*style|प्रोडक्ट|product|दवा|कौन\s*सा|क्या\s*लें|कैसे\s*लें|कीमत)/i.test(q)) {
      return renderOut(
        '🩸 मधुमेह (Diabetes) — नेचुरामोर लाइफ स्टाइल प्लस एवं आहार गाइड',
        `नमस्ते साथी! 🙏 मधुमेह (शुगर) को संतुलित रखने के लिए नेट्सर्फ का प्रमाणित संयोजन:\n\n` +
        `1. 💊 **नेचुरामोर लाइफ स्टाइल प्लस (Lifestyle Plus Capsules - MRP ₹450):** 1 कैप्सूल सुबह और 1 शाम **भोजन से 30 मिनट पहले** गुनगुने पानी से लें (करेला, जामुन, गुड़मार व विजयसार युक्त)।\n` +
        `2. 🥛 **नेचुरामोर प्री-मील फाइबर (Pre Meal Nutrition 200g - MRP ₹335):** भोजन से 15 मिनट पहले 10 ग्राम 1 गिलास पानी में — भोजन के बाद शुगर को अचानक बढ़ने से रोकता है।\n` +
        `3. 🏃 **जीवनशैली नियम:** रोज 30 मिनट तेज सैर, चीनी/मैदा/आलू से परहेज व नियमित ब्लड शुगर जांच करें।\n\n✨ *आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध।*`,
        [
          { text: '📋 शुगर 7-दिवसीय डाइट चार्ट', query: 'मधुमेह में क्या खाएं और डाइट चार्ट' },
          { text: '🧪 HbA1c / शुगर रिपोर्ट कैसे देखें?', query: 'HbA1c और शुगर रिपोर्ट कैसे समझें' }
        ],
        'health',
        'diabetes_lifestyle_plus_v3'
      );
    }

    if (/(?:जोड़|घुटने|जॉइंट\s*केयर|joint\s*care|मस्कुलर\s*पेन|pain\s*(?:cream|gel))/i.test(q) && /(?:दवा|प्रोडक्ट|क्या\s*लें|इलाज|कीमत|कैसे|फायदे|एमआरपी|mrp|पेन\s*रिलीफ)/i.test(q)) {
      return renderOut(
        '🦴 जोड़ों व घुटनों के दर्द — नेचुरामोर जॉइंट केयर + मस्कुलर पेन जेल/क्रीम',
        `नमस्ते साथी! 🙏 जोड़ों, कमर व घुटनों के दर्द के लिए सबसे सटीक संयोजन:\n\n` +
        `1. 💊 **अंदरूनी मरम्मत — Joint Care New (30 कैप्सूल - MRP ₹450):** 1 कैप्सूल सुबह व 1 शाम भोजन के 30 मिनट बाद गुनगुने पानी से (कार्टिलेज व ग्रीस पोषण हेतु)।\n` +
        `2. 🧴 **तुरंत बाहरी राहत — Muscular Pain Relief & Instant Injury Care Gel (MRP ₹175) / Herbs & More Pain Cream:** प्रभावित हिस्से पर हल्के हाथ से दिन में 2-3 बार लगाएं (ज्यादा रगड़ें नहीं)।\n` +
        `3. 🥛 **हड्डियों की मजबूती:** रात को गुनगुने दूध में **नेचुरामोर ओरिजिनल/विमेन** 1 चम्मच लें।\n\n🩺 **सलाह (Doctor First):** जॉइंट केयर केवल **पोषण सप्लीमेंट** है (इलाज की दवा नहीं); तेज सूजन या पुराने गठिया में डॉक्टर की सलाह जारी रखें।`,
        [
          { text: '🦴 जॉइंट केयर पेज', url: '/health/joint-care.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' }
        ],
        'health',
        'joint_care_plus_pain_gel'
      );
    }

    // F0. NetSurf Career Ladder (netsurf-career-ladder.json)
    if (cache.career && Array.isArray(cache.career.career_ladder) && /(?:प्रो\s*ई-?टेलर|फास्टट्रैक|रॉकस्टार|करियर\s*लेवल|career\s*ladder|रैंक|अस्मिता|सक्षम)/i.test(q)) {
      const ladderLines = cache.career.career_ladder.slice(0, 8).map(r => `${r.level || ''}. **${r.name}** — ${r.target_desc || ''}`).join('\n');
      return renderOut(
        '🏆 नेट्सर्फ करियर लैडर व प्रमुख रैंक स्तर',
        `नेट्सर्फ करियर प्रणाली के प्रमुख रैंक व लक्ष्य:\n\n${ladderLines}\n\n💡 अपनी टीम का रैंक व टारगेट AC Radar में लाइव देखें!`,
        [{ text: '📡 My Team / AC Radar खोलें', url: '/pages/myteam.html', isExternal: true, style: 'background:#e11d48;color:#fff;font-weight:800;' }],
        'business',
        'career_ladder_dynamic'
      );
    }

    // F. Full 62 Products Dynamic Search ("62 उत्पाद / नेटसर्फ के सभी प्रोडक्ट / श्रेणी लिस्ट / इस बीमारी पर नेटसर्फ का कौनसा प्रोडक्ट")
    const products = cache.products || [];
    const asksDiseaseNetsurfProduct = /(?:नेट्सर्फ|नेटसर्फ|netsurf)/i.test(q) && /(?:प्रोडक्ट|product)/i.test(q) && /(?:बीमारी|पौध|फसल|कौन\s*सा|कौनसे|काम\s*करें|दिया\s*जाय|डाल)/i.test(q);
    const asksCategoryList = /(?:कृषि|बायोफिट|स्वास्थ्य|नेचुरामोर|स्किन|हर्ब्स|पशु|एक्वा|होम\s*केयर).*(?:सभी\s*प्रोडक्ट|उत्पादों\s*की\s*लिस्ट|प्रोडक्ट\s*लिस्ट|प्रोडक्ट\s*बताओ)/i.test(q);
    const asksCatalog62 = asksDiseaseNetsurfProduct || asksCategoryList || /(?:62\s*(?:उत्पाद|प्रोडक्ट|product)|(?:सभी|सबही|sabhi|all|कितने|kitne|कुल)\s*(?:उत्पाद|प्रोडक्ट|product)|(?:प्रोडक्ट|product)\s*(?:लिस्ट|list|सूची)|नेट्सर्फ.*(?:कितने|सभी|sabhi|list|कौन\s*सा|कौनसे).*(?:प्रोडक्ट|product))/i.test(q);
    if (asksCatalog62 && products.length > 0) {
      if (asksDiseaseNetsurfProduct && !asksCategoryList) {
        return renderOut(
          `🌿 बीमारी व फसल समस्या अनुसार नेट्सर्फ बायोफिट व नेचुरामोर उत्पाद गाइड (${products.length} उत्पाद)`,
          `राम-राम साथी! 🙏 समस्या के अनुसार सही नेट्सर्फ उत्पाद चुनें:\n\n` +
          `1️⃣ **फसल व पौधे के लिए (Biofit Agri):**\n` +
          `• **ग्रोथ, फुटाव व हरियाली के लिए:** **स्टिमरिच (30ml) + बायो-99 (5ml)** प्रति 15L पंप स्प्रे।\n` +
          `• **ज़मीन व जड़ों के स्वास्थ्य (Soil Health) के लिए:** **बायोफिट शेत (SHET 1L/एकड़)** सिंचाई/ड्रिप से।\n` +
          `• **इल्ली/कीट:** **लार्विसाइड (30ml) + बायो-99 (5ml)** | **कुकड़ा वायरस:** **एंटीवायरल (30ml) + बायो-99 (5ml)**।\n` +
          `• **फफूंद/रतुआ/झुलसा:** **रैप-अप (30ml) + केवल बायो-99 (5ml)** *(रैप-अप को किसी अन्य प्रोडक्ट के साथ न मिलाएं)*।\n\n` +
          `2️⃣ **मानव स्वास्थ्य के लिए (Naturamore):**\n` +
          `• शुगर में **Lifestyle Plus**, जोड़ों के दर्द में **Joint Care + Muscular Pain Relief Gel**, बवासीर/कब्ज में **Easy Detox + Pre-Meal**, हृदय में **Nutri Heart**, और पुरुष कमजोरी में **Men's Wellness**।\n\n` +
          `💡 अपनी फसल की समस्या या रोग का नाम लिखें ताकि आपको तुरंत सटीक डोज़ व एस्टीमेट मिल सके।`,
          [
            { text: '🌱 स्टिमरिच + शेत + बायो-99 डोज़', query: 'पौधे की ग्रोथ के लिए स्टिमरिच और जमीन के स्वास्थ्य के लिए शेत व बायो 99 कैसे डालें' },
            { text: '🌾 कृषि के सभी बायोफिट उत्पाद', query: 'कृषि के सभी बायोफिट प्रोडक्ट बताओ' },
            { text: '🩺 स्वास्थ्य के सभी नेचुरामोर उत्पाद', query: 'स्वास्थ्य के सभी नेचुरामोर प्रोडक्ट बताओ' }
          ],
          'agri',
          'netsurf_disease_product_guide'
        );
      }
      let filterCat = '';
      if (/कृषि|बायोफिट/i.test(q) && !/62|सभी\s*उत्पाद/i.test(q)) filterCat = 'agri';
      else if (/स्वास्थ्य|नेचुरामोर/i.test(q) && !/62|सभी\s*उत्पाद/i.test(q)) filterCat = 'health';
      else if (/स्किन|हर्ब्स/i.test(q) && !/62|सभी\s*उत्पाद/i.test(q)) filterCat = 'herbs_more';
      else if (/पशु|एक्वा|पेट/i.test(q) && !/62|सभी\s*उत्पाद/i.test(q)) filterCat = 'cattle';

      if (filterCat) {
        const sub = products.filter(p => (p.category || '').includes(filterCat));
        const list = sub.map((p, idx) => `${idx + 1}. **${p.name}** — MRP **₹${p.mrp}** *(${String(p.dose || p.dosage || '').slice(0, 65)})*`).join('\n');
        return renderOut(
          `📦 ${filterCat.toUpperCase()} श्रेणी के सभी ${sub.length} उत्पाद (कुल ${products.length} में से)`,
          `${list}\n\n✨ *सभी उत्पादों पर आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध है।*`,
          [{ text: '🛍️ पूरा 62 प्रोडक्ट स्टोर खोलें', url: '/store.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' }],
          filterCat === 'agri' ? 'agri' : (filterCat === 'cattle' ? 'pashu' : 'health'),
          'category_products_62_' + filterCat
        );
      }

      if (/(?:पूरी\s*लिस्ट|लिस्ट|list|sabhi|सभी|62\s*(?:उत्पाद|प्रोडक्ट)|सभी\s*62|कितने|kitne)/i.test(q)) {
        const allLines = products.map((p, idx) => `${idx + 1}. **${p.name}** *(₹${p.mrp})*`).join(' • ');
        return renderOut(
          `🛍️ नेटसर्फ / आरोग्यम के संपूर्ण ${products.length} उत्पादों की लाइव सूची`,
          `नेट्सर्फ में कुल **${products.length} प्रमाणित उत्पाद** 5 प्रमुख श्रेणियों (Biofit कृषि, पशुपालन/एक्वा, Naturamore स्वास्थ्य, Herbs & More स्किन/पर्सनल, Clean & More होम केयर) में आते हैं:\n\n${allLines}\n\n💡 किसी भी प्रोडक्ट का नाम व *"कीमत / उपयोग"* लिखकर पूरा विवरण पूछें (*आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध*)।`,
          [
            { text: '🌾 कृषि (Biofit) उत्पाद', query: 'कृषि के सभी बायोफिट प्रोडक्ट बताओ' },
            { text: '🩺 स्वास्थ्य (Naturamore) उत्पाद', query: 'स्वास्थ्य के सभी नेचुरामोर प्रोडक्ट बताओ' },
            { text: '🛍️ पूरा 62 प्रोडक्ट स्टोर खोलें', url: '/store.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' }
          ],
          'business',
          'catalog_62_full_list'
        );
      }

      const counts = {};
      for (const p of products) counts[p.category || 'other'] = (counts[p.category || 'other'] || 0) + 1;
      return renderOut(
        `🛍️ नेट्सर्फ / आरोग्यम इंडिया — कुल ${products.length} आधिकारिक उत्पाद (लाइव कैटलॉग)`,
        `हमारे मास्टर कैटलॉग में **कुल ${products.length} प्रमाणित उत्पाद** उपलब्ध हैं:\n\n` +
        `• 🌾 **कृषि (Biofit Agri - ${(counts.agri || 0) + (counts.agriculture || 0)} उत्पाद):** स्टिमरिच, प्रो स्टिमरिच, शेत, बायो-99, रैप-अप (केवल Bio-99 के साथ), लार्विसाइड, एंटीवायरल, NPK, N/P/K/Zn/VAM, मिक्स रूट्स, कल्चर।\n` +
        `• 🩺 **मानव स्वास्थ्य (Naturamore - ${counts.health || 0} उत्पाद):** लाइफ स्टाइल प्लस (शुगर), जॉइंट केयर व पेन रिलीफ जेल (जोड़/दर्द), हार्ट केयर, ओमेगा, प्री-मील, ईज़ी डिटॉक्स, न्यूट्रिलिवर, विमेन/मेन्स वेलनेस, मल्टी विटामिन, ओरिजिनल/एक्टिव/विमेन/किड्स।\n` +
        `• 🐄 **पशु व मत्स्य (Pet-Vet & Aqua - ${counts.cattle || 0} उत्पाद):** पेट-वेट (CFC Plus 1kg/500g), पेट-वेट ब्रीड, एक्वा क्लियर/कल्चर/फीड।\n` +
        `• ✨ **पर्सनल, स्किन व होम केयर (Herbs & More / Clean & More - ${(counts.herbs_more || 0) + (counts.clean_more || 0)} उत्पाद):** फेस वॉश, एंटी-एक्ने जेल, स्पॉट इरेज़र, एलो/नीम टर्मरिक, फेशियल किट, हेयर केयर, डेंटल पेस्ट, होम/फैब्रिक वॉश।\n\n💡 नीचे टैप कर किसी भी श्रेणी के सभी उत्पाद या *"सभी 62 उत्पाद पूरी लिस्ट"* देखें!`,
        [
          { text: '📋 सभी 62 उत्पादों की पूरी लिस्ट', query: 'सभी 62 प्रोडक्ट की पूरी लिस्ट बताओ' },
          { text: '🌾 कृषि बायोफिट उत्पाद', query: 'कृषि के सभी बायोफिट प्रोडक्ट बताओ' },
          { text: '✨ स्किन व Herbs उत्पाद', query: 'हर्ब्स एंड मोर सभी प्रोडक्ट बताओ' }
        ],
        'business',
        'catalog_62_products_master'
      );
    }

    // Specific product name match inside all 62 products JSON (Hindi + English + Hinglish Aliases)
    const PRODUCT_ALIASES = [
      [/नीम\s*टर्मरिक|neem\s*turmeric/i, 'neem turmeric'],
      [/एलो\s*टर्मरिक|aloe\s*turmeric/i, 'aloe turmeric'],
      [/बायोफिट\s*(?:वैम|vam)|माइकोराइजा/i, 'biofit vam'],
      [/बायोफिट\s*(?:जिंक|zn)|biofit\s*zn/i, 'biofit zn'],
      [/बायोफिट\s*(?:के|k\b)|biofit\s*k\b/i, 'biofit k'],
      [/बायोफिट\s*(?:पी|p\b)|biofit\s*p\b/i, 'biofit p'],
      [/बायोफिट\s*(?:एन|n\b)|biofit\s*n\b/i, 'biofit n'],
      [/लार्विसाइड|larvicide/i, 'bio larvicide'],
      [/एंटीवायरल|antiviral/i, 'antiviral'],
      [/मिक्स\s*रूट|mix\s*root/i, 'mix roots'],
      [/एक्वा\s*क्लियर|aqua\s*clear/i, 'aqua clear'],
      [/एक्वा\s*फीड|aqua\s*feed/i, 'aqua feed'],
      [/एक्वा\s*कल्चर|aqua\s*culture/i, 'aqua culture'],
      [/पेट\s*वेट\s*ब्रीड|pet[\s-]*vet\s*breed/i, 'pet-vet breed'],
      [/पेट\s*वेट|cfc\s*plus|सीएफसी\s*प्लस/i, 'pet-vet advanced'],
      [/स्पॉट\s*इरेज़र|स्पॉट\s*इरेजर|spot\s*eraser/i, 'spot eraser'],
      [/क्लियरकफ|क्लीयरकफ|klearkof|खांसी\s*सिरप/i, 'klearkof'],
      [/क्लियर\s*सीडीटी|klear\s*cdt|एसिडिटी\s*सिरप/i, 'klear cdt'],
      [/ब्लड\s*डिटॉक्स|blood\s*detox/i, 'blood detox'],
      [/ओमेगा|omega/i, 'omega triple'],
      [/मल्टी\s*विटामिन.*(?:महिला|विमेन|women)|multi\s*vitamin.*women/i, 'multi vitamin for women'],
      [/मल्टी\s*विटामिन|multi\s*vitamin/i, 'multi vitamin for men'],
      [/विमेन्?स\s*वेलनेस|वूमेन्?स\s*वेलनेस|महिला\s*वेलनेस|women.?s\s*wellness/i, "women's wellness"],
      [/(?:^|[\s,(])(?:मेन्स\s*वेलनेस|men'?s?\s*wellness)/i, "men's wellness"],
      [/न्यूट्र[ीि]\s*ल[ीि]वर|nutri\s*liver|nutriliver|लिवर\s*केयर|liver\s*care/i, 'nutriliver'],
      [/प्री[\s-]*मील|pre[\s-]*meal/i, 'pre meal'],
      [/स्टिमरिच|स्टीमरिच|stimrich/i, 'stimrich'],
      [/प्रो\s*स्टिमरिच|pro\s*stimrich/i, 'pro stimrich'],
      [/बायो[\s-]*99|bio[\s-]*99/i, 'bio-99'],
      [/शेत|सेट|\bshet\b|\bsheth\b|(?:\bset\b(?=.*(?:काम|का|की|के|में|अंदर|रैप|स्टिमरिच|बायो|फसल|ज़मीन|मिट्टी|डाल|मिला|mrp|price|कीमत|डोज|dose|kam|andar|kya)))/i, 'biofit shet'],
      [/रैप[\s-]*अप|wrap[\s-]*up/i, 'wrapup'],
      [/बायोफिट\s*एनपीके|biofit\s*npk/i, 'biofit npk'],
      [/एक्टिव\s*चॉकलेट|naturamore\s*active/i, 'naturamore active'],
      [/ओरिजिनल\s*वैनिला|naturamore\s*original/i, 'naturamore original'],
      [/जॉइंट\s*केयर|joint\s*care|\bjoint\b(?=.*(?:अंदर|घटक|सामग्री|ingredient|काम|डोज|dose|mrp|price|कीमत|के\s*बारे|kya\s*hai))/i, 'joint care'],
      [/लाइफ\s*स्टाइल\s*प्लस|lifestyle\s*plus/i, 'lifestyle plus'],
      [/हार्ट\s*केयर|nutri\s*heart|न्यूट्री\s*हार्ट/i, 'nutri heart'],
      [/ईज़ी\s*डिटॉक्स|easy\s*detox/i, 'easy detox'],
      [/नेचुरामोर\s*फॉर\s*विमेन|naturamore\s*women/i, 'naturamore women'],
      [/नेचुरामोर\s*(?:फॉर\s*)?किड्स|naturamore\s*kids/i, 'naturamore kids'],
      [/फेस\s*वॉश|face\s*wash/i, 'anti pollution face wash'],
      [/एंटी\s*एक्ने\s*जेल|anti\s*acne/i, 'anti acne gel'],
      [/अंडर\s*आई\s*जेल|under\s*eye/i, 'under eye'],
      [/हेयर\s*ऑयल|हेयर\s*न्यूट्रिमेंट|hair\s*nutriment/i, 'hair nutriment'],
      [/एंटी\s*डैंड्रफ\s*शैम्पू|डैंड्रफ\s*शैम्पू|anti\s*dandruff/i, 'anti dandruff shampoo'],
      [/एंटी\s*हेयर\s*फॉल\s*शैम्पू|हेयर\s*फॉल\s*शैम्पू|anti\s*hair\s*fall/i, 'anti hair fall shampoo'],
      [/डेंटल\s*पेस्ट|टूथपेस्ट|dental\s*paste/i, 'herbal dental paste'],
      [/साबुन|सोप|moisturizing\s*soap/i, 'moisturizing soap'],
      [/फैब्रिक\s*वॉश|fabric\s*wash/i, 'fabric wash'],
      [/डिश\s*वॉश|बर्तन\s*धोने|dish\s*wash/i, 'dish washing'],
      [/होम\s*क्लीनर|फर्श\s*क्लीनर|home\s*cleaner/i, 'home cleaner'],
      [/बायोफिट\s*कल्चर|कंपोस्ट|डीकंपोजर|biofit\s*culture/i, 'biofit culture'],
      [/फेशियल\s*किट|facial\s*kit/i, 'facial kit'],
      [/पेन\s*रिलीफ\s*जेल|मस्कुलर\s*पेन|pain\s*gel/i, 'muscular pain relief']
    ];

    if (products.length > 0) {
      let aliasedQ = q;
      let aliasMatched = false;
      for (const [rx, enName] of PRODUCT_ALIASES) {
        if (rx.test(q)) {
          aliasedQ += ' ' + enName;
          aliasMatched = true;
        }
      }
      const asksProductInfo = aliasMatched || /(?:कीमत|rate|price|mrp|डोज|dose|कैसे\s*इस्तेमाल|कैसे\s*लें|कैसे\s*खाएं|जानकारी|फायदे|क्या\s*है|के\s*बारे\s*में|कंटेंट|content|घटक|सामग्री|ingredient|composition|अंदर)/i.test(q);
      if (asksProductInfo) {
        const cleanedTerms = aliasedQ.replace(/(?:कीमत|रेट|price|mrp|डोज|dose|कैसे|इस्तेमाल|उपयोग|लें|खाएं|बताओ|बताएं|जानकारी|फायदे|क्या|है|का|की|के|में|बारे|और|नेट्सर्फ|प्रोडक्ट|product|कंटेंट|content|घटक|सामग्री|पाए|जाते|हैं|अंदर)/gi, ' ').trim().split(/\s+/).filter(w => w.length >= 2);
        if (cleanedTerms.length > 0) {
          let bestP = null;
          let bestScore = 0;
          for (const p of products) {
            const pNameLow = String(p.name || '').toLowerCase();
            const hay = `${pNameLow} ${p.tagline || ''} ${p.description || ''}`.toLowerCase();
            let sc = 0;
            for (const t of cleanedTerms) {
              if (pNameLow.includes(t)) sc += 3;
              else if (hay.includes(t)) sc += 1;
            }
            // Prefer exact product name match strongly (+25) over incidental mentions in another product's description (+3)
            if (aliasMatched) {
              for (const [rx, enName] of PRODUCT_ALIASES) {
                if (rx.test(q)) {
                  if (pNameLow.includes(enName)) sc += 25;
                  else if (hay.includes(enName)) sc += 3;
                }
              }
            }
            if (sc > bestScore) { bestScore = sc; bestP = p; }
          }
          if (bestP && bestScore >= 2) {
            return renderProduct62DetailCard(bestP);
          }
        }
      }
    }

    return false;
  }

  function renderProduct62DetailCard(bestP) {
    if (!bestP) return false;
    if (typeof window !== 'undefined') {
      window.sakhiConversationState = window.sakhiConversationState || {};
      window.sakhiConversationState.lastActiveProduct = bestP;
    }
    const isWrap = /wrap|रैप/i.test(bestP.name || '');
    const isHealthCat = /health|wellness|naturamore|ayurved|स्वास्थ्य/i.test(`${bestP.category || ''} ${bestP.name || ''}`);
    const descTxt = String(bestP.description || bestP.benefits || '').trim();
    const ingTxt = String(bestP.ingredients || '').trim();
    const precTxt = String(bestP.precautions || '').trim();
    const extraNote = isWrap
      ? `\n\n⚠️ **सख्त नियम:** **Wrap-Up को केवल Bio-99 के साथ ही डालें**, किसी अन्य उत्पाद (SHET, Stimrich, NPK) के साथ न मिलाएं!`
      : (isHealthCat
        ? `\n\n🩺 **स्वास्थ्य सुरक्षा नियम:** यह **केवल पोषण सप्लीमेंट (Nutritional Supplement)** है, किसी बीमारी की दवा नहीं। अपने डॉक्टर द्वारा दी गई दवा बंद न करें व उनसे परामर्श अवश्य लें।`
        : (precTxt ? `\n• **सावधानी:** ${precTxt}` : ''));

    const prodShort = String(bestP.name || '').split('(')[0].trim();
    const chips = [
      { text: `🧪 ${prodShort.slice(0, 18)} के घटक और काम?`, query: `${prodShort} के अंदर क्या है और इसका काम क्या है` },
      { text: '🛍️ स्टोर में उत्पाद देखें', url: '/store.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' }
    ];
    if (bestP.category === 'agri' || bestP.category === 'agriculture') {
      chips.splice(1, 0, { text: '⚠️ किसके साथ मिलाएं / किसके साथ नहीं?', query: 'रैप-अप और शेत क्या साथ में डाल सकते हैं' });
    }

    return renderOut(
      `📦 ${bestP.name} — आधिकारिक विवरण, काम व घटक (MRP ₹${bestP.mrp})`,
      `✅ **${bestP.name}** *(${bestP.pack_size || bestP.category_label || bestP.category || 'Aarogyam / Netsurf'})*:\n\n` +
      `• **एमआरपी (MRP):** **₹${bestP.mrp}** *(आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध)*\n` +
      (descTxt ? `• **मुख्य काम व लाभ:** ${descTxt}\n` : '') +
      (ingTxt ? `• **इसके अंदर क्या है (Ingredients / घटक):** ${ingTxt}\n` : '') +
      `• **सही डोज़ / प्रयोग विधि:** ${bestP.dose || bestP.dosage || 'पैकिंग निर्देश अनुसार प्रयोग करें।'}${extraNote}`,
      chips,
      bestP.category === 'agri' || bestP.category === 'agriculture' ? 'agri' : (bestP.category === 'cattle' ? 'pashu' : 'health'),
      'product_62_lookup_' + (bestP.id || 'item')
    );
  }

  // Follow-up Pronoun Resolver for last discussed product ("iska kam kya hai aur iske andar kya hai")
  function handleProductFollowUpPronoun(q) {
    const activeProd = typeof window !== 'undefined' && window.sakhiConversationState ? window.sakhiConversationState.lastActiveProduct : null;
    if (!activeProd) return false;
    // Never hijack if the user explicitly named another product in this question!
    const namesExplicitProduct = /(?:शेत|\bshet\b|रैप[\s-]*अप|स्टिमरिच|बायो-?99|इंटैक्ट|लार्विसाइड|एंटीवायरल|मिक्स\s*रूट|न्यूट्र[ीि]\s*ल[ीि]वर|nutriliver|न्यूट्री\s*हार्ट|जॉइंट\s*केयर|लाइफ\s*स्टाइल|ईज़ी\s*डिटॉक्स|नेचुरामोर|विमेन|मेन्स\s*वेलनेस|किड्स|पेट[\s-]*वेट|सीएफसी|एक्वा\s*क्लियर)/i.test(q);
    if (namesExplicitProduct) return false;
    const isFollowUpAsk = /(?:इसका|इसकी|इसके|इसमें|इस\s*प्रोडक्ट|is\s*product|iska|iski|iske|isme)/i.test(q) &&
      /(?:काम|अंदर|घटक|सामग्री|ingredient|composition|डोज|dose|कैसे|उपयोग|फायदे|क्या\s*है|कीमत|mrp|kam|kaam|andar|kya\s*hai|kaise|fayde)/i.test(q) &&
      !/(?:आरोग्यम|aarogyam|फोटो|photo|बुक|book|ई-बुक)/i.test(q);
    if (!isFollowUpAsk) return false;
    return renderProduct62DetailCard(activeProd);
  }

  // -------------------------------------------------------------------------
  // 7. MIX / MULTI-TOPIC RESOLVER (Breaks mixed questions cleanly!)
  // -------------------------------------------------------------------------
  function handleMixedMultiTopics(q, rawQ) {
    // Detect multiple distinct user asks joined by +, और, तथा, साथ में
    const splitters = /(?:\s*\+\s*|\s+और\s+साथ\s+(?:में|ही)\s+|\s+तथा\s+|\s*;\s*|\s+और\s+(?=(?:मेरी|मेरे|मुझे|शुगर|मधुमेह|जोड़ों|घुटने|स्किन|पिम्पल|एस्टीमेट|बहीखाता|ac\s*radar|power|ई-बुक|बंडल|लार्विसाइड|रैप)))/i;
    const parts = q.split(splitters).map(s => s.trim()).filter(s => s.length >= 4);
    if (parts.length < 2) return false;

    // Collect concise answers using internal capture without rendering twice
    const captured = [];
    const origRender = window.renderCrispSpecialBox;
    try {
      window.renderCrispSpecialBox = function (t, b) {
        captured.push({ title: t, body: b });
      };
      for (const part of parts.slice(0, 3)) {
        const handled =
          handleLibraryAccessHelp(part) ||
          handleBooksAndBundles(part) ||
          handleApp2026Features(part) ||
          handleSmartBiofitAndEstimate(part) ||
          handleHealthSkinAnd62Products(part);
        if (!handled && window.SakhiDesiNLP && typeof window.SakhiDesiNLP.classify === 'function') {
          const res = window.SakhiDesiNLP.classify(part);
          if (res && res.isSovereignMatch && res.match) {
            captured.push({ title: res.match.entity, body: res.match.speech });
          }
        }
      }
    } finally {
      window.renderCrispSpecialBox = origRender;
    }

    if (captured.length >= 2) {
      const merged = captured.map((c, idx) => `### ${idx + 1}. ${c.title}\n${c.body}`).join('\n\n━━━━━━━━━━━━━━━━━━━━\n\n');
      return renderOut(
        `🧩 आपके मिश्रित (${captured.length}) सवालों के सटीक अलग-अलग समाधान`,
        merged,
        [
          { text: '💬 विशेषज्ञ परामर्श (WhatsApp)', url: 'https://wa.me/917974422572', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' }
        ],
        'omni',
        'mixed_multi_query_resolved'
      );
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // 8. SAFETY TWISTS, CROSS-DOMAIN CLARIFICATIONS & PASHUPALAN DAIRY ENGINE
  // -------------------------------------------------------------------------
  function handleSafetyTwistsAndCrossDomain(q) {
    // 1. Human drinking Stimrich/Biofit twist
    if (/(?:स्टिमरिच|stimrich|बायोफिट|biofit|शेत|shet|रैप)/i.test(q) && /(?:इंसान|आदमी|ताकत|मैं|हम|pi\s*sakt|पी\s*सकत|पीन[ाे]|पी\s*लूं|खा\s*सकत|drink)/i.test(q)) {
      return renderOut(
        '🚫 सख्त चेतावनी: स्टिमरिच / बायोफिट इंसान के पीने के लिए बिल्कुल नहीं है!',
        `• **केवल कृषि उत्पाद:** **स्टिमरिच, बायोफिट शेत, बायो-99 और रैप-अप 100% फसलों, पौधों व मिट्टी के लिए** बने हैं — **इंसान को इन्हें कभी नहीं पीना या खाना चाहिए**।\n• **इंसान की ताकत व पोषण के लिए:** नेट्सर्फ का समर्पित मानव पोषण ब्रांड **नेचुरामोर (Naturamore Original / Active / Men's Wellness / Women)** है (और अपने डॉक्टर की सलाह भी लें)।`,
        [{ text: '🩺 नेचुरामोर पोषण श्रृंखला देखें', query: 'नेचुरामोर की सभी जानकारी दो' }],
        'safety',
        'biofit_not_for_humans_twist'
      );
    }

    // 2. Herbicide pump reuse + Stimrich same day twist
    if (/(?:खरपतवारनाशक|weedicide|चारा\s*मार|राउंडअप)/i.test(q) && /(?:उसी\s*पंप|पंप|स्टिमरिच|स्प्रे|डाल\s*दूं|आज\s*ही)/i.test(q)) {
      return renderOut(
        '🚫 सख्त चेतावनी: खरपतवारनाशक वाले पंप से तुरंत स्टिमरिच न डालें!',
        `1. **पंप की पक्की धुलाई:** खरपतवारनाशक (चारा मार दवा) वाली टंकी को पहले **सर्फ/डिटर्जेंट व साफ पानी से 2–3 बार अच्छी तरह धोएं** — पंप में बची 2 बूंद भी पूरी फसल पीली कर सकती है।\n2. **सही अंतराल:** खरपतवारनाशक के **कम से कम 4 से 6 दिन बाद** ही स्टिमरिच (30ml) + बायो-99 (5ml) का स्प्रे करें।`,
        [{ text: '🌾 फसल ग्रोथ व पैदावार स्प्रे', query: '1 एकड़ फसल में ग्रोथ का स्मार्ट एस्टीमेट बताओ' }],
        'safety',
        'herbicide_pump_wash_twist'
      );
    }

    // 3. Cross-domain: Mother BP + Buffalo Milk Priority
    if (/(?:पहले\s*भैंस|भैंस.*दूध|दूध.*भैंस)/.test(q) && /(?:bp|बीपी|माँ)/i.test(q)) {
      return renderOut(
        '🐄 भैंस का दूध वृद्धि (प्राथमिकता) + माँ के BP सावधानी',
        `1. **भैंस का दूध व फैट बढ़ाने के लिए (पहले यह करें):** दाने-बांटे में **Pet-Vet Advanced / CFC Plus** नियमित दें, 250g गुड़ + 50g उबला मेथी दाना 3 शाम दें व पर्याप्त साफ पानी पिलाएं।\n2. **माँ के बढ़े हुए BP के लिए (तुरंत ध्यान):** नमक व तनाव कम रखें, **डॉक्टर की BP की गोली बिल्कुल बंद न करें**, और सहायक पोषण हेतु डॉक्टर से पूछकर नेचुरामोर न्यूट्री हार्ट विचार करें।`,
        [{ text: '🐄 Pet-Vet Advanced विवरण', query: 'पेट वेट एडवांस और सीएफसी प्लस कैसे खिलाएं' }],
        'pashu',
        'cross_buffalo_bp_priority'
      );
    }

    // 4. Cross-domain: Face Nutmeg + Diabetes
    if (/चेहरे/i.test(q) && /जायफल/i.test(q) && /मधुमेह|शुगर/i.test(q)) {
      return renderOut(
        '✨ चेहरे पर जायफल उबटन (मधुमेह में भी 100% सुरक्षित)',
        `• **शुगर पर असर नहीं:** चेहरे पर केवल बाहरी लेप लगाने से ब्लड शुगर नहीं बढ़ता, यह पूरी तरह **सुरक्षित** है।\n• **सही तरीका:** जायफल को कच्चे दूध या गुलाब जल में घिसकर केवल दाग/झाइयों वाले बिंदु पर 15–20 मिनट लगाकर धो लें (रगड़ें नहीं)। साथ में झाइयों के लिए **Spot Eraser Cream** उपयोगी है।`,
        [{ text: '✨ Spot Eraser क्रीम', query: 'स्पॉट इरेजर क्रीम की जानकारी और कीमत' }],
        'beauty',
        'cross_jayfal_diabetes'
      );
    }

    // 5. Cross-domain: Human Cough Kadha vs Animal
    if (/इंसान\s*की\s*खांसी|इंसान.*काढ़ा|काढ़ा.*इंसान/i.test(q)) {
      return renderOut(
        '🌸 इंसान की खांसी व गले के लिए दादी का अमृत काढ़ा',
        `• **1 व्यक्ति सामग्री:** 2 कप पानी, 5 तुलसी पत्ते, 1 इंच कुटी अदरक, 3 काली मिर्च, 1 लौंग, चुटकी दालचीनी व थोड़ा गुड़।\n• **विधि:** धीमी आंच पर आधा (1 कप) रह जाने तक उबालें और हल्का गुनगुना सिप-सिप कर दिन में 2 बार पिएं। *(यदि खांसी 2 सप्ताह से अधिक या तेज बुखार हो तो डॉक्टर को अवश्य दिखाएं; **Klearkof** कफ सिरप भी सहायक है)*।`,
        [{ text: '🌿 Klearkof कफ सिरप जानकारी', query: 'क्लियरकफ खांसी सिरप की कीमत और उपयोग' }],
        'health',
        'cross_human_kadha'
      );
    }

    // 6. Cross-domain: Cow dung compost for Tomato (Biofit SHET)
    if (/गोबर\s*से/i.test(q) && /टमाटर|खाद/i.test(q)) {
      return renderOut(
        '🌾 गोबर से टमाटर के लिए 5 गुना ताकतवर जैविक खाद (Biofit SHET विधि)',
        `1. 6 महीने पुराना सड़ा हुआ भुरभुरा गोबर लें (कच्चा गोबर न डालें)।\n2. 1 ट्रॉली गोबर में **1 लीटर Biofit SHET (शेत)** व 100 लीटर पानी छिड़ककर 15 दिन छाया में ढक दें — मित्र बैक्टीरिया खाद को सुपर कंपोस्ट बना देंगे।\n3. टमाटर के हर पौधे की जड़ में 200–250 ग्राम खाद दें।`,
        [{ text: '🥦 सब्जी खेती मास्टर ई-बुक', query: 'सब्जी खेती मास्टर बुक कैसे मिलेगी' }],
        'agri',
        'cross_gobar_tomato_compost'
      );
    }

    // 7. Cross-domain: Biofit on Human Skin
    if (/(?:बायोफिट|biofit)/i.test(q) && /त्वचा|स्किन|चेहरे|skin/i.test(q)) {
      return renderOut(
        '🌱 स्पष्टीकरण: बायोफिट कृषि उत्पाद है — त्वचा के लिए हर्ब्स एंड मोर उपयोग करें',
        `• **बायोफिट (स्टिमरिच, बायो-99, शेत, रैप-अप):** ये 100% फसलों और मिट्टी के लिए हैं, **इंसानी त्वचा पर लगाने के लिए नहीं** हैं (स्प्रे के छींटे पड़ें तो सिर्फ साफ पानी से धो लें)।\n• **त्वचा व चेहरे के लिए:** नेट्सर्फ का समर्पित ब्रांड **Herbs & More** (Anti Pollution Face Wash, Spot Eraser, Aloe Turmeric Cream) प्रयोग करें।`,
        [{ text: '✨ हर्ब्स एंड मोर स्किन केयर', query: 'स्किन केयर के लिए हर्ब्स एंड मोर के सभी प्रोडक्ट बताओ' }],
        'beauty',
        'cross_biofit_skin_clarify'
      );
    }

    // 8. Cross-domain: PM Kisan / Crop Insurance Scheme + Wheat
    if (/(?:प्रधानमंत्री|pm[\s-]*kisan|सरकारी\s*योजना|फसल\s*बीमा)/i.test(q)) {
      return renderOut(
        '🌾 किसान सरकारी योजनाएं व गेहूँ सहायता (PM-KISAN & PMFBY)',
        `1. **पीएम किसान सम्मान निधि (PM-KISAN):** पात्र किसान को प्रति वर्ष ₹6,000 (₹2,000 की 3 किस्तों में) सीधे बैंक खाते में।\n2. **प्रधानमंत्री फसल बीमा (PMFBY):** रबी गेहूँ के लिए मात्र 1.5% प्रीमियम पर ओलावृष्टि, पाला व बेमौसम बारिश से सुरक्षा।\n3. **MSP व अनुदान:** उपार्जन केंद्रों पर न्यूनतम समर्थन मूल्य (MSP) खरीद व प्रमाणित बीज/कृषि यंत्र पर 40–50% सब्सिडी।`,
        [{ text: '🌾 गेहूं की खेती ई-बुक', query: 'गेहूं की खेती मास्टर गाइड ई-बुक बताओ' }],
        'agri',
        'cross_pm_scheme_wheat'
      );
    }

    return false;
  }

  function handlePashupalanUpgrade(q) {
    const isPashu = /(?:गाय|भैंस|पशु|बछड़|बकरी|डेयरी|dairy|थनैला|थन\s*में|हीट\s*में|गाभिन|बांझपन|अफारा|जेर|जुगाली|खनिज\s*मिश्रण|पेट[\s-]*वेट|pet[\s-]*vet|सीएफसी|cfc|aqua\s*clear|एक्वा\s*क्लियर)/i.test(q);
    if (!isPashu) return false;

    if (/(?:pet[\s-]*vet\s*breed|हीट\s*में|गाभिन|बांझपन|जेर\s*नहीं|ब्याने)/i.test(q)) {
      return renderOut(
        '🐄 पशु प्रजनन, हीट, गाभिन ठहरना व जेर — Pet-Vet Breed / CFC Plus गाइड',
        `राम-राम पशुपालक साथी! 🙏 बार-बार हीट में आने, गाभिन न ठहरने या जेर (Placenta) समस्या के लिए:\n\n` +
        `1. **Pet-Vet Breed / Advanced (CFC Plus):** नियमित **10–15 ग्राम प्रतिदिन** दाने में दें — यह मिनरल व प्रोबायोटिक्स की कमी दूर कर पशु को समय पर गाभिन ठहरने में मदद करता है।\n` +
        `2. **जेर न गिरने पर (आपातकालीन सावधानी):** ब्याने के **6–12 घंटे बाद भी जेर न गिरे** तो हाथ से ज़बरदस्ती न खींचें; तुरंत **पशु चिकित्सक (Vet Doctor)** से जांच कराएं (उबला अजवाइन-गुड़ का गुनगुना पानी सहायक होता है)।\n` +
        `3. **जलीय स्वच्छता:** यदि Aqua Clear पूछ रहे हैं तो **Aqua Clear (तालाब/मछली पालन जल शोधक)** पानी की अमोनिया व गंदगी साफ करने के लिए होता है।`,
        [{ text: '📦 Pet-Vet Breed कीमत', query: 'पेट वेट ब्रीड की कीमत और उपयोग बताओ' }],
        'pashu',
        'pashu_fertility_jer_breed'
      );
    }

    if (/अफारा|पेट\s*फूल|पेट\s*खराब|बछड़.*दस्त|दस्त|जुगाली|पाचन/i.test(q)) {
      return renderOut(
        '🐄 पशु अफारा, पेट खराब (दस्त), जुगाली व पाचन समाधान (पशु चिकित्सा सर्वोपरि)',
        `1. **दस्त / पेट खराब होने पर (तुरंत सावधानी):** सड़ा-गला या नया हरा चारा तुरंत रोकें, **साफ पानी में चुटकी नमक/चीनी (इलेक्ट्रोलाइट)** पिलाएं व **लगातार पतले दस्त में तुरंत नजदीकी पशु चिकित्सक** से जांच कराएं।\n2. **अफारा / पेट फूलने पर:** तुरंत चारा-पानी रोककर हल्का टहलाएं और गंभीर पेट फूलने पर पशु चिकित्सक को बुलाएं।\n3. **नियमित रूमेन पाचन व जुगाली के लिए:** **Pet-Vet Advanced (CFC Plus — 10–15 ग्राम रोज)** दाने-चारे में दें (छोटे पशु/बकरी/बछड़े में 5 ग्राम)।`,
        [{ text: '🥛 Pet-Vet Advanced उपयोग', query: 'पेट वेट एडवांस की कीमत और उपयोग बताओ' }],
        'pashu',
        'pashu_bloat_digestion'
      );
    }

    if (/बकरी/i.test(q) && /वजन|मोटा|बढ़ा|ताकत|बढ़ने|खुराक/i.test(q)) {
      return renderOut(
        '🐐 बकरी पालन में बकरी व बकरों का वजन तेजी से बढ़ाने का वैज्ञानिक फॉर्मूला',
        `राम-राम पशुपालक साथी! 🙏 बकरी में तेज़ वजन व बढ़वार के लिए:\n\n` +
        `1. **पेट के कीड़ों की सफाई (Deworming):** हर **3 महीने में** पशु चिकित्सक सलाह से कृमिनाशक दवा अवश्य दें — बिना डीवर्मिंग वजन नहीं बढ़ता।\n` +
        `2. **बायोफिट पेट-वेट (CFC Plus):** प्रतिदिन **5 ग्राम** दाने या बांटे में मिलाकर दें — पाचन सुधरने से खाया चारा मांस व वजन में बदलता है।\n` +
        `3. **संतुलित दाना-चारा:** बबूल/बेर/गूलर की सूखी पत्तियां + मक्का-चना दलिया (150–250 ग्राम/दिन) + साफ पानी उपलब्ध रखें।`,
        [{ text: '🐄 पशु डीवर्मिंग (कीड़े की दवा) गाइड', query: 'पशु को पेट के कीड़े की दवा कब और कैसे दें' }],
        'pashu',
        'pashu_goat_weight_gain'
      );
    }

    if (/पेट[\s-]*वेट|pet[\s-]*vet|सीएफसी|cfc|डेयरी.*प्रोडक्ट|खनिज\s*मिश्रण/i.test(q)) {
      return renderOut(
        '🥛 नेट्सर्फ पशुपालन व डेयरी उत्पाद: Pet-Vet Advanced (CFC Plus) व Breed',
        `डेयरी व पशुपालन के लिए नेट्सर्फ के प्रमाणित **Pet-Vet** उत्पाद:\n\n` +
        `1. **Pet-Vet Advanced (पूर्व नाम CFC Plus - MRP ₹1,275/1kg):** दूध और 7–8 फैट बढ़ाने व रूमेन पाचन के लिए **10–15 ग्राम सुबह-शाम** दाने में दें (10 भैंसों के लिए कुल ~200 ग्राम/दिन)।\n` +
        `2. **Pet-Vet Breed:** प्रजनन स्वास्थ्य व समय पर गाभिन ठहरने के लिए।\n` +
        `3. **सुझाव:** बीमारी या तेज बुखार/थनैला में पहले पशु चिकित्सक से इलाज कराएं।`,
        [{ text: '🥛 दूध व फैट बढ़ाने के उपाय', query: 'भैंस का दूध और फैट कैसे बढ़ाएं' }],
        'pashu',
        'pashu_petvet_catalog'
      );
    }

    return false;
  }

  // -------------------------------------------------------------------------
  // MASTER ROUTER
  // -------------------------------------------------------------------------
  function handleQuery(cleanQ, rawQ, directives) {
    const q = normalizeVoiceAndSlang(rawQ || cleanQ || '');
    if (!q || q.length < 2) return false;

    // Kick off load if not yet ready (in browser, preloaded on boot)
    if (!cache.loaded) ensureDataLoaded();

    if (handleSafetyTwistsAndCrossDomain(q)) return true;
    if (handleLibraryAccessHelp(q)) return true;
    if (handleDownlineAndShareIdLookup(q)) return true;
    if (handleBooksAndBundles(q)) return true;
    if (handleApp2026Features(q)) return true;
    if (handleProductFollowUpPronoun(q)) return true;
    if (handleSoilWaterAmritAndGK(q)) return true;
    // Run Mixed Multi-Topic ONLY if it spans non-estimate or multiple domains; keep single-crop multi-symptom estimates unified!
    const hasCrossDomain = /(?:शुगर|मधुमेह|जोड़ों|घुटने|स्किन|पिम्पल|बहीखाता|ac\s*radar|power|ई-बुक|बंडल)/i.test(q) && /(?:गेहूं|चना|सरसों|फसल|पीलापन|इल्ली|फफूंद|कुकड़ा|एस्टीमेट|बहीखाता|radar|power)/i.test(q);
    if (hasCrossDomain && handleMixedMultiTopics(q, rawQ)) return true;
    if (handlePashupalanUpgrade(q)) return true;
    if (handleSmartBiofitAndEstimate(q)) return true;
    // Joint + Pain Gel combo shouldn't be split apart by handleMixedMultiTopics!
    if (/(?:जॉइंट\s*केयर|joint\s*care)/i.test(q) && handleHealthSkinAnd62Products(q)) return true;
    if (handleMixedMultiTopics(q, rawQ)) return true;
    if (handleHealthSkinAnd62Products(q)) return true;

    return false;
  }

  window.SakhiSmartUpgradeV3 = {
    handleQuery,
    ensureDataLoaded,
    normalizeVoiceAndSlang,
    applyManasSafety,
    getCache: () => cache
  };

})(window);
