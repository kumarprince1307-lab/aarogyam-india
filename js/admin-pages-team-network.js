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
            <button type="button" id="btnAdmTnRebuildChains" style="background:#7c3aed;color:#fff;border:none;padding:9px 14px;border-radius:8px;font-weight:900;cursor:pointer;">🔧 Repair Chains</button>
            <button type="button" id="btnAdmTnExportExcel" style="background:#f59e0b;color:#000;border:none;padding:9px 14px;border-radius:8px;font-weight:900;cursor:pointer;">📊 Admin Excel (.xlsx)</button>
          </div>
        </div>

        <!-- KPI Row -->
        <div id="admTnKpiGrid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:14px;"></div>
      </div>

      <!-- Admin Team Entry Card (Simple Mobile-First Auto-Lookup Form) -->
      <div class="admin-card" style="background:#111827;border:2px solid #16a34a;border-radius:14px;padding:16px;margin-bottom:16px;">
        <h3 style="margin:0 0 10px 0;font-size:1.04rem;font-weight:900;color:#4ade80;">➕ सरल टीम जॉइनिंग फ़ॉर्म (मोबाइल डालते ही प्रोफ़ाइल/ID स्वतः खुलेगी)</h3>

        <form id="admTeamNetworkForm">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-bottom:8px;">
            <div>
              <label style="display:block;font-size:0.76rem;color:#38bdf8;font-weight:900;margin-bottom:4px;">📱 मोबाइल नंबर (10 अंक) *</label>
              <input type="tel" id="admTnMemberMobile" required maxlength="10" placeholder="पहले 10-अंकीय नंबर डालें"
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

      <!-- Admin Search-to-Visual-Binary-Tree Viewer -->
      <div class="admin-card" style="background:#111827;border:2px solid #0284c7;border-radius:14px;padding:14px 16px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:1.02rem;font-weight:900;color:#38bdf8;">🌲 Admin Live Binary Tree खोजें (नाम / मोबाइल / Netsurf ID)</h3>
            <div style="font-size:0.74rem;color:#94a3b8;">किसी की भी ID या नाम डालें — तुरंत उनका 💪 Team 1 (Power) व ⚡ Team 2 (Weaker) ट्री देखें व यहीं से जोड़ें/एडिट करें।</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <input type="text" id="admTreeSearchInput" placeholder="🔍 नाम / मोबाइल / Netsurf ID..." style="background:#1e293b;border:1.5px solid #38bdf8;color:#fff;padding:7px 10px;border-radius:8px;font-size:0.82rem;min-width:200px;">
            <button type="button" id="btnAdmTreeSearchGo" style="background:#0284c7;color:#fff;border:none;padding:7px 14px;border-radius:8px;font-weight:900;cursor:pointer;">🌳 Tree खोलें</button>
          </div>
        </div>
        <div id="admVisualTreeMount"></div>
      </div>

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
          <form id="admInsertBetweenForm">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:10px;">
              <div>
                <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">1️⃣ ऊपर वाला Parent चुनें *</label>
                <select id="admInsParentSelect" required style="width:100%;background:#1e293b;border:1.5px solid #6d28d9;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;"></select>
              </div>
              <div>
                <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">2️⃣ मौजूदा Child (जिसके ऊपर बीच में डालना है) *</label>
                <select id="admInsChildSelect" required style="width:100%;background:#1e293b;border:1.5px solid #6d28d9;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;"></select>
              </div>
              <div>
                <label style="display:block;font-size:0.76rem;color:#cbd5e1;font-weight:800;margin-bottom:4px;">3️⃣ बीच वाली ID चुनें (या नीचे नई भरें)</label>
                <select id="admInsExistingMiddleSelect" style="width:100%;background:#1e293b;border:1.5px solid #38bdf8;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
                  <option value="">➕ बिल्कुल नई Middle ID नीचे टाइप करें</option>
                </select>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:10px;">
              <div>
                <label style="display:block;font-size:0.74rem;color:#94a3b8;font-weight:800;margin-bottom:4px;">Middle नाम *</label>
                <input type="text" id="admInsMidName" required placeholder="बीच वाली ID का नाम" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
              </div>
              <div>
                <label style="display:block;font-size:0.74rem;color:#94a3b8;font-weight:800;margin-bottom:4px;">Middle मोबाइल (10 अंक) *</label>
                <input type="tel" id="admInsMidMobile" required maxlength="10" placeholder="98260xxxxx" style="width:100%;background:#1e293b;border:1px solid #475569;color:#fff;padding:8px 10px;border-radius:8px;box-sizing:border-box;">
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
    refreshRestructureDropdowns(nodes);
    renderAdmVisualTree(admTreeFocusMob || (nodes.find(x => String(x.upline_mobile || '').toUpperCase() === 'ROOT')?.member_mobile) || '7974422572');
    refreshAdmFormResolvers();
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
                    <button type="button" class="btnAdmViewTree" data-mob="${escHtml(n.member_mobile)}" style="background:#0284c7;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-weight:800;font-size:0.72rem;cursor:pointer;">🌳 Tree</button>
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

  function formatRestructureSqlError(err) {
    const msg = String(err?.message || err || '');
    if (msg.includes('404') || msg.includes('PGRST202') || msg.includes('Could not find the function')) {
      return '⚠️ नया Tree Restructure SQL अभी Supabase में नहीं चला है। कृपया Supabase SQL Editor में database/23_admin_tree_restructure.sql रन करें।\n\nविवरण: ' + msg;
    }
    return '⚠️ त्रुटि: ' + msg;
  }

  function refreshRestructureDropdowns(nodes) {
    const pSel = document.getElementById('admInsParentSelect');
    const cSel = document.getElementById('admInsChildSelect');
    const mSel = document.getElementById('admInsExistingMiddleSelect');
    if (!pSel || !cSel || !mSel || !Array.isArray(nodes)) return;

    const prevParent = pSel.value;
    const parentsWithKids = nodes.filter(n => nodes.some(k => k.upline_mobile === n.member_mobile));
    pSel.innerHTML = parentsWithKids.length
      ? parentsWithKids.map(n => `<option value="${escHtml(n.member_mobile)}">${escHtml(n.member_name)} (${escHtml(n.company_distributor_id || n.member_mobile)})</option>`).join('')
      : `<option value="">पहले कम-से-कम 1 डाउनलाइन जोड़ें</option>`;
    if (prevParent && parentsWithKids.some(x => x.member_mobile === prevParent)) {
      pSel.value = prevParent;
    }

    const updateChildren = () => {
      const pm = pSel.value;
      const kids = nodes.filter(k => k.upline_mobile === pm);
      cSel.innerHTML = kids.length
        ? kids.map(k => `<option value="${escHtml(k.member_mobile)}">${k.team_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'}: ${escHtml(k.member_name)} (${escHtml(k.company_distributor_id || k.member_mobile)})</option>`).join('')
        : `<option value="">कोई डायरेक्ट Child नहीं</option>`;
    };
    updateChildren();
    pSel.onchange = updateChildren;

    const prevMid = mSel.value;
    mSel.innerHTML = `<option value="">➕ बिल्कुल नई Middle ID नीचे टाइप करें</option>` +
      nodes
        .filter(n => String(n.upline_mobile || '').toUpperCase() !== 'ROOT')
        .map(n => `<option value="${escHtml(n.member_mobile)}">${escHtml(n.member_name)} (${escHtml(n.company_distributor_id || n.member_mobile)} • ${escHtml(n.member_mobile)})</option>`)
        .join('');
    if (prevMid) mSel.value = prevMid;
  }

  function openAdminEditModal(node, targetRow) {
    const modal = document.getElementById('admTnActionModal');
    const body = document.getElementById('admTnActionModalBody');
    if (!modal || !body) return;
    const directChildren = (cachedState?.nodes || []).filter(x => x.upline_mobile === node.member_mobile);
    const isRootNode = String(node.upline_mobile || '').toUpperCase() === 'ROOT';
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:12px;">
        <strong style="font-size:1.02rem;">⚙️ Admin Edit: ${escHtml(node.member_name)} (${escHtml(node.member_mobile)})</strong>
        <button type="button" id="btnCloseAdmModal" style="background:#dc2626;color:#fff;border:none;width:28px;height:28px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
      </div>
      <div style="background:#1e293b;padding:12px;border-radius:10px;margin-bottom:12px;">
        <div style="font-weight:900;color:#38bdf8;margin-bottom:8px;">1️⃣ प्लेसमेंट व स्पॉन्सर बदलें (Cascade Reassign)</div>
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
        <label style="display:flex;align-items:center;gap:7px;font-size:0.76rem;color:#cbd5e1;margin-bottom:9px;cursor:pointer;">
          <input type="checkbox" id="admEditAllowSwap">
          <span>🔄 यदि नई लेग पर पहले से कोई हो तो दोनों को आपस में Swap करें</span>
        </label>
        <button type="button" id="btnSaveAdmReassign" style="width:100%;background:#2563eb;color:#fff;border:none;padding:9px;border-radius:7px;font-weight:900;cursor:pointer;">💾 प्लेसमेंट अपडेट करें</button>
      </div>

      <div style="background:#1e293b;padding:12px;border-radius:10px;margin-bottom:12px;">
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

    document.getElementById('btnSaveAdmReassign')?.addEventListener('click', async () => {
      const upVal = cleanMob10(document.getElementById('admEditUplineMob')?.value) || (document.getElementById('admEditUplineMob')?.value || '').trim().toUpperCase();
      const g1Val = cleanMob10(document.getElementById('admEditG1Mob')?.value) || (document.getElementById('admEditG1Mob')?.value || '').trim().toUpperCase();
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
    ) || null;
  }

  function renderAdmVisualTree(focusMob) {
    const mount = document.getElementById('admVisualTreeMount');
    if (!mount) return;
    const nodes = cachedState?.nodes || [];
    if (nodes.length === 0) {
      mount.innerHTML = `<div style="color:#94a3b8;font-size:0.78rem;padding:10px;background:#1e293b;border-radius:8px;text-align:center;">🔄 डेटा देखने के लिए Refresh Live Network दबाएँ।</div>`;
      return;
    }
    const target = resolveAdmNodeByQuery(focusMob) || nodes.find(n => String(n.upline_mobile || '').toUpperCase() === 'ROOT') || nodes[0];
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

    const card = (n, sideLabel, parentMob, sideKey) => {
      if (!n) {
        return `<div class="admTreeEmptySlot" data-up="${escHtml(parentMob)}" data-side="${sideKey}"
          style="cursor:pointer;background:#0f172a;border:2px dashed ${sideKey === 'team_2' ? '#38bdf8' : '#f59e0b'};border-radius:10px;padding:10px;text-align:center;">
          <div style="font-size:0.78rem;font-weight:900;color:${sideKey === 'team_2' ? '#38bdf8' : '#fbbf24'};">➕ ${sideLabel} खाली</div>
          <div style="font-size:0.68rem;color:#94a3b8;">क्लिक कर यहाँ जोड़ें</div>
        </div>`;
      }
      const tr = tMap.get(n.member_mobile) || {};
      const totT = Number(tr.effective_total_target) || 0;
      const totA = (Number(tr.self_achieved) || 0) + (Number(tr.consumer_achieved) || 0) + (Number(tr.team_achieved_sum) || 0);
      return `<div style="background:#1e293b;border:2px solid ${sideKey === 'team_2' ? '#3b82f6' : '#f59e0b'};border-radius:10px;padding:8px;">
        <div style="font-size:0.70rem;font-weight:900;color:${sideKey === 'team_2' ? '#60a5fa' : '#fbbf24'};">${sideLabel}</div>
        <div style="font-weight:900;color:#fff;font-size:0.86rem;">${escHtml(n.member_name)}</div>
        <div style="font-size:0.72rem;color:#93c5fd;">💼 ${escHtml(n.company_distributor_id)} • 📱 ${escHtml(n.member_mobile)}</div>
        <div style="font-size:0.70rem;color:#cbd5e1;">🤝 G1: ${escHtml(n.gen1_sponsor_netsurf_id || n.gen1_sponsor_mobile)} • 🎯₹${totT.toLocaleString('hi-IN')} 🏆₹${totA.toLocaleString('hi-IN')}</div>
        <div style="display:flex;gap:5px;margin-top:6px;">
          <button type="button" class="admTreeNodeDrill" data-mob="${escHtml(n.member_mobile)}" style="flex:1;background:#0284c7;color:#fff;border:none;padding:4px 6px;border-radius:6px;font-size:0.70rem;font-weight:900;cursor:pointer;">🔍 Tree</button>
          <button type="button" class="admTreeNodeEdit" data-mob="${escHtml(n.member_mobile)}" style="background:#2563eb;color:#fff;border:none;padding:4px 8px;border-radius:6px;font-size:0.70rem;font-weight:900;cursor:pointer;">⚙️</button>
        </div>
      </div>`;
    };

    mount.innerHTML = `
      <div style="background:#0f172a;border-radius:10px;padding:12px;">
        <div style="max-width:320px;margin:0 auto 10px auto;background:#1e293b;border:2px solid #22c55e;border-radius:10px;padding:9px;text-align:center;">
          <div style="font-size:0.70rem;color:#4ade80;font-weight:900;">👑 FOCUS NODE ${String(target.upline_mobile || '').toUpperCase() === 'ROOT' ? '(ROOT)' : `• Up: ${escHtml(target.upline_netsurf_id || target.upline_mobile)}`}</div>
          <div style="font-weight:900;color:#fff;font-size:0.96rem;">${escHtml(target.member_name)}</div>
          <div style="font-size:0.74rem;color:#93c5fd;">💼 ${escHtml(target.company_distributor_id)} • 📱 ${escHtml(target.member_mobile)}</div>
          ${String(target.upline_mobile || '').toUpperCase() !== 'ROOT' ? `<button type="button" class="admTreeNodeDrill" data-mob="${escHtml(target.upline_mobile)}" style="margin-top:5px;background:#334155;color:#fff;border:none;padding:3px 9px;border-radius:6px;font-size:0.68rem;font-weight:800;cursor:pointer;">⬆️ Upline देखें</button>` : ''}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            ${card(t1, '💪 Team 1 (Power)', target.member_mobile, 'team_1')}
            ${t1 ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px;">
              ${card(t1Gc.l, '💪 T1', t1.member_mobile, 'team_1')}
              ${card(t1Gc.r, '⚡ T2', t1.member_mobile, 'team_2')}
            </div>` : ''}
          </div>
          <div>
            ${card(t2, '⚡ Team 2 (Weaker)', target.member_mobile, 'team_2')}
            ${t2 ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px;">
              ${card(t2Gc.l, '💪 T1', t2.member_mobile, 'team_1')}
              ${card(t2Gc.r, '⚡ T2', t2.member_mobile, 'team_2')}
            </div>` : ''}
          </div>
        </div>
      </div>
    `;

    mount.querySelectorAll('.admTreeNodeDrill').forEach(b => b.addEventListener('click', () => renderAdmVisualTree(b.getAttribute('data-mob'))));
    mount.querySelectorAll('.admTreeNodeEdit').forEach(b => b.addEventListener('click', () => {
      const n = nodes.find(x => x.member_mobile === b.getAttribute('data-mob'));
      if (n) openAdminEditModal(n, tMap.get(n.member_mobile) || {});
    }));
    mount.querySelectorAll('.admTreeEmptySlot').forEach(b => b.addEventListener('click', () => {
      const upMob = b.getAttribute('data-up');
      const side = b.getAttribute('data-side');
      const upQ = document.getElementById('admTnUplineQuery');
      const sideSel = document.getElementById('admTnTeamSide');
      if (upQ) upQ.value = upMob;
      if (sideSel) sideSel.value = side;
      refreshAdmFormResolvers();
      document.getElementById('admTnMemberMobile')?.focus();
      document.getElementById('admTeamNetworkForm')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
  }

  async function resolvePersonAsync(queryStr) {
    const local = resolveAdmNodeByQuery(queryStr);
    if (local) {
      return { mobile: local.member_mobile, name: local.member_name, cid: local.company_distributor_id || '', share_id: local.member_share_id || '' };
    }
    const q = String(queryStr || '').trim();
    if (q.length < 2) return null;
    try {
      const rows = await callRpc('fn_lookup_member_universal', { p_query: q, p_viewer_mobile: '' });
      if (Array.isArray(rows) && rows[0]) {
        return { mobile: cleanMob10(rows[0].mobile), name: rows[0].name || rows[0].mobile, cid: rows[0].company_distributor_id || '', share_id: rows[0].share_id || '' };
      }
    } catch (_) { }
    return null;
  }

  async function refreshAdmFormResolvers() {
    const upVal = document.getElementById('admTnUplineQuery')?.value || '';
    const g1Val = document.getElementById('admTnIntroducerQuery')?.value || '';
    const side = document.getElementById('admTnTeamSide')?.value || 'team_1';
    const upEl = document.getElementById('admTnUplineResolved');
    const g1El = document.getElementById('admTnIntroducerResolved');
    const prevEl = document.getElementById('admTnSlotPreview');

    const upRes = await resolvePersonAsync(upVal);
    if (upEl) {
      upEl.innerHTML = upRes
        ? `✅ <strong>${escHtml(upRes.name)}</strong> (${escHtml(upRes.cid || upRes.mobile)})`
        : `<span style="color:#f87171;">⚠️ मान्य Upline मोबाइल या Netsurf ID लिखें</span>`;
    }
    const g1Res = await resolvePersonAsync(g1Val);
    if (g1El) {
      g1El.innerHTML = g1Res
        ? `✅ <strong>${escHtml(g1Res.name)}</strong> (${escHtml(g1Res.cid || g1Res.mobile)})`
        : `<span style="color:#f87171;">⚠️ मान्य Introducer मोबाइल या Netsurf ID लिखें</span>`;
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
    const legLabel = info.teamSide === 'team_2' ? 'Team 2 (Weaker / Working)' : 'Team 1 (Power)';
    const shareParam = encodeURIComponent(info.shareCode || 'AI000004');
    const treeUrl = `https://aarogyamindia.online/pages/myteam-dairy.html?panel=binary&share_id=${shareParam}#acStripBtn_tree`;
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

  // Mobile-First Auto-Lookup on Member Mobile
  document.getElementById('admTnMemberMobile')?.addEventListener('input', (e) => {
    clearTimeout(admMemberMobTimer);
    const mob = cleanMob10(e.target.value);
    const badge = document.getElementById('admTnMobileStatusBadge');
    if (mob.length < 10) {
      if (badge) badge.textContent = '';
      return;
    }
    admMemberMobTimer = setTimeout(async () => {
      if (badge) badge.innerHTML = `<span style="color:#93c5fd;">🔍 प्रोफ़ाइल जाँची जा रही है...</span>`;
      try {
        const rows = await callRpc('fn_lookup_member_universal', { p_query: mob, p_viewer_mobile: '' });
        const r = Array.isArray(rows) ? rows[0] : null;
        if (r && r.is_in_network) {
          if (badge) badge.innerHTML = `<span style="color:#f87171;">🔒 पहले से नेटवर्क में: ${escHtml(r.name)} (${escHtml(r.company_distributor_id)}) • Upline: ${escHtml(r.upline_netsurf_id || r.upline_mobile)}</span> <button type="button" id="btnMobFoundTree" style="background:#0284c7;color:#fff;border:none;padding:2px 7px;border-radius:5px;font-size:0.68rem;cursor:pointer;">🌳 Tree देखें</button>`;
          document.getElementById('btnMobFoundTree')?.addEventListener('click', () => renderAdmVisualTree(r.mobile));
        } else if (r) {
          if (r.name && !document.getElementById('admTnMemberName').value) document.getElementById('admTnMemberName').value = r.name;
          if (r.company_distributor_id && !document.getElementById('admTnMemberNetsurfId').value) document.getElementById('admTnMemberNetsurfId').value = r.company_distributor_id;
          if (badge) badge.innerHTML = `<span style="color:#4ade80;">✅ प्रोफ़ाइल मिली: ${escHtml(r.name)} (Share: ${escHtml(r.share_id || '-')}) — जुड़ने के लिए तैयार!</span>`;
        } else {
          if (badge) badge.innerHTML = `<span style="color:#38bdf8;">✨ नया नंबर — नाम व Netsurf ID भरकर जोड़ें।</span>`;
        }
      } catch (_) {
        if (badge) badge.textContent = '';
      }
    }, 220);
  });

  document.getElementById('admTnUplineQuery')?.addEventListener('input', () => { refreshAdmFormResolvers(); });
  document.getElementById('admTnIntroducerQuery')?.addEventListener('input', () => { refreshAdmFormResolvers(); });
  document.getElementById('admTnTeamSide')?.addEventListener('change', () => { refreshAdmFormResolvers(); });
  document.getElementById('btnAdmTreeSearchGo')?.addEventListener('click', () => {
    renderAdmVisualTree(document.getElementById('admTreeSearchInput')?.value || '');
  });
  document.getElementById('admTreeSearchInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); renderAdmVisualTree(e.target.value || ''); }
  });

  // Admin Team Entry Submit
  document.getElementById('admTeamNetworkForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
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
    const upInfo = await resolvePersonAsync(upQuery);
    if (!upInfo || upInfo.mobile.length !== 10) {
      return alert('कृपया मान्य Upline मोबाइल या Netsurf ID डालें।');
    }
    const g1Info = await resolvePersonAsync(g1Query) || upInfo;

    const btn = document.getElementById('btnAdmTnSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ सेव हो रहा है...'; }
    try {
      const prof = await ensureAdminProfileForMember({ name, mobile, place, sponsorMobile: g1Info.mobile });
      const res = await callRpc('fn_register_team_node', {
        p_member_mobile: mobile,
        p_member_name: prof?.full_name || name,
        p_upline_mobile: upInfo.mobile,
        p_company_id: memberCid,
        p_upline_netsurf_id: upInfo.cid || upInfo.mobile,
        p_gen1_sponsor_mobile: g1Info.mobile,
        p_gen1_sponsor_netsurf_id: g1Info.cid || g1Info.mobile,
        p_team_side: side,
        p_team_category: cat,
        p_is_cabinet: cat === 'cabinet',
        p_is_generation: true,
        p_node_status: 'joined',
        p_placed_by_mobile: getAdminActorMobile(),
        p_member_profile_id: prof?.id || null,
        p_member_share_id: prof?.share_id || '',
        p_auto_spillover: true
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
      document.getElementById('admTnUplineQuery').value = upInfo.mobile;
      document.getElementById('admTnIntroducerQuery').value = g1Info.mobile;
      const badge = document.getElementById('admTnMobileStatusBadge');
      if (badge) badge.textContent = '';
      await refreshFromCloud();
      renderAdmVisualTree(res.placed_under_mobile || upInfo.mobile);
      openAdminWelcomeModal({
        memberName: prof?.full_name || name,
        memberMobile: mobile,
        memberCid,
        memberShareId: prof?.share_id || '',
        shareCode: prof?.share_id || g1Info.share_id || 'AI000004',
        uplineName: res.placed_under_name || upInfo.name,
        uplineCid: res.placed_under_cid || upInfo.cid || res.placed_under_mobile || upInfo.mobile,
        introducerName: g1Info.name,
        introducerCid: g1Info.cid || g1Info.mobile,
        teamSide: side
      });
    } catch (err) {
      alert('⚠️ त्रुटि: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🚀 नेटवर्क में जोड़ें + WhatsApp स्वागत भेजें'; }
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

  // Restructure Handlers (Toggle, Existing Fill, Insert Between & Chain Rebuild)
  document.getElementById('admRestructureToggleBar')?.addEventListener('click', () => {
    const body = document.getElementById('admRestructureBody');
    if (body) body.style.display = body.style.display === 'none' ? 'block' : 'none';
  });

  document.getElementById('admInsExistingMiddleSelect')?.addEventListener('change', (e) => {
    const mob = e.target.value;
    const found = (cachedState?.nodes || []).find(n => n.member_mobile === mob);
    if (found) {
      document.getElementById('admInsMidName').value = found.member_name || '';
      document.getElementById('admInsMidMobile').value = found.member_mobile || '';
      document.getElementById('admInsMidCid').value = found.company_distributor_id || '';
    } else {
      document.getElementById('admInsMidName').value = '';
      document.getElementById('admInsMidMobile').value = '';
      document.getElementById('admInsMidCid').value = '';
    }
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

  document.getElementById('btnAdmTnRefresh')?.addEventListener('click', refreshFromCloud);
  document.getElementById('admTnDirSearch')?.addEventListener('input', renderDirectory);
  document.getElementById('admTnDirFilter')?.addEventListener('change', renderDirectory);
  renderDirectory();
  if (!cachedState || !Array.isArray(cachedState.nodes) || cachedState.nodes.length === 0) {
    refreshFromCloud();
  }
}
