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

// Central AI Brain Auto-Toast Integration (Strict: max 4/day, N-day no-repeat)
(function initAIBrainAutoToast() {
  if (localStorage.getItem('AI_BRAIN_AUTO_TOAST') === 'false') return;
  const maxPerDay = Number(localStorage.getItem('AI_BRAIN_MAX_PER_DAY') || 4);
  const noRepeatDays = Number(localStorage.getItem('AI_BRAIN_NO_REPEAT_DAYS') || 7);
  const todayStr = new Date().toISOString().slice(0, 10);
  const savedDate = localStorage.getItem('AI_BRAIN_DAILY_DATE');
  let dailyCount = savedDate === todayStr ? Number(localStorage.getItem('AI_BRAIN_DAILY_COUNT') || 0) : 0;
  if (dailyCount >= maxPerDay) return; // Strict daily cap (default 4/day)
  const lastTs = Number(localStorage.getItem('AI_BRAIN_LAST_TOAST_TS') || 0);
  if (Date.now() - lastTs < 900000) return; // 15 min cooldown
  setTimeout(() => {
    try {
      const brain = window.AarogyamIntentBrain || window.UserIntentBrain;
      const state = brain?.getState?.() || {};
      const dom = (state.primary_domain || localStorage.getItem('AI_USER_PRIMARY_DOMAIN') || '').toLowerCase();
      const purchased = new Set((state.purchased_books || []).map(x => String(x).toLowerCase()));
      const uObj = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      const uName = (uObj.full_name || '').trim().split(' ')[0];
      const history = JSON.parse(localStorage.getItem('AI_BRAIN_SENT_HISTORY') || '{}');
      const cutoff = Date.now() - noRepeatDays * 86400000;
      let pill = null;
      try {
        const pool = JSON.parse(localStorage.getItem('AI_BRAIN_TOAST_POOL') || '[]');
        const filtered = pool.filter(t => {
          if (t.enabled === false) return false;
          if (dom && t.domain && t.domain !== dom) return false;
          if (history[t.id] && history[t.id] > cutoff) return false; // Strict N-day no-repeat
          if (t.type === 'book_sell_toast' && purchased.size) {
            const bid = String(t.id || '').replace(/^bk_/, '').toLowerCase();
            if (purchased.has(bid)) return false;
          }
          return true;
        });
        if (filtered.length) {
          const qIdx = Number(localStorage.getItem('AI_BRAIN_QUEUE_IDX') || 0) % filtered.length;
          pill = Object.assign({}, filtered[qIdx]);
          localStorage.setItem('AI_BRAIN_QUEUE_IDX', String((qIdx + 1) % filtered.length));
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
        log.unshift({ user: uName || 'Guest', domain: dom || 'all', mode: 'Auto-Pilot', title: pill.title || pill.message || 'Toast', time: new Date().toLocaleTimeString('hi-IN') });
        localStorage.setItem('AI_BRAIN_SENT_LOG', JSON.stringify(log.slice(0, 50)));
      } catch (_) {}
      const div = document.createElement('div');
      div.style.cssText = 'position:fixed;bottom:18px;left:18px;z-index:9999;background:#0f172a;color:#fff;border:1px solid #3b82f6;border-radius:12px;padding:12px 16px;max-width:320px;box-shadow:0 10px 25px rgba(0,0,0,0.4);font-size:0.86rem;display:flex;align-items:center;gap:10px;';
      div.innerHTML = `<span style="font-size:1.3rem;">🧠</span><div style="flex:1;"><div style="font-weight:700;color:#38bdf8;">${pill.title || 'आपके लिए विशेष'}</div><div style="color:#cbd5e1;font-size:0.8rem;">${pill.message || ''}</div></div>${pill.url ? `<a href="${pill.url}" style="background:#2563eb;color:#fff;padding:5px 10px;border-radius:6px;text-decoration:none;font-weight:700;font-size:0.78rem;">देखें</a>` : ''}<button onclick="this.parentElement.remove()" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:1rem;">✕</button>`;
      document.body.appendChild(div);
      setTimeout(() => div.remove(), 9000);
    } catch (_) {}
  }, 6000);
})();
