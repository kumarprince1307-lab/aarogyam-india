/**
 * ==========================================================================
 * AAROGYAM INDIA — UNIVERSAL MULTI-LEVEL TEAM NETWORK ENGINE (MANAS XXXIX)
 * - 2-Tab Entry Separation (Survey/Consumer vs Team Entry)
 * - Auto Profile Registration + Share ID & Referral Preservation
 * - Binary Team 1 (Power) / Team 2 (Working) + Generation 1 Dual Credit
 * - Zero-Egress Snapshot + Lazy Downline Drilldown
 * - Freeze Lock (Increase Allowed, Reduction Blocked; Admin-Only Unfreeze)
 * - Smart Suggestions + Multi-Sheet Excel (.xlsx) Export
 * ==========================================================================
 */
(function (window, document) {
  'use strict';

  const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  const SNAPSHOT_TTL_MS = 5 * 60 * 1000; // 5-minute Zero-Egress cache

  let currentEntryTab = 'survey';
  let latestSnapshot = null;
  let treeCacheByParent = new Map();
  let expandedNodes = new Set();
  let activeTreeFilter = 'all';
  let activeTreeSearch = '';
  let g1SearchQuery = '';
  let turnoverSearchQuery = '';
  let lookupTimer = null;
  let allDescendantsCache = null; // Lightweight cached descendant tree for dropdown & side modals
  let allDescendantsTargetCycle = '';
  let allDescendantsTargetsMap = new Map();
  const autoExpandedCycles = new Set();
  let activeTreeViewMode = (() => {
    try {
      const p = new URLSearchParams(window.location.search).get('panel');
      if (p === 'levels' || p === 'gen') return 'levels';
      if (p === 'binary' || p === 'binary_tree') return 'binary_tree';
    } catch (_) { }
    return 'binary_tree';
  })(); // 'binary_tree' | 'levels' (also supports legacy 'tree' | 'binary')
  let focusBreadcrumb = []; // [{ mobile, name, cid }] for MLM drill-down focus
  let selectedLevelTab = 1;
  let treePage = 1;
  const TREE_PAGE_SIZE = 10;
  let acOpenStrips = new Set(['tree']); // Show Panel 1 (Tree & Binary Tree) open by default, 2-6 neatly collapsed!
  let activeFyQuarter = ''; // Q1 | Q2 | Q3 | Q4
  let slotPreviewTimer = null;
  let acQueueOpen = false;
  let acQueueMode = 'whatsapp'; // 'whatsapp' | 'sms'
  let acQueueFilter = 'no_target'; // 'no_target' | 'pending' | 'team_all' | 'survey_retail'
  let acQueueIdx = 0;
  let acQueueSentCount = 0;
  let acQueueCustomNote = '';

  // 5-Color Node Status Helper (Red / Orange / Blue / Green / Black) + Mini SVG Watch Ring
  function getNodeStatusMeta(n) {
    const target = Number(n?.effective_total_target) || 0;
    const proposed = Number(n?.assigned_by_upline_target) || 0;
    const achieved = (Number(n?.self_achieved) || 0) + (Number(n?.consumer_achieved) || 0) + (Number(n?.team_achieved_sum) || 0);
    const isFrozen = Boolean(n?.is_frozen);
    const status = String(n?.node_status || '');
    const pct = target > 0 ? Math.min(100, Math.round((achieved / target) * 100)) : 0;

    if (status === 'inactive' || (isFrozen && target <= 0)) {
      return { key: 'black', color: '#0f172a', bg: '#f1f5f9', label: 'लॉक/निष्क्रिय', icon: '⚫', pct: 0 };
    }
    if (target > 0 && achieved >= target) {
      return { key: 'green', color: '#16a34a', bg: '#f0fdf4', label: 'अचीव्ड', icon: '🟢', pct: 100 };
    }
    if (target <= 0 && proposed <= 0) {
      return { key: 'red', color: '#dc2626', bg: '#fef2f2', label: 'टारगेट बाकी', icon: '🔴', pct: 0 };
    }
    if (proposed > target || (target > 0 && pct < 50)) {
      return { key: 'orange', color: '#d97706', bg: '#fffbeb', label: proposed > target ? 'प्रस्तावित' : 'आंशिक', icon: '🟠', pct };
    }
    return { key: 'blue', color: '#2563eb', bg: '#eff6ff', label: 'टारगेट सेट', icon: '🔵', pct };
  }

  function renderMiniWatchSvg(meta) {
    const r = 14;
    const circ = +(2 * Math.PI * r).toFixed(1);
    const offset = +(circ - (circ * (meta.pct || 0)) / 100).toFixed(1);
    return `
      <svg width="36" height="36" viewBox="0 0 36 36" style="flex-shrink:0;" title="${escHtml(meta.label)} (${meta.pct}%)">
        <circle cx="18" cy="18" r="${r}" fill="#ffffff" stroke="#e2e8f0" stroke-width="4"></circle>
        <circle cx="18" cy="18" r="${r}" fill="none" stroke="${meta.color}" stroke-width="4"
          stroke-dasharray="${circ}" stroke-dashoffset="${offset}" stroke-linecap="round"
          transform="rotate(-90 18 18)"></circle>
        <text x="18" y="21" text-anchor="middle" font-size="8.5" font-weight="900" fill="${meta.color}">${meta.pct}%</text>
      </svg>
    `;
  }

  function toggleAcSectionStrip(stripKey) {
    const ALL_KEYS = ['tree', 'reports', 'retail', 'autoship', 'cashflow', 'suggestions'];
    const wasOpen = acOpenStrips.has(stripKey);
    // True clean single-open accordion so the page never overflows with stacked open blocks
    acOpenStrips.clear();
    if (!wasOpen) {
      acOpenStrips.add(stripKey);
    }
    ALL_KEYS.forEach(k => {
      const openNow = acOpenStrips.has(k);
      const body = document.getElementById('acStripBody_' + k);
      const btn = document.getElementById('acStripBtn_' + k);
      const arrow = document.getElementById('acStripArrow_' + k);
      if (body) {
        body.style.display = openNow ? 'block' : 'none';
        if (openNow && (k === 'tree' || k === 'reports') && !latestSnapshot && !body.innerHTML.trim()) {
          body.innerHTML = `<div style="background:#ffffff;border:1.5px solid #cbd5e1;border-radius:10px;padding:16px;text-align:center;font-size:0.84rem;color:#334155;">⏳ क्लाउड से टीम व Binary Tree डेटा लोड हो रहा है...</div>`;
          refreshCloudRadarUI(false);
        }
      }
      if (btn) btn.classList.toggle('is-active', openNow);
      if (arrow) arrow.textContent = openNow ? '▲ बंद करें' : '▼ खोलें';
    });
  }

  // -------------------------------------------------------------
  // 1. SAFE UTILITIES & SESSION HELPERS
  // -------------------------------------------------------------
  function escHtml(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanMob10(raw) {
    if (!raw) return '';
    const d = String(raw).replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) return d.slice(2);
    if (d.length === 11 && d.startsWith('0')) return d.slice(1);
    return d.length >= 10 ? d.slice(-10) : d;
  }

  function getUserMobile() {
    try {
      const keys = ['AI_USER', 'AI_PROFILE', 'UCAS_USER', 'aarogyam_user_profile'];
      for (const k of keys) {
        const obj = JSON.parse(localStorage.getItem(k) || 'null');
        if (obj && (obj.mobile || obj.phone)) {
          const c = cleanMob10(obj.mobile || obj.phone);
          if (c.length === 10) return c;
        }
      }
      if (window.getMobile) {
        const c = cleanMob10(window.getMobile());
        if (c.length === 10) return c;
      }
      const sess = JSON.parse(localStorage.getItem('AI_SESSION') || 'null');
      if (sess && sess.mobile) return cleanMob10(sess.mobile);
    } catch (_) { }
    return '';
  }

  function getUserDisplayName() {
    try {
      for (const k of ['AI_USER', 'AI_PROFILE', 'UCAS_USER']) {
        const u = JSON.parse(localStorage.getItem(k) || 'null');
        if (u && (u.full_name || u.name)) return String(u.full_name || u.name).trim();
      }
      return localStorage.getItem('aim_user_name') || localStorage.getItem('user_name') || 'आरोग्यम लीडर';
    } catch (_) { return 'आरोग्यम लीडर'; }
  }

  function getUserShareId() {
    try {
      if (window.AarogyamETailer && typeof window.AarogyamETailer.getAppUserShareId === 'function') {
        const s = window.AarogyamETailer.getAppUserShareId();
        if (s) return s;
      }
      for (const k of ['AI_USER', 'AI_PROFILE', 'UCAS_USER']) {
        const u = JSON.parse(localStorage.getItem(k) || 'null');
        if (u && u.share_id) return String(u.share_id).trim();
      }
      return localStorage.getItem('user_share_id') || '';
    } catch (_) { return ''; }
  }

  function getUserProfileId() {
    try {
      if (window.AarogyamETailer && typeof window.AarogyamETailer.getAppUserProfileId === 'function') {
        return window.AarogyamETailer.getAppUserProfileId() || '';
      }
      for (const k of ['AI_USER', 'AI_PROFILE', 'UCAS_USER']) {
        const u = JSON.parse(localStorage.getItem(k) || 'null');
        if (u && u.id) return String(u.id).trim();
      }
    } catch (_) { }
    return '';
  }

  function getActiveCycleMeta() {
    try {
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth() + 1;
      const d = now.getDate();
      const todayIso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      let admCfg = {};
      try { admCfg = JSON.parse(localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG') || '{}'); } catch (_) { }
      let defKey = `${y}-${String(m).padStart(2, '0')}-C1`;
      let defStart = `${y}-${String(m).padStart(2, '0')}-05`;
      let defEnd = `${y}-${String(m).padStart(2, '0')}-20`;
      if (todayIso <= '2026-12-16') {
        defKey = '2026-11-C2'; defStart = '2026-11-21'; defEnd = '2026-12-16';
      } else if (todayIso >= '2026-12-17' && todayIso <= '2026-12-20') {
        defKey = '2026-12-C1'; defStart = '2026-12-17'; defEnd = '2026-12-20';
      } else if (d < 5 || d > 20) {
        let cmY = y, cmM = m;
        if (d < 5) { cmM -= 1; if (cmM < 1) { cmM = 12; cmY -= 1; } }
        const cmStr = `${cmY}-${String(cmM).padStart(2, '0')}`;
        let nxY = cmY, nxM = cmM + 1;
        if (nxM > 12) { nxM = 1; nxY += 1; }
        defKey = `${cmStr}-C2`; defStart = `${cmStr}-21`; defEnd = `${nxY}-${String(nxM).padStart(2, '0')}-05`;
      }
      return {
        cycleKey: admCfg.active_cycle_key || defKey,
        startDate: (admCfg.official_cycle_start_date || defStart).split('T')[0],
        endDate: (admCfg.official_cycle_end_date || defEnd).split('T')[0]
      };
    } catch (_) {
      return { cycleKey: '2026-11-C2', startDate: '2026-11-21', endDate: '2026-12-16' };
    }
  }

  function toast(msg, type) {
    if (window.AarogyamETailer && typeof window.AarogyamETailer.showToast === 'function') {
      window.AarogyamETailer.showToast(msg, type || 'info');
      return;
    }
    try {
      let box = document.getElementById('tnToastBanner');
      if (!box) {
        box = document.createElement('div');
        box.id = 'tnToastBanner';
        box.style.cssText = 'position:fixed;bottom:76px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#0f172a;color:#fff;padding:10px 18px;border-radius:10px;font-weight:900;font-size:0.86rem;box-shadow:0 8px 24px rgba(0,0,0,0.45);max-width:92vw;text-align:center;border:2px solid #38bdf8;';
        document.body.appendChild(box);
      }
      box.textContent = msg;
      box.style.display = 'block';
      clearTimeout(box._t);
      box._t = setTimeout(() => { box.style.display = 'none'; }, 3800);
    } catch (_) { }
  }

  async function callRpc(fnName, params) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params || {})
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`RPC ${fnName} failed (${res.status}): ${txt}`);
    }
    return res.json();
  }

  function getSnapshotCacheKey(mob, cycleKey) {
    return `AI_NET_SNAP_${mob}_${cycleKey}`;
  }

  function invalidateSnapshotCache(mob) {
    const m = mob || getUserMobile();
    const c = getActiveCycleMeta().cycleKey;
    try {
      sessionStorage.removeItem(getSnapshotCacheKey(m, c));
    } catch (_) { }
    treeCacheByParent.clear();
    allDescendantsCache = null;
    allDescendantsTargetCycle = '';
    allDescendantsTargetsMap = new Map();
    autoExpandedCycles.clear();
  }

  async function fetchAllDescendantsWithTargets(forceCloud) {
    const rows = await fetchAllDescendantsLightweight(forceCloud);
    const meta = getActiveCycleMeta();
    if (!forceCloud && allDescendantsTargetCycle === meta.cycleKey) {
      return rows.map(r => Object.assign({}, r, allDescendantsTargetsMap.get(r.member_mobile) || {}));
    }
    if (rows.length === 0) return [];
    try {
      const mobs = rows.map(d => d.member_mobile).filter(Boolean);
      const tMap = new Map();
      // Batch in chunks of 100 for huge teams (Zero Egress select)
      for (let i = 0; i < mobs.length; i += 100) {
        const chunk = mobs.slice(i, i + 100);
        const inList = encodeURIComponent('(' + chunk.join(',') + ')');
        const tr = await fetch(`${SUPABASE_URL}/rest/v1/team_cycle_targets?cycle_key=eq.${encodeURIComponent(meta.cycleKey)}&member_mobile=in.${inList}&select=member_mobile,self_target,consumer_target,assigned_by_upline_target,downline_target_sum,effective_total_target,self_achieved,consumer_achieved,team_achieved_sum,is_frozen`, {
          headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
        });
        if (tr.ok) {
          const tRows = await tr.json();
          (Array.isArray(tRows) ? tRows : []).forEach(t => tMap.set(t.member_mobile, t));
        }
      }
      allDescendantsTargetCycle = meta.cycleKey;
      allDescendantsTargetsMap = tMap;
      return rows.map(r => Object.assign({}, r, tMap.get(r.member_mobile) || {}));
    } catch (_) {
      return rows;
    }
  }

  async function fetchAllDescendantsLightweight(forceCloud) {
    const myMob = getUserMobile();
    if (myMob.length !== 10) return [];
    if (!forceCloud && Array.isArray(allDescendantsCache)) return allDescendantsCache;
    try {
      const filterObj = encodeURIComponent(JSON.stringify([{ mobile: myMob }]));
      const r = await fetch(`${SUPABASE_URL}/rest/v1/team_network_nodes?upline_chain=cs.${filterObj}&select=member_mobile,member_name,member_share_id,company_distributor_id,upline_mobile,gen1_sponsor_mobile,team_side,team_category,is_cabinet,is_generation,node_status,upline_chain&order=created_at.asc&limit=500`, {
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
      });
      if (!r.ok) return [];
      const rows = await r.json();
      const enriched = (Array.isArray(rows) ? rows : []).map(row => {
        const chain = Array.isArray(row.upline_chain) ? row.upline_chain : [];
        const idx = chain.findIndex(el => cleanMob10(el && el.mobile) === myMob);
        const depth = idx >= 0 ? (idx + 1) : 1;
        const rootSide = (idx >= 0 && chain[idx] && chain[idx].side) ? chain[idx].side : (row.team_side || 'team_1');
        return Object.assign({}, row, { _depth: depth, _root_side: rootSide });
      });
      allDescendantsCache = enriched;
      return enriched;
    } catch (_) {
      return [];
    }
  }

  // -------------------------------------------------------------
  // 2. AUTO-PROFILE + SHARE ID + REFERRAL PRESERVATION (MANAS I & XXIX)
  // -------------------------------------------------------------
  async function ensureProfileForTeamJoin({ name, mobile, place, sponsorMobile, sponsorShareId, sponsorProfileId }) {
    const cleanMob = cleanMob10(mobile);
    if (cleanMob.length !== 10 || !name) return null;

    const headers = {
      'apikey': SUPABASE_KEY,
      'Authorization': 'Bearer ' + SUPABASE_KEY,
      'Content-Type': 'application/json'
    };

    // 1. Check existing profile by mobile (never overwrite full_name / mobile per Manas Rule I.5)
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${encodeURIComponent(cleanMob)},mobile.eq.91${encodeURIComponent(cleanMob)})&select=id,full_name,mobile,share_id,referral_code,referred_by&limit=1`, { headers });
      if (r.ok) {
        const rows = await r.json();
        if (Array.isArray(rows) && rows[0] && rows[0].id) {
          return rows[0];
        }
      }
    } catch (_) { }

    // 2. Resolve true sponsor (Introducer) profile_id & share_id FIRST
    let refPid = null;
    let refShare = '';
    const cleanSponsorMob = cleanMob10(sponsorMobile || '');
    if (cleanSponsorMob.length === 10) {
      try {
        const sr = await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${encodeURIComponent(cleanSponsorMob)},mobile.eq.91${encodeURIComponent(cleanSponsorMob)})&select=id,share_id&limit=1`, { headers });
        if (sr.ok) {
          const sRows = await sr.json();
          if (Array.isArray(sRows) && sRows[0]) {
            refPid = sRows[0].id || null;
            refShare = sRows[0].share_id || '';
          }
        }
      } catch (_) { }
    }
    if (!refPid) refPid = sponsorProfileId || '52ef705c-bb45-4137-bee4-a3f8df73b676';
    if (!refShare) refShare = sponsorShareId || 'AI000004';

    // 3. Generate unique Share ID (AIxxxxxx)
    let newShareId = cleanMob === '7974422572' ? 'AI000004' : ('AI' + Math.floor(100000 + Math.random() * 900000));
    try {
      for (let i = 0; i < 4; i++) {
        const chk = await fetch(`${SUPABASE_URL}/rest/v1/profiles?share_id=ilike.${encodeURIComponent(newShareId)}&select=id&limit=1`, { headers });
        if (chk.ok) {
          const d = await chk.json();
          if (!Array.isArray(d) || d.length === 0) break;
          newShareId = 'AI' + Math.floor(100000 + Math.random() * 900000);
        }
      }
    } catch (_) { }

    // 4. Insert profile + referral attribution
    const payload = {
      full_name: String(name).trim(),
      mobile: cleanMob,
      district: place || null,
      share_id: newShareId,
      referral_code: refShare,
      referral_mobile: cleanSponsorMob || '7974422572',
      referred_by: refPid,
      registration_source: 'MyTeamEntry',
      profile_complete: false,
      is_active: false
    };

    try {
      const ins = await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
        method: 'POST',
        headers: Object.assign({}, headers, { 'Prefer': 'return=representation' }),
        body: JSON.stringify([payload])
      });
      if (ins.ok) {
        const created = await ins.json();
        const prof = Array.isArray(created) && created[0] ? created[0] : null;
        if (prof && prof.id) {
          // Also log to referrals & share_logs so referral counts stay 100% consistent
          fetch(`${SUPABASE_URL}/rest/v1/referrals`, {
            method: 'POST',
            headers: Object.assign({}, headers, { 'Prefer': 'return=minimal' }),
            body: JSON.stringify([{
              referred_by: refPid,
              referral_code: refShare,
              status: 'success',
              joined_at: new Date().toISOString()
            }])
          }).catch(() => { });
          fetch(`${SUPABASE_URL}/rest/v1/share_logs`, {
            method: 'POST',
            headers: Object.assign({}, headers, { 'Prefer': 'return=minimal' }),
            body: JSON.stringify([{
              share_token: refShare,
              referral_code: refShare,
              event_type: 'registration',
              share_channel: 'team_entry',
              asset_type: 'team',
              asset_id: newShareId,
              asset_title: String(name).trim()
            }])
          }).catch(() => { });
          return prof;
        }
      }
    } catch (_) { }

    // Fallback fetch if race condition inserted it
    try {
      const r2 = await fetch(`${SUPABASE_URL}/rest/v1/profiles?mobile=eq.${encodeURIComponent(cleanMob)}&select=id,full_name,mobile,share_id&limit=1`, { headers });
      if (r2.ok) {
        const rows = await r2.json();
        if (Array.isArray(rows) && rows[0]) return rows[0];
      }
    } catch (_) { }
    return null;
  }

  // -------------------------------------------------------------
  // 3. LOCAL DIARY BRIDGE (KEEP CONSUMER SURVEY VS TEAM CLEAN)
  // -------------------------------------------------------------
  function getDiaryKey() {
    const m = getUserMobile();
    return m ? ('AAROGYAM_SMART_DIARY_ENTRIES_' + m) : 'AAROGYAM_SMART_DIARY_ENTRIES';
  }

  function getDiaryEntriesLocal() {
    try {
      const list = JSON.parse(localStorage.getItem(getDiaryKey()) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) { return []; }
  }

  function upsertDiaryEntryLocal(entryObj) {
    const m = cleanMob10(entryObj.mobile);
    if (!m) return;
    const list = getDiaryEntriesLocal();
    const idx = list.findIndex(x => cleanMob10(x.mobile) === m);
    if (idx >= 0) {
      list[idx] = Object.assign({}, list[idx], entryObj);
    } else {
      list.unshift(Object.assign({
        id: 'tn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        created_at: new Date().toISOString(),
        followup_done: false
      }, entryObj));
    }
    localStorage.setItem(getDiaryKey(), JSON.stringify(list));
    try {
      const mob = getUserMobile();
      if (mob) localStorage.setItem('AI_CLOUD_DIRTY_' + mob, '1');
    } catch (_) { }
    try {
      if (window.AarogyamETailer && typeof window.AarogyamETailer.renderEntryPageContactList === 'function') {
        window.AarogyamETailer.renderEntryPageContactList(1);
      }
    } catch (_) { }
  }

  // -------------------------------------------------------------
  // 4. TWO-TAB ENTRY PAGE CONTROLLER (pages/myteam.html)
  // -------------------------------------------------------------
  function switchEntryPageTab(tab) {
    currentEntryTab = tab === 'team' ? 'team' : 'survey';
    const btnSurvey = document.getElementById('btnMainTabSurvey');
    const btnTeam = document.getElementById('btnMainTabTeam');
    const wrapSurvey = document.getElementById('tabPanelSurveyEntry');
    const wrapTeam = document.getElementById('tabPanelTeamEntry');

    if (btnSurvey && btnTeam) {
      if (currentEntryTab === 'survey') {
        btnSurvey.style.cssText = 'flex:1;padding:12px 10px;border-radius:10px;font-weight:900;font-size:0.94rem;cursor:pointer;background:#16a34a;color:#ffffff;border:2px solid #14532d;box-shadow:0 3px 10px rgba(22,163,74,0.28);';
        btnTeam.style.cssText = 'flex:1;padding:12px 10px;border-radius:10px;font-weight:900;font-size:0.94rem;cursor:pointer;background:#f8fafc;color:#0f172a;border:2px solid #cbd5e1;';
      } else {
        btnTeam.style.cssText = 'flex:1;padding:12px 10px;border-radius:10px;font-weight:900;font-size:0.94rem;cursor:pointer;background:#0052cc;color:#ffffff;border:2px solid #1e3a8a;box-shadow:0 3px 10px rgba(0,82,204,0.28);';
        btnSurvey.style.cssText = 'flex:1;padding:12px 10px;border-radius:10px;font-weight:900;font-size:0.94rem;cursor:pointer;background:#f8fafc;color:#0f172a;border:2px solid #cbd5e1;';
      }
    }
    if (wrapSurvey) wrapSurvey.style.display = currentEntryTab === 'survey' ? 'block' : 'none';
    if (wrapTeam) wrapTeam.style.display = currentEntryTab === 'team' ? 'block' : 'none';

    if (currentEntryTab === 'team') {
      hydrateSelfTeamDefaultsOnForm();
    }
  }

  let memberAutoLookupTimer = null;
  let userResolverTimer = null;

  async function resolveTeamPersonAsync(queryStr) {
    const q = String(queryStr || '').trim();
    if (!q) return null;
    const low = q.toLowerCase();
    const digits = cleanMob10(q);

    // Search local snapshot + loaded descendants first (Zero Egress)
    const candidates = [];
    const myMob = getUserMobile();
    if (myMob.length === 10) {
      candidates.push({
        member_mobile: myMob,
        member_name: latestSnapshot?.self_node?.member_name || getUserDisplayName(),
        company_distributor_id: latestSnapshot?.self_node?.company_distributor_id || '',
        member_share_id: getUserShareId()
      });
    }
    if (latestSnapshot && Array.isArray(latestSnapshot.direct_children)) candidates.push(...latestSnapshot.direct_children);
    treeCacheByParent.forEach(arr => { if (Array.isArray(arr)) candidates.push(...arr); });
    if (Array.isArray(allDescendantsCache)) candidates.push(...allDescendantsCache);

    const localHit = candidates.find(n =>
      (digits.length === 10 && cleanMob10(n.member_mobile) === digits) ||
      String(n.company_distributor_id || '').toLowerCase() === low ||
      String(n.member_share_id || '').toLowerCase() === low
    );
    if (localHit) {
      return {
        mobile: cleanMob10(localHit.member_mobile),
        name: localHit.member_name || localHit.member_mobile,
        cid: localHit.company_distributor_id || '',
        share_id: localHit.member_share_id || ''
      };
    }

    if (q.length < 2) return null;
    try {
      const rows = await callRpc('fn_lookup_member_universal', { p_query: q, p_viewer_mobile: myMob || '' });
      if (Array.isArray(rows) && rows[0]) {
        return {
          mobile: cleanMob10(rows[0].mobile),
          name: rows[0].name || rows[0].mobile,
          cid: rows[0].company_distributor_id || '',
          share_id: rows[0].share_id || ''
        };
      }
    } catch (_) { }
    return null;
  }

  function handleMemberMobileAutoLookup(rawVal) {
    clearTimeout(memberAutoLookupTimer);
    const mob = cleanMob10(rawVal);
    const banner = document.getElementById('tnMobileLookupBanner');
    if (mob.length < 10) {
      if (banner) banner.textContent = '';
      return;
    }
    memberAutoLookupTimer = setTimeout(async () => {
      if (banner) banner.innerHTML = `<span style="color:#0284c7;">🔍 प्रोफ़ाइल जाँची जा रही है...</span>`;
      try {
        const myMob = getUserMobile();
        const rows = await callRpc('fn_lookup_member_universal', { p_query: mob, p_viewer_mobile: myMob || '' });
        const r = Array.isArray(rows) ? rows[0] : null;
        if (r && r.is_in_network) {
          if (banner) {
            const sideLbl = r.team_side === 'team_2' ? 'Team 2 (Weaker)' : 'Team 1 (Power)';
            banner.innerHTML = `<span style="color:#dc2626;">🔒 पहले से जुड़े हैं: ${escHtml(r.name)} (${escHtml(r.company_distributor_id)}) • Upline: ${escHtml(r.upline_name || r.upline_mobile)} (${sideLbl})</span>`;
          }
        } else if (r) {
          const nEl = document.getElementById('tnMemberName');
          const cEl = document.getElementById('tnMemberNetsurfId');
          if (nEl && !nEl.value && r.name) nEl.value = r.name;
          if (cEl && !cEl.value && r.company_distributor_id) cEl.value = r.company_distributor_id;
          if (banner) banner.innerHTML = `<span style="color:#15803d;">✅ प्रोफ़ाइल उपलब्ध: ${escHtml(r.name || mob)} (Share ID: ${escHtml(r.share_id || '-')})</span>`;
        } else {
          if (banner) banner.innerHTML = `<span style="color:#15803d;">✨ नया नंबर — नाम व Netsurf ID भरकर जोड़ें!</span>`;
        }
      } catch (_) {
        if (banner) banner.textContent = '';
      }
    }, 220);
  }

  function refreshUserFormResolvers() {
    clearTimeout(userResolverTimer);
    userResolverTimer = setTimeout(async () => {
      const upQ = document.getElementById('tnUplineQuery')?.value || document.getElementById('tnUplineMobile')?.value || '';
      const g1Q = document.getElementById('tnIntroducerQuery')?.value || document.getElementById('tnGen1SponsorMobile')?.value || '';
      const upBadge = document.getElementById('tnUplineResolved');
      const g1Badge = document.getElementById('tnIntroducerResolved');
      const upRes = await resolveTeamPersonAsync(upQ);
      if (upBadge) {
        upBadge.innerHTML = upRes
          ? `<span style="color:#15803d;">✅ ${escHtml(upRes.name)} (${escHtml(upRes.cid || upRes.mobile)})</span>`
          : `<span style="color:#dc2626;">⚠️ मान्य Upline मोबाइल या Netsurf ID लिखें</span>`;
      }
      const g1Res = await resolveTeamPersonAsync(g1Q);
      if (g1Badge) {
        g1Badge.innerHTML = g1Res
          ? `<span style="color:#15803d;">✅ ${escHtml(g1Res.name)} (${escHtml(g1Res.cid || g1Res.mobile)})</span>`
          : `<span style="color:#dc2626;">⚠️ मान्य Introducer मोबाइल या Netsurf ID लिखें</span>`;
      }
      checkPlacementSlotPreview(upRes?.mobile);
    }, 200);
  }

  async function hydrateSelfTeamDefaultsOnForm() {
    const myMob = getUserMobile();
    const myUpQuery = document.getElementById('tnUplineQuery');
    const myG1Query = document.getElementById('tnIntroducerQuery');
    const myUpInput = document.getElementById('tnUplineMobile');
    const myG1Input = document.getElementById('tnGen1SponsorMobile');
    if (myUpQuery && !myUpQuery.value && myMob) myUpQuery.value = myMob;
    if (myG1Query && !myG1Query.value && myMob) myG1Query.value = myMob;
    if (myUpInput && !myUpInput.value && myMob) myUpInput.value = myMob;
    if (myG1Input && !myG1Input.value && myMob) myG1Input.value = myMob;

    try {
      const snap = await fetchMyRadarSnapshot(false);
      if (snap && snap.self_node && snap.self_node.company_distributor_id) {
        const upCid = document.getElementById('tnUplineNetsurfId');
        const g1Cid = document.getElementById('tnGen1NetsurfId');
        if (upCid && !upCid.value) upCid.value = snap.self_node.company_distributor_id;
        if (g1Cid && !g1Cid.value) g1Cid.value = snap.self_node.company_distributor_id;
      }
      refreshUserFormResolvers();
    } catch (_) { }
  }

  function handlePlacementParentChange(selEl) {
    if (!selEl) return;
    const opt = selEl.selectedOptions && selEl.selectedOptions[0];
    const mob = selEl.value || getUserMobile();
    const cid = opt ? (opt.getAttribute('data-cid') || '') : '';
    const upQ = document.getElementById('tnUplineQuery');
    const upMobEl = document.getElementById('tnUplineMobile');
    const upCidEl = document.getElementById('tnUplineNetsurfId');
    if (upQ) upQ.value = cid || mob;
    if (upMobEl) upMobEl.value = mob;
    if (upCidEl && cid) upCidEl.value = cid;
    refreshUserFormResolvers();
  }

  async function checkPlacementSlotPreview(resolvedMob) {
    const box = document.getElementById('tnSlotPreviewBanner');
    let upMob = cleanMob10(resolvedMob || document.getElementById('tnUplineMobile')?.value || '');
    if (!upMob || upMob.length !== 10) {
      const qVal = document.getElementById('tnUplineQuery')?.value || '';
      const p = await resolveTeamPersonAsync(qVal);
      upMob = p?.mobile || getUserMobile();
    }
    const side = document.getElementById('tnTeamSide')?.value || 'team_1';
    if (!box || upMob.length !== 10) return;
    clearTimeout(slotPreviewTimer);
    slotPreviewTimer = setTimeout(async () => {
      try {
        const res = await callRpc('fn_find_bottom_binary_slot', { p_upline_mobile: upMob, p_team_side: side });
        if (!res || res.ok === false) return;
        const sideLbl = side === 'team_2' ? '⚡ Team 2 (Weaker / Working)' : '💪 Team 1 (Power)';
        if (res.is_direct_free) {
          box.style.display = 'block';
          box.style.background = '#f0fdf4';
          box.style.borderColor = '#16a34a';
          box.style.color = '#14532d';
          box.innerHTML = `✅ <strong>${sideLbl} स्लॉट खाली है:</strong> नया साथी सीधे <strong>${escHtml(res.slot_upline_name)} (${escHtml(res.slot_upline_cid || res.slot_upline_mobile)})</strong> के नीचे जुड़ेगा!`;
        } else {
          box.style.display = 'block';
          box.style.background = '#fffbeb';
          box.style.borderColor = '#f59e0b';
          box.style.color = '#78350f';
          box.innerHTML = `🎯 <strong>ऑटो सबसे नीचे छोर पर जुड़ेगा:</strong> ${sideLbl} लाइन में सबसे नीचे <strong>${escHtml(res.slot_upline_name)} (${escHtml(res.slot_upline_cid || res.slot_upline_mobile)})</strong> के नीचे प्लेस होगा!`;
        }
      } catch (_) { }
    }, 220);
  }

  function handleTeamLookupInput(val) {
    clearTimeout(lookupTimer);
    const box = document.getElementById('tnLookupResultsBox');
    const q = String(val || '').trim();
    if (q.length < 2) {
      if (box) { box.style.display = 'none'; box.innerHTML = ''; }
      return;
    }
    lookupTimer = setTimeout(() => runUniversalTeamLookup(q, 'tnLookupResultsBox', false), 320);
  }

  async function runUniversalTeamLookup(query, resultBoxId, isAdminMode) {
    const box = document.getElementById(resultBoxId);
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `<div style="padding:8px;font-size:0.80rem;color:#475569;font-weight:800;">🔍 खोजा जा रहा है...</div>`;
    try {
      const viewerMob = getUserMobile();
      const rows = await callRpc('fn_lookup_member_universal', {
        p_query: query,
        p_viewer_mobile: viewerMob || ''
      });
      if (!Array.isArray(rows) || rows.length === 0) {
        box.innerHTML = `<div style="padding:10px;background:#f0fdf4;border:1.5px solid #86efac;border-radius:8px;font-size:0.80rem;color:#166534;font-weight:800;">✨ यह बिल्कुल नया साथी है — नीचे नाम, मोबाइल व Netsurf ID भरकर सीधे टीम व प्रोफ़ाइल में जोड़ें!</div>`;
        return;
      }
      box.innerHTML = rows.map(r => {
        const inNet = Boolean(r.is_in_network);
        const sideLabel = r.team_side === 'team_2' ? 'Team 2 (Working)' : 'Team 1 (Power)';
        const badge = inNet
          ? `<span style="background:#fee2e2;color:#991b1b;padding:2px 7px;border-radius:6px;font-size:0.70rem;font-weight:900;">🔒 जुड़ा है: ${escHtml(r.upline_name || r.upline_mobile)} (${sideLabel})</span>`
          : `<span style="background:#dcfce7;color:#15803d;padding:2px 7px;border-radius:6px;font-size:0.70rem;font-weight:900;">✅ प्रोफ़ाइल उपलब्ध (नेटवर्क खाली)</span>`;

        const payloadAttr = escHtml(JSON.stringify(r));
        let actionBtns = '';
        if (inNet && !isAdminMode) {
          if (r.is_in_viewer_downline) {
            actionBtns += `<button type="button" onclick="window.location.href='/pages/myteam-dairy.html#tnTeamTreeSection'" style="background:#0052cc;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-size:0.75rem;font-weight:900;cursor:pointer;">🌳 Team Tree देखें</button>`;
          }
          actionBtns += `<button type="button" data-row="${payloadAttr}" onclick="window.AarogyamTeamNetwork.addLockedUserToSideDiary(this)" style="background:#f59e0b;color:#000;border:none;padding:5px 10px;border-radius:6px;font-size:0.75rem;font-weight:900;cursor:pointer;">📋 Side Diary में जोड़ें</button>`;
        } else {
          actionBtns += `<button type="button" data-row="${payloadAttr}" onclick="window.AarogyamTeamNetwork.fillLookupRowIntoForm(this, ${isAdminMode ? 'true' : 'false'})" style="background:#16a34a;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-size:0.75rem;font-weight:900;cursor:pointer;">📥 फ़ॉर्म में भरें</button>`;
        }

        return `
          <div style="background:#ffffff;border:1.5px solid #cbd5e1;border-radius:8px;padding:9px 10px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="font-weight:900;color:#0f172a;font-size:0.88rem;">${escHtml(r.name || 'नाम दर्ज नहीं')} <span style="color:#0052cc;">(${escHtml(r.mobile)})</span></div>
              <div style="font-size:0.74rem;color:#475569;font-weight:700;margin-top:2px;">
                🆔 Share: ${escHtml(r.share_id || '-')} • 💼 Netsurf: ${escHtml(r.company_distributor_id || '-')}
              </div>
              <div style="margin-top:4px;">${badge}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">${actionBtns}</div>
          </div>
        `;
      }).join('');
    } catch (err) {
      box.innerHTML = `<div style="padding:8px;color:#b91c1c;font-size:0.78rem;font-weight:800;">⚠️ खोज त्रुटि: ${escHtml(err.message)}</div>`;
    }
  }

  function fillLookupRowIntoForm(btnEl, isAdminMode) {
    try {
      const r = JSON.parse(btnEl.getAttribute('data-row') || '{}');
      const prefix = isAdminMode ? 'admTn' : 'tn';
      const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
      setVal(prefix + 'MemberName', r.name || '');
      setVal(prefix + 'MemberMobile', r.mobile || '');
      setVal(prefix + 'MemberNetsurfId', r.company_distributor_id || '');
      if (isAdminMode) {
        if (r.upline_mobile) setVal('admTnUplineMobile', r.upline_mobile);
        if (r.upline_netsurf_id) setVal('admTnUplineNetsurfId', r.upline_netsurf_id);
        if (r.gen1_sponsor_mobile) setVal('admTnGen1Mobile', r.gen1_sponsor_mobile);
        if (r.team_side) setVal('admTnTeamSide', r.team_side);
        if (r.team_category) setVal('admTnTeamCategory', r.team_category);
      }
      const box = document.getElementById(isAdminMode ? 'admTnLookupResultsBox' : 'tnLookupResultsBox');
      if (box) box.style.display = 'none';
      toast(`✅ ${r.name || r.mobile} का विवरण फ़ॉर्म में भर दिया गया!`, 'success');
    } catch (_) { }
  }

  function addLockedUserToSideDiary(btnEl) {
    try {
      const r = JSON.parse(btnEl.getAttribute('data-row') || '{}');
      upsertDiaryEntryLocal({
        name: r.name || ('साथी ' + String(r.mobile || '').slice(-4)),
        mobile: cleanMob10(r.mobile),
        place: 'Side Diary',
        type: 'team',
        team_status: 'active',
        aarogyam_id: r.share_id || '',
        netsurf_id: r.company_distributor_id || '',
        custom_filter: 'company',
        is_side_diary: true,
        network_locked_elsewhere: true,
        need: 'डायरेक्ट बिज़नेस प्लान'
      });
      toast(`📋 ${r.name || r.mobile} को Side Diary में सुरक्षित जोड़ा गया (नेटवर्क अपरिवर्तित)!`, 'success');
    } catch (_) { }
  }

  async function handleTeamNetworkFormSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const myMob = getUserMobile();
    if (myMob.length !== 10) {
      toast('⚠️ कृपया पहले अपने 10-अंकीय मोबाइल नंबर से लॉगिन करें!', 'warning');
      return;
    }
    const name = (document.getElementById('tnMemberName')?.value || '').trim();
    const mobile = cleanMob10(document.getElementById('tnMemberMobile')?.value || '');
    const place = (document.getElementById('tnMemberPlace')?.value || '').trim();
    const memberNetsurfId = (document.getElementById('tnMemberNetsurfId')?.value || '').trim().toUpperCase();
    const upQueryVal = (document.getElementById('tnUplineQuery')?.value || document.getElementById('tnUplineMobile')?.value || myMob).trim();
    const g1QueryVal = (document.getElementById('tnIntroducerQuery')?.value || document.getElementById('tnGen1SponsorMobile')?.value || upQueryVal).trim();
    const teamSide = document.getElementById('tnTeamSide')?.value || 'team_1';
    const teamCategory = document.getElementById('tnTeamCategory')?.value || 'normal';
    const isCabinet = teamCategory === 'cabinet' || Boolean(document.getElementById('tnIsCabinetCheck')?.checked);
    const isGeneration = teamCategory === 'generation' || (document.getElementById('tnIsGenCheck') ? Boolean(document.getElementById('tnIsGenCheck')?.checked) : true);
    const initTarget = Math.max(0, Number(document.getElementById('tnInitialTarget')?.value || 0) || 0);

    if (!name || mobile.length !== 10) {
      alert('कृपया साथी का 10-अंकीय मोबाइल और पूरा नाम दर्ज करें!');
      return;
    }
    if (!memberNetsurfId) {
      alert('टीम में जोड़ने के लिए साथी की Netsurf ID डालना अनिवार्य है!');
      return;
    }

    const upRes = await resolveTeamPersonAsync(upQueryVal);
    const uplineMobile = upRes?.mobile || cleanMob10(upQueryVal) || myMob;
    const uplineNetsurfId = upRes?.cid || (document.getElementById('tnUplineNetsurfId')?.value || '').trim().toUpperCase() || uplineMobile;

    const g1Res = await resolveTeamPersonAsync(g1QueryVal) || upRes;
    const gen1Mobile = g1Res?.mobile || cleanMob10(g1QueryVal) || uplineMobile;
    const gen1NetsurfId = g1Res?.cid || (document.getElementById('tnGen1NetsurfId')?.value || '').trim().toUpperCase() || uplineNetsurfId;

    const btn = document.getElementById('btnSubmitTeamNetwork');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ क्लाउड नेटवर्क में जुड़ रहा है...'; }

    try {
      // 1. Ensure official profile exists in Supabase profiles (attributed to true Introducer G1!)
      const prof = await ensureProfileForTeamJoin({
        name,
        mobile,
        place,
        sponsorMobile: gen1Mobile,
        sponsorShareId: g1Res?.share_id || getUserShareId(),
        sponsorProfileId: getUserProfileId()
      });

      // 1B. If Upline is logged-in user and does not yet have a root node, register root node cleanly
      if (uplineMobile === myMob && uplineNetsurfId) {
        try {
          const snapSelf = await fetchMyRadarSnapshot(false);
          if (!snapSelf || !snapSelf.self_node || !snapSelf.self_node.member_mobile) {
            await callRpc('fn_register_team_node', {
              p_member_mobile: myMob,
              p_member_name: getUserDisplayName(),
              p_upline_mobile: 'ROOT',
              p_company_id: uplineNetsurfId,
              p_upline_netsurf_id: 'ROOT',
              p_gen1_sponsor_mobile: 'ROOT',
              p_gen1_sponsor_netsurf_id: 'ROOT',
              p_team_side: 'team_1',
              p_team_category: 'cabinet',
              p_is_cabinet: true,
              p_is_generation: true,
              p_node_status: 'core',
              p_placed_by_mobile: myMob,
              p_member_profile_id: getUserProfileId() || null,
              p_member_share_id: getUserShareId() || ''
            }).catch(() => { });
          }
        } catch (_) { }
      }

      // 2. Register into universal team_network_nodes via RPC (Strict Binary 2-Slot + Auto-Spillover + G1 Upline Rule)
      const res = await callRpc('fn_register_team_node', {
        p_member_mobile: mobile,
        p_member_name: prof?.full_name || name,
        p_upline_mobile: uplineMobile || myMob,
        p_company_id: memberNetsurfId,
        p_upline_netsurf_id: uplineNetsurfId,
        p_gen1_sponsor_mobile: gen1Mobile || myMob,
        p_gen1_sponsor_netsurf_id: gen1NetsurfId || uplineNetsurfId,
        p_team_side: teamSide,
        p_team_category: teamCategory,
        p_is_cabinet: isCabinet,
        p_is_generation: isGeneration,
        p_node_status: 'joined',
        p_placed_by_mobile: myMob,
        p_member_profile_id: prof?.id || null,
        p_member_share_id: prof?.share_id || '',
        p_auto_spillover: true
      });

      if (!res || res.ok === false) {
        const msg = res?.message || 'नेटवर्क में जोड़ने में समस्या।';
        if (res?.status === 'already_linked') {
          const box = document.getElementById('tnLookupResultsBox');
          if (box) {
            box.style.display = 'block';
            box.innerHTML = `
              <div style="background:#fef2f2;border:2px solid #dc2626;border-radius:10px;padding:12px;color:#7f1d1d;">
                <div style="font-weight:900;font-size:0.92rem;">🔒 यह यूज़र पहले से जुड़ा है!</div>
                <div style="font-size:0.82rem;margin-top:4px;font-weight:700;">
                  नाम: <strong>${escHtml(res.member_name || name)}</strong> (${escHtml(mobile)})<br>
                  मौजूदा Upline: <strong>${escHtml(res.existing_upline_name || res.existing_upline_mobile)}</strong> • ${res.existing_team_side === 'team_2' ? 'Team 2 (Working)' : 'Team 1 (Power)'}<br>
                  <em>असली नेटवर्क अपरिवर्तित है (बदलाव केवल Admin कर सकते हैं)।</em>
                </div>
                <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
                  <button type="button" onclick="window.location.href='/pages/myteam-dairy.html#tnTeamTreeSection'" style="background:#0052cc;color:#fff;border:none;padding:7px 12px;border-radius:7px;font-weight:900;font-size:0.78rem;cursor:pointer;">🌳 Team Tree देखें</button>
                  <button type="button" data-row='${escHtml(JSON.stringify({ name: res.member_name || name, mobile, share_id: res.member_share_id || '', company_distributor_id: res.company_distributor_id || memberNetsurfId }))}' onclick="window.AarogyamTeamNetwork.addLockedUserToSideDiary(this)" style="background:#f59e0b;color:#000;border:none;padding:7px 12px;border-radius:7px;font-weight:900;font-size:0.78rem;cursor:pointer;">📋 Side Diary में जोड़ें</button>
                </div>
              </div>
            `;
          }
          toast('⚠️ ' + msg, 'warning');
          return;
        }
        alert('⚠️ ' + msg);
        return;
      }

      // 3. Set initial target if provided (and trigger rollup)
      const meta = getActiveCycleMeta();
      if (initTarget > 0) {
        await callRpc('fn_upsert_cycle_target_and_rollup', {
          p_cycle_key: meta.cycleKey,
          p_member_mobile: mobile,
          p_actor_mobile: myMob,
          p_actor_role: 'upline',
          p_assigned_by_upline_target: initTarget,
          p_start_date: meta.startDate || null,
          p_end_date: meta.endDate || null
        });
      }

      // 4. Mark any old Survey record for this mobile as promoted to Team (zero surveys schema change)
      markSurveyPromotedInCloud(mobile, myMob, memberNetsurfId).catch(() => { });

      // 5. Sync into local diary as promoted Team Member (excluded from Survey promotion!)
      upsertDiaryEntryLocal({
        name: prof?.full_name || name,
        mobile: mobile,
        place: place || 'स्थानीय',
        type: 'team',
        team_status: 'joined',
        aarogyam_id: prof?.share_id || '',
        netsurf_id: memberNetsurfId,
        custom_filter: 'company',
        team_side: teamSide,
        team_category: teamCategory,
        is_network_member: true,
        is_survey_promoted: true,
        target_amount: initTarget,
        need: 'डायरेक्ट बिज़नेस प्लान'
      });

      invalidateSnapshotCache(myMob);
      const formEl = document.getElementById('teamNetworkEntryForm');
      if (formEl) formEl.reset();
      const mobBanner = document.getElementById('tnMobileLookupBanner');
      if (mobBanner) mobBanner.textContent = '';
      hydrateSelfTeamDefaultsOnForm();
      checkPlacementSlotPreview();
      openUserJoinWelcomeModal({
        memberName: prof?.full_name || name,
        memberMobile: mobile,
        memberCid: memberNetsurfId,
        memberShareId: prof?.share_id || '',
        shareCode: prof?.share_id || g1Res?.share_id || getUserShareId() || 'AI000004',
        uplineName: res.placed_under_name || upRes?.name || uplineMobile,
        uplineCid: res.placed_under_cid || uplineNetsurfId,
        introducerName: g1Res?.name || gen1Mobile,
        introducerCid: gen1NetsurfId,
        teamSide
      });
    } catch (err) {
      alert('⚠️ टीम जोड़ने में त्रुटि: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🚀 नेटवर्क में जोड़ें + WhatsApp स्वागत भेजें'; }
    }
  }

  // -------------------------------------------------------------
  // 5. ZERO-EGRESS CLOUD SNAPSHOT & TARGET WATCH LOCK
  // -------------------------------------------------------------
  async function fetchMyRadarSnapshot(forceCloud) {
    const mob = getUserMobile();
    if (mob.length !== 10) return null;
    const meta = getActiveCycleMeta();
    const cacheKey = getSnapshotCacheKey(mob, meta.cycleKey);

    if (!forceCloud) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
        if (cached && cached._ts && (Date.now() - cached._ts < SNAPSHOT_TTL_MS)) {
          latestSnapshot = cached.data;
          return latestSnapshot;
        }
      } catch (_) { }
    }

    const data = await callRpc('fn_get_radar_tree_snapshot', {
      p_member_mobile: mob,
      p_cycle_key: meta.cycleKey
    });
    latestSnapshot = data || { self_node: {}, self_target: {}, direct_children: [], g1_members: [] };
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify({ _ts: Date.now(), data: latestSnapshot }));
    } catch (_) { }
    return latestSnapshot;
  }

  async function refreshCloudRadarUI(forceCloud) {
    try {
      const snap = await fetchMyRadarSnapshot(Boolean(forceCloud));
      if (!snap) return;
      renderTeamRadarSummaryAndTables(snap);
      if (window.AarogyamETailer && typeof window.AarogyamETailer.renderGrowthProjection === 'function') {
        window.AarogyamETailer.renderGrowthProjection();
      }
      if (forceCloud) toast('🔄 लाइव टीम नेटवर्क व टारगेट डेटा सिंक हो गया!', 'success');
    } catch (err) {
      console.warn('refreshCloudRadarUI notice:', err);
    }
  }

  async function markSurveyPromotedInCloud(memberMobile, ownerMobile, memberNetsurfId) {
    const cleanM = cleanMob10(memberMobile);
    const cleanOwner = cleanMob10(ownerMobile || getUserMobile());
    if (cleanM.length !== 10 || cleanOwner.length !== 10) return;
    const headers = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' };
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/surveys?mobile=eq.${cleanM}&category_answers->>created_by_mobile=eq.${cleanOwner}&select=id,category_answers&limit=1`, { headers });
      if (!r.ok) return;
      const rows = await r.json();
      if (Array.isArray(rows) && rows[0] && rows[0].id) {
        const nextAns = Object.assign({}, rows[0].category_answers || {}, {
          entity_type: 'team',
          promoted_to_team: true,
          netsurf_id: memberNetsurfId || (rows[0].category_answers && rows[0].category_answers.netsurf_id) || ''
        });
        await fetch(`${SUPABASE_URL}/rest/v1/surveys?id=eq.${rows[0].id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ occupation: 'टीम साथी (Joined)', category_answers: nextAns, updated_at: new Date().toISOString() })
        });
      }
    } catch (_) { }
  }

  async function syncMemberRemarkToCloud(memberMobile, targetAmt, achievedAmt, startDate, endDate) {
    const cleanM = cleanMob10(memberMobile);
    const myMob = getUserMobile();
    if (cleanM.length !== 10 || myMob.length !== 10) return null;
    const meta = getActiveCycleMeta();
    try {
      const res = await callRpc('fn_upsert_cycle_target_and_rollup', {
        p_cycle_key: meta.cycleKey,
        p_member_mobile: cleanM,
        p_actor_mobile: myMob,
        p_actor_role: 'upline',
        p_assigned_by_upline_target: Number(targetAmt) >= 0 ? Number(targetAmt) : null,
        p_self_achieved: Number(achievedAmt) >= 0 ? Number(achievedAmt) : null,
        p_start_date: startDate || meta.startDate || null,
        p_end_date: endDate || meta.endDate || null
      });
      if (res && res.ok === false) {
        toast('🔒 ' + (res.message || 'टारगेट फ़्रीज़ है!'), 'warning');
      } else {
        invalidateSnapshotCache(myMob);
      }
      return res;
    } catch (_) { return null; }
  }

  // Called by smart-etailer-engine.js after Radar renders OR when user saves Radar target modal
  async function syncOwnTargetToCloud(radarObj, confirmFreeze) {
    const mob = getUserMobile();
    if (mob.length !== 10) return { ok: false, message: 'मोबाइल लॉगिन नहीं है' };
    const meta = getActiveCycleMeta();
    const entries = getDiaryEntriesLocal().filter(e => !e.is_side_diary);
    const consumerTarget = entries
      .filter(e => e.type === 'customer' || e.type === 'autoship' || e.is_autoship)
      .reduce((acc, e) => acc + (Number(e.target_amount) || 0), 0);
    const consumerAchieved = entries
      .filter(e => e.type === 'customer' || e.type === 'autoship' || e.is_autoship)
      .reduce((acc, e) => acc + (Number(e.achieved_amount) || 0), 0);

    // Prevent double-counting: p_self_target is ONLY personal gap above downline + consumer
    const snap = latestSnapshot || await fetchMyRadarSnapshot(false).catch(() => null);
    const downlineSum = Number(snap?.self_target?.downline_target_sum) || 0;
    const totalWanted = Number(radarObj?.salesTarget) || 0;
    const pureSelfTarget = Math.max(0, totalWanted - downlineSum - consumerTarget);

    let calcState = null;
    try {
      calcState = JSON.parse(localStorage.getItem('SMART_ETAILER_INCOME_CALC_' + mob) || 'null');
    } catch (_) { }

    const res = await callRpc('fn_upsert_cycle_target_and_rollup', {
      p_cycle_key: meta.cycleKey,
      p_member_mobile: mob,
      p_actor_mobile: mob,
      p_actor_role: 'user',
      p_self_target: pureSelfTarget,
      p_consumer_target: consumerTarget,
      p_self_achieved: Number(radarObj?.salesAchieved) || 0,
      p_consumer_achieved: consumerAchieved,
      p_weekly_retail_json: calcState ? { weeksCount: calcState.weeksCount || 1, weeks: calcState.weeks || [0, 0, 0, 0] } : null,
      p_confirm_freeze: Boolean(confirmFreeze),
      p_start_date: radarObj?.startDate || meta.startDate || null,
      p_end_date: radarObj?.endDate || meta.endDate || null
    });

    if (res && res.ok === false) {
      toast('🔒 ' + (res.message || 'टारगेट फ़्रीज़ है!'), 'warning');
      return res;
    }
    invalidateSnapshotCache(mob);
    await refreshCloudRadarUI(true);
    return res;
  }

  // -------------------------------------------------------------
  // 6. AC RADAR 4-BOX SUMMARY, G1 & TURNOVER TABLES, TREE, SUGGESTIONS
  // -------------------------------------------------------------
  function renderTeamRadarSummaryAndTables(snap) {
    const mount = document.getElementById('tnCloudRadarDashboardMount');
    if (!mount || !snap) return;

    const st = snap.self_target || {};
    const children = Array.isArray(snap.direct_children) ? snap.direct_children : [];
    const g1List = Array.isArray(snap.g1_members) ? snap.g1_members : [];

    const t1Target = Number(st.team1_target) || 0;
    const t1Ach = Number(st.team1_achieved) || 0;
    const t2Target = Number(st.team2_target) || 0;
    const t2Ach = Number(st.team2_achieved) || 0;
    const totalTeamTarget = Number(st.downline_target_sum) || (t1Target + t2Target);
    const totalTeamAch = Number(st.team_achieved_sum) || (t1Ach + t2Ach);
    const powerCF = Number(st.power_carry_forward) || 0;
    const g1Target = Number(st.gen1_business_target) || 0;
    const g1Ach = Number(st.gen1_business_achieved) || 0;
    const genTeamTarget = Number(st.gen_team_target) || 0;
    const genTeamAch = Number(st.gen_team_achieved) || 0;
    const isFrozen = Boolean(st.is_frozen);
    const assignedByUpline = Number(st.assigned_by_upline_target) || 0;
    const realCommitted = Number(st.effective_total_target) || ((Number(st.self_target) || 0) + (Number(st.consumer_target) || 0) + totalTeamTarget);
    const cabinetMembers = children.filter(c => c.is_cabinet);

    // Sync freeze banner inside #radarTargetModal and AC Radar top bar
    const freezeBadge = isFrozen
      ? `<span style="background:#fef2f2;color:#b91c1c;border:1.5px solid #dc2626;padding:3px 10px;border-radius:14px;font-size:0.74rem;font-weight:900;">🔒 फ़्रीज़ लॉक (कम नहीं कर सकते, केवल बढ़ा सकते हैं • Unfreeze केवल Admin)</span>`
      : `<span style="background:#ecfdf5;color:#15803d;border:1.5px solid #16a34a;padding:3px 10px;border-radius:14px;font-size:0.74rem;font-weight:900;">✏️ एडिट सक्रिय (Confirm कर फ़्रीज़ कर सकते हैं)</span>`;

    let uplineAssignNote = '';
    if (assignedByUpline > 0) {
      if (realCommitted < assignedByUpline) {
        const pendingGap = assignedByUpline - realCommitted;
        uplineAssignNote = `
          <div style="background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;padding:9px 11px;font-size:0.78rem;color:#78350f;margin-bottom:10px;">
            <div style="font-weight:900;margin-bottom:4px;">📩 अपलाइन द्वारा प्रस्तावित लक्ष्य: <strong>₹${assignedByUpline.toLocaleString('hi-IN')}</strong></div>
            <div style="font-weight:700;margin-bottom:6px;">
              ✅ आपका / टीम द्वारा पक्का (Real Rollup): <strong>₹${realCommitted.toLocaleString('hi-IN')}</strong> • ⏳ बाकी (लंबित): <strong>₹${pendingGap.toLocaleString('hi-IN')}</strong><br>
              <span style="font-size:0.72rem;color:#92400e;">जब आप अपनी डाउनलाइन में टारगेट बाँटेंगे या नीचे बटन से Confirm करेंगे, तभी यह रियल रूप से ऊपर तक जुड़ेगा।</span>
            </div>
            <button type="button" onclick="window.AarogyamTeamNetwork.acceptProposedUplineTarget(${assignedByUpline})" style="background:#d97706;color:#fff;border:none;padding:6px 12px;border-radius:7px;font-weight:900;font-size:0.75rem;cursor:pointer;">
              ✅ ₹${assignedByUpline.toLocaleString('hi-IN')} को अपना लक्ष्य पक्का (Confirm) करें
            </button>
          </div>`;
      } else {
        uplineAssignNote = `<div style="background:#ecfdf5;border:1.5px solid #16a34a;border-radius:8px;padding:7px 10px;font-size:0.78rem;font-weight:800;color:#14532d;margin-bottom:10px;">👑 अपलाइन प्रस्तावित लक्ष्य <strong>₹${assignedByUpline.toLocaleString('hi-IN')}</strong> पूरा पक्का हो गया है (Real Rollup: ₹${realCommitted.toLocaleString('hi-IN')}) ✅</div>`;
      }
    }

    const treeBodyMount = document.getElementById('acStripBody_tree');
    const reportsBodyMount = document.getElementById('acStripBody_reports');
    const hasUnifiedDock = Boolean(treeBodyMount && reportsBodyMount);

    // Update live concise subtitles on the 6-button Strip Dock
    const subTree = document.getElementById('acStripSub_tree');
    const subRep = document.getElementById('acStripSub_reports');
    const subSug = document.getElementById('acStripSub_suggestions');
    if (subTree) subTree.textContent = `L1: ${children.length} Direct • 👑 ${cabinetMembers.length} Cabinet`;
    if (subRep) subRep.textContent = `T1: ₹${t1Target.toLocaleString('hi-IN')} (CF: ₹${powerCF.toLocaleString('hi-IN')}) • T2: ₹${t2Target.toLocaleString('hi-IN')}`;
    if (subSug) subSug.textContent = cabinetMembers.length > 0 ? 'टीम बैलेंस व रन-रेट सलाह' : 'साप्ताहिक स्लैब व लक्ष्य सलाह';

    mount.innerHTML = `
      <div style="margin-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div>${freezeBadge}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${!isFrozen ? `<button type="button" onclick="window.AarogyamTeamNetwork.confirmAndFreezeOwnTarget()" style="background:#dc2626;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:900;font-size:0.76rem;cursor:pointer;">🔒 Confirm & Freeze करें</button>` : ''}
            <button type="button" onclick="window.AarogyamTeamNetwork.refreshCloudRadarUI(true)" style="background:#0f172a;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:900;font-size:0.76rem;cursor:pointer;">🔄 Live Team Sync</button>
            <button type="button" onclick="window.AarogyamTeamNetwork.downloadTeamExcelWorkbook()" style="background:#16a34a;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:900;font-size:0.76rem;cursor:pointer;">📊 Excel (.xlsx)</button>
          </div>
        </div>
        ${uplineAssignNote}
      </div>
    `;

    const treeSectionHtml = `
      <div id="tnTeamTreeSection" style="background:#ffffff;border:2px solid #0f172a;border-radius:12px;padding:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <strong style="font-size:0.92rem;color:#0f172a;">🌳 टीम नेटवर्क स्ट्रक्चर (L1: ${children.length} • 👑 ${cabinetMembers.length})</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${activeTreeViewMode === 'tree' && children.some(c => Number(c.direct_children_count) > 0) ? `<button type="button" onclick="window.AarogyamTeamNetwork.toggleExpandAllLevel2()" style="background:#0052cc;color:#fff;border:none;padding:6px 10px;border-radius:8px;font-weight:900;font-size:0.74rem;cursor:pointer;">🌳 सभी L2 खोलें/बंद करें</button>` : ''}
            <button type="button" onclick="window.AarogyamTeamNetwork.toggleAcQueuePanel()" style="background:${acQueueOpen ? '#6d28d9' : '#16a34a'};color:#fff;border:none;padding:6px 11px;border-radius:8px;font-weight:900;font-size:0.74rem;cursor:pointer;">⚡ कतार रिमाइंडर (Next ➔ Next)</button>
            <button type="button" onclick="window.location.href='/pages/myteam-followup.html'" style="background:#0f172a;color:#fff;border:none;padding:6px 10px;border-radius:8px;font-weight:900;font-size:0.74rem;cursor:pointer;">📢 Followup Hub</button>
          </div>
        </div>
        <div id="acQueueReminderMount" style="display:${acQueueOpen ? 'block' : 'none'};margin-bottom:10px;"></div>

        <!-- Clean 2-Tab View Switcher (No Clutter) -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;background:#f1f5f9;padding:4px;border-radius:10px;border:1.5px solid #cbd5e1;">
          <button type="button" onclick="window.AarogyamTeamNetwork.setTreeViewMode('binary_tree')"
            style="padding:8px 6px;border-radius:7px;font-size:0.75rem;font-weight:900;cursor:pointer;border:none;background:${activeTreeViewMode !== 'levels' ? '#7e22ce' : 'transparent'};color:${activeTreeViewMode !== 'levels' ? '#fff' : '#0f172a'};">
            🌲 Binary Tree (Team 1 / 2)
          </button>
          <button type="button" onclick="window.AarogyamTeamNetwork.setTreeViewMode('levels')"
            style="padding:8px 6px;border-radius:7px;font-size:0.75rem;font-weight:900;cursor:pointer;border:none;background:${activeTreeViewMode === 'levels' ? '#15803d' : 'transparent'};color:${activeTreeViewMode === 'levels' ? '#fff' : '#0f172a'};">
            🌱 Generation / Level सूची
          </button>
        </div>

        <details style="margin-bottom:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;">
          <summary style="cursor:pointer;font-size:0.75rem;font-weight:900;color:#334155;">🎛️ फ़िल्टर व रंग स्टेटस (खोलें)</summary>
          <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:0.68rem;font-weight:800;color:#334155;margin:6px 0;">
            <span>🔴 बाकी</span>
            <span>🟠 प्रस्तावित</span>
            <span>🔵 सेट</span>
            <span>🟢 अचीव्ड</span>
            <span>⚫ लॉक</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            ${[
              ['all', '🌟 सभी'],
              ['cabinet', '👑 Cabinet'],
              ['team_1', '💪 Team 1 (Power)'],
              ['team_2', '⚡ Team 2 (Weaker)'],
              ['generation', '🌱 G1']
            ].map(([k, lbl]) => `
              <button type="button" onclick="window.AarogyamTeamNetwork.setTreeFilter('${k}')"
                style="padding:5px 10px;border-radius:16px;font-size:0.72rem;font-weight:900;cursor:pointer;border:1.5px solid ${activeTreeFilter === k ? '#0f172a' : '#cbd5e1'};background:${activeTreeFilter === k ? '#0f172a' : '#fff'};color:${activeTreeFilter === k ? '#fff' : '#0f172a'};">
                ${lbl}
              </button>
            `).join('')}
          </div>
        </details>
        <input type="text" placeholder="🔍 नाम, मोबाइल या Netsurf ID से खोजें..." value="${escHtml(activeTreeSearch)}"
          oninput="window.AarogyamTeamNetwork.setTreeSearch(this.value)"
          style="width:100%;padding:8px 10px;border:1.5px solid #94a3b8;border-radius:8px;font-size:0.84rem;font-weight:700;margin-bottom:8px;box-sizing:border-box;">
        <div id="tnTeamTreeNodesList"></div>
      </div>
    `;

    const reportsSectionHtml = `
      <div style="background:#ffffff;border:2px solid #1e3a8a;border-radius:12px;padding:12px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:8px;">
          <div onclick="window.AarogyamTeamNetwork.openTeamSideListModal('team_1','target')" style="background:#fffbeb;border:2px solid #d97706;border-radius:10px;padding:10px;text-align:center;cursor:pointer;" title="क्लिक करके Team 1 की पूरी सूची देखें">
            <div style="font-size:0.72rem;font-weight:900;color:#92400e;">💪 Team 1 (Power) टारगेट 🔍</div>
            <div style="font-size:1.15rem;font-weight:900;color:#b45309;margin-top:2px;">₹${t1Target.toLocaleString('hi-IN')}</div>
          </div>
          <div onclick="window.AarogyamTeamNetwork.openTeamSideListModal('team_1','achieved')" style="background:#fefce8;border:2px solid #eab308;border-radius:10px;padding:10px;text-align:center;cursor:pointer;">
            <div style="font-size:0.72rem;font-weight:900;color:#854d0e;">🏆 Team 1 अचीव्ड 🔍</div>
            <div style="font-size:1.15rem;font-weight:900;color:#a16207;margin-top:2px;">₹${t1Ach.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.66rem;font-weight:800;color:#92400e;">(⚡ Power CF: ₹${powerCF.toLocaleString('hi-IN')})</div>
          </div>
          <div onclick="window.AarogyamTeamNetwork.openTeamSideListModal('team_2','target')" style="background:#eff6ff;border:2px solid #2563eb;border-radius:10px;padding:10px;text-align:center;cursor:pointer;" title="क्लिक करके Team 2 की पूरी सूची देखें">
            <div style="font-size:0.72rem;font-weight:900;color:#1e40af;">⚡ Team 2 (Working) टारगेट 🔍</div>
            <div style="font-size:1.15rem;font-weight:900;color:#1d4ed8;margin-top:2px;">₹${t2Target.toLocaleString('hi-IN')}</div>
          </div>
          <div onclick="window.AarogyamTeamNetwork.openTeamSideListModal('team_2','achieved')" style="background:#ecfeff;border:2px solid #0891b2;border-radius:10px;padding:10px;text-align:center;cursor:pointer;">
            <div style="font-size:0.72rem;font-weight:900;color:#155e75;">🏆 Team 2 अचीव्ड 🔍</div>
            <div style="font-size:1.15rem;font-weight:900;color:#0e7490;margin-top:2px;">₹${t2Ach.toLocaleString('hi-IN')}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;padding:8px 10px;margin-bottom:10px;">
          <div style="font-size:0.76rem;color:#78350f;font-weight:800;">
            ⚡ <strong>Power Carry-Forward:</strong> ₹${powerCF.toLocaleString('hi-IN')} <span style="font-weight:700;">(पिछले साइकिल / मैन्युअल Power बिज़नेस)</span>
          </div>
          <button type="button" onclick="window.AarogyamTeamNetwork.openPowerCarryForwardModal()" style="background:#d97706;color:#fff;border:none;padding:6px 11px;border-radius:7px;font-weight:900;font-size:0.74rem;cursor:pointer;">
            ⚡ Power Carry-Forward जोड़ें
          </button>
        </div>

        <div id="tnFyCyclesMount" style="margin-bottom:10px;"></div>

        <div style="background:#f0fdf4;border:2px solid #16a34a;border-radius:12px;padding:12px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <strong style="font-size:0.94rem;color:#14532d;">🌱 Generation 1 (G1) बिज़नेस टेबल (${g1List.length} डायरेक्ट G1)</strong>
            <span style="font-size:0.80rem;font-weight:900;color:#15803d;">G1 टारगेट: ₹${g1Target.toLocaleString('hi-IN')} | अचीव: ₹${g1Ach.toLocaleString('hi-IN')}</span>
          </div>
          <input type="text" placeholder="🔍 G1 साथी खोजें..." value="${escHtml(g1SearchQuery)}"
            oninput="window.AarogyamTeamNetwork.setG1Search(this.value)"
            style="width:100%;padding:7px 10px;border:1.5px solid #16a34a;border-radius:7px;font-size:0.82rem;margin-bottom:8px;box-sizing:border-box;">
          <div id="tnG1TableMount" style="overflow-x:auto;"></div>
        </div>

        <div style="background:#eff6ff;border:2px solid #2563eb;border-radius:12px;padding:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <strong style="font-size:0.94rem;color:#1e3a8a;">📊 Team Turnover (T1 + T2) व डबल क्रेडिट सारांश</strong>
            <span style="font-size:0.80rem;font-weight:900;color:#1d4ed8;">कुल टीम टारगेट: ₹${totalTeamTarget.toLocaleString('hi-IN')} | अचीव: ₹${totalTeamAch.toLocaleString('hi-IN')}</span>
          </div>
          <div style="font-size:0.76rem;color:#1e40af;font-weight:800;margin-bottom:8px;background:#dbeafe;padding:6px 10px;border-radius:7px;">
            ℹ️ दोहरा लाभ: आपका G1 बिज़नेस (₹${g1Ach.toLocaleString('hi-IN')} अचीव / ₹${genTeamAch.toLocaleString('hi-IN')} जनरेशन ट्री) <strong>G1 कमीशन</strong> में भी जुड़ता है और पूरे <strong>Team Turnover (₹${totalTeamAch.toLocaleString('hi-IN')})</strong> में भी जुड़ता है।
          </div>
          <input type="text" placeholder="🔍 टीम टर्नओवर साथी खोजें..." value="${escHtml(turnoverSearchQuery)}"
            oninput="window.AarogyamTeamNetwork.setTurnoverSearch(this.value)"
            style="width:100%;padding:7px 10px;border:1.5px solid #2563eb;border-radius:7px;font-size:0.82rem;margin-bottom:8px;box-sizing:border-box;">
          <div id="tnTurnoverTableMount" style="overflow-x:auto;"></div>
        </div>
      </div>
    `;

    if (hasUnifiedDock) {
      treeBodyMount.innerHTML = treeSectionHtml;
      reportsBodyMount.innerHTML = reportsSectionHtml;
    } else {
      mount.innerHTML += treeSectionHtml + reportsSectionHtml + '<div id="tnSuggestionsMount"></div>';
    }

    renderFyCyclesSection(snap);
    renderSuggestionsCard(snap);
    renderTreeNodes(children);
    renderG1Table(g1List);
    renderTurnoverTable(children);
    autoExpandLevel2IfSmall(children);
    if (acQueueOpen) renderAcQueuePanel();
  }

  async function autoExpandLevel2IfSmall(children) {
    const cycleKey = getActiveCycleMeta().cycleKey;
    if (autoExpandedCycles.has(cycleKey)) return;
    const withKids = (children || []).filter(c => Number(c.direct_children_count) > 0);
    if (withKids.length === 0 || withKids.length > 6) return;
    autoExpandedCycles.add(cycleKey);
    try {
      await Promise.all(withKids.map(async (c) => {
        expandedNodes.add(c.member_mobile);
        if (!treeCacheByParent.has(c.member_mobile)) {
          const kids = await callRpc('fn_get_downline_children', {
            p_parent_mobile: c.member_mobile,
            p_cycle_key: cycleKey
          });
          treeCacheByParent.set(c.member_mobile, Array.isArray(kids) ? kids : []);
        }
      }));
      if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
    } catch (_) { }
  }

  async function toggleExpandAllLevel2() {
    if (!latestSnapshot || !Array.isArray(latestSnapshot.direct_children)) return;
    const withKids = latestSnapshot.direct_children.filter(c => Number(c.direct_children_count) > 0);
    if (withKids.length === 0) {
      toast('ℹ️ अभी किसी Level 1 साथी के नीचे Level 2 सदस्य नहीं जुड़ा है।', 'info');
      return;
    }
    const allOpen = withKids.every(c => expandedNodes.has(c.member_mobile));
    if (allOpen) {
      withKids.forEach(c => expandedNodes.delete(c.member_mobile));
      renderTreeNodes(latestSnapshot.direct_children);
      return;
    }
    const cycleKey = getActiveCycleMeta().cycleKey;
    await Promise.all(withKids.map(async (c) => {
      expandedNodes.add(c.member_mobile);
      if (!treeCacheByParent.has(c.member_mobile)) {
        try {
          const kids = await callRpc('fn_get_downline_children', {
            p_parent_mobile: c.member_mobile,
            p_cycle_key: cycleKey
          });
          treeCacheByParent.set(c.member_mobile, Array.isArray(kids) ? kids : []);
        } catch (_) { }
      }
    }));
    renderTreeNodes(latestSnapshot.direct_children);
  }

  function renderSuggestionsCard(snap) {
    const box = document.getElementById('tnSuggestionsMount');
    if (!box || !snap) return;
    const st = snap.self_target || {};
    const children = Array.isArray(snap.direct_children) ? snap.direct_children : [];
    const t1 = Number(st.team1_target) || 0;
    const t2 = Number(st.team2_target) || 0;
    const t1Ach = Number(st.team1_achieved) || 0;
    const t2Ach = Number(st.team2_achieved) || 0;
    const cabinetZero = children.filter(c => c.is_cabinet && !(Number(c.effective_total_target) > 0));
    const suggestions = [];

    if (Math.abs(t1 - t2) > 5000) {
      const weakSide = t1 < t2 ? 'Team 1 (Power)' : 'Team 2 (Working)';
      const diff = Math.abs(t1 - t2);
      suggestions.push(`⚖️ <strong>टीम बैलेंस सुझाव:</strong> आपका <strong>${weakSide}</strong> ₹${diff.toLocaleString('hi-IN')} कम है — इसे बराबर करने पर Team Commission मैचिंग अधिकतम मिलेगी!`);
    }
    if (cabinetZero.length > 0) {
      suggestions.push(`👑 <strong>Cabinet अलर्ट:</strong> आपके ${cabinetZero.length} Cabinet लीडर्स (${cabinetZero.slice(0, 3).map(x => escHtml(x.member_name)).join(', ')}) ने अभी टारगेट सेट नहीं किया है।`);
    }

    // Weekly Retail slab nudge
    const mob = getUserMobile();
    let calc = null;
    try { calc = JSON.parse(localStorage.getItem('SMART_ETAILER_INCOME_CALC_' + mob) || 'null'); } catch (_) { }
    if (calc && Array.isArray(calc.weeks)) {
      const wIdx = Math.max(0, (Number(calc.weeksCount) || 1) - 1);
      const wAmt = Number(calc.weeks[wIdx]) || 0;
      if (wAmt > 0 && wAmt <= 2000) {
        suggestions.push(`🛒 <strong>Retail स्लैब अपग्रेड:</strong> Week ${wIdx + 1} में ₹${(2001 - wAmt).toLocaleString('hi-IN')} जोड़ते ही कमीशन <strong>5% से 10%</strong> हो जाएगा!`);
      } else if (wAmt > 2000 && wAmt <= 4000) {
        suggestions.push(`🛒 <strong>Retail स्लैब अपग्रेड:</strong> Week ${wIdx + 1} में ₹${(4001 - wAmt).toLocaleString('hi-IN')} जोड़ते ही कमीशन <strong>10% से 12%</strong> हो जाएगा!`);
      } else if (wAmt > 4000 && wAmt <= 8000) {
        suggestions.push(`🛒 <strong>Retail स्लैब अपग्रेड:</strong> Week ${wIdx + 1} में ₹${(8001 - wAmt).toLocaleString('hi-IN')} जोड़ते ही सीधा <strong>15% मैक्सिमम रिटेल</strong> खुलेगा!`);
      }
    }

    // Daily run rate
    const meta = getActiveCycleMeta();
    const endDt = new Date(meta.endDate + 'T23:59:59');
    const daysLeft = Math.max(1, Math.ceil((endDt.getTime() - Date.now()) / 86400000));
    const totalT = Number(st.effective_total_target) || 0;
    const totalA = (Number(st.self_achieved) || 0) + (Number(st.consumer_achieved) || 0) + (Number(st.team_achieved_sum) || 0);
    if (totalT > totalA) {
      const dailyReq = Math.ceil((totalT - totalA) / daysLeft);
      suggestions.push(`📅 <strong>दैनिक रन-रेट:</strong> क्लोज़िंग में ${daysLeft} दिन शेष हैं — लक्ष्य पूरा करने के लिए प्रतिदिन <strong>₹${dailyReq.toLocaleString('hi-IN')}/दिन</strong> बिज़नेस ज़रूरी है।`);
    }

    if (suggestions.length === 0) {
      suggestions.push('✅ शानदार गति! आपकी टीम के सभी लीडर्स का टारगेट सेट और संतुलित है।');
    }

    box.innerHTML = `
      <div style="background:#fff7ed;border:2px solid #f97316;border-radius:12px;padding:10px 12px;">
        <div style="font-size:0.86rem;font-weight:900;color:#9a3412;margin-bottom:6px;">💡 स्मार्ट सुझाव व लक्ष्य रणनीति (Smart Suggestions):</div>
        <ul style="margin:0;padding-left:18px;font-size:0.78rem;color:#7c2d12;font-weight:700;line-height:1.5;">
          ${suggestions.map(s => `<li>${s}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  function filterNodeItem(n) {
    if (activeTreeFilter === 'cabinet' && !n.is_cabinet) return false;
    if (activeTreeFilter === 'team_1' && n.team_side !== 'team_1') return false;
    if (activeTreeFilter === 'team_2' && n.team_side !== 'team_2') return false;
    if (activeTreeFilter === 'generation' && !n.is_generation) return false;
    if (activeTreeSearch) {
      const q = activeTreeSearch.toLowerCase();
      const hit = (n.member_name || '').toLowerCase().includes(q)
        || (n.member_mobile || '').includes(q)
        || (n.company_distributor_id || '').toLowerCase().includes(q)
        || (n.member_share_id || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  }

  function nodeMatchesFilterRecursive(n) {
    if (filterNodeItem(n)) return true;
    const kids = treeCacheByParent.get(n.member_mobile) || [];
    return kids.some(c => nodeMatchesFilterRecursive(c));
  }

  function renderBreadcrumbBarHtml() {
    if (focusBreadcrumb.length === 0) return '';
    const selfCid = latestSnapshot?.self_node?.company_distributor_id || 'आप';
    const crumbs = [`<button type="button" onclick="window.AarogyamTeamNetwork.jumpToBreadcrumb(-1)" style="background:#0f172a;color:#fff;border:none;padding:4px 9px;border-radius:6px;font-size:0.74rem;font-weight:900;cursor:pointer;">🏠 आप (${escHtml(selfCid)})</button>`];
    focusBreadcrumb.forEach((b, idx) => {
      const isLast = idx === focusBreadcrumb.length - 1;
      crumbs.push(`<span style="color:#64748b;font-weight:900;">›</span>`);
      crumbs.push(`<button type="button" onclick="window.AarogyamTeamNetwork.jumpToBreadcrumb(${idx})" style="background:${isLast ? '#0052cc' : '#e2e8f0'};color:${isLast ? '#fff' : '#0f172a'};border:none;padding:4px 9px;border-radius:6px;font-size:0.74rem;font-weight:900;cursor:pointer;">L${idx + 1}: ${escHtml(b.name)}</button>`);
    });
    return `
      <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:9px;padding:7px 9px;margin-bottom:8px;">
        ${crumbs.join('')}
      </div>
    `;
  }

  function getActiveFocusChildren(level1List) {
    if (focusBreadcrumb.length === 0) return Array.isArray(level1List) ? level1List : [];
    const cur = focusBreadcrumb[focusBreadcrumb.length - 1];
    return treeCacheByParent.get(cur.mobile) || [];
  }

  async function drillIntoTreeNode(mob, name, cid) {
    const clean = cleanMob10(mob);
    if (!clean) return;
    const existingIdx = focusBreadcrumb.findIndex(b => cleanMob10(b.mobile) === clean);
    if (existingIdx >= 0) {
      focusBreadcrumb = focusBreadcrumb.slice(0, existingIdx + 1);
    } else {
      focusBreadcrumb.push({ mobile: clean, name: name || clean, cid: cid || '' });
    }
    treePage = 1;
    if (!treeCacheByParent.has(clean)) {
      try {
        const meta = getActiveCycleMeta();
        const kids = await callRpc('fn_get_downline_children', {
          p_parent_mobile: clean,
          p_cycle_key: meta.cycleKey
        });
        treeCacheByParent.set(clean, Array.isArray(kids) ? kids : []);
      } catch (err) {
        toast('⚠️ डाउनलाइन लोड त्रुटि: ' + err.message, 'warning');
      }
    }
    if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
  }

  function jumpToBreadcrumb(idx) {
    if (idx < 0) {
      focusBreadcrumb = [];
    } else {
      focusBreadcrumb = focusBreadcrumb.slice(0, idx + 1);
    }
    treePage = 1;
    if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
  }

  function setTreeViewMode(mode) {
    activeTreeViewMode = ['tree', 'binary_tree', 'binary', 'levels'].includes(mode) ? mode : 'tree';
    treePage = 1;
    if (latestSnapshot) renderTeamRadarSummaryAndTables(latestSnapshot);
  }

  function setFyQuarter(q) {
    activeFyQuarter = q;
    if (latestSnapshot) renderFyCyclesSection(latestSnapshot);
  }

  function getCurrentFyQuarterCode() {
    const m = new Date().getMonth() + 1;
    if (m >= 4 && m <= 6) return 'Q1';
    if (m >= 7 && m <= 9) return 'Q2';
    if (m >= 10 && m <= 12) return 'Q3';
    return 'Q4';
  }

  function getQuarterCyclesList(qCode) {
    const now = new Date();
    const yr = now.getFullYear();
    const m = now.getMonth() + 1;
    const fyStartYear = m >= 4 ? yr : (yr - 1);
    const map = {
      Q1: [
        { k: `${fyStartYear}-04-01`, lbl: 'Apr 1 (1–15)' },
        { k: `${fyStartYear}-04-16`, lbl: 'Apr 2 (16–30)' },
        { k: `${fyStartYear}-05-01`, lbl: 'May 1 (1–15)' },
        { k: `${fyStartYear}-05-16`, lbl: 'May 2 (16–31)' },
        { k: `${fyStartYear}-06-01`, lbl: 'Jun 1 (1–15)' },
        { k: `${fyStartYear}-06-16`, lbl: 'Jun 2 (16–30)' }
      ],
      Q2: [
        { k: `${fyStartYear}-07-01`, lbl: 'Jul 1 (1–15)' },
        { k: `${fyStartYear}-07-16`, lbl: 'Jul 2 (16–31)' },
        { k: `${fyStartYear}-08-01`, lbl: 'Aug 1 (1–15)' },
        { k: `${fyStartYear}-08-16`, lbl: 'Aug 2 (16–31)' },
        { k: `${fyStartYear}-09-01`, lbl: 'Sep 1 (1–15)' },
        { k: `${fyStartYear}-09-16`, lbl: 'Sep 2 (16–30)' }
      ],
      Q3: [
        { k: `${fyStartYear}-10-01`, lbl: 'Oct 1 (1–15)' },
        { k: `${fyStartYear}-10-16`, lbl: 'Oct 2 (16–31)' },
        { k: `${fyStartYear}-11-01`, lbl: 'Nov 1 (1–15)' },
        { k: `${fyStartYear}-11-16`, lbl: 'Nov 2 (16–30)' },
        { k: `${fyStartYear}-12-01`, lbl: 'Dec 1 (1–15)' },
        { k: `${fyStartYear}-12-16`, lbl: 'Dec 2 (16–31)' }
      ],
      Q4: [
        { k: `${fyStartYear + 1}-01-01`, lbl: 'Jan 1 (1–15)' },
        { k: `${fyStartYear + 1}-01-16`, lbl: 'Jan 2 (16–31)' },
        { k: `${fyStartYear + 1}-02-01`, lbl: 'Feb 1 (1–15)' },
        { k: `${fyStartYear + 1}-02-16`, lbl: 'Feb 2 (16–28)' },
        { k: `${fyStartYear + 1}-03-01`, lbl: 'Mar 1 (1–15)' },
        { k: `${fyStartYear + 1}-03-16`, lbl: 'Mar 2 (16–31)' }
      ]
    };
    return { fyStartYear, cycles: map[qCode] || map.Q3 };
  }

  function renderFyCyclesSection(snap) {
    const mount = document.getElementById('tnFyCyclesMount');
    if (!mount || !snap) return;
    if (!activeFyQuarter) activeFyQuarter = getCurrentFyQuarterCode();
    const qInfo = getQuarterCyclesList(activeFyQuarter);
    const fyRows = Array.isArray(snap.fy_cycles) ? snap.fy_cycles : [];
    const byKey = new Map();
    fyRows.forEach(r => byKey.set(String(r.cycle_key || ''), r));
    const curCycleKey = getActiveCycleMeta().cycleKey;

    mount.innerHTML = `
      <div style="background:#f8fafc;border:2px solid #0f172a;border-radius:12px;padding:11px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <strong style="font-size:0.88rem;color:#0f172a;">📅 Financial Year (${qInfo.fyStartYear}–${String(qInfo.fyStartYear + 1).slice(-2)}) साइकिल रिपोर्ट</strong>
          <span style="font-size:0.70rem;font-weight:800;color:#475569;">(क्लिक करके पूरा विवरण देखें)</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin-bottom:8px;">
          ${[
            ['Q1', 'Q1 (Apr-Jun)'],
            ['Q2', 'Q2 (Jul-Sep)'],
            ['Q3', 'Q3 (Oct-Dec)'],
            ['Q4', 'Q4 (Jan-Mar)']
          ].map(([q, lbl]) => `
            <button type="button" onclick="window.AarogyamTeamNetwork.setFyQuarter('${q}')"
              style="padding:5px 4px;border-radius:7px;font-size:0.70rem;font-weight:900;cursor:pointer;border:1.5px solid ${activeFyQuarter === q ? '#0f172a' : '#cbd5e1'};background:${activeFyQuarter === q ? '#0f172a' : '#fff'};color:${activeFyQuarter === q ? '#fff' : '#0f172a'};">
              ${lbl}
            </button>
          `).join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:7px;">
          ${qInfo.cycles.map(c => {
            const row = byKey.get(c.k) || {};
            const t1A = Number(row.team1_achieved) || 0;
            const t2A = Number(row.team2_achieved) || 0;
            const cf = Number(row.power_carry_forward) || 0;
            const isActive = c.k === curCycleKey;
            return `
              <div onclick="window.AarogyamTeamNetwork.openFyCycleDetailModal('${escHtml(c.k)}','${escHtml(c.lbl)}')"
                style="cursor:pointer;background:${isActive ? '#eff6ff' : '#ffffff'};border:1.5px solid ${isActive ? '#2563eb' : '#cbd5e1'};border-radius:9px;padding:8px;">
                <div style="font-size:0.74rem;font-weight:900;color:#0f172a;margin-bottom:4px;display:flex;justify-content:space-between;">
                  <span>${escHtml(c.lbl)}</span>
                  ${isActive ? '<span style="background:#2563eb;color:#fff;padding:1px 5px;border-radius:6px;font-size:0.62rem;">Live</span>' : ''}
                </div>
                <div style="font-size:0.70rem;font-weight:800;color:#b45309;">T1: ₹${t1A.toLocaleString('hi-IN')}</div>
                <div style="font-size:0.70rem;font-weight:800;color:#1d4ed8;">T2: ₹${t2A.toLocaleString('hi-IN')}</div>
                ${cf > 0 ? `<div style="font-size:0.65rem;font-weight:800;color:#92400e;">⚡ CF: ₹${cf.toLocaleString('hi-IN')}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function openFyCycleDetailModal(cycleKey, label) {
    const fyRows = Array.isArray(latestSnapshot?.fy_cycles) ? latestSnapshot.fy_cycles : [];
    const r = fyRows.find(x => String(x.cycle_key) === String(cycleKey)) || {};
    let modal = document.getElementById('tnFyDetailModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnFyDetailModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const effT = Number(r.effective_total_target) || 0;
    const t1T = Number(r.team1_target) || 0;
    const t2T = Number(r.team2_target) || 0;
    const t1A = Number(r.team1_achieved) || 0;
    const t2A = Number(r.team2_achieved) || 0;
    const cf = Number(r.power_carry_forward) || 0;
    const g1A = Number(r.gen1_business_achieved) || 0;
    const selfA = (Number(r.self_achieved) || 0) + (Number(r.consumer_achieved) || 0);

    modal.innerHTML = `
      <div style="background:#fff;border:2px solid #0f172a;border-radius:14px;width:100%;max-width:420px;padding:16px;color:#0f172a;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;">
          <strong style="font-size:1rem;">📅 साइकिल विवरण: ${escHtml(label || cycleKey)}</strong>
          <button type="button" onclick="document.getElementById('tnFyDetailModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="font-size:0.82rem;line-height:1.7;font-weight:700;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:12px;">
          <div>🔑 साइकिल कोड: <strong>${escHtml(cycleKey)}</strong> ${r.is_frozen ? '🔒' : ''}</div>
          <div>🎯 कुल पक्का टारगेट: <strong style="color:#0052cc;">₹${effT.toLocaleString('hi-IN')}</strong></div>
          <div>💪 Team 1 (Power): टारगेट ₹${t1T.toLocaleString('hi-IN')} | अचीव <strong style="color:#b45309;">₹${t1A.toLocaleString('hi-IN')}</strong></div>
          <div>⚡ Team 2 (Working): टारगेट ₹${t2T.toLocaleString('hi-IN')} | अचीव <strong style="color:#1d4ed8;">₹${t2A.toLocaleString('hi-IN')}</strong></div>
          <div>⚡ Power Carry-Forward शामिल: <strong>₹${cf.toLocaleString('hi-IN')}</strong></div>
          <div>🌱 Generation 1 अचीव्ड: <strong style="color:#15803d;">₹${g1A.toLocaleString('hi-IN')}</strong></div>
          <div>🛒 स्वयं / कंज्यूमर अचीव्ड: <strong>₹${selfA.toLocaleString('hi-IN')}</strong></div>
        </div>
        <button type="button" onclick="window.AarogyamTeamNetwork.downloadTeamExcelWorkbook()" style="width:100%;background:#16a34a;color:#fff;border:none;padding:10px;border-radius:8px;font-weight:900;cursor:pointer;">📊 पूरी Excel (.xlsx) डाउनलोड करें</button>
      </div>
    `;
    modal.style.display = 'flex';
  }

  function openPowerCarryForwardModal() {
    const curCF = Number(latestSnapshot?.self_target?.power_carry_forward) || 0;
    let modal = document.getElementById('tnPowerCfModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnPowerCfModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div style="background:#fff;border:2px solid #d97706;border-radius:14px;width:100%;max-width:400px;padding:16px;color:#0f172a;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #fde68a;padding-bottom:8px;margin-bottom:10px;">
          <strong style="font-size:1rem;color:#92400e;">⚡ Power Leg (Team 1) Carry-Forward</strong>
          <button type="button" onclick="document.getElementById('tnPowerCfModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="font-size:0.78rem;color:#475569;font-weight:700;margin-bottom:10px;">
          पिछले साइकिल का बचा हुआ Power (Team 1) बिज़नेस या मैन्युअल पावर बिज़नेस यहाँ दर्ज करें — यह सीधे आपकी Team 1 अचीव्ड बैलेंस में जुड़ेगा।
        </div>
        <label style="display:block;font-size:0.80rem;font-weight:900;margin-bottom:4px;">⚡ Power Carry-Forward राशि (₹):</label>
        <input type="number" id="tnPowerCfInput" min="0" step="500" value="${curCF}"
          style="width:100%;padding:9px 10px;border:2px solid #d97706;border-radius:8px;font-weight:900;font-size:1rem;box-sizing:border-box;margin-bottom:12px;">
        <button type="button" onclick="window.AarogyamTeamNetwork.savePowerCarryForward()"
          style="width:100%;background:#d97706;color:#fff;border:none;padding:10px;border-radius:8px;font-weight:900;font-size:0.92rem;cursor:pointer;">
          💾 Power Carry-Forward सेव करें
        </button>
      </div>
    `;
    modal.style.display = 'flex';
  }

  async function savePowerCarryForward() {
    const amt = Math.max(0, Number(document.getElementById('tnPowerCfInput')?.value || 0) || 0);
    const mob = getUserMobile();
    if (!mob) return;
    const meta = getActiveCycleMeta();
    try {
      const res = await callRpc('fn_upsert_cycle_target_and_rollup', {
        p_cycle_key: meta.cycleKey,
        p_member_mobile: mob,
        p_actor_mobile: mob,
        p_actor_role: 'user',
        p_power_carry_forward: amt,
        p_start_date: meta.startDate || null,
        p_end_date: meta.endDate || null
      });
      if (res && res.ok === false) {
        alert('⚠️ ' + (res.message || 'सेव नहीं हो सका।'));
        return;
      }
      const m = document.getElementById('tnPowerCfModal');
      if (m) m.style.display = 'none';
      invalidateSnapshotCache(mob);
      await refreshCloudRadarUI(true);
      toast(`⚡ Power Carry-Forward ₹${amt.toLocaleString('hi-IN')} सेव हो गया!`, 'success');
    } catch (err) {
      alert('⚠️ त्रुटि: ' + err.message);
    }
  }

  function setLevelTab(lvl) {
    selectedLevelTab = Math.max(1, Number(lvl) || 1);
    treePage = 1;
    if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
  }

  function setTreePage(p) {
    treePage = Math.max(1, Number(p) || 1);
    if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
  }

  function renderPaginationBar(totalItems) {
    const totalPages = Math.max(1, Math.ceil(totalItems / TREE_PAGE_SIZE));
    if (totalPages <= 1) return '';
    if (treePage > totalPages) treePage = totalPages;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0;font-size:0.76rem;font-weight:900;">
        <button type="button" ${treePage <= 1 ? 'disabled' : ''} onclick="window.AarogyamTeamNetwork.setTreePage(${treePage - 1})"
          style="background:${treePage <= 1 ? '#e2e8f0' : '#0f172a'};color:${treePage <= 1 ? '#94a3b8' : '#fff'};border:none;padding:5px 11px;border-radius:7px;cursor:pointer;font-weight:900;">◀ पिछला</button>
        <span style="color:#334155;">पेज ${treePage} / ${totalPages} (कुल ${totalItems})</span>
        <button type="button" ${treePage >= totalPages ? 'disabled' : ''} onclick="window.AarogyamTeamNetwork.setTreePage(${treePage + 1})"
          style="background:${treePage >= totalPages ? '#e2e8f0' : '#0f172a'};color:${treePage >= totalPages ? '#94a3b8' : '#fff'};border:none;padding:5px 11px;border-radius:7px;cursor:pointer;font-weight:900;">अगला ▶</button>
      </div>
    `;
  }

  function renderBinaryChartView(mount, activeChildren) {
    const baseDepth = focusBreadcrumb.length + 1;
    const focusTitle = focusBreadcrumb.length > 0
      ? `${escHtml(focusBreadcrumb[focusBreadcrumb.length - 1].name)} (${escHtml(focusBreadcrumb[focusBreadcrumb.length - 1].cid || focusBreadcrumb[focusBreadcrumb.length - 1].mobile)})`
      : `👑 आप (${escHtml(latestSnapshot?.self_node?.company_distributor_id || getUserDisplayName())})`;
    const filtered = (activeChildren || []).filter(filterNodeItem);
    const t1 = filtered.filter(c => c.team_side !== 'team_2');
    const t2 = filtered.filter(c => c.team_side === 'team_2');

    const renderLegCol = (list, label, bg, border, accent) => `
      <div style="background:${bg};border:2px solid ${border};border-radius:10px;padding:9px;">
        <div style="font-size:0.82rem;font-weight:900;color:${accent};margin-bottom:7px;display:flex;justify-content:space-between;">
          <span>${label}</span>
          <span>(${list.length})</span>
        </div>
        ${list.length === 0 ? `<div style="font-size:0.75rem;color:#64748b;background:#fff;padding:10px;border-radius:7px;text-align:center;">इस लेग में अभी कोई नहीं जुड़ा</div>` : list.map(c => {
          const tt = Number(c.effective_total_target) || 0;
          const ta = (Number(c.self_achieved) || 0) + (Number(c.consumer_achieved) || 0) + (Number(c.team_achieved_sum) || 0);
          const dl = Number(c.direct_children_count) || 0;
          return `
            <div style="background:#fff;border:1.5px solid #cbd5e1;border-radius:8px;padding:8px;margin-bottom:6px;">
              <div onclick="window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(c.member_mobile)}')" style="cursor:pointer;">
                <div style="font-weight:900;color:#0f172a;font-size:0.83rem;">L${baseDepth} • ${escHtml(c.member_name)} ${c.is_frozen ? '🔒' : ''}</div>
                <div style="font-size:0.70rem;color:#475569;font-weight:700;">💼 ${escHtml(c.company_distributor_id || '-')} • 📱 ${escHtml(c.member_mobile)}</div>
                <div style="font-size:0.73rem;font-weight:900;margin-top:3px;">
                  <span style="color:#0052cc;">🎯 ₹${tt.toLocaleString('hi-IN')}</span> • <span style="color:#15803d;">🏆 ₹${ta.toLocaleString('hi-IN')}</span>
                </div>
              </div>
              <div style="display:flex;gap:5px;margin-top:6px;">
                <button type="button" onclick="window.AarogyamTeamNetwork.drillIntoTreeNode('${escHtml(c.member_mobile)}','${escHtml(c.member_name)}','${escHtml(c.company_distributor_id || '')}')"
                  style="flex:1;background:${accent};color:#fff;border:none;padding:5px 7px;border-radius:6px;font-size:0.71rem;font-weight:900;cursor:pointer;">
                  🔍 टीम खोलें ${dl > 0 ? `(${dl})` : ''}
                </button>
                <button type="button" onclick="window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escHtml(c.member_mobile)}')"
                  style="background:#25d366;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:0.71rem;font-weight:900;cursor:pointer;">💬</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    mount.innerHTML = `
      ${renderBreadcrumbBarHtml()}
      <div style="text-align:center;background:#0f172a;color:#fff;padding:8px 12px;border-radius:9px;font-weight:900;font-size:0.86rem;margin-bottom:8px;">
        ${focusTitle}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
        ${renderLegCol(t1, '💪 Team 1 (Power)', '#fffbeb', '#d97706', '#b45309')}
        ${renderLegCol(t2, '⚡ Team 2 (Weaker / Working)', '#eff6ff', '#2563eb', '#1d4ed8')}
      </div>
    `;
  }

  async function renderLevelsListView(mount) {
    mount.innerHTML = `<div style="padding:14px;text-align:center;color:#475569;font-size:0.82rem;font-weight:800;">⏳ सभी लेवल (L1, L2, L3...) का डेटा लोड हो रहा है...</div>`;
    const allDesc = await fetchAllDescendantsWithTargets(false);
    if (activeTreeViewMode !== 'levels') return;

    const filtered = allDesc.filter(n => {
      if (activeTreeFilter === 'cabinet' && !n.is_cabinet) return false;
      if (activeTreeFilter === 'team_1' && n._root_side !== 'team_1') return false;
      if (activeTreeFilter === 'team_2' && n._root_side !== 'team_2') return false;
      if (activeTreeFilter === 'generation' && !n.is_generation) return false;
      if (activeTreeSearch) {
        const q = activeTreeSearch.toLowerCase();
        const hit = (n.member_name || '').toLowerCase().includes(q)
          || (n.member_mobile || '').includes(q)
          || (n.company_distributor_id || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const maxDepth = Math.max(2, ...filtered.map(d => d._depth || 1));
    const countsByLvl = new Map();
    filtered.forEach(d => {
      const l = d._depth || 1;
      countsByLvl.set(l, (countsByLvl.get(l) || 0) + 1);
    });
    if (selectedLevelTab > maxDepth) selectedLevelTab = 1;

    const lvlTabs = [];
    for (let l = 1; l <= maxDepth; l++) {
      const cnt = countsByLvl.get(l) || 0;
      const isAct = selectedLevelTab === l;
      lvlTabs.push(`
        <button type="button" onclick="window.AarogyamTeamNetwork.setLevelTab(${l})"
          style="padding:5px 10px;border-radius:16px;font-size:0.74rem;font-weight:900;cursor:pointer;border:1.5px solid ${isAct ? '#15803d' : '#cbd5e1'};background:${isAct ? '#15803d' : '#f8fafc'};color:${isAct ? '#fff' : '#0f172a'};">
          L${l} (${cnt})
        </button>
      `);
    }

    const levelRows = filtered.filter(d => (d._depth || 1) === selectedLevelTab);
    const totalPages = Math.max(1, Math.ceil(levelRows.length / TREE_PAGE_SIZE));
    if (treePage > totalPages) treePage = totalPages;
    const pageRows = levelRows.slice((treePage - 1) * TREE_PAGE_SIZE, treePage * TREE_PAGE_SIZE);

    // Quick upline name lookup map
    const nameByMob = new Map();
    nameByMob.set(getUserMobile(), getUserDisplayName());
    allDesc.forEach(d => nameByMob.set(cleanMob10(d.member_mobile), d.member_name));

    mount.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">${lvlTabs.join('')}</div>
      ${pageRows.length === 0 ? `<div style="padding:14px;text-align:center;color:#64748b;font-size:0.80rem;background:#f8fafc;border-radius:8px;border:1px dashed #cbd5e1;">Level ${selectedLevelTab} में कोई साथी नहीं मिला।</div>` : `
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:0.77rem;background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
            <thead>
              <tr style="background:#0f172a;color:#fff;text-align:left;">
                <th style="padding:7px;">नाम / Netsurf ID</th>
                <th style="padding:7px;">Upline / लेग</th>
                <th style="padding:7px;text-align:right;">टारगेट ₹</th>
                <th style="padding:7px;text-align:right;">अचीव ₹</th>
                <th style="padding:7px;text-align:center;">एक्शन</th>
              </tr>
            </thead>
            <tbody>
              ${pageRows.map(r => {
                const tt = Number(r.effective_total_target) || 0;
                const ta = (Number(r.self_achieved) || 0) + (Number(r.consumer_achieved) || 0) + (Number(r.team_achieved_sum) || 0);
                const upNm = nameByMob.get(cleanMob10(r.upline_mobile)) || r.upline_mobile;
                return `
                  <tr style="border-bottom:1px solid #e2e8f0;">
                    <td style="padding:7px;font-weight:900;color:#0f172a;">
                      <span onclick="window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(r.member_mobile)}')" style="cursor:pointer;color:#0052cc;text-decoration:underline;">${escHtml(r.member_name)}</span>
                      <div style="font-size:0.68rem;color:#475569;">💼 ${escHtml(r.company_distributor_id || '-')} • 📱 ${escHtml(r.member_mobile)}</div>
                    </td>
                    <td style="padding:7px;font-size:0.71rem;color:#334155;">
                      👆 ${escHtml(upNm)}
                      <div>${r._root_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'}</div>
                    </td>
                    <td style="padding:7px;text-align:right;font-weight:900;color:#0052cc;">₹${tt.toLocaleString('hi-IN')}</td>
                    <td style="padding:7px;text-align:right;font-weight:900;color:#15803d;">₹${ta.toLocaleString('hi-IN')}</td>
                    <td style="padding:7px;text-align:center;">
                      <button type="button" onclick="window.AarogyamTeamNetwork.setTreeViewModeAndDrill('${escHtml(r.member_mobile)}','${escHtml(r.member_name)}','${escHtml(r.company_distributor_id || '')}')" style="background:#0052cc;color:#fff;border:none;padding:4px 7px;border-radius:5px;font-size:0.70rem;font-weight:900;cursor:pointer;" title="इनकी टीम खोलें">🔍</button>
                      <button type="button" onclick="window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escHtml(r.member_mobile)}')" style="background:#25d366;color:#fff;border:none;padding:4px 7px;border-radius:5px;font-size:0.70rem;font-weight:900;cursor:pointer;">💬</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
        ${renderPaginationBar(levelRows.length)}
      `}
    `;
  }

  async function setTreeViewModeAndDrill(mob, name, cid) {
    activeTreeViewMode = 'tree';
    await drillIntoTreeNode(mob, name, cid);
    if (latestSnapshot) renderTeamRadarSummaryAndTables(latestSnapshot);
  }

  async function renderNetsurfBinaryTreeView(mount, activeChildren) {
    const baseDepth = focusBreadcrumb.length;
    const selfNode = latestSnapshot?.self_node || {};
    const selfTarget = latestSnapshot?.self_target || {};
    const curFocus = focusBreadcrumb.length > 0
      ? (findMemberInLoadedState(focusBreadcrumb[focusBreadcrumb.length - 1].mobile) || {
          member_mobile: focusBreadcrumb[focusBreadcrumb.length - 1].mobile,
          member_name: focusBreadcrumb[focusBreadcrumb.length - 1].name,
          company_distributor_id: focusBreadcrumb[focusBreadcrumb.length - 1].cid
        })
      : Object.assign({
          member_mobile: getUserMobile(),
          member_name: selfNode.member_name || getUserDisplayName(),
          company_distributor_id: selfNode.company_distributor_id || 'आप',
          is_cabinet: true
        }, selfTarget);

    // Path Tracker bar + Search Ref No box (Netsurf Style)
    const selfCid = selfNode.company_distributor_id || getUserMobile();
    const pathPills = [`<button type="button" onclick="window.AarogyamTeamNetwork.jumpToBreadcrumb(-1)" style="background:${focusBreadcrumb.length === 0 ? '#0052cc' : '#334155'};color:#fff;border:none;padding:4px 9px;border-radius:6px;font-size:0.72rem;font-weight:900;cursor:pointer;">🏠 ${escHtml(selfCid)}</button>`];
    focusBreadcrumb.forEach((b, idx) => {
      const isLast = idx === focusBreadcrumb.length - 1;
      pathPills.push(`<span style="color:#64748b;font-weight:900;">→</span>`);
      pathPills.push(`<button type="button" onclick="window.AarogyamTeamNetwork.jumpToBreadcrumb(${idx})" style="background:${isLast ? '#0052cc' : '#475569'};color:#fff;border:none;padding:4px 9px;border-radius:6px;font-size:0.72rem;font-weight:900;cursor:pointer;">${escHtml(b.cid || b.name)}</button>`);
    });

    const filtered = (activeChildren || []).filter(filterNodeItem);
    const t1Kids = filtered.filter(c => c.team_side !== 'team_2');
    const t2Kids = filtered.filter(c => c.team_side === 'team_2');
    const leftPrimary = t1Kids[0] || null;
    const rightPrimary = t2Kids[0] || null;

    // Preload grandchildren quietly if present and not yet cached (so Depth-3 visual cards appear!)
    const missingGrand = [leftPrimary, rightPrimary].filter(x => x && Number(x.direct_children_count) > 0 && !treeCacheByParent.has(x.member_mobile));
    if (missingGrand.length > 0) {
      const cyc = getActiveCycleMeta().cycleKey;
      Promise.all(missingGrand.map(async x => {
        const kids = await callRpc('fn_get_downline_children', { p_parent_mobile: x.member_mobile, p_cycle_key: cyc }).catch(() => []);
        treeCacheByParent.set(x.member_mobile, Array.isArray(kids) ? kids : []);
      })).then(() => {
        if (activeTreeViewMode === 'binary_tree' && document.getElementById('tnTeamTreeNodesList')) {
          renderNetsurfBinaryTreeView(document.getElementById('tnTeamTreeNodesList'), getActiveFocusChildren(latestSnapshot?.direct_children));
        }
      });
    }

    const renderNodeCardBox = (node, depthLbl, parentMob, parentName, parentCid, slotSide) => {
      if (!node) {
        return `
          <div onclick="window.AarogyamTeamNetwork.openQuickBinaryJoinModal('${escHtml(parentMob)}','${escHtml(parentName)}','${escHtml(parentCid)}','${slotSide}')"
            style="cursor:pointer;background:#f8fafc;border:2px dashed ${slotSide === 'team_2' ? '#3b82f6' : '#16a34a'};border-radius:10px;padding:12px 8px;text-align:center;">
            <div style="font-size:1.1rem;">➕</div>
            <div style="font-size:0.72rem;font-weight:900;color:${slotSide === 'team_2' ? '#1d4ed8' : '#15803d'};margin-top:2px;">
              ${slotSide === 'team_2' ? 'Team 2 (Weaker) खाली' : 'Team 1 (Power) खाली'}
            </div>
            <div style="font-size:0.66rem;color:#475569;font-weight:700;">क्लिक कर यहाँ जोड़ें</div>
          </div>
        `;
      }
      const stMeta = getNodeStatusMeta(node);
      const totT = Number(node.effective_total_target) || 0;
      const totA = (Number(node.self_achieved) || 0) + (Number(node.consumer_achieved) || 0) + (Number(node.team_achieved_sum) || 0);
      const rankTag = node.is_cabinet ? 'CAB' : (node.team_category === 'generation' ? 'GEN' : 'ETL');
      const dlCount = Number(node.direct_children_count) || 0;

      return `
        <div style="background:${stMeta.bg};border:2.5px solid ${stMeta.color};border-radius:10px;padding:8px;position:relative;box-shadow:0 2px 8px rgba(15,23,42,0.08);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-bottom:4px;">
            <span style="background:${stMeta.color};color:#fff;padding:1px 6px;border-radius:5px;font-size:0.64rem;font-weight:900;">${depthLbl} • ${rankTag}</span>
            <span style="font-size:0.64rem;font-weight:900;color:${stMeta.color};">${stMeta.icon} ${stMeta.label}</span>
          </div>
          <div onclick="window.AarogyamTeamNetwork.openBinaryActionHubModal('${escHtml(node.member_mobile)}')" style="cursor:pointer;display:flex;align-items:center;gap:7px;">
            ${renderMiniWatchSvg(stMeta)}
            <div style="min-width:0;flex:1;">
              <div style="font-size:0.78rem;font-weight:900;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(node.member_name)}</div>
              <div style="font-size:0.68rem;font-weight:800;color:#334155;">${escHtml(node.company_distributor_id || node.member_mobile)}</div>
              <div style="font-size:0.68rem;font-weight:900;color:#0052cc;">🎯₹${totT.toLocaleString('hi-IN')} <span style="color:#15803d;">🏆₹${totA.toLocaleString('hi-IN')}</span></div>
            </div>
          </div>
          <div style="display:flex;gap:4px;margin-top:6px;">
            <button type="button" onclick="window.AarogyamTeamNetwork.drillIntoTreeNode('${escHtml(node.member_mobile)}','${escHtml(node.member_name)}','${escHtml(node.company_distributor_id || '')}')"
              style="flex:1;background:#0f172a;color:#fff;border:none;padding:4px 5px;border-radius:5px;font-size:0.67rem;font-weight:900;cursor:pointer;">
              🔍 Tree ${dlCount > 0 ? `(${dlCount})` : ''}
            </button>
            <button type="button" onclick="window.AarogyamTeamNetwork.openBinaryActionHubModal('${escHtml(node.member_mobile)}')"
              style="background:${stMeta.color};color:#fff;border:none;padding:4px 7px;border-radius:5px;font-size:0.67rem;font-weight:900;cursor:pointer;">⚙️</button>
          </div>
        </div>
      `;
    };

    const renderGrandChildMini = (gc, parentMob, parentName, parentCid, side) => {
      if (!gc) {
        return `
          <div onclick="window.AarogyamTeamNetwork.openQuickBinaryJoinModal('${escHtml(parentMob)}','${escHtml(parentName)}','${escHtml(parentCid)}','${side}')"
            style="cursor:pointer;background:#f8fafc;border:1.5px dashed #94a3b8;border-radius:7px;padding:6px 4px;text-align:center;font-size:0.64rem;font-weight:800;color:#475569;">
            ➕ ${side === 'team_2' ? 'Team 2' : 'Team 1'} जोड़ें
          </div>
        `;
      }
      const stMeta = getNodeStatusMeta(gc);
      const totT = Number(gc.effective_total_target) || 0;
      const dl = Number(gc.direct_children_count) || 0;
      return `
        <div onclick="window.AarogyamTeamNetwork.openBinaryActionHubModal('${escHtml(gc.member_mobile)}')"
          style="cursor:pointer;background:${stMeta.bg};border:1.5px solid ${stMeta.color};border-radius:7px;padding:5px;text-align:center;">
          <div style="font-size:0.62rem;font-weight:900;color:${stMeta.color};">${stMeta.icon} ${escHtml(gc.company_distributor_id || gc.member_mobile)}</div>
          <div style="font-size:0.68rem;font-weight:900;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(gc.member_name)}</div>
          <div style="font-size:0.62rem;font-weight:800;color:#0052cc;">₹${totT.toLocaleString('hi-IN')} ${dl > 0 ? `• +${dl}` : ''}</div>
        </div>
      `;
    };

    const leftKids = leftPrimary ? (treeCacheByParent.get(leftPrimary.member_mobile) || []) : [];
    const rightKids = rightPrimary ? (treeCacheByParent.get(rightPrimary.member_mobile) || []) : [];
    const lLeft = leftKids.find(x => x.team_side !== 'team_2') || null;
    const lRight = leftKids.find(x => x.team_side === 'team_2') || null;
    const rLeft = rightKids.find(x => x.team_side !== 'team_2') || null;
    const rRight = rightKids.find(x => x.team_side === 'team_2') || null;

    const rootMeta = getNodeStatusMeta(curFocus);

    mount.innerHTML = `
      <!-- PATH TRACKER + REFERENCE SEARCH -->
      <div style="background:#0f172a;color:#fff;border-radius:9px;padding:8px 10px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
          <span style="font-size:0.74rem;font-weight:900;color:#93c5fd;">🧭 PATH TRACKER (सीधी चेन):</span>
          <div style="display:flex;gap:4px;">
            <input type="text" id="tnBinRefSearchInput" placeholder="Ref / Netsurf ID खोजें..."
              onkeydown="if(event.key==='Enter'){event.preventDefault();window.AarogyamTeamNetwork.searchBinaryTreeRef(this.value);}"
              style="padding:4px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:0.72rem;width:135px;">
            <button type="button" onclick="window.AarogyamTeamNetwork.searchBinaryTreeRef(document.getElementById('tnBinRefSearchInput')?.value)"
              style="background:#2563eb;color:#fff;border:none;padding:4px 9px;border-radius:6px;font-size:0.72rem;font-weight:900;cursor:pointer;">जाएँ</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:5px;">${pathPills.join('')}</div>
      </div>

      <!-- LEVEL 0: FOCUSED ROOT NODE -->
      <div style="max-width:290px;margin:0 auto 4px auto;">
        <div onclick="window.AarogyamTeamNetwork.openBinaryActionHubModal('${escHtml(curFocus.member_mobile)}')"
          style="cursor:pointer;background:${rootMeta.bg};border:2.5px solid ${rootMeta.color};border-radius:11px;padding:9px;display:flex;align-items:center;gap:8px;">
          ${renderMiniWatchSvg(rootMeta)}
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.68rem;font-weight:900;color:${rootMeta.color};">👑 ROOT (L${baseDepth}) • ${rootMeta.icon} ${rootMeta.label}</div>
            <div style="font-size:0.86rem;font-weight:900;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(curFocus.member_name)}</div>
            <div style="font-size:0.70rem;font-weight:800;color:#334155;">💼 ${escHtml(curFocus.company_distributor_id || curFocus.member_mobile)}</div>
          </div>
        </div>
      </div>

      <!-- CONNECTOR LINES (TOP -> LEFT & RIGHT) -->
      <div style="display:flex;justify-content:center;">
        <div style="width:52%;height:14px;border-top:2px solid #64748b;border-left:2px solid #64748b;border-right:2px solid #64748b;margin-top:0;"></div>
      </div>

      <!-- LEVEL +1 ROW (TEAM 1 POWER & TEAM 2 WEAKER) -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px;">
        <div>
          <div style="text-align:center;font-size:0.68rem;font-weight:900;color:#92400e;margin-bottom:3px;">💪 Team 1 (Power)${t1Kids.length > 1 ? ` • +${t1Kids.length - 1}` : ''}</div>
          ${renderNodeCardBox(leftPrimary, `L${baseDepth + 1}`, curFocus.member_mobile, curFocus.member_name, curFocus.company_distributor_id || '', 'team_1')}
          ${leftPrimary ? `
            <div style="display:flex;justify-content:center;"><div style="width:52%;height:10px;border-top:2px solid #94a3b8;border-left:2px solid #94a3b8;border-right:2px solid #94a3b8;"></div></div>
            <div class="tn-grand-grid">
              ${renderGrandChildMini(lLeft, leftPrimary.member_mobile, leftPrimary.member_name, leftPrimary.company_distributor_id || '', 'team_1')}
              ${renderGrandChildMini(lRight, leftPrimary.member_mobile, leftPrimary.member_name, leftPrimary.company_distributor_id || '', 'team_2')}
            </div>
          ` : ''}
        </div>
        <div>
          <div style="text-align:center;font-size:0.68rem;font-weight:900;color:#1e40af;margin-bottom:3px;">⚡ Team 2 (Weaker)${t2Kids.length > 1 ? ` • +${t2Kids.length - 1}` : ''}</div>
          ${renderNodeCardBox(rightPrimary, `L${baseDepth + 1}`, curFocus.member_mobile, curFocus.member_name, curFocus.company_distributor_id || '', 'team_2')}
          ${rightPrimary ? `
            <div style="display:flex;justify-content:center;"><div style="width:52%;height:10px;border-top:2px solid #94a3b8;border-left:2px solid #94a3b8;border-right:2px solid #94a3b8;"></div></div>
            <div class="tn-grand-grid">
              ${renderGrandChildMini(rLeft, rightPrimary.member_mobile, rightPrimary.member_name, rightPrimary.company_distributor_id || '', 'team_1')}
              ${renderGrandChildMini(rRight, rightPrimary.member_mobile, rightPrimary.member_name, rightPrimary.company_distributor_id || '', 'team_2')}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  async function searchBinaryTreeRef(query) {
    const q = String(query || '').trim();
    if (q.length < 2) return;
    try {
      const allDesc = await fetchAllDescendantsWithTargets(false);
      const low = q.toLowerCase();
      const match = allDesc.find(d =>
        (d.company_distributor_id || '').toLowerCase() === low ||
        (d.member_mobile || '') === cleanMob10(q) ||
        (d.member_name || '').toLowerCase().includes(low)
      );
      if (!match) {
        toast('⚠️ इस ID / नाम से आपकी डाउनलाइन में कोई साथी नहीं मिला।', 'warning');
        return;
      }
      // Build focusBreadcrumb from upline_chain between self and match
      const myMob = getUserMobile();
      const chain = Array.isArray(match.upline_chain) ? match.upline_chain : [];
      const myIdx = chain.findIndex(el => cleanMob10(el && el.mobile) === myMob);
      const pathNodes = [];
      if (myIdx > 0) {
        for (let i = myIdx - 1; i >= 0; i--) {
          const mMob = cleanMob10(chain[i].mobile);
          const found = allDesc.find(d => cleanMob10(d.member_mobile) === mMob);
          pathNodes.push({ mobile: mMob, name: found?.member_name || mMob, cid: found?.company_distributor_id || '' });
        }
      }
      pathNodes.push({ mobile: match.member_mobile, name: match.member_name, cid: match.company_distributor_id || '' });
      focusBreadcrumb = pathNodes;
      await drillIntoTreeNode(match.member_mobile, match.member_name, match.company_distributor_id || '');
    } catch (_) { }
  }

  function openBinaryActionHubModal(mob) {
    const isSelf = cleanMob10(mob) === getUserMobile();
    const m = isSelf
      ? Object.assign({
          member_mobile: getUserMobile(),
          member_name: latestSnapshot?.self_node?.member_name || getUserDisplayName(),
          company_distributor_id: latestSnapshot?.self_node?.company_distributor_id || ''
        }, latestSnapshot?.self_target || {})
      : findMemberInLoadedState(mob);
    if (!m) return;

    let modal = document.getElementById('tnBinaryHubModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnBinaryHubModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const stMeta = getNodeStatusMeta(m);
    const cid = m.company_distributor_id || m.member_mobile;
    modal.innerHTML = `
      <div style="background:#0f172a;border:2.5px solid ${stMeta.color};border-radius:18px;width:100%;max-width:390px;padding:16px;color:#fff;text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="background:${stMeta.color};padding:3px 10px;border-radius:12px;font-size:0.72rem;font-weight:900;">${stMeta.icon} ${stMeta.label} (${stMeta.pct}%)</span>
          <button type="button" onclick="document.getElementById('tnBinaryHubModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="font-size:1.05rem;font-weight:900;">${escHtml(m.member_name)}</div>
        <div style="font-size:0.78rem;color:#93c5fd;font-weight:800;margin-bottom:12px;">💼 ${escHtml(cid)} • 📱 ${escHtml(m.member_mobile)}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.setTreeViewModeAndBinaryDrill('${escHtml(m.member_mobile)}','${escHtml(m.member_name)}','${escHtml(cid)}')"
            style="background:#2563eb;color:#fff;border:none;padding:11px 8px;border-radius:10px;font-weight:900;font-size:0.78rem;cursor:pointer;">🔍 इनका Tree खोलें</button>
          <button type="button" onclick="document.getElementById('tnBinaryHubModal').style.display='none';${isSelf ? 'window.AarogyamETailer && window.AarogyamETailer.openRadarTargetModal()' : `window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(m.member_mobile)}')`}"
            style="background:#d97706;color:#fff;border:none;padding:11px 8px;border-radius:10px;font-weight:900;font-size:0.78rem;cursor:pointer;">🎯 टारगेट सेट / लॉक</button>
          <button type="button" onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.openQuickBinaryJoinModal('${escHtml(m.member_mobile)}','${escHtml(m.member_name)}','${escHtml(cid)}','team_1')"
            style="background:#16a34a;color:#fff;border:none;padding:11px 8px;border-radius:10px;font-weight:900;font-size:0.78rem;cursor:pointer;">➕ Team 1 (Power) जोड़ें</button>
          <button type="button" onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.openQuickBinaryJoinModal('${escHtml(m.member_mobile)}','${escHtml(m.member_name)}','${escHtml(cid)}','team_2')"
            style="background:#0284c7;color:#fff;border:none;padding:11px 8px;border-radius:10px;font-weight:900;font-size:0.78rem;cursor:pointer;">➕ Team 2 (Weaker) जोड़ें</button>
          <a href="tel:${escHtml(m.member_mobile)}" style="background:#334155;color:#fff;text-decoration:none;padding:10px 8px;border-radius:10px;font-weight:900;font-size:0.78rem;display:block;">📞 कॉल करें</a>
          <button type="button" onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escHtml(m.member_mobile)}')"
            style="background:#25d366;color:#fff;border:none;padding:10px 8px;border-radius:10px;font-weight:900;font-size:0.78rem;cursor:pointer;">💬 WhatsApp भेजें</button>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  async function setTreeViewModeAndBinaryDrill(mob, name, cid) {
    activeTreeViewMode = 'binary_tree';
    if (cleanMob10(mob) === getUserMobile()) {
      focusBreadcrumb = [];
    } else {
      await drillIntoTreeNode(mob, name, cid);
    }
    if (latestSnapshot) renderTeamRadarSummaryAndTables(latestSnapshot);
  }

  function openUserJoinWelcomeModal(info) {
    let modal = document.getElementById('tnUserWelcomeModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnUserWelcomeModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const legLbl = info.teamSide === 'team_2' ? 'Team 2 (Weaker / Working)' : 'Team 1 (Power)';
    const shareParam = encodeURIComponent(info.shareCode || getUserShareId() || 'AI000004');
    const treeUrl = `https://aarogyamindia.online/pages/myteam-dairy.html?panel=binary&share_id=${shareParam}#acStripBtn_tree`;
    const waMsg = `🙏 *नमस्ते ${info.memberName} जी!*\n\n🎉 *आरोग्यम इंडिया* में आपकी टीम ID सफलतापूर्वक जुड़ गई है!\n\n📋 *आपका नेटवर्क विवरण:*\n• 💼 *Netsurf ID:* ${info.memberCid}\n• 🆔 *Share ID:* ${info.memberShareId || '-'}\n• 👆 *Upline:* ${info.uplineName} (${info.uplineCid}) — ${legLbl}\n• 🤝 *Introducer (G1):* ${info.introducerName} (${info.introducerCid})\n\n🚀 *काम शुरू करने के लिए:*\nअपना लाइव बिज़नेस रिपोर्ट देखने और अपनी टीम में नए साथियों को जोड़ने के लिए नीचे दिए लिंक से सीधे अपना *Binary Tree* खोलें:\n👉 ${treeUrl}`;

    modal.innerHTML = `
      <div style="background:#fff;border:2px solid #16a34a;border-radius:14px;width:100%;max-width:440px;padding:16px;color:#0f172a;max-height:90vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;">
          <strong style="font-size:1.0rem;color:#15803d;">🎉 ID जुड़ गई! WhatsApp स्वागत भेजें</strong>
          <button type="button" onclick="document.getElementById('tnUserWelcomeModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:8px;padding:8px;font-size:0.76rem;color:#14532d;font-weight:800;margin-bottom:8px;">
          👤 <strong>${escHtml(info.memberName)}</strong> (${escHtml(info.memberCid)}) • 👆 Upline: <strong>${escHtml(info.uplineCid)}</strong> • 🤝 G1: <strong>${escHtml(info.introducerCid)}</strong>
        </div>
        <textarea id="tnWelcomeWaMsgBox" rows="7" style="width:100%;padding:8px;border:1.5px solid #94a3b8;border-radius:8px;font-size:0.78rem;box-sizing:border-box;margin-bottom:10px;">${escHtml(waMsg)}</textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a id="tnBtnSendJoinWa" href="https://wa.me/91${escHtml(info.memberMobile)}?text=${encodeURIComponent(waMsg)}" target="_blank"
            style="flex:1;background:#16a34a;color:#fff;text-decoration:none;text-align:center;padding:10px;border-radius:8px;font-weight:900;font-size:0.86rem;">📲 WhatsApp पर भेजें</a>
          <button type="button" onclick="navigator.clipboard && navigator.clipboard.writeText(document.getElementById('tnWelcomeWaMsgBox').value); window.AarogyamTeamNetwork.showToast && window.AarogyamTeamNetwork.showToast('कॉपी हो गया!');"
            style="background:#2563eb;color:#fff;border:none;padding:10px 14px;border-radius:8px;font-weight:900;cursor:pointer;">📋 कॉपी</button>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  let qjLookupTimer = null;

  function autoLookupQuickJoinMobile(val) {
    clearTimeout(qjLookupTimer);
    const mob = cleanMob10(val);
    const statusEl = document.getElementById('qjMobLookupStatus');
    if (mob.length < 10) {
      if (statusEl) statusEl.textContent = '';
      return;
    }
    qjLookupTimer = setTimeout(async () => {
      if (statusEl) statusEl.innerHTML = `<span style="color:#0284c7;">🔍 जाँच हो रही है...</span>`;
      try {
        const rows = await callRpc('fn_lookup_member_universal', { p_query: mob, p_viewer_mobile: getUserMobile() || '' });
        const r = Array.isArray(rows) ? rows[0] : null;
        if (r && r.is_in_network) {
          if (statusEl) statusEl.innerHTML = `<span style="color:#dc2626;">🔒 पहले से जुड़े हैं: ${escHtml(r.name)} (${escHtml(r.company_distributor_id)})</span>`;
        } else if (r) {
          const nEl = document.getElementById('qjName');
          const cEl = document.getElementById('qjCid');
          if (nEl && !nEl.value && r.name) nEl.value = r.name;
          if (cEl && !cEl.value && r.company_distributor_id) cEl.value = r.company_distributor_id;
          if (statusEl) statusEl.innerHTML = `<span style="color:#15803d;">✅ प्रोफ़ाइल मिली: ${escHtml(r.name || mob)}</span>`;
        } else {
          if (statusEl) statusEl.innerHTML = `<span style="color:#15803d;">✨ नया नंबर — नाम व Netsurf ID भरें</span>`;
        }
      } catch (_) {
        if (statusEl) statusEl.textContent = '';
      }
    }, 200);
  }

  async function resolveQuickJoinIntroducer(queryOverride) {
    const inp = document.getElementById('qjIntroducerQuery');
    const mobHidden = document.getElementById('qjG1Mob');
    const cidHidden = document.getElementById('qjG1Cid');
    const badge = document.getElementById('qjIntroducerResolved');
    const q = String(queryOverride !== undefined ? queryOverride : (inp?.value || '')).trim();
    if (queryOverride !== undefined && inp) inp.value = q;
    const hit = await resolveTeamPersonAsync(q);
    if (hit && hit.mobile.length === 10) {
      if (mobHidden) mobHidden.value = hit.mobile;
      if (cidHidden) cidHidden.value = hit.cid || hit.mobile;
      if (badge) badge.innerHTML = `✅ Introducer (G1): <strong>${escHtml(hit.name)} (${escHtml(hit.cid || hit.mobile)})</strong>`;
    } else {
      if (badge) badge.innerHTML = `<span style="color:#dc2626;">⚠️ मान्य अपलाइन चेन से मोबाइल या Netsurf ID लिखें</span>`;
    }
  }

  function openQuickBinaryJoinModal(parentMob, parentName, parentCid, teamSide) {
    let modal = document.getElementById('tnQuickJoinModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnQuickJoinModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const sideLbl = teamSide === 'team_2' ? '⚡ Team 2 (Weaker / Working)' : '💪 Team 1 (Power)';
    const myMob = getUserMobile();
    const myCid = latestSnapshot?.self_node?.company_distributor_id || myMob;
    const myName = latestSnapshot?.self_node?.member_name || getUserDisplayName();

    // Build valid Upline-chain Introducer choices (parent + ancestors up to self)
    const chainOpts = [];
    const seenM = new Set();
    const addOpt = (m, nm, cd) => {
      const cm = cleanMob10(m);
      if (cm.length !== 10 || seenM.has(cm)) return;
      seenM.add(cm);
      chainOpts.push({ mobile: cm, name: nm || cm, cid: cd || cm });
    };
    addOpt(parentMob, parentName, parentCid);
    const parentNodeObj = findMemberInLoadedState(parentMob);
    if (parentNodeObj && Array.isArray(parentNodeObj.upline_chain)) {
      parentNodeObj.upline_chain.forEach(anc => {
        const am = cleanMob10(anc && anc.mobile);
        if (am.length === 10) {
          const found = am === myMob ? { member_name: myName, company_distributor_id: myCid } : findMemberInLoadedState(am);
          addOpt(am, found?.member_name || am, found?.company_distributor_id || '');
        }
      });
    }
    addOpt(myMob, myName, myCid);

    const defIntro = chainOpts[0] || { mobile: myMob, name: myName, cid: myCid };

    modal.innerHTML = `
      <div style="background:#fff;border:2px solid #0f172a;border-radius:14px;width:100%;max-width:430px;padding:16px;color:#0f172a;max-height:90vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;">
          <strong style="font-size:0.98rem;">➕ Binary Tree में सीधे जोड़ें</strong>
          <button type="button" onclick="document.getElementById('tnQuickJoinModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="background:#eff6ff;border:1.5px solid #2563eb;border-radius:8px;padding:8px 10px;font-size:0.76rem;color:#1e3a8a;font-weight:800;margin-bottom:10px;">
          👆 Upline: <strong>${escHtml(parentName)} (${escHtml(parentCid || parentMob)})</strong><br>
          ⚡ लेग: <strong>${sideLbl}</strong> <span style="font-size:0.68rem;">(यदि यह स्लॉट भरा होगा तो स्वतः सबसे नीचे छोर पर जुड़ेगा)</span>
        </div>
        <form onsubmit="return window.AarogyamTeamNetwork.submitQuickBinaryJoin(event);">
          <input type="hidden" id="qjUplineMob" value="${escHtml(parentMob)}">
          <input type="hidden" id="qjUplineCid" value="${escHtml(parentCid)}">
          <input type="hidden" id="qjTeamSide" value="${escHtml(teamSide)}">
          <label style="display:block;font-size:0.78rem;font-weight:900;margin-bottom:3px;color:#0052cc;">📱 मोबाइल (10 अंक) *</label>
          <input type="tel" id="qjMob" required maxlength="10" placeholder="पहले मोबाइल नंबर डालें"
            oninput="window.AarogyamTeamNetwork.autoLookupQuickJoinMobile(this.value)"
            style="width:100%;padding:8px 10px;border:1.5px solid #0052cc;border-radius:8px;margin-bottom:4px;box-sizing:border-box;">
          <div id="qjMobLookupStatus" style="font-size:0.72rem;font-weight:800;margin-bottom:8px;"></div>

          <label style="display:block;font-size:0.78rem;font-weight:900;margin-bottom:3px;">👤 पूरा नाम *</label>
          <input type="text" id="qjName" required placeholder="पूरा नाम" style="width:100%;padding:8px 10px;border:1.5px solid #94a3b8;border-radius:8px;margin-bottom:8px;box-sizing:border-box;">

          <label style="display:block;font-size:0.78rem;font-weight:900;margin-bottom:3px;">💼 Netsurf ID *</label>
          <input type="text" id="qjCid" required placeholder="उदा. PAKU1665" style="width:100%;padding:8px 10px;border:1.5px solid #94a3b8;border-radius:8px;margin-bottom:8px;box-sizing:border-box;">

          <label style="display:block;font-size:0.78rem;font-weight:900;margin-bottom:3px;">🤝 Introducer (Sponsor — G1 में जुड़ेंगे) *</label>
          <select id="qjIntroducerSelect" onchange="window.AarogyamTeamNetwork.resolveQuickJoinIntroducer(this.value)"
            style="width:100%;padding:7px 8px;border:1.5px solid #16a34a;border-radius:8px;margin-bottom:5px;font-weight:800;background:#f0fdf4;box-sizing:border-box;">
            ${chainOpts.map(o => `<option value="${escHtml(o.mobile)}">🤝 ${escHtml(o.name)} (${escHtml(o.cid)})</option>`).join('')}
          </select>
          <input type="text" id="qjIntroducerQuery" value="${escHtml(defIntro.mobile)}" placeholder="या Introducer मोबाइल / Netsurf ID टाइप करें"
            oninput="window.AarogyamTeamNetwork.resolveQuickJoinIntroducer(this.value)"
            style="width:100%;padding:7px 10px;border:1px solid #94a3b8;border-radius:8px;margin-bottom:3px;box-sizing:border-box;">
          <div id="qjIntroducerResolved" style="font-size:0.72rem;color:#15803d;font-weight:800;margin-bottom:8px;">✅ Introducer (G1): <strong>${escHtml(defIntro.name)} (${escHtml(defIntro.cid)})</strong></div>
          <input type="hidden" id="qjG1Mob" value="${escHtml(defIntro.mobile)}">
          <input type="hidden" id="qjG1Cid" value="${escHtml(defIntro.cid)}">

          <label style="display:block;font-size:0.78rem;font-weight:900;margin-bottom:3px;">🎯 प्रारंभिक टारगेट (₹ — वैकल्पिक)</label>
          <input type="number" id="qjTarget" min="0" step="500" placeholder="0" style="width:100%;padding:8px 10px;border:1.5px solid #94a3b8;border-radius:8px;margin-bottom:12px;box-sizing:border-box;">
          <button type="submit" id="btnQuickBinaryJoinSubmit" style="width:100%;background:#16a34a;color:#fff;border:none;padding:10px;border-radius:8px;font-weight:900;font-size:0.92rem;cursor:pointer;">🚀 जोड़ें + WhatsApp स्वागत भेजें</button>
        </form>
      </div>
    `;
    modal.style.display = 'flex';
  }

  async function submitQuickBinaryJoin(e) {
    if (e && e.preventDefault) e.preventDefault();
    const myMob = getUserMobile();
    const name = (document.getElementById('qjName')?.value || '').trim();
    const mobile = cleanMob10(document.getElementById('qjMob')?.value || '');
    const cid = (document.getElementById('qjCid')?.value || '').trim().toUpperCase();
    const upMob = cleanMob10(document.getElementById('qjUplineMob')?.value || myMob);
    const upCid = (document.getElementById('qjUplineCid')?.value || '').trim().toUpperCase();
    const side = document.getElementById('qjTeamSide')?.value || 'team_1';

    const g1Query = (document.getElementById('qjIntroducerQuery')?.value || document.getElementById('qjG1Mob')?.value || upMob).trim();
    const g1Resolved = await resolveTeamPersonAsync(g1Query);
    const g1Mob = g1Resolved?.mobile || cleanMob10(document.getElementById('qjG1Mob')?.value || upMob);
    const g1Cid = g1Resolved?.cid || (document.getElementById('qjG1Cid')?.value || '').trim().toUpperCase() || upCid;
    const initT = Math.max(0, Number(document.getElementById('qjTarget')?.value || 0) || 0);
    if (!name || mobile.length !== 10 || !cid) {
      alert('कृपया नाम, 10-अंकीय मोबाइल व Netsurf ID दर्ज करें।');
      return false;
    }
    const btn = document.getElementById('btnQuickBinaryJoinSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ सेव हो रहा है...'; }
    try {
      const prof = await ensureProfileForTeamJoin({
        name,
        mobile,
        place: '',
        sponsorMobile: g1Mob || upMob || myMob,
        sponsorShareId: g1Resolved?.share_id || getUserShareId(),
        sponsorProfileId: getUserProfileId()
      });
      const res = await callRpc('fn_register_team_node', {
        p_member_mobile: mobile,
        p_member_name: prof?.full_name || name,
        p_upline_mobile: upMob || myMob,
        p_company_id: cid,
        p_upline_netsurf_id: upCid || cid,
        p_gen1_sponsor_mobile: g1Mob || upMob,
        p_gen1_sponsor_netsurf_id: g1Cid || upCid,
        p_team_side: side,
        p_team_category: 'normal',
        p_is_cabinet: false,
        p_is_generation: true,
        p_node_status: 'joined',
        p_placed_by_mobile: myMob,
        p_member_profile_id: prof?.id || null,
        p_member_share_id: prof?.share_id || '',
        p_auto_spillover: true
      });
      if (!res || res.ok === false) {
        alert('⚠️ ' + (res?.message || 'जोड़ने में समस्या।'));
        return false;
      }
      if (initT > 0) {
        const meta = getActiveCycleMeta();
        await callRpc('fn_upsert_cycle_target_and_rollup', {
          p_cycle_key: meta.cycleKey,
          p_member_mobile: mobile,
          p_actor_mobile: myMob,
          p_actor_role: 'upline',
          p_assigned_by_upline_target: initT,
          p_start_date: meta.startDate || null,
          p_end_date: meta.endDate || null
        });
      }
      const m = document.getElementById('tnQuickJoinModal');
      if (m) m.style.display = 'none';
      invalidateSnapshotCache(myMob);
      await refreshCloudRadarUI(true);
      openUserJoinWelcomeModal({
        memberName: prof?.full_name || name,
        memberMobile: mobile,
        memberCid: cid,
        memberShareId: prof?.share_id || '',
        shareCode: prof?.share_id || g1Resolved?.share_id || getUserShareId() || 'AI000004',
        uplineName: res.placed_under_name || upCid || upMob,
        uplineCid: res.placed_under_cid || upCid || upMob,
        introducerName: g1Resolved?.name || g1Mob,
        introducerCid: g1Cid || g1Mob,
        teamSide: side
      });
    } catch (err) {
      alert('⚠️ ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🚀 जोड़ें + WhatsApp स्वागत भेजें'; }
    }
    return false;
  }

  function renderTreeNodes(level1List) {
    const mount = document.getElementById('tnTeamTreeNodesList');
    if (!mount) return;
    if (activeTreeViewMode === 'levels') {
      renderLevelsListView(mount);
      return;
    }
    const activeChildren = getActiveFocusChildren(level1List);
    if (activeTreeViewMode === 'binary_tree') {
      renderNetsurfBinaryTreeView(mount, activeChildren);
      return;
    }
    if (activeTreeViewMode === 'binary') {
      renderBinaryChartView(mount, activeChildren);
      return;
    }
    const baseDepth = focusBreadcrumb.length + 1;
    const filtered = (activeChildren || []).filter(nodeMatchesFilterRecursive);
    if (filtered.length === 0) {
      mount.innerHTML = `
        ${renderBreadcrumbBarHtml()}
        <div style="text-align:center;padding:16px;color:#64748b;font-size:0.82rem;font-weight:800;background:#f8fafc;border-radius:8px;border:1px dashed #cbd5e1;">कोई टीम साथी नहीं मिला — Team Entry टैब से नए साथी जोड़ें।</div>
      `;
      return;
    }
    const totalPages = Math.max(1, Math.ceil(filtered.length / TREE_PAGE_SIZE));
    if (treePage > totalPages) treePage = totalPages;
    const pageSlice = filtered.slice((treePage - 1) * TREE_PAGE_SIZE, treePage * TREE_PAGE_SIZE);
    mount.innerHTML = renderBreadcrumbBarHtml() + pageSlice.map(n => renderSingleTreeCardHtml(n, baseDepth)).join('') + renderPaginationBar(filtered.length);
  }

  function renderSingleTreeCardHtml(n, depth) {
    const mob = n.member_mobile;
    const totT = Number(n.effective_total_target) || 0;
    const propT = Number(n.assigned_by_upline_target) || 0;
    const totA = (Number(n.self_achieved) || 0) + (Number(n.consumer_achieved) || 0) + (Number(n.team_achieved_sum) || 0);
    const dlCount = Number(n.direct_children_count) || 0;
    const isExp = expandedNodes.has(mob);
    const sideBadge = n.team_side === 'team_2'
      ? `<span style="background:#dbeafe;color:#1e40af;padding:2px 6px;border-radius:5px;font-size:0.68rem;font-weight:900;">⚡ Team 2</span>`
      : `<span style="background:#fef3c7;color:#92400e;padding:2px 6px;border-radius:5px;font-size:0.68rem;font-weight:900;">💪 Team 1</span>`;
    const cabBadge = n.is_cabinet
      ? `<span style="background:#faf5ff;color:#7e22ce;padding:2px 6px;border-radius:5px;font-size:0.68rem;font-weight:900;">👑 Cabinet</span>`
      : '';
    const pendingBadge = propT > totT
      ? `<span style="background:#fef3c7;color:#92400e;padding:2px 6px;border-radius:5px;font-size:0.68rem;font-weight:900;">📩 प्रस्तावित: ₹${propT.toLocaleString('hi-IN')} (लंबित)</span>`
      : '';
    const stMeta = getNodeStatusMeta(n);
    const freezeIcon = n.is_frozen ? '🔒' : '✏️';
    const childList = treeCacheByParent.get(mob) || [];
    const indentPx = Math.min(36, (depth - 1) * 12);

    return `
      <div style="margin-left:${indentPx}px;border-left:${depth > 1 ? '3px solid ' + stMeta.color : 'none'};padding-left:${depth > 1 ? '8px' : '0'};margin-bottom:7px;">
        <div style="background:${stMeta.bg};border:2px solid ${stMeta.color};border-radius:10px;padding:9px 11px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <div onclick="window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(mob)}')" style="cursor:pointer;display:flex;align-items:center;gap:8px;flex:1;min-width:170px;">
              ${renderMiniWatchSvg(stMeta)}
              <div>
                <div style="font-weight:900;color:#0f172a;font-size:0.88rem;">
                  L${depth} • <span style="text-decoration:underline;color:#0052cc;">${escHtml(n.member_name)}</span> ${freezeIcon} <span style="font-size:0.68rem;color:${stMeta.color};font-weight:900;">${stMeta.icon} ${stMeta.label}</span>
                </div>
                <div style="font-size:0.72rem;color:#475569;font-weight:700;margin-top:2px;">
                  💼 ${escHtml(n.company_distributor_id || '-')} • 📱 ${escHtml(mob)} ${sideBadge} ${cabBadge} ${pendingBadge}
                </div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <div onclick="window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(mob)}')" style="cursor:pointer;text-align:right;background:#fff;border:1px solid #cbd5e1;padding:4px 8px;border-radius:7px;" title="पक्का रियल टारगेट">
                <div style="font-size:0.72rem;font-weight:900;color:#0052cc;">🎯 ₹${totT.toLocaleString('hi-IN')}</div>
                <div style="font-size:0.70rem;font-weight:800;color:#15803d;">🏆 ₹${totA.toLocaleString('hi-IN')}</div>
              </div>
              <button type="button" onclick="window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escHtml(mob)}')" style="background:#25d366;color:#fff;border:none;padding:6px 9px;border-radius:7px;font-weight:900;font-size:0.74rem;cursor:pointer;" title="WhatsApp रिमाइंडर">💬</button>
              ${dlCount > 0 ? `
                <button type="button" onclick="window.AarogyamTeamNetwork.drillIntoTreeNode('${escHtml(mob)}','${escHtml(n.member_name)}','${escHtml(n.company_distributor_id || '')}')"
                  style="background:#0f172a;color:#fff;border:none;padding:5px 9px;border-radius:7px;font-weight:900;font-size:0.74rem;cursor:pointer;" title="फोकस कर अंदर जाएँ">
                  📂 अंदर जाएँ (${dlCount})
                </button>
                <button type="button" onclick="window.AarogyamTeamNetwork.toggleExpandTreeNode('${escHtml(mob)}', ${depth + 1})"
                  style="background:${isExp ? '#1e3a8a' : '#dbeafe'};color:${isExp ? '#fff' : '#1e3a8a'};border:1.5px solid #2563eb;padding:5px 9px;border-radius:7px;font-weight:900;font-size:0.74rem;cursor:pointer;">
                  ${isExp ? `▲ L${depth + 1} छिपाएँ` : `▼ L${depth + 1} देखें`}
                </button>
              ` : ''}
            </div>
          </div>
          ${isExp ? `<div style="margin-top:8px;">${childList.length > 0 ? childList.map(c => renderSingleTreeCardHtml(c, depth + 1)).join('') : '<div style="font-size:0.75rem;color:#64748b;padding:4px;">⏳ लोड हो रहा है...</div>'}</div>` : ''}
        </div>
      </div>
    `;
  }

  async function toggleExpandTreeNode(parentMob) {
    if (expandedNodes.has(parentMob)) {
      expandedNodes.delete(parentMob);
      if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
      return;
    }
    expandedNodes.add(parentMob);
    if (!treeCacheByParent.has(parentMob)) {
      try {
        const meta = getActiveCycleMeta();
        const kids = await callRpc('fn_get_downline_children', {
          p_parent_mobile: parentMob,
          p_cycle_key: meta.cycleKey
        });
        treeCacheByParent.set(parentMob, Array.isArray(kids) ? kids : []);
      } catch (err) {
        toast('⚠️ डाउनलाइन लोड त्रुटि: ' + err.message, 'warning');
      }
    }
    if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
  }

  function renderG1Table(g1List) {
    const mount = document.getElementById('tnG1TableMount');
    if (!mount) return;
    const q = g1SearchQuery.toLowerCase();
    const rows = (g1List || []).filter(g => !q || (g.member_name || '').toLowerCase().includes(q) || (g.member_mobile || '').includes(q) || (g.company_distributor_id || '').toLowerCase().includes(q));
    if (rows.length === 0) {
      mount.innerHTML = `<div style="padding:10px;font-size:0.80rem;color:#166534;font-weight:700;">कोई G1 डेटा नहीं मिला।</div>`;
      return;
    }
    mount.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:0.78rem;background:#fff;border-radius:8px;overflow:hidden;">
        <thead>
          <tr style="background:#15803d;color:#fff;text-align:left;">
            <th style="padding:7px;">नाम / Netsurf ID</th>
            <th style="padding:7px;">टीम</th>
            <th style="padding:7px;text-align:right;">G1 टारगेट ₹</th>
            <th style="padding:7px;text-align:right;">G1 अचीव ₹</th>
            <th style="padding:7px;text-align:center;">WA</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const gt = (Number(r.self_target) || 0) + (Number(r.consumer_target) || 0);
            const ga = (Number(r.self_achieved) || 0) + (Number(r.consumer_achieved) || 0);
            return `
              <tr style="border-bottom:1px solid #dcfce7;">
                <td style="padding:7px;font-weight:900;color:#0f172a;">${escHtml(r.member_name)}<div style="font-size:0.68rem;color:#475569;">${escHtml(r.company_distributor_id || r.member_mobile)}</div></td>
                <td style="padding:7px;">${r.team_side === 'team_2' ? 'Team 2' : 'Team 1'}</td>
                <td style="padding:7px;text-align:right;font-weight:900;color:#0052cc;">₹${gt.toLocaleString('hi-IN')}</td>
                <td style="padding:7px;text-align:right;font-weight:900;color:#15803d;">₹${ga.toLocaleString('hi-IN')}</td>
                <td style="padding:7px;text-align:center;"><a href="https://wa.me/91${escHtml(r.member_mobile)}" target="_blank" style="background:#16a34a;color:#fff;padding:3px 8px;border-radius:5px;text-decoration:none;font-weight:800;">💬</a></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  function renderTurnoverTable(children) {
    const mount = document.getElementById('tnTurnoverTableMount');
    if (!mount) return;
    const q = turnoverSearchQuery.toLowerCase();
    const rows = (children || []).filter(c => !q || (c.member_name || '').toLowerCase().includes(q) || (c.member_mobile || '').includes(q) || (c.company_distributor_id || '').toLowerCase().includes(q));
    if (rows.length === 0) {
      mount.innerHTML = `<div style="padding:10px;font-size:0.80rem;color:#1e40af;font-weight:700;">कोई टर्नओवर डेटा नहीं मिला।</div>`;
      return;
    }
    mount.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:0.78rem;background:#fff;border-radius:8px;overflow:hidden;">
        <thead>
          <tr style="background:#1d4ed8;color:#fff;text-align:left;">
            <th style="padding:7px;">लीडर</th>
            <th style="padding:7px;">लेग</th>
            <th style="padding:7px;text-align:right;">टीम टारगेट ₹</th>
            <th style="padding:7px;text-align:right;">टीम अचीव ₹</th>
            <th style="padding:7px;text-align:center;">स्टेटस</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const tt = Number(r.effective_total_target) || 0;
            const ta = (Number(r.self_achieved) || 0) + (Number(r.consumer_achieved) || 0) + (Number(r.team_achieved_sum) || 0);
            return `
              <tr style="border-bottom:1px solid #dbeafe;cursor:pointer;" onclick="window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(r.member_mobile)}')">
                <td style="padding:7px;font-weight:900;color:#0f172a;">${escHtml(r.member_name)}<div style="font-size:0.68rem;color:#475569;">${escHtml(r.company_distributor_id || r.member_mobile)}</div></td>
                <td style="padding:7px;font-weight:800;">${r.team_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'}</td>
                <td style="padding:7px;text-align:right;font-weight:900;color:#1d4ed8;">₹${tt.toLocaleString('hi-IN')}</td>
                <td style="padding:7px;text-align:right;font-weight:900;color:#15803d;">₹${ta.toLocaleString('hi-IN')}</td>
                <td style="padding:7px;text-align:center;">${r.is_frozen ? '🔒' : '✏️'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  function findMemberInLoadedState(mob) {
    const clean = cleanMob10(mob);
    if (latestSnapshot) {
      const m1 = (latestSnapshot.direct_children || []).find(x => cleanMob10(x.member_mobile) === clean);
      if (m1) return m1;
      const mG = (latestSnapshot.g1_members || []).find(x => cleanMob10(x.member_mobile) === clean);
      if (mG) return mG;
    }
    for (const arr of treeCacheByParent.values()) {
      const m2 = arr.find(x => cleanMob10(x.member_mobile) === clean);
      if (m2) return m2;
    }
    if (Array.isArray(allDescendantsCache)) {
      const m3 = allDescendantsCache.find(x => cleanMob10(x.member_mobile) === clean);
      if (m3) return Object.assign({}, m3, allDescendantsTargetsMap.get(m3.member_mobile) || {});
    }
    return null;
  }

  function openMemberDetailModal(mob) {
    const m = findMemberInLoadedState(mob);
    if (!m) return;
    let modal = document.getElementById('tnMemberActionModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnMemberActionModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const totT = Number(m.effective_total_target) || 0;
    const propT = Number(m.assigned_by_upline_target) || 0;
    const totA = (Number(m.self_achieved) || 0) + (Number(m.consumer_achieved) || 0) + (Number(m.team_achieved_sum) || 0);
    const curAssigned = propT || totT;

    modal.innerHTML = `
      <div style="background:#ffffff;border:2px solid #0f172a;border-radius:14px;width:100%;max-width:440px;padding:16px;color:#0f172a;max-height:90vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;">
          <strong style="font-size:1.05rem;">👤 ${escHtml(m.member_name)}</strong>
          <button type="button" onclick="document.getElementById('tnMemberActionModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="font-size:0.80rem;color:#334155;font-weight:700;margin-bottom:10px;line-height:1.5;">
          📱 मोबाइल: <strong>${escHtml(m.member_mobile)}</strong> • 💼 Netsurf ID: <strong>${escHtml(m.company_distributor_id || '-')}</strong><br>
          लेग: <strong>${m.team_side === 'team_2' ? 'Team 2 (Working)' : 'Team 1 (Power)'}</strong> • स्थिति: ${m.is_frozen ? '<strong style="color:#dc2626;">🔒 फ़्रीज़ लॉक</strong>' : '<strong style="color:#16a34a;">✏️ अनफ़्रीज़</strong>'}<br>
          🎯 पक्का (Real Rollup): <strong>₹${totT.toLocaleString('hi-IN')}</strong> ${propT > 0 ? `• 📩 प्रस्तावित: <strong>₹${propT.toLocaleString('hi-IN')}</strong>` : ''} • 🏆 अचीव्ड: <strong>₹${totA.toLocaleString('hi-IN')}</strong>
        </div>
        <div style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:10px;">
          <label style="display:block;font-size:0.80rem;font-weight:900;margin-bottom:4px;">📩 डाउनलाइन को प्रस्तावित / सुझाया गया लक्ष्य (₹):</label>
          <input type="number" id="tnModalAssignTargetInput" value="${curAssigned}" min="${m.is_frozen ? curAssigned : 0}"
            style="width:100%;padding:8px 10px;border:2px solid #0052cc;border-radius:8px;font-weight:900;font-size:0.96rem;box-sizing:border-box;">
          <div style="font-size:0.71rem;color:#475569;font-weight:700;margin-top:4px;">नोट: जब डाउनलाइन अपनी टीम में लक्ष्य बाँटेंगे या Confirm करेंगे, तभी यह आपकी मुख्य घड़ी (Real Rollup) में जुड़ेगा।</div>
          ${m.is_frozen ? `<div style="font-size:0.72rem;color:#b91c1c;font-weight:800;margin-top:4px;">🔒 यह टारगेट फ़्रीज़ है — आप केवल इसे बढ़ा सकते हैं, कम नहीं कर सकते।</div>` : ''}
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button type="button" onclick="window.AarogyamTeamNetwork.saveMemberTargetFromModal('${escHtml(m.member_mobile)}', false)" style="flex:1;background:#0052cc;color:#fff;border:none;padding:9px;border-radius:8px;font-weight:900;cursor:pointer;">💾 टारगेट सेव</button>
            <button type="button" onclick="window.AarogyamTeamNetwork.saveMemberTargetFromModal('${escHtml(m.member_mobile)}', true)" style="flex:1;background:#dc2626;color:#fff;border:none;padding:9px;border-radius:8px;font-weight:900;cursor:pointer;">🔒 Confirm & Freeze</button>
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <a href="tel:${escHtml(m.member_mobile)}" style="flex:1;text-align:center;background:#16a34a;color:#fff;padding:9px;border-radius:8px;text-decoration:none;font-weight:900;font-size:0.84rem;">📞 कॉल करें</a>
          <button type="button" onclick="window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escHtml(m.member_mobile)}')" style="flex:1;background:#25d366;color:#fff;border:none;padding:9px;border-radius:8px;font-weight:900;font-size:0.84rem;cursor:pointer;">💬 WhatsApp रिमाइंडर</button>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  async function saveMemberTargetFromModal(memberMob, confirmFreeze) {
    const amt = Number(document.getElementById('tnModalAssignTargetInput')?.value || 0) || 0;
    const myMob = getUserMobile();
    const meta = getActiveCycleMeta();
    try {
      const res = await callRpc('fn_upsert_cycle_target_and_rollup', {
        p_cycle_key: meta.cycleKey,
        p_member_mobile: memberMob,
        p_actor_mobile: myMob,
        p_actor_role: 'upline',
        p_assigned_by_upline_target: amt,
        p_confirm_freeze: Boolean(confirmFreeze),
        p_start_date: meta.startDate || null,
        p_end_date: meta.endDate || null
      });
      if (!res || res.ok === false) {
        alert('⚠️ ' + (res?.message || 'अपडेट नहीं हो सका।'));
        return;
      }
      const modal = document.getElementById('tnMemberActionModal');
      if (modal) modal.style.display = 'none';
      invalidateSnapshotCache(myMob);
      await refreshCloudRadarUI(true);
      toast(confirmFreeze ? '🔒 टारगेट Confirm व Freeze हो गया!' : '✅ प्रस्तावित लक्ष्य भेजा गया (डाउनलाइन के टीम सेट करने पर Real Rollup होगा)!', 'success');
    } catch (err) {
      alert('⚠️ त्रुटि: ' + err.message);
    }
  }

  async function acceptProposedUplineTarget(proposedAmt) {
    const mob = getUserMobile();
    if (!mob) return;
    const amt = Number(proposedAmt) || 0;
    if (amt <= 0) return;
    let radarObj = {};
    try { radarObj = JSON.parse(localStorage.getItem('SMART_ETAILER_RADAR_TARGETS_' + mob) || '{}'); } catch (_) { }
    const newSalesTarget = Math.max(Number(radarObj.salesTarget) || 0, amt);
    radarObj.salesTarget = newSalesTarget;
    try { localStorage.setItem('SMART_ETAILER_RADAR_TARGETS_' + mob, JSON.stringify(radarObj)); } catch (_) { }
    if (window.AarogyamETailer && typeof window.AarogyamETailer.renderGrowthProjection === 'function') {
      try { window.AarogyamETailer.renderGrowthProjection(); } catch (_) { }
    }
    await syncOwnTargetToCloud(radarObj, false);
    toast('✅ अपलाइन प्रस्तावित लक्ष्य ₹' + amt.toLocaleString('hi-IN') + ' आपके Real टारगेट में पक्का हो गया!', 'success');
  }

  async function confirmAndFreezeOwnTarget() {
    const mob = getUserMobile();
    if (!mob) return;
    if (!confirm('क्या आप अपना चालू साइकिल टारगेट Confirm & Freeze करना चाहते हैं?\n\nफ़्रीज़ होने के बाद आप इसे कम नहीं कर पाएंगे (केवल बढ़ा सकते हैं, और Unfreeze केवल Admin कर पाएंगे)।')) return;
    let radarObj = {};
    try { radarObj = JSON.parse(localStorage.getItem('SMART_ETAILER_RADAR_TARGETS_' + mob) || '{}'); } catch (_) { }
    await syncOwnTargetToCloud(radarObj, true);
    toast('🔒 आपका टारगेट Confirm व Freeze हो गया!', 'success');
  }

  function getAcQueueItems() {
    const items = [];
    const seen = new Set();
    const myMob = getUserMobile();
    const teamCandidates = [];
    if (latestSnapshot && Array.isArray(latestSnapshot.direct_children)) {
      teamCandidates.push(...latestSnapshot.direct_children);
    }
    treeCacheByParent.forEach(arr => {
      if (Array.isArray(arr)) teamCandidates.push(...arr);
    });
    if (Array.isArray(allDescendantsCache)) {
      teamCandidates.push(...allDescendantsCache);
    }
    teamCandidates.forEach(m => {
      const mob = cleanMob10(m.member_mobile);
      if (mob.length !== 10 || mob === myMob || seen.has('T_' + mob)) return;
      seen.add('T_' + mob);
      const tgt = Number(m.effective_total_target) || 0;
      const prop = Number(m.assigned_by_upline_target) || 0;
      const ach = (Number(m.self_achieved) || 0) + (Number(m.consumer_achieved) || 0) + (Number(m.team_achieved_sum) || 0);
      items.push({
        kind: 'team',
        mobile: mob,
        name: m.member_name || ('साथी ' + mob.slice(-4)),
        cid: m.company_distributor_id || '',
        side: m.team_side === 'team_2' ? 'Team 2 (Working)' : 'Team 1 (Power)',
        target: tgt || prop,
        realTarget: tgt,
        proposedTarget: prop,
        achieved: ach,
        remaining: Math.max(0, (tgt || prop) - ach),
        need: 'Team Business',
        lastRemark: ''
      });
    });

    const diaryEntries = getDiaryEntriesLocal().filter(e => !e.is_side_diary);
    diaryEntries.forEach(d => {
      const mob = cleanMob10(d.mobile);
      if (mob.length !== 10 || mob === myMob) return;
      if (d.type === 'team') return; // Joined/prospect team stays separate from Consumer Retail survey
      if (seen.has('S_' + mob)) return;
      seen.add('S_' + mob);
      const tgt = Number(d.target_amount) || 0;
      const ach = Number(d.achieved_amount) || 0;
      const logs = Array.isArray(d.activity_log) ? d.activity_log : [];
      items.push({
        kind: 'survey',
        mobile: mob,
        name: d.name || ('ग्राहक ' + mob.slice(-4)),
        cid: '',
        side: d.is_autoship ? 'Auto Consumer (AC)' : 'Consumer Retail',
        target: tgt,
        realTarget: tgt,
        proposedTarget: 0,
        achieved: ach,
        remaining: Math.max(0, tgt - ach),
        need: d.sub_item_title || d.need || 'जैविक उत्पाद / रीटेल',
        lastRemark: (logs[0] && logs[0].remark) ? String(logs[0].remark) : ''
      });
    });

    if (acQueueFilter === 'no_target') {
      return items.filter(x => x.target <= 0);
    }
    if (acQueueFilter === 'pending') {
      return items.filter(x => x.target > 0 && x.achieved < x.target);
    }
    if (acQueueFilter === 'survey_retail') {
      return items.filter(x => x.kind === 'survey');
    }
    return items.filter(x => x.kind === 'team');
  }

  function buildAcQueuePersonalMessage(item, mode, extraNote) {
    const leaderName = getUserDisplayName();
    const leaderMob = getUserMobile();
    const shareId = getUserShareId();
    const note = String(extraNote || '').trim();
    const firstNm = item.name || 'साथी';

    if (mode === 'sms') {
      if (item.kind === 'survey') {
        const tgtPart = item.target > 0
          ? `Retail Target Rs.${item.target}, Achieved Rs.${item.achieved}, Baki Rs.${item.remaining}.`
          : `Kripya apna ${item.need} order/retail update batayein.`;
        return `Namaste ${firstNm} ji! ${tgtPart}${note ? ' ' + note : ''} - ${leaderName} (${leaderMob})`;
      }
      const teamPart = item.target > 0
        ? `Team Target Rs.${item.target}, Achieved Rs.${item.achieved}, Baki Rs.${item.remaining}.`
        : `Kripya is cycle ka apna target Confirm karein.`;
      return `Namaste ${firstNm} ji (${item.cid || 'Team'})! ${teamPart}${note ? ' ' + note : ''} - ${leaderName}`;
    }

    if (item.kind === 'survey') {
      const link = shareId ? `https://aarogyamindia.online/?share_id=${encodeURIComponent(shareId)}` : 'https://aarogyamindia.online';
      const retailLine = item.target > 0
        ? `\n• 🛍️ रीटेल टारगेट: *₹${item.target.toLocaleString('hi-IN')}*\n• 🏆 अब तक प्राप्त: *₹${item.achieved.toLocaleString('hi-IN')}*\n• ⏳ बाकी: *₹${item.remaining.toLocaleString('hi-IN')}*`
        : `\n• 🌾 विषय/उत्पाद: *${item.need}*`;
      const remLine = item.lastRemark ? `\n• 📝 पिछली चर्चा: ${item.lastRemark}` : '';
      const noteLine = note ? `\n• 💬 विशेष संदेश: ${note}` : '';
      return `🙏 *नमस्ते ${firstNm} जी!*\nआरोग्यम इंडिया के साथ आपके *Consumer Retail / उत्पाद* संबंधी विवरण:${retailLine}${remLine}${noteLine}\n\n👉 उत्पाद देखने के लिए लिंक: ${link}\n— *${leaderName}* (${leaderMob})`;
    }

    const propLine = item.proposedTarget > item.realTarget ? `\n• 📩 अपलाइन प्रस्तावित लक्ष्य: *₹${item.proposedTarget.toLocaleString('hi-IN')}*` : '';
    const statLine = item.target > 0
      ? `\n• 🎯 टीम टारगेट (${item.side}): *₹${item.target.toLocaleString('hi-IN')}*\n• 🏆 अब तक अचीव्ड: *₹${item.achieved.toLocaleString('hi-IN')}*\n• ⏳ बाकी: *₹${item.remaining.toLocaleString('hi-IN')}*`
      : `\n• ⚠️ अभी आपका *${item.side}* लक्ष्य सेट होना बाकी है।`;
    const noteLine = note ? `\n• 💬 विशेष रिमार्क: ${note}` : '';
    return `🙏 *नमस्ते ${firstNm} जी!*\n\n*Netsurf (${item.cid || 'Team'})* वर्तमान साइकिल अपडेट:${propLine}${statLine}${noteLine}\n\nकृपया My Team Dairy में अपना लक्ष्य सेट कर Confirm करें! 💪\n— *${leaderName}* (${leaderMob})`;
  }

  function toggleAcQueuePanel(forceOpen) {
    acQueueOpen = typeof forceOpen === 'boolean' ? forceOpen : !acQueueOpen;
    const mount = document.getElementById('acQueueReminderMount');
    if (mount) mount.style.display = acQueueOpen ? 'block' : 'none';
    if (acQueueOpen) renderAcQueuePanel();
  }

  function renderAcQueuePanel() {
    const mount = document.getElementById('acQueueReminderMount');
    if (!mount) return;
    mount.style.display = acQueueOpen ? 'block' : 'none';
    if (!acQueueOpen) return;

    const list = getAcQueueItems();
    const total = list.length;
    if (acQueueIdx >= total) acQueueIdx = Math.max(0, total - 1);
    const active = list[acQueueIdx] || null;
    const msgText = active ? buildAcQueuePersonalMessage(active, acQueueMode, acQueueCustomNote) : '';

    mount.innerHTML = `
      <div style="background:#f8fafc;border:2px solid #6d28d9;border-radius:12px;padding:11px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <strong style="font-size:0.86rem;color:#4c1d95;">⚡ 1-टैप कतार रिमाइंडर (हर व्यक्ति को अलग व्यक्तिगत संदेश)</strong>
          <div style="display:flex;gap:5px;">
            <button type="button" onclick="window.AarogyamTeamNetwork.setAcQueueMode('whatsapp')"
              style="padding:5px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;border:none;background:${acQueueMode === 'whatsapp' ? '#16a34a' : '#e2e8f0'};color:${acQueueMode === 'whatsapp' ? '#fff' : '#0f172a'};">
              🟢 WhatsApp कतार
            </button>
            <button type="button" onclick="window.AarogyamTeamNetwork.setAcQueueMode('sms')"
              style="padding:5px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;border:none;background:${acQueueMode === 'sms' ? '#0284c7' : '#e2e8f0'};color:${acQueueMode === 'sms' ? '#fff' : '#0f172a'};">
              🔵 Text (SMS) कतार
            </button>
          </div>
        </div>

        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
          ${[
            ['no_target', '🔴 टारगेट बाकी'],
            ['pending', '🟠 अधूरा लक्ष्य'],
            ['team_all', '🌳 पूरी टीम'],
            ['survey_retail', '🛍️ सर्वे ग्राहक (Retail)']
          ].map(([k, lbl]) => `
            <button type="button" onclick="window.AarogyamTeamNetwork.setAcQueueFilter('${k}')"
              style="padding:4px 9px;border-radius:14px;font-size:0.72rem;font-weight:900;cursor:pointer;border:1.5px solid ${acQueueFilter === k ? '#4c1d95' : '#cbd5e1'};background:${acQueueFilter === k ? '#4c1d95' : '#fff'};color:${acQueueFilter === k ? '#fff' : '#0f172a'};">
              ${lbl}
            </button>
          `).join('')}
        </div>

        <input type="text" id="acQueueNoteInput" value="${escHtml(acQueueCustomNote)}" placeholder="✍️ वैकल्पिक रिमार्क/नोट (सबके व्यक्तिगत संदेश में स्वतः जुड़ेगा)..."
          oninput="window.AarogyamTeamNetwork.updateAcQueueNote(this.value)"
          style="width:100%;padding:7px 9px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:0.78rem;margin-bottom:8px;box-sizing:border-box;">

        ${!active ? `
          <div style="background:#fff;border:1px dashed #cbd5e1;border-radius:8px;padding:12px;text-align:center;font-size:0.78rem;color:#64748b;">
            इस फ़िल्टर में कोई नंबर नहीं मिला। ऊपर दूसरा फ़िल्टर चुनें।
          </div>
        ` : `
          <div style="background:#fff;border:1.5px solid #cbd5e1;border-radius:9px;padding:9px;margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
              <div>
                <span style="background:${active.kind === 'survey' ? '#dcfce7' : '#dbeafe'};color:${active.kind === 'survey' ? '#14532d' : '#1e3a8a'};padding:2px 7px;border-radius:6px;font-size:0.68rem;font-weight:900;">
                  ${active.kind === 'survey' ? '🛍️ Survey Retail' : '🌳 ' + escHtml(active.cid || 'Team')}
                </span>
                <strong style="font-size:0.90rem;color:#0f172a;margin-left:4px;">${escHtml(active.name)}</strong>
                <span style="font-size:0.76rem;color:#0284c7;font-weight:800;">(${escHtml(active.mobile)})</span>
              </div>
              <span style="font-size:0.74rem;font-weight:900;color:#4c1d95;">
                कतार: ${acQueueIdx + 1} / ${total} • ✅ भेजे: ${acQueueSentCount}
              </span>
            </div>
            <div style="font-size:0.73rem;color:#334155;font-weight:800;margin-bottom:6px;">
              🎯 ₹${active.target.toLocaleString('hi-IN')} • 🏆 ₹${active.achieved.toLocaleString('hi-IN')} • ⏳ बाकी: ₹${active.remaining.toLocaleString('hi-IN')}
            </div>
            <textarea id="acQueueMsgPreview" rows="4" style="width:100%;padding:8px;border:1.5px solid #94a3b8;border-radius:8px;font-size:0.78rem;font-family:inherit;line-height:1.4;box-sizing:border-box;">${escHtml(msgText)}</textarea>
            <div style="display:grid;grid-template-columns:1fr 1fr auto auto;gap:6px;margin-top:8px;">
              <button type="button" onclick="window.AarogyamTeamNetwork.sendAcQueueCurrent('whatsapp')"
                style="background:#16a34a;color:#fff;border:none;padding:9px 8px;border-radius:8px;font-weight:900;font-size:0.78rem;cursor:pointer;">
                🟢 WA &amp; Next ➔
              </button>
              <button type="button" onclick="window.AarogyamTeamNetwork.sendAcQueueCurrent('sms')"
                style="background:#0284c7;color:#fff;border:none;padding:9px 8px;border-radius:8px;font-weight:900;font-size:0.78rem;cursor:pointer;">
                🔵 SMS &amp; Next ➔
              </button>
              <button type="button" onclick="window.AarogyamTeamNetwork.skipAcQueueNext()"
                style="background:#e2e8f0;color:#0f172a;border:none;padding:9px 10px;border-radius:8px;font-weight:900;font-size:0.78rem;cursor:pointer;">
                ⏭️ Skip
              </button>
              <button type="button" onclick="window.AarogyamTeamNetwork.resetAcQueue()"
                style="background:#fff;color:#475569;border:1.5px solid #cbd5e1;padding:9px 10px;border-radius:8px;font-weight:900;font-size:0.76rem;cursor:pointer;">
                🔄
              </button>
            </div>
          </div>
        `}
      </div>
    `;
  }

  function sendAcQueueCurrent(channelOverride) {
    const list = getAcQueueItems();
    const active = list[acQueueIdx];
    if (!active) return;
    const ch = channelOverride || acQueueMode;
    const txtEl = document.getElementById('acQueueMsgPreview');
    const finalMsg = (txtEl && txtEl.value.trim()) ? txtEl.value.trim() : buildAcQueuePersonalMessage(active, ch, acQueueCustomNote);
    if (ch === 'sms') {
      window.open(`sms:+91${active.mobile}?body=${encodeURIComponent(finalMsg)}`, '_blank');
    } else {
      window.open(`https://wa.me/91${active.mobile}?text=${encodeURIComponent(finalMsg)}`, '_blank');
    }
    acQueueSentCount++;
    if (acQueueIdx + 1 < list.length) {
      acQueueIdx++;
      toast(`✅ ${active.name} को भेजा — अब अगला नंबर तैयार!`, 'success');
    } else {
      toast(`🎉 कतार के सभी ${list.length} नंबर पूरे हो गए!`, 'success');
    }
    renderAcQueuePanel();
  }

  function skipAcQueueNext() {
    const list = getAcQueueItems();
    if (list.length === 0) return;
    acQueueIdx = (acQueueIdx + 1 < list.length) ? acQueueIdx + 1 : 0;
    renderAcQueuePanel();
  }

  function resetAcQueue() {
    acQueueIdx = 0;
    acQueueSentCount = 0;
    renderAcQueuePanel();
  }

  function sendMemberTargetWhatsApp(mob) {
    const m = findMemberInLoadedState(mob);
    if (!m) return;
    const totT = Number(m.effective_total_target) || 0;
    const propT = Number(m.assigned_by_upline_target) || 0;
    const totA = (Number(m.self_achieved) || 0) + (Number(m.consumer_achieved) || 0) + (Number(m.team_achieved_sum) || 0);
    const rem = Math.max(0, (totT || propT) - totA);
    const propLine = propT > totT ? `• 📩 प्रस्तावित लक्ष्य (Upline): *₹${propT.toLocaleString('hi-IN')}*\n` : '';
    const msg = `🙏 *नमस्ते ${m.member_name} जी!*\n\n*Netsurf (${m.company_distributor_id || 'Team'})* के वर्तमान साइकिल में आपका टीम टारगेट अपडेट:\n${propLine}• 🎯 पक्का टारगेट: *₹${totT.toLocaleString('hi-IN')}*\n• 🏆 अब तक अचीव: *₹${totA.toLocaleString('hi-IN')}*\n• ⏳ बाकी: *₹${rem.toLocaleString('hi-IN')}*\n\nकृपया अपनी My Team Dairy में जाकर टीम/स्वयं का टारगेट सेट कर Confirm करें! 💪\n— *${getUserDisplayName()}*`;
    window.open(`https://wa.me/91${cleanMob10(mob)}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  async function openTeamSideListModal(side, mode) {
    if (!latestSnapshot) return;
    const directSide = (latestSnapshot.direct_children || []).filter(c => c.team_side === side);
    let modal = document.getElementById('tnListModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnListModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const title = `${side === 'team_2' ? '⚡ Team 2 (Working)' : '💪 Team 1 (Power)'} — ${mode === 'achieved' ? 'अचीवमेंट सूची' : 'टारगेट सूची'}`;

    const renderRowsIntoModal = (rows) => {
      const headEl = document.getElementById('tnSideModalTitleCount');
      if (headEl) headEl.textContent = `${title} (${rows.length})`;
      const bodyEl = document.getElementById('tnSideModalBody');
      if (!bodyEl) return;
      bodyEl.innerHTML = rows.length === 0
        ? '<div style="padding:14px;text-align:center;color:#64748b;">इस लेग में अभी कोई साथी नहीं है।</div>'
        : rows.map(c => {
            const tt = Number(c.effective_total_target) || 0;
            const ta = (Number(c.self_achieved) || 0) + (Number(c.consumer_achieved) || 0) + (Number(c.team_achieved_sum) || 0);
            const lvl = c._depth || 1;
            return `
              <div class="tn-side-modal-row" data-q="${escHtml((c.member_name + ' ' + c.member_mobile + ' ' + (c.company_distributor_id || '')).toLowerCase())}"
                style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div>
                  <strong style="font-size:0.88rem;"><span style="background:#dbeafe;color:#1e3a8a;padding:1px 6px;border-radius:5px;font-size:0.70rem;margin-right:4px;">L${lvl}</span>${escHtml(c.member_name)}</strong>
                  <div style="font-size:0.72rem;color:#475569;">💼 ${escHtml(c.company_distributor_id || '-')} • 📱 ${escHtml(c.member_mobile)}</div>
                </div>
                <div style="text-align:right;">
                  <div style="font-weight:900;color:#0052cc;font-size:0.82rem;">🎯 ₹${tt.toLocaleString('hi-IN')}</div>
                  <div style="font-weight:900;color:#15803d;font-size:0.78rem;">🏆 ₹${ta.toLocaleString('hi-IN')}</div>
                </div>
              </div>
            `;
          }).join('');
    };

    modal.innerHTML = `
      <div style="background:#fff;border:2px solid #0f172a;border-radius:14px;width:100%;max-width:480px;padding:16px;color:#0f172a;max-height:88vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;">
          <strong id="tnSideModalTitleCount" style="font-size:1rem;">${title} (${directSide.length})</strong>
          <button type="button" onclick="document.getElementById('tnListModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <input type="text" placeholder="🔍 नाम या Netsurf ID खोजें..." oninput="window.AarogyamTeamNetwork.filterSideModalList(this.value)"
          style="width:100%;padding:8px 10px;border:1.5px solid #94a3b8;border-radius:8px;margin-bottom:10px;box-sizing:border-box;">
        <div id="tnSideModalBody"></div>
      </div>
    `;
    modal.style.display = 'flex';
    renderRowsIntoModal(directSide.map(c => Object.assign({ _depth: 1 }, c)));

    // Enrich with L2, L3... descendants on this leg cleanly in 1 cached call + target lookup
    try {
      const allDesc = await fetchAllDescendantsLightweight(false);
      const sideDesc = allDesc.filter(d => d._root_side === side);
      if (sideDesc.length > directSide.length) {
        const meta = getActiveCycleMeta();
        const mobs = sideDesc.map(d => d.member_mobile).filter(Boolean);
        let tMap = new Map();
        if (mobs.length > 0) {
          const inList = encodeURIComponent('(' + mobs.join(',') + ')');
          const tr = await fetch(`${SUPABASE_URL}/rest/v1/team_cycle_targets?cycle_key=eq.${encodeURIComponent(meta.cycleKey)}&member_mobile=in.${inList}&select=member_mobile,effective_total_target,self_achieved,consumer_achieved,team_achieved_sum`, {
            headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
          });
          if (tr.ok) {
            const tRows = await tr.json();
            (Array.isArray(tRows) ? tRows : []).forEach(t => tMap.set(t.member_mobile, t));
          }
        }
        const merged = sideDesc
          .map(d => Object.assign({}, d, tMap.get(d.member_mobile) || {}))
          .sort((a, b) => (a._depth - b._depth) || (Number(b.effective_total_target || 0) - Number(a.effective_total_target || 0)));
        renderRowsIntoModal(merged);
      }
    } catch (_) { }
  }

  function filterSideModalList(q) {
    const s = String(q || '').toLowerCase().trim();
    document.querySelectorAll('#tnSideModalBody .tn-side-modal-row').forEach(el => {
      const dataQ = el.getAttribute('data-q') || '';
      el.style.display = (!s || dataQ.includes(s)) ? 'flex' : 'none';
    });
  }

  // -------------------------------------------------------------
  // 7. MULTI-SHEET EXCEL (.xlsx) WORKBOOK EXPORT (SHEETJS + FALLBACK)
  // -------------------------------------------------------------
  function loadSheetJsOnce() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js';
      s.onload = () => window.XLSX ? resolve(window.XLSX) : reject(new Error('XLSX load failed'));
      s.onerror = () => reject(new Error('XLSX CDN unreachable'));
      document.head.appendChild(s);
    });
  }

  async function downloadTeamExcelWorkbook() {
    const meta = getActiveCycleMeta();
    const snap = latestSnapshot || await fetchMyRadarSnapshot(false).catch(() => null);
    const diary = getDiaryEntriesLocal();
    const st = (snap && snap.self_target) || {};
    const children = (snap && snap.direct_children) || [];
    const g1List = (snap && snap.g1_members) || [];

    try {
      const XLSX = await loadSheetJsOnce();
      const wb = XLSX.utils.book_new();

      // Sheet 1: Executive Summary
      const summaryRows = [
        ['Aarogyam India — Team & AC Radar Report', ''],
        ['Leader Name', getUserDisplayName()],
        ['Mobile', getUserMobile()],
        ['Share ID', getUserShareId()],
        ['Cycle Key', meta.cycleKey],
        ['Period', `${meta.startDate} to ${meta.endDate}`],
        ['Team 1 (Power) Target (₹)', Number(st.team1_target) || 0],
        ['Team 1 (Power) Achieved (₹)', Number(st.team1_achieved) || 0],
        ['Team 2 (Working) Target (₹)', Number(st.team2_target) || 0],
        ['Team 2 (Working) Achieved (₹)', Number(st.team2_achieved) || 0],
        ['Generation 1 (G1) Target (₹)', Number(st.gen1_business_target) || 0],
        ['Generation 1 (G1) Achieved (₹)', Number(st.gen1_business_achieved) || 0],
        ['Total Rolled-up Team Target (₹)', Number(st.effective_total_target) || 0],
        ['Target Freeze Status', st.is_frozen ? 'FROZEN (Admin Unfreeze Only)' : 'EDITABLE']
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'Executive Summary');

      // Sheet 2: Multi-Level Team Tree (loaded nodes)
      const treeRows = [['Level', 'Name', 'Mobile', 'Share ID', 'Netsurf ID', 'Upline Mobile', 'Team Leg', 'Category', 'Cabinet', 'Target (₹)', 'Achieved (₹)', 'Frozen']];
      const pushNodeRow = (n, lvl) => {
        const ach = (Number(n.self_achieved) || 0) + (Number(n.consumer_achieved) || 0) + (Number(n.team_achieved_sum) || 0);
        treeRows.push([
          `L${lvl}`,
          n.member_name || '',
          n.member_mobile || '',
          n.member_share_id || '',
          n.company_distributor_id || '',
          n.upline_mobile || '',
          n.team_side === 'team_2' ? 'Team 2 (Working)' : 'Team 1 (Power)',
          n.team_category || 'normal',
          n.is_cabinet ? 'YES' : 'NO',
          Number(n.effective_total_target) || 0,
          ach,
          n.is_frozen ? 'LOCKED' : 'OPEN'
        ]);
        const kids = treeCacheByParent.get(n.member_mobile) || [];
        kids.forEach(k => pushNodeRow(k, lvl + 1));
      };
      children.forEach(c => pushNodeRow(c, 1));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(treeRows), 'Team Tree');

      // Sheet 3: Consumer & Weekly Retail + G1
      const retailRows = [['Name', 'Mobile', 'Type', 'Target (₹)', 'Achieved (₹)', 'Last Remark']];
      diary.filter(d => !d.is_side_diary).forEach(d => {
        const lastLog = Array.isArray(d.activity_log) && d.activity_log[0] ? d.activity_log[0].remark : '';
        retailRows.push([d.name || '', d.mobile || '', d.type || 'customer', Number(d.target_amount) || 0, Number(d.achieved_amount) || 0, lastLog || '']);
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(retailRows), 'Consumer & Diary');

      // Sheet 4: G1 & Pending Reminders
      const g1Rows = [['G1 Member Name', 'Mobile', 'Netsurf ID', 'Team Leg', 'G1 Target (₹)', 'G1 Achieved (₹)', 'Action Needed']];
      g1List.forEach(g => {
        const gt = (Number(g.self_target) || 0) + (Number(g.consumer_target) || 0);
        const ga = (Number(g.self_achieved) || 0) + (Number(g.consumer_achieved) || 0);
        g1Rows.push([g.member_name || '', g.member_mobile || '', g.company_distributor_id || '', g.team_side === 'team_2' ? 'Team 2' : 'Team 1', gt, ga, gt === 0 ? 'Set Target' : (ga < gt ? 'Follow-up for Gap' : 'Achieved')]);
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(g1Rows), 'G1 & Reminders');

      XLSX.writeFile(wb, `Aarogyam_Team_Report_${meta.cycleKey}.xlsx`);
      toast('📊 मल्टी-शीट Excel (.xlsx) रिपोर्ट डाउनलोड हो गई!', 'success');
    } catch (err) {
      // Fallback to CSV if offline without SheetJS cached
      let csv = 'Level,Name,Mobile,Netsurf ID,Team Leg,Target,Achieved,Frozen\n';
      children.forEach(c => {
        const ach = (Number(c.self_achieved) || 0) + (Number(c.consumer_achieved) || 0) + (Number(c.team_achieved_sum) || 0);
        csv += `"L1","${(c.member_name || '').replace(/"/g, '""')}","${c.member_mobile}","${c.company_distributor_id || ''}","${c.team_side}","${c.effective_total_target || 0}","${ach}","${c.is_frozen ? 'LOCKED' : 'OPEN'}"\n`;
      });
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `Aarogyam_Team_Report_${meta.cycleKey}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast('📊 ऑफ़लाइन CSV रिपोर्ट डाउनलोड हो गई!', 'info');
    }
  }

  // -------------------------------------------------------------
  // 8. AUTO-INIT ON MYTEAM PAGES (Works both during & after DOMContentLoaded)
  // -------------------------------------------------------------
  function bootTeamNetworkEngine() {
    const runInit = () => {
      if (document.getElementById('tnCloudRadarDashboardMount')) {
        // Ensure initial active strip ('tree') matches DOM display cleanly
        const treeBody = document.getElementById('acStripBody_tree');
        const treeBtn = document.getElementById('acStripBtn_tree');
        if (treeBody && acOpenStrips.has('tree')) {
          treeBody.style.display = 'block';
          if (treeBtn) treeBtn.classList.add('is-active');
        }
        refreshCloudRadarUI(false);
        // Retry once cleanly in case session/profile finishes hydrating late on mobile PWA
        setTimeout(() => {
          if (!latestSnapshot && getUserMobile().length === 10) {
            refreshCloudRadarUI(false);
          }
        }, 1600);
      }
      if (document.getElementById('tabPanelTeamEntry')) {
        hydrateSelfTeamDefaultsOnForm();
      }
    };
    setTimeout(runInit, 250);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootTeamNetworkEngine);
  } else {
    bootTeamNetworkEngine();
  }

  window.AarogyamTeamNetwork = {
    switchEntryPageTab,
    handlePlacementParentChange,
    handleMemberMobileAutoLookup,
    refreshUserFormResolvers,
    autoLookupQuickJoinMobile,
    resolveQuickJoinIntroducer,
    openUserJoinWelcomeModal,
    handleTeamLookupInput,
    runUniversalTeamLookup,
    fillLookupRowIntoForm,
    addLockedUserToSideDiary,
    handleTeamNetworkFormSubmit,
    fetchMyRadarSnapshot,
    refreshCloudRadarUI,
    syncOwnTargetToCloud,
    syncMemberRemarkToCloud,
    acceptProposedUplineTarget,
    confirmAndFreezeOwnTarget,
    toggleExpandTreeNode,
    toggleExpandAllLevel2,
    drillIntoTreeNode,
    jumpToBreadcrumb,
    setTreeViewMode,
    setTreeViewModeAndDrill,
    setTreeViewModeAndBinaryDrill,
    setLevelTab,
    setTreePage,
    toggleAcSectionStrip,
    checkPlacementSlotPreview,
    setFyQuarter,
    openFyCycleDetailModal,
    openPowerCarryForwardModal,
    savePowerCarryForward,
    searchBinaryTreeRef,
    openBinaryActionHubModal,
    openQuickBinaryJoinModal,
    submitQuickBinaryJoin,
    getNodeStatusMeta,
    openMemberDetailModal,
    saveMemberTargetFromModal,
    sendMemberTargetWhatsApp,
    toggleAcQueuePanel,
    setAcQueueMode: (m) => { acQueueMode = (m === 'sms' ? 'sms' : 'whatsapp'); renderAcQueuePanel(); },
    setAcQueueFilter: (f) => { acQueueFilter = f || 'no_target'; acQueueIdx = 0; renderAcQueuePanel(); },
    updateAcQueueNote: (val) => {
      acQueueCustomNote = val || '';
      const list = getAcQueueItems();
      const active = list[acQueueIdx];
      const txtEl = document.getElementById('acQueueMsgPreview');
      if (active && txtEl) txtEl.value = buildAcQueuePersonalMessage(active, acQueueMode, acQueueCustomNote);
    },
    sendAcQueueCurrent,
    skipAcQueueNext,
    resetAcQueue,
    openTeamSideListModal,
    filterSideModalList,
    downloadTeamExcelWorkbook,
    ensureProfileForTeamJoin,
    setTreeFilter: (f) => { activeTreeFilter = f; treePage = 1; if (latestSnapshot) renderTeamRadarSummaryAndTables(latestSnapshot); },
    setTreeSearch: (q) => { activeTreeSearch = q || ''; treePage = 1; if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children); },
    setG1Search: (q) => { g1SearchQuery = q || ''; if (latestSnapshot) renderG1Table(latestSnapshot.g1_members); },
    setTurnoverSearch: (q) => { turnoverSearchQuery = q || ''; if (latestSnapshot) renderTurnoverTable(latestSnapshot.direct_children); },
    getLatestSnapshot: () => latestSnapshot
  };
})(window, document);
