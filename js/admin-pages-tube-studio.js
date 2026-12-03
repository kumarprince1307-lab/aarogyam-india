/* ==========================================================================
   AAROGYAM INDIA — YOUTUBE STUDIO STYLE AAROGYAMTUBE STUDIO
   Route: #tube-studio (and /admin/tube-studio.html)
   All-in-One Mobile-Responsive YouTube Studio UI:
   1. 📊 Studio Dashboard (Views, Watch Time, Likes, Shares, Comments, Top vs Least Watched)
   2. 🎬 Content Hub (Mobile-Responsive Cards/Rows, 0 Horizontal Scroll, Upload + Edit + Delete + Video Detail Drawer)
   3. 👥 Audience & AI Interest (Who watched/liked/commented + User Interest + 1-Click WA)
   Uses EXACT existing storage & cloud sync (/api/auto-sync-book -> webinar-recordings.json).
   ========================================================================== */

import { initAdminLayout, showToast } from './admin-main.js';

const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
const STUDIO_CACHE_KEY = 'AI_TUBE_STUDIO_CACHE_V2';
const STUDIO_CACHE_TTL = 180000;
const DEFAULT_THUMB = '/images/banners/aarogyamtube-default-thumb.svg';

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function fmtSecs(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s >= 3600) return `${(s / 3600).toFixed(1)} hr`;
  if (s >= 60) return `${Math.round(s / 60)}m ${s % 60}s`;
  return `${s}s`;
}

function extractYtId(url) {
  if (!url) return '';
  const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([a-zA-Z0-9_-]{11})/i);
  return m ? m[1] : '';
}

export async function initTubeStudio() {
  initAdminLayout('AarogyamTube Studio', 'YouTube Studio स्टाइल — अपलोड, एडिट, वीडियो डिटेल्स और लाइव एनालिटिक्स एक ही जगह।');

  const root = document.getElementById('page-content');
  if (!root) return;

  let activeSubTab = 'content'; // 'overview' | 'content' | 'audience'
  let searchQuery = '';
  let formatFilter = 'all';
  let sortMode = 'views_desc';
  let detailVideoId = null;
  let editVideoId = null; // null = new upload, string = editing existing
  let showUploadModal = false;
  let customThumbDataUrl = '';
  let studioData = null;

  let rawRecordings = [];
  let rawChannels = [];
  let rawCategories = ['Crop Protection', 'Organic Farming', 'Irrigation Tech', 'Dairy & Animal Husbandry', 'Biofit Products Training', 'Shorts & Reels'];
  let rawPlaylists = [];

  root.innerHTML = `
    <div style="padding:36px; text-align:center; color:#94a3b8;">
      <div style="font-size:2.2rem; margin-bottom:8px;">▶</div>
      <div style="font-size:1rem; font-weight:800; color:#f8fafc;">AarogyamTube Studio लोड हो रहा है...</div>
      <div style="font-size:0.78rem; color:#64748b; margin-top:4px;">वीडियो कैटलॉग, व्यूज, वॉच टाइम व दर्शक डेटा लाया जा रहा है</div>
    </div>
  `;

  async function fetchStudioData(force = false) {
    if (!force) {
      try {
        const cached = sessionStorage.getItem(STUDIO_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.ts && (Date.now() - parsed.ts < STUDIO_CACHE_TTL) && parsed.data) {
            rawRecordings = parsed.rawRecordings || rawRecordings;
            rawChannels = parsed.rawChannels || rawChannels;
            rawCategories = parsed.rawCategories || rawCategories;
            rawPlaylists = parsed.rawPlaylists || rawPlaylists;
            return parsed.data;
          }
        }
      } catch (_) {}
    }

    const headers = {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json'
    };

    const [recRes, statsRes, videoSharesRes, behaviorRes, interestRes, profilesRes] = await Promise.all([
      fetch('/data/webinar-recordings.json?v=' + (force ? Date.now() : Math.floor(Date.now() / 300000))).catch(() => null),
      fetch(`${SUPABASE_URL}/rest/v1/tube_video_stats?select=video_id,title,category,views,completions,likes,comments_count,total_watch_seconds,last_viewed_at&order=views.desc&limit=400`, { headers }).catch(() => null),
      fetch(`${SUPABASE_URL}/rest/v1/share_logs?select=asset_id,landing_url&event_type=eq.share&or=(asset_type.eq.video,landing_url.ilike.*tube*)&order=created_at.desc&limit=1000`, { headers }).catch(() => null),
      fetch(`${SUPABASE_URL}/rest/v1/user_behavior_events?select=id,visitor_id,profile_id,user_mobile,user_name,event_type,target_id,target_title,category,duration_seconds,page_path,created_at&event_type=in.(video_view,video_like,video_watch)&order=created_at.desc&limit=250`, { headers }).catch(() => null),
      fetch(`${SUPABASE_URL}/rest/v1/rpc/get_user_interest_summary`, { method: 'POST', headers, body: JSON.stringify({ p_limit: 150 }) }).catch(() => null),
      fetch(`${SUPABASE_URL}/rest/v1/profiles?select=id,full_name,mobile,registration_source&registration_source=ilike.*tube*&limit=300`, { headers }).catch(() => null)
    ]);

    let recordings = [];
    let channels = [{ id: 'CH_AAROGYAM_MAIN', name: 'Aarogyam India Official', handle: '@AAROGYAMINDIA', subscribe_url: 'https://www.youtube.com/@AAROGYAMINDIA?sub_confirmation=1', is_default: true }];
    let categories = [...rawCategories];
    let playlists = [];

    try {
      const localRec = JSON.parse(localStorage.getItem('AI_LOCAL_RECORDED_VIDEOS') || '[]');
      if (Array.isArray(localRec) && localRec.length > 0) recordings = localRec;
      const localCh = JSON.parse(localStorage.getItem('AI_LOCAL_CHANNELS') || '[]');
      if (Array.isArray(localCh) && localCh.length > 0) channels = localCh;
      const localCat = JSON.parse(localStorage.getItem('AI_LOCAL_MASTER_CATEGORIES') || '[]');
      if (Array.isArray(localCat) && localCat.length > 0) categories = Array.from(new Set([...categories, ...localCat]));
      const localPl = JSON.parse(localStorage.getItem('AI_LOCAL_PLAYLISTS') || '[]');
      if (Array.isArray(localPl) && localPl.length > 0) playlists = localPl;
    } catch (_) {}

    if (recRes && recRes.ok) {
      try {
        const j = await recRes.json();
        const srv = Array.isArray(j.recordings) ? j.recordings : (Array.isArray(j) ? j : []);
        if (srv.length > 0) {
          const srvMap = new Map(srv.map(r => [r.id, r]));
          const unsynced = recordings.filter(r => r && r.id && !srvMap.has(r.id));
          recordings = [...unsynced, ...srv];
        }
        if (Array.isArray(j.channels) && j.channels.length > 0) channels = j.channels;
        if (Array.isArray(j.master_categories) && j.master_categories.length > 0) categories = Array.from(new Set([...categories, ...j.master_categories]));
        if (Array.isArray(j.playlists) && j.playlists.length > 0) playlists = j.playlists;
      } catch (_) {}
    }

    rawRecordings = recordings;
    rawChannels = channels;
    rawCategories = categories;
    rawPlaylists = playlists;

    const dbStats = (statsRes && statsRes.ok) ? (await statsRes.json().catch(() => [])) : [];
    const shareRows = (videoSharesRes && videoSharesRes.ok) ? (await videoSharesRes.json().catch(() => [])) : [];
    const behaviorEvents = (behaviorRes && behaviorRes.ok) ? (await behaviorRes.json().catch(() => [])) : [];
    const interestSummary = (interestRes && interestRes.ok) ? (await interestRes.json().catch(() => [])) : [];
    const tubeProfiles = (profilesRes && profilesRes.ok) ? (await profilesRes.json().catch(() => [])) : [];

    return rebuildDerivedStudioData(recordings, dbStats, shareRows, behaviorEvents, interestSummary, tubeProfiles, true);
  }

  function rebuildDerivedStudioData(recordings, dbStats, shareRows, behaviorEvents, interestSummary, tubeProfiles, writeCache = true) {
    const shareByVid = {};
    let totalVideoShares = 0;
    if (Array.isArray(shareRows)) {
      totalVideoShares = shareRows.length;
      shareRows.forEach(r => {
        const src = String(r.landing_url || r.asset_id || '');
        const m = src.match(/[?&](?:vid|id|video|video_id|reel)=([^&]+)/i);
        if (m) {
          const k = decodeURIComponent(m[1]);
          shareByVid[k] = (shareByVid[k] || 0) + 1;
        }
      });
    }

    const statsMap = new Map();
    if (Array.isArray(dbStats)) {
      dbStats.forEach(s => { if (s && s.video_id) statsMap.set(s.video_id, s); });
    }

    const videos = [];
    const seenIds = new Set();

    recordings.forEach((r, idx) => {
      if (!r || !r.id) return;
      const vid = r.id;
      seenIds.add(vid);
      const ytId = r.youtube_id || extractYtId(r.video_url || r.youtube_url);
      const st = statsMap.get(vid) || (ytId ? statsMap.get(ytId) : null) || {};
      const views = Number(st.views || 0);
      const likes = Number(st.likes || 0);
      const comments = Number(st.comments_count || 0);
      const completions = Number(st.completions || 0);
      const watchSeconds = Number(st.total_watch_seconds || 0);
      const shares = Number(shareByVid[vid] || (ytId ? shareByVid[ytId] : 0) || 0);
      const thumb = r.thumbnail || (ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : DEFAULT_THUMB);
      const isShort = r.format === 'short_reel' || vid.startsWith('VID_S');

      videos.push({
        id: vid,
        index: idx,
        youtube_id: ytId,
        video_url: r.video_url || r.youtube_url || '',
        title: r.title || st.title || vid,
        description: r.description || '',
        speaker: r.speaker || 'आरोग्यम विशेषज्ञ',
        category: r.category || st.category || 'Agriculture',
        format: r.format || (isShort ? 'short_reel' : 'full_video'),
        isShort,
        duration: r.duration || (isShort ? '0:58' : '45m'),
        pinned: Boolean(r.pinned),
        priority: Number(r.priority || 50),
        thumb,
        views,
        likes,
        comments,
        completions,
        shares,
        watchSeconds,
        avgWatchSec: views > 0 ? Math.round(watchSeconds / views) : 0,
        lastViewedAt: st.last_viewed_at || null,
        raw: r
      });
    });

    const result = {
      videos,
      dbStats,
      shareRows,
      totalVideoShares,
      behaviorEvents: Array.isArray(behaviorEvents) ? behaviorEvents : [],
      interestSummary: Array.isArray(interestSummary) ? interestSummary : [],
      tubeLeadsCount: Array.isArray(tubeProfiles) ? tubeProfiles.length : 0,
      syncedAt: new Date().toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };

    if (writeCache) {
      try {
        sessionStorage.setItem(STUDIO_CACHE_KEY, JSON.stringify({
          ts: Date.now(),
          data: result,
          rawRecordings,
          rawChannels,
          rawCategories,
          rawPlaylists
        }));
      } catch (_) {}
    }

    return result;
  }

  async function saveRecordingsViaExistingEngine() {
    try {
      localStorage.setItem('AI_LOCAL_RECORDED_VIDEOS', JSON.stringify(rawRecordings));
      localStorage.setItem('AI_LOCAL_MASTER_CATEGORIES', JSON.stringify(rawCategories));
      localStorage.setItem('AI_LOCAL_CHANNELS', JSON.stringify(rawChannels));
      localStorage.setItem('AI_LOCAL_PLAYLISTS', JSON.stringify(rawPlaylists));
    } catch (_) {}

    const syncUrl = (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
      ? 'https://aarogyamindia.online/api/auto-sync-book'
      : '/api/auto-sync-book';

    try {
      const resp = await fetch(syncUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_webinar_recordings',
          recordings: rawRecordings,
          channels: rawChannels,
          master_categories: rawCategories,
          playlists: rawPlaylists
        })
      });
      const resJson = await resp.json().catch(() => ({}));
      if (resp.ok && resJson && resJson.success) {
        return { ok: true };
      }
      return { ok: false, error: resJson?.error || `HTTP ${resp.status}` };
    } catch (err) {
      return { ok: false, error: err?.message || 'Network Error' };
    }
  }

  function renderStudio() {
    if (!studioData) return;
    const { videos, totalVideoShares, behaviorEvents, interestSummary, tubeLeadsCount, syncedAt } = studioData;

    const totalViews = videos.reduce((s, v) => s + v.views, 0);
    const totalWatchSec = videos.reduce((s, v) => s + v.watchSeconds, 0);
    const totalLikes = videos.reduce((s, v) => s + v.likes, 0);
    const totalComments = videos.reduce((s, v) => s + v.comments, 0);
    const totalCompletions = videos.reduce((s, v) => s + v.completions, 0);

    const topWatched = [...videos].sort((a, b) => (b.views - a.views) || (b.watchSeconds - a.watchSeconds)).slice(0, 5);
    const leastWatched = [...videos].sort((a, b) => (a.views - b.views) || (a.watchSeconds - b.watchSeconds)).slice(0, 5);

    const catMap = {};
    videos.forEach(v => {
      const c = v.category || 'Agriculture';
      if (!catMap[c]) catMap[c] = { category: c, count: 0, views: 0, watchSeconds: 0, likes: 0 };
      catMap[c].count++;
      catMap[c].views += v.views;
      catMap[c].watchSeconds += v.watchSeconds;
      catMap[c].likes += v.likes;
    });
    const catList = Object.values(catMap).sort((a, b) => b.views - a.views);

    let contentList = [...videos];
    if (formatFilter === 'shorts') contentList = contentList.filter(v => v.isShort || v.format === 'both');
    else if (formatFilter === 'full') contentList = contentList.filter(v => !v.isShort || v.format === 'both');

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      contentList = contentList.filter(v =>
        v.title.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.speaker.toLowerCase().includes(q)
      );
    }

    if (sortMode === 'views_desc') contentList.sort((a, b) => b.views - a.views || b.watchSeconds - a.watchSeconds);
    else if (sortMode === 'views_asc') contentList.sort((a, b) => a.views - b.views || a.watchSeconds - b.watchSeconds);
    else if (sortMode === 'watch_desc') contentList.sort((a, b) => b.watchSeconds - a.watchSeconds || b.views - a.views);
    else if (sortMode === 'likes_desc') contentList.sort((a, b) => b.likes - a.likes || b.views - a.views);
    else if (sortMode === 'order') contentList.sort((a, b) => a.index - b.index);

    const detailVideo = detailVideoId ? videos.find(v => v.id === detailVideoId) : null;
    const editVideo = editVideoId ? rawRecordings.find(v => v.id === editVideoId) : null;

    const tabBtnStyle = (id) =>
      `padding:9px 14px; border-radius:10px; font-weight:800; font-size:0.82rem; cursor:pointer; border:1px solid ${activeSubTab === id ? '#ef4444' : '#334155'}; background:${activeSubTab === id ? 'linear-gradient(135deg,#dc2626,#991b1b)' : '#1e293b'}; color:${activeSubTab === id ? '#fff' : '#cbd5e1'}; display:inline-flex; align-items:center; gap:6px; white-space:nowrap;`;

    root.innerHTML = `
      <style>
        .yt-studio-wrap { display:flex; flex-direction:column; gap:16px; max-width:100%; overflow-x:hidden; }
        .yt-studio-card { background:#0f172a; border:1px solid #1e293b; border-radius:14px; padding:14px; }
        .yt-vid-row { background:#111827; border:1px solid #1f2937; border-radius:12px; padding:12px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; transition:border-color 0.2s; }
        .yt-vid-row:hover { border-color:#ef4444; }
        .yt-vid-main { display:flex; align-items:flex-start; gap:12px; flex:1 1 280px; min-width:0; cursor:pointer; }
        .yt-vid-thumb { width:108px; height:62px; object-fit:cover; border-radius:8px; flex-shrink:0; background:#1e293b; }
        .yt-vid-title { font-weight:800; color:#f8fafc; font-size:0.9rem; line-height:1.3; word-break:break-word; }
        .yt-vid-desc { font-size:0.75rem; color:#94a3b8; margin-top:3px; display:-webkit-box; -webkit-line-clamp:1; -webkit-box-orient:vertical; overflow:hidden; word-break:break-word; }
        .yt-vid-metrics { display:flex; flex-wrap:wrap; gap:10px; align-items:center; font-size:0.78rem; }
        .yt-metric-chip { background:#1e293b; padding:4px 8px; border-radius:8px; font-weight:800; display:inline-flex; align-items:center; gap:4px; }
        .yt-vid-actions { display:flex; gap:6px; flex-wrap:wrap; align-items:center; flex-shrink:0; }
        .yt-modal-backdrop { position:fixed; inset:0; background:rgba(0,0,0,0.75); backdrop-filter:blur(4px); z-index:10050; display:flex; justify-content:center; align-items:center; padding:12px; }
        .yt-modal-box { width:100%; max-width:640px; max-height:92vh; overflow-y:auto; background:#0f172a; border:1.5px solid #334155; border-radius:16px; padding:18px; color:#f8fafc; box-shadow:0 20px 50px rgba(0,0,0,0.6); }
        @media (max-width:640px) {
          .yt-vid-thumb { width:88px; height:52px; }
          .yt-vid-actions { width:100%; justify-content:flex-start; border-top:1px dashed #1f2937; padding-top:8px; }
        }
      </style>

      <div class="yt-studio-wrap">
        <!-- YOUTUBE STUDIO TOP HEADER -->
        <div style="background:linear-gradient(135deg, #18181b 0%, #0f172a 100%); border:1.5px solid rgba(239,68,68,0.45); border-radius:16px; padding:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div style="display:flex; align-items:center; gap:12px;">
            <div style="width:44px; height:44px; border-radius:12px; background:#ef4444; color:#fff; display:flex; align-items:center; justify-content:center; font-size:1.3rem; flex-shrink:0;">▶</div>
            <div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <h2 style="margin:0; font-size:1.2rem; font-weight:900; color:#f8fafc;">AarogyamTube Studio</h2>
                <span style="background:rgba(16,185,129,0.18); color:#34d399; border:1px solid rgba(16,185,129,0.35); padding:2px 8px; border-radius:20px; font-size:0.68rem; font-weight:800;">● सिंक: ${syncedAt}</span>
              </div>
              <div style="font-size:0.76rem; color:#94a3b8; margin-top:2px;">एक ही जगह — अपलोड, एडिट, वीडियो डिटेल्स व असली व्यूज/वॉच टाइम/लाइक</div>
            </div>
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="btn_studio_upload" style="background:#ef4444; color:#fff; border:none; border-radius:8px; padding:8px 14px; font-weight:800; font-size:0.8rem; cursor:pointer;">➕ अपलोड / नया वीडियो</button>
            <button type="button" id="btn_studio_refresh" style="background:#2563eb; color:#fff; border:none; border-radius:8px; padding:8px 12px; font-weight:800; font-size:0.8rem; cursor:pointer;">🔄 ताज़ा करें</button>
            <a href="#page-studio" data-route="page-studio" style="background:#1e293b; border:1px solid #38bdf8; color:#38bdf8; border-radius:8px; padding:8px 12px; font-weight:800; font-size:0.8rem; text-decoration:none;">🌐 Page Studio ↗</a>
            <a href="/tube.html" target="_blank" style="background:#1e293b; border:1px solid #334155; color:#cbd5e1; border-radius:8px; padding:8px 12px; font-weight:800; font-size:0.8rem; text-decoration:none;">📺 Live Portal</a>
          </div>
        </div>

        <!-- CHANNEL ANALYTICS KPI STRIP -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(145px, 1fr)); gap:10px;">
          <div class="yt-studio-card" style="border-color:rgba(56,189,248,0.3);">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">👁️ कुल असली व्यूज</div>
            <div style="font-size:1.5rem; font-weight:900; color:#38bdf8;">${totalViews.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.68rem; color:#64748b;">पब्लिक: 1000+ बेस</div>
          </div>
          <div class="yt-studio-card" style="border-color:rgba(16,185,129,0.3);">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">⏱️ कुल वॉच टाइम</div>
            <div style="font-size:1.5rem; font-weight:900; color:#10b981;">${fmtSecs(totalWatchSec)}</div>
            <div style="font-size:0.68rem; color:#64748b;">औसत ${totalViews > 0 ? Math.round(totalWatchSec / totalViews) : 0}s/व्यू</div>
          </div>
          <div class="yt-studio-card" style="border-color:rgba(244,63,94,0.3);">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">❤️ कुल असली लाइक्स</div>
            <div style="font-size:1.5rem; font-weight:900; color:#f43f5e;">${totalLikes.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.68rem; color:#64748b;">पब्लिक: 10+ बेस</div>
          </div>
          <div class="yt-studio-card" style="border-color:rgba(245,158,11,0.3);">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">🚀 वीडियो शेयर्स</div>
            <div style="font-size:1.5rem; font-weight:900; color:#f59e0b;">${totalVideoShares.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.68rem; color:#64748b;">WhatsApp / Social</div>
          </div>
          <div class="yt-studio-card" style="border-color:rgba(168,85,247,0.3);">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">💬 कुल कमेंट्स</div>
            <div style="font-size:1.5rem; font-weight:900; color:#a855f7;">${totalComments.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.68rem; color:#64748b;">पूर्ण दृश्य: ${totalCompletions}</div>
          </div>
          <div class="yt-studio-card" style="border-color:rgba(59,130,246,0.3);">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">📱 Tube लीड्स</div>
            <div style="font-size:1.5rem; font-weight:900; color:#60a5fa;">${tubeLeadsCount}</div>
            <div style="font-size:0.68rem; color:#64748b;">कुल वीडियो: ${videos.length}</div>
          </div>
        </div>

        <!-- STUDIO SUB-TABS -->
        <div style="display:flex; gap:8px; flex-wrap:wrap; background:#0f172a; padding:8px; border-radius:12px; border:1px solid #1e293b;">
          <button type="button" class="studio-tab-btn" data-tab="content" style="${tabBtnStyle('content')}">🎬 1. Content (अपलोड, एडिट व आँकड़े)</button>
          <button type="button" class="studio-tab-btn" data-tab="overview" style="${tabBtnStyle('overview')}">📊 2. डैशबोर्ड (Top vs कम देखे गए)</button>
          <button type="button" class="studio-tab-btn" data-tab="audience" style="${tabBtnStyle('audience')}">👥 3. किसने देखा / Like व रुचि</button>
        </div>

        <!-- TAB 1: CONTENT (ALL-IN-ONE MOBILE-RESPONSIVE LIST + CLICK FOR DETAIL + EDIT + UPLOAD) -->
        ${activeSubTab === 'content' ? `
          <div class="yt-studio-card">
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px; align-items:center;">
              <input type="text" id="studio_search" value="${esc(searchQuery)}" placeholder="🔍 वीडियो नाम, ID, विषय खोजें..." style="flex:1; min-width:200px; background:#1e293b; color:#fff; border:1px solid #334155; padding:8px 12px; border-radius:8px; font-size:0.84rem;" />
              <select id="studio_format" style="background:#1e293b; color:#fff; border:1px solid #334155; padding:8px 10px; border-radius:8px; font-size:0.8rem; font-weight:700;">
                <option value="all" ${formatFilter === 'all' ? 'selected' : ''}>सभी फॉर्मेट (${videos.length})</option>
                <option value="full" ${formatFilter === 'full' ? 'selected' : ''}>🎬 मास्टरक्लास</option>
                <option value="shorts" ${formatFilter === 'shorts' ? 'selected' : ''}>⚡ रील्स / शॉर्ट्स</option>
              </select>
              <select id="studio_sort" style="background:#1e293b; color:#fff; border:1px solid #334155; padding:8px 10px; border-radius:8px; font-size:0.8rem; font-weight:700;">
                <option value="views_desc" ${sortMode === 'views_desc' ? 'selected' : ''}>🔥 सबसे ज़्यादा व्यूज</option>
                <option value="views_asc" ${sortMode === 'views_asc' ? 'selected' : ''}>📉 सबसे कम व्यूज</option>
                <option value="watch_desc" ${sortMode === 'watch_desc' ? 'selected' : ''}>⏱️ सबसे ज़्यादा वॉच टाइम</option>
                <option value="likes_desc" ${sortMode === 'likes_desc' ? 'selected' : ''}>❤️ सबसे ज़्यादा लाइक्स</option>
                <option value="order" ${sortMode === 'order' ? 'selected' : ''}>📋 अपलोड क्रम</option>
              </select>
            </div>

            <div style="display:flex; flex-direction:column; gap:10px;">
              ${contentList.length === 0 ? `
                <div style="padding:24px; text-align:center; color:#94a3b8;">कोई वीडियो नहीं मिला।</div>
              ` : contentList.map(v => `
                <div class="yt-vid-row">
                  <div class="yt-vid-main studio-open-detail" data-vid="${esc(v.id)}" title="क्लिक करके पूरी डिटेल व दर्शक देखें">
                    <img src="${esc(v.thumb)}" class="yt-vid-thumb" onerror="this.src='${DEFAULT_THUMB}'" />
                    <div style="flex:1; min-width:0;">
                      <div class="yt-vid-title">${esc(v.title)}</div>
                      ${v.description ? `<div class="yt-vid-desc">${esc(v.description)}</div>` : ''}
                      <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-top:5px; font-size:0.72rem; color:#94a3b8;">
                        <span style="background:${v.isShort ? 'rgba(244,63,94,0.18)' : 'rgba(59,130,246,0.18)'}; color:${v.isShort ? '#fca5a5' : '#93c5fd'}; padding:1px 6px; border-radius:4px; font-weight:800;">${v.isShort ? '⚡ Reel' : '🎬 Full'}</span>
                        <span>${esc(v.category)}</span>
                        <span>• ${esc(v.duration)}</span>
                        ${v.pinned ? '<span style="color:#60a5fa;font-weight:800;">📌 Pinned</span>' : ''}
                      </div>
                    </div>
                  </div>

                  <div class="yt-vid-metrics">
                    <span class="yt-metric-chip" style="color:#38bdf8;" title="असली व्यूज">👁️ ${v.views}</span>
                    <span class="yt-metric-chip" style="color:#10b981;" title="वॉच टाइम">⏱️ ${fmtSecs(v.watchSeconds)}</span>
                    <span class="yt-metric-chip" style="color:#f43f5e;" title="लाइक्स">❤️ ${v.likes}</span>
                    <span class="yt-metric-chip" style="color:#f59e0b;" title="शेयर्स">🚀 ${v.shares}</span>
                    <span class="yt-metric-chip" style="color:#a855f7;" title="कमेंट्स">💬 ${v.comments}</span>
                  </div>

                  <div class="yt-vid-actions">
                    <button type="button" class="studio-open-detail" data-vid="${esc(v.id)}" style="background:#1e3a8a; color:#fff; border:1px solid #3b82f6; border-radius:7px; padding:6px 10px; font-size:0.76rem; font-weight:800; cursor:pointer;">📊 डिटेल</button>
                    <button type="button" class="studio-edit-vid" data-vid="${esc(v.id)}" style="background:#1e293b; color:#60a5fa; border:1px solid #3b82f6; border-radius:7px; padding:6px 10px; font-size:0.76rem; font-weight:800; cursor:pointer;">✏️ एडिट</button>
                    <a href="/tube.html?vid=${encodeURIComponent(v.id)}" target="_blank" style="background:#1e293b; color:#34d399; border:1px solid #10b981; border-radius:7px; padding:6px 10px; font-size:0.76rem; font-weight:800; text-decoration:none;">▶</a>
                    <button type="button" class="studio-del-vid" data-vid="${esc(v.id)}" style="background:rgba(239,68,68,0.15); color:#f87171; border:1px solid #ef4444; border-radius:7px; padding:6px 9px; font-size:0.76rem; font-weight:800; cursor:pointer;">🗑️</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- TAB 2: STUDIO DASHBOARD (TOP VS LEAST WATCHED & CATEGORY RANKING) -->
        ${activeSubTab === 'overview' ? `
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:14px;">
            <div class="yt-studio-card" style="border-color:rgba(16,185,129,0.35);">
              <h3 style="margin:0 0 10px 0; font-size:0.96rem; color:#4ade80;">🔥 सबसे ज़्यादा देखे गए (Top 5)</h3>
              ${topWatched.map((v, i) => `
                <div class="studio-open-detail" data-vid="${esc(v.id)}" style="display:flex; align-items:center; gap:10px; padding:8px 4px; border-bottom:1px dashed #1e293b; cursor:pointer;">
                  <strong style="color:#38bdf8; min-width:22px;">#${i + 1}</strong>
                  <img src="${esc(v.thumb)}" style="width:48px; height:32px; object-fit:cover; border-radius:6px; flex-shrink:0;" onerror="this.src='${DEFAULT_THUMB}'" />
                  <div style="flex:1; min-width:0;">
                    <div style="font-weight:700; color:#f8fafc; font-size:0.8rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(v.title)}</div>
                    <div style="font-size:0.7rem; color:#94a3b8;">👁️ ${v.views} • ⏱️ ${fmtSecs(v.watchSeconds)} • ❤️ ${v.likes} • 💬 ${v.comments}</div>
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="yt-studio-card" style="border-color:rgba(245,158,11,0.35);">
              <h3 style="margin:0 0 10px 0; font-size:0.96rem; color:#fbbf24;">📉 सबसे कम देखे गए (Bottom 5)</h3>
              ${leastWatched.map((v, i) => `
                <div class="studio-open-detail" data-vid="${esc(v.id)}" style="display:flex; align-items:center; gap:10px; padding:8px 4px; border-bottom:1px dashed #1e293b; cursor:pointer;">
                  <strong style="color:#fbbf24; min-width:22px;">#${i + 1}</strong>
                  <img src="${esc(v.thumb)}" style="width:48px; height:32px; object-fit:cover; border-radius:6px; flex-shrink:0;" onerror="this.src='${DEFAULT_THUMB}'" />
                  <div style="flex:1; min-width:0;">
                    <div style="font-weight:700; color:#e2e8f0; font-size:0.8rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(v.title)}</div>
                    <div style="font-size:0.7rem; color:#94a3b8;">👁️ ${v.views} • ⏱️ ${fmtSecs(v.watchSeconds)} • ❤️ ${v.likes}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="yt-studio-card">
            <h3 style="margin:0 0 10px 0; font-size:0.96rem; color:#f8fafc;">📊 श्रेणी-वार प्रदर्शन (Category Breakdown)</h3>
            <div class="admin-table-wrapper">
              <table class="admin-table" style="font-size:0.82rem;">
                <thead><tr><th>श्रेणी</th><th>वीडियो</th><th>👁️ व्यूज</th><th>⏱️ वॉच टाइम</th><th>❤️ लाइक्स</th></tr></thead>
                <tbody>
                  ${catList.map(c => `
                    <tr>
                      <td><strong>${esc(c.category)}</strong></td>
                      <td>${c.count}</td>
                      <td><strong style="color:#38bdf8;">${c.views}</strong></td>
                      <td><strong style="color:#10b981;">${fmtSecs(c.watchSeconds)}</strong></td>
                      <td><strong style="color:#f43f5e;">${c.likes}</strong></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : ''}

        <!-- TAB 3: AUDIENCE & LIKES FEED -->
        ${activeSubTab === 'audience' ? `
          <div class="yt-studio-card">
            <h3 style="margin:0 0 8px 0; font-size:0.98rem; color:#4ade80;">👥 किस यूज़र ने कौन-सा वीडियो देखा / Like किया व रुचि</h3>
            ${interestSummary.length === 0 ? `
              <div class="admin-empty-sm" style="margin-bottom:12px;">यूज़र व्यवहार सिंक के लिए <code>database/16_user_behavior_and_analytics_rpc.sql</code> आवश्यक है।</div>
            ` : `
              <div class="admin-table-wrapper" style="max-height:300px; overflow:auto; margin-bottom:16px;">
                <table class="admin-table" style="font-size:0.8rem;">
                  <thead><tr><th>दर्शक</th><th>रुचि</th><th>देखे</th><th>❤️ Like</th><th>⏱️ समय</th><th>संपर्क</th></tr></thead>
                  <tbody>
                    ${interestSummary.map(u => {
                      const mob = String(u.user_mobile || '').replace(/\D/g, '').slice(-10);
                      return `
                        <tr>
                          <td><strong>${esc(u.user_name || u.user_key)}</strong><br><small style="color:#64748b;">${mob || esc(u.user_key)}</small></td>
                          <td><span class="admin-pill">${esc(u.top_category || 'General')}</span></td>
                          <td><strong style="color:#38bdf8;">${u.videos_viewed || 0}</strong></td>
                          <td><strong style="color:#f43f5e;">${u.videos_liked || 0}</strong></td>
                          <td><strong style="color:#10b981;">${fmtSecs(u.total_seconds || 0)}</strong></td>
                          <td>${mob ? `<a href="https://wa.me/91${mob}" target="_blank" class="admin-button small-button" style="background:#16a34a;color:#fff;padding:3px 8px;font-size:0.72rem;text-decoration:none;">💬 WA</a>` : 'Guest'}</td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}

            <h4 style="margin:8px 0; font-size:0.9rem; color:#93c5fd;">👁️ ताज़ा वीडियो दर्शक व लाइक्स</h4>
            ${behaviorEvents.length === 0 ? `
              <div class="admin-empty-sm">अभी कोई ताज़ा वीडियो गतिविधि दर्ज नहीं हुई है।</div>
            ` : `
              <div class="admin-table-wrapper" style="max-height:320px; overflow:auto;">
                <table class="admin-table" style="font-size:0.78rem;">
                  <thead><tr><th>यूज़र</th><th>एक्शन</th><th>वीडियो</th><th>समय</th><th>कब</th></tr></thead>
                  <tbody>
                    ${behaviorEvents.slice(0, 50).map(ev => {
                      const lbl = ev.event_type === 'video_like' ? '❤️ Like' : (ev.event_type === 'video_watch' ? '⏱️ Watch' : '👁️ View');
                      const dt = ev.created_at ? new Date(ev.created_at).toLocaleString('hi-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
                      return `
                        <tr>
                          <td><strong>${esc(ev.user_name || ev.user_mobile || ev.visitor_id || 'अतिथि')}</strong></td>
                          <td><strong>${lbl}</strong></td>
                          <td>${esc(ev.target_title || ev.target_id)}</td>
                          <td>${ev.duration_seconds > 0 ? ev.duration_seconds + 's' : '-'}</td>
                          <td><small style="color:#64748b;">${dt}</small></td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        ` : ''}
      </div>

      <!-- VIDEO DETAIL INSPECTOR MODAL (OPENS ON ROW CLICK) -->
      ${detailVideo ? (() => {
        const vidEvents = behaviorEvents.filter(ev => ev.target_id === detailVideo.id || ev.target_title === detailVideo.title);
        return `
          <div class="yt-modal-backdrop" id="yt_detail_backdrop">
            <div class="yt-modal-box">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; border-bottom:1px solid #1e293b; padding-bottom:12px; margin-bottom:14px;">
                <div style="display:flex; gap:12px; align-items:center; min-width:0;">
                  <img src="${esc(detailVideo.thumb)}" style="width:96px; height:56px; object-fit:cover; border-radius:8px; flex-shrink:0;" onerror="this.src='${DEFAULT_THUMB}'" />
                  <div style="min-width:0;">
                    <h3 style="margin:0; font-size:1.05rem; color:#fff; line-height:1.3;">${esc(detailVideo.title)}</h3>
                    <div style="font-size:0.75rem; color:#94a3b8; margin-top:4px;">ID: ${esc(detailVideo.id)} • ${esc(detailVideo.category)} • ⏱️ ${esc(detailVideo.duration)}</div>
                  </div>
                </div>
                <button type="button" id="btn_close_detail_modal" style="background:#1e293b; border:none; color:#fff; width:32px; height:32px; border-radius:50%; font-size:1.1rem; cursor:pointer; flex-shrink:0;">✕</button>
              </div>

              ${detailVideo.description ? `<p style="font-size:0.82rem; color:#cbd5e1; background:#1e293b; padding:10px; border-radius:8px; margin:0 0 14px 0;">${esc(detailVideo.description)}</p>` : ''}

              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:8px; margin-bottom:14px;">
                <div style="background:#1e293b; padding:10px; border-radius:10px; text-align:center;">
                  <div style="font-size:0.7rem; color:#94a3b8;">👁️ असली व्यूज</div>
                  <div style="font-size:1.3rem; font-weight:900; color:#38bdf8;">${detailVideo.views}</div>
                  <div style="font-size:0.65rem; color:#64748b;">Public: ${(1000 + detailVideo.views).toLocaleString('en-IN')}</div>
                </div>
                <div style="background:#1e293b; padding:10px; border-radius:10px; text-align:center;">
                  <div style="font-size:0.7rem; color:#94a3b8;">⏱️ वॉच टाइम</div>
                  <div style="font-size:1.3rem; font-weight:900; color:#10b981;">${fmtSecs(detailVideo.watchSeconds)}</div>
                  <div style="font-size:0.65rem; color:#64748b;">औसत ${detailVideo.avgWatchSec}s</div>
                </div>
                <div style="background:#1e293b; padding:10px; border-radius:10px; text-align:center;">
                  <div style="font-size:0.7rem; color:#94a3b8;">❤️ लाइक्स</div>
                  <div style="font-size:1.3rem; font-weight:900; color:#f43f5e;">${detailVideo.likes}</div>
                  <div style="font-size:0.65rem; color:#64748b;">Public: ${(10 + detailVideo.likes).toLocaleString('en-IN')}</div>
                </div>
                <div style="background:#1e293b; padding:10px; border-radius:10px; text-align:center;">
                  <div style="font-size:0.7rem; color:#94a3b8;">🚀 शेयर्स / 💬 कमेंट</div>
                  <div style="font-size:1.3rem; font-weight:900; color:#f59e0b;">${detailVideo.shares} / ${detailVideo.comments}</div>
                  <div style="font-size:0.65rem; color:#64748b;">100% पूरा: ${detailVideo.completions}</div>
                </div>
              </div>

              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
                <button type="button" id="btn_detail_edit_video" data-vid="${esc(detailVideo.id)}" style="background:#2563eb; color:#fff; border:none; border-radius:8px; padding:8px 14px; font-weight:800; font-size:0.82rem; cursor:pointer;">✏️ वीडियो एडिट करें</button>
                <a href="/tube.html?vid=${encodeURIComponent(detailVideo.id)}" target="_blank" style="background:#059669; color:#fff; border-radius:8px; padding:8px 14px; font-weight:800; font-size:0.82rem; text-decoration:none;">▶ पोर्टल पर चलाएं</a>
              </div>

              <h4 style="margin:0 0 8px 0; font-size:0.86rem; color:#93c5fd;">👥 इस वीडियो को देखने / Like करने वाले यूज़र्स (${vidEvents.length})</h4>
              ${vidEvents.length === 0 ? `
                <div style="font-size:0.78rem; color:#64748b; padding:10px; background:#1e293b; border-radius:8px;">इस वीडियो पर अभी कोई व्यक्तिगत दर्शक रिकॉर्ड नहीं मिला।</div>
              ` : `
                <div class="admin-table-wrapper" style="max-height:200px; overflow:auto;">
                  <table class="admin-table" style="font-size:0.76rem;">
                    <thead><tr><th>यूज़र</th><th>एक्शन</th><th>समय</th><th>तारीख</th></tr></thead>
                    <tbody>
                      ${vidEvents.map(ev => `
                        <tr>
                          <td><strong>${esc(ev.user_name || ev.user_mobile || ev.visitor_id || 'अतिथि')}</strong></td>
                          <td>${ev.event_type === 'video_like' ? '❤️ Like' : (ev.event_type === 'video_watch' ? '⏱️ Watch' : '👁️ View')}</td>
                          <td>${ev.duration_seconds > 0 ? ev.duration_seconds + 's' : '-'}</td>
                          <td>${ev.created_at ? new Date(ev.created_at).toLocaleString('hi-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              `}
            </div>
          </div>
        `;
      })() : ''}

      <!-- MOBILE-RESPONSIVE UPLOAD / EDIT VIDEO MODAL (100% MATCHING WEBINAR HUB FIELDS) -->
      ${showUploadModal ? (() => {
        const curFormat = editVideo?.format || (editVideo && editVideo.id?.startsWith('VID_S') ? 'short_reel' : 'both');
        const curPlatform = editVideo?.platform || 'youtube';
        const curChannel = editVideo?.channel_id || rawChannels[0]?.id || 'CH_AAROGYAM_MAIN';
        const isCustomCat = Boolean(editVideo?.category && !rawCategories.includes(editVideo.category));
        const curCat = isCustomCat ? 'custom' : (editVideo?.category || rawCategories[0] || 'Crop Protection');
        const assignedPl = editVideo ? rawPlaylists.find(p => Array.isArray(p.video_ids) && p.video_ids.includes(editVideo.id)) : null;
        const curPl = assignedPl ? assignedPl.id : '';
        const curOrderType = editVideo?.order_type || (editVideo?.pinned ? 'pinned' : 'normal');
        const curPriority = editVideo?.priority ?? (editVideo?.pinned ? 100 : 50);
        const curAccess = editVideo?.access_tier || 'all';
        let curThumbType = 'auto';
        if (editVideo?.thumbnail && editVideo.thumbnail.includes('aarogyamtube-default-thumb')) curThumbType = 'aarogyamtube_mono';
        else if (customThumbDataUrl) curThumbType = 'custom_upload';
        else if (editVideo?.thumbnail && !editVideo.thumbnail.includes('img.youtube.com')) curThumbType = 'custom_url';
        const curThumbUrl = curThumbType === 'custom_url' ? (editVideo?.thumbnail || '') : '';
        const ytInit = extractYtId(editVideo?.video_url || editVideo?.youtube_url || '');
        const initPreviewImg = customThumbDataUrl || (curThumbType === 'aarogyamtube_mono' ? DEFAULT_THUMB : (curThumbUrl || (ytInit ? `https://img.youtube.com/vi/${ytInit}/hqdefault.jpg` : DEFAULT_THUMB)));
        const initTitle = editVideo?.title || 'शीर्षक यहाँ दिखेगा...';
        const initDuration = editVideo?.duration || (curFormat === 'short_reel' ? '0:58' : '45:00');
        const initSpeaker = editVideo?.speaker || 'आरोग्यम कृषि विशेषज्ञ';

        return `
        <div class="yt-modal-backdrop" id="yt_edit_backdrop">
          <div class="yt-modal-box" style="padding:0; display:flex; flex-direction:column; overflow:hidden;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #334155; padding:14px 18px; background:#0f172a; flex-shrink:0;">
              <h3 style="margin:0; font-size:1.05rem; font-weight:800; color:#fff;">${editVideo ? '✏️ वीडियो / रील एडिट करें' : '🎬 नई रील / वीडियो जोड़ें'}</h3>
              <button type="button" id="btn_close_edit_modal" style="background:rgba(255,255,255,0.1); border:none; color:#fff; width:32px; height:32px; border-radius:50%; font-size:1.1rem; cursor:pointer;">✕</button>
            </div>

            <form id="yt_studio_video_form" style="display:flex; flex-direction:column; flex:1; overflow:hidden;">
              <div style="padding:16px 18px; overflow-y:auto; display:grid; gap:12px; flex:1;">
                <!-- Format & Platform -->
                <div style="display:grid; grid-template-columns:1.2fr 0.8fr; gap:10px;">
                  <div>
                    <label class="admin-label">फॉर्मेट (Format): *</label>
                    <select id="st_vid_format" class="admin-select" style="width:100%;">
                      <option value="both" ${curFormat === 'both' ? 'selected' : ''}>🌟 Dual Format (16:9 + 9:16 दोनों जगह)</option>
                      <option value="short_reel" ${curFormat === 'short_reel' ? 'selected' : ''}>📱 9:16 Short / Reel (केवल रील)</option>
                      <option value="full_video" ${(curFormat === 'full_video' || curFormat === 'masterclass') ? 'selected' : ''}>🖥️ 16:9 Masterclass (केवल फुल वीडियो)</option>
                    </select>
                  </div>
                  <div>
                    <label class="admin-label">प्लेटफॉर्म (Platform): *</label>
                    <select id="st_vid_platform" class="admin-select" style="width:100%;">
                      <option value="youtube" ${curPlatform === 'youtube' ? 'selected' : ''}>🔴 YouTube</option>
                      <option value="instagram" ${curPlatform === 'instagram' ? 'selected' : ''}>📷 Instagram</option>
                      <option value="facebook" ${curPlatform === 'facebook' ? 'selected' : ''}>📘 Facebook</option>
                    </select>
                  </div>
                </div>

                <!-- YouTube Channel Preset -->
                <div>
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <label class="admin-label" style="margin:0;">📺 YouTube चैनल (Channel Preset):</label>
                    <a href="#all-webinars" data-route="all-webinars" style="color:#60a5fa; font-size:0.72rem; font-weight:700; text-decoration:none;">⚙️ चैनल/प्लेलिस्ट प्रबंधक</a>
                  </div>
                  <select id="st_vid_channel" class="admin-select" style="width:100%;">
                    ${rawChannels.map(ch => `<option value="${esc(ch.id)}" ${curChannel === ch.id ? 'selected' : ''}>${esc(ch.name)} (${esc(ch.handle || '')})${ch.is_default ? ' ⭐ Default' : ''}</option>`).join('')}
                  </select>
                </div>

                <!-- URL -->
                <div>
                  <label class="admin-label">Video / Reel URL Link: *</label>
                  <input type="url" id="st_vid_url" class="admin-input" required value="${esc(editVideo?.video_url || editVideo?.youtube_url || '')}" placeholder="https://youtube.com/watch?v=... या https://youtube.com/shorts/..." style="width:100%;" />
                </div>

                <!-- Title -->
                <div>
                  <label class="admin-label">वीडियो का मुख्य शीर्षक (Title): *</label>
                  <input type="text" id="st_vid_title" class="admin-input" required value="${esc(editVideo?.title || '')}" placeholder="उदा. सोयाबीन में इल्ली का 1-स्प्रे रामबाण इलाज" style="width:100%; font-weight:700;" />
                </div>

                <!-- Description -->
                <div>
                  <label class="admin-label">विवरण (Description / Caption):</label>
                  <textarea id="st_vid_desc" class="admin-input" rows="2" placeholder="वीडियो या रील के बारे में संक्षिप्त जानकारी..." style="width:100%;">${esc(editVideo?.description || '')}</textarea>
                </div>

                <!-- Category & Playlist -->
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                  <div>
                    <label class="admin-label">विषय / श्रेणी (Category): *</label>
                    <select id="st_vid_category" class="admin-select" style="width:100%;">
                      ${rawCategories.map(c => `<option value="${esc(c)}" ${curCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                      <option value="custom" ${isCustomCat ? 'selected' : ''}>+ नई श्रेणी लिखें</option>
                    </select>
                    <input type="text" id="st_vid_custom_cat" class="admin-input" value="${esc(isCustomCat ? editVideo.category : '')}" placeholder="नई श्रेणी का नाम लिखें..." style="width:100%; display:${isCustomCat ? 'block' : 'none'}; margin-top:6px;" />
                  </div>
                  <div>
                    <label class="admin-label">प्लेलिस्ट में जोड़ें (Playlist):</label>
                    <select id="st_vid_playlist" class="admin-select" style="width:100%;">
                      <option value="">(कोई प्लेलिस्ट नहीं)</option>
                      ${rawPlaylists.map(pl => `<option value="${esc(pl.id)}" ${curPl === pl.id ? 'selected' : ''}>${esc(pl.title)}</option>`).join('')}
                    </select>
                  </div>
                </div>

                <!-- Duration & Speaker -->
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                  <div>
                    <label class="admin-label">अवधि (Duration):</label>
                    <input type="text" id="st_vid_duration" class="admin-input" placeholder="उदा. 0:58 या 45:00" value="${esc(initDuration)}" style="width:100%;" />
                  </div>
                  <div>
                    <label class="admin-label">विशेषज्ञ / वक्ता (Speaker):</label>
                    <input type="text" id="st_vid_speaker" class="admin-input" value="${esc(initSpeaker)}" style="width:100%;" />
                  </div>
                </div>

                <!-- Priority & Pinning Box -->
                <div style="background:rgba(30,41,59,0.75); border:1px solid #3b82f6; border-radius:10px; padding:12px;">
                  <div style="font-size:0.8rem; font-weight:800; color:#60a5fa; margin-bottom:8px;">⚡ प्राथमिकता व सीक्वेंसिंग (Priority &amp; Pinning):</div>
                  <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div>
                      <label class="admin-label">सीक्वेंस मोड (Order Type):</label>
                      <select id="st_vid_order_type" class="admin-select" style="width:100%;">
                        <option value="normal" ${curOrderType === 'normal' ? 'selected' : ''}>⏱️ Normal (तारीख अनुसार)</option>
                        <option value="pinned" ${curOrderType === 'pinned' ? 'selected' : ''}>📌 Pinned Video (हमेशा टॉप पर)</option>
                        <option value="priority" ${curOrderType === 'priority' ? 'selected' : ''}>🔢 Priority Score (1-100 अंक)</option>
                        <option value="random" ${curOrderType === 'random' ? 'selected' : ''}>🎲 Random Shuffle (रैंडम)</option>
                      </select>
                    </div>
                    <div>
                      <label class="admin-label">प्राथमिकता अंक (Priority 1-100):</label>
                      <input type="number" id="st_vid_priority" class="admin-input" min="0" max="100" value="${curPriority}" style="width:100%;" />
                    </div>
                  </div>
                  <div style="margin-top:8px; display:flex; align-items:center; gap:8px;">
                    <input type="checkbox" id="st_vid_pinned" ${editVideo?.pinned ? 'checked' : ''} style="width:18px; height:18px; accent-color:#3b82f6; cursor:pointer;" />
                    <label for="st_vid_pinned" style="font-size:0.82rem; color:#f8fafc; cursor:pointer; font-weight:700;">📌 इस वीडियो को सबसे ऊपर पिन रखें (Pin this Video to Top)</label>
                  </div>
                </div>

                <!-- Access Tier -->
                <div>
                  <label class="admin-label">विजिबिलिटी / एक्सेस (Access):</label>
                  <select id="st_vid_access" class="admin-select" style="width:100%;">
                    <option value="all" ${curAccess === 'all' ? 'selected' : ''}>🌟 सभी के लिए (All Users - Public)</option>
                    <option value="registration_only" ${curAccess === 'registration_only' ? 'selected' : ''}>🔒 केवल रजिस्टर्ड यूजर (Only Registered)</option>
                    <option value="active_only" ${curAccess === 'active_only' ? 'selected' : ''}>🟢 केवल एक्टिव यूजर (Only Active)</option>
                  </select>
                </div>

                <!-- Thumbnail Options -->
                <div>
                  <label class="admin-label">थंबनेल (Thumbnail Cover):</label>
                  <select id="st_vid_thumb_type" class="admin-select" style="width:100%; margin-bottom:6px;">
                    <option value="auto" ${curThumbType === 'auto' ? 'selected' : ''}>⚡ Auto (Video URL से स्वतः लें)</option>
                    <option value="aarogyamtube_mono" ${curThumbType === 'aarogyamtube_mono' ? 'selected' : ''}>🛡️ AarogyamTube Official Default Mono</option>
                    <option value="custom_url" ${curThumbType === 'custom_url' ? 'selected' : ''}>🔗 Custom Image URL</option>
                    <option value="custom_upload" ${curThumbType === 'custom_upload' ? 'selected' : ''}>📤 नई फोटो अपलोड करें</option>
                  </select>
                  <input type="text" id="st_vid_custom_thumb_url" class="admin-input" value="${esc(curThumbUrl)}" placeholder="https://..." style="width:100%; display:${curThumbType === 'custom_url' ? 'block' : 'none'}; margin-bottom:6px;" />
                  <input type="file" id="st_vid_custom_thumb_file" class="admin-input" accept="image/*" style="width:100%; display:${curThumbType === 'custom_upload' ? 'block' : 'none'};" />
                </div>

                <!-- Live Card Preview -->
                <div style="background:#000; border:1px solid #334155; border-radius:10px; padding:10px; display:flex; gap:12px; align-items:center;">
                  <div style="width:80px; height:50px; background:#1e293b; border-radius:6px; overflow:hidden; flex-shrink:0;">
                    <img id="st_vid_preview_img" src="${esc(initPreviewImg)}" alt="Preview" style="width:100%; height:100%; object-fit:cover;" onerror="this.src='${DEFAULT_THUMB}'" />
                  </div>
                  <div style="flex:1; min-width:0;">
                    <div style="font-size:0.72rem; color:#38bdf8; font-weight:800;">📺 Live Card Preview:</div>
                    <div id="st_vid_preview_title" style="font-size:0.82rem; font-weight:700; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(initTitle)}</div>
                    <div id="st_vid_preview_meta" style="font-size:0.72rem; color:#94a3b8; margin-top:2px;">${esc(initSpeaker)} • ${esc(initDuration)}</div>
                  </div>
                </div>
              </div>

              <!-- Sticky Bottom Footer -->
              <div style="display:flex; gap:10px; padding:12px 18px; border-top:1.5px solid rgba(255,255,255,0.1); background:#1e293b; flex-shrink:0;">
                <button type="button" id="btn_cancel_edit_modal" class="admin-button" style="flex:1; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.15); color:#fff; font-weight:700; padding:11px; cursor:pointer;">❌ रद्द करें (Cancel)</button>
                <button type="submit" id="btn_submit_studio_video" class="admin-button" style="flex:2; background:#F43F5E; border:none; color:#fff; font-weight:800; padding:11px; font-size:0.92rem; cursor:pointer;">💾 वीडियो सुरक्षित करें (Save &amp; Sync)</button>
              </div>
            </form>
          </div>
        </div>
        `;
      })() : ''}
    `;

    // Bind navigation & actions
    document.getElementById('btn_studio_refresh')?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      e.currentTarget.textContent = '⏳ सिंक...';
      studioData = await fetchStudioData(true);
      renderStudio();
    });

    document.getElementById('btn_studio_upload')?.addEventListener('click', () => {
      editVideoId = null;
      detailVideoId = null;
      customThumbDataUrl = '';
      showUploadModal = true;
      renderStudio();
    });

    root.querySelectorAll('.studio-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSubTab = btn.dataset.tab || 'content';
        renderStudio();
      });
    });

    document.getElementById('studio_search')?.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      renderStudio();
      const inp = document.getElementById('studio_search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    document.getElementById('studio_format')?.addEventListener('change', (e) => {
      formatFilter = e.target.value || 'all';
      renderStudio();
    });

    document.getElementById('studio_sort')?.addEventListener('change', (e) => {
      sortMode = e.target.value || 'views_desc';
      renderStudio();
    });

    root.querySelectorAll('.studio-open-detail').forEach(el => {
      el.addEventListener('click', () => {
        detailVideoId = el.dataset.vid || null;
        renderStudio();
      });
    });

    root.querySelectorAll('.studio-edit-vid').forEach(el => {
      el.addEventListener('click', () => {
        editVideoId = el.dataset.vid || null;
        detailVideoId = null;
        customThumbDataUrl = '';
        showUploadModal = true;
        renderStudio();
      });
    });

    root.querySelectorAll('.studio-del-vid').forEach(el => {
      el.addEventListener('click', async () => {
        const vId = el.dataset.vid;
        if (!vId || !confirm('क्या आप वाकई इस वीडियो को हटाना चाहते हैं?')) return;
        rawRecordings = rawRecordings.filter(x => x.id !== vId);
        rawPlaylists.forEach(pl => { if (pl.video_ids) pl.video_ids = pl.video_ids.filter(id => id !== vId); });
        studioData = rebuildDerivedStudioData(rawRecordings, studioData.dbStats, studioData.shareRows, studioData.behaviorEvents, studioData.interestSummary, [], true);
        renderStudio();
        const res = await saveRecordingsViaExistingEngine();
        showToast(res.ok ? '🗑️ वीडियो सर्वर से हटा दिया गया!' : `⚠️ लोकल से हटा, सर्वर सिंक विफल: ${res.error}`, res.ok ? 'info' : 'error');
      });
    });

    document.getElementById('btn_close_detail_modal')?.addEventListener('click', () => { detailVideoId = null; renderStudio(); });
    document.getElementById('yt_detail_backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'yt_detail_backdrop') { detailVideoId = null; renderStudio(); }
    });
    document.getElementById('btn_detail_edit_video')?.addEventListener('click', (e) => {
      editVideoId = e.currentTarget.dataset.vid || null;
      detailVideoId = null;
      customThumbDataUrl = '';
      showUploadModal = true;
      renderStudio();
    });

    document.getElementById('btn_close_edit_modal')?.addEventListener('click', () => { showUploadModal = false; renderStudio(); });
    document.getElementById('btn_cancel_edit_modal')?.addEventListener('click', () => { showUploadModal = false; renderStudio(); });
    document.getElementById('yt_edit_backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'yt_edit_backdrop') { showUploadModal = false; renderStudio(); }
    });

    function updateStudioLivePreview() {
      const pImg = document.getElementById('st_vid_preview_img');
      const pTitle = document.getElementById('st_vid_preview_title');
      const pMeta = document.getElementById('st_vid_preview_meta');
      const urlVal = (document.getElementById('st_vid_url')?.value || '').trim();
      const titleVal = (document.getElementById('st_vid_title')?.value || '').trim();
      const spkVal = (document.getElementById('st_vid_speaker')?.value || '').trim() || 'आरोग्यम कृषि विशेषज्ञ';
      const durVal = (document.getElementById('st_vid_duration')?.value || '').trim() || '45:00';
      const tType = document.getElementById('st_vid_thumb_type')?.value || 'auto';
      const cUrl = (document.getElementById('st_vid_custom_thumb_url')?.value || '').trim();
      const yt = extractYtId(urlVal);

      if (pTitle) pTitle.textContent = titleVal || 'शीर्षक यहाँ दिखेगा...';
      if (pMeta) pMeta.textContent = `${spkVal} • ${durVal}`;
      if (pImg) {
        if (tType === 'aarogyamtube_mono') pImg.src = DEFAULT_THUMB;
        else if (tType === 'custom_url' && cUrl) pImg.src = cUrl;
        else if (tType === 'custom_upload' && customThumbDataUrl) pImg.src = customThumbDataUrl;
        else if (yt) pImg.src = `https://img.youtube.com/vi/${yt}/hqdefault.jpg`;
        else pImg.src = DEFAULT_THUMB;
      }
    }

    document.getElementById('st_vid_url')?.addEventListener('input', updateStudioLivePreview);
    document.getElementById('st_vid_title')?.addEventListener('input', updateStudioLivePreview);
    document.getElementById('st_vid_speaker')?.addEventListener('input', updateStudioLivePreview);
    document.getElementById('st_vid_duration')?.addEventListener('input', updateStudioLivePreview);
    document.getElementById('st_vid_custom_thumb_url')?.addEventListener('input', updateStudioLivePreview);

    document.getElementById('st_vid_thumb_type')?.addEventListener('change', (e) => {
      const val = e.target.value;
      const uInp = document.getElementById('st_vid_custom_thumb_url');
      const fInp = document.getElementById('st_vid_custom_thumb_file');
      if (uInp) uInp.style.display = val === 'custom_url' ? 'block' : 'none';
      if (fInp) fInp.style.display = val === 'custom_upload' ? 'block' : 'none';
      updateStudioLivePreview();
    });

    document.getElementById('st_vid_custom_thumb_file')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target.result;
        const img = new Image();
        img.onload = () => {
          try {
            const maxDim = 960;
            let w = img.width, h = img.height;
            if (w > maxDim || h > maxDim) {
              const ratio = Math.min(maxDim / w, maxDim / h);
              w = Math.round(w * ratio);
              h = Math.round(h * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            customThumbDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          } catch (_) {
            customThumbDataUrl = dataUrl;
          }
          updateStudioLivePreview();
        };
        img.onerror = () => { customThumbDataUrl = dataUrl; updateStudioLivePreview(); };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('st_vid_category')?.addEventListener('change', (e) => {
      const customInp = document.getElementById('st_vid_custom_cat');
      if (customInp) customInp.style.display = e.target.value === 'custom' ? 'block' : 'none';
    });

    document.getElementById('yt_studio_video_form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const format = document.getElementById('st_vid_format')?.value || 'both';
      const platform = document.getElementById('st_vid_platform')?.value || 'youtube';
      const channelId = document.getElementById('st_vid_channel')?.value || rawChannels[0]?.id || 'CH_AAROGYAM_MAIN';
      let category = document.getElementById('st_vid_category')?.value || 'Organic Farming';
      if (category === 'custom') {
        const cust = (document.getElementById('st_vid_custom_cat')?.value || '').trim();
        if (cust) {
          category = cust;
          if (!rawCategories.includes(cust)) rawCategories.push(cust);
        } else category = 'General';
      }
      const selectedPlaylistId = document.getElementById('st_vid_playlist')?.value || '';
      const url = (document.getElementById('st_vid_url')?.value || '').trim();
      const title = (document.getElementById('st_vid_title')?.value || '').trim();
      const desc = (document.getElementById('st_vid_desc')?.value || '').trim();
      const duration = (document.getElementById('st_vid_duration')?.value || '').trim() || (format === 'short_reel' ? '0:58' : '45:00');
      const speaker = (document.getElementById('st_vid_speaker')?.value || '').trim() || 'आरोग्यम कृषि विशेषज्ञ';
      const isPinned = Boolean(document.getElementById('st_vid_pinned')?.checked);
      const priorityVal = Number(document.getElementById('st_vid_priority')?.value || (isPinned ? 100 : 50));
      const orderTypeVal = document.getElementById('st_vid_order_type')?.value || (isPinned ? 'pinned' : 'normal');
      const accessTier = document.getElementById('st_vid_access')?.value || 'all';
      const thumbType = document.getElementById('st_vid_thumb_type')?.value || 'auto';
      const customUrlVal = (document.getElementById('st_vid_custom_thumb_url')?.value || '').trim();

      if (!url || !title) { alert('कृपया URL और शीर्षक भरें।'); return; }
      const ytId = extractYtId(url);
      const existing = editVideoId ? rawRecordings.find(x => x.id === editVideoId) : null;
      const newId = editVideoId || ((format === 'short_reel' ? 'VID_S' : 'VID_') + String(Date.now()).slice(-6));

      let thumb = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : DEFAULT_THUMB;
      if (thumbType === 'aarogyamtube_mono') thumb = DEFAULT_THUMB;
      else if (thumbType === 'custom_url' && customUrlVal) thumb = customUrlVal;
      else if (thumbType === 'custom_upload' && customThumbDataUrl) thumb = customThumbDataUrl;
      else if (thumbType === 'custom_upload' && existing?.thumbnail) thumb = existing.thumbnail;

      const recObj = {
        ...(existing || {}),
        id: newId,
        format,
        platform,
        channel_id: channelId,
        title,
        description: desc,
        subject: category,
        category,
        video_url: url,
        youtube_url: url,
        youtube_id: ytId || existing?.youtube_id || '',
        thumbnail: thumb,
        duration,
        speaker,
        access_tier: accessTier,
        pinned: isPinned || orderTypeVal === 'pinned',
        priority: priorityVal,
        order_type: orderTypeVal,
        status: 'active',
        created_at: existing?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const exIdx = rawRecordings.findIndex(x => x.id === newId);
      if (exIdx !== -1) rawRecordings[exIdx] = recObj;
      else rawRecordings.unshift(recObj);

      rawPlaylists.forEach(pl => {
        if (!Array.isArray(pl.video_ids)) pl.video_ids = [];
        if (pl.id === selectedPlaylistId) {
          if (!pl.video_ids.includes(newId)) pl.video_ids.push(newId);
        } else {
          pl.video_ids = pl.video_ids.filter(id => id !== newId);
        }
      });

      const subBtn = document.getElementById('btn_submit_studio_video');
      if (subBtn) { subBtn.disabled = true; subBtn.textContent = '⏳ सिंक हो रहा है...'; }

      showUploadModal = false;
      customThumbDataUrl = '';
      studioData = rebuildDerivedStudioData(rawRecordings, studioData.dbStats, studioData.shareRows, studioData.behaviorEvents, studioData.interestSummary, [], true);
      renderStudio();

      const res = await saveRecordingsViaExistingEngine();
      showToast(res.ok ? '✅ वीडियो सफलतापूर्वक सर्वर और GitHub पर पब्लिश हो गया!' : `⚠️ लोकल में सेव, सर्वर सिंक विफल: ${res.error}`, res.ok ? 'success' : 'error');
    });
  }

  studioData = await fetchStudioData(false);
  renderStudio();
}
