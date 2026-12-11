/**
 * ====================================================================
 * AAROGYAM INDIA — DYNAMIC SOCIAL PROOF & LIVE TOAST ENGINE (ALIAS)
 * Re-exports and ensures compatibility with /js/recent-purchase-toast.js
 * ====================================================================
 */
'use strict';
// If recent-purchase-toast.js is already loaded, window.renderLiveToastCardHtml is available.
if (!window.renderLiveToastCardHtml) {
  const script = document.createElement('script');
  script.src = '/js/recent-purchase-toast.js';
  document.head.appendChild(script);
}

// Central AI Brain Auto-Toast Integration (Strict: max N/day, N-day no-repeat, respects Auto-Pilot & Pos/Dur)
(function initAIBrainAutoToast() {
  if (localStorage.getItem('AI_BRAIN_AUTO_TOAST') === 'false' || localStorage.getItem('AI_BRAIN_AUTOPILOT_ACTIVE') === 'false') return;
  const maxPerDay = Number(localStorage.getItem('AI_BRAIN_MAX_PER_DAY') || 4);
  const noRepeatDays = Number(localStorage.getItem('AI_BRAIN_NO_REPEAT_DAYS') || 7);
  const intervalMs = Math.max(15000, Number(localStorage.getItem('AI_BRAIN_TOAST_INTERVAL_SEC') || 180) * 1000);
  const durationMs = Math.max(3000, Number(localStorage.getItem('AI_BRAIN_TOAST_DURATION_SEC') || 8) * 1000);
  const posKey = localStorage.getItem('AI_BRAIN_TOAST_POS') || 'bottom-left';
  const todayStr = new Date().toISOString().slice(0, 10);
  const savedDate = localStorage.getItem('AI_BRAIN_DAILY_DATE');
  let dailyCount = savedDate === todayStr ? Number(localStorage.getItem('AI_BRAIN_DAILY_COUNT') || 0) : 0;
  if (dailyCount >= maxPerDay) return; // Strict daily cap (default 4/day)
  const lastTs = Math.max(
    Number(localStorage.getItem('AI_BRAIN_LAST_TOAST_TS') || 0),
    Number(localStorage.getItem('AI_LAST_TOAST_SHOWN_AT') || 0)
  );
  if (Date.now() - lastTs < intervalMs) return;
  setTimeout(async () => {
    try {
      const brain = window.AarogyamIntentBrain || window.UserIntentBrain;
      const state = brain?.getState?.() || {};
      const profBrain = window.AarogyamAiProfileBrain;
      const dom = String(state.primary_domain || (profBrain?.getDominantDomain?.()) || localStorage.getItem('AI_USER_PRIMARY_DOMAIN') || '').toLowerCase();
      const purchased = new Set((state.purchased_books || []).map(x => String(x).toLowerCase()));
      const uObj = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      const uName = (uObj.full_name || '').trim().split(' ')[0];
      const history = JSON.parse(localStorage.getItem('AI_BRAIN_SENT_HISTORY') || '{}');
      const cutoff = Date.now() - noRepeatDays * 86400000;
      let pill = null;
      try {
        let pool = JSON.parse(localStorage.getItem('AI_BRAIN_TOAST_POOL') || '[]');
        if (!Array.isArray(pool) || !pool.length) {
          pool = JSON.parse(sessionStorage.getItem('AI_AUTO_TOAST_POOL_V2') || '[]');
        }
        if (!Array.isArray(pool) || !pool.length) {
          const [bRes, wRes] = await Promise.all([
            fetch('/data/books.json').then(r => r.ok ? r.json() : null).catch(() => null),
            fetch('/data/webinar-recordings.json').then(r => r.ok ? r.json() : null).catch(() => null)
          ]);
          pool = [];
          (bRes?.books || []).forEach(b => {
            const bt = b && (b.shortTitle || b.name || b.heading);
            if (!bt || b.status === 'inactive' || b.isComingSoon || b.is_coming_soon) return;
            const bDom = /dairy|pashu|डेयरी|पशु/i.test(bt + (b.category || '')) ? 'dairy' : (/netsurf|biofit/i.test(bt + (b.category || '')) ? 'netsurf' : (/business|income|कमाई|motiv/i.test(bt + (b.category || '')) ? 'business' : (/health|sugar|joint|स्वास्थ्य/i.test(bt + (b.category || '')) ? 'health' : 'agri')));
            pool.push({ id: 'bk_' + b.id, type: 'book_sell_toast', domain: bDom, enabled: true, title: bt, message: `📘 ${bt} — अभी पढ़ें!`, url: b.landingPage || `/ebooks/book-landing.html?id=${encodeURIComponent(b.id)}` });
          });
          const vids = wRes ? (Array.isArray(wRes) ? wRes : (wRes.videos || wRes.recordings || [])) : [];
          vids.forEach(v => {
            if (!v || !v.title) return;
            const vDom = /dairy|pashu|डेयरी|पशु/i.test(v.title + (v.category || '')) ? 'dairy' : (/motiv|business|income|कमाई|प्रेरणा/i.test(v.title + (v.category || '')) ? 'business' : (/health|sugar|स्वास्थ्य/i.test(v.title + (v.category || '')) ? 'health' : 'agri'));
            pool.push({ id: 'vid_' + (v.id || v.video_id), type: 'video_toast', domain: vDom, enabled: true, title: v.title, message: `🎬 देखें: ${v.title}`, url: `/tube.html?vid=${encodeURIComponent(v.id || v.video_id || '')}` });
          });
        }
        const filtered = pool.filter(t => {
          if (t.enabled === false) return false;
          if (dom && dom !== 'cold_start' && t.domain && t.domain !== dom) return false;
          if (t.id && history[t.id] && history[t.id] > cutoff) return false; // Strict N-day no-repeat
          if (t.type === 'book_sell_toast' && purchased.size) {
            const bid = String(t.id || '').replace(/^bk_/, '').toLowerCase();
            if (purchased.has(bid)) return false;
          }
          return true;
        });
        const pickFrom = filtered.length ? filtered : pool.filter(t => t.enabled !== false && (!t.id || !history[t.id] || history[t.id] <= cutoff));
        if (pickFrom.length) {
          const qIdx = Number(localStorage.getItem('AI_BRAIN_QUEUE_IDX') || 0) % pickFrom.length;
          pill = Object.assign({}, pickFrom[qIdx]);
          localStorage.setItem('AI_BRAIN_QUEUE_IDX', String((qIdx + 1) % pickFrom.length));
          if (uName && pill.message && !pill.message.includes(uName)) {
            pill.message = `नमस्ते ${uName} जी! ${pill.message}`;
          }
        }
      } catch (_) {}
      if (!pill) {
        const pills = brain?.getEngagementToastPills?.();
        if (Array.isArray(pills) && pills.length) pill = pills[0];
      }
      if (!pill) return;
      localStorage.setItem('AI_BRAIN_LAST_TOAST_TS', String(Date.now()));
      localStorage.setItem('AI_BRAIN_DAILY_DATE', todayStr);
      localStorage.setItem('AI_BRAIN_DAILY_COUNT', String(dailyCount + 1));
      if (pill.id) {
        history[pill.id] = Date.now();
        localStorage.setItem('AI_BRAIN_SENT_HISTORY', JSON.stringify(history));
      }
      try {
        const stats = JSON.parse(localStorage.getItem('AI_BRAIN_PUSH_STATS') || '{"manual":0,"auto":0}');
        stats.auto = (stats.auto || 0) + 1;
        localStorage.setItem('AI_BRAIN_PUSH_STATS', JSON.stringify(stats));
        const log = JSON.parse(localStorage.getItem('AI_BRAIN_SENT_LOG') || '[]');
        log.unshift({ user: uName || 'Guest', domain: pill.domain || dom || 'all', mode: 'Auto-Pilot', title: pill.title || pill.message || 'Toast', time: new Date().toLocaleTimeString('hi-IN') });
        localStorage.setItem('AI_BRAIN_SENT_LOG', JSON.stringify(log.slice(0, 50)));
      } catch (_) {}
      const posCss = posKey === 'bottom-right' ? 'bottom:18px;right:18px;' : (posKey === 'top-right' ? 'top:18px;right:18px;' : 'bottom:18px;left:18px;');
      const div = document.createElement('div');
      div.style.cssText = `position:fixed;${posCss}z-index:9999;background:#0f172a;color:#fff;border:1px solid #3b82f6;border-radius:12px;padding:12px 16px;max-width:320px;box-shadow:0 10px 25px rgba(0,0,0,0.4);font-size:0.86rem;display:flex;align-items:center;gap:10px;`;
      div.innerHTML = `<span style="font-size:1.3rem;">${pill.type === 'video_toast' ? '🎬' : '🧠'}</span><div style="flex:1;"><div style="font-weight:700;color:#38bdf8;">${pill.title || 'आपके लिए विशेष'}</div><div style="color:#cbd5e1;font-size:0.8rem;">${pill.message || ''}</div></div>${pill.url ? `<a href="${pill.url}" class="ai-brain-toast-cta" style="background:#2563eb;color:#fff;padding:5px 10px;border-radius:6px;text-decoration:none;font-weight:700;font-size:0.78rem;">देखें</a>` : ''}<button onclick="this.parentElement.remove()" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:1rem;">✕</button>`;
      const cta = div.querySelector('.ai-brain-toast-cta');
      if (cta) {
        cta.addEventListener('click', () => {
          if (window.AarogyamAiProfileBrain) {
            window.AarogyamAiProfileBrain.recordInteraction(pill.type === 'video_toast' ? 'video_toast' : 'toast_click', pill.title || pill.id || 'auto_toast', pill);
          }
        });
      }
      document.body.appendChild(div);
      setTimeout(() => div.remove(), durationMs);
    } catch (_) {}
  }, 6000);
})();
