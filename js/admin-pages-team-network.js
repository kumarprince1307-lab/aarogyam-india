/* Admin Panel: Dedicated Team Entry, Universal Network Tree, Reassign & Target Freeze/Unfreeze (Manas XXXIX) */

import { initAdminLayout } from './admin-main.js?v=20261215_v46';

const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
const ADMIN_TN_CACHE_KEY = 'AI_ADMIN_TEAM_NETWORK_CACHE_V1';

function escHtml(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function cleanMob10(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return d.slice(2);
  if (d.length === 11 && d.startsWith('0')) return d.slice(1);
  return d.length >= 10 ? d.slice(-10) : d;
}

function getActiveCycleKey() {
  try {
    const cfg = JSON.parse(localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG') || '{}');
    if (cfg.active_cycle_key) return cfg.active_cycle_key;
  } catch (_) { }
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const todayIso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (todayIso <= '2026-12-16') return '2026-11-C2';
  if (todayIso <= '2026-12-20') return '2026-12-C1';
  if (d >= 5 && d <= 20) return `${y}-${String(m).padStart(2, '0')}-C1`;
  let cmY = y, cmM = m;
  if (d < 5) { cmM -= 1; if (cmM < 1) { cmM = 12; cmY -= 1; } }
  return `${cmY}-${String(cmM).padStart(2, '0')}-C2`;
}

function getAdminActorMobile() {
  try {
    const mob = localStorage.getItem('admin_mobile') || localStorage.getItem('AI_ADMIN_MOBILE') || '7974422572';
    return cleanMob10(mob) || '7974422572';
  } catch (_) { return '7974422572'; }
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
    throw new Error(`${fnName}: ${res.status} ${txt}`);
  }
  return res.json();
}

async function ensureAdminProfileForMember({ name, mobile, place, sponsorMobile }) {
  const cleanMob = cleanMob10(mobile);
  if (cleanMob.length !== 10 || !name) return null;
  const headers = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' };

  const chk = await fetch(`${SUPABASE_URL}/rest/v1/profiles?mobile=eq.${encodeURIComponent(cleanMob)}&select=id,full_name,mobile,share_id&limit=1`, { headers });
  if (chk.ok) {
    const rows = await chk.json();
    if (Array.isArray(rows) && rows[0] && rows[0].id) return rows[0];
  }

  let refPid = '52ef705c-bb45-4137-bee4-a3f8df73b676';
  let refShare = 'AI000004';
  const spMob = cleanMob10(sponsorMobile || '');
  if (spMob.length === 10) {
    const sr = await fetch(`${SUPABASE_URL}/rest/v1/profiles?mobile=eq.${encodeURIComponent(spMob)}&select=id,share_id&limit=1`, { headers });
    if (sr.ok) {
      const sRows = await sr.json();
      if (Array.isArray(sRows) && sRows[0]) {
        refPid = sRows[0].id || refPid;
        refShare = sRows[0].share_id || refShare;
      }
    }
  }

  let newShareId = cleanMob === '7974422572' ? 'AI000004' : ('AI' + Math.floor(100000 + Math.random() * 900000));
  const ins = await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
    method: 'POST',
    headers: Object.assign({}, headers, { 'Prefer': 'return=representation' }),
    body: JSON.stringify([{
      full_name: String(name).trim(),
      mobile: cleanMob,
      district: place || null,
      share_id: newShareId,
      referral_code: refShare,
      referral_mobile: spMob || '7974422572',
      referred_by: refPid,
      registration_source: 'AdminTeamEntry',
      profile_complete: false,
      is_active: false
    }])
  });
  if (ins.ok) {
    const created = await ins.json();
    const prof = Array.isArray(created) && created[0] ? created[0] : null;
    if (prof && prof.id) {
      fetch(`${SUPABASE_URL}/rest/v1/referrals`, {
        method: 'POST',
        headers: Object.assign({}, headers, { 'Prefer': 'return=minimal' }),
        body: JSON.stringify([{ referred_by: refPid, referral_code: refShare, status: 'success', joined_at: new Date().toISOString() }])
      }).catch(() => { });
      fetch(`${SUPABASE_URL}/rest/v1/share_logs`, {
        method: 'POST',
        headers: Object.assign({}, headers, { 'Prefer': 'return=minimal' }),
        body: JSON.stringify([{
          share_token: refShare,
          referral_code: refShare,
          event_type: 'registration',
          share_channel: 'admin_team_entry',
          asset_type: 'team',
          asset_id: newShareId,
          asset_title: String(name).trim()
        }])
      }).catch(() => { });
      return prof;
    }
  }
  return null;
}

export async function initTeamNetwork() {
  initAdminLayout('🌳 Team Entry & Universal Network', 'Admin Team Entry, Binary Placement (Team 1/2), G1 Sponsor, Target Freeze/Unfreeze & Multi-Sheet Excel.');
  const content = document.getElementById('page-content');
  if (!content) return;

  let cycleKey = getActiveCycleKey();
  let cachedState = null;
  try { cachedState = JSON.parse(localStorage.getItem(ADMIN_TN_CACHE_KEY) || 'null'); } catch (_) { }

  content.innerHTML = `
    <div class="admin-section" style="max-width:1360px;margin:0 auto;">
      <!-- Top Control Bar -->
      <div class="admin-card" style="background:#0f172a;border:2px solid #2563eb;border-radius:14px;padding:16px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <h2 style="margin:0;font-size:1.18rem;font-weight:900;color:#ffffff;">🌳 यूनिवर्सल टीम एंट्री, नेटवर्क प्लेसमेंट व फ़्रीज़ कंट्रोल</h2>
            <div id="admTnSyncText" style="font-size:0.78rem;color:#93c5fd;font-weight:700;margin-top:3px;">
              साइकिल: <strong>${escHtml(cycleKey)}</strong> • लोकल कैशे से लोड (केवल Refresh दबाने पर Supabase क्वेरी)
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input type="text" id="admTnCycleInput" value="${escHtml(cycleKey)}" style="background:#1e293b;border:1.5px solid #475569;color:#fff;padding:7px 10px;border-radius:8px;font-weight:800;width:115px;">
            <button type="button" id="btnAdmTnRefresh" style="background:#16a34a;color:#fff;border:none;padding:9px 14px;border-radius:8px;font-weight:900;cursor:pointer;">🔄 Refresh Live Network</button>
            <button type="button" id="btnAdmTnExportExcel" style="background:#f59e0b;color:#000;border:none;padding:9px 14px;border-radius:8px;font-weight:900;cursor:pointer;">📊 Admin Excel (.xlsx)</button>
          </div>
        </div>

        <!-- KPI Row -->
        <div id="admTnKpiGrid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:14px;"></div>
      </div>

      <!-- Admin Team Entry Card -->
      <div class="admin-card" style="background:#111827;border:2px solid #16a34a;border-radius:14px;padding:16px;margin-bottom:16px;">
        <h3 style="margin:0 0 10px 0;font-size:1.04rem;font-weight:900;color:#4ade80;">➕ Admin Team Entry (नया / मौजूदा साथी नेटवर्क में जोड़ें)</h3>
        <div style="margin-bottom:12px;">
          <input type="text" id="admTnLookupInput" placeholder="🔍 नाम, मोबाइल, Netsurf ID या Share ID से तुरंत खोजें..."
            style="width:100%;background:#1e293b;border:1.5px solid #38bdf8;color:#fff;padding:10px 12px;border-radius:8px;font-weight:700;box-sizing:border-box;">
          <div id="admTnLookupResultsBox" style="display:none;margin-top:8px;"></div>
        </div>

        <form id="admTeamNetworkForm">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:10px;">
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">👤 साथी का नाम *</label>
              <input type="text" id="admTnMemberName" required placeholder="पूरा नाम" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">📱 मोबाइल (10 अंक) *</label>
              <input type="tel" id="admTnMemberMobile" required maxlength="10" placeholder="98260xxxxx" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">💼 साथी की Netsurf ID *</label>
              <input type="text" id="admTnMemberNetsurfId" required placeholder="उदा. 167046" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">📍 शहर / गाँव</label>
              <input type="text" id="admTnMemberPlace" placeholder="शहर" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:10px;">
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">👆 Upline मोबाइल *</label>
              <input type="tel" id="admTnUplineMobile" required maxlength="10" value="7974422572" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">🆔 Upline Netsurf ID *</label>
              <input type="text" id="admTnUplineNetsurfId" required placeholder="Upline Netsurf ID" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">🌱 G1 Sponsor मोबाइल *</label>
              <input type="tel" id="admTnGen1Mobile" required maxlength="10" value="7974422572" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">⚡ Team Side</label>
              <select id="admTnTeamSide" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
                <option value="team_1">💪 Team 1 (Power Team)</option>
                <option value="team_2">⚡ Team 2 (Working Team)</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">🏷️ श्रेणी</label>
              <select id="admTnTeamCategory" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
                <option value="cabinet">👑 Cabinet</option>
                <option value="normal" selected>🤝 Normal Team</option>
                <option value="generation">🌱 Generation Team</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">🎯 प्रारंभिक टारगेट (₹)</label>
              <input type="number" id="admTnInitTarget" min="0" step="500" placeholder="0" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
          </div>

          <button type="submit" id="btnAdmTnSubmit" style="background:#16a34a;color:#fff;border:none;padding:11px 20px;border-radius:8px;font-weight:900;font-size:0.92rem;cursor:pointer;">
            🚀 नेटवर्क में जोड़ें (Auto Profile + Share ID + Referral)
          </button>
        </form>
      </div>

      <!-- Universal Network Directory & Freeze/Unfreeze/Reassign Table -->
      <div class="admin-card" style="background:#111827;border:2px solid #334155;border-radius:14px;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          <h3 style="margin:0;font-size:1.04rem;font-weight:900;color:#ffffff;">📋 यूनिवर्सल नेटवर्क डायरेक्टरी, टारगेट लॉक व री-असाइन</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="admTnDirSearch" placeholder="🔍 नाम / मोबाइल / Netsurf ID..." style="background:#1e293b;border:1px solid #475569;color:#fff;padding:7px 10px;border-radius:8px;font-size:0.82rem;">
            <select id="admTnDirFilter" style="background:#1e293b;border:1px solid #475569;color:#fff;padding:7px 10px;border-radius:8px;font-size:0.82rem;font-weight:700;">
              <option value="all">🌟 सभी सदस्य</option>
              <option value="frozen">🔒 केवल Frozen (Unlock हेतु)</option>
              <option value="cabinet">👑 केवल Cabinet</option>
              <option value="team_1">💪 केवल Team 1 (Power)</option>
              <option value="team_2">⚡ केवल Team 2 (Working)</option>
            </select>
          </div>
        </div>
        <div id="admTnDirectoryMount" style="overflow-x:auto;"></div>
      </div>
    </div>

    <!-- Admin Reassign / Target Edit Modal -->
    <div id="admTnActionModal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483647;align-items:center;justify-content:center;padding:14px;">
      <div id="admTnActionModalBody" style="background:#0f172a;border:2px solid #38bdf8;border-radius:14px;width:100%;max-width:480px;padding:18px;color:#fff;max-height:90vh;overflow-y:auto;"></div>
    </div>
  `;

  async function refreshFromCloud() {
    const btn = document.getElementById('btnAdmTnRefresh');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ लोड हो रहा है...'; }
    cycleKey = (document.getElementById('admTnCycleInput')?.value || getActiveCycleKey()).trim();
    try {
      const headers = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY };
      const [nodesRes, targetsRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/team_network_nodes?select=*&order=created_at.desc&limit=2000`, { headers }),
        fetch(`${SUPABASE_URL}/rest/v1/team_cycle_targets?cycle_key=eq.${encodeURIComponent(cycleKey)}&select=*&limit=2000`, { headers })
      ]);
      const nodes = nodesRes.ok ? await nodesRes.json() : [];
      const targets = targetsRes.ok ? await targetsRes.json() : [];
      cachedState = { fetchedAt: new Date().toISOString(), cycleKey, nodes: Array.isArray(nodes) ? nodes : [], targets: Array.isArray(targets) ? targets : [] };
      localStorage.setItem(ADMIN_TN_CACHE_KEY, JSON.stringify(cachedState));
      renderDirectory();
    } catch (err) {
      alert('⚠️ डेटा लोड त्रुटि: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔄 Refresh Live Network'; }
    }
  }

  function renderDirectory() {
    const kpiGrid = document.getElementById('admTnKpiGrid');
    const mount = document.getElementById('admTnDirectoryMount');
    const syncTxt = document.getElementById('admTnSyncText');
    if (!mount) return;

    if (!cachedState || !Array.isArray(cachedState.nodes)) {
      if (kpiGrid) kpiGrid.innerHTML = '';
      mount.innerHTML = `<div style="padding:20px;text-align:center;color:#94a3b8;background:#1e293b;border-radius:10px;">नेटवर्क डेटा देखने के लिए ऊपर <strong>🔄 Refresh Live Network</strong> दबाएँ।</div>`;
      return;
    }

    if (syncTxt) {
      syncTxt.innerHTML = `साइकिल: <strong>${escHtml(cachedState.cycleKey)}</strong> • आखिरी सिंक: ${new Date(cachedState.fetchedAt).toLocaleString('hi-IN')}`;
    }

    const tMap = new Map();
    (cachedState.targets || []).forEach(t => tMap.set(t.member_mobile, t));

    const nodes = cachedState.nodes;
    let frozenCount = 0, t1Sum = 0, t2Sum = 0, g1Sum = 0;
    nodes.forEach(n => {
      const t = tMap.get(n.member_mobile) || {};
      if (t.is_frozen) frozenCount++;
      const eff = Number(t.effective_total_target) || 0;
      if (n.team_side === 'team_1') t1Sum += (Number(t.self_target) || 0) + (Number(t.consumer_target) || 0);
      else t2Sum += (Number(t.self_target) || 0) + (Number(t.consumer_target) || 0);
      g1Sum += Number(t.gen1_business_target) || 0;
    });

    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div style="background:#1e293b;border-left:4px solid #38bdf8;border-radius:10px;padding:10px;">
          <div style="font-size:0.72rem;color:#94a3b8;">कुल नेटवर्क नोड्स</div>
          <div style="font-size:1.25rem;font-weight:900;color:#38bdf8;">${nodes.length}</div>
        </div>
        <div style="background:#1e293b;border-left:4px solid #ef4444;border-radius:10px;padding:10px;">
          <div style="font-size:0.72rem;color:#94a3b8;">🔒 Frozen टारगेट</div>
          <div style="font-size:1.25rem;font-weight:900;color:#f87171;">${frozenCount}</div>
        </div>
        <div style="background:#1e293b;border-left:4px solid #f59e0b;border-radius:10px;padding:10px;">
          <div style="font-size:0.72rem;color:#94a3b8;">💪 Team 1 (Self+Cons)</div>
          <div style="font-size:1.25rem;font-weight:900;color:#fbbf24;">₹${t1Sum.toLocaleString('hi-IN')}</div>
        </div>
        <div style="background:#1e293b;border-left:4px solid #60a5fa;border-radius:10px;padding:10px;">
          <div style="font-size:0.72rem;color:#94a3b8;">⚡ Team 2 (Self+Cons)</div>
          <div style="font-size:1.25rem;font-weight:900;color:#60a5fa;">₹${t2Sum.toLocaleString('hi-IN')}</div>
        </div>
      `;
    }

    const q = (document.getElementById('admTnDirSearch')?.value || '').trim().toLowerCase();
    const fMode = document.getElementById('admTnDirFilter')?.value || 'all';
    const filtered = nodes.filter(n => {
      const t = tMap.get(n.member_mobile) || {};
      if (fMode === 'frozen' && !t.is_frozen) return false;
      if (fMode === 'cabinet' && !n.is_cabinet) return false;
      if (fMode === 'team_1' && n.team_side !== 'team_1') return false;
      if (fMode === 'team_2' && n.team_side !== 'team_2') return false;
      if (q) {
        const hit = (n.member_name || '').toLowerCase().includes(q)
          || (n.member_mobile || '').includes(q)
          || (n.company_distributor_id || '').toLowerCase().includes(q)
          || (n.member_share_id || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      mount.innerHTML = `<div style="padding:18px;text-align:center;color:#94a3b8;">इस फ़िल्टर में कोई नेटवर्क सदस्य नहीं मिला।</div>`;
      return;
    }

    mount.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:0.80rem;color:#f8fafc;">
        <thead>
          <tr style="background:#1e293b;color:#94a3b8;text-align:left;">
            <th style="padding:9px;">नाम / मोबाइल</th>
            <th style="padding:9px;">Netsurf ID / Share ID</th>
            <th style="padding:9px;">Upline / G1</th>
            <th style="padding:9px;">लेग व श्रेणी</th>
            <th style="padding:9px;text-align:right;">Real टारगेट (प्रस्तावित)</th>
            <th style="padding:9px;text-align:right;">अचीव्ड</th>
            <th style="padding:9px;text-align:center;">फ़्रीज़ / एक्शन</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map(n => {
            const t = tMap.get(n.member_mobile) || {};
            const effT = Number(t.effective_total_target) || 0;
            const propT = Number(t.assigned_by_upline_target) || 0;
            const totA = (Number(t.self_achieved) || 0) + (Number(t.consumer_achieved) || 0) + (Number(t.team_achieved_sum) || 0);
            return `
              <tr style="border-bottom:1px solid #334155;">
                <td style="padding:9px;font-weight:800;">${escHtml(n.member_name)}<div style="font-size:0.72rem;color:#38bdf8;">📱 ${escHtml(n.member_mobile)}</div></td>
                <td style="padding:9px;">💼 ${escHtml(n.company_distributor_id)}<div style="font-size:0.70rem;color:#94a3b8;">🆔 ${escHtml(n.member_share_id || '-')}</div></td>
                <td style="padding:9px;font-size:0.74rem;">Up: ${escHtml(n.upline_mobile)}<div style="color:#4ade80;">G1: ${escHtml(n.gen1_sponsor_mobile)}</div></td>
                <td style="padding:9px;">${n.team_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'}<div style="font-size:0.70rem;color:#fde047;">${n.is_cabinet ? '👑 Cabinet' : escHtml(n.team_category)}</div></td>
                <td style="padding:9px;text-align:right;font-weight:900;color:#facc15;">₹${effT.toLocaleString('hi-IN')}${propT > effT ? `<div style="font-size:0.68rem;color:#fb923c;font-weight:700;">📩 Prop: ₹${propT.toLocaleString('hi-IN')}</div>` : ''}</td>
                <td style="padding:9px;text-align:right;font-weight:900;color:#4ade80;">₹${totA.toLocaleString('hi-IN')}</td>
                <td style="padding:9px;text-align:center;">
                  <div style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap;">
                    <button type="button" class="btnAdmNodeEdit" data-mob="${escHtml(n.member_mobile)}" style="background:#2563eb;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-weight:800;font-size:0.72rem;cursor:pointer;">⚙️ Edit / Target</button>
                    ${t.is_frozen
                      ? `<button type="button" class="btnAdmNodeUnfreeze" data-mob="${escHtml(n.member_mobile)}" style="background:#dc2626;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-weight:900;font-size:0.72rem;cursor:pointer;">🔓 Unfreeze</button>`
                      : `<span style="font-size:0.70rem;color:#94a3b8;padding:5px;">✏️ Open</span>`}
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;

    mount.querySelectorAll('.btnAdmNodeUnfreeze').forEach(btn => {
      btn.addEventListener('click', async () => {
        const mob = btn.getAttribute('data-mob');
        const reason = prompt(`मोबाइल ${mob} का टारगेट Unfreeze करने का कारण लिखें:`, 'Admin unlocked for correction');
        if (reason === null) return;
        await callRpc('fn_admin_unfreeze_target', {
          p_cycle_key: cachedState.cycleKey || cycleKey,
          p_member_mobile: mob,
          p_admin_mobile: getAdminActorMobile(),
          p_reason: reason || 'Admin unlocked'
        });
        alert(`🔓 ${mob} का टारगेट अनफ़्रीज़ हो गया!`);
        await refreshFromCloud();
      });
    });

    mount.querySelectorAll('.btnAdmNodeEdit').forEach(btn => {
      btn.addEventListener('click', () => {
        const mob = btn.getAttribute('data-mob');
        const node = nodes.find(x => x.member_mobile === mob);
        const t = tMap.get(mob) || {};
        if (!node) return;
        openAdminEditModal(node, t);
      });
    });
  }

  function openAdminEditModal(node, targetRow) {
    const modal = document.getElementById('admTnActionModal');
    const body = document.getElementById('admTnActionModalBody');
    if (!modal || !body) return;
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:12px;">
        <strong style="font-size:1.02rem;">⚙️ Admin Edit: ${escHtml(node.member_name)} (${escHtml(node.member_mobile)})</strong>
        <button type="button" id="btnCloseAdmModal" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
      </div>
      <div style="background:#1e293b;padding:12px;border-radius:10px;margin-bottom:12px;">
        <div style="font-weight:900;color:#38bdf8;margin-bottom:8px;">1️⃣ प्लेसमेंट व स्पॉन्सर बदलें (Reassign)</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">नया Upline मोबाइल:</label>
            <input type="tel" id="admEditUplineMob" value="${escHtml(node.upline_mobile)}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">टीम लेग:</label>
            <select id="admEditTeamSide" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
              <option value="team_1" ${node.team_side === 'team_1' ? 'selected' : ''}>Team 1 (Power)</option>
              <option value="team_2" ${node.team_side === 'team_2' ? 'selected' : ''}>Team 2 (Working)</option>
            </select>
          </div>
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">नया G1 Sponsor मोबाइल:</label>
            <input type="tel" id="admEditG1Mob" value="${escHtml(node.gen1_sponsor_mobile)}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">Netsurf ID:</label>
            <input type="text" id="admEditNetsurfId" value="${escHtml(node.company_distributor_id)}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
        </div>
        <button type="button" id="btnSaveAdmReassign" style="width:100%;background:#2563eb;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">💾 प्लेसमेंट अपडेट करें</button>
      </div>

      <div style="background:#1e293b;padding:12px;border-radius:10px;">
        <div style="font-weight:900;color:#4ade80;margin-bottom:8px;">2️⃣ Admin टारगेट व अचीवमेंट सेट करें (${escHtml(cachedState?.cycleKey || cycleKey)})</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">Self टारगेट ₹:</label>
            <input type="number" id="admEditSelfT" value="${Number(targetRow.self_target) || 0}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">Self अचीव ₹:</label>
            <input type="number" id="admEditSelfA" value="${Number(targetRow.self_achieved) || 0}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" id="btnSaveAdmTarget" style="flex:1;background:#16a34a;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">💾 Admin Save</button>
          <button type="button" id="btnSaveAdmFreeze" style="flex:1;background:#dc2626;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">🔒 Save &amp; Freeze</button>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
    document.getElementById('btnCloseAdmModal')?.addEventListener('click', () => { modal.style.display = 'none'; });

    document.getElementById('btnSaveAdmReassign')?.addEventListener('click', async () => {
      const res = await callRpc('fn_admin_reassign_node', {
        p_member_mobile: node.member_mobile,
        p_new_upline_mobile: cleanMob10(document.getElementById('admEditUplineMob')?.value),
        p_new_team_side: document.getElementById('admEditTeamSide')?.value || 'team_1',
        p_new_gen1_sponsor_mobile: cleanMob10(document.getElementById('admEditG1Mob')?.value),
        p_new_company_id: (document.getElementById('admEditNetsurfId')?.value || '').trim().toUpperCase(),
        p_cycle_key: cachedState?.cycleKey || cycleKey
      });
      if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'त्रुटि'));
      modal.style.display = 'none';
      alert('✅ प्लेसमेंट व रोलअप सफलतापूर्वक अपडेट हो गया!');
      await refreshFromCloud();
    });

    const saveAdmTarget = async (freezeFlag) => {
      const res = await callRpc('fn_upsert_cycle_target_and_rollup', {
        p_cycle_key: cachedState?.cycleKey || cycleKey,
        p_member_mobile: node.member_mobile,
        p_actor_mobile: getAdminActorMobile(),
        p_actor_role: 'admin',
        p_self_target: Number(document.getElementById('admEditSelfT')?.value || 0) || 0,
        p_self_achieved: Number(document.getElementById('admEditSelfA')?.value || 0) || 0,
        p_confirm_freeze: freezeFlag
      });
      if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'त्रुटि'));
      modal.style.display = 'none';
      alert(freezeFlag ? '🔒 टारगेट सेव व फ़्रीज़ हो गया!' : '✅ टारगेट अपडेट हो गया!');
      await refreshFromCloud();
    };
    document.getElementById('btnSaveAdmTarget')?.addEventListener('click', () => saveAdmTarget(false));
    document.getElementById('btnSaveAdmFreeze')?.addEventListener('click', () => saveAdmTarget(true));
  }

  // Lookup handler inside Admin page
  let admLookupTimer = null;
  document.getElementById('admTnLookupInput')?.addEventListener('input', (e) => {
    clearTimeout(admLookupTimer);
    const q = (e.target.value || '').trim();
    const box = document.getElementById('admTnLookupResultsBox');
    if (q.length < 2) { if (box) box.style.display = 'none'; return; }
    admLookupTimer = setTimeout(async () => {
      box.style.display = 'block';
      box.innerHTML = '<div style="font-size:0.78rem;color:#93c5fd;">🔍 खोजा जा रहा है...</div>';
      try {
        const rows = await callRpc('fn_lookup_member_universal', { p_query: q, p_viewer_mobile: '' });
        if (!Array.isArray(rows) || rows.length === 0) {
          box.innerHTML = '<div style="font-size:0.78rem;color:#4ade80;">✨ नया सदस्य — नीचे फ़ॉर्म भरकर जोड़ें।</div>';
          return;
        }
        box.innerHTML = rows.map(r => `
          <div style="background:#1e293b;border:1px solid #334155;border-radius:8px;padding:8px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="font-size:0.80rem;color:#fff;">
              <strong>${escHtml(r.name || 'नाम नहीं')}</strong> (${escHtml(r.mobile)}) • 💼 ${escHtml(r.company_distributor_id || '-')} • 🆔 ${escHtml(r.share_id || '-')}
              ${r.is_in_network ? `<div style="color:#f87171;font-size:0.72rem;">🔒 Upline: ${escHtml(r.upline_name || r.upline_mobile)} (${r.team_side})</div>` : '<div style="color:#4ade80;font-size:0.72rem;">✅ प्रोफ़ाइल उपलब्ध</div>'}
            </div>
            <button type="button" class="admFillBtn" data-row='${escHtml(JSON.stringify(r))}' style="background:#2563eb;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-weight:800;font-size:0.74rem;cursor:pointer;">📥 फ़ॉर्म में भरें</button>
          </div>
        `).join('');
        box.querySelectorAll('.admFillBtn').forEach(b => {
          b.addEventListener('click', () => {
            const r = JSON.parse(b.getAttribute('data-row') || '{}');
            if (r.name) document.getElementById('admTnMemberName').value = r.name;
            if (r.mobile) document.getElementById('admTnMemberMobile').value = r.mobile;
            if (r.company_distributor_id) document.getElementById('admTnMemberNetsurfId').value = r.company_distributor_id;
            if (r.upline_mobile) document.getElementById('admTnUplineMobile').value = r.upline_mobile;
            if (r.upline_netsurf_id) document.getElementById('admTnUplineNetsurfId').value = r.upline_netsurf_id;
            if (r.gen1_sponsor_mobile) document.getElementById('admTnGen1Mobile').value = r.gen1_sponsor_mobile;
            box.style.display = 'none';
          });
        });
      } catch (err) {
        box.innerHTML = `<div style="color:#f87171;font-size:0.78rem;">⚠️ ${escHtml(err.message)}</div>`;
      }
    }, 300);
  });

  // Admin Team Entry Submit
  document.getElementById('admTeamNetworkForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = (document.getElementById('admTnMemberName')?.value || '').trim();
    const mobile = cleanMob10(document.getElementById('admTnMemberMobile')?.value || '');
    const memberCid = (document.getElementById('admTnMemberNetsurfId')?.value || '').trim().toUpperCase();
    const place = (document.getElementById('admTnMemberPlace')?.value || '').trim();
    const upMob = cleanMob10(document.getElementById('admTnUplineMobile')?.value || '');
    const upCid = (document.getElementById('admTnUplineNetsurfId')?.value || '').trim().toUpperCase();
    const g1Mob = cleanMob10(document.getElementById('admTnGen1Mobile')?.value || upMob);
    const side = document.getElementById('admTnTeamSide')?.value || 'team_1';
    const cat = document.getElementById('admTnTeamCategory')?.value || 'normal';
    const initT = Number(document.getElementById('admTnInitTarget')?.value || 0) || 0;

    if (!name || mobile.length !== 10 || !memberCid || upMob.length !== 10 || !upCid) {
      return alert('कृपया नाम, 10-अंकीय मोबाइल, साथी की Netsurf ID और Upline मोबाइल/Netsurf ID भरें।');
    }
    const btn = document.getElementById('btnAdmTnSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ सेव हो रहा है...'; }
    try {
      const prof = await ensureAdminProfileForMember({ name, mobile, place, sponsorMobile: g1Mob || upMob });
      const res = await callRpc('fn_register_team_node', {
        p_member_mobile: mobile,
        p_member_name: prof?.full_name || name,
        p_upline_mobile: upMob,
        p_company_id: memberCid,
        p_upline_netsurf_id: upCid,
        p_gen1_sponsor_mobile: g1Mob || upMob,
        p_gen1_sponsor_netsurf_id: upCid,
        p_team_side: side,
        p_team_category: cat,
        p_is_cabinet: cat === 'cabinet',
        p_is_generation: true,
        p_node_status: 'joined',
        p_placed_by_mobile: getAdminActorMobile(),
        p_member_profile_id: prof?.id || null,
        p_member_share_id: prof?.share_id || ''
      });
      if (!res || res.ok === false) {
        return alert('⚠️ ' + (res?.message || 'नोड जोड़ने में समस्या।'));
      }
      if (initT > 0) {
        await callRpc('fn_upsert_cycle_target_and_rollup', {
          p_cycle_key: (document.getElementById('admTnCycleInput')?.value || cycleKey).trim(),
          p_member_mobile: mobile,
          p_actor_mobile: getAdminActorMobile(),
          p_actor_role: 'admin',
          p_self_target: initT
        });
      }
      e.target.reset();
      alert(`✅ ${prof?.full_name || name} सफलतापूर्वक यूनिवर्सल टीम नेटवर्क (Share ID: ${prof?.share_id || '-'}) में जुड़ गए!`);
      await refreshFromCloud();
    } catch (err) {
      alert('⚠️ त्रुटि: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🚀 नेटवर्क में जोड़ें (Auto Profile + Share ID + Referral)'; }
    }
  });

  // Admin Multi-Sheet Excel Export
  document.getElementById('btnAdmTnExportExcel')?.addEventListener('click', async () => {
    if (!cachedState || !Array.isArray(cachedState.nodes) || cachedState.nodes.length === 0) {
      return alert('कृपया पहले 🔄 Refresh Live Network दबाकर डेटा लोड करें।');
    }
    const tMap = new Map();
    (cachedState.targets || []).forEach(t => tMap.set(t.member_mobile, t));
    try {
      if (!window.XLSX) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js';
          s.onload = resolve;
          s.onerror = reject;
          document.head.appendChild(s);
        });
      }
      const wb = window.XLSX.utils.book_new();
      const rows = [['Name', 'Mobile', 'Share ID', 'Netsurf ID', 'Upline Mobile', 'G1 Sponsor', 'Team Leg', 'Category', 'Cabinet', 'Self Target', 'Downline Sum', 'Effective Target', 'Achieved', 'Frozen']];
      cachedState.nodes.forEach(n => {
        const t = tMap.get(n.member_mobile) || {};
        const totA = (Number(t.self_achieved) || 0) + (Number(t.consumer_achieved) || 0) + (Number(t.team_achieved_sum) || 0);
        rows.push([
          n.member_name, n.member_mobile, n.member_share_id, n.company_distributor_id,
          n.upline_mobile, n.gen1_sponsor_mobile, n.team_side, n.team_category,
          n.is_cabinet ? 'YES' : 'NO',
          Number(t.self_target) || 0, Number(t.downline_target_sum) || 0,
          Number(t.effective_total_target) || 0, totA, t.is_frozen ? 'FROZEN' : 'OPEN'
        ]);
      });
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(rows), 'Universal Team Network');
      window.XLSX.writeFile(wb, `Aarogyam_Admin_Network_${cachedState.cycleKey || cycleKey}.xlsx`);
    } catch (_) {
      alert('Excel लाइब्रेरी लोड नहीं हो सकी। इंटरनेट जांचें।');
    }
  });

  document.getElementById('btnAdmTnRefresh')?.addEventListener('click', refreshFromCloud);
  document.getElementById('admTnDirSearch')?.addEventListener('input', renderDirectory);
  document.getElementById('admTnDirFilter')?.addEventListener('change', renderDirectory);
  renderDirectory();
  if (!cachedState || !Array.isArray(cachedState.nodes) || cachedState.nodes.length === 0) {
    refreshFromCloud();
  }
}
