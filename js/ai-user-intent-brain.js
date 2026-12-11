/**
 * ====================================================================
 * AAROGYAM INDIA — AI USER INTENT & PROFILE BRAIN ENGINE
 * Version: 2.0 (Zero PII, Purchases Auto-Sync, Dynamic Intent Formula & Toast Integration)
 * 
 * Formula:
 * User Score = (Regular Interest * 0.5) + (Business Interest * 0.3) + (Exploratory/Health * 0.2)
 * Enhanced by verified purchase history from data/purchases.json and localStorage.
 * ====================================================================
 */

'use strict';

(function (window, document) {
  const STORAGE_PROFILE_KEY = 'AAROGYAM_AI_PROFILE_ID';
  const STORAGE_INTENT_KEY = 'AAROGYAM_AI_USER_INTENT_DATA';
  const STORAGE_PILLS_KEY = 'AAROGYAM_CACHED_ENGAGEMENT_PILLS';

  // -------------------------------------------------------------
  // 1. ANONYMOUS PROFILE ID GENERATOR (ZERO PII)
  // -------------------------------------------------------------
  function getOrCreateProfileId() {
    try {
      let pid = localStorage.getItem(STORAGE_PROFILE_KEY);
      if (!pid) {
        const rand = Math.random().toString(36).substring(2, 10);
        const ts = Date.now().toString(36);
        pid = `AI_USER_${rand}_${ts}`;
        localStorage.setItem(STORAGE_PROFILE_KEY, pid);
      }
      return pid;
    } catch (e) {
      return 'AI_USER_GUEST';
    }
  }

  // -------------------------------------------------------------
  // 2. INTENT STATE INITIALIZER
  // -------------------------------------------------------------
  function loadIntentState() {
    const defaultState = {
      profile_id: getOrCreateProfileId(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      scores: {
        regular_interest: 0,   // Agriculture, Crops, Spray, Diseases
        business_interest: 0,  // Income, VIP Membership, Marketing, Resale
        exploratory_health: 0  // Health, Home Remedies, Dairy, Pashupalan
      },
      user_score: 0,
      dominant_domain: 'cold_start', // 'agri' | 'dairy' | 'health' | 'netsurf' | 'business' | 'cold_start'
      domain_scores: {
        agri: 0,
        dairy: 0,
        health: 0,
        netsurf: 0,
        business: 0
      },
      buyer_tier: 'New Visitor',
      purchased_book_ids: [],
      topics_detected: [],
      recent_actions: [],
      interaction_count: 0
    };

    try {
      const saved = localStorage.getItem(STORAGE_INTENT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.scores) {
          return { ...defaultState, ...parsed };
        }
      }
    } catch (e) { }

    return defaultState;
  }

  let currentState = loadIntentState();

  // -------------------------------------------------------------
  // 3. INTENT SCORING FORMULA
  // -------------------------------------------------------------
  function calculateUserScore(scores) {
    const reg = Math.min(100, Math.max(0, scores.regular_interest || 0));
    const bus = Math.min(100, Math.max(0, scores.business_interest || 0));
    const hlt = Math.min(100, Math.max(0, scores.exploratory_health || 0));

    const total = (reg * 0.5) + (bus * 0.3) + (hlt * 0.2);
    return Math.round(total * 10) / 10;
  }

  function saveCurrentState() {
    try {
      currentState.user_score = calculateUserScore(currentState.scores);
      currentState.updated_at = new Date().toISOString();

      const dScores = currentState.domain_scores || {};
      const entries = [
        ['dairy', Number(dScores.dairy || 0)],
        ['health', Number(dScores.health || 0)],
        ['netsurf', Number(dScores.netsurf || 0)],
        ['business', Number(dScores.business || 0)],
        ['agri', Number(dScores.agri || 0)]
      ].sort((a, b) => b[1] - a[1]);

      const { regular_interest: reg, business_interest: bus, exploratory_health: hlt } = currentState.scores;
      if (entries[0] && entries[0][1] > 0) {
        currentState.dominant_domain = entries[0][0];
      } else if (reg === 0 && bus === 0 && hlt === 0) {
        currentState.dominant_domain = 'cold_start';
      } else if (reg >= bus && reg >= hlt) {
        currentState.dominant_domain = 'agri';
      } else if (bus >= reg && bus >= hlt) {
        currentState.dominant_domain = 'business';
      } else {
        currentState.dominant_domain = 'health';
      }

      if (currentState.dominant_domain && currentState.dominant_domain !== 'cold_start') {
        localStorage.setItem('AI_USER_PRIMARY_DOMAIN', currentState.dominant_domain);
      }
      localStorage.setItem(STORAGE_INTENT_KEY, JSON.stringify(currentState));
    } catch (e) { }
  }

  // -------------------------------------------------------------
  // 4. INTERACTION RECORDING ENGINE
  // -------------------------------------------------------------
  function recordInteraction(type, topic, metadata = {}) {
    if (!topic) return;
    const cleanTopic = String(topic).toLowerCase().trim();

    currentState.interaction_count++;

    if (!currentState.topics_detected.includes(cleanTopic)) {
      currentState.topics_detected.push(cleanTopic);
      if (currentState.topics_detected.length > 20) {
        currentState.topics_detected.shift();
      }
    }

    currentState.recent_actions.unshift({
      type,
      topic: cleanTopic,
      ts: new Date().toISOString()
    });
    if (currentState.recent_actions.length > 15) {
      currentState.recent_actions.pop();
    }

    // Weight allocation (English + Hindi across all 5 domains)
    const weightTxt = `${cleanTopic} ${String((metadata && (metadata.title || metadata.category || metadata.domain)) || '').toLowerCase()}`;
    if (!currentState.domain_scores) {
      currentState.domain_scores = { agri: 0, dairy: 0, health: 0, netsurf: 0, business: 0 };
    }
    const explicitDom = metadata && metadata.domain ? String(metadata.domain).toLowerCase() : '';
    if (explicitDom === 'dairy' || /dairy|pashu|milk|cattle|pet.?vet|पशु|डेयरी|गाय|भैंस|दूध|थनैला/.test(weightTxt)) {
      currentState.scores.exploratory_health = Math.min(100, (currentState.scores.exploratory_health || 0) + 14);
      currentState.domain_scores.dairy = (currentState.domain_scores.dairy || 0) + 14;
    } else if (explicitDom === 'netsurf' || /netsurf|biofit|naturamore|नेटसर्फ|बायोफिट|नैचरामोर/.test(weightTxt)) {
      currentState.scores.regular_interest = Math.min(100, (currentState.scores.regular_interest || 0) + 12);
      currentState.domain_scores.netsurf = (currentState.domain_scores.netsurf || 0) + 14;
    } else if (explicitDom === 'business' || /vip|sub001|combo|business|kamai|reward|myteam|smart-etailer|बिज़नेस|कमाई|लाख|करोड़|टीम|मोटिवेशन|प्रेरणा/.test(weightTxt)) {
      currentState.scores.business_interest = Math.min(100, (currentState.scores.business_interest || 0) + 15);
      currentState.domain_scores.business = (currentState.domain_scores.business || 0) + 15;
    } else if (explicitDom === 'health' || /health|nuskhe|sugar|diabetes|joint|ayurved|स्वास्थ्य|आयुर्वेद|शुगर|मधुमेह|दर्द/.test(weightTxt)) {
      currentState.scores.exploratory_health = Math.min(100, (currentState.scores.exploratory_health || 0) + 14);
      currentState.domain_scores.health = (currentState.domain_scores.health || 0) + 14;
    } else if (explicitDom === 'agri' || /fasal|crop|spray|kisan|agri|bk001|bk002|bk016|खेती|फसल|किसान|जैविक/.test(weightTxt)) {
      currentState.scores.regular_interest = Math.min(100, (currentState.scores.regular_interest || 0) + 12);
      currentState.domain_scores.agri = (currentState.domain_scores.agri || 0) + 12;
    }

    saveCurrentState();
  }

  // -------------------------------------------------------------
  // 5. PURCHASES DATA AUTO-SYNC
  // Extract user purchases from data/purchases.json or LocalStorage
  // -------------------------------------------------------------
  async function syncWithPurchases() {
    try {
      let purchasedBooks = [];

      // Check localStorage purchases
      try {
        const localP = JSON.parse(localStorage.getItem('my_purchases') || localStorage.getItem('user_purchased_books') || '[]');
        if (Array.isArray(localP)) {
          purchasedBooks.push(...localP.map(x => typeof x === 'string' ? x : x.id));
        }
      } catch (e) { }

      // Check server purchases.json
      try {
        const res = await fetch('/data/purchases.json?v=' + Date.now());
        if (res.ok) {
          const srvData = await res.json();
          if (srvData && Array.isArray(srvData.books)) {
            srvData.books.forEach(b => { if (b && b.id) purchasedBooks.push(b.id); });
          }
        }
      } catch (e) { }

      // Deduplicate
      purchasedBooks = [...new Set(purchasedBooks.map(x => String(x).toUpperCase().trim()))];
      currentState.purchased_book_ids = purchasedBooks;

      if (purchasedBooks.length > 0) {
        if (purchasedBooks.includes('SUB001')) {
          currentState.buyer_tier = '👑 VIP All-Access Pro';
          currentState.scores.business_interest = Math.max(85, currentState.scores.business_interest || 0);
          currentState.scores.regular_interest = Math.max(80, currentState.scores.regular_interest || 0);
        } else if (purchasedBooks.length >= 3) {
          currentState.buyer_tier = '🏆 Champion Multi-Book Buyer';
          currentState.scores.regular_interest = Math.max(90, currentState.scores.regular_interest || 0);
        } else {
          currentState.buyer_tier = '📖 Active Verified Reader';
          currentState.scores.regular_interest = Math.max(60, currentState.scores.regular_interest || 0);
        }
      }

      saveCurrentState();
      refreshCachedPills();
    } catch (e) {
      console.warn('[AiProfileBrain] Purchases sync notice:', e);
    }
  }

  // -------------------------------------------------------------
  // 6. DYNAMIC ENGAGEMENT TOAST PILLS GENERATOR
  // -------------------------------------------------------------
  function refreshCachedPills() {
    const pills = [];
    const domain = currentState.dominant_domain;
    const tier = currentState.buyer_tier;

    if (tier.includes('VIP')) {
      pills.push({
        type: 'user_sell_toast',
        title: '👑 आपका VIP ऑल-एक्सेस सक्रिय है',
        message: 'सखी AI डॉक्टर व डिजिटल बही-खाता 365 दिन असीमित उपयोग के लिए तैयार है!',
        badge: '👑 VIP एक्टिव',
        action_text: '📚 लाइब्रेरी खोलें',
        action_url: '/ebooks/my-library.html'
      });
    }

    if (domain === 'agri' || domain === 'cold_start') {
      pills.push({
        type: 'book_sell_toast',
        title: '🌾 खरीफ 2026 व फसल डॉक्टर गाइड',
        message: '50+ कीट-रोग व स्प्रे फॉर्मूले के साथ अपनी फसल की लागत 50% कम करें।',
        badge: '🔥 सर्वाधिक लोकप्रिय',
        action_text: '📖 विवरण देखें',
        action_url: '/ebooks/book-landing.html?id=BK002'
      });
    }

    if (domain === 'health') {
      pills.push({
        type: 'webpage_toast',
        title: '🌿 प्राकृतिक घरेलू आयुर्वेदिक नुस्खे',
        message: 'दादी के 200+ सिद्ध व वैज्ञानिक घरेलू उपचार अब सखी AI पर उपलब्ध हैं।',
        badge: '🌿 स्वास्थ्य सलाह',
        action_text: '👉 नुस्खा देखें',
        action_url: '/aarogyam-sakhi.html'
      });
    }

    try {
      localStorage.setItem(STORAGE_PILLS_KEY, JSON.stringify(pills));
    } catch (e) { }
  }

  // -------------------------------------------------------------
  // 7. AUTO-TRACKING SETUP
  // -------------------------------------------------------------
  function setupAutoTracking() {
    const path = window.location.pathname.toLowerCase();
    const urlParams = new URLSearchParams(window.location.search);

    if (path.includes('pashu-palan') || path.includes('dairy') || path.includes('cattle')) {
      recordInteraction('page_view', 'dairy_pashupalan', { domain: 'dairy' });
    } else if (path.includes('netsurf') || path.includes('biofit')) {
      recordInteraction('page_view', 'netsurf_biofit', { domain: 'netsurf' });
    } else if (path.includes('business') || path.includes('smart-etailer') || path.includes('myteam')) {
      recordInteraction('page_view', 'business_team', { domain: 'business' });
    } else if (path.includes('health') || path.includes('diabetes') || path.includes('joint') || path.includes('ayurved')) {
      recordInteraction('page_view', 'health_wellness', { domain: 'health' });
    } else if (path.includes('agriculture') || path.includes('crop-doctor') || path.includes('mandi') || path.includes('krishi')) {
      recordInteraction('page_view', 'agri_hub', { domain: 'agri' });
    }

    const bId = urlParams.get('id');
    if (bId) {
      recordInteraction('book_view', bId);
    }
  }

  // -------------------------------------------------------------
  // 8. PUBLIC API EXPORTS + ZERO-EGRESS CLOUD BRAIN SYNC
  // -------------------------------------------------------------
  const SB_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SB_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  const CLOUD_CACHE_KEY = 'AI_BRAIN_CLOUD_CACHE_V1';
  const CLOUD_CACHE_TTL = 15 * 60 * 1000; // 15 minutes

  function getBrainUserIdentity() {
    try {
      const u = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('UCAS_USER') || localStorage.getItem('AI_PROFILE') || '{}');
      const mob = String(u.mobile || u.phone || localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_mobile') || '').replace(/\D/g, '').slice(-10);
      const pid = u.id || u.profile_id || localStorage.getItem('user_id') || '';
      const key = mob || pid || localStorage.getItem('AI_VISITOR_ID') || getOrCreateProfileId();
      return {
        user_key: key,
        mobile: mob || null,
        profile_id: pid || null,
        user_name: u.full_name || u.name || localStorage.getItem('aim_user_name') || localStorage.getItem('user_name') || null,
        share_id: u.share_id || localStorage.getItem('user_share_id') || null
      };
    } catch (_) {
      return { user_key: getOrCreateProfileId(), mobile: null, profile_id: null, user_name: null, share_id: null };
    }
  }

  function pushCloudSignal(opts) {
    try {
      const id = getBrainUserIdentity();
      if (!id.user_key) return;
      fetch(SB_URL + '/rest/v1/rpc/upsert_user_brain_signal', {
        method: 'POST',
        keepalive: true,
        headers: {
          'apikey': SB_KEY,
          'Authorization': 'Bearer ' + SB_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_user_key: id.user_key,
          p_mobile: id.mobile,
          p_profile_id: id.profile_id,
          p_user_name: id.user_name,
          p_share_id: id.share_id,
          p_domain: opts.domain || currentState.dominant_domain || 'agri',
          p_points: opts.points || 5,
          p_topic: opts.topic || null,
          p_engagement_secs: opts.secs || 0,
          p_toast_clicked: opts.toastClicked || null,
          p_promo_shared: opts.promoShared || null,
          p_outreach_sent: opts.outreachSent || null,
          p_is_hot_intent: Boolean(opts.isHot)
        })
      }).catch(() => {});
    } catch (_) {}
  }

  async function getCloudBrain(forceRefresh) {
    try {
      if (!forceRefresh) {
        const cached = JSON.parse(sessionStorage.getItem(CLOUD_CACHE_KEY) || 'null');
        if (cached && cached.ts && (Date.now() - cached.ts) < CLOUD_CACHE_TTL && cached.data) {
          return cached.data;
        }
      }
      const id = getBrainUserIdentity();
      if (!id.user_key) return null;
      const r = await fetch(SB_URL + '/rest/v1/user_ai_brain?user_key=eq.' + encodeURIComponent(id.user_key) + '&limit=1', {
        headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY }
      });
      if (!r.ok) return null;
      const rows = await r.json();
      const data = Array.isArray(rows) && rows[0] ? rows[0] : null;
      if (data) {
        sessionStorage.setItem(CLOUD_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
        if (data.primary_domain && data.primary_domain !== 'cold_start') {
          try { localStorage.setItem('AI_USER_PRIMARY_DOMAIN', data.primary_domain); } catch (_) {}
        }
      }
      return data;
    } catch (_) {
      return null;
    }
  }

  window.AarogyamAiProfileBrain = {
    getProfileId: getOrCreateProfileId,
    getProfile: () => ({ ...currentState }),
    getScores: () => ({ ...currentState.scores, user_score: currentState.user_score }),
    getDominantDomain: () => currentState.dominant_domain,
    getBuyerTier: () => currentState.buyer_tier,
    recordInteraction: function (type, target, meta) {
      recordInteraction(type, target, meta);
      if (meta && meta.skipCloud) return;
      const t = String(type || '').toLowerCase();
      const rawSig = `${String((meta && (meta.domain || meta.category || meta.title || meta.topic)) || '')} ${String(target || '')} ${String(window.location?.pathname || '')}`.toLowerCase();
      const dom = (meta && meta.domain) || (
        /dairy|pashu|milk|cattle|पशु|डेयरी|गाय|भैंस|दूध|थनैला/.test(rawSig) ? 'dairy'
        : (/netsurf|biofit|naturamore|नेटसर्फ|बायोफिट/.test(rawSig) ? 'netsurf'
        : (/team|smart-etailer|business|kamai|income|motiv|कमाई|बिज़नेस|टीम|लाख|करोड़|प्रेरणा/.test(rawSig) ? 'business'
        : (/health|sugar|diabetes|joint|thyroid|ayurved|स्वास्थ्य|शुगर|मधुमेह|दर्द|पाचन/.test(rawSig) ? 'health' : 'agri')))
      );
      pushCloudSignal({
        domain: dom,
        points: t.includes('like') ? 12 : (t.includes('checkout') ? 35 : (t.includes('share') ? 10 : 5)),
        topic: (meta && (meta.title || meta.question || meta.topic)) || target || null,
        toastClicked: t === 'toast_click' ? String(target || '') : null,
        promoShared: t === 'promo_share' ? String(target || '') : null,
        isHot: t.includes('checkout')
      });
      // Also log compact behavior event for Admin Live Activity & Toast/Notification/Sakhi charts
      const behaviorTypes = ['toast_click', 'video_toast', 'notification_click', 'promo_share', 'book_read', 'sakhi_question_ask', 'sakhi_ask'];
      if (behaviorTypes.includes(t)) {
        const id = getBrainUserIdentity();
        const evType = t === 'sakhi_question_ask' ? 'sakhi_ask' : (t === 'toast_click' && String(target || '').includes('video_toast') ? 'video_toast' : t);
        fetch(SB_URL + '/rest/v1/rpc/log_user_behavior', {
          method: 'POST', keepalive: true,
          headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            p_visitor_id: localStorage.getItem('AI_VISITOR_ID') || id.user_key,
            p_profile_id: id.profile_id || '',
            p_user_mobile: id.mobile || '',
            p_user_name: id.user_name || '',
            p_share_id: id.share_id || '',
            p_event_type: evType,
            p_target_id: String(target || evType).slice(0, 120),
            p_target_title: String((meta && (meta.title || meta.question || meta.topic)) || target || evType).slice(0, 200),
            p_category: dom,
            p_duration_seconds: 0,
            p_page_path: window.location.pathname || '/'
          })
        }).catch(() => {});
      }
    },
    pushCloudSignal,
    getCloudBrain,
    syncWithPurchases,
    getCachedPills: () => {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_PILLS_KEY) || '[]');
      } catch (e) {
        return [];
      }
    },
    resetProfile: () => {
      localStorage.removeItem(STORAGE_INTENT_KEY);
      localStorage.removeItem(STORAGE_PILLS_KEY);
      currentState = loadIntentState();
      return currentState;
    }
  };

  // Backwards-compatible alias for scripts reading window.AarogyamIntentBrain
  window.AarogyamIntentBrain = window.AarogyamIntentBrain || {
    getState: () => ({ ...currentState, primary_domain: currentState.dominant_domain }),
    getDominantDomain: () => currentState.dominant_domain,
    getEngagementToastPills: () => window.AarogyamAiProfileBrain.getCachedPills()
  };

  // Auto initialize and sync purchases
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setupAutoTracking();
      syncWithPurchases();
    });
  } else {
    setupAutoTracking();
    syncWithPurchases();
  }

})(window, document);
