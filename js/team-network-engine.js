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
  const DESCENDANTS_TTL_MS = 5 * 60 * 1000; // 5-minute Zero-Egress cache

  let currentEntryTab = 'survey';
  let latestSnapshot = null;
  let snapshotLoadPromise = null;
  let snapshotCacheRevision = 0;
  let descendantsLoadPromise = null;
  let descendantsCacheRevision = 0;
  let treeCacheByParent = new Map();
  let expandedNodes = new Set();
  let activeTreeFilter = 'all';
  let activeTreeSearch = '';
  let g1SearchQuery = '';
  let turnoverSearchQuery = '';
  let lookupTimer = null;
  let allDescendantsCache = null; // Lightweight cached descendant tree for dropdown & side modals
  let serverSearchCacheMap = new Map(); // Stores rows found via fn_search_downline_members without pulling lakhs of rows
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
  let acOpenStrips = new Set(['tree', 'retail']); // Show Panel 1 (Tree + FY Cycles) and Panel 3 (Income Calculator) open by default!
  let activeFyQuarter = ''; // Q1 | Q2 | Q3 | Q4
  let slotPreviewTimer = null;
  let acQueueOpen = false;
  let acQueueMode = 'whatsapp'; // 'whatsapp' | 'sms'
  let acQueueFilter = 'no_target'; // 'no_target' | 'pending' | 'team_all' | 'survey_retail'
  let acQueueIdx = 0;
  let acQueueSentCount = 0;
  let acQueueCustomNote = '';
  const consumerVaultCacheByMob = new Map(); // Zero-egress session cache per user for Consumer List

  function getOwnTargetAmount(row) {
    return (Number(row?.self_target) || 0)
      + (Number(row?.consumer_target) || 0);
  }

  function getTeamOnlyTargetAmount(row) {
    return (Number(row?.self_target) || 0)
      + (Number(row?.team2_target) || 0);
  }

  function getWorkingTargetAmount(row) {
    return getOwnTargetAmount(row) + (Number(row?.team2_target) || 0);
  }

  function getOwnAchievementAmount(row) {
    return (Number(row?.self_achieved) || 0)
      + (Number(row?.consumer_achieved) || 0);
  }

  function getTeamOnlyAchievementAmount(row) {
    return (Number(row?.self_achieved) || 0)
      + (Number(row?.team2_achieved) || 0);
  }

  function getWorkingAchievementAmount(row) {
    return (Number(row?.self_achieved) || 0)
      + (Number(row?.consumer_achieved) || 0)
      + (Number(row?.team2_achieved) || 0);
  }

  function getBranchTargetAmount(row) {
    return row?._subtree_target !== undefined
      ? (Number(row._subtree_target) || 0)
      : getWorkingTargetAmount(row);
  }

  function getBranchWatchTargetAmount(row) {
    return row?._subtree_watch_target !== undefined
      ? (Number(row._subtree_watch_target) || 0)
      : getWatchTargetAmount(row);
  }

  function getBranchAchievementAmount(row) {
    return row?._subtree_achievement !== undefined
      ? (Number(row._subtree_achievement) || 0)
      : getWorkingAchievementAmount(row);
  }

  function getWatchTargetAmount(row) {
    const team2Target = Math.max(
      Number(row?.team2_watch_target) || 0,
      Number(row?.team2_target) || 0
    );
    const workingTarget = (Number(row?.self_target) || 0)
      + (Number(row?.consumer_target) || 0)
      + team2Target;
    // An assigned target represents a branch total, so it must not be added again to its rollup.
    return Math.max(workingTarget, Number(row?.assigned_by_upline_target) || 0);
  }

  function normalizeWorkingRollup(row) {
    const normalized = Object.assign({}, row || {});
    if (normalized.team2_target !== undefined) {
      normalized.downline_target_sum = Number(normalized.team2_target) || 0;
      normalized.effective_total_target = getWorkingTargetAmount(normalized);
    }
    if (normalized.team2_achieved !== undefined) {
      normalized.team_achieved_sum = Number(normalized.team2_achieved) || 0;
    }
    return normalized;
  }

  function markWorkingWatchPath(rows) {
    const orderedRows = (rows || []).slice().sort((a, b) => (Number(a._depth) || 0) - (Number(b._depth) || 0));
    const byMobile = new Map();
    orderedRows.forEach(row => {
      const depth = Number(row._depth) || 0;
      const parent = byMobile.get(cleanMob10(row.upline_mobile));
      row._watch_path = row._root_side === 'team_2'
        || (depth === 1 ? row.team_side === 'team_2' : Boolean(parent && parent._watch_path));
      const mobile = cleanMob10(row.member_mobile);
      if (mobile) byMobile.set(mobile, row);
    });
    return rows;
  }

  function recalculateWorkingNetworkRollups(rows) {
    const normalizedRows = (rows || []).map(normalizeWorkingRollup);
    markWorkingWatchPath(normalizedRows);

    const childrenByUpline = new Map();
    normalizedRows.forEach(row => {
      const upline = cleanMob10(row.upline_mobile);
      if (!upline) return;
      if (!childrenByUpline.has(upline)) childrenByUpline.set(upline, []);
      childrenByUpline.get(upline).push(row);
    });

    normalizedRows.sort((a, b) => (Number(b._depth) || 0) - (Number(a._depth) || 0));
    normalizedRows.forEach(row => {
      const children = childrenByUpline.get(cleanMob10(row.member_mobile)) || [];
      const team1 = children.filter(child => child.team_side !== 'team_2');
      const team2 = children.filter(child => child.team_side === 'team_2');
      row._subtree_target = getOwnTargetAmount(row)
        + children.reduce((sum, child) => sum + (Number(child._subtree_target) || 0), 0);
      row._subtree_watch_target = Math.max(
        getOwnTargetAmount(row)
          + children.reduce((sum, child) => sum + (Number(child._subtree_watch_target) || 0), 0),
        Number(row.assigned_by_upline_target) || 0
      );
      row._subtree_achievement = getOwnAchievementAmount(row)
        + children.reduce((sum, child) => sum + (Number(child._subtree_achievement) || 0), 0);
      row.team1_target = team1.reduce((sum, child) => sum + (Number(child._subtree_target) || 0), 0);
      row.team2_target = team2.reduce((sum, child) => sum + (Number(child._subtree_target) || 0), 0);
      row.team2_watch_target = team2.reduce((sum, child) => sum + (Number(child._subtree_watch_target) || 0), 0);
      row.team1_achieved = team1.reduce((sum, child) => sum + (Number(child._subtree_achievement) || 0), 0);
      row.team2_achieved = team2.reduce((sum, child) => sum + (Number(child._subtree_achievement) || 0), 0);
      row.downline_target_sum = row.team2_target;
      row.team_achieved_sum = row.team2_achieved;
      row.effective_total_target = getWorkingTargetAmount(row);
      row.watch_total_target = getWatchTargetAmount(row);
    });
    return normalizedRows;
  }

  function applyWorkingRollupsToSnapshot(rows) {
    if (!latestSnapshot) return;
    const rowByMobile = new Map((rows || []).map(row => [cleanMob10(row.member_mobile), row]));
    latestSnapshot.direct_children = (latestSnapshot.direct_children || []).map(child =>
      normalizeWorkingRollup(Object.assign({}, child, rowByMobile.get(cleanMob10(child.member_mobile)) || {}))
    );
    // Server snapshot totals come from Postgres across ALL downline rows (even 1L+).
    // Never overwrite server-authoritative self_target totals with a partial client subset!
    const totalDown = Number(latestSnapshot.total_downline_count) || 0;
    const isPartialSubset = Boolean(latestSnapshot.server_authoritative)
      || (totalDown > (rows || []).length)
      || ((rows || []).length >= 500 && !allDescendantsCompleteLoaded);
    if (isPartialSubset && latestSnapshot.self_target && latestSnapshot.self_target.member_mobile) {
      latestSnapshot.self_target = normalizeWorkingRollup(latestSnapshot.self_target);
      return;
    }
    const rootMobile = getUserMobile();
    const directChildren = (rows || []).filter(row => cleanMob10(row.upline_mobile) === rootMobile);
    if (directChildren.length === 0) return;
    const team1 = directChildren.filter(child => child.team_side !== 'team_2');
    const team2 = directChildren.filter(child => child.team_side === 'team_2');
    const selfTarget = normalizeWorkingRollup(latestSnapshot.self_target);
    selfTarget.team1_target = team1.reduce((sum, child) => sum + (Number(child._subtree_target) || 0), 0);
    selfTarget.team2_target = team2.reduce((sum, child) => sum + (Number(child._subtree_target) || 0), 0);
    selfTarget.team2_watch_target = team2.reduce((sum, child) => sum + (Number(child._subtree_watch_target) || 0), 0);
    selfTarget.team1_achieved = team1.reduce((sum, child) => sum + (Number(child._subtree_achievement) || 0), 0);
    selfTarget.team2_achieved = team2.reduce((sum, child) => sum + (Number(child._subtree_achievement) || 0), 0);
    selfTarget.downline_target_sum = selfTarget.team2_target;
    selfTarget.team_achieved_sum = selfTarget.team2_achieved;
    selfTarget.effective_total_target = getWorkingTargetAmount(selfTarget);
    selfTarget.watch_total_target = getWatchTargetAmount(selfTarget);
    latestSnapshot.self_target = selfTarget;
  }

  let allDescendantsCompleteLoaded = false;

  function normalizeLoadedChildren(rows) {
    return (Array.isArray(rows) ? rows : []).map(row =>
      normalizeWorkingRollup(Object.assign({}, row, allDescendantsTargetsMap.get(cleanMob10(row.member_mobile)) || {}))
    );
  }

  // 5-Color Node Status Helper (Red / Orange / Blue / Green / Black) + Mini SVG Watch Ring
  function getNodeStatusMeta(n) {
    const target = getWorkingTargetAmount(n);
    const proposed = Number(n?.assigned_by_upline_target) || 0;
    const achieved = getWorkingAchievementAmount(n);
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
    if (wasOpen) {
      acOpenStrips.delete(stripKey);
    } else {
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
        if (openNow && k === 'retail' && window.AarogyamETailer && typeof window.AarogyamETailer.renderGrowthProjection === 'function') {
          try { window.AarogyamETailer.renderGrowthProjection(); } catch (_) { }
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
    return `AI_NET_SNAP_watch_targets_v2_${mob}_${cycleKey}`;
  }

  function getDescendantsCacheKey(mob, cycleKey) {
    return `AI_NET_DESCENDANTS_v3_${mob}_${cycleKey}`;
  }

  function invalidateSnapshotCache(mob) {
    const m = mob || getUserMobile();
    const c = getActiveCycleMeta().cycleKey;
    try {
      sessionStorage.removeItem(getSnapshotCacheKey(m, c));
      sessionStorage.removeItem(getDescendantsCacheKey(m, c));
    } catch (_) { }
    snapshotCacheRevision++;
    snapshotLoadPromise = null;
    descendantsCacheRevision++;
    descendantsLoadPromise = null;
    treeCacheByParent.clear();
    allDescendantsCache = null;
    allDescendantsCompleteLoaded = false;
    allDescendantsTargetCycle = '';
    allDescendantsTargetsMap = new Map();
    autoExpandedCycles.clear();
  }

  async function fetchAllDescendantsWithTargets(forceCloud) {
    if (descendantsLoadPromise) return descendantsLoadPromise;
    const meta = getActiveCycleMeta();
    if (!forceCloud && allDescendantsTargetCycle === meta.cycleKey && Array.isArray(allDescendantsCache)) {
      const mergedRows = recalculateWorkingNetworkRollups(allDescendantsCache.map(row =>
        normalizeWorkingRollup(Object.assign({}, row, allDescendantsTargetsMap.get(row.member_mobile) || {}))
      ));
      allDescendantsCache = mergedRows;
      allDescendantsTargetsMap = new Map(mergedRows.map(row => [row.member_mobile, row]));
      applyWorkingRollupsToSnapshot(mergedRows);
      return mergedRows;
    }

    const mob = getUserMobile();
    const cacheKey = getDescendantsCacheKey(mob, meta.cycleKey);
    if (!forceCloud) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
        if (cached && cached._ts && Date.now() - cached._ts < DESCENDANTS_TTL_MS && Array.isArray(cached.rows)) {
          const mergedRows = recalculateWorkingNetworkRollups(cached.rows.map(normalizeWorkingRollup));
          allDescendantsCache = mergedRows;
          allDescendantsTargetCycle = meta.cycleKey;
          allDescendantsTargetsMap = new Map(mergedRows.map(row => [row.member_mobile, row]));
          applyWorkingRollupsToSnapshot(mergedRows);
          return mergedRows;
        }
      } catch (_) { }
    }

    const cacheRevision = descendantsCacheRevision;
    const loadPromise = (async () => {
      try {
        const rows = await fetchAllDescendantsLightweight(Boolean(forceCloud));
        if (rows.length === 0) return [];

        const members = rows.map(row => row.member_mobile).filter(Boolean);
        const batches = [];
        for (let i = 0; i < members.length; i += 250) batches.push(members.slice(i, i + 250));
        const targetFields = 'member_mobile,self_target,consumer_target,assigned_by_upline_target,self_achieved,consumer_achieved,power_carry_forward,is_frozen';
        const targetResults = await Promise.all(batches.map(async chunk => {
          const inList = encodeURIComponent('(' + chunk.join(',') + ')');
          const targetUrl = `${SUPABASE_URL}/rest/v1/team_cycle_targets?cycle_key=eq.${encodeURIComponent(meta.cycleKey)}&member_mobile=in.${inList}`;
          const response = await fetch(`${targetUrl}&select=${targetFields}`, {
            headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
          });
          if (!response.ok) throw new Error(`Team target lookup failed (${response.status})`);
          const result = await response.json();
          return Array.isArray(result) ? result : [];
        }));
        const targetMap = new Map();
        targetResults.flat().forEach(target => targetMap.set(target.member_mobile, normalizeWorkingRollup(target)));
        const mergedRows = recalculateWorkingNetworkRollups(rows.map(row =>
          normalizeWorkingRollup(Object.assign({}, row, targetMap.get(row.member_mobile) || {}))
        ));
        if (cacheRevision === descendantsCacheRevision) {
          allDescendantsCache = mergedRows;
          allDescendantsTargetCycle = meta.cycleKey;
          allDescendantsTargetsMap = new Map(mergedRows.map(row => [row.member_mobile, row]));
          applyWorkingRollupsToSnapshot(mergedRows);
          try { sessionStorage.setItem(cacheKey, JSON.stringify({ _ts: Date.now(), rows: mergedRows })); } catch (_) { }
        }
        return mergedRows;
      } catch (err) {
        console.warn('fetchAllDescendantsWithTargets failed:', err);
        throw err;
      }
    })();
    descendantsLoadPromise = loadPromise;
    try {
      return await loadPromise;
    } finally {
      if (descendantsLoadPromise === loadPromise) descendantsLoadPromise = null;
    }
  }

  async function searchDownlineMembersServer(opts) {
    const o = opts || {};
    const myMob = getUserMobile();
    if (myMob.length !== 10) return { ok: true, total_count: 0, pending_count: 0, rows: [] };
    const meta = getActiveCycleMeta();
    const query = String(o.query || '').trim();
    const rootSide = String(o.rootSide || 'all');
    const scope = String(o.scope || 'all');
    const offset = Math.max(0, Number(o.offset) || 0);
    const limit = Math.min(50, Math.max(1, Number(o.limit) || 25));
    const cacheKey = `AI_NET_SRCH_${myMob}_${meta.cycleKey}_${rootSide}_${scope}_${offset}_${limit}_${query.toLowerCase()}`;
    if (!o.forceCloud) {
      try {
        const hit = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
        if (hit && hit._ts && (Date.now() - hit._ts < SNAPSHOT_TTL_MS)) return hit.data;
      } catch (_) { }
    }
    try {
      const res = await callRpc('fn_search_downline_members', {
        p_viewer_mobile: myMob,
        p_cycle_key: meta.cycleKey,
        p_query: query,
        p_root_side: rootSide,
        p_scope: scope,
        p_offset: offset,
        p_limit: limit
      });
      if (res && res.ok && Array.isArray(res.rows)) {
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ _ts: Date.now(), data: res })); } catch (_) { }
        return res;
      }
    } catch (_) { }
    return null;
  }

  async function fetchAllDescendantsLightweight(forceCloud) {
    const myMob = getUserMobile();
    if (myMob.length !== 10) return [];
    if (!forceCloud && Array.isArray(allDescendantsCache)) return allDescendantsCache;
    try {
      const filterObj = encodeURIComponent(JSON.stringify([{ mobile: myMob }]));
      const selectCols = 'member_mobile,member_name,member_share_id,company_distributor_id,upline_mobile,gen1_sponsor_mobile,team_side,team_category,is_cabinet,is_generation,node_status,previous_total_income,created_at';
      const pageSize = 500;
      const maxClientPages = 20; // Safe up to 10,000 paged fallback rows; 1L+ teams should use Migration 27 fn_search_downline_members RPC
      const rows = [];
      let reachedEnd = false;
      for (let page = 0; page < maxClientPages; page++) {
        const offset = page * pageSize;
        const r = await fetch(`${SUPABASE_URL}/rest/v1/team_network_nodes?upline_chain=cs.${filterObj}&select=${selectCols}&order=created_at.asc,member_mobile.asc&limit=${pageSize}&offset=${offset}`, {
          headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
        });
        if (!r.ok) break;
        const batch = await r.json();
        if (!Array.isArray(batch) || batch.length === 0) {
          reachedEnd = true;
          break;
        }
        rows.push(...batch);
        if (batch.length < pageSize) {
          reachedEnd = true;
          break;
        }
      }
      allDescendantsCompleteLoaded = reachedEnd;
      const childrenByUpline = new Map();
      (Array.isArray(rows) ? rows : []).forEach(row => {
        const upline = cleanMob10(row.upline_mobile);
        if (!childrenByUpline.has(upline)) childrenByUpline.set(upline, []);
        childrenByUpline.get(upline).push(row);
      });
      const enriched = [];
      const visited = new Set([myMob]);
      const queue = [{ mobile: myMob, depth: 0, rootSide: '', uplineChain: [] }];
      while (queue.length > 0) {
        const parent = queue.shift();
        const children = childrenByUpline.get(parent.mobile) || [];
        children.forEach(row => {
          const mobile = cleanMob10(row.member_mobile);
          if (!mobile || visited.has(mobile)) return;
          visited.add(mobile);
          const rootSide = parent.depth === 0 ? row.team_side : parent.rootSide;
          const uplineChain = [{ mobile: parent.mobile, side: row.team_side }].concat(parent.uplineChain);
          enriched.push(Object.assign({}, row, {
            _depth: parent.depth + 1,
            _root_side: rootSide || 'team_1',
            upline_chain: uplineChain
          }));
          queue.push({ mobile, depth: parent.depth + 1, rootSide: rootSide || 'team_1', uplineChain });
        });
      }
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
    const rawList = getDiaryEntriesLocal();
    // Deduplicate all entries matching this 10-digit mobile into one unified canonical record
    const matches = [];
    const others = [];
    rawList.forEach(x => {
      if (cleanMob10(x && x.mobile) === m) matches.push(x);
      else others.push(x);
    });
    const mergedLogs = [];
    const seenTs = new Set();
    const pushLogs = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach(l => {
        if (!l) return;
        const k = `${l.timestamp || ''}|${l.remark || ''}`;
        if (!seenTs.has(k)) {
          seenTs.add(k);
          mergedLogs.push(l);
        }
      });
    };
    pushLogs(entryObj.activity_log);
    matches.forEach(x => pushLogs(x.activity_log));
    mergedLogs.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

    const base = matches[0] || {
      id: 'net_' + m,
      created_at: new Date().toISOString(),
      followup_done: false
    };
    const merged = Object.assign({}, base, entryObj, {
      mobile: m,
      activity_log: mergedLogs
    });
    const finalList = [merged, ...others];
    localStorage.setItem(getDiaryKey(), JSON.stringify(finalList));
    try {
      const mob = getUserMobile();
      if (mob) localStorage.setItem('AI_CLOUD_DIRTY_' + mob, '1');
    } catch (_) { }
    try {
      if (window.AarogyamETailer && typeof window.AarogyamETailer.syncDiaryToVaultAsync === 'function') {
        window.AarogyamETailer.syncDiaryToVaultAsync(finalList);
      }
      if (window.AarogyamETailer && typeof window.AarogyamETailer.renderEntryPageContactList === 'function') {
        window.AarogyamETailer.renderEntryPageContactList(1);
      }
      if (window.AarogyamETailer && typeof window.AarogyamETailer.renderDiaryFollowups === 'function') {
        window.AarogyamETailer.renderDiaryFollowups();
      }
      if (window.AarogyamETailer && typeof window.AarogyamETailer.renderTodoPlanner === 'function') {
        window.AarogyamETailer.renderTodoPlanner();
      }
    } catch (_) { }
  }

  function ensureUniversalTreeStyles() {
    if (document.getElementById('tnUniversalTreeCss')) return;
    const s = document.createElement('style');
    s.id = 'tnUniversalTreeCss';
    s.textContent = `
      .tn-pyramid-wrap { width: 100%; max-width: 100%; box-sizing: border-box; overflow-x: hidden; overflow-y: visible; font-family: 'Inter', system-ui, -apple-system, sans-serif; padding: 2px 0 6px 0; }
      .tn-l0-box { width: calc((100% - 12px) / 4); min-width: 78px; max-width: 145px; margin: 0 auto; box-sizing: border-box; }
      .tn-l1-mid-box { width: calc((100% - 4px) / 2); min-width: 78px; max-width: 145px; margin: 0 auto; box-sizing: border-box; }
      .tn-l1-grid { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 4px !important; margin-bottom: 4px; width: 100%; box-sizing: border-box; }
      .tn-GrandGrid, .tn-grand-grid { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 4px !important; margin-top: 1px; width: 100%; box-sizing: border-box; }
      .tn-l1-col, .tn-grand-card { min-width: 0; width: 100%; max-width: 100%; box-sizing: border-box; overflow: hidden; }
      .tn-ring-svg { width: 34px; height: 34px; flex-shrink: 0; display: block; margin: 0 auto; }
      .tn-conn-dot { width: 11px; height: 11px; line-height: 9px; font-size: 9px; font-weight: 800; color: #334155; background: #e2e8f0; border: 1px solid #94a3b8; border-radius: 2px; text-align: center; margin: -2px auto 0 auto; position: relative; z-index: 2; }
      @media (min-width: 640px) {
        .tn-l0-box, .tn-l1-mid-box { max-width: 155px; }
        .tn-l1-grid { gap: 10px !important; }
        .tn-grand-grid { gap: 8px !important; }
        .tn-ring-svg { width: 40px; height: 40px; }
      }
      .tn-wheel-wrap { position: relative; width: min(90vw, 370px); height: min(90vw, 370px); margin: 0 auto; border-radius: 50%; background: transparent; font-family: 'Inter', system-ui, -apple-system, sans-serif; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
      .tn-wheel-center { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: clamp(118px, 34vw, 150px); text-align: center; z-index: 3; background: rgba(15,23,42,0.90); border-radius: 14px; padding: 8px 6px; }
      .tn-wheel-bubble { position: absolute; width: clamp(84px, 25vw, 108px); height: clamp(84px, 25vw, 108px); border-radius: 50%; border: none; color: #ffffff; font-weight: 800; font-size: clamp(0.76rem, 2.3vw, 0.90rem); line-height: 1.18; display: flex; align-items: center; justify-content: center; text-align: center; cursor: pointer; padding: 6px; transition: transform .15s ease; z-index: 2; font-family: 'Inter', system-ui, -apple-system, sans-serif; -webkit-font-smoothing: antialiased; text-shadow: none; box-shadow: none; }
      .tn-wheel-bubble:active { transform: scale(0.95); }
      .tn-wb-1 { top: 2%; left: 10%; background: #2563eb; }
      .tn-wb-2 { top: 2%; right: 10%; background: #7c3aed; }
      .tn-wb-3 { top: 36%; left: 0%; background: #d97706; }
      .tn-wb-4 { top: 36%; right: 0%; background: #eab308; color: #0f172a !important; }
      .tn-wb-5 { bottom: 2%; left: 10%; background: #16a34a; }
      .tn-wb-6 { bottom: 2%; right: 10%; background: #dc2626; }
    `;
    document.head.appendChild(s);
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
      const activeCss = 'padding:11px 10px;border-radius:10px;font-weight:800;font-size:0.95rem;cursor:pointer;background:rgba(255,255,255,0.95);color:#0f172a;border:1.5px solid #0284c7;letter-spacing:0.2px;box-shadow:0 2px 8px rgba(2,132,199,0.18);';
      const idleCss = 'padding:11px 10px;border-radius:10px;font-weight:800;font-size:0.95rem;cursor:pointer;background:rgba(255,255,255,0.22);color:#0f172a;border:1px solid rgba(15,23,42,0.14);letter-spacing:0.2px;backdrop-filter:blur(8px);';
      btnSurvey.style.cssText = currentEntryTab === 'survey' ? activeCss : idleCss;
      btnTeam.style.cssText = currentEntryTab === 'team' ? activeCss : idleCss;
    }
    if (wrapSurvey) wrapSurvey.style.display = currentEntryTab === 'survey' ? 'block' : 'none';
    if (wrapTeam) wrapTeam.style.display = currentEntryTab === 'team' ? 'block' : 'none';

    if (currentEntryTab === 'team') {
      renderEntryTabBinaryTree();
    }
  }

  async function renderEntryTabBinaryTree(forceCloud) {
    ensureUniversalTreeStyles();
    const mount = document.getElementById('tnEntryTreeMount');
    if (!mount) return;
    if (!latestSnapshot || forceCloud) {
      try { await fetchMyRadarSnapshot(Boolean(forceCloud)); } catch (_) { }
    }
    if (!latestSnapshot) {
      mount.innerHTML = `<div style="text-align:center;padding:18px;color:#475569;font-weight:800;font-size:0.84rem;">📱 लॉगिन या प्रोफ़ाइल सिंक के बाद आपका Binary Tree यहाँ दिखेगा।</div>`;
      return;
    }
    const activeChildren = getActiveFocusChildren(latestSnapshot.direct_children);
    renderNetsurfBinaryTreeView(mount, activeChildren);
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
    ensureUniversalTreeStyles();
    if (document.getElementById('tnEntryTreeMount')) {
      renderEntryTabBinaryTree(false);
    }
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

      // 3 & 4 & 5: Carry over any existing Survey/Diary target & remarks seamlessly (Zero target loss, zero double-count!)
      const promotedInfo = await transferDiaryTargetOnNetworkJoin({
        mobile,
        name: prof?.full_name || name,
        place,
        cid: memberNetsurfId,
        shareId: prof?.share_id || '',
        teamSide,
        teamCategory,
        formTarget: initTarget
      });
      markSurveyPromotedInCloud(mobile, myMob, memberNetsurfId).catch(() => { });
      if (promotedInfo && promotedInfo.transferredOldTarget > 0) {
        toast(`✅ ${prof?.full_name || name} का पुराना ₹${promotedInfo.transferredOldTarget.toLocaleString('hi-IN')} Survey टारगेट Team में ट्रांसफर हो गया!`, 'success');
      }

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

    if (snapshotLoadPromise) return snapshotLoadPromise;
    const cacheRevision = snapshotCacheRevision;
    const loadPromise = (async () => {
      const data = await callRpc('fn_get_radar_tree_snapshot', {
        p_member_mobile: mob,
        p_cycle_key: meta.cycleKey
      });
      const snapshot = data || { self_node: {}, self_target: {}, direct_children: [], g1_members: [] };
      if (cacheRevision === snapshotCacheRevision) {
        latestSnapshot = snapshot;
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ _ts: Date.now(), data: snapshot }));
        } catch (_) { }
      }
      return snapshot;
    })();
    snapshotLoadPromise = loadPromise;
    try {
      return await loadPromise;
    } finally {
      if (snapshotLoadPromise === loadPromise) snapshotLoadPromise = null;
    }
  }

  function ensureDiaryPromotesJoinedNetworkMembers() {
    try {
      const mob = getUserMobile();
      if (mob.length !== 10) return false;
      const netMobs = new Set(getAllLoadedNetworkNodes().map(n => cleanMob10(n.member_mobile)).filter(m => m.length === 10));
      if (netMobs.size === 0) return false;
      const key = 'AAROGYAM_SMART_DIARY_ENTRIES_' + mob;
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(list) || list.length === 0) return false;
      let changed = false;
      const byMob = new Map();
      const updated = [];
      list.forEach(e => {
        if (!e) return;
        const em = cleanMob10(e.mobile);
        if (em.length === 10 && netMobs.has(em)) {
          if (byMob.has(em)) {
            // Merge duplicate rows of the same joined member into one unified log timeline!
            changed = true;
            const prev = byMob.get(em);
            const logs = [...(Array.isArray(prev.activity_log) ? prev.activity_log : []), ...(Array.isArray(e.activity_log) ? e.activity_log : [])];
            const uniq = [], seen = new Set();
            logs.forEach(l => {
              const k = `${l?.timestamp || ''}|${l?.remark || ''}`;
              if (l && !seen.has(k)) { seen.add(k); uniq.push(l); }
            });
            uniq.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
            prev.activity_log = uniq;
            if (!prev.next_followup_date && e.next_followup_date) prev.next_followup_date = e.next_followup_date;
            return;
          }
          const copy = Object.assign({}, e);
          if (!copy.is_network_member || !copy.is_side_diary || copy.type !== 'team' || !copy.promoted_to_team) {
            changed = true;
            Object.assign(copy, { type: 'team', is_network_member: true, is_side_diary: true, promoted_to_team: true });
          }
          byMob.set(em, copy);
          updated.push(copy);
        } else {
          updated.push(e);
        }
      });
      if (changed) {
        localStorage.setItem(key, JSON.stringify(updated));
      }
      return changed;
    } catch (_) {
      return false;
    }
  }

  const MASTER_ADMIN_MOBILES = new Set(['7974422572', '7049294111']);

  async function transferDiaryTargetOnNetworkJoin({ mobile, name, place, cid, shareId, teamSide, teamCategory, formTarget }) {
    const cleanM = cleanMob10(mobile);
    const myMob = getUserMobile();
    const meta = getActiveCycleMeta();
    const prevDiary = getDiaryEntriesLocal().find(d => cleanMob10(d && d.mobile) === cleanM && !d.is_side_diary && !d.cross_line_locked);
    const oldTarget = Number(prevDiary?.target_amount) || 0;
    const oldAch = Number(prevDiary?.achieved_amount) || 0;
    const finalTarget = Math.max(Number(formTarget) || 0, oldTarget);

    if (finalTarget > 0 || oldAch > 0) {
      const payload = {
        p_cycle_key: meta.cycleKey,
        p_member_mobile: cleanM,
        p_actor_mobile: myMob,
        p_actor_role: oldTarget > 0 ? (MASTER_ADMIN_MOBILES.has(myMob) ? 'admin' : 'upline_confirm') : 'upline',
        p_assigned_by_upline_target: finalTarget,
        p_start_date: meta.startDate || null,
        p_end_date: meta.endDate || null
      };
      if (oldTarget > 0) payload.p_self_target = finalTarget;
      if (oldAch > 0) payload.p_self_achieved = oldAch;
      await callRpc('fn_upsert_cycle_target_and_rollup', payload).catch(() => null);
    }

    upsertDiaryEntryLocal({
      name: name || prevDiary?.name || cleanM,
      mobile: cleanM,
      place: place || prevDiary?.place || 'स्थानीय',
      type: 'team',
      team_status: 'joined',
      aarogyam_id: shareId || prevDiary?.aarogyam_id || '',
      netsurf_id: cid || prevDiary?.netsurf_id || '',
      custom_filter: 'company',
      team_side: teamSide || 'team_1',
      team_category: teamCategory || 'normal',
      is_network_member: true,
      is_side_diary: true,
      promoted_to_team: true,
      cross_line_locked: false,
      is_survey_promoted: true,
      target_amount: finalTarget,
      achieved_amount: oldAch,
      need: 'डायरेक्ट बिज़नेस प्लान'
    });

    // If member came with an old Survey target/achievement, decrement Upline's Consumer Retail so it shifts 100% into Team!
    if (oldTarget > 0 || oldAch > 0) {
      await syncOwnTargetToCloud({}, false, { fromSurveyRemark: true }).catch(() => null);
    }
    return { transferredOldTarget: oldTarget, transferredOldAch: oldAch, finalTarget };
  }

  async function checkDiaryContactsNetworkLockStatus(forceCloud) {
    try {
      const myMob = getUserMobile();
      if (myMob.length !== 10) return false;
      const cacheKey = 'AI_NET_CROSSCHECK_' + myMob;
      if (!forceCloud) {
        try {
          const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
          if (cached && cached._ts && (Date.now() - cached._ts) < 300000 && Array.isArray(cached.rows)) {
            return applyCrossLineLockRowsToDiary(cached.rows);
          }
        } catch (_) { }
      }
      const list = getDiaryEntriesLocal();
      const mobiles = Array.from(new Set(list.map(e => cleanMob10(e && e.mobile)).filter(m => m.length === 10))).slice(0, 200);
      if (mobiles.length === 0) return false;
      const rows = await callRpc('fn_check_contacts_network_status', {
        p_mobiles: mobiles,
        p_viewer_mobile: myMob
      }).catch(() => []);
      if (Array.isArray(rows)) {
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ _ts: Date.now(), rows })); } catch (_) { }
        return applyCrossLineLockRowsToDiary(rows);
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  function applyCrossLineLockRowsToDiary(rows) {
    if (!Array.isArray(rows) || rows.length === 0) return false;
    const byMob = new Map();
    rows.forEach(r => {
      const m = cleanMob10(r && r.member_mobile);
      if (m.length === 10) byMob.set(m, r);
    });
    if (byMob.size === 0) return false;
    const list = getDiaryEntriesLocal();
    let changed = false;
    const nextList = list.map(e => {
      if (!e) return e;
      const m = cleanMob10(e.mobile);
      const hit = byMob.get(m);
      if (!hit) return e;
      if (hit.is_in_viewer_downline) {
        if (!e.is_network_member || !e.is_side_diary || e.cross_line_locked || e.type !== 'team') {
          changed = true;
          return Object.assign({}, e, {
            type: 'team',
            is_network_member: true,
            is_side_diary: true,
            promoted_to_team: true,
            cross_line_locked: false,
            netsurf_id: hit.company_distributor_id || e.netsurf_id || ''
          });
        }
      } else {
        // Already joined in ANOTHER (Cross-Line) leader's team! Keep strictly as Private Side Diary follow-up & block target hijacking
        const upName = hit.upline_name || hit.upline_mobile || '';
        const upCid = hit.upline_netsurf_id || '';
        if (!e.is_side_diary || !e.cross_line_locked || e.locked_upline_name !== upName) {
          changed = true;
          return Object.assign({}, e, {
            is_side_diary: true,
            is_network_member: false,
            cross_line_locked: true,
            locked_upline_name: upName,
            locked_upline_cid: upCid,
            network_cid: hit.company_distributor_id || ''
          });
        }
      }
      return e;
    });
    if (changed) {
      localStorage.setItem(getDiaryKey(), JSON.stringify(nextList));
    }
    return changed;
  }

  async function refreshCloudRadarUI(forceCloud) {
    ensureUniversalTreeStyles();
    try {
      const meta = getActiveCycleMeta();
      const snap = await fetchMyRadarSnapshot(Boolean(forceCloud));
      if (!snap) return;
      const parentsToSync = focusBreadcrumb.length > 0
        ? focusBreadcrumb.map(b => cleanMob10(b.mobile)).filter(m => m.length === 10)
        : [];
      const renderSnapshot = () => {
        renderTeamRadarSummaryAndTables(snap);
        if (document.getElementById('tnEntryTreeMount')) {
          renderNetsurfBinaryTreeView(document.getElementById('tnEntryTreeMount'), getActiveFocusChildren(snap.direct_children));
        }
        if (window.AarogyamETailer && typeof window.AarogyamETailer.renderGrowthProjection === 'function') {
          window.AarogyamETailer.renderGrowthProjection(Boolean(forceCloud));
        }
        if (window.AarogyamETailer && typeof window.AarogyamETailer.renderAllocatedTargetsList === 'function') {
          window.AarogyamETailer.renderAllocatedTargetsList();
        }
      };
      renderSnapshot();

      const hydratePromise = Promise.all([
        // Only fetch full downline eagerly if total team is small or explicitly forced, else keep Zero-Egress Lazy!
        (forceCloud || Number(snap.total_downline_count || 0) <= 500)
          ? fetchAllDescendantsWithTargets(Boolean(forceCloud))
          : Promise.resolve([]),
        ...parentsToSync.map(async pm => {
          const kids = await callRpc('fn_get_downline_children', {
            p_parent_mobile: pm,
            p_cycle_key: meta.cycleKey
          }).catch(() => []);
          treeCacheByParent.set(pm, normalizeLoadedChildren(kids));
        })
      ]).then(() => {
        ensureDiaryPromotesJoinedNetworkMembers();
        renderSnapshot();
        return checkDiaryContactsNetworkLockStatus(Boolean(forceCloud)).catch(() => false);
      });
      if (forceCloud) {
        await hydratePromise;
        toast('🔄 लाइव टीम नेटवर्क व टारगेट डेटा सिंक हो गया!', 'success');
      } else {
        hydratePromise.catch(err => console.warn('Background team hydration notice:', err));
      }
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

  async function syncMemberRemarkToCloud(memberMobile, targetAmt, achievedAmt, startDate, endDate, confirmRealFlag = true, extraOpts = null) {
    const cleanM = cleanMob10(memberMobile);
    const myMob = getUserMobile();
    if (cleanM.length !== 10 || myMob.length !== 10) return null;
    const meta = getActiveCycleMeta();
    // Separate Team Target (self + team2_target) from Retail (consumer_target): Retail rolls UP to uplines/G1, NEVER leaks into member's Team!
    const m = findMemberInLoadedState(cleanM);
    const dlTarget = Number(m?.team2_target) || 0;
    const nextConsTarget = (extraOpts && extraOpts.retailTarget !== undefined && extraOpts.retailTarget !== null)
      ? Math.max(0, Number(extraOpts.retailTarget) || 0)
      : (Number(m?.consumer_target) || 0);
    const dlAch = Number(m?.team2_achieved) || 0;
    const nextConsAch = (extraOpts && extraOpts.retailAchieved !== undefined && extraOpts.retailAchieved !== null)
      ? Math.max(0, Number(extraOpts.retailAchieved) || 0)
      : (Number(m?.consumer_achieved) || 0);
    const hasPowerOverride = Boolean(extraOpts && extraOpts.powerAmount !== undefined && extraOpts.powerAmount !== null);
    const nextPowerCF = hasPowerOverride ? Math.max(0, Number(extraOpts.powerAmount) || 0) : null;

    const wantTarget = Number(targetAmt) >= 0 ? Number(targetAmt) : null;
    const wantAch = Number(achievedAmt) >= 0 ? Number(achievedAmt) : null;
    const pureSelfTarget = wantTarget !== null ? Math.max(0, wantTarget - dlTarget) : null;
    const pureSelfAch = wantAch !== null ? Math.max(0, wantAch - dlAch) : null;
    const assignedTotal = wantTarget !== null ? (pureSelfTarget + dlTarget + nextConsTarget) : null;

    try {
      const payload = {
        p_cycle_key: meta.cycleKey,
        p_member_mobile: cleanM,
        p_actor_mobile: myMob,
        p_actor_role: confirmRealFlag ? (MASTER_ADMIN_MOBILES.has(myMob) ? 'admin' : 'upline_confirm') : 'upline',
        p_assigned_by_upline_target: assignedTotal,
        p_self_achieved: pureSelfAch,
        p_start_date: startDate || meta.startDate || null,
        p_end_date: endDate || meta.endDate || null
      };
      if (extraOpts && extraOpts.retailTarget !== undefined && extraOpts.retailTarget !== null) {
        payload.p_consumer_target = nextConsTarget;
      }
      if (extraOpts && extraOpts.retailAchieved !== undefined && extraOpts.retailAchieved !== null) {
        payload.p_consumer_achieved = nextConsAch;
      }
      if (hasPowerOverride) {
        payload.p_power_carry_forward = nextPowerCF;
      }
      if (confirmRealFlag && pureSelfTarget !== null) {
        payload.p_self_target = pureSelfTarget;
      }
      const res = await callRpc('fn_upsert_cycle_target_and_rollup', payload);
      if (res && res.ok === false) {
        toast('🔒 ' + (res.message || 'टारगेट फ़्रीज़ है!'), 'warning');
      } else {
        invalidateSnapshotCache(myMob);
        await refreshCloudRadarUI(true);
      }
      return res;
    } catch (_) { return null; }
  }

  // Called by smart-etailer-engine.js after Radar renders OR when user saves Radar target modal / survey remark
  async function syncOwnTargetToCloud(radarObj, confirmFreeze, opts) {
    const mob = getUserMobile();
    if (mob.length !== 10) return { ok: false, message: 'मोबाइल लॉगिन नहीं है' };
    const meta = getActiveCycleMeta();
    const netMobSet = new Set(getAllLoadedNetworkNodes().map(n => cleanMob10(n.member_mobile)).filter(m => m.length === 10));
    const entries = getDiaryEntriesLocal().filter(e => {
      if (!e || e.is_side_diary || e.is_network_member || e.type === 'team') return false;
      const em = cleanMob10(e.mobile);
      if (em.length === 10 && netMobSet.has(em)) return false; // Never double-count promoted Team members in Consumer!
      return true;
    });
    const consumerAllocated = entries.reduce((acc, e) => acc + (Number(e.target_amount) || 0), 0);
    const consumerAchievedAllocated = entries.reduce((acc, e) => acc + (Number(e.achieved_amount) || 0), 0);
    const manualRetailTarget = Number(radarObj?.retailTarget) || 0;
    const manualRetailAchieved = Number(radarObj?.retailAchieved) || 0;
    const finalConsumerTarget = Math.max(manualRetailTarget, consumerAllocated);
    const finalConsumerAchieved = Math.max(manualRetailAchieved, consumerAchievedAllocated);

    // Prevent double-counting & keep Watch Weaker/Working-only: subtract ONLY Team 2 (Working/Weaker) + consumer (NEVER Team 1 Power!)
    const snap = latestSnapshot || await fetchMyRadarSnapshot(false).catch(() => null);
    const workingDownlineSum = Number(snap?.self_target?.team2_watch_target)
      || Number(snap?.self_target?.team2_target)
      || 0;
    const isSurveyOnlySync = Boolean(opts && opts.fromSurveyRemark);
    const totalWanted = Number(radarObj?.salesTarget) || 0;
    const pureSelfTarget = Math.max(0, totalWanted - workingDownlineSum - finalConsumerTarget);

    let calcState = null;
    try {
      calcState = JSON.parse(localStorage.getItem('SMART_ETAILER_INCOME_CALC_' + mob) || 'null');
    } catch (_) { }

    const payload = {
      p_cycle_key: meta.cycleKey,
      p_member_mobile: mob,
      p_actor_mobile: mob,
      p_actor_role: 'user',
      p_consumer_target: finalConsumerTarget,
      p_consumer_achieved: finalConsumerAchieved,
      p_weekly_retail_json: calcState ? { weeksCount: calcState.weeksCount || 1, weeks: calcState.weeks || [0, 0, 0, 0] } : null,
      p_confirm_freeze: Boolean(confirmFreeze),
      p_start_date: radarObj?.startDate || meta.startDate || null,
      p_end_date: radarObj?.endDate || meta.endDate || null
    };
    if (!isSurveyOnlySync) {
      payload.p_self_target = pureSelfTarget;
      payload.p_self_achieved = Number(radarObj?.salesAchieved) || 0;
    }

    const res = await callRpc('fn_upsert_cycle_target_and_rollup', payload);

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
    const t2RealTarget = Number(st.team2_target) || 0;
    const t2Target = Number(st.team2_watch_target) || t2RealTarget;
    const t2Ach = Number(st.team2_achieved) || 0;
    const t1ProposedGap = children.filter(c => c.team_side !== 'team_2').reduce((s, c) => s + Math.max(0, (Number(c.assigned_by_upline_target) || 0) - getWorkingTargetAmount(c)), 0);
    const t2ProposedGap = Math.max(0, t2Target - t2RealTarget);
    const totalTeamTarget = t2Target;
    const totalTeamAch = t2Ach;
    const powerCF = Number(st.power_carry_forward) || 0;
    const g1Target = Number(st.gen1_business_target) || 0;
    const g1Ach = Number(st.gen1_business_achieved) || 0;
    const genTeamTarget = Number(st.gen_team_target) || 0;
    const genTeamAch = Number(st.gen_team_achieved) || 0;
    const isFrozen = Boolean(st.is_frozen);
    const assignedByUpline = Number(st.assigned_by_upline_target) || 0;
    const realCommitted = getWorkingTargetAmount(st);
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
    if (subTree) subTree.textContent = `Team Tree • FY (Q1–Q4)`;
    if (subRep) subRep.textContent = `T1: ₹${t1Target.toLocaleString('hi-IN')} • T2: ₹${t2Target.toLocaleString('hi-IN')}`;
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
      <div id="tnTeamTreeSection" style="background:#ffffff;border:2px solid #0f172a;border-radius:12px;padding:10px;">
        <div style="display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <button type="button" onclick="window.AarogyamTeamNetwork.downloadTeamExcelWorkbook()" style="background:#0f172a;color:#fff;border:none;padding:6px 10px;border-radius:8px;font-weight:900;font-size:0.74rem;cursor:pointer;">📥 Download</button>
          <button type="button" onclick="window.AarogyamTeamNetwork.toggleAcQueuePanel()" style="background:${acQueueOpen ? '#6d28d9' : '#16a34a'};color:#fff;border:none;padding:6px 11px;border-radius:8px;font-weight:900;font-size:0.74rem;cursor:pointer;">⚡ रिमाइंडर भेजें</button>
          <button type="button" onclick="window.location.href='/pages/myteam-followup.html'" style="background:#1e293b;color:#fff;border:none;padding:6px 10px;border-radius:8px;font-weight:900;font-size:0.74rem;cursor:pointer;">📢 Followup</button>
        </div>
        <div id="acQueueReminderMount" style="display:${acQueueOpen ? 'block' : 'none'};margin-bottom:10px;"></div>

        <!-- Clean 2-Tab Switcher: Binary Tree vs Unlimited Generation Tree -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;background:#f1f5f9;padding:4px;border-radius:10px;border:1.5px solid #cbd5e1;">
          <button type="button" onclick="window.AarogyamTeamNetwork.setTreeViewMode('binary_tree')"
            style="padding:9px 6px;border-radius:7px;font-size:0.80rem;font-weight:900;cursor:pointer;border:none;background:${activeTreeViewMode !== 'levels' ? '#7e22ce' : 'transparent'};color:${activeTreeViewMode !== 'levels' ? '#fff' : '#0f172a'};">
            Binary Tree
          </button>
          <button type="button" onclick="window.AarogyamTeamNetwork.setTreeViewMode('levels')"
            style="padding:9px 6px;border-radius:7px;font-size:0.80rem;font-weight:900;cursor:pointer;border:none;background:${activeTreeViewMode === 'levels' ? '#15803d' : 'transparent'};color:${activeTreeViewMode === 'levels' ? '#fff' : '#0f172a'};">
            Generation Tree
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
        <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;">
          <input type="text" id="tnRadarTreeSearchInput" placeholder="🔍 नाम, मोबाइल या Netsurf ID से खोजें..." value="${escHtml(activeTreeSearch)}"
            oninput="window.AarogyamTeamNetwork.setTreeSearch(this.value)"
            onkeydown="if(event.key==='Enter'){event.preventDefault();window.AarogyamTeamNetwork.searchBinaryTreeRef(this.value,'radar');}"
            style="flex:1;min-width:140px;padding:8px 10px;border:1.5px solid #0284c7;border-radius:8px;font-size:0.84rem;font-weight:700;box-sizing:border-box;">
          <button type="button" onclick="window.AarogyamTeamNetwork.searchBinaryTreeRef((document.getElementById('tnRadarTreeSearchInput')||{}).value,'radar')"
            style="background:#0284c7;color:#fff;border:none;padding:8px 12px;border-radius:8px;font-size:0.80rem;font-weight:900;cursor:pointer;white-space:nowrap;">🔍 खोलें</button>
          <button type="button" onclick="window.AarogyamTeamNetwork.clearTreeSearch('radar')" title="खोज साफ़ करें"
            style="background:#e2e8f0;color:#0f172a;border:none;padding:8px 10px;border-radius:8px;font-size:0.80rem;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div id="tnRadarTreeSearchMatches" style="margin-bottom:6px;"></div>
        <div id="tnTeamTreeNodesList"></div>

        <!-- Power Carry-Forward + Financial Year (Q1-Q4) Achieved Report inside Team Tree Panel -->
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;padding:8px 10px;margin-top:10px;margin-bottom:8px;">
          <div style="font-size:0.76rem;color:#78350f;font-weight:800;">
            ⚡ <strong>Power Carry-Forward:</strong> ₹${powerCF.toLocaleString('hi-IN')} <span style="font-weight:700;">(केवल इनकम / पेयर मैचिंग हेतु — टारगेट अचीवमेंट में नहीं)</span>
          </div>
          <button type="button" onclick="window.AarogyamTeamNetwork.openPowerCarryForwardModal()" style="background:#d97706;color:#fff;border:none;padding:6px 11px;border-radius:7px;font-weight:900;font-size:0.74rem;cursor:pointer;">
            ⚡ Power Carry-Forward जोड़ें
          </button>
        </div>
        <div id="tnFyCyclesMount" style="margin-top:6px;"></div>
      </div>
    `;

    const reportsSectionHtml = `
      <div style="background:#ffffff;border:2px solid #1e3a8a;border-radius:12px;padding:12px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:10px;">
          <div style="background:#f0fdf4;border:2px solid #16a34a;border-radius:10px;padding:10px;text-align:center;">
            <div style="font-size:0.72rem;font-weight:900;color:#15803d;">🛍️ Retail टारगेट</div>
            <div style="font-size:1.12rem;font-weight:900;color:#15803d;margin-top:2px;">₹${(Number(st.consumer_target) || 0).toLocaleString('hi-IN')}</div>
            <div style="font-size:0.70rem;font-weight:800;color:#0f172a;">🏆 अचीव: ₹${(Number(st.consumer_achieved) || 0).toLocaleString('hi-IN')}</div>
          </div>
          <div style="background:#eff6ff;border:2px solid #1d4ed8;border-radius:10px;padding:10px;text-align:center;">
            <div style="font-size:0.72rem;font-weight:900;color:#1d4ed8;">🌱 G1 टारगेट</div>
            <div style="font-size:1.12rem;font-weight:900;color:#1d4ed8;margin-top:2px;">₹${g1Target.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.70rem;font-weight:800;color:#0f172a;">🏆 अचीव: ₹${g1Ach.toLocaleString('hi-IN')}</div>
          </div>
          <div onclick="window.AarogyamTeamNetwork.openTeamSideListModal('team_1','target')" style="background:#fffbeb;border:2px solid #d97706;border-radius:10px;padding:10px;text-align:center;cursor:pointer;" title="क्लिक करके Team 1 की पूरी सूची देखें (Watch से अलग)">
            <div style="font-size:0.72rem;font-weight:900;color:#92400e;">💪 Team 1 (Power) 🔍</div>
            <div style="font-size:1.15rem;font-weight:900;color:#b45309;margin-top:2px;">₹${t1Target.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.62rem;font-weight:800;color:#92400e;">(Watch में नहीं — केवल Power Leg)</div>
            ${t1ProposedGap > 0 ? `<div style="font-size:0.66rem;font-weight:800;color:#c2410c;">📩 प्रस्तावित: ₹${t1ProposedGap.toLocaleString('hi-IN')}</div>` : ''}
          </div>
          <div onclick="window.AarogyamTeamNetwork.openTeamSideListModal('team_1','achieved')" style="background:#fefce8;border:2px solid #eab308;border-radius:10px;padding:10px;text-align:center;cursor:pointer;">
            <div style="font-size:0.72rem;font-weight:900;color:#854d0e;">🏆 Team 1 (Power) अचीव्ड 🔍</div>
            <div style="font-size:1.15rem;font-weight:900;color:#a16207;margin-top:2px;">₹${t1Ach.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.66rem;font-weight:800;color:#92400e;">(⚡ Power CF: ₹${powerCF.toLocaleString('hi-IN')} अलग से)</div>
          </div>
          <div onclick="window.AarogyamTeamNetwork.openTeamSideListModal('team_2','target')" style="background:#eff6ff;border:2px solid #2563eb;border-radius:10px;padding:10px;text-align:center;cursor:pointer;" title="क्लिक करके Team 2 की पूरी सूची देखें">
            <div style="font-size:0.72rem;font-weight:900;color:#1e40af;">⚡ Team 2 (Working / Weaker) 🔍</div>
            <div style="font-size:1.15rem;font-weight:900;color:#1d4ed8;margin-top:2px;">₹${t2Target.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.62rem;font-weight:800;color:#15803d;">(✅ मुख्य Watch में शामिल)</div>
            ${t2ProposedGap > 0 ? `<div style="font-size:0.66rem;font-weight:800;color:#d97706;">📩 प्रस्तावित (Watch में शामिल): ₹${t2ProposedGap.toLocaleString('hi-IN')}</div>` : ''}
          </div>
          <div onclick="window.AarogyamTeamNetwork.openTeamSideListModal('team_2','achieved')" style="background:#ecfeff;border:2px solid #0891b2;border-radius:10px;padding:10px;text-align:center;cursor:pointer;">
            <div style="font-size:0.72rem;font-weight:900;color:#155e75;">🏆 Team 2 अचीव्ड 🔍</div>
            <div style="font-size:1.15rem;font-weight:900;color:#0e7490;margin-top:2px;">₹${t2Ach.toLocaleString('hi-IN')}</div>
          </div>
        </div>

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
            <strong style="font-size:0.94rem;color:#1e3a8a;">📊 Team Turnover (L1 टीम टर्नओवर) टेबल</strong>
            <span style="font-size:0.78rem;font-weight:900;color:#1d4ed8;">T1: ₹${t1Target.toLocaleString('hi-IN')} • T2: ₹${t2Target.toLocaleString('hi-IN')}</span>
          </div>
          <input type="text" placeholder="🔍 टीम लीडर खोजें..." value="${escHtml(turnoverSearchQuery)}"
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
          treeCacheByParent.set(c.member_mobile, normalizeLoadedChildren(kids));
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
          treeCacheByParent.set(c.member_mobile, normalizeLoadedChildren(kids));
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
    const t2Watch = Number(st.team2_watch_target) || t2;
    const t1Ach = Number(st.team1_achieved) || 0;
    const t2Ach = Number(st.team2_achieved) || 0;
    const cabinetZero = children.filter(c => !(getWorkingTargetAmount(c) > 0));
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

    // Daily run rate (Weaker / Working Leg + Consumer + Self — excluding Power Team 1)
    const meta = getActiveCycleMeta();
    const endDt = new Date(meta.endDate + 'T23:59:59');
    const daysLeft = Math.max(1, Math.ceil((endDt.getTime() - Date.now()) / 86400000));
    const totalT = (Number(st.self_target) || 0) + (Number(st.consumer_target) || 0) + t2Watch;
    const totalA = (Number(st.self_achieved) || 0) + (Number(st.consumer_achieved) || 0) + (Number(st.team2_achieved) || 0);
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

  function filterNodeTabOnly(n) {
    if (activeTreeFilter === 'cabinet' && !n.is_cabinet) return false;
    if (activeTreeFilter === 'team_1' && n.team_side !== 'team_1') return false;
    if (activeTreeFilter === 'team_2' && n.team_side !== 'team_2') return false;
    if (activeTreeFilter === 'generation' && !n.is_generation) return false;
    return true;
  }

  function filterNodeItem(n) {
    if (!filterNodeTabOnly(n)) return false;
    if (activeTreeSearch) {
      const q = activeTreeSearch.trim().toLowerCase();
      const qDigits = q.replace(/\D/g, '');
      const hit = (n.member_name || '').toLowerCase().includes(q)
        || (n.member_mobile || '').includes(q)
        || (qDigits.length >= 3 && String(n.member_mobile || '').replace(/\D/g, '').includes(qDigits))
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
        treeCacheByParent.set(clean, normalizeLoadedChildren(kids));
      } catch (err) {
        toast('⚠️ डाउनलाइन लोड त्रुटि: ' + err.message, 'warning');
      }
    }
    if (latestSnapshot) {
      renderTreeNodes(latestSnapshot.direct_children);
      if (document.getElementById('tnEntryTreeMount')) {
        renderNetsurfBinaryTreeView(document.getElementById('tnEntryTreeMount'), getActiveFocusChildren(latestSnapshot.direct_children));
      }
    }
  }

  function jumpToBreadcrumb(idx) {
    if (idx < 0) {
      focusBreadcrumb = [];
    } else {
      focusBreadcrumb = focusBreadcrumb.slice(0, idx + 1);
    }
    treePage = 1;
    if (latestSnapshot) {
      renderTreeNodes(latestSnapshot.direct_children);
      if (document.getElementById('tnEntryTreeMount')) {
        renderNetsurfBinaryTreeView(document.getElementById('tnEntryTreeMount'), getActiveFocusChildren(latestSnapshot.direct_children));
      }
    }
  }

  function setTreeViewMode(mode) {
    activeTreeViewMode = ['tree', 'binary_tree', 'binary', 'levels'].includes(mode) ? mode : 'tree';
    treePage = 1;
    if (latestSnapshot) renderTeamRadarSummaryAndTables(latestSnapshot);
  }

  let fyHistoryExpanded = false;

  function setFyQuarter(q) {
    activeFyQuarter = q;
    fyHistoryExpanded = true;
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
        { k: `${fyStartYear}-04-C1`, legacy: `${fyStartYear}-04-01`, lbl: 'Apr C1 (5–20)' },
        { k: `${fyStartYear}-04-C2`, legacy: `${fyStartYear}-04-16`, lbl: 'Apr C2 (21–5)' },
        { k: `${fyStartYear}-05-C1`, legacy: `${fyStartYear}-05-01`, lbl: 'May C1 (5–20)' },
        { k: `${fyStartYear}-05-C2`, legacy: `${fyStartYear}-05-16`, lbl: 'May C2 (21–5)' },
        { k: `${fyStartYear}-06-C1`, legacy: `${fyStartYear}-06-01`, lbl: 'Jun C1 (5–20)' },
        { k: `${fyStartYear}-06-C2`, legacy: `${fyStartYear}-06-16`, lbl: 'Jun C2 (21–5)' }
      ],
      Q2: [
        { k: `${fyStartYear}-07-C1`, legacy: `${fyStartYear}-07-01`, lbl: 'Jul C1 (5–20)' },
        { k: `${fyStartYear}-07-C2`, legacy: `${fyStartYear}-07-16`, lbl: 'Jul C2 (21–5)' },
        { k: `${fyStartYear}-08-C1`, legacy: `${fyStartYear}-08-01`, lbl: 'Aug C1 (5–20)' },
        { k: `${fyStartYear}-08-C2`, legacy: `${fyStartYear}-08-16`, lbl: 'Aug C2 (21–5)' },
        { k: `${fyStartYear}-09-C1`, legacy: `${fyStartYear}-09-01`, lbl: 'Sep C1 (5–20)' },
        { k: `${fyStartYear}-09-C2`, legacy: `${fyStartYear}-09-16`, lbl: 'Sep C2 (21–5)' }
      ],
      Q3: [
        { k: `${fyStartYear}-10-C1`, legacy: `${fyStartYear}-10-01`, lbl: 'Oct C1 (5–20)' },
        { k: `${fyStartYear}-10-C2`, legacy: `${fyStartYear}-10-16`, lbl: 'Oct C2 (21–5)' },
        { k: `${fyStartYear}-11-C1`, legacy: `${fyStartYear}-11-01`, lbl: 'Nov C1 (5–20)' },
        { k: `${fyStartYear}-11-C2`, legacy: `${fyStartYear}-11-16`, lbl: 'Nov C2 (21–5)' },
        { k: `${fyStartYear}-12-C1`, legacy: `${fyStartYear}-12-01`, lbl: 'Dec C1 (5–20)' },
        { k: `${fyStartYear}-12-C2`, legacy: `${fyStartYear}-12-16`, lbl: 'Dec C2 (21–5)' }
      ],
      Q4: [
        { k: `${fyStartYear + 1}-01-C1`, legacy: `${fyStartYear + 1}-01-01`, lbl: 'Jan C1 (5–20)' },
        { k: `${fyStartYear + 1}-01-C2`, legacy: `${fyStartYear + 1}-01-16`, lbl: 'Jan C2 (21–5)' },
        { k: `${fyStartYear + 1}-02-C1`, legacy: `${fyStartYear + 1}-02-01`, lbl: 'Feb C1 (5–20)' },
        { k: `${fyStartYear + 1}-02-C2`, legacy: `${fyStartYear + 1}-02-16`, lbl: 'Feb C2 (21–5)' },
        { k: `${fyStartYear + 1}-03-C1`, legacy: `${fyStartYear + 1}-03-01`, lbl: 'Mar C1 (5–20)' },
        { k: `${fyStartYear + 1}-03-C2`, legacy: `${fyStartYear + 1}-03-16`, lbl: 'Mar C2 (21–5)' }
      ]
    };
    return { fyStartYear, cycles: map[qCode] || map.Q3 };
  }

  function getSelectedTeamRatePct() {
    try {
      const m = getUserMobile();
      const raw = JSON.parse(localStorage.getItem(m ? ('SMART_ETAILER_INCOME_CALC_' + m) : 'SMART_ETAILER_INCOME_CALC') || 'null');
      const pct = Number(raw?.teamPct);
      if ([3, 4, 5].includes(pct)) return pct;
    } catch (_) { }
    return 3;
  }

  function getNextCycleKey(cycleKey) {
    const m = String(cycleKey || '').match(/^(\d{4})-(\d{2})-(C1|C2)$/i);
    if (!m) return '';
    const yr = Number(m[1]);
    const mo = Number(m[2]);
    const half = m[3].toUpperCase();
    if (half === 'C1') return `${yr}-${String(mo).padStart(2, '0')}-C2`;
    const nextMo = mo === 12 ? 1 : (mo + 1);
    const nextYr = mo === 12 ? (yr + 1) : yr;
    return `${nextYr}-${String(nextMo).padStart(2, '0')}-C1`;
  }

  function calcCyclePayoutSummary(row, teamPctOverride) {
    const r = row || {};
    const prevCF = Math.max(0, Number(r.power_carry_forward) || 0);
    const powerNew = Math.max(0, Number(r.team1_achieved) || 0);
    const working = Math.max(0, Number(r.team2_achieved) || 0);
    const totalPower = prevCF + powerNew;
    const matched = Math.min(totalPower, working);
    const carryForwardLeft = Math.max(0, totalPower - working);
    const g1Ach = Math.max(0, Number(r.gen1_business_achieved) || 0);
    const genPct = g1Ach >= 160000 ? 8 : g1Ach >= 120000 ? 7 : g1Ach >= 80000 ? 6 : g1Ach >= 40000 ? 5 : g1Ach >= 20000 ? 4 : g1Ach >= 10000 ? 3 : 0;
    const tPct = [3, 4, 5].includes(Number(teamPctOverride)) ? Number(teamPctOverride) : getSelectedTeamRatePct();
    const grossG1 = Math.round((g1Ach * genPct) / 100);
    const grossTeam = Math.round((matched * (tPct * 2)) / 100);
    // Silent net payout deduction applied cleanly (never display % deduction labels)
    const netCyclePayout = Math.round((grossG1 + grossTeam) * 0.86);
    return {
      prevCF,
      powerNew,
      totalPower,
      working,
      matched,
      carryForwardLeft,
      g1Ach,
      teamPct: tPct,
      grossG1,
      grossTeam,
      netCyclePayout
    };
  }

  function getMyAccountPrevIncomeKey() {
    const m = getUserMobile();
    return m ? ('AI_MY_ACCOUNT_PREV_' + m) : 'AI_MY_ACCOUNT_PREV';
  }

  function getMyAccountPrevIncome() {
    try {
      if (latestSnapshot && latestSnapshot.self_node && latestSnapshot.self_node.member_mobile) {
        const cloudVal = Math.max(0, Number(latestSnapshot.self_node.previous_total_income) || 0);
        try { localStorage.setItem(getMyAccountPrevIncomeKey(), String(cloudVal)); } catch (_) { }
        return cloudVal;
      }
      return Math.max(0, Number(localStorage.getItem(getMyAccountPrevIncomeKey()) || 0) || 0);
    } catch (_) { return 0; }
  }

  async function saveMyAccountPrevIncome(valOverride) {
    const inp = document.getElementById('tnMyAccPrevInput');
    const rawVal = valOverride !== undefined ? valOverride : (inp ? inp.value : 0);
    const cleanAmt = Math.max(0, Number(rawVal) || 0);
    const mob = getUserMobile();
    if (mob.length !== 10) return toast('कृपया पहले लॉगिन करें।', 'warning');
    const res = await callRpc('fn_set_member_previous_income', {
      p_member_mobile: mob,
      p_actor_mobile: mob,
      p_actor_role: MASTER_ADMIN_MOBILES.has(mob) ? 'admin' : 'user',
      p_previous_income: cleanAmt,
      p_mode: 'set'
    }).catch(() => null);
    if (!res || res.ok === false) {
      toast('⚠️ क्लाउड सेव त्रुटि: ' + (res?.message || 'नेटवर्क जाँचें'), 'warning');
      return getMyAccountPrevIncome();
    }
    const savedVal = Math.max(0, Number(res.previous_total_income ?? cleanAmt) || 0);
    try { localStorage.setItem(getMyAccountPrevIncomeKey(), String(savedVal)); } catch (_) { }
    if (latestSnapshot && latestSnapshot.self_node) {
      latestSnapshot.self_node.previous_total_income = savedVal;
    }
    invalidateSnapshotCache(mob);
    try {
      if (window.AarogyamETailer && typeof window.AarogyamETailer.syncDiaryToVaultAsync === 'function') {
        window.AarogyamETailer.syncDiaryToVaultAsync();
      }
    } catch (_) { }
    toast('☁️ पिछली कुल आय सीधे क्लाउड में सुरक्षित हो गई!', 'success');
    openMyAccountModal();
    return savedVal;
  }

  function openMyAccountModal() {
    const snap = latestSnapshot || {};
    const curMeta = getActiveCycleMeta();
    const curRow = Object.assign({ cycle_key: curMeta.cycleKey, is_closed: false }, snap.self_target || {});
    const rawCycles = Array.isArray(snap.fy_cycles) ? snap.fy_cycles.slice() : [];
    const mergedMap = new Map();
    rawCycles.forEach(c => {
      if (c && c.cycle_key) {
        const ck = String(c.cycle_key);
        // Never display future unclosed cycles ahead of curMeta.cycleKey in My Account Passbook
        if (ck <= String(curMeta.cycleKey) || c.is_closed) {
          mergedMap.set(ck, c);
        }
      }
    });
    mergedMap.set(String(curMeta.cycleKey), curRow);
    const allCycleRows = Array.from(mergedMap.values()).sort((a, b) => String(b.cycle_key).localeCompare(String(a.cycle_key)));

    const prevIncome = getMyAccountPrevIncome();
    let cyclesNetSum = 0;
    const enrichedRows = allCycleRows.map(r => {
      const s = calcCyclePayoutSummary(r);
      const isClosed = Boolean(r.is_closed);
      const officialPayout = isClosed ? (Number(r.closed_net_payout) || s.netCyclePayout) : 0;
      if (isClosed) cyclesNetSum += officialPayout;
      return { row: r, sum: s, isClosed, officialPayout };
    });
    const totalAccountBalance = prevIncome + cyclesNetSum;
    const curSum = calcCyclePayoutSummary(curRow);
    const curIsClosed = Boolean(curRow.is_closed);

    let modal = document.getElementById('tnMyAccountModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnMyAccountModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:2147483647;align-items:center;justify-content:center;padding:12px;';
      document.body.appendChild(modal);
    }

    const rowsHtml = enrichedRows.length === 0
      ? '<div style="padding:18px;text-align:center;color:#475569;font-size:0.86rem;font-weight:700;background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:10px;">अभी कोई साइकिल रिकॉर्ड नहीं है।</div>'
      : enrichedRows.map(({ row, sum, isClosed, officialPayout }) => {
          const matchedVal = isClosed ? (Number(row.closed_matched_amount) || sum.matched) : sum.matched;
          const remCfVal = isClosed ? (Number(row.closed_remaining_power_cf) ?? sum.carryForwardLeft) : sum.carryForwardLeft;
          return `
            <div style="background:${row.cycle_key === curMeta.cycleKey ? '#f0f9ff' : '#ffffff'};border:1.5px solid ${isClosed ? '#86efac' : '#cbd5e1'};border-left:5px solid ${isClosed ? '#16a34a' : '#d97706'};border-radius:10px;padding:10px 11px;margin-bottom:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:7px;padding-bottom:6px;border-bottom:1px solid #e2e8f0;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="font-size:0.90rem;font-weight:800;color:#0f172a;">📅 ${escHtml(row.cycle_key)}</strong>
                  ${isClosed
                    ? '<span style="font-size:0.68rem;font-weight:800;background:#dcfce7;color:#15803d;border:1px solid #86efac;padding:2px 7px;border-radius:6px;">✅ CLOSED</span>'
                    : '<span style="font-size:0.68rem;font-weight:800;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;padding:2px 7px;border-radius:6px;">⏳ चालू (Closing बाद)</span>'}
                </div>
                <div style="font-size:0.95rem;font-weight:800;color:${isClosed ? '#15803d' : '#b45309'};">
                  ${isClosed ? `💰 ₹${officialPayout.toLocaleString('hi-IN')}` : `₹0 <span style="font-size:0.70rem;font-weight:700;color:#64748b;">(अनुमान ₹${sum.netCyclePayout.toLocaleString('hi-IN')})</span>`}
                </div>
              </div>
              <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;font-size:0.76rem;font-weight:700;">
                <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:7px;padding:5px 8px;color:#92400e;">💪 कुल Power: <strong>₹${sum.totalPower.toLocaleString('hi-IN')}</strong></div>
                <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:7px;padding:5px 8px;color:#1e40af;">⚡ Working: <strong>₹${sum.working.toLocaleString('hi-IN')}</strong></div>
                <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:7px;padding:5px 8px;color:#5b21b6;">🤝 Matching: <strong>₹${matchedVal.toLocaleString('hi-IN')}</strong></div>
                <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:7px;padding:5px 8px;color:#334155;">📦 बाकी Power CF: <strong>₹${remCfVal.toLocaleString('hi-IN')}</strong></div>
              </div>
            </div>
          `;
        }).join('');

    modal.innerHTML = `
      <div style="background:#ffffff;border:2px solid #065f46;border-radius:16px;width:100%;max-width:520px;max-height:min(88vh,88dvh);display:flex;flex-direction:column;overflow:hidden;color:#0f172a;box-shadow:0 20px 50px rgba(0,0,0,0.5);font-family:'Noto Sans Devanagari',system-ui,sans-serif;">
        <!-- Sticky Crisp Header -->
        <div style="background:linear-gradient(135deg,#064e3b,#047857);color:#ffffff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-shrink:0;">
          <div style="min-width:0;">
            <div style="font-size:1.02rem;font-weight:800;line-height:1.25;">💼 My Account — आय व Power पासबुक</div>
            <div style="font-size:0.72rem;color:#d1fae5;font-weight:600;margin-top:2px;">☁️ क्लाउड सिंक • Admin क्लोज़िंग के बाद ही पक्का पेआउट जुड़ता है</div>
          </div>
          <button type="button" onclick="document.getElementById('tnMyAccountModal').style.display='none'"
            style="background:#dc2626;color:#fff;border:1.5px solid #ffffff;width:32px;height:32px;border-radius:50%;font-weight:800;font-size:0.95rem;cursor:pointer;flex-shrink:0;">✕</button>
        </div>

        <!-- Scrollable Content Body -->
        <div style="overflow-y:auto;padding:13px;flex:1;">
          <!-- Total Hero Banner + 2 Sub-Boxes -->
          <div style="background:#ecfdf5;border:2px solid #10b981;border-radius:12px;padding:12px;margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
              <span style="font-size:0.80rem;color:#065f46;font-weight:800;">🏆 कुल संचयी आय (My Account Total)</span>
              <span id="tnMyAccTotalOut" style="font-size:1.45rem;font-weight:800;color:#047857;">₹${totalAccountBalance.toLocaleString('hi-IN')}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.76rem;font-weight:700;">
              <div style="background:#ffffff;border:1px solid #a7f3d0;border-radius:8px;padding:7px 9px;color:#064e3b;">☁️ पिछली / एडमिन आय<br><strong style="font-size:0.92rem;">₹${prevIncome.toLocaleString('hi-IN')}</strong></div>
              <div style="background:#ffffff;border:1px solid #a7f3d0;border-radius:8px;padding:7px 9px;color:#15803d;">✅ Closed साइकिल पेआउट<br><strong style="font-size:0.92rem;">+ ₹${cyclesNetSum.toLocaleString('hi-IN')}</strong></div>
            </div>
          </div>

          <!-- Previous Income Editor -->
          <div style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:12px;">
            <label style="display:block;font-size:0.78rem;font-weight:800;color:#0f172a;margin-bottom:6px;">📥 अपनी पिछली कुल आय जोड़ें / एडिट करें (₹):</label>
            <div style="display:flex;gap:8px;align-items:center;">
              <input type="number" id="tnMyAccPrevInput" min="0" step="100" value="${prevIncome || ''}" placeholder="उदा. 250000"
                style="flex:1;min-width:0;padding:8px 10px;border:1.5px solid #0f172a;border-radius:8px;font-weight:800;font-size:0.95rem;color:#0f172a;background:#fff;box-sizing:border-box;">
              <button type="button" id="tnBtnSaveMyAccPrev" onclick="window.AarogyamTeamNetwork.saveMyAccountPrevIncome()"
                style="background:#0052cc;color:#fff;border:none;padding:9px 14px;border-radius:8px;font-weight:800;font-size:0.84rem;cursor:pointer;white-space:nowrap;">☁️ सेव करें</button>
            </div>
          </div>

          <!-- Live Cycle Status Card -->
          <div style="background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;padding:10px;margin-bottom:12px;font-size:0.76rem;font-weight:700;">
            <div style="font-weight:800;color:#92400e;margin-bottom:7px;">
              ⚡ चालू साइकिल (${escHtml(curMeta.cycleKey)}) लाइव स्थिति ${curIsClosed ? '(✅ Closed)' : '(⏳ Admin Closing बाकी)'}:
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:6px;">
              <div style="background:#fff;border:1px solid #fcd34d;border-radius:7px;padding:6px 8px;">पिछला CF + नया Power<br><strong style="color:#b45309;">₹${curSum.totalPower.toLocaleString('hi-IN')}</strong></div>
              <div style="background:#fff;border:1px solid #93c5fd;border-radius:7px;padding:6px 8px;">Working मैचिंग (−)<br><strong style="color:#1d4ed8;">₹${curSum.matched.toLocaleString('hi-IN')}</strong></div>
              <div style="background:#fff;border:1px solid #f59e0b;border-radius:7px;padding:6px 8px;">बाकी Power CF (बचा)<br><strong style="color:#92400e;">₹${curSum.carryForwardLeft.toLocaleString('hi-IN')}</strong></div>
              <div style="background:#f0fdf4;border:1px solid #16a34a;border-radius:7px;padding:6px 8px;">${curIsClosed ? 'साइकिल पक्का पेआउट' : 'अनुमानित (Closing बाद)'}<br><strong style="color:#15803d;">₹${curSum.netCyclePayout.toLocaleString('hi-IN')}</strong></div>
            </div>
            <div style="font-size:0.70rem;color:#78350f;line-height:1.4;">ℹ️ Admin जब साइकिल क्लोज़िंग करेंगे तब चालू साइकिल का पक्का पेआउट ऊपर कुल आय में और बचा Power CF अगले साइकिल में अपने-आप जुड़ेगा।</div>
          </div>

          <!-- Passbook Cycle Cards -->
          <div style="font-size:0.84rem;font-weight:800;color:#0f172a;margin-bottom:8px;">📅 साइकिल-वार पेआउट पासबुक (${enrichedRows.length}):</div>
          <div>${rowsHtml}</div>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  function renderFyCyclesSection(snap) {
    const mount = document.getElementById('tnFyCyclesMount');
    if (!mount || !snap) return;
    const curQ = getCurrentFyQuarterCode();
    if (!activeFyQuarter) activeFyQuarter = curQ;
    const qInfo = getQuarterCyclesList(activeFyQuarter);
    const fyRows = Array.isArray(snap.fy_cycles) ? snap.fy_cycles : [];
    const byKey = new Map();
    fyRows.forEach(r => byKey.set(String(r.cycle_key || ''), r));
    const curCycleMeta = getActiveCycleMeta();
    const curCycleKey = curCycleMeta.cycleKey;
    if (snap.self_target && curCycleKey) {
      byKey.set(curCycleKey, snap.self_target);
    }

    const qOrder = ['Q1', 'Q2', 'Q3', 'Q4'];
    const curQIdx = Math.max(0, qOrder.indexOf(curQ));
    const selQIdx = Math.max(0, qOrder.indexOf(activeFyQuarter));
    if (selQIdx > curQIdx) activeFyQuarter = curQ;

    const allQuarters = [
      ['Q1', 'Q1 (Apr-Jun)'],
      ['Q2', 'Q2 (Jul-Sep)'],
      ['Q3', 'Q3 (Oct-Dec)'],
      ['Q4', 'Q4 (Jan-Mar)']
    ].slice(0, curQIdx + 1); // Hide future quarters completely

    // Current Active Cycle card ONLY (always visible cleanly without clutter)
    const curRow = snap.self_target || byKey.get(curCycleKey) || {};
    const curTgtW = getWatchTargetAmount(curRow);
    const curSum = calcCyclePayoutSummary(curRow);
    const curT1A = curSum.powerNew;
    const curT2A = curSum.working;
    const curG1A = curSum.g1Ach;
    const curCf = curSum.prevCF;
    const allCurQList = getQuarterCyclesList(curQ).cycles;
    const curMatch = allCurQList.find(x => x.k === curCycleKey);
    const curLabel = curMatch ? curMatch.lbl : `${curCycleKey} (${curCycleMeta.startDate} → ${curCycleMeta.endDate})`;

    // Completed / Past cycles ONLY (never future cycles beyond curCycleKey!)
    const activeQuarterCycles = getQuarterCyclesList(activeFyQuarter).cycles.filter(c => {
      if (activeFyQuarter === curQ) return c.k < curCycleKey;
      return qOrder.indexOf(activeFyQuarter) < curQIdx;
    });

    mount.innerHTML = `
      <div style="background:#f8fafc;border:2px solid #0f172a;border-radius:12px;padding:11px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <strong style="font-size:0.88rem;color:#0f172a;">📅 Financial Year (${qInfo.fyStartYear}–${String(qInfo.fyStartYear + 1).slice(-2)}) साइकिल रिपोर्ट</strong>
          <button type="button" onclick="window.AarogyamTeamNetwork.openMyAccountModal()"
            style="background:#047857;color:#fff;border:none;border-radius:8px;padding:4px 10px;font-size:0.72rem;font-weight:900;cursor:pointer;">💼 My Account</button>
        </div>

        <!-- CURRENT ACTIVE CYCLE ONLY (CLEAN PROMINENT CARD) -->
        <div onclick="window.AarogyamTeamNetwork.openFyCycleDetailModal('${escHtml(curCycleKey)}','${escHtml(curLabel)}')"
          style="cursor:pointer;background:#eff6ff;border:2px solid #2563eb;border-radius:10px;padding:10px;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;">
            <strong style="font-size:0.84rem;color:#1e3a8a;">📆 चालू साइकिल: ${escHtml(curLabel)}</strong>
            <span style="background:#16a34a;color:#fff;padding:2px 8px;border-radius:10px;font-size:0.66rem;font-weight:900;">LIVE • 🔍 विवरण</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:6px;font-size:0.74rem;font-weight:800;">
            <div style="background:#fff;border:1px solid #cbd5e1;border-radius:7px;padding:5px 7px;color:#0f172a;">🎯 Working लक्ष्य<br><strong>₹${curTgtW.toLocaleString('hi-IN')}</strong></div>
            <div style="background:#fff;border:1px solid #fcd34d;border-radius:7px;padding:5px 7px;color:#b45309;">💪 कुल Power (CF+नया)<br><strong>₹${curSum.totalPower.toLocaleString('hi-IN')}</strong></div>
            <div style="background:#fff;border:1px solid #93c5fd;border-radius:7px;padding:5px 7px;color:#1d4ed8;">⚡ Working (Team 2)<br><strong>₹${curT2A.toLocaleString('hi-IN')}</strong></div>
            <div style="background:#fff;border:1px solid #c4b5fd;border-radius:7px;padding:5px 7px;color:#5b21b6;">🤝 Matching / बाकी CF<br><strong>₹${curSum.matched.toLocaleString('hi-IN')} / ₹${curSum.carryForwardLeft.toLocaleString('hi-IN')}</strong></div>
            <div style="background:#f0fdf4;border:1px solid #16a34a;border-radius:7px;padding:5px 7px;color:#15803d;">${curRow.is_closed ? '💰 पक्का पेआउट (Closed)' : '⏳ अनुमानित पेआउट (Closing बाद)'}<br><strong>₹${curSum.netCyclePayout.toLocaleString('hi-IN')}</strong></div>
          </div>
        </div>

        <!-- COMPRESSED PAST CYCLES ACCORDION (CLOSED BY DEFAULT, ZERO CLUTTER) -->
        <details ${fyHistoryExpanded ? 'open' : ''} ontoggle="window.AarogyamTeamNetwork._setFyHistoryExpanded(this.open)"
          style="background:#ffffff;border:1.5px solid #cbd5e1;border-radius:9px;padding:7px 10px;">
          <summary style="cursor:pointer;font-size:0.76rem;font-weight:900;color:#334155;">📁 पिछली पूर्ण साइकिलें व क्वार्टर इतिहास (खोलें)</summary>
          <div style="display:grid;grid-template-columns:repeat(${allQuarters.length},minmax(0,1fr));gap:4px;margin:8px 0;">
            ${allQuarters.map(([q, lbl]) => `
              <button type="button" onclick="window.AarogyamTeamNetwork.setFyQuarter('${q}')"
                style="padding:5px 4px;border-radius:7px;font-size:0.70rem;font-weight:900;cursor:pointer;border:1.5px solid ${activeFyQuarter === q ? '#0f172a' : '#cbd5e1'};background:${activeFyQuarter === q ? '#0f172a' : '#fff'};color:${activeFyQuarter === q ? '#fff' : '#0f172a'};">
                ${lbl}
              </button>
            `).join('')}
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:6px;">
            ${activeQuarterCycles.length === 0 ? `<div style="grid-column:1/-1;font-size:0.74rem;color:#64748b;padding:6px;text-align:center;">इस क्वार्टर में अभी कोई पिछली क्लोज़्ड साइकिल नहीं है।</div>` : activeQuarterCycles.map(c => {
              const row = byKey.get(c.k) || (c.legacy ? byKey.get(c.legacy) : null) || {};
              const rowKey = row.cycle_key || c.k;
              const tgtW = (Number(row.self_target) || 0) + (Number(row.consumer_target) || 0) + (Number(row.team2_target) || 0);
              const rSum = calcCyclePayoutSummary(row);
              return `
                <div onclick="window.AarogyamTeamNetwork.openFyCycleDetailModal('${escHtml(rowKey)}','${escHtml(c.lbl)}')"
                  style="cursor:pointer;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;padding:7px;">
                  <div style="font-size:0.72rem;font-weight:900;color:#0f172a;margin-bottom:3px;">${escHtml(c.lbl)}</div>
                  <div style="font-size:0.66rem;font-weight:800;color:#0f172a;">🎯 लक्ष्य: ₹${tgtW.toLocaleString('hi-IN')}</div>
                  <div style="font-size:0.66rem;font-weight:800;color:#b45309;">💪 Power: ₹${rSum.totalPower.toLocaleString('hi-IN')} (बाकी CF: ₹${rSum.carryForwardLeft.toLocaleString('hi-IN')})</div>
                  <div style="font-size:0.66rem;font-weight:800;color:#1d4ed8;">⚡ Working: ₹${rSum.working.toLocaleString('hi-IN')} • Match: ₹${rSum.matched.toLocaleString('hi-IN')}</div>
                  <div style="font-size:0.68rem;font-weight:900;color:#15803d;">💰 नेट पेआउट: ₹${rSum.netCyclePayout.toLocaleString('hi-IN')}</div>
                </div>
              `;
            }).join('')}
          </div>
        </details>
      </div>
    `;
  }

  function openFyCycleDetailModal(cycleKey, label) {
    const fyRows = Array.isArray(latestSnapshot?.fy_cycles) ? latestSnapshot.fy_cycles : [];
    const curCycleKey = getActiveCycleMeta().cycleKey;
    const r = fyRows.find(x => String(x.cycle_key) === String(cycleKey))
      || (String(cycleKey) === String(curCycleKey) ? latestSnapshot?.self_target : null)
      || {};
    let modal = document.getElementById('tnFyDetailModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnFyDetailModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const effT = getWorkingTargetAmount(r);
    const t1T = Number(r.team1_target) || 0;
    const t2T = Number(r.team2_target) || 0;
    const dSum = calcCyclePayoutSummary(r);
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
          <div>💪 Team 1 (Power): पिछला CF ₹${dSum.prevCF.toLocaleString('hi-IN')} + नया अचीव ₹${dSum.powerNew.toLocaleString('hi-IN')} = <strong style="color:#b45309;">₹${dSum.totalPower.toLocaleString('hi-IN')}</strong></div>
          <div>⚡ Team 2 (Working): टारगेट ₹${t2T.toLocaleString('hi-IN')} | अचीव <strong style="color:#1d4ed8;">₹${dSum.working.toLocaleString('hi-IN')}</strong></div>
          <div>🤝 पेयर मैचिंग: <strong style="color:#6d28d9;">₹${dSum.matched.toLocaleString('hi-IN')}</strong> • ⚡ बचा Power CF: <strong style="color:#92400e;">₹${dSum.carryForwardLeft.toLocaleString('hi-IN')}</strong></div>
          <div>🌱 Generation 1 अचीव्ड: <strong style="color:#15803d;">₹${dSum.g1Ach.toLocaleString('hi-IN')}</strong></div>
          <div>🛒 स्वयं / कंज्यूमर अचीव्ड: <strong>₹${selfA.toLocaleString('hi-IN')}</strong></div>
          <div style="margin-top:6px;padding-top:6px;border-top:1.5px dashed #cbd5e1;font-size:0.92rem;color:#15803d;font-weight:900;">💰 इस साइकिल का अंतिम नेट पेआउट: ₹${dSum.netCyclePayout.toLocaleString('hi-IN')}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" onclick="window.AarogyamTeamNetwork.openMyAccountModal()" style="flex:1;background:#047857;color:#fff;border:none;padding:10px;border-radius:8px;font-weight:900;cursor:pointer;">💼 My Account</button>
          <button type="button" onclick="window.AarogyamTeamNetwork.downloadTeamExcelWorkbook()" style="flex:1;background:#16a34a;color:#fff;border:none;padding:10px;border-radius:8px;font-weight:900;cursor:pointer;">📊 Excel (.xlsx)</button>
        </div>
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
    const filtered = (activeChildren || []).filter(filterNodeTabOnly);
    const t1 = filtered.filter(c => c.team_side !== 'team_2');
    const t2 = filtered.filter(c => c.team_side === 'team_2');

    const renderLegCol = (list, label, bg, border, accent) => `
      <div style="background:${bg};border:2px solid ${border};border-radius:10px;padding:9px;">
        <div style="font-size:0.82rem;font-weight:900;color:${accent};margin-bottom:7px;display:flex;justify-content:space-between;">
          <span>${label}</span>
          <span>(${list.length})</span>
        </div>
        ${list.length === 0 ? `<div style="font-size:0.75rem;color:#64748b;background:#fff;padding:10px;border-radius:7px;text-align:center;">इस लेग में अभी कोई नहीं जुड़ा</div>` : list.map(c => {
          const tt = getWorkingTargetAmount(c);
          const ta = getBranchAchievementAmount(c);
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

  let genTreeBreadcrumb = []; // Unlimited depth drill stack for Generation Tree

  function downloadGenerationCsv(rootMob) {
    const targetMob = cleanMob10(rootMob || getUserMobile());
    const pool = Array.isArray(window._tnGenPool) ? window._tnGenPool : (allDescendantsCache || []);
    const myNode = targetMob === getUserMobile()
      ? (latestSnapshot?.self_node || { member_mobile: targetMob, member_name: getUserDisplayName(), company_distributor_id: 'SELF' })
      : (findMemberInLoadedState(targetMob) || { member_mobile: targetMob, member_name: targetMob });
    const rows = [['Depth', 'Sponsor Name', 'Member Name', 'Netsurf ID', 'Mobile', 'Leg', 'Direct Team', 'Target', 'Achieved']];
    const visited = new Set([targetMob]);
    const walk = (spMob, spName, depth) => {
      const kids = pool.filter(x => cleanMob10(x.gen1_sponsor_mobile) === cleanMob10(spMob));
      kids.forEach(k => {
        const km = cleanMob10(k.member_mobile);
        if (!km || visited.has(km)) return;
        visited.add(km);
        const subCnt = pool.filter(z => cleanMob10(z.gen1_sponsor_mobile) === km).length;
        const tt = getWorkingTargetAmount(k);
        const ta = getWorkingAchievementAmount(k);
        rows.push([
          depth, spName || spMob, k.member_name || km, k.company_distributor_id || '', km,
          k.team_side === 'team_2' ? 'Team 2' : 'Team 1', subCnt, tt, ta
        ]);
        walk(km, k.member_name || km, depth + 1);
      });
    };
    walk(targetMob, myNode.member_name || targetMob, 1);
    const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Generation_Tree_${targetMob}_${getActiveCycleMeta().cycleKey}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast('📥 Generation Tree सूची डाउनलोड हो गई!', 'success');
  }

  let genListPage = 1;
  const GEN_PAGE_SIZE = 10;

  function setGenListPage(p) {
    genListPage = Math.max(1, Number(p) || 1);
    if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
  }

  function drillGenerationTree(mob, name, cid) {
    const clean = cleanMob10(mob);
    if (!clean) return;
    const idx = genTreeBreadcrumb.findIndex(x => x.mobile === clean);
    if (idx >= 0) genTreeBreadcrumb = genTreeBreadcrumb.slice(0, idx + 1);
    else genTreeBreadcrumb.push({ mobile: clean, name: name || clean, cid: cid || '' });
    genListPage = 1;
    if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
  }

  function jumpGenerationBreadcrumb(idx) {
    genTreeBreadcrumb = idx < 0 ? [] : genTreeBreadcrumb.slice(0, idx + 1);
    genListPage = 1;
    if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
  }

  async function renderLevelsListView(mount) {
    if (!Array.isArray(allDescendantsCache)) {
      mount.innerHTML = `<div style="padding:14px;text-align:center;color:#475569;font-size:0.84rem;font-weight:800;">⏳ Generation Tree लोड हो रहा है...</div>`;
    }
    const allDesc = await fetchAllDescendantsWithTargets(false);
    if (activeTreeViewMode !== 'levels') return;

    const myMob = getUserMobile();
    const myName = latestSnapshot?.self_node?.member_name || getUserDisplayName();
    const myCid = latestSnapshot?.self_node?.company_distributor_id || myMob;
    const byMob = new Map();
    (latestSnapshot?.g1_members || []).forEach(g => byMob.set(cleanMob10(g.member_mobile), g));
    (allDesc || []).forEach(d => byMob.set(cleanMob10(d.member_mobile), d));
    const pool = Array.from(byMob.values());
    window._tnGenPool = pool;

    const curFocus = genTreeBreadcrumb.length > 0
      ? genTreeBreadcrumb[genTreeBreadcrumb.length - 1]
      : { mobile: myMob, name: myName, cid: myCid };

    const q = (activeTreeSearch || '').trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    let directList = pool.filter(n => cleanMob10(n.gen1_sponsor_mobile) === cleanMob10(curFocus.mobile));
    if (activeTreeFilter === 'cabinet') directList = directList.filter(n => n.is_cabinet);
    if (activeTreeFilter === 'team_1') directList = directList.filter(n => n.team_side !== 'team_2');
    if (activeTreeFilter === 'team_2') directList = directList.filter(n => n.team_side === 'team_2');
    if (q) {
      // When searching, search across ALL descendants by Name / Mobile / CID / Share ID
      directList = pool.filter(n =>
        (n.member_name || '').toLowerCase().includes(q) ||
        (n.member_mobile || '').includes(q) ||
        (qDigits.length >= 3 && String(n.member_mobile || '').replace(/\D/g, '').includes(qDigits)) ||
        (n.company_distributor_id || '').toLowerCase().includes(q) ||
        (n.member_share_id || '').toLowerCase().includes(q)
      );
    }

    const totalSubTreeCount = (spMob, seen = new Set()) => {
      const mClean = cleanMob10(spMob);
      if (seen.has(mClean)) return 0;
      seen.add(mClean);
      const kids = pool.filter(x => cleanMob10(x.gen1_sponsor_mobile) === mClean);
      return kids.reduce((sum, k) => sum + 1 + totalSubTreeCount(k.member_mobile, seen), 0);
    };

    const crumbsHtml = [
      `<button type="button" onclick="window.AarogyamTeamNetwork.jumpGenerationBreadcrumb(-1)" style="background:${genTreeBreadcrumb.length === 0 ? '#15803d' : '#334155'};color:#fff;border:none;padding:5px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;">${escHtml(myCid || myName)} (${totalSubTreeCount(myMob)})</button>`
    ];
    genTreeBreadcrumb.forEach((b, i) => {
      crumbsHtml.push(`<span style="color:#64748b;font-weight:900;">›</span>`);
      crumbsHtml.push(`<button type="button" onclick="window.AarogyamTeamNetwork.jumpGenerationBreadcrumb(${i})" style="background:${i === genTreeBreadcrumb.length - 1 ? '#15803d' : '#475569'};color:#fff;border:none;padding:5px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;">${escHtml(b.name)} (${escHtml(b.cid || b.mobile)})</button>`);
    });

    const totalGenItems = directList.length;
    const totalGenPages = Math.max(1, Math.ceil(totalGenItems / GEN_PAGE_SIZE));
    if (genListPage > totalGenPages) genListPage = totalGenPages;
    const pageSlice = directList.slice((genListPage - 1) * GEN_PAGE_SIZE, genListPage * GEN_PAGE_SIZE);

    const rowsHtml = pageSlice.length === 0
      ? `<div style="padding:16px;text-align:center;color:#64748b;font-size:0.84rem;background:#f8fafc;border-radius:10px;border:1px dashed #cbd5e1;">${escHtml(curFocus.name)} के नीचे अभी कोई साथी नहीं जुड़ा है।</div>`
      : pageSlice.map(r => {
          const rMob = cleanMob10(r.member_mobile);
          const dirCnt = pool.filter(k => cleanMob10(k.gen1_sponsor_mobile) === rMob).length;
          const fullCnt = totalSubTreeCount(rMob);
          const tt = getTeamOnlyTargetAmount(r);
          const retT = Number(r.consumer_target) || 0;
          const propT = Number(r.assigned_by_upline_target) || 0;
          const ta = getTeamOnlyAchievementAmount(r);
          const retA = Number(r.consumer_achieved) || 0;
          const actionBar = (window.AarogyamETailer && typeof window.AarogyamETailer.buildUnifiedCardActionBar === 'function')
            ? window.AarogyamETailer.buildUnifiedCardActionBar({
                contactId: 'net_' + rMob,
                mobile: rMob,
                remarkJs: `window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(rMob)}')`,
                waJs: `window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escHtml(rMob)}')`
              })
            : `<div class="ai-card-action-bar">
                <a href="tel:${escHtml(rMob)}" class="ai-card-action-btn ai-card-action-btn--call">📞 कॉल</a>
                <button type="button" onclick="window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(rMob)}')" class="ai-card-action-btn ai-card-action-btn--remark">📝 रिमार्क</button>
                <button type="button" onclick="window.AarogyamTeamNetwork.openMemberDetailModal('${escHtml(rMob)}')" class="ai-card-action-btn ai-card-action-btn--history">📜 हिस्ट्री</button>
                <button type="button" onclick="window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escHtml(rMob)}')" class="ai-card-action-btn ai-card-action-btn--wa">💬 WhatsApp</button>
              </div>`;
          return `
            <div style="background:#ffffff;border:1.5px solid #cbd5e1;border-left:4px solid #16a34a;border-radius:10px;padding:10px 12px;margin-bottom:8px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:800;font-size:0.92rem;color:#0f172a;">${escHtml(r.member_name)} <span style="font-size:0.72rem;color:#475569;font-weight:700;">(${escHtml(r.company_distributor_id || rMob)})</span></div>
                  <div style="font-size:0.76rem;color:#334155;font-weight:700;margin-top:2px;">
                    📱 ${escHtml(rMob)} • ${r.team_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'} • 👥 Direct: <strong>${dirCnt}</strong>${fullCnt > dirCnt ? ` (कुल: ${fullCnt})` : ''}
                  </div>
                  <div style="font-size:0.76rem;font-weight:800;margin-top:3px;">
                    <span style="color:#0052cc;">🎯 टीम: ₹${tt.toLocaleString('hi-IN')}</span>${retT > 0 ? ` • <span style="color:#15803d;">🛍️ Retail: ₹${retT.toLocaleString('hi-IN')}</span>` : ''}${propT > (tt + retT) ? ` <span style="color:#d97706;">(📩₹${propT.toLocaleString('hi-IN')})</span>` : ''} • <span style="color:#15803d;">🏆 ₹${(ta + retA).toLocaleString('hi-IN')}</span>
                  </div>
                </div>
                ${dirCnt > 0 ? `<button type="button" onclick="window.AarogyamTeamNetwork.drillGenerationTree('${escHtml(rMob)}','${escHtml(r.member_name)}','${escHtml(r.company_distributor_id || '')}')" style="background:#15803d;color:#fff;border:none;padding:6px 10px;border-radius:7px;font-size:0.74rem;font-weight:800;cursor:pointer;flex-shrink:0;">नीचे खोलें (${dirCnt}) ➔</button>` : ''}
              </div>
              ${actionBar}
            </div>
          `;
        }).join('');

    const pagerHtml = totalGenPages > 1 ? `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 10px;">
        <button type="button" onclick="window.AarogyamTeamNetwork.setGenListPage(${genListPage - 1})" ${genListPage <= 1 ? 'disabled' : ''}
          style="background:${genListPage <= 1 ? '#e2e8f0' : '#0f172a'};color:${genListPage <= 1 ? '#94a3b8' : '#fff'};border:none;padding:6px 10px;border-radius:6px;font-size:0.74rem;font-weight:800;cursor:pointer;">⬅️ पिछला 10</button>
        <span style="font-size:0.75rem;font-weight:800;color:#334155;">पेज ${genListPage} / ${totalGenPages} (कुल ${totalGenItems})</span>
        <button type="button" onclick="window.AarogyamTeamNetwork.setGenListPage(${genListPage + 1})" ${genListPage >= totalGenPages ? 'disabled' : ''}
          style="background:${genListPage >= totalGenPages ? '#e2e8f0' : '#0f172a'};color:${genListPage >= totalGenPages ? '#94a3b8' : '#fff'};border:none;padding:6px 10px;border-radius:6px;font-size:0.74rem;font-weight:800;cursor:pointer;">अगला 10 ➡️</button>
      </div>
    ` : `<div style="font-size:0.72rem;color:#64748b;font-weight:700;text-align:center;margin-top:4px;">कुल ${totalGenItems} साथी दिख रहे हैं (10 प्रति पेज)</div>`;

    mount.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:9px;padding:8px 10px;margin-bottom:8px;">
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:5px;">${crumbsHtml.join('')}</div>
        <button type="button" onclick="window.AarogyamTeamNetwork.downloadGenerationCsv('${escHtml(curFocus.mobile)}')"
          style="background:#0f172a;color:#fff;border:none;padding:6px 11px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;">📥 Download सूची</button>
      </div>
      ${rowsHtml}
      ${pagerHtml}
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

    const filtered = (activeChildren || []).filter(filterNodeTabOnly);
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
        treeCacheByParent.set(x.member_mobile, normalizeLoadedChildren(kids));
      })).then(() => {
        const curChildren = getActiveFocusChildren(latestSnapshot?.direct_children);
        if (activeTreeViewMode === 'binary_tree' && document.getElementById('tnTeamTreeNodesList')) {
          renderNetsurfBinaryTreeView(document.getElementById('tnTeamTreeNodesList'), curChildren);
        }
        if (document.getElementById('tnEntryTreeMount')) {
          renderNetsurfBinaryTreeView(document.getElementById('tnEntryTreeMount'), curChildren);
        }
      });
    }

    const fmtShortRs = (val) => {
      const n = Math.round(Number(val) || 0);
      if (n >= 10000000) return `₹${(n / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
      if (n >= 100000) return `₹${(n / 100000).toFixed(1).replace(/\.0$/, '')}L`;
      if (n >= 1000) return `₹${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
      return `₹${n}`;
    };

    const renderCompactRing = (stMeta) => {
      const r = 13;
      const circ = 2 * Math.PI * r;
      const pct = Math.max(0, Math.min(100, Number(stMeta.pct) || 0));
      const dash = ((pct / 100) * circ).toFixed(1);
      return `
        <svg class="tn-ring-svg" width="34" height="34" viewBox="0 0 34 34">
          <circle cx="17" cy="17" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="3.2"></circle>
          <circle cx="17" cy="17" r="${r}" fill="none" stroke="${stMeta.color}" stroke-width="3.2"
            stroke-dasharray="${dash} ${circ.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 17 17)"></circle>
          <text x="17" y="20.5" text-anchor="middle" font-size="8.2" font-weight="800" fill="#0f172a">${pct}%</text>
        </svg>
      `;
    };

    // UNIFORM NETSURF-STYLE EQUAL-SIZE CARD ACROSS LEVEL 0 (TOP 1), LEVEL 1 (MIDDLE 2) & LEVEL 2 (BOTTOM 4)
    const renderUniformNetCard = (node, depthLbl, parentMob, parentName, parentCid, slotSide, isRootTop = false) => {
      if (!node) {
        return `
          <div onclick="window.AarogyamTeamNetwork.openQuickBinaryJoinModal('${escHtml(parentMob)}','${escHtml(parentName)}','${escHtml(parentCid)}','${slotSide}')"
            class="tn-grand-card"
            style="cursor:pointer;background:#f8fafc;border:1.4px dashed ${slotSide === 'team_2' ? '#3b82f6' : '#16a34a'};border-radius:7px;padding:6px 3px;text-align:center;min-height:94px;display:flex;flex-direction:column;justify-content:center;align-items:center;">
            <div style="font-size:15px;line-height:1;">➕</div>
            <div style="font-size:clamp(8.5px,2.2vw,10.5px);font-weight:800;color:${slotSide === 'team_2' ? '#1d4ed8' : '#15803d'};margin-top:4px;line-height:1.15;word-break:break-word;">
              ${slotSide === 'team_2' ? 'T2 (Weaker)' : 'T1 (Power)'}
            </div>
            <div style="font-size:clamp(7.5px,2vw,9px);color:#64748b;font-weight:700;margin-top:2px;">जोड़ें</div>
          </div>
        `;
      }
      const stMeta = getNodeStatusMeta(node);
      const totT = getWorkingTargetAmount(node);
      const totA = getWorkingAchievementAmount(node);
      const rankTag = isRootTop ? `R•${depthLbl}` : (node.is_cabinet ? 'CAB' : (node.team_category === 'generation' ? 'GEN' : 'ETL'));
      const dlCount = Number(node.direct_children_count) || 0;

      return `
        <div onclick="window.AarogyamTeamNetwork.openBinaryActionHubModal('${escHtml(node.member_mobile)}')"
          class="tn-grand-card"
          style="cursor:pointer;background:#ffffff;border:1.5px solid ${stMeta.color};border-radius:7px;padding:0;text-align:center;min-height:94px;display:flex;flex-direction:column;justify-content:space-between;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:2.5px 3px 0 3px;gap:2px;">
            <span style="background:${stMeta.color};color:#fff;border-radius:3px;padding:0.5px 3.5px;font-size:clamp(7.5px,2vw,9px);font-weight:800;line-height:1.3;flex-shrink:0;">${rankTag}</span>
            ${dlCount > 0 && !isRootTop
              ? `<button type="button" onclick="event.stopPropagation();window.AarogyamTeamNetwork.drillIntoTreeNode('${escHtml(node.member_mobile)}','${escHtml(node.member_name)}','${escHtml(node.company_distributor_id || '')}')" style="background:#0f172a;color:#fff;border:none;border-radius:3px;padding:0.5px 3.5px;font-size:clamp(7.5px,2vw,9px);font-weight:800;line-height:1.3;cursor:pointer;flex-shrink:0;">🔍+${dlCount}</button>`
              : `<span style="font-size:9px;line-height:1;flex-shrink:0;">${stMeta.icon}</span>`}
          </div>
          <div style="padding:2px 2px 1px 2px;">
            ${renderCompactRing(stMeta)}
            <div style="font-size:clamp(8.5px,2.35vw,11px);font-weight:800;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;line-height:1.15;">${escHtml(node.member_name)}</div>
            <div style="font-size:clamp(7.8px,2.1vw,9.8px);font-weight:800;color:#0052cc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;">🎯${fmtShortRs(totT)}${totA > 0 ? ` <span style="color:#15803d;">🏆${fmtShortRs(totA)}</span>` : ''}</div>
          </div>
          <div style="background:${stMeta.color};color:#fff;font-size:clamp(7.5px,2.1vw,9.5px);font-weight:800;padding:2px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:0.1px;">
            ${escHtml(node.company_distributor_id || node.member_mobile)}
          </div>
        </div>
      `;
    };

    const leftKids = leftPrimary ? (treeCacheByParent.get(leftPrimary.member_mobile) || []) : [];
    const rightKids = rightPrimary ? (treeCacheByParent.get(rightPrimary.member_mobile) || []) : [];
    const lLeft = leftKids.find(x => x.team_side !== 'team_2') || null;
    const lRight = leftKids.find(x => x.team_side === 'team_2') || null;
    const rLeft = rightKids.find(x => x.team_side !== 'team_2') || null;
    const rRight = rightKids.find(x => x.team_side === 'team_2') || null;

    mount.innerHTML = `
      <div class="tn-pyramid-wrap">
        ${focusBreadcrumb.length > 0 ? `<div style="display:flex;align-items:center;flex-wrap:wrap;gap:5px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:7px;padding:6px 8px;margin-bottom:8px;">${pathPills.join('')}</div>` : ''}
        <!-- CLEAN TREE VIEWER HEADER (GENERATION TREE + VIEW PATH TRACKER) -->
        <div style="background:#1e293b;color:#fff;border-radius:7px;padding:7px 10px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
          <button type="button" onclick="window.AarogyamTeamNetwork.openGenerationTreeModal('${escHtml(curFocus.member_mobile)}')"
            style="background:transparent;border:none;color:#ffffff;font-size:0.80rem;font-weight:800;letter-spacing:0.2px;cursor:pointer;padding:0;text-decoration:underline;">
            Generation Tree
          </button>
          <button type="button" onclick="window.AarogyamTeamNetwork.openPathTrackerModal()"
            style="background:transparent;border:none;color:#fde047;text-decoration:underline;font-size:0.76rem;font-weight:800;cursor:pointer;padding:0;">
            View Path Tracker
          </button>
        </div>

        <!-- LEVEL 0: TOP 1 NODE (SAME UNIFORM NETSURF CARD SIZE AS LEVEL 1 & LEVEL 2) -->
        <div class="tn-l0-box">
          ${renderUniformNetCard(curFocus, `L${baseDepth}`, curFocus.member_mobile, curFocus.member_name, curFocus.company_distributor_id || '', 'team_1', true)}
        </div>

        <!-- SYMMETRICAL DOTTED T-CONNECTOR (TOP 1 -> MIDDLE 2) -->
        <div class="tn-conn-dot">−</div>
        <div style="display:flex;flex-direction:column;align-items:center;margin:0;">
          <div style="width:1.5px;height:10px;border-left:1.5px dotted #64748b;"></div>
          <div style="width:50%;height:12px;border-top:1.5px dotted #64748b;border-left:1.5px dotted #64748b;border-right:1.5px dotted #64748b;"></div>
        </div>

        <!-- LEVEL +1 ROW (MIDDLE 2) & LEVEL +2 ROW (BOTTOM 4 SIDE BY SIDE, ALL EQUAL SIZE) -->
        <div class="tn-l1-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;">
          <div class="tn-l1-col">
            <div style="text-align:center;font-size:clamp(8.5px,2.2vw,10.5px);font-weight:800;color:#92400e;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">💪 Team 1${t1Kids.length > 1 ? ` (+${t1Kids.length - 1})` : ''}</div>
            <div class="tn-l1-mid-box">
              ${renderUniformNetCard(leftPrimary, `L${baseDepth + 1}`, curFocus.member_mobile, curFocus.member_name, curFocus.company_distributor_id || '', 'team_1', false)}
            </div>
            ${leftPrimary ? `
              <div class="tn-conn-dot">−</div>
              <div style="display:flex;flex-direction:column;align-items:center;">
                <div style="width:1.5px;height:8px;border-left:1.5px dotted #64748b;"></div>
                <div style="width:50%;height:10px;border-top:1.5px dotted #64748b;border-left:1.5px dotted #64748b;border-right:1.5px dotted #64748b;"></div>
              </div>
              <div class="tn-grand-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;">
                ${renderUniformNetCard(lLeft, `L${baseDepth + 2}`, leftPrimary.member_mobile, leftPrimary.member_name, leftPrimary.company_distributor_id || '', 'team_1', false)}
                ${renderUniformNetCard(lRight, `L${baseDepth + 2}`, leftPrimary.member_mobile, leftPrimary.member_name, leftPrimary.company_distributor_id || '', 'team_2', false)}
              </div>
            ` : ''}
          </div>
          <div class="tn-l1-col">
            <div style="text-align:center;font-size:clamp(8.5px,2.2vw,10.5px);font-weight:800;color:#1e40af;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">⚡ Team 2${t2Kids.length > 1 ? ` (+${t2Kids.length - 1})` : ''}</div>
            <div class="tn-l1-mid-box">
              ${renderUniformNetCard(rightPrimary, `L${baseDepth + 1}`, curFocus.member_mobile, curFocus.member_name, curFocus.company_distributor_id || '', 'team_2', false)}
            </div>
            ${rightPrimary ? `
              <div class="tn-conn-dot">−</div>
              <div style="display:flex;flex-direction:column;align-items:center;">
                <div style="width:1.5px;height:8px;border-left:1.5px dotted #64748b;"></div>
                <div style="width:50%;height:10px;border-top:1.5px dotted #64748b;border-left:1.5px dotted #64748b;border-right:1.5px dotted #64748b;"></div>
              </div>
              <div class="tn-grand-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;">
                ${renderUniformNetCard(rLeft, `L${baseDepth + 2}`, rightPrimary.member_mobile, rightPrimary.member_name, rightPrimary.company_distributor_id || '', 'team_1', false)}
                ${renderUniformNetCard(rRight, `L${baseDepth + 2}`, rightPrimary.member_mobile, rightPrimary.member_name, rightPrimary.company_distributor_id || '', 'team_2', false)}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function collectTreeSearchPool() {
    const myMob = getUserMobile();
    const byMob = new Map();
    const mergeNode = (row, extra) => {
      if (!row || !row.member_mobile) return;
      const m = cleanMob10(row.member_mobile);
      if (m.length !== 10) return;
      const prev = byMob.get(m) || {};
      byMob.set(m, Object.assign({}, prev, row, allDescendantsTargetsMap.get(m) || {}, extra || {}));
    };
    if (myMob.length === 10) {
      mergeNode({
        member_mobile: myMob,
        member_name: latestSnapshot?.self_node?.member_name || getUserDisplayName(),
        company_distributor_id: latestSnapshot?.self_node?.company_distributor_id || '',
        member_share_id: getUserShareId(),
        team_side: 'self'
      }, { _isSelf: true });
    }
    (latestSnapshot?.direct_children || []).forEach(c => mergeNode(c));
    (latestSnapshot?.g1_members || []).forEach(g => mergeNode(g));
    for (const arr of treeCacheByParent.values()) {
      (Array.isArray(arr) ? arr : []).forEach(x => mergeNode(x));
    }
    if (Array.isArray(allDescendantsCache)) {
      allDescendantsCache.forEach(d => mergeNode(d));
    }
    for (const sr of serverSearchCacheMap.values()) {
      mergeNode(sr);
    }
    return { myMob, byMob, list: Array.from(byMob.values()) };
  }

  function matchAndScoreTreeCandidates(list, query) {
    const q = String(query || '').trim();
    if (q.length < 2) return [];
    const low = q.toLowerCase();
    const compact = low.replace(/\s+/g, '');
    const qDigits = q.replace(/\D/g, '');
    const qMob10 = cleanMob10(q);

    const scored = [];
    (list || []).forEach(d => {
      const name = String(d.member_name || '').trim();
      const nameLow = name.toLowerCase();
      const cid = String(d.company_distributor_id || '').trim();
      const cidLow = cid.toLowerCase();
      const cidCompact = cidLow.replace(/\s+/g, '');
      const sid = String(d.member_share_id || '').trim();
      const sidLow = sid.toLowerCase();
      const mob = cleanMob10(d.member_mobile);

      let score = 0;
      if ((cidLow && cidLow === low) || (cidCompact && cidCompact === compact) || (sidLow && sidLow === low) || (qMob10.length === 10 && mob === qMob10)) {
        score = 100;
      } else if (nameLow && nameLow === low) {
        score = 90;
      } else if ((cidLow && cidLow.startsWith(low)) || (sidLow && sidLow.startsWith(low)) || (qDigits.length >= 3 && mob.startsWith(qDigits)) || (nameLow && nameLow.startsWith(low))) {
        score = 70;
      } else if (
        (nameLow && nameLow.includes(low)) ||
        (cidLow && cidLow.includes(low)) ||
        (cidCompact && cidCompact.includes(compact)) ||
        (sidLow && sidLow.includes(low)) ||
        (qDigits.length >= 3 && mob.includes(qDigits))
      ) {
        score = 40;
      }
      if (score > 0) {
        scored.push({ node: d, score });
      }
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (Boolean(a.node._isSelf) !== Boolean(b.node._isSelf)) return a.node._isSelf ? 1 : -1;
      return String(a.node.member_name || '').localeCompare(String(b.node.member_name || ''), 'hi');
    });
    return scored.map(x => x.node);
  }

  let liveTreeSearchFetchPending = false;
  let lastServerTreeSearchKey = '';
  function renderLiveTreeSearchMatches(query, mountId, sourceTag) {
    const box = document.getElementById(mountId);
    if (!box) return [];
    const q = String(query || '').trim();
    if (q.length < 2) {
      box.innerHTML = '';
      return [];
    }

    const srKey = q.toLowerCase();
    if (!Array.isArray(allDescendantsCache) && !liveTreeSearchFetchPending && lastServerTreeSearchKey !== srKey) {
      liveTreeSearchFetchPending = true;
      lastServerTreeSearchKey = srKey;
      searchDownlineMembersServer({ query: q, limit: 12 }).then(res => {
        if (res && Array.isArray(res.rows)) {
          res.rows.forEach(r => {
            const norm = normalizeWorkingRollup(r);
            const mm = cleanMob10(r.member_mobile);
            if (mm.length === 10) {
              serverSearchCacheMap.set(mm, norm);
              allDescendantsTargetsMap.set(mm, norm);
            }
          });
          return true; // Server RPC succeeded at lakh-scale — do NOT download full downline table!
        }
        return fetchAllDescendantsWithTargets(false);
      }).then(() => {
        liveTreeSearchFetchPending = false;
        const inputEl = document.getElementById(sourceTag === 'entry' ? 'tnEntryTreeSearch' : 'tnRadarTreeSearchInput');
        if (inputEl && String(inputEl.value || '').trim().length >= 2) {
          renderLiveTreeSearchMatches(inputEl.value, mountId, sourceTag);
        }
      }).catch(() => { liveTreeSearchFetchPending = false; });
    }

    const { list } = collectTreeSearchPool();
    const matches = matchAndScoreTreeCandidates(list, q);
    if (matches.length === 0) {
      box.innerHTML = `<div style="background:#fff7ed;border:1px solid #fdba74;border-radius:8px;padding:7px 10px;font-size:0.78rem;font-weight:800;color:#9a3412;">${!Array.isArray(allDescendantsCache) ? '⏳ डाउनलाइन में खोजा जा रहा है...' : '⚠️ कोई मिलता-जुलता सदस्य नहीं मिला — पूरा नाम, मोबाइल या Netsurf ID लिखकर 🔍 खोलें दबाएँ।'}</div>`;
      return [];
    }

    const slice = matches.slice(0, 12);
    box.innerHTML = `
      <div style="background:#f8fafc;border:1.5px solid #0284c7;border-radius:10px;padding:7px;max-height:240px;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.72rem;font-weight:900;color:#0369a1;margin-bottom:5px;">
          <span>🎯 ${matches.length} साथी मिले (टैप करके Tree खोलें):</span>
          ${matches.length > 12 ? `<span>शीर्ष 12</span>` : ''}
        </div>
        ${slice.map(m => {
          const mob = cleanMob10(m.member_mobile);
          const cid = m.company_distributor_id || m.member_share_id || '';
          const sideLbl = m._isSelf ? '🏠 आप' : (m.team_side === 'team_2' ? '⚡ T2' : '💪 T1');
          return `
            <div onclick="window.AarogyamTeamNetwork.focusTreeMemberByMobile('${escHtml(mob)}','${escHtml(sourceTag || 'radar')}')"
              style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;margin-bottom:5px;cursor:pointer;">
              <div style="min-width:0;flex:1;">
                <div style="font-size:0.82rem;font-weight:900;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(m.member_name || mob)} <span style="font-size:0.70rem;color:#0369a1;">${sideLbl}</span></div>
                <div style="font-size:0.72rem;font-weight:700;color:#475569;">${cid ? `💼 ${escHtml(cid)} • ` : ''}📱 ${escHtml(mob)}</div>
              </div>
              <span style="background:#0284c7;color:#fff;padding:5px 9px;border-radius:6px;font-size:0.72rem;font-weight:900;white-space:nowrap;">🌳 खोलें</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
    return matches;
  }

  function buildFocusPathToMember(targetMob, myMob, byMob) {
    const cleanTarget = cleanMob10(targetMob);
    const match = byMob.get(cleanTarget);
    if (!match || cleanTarget === myMob) return [];

    // Primary path via upline_chain
    const chain = Array.isArray(match.upline_chain) ? match.upline_chain : [];
    const myIdx = chain.findIndex(el => cleanMob10(el && el.mobile) === myMob);
    if (myIdx >= 0) {
      const pathNodes = [];
      for (let i = myIdx - 1; i >= 0; i--) {
        const mMob = cleanMob10(chain[i].mobile);
        if (!mMob || mMob === myMob) continue;
        const found = byMob.get(mMob);
        pathNodes.push({ mobile: mMob, name: found?.member_name || mMob, cid: found?.company_distributor_id || '' });
      }
      pathNodes.push({ mobile: cleanTarget, name: match.member_name || cleanTarget, cid: match.company_distributor_id || '' });
      return pathNodes;
    }

    // Fallback path via walking upline_mobile backwards up to myMob
    const rev = [];
    const seen = new Set([cleanTarget]);
    let cur = match;
    let steps = 0;
    while (cur && steps < 60) {
      steps++;
      rev.push({ mobile: cleanMob10(cur.member_mobile), name: cur.member_name || cur.member_mobile, cid: cur.company_distributor_id || '' });
      const up = cleanMob10(cur.upline_mobile);
      if (!up || up === myMob) break;
      if (seen.has(up)) break;
      seen.add(up);
      cur = byMob.get(up);
    }
    return rev.reverse();
  }

  function buildGenPathToMember(targetMob, myMob, byMob) {
    const cleanTarget = cleanMob10(targetMob);
    const match = byMob.get(cleanTarget);
    if (!match || cleanTarget === myMob) return [];
    const rev = [];
    const seen = new Set([cleanTarget]);
    let cur = match;
    let steps = 0;
    while (cur && steps < 60) {
      steps++;
      rev.push({ mobile: cleanMob10(cur.member_mobile), name: cur.member_name || cur.member_mobile, cid: cur.company_distributor_id || '' });
      const sp = cleanMob10(cur.gen1_sponsor_mobile);
      if (!sp || sp === myMob) break;
      if (seen.has(sp)) break;
      seen.add(sp);
      cur = byMob.get(sp);
    }
    return rev.reverse();
  }

  async function focusTreeMemberByMobile(targetMob, sourceTag, keepMatchesList) {
    const cleanTarget = cleanMob10(targetMob);
    if (!cleanTarget || cleanTarget.length !== 10) return false;
    try {
      if (!latestSnapshot) await fetchMyRadarSnapshot(false);
      if (!Array.isArray(allDescendantsCache) && !serverSearchCacheMap.has(cleanTarget)) {
        const sRes = await searchDownlineMembersServer({ query: cleanTarget, limit: 5 }).catch(() => null);
        if (sRes && Array.isArray(sRes.rows)) {
          sRes.rows.forEach(r => {
            const norm = normalizeWorkingRollup(r);
            const mm = cleanMob10(r.member_mobile);
            if (mm.length === 10) {
              serverSearchCacheMap.set(mm, norm);
              allDescendantsTargetsMap.set(mm, norm);
            }
          });
        } else {
          await fetchAllDescendantsWithTargets(false);
        }
      }
    } catch (_) { }

    const { myMob, byMob } = collectTreeSearchPool();
    const match = byMob.get(cleanTarget);
    if (!match) {
      toast('⚠️ यह साथी आपकी डाउनलाइन में नहीं मिला।', 'warning');
      return false;
    }

    if (cleanTarget === myMob) {
      focusBreadcrumb = [];
      genTreeBreadcrumb = [];
      activeTreeSearch = '';
      treePage = 1;
      genListPage = 1;
      if (latestSnapshot) {
        renderTreeNodes(latestSnapshot.direct_children);
        if (document.getElementById('tnEntryTreeMount')) {
          renderNetsurfBinaryTreeView(document.getElementById('tnEntryTreeMount'), getActiveFocusChildren(latestSnapshot.direct_children));
        }
      }
      if (!keepMatchesList) {
        const m1 = document.getElementById('tnRadarTreeSearchMatches');
        const m2 = document.getElementById('tnEntryTreeSearchMatches');
        if (m1) m1.innerHTML = '';
        if (m2) m2.innerHTML = '';
      }
      toast('🏠 आपकी मुख्य ID का Tree खुल गया!', 'success');
      return true;
    }

    const pathNodes = buildFocusPathToMember(cleanTarget, myMob, byMob);
    focusBreadcrumb = pathNodes;
    genTreeBreadcrumb = buildGenPathToMember(cleanTarget, myMob, byMob);
    activeTreeSearch = '';
    treePage = 1;
    genListPage = 1;

    await drillIntoTreeNode(cleanTarget, match.member_name, match.company_distributor_id || '');
    if (!keepMatchesList) {
      const m1 = document.getElementById('tnRadarTreeSearchMatches');
      const m2 = document.getElementById('tnEntryTreeSearchMatches');
      if (m1) m1.innerHTML = '';
      if (m2) m2.innerHTML = '';
    }
    const targetMount = document.getElementById(sourceTag === 'entry' ? 'tnEntryTreeMount' : 'tnTeamTreeNodesList');
    if (targetMount && typeof targetMount.scrollIntoView === 'function') {
      try { targetMount.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) { }
    }
    toast(`🌳 ${match.member_name || cleanTarget} (${match.company_distributor_id || cleanTarget}) का Tree खुल गया!`, 'success');
    return true;
  }

  function handleEntryTreeSearchInput(query) {
    renderLiveTreeSearchMatches(query, 'tnEntryTreeSearchMatches', 'entry');
  }

  function clearTreeSearch(sourceTag) {
    activeTreeSearch = '';
    treePage = 1;
    genListPage = 1;
    const radarInp = document.getElementById('tnRadarTreeSearchInput');
    const entryInp = document.getElementById('tnEntryTreeSearch');
    if (sourceTag === 'entry') {
      if (entryInp) entryInp.value = '';
      const m2 = document.getElementById('tnEntryTreeSearchMatches');
      if (m2) m2.innerHTML = '';
      jumpToBreadcrumb(-1);
    } else {
      if (radarInp) radarInp.value = '';
      const m1 = document.getElementById('tnRadarTreeSearchMatches');
      if (m1) m1.innerHTML = '';
      jumpToBreadcrumb(-1);
      genTreeBreadcrumb = [];
      if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
    }
  }

  async function searchBinaryTreeRef(query, sourceTag) {
    const raw = query !== undefined && query !== null
      ? query
      : ((document.getElementById(sourceTag === 'entry' ? 'tnEntryTreeSearch' : 'tnRadarTreeSearchInput') || {}).value || '');
    const q = String(raw || '').trim();
    if (q.length < 2) {
      toast('⚠️ खोजने के लिए कम से कम 2 अक्षर, मोबाइल नंबर या Netsurf ID लिखें।', 'warning');
      return;
    }
    try {
      if (!latestSnapshot) await fetchMyRadarSnapshot(false);
      await fetchAllDescendantsWithTargets(false);

      let { list } = collectTreeSearchPool();
      let matches = matchAndScoreTreeCandidates(list, q);

      if (matches.length === 0) {
        // Retry once with forceCloud in case member was newly joined or cache is stale
        await fetchMyRadarSnapshot(true).catch(() => null);
        await fetchAllDescendantsWithTargets(true).catch(() => []);
        list = collectTreeSearchPool().list;
        matches = matchAndScoreTreeCandidates(list, q);
      }

      if (matches.length === 0) {
        toast('⚠️ इस नाम / मोबाइल / Netsurf ID से आपकी डाउनलाइन में कोई साथी नहीं मिला।', 'warning');
        return;
      }

      const mountId = sourceTag === 'entry' ? 'tnEntryTreeSearchMatches' : 'tnRadarTreeSearchMatches';
      if (matches.length > 1) {
        renderLiveTreeSearchMatches(q, mountId, sourceTag || 'radar');
      }
      await focusTreeMemberByMobile(matches[0].member_mobile, sourceTag || 'radar', matches.length > 1);
    } catch (_) { }
  }

  function openPathTrackerModal() {
    let modal = document.getElementById('tnPathTrackerModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnPathTrackerModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const selfCid = latestSnapshot?.self_node?.company_distributor_id || getUserMobile() || 'ROOT';
    const selfName = latestSnapshot?.self_node?.member_name || getUserDisplayName();
    const steps = [{ mobile: getUserMobile(), name: selfName, cid: selfCid, idx: -1 }].concat(
      focusBreadcrumb.map((b, i) => ({ mobile: b.mobile, name: b.name, cid: b.cid || b.mobile, idx: i }))
    );
    modal.innerHTML = `
      <div style="background:#000000;border:2px solid #475569;border-radius:12px;width:100%;max-width:340px;overflow:hidden;color:#fff;max-height:86vh;display:flex;flex-direction:column;">
        <div style="background:#1e293b;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;">
          <strong style="font-size:0.90rem;letter-spacing:0.4px;">PATH TRACKER</strong>
          <button type="button" onclick="document.getElementById('tnPathTrackerModal').style.display='none'" style="background:transparent;color:#fde047;border:none;font-size:0.86rem;font-weight:900;cursor:pointer;text-decoration:underline;">Close</button>
        </div>
        <div style="padding:12px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;">
          ${steps.map((s, pos) => `
            <button type="button" onclick="document.getElementById('tnPathTrackerModal').style.display='none';window.AarogyamTeamNetwork.jumpToBreadcrumb(${s.idx})"
              style="width:100%;background:${pos === steps.length - 1 ? '#2563eb' : '#334155'};color:#ffffff;border:1px solid ${pos === steps.length - 1 ? '#60a5fa' : '#475569'};border-radius:6px;padding:9px 10px;text-align:center;font-weight:900;font-size:0.84rem;cursor:pointer;">
              <div>${escHtml(s.cid || s.mobile)}</div>
              <div style="font-size:0.68rem;color:#cbd5e1;font-weight:700;">${escHtml(s.name)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  function openBinaryActionHubModal(mob) {
    ensureUniversalTreeStyles();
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
      document.body.appendChild(modal);
    }
    modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(15,23,42,0.42);backdrop-filter:blur(4px);z-index:2147483647;align-items:center;justify-content:center;padding:12px;';
    const cid = m.company_distributor_id || m.member_mobile;
    const escMob = escHtml(m.member_mobile);
    const escName = escHtml(m.member_name);
    const escCid = escHtml(cid);
    const cleanM = cleanMob10(m.member_mobile);
    const khataUrl = `/pages/myteam-bahikhata.html?openCustomer=${encodeURIComponent(cleanM)}&autofillMobile=${encodeURIComponent(cleanM)}&autofillName=${encodeURIComponent(m.member_name || '')}&openAddParty=1`;

    modal.innerHTML = `
      <div class="tn-wheel-wrap">
        <button type="button" class="tn-wheel-bubble tn-wb-1"
          onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.handleWheelAddEtailerClick('${escMob}')">
          Add New<br>E-tailer
        </button>
        <button type="button" class="tn-wheel-bubble tn-wb-2"
          onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.openConsumerListModal('${escMob}')">
          Consumer<br>List
        </button>
        <button type="button" class="tn-wheel-bubble tn-wb-3"
          onclick="document.getElementById('tnBinaryHubModal').style.display='none';${isSelf ? 'window.AarogyamETailer && window.AarogyamETailer.openRadarTargetModal()' : `window.AarogyamTeamNetwork.openMemberDetailModal('${escMob}')`}">
          Target /<br>Freeze
        </button>
        <button type="button" class="tn-wheel-bubble tn-wb-4"
          onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.openGenerationTreeModal('${escMob}')">
          Generation<br>Tree
        </button>
        <button type="button" class="tn-wheel-bubble tn-wb-5"
          onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.openQuickDiaryAddFromTree('${escMob}')">
          Add Survey<br>/ Diary
        </button>
        <button type="button" class="tn-wheel-bubble tn-wb-6"
          onclick="window.location.href='${khataUrl}'">
          Add Bahi<br>Khata
        </button>

        <div class="tn-wheel-center">
          <div style="font-size:0.82rem;font-weight:900;color:#fde047;">${escCid}</div>
          <div style="font-size:0.74rem;font-weight:800;color:#ffffff;margin:2px 0;line-height:1.2;">${escName}</div>
          <div style="display:flex;gap:5px;justify-content:center;margin-top:6px;">
            <button type="button" onclick="document.getElementById('tnBinaryHubModal').style.display='none';window.AarogyamTeamNetwork.setTreeViewModeAndBinaryDrill('${escMob}','${escName}','${escCid}')"
              style="background:#2563eb;color:#fff;border:none;padding:4px 8px;border-radius:6px;font-size:0.68rem;font-weight:800;cursor:pointer;">Tree</button>
            <button type="button" onclick="document.getElementById('tnBinaryHubModal').style.display='none'"
              style="background:#ffffff;color:#0f172a;border:none;padding:4px 8px;border-radius:6px;font-size:0.68rem;font-weight:800;cursor:pointer;">Close</button>
          </div>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  async function handleWheelAddEtailerClick(mob) {
    const clean = cleanMob10(mob);
    if (!clean) return;
    const isSelf = clean === getUserMobile();
    const m = isSelf
      ? Object.assign({
          member_mobile: getUserMobile(),
          member_name: latestSnapshot?.self_node?.member_name || getUserDisplayName(),
          company_distributor_id: latestSnapshot?.self_node?.company_distributor_id || ''
        }, latestSnapshot?.self_target || {})
      : findMemberInLoadedState(clean);
    if (!m) return;
    const cid = m.company_distributor_id || clean;

    let kids = isSelf ? (latestSnapshot?.direct_children || []) : treeCacheByParent.get(clean);
    if (!Array.isArray(kids)) {
      try {
        const rows = await callRpc('fn_get_downline_children', { p_parent_mobile: clean, p_cycle_key: getActiveCycleMeta().cycleKey });
        kids = Array.isArray(rows) ? rows : [];
        treeCacheByParent.set(clean, normalizeLoadedChildren(kids));
      } catch (_) { kids = []; }
    }
    const hasT1 = kids.some(k => k.team_side !== 'team_2');
    const hasT2 = kids.some(k => k.team_side === 'team_2');

    // Case 0: Neither leg taken -> allow choosing Team 1 (Power default) or Team 2
    if (!hasT1 && !hasT2) {
      openQuickBinaryJoinModal(clean, m.member_name, cid, 'team_1', { allowSideSelect: true });
      return;
    }
    // Case 1: Only ONE leg free -> auto-lock onto that free leg! Zero confusion!
    if (hasT1 !== hasT2) {
      const freeSide = !hasT1 ? 'team_1' : 'team_2';
      openQuickBinaryJoinModal(clean, m.member_name, cid, freeSide, { allowSideSelect: false, autoSingleFree: true });
      return;
    }
    // Case 2: BOTH Team 1 & Team 2 under this ID are FULL -> block direct join & jump to lowest empty leg!
    let modal = document.getElementById('tnSlotFullJumpModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnSlotFullJumpModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.84);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div style="background:#fff;border:2.5px solid #dc2626;border-radius:14px;width:100%;max-width:400px;padding:16px;color:#0f172a;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #fecaca;padding-bottom:8px;margin-bottom:10px;">
          <strong style="color:#b91c1c;font-size:0.96rem;">🔒 दोनों सीधे स्लॉट भरे हैं</strong>
          <button type="button" onclick="document.getElementById('tnSlotFullJumpModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:26px;height:26px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="font-size:0.82rem;color:#334155;font-weight:700;margin-bottom:12px;">
          <strong>${escHtml(m.member_name)} (${escHtml(cid)})</strong> के नीचे Team 1 और Team 2 दोनों सीधे स्लॉट पहले से भरे हुए हैं। कृपया नीचे चुनें कि नई ID किस टीम के <strong>सबसे निचले खाली छोर</strong> पर जोड़नी है:
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" onclick="window.AarogyamTeamNetwork.jumpToLowestFreeSlotAndOpenJoin('${escHtml(clean)}','team_1')"
            style="background:#16a34a;color:#fff;border:none;padding:11px;border-radius:9px;font-weight:900;font-size:0.86rem;cursor:pointer;">
            💪 Team 1 (Power) के सबसे निचले खाली स्थान पर जोड़ें ➔
          </button>
          <button type="button" onclick="window.AarogyamTeamNetwork.jumpToLowestFreeSlotAndOpenJoin('${escHtml(clean)}','team_2')"
            style="background:#0284c7;color:#fff;border:none;padding:11px;border-radius:9px;font-weight:900;font-size:0.86rem;cursor:pointer;">
            ⚡ Team 2 (Weaker) के सबसे निचले खाली स्थान पर जोड़ें ➔
          </button>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  async function jumpToLowestFreeSlotAndOpenJoin(parentMob, side) {
    const m = document.getElementById('tnSlotFullJumpModal');
    if (m) m.style.display = 'none';
    try {
      const res = await callRpc('fn_find_bottom_binary_slot', { p_upline_mobile: parentMob, p_team_side: side });
      if (!res || res.ok === false || !res.slot_upline_mobile) {
        alert('⚠️ खाली स्लॉट खोजने में समस्या।');
        return;
      }
      openQuickBinaryJoinModal(res.slot_upline_mobile, res.slot_upline_name, res.slot_upline_cid || res.slot_upline_mobile, side, {
        allowSideSelect: false,
        bottomFromCid: findMemberInLoadedState(parentMob)?.company_distributor_id || parentMob
      });
    } catch (err) {
      alert('⚠️ ' + err.message);
    }
  }

  async function openGenerationTreeModal(rootMob) {
    const targetMob = cleanMob10(rootMob || getUserMobile());
    let modal = document.getElementById('tnGenTreeModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnGenTreeModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:2147483647;align-items:center;justify-content:center;padding:12px;';
      document.body.appendChild(modal);
    }
    const rootObj = targetMob === getUserMobile()
      ? (latestSnapshot?.self_node || { member_mobile: targetMob, member_name: getUserDisplayName(), company_distributor_id: 'आप' })
      : (findMemberInLoadedState(targetMob) || { member_mobile: targetMob, member_name: targetMob });
    modal.innerHTML = `<div style="background:#fff;border-radius:14px;width:100%;max-width:480px;padding:16px;color:#0f172a;text-align:center;">⏳ Generation Tree लोड हो रहा है...</div>`;
    modal.style.display = 'flex';

    const allDesc = await fetchAllDescendantsWithTargets(false);
    const byMob = new Map();
    (latestSnapshot?.g1_members || []).forEach(g => byMob.set(cleanMob10(g.member_mobile), g));
    (allDesc || []).forEach(d => byMob.set(cleanMob10(d.member_mobile), d));
    const pool = Array.from(byMob.values());

    window._tnGenPool = pool;
    let genModalSearch = '';
    let genModalPage = 1;
    const GEN_MODAL_PAGE_SIZE = 10;

    const renderGenList = (spMob, searchQuery = '', pageNum = 1, applyPagination = false) => {
      const cleanSp = cleanMob10(spMob);
      const q = String(searchQuery || '').trim().toLowerCase();
      let list = q
        ? pool.filter(x =>
            (x.member_name || '').toLowerCase().includes(q) ||
            cleanMob10(x.member_mobile).includes(q) ||
            (x.company_distributor_id || '').toLowerCase().includes(q)
          )
        : pool.filter(x => cleanMob10(x.gen1_sponsor_mobile) === cleanSp);

      if (list.length === 0) {
        return `<div style="font-size:0.78rem;color:#64748b;padding:12px;background:#f8fafc;border-radius:8px;text-align:center;">${q ? 'खोज से मिलता कोई साथी नहीं मिला।' : 'इस लीडर के डायरेक्ट में अभी कोई साथी नहीं है।'}</div>`;
      }

      let slice = list;
      let pagerHtml = '';
      if (applyPagination) {
        const totalItems = list.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / GEN_MODAL_PAGE_SIZE));
        const curPage = Math.max(1, Math.min(totalPages, Number(pageNum) || 1));
        slice = list.slice((curPage - 1) * GEN_MODAL_PAGE_SIZE, curPage * GEN_MODAL_PAGE_SIZE);
        pagerHtml = totalPages > 1 ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;">
            <button type="button" data-gen-page="${curPage - 1}" class="btnTnGenModalPage" ${curPage <= 1 ? 'disabled' : ''}
              style="background:${curPage <= 1 ? '#e2e8f0' : '#0f172a'};color:${curPage <= 1 ? '#94a3b8' : '#fff'};border:none;padding:5px 9px;border-radius:6px;font-size:0.72rem;font-weight:800;cursor:pointer;">⬅️ पिछला 10</button>
            <span style="font-size:0.74rem;font-weight:800;color:#334155;">पेज ${curPage} / ${totalPages} (कुल ${totalItems})</span>
            <button type="button" data-gen-page="${curPage + 1}" class="btnTnGenModalPage" ${curPage >= totalPages ? 'disabled' : ''}
              style="background:${curPage >= totalPages ? '#e2e8f0' : '#0f172a'};color:${curPage >= totalPages ? '#94a3b8' : '#fff'};border:none;padding:5px 9px;border-radius:6px;font-size:0.72rem;font-weight:800;cursor:pointer;">अगला 10 ➡️</button>
          </div>
        ` : `<div style="font-size:0.72rem;color:#64748b;font-weight:700;text-align:center;margin-top:4px;">कुल ${totalItems} साथी (10 प्रति पेज)</div>`;
      }

      const cards = slice.map(item => {
        const mMob = cleanMob10(item.member_mobile);
        const kidsCnt = pool.filter(k => cleanMob10(k.gen1_sponsor_mobile) === mMob).length;
        const totT = getWorkingTargetAmount(item);
        const propT = Number(item.assigned_by_upline_target) || 0;
        const totA = getWorkingAchievementAmount(item);
        const legLbl = item.team_side === 'team_2' ? '⚡ T2' : '💪 T1';
        const cid = item.company_distributor_id || mMob;
        return `
          <div style="border:1.5px solid #cbd5e1;border-left:4px solid #16a34a;border-radius:10px;padding:9px;margin-bottom:7px;background:#ffffff;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <div>
                <strong style="font-size:0.88rem;color:#0f172a;">${escHtml(item.member_name)}</strong>
                <div style="font-size:0.72rem;color:#475569;font-weight:700;">💼 ${escHtml(cid)} • 📱 ${escHtml(mMob)} • ${legLbl}</div>
              </div>
              <div style="text-align:right;font-size:0.74rem;font-weight:800;">
                <div style="color:#0052cc;">🎯 ₹${totT.toLocaleString('hi-IN')}${propT > totT ? ` <span style="color:#d97706;">(📩₹${propT.toLocaleString('hi-IN')})</span>` : ''}</div>
                <div style="color:#15803d;">🏆 ₹${totA.toLocaleString('hi-IN')}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;margin-top:7px;flex-wrap:wrap;">
              ${kidsCnt > 0 ? `<button type="button" onclick="window.AarogyamTeamNetwork.toggleGenModalBranch(this,'${escHtml(mMob)}',0)" style="background:#eab308;color:#0f172a;border:none;padding:5px 10px;border-radius:6px;font-size:0.74rem;font-weight:800;cursor:pointer;">👥 टीम देखें (${kidsCnt})</button>` : ''}
              <button type="button" onclick="document.getElementById('tnGenTreeModal').style.display='none';window.AarogyamTeamNetwork.searchBinaryTreeRef('${escHtml(mMob)}')" style="background:#2563eb;color:#fff;border:none;padding:5px 9px;border-radius:6px;font-size:0.72rem;font-weight:800;cursor:pointer;">Binary Tree</button>
              <a href="https://wa.me/91${escHtml(mMob)}" target="_blank" style="background:#16a34a;color:#fff;text-decoration:none;padding:5px 9px;border-radius:6px;font-size:0.72rem;font-weight:800;">WhatsApp</a>
            </div>
            <div class="tn-gen-sub" style="display:none;margin-top:8px;padding-left:10px;"></div>
          </div>
        `;
      }).join('');
      return cards + pagerHtml;
    };
    window._tnRenderGenListHtml = (spMob) => renderGenList(spMob, '', 1, false);

    const topCount = pool.filter(x => cleanMob10(x.gen1_sponsor_mobile) === targetMob).length;
    modal.innerHTML = `
      <div style="background:#fff;border:2px solid #eab308;border-radius:14px;width:100%;max-width:490px;padding:14px;color:#0f172a;max-height:88vh;display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #fef08a;padding-bottom:8px;margin-bottom:8px;gap:8px;">
          <div>
            <strong style="font-size:0.96rem;color:#854d0e;">Generation Tree (${topCount})</strong>
            <div style="font-size:0.72rem;color:#475569;font-weight:800;">${escHtml(rootObj.member_name || targetMob)} (${escHtml(rootObj.company_distributor_id || targetMob)})</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" onclick="window.AarogyamTeamNetwork.downloadGenerationCsv('${escHtml(targetMob)}')" style="background:#0f172a;color:#fff;border:none;padding:5px 10px;border-radius:7px;font-size:0.72rem;font-weight:800;cursor:pointer;">📥 Download</button>
            <button type="button" onclick="document.getElementById('tnGenTreeModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:800;cursor:pointer;">✕</button>
          </div>
        </div>
        <div style="margin-bottom:8px;">
          <input type="text" id="tnGenModalSearchInput" placeholder="🔍 नाम, मोबाइल या Netsurf ID से खोजें..."
            style="width:100%;padding:8px 10px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:0.84rem;font-weight:700;box-sizing:border-box;">
        </div>
        <div id="tnGenModalListWrap" style="overflow-y:auto;padding-right:2px;"></div>
      </div>
    `;

    const refreshModalBody = () => {
      const listWrap = document.getElementById('tnGenModalListWrap');
      if (!listWrap) return;
      listWrap.innerHTML = renderGenList(targetMob, genModalSearch, genModalPage, true);
      listWrap.querySelectorAll('.btnTnGenModalPage').forEach(btn => {
        btn.addEventListener('click', () => {
          genModalPage = Math.max(1, Number(btn.getAttribute('data-gen-page')) || 1);
          refreshModalBody();
          listWrap.scrollTop = 0;
        });
      });
    };
    refreshModalBody();

    document.getElementById('tnGenModalSearchInput')?.addEventListener('input', (e) => {
      genModalSearch = e.target.value || '';
      genModalPage = 1;
      refreshModalBody();
    });
  }

  function toggleGenModalBranch(btnEl, spMob) {
    const box = btnEl?.parentElement?.nextElementSibling;
    if (!box) return;
    if (box.style.display === 'block') {
      box.style.display = 'none';
      return;
    }
    if (typeof window._tnRenderGenListHtml === 'function') {
      box.innerHTML = window._tnRenderGenListHtml(spMob);
    }
    box.style.display = 'block';
  }

  async function openConsumerListModal(mob) {
    let modal = document.getElementById('tnConsumerListModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnConsumerListModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:2147483647;align-items:center;justify-content:center;padding:12px;';
      document.body.appendChild(modal);
    }
    const clean = cleanMob10(mob || getUserMobile());
    const myMob = getUserMobile();
    const isSelf = !clean || clean === myMob;
    const leaderObj = isSelf ? (latestSnapshot?.self_node || { member_name: getUserDisplayName() }) : (findMemberInLoadedState(clean) || { member_name: clean });

    let entries = [];
    if (isSelf) {
      const rawNonNet = getDiaryEntriesLocal().filter(e => !e.is_network_member && (e.type !== 'team' || e.is_side_diary));
      entries = rawNonNet.filter(e => !e.owner_leader_mobile && !e.linked_leader_mobile ? true : cleanMob10(e.linked_leader_mobile || e.owner_leader_mobile) === myMob);
    } else if (consumerVaultCacheByMob.has(clean)) {
      entries = consumerVaultCacheByMob.get(clean) || [];
    } else {
      modal.innerHTML = `<div style="background:#fff;border-radius:14px;width:100%;max-width:440px;padding:18px;color:#0f172a;text-align:center;font-weight:800;">⏳ ${escHtml(leaderObj.member_name || clean)} की Survey / Consumer सूची लोड हो रही है...</div>`;
      modal.style.display = 'flex';
      const byMob = new Map();
      const hdrs = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY };
      try {
        const [vaultRes, survRes] = await Promise.allSettled([
          fetch(`${SUPABASE_URL}/rest/v1/smart_diary_vault?mobile=eq.${encodeURIComponent(clean)}&select=entries&limit=1`, { headers: hdrs }),
          fetch(`${SUPABASE_URL}/rest/v1/surveys?or=(category_answers-%3E%3Ecreated_by_mobile.eq.${encodeURIComponent(clean)},category_answers-%3E%3Edistributor_mobile.eq.${encodeURIComponent(clean)})&select=name,mobile,village,district,occupation,category_answers,created_at&order=created_at.desc&limit=150`, { headers: hdrs })
        ]);
        if (vaultRes.status === 'fulfilled' && vaultRes.value.ok) {
          const vRows = await vaultRes.value.json();
          const vRaw = Array.isArray(vRows) && vRows[0] ? (typeof vRows[0].entries === 'string' ? JSON.parse(vRows[0].entries) : vRows[0].entries) : [];
          (Array.isArray(vRaw) ? vRaw : []).forEach(e => {
            if (!e || e.is_network_member || e.is_survey_promoted || (e.type === 'team' && !e.is_side_diary)) return;
            const em = cleanMob10(e.mobile);
            if (em.length === 10 && em !== clean && !byMob.has(em)) byMob.set(em, e);
          });
        }
        if (survRes.status === 'fulfilled' && survRes.value.ok) {
          const sRows = await survRes.value.json();
          (Array.isArray(sRows) ? sRows : []).forEach(s => {
            const ans = s?.category_answers || {};
            if (ans.promoted_to_team || ans.entity_type === 'team') return;
            const sm = cleanMob10(s.mobile);
            if (sm.length === 10 && sm !== clean && !byMob.has(sm)) {
              byMob.set(sm, {
                name: s.name || sm,
                mobile: sm,
                place: s.village || s.district || 'स्थानीय',
                need: ans.need || s.occupation || ''
              });
            }
          });
        }
      } catch (_) { }
      entries = Array.from(byMob.values());
      consumerVaultCacheByMob.set(clean, entries);
    }

    modal.innerHTML = `
      <div style="background:#fff;border:2px solid #7c3aed;border-radius:14px;width:100%;max-width:460px;padding:14px;color:#0f172a;max-height:86vh;display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #ede9fe;padding-bottom:8px;margin-bottom:8px;">
          <div>
            <strong style="font-size:0.96rem;color:#5b21b6;">Consumer List (${entries.length})</strong>
            <div style="font-size:0.72rem;color:#64748b;font-weight:700;">${escHtml(leaderObj.member_name || clean)} — ${isSelf ? 'आपकी Survey / ग्राहक सूची' : 'केवल देखने हेतु (Upline इसमें Add Survey नहीं कर सकता)'}</div>
          </div>
          <button type="button" onclick="document.getElementById('tnConsumerListModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="overflow-y:auto;display:flex;flex-direction:column;gap:7px;">
          ${entries.length === 0 ? `<div style="text-align:center;padding:18px;color:#64748b;font-size:0.82rem;font-weight:700;">${escHtml(leaderObj.member_name || clean)} की Survey / Consumer सूची अभी खाली है।</div>` : entries.slice(0, 60).map(c => {
            const cMob = cleanMob10(c.mobile);
            return `
              <div style="border:1px solid #ddd6fe;background:#faf5ff;border-radius:9px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div>
                  <strong style="font-size:0.84rem;color:#0f172a;">${escHtml(c.name || cMob)}</strong>
                  <div style="font-size:0.70rem;color:#475569;font-weight:700;">📱 ${escHtml(cMob)} ${c.place ? '• 📍 ' + escHtml(c.place) : ''} ${Number(c.target_amount) > 0 ? '• 🎯 ₹' + Number(c.target_amount).toLocaleString('hi-IN') : ''}</div>
                </div>
                <div style="display:flex;gap:5px;">
                  <a href="tel:${escHtml(cMob)}" style="background:#334155;color:#fff;text-decoration:none;padding:5px 8px;border-radius:6px;font-size:0.72rem;font-weight:900;">📞</a>
                  <a href="https://wa.me/91${escHtml(cMob)}" target="_blank" style="background:#16a34a;color:#fff;text-decoration:none;padding:5px 9px;border-radius:6px;font-size:0.72rem;font-weight:900;">WA</a>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button type="button" onclick="window.location.href='/pages/myteam-followup.html'" style="flex:1;background:#7c3aed;color:#fff;border:none;padding:9px;border-radius:8px;font-weight:900;font-size:0.80rem;cursor:pointer;">Followup पेज</button>
          ${isSelf ? `<button type="button" onclick="window.location.href='/pages/myteam.html?tab=survey'" style="background:#16a34a;color:#fff;border:none;padding:9px 12px;border-radius:8px;font-weight:900;font-size:0.80rem;cursor:pointer;">+ Add Survey</button>` : ''}
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  function openQuickDiaryAddFromTree(mob) {
    const clean = cleanMob10(mob);
    const isSelf = !clean || clean === getUserMobile();
    if (!isSelf) {
      toast('⚠️ आप किसी अन्य लीडर की Survey डायरी में ग्राहक नहीं जोड़ सकते (केवल उनकी सूची देख सकते हैं)।', 'warning');
      return;
    }
    window.location.href = '/pages/myteam.html?tab=survey';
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
    const cleanM = cleanMob10(info.memberMobile);
    const cleanC = String(info.memberCid || '').trim().toUpperCase();
    const treeUrl = (cleanM.length === 10 && cleanC)
      ? `https://aarogyamindia.online/pages/myteam-dairy.html?go=${encodeURIComponent(cleanC)}.${cleanM.slice(-4)}`
      : `https://aarogyamindia.online/pages/myteam-dairy.html?share_id=${encodeURIComponent(info.shareCode || getUserShareId() || 'AI000004')}`;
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

  async function openQuickBinaryJoinModal(parentMob, parentName, parentCid, teamSide, opts) {
    let modal = document.getElementById('tnQuickJoinModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tnQuickJoinModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(modal);
    }
    const allowSelect = Boolean(opts && opts.allowSideSelect);
    const chosenSide = teamSide === 'team_2' ? 'team_2' : 'team_1';
    const sideLbl = chosenSide === 'team_2' ? '⚡ Team 2 (Weaker / Working)' : '💪 Team 1 (Power)';
    const slotNote = (opts && opts.autoSingleFree)
      ? `✅ इस ID के नीचे केवल ${sideLbl} स्लॉट खाली है — स्वतः चयनित!`
      : (opts && opts.bottomFromCid)
        ? `⬇️ ${escHtml(opts.bottomFromCid)} की ${sideLbl} लाइन में सबसे निचला खाली स्लॉट!`
        : 'सीधे इसी खाली स्लॉट में जुड़ेंगे';
    const myMob = getUserMobile();
    const myCid = latestSnapshot?.self_node?.company_distributor_id || myMob;
    const myName = latestSnapshot?.self_node?.member_name || getUserDisplayName();

    // Ensure full downline cache is available so EVERY intermediate Upline ID appears in Introducer choices
    if (!Array.isArray(allDescendantsCache)) {
      try { await fetchAllDescendantsWithTargets(false); } catch (_) { }
    }

    // Build complete Upline-chain Introducer choices (parent -> all intermediate uplines -> self)
    const chainOpts = [];
    const seenM = new Set();
    const addOpt = (m, nm, cd) => {
      const cm = cleanMob10(m);
      if (cm.length !== 10 || seenM.has(cm)) return;
      seenM.add(cm);
      chainOpts.push({ mobile: cm, name: nm || cm, cid: cd || cm });
    };
    addOpt(parentMob, parentName, parentCid);

    // 1. Walk upward via upline_mobile links across allDescendants
    let walkMob = cleanMob10(parentMob);
    let hops = 0;
    while (walkMob && hops < 40) {
      hops++;
      const obj = findMemberInLoadedState(walkMob);
      if (obj && Array.isArray(obj.upline_chain)) {
        obj.upline_chain.forEach(anc => {
          const am = cleanMob10(anc && anc.mobile);
          if (am.length === 10) {
            const found = am === myMob ? { member_name: myName, company_distributor_id: myCid } : findMemberInLoadedState(am);
            addOpt(am, found?.member_name || am, found?.company_distributor_id || '');
          }
        });
      }
      const nextUp = cleanMob10(obj?.upline_mobile);
      if (nextUp.length === 10 && nextUp !== walkMob) {
        const upFound = nextUp === myMob ? { member_name: myName, company_distributor_id: myCid } : findMemberInLoadedState(nextUp);
        addOpt(nextUp, upFound?.member_name || nextUp, upFound?.company_distributor_id || '');
        walkMob = nextUp;
      } else {
        break;
      }
    }
    // 2. Also include ONLY focusBreadcrumb ancestors up to parentMob (strict upline path)
    const pMobClean = cleanMob10(parentMob);
    const pIdxInCrumb = (focusBreadcrumb || []).findIndex(b => cleanMob10(b.mobile) === pMobClean);
    const validCrumbs = pIdxInCrumb >= 0 ? (focusBreadcrumb || []).slice(0, pIdxInCrumb + 1) : (focusBreadcrumb || []);
    validCrumbs.forEach(b => addOpt(b.mobile, b.name, b.cid));
    // 3. Always include logged-in root leader (NO crossline and NO downline members allowed as G1!)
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
          ${allowSelect ? '' : `⚡ लेग: <strong>${sideLbl}</strong> <span style="font-size:0.68rem;">(${slotNote})</span>`}
        </div>
        <form onsubmit="return window.AarogyamTeamNetwork.submitQuickBinaryJoin(event);">
          <input type="hidden" id="qjUplineMob" value="${escHtml(parentMob)}">
          <input type="hidden" id="qjUplineCid" value="${escHtml(parentCid)}">
          ${allowSelect ? `
            <label style="display:block;font-size:0.78rem;font-weight:900;margin-bottom:3px;color:#0052cc;">⚡ दोनों स्लॉट खाली हैं — लेग चुनें *</label>
            <select id="qjTeamSide" style="width:100%;padding:8px 10px;border:1.5px solid #2563eb;border-radius:8px;margin-bottom:8px;font-weight:800;background:#eff6ff;box-sizing:border-box;">
              <option value="team_1">💪 Team 1 (Power — डिफ़ॉल्ट)</option>
              <option value="team_2">⚡ Team 2 (Weaker / Working)</option>
            </select>
          ` : `<input type="hidden" id="qjTeamSide" value="${escHtml(chosenSide)}">`}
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
      const promotedInfo = await transferDiaryTargetOnNetworkJoin({
        mobile,
        name: prof?.full_name || name,
        place: '',
        cid,
        shareId: prof?.share_id || '',
        teamSide: side,
        teamCategory: 'normal',
        formTarget: initT
      });
      markSurveyPromotedInCloud(mobile, myMob, cid).catch(() => { });
      const m = document.getElementById('tnQuickJoinModal');
      if (m) m.style.display = 'none';
      invalidateSnapshotCache(myMob);
      await refreshCloudRadarUI(true);
      if (promotedInfo && promotedInfo.transferredOldTarget > 0) {
        toast(`✅ ${prof?.full_name || name} का पुराना ₹${promotedInfo.transferredOldTarget.toLocaleString('hi-IN')} Survey टारगेट Team में ट्रांसफर हो गया!`, 'success');
      }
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
    const teamOnlyT = getTeamOnlyTargetAmount(n);
    const retOnlyT = Number(n.consumer_target) || 0;
    const totT = getWorkingTargetAmount(n);
    const propT = Number(n.assigned_by_upline_target) || 0;
    const totA = getWorkingAchievementAmount(n);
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
                <div style="font-size:0.72rem;font-weight:800;color:#0052cc;">🎯 टीम: ₹${teamOnlyT.toLocaleString('hi-IN')}</div>
                ${retOnlyT > 0 ? `<div style="font-size:0.68rem;font-weight:800;color:#047857;">🛍️ Retail: ₹${retOnlyT.toLocaleString('hi-IN')}</div>` : ''}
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
        treeCacheByParent.set(parentMob, normalizeLoadedChildren(kids));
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
            // Strict G1 Rule: Show ONLY Consumer / Retail business (NOT general team self_target!)
            const gt = Number(r.consumer_target) || 0;
            const ga = Number(r.consumer_achieved) || 0;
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
            const tt = getWorkingTargetAmount(r);
            const ta = getWorkingAchievementAmount(r);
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
      const m1 = (latestSnapshot.direct_children || []).find(x => x && cleanMob10(x.member_mobile) === clean);
      if (m1) return normalizeWorkingRollup(Object.assign({}, m1, allDescendantsTargetsMap.get(clean) || {}));
      const mG = (latestSnapshot.g1_members || []).find(x => x && cleanMob10(x.member_mobile) === clean);
      if (mG) return normalizeWorkingRollup(Object.assign({}, mG, allDescendantsTargetsMap.get(clean) || {}));
    }
    for (const arr of treeCacheByParent.values()) {
      const m2 = (Array.isArray(arr) ? arr : []).find(x => x && cleanMob10(x.member_mobile) === clean);
      if (m2) return normalizeWorkingRollup(Object.assign({}, m2, allDescendantsTargetsMap.get(clean) || {}));
    }
    if (Array.isArray(allDescendantsCache)) {
      const m3 = allDescendantsCache.find(x => x && cleanMob10(x.member_mobile) === clean);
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
    const meta = getActiveCycleMeta();
    const teamOnlyT = getTeamOnlyTargetAmount(m);
    const retOnlyT = Number(m.consumer_target) || 0;
    const totT = getWorkingTargetAmount(m);
    const propT = Number(m.assigned_by_upline_target) || 0;
    const teamOnlyA = getTeamOnlyAchievementAmount(m);
    const retOnlyA = Number(m.consumer_achieved) || 0;
    const totA = getWorkingAchievementAmount(m);
    const curAssigned = teamOnlyT || Math.max(0, propT - retOnlyT) || '';
    const pwrCfVal = Number(m.power_carry_forward) || 0;
    const t1AchVal = Number(m.team1_achieved) || 0;
    const startDt = m.target_start_date ? String(m.target_start_date).split('T')[0] : (meta.startDate || '');
    const endDt = m.target_end_date ? String(m.target_end_date).split('T')[0] : (meta.endDate || '');
    const tomIso = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().split('T')[0]; })();
    const localDiaryHit = getDiaryEntriesLocal().find(d => cleanMob10(d.mobile) === cleanMob10(m.member_mobile));
    const lastRem = localDiaryHit && Array.isArray(localDiaryHit.activity_log) && localDiaryHit.activity_log[0]?.remark ? localDiaryHit.activity_log[0].remark : '';

    modal.innerHTML = `
      <div style="background:#ffffff;border:2px solid #0f172a;border-radius:14px;width:100%;max-width:440px;padding:16px;color:#0f172a;max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;">
          <strong style="font-size:1.02rem;">👤 ${escHtml(m.member_name)} (${escHtml(m.company_distributor_id || '-')})</strong>
          <button type="button" onclick="document.getElementById('tnMemberActionModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:800;cursor:pointer;">✕</button>
        </div>
        <div style="font-size:0.78rem;color:#334155;font-weight:700;margin-bottom:10px;line-height:1.5;background:#f8fafc;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;">
          📱 ${escHtml(m.member_mobile)} • ${m.team_side === 'team_2' ? 'Team 2 (Working)' : 'Team 1 (Power)'} • ${m.is_frozen ? '<strong style="color:#dc2626;">🔒 फ़्रीज़ लॉक</strong>' : '<strong style="color:#16a34a;">✏️ अनफ़्रीज़</strong>'}<br>
          🎯 टीम (Working + Self): <strong>₹${teamOnlyT.toLocaleString('hi-IN')}</strong> • 🛍️ Retail: <strong>₹${retOnlyT.toLocaleString('hi-IN')}</strong> • 🏆 अचीव: <strong style="color:#15803d;">₹${totA.toLocaleString('hi-IN')}</strong><br>
          ⚡ पावर: CF <strong>₹${pwrCfVal.toLocaleString('hi-IN')}</strong> + T1 अचीव्ड <strong>₹${t1AchVal.toLocaleString('hi-IN')}</strong>
        </div>

        <div style="margin-bottom:10px;">
          <label style="display:block;font-size:0.80rem;font-weight:800;margin-bottom:4px;">📝 कॉल / मीटिंग रिमार्क:</label>
          <textarea id="tnModalRemarkInput" rows="2" placeholder="उदा. इस साइकिल ₹50,000 क्लोज़िंग तय हुई"
            style="width:100%;padding:8px;border:1.5px solid #94a3b8;border-radius:8px;font-weight:700;font-size:0.84rem;box-sizing:border-box;">${escHtml(lastRem)}</textarea>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label style="display:block;font-size:0.78rem;font-weight:800;margin-bottom:3px;color:#15803d;">🎯 टीम / स्वयं टारगेट (₹):</label>
            <input type="number" id="tnModalAssignTargetInput" value="${curAssigned}" min="0" placeholder="₹ 0"
              style="width:100%;padding:8px 10px;border:2px solid #0052cc;border-radius:8px;font-weight:800;font-size:0.95rem;box-sizing:border-box;">
          </div>
          <div>
            <label style="display:block;font-size:0.78rem;font-weight:800;margin-bottom:3px;color:#0284c7;">🏆 टीम प्राप्त / क्लोज़ (₹):</label>
            <input type="number" id="tnModalAchievedInput" value="${teamOnlyA || ''}" min="0" placeholder="₹ 0"
              style="width:100%;padding:8px 10px;border:2px solid #0284c7;border-radius:8px;font-weight:800;font-size:0.95rem;box-sizing:border-box;">
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;background:#f0fdf4;border:1.5px solid #16a34a;border-radius:8px;padding:8px;">
          <div>
            <label style="display:block;font-size:0.74rem;font-weight:800;margin-bottom:3px;color:#15803d;">🛍️ Retail टारगेट (G1 में) ₹:</label>
            <input type="number" id="tnModalRetailTargetInput" value="${retOnlyT || ''}" min="0" placeholder="₹ 0"
              style="width:100%;padding:7px 8px;border:1.5px solid #16a34a;border-radius:7px;font-weight:800;font-size:0.90rem;box-sizing:border-box;color:#15803d;">
          </div>
          <div>
            <label style="display:block;font-size:0.74rem;font-weight:800;margin-bottom:3px;color:#047857;">🏆 Retail अचीव्ड (₹):</label>
            <input type="number" id="tnModalRetailAchievedInput" value="${retOnlyA || ''}" min="0" placeholder="₹ 0"
              style="width:100%;padding:7px 8px;border:1.5px solid #059669;border-radius:7px;font-weight:800;font-size:0.90rem;box-sizing:border-box;color:#047857;">
          </div>
        </div>

        <div style="margin-bottom:8px;background:#fffbeb;border:1.5px solid #d97706;border-radius:8px;padding:8px;">
          <label style="display:block;font-size:0.74rem;font-weight:800;margin-bottom:3px;color:#92400e;">⚡ Power राशि / Carry-Forward (₹) — क्लाउड व संदेश में जुड़ेगा:</label>
          <input type="number" id="tnModalPowerInput" value="${pwrCfVal || ''}" min="0" placeholder="₹ 0"
            style="width:100%;padding:7px 8px;border:1.5px solid #d97706;border-radius:7px;font-weight:800;font-size:0.90rem;box-sizing:border-box;color:#92400e;background:#ffffff;">
        </div>

        <label style="display:flex;align-items:flex-start;gap:7px;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:8px;padding:8px;margin-bottom:8px;cursor:pointer;font-size:0.75rem;color:#78350f;font-weight:800;">
          <input type="checkbox" id="tnModalConfirmRealCheck" checked style="margin-top:2px;width:16px;height:16px;accent-color:#d97706;">
          <span>✅ तुरंत पक्का (Real Rollup) जोड़ें — सभी जगह दिखेगा <span style="font-weight:600;">(केवल 'प्रस्तावित' रखने हेतु अनचेक करें)</span></span>
        </label>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label style="display:block;font-size:0.76rem;font-weight:900;margin-bottom:3px;">📅 टारगेट कब से:</label>
            <input type="date" id="tnModalStartDate" value="${escHtml(startDt)}" style="width:100%;padding:7px 8px;border:1.5px solid #94a3b8;border-radius:8px;font-weight:800;font-size:0.84rem;box-sizing:border-box;">
          </div>
          <div>
            <label style="display:block;font-size:0.76rem;font-weight:900;margin-bottom:3px;">🏁 टारगेट कब तक (Closing):</label>
            <input type="date" id="tnModalEndDate" value="${escHtml(endDt)}" style="width:100%;padding:7px 8px;border:1.5px solid #94a3b8;border-radius:8px;font-weight:800;font-size:0.84rem;box-sizing:border-box;">
          </div>
        </div>

        <div style="margin-bottom:10px;">
          <label style="display:block;font-size:0.76rem;font-weight:900;margin-bottom:3px;">🗓️ अगली फॉलो-अप तारीख:</label>
          <input type="date" id="tnModalNextDate" value="${escHtml(localDiaryHit?.next_followup_date || tomIso)}" style="width:100%;padding:7px 8px;border:1.5px solid #94a3b8;border-radius:8px;font-weight:800;font-size:0.84rem;box-sizing:border-box;">
        </div>

        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <button type="button" onclick="window.AarogyamTeamNetwork.saveMemberTargetFromModal('${escHtml(m.member_mobile)}', false)" style="flex:1;background:#0052cc;color:#fff;border:none;padding:10px;border-radius:8px;font-weight:900;cursor:pointer;">💾 टारगेट व रिमार्क सेव</button>
          <button type="button" onclick="window.AarogyamTeamNetwork.saveMemberTargetFromModal('${escHtml(m.member_mobile)}', true)" style="flex:1;background:#dc2626;color:#fff;border:none;padding:10px;border-radius:8px;font-weight:900;cursor:pointer;">🔒 Save &amp; Freeze</button>
        </div>

        <div style="display:flex;gap:8px;">
          <a href="tel:${escHtml(m.member_mobile)}" style="flex:1;text-align:center;background:#16a34a;color:#fff;padding:8px;border-radius:8px;text-decoration:none;font-weight:900;font-size:0.82rem;">📞 कॉल करें</a>
          <button type="button" onclick="window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escHtml(m.member_mobile)}')" style="flex:1;background:#25d366;color:#fff;border:none;padding:8px;border-radius:8px;font-weight:900;font-size:0.82rem;cursor:pointer;">💬 WhatsApp रिमाइंडर</button>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  async function saveMemberTargetFromModal(memberMob, confirmFreeze) {
    const amt = Math.max(0, Number(document.getElementById('tnModalAssignTargetInput')?.value || 0) || 0);
    const achAmt = Math.max(0, Number(document.getElementById('tnModalAchievedInput')?.value || 0) || 0);
    const retAmt = Math.max(0, Number(document.getElementById('tnModalRetailTargetInput')?.value || 0) || 0);
    const retAch = Math.max(0, Number(document.getElementById('tnModalRetailAchievedInput')?.value || 0) || 0);
    const powerAmtRaw = document.getElementById('tnModalPowerInput')?.value;
    const powerAmt = powerAmtRaw !== undefined ? Math.max(0, Number(powerAmtRaw || 0) || 0) : null;
    const confirmReal = Boolean(document.getElementById('tnModalConfirmRealCheck')?.checked) || Boolean(confirmFreeze);
    const startDt = document.getElementById('tnModalStartDate')?.value || '';
    const endDt = document.getElementById('tnModalEndDate')?.value || '';
    const nextDt = document.getElementById('tnModalNextDate')?.value || '';
    const remark = (document.getElementById('tnModalRemarkInput')?.value || '').trim();
    const myMob = getUserMobile();
    const meta = getActiveCycleMeta();
    const mObj = findMemberInLoadedState(memberMob) || {};
    const dlTarget = Number(mObj.team2_target) || 0;
    const dlAch = Number(mObj.team2_achieved) || 0;
    const effTeamWant = Math.max(amt, dlTarget);
    const effTeamAchWant = Math.max(achAmt, dlAch);
    const pureSelfTarget = Math.max(0, effTeamWant - dlTarget);
    const pureSelfAch = Math.max(0, effTeamAchWant - dlAch);
    const assignedTotal = pureSelfTarget + dlTarget + retAmt;
    try {
      const payload = {
        p_cycle_key: meta.cycleKey,
        p_member_mobile: memberMob,
        p_actor_mobile: myMob,
        p_actor_role: confirmReal ? (MASTER_ADMIN_MOBILES.has(myMob) ? 'admin' : 'upline_confirm') : 'upline',
        p_assigned_by_upline_target: assignedTotal,
        p_consumer_target: retAmt,
        p_consumer_achieved: retAch,
        p_self_achieved: pureSelfAch,
        p_confirm_freeze: Boolean(confirmFreeze),
        p_start_date: startDt || meta.startDate || null,
        p_end_date: endDt || meta.endDate || null
      };
      if (powerAmt !== null) {
        payload.p_power_carry_forward = powerAmt;
      }
      if (confirmReal) {
        payload.p_self_target = pureSelfTarget;
      }
      const res = await callRpc('fn_upsert_cycle_target_and_rollup', payload);
      if (!res || res.ok === false) {
        alert('⚠️ ' + (res?.message || 'अपडेट नहीं हो सका।'));
        return;
      }

      // Sync remark / target / achieved cleanly so Followup, To-Do, Tree Wheel & Watch show IDENTICAL data!
      const existingLogs = (getDiaryEntriesLocal().find(d => cleanMob10(d.mobile) === cleanMob10(memberMob))?.activity_log) || [];
      existingLogs.unshift({
        type: 'call',
        remark: remark || `🎯 टारगेट ₹${amt.toLocaleString('hi-IN')} / अचीव ₹${achAmt.toLocaleString('hi-IN')}`,
        target_amount: amt,
        achieved_amount: achAmt,
        target_start_date: startDt,
        target_end_date: endDt,
        timestamp: new Date().toISOString(),
        next_followup_date: nextDt
      });
      upsertDiaryEntryLocal({
        name: mObj.member_name || memberMob,
        mobile: cleanMob10(memberMob),
        type: 'team',
        is_network_member: true,
        is_side_diary: true,
        netsurf_id: mObj.company_distributor_id || '',
        target_amount: amt,
        achieved_amount: achAmt,
        next_followup_date: nextDt || '',
        target_start_date: startDt || '',
        target_end_date: endDt || '',
        activity_log: existingLogs
      });

      const modal = document.getElementById('tnMemberActionModal');
      if (modal) modal.style.display = 'none';
      invalidateSnapshotCache(myMob);
      await refreshCloudRadarUI(true);
      toast(confirmFreeze
        ? '🔒 टारगेट Confirm व Freeze हो गया!'
        : (confirmReal ? '✅ टारगेट, अचीवमेंट व तारीखें Real Rollup में सेव हो गईं!' : '📩 प्रस्तावित लक्ष्य सेव हो गया!'), 'success');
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
      allDescendantsCache.forEach(d => {
        if (d && d.member_mobile) {
          teamCandidates.push(Object.assign({}, d, allDescendantsTargetsMap.get(d.member_mobile) || {}));
        }
      });
    }
    teamCandidates.forEach(m => {
      const mob = cleanMob10(m.member_mobile);
      if (mob.length !== 10 || mob === myMob || seen.has('T_' + mob)) return;
      seen.add('T_' + mob);
      const tgt = getWorkingTargetAmount(m);
      const prop = Number(m.assigned_by_upline_target) || 0;
      const ach = getWorkingAchievementAmount(m);
      const pwrTotal = (Number(m.power_carry_forward) || 0) + (Number(m.team1_achieved) || 0);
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
        powerAvailable: pwrTotal,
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
        ? `Team Target Rs.${item.target}, Achieved Rs.${item.achieved}, Baki Rs.${item.remaining}. Power me Rs.${Number(item.powerAvailable) || 0} biz hai — lapse na hone dein & match kar pura commission lein!`
        : `Power me Rs.${Number(item.powerAvailable) || 0} biz hai — ise lapse na hone dein & target Confirm kar pura commission lein!`;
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
    const pwrValQ = Math.max(0, Number(item.powerAvailable) || 0);
    const pwrHook = pwrValQ > 0
      ? `\n🔥 *पावर टीम अवसर:* आपकी Power टीम में *₹${pwrValQ.toLocaleString('hi-IN')}* बिज़नेस है — इसको लैप्स (Lapse) न होने दें, Working टीम में मैच कर इसका पूरा कमीशन लें!`
      : `\n💪 *पावर टीम बिज़नेस:* *₹0* (Team 1 व Team 2 दोनों लेग में नई गति बढ़ाकर बड़ा साइकिल पेआउट पाएँ!)`;
    const noteLine = note ? `\n• 💬 विशेष रिमार्क: ${note}` : '';
    return `🙏 *नमस्ते ${firstNm} जी!*\n\n*Netsurf (${item.cid || 'Team'})* वर्तमान साइकिल अपडेट:${propLine}${statLine}${pwrHook}${noteLine}\n\nकृपया My Team Dairy में अपना लक्ष्य सेट कर Confirm करें! 💪\n— *${leaderName}* (${leaderMob})`;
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
          <strong style="font-size:0.86rem;color:#4c1d95;">⚡ 1-टैप रिमाइंडर (हर व्यक्ति को अलग व्यक्तिगत संदेश)</strong>
          <div style="display:flex;gap:5px;">
            <button type="button" onclick="window.AarogyamTeamNetwork.setAcQueueMode('whatsapp')"
              style="padding:5px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;border:none;background:${acQueueMode === 'whatsapp' ? '#16a34a' : '#e2e8f0'};color:${acQueueMode === 'whatsapp' ? '#fff' : '#0f172a'};">
              🟢 WhatsApp लिस्ट
            </button>
            <button type="button" onclick="window.AarogyamTeamNetwork.setAcQueueMode('sms')"
              style="padding:5px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;border:none;background:${acQueueMode === 'sms' ? '#0284c7' : '#e2e8f0'};color:${acQueueMode === 'sms' ? '#fff' : '#0f172a'};">
              🔵 Text (SMS) लिस्ट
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
                क्रम: ${acQueueIdx + 1} / ${total} • ✅ भेजे: ${acQueueSentCount}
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
      toast(`🎉 लिस्ट के सभी ${list.length} नंबर पूरे हो गए!`, 'success');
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
    const totT = getWorkingTargetAmount(m);
    const propT = Number(m.assigned_by_upline_target) || 0;
    const totA = getWorkingAchievementAmount(m);
    const rem = Math.max(0, (totT || propT) - totA);
    const pwrAvail = Math.max(0, (Number(m.power_carry_forward) || 0) + (Number(m.team1_achieved) || 0));
    const powerHook = pwrAvail > 0
      ? `\n🔥 *पावर टीम अवसर:* आपकी Power टीम में *₹${pwrAvail.toLocaleString('hi-IN')}* बिज़नेस है — इसको लैप्स (Lapse) न होने दें, Working टीम में मैच कर इसका पूरा कमीशन लें!`
      : `\n💪 *पावर टीम बिज़नेस:* *₹0* (Team 1 व Team 2 दोनों लेग में गति बढ़ाकर बड़ा साइकिल पेआउट पाएँ!)`;
    const propLine = propT > totT ? `• 📩 प्रस्तावित लक्ष्य (Upline): *₹${propT.toLocaleString('hi-IN')}*\n` : '';
    const mCid = String(m.company_distributor_id || '').trim().toUpperCase();
    const m10 = cleanMob10(mob);
    const treeLink = (m10.length === 10 && mCid)
      ? `\n\n👉 *1-क्लिक में अपनी ID खोलें:*\nhttps://aarogyamindia.online/pages/myteam-dairy.html?go=${encodeURIComponent(mCid)}.${m10.slice(-4)}`
      : '';
    const msg = `🙏 *नमस्ते ${m.member_name} जी!*\n\n*Netsurf (${m.company_distributor_id || 'Team'})* के वर्तमान साइकिल में आपका टीम टारगेट अपडेट:\n${propLine}• 🎯 पक्का टारगेट: *₹${totT.toLocaleString('hi-IN')}*\n• 🏆 अब तक अचीव: *₹${totA.toLocaleString('hi-IN')}*\n• ⏳ बाकी: *₹${rem.toLocaleString('hi-IN')}*${powerHook}\n\nकृपया अपनी My Team Dairy में जाकर टीम/स्वयं का टारगेट सेट कर Confirm करें! 💪${treeLink}\n— *${getUserDisplayName()}*`;
    window.open(`https://wa.me/91${cleanMob10(mob)}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  async function openTeamSideListModal(side, mode) {
    if (!latestSnapshot) return;
    const directSide = (latestSnapshot.direct_children || [])
      .filter(c => c.team_side === side)
      .map(c => Object.assign({ _depth: 1, _watch_path: c.team_side === 'team_2' }, c, allDescendantsTargetsMap.get(cleanMob10(c.member_mobile)) || {}));
    const isTeam2WatchList = side === 'team_2' && mode === 'target';
    const rootWatchTarget = Number(latestSnapshot.self_target?.team2_watch_target)
      || Number(latestSnapshot.self_target?.team2_target)
      || 0;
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
            const actualTarget = getBranchTargetAmount(c);
            const proposedTarget = Number(c.assigned_by_upline_target) || 0;
            const watchEligible = c._watch_path === true;
            const tt = isTeam2WatchList && watchEligible ? getBranchWatchTargetAmount(c) : actualTarget;
            const targetLabel = isTeam2WatchList
              ? (watchEligible ? '🔍 Working branch' : '⛔ Power branch')
              : '🎯';
            const ta = getWorkingAchievementAmount(c);
            const lvl = c._depth || 1;
            return `
              <div class="tn-side-modal-row" data-q="${escHtml((c.member_name + ' ' + c.member_mobile + ' ' + (c.company_distributor_id || '')).toLowerCase())}"
                style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div>
                  <strong style="font-size:0.88rem;"><span style="background:#dbeafe;color:#1e3a8a;padding:1px 6px;border-radius:5px;font-size:0.70rem;margin-right:4px;">L${lvl}</span>${escHtml(c.member_name)}</strong>
                  <div style="font-size:0.72rem;color:#475569;">${c.team_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'} • 💼 ${escHtml(c.company_distributor_id || '-')} • 📱 ${escHtml(c.member_mobile)}</div>
                </div>
                <div style="text-align:right;">
                  <div style="font-weight:900;color:#0052cc;font-size:0.82rem;">${targetLabel} ₹${tt.toLocaleString('hi-IN')}</div>
                  ${isTeam2WatchList && proposedTarget > actualTarget ? `<div style="font-weight:800;color:#b45309;font-size:0.70rem;">📩 प्रस्तावित ₹${proposedTarget.toLocaleString('hi-IN')}</div>` : ''}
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
        ${isTeam2WatchList ? `<div id="tnSideModalWatchNote" style="background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:8px 10px;margin-bottom:9px;font-size:0.75rem;color:#1e3a8a;font-weight:800;">मुख्य Watch: ₹${rootWatchTarget.toLocaleString('hi-IN')} • आपकी direct Team 2 branch के सभी नीचे के सदस्य शामिल हैं; हर सदस्य की अपनी Team 1/Team 2 गणना उसके upline के हिसाब से अलग रहती है। हर row cumulative branch total है—nested rows जोड़ने से double-count होगा।</div>` : ''}
        <input type="text" placeholder="🔍 नाम या Netsurf ID खोजें..." oninput="window.AarogyamTeamNetwork.filterSideModalList(this.value)"
          style="width:100%;padding:8px 10px;border:1.5px solid #94a3b8;border-radius:8px;margin-bottom:10px;box-sizing:border-box;">
        <div id="tnSideModalBody"></div>
      </div>
    `;
    modal.style.display = 'flex';
    renderRowsIntoModal(directSide);

    // Load the same proposed-inclusive recursive totals used by the main Watch.
    try {
      const allDesc = await fetchAllDescendantsWithTargets(false);
      const sideDesc = allDesc.filter(d => d._root_side === side);
      const rows = sideDesc.length > 0 ? sideDesc : directSide;
      const currentWatchTarget = Number(latestSnapshot.self_target?.team2_watch_target)
        || Number(latestSnapshot.self_target?.team2_target)
        || 0;
      const watchNote = document.getElementById('tnSideModalWatchNote');
      if (watchNote) {
        watchNote.textContent = `मुख्य Watch: ₹${currentWatchTarget.toLocaleString('hi-IN')} • आपकी direct Team 2 branch के सभी नीचे के सदस्य शामिल हैं; हर सदस्य की अपनी Team 1/Team 2 गणना उसके upline के हिसाब से अलग रहती है। हर row cumulative branch total है—nested rows जोड़ने से double-count होगा।`;
      }
      rows.sort((a, b) => (a._depth - b._depth)
        || (getBranchWatchTargetAmount(b) - getBranchWatchTargetAmount(a)));
      markWorkingWatchPath(rows);
      renderRowsIntoModal(rows);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      toast(`⚠️ Team Watch सूची लाइव sync नहीं हो सकी: ${errorMessage}`, 'warning');
    }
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
        ['Total Rolled-up Team Target (₹)', getWorkingTargetAmount(st)],
        ['Target Freeze Status', st.is_frozen ? 'FROZEN (Admin Unfreeze Only)' : 'EDITABLE']
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'Executive Summary');

      // Sheet 2: Multi-Level Team Tree (loaded nodes)
      const treeRows = [['Level', 'Name', 'Mobile', 'Share ID', 'Netsurf ID', 'Upline Mobile', 'Team Leg', 'Category', 'Cabinet', 'Target (₹)', 'Achieved (₹)', 'Frozen']];
      const pushNodeRow = (n, lvl) => {
        const ach = getWorkingAchievementAmount(n);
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
          getWorkingTargetAmount(n),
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
        const ach = getWorkingAchievementAmount(c);
        csv += `"L1","${(c.member_name || '').replace(/"/g, '""')}","${c.member_mobile}","${c.company_distributor_id || ''}","${c.team_side}","${getWorkingTargetAmount(c)}","${ach}","${c.is_frozen ? 'LOCKED' : 'OPEN'}"\n`;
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

  async function getNetworkMembersForFollowupAndTodo(forceCloud) {
    const myMob = getUserMobile();
    if (myMob.length !== 10) return [];
    if (!latestSnapshot || forceCloud) {
      await fetchMyRadarSnapshot(Boolean(forceCloud)).catch(() => null);
    }
    const allDesc = await fetchAllDescendantsWithTargets(Boolean(forceCloud));
    ensureDiaryPromotesJoinedNetworkMembers();
    const diaryByMob = new Map();
    getDiaryEntriesLocal().forEach(d => {
      const dm = cleanMob10(d && d.mobile);
      if (dm.length === 10 && !diaryByMob.has(dm)) diaryByMob.set(dm, d);
    });
    const g1Set = new Set((latestSnapshot?.g1_members || []).map(g => cleanMob10(g.member_mobile)));
    return (Array.isArray(allDesc) ? allDesc : []).map(r => {
      const mMob = cleanMob10(r.member_mobile);
      const tgt = getTeamOnlyTargetAmount(r);
      const prop = Number(r.assigned_by_upline_target) || 0;
      const ach = getTeamOnlyAchievementAmount(r);
      const dHit = diaryByMob.get(mMob);
      const logs = Array.isArray(dHit?.activity_log) ? dHit.activity_log : [];
      return {
        id: 'net_' + mMob,
        mobile: mMob,
        name: r.member_name || mMob,
        cid: r.company_distributor_id || '',
        share_id: r.member_share_id || '',
        upline_mobile: cleanMob10(r.upline_mobile),
        gen1_sponsor_mobile: cleanMob10(r.gen1_sponsor_mobile),
        is_g1: g1Set.has(mMob) || cleanMob10(r.gen1_sponsor_mobile) === myMob,
        team_side: r.team_side === 'team_2' ? 'team_2' : 'team_1',
        root_side: r._root_side === 'team_2' ? 'team_2' : 'team_1',
        watch_eligible: Boolean(r._watch_path),
        watch_target_amount: getBranchWatchTargetAmount(r),
        depth: Number(r._depth) || 1,
        is_cabinet: Boolean(r.is_cabinet),
        is_frozen: Boolean(r.is_frozen),
        target_amount: tgt,
        proposed_target: prop,
        achieved_amount: ach,
        retail_target: Number(r.consumer_target) || 0,
        retail_achieved: Number(r.consumer_achieved) || 0,
        power_cf: Number(r.power_carry_forward) || 0,
        team1_achieved: Number(r.team1_achieved) || 0,
        total_power_available: (Number(r.power_carry_forward) || 0) + (Number(r.team1_achieved) || 0),
        previous_total_income: Number(r.previous_total_income) || 0,
        target_start_date: r.target_start_date || dHit?.target_start_date || '',
        target_end_date: r.target_end_date || dHit?.target_end_date || '',
        next_followup_date: dHit?.next_followup_date || '',
        activity_log: logs,
        last_remark: logs[0]?.remark || '',
        remaining_amount: Math.max(0, tgt - ach),
        upline_chain: Array.isArray(r.upline_chain) ? r.upline_chain : [],
        need: 'डायरेक्ट बिज़नेस प्लान',
        type: 'team',
        is_network_member: true
      };
    });
  }

  async function openAddFromContactForTree(name, mobile) {
    const clean = cleanMob10(mobile);
    const focusMob = (focusBreadcrumb.length > 0 ? focusBreadcrumb[focusBreadcrumb.length - 1].mobile : null) || getUserMobile();
    if (clean.length === 10) {
      try {
        const rows = await callRpc('fn_lookup_member_universal', { p_query: clean, p_viewer_mobile: getUserMobile() || '' });
        const hit = Array.isArray(rows) ? rows[0] : null;
        if (hit && hit.is_in_network && hit.is_in_viewer_downline) {
          await searchBinaryTreeRef(clean);
          return;
        }
      } catch (_) { }
    }
    await handleWheelAddEtailerClick(focusMob);
    setTimeout(() => {
      const mEl = document.getElementById('qjMob');
      const nEl = document.getElementById('qjName');
      if (mEl && clean) {
        mEl.value = clean;
        autoLookupQuickJoinMobile(clean);
      }
      if (nEl && name && !nEl.value) nEl.value = name;
    }, 60);
  }

  // -------------------------------------------------------------
  // 8. AUTO-INIT ON MYTEAM PAGES (Works both during & after DOMContentLoaded)
  // -------------------------------------------------------------
  async function processDirectInviteAutoLogin() {
    try {
      const sp = new URLSearchParams(window.location.search || '');
      const panelParam = (sp.get('panel') || '').toLowerCase();
      const goParam = String(sp.get('go') || '').trim();
      if (panelParam === 'binary' || goParam) {
        acOpenStrips.add('tree');
        activeTreeViewMode = 'binary_tree';
      }
      let autoMob = cleanMob10(sp.get('auto_mob') || '');
      let autoCid = String(sp.get('auto_cid') || '').trim().toUpperCase();
      let autoLast4 = '';
      if (goParam && goParam.includes('.')) {
        const parts = goParam.split('.');
        autoCid = String(parts[0] || '').trim().toUpperCase();
        autoLast4 = String(parts[1] || '').replace(/\D/g, '').slice(-4);
      }
      if (!autoCid || (autoMob.length !== 10 && autoLast4.length !== 4)) return null;

      const stripAuthParamsFromUrl = (shareIdVal) => {
        try {
          if (!window.history || typeof window.history.replaceState !== 'function') return;
          const nextParams = new URLSearchParams(window.location.search || '');
          nextParams.delete('go');
          nextParams.delete('auto_mob');
          nextParams.delete('auto_cid');
          if (shareIdVal) nextParams.set('share_id', shareIdVal);
          const q = nextParams.toString();
          const newUrl = window.location.pathname + (q ? '?' + q : '') + (window.location.hash || '');
          window.history.replaceState(null, '', newUrl);
        } catch (_) { }
      };

      const curMob = getUserMobile();
      const matchesCurrent = (autoMob.length === 10 && curMob === autoMob) || (autoLast4.length === 4 && curMob.length === 10 && curMob.slice(-4) === autoLast4);
      if (matchesCurrent) {
        stripAuthParamsFromUrl(getUserShareId());
        return { mode: 'already_self', mobile: curMob, cid: autoCid };
      }

      if (curMob && curMob.length === 10 && !matchesCurrent) {
        stripAuthParamsFromUrl('');
        setTimeout(() => {
          try { if (typeof searchBinaryTreeRef === 'function') searchBinaryTreeRef(autoCid); } catch (_) { }
          toast(`ℹ️ आप पहले से ${curMob} से लॉगिन हैं — ${autoCid} का Tree खोला गया!`, 'info');
        }, 700);
        return { mode: 'different_user_focused', mobile: autoMob || curMob, cid: autoCid };
      }

      // Brand-new or logged-out browser: strictly verify (?go=CID.LAST4 OR auto_mob+auto_cid) live against Supabase
      const headers = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY };
      const nodeQuery = autoMob.length === 10
        ? `${SUPABASE_URL}/rest/v1/team_network_nodes?member_mobile=eq.${encodeURIComponent(autoMob)}&select=member_mobile,member_name,member_profile_id,member_share_id,company_distributor_id&limit=1`
        : `${SUPABASE_URL}/rest/v1/team_network_nodes?company_distributor_id=ilike.${encodeURIComponent(autoCid)}&select=member_mobile,member_name,member_profile_id,member_share_id,company_distributor_id&limit=1`;
      const nodeRes = await fetch(nodeQuery, { headers }).catch(() => null);
      const nodeRows = (nodeRes && nodeRes.ok) ? await nodeRes.json() : [];
      const nodeRow = Array.isArray(nodeRows) ? nodeRows[0] : null;
      const nodeMob = cleanMob10(nodeRow && nodeRow.member_mobile);
      const nodeCid = String((nodeRow && nodeRow.company_distributor_id) || '').trim().toUpperCase();
      const okCid = Boolean(nodeRow && nodeCid === autoCid);
      const okMob = autoMob.length === 10 ? (nodeMob === autoMob) : (autoLast4.length === 4 && nodeMob.slice(-4) === autoLast4);
      if (!okCid || !okMob || nodeMob.length !== 10) {
        stripAuthParamsFromUrl('');
        return { mode: 'verification_failed', mobile: autoMob, cid: autoCid };
      }
      autoMob = nodeMob;

      const profRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${encodeURIComponent(autoMob)},mobile.eq.91${encodeURIComponent(autoMob)})&select=id,full_name,mobile,share_id,referral_code,referred_by,role,is_active,membership_level,district,address&order=is_active.desc,created_at.desc&limit=1`, { headers }).catch(() => null);

      const profRows = (profRes && profRes.ok) ? await profRes.json() : [];
      const profRow = Array.isArray(profRows) ? profRows[0] : null;
      const officialId = (profRow && profRow.id) || nodeRow.member_profile_id || null;
      if (!officialId) {
        stripAuthParamsFromUrl('');
        return { mode: 'missing_profile_uuid', mobile: autoMob, cid: autoCid };
      }
      const officialName = (profRow && profRow.full_name) || nodeRow.member_name || 'आरोग्यम साथी';
      const officialShareId = (profRow && profRow.share_id) || nodeRow.member_share_id || ('AI' + autoMob.slice(-6));
      const userObj = {
        id: officialId,
        name: officialName,
        full_name: officialName,
        mobile: autoMob,
        phone: autoMob,
        share_id: officialShareId,
        referral_code: (profRow && profRow.referral_code) || 'AI000004',
        referred_by: (profRow && profRow.referred_by) || null,
        role: (profRow && profRow.role) || 'user',
        is_active: Boolean(profRow && profRow.is_active),
        membership_level: (profRow && profRow.membership_level) || 'free',
        district: (profRow && profRow.district) || '',
        address: (profRow && profRow.address) || '',
        company_distributor_id: autoCid,
        source: 'WelcomeLinkAutoLogin'
      };

      localStorage.setItem('AI_USER', JSON.stringify(userObj));
      localStorage.setItem('AI_PROFILE', JSON.stringify(userObj));
      localStorage.setItem('UCAS_USER', JSON.stringify(userObj));
      localStorage.setItem('aim_user_mobile', autoMob);
      localStorage.setItem('user_phone', autoMob);
      localStorage.setItem('aarogyam_user_phone', autoMob);
      localStorage.setItem('SAKHI_USER_PHONE', autoMob);
      localStorage.setItem('aim_user_name', officialName);
      localStorage.setItem('user_name', officialName);
      localStorage.setItem('aarogyam_user_name', officialName);
      localStorage.setItem('SAKHI_USER_NAME', officialName);
      localStorage.setItem('user_share_id', officialShareId);
      localStorage.setItem('aarogyam_user_share_id', officialShareId);
      localStorage.setItem('aarogyam_user_registered', 'true');
      localStorage.setItem('wb_registered', 'true');
      localStorage.setItem('AI_SESSION', JSON.stringify({
        userId: officialId,
        user_id: officialId,
        mobile: autoMob,
        share_id: officialShareId,
        referral_share_id: (profRow && profRow.referral_code) || 'AI000004',
        active: true,
        loginTime: new Date().toISOString()
      }));

      if (window.V1_SESSION && typeof window.V1_SESSION.syncAndHealSession === 'function') {
        window.V1_SESSION.syncAndHealSession();
      }
      if (typeof window.syncLoginDeviceToCloud === 'function') {
        window.syncLoginDeviceToCloud(userObj, autoMob);
      }
      if (typeof window.updateUniversalDrawerProfile === 'function') {
        window.updateUniversalDrawerProfile();
      }
      try {
        window.dispatchEvent(new CustomEvent('ai:user-logged-in', { detail: userObj }));
      } catch (_) { }
      stripAuthParamsFromUrl(officialShareId);
      toast(`🎉 स्वागत है ${officialName} (${autoCid})! आपकी अपनी ID खुल गई है!`, 'success');
      return { mode: 'auto_logged_in', mobile: autoMob, cid: autoCid, shareId: officialShareId };
    } catch (_) {
      return null;
    }
  }

  function bootTeamNetworkEngine() {
    ensureUniversalTreeStyles();
    const runInit = async () => {
      const autoLoginRes = await processDirectInviteAutoLogin();
      if (autoLoginRes && autoLoginRes.mode === 'auto_logged_in' && window.AarogyamETailer) {
        try {
          if (typeof window.AarogyamETailer.renderDiaryFollowups === 'function') window.AarogyamETailer.renderDiaryFollowups();
          if (typeof window.AarogyamETailer.renderTodoPlanner === 'function') window.AarogyamETailer.renderTodoPlanner();
          if (typeof window.AarogyamETailer.renderEntryPageContactList === 'function') window.AarogyamETailer.renderEntryPageContactList(1);
        } catch (_) { }
      }
      if (document.getElementById('tnCloudRadarDashboardMount')) {
        // Ensure initial active strips ('tree' + 'retail' Income Calculator) match DOM display cleanly
        ['tree', 'reports', 'retail', 'autoship', 'cashflow', 'suggestions'].forEach(k => {
          const openNow = acOpenStrips.has(k);
          const b = document.getElementById('acStripBody_' + k);
          const btn = document.getElementById('acStripBtn_' + k);
          if (b) b.style.display = openNow ? 'block' : 'none';
          if (btn) btn.classList.toggle('is-active', openNow);
        });
        refreshCloudRadarUI(false);
        // Retry once cleanly in case session/profile finishes hydrating late on mobile PWA
        setTimeout(() => {
          if (!latestSnapshot && getUserMobile().length === 10) {
            refreshCloudRadarUI(false);
          }
        }, 1600);
      } else if (
        getUserMobile().length === 10 &&
        (document.getElementById('tabPanelTeamEntry') ||
          document.getElementById('diaryFollowupList') ||
          document.getElementById('todoNetworkListMount') ||
          document.getElementById('todoTodayList') ||
          document.getElementById('kbCustomerList'))
      ) {
        const renderNetworkViews = () => {
          ensureDiaryPromotesJoinedNetworkMembers();
          try {
            if (window.AarogyamETailer) {
              if (typeof window.AarogyamETailer.renderDiaryFollowups === 'function') window.AarogyamETailer.renderDiaryFollowups();
              if (typeof window.AarogyamETailer.renderTodoPlanner === 'function') window.AarogyamETailer.renderTodoPlanner();
              if (typeof window.AarogyamETailer.renderTeamNetworkTodoSection === 'function') window.AarogyamETailer.renderTeamNetworkTodoSection(false);
              if (typeof window.AarogyamETailer.renderEntryPageContactList === 'function') window.AarogyamETailer.renderEntryPageContactList(1);
            }
          } catch (_) { }
        };
        const snapshotPromise = fetchMyRadarSnapshot(false).catch(() => null);
        const descendantsPromise = fetchAllDescendantsWithTargets(false).catch(() => []);
        snapshotPromise.then(snap => {
          if (snap) renderNetworkViews();
        });
        Promise.all([snapshotPromise, descendantsPromise]).then(async () => {
          await checkDiaryContactsNetworkLockStatus(false).catch(() => false);
          renderNetworkViews();
        }).catch(err => console.warn('Background My Team hydration notice:', err));
      }
      if (document.getElementById('tabPanelTeamEntry')) {
        hydrateSelfTeamDefaultsOnForm();
        try {
          const tParam = new URLSearchParams(window.location.search).get('tab');
          if (tParam === 'team') switchEntryPageTab('team');
        } catch (_) { }
      }
    };
    setTimeout(runInit, 250);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootTeamNetworkEngine);
  } else {
    bootTeamNetworkEngine();
  }

  function getAllLoadedNetworkNodes() {
    const byMob = new Map();
    const put = (obj, extraSide) => {
      if (!obj || !obj.member_mobile) return;
      const m = cleanMob10(obj.member_mobile);
      if (m.length !== 10) return;
      const prev = byMob.get(m) || {};
      byMob.set(m, Object.assign({}, prev, obj, extraSide ? { _root_side: obj._root_side || extraSide } : {}));
    };
    (latestSnapshot?.direct_children || []).forEach(c => {
      const directChild = Object.assign({}, c, { _watch_path: c.team_side === 'team_2' });
      put(directChild, c.team_side === 'team_2' ? 'team_2' : 'team_1');
    });
    for (const arr of treeCacheByParent.values()) {
      (Array.isArray(arr) ? arr : []).forEach(x => put(x));
    }
    if (Array.isArray(allDescendantsCache)) {
      allDescendantsCache.forEach(d => {
        const t = allDescendantsTargetsMap.get(d.member_mobile) || {};
        put(Object.assign({}, d, t));
      });
    }
    return Array.from(byMob.values());
  }

  window.AarogyamTeamNetwork = {
    switchEntryPageTab,
    handlePlacementParentChange,
    handleMemberMobileAutoLookup,
    refreshUserFormResolvers,
    autoLookupQuickJoinMobile,
    resolveQuickJoinIntroducer,
    openUserJoinWelcomeModal,
    processDirectInviteAutoLogin,
    ensureDiaryPromotesJoinedNetworkMembers,
    ensureDiaryPromotesJoinedNetworkMembers,
    checkDiaryContactsNetworkLockStatus,
    transferDiaryTargetOnNetworkJoin,
    getAllLoadedNetworkNodes,
    getActiveCycleMeta,
    _setFyHistoryExpanded: (v) => { fyHistoryExpanded = Boolean(v); },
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
    calcCyclePayoutSummary,
    openMyAccountModal,
    saveMyAccountPrevIncome,
    openPowerCarryForwardModal,
    savePowerCarryForward,
    searchBinaryTreeRef,
    handleEntryTreeSearchInput,
    focusTreeMemberByMobile,
    clearTreeSearch,
    openPathTrackerModal,
    openBinaryActionHubModal,
    handleWheelAddEtailerClick,
    jumpToLowestFreeSlotAndOpenJoin,
    openGenerationTreeModal,
    toggleGenModalBranch,
    downloadGenerationCsv,
    drillGenerationTree,
    jumpGenerationBreadcrumb,
    setGenListPage,
    openConsumerListModal,
    openQuickDiaryAddFromTree,
    openAddFromContactForTree,
    renderEntryTabBinaryTree,
    getNetworkMembersForFollowupAndTodo,
    getTeamOnlyTargetAmount,
    getTeamOnlyAchievementAmount,
    getWorkingTargetAmount,
    getWatchTargetAmount,
    getWorkingAchievementAmount,
    showToast: toast,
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
    searchDownlineMembersServer,
    downloadTeamExcelWorkbook,
    ensureProfileForTeamJoin,
    setTreeFilter: (f) => { activeTreeFilter = f; treePage = 1; genListPage = 1; if (latestSnapshot) renderTeamRadarSummaryAndTables(latestSnapshot); },
    setTreeSearch: (q) => {
      activeTreeSearch = q || '';
      treePage = 1;
      genListPage = 1;
      renderLiveTreeSearchMatches(activeTreeSearch, 'tnRadarTreeSearchMatches', 'radar');
      if (latestSnapshot) renderTreeNodes(latestSnapshot.direct_children);
    },
    setG1Search: (q) => { g1SearchQuery = q || ''; if (latestSnapshot) renderG1Table(latestSnapshot.g1_members); },
    setTurnoverSearch: (q) => { turnoverSearchQuery = q || ''; if (latestSnapshot) renderTurnoverTable(latestSnapshot.direct_children); },
    getLatestSnapshot: () => latestSnapshot
  };
})(window, document);
