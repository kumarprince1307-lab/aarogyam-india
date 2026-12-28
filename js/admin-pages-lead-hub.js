/* Admin Panel: Free Lead Generation, Referral Form & Free API Monitor Hub */

import { initAdminLayout } from './admin-main.js?v=20261215_v54';

const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
const HDRS = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY };
const PAGE_SIZE = 15;

function escHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cleanMob10(v) {
  const d = String(v || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : d;
}

export async function initFreeLeadHub() {
  initAdminLayout(
    '🔎 Free Lead Gen & API Monitor',
    '4-बटन लिंक लीड्स, Free OpenStreetMap API सर्च लीड्स व लाइव API जुड़ाव स्टेटस (15 प्रति पेज)।'
  );

  const content = document.getElementById('page-content');
  if (!content) return;

  let allLeads = [];
  let page = 1;
  let originFilter = 'all';
  let topicFilter = 'all';
  let searchQ = '';

  content.innerHTML = `
    <div class="admin-card" style="background:linear-gradient(135deg,#0f172a,#134e4a);border:1.5px solid #14b8a6;border-radius:14px;padding:16px;margin-bottom:16px;color:#fff;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <h2 style="margin:0;font-size:1.2rem;font-weight:900;">🔎 Free Lead Generation — एडमिन लीड्स व API मॉनिटर</h2>
          <div style="font-size:0.82rem;color:#99f6e4;margin-top:4px;">
            यूज़र पेज: <a href="/pages/myteam-leads.html" target="_blank" style="color:#fff;font-weight:800;">/pages/myteam-leads.html ↗</a> &nbsp;|&nbsp;
            पब्लिक 4-बटन फ़ॉर्म: <a href="/free-lead-form.html" target="_blank" style="color:#fff;font-weight:800;">/free-lead-form.html ↗</a>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="admFlPingBtn" class="admin-button" style="background:#0284c7;color:#fff;border:none;font-weight:800;">⚡ Free APIs जांचें</button>
          <button type="button" id="admFlRefreshBtn" class="admin-button" style="background:#16a34a;color:#fff;border:none;font-weight:800;">🔄 डेटा रिफ्रेश करें</button>
        </div>
      </div>
      <div id="admFlApiStatusBar" style="margin-top:10px;background:rgba(15,23,42,0.65);border:1px solid #334155;border-radius:10px;padding:10px;font-size:0.8rem;color:#cbd5e1;line-height:1.6;">
        <strong>🔌 सक्रिय APIs व डेटाबेस:</strong>
        <a href="https://geocoding-api.open-meteo.com/v1/search?name=Indore&count=1&format=json" target="_blank" style="color:#38bdf8;">Open-Meteo Geocoding</a> •
        <a href="https://nominatim.openstreetmap.org/search?format=json&q=Indore" target="_blank" style="color:#38bdf8;">Nominatim OSM</a> •
        <a href="https://maps.mail.ru/osm/tools/overpass/api/interpreter" target="_blank" style="color:#38bdf8;">Overpass Mirrors</a> •
        <span style="color:#4ade80;">Supabase (profiles, surveys, smart_diary_vault, referrals, share_logs)</span>
      </div>
    </div>

    <div class="kpi-row" id="admFlKpis" style="margin-bottom:16px;">
      <div class="kpi-card"><div class="kpi-label">📋 कुल प्राप्त लीड्स</div><div class="kpi-value" id="admKpiTotal">0</div></div>
      <div class="kpi-card"><div class="kpi-label">🔗 लिंक फ़ॉर्म लीड्स</div><div class="kpi-value" style="color:#10b981;" id="admKpiLink">0</div></div>
      <div class="kpi-card"><div class="kpi-label">🔍 सर्च (OSM/Maps) लीड्स</div><div class="kpi-value" style="color:#f59e0b;" id="admKpiSearch">0</div></div>
      <div class="kpi-card"><div class="kpi-label">🌾 Agri / 🩺 Health / ✨ Beauty / 💼 Net</div><div class="kpi-value" style="font-size:0.95rem;" id="admKpiTopics">0 / 0 / 0 / 0</div></div>
    </div>

    <div class="admin-card" style="padding:16px;border-radius:12px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center;">
        <select id="admFlOriginSel" class="admin-select" style="max-width:210px;">
          <option value="all">📋 सभी स्रोत (Link + Search)</option>
          <option value="link">🔗 केवल लिंक से आए लोग</option>
          <option value="search">🔍 केवल सर्च से आए लोग</option>
        </select>
        <select id="admFlTopicSel" class="admin-select" style="max-width:200px;">
          <option value="all">सभी विषय (All Topics)</option>
          <option value="agri">🌾 कृषि व पशुपालन</option>
          <option value="health">🩺 स्वास्थ्य व पोषण</option>
          <option value="beauty">✨ ब्यूटी व स्किन</option>
          <option value="network">💼 नेटवर्क व कमाई</option>
        </select>
        <input id="admFlSearchInp" type="text" class="admin-input" placeholder="नाम, मोबाइल, जिला या स्पॉन्सर खोजें..." style="flex:1;min-width:200px;">
      </div>

      <div id="admFlTableWrap" style="overflow-x:auto;">लोड हो रहा है...</div>
      <div id="admFlPager" style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;font-size:0.84rem;color:#94a3b8;flex-wrap:wrap;gap:8px;"></div>
    </div>
  `;

  async function loadAllLeads() {
    const wrap = document.getElementById('admFlTableWrap');
    if (wrap) wrap.innerHTML = '<div style="padding:20px;text-align:center;color:#94a3b8;">⏳ Supabase से लीड्स लोड हो रही हैं...</div>';
    try {
      const [survRes, profRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/surveys?select=id,name,mobile,state,district,occupation,selected_categories,category_answers,created_at&order=created_at.desc&limit=1000`, { headers: HDRS }),
        fetch(`${SUPABASE_URL}/rest/v1/profiles?registration_source=like.FreeLeadForm_*&select=id,full_name,mobile,State,district,referral_code,referral_mobile,interest,occupation,registration_source,created_at&order=created_at.desc&limit=1000`, { headers: HDRS })
      ]);

      const survs = survRes.ok ? await survRes.json() : [];
      const profs = profRes.ok ? await profRes.json() : [];
      const byKey = new Map();

      (Array.isArray(survs) ? survs : []).forEach(s => {
        const ans = s.category_answers || {};
        const src = String(ans.source || '').toLowerCase();
        const isFreeSystem = src.includes('free_lead_form') || src.includes('osm_free_api') || src.includes('google_maps_manual') || src.includes('geoapify') || src.includes('datagov') || ans.lead_origin;
        if (!isFreeSystem) return;
        const m = cleanMob10(s.mobile);
        const origin = ans.lead_origin === 'search_api' || /osm|maps|manual|geoapify|datagov/.test(src) ? 'search' : 'link';
        const topic = ans.topic || 'agri';
        byKey.set((m || s.id) + '_' + origin, {
          name: s.name || m,
          mobile: m,
          place: [s.district || ans.district, s.state || ans.state].filter(Boolean).join(', ') || '—',
          sponsor: ans.referred_by || ans.created_by_mobile || '—',
          sponsorMob: ans.created_by_mobile || '',
          origin,
          topic,
          filled: ans.filled_answer || ans.need || s.occupation || '',
          created_at: s.created_at
        });
      });

      (Array.isArray(profs) ? profs : []).forEach(p => {
        if (String(p.registration_source || '').toUpperCase() === 'DELETED_BY_ADMIN') return;
        const m = cleanMob10(p.mobile);
        const k = (m || p.id) + '_link';
        if (!byKey.has(k)) {
          byKey.set(k, {
            name: p.full_name || m,
            mobile: m,
            place: [p.district, p.State].filter(Boolean).join(', ') || '—',
            sponsor: p.referral_code || p.referral_mobile || '—',
            sponsorMob: p.referral_mobile || '',
            origin: 'link',
            topic: p.interest || 'agri',
            filled: p.occupation || p.registration_source || '',
            created_at: p.created_at
          });
        }
      });

      allLeads = Array.from(byKey.values()).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      renderTable();
    } catch (err) {
      if (wrap) wrap.innerHTML = `<div style="padding:18px;color:#ef4444;">लोड त्रुटि: ${escHtml(err.message)}</div>`;
    }
  }

  function renderTable() {
    const kTotal = document.getElementById('admKpiTotal');
    const kLink = document.getElementById('admKpiLink');
    const kSearch = document.getElementById('admKpiSearch');
    const kTopics = document.getElementById('admKpiTopics');
    if (kTotal) kTotal.textContent = String(allLeads.length);
    if (kLink) kLink.textContent = String(allLeads.filter(x => x.origin === 'link').length);
    if (kSearch) kSearch.textContent = String(allLeads.filter(x => x.origin === 'search').length);
    if (kTopics) {
      const cA = allLeads.filter(x => x.topic === 'agri').length;
      const cH = allLeads.filter(x => x.topic === 'health').length;
      const cB = allLeads.filter(x => x.topic === 'beauty').length;
      const cN = allLeads.filter(x => x.topic === 'network').length;
      kTopics.textContent = `${cA} / ${cH} / ${cB} / ${cN}`;
    }

    const filtered = allLeads.filter(it => {
      if (originFilter !== 'all' && it.origin !== originFilter) return false;
      if (topicFilter !== 'all' && it.topic !== topicFilter) return false;
      if (searchQ) {
        const hay = `${it.name} ${it.mobile} ${it.place} ${it.sponsor} ${it.filled}`.toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) page = totalPages;
    if (page < 1) page = 1;
    const start = (page - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);

    const wrap = document.getElementById('admFlTableWrap');
    const pager = document.getElementById('admFlPager');
    if (!total) {
      wrap.innerHTML = '<div style="padding:22px;text-align:center;color:#94a3b8;">इस फ़िल्टर में अभी कोई लीड रिकॉर्ड नहीं मिला।</div>';
      pager.innerHTML = '';
      return;
    }

    const tLabel = { agri: '🌾 कृषि', health: '🩺 स्वास्थ्य', beauty: '✨ ब्यूटी', network: '💼 नेटवर्क' };
    wrap.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:0.84rem;min-width:740px;">
        <thead>
          <tr style="background:#0f172a;color:#94a3b8;text-align:left;">
            <th style="padding:10px;">#</th>
            <th style="padding:10px;">स्रोत व विषय</th>
            <th style="padding:10px;">नाम व मोबाइल</th>
            <th style="padding:10px;">जिला / राज्य</th>
            <th style="padding:10px;">भरा गया विवरण</th>
            <th style="padding:10px;">स्पॉन्सर</th>
            <th style="padding:10px;">WhatsApp</th>
          </tr>
        </thead>
        <tbody>
          ${slice.map((r, i) => `
            <tr style="border-bottom:1px solid #334155;">
              <td style="padding:9px 10px;">${start + i + 1}</td>
              <td style="padding:9px 10px;">
                <div>${r.origin === 'search' ? '🔍 सर्च लीड' : '🔗 लिंक फ़ॉर्म'}</div>
                <div style="font-size:0.75rem;color:#38bdf8;font-weight:700;">${tLabel[r.topic] || r.topic}</div>
              </td>
              <td style="padding:9px 10px;">
                <div style="font-weight:800;">${escHtml(r.name)}</div>
                <div style="font-family:monospace;color:#38bdf8;">${escHtml(r.mobile)}</div>
              </td>
              <td style="padding:9px 10px;">${escHtml(r.place)}</td>
              <td style="padding:9px 10px;max-width:260px;">${escHtml(r.filled)}</td>
              <td style="padding:9px 10px;font-weight:700;">${escHtml(r.sponsor)}</td>
              <td style="padding:9px 10px;">
                ${r.mobile ? `<a href="https://wa.me/91${r.mobile}?text=${encodeURIComponent(`नमस्ते ${r.name} जी! आरोग्यम इंडिया से संपर्क कर रहे हैं।`)}" target="_blank" class="admin-button small-button" style="background:#16a34a;color:#fff;border:none;">💬 WA</a>` : '—'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    pager.innerHTML = `
      <span>कुल ${total} लीड्स (पेज ${page} / ${totalPages})</span>
      <div style="display:flex;gap:8px;">
        <button type="button" id="admFlPrev" class="admin-button small-button" ${page <= 1 ? 'disabled' : ''}>« पिछला 15</button>
        <button type="button" id="admFlNext" class="admin-button small-button" ${page >= totalPages ? 'disabled' : ''}>अगला 15 »</button>
      </div>
    `;
    document.getElementById('admFlPrev')?.addEventListener('click', () => { if (page > 1) { page--; renderTable(); } });
    document.getElementById('admFlNext')?.addEventListener('click', () => { if (page < totalPages) { page++; renderTable(); } });
  }

  document.getElementById('admFlOriginSel')?.addEventListener('change', (e) => { originFilter = e.target.value; page = 1; renderTable(); });
  document.getElementById('admFlTopicSel')?.addEventListener('change', (e) => { topicFilter = e.target.value; page = 1; renderTable(); });
  document.getElementById('admFlSearchInp')?.addEventListener('input', (e) => { searchQ = e.target.value.trim().toLowerCase(); page = 1; renderTable(); });
  document.getElementById('admFlRefreshBtn')?.addEventListener('click', loadAllLeads);
  document.getElementById('admFlPingBtn')?.addEventListener('click', async () => {
    const bar = document.getElementById('admFlApiStatusBar');
    bar.innerHTML = '⏳ लाइव APIs जांच हो रही है...';
    const checks = [
      { name: 'Open-Meteo Geo', url: 'https://geocoding-api.open-meteo.com/v1/search?name=Indore&count=1&format=json' },
      { name: 'Overpass Mirror', url: 'https://maps.mail.ru/osm/tools/overpass/api/interpreter?data=[out:json];node(1);out;' },
      { name: 'Supabase Surveys', url: `${SUPABASE_URL}/rest/v1/surveys?select=id&limit=1`, headers: HDRS }
    ];
    const out = [];
    for (const c of checks) {
      const t0 = Date.now();
      try {
        const r = await fetch(c.url, c.headers ? { headers: c.headers } : {});
        out.push(`${r.ok ? '🟢' : '🔴'} ${c.name}: HTTP ${r.status} (${Date.now() - t0}ms)`);
      } catch (_) {
        out.push(`🔴 ${c.name}: Error`);
      }
    }
    bar.innerHTML = out.join(' &nbsp;|&nbsp; ');
  });

  loadAllLeads();
}
