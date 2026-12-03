/* ==========================================================================
   AAROGYAM INDIA — SEPARATE PAGE ANALYTICS & USER JOURNEY STUDIO
   Route: #page-studio (and /admin/page-studio.html)
   Keeps all page analytics, reading time, and farmer journey separate from Tube Studio,
   ready to feed the future Central AI Brain.
   ========================================================================== */

import { initAdminLayout } from './admin-main.js';

const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
const PAGE_STUDIO_CACHE_KEY = 'AI_PAGE_STUDIO_CACHE_V1';
const PAGE_STUDIO_CACHE_TTL = 180000;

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

export async function initPageStudio() {
  initAdminLayout('Page Analytics Studio', 'सभी वेबसाइट पेजों के विज़िट, पढ़ने का समय (Duration) और यूज़र यात्रा ट्रैकिंग।');

  const root = document.getElementById('page-content');
  if (!root) return;

  let searchQ = '';
  let data = null;

  root.innerHTML = `<div style="padding:36px; text-align:center; color:#94a3b8;">🌐 Page Studio लोड हो रहा है...</div>`;

  async function loadPageStudio(force = false) {
    if (!force) {
      try {
        const cached = sessionStorage.getItem(PAGE_STUDIO_CACHE_KEY);
        if (cached) {
          const p = JSON.parse(cached);
          if (p && p.ts && (Date.now() - p.ts < PAGE_STUDIO_CACHE_TTL) && p.data) return p.data;
        }
      } catch (_) {}
    }

    const headers = { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };
    const [pvRes, pageTimeRes, interestRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/page_visit_stats?select=page_key,page_path,category,visits,total_duration_seconds,last_visit_at&order=visits.desc&limit=200`, { headers }).catch(() => null),
      fetch(`${SUPABASE_URL}/rest/v1/user_behavior_events?select=user_mobile,user_name,visitor_id,target_id,target_title,category,duration_seconds,page_path,created_at&event_type=eq.page_time&order=created_at.desc&limit=150`, { headers }).catch(() => null),
      fetch(`${SUPABASE_URL}/rest/v1/rpc/get_user_interest_summary`, { method: 'POST', headers, body: JSON.stringify({ p_limit: 100 }) }).catch(() => null)
    ]);

    const pageStats = (pvRes && pvRes.ok) ? (await pvRes.json().catch(() => [])) : [];
    const pageTimeEvents = (pageTimeRes && pageTimeRes.ok) ? (await pageTimeRes.json().catch(() => [])) : [];
    const interestSummary = (interestRes && interestRes.ok) ? (await interestRes.json().catch(() => [])) : [];

    const out = {
      pageStats: Array.isArray(pageStats) ? pageStats : [],
      pageTimeEvents: Array.isArray(pageTimeEvents) ? pageTimeEvents : [],
      interestSummary: Array.isArray(interestSummary) ? interestSummary : [],
      syncedAt: new Date().toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };

    try { sessionStorage.setItem(PAGE_STUDIO_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: out })); } catch (_) {}
    return out;
  }

  function render() {
    if (!data) return;
    const { pageStats, pageTimeEvents, interestSummary, syncedAt } = data;
    const totalVisits = pageStats.reduce((s, p) => s + Number(p.visits || 0), 0);
    const totalDuration = pageStats.reduce((s, p) => s + Number(p.total_duration_seconds || 0), 0);

    const filteredPages = searchQ.trim()
      ? pageStats.filter(p => (p.page_key || '').toLowerCase().includes(searchQ.toLowerCase()) || (p.category || '').toLowerCase().includes(searchQ.toLowerCase()))
      : pageStats;

    root.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:16px; max-width:100%; overflow-x:hidden;">
        <div style="background:linear-gradient(135deg, #0f172a, #1e3a8a); border:1.5px solid rgba(56,189,248,0.4); border-radius:16px; padding:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <h2 style="margin:0; font-size:1.2rem; font-weight:900; color:#f8fafc;">🌐 Page Analytics &amp; User Journey Studio</h2>
            <div style="font-size:0.76rem; color:#bae6fd; margin-top:3px;">सभी पेजों का ट्रैफ़िक, बिताया गया समय व AI Brain इंटरेस्ट फीड • सिंक: ${syncedAt}</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="btn_ps_refresh" style="background:#2563eb; color:#fff; border:none; border-radius:8px; padding:8px 14px; font-weight:800; font-size:0.8rem; cursor:pointer;">🔄 ताज़ा करें</button>
            <a href="#tube-studio" data-route="tube-studio" style="background:#dc2626; color:#fff; border-radius:8px; padding:8px 14px; font-weight:800; font-size:0.8rem; text-decoration:none;">🎬 Tube Studio ↗</a>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px;">
          <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:14px;">
            <div style="font-size:0.74rem; color:#94a3b8; font-weight:700;">🌐 कुल पेज विज़िट्स</div>
            <div style="font-size:1.55rem; font-weight:900; color:#38bdf8;">${totalVisits.toLocaleString('hi-IN')}</div>
          </div>
          <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:14px;">
            <div style="font-size:0.74rem; color:#94a3b8; font-weight:700;">⏱️ कुल पठन समय</div>
            <div style="font-size:1.55rem; font-weight:900; color:#10b981;">${fmtSecs(totalDuration)}</div>
          </div>
          <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:14px;">
            <div style="font-size:0.74rem; color:#94a3b8; font-weight:700;">📄 सक्रिय पेज</div>
            <div style="font-size:1.55rem; font-weight:900; color:#f59e0b;">${pageStats.length}</div>
          </div>
          <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:14px;">
            <div style="font-size:0.74rem; color:#94a3b8; font-weight:700;">🧠 AI रुचि प्रोफ़ाइल्स</div>
            <div style="font-size:1.55rem; font-weight:900; color:#a855f7;">${interestSummary.length}</div>
          </div>
        </div>

        <div style="background:#0f172a; border:1px solid #1e293b; border-radius:14px; padding:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <h3 style="margin:0; font-size:0.98rem; color:#f8fafc;">📊 पेज-वार प्रदर्शन (Page Visits &amp; Duration)</h3>
            <input type="text" id="ps_search" value="${esc(searchQ)}" placeholder="🔍 पेज या श्रेणी खोजें..." style="background:#1e293b; color:#fff; border:1px solid #334155; padding:6px 12px; border-radius:8px; font-size:0.82rem; min-width:220px;" />
          </div>
          <div class="admin-table-wrapper" style="max-height:420px; overflow:auto;">
            <table class="admin-table" style="font-size:0.82rem;">
              <thead><tr><th>#</th><th>पेज</th><th>श्रेणी</th><th>विज़िट्स</th><th>कुल समय</th><th>औसत समय</th></tr></thead>
              <tbody>
                ${filteredPages.map((p, idx) => {
                  const v = Number(p.visits || 0);
                  const d = Number(p.total_duration_seconds || 0);
                  return `
                    <tr>
                      <td><strong>#${idx + 1}</strong></td>
                      <td><strong style="color:#f8fafc;">${esc(p.page_key)}</strong><br><small style="color:#64748b;">${esc(p.page_path || '')}</small></td>
                      <td>${esc(p.category || 'general')}</td>
                      <td><strong style="color:#38bdf8;">${v.toLocaleString('hi-IN')}</strong></td>
                      <td><strong style="color:#10b981;">${fmtSecs(d)}</strong></td>
                      <td>${v > 0 ? Math.round(d / v) : 0}s</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div style="background:#0f172a; border:1px solid #1e293b; border-radius:14px; padding:16px;">
          <h3 style="margin:0 0 10px 0; font-size:0.98rem; color:#fbbf24;">🧭 किस यूज़र ने किस पेज पर कितना समय बिताया (User Journey Log)</h3>
          ${pageTimeEvents.length === 0 ? `
            <div class="admin-empty-sm">नया पेज-समय डेटा रिकॉर्ड करने के लिए <code>database/16_user_behavior_and_analytics_rpc.sql</code> Run करें।</div>
          ` : `
            <div class="admin-table-wrapper" style="max-height:340px; overflow:auto;">
              <table class="admin-table" style="font-size:0.8rem;">
                <thead><tr><th>यूज़र</th><th>पेज</th><th>विषय</th><th>समय</th><th>तारीख</th></tr></thead>
                <tbody>
                  ${pageTimeEvents.slice(0, 60).map(ev => `
                    <tr>
                      <td><strong>${esc(ev.user_name || ev.user_mobile || ev.visitor_id || 'अतिथि')}</strong></td>
                      <td><strong>${esc(ev.target_title || ev.target_id)}</strong><br><small style="color:#64748b;">${esc(ev.page_path || '')}</small></td>
                      <td>${esc(ev.category || '-')}</td>
                      <td><strong style="color:#10b981;">${ev.duration_seconds || 0}s</strong></td>
                      <td><small style="color:#64748b;">${ev.created_at ? new Date(ev.created_at).toLocaleString('hi-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}</small></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;

    document.getElementById('btn_ps_refresh')?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      e.currentTarget.textContent = '⏳ सिंक...';
      data = await loadPageStudio(true);
      render();
    });

    document.getElementById('ps_search')?.addEventListener('input', (e) => {
      searchQ = e.target.value || '';
      render();
      const inp = document.getElementById('ps_search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
  }

  data = await loadPageStudio(false);
  render();
}
