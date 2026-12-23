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
      const v = '?v=20261224_v3';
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
      [/\bpro\s*steam\s*rich\b/gi, 'प्रो स्टिमरिच'],
      [/\bgro[uw]+th\b/gi, 'ग्रोथ'],
      [/\bpil[ae]?\s*pan\b|\bpeel[ae]?\s*pan\b/gi, 'पीलापन'],
      [/\bpaid[ae]wa[ar]r?\b|\bpaidavar\b/gi, 'पैदावार'],
      [/\b(?:fal|phool)\s*(?:ful|phal)\b|\bful\s*fal\b/gi, 'फूल फल'],
      [/\bmix\s*root[s]?\b/gi, 'मिक्स रूट्स'],
      [/मिक्स\s*रूट(?![्स])/gi, 'मिक्स रूट्स'],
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
    const hasBook = /(?:बुक|पुस्तक|ई-बुक|ebook|book|किताब|रीडर|reader|ऑडियो|audio)/i.test(q);
    const hasLockIssue = /(?:खुल\s*नहीं|ओपन\s*नहीं|open\s*nahi|access\s*locked|लॉक|खरीदी\s*है|खरीदने\s*के\s*बाद|बाहर\s*खुल)/i.test(q);
    if (!hasBook || !hasLockIssue) return false;

    const ext = cache.ext?.app_2026_features?.library_and_security;
    const title = ext?.title || '📚 खरीदी गई ई-बुक नहीं खुल रही? — तुरंत 1-क्लिक समाधान';
    const body = `राम-राम साथी! 🙏 यदि आपने ई-बुक खरीद ली है और वह **खुल नहीं रही (Access Locked)** है, तो पैकिंग नहीं बल्कि लॉगिन सत्र जाँचना है:\n\n` +
      `1. **मोबाइल नंबर मिलान करें:** सबसे पहले [Profile / लॉगिन](/ucas/index.html) में उसी 10-अंकीय मोबाइल नंबर से लॉगिन करें जिससे पेमेंट किया था।\n` +
      `2. **सीधा My Library खोलें:** लॉगिन के बाद नीचे दिए हरे बटन से **My Library** खोलें — वहाँ आपकी खरीदी हुई सभी किताबें **'📖 रीडर खोलें' व '🎧 ऑडियो'** बटन के साथ तुरंत खुल जाएँगी।\n` +
      `3. **मोबाइल बदलने या पेमेंट पेंडिंग होने पर:** WhatsApp पर अपना मोबाइल नंबर और पेमेंट स्क्रीनशॉट भेजें, तुरंत सिंक कर दिया जाएगा।`;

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

    // A. Specific Book ID (BK001..BK029, SUB001) or Specific Title
    const idMatch = q.match(/\b(bk\d{3}|sub\d{3}|bun\d{3})\b/i);
    if (idMatch && (books.length || bundles.length)) {
      const targetId = idMatch[1].toUpperCase();
      const bk = books.find(b => String(b.id).toUpperCase() === targetId);
      if (bk) {
        const title = `📖 ${bk.id} — ${bk.title || bk.name}`;
        const body = `📚 **${bk.title || bk.name} (${bk.id}):**\n\n` +
          `• **अधिकृत मूल्य (Price):** **₹${bk.price || 99}** (MRP ₹${bk.mrp || 299})\n` +
          `• **श्रेणी / भाषा:** ${bk.category || 'कृषि व ज्ञान'} | हिंदी\n` +
          `• **मुख्य विवरण:** ${(bk.description || bk.tagline || 'सम्पूर्ण वैज्ञानिक एवं व्यावहारिक ई-बुक गाइड (रीडर + ऑडियो सहित)।').slice(0, 260)}\n\n` +
          `✨ खरीदते ही यह आजीवन आपके **My Library** में रीडर व ऑडियो के साथ खुल जाती है!`;
        return renderOut(title, body, [
          { text: `📖 ${bk.id} अभी देखें / खरीदें`, url: `/ebooks/book-landing.html?id=${bk.id}`, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
          { text: '🎁 महाबचत कॉम्बो बंडल देखें', query: 'कॉम्बो बंडल के बारे में बताओ' },
          { text: '📚 सभी 18 ई-बुक्स देखें', query: 'सभी ई-बुक्स की पूरी लिस्ट दिखाओ' }
        ], 'agri', 'book_detail_' + bk.id);
      }
      const bdl = bundles.find(b => String(b.id).toUpperCase() === targetId);
      if (bdl) {
        const title = `🎁 ${bdl.id} — ${bdl.title || bdl.name}`;
        const body = `🎁 **${bdl.title || bdl.name}:**\n\n` +
          `• **बंडल कीमत:** **₹${bdl.price || bdl.bundlePrice || 149}** (MRP ₹${bdl.mrp || bdl.totalMrp || 999})\n` +
          `• **शामिल किताबें:** ${Array.isArray(bdl.bookIds) ? bdl.bookIds.join(', ') : (bdl.books || 'कॉम्बो सेट')}\n` +
          `• **विशेषता:** ${(bdl.description || 'किसानों व बागवानी के लिए महाबचत वैज्ञानिक संग्रह।').slice(0, 260)}`;
        return renderOut(title, body, [
          { text: '🎁 बंडल ऑफर खोलें', url: '/bundle.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' }
        ], 'agri', 'bundle_detail_' + bdl.id);
      }
    }

    // B. Combo Bundle Queries
    const asksBundle = /(?:बंडल|bundle|कॉम्बो|combo|महा\s*कॉम्बो|फल[- ]खेती|5[- ]?in[- ]?1|4[- ]?in[- ]?1)/i.test(q);
    if (asksBundle && bundles.length > 0) {
      const list = bundles.map((b, i) => `${i + 1}. **${b.title || b.name} (${b.id || ''}):** ₹${b.price || b.bundlePrice || 149} *(MRP ₹${b.mrp || b.totalMrp || 999})* — शामिल: ${Array.isArray(b.bookIds) ? b.bookIds.join(', ') : 'स्पेशल सेट'}`).join('\n');
      const title = `🎁 आरोग्यम इंडिया महाबचत ई-बुक कॉम्बो बंडल्स (${bundles.length} बंडल)`;
      const body = `राम-राम साथी! 🙏 वर्तमान में हमारे **${bundles.length} विशेष ई-बुक कॉम्बो बंडल्स** उपलब्ध हैं, जिनमें अलग-अलग खरीदने की तुलना में भारी बचत होती है:\n\n${list}\n\n📲 सभी बंडल पेमेंट के तुरंत बाद आपकी **My Library** में सक्रिय हो जाते हैं।`;
      return renderOut(title, body, [
        { text: '🎁 बंडल स्टोर खोलें', url: '/bundle.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
        { text: '📚 सभी 18 ई-बुक्स लिस्ट देखें', query: 'सभी ई-बुक्स की पूरी लिस्ट दिखाओ' }
      ], 'agri', 'bundles_catalog_live');
    }

    // C. Dragon Fruit / Mango / Pomegranate / Grapes / Chiku / Banana / Papaya / AI Website eBook Price asks
    const asksBookOrPrice = /(?:ई-बुक|ebook|book|किताब|पुस्तक|गाइड|सदस्यता|vip)/i.test(q);
    if (asksBookOrPrice && books.length > 0) {
      // Check specific book keyword match first
      const kwMap = [
        { rx: /ड्रैगन|dragon/i, id: 'BK025' },
        { rx: /केले|banana/i, id: 'BK026' },
        { rx: /पपीते|पपीता|papaya/i, id: 'BK028' },
        { rx: /चीकू|सपोटा|chiku/i, id: 'BK029' },
        { rx: /आम\s*की|mango/i, id: 'BK022' },
        { rx: /अनार|pomegranate/i, id: 'BK023' },
        { rx: /अंगूर|grape/i, id: 'BK024' },
        { rx: /सरसों|mustard/i, id: 'BK020' },
        { rx: /वेबसाइट|ai\s*वेबसाइट/i, id: 'BK006' },
        { rx: /vip|प्रो|सदस्यता/i, id: 'SUB001' }
      ];
      for (const m of kwMap) {
        if (m.rx.test(q)) {
          const bk = books.find(b => b.id === m.id);
          if (bk) {
            return renderOut(
              `📖 ${bk.id} — ${bk.title || bk.name}`,
              `📚 **${bk.title || bk.name} (${bk.id}):**\n• **कीमत:** मात्र **₹${bk.price || 99}** *(MRP ₹${bk.mrp || 299})*\n• **विवरण:** ${(bk.description || 'सम्पूर्ण वैज्ञानिक एवं व्यावहारिक ई-बुक व ऑडियो गाइड।').slice(0, 260)}`,
              [
                { text: `📖 ${bk.id} अभी खरीदें / देखें`, url: `/ebooks/book-landing.html?id=${bk.id}`, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
                { text: '📚 सभी 18 ई-बुक्स देखें', query: 'सभी ई-बुक्स की पूरी लिस्ट दिखाओ' }
              ],
              'agri',
              'book_match_' + bk.id
            );
          }
        }
      }

      // Full catalog list (all 18!)
      if (/(?:कौन|लिस्ट|list|सभी|कितनी|पूरी|उपलब्ध|available|दाम|कीमत|दिखाओ)/i.test(q)) {
        const lines = books.map((b, i) => `${i + 1}. **${b.id}** — ${b.title || b.name} *(₹${b.price || 99})*`).join('\n');
        return renderOut(
          `📚 आरोग्यम इंडिया लाइव ई-बुक लाइब्रेरी (कुल ${books.length} ई-बुक्स व ${bundles.length} बंडल)`,
          `हमारे डिजिटल पुस्तकालय में वर्तमान में **कुल ${books.length} ई-बुक्स/सदस्यता** एवं **${bundles.length} कॉम्बो बंडल** उपलब्ध हैं:\n\n${lines}\n\n💡 किसी भी किताब को नाम या कोड (जैसे **BK025**) लिखकर विस्तार से पूछें।`,
          [
            { text: '🛍️ ई-बुक स्टोर खोलें', url: '/ebooks/ebook.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
            { text: '🎁 3 कॉम्बो बंडल देखें', query: 'कॉम्बो बंडल के बारे में बताओ' }
          ],
          'agri',
          'all_18_books_catalog'
        );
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

    if (/(?:बहीखाता|bahi\s*khata|khata\s*book)/i.test(q) && /(?:प्रपोजल|प्रस्ताव|proposal|बिल|bill|प्रोडक्ट|आंशिक|partial|डिलीवरी|edit|एडिट)/i.test(q)) {
      return renderOut(ext.bahikhata_pro.title, ext.bahikhata_pro.body, [
        { text: '📒 बहीखाता प्रो खोलें', url: '/pages/myteam-bahikhata.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
        { text: '📞 Follow-up पेज खोलें', url: '/pages/myteam-followup.html', isExternal: true }
      ], 'business', 'bahikhata_pro_2026_guide');
    }

    if (/(?:to-?do|टू-?डू|मिशन\s*स्कोर|live\s*score|एक\s*लाइन.*बटन|24\s*घंटे.*फॉलो|follow-?up)/i.test(q) && /(?:todo|to-do|स्कोर|score|819250|8,19,250|मिशन|बटन|पेज|फॉलो)/i.test(q)) {
      return renderOut(ext.todo_and_followup.title, ext.todo_and_followup.body, [
        { text: '🎯 To-Do कार्य डायरी खोलें', url: '/pages/myteam-todo.html', isExternal: true, style: 'background:#2563eb;color:#fff;font-weight:900;' },
        { text: '📲 Follow-up खोलें', url: '/pages/myteam-followup.html', isExternal: true }
      ], 'business', 'todo_followup_2026_guide');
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

  function handleSmartBiofitAndEstimate(q) {
    const rules = cache.ext?.biofit_core_rules;
    if (!rules) return false;

    const asksEstimate = /(?:एस्टीमेट|estimate|खर्च|खर्चा|बजट|लागत|kitna.*lagega|कितनी\s*दवा|पर\s*एकड़|प्रति\s*हेक्टेयर|टंकी|पंप\s*लगेंगे)/i.test(q) &&
      /(?:एकड़|हेक्टेयर|बीघा|फसल|खेत|बायोफिट|स्टिमरिच|शेत|रैप|लार्विसाइड|एंटीवायरल|मिक्स\s*रूट|npk|प्रो\s*स्टिमरिच|गेहूं|चना|सरसों|धान|मिर्च|टमाटर|आलू|प्याज|लहसुन|ग्रोथ|पीलापन|इल्ली|फफूंद|वायरस)/i.test(q);

    const asksSpecificBiofit = /(?:कुकड़ा|leaf\s*curl|एंटीवायरल|antiviral|मिक्स\s*रूट|mix\s*root|प्रो\s*स्टिमरिच|pro\s*stimrich|biofit\s*npk|बायोफिट\s*npk|npk.*हेक्टेयर|n.*p.*k.*उपलब्धता|रैप-?अप.*(?:किस|साथ|बायो\s*99|फफूंद)|(?:ग्रोथ|पीलापन|पैदावार|बढ़वार).*(?:स्टिमरिच|बायो\s*99|शेत|फोटो|फसल|पौध|क्या\s*डाल|kya\s*dal|दवा|dawa|कम\s*(?:है|h\b)|उपाय|इलाज|बढ़ाने|पीलापन)|(?:फूल|फल).*(?:बढ़ाने|नहीं\s*आ)|शेत.*(?:ग्रोथ|पैदावार|पीलापन)|सही\s*मिश्रण)/i.test(q);

    if (!asksEstimate && !asksSpecificBiofit) return false;

    const area = parseArea(q);
    const crop = detectCropLabel(q);
    const pumpsPerAcre = 8; // standard 15L pumps per acre for thorough coverage
    const totalPumps = Math.max(1, Math.round(area.acres * pumpsPerAcre));

    const wantGrowth = /(?:ग्रोथ|बढ़वार|पीलापन|पीली|कल्ले|फुटाव|स्टिमरिच|पैदावार|yield)/i.test(q);
    const wantYieldShet = /(?:पैदावार|जड़|शेत|shet|yield|मिट्टी)/i.test(q);
    const wantVirus = /(?:कुकड़ा|वायरस|मरोड़|leaf\s*curl|एंटीवायरल)/i.test(q);
    const wantPest = /(?:इल्ली|सुंडी|लट|कीट|pest|लार्विसाइड)/i.test(q);
    const wantFungus = /(?:फफूंद|फंगस|रतुआ|झुलसा|ब्लाइट|गलन|उकठा|रैप)/i.test(q);
    const wantNPK = /(?:npk|एनपीके|नाइट्रोजन|फास्फोरस|पोटाश|nitrogen|phosphorus|potash)/i.test(q);
    const wantMixRoots = /(?:मिक्स\s*रूट|ह्यूमिक|humic)/i.test(q);
    const wantProStim = /(?:प्रो\s*स्टिमरिच|फूल|फल)/i.test(q);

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

    const title = `🌾 ${crop} (${area.acres} एकड़ / ${area.ha} हेक्टेयर) — स्मार्ट जैविक सलाह व पक्का एस्टीमेट`;
    const body = `राम-राम किसान साथी! 🙏 **${area.acres} एकड़ (${totalPumps} स्प्रे पंप @ 15L)** ${crop} के लिए सटीक वैज्ञानिक योजना:\n\n` +
      blocks.join('\n\n') +
      `\n\n💰 **स्मार्ट एस्टीमेट व आवश्यक पैक (आधिकारिक MRP):**\n${estLines}\n` +
      `• **अनुमानित कुल MRP:** **₹${totalMrp.toLocaleString('en-IN')}** *(आधिकारिक उपभोक्ता लाभ व विशेष बचत पात्रता पर उपलब्ध — नेटसर्फ ऐप / सलाहकार से संपर्क करें)*\n` +
      `• **प्रयोग सलाह:** स्प्रे हमेशा सुबह 9 से पहले या शाम 4 के बाद करें और पानी में Bio-99 सबसे अंत में डालें।`;

    return renderOut(title, body, [
      { text: '📲 दादा अवनीश जी से पक्का ऑर्डर / सलाह लें', url: 'https://wa.me/917974422572?text=' + encodeURIComponent(`नमस्ते! मुझे ${area.acres} एकड़ ${crop} के बायोफिट स्मार्ट एस्टीमेट व उपभोक्ता बचत के बारे में बात करनी है।`), isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' },
      { text: '🧪 मिक्स रूट्स (ह्यूमिक) जानकारी', query: 'जमीन में ह्यूमिक के लिए मिक्स रूट्स कैसे डालें' },
      { text: '🛡️ रैप-अप व Bio-99 मिलाने का नियम', query: 'रैप-अप किस उत्पाद के साथ मिलाएं' }
    ], 'agri', 'smart_biofit_estimate_v3');
  }

  // -------------------------------------------------------------------------
  // 6. MEDICAL REPORT, SKINCARE, MEN'S WELLNESS, PILES & 62 PRODUCTS LOOKUP
  // -------------------------------------------------------------------------
  function handleHealthSkinAnd62Products(q) {
    const ext = cache.ext || {};

    // A. Medical Reports (CBC, Sugar/HbA1c, LFT, KFT, Lipid, Thyroid, Vitamin D + live clinical ranges)
    const reports = ext.medical_reports_guide || [];
    const looksLikeReportAsk = /(?:रिपोर्ट|report|cbc|hba1c|lft|kft|sgot|sgpt|bilirubin|creatinine|lipid|cholesterol|thyroid|tsh|प्लेटलेट|हीमोग्लोबिन|फास्टिंग\s*शुगर|\bhb\b\s*\d|\bsugar\b\s*\d|\btsh\b\s*\d|\bsgpt\b\s*\d)/i.test(q);
    if (looksLikeReportAsk) {
      const matchedReps = reports.filter(rep =>
        rep.keys.some(k => q.includes(k)) ||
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

    // B. Swapanadosh / Men's Wellness (Vitthal Dutonde 6-retry bug FIX!)
    if (/(?:स्वप्नदोष|स्वपनदोष|सपना\s*दोष|swapna|sawpana|मर्दाना\s*कमजोरी|मेन्स\s*वेलनेस|men.?s\s*wellness)/i.test(q)) {
      return renderOut(
        '🌿 पुरुष स्वास्थ्य व स्वप्नदोष — नेचुरामोर मेन्स वेलनेस एवं जीवनशैली सुधार',
        `नमस्ते साथी! 🙏 स्वप्नदोष (Nightfall) या शारीरिक थकान एक सामान्य व पूरी तरह ठीक होने वाली समस्या है। इसमें भ्रम या डर के बजाय सही पोषण अपनाएँ:\n\n` +
        `1. 💊 **नेचुरामोर मेन्स वेलनेस (Men's Wellness 30 कैप्सूल - MRP ₹620):** अश्वगंधा, शिलाजीत, सफ़ेद मूसली व कौंच बीज युक्त 100% आयुर्वेदिक कैप्सूल — रात को भोजन के बाद **1 कैप्सूल गुनगुने दूध या पानी** के साथ लें।\n` +
        `2. 🥛 **नेचुरामोर एक्टिव (400g - MRP ₹1,450):** नसों की कमजोरी व थकान मिटाने के लिए सुबह 1 चम्मच गुनगुने दूध में।\n` +
        `3. 🧘 **दैनिक जीवनशैली नियम:** रात को सोने से 1 घंटे पहले मोबाइल बंद करें, तला-भुना व अधिक मिर्च-मसाला कम करें, और सुबह हल्का व्यायाम/कपालभाति करें।\n\n✨ *आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध।*`,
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

    if (/(?:जोड़|घुटने|joint\s*care|मस्कुलर\s*पेन|pain\s*(?:cream|gel))/i.test(q) && /(?:दवा|प्रोडक्ट|क्या\s*लें|इलाज|कीमत|कैसे)/i.test(q)) {
      return renderOut(
        '🦴 जोड़ों व घुटनों के दर्द — नेचुरामोर जॉइंट केयर + मस्कुलर पेन जेल/क्रीम',
        `नमस्ते साथी! 🙏 जोड़ों, कमर व घुटनों के दर्द के लिए सबसे सटीक संयोजन:\n\n` +
        `1. 💊 **अंदरूनी मरम्मत — Joint Care New (30 कैप्सूल - MRP ₹450):** 1 कैप्सूल सुबह व 1 शाम भोजन के 30 मिनट बाद गुनगुने पानी से (कार्टिलेज व ग्रीस पोषण हेतु)।\n` +
        `2. 🧴 **तुरंत बाहरी राहत — Muscular Pain Relief & Instant Injury Care Gel (MRP ₹175) / Herbs & More Pain Cream:** प्रभावित हिस्से पर हल्के हाथ से दिन में 2-3 बार लगाएं (ज्यादा रगड़ें नहीं)।\n` +
        `3. 🥛 **हड्डियों की मजबूती:** रात को गुनगुने दूध में **नेचुरामोर ओरिजिनल/विमेन** 1 चम्मच लें।`,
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

    // F. Full 62 Products Dynamic Search ("62 उत्पाद / नेटसर्फ के सभी प्रोडक्ट / श्रेणी लिस्ट")
    const products = cache.products || [];
    const asksCategoryList = /(?:कृषि|बायोफिट|स्वास्थ्य|नेचुरामोर|स्किन|हर्ब्स|पशु|एक्वा|होम\s*केयर).*(?:सभी\s*प्रोडक्ट|उत्पादों\s*की\s*लिस्ट|प्रोडक्ट\s*लिस्ट|प्रोडक्ट\s*बताओ)/i.test(q);
    const asksCatalog62 = asksCategoryList || /(?:62\s*(?:उत्पाद|प्रोडक्ट|product)|सभी\s*(?:उत्पाद|प्रोडक्ट|product)|संपूर्ण\s*प्रोडक्ट|प्रोडक्ट\s*(?:लिस्ट|सूची)|नेट्सर्फ\s*का\s*कौन\s*सा\s*प्रोडक्ट)/i.test(q);
    if (asksCatalog62 && products.length > 0) {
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

      if (/पूरी\s*लिस्ट|62\s*(?:उत्पाद|प्रोडक्ट)|सभी\s*62/i.test(q)) {
        const allLines = products.map((p, idx) => `${idx + 1}. **${p.name}** *(₹${p.mrp})*`).join(' • ');
        return renderOut(
          `🛍️ संपूर्ण ${products.length} नेट्सर्फ / आरोग्यम उत्पादों की लाइव सूची`,
          `${allLines}\n\n💡 किसी भी प्रोडक्ट का नाम व *"कीमत / डोज़"* लिखकर पूरा विवरण पूछें (*आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध*)।`,
          [
            { text: '🌾 कृषि (Biofit) उत्पाद', query: 'कृषि के सभी बायोफिट प्रोडक्ट बताओ' },
            { text: '🩺 स्वास्थ्य (Naturamore) उत्पाद', query: 'स्वास्थ्य के सभी नेचुरामोर प्रोडक्ट बताओ' },
            { text: '✨ स्किन व Herbs उत्पाद', query: 'हर्ब्स एंड मोर सभी प्रोडक्ट बताओ' }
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

    // Specific product name match inside 62 products JSON
    if (products.length > 0 && /(?:कीमत|rate|price|mrp|डोज|dose|कैसे\s*इस्तेमाल|कैसे\s*लें|कैसे\s*खाएं|जानकारी|फायदे)/i.test(q)) {
      const cleanedTerms = q.replace(/(?:कीमत|रेट|price|mrp|डोज|dose|कैसे|इस्तेमाल|उपयोग|लें|खाएं|बताओ|बताएं|जानकारी|फायदे|क्या|है|का|की|के|में)/gi, ' ').trim().split(/\s+/).filter(w => w.length >= 3);
      if (cleanedTerms.length > 0) {
        let bestP = null;
        let bestScore = 0;
        for (const p of products) {
          const hay = `${p.name || ''} ${p.tagline || ''} ${p.description || ''}`.toLowerCase();
          let sc = 0;
          for (const t of cleanedTerms) if (hay.includes(t)) sc++;
          if (sc > bestScore) { bestScore = sc; bestP = p; }
        }
        if (bestP && bestScore >= 1 && (cleanedTerms.some(t => (bestP.name || '').toLowerCase().includes(t)) || bestScore >= 2)) {
          const isWrap = /wrap|रैप/i.test(bestP.name || '');
          const extraNote = isWrap ? `\n\n⚠️ **सख्त नियम:** **Wrap-Up को केवल Bio-99 के साथ ही डालें**, किसी अन्य उत्पाद के साथ न मिलाएं!` : '';
          return renderOut(
            `📦 ${bestP.name} — आधिकारिक विवरण (MRP ₹${bestP.mrp})`,
            `✅ **${bestP.name} (${bestP.category || 'Aarogyam / Netsurf'}):**\n\n` +
            `• **एमआरपी (MRP):** **₹${bestP.mrp}** *(आधिकारिक उपभोक्ता लाभ व विशेष बचत उपलब्ध)*\n` +
            `• **सही डोज़ / प्रयोग विधि:** ${bestP.dose || bestP.dosage || 'पैकिंग निर्देश अनुसार प्रयोग करें।'}\n` +
            `${bestP.benefits ? `• **प्रमुख लाभ:** ${String(bestP.benefits).slice(0, 220)}` : ''}${extraNote}`,
            [
              { text: '🛍️ स्टोर में उत्पाद देखें', url: '/store.html', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' }
            ],
            bestP.category === 'agri' ? 'agri' : (bestP.category === 'cattle' ? 'pashu' : 'health'),
            'product_62_lookup_' + (bestP.id || 'item')
          );
        }
      }
    }

    return false;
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
  // MASTER ROUTER
  // -------------------------------------------------------------------------
  function handleQuery(cleanQ, rawQ, directives) {
    const q = normalizeVoiceAndSlang(rawQ || cleanQ || '');
    if (!q || q.length < 2) return false;

    // Kick off load if not yet ready (in browser, preloaded on boot)
    if (!cache.loaded) ensureDataLoaded();

    if (handleLibraryAccessHelp(q)) return true;
    if (handleDownlineAndShareIdLookup(q)) return true;
    if (handleBooksAndBundles(q)) return true;
    if (handleApp2026Features(q)) return true;
    // Run Mixed Multi-Topic ONLY if it spans non-estimate or multiple domains; keep single-crop multi-symptom estimates unified!
    const hasCrossDomain = /(?:शुगर|मधुमेह|जोड़ों|घुटने|स्किन|पिम्पल|बहीखाता|ac\s*radar|power|ई-बुक|बंडल)/i.test(q) && /(?:गेहूं|चना|सरसों|फसल|पीलापन|इल्ली|फफूंद|कुकड़ा|एस्टीमेट|बहीखाता|radar|power)/i.test(q);
    if (hasCrossDomain && handleMixedMultiTopics(q, rawQ)) return true;
    if (handleSmartBiofitAndEstimate(q)) return true;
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
