/* Admin All Surveys & User Coaching Directory — Full-Page & Paginated (20 per page) */

import { initAdminLayout } from './admin-main.js?v=20261203_v44';

const PAGE_SIZE = 20;
const ADMIN_COACH_CACHE_KEY = 'AI_ADMIN_COACHING_CACHE_V1';
const ADMIN_CFG_KEY = 'AI_ADMIN_SMART_ETAILER_CONFIG';

function escHtml(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cleanMob10(v) {
  const d = String(v || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : d;
}

async function fetchAllPagedRows(db, table, selectCols, orderCol = null) {
  const batchSize = 1000;
  const allRows = [];
  for (let page = 0; page < 25; page++) {
    const from = page * batchSize;
    const to = from + batchSize - 1;
    let q = db.from(table).select(selectCols).range(from, to);
    if (orderCol) q = q.order(orderCol, { ascending: false });
    const res = await q;
    if (res && res.error) {
      console.warn(`fetchAllPagedRows(${table}) notice:`, res.error.message || res.error);
      break;
    }
    const rows = (res && Array.isArray(res.data)) ? res.data : [];
    allRows.push(...rows);
    if (rows.length < batchSize) break;
  }
  return allRows;
}

function getAdminCycleCfg() {
  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth() + 1;
  const d = today.getDate();
  const todayIso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let defKey = `${y}-${String(m).padStart(2, '0')}-C1`, defStart = `${y}-${String(m).padStart(2, '0')}-05`, defEnd = `${y}-${String(m).padStart(2, '0')}-20`;
  if (todayIso <= '2026-12-16') {
    defKey = '2026-11-C2'; defStart = '2026-11-21'; defEnd = '2026-12-16';
  } else if (todayIso <= '2026-12-20') {
    defKey = '2026-12-C1'; defStart = '2026-12-17'; defEnd = '2026-12-20';
  } else if (d < 5 || d > 20) {
    let cmY = y, cmM = m;
    if (d < 5) { cmM -= 1; if (cmM < 1) { cmM = 12; cmY -= 1; } }
    const cmStr = `${cmY}-${String(cmM).padStart(2, '0')}`;
    let nxY = cmY, nxM = cmM + 1;
    if (nxM > 12) { nxM = 1; nxY += 1; }
    defKey = `${cmStr}-C2`; defStart = `${cmStr}-21`; defEnd = `${nxY}-${String(nxM).padStart(2, '0')}-05`;
  }
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(ADMIN_CFG_KEY) || '{}'); } catch (_) { }
  return {
    active_cycle_key: saved.active_cycle_key || defKey,
    official_cycle_start_date: (saved.official_cycle_start_date || defStart).split('T')[0],
    official_cycle_end_date: (saved.official_cycle_end_date || defEnd).split('T')[0],
    raw: saved
  };
}

export async function initAllSurveys() {
  initAdminLayout('User Targets & Survey Coaching Directory', 'User Targets, Team Targets, Live Cycle Timer & Team Survey Drilldown (Full-Page, 20 Per Page).');

  const content = document.getElementById('page-content');
  if (!content) return;

  let userPage = 1;
  let memPage = 1;
  let memSearchQuery = '';
  let memFilterMode = 'all';
  let expandedUserMob = null;
  let cycleTimerInterval = null;
  let memoryPayload = null;

  content.innerHTML = `
    <style>
      @media (max-width: 768px) {
        .adm-users-desktop-wrap { display: none !important; }
        .adm-users-mobile-cards { display: flex !important; flex-direction: column; gap: 10px; }
      }
      @media (min-width: 769px) {
        .adm-users-mobile-cards { display: none !important; }
      }
    </style>

    <!-- FULL-PAGE USER TARGETS, TEAM DIRECTORY & 15-DAY CYCLE MONITOR -->
    <div class="admin-section" style="margin-bottom:0;">
      <div class="admin-card" style="background:#0f172a; border:2px solid #2563eb; border-radius:14px; padding:16px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <div>
            <div style="font-size:1.1rem; font-weight:900; color:#ffffff;">🎯 सभी यूज़र्स का टारगेट, टीम टारगेट व 15-दिन साइकिल मॉनिटर</div>
            <div id="allSurveysCacheStatus" style="font-size:0.76rem; color:#93c5fd; font-weight:700; margin-top:2px;">💾 लोकल कैशे से तुरंत लोड (केवल Refresh दबाने पर Supabase कॉल जाएगी)</div>
          </div>
          <button type="button" id="btnAllSurveysRefreshAll" style="background:#16a34a; color:#ffffff; border:none; border-radius:8px; padding:9px 16px; font-weight:900; font-size:0.84rem; cursor:pointer; box-shadow:0 2px 8px rgba(22,163,74,0.35);">
            🔄 Refresh Live Data
          </button>
        </div>

        <!-- Netsurf-Style Cycle Countdown + Admin Date Extension Controls -->
        <div style="background:#f1f5f9; border-radius:12px; padding:12px 14px; color:#0f172a; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:12px;">
          <div>
            <div id="admNsNowDate" style="font-size:0.80rem; font-weight:800; color:#475569;">Date : --</div>
            <div id="admNsNowTime" style="font-size:0.95rem; font-weight:900; color:#1e293b;">Time : --:--:--</div>
            <div id="admNsCycleEndsTxt" style="font-size:1.02rem; font-weight:900; color:#0f172a; margin-top:2px;">CYCLE ENDS: --.--.--</div>
            <div id="admNsCycleKeyBadge" style="font-size:0.74rem; font-weight:800; color:#1d4ed8; margin-top:2px;"></div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(4, minmax(46px, 1fr)); gap:6px; text-align:center;">
            <div>
              <div style="font-size:0.65rem; font-weight:900; color:#334155; margin-bottom:3px;">DAYS</div>
              <div id="admNsTimerDays" style="background:#3f444d; color:#fff; font-weight:900; font-size:1.08rem; padding:7px 9px; border-radius:8px;">0</div>
            </div>
            <div>
              <div style="font-size:0.65rem; font-weight:900; color:#334155; margin-bottom:3px;">HOURS</div>
              <div id="admNsTimerHours" style="background:#3f444d; color:#fff; font-weight:900; font-size:1.08rem; padding:7px 9px; border-radius:8px;">00</div>
            </div>
            <div>
              <div style="font-size:0.65rem; font-weight:900; color:#334155; margin-bottom:3px;">MIN.</div>
              <div id="admNsTimerMins" style="background:#3f444d; color:#fff; font-weight:900; font-size:1.08rem; padding:7px 9px; border-radius:8px;">00</div>
            </div>
            <div>
              <div style="font-size:0.65rem; font-weight:900; color:#334155; margin-bottom:3px;">SEC.</div>
              <div id="admNsTimerSecs" style="background:#3f444d; color:#fff; font-weight:900; font-size:1.08rem; padding:7px 9px; border-radius:8px;">00</div>
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:flex-end;">
            <div>
              <label style="display:block; font-size:0.68rem; font-weight:800; color:#334155;">Cycle Key:</label>
              <input type="text" id="admSurveysCycleKeyInput" style="padding:6px 8px; border:1.5px solid #94a3b8; border-radius:6px; font-weight:800; font-size:0.78rem; width:105px;">
            </div>
            <div>
              <label style="display:block; font-size:0.68rem; font-weight:800; color:#334155;">Closing Date (बढ़ाएं):</label>
              <input type="date" id="admSurveysCycleEndInput" style="padding:5px 8px; border:1.5px solid #94a3b8; border-radius:6px; font-weight:800; font-size:0.78rem;">
            </div>
            <button type="button" id="btnAdmSurveysSaveCycleDate" style="background:#1d4ed8; color:#fff; border:none; border-radius:7px; padding:7px 11px; font-weight:800; font-size:0.76rem; cursor:pointer;">💾 डेट सेव</button>
            <button type="button" id="btnAdmSurveysCloseCycleAll" style="background:#dc2626; color:#fff; border:none; border-radius:7px; padding:7px 11px; font-weight:900; font-size:0.76rem; cursor:pointer;">✅ Closing Final</button>
          </div>
        </div>

        <!-- Grand Totals Across All Users -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-bottom:14px;">
          <div style="background:#1e293b; border-left:4px solid #facc15; border-radius:10px; padding:10px;">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">सबका कुल पर्सनल टारगेट</div>
            <div id="admGrandPersonalTarget" style="font-size:1.22rem; font-weight:900; color:#facc15; margin-top:2px;">₹0</div>
          </div>
          <div style="background:#1e293b; border-left:4px solid #c084fc; border-radius:10px; padding:10px;">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">सबका कुल टीम टारगेट (बँटा)</div>
            <div id="admGrandTeamTarget" style="font-size:1.22rem; font-weight:900; color:#c084fc; margin-top:2px;">₹0</div>
          </div>
          <div style="background:#1e293b; border-left:4px solid #4ade80; border-radius:10px; padding:10px;">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">सबका कुल अचीवमेंट</div>
            <div id="admGrandAchieved" style="font-size:1.22rem; font-weight:900; color:#4ade80; margin-top:2px;">₹0</div>
          </div>
          <div style="background:#1e293b; border-left:4px solid #38bdf8; border-radius:10px; padding:10px;">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">कुल सक्रिय यूज़र्स / सर्वे</div>
            <div id="admGrandCounts" style="font-size:1.05rem; font-weight:900; color:#38bdf8; margin-top:2px;">0 / 0</div>
          </div>
        </div>

        <!-- Users Directory Search + Filter (20 Per Page Full-Page View) -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px; margin-bottom:10px;">
          <input type="text" id="admSurveysDirSearch" placeholder="🔎 यूज़र नाम या मोबाइल खोजें..." style="background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px; font-size:0.82rem;">
          <select id="admSurveysDirSort" style="background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px; font-size:0.82rem; font-weight:700;">
            <option value="desc_surveys">📊 सर्वे संख्या (ज़्यादा ➔ कम)</option>
            <option value="gap_high">⚠️ कम टारगेट बाँटा (Gap ज़्यादा)</option>
            <option value="desc_target">🎯 पर्सनल टारगेट (ज़्यादा ➔ कम)</option>
            <option value="gte_10">10+ सर्वे वाले यूज़र</option>
            <option value="gte_25">25+ सर्वे वाले यूज़र</option>
          </select>
        </div>
        <div id="admSurveysUsersContainer"></div>
      </div>
    </div>
  `;

  // Setup Admin Live Countdown Timer (Matches Netsurf Screenshot)
  function syncAdminCycleInputs() {
    const cfg = getAdminCycleCfg();
    const kEl = document.getElementById('admSurveysCycleKeyInput');
    const eEl = document.getElementById('admSurveysCycleEndInput');
    if (kEl && !kEl.value) kEl.value = cfg.active_cycle_key;
    if (eEl && !eEl.value) eEl.value = cfg.official_cycle_end_date;
  }
  syncAdminCycleInputs();

  function tickAdminCountdown() {
    const cfg = getAdminCycleCfg();
    const now = new Date();
    const endDateStr = (document.getElementById('admSurveysCycleEndInput')?.value || cfg.official_cycle_end_date || '2026-12-16').split('T')[0];
    const endDt = new Date(endDateStr + 'T23:59:59');
    const diff = Math.max(0, endDt - now);
    const dd = Math.floor(diff / 86400000);
    const hh = Math.floor((diff % 86400000) / 3600000);
    const mm = Math.floor((diff % 3600000) / 60000);
    const ss = Math.floor((diff % 60000) / 1000);
    const endParts = endDateStr.split('-');
    const endDDMMYY = endParts.length === 3 ? `${endParts[2]}.${endParts[1]}.${endParts[0].slice(-2)}` : '--.--.--';
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('admNsNowDate', `Date : ${now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}`);
    setT('admNsNowTime', `Time : ${now.toLocaleTimeString('en-GB', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}`);
    setT('admNsCycleEndsTxt', `CYCLE ENDS: ${endDDMMYY}`);
    setT('admNsCycleKeyBadge', `सक्रिय साइकिल: ${cfg.active_cycle_key} (${cfg.official_cycle_start_date} ➔ ${endDateStr})`);
    setT('admNsTimerDays', String(dd));
    setT('admNsTimerHours', String(hh).padStart(2, '0'));
    setT('admNsTimerMins', String(mm).padStart(2, '0'));
    setT('admNsTimerSecs', String(ss).padStart(2, '0'));
  }
  tickAdminCountdown();
  if (cycleTimerInterval) clearInterval(cycleTimerInterval);
  cycleTimerInterval = setInterval(() => {
    if (!document.getElementById('admNsTimerDays')) { clearInterval(cycleTimerInterval); return; }
    tickAdminCountdown();
  }, 1000);

  function getCachedCoaching() {
    if (memoryPayload && Array.isArray(memoryPayload.users) && memoryPayload.users.length > 0) return memoryPayload;
    try { return JSON.parse(localStorage.getItem(ADMIN_COACH_CACHE_KEY) || 'null'); } catch (_) { return null; }
  }

  async function refreshCoachingCacheFromCloud() {
    const btn = document.getElementById('btnAllSurveysRefreshAll');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ लोड हो रहा है...'; }
    try {
      const db = window.dbClient || window.supabaseClient || window.supabase;
      if (!db) throw new Error('Supabase unavailable');
      const [profsRows, retailRows, diaryRows, surveysRows, closingsRows, cfgRes] = await Promise.all([
        fetchAllPagedRows(db, 'profiles', 'id, full_name, mobile, share_id, referral_code'),
        fetchAllPagedRows(db, 'retail_distributor_vault', 'user_mobile, distributor_name, share_id, friday_retail_total, fortnight_turnover, dsr_counters_json, myteam_state_json, active_cycle_key, last_synced_at'),
        fetchAllPagedRows(db, 'smart_diary_vault', 'mobile, entries, updated_at'),
        fetchAllPagedRows(db, 'surveys', 'id, profile_id, name, mobile, village, district, category_answers, created_at'),
        fetchAllPagedRows(db, 'myteam_cycle_closings', 'user_mobile, cycle_key, fy_label, fy_quarter, final_achieved_amount, closing_date', 'closing_date'),
        db.from('site_configs').select('key, value').eq('key', 'smart_etailer_config').limit(1)
      ]);

      if (cfgRes && cfgRes.data && cfgRes.data[0] && cfgRes.data[0].value) {
        try { localStorage.setItem(ADMIN_CFG_KEY, JSON.stringify(cfgRes.data[0].value)); } catch (_) { }
        const c = getAdminCycleCfg();
        if (document.getElementById('admSurveysCycleKeyInput')) document.getElementById('admSurveysCycleKeyInput').value = c.active_cycle_key;
        if (document.getElementById('admSurveysCycleEndInput')) document.getElementById('admSurveysCycleEndInput').value = c.official_cycle_end_date;
      }

      const usersMap = new Map();
      const ensureU = (mob, name, shareId, profileId) => {
        const m = cleanMob10(mob);
        if (!m || m.length !== 10) return null;
        if (!usersMap.has(m)) {
          usersMap.set(m, {
            mobile: m, profileId: profileId || '', name: name || ('साथी ' + m.slice(-4)), shareId: shareId || '',
            universalTarget: 0, personalAchieved: 0, allocatedTotal: 0, targetsGivenCount: 0,
            totalContacts: 0, points: 15, entries: [], surveysList: [], closings: [], lastSyncedAt: ''
          });
        }
        const u = usersMap.get(m);
        if (name && (!u.name || u.name.startsWith('साथी '))) u.name = name;
        if (shareId && !u.shareId) u.shareId = shareId;
        if (profileId && !u.profileId) u.profileId = profileId;
        return u;
      };

      const profById = {}, profByShare = {};
      profsRows.forEach(p => {
        if (p.id) profById[p.id] = p;
        if (p.share_id) profByShare[String(p.share_id).toUpperCase()] = p;
        ensureU(p.mobile, p.full_name, p.share_id, p.id);
      });

      retailRows.forEach(rv => {
        const u = ensureU(rv.user_mobile, rv.distributor_name, rv.share_id);
        if (!u) return;
        const rt = (rv.dsr_counters_json && rv.dsr_counters_json.radarTargets) || (rv.myteam_state_json && rv.myteam_state_json.radarTargets) || {};
        u.universalTarget = Number(rt.salesTarget) || Number(rv.fortnight_turnover) || u.universalTarget;
        u.personalAchieved = Math.max(u.personalAchieved, Number(rt.salesAchieved) || 0);
        if (rv.myteam_state_json && Number(rv.myteam_state_json.userPoints) > 0) u.points = Number(rv.myteam_state_json.userPoints);
        if (rv.last_synced_at) u.lastSyncedAt = rv.last_synced_at;
      });

      diaryRows.forEach(dv => {
        const u = ensureU(dv.mobile, '', '');
        if (!u) return;
        let list = [];
        try { list = typeof dv.entries === 'string' ? JSON.parse(dv.entries) : dv.entries; } catch (_) { }
        if (Array.isArray(list)) {
          u.entries = list.map(e => ({
            name: e.name || 'साथी',
            mobile: e.mobile || '',
            place: e.place || '',
            target_amount: Number(e.target_amount) || 0,
            achieved_amount: Number(e.achieved_amount) || 0,
            target_start_date: e.target_start_date || '',
            target_end_date: e.target_end_date || '',
            activity_log: Array.isArray(e.activity_log) ? e.activity_log.slice(0, 15) : []
          }));
          u.totalContacts = u.entries.length;
          let alloc = 0, given = 0, memAch = 0;
          u.entries.forEach(e => {
            if (e.target_amount > 0) { alloc += e.target_amount; given++; }
            memAch += e.achieved_amount;
          });
          u.allocatedTotal = alloc;
          u.targetsGivenCount = given;
          u.personalAchieved += memAch;
        }
        if (dv.updated_at && (!u.lastSyncedAt || dv.updated_at > u.lastSyncedAt)) u.lastSyncedAt = dv.updated_at;
      });

      surveysRows.forEach(s => {
        const ca = (s && typeof s.category_answers === 'object' && s.category_answers) ? s.category_answers : {};
        const byMob = cleanMob10(ca.created_by_mobile || ca.distributor_mobile || '');
        const pOwner = (s.profile_id && profById[s.profile_id]) || (ca.referred_by && profByShare[String(ca.referred_by).toUpperCase()]) || null;
        const ownerMob = byMob || cleanMob10(pOwner && pOwner.mobile);
        const u = ensureU(ownerMob, pOwner && pOwner.full_name, pOwner && pOwner.share_id, pOwner && pOwner.id);
        if (u) {
          u.surveysList.push({ name: s.name || 'किसान/ग्राहक', mobile: cleanMob10(s.mobile), place: s.village || s.district || '' });
        }
      });

      closingsRows.forEach(cl => {
        const u = ensureU(cl.user_mobile, '', '');
        if (u) u.closings.push(cl);
      });

      const usersArr = Array.from(usersMap.values()).map(u => {
        u.effectiveSurveyCount = u.surveysList.length;
        u.unassignedCount = Math.max(0, u.totalContacts - u.targetsGivenCount);
        return u;
      });
      const payload = { fetchedAt: new Date().toISOString(), totalSurveyRows: surveysRows.length, users: usersArr };
      memoryPayload = payload;
      try { localStorage.setItem(ADMIN_COACH_CACHE_KEY, JSON.stringify(payload)); } catch (_) { }
      userPage = 1;
      renderUsersDirectory(payload);
    } catch (err) {
      console.warn('All-surveys coaching refresh notice:', err);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔄 Refresh Live Data'; }
    }
  }

  function buildUserMembersData(u) {
    const entryByMob = new Map();
    const members = [];
    let totalCalls = 0, totalWa = 0, totalSms = 0;
    (u.entries || []).forEach(e => {
      const m = cleanMob10(e.mobile);
      if (m) entryByMob.set(m, true);
      const logs = Array.isArray(e.activity_log) ? e.activity_log : [];
      logs.forEach(l => {
        if (l.type === 'call') totalCalls++;
        else if (l.type === 'whatsapp') totalWa++;
        else if (l.type === 'sms') totalSms++;
      });
      members.push({
        name: e.name || 'साथी',
        mobile: m,
        place: e.place || '',
        target: Number(e.target_amount) || 0,
        achieved: Number(e.achieved_amount) || 0,
        startDate: e.target_start_date || '',
        endDate: e.target_end_date || '',
        logsCount: logs.length,
        lastRemark: (logs[0] && logs[0].remark) ? logs[0].remark : '',
        sourceType: 'diary'
      });
    });
    (u.surveysList || []).forEach(sv => {
      if (!sv.mobile || !entryByMob.has(sv.mobile)) {
        if (sv.mobile) entryByMob.set(sv.mobile, true);
        members.push({
          name: sv.name || 'सर्वे संपर्क',
          mobile: sv.mobile || '',
          place: sv.place || '',
          target: 0,
          achieved: 0,
          startDate: '',
          endDate: '',
          logsCount: 0,
          lastRemark: '',
          sourceType: 'survey'
        });
      }
    });
    return { members, totalCalls, totalWa, totalSms };
  }

  function buildMemberWaLink(u, mem) {
    if (!mem.mobile || mem.mobile.length !== 10) return '#';
    const rem = Math.max(0, mem.target - mem.achieved);
    const pct = mem.target > 0 ? Math.round((mem.achieved / mem.target) * 100) : 0;
    const period = (mem.startDate && mem.endDate) ? `${mem.startDate} से ${mem.endDate}` : 'इस साइकिल';
    const txt = mem.target > 0
      ? `🙏 नमस्ते *${mem.name}* जी!\n\nआपके सीनियर लीडर *${u.name}* के साथ *${period}* तक आपका *₹${mem.target.toLocaleString('hi-IN')}* का *Netsurf* बिज़नेस टारगेट तय हुआ था।\n\n📊 *अभी तक का हिसाब:*\n• 🎯 कुल टारगेट: *₹${mem.target.toLocaleString('hi-IN')}*\n• 🏆 अब तक पूरा हुआ: *₹${mem.achieved.toLocaleString('hi-IN')} (${pct}%)*\n• ⏳ अभी बाकी है: *₹${rem.toLocaleString('hi-IN')}*\n\nकृपया समय रहते अपना बाकी का *Netsurf टारगेट* पूरा करने पर ध्यान दें। कोई मदद चाहिए तो तुरंत बताएं! 🤝\n- Aarogyam India टीम`
      : `🙏 नमस्ते *${mem.name}* जी!\n\nआप *${u.name}* जी के साथ *Netsurf* व *Aarogyam India* से जुड़े हैं। कृपया अपने इस साइकिल का बिज़नेस टारगेट सेट करें ताकि आपकी ग्रोथ तेज़ हो सके! 💪\n- Aarogyam India टीम`;
    return `https://wa.me/91${mem.mobile}?text=${encodeURIComponent(txt)}`;
  }

  function renderInlineMembersListHtml(u, members) {
    let filtered = members;
    const mq = memSearchQuery.trim().toLowerCase();
    if (mq) {
      filtered = filtered.filter(m =>
        (m.name && m.name.toLowerCase().includes(mq)) ||
        (m.mobile && m.mobile.includes(mq)) ||
        (m.place && m.place.toLowerCase().includes(mq)) ||
        (m.lastRemark && m.lastRemark.toLowerCase().includes(mq))
      );
    }
    if (memFilterMode === 'has_target') filtered = filtered.filter(m => m.target > 0);
    else if (memFilterMode === 'no_target') filtered = filtered.filter(m => m.target <= 0);
    else if (memFilterMode === 'has_achieved') filtered = filtered.filter(m => m.achieved > 0);
    else if (memFilterMode === 'has_activity') filtered = filtered.filter(m => m.logsCount > 0);
    else if (memFilterMode === 'survey_only') filtered = filtered.filter(m => m.sourceType === 'survey');

    const total = filtered.length;
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (memPage > totalPages) memPage = totalPages;
    if (memPage < 1) memPage = 1;
    const startIdx = (memPage - 1) * PAGE_SIZE;
    const endIdx = Math.min(startIdx + PAGE_SIZE, total);
    const paged = filtered.slice(startIdx, endIdx);

    if (total === 0) {
      return `<div style="font-size:0.80rem; color:#94a3b8; padding:12px; text-align:center; background:#1e293b; border-radius:8px;">इस खोज/फ़िल्टर में कोई टीम सदस्य या सर्वे संपर्क नहीं मिला।</div>`;
    }

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:0.74rem; color:#93c5fd; margin-bottom:6px;">
        <span>Showing <strong>${startIdx + 1}-${endIdx}</strong> of <strong>${total}</strong> Team/Survey Records (${PAGE_SIZE} Per Page)</span>
        <span>Page <strong>${memPage}</strong> / <strong>${totalPages}</strong></span>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${paged.map((mem, i) => `
          <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div>
              <div style="font-weight:800; color:#ffffff; font-size:0.84rem;">
                <span style="color:#94a3b8; font-size:0.75rem;">#${startIdx + i + 1}</span> ${escHtml(mem.name)}
                <span style="color:#38bdf8; font-size:0.76rem;">(${mem.mobile || '-'})</span>
                ${mem.sourceType === 'survey' ? `<span style="background:#334155; color:#bae6fd; padding:1px 6px; border-radius:4px; font-size:0.65rem; margin-left:4px;">Survey</span>` : ''}
              </div>
              ${mem.lastRemark
                ? `<div style="font-size:0.72rem; color:#cbd5e1;">📝 ${escHtml(mem.lastRemark)} (${mem.logsCount} गतिविधि)</div>`
                : `<div style="font-size:0.72rem; color:#94a3b8;">📍 ${escHtml(mem.place || '-')} • गतिविधि: ${mem.logsCount}</div>`}
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-size:0.78rem; font-weight:900; color:#facc15;">🎯 ₹${mem.target.toLocaleString('hi-IN')}</span>
              <span style="font-size:0.78rem; font-weight:900; color:#4ade80;">🏆 ₹${mem.achieved.toLocaleString('hi-IN')}</span>
              ${mem.mobile && mem.mobile.length === 10
                ? `<a href="${buildMemberWaLink(u, mem)}" target="_blank" style="background:#16a34a; color:#fff; padding:4px 9px; border-radius:6px; text-decoration:none; font-size:0.73rem; font-weight:800;">💬 WhatsApp</a>`
                : ''}
            </div>
          </div>
        `).join('')}
      </div>
      ${totalPages > 1 ? `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:10px; padding-top:8px; border-top:1px solid #1e293b;">
          <span style="font-size:0.76rem; color:#cbd5e1;">Page <strong>${memPage}</strong> of <strong>${totalPages}</strong> (कुल ${total})</span>
          <div style="display:flex; gap:8px; align-items:center;">
            <button type="button" class="btn-mem-prev-page" data-mob="${u.mobile}" style="background:#334155; color:#fff; border:none; padding:5px 11px; border-radius:6px; font-weight:800; font-size:0.76rem; cursor:${memPage <= 1 ? 'not-allowed' : 'pointer'}; opacity:${memPage <= 1 ? '0.45' : '1'};" ${memPage <= 1 ? 'disabled' : ''}>◀ Previous</button>
            <button type="button" class="btn-mem-next-page" data-mob="${u.mobile}" style="background:#2563eb; color:#fff; border:none; padding:5px 11px; border-radius:6px; font-weight:800; font-size:0.76rem; cursor:${memPage >= totalPages ? 'not-allowed' : 'pointer'}; opacity:${memPage >= totalPages ? '0.45' : '1'};" ${memPage >= totalPages ? 'disabled' : ''}>Next ▶</button>
          </div>
        </div>
      ` : ''}
    `;
  }

  function renderExpandedInlineUserCard(u) {
    const { members, totalCalls, totalWa, totalSms } = buildUserMembersData(u);
    const qMap = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    (u.closings || []).forEach(c => {
      if (qMap[c.fy_quarter] !== undefined) qMap[c.fy_quarter] += (Number(c.final_achieved_amount) || 0);
    });

    const coachMsg =
      `🙏 नमस्ते ${u.name} जी!\n\n` +
      `आपकी Netsurf डायरी में कुल *${u.totalContacts} लोग* जुड़े हैं, लेकिन आपने अभी तक सिर्फ़ *${u.targetsGivenCount} लोगों* को ही टारगेट दिया है (*${u.unassignedCount} लोग* अभी भी बाकी हैं)।\n` +
      `• 🎯 आपका मासिक Netsurf टारगेट: ₹${u.universalTarget.toLocaleString('hi-IN')}\n` +
      `• 🏆 अब तक पूरा हुआ: ₹${u.personalAchieved.toLocaleString('hi-IN')}\n\n` +
      `कृपया बचे हुए बाकी सभी *${u.unassignedCount} साथियों* में भी टारगेट बांटें और उनसे फोन पर बात करें — तभी आपका लक्ष्य समय पर पूरा हो पाएगा! 💪\n` +
      `- Aarogyam India सपोर्ट टीम`;

    return `
      <div class="adm-inline-user-box" data-user-mob="${u.mobile}" style="background:#0f172a; border:1.5px solid #38bdf8; border-radius:10px; padding:12px; margin-top:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div style="font-size:0.82rem; font-weight:800; color:#fde047;">
            📞 कॉल: ${totalCalls} • 💬 WA: ${totalWa} • 📩 SMS: ${totalSms} &nbsp;|&nbsp; FY क्वार्टर ➔ Q1: ₹${qMap.Q1.toLocaleString('hi-IN')} | Q2: ₹${qMap.Q2.toLocaleString('hi-IN')} | Q3: ₹${qMap.Q3.toLocaleString('hi-IN')} | Q4: ₹${qMap.Q4.toLocaleString('hi-IN')}
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <a href="https://wa.me/91${u.mobile}?text=${encodeURIComponent(coachMsg)}" target="_blank" style="background:#16a34a; color:#fff; padding:5px 11px; border-radius:6px; text-decoration:none; font-weight:800; font-size:0.76rem;">💬 यूज़र को कोचिंग भेजें</a>
            <button type="button" class="btn-inline-user-close-cycle" data-mob="${u.mobile}" style="background:#dc2626; color:#fff; border:none; padding:5px 10px; border-radius:6px; font-weight:800; font-size:0.75rem; cursor:pointer;">✅ इनका Closing Final</button>
          </div>
        </div>

        <div style="font-size:0.82rem; font-weight:800; color:#93c5fd; margin-bottom:8px;">
          👥 ${escHtml(u.name)} की टीम व सर्वे गतिविधि (कुल ${members.length} लोग — 20 प्रति पेज):
        </div>

        <!-- Team Member Search + Filter Controls -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:8px; margin-bottom:10px;">
          <input type="text" class="adm-inline-mem-search" value="${escHtml(memSearchQuery)}" placeholder="🔎 टीम सदस्य नाम / मोबाइल / जगह खोजें..." style="background:#1e293b; border:1px solid #475569; color:#fff; padding:7px 10px; border-radius:7px; font-size:0.80rem;">
          <select class="adm-inline-mem-filter" style="background:#1e293b; border:1px solid #475569; color:#fff; padding:7px 10px; border-radius:7px; font-size:0.80rem; font-weight:700;">
            <option value="all" ${memFilterMode === 'all' ? 'selected' : ''}>📋 सभी सदस्य व सर्वे (${members.length})</option>
            <option value="has_target" ${memFilterMode === 'has_target' ? 'selected' : ''}>🎯 जिन्हें टारगेट मिला (Target &gt; 0)</option>
            <option value="no_target" ${memFilterMode === 'no_target' ? 'selected' : ''}>⚠️ जिन्हें टारगेट नहीं मिला (Gap)</option>
            <option value="has_achieved" ${memFilterMode === 'has_achieved' ? 'selected' : ''}>🏆 जिनका अचीवमेंट &gt; 0</option>
            <option value="has_activity" ${memFilterMode === 'has_activity' ? 'selected' : ''}>📞 जिनमें कॉल / WA गतिविधि हुई</option>
            <option value="survey_only" ${memFilterMode === 'survey_only' ? 'selected' : ''}>📝 केवल सर्वे संपर्क</option>
          </select>
        </div>

        <div class="adm-inline-members-list">
          ${renderInlineMembersListHtml(u, members)}
        </div>
      </div>
    `;
  }

  function bindInlineMembersEvents(payload) {
    const dirEl = document.getElementById('admSurveysUsersContainer');
    if (!dirEl) return;

    const refreshSublist = (mob) => {
      const u = (payload && payload.users || []).find(x => x.mobile === mob);
      if (!u) return;
      const { members } = buildUserMembersData(u);
      const html = renderInlineMembersListHtml(u, members);
      dirEl.querySelectorAll(`.adm-inline-user-box[data-user-mob="${mob}"] .adm-inline-members-list`).forEach(box => {
        box.innerHTML = html;
      });
      bindMemberPageButtons(payload);
    };

    dirEl.querySelectorAll('.adm-inline-mem-search').forEach(inp => {
      inp.addEventListener('input', () => {
        memSearchQuery = inp.value;
        memPage = 1;
        const box = inp.closest('.adm-inline-user-box');
        if (box) refreshSublist(box.dataset.userMob);
      });
    });

    dirEl.querySelectorAll('.adm-inline-mem-filter').forEach(sel => {
      sel.addEventListener('change', () => {
        memFilterMode = sel.value;
        memPage = 1;
        const box = sel.closest('.adm-inline-user-box');
        if (box) refreshSublist(box.dataset.userMob);
      });
    });

    bindMemberPageButtons(payload);
  }

  function bindMemberPageButtons(payload) {
    const dirEl = document.getElementById('admSurveysUsersContainer');
    if (!dirEl) return;

    const updateSublist = (mob) => {
      const u = (payload && payload.users || []).find(x => x.mobile === mob);
      if (!u) return;
      const { members } = buildUserMembersData(u);
      const html = renderInlineMembersListHtml(u, members);
      dirEl.querySelectorAll(`.adm-inline-user-box[data-user-mob="${mob}"] .adm-inline-members-list`).forEach(box => {
        box.innerHTML = html;
      });
      bindMemberPageButtons(payload);
    };

    dirEl.querySelectorAll('.btn-mem-prev-page').forEach(btn => {
      btn.addEventListener('click', () => {
        if (memPage > 1) {
          memPage--;
          updateSublist(btn.dataset.mob);
        }
      });
    });

    dirEl.querySelectorAll('.btn-mem-next-page').forEach(btn => {
      btn.addEventListener('click', () => {
        memPage++;
        updateSublist(btn.dataset.mob);
      });
    });
  }

  function renderUsersDirectory(payloadOverride) {
    const dirEl = document.getElementById('admSurveysUsersContainer');
    const statusEl = document.getElementById('allSurveysCacheStatus');
    if (!dirEl) return;
    const payload = payloadOverride || getCachedCoaching();
    if (!payload || !Array.isArray(payload.users) || payload.users.length === 0) {
      dirEl.innerHTML = `<div style="padding:14px; background:#1e293b; border-radius:10px; color:#cbd5e1; text-align:center; font-size:0.84rem;">लोकल कैशे खाली है — ऊपर हरे <strong>🔄 Refresh Live Data</strong> बटन से डेटा लाएं।</div>`;
      return;
    }

    const profileUsers = payload.users
      .filter(u => Boolean(String(u.profileId || '').trim()))
      .map(u => ({
        ...u,
        effectiveSurveyCount: Array.isArray(u.surveysList) ? u.surveysList.length : 0,
        unassignedCount: Math.max(0, (Number(u.totalContacts) || 0) - (Number(u.targetsGivenCount) || 0))
      }));
    const cachedSurveyCount = payload.users.reduce((total, u) => total + (Array.isArray(u.surveysList) ? u.surveysList.length : 0), 0);
    const grandSurveys = Number.isFinite(Number(payload.totalSurveyRows))
      ? Number(payload.totalSurveyRows)
      : cachedSurveyCount;

    if (statusEl && payload.fetchedAt) {
      statusEl.textContent = `💾 लोकल कैशे से लोड • आखिरी सिंक: ${new Date(payload.fetchedAt).toLocaleString('hi-IN')}`;
    }

    let grandPersonal = 0, grandTeam = 0, grandAchieved = 0;
    profileUsers.forEach(u => {
      grandPersonal += (Number(u.universalTarget) || 0);
      grandTeam += (Number(u.allocatedTotal) || 0);
      grandAchieved += (Number(u.personalAchieved) || 0);
    });
    const setG = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setG('admGrandPersonalTarget', `₹${grandPersonal.toLocaleString('hi-IN')}`);
    setG('admGrandTeamTarget', `₹${grandTeam.toLocaleString('hi-IN')}`);
    setG('admGrandAchieved', `₹${grandAchieved.toLocaleString('hi-IN')}`);
    setG('admGrandCounts', `${profileUsers.length} Users • ${grandSurveys} Surveys`);

    const q = (document.getElementById('admSurveysDirSearch')?.value || '').trim().toLowerCase();
    const sortMode = document.getElementById('admSurveysDirSort')?.value || 'desc_surveys';
    let list = profileUsers.slice();
    if (q) list = list.filter(u => (u.name || '').toLowerCase().includes(q) || (u.mobile || '').includes(q));
    if (sortMode === 'gte_10') list = list.filter(u => u.effectiveSurveyCount >= 10);
    else if (sortMode === 'gte_25') list = list.filter(u => u.effectiveSurveyCount >= 25);
    else if (sortMode === 'gap_high') list = list.filter(u => u.unassignedCount > 0).sort((a, b) => b.unassignedCount - a.unassignedCount);
    else if (sortMode === 'desc_target') list.sort((a, b) => b.universalTarget - a.universalTarget);
    if (sortMode === 'desc_surveys' || sortMode === 'gte_10' || sortMode === 'gte_25') {
      list.sort((a, b) => b.effectiveSurveyCount - a.effectiveSurveyCount);
    }

    const totalUsers = list.length;
    const totalUserPages = Math.ceil(totalUsers / PAGE_SIZE) || 1;
    if (userPage > totalUserPages) userPage = totalUserPages;
    if (userPage < 1) userPage = 1;
    const uStart = (userPage - 1) * PAGE_SIZE;
    const uEnd = Math.min(uStart + PAGE_SIZE, totalUsers);
    const pagedUsers = list.slice(uStart, uEnd);

    if (totalUsers === 0) {
      dirEl.innerHTML = `<div style="padding:18px; background:#1e293b; border-radius:10px; color:#cbd5e1; text-align:center; font-size:0.86rem;">इस खोज/फ़िल्टर में कोई यूज़र नहीं मिला।</div>`;
      return;
    }

    dirEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:0.78rem; color:#93c5fd; margin-bottom:8px;">
        <span>Showing <strong>${uStart + 1}-${uEnd}</strong> of <strong>${totalUsers}</strong> Users (${PAGE_SIZE} Users Per Page)</span>
        <span>Page <strong>${userPage}</strong> / <strong>${totalUserPages}</strong></span>
      </div>

      <div class="adm-users-desktop-wrap" style="overflow-x:auto; border:1px solid #334155; border-radius:10px;">
        <table style="width:100%; border-collapse:collapse; font-size:0.80rem;">
          <thead>
            <tr style="background:#1e293b; color:#94a3b8; text-align:left; position:sticky; top:0; z-index:2;">
              <th style="padding:8px 10px;">#</th>
              <th style="padding:8px 10px;">यूज़र व मोबाइल</th>
              <th style="padding:8px 10px; text-align:right;">Personal Target</th>
              <th style="padding:8px 10px; text-align:right;">Team Target (बाँटा)</th>
              <th style="padding:8px 10px; text-align:right;">Achieved</th>
              <th style="padding:8px 10px; text-align:center;">सर्वे / डायरी लक्ष्य</th>
              <th style="padding:8px 10px; text-align:center;">Activity व डिटेल</th>
            </tr>
          </thead>
          <tbody>
            ${pagedUsers.map((u, idx) => {
              const isExp = expandedUserMob === u.mobile;
              return `
                <tr id="admUserRow_${u.mobile}" style="border-bottom:1px solid #334155; background:${isExp ? '#172554' : 'transparent'};">
                  <td style="padding:8px 10px; color:#94a3b8; font-weight:800;">#${uStart + idx + 1}</td>
                  <td style="padding:8px 10px; font-weight:800; color:#ffffff;">${escHtml(u.name)}<div style="font-size:0.72rem; color:#38bdf8;">📱 ${u.mobile}</div></td>
                  <td style="padding:8px 10px; text-align:right; font-weight:900; color:#facc15;">₹${u.universalTarget.toLocaleString('hi-IN')}</td>
                  <td style="padding:8px 10px; text-align:right; font-weight:900; color:#c084fc;">₹${u.allocatedTotal.toLocaleString('hi-IN')}</td>
                  <td style="padding:8px 10px; text-align:right; font-weight:900; color:#4ade80;">₹${u.personalAchieved.toLocaleString('hi-IN')}</td>
                  <td style="padding:8px 10px; text-align:center; color:#cbd5e1;"><strong>${u.effectiveSurveyCount}</strong> सर्वे<div style="font-size:0.70rem; color:#fb7185;">डायरी: ${u.totalContacts} • लक्ष्य: ${u.targetsGivenCount} को / ${u.unassignedCount} बाकी</div></td>
                  <td style="padding:8px 10px; text-align:center;">
                    <button type="button" class="btn-toggle-user-card" data-mob="${u.mobile}" style="background:${isExp ? '#f59e0b' : '#2563eb'}; color:#fff; border:none; padding:5px 10px; border-radius:6px; font-weight:800; font-size:0.75rem; cursor:pointer;">
                      ${isExp ? '🔼 बंद करें' : '📂 Activity & Target'}
                    </button>
                  </td>
                </tr>
                ${isExp ? `<tr style="background:#0b1220;"><td colspan="7" style="padding:10px;">${renderExpandedInlineUserCard(u)}</td></tr>` : ''}
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

      <div class="adm-users-mobile-cards">
        ${pagedUsers.map((u, idx) => {
          const isExp = expandedUserMob === u.mobile;
          return `
            <div id="admUserCardMob_${u.mobile}" style="background:#1e293b; border:1.5px solid ${isExp ? '#38bdf8' : '#334155'}; border-radius:12px; padding:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div><strong style="color:#fff; font-size:0.95rem;">#${uStart + idx + 1} ${escHtml(u.name)}</strong><div style="font-size:0.74rem; color:#38bdf8;">📱 ${u.mobile}</div></div>
                <button type="button" class="btn-toggle-user-card" data-mob="${u.mobile}" style="background:${isExp ? '#f59e0b' : '#2563eb'}; color:#fff; border:none; padding:6px 10px; border-radius:7px; font-weight:800; font-size:0.75rem; cursor:pointer;">
                  ${isExp ? '🔼 बंद करें' : '📂 Activity खोलें'}
                </button>
              </div>
              <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-top:8px; font-size:0.75rem; text-align:center;">
                <div style="background:#0f172a; padding:5px; border-radius:6px;"><div style="color:#94a3b8;">Personal</div><strong style="color:#facc15;">₹${u.universalTarget.toLocaleString('hi-IN')}</strong></div>
                <div style="background:#0f172a; padding:5px; border-radius:6px;"><div style="color:#94a3b8;">Team Target</div><strong style="color:#c084fc;">₹${u.allocatedTotal.toLocaleString('hi-IN')}</strong></div>
                <div style="background:#0f172a; padding:5px; border-radius:6px;"><div style="color:#94a3b8;">Achieved</div><strong style="color:#4ade80;">₹${u.personalAchieved.toLocaleString('hi-IN')}</strong></div>
              </div>
              <div style="font-size:0.74rem; color:#cbd5e1; margin-top:6px;">📊 सर्वे: <strong>${u.effectiveSurveyCount}</strong> • डायरी संपर्क: <strong>${u.totalContacts}</strong> • टारगेट मिला: <strong>${u.targetsGivenCount}</strong> • बाकी: <strong style="color:#fb7185;">${u.unassignedCount}</strong></div>
              ${isExp ? renderExpandedInlineUserCard(u) : ''}
            </div>
          `;
        }).join('')}
      </div>

      <!-- Users Directory Pagination Bar (20 Users Per Page) -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:12px; padding:10px 12px; background:#1e293b; border:1px solid #334155; border-radius:10px;">
        <div style="font-size:0.82rem; color:#cbd5e1;">
          Page <strong>${userPage}</strong> of <strong>${totalUserPages}</strong> (कुल <strong>${totalUsers}</strong> यूज़र्स)
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <button type="button" id="admUsersPrevPage" style="background:#334155; color:#fff; border:none; padding:6px 12px; border-radius:7px; font-weight:800; font-size:0.80rem; cursor:${userPage <= 1 ? 'not-allowed' : 'pointer'}; opacity:${userPage <= 1 ? '0.45' : '1'};" ${userPage <= 1 ? 'disabled' : ''}>◀ Previous</button>
          <span style="font-weight:900; font-size:0.82rem; color:#fff; padding:0 4px;">${userPage} / ${totalUserPages}</span>
          <button type="button" id="admUsersNextPage" style="background:#2563eb; color:#fff; border:none; padding:6px 12px; border-radius:7px; font-weight:800; font-size:0.80rem; cursor:${userPage >= totalUserPages ? 'not-allowed' : 'pointer'}; opacity:${userPage >= totalUserPages ? '0.45' : '1'};" ${userPage >= totalUserPages ? 'disabled' : ''}>Next ▶</button>
        </div>
      </div>
    `;

    document.getElementById('admUsersPrevPage')?.addEventListener('click', () => {
      if (userPage > 1) {
        userPage--;
        renderUsersDirectory(payload);
        dirEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    document.getElementById('admUsersNextPage')?.addEventListener('click', () => {
      if (userPage < totalUserPages) {
        userPage++;
        renderUsersDirectory(payload);
        dirEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    dirEl.querySelectorAll('.btn-toggle-user-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const mob = btn.dataset.mob;
        if (expandedUserMob !== mob) {
          expandedUserMob = mob;
          memPage = 1;
          memSearchQuery = '';
          memFilterMode = 'all';
        } else {
          expandedUserMob = null;
        }
        renderUsersDirectory(payload);
      });
    });

    bindInlineMembersEvents(payload);

    dirEl.querySelectorAll('.btn-inline-user-close-cycle').forEach(btn => {
      btn.addEventListener('click', async () => {
        const mob = btn.dataset.mob;
        const u = payload.users.find(x => x.mobile === mob);
        if (!u) return;
        const cfg = getAdminCycleCfg();
        const cKey = (document.getElementById('admSurveysCycleKeyInput')?.value || cfg.active_cycle_key).trim();
        const eDate = (document.getElementById('admSurveysCycleEndInput')?.value || cfg.official_cycle_end_date).split('T')[0];
        if (!confirm(`क्या आप ${u.name} (${u.mobile}) की "${cKey}" की Closing Final करना चाहते हैं?\nअचीव: ₹${u.personalAchieved.toLocaleString('hi-IN')}`)) return;
        const db = window.dbClient || window.supabaseClient || window.supabase;
        if (!db) return alert('Supabase unavailable');
        const [cyY, cyM] = (cKey.slice(0, 7) || '2026-12').split('-').map(Number);
        let fq = 'Q1', fyY = cyY;
        if (cyM >= 4 && cyM <= 6) fq = 'Q1';
        else if (cyM >= 7 && cyM <= 9) fq = 'Q2';
        else if (cyM >= 10 && cyM <= 12) fq = 'Q3';
        else { fq = 'Q4'; fyY = cyY - 1; }
        const fyLabel = `FY ${fyY}-${String((fyY + 1) % 100).padStart(2, '0')}`;
        await db.from('myteam_cycle_closings').upsert([{
          user_mobile: u.mobile, distributor_name: u.name, share_id: u.shareId || '',
          cycle_key: cKey, cycle_month: cKey.slice(0, 7), cycle_half: cKey.includes('C2') ? 2 : 1,
          fy_label: fyLabel, fy_quarter: fq, target_end_date: eDate, closing_date: new Date().toISOString(),
          universal_target: u.universalTarget || 0, team_allocated_target: u.allocatedTotal || 0,
          final_achieved_amount: u.personalAchieved || 0, total_contacts: u.totalContacts || 0,
          closed_by: 'admin', updated_at: new Date().toISOString()
        }], { onConflict: 'user_mobile,cycle_key' });
        alert(`✅ ${u.name} की ${cKey} क्लोज़िंग (${fyLabel} ${fq}) सेव हो गई!`);
        await refreshCoachingCacheFromCloud();
      });
    });
  }

  document.getElementById('btnAllSurveysRefreshAll')?.addEventListener('click', refreshCoachingCacheFromCloud);
  document.getElementById('admSurveysDirSearch')?.addEventListener('input', () => {
    userPage = 1;
    renderUsersDirectory();
  });
  document.getElementById('admSurveysDirSort')?.addEventListener('change', () => {
    userPage = 1;
    renderUsersDirectory();
  });

  document.getElementById('btnAdmSurveysSaveCycleDate')?.addEventListener('click', async () => {
    const cfg = getAdminCycleCfg();
    const nextCfg = Object.assign({}, cfg.raw, {
      active_cycle_key: (document.getElementById('admSurveysCycleKeyInput')?.value || cfg.active_cycle_key).trim(),
      official_cycle_start_date: cfg.official_cycle_start_date,
      official_cycle_end_date: (document.getElementById('admSurveysCycleEndInput')?.value || cfg.official_cycle_end_date).split('T')[0]
    });
    localStorage.setItem(ADMIN_CFG_KEY, JSON.stringify(nextCfg));
    const db = window.dbClient || window.supabaseClient || window.supabase;
    if (db) await db.from('site_configs').upsert({ key: 'smart_etailer_config', value: nextCfg, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    tickAdminCountdown();
    alert(`✅ क्लोज़िंग डेट (${nextCfg.official_cycle_end_date}) क्लाउड पर अपडेट हो गई! यूज़र पेज पर भी नया टाइमर दिखने लगेगा।`);
  });

  document.getElementById('btnAdmSurveysCloseCycleAll')?.addEventListener('click', async () => {
    const cfg = getAdminCycleCfg();
    const cKey = (document.getElementById('admSurveysCycleKeyInput')?.value || cfg.active_cycle_key).trim();
    const eDate = (document.getElementById('admSurveysCycleEndInput')?.value || cfg.official_cycle_end_date).split('T')[0];
    if (!confirm(`⚠️ क्या आप पूरे नेटवर्क की "${cKey}" (${eDate}) की Closing Final करना चाहते हैं?`)) return;
    const nextCfg = Object.assign({}, cfg.raw, {
      active_cycle_key: cKey,
      official_cycle_start_date: cfg.official_cycle_start_date,
      official_cycle_end_date: eDate,
      cycle_reset_token: 'RST_' + Date.now()
    });
    localStorage.setItem(ADMIN_CFG_KEY, JSON.stringify(nextCfg));
    const db = window.dbClient || window.supabaseClient || window.supabase;
    if (db) await db.from('site_configs').upsert({ key: 'smart_etailer_config', value: nextCfg, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    alert('✅ Closing Final रीसेट सिग्नल लागू हो गया! अब नया साइकिल व नई डेट ऊपर सेव करें।');
  });

  renderUsersDirectory();
}
