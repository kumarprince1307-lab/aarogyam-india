/**
 * ============================================================================
 * AAROGYAM FREE LEAD GENERATION ENGINE v2.0
 * - Topic-Locked Share Form Preview & Live Thumbnail Binding
 * - State -> District Cascading Filter + 15-per-page Paginated Free API Search
 * - Segregated Follow-up Hub (Link Leads vs Search Leads, Category + Filled Need, 15-per-page)
 * - Live Free API Endpoint Ping Checker
 * ============================================================================
 */
(function (window, document) {
  'use strict';

  const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  const HDRS = {
    apikey: SUPABASE_KEY,
    Authorization: 'Bearer ' + SUPABASE_KEY,
    'Content-Type': 'application/json'
  };
  const PAGE_SIZE = 15;
  const INACTIVE_DAILY_LIMIT = 5;
  const ACTIVE_DAILY_LIMIT = 100;
  const GEOAPIFY_INACTIVE_LIMIT = 2;
  const GEOAPIFY_ACTIVE_LIMIT = 15;

  const OSM_CATEGORIES = {
    agri: {
      label: '🌾 कृषि, खाद-बीज, ट्रैक्टर व नर्सरी',
      mapsQuery: 'agriculture fertilizer seed shop pesticide tractor nursery krishi seva',
      tags: ['shop=agrarian', 'shop=farm', 'shop=garden_centre', 'landuse=plant_nursery']
    },
    dairy: {
      label: '🥛 डेयरी, पशुपालन व पशु चिकित्सक',
      mapsQuery: 'dairy farm milk center veterinary clinic cattle feed poultry',
      tags: ['shop=dairy', 'amenity=veterinary', 'craft=dairy']
    },
    fishery: {
      label: '🐟 मछली पालन, फिश सीड व एक्वाकल्चर',
      mapsQuery: 'fish farming fishery aquaculture fish feed hatchery seafood farm',
      tags: ['shop=seafood', 'shop=pet', 'amenity=veterinary']
    },
    medical: {
      label: '🩺 मेडिकल, आयुर्वेद, डॉक्टर, क्लिनिक व MR',
      mapsQuery: 'medical store chemist ayurvedic clinic doctor hospital pharma distributor',
      tags: ['amenity=pharmacy', 'amenity=clinic', 'amenity=doctors', 'shop=herbalist']
    },
    health_gym: {
      label: '💪 जिम, फिटनेस, योग व हेल्थ सेंटर',
      mapsQuery: 'gym fitness centre yoga wellness nutrition supplement diet center',
      tags: ['leisure=fitness_centre', 'leisure=sports_centre', 'shop=nutrition_supplements']
    },
    beauty: {
      label: '✨ ब्यूटी पार्लर, स्पा, सैलून व कॉस्मेटिक',
      mapsQuery: 'beauty parlour salon spa makeup academy cosmetics skin clinic',
      tags: ['shop=beauty', 'shop=cosmetics', 'shop=hairdresser', 'amenity=spa']
    },
    network: {
      label: '💼 बिज़नेस, MLM, नेटवर्क व डिस्ट्रीब्यूटर',
      mapsQuery: 'direct selling distributor wholesale trader agro marketing insurance advisor',
      tags: ['office=company', 'shop=wholesale', 'office=insurance', 'office=financial']
    }
  };

  const TOPIC_META = {
    all: {
      label: '🌟 All — आपका सवाल, सखी AI का साथ!',
      desc: 'चमकदार "सखी AI" बैनर के साथ चारों विषयों (कृषि, स्वास्थ्य, ब्यूटी, कमाई) का जिज्ञासा-भरा लिंक शेयर करें।',
      thumb: '/images/banners/lead-thumb-all.jpg',
      msg: '🤔 क्या आपने सोचा है — एक ही जगह 24×7 AI सखी से खेती का खर्च 25–40% घटाने, घर बैठे सेहत/स्किन समाधान पाने और ₹0 निवेश में अतिरिक्त आय शुरू करने का तरीका क्या है?\n👇 अभी 30 सेकंड में अपनी पसंद चुनकर सखी AI से सीधा जवाब पाएं:'
    },
    agri: {
      label: '🌾 कृषि व पशुपालन',
      desc: 'कस्टम "कृषि व पशुपालन" बैनर के साथ 25–40% खाद बचत व 7–10 दिन दूध-फैट वाला लिंक शेयर करें।',
      thumb: '/images/banners/lead-thumb-agri.jpg',
      msg: '🌾 किसान भाइयों के लिए बड़ा राज़: महंगी खाद से ज़मीन सख्त हो रही है — 1 एकड़ में सिर्फ़ जैविक बायोफिट से पैदावार 15–35% तक कैसे बढ़ रही है और गाय-भैंस का दूध-फैट 7–10 दिन में कैसे सुधारें?\n👇 अपनी फसल/पशु की जानकारी भरें व सखी AI से मुफ़्त चार्ट पाएं:'
    },
    health: {
      label: '🩺 स्वास्थ्य व पोषण',
      desc: 'कस्टम "स्वास्थ्य व पोषण" बैनर के साथ डॉक्टर-सुरक्षित प्राकृतिक पोषण लिंक शेयर करें।',
      thumb: '/images/banners/lead-thumb-health.jpg',
      msg: '🩺 क्या थकान, शुगर, जोड़ों का दर्द या गैस-कब्ज़ सिर्फ़ गोलियों से दब रहे हैं? जानिए 25+ जड़ी-बूटियों व 13 विटामिन से शरीर को अंदर से ताकत देने का विज्ञान (बिना डॉक्टर की दवा बंद किए)!\n👇 अपनी समस्या चुनें व सखी AI से मुफ़्त डाइट गाइड पाएं:'
    },
    beauty: {
      label: '✨ ब्यूटी व स्किन केयर',
      desc: 'कस्टम "ब्यूटी व स्किन केयर" बैनर के साथ 21-दिन हर्बल ग्लो लिंक शेयर करें।',
      thumb: '/images/banners/lead-thumb-beauty.jpg',
      msg: '✨ केमिकल क्रीम से झाइयां व रूखापन बढ़ रहा है? जानिए 0% पैराबेन व 0% सल्फेट वाले 21-दिन के नेचुरल ग्लो और बाल झड़ने से रोकने का हर्बल रूटीन!\n👇 अपनी त्वचा/बाल चुनकर सखी AI से मुफ़्त समाधान पाएं:'
    },
    network: {
      label: '💼 पार्ट टाइम बिज़नेस व कमाई',
      desc: 'कस्टम "पार्ट टाइम बिज़नेस" बैनर के साथ ₹0 निवेश ई-टेलर कमाई लिंक शेयर करें।',
      thumb: '/images/banners/lead-thumb-network.jpg',
      msg: '💼 बिना दुकान, बिना बड़ा स्टॉक और ₹0 निवेश के सिर्फ़ अपने मोबाइल व AI सखी लिंक से हर महीने घर बैठे अतिरिक्त आय (5%–15% साप्ताहिक + ₹8.19L टीम अवसर) कैसे कमाएं?\n👇 30 सेकंड में अपनी जानकारी भरकर पूरा रोडमैप देखें:'
    }
  };

  let state = {
    osmResults: [],
    osmPage: 1,
    osmCity: '',
    osmCat: 'agri',
    leads: [],
    leadPage: 1,
    originFilter: 'all', // 'all' | 'link' | 'search'
    statusFilter: 'all', // 'all' | 'active' | 'inactive'
    topicFilter: 'all',  // 'all' | 'agri' | 'health' | 'beauty' | 'network' | 'general'
    followupSearch: '',
    bulkExtracted: [],
    lastGeo: null
  };

  function getPersistedSearchKey(mob) {
    return `FLG_PERSISTED_SEARCH_V1_${mob || 'guest'}`;
  }

  function savePersistedSearchResults() {
    try {
      const id = getUserIdentity();
      const rows = Array.isArray(state.osmResults) ? state.osmResults.slice(0, 150) : [];
      localStorage.setItem(getPersistedSearchKey(id.mobile), JSON.stringify({
        ts: Date.now(),
        city: state.osmCity || '',
        cat: state.osmCat || 'agri',
        page: state.osmPage || 1,
        rows
      }));
    } catch (_) { }
  }

  function loadPersistedSearchResults() {
    try {
      const id = getUserIdentity();
      const raw = JSON.parse(localStorage.getItem(getPersistedSearchKey(id.mobile)) || 'null');
      if (raw && Array.isArray(raw.rows) && raw.rows.length > 0) {
        state.osmResults = raw.rows;
        state.osmCity = raw.city || '';
        state.osmCat = raw.cat || 'agri';
        state.osmPage = Number(raw.page) || 1;
        return true;
      }
    } catch (_) { }
    return false;
  }

  function getTodayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function isUserActiveTierSync(mob) {
    if (mob === '7974422572' || mob === '7049294111') return true;
    try {
      if (localStorage.getItem('AAROGYAM_SUPERADMIN_HARDWARE') === 'true' || localStorage.getItem('admin_session') === 'true' || localStorage.getItem('aarogyam_admin_logged_in') === 'true') return true;
      if (localStorage.getItem('aarogyam_user_active') === 'true' || localStorage.getItem('user_is_active') === 'true' || localStorage.getItem('is_active') === 'true' || localStorage.getItem('aarogyam_is_subscriber') === 'true' || localStorage.getItem('user_is_subscriber') === 'true') return true;
      const u = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      if (u && (u.is_active === true || u.is_active === 'true' || u.is_active === 1 || u.is_subscriber === true || u.is_subscriber === 'true' || u.has_active_pass || u.vip_pass || String(u.status || '').toLowerCase() === 'active' || String(u.subscription_status || '').toLowerCase() === 'active' || (u.totalPurchases && u.totalPurchases > 0) || (Number(u.totalPurchasedAmount) > 0))) return true;
      const p = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}');
      if (p && (p.is_active === true || p.is_active === 'true' || p.is_subscriber === true || String(p.status || '').toLowerCase() === 'active')) return true;
      const aiPur = JSON.parse(localStorage.getItem('AI_PURCHASES') || '[]');
      if (Array.isArray(aiPur) && aiPur.length > 0) return true;
      const pur = JSON.parse(localStorage.getItem('purchases') || '[]');
      if (Array.isArray(pur) && pur.length > 0) return true;
      const rawWs = localStorage.getItem('aarogyam_wallet_state');
      if (rawWs) {
        const ws = JSON.parse(rawWs);
        if (ws && (Number(ws.self_spent_total) > 0 || Number(ws.earned_self) > 0 || Number(ws.balance) > 0)) return true;
      }
    } catch (_) { }
    return Boolean(state.cloudActiveOverride);
  }

  async function refreshCloudActiveStatus(mob) {
    if (!mob || mob.length !== 10 || isUserActiveTierSync(mob)) return;
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/profiles?mobile=eq.${encodeURIComponent(mob)}&select=is_active&limit=1`, { headers: HDRS });
      if (r.ok) {
        const rows = await r.json();
        if (Array.isArray(rows) && rows[0] && rows[0].is_active === true) {
          state.cloudActiveOverride = true;
          try { localStorage.setItem('aarogyam_user_active', 'true'); } catch (_) { }
          renderQuotaUI();
          renderFollowupList();
        }
      }
    } catch (_) { }
  }

  function getSearchQuotaUsage() {
    const id = getUserIdentity();
    const today = getTodayIso();
    const key = `FLG_SEARCH_QUOTA_${id.mobile || 'guest'}_${today}`;
    const devKey = `FLG_SEARCH_QUOTA_DEV_${today}`;
    let u = { osm: 0, maps: 0, geoapify: 0, datagov: 0, mlm: 0 };
    let d = { osm: 0, maps: 0, geoapify: 0, datagov: 0, mlm: 0 };
    try { u = Object.assign(u, JSON.parse(localStorage.getItem(key) || '{}')); } catch (_) { }
    // Merge device-wide guest cap ONLY for unauthenticated Guest sessions so an Inactive session never blocks an Active partner
    if (id.isGuest) {
      try { d = Object.assign(d, JSON.parse(localStorage.getItem(devKey) || '{}')); } catch (_) { }
    }
    return {
      key,
      devKey,
      osm: Math.max(Number(u.osm) || 0, Number(d.osm) || 0),
      maps: Math.max(Number(u.maps) || 0, Number(d.maps) || 0),
      geoapify: Math.max(Number(u.geoapify) || 0, Number(d.geoapify) || 0),
      datagov: Math.max(Number(u.datagov) || 0, Number(d.datagov) || 0),
      mlm: Math.max(Number(u.mlm) || 0, Number(d.mlm) || 0)
    };
  }

  function getQuotaSnapshot() {
    const id = getUserIdentity();
    const active = isUserActiveTierSync(id.mobile);
    const limit = active ? ACTIVE_DAILY_LIMIT : INACTIVE_DAILY_LIMIT;
    const geoLimit = active ? GEOAPIFY_ACTIVE_LIMIT : GEOAPIFY_INACTIVE_LIMIT;
    const usage = getSearchQuotaUsage();
    return {
      active,
      limit,
      geoLimit,
      osmUsed: usage.osm,
      mapsUsed: usage.maps,
      geoapifyUsed: usage.geoapify,
      datagovUsed: usage.datagov,
      mlmUsed: usage.mlm,
      osmRem: Math.max(0, limit - usage.osm),
      mapsRem: Math.max(0, limit - usage.maps),
      geoapifyRem: Math.max(0, geoLimit - usage.geoapify),
      datagovRem: Math.max(0, limit - usage.datagov),
      mlmRem: Math.max(0, limit - usage.mlm)
    };
  }

  function hasSearchQuotaRemaining(kind) {
    const q = getQuotaSnapshot();
    const id = getUserIdentity();
    const isAdmin = id.mobile === '7974422572' || id.mobile === '7049294111' || (typeof localStorage !== 'undefined' && localStorage.getItem('admin_session') === 'true');
    const remMap = {
      osm: q.osmRem,
      maps: q.mapsRem,
      geoapify: q.geoapifyRem,
      datagov: q.datagovRem,
      mlm: q.mlmRem
    };
    const rem = remMap[kind] !== undefined ? remMap[kind] : q.osmRem;
    // Admin (7974422572 / 7049294111) has UNLIMITED searches on ALL sources; all others strictly follow 2/15 & 5/100 limits!
    const enforceStrict = !isAdmin;
    if (enforceStrict && rem <= 0) {
      showRedQuotaLimitCard(q, kind);
      return false;
    }
    return true;
  }

  function consumeSearchQuota(kind) {
    const usage = getSearchQuotaUsage();
    const next = {
      osm: usage.osm + (kind === 'osm' ? 1 : 0),
      maps: usage.maps + (kind === 'maps' ? 1 : 0),
      geoapify: usage.geoapify + (kind === 'geoapify' ? 1 : 0),
      datagov: usage.datagov + (kind === 'datagov' ? 1 : 0),
      mlm: usage.mlm + (kind === 'mlm' ? 1 : 0)
    };
    try {
      localStorage.setItem(usage.key, JSON.stringify(next));
      localStorage.setItem(usage.devKey, JSON.stringify(next));
    } catch (_) { }
    renderQuotaUI();
    return next;
  }

  function checkAndConsumeSearchQuota(kind) {
    if (!hasSearchQuotaRemaining(kind)) return false;
    consumeSearchQuota(kind);
    return true;
  }

  function showRedQuotaLimitCard(q, kind) {
    const card = document.getElementById('flgQuotaLimitCard');
    const txt = document.getElementById('flgQuotaLimitText');
    const labelMap = {
      maps: 'Google Maps सर्च (5/5)',
      osm: 'OpenStreetMap सर्च (5/5)',
      geoapify: `Geoapify सर्च (${q.geoLimit}/${q.geoLimit})`,
      datagov: 'Farmer / FPO सर्च (5/5)',
      mlm: 'MLM / Social सर्च (5/5)'
    };
    if (card) {
      card.style.display = 'block';
      if (txt) {
        const label = labelMap[kind] || 'दैनिक सर्च';
        if (kind === 'geoapify' && q.active) {
          txt.innerHTML = `आपकी आज की <strong>Geoapify Active सीमा (15/15)</strong> पूरी हो गई है (यह सीमा सभी यूज़र्स के लिए 3,000 दैनिक क्रेडिट सुरक्षित रखने हेतु है)। अभी आप <strong>OpenStreetMap</strong> या <strong>Google Maps</strong> का उपयोग जारी रख सकते हैं!`;
        } else if (q.active) {
          txt.innerHTML = `आज की सक्रिय सीमा (${q.limit}/${q.limit}) पूरी हो गई है। कल सुबह 12:00 AM पर सीमा स्वतः रीसेट हो जाएगी।`;
        } else {
          txt.innerHTML = `आपकी अतिथि/गैर-सक्रिय आईडी की आज की <strong>${label}</strong> सीमा पूरी हो चुकी है। अभी नीचे से <strong>₹99 में ई-बुक या सब्सक्रिप्शन</strong> लेकर <strong>Active ID (100/दिन व 15 Geoapify/दिन)</strong> अनलॉक करें:`;
        }
      }
      try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) { }
    }
    notify('🔴 आज की दैनिक सर्च सीमा समाप्त! विवरण नीचे लाल कार्ड में देखें।', 'error');
  }

  function renderQuotaUI() {
    const q = getQuotaSnapshot();
    const id = getUserIdentity();
    const isAdmin = id.mobile === '7974422572' || id.mobile === '7049294111' || (typeof localStorage !== 'undefined' && localStorage.getItem('admin_session') === 'true');
    const badge = document.getElementById('flgQuotaBadge');
    const card = document.getElementById('flgQuotaLimitCard');
    if (badge) {
      const anyZero = !isAdmin && (q.osmRem === 0 || q.mapsRem === 0 || q.geoapifyRem === 0);
      badge.style.background = isAdmin || q.active ? '#dbeafe' : (anyZero ? '#fef2f2' : '#eff6ff');
      badge.style.borderColor = isAdmin || q.active ? '#93c5fd' : (anyZero ? '#fca5a5' : '#bfdbfe');
      badge.style.color = anyZero ? '#b91c1c' : '#1e3a8a';
      badge.textContent = isAdmin
        ? '👑 Admin Unlimited (कोई सीमा नहीं)'
        : `${q.active ? '👑 Active ID सक्रिय' : '⏳ Free प्लान'}`;
    }
    const setPill = (idKey, rem, lim, forceInf) => {
      const el = document.getElementById(idKey);
      if (el) el.textContent = (isAdmin || forceInf) ? '∞' : `${rem}/${lim}`;
    };
    setPill('flgBtnQ_osm', q.osmRem, q.limit, false);
    setPill('flgBtnQ_geo', q.geoapifyRem, q.geoLimit, false);
    setPill('flgBtnQ_fpo', q.datagovRem, q.limit, false);
    setPill('flgBtnQ_maps', q.mapsRem, q.limit, false);
    setPill('flgBtnQ_mlm', q.mlmRem, q.limit, true);
    if (card && (isAdmin || (q.osmRem > 0 && q.mapsRem > 0 && q.geoapifyRem > 0 && q.datagovRem > 0))) {
      card.style.display = 'none';
    }
  }
  function cleanMob10(v) {
    const d = String(v || '').replace(/\D/g, '');
    const m = d.length >= 10 ? d.slice(-10) : d;
    if (m.length !== 10 || /^(\d)\1{9}$/.test(m)) return '';
    return m;
  }

  function extractValidPhoneFromTags(raw) {
    const parts = String(raw || '').split(/[;,|/]+/);
    let fallback10 = '';
    for (const part of parts) {
      const m = cleanMob10(part);
      if (m.length === 10) {
        if (/^[6-9]\d{9}$/.test(m)) return m;
        if (!fallback10) fallback10 = m;
      }
    }
    return fallback10;
  }

  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getUserIdentity() {
    let mob = '', name = '', shareId = '', uuid = '';
    try {
      const u = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      const p = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}');
      const uc = JSON.parse(localStorage.getItem('UCAS_USER') || localStorage.getItem('aarogyam_user_profile') || localStorage.getItem('aarogyam_auth_user') || '{}');
      const s = (window.V1_SESSION && typeof window.V1_SESSION.getSession === 'function')
        ? (window.V1_SESSION.getSession() || {})
        : JSON.parse(localStorage.getItem('AI_SESSION') || '{}');
      mob = cleanMob10(
        localStorage.getItem('aim_user_mobile') ||
        localStorage.getItem('user_phone') ||
        localStorage.getItem('aarogyam_user_phone') ||
        localStorage.getItem('sakhi_user_phone') ||
        localStorage.getItem('SAKHI_USER_PHONE') ||
        localStorage.getItem('user_mobile') ||
        u.mobile || u.phone || p.mobile || p.phone || uc.mobile || uc.phone || s.mobile || s.user_mobile || ''
      );
      name = u.full_name || u.name || p.name || uc.full_name || uc.name || localStorage.getItem('aarogyam_user_name') || localStorage.getItem('aim_user_name') || 'आरोग्यम साथी';
      // NEVER use u.referral_code (that is the sponsor's code, not this user's own share_id!)
      const rawOwnSid = String(
        u.share_id ||
        p.share_id ||
        uc.share_id ||
        localStorage.getItem('user_share_id') ||
        localStorage.getItem('aarogyam_user_share_id') ||
        localStorage.getItem('aim_user_share_id') ||
        ''
      ).trim().toUpperCase();
      if (rawOwnSid && /^AI[A-Z0-9]{4,10}$/i.test(rawOwnSid) && !(rawOwnSid === 'AI000004' && mob && mob !== '7974422572')) {
        shareId = rawOwnSid;
      }
      if (!shareId && mob.length === 10) {
        if (window.V1_SESSION && typeof window.V1_SESSION.getUnifiedShareId === 'function') {
          const v1Sid = String(window.V1_SESSION.getUnifiedShareId() || '').trim().toUpperCase();
          if (v1Sid && !(v1Sid === 'AI000004' && mob !== '7974422572')) shareId = v1Sid;
        }
        if (!shareId) {
          shareId = (mob === '7974422572') ? 'AI000004' : ('AI' + mob.slice(-6));
        }
      }
      uuid = String(u.id || u.profile_id || p.id || uc.id || s.userId || s.id || localStorage.getItem('user_id') || '').trim();
    } catch (_) { }
    if (!mob) shareId = 'GUEST';
    return { mobile: mob, uuid, isGuest: !mob, name, shareId: shareId ? shareId.toUpperCase() : 'GUEST' };
  }

  async function resolveSelfProfileFromCloud(id, forceRefresh) {
    if (!id || !id.mobile) return id;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id.uuid || '').trim());
    const needsCloudVerify = forceRefresh || !state.selfCloudResolved || !isUuid || !id.shareId || id.shareId === 'GUEST' || (id.shareId === 'AI000004' && id.mobile !== '7974422572');
    if (!needsCloudVerify) return id;
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${encodeURIComponent(id.mobile)},mobile.eq.91${encodeURIComponent(id.mobile)})&select=id,full_name,share_id,is_active&order=is_active.desc,created_at.desc&limit=1`, { headers: HDRS });
      if (r.ok) {
        const rows = await r.json();
        const me = Array.isArray(rows) ? rows[0] : null;
        if (me) {
          state.selfCloudResolved = true;
          id.uuid = String(me.id || id.uuid || '').trim();
          const cloudSid = String(me.share_id || '').trim().toUpperCase();
          if (cloudSid && /^AI[A-Z0-9]{4,10}$/i.test(cloudSid) && !(cloudSid === 'AI000004' && id.mobile !== '7974422572')) {
            id.shareId = cloudSid;
          } else if (!id.shareId || id.shareId === 'GUEST' || (id.shareId === 'AI000004' && id.mobile !== '7974422572')) {
            id.shareId = (id.mobile === '7974422572') ? 'AI000004' : ('AI' + id.mobile.slice(-6));
          }
          if (me.full_name && (!id.name || id.name === 'आरोग्यम साथी')) id.name = me.full_name;
          if (me.is_active === true) {
            state.cloudActiveOverride = true;
            try { localStorage.setItem('aarogyam_user_active', 'true'); } catch (_) { }
          }
          try {
            if (id.shareId && id.shareId !== 'GUEST') {
              localStorage.setItem('user_share_id', id.shareId);
              localStorage.setItem('aarogyam_user_share_id', id.shareId);
              localStorage.setItem('aim_user_share_id', id.shareId);
            }
            if (id.uuid) localStorage.setItem('user_id', id.uuid);
            const curU = JSON.parse(localStorage.getItem('AI_USER') || '{}');
            if (curU && typeof curU === 'object') {
              if (id.uuid) curU.id = id.uuid;
              if (id.shareId && id.shareId !== 'GUEST') curU.share_id = id.shareId;
              if (me.full_name && !curU.full_name) curU.full_name = me.full_name;
              localStorage.setItem('AI_USER', JSON.stringify(curU));
            }
          } catch (_) { }
          renderShareTools();
          renderQuotaUI();
        }
      }
    } catch (_) { }
    return id;
  }

  async function fetchAllPaginatedSupabase(basePathAndQuery) {
    const allRows = [];
    const batchSize = 1000;
    const maxPages = 10; // Safety ceiling: up to 10,000 rows dynamically
    const sep = basePathAndQuery.includes('?') ? '&' : '?';
    for (let page = 0; page < maxPages; page++) {
      const off = page * batchSize;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${basePathAndQuery}${sep}limit=${batchSize}&offset=${off}`, { headers: HDRS });
      if (!res.ok) break;
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) break;
      allRows.push(...rows);
      if (rows.length < batchSize) break;
    }
    return allRows;
  }

  function getDiaryStorageKey(mob) {
    return mob ? `AAROGYAM_SMART_DIARY_ENTRIES_${mob}` : 'AAROGYAM_SMART_DIARY_ENTRIES_GUEST';
  }

  function loadLocalDiary(mob) {
    try {
      const arr = JSON.parse(localStorage.getItem(getDiaryStorageKey(mob)) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }

  function saveLocalDiaryEntry(mob, entry) {
    const arr = loadLocalDiary(mob);
    const eMob = cleanMob10(entry.mobile);
    const exists = arr.some(x => {
      if (!x) return false;
      if (eMob.length === 10 && cleanMob10(x.mobile) === eMob) return true;
      if (!eMob && entry.id && x.id === entry.id) return true;
      return false;
    });
    if (exists) return false;
    arr.unshift(entry);
    localStorage.setItem(getDiaryStorageKey(mob), JSON.stringify(arr));
    try { localStorage.setItem('AI_CLOUD_DIRTY_' + mob, '1'); } catch (_) { }
    return true;
  }

  function notify(msg, type) {
    const bar = document.getElementById('flgToastBox');
    if (bar) {
      bar.textContent = msg;
      bar.style.display = 'block';
      bar.style.background = type === 'error' ? '#fef2f2' : '#f0fdf4';
      bar.style.color = type === 'error' ? '#b91c1c' : '#166534';
      clearTimeout(bar._t);
      bar._t = setTimeout(() => { bar.style.display = 'none'; }, 4000);
    }
  }

  function getActiveSearchLocationLabel() {
    const customCity = (document.getElementById('flgCityInput')?.value || '').trim();
    const dist = (document.getElementById('flgDistrictSelect')?.value || '').trim();
    const stRaw = (document.getElementById('flgStateSelect')?.value || '').trim();
    const stClean = stRaw.replace(/.*\(([^)]+)\)/, '$1') || stRaw;
    if (customCity) return `${customCity}, ${dist || stClean}`;
    if (dist) return `${dist}, ${stClean}`;
    return stClean || 'Indore';
  }

  const ROUND_RADIUS_TARGETS = [10, 25, 45]; // Progressive expansion until >= 5-10 phone leads found
  const FAST_OVERPASS_MIRRORS = [
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
  ];

  async function postOverpassWithTimeout(url, overpassQuery, timeoutMs) {
    const ms = timeoutMs || 14000;
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const tm = ac ? setTimeout(() => ac.abort(), ms) : null;
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: 'data=' + encodeURIComponent(overpassQuery),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        signal: ac ? ac.signal : undefined
      });
      if (tm) clearTimeout(tm);
      if (res.ok) {
        const raw = await res.text();
        if (raw && raw.trim().startsWith('{')) return JSON.parse(raw);
      }
    } catch (_) {
      if (tm) clearTimeout(tm);
    }
    return null;
  }

  function postOverpassWithCancel(url, overpassQuery, timeoutMs) {
    const ms = timeoutMs || 14000;
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    state.activeSearchAbort = ac;
    const tm = ac ? setTimeout(() => ac.abort(), ms) : null;
    return fetch(url, {
      method: 'POST',
      body: 'data=' + encodeURIComponent(overpassQuery),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      signal: ac ? ac.signal : undefined
    }).then(async (res) => {
      if (tm) clearTimeout(tm);
      if (res.ok) {
        const raw = await res.text();
        if (raw && raw.trim().startsWith('{')) return JSON.parse(raw);
      }
      return null;
    }).catch(() => {
      if (tm) clearTimeout(tm);
      return null;
    });
  }

  function buildRoundOverpassQuery(catKey, radiusMeters, lat, lon, roundIdx) {
    // Round 3 ALL-Category Commercial Phone Query: guarantees finding business numbers across shops/amenities!
    if (roundIdx === 3) {
      return `[out:json][timeout:18];(\nnode["shop"]["phone"](around:${radiusMeters},${lat},${lon});\nnode["shop"]["contact:phone"](around:${radiusMeters},${lat},${lon});\nnode["amenity"~"pharmacy|clinic|doctors|veterinary|beauty|hospital"]["phone"](around:${radiusMeters},${lat},${lon});\n);out 180;`;
    }
    // Round 1 & 2: Fast indexed node queries with wide related tags (ZERO regex slowdown -> avoids 504 timeouts!)
    const clausesByCat = {
      agri: roundIdx === 1
        ? [
          `node["shop"~"agrarian|farm|garden_centre"](around:${radiusMeters},${lat},${lon});`,
          `node["landuse"="plant_nursery"](around:${radiusMeters},${lat},${lon});`
        ]
        : [
          `node["shop"~"agrarian|farm|garden_centre|seed|hardware|trade|agricultural_engines"](around:${radiusMeters},${lat},${lon});`,
          `node["landuse"="plant_nursery"](around:${radiusMeters},${lat},${lon});`
        ],
      dairy: roundIdx === 1
        ? [
          `node["amenity"="veterinary"](around:${radiusMeters},${lat},${lon});`,
          `node["shop"="dairy"](around:${radiusMeters},${lat},${lon});`
        ]
        : [
          `node["amenity"="veterinary"](around:${radiusMeters},${lat},${lon});`,
          `node["shop"~"dairy|farm|butcher"](around:${radiusMeters},${lat},${lon});`,
          `node["craft"="dairy"](around:${radiusMeters},${lat},${lon});`
        ],
      fishery: roundIdx === 1
        ? [
          `node["shop"~"seafood|pet|fishing"](around:${radiusMeters},${lat},${lon});`,
          `node["amenity"="veterinary"](around:${radiusMeters},${lat},${lon});`
        ]
        : [
          `node["shop"~"seafood|pet|fishing|farm|agrarian|trade"](around:${radiusMeters},${lat},${lon});`,
          `node["amenity"="veterinary"](around:${radiusMeters},${lat},${lon});`
        ],
      medical: roundIdx === 1
        ? [
          `node["amenity"~"pharmacy|clinic|doctors"](around:${radiusMeters},${lat},${lon});`,
          `node["shop"~"chemist|herbalist"](around:${radiusMeters},${lat},${lon});`
        ]
        : [
          `node["amenity"~"pharmacy|clinic|doctors|hospital|dentist"](around:${radiusMeters},${lat},${lon});`,
          `node["shop"~"chemist|herbalist|medical_supply|optician"](around:${radiusMeters},${lat},${lon});`
        ],
      health_gym: roundIdx === 1
        ? [
          `node["leisure"~"fitness_centre|sports_centre"](around:${radiusMeters},${lat},${lon});`,
          `node["shop"~"nutrition_supplements|health_food|herbalist"](around:${radiusMeters},${lat},${lon});`
        ]
        : [
          `node["leisure"~"fitness_centre|sports_centre|stadium"](around:${radiusMeters},${lat},${lon});`,
          `node["shop"~"nutrition_supplements|health_food|herbalist|sports|massage"](around:${radiusMeters},${lat},${lon});`,
          `node["sport"~"fitness|yoga|gymnastics"](around:${radiusMeters},${lat},${lon});`
        ],
      beauty: roundIdx === 1
        ? [
          `node["shop"~"beauty|cosmetics|hairdresser"](around:${radiusMeters},${lat},${lon});`
        ]
        : [
          `node["shop"~"beauty|cosmetics|hairdresser|massage|perfumery"](around:${radiusMeters},${lat},${lon});`,
          `node["amenity"="spa"](around:${radiusMeters},${lat},${lon});`
        ],
      network: roundIdx === 1
        ? [
          `node["office"~"company|insurance|financial|employment_agency"](around:${radiusMeters},${lat},${lon});`,
          `node["shop"~"wholesale|trade"](around:${radiusMeters},${lat},${lon});`
        ]
        : [
          `node["office"~"company|insurance|financial|estate_agent|employment_agency|coworking"](around:${radiusMeters},${lat},${lon});`,
          `node["shop"~"wholesale|trade|variety_store|department_store"](around:${radiusMeters},${lat},${lon});`
        ]
    };
    const cls = clausesByCat[catKey] || clausesByCat.agri;
    return `[out:json][timeout:18];(\n${cls.join('\n')}\n);out 200;`;
  }

  async function fetchNominatimPhoneFallback(catKey, placeLabel, limitSeenMap, cfgLabel) {
    const termsMap = {
      agri: ['agriculture ' + placeLabel, 'nursery ' + placeLabel, 'krishi ' + placeLabel, 'tractor ' + placeLabel],
      dairy: ['dairy ' + placeLabel, 'veterinary ' + placeLabel, 'milk ' + placeLabel],
      fishery: ['fish farm ' + placeLabel, 'fisheries ' + placeLabel, 'aquaculture ' + placeLabel, 'fish seed ' + placeLabel],
      medical: ['medical ' + placeLabel, 'pharmacy ' + placeLabel, 'ayurvedic clinic ' + placeLabel, 'doctor ' + placeLabel],
      health_gym: ['gym ' + placeLabel, 'fitness ' + placeLabel, 'yoga ' + placeLabel, 'nutrition ' + placeLabel],
      beauty: ['beauty salon ' + placeLabel, 'spa ' + placeLabel, 'cosmetics ' + placeLabel],
      network: ['distributor ' + placeLabel, 'marketing office ' + placeLabel, 'wholesale ' + placeLabel]
    };
    const queries = termsMap[catKey] || termsMap.agri;
    for (const q of queries) {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&extratags=1&addressdetails=1&limit=25&countrycodes=in&q=${encodeURIComponent(q)}`);
        if (!res.ok) continue;
        const arr = await res.json();
        if (!Array.isArray(arr)) continue;
        for (const it of arr) {
          const tags = it.extratags || {};
          const rawPh = tags.phone || tags['contact:phone'] || tags['contact:mobile'] || tags.mobile || '';
          const ph10 = extractValidPhoneFromTags(rawPh);
          if (ph10.length !== 10 || limitSeenMap.has(ph10)) continue;
          const nm = (it.name || (it.display_name || '').split(',')[0] || '').trim();
          if (!nm) continue;
          limitSeenMap.set(ph10, {
            id: 'nom_' + (it.osm_id || ph10),
            name: nm,
            place: it.display_name ? it.display_name.split(',').slice(1, 3).join(', ').trim() || placeLabel : placeLabel,
            phone: ph10,
            category: cfgLabel,
            catKey: catKey
          });
        }
      } catch (_) { }
    }
  }

  function stopFreeOsmSearch() {
    state.searchAborted = true;
    try { if (state.activeSearchAbort) state.activeSearchAbort.abort(); } catch (_) { }
    const modal = document.getElementById('flgSearchProgressModal');
    if (modal) modal.style.display = 'none';
  }

  function updateSearchPopupUI(show, roundNum, radKm, foundCnt, namesList, subText, customSourceTitle) {
    const modal = document.getElementById('flgSearchProgressModal');
    if (!show) {
      if (modal) modal.style.display = 'none';
      return;
    }
    const rTitle = document.getElementById('flgSearchRoundTitle');
    const rSub = document.getElementById('flgSearchRoundSub');
    const cNum = document.getElementById('flgSearchCountNum');
    const lNames = document.getElementById('flgSearchLatestNames');
    if (modal) modal.style.display = 'flex';
    if (rTitle) {
      const srcPrefix = customSourceTitle ? `${customSourceTitle} • ` : '';
      rTitle.textContent = roundNum === 3
        ? `${srcPrefix}🔄 राउंड 3/3 (All बिज़नेस खोज • ${radKm} किमी)`
        : `${srcPrefix}🔄 राउंड ${roundNum} (${radKm} किमी खोज)`;
    }
    if (rSub && subText) rSub.textContent = subText;
    if (cNum) cNum.textContent = String(foundCnt || 0);
    if (lNames && Array.isArray(namesList)) {
      lNames.textContent = namesList.length ? 'ताज़ा मिले: ' + namesList.slice(-3).join(' • ') : 'नंबर तलाशे जा रहे हैं...';
    }
  }

  // 1. FREE API: Progressive Round-by-Round Phone Search with Dynamic Popup + Stop Button + Round 3 ALL Fallback
  async function searchFreeOsmLeads(catKey, radiusVal, consumeQuotaOnSuccess) {
    if (!hasSearchQuotaRemaining('osm')) return;

    state.searchAborted = false;
    state.activeSearchAbort = null;
    const isAllRadius = String(radiusVal || '').toLowerCase() === 'all';
    const radiusKm = isAllRadius ? 60 : (Number(radiusVal) || 10);

    const distOnly = (document.getElementById('flgDistrictSelect')?.value || '').replace(/\(.*\)/g, '').trim();
    const customCity = (document.getElementById('flgCityInput')?.value || '').trim();
    const queryPlace = customCity || distOnly || 'Indore';
    const fullLabel = getActiveSearchLocationLabel();

    const statusEl = document.getElementById('flgOsmStatus');
    const listEl = document.getElementById('flgOsmResults');
    const pagerEl = document.getElementById('flgOsmPager');
    const updateRoundStatus = (roundNum, radKm, foundCnt, note, namesList) => {
      if (statusEl) {
        statusEl.innerHTML = `<span style="color:#0f766e;">🔄 <strong>राउंड ${roundNum}/3</strong> (${radKm} किमी): <strong>${escHtml(fullLabel)}</strong> में फ़ोन नंबर खोजे जा रहे हैं...</span> <span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:99px;font-size:0.75rem;">मिले: ${foundCnt} नंबर</span> ${note ? `<div style="font-size:0.75rem;color:#475569;margin-top:2px;">${note}</div>` : ''}`;
      }
      updateSearchPopupUI(true, roundNum, radKm, foundCnt, namesList || [], note || 'कम से कम 5–10 वैध मोबाइल नंबर खोजे जा रहे हैं...');
    };

    if (listEl) listEl.innerHTML = '<div style="padding:16px;text-align:center;color:#0f766e;font-weight:800;background:#f0fdfa;border:1.5px dashed #5eead4;border-radius:10px;">🔎 लाइव राउंड-बाय-राउंड खोज जारी है — कम से कम 5–10 मोबाइल नंबर जुटाए जा रहे हैं...</div>';
    if (pagerEl) pagerEl.style.display = 'none';

    const cacheKey = `FLG_OSM_R4_${catKey}_${queryPlace.toLowerCase()}_${radiusVal}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (cached && Array.isArray(cached.rows) && cached.rows.length > 0 && Date.now() - cached.ts < 30 * 60 * 1000) {
        state.osmResults = cached.rows;
        state.osmPage = 1;
        state.osmCity = fullLabel;
        state.osmCat = catKey;
        if (consumeQuotaOnSuccess) consumeSearchQuota('osm');
        renderOsmResults();
        if (statusEl) statusEl.innerHTML = `✅ <strong>${escHtml(fullLabel)}</strong> से <strong>${state.osmResults.length}</strong> मोबाइल नंबर वाली लीड्स तैयार हैं।`;
        return;
      }
    } catch (_) { }

    const byPhone = new Map();
    const foundNames = [];
    let totalMapped = 0;

    try {
      updateRoundStatus(1, isAllRadius ? 25 : radiusKm, 0, `${queryPlace} की लोकेशन जांची जा रही है...`, []);
      let lat = null, lon = null;
      try {
        const omRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(queryPlace)}&count=3&language=en&format=json`);
        if (omRes.ok) {
          const omJson = await omRes.json();
          const inHit = (omJson.results || []).find(r => r.country_code === 'IN') || (omJson.results || [])[0];
          if (inHit && typeof inHit.latitude === 'number') {
            lat = inHit.latitude;
            lon = inHit.longitude;
          }
        }
      } catch (_) { }

      if (!state.searchAborted && (lat === null || lon === null)) {
        try {
          const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(fullLabel)}`);
          if (geoRes.ok) {
            const rawGeo = await geoRes.text();
            const geoData = JSON.parse(rawGeo);
            if (Array.isArray(geoData) && geoData[0]) {
              lat = Number(geoData[0].lat);
              lon = Number(geoData[0].lon);
            }
          }
        } catch (_) { }
      }

      if (lat === null || lon === null) {
        updateSearchPopupUI(false);
        if (statusEl) statusEl.innerHTML = `⚠️ "${escHtml(fullLabel)}" लोकेशन नहीं मिली — आपका सर्च कोटा (count) नहीं काटा गया है। कृपया नीचे <strong>Google Maps पर खोजें</strong> दबाएं।`;
        if (listEl) listEl.innerHTML = '';
        return;
      }

      const cfg = OSM_CATEGORIES[catKey] || OSM_CATEGORIES.agri;
      const baseKm = isAllRadius ? 25 : Math.min(Math.max(Number(radiusKm) || 10, 5), 40);
      const roundsKm = [baseKm, Math.max(25, baseKm + 10), isAllRadius ? 60 : Math.max(30, baseKm)];

      for (let rIdx = 0; rIdx < roundsKm.length; rIdx++) {
        if (state.searchAborted) break;
        const km = roundsKm[rIdx];
        const roundNote = rIdx === 0
          ? 'मुख्य श्रेणी की दुकानों में मोबाइल नंबर खोजे जा रहे हैं...'
          : (rIdx === 1
            ? 'कम से कम 5–10 नंबर पूरे करने के लिए दायरा व संबंधित व्यवसाय बढ़ाए जा रहे हैं...'
            : 'नंबर कम मिलने पर तीसरे चरण में सभी श्रेणियों (All Business) में खोज जारी है...');
        updateRoundStatus(rIdx + 1, km, byPhone.size, roundNote, foundNames);

        const q = buildRoundOverpassQuery(catKey, km * 1000, lat, lon, rIdx + 1);
        let osmJson = null;
        for (const mUrl of FAST_OVERPASS_MIRRORS) {
          if (state.searchAborted) break;
          osmJson = await postOverpassWithCancel(mUrl, q, 14000);
          if (osmJson) break;
        }
        if (state.searchAborted) break;

        const elements = (osmJson && Array.isArray(osmJson.elements)) ? osmJson.elements : [];
        for (const el of elements) {
          const tags = el.tags || {};
          const shopName = tags['name:hi'] || tags.name || tags.brand || '';
          if (!shopName) continue;
          totalMapped++;
          const rawPhone = tags.phone || tags['contact:phone'] || tags['contact:mobile'] || tags.mobile || '';
          const phone10 = extractValidPhoneFromTags(rawPhone);
          if (phone10.length !== 10 || byPhone.has(phone10)) continue;
          const area = [tags['addr:street'], tags['addr:suburb'], tags['addr:city'] || fullLabel].filter(Boolean).join(', ');
          const tagCat = tags.shop || tags.amenity ? `🌐 All (${tags.shop || tags.amenity})` : cfg.label;
          byPhone.set(phone10, {
            id: 'osm_' + el.id,
            name: shopName,
            place: area || fullLabel,
            phone: phone10,
            category: rIdx === 2 ? tagCat : cfg.label,
            catKey: catKey
          });
          foundNames.push(shopName);
          updateSearchPopupUI(true, rIdx + 1, km, byPhone.size, foundNames, roundNote);
        }

        // Update visible results progressively in the background
        state.osmResults = Array.from(byPhone.values());
        state.osmCity = fullLabel;
        state.osmCat = catKey;
        if (state.osmResults.length > 0) renderOsmResults();

        if (state.searchAborted || byPhone.size >= 10 || (rIdx >= 1 && byPhone.size >= 5)) {
          break;
        }
      }

      // Backup Round: Nominatim extratags if still < 5 & not stopped by user
      if (!state.searchAborted && byPhone.size < 5) {
        updateRoundStatus(3, roundsKm[2], byPhone.size, 'पब्लिक डायरेक्टरी से बचे हुए नंबर जोड़े जा रहे हैं...', foundNames);
        await fetchNominatimPhoneFallback(catKey, queryPlace, byPhone, cfg.label);
      }

      const rows = Array.from(byPhone.values());
      state.osmResults = rows;
      state.osmPage = 1;
      state.osmCity = fullLabel;
      state.osmCat = catKey;
      updateSearchPopupUI(false);

      if (rows.length > 0 && consumeQuotaOnSuccess) {
        consumeSearchQuota('osm');
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), rows })); } catch (_) { }
      }

      renderOsmResults();
      if (statusEl) {
        if (rows.length > 0) {
          const stoppedTag = state.searchAborted ? '⏹️ रोका गया • ' : '✅ ';
          statusEl.innerHTML = `${stoppedTag}<strong>${escHtml(fullLabel)}</strong> व आसपास से कुल <strong>${rows.length}</strong> मोबाइल/फ़ोन नंबर वाली लीड्स मिलीं।`;
        } else {
          statusEl.innerHTML = state.searchAborted
            ? `⏹️ खोज रोकी गई (0 नंबर मिले थे — कोटा नहीं काटा गया)।`
            : `ℹ️ <strong>${escHtml(fullLabel)}</strong> की मुफ़्त डायरेक्टरी में फ़ोन नंबर दर्ज नहीं मिले — <strong>आपका दैनिक कोटा (count) नहीं काटा गया!</strong> नीचे <strong>Google Maps</strong> से नंबर जोड़ें।`;
        }
      }
    } catch (err) {
      updateSearchPopupUI(false);
      const partial = Array.from(byPhone.values());
      if (partial.length > 0) {
        state.osmResults = partial;
        state.osmPage = 1;
        if (consumeQuotaOnSuccess) consumeSearchQuota('osm');
        renderOsmResults();
        if (statusEl) statusEl.innerHTML = `⏹️ आंशिक खोज से <strong>${partial.length}</strong> नंबर सुरक्षित रखे गए हैं।`;
      } else {
        if (statusEl) statusEl.innerHTML = '⚠️ Free API सर्वर अभी व्यस्त है — <strong>आपका कोटा नहीं काटा गया</strong>। कृपया नीचे <strong>Google Maps पर खोजें</strong> उपयोग करें।';
        if (listEl) listEl.innerHTML = '';
      }
    }
  }

  function renderOsmResults() {
    const listEl = document.getElementById('flgOsmResults');
    const pagerEl = document.getElementById('flgOsmPager');
    const clearBtn = document.getElementById('flgClearOsmBtn');
    savePersistedSearchResults();
    if (!listEl) return;

    const total = state.osmResults.length;
    if (clearBtn) clearBtn.style.display = total > 0 ? 'inline-flex' : 'none';
    if (!total) {
      const cfg = OSM_CATEGORIES[state.osmCat] || OSM_CATEGORIES.agri;
      listEl.innerHTML = `
        <div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:12px;padding:14px;text-align:center;">
          <div style="font-weight:900;color:#92400e;margin-bottom:6px;">📵 इस क्षेत्र की मुफ़्त सूची में फ़ोन नंबर दर्ज नहीं मिले (कोटा सुरक्षित है)</div>
          <div style="font-size:0.78rem;color:#78350f;font-weight:700;margin-bottom:10px;">ग्रामीण व कस्बाई क्षेत्रों में OpenStreetMap पर कई दुकानदार अपना नंबर नहीं डालते — नीचे बटन दबाकर यहीं <strong>Google Maps</strong> खोलें।</div>
          <button type="button" onclick="window.FreeLeadGenEngine.openInlineGoogleMaps()" style="display:inline-flex;align-items:center;gap:6px;background:#2563eb;color:#fff;padding:9px 16px;border-radius:9px;border:none;cursor:pointer;font-weight:900;">
            🗺️ इसी पेज में Google Maps खोलें
          </button>
        </div>`;
      if (pagerEl) pagerEl.style.display = 'none';
      return;
    }

    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (state.osmPage > totalPages) state.osmPage = totalPages;
    if (state.osmPage < 1) state.osmPage = 1;
    const start = (state.osmPage - 1) * PAGE_SIZE;
    const slice = state.osmResults.slice(start, start + PAGE_SIZE);

    listEl.innerHTML = slice.map((r, i) => {
      const absIdx = start + i;
      const mapPinUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name + ' ' + r.place)}`;
      const isLl = Boolean(r.isLandline) || !(/^[6-9]\d{9}$/.test(cleanMob10(r.phone)));
      const waMsg = isLl ? '' : buildProfessionalWelcomeMessage(r.name, r.category, r.place, r.catKey || state.osmCat);
      return `
        <div style="border:1.5px solid #cbd5e1;border-radius:11px;padding:10px 12px;background:#ffffff;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div style="min-width:200px;flex:1;">
            <div style="font-weight:900;font-size:0.9rem;color:#0f172a;">${absIdx + 1}. ${escHtml(r.name)}</div>
            <div style="font-size:0.78rem;color:#475569;font-weight:700;margin-top:2px;">📍 ${escHtml(r.place)}</div>
            <div style="font-size:0.78rem;color:${isLl ? '#0369a1' : '#15803d'};font-weight:900;margin-top:2px;">
              ${isLl ? `☎️ ${escHtml(r.phone)} (लैंडलाइन)` : `📱 ${escHtml(r.phone)}`}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            ${r.savedToDiary ? `<span style="background:#dcfce7;color:#166534;padding:5px 8px;border-radius:8px;font-weight:800;font-size:0.72rem;">✅ जोड़ा गया</span>` : ''}
            <button type="button" onclick="window.FreeLeadGenEngine.saveOsmToDiary(${absIdx})" style="background:#1d4ed8;color:#fff;border:none;padding:7px 10px;border-radius:8px;font-weight:800;font-size:0.76rem;cursor:pointer;">
              ${r.savedToDiary ? (isLl ? '✓ डायरी में जुड़ा' : '💬 फिर परिचय भेजें') : (isLl ? '➕ डायरी में जोड़ें' : '➕ जोड़ें व परिचय भेजें')}
            </button>
            ${isLl
              ? `<a href="tel:${escHtml(r.phone)}" style="background:#0284c7;color:#fff;padding:7px 10px;border-radius:8px;font-weight:800;font-size:0.76rem;text-decoration:none;">📞 कॉल</a>`
              : `<a href="https://wa.me/91${r.phone}?text=${encodeURIComponent(waMsg)}" target="_blank" style="background:#15803d;color:#fff;padding:7px 10px;border-radius:8px;font-weight:800;font-size:0.76rem;text-decoration:none;">💬 WhatsApp</a>`}
            <a href="${mapPinUrl}" target="_blank" rel="noopener" style="background:#eff6ff;color:#1d4ed8;border:1px solid #93c5fd;padding:6px 9px;border-radius:8px;font-weight:800;font-size:0.76rem;text-decoration:none;">
              Maps ↗
            </a>
            <button type="button" onclick="window.FreeLeadGenEngine.removeOsmResult(${absIdx})" title="सूची से हटाएं" style="background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;padding:6px 9px;border-radius:8px;font-weight:800;font-size:0.76rem;cursor:pointer;">
              🗑️
            </button>
          </div>
        </div>
      `;
    }).join('');

    if (pagerEl) {
      pagerEl.style.display = 'flex';
      pagerEl.innerHTML = `
        <button type="button" ${state.osmPage <= 1 ? 'disabled' : ''} onclick="window.FreeLeadGenEngine.setOsmPage(${state.osmPage - 1})">« पिछला 15</button>
        <span>पेज ${state.osmPage} / ${totalPages} (कुल ${total} में से ${start + 1}–${Math.min(start + PAGE_SIZE, total)})</span>
        <button type="button" ${state.osmPage >= totalPages ? 'disabled' : ''} onclick="window.FreeLeadGenEngine.setOsmPage(${state.osmPage + 1})">अगला 15 »</button>
      `;
    }
  }

  const CATEGORY_PITCH_MAP = {
    agri: 'हम किसानों व कृषि सेवा केंद्रों को प्रमाणित Biofit जैविक उत्पाद (स्टिमरिच, बायो-99, शेत व एनपीके) उपलब्ध कराकर फसल पैदावार बढ़ाने और स्थायी ग्राहक जोड़ने में सहयोग करते हैं।',
    dairy: 'हम डेयरी फार्म व पशुपालक साथियों को वैज्ञानिक पशु-पोषण (Pet-Vet / CFC Plus) द्वारा दूध और फैट बढ़ाने व अतिरिक्त व्यवसाय आय में सहयोग करते हैं।',
    fishery: 'हम मछली पालन व एक्वाकल्चर केंद्रों को पानी की गुणवत्ता, मछली स्वास्थ्य और वृद्धि बढ़ाने वाले प्रमाणित जैविक सप्लीमेंट्स में सहयोग करते हैं।',
    medical: 'हम मेडिकल, डॉक्टर, क्लिनिक व आयुर्वेदिक स्वास्थ्य क्षेत्र में प्रमाणित Naturamore न्यूट्रिशनल सप्लीमेंट और प्राकृतिक वेलनेस रेंज के साथ कार्य करने में सहयोग करते हैं।',
    health_gym: 'हम जिम, फिटनेस, योग व वेलनेस केंद्रों को प्रमाणित Naturamore प्रोटीन, फिटनेस और इम्युनिटी सप्लीमेंट रेंज के साथ अतिरिक्त ग्राहक आय बढ़ाने में सहयोग करते हैं।',
    beauty: 'हम Herbs & More की 100% केमिकल-मुक्त व पैराबेन-मुक्त आयुर्वेदिक स्किन, हेयर और हर्बल ब्यूटी केयर रेंज के साथ ब्यूटी पार्लर, स्पा व सैलून व्यवसायों को बेहतर ग्राहक परिणाम और नियमित आय बढ़ाने में सहयोग करते हैं।',
    network: 'हम बिना किसी बड़े निवेश के E-Teller और आरोग्यम डिजिटल नेटवर्क के माध्यम से स्थानीय व्यवसायों व उद्यमियों की साप्ताहिक आय बढ़ाने में सहयोग करते हैं।'
  };

  function resolveCatPitchKey(catKey, bizCategory) {
    const k = String(catKey || '').toLowerCase();
    if (CATEGORY_PITCH_MAP[k]) return k;
    const raw = String(bizCategory || '').toLowerCase();
    if (/fish|aqua|मछली|एक्वा/.test(raw)) return 'fishery';
    if (/gym|fitness|yoga|जिम|फिटनेस|योग/.test(raw)) return 'health_gym';
    if (/beauty|salon|parlour|spa|makeup|ब्यूटी|पार्लर|सैलून|स्पा|कॉस्मेटिक|स्किन/.test(raw)) return 'beauty';
    if (/dairy|vet|milk|डेयरी|पशु|दूध/.test(raw)) return 'dairy';
    if (/medical|pharma|clinic|doctor|ayurved|mr|मेडिकल|डॉक्टर|आयुर्वेद/.test(raw)) return 'medical';
    if (/network|business|mlm|distributor|नेटवर्क|बिज़नेस/.test(raw)) return 'network';
    return 'agri';
  }

  function buildProfessionalWelcomeMessage(recipientName, bizCategory, place, catKey) {
    const id = getUserIdentity();
    const refLink = `https://aarogyamindia.online/?share_id=${encodeURIComponent(id.shareId)}`;
    const senderMobText = id.mobile ? `\nमोबाइल / WhatsApp: ${id.mobile}` : '';
    const areaText = place ? ` (${place})` : '';
    const cleanName = String(recipientName || '').trim();
    const hasName = cleanName.length >= 2 && !/^(दुकान|shop|store|lead|none|null)$/i.test(cleanName);
    const resolvedKey = resolveCatPitchKey(catKey || document.getElementById('flgCatSelect')?.value, bizCategory);
    const pitchLine = CATEGORY_PITCH_MAP[resolvedKey] || CATEGORY_PITCH_MAP.agri;

    const greetingLine = hasName
      ? `नमस्कार! आपके प्रतिष्ठान "${cleanName}"${areaText} को देखकर आपसे संपर्क कर के प्रसन्नता हुई।`
      : `श्रीमान जी, नमस्कार!\n\nआपके प्रतिष्ठान व व्यावसायिक स्थान${areaText} को देखकर आपसे संपर्क कर के प्रसन्नता हुई।`;

    return `${greetingLine}\n\n` +
      `मैं *${id.name}* (सलाहकार ID: ${id.shareId}, आरोग्यम इंडिया) हूँ। ${pitchLine}\n\n` +
      `यदि आप अपने व्यवसाय में इस प्रमाणित रेंज या सहयोग के बारे में जानना चाहते हैं, तो कृपया इस संदेश का उत्तर दें:${senderMobText}\n` +
      `वेबसाइट: ${refLink}\n\n` +
      `(यदि यह आपके कार्यक्षेत्र के अनुरूप न हो, तो कृपया बताएं — दोबारा संदेश नहीं भेजा जाएगा। धन्यवाद! 🙏)`;
  }

  function showWelcomeSendBanner(recipientName, phone10, msgText) {
    const banner = document.getElementById('flgWelcomeSendBanner');
    const prev = document.getElementById('flgWelcomeMsgPreview');
    const cta = document.getElementById('flgWelcomeWaCta');
    const copyBtn = document.getElementById('flgWelcomeCopyBtn');
    const waUrl = `https://wa.me/91${phone10}?text=${encodeURIComponent(msgText)}`;
    if (prev) prev.textContent = msgText;
    if (cta) cta.href = waUrl;
    if (copyBtn) {
      copyBtn.onclick = () => copyTextSafe(msgText, '✅ परिचय संदेश कॉपी हो गया!');
    }
    if (banner) {
      banner.style.display = 'block';
      try { banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) { }
    }
    return waUrl;
  }

  async function saveContactToDiaryCloudAndLocal(item, openWelcomeChat) {
    const id = getUserIdentity();
    const mob10 = cleanMob10(item.phone || item.mobile || '');
    if (mob10.length !== 10) {
      notify('❌ बिना वैध 10-अंकीय मोबाइल नंबर के लीड डायरी में नहीं जोड़ी जा सकती!', 'error');
      return false;
    }

    const activeCat = item.catKey || document.getElementById('flgCatSelect')?.value || 'agri';
    const welcomeMsg = buildProfessionalWelcomeMessage(item.name, item.category || item.need, item.place, activeCat);
    const waUrl = showWelcomeSendBanner(item.name, mob10, welcomeMsg);
    if (openWelcomeChat && typeof window.open === 'function') {
      try { window.open(waUrl, '_blank', 'noopener'); } catch (_) { }
    }

    const nowIso = new Date().toISOString();
    const originSrc = item.source || 'osm_free_api';
    const formattedNeed = `🔍 सर्च लीड [${item.category || 'दुकान/केंद्र'}]: ${item.need || item.name}`;

    const localEntry = {
      id: item.id || ('lead_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5)),
      name: item.name,
      mobile: mob10,
      place: item.place || 'स्थानीय क्षेत्र',
      type: 'customer',
      need: formattedNeed,
      filled_answer: item.need || item.category || item.name,
      source: originSrc,
      topic: item.catKey || 'search',
      referred_by: id.shareId,
      distributor_mobile: id.mobile,
      created_at: nowIso,
      followup_done: false,
      activity_log: [{ timestamp: nowIso, remark: `${formattedNeed} (${item.place})` }]
    };
    const addedLocally = saveLocalDiaryEntry(id.mobile, localEntry);

    try {
      const stName = (document.getElementById('flgStateSelect')?.value || '').trim();
      const surveyRow = {
        name: item.name || mob10,
        mobile: mob10,
        state: stName || item.place || '',
        district: item.place || '',
        village: item.place || '',
        occupation: `🔍 सर्च लीड (${item.category || 'दुकान'})`,
        selected_categories: [item.catKey || 'search_lead', originSrc],
        category_answers: {
          need: formattedNeed,
          filled_answer: item.need || item.category || item.name,
          lead_origin: 'search_api',
          topic: item.catKey || 'agri',
          source: originSrc,
          entity_type: 'customer',
          referred_by: id.shareId,
          created_by_mobile: id.mobile,
          distributor_mobile: id.mobile,
          timestamp: nowIso
        },
        created_at: nowIso,
        updated_at: nowIso
      };
      if (id.uuid) surveyRow.profile_id = id.uuid;
      await fetch(`${SUPABASE_URL}/rest/v1/surveys`, {
        method: 'POST',
        headers: Object.assign({}, HDRS, { Prefer: 'return=minimal' }),
        body: JSON.stringify([surveyRow])
      });
    } catch (_) { }

    // Cross-device sync: also mirror Search lead into smart_diary_vault (WITHOUT creating a profiles row!)
    if (!id.isGuest && id.mobile) {
      try {
        const vr = await fetch(`${SUPABASE_URL}/rest/v1/smart_diary_vault?mobile=eq.${encodeURIComponent(id.mobile)}&select=entries&limit=1`, { headers: HDRS });
        let vaultList = [];
        if (vr.ok) {
          const rows = await vr.json();
          const raw = rows && rows[0] ? rows[0].entries : [];
          vaultList = typeof raw === 'string' ? JSON.parse(raw) : (Array.isArray(raw) ? raw : []);
        }
        if (!Array.isArray(vaultList)) vaultList = [];
        if (!vaultList.some(e => e && cleanMob10(e.mobile) === mob10)) {
          vaultList.unshift(localEntry);
          await fetch(`${SUPABASE_URL}/rest/v1/smart_diary_vault?on_conflict=mobile`, {
            method: 'POST',
            headers: Object.assign({}, HDRS, { Prefer: 'resolution=merge-duplicates' }),
            body: JSON.stringify({ mobile: id.mobile, entries: JSON.stringify(vaultList), updated_at: nowIso })
          });
        }
      } catch (_) { }
    }

    notify(addedLocally ? `✅ "${item.name}" डायरी में जुड़ गए!` : `ℹ️ "${item.name}" पहले से डायरी में हैं।`, 'success');
    syncReferralsIncremental(true);
    return true;
  }

  function formatReadableRegSource(rawSrc) {
    const s = String(rawSrc || '').trim();
    const sl = s.toLowerCase();
    if (!s || sl === 'referral_link' || sl === 'registration') return 'रेफ़रल लिंक';
    if (sl.includes('सखी') || sl.includes('sakhi')) return 'सखी AI विज़िटर';
    if (sl.includes('facebook') || sl === 'fb') return 'Facebook';
    if (sl.includes('instagram') || sl === 'ig') return 'Instagram';
    if (sl.includes('checkout')) return 'चेकआउट (ई-बुक खरीद)';
    if (sl.includes('pwa')) return 'PWA मोबाइल ऐप';
    if (sl.includes('myteam')) return 'MyTeam शेयर';
    if (sl.includes('free_lead_form')) return '4-बटन लीड फ़ॉर्म';
    if (sl.includes('tube')) return 'Aarogyam Tube';
    if (sl.includes('library')) return 'My Library';
    if (sl.includes('modal') || sl.includes('homepage')) return 'वेबसाइट पॉपअप';
    if (sl.includes('खरीफ') || sl.includes('खेती') || sl.includes('कॉम्बो') || sl.includes('e-book')) return s;
    return s;
  }

  function classifyLeadOriginAndTopic(raw) {
    const src = String(raw.source || '').toLowerCase();
    const need = String(raw.need || '').toLowerCase();
    const isSearch = /osm|maps|search|manual|geoapify|datagov|सर्च/.test(src + ' ' + need);
    const origin = isSearch ? 'search' : 'link';

    let topic = String(raw.topic || '').toLowerCase();
    if (!['agri', 'health', 'beauty', 'network', 'general'].includes(topic)) {
      const comb = src + ' ' + need + ' ' + String(raw.type || '').toLowerCase();
      if (/agri|krishi|kheti|jaivik|jevik|fertilizer|seed|farm|crop|खरीफ|खेती|कृषि|फसल|पशु|dairy|डेयरी|मछली|fish/.test(comb)) topic = 'agri';
      else if (/health|helth|स्वास्थ्य|शुगर|लिवर|जोड़|medical|gym|yoga/.test(comb)) topic = 'health';
      else if (/beauty|skin|ब्यूटी|स्किन|बाल|पार्लर|cosmetic/.test(comb)) topic = 'beauty';
      else if (/network|direct selling|mlm|pathfinder|नेटवर्क|बिज़नेस|ई-टेलर|prospect/.test(comb)) topic = 'network';
      else topic = isSearch ? 'agri' : 'general';
    }
    return { origin, topic };
  }

  function isHubEligibleLocalLead(le) {
    if (!le || le.is_side_diary) return false;
    const src = String(le.source || '').toLowerCase();
    const orig = String(le.origin || le.lead_origin || '').toLowerCase();
    if (orig === 'link' || orig === 'link_form' || orig === 'search' || orig === 'search_api' || orig === 'lead_form') return true;
    return /osm|maps|search|manual|geoapify|datagov|lead_form|referral_link/.test(src);
  }

  // 2. ZERO-EGRESS DYNAMIC PAGINATED REFERRAL + SEARCH LEAD SYNC (100% Own Referrals, Zero 100-Row Cap, Excludes old G1!)
  async function syncReferralsIncremental(force) {
    let id = getUserIdentity();
    const statusEl = document.getElementById('flgSyncStatus');

    if (id.isGuest) {
      state.leads = [];
      if (statusEl) statusEl.textContent = '🔒 अपने रेफ़रल व लीड्स देखने के लिए ऊपर लॉगिन करें।';
      renderFollowupList();
      return;
    }

    const cacheKey = `FLG_REF_CACHE_V4_${id.mobile}`;
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      if (!force && cached && Array.isArray(cached.rows) && (Date.now() - cached.ts < 5 * 60 * 1000)) {
        state.leads = cached.rows;
        if (statusEl) statusEl.textContent = `📋 कुल ${cached.rows.length} रेफ़रल व खोज लीड्स तैयार हैं (15/पेज)।`;
        renderFollowupList();
        return;
      }
    } catch (_) { }

    if (statusEl) statusEl.textContent = '⏳ आपके सभी Share ID रेफ़रल व खोजे गए नंबर सिंक हो रहे हैं...';
    try {
      id = await resolveSelfProfileFromCloud(id);

      const profOrParts = [];
      if (id.shareId && id.shareId !== 'GUEST') profOrParts.push(`referral_code.eq.${encodeURIComponent(id.shareId)}`);
      if (id.mobile) profOrParts.push(`referral_mobile.eq.${encodeURIComponent(id.mobile)}`);
      if (id.uuid) profOrParts.push(`referred_by.eq.${encodeURIComponent(id.uuid)}`);

      const profPromise = profOrParts.length
        ? fetchAllPaginatedSupabase(`profiles?or=(${profOrParts.join(',')})&select=id,full_name,mobile,State,district,share_id,interest,occupation,registration_source,is_active,created_at&order=created_at.desc`)
        : Promise.resolve([]);

      const survPromise = id.mobile
        ? fetchAllPaginatedSupabase(`surveys?or=(category_answers-%3E%3Ecreated_by_mobile.eq.${encodeURIComponent(id.mobile)},category_answers-%3E%3Edistributor_mobile.eq.${encodeURIComponent(id.mobile)})&select=id,name,mobile,state,district,occupation,category_answers,created_at&order=created_at.desc`)
        : Promise.resolve([]);

      const [profs, survs] = await Promise.all([profPromise, survPromise]);
      const byMob = new Map();
      const profActiveByMob = new Map();

      (Array.isArray(profs) ? profs : []).forEach(p => {
        if (String(p.registration_source || '').toUpperCase() === 'DELETED_BY_ADMIN') return;
        const m = cleanMob10(p.mobile);
        if (m.length !== 10 || m === id.mobile) return;
        profActiveByMob.set(m, Boolean(p.is_active));
        const src = p.registration_source || 'referral_link';
        const readableSrc = formatReadableRegSource(src);
        const needTxt = p.interest || p.occupation || `सोर्स: ${readableSrc}`;
        const meta = classifyLeadOriginAndTopic({ source: src, need: [p.interest, p.occupation, src].filter(Boolean).join(' '), topic: p.interest });
        const item = {
          id: 'ref_' + p.id,
          name: p.full_name || m,
          mobile: m,
          share_id: p.share_id || '',
          memberActive: Boolean(p.is_active),
          regSource: readableSrc,
          place: [p.district, p.State].filter(Boolean).join(', ') || 'ऑनलाइन रेफ़रल',
          need: p.interest ? `${readableSrc}: ${p.interest}` : `सोर्स: ${readableSrc}`,
          filled_answer: needTxt,
          source: src,
          origin: 'link',
          topic: meta.topic,
          created_at: p.created_at
        };
        byMob.set(m, item);
      });

      // Only include SEARCH-found leads & Lead Form joins from surveys (NEVER manual G1 / Team Entry contacts!)
      (Array.isArray(survs) ? survs : []).forEach(s => {
        const m = cleanMob10(s.mobile);
        if (m.length !== 10 || m === id.mobile) return;
        const ans = s.category_answers || {};
        const src = String(ans.source || '').toLowerCase();
        const leadOrig = String(ans.lead_origin || '').toLowerCase();
        const isSearchLead = leadOrig === 'search_api' || /osm_free_api|google_maps_manual|geoapify|datagov/.test(src);
        const isLinkFormLead = leadOrig === 'lead_form' || leadOrig === 'link_form' || src.includes('lead_form') || src === 'referral_link';
        if (!isSearchLead && !isLinkFormLead) return;

        const rawNeed = ans.need || s.occupation || '';
        const filled = ans.filled_answer || rawNeed;
        const meta = classifyLeadOriginAndTopic({ source: src, need: rawNeed, topic: ans.topic, type: ans.entity_type });
        const isProfAct = profActiveByMob.has(m) ? profActiveByMob.get(m) : false;
        const existing = byMob.get(m);
        if (isLinkFormLead) {
          byMob.set(m, {
            id: existing ? existing.id : ('surv_' + s.id),
            name: (existing && existing.name) || s.name || m,
            mobile: m,
            share_id: (existing && existing.share_id) || '',
            memberActive: isProfAct,
            regSource: (existing && existing.regSource) || '4-बटन लीड फ़ॉर्म',
            place: [s.district || ans.district, s.state || ans.state].filter(Boolean).join(', ') || (existing && existing.place) || 'ऑनलाइन रेफ़रल',
            need: rawNeed,
            filled_answer: filled,
            source: src || 'free_lead_form',
            origin: 'link',
            topic: meta.topic,
            created_at: s.created_at || (existing && existing.created_at)
          });
        } else if (!existing || existing.origin === 'search') {
          byMob.set(m, {
            id: 'surv_' + s.id,
            name: s.name || m,
            mobile: m,
            memberActive: false,
            regSource: 'सर्च API / नक्शा',
            place: [s.district || ans.district, s.state || ans.state].filter(Boolean).join(', ') || 'स्थानीय',
            need: rawNeed,
            filled_answer: filled,
            source: src || 'search',
            origin: 'search',
            topic: meta.topic,
            created_at: s.created_at
          });
        }
      });

      // Include local-only Search / Lead Form entries (never old G1 manual entries)
      loadLocalDiary(id.mobile).forEach(le => {
        if (!isHubEligibleLocalLead(le)) return;
        const m = cleanMob10(le.mobile);
        const key = m.length === 10 ? m : le.id;
        if (key && !byMob.has(key)) {
          const meta = classifyLeadOriginAndTopic(le);
          byMob.set(key, Object.assign({
            origin: meta.origin,
            topic: meta.topic,
            memberActive: Boolean(le.memberActive),
            filled_answer: le.filled_answer || le.need
          }, le));
        }
      });

      const merged = Array.from(byMob.values()).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      state.leads = merged;
      localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), rows: merged }));
      if (statusEl) statusEl.textContent = `✅ सिंक पूर्ण: कुल ${merged.length} रेफ़रल व खोज लीड्स (15-15 के पेज में व्यवस्थित)।`;
      renderFollowupList();
    } catch (err) {
      if (statusEl) statusEl.textContent = '💾 लोकल खोज व रेफ़रल डेटा दिखाया जा रहा है।';
      renderFollowupList();
    }
  }

  function getHiddenSet(mob) {
    try {
      const arr = JSON.parse(localStorage.getItem(`AI_HIDDEN_DIARY_CONTACTS_${mob || 'guest'}`) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) { return new Set(); }
  }

  function addHiddenEntry(mob, keyA, keyB) {
    const s = getHiddenSet(mob);
    if (keyA) s.add(String(keyA));
    if (keyB) s.add(String(keyB));
    try { localStorage.setItem(`AI_HIDDEN_DIARY_CONTACTS_${mob || 'guest'}`, JSON.stringify(Array.from(s))); } catch (_) { }
  }

  function removeOsmResult(absIdx) {
    if (!Array.isArray(state.osmResults) || absIdx < 0 || absIdx >= state.osmResults.length) return;
    state.osmResults.splice(absIdx, 1);
    savePersistedSearchResults();
    renderOsmResults();
    notify('🗑️ परिणाम सूची से हटा दिया गया।', 'success');
  }

  function buildMemberActivationMessage(it, sponsorId) {
    const nm = it.name || 'साथी';
    const refSid = it.share_id ? ` (ID: ${it.share_id})` : '';
    return `नमस्ते ${nm} जी! 🙏\n\nआपने आरोग्यम इंडिया पर मेरे रेफ़रल लिंक (${sponsorId.shareId}) से अपना खाता${refSid} रजिस्टर किया है, लेकिन आपकी ID अभी *इनएक्टिव (Inactive)* है।\n\n👑 मात्र ₹99 की कोई 1 ई-बुक या प्लान लेकर अपनी ID अभी *लाइफटाइम एक्टिव* करें — जिससे आपके नाम व नंबर से जुड़े रेफ़रल, 10% वॉलेट बचत और सखी AI के सभी प्रीमियम फीचर्स तुरंत अनलॉक हो जाएंगे!\n\n👉 अभी एक्टिव करें: https://aarogyamindia.online/ebooks/my-library.html?tab=available#available`;
  }

  function renderFollowupList() {
    const id = getUserIdentity();
    const box = document.getElementById('flgReferralList');
    const pagerEl = document.getElementById('flgLeadPager');
    if (!box) return;
    const viewerIsActive = isUserActiveTierSync(id.mobile);

    const allRaw = state.leads.length
      ? state.leads
      : loadLocalDiary(id.mobile).filter(isHubEligibleLocalLead).map(le => {
          const meta = classifyLeadOriginAndTopic(le);
          return Object.assign({ origin: meta.origin, topic: meta.topic, memberActive: Boolean(le.memberActive), filled_answer: le.filled_answer || le.need }, le);
        });
    const all = allRaw.filter(Boolean);

    const linkCnt = all.filter(x => x.origin === 'link').length;
    const searchCnt = all.filter(x => x.origin === 'search').length;
    const activeCnt = all.filter(x => x.origin === 'link' && x.memberActive).length;
    const inactiveCnt = all.filter(x => x.origin === 'link' && !x.memberActive).length;
    const elAllCnt = document.getElementById('flgRefCountBadge');
    const elTabCnt = document.getElementById('flgTabFollowupCount');
    const elLnk = document.getElementById('flgCntLink');
    const elSrc = document.getElementById('flgCntSearch');
    const elAct = document.getElementById('flgCntActive');
    const elInact = document.getElementById('flgCntInactive');
    if (elAllCnt) elAllCnt.textContent = String(all.length);
    if (elTabCnt) elTabCnt.textContent = all.length > 0 ? `(${all.length})` : '';
    if (elLnk) elLnk.textContent = String(linkCnt);
    if (elSrc) elSrc.textContent = String(searchCnt);
    if (elAct) elAct.textContent = String(activeCnt);
    if (elInact) elInact.textContent = String(inactiveCnt);

    const qSearch = String(state.followupSearch || '').trim().toLowerCase();
    const qDigits = qSearch.replace(/\D/g, '');
    const filtered = all.filter(it => {
      if (state.originFilter !== 'all' && it.origin !== state.originFilter) return false;
      if (state.statusFilter === 'active' && !it.memberActive) return false;
      if (state.statusFilter === 'inactive' && (it.origin !== 'link' || it.memberActive)) return false;
      if (state.topicFilter !== 'all' && it.topic !== state.topicFilter) return false;
      if (qSearch) {
        const hay = `${it.name || ''} ${it.mobile || ''} ${it.place || ''} ${it.filled_answer || ''} ${it.need || ''} ${it.regSource || ''}`.toLowerCase();
        const mobMatch = qDigits && String(it.mobile || '').includes(qDigits);
        if (!hay.includes(qSearch) && !mobMatch) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (state.leadPage > totalPages) state.leadPage = totalPages;
    if (state.leadPage < 1) state.leadPage = 1;

    const inactiveBannerHtml = (!viewerIsActive && (linkCnt > 0 || state.originFilter !== 'search')) ? `
      <div id="flgInactiveLockBanner" style="background:linear-gradient(135deg,#7f1d1d 0%,#991b1b 100%);color:#ffffff;border:1.5px solid #ef4444;border-radius:12px;padding:12px 14px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;box-shadow:0 4px 14px rgba(220,38,38,0.28);">
        <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:210px;">
          <span style="font-size:1.35rem;">🔒</span>
          <div>
            <div style="font-weight:900;font-size:0.88rem;color:#fef08a;">आपकी ID इनएक्टिव (Inactive) है! Share ID से जुड़े लोगों के नाम व नंबर ब्लर (लॉक) हैं</div>
            <div style="font-size:0.75rem;color:#fecaca;margin-top:2px;">नाम व नंबर अनलॉक करने के लिए कोई भी 1 ई-बुक (₹99) लेकर अपनी ID लाइफटाइम एक्टिव करें या कस्टमर केयर से संपर्क करें।</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <a href="/ebooks/my-library.html?tab=available#available" style="background:#ffffff;color:#991b1b;font-weight:900;font-size:0.76rem;padding:7px 12px;border-radius:20px;text-decoration:none;white-space:nowrap;">👑 ई-बुक लेकर एक्टिव करें →</a>
          <a href="https://wa.me/917974422572?text=${encodeURIComponent(`नमस्ते सर! मेरी ID (${id.shareId || id.mobile}) अभी इनएक्टिव है, कृपया मेरी ID एक्टिव करने में सहायता करें।`)}" target="_blank" style="background:#16a34a;color:#ffffff;font-weight:900;font-size:0.76rem;padding:7px 12px;border-radius:20px;text-decoration:none;white-space:nowrap;">💬 WhatsApp एक्टिवेशन मदद</a>
        </div>
      </div>
    ` : '';

    if (!total) {
      box.innerHTML = inactiveBannerHtml + `<div style="text-align:center;padding:18px;color:#64748b;font-weight:700;">इस फ़िल्टर में अभी कोई लीड नहीं है। ऊपर से अपना <strong>लीड फ़ॉर्म लिंक</strong> शेयर करें या <strong>खोज बटन</strong> से लीड निकालें!</div>`;
      if (pagerEl) pagerEl.style.display = 'none';
      return;
    }

    const topicBadgeMap = {
      agri: { bg: '#dcfce7', color: '#166534', lbl: '🌾 कृषि' },
      health: { bg: '#fee2e2', color: '#991b1b', lbl: '🩺 स्वास्थ्य' },
      beauty: { bg: '#fce7f3', color: '#9d174d', lbl: '✨ ब्यूटी' },
      network: { bg: '#dbeafe', color: '#1e40af', lbl: '💼 नेटवर्क' },
      general: { bg: '#f1f5f9', color: '#334155', lbl: '🌐 ऐप/वेब' }
    };

    const start = (state.leadPage - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);
    state.renderedLeadSlice = slice;

    box.innerHTML = inactiveBannerHtml + slice.map((it, idx) => {
      const m = cleanMob10(it.mobile);
      const dt = String(it.created_at || '').slice(0, 10);
      const tb = topicBadgeMap[it.topic] || topicBadgeMap.general;
      const isRef = it.origin !== 'search';
      const blurForViewer = Boolean(!viewerIsActive && isRef);
      const isJoinedActive = Boolean(it.memberActive);
      const srcPill = it.regSource ? `<span style="background:#f8fafc;color:#334155;border:1px solid #cbd5e1;font-size:0.70rem;padding:2px 6px;border-radius:99px;font-weight:700;">📌 ${escHtml(it.regSource)}</span>` : '';

      const originBadge = isRef
        ? `<span style="background:#ecfdf5;color:#065f46;border:1px solid #6ee7b7;font-size:0.72rem;padding:2px 7px;border-radius:99px;font-weight:800;">🔗 Share ID से जुड़े</span>`
        : `<span style="background:#fff7ed;color:#9a3412;border:1px solid #fdba74;font-size:0.72rem;padding:2px 7px;border-radius:99px;font-weight:800;">🗺️ खोज लीड (Maps / API)</span>`;

      const memberStatusBadge = isRef
        ? (isJoinedActive
          ? `<span style="background:#dcfce7;color:#15803d;font-size:0.72rem;padding:2px 7px;border-radius:99px;font-weight:800;">🟢 Active</span>`
          : `<span style="background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;font-size:0.72rem;padding:2px 7px;border-radius:99px;font-weight:800;">⚪ Inactive</span>`)
        : '';

      const filledTxt = escHtml(it.filled_answer || it.need || 'विवरण दर्ज नहीं');
      const actionLabel = isRef ? '🎯 फॉलो-अप हब' : '✅ बात हुई → हब';
      const maskedPhone = m ? `${m.slice(0, 2)}•••••${m.slice(-3)}` : 'नंबर दर्ज नहीं';
      const nameHtml = blurForViewer
        ? `<span style="filter:blur(4px);user-select:none;-webkit-user-select:none;pointer-events:none;display:inline-block;">${escHtml(it.name || 'किसान साथी')}</span> <span style="font-size:0.75rem;color:#dc2626;" title="ID एक्टिव कर अनलॉक करें">🔒</span>`
        : escHtml(it.name || 'नया साथी');
      const phoneHtml = blurForViewer
        ? `<span style="filter:blur(4px);user-select:none;-webkit-user-select:none;pointer-events:none;">📞 +91 ${maskedPhone}</span>`
        : (m ? `📱 ${m}` : '📍 नक्शा लीड');

      const activateWaMsg = (isRef && !isJoinedActive && m) ? buildMemberActivationMessage(it, id) : '';
      const quickWaMsg = (!blurForViewer && m)
        ? `नमस्ते ${it.name || 'साथी'} जी! 🙏\nमैं *${id.name}* (आरोग्यम इंडिया) से संपर्क कर रहा हूँ। क्या आपने हमारी वेबसाइट और आरोग्यम सखी AI सुविधा का लाभ लिया? किसी भी खेती, स्वास्थ्य या बिज़नेस जानकारी के लिए बताएं!`
        : '';

      return `
        <div style="border:1.5px solid #cbd5e1;border-radius:11px;padding:10px 12px;background:#ffffff;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div style="min-width:210px;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
              <strong style="color:#0f172a;font-size:0.93rem;">${start + idx + 1}. ${nameHtml}</strong>
              ${originBadge}
              ${memberStatusBadge}
              <span style="background:${tb.bg};color:${tb.color};font-size:0.72rem;padding:2px 7px;border-radius:99px;font-weight:800;">${tb.lbl}</span>
              ${srcPill}
            </div>
            <div style="font-size:0.8rem;color:#1e293b;font-weight:700;background:#f8fafc;padding:5px 8px;border-radius:6px;border-left:3px solid #0f766e;margin:3px 0;">
              📝 <strong>विवरण / रुचि:</strong> ${filledTxt}
            </div>
            <div style="font-size:0.76rem;color:#475569;font-weight:700;">
              ${phoneHtml} • 📍 ${escHtml(it.place || 'क्षेत्र')} ${dt ? `• 📅 ${dt}` : ''}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${blurForViewer
              ? `<a href="/ebooks/my-library.html?tab=available#available" style="background:#dc2626;color:#fff;padding:7px 11px;border-radius:8px;font-weight:800;font-size:0.78rem;text-decoration:none;">🔓 अनलॉक करें</a>`
              : `${m ? `<a href="tel:+91${m}" style="background:#1d4ed8;color:#fff;padding:7px 10px;border-radius:8px;font-weight:800;font-size:0.78rem;text-decoration:none;">📞 कॉल</a>` : ''}
                 ${m ? `<a href="https://wa.me/91${m}?text=${encodeURIComponent(quickWaMsg)}" target="_blank" rel="noopener" style="background:#16a34a;color:#fff;padding:7px 10px;border-radius:8px;font-weight:800;font-size:0.78rem;text-decoration:none;">💬 WhatsApp</a>` : ''}
                 ${(isRef && !isJoinedActive && m) ? `<a href="https://wa.me/91${m}?text=${encodeURIComponent(activateWaMsg)}" target="_blank" rel="noopener" style="background:#d97706;color:#fff;padding:7px 10px;border-radius:8px;font-weight:800;font-size:0.78rem;text-decoration:none;">⚡ ID एक्टिव कराएं</a>` : ''}
                 ${m ? `<button type="button" onclick="window.FreeLeadGenEngine.redirectToFollowup(${idx})" style="background:#0f766e;color:#fff;border:none;padding:7px 10px;border-radius:8px;font-weight:800;font-size:0.78rem;cursor:pointer;">${actionLabel}</button>` : ''}`
            }
          </div>
        </div>
      `;
    }).join('');

    if (pagerEl) {
      pagerEl.style.display = 'flex';
      pagerEl.innerHTML = `
        <button type="button" ${state.leadPage <= 1 ? 'disabled' : ''} onclick="window.FreeLeadGenEngine.setLeadPage(${state.leadPage - 1})">« पिछला 15</button>
        <span>पेज ${state.leadPage} / ${totalPages} (कुल ${total} में से ${start + 1}–${Math.min(start + PAGE_SIZE, total)})</span>
        <button type="button" ${state.leadPage >= totalPages ? 'disabled' : ''} onclick="window.FreeLeadGenEngine.setLeadPage(${state.leadPage + 1})">अगला 15 »</button>
      `;
    }
  }

  async function loadTeamTargetSummary() {
    const id = getUserIdentity();
    const box = document.getElementById('flgTargetSummaryBox');
    if (!box) return;
    try {
      const now = new Date();
      const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getDate() <= 20 ? 'C1' : 'C2'}`;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/fn_get_radar_tree_snapshot`, {
        method: 'POST',
        headers: HDRS,
        body: JSON.stringify({ p_member_mobile: id.mobile, p_cycle_key: cycleKey })
      });
      if (!res.ok) return;
      const snap = await res.json();
      const st = (snap && snap.self_target) || {};
      const teamTarget = Number(st.effective_total_target) || Number(st.watch_total_target) || 0;
      const teamAch = (Number(st.self_achieved) || 0) + (Number(st.consumer_achieved) || 0) + (Number(st.team2_achieved) || 0);
      const pending = Math.max(0, teamTarget - teamAch);
      const g1Count = Array.isArray(snap && snap.g1_members) ? snap.g1_members.length : 0;
      const downline = Number(snap && snap.total_downline_count) || 0;

      box.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;">
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px;">
            <div style="font-size:0.74rem;color:#64748b;font-weight:800;">🎯 कुल टारगेट (${cycleKey})</div>
            <div style="font-size:1.05rem;font-weight:900;color:#0f172a;">₹${teamTarget.toLocaleString('en-IN')}</div>
          </div>
          <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:10px;">
            <div style="font-size:0.74rem;color:#15803d;font-weight:800;">✅ अचीव्ड व शेष</div>
            <div style="font-size:1.05rem;font-weight:900;color:#166534;">₹${teamAch.toLocaleString('en-IN')} <span style="font-size:0.76rem;color:#dc2626;">(बाकी ₹${pending.toLocaleString('en-IN')})</span></div>
          </div>
          <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:10px;">
            <div style="font-size:0.74rem;color:#1d4ed8;font-weight:800;">👥 डायरेक्ट G1 / नेटवर्क</div>
            <div style="font-size:1.05rem;font-weight:900;color:#1e3a8a;">${g1Count} G1 • ${downline} कुल</div>
          </div>
        </div>
      `;
    } catch (_) { }
  }

  function renderShareTools() {
    const id = getUserIdentity();
    const sel = document.getElementById('flgShareTopicSelect');
    const topic = (sel && sel.value) || 'all';
    const origin = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : 'https://aarogyamindia.online';
    const hasOwnShare = !id.isGuest && id.shareId && id.shareId !== 'GUEST';
    const url = hasOwnShare
      ? `${origin}/free-lead-form.html?share_id=${encodeURIComponent(id.shareId)}&topic=${encodeURIComponent(topic)}`
      : '';
    const meta = TOPIC_META[topic] || TOPIC_META.all;
    const waText = hasOwnShare
      ? `${meta.msg}\n👉 ${url}\n\n👤 सलाहकार: ${id.name} (${id.shareId})`
      : '🔐 अपना व्यक्तिगत रेफ़रल लीड लिंक पाने के लिए कृपया पहले लॉगिन करें।';

    const previewEl = document.getElementById('flgShareLinkPreview');
    const waBtn = document.getElementById('flgShareWaBtn');
    const fbBtn = document.getElementById('flgShareFbBtn');
    const msgEl = document.getElementById('flgShareMsgPreview');
    const formPrevBtn = document.getElementById('flgFormPreviewBtn');
    const thumbImg = document.getElementById('flgShareThumbImg');
    const thumbTitle = document.getElementById('flgShareThumbTitle');
    const thumbDesc = document.getElementById('flgShareThumbDesc');

    const liveShareUrl = hasOwnShare
      ? `https://aarogyamindia.online/free-lead-form.html?share_id=${encodeURIComponent(id.shareId)}&topic=${encodeURIComponent(topic)}`
      : '';
    if (previewEl) previewEl.value = hasOwnShare ? url : '🔐 कृपया पहले लॉगिन करें (No-Profile No-Share नियम)';
    if (msgEl) msgEl.textContent = waText;
    if (waBtn) waBtn.href = hasOwnShare ? `https://wa.me/?text=${encodeURIComponent(waText)}` : '#';
    if (fbBtn) fbBtn.href = hasOwnShare ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(liveShareUrl)}&quote=${encodeURIComponent(waText)}` : '#';
    if (formPrevBtn) formPrevBtn.href = hasOwnShare ? `/free-lead-form.html?share_id=${encodeURIComponent(id.shareId)}&topic=${encodeURIComponent(topic)}` : '#';
    if (thumbImg) thumbImg.src = meta.thumb;
    if (thumbTitle) thumbTitle.textContent = meta.label;
    if (thumbDesc) thumbDesc.textContent = meta.desc;
  }

  function openInlineGoogleMaps() {
    if (!checkAndConsumeSearchQuota('maps')) return false;
    const fullPlace = getActiveSearchLocationLabel();
    const cat = document.getElementById('flgCatSelect')?.value || 'agri';
    const cfg = OSM_CATEGORIES[cat] || OSM_CATEGORIES.agri;
    const qStr = `${cfg.mapsQuery} near ${fullPlace}`;
    const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(qStr)}&z=13&output=embed`;
    const extUrl = `https://www.google.com/maps/search/${encodeURIComponent(qStr)}`;

    const box = document.getElementById('flgGmapInlineBox');
    const iframe = document.getElementById('flgGmapIframe');
    const locLbl = document.getElementById('flgGmapLocLabel');
    const extBtn = document.getElementById('flgGmapExternalFallback');
    const deskBtn = document.getElementById('flgGmapDesktopPopupBtn');
    if (deskBtn) deskBtn.style.display = 'inline-flex';
    if (iframe) {
      iframe.style.display = 'block';
      iframe.src = embedUrl;
    }
    if (locLbl) locLbl.textContent = fullPlace;
    if (extBtn) extBtn.href = extUrl;
    if (box) {
      box.style.display = 'block';
      try { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) { }
    }
    if (!box && typeof window.open === 'function') {
      window.open(extUrl, '_blank', 'noopener');
    }
    return true;
  }

  function copyTextSafe(txt, successMsg) {
    if (!txt) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(txt).then(() => notify(successMsg || '✅ कॉपी हो गया!', 'success')).catch(() => fallbackExecCopy(txt, successMsg));
        return;
      }
    } catch (_) { }
    fallbackExecCopy(txt, successMsg);
  }

  function fallbackExecCopy(txt, successMsg) {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      notify(successMsg || '✅ कॉपी हो गया!', 'success');
    } catch (_) {
      notify('⚠️ कृपया टेक्स्ट को चुनकर मैन्युअल कॉपी करें।', 'error');
    }
  }

  function stripGlyphs(s) {
    return String(s || '')
      .replace(/[\uFFFD\uE000-\uF8FF\u200B-\u200D\u25A0-\u25FF\u26A0-\u26FF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseGmapPastedText(raw) {
    const text = String(raw || '').trim();
    if (!text) return null;
    const id = getUserIdentity();
    const ownMob = id.mobile;
    // Reject Aarogyam's own welcome/share/session identity strings so they never overwrite lead fields
    if (/आरोग्यम\s*इंडिया|सलाहकार\s*ID|Share\s*ID\s*:|share_id=|सत्र\s*जांच|व्यवसाय\s*निर्देशिका|दोबारा\s*संदेश\s*नहीं|Biofit|Naturamore|Herbs\s*&\s*More|https?:\/\/(127\.0\.0\.1|localhost|aarogyamindia)/i.test(text)) {
      return { rejectedSelfMsg: true, name: '', phone: '', need: '' };
    }
    const allDigitMatches = text.match(/(?:\+91[\s-]?)?0?[6-9]\d{4}[\s-]?\d{5}|\b0?[6-9]\d{9}\b|\b0?\d[\d\s-]{8,14}\d\b/g) || [];
    let phone10 = '';
    let matchedRawPhone = '';
    let sawOwnPhoneOnly = false;
    for (const cand of allDigitMatches) {
      const m10 = cleanMob10(cand);
      if (m10.length === 10) {
        if (m10 === ownMob) {
          sawOwnPhoneOnly = true;
        } else {
          phone10 = m10;
          matchedRawPhone = cand;
          break;
        }
      }
    }
    if (!phone10 && (sawOwnPhoneOnly || (id.shareId && text.includes(id.shareId)))) {
      return { rejectedSelfMsg: true, name: '', phone: '', need: '' };
    }
    const lines = text.split(/\r?\n/).map(s => stripGlyphs(s)).filter(Boolean);
    let shopName = '';
    const addrParts = [];
    for (let ln of lines) {
      if (ownMob && ln.replace(/\D/g, '').includes(ownMob)) continue;
      if (id.shareId && ln.includes(id.shareId)) continue;
      if (/^(overview|reviews|about|directions|save|nearby|send to phone|share|suggest an edit|add missing information|your maps history|on-site services|see photos|call)$/i.test(ln)) continue;
      if (/^[\d.\s★☆(),reviews]+$/i.test(ln) || /^(open|closes|opens)\b/i.test(ln) || /^[A-Z0-9]{4}\+[A-Z0-9]{2,3}\b/i.test(ln)) continue;
      if (/^"/.test(ln) && ln.endsWith('"')) continue;
      if (matchedRawPhone && ln.replace(/\s+/g, '').includes(matchedRawPhone.replace(/\s+/g, ''))) {
        ln = ln.replace(matchedRawPhone, '').replace(/[·•|,\s]+$/, '').trim();
        if (!ln || /^(open|closes)/i.test(ln)) continue;
      }
      if (ln.includes('·')) {
        const segs = ln.split('·').map(x => stripGlyphs(x)).filter(Boolean).filter(x => !/^open$|^closes|^opens/i.test(x) && (!phone10 || !x.replace(/\D/g, '').includes(phone10)));
        if (!shopName && segs.length > 1) {
          addrParts.push(segs.join(', '));
          continue;
        }
        ln = segs.join(', ');
      }
      if (!shopName) {
        shopName = ln.slice(0, 70);
      } else {
        addrParts.push(ln);
      }
    }
    const placeTxt = stripGlyphs(addrParts.join(', ').replace(/^[,\s]+|[,\s]+$/g, '')).replace(/,\s*,+/g, ',').replace(/,\s*$/, '').slice(0, 120);
    return { name: shopName, phone: phone10, need: placeTxt || 'Google Maps लीड' };
  }

  function extractBulkPhonesFromText(raw) {
    const text = String(raw || '').trim();
    if (!text) return [];
    const id = getUserIdentity();
    const ownMob = id.mobile;
    const place = getActiveSearchLocationLabel();
    const lines = text.split(/\r?\n/).map(s => stripGlyphs(s)).filter(Boolean);
    const results = [];
    const seen = new Set();
    let lastHeading = '';

    for (const ln of lines) {
      if (ownMob && ln.replace(/\D/g, '').includes(ownMob)) continue;
      if (id.shareId && id.shareId !== 'GUEST' && ln.includes(id.shareId)) continue;
      const matches = ln.match(/(?:\+91[\s-]?)?0?[6-9]\d{4}[\s-]?\d{5}|\b0?[6-9]\d{9}\b/g) || [];
      if (matches.length === 0) {
        if (ln.length >= 3 && !/^(overview|reviews|about|directions|save|share|call|open|closes|https?:)/i.test(ln)) {
          lastHeading = ln.replace(/[·•|]+/g, ' ').trim().slice(0, 60);
        }
        continue;
      }
      for (const cand of matches) {
        const m10 = cleanMob10(cand);
        if (!/^[6-9]\d{9}$/.test(m10) || m10 === ownMob || seen.has(m10)) continue;
        seen.add(m10);
        const strippedName = ln.replace(cand, '').replace(/[·•|,:\-📞📱()]+/g, ' ').trim();
        const nm = (strippedName.length >= 3 ? strippedName : lastHeading || `वेब लीड ${results.length + 1}`).slice(0, 65);
        results.push({ name: nm, phone: m10, place });
      }
    }
    return results;
  }

  function renderBulkExtractedBox(list) {
    state.bulkExtracted = list;
    const box = document.getElementById('flgBulkExtractedBox');
    if (!box) return;
    if (!Array.isArray(list) || list.length < 2) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    box.style.display = 'block';
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <strong style="color:#1e40af;font-size:0.84rem;">⚡ एक साथ ${list.length} वैध मोबाइल नंबर निकले!</strong>
        <button type="button" onclick="window.FreeLeadGenEngine.saveBulkExtractedToDiary()" class="flg-btn" style="background:#16a34a;color:#ffffff;padding:6px 12px;font-size:0.78rem;">
          ➕ सभी ${list.length} नंबर सूची व डायरी में जोड़ें
        </button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:130px;overflow-y:auto;">
        ${list.map((it, i) => `<span style="background:#ffffff;border:1px solid #93c5fd;border-radius:8px;padding:4px 8px;font-size:0.74rem;font-weight:800;color:#0f172a;">${i + 1}. ${escHtml(it.name)} — <span style="color:#15803d;">${it.phone}</span></span>`).join('')}
      </div>
    `;
  }

  async function saveBulkExtractedToDiary() {
    const list = Array.isArray(state.bulkExtracted) ? state.bulkExtracted : [];
    if (!list.length) return 0;
    const cat = document.getElementById('flgCatSelect')?.value || 'agri';
    const catLbl = (OSM_CATEGORIES[cat] && OSM_CATEGORIES[cat].label) || 'Web / Maps';
    let added = 0;
    const existingPhones = new Set((state.osmResults || []).map(r => cleanMob10(r.phone)));
    for (const item of list) {
      await saveContactToDiaryCloudAndLocal({
        name: item.name, phone: item.phone, place: item.place, need: `Web/Maps: ${item.name}`, catKey: cat, category: catLbl, source: 'google_maps_manual'
      }, false);
      if (!existingPhones.has(item.phone)) {
        existingPhones.add(item.phone);
        state.osmResults.unshift({
          id: 'bulk_' + item.phone,
          name: item.name,
          place: item.place,
          phone: item.phone,
          category: catLbl,
          catKey: cat,
          savedToDiary: true
        });
      }
      added++;
    }
    renderOsmResults();
    state.bulkExtracted = [];
    const box = document.getElementById('flgBulkExtractedBox');
    if (box) { box.style.display = 'none'; box.innerHTML = ''; }
    const pasteBox = document.getElementById('flgGmapPasteBox');
    if (pasteBox) pasteBox.value = '';
    notify(`✅ एक साथ ${added} मोबाइल नंबर खोज सूची व डायरी में जुड़ गए!`, 'success');
    return added;
  }

  function applyParsedGmapText(raw) {
    const pasteBox = document.getElementById('flgGmapPasteBox');
    const parsed = parseGmapPastedText(raw);
    if (parsed && parsed.rejectedSelfMsg) {
      if (pasteBox) pasteBox.value = '';
      renderBulkExtractedBox([]);
      const nElC = document.getElementById('flgManName');
      const mElC = document.getElementById('flgManMobile');
      if (nElC && nElC.value.includes(getUserIdentity().name)) nElC.value = '';
      if (mElC && cleanMob10(mElC.value) === getUserIdentity().mobile) mElC.value = '';
      notify('⚠️ क्लिपबोर्ड में आपका अपना नाम/नंबर कॉपी था — कृपया ऊपर नक्शे या वेब रिजल्ट से दूसरे व्यक्ति/दुकान का नाम व नंबर चुनकर कॉपी करें!', 'error');
      return parsed;
    }
    const bulkList = extractBulkPhonesFromText(raw);
    if (bulkList.length >= 2) {
      renderBulkExtractedBox(bulkList);
      if (pasteBox && raw) pasteBox.value = String(raw).trim();
      notify(`⚡ ${bulkList.length} मोबाइल नंबर पहचाने गए — "सभी जोड़ें" दबाकर 1 क्लिक में सेव करें!`, 'success');
      return { bulkCount: bulkList.length, rows: bulkList, name: bulkList[0].name, phone: bulkList[0].phone };
    }
    renderBulkExtractedBox([]);
    if (!parsed || (!parsed.name && !parsed.phone)) {
      notify('⚠️ कृपया नक्शे से दुकान का नाम या मोबाइल नंबर पेस्ट करें।', 'error');
      return null;
    }
    const nEl = document.getElementById('flgManName');
    const mEl = document.getElementById('flgManMobile');
    const pEl = document.getElementById('flgManNeed');
    if (nEl && parsed.name) nEl.value = parsed.name;
    if (mEl) mEl.value = parsed.phone || '';
    if (pEl && parsed.need) pEl.value = parsed.need;
    // Keep pasted text visible in box so user sees what was pasted; only clear after form Save!
    if (pasteBox && raw) {
      const cleanRaw = String(raw).trim();
      if (pasteBox.value !== cleanRaw) pasteBox.value = cleanRaw;
    }
    notify(
      parsed.phone
        ? `✅ फ़िल्टर पूर्ण: ${parsed.name || 'दुकान'} (${parsed.phone}) — नीचे सेव बटन दबाएं!`
        : `✅ नाम/पता (${parsed.name}) भर गया — कृपया 10-अंकीय मोबाइल नंबर दर्ज करें।`,
      parsed.phone ? 'success' : 'error'
    );
    return parsed;
  }

  function redirectToFollowup(sliceIdx) {
    const it = (state.renderedLeadSlice || [])[sliceIdx];
    if (!it) return false;
    const m = cleanMob10(it.mobile);
    if (m.length !== 10) {
      notify('❌ बिना मोबाइल नंबर के फॉलो-अप नहीं खोला जा सकता।', 'error');
      return false;
    }
    const id = getUserIdentity();
    // Ensure lead exists in local diary so Followup Hub displays & selects it cleanly
    saveLocalDiaryEntry(id.mobile, {
      id: it.id || ('lead_' + m),
      name: it.name || m,
      mobile: m,
      place: it.place || 'ऑनलाइन लीड',
      type: 'customer',
      need: it.filled_answer || it.need || 'लीड जानकारी',
      referred_by: id.shareId,
      distributor_mobile: id.mobile,
      created_at: it.created_at || new Date().toISOString(),
      followup_done: false
    });
    try {
      localStorage.setItem('AI_PENDING_FOLLOWUP_SELECT', JSON.stringify({
        mobile: m,
        name: it.name || m,
        mode: 'lead_checkin',
        ts: Date.now()
      }));
    } catch (_) { }
    const targetUrl = `/pages/myteam-followup.html?select_mobile=${encodeURIComponent(m)}&followup_mode=lead_checkin`;
    if (window.location && typeof window.location.assign === 'function') {
      window.location.assign(targetUrl);
    } else if (window.location) {
      window.location.href = targetUrl;
    }
    return targetUrl;
  }

  function openDesktopGoogleMapsPopup() {
    const fullPlace = getActiveSearchLocationLabel();
    const cat = document.getElementById('flgCatSelect')?.value || 'agri';
    const cfg = OSM_CATEGORIES[cat] || OSM_CATEGORIES.agri;
    const extUrl = `https://www.google.com/maps/search/${encodeURIComponent(cfg.mapsQuery + ' near ' + fullPlace)}`;
    let opened = null;
    if (typeof window.open === 'function') {
      try {
        opened = window.open(extUrl, 'AarogyamDesktopGmap', 'popup=yes,width=1024,height=720,left=40,top=40,resizable=yes,scrollbars=yes');
        if (!opened) opened = window.open(extUrl, '_blank');
      } catch (_) { }
    }
    if (!opened) {
      notify('ℹ️ ब्राउज़र ने पॉपअप रोका है — ऊपर "↗ बड़ा नक्शा" बटन पर टैप करें!', 'error');
    }
    return extUrl;
  }

  function getProxyBaseUrl() {
    try {
      const h = (window.location && window.location.hostname) || '';
      if (/^(127\.0\.0\.1|localhost)$/i.test(h)) return 'https://aarogyamindia.online';
    } catch (_) { }
    return '';
  }

  async function geocodePlaceCoords(queryPlace, fullLabel) {
    let lat = null, lon = null;
    try {
      const omRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(queryPlace)}&count=3&language=en&format=json`);
      if (omRes.ok) {
        const omJson = await omRes.json();
        const inHit = (omJson.results || []).find(r => r.country_code === 'IN') || (omJson.results || [])[0];
        if (inHit && typeof inHit.latitude === 'number') {
          lat = inHit.latitude;
          lon = inHit.longitude;
        }
      }
    } catch (_) { }
    if (lat === null || lon === null) {
      try {
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(fullLabel)}`);
        if (geoRes.ok) {
          const geoData = JSON.parse(await geoRes.text());
          if (Array.isArray(geoData) && geoData[0]) {
            lat = Number(geoData[0].lat);
            lon = Number(geoData[0].lon);
          }
        }
      } catch (_) { }
    }
    return { lat, lon };
  }

  async function searchByGeoapify(catKey, radiusVal) {
    if (!hasSearchQuotaRemaining('geoapify')) return;
    state.searchAborted = false;
    state.activeSearchAbort = null;

    const distOnly = (document.getElementById('flgDistrictSelect')?.value || '').replace(/\(.*\)/g, '').trim();
    const customCity = (document.getElementById('flgCityInput')?.value || '').trim();
    const queryPlace = customCity || distOnly || 'Indore';
    const fullLabel = getActiveSearchLocationLabel();
    const isAllRadius = String(radiusVal || '').toLowerCase() === 'all';
    const baseKm = isAllRadius ? 25 : Math.min(Math.max(Number(radiusVal) || 10, 5), 40);

    const statusEl = document.getElementById('flgOsmStatus');
    const listEl = document.getElementById('flgOsmResults');
    const cacheKey = `FLG_GEOAPIFY_V2_${catKey}_${queryPlace.toLowerCase()}_${radiusVal}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (cached && Array.isArray(cached.rows) && cached.rows.length > 0 && Date.now() - cached.ts < 30 * 60 * 1000) {
        state.osmResults = cached.rows;
        state.osmPage = 1;
        state.osmCity = fullLabel;
        state.osmCat = catKey;
        consumeSearchQuota('geoapify');
        renderOsmResults();
        if (statusEl) statusEl.innerHTML = `✅ Geoapify से <strong>${cached.rows.length}</strong> मोबाइल नंबर सहित स्थान मिले।`;
        return;
      }
    } catch (_) { }

    updateSearchPopupUI(true, 1, baseKm, 0, [], `${fullLabel} की लोकेशन व Geoapify नक्शे से नंबर खोजे जा रहे हैं...`, '📍 Geoapify');
    if (listEl) listEl.innerHTML = '<div style="padding:14px;text-align:center;color:#6d28d9;font-weight:800;background:#f5f3ff;border:1.5px dashed #c4b5fd;border-radius:10px;">📍 Geoapify लाइव खोज चल रही है...</div>';

    const { lat, lon } = await geocodePlaceCoords(queryPlace, fullLabel);
    if (lat === null || lon === null) {
      updateSearchPopupUI(false);
      if (statusEl) statusEl.innerHTML = `⚠️ "${escHtml(fullLabel)}" लोकेशन नहीं मिली — कोटा नहीं काटा गया।`;
      if (listEl) listEl.innerHTML = '';
      return;
    }

    const cfg = OSM_CATEGORIES[catKey] || OSM_CATEGORIES.agri;
    const roundsKm = [baseKm, Math.min(45, Math.max(25, baseKm + 15))];
    const byPhone = new Map();
    const namesFound = [];
    let deployPendingMsg = '';

    try {
      for (let rIdx = 0; rIdx < roundsKm.length; rIdx++) {
        if (state.searchAborted) break;
        const km = roundsKm[rIdx];
        updateSearchPopupUI(
          true,
          rIdx + 1,
          km,
          byPhone.size,
          namesFound,
          rIdx === 0 ? 'प्राथमिक दायरे में मोबाइल नंबर वाली दुकानें खोजी जा रही हैं...' : '5–10 नंबर पूरे करने हेतु दायरा बढ़ाया जा रहा है...',
          '📍 Geoapify'
        );

        const ac = typeof AbortController === 'function' ? new AbortController() : null;
        state.activeSearchAbort = ac;
        const url = `${getProxyBaseUrl()}/api/lead-search-proxy?action=geoapify&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&radiusM=${km * 1000}&cat=${encodeURIComponent(catKey)}`;
        const res = await fetch(url, { signal: ac ? ac.signal : undefined });
        if (res.status === 404 || res.status === 405 || res.status === 408) {
          deployPendingMsg = '⏳ Geoapify सर्वर प्रॉक्सी (/api/lead-search-proxy) अभी Git Push करके Vercel पर लाइव नहीं हुई है — Push होते ही तुरंत चालू हो जाएगी!';
          break;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || !data.ok) {
          if (res.status === 503 && data && data.missingEnv) {
            deployPendingMsg = `⚙️ Vercel में ${escHtml(data.missingEnv)} की जाँच करें — अभी कोटा नहीं काटा गया।`;
          } else {
            deployPendingMsg = `⚠️ Geoapify से अभी उत्तर नहीं मिल सका (${escHtml((data && data.error) || 'HTTP ' + res.status)}) — कोटा सुरक्षित है।`;
          }
          break;
        }
        for (const r of (Array.isArray(data.rows) ? data.rows : [])) {
          const ph = cleanMob10(r.phone);
          if (ph.length === 10 && !byPhone.has(ph)) {
            byPhone.set(ph, Object.assign({}, r, { phone: ph, category: cfg.label, catKey }));
            namesFound.push(r.name);
            updateSearchPopupUI(true, rIdx + 1, km, byPhone.size, namesFound, 'नंबर जोड़े जा रहे हैं...', '📍 Geoapify');
          }
        }
        if (byPhone.size >= 5) break;
      }
    } catch (_) { }

    updateSearchPopupUI(false);
    if (deployPendingMsg && byPhone.size === 0) {
      if (statusEl) statusEl.innerHTML = deployPendingMsg;
      if (listEl) listEl.innerHTML = '';
      return;
    }

    const rows = Array.from(byPhone.values());
    state.osmResults = rows;
    state.osmPage = 1;
    state.osmCity = fullLabel;
    state.osmCat = catKey;
    if (rows.length > 0) {
      consumeSearchQuota('geoapify');
      try { sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), rows })); } catch (_) { }
    }
    renderOsmResults();
    if (statusEl) {
      statusEl.innerHTML = rows.length > 0
        ? `✅ <strong>Geoapify</strong> से <strong>${escHtml(fullLabel)}</strong> में <strong>${rows.length}</strong> फ़ोन नंबर वाली लीड्स मिलीं।`
        : `ℹ️ <strong>Geoapify</strong> पर इस क्षेत्र में फ़ोन नंबर दर्ज नहीं मिले — <strong>आपका 2/15 कोटा सुरक्षित है</strong>।`;
    }
  }

  async function searchByDataGov(catKey) {
    if (!hasSearchQuotaRemaining('datagov')) return;
    state.searchAborted = false;
    state.activeSearchAbort = null;

    const dist = (document.getElementById('flgDistrictSelect')?.value || '').replace(/\(.*\)/g, '').trim();
    const stRaw = (document.getElementById('flgStateSelect')?.value || '').trim();
    const fullLabel = getActiveSearchLocationLabel();
    const statusEl = document.getElementById('flgOsmStatus');
    const listEl = document.getElementById('flgOsmResults');
    const pagerEl = document.getElementById('flgOsmPager');
    const cfg = OSM_CATEGORIES[catKey] || OSM_CATEGORIES.agri;

    updateSearchPopupUI(true, 1, 25, 0, [], `${fullLabel} के सरकारी FPO, डेयरी व कृषि केंद्रों से नंबर खोजे जा रहे हैं...`, '🌾 Farmer / FPO');
    if (listEl) listEl.innerHTML = '<div style="padding:14px;text-align:center;color:#92400e;font-weight:800;background:#fffbeb;border:1.5px dashed #fcd34d;border-radius:10px;">🌾 सरकारी FPO / मंडी व स्थानीय कृषि संपर्क खोजे जा रहे हैं...</div>';

    const byPhone = new Map();
    const namesFound = [];
    let govRawRows = [];
    let deployPendingMsg = '';

    try {
      const ac = typeof AbortController === 'function' ? new AbortController() : null;
      state.activeSearchAbort = ac;
      const url = `${getProxyBaseUrl()}/api/lead-search-proxy?action=datagov&state=${encodeURIComponent(stRaw)}&district=${encodeURIComponent(dist)}&cat=${encodeURIComponent(catKey)}`;
      const res = await fetch(url, { signal: ac ? ac.signal : undefined });
      if (res.status === 404 || res.status === 405) {
        deployPendingMsg = '⏳ सरकारी Farmer API प्रॉक्सी (/api/lead-search-proxy) अभी Git push करके Vercel पर Deploy नहीं हुई है — नीचे बैकअप डायरेक्टरी से किसान/FPO नंबर खोजे जा रहे हैं...';
      } else {
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.ok && Array.isArray(data.rows)) {
          govRawRows = data.rows;
          for (const r of govRawRows) {
            const ph = cleanMob10(r.phone);
            if (ph.length === 10 && !byPhone.has(ph)) {
              byPhone.set(ph, Object.assign({}, r, { phone: ph, catKey }));
              namesFound.push(r.name);
            }
          }
        }
      }
    } catch (_) { }

    // Round 2: If government tables lacked mobile column (<5 phones), augment via Nominatim + OpenStreetMap FPO/Agri/Dairy phone search!
    if (!state.searchAborted && byPhone.size < 5) {
      updateSearchPopupUI(true, 2, 35, byPhone.size, namesFound, deployPendingMsg || 'कृषि, FPO व डेयरी संस्थाओं के लाइव मोबाइल नंबर जोड़े जा रहे हैं...', '🌾 Farmer / FPO');
      const agroCat = ['agri', 'dairy', 'fishery'].includes(catKey) ? catKey : 'agri';
      await fetchNominatimPhoneFallback(agroCat, dist || fullLabel, byPhone, cfg.label);
      const { lat, lon } = await geocodePlaceCoords(dist || 'Indore', fullLabel);
      if (!state.searchAborted && lat !== null && lon !== null && byPhone.size < 5) {
        const q = buildRoundOverpassQuery(agroCat, 35000, lat, lon, 2);
        for (const mUrl of FAST_OVERPASS_MIRRORS) {
          if (state.searchAborted) break;
          const osmJson = await postOverpassWithCancel(mUrl, q, 12000);
          if (osmJson && Array.isArray(osmJson.elements)) {
            for (const el of osmJson.elements) {
              const tags = el.tags || {};
              const nm = tags['name:hi'] || tags.name || tags.brand || '';
              const ph = extractValidPhoneFromTags(tags.phone || tags['contact:phone'] || tags['contact:mobile'] || tags.mobile || '');
              if (nm && ph.length === 10 && !byPhone.has(ph)) {
                byPhone.set(ph, { id: 'fpo_' + el.id, name: nm, place: tags['addr:city'] || fullLabel, phone: ph, category: cfg.label, catKey: agroCat });
                namesFound.push(nm);
              }
            }
            break;
          }
        }
      }
    }

    updateSearchPopupUI(false);
    const phoneRows = Array.from(byPhone.values());
    if (phoneRows.length > 0) {
      state.osmResults = phoneRows;
      state.osmPage = 1;
      state.osmCity = fullLabel;
      state.osmCat = catKey;
      consumeSearchQuota('datagov');
      renderOsmResults();
      if (statusEl) statusEl.innerHTML = `✅ <strong>${escHtml(fullLabel)}</strong> से कुल <strong>${phoneRows.length}</strong> किसान / FPO / डेयरी मोबाइल नंबर मिले।`;
    } else if (govRawRows.length > 0) {
      if (statusEl) statusEl.innerHTML = `✅ सरकारी रिकॉर्ड से <strong>${govRawRows.length}</strong> मंडियाँ/FPO नाम मिले (इनमें फ़ोन नंबर दर्ज नहीं थे — <strong>आपका कोटा सुरक्षित है</strong>)। बगल के बटन से Google पर नंबर खोजें:`;
      if (listEl) {
        listEl.innerHTML = govRawRows.slice(0, 15).map((r, idx) => `
          <div style="border:1.5px solid #fde68a;border-radius:11px;padding:10px 12px;background:#fffbeb;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="min-width:200px;flex:1;">
              <div style="font-weight:900;font-size:0.9rem;color:#78350f;">${idx + 1}. ${escHtml(r.name)}</div>
              <div style="font-size:0.76rem;color:#92400e;font-weight:700;">📍 ${escHtml(r.place || fullLabel)} ${r.commodity ? `• 🌱 ${escHtml(r.commodity)}` : ''}</div>
            </div>
            <a href="https://www.google.com/search?q=${encodeURIComponent(r.name + ' ' + (r.place || fullLabel) + ' contact number')}" target="_blank" rel="noopener" style="background:#b45309;color:#fff;padding:7px 11px;border-radius:8px;font-weight:800;font-size:0.76rem;text-decoration:none;">
              🔍 नंबर देखें ↗
            </a>
          </div>
        `).join('');
      }
      if (pagerEl) pagerEl.style.display = 'none';
    } else {
      if (statusEl) statusEl.innerHTML = `ℹ️ इस क्षेत्र में नंबर नहीं मिल सके — आपका कोटा नहीं काटा गया है। ${deployPendingMsg ? '<br/><small>' + deployPendingMsg + '</small>' : ''}`;
      if (listEl) listEl.innerHTML = '';
    }
  }

  function launchMlmSearchDirect(overrideCatKey) {
    // Social / Web search is 100% UNLIMITED (NO daily quota limit)
    const catKey = overrideCatKey || document.getElementById('flgCatSelect')?.value || 'network';
    const dist = (document.getElementById('flgDistrictSelect')?.value || '').replace(/\(.*\)/g, '').trim() || 'Indore';
    const stRaw = (document.getElementById('flgStateSelect')?.value || '').replace(/.*\(([^)]+)\)/, '$1').replace(/\(.*\)/g, '').trim();
    const loc = `${dist} ${stRaw}`.trim();

    const catSearchTerms = {
      agri: `("${dist}") ("krishi seva" OR "FPO" OR "fertilizer distributor" OR "kisan" OR "agro agency") ("whatsapp" OR "mobile" OR "+91")`,
      dairy: `("${dist}") ("dairy farm" OR "milk dairy" OR "veterinary" OR "pashu aahar") ("whatsapp" OR "contact" OR "+91")`,
      fishery: `("${dist}") ("fish farm" OR "fisheries" OR "aquaculture" OR "fish seed") ("whatsapp" OR "contact" OR "+91")`,
      medical: `("${dist}") ("medical store" OR "ayurvedic clinic" OR "doctor" OR "pharma distributor" OR "MR") ("whatsapp" OR "contact" OR "+91")`,
      health_gym: `("${dist}") ("gym" OR "fitness center" OR "yoga" OR "nutritionist" OR "wellness coach") ("whatsapp" OR "contact" OR "+91")`,
      beauty: `("${dist}") ("beauty parlour" OR "makeup salon" OR "spa" OR "skin clinic") ("whatsapp" OR "contact" OR "+91")`,
      network: `("${loc}") ("direct selling" OR "network marketing" OR "MLM leader" OR "distributor" OR "netsurf") ("whatsapp" OR "contact" OR "+91")`
    };

    const q = catSearchTerms[catKey] || catSearchTerms.network;
    // Open INSIDE the SAME PAGE iframe using Bing/Google iframe-allowed URL (NO forced new tab!)
    const inlineSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}&igu=1`;
    const extUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}`;

    const box = document.getElementById('flgGmapInlineBox');
    const iframe = document.getElementById('flgGmapIframe');
    const locLbl = document.getElementById('flgGmapLocLabel');
    const extBtn = document.getElementById('flgGmapExternalFallback');
    const deskBtn = document.getElementById('flgGmapDesktopPopupBtn');
    if (deskBtn) deskBtn.style.display = 'none';
    if (extBtn) extBtn.href = extUrl;
    if (iframe) {
      iframe.style.display = 'block';
      iframe.src = inlineSearchUrl;
    }
    if (locLbl) locLbl.textContent = `${loc} • ${(OSM_CATEGORIES[catKey] && OSM_CATEGORIES[catKey].label) || catKey}`;
    if (box) {
      box.style.display = 'block';
      try { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) { }
    }
    notify(`✅ इसी पेज में "${(OSM_CATEGORIES[catKey]?.label || catKey)}" वेब परिणाम खुल गए — नंबर कॉपी कर नीचे 1-टैप पेस्ट करें!`, 'success');
    return inlineSearchUrl;
  }

  function saveUserSearchFilters() {
    try {
      const payload = {
        state: document.getElementById('flgStateSelect')?.value || '',
        district: document.getElementById('flgDistrictSelect')?.value || '',
        city: document.getElementById('flgCityInput')?.value || '',
        cat: document.getElementById('flgCatSelect')?.value || 'agri',
        radius: document.getElementById('flgRadiusSelect')?.value || '10'
      };
      localStorage.setItem('FLG_SAVED_FILTERS_V1', JSON.stringify(payload));
    } catch (_) { }
  }

  function switchMainTab(tabId) {
    const panels = {
      tab_referral: document.getElementById('flgTabReferral'),
      tab_search: document.getElementById('flgTabSearch'),
      tab_followup: document.getElementById('flgTabFollowup')
    };
    Object.keys(panels).forEach(k => {
      if (panels[k]) panels[k].style.display = k === tabId ? 'block' : 'none';
    });
    document.querySelectorAll('#flgMainTabBar .flg-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-maintab') === tabId);
    });
    try { sessionStorage.setItem('FLG_ACTIVE_TAB_V1', tabId); } catch (_) { }
  }

  function clearOsmSearchResults() {
    state.osmResults = [];
    state.osmPage = 1;
    try { localStorage.removeItem(getPersistedSearchKey(getUserIdentity().mobile)); } catch (_) { }
    const listEl = document.getElementById('flgOsmResults');
    const pagerEl = document.getElementById('flgOsmPager');
    const statusEl = document.getElementById('flgOsmStatus');
    const clearBtn = document.getElementById('flgClearOsmBtn');
    const box = document.getElementById('flgGmapInlineBox');
    if (listEl) listEl.innerHTML = '';
    if (pagerEl) pagerEl.style.display = 'none';
    if (clearBtn) clearBtn.style.display = 'none';
    if (box) box.style.display = 'none';
    if (statusEl) statusEl.innerHTML = '🧹 सूची हटा दी गई है। ऊपर राज्य, जिला और श्रेणी चुनकर नई खोज करें।';
    notify('✅ खोज सूची साफ़ हो गई!', 'success');
  }

  function openLogin(onSuccess) {
    if (typeof window.openGuestLoginModal === 'function') {
      window.openGuestLoginModal(() => {
        refreshSessionUI();
        if (typeof onSuccess === 'function') onSuccess();
      }, { force: true, source: 'FreeLeadGenHub' });
    } else if (typeof window.openGuestAuthModal === 'function') {
      window.openGuestAuthModal();
    } else if (typeof window.openRegistrationModal === 'function') {
      window.openRegistrationModal();
    } else {
      window.location.href = '/registration.html';
    }
  }

  function refreshSessionUI() {
    const id = getUserIdentity();
    const sessionBar = document.getElementById('flgSessionBar');
    const userBadge = document.getElementById('flgUserIdentity');
    const loginBtn = document.getElementById('flgHeaderLoginBtn');
    if (sessionBar) {
      sessionBar.style.display = id.isGuest ? 'flex' : 'none';
    }
    if (userBadge) {
      userBadge.textContent = id.isGuest
        ? 'अतिथि सत्र (सीमित कोटा) • कृपया लॉगिन करें'
        : '';
    }
    if (loginBtn) {
      loginBtn.style.display = id.isGuest ? 'inline-flex' : 'none';
    }
    renderShareTools();
    renderQuotaUI();
    if (!id.isGuest && id.mobile) {
      resolveSelfProfileFromCloud(id).then(() => {
        refreshCloudActiveStatus(id.mobile);
      });
      syncReferralsIncremental(false);
    }
  }

  function init() {
    const id = getUserIdentity();
    refreshSessionUI();

    // Restore user's previously chosen State / District / Category (never reset to Indore!)
    let savedFilters = {};
    try { savedFilters = JSON.parse(localStorage.getItem('FLG_SAVED_FILTERS_V1') || '{}') || {}; } catch (_) { }
    let profFallback = {};
    try { profFallback = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}') || {}; } catch (_) { }

    const initState = savedFilters.state || profFallback.state || 'मध्य प्रदेश (Madhya Pradesh)';
    const initDist = savedFilters.district || profFallback.district || 'Indore';

    if (window.AAROGYAM_INDIA_GEO) {
      window.AAROGYAM_INDIA_GEO.bindStateDistrictDropdowns(
        document.getElementById('flgStateSelect'),
        document.getElementById('flgDistrictSelect'),
        { defaultState: initState, defaultDistrict: initDist }
      );
    }

    const cityEl = document.getElementById('flgCityInput');
    const catEl = document.getElementById('flgCatSelect');
    const radEl = document.getElementById('flgRadiusSelect');
    if (cityEl && savedFilters.city) cityEl.value = savedFilters.city;
    if (catEl && savedFilters.cat) catEl.value = savedFilters.cat;
    if (radEl && savedFilters.radius) radEl.value = savedFilters.radius;

    document.getElementById('flgStateSelect')?.addEventListener('change', saveUserSearchFilters);
    document.getElementById('flgDistrictSelect')?.addEventListener('change', saveUserSearchFilters);
    cityEl?.addEventListener('input', saveUserSearchFilters);
    catEl?.addEventListener('change', saveUserSearchFilters);
    radEl?.addEventListener('change', saveUserSearchFilters);

    document.getElementById('flgMainTabBar')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-maintab]');
      if (btn) switchMainTab(btn.getAttribute('data-maintab'));
    });

    document.getElementById('flgSearchOsmBtn')?.addEventListener('click', () => {
      const cat = document.getElementById('flgCatSelect')?.value || 'agri';
      const rad = document.getElementById('flgRadiusSelect')?.value || '10';
      searchFreeOsmLeads(cat, rad, true);
    });

    document.getElementById('flgGoogleMapsBtn')?.addEventListener('click', openInlineGoogleMaps);
    document.getElementById('flgGeoapifyBtn')?.addEventListener('click', () => {
      const cat = document.getElementById('flgCatSelect')?.value || 'agri';
      const rad = document.getElementById('flgRadiusSelect')?.value || '10';
      searchByGeoapify(cat, rad);
    });
    document.getElementById('flgDataGovBtn')?.addEventListener('click', () => {
      const cat = document.getElementById('flgCatSelect')?.value || 'agri';
      searchByDataGov(cat);
    });
    document.getElementById('flgMlmBtn')?.addEventListener('click', () => launchMlmSearchDirect());
    document.getElementById('flgSearchStopBtn')?.addEventListener('click', stopFreeOsmSearch);

    const pasteBox = document.getElementById('flgGmapPasteBox');
    if (pasteBox) {
      pasteBox.addEventListener('paste', () => {
        setTimeout(() => applyParsedGmapText(pasteBox.value || ''), 30);
      });
      pasteBox.addEventListener('input', () => {
        if ((pasteBox.value || '').length >= 10) applyParsedGmapText(pasteBox.value);
      });
    }

    document.getElementById('flgClipboardPasteBtn')?.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
          const clipTxt = await navigator.clipboard.readText();
          if (clipTxt && clipTxt.trim()) {
            applyParsedGmapText(clipTxt);
            return;
          }
        }
      } catch (_) { }
      if (pasteBox) {
        pasteBox.value = '';
        pasteBox.focus();
        notify('👇 बॉक्स में देर तक दबाकर "Paste" चुनें — नाम व नंबर अपने आप नीचे आ जाएंगे!', 'success');
      }
    });

    document.getElementById('flgParseGmapTextBtn')?.addEventListener('click', () => {
      applyParsedGmapText(pasteBox?.value || '');
    });

    document.getElementById('flgManualAddForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('flgManName')?.value.trim();
      const phone = cleanMob10(document.getElementById('flgManMobile')?.value || '');
      const place = getActiveSearchLocationLabel();
      const need = document.getElementById('flgManNeed')?.value.trim() || 'Google Maps / फ़ील्ड लीड';
      const cat = document.getElementById('flgCatSelect')?.value || 'agri';
      if (phone.length !== 10) {
        notify('❌ बिना 10 अंकों के मोबाइल नंबर के लीड सेव नहीं होगी।', 'error');
        return;
      }
      if (phone === getUserIdentity().mobile) {
        notify('⚠️ आप अपना स्वयं का मोबाइल नंबर लीड के रूप में नहीं जोड़ सकते।', 'error');
        return;
      }
      const ok = await saveContactToDiaryCloudAndLocal({
        name: name || '', phone, place, need, catKey: cat, category: (OSM_CATEGORIES[cat]?.label || 'Google Maps'), source: 'google_maps_manual'
      }, true);
      if (ok) {
        e.target.reset();
        if (pasteBox) pasteBox.value = '';
      }
    });

    document.getElementById('flgFollowupSearchInput')?.addEventListener('input', (e) => {
      state.followupSearch = e.target.value || '';
      state.leadPage = 1;
      renderFollowupList();
    });

    document.getElementById('flgShareTopicSelect')?.addEventListener('change', renderShareTools);
    const guardGuestShareClick = (e) => {
      const cur = getUserIdentity();
      if (cur.isGuest || !cur.shareId || cur.shareId === 'GUEST') {
        e.preventDefault();
        notify('🔐 अपना रेफ़रल लिंक शेयर करने के लिए कृपया पहले लॉगिन करें।', 'error');
        openLogin();
        return false;
      }
      return true;
    };
    document.getElementById('flgShareWaBtn')?.addEventListener('click', guardGuestShareClick);
    document.getElementById('flgShareFbBtn')?.addEventListener('click', guardGuestShareClick);
    document.getElementById('flgFormPreviewBtn')?.addEventListener('click', guardGuestShareClick);
    document.getElementById('flgCopyShareBtn')?.addEventListener('click', (e) => {
      if (!guardGuestShareClick(e)) return;
      const val = document.getElementById('flgShareLinkPreview')?.value || '';
      copyTextSafe(val, '✅ लिंक कॉपी हो गया!');
    });

    document.getElementById('flgOriginPills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-origin]');
      if (!btn) return;
      state.originFilter = btn.getAttribute('data-origin');
      state.leadPage = 1;
      document.querySelectorAll('#flgOriginPills .flg-pill').forEach(b => b.classList.toggle('active', b === btn));
      renderFollowupList();
    });

    document.getElementById('flgStatusPills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-status]');
      if (!btn) return;
      state.statusFilter = btn.getAttribute('data-status');
      state.leadPage = 1;
      document.querySelectorAll('#flgStatusPills .flg-pill').forEach(b => b.classList.toggle('active', b === btn));
      renderFollowupList();
    });

    document.getElementById('flgTopicPills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-topic]');
      if (!btn) return;
      state.topicFilter = btn.getAttribute('data-topic');
      state.leadPage = 1;
      document.querySelectorAll('#flgTopicPills .flg-pill').forEach(b => b.classList.toggle('active', b === btn));
      renderFollowupList();
    });

    document.getElementById('flgRefreshSyncBtn')?.addEventListener('click', () => syncReferralsIncremental(true));

    renderShareTools();
    renderQuotaUI();
    if (loadPersistedSearchResults()) {
      renderOsmResults();
      const stEl = document.getElementById('flgOsmStatus');
      if (stEl) stEl.innerHTML = `💾 पिछली खोज के <strong>${state.osmResults.length}</strong> मोबाइल नंबर सुरक्षित हैं (हटाने तक बने रहेंगे)।`;
    }
    try {
      const savedTab = sessionStorage.getItem('FLG_ACTIVE_TAB_V1');
      if (savedTab && ['tab_referral', 'tab_search', 'tab_followup'].includes(savedTab)) {
        switchMainTab(savedTab);
      }
    } catch (_) { }
    window.addEventListener('ai:user-logged-in', () => {
      state.selfCloudResolved = false;
      refreshSessionUI();
    });
    window.addEventListener('ai-team-security-unlocked', () => {
      state.selfCloudResolved = false;
      refreshSessionUI();
    });
  }

  window.FreeLeadGenEngine = {
    init,
    openLogin,
    switchMainTab,
    clearOsmSearchResults,
    removeOsmResult,
    openInlineGoogleMaps,
    openDesktopGoogleMapsPopup,
    stopFreeOsmSearch,
    searchByGeoapify,
    searchByDataGov,
    launchMlmSearchDirect,
    launchMlmSearch: launchMlmSearchDirect,
    parseGmapPastedText,
    extractBulkPhonesFromText,
    saveBulkExtractedToDiary,
    applyParsedGmapText,
    buildProfessionalWelcomeMessage,
    redirectToFollowup,
    getQuotaSnapshot,
    saveOsmToDiary: async function (idx) {
      const r = state.osmResults[idx];
      if (!r || cleanMob10(r.phone).length !== 10) {
        notify('❌ बिना मोबाइल नंबर के लीड डायरी में नहीं जोड़ी जा सकती!', 'error');
        return false;
      }
      const ok = await saveContactToDiaryCloudAndLocal({
        id: r.id, name: r.name, phone: r.phone, place: r.place, need: r.category, category: r.category, catKey: r.catKey, source: 'osm_free_api'
      }, true);
      if (ok) {
        r.savedToDiary = true;
        renderOsmResults();
      }
      return ok;
    },
    setOsmPage: function (p) { state.osmPage = p; renderOsmResults(); },
    setLeadPage: function (p) { state.leadPage = p; renderFollowupList(); },
    syncNow: () => syncReferralsIncremental(true)
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);
