
  window.openSakhiChatWithQuestion = function(question) {
    if (window.AarogyamAiProfileBrain) {
      window.AarogyamAiProfileBrain.recordInteraction('sakhi_question_ask', 'toast_trigger', { question });
    }
    if (window.AarogyamSakhiChat && typeof window.AarogyamSakhiChat.openWithQuestion === 'function') {
      window.AarogyamSakhiChat.openWithQuestion(question);
      return;
    }
    // Check if Sakhi floating button or chat drawer exists
    const sakhiBtn = document.getElementById('sakhi-chat-btn') || document.querySelector('.floating-sakhi-btn');
    if (sakhiBtn) {
      sakhiBtn.click();
      return;
    }
    if (typeof window.openUniversalDrawer === 'function') {
      window.openUniversalDrawer();
      return;
    }
    // Fallback: alert/navigate to Sakhi
    window.location.href = '/ebooks/agriculture.html#sakhi';
  };

/**
 * ====================================================================
 * AAROGYAM INDIA — DYNAMIC SOCIAL PROOF & MULTI-TYPE TOAST ENGINE
 * Version: 4.0 (Full Dynamic Admin Controlled + 5 Toast Types)
 * Supports:
 *  1. book_sell_toast      - Recent verified book purchase
 *  2. user_sell_toast      - VIP Member join / Referral Reward
 *  3. sakhi_user_ask_toast - Live farmer asking Sakhi AI
 *  4. sakhi_curiosity_toast - "क्या आप जानते हैं?" curiosity teaser + answer
 *  5. webpage_toast        - Contextual solution links (dental, milk yield, etc.)
 * ====================================================================
 */

(function (window, document) {
  'use strict';

  // -------------------------------------------------------------
  // SECURITY & SANITIZATION HELPERS
  // -------------------------------------------------------------
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url) return '#';
    const trimmed = String(url).trim();
    if (trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('#')) {
      return escapeHtml(trimmed);
    }
    return '#';
  }

  let toastsConfig = {
    enabled: true,
    interval_seconds: 180,
    display_duration_seconds: 8,
    position: 'bottom_left',
    animation: 'slide_up',
    types_enabled: {
      book_sell_toast: true,
      user_sell_toast: true,
      sakhi_user_ask_toast: true,
      sakhi_curiosity_toast: true,
      tube_video_toast: true,
      webpage_toast: true
    }
  };

  let activeToastsList = [];
  let brainAutoConfig = null;
  let toastIndex = 0;
  let toastTimer = null;
  let isStreamRunning = false;
  let sessionToastCount = 0;
  const MAX_SESSION_TOASTS = 30;

  async function loadBrainAutopilotCloudConfig() {
    try {
      const cached = JSON.parse(sessionStorage.getItem('AI_BRAIN_AUTOPILOT_CLOUD_V2') || 'null');
      if (cached && cached.ts && (Date.now() - cached.ts < 300000) && cached.data) {
        brainAutoConfig = cached.data.autopilot || null;
        return cached.data;
      }
    } catch (_) {}
    const out = { autopilot: null, toastsCfg: null, autopilotUpdatedAt: 0, toastsUpdatedAt: 0 };
    try {
      const SB_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
      const SB_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
      const res = await fetch(`${SB_URL}/rest/v1/site_configs?key=in.(toasts_config,ai_brain_autopilot_config)&select=key,value,updated_at`, {
        headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY }
      });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) {
          const apRow = rows.find(r => r.key === 'ai_brain_autopilot_config');
          const tcRow = rows.find(r => r.key === 'toasts_config');
          if (apRow && apRow.value) {
            out.autopilot = apRow.value;
            out.autopilotUpdatedAt = Date.parse(apRow.updated_at || '') || 0;
            brainAutoConfig = apRow.value;
          }
          if (tcRow && tcRow.value) {
            out.toastsCfg = tcRow.value;
            out.toastsUpdatedAt = Date.parse(tcRow.updated_at || tcRow.value.updated_at || '') || 0;
          }
          try {
            sessionStorage.setItem('AI_BRAIN_AUTOPILOT_CLOUD_V2', JSON.stringify({ ts: Date.now(), data: out }));
          } catch (_) {}
        }
      }
    } catch (_) {}
    return out;
  }

  // -------------------------------------------------------------
  // 1. DATA LOADER (CENTRAL SERVER JSON + CLOUD SYNC)
  // -------------------------------------------------------------
  let lastConfigFetchTs = 0;
  let configFetchInFlight = null;

  async function loadToastsConfigAndItems(force = false) {
    const now = Date.now();
    if (!force && lastConfigFetchTs && (now - lastConfigFetchTs < 300000)) {
      return;
    }
    if (configFetchInFlight) return configFetchInFlight;

    configFetchInFlight = (async () => {
    try {
    let serverLoaded = false;
    let jsonUpdatedAt = 0;
    try {
      const cacheBucket = Math.floor(Date.now() / 300000);
      const res = await fetch('/data/store-shelves-config.json?v=' + cacheBucket);
      if (res.ok) {
        lastConfigFetchTs = Date.now();
        const json = await res.json();
        serverLoaded = true;
        jsonUpdatedAt = Date.parse(json.updated_at || '') || 0;
        if (json.toasts_config) {
          toastsConfig = { ...toastsConfig, ...json.toasts_config };
        }
        if (Array.isArray(json.live_toasts) && json.live_toasts.length > 0) {
          activeToastsList = json.live_toasts;
        }
        setupNativeBackgroundPushScheduler(json);
        try {
          localStorage.setItem('AAROGYAM_STORE_SHELVES_CONFIG', JSON.stringify(json));
        } catch (e) { }
      }
    } catch (e) {
      console.warn('[ToastEngine] Notice loading config from server:', e);
    }

    // Offline fallback only when server fetch fails
    if (!serverLoaded) {
      try {
        const localShelves = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || 'null');
        if (localShelves) {
          jsonUpdatedAt = Date.parse(localShelves.updated_at || '') || 0;
          if (localShelves.toasts_config) toastsConfig = { ...toastsConfig, ...localShelves.toasts_config };
          if (Array.isArray(localShelves.live_toasts) && localShelves.live_toasts.length > 0) {
            activeToastsList = localShelves.live_toasts;
          }
          setupNativeBackgroundPushScheduler(localShelves);
        }
      } catch (e) { }
    }

    // Load Supabase site_configs (1 cached call/5m): apply toasts_config or newer AI Brain autopilot overrides
    try {
      const cloud = await loadBrainAutopilotCloudConfig();
      const tc = cloud?.toastsCfg;
      const tcTs = cloud?.toastsUpdatedAt || 0;
      if (tc && (tcTs >= jsonUpdatedAt || !jsonUpdatedAt)) {
        toastsConfig = { ...toastsConfig, ...tc };
      }
      const ap = cloud?.autopilot;
      const apTs = cloud?.autopilotUpdatedAt || 0;
      const newestToastsTs = Math.max(jsonUpdatedAt, tcTs);
      if (ap && ap.auto_toast !== false && ap.autopilot_active !== false && apTs > newestToastsTs) {
        if (Number(ap.toast_interval_sec) >= 10) toastsConfig.interval_seconds = Number(ap.toast_interval_sec);
        if (Number(ap.toast_duration_sec) >= 3) toastsConfig.display_duration_seconds = Number(ap.toast_duration_sec);
        if (ap.toast_pos) {
          toastsConfig.position = String(ap.toast_pos).replace(/-/g, '_');
        }
      }
    } catch (_) {}

    // Fallback if list is empty
    if (activeToastsList.length === 0) {
      activeToastsList = [
        {
          id: 'tst_fallback_1',
          type: 'book_sell_toast',
          title: 'सुरेश पटेल (उज्जैन, MP)',
          message: 'ने अभी-अभी "लहसुन मास्टर गाइड" खरीदी!',
          price: '₹99',
          image: '/images/books/sub001-cover.webp',
          action_text: '📖 विवरण देखें',
          action_url: '/ebooks/book-landing.html?id=BK016',
          badge: '🛒 सफल खरीद',
          enabled: true
        },
        {
          id: 'tst_fallback_2',
          type: 'sakhi_curiosity_toast',
          title: '🌾 क्या आप जानते हैं?',
          message: 'गलत समय पर किया गया स्प्रे 40% तक दवा को बेअसर कर देता है। जानें स्प्रे का सही वैज्ञानिक समय!',
          image: '/images/sakhi/aarogyam-sakhi.webp',
          action_text: '🧪 सही समय जानें',
          action_url: '/ebooks/book-landing.html?id=BK016',
          badge: '💡 कृषि रहस्य',
          enabled: true
        }
      ];
    }
    } finally {
      configFetchInFlight = null;
    }
    })();
    return configFetchInFlight;
  }

  // -------------------------------------------------------------
  // 2. TOAST CARD HTML GENERATOR (FOR SITE & ADMIN PREVIEW)
  // -------------------------------------------------------------
  window.renderLiveToastCardHtml = function (toast) {
    if (!toast) return '';
    const type = toast.type || 'book_sell_toast';
    const title = toast.title || 'आरोग्यम सूचना';
    const msg = toast.message || '';
    const badge = toast.badge || (
      type === 'book_sell_toast' ? '🛒 सफल खरीद' :
      type === 'user_sell_toast' ? '👑 VIP मेंबर' :
      type === 'sakhi_user_ask_toast' ? '⚡ सखी AI लाइव' :
      type === 'tube_video_toast' ? '📺 AarogyamTube वीडियो' :
      type === 'sakhi_curiosity_toast' ? '💡 क्या आप जानते हैं?' : '🌿 समाधान'
    );
    const img = toast.image || '/images/logo/logo.png';
    const actionText = toast.action_text || '👉 विवरण देखें';
    const actionUrl = toast.action_url || '#';
    const price = toast.price || '';
    const curiosityAnswer = toast.curiosity_answer || '';

    // Color accents based on type
    let accentBorder = '#10b981';
    let badgeBg = 'rgba(16, 185, 129, 0.18)';
    let badgeColor = '#34d399';

    if (type === 'user_sell_toast') {
      accentBorder = '#f59e0b';
      badgeBg = 'rgba(245, 158, 11, 0.2)';
      badgeColor = '#fbbf24';
    } else if (type === 'sakhi_user_ask_toast') {
      accentBorder = '#38bdf8';
      badgeBg = 'rgba(56, 189, 248, 0.2)';
      badgeColor = '#38bdf8';
    } else if (type === 'sakhi_curiosity_toast') {
      accentBorder = '#a855f7';
      badgeBg = 'rgba(168, 85, 247, 0.2)';
      badgeColor = '#c084fc';
    } else if (type === 'webpage_toast') {
      accentBorder = '#14b8a6';
      badgeBg = 'rgba(20, 184, 166, 0.2)';
      badgeColor = '#2dd4bf';
    }

    const escTitle = escapeHtml(title);
    const escMsg = escapeHtml(msg);
    const escBadge = escapeHtml(badge);
    const escPrice = escapeHtml(price);
    const escActionText = escapeHtml(actionText);
    const validUrl = safeUrl(actionUrl);
    const escCuriosityAnswer = escapeHtml(curiosityAnswer);
    const validImg = safeUrl(img);
    const encodedAskText = encodeURIComponent(toast.message || toast.title || '');

    return `
      <div class="ai-live-toast-inner" style="background: linear-gradient(145deg, rgba(9, 14, 26, 0.98) 0%, rgba(17, 24, 39, 0.98) 100%); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1.5px solid rgba(255, 255, 255, 0.14); border-left: 4px solid #f97316; border-radius: 14px; padding: 10px 12px; box-shadow: 0 12px 36px rgba(0, 0, 0, 0.65), 0 0 1px rgba(255,255,255,0.2); width: 345px; max-width: 92vw; box-sizing: border-box; color: #ffffff; font-family: system-ui, -apple-system, sans-serif; position: relative; overflow: hidden;">
        
        <!-- Subtle Indian Tiranga Header Accent Ribbon -->
        <div style="position: absolute; top: 0; left: 0; width: 100%; height: 2.5px; background: linear-gradient(90deg, #ff9933 0%, #ffffff 50%, #138808 100%);"></div>

        <button type="button" class="ai-toast-close-btn" onclick="event.stopPropagation(); window.dismissLiveToast && window.dismissLiveToast();" style="position: absolute; top: 6px; right: 8px; background: rgba(255,255,255,0.08); border: none; color: #94a3b8; font-size: 1.1rem; line-height: 1; cursor: pointer; padding: 2px 6px; border-radius: 50%;" title="बंद करें">&times;</button>
        
        <div style="display: flex; gap: 10px; align-items: flex-start; margin-top: 2px;">
          <div style="width: 64px; height: 50px; min-width: 64px; border-radius: 8px; overflow: hidden; background: #030712; box-shadow: 0 3px 8px rgba(0,0,0,0.5); border: 1px solid rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
            <img src="${validImg}" alt="Thumb" style="max-width: 100%; max-height: 100%; object-fit: contain;" onerror="this.src='/images/logo/logo.png';" />
          </div>

          <div style="flex: 1; min-width: 0;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px; margin-bottom: 3px;">
              <span style="background: ${badgeBg}; color: ${badgeColor}; font-size: 0.64rem; font-weight: 800; padding: 2px 7px; border-radius: 5px; letter-spacing: 0.2px; white-space: nowrap; border: 1px solid rgba(255,255,255,0.12);">
                ${escBadge}
              </span>
              ${escPrice ? `<span style="font-weight: 900; color: #38bdf8; font-size: 0.78rem; margin-right: 18px;">${escPrice}</span>` : ''}
            </div>

            <!-- Stark High-Contrast White Heading -->
            <div style="font-weight: 800; font-size: 0.84rem; color: #ffffff; line-height: 1.25; margin-bottom: 3px; word-break: break-word; text-shadow: 0 1px 2px rgba(0,0,0,0.6);">
              ${escTitle}
            </div>

            <!-- Clear Crisp Light Body Text -->
            <div style="font-size: 0.72rem; color: #e2e8f0; line-height: 1.3; margin-bottom: 5px; word-break: break-word;">
              ${escMsg}
            </div>

            ${escCuriosityAnswer ? `
              <div id="curiosity_ans_box" style="display: none; background: rgba(168, 85, 247, 0.18); border: 1px dashed #c084fc; border-radius: 6px; padding: 5px 8px; font-size: 0.70rem; color: #f3e8ff; margin-bottom: 5px; line-height: 1.3;">
                💡 <strong>उत्तर:</strong> ${escCuriosityAnswer}
              </div>
            ` : ''}

            <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 4px;">
              ${escCuriosityAnswer ? `
                <button type="button" onclick="event.stopPropagation(); const el=this.closest('.ai-live-toast-inner').querySelector('#curiosity_ans_box'); if(el) el.style.display=el.style.display==='none'?'block':'none';" style="background: rgba(255,255,255,0.15); color: #ffffff; border: 1px solid rgba(255,255,255,0.25); font-size: 0.68rem; font-weight: 700; padding: 3px 8px; border-radius: 6px; cursor: pointer;">
                  💡 उत्तर देखें
                </button>
              ` : '<span></span>'}

              ${(type === 'sakhi_user_ask_toast' || type === 'sakhi_curiosity_toast') ? `
                <button type="button" onclick="event.stopPropagation(); window.openSakhiChatWithQuestion(decodeURIComponent('${encodedAskText}'))" style="background: linear-gradient(135deg, #16a34a 0%, #15803d 100%); color: #ffffff; font-weight: 800; font-size: 0.70rem; padding: 4px 12px; border-radius: 20px; border:none; cursor:pointer; display: inline-flex; align-items: center; gap: 4px; box-shadow: 0 2px 8px rgba(22, 163, 74, 0.4); white-space: nowrap;">
                  ${escActionText}
                </button>
              ` : `
                <a href="${validUrl}" style="background: linear-gradient(135deg, #16a34a 0%, #15803d 100%); color: #ffffff; font-weight: 800; font-size: 0.70rem; padding: 4px 12px; border-radius: 20px; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; box-shadow: 0 2px 8px rgba(22, 163, 74, 0.4); white-space: nowrap;">
                  ${escActionText}
                </a>
              `}
            </div>
          </div>
        </div>

        <div class="ai-live-toast-progress" style="position: absolute; bottom: 0; left: 0; height: 2.5px; background: linear-gradient(90deg, #f97316 0%, #ffffff 50%, #16a34a 100%); width: 100%; transition: width ${toastsConfig.display_duration_seconds || 8}s linear; border-radius: 0 0 14px 14px;"></div>
      </div>
    `;
  };

  // -------------------------------------------------------------
  // 3. ADMIN PANEL REAL-TIME PREVIEW METHOD
  // -------------------------------------------------------------
  window.renderLiveToastPreview = function (toast, targetEl) {
    if (!targetEl) return;
    targetEl.innerHTML = window.renderLiveToastCardHtml(toast);
  };

  // -------------------------------------------------------------
  // 4. DISPLAY CONTROLLER & ANIMATOR
  // -------------------------------------------------------------
  function createToastContainer() {
    let container = document.getElementById('ai-universal-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'ai-universal-toast-container';
      document.body.appendChild(container);
    }

    const pos = toastsConfig.position || 'bottom_left';
    const posCss = pos === 'top_right'
      ? 'top: 74px; right: 18px;'
      : (pos === 'bottom_right' ? 'bottom: 74px; right: 18px;' : 'bottom: 74px; left: 18px;');
    container.style.cssText = `
      position: fixed;
      ${posCss}
      z-index: 99999;
      pointer-events: auto;
      transition: all 0.3s ease;
    `;
    return container;
  }

  window.dismissLiveToast = function () {
    const container = document.getElementById('ai-universal-toast-container');
    if (container) container.innerHTML = '';
  };

  function showNextToast() {
    if (sessionStorage.getItem('AI_TOAST_DISMISSED') === 'true') return;
    if (!toastsConfig.enabled) return;

    // Filter enabled types
    const enabledTypes = toastsConfig.types_enabled || {};
    const validPool = activeToastsList.filter(t => t && t.enabled !== false && (enabledTypes[t.type] !== false));
    if (validPool.length === 0) return;

    const dom = (window.AarogyamAiProfileBrain && typeof window.AarogyamAiProfileBrain.getDominantDomain === 'function')
      ? String(window.AarogyamAiProfileBrain.getDominantDomain() || '').toLowerCase()
      : '';

    // Auto-enrich pool once per session from books.json & webinar-recordings.json (Zero-Egress cached)
    if (!window.__AI_TOAST_ENRICHED__) {
      window.__AI_TOAST_ENRICHED__ = true;
      try {
        const cachedExtra = JSON.parse(sessionStorage.getItem('AI_AUTO_TOAST_POOL_V2') || 'null');
        if (Array.isArray(cachedExtra) && cachedExtra.length) {
          activeToastsList.push(...cachedExtra);
        } else {
          Promise.all([
            fetch('/data/books.json').then(r => r.ok ? r.json() : []).catch(() => []),
            fetch('/data/webinar-recordings.json').then(r => r.ok ? r.json() : []).catch(() => [])
          ]).then(([bData, wData]) => {
            const extra = [];
            const books = Array.isArray(bData) ? bData : (bData.books || []);
            books.forEach(b => {
              const bTitle = b && (b.shortTitle || b.name || b.heading || b.title || (b.seo && b.seo.title));
              if (!bTitle || b.status === 'inactive' || b.isComingSoon || b.is_coming_soon) return;
              const bTxt = `${bTitle} ${b.category || ''}`;
              const bDom = /dairy|pashu|डेयरी|पशु/i.test(bTxt) ? 'dairy'
                : (/netsurf|biofit|जैविक/i.test(bTxt) ? 'netsurf'
                : (/business|income|कमाई|team|motiv|सफलता/i.test(bTxt) ? 'business'
                : (/health|sugar|joint|स्वास्थ्य|आयुर्वेद/i.test(bTxt) ? 'health' : 'agri')));
              const priceTag = b.offerPrice ? ` (मात्र ₹${b.offerPrice})` : '';
              extra.push({ type: 'book_promo', domain: bDom, enabled: true, title: bTitle, message: `📘 ${bTitle}${priceTag} — अभी पढ़ें!`, image: b.cover || b.thumbnail || b.image || '/images/logo/fevicon.png', url: b.landingPage || `/ebooks/book-landing.html?id=${encodeURIComponent(b.id || '')}` });
            });
            const vids = Array.isArray(wData) ? wData : (wData.videos || wData.recordings || []);
            vids.forEach(v => {
              if (!v || !v.title) return;
              const vTxt = `${v.title} ${v.category || ''} ${v.subject || ''} ${v.tags || ''}`;
              const vDom = /dairy|pashu|डेयरी|पशु/i.test(vTxt) ? 'dairy'
                : (/netsurf|biofit|जैविक/i.test(vTxt) ? 'netsurf'
                : (/motiv|प्रेरणा|सफलता|business|income|कमाई|लीडर/i.test(vTxt) ? 'business'
                : (/health|sugar|joint|स्वास्थ्य|आयुर्वेद/i.test(vTxt) ? 'health' : 'agri')));
              const thumb = v.thumbnail || v.thumb || (v.youtube_id ? `https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg` : '/images/logo/fevicon.png');
              extra.push({ type: 'video_toast', domain: vDom, enabled: true, title: v.title, message: `🎬 देखें: ${v.title}`, image: thumb, url: `/tube.html?vid=${encodeURIComponent(v.id || v.video_id || '')}` });
            });
            extra.push(
              { type: 'sakhi_tip', domain: 'agri', enabled: true, title: 'क्या आप जानते हैं? 🤖', message: 'फसल की पीली पत्तियों व कीटों का 10 सेकंड में समाधान सखी AI से पूछें!', image: '/images/logo/fevicon.png', url: '/aarogyam-sakhi.html' },
              { type: 'sakhi_tip', domain: 'dairy', enabled: true, title: 'क्या आप जानते हैं? 🐄', message: 'गाय-भैंस का दूध बढ़ाने और थनैला से बचाव के लिए सखी AI से पूछें!', image: '/images/logo/fevicon.png', url: '/aarogyam-sakhi.html' },
              { type: 'sakhi_tip', domain: 'health', enabled: true, title: 'क्या आप जानते हैं? 🩺', message: 'शुगर, जोड़ों के दर्द और आयुर्वेदिक समाधान के लिए सखी AI से पूछें!', image: '/images/logo/fevicon.png', url: '/aarogyam-sakhi.html' },
              { type: 'sakhi_tip', domain: 'business', enabled: true, title: 'प्रेरणा व आय (Motivation) 🚀', message: 'मोटिवेशन वीडियो और घर बैठे कमाई के तरीकों के लिए सखी AI व AarogyamTube देखें!', image: '/images/logo/fevicon.png', url: '/tube.html' }
            );
            sessionStorage.setItem('AI_AUTO_TOAST_POOL_V2', JSON.stringify(extra));
            activeToastsList.push(...extra);
          }).catch(() => {});
        }
      } catch (_) {}
    }

    const domPool = dom ? validPool.filter(t => String(t.domain || t.category || t.title || '').toLowerCase().includes(dom)) : [];
    const autoModeOn = !brainAutoConfig || (brainAutoConfig.auto_toast !== false && brainAutoConfig.autopilot_active !== false);
    let pickPool = domPool.length > 0 ? domPool : validPool;

    // Safe AI Brain Auto-Toast no-repeat & personalization layer (only narrows if fresh items remain)
    let toastData = null;
    if (autoModeOn) {
      try {
        const noRepeatDays = Number((brainAutoConfig && brainAutoConfig.no_repeat_days) || 7);
        const cutoff = Date.now() - noRepeatDays * 86400000;
        const history = JSON.parse(localStorage.getItem('AI_BRAIN_SENT_HISTORY') || '{}');
        const freshPool = pickPool.filter(t => {
          const k = t.id || t.title;
          return !k || !history[k] || history[k] <= cutoff;
        });
        if (freshPool.length > 0) pickPool = freshPool;
        toastData = Object.assign({}, pickPool[toastIndex % pickPool.length]);
        const key = toastData.id || toastData.title;
        if (key) {
          history[key] = Date.now();
          localStorage.setItem('AI_BRAIN_SENT_HISTORY', JSON.stringify(history));
        }
        const uObj = JSON.parse(localStorage.getItem('AI_USER') || '{}');
        const uName = String(uObj.full_name || uObj.name || '').trim().split(' ')[0];
        if (uName && toastData.message && !toastData.message.includes(uName) && (toastData.type === 'book_promo' || toastData.type === 'video_toast' || toastData.type === 'sakhi_tip')) {
          toastData.message = `नमस्ते ${uName} जी! ${toastData.message}`;
        }
      } catch (_) {
        toastData = pickPool[toastIndex % pickPool.length];
      }
    } else {
      toastData = pickPool[toastIndex % pickPool.length];
    }
    toastIndex++;
    sessionToastCount++;

    const container = createToastContainer();
    container.innerHTML = window.renderLiveToastCardHtml(toastData);

    const card = container.firstElementChild;
    if (!card) return;
    try { localStorage.setItem('AI_LAST_TOAST_SHOWN_AT', String(Date.now())); } catch (_) {}

    // Apply animation style
    const anim = toastsConfig.animation || 'slide_up';
    if (anim === 'fade') {
      card.style.opacity = '0';
      card.style.transition = 'opacity 0.4s ease';
      requestAnimationFrame(() => card.style.opacity = '1');
    } else if (anim === 'bounce') {
      card.style.transform = 'scale(0.7) translateY(40px)';
      card.style.opacity = '0';
      card.style.transition = 'transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.4s ease';
      requestAnimationFrame(() => {
        card.style.transform = 'scale(1) translateY(0)';
        card.style.opacity = '1';
      });
    } else if (anim === 'glass_glow') {
      card.style.transform = 'translateY(20px)';
      card.style.opacity = '0';
      card.style.boxShadow = '0 0 25px rgba(56, 189, 248, 0.6)';
      card.style.transition = 'all 0.4s ease';
      requestAnimationFrame(() => {
        card.style.transform = 'translateY(0)';
        card.style.opacity = '1';
      });
    } else {
      // default: slide_up
      card.style.transform = 'translateY(100px)';
      card.style.opacity = '0';
      card.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s ease';
      requestAnimationFrame(() => {
        card.style.transform = 'translateY(0)';
        card.style.opacity = '1';
      });
    }

    // Trigger progress bar
    const bar = card.querySelector('.ai-live-toast-progress');
    if (bar) {
      requestAnimationFrame(() => bar.style.width = '0%');
    }

    // Notify Profile Brain of Toast Impression
    if (window.AarogyamAiProfileBrain) {
      window.AarogyamAiProfileBrain.recordInteraction('toast_impression', toastData.type, toastData);
    }

    // Card click event
    card.onclick = (e) => {
      if (e.target.closest('.ai-toast-close-btn') || e.target.closest('#curiosity_ans_box') || e.target.tagName === 'BUTTON') {
        return;
      }
      if (window.AarogyamAiProfileBrain) {
        window.AarogyamAiProfileBrain.recordInteraction('toast_click', toastData.type, toastData);
      }
      if (toastData.type === 'sakhi_user_ask_toast' || toastData.type === 'sakhi_curiosity_toast') {
        window.openSakhiChatWithQuestion(toastData.message || toastData.title);
        return;
      }
      const targetUrl = toastData.action_url || toastData.url;
      if (targetUrl && targetUrl !== '#') {
        window.location.href = targetUrl;
      }
    };

    // Auto dismiss after display duration (Default 8 seconds for comfortable reading)
    const durationMs = (toastsConfig.display_duration_seconds || 8) * 1000;
    setTimeout(() => {
      if (card && card.parentElement) {
        card.style.opacity = '0';
        card.style.transform = 'translateY(40px)';
        setTimeout(() => {
          if (container && container.contains(card)) {
            container.removeChild(card);
          }
        }, 400);
      }
    }, durationMs);
  }

  // -------------------------------------------------------------
  // 5. STREAM LIFECYCLE CONTROLLER
  // -------------------------------------------------------------
  function startToastStream() {
    if (isStreamRunning) return;
    isStreamRunning = true;

    if (toastsConfig.enabled === false) return;

    // Suppress popups on reader and checkout
    const path = window.location.pathname.toLowerCase();
    if (path.includes('reader') || path.includes('checkout') || path.includes('payment')) {
      return;
    }

    const intervalSeconds = Math.max(10, parseInt(toastsConfig.interval_seconds, 10) || 180);
    const intervalMs = intervalSeconds * 1000;
    let lastShownAt = 0;
    try { lastShownAt = Number(localStorage.getItem('AI_LAST_TOAST_SHOWN_AT') || 0); } catch (_) {}
    const elapsedMs = lastShownAt > 0 ? Math.max(0, Date.now() - lastShownAt) : intervalMs;
    const firstDelayMs = elapsedMs >= intervalMs ? 12000 : Math.max(12000, intervalMs - elapsedMs);

    // Respect global cross-page interval cooldown so page navigation doesn't reset the timer
    setTimeout(() => {
      showNextToast();
      toastTimer = setInterval(() => {
        if (sessionToastCount >= MAX_SESSION_TOASTS) {
          clearInterval(toastTimer);
          return;
        }
        showNextToast();
      }, intervalMs);
    }, firstDelayMs);
  }

  // -------------------------------------------------------------
  // 6. REAL-TIME PURCHASE EVENT RECEIVER
  // -------------------------------------------------------------
  window.recordLivePurchaseToast = function (orderData) {
    if (!orderData) return;
    const newToast = {
      id: 'live_' + Date.now(),
      type: 'book_sell_toast',
      title: `${orderData.userName || 'किसान साथी'} (${orderData.city || 'भारत'})`,
      message: `ने अभी-अभी '${orderData.bookTitle || 'डिजिटल गाइड'}' खरीदी!`,
      price: orderData.price ? `₹${orderData.price}` : '₹99',
      image: orderData.cover || '/images/books/kharif-master-guide-2026-cover.webp',
      action_text: '📖 विवरण देखें',
      action_url: orderData.landingUrl || '/ebooks/ebook.html',
      badge: '🛒 सफल खरीद',
      enabled: true
    };
    activeToastsList.unshift(newToast);
    // Show immediately
    showNextToast();
  };

  // -------------------------------------------------------------
  // 7. NATIVE BACKGROUND MOBILE PUSH QUEUE RUNNER
  // Zero Egress Client-Side Native Notifications (Diwali Time-Queue Pattern)
  // -------------------------------------------------------------
  function setupNativeBackgroundPushScheduler(shelvesData) {
    if (typeof window === 'undefined') return;

    const pushConfig = shelvesData?.wake_up_push_config || shelvesData?.mobile_push_config || {};
    // Check if push is globally paused / turned OFF by admin
    if (pushConfig.enabled === false) return;

    const pushQueue = shelvesData?.wake_up_push_queue || shelvesData?.active_in_app_queue || shelvesData?.active_mobile_push_queue || [];
    if (!Array.isArray(pushQueue) || pushQueue.length === 0) return;

    const intervalHours = pushConfig.interval_hours !== undefined ? pushConfig.interval_hours : (pushConfig.interval_mode === 'now' ? 0 : 3);
    const intervalMs = (intervalHours <= 0 ? 0 : intervalHours * 3600 * 1000);
    const now = Date.now();

    // Check validity / expiration
    const dispatchedAt = pushConfig.dispatched_at ? new Date(pushConfig.dispatched_at).getTime() : now;
    if (dispatchedAt > 0 && pushConfig.validity_hours > 0) {
      const ageMs = now - dispatchedAt;
      if (ageMs > pushConfig.validity_hours * 3600 * 1000) {
        // Expired notification batch
        return;
      }
    }

    // Calculate how many toasts in the queue are eligible right now according to the timeline
    let eligibleCount = 1;
    if (intervalMs > 0 && dispatchedAt > 0 && now >= dispatchedAt) {
      const elapsedMs = now - dispatchedAt;
      eligibleCount = Math.floor(elapsedMs / intervalMs) + 1;
    } else if (intervalMs <= 0) {
      eligibleCount = pushQueue.length;
    }
    eligibleCount = Math.max(1, Math.min(eligibleCount, pushQueue.length));

    // Populate all eligible past & current toasts into the Bell Notification Panel with their exact scheduled timestamps
    try {
      const log = JSON.parse(localStorage.getItem('AAROGYAM_DISPATCHED_TOASTS_LOG') || '[]');
      const logMap = new Map();
      log.forEach(item => { if (item && item.id) logMap.set(item.id, item); });

      for (let i = 0; i < eligibleCount; i++) {
        const t = pushQueue[i];
        if (!t) continue;
        // In NOW mode (intervalMs <= 0), index 0 is newest (now), subsequent have small 2s decrements so order is pristine
        const toastTime = intervalMs > 0 ? (dispatchedAt + (i * intervalMs)) : (now - (i * 2000));
        logMap.set(t.id, {
          ...t,
          dispatchedAt: Math.min(toastTime, now)
        });
      }
      const updatedLog = Array.from(logMap.values()).sort((a, b) => (b.dispatchedAt || 0) - (a.dispatchedAt || 0)).slice(0, 25);
      localStorage.setItem('AAROGYAM_DISPATCHED_TOASTS_LOG', JSON.stringify(updatedLog));
      if (window.USER_NOTIFICATIONS && typeof window.USER_NOTIFICATIONS.syncPushedToasts === 'function') {
        window.USER_NOTIFICATIONS.syncPushedToasts();
      }
    } catch (e) { }

    // Check if this is a brand new push batch dispatched by admin
    const lastBatchId = localStorage.getItem('AAROGYAM_LAST_PUSH_BATCH_ID');
    const isNewBatch = Boolean(pushConfig.batch_id && pushConfig.batch_id !== lastBatchId);

    if (isNewBatch) {
      localStorage.setItem('AAROGYAM_LAST_PUSH_BATCH_ID', pushConfig.batch_id);
      localStorage.removeItem('AAROGYAM_LAST_NATIVE_TOAST_ID'); // Always reset toast ID memory on new batch!
    }

    // Fire the target toast natively on the device screen
    // If NOW mode, fire first prominent toast; otherwise fire current scheduled toast
    const targetToastIndex = (intervalMs <= 0) ? 0 : (eligibleCount - 1);
    const latestToast = pushQueue[targetToastIndex] || pushQueue[0];
    const STORAGE_LAST_PUSH = 'AAROGYAM_LAST_NATIVE_PUSH_TS';
    const lastNativeId = localStorage.getItem('AAROGYAM_LAST_NATIVE_TOAST_ID');

    if (latestToast && (isNewBatch || latestToast.id !== lastNativeId)) {
      if ('Notification' in window && Notification.permission === 'granted') {
        localStorage.setItem('AAROGYAM_LAST_NATIVE_TOAST_ID', latestToast.id);
        localStorage.setItem(STORAGE_LAST_PUSH, String(now));
        dispatchNativeToastAlert(latestToast);
      }
    }

    // Schedule next upcoming toast if queue has remaining items
    if (eligibleCount < pushQueue.length && intervalMs > 0) {
      const nextTime = dispatchedAt + (eligibleCount * intervalMs);
      const waitMs = nextTime - now;
      if (waitMs > 0 && waitMs <= 24 * 3600 * 1000) {
        setTimeout(() => {
          setupNativeBackgroundPushScheduler(shelvesData);
        }, waitMs);
      }
    }
  }

  async function dispatchNativeToastAlert(toast) {
    if (!toast) return;
    try {
      if (typeof window.playAarogyamChime === 'function') {
        window.playAarogyamChime();
      }

      const notifIcon = toast.image || '/images/icons/pwa-icon-192x192.png';
      const wideBanner = toast.image || undefined;

      // Log this specifically dispatched toast so Bell list has accurate real-world timestamps
      try {
        const log = JSON.parse(localStorage.getItem('AAROGYAM_DISPATCHED_TOASTS_LOG') || '[]');
        const entry = {
          ...toast,
          dispatchedAt: Date.now()
        };
        const updatedLog = [entry, ...log.filter(x => x.id !== toast.id)].slice(0, 20);
        localStorage.setItem('AAROGYAM_DISPATCHED_TOASTS_LOG', JSON.stringify(updatedLog));
        if (window.USER_NOTIFICATIONS && typeof window.USER_NOTIFICATIONS.syncPushedToasts === 'function') {
          window.USER_NOTIFICATIONS.syncPushedToasts();
        }
      } catch (e) { }

      if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
        return;
      }

      const notifOptions = {
        body: toast.message || '',
        icon: notifIcon,
        badge: '/images/icons/badge-silhouette-96x96.png',
        color: '#f97316',
        image: wideBanner,
        tag: 'aarogyam_live_toast_' + (toast.id || 'now'),
        renotify: true,
        vibrate: [200, 100, 200],
        data: {
          url: toast.action_url || '/'
        }
      };

      // 1. Primary path on Android & PWA: ServiceWorker Registration showNotification
      if ('serviceWorker' in navigator) {
        let reg = await navigator.serviceWorker.getRegistration().catch(() => null);
        if (!reg) {
          reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise(r => setTimeout(() => r(null), 1200))
          ]).catch(() => null);
        }
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(toast.title || 'आरोग्यम इंडिया 🌾', notifOptions);
          return;
        }
      }

      // 2. Desktop Fallback (PC/Mac only - avoid Android "Illegal constructor" error)
      try {
        new Notification(toast.title || 'आरोग्यम इंडिया 🌾', notifOptions);
      } catch (e) { }
    } catch (e) { }
  }

  // -------------------------------------------------------------
  // 7.1 UNIVERSAL CENTER PUSH PERMISSION PROMPT (SINGLETON, 24-HOUR SNOOZE)
  // -------------------------------------------------------------
  const PUSH_SNOOZE_KEY = 'AI_PUSH_MODAL_SNOOZE_UNTIL';
  const PUSH_SNOOZE_MS = 24 * 60 * 60 * 1000; // 24 hours

  function isInAppRestrictedWebView() {
    try {
      const ua = navigator.userAgent || '';
      return /FBAN|FBAV|Instagram/i.test(ua);
    } catch (_) {
      return false;
    }
  }

  function isPushModalSnoozed() {
    try {
      const until = parseInt(localStorage.getItem(PUSH_SNOOZE_KEY) || '0', 10);
      return until > Date.now();
    } catch (_) {
      return false;
    }
  }

  function snoozePushModal24h() {
    try {
      localStorage.setItem(PUSH_SNOOZE_KEY, String(Date.now() + PUSH_SNOOZE_MS));
    } catch (_) {}
  }

  function notifyAllPermissionUIs() {
    try {
      if (Notification.permission === 'granted') {
        document.getElementById('ai-push-permission-modal-wrap')?.remove();
        document.getElementById('ai-top-smart-notif-bar')?.remove();
      }
      if (typeof window.syncAllNotificationUIs === 'function') {
        window.syncAllNotificationUIs();
      } else {
        if (typeof window.updateDrawerNotificationStatus === 'function') window.updateDrawerNotificationStatus();
        if (typeof window.syncUserPushAndPwaStatus === 'function') window.syncUserPushAndPwaStatus(Notification.permission);
      }
    } catch (_) {}
  }

  function ensureWebPushPermissionPrompt() {
    try {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission === 'granted' || Notification.permission === 'denied') return;
      if (isInAppRestrictedWebView()) return;
      if (isPushModalSnoozed()) return;
      if (window.location.pathname.includes('/admin/')) return;
      if (window.__AI_PUSH_PROMPT_SCHEDULED) return;
      window.__AI_PUSH_PROMPT_SCHEDULED = true;

      const showModal = () => {
        if (Notification.permission !== 'default') {
          notifyAllPermissionUIs();
          return;
        }
        if (isPushModalSnoozed()) return;
        if (document.getElementById('ai-push-permission-modal-wrap')) return;

        const backdrop = document.createElement('div');
        backdrop.id = 'ai-push-permission-modal-wrap';
        backdrop.style.cssText = `
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.72);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 999999;
          padding: 16px;
        `;

        backdrop.innerHTML = `
          <div id="aiPushModalCard" style="background: #ffffff; color: #0f172a; border-radius: 20px; border: 2.5px solid #22c55e; box-shadow: 0 25px 60px rgba(0,0,0,0.45); max-width: 400px; width: 100%; padding: 22px 18px; text-align: center; font-family: system-ui, -apple-system, sans-serif; position: relative; cursor: pointer; user-select: none;">
            
            <button type="button" id="btnAiPushCloseX" title="बंद करें" style="position: absolute; top: 10px; right: 12px; background: transparent; border: none; font-size: 1.5rem; color: #94a3b8; cursor: pointer; line-height: 1; padding: 4px 8px; z-index: 10;">&times;</button>

            <div style="width: 52px; height: 52px; border-radius: 50%; background: rgba(34, 197, 94, 0.15); border: 2px solid #22c55e; display: inline-flex; align-items: center; justify-content: center; font-size: 1.6rem; margin-bottom: 10px; box-shadow: 0 4px 12px rgba(34,197,94,0.25);">
              🔔
            </div>

            <h3 style="margin: 0 0 5px 0; font-size: 1.1rem; font-weight: 900; color: #0f172a; line-height: 1.3;">
              🌾 फसल सुरक्षा, मौसम व स्वास्थ्य अलर्ट्स
            </h3>

            <p style="margin: 0 0 14px 0; font-size: 0.78rem; color: #475569; line-height: 1.35;">
              आरोग्यम इंडिया की ताज़ा सलाह, बीमारी रोकथाम व विशेष ऑफर्स सीधे अपने मोबाइल पर तुरंत पाएं:
            </p>

            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px 12px; margin-bottom: 16px; text-align: left;">
              <div style="display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: #1e293b; margin-bottom: 7px;">
                <span style="color: #16a34a; font-weight: 900; font-size: 1rem; line-height: 1;">✔</span>
                <span><strong>मौसम, बारिश व पाले की सटीक लाइव चेतावनी</strong></span>
              </div>
              <div style="display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: #1e293b; margin-bottom: 7px;">
                <span style="color: #16a34a; font-weight: 900; font-size: 1rem; line-height: 1;">✔</span>
                <span><strong>फसल रोग, कीट व स्प्रे का सही वैज्ञानिक समय</strong></span>
              </div>
              <div style="display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: #1e293b; margin-bottom: 7px;">
                <span style="color: #16a34a; font-weight: 900; font-size: 1rem; line-height: 1;">✔</span>
                <span><strong>दुधारू पशुओं में दूध व फैट वृद्धि के घरेलू उपाय</strong></span>
              </div>
              <div style="display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: #1e293b;">
                <span style="color: #16a34a; font-weight: 900; font-size: 1rem; line-height: 1;">✔</span>
                <span><strong>सखी AI डॉक्टर व नई ई-बुक्स के विशेष डिस्काउंट</strong></span>
              </div>
            </div>

            <button type="button" id="btnAiPushAllow" style="width: 100%; background: linear-gradient(135deg, #16a34a, #15803d); color: #ffffff; border: none; border-radius: 12px; padding: 12px; font-size: 0.95rem; font-weight: 800; cursor: pointer; box-shadow: 0 4px 16px rgba(22,163,74,0.4); display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 6px;">
              <span>🔔</span> <span>सूचनाएं चालू करें (Allow Notifications)</span>
            </button>

            <div style="font-size: 0.72rem; color: #16a34a; font-weight: 700; margin-bottom: 6px;">
              👆 कार्ड पर कहीं भी क्लिक करके सीधे चालू करें
            </div>

            <button type="button" id="btnAiPushDeny" style="background: transparent; border: none; color: #64748b; font-size: 0.78rem; font-weight: 700; cursor: pointer; padding: 4px;">
              आज नहीं, बाद में याद दिलाएं
            </button>
          </div>
        `;

        document.body.appendChild(backdrop);

        const closeAndSnooze24h = (e) => {
          if (e) e.stopPropagation();
          backdrop.remove();
          snoozePushModal24h();
        };

        const requestAndAllow = async () => {
          backdrop.remove();
          try {
            const res = await Notification.requestPermission();
            notifyAllPermissionUIs();
            if (res === 'granted') {
              let firstToast = activeToastsList[0];
              try {
                const localShelves = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || '{}');
                if (localShelves?.active_mobile_push_queue?.length > 0) {
                  firstToast = localShelves.active_mobile_push_queue[0];
                }
              } catch(e) {}
              if (firstToast) {
                dispatchNativeToastAlert(firstToast);
              }
              let shelvesData = null;
              try {
                shelvesData = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || 'null');
              } catch (e) { }
              if (shelvesData) {
                setupNativeBackgroundPushScheduler(shelvesData);
              }
            } else {
              // Snooze for 24h so we NEVER spam or cause browser auto-block!
              snoozePushModal24h();
              if (res === 'denied') {
                ensureTopSmartNotificationBar();
              }
            }
          } catch (e) {
            snoozePushModal24h();
          }
        };

        document.getElementById('btnAiPushCloseX')?.addEventListener('click', closeAndSnooze24h);
        document.getElementById('btnAiPushDeny')?.addEventListener('click', closeAndSnooze24h);

        // Clicking anywhere on card triggers permission allow
        document.getElementById('aiPushModalCard')?.addEventListener('click', (e) => {
          if (e.target.closest('#btnAiPushCloseX') || e.target.closest('#btnAiPushDeny')) {
            return;
          }
          requestAndAllow();
        });
      };

      setTimeout(showModal, 3500);
    } catch(err) {}
  }

  // -------------------------------------------------------------
  // 7.2 SLEEK TOP FLOATING NOTIFICATION BAR (ONLY WHEN USER HAS BLOCKED/TURNED OFF NOTIFICATIONS!)
  // -------------------------------------------------------------
  function ensureTopSmartNotificationBar() {
    try {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      // Show top bar ONLY when user explicitly blocked/turned off notifications ('denied')
      if (Notification.permission !== 'denied') {
        const ex = document.getElementById('ai-top-smart-notif-bar');
        if (ex) ex.remove();
        return;
      }
      if (isInAppRestrictedWebView()) return;
      if (window.location.pathname.includes('/admin/')) return;
      if (sessionStorage.getItem('AI_TOP_NOTIF_BAR_DISMISSED') === 'true') return;
      if (document.getElementById('ai-top-smart-notif-bar')) return;

      const bar = document.createElement('div');
      bar.id = 'ai-top-smart-notif-bar';
      bar.style.cssText = `
        position: fixed;
        top: 38px;
        left: 50%;
        transform: translateX(-50%);
        width: calc(100% - 20px);
        max-width: 520px;
        z-index: 99998;
        background: linear-gradient(135deg, #2a0b0f 0%, #0f172a 100%);
        border: 1.5px solid #ef4444;
        border-radius: 28px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.65), 0 0 12px rgba(239,68,68,0.28);
        padding: 6px 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        color: #ffffff;
        font-family: system-ui, -apple-system, sans-serif;
        box-sizing: border-box;
      `;

      bar.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; cursor: pointer;" id="ai_top_bar_text_area">
          <div style="width: 32px; height: 32px; min-width: 32px; border-radius: 50%; background: #450a0a; border: 1.5px solid #ef4444; display: flex; align-items: center; justify-content: center;">
            <span style="font-size: 1.05rem;">🔕</span>
          </div>
          <div style="min-width: 0;">
            <div style="font-size: 0.8rem; font-weight: 800; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 5px;">
              <span>सूचनाएं बंद (Off) हैं</span>
              <span style="font-size: 0.65rem; background: #ef4444; color: #fff; padding: 1px 5px; border-radius: 8px; font-weight: 900;">चालू करें</span>
            </div>
            <div style="font-size: 0.7rem; color: #fecaca; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              मौसम, फसल रोग व जरूरी अलर्ट्स के लिए यहाँ टैप करें
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
          <button type="button" id="btn_top_bar_allow" style="background: linear-gradient(135deg, #10b981, #059669); color: #ffffff; font-weight: 900; font-size: 0.74rem; padding: 5px 12px; border-radius: 16px; border: 1px solid #34d399; cursor: pointer; box-shadow: 0 2px 8px rgba(16,185,129,0.4); display: flex; align-items: center; gap: 4px; white-space: nowrap;">
            <span>🔔</span> <span>चालू करें</span>
          </button>
          <button type="button" id="btn_top_bar_close" style="background: transparent; border: none; color: #94a3b8; font-size: 1rem; cursor: pointer; padding: 2px 4px;" title="बंद करें">
            ✕
          </button>
        </div>
      `;

      document.body.prepend(bar);

      const triggerAllow = async () => {
        if (Notification.permission === 'denied') {
          alert('⚠️ आपके मोबाइल/ब्राउज़र में नोटिफिकेशन बंद (Blocked) हैं।\n\n1 क्लिक में चालू करने के लिए:\n1. ब्राउज़र में ऊपर वेबसाइट नाम के पास 🔒 (Lock / Settings आइकॉन) पर क्लिक करें।\n2. "Permissions" या "Notifications" खोलें।\n3. उसे "Allow" (चालू) करके पेज रिफ्रेश करें।');
          return;
        }
        try {
          const res = await Notification.requestPermission();
          notifyAllPermissionUIs();
          if (res === 'granted') {
            bar.remove();
            if (typeof window.playAarogyamChime === 'function') window.playAarogyamChime();
            let notifToast = activeToastsList[0];
            try {
              const localShelves = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || '{}');
              if (Array.isArray(localShelves?.active_mobile_push_queue) && localShelves.active_mobile_push_queue.length > 0) {
                notifToast = localShelves.active_mobile_push_queue[0];
              }
            } catch (e) { }
            if (notifToast) {
              dispatchNativeToastAlert(notifToast);
            }
          }
        } catch (e) {}
      };

      document.getElementById('btn_top_bar_allow')?.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerAllow();
      });
      document.getElementById('ai_top_bar_text_area')?.addEventListener('click', triggerAllow);
      document.getElementById('btn_top_bar_close')?.addEventListener('click', (e) => {
        e.stopPropagation();
        bar.remove();
        sessionStorage.setItem('AI_TOP_NOTIF_BAR_DISMISSED', 'true');
      });
    } catch (e) { }
  }

  // -------------------------------------------------------------
  // 8. INITIALIZE ENGINE & REAL-TIME MULTI-DEVICE BACKGROUND SYNC
  // -------------------------------------------------------------
  async function init() {
    await loadToastsConfigAndItems();
    startToastStream();
    ensureTopSmartNotificationBar();
    ensureWebPushPermissionPrompt();

    // Real-Time Multi-Device Sync: Auto-detects pushes when user unlocks phone or tab becomes visible
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        loadToastsConfigAndItems();
        ensureTopSmartNotificationBar();
      }
    });

    // Check periodically (every 5 minutes, only when tab is visible) to save egress
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadToastsConfigAndItems();
      }
    }, 300000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})(window, document);
