/**
 * ============================================================================
 * SAKHI AI — STANDALONE TEAM, TARGET & SYMBIOTIC LEAD CONVERSION BRIDGE (v2.0)
 * Compliance: SAKHI_MANAS.md (Rule 1 & 2 Modular JSON-Driven, Zero-Egress, Add-on Safe)
 * Purpose:
 *   1. User's 15-Day Cycle Targets, Team 1/2, G1 Members & Pending Amounts
 *   2. Survey Diary & Recent Referral Leads (Zero-Egress local + incremental sync)
 *   3. 4-Button Share Lead Form Links & Free Lead Hub (/pages/myteam-leads.html)
 *   4. Human-Like Conversational Onboarding & Symbiotic Lead Conversion Flow
 *      driven dynamically by /data/sakhi-lead-conversion-flow.json, gently
 *      guiding visitors to verified Introducer WhatsApp/Call conversion.
 * ============================================================================
 */
(function (window) {
  'use strict';

  const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  const HDRS = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' };

  let conversionFlowCache = null;
  let conversionFlowPromise = null;
  let leadWelcomeInFlight = false;
  let leadWelcomeRendered = false;

  function cleanMob10(v) {
    const d = String(v || '').replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : d;
  }

  function getUser() {
    let mob = '';
    let name = '';
    let shareId = '';
    try {
      const u = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      const p = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}');
      mob = cleanMob10(localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_phone') || localStorage.getItem('aarogyam_user_phone') || localStorage.getItem('sakhi_user_phone') || u.mobile || p.mobile || '');
      name = u.full_name || p.name || localStorage.getItem('aarogyam_user_name') || localStorage.getItem('aim_user_name') || 'आरोग्यम साथी';
      shareId = String(u.share_id || p.share_id || localStorage.getItem('user_share_id') || localStorage.getItem('aarogyam_user_share_id') || '').trim().toUpperCase();
      if (shareId === 'AI000004' && mob && mob !== '7974422572') shareId = '';
      if (!shareId && mob.length === 10) {
        if (window.V1_SESSION && typeof window.V1_SESSION.getUnifiedShareId === 'function') {
          const v1Sid = String(window.V1_SESSION.getUnifiedShareId() || '').trim().toUpperCase();
          if (v1Sid && !(v1Sid === 'AI000004' && mob !== '7974422572')) shareId = v1Sid;
        }
        if (!shareId) shareId = (mob === '7974422572') ? 'AI000004' : ('AI' + mob.slice(-6));
      }
    } catch (_) { }
    const isGuest = !mob || mob.length !== 10;
    return { mobile: mob, name: name, shareId: isGuest ? 'GUEST' : shareId.toUpperCase(), isGuest };
  }

  function getActiveLeadHandoff() {
    try {
      const raw = JSON.parse(localStorage.getItem('SAKHI_LEAD_HANDOFF_V1') || 'null');
      if (raw && raw.visitorName && (!raw.ts || (Date.now() - Number(raw.ts) <= 24 * 60 * 60 * 1000))) {
        return raw;
      }
    } catch (_) { }
    // Resilient URL-parameter fallback for Facebook/Instagram WebViews if localStorage wasn't preserved
    try {
      const p = new URLSearchParams(window.location.search || '');
      if (p.get('lead_welcome') === '1') {
        const vname = (p.get('vname') || '').trim();
        const topic = (p.get('topic') || 'agri').trim().toLowerCase();
        const dist = (p.get('dist') || '').trim();
        const need = (p.get('need') || '').trim();
        const spId = (p.get('share_id') || 'AI000004').trim();
        const spName = (p.get('spname') || 'आरोग्यम सलाहकार').trim();
        const spMob = cleanMob10(p.get('spmob') || '') || '7974422572';
        if (vname || topic) {
          return {
            visitorName: vname || 'साथी',
            district: dist,
            state: '',
            topic: topic || 'agri',
            topicLabel: topic || 'agri',
            need: need || 'संपूर्ण मार्गदर्शन',
            sponsorName: spName,
            sponsorMobile: spMob,
            sponsorShareId: spId,
            ts: Date.now()
          };
        }
      }
    } catch (_) { }
    return null;
  }

  function getEffectiveAdvisorContext() {
    const handoff = getActiveLeadHandoff();
    const user = getUser();
    if (handoff) {
      return {
        isLeadJourney: true,
        visitorName: handoff.visitorName || user.name || 'साथी',
        place: [handoff.district, handoff.state].filter(Boolean).join(', ') || 'आपके क्षेत्र',
        topic: String(handoff.topic || 'agri').toLowerCase(),
        need: handoff.need || handoff.topicLabel || 'संपूर्ण मार्गदर्शन',
        sponsorName: handoff.sponsorName || 'अधिकृत आरोग्यम सलाहकार',
        sponsorMob: cleanMob10(handoff.sponsorMobile) || '7974422572',
        sponsorShareId: handoff.sponsorShareId || 'AI000004'
      };
    }
    let cachedAdv = {};
    try { cachedAdv = JSON.parse(localStorage.getItem('aim_cached_sakhi_advisor') || '{}'); } catch (_) { }
    const spMob = cleanMob10(cachedAdv.phone || localStorage.getItem('aarogyam_upline_phone') || '7974422572') || '7974422572';
    return {
      isLeadJourney: false,
      visitorName: user.name || 'साथी',
      place: 'आपके क्षेत्र',
      topic: 'agri',
      need: 'संपूर्ण मार्गदर्शन',
      sponsorName: cachedAdv.name || 'अधिकृत आरोग्यम सलाहकार',
      sponsorMob: spMob,
      sponsorShareId: cachedAdv.shareId || 'AI000004'
    };
  }

  function fillTemplate(str, ctx) {
    return String(str || '')
      .replace(/\{\{visitorName\}\}/g, ctx.visitorName || 'साथी')
      .replace(/\{\{place\}\}/g, ctx.place || 'आपके क्षेत्र')
      .replace(/\{\{need\}\}/g, ctx.need || 'संपूर्ण मार्गदर्शन')
      .replace(/\{\{sponsorName\}\}/g, ctx.sponsorName || 'अधिकृत आरोग्यम सलाहकार')
      .replace(/\{\{sponsorMob\}\}/g, ctx.sponsorMob || '7974422572')
      .replace(/\{\{sponsorShareId\}\}/g, ctx.sponsorShareId || 'AI000004');
  }

  async function loadLeadConversionFlow() {
    if (conversionFlowCache) return conversionFlowCache;
    if (conversionFlowPromise) return conversionFlowPromise;
    conversionFlowPromise = (async () => {
      try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 2200) : null;
        const res = await fetch('/data/sakhi-lead-conversion-flow.json?v=20261229_v860', {
          signal: controller ? controller.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (res && res.ok) {
          conversionFlowCache = await res.json();
          return conversionFlowCache;
        }
      } catch (_) { }
      return null;
    })();
    return conversionFlowPromise;
  }

  function buildIntroducerChips(ctx, customInquiry) {
    const inq = customInquiry ? `\nमेरा सवाल/रुचि: ${customInquiry}` : `\nविषय: ${ctx.need}`;
    const waText = `नमस्ते ${ctx.sponsorName} जी! 🙏 मैं ${ctx.visitorName} (${ctx.place}) हूँ। मैंने अभी आपके आरोग्यम लिंक (${ctx.topic}) से जुड़कर सखी AI पर पूरी जानकारी देखी है।${inq}\nकृपया मुझे आगे सही उत्पाद/शुरुआत के लिए मार्गदर्शन दें।`;
    const introWaUrl = `https://wa.me/91${ctx.sponsorMob}?text=${encodeURIComponent(waText)}`;
    return [
      { text: `💬 ${ctx.sponsorName} जी (${ctx.sponsorMob}) को WhatsApp करें`, url: introWaUrl, isExternal: true, style: 'background:#25D366;color:#fff;font-weight:900;' },
      { text: `📞 सीधे कॉल करें (${ctx.sponsorMob})`, url: `tel:+91${ctx.sponsorMob}`, isExternal: true, style: 'background:#0284c7;color:#fff;font-weight:900;' }
    ];
  }

  function getCurrentCycleKey() {
    try {
      const cfg = JSON.parse(localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG') || '{}');
      if (cfg.active_cycle_key) return cfg.active_cycle_key;
    } catch (_) { }
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    if (d >= 5 && d <= 20) return `${y}-${String(m).padStart(2, '0')}-C1`;
    let cmY = y, cmM = m;
    if (d < 5) { cmM -= 1; if (cmM < 1) { cmM = 12; cmY -= 1; } }
    return `${cmY}-${String(cmM).padStart(2, '0')}-C2`;
  }

  async function fetchCachedTeamSnapshot(user) {
    const cycleKey = getCurrentCycleKey();
    const memCacheKey = `SAKHI_TEAM_SNAP_${user.mobile}_${cycleKey}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(memCacheKey) || 'null');
      if (cached && (Date.now() - cached.ts < 5 * 60 * 1000)) {
        return { snapshot: cached.data, cycleKey, fromCache: true };
      }
    } catch (_) { }

    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/fn_get_radar_tree_snapshot`, {
        method: 'POST',
        headers: HDRS,
        body: JSON.stringify({ p_member_mobile: user.mobile, p_cycle_key: cycleKey })
      });
      if (res.ok) {
        const snap = await res.json();
        try { sessionStorage.setItem(memCacheKey, JSON.stringify({ ts: Date.now(), data: snap })); } catch (_) { }
        return { snapshot: snap, cycleKey, fromCache: false };
      }
    } catch (_) { }
    return { snapshot: null, cycleKey, fromCache: false };
  }

  function getLocalDiaryAndReferrals(user) {
    let diary = [];
    try {
      diary = JSON.parse(localStorage.getItem(`AAROGYAM_SMART_DIARY_ENTRIES_${user.mobile}`) || '[]');
      if (!Array.isArray(diary)) diary = [];
    } catch (_) { diary = []; }
    let refCache = [];
    try {
      const rc = JSON.parse(localStorage.getItem(`FLG_REF_CACHE_V4_${user.mobile}`) || localStorage.getItem(`FLG_REF_CACHE_${user.mobile}`) || 'null');
      if (rc && Array.isArray(rc.rows)) refCache = rc.rows;
    } catch (_) { }
    return { diary, refCache };
  }

  function matchSymbioticRule(rawText, isLeadCtx) {
    const q = String(rawText || '').trim();
    if (!q) return null;
    if (/^लीड गाइड/i.test(q)) return q;
    // Allow natural conversion/buyer-intent triggers even outside lead_welcome
    if (/(?:असली\s*(?:उत्पाद|प्रोडक्ट|सामान).*(?:कहां|कैसे|मंगवा|मिलेगा)|सलाहकार.*नंबर|बात\s*करनी\s*है.*सलाहकार)/i.test(q)) return q;
    if (!isLeadCtx) return null;
    if (/(?:एकड़.*खर्च|लागत.*मुनाफा|कितना खर्च|आधा एकड़ डेमो|सही स्प्रे क्रम|कितने दिन में असर|1-3 पशु|बड़ा फार्म.*डेयरी|दूध.*फैट.*खर्च|डॉक्टर की दवा.*सुरक्षित|साइड इफेक्ट|कितने महीने.*कोर्स|कम बजट|21 दिन.*ग्लो|पार्लर.*सैलून|पहले महीने.*कमाई|टाइम कम|समय कम|बोलना नहीं आता|कैसे ज्वाइन|आईडी कैसे शुरू)/i.test(q)) {
      return q;
    }
    return null;
  }

  function matchesTeamTargetOrLeadQuery(q) {
    const text = String(q || '').toLowerCase();
    if (!text) return null;
    const isLeadCtx = Boolean(getActiveLeadHandoff());
    if (matchSymbioticRule(q, isLeadCtx)) {
      return 'lead_symbiotic';
    }
    if (/(?:नेटवर्क|network|टीम|team|डाउनलाइन|downline|g1).*(?:टारगेट|target|कितना|बाकी|बचा|स्टेटस|स्थिति|रिपोर्ट|जानकारी|पूरा|अचीव)/i.test(text) ||
      /(?:मेरा|हमारा)\s*(?:टारगेट|target|बिज़नेस|turnover).*(?:कितना|बाकी|बचा|हुआ)/i.test(text) ||
      /(?:किसका|किसके|कौ?न)\s*(?:टारगेट|target).*(?:बाकी|बचा|अधूरा)/i.test(text)) {
      return 'team_targets';
    }
    if (/(?:फ्री\s*लीड|free\s*lead|लीड\s*जनरेशन|lead\s*gen|नई\s*लीड|नए\s*ग्राहक\s*खोज|ऑटो\s*रेफरल|लीड\s*फ़ॉर्म|lead\s*form|4\s*बटन|5\s*बटन|पांच\s*बटन|सर्च\s*कोटा|कोटा\s*कितना|geoapify|openstreetmap|social\s*web|farmer\s*fpo|थोक\s*पेस्ट|इनएक्टिव\s*ब्लर)/i.test(text)) {
      return 'lead_hub';
    }
    if (/(?:डायरी|diary|सर्वे|survey|फॉलो\s*अप\s*सूची).*(?:कौन|कितने|नाम|लिस्ट|लीड|आज|फॉलो|कहां|अलग)/i.test(text)) {
      return 'diary_leads';
    }
    return null;
  }

  function findBestSymbioticNode(flowData, rawQuery, ctxTopic) {
    const nodes = (flowData && Array.isArray(flowData.symbiotic_nodes)) ? flowData.symbiotic_nodes : [];
    const q = String(rawQuery || '').toLowerCase();
    for (const node of nodes) {
      const pats = Array.isArray(node.patterns) ? node.patterns : [];
      for (const p of pats) {
        try {
          if (new RegExp(p, 'i').test(q)) return node;
        } catch (_) {
          if (q.includes(String(p).toLowerCase())) return node;
        }
      }
    }
    return nodes.find(n => n.id === 'universal_order_advisor') || nodes.find(n => n.topic === ctxTopic) || nodes[0] || null;
  }

  async function renderSymbioticNodeResponse(rawQuery) {
    const ctx = getEffectiveAdvisorContext();
    const render = window.renderCrispSpecialBox;
    if (typeof render !== 'function') return false;

    const flowData = await loadLeadConversionFlow();
    const node = findBestSymbioticNode(flowData, rawQuery, ctx.topic);
    if (!node) return false;

    const title = fillTemplate(node.title, ctx);
    const introBtns = buildIntroducerChips(ctx, rawQuery);
    const nodeChips = (Array.isArray(node.chips) ? node.chips : []).map(c => ({
      text: fillTemplate(c.text, ctx),
      query: c.query ? fillTemplate(c.query, ctx) : undefined,
      url: c.url ? fillTemplate(c.url, ctx) : undefined,
      isExternal: Boolean(c.isExternal),
      style: c.style || ''
    }));

    const advisorFooter = `\n\n👨‍💼 **सीधे ${ctx.sponsorName} जी (${ctx.sponsorMob}) से जुड़ें:**\n` +
      `👉 *नीचे हरा WhatsApp या नीला Call बटन दबाते ही आपका नाम व सवाल सीधे ${ctx.sponsorName} जी तक पहुँच जाएगा!*`;

    const fullBody = fillTemplate(node.body, ctx) + advisorFooter;
    const catTag = (node.topic === 'network' || node.topic === 'all') ? 'business' : node.topic;
    render(title, fullBody, [...introBtns, ...nodeChips], catTag, 'sakhi_symbiotic_' + (node.id || 'node'));
    return true;
  }

  function buildAndRenderResponse(kind, rawQuery) {
    const user = getUser();
    const render = window.renderCrispSpecialBox;
    if (typeof render !== 'function') return false;

    if (kind === 'lead_symbiotic') {
      renderSymbioticNodeResponse(rawQuery);
      return true;
    }

    if (kind === 'lead_hub') {
      if (user.isGuest) {
        render('🔎 Free Lead Generation व अपना रेफ़रल लिंक पाएं',
          'अपनी व्यक्तिगत **Share ID** से लीड जनरेशन फ़ॉर्म शेयर करने और नई लीड्स अपने नाम के अंतर्गत जोड़ने के लिए पहले लॉगिन/रजिस्टर करें।',
          [
            { text: '🔐 अभी लॉगिन करें / My Team खोलें', url: '/pages/myteam-leads.html', isExternal: true, style: 'background:#1d4ed8;color:#fff;font-weight:900;' }
          ],
          'business',
          'sakhi_free_lead_hub_guest'
        );
        return true;
      }
      const origin = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : 'https://aarogyamindia.online';
      const formUrl = `${origin}/free-lead-form.html?share_id=${encodeURIComponent(user.shareId)}`;
      const { diary, refCache } = getLocalDiaryAndReferrals(user);
      const linkLeads = refCache.filter(x => x && x.origin !== 'search');
      const searchLeads = refCache.filter(x => x && x.origin === 'search');
      const activeCnt = linkLeads.filter(x => x.memberActive).length;
      const inactiveCnt = Math.max(0, linkLeads.length - activeCnt);

      const body = `राम-राम **${user.name} जी**! 🙏 **Free Lead Generation Hub** के सभी 3 टैब और नए नियम अब पूरी तरह सक्रिय हैं:\n\n` +
        `1️⃣ **टैब 1 — रेफ़रल लीड शेयर व 5 कस्टम बैनर (` + `All / कृषि / स्वास्थ्य / ब्यूटी / बिज़नेस` + `):**\n   👉 ${formUrl}\n   *(इस लिंक से जुड़ने वाले व्यक्ति का **profiles + referrals + surveys** में तुरंत पूरा खाता बन जाता है, और पहले से जुड़े यूज़र का फॉर्म अपने-आप 1-क्लिक में भर जाता है!)*\n\n` +
        `2️⃣ **टैब 2 — 5 बटन स्मार्ट लीड सर्च (केवल मोबाइल नंबर वाली लीड्स):**\n` +
        `   • **OpenStreetMap**, **Geoapify** (शुद्ध श्रेणियाँ व लैंडलाइन अलगाव), **Farmer / FPO**, **Google Maps** (नक्शा + थोक/Bulk मल्टी-नंबर पेस्ट एक्सट्रैक्टर) व **Social / Web (∞ असीमित)**।\n` +
        `   • **कोटा नियम:** Inactive ID (` + `5/दिन • Geoapify 2` + `), Active ID (` + `100/दिन • Geoapify 15` + `), Admin (` + `∞` + `)। बिना नंबर मिले कोटा कभी नहीं कटता!\n\n` +
        `3️⃣ **टैब 3 — फॉलो-अप सूची (Share ID बनाम खोज लीड अलग-अलग, 15/पेज):**\n` +
        `   • Share ID रेफ़रल: **${linkLeads.length}** *(🟢 Active: ${activeCnt} • ⚪ Inactive: ${inactiveCnt})*\n` +
        `   • खोज (Maps / API) लीड्स: **${searchLeads.length}** *(सिर्फ़ Survey/डायरी में, अलग पिल फ़िल्टर)* • लोकल डायरी: **${diary.length}**`;

      render('🔎 Free Lead Generation, 5-बटन सर्च व फॉलो-अप गाइड', body, [
        { text: '🚀 Free Lead Generation खोलें', url: '/pages/myteam-leads.html', isExternal: true, style: 'background:#0f766e;color:#fff;font-weight:900;' },
        { text: '📝 अपना लीड फ़ॉर्म देखें', url: formUrl, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' },
        { text: '🎯 मेरी डायरी व फॉलो-अप दिखाओ', query: 'मेरी डायरी में कौन-कौन जुड़े हैं?' }
      ], 'business', 'sakhi_free_lead_hub');
      return true;
    }

    if (kind === 'diary_leads') {
      const { diary, refCache } = getLocalDiaryAndReferrals(user);
      const sourceList = refCache.length ? refCache : diary;
      const linkLeads = refCache.filter(x => x && x.origin !== 'search');
      const searchLeads = refCache.filter(x => x && x.origin === 'search');
      const activeCnt = linkLeads.filter(x => x.memberActive).length;
      const inactiveCnt = Math.max(0, linkLeads.length - activeCnt);

      const all = sourceList.slice(0, 8);
      const listTxt = all.length
        ? all.map((e, i) => {
            const tag = e.origin === 'search' ? '🗺️ खोज' : (e.memberActive ? '🟢 Active लिंक' : '⚪ Inactive लिंक');
            return `${i + 1}. **${e.name || e.mobile}** [${tag}] — ${e.filled_answer || e.need || e.place || 'लीड'}`;
          }).join('\n')
        : '• अभी लोकल डायरी खाली दिख रही है — नीचे **Free Lead Generation** खोलकर सिंक व नई लीड्स निकालें!';

      const summaryHdr = refCache.length
        ? `आपकी **Share ID: ${user.shareId}** में कुल **${refCache.length}** लीड्स सिंक हैं *(🔗 रेफ़रल: ${linkLeads.length} [🟢${activeCnt} / ⚪${inactiveCnt}] • 🗺️ खोज: ${searchLeads.length})*:\n\n`
        : `आपकी **Share ID: ${user.shareId}** से जुड़ी ताज़ा डायरी व रेफ़रल सूची:\n\n`;

      render(`📒 ${user.name} जी — Survey डायरी व रेफ़रल लीड्स`, `${summaryHdr}${listTxt}`, [
        { text: '🔎 Free Lead Generation व डायरी सिंक', url: '/pages/myteam-leads.html', isExternal: true, style: 'background:#0f766e;color:#fff;font-weight:900;' },
        { text: '🎯 स्मार्ट फ़ॉलो-अप खोलें', url: '/pages/myteam-followup.html', isExternal: true }
      ], 'business', 'sakhi_diary_leads_summary');
      return true;
    }

    // kind === 'team_targets'
    render(
      `🎯 लाइव टीम व साइकिल टारगेट जाँच — ${user.shareId}`,
      `नमस्ते **${user.name} जी**! 🙏 आपके वर्तमान साइकिल के **Team Target, Team 1 / Team 2, डायरेक्ट G1 और बाकी टारगेट** का विवरण निकाला जा रहा है...`,
      [
        { text: '🌳 My Team पूरा ट्री खोलें', url: '/pages/myteam.html', isExternal: true },
        { text: '🔎 Free Lead Generation हब', url: '/pages/myteam-leads.html', isExternal: true }
      ],
      'business',
      'sakhi_team_target_loading'
    );

    fetchCachedTeamSnapshot(user).then(({ snapshot, cycleKey }) => {
      if (!snapshot || !snapshot.self_target) return;
      const st = snapshot.self_target;
      const g1List = Array.isArray(snapshot.g1_members) ? snapshot.g1_members : [];
      const downline = Number(snapshot.total_downline_count) || 0;
      const totalTarget = Number(st.effective_total_target) || Number(st.watch_total_target) || 0;
      const ownTarget = (Number(st.self_target) || 0) + (Number(st.consumer_target) || 0);
      const team2Target = Number(st.team2_target) || 0;
      const totalAch = (Number(st.self_achieved) || 0) + (Number(st.consumer_achieved) || 0) + (Number(st.team2_achieved) || 0);
      const pending = Math.max(0, totalTarget - totalAch);
      const powerCf = Number(st.power_carry_forward) || 0;

      const topPendingG1 = g1List
        .map(m => {
          const tgt = Number(m.effective_total_target) || Number(m.watch_total_target) || 0;
          const ach = (Number(m.self_achieved) || 0) + (Number(m.consumer_achieved) || 0) + (Number(m.team2_achieved) || 0);
          return { name: m.member_name || m.member_mobile, tgt, ach, rem: Math.max(0, tgt - ach), mob: m.member_mobile };
        })
        .filter(x => x.tgt > 0 && x.rem > 0)
        .sort((a, b) => b.rem - a.rem)
        .slice(0, 6);

      const g1Lines = topPendingG1.length
        ? topPendingG1.map((g, i) => `${i + 1}. **${g.name}**: टारगेट ₹${g.tgt.toLocaleString('en-IN')} | बाकी **₹${g.rem.toLocaleString('en-IN')}**`).join('\n')
        : '• सभी प्रमुख G1 साथियों का डेटा My Team रडार में सक्रिय है।';

      const fullBody = `🎯 **लाइव नेटवर्क व टारगेट रिपोर्ट (${cycleKey}):**\n\n` +
        `✅ **${user.name} जी (${user.shareId}) का वर्तमान साइकिल हिसाब:**\n\n` +
        `• **कुल प्रभावी टारगेट:** ₹${totalTarget.toLocaleString('en-IN')} *(स्वयं/कंस्यूमर: ₹${ownTarget.toLocaleString('en-IN')} • वर्किंग Team 2: ₹${team2Target.toLocaleString('en-IN')})*\n` +
        `• **अचीव्ड बनाम बाकी:** अचीव्ड ₹${totalAch.toLocaleString('en-IN')} • **शेष लक्ष्य: ₹${pending.toLocaleString('en-IN')}**\n` +
        `• **पावर (Carry Forward):** ₹${powerCf.toLocaleString('en-IN')} • **नेटवर्क:** ${g1List.length} डायरेक्ट G1 / कुल ${downline} सदस्य\n\n` +
        `📌 **प्रमुख साथी जिनका टारगेट बाकी है (प्राथमिकता):**\n${g1Lines}`;

      window.renderCrispSpecialBox(
        `🎯 लाइव नेटवर्क व टारगेट रिपोर्ट (${cycleKey})`,
        fullBody,
        [
          { text: '🌳 My Team ट्री व टारगेट खोलें', url: '/pages/myteam.html', isExternal: true, style: 'background:#0052cc;color:#fff;font-weight:900;' },
          { text: '🔎 नई लीड निकालकर टारगेट भरें', url: '/pages/myteam-leads.html', isExternal: true, style: 'background:#0f766e;color:#fff;font-weight:900;' }
        ],
        'business',
        'sakhi_team_target_live'
      );
    });

    return true;
  }

  function installLeadConversionIntroducerBridge() {
    if (typeof window.renderCrispSpecialBox !== 'function' || window.renderCrispSpecialBox._leadIntroducerWrapped) return;
    const origRender = window.renderCrispSpecialBox;
    const wrapped = function (title, body, chips, category, boxId) {
      const handoff = getActiveLeadHandoff();
      const bId = String(boxId || '');
      let nextChips = Array.isArray(chips) ? chips.slice() : [];
      if (handoff && bId.indexOf('sakhi_lead_onboarding_') !== 0 && bId.indexOf('sakhi_symbiotic_') !== 0) {
        const ctx = getEffectiveAdvisorContext();
        const hasIntroWa = nextChips.some(c => c && c.url && String(c.url).includes(ctx.sponsorMob));
        if (!hasIntroWa) {
          const waBtns = buildIntroducerChips(ctx, title);
          nextChips.push(waBtns[0]);
        }
      }
      const res = origRender.call(this, title, body, nextChips, category, boxId);
      if (/^(sakhi_lead_onboarding_|sakhi_symbiotic_|sakhi_free_lead_hub|sakhi_diary_leads_summary|sakhi_team_target_)/.test(bId)) {
        try {
          setTimeout(() => {
            const wrap = document.getElementById('sakhiMessagesWrap');
            if (!wrap || !wrap.children || !wrap.children.length) return;
            const lastMsg = wrap.children[wrap.children.length - 1];
            if (lastMsg && typeof lastMsg.querySelectorAll === 'function') {
              lastMsg.querySelectorAll('.sakhi-followup-chip').forEach(btn => {
                if ((btn.textContent || '').includes('सर्च करके बताओ')) {
                  btn.style.display = 'none';
                }
              });
            }
          }, 0);
        } catch (_) { }
      }
      return res;
    };
    wrapped._leadIntroducerWrapped = true;
    window.renderCrispSpecialBox = wrapped;
  }

  function resolvePitchKey(topic, handoff) {
    const t = String(topic || (handoff && handoff.topic) || 'agri').toLowerCase();
    const needTxt = String((handoff && handoff.need) || '').toLowerCase();
    if (t === 'agri' && /(?:गाय|भैंस|पशु|दूध|फैट|डेयरी|dairy|milk|fat|cattle|pashu)/i.test(needTxt)) {
      return 'dairy';
    }
    if (t === 'dairy' || t === 'health' || t === 'beauty' || t === 'network' || t === 'all') {
      return t;
    }
    return 'agri';
  }

  async function renderLeadWelcomeCard(handoff, topic) {
    const ctx = getEffectiveAdvisorContext();
    let flowData = null;
    try { flowData = await loadLeadConversionFlow(); } catch (_) { }

    const wrap = (typeof document !== 'undefined') ? document.getElementById('sakhiMessagesWrap') : null;
    if (leadWelcomeRendered || (wrap && wrap.querySelector('.sakhi-msg-row'))) {
      leadWelcomeInFlight = false;
      window._sakhiLeadWelcomeInFlight = false;
      return;
    }

    const pitchKey = resolvePitchKey(topic, handoff);
    const pitches = (flowData && flowData.welcome_pitches) || {};
    const pitch = pitches[pitchKey] || pitches[topic] || pitches.agri || null;

    let headline = '';
    let bodyText = '';
    let pitchChips = [];

    if (pitch) {
      headline = fillTemplate(pitch.headline, ctx);
      const greeting = fillTemplate(pitch.human_greeting, ctx);
      const factsHead = fillTemplate(pitch.facts_title, ctx);
      const factLines = (Array.isArray(pitch.facts) ? pitch.facts : []).map(f => fillTemplate(f, ctx)).join('\n');
      const symAsk = fillTemplate(pitch.symbiotic_ask, ctx);
      bodyText = `${greeting}\n\n${factsHead}\n${factLines}\n\n${symAsk}`;
      pitchChips = (Array.isArray(pitch.chips) ? pitch.chips : []).map(c => ({
        text: fillTemplate(c.text, ctx),
        query: c.query ? fillTemplate(c.query, ctx) : undefined,
        url: c.url ? fillTemplate(c.url, ctx) : undefined,
        isExternal: Boolean(c.isExternal),
        style: c.style || ''
      }));
    } else {
      headline = `🌸 ${ctx.visitorName} जी (${ctx.place}) — आइए "${ctx.need}" का सही हल देखते हैं!`;
      bodyText = `नमस्ते **${ctx.visitorName} जी**! 🙏 आप **${ctx.sponsorName} जी (${ctx.sponsorShareId})** के आमंत्रण से जुड़े हैं। नीचे अपनी ज़रूरत चुनें या सीधे कोई सवाल पूछें — मैं एकदम आसान भाषा में मदद करूँगी!`;
    }

    try {
      const introEl = typeof document !== 'undefined' ? document.getElementById('sakhiAntigravityIntro') : null;
      if (introEl) introEl.remove();
    } catch (_) { }

    const fullCardBody = `${bodyText}\n\n🤝 *क्षेत्रीय मार्गदर्शक: ${ctx.sponsorName} (${ctx.sponsorShareId})*`;
    const boxCat = (pitchKey === 'network') ? 'business' : (pitchKey === 'dairy' ? 'agri' : pitchKey);

    try {
      leadWelcomeRendered = true;
      leadWelcomeInFlight = false;
      window._sakhiLeadWelcomeInFlight = false;
      window.renderCrispSpecialBox(
        headline,
        fullCardBody,
        pitchChips,
        boxCat,
        'sakhi_lead_onboarding_' + pitchKey
      );
    } catch (e) {
      leadWelcomeRendered = false;
      leadWelcomeInFlight = false;
      window._sakhiLeadWelcomeInFlight = false;
      window._sakhiLeadWelcomeHandled = false;
      console.error('Lead welcome render error:', e);
    }
  }

  function runLeadFormSakhiWelcome() {
    let params = null;
    try { params = new URLSearchParams(window.location.search || ''); } catch (_) { }
    if (!params || params.get('lead_welcome') !== '1') return false;
    const wrap = (typeof document !== 'undefined') ? document.getElementById('sakhiMessagesWrap') : null;
    if (leadWelcomeRendered || leadWelcomeInFlight || (wrap && wrap.querySelector('.sakhi-msg-row'))) return true;
    if (typeof window.renderCrispSpecialBox !== 'function' || !wrap) return false;

    const handoff = getActiveLeadHandoff();
    if (!handoff) return false;
    leadWelcomeInFlight = true;
    window._sakhiLeadWelcomeInFlight = true;
    window._sakhiLeadWelcomeHandled = true;

    const topic = String(handoff.topic || params.get('topic') || 'agri').toLowerCase();
    renderLeadWelcomeCard(handoff, topic);
    return true;
  }

  // Expose immediately at boot so renderInitialGreeting can call it even before SmartUpgradeV3 finishes
  window.SakhiTeamLeadBridge = {
    getUser,
    fetchCachedTeamSnapshot,
    matchesTeamTargetOrLeadQuery,
    runLeadFormSakhiWelcome,
    renderSymbioticNodeResponse
  };

  function installHook() {
    if (!window.SakhiSmartUpgradeV3 || typeof window.SakhiSmartUpgradeV3.handleQuery !== 'function') return false;
    installLeadConversionIntroducerBridge();
    runLeadFormSakhiWelcome();
    // Warm cache silently without blocking render
    if (getActiveLeadHandoff()) {
      loadLeadConversionFlow().catch(() => { });
    }
    if (window.SakhiDesiNLP && typeof window.SakhiDesiNLP.classify === 'function' && !window.SakhiDesiNLP._teamLeadBypassInstalled) {
      const origClassify = window.SakhiDesiNLP.classify.bind(window.SakhiDesiNLP);
      window.SakhiDesiNLP.classify = function (rawQuery) {
        if (matchesTeamTargetOrLeadQuery(rawQuery)) {
          return { query: rawQuery, tokenized: { raw: rawQuery, clean: String(rawQuery || '').toLowerCase() }, match: null, confidence: 0, isSovereignMatch: false, bypassReason: 'team_lead_bridge' };
        }
        return origClassify(rawQuery);
      };
      window.SakhiDesiNLP._teamLeadBypassInstalled = true;
    }
    if (window.SakhiConsultationFlow && !window.SakhiConsultationFlow._teamLeadBridgeWrapped) {
      const origFlowShould = window.SakhiConsultationFlow.shouldHandle;
      const origFlowHandle = window.SakhiConsultationFlow.handleQuery;
      if (typeof origFlowShould === 'function') {
        window.SakhiConsultationFlow.shouldHandle = function (cleanQ, rawQ) {
          if (matchesTeamTargetOrLeadQuery(rawQ || cleanQ)) return false;
          return origFlowShould.apply(this, arguments);
        };
      }
      if (typeof origFlowHandle === 'function') {
        window.SakhiConsultationFlow.handleQuery = function (cleanQ, rawQ) {
          const kind = matchesTeamTargetOrLeadQuery(rawQ || cleanQ);
          if (kind && buildAndRenderResponse(kind, rawQ || cleanQ)) {
            return true;
          }
          return origFlowHandle.apply(this, arguments);
        };
      }
      window.SakhiConsultationFlow._teamLeadBridgeWrapped = true;
    }
    if (window.SakhiSmartUpgradeV3._teamLeadBridgeInstalled) return true;
    const origHandle = window.SakhiSmartUpgradeV3.handleQuery;
    window.SakhiSmartUpgradeV3.handleQuery = function (cleanQ, rawQ, directives) {
      const kind = matchesTeamTargetOrLeadQuery(rawQ || cleanQ);
      if (kind && buildAndRenderResponse(kind, rawQ || cleanQ)) {
        return true;
      }
      return origHandle.apply(this, arguments);
    };
    window.SakhiSmartUpgradeV3._teamLeadBridgeInstalled = true;
    window.SakhiTeamLeadBridge = {
      getUser,
      fetchCachedTeamSnapshot,
      matchesTeamTargetOrLeadQuery,
      runLeadFormSakhiWelcome,
      renderSymbioticNodeResponse
    };
    return true;
  }

  function scheduleLeadWelcome() {
    if (runLeadFormSakhiWelcome()) return;
    let wTries = 0;
    const wt = setInterval(() => {
      wTries++;
      if (runLeadFormSakhiWelcome() || wTries > 35) clearInterval(wt);
    }, 150);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', scheduleLeadWelcome);
    } else {
      setTimeout(scheduleLeadWelcome, 250);
    }
  }

  if (!installHook()) {
    let tries = 0;
    const t = setInterval(() => {
      tries++;
      if (installHook() || tries > 40) clearInterval(t);
    }, 100);
  }
})(window);
