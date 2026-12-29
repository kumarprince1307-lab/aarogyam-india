/* Admin Panel: Dedicated Team Entry, Universal Network Tree, Reassign & Target Freeze/Unfreeze (Manas XXXIX) */

import { initAdminLayout } from './admin-main.js?v=20261215_v54';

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

function getDefaultAarogyamRootMob(nodesList) {
  const list = Array.isArray(nodesList) ? nodesList : [];
  const mainOnly = list.filter(n => n.network_origin !== 'other_independent');
  const exactMaster = mainOnly.find(x => cleanMob10(x.member_mobile) === '7974422572');
  if (exactMaster) return exactMaster.member_mobile;
  const roots = mainOnly.filter(x => String(x.upline_mobile || '').toUpperCase() === 'ROOT');
  if (roots.length > 0) {
    roots.sort((a, b) => mainOnly.filter(c => c.upline_mobile === b.member_mobile).length - mainOnly.filter(c => c.upline_mobile === a.member_mobile).length);
    return roots[0].member_mobile;
  }
  return mainOnly[0]?.member_mobile || '7974422572';
}

function setAdmModalWidth(px) {
  const b = document.getElementById('admTnActionModalBody');
  if (b) b.style.maxWidth = px ? `min(${px}px, 96vw)` : '540px';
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

  const chk = await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${encodeURIComponent(cleanMob)},mobile.eq.91${encodeURIComponent(cleanMob)})&select=id,full_name,mobile,share_id&limit=1`, { headers });
  if (chk.ok) {
    const rows = await chk.json();
    if (Array.isArray(rows) && rows[0] && rows[0].id) return rows[0];
  }

  let refPid = '52ef705c-bb45-4137-bee4-a3f8df73b676';
  let refShare = 'AI000004';
  const spMob = cleanMob10(sponsorMobile || '');
  if (spMob.length === 10) {
    const sr = await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${encodeURIComponent(spMob)},mobile.eq.91${encodeURIComponent(spMob)})&select=id,share_id&limit=1`, { headers });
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
  // Conflict fallback: re-read if profile was created concurrently or with different format
  const reChk = await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${encodeURIComponent(cleanMob)},mobile.eq.91${encodeURIComponent(cleanMob)})&select=id,full_name,mobile,share_id&limit=1`, { headers }).catch(() => null);
  if (reChk && reChk.ok) {
    const rRows = await reChk.json();
    if (Array.isArray(rRows) && rRows[0] && rRows[0].id) return rRows[0];
  }
  return null;
}

export async function initTeamNetwork() {
  initAdminLayout('🌳 Team Entry & Universal Network', 'Admin Team Entry, Binary Placement (Team 1/2), G1 Sponsor, Target Freeze/Unfreeze & Multi-Sheet Excel.');
  const content = document.getElementById('page-content');
  if (!content) return;

  let cycleKey = getActiveCycleKey();
  let cachedState = null;
  let activeTeamWorkspace = 'aarogyam'; // 'aarogyam' | <independentRootMobile>
  let activeReportTab = 'targets'; // 'targets' | 'payouts' | 'registrations' | 'closings'
  let repSearchQ = '';
  let repRegDays = 'all'; // 'all' | '1' | '7' | '30'
  let repOriginFilter = 'all'; // 'all' | 'aarogyam' | 'other_independent' | 'neutral_pending' | 'cross_conflict'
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
            <button type="button" id="btnAdmTnPayoutList" style="background:#059669;color:#fff;border:none;padding:9px 14px;border-radius:8px;font-weight:900;cursor:pointer;">🏆 इनकम व बधाई सूची</button>
            <button type="button" id="btnAdmTnCloseCycle" style="background:#dc2626;color:#fff;border:none;padding:9px 14px;border-radius:8px;font-weight:900;cursor:pointer;">🏁 साइकिल क्लोज़िंग करें</button>
            <button type="button" id="btnAdmTnRebuildChains" style="background:#7c3aed;color:#fff;border:none;padding:9px 14px;border-radius:8px;font-weight:900;cursor:pointer;">🔧 Repair Chains</button>
            <button type="button" id="btnAdmTnExportExcel" style="background:#f59e0b;color:#000;border:none;padding:9px 14px;border-radius:8px;font-weight:900;cursor:pointer;">📊 Admin Excel (.xlsx)</button>
          </div>
        </div>

        <!-- Top Team Workspace Switcher (Aarogyam India vs Independent Teams) -->
        <div id="admTeamWorkspaceBar" style="margin-top:12px;background:#1e293b;border:1.5px solid #475569;border-radius:10px;padding:9px 12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="font-size:0.78rem;font-weight:900;color:#fde047;">🌐 सक्रिय टीम चुनें (खोलने हेतु):</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;flex:1;justify-content:flex-end;">
            <select id="admTeamWorkspaceSelect" style="background:#0f172a;border:1.5px solid #38bdf8;color:#fff;padding:7px 10px;border-radius:8px;font-weight:900;font-size:0.82rem;min-width:210px;max-width:100%;width:100%;box-sizing:border-box;">
              <option value="aarogyam">🌟 मुख्य टीम: Aarogyam India</option>
            </select>
          </div>
        </div>
        <div id="admTeamWorkspaceTabs" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;"></div>
        <div id="admActiveIndepWorkspaceBanner" style="display:none;margin-top:8px;"></div>

        <!-- KPI Row -->
        <div id="admTnKpiGrid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:10px;"></div>
      </div>

      <!-- Admin Search-to-Visual-Binary-Tree Viewer (PRIMARY COCKPIT) -->
      <div class="admin-card" style="background:#111827;border:2px solid #0284c7;border-radius:14px;padding:14px 16px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:1.04rem;font-weight:900;color:#38bdf8;">🌲 Admin Live Binary Tree खोजें (1 ➔ 2 ➔ 4)</h3>
            <div style="font-size:0.74rem;color:#94a3b8;">किसी की भी ID/नाम डालें, गोल एक्शन व्हील खोलें (Add E-tailer, Generation Tree, Power CF, Reassign) या खाली `+ ` पर क्लिक करें।</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:flex-start;">
            <div style="position:relative;flex:1;min-width:190px;">
              <input type="text" id="admTreeSearchInput" autocomplete="off" placeholder="🔍 नाम / मोबाइल (+91 या 10 अंक) / Netsurf ID..." style="width:100%;background:#1e293b;border:1.5px solid #38bdf8;color:#fff;padding:7px 10px;border-radius:8px;font-size:0.82rem;box-sizing:border-box;">
              <div id="admTreeSearchSuggest" style="display:none;position:absolute;left:0;right:0;top:100%;margin-top:4px;background:#0f172a;border:1.5px solid #38bdf8;border-radius:8px;z-index:99;max-height:220px;overflow-y:auto;box-shadow:0 10px 24px rgba(0,0,0,0.6);"></div>
            </div>
            <button type="button" id="btnAdmTreeSearchGo" style="background:#0284c7;color:#fff;border:none;padding:7px 14px;border-radius:8px;font-weight:900;cursor:pointer;">🌳 Tree खोलें</button>
            <button type="button" id="btnAdmPathTrackerOpen" style="background:#7c3aed;color:#fff;border:none;padding:7px 12px;border-radius:8px;font-weight:900;cursor:pointer;">🧭 View Path Tracker</button>
          </div>
        </div>
        <div id="admVisualTreeMount"></div>
      </div>

      <!-- Admin Team Entry Card (Collapsible Manual Form — Auto-Opens when Adding from Tree) -->
      <details id="admManualEntryDetails" class="admin-card" style="background:#111827;border:2px solid #16a34a;border-radius:14px;padding:12px 16px;margin-bottom:16px;">
        <summary style="cursor:pointer;font-size:1.0rem;font-weight:900;color:#4ade80;list-style:none;display:flex;justify-content:space-between;align-items:center;">
          <span>➕ मैन्युअल टीम जॉइनिंग फ़ॉर्म (मोबाइल डालते ही प्रोफ़ाइल/ID स्वतः खुलेगी)</span>
          <span style="background:#14532d;color:#bbf7d0;padding:3px 10px;border-radius:12px;font-size:0.74rem;">खोलें / बंद करें ▾</span>
        </summary>
        <div style="margin-top:12px;">

        <form id="admTeamNetworkForm">
          <div style="background:#0f172a;border:1.5px solid #334155;border-radius:10px;padding:10px;margin-bottom:10px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
            <div>
              <label style="display:block;font-size:0.76rem;color:#c4b5fd;font-weight:900;margin-bottom:4px;">🌐 टीम / रजिस्ट्रेशन प्रकार (Team Origin) *</label>
              <select id="admTnOriginMode" style="width:100%;background:#1e293b;border:1.5px solid #8b5cf6;color:#fff;padding:8px 10px;border-radius:8px;font-weight:800;box-sizing:border-box;">
                <option value="aarogyam">🌟 मुख्य Aarogyam / सक्रिय वर्कस्पेस टीम के नीचे जोड़ें</option>
                <option value="other_independent">🛡️ नई स्वतंत्र (Other / Independent Team ROOT) बनाएँ</option>
                <option value="neutral_auto">🆕 Neutral / Pending Upline (Working Leg नीचे जोड़ें)</option>
              </select>
            </div>
            <div id="admTnDeclaredUplineWrap" style="display:none;">
              <label style="display:block;font-size:0.76rem;color:#fde047;font-weight:800;margin-bottom:4px;">📝 घोषित Upline / टीम विवरण (वैकल्पिक नोट)</label>
              <input type="text" id="admTnDeclaredUplineInfo" placeholder="अन्य टीम के अपलाइन का नाम / मोबाइल / नोट" style="width:100%;background:#1e293b;border:1px solid #f59e0b;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-bottom:8px;">
            <div>
              <label style="display:block;font-size:0.76rem;color:#38bdf8;font-weight:900;margin-bottom:4px;">📱 मोबाइल नंबर (10 अंक या +91 पेस्ट करें) *</label>
              <input type="tel" id="admTnMemberMobile" required maxlength="18" autocomplete="off" placeholder="मोबाइल डालते ही नाम/ID/शहर ऑटो भरेगा"
                style="width:100%;background:#1e293b;border:1.5px solid #38bdf8;color:#fff;padding:8px 10px;border-radius:8px;font-weight:800;box-sizing:border-box;">
              <div id="admTnMobileStatusBadge" style="font-size:0.72rem;margin-top:4px;font-weight:800;"></div>
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">👤 पूरा नाम *</label>
              <input type="text" id="admTnMemberName" required placeholder="पूरा नाम" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">💼 Netsurf ID *</label>
              <input type="text" id="admTnMemberNetsurfId" required placeholder="उदा. PAKU1665" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">📍 पता (शहर / गाँव / पिन कोड)</label>
              <input type="text" id="admTnMemberPlace" placeholder="शहर, गाँव, पिन कोड" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:10px;">
            <div>
              <label style="display:block;font-size:0.76rem;color:#fbbf24;font-weight:900;margin-bottom:4px;">👆 Upline (मोबाइल या Netsurf ID) *</label>
              <input type="text" id="admTnUplineQuery" required value="7974422572" placeholder="मोबाइल या Netsurf ID"
                style="width:100%;background:#1e293b;border:1.5px solid #f59e0b;color:#fff;padding:8px 10px;border-radius:8px;font-weight:800;box-sizing:border-box;">
              <div id="admTnUplineResolved" style="font-size:0.72rem;color:#fde047;font-weight:800;margin-top:4px;"></div>
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#4ade80;font-weight:900;margin-bottom:4px;">🤝 Introducer (Sponsor — G1 में जुड़ेंगे) *</label>
              <input type="text" id="admTnIntroducerQuery" required value="7974422572" placeholder="Introducer मोबाइल या Netsurf ID"
                style="width:100%;background:#1e293b;border:1.5px solid #22c55e;color:#fff;padding:8px 10px;border-radius:8px;font-weight:800;box-sizing:border-box;">
              <div id="admTnIntroducerResolved" style="font-size:0.72rem;color:#4ade80;font-weight:800;margin-top:4px;"></div>
            </div>
            <div>
              <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">⚡ टीम लेग (सबसे नीचे स्वतः जुड़ेगा) *</label>
              <select id="admTnTeamSide" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;font-weight:800;box-sizing:border-box;">
                <option value="team_1">💪 Team 1 (Power)</option>
                <option value="team_2">⚡ Team 2 (Weaker / Working)</option>
              </select>
            </div>
          </div>

          <div id="admTnSlotPreview" style="display:none;background:#0f172a;border:1.5px solid #38bdf8;border-radius:8px;padding:8px 10px;font-size:0.76rem;color:#bae6fd;font-weight:800;margin-bottom:10px;"></div>
          <div id="admTnCrossTeamAlert" style="display:none;background:#450a0a;border:1.5px solid #ef4444;border-radius:8px;padding:8px 10px;font-size:0.76rem;color:#fecaca;font-weight:800;margin-bottom:10px;"></div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:10px;">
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
            🚀 नेटवर्क में जोड़ें + WhatsApp स्वागत भेजें
          </button>
        </form>
        </div>
      </details>

      <!-- Tree Restructure Card (Insert In Between / Cascade Move) -->
      <div class="admin-card" style="background:#111827;border:2px solid #8b5cf6;border-radius:14px;padding:14px 16px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;cursor:pointer;" id="admRestructureToggleBar">
          <div>
            <h3 style="margin:0;font-size:1.02rem;font-weight:900;color:#c4b5fd;">🔀 ट्री री-स्ट्रक्चर सिस्टम (दो लोगों के बीच ID फँसाएँ / प्लेसमेंट बदलें)</h3>
            <div style="font-size:0.75rem;color:#94a3b8;margin-top:2px;">Parent ➔ Child के ठीक बीच में कोई नई या मौजूदा ID जोड़ें — नीचे की पूरी टीम व टारगेट अपने-आप जुड़ जाएँगे।</div>
          </div>
          <button type="button" id="btnToggleAdmRestructure" style="background:#6d28d9;color:#fff;border:none;padding:7px 14px;border-radius:8px;font-weight:900;font-size:0.82rem;cursor:pointer;">🪜 खोलें / बंद करें</button>
        </div>

        <div id="admRestructureBody" style="display:none;margin-top:14px;padding-top:12px;border-top:1px solid #334155;">
          <div id="admInsFlowPreview" style="background:#0f172a;border:1.5px solid #8b5cf6;border-radius:10px;padding:10px 12px;margin-bottom:12px;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;font-size:0.78rem;font-weight:800;color:#e2e8f0;"></div>
          <form id="admInsertBetweenForm">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:10px;">
              <div>
                <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">1️⃣ ऊपर वाला Parent चुनें *</label>
                <select id="admInsParentSelect" required style="width:100%;background:#1e293b;border:1.5px solid #6d28d9;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;"></select>
              </div>
              <div>
                <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">2️⃣ मौजूदा Child (जिसके ठीक ऊपर डालना है) *</label>
                <select id="admInsChildSelect" required style="width:100%;background:#1e293b;border:1.5px solid #6d28d9;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;"></select>
              </div>
              <div>
                <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">3️⃣ बीच वाली (Middle) ID — मौजूदा चुनें या नीचे नई भरें</label>
                <select id="admInsExistingMiddleSelect" style="width:100%;background:#1e293b;border:1.5px solid #38bdf8;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
                  <option value="">➕ बिल्कुल नई Middle ID नीचे टाइप करें</option>
                </select>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:6px;">
              <div>
                <label style="display:block;font-size:0.74rem;color:#94a3b8;font-weight:800;margin-bottom:4px;">Middle नाम *</label>
                <input type="text" id="admInsMidName" required placeholder="बीच वाली ID का नाम" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
              </div>
              <div>
                <label style="display:block;font-size:0.74rem;color:#94a3b8;font-weight:800;margin-bottom:4px;">Middle मोबाइल (10 अंक या +91) *</label>
                <input type="tel" id="admInsMidMobile" required maxlength="18" autocomplete="off" placeholder="98260xxxxx" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
                <div id="admInsMidLookupHint" style="font-size:0.68rem;color:#93c5fd;margin-top:3px;"></div>
              </div>
              <div>
                <label style="display:block;font-size:0.74rem;color:#94a3b8;font-weight:800;margin-bottom:4px;">Middle Netsurf ID *</label>
                <input type="text" id="admInsMidCid" required placeholder="उदा. PAKU1665" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
              </div>
              <div>
                <label style="display:block;font-size:0.74rem;color:#94a3b8;font-weight:800;margin-bottom:4px;">Middle के नीचे Child की लेग</label>
                <select id="admInsChildLegSelect" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
                  <option value="team_1">💪 Team 1 (Power)</option>
                  <option value="team_2">⚡ Team 2 (Working)</option>
                </select>
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;color:#e2e8f0;font-weight:700;cursor:pointer;">
                <input type="checkbox" id="admInsUpdateG1">
                <span>Child का G1 Sponsor भी बदलकर Middle ID कर दें</span>
              </label>
              <button type="submit" id="btnAdmInsertBetween" style="background:#7c3aed;color:#fff;border:none;padding:10px 18px;border-radius:8px;font-weight:900;font-size:0.90rem;cursor:pointer;">
                🪜 बीच में ID सेट करें (Cascade Re-Link)
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Universal Admin Quick Power Business (Team 1 Power CF) Card -->
      <div class="admin-card" style="background:#111827;border:2px solid #f59e0b;border-radius:14px;padding:14px 16px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:1.04rem;font-weight:900;color:#fbbf24;">⚡ Admin Power Business व पिछली कुल आय जोड़ें (My Account)</h3>
            <div style="font-size:0.74rem;color:#cbd5e1;">किसी भी यूज़र को चुनकर उनका Power Team (Team 1) बिज़नेस व पिछली कुल आय सेट करें — यह तुरंत यूज़र के My Account, Tree और WhatsApp रिमाइंडर में दिखेगी।</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;align-items:end;">
          <div>
            <label style="display:block;font-size:0.74rem;color:#fde047;font-weight:800;margin-bottom:4px;">👤 यूज़र चुनें (नीचे नाम/मोबाइल लिखते ही स्वतः सेलेक्ट होगा):</label>
            <input type="text" id="admQuickPowerSearch" autocomplete="off" placeholder="🔍 नाम / मोबाइल / ID लिखें..." style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:6px 9px;border-radius:7px;font-size:0.78rem;margin-bottom:5px;box-sizing:border-box;">
            <select id="admQuickPowerUserSelect" style="width:100%;background:#1e293b;border:1.5px solid #f59e0b;color:#fff;padding:8px 10px;border-radius:8px;font-weight:800;box-sizing:border-box;">
              <option value="">पहले Refresh Live Network दबाएँ...</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-size:0.74rem;color:#fde047;font-weight:800;margin-bottom:4px;">⚡ Power Business राशि (₹):</label>
            <input type="number" id="admQuickPowerAmtInput" min="0" step="500" placeholder="उदा. 50000" style="width:100%;background:#1e293b;border:1.5px solid #f59e0b;color:#fde047;padding:8px 10px;border-radius:8px;font-weight:900;font-size:0.95rem;box-sizing:border-box;">
          </div>
          <div>
            <label style="display:block;font-size:0.74rem;color:#86efac;font-weight:800;margin-bottom:4px;">💼 कुल पिछली / अतिरिक्त आय (₹):</label>
            <input type="number" id="admQuickPrevIncomeInput" min="0" step="100" placeholder="उदा. 10000" style="width:100%;background:#1e293b;border:1.5px solid #10b981;color:#86efac;padding:8px 10px;border-radius:8px;font-weight:900;font-size:0.95rem;box-sizing:border-box;">
          </div>
          <div>
            <label style="display:block;font-size:0.74rem;color:#c4b5fd;font-weight:800;margin-bottom:4px;">📊 टीम कमीशन स्लैब % (स्थायी):</label>
            <select id="admQuickTeamRateSelect" style="width:100%;background:#1e293b;border:1.5px solid #8b5cf6;color:#fff;padding:8px 10px;border-radius:8px;font-weight:900;font-size:0.88rem;box-sizing:border-box;">
              <option value="auto">🤖 ऑटो (आय: &gt;25k=4%, &gt;50k=5%, डिफ़ॉल्ट 3%)</option>
              <option value="3">3% (3+3 = 6%)</option>
              <option value="4">4% (4+4 = 8%)</option>
              <option value="5">5% (5+5 = 10%)</option>
            </select>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" id="btnAdmQuickPrevAdd" style="flex:1;background:#047857;color:#fff;border:none;padding:10px 10px;border-radius:8px;font-weight:900;font-size:0.82rem;cursor:pointer;">➕ आय में जोड़ें</button>
            <button type="button" id="btnAdmQuickPowerSave" style="flex:1;background:#d97706;color:#fff;border:none;padding:10px 10px;border-radius:8px;font-weight:900;font-size:0.82rem;cursor:pointer;">💾 Power, आय व % सेट करें</button>
          </div>
        </div>
      </div>

      <!-- 📊 Comprehensive Admin Reporting Hub (Targets, Achievements, Payouts, New/Cross-Team & Closing Ledger) -->
      <div class="admin-card" style="background:#111827;border:2px solid #059669;border-radius:14px;padding:16px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          <div>
            <h3 style="margin:0;font-size:1.05rem;font-weight:900;color:#4ade80;">📊 नेटवर्क, अचीवमेंट, पेआउट व क्रॉस-टीम रिपोर्टिंग हब</h3>
            <div style="font-size:0.74rem;color:#cbd5e1;">टारगेट बनाम अचीवमेंट, TDS/Admin कटौती, नए/क्रॉस-टीम रजिस्ट्रेशन ऑडिट व क्लोज़िंग इतिहास एक जगह देखें और 4-शीट Excel डाउनलोड करें।</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="admRepTabBtn" data-reptab="targets" style="background:#2563eb;color:#fff;border:none;padding:7px 12px;border-radius:8px;font-weight:900;font-size:0.76rem;cursor:pointer;">🎯 टारगेट बनाम अचीवमेंट</button>
            <button type="button" class="admRepTabBtn" data-reptab="payouts" style="background:#1e293b;color:#cbd5e1;border:1px solid #334155;padding:7px 12px;border-radius:8px;font-weight:900;font-size:0.76rem;cursor:pointer;">💰 राशि, पेआउट व रीटेल</button>
            <button type="button" class="admRepTabBtn" data-reptab="registrations" style="background:#1e293b;color:#cbd5e1;border:1px solid #334155;padding:7px 12px;border-radius:8px;font-weight:900;font-size:0.76rem;cursor:pointer;">🆕 नई व क्रॉस-टीम ऑडिट</button>
            <button type="button" class="admRepTabBtn" data-reptab="closings" style="background:#1e293b;color:#cbd5e1;border:1px solid #334155;padding:7px 12px;border-radius:8px;font-weight:900;font-size:0.76rem;cursor:pointer;">🏁 क्लोज़िंग इतिहास</button>
          </div>
        </div>
        <div id="admTnReportingMount" style="overflow-x:auto;"></div>
      </div>

      <!-- Universal Network Directory & Freeze/Unfreeze/Reassign Table -->
      <div class="admin-card" style="background:#111827;border:2px solid #334155;border-radius:14px;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          <h3 style="margin:0;font-size:1.04rem;font-weight:900;color:#ffffff;">📋 यूनिवर्सल नेटवर्क डायरेक्टरी, टारगेट लॉक व री-असाइन</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="admTnDirSearch" placeholder="🔍 नाम / मोबाइल / Netsurf ID..." style="background:#1e293b;border:1px solid #475569;color:#fff;padding:7px 10px;border-radius:8px;font-size:0.82rem;">
            <select id="admTnDirFilter" style="background:#1e293b;border:1px solid #475569;color:#fff;padding:7px 10px;border-radius:8px;font-size:0.82rem;font-weight:700;">
              <option value="all">🌟 मुख्य Aarogyam टीम (No Other Team)</option>
              <option value="other_independent">🛡️ केवल Other Team / Independent (अलग)</option>
              <option value="neutral_auto">🆕 Neutral / Pending Upline (ऑटो जुड़े)</option>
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
    try {
      const headers = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY };
      const cfgRes = await fetch(`${SUPABASE_URL}/rest/v1/site_configs?key=eq.smart_etailer_config&select=value&limit=1`, { headers, cache: 'no-store' }).catch(() => null);
      if (cfgRes && cfgRes.ok) {
        const cfgRows = await cfgRes.json().catch(() => []);
        if (Array.isArray(cfgRows) && cfgRows[0] && cfgRows[0].value) {
          localStorage.setItem('AI_ADMIN_SMART_ETAILER_CONFIG', JSON.stringify(cfgRows[0].value));
          const cycInp = document.getElementById('admTnCycleInput');
          if (cycInp && cfgRows[0].value.active_cycle_key) cycInp.value = String(cfgRows[0].value.active_cycle_key);
        }
      }
      cycleKey = (document.getElementById('admTnCycleInput')?.value || getActiveCycleKey()).trim();
      const baseNodeCols = 'member_mobile,member_name,member_share_id,company_distributor_id,upline_mobile,upline_netsurf_id,upline_chain,gen1_sponsor_mobile,gen1_sponsor_netsurf_id,gen_chain,team_side,team_category,is_cabinet,is_generation,node_status,previous_total_income,created_at';
      const [nodesResWithRate, targetsRes, closedRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/team_network_nodes?select=${baseNodeCols},team_rate_pct,network_origin,declared_upline_info&order=created_at.desc&limit=2000`, { headers, cache: 'no-store' }),
        fetch(`${SUPABASE_URL}/rest/v1/team_cycle_targets?cycle_key=eq.${encodeURIComponent(cycleKey)}&select=member_mobile,cycle_key,self_target,consumer_target,assigned_by_upline_target,downline_target_sum,effective_total_target,team1_target,team2_target,team2_watch_target,watch_total_target,gen1_business_target,gen_team_target,self_achieved,consumer_achieved,team_achieved_sum,team1_achieved,team2_achieved,gen1_business_achieved,gen_team_achieved,power_carry_forward,is_frozen,is_closed,closed_net_payout,closed_matched_amount,closed_remaining_power_cf,closed_at,target_status,confirmed_at&limit=2000`, { headers, cache: 'no-store' }),
        fetch(`${SUPABASE_URL}/rest/v1/team_cycle_targets?is_closed=eq.true&select=member_mobile,cycle_key,closed_net_payout,closed_matched_amount,closed_remaining_power_cf,closed_at&order=closed_at.desc&limit=4000`, { headers, cache: 'no-store' }).catch(() => null)
      ]);
      let nodesRes = nodesResWithRate;
      if (!nodesRes.ok) {
        // Graceful fallback before Migration 29/30 SQL adds optional columns
        nodesRes = await fetch(`${SUPABASE_URL}/rest/v1/team_network_nodes?select=${baseNodeCols},team_rate_pct&order=created_at.desc&limit=2000`, { headers, cache: 'no-store' });
        if (!nodesRes.ok) {
          nodesRes = await fetch(`${SUPABASE_URL}/rest/v1/team_network_nodes?select=${baseNodeCols}&order=created_at.desc&limit=2000`, { headers, cache: 'no-store' });
        }
      }
      const nodes = nodesRes.ok ? await nodesRes.json() : [];
      const targets = targetsRes.ok ? await targetsRes.json() : [];
      const closedRows = (closedRes && closedRes.ok) ? await closedRes.json().catch(() => []) : [];
      const closedByMob = {};
      (Array.isArray(closedRows) ? closedRows : []).forEach(cr => {
        const cm = cr && cr.member_mobile;
        if (cm) closedByMob[cm] = (closedByMob[cm] || 0) + (Number(cr.closed_net_payout) || 0);
      });
      cachedState = { fetchedAt: new Date().toISOString(), cycleKey, nodes: Array.isArray(nodes) ? nodes : [], targets: Array.isArray(targets) ? targets : [], closedByMob, closedRows: Array.isArray(closedRows) ? closedRows : [] };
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
    // Split Aarogyam Main Team vs Each Independent Team Workspace (Zero Mixing!)
    const aarogyamNodes = nodes.filter(n => n.network_origin !== 'other_independent');
    const indepAllNodes = nodes.filter(n => n.network_origin === 'other_independent');
    const indepRoots = indepAllNodes.filter(n => {
      const up = String(n.upline_mobile || '').toUpperCase();
      return up === 'ROOT' || !indepAllNodes.some(p => p.member_mobile === n.upline_mobile);
    });
    const getIndepSubtreeNodes = (rootMob) => indepAllNodes.filter(n =>
      n.member_mobile === rootMob ||
      n.upline_mobile === rootMob ||
      n.gen1_sponsor_mobile === rootMob ||
      (Array.isArray(n.upline_chain) && n.upline_chain.some(c => cleanMob10(c && c.mobile) === cleanMob10(rootMob)))
    );

    if (activeTeamWorkspace !== 'aarogyam' && !indepRoots.some(r => r.member_mobile === activeTeamWorkspace)) {
      activeTeamWorkspace = 'aarogyam';
    }
    const activeIndepRoot = activeTeamWorkspace === 'aarogyam' ? null : (indepRoots.find(r => r.member_mobile === activeTeamWorkspace) || null);
    const wsNodes = activeIndepRoot ? getIndepSubtreeNodes(activeIndepRoot.member_mobile) : aarogyamNodes;

    // Populate Top Team Workspace Dropdown + Quick Pill Tabs
    const wsSel = document.getElementById('admTeamWorkspaceSelect');
    const wsTabs = document.getElementById('admTeamWorkspaceTabs');
    const wsBanner = document.getElementById('admActiveIndepWorkspaceBanner');
    if (wsSel) {
      const optsHtml = [
        `<option value="aarogyam" ${activeTeamWorkspace === 'aarogyam' ? 'selected' : ''}>🌟 मुख्य टीम: Aarogyam India (${aarogyamNodes.length} सदस्य)</option>`,
        ...indepRoots.map(r => {
          const subLen = getIndepSubtreeNodes(r.member_mobile).length;
          return `<option value="${escHtml(r.member_mobile)}" ${activeTeamWorkspace === r.member_mobile ? 'selected' : ''}>🛡️ स्वतंत्र टीम: ${escHtml(r.member_name)} (${escHtml(r.company_distributor_id || r.member_mobile)} • ${subLen} सदस्य)</option>`;
        })
      ].join('');
      wsSel.innerHTML = optsHtml;
      wsSel.value = activeTeamWorkspace;
    }
    if (wsTabs) {
      const mkWsTab = (val, lbl, actBg) => {
        const isAct = activeTeamWorkspace === val;
        return `<button type="button" data-adm-ws="${escHtml(val)}" style="padding:6px 11px;border-radius:8px;font-size:0.75rem;font-weight:900;cursor:pointer;border:1.5px solid ${isAct ? actBg : '#334155'};background:${isAct ? actBg : '#1e293b'};color:#ffffff;">${lbl}</button>`;
      };
      const indepTabsHtml = indepRoots.length > 0
        ? indepRoots.map(r => mkWsTab(r.member_mobile, `🛡️ ${escHtml(r.member_name)} (${getIndepSubtreeNodes(r.member_mobile).length})`, '#7c3aed')).join('')
        : `<span style="font-size:0.72rem;color:#c084fc;padding:6px 8px;background:#1e1b4b;border:1px dashed #7c3aed;border-radius:8px;font-weight:700;">🛡️ स्वतंत्र Other Teams (0) — बनते ही यहीं टैब जुड़ जाएँगे</span>`;
      wsTabs.innerHTML = mkWsTab('aarogyam', `🌟 Aarogyam India (${aarogyamNodes.length})`, '#0284c7') + indepTabsHtml;
      wsTabs.querySelectorAll('button[data-adm-ws]')?.forEach(b => {
        b.addEventListener('click', () => {
          activeTeamWorkspace = b.getAttribute('data-adm-ws') || 'aarogyam';
          admTreeFocusMob = activeTeamWorkspace === 'aarogyam'
            ? getDefaultAarogyamRootMob(aarogyamNodes)
            : activeTeamWorkspace;
          renderDirectory();
        });
      });
    }
    if (wsBanner) {
      if (activeIndepRoot) {
        wsBanner.style.display = 'flex';
        wsBanner.style.cssText = 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:8px;background:#2e1065;border:1.5px solid #a855f7;border-radius:10px;padding:9px 12px;';
        wsBanner.innerHTML = `
          <div style="font-size:0.76rem;color:#f3e8ff;font-weight:800;">
            🛡️ <strong>स्वतंत्र टीम सक्रिय:</strong> ${escHtml(activeIndepRoot.member_name)} (${escHtml(activeIndepRoot.company_distributor_id || activeIndepRoot.member_mobile)}) • कुल सदस्य: ${wsNodes.length}
            ${activeIndepRoot.declared_upline_info ? ` • <span style="color:#fde047;">📝 घोषित Upline: ${escHtml(activeIndepRoot.declared_upline_info)}</span>` : ''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" id="btnAdmConnectIndepToMain" style="background:#16a34a;color:#fff;border:none;padding:6px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;">🔗 मुख्य टीम में Connect/Shift करें</button>
            <button type="button" id="btnAdmBackToMainWs" style="background:#334155;color:#fff;border:none;padding:6px 10px;border-radius:7px;font-size:0.74rem;font-weight:800;cursor:pointer;">⬅️ Aarogyam मुख्य टीम</button>
          </div>
        `;
        document.getElementById('btnAdmConnectIndepToMain')?.addEventListener('click', () => {
          openAdminEditModal(activeIndepRoot, tMap.get(activeIndepRoot.member_mobile) || {});
        });
        document.getElementById('btnAdmBackToMainWs')?.addEventListener('click', () => {
          activeTeamWorkspace = 'aarogyam';
          admTreeFocusMob = getDefaultAarogyamRootMob(aarogyamNodes);
          renderDirectory();
        });
      } else {
        wsBanner.style.display = 'none';
        wsBanner.innerHTML = '';
      }
    }

    refreshRestructureDropdowns(wsNodes);
    const pwrSel = document.getElementById('admQuickPowerUserSelect');
    const pwrInput = document.getElementById('admQuickPowerAmtInput');
    const prevIncInput = document.getElementById('admQuickPrevIncomeInput');
    const rateSel = document.getElementById('admQuickTeamRateSelect');
    if (pwrSel) {
      const prevPwrMob = pwrSel.value;
      pwrSel.innerHTML = wsNodes.map(n => {
        const cf = Number(tMap.get(n.member_mobile)?.power_carry_forward) || 0;
        const pInc = Number(n.previous_total_income) || 0;
        const rInfo = getAdmMemberRateInfo(n);
        return `<option value="${escHtml(n.member_mobile)}">${escHtml(n.member_name)} (${escHtml(n.company_distributor_id || n.member_mobile)}) • CF: ₹${cf.toLocaleString('hi-IN')} • आय: ₹${pInc.toLocaleString('hi-IN')} • ${rInfo.effectiveRate}%</option>`;
      }).join('');
      if (prevPwrMob && wsNodes.some(n => n.member_mobile === prevPwrMob)) pwrSel.value = prevPwrMob;
      if (pwrInput && pwrSel.value) pwrInput.value = Number(tMap.get(pwrSel.value)?.power_carry_forward) || 0;
      const selNode = wsNodes.find(x => x.member_mobile === pwrSel.value);
      if (prevIncInput && pwrSel.value) prevIncInput.value = Number(selNode?.previous_total_income) || 0;
      if (rateSel && pwrSel.value) {
        const savedR = Number(selNode?.team_rate_pct);
        rateSel.value = [3, 4, 5].includes(savedR) ? String(savedR) : 'auto';
      }
    }
    const defaultWsFocus = activeIndepRoot
      ? activeIndepRoot.member_mobile
      : getDefaultAarogyamRootMob(wsNodes);
    const focusValidInWs = admTreeFocusMob && wsNodes.some(x => x.member_mobile === admTreeFocusMob);
    renderAdmVisualTree(focusValidInWs ? admTreeFocusMob : defaultWsFocus);
    syncAdmEntryFormWithWorkspace(activeIndepRoot);
    refreshAdmFormResolvers();
    renderAdmReportingHub(wsNodes, tMap, nodes);
    // STRICT ISOLATION: Metrics calculated ONLY from active workspace nodes!
    const mainNodes = wsNodes;
    const otherNodes = indepAllNodes;
    const nodeMobSet = new Set(mainNodes.map(n => n.member_mobile));
    const rootNodes = activeIndepRoot ? [activeIndepRoot] : mainNodes.filter(n => String(n.upline_mobile || '').toUpperCase() === 'ROOT' || !nodeMobSet.has(n.upline_mobile));
    let frozenCount = 0, t1Sum = 0, t2Sum = 0, t2WatchSum = 0, t2AchSum = 0, g1Sum = 0, selfConsTotal = 0;
    mainNodes.forEach(n => {
      const t = tMap.get(n.member_mobile) || {};
      if (t.is_frozen) frozenCount++;
      selfConsTotal += (Number(t.self_target) || 0) + (Number(t.consumer_target) || 0);
      g1Sum += Number(t.gen1_business_target) || 0;
    });
    rootNodes.forEach(rn => {
      const rt = tMap.get(rn.member_mobile) || {};
      t1Sum += Number(rt.team1_target) || 0;
      t2Sum += Number(rt.team2_target) || 0;
      t2WatchSum += Number(rt.watch_total_target) || Number(rt.team2_watch_target) || Number(rt.team2_target) || 0;
      t2AchSum += (Number(rt.self_achieved) || 0) + (Number(rt.consumer_achieved) || 0) + (Number(rt.team2_achieved) || 0);
    });

    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div style="background:#1e293b;border-left:4px solid ${activeIndepRoot ? '#a855f7' : '#38bdf8'};border-radius:10px;padding:10px;">
          <div style="font-size:0.72rem;color:#94a3b8;">${activeIndepRoot ? '🛡️ स्वतंत्र टीम सदस्य' : 'मुख्य Aarogyam नोड्स'}</div>
          <div style="font-size:1.25rem;font-weight:900;color:${activeIndepRoot ? '#c084fc' : '#38bdf8'};">${mainNodes.length}${!activeIndepRoot && otherNodes.length > 0 ? ` <span style="font-size:0.72rem;color:#c084fc;">(+${otherNodes.length} Other अलग)</span>` : ''}</div>
        </div>
        <div style="background:#1e293b;border-left:4px solid #ef4444;border-radius:10px;padding:10px;">
          <div style="font-size:0.72rem;color:#94a3b8;">🔒 Frozen टारगेट</div>
          <div style="font-size:1.25rem;font-weight:900;color:#f87171;">${frozenCount}</div>
        </div>
        <div style="background:#1e293b;border-left:4px solid #f59e0b;border-radius:10px;padding:10px;">
          <div style="font-size:0.72rem;color:#94a3b8;">💪 Team 1 टारगेट (Power)</div>
          <div style="font-size:1.25rem;font-weight:900;color:#fbbf24;">₹${t1Sum.toLocaleString('hi-IN')}</div>
        </div>
        <div style="background:#1e293b;border-left:4px solid #60a5fa;border-radius:10px;padding:10px;">
          <div style="font-size:0.72rem;color:#94a3b8;">🎯 Watch / T2 टारगेट • 🏆 अचीव</div>
          <div style="font-size:1.15rem;font-weight:900;color:#60a5fa;">₹${t2WatchSum.toLocaleString('hi-IN')} <span style="color:#4ade80;font-size:0.92rem;">• 🏆 ₹${t2AchSum.toLocaleString('hi-IN')}</span></div>
        </div>
      `;
    }

    const q = (document.getElementById('admTnDirSearch')?.value || '').trim().toLowerCase();
    const drawDirTable = () => {
      const q = (document.getElementById('admTnDirSearch')?.value || '').trim().toLowerCase();
      const fMode = document.getElementById('admTnDirFilter')?.value || 'all';
      const dirPool = (fMode === 'other_independent' && activeTeamWorkspace === 'aarogyam') ? indepAllNodes : wsNodes;
      const filtered = dirPool.filter(n => {
        const t = tMap.get(n.member_mobile) || {};
        const orig = n.network_origin || 'aarogyam';
        if (fMode === 'other_independent') {
          if (orig !== 'other_independent') return false;
        } else if (fMode === 'neutral_auto') {
          if (orig !== 'neutral_auto' && orig !== 'pending_upline_match') return false;
        } else {
          if (fMode === 'frozen' && !t.is_frozen) return false;
          if (fMode === 'cabinet' && !n.is_cabinet) return false;
          if (fMode === 'team_1' && n.team_side !== 'team_1') return false;
          if (fMode === 'team_2' && n.team_side !== 'team_2') return false;
        }
        if (q) {
          const qMob = cleanMob10(q);
          const hit = (n.member_name || '').toLowerCase().includes(q)
            || (n.member_mobile || '').includes(q)
            || (qMob.length >= 4 && (n.member_mobile || '').includes(qMob))
            || (n.company_distributor_id || '').toLowerCase().includes(q)
            || (n.declared_upline_info || '').toLowerCase().includes(q)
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
              <th style="padding:9px;text-align:right;">अचीव्ड / ⚡ Power CF</th>
              <th style="padding:9px;text-align:center;">फ़्रीज़ / एक्शन</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(n => {
        const t = tMap.get(n.member_mobile) || {};
        const effT = Number(t.watch_total_target) || Number(t.effective_total_target) || 0;
        const selfT = Number(t.self_target) || 0;
        const consT = Number(t.consumer_target) || 0;
        const propT = Number(t.assigned_by_upline_target) || 0;
        const t1Ach = Number(t.team1_achieved) || 0;
        const totA = (Number(t.self_achieved) || 0) + (Number(t.consumer_achieved) || 0) + (Number(t.team2_achieved) || 0);
        const origTag = n.network_origin === 'other_independent'
          ? `<div style="font-size:0.66rem;color:#c084fc;font-weight:800;">🛡️ Other Independent</div>`
          : (n.network_origin === 'neutral_auto' || n.network_origin === 'pending_upline_match')
            ? `<div style="font-size:0.66rem;color:#38bdf8;font-weight:800;">🆕 ${n.network_origin === 'pending_upline_match' ? 'Pending Upline' : 'Neutral Auto-Bottom'}</div>`
            : '';
        const declaredTag = n.declared_upline_info
          ? `<div style="font-size:0.66rem;color:#fde047;">📝 Upline: ${escHtml(n.declared_upline_info)}</div>`
          : '';
        return `
                <tr style="border-bottom:1px solid #334155;">
                  <td style="padding:9px;font-weight:800;">${escHtml(n.member_name)}<div style="font-size:0.72rem;color:#38bdf8;">📱 ${escHtml(n.member_mobile)}</div>${origTag}${declaredTag}</td>
                  <td style="padding:9px;">💼 ${escHtml(n.company_distributor_id)}<div style="font-size:0.70rem;color:#94a3b8;">🆔 ${escHtml(n.member_share_id || '-')}</div></td>
                  <td style="padding:9px;font-size:0.74rem;">Up: ${escHtml(n.upline_mobile)}<div style="color:#4ade80;">G1: ${escHtml(n.gen1_sponsor_mobile)}</div></td>
                  <td style="padding:9px;">${n.team_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'}<div style="font-size:0.70rem;color:#fde047;">${n.is_cabinet ? '👑 Cabinet' : escHtml(n.team_category)}</div></td>
                  <td style="padding:9px;text-align:right;font-weight:900;color:#facc15;">₹${effT.toLocaleString('hi-IN')}<div style="font-size:0.66rem;color:#cbd5e1;font-weight:700;">Self ₹${selfT.toLocaleString('hi-IN')} • Cons ₹${consT.toLocaleString('hi-IN')}</div>${propT > effT ? `<div style="font-size:0.68rem;color:#fb923c;font-weight:700;">📩 Prop: ₹${propT.toLocaleString('hi-IN')}</div>` : ''}</td>
                  <td style="padding:9px;text-align:right;font-weight:900;color:#4ade80;">₹${totA.toLocaleString('hi-IN')}${t1Ach > 0 ? `<div style="font-size:0.66rem;color:#93c5fd;">T1 Ach: ₹${t1Ach.toLocaleString('hi-IN')}</div>` : ''}<div style="font-size:0.68rem;color:#fbbf24;font-weight:800;">⚡ CF: ₹${(Number(t.power_carry_forward) || 0).toLocaleString('hi-IN')}</div></td>
                  <td style="padding:9px;text-align:center;">
                    <div style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap;">
                      <button type="button" class="btnAdmViewTree" data-mob="${escHtml(n.member_mobile)}" style="background:#0284c7;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-weight:800;font-size:0.72rem;cursor:pointer;">🌳 Tree</button>
                      <button type="button" class="btnAdmNodePower" data-mob="${escHtml(n.member_mobile)}" style="background:#d97706;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-weight:800;font-size:0.72rem;cursor:pointer;">⚡ Power</button>
                      <button type="button" class="btnAdmNodeEdit" data-mob="${escHtml(n.member_mobile)}" style="background:#2563eb;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-weight:800;font-size:0.72rem;cursor:pointer;">⚙️ Edit</button>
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

      mount.querySelectorAll('.btnAdmViewTree').forEach(btn => {
        btn.addEventListener('click', () => {
          const mob = btn.getAttribute('data-mob');
          renderAdmVisualTree(mob);
          document.getElementById('admVisualTreeMount')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });

      mount.querySelectorAll('.btnAdmNodePower').forEach(btn => {
        btn.addEventListener('click', async () => {
          const mob = btn.getAttribute('data-mob');
          const node = nodes.find(x => x.member_mobile === mob);
          const curCf = Number(tMap.get(mob)?.power_carry_forward) || 0;
          const val = prompt(`⚡ ${node?.member_name || mob} के लिए Power Business / Carry-Forward राशि (₹) लिखें:`, String(curCf));
          if (val === null) return;
          const amt = Math.max(0, Number(val) || 0);
          try {
            const res = await callRpc('fn_upsert_cycle_target_and_rollup', {
              p_cycle_key: cachedState.cycleKey || cycleKey,
              p_member_mobile: mob,
              p_actor_mobile: getAdminActorMobile(),
              p_actor_role: 'admin',
              p_power_carry_forward: amt
            });
            if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'सेव नहीं हो सका।'));
            alert(`⚡ ${node?.member_name || mob} का Power Business ₹${amt.toLocaleString('hi-IN')} सफलतापूर्वक अपडेट हो गया!`);
            await refreshFromCloud();
          } catch (err) {
            alert('⚠️ त्रुटि: ' + err.message);
          }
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
    };

    window._admDrawDirTableOnly = drawDirTable;
    drawDirTable();
  }

  function syncAdmEntryFormWithWorkspace(activeIndepRoot) {
    const modeSel = document.getElementById('admTnOriginMode');
    const upInp = document.getElementById('admTnUplineQuery');
    const g1Inp = document.getElementById('admTnIntroducerQuery');
    const decWrap = document.getElementById('admTnDeclaredUplineWrap');
    if (!modeSel) return;
    const mode = modeSel.value || 'aarogyam';
    if (decWrap) decWrap.style.display = (mode === 'other_independent' || mode === 'neutral_auto') ? 'block' : 'none';
    const upBlock = upInp?.closest('div');
    const g1Block = g1Inp?.closest('div');
    if (mode === 'other_independent') {
      if (upInp) { upInp.required = false; upInp.disabled = true; upInp.value = 'ROOT'; }
      if (g1Inp) { g1Inp.required = false; g1Inp.disabled = true; g1Inp.value = 'ROOT'; }
      if (upBlock) upBlock.style.opacity = '0.55';
      if (g1Block) g1Block.style.opacity = '0.55';
    } else {
      if (upInp) {
        upInp.disabled = false;
        upInp.required = true;
        if (upInp.value === 'ROOT' || (activeIndepRoot && upInp.value === '7974422572')) {
          upInp.value = activeIndepRoot ? activeIndepRoot.member_mobile : '7974422572';
        }
      }
      if (g1Inp) {
        g1Inp.disabled = false;
        g1Inp.required = true;
        if (g1Inp.value === 'ROOT' || (activeIndepRoot && g1Inp.value === '7974422572')) {
          g1Inp.value = activeIndepRoot ? activeIndepRoot.member_mobile : '7974422572';
        }
      }
      if (upBlock) upBlock.style.opacity = '1';
      if (g1Block) g1Block.style.opacity = '1';
    }
  }

  function renderAdmReportingHub(wsNodes, tMap, allNodes) {
    const mount = document.getElementById('admTnReportingMount');
    if (!mount) return;
    const listWs = Array.isArray(wsNodes) ? wsNodes : [];
    const listAll = Array.isArray(allNodes) ? allNodes : [];

    document.querySelectorAll('.admRepTabBtn').forEach(b => {
      const act = b.getAttribute('data-reptab') === activeReportTab;
      b.style.background = act ? '#2563eb' : '#1e293b';
      b.style.color = act ? '#ffffff' : '#cbd5e1';
      b.style.border = act ? 'none' : '1px solid #334155';
    });

    const nodeByMob = new Map(listAll.map(n => [cleanMob10(n.member_mobile), n]));
    const isCrossMismatch = (n) => {
      const o = n.network_origin || 'aarogyam';
      const up = nodeByMob.get(cleanMob10(n.upline_mobile));
      const g1 = nodeByMob.get(cleanMob10(n.gen1_sponsor_mobile));
      const upBad = up && (up.network_origin || 'aarogyam') !== o && (o === 'other_independent' || (up.network_origin || 'aarogyam') === 'other_independent');
      const g1Bad = g1 && (g1.network_origin || 'aarogyam') !== o && (o === 'other_independent' || (g1.network_origin || 'aarogyam') === 'other_independent');
      return Boolean(upBad || g1Bad);
    };
    const conflictCnt = listAll.filter(isCrossMismatch).length;

    // Render stable search toolbar ONCE per tab switch so typing NEVER destroys the focused <input> (keeps mobile keypad open!)
    const renderedTab = mount.getAttribute('data-rendered-tab');
    if (renderedTab !== activeReportTab || !document.getElementById('admRepTableMount')) {
      mount.setAttribute('data-rendered-tab', activeReportTab);
      mount.innerHTML = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <div id="admRepSummaryBadges" style="display:flex;gap:6px;flex-wrap:wrap;font-size:0.74rem;font-weight:800;"></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            ${activeReportTab === 'registrations' ? `
              <select id="admRepOriginSel" style="background:#1e293b;border:1px solid #475569;color:#fff;padding:5px 8px;border-radius:7px;font-size:0.76rem;">
                <option value="all" ${repOriginFilter === 'all' ? 'selected' : ''}>सभी Origin (${listAll.length})</option>
                <option value="aarogyam" ${repOriginFilter === 'aarogyam' ? 'selected' : ''}>🌟 केवल Aarogyam</option>
                <option value="other_independent" ${repOriginFilter === 'other_independent' ? 'selected' : ''}>🛡️ केवल Other Independent</option>
                <option value="neutral_pending" ${repOriginFilter === 'neutral_pending' ? 'selected' : ''}>⏳ केवल Neutral / Pending Upline</option>
                <option value="cross_conflict" ${repOriginFilter === 'cross_conflict' ? 'selected' : ''}>🚨 केवल Cross-Team Conflict (${conflictCnt})</option>
              </select>
              <select id="admRepDaysSel" style="background:#1e293b;border:1px solid #475569;color:#fff;padding:5px 8px;border-radius:7px;font-size:0.76rem;">
                <option value="all" ${repRegDays === 'all' ? 'selected' : ''}>सभी दिनांक</option>
                <option value="1" ${repRegDays === '1' ? 'selected' : ''}>आज (24h)</option>
                <option value="7" ${repRegDays === '7' ? 'selected' : ''}>पिछले 7 दिन</option>
                <option value="30" ${repRegDays === '30' ? 'selected' : ''}>पिछले 30 दिन</option>
              </select>
            ` : ''}
            ${activeReportTab !== 'closings' ? `
              <input type="text" class="admRepSearchInp" autocomplete="off" value="${escHtml(repSearchQ)}" placeholder="🔍 नाम / मोबाइल (+91/10 अंक) / ID..." style="background:#1e293b;border:1px solid #475569;color:#fff;padding:6px 10px;border-radius:7px;font-size:0.78rem;min-width:190px;">
            ` : ''}
          </div>
        </div>
        <div id="admRepTableMount" style="max-height:360px;overflow:auto;"></div>
      `;
      mount.querySelectorAll('.admRepSearchInp').forEach(inp => {
        inp.addEventListener('input', (e) => {
          repSearchQ = e.target.value || '';
          renderAdmRepBodyOnly();
        });
      });
      document.getElementById('admRepOriginSel')?.addEventListener('change', (e) => {
        repOriginFilter = e.target.value || 'all';
        renderAdmRepBodyOnly();
      });
      document.getElementById('admRepDaysSel')?.addEventListener('change', (e) => {
        repRegDays = e.target.value || 'all';
        renderAdmRepBodyOnly();
      });
    }

    function renderAdmRepBodyOnly() {
      const badgesEl = document.getElementById('admRepSummaryBadges');
      const tableEl = document.getElementById('admRepTableMount');
      if (!tableEl) return;

      const curTMap = new Map();
      (cachedState?.targets || []).forEach(t => curTMap.set(t.member_mobile, t));
      const curAll = cachedState?.nodes || listAll;
      const curWs = activeTeamWorkspace === 'aarogyam'
        ? curAll.filter(n => n.network_origin !== 'other_independent')
        : curAll.filter(n => n.network_origin === 'other_independent' && (
            n.member_mobile === activeTeamWorkspace ||
            n.upline_mobile === activeTeamWorkspace ||
            n.gen1_sponsor_mobile === activeTeamWorkspace ||
            (Array.isArray(n.upline_chain) && n.upline_chain.some(c => cleanMob10(c && c.mobile) === cleanMob10(activeTeamWorkspace)))
          ));

      const qLow = repSearchQ.trim().toLowerCase();
      const qDigits = cleanMob10(repSearchQ);
      const matchQ = (n) => !qLow ||
        (n.member_name || '').toLowerCase().includes(qLow) ||
        (n.member_mobile || '').includes(qLow) ||
        (qDigits.length >= 4 && (n.member_mobile || '').includes(qDigits)) ||
        (n.company_distributor_id || '').toLowerCase().includes(qLow) ||
        (n.member_share_id || '').toLowerCase().includes(qLow) ||
        (n.declared_upline_info || '').toLowerCase().includes(qLow);

      if (activeReportTab === 'targets') {
        const rows = curWs.filter(matchQ).map(n => {
          const t = curTMap.get(n.member_mobile) || {};
          const selfT = Number(t.self_target) || 0;
          const consT = Number(t.consumer_target) || 0;
          const propT = Number(t.assigned_by_upline_target) || 0;
          const watchT = Number(t.watch_total_target) || Number(t.effective_total_target) || 0;
          const t1T = Number(t.team1_target) || 0;
          const t2T = Number(t.team2_watch_target) || Number(t.team2_target) || 0;
          const selfA = Number(t.self_achieved) || 0;
          const consA = Number(t.consumer_achieved) || 0;
          const t1A = Number(t.team1_achieved) || 0;
          const t2A = Number(t.team2_achieved) || 0;
          const workA = selfA + consA + t2A;
          const pct = watchT > 0 ? Math.min(100, Math.round((workA / watchT) * 100)) : (workA > 0 ? 100 : 0);
          const gap = Math.max(0, watchT - workA);
          return { n, t, selfT, consT, propT, watchT, t1T, t2T, selfA, consA, t1A, t2A, workA, pct, gap };
        }).sort((a, b) => (b.watchT - a.watchT) || (b.workA - a.workA));

        const totOwnT = rows.reduce((s, r) => s + r.selfT + r.consT, 0);
        const totOwnA = rows.reduce((s, r) => s + r.selfA + r.consA, 0);
        const activeArchCnt = rows.filter(r => r.workA > 0 || r.t1A > 0).length;
        const pendingPropCnt = rows.filter(r => r.propT > r.watchT).length;
        if (badgesEl) {
          badgesEl.innerHTML = `
            <span style="background:#1e293b;padding:5px 9px;border-radius:7px;color:#93c5fd;">🎯 व्यक्तिगत+रीटेल लक्ष्य योग: ₹${totOwnT.toLocaleString('hi-IN')}</span>
            <span style="background:#1e293b;padding:5px 9px;border-radius:7px;color:#4ade80;">🏆 व्यक्तिगत+रीटेल अचीव: ₹${totOwnA.toLocaleString('hi-IN')}</span>
            <span style="background:#1e293b;padding:5px 9px;border-radius:7px;color:#fde047;">🔥 सक्रिय अचीवर्स: ${activeArchCnt} / ${rows.length}</span>
            ${pendingPropCnt > 0 ? `<span style="background:#451a03;padding:5px 9px;border-radius:7px;color:#fb923c;">⏳ प्रस्तावित लंबित: ${pendingPropCnt}</span>` : ''}
          `;
        }
        tableEl.innerHTML = rows.length === 0
          ? `<div style="padding:18px;text-align:center;color:#94a3b8;">इस खोज में कोई रिकॉर्ड नहीं मिला।</div>`
          : `<table style="width:100%;border-collapse:collapse;font-size:0.78rem;color:#f8fafc;">
              <thead>
                <tr style="background:#1e293b;color:#94a3b8;text-align:left;position:sticky;top:0;">
                  <th style="padding:8px;">सदस्य / लेग</th>
                  <th style="padding:8px;text-align:right;">Self (T / A)</th>
                  <th style="padding:8px;text-align:right;">Retail (T / A)</th>
                  <th style="padding:8px;text-align:right;">Team 1 Power (T / A)</th>
                  <th style="padding:8px;text-align:right;">Team 2 Work (T / A)</th>
                  <th style="padding:8px;text-align:right;">Watch बनाम अचीव</th>
                  <th style="padding:8px;text-align:center;">% / एक्शन</th>
                </tr>
              </thead>
              <tbody>
                ${rows.slice(0, 120).map(r => `
                  <tr style="border-bottom:1px solid #334155;">
                    <td style="padding:7px;"><strong>${escHtml(r.n.member_name)}</strong> <span style="color:#38bdf8;font-size:0.70rem;">(${escHtml(r.n.company_distributor_id || r.n.member_mobile)})</span><div style="font-size:0.68rem;color:#94a3b8;">${r.n.team_side === 'team_2' ? '⚡ T2' : '💪 T1'} • 📱 ${escHtml(r.n.member_mobile)}</div></td>
                    <td style="padding:7px;text-align:right;">₹${r.selfT.toLocaleString('hi-IN')}<div style="color:#4ade80;font-size:0.70rem;">₹${r.selfA.toLocaleString('hi-IN')}</div></td>
                    <td style="padding:7px;text-align:right;color:#fde047;">₹${r.consT.toLocaleString('hi-IN')}<div style="color:#86efac;font-size:0.70rem;">₹${r.consA.toLocaleString('hi-IN')}</div></td>
                    <td style="padding:7px;text-align:right;">₹${r.t1T.toLocaleString('hi-IN')}<div style="color:#93c5fd;font-size:0.70rem;">₹${r.t1A.toLocaleString('hi-IN')}</div></td>
                    <td style="padding:7px;text-align:right;">₹${r.t2T.toLocaleString('hi-IN')}<div style="color:#4ade80;font-size:0.70rem;">₹${r.t2A.toLocaleString('hi-IN')}</div></td>
                    <td style="padding:7px;text-align:right;"><strong>🎯 ₹${r.watchT.toLocaleString('hi-IN')}</strong><div style="color:#4ade80;font-size:0.70rem;">🏆 ₹${r.workA.toLocaleString('hi-IN')} (शेष ₹${r.gap.toLocaleString('hi-IN')})</div></td>
                    <td style="padding:7px;text-align:center;">
                      <div style="font-weight:900;color:${r.pct >= 100 ? '#4ade80' : r.pct > 0 ? '#fde047' : '#94a3b8'};">${r.pct}%</div>
                      <button type="button" class="btnAdmRepEdit" data-mob="${escHtml(r.n.member_mobile)}" style="margin-top:3px;background:#2563eb;color:#fff;border:none;padding:3px 7px;border-radius:5px;font-size:0.68rem;font-weight:800;cursor:pointer;">✏️ Edit</button>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>`;
      } else if (activeReportTab === 'payouts') {
        const rows = curWs.filter(matchQ).map(n => {
          const t = curTMap.get(n.member_mobile) || {};
          return { n, t, p: calcAdmCyclePayout(t, n) };
        }).filter(x => x.p.payout > 0 || x.p.totPwr > 0 || x.p.wrk > 0 || x.p.g1Ach > 0 || x.p.retailAmt > 0 || x.p.prevIncome > 0)
          .sort((a, b) => (b.p.payout - a.p.payout) || (b.p.wrk - a.p.wrk) || (b.p.totPwr - a.p.totPwr));
        const sumNet = rows.reduce((s, r) => s + r.p.payout, 0);
        const sumTds = rows.reduce((s, r) => s + r.p.tdsAmt, 0);
        const sumAdm = rows.reduce((s, r) => s + r.p.adminChargeAmt, 0);
        const sumRet = rows.reduce((s, r) => s + r.p.retailIncome, 0);
        if (badgesEl) {
          badgesEl.innerHTML = `
            <span style="background:#14532d;padding:5px 9px;border-radius:7px;color:#4ade80;">💰 शुद्ध पेआउट योग: ₹${sumNet.toLocaleString('hi-IN')}</span>
            <span style="background:#1e293b;padding:5px 9px;border-radius:7px;color:#fca5a5;">2% TDS: ₹${sumTds.toLocaleString('hi-IN')} • 12% Admin: ₹${sumAdm.toLocaleString('hi-IN')}</span>
            <span style="background:#422006;padding:5px 9px;border-radius:7px;color:#fde047;">🛍️ अलग साप्ताहिक Retail आय: ₹${sumRet.toLocaleString('hi-IN')}</span>
          `;
        }
        tableEl.innerHTML = rows.length === 0
          ? `<div style="padding:18px;text-align:center;color:#94a3b8;">इस खोज में कोई पेआउट रिकॉर्ड नहीं मिला।</div>`
          : `<table style="width:100%;border-collapse:collapse;font-size:0.78rem;color:#f8fafc;">
              <thead>
                <tr style="background:#1e293b;color:#94a3b8;text-align:left;position:sticky;top:0;">
                  <th style="padding:8px;">सदस्य (% रेट)</th>
                  <th style="padding:8px;text-align:right;">कुल Power (CF+T1)</th>
                  <th style="padding:8px;text-align:right;">Working (T2)</th>
                  <th style="padding:8px;text-align:right;">मैच / शेष CF</th>
                  <th style="padding:8px;text-align:right;">G1 अचीव</th>
                  <th style="padding:8px;text-align:right;">ग्रॉस ➔ शुद्ध पेआउट</th>
                  <th style="padding:8px;text-align:right;">🛍️ Retail (अलग)</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(r => `
                  <tr style="border-bottom:1px solid #334155;">
                    <td style="padding:7px;"><strong>${escHtml(r.n.member_name)}</strong> <span style="color:#c4b5fd;font-size:0.70rem;">(${r.p.teamPct}% ${r.p.rateIsManual ? 'Set' : 'Auto'})</span><div style="font-size:0.68rem;color:#94a3b8;">${escHtml(r.n.company_distributor_id || r.n.member_mobile)} • संचयी: ₹${r.p.totalOfficialIncome.toLocaleString('hi-IN')}</div></td>
                    <td style="padding:7px;text-align:right;color:#fbbf24;">₹${r.p.totPwr.toLocaleString('hi-IN')}<div style="font-size:0.68rem;color:#94a3b8;">CF ₹${r.p.prevCF.toLocaleString('hi-IN')}</div></td>
                    <td style="padding:7px;text-align:right;color:#60a5fa;">₹${r.p.wrk.toLocaleString('hi-IN')}</td>
                    <td style="padding:7px;text-align:right;"><strong>₹${r.p.matched.toLocaleString('hi-IN')}</strong><div style="font-size:0.68rem;color:#fbbf24;">CF शेष: ₹${r.p.remCF.toLocaleString('hi-IN')}</div></td>
                    <td style="padding:7px;text-align:right;color:#4ade80;">₹${r.p.g1Ach.toLocaleString('hi-IN')}</td>
                    <td style="padding:7px;text-align:right;"><span style="color:#94a3b8;font-size:0.68rem;">₹${r.p.gross.toLocaleString('hi-IN')} ➔</span> <strong style="color:#4ade80;">₹${r.p.payout.toLocaleString('hi-IN')}</strong></td>
                    <td style="padding:7px;text-align:right;color:#fde047;">${r.p.retailIncome > 0 ? `₹${r.p.retailIncome.toLocaleString('hi-IN')} (${r.p.retailPct}%)` : '—'}</td>
                  </tr>`).join('')}
              </tbody>
            </table>`;
      } else if (activeReportTab === 'registrations') {
        const cntAar = curAll.filter(n => !n.network_origin || n.network_origin === 'aarogyam').length;
        const cntInd = curAll.filter(n => n.network_origin === 'other_independent').length;
        const cntNeu = curAll.filter(n => n.network_origin === 'neutral_auto').length;
        const cntPend = curAll.filter(n => n.network_origin === 'pending_upline_match').length;
        const nowMs = Date.now();
        const filteredRegs = curAll.filter(n => {
          const orig = n.network_origin || 'aarogyam';
          if (repOriginFilter === 'aarogyam' && orig !== 'aarogyam') return false;
          if (repOriginFilter === 'other_independent' && orig !== 'other_independent') return false;
          if (repOriginFilter === 'neutral_pending' && orig !== 'neutral_auto' && orig !== 'pending_upline_match') return false;
          if (repOriginFilter === 'cross_conflict' && !isCrossMismatch(n)) return false;
          if (repRegDays !== 'all' && n.created_at) {
            const ageDays = (nowMs - new Date(n.created_at).getTime()) / 86400000;
            if (ageDays > Number(repRegDays)) return false;
          }
          return matchQ(n);
        });
        if (badgesEl) {
          badgesEl.innerHTML = `
            <span style="background:#0c4a6e;padding:5px 9px;border-radius:7px;color:#7dd3fc;">🌟 Aarogyam: ${cntAar}</span>
            <span style="background:#3b0764;padding:5px 9px;border-radius:7px;color:#d8b4fe;">🛡️ Other Indep: ${cntInd}</span>
            <span style="background:#1e293b;padding:5px 9px;border-radius:7px;color:#93c5fd;">🆕 Neutral: ${cntNeu} • ⏳ Pending: ${cntPend}</span>
            <span style="background:${conflictCnt > 0 ? '#7f1d1d' : '#14532d'};padding:5px 9px;border-radius:7px;color:#fff;">${conflictCnt > 0 ? `🚨 Cross-Team Conflict: ${conflictCnt}` : '✅ 0 Cross-Team Mix Conflict'}</span>
          `;
        }
        tableEl.innerHTML = filteredRegs.length === 0
          ? `<div style="padding:18px;text-align:center;color:#94a3b8;">इस फ़िल्टर में कोई पंजीकरण नहीं मिला।</div>`
          : `<table style="width:100%;border-collapse:collapse;font-size:0.78rem;color:#f8fafc;">
              <thead>
                <tr style="background:#1e293b;color:#94a3b8;text-align:left;position:sticky;top:0;">
                  <th style="padding:8px;">सदस्य व मोबाइल</th>
                  <th style="padding:8px;">Origin / स्थिति</th>
                  <th style="padding:8px;">Upline ➔ G1 Sponsor</th>
                  <th style="padding:8px;">घोषित Upline / पंजीकरण समय</th>
                  <th style="padding:8px;text-align:center;">एक्शन</th>
                </tr>
              </thead>
              <tbody>
                ${filteredRegs.slice(0, 120).map(n => {
                  const orig = n.network_origin || 'aarogyam';
                  const bad = isCrossMismatch(n);
                  return `
                    <tr style="border-bottom:1px solid #334155;background:${bad ? 'rgba(127,29,29,0.28)' : 'transparent'};">
                      <td style="padding:7px;"><strong>${escHtml(n.member_name)}</strong><div style="font-size:0.68rem;color:#38bdf8;">📱 ${escHtml(n.member_mobile)} • 💼 ${escHtml(n.company_distributor_id || '-')}</div></td>
                      <td style="padding:7px;"><span style="background:${orig === 'other_independent' ? '#581c87' : orig === 'pending_upline_match' ? '#7c2d12' : '#1e3a8a'};color:#fff;padding:2px 7px;border-radius:6px;font-size:0.69rem;font-weight:800;">${escHtml(orig)}</span>${bad ? '<div style="color:#f87171;font-size:0.68rem;font-weight:900;">🚨 Cross-Team Mismatch</div>' : ''}</td>
                      <td style="padding:7px;font-size:0.72rem;">Up: ${escHtml(n.upline_mobile)} (${n.team_side === 'team_2' ? 'T2' : 'T1'})<div style="color:#4ade80;">G1: ${escHtml(n.gen1_sponsor_mobile)}</div></td>
                      <td style="padding:7px;font-size:0.70rem;color:#cbd5e1;">${n.declared_upline_info ? `📝 ${escHtml(n.declared_upline_info)}<br>` : ''}${n.created_at ? new Date(n.created_at).toLocaleString('hi-IN') : '—'}</td>
                      <td style="padding:7px;text-align:center;"><button type="button" class="btnAdmRepEdit" data-mob="${escHtml(n.member_mobile)}" style="background:#2563eb;color:#fff;border:none;padding:4px 8px;border-radius:6px;font-size:0.70rem;font-weight:800;cursor:pointer;">⚙️ हल करें</button></td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>`;
      } else {
        if (badgesEl) badgesEl.innerHTML = `<span style="background:#1e293b;padding:5px 9px;border-radius:7px;color:#fde047;">🏁 आधिकारिक साइकिल क्लोज़िंग इतिहास</span>`;
        const cycMap = new Map();
        (cachedState?.closedRows || []).forEach(cr => {
          const k = cr.cycle_key || 'Unknown';
          if (!cycMap.has(k)) cycMap.set(k, { cycle_key: k, members: 0, paidMembers: 0, matched: 0, netPayout: 0, remCf: 0, closedAt: cr.closed_at || '' });
          const acc = cycMap.get(k);
          acc.members++;
          const net = Number(cr.closed_net_payout) || 0;
          if (net > 0) acc.paidMembers++;
          acc.matched += Number(cr.closed_matched_amount) || 0;
          acc.netPayout += net;
          acc.remCf += Number(cr.closed_remaining_power_cf) || 0;
        });
        const cycList = Array.from(cycMap.values()).sort((a, b) => String(b.cycle_key).localeCompare(String(a.cycle_key)));
        tableEl.innerHTML = cycList.length === 0
          ? `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:0.82rem;">अभी तक कोई क्लोज़्ड साइकिल रिकॉर्ड नहीं है।</div>`
          : `<table style="width:100%;border-collapse:collapse;font-size:0.80rem;color:#f8fafc;">
              <thead>
                <tr style="background:#1e293b;color:#94a3b8;text-align:left;">
                  <th style="padding:8px;">साइकिल कोड</th>
                  <th style="padding:8px;text-align:right;">कुल क्लोज़्ड सदस्य (पेड)</th>
                  <th style="padding:8px;text-align:right;">कुल मैचिंग बिज़नेस</th>
                  <th style="padding:8px;text-align:right;">वितरित शुद्ध पेआउट</th>
                  <th style="padding:8px;text-align:right;">कैरी-फॉरवर्ड Power CF</th>
                  <th style="padding:8px;">क्लोज़िंग दिनांक</th>
                </tr>
              </thead>
              <tbody>
                ${cycList.map(c => `
                  <tr style="border-bottom:1px solid #334155;">
                    <td style="padding:8px;font-weight:900;color:#fde047;">🏁 ${escHtml(c.cycle_key)}</td>
                    <td style="padding:8px;text-align:right;">${c.members} <span style="color:#4ade80;">(${c.paidMembers} paid)</span></td>
                    <td style="padding:8px;text-align:right;">₹${c.matched.toLocaleString('hi-IN')}</td>
                    <td style="padding:8px;text-align:right;font-weight:900;color:#4ade80;">₹${c.netPayout.toLocaleString('hi-IN')}</td>
                    <td style="padding:8px;text-align:right;color:#fbbf24;">₹${c.remCf.toLocaleString('hi-IN')}</td>
                    <td style="padding:8px;color:#cbd5e1;font-size:0.74rem;">${c.closedAt ? new Date(c.closedAt).toLocaleString('hi-IN') : '—'}</td>
                  </tr>`).join('')}
              </tbody>
            </table>`;
      }

      tableEl.querySelectorAll('.btnAdmRepEdit').forEach(b => {
        b.addEventListener('click', () => {
          const mob = b.getAttribute('data-mob');
          const node = (cachedState?.nodes || []).find(x => x.member_mobile === mob);
          if (node) openAdminEditModal(node, curTMap.get(mob) || {});
        });
      });
    }

    renderAdmRepBodyOnly();
  }

  document.querySelectorAll('.admRepTabBtn').forEach(b => {
    b.addEventListener('click', () => {
      activeReportTab = b.getAttribute('data-reptab') || 'targets';
      if (cachedState && Array.isArray(cachedState.nodes)) renderDirectory();
    });
  });

  function formatRestructureSqlError(err) {
    const msg = String(err?.message || err || '');
    if (msg.includes('404') || msg.includes('PGRST202') || msg.includes('Could not find the function')) {
      return '⚠️ नया Tree Restructure SQL अभी Supabase में नहीं चला है। कृपया Supabase SQL Editor में database/23_admin_tree_restructure.sql रन करें।\n\nविवरण: ' + msg;
    }
    return '⚠️ त्रुटि: ' + msg;
  }

  function updateInsertBetweenFlowPreview() {
    const box = document.getElementById('admInsFlowPreview');
    if (!box) return;
    const pMob = cleanMob10(document.getElementById('admInsParentSelect')?.value);
    const cMob = cleanMob10(document.getElementById('admInsChildSelect')?.value);
    const mName = (document.getElementById('admInsMidName')?.value || '').trim();
    const mCid = (document.getElementById('admInsMidCid')?.value || '').trim().toUpperCase();
    const mMob = cleanMob10(document.getElementById('admInsMidMobile')?.value);
    const leg = document.getElementById('admInsChildLegSelect')?.value === 'team_2' ? '⚡ T2' : '💪 T1';
    const nodes = cachedState?.nodes || [];
    const pNode = nodes.find(x => x.member_mobile === pMob);
    const cNode = nodes.find(x => x.member_mobile === cMob);

    const pLbl = pNode ? `${escHtml(pNode.member_name)} (${escHtml(pNode.company_distributor_id || pNode.member_mobile)})` : '1️⃣ Parent चुनें';
    const mLbl = (mName || mCid || mMob)
      ? `${escHtml(mName || 'Middle ID')} (${escHtml(mCid || mMob)})`
      : '🆕 3️⃣ बीच वाली (Middle) ID';
    const cLbl = cNode ? `${escHtml(cNode.member_name)} (${escHtml(cNode.company_distributor_id || cNode.member_mobile)})` : '2️⃣ Child चुनें';

    box.innerHTML = `
      <span style="background:#1e293b;border:1px solid #475569;padding:4px 9px;border-radius:7px;color:#fde047;">👆 ${pLbl}</span>
      <span style="color:#a78bfa;">➔</span>
      <span style="background:#4c1d95;border:1.5px solid #c4b5fd;padding:4px 9px;border-radius:7px;color:#fff;">🪜 ${mLbl}</span>
      <span style="color:#a78bfa;">—(${leg})➔</span>
      <span style="background:#1e293b;border:1px solid #475569;padding:4px 9px;border-radius:7px;color:#4ade80;">👇 ${cLbl} + पूरी टीम</span>
    `;
  }

  function refreshRestructureDropdowns(nodes) {
    const pSel = document.getElementById('admInsParentSelect');
    const cSel = document.getElementById('admInsChildSelect');
    const mSel = document.getElementById('admInsExistingMiddleSelect');
    if (!pSel || !cSel || !mSel || !Array.isArray(nodes)) return;

    const prevParent = pSel.value;
    const prevChild = cSel.value;
    const parentsWithKids = nodes.filter(n => nodes.some(k => k.upline_mobile === n.member_mobile));
    pSel.innerHTML = parentsWithKids.length
      ? parentsWithKids.map(n => `<option value="${escHtml(n.member_mobile)}">${escHtml(n.member_name)} (${escHtml(n.company_distributor_id || n.member_mobile)} • ${escHtml(n.member_mobile)})</option>`).join('')
      : `<option value="">पहले कम-से-कम 1 डाउनलाइन जोड़ें</option>`;
    if (prevParent && parentsWithKids.some(x => x.member_mobile === prevParent)) {
      pSel.value = prevParent;
    }

    const updateChildren = () => {
      const pm = pSel.value;
      const kids = nodes.filter(k => k.upline_mobile === pm);
      cSel.innerHTML = kids.length
        ? kids.map(k => `<option value="${escHtml(k.member_mobile)}">${k.team_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'}: ${escHtml(k.member_name)} (${escHtml(k.company_distributor_id || k.member_mobile)} • ${escHtml(k.member_mobile)})</option>`).join('')
        : `<option value="">कोई डायरेक्ट Child नहीं</option>`;
      if (prevChild && kids.some(x => x.member_mobile === prevChild)) {
        cSel.value = prevChild;
      }
      updateInsertBetweenFlowPreview();
    };
    updateChildren();
    pSel.onchange = updateChildren;
    cSel.onchange = updateInsertBetweenFlowPreview;

    const prevMid = mSel.value;
    mSel.innerHTML = `<option value="">➕ बिल्कुल नई Middle ID नीचे टाइप करें</option>` +
      nodes
        .filter(n => String(n.upline_mobile || '').toUpperCase() !== 'ROOT')
        .map(n => `<option value="${escHtml(n.member_mobile)}">${escHtml(n.member_name)} (${escHtml(n.company_distributor_id || n.member_mobile)} • ${escHtml(n.member_mobile)})</option>`)
        .join('');
    if (prevMid) mSel.value = prevMid;
    updateInsertBetweenFlowPreview();
  }

  function openAdminEditModal(node, targetRow) {
    const modal = document.getElementById('admTnActionModal');
    const body = document.getElementById('admTnActionModalBody');
    if (!modal || !body) return;
    const directChildren = (cachedState?.nodes || []).filter(x => x.upline_mobile === node.member_mobile);
    const isRootNode = String(node.upline_mobile || '').toUpperCase() === 'ROOT';
    const curOrigin = node.network_origin || 'aarogyam';
    const pCalc = calcAdmCyclePayout(targetRow, node);
    const t1T = Number(targetRow.team1_target) || 0;
    const t1A = Number(targetRow.team1_achieved) || 0;
    const t2T = Number(targetRow.team2_target) || 0;
    const t2WT = Number(targetRow.team2_watch_target) || t2T;
    const t2A = Number(targetRow.team2_achieved) || 0;
    const g1T = Number(targetRow.gen1_business_target) || 0;
    const curSavedRate = [3, 4, 5].includes(Number(node.team_rate_pct)) ? String(Number(node.team_rate_pct)) : 'auto';
    setAdmModalWidth(560);
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:12px;">
        <div>
          <strong style="font-size:1.02rem;">⚙️ Admin Edit: ${escHtml(node.member_name)} (${escHtml(node.member_mobile)})</strong>
          <div style="font-size:0.70rem;color:#93c5fd;margin-top:2px;">
            टीम स्थिति: <strong>${escHtml(curOrigin)}</strong> • साइकिल: <strong>${escHtml(cachedState?.cycleKey || cycleKey)}</strong>
            ${targetRow.is_closed ? ` • <span style="color:#4ade80;font-weight:900;">🏁 CLOSED</span>` : ''}
            ${targetRow.is_frozen ? ` • <span style="color:#f87171;font-weight:900;">🔒 FROZEN</span>` : ''}
          </div>
        </div>
        <button type="button" id="btnCloseAdmModal" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
      </div>
      <div style="background:#1e293b;padding:12px;border-radius:10px;margin-bottom:12px;border:1.5px solid #0284c7;">
        <div style="font-weight:900;color:#7dd3fc;margin-bottom:4px;">0️⃣ सदस्य की मुख्य प्रोफ़ाइल, मोबाइल नंबर व ID बदलें (पूरी टीम में स्वतः अपडेट)</div>
        <div style="font-size:0.70rem;color:#94a3b8;margin-bottom:8px;">मोबाइल नंबर बदलने पर नीचे की पूरी टीम के Upline, G1 Sponsor, Targets, KhataBook, Diary व Profile सब एक क्लिक में अपडेट होंगे।</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label style="font-size:0.72rem;color:#cbd5e1;">पूरा नाम:</label>
            <input type="text" id="admEditIdentityName" value="${escHtml(node.member_name)}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="display:block;font-size:0.72rem;color:#fbbf24;font-weight:800;">नया मोबाइल (10 अंक या +91):</label>
            <input type="tel" id="admEditIdentityMobile" maxlength="18" value="${escHtml(node.member_mobile)}" style="width:100%;background:#0f172a;border:1.5px solid #f59e0b;color:#fde047;font-weight:800;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#cbd5e1;">Netsurf ID:</label>
            <input type="text" id="admEditIdentityCid" value="${escHtml(node.company_distributor_id)}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#cbd5e1;">Share ID (वैकल्पिक):</label>
            <input type="text" id="admEditIdentityShareId" value="${escHtml(node.member_share_id || '')}" placeholder="उदा. AI000004" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
        </div>
        <button type="button" id="btnSaveAdmIdentity" style="width:100%;background:#0284c7;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">🆔 मोबाइल व प्रोफ़ाइल विवरण पूरी टीम में अपडेट करें</button>
      </div>

      <div style="background:#1e293b;padding:12px;border-radius:10px;margin-bottom:12px;">
        <div style="font-weight:900;color:#38bdf8;margin-bottom:8px;">1️⃣ प्लेसमेंट, क्रॉस-टीम Origin व स्पॉन्सर बदलें (Cascade Reassign)</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">नया Upline (मोबाइल या Netsurf ID):</label>
            <input type="text" id="admEditUplineMob" maxlength="24" value="${escHtml(node.upline_mobile)}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
            <div id="admEditUplineResolved" style="font-size:0.68rem;color:#fde047;font-weight:800;margin-top:3px;"></div>
          </div>
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">टीम लेग:</label>
            <select id="admEditTeamSide" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
              <option value="team_1" ${node.team_side === 'team_1' ? 'selected' : ''}>Team 1 (Power)</option>
              <option value="team_2" ${node.team_side === 'team_2' ? 'selected' : ''}>Team 2 (Working)</option>
            </select>
          </div>
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">नया G1 Sponsor (मोबाइल या ID):</label>
            <input type="text" id="admEditG1Mob" maxlength="24" value="${escHtml(node.gen1_sponsor_mobile)}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
            <div id="admEditG1Resolved" style="font-size:0.68rem;color:#4ade80;font-weight:800;margin-top:3px;"></div>
          </div>
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">Netsurf ID:</label>
            <input type="text" id="admEditNetsurfId" value="${escHtml(node.company_distributor_id)}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
        </div>
        <div id="admEditCrossTeamWarn" style="display:none;background:#450a0a;border:1px solid #ef4444;border-radius:7px;padding:7px 9px;font-size:0.72rem;color:#fecaca;margin-bottom:8px;"></div>
        <label style="display:flex;align-items:center;gap:7px;font-size:0.76rem;color:#cbd5e1;margin-bottom:9px;cursor:pointer;">
          <input type="checkbox" id="admEditAllowSwap">
          <span>🔄 यदि नई लेग पर पहले से कोई हो तो दोनों को आपस में Swap करें</span>
        </label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="btnSaveAdmReassign" style="flex:1;background:#2563eb;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">💾 प्लेसमेंट अपडेट करें</button>
          ${!isRootNode && cleanMob10(node.upline_mobile).length === 10
            ? `<button type="button" id="btnAdmOpenSpliceAbove" style="background:#7c3aed;color:#fff;border:none;padding:9px 11px;border-radius:7px;font-weight:900;cursor:pointer;white-space:nowrap;">🪜 इसके ऊपर बीच में ID जोड़ें</button>`
            : ''}
        </div>
        ${curOrigin !== 'aarogyam' ? `
          <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
            <button type="button" id="btnAdmMarkSubtreeAarogyam" style="flex:1;background:#047857;color:#fff;border:none;padding:7px 10px;border-radius:6px;font-size:0.74rem;font-weight:900;cursor:pointer;">🌟 पूरा Subtree Aarogyam (मुख्य) में मार्क करें</button>
          </div>
        ` : ''}
      </div>

      <div style="background:#1e293b;padding:12px;border-radius:10px;margin-bottom:12px;">
        <div style="font-weight:900;color:#4ade80;margin-bottom:8px;">2️⃣ पूर्ण टारगेट, अचीवमेंट, Retail व इनकम सेट करें (${escHtml(cachedState?.cycleKey || cycleKey)})</div>
        <div style="background:#0f172a;border:1px solid #334155;border-radius:8px;padding:8px 10px;font-size:0.71rem;color:#cbd5e1;margin-bottom:9px;line-height:1.5;">
          <div>💪 <strong>Team 1 (Power):</strong> टारगेट ₹${t1T.toLocaleString('hi-IN')} • अचीव ₹${t1A.toLocaleString('hi-IN')} • CF ₹${pCalc.prevCF.toLocaleString('hi-IN')}</div>
          <div>⚡ <strong>Team 2 (Working):</strong> Real ₹${t2T.toLocaleString('hi-IN')} (Watch ₹${t2WT.toLocaleString('hi-IN')}) • अचीव ₹${t2A.toLocaleString('hi-IN')}</div>
          <div>🌱 <strong>G1 बिज़नेस:</strong> टारगेट ₹${g1T.toLocaleString('hi-IN')} • अचीव ₹${pCalc.g1Ach.toLocaleString('hi-IN')} • 🤝 मैच: ₹${pCalc.matched.toLocaleString('hi-IN')}</div>
          <div>💰 <strong>साइकिल पेआउट (${pCalc.teamPct}%):</strong> ग्रॉस ₹${pCalc.gross.toLocaleString('hi-IN')} ➔ शुद्ध <strong>₹${pCalc.payout.toLocaleString('hi-IN')}</strong> ${pCalc.retailIncome > 0 ? `• 🛍️ Retail ${pCalc.retailPct}%: ₹${pCalc.retailIncome.toLocaleString('hi-IN')}` : ''}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">Self टारगेट ₹:</label>
            <input type="number" id="admEditSelfT" min="0" value="${Number(targetRow.self_target) || 0}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#94a3b8;">Self अचीव ₹:</label>
            <input type="number" id="admEditSelfA" min="0" value="${Number(targetRow.self_achieved) || 0}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#fde047;">Consumer / Retail टारगेट ₹:</label>
            <input type="number" id="admEditConsT" min="0" value="${Number(targetRow.consumer_target) || 0}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fde047;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#86efac;">Consumer / Retail अचीव ₹:</label>
            <input type="number" id="admEditConsA" min="0" value="${Number(targetRow.consumer_achieved) || 0}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#86efac;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#fb923c;">प्रस्तावित टारगेट (Upline Proposed) ₹:</label>
            <input type="number" id="admEditPropT" min="0" value="${Number(targetRow.assigned_by_upline_target) || 0}" style="width:100%;background:#0f172a;border:1px solid #475569;color:#fb923c;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#fbbf24;font-weight:800;">⚡ Power CF राशि ₹:</label>
            <input type="number" id="admEditPowerCf" min="0" step="500" value="${Number(targetRow.power_carry_forward) || 0}" style="width:100%;background:#0f172a;border:1.5px solid #f59e0b;color:#fde047;font-weight:900;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
          <div>
            <label style="font-size:0.72rem;color:#c4b5fd;">📊 टीम कमीशन स्लैब %:</label>
            <select id="admEditTeamRate" style="width:100%;background:#0f172a;border:1px solid #6366f1;color:#fff;padding:7px;border-radius:6px;box-sizing:border-box;">
              <option value="auto" ${curSavedRate === 'auto' ? 'selected' : ''}>🤖 ऑटो (${pCalc.autoRate}%)</option>
              <option value="3" ${curSavedRate === '3' ? 'selected' : ''}>3%</option>
              <option value="4" ${curSavedRate === '4' ? 'selected' : ''}>4%</option>
              <option value="5" ${curSavedRate === '5' ? 'selected' : ''}>5%</option>
            </select>
          </div>
          <div>
            <label style="font-size:0.72rem;color:#86efac;">💼 पिछली कुल आय ₹:</label>
            <input type="number" id="admEditPrevIncome" min="0" step="100" value="${Number(node.previous_total_income) || 0}" style="width:100%;background:#0f172a;border:1px solid #10b981;color:#86efac;padding:7px;border-radius:6px;box-sizing:border-box;">
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" id="btnSaveAdmTarget" style="flex:1;background:#16a34a;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">💾 Admin Save (Rollup)</button>
          <button type="button" id="btnSaveAdmFreeze" style="flex:1;background:#dc2626;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">🔒 Save &amp; Freeze</button>
        </div>
      </div>

      <div style="background:#1e293b;padding:12px;border-radius:10px;border:1px solid #7f1d1d;">
        <div style="font-weight:900;color:#fca5a5;margin-bottom:6px;">3️⃣ ट्री से हटाएँ / Collapse (Profile सुरक्षित रहेगी)</div>
        ${isRootNode
        ? `<div style="font-size:0.76rem;color:#94a3b8;">🔒 मुख्य ROOT ID को ट्री से नहीं हटाया जा सकता।</div>`
        : directChildren.length === 0
          ? `<button type="button" id="btnAdmRemoveLeafNode" style="width:100%;background:#991b1b;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">🗑️ नेटवर्क ट्री से हटाएँ (0 डाउनलाइन)</button>`
          : directChildren.length === 1
            ? `<button type="button" id="btnAdmCollapseSingleNode" style="width:100%;background:#b45309;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">🔼 इसे हटाकर ${escHtml(directChildren[0].member_name)} को सीधे ऊपर शिफ़्ट करें</button>`
            : `<div style="font-size:0.76rem;color:#fbbf24;">⚠️ इसके नीचे ${directChildren.length} डायरेक्ट लेग जुड़े हैं। पहले कम-से-कम 1 लेग को Reassign करें।</div>`
      }
      </div>
    `;
    modal.style.display = 'flex';
    document.getElementById('btnCloseAdmModal')?.addEventListener('click', () => { modal.style.display = 'none'; });

    async function restPatch(tableQuery, payload) {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${tableQuery}`, {
        method: 'PATCH',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: 'Bearer ' + SUPABASE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify(payload)
      });
      if (!r.ok) {
        const txt = await r.text().catch(() => '');
        throw new Error(`${tableQuery}: ${r.status} ${txt}`);
      }
      return r.json().catch(() => []);
    }

    async function restGet(tableQuery) {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${tableQuery}`, {
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
      });
      return r.ok ? r.json().catch(() => []) : [];
    }

    async function fallbackAdminUpdateMemberIdentity({ oldMob, newMob, newName, newCid, newSid, activeCycle }) {
      const mobChanged = newMob !== oldMob;
      if (mobChanged) {
        const dup = await restGet(`team_network_nodes?member_mobile=eq.${encodeURIComponent(newMob)}&select=id,member_name&limit=1`);
        if (Array.isArray(dup) && dup.length > 0) {
          return { ok: false, message: `नया मोबाइल ${newMob} पहले से "${dup[0].member_name || 'अन्य सदस्य'}" के पास जुड़ा है।` };
        }
      }
      if (newCid) {
        const cidDup = await restGet(`team_network_nodes?company_distributor_id=ilike.${encodeURIComponent(newCid)}&member_mobile=neq.${encodeURIComponent(oldMob)}&select=id,member_mobile&limit=1`);
        if (Array.isArray(cidDup) && cidDup.length > 0) {
          return { ok: false, message: `Netsurf ID ${newCid} पहले से किसी अन्य सदस्य (${cidDup[0].member_mobile}) के पास है।` };
        }
      }

      const nowIso = new Date().toISOString();
      // 1. Update profiles safely
      let targetProfId = node.member_profile_id || null;
      if (mobChanged) {
        const dupProf = await restGet(`profiles?mobile=eq.${encodeURIComponent(newMob)}&select=id&limit=1`);
        if (Array.isArray(dupProf) && dupProf[0]?.id) {
          targetProfId = dupProf[0].id;
          await restPatch(`profiles?id=eq.${encodeURIComponent(targetProfId)}`, { full_name: newName }).catch(() => { });
        } else if (targetProfId) {
          await restPatch(`profiles?id=eq.${encodeURIComponent(targetProfId)}`, { mobile: newMob, full_name: newName });
        } else {
          await restPatch(`profiles?or=(mobile.eq.${encodeURIComponent(oldMob)},mobile.eq.91${encodeURIComponent(oldMob)})`, { mobile: newMob, full_name: newName }).catch(() => { });
        }
        await restPatch(`profiles?referral_mobile=eq.${encodeURIComponent(oldMob)}`, { referral_mobile: newMob }).catch(() => { });
      } else if (targetProfId) {
        await restPatch(`profiles?id=eq.${encodeURIComponent(targetProfId)}`, { full_name: newName }).catch(() => { });
      } else {
        await restPatch(`profiles?or=(mobile.eq.${encodeURIComponent(oldMob)},mobile.eq.91${encodeURIComponent(oldMob)})`, { full_name: newName }).catch(() => { });
      }

      // 2. Update main node & cascade downline
      await restPatch(`team_network_nodes?member_mobile=eq.${encodeURIComponent(oldMob)}`, {
        member_mobile: newMob,
        member_name: newName,
        member_profile_id: targetProfId,
        company_distributor_id: newCid,
        member_share_id: newSid || (node.member_share_id || ''),
        updated_at: nowIso
      });

      const uplinePatch = {
        upline_share_id: newSid || undefined,
        upline_netsurf_id: newCid || undefined,
        updated_at: nowIso
      };
      if (mobChanged) uplinePatch.upline_mobile = newMob;
      Object.keys(uplinePatch).forEach(k => uplinePatch[k] === undefined && delete uplinePatch[k]);
      await restPatch(`team_network_nodes?upline_mobile=eq.${encodeURIComponent(oldMob)}`, uplinePatch).catch(() => { });

      const g1Patch = { gen1_sponsor_netsurf_id: newCid || undefined, updated_at: nowIso };
      if (mobChanged) g1Patch.gen1_sponsor_mobile = newMob;
      Object.keys(g1Patch).forEach(k => g1Patch[k] === undefined && delete g1Patch[k]);
      await restPatch(`team_network_nodes?gen1_sponsor_mobile=eq.${encodeURIComponent(oldMob)}`, g1Patch).catch(() => { });

      if (mobChanged) {
        await restPatch(`team_network_nodes?placed_by_mobile=eq.${encodeURIComponent(oldMob)}`, { placed_by_mobile: newMob }).catch(() => { });

        // Cascade targets safely per cycle_key
        const oldTargets = await restGet(`team_cycle_targets?member_mobile=eq.${encodeURIComponent(oldMob)}&select=id,cycle_key`);
        const newTargets = await restGet(`team_cycle_targets?member_mobile=eq.${encodeURIComponent(newMob)}&select=id,cycle_key,self_target,consumer_target,self_achieved,consumer_achieved,power_carry_forward`);
        const newByCyc = new Map((Array.isArray(newTargets) ? newTargets : []).map(r => [r.cycle_key, r]));
        for (const ot of (Array.isArray(oldTargets) ? oldTargets : [])) {
          const exNew = newByCyc.get(ot.cycle_key);
          if (exNew) {
            const isEmptyGhost = !Number(exNew.self_target) && !Number(exNew.consumer_target) && !Number(exNew.self_achieved) && !Number(exNew.consumer_achieved) && !Number(exNew.power_carry_forward);
            if (isEmptyGhost) {
              await fetch(`${SUPABASE_URL}/rest/v1/team_cycle_targets?id=eq.${encodeURIComponent(exNew.id)}`, {
                method: 'DELETE',
                headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
              }).catch(() => { });
              await restPatch(`team_cycle_targets?id=eq.${encodeURIComponent(ot.id)}`, { member_mobile: newMob, updated_at: nowIso }).catch(() => { });
            }
          } else {
            await restPatch(`team_cycle_targets?id=eq.${encodeURIComponent(ot.id)}`, { member_mobile: newMob, updated_at: nowIso }).catch(() => { });
          }
        }

        await Promise.allSettled([
          restPatch(`team_cycle_targets?assigned_by_mobile=eq.${encodeURIComponent(oldMob)}`, { assigned_by_mobile: newMob }),
          restPatch(`team_cycle_targets?confirmed_by_mobile=eq.${encodeURIComponent(oldMob)}`, { confirmed_by_mobile: newMob }),
          restPatch(`team_cycle_targets?updated_by_mobile=eq.${encodeURIComponent(oldMob)}`, { updated_by_mobile: newMob }),
          restPatch(`khatabook_entries?distributor_mobile=eq.${encodeURIComponent(oldMob)}`, { distributor_mobile: newMob }),
          restPatch(`khatabook_entries?customer_mobile=eq.${encodeURIComponent(oldMob)}`, { customer_mobile: newMob }),
          restPatch(`surveys?mobile=eq.${encodeURIComponent(oldMob)}`, { mobile: newMob, name: newName }),
          restPatch(`phonebook?mobile=eq.${encodeURIComponent(oldMob)}`, { mobile: newMob, name: newName })
        ]);

        const exVault = await restGet(`retail_distributor_vault?user_mobile=eq.${encodeURIComponent(newMob)}&select=id&limit=1`);
        if (!Array.isArray(exVault) || !exVault.length) {
          await restPatch(`retail_distributor_vault?user_mobile=eq.${encodeURIComponent(oldMob)}`, {
            user_mobile: newMob,
            distributor_name: newName,
            last_synced_at: nowIso
          }).catch(() => { });
        }
        const exDiary = await restGet(`smart_diary_vault?mobile=eq.${encodeURIComponent(newMob)}&select=mobile&limit=1`);
        if (!Array.isArray(exDiary) || !exDiary.length) {
          await restPatch(`smart_diary_vault?mobile=eq.${encodeURIComponent(oldMob)}`, { mobile: newMob, updated_at: nowIso }).catch(() => { });
        }
        const oldClos = await restGet(`myteam_cycle_closings?user_mobile=eq.${encodeURIComponent(oldMob)}&select=id,cycle_key`);
        const newClos = await restGet(`myteam_cycle_closings?user_mobile=eq.${encodeURIComponent(newMob)}&select=cycle_key`);
        const closSet = new Set((Array.isArray(newClos) ? newClos : []).map(x => x.cycle_key));
        for (const oc of (Array.isArray(oldClos) ? oldClos : [])) {
          if (!closSet.has(oc.cycle_key)) {
            await restPatch(`myteam_cycle_closings?id=eq.${encodeURIComponent(oc.id)}`, { user_mobile: newMob }).catch(() => { });
          }
        }
      }

      await callRpc('fn_admin_rebuild_all_chains', { p_cycle_key: activeCycle }).catch(() => { });
      return { ok: true, via: 'rest_fallback' };
    }

    document.getElementById('btnSaveAdmIdentity')?.addEventListener('click', async () => {
      const newName = (document.getElementById('admEditIdentityName')?.value || '').trim();
      const newMob = cleanMob10(document.getElementById('admEditIdentityMobile')?.value);
      const newCid = (document.getElementById('admEditIdentityCid')?.value || '').trim().toUpperCase();
      const newSid = (document.getElementById('admEditIdentityShareId')?.value || '').trim().toUpperCase();
      if (newMob.length !== 10 || !newName) {
        return alert('कृपया सही नाम और पूरा 10-अंकीय मोबाइल नंबर दर्ज करें।');
      }
      if (newMob !== node.member_mobile && !confirm(`क्या आप वाकई "${node.member_name}" का मोबाइल नंबर ${node.member_mobile} से बदलकर ${newMob} करना चाहते हैं?\n\nनीचे की पूरी टीम, G1 स्पॉन्सर, टारगेट और प्रोफ़ाइल एक साथ अपडेट होंगे।`)) {
        return;
      }
      const btn = document.getElementById('btnSaveAdmIdentity');
      if (btn) { btn.disabled = true; btn.textContent = '⏳ पूरी टीम में अपडेट हो रहा है...'; }
      try {
        const activeCyc = cachedState?.cycleKey || cycleKey;
        let res = null;
        try {
          res = await callRpc('fn_admin_update_member_identity', {
            p_old_mobile: node.member_mobile,
            p_new_mobile: newMob,
            p_new_name: newName,
            p_new_company_id: newCid,
            p_new_share_id: newSid,
            p_admin_mobile: getAdminActorMobile(),
            p_cycle_key: activeCyc
          });
        } catch (rpcErr) {
          const msg = String(rpcErr?.message || rpcErr || '');
          if (msg.includes('42703') || msg.includes('retail_distributor_vault') || msg.includes('updated_at')) {
            res = await fallbackAdminUpdateMemberIdentity({
              oldMob: node.member_mobile,
              newMob,
              newName,
              newCid,
              newSid,
              activeCycle: activeCyc
            });
          } else {
            throw rpcErr;
          }
        }
        if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'अपडेट में त्रुटि'));
        modal.style.display = 'none';
        alert(`✅ "${newName}" (${newMob} / ${newCid || '—'}) का विवरण और पूरी टीम चेन सफलतापूर्वक अपडेट हो गई!`);
        if (admTreeFocusMob === node.member_mobile) admTreeFocusMob = newMob;
        await refreshFromCloud();
      } catch (err) {
        alert(formatRestructureSqlError(err));
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '🆔 मोबाइल व प्रोफ़ाइल विवरण पूरी टीम में अपडेट करें'; }
      }
    });

    document.getElementById('btnAdmOpenSpliceAbove')?.addEventListener('click', () => {
      const upMob = cleanMob10(node.upline_mobile);
      const childMob = cleanMob10(node.member_mobile);
      modal.style.display = 'none';
      const bodyWrap = document.getElementById('admRestructureBody');
      const pSel = document.getElementById('admInsParentSelect');
      const cSel = document.getElementById('admInsChildSelect');
      if (bodyWrap) bodyWrap.style.display = 'block';
      if (pSel && Array.from(pSel.options).some(o => o.value === upMob)) {
        pSel.value = upMob;
        pSel.dispatchEvent(new Event('change'));
      }
      if (cSel && Array.from(cSel.options).some(o => o.value === childMob)) {
        cSel.value = childMob;
      }
      updateInsertBetweenFlowPreview();
      bodyWrap?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => document.getElementById('admInsMidMobile')?.focus(), 350);
    });

    document.getElementById('btnSaveAdmReassign')?.addEventListener('click', async () => {
      const rawUp = (document.getElementById('admEditUplineMob')?.value || '').trim();
      const rawG1 = (document.getElementById('admEditG1Mob')?.value || '').trim();
      const resolvedUp = rawUp.toUpperCase() === 'ROOT' ? null : resolveAdmNodeByQuery(rawUp);
      const resolvedG1 = rawG1.toUpperCase() === 'ROOT' ? null : resolveAdmNodeByQuery(rawG1);
      const upVal = rawUp.toUpperCase() === 'ROOT' ? 'ROOT' : (resolvedUp?.member_mobile || cleanMob10(rawUp) || rawUp.toUpperCase());
      const g1Val = rawG1.toUpperCase() === 'ROOT' ? 'ROOT' : (resolvedG1?.member_mobile || cleanMob10(rawG1) || rawG1.toUpperCase());
      const payload = {
        p_member_mobile: node.member_mobile,
        p_new_upline_mobile: upVal,
        p_new_team_side: document.getElementById('admEditTeamSide')?.value || 'team_1',
        p_new_gen1_sponsor_mobile: g1Val,
        p_new_company_id: (document.getElementById('admEditNetsurfId')?.value || '').trim().toUpperCase(),
        p_cycle_key: cachedState?.cycleKey || cycleKey,
        p_allow_swap: Boolean(document.getElementById('admEditAllowSwap')?.checked)
      };
      let res;
      try {
        res = await callRpc('fn_admin_reassign_node', payload);
      } catch (err) {
        if (!payload.p_allow_swap && String(err?.message || '').includes('fn_admin_reassign_node')) {
          delete payload.p_allow_swap;
          res = await callRpc('fn_admin_reassign_node', payload);
        } else {
          return alert(formatRestructureSqlError(err));
        }
      }
      if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'त्रुटि'));
      if (String(upVal || '').toUpperCase() !== 'ROOT') {
        const targetUp = (cachedState.nodes || []).find(x => cleanMob10(x.member_mobile) === cleanMob10(upVal));
        const nextOrigin = (targetUp && targetUp.network_origin === 'other_independent') ? 'other_independent' : 'aarogyam';
        await callRpc('fn_admin_sync_subtree_origin', {
          p_root_mobile: node.member_mobile,
          p_new_origin: nextOrigin,
          p_admin_mobile: getAdminActorMobile()
        }).catch(() => { });
      }
      modal.style.display = 'none';
      alert(res.status === 'swapped' ? '🔄 दोनों सदस्यों की जगह आपस में बदल दी गई व पूरी चेन अपडेट हो गई!' : '✅ प्लेसमेंट व पूरी डाउनलाइन चेन सफलतापूर्वक अपडेट हो गई!');
      await refreshFromCloud();
    });

    const handleRemoveNode = async (mode) => {
      const confirmMsg = mode === 'promote_single'
        ? `क्या आप वाकई "${node.member_name}" को ट्री से हटाकर उनके नीचे वाले सदस्य को सीधे ऊपर जोड़ना चाहते हैं?`
        : `क्या आप वाकई "${node.member_name}" (${node.member_mobile}) को नेटवर्क ट्री से हटाना चाहते हैं? (Profile सुरक्षित रहेगी)`;
      if (!confirm(confirmMsg)) return;
      try {
        const res = await callRpc('fn_admin_remove_tree_node', {
          p_member_mobile: node.member_mobile,
          p_child_mode: mode,
          p_cycle_key: cachedState?.cycleKey || cycleKey
        });
        if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'हटाने में त्रुटि'));
        modal.style.display = 'none';
        alert('✅ सदस्य नेटवर्क ट्री से हटा दिया गया और पूरी चेन अपडेट हो गई!');
        await refreshFromCloud();
      } catch (err) {
        alert(formatRestructureSqlError(err));
      }
    };
    document.getElementById('btnAdmRemoveLeafNode')?.addEventListener('click', () => handleRemoveNode('block'));
    document.getElementById('btnAdmCollapseSingleNode')?.addEventListener('click', () => handleRemoveNode('promote_single'));

    let admModalResolveTimer = null;
    const checkAdmModalCrossTeam = () => {
      const warnEl = document.getElementById('admEditCrossTeamWarn');
      const uResEl = document.getElementById('admEditUplineResolved');
      const gResEl = document.getElementById('admEditG1Resolved');
      const rawU = (document.getElementById('admEditUplineMob')?.value || '').trim();
      const rawG = (document.getElementById('admEditG1Mob')?.value || '').trim();
      const uNode = rawU.toUpperCase() === 'ROOT' ? null : resolveAdmNodeByQuery(rawU);
      const gNode = rawG.toUpperCase() === 'ROOT' ? null : resolveAdmNodeByQuery(rawG);
      if (uResEl) {
        uResEl.innerHTML = rawU.toUpperCase() === 'ROOT'
          ? '👑 ROOT'
          : uNode
            ? `✅ ${escHtml(uNode.member_name)} (${escHtml(uNode.company_distributor_id || uNode.member_mobile)})`
            : `<span style="color:#94a3b8;">${cleanMob10(rawU).length === 10 ? '🔍 प्रोफ़ाइल खोजें...' : 'मोबाइल या Netsurf ID लिखें'}</span>`;
      }
      if (gResEl) {
        gResEl.innerHTML = rawG.toUpperCase() === 'ROOT'
          ? '👑 ROOT'
          : gNode
            ? `✅ ${escHtml(gNode.member_name)} (${escHtml(gNode.company_distributor_id || gNode.member_mobile)})`
            : `<span style="color:#94a3b8;">${cleanMob10(rawG).length === 10 ? '🔍 प्रोफ़ाइल खोजें...' : 'मोबाइल या Netsurf ID लिखें'}</span>`;
      }
      if (warnEl) {
        const uOrig = uNode ? (uNode.network_origin || 'aarogyam') : null;
        const gOrig = gNode ? (gNode.network_origin || 'aarogyam') : null;
        if (uOrig && gOrig && uOrig !== gOrig && (uOrig === 'other_independent' || gOrig === 'other_independent')) {
          warnEl.style.display = 'block';
          warnEl.innerHTML = `⚠️ <strong>क्रॉस-टीम चेतावनी:</strong> Upline (${escHtml(uOrig)}) और G1 Sponsor (${escHtml(gOrig)}) अलग-अलग टीम से हैं! कृपया एक ही टीम चुनें।`;
        } else {
          warnEl.style.display = 'none';
        }
      }
      clearTimeout(admModalResolveTimer);
      if ((!uNode && rawU.toUpperCase() !== 'ROOT' && rawU.length >= 4) || (!gNode && rawG.toUpperCase() !== 'ROOT' && rawG.length >= 4)) {
        admModalResolveTimer = setTimeout(async () => {
          if (!uNode && uResEl && rawU.toUpperCase() !== 'ROOT') {
            const ur = await resolvePersonAsync(rawU);
            if (ur && uResEl) uResEl.innerHTML = `✅ ${escHtml(ur.name)} (${escHtml(ur.cid || ur.mobile)})`;
          }
          if (!gNode && gResEl && rawG.toUpperCase() !== 'ROOT') {
            const gr = await resolvePersonAsync(rawG);
            if (gr && gResEl) gResEl.innerHTML = `✅ ${escHtml(gr.name)} (${escHtml(gr.cid || gr.mobile)})`;
          }
        }, 200);
      }
    };
    checkAdmModalCrossTeam();
    document.getElementById('admEditUplineMob')?.addEventListener('input', checkAdmModalCrossTeam);
    document.getElementById('admEditG1Mob')?.addEventListener('input', checkAdmModalCrossTeam);

    document.getElementById('btnAdmMarkSubtreeAarogyam')?.addEventListener('click', async () => {
      if (!confirm(`क्या आप वाकई "${node.member_name}" व उनकी पूरी डाउनलाइन का Origin 'aarogyam' मार्क करना चाहते हैं?`)) return;
      const r = await callRpc('fn_admin_sync_subtree_origin', {
        p_root_mobile: node.member_mobile,
        p_new_origin: 'aarogyam',
        p_admin_mobile: getAdminActorMobile()
      }).catch(e => ({ ok: false, message: e.message }));
      if (!r || r.ok === false) return alert('⚠️ ' + (r?.message || 'त्रुटि'));
      modal.style.display = 'none';
      alert(`✅ कुल ${r.updated_nodes || 1} नोड्स Aarogyam मुख्य टीम में सिंक हो गए!`);
      await refreshFromCloud();
    });

    const saveAdmTarget = async (freezeFlag) => {
      const selfTVal = Math.max(0, Number(document.getElementById('admEditSelfT')?.value || 0) || 0);
      const selfAVal = Math.max(0, Number(document.getElementById('admEditSelfA')?.value || 0) || 0);
      const consTVal = Math.max(0, Number(document.getElementById('admEditConsT')?.value || 0) || 0);
      const consAVal = Math.max(0, Number(document.getElementById('admEditConsA')?.value || 0) || 0);
      const propTVal = Math.max(0, Number(document.getElementById('admEditPropT')?.value || 0) || 0);
      const powerCfVal = Math.max(0, Number(document.getElementById('admEditPowerCf')?.value || 0) || 0);
      const rateRaw = document.getElementById('admEditTeamRate')?.value || 'auto';
      const nextRate = [3, 4, 5].includes(Number(rateRaw)) ? Number(rateRaw) : null;
      const nextPrevInc = Math.max(0, Number(document.getElementById('admEditPrevIncome')?.value || 0) || 0);

      const res = await callRpc('fn_upsert_cycle_target_and_rollup', {
        p_cycle_key: cachedState?.cycleKey || cycleKey,
        p_member_mobile: node.member_mobile,
        p_actor_mobile: getAdminActorMobile(),
        p_actor_role: 'admin',
        p_self_target: selfTVal,
        p_self_achieved: selfAVal,
        p_consumer_target: consTVal,
        p_consumer_achieved: consAVal,
        p_assigned_by_upline_target: propTVal,
        p_power_carry_forward: powerCfVal,
        p_confirm_freeze: freezeFlag
      });
      if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'त्रुटि'));

      if (nextRate !== (Number(node.team_rate_pct) || null)) {
        await callRpc('fn_set_member_team_rate', {
          p_member_mobile: node.member_mobile,
          p_actor_mobile: getAdminActorMobile(),
          p_actor_role: 'admin',
          p_team_rate_pct: nextRate
        }).catch(() => { });
      }
      if (nextPrevInc !== (Number(node.previous_total_income) || 0)) {
        await callRpc('fn_set_member_previous_income', {
          p_member_mobile: node.member_mobile,
          p_actor_mobile: getAdminActorMobile(),
          p_actor_role: 'admin',
          p_previous_income: nextPrevInc,
          p_mode: 'set'
        }).catch(() => { });
      }

      modal.style.display = 'none';
      alert(freezeFlag ? '🔒 टारगेट, अचीवमेंट व Power Business सेव व फ़्रीज़ हो गया!' : '✅ टारगेट, अचीवमेंट व आय विवरण अपडेट हो गया!');
      await refreshFromCloud();
    };
    document.getElementById('btnSaveAdmTarget')?.addEventListener('click', () => saveAdmTarget(false));
    document.getElementById('btnSaveAdmFreeze')?.addEventListener('click', () => saveAdmTarget(true));
  }

  let admTreeFocusMob = '';
  let admMemberMobTimer = null;
  let admSlotTimer = null;

  function resolveAdmNodeByQuery(query) {
    const q = String(query || '').trim();
    if (!q) return null;
    const low = q.toLowerCase();
    const digits = cleanMob10(q);
    const nodes = cachedState?.nodes || [];
    return nodes.find(n =>
      (digits.length === 10 && n.member_mobile === digits) ||
      String(n.company_distributor_id || '').toLowerCase() === low ||
      String(n.member_share_id || '').toLowerCase() === low ||
      String(n.member_name || '').toLowerCase() === low
    ) || nodes.find(n =>
      (digits.length >= 6 && (n.member_mobile || '').includes(digits)) ||
      (q.length >= 3 && String(n.member_name || '').toLowerCase().includes(low))
    ) || null;
  }

  async function lookupMemberRichByMobile(mob10) {
    const m = cleanMob10(mob10);
    if (m.length !== 10) return null;
    const localNode = (cachedState?.nodes || []).find(n => cleanMob10(n.member_mobile) === m);
    if (localNode) {
      return {
        is_in_network: true,
        mobile: localNode.member_mobile,
        name: localNode.member_name,
        company_distributor_id: localNode.company_distributor_id || '',
        share_id: localNode.member_share_id || '',
        upline_netsurf_id: localNode.upline_netsurf_id || localNode.upline_mobile,
        upline_mobile: localNode.upline_mobile,
        place: '',
        source: 'network'
      };
    }
    const headers = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY };
    const [rpcRows, profRows, survRows, pbRows] = await Promise.all([
      callRpc('fn_lookup_member_universal', { p_query: m, p_viewer_mobile: '' }).catch(() => []),
      fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${encodeURIComponent(m)},mobile.eq.91${encodeURIComponent(m)})&select=id,full_name,mobile,district,share_id&limit=1`, { headers }).then(r => r.ok ? r.json() : []).catch(() => []),
      fetch(`${SUPABASE_URL}/rest/v1/surveys?or=(mobile.eq.${encodeURIComponent(m)},mobile.eq.91${encodeURIComponent(m)})&select=name,place,netsurf_id&order=created_at.desc&limit=1`, { headers }).then(r => r.ok ? r.json() : []).catch(() => []),
      fetch(`${SUPABASE_URL}/rest/v1/phonebook?or=(mobile.eq.${encodeURIComponent(m)},mobile.eq.91${encodeURIComponent(m)})&select=name&limit=1`, { headers }).then(r => r.ok ? r.json() : []).catch(() => [])
    ]);
    const rr = Array.isArray(rpcRows) ? rpcRows[0] : null;
    const pr = Array.isArray(profRows) ? profRows[0] : null;
    const sr = Array.isArray(survRows) ? survRows[0] : null;
    const pb = Array.isArray(pbRows) ? pbRows[0] : null;
    if (!rr && !pr && !sr && !pb) return null;
    return {
      is_in_network: Boolean(rr && rr.is_in_network),
      mobile: m,
      name: (rr?.name || pr?.full_name || sr?.name || pb?.name || '').trim(),
      company_distributor_id: (rr?.company_distributor_id || sr?.netsurf_id || '').trim().toUpperCase(),
      share_id: (rr?.share_id || pr?.share_id || '').trim(),
      upline_netsurf_id: rr?.upline_netsurf_id || rr?.upline_mobile || '',
      upline_mobile: rr?.upline_mobile || '',
      place: (pr?.district || sr?.place || '').trim(),
      source: rr?.is_in_network ? 'network' : (pr ? 'profile' : (sr ? 'survey' : 'phonebook'))
    };
  }

  function renderAdmVisualTree(focusMob) {
    const mount = document.getElementById('admVisualTreeMount');
    if (!mount) return;
    const nodes = cachedState?.nodes || [];
    if (nodes.length === 0) {
      mount.innerHTML = `<div style="color:#94a3b8;font-size:0.78rem;padding:10px;background:#1e293b;border-radius:8px;text-align:center;">🔄 डेटा देखने के लिए Refresh Live Network दबाएँ।</div>`;
      return;
    }
    const target = resolveAdmNodeByQuery(focusMob) || resolveAdmNodeByQuery(getDefaultAarogyamRootMob(nodes)) || nodes[0];
    if (!target) return;
    admTreeFocusMob = target.member_mobile;
    const tMap = new Map();
    (cachedState?.targets || []).forEach(t => tMap.set(t.member_mobile, t));

    const kids = nodes.filter(n => n.upline_mobile === target.member_mobile);
    const t1 = kids.find(k => k.team_side !== 'team_2') || null;
    const t2 = kids.find(k => k.team_side === 'team_2') || null;
    const getGc = (par) => par ? {
      l: nodes.find(k => k.upline_mobile === par.member_mobile && k.team_side !== 'team_2') || null,
      r: nodes.find(k => k.upline_mobile === par.member_mobile && k.team_side === 'team_2') || null
    } : { l: null, r: null };
    const t1Gc = getGc(t1);
    const t2Gc = getGc(t2);

    const card = (n, sideLabel, parentMob, sideKey, isMini = false) => {
      if (!n) {
        return `<div class="admTreeEmptySlot" data-up="${escHtml(parentMob)}" data-side="${sideKey}"
          style="cursor:pointer;background:#0f172a;border:1.5px dashed ${sideKey === 'team_2' ? '#38bdf8' : '#f59e0b'};border-radius:8px;padding:${isMini ? '6px 3px' : '9px 5px'};text-align:center;min-width:0;overflow:hidden;box-sizing:border-box;">
          <div style="font-size:${isMini ? 'clamp(9px,2.3vw,11px)' : '0.76rem'};font-weight:800;color:${sideKey === 'team_2' ? '#38bdf8' : '#fbbf24'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">➕ ${sideLabel}</div>
          <div style="font-size:${isMini ? 'clamp(8px,2vw,10px)' : '0.66rem'};color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">जोड़ें</div>
        </div>`;
      }
    const t = tMap.get(n.member_mobile) || {};
    const totT = Number(t.watch_total_target) || Number(t.effective_total_target) || 0;
    const totA = (Number(t.self_achieved) || 0) + (Number(t.consumer_achieved) || 0) + (Number(t.team2_achieved) || 0);
    const t1AchCard = Number(t.team1_achieved) || 0;
      return `<div style="background:#1e293b;border:1.5px solid ${sideKey === 'team_2' ? '#3b82f6' : '#f59e0b'};border-radius:8px;padding:${isMini ? '5px 4px' : '7px 6px'};min-width:0;overflow:hidden;box-sizing:border-box;">
        <div style="font-size:${isMini ? 'clamp(8px,2vw,10px)' : '0.68rem'};font-weight:800;color:${sideKey === 'team_2' ? '#60a5fa' : '#fbbf24'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${sideLabel}</div>
        <div style="font-weight:800;color:#fff;font-size:${isMini ? 'clamp(9.5px,2.5vw,11.5px)' : '0.82rem'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(n.member_name)}</div>
        <div style="font-size:${isMini ? 'clamp(8px,2.1vw,10px)' : '0.70rem'};color:#93c5fd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${isMini ? escHtml(n.company_distributor_id || n.member_mobile) : `💼 ${escHtml(n.company_distributor_id)} • 📱 ${escHtml(n.member_mobile)}`}</div>
        <div style="font-size:${isMini ? 'clamp(8px,2.1vw,10px)' : '0.68rem'};color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🎯₹${totT.toLocaleString('hi-IN')}${isMini ? '' : ` 🏆W:₹${totA.toLocaleString('hi-IN')}${t1AchCard > 0 ? ` • T1:₹${t1AchCard.toLocaleString('hi-IN')}` : ''}`}</div>
        <div style="display:flex;gap:3px;margin-top:4px;">
          <button type="button" class="admTreeNodeDrill" data-mob="${escHtml(n.member_mobile)}" style="flex:1;min-width:0;background:#0284c7;color:#fff;border:none;padding:3px 4px;border-radius:5px;font-size:${isMini ? 'clamp(8px,2vw,10px)' : '0.68rem'};font-weight:800;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🔍${isMini ? '' : ' Tree'}</button>
          <button type="button" class="admTreeNodeEdit" data-mob="${escHtml(n.member_mobile)}" style="background:#2563eb;color:#fff;border:none;padding:3px 6px;border-radius:5px;font-size:${isMini ? 'clamp(8px,2vw,10px)' : '0.68rem'};font-weight:800;cursor:pointer;flex-shrink:0;">⚙️</button>
        </div>
      </div>`;
    };

    mount.innerHTML = `
      <div style="background:#0f172a;border-radius:10px;padding:8px;box-sizing:border-box;max-width:100%;overflow:hidden;">
        <div class="admTreeNodeWheel" data-mob="${escHtml(target.member_mobile)}"
          style="cursor:pointer;max-width:260px;margin:0 auto 8px auto;background:#1e293b;border:1.8px solid #22c55e;border-radius:9px;padding:7px;text-align:center;box-sizing:border-box;">
          <div style="font-size:clamp(8.5px,2.2vw,10.5px);color:#4ade80;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">👑 FOCUS NODE ${String(target.upline_mobile || '').toUpperCase() === 'ROOT' ? '(ROOT)' : `• Up: ${escHtml(target.upline_netsurf_id || target.upline_mobile)}`}</div>
          <div style="font-weight:800;color:#fff;font-size:clamp(11px,3vw,14px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(target.member_name)}</div>
          <div style="font-size:clamp(9px,2.3vw,11px);color:#93c5fd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">💼 ${escHtml(target.company_distributor_id)} • 📱 ${escHtml(target.member_mobile)}</div>
          <div style="display:flex;gap:5px;justify-content:center;margin-top:5px;">
            ${String(target.upline_mobile || '').toUpperCase() !== 'ROOT' ? `<button type="button" class="admTreeNodeDrill" data-mob="${escHtml(target.upline_mobile)}" style="background:#334155;color:#fff;border:none;padding:4px 8px;border-radius:6px;font-size:0.66rem;font-weight:800;cursor:pointer;">⬆️ Upline देखें</button>` : ''}
            <button type="button" class="admTreeNodeEdit" data-mob="${escHtml(target.member_mobile)}" style="background:#2563eb;color:#fff;border:none;padding:4px 8px;border-radius:6px;font-size:0.66rem;font-weight:800;cursor:pointer;">⚙️ Edit / Power CF</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;">
          <div style="min-width:0;">
            ${card(t1, '💪 Team 1 (Power)', target.member_mobile, 'team_1', false)}
            ${t1 ? `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;margin-top:4px;">
              ${card(t1Gc.l, '💪 T1', t1.member_mobile, 'team_1', true)}
              ${card(t1Gc.r, '⚡ T2', t1.member_mobile, 'team_2', true)}
            </div>` : ''}
          </div>
          <div style="min-width:0;">
            ${card(t2, '⚡ Team 2 (Weaker)', target.member_mobile, 'team_2', false)}
            ${t2 ? `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;margin-top:4px;">
              ${card(t2Gc.l, '💪 T1', t2.member_mobile, 'team_1', true)}
              ${card(t2Gc.r, '⚡ T2', t2.member_mobile, 'team_2', true)}
            </div>` : ''}
          </div>
        </div>
      </div>
    `;

    mount.querySelectorAll('.admTreeNodeDrill').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      renderAdmVisualTree(b.getAttribute('data-mob'));
    }));
    mount.querySelectorAll('.admTreeNodeEdit').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const n = nodes.find(x => x.member_mobile === b.getAttribute('data-mob'));
      if (n) openAdmCircularWheel(n);
    }));
    mount.querySelectorAll('.admTreeNodeWheel').forEach(b => b.addEventListener('click', () => {
      const n = nodes.find(x => x.member_mobile === b.getAttribute('data-mob'));
      if (n) openAdmCircularWheel(n);
    }));
    mount.querySelectorAll('.admTreeEmptySlot').forEach(b => b.addEventListener('click', () => {
      const upMob = b.getAttribute('data-up');
      const side = b.getAttribute('data-side');
      openAdmManualFormForSlot(upMob, side);
    }));
  }

  function openAdmManualFormForSlot(upMob, side) {
    const det = document.getElementById('admManualEntryDetails');
    if (det) det.open = true;
    const upQ = document.getElementById('admTnUplineQuery');
    const sideSel = document.getElementById('admTnTeamSide');
    if (upQ) upQ.value = upMob;
    if (sideSel) sideSel.value = side;
    refreshAdmFormResolvers();
    document.getElementById('admTnMemberMobile')?.focus();
    document.getElementById('admTeamNetworkForm')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function openAdmPathTrackerModal() {
    const modal = document.getElementById('admTnActionModal');
    const body = document.getElementById('admTnActionModalBody');
    const nodes = cachedState?.nodes || [];
    if (!modal || !body || nodes.length === 0) return;
    setAdmModalWidth(500);
    const focus = resolveAdmNodeByQuery(admTreeFocusMob) || nodes.find(n => String(n.upline_mobile || '').toUpperCase() === 'ROOT') || nodes[0];
    if (!focus) return;
    const chain = [];
    let cur = focus;
    const seen = new Set();
    while (cur && !seen.has(cur.member_mobile)) {
      seen.add(cur.member_mobile);
      chain.unshift(cur);
      if (String(cur.upline_mobile || '').toUpperCase() === 'ROOT') break;
      cur = nodes.find(x => x.member_mobile === cur.upline_mobile) || null;
    }
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:10px;">
        <strong style="font-size:0.96rem;color:#fde047;">🧭 ADMIN PATH TRACKER</strong>
        <button type="button" id="btnCloseAdmPath" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${chain.map((n, i) => `
          <button type="button" class="admPathJumpBtn" data-mob="${escHtml(n.member_mobile)}"
            style="width:100%;background:${i === chain.length - 1 ? '#2563eb' : '#1e293b'};color:#fff;border:1px solid #475569;padding:9px;border-radius:8px;font-weight:900;cursor:pointer;text-align:center;">
            <div>${escHtml(n.company_distributor_id || n.member_mobile)}</div>
            <div style="font-size:0.70rem;color:#cbd5e1;font-weight:700;">${escHtml(n.member_name)}</div>
          </button>
        `).join('')}
      </div>
    `;
    modal.style.display = 'flex';
    document.getElementById('btnCloseAdmPath')?.addEventListener('click', () => { modal.style.display = 'none'; });
    body.querySelectorAll('.admPathJumpBtn').forEach(b => b.addEventListener('click', () => {
      modal.style.display = 'none';
      renderAdmVisualTree(b.getAttribute('data-mob'));
    }));
  }

  function openAdmGenerationTreeModal(rootNode) {
    const modal = document.getElementById('admTnActionModal');
    const body = document.getElementById('admTnActionModalBody');
    const nodes = cachedState?.nodes || [];
    if (!modal || !body) return;
    setAdmModalWidth(560);
    const tMap = new Map();
    (cachedState?.targets || []).forEach(t => tMap.set(t.member_mobile, t));

    const buildGenHtml = (spMob, lvl) => {
      const list = nodes.filter(x => cleanMob10(x.gen1_sponsor_mobile) === cleanMob10(spMob));
      if (list.length === 0) return `<div style="font-size:0.76rem;color:#94a3b8;padding:8px;">इस लेवल (G${lvl}) में कोई डायरेक्ट पार्टनर नहीं है।</div>`;
      return list.map(n => {
        const tr = tMap.get(n.member_mobile) || {};
        const totT = Number(tr.effective_total_target) || 0;
        const totA = (Number(tr.self_achieved) || 0) + (Number(tr.consumer_achieved) || 0) + (Number(tr.team_achieved_sum) || 0);
        const kidsCnt = nodes.filter(k => cleanMob10(k.gen1_sponsor_mobile) === cleanMob10(n.member_mobile)).length;
        return `
          <div style="background:#1e293b;border-left:4px solid #eab308;border-radius:9px;padding:9px;margin-bottom:7px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <div>
                <span style="background:#854d0e;color:#fef08a;padding:2px 6px;border-radius:6px;font-size:0.65rem;font-weight:900;">G${lvl}</span>
                <strong style="font-size:0.86rem;color:#fff;"> ${escHtml(n.member_name)}</strong>
                <div style="font-size:0.70rem;color:#93c5fd;">💼 ${escHtml(n.company_distributor_id)} • 📱 ${escHtml(n.member_mobile)} • ${n.team_side === 'team_2' ? '⚡ T2' : '💪 T1'}</div>
              </div>
              <div style="text-align:right;font-size:0.72rem;font-weight:900;">
                <div style="color:#60a5fa;">🎯 ₹${totT.toLocaleString('hi-IN')}</div>
                <div style="color:#4ade80;">🏆 ₹${totA.toLocaleString('hi-IN')}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;margin-top:6px;">
              ${kidsCnt > 0 ? `<button type="button" class="admGenToggleBtn" data-mob="${escHtml(n.member_mobile)}" data-lvl="${lvl + 1}" style="background:#eab308;color:#0f172a;border:none;padding:4px 8px;border-radius:6px;font-size:0.70rem;font-weight:900;cursor:pointer;">🌱 G${lvl + 1} (${kidsCnt})</button>` : ''}
              <button type="button" class="admGenTreeJumpBtn" data-mob="${escHtml(n.member_mobile)}" style="background:#2563eb;color:#fff;border:none;padding:4px 8px;border-radius:6px;font-size:0.70rem;font-weight:900;cursor:pointer;">🌲 Binary Tree</button>
            </div>
            <div class="admGenSubMount" style="display:none;margin-top:7px;padding-left:10px;"></div>
          </div>
        `;
      }).join('');
    };

    const bindGenHandlers = (container) => {
      container.querySelectorAll('.admGenToggleBtn').forEach(b => {
        b.addEventListener('click', () => {
          const box = b.parentElement?.nextElementSibling;
          if (!box) return;
          if (box.style.display === 'block') { box.style.display = 'none'; return; }
          box.innerHTML = buildGenHtml(b.getAttribute('data-mob'), Number(b.getAttribute('data-lvl')) || 2);
          box.style.display = 'block';
          bindGenHandlers(box);
        });
      });
      container.querySelectorAll('.admGenTreeJumpBtn').forEach(b => {
        b.addEventListener('click', () => {
          modal.style.display = 'none';
          renderAdmVisualTree(b.getAttribute('data-mob'));
        });
      });
    };

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:10px;">
        <div>
          <strong style="color:#fde047;font-size:0.96rem;">🌱 True Generation Tree: ${escHtml(rootNode.member_name)}</strong>
          <div style="font-size:0.70rem;color:#94a3b8;">डायरेक्ट G1 ➔ G2 ➔ G3 (Sponsor चेन आधारित)</div>
        </div>
        <button type="button" id="btnCloseAdmGen" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
      </div>
      <div id="admGenListRoot">${buildGenHtml(rootNode.member_mobile, 1)}</div>
    `;
    modal.style.display = 'flex';
    document.getElementById('btnCloseAdmGen')?.addEventListener('click', () => { modal.style.display = 'none'; });
    bindGenHandlers(body);
  }

  function openAdmCircularWheel(node) {
    const modal = document.getElementById('admTnActionModal');
    const body = document.getElementById('admTnActionModalBody');
    if (!modal || !body) return;
    setAdmModalWidth(520);
    const nodes = cachedState?.nodes || [];
    const tMap = new Map();
    (cachedState?.targets || []).forEach(t => tMap.set(t.member_mobile, t));
    const tr = tMap.get(node.member_mobile) || {};
    const kids = nodes.filter(k => k.upline_mobile === node.member_mobile);
    const hasT1 = kids.some(k => k.team_side !== 'team_2');
    const hasT2 = kids.some(k => k.team_side === 'team_2');

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:10px;">
        <div>
          <strong style="color:#38bdf8;font-size:1.0rem;">${escHtml(node.member_name)} (${escHtml(node.company_distributor_id)})</strong>
          <div style="font-size:0.72rem;color:#94a3b8;">📱 ${escHtml(node.member_mobile)} • ⚡ Power CF: ₹${(Number(tr.power_carry_forward) || 0).toLocaleString('hi-IN')}</div>
        </div>
        <button type="button" id="btnCloseAdmWheel" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
        <button type="button" id="admWheelAddBtn" style="background:#dc2626;color:#fff;border:none;padding:12px 8px;border-radius:14px;font-weight:900;font-size:0.82rem;cursor:pointer;">🔴 Add New E-tailer</button>
        <button type="button" id="admWheelGenBtn" style="background:#eab308;color:#0f172a;border:none;padding:12px 8px;border-radius:14px;font-weight:900;font-size:0.82rem;cursor:pointer;">🟡 Generation Tree</button>
        <button type="button" id="admWheelPowerBtn" style="background:#d97706;color:#fff;border:none;padding:12px 8px;border-radius:14px;font-weight:900;font-size:0.82rem;cursor:pointer;">🟠 Target / Power CF</button>
        <button type="button" id="admWheelTreeBtn" style="background:#2563eb;color:#fff;border:none;padding:12px 8px;border-radius:14px;font-weight:900;font-size:0.82rem;cursor:pointer;">🔍 Binary Tree खोलें</button>
        <button type="button" id="admWheelPathBtn" style="background:#7c3aed;color:#fff;border:none;padding:11px 8px;border-radius:14px;font-weight:900;font-size:0.80rem;cursor:pointer;">🧭 Path Tracker</button>
        <a href="https://wa.me/91${escHtml(node.member_mobile)}" target="_blank" style="background:#16a34a;color:#fff;text-decoration:none;padding:11px 8px;border-radius:14px;font-weight:900;font-size:0.80rem;text-align:center;display:block;">💬 WhatsApp करें</a>
      </div>
      <div id="admWheelSlotNotice"></div>
    `;
    modal.style.display = 'flex';
    document.getElementById('btnCloseAdmWheel')?.addEventListener('click', () => { modal.style.display = 'none'; });
    document.getElementById('admWheelPowerBtn')?.addEventListener('click', () => openAdminEditModal(node, tr));
    document.getElementById('admWheelTreeBtn')?.addEventListener('click', () => { modal.style.display = 'none'; renderAdmVisualTree(node.member_mobile); });
    document.getElementById('admWheelGenBtn')?.addEventListener('click', () => openAdmGenerationTreeModal(node));
    document.getElementById('admWheelPathBtn')?.addEventListener('click', () => { admTreeFocusMob = node.member_mobile; openAdmPathTrackerModal(); });
    document.getElementById('admWheelAddBtn')?.addEventListener('click', () => {
      if (!hasT1 || !hasT2) {
        modal.style.display = 'none';
        const autoSide = !hasT1 ? 'team_1' : 'team_2';
        openAdmManualFormForSlot(node.member_mobile, autoSide);
        return;
      }
      const notice = document.getElementById('admWheelSlotNotice');
      if (notice) {
        notice.innerHTML = `
          <div style="background:#450a0a;border:1.5px solid #ef4444;border-radius:10px;padding:10px;font-size:0.78rem;color:#fecaca;">
            <strong>🔒 Team 1 व Team 2 दोनों सीधे स्लॉट भरे हैं!</strong> नीचे चुनकर सबसे निचले खाली छोर पर जोड़ें:
            <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
              <button type="button" id="admSlotJumpT1" style="flex:1;background:#16a34a;color:#fff;border:none;padding:8px;border-radius:7px;font-weight:900;cursor:pointer;">💪 Team 1 Bottom ➔</button>
              <button type="button" id="admSlotJumpT2" style="flex:1;background:#0284c7;color:#fff;border:none;padding:8px;border-radius:7px;font-weight:900;cursor:pointer;">⚡ Team 2 Bottom ➔</button>
            </div>
          </div>
        `;
        const jumpBottom = async (sKey) => {
          const r = await callRpc('fn_find_bottom_binary_slot', { p_upline_mobile: node.member_mobile, p_team_side: sKey });
          modal.style.display = 'none';
          openAdmManualFormForSlot(r?.slot_upline_mobile || node.member_mobile, sKey);
        };
        document.getElementById('admSlotJumpT1')?.addEventListener('click', () => jumpBottom('team_1'));
        document.getElementById('admSlotJumpT2')?.addEventListener('click', () => jumpBottom('team_2'));
      }
    });
  }

  async function resolvePersonAsync(queryStr) {
    const local = resolveAdmNodeByQuery(queryStr);
    if (local) {
      return {
        mobile: local.member_mobile,
        name: local.member_name,
        cid: local.company_distributor_id || '',
        share_id: local.member_share_id || '',
        network_origin: local.network_origin || 'aarogyam'
      };
    }
    const q = String(queryStr || '').trim();
    if (q.length < 2) return null;
    try {
      const rows = await callRpc('fn_lookup_member_universal', { p_query: q, p_viewer_mobile: '' });
      if (Array.isArray(rows) && rows[0]) {
        return {
          mobile: cleanMob10(rows[0].mobile),
          name: rows[0].name || rows[0].mobile,
          cid: rows[0].company_distributor_id || '',
          share_id: rows[0].share_id || '',
          network_origin: rows[0].network_origin || 'aarogyam'
        };
      }
    } catch (_) { }
    return null;
  }

  async function refreshAdmFormResolvers() {
    const mode = document.getElementById('admTnOriginMode')?.value || 'aarogyam';
    const upVal = document.getElementById('admTnUplineQuery')?.value || '';
    const g1Val = document.getElementById('admTnIntroducerQuery')?.value || '';
    const side = document.getElementById('admTnTeamSide')?.value || 'team_1';
    const upEl = document.getElementById('admTnUplineResolved');
    const g1El = document.getElementById('admTnIntroducerResolved');
    const prevEl = document.getElementById('admTnSlotPreview');
    const alertEl = document.getElementById('admTnCrossTeamAlert');

    if (mode === 'other_independent') {
      if (upEl) upEl.innerHTML = `<span style="color:#c084fc;">🛡️ स्वतंत्र ROOT (किसी Aarogyam Upline से लिंक नहीं होगा)</span>`;
      if (g1El) g1El.innerHTML = `<span style="color:#c084fc;">🛡️ स्वतंत्र ROOT</span>`;
      if (prevEl) prevEl.style.display = 'none';
      if (alertEl) alertEl.style.display = 'none';
      return;
    }

    const upRes = await resolvePersonAsync(upVal);
    if (upEl) {
      upEl.innerHTML = upRes
        ? `✅ <strong>${escHtml(upRes.name)}</strong> (${escHtml(upRes.cid || upRes.mobile)} • ${upRes.network_origin === 'other_independent' ? '🛡️ Independent' : '🌟 Aarogyam'})`
        : `<span style="color:#f87171;">⚠️ मान्य Upline मोबाइल या Netsurf ID लिखें</span>`;
    }
    const g1Res = await resolvePersonAsync(g1Val);
    if (g1El) {
      g1El.innerHTML = g1Res
        ? `✅ <strong>${escHtml(g1Res.name)}</strong> (${escHtml(g1Res.cid || g1Res.mobile)} • ${g1Res.network_origin === 'other_independent' ? '🛡️ Independent' : '🌟 Aarogyam'})`
        : `<span style="color:#f87171;">⚠️ मान्य Introducer मोबाइल या Netsurf ID लिखें</span>`;
    }

    if (alertEl) {
      if (upRes && g1Res && upRes.network_origin !== g1Res.network_origin && (upRes.network_origin === 'other_independent' || g1Res.network_origin === 'other_independent')) {
        alertEl.style.display = 'block';
        alertEl.innerHTML = `🚨 <strong>क्रॉस-टीम अलर्ट:</strong> Upline (${escHtml(upRes.name)}: ${escHtml(upRes.network_origin)}) और Introducer/G1 (${escHtml(g1Res.name)}: ${escHtml(g1Res.network_origin)}) अलग-अलग टीम के हैं! दोनों को एक ही टीम में चुनें।`;
      } else {
        alertEl.style.display = 'none';
      }
    }

    clearTimeout(admSlotTimer);
    if (prevEl && upRes && upRes.mobile.length === 10) {
      admSlotTimer = setTimeout(async () => {
        try {
          const slot = await callRpc('fn_find_bottom_binary_slot', { p_upline_mobile: upRes.mobile, p_team_side: side });
          if (slot && slot.ok) {
            const sideLbl = side === 'team_2' ? '⚡ Team 2 (Weaker)' : '💪 Team 1 (Power)';
            prevEl.style.display = 'block';
            prevEl.innerHTML = slot.is_direct_free
              ? `✅ <strong>${escHtml(slot.slot_upline_name)} (${escHtml(slot.slot_upline_cid || slot.slot_upline_mobile)})</strong> के <strong>${sideLbl}</strong> में सीधे जुड़ेगा।`
              : `🎯 <strong>ऑटो सबसे नीचे छोर पर जुड़ेगा:</strong> ${escHtml(upRes.name)} के ${sideLbl} में सबसे नीचे <strong>${escHtml(slot.slot_upline_name)} (${escHtml(slot.slot_upline_cid || slot.slot_upline_mobile)})</strong> के नीचे!`;
          }
        } catch (_) { }
      }, 180);
    } else if (prevEl) {
      prevEl.style.display = 'none';
    }
  }

  function openAdminWelcomeModal(info) {
    const modal = document.getElementById('admTnActionModal');
    const body = document.getElementById('admTnActionModalBody');
    if (!modal || !body) return;
    setAdmModalWidth(520);
    const legLabel = info.teamSide === 'team_2' ? 'Team 2 (Weaker / Working)' : 'Team 1 (Power)';
    const cleanM = cleanMob10(info.memberMobile);
    const cleanC = String(info.memberCid || '').trim().toUpperCase();
    const treeUrl = (cleanM.length === 10 && cleanC)
      ? `https://aarogyamindia.online/pages/myteam-dairy.html?go=${encodeURIComponent(cleanC)}.${cleanM.slice(-4)}`
      : `https://aarogyamindia.online/pages/myteam-dairy.html?share_id=${encodeURIComponent(info.shareCode || 'AI000004')}`;
    const waMsg = `🙏 *नमस्ते ${info.memberName} जी!*\n\n🎉 *आरोग्यम इंडिया* में आपकी टीम ID सफलतापूर्वक जुड़ गई है!\n\n📋 *आपका नेटवर्क विवरण:*\n• 💼 *Netsurf ID:* ${info.memberCid}\n• 🆔 *Share ID:* ${info.memberShareId || '-'}\n• 👆 *Upline:* ${info.uplineName} (${info.uplineCid}) — ${legLabel}\n• 🤝 *Introducer (G1):* ${info.introducerName} (${info.introducerCid})\n\n🚀 *काम शुरू करने के लिए:*\nअपना लाइव बिज़नेस रिपोर्ट देखने और अपनी टीम में नए साथियों को जोड़ने के लिए नीचे लिंक पर क्लिक करके सीधे अपना *Binary Tree* खोलें:\n👉 ${treeUrl}`;

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:10px;">
        <strong style="font-size:1.02rem;color:#4ade80;">🎉 ID जुड़ गई! WhatsApp स्वागत संदेश भेजें</strong>
        <button type="button" id="btnCloseWelcomeModal" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
      </div>
      <div style="font-size:0.78rem;color:#cbd5e1;margin-bottom:8px;">
        <strong>${escHtml(info.memberName)}</strong> (${escHtml(info.memberCid)}) • Upline: <strong>${escHtml(info.uplineCid)}</strong> • G1: <strong>${escHtml(info.introducerCid)}</strong>
      </div>
      <textarea id="admWelcomeWaTextarea" rows="8" style="width:100%;background:#1e293b;border:1px solid #475569;color:#f8fafc;padding:8px;border-radius:8px;font-size:0.78rem;box-sizing:border-box;margin-bottom:10px;">${escHtml(waMsg)}</textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a id="btnSendAdmWelcomeWa" href="https://wa.me/91${escHtml(info.memberMobile)}?text=${encodeURIComponent(waMsg)}" target="_blank"
          style="flex:1;background:#16a34a;color:#fff;text-decoration:none;text-align:center;padding:10px;border-radius:8px;font-weight:900;font-size:0.86rem;">📲 WhatsApp पर भेजें</a>
        <button type="button" id="btnCopyAdmWelcomeWa" style="background:#2563eb;color:#fff;border:none;padding:10px 14px;border-radius:8px;font-weight:900;cursor:pointer;">📋 कॉपी</button>
      </div>
    `;
    modal.style.display = 'flex';
    document.getElementById('btnCloseWelcomeModal')?.addEventListener('click', () => { modal.style.display = 'none'; });
    document.getElementById('admWelcomeWaTextarea')?.addEventListener('input', (e) => {
      const a = document.getElementById('btnSendAdmWelcomeWa');
      if (a) a.href = `https://wa.me/91${info.memberMobile}?text=${encodeURIComponent(e.target.value)}`;
    });
    document.getElementById('btnCopyAdmWelcomeWa')?.addEventListener('click', () => {
      const t = document.getElementById('admWelcomeWaTextarea')?.value || waMsg;
      navigator.clipboard?.writeText(t).then(() => alert('✅ स्वागत संदेश कॉपी हो गया!'));
    });
  }

  // Mobile-First Auto-Lookup on Member Mobile (+91 / 0 / spaces normalized cleanly)
  document.getElementById('admTnMemberMobile')?.addEventListener('input', (e) => {
    clearTimeout(admMemberMobTimer);
    const raw = String(e.target.value || '');
    const digitsOnly = raw.replace(/\D/g, '');
    const mob = cleanMob10(raw);
    if (digitsOnly.length >= 11 && mob.length === 10 && raw !== mob) {
      e.target.value = mob;
    }
    const badge = document.getElementById('admTnMobileStatusBadge');
    if (mob.length < 10) {
      if (badge) badge.innerHTML = digitsOnly.length > 0 ? `<span style="color:#94a3b8;">📱 ${digitsOnly.length}/10 अंक (${10 - Math.min(10, digitsOnly.length)} और लिखें)</span>` : '';
      return;
    }
    admMemberMobTimer = setTimeout(async () => {
      if (badge) badge.innerHTML = `<span style="color:#93c5fd;">🔍 प्रोफ़ाइल, डायरी व नेटवर्क जाँचा जा रहा है...</span>`;
      try {
        const r = await lookupMemberRichByMobile(mob);
        if (r && r.is_in_network) {
          if (badge) badge.innerHTML = `<span style="color:#f87171;">🔒 पहले से नेटवर्क में: ${escHtml(r.name)} (${escHtml(r.company_distributor_id)}) • Upline: ${escHtml(r.upline_netsurf_id || r.upline_mobile)}</span> <button type="button" id="btnMobFoundTree" style="background:#0284c7;color:#fff;border:none;padding:2px 7px;border-radius:5px;font-size:0.68rem;cursor:pointer;">🌳 Tree देखें</button>`;
          document.getElementById('btnMobFoundTree')?.addEventListener('click', () => renderAdmVisualTree(r.mobile));
        } else if (r) {
          const nInp = document.getElementById('admTnMemberName');
          const cInp = document.getElementById('admTnMemberNetsurfId');
          const pInp = document.getElementById('admTnMemberPlace');
          if (nInp && r.name) nInp.value = r.name;
          if (cInp && r.company_distributor_id) cInp.value = r.company_distributor_id;
          if (pInp && r.place) pInp.value = r.place;
          const srcTxt = r.source === 'profile' ? 'प्रोफ़ाइल' : (r.source === 'survey' ? 'सर्वे डायरी' : 'फ़ोनबुक');
          if (badge) badge.innerHTML = `<span style="color:#4ade80;">✅ ${srcTxt} ऑटो-डिटेक्ट: <strong>${escHtml(r.name || mob)}</strong>${r.share_id ? ` (Share: ${escHtml(r.share_id)})` : ''}${r.place ? ` • 📍 ${escHtml(r.place)}` : ''}</span>`;
        } else {
          if (badge) badge.innerHTML = `<span style="color:#38bdf8;">✨ नया नंबर — नाम व Netsurf ID भरकर जोड़ें।</span>`;
        }
      } catch (_) {
        if (badge) badge.textContent = '';
      }
    }, 180);
  });

  document.getElementById('admTnUplineQuery')?.addEventListener('input', () => { refreshAdmFormResolvers(); });
  document.getElementById('admTnIntroducerQuery')?.addEventListener('input', () => { refreshAdmFormResolvers(); });
  document.getElementById('admTnTeamSide')?.addEventListener('change', () => { refreshAdmFormResolvers(); });
  document.getElementById('btnAdmTreeSearchGo')?.addEventListener('click', () => {
    const sg = document.getElementById('admTreeSearchSuggest');
    if (sg) sg.style.display = 'none';
    renderAdmVisualTree(document.getElementById('admTreeSearchInput')?.value || '');
  });
  document.getElementById('admTreeSearchInput')?.addEventListener('input', (e) => {
    const sg = document.getElementById('admTreeSearchSuggest');
    if (!sg) return;
    const raw = (e.target.value || '').trim();
    const q = raw.toLowerCase();
    const qDig = cleanMob10(raw);
    if (q.length < 2 && qDig.length < 4) {
      sg.style.display = 'none';
      sg.innerHTML = '';
      return;
    }
    const matches = (cachedState?.nodes || []).filter(n =>
      (n.member_name || '').toLowerCase().includes(q) ||
      (n.member_mobile || '').includes(q) ||
      (qDig.length >= 4 && (n.member_mobile || '').includes(qDig)) ||
      (n.company_distributor_id || '').toLowerCase().includes(q) ||
      (n.member_share_id || '').toLowerCase().includes(q)
    ).slice(0, 8);
    if (matches.length === 0) {
      sg.style.display = 'block';
      sg.innerHTML = `<div style="padding:8px 10px;font-size:0.75rem;color:#94a3b8;">कोई सदस्य नहीं मिला</div>`;
      return;
    }
    sg.style.display = 'block';
    sg.innerHTML = matches.map(m => `
      <button type="button" class="admTreeSuggestItem" data-mob="${escHtml(m.member_mobile)}"
        style="width:100%;text-align:left;background:transparent;border:none;border-bottom:1px solid #1e293b;padding:8px 10px;color:#fff;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.78rem;">
        <span><strong>${escHtml(m.member_name)}</strong> <span style="color:#93c5fd;">(${escHtml(m.company_distributor_id || '-')})</span></span>
        <span style="color:#38bdf8;font-size:0.72rem;">📱 ${escHtml(m.member_mobile)}</span>
      </button>
    `).join('');
    sg.querySelectorAll('.admTreeSuggestItem').forEach(btn => {
      btn.addEventListener('click', () => {
        const mob = btn.getAttribute('data-mob');
        const inp = document.getElementById('admTreeSearchInput');
        if (inp) inp.value = mob;
        sg.style.display = 'none';
        renderAdmVisualTree(mob);
      });
    });
  });
  document.getElementById('admTreeSearchInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const sg = document.getElementById('admTreeSearchSuggest');
      if (sg) sg.style.display = 'none';
      renderAdmVisualTree(e.target.value || '');
    }
  });

  document.getElementById('admTnOriginMode')?.addEventListener('change', () => {
    const allN = cachedState?.nodes || [];
    const activeIndepRoot = activeTeamWorkspace === 'aarogyam' ? null : (allN.find(r => r.member_mobile === activeTeamWorkspace) || null);
    syncAdmEntryFormWithWorkspace(activeIndepRoot);
    refreshAdmFormResolvers();
  });

  // Admin Team Entry Submit
  document.getElementById('admTeamNetworkForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const originMode = document.getElementById('admTnOriginMode')?.value || 'aarogyam';
    const declaredInfo = (document.getElementById('admTnDeclaredUplineInfo')?.value || '').trim();
    const name = (document.getElementById('admTnMemberName')?.value || '').trim();
    const mobile = cleanMob10(document.getElementById('admTnMemberMobile')?.value || '');
    const memberCid = (document.getElementById('admTnMemberNetsurfId')?.value || '').trim().toUpperCase();
    const place = (document.getElementById('admTnMemberPlace')?.value || '').trim();
    const upQuery = (document.getElementById('admTnUplineQuery')?.value || '').trim();
    const g1Query = (document.getElementById('admTnIntroducerQuery')?.value || upQuery).trim();
    const side = document.getElementById('admTnTeamSide')?.value || 'team_1';
    const cat = document.getElementById('admTnTeamCategory')?.value || 'normal';
    const initT = Number(document.getElementById('admTnInitTarget')?.value || 0) || 0;

    if (!name || mobile.length !== 10 || !memberCid) {
      return alert('कृपया नाम, 10-अंकीय मोबाइल और Netsurf ID भरें।');
    }

    const isIndepRoot = (originMode === 'other_independent');
    let upInfo = null;
    let g1Info = null;
    if (!isIndepRoot) {
      upInfo = await resolvePersonAsync(upQuery);
      if (!upInfo || upInfo.mobile.length !== 10) {
        return alert('कृपया मान्य Upline मोबाइल या Netsurf ID डालें।');
      }
      g1Info = (await resolvePersonAsync(g1Query)) || upInfo;
      if (upInfo.network_origin !== g1Info.network_origin && (upInfo.network_origin === 'other_independent' || g1Info.network_origin === 'other_independent')) {
        return alert(`⚠️ क्रॉस-टीम अवरोध: Upline (${upInfo.network_origin}) और Introducer/G1 (${g1Info.network_origin}) अलग-अलग टीम के हैं! दोनों को एक ही टीम में चुनें।`);
      }
    }
    const finalOrigin = isIndepRoot
      ? 'other_independent'
      : (upInfo.network_origin === 'other_independent' ? 'other_independent' : (originMode === 'neutral_auto' ? 'neutral_auto' : 'aarogyam'));

    const btn = document.getElementById('btnAdmTnSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ सेव हो रहा है...'; }
    try {
      const prof = await ensureAdminProfileForMember({ name, mobile, place, sponsorMobile: isIndepRoot ? mobile : g1Info.mobile });
      const res = await callRpc('fn_register_team_node', {
        p_member_mobile: mobile,
        p_member_name: prof?.full_name || name,
        p_upline_mobile: isIndepRoot ? 'ROOT' : upInfo.mobile,
        p_company_id: memberCid,
        p_upline_netsurf_id: isIndepRoot ? 'ROOT' : (upInfo.cid || upInfo.mobile),
        p_gen1_sponsor_mobile: isIndepRoot ? 'ROOT' : g1Info.mobile,
        p_gen1_sponsor_netsurf_id: isIndepRoot ? 'ROOT' : (g1Info.cid || g1Info.mobile),
        p_team_side: side,
        p_team_category: cat,
        p_is_cabinet: cat === 'cabinet',
        p_is_generation: true,
        p_node_status: 'joined',
        p_placed_by_mobile: getAdminActorMobile(),
        p_member_profile_id: prof?.id || null,
        p_member_share_id: prof?.share_id || '',
        p_auto_spillover: !isIndepRoot,
        p_network_origin: finalOrigin,
        p_declared_upline_info: declaredInfo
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
      if (isIndepRoot) {
        activeTeamWorkspace = mobile;
      } else {
        document.getElementById('admTnUplineQuery').value = upInfo.mobile;
        document.getElementById('admTnIntroducerQuery').value = g1Info.mobile;
      }
      const badge = document.getElementById('admTnMobileStatusBadge');
      if (badge) badge.textContent = '';
      await refreshFromCloud();
      renderAdmVisualTree(isIndepRoot ? mobile : (res.placed_under_mobile || upInfo.mobile));
      openAdminWelcomeModal({
        memberName: prof?.full_name || name,
        memberMobile: mobile,
        memberCid,
        memberShareId: prof?.share_id || '',
        shareCode: prof?.share_id || g1Info?.share_id || 'AI000004',
        uplineName: isIndepRoot ? 'स्वतंत्र ROOT' : (res.placed_under_name || upInfo.name),
        uplineCid: isIndepRoot ? 'INDEPENDENT' : (res.placed_under_cid || upInfo.cid || res.placed_under_mobile || upInfo.mobile),
        introducerName: isIndepRoot ? 'स्वयं ROOT' : g1Info.name,
        introducerCid: isIndepRoot ? 'ROOT' : (g1Info.cid || g1Info.mobile),
        teamSide: side
      });
    } catch (err) {
      alert('⚠️ त्रुटि: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🚀 नेटवर्क में जोड़ें + WhatsApp स्वागत भेजें'; }
    }
  });

  // Admin True 4-Sheet Multi-Sheet Excel Export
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
      const s1Rows = [['Name', 'Mobile', 'Share ID', 'Netsurf ID', 'Origin', 'Upline Mobile', 'G1 Sponsor', 'Team Leg', 'Category', 'Cabinet', 'Self Target', 'Retail Target', 'Proposed Target', 'Team 1 Target', 'Team 2 Real Target', 'Watch Total Target', 'Self Achieved', 'Retail Achieved', 'Team 1 Achieved', 'Team 2 Achieved', 'Working Achieved', 'Frozen']];
      const s2Rows = [['Name', 'Mobile', 'Netsurf ID', 'Rate %', 'Power CF (₹)', 'Team 1 Achieved', 'Total Power', 'Team 2 Working', 'Matched Pair', 'Remaining Power CF', 'G1 Business Ach', 'Gross Income', '2% TDS', '12% Admin', 'Net Cycle Payout', 'Weekly Retail Income (Separate)', 'Total Cumulative Income', 'Cycle Status']];
      const s3Rows = [['Name', 'Mobile', 'Share ID', 'Netsurf ID', 'Team Origin', 'Declared Upline Info', 'Upline Mobile', 'G1 Sponsor', 'Profile Linked', 'Created At']];

      cachedState.nodes.forEach(n => {
        const t = tMap.get(n.member_mobile) || {};
        const p = calcAdmCyclePayout(t, n);
        const selfA = Number(t.self_achieved) || 0;
        const consA = Number(t.consumer_achieved) || 0;
        const t1A = Number(t.team1_achieved) || 0;
        const t2A = Number(t.team2_achieved) || 0;
        const workA = selfA + consA + t2A;
        s1Rows.push([
          n.member_name, n.member_mobile, n.member_share_id || '', n.company_distributor_id || '',
          n.network_origin || 'aarogyam', n.upline_mobile, n.gen1_sponsor_mobile, n.team_side, n.team_category,
          n.is_cabinet ? 'YES' : 'NO',
          Number(t.self_target) || 0, Number(t.consumer_target) || 0, Number(t.assigned_by_upline_target) || 0,
          Number(t.team1_target) || 0, Number(t.team2_target) || 0,
          Number(t.watch_total_target) || Number(t.effective_total_target) || 0,
          selfA, consA, t1A, t2A, workA, t.is_frozen ? 'FROZEN' : 'OPEN'
        ]);
        s2Rows.push([
          n.member_name, n.member_mobile, n.company_distributor_id || '',
          `${p.teamPct}% (${p.rateIsManual ? 'Set' : 'Auto'})`,
          p.prevCF, p.pwrNew, p.totPwr, p.wrk, p.matched, p.remCF,
          p.g1Ach, p.gross, p.tdsAmt, p.adminChargeAmt, p.payout,
          p.retailIncome, p.totalOfficialIncome, p.isClosed ? 'CLOSED' : 'LIVE'
        ]);
        s3Rows.push([
          n.member_name, n.member_mobile, n.member_share_id || '', n.company_distributor_id || '',
          n.network_origin || 'aarogyam', n.declared_upline_info || '',
          n.upline_mobile, n.gen1_sponsor_mobile, n.member_share_id ? 'YES' : 'NO',
          n.created_at ? new Date(n.created_at).toLocaleString('hi-IN') : ''
        ]);
      });

      const cycAgg = new Map();
      (cachedState.closedRows || []).forEach(cr => {
        const k = cr.cycle_key || 'Unknown';
        if (!cycAgg.has(k)) cycAgg.set(k, { cycle_key: k, members: 0, paidMembers: 0, matched: 0, netPayout: 0, remCf: 0 });
        const acc = cycAgg.get(k);
        acc.members++;
        const net = Number(cr.closed_net_payout) || 0;
        if (net > 0) acc.paidMembers++;
        acc.matched += Number(cr.closed_matched_amount) || 0;
        acc.netPayout += net;
        acc.remCf += Number(cr.closed_remaining_power_cf) || 0;
      });
      const s4Rows = [['Cycle Key', 'Closed Members', 'Paid Members', 'Total Matched', 'Total Net Payout', 'Total Remaining Power CF']];
      Array.from(cycAgg.values()).sort((a, b) => String(b.cycle_key).localeCompare(String(a.cycle_key))).forEach(c => {
        s4Rows.push([c.cycle_key, c.members, c.paidMembers, c.matched, c.netPayout, c.remCf]);
      });

      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(s1Rows), '1_Target_vs_Achievement');
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(s2Rows), '2_Amount_Payout_Retail');
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(s3Rows), '3_New_CrossTeam_Audit');
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(s4Rows), '4_Closed_Cycles_History');
      window.XLSX.writeFile(wb, `Aarogyam_Admin_Full_Report_${cachedState.cycleKey || cycleKey}.xlsx`);
    } catch (_) {
      alert('Excel लाइब्रेरी लोड नहीं हो सकी। इंटरनेट जांचें।');
    }
  });

  // Restructure Handlers (Toggle, Existing Fill, Insert Between & Chain Rebuild)
  document.getElementById('admRestructureToggleBar')?.addEventListener('click', () => {
    const body = document.getElementById('admRestructureBody');
    if (body) body.style.display = body.style.display === 'none' ? 'block' : 'none';
  });

  document.getElementById('admInsExistingMiddleSelect')?.addEventListener('change', (e) => {
    const mob = e.target.value;
    const found = (cachedState?.nodes || []).find(n => n.member_mobile === mob);
    const hint = document.getElementById('admInsMidLookupHint');
    if (found) {
      document.getElementById('admInsMidName').value = found.member_name || '';
      document.getElementById('admInsMidMobile').value = found.member_mobile || '';
      document.getElementById('admInsMidCid').value = found.company_distributor_id || '';
      if (hint) hint.textContent = `🌳 ट्री सदस्य चुना गया: ${found.member_name} (नीचे मौजूद टीम के नीचे सेट होगा)`;
    } else {
      document.getElementById('admInsMidName').value = '';
      document.getElementById('admInsMidMobile').value = '';
      document.getElementById('admInsMidCid').value = '';
      if (hint) hint.textContent = '';
    }
    updateInsertBetweenFlowPreview();
  });

  ['admInsMidName', 'admInsMidCid', 'admInsChildLegSelect'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateInsertBetweenFlowPreview);
    document.getElementById(id)?.addEventListener('change', updateInsertBetweenFlowPreview);
  });

  let admInsMidTimer = null;
  document.getElementById('admInsMidMobile')?.addEventListener('input', (e) => {
    clearTimeout(admInsMidTimer);
    const raw = String(e.target.value || '');
    const digitsOnly = raw.replace(/\D/g, '');
    const mob = cleanMob10(raw);
    if (digitsOnly.length >= 11 && mob.length === 10 && raw !== mob) {
      e.target.value = mob;
    }
    updateInsertBetweenFlowPreview();
    const hint = document.getElementById('admInsMidLookupHint');
    if (mob.length !== 10) {
      if (hint) hint.textContent = digitsOnly.length > 0 ? `📱 ${digitsOnly.length}/10 अंक` : '';
      return;
    }
    admInsMidTimer = setTimeout(async () => {
      const r = await lookupMemberRichByMobile(mob).catch(() => null);
      if (r && r.is_in_network) {
        document.getElementById('admInsMidName').value = r.name || '';
        if (r.company_distributor_id) document.getElementById('admInsMidCid').value = r.company_distributor_id;
        if (hint) hint.innerHTML = `<span style="color:#fbbf24;">🌳 पहले से ट्री में जुड़ा: <strong>${escHtml(r.name)}</strong> (${escHtml(r.company_distributor_id || mob)})</span>`;
        updateInsertBetweenFlowPreview();
        return;
      }
      if (r) {
        if (r.name) document.getElementById('admInsMidName').value = r.name;
        if (r.company_distributor_id) document.getElementById('admInsMidCid').value = r.company_distributor_id;
        if (hint) hint.innerHTML = `<span style="color:#4ade80;">✅ ऑटो-डिटेक्ट प्रोफ़ाइल: <strong>${escHtml(r.name || mob)}</strong></span>`;
        updateInsertBetweenFlowPreview();
        return;
      }
      if (hint) hint.innerHTML = `<span style="color:#93c5fd;">🆕 नया सदस्य — सेव करते समय Profile स्वतः बन जाएगी।</span>`;
    }, 200);
  });

  document.getElementById('admInsertBetweenForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pMob = cleanMob10(document.getElementById('admInsParentSelect')?.value);
    const cMob = cleanMob10(document.getElementById('admInsChildSelect')?.value);
    const mName = (document.getElementById('admInsMidName')?.value || '').trim();
    const mMob = cleanMob10(document.getElementById('admInsMidMobile')?.value);
    const mCid = (document.getElementById('admInsMidCid')?.value || '').trim().toUpperCase();
    const cSide = document.getElementById('admInsChildLegSelect')?.value || 'team_1';
    const updG1 = Boolean(document.getElementById('admInsUpdateG1')?.checked);

    if (pMob.length !== 10 || cMob.length !== 10 || mMob.length !== 10 || !mName || !mCid) {
      return alert('कृपया Parent, Child और Middle ID के नाम, 10-अंकीय मोबाइल और Netsurf ID भरें।');
    }
    const btn = document.getElementById('btnAdmInsertBetween');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ ट्री अपडेट हो रहा है...'; }
    try {
      const existsInTree = (cachedState?.nodes || []).some(n => n.member_mobile === mMob);
      const prof = existsInTree ? null : await ensureAdminProfileForMember({ name: mName, mobile: mMob, place: '', sponsorMobile: pMob });
      const res = await callRpc('fn_admin_insert_between_node', {
        p_parent_mobile: pMob,
        p_existing_child_mobile: cMob,
        p_middle_mobile: mMob,
        p_middle_name: prof?.full_name || mName,
        p_middle_company_id: mCid,
        p_middle_profile_id: prof?.id || null,
        p_middle_share_id: prof?.share_id || '',
        p_child_under_middle_side: cSide,
        p_update_child_g1_to_middle: updG1,
        p_actor_mobile: getAdminActorMobile(),
        p_cycle_key: (document.getElementById('admTnCycleInput')?.value || cycleKey).trim()
      });
      if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'बीच में ID जोड़ने में समस्या।'));
      e.target.reset();
      alert(`✅ ${mName} (${mCid}) को ${pMob} और ${cMob} के बीच सफलतापूर्वक सेट कर दिया गया!`);
      await refreshFromCloud();
    } catch (err) {
      alert(formatRestructureSqlError(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🪜 बीच में ID सेट करें (Cascade Re-Link)'; }
    }
  });

  function getAdmMemberRateInfo(node) {
    const n = node || {};
    const prevInc = Math.max(0, Number(n.previous_total_income) || 0);
    const closedSum = Math.max(0, Number(cachedState?.closedByMob?.[n.member_mobile]) || 0);
    // Strict Rule: Weekly Sat-Fri Retail income is NEVER added into Total Income
    const effIncome = prevInc + closedSum;
    const autoRate = effIncome > 50000 ? 5 : (effIncome > 25000 ? 4 : 3);
    const saved = Number(n.team_rate_pct);
    const hasSaved = [3, 4, 5].includes(saved);
    return {
      savedRate: hasSaved ? saved : null,
      autoRate,
      effectiveRate: hasSaved ? saved : autoRate,
      effectiveTotalIncome: effIncome,
      isManual: hasSaved
    };
  }

  function getAdmRetailSlab(amt) {
    const a = Math.max(0, Number(amt) || 0);
    if (a <= 0) return { amt: 0, pct: 0, income: 0 };
    const pct = a <= 2000 ? 5 : a <= 4000 ? 10 : a <= 8000 ? 12 : 15;
    return { amt: a, pct, income: Math.round((a * pct) / 100) };
  }

  function calcAdmCyclePayout(t, node) {
    const prevCF = Math.max(0, Number(t.power_carry_forward) || 0);
    const pwrNew = Math.max(0, Number(t.team1_achieved) || 0);
    const totPwr = prevCF + pwrNew;
    const wrk = Math.max(0, Number(t.team2_achieved) || 0);
    const matched = Math.min(totPwr, wrk);
    const remCF = Math.max(0, totPwr - wrk);
    const g1Ach = Math.max(0, Number(t.gen1_business_achieved) || 0);
    const gPct = g1Ach >= 160000 ? 8 : g1Ach >= 120000 ? 7 : g1Ach >= 80000 ? 6 : g1Ach >= 40000 ? 5 : g1Ach >= 20000 ? 4 : g1Ach >= 10000 ? 3 : 0;
    const rInfo = getAdmMemberRateInfo(node);
    const tRate = rInfo.effectiveRate;
    const gross = Math.round((g1Ach * gPct) / 100) + Math.round((matched * (tRate * 2)) / 100);
    const tdsAmt = Math.round(gross * 0.02);
    const adminChargeAmt = Math.round(gross * 0.12);
    const estNet = Math.round(gross * 0.86);
    const officialNet = t.is_closed ? (Number(t.closed_net_payout) || estNet) : estNet;
    const retailSlab = getAdmRetailSlab(t.consumer_achieved);
    return {
      prevCF, pwrNew, totPwr, wrk, matched, remCF, g1Ach, gross, tdsAmt, adminChargeAmt,
      teamPct: tRate, savedRate: rInfo.savedRate, autoRate: rInfo.autoRate, rateIsManual: rInfo.isManual,
      prevIncome: Math.max(0, Number(node?.previous_total_income) || 0),
      totalOfficialIncome: rInfo.effectiveTotalIncome + (t.is_closed && !(Number(cachedState?.closedByMob?.[node?.member_mobile]) > 0) ? officialNet : 0),
      retailAmt: retailSlab.amt, retailPct: retailSlab.pct, retailIncome: retailSlab.income,
      payout: officialNet, isClosed: Boolean(t.is_closed)
    };
  }

  function openAdmClosingPayoutModal(cycleOverride) {
    const modal = document.getElementById('admTnActionModal');
    const body = document.getElementById('admTnActionModalBody');
    if (!modal || !body || !cachedState) return;
    setAdmModalWidth(860);
    const nodes = cachedState.nodes || [];
    const tMap = new Map();
    (cachedState.targets || []).forEach(t => tMap.set(t.member_mobile, t));

    const PAYOUT_DISCLAIMER_TEXT = 'ℹ️ नोट: साइकिल ग्रॉस आय पर 2% TDS + 12% Admin Charge (कुल 14%) कटौती के बाद यह शुद्ध आय बनती है (नियम अनुसार थोड़ा बहुत +/− संभव है)। क्लोज़िंग के लगभग 7 दिन बाद NEFT द्वारा बैंक खाते में भेजी जाएगी। साप्ताहिक Retail स्लैब आय कुल आय में नहीं जुड़ती।';
    let filterTeam = 'all';
    let searchQ = '';

    const cycLbl = cycleOverride || cachedState.cycleKey || cycleKey;
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:10px;">
        <div>
          <strong style="color:#4ade80;font-size:0.98rem;">🏆 साइकिल क्लोज़िंग इनकम, एडमिन सुधार व बधाई सूची (${escHtml(cycLbl)})</strong>
          <div id="admPayoutMetaSummary" style="font-size:0.72rem;color:#cbd5e1;">लोड हो रहा है...</div>
        </div>
        <button type="button" id="btnCloseAdmPayoutModal" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
      </div>

      <div style="background:#14532d;border:1px solid #22c55e;border-radius:8px;padding:8px 10px;font-size:0.72rem;color:#dcfce7;font-weight:700;margin-bottom:9px;line-height:1.45;">
        ${PAYOUT_DISCLAIMER_TEXT}
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        <input type="text" id="admPayoutSearchInp" autocomplete="off" value="${escHtml(searchQ)}" placeholder="🔍 नाम / मोबाइल (+91 या 10 अंक) / Netsurf ID..."
          style="flex:1;min-width:150px;background:#1e293b;border:1px solid #475569;color:#fff;padding:6px 9px;border-radius:7px;font-size:0.78rem;">
        <select id="admPayoutFilterSel" style="background:#1e293b;border:1px solid #475569;color:#fff;padding:6px 9px;border-radius:7px;font-size:0.78rem;font-weight:800;">
          <option value="all" ${filterTeam === 'all' ? 'selected' : ''}>🌟 मुख्य Aarogyam पात्र</option>
          <option value="all_nodes" ${filterTeam === 'all_nodes' ? 'selected' : ''}>👥 सभी नेटवर्क सदस्य (${nodes.length})</option>
          <option value="other_independent" ${filterTeam === 'other_independent' ? 'selected' : ''}>🛡️ Other Team / Independent</option>
          <option value="paid_only" ${filterTeam === 'paid_only' ? 'selected' : ''}>💰 केवल साइकिल पेआउट &gt; 0</option>
          <option value="retail_only" ${filterTeam === 'retail_only' ? 'selected' : ''}>🛍️ केवल Retail स्लैब वाले</option>
          <option value="team_1" ${filterTeam === 'team_1' ? 'selected' : ''}>💪 Team 1 (Power)</option>
          <option value="team_2" ${filterTeam === 'team_2' ? 'selected' : ''}>⚡ Team 2 (Working)</option>
        </select>
      </div>

      <div id="admPayoutRowsWrap" style="max-height:56vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;"></div>
    `;
    modal.style.display = 'flex';

    const renderPayoutBody = () => {
      const curNodes = cachedState.nodes || [];
      const curTMap = new Map();
      (cachedState.targets || []).forEach(t => curTMap.set(t.member_mobile, t));
      const wsScopedNodes = activeTeamWorkspace === 'aarogyam'
        ? curNodes.filter(n => n.network_origin !== 'other_independent')
        : curNodes.filter(n =>
            n.network_origin === 'other_independent' && (
              n.member_mobile === activeTeamWorkspace ||
              n.upline_mobile === activeTeamWorkspace ||
              n.gen1_sponsor_mobile === activeTeamWorkspace ||
              (Array.isArray(n.upline_chain) && n.upline_chain.some(c => cleanMob10(c && c.mobile) === cleanMob10(activeTeamWorkspace)))
            )
          );
      const payoutPool = (filterTeam === 'other_independent' && activeTeamWorkspace === 'aarogyam')
        ? curNodes.filter(n => n.network_origin === 'other_independent')
        : wsScopedNodes;
      const q = searchQ.trim().toLowerCase();
      const qDig = cleanMob10(searchQ);
      const rows = payoutPool.map(n => {
        const t = curTMap.get(n.member_mobile) || {};
        const p = calcAdmCyclePayout(t, n);
        return { node: n, target: t, payoutInfo: p };
      }).filter(item => {
        const p = item.payoutInfo;
        const orig = item.node.network_origin || 'aarogyam';
        const hasBiz = p.payout > 0 || p.wrk > 0 || p.g1Ach > 0 || p.totPwr > 0 || p.retailAmt > 0;
        if (filterTeam === 'other_independent') {
          if (orig !== 'other_independent') return false;
        } else {
          // Strict Isolation: Keep Other Team out of main Aarogyam income list unless explicitly filtered or searched
          if (!q && filterTeam !== 'all_nodes' && orig === 'other_independent') return false;
          if (filterTeam !== 'all_nodes' && !hasBiz) return false;
          if (filterTeam === 'team_1' && item.node.team_side !== 'team_1') return false;
          if (filterTeam === 'team_2' && item.node.team_side !== 'team_2') return false;
          if (filterTeam === 'paid_only' && p.payout <= 0) return false;
          if (filterTeam === 'retail_only' && p.retailAmt <= 0) return false;
        }
        if (q) {
          const hit = (item.node.member_name || '').toLowerCase().includes(q)
            || (item.node.company_distributor_id || '').toLowerCase().includes(q)
            || (item.node.member_mobile || '').includes(q)
            || (qDig.length >= 4 && (item.node.member_mobile || '').includes(qDig));
          if (!hit) return false;
        }
        return true;
      }).sort((a, b) => (b.payoutInfo.payout - a.payoutInfo.payout) || (b.payoutInfo.wrk - a.payoutInfo.wrk) || (b.payoutInfo.retailIncome - a.payoutInfo.retailIncome));

      const totSum = rows.reduce((s, x) => s + x.payoutInfo.payout, 0);
      const metaEl = document.getElementById('admPayoutMetaSummary');
      if (metaEl) metaEl.innerHTML = `दिखाए जा रहे: <strong>${rows.length}</strong> सदस्य • कुल साइकिल पेआउट: <strong style="color:#fde047;">₹${totSum.toLocaleString('hi-IN')}</strong>`;

      const listWrap = document.getElementById('admPayoutRowsWrap');
      if (!listWrap) return;
      listWrap.innerHTML = rows.length === 0 ? `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:0.80rem;">इस फ़िल्टर में कोई सदस्य नहीं मिला। Power/आय जोड़ने के लिए "👥 सभी नेटवर्क सदस्य" चुनें।</div>` : rows.map(item => {
            const n = item.node;
            const p = item.payoutInfo;
            const mob = cleanMob10(n.member_mobile);
            const retailWa = p.retailIncome > 0
              ? `\n• 🛍️ साप्ताहिक Retail आय (₹${p.retailAmt.toLocaleString('hi-IN')} पर ${p.retailPct}% स्लैब): *₹${p.retailIncome.toLocaleString('hi-IN')}* *(अलग साप्ताहिक — कुल आय में नहीं जुड़ती)*`
              : '';
            const dedWa = p.payout > 0
              ? `\n• 🧾 ग्रॉस ₹${p.gross.toLocaleString('hi-IN')} में से 2% TDS (₹${p.tdsAmt.toLocaleString('hi-IN')}) + 12% Admin Charge (₹${p.adminChargeAmt.toLocaleString('hi-IN')}) कटौती बाद *शुद्ध आय: ₹${p.payout.toLocaleString('hi-IN')}*`
              : `\n• 💰 साइकिल पेआउट: *₹0* (Team 1/2 मैचिंग शेष)`;
            const waMsg = `🎉 *हार्दिक बधाई हो ${n.member_name} जी!*\n\n💼 *Netsurf ID:* ${n.company_distributor_id || mob}\n📅 *साइकिल:* ${cycLbl} ${p.isClosed ? '(✅ क्लोज़िंग पूर्ण)' : '(⏳ चालू/अनुमानित आय)'}\n• 🤝 पेयर मैचिंग (${p.teamPct}%): ₹${p.matched.toLocaleString('hi-IN')}\n• 🌱 G1 बिज़नेस: ₹${p.g1Ach.toLocaleString('hi-IN')}\n• ⚡ बाकी Power CF: ₹${p.remCF.toLocaleString('hi-IN')}${dedWa}${retailWa}\n• 🏦 *कुल संचयी आय (क्लाउड):* *₹${p.totalOfficialIncome.toLocaleString('hi-IN')}*\n\n${PAYOUT_DISCLAIMER_TEXT}\n\nशानदार प्रदर्शन के लिए बहुत-बहुत शुभकामनाएँ! 💪\n— *Aarogyam India Admin Team*`;
            return `
              <div style="background:#1e293b;border:1px solid #334155;border-left:4px solid #22c55e;border-radius:9px;padding:10px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
                  <div>
                    <strong style="font-size:0.86rem;color:#fff;">${escHtml(n.member_name)} <span style="color:#38bdf8;font-size:0.74rem;">(${escHtml(n.company_distributor_id || mob)})</span></strong>
                    <div style="font-size:0.71rem;color:#cbd5e1;margin-top:2px;">📱 ${escHtml(mob)} • ${n.team_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'} • 📊 टीम स्लैब: <strong>${p.teamPct}%</strong> (${p.rateIsManual ? 'सेट' : 'ऑटो'}) • ${p.isClosed ? '✅ Closed' : '⏳ Live Est.'}</div>
                    <div style="font-size:0.70rem;color:#94a3b8;margin-top:2px;">Power: ₹${p.totPwr.toLocaleString('hi-IN')} (CF ₹${p.prevCF.toLocaleString('hi-IN')}) • Working: ₹${p.wrk.toLocaleString('hi-IN')} • Match: ₹${p.matched.toLocaleString('hi-IN')} • G1: ₹${p.g1Ach.toLocaleString('hi-IN')}</div>
                    <div style="font-size:0.70rem;color:#86efac;margin-top:2px;">🏦 कुल संचयी आय: <strong>₹${p.totalOfficialIncome.toLocaleString('hi-IN')}</strong> (पिछली ₹${p.prevIncome.toLocaleString('hi-IN')}) ${p.payout > 0 ? `• 2% TDS: ₹${p.tdsAmt.toLocaleString('hi-IN')} • 12% Admin: ₹${p.adminChargeAmt.toLocaleString('hi-IN')}` : ''}</div>
                    ${p.retailIncome > 0 ? `<div style="font-size:0.70rem;color:#fde047;margin-top:2px;">🛍️ Retail ₹${p.retailAmt.toLocaleString('hi-IN')} (${p.retailPct}% स्लैब) ➔ ₹${p.retailIncome.toLocaleString('hi-IN')} (साप्ताहिक अलग • कुल में नहीं जुड़ती)</div>` : ''}
                  </div>
                  <div style="text-align:right;">
                    <div style="font-size:0.65rem;color:#cbd5e1;">${p.isClosed ? 'पक्का साइकिल पेआउट' : 'चालू अनुमानित आय'}</div>
                    <div style="font-size:1.05rem;font-weight:900;color:#4ade80;">💰 ₹${p.payout.toLocaleString('hi-IN')}</div>
                    <a href="https://wa.me/91${escHtml(mob)}?text=${encodeURIComponent(waMsg)}" target="_blank"
                      style="display:inline-block;margin-top:4px;background:#16a34a;color:#fff;text-decoration:none;padding:4px 9px;border-radius:6px;font-size:0.72rem;font-weight:900;">🎉 बधाई भेजें (WA)</a>
                  </div>
                </div>

                <!-- Inline Admin Quick Actions: Team Turnover %, Add Prev Income, Add Power (especially if Power=0 & Working>0) -->
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;margin-top:8px;padding-top:8px;border-top:1px dashed #334155;">
                  <div style="display:flex;gap:4px;align-items:center;">
                    <select id="admIncRateSel_${mob}" style="flex:1;min-width:0;background:#0f172a;color:#fff;border:1px solid #6366f1;border-radius:6px;padding:4px 6px;font-size:0.72rem;font-weight:800;">
                      <option value="auto" ${!p.rateIsManual ? 'selected' : ''}>🤖 ऑटो (${p.autoRate}%)</option>
                      <option value="3" ${p.savedRate === 3 ? 'selected' : ''}>3%</option>
                      <option value="4" ${p.savedRate === 4 ? 'selected' : ''}>4%</option>
                      <option value="5" ${p.savedRate === 5 ? 'selected' : ''}>5%</option>
                    </select>
                    <button type="button" data-adm-act="rate" data-mob="${mob}" style="background:#4f46e5;color:#fff;border:none;border-radius:6px;padding:5px 8px;font-size:0.71rem;font-weight:900;cursor:pointer;">% सेट</button>
                  </div>
                  <div style="display:flex;gap:4px;align-items:center;">
                    <input type="number" min="0" step="100" id="admIncPrevAdd_${mob}" placeholder="+पिछली आय ₹"
                      style="flex:1;min-width:0;background:#0f172a;color:#86efac;border:1px solid #10b981;border-radius:6px;padding:4px 6px;font-size:0.72rem;font-weight:800;">
                    <button type="button" data-adm-act="add_prev" data-mob="${mob}" style="background:#059669;color:#fff;border:none;border-radius:6px;padding:5px 8px;font-size:0.71rem;font-weight:900;cursor:pointer;">+आय</button>
                  </div>
                  <div style="display:flex;gap:4px;align-items:center;">
                    <input type="number" min="0" step="500" id="admIncPwrAdd_${mob}" placeholder="+Power ₹ (${p.totPwr === 0 && p.wrk > 0 ? 'मिलाएँ!' : 'जोड़ें'})"
                      style="flex:1;min-width:0;background:#0f172a;color:#fde047;border:1px solid #f59e0b;border-radius:6px;padding:4px 6px;font-size:0.72rem;font-weight:800;">
                    <button type="button" data-adm-act="add_pwr" data-mob="${mob}" data-curcf="${p.prevCF}" style="background:#d97706;color:#fff;border:none;border-radius:6px;padding:5px 8px;font-size:0.71rem;font-weight:900;cursor:pointer;">+Power</button>
                  </div>
                </div>
              </div>
            `;
          }).join('');

      listWrap.querySelectorAll('button[data-adm-act]')?.forEach(btn => {
        btn.addEventListener('click', async () => {
          const act = btn.getAttribute('data-adm-act');
          const mob = btn.getAttribute('data-mob');
          if (!mob) return;
          btn.disabled = true;
          try {
            if (act === 'rate') {
              const selVal = document.getElementById('admIncRateSel_' + mob)?.value || 'auto';
              const cleanPct = [3, 4, 5].includes(Number(selVal)) ? Number(selVal) : null;
              const r = await callRpc('fn_set_member_team_rate', {
                p_member_mobile: mob,
                p_actor_mobile: getAdminActorMobile(),
                p_actor_role: 'admin',
                p_team_rate_pct: cleanPct
              });
              if (!r || r.ok === false) return alert('⚠️ ' + (r?.message || 'रेट सेव त्रुटि'));
              const nodeHit = (cachedState.nodes || []).find(x => cleanMob10(x.member_mobile) === mob);
              if (nodeHit) nodeHit.team_rate_pct = cleanPct;
            } else if (act === 'add_prev') {
              const addAmt = Math.max(0, Number(document.getElementById('admIncPrevAdd_' + mob)?.value || 0) || 0);
              if (addAmt <= 0) return alert('जोड़ने वाली आय की राशि लिखें।');
              const r = await callRpc('fn_set_member_previous_income', {
                p_member_mobile: mob,
                p_actor_mobile: getAdminActorMobile(),
                p_actor_role: 'admin',
                p_previous_income: addAmt,
                p_mode: 'add'
              });
              if (!r || r.ok === false) return alert('⚠️ ' + (r?.message || 'आय जोड़ने में त्रुटि'));
              const nodeHit = (cachedState.nodes || []).find(x => cleanMob10(x.member_mobile) === mob);
              if (nodeHit) nodeHit.previous_total_income = Number(r.previous_total_income) || ((Number(nodeHit.previous_total_income) || 0) + addAmt);
            } else if (act === 'add_pwr') {
              const addAmt = Math.max(0, Number(document.getElementById('admIncPwrAdd_' + mob)?.value || 0) || 0);
              if (addAmt <= 0) return alert('जोड़ने वाला Power बिज़नेस लिखें।');
              const curCf = Math.max(0, Number(btn.getAttribute('data-curcf') || 0) || 0);
              const nextCf = curCf + addAmt;
              const r = await callRpc('fn_upsert_cycle_target_and_rollup', {
                p_cycle_key: cycLbl,
                p_member_mobile: mob,
                p_actor_mobile: getAdminActorMobile(),
                p_actor_role: 'admin',
                p_power_carry_forward: nextCf
              });
              if (!r || r.ok === false) return alert('⚠️ ' + (r?.message || 'Power जोड़ने में त्रुटि'));
              let tHit = (cachedState.targets || []).find(x => cleanMob10(x.member_mobile) === mob);
              if (!tHit) {
                tHit = { member_mobile: mob, cycle_key: cycLbl };
                cachedState.targets.push(tHit);
              }
              tHit.power_carry_forward = nextCf;
            }
            localStorage.setItem(ADMIN_TN_CACHE_KEY, JSON.stringify(cachedState));
            renderDirectory();
            renderPayoutBody();
          } catch (err) {
            alert('⚠️ त्रुटि: ' + (err.message || err));
          } finally {
            btn.disabled = false;
          }
        });
      });
    };

    document.getElementById('btnCloseAdmPayoutModal')?.addEventListener('click', () => { modal.style.display = 'none'; });
    document.getElementById('admPayoutSearchInp')?.addEventListener('input', (e) => { searchQ = e.target.value || ''; renderPayoutBody(); });
    document.getElementById('admPayoutFilterSel')?.addEventListener('change', (e) => { filterTeam = e.target.value || 'all'; renderPayoutBody(); });
    renderPayoutBody();
  }

  document.getElementById('btnAdmTnPayoutList')?.addEventListener('click', () => openAdmClosingPayoutModal());

  document.getElementById('btnAdmTnCloseCycle')?.addEventListener('click', async () => {
    const curCyc = (document.getElementById('admTnCycleInput')?.value || cycleKey).trim();
    const m = curCyc.match(/^(\d{4})-(\d{2})-(C1|C2)$/i);
    const nextCycDefault = m
      ? (m[3].toUpperCase() === 'C1' ? `${m[1]}-${m[2]}-C2` : `${Number(m[2]) === 12 ? Number(m[1]) + 1 : m[1]}-${String(Number(m[2]) === 12 ? 1 : Number(m[2]) + 1).padStart(2, '0')}-C1`)
      : '';
    const nextCyc = prompt(`साइकिल ${curCyc} की आधिकारिक क्लोज़िंग चलाई जा रही है।\n(प्रत्येक सदस्य का कमीशन उनके स्वयं/Admin सेट % या कुल आय स्लैब [3%/4%/5%] से ऑटो लागू होगा — कोई % पूछने की आवश्यकता नहीं!)\nबचा हुआ Power Carry-Forward किस अगले साइकिल कोड में भेजना है?`, nextCycDefault);
    if (nextCyc === null) return;
    const btn = document.getElementById('btnAdmTnCloseCycle');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ क्लोज़िंग हो रही है...'; }
    try {
      const nextTrimmed = nextCyc.trim();
      const res = await callRpc('fn_admin_close_cycle', {
        p_cycle_key: curCyc,
        p_next_cycle_key: nextTrimmed,
        p_admin_mobile: getAdminActorMobile(),
        p_team_pct: null
      });
      if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'क्लोज़िंग त्रुटि'));

      // Immediately advance active cycle in UI + localStorage + site_configs cache
      if (nextTrimmed) {
        cycleKey = nextTrimmed;
        const cycInp = document.getElementById('admTnCycleInput');
        if (cycInp) cycInp.value = nextTrimmed;
        try {
          const admCfg = JSON.parse(localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG') || '{}');
          admCfg.active_cycle_key = nextTrimmed;
          localStorage.setItem('AI_ADMIN_SMART_ETAILER_CONFIG', JSON.stringify(admCfg));
        } catch (_) { }
        try {
          const rmKeys = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('AI_TN_SNAP_')) rmKeys.push(k);
          }
          rmKeys.forEach(k => localStorage.removeItem(k));
        } catch (_) { }
      }

      alert(
        `🏁 साइकिल ${curCyc} क्लोज़िंग पूर्ण!\n`
        + `• कुल ${res.closed_count ?? 0} सदस्यों का हिसाब क्लोज़ हुआ\n`
        + `• कुल मैचिंग (Power − Working): ₹${(Number(res.total_matched_amount) || 0).toLocaleString('hi-IN')}\n`
        + `• बचा हुआ Power CF (माइनस के बाद): ₹${(Number(res.total_remaining_power_cf) || 0).toLocaleString('hi-IN')}\n`
        + `• कुल साइकिल पेआउट: ₹${(Number(res.total_payout_distributed) || 0).toLocaleString('hi-IN')}\n`
        + `• नया साइकिल (${nextTrimmed || curCyc}) सक्रिय — सभी के Achievement ₹0 हो गए हैं व टारगेट अनफ़्रीज़ ट्रांसफर हो गए!`
      );
      await refreshFromCloud();
      openAdmClosingPayoutModal(curCyc);
    } catch (err) {
      alert(formatRestructureSqlError(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🏁 साइकिल क्लोज़िंग करें'; }
    }
  });

  document.getElementById('btnAdmTnRebuildChains')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnAdmTnRebuildChains');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ रीबिल्ड...'; }
    try {
      const res = await callRpc('fn_admin_rebuild_all_chains', {
        p_cycle_key: (document.getElementById('admTnCycleInput')?.value || cycleKey).trim()
      });
      alert(`✅ कुल ${res?.rebuilt_nodes ?? 0} नेटवर्क नोड्स की पूरी चेन व रोलअप रीबिल्ड हो गए!`);
      await refreshFromCloud();
    } catch (err) {
      alert(formatRestructureSqlError(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔧 Repair Chains'; }
    }
  });

  document.getElementById('admQuickPowerUserSelect')?.addEventListener('change', (e) => {
    const mob = e.target.value;
    const t = (cachedState?.targets || []).find(x => x.member_mobile === mob);
    const n = (cachedState?.nodes || []).find(x => x.member_mobile === mob);
    const inp = document.getElementById('admQuickPowerAmtInput');
    const prevIncInp = document.getElementById('admQuickPrevIncomeInput');
    const rateSel = document.getElementById('admQuickTeamRateSelect');
    if (inp) inp.value = Number(t?.power_carry_forward) || 0;
    if (prevIncInp) prevIncInp.value = Number(n?.previous_total_income) || 0;
    if (rateSel) {
      const sr = Number(n?.team_rate_pct);
      rateSel.value = [3, 4, 5].includes(sr) ? String(sr) : 'auto';
    }
  });

  document.getElementById('btnAdmQuickPowerSave')?.addEventListener('click', async () => {
    const mob = document.getElementById('admQuickPowerUserSelect')?.value;
    const amt = Math.max(0, Number(document.getElementById('admQuickPowerAmtInput')?.value || 0) || 0);
    const prevIncAmt = Math.max(0, Number(document.getElementById('admQuickPrevIncomeInput')?.value || 0) || 0);
    const rateValRaw = document.getElementById('admQuickTeamRateSelect')?.value || 'auto';
    const rateVal = [3, 4, 5].includes(Number(rateValRaw)) ? Number(rateValRaw) : null;
    if (!mob) return alert('कृपया पहले यूज़र चुनें।');
    const btn = document.getElementById('btnAdmQuickPowerSave');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ सेव हो रहा है...'; }
    try {
      const [res, incRes, rateRes] = await Promise.all([
        callRpc('fn_upsert_cycle_target_and_rollup', {
          p_cycle_key: (document.getElementById('admTnCycleInput')?.value || cycleKey).trim(),
          p_member_mobile: mob,
          p_actor_mobile: getAdminActorMobile(),
          p_actor_role: 'admin',
          p_power_carry_forward: amt
        }),
        callRpc('fn_set_member_previous_income', {
          p_member_mobile: mob,
          p_actor_mobile: getAdminActorMobile(),
          p_actor_role: 'admin',
          p_previous_income: prevIncAmt
        }),
        callRpc('fn_set_member_team_rate', {
          p_member_mobile: mob,
          p_actor_mobile: getAdminActorMobile(),
          p_actor_role: 'admin',
          p_team_rate_pct: rateVal
        }).catch(() => ({ ok: false, fallback: true }))
      ]);
      if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'Power सेव नहीं हो सका।'));
      if (incRes && incRes.ok === false) return alert('⚠️ Power सेव हुआ, पर पिछली आय त्रुटि: ' + (incRes.message || ''));
      const rateMsg = (rateRes && rateRes.ok)
        ? (rateVal ? ` • टीम कमीशन: ${rateVal}% (स्थायी)` : ' • टीम कमीशन: ऑटो (आय अनुसार)')
        : ' (कमीशन % हेतु Supabase में Migration 29 SQL चलाएँ)';
      alert(`✅ Power Business ₹${amt.toLocaleString('hi-IN')} व पिछली कुल आय ₹${prevIncAmt.toLocaleString('hi-IN')}${rateMsg} सेव हो गई!`);
      await refreshFromCloud();
    } catch (err) {
      alert('⚠️ त्रुटि: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '💾 Power, आय व % सेट करें'; }
    }
  });

  document.getElementById('btnAdmQuickPrevAdd')?.addEventListener('click', async () => {
    const mob = document.getElementById('admQuickPowerUserSelect')?.value;
    const addAmt = Math.max(0, Number(document.getElementById('admQuickPrevIncomeInput')?.value || 0) || 0);
    if (!mob) return alert('कृपया पहले यूज़र चुनें।');
    if (addAmt <= 0) return alert('कृपया जोड़ने वाली आय की राशि लिखें।');
    const btn = document.getElementById('btnAdmQuickPrevAdd');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ जुड़ रहा है...'; }
    try {
      const res = await callRpc('fn_set_member_previous_income', {
        p_member_mobile: mob,
        p_actor_mobile: getAdminActorMobile(),
        p_actor_role: 'admin',
        p_previous_income: addAmt,
        p_mode: 'add'
      });
      if (!res || res.ok === false) return alert('⚠️ ' + (res?.message || 'आय जोड़ने में त्रुटि'));
      alert(`✅ ₹${addAmt.toLocaleString('hi-IN')} जुड़ गया! इस यूज़र की नई कुल पिछली आय (क्लाउड): ₹${(Number(res.previous_total_income) || 0).toLocaleString('hi-IN')}`);
      await refreshFromCloud();
    } catch (err) {
      alert('⚠️ त्रुटि: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '➕ आय में जोड़ें'; }
    }
  });

  document.getElementById('admTeamWorkspaceSelect')?.addEventListener('change', (e) => {
    activeTeamWorkspace = e.target.value || 'aarogyam';
    const allN = cachedState?.nodes || [];
    admTreeFocusMob = activeTeamWorkspace === 'aarogyam'
      ? getDefaultAarogyamRootMob(allN)
      : activeTeamWorkspace;
    renderDirectory();
  });

  document.getElementById('admQuickPowerSearch')?.addEventListener('input', (e) => {
    const raw = (e.target.value || '').trim();
    const q = raw.toLowerCase();
    const qDig = cleanMob10(raw);
    const sel = document.getElementById('admQuickPowerUserSelect');
    if (!sel || !q) return;
    const hit = (cachedState?.nodes || []).find(n =>
      (qDig.length >= 4 && (n.member_mobile || '').includes(qDig)) ||
      (n.member_name || '').toLowerCase().includes(q) ||
      (n.company_distributor_id || '').toLowerCase().includes(q)
    );
    if (hit && Array.from(sel.options).some(o => o.value === hit.member_mobile)) {
      sel.value = hit.member_mobile;
      sel.dispatchEvent(new Event('change'));
    }
  });

  document.getElementById('btnAdmPathTrackerOpen')?.addEventListener('click', openAdmPathTrackerModal);
  document.getElementById('btnAdmTnRefresh')?.addEventListener('click', refreshFromCloud);
  document.getElementById('admTnDirSearch')?.addEventListener('input', () => {
    if (typeof window._admDrawDirTableOnly === 'function') window._admDrawDirTableOnly();
    else renderDirectory();
  });
  document.getElementById('admTnDirFilter')?.addEventListener('change', () => {
    if (typeof window._admDrawDirTableOnly === 'function') window._admDrawDirTableOnly();
    else renderDirectory();
  });
  renderDirectory();
  const cacheAgeMs = cachedState?.fetchedAt ? (Date.now() - new Date(cachedState.fetchedAt).getTime()) : Infinity;
  if (!cachedState || !Array.isArray(cachedState.nodes) || cachedState.nodes.length === 0 || cachedState.cycleKey !== cycleKey || cacheAgeMs > 120000) {
    refreshFromCloud();
  }
}
