/**
 * Follows up a specific lead redirected from Free Lead Generation (/pages/myteam-leads.html)
 * to /pages/myteam-followup.html: filters/checks that contact and opens a warm check-in message.
 */
(function (window, document) {
  'use strict';

  function cleanMob10(v) {
    const d = String(v || '').replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : d;
  }

  function getUserMeta() {
    try {
      const u = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      const p = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}');
      const mob = cleanMob10(localStorage.getItem('user_phone') || localStorage.getItem('sakhi_user_phone') || u.mobile || p.mobile || '');
      const name = u.full_name || p.name || localStorage.getItem('aarogyam_user_name') || 'आरोग्यम साथी';
      return { mobile: mob, name };
    } catch (_) {
      return { mobile: '', name: 'आरोग्यम साथी' };
    }
  }

  function runPendingFollowupSelection() {
    if (window._flFollowupBridgeDone) return true;
    let params = null;
    try { params = new URLSearchParams(window.location.search || ''); } catch (_) { }

    let pending = null;
    try { pending = JSON.parse(localStorage.getItem('AI_PENDING_FOLLOWUP_SELECT') || 'null'); } catch (_) { }

    const targetMob = cleanMob10((params && params.get('select_mobile')) || (pending && pending.mobile) || '');
    const mode = (params && params.get('followup_mode')) || (pending && pending.mode) || '';
    if (!targetMob || (mode !== 'lead_checkin' && !params?.get('select_mobile'))) return false;

    const wrap = document.getElementById('diaryFollowupList');
    const searchEl = document.getElementById('fuUniversalSearchInput');
    if (!wrap || !window.AarogyamETailer || typeof window.AarogyamETailer.handleUniversalFollowupSearch !== 'function') {
      return false;
    }

    window._flFollowupBridgeDone = true;
    try { localStorage.removeItem('AI_PENDING_FOLLOWUP_SELECT'); } catch (_) { }

    // 1. Filter Diary List to that exact mobile so the contact appears at top
    if (typeof window.AarogyamETailer.setFollowupSourceMode === 'function') {
      window.AarogyamETailer.setFollowupSourceMode('diary');
    }
    if (searchEl) searchEl.value = targetMob;
    window.AarogyamETailer.handleUniversalFollowupSearch(targetMob);

    // 2. Select its checkbox cleanly
    setTimeout(() => {
      const cbs = document.querySelectorAll('#diaryFollowupList input.diary-contact-checkbox');
      cbs.forEach(cb => {
        const cardTxt = (cb.closest('.followup-item-card')?.textContent || '');
        if (cardTxt.includes(targetMob) || cbs.length === 1) {
          cb.checked = true;
          const cid = cb.getAttribute('data-id');
          if (cid && typeof window.AarogyamETailer.toggleContactSelect === 'function') {
            window.AarogyamETailer.toggleContactSelect(cid, true);
          }
        }
      });

      // 3. Pre-fill warm non-pushy Check-In Message ("हाल-चाल / क्या आपने वेबसाइट देखी?")
      const subjEl = document.getElementById('hubMainSubjectSelect');
      if (subjEl) {
        subjEl.value = 'custom_msg';
        if (typeof window.AarogyamETailer.handleMainSubjectChange === 'function') {
          window.AarogyamETailer.handleMainSubjectChange('custom_msg');
        }
      }
      const msgBox = document.getElementById('hubCustomMessageInput');
      const customWrap = document.getElementById('hubCustomMsgBox');
      if (customWrap) customWrap.style.display = 'block';
      if (msgBox) {
        const me = getUserMeta();
        msgBox.value =
          `आशा है आप स्वस्थ व कुशल होंगे। आपने आरोग्यम इंडिया की वेबसाइट और जानकारी देखी होगी — क्या आपको किसी विषय में अधिक जानकारी या सहायता चाहिए?\n` +
          `कृपया निःसंकोच बताएं, आपकी सहायता के लिए मैं हमेशा उपलब्ध हूँ।` +
          (me.mobile ? `\n(${me.name} • ${me.mobile})` : '');
        if (typeof window.AarogyamETailer.updateHubPreviewText === 'function') {
          window.AarogyamETailer.updateHubPreviewText();
        }
      }

      const firstCard = document.querySelector('#diaryFollowupList .followup-item-card');
      if (firstCard) {
        firstCard.style.borderColor = '#16a34a';
        firstCard.style.background = '#f0fdf4';
        try { firstCard.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) { }
      }
    }, 180);

    return true;
  }

  function schedule() {
    if (runPendingFollowupSelection()) return;
    let tries = 0;
    const t = setInterval(() => {
      tries++;
      if (runPendingFollowupSelection() || tries > 35) clearInterval(t);
    }, 150);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', schedule);
    } else {
      setTimeout(schedule, 150);
    }
  }
})(window, document);
