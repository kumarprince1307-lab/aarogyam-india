(function () {
  const SB_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SB_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  let allRows = [];
  let topPages = [];
  let topVideos = [];
  let videoMetaMap = {};
  let sakhiMap = {};
  let purchaseMap = {};
  let allPurchases = [];
  let readerStats = [];
  let behaviorEvents = [];
  let currentTab = 'overview';
  let currentPage = 1;
  let heroMetric = 'events';
  let activeWindow = 'today';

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
    return String(key)
      .replace(/^\/+|\/+$/g, '')
      .replace(/\.html$/i, '')
      .replace(/^pages\//i, '')
      .replace(/^categories\//i, '')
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

  function getTemplates() {
    try {
      return Object.assign({}, DEFAULT_TEMPLATES, JSON.parse(localStorage.getItem('AI_BRAIN_TEMPLATES') || '{}'));
    } catch (_) { return DEFAULT_TEMPLATES; }
  }

  async function fetchAllData(forceFresh = false) {
    try {
      const cachedTs = Number(localStorage.getItem('AI_BRAIN_CACHE_TS') || 0);
      const isLive = localStorage.getItem('AI_BRAIN_LIVE_MODE') === 'true';
      if (!forceFresh && !isLive && (Date.now() - cachedTs < 1800000)) {
        const cached = JSON.parse(localStorage.getItem('AI_BRAIN_CACHE_DATA') || 'null');
        if (cached && Array.isArray(cached.allRows)) {
          allRows = cached.allRows; topPages = cached.topPages || []; topVideos = cached.topVideos || [];
          renderAll();
          return;
        }
      }
    } catch (_) {}
    let token = SB_KEY;
    try {
      const sess = await window.supabase?.auth?.getSession?.();
      if (sess?.data?.session?.access_token) token = sess.data.session.access_token;
    } catch (_) {}
    const hdrs = { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + token };
    const [bRes, pRes, vRes, wRes, sRes, purRes, rRes, evRes, profRes] = await Promise.all([
      fetch(`${SB_URL}/rest/v1/user_ai_brain?order=last_signal_at.desc&limit=600`, { headers: hdrs }),
      fetch(`${SB_URL}/rest/v1/page_visit_stats?order=visits.desc&limit=200`, { headers: hdrs }),
      fetch(`${SB_URL}/rest/v1/tube_video_stats?order=views.desc&limit=200`, { headers: hdrs }),
      fetch('/data/webinar-recordings.json').catch(() => null),
      fetch(`${SB_URL}/rest/v1/sakhi_user_insights?select=mobile,last_query_topic,total_queries&limit=600`, { headers: hdrs }).catch(() => null),
      fetch(`${SB_URL}/rest/v1/purchases?select=id,profile_id,book_id,amount,payment_status,purchase_date,created_at&order=purchase_date.desc&limit=600`, { headers: hdrs }).catch(() => null),
      fetch(`${SB_URL}/rest/v1/reader_progress_stats?order=updated_at.desc&limit=200`, { headers: hdrs }).catch(() => null),
      fetch(`${SB_URL}/rest/v1/user_behavior_events?order=created_at.desc&limit=500`, { headers: hdrs }).catch(() => null),
      fetch(`${SB_URL}/rest/v1/profiles?select=id,full_name,mobile,created_at&limit=1000`, { headers: hdrs }).catch(() => null)
    ]);
    allRows = bRes.ok ? await bRes.json() : [];
    topPages = pRes.ok ? await pRes.json() : [];
    topVideos = vRes.ok ? await vRes.json() : [];
    readerStats = (rRes && rRes.ok) ? await rRes.json() : [];
    behaviorEvents = (evRes && evRes.ok) ? await evRes.json() : [];

    if (wRes && wRes.ok) {
      const wData = await wRes.json();
      const vids = Array.isArray(wData) ? wData : (wData.videos || wData.recordings || []);
      vids.forEach(v => {
        const id = v.id || v.video_id;
        if (id) videoMetaMap[id] = { title: v.title || id, thumb: v.thumbnail || v.thumb || (v.youtube_id ? `https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg` : '') };
      });
    }
    if (sRes && sRes.ok) {
      const sData = await sRes.json();
      (Array.isArray(sData) ? sData : []).forEach(s => { if (s.mobile) sakhiMap[String(s.mobile).slice(-10)] = s; });
    }
    if (purRes && purRes.ok) {
      const pData = await purRes.json();
      allPurchases = (Array.isArray(pData) ? pData : []).filter(p => !p.payment_status || p.payment_status === 'success');
      purchaseMap = {};
      allPurchases.forEach(p => {
        const m = String(p.profile_id || p.mobile || '');
        if (!m) return;
        if (!purchaseMap[m]) purchaseMap[m] = [];
        purchaseMap[m].push(p.book_id || p.book_title || `₹${p.amount || 0}`);
      });
    }
    // Merge all 550+ profiles into allRows so historical users & purchases are included
    if (profRes && profRes.ok) {
      const profs = await profRes.json();
      const byMob = new Map();
      allRows.forEach(r => { if (r.mobile) byMob.set(String(r.mobile).slice(-10), r); });
      (Array.isArray(profs) ? profs : []).forEach(pr => {
        const m = String(pr.mobile || '').replace(/\D/g, '').slice(-10);
        if (!m || m.length < 10) return;
        const purs = purchaseMap[pr.id] || purchaseMap[m] || [];
        if (purs.length && !purchaseMap[m]) purchaseMap[m] = purs;
        if (!byMob.has(m)) {
          const hasSakhi = !!sakhiMap[m];
          const nature = purs.length ? '💎 VIP Buyer' : (hasSakhi ? '💬 Sakhi Active' : '🌱 Explorer');
          const temp = purs.length ? 'hot' : (hasSakhi ? 'warm' : 'cold');
          const purStr = purs.join(',').toLowerCase();
          const infDom = (sakhiMap[m]?.primary_domain) || (/bk016|dairy|pashu/.test(purStr) ? 'dairy' : /bk018|netsurf|biofit/.test(purStr) ? 'netsurf' : /health|diabetes|ayurved/.test(purStr) ? 'health' : /sub001|team|biz/.test(purStr) ? 'business' : 'agri');
          allRows.push({
            user_key: m,
            mobile: m,
            user_name: pr.full_name || 'User ' + m,
            primary_domain: infDom,
            user_nature: nature,
            buyer_temperature: temp,
            signal_count: purs.length * 5 + (hasSakhi ? 3 : 1),
            score_agri: 1, score_dairy: 0, score_health: 0, score_business: 0,
            last_signal_at: pr.created_at
          });
        }
      });
    }
    renderAll();
    try {
      localStorage.setItem('AI_BRAIN_CACHE_TS', String(Date.now()));
      localStorage.setItem('AI_BRAIN_CACHE_DATA', JSON.stringify({ allRows: allRows.slice(0, 300), topPages: topPages.slice(0, 100), topVideos: topVideos.slice(0, 100) }));
    } catch (_) {}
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
      if (dom !== 'all' && ev.domain !== dom) return false;
      if (q && !String(ev.user_key || '').toLowerCase().includes(q) && !String(ev.target_title || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function getFilteredPurchases() {
    const days = document.getElementById('filter-days')?.value || 'all';
    const q = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
    const bounds = getDateRangeBounds(days);
    return allPurchases.filter(p => {
      if (!inDateRange(p.purchase_date || p.created_at, bounds)) return false;
      if (q && !String(p.book_id || '').toLowerCase().includes(q) && !String(p.profile_id || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderHeroGA(rows, evs, purs) {
    const el = document.getElementById('brain-hero-ga');
    if (!el) return;
    if (currentTab !== 'overview') { el.style.display = 'none'; return; }
    el.style.display = 'grid';

    const activeUsers = rows.filter(r => r.mobile && String(r.mobile).length >= 10).length;
    const totalEvents = evs.length;
    const totalBooks = purs.length;
    const totalRev = purs.reduce((s, p) => s + Number(p.amount || 0), 0);
    const sakhiCount = Object.keys(sakhiMap).length;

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
            <div style="font-size:0.75rem;color:#94a3b8;font-weight:800;letter-spacing:0.5px;">ACTIVE USERS</div>
            <select onchange="window.AIBrainAdmin.setActiveWindow(this.value)" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 8px;font-size:0.75rem;">
              <option value="today" ${activeWindow==='today'?'selected':''}>📅 Today (आज)</option>
              <option value="30m" ${activeWindow==='30m'?'selected':''}>⏱️ Last 30 Min</option>
              <option value="7" ${activeWindow==='7'?'selected':''}>📅 Last 7 Days</option>
              <option value="all" ${activeWindow==='all'?'selected':''}>🌐 All Time</option>
            </select>
          </div>
          <div style="font-size:2.4rem;font-weight:900;color:#10b981;margin:6px 0;">${activeWindowRows.length}</div>
        </div>
        <div style="max-height:130px;overflow-y:auto;border-top:1px solid #334155;padding-top:8px;font-size:0.8rem;">
          ${activeWindowRows.slice(0, 5).map(r => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><a href="/admin/user-details.html?mobile=${encodeURIComponent(r.mobile||r.user_key||'')}" target="_blank" style="color:#38bdf8;text-decoration:none;">${escapeHtml(r.user_name || r.mobile || 'Guest')}</a><span style="color:#94a3b8;">${escapeHtml(r.primary_domain || '—')}</span></div>`).join('') || '<div style="color:#64748b;">इस समय कोई लाइव यूज़र नहीं</div>'}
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

    // 2. Page Visits (clean names + Guest count)
    const guestEvents = evs.filter(e => !e.user_key || String(e.user_key).startsWith('guest')).length;
    const maxPageV = Math.max(1, ...topPages.map(p => Number(p.visits || 0)));
    const pageHtml = topPages.slice(0, 10).map(p => `<div class="bar-row"><span class="bar-label" title="${escapeHtml(p.page_key)}">${escapeHtml(cleanPageName(p.page_key))}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(Number(p.visits||0)*100/maxPageV)}%;background:#38bdf8;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('page','${escapeHtml(p.page_key)}','${escapeHtml(cleanPageName(p.page_key))}')" class="btn-sm btn-reset" style="min-width:48px;justify-content:center;">${p.visits||0}</button></div>`).join('');

    // 3. AarogyamTube Videos (Views + Unique Users)
    const vidUserMap = {};
    evs.filter(e => e.event_type === 'video_view' && e.target_id && e.user_key).forEach(e => {
      if (!vidUserMap[e.target_id]) vidUserMap[e.target_id] = new Set();
      vidUserMap[e.target_id].add(e.user_key);
    });
    const maxVidV = Math.max(1, ...topVideos.map(v => Number(v.views || 0)));
    const vidHtml = topVideos.slice(0, 10).map(v => {
      const meta = videoMetaMap[v.video_id] || {};
      const title = meta.title || v.video_id;
      const uCount = vidUserMap[v.video_id] ? vidUserMap[v.video_id].size : 0;
      return `<div class="bar-row"><span class="bar-label" title="${escapeHtml(title)}">${escapeHtml(title)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(Number(v.views||0)*100/maxVidV)}%;background:#f43f5e;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('video','${escapeHtml(v.video_id)}','${escapeHtml(title)}')" class="btn-sm btn-reset" title="Unique Users / Total Views">${uCount}u / ${v.views||0}v</button></div>`;
    }).join('');

    // 4. Book Sales & Demo Reads
    const bookCounts = {};
    purs.forEach(p => { const b = p.book_id || p.book_title || 'अन्य ई-बुक'; bookCounts[b] = (bookCounts[b] || 0) + 1; });
    const topBooksList = Object.entries(bookCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const maxBookC = Math.max(1, ...topBooksList.map(x => x[1]));
    const bookHtml = topBooksList.map(([title, cnt]) => `<div class="bar-row"><span class="bar-label" title="${escapeHtml(title)}">${escapeHtml(title)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(cnt*100/maxBookC)}%;background:#fbbf24;"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('book','${escapeHtml(title)}','${escapeHtml(title)}')" class="btn-sm btn-reset">${cnt}</button></div>`).join('') || '<div style="color:#64748b;font-size:0.82rem;">कोई डेटा नहीं</div>';

    // 5. Sakhi AI Topics
    const sakhiTopics = {};
    Object.values(sakhiMap).forEach(s => { const t = s.last_query_topic || 'सामान्य'; sakhiTopics[t] = (sakhiTopics[t] || 0) + Number(s.total_queries || 1); });
    const topSakhiList = Object.entries(sakhiTopics).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const maxSakhiC = Math.max(1, ...topSakhiList.map(x => x[1]));
    const sakhiHtml = topSakhiList.map(([topic, cnt]) => `<div class="bar-row"><span class="bar-label" title="${escapeHtml(topic)}">${escapeHtml(topic)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(cnt*100/maxSakhiC)}%;background:#a855f7;"></div></div><span style="width:40px;text-align:right;font-weight:700;">${cnt}</span></div>`).join('') || '<div style="color:#64748b;font-size:0.82rem;">कोई डेटा नहीं</div>';

    // 6. Toast, Video Toast & Notification Events
    const evTypes = [
      { key: 'toast_click', label: '🔔 Social Toast', color: '#f59e0b' },
      { key: 'video_toast', label: '🎬 Video Toast', color: '#ec4899' },
      { key: 'notification_click', label: '📩 Notifications', color: '#06b6d4' },
      { key: 'promo_share', label: '📲 Promo Share', color: '#22c55e' },
      { key: 'book_read', label: '📖 Book/Demo Read', color: '#8b5cf6' }
    ];
    const maxEvC = Math.max(1, ...evTypes.map(t => evs.filter(e => e.event_type === t.key).length));
    const toastHtml = evTypes.map(t => {
      const cnt = evs.filter(e => e.event_type === t.key).length;
      return `<div class="bar-row"><span class="bar-label">${t.label}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(cnt*100/maxEvC)}%;background:${t.color};"></div></div><button type="button" onclick="window.AIBrainAdmin.openDrilldown('event','${t.key}','${t.label}')" class="btn-sm btn-reset">${cnt}</button></div>`;
    }).join('');

    el.innerHTML = `
      <div class="chart-card"><div class="chart-title"><span>🎯 विषय अनुसार यूज़र (Subjects)</span><button type="button" class="btn-sm btn-reset" onclick="window.AIBrainAdmin.switchTab('action', document.querySelectorAll('.brain-tab')[3])">View More →</button></div>${domHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>🌐 पेज विज़िट्स <small style="color:#94a3b8;">(Guest: ${guestEvents})</small></span><button type="button" class="btn-sm btn-reset" onclick="window.AIBrainAdmin.switchTab('alldata', document.querySelectorAll('.brain-tab')[1])">View More →</button></div>${pageHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>📺 AarogyamTube (Users / Views)</span><a href="/admin/tube-studio.html" class="btn-sm btn-reset">View More →</a></div>${vidHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>📚 बुक बिक्री (${purs.length})</span><a href="/admin/purchases.html" class="btn-sm btn-reset">View More →</a></div>${bookHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>💬 सखी AI विषय</span><a href="/admin/sakhi-ai-hub.html" class="btn-sm btn-reset">View More →</a></div>${sakhiHtml}</div>
      <div class="chart-card"><div class="chart-title"><span>🔔 Toast, Notification &amp; Read</span><button type="button" class="btn-sm btn-reset" onclick="window.AIBrainAdmin.switchTab('activity', document.querySelectorAll('.brain-tab')[2])">View More →</button></div>${toastHtml}</div>
    `;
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
      wrap.innerHTML = `<div style="padding:18px;display:grid;gap:20px;">
        <div>
          <h3 style="margin:0 0 10px;color:#38bdf8;">🌐 सभी पेज विज़िट्स (${topPages.length})</h3>
          <div style="max-height:240px;overflow:auto;border:1px solid #334155;border-radius:10px;">
            <table><thead><tr><th>पेज</th><th>विज़िट्स</th><th>कुल समय (s)</th></tr></thead>
            <tbody>${topPages.map(p => `<tr><td>${escapeHtml(cleanPageName(p.page_key))}</td><td><strong>${p.visits || 0}</strong></td><td>${p.total_seconds || 0}s</td></tr>`).join('') || '<tr><td colspan="3">कोई डेटा नहीं</td></tr>'}</tbody></table>
            <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
              <button type="button" onclick="const cur=localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false';localStorage.setItem('AI_BRAIN_AUTOPILOT_ACTIVE',!cur);window.AIBrainAdmin.renderAll();" class="btn-sm" style="background:${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'#dc2626':'#16a34a'};color:#fff;">
                ${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'⏹️ Auto-Pilot रोकें':'▶️ Auto-Pilot शुरू करें'}
              </button>
              <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:0.75rem;align-items:center;">
                <input type="number" min="5" max="300" value="${localStorage.getItem('AI_BRAIN_TOAST_INTERVAL_SEC')||30}" onchange="localStorage.setItem('AI_BRAIN_TOAST_INTERVAL_SEC', this.value)" title="Interval Seconds" style="width:48px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Int
                <input type="number" min="3" max="30" value="${localStorage.getItem('AI_BRAIN_TOAST_DURATION_SEC')||8}" onchange="localStorage.setItem('AI_BRAIN_TOAST_DURATION_SEC', this.value)" title="Duration Seconds" style="width:44px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Dur
                <select onchange="localStorage.setItem('AI_BRAIN_TOAST_POS', this.value)" style="background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;">
                  <option value="bottom-left" ${(localStorage.getItem('AI_BRAIN_TOAST_POS')||'bottom-left')==='bottom-left'?'selected':''}>↙️ Bottom Left</option>
                  <option value="bottom-right" ${localStorage.getItem('AI_BRAIN_TOAST_POS')==='bottom-right'?'selected':''}>↘️ Bottom Right</option>
                  <option value="top-right" ${localStorage.getItem('AI_BRAIN_TOAST_POS')==='top-right'?'selected':''}>↗️ Top Right</option>
                </select>
              </div>
            </div>
          </div>
        </div>
        <div>
          <h3 style="margin:0 0 10px;color:#f43f5e;">📺 सभी AarogyamTube वीडियो (${topVideos.length})</h3>
          <div style="max-height:240px;overflow:auto;border:1px solid #334155;border-radius:10px;">
            <table><thead><tr><th>वीडियो</th><th>व्यूज़</th><th>लाइक्स</th></tr></thead>
            <tbody>${topVideos.map(v => `<tr><td><a href="/admin/tube-studio.html" style="color:#f43f5e;text-decoration:none;">${escapeHtml((videoMetaMap[v.video_id]||{}).title || v.video_id)} ↗</a></td><td><strong>${v.views || 0}</strong></td><td>${v.likes || 0}</td></tr>`).join('') || '<tr><td colspan="3">कोई डेटा नहीं</td></tr>'}</tbody></table>
            <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
              <button type="button" onclick="const cur=localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false';localStorage.setItem('AI_BRAIN_AUTOPILOT_ACTIVE',!cur);window.AIBrainAdmin.renderAll();" class="btn-sm" style="background:${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'#dc2626':'#16a34a'};color:#fff;">
                ${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'⏹️ Auto-Pilot रोकें':'▶️ Auto-Pilot शुरू करें'}
              </button>
              <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:0.75rem;align-items:center;">
                <input type="number" min="5" max="300" value="${localStorage.getItem('AI_BRAIN_TOAST_INTERVAL_SEC')||30}" onchange="localStorage.setItem('AI_BRAIN_TOAST_INTERVAL_SEC', this.value)" title="Interval Seconds" style="width:48px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Int
                <input type="number" min="3" max="30" value="${localStorage.getItem('AI_BRAIN_TOAST_DURATION_SEC')||8}" onchange="localStorage.setItem('AI_BRAIN_TOAST_DURATION_SEC', this.value)" title="Duration Seconds" style="width:44px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Dur
                <select onchange="localStorage.setItem('AI_BRAIN_TOAST_POS', this.value)" style="background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;">
                  <option value="bottom-left" ${(localStorage.getItem('AI_BRAIN_TOAST_POS')||'bottom-left')==='bottom-left'?'selected':''}>↙️ Bottom Left</option>
                  <option value="bottom-right" ${localStorage.getItem('AI_BRAIN_TOAST_POS')==='bottom-right'?'selected':''}>↘️ Bottom Right</option>
                  <option value="top-right" ${localStorage.getItem('AI_BRAIN_TOAST_POS')==='top-right'?'selected':''}>↗️ Top Right</option>
                </select>
              </div>
            </div>
          </div>
        </div>
        <div>
          <h3 style="margin:0 0 10px;color:#fbbf24;">📚 हाल की बुक खरीदारी (${allPurchases.length})</h3>
          <div style="max-height:240px;overflow:auto;border:1px solid #334155;border-radius:10px;">
            <table><thead><tr><th>यूज़र / मोबाइल</th><th>किताब</th><th>राशि</th><th>तारीख</th></tr></thead>
            <tbody>${allPurchases.slice(0, 100).map(p => `<tr><td><a href="/admin/user-details.html?mobile=${encodeURIComponent(p.mobile || '')}" target="_blank" style="color:#38bdf8;text-decoration:none;">${escapeHtml(p.user_name || p.mobile || 'User')} ↗</a></td><td>${escapeHtml(p.book_title || '—')}</td><td style="color:#10b981;font-weight:700;">₹${Number(p.amount || 0)}</td><td>${p.created_at ? new Date(p.created_at).toLocaleDateString('hi-IN') : '—'}</td></tr>`).join('') || '<tr><td colspan="4">कोई खरीदारी नहीं</td></tr>'}</tbody></table>
            <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
              <button type="button" onclick="const cur=localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false';localStorage.setItem('AI_BRAIN_AUTOPILOT_ACTIVE',!cur);window.AIBrainAdmin.renderAll();" class="btn-sm" style="background:${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'#dc2626':'#16a34a'};color:#fff;">
                ${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'⏹️ Auto-Pilot रोकें':'▶️ Auto-Pilot शुरू करें'}
              </button>
              <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:0.75rem;align-items:center;">
                <input type="number" min="5" max="300" value="${localStorage.getItem('AI_BRAIN_TOAST_INTERVAL_SEC')||30}" onchange="localStorage.setItem('AI_BRAIN_TOAST_INTERVAL_SEC', this.value)" title="Interval Seconds" style="width:48px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Int
                <input type="number" min="3" max="30" value="${localStorage.getItem('AI_BRAIN_TOAST_DURATION_SEC')||8}" onchange="localStorage.setItem('AI_BRAIN_TOAST_DURATION_SEC', this.value)" title="Duration Seconds" style="width:44px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Dur
                <select onchange="localStorage.setItem('AI_BRAIN_TOAST_POS', this.value)" style="background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;">
                  <option value="bottom-left" ${(localStorage.getItem('AI_BRAIN_TOAST_POS')||'bottom-left')==='bottom-left'?'selected':''}>↙️ Bottom Left</option>
                  <option value="bottom-right" ${localStorage.getItem('AI_BRAIN_TOAST_POS')==='bottom-right'?'selected':''}>↘️ Bottom Right</option>
                  <option value="top-right" ${localStorage.getItem('AI_BRAIN_TOAST_POS')==='top-right'?'selected':''}>↗️ Top Right</option>
                </select>
              </div>
            </div>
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
          <tbody>${filteredEv.slice(0, 150).map(ev => `<tr>
            <td><a href="/admin/user-details.html?mobile=${encodeURIComponent(ev.user_key || '')}" target="_blank" style="color:#38bdf8;text-decoration:none;">${escapeHtml(ev.user_key || 'Guest')} ↗</a></td>
            <td><span class="badge" style="background:#1e293b;color:#fbbf24;">${escapeHtml(ev.event_type || 'event')}</span></td>
            <td>${escapeHtml(ev.domain || '—')}</td>
            <td>${escapeHtml(ev.target_title || ev.target_id || '—')}</td>
            <td style="color:#94a3b8;font-size:0.78rem;">${ev.created_at ? new Date(ev.created_at).toLocaleString('hi-IN') : '—'}</td>
          </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:#94a3b8;">कोई गतिविधि नहीं मिली।</td></tr>'}</tbody></table>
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
              <input type="checkbox" ${autoNotif ? 'checked' : ''} onchange="localStorage.setItem('AI_BRAIN_AUTO_NOTIF', this.checked)">
              📩 Auto Notification (पुश शेड्यूल)
            </label>
            <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;font-size:0.75rem;">
              <select onchange="localStorage.setItem('AI_BRAIN_PUSH_INTERVAL_HRS', this.value)" style="background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px 6px;">
                <option value="4" ${(localStorage.getItem('AI_BRAIN_PUSH_INTERVAL_HRS')||'4')==='4'?'selected':''}>हर 4 घंटे</option>
                <option value="6" ${localStorage.getItem('AI_BRAIN_PUSH_INTERVAL_HRS')==='6'?'selected':''}>हर 6 घंटे</option>
                <option value="12" ${localStorage.getItem('AI_BRAIN_PUSH_INTERVAL_HRS')==='12'?'selected':''}>हर 12 घंटे</option>
              </select>
              <input type="number" min="1" max="10" value="${localStorage.getItem('AI_BRAIN_MAX_PER_DAY')||4}" onchange="localStorage.setItem('AI_BRAIN_MAX_PER_DAY', this.value);window.AIBrainAdmin.renderAll();" title="दिन में कितने" style="width:52px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px;text-align:center;"> /दिन
              <input type="number" min="1" max="90" value="${localStorage.getItem('AI_BRAIN_NO_REPEAT_DAYS')||7}" onchange="localStorage.setItem('AI_BRAIN_NO_REPEAT_DAYS', this.value)" title="कितने दिन रिपीट न हो" style="width:52px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px;text-align:center;"> दिन नो-रिपीट
            </div>
            <div style="margin-top:8px;">
              <button type="button" onclick="const cur=localStorage.getItem('AI_BRAIN_AUTO_NOTIF')!=='false';localStorage.setItem('AI_BRAIN_AUTO_NOTIF',!cur);window.AIBrainAdmin.renderAll();" class="btn-sm" style="background:${autoNotif?'#dc2626':'#16a34a'};color:#fff;">
                ${autoNotif?'⏹️ Push रोकें':'▶️ Push शुरू करें'}
              </button>
            </div>
          </div>
          <div>
            <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;">
              <input type="checkbox" ${autoToast ? 'checked' : ''} onchange="localStorage.setItem('AI_BRAIN_AUTO_TOAST', this.checked)">
              🔔 Auto Book/Video Toast (वेबसाइट पॉप-अप)
            </label>
            <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;font-size:0.75rem;color:#94a3b8;">
              <span>⏱️ 15-15 मिनट अंतराल • दिन में ${localStorage.getItem('AI_BRAIN_MAX_PER_DAY')||4} बार</span>
            </div>
            <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
              <button type="button" onclick="const cur=localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false';localStorage.setItem('AI_BRAIN_AUTOPILOT_ACTIVE',!cur);window.AIBrainAdmin.renderAll();" class="btn-sm" style="background:${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'#dc2626':'#16a34a'};color:#fff;">
                ${localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE')!=='false'?'⏹️ Auto-Pilot रोकें':'▶️ Auto-Pilot शुरू करें'}
              </button>
              <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:0.75rem;align-items:center;">
                <input type="number" min="5" max="300" value="${localStorage.getItem('AI_BRAIN_TOAST_INTERVAL_SEC')||30}" onchange="localStorage.setItem('AI_BRAIN_TOAST_INTERVAL_SEC', this.value)" title="Interval Seconds" style="width:48px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Int
                <input type="number" min="3" max="30" value="${localStorage.getItem('AI_BRAIN_TOAST_DURATION_SEC')||8}" onchange="localStorage.setItem('AI_BRAIN_TOAST_DURATION_SEC', this.value)" title="Duration Seconds" style="width:44px;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px;text-align:center;">s Dur
                <select onchange="localStorage.setItem('AI_BRAIN_TOAST_POS', this.value)" style="background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:3px 6px;">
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
      wrap.innerHTML = `<div style="padding:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;">🧪 Live Proof &amp; Audit (${escapeHtml(u.full_name || mob || 'Guest')})</h3>
          <button type="button" onclick="window.AIBrainAdmin.refreshData()" class="btn-sm btn-call">🔄 Check My Live Signal</button>
        </div>
        ${mine ? `<div class="gauge-grid"><div class="gauge-card"><div>स्वभाव</div><strong>${escapeHtml(mine.user_nature)}</strong></div><div class="gauge-card"><div>मुख्य विषय</div><strong style="color:#38bdf8;">${escapeHtml(mine.primary_domain)}</strong></div><div class="gauge-card"><div>सिग्नल / समय</div><strong style="color:#10b981;">${mine.signal_count} (${mine.total_engagement_secs}s)</strong></div><div class="gauge-card"><div>ताज़ा विषय</div><strong style="color:#fbbf24;">${escapeHtml((mine.top_topics || []).join(', ') || '—')}</strong></div></div>` : '<div style="color:#94a3b8;">कोई सिग्नल नहीं मिला।</div>'}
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

    const guestCount = rows.length - knownRows.length;
    wrap.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:12px;background:#0f172a;border-bottom:1px solid #334155;">
      <span class="badge" style="background:#1e293b;color:#94a3b8;">👤 Guest Visitors: ${guestCount}</span>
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
        return `<tr>
          <td><input type="checkbox" class="main-usr-chk" value="${escapeHtml(m)}"></td>
          <td><a href="/admin/user-details.html?mobile=${encodeURIComponent(r.mobile || '')}" target="_blank" style="color:#38bdf8;text-decoration:none;font-weight:800;">${escapeHtml(r.user_name || 'Guest')} ↗</a><br><span style="color:#94a3b8;font-size:0.78rem;">${escapeHtml(r.mobile || r.user_key)}</span></td>
          <td><span class="badge" style="background:#1e3a8a;color:#93c5fd;">${escapeHtml(r.user_nature)}</span><br><span style="font-size:0.75rem;color:#94a3b8;">🌾${r.score_agri} 🐄${r.score_dairy} 🩺${r.score_health} 💼${r.score_business}</span></td>
          <td style="font-size:0.78rem;color:#cbd5e1;">${sakhi ? `${sakhi.total_queries || 1} सवाल: "${escapeHtml(sakhi.last_query_topic || '')}"` : '—'}</td>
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
      if (type === 'domain') {
        matchedUsers = getFiltered().filter(r => r.primary_domain === key && r.mobile);
      } else if (type === 'book') {
        matchedUsers = getFilteredPurchases().filter(p => (p.book_title || 'अन्य ई-बुक') === key && p.mobile);
      } else {
        const evs = getFilteredEvents().filter(e => (type === 'page' ? e.target_id === key : type === 'video' ? e.target_id === key : e.event_type === key));
        const seen = new Set();
        evs.forEach(e => {
          const m = String(e.user_key || '').replace(/\D/g, '').slice(-10);
          if (m.length >= 10 && !seen.has(m)) {
            seen.add(m);
            const u = allRows.find(r => String(r.mobile || '').slice(-10) === m) || { mobile: m, user_name: 'User ' + m };
            matchedUsers.push(u);
          }
        });
      }
      const tpls = getTemplates();
      box.style.display = 'block';
      box.innerHTML = `<div class="chart-card" style="border-color:#3b82f6;">
        <div class="chart-title">
          <span>📋 ${escapeHtml(title)} — संबंधित यूज़र (${matchedUsers.length})</span>
          <button type="button" class="btn-sm btn-reset" onclick="document.getElementById('brain-drilldown').style.display='none'">✖ बंद करें</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;background:#0f172a;padding:10px;border-radius:8px;">
          <input type="text" id="bulk-msg-input" value="${escapeHtml(tpls.festival)}" style="flex:1;min-width:220px;background:#1e293b;color:#fff;border:1px solid #334155;padding:7px 10px;border-radius:6px;">
          <button type="button" class="btn-sm btn-wa" onclick="window.AIBrainAdmin.bulkSend('wa')">💬 Bulk WA</button>
          <button type="button" class="btn-sm btn-call" onclick="window.AIBrainAdmin.bulkSend('sms')">📩 Bulk SMS</button>
        </div>
        <div style="max-height:260px;overflow:auto;">
          <table><thead><tr><th><input type="checkbox" checked onchange="document.querySelectorAll('.dd-chk').forEach(c=>c.checked=this.checked)"></th><th>नाम</th><th>मोबाइल</th><th>विषय / स्रोत</th><th>एक्शन</th></tr></thead>
          <tbody>${matchedUsers.slice(0, 100).map(u => `<tr>
            <td><input type="checkbox" class="dd-chk" value="${escapeHtml(u.mobile)}" checked></td>
            <td><a href="/admin/user-details.html?mobile=${encodeURIComponent(u.mobile || '')}" target="_blank" style="color:#38bdf8;text-decoration:none;font-weight:700;">${escapeHtml(u.user_name || 'User')} ↗</a></td>
            <td>${escapeHtml(u.mobile)}</td>
            <td>${escapeHtml(u.primary_domain || u.book_title || '—')}</td>
            <td><a href="tel:${escapeHtml(u.mobile)}" class="btn-sm btn-call">📞 Call</a></td>
          </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:#94a3b8;">इस फ़िल्टर में कोई रजिस्टर्ड यूज़र नहीं (केवल Guest विज़िट)।</td></tr>'}</tbody></table>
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
    saveTemplates: function () {
      const out = {};
      Object.keys(DEFAULT_TEMPLATES).forEach(k => {
        const el = document.getElementById('tpl-' + k);
        if (el) out[k] = el.value;
      });
      localStorage.setItem('AI_BRAIN_TEMPLATES', JSON.stringify(out));
      alert('✅ Master Templates Saved!');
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
