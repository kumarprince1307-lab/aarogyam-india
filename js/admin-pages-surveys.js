/* Admin All Surveys, Multi-Team Targets (Binary/G1/Consumer) & Queue Coaching Hub */

import { initAdminLayout } from './admin-main.js?v=20261215_v54';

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
  let selectedTeamRootMob = '';
  let admQueueOpen = false;
  let admQueueMode = 'whatsapp'; // 'whatsapp' | 'sms'
  let admQueueIdx = 0;
  let admQueueSent = 0;
  let admQueueRemark = '';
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
          <div style="background:#1e293b; border-left:4px solid #10b981; border-radius:10px; padding:10px;">
            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">🛍️ कुल Consumer Retail टारगेट</div>
            <div id="admGrandRetailTarget" style="font-size:1.15rem; font-weight:900; color:#34d399; margin-top:2px;">₹0</div>
          </div>
        </div>

        <!-- Multi-Team Selector + Binary / G1 / Retail Team Report Bar -->
        <div style="background:#111827; border:1.5px solid #8b5cf6; border-radius:10px; padding:10px 12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div style="font-size:0.84rem; font-weight:900; color:#c4b5fd;">🏢 स्वतंत्र टीम / लीडर रिपोर्ट चुनें (Multi-Team Binary + G1 + Survey):</div>
            <select id="admSurveysTeamSelect" style="background:#1e293b; border:1.5px solid #8b5cf6; color:#fff; padding:7px 10px; border-radius:8px; font-size:0.82rem; font-weight:800; min-width:240px;">
              <option value="">🌐 सभी टीम्स व यूज़र्स (All Independent Teams)</option>
            </select>
          </div>
          <div id="admSelectedTeamReportCard" style="display:none; margin-top:10px;"></div>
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
      const cfgNow = getAdminCycleCfg();
      const activeCycle = (document.getElementById('admSurveysCycleKeyInput')?.value || cfgNow.active_cycle_key).trim();
      const [profsRows, retailRows, diaryRows, surveysRows, closingsRows, tnNodesRows, tnTargetsRows, cfgRes] = await Promise.all([
        fetchAllPagedRows(db, 'profiles', 'id, full_name, mobile, share_id, referral_code'),
        fetchAllPagedRows(db, 'retail_distributor_vault', 'user_mobile, distributor_name, share_id, friday_retail_total, fortnight_turnover, dsr_counters_json, myteam_state_json, active_cycle_key, last_synced_at'),
        fetchAllPagedRows(db, 'smart_diary_vault', 'mobile, entries, updated_at'),
        fetchAllPagedRows(db, 'surveys', 'id, profile_id, name, mobile, village, district, category_answers, created_at'),
        fetchAllPagedRows(db, 'myteam_cycle_closings', 'user_mobile, cycle_key, fy_label, fy_quarter, final_achieved_amount, closing_date', 'closing_date'),
        fetchAllPagedRows(db, 'team_network_nodes', 'member_mobile, member_name, member_share_id, company_distributor_id, upline_mobile, team_side, upline_chain, gen1_sponsor_mobile, gen_chain, team_category, is_cabinet, created_at'),
        db.from('team_cycle_targets').select('member_mobile,cycle_key,self_target,consumer_target,assigned_by_upline_target,downline_target_sum,effective_total_target,team1_target,team2_target,team2_watch_target,watch_total_target,gen1_business_target,self_achieved,consumer_achieved,team_achieved_sum,team1_achieved,team2_achieved,gen1_business_achieved,power_carry_forward,is_frozen,is_closed,closed_net_payout,closed_matched_amount,closed_remaining_power_cf,target_status,confirmed_at').eq('cycle_key', activeCycle).limit(2500).then(r => (r && Array.isArray(r.data)) ? r.data : []).catch(() => []),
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
            consumerRetailTarget: 0, consumerRetailAchieved: 0,
            selfTarget: 0, selfAchieved: 0, team1Target: 0, team1Achieved: 0, team2Target: 0, team2Achieved: 0,
            powerCF: 0, g1Target: 0, g1Achieved: 0, genTeamTarget: 0, genTeamAchieved: 0,
            isFrozen: false, inTeamNetwork: false, nodeCid: '', uplineMobile: '',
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
        // Ignore old hardcoded 200000 default unless user updated it explicitly in network or non-200k manual entry
        const manualSalesT = Number(rt.salesTarget) || 0;
        const hasRealManual = manualSalesT > 0 && !(manualSalesT === 200000 && !rt.updatedAt);
        if (hasRealManual) u.universalTarget = Math.max(u.universalTarget, manualSalesT);
        if (Number(rv.friday_retail_total) > 0) u.consumerRetailAchieved = Math.max(u.consumerRetailAchieved, Number(rv.friday_retail_total));
        u.personalAchieved = Math.max(u.personalAchieved, Number(rt.salesAchieved) || 0);
        if (rv.myteam_state_json && Number(rv.myteam_state_json.userPoints) > 0) u.points = Number(rv.myteam_state_json.userPoints);
        if (rv.last_synced_at) u.lastSyncedAt = rv.last_synced_at;
      });

      const tnTargetByMob = new Map();
      (Array.isArray(tnTargetsRows) ? tnTargetsRows : []).forEach(tr => {
        const cm = cleanMob10(tr.member_mobile);
        if (cm) tnTargetByMob.set(cm, tr);
      });

      const cleanTeamNodes = (Array.isArray(tnNodesRows) ? tnNodesRows : []).map(n => {
        const cm = cleanMob10(n.member_mobile);
        const tr = tnTargetByMob.get(cm) || {};
        const u = ensureU(cm, n.member_name, n.member_share_id);
        if (u) {
          u.inTeamNetwork = true;
          u.nodeCid = n.company_distributor_id || '';
          u.uplineMobile = n.upline_mobile || '';
          u.selfTarget = Number(tr.self_target) || 0;
          u.selfAchieved = Number(tr.self_achieved) || 0;
          u.consumerRetailTarget = Math.max(u.consumerRetailTarget, Number(tr.consumer_target) || 0);
          u.consumerRetailAchieved = Math.max(u.consumerRetailAchieved, Number(tr.consumer_achieved) || 0);
          u.team1Target = Number(tr.team1_target) || 0;
          u.team1Achieved = Number(tr.team1_achieved) || 0;
          u.team2Target = Number(tr.team2_target) || 0;
          u.team2Achieved = Number(tr.team2_achieved) || 0;
          u.powerCF = Number(tr.power_carry_forward) || 0;
          u.g1Target = Number(tr.gen1_business_target) || 0;
          u.g1Achieved = Number(tr.gen1_business_achieved) || 0;
          u.genTeamTarget = Number(tr.gen_team_target) || 0;
          u.genTeamAchieved = Number(tr.gen_team_achieved) || 0;
          u.isFrozen = Boolean(tr.is_frozen);
          const cloudEff = Number(tr.watch_total_target) || Number(tr.effective_total_target) || (u.selfTarget + u.consumerRetailTarget + (Number(tr.team2_watch_target) || Number(tr.downline_target_sum) || 0));
          if (cloudEff > 0) u.universalTarget = cloudEff;
          u.allocatedTotal = Math.max(u.allocatedTotal, Number(tr.team2_watch_target) || Number(tr.downline_target_sum) || 0);
          const cloudAch = u.selfAchieved + u.consumerRetailAchieved + (Number(tr.team2_achieved) || Number(tr.team_achieved_sum) || 0);
          if (cloudAch > 0) u.personalAchieved = Math.max(u.personalAchieved, cloudAch);
        }
        return Object.assign({}, n, {
          member_mobile: cm,
          effective_total_target: Number(tr.watch_total_target) || Number(tr.effective_total_target) || 0,
          self_target: Number(tr.self_target) || 0,
          consumer_target: Number(tr.consumer_target) || 0,
          self_achieved: Number(tr.self_achieved) || 0,
          consumer_achieved: Number(tr.consumer_achieved) || 0,
          team_achieved_sum: Number(tr.team2_achieved) || Number(tr.team_achieved_sum) || 0,
          team1_target: Number(tr.team1_target) || 0,
          team2_target: Number(tr.team2_target) || 0,
          is_frozen: Boolean(tr.is_frozen)
        });
      });

      const teamNodeMobs = new Set((Array.isArray(tnNodesRows) ? tnNodesRows : []).map(n => cleanMob10(n.member_mobile)).filter(Boolean));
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
            type: e.type || 'customer',
            need: e.need || e.sub_item_title || '',
            is_autoship: Boolean(e.is_autoship || e.type === 'autoship'),
            target_amount: Number(e.target_amount) || 0,
            achieved_amount: Number(e.achieved_amount) || 0,
            target_start_date: e.target_start_date || '',
            target_end_date: e.target_end_date || '',
            activity_log: Array.isArray(e.activity_log) ? e.activity_log.slice(0, 15) : []
          }));
          u.totalContacts = u.entries.length;
          let alloc = 0, given = 0, nonTeamAch = 0, retT = 0, retA = 0;
          u.entries.forEach(e => {
            const em = cleanMob10(e.mobile);
            const isNetMem = e.type === 'team' || (em && teamNodeMobs.has(em));
            if (e.target_amount > 0 && !isNetMem) { alloc += e.target_amount; given++; }
            if (!isNetMem) {
              nonTeamAch += e.achieved_amount;
              retT += e.target_amount;
              retA += e.achieved_amount;
            }
          });
          if (!u.inTeamNetwork) {
            u.allocatedTotal = Math.max(u.allocatedTotal, alloc);
            u.personalAchieved = Math.max(u.personalAchieved, nonTeamAch);
          }
          u.targetsGivenCount = given;
          u.consumerRetailTarget = Math.max(u.consumerRetailTarget, retT);
          u.consumerRetailAchieved = Math.max(u.consumerRetailAchieved, retA);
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
          const svRet = Number(ca.retail_target) || 0;
          u.surveysList.push({
            name: s.name || 'किसान/ग्राहक',
            mobile: cleanMob10(s.mobile),
            place: s.village || s.district || '',
            need: ca.crop_name || ca.need || '',
            retail_target: svRet
          });
          if (svRet > 0 && u.consumerRetailTarget === 0) u.consumerRetailTarget += svRet;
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
      const payload = { fetchedAt: new Date().toISOString(), cycleKey: activeCycle, totalSurveyRows: surveysRows.length, users: usersArr, teamNodes: cleanTeamNodes };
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

  function getTeamDescendantNodes(rootMob, payload) {
    const allNodes = (payload && Array.isArray(payload.teamNodes)) ? payload.teamNodes : [];
    return allNodes.filter(n => {
      if (n.member_mobile === rootMob) return false;
      if (n.upline_mobile === rootMob || n.gen1_sponsor_mobile === rootMob) return true;
      return Array.isArray(n.upline_chain) && n.upline_chain.some(c => cleanMob10(c && c.mobile) === rootMob);
    });
  }

  function buildUserMembersData(u, payloadOverride) {
    const payload = payloadOverride || getCachedCoaching() || {};
    const entryByMob = new Map();
    const diaryByMob = new Map();
    const members = [];
    let totalCalls = 0, totalWa = 0, totalSms = 0;

    (u.entries || []).forEach(e => {
      const m = cleanMob10(e.mobile);
      if (m) diaryByMob.set(m, e);
    });

    // 1. Real Joined Binary / G1 Team Members under this leader (Zero duplicates)
    const teamNodes = getTeamDescendantNodes(u.mobile, payload);
    teamNodes.forEach(n => {
      const m = cleanMob10(n.member_mobile);
      if (!m || entryByMob.has('T_' + m)) return;
      entryByMob.set('T_' + m, true);
      const dMatch = diaryByMob.get(m);
      const logs = Array.isArray(dMatch?.activity_log) ? dMatch.activity_log : [];
      const totA = (Number(n.self_achieved) || 0) + (Number(n.consumer_achieved) || 0) + (Number(n.team_achieved_sum) || 0);
      members.push({
        name: n.member_name || dMatch?.name || 'टीम साथी',
        mobile: m,
        place: dMatch?.place || '',
        cid: n.company_distributor_id || '',
        teamSide: n.team_side === 'team_2' ? 'Team 2' : 'Team 1',
        isFrozen: Boolean(n.is_frozen),
        target: Number(n.effective_total_target) || 0,
        achieved: totA,
        startDate: '',
        endDate: '',
        logsCount: logs.length,
        lastRemark: (logs[0] && logs[0].remark) ? logs[0].remark : '',
        sourceType: 'joined_team',
        need: n.gen1_sponsor_mobile === u.mobile ? 'Direct G1 + Binary' : 'Binary Team'
      });
    });

    // 2. Diary entries (Survey/Customer/Autoship Retail + non-joined prospects)
    (u.entries || []).forEach(e => {
      const m = cleanMob10(e.mobile);
      const isJoinedInTeam = m && entryByMob.has('T_' + m);
      const logs = Array.isArray(e.activity_log) ? e.activity_log : [];
      logs.forEach(l => {
        if (l.type === 'call') totalCalls++;
        else if (l.type === 'whatsapp') totalWa++;
        else if (l.type === 'sms') totalSms++;
      });
      if (isJoinedInTeam && e.type === 'team') return; // Avoid duplicating joined member
      if (m) entryByMob.set(m, true);
      members.push({
        name: e.name || 'साथी',
        mobile: m,
        place: e.place || '',
        cid: '',
        teamSide: e.type === 'team' ? 'Prospect' : 'Consumer Retail',
        isFrozen: false,
        target: Number(e.target_amount) || 0,
        achieved: Number(e.achieved_amount) || 0,
        startDate: e.target_start_date || '',
        endDate: e.target_end_date || '',
        logsCount: logs.length,
        lastRemark: (logs[0] && logs[0].remark) ? logs[0].remark : '',
        sourceType: e.type === 'team' ? 'diary_prospect' : 'survey',
        need: e.need || (e.is_autoship ? 'Auto Consumer' : 'Consumer Retail')
      });
    });

    // 3. Survey Records (unified in same list — never hidden in separate tab)
    (u.surveysList || []).forEach(sv => {
      if (!sv.mobile || (!entryByMob.has(sv.mobile) && !entryByMob.has('T_' + sv.mobile))) {
        if (sv.mobile) entryByMob.set(sv.mobile, true);
        members.push({
          name: sv.name || 'सर्वे संपर्क',
          mobile: sv.mobile || '',
          place: sv.place || '',
          cid: '',
          teamSide: 'Consumer Retail',
          isFrozen: false,
          target: Number(sv.retail_target) || 0,
          achieved: 0,
          startDate: '',
          endDate: '',
          logsCount: 0,
          lastRemark: '',
          sourceType: 'survey',
          need: sv.need || 'Survey Consumer'
        });
      }
    });
    return { members, totalCalls, totalWa, totalSms };
  }

  function buildMemberWaLink(u, mem, customNote, channel) {
    if (!mem.mobile || mem.mobile.length !== 10) return '#';
    const rem = Math.max(0, mem.target - mem.achieved);
    const noteStr = String(customNote || '').trim();
    const isTeam = mem.sourceType === 'joined_team' || mem.sourceType === 'diary_prospect';
    const remarkLine = mem.lastRemark ? `\n• 📝 पिछला रिमार्क: ${mem.lastRemark}` : '';
    const admLine = noteStr ? `\n• 💬 विशेष निर्देश: ${noteStr}` : '';

    if (channel === 'sms') {
      const coreSms = isTeam
        ? `Namaste ${mem.name} ji (${mem.cid || 'Team'})! Team Target Rs.${mem.target}, Achieved Rs.${mem.achieved}, Baki Rs.${rem}.`
        : `Namaste ${mem.name} ji! Aapka Consumer Retail (${mem.need || 'Aarogyam'}) Target Rs.${mem.target}, Baki Rs.${rem}.`;
      return `sms:+91${mem.mobile}?body=${encodeURIComponent(coreSms + (noteStr ? ' ' + noteStr : '') + ' - ' + u.name)}`;
    }

    const txt = isTeam
      ? `🙏 नमस्ते *${mem.name}* जी!\n\n*${mem.cid ? 'Netsurf ' + mem.cid : 'टीम नेटवर्क'}* (${mem.teamSide}) साइकिल रिपोर्ट:\n• 🎯 टीम टारगेट: *₹${mem.target.toLocaleString('hi-IN')}*\n• 🏆 अचीव्ड: *₹${mem.achieved.toLocaleString('hi-IN')}*\n• ⏳ बाकी: *₹${rem.toLocaleString('hi-IN')}*${remarkLine}${admLine}\n\nकृपया My Team Dairy में अपडेट कर लक्ष्य Confirm करें! 💪\n— *${u.name}* / Aarogyam Admin`
      : `🙏 नमस्ते *${mem.name}* जी!\n\nआपके *Consumer Retail / ${mem.need || 'जैविक उत्पाद'}* संबंधी जानकारी:\n• 🛍️ रीटेल टारगेट: *₹${mem.target.toLocaleString('hi-IN')}*\n• 🏆 प्राप्त: *₹${mem.achieved.toLocaleString('hi-IN')}*\n• ⏳ बाकी: *₹${rem.toLocaleString('hi-IN')}*${remarkLine}${admLine}\n\n— *${u.name}* (${u.mobile})`;
    return `https://wa.me/91${mem.mobile}?text=${encodeURIComponent(txt)}`;
  }

  function getFilteredMembersForUser(members) {
    let filtered = members.slice();
    const mq = memSearchQuery.trim().toLowerCase();
    if (mq) {
      filtered = filtered.filter(m =>
        (m.name && m.name.toLowerCase().includes(mq)) ||
        (m.mobile && m.mobile.includes(mq)) ||
        (m.cid && m.cid.toLowerCase().includes(mq)) ||
        (m.place && m.place.toLowerCase().includes(mq)) ||
        (m.lastRemark && m.lastRemark.toLowerCase().includes(mq))
      );
    }
    if (memFilterMode === 'joined_team') filtered = filtered.filter(m => m.sourceType === 'joined_team' || m.sourceType === 'diary_prospect');
    else if (memFilterMode === 'has_target') filtered = filtered.filter(m => m.target > 0);
    else if (memFilterMode === 'no_target') filtered = filtered.filter(m => m.target <= 0);
    else if (memFilterMode === 'has_achieved') filtered = filtered.filter(m => m.achieved > 0);
    else if (memFilterMode === 'has_activity') filtered = filtered.filter(m => m.logsCount > 0);
    else if (memFilterMode === 'survey_only') filtered = filtered.filter(m => m.sourceType === 'survey');
    return filtered;
  }

  function renderAdmInlineQueueBox(u, filteredMembers) {
    if (!admQueueOpen) return '';
    const queueList = (filteredMembers || []).filter(m => m.mobile && m.mobile.length === 10);
    const total = queueList.length;
    if (admQueueIdx >= total) admQueueIdx = Math.max(0, total - 1);
    const active = queueList[admQueueIdx] || null;
    let previewBody = '';
    if (active) {
      const url = buildMemberWaLink(u, active, admQueueRemark, admQueueMode);
      const qIdx = url.indexOf(admQueueMode === 'sms' ? 'body=' : 'text=');
      if (qIdx !== -1) previewBody = decodeURIComponent(url.slice(qIdx + 5));
    }
    return `
      <div class="adm-inline-queue-panel" data-user-mob="${u.mobile}" style="background:#111827; border:2px solid #8b5cf6; border-radius:10px; padding:10px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
          <strong style="font-size:0.84rem; color:#c4b5fd;">⚡ कतार रिमाइंडर (Next ➔ Next • हर यूज़र को अलग संदेश)</strong>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn-adm-q-mode" data-mode="whatsapp" data-mob="${u.mobile}" style="background:${admQueueMode === 'whatsapp' ? '#16a34a' : '#334155'}; color:#fff; border:none; padding:4px 10px; border-radius:6px; font-weight:800; font-size:0.74rem; cursor:pointer;">🟢 WhatsApp</button>
            <button type="button" class="btn-adm-q-mode" data-mode="sms" data-mob="${u.mobile}" style="background:${admQueueMode === 'sms' ? '#0284c7' : '#334155'}; color:#fff; border:none; padding:4px 10px; border-radius:6px; font-weight:800; font-size:0.74rem; cursor:pointer;">🔵 Text (SMS)</button>
          </div>
        </div>
        <input type="text" class="adm-q-remark-inp" data-mob="${u.mobile}" value="${escHtml(admQueueRemark)}" placeholder="✍️ Admin Remark जोड़ें (हर संदेश में अपने-आप लगेगा)..."
          style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:6px 9px; border-radius:7px; font-size:0.78rem; margin-bottom:8px; box-sizing:border-box;">
        ${!active ? `<div style="color:#94a3b8; font-size:0.78rem; text-align:center; padding:8px;">इस फ़िल्टर में कोई वैध मोबाइल नंबर नहीं है।</div>` : `
          <div style="background:#1e293b; border-radius:8px; padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px; font-size:0.78rem;">
              <div style="color:#fff; font-weight:900;">
                <span style="background:${active.sourceType === 'joined_team' ? '#1d4ed8' : '#15803d'}; padding:2px 6px; border-radius:5px; font-size:0.68rem;">
                  ${active.sourceType === 'joined_team' ? '🌳 Team ' + escHtml(active.cid) : '🛍️ Survey Retail'}
                </span>
                ${escHtml(active.name)} (${escHtml(active.mobile)})
              </div>
              <span style="color:#c4b5fd; font-weight:900;">कतार: ${admQueueIdx + 1}/${total} • ✅ भेजे: ${admQueueSent}</span>
            </div>
            <textarea class="adm-q-msg-box" rows="4" style="width:100%; background:#0f172a; border:1px solid #475569; color:#f8fafc; padding:7px; border-radius:7px; font-size:0.76rem; box-sizing:border-box;">${escHtml(previewBody)}</textarea>
            <div style="display:grid; grid-template-columns:1fr 1fr auto auto; gap:6px; margin-top:7px;">
              <button type="button" class="btn-adm-q-send" data-ch="whatsapp" data-mob="${u.mobile}" style="background:#16a34a; color:#fff; border:none; padding:7px 8px; border-radius:7px; font-weight:900; font-size:0.76rem; cursor:pointer;">🟢 WA &amp; Next ➔</button>
              <button type="button" class="btn-adm-q-send" data-ch="sms" data-mob="${u.mobile}" style="background:#0284c7; color:#fff; border:none; padding:7px 8px; border-radius:7px; font-weight:900; font-size:0.76rem; cursor:pointer;">🔵 SMS &amp; Next ➔</button>
              <button type="button" class="btn-adm-q-skip" data-mob="${u.mobile}" style="background:#475569; color:#fff; border:none; padding:7px 10px; border-radius:7px; font-weight:900; font-size:0.76rem; cursor:pointer;">⏭️ Skip</button>
              <button type="button" class="btn-adm-q-reset" data-mob="${u.mobile}" style="background:#334155; color:#fff; border:none; padding:7px 9px; border-radius:7px; font-weight:900; font-size:0.76rem; cursor:pointer;">🔄</button>
            </div>
          </div>
        `}
      </div>
    `;
  }

  function renderInlineMembersListHtml(u, members) {
    const filtered = getFilteredMembersForUser(members);
    const queueBoxHtml = renderAdmInlineQueueBox(u, filtered);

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
      ${queueBoxHtml}
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:0.74rem; color:#93c5fd; margin-bottom:6px;">
        <span>Showing <strong>${startIdx + 1}-${endIdx}</strong> of <strong>${total}</strong> Joined Team + Survey Records (${PAGE_SIZE} Per Page)</span>
        <span>Page <strong>${memPage}</strong> / <strong>${totalPages}</strong></span>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${paged.map((mem, i) => `
          <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div>
              <div style="font-weight:800; color:#ffffff; font-size:0.84rem;">
                <span style="color:#94a3b8; font-size:0.75rem;">#${startIdx + i + 1}</span> ${escHtml(mem.name)}
                <span style="color:#38bdf8; font-size:0.76rem;">(${mem.mobile || '-'})</span>
                ${mem.sourceType === 'joined_team'
                  ? `<span style="background:#1d4ed8; color:#fff; padding:1px 6px; border-radius:4px; font-size:0.65rem; margin-left:4px;">🌳 ${escHtml(mem.cid || 'Joined Team')} • ${escHtml(mem.teamSide)}</span>`
                  : `<span style="background:#15803d; color:#fff; padding:1px 6px; border-radius:4px; font-size:0.65rem; margin-left:4px;">🛍️ Survey Retail</span>`}
                ${mem.isFrozen ? `<span style="color:#f87171; font-size:0.68rem; margin-left:4px;">🔒</span>` : ''}
              </div>
              ${mem.lastRemark
                ? `<div style="font-size:0.72rem; color:#cbd5e1;">📝 ${escHtml(mem.lastRemark)} (${mem.logsCount} गतिविधि)</div>`
                : `<div style="font-size:0.72rem; color:#94a3b8;">📍 ${escHtml(mem.place || '-')} • ${escHtml(mem.need || '')} • गतिविधि: ${mem.logsCount}</div>`}
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-size:0.78rem; font-weight:900; color:#facc15;">🎯 ₹${mem.target.toLocaleString('hi-IN')}</span>
              <span style="font-size:0.78rem; font-weight:900; color:#4ade80;">🏆 ₹${mem.achieved.toLocaleString('hi-IN')}</span>
              ${mem.mobile && mem.mobile.length === 10
                ? `<a href="${buildMemberWaLink(u, mem, admQueueRemark, 'whatsapp')}" target="_blank" style="background:#16a34a; color:#fff; padding:4px 9px; border-radius:6px; text-decoration:none; font-size:0.73rem; font-weight:800;">💬 WA</a>
                   <a href="${buildMemberWaLink(u, mem, admQueueRemark, 'sms')}" target="_blank" style="background:#0284c7; color:#fff; padding:4px 9px; border-radius:6px; text-decoration:none; font-size:0.73rem; font-weight:800;">🔵 SMS</a>`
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

  function renderExpandedInlineUserCard(u, payload) {
    const { members, totalCalls, totalWa, totalSms } = buildUserMembersData(u, payload);
    const joinedCnt = members.filter(m => m.sourceType === 'joined_team' || m.sourceType === 'diary_prospect').length;
    const surveyCnt = members.filter(m => m.sourceType === 'survey').length;
    const qMap = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    (u.closings || []).forEach(c => {
      if (qMap[c.fy_quarter] !== undefined) qMap[c.fy_quarter] += (Number(c.final_achieved_amount) || 0);
    });

    const coachMsg =
      `🙏 नमस्ते ${u.name} जी!\n\n` +
      `आपकी आरोग्यम टीम में कुल *${joinedCnt} Joined/Team साथी* व *${surveyCnt} Survey ग्राहक* हैं।\n` +
      `• 🛍️ Consumer Retail टारगेट: ₹${(u.consumerRetailTarget || 0).toLocaleString('hi-IN')}\n` +
      `• 💪 Team 1: ₹${(u.team1Target || 0).toLocaleString('hi-IN')} | ⚡ Team 2: ₹${(u.team2Target || 0).toLocaleString('hi-IN')}\n` +
      `• 🌱 G1 टारगेट: ₹${(u.g1Target || 0).toLocaleString('hi-IN')} | 🏆 अचीव: ₹${u.personalAchieved.toLocaleString('hi-IN')}\n\n` +
      `कृपया बाकी साथियों व ग्राहकों का टारगेट व फॉलो-अप अपडेट करें! 💪\n- Aarogyam India सपोर्ट टीम`;

    return `
      <div class="adm-inline-user-box" data-user-mob="${u.mobile}" style="background:#0f172a; border:1.5px solid #38bdf8; border-radius:10px; padding:12px; margin-top:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div style="font-size:0.80rem; font-weight:800; color:#fde047;">
            🛍️ Retail: ₹${(u.consumerRetailTarget || 0).toLocaleString('hi-IN')} | 💪 T1: ₹${(u.team1Target || 0).toLocaleString('hi-IN')} | ⚡ T2: ₹${(u.team2Target || 0).toLocaleString('hi-IN')} | 🌱 G1: ₹${(u.g1Target || 0).toLocaleString('hi-IN')}
            <div style="font-size:0.74rem; color:#94a3b8; margin-top:2px;">📞 कॉल: ${totalCalls} • 💬 WA: ${totalWa} • 📩 SMS: ${totalSms} | FY: Q1 ₹${qMap.Q1.toLocaleString('hi-IN')} | Q2 ₹${qMap.Q2.toLocaleString('hi-IN')} | Q3 ₹${qMap.Q3.toLocaleString('hi-IN')} | Q4 ₹${qMap.Q4.toLocaleString('hi-IN')}</div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn-toggle-adm-queue" data-mob="${u.mobile}" style="background:${admQueueOpen ? '#6d28d9' : '#7c3aed'}; color:#fff; border:none; padding:5px 11px; border-radius:6px; font-weight:900; font-size:0.76rem; cursor:pointer;">⚡ कतार (Next ➔ Next)</button>
            <a href="https://wa.me/91${u.mobile}?text=${encodeURIComponent(coachMsg)}" target="_blank" style="background:#16a34a; color:#fff; padding:5px 11px; border-radius:6px; text-decoration:none; font-weight:800; font-size:0.76rem;">💬 लीडर को कोचिंग</a>
            <button type="button" class="btn-inline-user-close-cycle" data-mob="${u.mobile}" style="background:#dc2626; color:#fff; border:none; padding:5px 10px; border-radius:6px; font-weight:800; font-size:0.75rem; cursor:pointer;">✅ Closing Final</button>
          </div>
        </div>

        <div style="font-size:0.82rem; font-weight:800; color:#93c5fd; margin-bottom:8px;">
          👥 ${escHtml(u.name)} — एकीकृत टीम व सर्वे सूची (🌳 Joined Team: ${joinedCnt} + 🛍️ Survey: ${surveyCnt} = कुल ${members.length}):
        </div>

        <!-- Team Member Search + Unified Team/Survey Filter Controls -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:8px; margin-bottom:10px;">
          <input type="text" class="adm-inline-mem-search" value="${escHtml(memSearchQuery)}" placeholder="🔎 नाम / मोबाइल / Netsurf ID खोजें..." style="background:#1e293b; border:1px solid #475569; color:#fff; padding:7px 10px; border-radius:7px; font-size:0.80rem;">
          <select class="adm-inline-mem-filter" style="background:#1e293b; border:1px solid #475569; color:#fff; padding:7px 10px; border-radius:7px; font-size:0.80rem; font-weight:700;">
            <option value="all" ${memFilterMode === 'all' ? 'selected' : ''}>📋 सभी (Team + Survey: ${members.length})</option>
            <option value="joined_team" ${memFilterMode === 'joined_team' ? 'selected' : ''}>🌳 केवल Joined Team (${joinedCnt})</option>
            <option value="survey_only" ${memFilterMode === 'survey_only' ? 'selected' : ''}>🛍️ केवल Survey / Consumer (${surveyCnt})</option>
            <option value="no_target" ${memFilterMode === 'no_target' ? 'selected' : ''}>🔴 टारगेट बाकी (Gap)</option>
            <option value="has_target" ${memFilterMode === 'has_target' ? 'selected' : ''}>🎯 टारगेट सेट (&gt; 0)</option>
            <option value="has_achieved" ${memFilterMode === 'has_achieved' ? 'selected' : ''}>🏆 अचीवमेंट &gt; 0</option>
            <option value="has_activity" ${memFilterMode === 'has_activity' ? 'selected' : ''}>📞 कॉल / WA गतिविधि वाले</option>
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
      const { members } = buildUserMembersData(u, payload);
      const html = renderInlineMembersListHtml(u, members);
      dirEl.querySelectorAll(`.adm-inline-user-box[data-user-mob="${mob}"] .adm-inline-members-list`).forEach(box => {
        box.innerHTML = html;
      });
      bindMemberPageButtons(payload);
    };

    dirEl.querySelectorAll('.btn-toggle-adm-queue').forEach(btn => {
      btn.addEventListener('click', () => {
        admQueueOpen = !admQueueOpen;
        admQueueIdx = 0;
        refreshSublist(btn.dataset.mob);
      });
    });

    dirEl.querySelectorAll('.adm-inline-mem-search').forEach(inp => {
      inp.addEventListener('input', () => {
        memSearchQuery = inp.value;
        memPage = 1;
        admQueueIdx = 0;
        const box = inp.closest('.adm-inline-user-box');
        if (box) refreshSublist(box.dataset.userMob);
      });
    });

    dirEl.querySelectorAll('.adm-inline-mem-filter').forEach(sel => {
      sel.addEventListener('change', () => {
        memFilterMode = sel.value;
        memPage = 1;
        admQueueIdx = 0;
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
      const { members } = buildUserMembersData(u, payload);
      const html = renderInlineMembersListHtml(u, members);
      dirEl.querySelectorAll(`.adm-inline-user-box[data-user-mob="${mob}"] .adm-inline-members-list`).forEach(box => {
        box.innerHTML = html;
      });
      bindMemberPageButtons(payload);
    };

    dirEl.querySelectorAll('.btn-adm-q-mode').forEach(btn => {
      btn.addEventListener('click', () => {
        admQueueMode = btn.dataset.mode === 'sms' ? 'sms' : 'whatsapp';
        updateSublist(btn.dataset.mob);
      });
    });

    dirEl.querySelectorAll('.adm-q-remark-inp').forEach(inp => {
      inp.addEventListener('input', () => {
        admQueueRemark = inp.value || '';
        const u = (payload && payload.users || []).find(x => x.mobile === inp.dataset.mob);
        if (!u) return;
        const { members } = buildUserMembersData(u, payload);
        const qList = getFilteredMembersForUser(members).filter(m => m.mobile && m.mobile.length === 10);
        const active = qList[admQueueIdx];
        const msgBox = inp.closest('.adm-inline-queue-panel')?.querySelector('.adm-q-msg-box');
        if (active && msgBox) {
          const url = buildMemberWaLink(u, active, admQueueRemark, admQueueMode);
          const qIdx = url.indexOf(admQueueMode === 'sms' ? 'body=' : 'text=');
          if (qIdx !== -1) msgBox.value = decodeURIComponent(url.slice(qIdx + 5));
        }
      });
    });

    dirEl.querySelectorAll('.btn-adm-q-send').forEach(btn => {
      btn.addEventListener('click', () => {
        const mob = btn.dataset.mob;
        const ch = btn.dataset.ch || admQueueMode;
        const u = (payload && payload.users || []).find(x => x.mobile === mob);
        if (!u) return;
        const { members } = buildUserMembersData(u, payload);
        const qList = getFilteredMembersForUser(members).filter(m => m.mobile && m.mobile.length === 10);
        const active = qList[admQueueIdx];
        if (!active) return;
        const msgBox = btn.closest('.adm-inline-queue-panel')?.querySelector('.adm-q-msg-box');
        const customText = (msgBox && msgBox.value.trim()) ? msgBox.value.trim() : '';
        let targetUrl = buildMemberWaLink(u, active, admQueueRemark, ch);
        if (customText) {
          targetUrl = (ch === 'sms')
            ? `sms:+91${active.mobile}?body=${encodeURIComponent(customText)}`
            : `https://wa.me/91${active.mobile}?text=${encodeURIComponent(customText)}`;
        }
        window.open(targetUrl, '_blank');
        admQueueSent++;
        if (admQueueIdx + 1 < qList.length) admQueueIdx++;
        updateSublist(mob);
      });
    });

    dirEl.querySelectorAll('.btn-adm-q-skip').forEach(btn => {
      btn.addEventListener('click', () => {
        const mob = btn.dataset.mob;
        const u = (payload && payload.users || []).find(x => x.mobile === mob);
        if (!u) return;
        const { members } = buildUserMembersData(u, payload);
        const qList = getFilteredMembersForUser(members).filter(m => m.mobile && m.mobile.length === 10);
        if (qList.length > 0) admQueueIdx = (admQueueIdx + 1 < qList.length) ? admQueueIdx + 1 : 0;
        updateSublist(mob);
      });
    });

    dirEl.querySelectorAll('.btn-adm-q-reset').forEach(btn => {
      btn.addEventListener('click', () => {
        admQueueIdx = 0;
        admQueueSent = 0;
        updateSublist(btn.dataset.mob);
      });
    });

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

    let grandPersonal = 0, grandTeam = 0, grandAchieved = 0, grandRetail = 0;
    profileUsers.forEach(u => {
      grandPersonal += (Number(u.universalTarget) || 0);
      grandTeam += (Number(u.allocatedTotal) || 0);
      grandAchieved += (Number(u.personalAchieved) || 0);
      grandRetail += (Number(u.consumerRetailTarget) || 0);
    });
    const setG = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setG('admGrandPersonalTarget', `₹${grandPersonal.toLocaleString('hi-IN')}`);
    setG('admGrandTeamTarget', `₹${grandTeam.toLocaleString('hi-IN')}`);
    setG('admGrandAchieved', `₹${grandAchieved.toLocaleString('hi-IN')}`);
    setG('admGrandCounts', `${profileUsers.length} Users • ${grandSurveys} Surveys`);
    setG('admGrandRetailTarget', `₹${grandRetail.toLocaleString('hi-IN')}`);

    // Populate Multi-Team Independent Leaders Selector
    const teamSel = document.getElementById('admSurveysTeamSelect');
    const teamReportCard = document.getElementById('admSelectedTeamReportCard');
    const allNodes = Array.isArray(payload.teamNodes) ? payload.teamNodes : [];
    const leaderUsers = profileUsers.filter(u => {
      if (u.inTeamNetwork && (String(u.uplineMobile || '').toUpperCase() === 'ROOT' || allNodes.some(n => n.upline_mobile === u.mobile || n.gen1_sponsor_mobile === u.mobile))) return true;
      return false;
    });
    if (teamSel) {
      teamSel.innerHTML = `<option value="">🌐 सभी टीम्स व यूज़र्स (${profileUsers.length})</option>` +
        leaderUsers.map(l => {
          const dlCnt = getTeamDescendantNodes(l.mobile, payload).length;
          return `<option value="${escHtml(l.mobile)}" ${selectedTeamRootMob === l.mobile ? 'selected' : ''}>👑 ${escHtml(l.name)} (${escHtml(l.nodeCid || l.mobile)}) • टीम: ${dlCnt} | सर्वे: ${l.effectiveSurveyCount}</option>`;
        }).join('');
      teamSel.onchange = () => {
        selectedTeamRootMob = teamSel.value || '';
        if (selectedTeamRootMob) expandedUserMob = selectedTeamRootMob;
        memPage = 1;
        admQueueIdx = 0;
        renderUsersDirectory(payload);
      };
    }

    const q = (document.getElementById('admSurveysDirSearch')?.value || '').trim().toLowerCase();
    const sortMode = document.getElementById('admSurveysDirSort')?.value || 'desc_surveys';
    let list = profileUsers.slice();
    if (selectedTeamRootMob) {
      const selLeader = profileUsers.find(u => u.mobile === selectedTeamRootMob);
      const descSet = new Set(getTeamDescendantNodes(selectedTeamRootMob, payload).map(n => n.member_mobile));
      list = list.filter(u => u.mobile === selectedTeamRootMob || descSet.has(u.mobile));
      if (teamReportCard && selLeader) {
        teamReportCard.style.display = 'grid';
        teamReportCard.style.gridTemplateColumns = 'repeat(auto-fit, minmax(150px, 1fr))';
        teamReportCard.style.gap = '8px';
        teamReportCard.innerHTML = `
          <div style="background:#1e293b;border-radius:8px;padding:8px;"><div style="font-size:0.70rem;color:#94a3b8;">🛍️ Consumer Retail</div><strong style="color:#34d399;">₹${(selLeader.consumerRetailTarget || 0).toLocaleString('hi-IN')} / 🏆₹${(selLeader.consumerRetailAchieved || 0).toLocaleString('hi-IN')}</strong></div>
          <div style="background:#1e293b;border-radius:8px;padding:8px;"><div style="font-size:0.70rem;color:#94a3b8;">💪 Team 1 (Power + CF)</div><strong style="color:#fbbf24;">₹${(selLeader.team1Target || 0).toLocaleString('hi-IN')} / 🏆₹${(selLeader.team1Achieved || 0).toLocaleString('hi-IN')}</strong></div>
          <div style="background:#1e293b;border-radius:8px;padding:8px;"><div style="font-size:0.70rem;color:#94a3b8;">⚡ Team 2 (Working)</div><strong style="color:#60a5fa;">₹${(selLeader.team2Target || 0).toLocaleString('hi-IN')} / 🏆₹${(selLeader.team2Achieved || 0).toLocaleString('hi-IN')}</strong></div>
          <div style="background:#1e293b;border-radius:8px;padding:8px;"><div style="font-size:0.70rem;color:#94a3b8;">🌱 Direct G1 / Gen Team</div><strong style="color:#c4b5fd;">G1 ₹${(selLeader.g1Target || 0).toLocaleString('hi-IN')} • All ₹${(selLeader.genTeamTarget || 0).toLocaleString('hi-IN')}</strong></div>
        `;
      }
    } else if (teamReportCard) {
      teamReportCard.style.display = 'none';
      teamReportCard.innerHTML = '';
    }
    if (q) list = list.filter(u => (u.name || '').toLowerCase().includes(q) || (u.mobile || '').includes(q) || (u.nodeCid || '').toLowerCase().includes(q));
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
                ${isExp ? `<tr style="background:#0b1220;"><td colspan="7" style="padding:10px;">${renderExpandedInlineUserCard(u, payload)}</td></tr>` : ''}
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
              ${isExp ? renderExpandedInlineUserCard(u, payload) : ''}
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
