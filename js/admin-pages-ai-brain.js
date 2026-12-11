(function () {
  const SB_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SB_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  let allRows = [];
  let topPages = [];
  let topVideos = [];
  let videoMetaMap = {};
  let sakhiMap = {};
  let sakhiList = [];
  let purchaseMap = {};
  let allPurchases = [];
  let readerStats = [];
  let behaviorEvents = [];
  let shareLogs = [];
  let shareClickLogs = [];
  let rpcGuestSummaryRows = [];
  let bookTitleMap = {};
  let profileMapById = {};
  let profileMapByShareId = {};
  let referralsByShareId = {};
  let currentTab = 'overview';
  let currentPage = 1;
  let heroMetric = 'events';
  let activeWindow = 'today';
  let pagesShowAll = false;
  let videosShowAll = false;
  let booksShowAll = false;
  let sakhiShowAll = false;
  let shareGuestsShowAll = false;
  let baselineSnapshot = null;

  function formatHMS(secs) {
    const s = Math.max(0, Math.round(Number(secs || 0)));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function formatClockTime(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  }

  function getUserDetailHref(objOrMob) {
    if (!objOrMob) return '/admin/user-details.html';
    const pid = typeof objOrMob === 'object' ? (objOrMob.profile_id || '') : '';
    const mob = typeof objOrMob === 'object' ? (objOrMob.mobile || objOrMob.user_key || '') : String(objOrMob);
    const idVal = pid || mob;
    return `/admin/user-details.html?id=${encodeURIComponent(idVal)}&mobile=${encodeURIComponent(mob)}`;
  }

  let liveTickerHandle = null;
  let liveAutoRefreshHandle = null;
  let liveConfigPollHandle = null;
  let serverClockOffsetMs = 0;
  let lastCloudCfgSyncTs = 0;

  function isLiveModeEnabled() {
    return localStorage.getItem('AI_BRAIN_LIVE_MODE') === 'true';
  }

  function syncLiveModeButtons() {
    const on = isLiveModeEnabled();
    document.querySelectorAll('#brain-live-toggle-btn, .brain-live-toggle-btn').forEach(btn => {
      btn.textContent = on ? '🟢 Live: ON' : '⏹️ Live: OFF';
      btn.style.background = on ? '#16a34a' : '#dc2626';
      btn.style.color = '#ffffff';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function stopLiveTimers() {
    if (liveTickerHandle) { clearInterval(liveTickerHandle); liveTickerHandle = null; }
    if (liveAutoRefreshHandle) { clearInterval(liveAutoRefreshHandle); liveAutoRefreshHandle = null; }
  }

  async function syncCloudLiveConfig(writeNextVal) {
    try {
      let token = SB_KEY;
      try {
        const sess = await window.supabase?.auth?.getSession?.();
        if (sess?.data?.session?.access_token) token = sess.data.session.access_token;
      } catch (_) {}
      const hdrs = { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + token };
      if (typeof writeNextVal === 'boolean') {
        await fetch(`${SB_URL}/rest/v1/site_configs?on_conflict=key`, {
          method: 'POST',
          keepalive: true,
          headers: { ...hdrs, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ key: 'ai_brain_live_config', value: { live_mode: writeNextVal }, updated_at: new Date().toISOString() })
        });
        lastCloudCfgSyncTs = Date.now();
        return;
      }
      const res = await fetch(`${SB_URL}/rest/v1/site_configs?key=eq.ai_brain_live_config&select=value&limit=1`, { cache: 'no-store', headers: hdrs }).catch(() => null);
      if (res && res.ok) {
        const rows = await res.json();
        lastCloudCfgSyncTs = Date.now();
        if (Array.isArray(rows) && rows[0] && rows[0].value && typeof rows[0].value.live_mode === 'boolean') {
          const prev = isLiveModeEnabled();
          const next = rows[0].value.live_mode;
          localStorage.setItem('AI_BRAIN_LIVE_MODE', next ? 'true' : 'false');
          syncLiveModeButtons();
          if (prev !== next) {
            if (!next) { stopLiveTimers(); renderAll(); }
            else { ensureLiveAutoRefresh(); fetchAllData(true); }
          }
        }
      }
    } catch (_) {}
  }

  function ensureLiveConfigSyncLoop() {
    if (liveConfigPollHandle) return;
    const poll = () => {
      if (!document.getElementById('live-website-watch-clock')) {
        clearInterval(liveConfigPollHandle);
        liveConfigPollHandle = null;
        return;
      }
      if (document.visibilityState === 'visible' && (Date.now() - lastCloudCfgSyncTs >= 8000)) {
        syncCloudLiveConfig();
      }
    };
    liveConfigPollHandle = setInterval(poll, 10000);
    window.addEventListener('focus', poll);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') poll(); });
  }

  function ensureLiveAutoRefresh() {
    ensureLiveConfigSyncLoop();
    if (!isLiveModeEnabled()) {
      if (liveAutoRefreshHandle) { clearInterval(liveAutoRefreshHandle); liveAutoRefreshHandle = null; }
      return;
    }
    if (!liveAutoRefreshHandle) {
      liveAutoRefreshHandle = setInterval(() => {
        if (!isLiveModeEnabled() || !document.getElementById('live-website-watch-clock')) {
          stopLiveTimers();
          return;
        }
        if (document.visibilityState === 'visible') fetchAllData(true);
      }, 30000);
    }
  }

  function getUserTimingInfo(r, win = 'all') {
    const mob = String(r.mobile || r.user_key || '').replace(/\D/g, '').slice(-10);
    const nowMs = Date.now();
    const startTodayMs = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
    const winStart = win === '30m' ? (nowMs - 1800000) : (win === 'today' ? startTodayMs : (win === '7' ? (nowMs - 7 * 86400000) : 0));

    const uEvs = behaviorEvents.filter(e => {
      const em = getEvMobile(e);
      const matchUser = (mob && em === mob) || (r.user_key && e.visitor_id === r.user_key);
      if (!matchUser) return false;
      if (winStart > 0) {
        const t = e.created_at ? new Date(e.created_at).getTime() : 0;
        if (t < winStart) return false;
      }
      return true;
    });

    let firstMs = 0;
    let lastMs = 0;
    let evDur = 0;
    uEvs.forEach(e => {
      const t = e.created_at ? new Date(e.created_at).getTime() : 0;
      if (t) {
        if (!firstMs || t < firstMs) firstMs = t;
        if (!lastMs || t > lastMs) lastMs = t;
      }
      evDur += Number(e.duration_seconds || 0);
    });
    const sigMs = r.last_signal_at ? new Date(r.last_signal_at).getTime() : 0;
    if (sigMs >= winStart) {
      if (!firstMs || sigMs < firstMs) firstMs = sigMs;
      if (!lastMs || sigMs > lastMs) lastMs = sigMs;
    }
    const spanSecs = (firstMs && lastMs && lastMs > firstMs && (lastMs - firstMs) <= 1800000) ? Math.round((lastMs - firstMs) / 1000) : 0;
    const durSecs = win === 'all'
      ? Math.max(Number(r.total_engagement_secs || 0), evDur, spanSecs)
      : Math.max(evDur, spanSecs);
    if (durSecs > 0 && lastMs && firstMs === lastMs) {
      firstMs = lastMs - Math.min(durSecs, 1800) * 1000;
    }
    let lastPageRaw = '';
    if (uEvs.length) {
      const latestEv = uEvs[0];
      const et = String(latestEv.event_type || '').toLowerCase();
      if (et === 'video_watch' || et === 'video_view' || et === 'video_like') {
        lastPageRaw = 'tube.html';
      } else if (latestEv.page_path) {
        lastPageRaw = String(latestEv.page_path);
      } else if (latestEv.target_id && !/^VID_/i.test(String(latestEv.target_id))) {
        lastPageRaw = String(latestEv.target_id);
      }
    }
    if (!lastPageRaw && r.recommended_page) lastPageRaw = String(r.recommended_page);
    if (!lastPageRaw && Array.isArray(r.top_topics)) {
      const htmlTopic = r.top_topics.find(t => /\.html$/i.test(String(t || '').trim()) || String(t || '').startsWith('/'));
      if (htmlTopic) lastPageRaw = String(htmlTopic);
    }
    const lastPageShort = lastPageRaw ? cleanPageName(lastPageRaw) : '';
    return {
      arrivedStr: firstMs ? formatClockTime(firstMs) : '—',
      stayedUntilStr: lastMs ? formatClockTime(lastMs) : '—',
      durHMS: formatHMS(durSecs),
      durSecs,
      lastPageShort
    };
  }

  function formatBookNames(rawId) {
    if (!rawId) return 'अन्य ई-बुक';
    const str = String(rawId).trim();
    if (!str) return 'अन्य ई-बुक';
    if (bookTitleMap[str]) return bookTitleMap[str];
    const parts = str.split(',').map(s => s.trim()).filter(Boolean);
    if (parts.length > 1) {
      const names = parts.map(id => bookTitleMap[id] || id);
      return names.length > 2 ? `📦 कॉम्बो (${names.length}): ${names.slice(0, 2).join(' + ')} +${names.length - 2}` : `📦 ${names.join(' + ')}`;
    }
    return bookTitleMap[parts[0]] || str;
  }

  function getEvMobile(ev) {
    if (!ev) return '';
    const raw = ev.user_mobile || ev.mobile || ev.user_key || '';
    const clean = String(raw).replace(/\D/g, '').slice(-10);
    if (clean.length === 10) return clean;
    if (ev.profile_id && profileMapById[ev.profile_id]?.mobile) {
      return String(profileMapById[ev.profile_id].mobile).replace(/\D/g, '').slice(-10);
    }
    return '';
  }

  function isGuestEv(ev) {
    return !getEvMobile(ev);
  }

  function getEvDomain(ev) {
    const raw = String(ev?.domain || ev?.category || ev?.page_path || ev?.target_title || '').toLowerCase();
    if (/dairy|pashu|पशु|डेयरी|milk|cattle/.test(raw)) return 'dairy';
    if (/netsurf|biofit|जैविक|बायो/.test(raw)) return 'netsurf';
    if (/health|diabetes|ayurved|joint|skin|hair|immunity|digestion|स्वास्थ्य/.test(raw)) return 'health';
    if (/business|biz|team|etailer|बिज़नेस/.test(raw)) return 'business';
    return 'agri';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanPageName(key) {
    if (!key) return 'Home';
    const raw = String(key).trim().replace(/^\/+|\/+$/g, '').split('?')[0].split('#')[0];
    const base = (raw.split('/').pop() || raw).toLowerCase();
    const shortMap = {
      '': 'Home',
      'index.html': 'Home',
      'aarogyam-app.html': 'App Home',
      'tube.html': 'Tube',
      'aarogyam-sakhi.html': 'Sakhi AI',
      'myteam.html': 'My Team',
      'smart-etailer.html': 'Smart Etailer',
      'pashu-palan.html': 'Pashu Palan',
      'crop-doctor.html': 'Crop Doctor',
      'book-landing.html': 'Book Page',
      'reader.html': 'Reader',
      'my-library.html': 'Library',
      'mandi.html': 'Mandi',
      'weather.html': 'Weather',
      'krishi-panchang.html': 'Panchang',
      'health.html': 'Health',
      'diabetes.html': 'Diabetes',
      'netsurf.html': 'Netsurf',
      'business.html': 'Business',
      'cart.html': 'Cart'
    };
    if (shortMap[base]) return shortMap[base];
    return raw
      .replace(/\.html$/i, '')
      .replace(/^pages\//i, '')
      .replace(/^categories\//i, '')
      .replace(/^ebooks\//i, '')
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase()) || 'Home';
  }

  function getDateRangeBounds(daysVal) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (daysVal === 'today') return { start: startOfToday, end: Date.now() + 86400000 };
    if (daysVal === 'yesterday') return { start: startOfToday - 86400000, end: startOfToday };
    if (daysVal === '7' || daysVal === '30' || daysVal === '90' || daysVal === '1') {
      const d = Number(daysVal);
      return { start: Date.now() - d * 86400000, end: Date.now() + 86400000 };
    }
    return { start: 0, end: Infinity };
  }

  function inDateRange(ts, bounds) {
    if (!bounds.start && bounds.end === Infinity) return true;
    if (!ts) return false;
    const t = new Date(ts).getTime();
    return t >= bounds.start && t < bounds.end;
  }

  const DEFAULT_TEMPLATES = {
    agri: 'नमस्ते {name} जी! आपकी खेती व फसल सुरक्षा रुचि के अनुसार विशेष ई-बुक व वीडियो तैयार है: https://aarogyamindia.online/tube.html',
    dairy: 'नमस्ते {name} जी! पशुपालन व दुग्ध वृद्धि के लिए हमारी खास डेयरी गाइड व वीडियो देखें: https://aarogyamindia.online/pashu-palan.html',
    health: 'नमस्ते {name} जी! आपके स्वास्थ्य व आयुर्वेद विषय पर सखी AI और डॉक्टर गाइड यहाँ देखें: https://aarogyamindia.online/categories/health.html',
    netsurf: 'नमस्ते {name} जी! नेटसर्फ बायोफिट व हेल्थ प्रोडक्ट्स की पूरी जानकारी यहाँ देखें: https://aarogyamindia.online/categories/netsurf.html',
    business: 'नमस्ते {name} जी! आपकी My Team व बिज़नेस ग्रोथ के लिए नया प्लान व वीडियो तैयार है: https://aarogyamindia.online/pages/smart-etailer.html',
    festival: 'नमस्ते {name} जी! आरोग्यम इंडिया की तरफ से शुभकामनाएँ! आज का विशेष ऑफर व ई-बुक देखें: https://aarogyamindia.online/ebooks/book-landing.html'
  };

  async function syncAutopilotConfigToCloud(extraPatch = {}) {
    try {
      let token = SB_KEY;
      try {
        const sess = await window.supabase?.auth?.getSession?.();
        if (sess?.data?.session?.access_token) token = sess.data.session.access_token;
      } catch (_) {}
      const hdrs = { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' };
      const nowIso = new Date().toISOString();
      const payload = {
        auto_notif: localStorage.getItem('AI_BRAIN_AUTO_NOTIF') !== 'false',
        auto_toast: localStorage.getItem('AI_BRAIN_AUTO_TOAST') !== 'false',
        autopilot_active: localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE') !== 'false',
        interval_hrs: Number(localStorage.getItem('AI_BRAIN_PUSH_INTERVAL_HRS') || 4),
        max_per_day: Number(localStorage.getItem('AI_BRAIN_MAX_PER_DAY') || 4),
        no_repeat_days: Number(localStorage.getItem('AI_BRAIN_NO_REPEAT_DAYS') || 7),
        toast_interval_sec: Number(localStorage.getItem('AI_BRAIN_TOAST_INTERVAL_SEC') || 180),
        toast_duration_sec: Number(localStorage.getItem('AI_BRAIN_TOAST_DURATION_SEC') || 8),
        toast_pos: localStorage.getItem('AI_BRAIN_TOAST_POS') || 'bottom-left',
        templates: getTemplates(),
        push_stats: JSON.parse(localStorage.getItem('AI_BRAIN_PUSH_STATS') || '{"manual":0,"auto":0}'),
        sent_log: JSON.parse(localStorage.getItem('AI_BRAIN_SENT_LOG') || '[]').slice(0, 50),
        ...extraPatch
      };
      await fetch(`${SB_URL}/rest/v1/site_configs?on_conflict=key`, {
        method: 'POST',
        keepalive: true,
        headers: hdrs,
        body: JSON.stringify({ key: 'ai_brain_autopilot_config', value: payload, updated_at: nowIso })
      });
      try {
        sessionStorage.removeItem('AI_BRAIN_AUTOPILOT_CLOUD_V1');
        sessionStorage.removeItem('AI_BRAIN_AUTOPILOT_CLOUD_V2');
      } catch (_) {}
    } catch (_) {}
  }

  function hydrateAutopilotFromCloud(val) {
    if (!val || typeof val !== 'object') return;
    try {
      if (typeof val.auto_notif === 'boolean') localStorage.setItem('AI_BRAIN_AUTO_NOTIF', val.auto_notif ? 'true' : 'false');
      if (typeof val.auto_toast === 'boolean') localStorage.setItem('AI_BRAIN_AUTO_TOAST', val.auto_toast ? 'true' : 'false');
      if (typeof val.autopilot_active === 'boolean') localStorage.setItem('AI_BRAIN_AUTOPILOT_ACTIVE', val.autopilot_active ? 'true' : 'false');
      if (val.interval_hrs) localStorage.setItem('AI_BRAIN_PUSH_INTERVAL_HRS', String(val.interval_hrs));
      if (val.max_per_day) localStorage.setItem('AI_BRAIN_MAX_PER_DAY', String(val.max_per_day));
      if (val.no_repeat_days) localStorage.setItem('AI_BRAIN_NO_REPEAT_DAYS', String(val.no_repeat_days));
      if (val.toast_interval_sec) localStorage.setItem('AI_BRAIN_TOAST_INTERVAL_SEC', String(val.toast_interval_sec));
      if (val.toast_duration_sec) localStorage.setItem('AI_BRAIN_TOAST_DURATION_SEC', String(val.toast_duration_sec));
      if (val.toast_pos) localStorage.setItem('AI_BRAIN_TOAST_POS', String(val.toast_pos));
      if (val.templates && typeof val.templates === 'object') localStorage.setItem('AI_BRAIN_TEMPLATES', JSON.stringify(val.templates));
      if (val.push_stats && typeof val.push_stats === 'object') localStorage.setItem('AI_BRAIN_PUSH_STATS', JSON.stringify(val.push_stats));
      if (Array.isArray(val.sent_log)) localStorage.setItem('AI_BRAIN_SENT_LOG', JSON.stringify(val.sent_log));
    } catch (_) {}
  }

  function getTemplates() {
    try {
      return Object.assign({}, DEFAULT_TEMPLATES, JSON.parse(localStorage.getItem('AI_BRAIN_TEMPLATES') || '{}'));
    } catch (_) { return DEFAULT_TEMPLATES; }
  }

  async function fetchAllSupabaseRows(urlWithQuery, hdrs) {
    const out = [];
    const pageSize = 1000;
    for (let offset = 0; offset < 50000; offset += pageSize) {
      const sep = urlWithQuery.includes('?') ? '&' : '?';
      const res = await fetch(`${urlWithQuery}${sep}limit=${pageSize}&offset=${offset}`, { headers: hdrs }).catch(() => null);
      if (!res || !res.ok) break;
      const dateHdr = res.headers && res.headers.get('date');
      if (dateHdr) {
        const srvMs = new Date(dateHdr).getTime();
        if (!isNaN(srvMs)) serverClockOffsetMs = srvMs - Date.now();
      }
      const chunk = await res.json();
      if (!Array.isArray(chunk) || chunk.length === 0) break;
      out.push(...chunk);
      if (chunk.length < pageSize) break;
    }
    return out;
  }

  let lastFetchTs = 0;
  let totalSharesExactCount = 0;
  let totalShareLogsExactCount = 0;

  async function fetchExactCount(urlWithQuery, hdrs) {
    try {
      const res = await fetch(urlWithQuery, { method: 'HEAD', headers: { ...hdrs, 'Prefer': 'count=exact' } });
      const rng = res.headers.get('content-range') || '';
      if (rng.includes('/')) return parseInt(rng.split('/')[1], 10) || 0;
    } catch (_) {}
    return 0;
  }

  async function fetchAllData(forceFresh = false) {
    if (!forceFresh && lastFetchTs && (Date.now() - lastFetchTs < 60000) && allRows.length) {
      renderAll();
      return;
    }
    let token = SB_KEY;
    try {
      const sess = await window.supabase?.auth?.getSession?.();
      if (sess?.data?.session?.access_token) token = sess.data.session.access_token;
    } catch (_) {}
    const hdrs = { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + token };
    const [bData, pData, vData, wRes, sData, purData, rData, evData, profData, survData, bkRes, shRes, shCnt, shAllCnt, baseRes, liveCfgRes, rpcGuestRes, autoPilotCfgRes] = await Promise.all([
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/user_ai_brain?order=last_signal_at.desc`, hdrs),
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/page_visit_stats?order=visits.desc`, hdrs),
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/tube_video_stats?order=views.desc`, hdrs),
      fetch('/data/webinar-recordings.json').catch(() => null),
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/sakhi_user_insights?select=user_key,profile_id,mobile,user_name,primary_domain,last_query_topic,interaction_count,recommended_ebook,last_active_at,created_at&order=last_active_at.desc`, hdrs),
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/purchases?select=id,profile_id,book_id,amount,payment_status,purchase_date,created_at&order=purchase_date.desc`, hdrs),
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/reader_progress_stats?order=last_read_at.desc`, hdrs),
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/user_behavior_events?select=id,visitor_id,profile_id,user_mobile,user_name,event_type,target_id,target_title,category,duration_seconds,referrer_code,created_at&order=created_at.desc`, hdrs),
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/profiles?select=id,full_name,mobile,share_id,referral_code,interest,occupation,registration_source,created_at`, hdrs),
      fetchAllSupabaseRows(`${SB_URL}/rest/v1/surveys?select=id,profile_id,name,mobile,selected_categories,category_answers,created_at&order=created_at.desc`, hdrs),
      fetch('/data/books.json').catch(() => null),
      fetch(`${SB_URL}/rest/v1/share_logs?select=share_token,referral_code,event_type,asset_type,asset_id,asset_title,created_at&order=created_at.desc&limit=1000`, { headers: hdrs }).catch(() => null),
      fetchExactCount(`${SB_URL}/rest/v1/share_logs?event_type=eq.share&select=id`, hdrs),
      fetchExactCount(`${SB_URL}/rest/v1/share_logs?select=id`, hdrs),
      fetch('/data/brain-baseline-2026-12-07.json').catch(() => null),
      fetch(`${SB_URL}/rest/v1/site_configs?key=eq.ai_brain_live_config&select=value&limit=1`, { cache: 'no-store', headers: hdrs }).catch(() => null),
      fetch(`${SB_URL}/rest/v1/rpc/get_admin_guest_summary_by_share_id`, { method: 'POST', headers: { ...hdrs, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null),
      fetch(`${SB_URL}/rest/v1/site_configs?key=eq.ai_brain_autopilot_config&select=value&limit=1`, { cache: 'no-store', headers: hdrs }).catch(() => null)
    ]);
    try {
      if (liveCfgRes && liveCfgRes.ok) {
        const cfgRows = await liveCfgRes.json();
        lastCloudCfgSyncTs = Date.now();
        if (Array.isArray(cfgRows) && cfgRows[0] && cfgRows[0].value && typeof cfgRows[0].value.live_mode === 'boolean') {
          localStorage.setItem('AI_BRAIN_LIVE_MODE', cfgRows[0].value.live_mode ? 'true' : 'false');
          syncLiveModeButtons();
        }
      }
      if (autoPilotCfgRes && autoPilotCfgRes.ok) {
        const apRows = await autoPilotCfgRes.json();
        if (Array.isArray(apRows) && apRows[0] && apRows[0].value) {
          hydrateAutopilotFromCloud(apRows[0].value);
        }
      }
    } catch (_) {}
    try {
      const localSnap = JSON.parse(localStorage.getItem('AI_BRAIN_BASELINE_SNAPSHOT') || 'null');
      if (localSnap && localSnap.tables) baselineSnapshot = localSnap;
      else if (baseRes && baseRes.ok) baselineSnapshot = await baseRes.json();
    } catch (_) {}
    allRows = Array.isArray(bData) ? bData : [];
    topPages = Array.isArray(pData) ? pData : [];
    topVideos = Array.isArray(vData) ? vData : [];
    readerStats = Array.isArray(rData) ? rData : [];
    behaviorEvents = Array.isArray(evData) ? evData : [];
    const rawShareLogs = (shRes && shRes.ok) ? await shRes.json() : [];
    const validShareRows = Array.isArray(rawShareLogs) ? rawShareLogs : [];
    shareLogs = validShareRows.filter(s => s.event_type === 'share');
    shareClickLogs = validShareRows.filter(s => s.event_type === 'click');
    try {
      const rpcRows = (rpcGuestRes && rpcGuestRes.ok) ? await rpcGuestRes.json() : [];
      rpcGuestSummaryRows = Array.isArray(rpcRows) ? rpcRows : [];
    } catch (_) {
      rpcGuestSummaryRows = [];
    }
    totalSharesExactCount = shCnt || shareLogs.length;
    totalShareLogsExactCount = shAllCnt || totalSharesExactCount;
    lastFetchTs = Date.now();

    bookTitleMap = {};
    const autoSeedPool = [];
    if (bkRes && bkRes.ok) {
      try {
        const bkData = await bkRes.json();
        (bkData.books || []).forEach(b => {
          if (!b.id) return;
          const bTitle = b.shortTitle || b.name || b.heading || (b.seo && b.seo.title) || b.title || b.id;
          bookTitleMap[b.id] = bTitle;
          if (b.status !== 'inactive' && !b.isComingSoon && !b.is_coming_soon) {
            const bTxt = `${bTitle} ${b.category || ''}`;
            const bDom = /dairy|pashu|डेयरी|पशु/i.test(bTxt) ? 'dairy'
              : (/netsurf|biofit|जैविक/i.test(bTxt) ? 'netsurf'
              : (/business|income|कमाई|team|motiv|सफलता/i.test(bTxt) ? 'business'
              : (/health|sugar|joint|स्वास्थ्य|आयुर्वेद/i.test(bTxt) ? 'health' : 'agri')));
            autoSeedPool.push({
              id: 'bk_' + b.id,
              type: 'book_sell_toast',
              domain: bDom,
              enabled: true,
              title: bTitle,
              message: `${bTitle}${b.offerPrice ? ' (मात्र ₹' + b.offerPrice + ')' : ''} — अभी पढ़ें!`,
              image: b.cover || b.thumbnail || '',
              url: b.landingPage || `/ebooks/book-landing.html?id=${encodeURIComponent(b.id)}`
            });
          }
        });
      } catch (_) {}
    }

    if (wRes && wRes.ok) {
      const wData = await wRes.json();
      const vids = Array.isArray(wData) ? wData : (wData.videos || wData.recordings || []);
      vids.forEach(v => {
        const id = v.id || v.video_id;
        if (id) {
          const thumb = v.thumbnail || v.thumb || (v.youtube_id ? `https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg` : '');
          videoMetaMap[id] = { title: v.title || id, thumb };
          const vTxt = `${v.title || ''} ${v.category || ''} ${v.subject || ''}`;
          const vDom = /dairy|pashu|डेयरी|पशु/i.test(vTxt) ? 'dairy'
            : (/netsurf|biofit|जैविक/i.test(vTxt) ? 'netsurf'
            : (/motiv|प्रेरणा|सफलता|business|income|कमाई|लीडर/i.test(vTxt) ? 'business'
            : (/health|sugar|joint|स्वास्थ्य|आयुर्वेद/i.test(vTxt) ? 'health' : 'agri')));
          autoSeedPool.push({
            id: 'vid_' + id,
            type: 'video_toast',
            domain: vDom,
            enabled: true,
            title: v.title || id,
            message: `🎬 नया वीडियो देखें: ${v.title || id}`,
            image: thumb,
            url: `/tube.html?vid=${encodeURIComponent(id)}`
          });
        }
      });
    }
    try {
      const curPool = JSON.parse(localStorage.getItem('AI_BRAIN_TOAST_POOL') || '[]');
      if ((!Array.isArray(curPool) || curPool.length === 0) && autoSeedPool.length > 0) {
        localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(autoSeedPool));
      }
    } catch (_) {}

    sakhiMap = {};
    sakhiList = (Array.isArray(sData) ? sData : []).filter(s => s.user_key !== '__SAKHI_GLOBAL_CONFIG__');
    sakhiList.forEach(s => {
      const m = String(s.mobile || '').replace(/\D/g, '').slice(-10);
      if (m.length === 10) sakhiMap[m] = s;
      if (s.profile_id) sakhiMap[String(s.profile_id)] = s;
      if (s.user_key && !sakhiMap[s.user_key]) sakhiMap[s.user_key] = s;
    });

    const surveyMap = new Map();
    (Array.isArray(survData) ? survData : []).forEach(sv => {
      if (sv.profile_id) surveyMap.set(String(sv.profile_id), sv);
      const m = String(sv.mobile || '').replace(/\D/g, '').slice(-10);
      if (m.length === 10) surveyMap.set(m, sv);
    });

    allPurchases = (Array.isArray(purData) ? purData : []).filter(p => !p.payment_status || p.payment_status === 'success');
    purchaseMap = {};
    allPurchases.forEach(p => {
      const m = String(p.profile_id || p.mobile || '');
      if (!m) return;
      if (!purchaseMap[m]) purchaseMap[m] = [];
      purchaseMap[m].push(p.book_id || p.book_title || `₹${p.amount || 0}`);
    });

    const resolveDom = (pr, sRow, purs, uSurv, bRow) => {
      const purStr = (purs || []).join(',').toLowerCase();
      const survCats = uSurv && Array.isArray(uSurv.selected_categories) ? uSurv.selected_categories : [];
      const survAns = uSurv && uSurv.category_answers ? JSON.stringify(uSurv.category_answers).toLowerCase() : '';
      const pText = `${pr?.interest || ''} ${pr?.occupation || ''} ${pr?.registration_source || ''} ${sRow?.last_query_topic || ''} ${survAns} ${purStr}`.toLowerCase();
      const sDom = String(sRow?.primary_domain || '').toLowerCase();
      if (sDom === 'pashu' || sDom === 'dairy' || survCats.includes('cattlecare') || /पशु|डेयरी|दूध|गाय|bk016|dairy|pashu/.test(pText) || (bRow && Number(bRow.score_dairy || 0) > Number(bRow.score_agri || 0))) return 'dairy';
      if (sDom === 'netsurf' || survCats.includes('netsurf') || /netsurf|बायो|biofit|bk018|jaivik/.test(pText) || (bRow && Number(bRow.score_netsurf || 0) > Number(bRow.score_agri || 0))) return 'netsurf';
      if (sDom === 'health' || sDom === 'beauty' || survCats.includes('healthcare') || /स्वास्थ्य|आयुर्वेद|sugar|दर्द|health|diabetes|joint|liver/.test(pText) || (bRow && Number(bRow.score_health || 0) > Number(bRow.score_agri || 0))) return 'health';
      if (sDom === 'business' || /sub001|team|biz|कमाई|बिज़नेस/.test(pText) || (bRow && Number(bRow.score_business || 0) > Number(bRow.score_agri || 0))) return 'business';
      return 'agri';
    };

    profileMapById = {};
    profileMapByShareId = {};
    referralsByShareId = {};
    const byMob = new Map();
    allRows.forEach(r => {
      const m = String(r.mobile || r.user_key || '').replace(/\D/g, '').slice(-10);
      if (m.length === 10) {
        r.mobile = m;
        byMob.set(m, r);
      }
    });

    // Merge ALL profiles into allRows so historical users & purchases are included
    if (Array.isArray(profData)) {
      profData.forEach(pr => {
        if (pr.id) profileMapById[pr.id] = pr;
        if (pr.share_id) profileMapByShareId[String(pr.share_id).trim().toUpperCase()] = pr;
        if (pr.referral_code) {
          const refKey = String(pr.referral_code).trim().toUpperCase();
          if (/^AI[A-Z0-9]{4,10}$/i.test(refKey)) {
            if (!referralsByShareId[refKey]) referralsByShareId[refKey] = [];
            referralsByShareId[refKey].push(pr);
          }
        }
        const m = String(pr.mobile || '').replace(/\D/g, '').slice(-10);
        if (!m || m.length < 10) return;
        const purs = purchaseMap[pr.id] || purchaseMap[m] || [];
        if (purs.length && !purchaseMap[m]) purchaseMap[m] = purs;
        const sRow = sakhiMap[m] || sakhiMap[String(pr.id)];
        const uSurv = surveyMap.get(String(pr.id)) || surveyMap.get(m);
        const existing = byMob.get(m);
        if (existing) {
          if (pr.id && !existing.profile_id) existing.profile_id = pr.id;
          const infDom = resolveDom(pr, sRow, purs, uSurv, existing);
          if (!existing.primary_domain || existing.primary_domain === 'agri' || existing.primary_domain === 'cold_start' || existing.primary_domain === 'omni') {
            existing.primary_domain = infDom;
          }
          if (!existing.user_name || existing.user_name.startsWith('User ')) {
            existing.user_name = pr.full_name || existing.user_name;
          }
        } else {
          const hasSakhi = !!sRow;
          const nature = purs.length ? '💎 VIP Buyer' : (hasSakhi ? '💬 Sakhi Active' : '🌱 Explorer');
          const temp = purs.length ? 'hot' : (hasSakhi ? 'warm' : 'cold');
          const infDom = resolveDom(pr, sRow, purs, uSurv, null);
          const row = {
            user_key: m,
            profile_id: pr.id || null,
            mobile: m,
            user_name: pr.full_name || 'User ' + m,
            primary_domain: infDom,
            user_nature: nature,
            buyer_temperature: temp,
            signal_count: purs.length * 5 + (hasSakhi ? Number(sRow.interaction_count || 3) : 1),
            score_agri: infDom === 'agri' ? 5 : 1,
            score_dairy: infDom === 'dairy' ? 5 : 0,
            score_health: infDom === 'health' ? 5 : 0,
            score_netsurf: infDom === 'netsurf' ? 5 : 0,
            score_business: infDom === 'business' ? 5 : 0,
            last_signal_at: sRow?.last_active_at || pr.created_at
          };
          allRows.push(row);
          byMob.set(m, row);
        }
      });
    }

    // Also include Sakhi-only leads (registered or guest) into allRows if missing
    sakhiList.forEach(s => {
      const m = String(s.mobile || '').replace(/\D/g, '').slice(-10);
      if (m.length === 10 && !byMob.has(m)) {
        const infDom = resolveDom(null, s, purchaseMap[m] || [], surveyMap.get(m), null);
        const row = {
          user_key: m,
          mobile: m,
          user_name: s.user_name || 'सखी यूज़र',
          primary_domain: infDom,
          user_nature: '💬 Sakhi Active',
          buyer_temperature: 'warm',
          signal_count: Number(s.interaction_count || 1),
          score_agri: infDom === 'agri' ? 5 : 0,
          score_dairy: infDom === 'dairy' ? 5 : 0,
          score_health: infDom === 'health' ? 5 : 0,
          score_netsurf: infDom === 'netsurf' ? 5 : 0,
          score_business: infDom === 'business' ? 5 : 0,
          last_signal_at: s.last_active_at || s.created_at
        };
        allRows.push(row);
        byMob.set(m, row);
      }
    });

    // Enrich allPurchases with user_name, mobile, and book_title
    allPurchases.forEach(p => {
      const prof = p.profile_id ? profileMapById[p.profile_id] : null;
      if (prof) {
        if (!p.user_name) p.user_name = prof.full_name || '';
        if (!p.mobile) p.mobile = String(prof.mobile || '').replace(/\D/g, '').slice(-10);
      }
      if (p.book_id) {
        p.raw_book_id = p.book_id;
        p.book_title = formatBookNames(p.book_id);
      }
    });

    renderAll();
  }

  function getFiltered() {
    const days = document.getElementById('filter-days')?.value || 'all';
    const dom = document.getElementById('filter-domain')?.value || 'all';
    const temp = document.getElementById('filter-temp')?.value || 'all';
    const q = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
    const bounds = getDateRangeBounds(days);
    return allRows.filter(r => {
      if (!inDateRange(r.last_signal_at, bounds)) return false;
      if (dom !== 'all' && r.primary_domain !== dom) return false;
      if (temp !== 'all' && r.buyer_temperature !== temp) return false;
      if (q && !String(r.user_name || '').toLowerCase().includes(q) && !String(r.mobile || '').includes(q)) return false;
      return true;
    });
  }

  function getFilteredEvents() {
    const days = document.getElementById('filter-days')?.value || 'all';
    const dom = document.getElementById('filter-domain')?.value || 'all';
    const q = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
    const bounds = getDateRangeBounds(days);
    return behaviorEvents.filter(ev => {
      if (!inDateRange(ev.created_at, bounds)) return false;
      if (dom !== 'all' && getEvDomain(ev) !== dom) return false;
      const mob = getEvMobile(ev);
      if (q && !mob.includes(q) && !String(ev.user_name || '').toLowerCase().includes(q) && !String(ev.visitor_id || '').toLowerCase().includes(q) && !String(ev.target_title || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function getFilteredPurchases() {
    const days = document.getElementById('filter-days')?.value || 'all';
    const q = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
    const bounds = getDateRangeBounds(days);
    return allPurchases.filter(p => {
      if (!inDateRange(p.purchase_date || p.created_at, bounds)) return false;
      if (q && !String(p.book_id || '').toLowerCase().includes(q) && !String(p.book_title || '').toLowerCase().includes(q) && !String(p.user_name || '').toLowerCase().includes(q) && !String(p.mobile || '').includes(q)) return false;
      return true;
    });
  }

  function renderHeroGA(rows, evs, purs) {
    const el = document.getElementById('brain-hero-ga');
    let timeBanner = document.getElementById('brain-total-time-banner');
    if (!timeBanner && el && el.parentElement) {
      timeBanner = document.createElement('div');
      timeBanner.id = 'brain-total-time-banner';
      timeBanner.style.marginBottom = '16px';
      el.parentElement.insertBefore(timeBanner, el);
    }
    if (timeBanner) {
      if (currentTab !== 'overview') {
        timeBanner.style.display = 'none';
      } else {
        timeBanner.style.display = 'block';
        const totalPageSecs = topPages.reduce((s, p) => s + Number(p.total_duration_seconds || p.total_seconds || 0), 0);
        const totalTubeSecs = topVideos.reduce((s, v) => s + Number(v.total_watch_seconds || 0), 0);
        const totalAudioSecs = readerStats.reduce((s, r) => s + Number(r.audio_seconds || 0), 0);
        const totalBrainSecs = allRows.reduce((s, r) => s + Number(r.total_engagement_secs || 0), 0);
        // Use Math.max(totalPageSecs, totalBrainSecs) so 60s heartbeat never double-counts page & brain time
        const grandWebsiteSecs = Math.max(totalPageSecs, totalBrainSecs) + totalTubeSecs + totalAudioSecs;
        const startOfToday = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
        const todayWatchSecs = behaviorEvents
          .filter(e => e.created_at && new Date(e.created_at).getTime() >= startOfToday)
          .reduce((s, e) => s + Number(e.duration_seconds || 0), 0);
        const nowTickMs = Date.now() + serverClockOffsetMs;
        const liveNowCount = allRows.filter(r => r.last_signal_at && (nowTickMs - new Date(r.last_signal_at).getTime()) <= 180000).length;
        const liveEnabled = isLiveModeEnabled();
        syncLiveModeButtons();
        const totalHrs = grandWebsiteSecs / 3600;
        const pct1000 = Math.min(100, Math.round((totalHrs / 1000) * 1000) / 10);
        const reached = totalHrs >= 1000;
        const statusBadgeBg = !liveEnabled ? 'rgba(220,38,38,0.2)' : (liveNowCount > 0 ? 'rgba(16,185,129,0.2)' : 'rgba(234,179,8,0.18)');
        const statusBadgeColor = !liveEnabled ? '#f87171' : (liveNowCount > 0 ? '#34d399' : '#facc15');
        const statusBadgeBorder = !liveEnabled ? '#dc2626' : (liveNowCount > 0 ? '#10b981' : '#eab308');
        const statusBadgeText = !liveEnabled
          ? '⏹️ Live: OFF (घड़ी पॉज़ — 🟢 Live ON करने पर चलेगी)'
          : (liveNowCount > 0 ? `🟢 LIVE: ${liveNowCount} सक्रिय (+${liveNowCount}s/sec)` : '🟡 Live: ON • 0 सक्रिय (विज़िट पर ऑटो-टिक)');
        timeBanner.innerHTML = `
          <div style="background:linear-gradient(135deg,#090d16,#172554);border:1.5px solid ${reached ? '#10b981' : (liveEnabled ? '#3b82f6' : '#dc2626')};border-radius:16px;padding:16px;box-shadow:0 10px 28px rgba(0,0,0,0.4);">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:12px;">
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span style="font-size:0.78rem;color:#93c5fd;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;">🏆 संपूर्ण वेबसाइट कुल वॉच ऑवर (REAL WATCH HOURS KPI)</span>
                  <span style="font-size:0.72rem;font-weight:800;padding:3px 9px;border-radius:99px;background:${statusBadgeBg};color:${statusBadgeColor};border:1px solid ${statusBadgeBorder};">
                    ${statusBadgeText}
                  </span>
                </div>
                <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:6px 0;">
                  <span id="live-website-watch-clock" style="font-size:clamp(1.8rem,6vw,2.7rem);font-weight:900;color:${reached ? '#10b981' : '#fbbf24'};font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:1.5px;background:#020617;padding:4px 12px;border-radius:10px;border:1px solid #334155;">${formatHMS(grandWebsiteSecs)}</span>
                  <span id="live-website-watch-hrs" style="font-size:0.92rem;color:#cbd5e1;font-weight:700;">(${totalHrs.toFixed(2)} घंटे / 1,000+ घंटे लक्ष्य)</span>
                </div>
              </div>
              <div style="min-width:220px;flex:1;max-width:340px;">
                <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:800;margin-bottom:6px;">
                  <span style="color:#fde047;">🎯 1,000+ घंटे प्रमोशन लक्ष्य</span>
                  <span style="color:${reached ? '#10b981' : '#38bdf8'};">${reached ? '🎉 1,000+ घंटे पूरे! प्रमोशन करें!' : pct1000 + '% (' + Math.max(0, 1000 - totalHrs).toFixed(1) + 'h बाकी)'}</span>
                </div>
                <div style="height:12px;background:#020617;border-radius:99px;overflow:hidden;border:1px solid #334155;">
                  <div style="height:100%;width:${Math.max(2, pct1000)}%;background:linear-gradient(90deg,#3b82f6,#10b981);border-radius:99px;"></div>
                </div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;">
              <div style="background:rgba(15,23,42,0.85);border:1px solid #1e293b;border-radius:10px;padding:8px 10px;">
                <div style="font-size:0.72rem;color:#94a3b8;">🌐 वेबसाइट पेज समय</div>
                <div style="font-size:1.05rem;font-weight:800;color:#38bdf8;font-family:monospace;">${formatHMS(totalPageSecs)}</div>
              </div>
              <div style="background:rgba(15,23,42,0.85);border:1px solid #1e293b;border-radius:10px;padding:8px 10px;">
                <div style="font-size:0.72rem;color:#94a3b8;">📺 Tube वीडियो वॉच</div>
                <div style="font-size:1.05rem;font-weight:800;color:#f43f5e;font-family:monospace;">${formatHMS(totalTubeSecs)}</div>
              </div>
              <div style="background:rgba(15,23,42,0.85);border:1px solid #1e293b;border-radius:10px;padding:8px 10px;">
                <div style="font-size:0.72rem;color:#94a3b8;">📖 ऑडियो बुक समय</div>
                <div style="font-size:1.05rem;font-weight:800;color:#a855f7;font-family:monospace;">${formatHMS(totalAudioSecs)}</div>
              </div>
              <div style="background:rgba(15,23,42,0.85);border:1px solid #1e293b;border-radius:10px;padding:8px 10px;">
                <div style="font-size:0.72rem;color:#94a3b8;">📅 आज का समय (Today)</div>
                <div style="font-size:1.05rem;font-weight:800;color:#10b981;font-family:monospace;">${formatHMS(todayWatchSecs)}</div>
              </div>
            </div>
          </div>
        `;
        if (liveTickerHandle) { clearInterval(liveTickerHandle); liveTickerHandle = null; }
        if (liveEnabled && liveNowCount > 0) {
          let liveSecs = grandWebsiteSecs;
          liveTickerHandle = setInterval(() => {
            if (!isLiveModeEnabled()) {
              clearInterval(liveTickerHandle); liveTickerHandle = null;
              return;
            }
            const clkEl = document.getElementById('live-website-watch-clock');
            const hrsEl = document.getElementById('live-website-watch-hrs');
            if (!clkEl) {
              clearInterval(liveTickerHandle); liveTickerHandle = null;
              return;
            }
            liveSecs += liveNowCount;
            clkEl.textContent = formatHMS(liveSecs);
            if (hrsEl) hrsEl.textContent = `(${(liveSecs / 3600).toFixed(2)} घंटे / 1,000+ घंटे लक्ष्य)`;
          }, 1000);
        }
        ensureLiveAutoRefresh();
      }
    }
    if (!el) return;
    if (currentTab !== 'overview') { el.style.display = 'none'; return; }
    el.style.display = 'grid';

    const activeUsers = rows.filter(r => r.mobile && String(r.mobile).length >= 10).length;
    const totalEvents = evs.length;
    const totalBooks = purs.length;
    const totalRev = purs.reduce((s, p) => s + Number(p.amount || 0), 0);
    const sakhiCount = sakhiList.length || Object.keys(sakhiMap).length;

    const curDays = [];
    const prevDays = [];
    for (let i = 6; i >= 0; i--) {
      const s = new Date(); s.setHours(0,0,0,0); s.setDate(s.getDate() - i);
      const e = new Date(s); e.setDate(e.getDate() + 1);
      const ps = new Date(s); ps.setDate(ps.getDate() - 7);
      const pe = new Date(e); pe.setDate(pe.getDate() - 7);
      let cVal = 0, pVal = 0;
      if (heroMetric === 'events') {
        cVal = evs.filter(x => x.created_at && new Date(x.created_at) >= s && new Date(x.created_at) < e).length;
        pVal = behaviorEvents.filter(x => x.created_at && new Date(x.created_at) >= ps && new Date(x.created_at) < pe).length;
      } else if (heroMetric === 'users') {
        cVal = rows.filter(x => x.last_signal_at && new Date(x.last_signal_at) >= s && new Date(x.last_signal_at) < e).length;
        pVal = allRows.filter(x => x.last_signal_at && new Date(x.last_signal_at) >= ps && new Date(x.last_signal_at) < pe).length;
      } else if (heroMetric === 'books') {
        cVal = purs.filter(x => x.created_at && new Date(x.created_at) >= s && new Date(x.created_at) < e).length;
        pVal = allPurchases.filter(x => x.created_at && new Date(x.created_at) >= ps && new Date(x.created_at) < pe).length;
      } else {
        cVal = evs.filter(x => (x.event_type === 'sakhi_ask' || x.event_type === 'video_view') && x.created_at && new Date(x.created_at) >= s && new Date(x.created_at) < e).length;
        pVal = behaviorEvents.filter(x => (x.event_type === 'sakhi_ask' || x.event_type === 'video_view') && x.created_at && new Date(x.created_at) >= ps && new Date(x.created_at) < pe).length;
      }
      curDays.push({ label: `${s.getDate()}/${s.getMonth()+1}`, val: cVal });
      prevDays.push({ val: pVal });
    }
    const maxV = Math.max(1, ...curDays.map(d => d.val), ...prevDays.map(d => d.val));
    const curPts = curDays.map((d, i) => `${25 + i * 72},${105 - Math.round((d.val / maxV) * 85)}`).join(' ');
    const prevPts = prevDays.map((d, i) => `${25 + i * 72},${105 - Math.round((d.val / maxV) * 85)}`).join(' ');

    const nowMs = Date.now();
    const startTodayMs = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
    const activeWindowRows = allRows.filter(r => {
      if (!r.last_signal_at) return false;
      const t = new Date(r.last_signal_at).getTime();
      if (activeWindow === '30m') return (nowMs - t) <= 1800000;
      if (activeWindow === 'today') return t >= startTodayMs;
      if (activeWindow === '7') return (nowMs - t) <= 7 * 86400000;
      return true;
    });

    el.innerHTML = `
      <div class="chart-card" style="margin:0;">
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px;">
          <div onclick="window.AIBrainAdmin.setHeroMetric('events')" style="cursor:pointer;padding:10px;border-radius:10px;background:${heroMetric==='events'?'#1e3a8a':'#0f172a'};border:1px solid ${heroMetric==='events'?'#3b82f6':'#334155'};">
            <div style="font-size:0.75rem;color:#94a3b8;">Event count</div>
            <div style="font-size:1.45rem;font-weight:900;color:#fff;">${totalEvents}</div>
          </div>
          <div onclick="window.AIBrainAdmin.setHeroMetric('users')" style="cursor:pointer;padding:10px;border-radius:10px;background:${heroMetric==='users'?'#1e3a8a':'#0f172a'};border:1px solid ${heroMetric==='users'?'#3b82f6':'#334155'};">
            <div style="font-size:0.75rem;color:#94a3b8;">Active users</div>
            <div style="font-size:1.45rem;font-weight:900;color:#10b981;">${activeUsers}</div>
          </div>
          <div onclick="window.AIBrainAdmin.setHeroMetric('books')" style="cursor:pointer;padding:10px;border-radius:10px;background:${heroMetric==='books'?'#1e3a8a':'#0f172a'};border:1px solid ${heroMetric==='books'?'#3b82f6':'#334155'};">
            <div style="font-size:0.75rem;color:#94a3b8;">Books Sold</div>
            <div style="font-size:1.45rem;font-weight:900;color:#fbbf24;">${totalBooks} <span style="font-size:0.75rem;color:#10b981;">(₹${totalRev})</span></div>
          </div>
          <div onclick="window.AIBrainAdmin.setHeroMetric('sakhi')" style="cursor:pointer;padding:10px;border-radius:10px;background:${heroMetric==='sakhi'?'#1e3a8a':'#0f172a'};border:1px solid ${heroMetric==='sakhi'?'#3b82f6':'#334155'};">
            <div style="font-size:0.75rem;color:#94a3b8;">Sakhi AI Users</div>
            <div style="font-size:1.45rem;font-weight:900;color:#a855f7;">${sakhiCount}</div>
          </div>
        </div>
        <svg viewBox="0 0 490 130" style="width:100%;height:145px;">
          <polyline fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="4,4" points="${prevPts}"/>
          <polyline fill="none" stroke="#3b82f6" stroke-width="3" points="${curPts}"/>
          ${curDays.map((d, i) => `<circle cx="${25 + i * 72}" cy="${105 - Math.round((d.val / maxV) * 85)}" r="4" fill="#3b82f6"/><text x="${14 + i * 72}" y="124" fill="#94a3b8" font-size="10">${d.label}</text><text x="${20 + i * 72}" y="${95 - Math.round((d.val / maxV) * 85)}" fill="#e2e8f0" font-size="9">${d.val}</text>`).join('')}
        </svg>
        <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:#94a3b8;margin-top:4px;flex-wrap:wrap;gap:6px;">
          <span>━ नीली लाइन: अभी (${heroMetric==='events'?'कुल इवेंट्स':heroMetric==='users'?'सक्रिय यूज़र':heroMetric==='books'?'बिकी ई-बुक':'सखी AI यूज़र'}) &nbsp;|&nbsp; ┅ डॉटेड: पिछला समय</span>
          <span>Live Filtered</span>
        </div>
      </div>
      <div class="chart-card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="font-size:0.74rem;color:#94a3b8;font-weight:800;letter-spacing:0.5px;">${activeWindow==='30m'?'ACTIVE USERS IN LAST 30 MINUTES':(activeWindow==='today'?'ACTIVE USERS TODAY':(activeWindow==='7'?'ACTIVE USERS (7 DAYS)':'ACTIVE USERS (ALL TIME)'))}</div>
            <select onchange="window.AIBrainAdmin.setActiveWindow(this.value)" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 8px;font-size:0.75rem;">
              <option value="today" ${activeWindow==='today'?'selected':''}>📅 Today (आज)</option>
              <option value="30m" ${activeWindow==='30m'?'selected':''}>⏱️ Last 30 Min</option>
              <option value="7" ${activeWindow==='7'?'selected':''}>📅 Last 7 Days</option>
              <option value="all" ${activeWindow==='all'?'selected':''}>🌐 All Time</option>
            </select>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin:4px 0 6px;">
            <div style="font-size:2.2rem;font-weight:900;color:#10b981;">${activeWindowRows.length}</div>
            <div style="font-size:0.78rem;color:#fbbf24;font-weight:700;">⏱️ कुल (${activeWindow}): ${formatHMS(activeWindowRows.reduce((acc, r) => acc + getUserTimingInfo(r, activeWindow).durSecs, 0))}</div>
          </div>
          ${(() => {
            const countBucketUsers = (bStart, bEnd) => {
              const uSet = new Set();
              allRows.forEach(r => {
                const t = r.last_signal_at ? new Date(r.last_signal_at).getTime() : 0;
                if (t >= bStart && t < bEnd) uSet.add(String(r.mobile || r.user_key || r.profile_id || 'u'));
              });
              behaviorEvents.forEach(e => {
                const t = e.created_at ? new Date(e.created_at).getTime() : 0;
                if (t >= bStart && t < bEnd) uSet.add(String(getEvMobile(e) || e.visitor_id || e.profile_id || e.id));
              });
              return uSet.size;
            };
            const buckets = [];
            if (activeWindow === '30m') {
              for (let i = 29; i >= 0; i--) {
                const bEnd = nowMs - i * 60000;
                const bStart = bEnd - 60000;
                buckets.push({ label: formatClockTime(bEnd), val: countBucketUsers(bStart, bEnd) });
              }
            } else if (activeWindow === 'today') {
              const curHr = new Date().getHours();
              for (let h = 0; h <= curHr; h++) {
                const hStart = startTodayMs + h * 3600000;
                const hEnd = hStart + 3600000;
                buckets.push({ label: `${String(h).padStart(2, '0')}:00`, val: countBucketUsers(hStart, hEnd) });
              }
            } else if (activeWindow === '7') {
              for (let d = 6; d >= 0; d--) {
                const ds = new Date(); ds.setHours(0, 0, 0, 0); ds.setDate(ds.getDate() - d);
                const de = ds.getTime() + 86400000;
                buckets.push({ label: `${ds.getDate()}/${ds.getMonth()+1}`, val: countBucketUsers(ds.getTime(), de) });
              }
            } else {
              for (let m = 11; m >= 0; m--) {
                const ms = new Date(); ms.setHours(0,0,0,0); ms.setDate(1); ms.setMonth(ms.getMonth() - m);
                const me = new Date(ms); me.setMonth(me.getMonth() + 1);
                buckets.push({ label: `${ms.getMonth()+1}/${String(ms.getFullYear()).slice(-2)}`, val: countBucketUsers(ms.getTime(), me.getTime()) });
              }
            }
            const maxB = Math.max(1, ...buckets.map(b => b.val));
            const subLbl = activeWindow === '30m' ? 'ACTIVE USERS PER MINUTE' : (activeWindow === 'today' ? 'ACTIVE USERS PER HOUR (आज)' : (activeWindow === '7' ? 'ACTIVE USERS PER DAY' : 'ACTIVE USERS TIMELINE'));
            return `<div style="margin-bottom:8px;">
              <div style="font-size:0.68rem;color:#94a3b8;font-weight:700;margin-bottom:4px;letter-spacing:0.4px;">${subLbl}</div>
              <div style="display:flex;align-items:flex-end;gap:2px;height:46px;padding-bottom:2px;border-bottom:1px solid #334155;">
                ${buckets.map(b => {
                  const pct = b.val > 0 ? Math.max(18, Math.round((b.val / maxB) * 100)) : 8;
                  const bg = b.val > 0 ? '#2563eb' : '#1e293b';
                  return `<div title="${escapeHtml(b.label)} — ${b.val} active" style="flex:1;height:${pct}%;background:${bg};border-radius:2px 2px 0 0;min-width:3px;transition:height 0.25s;"></div>`;
                }).join('')}
              </div>
              <div style="display:flex;justify-content:space-between;font-size:0.65rem;color:#64748b;margin-top:2px;">
                <span>${buckets[0]?.label || ''}</span>
                <span>${buckets[buckets.length - 1]?.label || ''}</span>
              </div>
            </div>`;
          })()}
        </div>
        <div style="max-height:155px;overflow-y:auto;padding-top:4px;font-size:0.78rem;">
          ${activeWindowRows.map(r => {
            const tm = getUserTimingInfo(r, activeWindow);
            return `<div style="padding:5px 0;border-bottom:1px solid rgba(51,65,85,0.45);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <a href="${getUserDetailHref(r)}" target="_blank" style="color:#38bdf8;text-decoration:none;font-weight:700;">${escapeHtml(r.user_name || r.mobile || 'Guest')} ↗</a>
                <span style="color:#94a3b8;">${escapeHtml(r.primary_domain || '—')}</span>
              </div>
              <div style="color:#cbd5e1;font-size:0.72rem;margin-top:2px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                <span>🕒 आया: <strong>${tm.arrivedStr}</strong></span>
                <span>• रहा: <strong>${tm.stayedUntilStr}</strong></span>
                <span style="color:#10b981;font-weight:800;">⏱️ ${tm.durHMS}</span>
                ${tm.lastPageShort ? `<span style="background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.35);color:#7dd3fc;padding:1px 6px;border-radius:99px;font-weight:700;">📄 ${escapeHtml(tm.lastPageShort)}</span>` : ''}
              </div>
            </div>`;
          }).join('') || '<div style="color:#64748b;">इस समय कोई लाइव यूज़र नहीं</div>'}
        </div>
      </div>
    `;
  }

  function renderCharts(rows, evs, purs) {
    const el = document.getElementById('brain-charts');
    if (!el) return;
    if (currentTab !== 'overview') { el.style.display = 'none'; return; }
    el.style.display = 'grid';

    // 1. Subjects (clickable counts)
    const domCounts = { agri: 0, dairy: 0, health: 0, netsurf: 0, business: 0 };
    rows.forEach(r => { if (domCounts[r.primary_domain] !== undefined) domCounts[r.primary_domain]++; });
    const maxDom = Math.max(1, ...Object.values(domCounts));
    const domLabels = { agri: '🌾 कृषि', dairy: '🐄 डेयरी', health: '🩺 स्वास्थ्य', netsurf: '🌿 नेटसर्फ', business: '💼 बिज़नेस' };
    const domHtml = Object.keys(domCounts).map(k => `<div class="bar-row"><span class="bar-label">${domLabels[k]}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(domCounts[k]*100/maxDom)}%;background:#10b981;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('domain','${k}','${domLabels[k]}')" class="btn-sm btn-reset" style="min-width:45px;justify-content:center;">${domCounts[k]}</button></div>`).join('');

    // 2. Page Visits (clean names + Guest count + Top 10 / All filter)
    const guestEvents = evs.filter(e => isGuestEv(e)).length;
    const maxPageV = Math.max(1, ...topPages.map(p => Number(p.visits || 0)));
    const pageSlice = pagesShowAll ? topPages : topPages.slice(0, 10);
    const pageHtml = `<div style="${pagesShowAll ? 'max-height:320px;overflow-y:auto;padding-right:4px;' : ''}">` +
      pageSlice.map(p => `<div class="bar-row"><span class="bar-label" title="${escapeHtml(p.page_key)}">${escapeHtml(cleanPageName(p.page_key))}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(Number(p.visits||0)*100/maxPageV)}%;background:#38bdf8;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('page','${escapeHtml(p.page_key)}','${escapeHtml(cleanPageName(p.page_key))}')" class="btn-sm btn-reset" style="min-width:48px;justify-content:center;">${p.visits||0}</button></div>`).join('') +
      `</div>`;

    // 3. AarogyamTube Videos (Views + Unique Users + Top 10 / All filter)
    const vidUserMap = {};
    evs.filter(e => e.event_type === 'video_view' && e.target_id).forEach(e => {
      const uid = getEvMobile(e) || e.visitor_id || e.profile_id;
      if (!uid) return;
      if (!vidUserMap[e.target_id]) vidUserMap[e.target_id] = new Set();
      vidUserMap[e.target_id].add(uid);
    });
    const maxVidV = Math.max(1, ...topVideos.map(v => Number(v.views || 0)));
    const vidSlice = videosShowAll ? topVideos : topVideos.slice(0, 10);
    const vidHtml = `<div style="${videosShowAll ? 'max-height:320px;overflow-y:auto;padding-right:4px;' : ''}">` +
      vidSlice.map(v => {
        const meta = videoMetaMap[v.video_id] || {};
        const title = meta.title || v.video_id;
        const uCount = vidUserMap[v.video_id] ? vidUserMap[v.video_id].size : 0;
        return `<div class="bar-row"><span class="bar-label" title="${escapeHtml(title)}">${escapeHtml(title)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(Number(v.views||0)*100/maxVidV)}%;background:#f43f5e;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('video','${escapeHtml(v.video_id)}','${escapeHtml(title)}')" class="btn-sm btn-reset" title="Unique Users / Total Views">${uCount}u / ${v.views||0}v</button></div>`;
      }).join('') +
      `</div>`;

    // 4. Book Sales & Demo Reads (Real Hindi Book Titles + Top 10 / All)
    const bookCounts = {};
    purs.forEach(p => { const b = formatBookNames(p.raw_book_id || p.book_id) || p.book_title || 'अन्य ई-बुक'; bookCounts[b] = (bookCounts[b] || 0) + 1; });
    const allBooksList = Object.entries(bookCounts).sort((a, b) => b[1] - a[1]);
    const topBooksList = booksShowAll ? allBooksList : allBooksList.slice(0, 10);
    const maxBookC = Math.max(1, ...allBooksList.map(x => x[1]));
    const bookHtml = `<div style="${booksShowAll ? 'max-height:320px;overflow-y:auto;padding-right:4px;' : ''}">` +
      (topBooksList.map(([title, cnt]) => `<div class="bar-row"><span class="bar-label" title="${escapeHtml(title)}">${escapeHtml(title)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(cnt*100/maxBookC)}%;background:#fbbf24;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('book',${escapeHtml(JSON.stringify(title))},${escapeHtml(JSON.stringify(title))})" class="btn-sm btn-reset">${cnt}</button></div>`).join('') || '<div style="color:#64748b;font-size:0.82rem;">कोई डेटा नहीं</div>') +
      `</div>`;

    // 5. Sakhi AI Topics (Real Unique User Count + Clickable + Top 10 / All)
    const sakhiTopics = {};
    (sakhiList.length ? sakhiList : Object.values(sakhiMap)).forEach(s => {
      const t = s.last_query_topic || s.primary_domain || 'सामान्य';
      sakhiTopics[t] = (sakhiTopics[t] || 0) + 1;
    });
    const allSakhiList = Object.entries(sakhiTopics).sort((a, b) => b[1] - a[1]);
    const topSakhiList = sakhiShowAll ? allSakhiList : allSakhiList.slice(0, 10);
    const maxSakhiC = Math.max(1, ...allSakhiList.map(x => x[1]));
    const sakhiHtml = `<div style="${sakhiShowAll ? 'max-height:320px;overflow-y:auto;padding-right:4px;' : ''}">` +
      (topSakhiList.map(([topic, cnt]) => `<div class="bar-row"><span class="bar-label" title="${escapeHtml(topic)}">${escapeHtml(topic)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(cnt*100/maxSakhiC)}%;background:#a855f7;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('sakhi',${escapeHtml(JSON.stringify(topic))},${escapeHtml(JSON.stringify('💬 सखी सवाल: ' + topic))})" class="btn-sm btn-reset" title="क्लिक करके देखें किसने पूछा">${cnt} 👤</button></div>`).join('') || '<div style="color:#64748b;font-size:0.82rem;">कोई डेटा नहीं</div>') +
      `</div>`;

    // 6. Toast, Video Toast & Notification Events
    const evTypes = [
      { key: 'toast_click', label: '🔔 Social Toast', color: '#f59e0b' },
      { key: 'video_toast', label: '🎬 Video Toast', color: '#ec4899' },
      { key: 'notification_click', label: '📩 Notifications', color: '#06b6d4' },
      { key: 'promo_share', label: '📲 Promo Share', color: '#22c55e' },
      { key: 'book_read', label: '📖 Book/Demo Read', color: '#8b5cf6' }
    ];
    const totalShares = totalSharesExactCount || shareLogs.filter(s => s.event_type === 'share').length;
    const getEvCnt = (k) => {
      if (k === 'video_toast') {
        return evs.filter(e => e.event_type === 'video_toast' || (e.event_type === 'toast_click' && String(e.target_id || '').includes('video_toast'))).length;
      }
      if (k === 'toast_click') {
        const evCnt = evs.filter(e => e.event_type === 'toast_click' && !String(e.target_id || '').includes('video_toast')).length;
        const brainToastCnt = allRows.filter(r => r.last_toast_clicked).length;
        return Math.max(evCnt, brainToastCnt);
      }
      if (k === 'notification_click') {
        return evs.filter(e => e.event_type === 'notification_click' || e.event_type === 'notification_view').length;
      }
      if (k === 'promo_share') {
        const evShare = evs.filter(e => e.event_type === 'promo_share' || e.event_type === 'outreach_sent' || e.event_type === 'page_share').length;
        return evShare + totalShares;
      }
      const base = evs.filter(e => e.event_type === k).length;
      if (k === 'book_read') return base + readerStats.length;
      return base;
    };
    const maxEvC = Math.max(1, ...evTypes.map(t => getEvCnt(t.key)));
    const toastHtml = evTypes.map(t => {
      const cnt = getEvCnt(t.key);
      return `<div class="bar-row"><span class="bar-label">${t.label}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(cnt*100/maxEvC)}%;background:${t.color};"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('event','${t.key}','${t.label}')" class="btn-sm btn-reset">${cnt}</button></div>`;
    }).join('');

    // 7. Guests & Conversions by Share ID
    const shareGuestList = computeGuestsByShareId(evs);
    const shareGuestSlice = shareGuestsShowAll ? shareGuestList : shareGuestList.slice(0, 10);
    const maxShareG = Math.max(1, ...shareGuestList.map(x => x.guestCount + x.clicks));
    const shareGuestHtml = `<div style="${shareGuestsShowAll ? 'max-height:320px;overflow-y:auto;padding-right:4px;' : ''}">` +
      (shareGuestSlice.map(s => {
        const label = s.partnerName ? `${s.partnerName} (${s.shareId})` : s.shareId;
        const totalG = Math.max(s.guestCount, s.clicks);
        return `<div class="bar-row"><span class="bar-label" title="${escapeHtml(label)}">${escapeHtml(label)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round((s.guestCount + s.clicks)*100/maxShareG)}%;background:#14b8a6;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('share_guest','${escapeHtml(s.shareId)}','${escapeHtml('🤝 Share ID: ' + label)}')" class="btn-sm btn-reset" title="Unique Guest / Link Clicks / Registered">${totalG}g • ${s.convertedCount}✅</button></div>`;
      }).join('') || '<div style="color:#64748b;font-size:0.82rem;">अभी कोई रेफरल गेस्ट डेटा नहीं</div>') +
      `</div>`;

    el.innerHTML = `
      <div class="chart-card"><div class="chart-title"><span>🎯 विषय अनुसार यूज़र (Subjects)</span><button type="button" class="btn-sm btn-reset" onclick="window.AIBrainAdmin.switchTab('action', document.querySelectorAll('.brain-tab')[3])">View More →</button></div>${domHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>🌐 पेज विज़िट्स <button type="button" onclick="window.AIBrainAdmin.openDrilldown('guest','all','👤 Guest Visitors')" class="btn-sm btn-reset" style="font-size:0.72rem;padding:2px 8px;margin-left:4px;">👤 Guest: ${guestEvents}</button></span><span style="display:flex;gap:6px;"><select onchange="window.AIBrainAdmin.setPagesMode(this.value)" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;font-size:0.75rem;"><option value="top10" ${!pagesShowAll?'selected':''}>Top 10</option><option value="all" ${pagesShowAll?'selected':''}>All (${topPages.length})</option></select><button type="button" class="btn-sm btn-reset" onclick="window.AIBrainAdmin.switchTab('alldata', document.querySelectorAll('.brain-tab')[1])">View More →</button></span></div>${pageHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>📺 AarogyamTube (Users / Views)</span><span style="display:flex;gap:6px;"><select onchange="window.AIBrainAdmin.setVideosMode(this.value)" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;font-size:0.75rem;"><option value="top10" ${!videosShowAll?'selected':''}>Top 10</option><option value="all" ${videosShowAll?'selected':''}>All (${topVideos.length})</option></select><a href="/admin/tube-studio.html" class="btn-sm btn-reset">View More →</a></span></div>${vidHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>📚 बुक बिक्री (${purs.length})</span><span style="display:flex;gap:6px;"><select onchange="window.AIBrainAdmin.setBooksMode(this.value)" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;font-size:0.75rem;"><option value="top10" ${!booksShowAll?'selected':''}>Top 10</option><option value="all" ${booksShowAll?'selected':''}>All (${allBooksList.length})</option></select><a href="/admin/purchases.html" class="btn-sm btn-reset">View More →</a></span></div>${bookHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>💬 सखी AI विषय (${sakhiList.length})</span><span style="display:flex;gap:6px;"><select onchange="window.AIBrainAdmin.setSakhiMode(this.value)" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;font-size:0.75rem;"><option value="top10" ${!sakhiShowAll?'selected':''}>Top 10</option><option value="all" ${sakhiShowAll?'selected':''}>All (${allSakhiList.length})</option></select><a href="/admin/sakhi-ai-hub.html" class="btn-sm btn-reset">View More →</a></span></div>${sakhiHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>🔔 Toast, Notification &amp; Read</span><button type="button" class="btn-sm btn-reset" onclick="window.AIBrainAdmin.switchTab('activity', document.querySelectorAll('.brain-tab')[2])">View More →</button></div>${toastHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>🤝 Guests by Share ID (${shareGuestList.length})</span><span style="display:flex;gap:6px;"><select onchange="window.AIBrainAdmin.setShareGuestsMode(this.value)" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;font-size:0.75rem;"><option value="top10" ${!shareGuestsShowAll?'selected':''}>Top 10</option><option value="all" ${shareGuestsShowAll?'selected':''}>All (${shareGuestList.length})</option></select><button type="button" class="btn-sm btn-reset" onclick="window.AIBrainAdmin.switchTab('alldata', document.querySelectorAll('.brain-tab')[1])">View More →</button></span></div>${shareGuestHtml}</div>
    `;
  }

  function computeGuestsByShareId(evs) {
    const daysVal = document.getElementById('filter-days')?.value || 'all';
    if (daysVal === 'all' && Array.isArray(rpcGuestSummaryRows) && rpcGuestSummaryRows.length > 0) {
      return rpcGuestSummaryRows.map(r => ({
        shareId: String(r.share_id || '').toUpperCase(),
        partnerName: r.partner_name || '',
        partnerMobile: r.partner_mobile || '',
        guestCount: Number(r.unique_guests || 0),
        guestPageViews: Number(r.guest_page_views || 0),
        tubeViews: Number(r.guest_video_views || 0),
        clicks: Number(r.link_clicks || 0),
        convertedCount: Number(r.registered_count || 0)
      }));
    }

    const map = {};
    const ensure = (sid) => {
      const k = String(sid || '').trim().toUpperCase();
      if (!k || !/^AI[A-Z0-9]{4,10}$/i.test(k)) return null;
      if (!map[k]) {
        const prof = profileMapByShareId[k];
        map[k] = {
          shareId: k,
          partnerName: prof ? (prof.full_name || '') : '',
          partnerMobile: prof ? (prof.mobile || '') : '',
          visitors: new Set(),
          guestEvents: 0,
          tubeViews: 0,
          clicks: 0,
          convertedCount: (referralsByShareId[k] || []).length
        };
      }
      return map[k];
    };

    (evs || []).forEach(e => {
      if (!e.referrer_code) return;
      const entry = ensure(e.referrer_code);
      if (!entry) return;
      if (isGuestEv(e)) {
        entry.guestEvents += 1;
        entry.visitors.add(String(e.visitor_id || e.id));
      }
      if (e.event_type === 'video_view') {
        entry.tubeViews += 1;
      }
    });

    const now = Date.now();
    const startTodayMs = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
    (shareClickLogs || []).forEach(s => {
      if (daysVal !== 'all' && s.created_at) {
        const t = new Date(s.created_at).getTime();
        if (daysVal === 'today' && t < startTodayMs) return;
        if (daysVal === 'yesterday' && (t < startTodayMs - 86400000 || t >= startTodayMs)) return;
        const dNum = Number(daysVal);
        if (!isNaN(dNum) && t < now - dNum * 86400000) return;
      }
      const entry = ensure(s.share_token || s.referral_code);
      if (entry) entry.clicks += 1;
    });

    Object.keys(referralsByShareId).forEach(k => {
      if (k !== 'AI000004' && (referralsByShareId[k] || []).length > 0) ensure(k);
    });

    return Object.values(map)
      .map(x => ({ ...x, guestCount: x.visitors.size }))
      .filter(x => x.guestCount > 0 || x.clicks > 0 || x.convertedCount > 0)
      .sort((a, b) => (b.guestCount + b.clicks + b.convertedCount * 2) - (a.guestCount + a.clicks + a.convertedCount * 2));
  }

  function renderTable(rows) {
    const wrap = document.getElementById('brain-main-content');
    const pag = document.getElementById('brain-pagination');
    if (!wrap) return;
    if (pag) pag.innerHTML = '';

    if (currentTab === 'overview') {
      // Fall through to render the Known User List at the bottom of Overview too
    }

    if (currentTab === 'alldata') {
      const sgList = computeGuestsByShareId(getFilteredEvents());
      wrap.innerHTML = `<div style="padding:18px;display:grid;gap:20px;">
        <div>
          <h3 style="margin:0 0 10px;color:#14b8a6;">🤝 Share ID अनुसार Guest व कन्वर्ज़न ट्रैकिंग (${sgList.length})</h3>
          <div style="max-height:300px;overflow:auto;border:1px solid #334155;border-radius:10px;">
            <table><thead><tr><th>Share ID</th><th>पार्टनर नाम / मोबाइल</th><th>Unique Guests</th><th>लिंक क्लिक</th><th>Tube व्यूज़</th><th>रजिस्टर्ड यूज़र</th><th>एक्शन</th></tr></thead>
            <tbody>${sgList.map(s => `<tr>
              <td><strong style="color:#14b8a6;">${escapeHtml(s.shareId)}</strong></td>
              <td>${escapeHtml(s.partnerName || '—')}${s.partnerMobile ? `<br><span style="color:#94a3b8;font-size:0.75rem;">${escapeHtml(s.partnerMobile)}</span>` : ''}</td>
              <td><strong>${s.guestCount}</strong></td>
              <td>${s.clicks}</td>
              <td>${s.tubeViews}</td>
              <td><span class="badge" style="background:#065f46;color:#6ee7b7;">${s.convertedCount} ✅</span></td>
              <td><button type="button" class="btn-sm btn-reset" onclick="window.AIBrainAdmin.openDrilldown('share_guest','${escapeHtml(s.shareId)}','${escapeHtml('🤝 Share ID: ' + s.shareId)}')">विवरण देखें</button></td>
            </tr>`).join('') || '<tr><td colspan="7">कोई डेटा नहीं</td></tr>'}</tbody></table>
          </div>
        </div>
        <div>
          <h3 style="margin:0 0 10px;color:#38bdf8;">🌐 सभी पेज विज़िट्स (${topPages.length})</h3>
          <div style="max-height:280px;overflow:auto;border:1px solid #334155;border-radius:10px;">
            <table><thead><tr><th>पेज</th><th>विज़िट्स</th><th>कुल समय (HH:MM:SS)</th></tr></thead>
            <tbody>${topPages.map(p => `<tr><td>${escapeHtml(cleanPageName(p.page_key))}</td><td><strong>${p.visits || 0}</strong></td><td>${formatHMS(p.total_duration_seconds || p.total_seconds || 0)}</td></tr>`).join('') || '<tr><td colspan="3">कोई डेटा नहीं</td></tr>'}</tbody></table>
          </div>
        </div>
        <div>
          <h3 style="margin:0 0 10px;color:#f43f5e;">📺 सभी AarogyamTube वीडियो (${topVideos.length})</h3>
          <div style="max-height:280px;overflow:auto;border:1px solid #334155;border-radius:10px;">
            <table><thead><tr><th>वीडियो</th><th>व्यूज़</th><th>लाइक्स</th></tr></thead>
            <tbody>${topVideos.map(v => `<tr><td><a href="/admin/tube-studio.html" style="color:#f43f5e;text-decoration:none;">${escapeHtml((videoMetaMap[v.video_id]||{}).title || v.video_id)} ↗</a></td><td><strong>${v.views || 0}</strong></td><td>${v.likes || 0}</td></tr>`).join('') || '<tr><td colspan="3">कोई डेटा नहीं</td></tr>'}</tbody></table>
          </div>
        </div>
        <div>
          <h3 style="margin:0 0 10px;color:#fbbf24;">📚 हाल की बुक खरीदारी (${allPurchases.length})</h3>
          <div style="max-height:280px;overflow:auto;border:1px solid #334155;border-radius:10px;">
            <table><thead><tr><th>यूज़र / मोबाइल</th><th>किताब</th><th>राशि</th><th>तारीख</th></tr></thead>
            <tbody>${allPurchases.map(p => `<tr><td><a href="${getUserDetailHref({ profile_id: p.profile_id, mobile: p.mobile })}" target="_blank" style="color:#38bdf8;text-decoration:none;">${escapeHtml(p.user_name || p.mobile || 'User')} ↗</a></td><td>${escapeHtml(p.book_title || '—')}</td><td style="color:#10b981;font-weight:700;">₹${Number(p.amount || 0)}</td><td>${p.created_at ? new Date(p.created_at).toLocaleDateString('hi-IN') : '—'}</td></tr>`).join('') || '<tr><td colspan="4">कोई खरीदारी नहीं</td></tr>'}</tbody></table>
          </div>
        </div>
      </div>`;
      return;
    }

    if (currentTab === 'activity') {
      const evFilter = document.getElementById('activity-ev-filter')?.value || 'all';
      const filteredEv = getFilteredEvents().filter(ev => evFilter === 'all' || ev.event_type === evFilter);
      wrap.innerHTML = `<div style="padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          <h3 style="margin:0;color:#fbbf24;">🔍 Live Activity Filter (${filteredEv.length})</h3>
          <select id="activity-ev-filter" onchange="window.AIBrainAdmin.renderAll()" style="background:#0f172a;color:#fff;border:1px solid #334155;padding:8px 12px;border-radius:8px;">
            <option value="all" ${evFilter==='all'?'selected':''}>सभी गतिविधियाँ (All 9 Events)</option>
            <option value="page_time" ${evFilter==='page_time'?'selected':''}>🌐 पेज पढ़ा (page_time)</option>
            <option value="video_view" ${evFilter==='video_view'?'selected':''}>📺 वीडियो देखा (video_view)</option>
            <option value="video_like" ${evFilter==='video_like'?'selected':''}>❤️ वीडियो लाइक (video_like)</option>
            <option value="book_read" ${evFilter==='book_read'?'selected':''}>📖 किताब/डेमो पढ़ी (book_read)</option>
            <option value="sakhi_ask" ${evFilter==='sakhi_ask'?'selected':''}>💬 सखी से पूछा (sakhi_ask)</option>
            <option value="toast_click" ${evFilter==='toast_click'?'selected':''}>🔔 सोशल टोस्ट (toast_click)</option>
            <option value="video_toast" ${evFilter==='video_toast'?'selected':''}>🎬 वीडियो टोस्ट (video_toast)</option>
            <option value="notification_click" ${evFilter==='notification_click'?'selected':''}>📩 नोटिफिकेशन (notification_click)</option>
            <option value="promo_share" ${evFilter==='promo_share'?'selected':''}>📲 प्रमोशन शेयर (promo_share)</option>
          </select>
        </div>
        <div style="max-height:420px;overflow:auto;border:1px solid #334155;border-radius:10px;">
          <table><thead><tr><th>यूज़र / मोबाइल</th><th>गतिविधि</th><th>विषय</th><th>लक्ष्य</th><th>समय</th></tr></thead>
          <tbody>${filteredEv.map(ev => {
            const mob = getEvMobile(ev);
            const isG = !mob;
            const uLabel = ev.user_name || mob || ev.visitor_id || 'Guest';
            return `<tr>
            <td>${isG ? `<span class="badge" style="background:#334155;color:#cbd5e1;">👤 ${escapeHtml(uLabel)}</span>` : `<a href="${getUserDetailHref({ profile_id: ev.profile_id, mobile: mob })}" target="_blank" style="color:#38bdf8;text-decoration:none;">${escapeHtml(uLabel)} ↗</a>`}</td>
            <td><span class="badge" style="background:#1e293b;color:#fbbf24;">${escapeHtml(ev.event_type || 'event')}</span></td>
            <td>${escapeHtml(ev.category || getEvDomain(ev) || '—')}</td>
            <td>${escapeHtml(ev.target_title || ev.target_id || '—')}</td>
            <td style="color:#94a3b8;font-size:0.78rem;">${ev.created_at ? new Date(ev.created_at).toLocaleString('hi-IN') : '—'}</td>
          </tr>`;
          }).join('') || '<tr><td colspan="5" style="text-align:center;color:#94a3b8;">कोई गतिविधि नहीं मिली।</td></tr>'}</tbody></table>
        </div>
      </div>`;
      return;
    }

    if (currentTab === 'controls') {
      const t = getTemplates();
      const autoNotif = localStorage.getItem('AI_BRAIN_AUTO_NOTIF') !== 'false';
      const autoToast = localStorage.getItem('AI_BRAIN_AUTO_TOAST') !== 'false';
      const pStats = JSON.parse(localStorage.getItem('AI_BRAIN_PUSH_STATS') || '{"manual":0,"auto":0}');
      const sentLog = JSON.parse(localStorage.getItem('AI_BRAIN_SENT_LOG') || '[]');
      wrap.innerHTML = `<div style="padding:20px;">
        <h3 style="margin-top:0;">🎛️ Master Auto-Pilot &amp; Festival/Promotional Message Builder</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px;">
          <div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px;"><div style="font-size:0.75rem;color:#94a3b8;">🤖 Auto-Pilot Push</div><div style="font-size:1.5rem;font-weight:900;color:#10b981;">${pStats.auto || 0}</div></div>
          <div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px;"><div style="font-size:0.75rem;color:#94a3b8;">⚡ Manual Push</div><div style="font-size:1.5rem;font-weight:900;color:#f59e0b;">${pStats.manual || 0}</div></div>
          <div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px;"><div style="font-size:0.75rem;color:#94a3b8;">📊 कुल पुश (Total)</div><div style="font-size:1.5rem;font-weight:900;color:#38bdf8;">${(pStats.auto || 0) + (pStats.manual || 0)}</div></div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;background:#0f172a;padding:14px;border-radius:10px;border:1px solid #334155;margin-bottom:16px;">
          <div>
            <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;">
              <input type="checkbox" ${autoNotif ? 'checked' : ''} onchange="localStorage.setItem('AI_BRAIN_AUTO_NOTIF', this.checked);window.AIBrainAdmin.syncControlsToCloud();">
              📩 Auto Notification (पुश शेड्यूल)
            </label>
            <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;font-size:0.75rem;">
              <select onchange="localStorage.setItem('AI_BRAIN_PUSH_INTERVAL_HRS', this.value);window.AIBrainAdmin.syncControlsToCloud();" style="background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px 6px;">
                <option value="4" ${(localStorage.getItem('AI_BRAIN_PUSH_INTERVAL_HRS')||'4')==='4'?'selected':''}>हर 4 घंटे</option>
                <option value="6" ${localStorage.getItem('AI_BRAIN_PUSH_INTERVAL_HRS')==='6'?'selected':''}>हर 6 घंटे</option>
                <option value="12" ${localStorage.getItem('AI_BRAIN_PUSH_INTERVAL_HRS')==='12'?'selected':''}>हर 12 घंटे</option>
              </select>
              <input type="number" min="1" max="10" value="${localStorage.getItem('AI_BRAIN_MAX_PER_DAY')||4}" onchange="localStorage.setItem('AI_BRAIN_MAX_PER_DAY', this.value);window.AIBrainAdmin.syncControlsToCloud();window.AIBrainAdmin.renderAll();" title="दिन में कितने" style="width:52px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px;text-align:center;"> /दिन
              <input type="number" min="1" max="90" value="${localStorage.getItem('AI_BRAIN_NO_REPEAT_DAYS')||7}" onchange="localStorage.setItem('AI_BRAIN_NO_REPEAT_DAYS', this.value);window.AIBrainAdmin.syncControlsToCloud();" title="कितने दिन रिपीट न हो" style="width:52px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px;text-align:center;"> दिन नो-रिपीट
            </div>
            <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" onclick="const cur=localStorage.getItem('AI_BRAIN_AUTO_NOTIF')!=='false';localStorage.setItem('AI_BRAIN_AUTO_NOTIF',!cur);window.AIBrainAdmin.syncControlsToCloud();window.AIBrainAdmin.renderAll();" class="btn-sm" style="background:${autoNotif?'#dc2626':'#16a34a'};color:#fff;">
                ${autoNotif?'⏹️ Push रोकें':'▶️ Push शुरू करें'}
              </button>
              <button type="button" id="btn-brain-start-now-push" onclick="window.AIBrainAdmin.startAutoPushNow(this)" class="btn-sm" style="background:#2563eb;color:#fff;">
                ⚡ Start Now (हर यूज़र को उसके विषय का पुश भेजें)
              </button>
            </div>
          </div>
          <div>
            <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;">
              <input type="checkbox" ${autoToast ? 'checked' : ''} onchange="localStorage.setItem('AI_BRAIN_AUTO_TOAST', this.checked);window.AIBrainAdmin.syncControlsToCloud();">
              🔔 Auto Book/Video Toast (वेबसाइट पॉप-अप)
            </label>
            <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;font-size:0.75rem;color:#94a3b8;">
              <span>⏱️ ${localStorage.getItem('AI_BRAIN_TOAST_INTERVAL_SEC')||180}s अंतराल • दिन में ${localStorage.getItem('AI_BRAIN_MAX_PER_DAY')||4} बार (Cloud Synced)</span>
            </div>
            <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
              <button type="button" onclick="const cur=localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false';localStorage.setItem('AI_BRAIN_AUTOPILOT_ACTIVE',!cur);window.AIBrainAdmin.syncControlsToCloud();window.AIBrainAdmin.renderAll();" class="btn-sm" style="background:${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'#dc2626':'#16a34a'};color:#fff;">
                ${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'⏹️ Auto-Pilot रोकें':'▶️ Auto-Pilot शुरू करें'}
              </button>
              <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:0.75rem;align-items:center;">
                <input type="number" min="10" max="3600" value="${localStorage.getItem('AI_BRAIN_TOAST_INTERVAL_SEC')||180}" onchange="localStorage.setItem('AI_BRAIN_TOAST_INTERVAL_SEC', this.value);window.AIBrainAdmin.syncControlsToCloud();" title="Interval Seconds" style="width:54px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Int
                <input type="number" min="3" max="30" value="${localStorage.getItem('AI_BRAIN_TOAST_DURATION_SEC')||8}" onchange="localStorage.setItem('AI_BRAIN_TOAST_DURATION_SEC', this.value);window.AIBrainAdmin.syncControlsToCloud();" title="Duration Seconds" style="width:44px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Dur
                <select onchange="localStorage.setItem('AI_BRAIN_TOAST_POS', this.value);window.AIBrainAdmin.syncControlsToCloud();" style="background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;">
                  <option value="bottom-left" ${(localStorage.getItem('AI_BRAIN_TOAST_POS')||'bottom-left')==='bottom-left'?'selected':''}>↙️ Bottom Left</option>
                  <option value="bottom-right" ${localStorage.getItem('AI_BRAIN_TOAST_POS')==='bottom-right'?'selected':''}>↘️ Bottom Right</option>
                  <option value="top-right" ${localStorage.getItem('AI_BRAIN_TOAST_POS')==='top-right'?'selected':''}>↗️ Top Right</option>
                </select>
              </div>
            </div>
          </div>
        </div>
        <div style="display:grid;gap:12px;">
          ${Object.keys(DEFAULT_TEMPLATES).map(k => `<div><label style="font-weight:700;color:#38bdf8;text-transform:uppercase;">${k} Template:</label><textarea id="tpl-${k}" rows="2" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:8px;margin-top:4px;">${escapeHtml(t[k])}</textarea></div>`).join('')}
        </div>
        <button type="button" onclick="window.AIBrainAdmin.saveTemplates()" class="btn-sm btn-wa" style="margin-top:14px;padding:10px 18px;">💾 Save Master Templates</button>
        <div style="margin-top:22px;background:#0f172a;border:1px solid #334155;border-radius:12px;padding:16px;">
          <h4 style="margin:0 0 12px 0;color:#fbbf24;">📢 Group-Wise Notification &amp; Outreach Log (किस ग्रुप को क्या पुश हुआ)</h4>
          <table style="width:100%;font-size:0.84rem;border-collapse:collapse;">
            <thead>
              <tr style="color:#94a3b8;border-bottom:1px solid #334155;">
                <th style="padding:8px;">विषय ग्रुप (Group)</th>
                <th style="padding:8px;">कुल यूज़र्स</th>
                <th style="padding:8px;">पुश किया गया नोटिफिकेशन / संदेश</th>
                <th style="padding:8px;">स्थिति</th>
              </tr>
            </thead>
            <tbody>
              ${['agri','dairy','health','netsurf','business'].map(g => {
                const grpUsers = allRows.filter(r => r.primary_domain === g).length;
                const sentCount = allRows.filter(r => r.primary_domain === g && r.last_outreach_sent).length;
                return `<tr style="border-bottom:1px solid #1e293b;">
                  <td style="padding:8px;font-weight:700;text-transform:uppercase;color:#38bdf8;">${g}</td>
                  <td style="padding:8px;">${grpUsers} यूज़र्स</td>
                  <td style="padding:8px;color:#cbd5e1;">${escapeHtml(t[g] || '')}</td>
                  <td style="padding:8px;"><span class="badge" style="background:${autoNotif?'#16a34a':'#475569'};color:#fff;">${autoNotif ? 'Auto Active (' + sentCount + ' Sent)' : 'Paused'}</span></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        ${(() => {
          const pool = JSON.parse(localStorage.getItem('AI_BRAIN_TOAST_POOL') || '[]').filter(t => t.enabled !== false);
          const perGrp = Number(localStorage.getItem('AI_BRAIN_MAX_PER_DAY') || 4);
          const todayPicks = [];
          ['agri','dairy','health','netsurf','business'].forEach(g => {
            pool.filter(t => (t.domain || 'agri') === g).slice(0, perGrp).forEach(t => todayPicks.push({ ...t, _grp: g }));
          });
          return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:16px;">
            <div onclick="const el=document.getElementById('shelf-waiting');el.style.display=el.style.display==='none'?'block':'none';" style="cursor:pointer;background:linear-gradient(135deg,#1e293b,#0f172a);border:1px solid #f59e0b;border-radius:12px;padding:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:#fde047;">⏳ Today's Waiting Shelf (5 Groups)</strong>
                <span class="badge" style="background:#d97706;color:#fff;">${todayPicks.length} Selected (${perGrp}×5)</span>
              </div>
              <div style="font-size:0.78rem;color:#94a3b8;margin-top:6px;">⏱️ हर ${localStorage.getItem('AI_BRAIN_PUSH_INTERVAL_HRS')||4} घंटे • क्लिक करके आज के ${todayPicks.length} टोस्ट देखें व Edit करें ▼</div>
            </div>
            <div onclick="const el=document.getElementById('shelf-sent');el.style.display=el.style.display==='none'?'block':'none';" style="cursor:pointer;background:linear-gradient(135deg,#1e293b,#0f172a);border:1px solid #10b981;border-radius:12px;padding:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:#6ee7b7;">✅ Sent Shelf (5 Groups)</strong>
                <span class="badge" style="background:#16a34a;color:#fff;">${sentLog.length} Sent</span>
              </div>
              <div style="font-size:0.78rem;color:#94a3b8;margin-top:6px;">📊 5 ग्रुप में किसको क्या पुश हुआ — क्लिक करके देखें ▼</div>
            </div>
          </div>

          <div id="shelf-waiting" style="display:none;margin-top:12px;background:#0f172a;border:1px solid #f59e0b;border-radius:12px;padding:14px;overflow-x:auto;">
            <h4 style="margin:0 0 10px 0;color:#fde047;">⏳ आज का AI Brain चुनाव (${perGrp} प्रति ग्रुप = ${todayPicks.length} टोस्ट्स)</h4>
            <table style="width:100%;font-size:0.8rem;border-collapse:collapse;">
              <thead><tr style="color:#94a3b8;border-bottom:1px solid #334155;"><th style="padding:6px;">ग्रुप</th><th style="padding:6px;">फोटो</th><th style="padding:6px;">टोस्ट शीर्षक &amp; संदेश</th><th style="padding:6px;">Action</th></tr></thead>
              <tbody>
                ${todayPicks.map(pt => `<tr style="border-bottom:1px solid #1e293b;"><td style="padding:6px;color:#38bdf8;font-weight:700;text-transform:uppercase;">${escapeHtml(pt._grp)}</td><td style="padding:6px;">${pt.image ? `<img src="${escapeHtml(pt.image)}" style="width:36px;height:36px;border-radius:6px;object-fit:cover;">` : '🧠'}</td><td style="padding:6px;"><strong>${escapeHtml(pt.title||'')}</strong><div style="color:#94a3b8;font-size:0.75rem;">${escapeHtml(pt.message||'')}</div></td><td style="padding:6px;"><button type="button" onclick="window.AIBrainAdmin.editPoolToast('${escapeHtml(pt.id)}')" class="btn-sm btn-call">✏️ Edit</button></td></tr>`).join('') || '<tr><td colspan="4" style="padding:10px;color:#64748b;">पहले Book Landing Pages Hub खोलें ताकि टोस्ट पूल लोड हो।</td></tr>'}
              </tbody>
            </table>
          </div>`;
        })()}

        <div id="shelf-sent" style="display:none;margin-top:12px;background:#0f172a;border:1px solid #10b981;border-radius:12px;padding:14px;overflow-x:auto;">
          <h4 style="margin:0 0 10px 0;color:#6ee7b7;">✅ Sent Shelf by 5 Groups (किस ग्रुप में कितने पुश गए)</h4>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            ${['agri','dairy','health','netsurf','business'].map(g => `<span class="badge" style="background:#1e293b;border:1px solid #334155;color:#e2e8f0;">${g.toUpperCase()}: ${sentLog.filter(l=>l.domain===g).length}</span>`).join('')}
          </div>
          <table style="width:100%;font-size:0.8rem;border-collapse:collapse;">
            <thead><tr style="color:#94a3b8;border-bottom:1px solid #334155;"><th style="padding:6px;">यूज़र</th><th style="padding:6px;">ग्रुप</th><th style="padding:6px;">मोड</th><th style="padding:6px;">टोस्ट</th><th style="padding:6px;">समय</th></tr></thead>
            <tbody>
              ${sentLog.slice(0, 15).map(l => `<tr style="border-bottom:1px solid #1e293b;"><td style="padding:6px;font-weight:700;">${escapeHtml(l.user)}</td><td style="padding:6px;color:#38bdf8;">${escapeHtml(l.domain)}</td><td style="padding:6px;"><span class="badge" style="background:${l.mode==='Manual'?'#d97706':'#16a34a'};color:#fff;">${escapeHtml(l.mode)}</span></td><td style="padding:6px;color:#cbd5e1;">${escapeHtml(l.title)}</td><td style="padding:6px;color:#94a3b8;">${escapeHtml(l.time)}</td></tr>`).join('') || '<tr><td colspan="5" style="padding:10px;color:#64748b;text-align:center;">अभी कोई पुश लॉग नहीं है।</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
      return;
    }

    if (currentTab === 'proof') {
      const u = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      const mob = String(u.mobile || '').replace(/\D/g, '').slice(-10);
      const mine = allRows.find(r => r.mobile === mob || r.user_key === mob);
      const curMetrics = getLiveSnapshotMetrics();
      const base = baselineSnapshot || {};
      const bt = base.tables || {};
      const be = base.behavior_events || {};
      const cmpRows = [
        ['👥 कुल प्रोफ़ाइल / AI Brain यूज़र', bt.profiles || 0, curMetrics.tables.profiles],
        ['💬 सखी AI यूज़र्स (sakhi_user_insights)', bt.sakhi_user_insights || 0, curMetrics.tables.sakhi_user_insights],
        ['📚 सफल बुक खरीदारी (purchases)', bt.purchases || 0, curMetrics.tables.purchases],
        ['📖 रीडर प्रोग्रेस (reader_progress_stats)', bt.reader_progress_stats || 0, curMetrics.tables.reader_progress_stats],
        ['🌐 कुल पेज विज़िट्स', bt.page_visit_stats_visits || 0, curMetrics.tables.page_visit_stats_visits],
        ['⏱️ कुल पेज समय (HH:MM:SS)', bt.page_visit_stats_duration_secs || 0, curMetrics.tables.page_visit_stats_duration_secs, true],
        ['📺 AarogyamTube वीडियो व्यूज़', bt.tube_video_stats_views || 0, curMetrics.tables.tube_video_stats_views],
        ['📲 कुल शेयर लॉग्स (share_logs)', bt.share_logs || 0, curMetrics.tables.share_logs],
        ['⚡ कुल Behavior Events', bt.user_behavior_events || 0, curMetrics.tables.user_behavior_events],
        ['🔔 Social Toast Clicks (toast_click)', be.toast_click || 0, curMetrics.behavior_events.toast_click],
        ['🎬 Video Toast Clicks (video_toast)', be.video_toast || 0, curMetrics.behavior_events.video_toast],
        ['📩 Notification Clicks (notification_click)', be.notification_click || 0, curMetrics.behavior_events.notification_click],
        ['📲 Promo Shares (promo_share)', be.promo_share || 0, curMetrics.behavior_events.promo_share],
        ['📖 Book Read Events (book_read)', be.book_read || 0, curMetrics.behavior_events.book_read],
        ['💬 Sakhi Ask Events (sakhi_ask)', be.sakhi_ask || 0, curMetrics.behavior_events.sakhi_ask]
      ];
      wrap.innerHTML = `<div style="padding:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <h3 style="margin:0;">🧪 Live Proof &amp; Cross-Check Audit (${escapeHtml(u.full_name || mob || 'Admin')})</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" onclick="window.AIBrainAdmin.refreshData(true)" class="btn-sm btn-call">🔄 Check Live Signal</button>
            <button type="button" onclick="window.AIBrainAdmin.saveBaselineSnapshot()" class="btn-sm btn-wa">📸 Save Today Snapshot</button>
            <button type="button" onclick="window.AIBrainAdmin.downloadCrossCheckReport()" class="btn-sm btn-reset">⬇️ Download Report (.json)</button>
          </div>
        </div>
        ${mine ? `<div class="gauge-grid" style="margin-bottom:16px;"><div class="gauge-card"><div>स्वभाव</div><strong>${escapeHtml(mine.user_nature)}</strong></div><div class="gauge-card"><div>मुख्य विषय</div><strong style="color:#38bdf8;">${escapeHtml(mine.primary_domain)}</strong></div><div class="gauge-card"><div>सिग्नल / समय</div><strong style="color:#10b981;">${mine.signal_count} (${formatHMS(mine.total_engagement_secs)})</strong></div><div class="gauge-card"><div>ताज़ा विषय</div><strong style="color:#fbbf24;">${escapeHtml((mine.top_topics || []).join(', ') || '—')}</strong></div></div>` : ''}
        <div style="background:#0f172a;border:1px solid #334155;border-radius:12px;padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <strong style="color:#fbbf24;">📊 Cross-Check Report: बेसलाइन (${escapeHtml(base.label || base.captured_at_ist || '07-Dec-2026')}) बनाम अभी का लाइव डेटा</strong>
            <span style="font-size:0.78rem;color:#94a3b8;">कल जब यूज़र्स गतिविधि करेंगे, यहाँ +/- अंतर साफ़ दिखेगा</span>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;font-size:0.84rem;border-collapse:collapse;">
              <thead><tr style="color:#94a3b8;border-bottom:1px solid #334155;"><th style="padding:8px;">मेट्रिक</th><th style="padding:8px;">सेव बेसलाइन</th><th style="padding:8px;">अभी का लाइव</th><th style="padding:8px;">अंतर (कल की बढ़ोतरी)</th></tr></thead>
              <tbody>${cmpRows.map(([lbl, bVal, cVal, isTime]) => {
                const diff = Number(cVal || 0) - Number(bVal || 0);
                const diffCol = diff > 0 ? '#10b981' : (diff < 0 ? '#f43f5e' : '#94a3b8');
                const bTxt = isTime ? formatHMS(bVal) : bVal;
                const cTxt = isTime ? formatHMS(cVal) : cVal;
                const dTxt = isTime ? ((diff >= 0 ? '+' : '-') + formatHMS(Math.abs(diff))) : (diff > 0 ? '+' + diff : diff);
                return `<tr style="border-bottom:1px solid #1e293b;"><td style="padding:8px;">${lbl}</td><td style="padding:8px;color:#cbd5e1;">${bTxt}</td><td style="padding:8px;font-weight:800;color:#38bdf8;">${cTxt}</td><td style="padding:8px;font-weight:800;color:${diffCol};">${dTxt}</td></tr>`;
              }).join('')}</tbody>
            </table>
          </div>
        </div>
      </div>`;
      return;
    }

    const knownRows = rows.filter(r => r.mobile && String(r.mobile).trim().length >= 10);
    if (!knownRows.length) {
      wrap.innerHTML = `<div style="padding:24px;text-align:center;color:#94a3b8;">कोई रजिस्टर्ड यूज़र नहीं मिला।</div>`;
      return;
    }
    const limit = Number(document.getElementById('filter-limit')?.value || 25);
    const totalPages = Math.max(1, Math.ceil(knownRows.length / limit));
    if (currentPage > totalPages) currentPage = totalPages;
    const slice = knownRows.slice((currentPage - 1) * limit, currentPage * limit);
    const tpls = getTemplates();

    const guestRowsCount = rows.filter(r => !r.mobile || String(r.mobile).trim().length < 10).length;
    const guestEvCount = behaviorEvents.filter(e => isGuestEv(e)).length;
    const guestCount = guestRowsCount + guestEvCount;
    wrap.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:12px;background:#0f172a;border-bottom:1px solid #334155;">
      <button type="button" onclick="window.AIBrainAdmin.openDrilldown('guest','all','👤 Guest Visitors')" class="btn-sm btn-reset" style="background:#1e293b;color:#cbd5e1;border:1px solid #475569;">👤 Guest Visitors: ${guestCount} (${guestRowsCount} प्रोफ़ाइल / ${guestEvCount} इवेंट)</button>
      <input type="text" id="main-bulk-msg" value="${escapeHtml(tpls.festival)}" style="flex:1;min-width:200px;background:#1e293b;color:#fff;border:1px solid #334155;padding:7px 10px;border-radius:6px;">
      <button type="button" class="btn-sm btn-wa" onclick="window.AIBrainAdmin.bulkSendMain('wa')">💬 Bulk WA</button>
      <button type="button" class="btn-sm btn-call" onclick="window.AIBrainAdmin.bulkSendMain('sms')">📩 Bulk SMS</button>
    </div>
    <table>
      <thead><tr><th><input type="checkbox" onchange="document.querySelectorAll('.main-usr-chk').forEach(c=>c.checked=this.checked)"></th><th>यूज़र</th><th>स्वभाव व स्कोर</th><th>💬 सखी चैट</th><th>📚 खरीदी किताबें</th><th>1-क्लिक एक्शन</th></tr></thead>
      <tbody>${slice.map(r => {
        const m = String(r.mobile || '').slice(-10);
        const sakhi = sakhiMap[m];
        const purs = purchaseMap[m] || [];
        const rawMsg = (tpls[r.primary_domain] || tpls.agri).replace(/\{name\}/g, r.user_name || 'किसान भाई');
        const tm = getUserTimingInfo(r);
        return `<tr>
          <td><input type="checkbox" class="main-usr-chk" value="${escapeHtml(m)}"></td>
          <td><a href="${getUserDetailHref(r)}" target="_blank" style="color:#38bdf8;text-decoration:none;font-weight:800;">${escapeHtml(r.user_name || 'Guest')} ↗</a><br><span style="color:#94a3b8;font-size:0.78rem;">${escapeHtml(r.mobile || r.user_key)}</span><br><span style="color:#64748b;font-size:0.72rem;">🕒 ${tm.arrivedStr} → ${tm.stayedUntilStr} (⏱️ ${tm.durHMS})</span></td>
          <td><span class="badge" style="background:#1e3a8a;color:#93c5fd;">${escapeHtml(r.user_nature)}</span><br><span style="font-size:0.75rem;color:#94a3b8;">🌾${r.score_agri} 🐄${r.score_dairy} 🩺${r.score_health} 💼${r.score_business}</span></td>
          <td style="font-size:0.78rem;color:#cbd5e1;">${sakhi ? `${sakhi.interaction_count || 1} सवाल: "${escapeHtml(sakhi.last_query_topic || '')}"` : '—'}</td>
          <td style="font-size:0.78rem;color:#10b981;">${purs.length ? escapeHtml(purs.slice(0,2).join(', ')) : 'कोई नहीं'}</td>
          <td style="display:flex;gap:6px;flex-wrap:wrap;">
            <a href="tel:${escapeHtml(r.mobile)}" class="btn-sm btn-call">📞 Call</a>
            <a href="https://api.whatsapp.com/send?phone=91${encodeURIComponent(r.mobile)}&text=${encodeURIComponent(rawMsg)}" target="_blank" class="btn-sm btn-wa" onclick="window.AIBrainAdmin.markSent('${escapeHtml(r.user_key)}', '${escapeHtml(r.primary_domain)}')">💬 WA</a>
          </td>
        </tr>`;
      }).join('')}</tbody></table>`;

    if (pag) {
      pag.innerHTML = `<span>पेज ${currentPage} / ${totalPages} (कुल ${knownRows.length} यूज़र)</span>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn-sm btn-reset" ${currentPage <= 1 ? 'disabled' : ''} onclick="window.AIBrainAdmin.prevPage()">◀ पिछला</button>
          <button type="button" class="btn-sm btn-reset" ${currentPage >= totalPages ? 'disabled' : ''} onclick="window.AIBrainAdmin.nextPage()">अगला ▶</button>
        </div>`;
    }
  }

  function getLiveSnapshotMetrics() {
    const cntEv = (fn) => behaviorEvents.filter(fn).length;
    return {
      captured_at_ist: new Date().toISOString(),
      label: 'Saved Snapshot (' + new Date().toLocaleString('hi-IN') + ')',
      tables: {
        profiles: allRows.filter(r => r.mobile && String(r.mobile).length >= 10).length,
        sakhi_user_insights: sakhiList.length,
        purchases: allPurchases.length,
        reader_progress_stats: readerStats.length,
        page_visit_stats_visits: topPages.reduce((s, p) => s + Number(p.visits || 0), 0),
        page_visit_stats_duration_secs: topPages.reduce((s, p) => s + Number(p.total_duration_seconds || p.total_seconds || 0), 0),
        tube_video_stats_views: topVideos.reduce((s, v) => s + Number(v.views || 0), 0),
        share_logs: totalShareLogsExactCount || shareLogs.length,
        user_behavior_events: behaviorEvents.length
      },
      behavior_events: {
        toast_click: cntEv(e => e.event_type === 'toast_click' && !String(e.target_id || '').includes('video_toast')),
        video_toast: cntEv(e => e.event_type === 'video_toast' || (e.event_type === 'toast_click' && String(e.target_id || '').includes('video_toast'))),
        notification_click: cntEv(e => e.event_type === 'notification_click' || e.event_type === 'notification_view'),
        promo_share: cntEv(e => e.event_type === 'promo_share' || e.event_type === 'outreach_sent' || e.event_type === 'page_share'),
        book_read: cntEv(e => e.event_type === 'book_read'),
        sakhi_ask: cntEv(e => e.event_type === 'sakhi_ask')
      }
    };
  }

  function renderAll() {
    const rows = getFiltered();
    const evs = getFilteredEvents();
    const purs = getFilteredPurchases();
    renderHeroGA(rows, evs, purs);
    renderCharts(rows, evs, purs);
    renderTable(rows);
  }

  window.AIBrainAdmin = {
    setHeroMetric: function (m) { heroMetric = m; renderAll(); },
    openDrilldown: function (type, key, title) {
      const box = document.getElementById('brain-drilldown');
      if (!box) return;
      let matchedUsers = [];
      let guestItems = [];
      if (type === 'domain') {
        matchedUsers = getFiltered().filter(r => r.primary_domain === key && r.mobile);
      } else if (type === 'book') {
        matchedUsers = getFilteredPurchases().filter(p => (p.book_title || formatBookNames(p.raw_book_id || p.book_id) || 'अन्य ई-बुक') === key && p.mobile);
      } else if (type === 'sakhi') {
        const seenM = new Set();
        (sakhiList.length ? sakhiList : Object.values(sakhiMap)).forEach(s => {
          const t = s.last_query_topic || s.primary_domain || 'सामान्य';
          if (t !== key) return;
          const m = String(s.mobile || '').replace(/\D/g, '').slice(-10);
          if (m.length === 10 && !seenM.has(m)) {
            seenM.add(m);
            const prof = allRows.find(r => String(r.mobile || '').slice(-10) === m);
            matchedUsers.push({
              mobile: m,
              user_name: prof?.user_name || s.user_name || ('User ' + m),
              primary_domain: `${s.primary_domain || 'omni'} (${s.interaction_count || 1} सवाल)`
            });
          } else if (m.length < 10) {
            guestItems.push({
              label: s.user_key || 'Guest',
              domain: s.primary_domain || 'omni',
              detail: `${s.user_name || 'अतिथि'} • ${s.interaction_count || 1} सवाल • ${s.recommended_ebook || 'BK002'}`
            });
          }
        });
      } else if (type === 'share_guest') {
        const sid = String(key || '').trim().toUpperCase();
        (referralsByShareId[sid] || []).forEach(pr => {
          const m = String(pr.mobile || '').replace(/\D/g, '').slice(-10);
          matchedUsers.push({
            profile_id: pr.id,
            mobile: m || pr.mobile || '—',
            user_name: pr.full_name || ('User ' + m),
            primary_domain: `✅ Registered via ${sid} (${pr.registration_source || 'Aarogyam'})`
          });
        });
        behaviorEvents.filter(e => isGuestEv(e) && String(e.referrer_code || '').trim().toUpperCase() === sid).forEach(e => {
          guestItems.push({ label: e.visitor_id || 'Guest', domain: e.category || getEvDomain(e), detail: `${e.event_type}: ${e.target_title || e.target_id || e.page_path || '—'}` });
        });
        shareClickLogs.filter(s => String(s.share_token || s.referral_code || '').trim().toUpperCase() === sid).forEach(s => {
          guestItems.push({ label: sid + ' Link Click', domain: s.asset_type || 'share', detail: `${s.asset_title || s.asset_id || 'Shared Link'} (${s.created_at ? new Date(s.created_at).toLocaleString('hi-IN') : ''})` });
        });
      } else if (type === 'guest') {
        allRows.filter(r => !r.mobile || String(r.mobile).length < 10).forEach(r => {
          guestItems.push({ label: r.user_key || 'Guest', domain: r.primary_domain || '—', detail: `${r.signal_count || 1} सिग्नल • ${(r.top_topics || []).join(', ') || '—'}` });
        });
        behaviorEvents.filter(e => isGuestEv(e)).forEach(e => {
          guestItems.push({ label: e.visitor_id || 'Guest', domain: e.category || getEvDomain(e), detail: `${e.event_type}: ${e.target_title || e.target_id || e.page_path || '—'}` });
        });
      } else {
        const evs = getFilteredEvents().filter(e => {
          if (type === 'page') return e.target_id === key || (e.page_path && e.page_path.includes(key));
          if (type === 'video') return e.target_id === key;
          if (key === 'video_toast') return e.event_type === 'video_toast' || (e.event_type === 'toast_click' && String(e.target_id || '').includes('video_toast'));
          if (key === 'notification_click') return e.event_type === 'notification_click' || e.event_type === 'notification_view';
          if (key === 'promo_share') return e.event_type === 'promo_share' || e.event_type === 'outreach_sent' || e.event_type === 'page_share';
          return e.event_type === key;
        });
        const seen = new Set();
        evs.forEach(e => {
          const m = getEvMobile(e);
          if (m.length >= 10 && !seen.has(m)) {
            seen.add(m);
            const u = allRows.find(r => String(r.mobile || '').slice(-10) === m) || { mobile: m, user_name: e.user_name || ('User ' + m), primary_domain: getEvDomain(e) };
            matchedUsers.push(u);
          } else if (!m) {
            guestItems.push({ label: e.visitor_id || 'Guest', domain: e.category || getEvDomain(e), detail: e.target_title || e.target_id || e.event_type });
          }
        });
        if (type === 'event' && key === 'book_read') {
          readerStats.forEach(rs => {
            const m = String(rs.user_key || '').replace(/\D/g, '').slice(-10);
            if (m.length >= 10 && !seen.has(m)) {
              seen.add(m);
              const u = allRows.find(r => String(r.mobile || '').slice(-10) === m) || { mobile: m, user_name: rs.user_name || ('Reader ' + m), primary_domain: 'agri' };
              u.book_title = bookTitleMap[rs.book_id] || rs.book_id;
              matchedUsers.push(u);
            } else if (m.length < 10) {
              guestItems.push({ label: rs.user_key || 'Guest Reader', domain: 'reader', detail: `${bookTitleMap[rs.book_id] || rs.book_id} (${rs.percent || 0}%)` });
            }
          });
        }
        if (type === 'event' && key === 'promo_share') {
          shareLogs.filter(s => s.event_type === 'share').forEach(s => {
            guestItems.push({ label: s.share_token || s.referral_code || 'Share', domain: s.asset_type || 'share', detail: s.asset_title || s.asset_id || 'Shared Link' });
          });
        }
      }
      const tpls = getTemplates();
      box.style.display = 'block';
      box.innerHTML = `<div class="chart-card" style="border-color:#3b82f6;">
        <div class="chart-title">
          <span>📋 ${escapeHtml(title)} — संबंधित यूज़र (${matchedUsers.length}) ${guestItems.length ? `+ 👤 Guest/Logs (${guestItems.length})` : ''}</span>
          <button type="button" class="btn-sm btn-reset" onclick="document.getElementById('brain-drilldown').style.display='none'">✖ बंद करें</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;background:#0f172a;padding:10px;border-radius:8px;">
          <input type="text" id="bulk-msg-input" value="${escapeHtml(tpls.festival)}" style="flex:1;min-width:220px;background:#1e293b;color:#fff;border:1px solid #334155;padding:7px 10px;border-radius:6px;">
          <button type="button" class="btn-sm btn-wa" onclick="window.AIBrainAdmin.bulkSend('wa')">💬 Bulk WA</button>
          <button type="button" class="btn-sm btn-call" onclick="window.AIBrainAdmin.bulkSend('sms')">📩 Bulk SMS</button>
        </div>
        <div style="max-height:260px;overflow:auto;">
          <table><thead><tr><th><input type="checkbox" checked onchange="document.querySelectorAll('.dd-chk').forEach(c=>c.checked=this.checked)"></th><th>नाम</th><th>मोबाइल / ID</th><th>विषय / स्रोत</th><th>एक्शन</th></tr></thead>
          <tbody>${matchedUsers.map(u => `<tr>
            <td><input type="checkbox" class="dd-chk" value="${escapeHtml(u.mobile)}" checked></td>
            <td><a href="${getUserDetailHref(u)}" target="_blank" style="color:#38bdf8;text-decoration:none;font-weight:700;">${escapeHtml(u.user_name || 'User')} ↗</a></td>
            <td>${escapeHtml(u.mobile)}</td>
            <td>${escapeHtml(u.primary_domain || u.book_title || '—')}</td>
            <td><a href="tel:${escapeHtml(u.mobile)}" class="btn-sm btn-call">📞 Call</a></td>
          </tr>`).join('') + guestItems.map(g => `<tr>
            <td>—</td>
            <td><span class="badge" style="background:#334155;color:#cbd5e1;">👤 Guest</span></td>
            <td style="font-size:0.78rem;color:#94a3b8;">${escapeHtml(g.label)}</td>
            <td style="font-size:0.78rem;color:#cbd5e1;">${escapeHtml(g.domain)} — ${escapeHtml(g.detail)}</td>
            <td>—</td>
          </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:#94a3b8;">इस फ़िल्टर में कोई डेटा नहीं मिला।</td></tr>'}</tbody></table>
        </div>
      </div>`;
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    bulkSend: function (mode) {
      const msg = document.getElementById('bulk-msg-input')?.value || '';
      const nums = Array.from(document.querySelectorAll('.dd-chk:checked')).map(c => c.value).filter(Boolean);
      if (!nums.length) return alert('कृपया कम से कम एक यूज़र चुनें।');
      if (mode === 'wa') window.open(`https://api.whatsapp.com/send?phone=91${encodeURIComponent(nums[0])}&text=${encodeURIComponent(msg)}`, '_blank');
      else window.open(`sms:${nums.join(',')}?body=${encodeURIComponent(msg)}`, '_blank');
    },
    bulkSendMain: function (mode) {
      const msg = document.getElementById('main-bulk-msg')?.value || '';
      const nums = Array.from(document.querySelectorAll('.main-usr-chk:checked')).map(c => c.value).filter(Boolean);
      if (!nums.length) return alert('कृपया कम से कम एक यूज़र चुनें।');
      if (mode === 'wa') window.open(`https://api.whatsapp.com/send?phone=91${encodeURIComponent(nums[0])}&text=${encodeURIComponent(msg)}`, '_blank');
      else window.open(`sms:${nums.join(',')}?body=${encodeURIComponent(msg)}`, '_blank');
    },
    switchTab: function (tab, btn) {
      currentTab = tab;
      document.querySelectorAll('.brain-tab').forEach(b => b.classList.remove('active'));
      if (btn) btn.classList.add('active');
      renderAll();
    },
    resetPageAndRender: function () { currentPage = 1; renderAll(); },
    prevPage: function () { if (currentPage > 1) { currentPage--; renderAll(); } },
    nextPage: function () { currentPage++; renderAll(); },
    refreshData: fetchAllData,
    toggleLiveMode: function () {
      const nextOn = !isLiveModeEnabled();
      localStorage.setItem('AI_BRAIN_LIVE_MODE', nextOn ? 'true' : 'false');
      syncLiveModeButtons();
      syncCloudLiveConfig(nextOn);
      if (!nextOn) {
        stopLiveTimers();
        renderAll();
      } else {
        ensureLiveAutoRefresh();
        fetchAllData(true);
      }
    },
    saveTemplates: async function () {
      const out = {};
      Object.keys(DEFAULT_TEMPLATES).forEach(k => {
        const el = document.getElementById('tpl-' + k);
        if (el) out[k] = el.value;
      });
      localStorage.setItem('AI_BRAIN_TEMPLATES', JSON.stringify(out));
      await syncAutopilotConfigToCloud({ templates: out });
      alert('✅ Master Templates Cloud me Save ho gaye!');
    },
    syncControlsToCloud: function () {
      return syncAutopilotConfigToCloud();
    },
    startAutoPushNow: async function (btnEl) {
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = '⏳ FCM Push bhej rahe hain...'; }
      try {
        localStorage.setItem('AI_BRAIN_AUTO_NOTIF', 'true');
        localStorage.setItem('AI_BRAIN_AUTOPILOT_ACTIVE', 'true');
        await syncAutopilotConfigToCloud({ auto_notif: true, autopilot_active: true });
        const apiUrl = (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
          ? 'https://aarogyamindia.online/api/auto-brain-push'
          : '/api/auto-brain-push';
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'start_now' })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          if (data.config) hydrateAutopilotFromCloud(data.config);
          renderAll();
          const bd = data.domain_breakdown ? Object.entries(data.domain_breakdown).map(([k, v]) => `${k.toUpperCase()}: ${v}`).join(', ') : String(data.domain || 'AGRI').toUpperCase();
          alert(`⚡ पर्सनलाइज़्ड AI Brain पुश सफलतापूर्वक भेजा गया!\n\n📱 भेजे गए डिवाइस: ${data.sent || 0} / ${data.total_subscribers || 0}${data.failed ? `\n⚠️ असफल: ${data.failed}` : ''}\n🎯 विषय-अनुसार वितरण: ${bd}`);
        } else {
          alert('⚠️ पुश भेजने में त्रुटि: ' + (data.error || 'Unknown error'));
        }
      } catch (err) {
        alert('⚠️ नेटवर्क त्रुटि: ' + (err.message || err));
      } finally {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = '⚡ Start Now (पहला ग्रुप पुश भेजें)'; }
      }
    },
    markSent: function (userKey, dom) {
      fetch(`${SB_URL}/rest/v1/rpc/upsert_user_brain_signal`, {
        method: 'POST', keepalive: true,
        headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_user_key: userKey, p_domain: dom || 'agri', p_points: 1, p_outreach_sent: 'whatsapp_action' })
      }).catch(() => {});
    },
    editPoolToast: function (id) {
      const pool = JSON.parse(localStorage.getItem('AI_BRAIN_TOAST_POOL') || '[]');
      const item = pool.find(t => t.id === id);
      if (!item) return;
      const newTitle = prompt('टोस्ट शीर्षक (Title) बदलें:', item.title || '');
      if (newTitle === null) return;
      const newMsg = prompt('टोस्ट संदेश (Message) बदलें:', item.message || '');
      if (newMsg === null) return;
      item.title = newTitle;
      item.message = newMsg;
      localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(pool));
      renderAll();
    },
    getPersonalizedPushForUser: function (userRow) {
      const pool = JSON.parse(localStorage.getItem('AI_BRAIN_TOAST_POOL') || '[]');
      const dom = (userRow?.primary_domain || 'agri').toLowerCase();
      const mob = String(userRow?.mobile || userRow?.user_key || '').slice(-10);
      const bought = new Set((purchaseMap[mob] || []).map(x => String(x).toLowerCase()));
      const candidates = pool.filter(t => t.enabled !== false && (!t.domain || t.domain === dom) && !(t.type === 'book_sell_toast' && bought.has(String(t.id || '').replace(/^bk_/, '').toLowerCase())));
      if (!candidates.length) return null;
      const idx = Number(localStorage.getItem('AI_BRAIN_QUEUE_IDX') || 0) % candidates.length;
      localStorage.setItem('AI_BRAIN_QUEUE_IDX', String((idx + 1) % candidates.length));
      const item = Object.assign({}, candidates[idx]);
      const name = (userRow?.user_name || '').trim().split(' ')[0] || 'किसान';
      item.message = `नमस्ते ${name} जी! ${item.message || ''}`;
      return item;
    },
    setActiveWindow: function (w) { activeWindow = w; renderAll(); },
    setPagesMode: function (mode) { pagesShowAll = (mode === 'all'); renderAll(); },
    setVideosMode: function (mode) { videosShowAll = (mode === 'all'); renderAll(); },
    setBooksMode: function (mode) { booksShowAll = (mode === 'all'); renderAll(); },
    setSakhiMode: function (mode) { sakhiShowAll = (mode === 'all'); renderAll(); },
    setShareGuestsMode: function (mode) { shareGuestsShowAll = (mode === 'all'); renderAll(); },
    saveBaselineSnapshot: function () {
      const snap = getLiveSnapshotMetrics();
      baselineSnapshot = snap;
      localStorage.setItem('AI_BRAIN_BASELINE_SNAPSHOT', JSON.stringify(snap));
      alert('✅ आज का बेसलाइन स्नैपशॉट AI Brain में सेव हो गया है! कल क्रॉस-चेक करने पर सारा +/- बदलाव दिखेगा।');
      renderAll();
    },
    downloadCrossCheckReport: function () {
      const report = { baseline: baselineSnapshot || {}, current_live: getLiveSnapshotMetrics() };
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ai-brain-crosscheck-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    },
    renderAll,
    rebuildHistory: async function () {
      await fetch(`${SB_URL}/rest/v1/rpc/rebuild_user_ai_brain_from_history`, {
        method: 'POST', headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' }, body: '{}'
      });
      await fetchAllData();
    }
  };

  fetchAllData();
})();
