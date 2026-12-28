/**
 * ============================================================================
 * SAKHI AI — STANDALONE TEAM, TARGET & FREE LEAD BRIDGE (v1.0)
 * Purpose: Gives Sakhi AI full live/cached visibility into:
 *   1. User's 15-Day Cycle Targets, Team 1/2, G1 Members & Pending Amounts
 *   2. Survey Diary & Recent Referral Leads (Zero-Egress local + incremental sync)
 *   3. 4-Button Share Lead Form Links (Agri, Health, Beauty, Network)
 *   4. Free Lead Generation Hub (/pages/myteam-leads.html)
 * Designed as an independent drop-in JS module without bloating aarogyam-sakhi-ai.js.
 * ============================================================================
 */
(function (window) {
  'use strict';

  const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  const HDRS = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' };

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
      mob = cleanMob10(localStorage.getItem('user_phone') || localStorage.getItem('sakhi_user_phone') || localStorage.getItem('aim_user_mobile') || u.mobile || p.mobile || '');
      name = u.full_name || p.name || localStorage.getItem('aarogyam_user_name') || 'आरोग्यम साथी';
      shareId = u.share_id || p.share_id || localStorage.getItem('user_share_id') || '';
    } catch (_) { }
    if (!mob) mob = '7974422572';
    if (!shareId) shareId = (mob === '7974422572') ? 'AI000004' : ('AI' + mob.slice(-6));
    return { mobile: mob, name: name, shareId: shareId.toUpperCase() };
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
      const rc = JSON.parse(localStorage.getItem(`FLG_REF_CACHE_${user.mobile}`) || 'null');
      if (rc && Array.isArray(rc.rows)) refCache = rc.rows;
    } catch (_) { }
    return { diary, refCache };
  }

  function matchesTeamTargetOrLeadQuery(q) {
    const text = String(q || '').toLowerCase();
    if (!text) return null;
    if (/(?:नेटवर्क|network|टीम|team|डाउनलाइन|downline|g1).*(?:टारगेट|target|कितना|बाकी|बचा|स्टेटस|स्थिति|रिपोर्ट|जानकारी|पूरा|अचीव)/i.test(text) ||
      /(?:मेरा|हमारा)\s*(?:टारगेट|target|बिज़नेस|turnover).*(?:कितना|बाकी|बचा|हुआ)/i.test(text) ||
      /(?:किसका|किसके|कौ?न)\s*(?:टारगेट|target).*(?:बाकी|बचा|अधूरा)/i.test(text)) {
      return 'team_targets';
    }
    if (/(?:फ्री\s*लीड|free\s*lead|लीड\s*जनरेशन|lead\s*gen|नई\s*लीड|नए\s*ग्राहक\s*खोज|ऑटो\s*रेफरल|लीड\s*फ़ॉर्म|lead\s*form|4\s*बटन)/i.test(text)) {
      return 'lead_hub';
    }
    if (/(?:डायरी|diary|सर्वे|survey).*(?:कौन|कितने|नाम|लिस्ट|लीड|आज|फॉलो)/i.test(text)) {
      return 'diary_leads';
    }
    return null;
  }

  function buildAndRenderResponse(kind, rawQuery) {
    const user = getUser();
    const render = window.renderCrispSpecialBox;
    if (typeof render !== 'function') return false;

    if (kind === 'lead_hub') {
      const origin = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : 'https://aarogyamindia.online';
      const formUrl = `${origin}/free-lead-form.html?share_id=${encodeURIComponent(user.shareId)}`;
      const { diary, refCache } = getLocalDiaryAndReferrals(user);
      const body = `राम-राम **${user.name} जी**! 🙏 अब नया **Free Lead Generation** और **4-बटन शेयर लीड फ़ॉर्म** सिस्टम चालू हो चुका है:\n\n` +
        `1️⃣ **आपका पर्सनल 4-बटन लीड लिंक (Agri • Health • Beauty • Network):**\n   👉 ${formUrl}\n   *(इस लिंक से जो भी जुड़ेगा, उसका मुफ़्त खाता बनेगा और वह सीधे आपकी Survey डायरी में दिखेगा!)*\n\n` +
        `2️⃣ **फ्री API से दुकान/केंद्र खोजना:** किसी भी शहर के कृषि केंद्र, डेयरी, मेडिकल व ब्यूटी पार्लर की सूची 1-क्लिक में निकालकर डायरी में जोड़ें।\n` +
        `3️⃣ **वर्तमान डायरी व रेफ़रल:** अभी आपकी स्थानीय डायरी में **${diary.length}** तथा सिंक रेफ़रल में **${refCache.length}** संपर्क दर्ज हैं।`;

      render('🔎 Free Lead Generation व 4-बटन लीड फ़ॉर्म हब', body, [
        { text: '🚀 Free Lead Generation खोलें', url: '/pages/myteam-leads.html', isExternal: true, style: 'background:#0f766e;color:#fff;font-weight:900;' },
        { text: '📝 अपना 4-बटन लीड फ़ॉर्म देखें', url: formUrl, isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:800;' },
        { text: '🎯 मेरा टीम टारगेट दिखाओ', query: 'मेरी टीम और इस साइकिल का टारगेट कितना बाकी है?' }
      ], 'business', 'sakhi_free_lead_hub');
      return true;
    }

    if (kind === 'diary_leads') {
      const { diary, refCache } = getLocalDiaryAndReferrals(user);
      const all = (refCache.length ? refCache : diary).slice(0, 8);
      const listTxt = all.length
        ? all.map((e, i) => `${i + 1}. **${e.name || e.mobile}** (${e.need || e.place || 'लीड'})`).join('\n')
        : '• अभी लोकल डायरी खाली दिख रही है — नीचे **Free Lead Generation** खोलकर सिंक व नई लीड्स निकालें!';
      render(`📒 ${user.name} जी — Survey डायरी व रेफ़रल लीड्स`, `आपकी **Share ID: ${user.shareId}** से जुड़ी ताज़ा डायरी व रेफ़रल सूची:\n\n${listTxt}`, [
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

  function runLeadFormSakhiWelcome() {
    if (window._sakhiLeadWelcomeHandled) return true;
    let params = null;
    try { params = new URLSearchParams(window.location.search || ''); } catch (_) { }
    if (!params || params.get('lead_welcome') !== '1') return false;
    if (typeof window.renderCrispSpecialBox !== 'function' || (typeof document !== 'undefined' && !document.getElementById('sakhiMessagesWrap'))) return false;

    let handoff = null;
    try { handoff = JSON.parse(localStorage.getItem('SAKHI_LEAD_HANDOFF_V1') || 'null'); } catch (_) { }
    if (!handoff || !handoff.visitorName) return false;
    window._sakhiLeadWelcomeHandled = true;

    const topic = String(handoff.topic || params.get('topic') || 'agri').toLowerCase();
    const vName = handoff.visitorName || 'साथी';
    const place = [handoff.district, handoff.state].filter(Boolean).join(', ') || 'आपके क्षेत्र';
    const spName = handoff.sponsorName || 'अधिकृत आरोग्यम सलाहकार';
    const spMob = cleanMob10(handoff.sponsorMobile) || '7974422572';
    const spSid = handoff.sponsorShareId || 'AI000004';
    const needTxt = handoff.need || handoff.topicLabel || 'संपूर्ण मार्गदर्शन';

    const PITCH = {
      agri: {
        title: `🌾 ${vName} जी — कृषि व पैदावार क्रांति में आपका स्वागत है!`,
        body: `राम-राम **${vName} जी** (${place})! 🙏 मुझे खुशी है कि आप **${spName} जी (${spSid})** के लिंक से **"कृषि व पशुपालन"** मार्गदर्शन के लिए जुड़े हैं *(आपकी ज़रूरत: ${needTxt})*।\n\n` +
          `🌟 **किसान साथियों का पक्का अनुभव (Biofit लाभ):**\n` +
          `• **अधिक पैदावार, कम लागत:** **बायोफिट स्टिमरिच + बायो-99** (स्प्रे) और **बायोफिट शेत (SHET)** (ज़मीन में 1L/एकड़) से रासायनिक खाद का खर्च 25–40% तक घटता है और फसल में बंपर कल्ले व चमकदार दाने आते हैं।\n` +
          `• **दुग्ध व्यवसाय में मुनाफ़ा:** **Pet-Vet Advanced (CFC Plus)** से 7–10 दिन में दूध और फैट दोनों बढ़ते हैं।\n` +
          `• **खास ऑफर:** मात्र **₹99 की 'खेती का डॉक्टर' ई-बुक** लेते ही आपकी ID **Active** हो जाती है (साल भर **200 सवाल + 15 फोटो रोज़ाना** मुफ़्त)!`,
        chips: [
          { text: '🧪 मेरे खेत के लिए स्टिमरिच व शेत डोज़ बताओ', query: 'पौधे की ग्रोथ के लिए स्टिमरिच और जमीन के स्वास्थ्य के लिए शेत व बायो 99 कैसे डालें' },
          { text: '📖 ₹99 में ई-बुक व Active ID लें', url: '/ebooks/checkout.html?product=kheti-dr&amount=99&title=Kheti%20Doctor%20Book', isExternal: true, style: 'background:#16a34a;color:#fff;font-weight:900;' }
        ]
      },
      health: {
        title: `🩺 ${vName} जी — स्वस्थ जीवन व प्राकृतिक पोषण सलाह में स्वागत है!`,
        body: `नमस्ते **${vName} जी** (${place})! 🙏 आप **${spName} जी (${spSid})** के आमंत्रण पर **"स्वास्थ्य व पोषण"** सहायता के लिए आए हैं *(आपकी समस्या: ${needTxt})*।\n\n` +
          `🌟 **आरोग्यम व नेचुरामोर पोषण की खासियत:**\n` +
          `• **डॉक्टर प्रथम नियम:** चल रही डॉक्टर की दवा बंद किए बिना, **नेचुरामोर न्यूट्रिशनल सप्लीमेंट** (जैसे लाइफ स्टाइल प्लस, जॉइंट केयर, न्यूट्रिलिवर, न्यूट्री हार्ट) शरीर की कमज़ोरी, शुगर, लिवर और जोड़ों के पोषण को अंदर से मजबूत करते हैं।\n` +
          `• **संपूर्ण उपभोक्ता लाभ:** असली व प्रमाणित उत्पाद पाने पर उपभोक्ता बचत और **5+1 (6ठे महीने मुफ़्त प्रोडक्ट)** स्कीम का लाभ मिलता है।`,
        chips: [
          { text: '📋 मेरी समस्या के अनुसार सटीक नेचुरामोर सलाह दें', query: needTxt },
          { text: '🏥 संपूर्ण हेल्थ कैटलॉग देखें', url: '/categories/health.html', isExternal: true, style: 'background:#dc2626;color:#fff;font-weight:900;' }
        ]
      },
      beauty: {
        title: `✨ ${vName} जी — हर्बल ब्यूटी व स्किन केयर सलाह में स्वागत है!`,
        body: `नमस्ते **${vName} जी** (${place})! 🙏 आप **${spName} जी (${spSid})** के लिंक से **"ब्यूटी व पर्सनल केयर"** के लिए जुड़े हैं *(ज़रूरत: ${needTxt})*।\n\n` +
          `🌟 **Herbs & More क्यों चुनें?**\n` +
          `• **100% केमिकल-मुक्त व आयुर्वेदिक:** पैराबेन व सल्फेट से मुक्त फेस वॉश, स्पॉट इरेज़र, एंटी-एक्ने जेल व हेयर न्यूट्रिमेंट जो त्वचा व बालों को प्राकृतिक चमक देते हैं।\n` +
          `• **उपभोक्ता बचत व 6th Month Free:** हर महीने उपयोग पर विशेष बचत व 6ठे महीने मुफ़्त प्रोडक्ट का लाभ।`,
        chips: [
          { text: '✨ मेरी त्वचा/बालों के अनुसार प्रोडक्ट चुनें', query: 'चेहरे पर पिम्पल और झाइयां के लिए स्किन केयर प्रोडक्ट बताओ' },
          { text: '💄 Herbs & More रेंज देखें', url: '/categories/beauty.html', isExternal: true, style: 'background:#db2777;color:#fff;font-weight:900;' }
        ]
      },
      network: {
        title: `💼 ${vName} जी — आरोग्यम व नेट्सर्फ आत्मनिर्भर बिज़नेस में स्वागत है!`,
        body: `नमस्ते **${vName} जी** (${place})! 🙏 बहुत बढ़िया निर्णय! आप **${spName} जी (${spSid})** के लिंक से **"बिज़नेस व कमाई अवसर"** के लिए जुड़े हैं *(रुचि: ${needTxt})*।\n\n` +
          `🚀 **बिना किसी जोखिम के 3 तरीकों से कमाई:**\n` +
          `1️⃣ **Consumer बचत + 6th Month Free:** शुद्ध उत्पादों पर उपभोक्ता बचत और 5 महीने खरीदारी पर 6ठे महीने मुफ़्त उत्पाद।\n` +
          `2️⃣ **E-Teller (बिना दुकान, बिना स्टॉक):** ₹0 जॉइनिंग में अपने मोबाइल और सखी लिंक से उत्पाद शेयर कर **5% से 15% साप्ताहिक आय** कमाएं।\n` +
          `3️⃣ **Team Business + Free Lead Gen टूल:** इस वेबसाइट के **Free Lead Generation व सखी AI** से रोज़ नए ग्राहक जोड़कर बड़ी टीम व पाक्षिक आय बनाएं!`,
        chips: [
          { text: '💰 E-Teller व टीम कमाई प्लान विस्तार से समझाओ', query: 'नेटसर्फ बिजनेस प्लान और 8.19 लाख कैपिंग कैसे काम करती है' },
          { text: '🔎 मेरा Free Lead Generation टूल खोलें', url: '/pages/myteam-leads.html', isExternal: true, style: 'background:#0f766e;color:#fff;font-weight:900;' }
        ]
      }
    };

    const cfg = PITCH[topic] || PITCH.agri;
    const waIntroText = `नमस्ते ${spName} जी! 🙏 मैं ${vName} (${place}) हूँ। मैंने अभी आपके आरोग्यम लिंक (${topic}) पर जानकारी भरी और सखी AI पर निर्देश देखा। कृपया मुझे आगे उत्पाद/प्लान शुरू करने में मार्गदर्शन दें।`;
    const introWaUrl = `https://wa.me/91${spMob}?text=${encodeURIComponent(waIntroText)}`;

    const fullCardBody = `${cfg.body}\n\n` +
      `👨‍💼 **आपके अधिकृत परिचयकर्ता (Introducer / Product Advisor):**\n` +
      `• **नाम:** ${spName} *(ID: ${spSid})*\n` +
      `• **सीधा मोबाइल / WhatsApp:** **${spMob}**\n` +
      `👉 *असली उत्पाद, विशेष उपभोक्ता बचत या बिज़नेस आईडी शुरू करने हेतु नीचे बटन दबाकर सीधे ${spName} जी से जुड़ें!*`;

    const allChips = [
      { text: `💬 ${spName} जी (${spMob}) को WhatsApp करें`, url: introWaUrl, isExternal: true, style: 'background:#25D366;color:#fff;font-weight:900;' },
      { text: `📞 सीधे कॉल करें (${spMob})`, url: `tel:+91${spMob}`, isExternal: true, style: 'background:#0284c7;color:#fff;font-weight:900;' },
      ...cfg.chips
    ];

    window.renderCrispSpecialBox(cfg.title, fullCardBody, allChips, topic === 'network' ? 'business' : (topic === 'beauty' ? 'beauty' : topic), 'sakhi_lead_onboarding_' + topic);
    return true;
  }

  function installHook() {
    if (!window.SakhiSmartUpgradeV3 || typeof window.SakhiSmartUpgradeV3.handleQuery !== 'function') return false;
    runLeadFormSakhiWelcome();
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
      runLeadFormSakhiWelcome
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
