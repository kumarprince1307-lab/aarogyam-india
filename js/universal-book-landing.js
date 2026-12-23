
// Audio/TTS Unsupported Banner (Completely Disabled - Zero Intrusive Popups)
function showAarogyamTtsUnsupportedBanner() {
  return; // Silent no-op as per user instruction
}
if (typeof window !== 'undefined') {
  window.showAarogyamTtsUnsupportedBanner = showAarogyamTtsUnsupportedBanner;
}

/* ==========================================================
   AAROGYAM INDIA — UNIVERSAL DYNAMIC BOOK LANDING PAGE JS (PRO V25.0)
   Full Dynamic Engine for ebooks/book-landing.html
   ========================================================== */

(function (window) {
  'use strict';

  let currentBookId = 'BK001';
  let allBooks = [];
  let allLandingPages = [];
  let currentBookData = null;
  let currentLandingData = null;
  let currentZoom = 1;
  let timerInterval = null;

  let pendingAuthCallback = null;

  function isAdminManagedLanding(landing = currentLandingData, book = currentBookData) {
    const bookId = String(landing?.id || book?.id || currentBookId).toUpperCase();
    return landing?.admin_edited === true || book?.admin_edited === true ||
      ['BK017', 'BK019'].includes(bookId);
  }

  // 🛡️ Safe Checkout URL Builder: Guaranteed Referral & Tracking Preservation
  window.buildSafeCheckoutUrl = function(bookId) {
    const p = new URLSearchParams(window.location.search || "");
    p.set('id', bookId || 'BK001');
    const storedRef = localStorage.getItem('aim_referral_id') || localStorage.getItem('session_referral_code');
    const storedRefMob = localStorage.getItem('aim_referral_mobile') || localStorage.getItem('session_referral_mobile');
    if (storedRef && storedRef.toUpperCase() !== 'AI000004' && !p.get('ref') && !p.get('share_id')) {
      p.set('ref', storedRef);
      p.set('share_id', storedRef);
    }
    if (storedRefMob && storedRefMob !== '7974422572' && !p.get('referral_mobile') && !p.get('referral')) {
      p.set('referral_mobile', storedRefMob);
    }
    return `checkout.html?${p.toString()}`;
  };

  // 1. User Registration & Session Checker
  window.isUserRegistered = function() {
    try {
      const user = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      const profile = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}');
      const session = JSON.parse(localStorage.getItem('AI_SESSION') || '{}');
      const directMobile = localStorage.getItem('aim_user_mobile');
      const mobile = user.mobile || user.phone || profile.mobile || profile.phone || session.mobile || directMobile;
      if (mobile && String(mobile).replace(/\D/g, '').length >= 10) {
        return true;
      }
      return Boolean(user.id || profile.id);
    } catch(e) {
      return false;
    }
  };

  window.isUserLoggedIn = window.isUserRegistered;

  // 2. Interactive Login & Registration Modal Popups
  window.openLoginPopup = function(customTitle, customSubtitle, callback) {
    if (typeof window.openGuestLoginModal === 'function') {
      window.openGuestLoginModal(callback, {
        source: 'फ्री डेमो ई-बुक (Demo Reader)',
        title: customTitle,
        subtitle: customSubtitle,
        force: true
      });
      return;
    }
    if (typeof callback === 'function') {
      pendingAuthCallback = callback;
    }
    const overlay = document.getElementById('login-popup-overlay');
    if (overlay) {
      const titleEl = document.getElementById('login-popup-title') || overlay.querySelector('h2');
      const descEl = document.getElementById('login-popup-desc') || overlay.querySelector('p');
      if (titleEl && customTitle) titleEl.textContent = customTitle;
      if (descEl && customSubtitle) descEl.textContent = customSubtitle;
      overlay.style.display = 'flex';
      const input = document.getElementById('login-mobile');
      if (input) setTimeout(() => input.focus(), 120);
    }
  };

  window.closeLoginPopup = function() {
    const overlay = document.getElementById('login-popup-overlay');
    if (overlay) overlay.style.display = 'none';
  };

  window.checkUserLogin = async function() {
    const input = document.getElementById('login-mobile');
    const raw = input ? input.value.trim() : '';
    const cleanMobile = raw.replace(/\D/g, '').slice(-10);
    if (!cleanMobile || cleanMobile.length < 10) {
      alert('कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।');
      return;
    }

    try {
      let userData = null;

      // Query database strictly — never create fake local login without verified profile
      const db = window.supabaseClient || window.supabase || window.dbClient;
      if (db) {
        try {
          const { data } = await db.from('profiles').select('*').eq('mobile', cleanMobile).order('is_active', { ascending: false }).order('created_at', { ascending: false }).limit(1);
          if (data && data.length > 0 && data[0].id) {
            userData = { ...data[0], mobile: cleanMobile, phone: cleanMobile };
          }
        } catch(e) {}
      }

      if (!userData) {
        if (typeof window.syncLoginDeviceToCloud === 'function') {
        window.syncLoginDeviceToCloud(userData, cleanMobile);
      }

      window.closeLoginPopup();
        if (typeof window.openGuestLoginModal === 'function') {
          window.openGuestLoginModal(pendingAuthCallback, { force: true, prefillMobile: cleanMobile });
          pendingAuthCallback = null;
        } else {
          alert('⚠️ यह नंबर पंजीकृत नहीं है या सर्वर से संपर्क नहीं हो सका। कृपया पहले पंजीकरण पूरा करें।');
        }
        return;
      }

      localStorage.setItem('AI_USER', JSON.stringify(userData));
      localStorage.setItem('AI_PROFILE', JSON.stringify(userData));
      localStorage.setItem('aim_user_mobile', cleanMobile);
      localStorage.setItem('AI_SESSION', JSON.stringify({
        userId: userData.id,
        user_id: userData.id,
        mobile: cleanMobile,
        name: userData.full_name || 'किसान मित्र',
        share_id: userData.share_id || '',
        loginTime: new Date().toISOString(),
        active: true
      }));

      if (typeof window.syncLoginDeviceToCloud === 'function') {
        window.syncLoginDeviceToCloud(userData, cleanMobile);
      }

      window.closeLoginPopup();
      window.updateAuthStatusUI();

      if (typeof pendingAuthCallback === 'function') {
        const cb = pendingAuthCallback;
        pendingAuthCallback = null;
        cb();
      } else {
        const toast = document.getElementById('cart-toast-notif');
        const msg = document.getElementById('cart-toast-msg');
        if (toast && msg) {
          msg.textContent = `🎉 स्वागत है, ${userData.full_name || 'किसान मित्र'} जी!`;
          toast.style.opacity = '1';
          toast.style.transform = 'translateY(0)';
          setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateY(-30px)'; }, 2800);
        }
      }
    } catch(err) {
      console.error('Login error:', err);
      alert('लॉगिन करने में समस्या आई, कृपया पुनः प्रयास करें।');
    }
  };

  window.logoutUser = function() {
    try {
      if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.logoutPurge === 'function') {
        window.AarogyamTeamSecurity.logoutPurge();
      }
      window.dispatchEvent(new CustomEvent('ai:user-logged-out'));
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (
          k.startsWith('AI_TEAM_SECURITY_UNLOCKED_') ||
          k.startsWith('AI_TEAM_SECURITY_DEVICE_') ||
          k.startsWith('AI_TEAM_SECURITY_TIME_') ||
          k.startsWith('AI_TEAM_SECURITY_VAULT_') ||
          k.startsWith('AI_TEAM_SECURITY_BOUND_') ||
          k.startsWith('AI_AUTH_DEV_')
        )) {
          localStorage.removeItem(k);
        }
      }
    } catch (_) {}
    const keysToRemove = [
      'AI_USER', 'AI_PROFILE', 'AI_SESSION', 'aim_user_mobile', 'aim_user_name',
      'user_mobile', 'user_name', 'user_phone', 'user_id', 'profile_id',
      'aarogyam_user_registered', 'aarogyam_user_phone', 'aarogyam_user_name',
      'aoi_user_session', 'current_user', 'CURRENT_USER', 'AI_LOGIN_STATUS',
      'supabase.auth.token', 'sb-access-token', 'sb-refresh-token',
      'wb_registered', 'wb_user_phone', 'wb_user_name'
    ];
    keysToRemove.forEach(k => {
      try { localStorage.removeItem(k); } catch(e) {}
      try { sessionStorage.removeItem(k); } catch(e) {}
    });

    if (window.V1_SESSION && typeof window.V1_SESSION.logout === 'function') {
      try { window.V1_SESSION.logout(); return; } catch(e) {}
    }

    if (typeof window.updateAuthStatusUI === 'function') {
      window.updateAuthStatusUI();
    }
    alert('आप सफलतापूर्वक लॉग आउट हो चुके हैं।');
    window.location.reload();
  };

  window.updateAuthStatusUI = function() {
    const isLogged = window.isUserRegistered();
    const loginBtn = document.getElementById('mobile-login-btn');
    const logoutBtn = document.getElementById('mobile-logout-btn');
    const headerLoginBtn = document.getElementById('header-login-btn');
    const headerUserBtn = document.getElementById('header-user-btn');
    const headerUserName = document.getElementById('header-user-name');
    const nameEl = document.getElementById('menuUserName');
    const phoneEl = document.getElementById('mobileUserPhone');
    const memberStatus = document.getElementById('mobileMemberStatus');

    if (isLogged) {
      let displayName = 'प्रिय पाठक';
      let displayPhone = '';
      try {
        const user = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || '{}');
        displayPhone = user.mobile || user.phone || localStorage.getItem('aim_user_mobile') || '';
        displayName = user.full_name || user.name || 'प्रिय पाठक';
        if (memberStatus) memberStatus.textContent = user.is_subscriber ? 'VIP Pro Member' : 'Active Reader';
      } catch(e) {}

      if (nameEl) nameEl.textContent = displayName;
      if (phoneEl) phoneEl.textContent = displayPhone ? `(${displayPhone})` : '';
      if (loginBtn) loginBtn.style.display = 'none';
      if (logoutBtn) logoutBtn.style.display = 'flex';
      if (headerLoginBtn) headerLoginBtn.style.display = 'none';
      if (headerUserBtn) {
        headerUserBtn.style.display = 'inline-flex';
        if (headerUserName) headerUserName.textContent = displayName.split(' ')[0] || 'प्रोफाइल';
      }
    } else {
      if (nameEl) nameEl.textContent = 'प्रिय पाठक';
      if (phoneEl) phoneEl.textContent = '';
      if (memberStatus) memberStatus.textContent = 'Free Reader';
      if (loginBtn) loginBtn.style.display = 'flex';
      if (logoutBtn) logoutBtn.style.display = 'none';
      if (headerLoginBtn) headerLoginBtn.style.display = 'inline-flex';
      if (headerUserBtn) headerUserBtn.style.display = 'none';
    }
  };

  window.checkBookDemoAvailability = function(bookId) {
    const rawId = (bookId || currentBookData?.id || currentBookId || 'BK001').toUpperCase().trim();
    const demoId = rawId.startsWith('DEMO') ? rawId : ('DEMO-' + rawId);

    // 1. Check in allBooks
    if (Array.isArray(allBooks) && allBooks.some(b => b && b.id && b.id.toUpperCase() === demoId)) {
      return true;
    }

    // 2. Check in custom / studio books
    try {
      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      if (customBooks.some(b => b && b.id && b.id.toUpperCase() === demoId)) return true;
      const freeDemoBooks = JSON.parse(localStorage.getItem('AAROGYAM_FREE_DEMO_BOOKS') || '[]');
      if (freeDemoBooks.some(b => b && b.id && b.id.toUpperCase() === demoId)) return true;
    } catch (e) {}

    // 3. Check in landing pages
    if (Array.isArray(allLandingPages) && allLandingPages.some(p => p && p.id && p.id.toUpperCase() === demoId)) {
      return true;
    }

    // 4. Check if active book or landing has demo PDF or dedicated demo reader page ranges
    const b = currentBookData || {};
    const l = currentLandingData || {};
    if ((b.demoPdf && b.demoPdf.trim()) || (l.demoPdf && l.demoPdf.trim())) return true;
    if ((b.freePdf && b.freePdf.trim()) || (l.freePdf && l.freePdf.trim())) return true;
    if ((b.demo_reader_pages && b.demo_reader_pages.trim()) || (l.demo_reader_pages && l.demo_reader_pages.trim())) return true;

    return false;
  };

  window.showNoDemoNotification = function() {
    const previewSec = document.getElementById('sec-sample-book') || document.getElementById('preview-gallery-grid') || document.getElementById('sec-book-preview') || document.getElementById('sec_preview');
    if (previewSec) {
      previewSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const origShadow = previewSec.style.boxShadow;
      previewSec.style.boxShadow = '0 0 35px rgba(22,163,74,0.6)';
      setTimeout(() => { previewSec.style.boxShadow = origShadow; }, 2200);
      return;
    }

    let toast = document.getElementById('aoi-no-demo-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'aoi-no-demo-toast';
      toast.style.cssText = 'position:fixed; top:20px; left:50%; transform:translateX(-50%) translateY(-20px); background:#0f172a; color:#ffffff; border:2px solid #f59e0b; border-radius:14px; padding:14px 20px; box-shadow:0 12px 35px rgba(0,0,0,0.55); z-index:999999; display:flex; align-items:center; gap:12px; max-width:92%; width:440px; opacity:0; transition:all 0.35s cubic-bezier(0.16, 1, 0.3, 1); pointer-events:auto;';
      toast.innerHTML = `
        <div style="width:38px;height:38px;border-radius:10px;background:rgba(245,158,11,0.2);color:#fbbf24;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;border:1px solid rgba(245,158,11,0.4);">
          📖
        </div>
        <div style="flex:1;">
          <div style="font-size:0.92rem;font-weight:800;color:#fef08a;line-height:1.35;margin-bottom:2px;">
            इस पुस्तक का डेमो उपलब्ध नहीं है
          </div>
          <div style="font-size:0.8rem;font-weight:600;color:#e2e8f0;line-height:1.4;">
            कृपया नीचे पुस्तक का लाइव <strong>प्रीव्यू (Preview)</strong> देखें।
          </div>
        </div>
        <button type="button" onclick="this.parentElement.style.opacity='0';this.parentElement.style.transform='translateX(-50%) translateY(-20px)';" style="background:transparent;border:none;color:#94a3b8;font-size:20px;cursor:pointer;padding:0 4px;line-height:1;">&times;</button>
      `;
      document.body.appendChild(toast);
    }

    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateX(-50%) translateY(0)';
    });

    setTimeout(() => {
      if (toast) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(-20px)';
      }
    }, 4500);
  };

  window.openDemoReaderWithAuth = function(bookId, demoPages) {
    const rawTarget = (bookId || currentBookData?.id || currentBookId || 'BK001').toUpperCase().trim();

    // 🛡️ VIP Subscriptions do not use PDF reader; smoothly scroll down to preview showcase
    if (rawTarget.startsWith('SUB') || currentBookData?.book_type === 'subscription') {
      window.showNoDemoNotification();
      return;
    }

    // Check if book has a demo available; if not, show message and preview
    if (!window.checkBookDemoAvailability(rawTarget)) {
      window.showNoDemoNotification();
      return;
    }

    let demoTarget = rawTarget;
    if (!rawTarget.startsWith('DEMO') && !rawTarget.startsWith('FREE') && !rawTarget.startsWith('BONUS')) {
      demoTarget = 'DEMO-' + rawTarget;
    }
    const isInEbooks = window.location.pathname.includes('/ebooks/');
    const readerBase = isInEbooks ? 'reader.html' : '/ebooks/reader.html';
    let readerDemoUrl = `${readerBase}?book=${encodeURIComponent(demoTarget)}&demo=1`;
    let cleanPages = (demoPages || currentLandingData?.demo_reader_pages || currentBookData?.demo_reader_pages || '').trim();
    if (!cleanPages) {
      if (rawTarget.includes('BK015')) cleanPages = '1-23';
      else if (rawTarget.includes('BK016')) cleanPages = '1-15';
    }
    if (cleanPages) {
      readerDemoUrl += `&pages=${encodeURIComponent(cleanPages)}`;
    }

    if (!window.isUserRegistered()) {
      window.openLoginPopup(
        'डेमो रीडर एक्सेस',
        '📖 सचित्र डेमो रीडर व ऑडियो सुनने के लिए कृपया अपना 10 अंकों का मोबाइल नंबर दर्ज करें:',
        () => {
          window.location.href = readerDemoUrl;
        }
      );
      return;
    }

    window.location.href = readerDemoUrl;
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__AI_PWA_PROMPT = e;
    try { window.dispatchEvent(new CustomEvent('ai:pwa-prompt-ready')); } catch (_) {}
  });

  const existingGlobalInstall = (typeof window.triggerPwaInstall === 'function') ? window.triggerPwaInstall : null;
  window.triggerPWAInstall = function() {
    if (existingGlobalInstall) {
      return existingGlobalInstall();
    }
    const promptObj = window.__AI_PWA_PROMPT;
    if (promptObj) {
      promptObj.prompt();
      promptObj.userChoice.then((choice) => {
        if (choice && choice.outcome === 'accepted') {
          try { localStorage.setItem('AI_PWA_INSTALLED', 'true'); } catch(e) {}
        }
        window.__AI_PWA_PROMPT = null;
      });
    } else {
      const ua = navigator.userAgent || '';
      const isInApp = /FBAN|FBAV|Instagram/i.test(ua);
      const isIos = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
      if (isInApp) {
        alert('📲 Facebook / Instagram ऐप में सीधा इंस्टॉल नहीं होता। ऊपर 3 डॉट्स (⋮) से "Open in Chrome" चुनें, फिर 1 क्लिक में इंस्टॉल करें!');
      } else if (isIos) {
        alert('📲 Aarogyam App को iPhone/iPad पर जोड़ने के लिए नीचे Share बटन (⎋) दबाएँ और "Add to Home Screen" चुनें।');
      } else {
        alert('📱 Aarogyam App को इंस्टॉल करने के लिए ब्राउज़र के 3 डॉट्स (⋮) पर क्लिक करें और "Install app" या "Add to Home screen" चुनें।');
      }
    }
  };
  if (!window.triggerPwaInstall) {
    window.triggerPwaInstall = window.triggerPWAInstall;
  }

  window.toggleMenu = function() {
    const menu = document.getElementById('sideMenu');
    const overlay = document.getElementById('sideMenuOverlay');
    if (menu) menu.classList.toggle('active');
    if (overlay) overlay.classList.toggle('active');
    window.updateAuthStatusUI();
  };

  // Universal Smart Book Sharing Handler (Available globally)
  window.handleUniversalBookShare = function(e) {
    if (e) {
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (typeof e.preventDefault === 'function') e.preventDefault();
    }

    const urlParams = new URLSearchParams(window.location.search);
    const bId = (currentBookData?.id || currentBookId || urlParams.get('id') || 'BK001').toUpperCase();
    const l = currentLandingData || {};
    const hero = l.hero || {};
    const b = currentBookData || {};
    const title = l.og_title || hero.title || b.heading || b.name || document.title || 'Aarogyam India eBook';

    // 1. Resolve User Share / Affiliate ID
    let userShareId = 'AI000004';
    try {
      const userObj = JSON.parse(localStorage.getItem('AI_USER') || '{}');
      if (userObj && userObj.share_id && /^AI[A-Z0-9]{4,10}$/i.test(String(userObj.share_id).trim())) {
        userShareId = String(userObj.share_id).trim().toUpperCase();
      }
    } catch (err) {}

    // 2. Resolve Smart Serverless Share URL
    const origin = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : 'https://aarogyamindia.online';
    const shareUrl = `${origin}/api/share?id=${encodeURIComponent(bId)}&share_id=${encodeURIComponent(userShareId)}`;

    // 3. Resolve Custom Promo Text
    const customPromo = (l.whatsapp_share_message || l.whatsapp_share_text || '').trim();
    const promoText = customPromo 
      ? `${customPromo}\n\n👉 अभी पुस्तक देखें और ऑर्डर करें:\n${shareUrl}`
      : `🌾 *${title}*\n${hero.subtitle || hero.description || 'सम्पूर्ण वैज्ञानिक एवं Practical समाधान।'}\n\n👉 विशेष छूट पर अभी देखें:\n${shareUrl}`;

    // 4. Native Share Trigger (Mobile / Supported Browsers)
    if (navigator.share) {
      const shareData = { title: title };
      if (promoText.includes(shareUrl)) {
        shareData.text = promoText;
      } else {
        shareData.text = promoText;
        shareData.url = shareUrl;
      }
      navigator.share(shareData).catch((err) => {
        if (err && err.name !== 'AbortError') {
          const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
          const waUrl = isMobile 
            ? `https://api.whatsapp.com/send?text=${encodeURIComponent(promoText)}` 
            : `https://web.whatsapp.com/send?text=${encodeURIComponent(promoText)}`;
          window.open(waUrl, '_blank');
        }
      });
      return;
    }

    // 5. Fallback for Desktop without Native Share API
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const waUrl = isMobile 
      ? `https://api.whatsapp.com/send?text=${encodeURIComponent(promoText)}` 
      : `https://web.whatsapp.com/send?text=${encodeURIComponent(promoText)}`;

    // Show visual confirmation toast
    const toast = document.getElementById('cart-toast-notif');
    const toastMsg = document.getElementById('cart-toast-msg');
    if (toast && toastMsg) {
      toastMsg.textContent = isMobile ? '📲 WhatsApp शेयर खुल रहा है...' : '📋 शेयर लिंक व संदेश कॉपी हो गया!';
      toast.style.opacity = '1';
      toast.style.transform = 'translateY(0)';
      toast.style.pointerEvents = 'auto';
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-30px)';
        toast.style.pointerEvents = 'none';
      }, 3000);
    }

    if (navigator.clipboard) {
      navigator.clipboard.writeText(promoText).catch(() => {});
    }

    const win = window.open(waUrl, '_blank');
    if (!win || win.closed || typeof win.closed === 'undefined') {
      window.location.href = waUrl;
    }
  };

  async function init() {
    extractQueryParameters();
    window.updateAuthStatusUI();
    await loadBookAndLandingData();
    try { applyThemeColors(); } catch(e) { console.warn('applyThemeColors error:', e); }
    try { applyDynamicSectionOrdering(); } catch(e) { console.warn('applyDynamicSectionOrdering error:', e); }
    try { renderAllSections(); } catch(e) { console.warn('renderAllSections error:', e); }
    try { renderKpiHighlights(); } catch(e) { console.warn('renderKpiHighlights error:', e); }
    try { renderCountdownTimer(); } catch(e) { console.warn('renderCountdownTimer error:', e); }
    try { renderMultiVideos(); } catch(e) { console.warn('renderMultiVideos error:', e); }
    try { renderPinchZoomLightbox(); } catch(e) { console.warn('renderPinchZoomLightbox error:', e); }
    try { renderSuggestedBooksSection(); } catch(e) { console.warn('renderSuggestedBooksSection error:', e); }
    try { renderCustomCustomerReviews(); } catch(e) { console.warn('renderCustomCustomerReviews error:', e); }
    try { renderVipPerkSection(); } catch(e) { console.warn('renderVipPerkSection error:', e); }
    try { renderCustomStickyBar(); } catch(e) { console.warn('renderCustomStickyBar error:', e); }
    try { renderDynamicOpenGraph(); } catch(e) { console.warn('renderDynamicOpenGraph error:', e); }
    try { bindInteractiveEvents(); } catch(e) { console.warn('bindInteractiveEvents error:', e); }
    try { renderFaqSection(); } catch(e) { console.warn('renderFaqSection error:', e); }
    try { renderBookDetails(); } catch(e) {}
    try { renderBookBundleCarousel(); } catch(e) { console.warn('renderBookDetails error:', e); }
    try { renderFinalBuySection(); } catch(e) { console.warn('renderFinalBuySection error:', e); }
    try { initLandingPageAutoplay(); } catch(e) { console.warn('initLandingPageAutoplay error:', e); }
    try {
      if (typeof window.initAdsLeadGateway === 'function') {
        const hero = currentLandingData?.hero || {};
        window.initAdsLeadGateway({
          title: hero.heading || currentBookData?.heading || currentBookData?.title || 'आरोग्यम डिजिटल ई-बुक गाइड',
          subtitle: hero.sub_heading || currentBookData?.subtitle || 'रोग व कीट पहचान एवं 100% सटीक वैज्ञानिक समाधान!',
          coverImage: hero.cover_image || currentBookData?.cover || currentBookData?.thumbnail || '/images/books/kharif-master-guide-2026-cover.webp',
          badgeText: '🌾 विशेष कृषि समाधान — आरोग्यम इंडिया',
          ads_mode_enabled: (currentLandingData?.ads_mode_enabled === false || String(currentLandingData?.ads_mode_enabled) === 'false') ? false : Boolean(currentLandingData?.ads_mode_enabled || currentLandingData?.ads_gateway_enabled),
          ads_gateway_enabled: (currentLandingData?.ads_gateway_enabled === false || String(currentLandingData?.ads_gateway_enabled) === 'false') ? false : Boolean(currentLandingData?.ads_gateway_enabled)
        });
      }
    } catch(e) { console.warn('initAdsLeadGateway error:', e); }
    try { enforceHiddenSections(); } catch(e) { console.warn('enforceHiddenSections error:', e); }
    try { window.updateAuthStatusUI(); } catch(e) { console.warn('updateAuthStatusUI error:', e); }
    // Fade out and remove dynamic book loading overlay once all sections are rendered
    try {
      const loader = document.getElementById('blp-dynamic-loader-overlay');
      if (loader) {
        loader.style.opacity = '0';
        loader.style.visibility = 'hidden';
        setTimeout(() => { if (loader.parentNode) loader.remove(); }, 300);
      }
    } catch(e) {}
  }

  function initLandingPageAutoplay() {
    const l = currentLandingData || {};
    const b = currentBookData || {};
    const audioLayer = l.audio_layer || b.audio_layer || {};
    const isFbOrInApp = /FBAN|FBAV|Instagram|Line|Twitter|MicroMessenger/i.test(navigator.userAgent || '');
    const hasTtsSupport = ('speechSynthesis' in window) && !isFbOrInApp;

    const isVideoAutoplayAdmin = Boolean(l.video_autoplay || l.videoAutoPlay || l.video?.autoplay || (Array.isArray(l.videos) && l.videos[0]?.autoplay));
    const isAudioAutoplayAdmin = Boolean(l.audio_autoplay !== false && (l.audioAutoPlay !== false) && (audioLayer.autoplay !== false));

    // If Video Autoplay is active (either chosen or fallback from missing TTS),
    // skip Audio Autoplay to avoid overlap and noise clash!
    if (isVideoAutoplayAdmin || (isAudioAutoplayAdmin && !hasTtsSupport)) {
      return;
    }

    if (!isAudioAutoplayAdmin) return;

    const hasAudio = audioLayer.enabled !== false && (audioLayer.mp3_url || audioLayer.tts_text || audioLayer.story_text || audioLayer.title || b.hasAudioBook || b.audioNarrationAvailable);
    if (!hasAudio) return;

    // Show floating pill if available
    const floatPill = document.getElementById('aoi-floating-audio-pill');
    if (floatPill) {
      floatPill.style.display = 'flex';
      floatPill.style.cursor = 'pointer';
    }

    const tryAutoPlay = () => {
      if (!ublAudioPlaying && !window._ublAudioUserStopped && typeof window.startUblLandingAudio === 'function') {
        try { window.startUblLandingAudio(); } catch(e) {}
      }
    };

    // 1. Immediate attempt
    setTimeout(tryAutoPlay, 300);

    // 2. Fallback on first user interaction anywhere (scroll, touch, click, pointer)
    const interactionEvents = ['scroll', 'touchstart', 'touchend', 'click', 'pointerdown', 'keydown'];
    const onUserInteraction = () => {
      tryAutoPlay();
      if (ublAudioPlaying) {
        interactionEvents.forEach(evt => window.removeEventListener(evt, onUserInteraction));
      }
    };

    interactionEvents.forEach(evt => {
      window.addEventListener(evt, onUserInteraction, { once: true, passive: true });
    });
  }

  function extractQueryParameters() {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get('id') || params.get('ID') || params.get('book') || params.get('book_id') || params.get('bookId');
    const slugParam = params.get('slug');

    if (idParam) {
      currentBookId = idParam.trim().toUpperCase();
    } else if (slugParam) {
      currentBookId = slugParam.trim().toLowerCase();
    }
    window.currentBookId = currentBookId;
  }

  // Universal Image Resolver for /ebooks/ and root deployment environments
  window.resolveImageSrc = function(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('blob:')) {
      return trimmed;
    }
    const clean = trimmed.replace(/^(\.\.\/|\/)+/, '');
    const isEbooksSubdir = window.location.pathname.includes('/ebooks/');
    const resolved = (isEbooksSubdir ? '../' : '/') + clean;
    const assetPath = clean.split(/[?#]/, 1)[0];
    const assetVersion = currentLandingData?.updated_at || currentBookData?.updated_at;

    // Admin uploads overwrite stable paths, so use the saved book revision as the cache key.
    if (assetVersion && /^images\/(books|banners)\//i.test(assetPath)) {
      const hashIndex = resolved.indexOf('#');
      const assetUrl = hashIndex === -1 ? resolved : resolved.slice(0, hashIndex);
      const hash = hashIndex === -1 ? '' : resolved.slice(hashIndex);
      const separator = assetUrl.includes('?') ? '&' : '?';
      return `${assetUrl}${separator}book_updated=${encodeURIComponent(assetVersion)}${hash}`;
    }

    return resolved;
  };


  // Universal Self-Healing Image Error Handler
  window.handleImageError = function(img) {
    if (!img) return;
    const currentSrc = img.getAttribute('src') || '';
    if (!currentSrc || currentSrc === '') return;

    // Check if this is a section banner or optional image
    const isSectionBanner = img.classList.contains('ubl-section-banner-img') ||
      img.id === 'ubl-audio-section-banner-img' ||
      img.id === 'preview-banner-img' ||
      img.id === 'vip-banner-img' ||
      img.id === 'hero-banner-img' ||
      img.classList.contains('hero-banner-bg');

    if (!img.dataset.retryCount) img.dataset.retryCount = '0';
    let retries = parseInt(img.dataset.retryCount, 10);

    if (retries >= 2) {
      if (isSectionBanner) {
        img.style.display = 'none';
        const wrap = img.closest('.ubl-section-banner-wrap') ||
          document.getElementById('ubl-audio-section-banner-wrap') ||
          document.getElementById('preview-banner-wrap');
        if (wrap) wrap.style.display = 'none';
      } else if (img.id === 'hero-book-cover' || img.classList.contains('hero-book-cover') || img.id === 'sticky-thumb-img') {
        img.src = '/images/books/kharif-master-guide-2026-cover.webp';
      }
      return;
    }

    img.dataset.retryCount = String(retries + 1);

    if (retries === 0) {
      if (currentSrc.startsWith('../')) {
        img.src = '/' + currentSrc.replace(/^\.\.\//, '');
      } else if (currentSrc.startsWith('/')) {
        img.src = '../' + currentSrc.replace(/^\//, '');
      } else {
        img.src = '../' + currentSrc;
      }
    } else if (retries === 1) {
      img.src = currentSrc.replace(/^(\.\.\/|\/)+/, '');
    }
  };

  function deepMergeSafe(target, source) {
    if (!source || typeof source !== 'object') return target;
    if (!target || typeof target !== 'object') return source;
    const result = Array.isArray(target) ? [...target] : { ...target };
    Object.keys(source).forEach(key => {
      const sVal = source[key];
      const tVal = target[key];
      if (sVal === undefined || sVal === null) {
        return;
      }
      if (typeof sVal === 'object' && !Array.isArray(sVal)) {
        result[key] = deepMergeSafe(tVal || {}, sVal);
      } else if (Array.isArray(sVal)) {
        result[key] = sVal;
      } else {
        result[key] = sVal;
      }
    });
    return result;
  }

  async function safeFetchJson(url) {
    const cleanUrl = url.replace(/^(\.\.\/|\/)+/, '');
    const isEbooksSubdir = window.location.pathname.includes('/ebooks/');
    const primaryPath = isEbooksSubdir ? `../${cleanUrl}` : `/${cleanUrl}`;
    const fallbackPath = isEbooksSubdir ? `/${cleanUrl}` : `../${cleanUrl}`;
    const isBookConfig = cleanUrl === 'data/books.json' || cleanUrl === 'data/universal-book-landing-pages.json';

    const cacheKey = `AOI_CACHE_${cleanUrl.replace(/[^a-zA-Z0-9]/g, '_')}`;

    const maxStaleTime = isBookConfig ? 5000 : 90000;
    // 1. High-speed Stale-While-Revalidate (SWR): 0ms instant mobile load from cache
    try {
      const cached = sessionStorage.getItem(cacheKey) || localStorage.getItem(cacheKey);
      if (cached) {
        const item = JSON.parse(cached);
        if (item && item.data) {
          // If cached data is fresh enough, return immediately for instant render!
          if (Date.now() - item.time < maxStaleTime) {
            return item.data;
          }
          // Revalidate in background if older
          const bucket = isBookConfig ? Math.floor(Date.now() / 10000) : Math.floor(Date.now() / 120000);
          fetch(`${primaryPath}?v=${bucket}`).then(r => r.ok ? r.json() : null).then(fresh => {
            if (fresh) {
              try {
                const payload = JSON.stringify({ data: fresh, time: Date.now() });
                sessionStorage.setItem(cacheKey, payload);
                localStorage.setItem(cacheKey, payload);
              } catch(e) {}
            }
          }).catch(() => {});
          if (!isBookConfig) return item.data;
        }
      }
    } catch (e) {}

    // 2. High-speed CDN/Browser caching with dynamic time bucket
    const cacheBucket = isBookConfig ? Math.floor(Date.now() / 10000) : Math.floor(Date.now() / 120000);
    const candidates = [
      `${primaryPath}?v=${cacheBucket}`,
      `${fallbackPath}?v=${cacheBucket}`,
      primaryPath
    ];

    for (const c of candidates) {
      try {
        const res = await fetch(c);
        if (res.ok) {
          const json = await res.json();
          try {
            const payload = JSON.stringify({ data: json, time: Date.now() });
            sessionStorage.setItem(cacheKey, payload);
            localStorage.setItem(cacheKey, payload);
          } catch(e) {}
          return json;
        }
      } catch (e) {}
    }

    return null;
  }

  async function loadBookAndLandingData() {
    // 1. Concurrent Fetch fresh live data from data/books.json and data/universal-book-landing-pages.json
    try {
      const [booksJson, lpJson] = await Promise.all([
        safeFetchJson('data/books.json'),
        safeFetchJson('data/universal-book-landing-pages.json')
      ]);
      if (booksJson && Array.isArray(booksJson.books)) {
        allBooks = booksJson.books;
      }
      if (lpJson && Array.isArray(lpJson.bookLandingPages)) {
        allLandingPages = lpJson.bookLandingPages;
      }
    } catch (e) {}

    // Check custom books in localStorage (only add if not existing in allBooks)
    try {
      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      if (Array.isArray(customBooks)) {
        customBooks.forEach(cb => {
          if (!cb || !cb.id) return;
          const idx = allBooks.findIndex(x => x.id && x.id.toUpperCase() === cb.id.toUpperCase());
          if (idx < 0) allBooks.unshift(cb);
        });
      }
    } catch (e) {}

    // Check localStorage admin changes and merge ONLY if strictly newer than server JSON
    try {
      const stored = localStorage.getItem('AAROGYAM_BOOK_LANDING_PAGES');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          parsed.forEach(item => {
            if (!item || !item.id) return;
            const idx = allLandingPages.findIndex(p => p.id && p.id.toUpperCase() === item.id.toUpperCase());
            const jsonPage = idx >= 0 ? allLandingPages[idx] : null;
            if (!jsonPage) {
              allLandingPages.push(item);
            } else if (!jsonPage.updated_at || (item.updated_at && (new Date(item.updated_at) > new Date(jsonPage.updated_at)))) {
              allLandingPages[idx] = deepMergeSafe(allLandingPages[idx], item);
            }
          });
        }
      }
    } catch (e) {}

    // 4. Resolve Landing Page Data FIRST (by query key / slug)
    const qKey = (currentBookId || 'BK001').trim().toUpperCase();
    const qSlug = (currentBookId || 'BK001').trim().toLowerCase();

    currentLandingData = allLandingPages.find(p => 
      (p.id && p.id.trim().toUpperCase() === qKey) || 
      (p.slug && p.slug.trim().toLowerCase() === qSlug)
    );

    if (!currentLandingData) {
      const bookInLib = allBooks.find(b => 
        (b.id && b.id.trim().toUpperCase() === qKey) ||
        (b.slug && b.slug.trim().toLowerCase() === qSlug)
      );
      if (bookInLib) {
        currentLandingData = {
          id: bookInLib.id,
          slug: bookInLib.slug || bookInLib.id.toLowerCase(),
          category: bookInLib.category || 'Agriculture',
          status: bookInLib.status || 'active',
          theme_primary: '#2E7D32',
          theme_dark: '#1B5E20',
          cover_effect: '3d_float',
          hero: {
            tag: '🌾 Agriculture Practical Guide',
            title: bookInLib.heading || bookInLib.name || 'ई-बुक प्रैक्टिकल गाइड',
            subtitle: bookInLib.subtitle || '',
            description: bookInLib.description || 'सम्पूर्ण प्रैक्टिकल जानकारी।',
            mrp: bookInLib.mrp || 299,
            offer_price: bookInLib.offerPrice || 99,
            offer_badge: 'Launch Offer',
            rating_score: '4.9',
            rating_count: '120+ Ratings',
            cover_image: bookInLib.cover || bookInLib.thumbnail || '/images/books/kharif-master-guide-2026-cover.webp',
            banner_image: bookInLib.banner || '/images/banners/kharif-master-guide-2026-hero-banner.webp',
            features: (bookInLib.features && bookInLib.features.length > 0)
              ? bookInLib.features.map(f => typeof f === 'string' ? { icon: 'fa-book-open', text: f } : f)
              : ((bookInLib.id === 'BK018' || (bookInLib.category || '').toLowerCase().includes('business'))
                ? [
                    { icon: 'fa-book-open', text: '120 पेज की सम्पूर्ण गाइड' },
                    { icon: 'fa-bolt', text: '60+ घर बैठे कमाई के तरीके' },
                    { icon: 'fa-globe', text: '150+ वेरिफाइड वेबसाइट्स लिस्ट' },
                    { icon: 'fa-gift', text: 'फ्री बोनस PDF व WhatsApp हेल्प' }
                  ]
                : [
                    { icon: 'fa-seedling', text: `${bookInLib.totalPages || 120}+ रंगीन पेज` },
                    { icon: 'fa-camera', text: '300+ फोटो' },
                    { icon: 'fa-flask', text: 'स्प्रे साइंस' },
                    { icon: 'fa-gift', text: 'Free Bonus' }
                  ])
          }
        };
      } else if (qKey.startsWith('DEMO-') || qKey.startsWith('DEMO_') || qKey.startsWith('FREE-') || qKey.startsWith('BONUS-')) {
        const parentKey = qKey.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '').trim().toUpperCase();
        const parentLanding = allLandingPages.find(p => p.id && p.id.trim().toUpperCase() === parentKey);
        const parentBook = allBooks.find(b => b.id && b.id.trim().toUpperCase() === parentKey);
        if (parentLanding || parentBook) {
          const baseData = parentLanding ? JSON.parse(JSON.stringify(parentLanding)) : {};
          const baseHero = baseData.hero || {};
          currentLandingData = {
            ...baseData,
            id: qKey,
            slug: qKey.toLowerCase(),
            book_type: 'demo',
            isDemo: true,
            targetMainBook: parentKey,
            hero: {
              ...baseHero,
              tag: baseHero.tag || '🌾 Agriculture Practical Guide (Demo)',
              title: (baseHero.title || parentBook?.heading || parentBook?.name || parentKey) + ' (Free Demo)',
              cover_image: baseHero.cover_image || parentBook?.cover || parentBook?.thumbnail || `/images/books/${parentKey.toLowerCase()}-cover.webp`,
              banner_image: baseHero.banner_image || parentBook?.banner || `/images/banners/${parentKey.toLowerCase()}-hero-banner.webp`,
              mrp: baseHero.mrp || parentBook?.mrp || 299,
              offer_price: baseHero.offer_price || parentBook?.offerPrice || 99
            }
          };
        } else if (currentBookId && qKey !== 'BK001') {
          renderBookNotFound(currentBookId);
          return;
        } else {
          currentLandingData = allLandingPages[0] || {};
        }
      } else if (currentBookId && qKey !== 'BK001') {
        // Stop silent fallback to BK001 - Show proper Not Found state
        renderBookNotFound(currentBookId);
        return;
      } else {
        currentLandingData = allLandingPages[0] || {};
      }
    }

    const landingId = (currentLandingData.id || qKey).trim().toUpperCase();
    const landingSlug = (currentLandingData.slug || qSlug).trim().toLowerCase();

    if (landingId.startsWith('DEMO') || currentLandingData.book_type === 'demo') {
      currentLandingData.publish_targets = ['my_library'];
      currentLandingData.facebook_pixel_enabled = false;
      currentLandingData.google_analytics_enabled = false;
      currentLandingData.facebook_pixel_id = 'disabled';
      currentLandingData.google_analytics_id = 'disabled';
    }

    // 5. Resolve Book Data from allBooks OR synthesize directly from landing page
    const matchedBook = allBooks.find(b => 
      (b.id && b.id.trim().toUpperCase() === landingId) || 
      (b.slug && b.slug.trim().toLowerCase() === landingSlug) ||
      (b.id && b.id.trim().toUpperCase() === qKey)
    );

    if (matchedBook) {
      currentBookData = matchedBook;
    } else {
      // Auto-synthesize new book object from landing data so it never falls back to BK001
      const hero = currentLandingData.hero || {};
      const resolvedTitle = hero.title || 
                            currentLandingData.hero_title || 
                            currentLandingData.title || 
                            currentLandingData.name || 
                            currentLandingData.heading || 
                            'ई-बुक प्रैक्टिकल गाइड';
      if (!hero.title) hero.title = resolvedTitle;
      currentLandingData.hero = hero;

      currentBookData = {
        id: landingId,
        slug: landingSlug,
        heading: resolvedTitle,
        name: resolvedTitle,
        category: currentLandingData.category || 'Agriculture',
        language: 'Hindi',
        author: 'Aarogyam India',
        version: '2026',
        mrp: hero.mrp || 299,
        offerPrice: hero.offer_price || 99,
        cover: hero.cover_image || '/images/books/kharif-master-guide-2026-cover.webp',
        thumbnail: hero.cover_image || '/images/books/kharif-master-guide-2026-cover.webp',
        banner: hero.banner_image || '/images/banners/kharif-master-guide-2026-hero-banner.webp',
        totalPages: 120,
        status: currentLandingData.status || 'active'
      };
    }

    // Save active book data in sessionStorage so checkout.html opens in 0ms!
    try {
      sessionStorage.setItem('AI_ACTIVE_BOOK_DATA', JSON.stringify(currentBookData));
      sessionStorage.setItem('AI_ACTIVE_LANDING_DATA', JSON.stringify(currentLandingData));
      sessionStorage.setItem('AI_LAST_VISITED_BOOK_ID', currentBookId);
    } catch(e) {}
  }

  function applyThemeColors() {
    const l = currentLandingData || {};
    const primary = l.theme_primary || '#2E7D32';
    const dark = l.theme_dark || '#1B5E20';
    document.documentElement.style.setProperty('--primary', primary);
    document.documentElement.style.setProperty('--primary-dark', dark);
    
    const metaTheme = document.getElementById('page-theme-color-meta');
    if (metaTheme) metaTheme.setAttribute('content', primary);
  }

  // ==========================================================
  // DYNAMIC SECTION REORDERING ENGINE
  // ==========================================================
  function applyDynamicSectionOrdering() {
    const container = document.getElementById('landing-sections-container');
    if (!container) return;

    const l = currentLandingData || {};
    const defaultOrder = [
      'sec_hero',
      'sec_timer',
      'sec_kpis',
      'sec_audio',
      'sec_trust',
      'sec_why_buy',
      'sec_vip_stack',
      'sec_video',
      'sec_preview',
      'sec_suggested',
      'sec_bonuses',
      'sec_ai_support',
      'sec_specs_toc',
      'sec_reviews',
      'sec_faqs',
      'sec_final_buy',
      'sec_help'
    ];

    const rawOrder = (l.sections_order && Array.isArray(l.sections_order) && l.sections_order.length > 0) ? 
      l.sections_order : defaultOrder;

    let finalOrder = [...rawOrder];
    if (!finalOrder.includes('sec_ai_support')) {
      const bonusIdx = finalOrder.indexOf('sec_bonuses');
      if (bonusIdx >= 0) {
        finalOrder.splice(bonusIdx + 1, 0, 'sec_ai_support');
      } else {
        finalOrder.push('sec_ai_support');
      }
    }
    if (!finalOrder.includes('sec_audio')) {
      const kpisIdx = finalOrder.indexOf('sec_kpis');
      if (kpisIdx >= 0) {
        finalOrder.splice(kpisIdx + 1, 0, 'sec_audio');
      } else {
        finalOrder.push('sec_audio');
      }
    }

    const sectionIdMap = {
      'sec_hero': 'sec-hero',
      'sec_timer': 'sec-offer-timer',
      'sec_kpis': 'sec-kpis-highlights',
      'sec_audio': 'sec-audio-experience',
      'sec_trust': 'sec-trust-bar',
      'sec_why_buy': 'sec-why-book',
      'sec_vip_stack': 'sec-vip-stack',
      'sec_video': 'sec-book-video',
      'sec_preview': 'sec-sample-book',
      'sec_suggested': 'sec-suggested-books',
      'sec_bonuses': 'sec-bonus-wrapper',
      'sec_ai_support': 'sec-ai-support',
      'sec_specs_toc': 'sec-book-details',
      'sec_reviews': 'sec-customer-reviews',
      'sec_faqs': 'sec-faq-section',
      'sec_final_buy': 'sec-final-buy',
      'sec_help': 'sec-help-support'
    };

    finalOrder.forEach(secKey => {
      const elId = sectionIdMap[secKey] || secKey;
      const el = document.getElementById(elId);
      if (el && el.parentElement === container) {
        container.appendChild(el);
      }
    });

    // Check hidden sections
    enforceHiddenSections();
  }

  function enforceHiddenSections() {
    const l = currentLandingData || {};
    const sectionIdMap = {
      'sec_hero': 'sec-hero',
      'sec_timer': 'sec-offer-timer',
      'sec_kpis': 'sec-kpis-highlights',
      'sec_audio': 'sec-audio-experience',
      'sec_trust': 'sec-trust-bar',
      'sec_why_buy': 'sec-why-book',
      'sec_vip_stack': 'sec-vip-stack',
      'sec_video': 'sec-book-video',
      'sec_preview': 'sec-sample-book',
      'sec_suggested': 'sec-suggested-books',
      'sec_bonuses': 'sec-bonus-wrapper',
      'sec_ai_support': 'sec-ai-support',
      'sec_specs_toc': 'sec-book-details',
      'sec_reviews': 'sec-customer-reviews',
      'sec_faqs': 'sec-faq-section',
      'sec_final_buy': 'sec-final-buy',
      'sec_help': 'sec-help-support'
    };

    const hiddenList = Array.isArray(l.hidden_sections) ? l.hidden_sections : [];
    Object.keys(sectionIdMap).forEach(secKey => {
      const elId = sectionIdMap[secKey];
      const el = document.getElementById(elId);
      if (!el) return;
      if (hiddenList.includes(secKey)) {
        el.style.display = 'none';
      } else {
        if (el.style.display === 'none') {
          el.style.display = '';
        }
      }
    });

    // If sample preview is hidden, also hide jump buttons
    if (hiddenList.includes('sec_preview')) {
      const s1 = document.getElementById('hero-sample-btn');
      if (s1) s1.style.display = 'none';
      const s2 = document.getElementById('final-sample-btn');
      if (s2) s2.style.display = 'none';
    } else {
      const s1 = document.getElementById('hero-sample-btn');
      if (s1 && s1.style.display === 'none') s1.style.display = '';
      const s2 = document.getElementById('final-sample-btn');
      if (s2 && s2.style.display === 'none') s2.style.display = '';
    }
  }

  function renderAllSections() {
    const urlParams = new URLSearchParams(window.location.search);
    const b = currentBookData || {};
    const l = currentLandingData || {};
    const hero = l.hero || {};
    const isAdminManagedBook = isAdminManagedLanding(l, b);

    // Dynamic Theme Color Application
    if (l.theme_primary) {
      document.documentElement.style.setProperty('--primary', l.theme_primary);
      document.documentElement.style.setProperty('--primary-dark', l.theme_dark || l.theme_primary);
      const metaTheme = document.getElementById('page-theme-color-meta');
      if (metaTheme) metaTheme.setAttribute('content', l.theme_primary);
    }

    const title = hero.title || l.hero_title || l.title || b.heading || b.name || 'Aarogyam India eBook';
    const subtitle = hero.subtitle || (isAdminManagedBook ? '' : 'सम्पूर्ण Practical Guide');
    const desc = hero.description || b.description || (isAdminManagedBook ? '' : 'बीज उपचार से लेकर कटाई तक सम्पूर्ण जानकारी।');
    const mrp = hero.mrp || b.mrp || 299;
    const offer = hero.offer_price || b.offerPrice || 99;
    const badge = hero.offer_badge || (isAdminManagedBook ? '' : 'Launch Offer');
    const cover = hero.cover_image || b.cover || b.thumbnail || '';
    const banner = hero.banner_image || b.banner || '';
    const ratingScore = hero.rating_score || (isAdminManagedBook ? '' : '4.9');
    const ratingCount = hero.rating_count || (isAdminManagedBook ? '' : '120+ Ratings');
    const ratingText = ratingScore && ratingCount ? `${ratingScore} (${ratingCount})` : (ratingScore || ratingCount);

    // 1. SEO & Document Title
    document.title = `${title} | Aarogyam India`;
    const titleEl = document.getElementById('page-seo-title');
    if (titleEl) titleEl.textContent = `${title} | Aarogyam India`;
    const descEl = document.getElementById('page-seo-desc');
    if (descEl) descEl.setAttribute('content', desc);

    // Inject Schema.org Book, Product, Breadcrumbs & FAQs for all 18 eBooks
    try {
      const existingBookSchema = document.getElementById('aarogyam-book-ld-json');
      if (existingBookSchema) existingBookSchema.remove();

      const origin = 'https://aarogyamindia.online';
      const bookUrl = window.location.href.split('?')[0].split('#')[0];
      const coverUrl = cover ? (cover.startsWith('http') ? cover : `${origin}/${cover.replace(/^\//, '')}`) : `${origin}/images/logo/logo.png`;

      const schemas = [];

      schemas.push({
        "@context": "https://schema.org",
        "@type": "Book",
        "name": title,
        "headline": subtitle || title,
        "description": desc || `${title} - Aarogyam India ई-बुक गाइड`,
        "image": [coverUrl],
        "url": bookUrl,
        "inLanguage": "hi",
        "bookFormat": "https://schema.org/EBook",
        "author": {
          "@type": "Organization",
          "name": "Aarogyam India कृषि वैज्ञानिक मंडल"
        },
        "publisher": {
          "@type": "Organization",
          "name": "Aarogyam India",
          "logo": {
            "@type": "ImageObject",
            "url": `${origin}/images/logo/logo.png`
          }
        },
        "offers": {
          "@type": "Offer",
          "price": String(offer || '99.00'),
          "priceCurrency": "INR",
          "availability": "https://schema.org/InStock",
          "url": bookUrl
        },
        "aggregateRating": {
          "@type": "AggregateRating",
          "ratingValue": "4.9",
          "reviewCount": "185",
          "bestRating": "5",
          "worstRating": "1"
        }
      });

      schemas.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "होम", "item": origin },
          { "@type": "ListItem", "position": 2, "name": "ई-बुक स्टोर", "item": `${origin}/ebooks/book-landing.html` },
          { "@type": "ListItem", "position": 3, "name": title, "item": bookUrl }
        ]
      });

      const bookFaqs = Array.isArray(bookData.faqs) && bookData.faqs.length > 0 ? bookData.faqs : [];
      if (bookFaqs.length > 0) {
        schemas.push({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "mainEntity": bookFaqs.slice(0, 10).map(f => ({
            "@type": "Question",
            "name": String(f.q || f.question || '').replace(/^\d+[\.\-\s]*/, ''),
            "acceptedAnswer": {
              "@type": "Answer",
              "text": String(f.a || f.answer || '')
            }
          }))
        });
      }

      const script = document.createElement('script');
      script.id = 'aarogyam-book-ld-json';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(schemas);
      document.head.appendChild(script);
    } catch (schemaErr) {
      console.warn('Book schema injection note:', schemaErr.message);
    }

    // 2. Hero Section
    setElemText('hero-tag', hero.tag || (isAdminManagedBook ? '' : '🌾 Bestseller Agriculture eBook'));
    setElemText('hero-title', title);
    setElemText('hero-subtitle', subtitle);
    setElemText('hero-rating-text', ratingText);
    setElemText('hero-desc', desc);
    setElemText('hero-old-price', `₹${mrp}`);
    setElemText('hero-new-price', `₹${offer}`);
    setElemText('hero-offer-badge', badge);

    const coverImg = document.getElementById('hero-book-cover');
    if (coverImg) {
      if (cover) {
        coverImg.src = window.resolveImageSrc(cover);
        coverImg.onerror = function() { window.handleImageError(this); };
        coverImg.style.display = 'block';
      } else {
        coverImg.style.display = 'none';
      }
      if (l.cover_effect === 'static') {
        coverImg.classList.add('static-cover');
      } else {
        coverImg.classList.remove('static-cover');
      }
    }

    const heroBannerImg = document.getElementById('hero-banner-img');
    if (heroBannerImg) {
      if (banner && typeof banner === 'string' && banner.trim().length > 0) {
        heroBannerImg.fetchPriority = 'high';
        heroBannerImg.decoding = 'async';
        heroBannerImg.src = window.resolveImageSrc(banner.trim());
        heroBannerImg.style.display = 'block';
        heroBannerImg.onerror = function() { window.handleImageError(this); };
      } else {
        heroBannerImg.src = '';
        heroBannerImg.style.display = 'none';
      }
    }

    const stickyThumb = document.getElementById('sticky-thumb-img');
    if (stickyThumb && cover) {
      stickyThumb.src = window.resolveImageSrc(cover);
      stickyThumb.onerror = function() { window.handleImageError(this); };
    }

    // Universal Section Banners Injection (Only shows if banner is present)
    const sb = l.section_banners || {};
    renderSectionBanner('sec-hero', sb.sec_hero);
    renderSectionBanner('sec-offer-timer', sb.sec_timer || l.timer?.banner_image);
    renderSectionBanner('sec-kpis-highlights', sb.sec_kpis || l.kpis_banner);
    // Note: sec-audio-experience and sec-sample-book banners are rendered inside their own dedicated cards to prevent duplicate banner display
    renderSectionBanner('sec-trust-bar', sb.sec_trust || l.trust_banner);
    renderSectionBanner('sec-why-book', sb.sec_why_buy || l.why_read?.banner_image);
    // VIP stack banner is managed in renderVipPerkSection directly via #vip-banner-img
    renderSectionBanner('sec-book-video', sb.sec_video || l.video_section_banner);
    renderSectionBanner('sec-suggested-books', sb.sec_suggested || l.suggested_banner);
    renderSectionBanner('sec-bonus-wrapper', sb.sec_bonuses || l.bonuses_banner);
    // Note: sec-ai-support image is rendered directly inside .bonus-image as a crisp single artwork to prevent duplicate banner display
    renderSectionBanner('sec-book-details', sb.sec_specs_toc || l.specs_banner);
    renderSectionBanner('sec-customer-reviews', sb.sec_reviews || l.reviews_banner);
    renderSectionBanner('sec-faq-section', sb.sec_faqs || l.faqs_banner);
    renderSectionBanner('sec-final-buy', sb.sec_final_buy || l.final_buy_banner);
    renderSectionBanner('sec-help-support', sb.sec_help || l.help_banner);

    // Audio Book Experience Section
    renderAudioExperienceSection(b, l);

    // Helper: Format KPI / Feature items dynamically based on words, separators and emojis
    function parseKpiItem(badge) {
      let rawText = '';
      let icon = '';
      if (typeof badge === 'string') {
        rawText = badge.trim();
      } else if (badge && typeof badge === 'object') {
        rawText = (badge.text || badge.title || '').trim();
        icon = (badge.icon || '').trim();
      }

      // 1. Detect and cleanly separate leading emoji if present
      let leadingEmoji = '';
      const emojiMatch = rawText.match(/^([\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF]|\uD83C[\uDF00-\uDFFF]|\uD83D[\uDC00-\uDE4F]|\uD83D[\uDE80-\uDEFF]|\uD83E[\uDD00-\uDDFF]|[\uFE00-\uFE0F])+\s*/);
      if (emojiMatch) {
        leadingEmoji = emojiMatch[0].trim();
        rawText = rawText.substring(emojiMatch[0].length).trim();
      }

      // If icon is absent or generic fallback, adopt the leading emoji
      if ((!icon || icon === 'fa-seedling' || icon === 'fa-check' || icon === 'fa-circle-check') && leadingEmoji) {
        icon = leadingEmoji;
      }

      // 2. Intelligent Word Separation for Title & Subtitle
      let title = rawText;
      let subtitle = '';

      if (badge && badge.title && badge.desc) {
        title = badge.title.trim();
        subtitle = badge.desc.trim();
      } else if (rawText.includes(':')) {
        const parts = rawText.split(':');
        title = parts[0].trim();
        subtitle = parts.slice(1).join(':').trim();
      } else if (rawText.includes('—') || rawText.includes('–')) {
        const sep = rawText.includes('—') ? '—' : '–';
        const parts = rawText.split(sep);
        title = parts[0].trim();
        subtitle = parts.slice(1).join(sep).trim();
      } else if (rawText.includes('\n')) {
        const parts = rawText.split('\n');
        title = parts[0].trim();
        subtitle = parts.slice(1).join(' ').trim();
      } else {
        const words = rawText.split(/\s+/);
        if (words.length > 7) {
          title = words.slice(0, 4).join(' ');
          subtitle = words.slice(4).join(' ');
        }
      }

      return { icon, title, subtitle, rawText, leadingEmoji };
    }
    window.parseKpiItem = parseKpiItem;

    // Hero Features / Badges inside hero
    const featWrap = document.getElementById('hero-features-wrap');
    if (featWrap) {
      const isBusinessOrIncome = (b.category === 'Business' || b.category === 'Digital AI' || (b.id && b.id.toUpperCase() === 'BK018') || (l.category === 'Business'));
      const defaultFeats = isBusinessOrIncome ? [
        { icon: 'fa-book-open', text: `${b.totalPages || 120}+ रंगीन पेज` },
        { icon: 'fa-bolt', text: '60+ कमाई के तरीके' },
        { icon: 'fa-globe', text: '150+ उपयोगी वेबसाइट्स' },
        { icon: 'fa-gift', text: 'Free Bonus PDF' }
      ] : [
        { icon: 'fa-seedling', text: `${b.totalPages || 120}+ रंगीन पेज` },
        { icon: 'fa-camera', text: '300+ फोटो' },
        { icon: 'fa-circle-check', text: 'Scientific Guide' },
        { icon: 'fa-gift', text: 'Free Bonus PDF' }
      ];
      const feats = (hero.features && hero.features.length > 0) ? hero.features :
        ((b.features && b.features.length > 0) ? b.features : (isAdminManagedBook ? [] : defaultFeats));
      featWrap.innerHTML = feats.map(f => {
        const item = parseKpiItem(f);
        let fIconHtml = '<i class="fa-solid fa-check"></i>';
        if (item.icon) {
          if (item.icon.startsWith('fa-') || item.icon.startsWith('fa ')) {
            fIconHtml = `<i class="fa-solid ${item.icon}"></i>`;
          } else {
            fIconHtml = `<span style="font-size:1.15rem;line-height:1;">${escapeHtml(item.icon)}</span>`;
          }
        }
        return `
          <div class="hero-feature">
            ${fIconHtml}
            <span>${escapeHtml(item.title)}</span>
          </div>
        `;
      }).join('');
    }

    // 3. Header, Checkout Button URLs, Share & Sticky Sync
    const rawId = (b.id || currentBookId || 'BK001').trim().toUpperCase();
    let isComingSoon = false;
    if (l.status === 'active') {
      isComingSoon = false;
    } else if (l.is_coming_soon === true || l.is_coming_soon === 'true' || l.status === 'coming_soon') {
      isComingSoon = true;
    } else {
      isComingSoon = (b.status === 'coming_soon' || b.isComingSoon === true);
    }

    const urlDemoQuery = (urlParams.get('demo') === '1' || urlParams.get('mode') === 'demo');
    const isCanonicalMainBook = /^BK(00[1-9]|0[1-9][0-9])$/.test(rawId) && rawId !== 'BK010';
    const isFreeBonus = !isCanonicalMainBook && (l.book_type === 'free' || l.book_type === 'bonus_free' || Number(offer) === 0 || rawId.startsWith('BONUS') || rawId.startsWith('FREE'));
    // Strict isolation: Main paid books remain Main books unless URL query specifically requests ?demo=1 or id is explicitly DEMO-
    const isDemoBook = urlDemoQuery || rawId.startsWith('DEMO') || (!isCanonicalMainBook && (l.book_type === 'demo' || l.is_demo === true || l.isDemo === true || b.type === 'demo'));

    if (isComingSoon) {
      const heroBuy = document.getElementById('hero-buy-btn');
      if (heroBuy) {
        heroBuy.href = 'javascript:void(0)';
        heroBuy.innerHTML = `<i class="fa-solid fa-bell"></i> <span>⏳ जल्द आ रही है • रुचि दर्ज करें (Notify Me)</span>`;
        heroBuy.onclick = (e) => { e.preventDefault(); window.openComingSoonModal(rawId, title); };
        heroBuy.style.background = 'linear-gradient(135deg, #16a34a 0%, #059669 100%)';
      }

      const stickyBuy = document.getElementById('sticky-buy-btn');
      if (stickyBuy) {
        stickyBuy.href = 'javascript:void(0)';
        stickyBuy.innerHTML = `<span>⏳ रुचि दर्ज करें</span>`;
        stickyBuy.onclick = (e) => { e.preventDefault(); window.openComingSoonModal(rawId, title); };
        stickyBuy.style.background = 'linear-gradient(135deg, #16a34a 0%, #059669 100%)';
      }

      const previewBuy = document.getElementById('preview-buy-btn');
      if (previewBuy) {
        previewBuy.href = 'javascript:void(0)';
        previewBuy.innerHTML = `<i class="fa-solid fa-bell"></i> <span>⏳ रिलीज़ होने पर सूचित करें</span>`;
        previewBuy.onclick = (e) => { e.preventDefault(); window.openComingSoonModal(rawId, title); };
        previewBuy.style.background = 'linear-gradient(135deg, #16a34a 0%, #059669 100%)';
      }

      const finalBuy = document.getElementById('final-buy-btn');
      if (finalBuy) {
        finalBuy.href = 'javascript:void(0)';
        finalBuy.innerHTML = `<i class="fa-solid fa-bell"></i> <span>🔔 प्री-इंटरेस्ट दर्ज करें (Notify Me)</span>`;
        finalBuy.onclick = (e) => { e.preventDefault(); window.openComingSoonModal(rawId, title); };
        finalBuy.style.background = 'linear-gradient(135deg, #16a34a 0%, #059669 100%)';
      }

      const vipUnlock = document.getElementById('vip-stack-unlock-btn');
      if (vipUnlock) {
        vipUnlock.href = '/subscription.html';
        vipUnlock.innerHTML = `<i class="fa-solid fa-crown"></i> <span>👑 VIP मेंबर्स को रिलीज़ पर फ्री मिलेगा</span>`;
      }
    } else if (isFreeBonus) {
      const freeDownloadUrl = `download.html?book=${encodeURIComponent(rawId)}`;
      
      const heroBuy = document.getElementById('hero-buy-btn');
      if (heroBuy) {
        heroBuy.href = freeDownloadUrl;
        heroBuy.innerHTML = `<i class="fa-solid fa-download"></i> <span>📥 100% मुफ़्त PDF डाउनलोड करें (Free Bonus)</span>`;
        heroBuy.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      }

      const stickyBuy = document.getElementById('sticky-buy-btn');
      if (stickyBuy) {
        stickyBuy.href = freeDownloadUrl;
        stickyBuy.innerHTML = `<span>📥 मुफ़्त डाउनलोड</span>`;
        stickyBuy.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      }

      const previewBuy = document.getElementById('preview-buy-btn');
      if (previewBuy) {
        previewBuy.href = freeDownloadUrl;
        previewBuy.innerHTML = `<i class="fa-solid fa-download"></i> <span>📥 100% मुफ़्त PDF डाउनलोड करें</span>`;
        previewBuy.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      }

      const finalBuy = document.getElementById('final-buy-btn');
      if (finalBuy) {
        finalBuy.href = freeDownloadUrl;
        finalBuy.innerHTML = `<i class="fa-solid fa-download"></i> <span>📥 अभी 100% मुफ़्त डाउनलोड करें (Free Access)</span>`;
        finalBuy.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      }

      const vipUnlock = document.getElementById('vip-stack-unlock-btn');
      if (vipUnlock) {
        vipUnlock.href = freeDownloadUrl;
        vipUnlock.innerHTML = `<i class="fa-solid fa-crown"></i> <span>👑 100% VIP मुफ़्त बोनस एक्सेस</span>`;
      }

      setElemText('hero-new-price', '₹0 (100% FREE)');
      setElemText('hero-offer-badge', '100% FREE BONUS');
      setElemText('sticky-price-val', '₹0 FREE');
    } else if (isDemoBook) {
      // 🟢 DEMO BOOK FLOW: Direct Read Demo CTA + Distinct Buy Full Book Funnel CTA showing Main Book MRP & Offer
      const targetMain = (l.targetMainBook || b.targetMainBook || rawId.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '') || (rawId.includes('BK002') ? 'BK002' : (rawId.includes('BK015') ? 'BK015' : 'BK001'))).toUpperCase();
      const checkoutUrl = window.buildSafeCheckoutUrl(targetMain);
      const targetMainBook = allBooks.find(mb => mb.id && mb.id.toUpperCase() === targetMain) || 
                             allLandingPages.find(mlp => mlp.id && mlp.id.toUpperCase() === targetMain) || {};
      const mainOffer = targetMainBook.offerPrice || targetMainBook.price || (targetMain.includes('015') ? 99 : 99);
      const mainMrp = targetMainBook.mrp || (targetMain.includes('015') ? 1999 : 299);

      // Header Title with Free Demo Badge
      const headerTitleEl = document.getElementById('header-book-title');
      if (headerTitleEl) {
        headerTitleEl.innerHTML = `${escapeHtml(title)} <span style="background:linear-gradient(135deg, #f59e0b, #d97706); color:#000; font-size:0.72rem; font-weight:900; padding:2px 8px; border-radius:4px; margin-left:6px; vertical-align:middle; display:inline-block;">📖 FREE DEMO</span>`;
      }
      setElemText('hero-tag', '📖 Free Demo Sample Edition');
      document.title = `${title} (Free Demo) | Aarogyam India`;

      // Read Demo Buttons (Triggers Auth Gate & Demo Reader)
      const sampleBtns = ['hero-sample-btn', 'final-sample-btn', 'ubl-audio-sample-btn'];
      sampleBtns.forEach(sId => {
        const sBtn = document.getElementById(sId);
        if (sBtn) {
          sBtn.href = 'javascript:void(0)';
          sBtn.onclick = (e) => { e.preventDefault(); window.openDemoReaderWithAuth(rawId); };
          sBtn.innerHTML = `<i class="fa-solid fa-book-open"></i> <span>📖 Free Demo पढ़ें</span>`;
          sBtn.style.background = 'linear-gradient(135deg, #0284c7, #0369a1)';
          sBtn.style.color = '#ffffff';
          sBtn.style.borderColor = '#38bdf8';
        }
      });

      // Buy Main Book Buttons (Shows Main Book MRP and Offer Price)
      const buyBtns = ['hero-buy-btn', 'preview-buy-btn', 'final-buy-btn', 'vip-stack-unlock-btn', 'sticky-buy-btn'];
      buyBtns.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
          btn.href = checkoutUrl;
          if (id === 'sticky-buy-btn') {
            btn.innerHTML = `<span>🛒 संपूर्ण बुक खरीदें ₹${mainOffer} <del style="opacity:0.7;font-size:0.8em;">₹${mainMrp}</del></span>`;
          } else if (id === 'vip-stack-unlock-btn') {
            btn.innerHTML = `<i class="fa-solid fa-cart-shopping"></i> <span>⚡ संपूर्ण पुस्तक खरीदें मात्र ₹${mainOffer}</span>`;
          } else {
            btn.innerHTML = `<i class="fa-solid fa-cart-shopping"></i> <span>🛒 संपूर्ण पुस्तक खरीदें ₹${mainOffer} <del style="opacity:0.75;font-size:0.85em;">₹${mainMrp}</del></span>`;
          }
          btn.style.background = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)';
          btn.style.color = '#ffffff';
        }
      });

      const stickyHelp = document.getElementById('sticky-help-btn');
      if (stickyHelp) {
        stickyHelp.style.display = 'none';
      }

      const floatingDemoBtn = document.getElementById('floating-free-demo-btn');
      if (floatingDemoBtn) {
        floatingDemoBtn.innerHTML = `<i class="fa-solid fa-book-open"></i> <span>📖 Free Demo पढ़ें</span>`;
        floatingDemoBtn.style.display = 'flex';
        floatingDemoBtn.onclick = (e) => { e.preventDefault(); window.openDemoReaderWithAuth(rawId); };
      }

      setElemText('hero-offer-badge', '100% FREE DEMO');
      setElemText('sticky-book-title', `संपूर्ण ${targetMainBook.name || title} खरीदें`);
      setElemText('sticky-price-val', `₹${mainOffer}`);
    } else {
      const checkoutUrl = window.buildSafeCheckoutUrl(b.id || currentBookId);
      const buyBtns = ['hero-buy-btn', 'preview-buy-btn', 'final-buy-btn', 'vip-stack-unlock-btn', 'sticky-buy-btn'];
      buyBtns.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
          btn.href = checkoutUrl;
          if (id === 'sticky-buy-btn') {
            btn.innerHTML = `<span>🛒 Buy Now</span>`;
          } else if (id === 'vip-stack-unlock-btn') {
            btn.innerHTML = `<i class="fa-solid fa-cart-shopping"></i> <span>⚡ Buy Now</span>`;
          } else {
            btn.innerHTML = `<i class="fa-solid fa-cart-shopping"></i> <span>🛒 Buy Now</span>`;
          }
          btn.style.background = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)';
          btn.style.color = '#ffffff';
        }
      });

      const stickyHelp = document.getElementById('sticky-help-btn');
      if (stickyHelp) {
        if (!stickyHelp.classList.contains('floating-wa-help-btn')) {
          stickyHelp.href = 'javascript:void(0)';
          stickyHelp.onclick = (e) => { e.preventDefault(); window.openDemoReaderWithAuth(); };
          stickyHelp.innerHTML = `📖 Free Demo`;
          stickyHelp.style.background = 'linear-gradient(135deg, #0284c7, #0369a1)';
          stickyHelp.style.color = '#ffffff';
        } else {
          stickyHelp.href = `https://wa.me/917974422572?text=${encodeURIComponent('Hello Aarogyam India Team, mujhe ' + title + ' book ke bare me jankari chahiye')}`;
        }
      }

      const isSub = rawId.startsWith('SUB') || b.book_type === 'subscription';
      const floatingDemoBtn = document.getElementById('floating-free-demo-btn');
      if (floatingDemoBtn) {
        floatingDemoBtn.innerHTML = isSub ? `<i class="fa-solid fa-sparkles"></i> <span>✨ VIP प्रिव्यू देखें</span>` : `<i class="fa-solid fa-book-open"></i> <span>📖 Free Demo पढ़ें</span>`;
        floatingDemoBtn.style.display = 'flex';
        floatingDemoBtn.onclick = (e) => { 
          e.preventDefault(); 
          if (isSub) window.showNoDemoNotification();
          else window.openDemoReaderWithAuth(rawId); 
        };
      }

      // Open Demo Reader directly with active Book ID (or smooth scroll for VIP)
      const sampleBtns = ['hero-sample-btn', 'final-sample-btn', 'ubl-audio-sample-btn'];
      sampleBtns.forEach(sId => {
        const sBtn = document.getElementById(sId);
        if (sBtn) {
          sBtn.href = 'javascript:void(0)';
          sBtn.onclick = (e) => { 
            e.preventDefault(); 
            if (isSub) window.showNoDemoNotification();
            else window.openDemoReaderWithAuth(rawId); 
          };
          sBtn.innerHTML = isSub ? `<i class="fa-solid fa-sparkles"></i> <span>✨ VIP फीचर्स प्रिव्यू देखें</span>` : `<i class="fa-solid fa-book-open"></i> <span>📖 Free Demo पढ़ें</span>`;
        }
      });

      setElemText('header-book-title', title);
      setElemText('sticky-book-title', title);
      if (!isFreeBonus) {
        setElemText('sticky-price-val', `₹${offer}`);
      }
    }

    setElemText('sticky-mrp-val', `₹${mrp}`);
    setElemSrc('sticky-thumb-img', cover);

    // Update Book Share Data for Universal Share Engine
    const shareDataEl = document.getElementById('book-share-data');
    if (shareDataEl) {
      shareDataEl.dataset.id = b.id || currentBookId;
      shareDataEl.dataset.title = title;
      shareDataEl.dataset.description = desc;
      shareDataEl.dataset.shareMessage = l.whatsapp_share_message || l.whatsapp_share_text || '';
      shareDataEl.dataset.price = `₹${offer}`;
      shareDataEl.dataset.mrp = `₹${mrp}`;
      shareDataEl.dataset.url = window.location.href;
      shareDataEl.dataset.image = cover;
    }

    // Attach asset ID to all share buttons
    document.querySelectorAll('[data-share-button="true"]').forEach(btn => {
      btn.dataset.assetId = b.id || currentBookId;
      btn.dataset.assetType = 'book';
    });

    updateCartCountBadge();
    injectTrackingPixels();

    // 4. WhatsApp Links with Rich Book Details
    const waPrompt = l.whatsapp_prompt || `🌾 नमस्ते Aarogyam India,\nमुझे '${title}' (मूल्य: ₹${offer}) ई-बुक के बारे में जानकारी चाहिए और इसे ऑर्डर करना है।\nलिंक: ${window.location.href}`;
    const waUrl = `https://wa.me/917974422572?text=${encodeURIComponent(waPrompt)}`;
    
    const waHelpLink = document.getElementById('wa-help-link');
    if (waHelpLink) waHelpLink.href = waUrl;
    const stickyHelpBtn = document.getElementById('sticky-help-btn');
    if (stickyHelpBtn) stickyHelpBtn.href = waUrl;

    // 5. Why Buy Section (Icon & Emoji rendering safety)
    const why = l.why_read || {};
    setElemText('why-title', why.title || (isAdminManagedBook ? '' : 'यह पुस्तक क्यों खरीदें?'));
    setElemText('why-desc', why.subtitle || why.desc || (isAdminManagedBook ? '' : 'यह केवल एक eBook नहीं, बल्कि सम्पूर्ण Practical Guide है।'));
    const whyGrid = document.getElementById('why-cards-grid');
    const defaultWhyCards = [
      { icon: '🌱', title: 'वैज्ञानिक जानकारी', desc: 'कृषि वैज्ञानिकों द्वारा तैयार 100% प्रमाणित एवं Practical जानकारी।' },
      { icon: '📷', title: '300+ वास्तविक फोटो', desc: 'रोग, कीट एवं पोषक तत्वों की वास्तविक पहचान करना बेहद आसान।' },
      { icon: '📘', title: 'Step by Step Guide', desc: 'बीज उपचार, खाद शेड्यूल और स्प्रे फॉर्मूला की सम्पूर्ण जानकारी।' },
      { icon: '🎁', title: 'Free Bonus Gift', desc: 'इस पुस्तक के साथ विशेष बोनस सामग्री और WhatsApp सपोर्ट मुफ्त।' }
    ];
    const cards = (why.cards && Array.isArray(why.cards) && why.cards.length > 0) ? why.cards :
      (isAdminManagedBook ? [] : defaultWhyCards);
    if (whyGrid) {
      whyGrid.innerHTML = cards.map(c => {
        let iconHtml = '🌱';
        if (c.icon) {
          if (c.icon.startsWith('fa-') || c.icon.startsWith('fa ')) {
            iconHtml = `<i class="fa-solid ${c.icon}"></i>`;
          } else {
            iconHtml = `<span style="font-size:2.2rem;line-height:1;">${escapeHtml(c.icon)}</span>`;
          }
        }
        return `
          <div class="why-card">
            <div class="why-icon">${iconHtml}</div>
            <h3>${escapeHtml(c.title || '')}</h3>
            <p>${escapeHtml(c.desc || '')}</p>
          </div>
        `;
      }).join('');
    }

    // 6. Preview Gallery (Pinch-to-Zoom)
    const previewSection = document.getElementById('sec-sample-book');
    const galleryGrid = document.getElementById('preview-gallery-grid');
    let rawDemoList = [];
    if (Array.isArray(l.preview_images) && l.preview_images.length > 0) {
      rawDemoList = l.preview_images;
    } else if (Array.isArray(l.previewImages) && l.previewImages.length > 0) {
      rawDemoList = l.previewImages;
    } else if (Array.isArray(l.demo_images) && l.demo_images.length > 0) {
      rawDemoList = l.demo_images;
    } else if (Array.isArray(b.demoImages) && b.demoImages.length > 0) {
      rawDemoList = b.demoImages;
    } else if (Array.isArray(b.demo_images) && b.demo_images.length > 0) {
      rawDemoList = b.demo_images;
    } else if (Array.isArray(b.preview_images) && b.preview_images.length > 0) {
      rawDemoList = b.preview_images;
    } else if (Array.isArray(b.previewImages) && b.previewImages.length > 0) {
      rawDemoList = b.previewImages;
    }

    const bIdUpper = (b.id || currentBookId || 'BK001').toUpperCase();
    // Filter out cross-book contamination from stale localStorage
    if (bIdUpper.includes('015') || bIdUpper.includes('SABJI')) {
      rawDemoList = rawDemoList.filter(img => typeof img === 'string' && !img.includes('kharif') && !img.includes('kheti'));
    } else if (bIdUpper.includes('002') || bIdUpper.includes('KHETI')) {
      rawDemoList = rawDemoList.filter(img => typeof img === 'string' && !img.includes('kharif') && !img.includes('bk015'));
    }

    // Dynamic Guarantee: ONLY legacy original books (BK001, BK002, BK015) have built-in hardcoded fallbacks
    // All other books strictly show ONLY what admin has configured (No hardcoded leak!)
    if ((!rawDemoList || rawDemoList.length === 0) && !isAdminManagedBook) {
      if (bIdUpper === 'BK015' || bIdUpper === 'DEMO-BK015') {
        rawDemoList = [
          '/images/books/bk015-preview-1.webp',
          '/images/books/bk015-preview-2.webp',
          '/images/books/bk015-preview-3.webp',
          '/images/books/bk015-preview-4.webp',
          '/images/books/bk015-preview-5.webp',
          '/images/books/bk015-preview-6.webp',
          '/images/books/bk015-preview-7.webp',
          '/images/books/bk015-preview-8.webp',
          '/images/books/bk015-preview-9.webp',
          '/images/books/bk015-preview-10.webp',
          '/images/books/bk015-preview-11.webp',
          '/images/books/bk015-preview-12.webp',
          '/images/books/bk015-preview-13.webp',
          '/images/books/bk015-preview-14.webp',
          '/images/books/bk015-preview-15.webp',
          '/images/books/bk015-preview-16.webp'
        ];
      } else if (bIdUpper === 'BK002' || bIdUpper === 'DEMO-BK002') {
        rawDemoList = [
          '/images/books/kheti-dr-demo-1.webp',
          '/images/books/kheti-dr-demo-2.webp',
          '/images/books/kheti-dr-demo-3.webp',
          '/images/books/kheti-dr-demo-4.webp',
          '/images/books/kheti-dr-demo-5.webp',
          '/images/books/kheti-dr-demo-6.webp',
          '/images/books/kheti-dr-demo-7.webp'
        ];
      } else if (bIdUpper === 'BK001' || bIdUpper === 'DEMO-BK001') {
        rawDemoList = [
          '/images/books/kharif-master-guide-2026-preview-01.webp',
          '/images/books/kharif-master-guide-2026-preview-02.webp',
          '/images/books/kharif-master-guide-2026-preview-03.webp',
          '/images/books/kharif-master-guide-2026-preview-04.webp',
          '/images/books/kharif-master-guide-2026-preview-05.webp'
        ];
      }
    }
    
    const demoImages = rawDemoList.map(url => window.resolveImageSrc(url)).filter(Boolean);

    if (galleryGrid) {
      window.activePreviewGalleryList = demoImages;
      galleryGrid.innerHTML = demoImages.map((imgUrl, i) => `
        <div class="preview-card" onclick="window.openPinchZoomLightbox('${imgUrl}')" style="cursor:zoom-in;">
          <img src="${imgUrl}" alt="Preview Page ${i + 1}" loading="lazy" onerror="window.handleImageError(this)">
        </div>
      `).join('');
      galleryGrid.style.display = demoImages.length ? '' : 'none';
    }

    const prevBannerWrap = document.getElementById('preview-banner-wrap');
    const prevBannerImg = document.getElementById('preview-banner-img');
    if (prevBannerWrap && prevBannerImg) {
      if (l.preview_banner && l.preview_banner.trim()) {
        prevBannerImg.src = window.resolveImageSrc(l.preview_banner.trim());
        prevBannerImg.onerror = function() { window.handleImageError(this); };
        prevBannerWrap.style.display = 'block';
        prevBannerImg.onclick = () => window.openPinchZoomLightbox(prevBannerImg.src);
      } else {
        prevBannerWrap.style.display = 'none';
      }
    }

    // Preview action button removed as per user instruction
    const previewActionWrap = document.querySelector('#sec-sample-book .preview-action');
    if (previewActionWrap) {
      previewActionWrap.style.display = 'none';
      previewActionWrap.innerHTML = '';
    }

    if (previewSection) {
      const isSub = bIdUpper.startsWith('SUB') || b.book_type === 'subscription';
      if (isSub) {
        const previewTag = previewSection.querySelector('.section-tag');
        const previewH2 = previewSection.querySelector('h2');
        const previewP = previewSection.querySelector('p');
        if (previewTag) previewTag.textContent = '👑 VIP Ecosystem Preview';
        if (previewH2) previewH2.textContent = 'सखी AI क्या-क्या कर सकती है? (लाइव फीचर्स)';
        if (previewP) previewP.textContent = 'आरोग्यम सखी AI डिजिटल डॉक्टर और VIP इकोसिस्टम के 4 मुख्य टूल्स (Click/Pinch to Zoom):';
      }
      const isHiddenByAdmin = Array.isArray(l.hidden_sections) && l.hidden_sections.includes('sec_preview');
      const hasConfiguredPreview = demoImages.length > 0 || Boolean(l.preview_banner || l.demoPdf || l.demo_pdf || b.demoPdf);
      previewSection.style.display = isHiddenByAdmin ? 'none' : (isAdminManagedBook && !hasConfiguredPreview ? 'none' : 'block');
    }

    // 7. Separate AI Support Section (Single Crisp Image, No Duplicates, No Broken Icon)
    const aiSupportSec = document.getElementById('sec-ai-support');
    if (aiSupportSec) {
      const aiTitle = l.ai_support_title || (isAdminManagedBook ? '' : '🌾 FREE AI WHATSAPP SUPPORT & SPRAY FORMULA 🎁');
      const aiDesc = l.ai_support_desc || (isAdminManagedBook ? '' : 'किताब पढ़ते समय अगर कोई बात समझ न आए, पोषक तत्वों की पहचान, महत्वपूर्ण टिप्स या फसल की समस्या हो, तो परेशान होने की जरूरत नहीं। बस WhatsApp Help बटन पर क्लिक करें और अपनी समस्या बताएं।');
      
      // Determine the single crisp AI support artwork
      const rawBId = (b.id || currentBookId || 'BK001').toUpperCase();
      let aiArtwork = l.ai_support_cover || (l.section_banners || {}).sec_ai_support || l.ai_support_banner || '';
      if ((!aiArtwork && !isAdminManagedBook) || (rawBId.includes('015') && (aiArtwork.includes('farmer-community') || aiArtwork.includes('kharif')))) {
        if (rawBId.includes('015')) {
          aiArtwork = '/images/banners/bk015-sec_ai_support-banner.webp';
        } else if (rawBId.includes('002')) {
          aiArtwork = '/images/banners/kheti-dr-banner-3.webp';
        } else {
          aiArtwork = '/images/banners/farmer-community-banner.jpeg';
        }
      }

      const aiCoverImg = document.getElementById('ai-support-cover-img');
      const aiCoverWrap = aiCoverImg?.closest('.bonus-image');
      if (aiCoverImg && aiArtwork) {
        aiCoverImg.src = window.resolveImageSrc(aiArtwork);
        aiCoverImg.style.display = 'block';
        aiCoverImg.onerror = function() {
          if (this.src.indexOf('farmer-community') === -1) {
            this.src = window.resolveImageSrc('/images/banners/farmer-community-banner.jpeg');
          } else {
            this.style.display = 'none';
            if (aiCoverWrap) aiCoverWrap.style.display = 'none';
          }
        };
      } else if (aiCoverImg) {
        aiCoverImg.removeAttribute('src');
        aiCoverImg.style.display = 'none';
      }
      if (aiCoverWrap) {
        aiCoverWrap.style.display = aiArtwork ? 'block' : 'none';
      }
      aiSupportSec.style.display = (aiTitle || aiDesc || aiArtwork || (l.bonus_points || []).length) ? 'block' : 'none';

      // Ensure any duplicate banner wrapper is removed from sec-ai-support
      const dupBanner = aiSupportSec.querySelector('.ubl-section-banner-wrap');
      if (dupBanner) dupBanner.remove();

      setElemText('ai-support-title', aiTitle);
      setElemText('ai-support-desc', aiDesc);

      const aiListEl = document.getElementById('ai-support-list-items');
      if (aiListEl) {
        const points = (l.bonus_points && l.bonus_points.length > 0) ? l.bonus_points : (isAdminManagedBook ? [] : [
          '24×7 WhatsApp Priority Support',
          '💬 आपका सवाल → हमारी मदद → आसान समाधान',
          '📖 किताब की जानकारी समझने में सहायता',
          '🌱 फसल संबंधी विशेष स्प्रे फॉर्मूला',
          '📱 Mobile Friendly PDF & Lifetime Access'
        ]);
        aiListEl.innerHTML = points.map(pt => `<li>✅ ${escapeHtml(pt)}</li>`).join('');
      }
    }

    // 8. Separate Free Bonus Books & Extra Gifts Grid
    const bonusWrapper = document.getElementById('sec-bonus-wrapper');
    const freeBooksGrid = document.getElementById('free-books-grid');
    if (bonusWrapper && freeBooksGrid) {
      const defaultBonuses = [
        {
          title: 'खरीफ फसल सुरक्षा व सम्पूर्ण स्प्रे गाइड 2026',
          description: 'रोग, कीट, खरपतवार और पोषण प्रबंधन का वैज्ञानिक स्प्रे चार्ट।',
          mrp: 199,
          image: '/images/books/kharif-master-guide-2026-cover.webp',
          features: ['120+ रंगीन पेज', '300+ फोटो', 'स्प्रे साइंस चार्ट', 'Mobile PDF']
        },
        {
          title: 'खेती डॉक्टर पॉकेट गाइड (Quick Diagnosis)',
          description: 'पौधों के पत्तों व जड़ों के रोगों की तुरंत पहचान और जैविक/रासायनिक उपचार।',
          mrp: 299,
          image: '/images/books/fasal-ka-doctor-cover.webp',
          features: ['Instant Diagnosis', '100% Practical', 'विशेषज्ञ समाधान']
        }
      ];

      const hasCustomBonuses = (Array.isArray(l.bonuses) && l.bonuses.length > 0) || (Array.isArray(l.bonus_books) && l.bonus_books.length > 0);
      const isExplicitlyEmpty = (Array.isArray(l.bonuses) && l.bonuses.length === 0) || (Array.isArray(l.bonus_books) && l.bonus_books.length === 0);

      let rawBonuses = [];
      if (hasCustomBonuses) {
        rawBonuses = (l.bonuses && l.bonuses.length > 0) ? l.bonuses : l.bonus_books;
      } else if (isExplicitlyEmpty) {
        rawBonuses = [];
      } else if (currentBookId === 'BK001') {
        rawBonuses = defaultBonuses;
      }

      if (!rawBonuses || rawBonuses.length === 0) {
        bonusWrapper.style.display = 'none';
      } else {
        // Filter out pure text/support items so only actual bonus books & files are in this grid
        const bonusBooks = rawBonuses.filter(bn => bn && bn.title && !bn.title.toUpperCase().includes('WHATSAPP SUPPORT'));
        const renderList = bonusBooks.length > 0 ? bonusBooks : rawBonuses;

        bonusWrapper.style.display = 'block';
      freeBooksGrid.innerHTML = renderList.map(bn => {
        const bImg = window.resolveImageSrc(bn.image || bn.cover || (isAdminManagedBook ? '' : '/images/books/kharif-master-guide-2026-cover.webp'));
        const bTitle = bn.title || (isAdminManagedBook ? '' : 'विशेष बोनस ई-बुक');
        const bDesc = bn.description || (isAdminManagedBook ? '' : 'इस मुख्य पुस्तक के साथ बिल्कुल फ्री लाइफटाइम एक्सेस।');
        const bMrp = bn.mrp || 199;
        
        // Parse individual KPI features for this free book
        let kpis = [];
        if (Array.isArray(bn.features) && bn.features.length > 0) {
          kpis = bn.features;
        } else if (typeof bn.features === 'string' && bn.features.trim()) {
          kpis = bn.features.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
        } else if (Array.isArray(bn.kpis) && bn.kpis.length > 0) {
          kpis = bn.kpis;
        } else if (!isAdminManagedBook) {
          kpis = ['120+ रंगीन पेज', '300+ फोटो', 'Free Lifetime Access'];
        }

        return `
          <div class="free-book-card" style="background:#ffffff;border:2px solid #bbf7d0;border-radius:16px;padding:20px;box-shadow:0 10px 25px rgba(22,163,74,0.08);display:flex;flex-direction:column;justify-content:space-between;position:relative;transition:transform 0.3s ease;">
            <div style="position:absolute;top:12px;right:12px;background:#16a34a;color:#ffffff;font-size:0.72rem;font-weight:800;padding:4px 10px;border-radius:20px;box-shadow:0 2px 6px rgba(22,163,74,0.3);">
              🎁 100% FREE
            </div>
            <div>
              <div style="display:flex;gap:14px;align-items:flex-start;margin-bottom:12px;">
                ${bImg ? `<img src="${bImg}" alt="${escapeHtml(bTitle)}" onerror="window.handleImageError(this)" style="width:75px;height:105px;object-fit:cover;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.15);flex-shrink:0;">` : ''}
                <div style="flex:1;">
                  <h4 style="margin:0 0 6px 0;font-size:1.05rem;font-weight:800;color:#065f46;line-height:1.3;">${escapeHtml(bTitle)}</h4>
                  <div style="font-size:0.82rem;margin-bottom:6px;">
                    <span style="color:#94a3b8;text-decoration:line-through;margin-right:6px;">मूल्य: ₹${bMrp}</span>
                    <span style="color:#16a34a;font-weight:800;background:#dcfce7;padding:2px 8px;border-radius:6px;">₹0 मुफ़्त</span>
                  </div>
                  <p style="margin:0;font-size:0.8rem;color:#475569;line-height:1.4;">${escapeHtml(bDesc)}</p>
                </div>
              </div>

              <!-- Individual KPI Features for this Free Book -->
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;padding-top:10px;border-top:1px dashed #e2e8f0;">
                ${kpis.map(feat => `
                  <span style="background:#f0fdf4;border:1px solid #86efac;color:#15803d;font-size:0.75rem;font-weight:700;padding:3px 8px;border-radius:6px;display:inline-flex;align-items:center;gap:4px;">
                    🌱 ${escapeHtml(feat)}
                  </span>
                `).join('')}
              </div>
            </div>

            <div style="margin-top:14px;padding-top:10px;border-top:1px solid #f1f5f9;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:0.78rem;color:#64748b;font-weight:600;">📱 Mobile Friendly PDF</span>
              ${(bn.file_url || bn.pdf_url) ? `
                <a href="${bn.file_url || bn.pdf_url}" target="_blank" style="background:#16a34a;color:#fff;font-size:0.75rem;font-weight:800;padding:4px 10px;border-radius:6px;text-decoration:none;display:inline-flex;align-items:center;gap:4px;">
                  📥 डाउनलोड
                </a>
              ` : `
                <span style="color:#16a34a;font-weight:800;font-size:0.8rem;">लाइब्रेरी में शामिल 🎁</span>
              `}
            </div>
          </div>
        `;
      }).join('');
    }
  }

    // 8. Book Specification & TOC. Prefer the landing-page editor values over
    // catalog fallbacks so BK015 cannot inherit BK001's default details.
    const details = l.book_details || l.bookDetails || {};
    setElemText('spec-name', details.name || details.title || l.book_name || l.bookName || hero.title || title);
    setElemText('spec-lang', details.language || l.language || b.language || 'Hindi');
    const pageCount = details.pages || l.totalPages || l.total_pages || b.totalPages || (isAdminManagedBook ? 0 : 120);
    const imageCount = details.images || l.totalImages || l.total_images || (isAdminManagedBook ? 0 : 300);
    setElemText('spec-pages', pageCount ? `${pageCount} Pages` : '');
    setElemText('spec-images', imageCount ? `${imageCount}+ Real Images` : '');
    setElemText('spec-author', details.author || l.author || b.author || 'Aarogyam India');
    setElemText('spec-version', `${details.version || l.version || b.version || '2026'} Edition`);

    const tocList = document.getElementById('toc-list');
    const defaultToc = [
      'बीज उपचार एवं अंकुरण परीक्षण',
      'खेत की गहरी जुताई व तैयारी',
      'बुवाई की वैज्ञानिक विधि व समय',
      'संतुलित खाद एवं उर्वरक प्रबंधन',
      'खरपतवार नियंत्रण (Weed Control)',
      'मुख्य रोग एवं कीट प्रबंधन (IPM)',
      'सूक्ष्म पोषक तत्वों की कमी व पहचान',
      'फसलवार सम्पूर्ण स्प्रे चार्ट 2026',
      'फसल सुरक्षा व अधिक पैदावार के गुप्त उपाय',
      'कृषि विशेषज्ञों के विशेष सुझाव'
    ];
    const tocPoints = (l.table_of_contents && l.table_of_contents.length > 0) ? l.table_of_contents :
      (isAdminManagedBook ? [] : defaultToc);
    if (tocList) {
      tocList.innerHTML = tocPoints.map(ch => `<li>✅ ${escapeHtml(ch)}</li>`).join('');
    }

    // 9. FAQs
    const faqWrap = document.getElementById('faq-list-wrapper');
    const defaultFaqs = [
      { q: 'यह पुस्तक किसके लिए है?', a: 'यह पुस्तक किसान, कृषि विद्यार्थी, कृषि सलाहकार और कृषि व्यवसाय से जुड़े लोगों के लिए अत्यंत उपयोगी है।' },
      { q: 'क्या यह Printed Book है?', a: 'नहीं, यह एक Digital PDF eBook है जिसे मोबाइल, टैबलेट और कंप्यूटर पर कभी भी तुरंत पढ़ा जा सकता है।' },
      { q: 'भुगतान के बाद पुस्तक कब मिलेगी?', a: 'सफल भुगतान के तुरंत बाद आपकी Library में पुस्तक उपलब्ध होगी और Instant Download का लिंक भी मिलेगा।' },
      { q: 'क्या मुझे किताब बार-बार डाउनलोड करनी पड़ेगी?', a: '❌ नहीं। एक बार खरीदने के बाद आप Lifetime Access के साथ Reader में सीधे मोबाइल पर पढ़ सकते हैं।' },
      { q: 'क्या बिना डाउनलोड किए भी किताब पढ़ सकता हूँ?', a: '✅ हाँ। Reader खोलिए और सीधे मोबाइल में पढ़ना शुरू कीजिए।' },
      { q: 'यदि कोई समस्या हो तो संपर्क कैसे करें?', a: 'आप हमारी 24×7 WhatsApp Support टीम से सीधे संपर्क कर सकते हैं।' }
    ];
    const faqs = (l.faqs && l.faqs.length > 0) ? l.faqs :
      (isAdminManagedBook ? [] : defaultFaqs);
    if (faqWrap) {
      faqWrap.innerHTML = faqs.map(f => {
        const question = f.q || f.question || '';
        const answer = f.a || f.answer || '';
        return `
        <div class="faq-item">
          <h3>${escapeHtml(question)}</h3>
          <p>${escapeHtml(answer)}</p>
        </div>
      `;
      }).join('');
    }

    // 10. Final CTA Buy Box Section
    renderFinalBuySection();
  }

  function renderFinalBuySection() {
    try {
      const b = currentBookData || {};
      const l = currentLandingData || {};
      const hero = l.hero || {};
      const fb = l.final_buy || {};

      const rawId = (b.id || currentBookId || 'BK001').trim().toUpperCase();
      const urlParams = new URLSearchParams(window.location.search);
      const isDemo = (urlParams.get('demo') === '1' || urlParams.get('mode') === 'demo' || window.location.pathname.includes('demo-') || rawId.startsWith('DEMO') || l.book_type === 'demo' || b.type === 'demo');
      const isFree = !isDemo && (l.book_type === 'free' || l.book_type === 'bonus_free' || rawId.startsWith('FREE') || rawId.startsWith('BONUS'));

      let targetMainId = (l.targetMainBook || b.targetMainBook || (Array.isArray(l.target_main_books) && l.target_main_books[0]) || (typeof l.target_main_books === 'string' && l.target_main_books) || rawId.replace(/^(DEMO_|DEMO-|DEMO|FREE_|FREE-|FREE|BONUS_|BONUS-|BONUS)/i, '') || 'BK001').toUpperCase();
      if (/^\d+$/.test(targetMainId)) targetMainId = 'BK' + targetMainId.padStart(3, '0');

      const mainBookObj = allLandingPages.find(x => x && x.id && x.id.toUpperCase() === targetMainId) ||
                          allBooks.find(x => x && x.id && x.id.toUpperCase() === targetMainId);

      let title = fb.title || hero.title || b.heading || b.name || 'ई-बुक प्रैक्टिकल गाइड';
      let mrp = fb.mrp || hero.mrp || b.mrp || 299;
      let offer = fb.offer_price || hero.offer_price || b.offerPrice || 99;
      let desc = fb.description || hero.subtitle || hero.description || `${title} - सम्पूर्ण Practical Guide।`;

      if (isDemo) {
        // DEMO BOOK SECURITY RULE: Final Buy Section represents and sells the MAIN BOOK with verified Main Book pricing!
        const mainTitle = mainBookObj?.hero?.title || mainBookObj?.heading || mainBookObj?.name || (targetMainId === 'BK015' ? 'सब्जी उत्पादन सम्पूर्ण मास्टर गाइड 2026' : (targetMainId === 'BK002' ? 'खेती का डॉक्टर (Pocket Doctor)' : 'खरीफ फसल मास्टर गाइड 2026'));
        title = `सम्पूर्ण मुख्य पुस्तक खरीदें: ${mainTitle}`;
        mrp = mainBookObj?.hero?.mrp || mainBookObj?.mrp || (targetMainId === 'BK015' ? 1999 : 299);
        offer = mainBookObj?.hero?.offer_price || mainBookObj?.offerPrice || (targetMainId === 'BK015' ? 149 : 99);
        desc = `यह मुफ़्त डेमो सैंपल है। पुस्तक के सभी रंगीन पेज, सम्पूर्ण प्रैक्टिकल समाधान, ऑडियो नरेशन व भविष्य के सभी अपडेट्स पाने हेतु अभी मुख्य पुस्तक ऑर्डर करें।`;
      } else if (isFree) {
        title = hero.title || b.heading || 'मुफ़्त डिजिटल ई-बुक';
        mrp = mrp || 299;
        offer = 0;
        desc = `यह बोनस पुस्तक 100% मुफ़्त उपहार स्वरूप उपलब्ध कराई जा रही है।`;
      }

      setElemText('final-title', title);
      setElemText('final-old-price', `₹${mrp}`);
      setElemText('final-new-price', isFree ? '₹0 FREE' : `₹${offer}`);

      const finalDescEl = document.getElementById('final-desc');
      if (finalDescEl) {
        finalDescEl.textContent = desc;
      }

      const finalBenefitsList = document.getElementById('final-benefits-list');
      if (finalBenefitsList) {
        let bList = [];
        if (fb.benefits) {
          if (Array.isArray(fb.benefits) && fb.benefits.length > 0) {
            bList = fb.benefits;
          } else if (typeof fb.benefits === 'string' && fb.benefits.trim().length > 0) {
            bList = fb.benefits.split(/[\r\n]+/).map(x => x.trim()).filter(Boolean);
          }
        }
        if (bList.length === 0) {
          if (Array.isArray(l.purchase_benefits) && l.purchase_benefits.length > 0) {
            bList = l.purchase_benefits;
          } else if (Array.isArray(l.bonus_points) && l.bonus_points.length > 0) {
            bList = l.bonus_points;
          } else {
            bList = [
              'Full PDF eBook & Audio Book',
              '📱 मोबाइल में कभी भी पढ़ें',
              'Instant Download & Lifetime Access',
              '🎁 Share करें और Surprise Gift जीतें',
              '💬 पढ़ते समय सवाल हो? WhatsApp Help से पूछें'
            ];
          }
        }
        finalBenefitsList.innerHTML = bList.map(item => {
          const clean = String(item || '').trim();
          if (!clean) return '';
          const prefix = clean.startsWith('✅') ? '' : '✅ ';
          return `<li>${prefix}${escapeHtml(clean)}</li>`;
        }).filter(Boolean).join('');
      }

      const finalBuyBtn = document.getElementById('final-buy-btn');
      if (finalBuyBtn) {
        finalBuyBtn.style.display = 'inline-flex';
        let isComingSoon = false;
        if (l.status === 'active') {
          isComingSoon = false;
        } else if (l.is_coming_soon === true || l.is_coming_soon === 'true' || l.status === 'coming_soon') {
          isComingSoon = true;
        } else {
          isComingSoon = (b.status === 'coming_soon' || b.isComingSoon === true);
        }

        if (!isComingSoon) {
          if (isDemo) {
            finalBuyBtn.href = window.buildSafeCheckoutUrl(targetMainId);
            finalBuyBtn.innerHTML = `🛒 सम्पूर्ण मुख्य पुस्तक खरीदें (₹${offer})`;
            finalBuyBtn.style.background = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)';
            finalBuyBtn.style.color = '#ffffff';
            finalBuyBtn.onclick = null;
          } else if (isFree) {
            const dlUrl = l.freePdf || l.free_pdf || b.freePdf || `download.html?book=${encodeURIComponent(rawId)}`;
            finalBuyBtn.href = dlUrl;
            finalBuyBtn.innerHTML = `📥 मुफ़्त डाउनलोड करें`;
            finalBuyBtn.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
            finalBuyBtn.style.color = '#ffffff';
            finalBuyBtn.onclick = null;
          } else {
            finalBuyBtn.href = window.buildSafeCheckoutUrl(b.id || currentBookId);
            finalBuyBtn.innerHTML = `🛒 Buy Now`;
            finalBuyBtn.style.background = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)';
            finalBuyBtn.style.color = '#ffffff';
            finalBuyBtn.onclick = null;
          }
        } else {
          finalBuyBtn.href = 'javascript:void(0)';
          finalBuyBtn.innerHTML = '🔔 कमिंग सून (Coming Soon)';
        }
      }
    } catch (err) {
      console.error('Error rendering Final Buy Section:', err);
    }
  }



  function renderBookDetails() {
    const landing = currentLandingData || {};
    const book = currentBookData || {};
    const hero = landing.hero || {};
    const details = landing.book_details || landing.bookDetails || {};
    const isAdminManagedBook = isAdminManagedLanding(landing, book);
    const name = details.name || details.title || landing.book_name || landing.bookName || hero.title || book.heading || book.name || currentBookId;

    function setSpecRow(id, text) {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = text || '';
      const tr = el.closest('tr');
      if (tr) {
        tr.style.display = text ? '' : 'none';
      }
    }

    setSpecRow('spec-name', name);
    setSpecRow('spec-lang', details.language || landing.language || book.language || 'Hindi');
    const verifiedPageCount = book.hasWebpPages === true && Number(book.totalPages) > 0
      ? Number(book.totalPages)
      : 0;
    const pageCount = verifiedPageCount || details.pages || landing.totalPages || landing.total_pages || book.totalPages;
    setSpecRow('spec-pages', pageCount ? `${pageCount} Pages` : '');
    const imageCount = details.images || details.total_images || landing.totalImages || landing.total_images || (pageCount ? `${pageCount * 2}+` : '');
    setSpecRow('spec-images', imageCount ? `${imageCount} Real Photos` : '');
    setSpecRow('spec-format', details.format || landing.format || book.format || 'PDF (Digital eBook) & Mobile Reader');
    setSpecRow('spec-author', details.author || landing.author || book.author || 'Aarogyam India');
    setSpecRow('spec-version', `${details.version || landing.version || book.version || '2026'} Edition`);
    const bonusCount = Array.isArray(landing.bonuses) ? landing.bonuses.length : (Array.isArray(landing.bonus_books) ? landing.bonus_books.length : 0);
    setSpecRow('spec-bonus', bonusCount
      ? `${bonusCount} Free Bonus Books + WhatsApp Support`
      : (isAdminManagedBook ? '' : 'Free Bonus PDF + 24×7 AI Support'));

    const tocList = document.getElementById('toc-list');
    const tocPoints = (Array.isArray(landing.table_of_contents) && landing.table_of_contents.length > 0)
      ? landing.table_of_contents
      : (Array.isArray(landing.toc) && landing.toc.length > 0)
        ? landing.toc
        : (Array.isArray(book.table_of_contents) && book.table_of_contents.length > 0)
          ? book.table_of_contents
          : (Array.isArray(book.toc) && book.toc.length > 0)
            ? book.toc
            : [];
    if (tocList) {
      if (tocPoints.length > 0) {
        tocList.innerHTML = tocPoints
          .filter(point => point !== null && point !== undefined && String(point).trim())
          .map(point => `<li>✅ ${escapeHtml(String(point))}</li>`)
          .join('');
      } else {
        const bTitle = (hero.title || book.heading || book.name || 'फसल').trim();
        const fallbackToc = [
          `🌱 ${bTitle} की उन्नत किस्में एवं खेत की तैयारी`,
          `🔬 वैज्ञानिक बुवाई विधि, बीज उपचार एवं उचित दूरी`,
          `💧 ड्रिप, सिंचाई व संपूर्ण पोषण/उर्वरक प्रबंधन शेड्यूल`,
          `🐛 प्रमुख कीटों एवं फफूंद जनित रोगों की सटीक पहचान`,
          `⚡ स्टेज अनुसार अचूक स्प्रे शेड्यूल व दवा डोज चार्ट`,
          `📈 फूलों एवं फलों की ड्रॉपिंग रोकने के विशेष उपाय`,
          `💰 तुड़ाई, ग्रेडिंग व मंडी में अधिकतम भाव पाने के टिप्स`
        ];
        tocList.innerHTML = fallbackToc.map(pt => `<li>✅ ${escapeHtml(pt)}</li>`).join('');
      }
    }
  }

  // ==========================================================
  // FEATURE HIGHLIGHTS / KPI BADGES BAR (KHETI DR. STYLE)
  // ==========================================================
  function renderKpiHighlights() {
    const grid = document.getElementById('kpis-badges-grid');
    if (!grid) return;

    const l = currentLandingData || {};
    const b = currentBookData || {};
    const hero = l.hero || {};

    let badges = [];
    if (hero.features && Array.isArray(hero.features) && hero.features.length > 0) {
      badges = hero.features;
    } else if (l.kpis && Array.isArray(l.kpis) && l.kpis.length > 0) {
      badges = l.kpis;
    } else if (b.features && Array.isArray(b.features) && b.features.length > 0) {
      badges = b.features;
    } else if (l.features && Array.isArray(l.features) && l.features.length > 0) {
      badges = l.features;
    } else {
      const isBusinessOrIncome = (b.category === 'Business' || b.category === 'Digital AI' || (b.id && b.id.toUpperCase() === 'BK018') || (l.category === 'Business'));
      if (isBusinessOrIncome) {
        badges = [
          { icon: 'fa-book-open', text: `${b.totalPages || 120} पेज की सम्पूर्ण गाइड` },
          { icon: 'fa-bolt', text: '60+ घर बैठे कमाई के तरीके' },
          { icon: 'fa-globe', text: '150+ वेरिफाइड वेबसाइट्स लिस्ट' },
          { icon: 'fa-gift', text: 'फ्री बोनस PDF व WhatsApp हेल्प' }
        ];
      } else if (b.category === 'Agriculture' || l.category === 'Agriculture' || (b.id && ['BK001','BK002','BK017'].includes(b.id.toUpperCase()))) {
        badges = [
          { icon: 'fa-seedling', text: `${b.totalPages || 120} पेज की प्रीमियम गाइड` },
          { icon: 'fa-camera', text: '300+ वास्तविक रंगीन फोटो' },
          { icon: 'fa-flask', text: 'सटीक स्प्रे शेड्यूल व फॉर्मूला' },
          { icon: 'fa-gift', text: 'फ्री बोनस PDF व WhatsApp हेल्प' }
        ];
      } else {
        badges = [
          { icon: 'fa-book-open', text: `${b.totalPages || 100} पेज की सम्पूर्ण गाइड` },
          { icon: 'fa-certificate', text: '100% प्रैक्टिकल वैज्ञानिक जानकारी' },
          { icon: 'fa-mobile-screen', text: 'मोबाइल रीडर + HD PDF एक्सेस' },
          { icon: 'fa-gift', text: 'फ्री बोनस PDF व 24×7 हेल्प' }
        ];
      }
    }

    grid.innerHTML = badges.map(badge => {
      let item = (typeof window.parseKpiItem === 'function') ? window.parseKpiItem(badge) : ((typeof parseKpiItem === 'function') ? parseKpiItem(badge) : null);
      if (!item) {
        if (typeof badge === 'string') {
          item = { icon: 'fa-circle-check', title: badge, subtitle: '' };
        } else {
          item = {
            icon: badge.icon || 'fa-circle-check',
            title: badge.text || badge.title || '',
            subtitle: badge.desc || badge.subtitle || ''
          };
        }
      }

      let iconHtml = '<i class="fa-solid fa-circle-check"></i>';
      if (item.icon) {
        if (item.icon.startsWith('fa-') || item.icon.startsWith('fa ')) {
          iconHtml = `<i class="fa-solid ${item.icon}"></i>`;
        } else {
          iconHtml = `<span style="font-size:1.5rem;line-height:1;display:inline-block;">${escapeHtml(item.icon)}</span>`;
        }
      }
      return `
        <div class="ubl-kpi-badge-card" style="display:flex; align-items:${item.subtitle ? 'flex-start' : 'center'}; gap:12px; padding:14px 16px; border-radius:14px; background:#0f172a; border:1.5px solid #334155; box-shadow:0 4px 16px rgba(0,0,0,0.25); transition:all 0.25s ease;">
          <div class="ubl-kpi-icon-wrap" style="width:44px; height:44px; border-radius:12px; display:flex; align-items:center; justify-content:center; background:rgba(255,255,255,0.12); color:#ffffff; font-size:1.25rem; flex-shrink:0; border:1px solid rgba(255,255,255,0.18);">
            ${iconHtml}
          </div>
          <div class="ubl-kpi-badge-content" style="flex:1; min-width:0;">
            <div class="ubl-kpi-badge-title" style="font-size:0.95rem; font-weight:800; color:#ffffff; line-height:1.35;">
              ${escapeHtml(item.title)}
            </div>
            ${item.subtitle ? `<div class="ubl-kpi-badge-subtext" style="font-size:0.84rem; font-weight:500; color:#cbd5e1; line-height:1.45; margin-top:3px;">${escapeHtml(item.subtitle)}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
    const kpiSection = grid.closest('#sec-kpis-highlights') || document.getElementById('sec-kpis-highlights');
    const isHiddenByAdmin = Array.isArray(l.hidden_sections) && l.hidden_sections.includes('sec_kpis');
    if (kpiSection) {
      kpiSection.style.display = isHiddenByAdmin ? 'none' : (badges.length ? '' : 'none');
    }
  }

  // ==========================================================
  // OFFER COUNTDOWN TIMER (PERSISTENT & REAL EXPIRY)
  // ==========================================================
  function renderCountdownTimer() {
    const section = document.getElementById('sec-offer-timer');
    const l = currentLandingData || {};
    const timerCfg = l.timer || {};

    if (!section) return;

    if (timerCfg.enabled === false) {
      section.style.display = 'none';
      return;
    }

    section.style.display = 'block';
    setElemText('timer-badge-text', timerCfg.badge || '⚡ सीमित समय ऑफर');
    if (timerCfg.text) {
      setElemText('timer-message-text', timerCfg.text);
    }

    let minutes = timerCfg.minutes || 15;
    let seconds = 0;

    const minEl = document.getElementById('ubl-clock-minutes');
    const secEl = document.getElementById('ubl-clock-seconds');

    if (timerInterval) clearInterval(timerInterval);

    timerInterval = setInterval(() => {
      if (seconds === 0) {
        if (minutes === 0) {
          minutes = 14;
          seconds = 59;
        } else {
          minutes--;
          seconds = 59;
        }
      } else {
        seconds--;
      }

      if (minEl) minEl.textContent = String(minutes).padStart(2, '0');
      if (secEl) secEl.textContent = String(seconds).padStart(2, '0');
    }, 1000);
  }

  // ==========================================================
  // MULTI-VIDEO ENGINE (AUTO-RESPONSIVE 16:9 & 9:16 SHORTS/REELS)
  // ==========================================================
  function isUblDemoVideo(v) {
    if (!v) return true;
    const raw = `${v.url || ''} ${v.youtube_url || ''} ${v.youtube_id || ''}`;
    return /dQw4w9WgXcQ/i.test(raw);
  }

  let _ublTubeAutoLoaded = false;
  function renderMultiVideos() {
    const section = document.getElementById('sec-book-video');
    const grid = document.getElementById('video-grid-container');
    const l = currentLandingData || {};

    let videos = [];
    if (Array.isArray(l.videos)) {
      videos = l.videos;
    } else if (l.videos && typeof l.videos === 'object') {
      if (l.videos.url || l.videos.youtube_url) {
        videos = [l.videos];
      } else {
        videos = Object.values(l.videos).filter(v => v && (v.url || v.youtube_url));
      }
    }
    videos = videos.filter(v => !isUblDemoVideo(v) && (v.url || v.youtube_url || v.youtube_id));

    if (videos.length === 0 && l.video && l.video.enabled && l.video.youtube_url && !isUblDemoVideo(l.video)) {
      videos = [{
        url: l.video.youtube_url,
        title: l.video.title || '🎥 पुस्तक वीडियो अवलोकन',
        ratio: (l.video.youtube_url.includes('shorts') || l.video.isShorts) ? '9:16' : '16:9',
        description: l.video.description || 'देखें इस पुस्तक के मुख्य अध्याय व लाइव गाइडेंस।'
      }];
    }

    if (!section || !grid) return;
    if (videos.length === 0) {
      if (!_ublTubeAutoLoaded) {
        _ublTubeAutoLoaded = true;
        fetch(`/data/webinar-recordings.json?v=${Math.floor(Date.now() / 300000)}`)
          .then(r => r.ok ? r.json() : null)
          .then(d => {
            const list = (d && (Array.isArray(d) ? d : d.recordings)) || [];
            const valid = list.filter(v => v && v.status !== 'archived' && !isUblDemoVideo(v) && (v.youtube_url || v.video_url || v.youtube_id));
            valid.sort((a, b) => ((b.pinned || b.order_type === 'pinned') ? 1 : 0) - ((a.pinned || a.order_type === 'pinned') ? 1 : 0));
            const picked = valid.slice(0, 3).map(v => ({
              url: v.youtube_url || v.video_url || `https://www.youtube.com/watch?v=${v.youtube_id}`,
              title: v.title || '🎥 AarogyamTube विशेष वीडियो',
              ratio: (v.format === 'short_reel' || String(v.youtube_url || v.video_url || '').includes('shorts')) ? '9:16' : '16:9',
              description: v.description || ''
            }));
            if (picked.length > 0) {
              l.videos = picked;
              renderMultiVideos();
            } else {
              section.style.display = 'none';
            }
          })
          .catch(() => { section.style.display = 'none'; });
        return;
      }
      section.style.display = 'none';
      return;
    }

    section.style.display = 'block';
    if (l.video_title) setElemText('video-section-heading', l.video_title);
    if (l.video_subtitle) setElemText('video-section-subheading', l.video_subtitle);

    const isFbOrInApp = /FBAN|FBAV|Instagram|Line|Twitter|MicroMessenger/i.test(navigator.userAgent || '');
    const hasTtsSupport = ('speechSynthesis' in window) && !isFbOrInApp;
    const isVideoAutoplayAdmin = Boolean(l.video_autoplay || l.videoAutoPlay || l.video?.autoplay || (Array.isArray(l.videos) && l.videos[0]?.autoplay));
    const isAudioAutoplayAdmin = Boolean(l.audio_autoplay !== false && (l.audioAutoPlay !== false) && (l.audio_layer?.autoplay !== false));
    const shouldVideoAutoplay = isVideoAutoplayAdmin || (isAudioAutoplayAdmin && !hasTtsSupport);

    function getUblEmbedUrl(url, autoplay) {
      if (!url) return '';
      const ytId = extractYouTubeId(url);
      if (ytId) {
        const autoParam = autoplay
          ? '?autoplay=1&mute=1&playsinline=1&enablejsapi=1&rel=0&loop=0'
          : '?playsinline=1&rel=0&loop=0';
        return `https://www.youtube.com/embed/${ytId}${autoParam}`;
      }
      return url;
    }

    // --- BULLETPROOF VIDEO UNMUTE ENGINE (BUNDLE STYLE: ZERO CLICKS REQUIRED, AUTO-FULL SOUND) ---
    window.unmuteUblLandingVideo = function(btnEl) {
      const sendCommands = () => {
        const iframes = document.querySelectorAll('#sec-book-video iframe');
        iframes.forEach(iframe => {
          if (iframe && iframe.contentWindow) {
            iframe.contentWindow.postMessage(JSON.stringify({
              event: 'command',
              func: 'unMute',
              args: []
            }), '*');
            iframe.contentWindow.postMessage(JSON.stringify({
              event: 'command',
              func: 'setVolume',
              args: [100]
            }), '*');
            iframe.contentWindow.postMessage(JSON.stringify({
              event: 'command',
              func: 'playVideo',
              args: []
            }), '*');
          }
        });
      };

      sendCommands();
      setTimeout(sendCommands, 200);
      setTimeout(sendCommands, 500);

      const directVideos = document.querySelectorAll('#sec-book-video video');
      directVideos.forEach(v => {
        v.muted = false;
        v.volume = 1.0;
        v.play().catch(() => {});
      });

      if (btnEl) btnEl.style.display = 'none';
      const allOverlays = document.querySelectorAll('.video-unmute-overlay, .ubl-video-unmute-overlay');
      allOverlays.forEach(el => el.style.display = 'none');
    };

    let _hasSetupVideoUnmuteListeners = false;
    function setupFirstGestureVideoUnmute() {
      if (_hasSetupVideoUnmuteListeners) return;
      _hasSetupVideoUnmuteListeners = true;

      const triggerUnmute = () => {
        window.unmuteUblLandingVideo();
      };

      // Listen across any touch, click, scroll or tap anywhere so video unmutes seamlessly
      ['touchstart', 'click', 'scroll', 'pointerdown'].forEach(evt => {
        window.addEventListener(evt, triggerUnmute, { passive: true });
      });

      // Automatically unmute when video section enters viewport
      const videoSec = document.getElementById('sec-book-video');
      if (videoSec && 'IntersectionObserver' in window) {
        const obs = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              window.unmuteUblLandingVideo();
            }
          });
        }, { threshold: 0.1 });
        obs.observe(videoSec);
      }
    }

    if (shouldVideoAutoplay) {
      setupFirstGestureVideoUnmute();
    }

    // If single video, render dedicated centered player
    if (videos.length === 1) {
      const v = videos[0];
      const vUrl = v.url || v.youtube_url || '';
      const ytId = extractYouTubeId(vUrl);
      if (!ytId) {
        section.style.display = 'none';
        return;
      }
      const isVertical = (vUrl.includes('shorts') || v.ratio === '9:16' || v.format === '9:16' || v.isShorts);
      const playerClass = isVertical ? 'ubl-video-player-9-16' : 'ubl-video-player-16-9';
      const embedUrl = getUblEmbedUrl(vUrl, shouldVideoAutoplay);
      const unmutePillHtml = shouldVideoAutoplay ? `
        <div class="video-unmute-overlay" onclick="window.unmuteUblLandingVideo(this)" style="position:absolute; bottom:16px; left:50%; transform:translateX(-50%); background:rgba(15,23,42,0.92); color:#fff; padding:6px 14px; border-radius:24px; font-weight:800; font-size:0.8rem; border:1.5px solid #fbbf24; cursor:pointer; z-index:10; display:inline-flex; align-items:center; gap:6px; box-shadow:0 6px 18px rgba(0,0,0,0.6); pointer-events:auto;">
          <span>🔊</span> <span>आवाज़ चालू करें</span>
        </div>
      ` : '';

      grid.innerHTML = `
        <div style="grid-column: 1 / -1; width: 100%;">
          <div class="${playerClass}" style="position: relative;">
            <div class="video-inner">
              <iframe 
                src="${embedUrl}" 
                title="${escapeHtml(v.title || 'Video')}" 
                onload="setTimeout(window.unmuteUblLandingVideo, 400)"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                allowfullscreen>
              </iframe>
            </div>
            ${unmutePillHtml}
          </div>
          <div style="text-align: center; margin-top: 14px;">
            <h3 style="font-size: 1.15rem; font-weight: 800; color: #1e293b; margin: 0 0 4px 0;">${escapeHtml(v.title || '🎥 वीडियो अवलोकन')}</h3>
            ${v.description ? `<p style="font-size: 0.88rem; color: #64748b; margin: 0;">${escapeHtml(v.description)}</p>` : ''}
          </div>
        </div>
      `;
      return;
    }

    grid.innerHTML = videos.map((v, idx) => {
      const vUrl = v.url || v.youtube_url || '';
      const ytId = extractYouTubeId(vUrl);
      if (!ytId) return '';
      const isVertical = (vUrl.includes('shorts') || v.ratio === '9:16' || v.format === '9:16' || v.isShorts);
      const frameClass = isVertical ? 'ubl-video-frame-wrap-9-16' : 'ubl-video-frame-wrap-16-9';
      const isCardAutoPlay = (idx === 0 && shouldVideoAutoplay);
      const embedUrl = getUblEmbedUrl(vUrl, isCardAutoPlay);
      const unmutePillHtml = isCardAutoPlay ? `
        <div class="video-unmute-overlay" onclick="window.unmuteUblLandingVideo(this)" style="position:absolute; bottom:10px; left:50%; transform:translateX(-50%); background:rgba(15,23,42,0.92); color:#fff; padding:6px 14px; border-radius:24px; font-weight:800; font-size:0.78rem; border:1.5px solid #fbbf24; cursor:pointer; z-index:10; display:inline-flex; align-items:center; gap:5px; box-shadow:0 4px 14px rgba(0,0,0,0.5); pointer-events:auto;">
          <span>🔊</span> <span>आवाज़ चालू करें</span>
        </div>
      ` : '';

      return `
        <div class="ubl-video-card">
          <div class="${frameClass}" style="position: relative;">
            <iframe 
              src="${embedUrl}" 
              title="${escapeHtml(v.title || 'Video')}" 
              onload="setTimeout(window.unmuteUblLandingVideo, 400)"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
              allowfullscreen>
            </iframe>
            ${unmutePillHtml}
          </div>
          <div class="ubl-video-card-info">
            <h4>${escapeHtml(v.title || '🎥 वीडियो अवलोकन')}</h4>
            ${v.description ? `<p>${escapeHtml(v.description)}</p>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  // ==========================================================
  // PINCH-TO-ZOOM INTERACTIVE LIGHTBOX & SLIDER DELEGATION
  // ==========================================================
  function renderPinchZoomLightbox() {
    window.openPinchZoomLightbox = function (url) {
      const activeList = (window.activePreviewGalleryList && window.activePreviewGalleryList.length > 0)
        ? window.activePreviewGalleryList
        : null;

      if (typeof window.openUniversalGalleryLightbox === 'function') {
        window.openUniversalGalleryLightbox(url, activeList);
        return;
      }

      // Safe fallback if standalone lightbox is still preparing
      const modal = document.getElementById('ubl-pinch-lightbox');
      const img = document.getElementById('ubl-pinch-img');
      if (!modal || !img) return;
      img.src = window.resolveImageSrc(url);
      img.onerror = function() { if (window.handleImageError) window.handleImageError(this); };
      modal.style.display = 'flex';
    };
  }

  // ==========================================================
  // SUGGESTED BOOKS / FREQUENTLY BOUGHT TOGETHER (2-BOOK COMBO)
  // ==========================================================
  function renderSuggestedBooksSection() {
    const section = document.getElementById('sec-suggested-books');
    const grid = document.getElementById('suggested-books-grid');

    if (!section || !grid) return;

    const l = currentLandingData || {};
    let comboBooks = [];

    // 1. Include primary book first
    comboBooks.push({
      id: currentBookData.id || currentBookId || 'BK001',
      tag: '🌾 मुख्य पुस्तक',
      heading: currentLandingData.hero?.title || currentBookData.heading || currentBookData.name || 'मुख्य ई-बुक गाइड',
      cover: currentLandingData.hero?.cover_image || currentBookData.cover || '/images/books/kharif-master-guide-2026-cover.webp',
      offerPrice: parseInt(currentLandingData.hero?.offer_price || currentBookData.offerPrice || 99, 10),
      mrp: parseInt(currentLandingData.hero?.mrp || currentBookData.mrp || 299, 10),
      desc: currentBookData.totalPages ? `${currentBookData.totalPages}+ रंगीन पेज • सम्पूर्ण Practical Guide` : '150+ पेज • 40+ फसलें • रोग व खाद प्रबंधन'
    });

    // 2. Determine 2nd book in combo
    const primaryId = (currentBookData.id || currentBookId || 'BK001').trim().toUpperCase();
    const currentCat = (currentBookData.category || l.category || '').toLowerCase();
    const isBusinessOrIncome = currentCat.includes('business') || currentCat.includes('digital') || currentCat.includes('income') || primaryId === 'BK018';

    if (l.suggested_books_list && l.suggested_books_list.length > 0) {
      l.suggested_books_list.forEach(sb => {
        const suggestedId = (sb.link || sb.id || '').trim().toUpperCase();
        if (!suggestedId || suggestedId === primaryId || comboBooks.some(book => book.id.toUpperCase() === suggestedId)) return;
        const matchingBook = allBooks.find(b => b && b.id && b.id.toUpperCase() === suggestedId);
        const autoDesc = sb.desc || (matchingBook && Array.isArray(matchingBook.features) && matchingBook.features[0]) || `${matchingBook?.totalPages || 120}+ पेज • सम्पूर्ण गाइड`;
        comboBooks.push({
          id: suggestedId,
          tag: '🏆 Bestseller Guide',
          heading: sb.title || matchingBook?.heading || matchingBook?.name || 'संबंधित ई-बुक',
          cover: sb.image || matchingBook?.cover || matchingBook?.thumbnail || '/images/books/ai-website-guide-cover.webp',
          offerPrice: parseInt(sb.offerPrice || matchingBook?.offerPrice || 99, 10),
          mrp: parseInt(sb.mrp || matchingBook?.mrp || 299, 10),
          desc: autoDesc
        });
      });
    } else {
      // Pick alternative companion book from library matching category
      let otherBook = allBooks.find(b => b.id && b.id.toUpperCase() !== primaryId && (b.status === 'active' || !b.status) && (b.category || '').toLowerCase() === currentCat);
      if (!otherBook) {
        if (isBusinessOrIncome) {
          otherBook = allBooks.find(b => b.id && b.id.toUpperCase() === 'BK006') || allBooks.find(b => b.id && b.id.toUpperCase() !== primaryId && (b.status === 'active' || !b.status));
        } else {
          otherBook = allBooks.find(b => b.id && b.id.toUpperCase() !== primaryId && (b.status === 'active' || !b.status));
        }
      }

      if (!otherBook) {
        otherBook = isBusinessOrIncome ? {
          id: 'BK006',
          heading: 'AI वेबसाइट व डिजिटल बिज़नेस मास्टर गाइड',
          cover: '/images/books/ai-website-guide-cover.webp',
          offerPrice: 99,
          mrp: 299,
          desc: '120+ रंगीन पेज • 100+ AI टूल्स व प्रैक्टिकल गाइड'
        } : {
          id: primaryId === 'BK002' ? 'BK001' : 'BK002',
          name: primaryId === 'BK002' ? 'खरीफ फसल मास्टर गाइड 2026' : 'खेती का डॉक्टर (Pocket Doctor)',
          heading: primaryId === 'BK002' ? 'खरीफ फसल मास्टर गाइड 2026' : 'खेती का डॉक्टर (Pocket Doctor)',
          cover: primaryId === 'BK002' ? '/images/books/kharif-master-guide-2026-cover.webp' : '/images/books/fasal-ka-doctor-cover.webp',
          offerPrice: 99,
          mrp: 299,
          desc: '120+ रंगीन पेज • 300+ फोटो • प्रैक्टिकल गाइड'
        };
      }

      const autoDesc = otherBook.desc || (Array.isArray(otherBook.features) && otherBook.features[0]) || `${otherBook.totalPages || 120}+ रंगीन पेज • सम्पूर्ण गाइड`;
      comboBooks.push({
        id: otherBook.id,
        tag: otherBook.id === 'BK002' ? '🏆 Bestseller Guide' : (isBusinessOrIncome ? '🚀 Bestseller Guide' : '🌾 कृषि मास्टर गाइड'),
        heading: otherBook.heading || otherBook.name,
        cover: otherBook.cover || otherBook.thumbnail || (isBusinessOrIncome ? '/images/books/ai-website-guide-cover.webp' : '/images/books/fasal-ka-doctor-cover.webp'),
        offerPrice: parseInt(otherBook.offerPrice || 99, 10),
        mrp: parseInt(otherBook.mrp || 299, 10),
        desc: autoDesc
      });
    }

    // Limit to top 2 for clean side-by-side combo like Kheti Dr
    const displayBooks = comboBooks.filter((book, index, books) =>
      books.findIndex(candidate => candidate.id.toUpperCase() === book.id.toUpperCase()) === index
    );
    const totalPrice = displayBooks.reduce((sum, b) => sum + (parseInt(b.offerPrice, 10) || 99), 0);

    grid.innerHTML = displayBooks.map((b, idx) => `
      <div class="ubl-combo-book-card">
        <img src="${window.resolveImageSrc(b.cover)}" alt="${escapeHtml(b.heading)}" class="ubl-combo-book-thumb" loading="lazy" decoding="async" onerror="window.handleImageError(this)" style="animation: ublFloatSoft2D 3.5s ease-in-out infinite ${idx * 1.2}s;">
        <div style="text-align: left; flex: 1;">
          <span class="ubl-combo-tag" style="background:${idx === 0 ? '#16a34a' : '#0284c7'};">${b.tag || '🏆 Bestseller Guide'}</span>
          <h3 style="font-size: 1.05rem; font-weight: 900; color: #1e293b; margin: 4px 0 2px 0;">${escapeHtml(b.heading)}</h3>
          <p style="font-size: 0.78rem; color: #64748b; margin: 0 0 8px 0;">${escapeHtml(b.desc || '120+ रंगीन पेज • 300+ फोटो')}</p>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span style="font-size: 1.25rem; font-weight: 900; color: #16a34a;">₹${b.offerPrice || 99}</span>
            <span style="font-size: 0.82rem; text-decoration: line-through; color: #94a3b8;">₹${b.mrp || 299}</span>
            <button type="button" class="ubl-btn-add-cart-mini" onclick="window.addSuggestedBookToCart('${b.id}', '${escapeHtml(b.heading)}', ${b.offerPrice || 99}, this)">
              <i class="fa-solid fa-cart-plus"></i> कार्ट में जोड़ें
            </button>
          </div>
        </div>
      </div>
    `).join('');

    // Setup Both Books Combo CTA Button (Dynamic Price Calculation e.g. ₹198)
    const comboBtn = document.getElementById('btn-add-both-combo-books');
    if (comboBtn) {
      comboBtn.innerHTML = `📦 दोनों पुस्तकें कार्ट में जोड़ें (₹${totalPrice})`;
      comboBtn.onclick = function() {
        try {
          const raw = localStorage.getItem('AI_CART_ITEMS');
          let items = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(items)) items = [];
          displayBooks.forEach(db => {
            const cleanId = (db.id || 'BK001').toUpperCase();
            if (!items.includes(cleanId)) items.push(cleanId);
          });
          localStorage.setItem('AI_CART_ITEMS', JSON.stringify(items));
          updateCartCountBadge();

          if (typeof window.fbq === 'function') {
            window.fbq('track', 'AddToCart', {
              content_name: `Combo: ${displayBooks.map(x => x.heading).join(' + ')}`,
              content_ids: displayBooks.map(x => x.id),
              value: totalPrice,
              currency: 'INR'
            });
          }
          if (typeof window.gtag === 'function') {
            window.gtag('event', 'add_to_cart', {
              items: displayBooks.map(x => ({ item_id: x.id, item_name: x.heading, price: x.offerPrice })),
              value: totalPrice,
              currency: 'INR'
            });
          }

          const originalHTML = comboBtn.innerHTML;
          comboBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> दोनों पुस्तकें कार्ट में जुड़ गईं!';
          comboBtn.style.background = '#15803d';
          setTimeout(() => {
            comboBtn.innerHTML = originalHTML;
            comboBtn.style.background = '';
          }, 2500);

          showCartToast(`🛒 दोनों पुस्तकें कार्ट में जोड़ दी गई हैं! (कुल: ${items.length})`);
        } catch (e) {
          console.error('Add both books error:', e);
        }
      };
    }

    window.addSuggestedBookToCart = function(bId, bTitle, bPrice, btnElement) {
      try {
        const raw = localStorage.getItem('AI_CART_ITEMS');
        let items = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(items)) items = [];
        const cleanId = (bId || 'BK002').toUpperCase();
        if (!items.includes(cleanId)) {
          items.push(cleanId);
          localStorage.setItem('AI_CART_ITEMS', JSON.stringify(items));
        }
        updateCartCountBadge();

        if (typeof window.fbq === 'function') {
          window.fbq('track', 'AddToCart', {
            content_name: bTitle || 'Suggested Book',
            content_ids: [cleanId],
            value: bPrice || 99,
            currency: 'INR'
          });
        }
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'add_to_cart', {
            items: [{ item_id: cleanId, item_name: bTitle, price: bPrice }],
            value: bPrice,
            currency: 'INR'
          });
        }

        if (btnElement) {
          const originalHTML = btnElement.innerHTML;
          btnElement.innerHTML = '<i class="fa-solid fa-check"></i> कार्ट में जुड़ा';
          btnElement.style.background = '#15803d';
          setTimeout(() => {
            btnElement.innerHTML = originalHTML;
            btnElement.style.background = '';
          }, 2200);
        }

        showCartToast(`🛒 '${bTitle || "ई-बुक"}' कार्ट में जोड़ दी गई है! (कुल: ${items.length})`);
      } catch (e) {
        console.error('addSuggestedBookToCart error:', e);
      }
    };
  }

  // Update Cart Counter Badge in Header
  function updateCartCountBadge() {
    try {
      const raw = localStorage.getItem('AI_CART_ITEMS');
      const items = raw ? JSON.parse(raw) : [];
      const count = Array.isArray(items) ? items.length : 0;
      const badges = document.querySelectorAll('#cart-count-badge, .cart-count-badge');
      badges.forEach(b => {
        b.textContent = count;
        b.style.display = count > 0 ? 'flex' : 'flex';
      });
    } catch (e) {}
  }

  // Non-blocking Cart Toast
  function showCartToast(msg) {
    const toast = document.getElementById('cart-toast-notif');
    const msgEl = document.getElementById('cart-toast-msg');
    if (!toast || !msgEl) return;
    msgEl.textContent = msg;
    toast.style.transform = 'translateY(0)';
    toast.style.opacity = '1';
    toast.style.pointerEvents = 'auto';

    clearTimeout(window._ublCartToastTimer);
    window._ublCartToastTimer = setTimeout(() => {
      toast.style.transform = 'translateY(-30px)';
      toast.style.opacity = '0';
      toast.style.pointerEvents = 'none';
    }, 3500);
  }

  // ==========================================================
  // CUSTOMER REVIEWS WITH AVATARS (👨/👩)
  // ==========================================================
  function renderCustomCustomerReviews() {
    const grid = document.getElementById('reviews-grid');
    if (!grid) return;
    const l = currentLandingData || {};
    const b = currentBookData || {};
    const rawId = String(l.id || b.id || currentBookId || 'BK001').toUpperCase();
    const isAdminManagedBook = isAdminManagedLanding(l, b);

    const bookTitleClean = (l.hero?.title || b.heading || b.name || 'इस विषय').replace(/मास्टर गाइड|सम्पूर्ण गाइड|गाइड/gi, '').trim();
    const defaultReviews = [
      { name: 'रमेश पटेल', location: 'रतलाम, मध्य प्रदेश', rating: 5, gender: 'male', comment: `सरल भाषा और वास्तविक फोटो के कारण रोग पहचानना बहुत आसान हो गया। ${bookTitleClean} की समस्याओं का सटीक समाधान मिला।` },
      { name: 'अनिता शर्मा', location: 'उदयपुर, राजस्थान', rating: 5, gender: 'female', comment: `पौधों के पोषण और स्प्रे की सही मात्रा सीखने के लिए ${bookTitleClean} की यह सबसे अच्छी और वैज्ञानिक किताब है।` },
      { name: 'तरुण कुमार मिश्रा', location: 'वाराणसी, उत्तर प्रदेश', rating: 5, gender: 'male', comment: `कृषि विद्यार्थियों और प्रगतिशील किसानों के लिए भी यह एक बेहतरीन Practical Guide है।` },
      { name: 'दिनेश दाऊ', location: 'गुना, मध्य प्रदेश', rating: 5, gender: 'male', comment: `कम कीमत में इतनी उपयोगी व व्यावहारिक जानकारी मिलना वास्तव में हम किसानों के लिए शानदार है।` }
    ];

    let approvedAdditions = [];
    try {
      const allApproved = JSON.parse(localStorage.getItem('AOI_APPROVED_REVIEWS') || '[]');
      if (Array.isArray(allApproved)) {
        approvedAdditions = allApproved.filter(ar => ar && (ar.book_id === rawId || (!ar.book_id && !isAdminManagedBook))).map(ar => ({
          name: ar.user_name || ar.name,
          location: ar.location || 'भारत',
          rating: ar.rating || 5,
          comment: ar.review_text || ar.comment || '',
          gender: 'male'
        }));
      }
    } catch(e) {}

    const configuredReviews = (Array.isArray(l.reviews) && l.reviews.length > 0) ? l.reviews :
      (Array.isArray(l.testimonials) && l.testimonials.length > 0) ? l.testimonials :
      (Array.isArray(l.customer_reviews) && l.customer_reviews.length > 0) ? l.customer_reviews :
      (Array.isArray(b.reviews) && b.reviews.length > 0) ? b.reviews :
      (Array.isArray(b.testimonials) && b.testimonials.length > 0) ? b.testimonials : [];
    const rawReviews = [...approvedAdditions, ...(configuredReviews.length ? configuredReviews : defaultReviews)];
    const reviewSection = grid.closest('#sec-customer-reviews') || document.getElementById('sec-customer-reviews');
    const isHiddenByAdmin = Array.isArray(l.hidden_sections) && l.hidden_sections.includes('sec_reviews');
    if (reviewSection) {
      reviewSection.style.display = isHiddenByAdmin ? 'none' : (rawReviews.length ? '' : 'none');
    }

    grid.innerHTML = rawReviews.map(r => {
      const avatarHtml = r.photo || r.avatar ? 
        `<img src="${window.resolveImageSrc(r.photo || r.avatar)}" alt="${escapeHtml(r.name)}" class="ubl-review-avatar-img" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:1.5px solid #0284c7;" onerror="this.outerHTML='<div class=\\'ubl-review-avatar-icon\\'>👨‍🌾</div>'" />` : 
        `<div class="ubl-review-avatar-icon" style="width:42px;height:42px;border-radius:50%;background:#eff6ff;border:1.5px solid #0284c7;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">${(r.gender === 'female') ? '👩‍🌾' : '👨‍🌾'}</div>`;

      const comment = r.comment || r.text || '';
      return `
        <div class="review-card" style="background:#ffffff; border:1.5px solid #e2e8f0; border-radius:16px; padding:18px; box-shadow:0 6px 18px rgba(0,0,0,0.06); display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <div class="review-stars" style="color:#eab308; font-size:0.95rem; margin-bottom:8px; letter-spacing:2px;">${'★'.repeat(r.rating || 5)}</div>
            <p style="font-size:0.86rem; color:#334155; line-height:1.5; margin:0 0 14px 0;">"${escapeHtml(comment)}"</p>
          </div>
          <div class="ubl-review-avatar-wrap" style="display:flex; align-items:center; gap:10px; border-top:1px solid #f1f5f9; padding-top:10px;">
            ${avatarHtml}
            <div>
              <h4 style="margin:0;font-size:0.92rem;font-weight:800;color:#0f172a;">${escapeHtml(r.name || 'किसान मित्र')}</h4>
              <small style="color:#64748b;font-size:0.75rem;">📍 ${escapeHtml(r.location || r.role || 'भारत')}</small>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Safe Zero-Egress Cloud reviews from Supabase or shared cache
    try {
      const renderBookSurveyCards = (surveys) => {
        if (!Array.isArray(surveys) || surveys.length === 0) return;
        const bId = String(rawId || '').toUpperCase();
        surveys.forEach(s => {
          if (document.getElementById(s.id)) return;
          const ans = s.category_answers || {};
          if (ans.status === 'rejected') return;
          const targetBook = String(ans.book_id || ans.page_id || '').toUpperCase();
          if (targetBook && targetBook !== bId && !targetBook.includes('BOOK')) return;
          if (!targetBook && isAdminManagedBook) return;
          const comment = ans.comment || ans.text;
          if (!comment) return;

          const card = document.createElement('div');
          card.className = 'review-card';
          card.id = s.id;
          card.style.cssText = 'background:#ffffff; border:1.8px solid #22c55e; border-radius:16px; padding:18px; box-shadow:0 6px 18px rgba(34,197,94,0.12); display:flex; flex-direction:column; justify-content:space-between; animation:fadeIn 0.3s ease;';
          if (reviewSection) reviewSection.style.display = '';
          card.innerHTML = `
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <div class="review-stars" style="color:#eab308; font-size:0.95rem; letter-spacing:2px;">${'★'.repeat(ans.rating || 5)}</div>
                <span style="background:#22c55e; color:#fff; font-size:0.68rem; font-weight:900; padding:2px 8px; border-radius:10px;">✓ प्रमाणित पाठक</span>
              </div>
              <p style="font-size:0.86rem; color:#334155; line-height:1.5; margin:0 0 14px 0;">"${escapeHtml(comment)}"</p>
            </div>
            <div class="ubl-review-avatar-wrap" style="display:flex; align-items:center; gap:10px; border-top:1px solid #dcfce7; padding-top:10px;">
              <div class="ubl-review-avatar-icon" style="width:40px;height:40px;border-radius:50%;background:#dcfce7;border:1.5px solid #22c55e;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">👤</div>
              <div>
                <h4 style="margin:0;font-size:0.92rem;font-weight:800;color:#0f172a;">${escapeHtml(s.name || 'किसान मित्र')}</h4>
                <small style="color:#15803d;font-size:0.75rem;font-weight:700;">📍 ${escapeHtml(s.state || s.district || 'भारत')}</small>
              </div>
            </div>
          `;
          grid.prepend(card);
        });
      };

      const REVIEW_CACHE_KEY = 'AOI_CACHED_PUBLIC_REVIEWS';
      const REVIEW_CACHE_TTL = 6 * 60 * 60 * 1000;
      let hasFreshCache = false;

      try {
        const cachedRaw = localStorage.getItem(REVIEW_CACHE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed && Array.isArray(parsed.surveys) && parsed.surveys.length > 0) {
            renderBookSurveyCards(parsed.surveys);
            if (Date.now() - (parsed._ts || 0) < REVIEW_CACHE_TTL) {
              hasFreshCache = true; // 🛡️ Zero egress: skip network call completely
            }
          }
        }
      } catch (e) {}

      if (!hasFreshCache) {
        const SUPABASE_REST_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1';
        const SUPABASE_ANON_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
        fetch(`${SUPABASE_REST_URL}/surveys?select=id,name,mobile,state,district,selected_categories,category_answers,created_at&selected_categories=cs.{"customer_review"}&order=created_at.desc&limit=40`, {
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
          }
        })
        .then(res => res.ok ? res.json() : [])
        .then(surveys => {
          if (!Array.isArray(surveys) || surveys.length === 0) return;
          try {
            localStorage.setItem(REVIEW_CACHE_KEY, JSON.stringify({ surveys: surveys, _ts: Date.now() }));
          } catch (e) {}
          renderBookSurveyCards(surveys);
        })
        .catch(() => {});
      }
    } catch(e) {}

    // Append Write Review & Wishlist CTA Buttons
    let reviewActionWrap = document.getElementById('ubl-write-review-action-wrap');
    if (!reviewActionWrap && grid.parentElement) {
      reviewActionWrap = document.createElement('div');
      reviewActionWrap.id = 'ubl-write-review-action-wrap';
      reviewActionWrap.style.textAlign = 'center';
      reviewActionWrap.style.marginTop = '22px';
      
      let isWishlisted = false;
      try {
        const wList = JSON.parse(localStorage.getItem('AAROGYAM_WISHLIST') || localStorage.getItem('AOI_MKT_WISHLIST') || '[]');
        isWishlisted = wList.some(item => (typeof item === 'string' ? item === rawId : item.id === rawId));
      } catch(e) {}

      reviewActionWrap.innerHTML = `
        <div style="display:inline-flex; align-items:center; gap:12px; flex-wrap:wrap; justify-content:center;">
          <button type="button" onclick="window.openCustomerReviewModal('${rawId}', '${escapeHtml(b.title || l.title || b.heading || 'पुस्तक')}')" style="background: linear-gradient(135deg, #16a34a, #15803d); color: #ffffff; font-weight: 800; padding: 12px 24px; border-radius: 30px; border: none; cursor: pointer; font-size: 0.92rem; box-shadow: 0 4px 16px rgba(22,163,74,0.35); display: inline-flex; align-items: center; gap: 8px;">
            <span>⭐</span> <span>अपना अनुभव व रिव्यू साझा करें (Write Review)</span>
          </button>
          <button type="button" onclick="window.toggleBookLandingWishlist('${rawId}', '${escapeHtml(b.heading || b.name || l.title || 'पुस्तक')}')" id="ubl-wishlist-toggle-btn" style="background: #ffffff; color: #ef4444; border: 2px solid #ef4444; font-weight: 800; padding: 11px 22px; border-radius: 30px; cursor: pointer; font-size: 0.92rem; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 4px 12px rgba(239,68,68,0.15);">
            <span id="ubl-wishlist-heart-icon">${isWishlisted ? '❤️' : '🤍'}</span> <span id="ubl-wishlist-btn-text">${isWishlisted ? 'विशलिस्ट में सुरक्षित है' : 'विशलिस्ट में जोड़ें'}</span>
          </button>
        </div>
      `;
      grid.parentElement.appendChild(reviewActionWrap);
    }
  }

  // Universal Wishlist Toggle Engine
  window.toggleBookLandingWishlist = function(bookId, bookTitle) {
    try {
      let list = JSON.parse(localStorage.getItem('AAROGYAM_WISHLIST') || localStorage.getItem('AOI_MKT_WISHLIST') || '[]');
      const exists = list.some(item => (typeof item === 'string' ? item === bookId : item.id === bookId));
      const btnText = document.getElementById('ubl-wishlist-btn-text');
      const heartIcon = document.getElementById('ubl-wishlist-heart-icon');

      if (exists) {
        list = list.filter(item => (typeof item === 'string' ? item !== bookId : item.id !== bookId));
        if (btnText) btnText.textContent = 'विशलिस्ट में जोड़ें';
        if (heartIcon) heartIcon.textContent = '🤍';
        alert(`'${bookTitle}' को विशलिस्ट से हटा दिया गया।`);
      } else {
        list.push({ id: bookId, title: bookTitle, addedAt: new Date().toISOString() });
        if (btnText) btnText.textContent = 'विशलिस्ट में सुरक्षित है';
        if (heartIcon) heartIcon.textContent = '❤️';
        alert(`❤️ '${bookTitle}' आपकी विशलिस्ट में सुरक्षित हो गई है!`);
      }
      localStorage.setItem('AAROGYAM_WISHLIST', JSON.stringify(list));
      localStorage.setItem('AOI_MKT_WISHLIST', JSON.stringify(list));
    } catch(e) {}
  };

  // Customer Review Submission Modal
  // Customer Review Submission Modal
  window.openCustomerReviewModal = function(bookId, bookTitle) {
    let modal = document.getElementById('ubl-customer-review-modal');
    if (modal) modal.remove();

    let authUser = null;
    try {
      if (window.V1_SESSION && typeof window.V1_SESSION.getCurrentUser === 'function') {
        authUser = window.V1_SESSION.getCurrentUser();
      }
    } catch(e) {}
    if (!authUser) {
      try {
        authUser = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || localStorage.getItem('UCAS_USER') || 'null');
      } catch(e) {}
    }
    const authMobile = authUser?.mobile || authUser?.phone || localStorage.getItem('aim_user_mobile') || localStorage.getItem('aarogyam_user_phone') || '';
    const authName = (authUser?.full_name && authUser.full_name !== 'Valued Member') ? authUser.full_name : (authUser?.name || localStorage.getItem('aim_user_name') || localStorage.getItem('aarogyam_user_name') || '');
    const authLoc = authUser?.district ? `${authUser.district}, ${authUser.State || authUser.state || ''}` : (authUser?.State || authUser?.state || authUser?.city || 'भारत');
    const isRegistered = !!(authName && authMobile);

    modal = document.createElement('div');
    modal.id = 'ubl-customer-review-modal';
    modal.style.position = 'fixed';
    modal.style.top = '0';
    modal.style.left = '0';
    modal.style.width = '100%';
    modal.style.height = '100%';
    modal.style.background = 'rgba(0,0,0,0.65)';
    modal.style.backdropFilter = 'blur(4px)';
    modal.style.zIndex = '999999';
    modal.style.display = 'flex';
    modal.style.alignItems = 'center';
    modal.style.justifyContent = 'center';
    modal.style.padding = '16px';
    modal.style.boxSizing = 'border-box';
    modal.innerHTML = `
      <div style="background:#ffffff; border-radius:18px; max-width:440px; width:100%; padding:24px; box-shadow:0 20px 50px rgba(0,0,0,0.3); border:2px solid #86efac; position:relative; font-family:'Outfit',sans-serif;">
        <button onclick="document.getElementById('ubl-customer-review-modal').remove()" style="position:absolute; top:12px; right:14px; background:#f1f5f9; border:none; font-size:20px; color:#64748b; cursor:pointer; width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center;">&times;</button>
        
        <div style="text-align:center; margin-bottom:14px;">
          <div style="width:50px; height:50px; border-radius:50%; background:#dcfce7; color:#16a34a; font-size:24px; display:flex; align-items:center; justify-content:center; margin:0 auto 8px;">⭐</div>
          <h3 style="margin:0; font-size:1.15rem; font-weight:900; color:#0f172a;">अपना अनुभव साझा करें</h3>
          <p style="margin:4px 0 0 0; font-size:0.82rem; color:#64748b;" id="crm-modal-book-subtitle">${escapeHtml(bookTitle || 'पुस्तक')} के बारे में आपकी समीक्षा</p>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          ${isRegistered ? `
            <div style="background:#f0fdf4; border:1.5px solid #86efac; border-radius:12px; padding:10px 14px; display:flex; align-items:center; gap:10px;">
              <div style="width:36px; height:36px; border-radius:50%; background:#22c55e; color:#ffffff; display:flex; align-items:center; justify-content:center; font-size:1rem; font-weight:900; flex-shrink:0;">✓</div>
              <div style="flex:1;">
                <div style="font-size:0.92rem; font-weight:800; color:#14532d;">${escapeHtml(authName)}</div>
                <div style="font-size:0.75rem; color:#16a34a; font-weight:700;">📱 ${escapeHtml(authMobile)} ${authLoc ? `• 📍 ${escapeHtml(authLoc)}` : ''}</div>
              </div>
              <span style="background:#22c55e; color:#fff; font-size:0.68rem; font-weight:900; padding:2px 8px; border-radius:10px;">सत्यापित पाठक</span>
            </div>
            <input type="hidden" id="crm-input-name" value="${escapeHtml(authName)}" />
            <input type="hidden" id="crm-input-location" value="${escapeHtml(authLoc || 'भारत')}" />
            <input type="hidden" id="crm-input-mobile" value="${escapeHtml(authMobile)}" />
            <input type="hidden" id="crm-input-profile-id" value="${escapeHtml(authUser?.id || '')}" />
          ` : `
            <div>
              <label style="font-size:0.8rem; font-weight:800; color:#334155; display:block; margin-bottom:3px;">आपका नाम: *</label>
              <input type="text" id="crm-input-name" placeholder="उदा. रमेश पटेल" style="width:100%; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:8px; font-weight:700; box-sizing:border-box;" required />
            </div>

            <div>
              <label style="font-size:0.8rem; font-weight:800; color:#334155; display:block; margin-bottom:3px;">जिला एवं राज्य: *</label>
              <input type="text" id="crm-input-location" placeholder="उदा. उज्जैन, मध्य प्रदेश" style="width:100%; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:8px; font-weight:700; box-sizing:border-box;" required />
            </div>
            <input type="hidden" id="crm-input-mobile" value="" />
            <input type="hidden" id="crm-input-profile-id" value="" />
          `}

          <div>
            <label style="font-size:0.8rem; font-weight:800; color:#334155; display:block; margin-bottom:3px;">स्टार रेटिंग:</label>
            <select id="crm-input-rating" style="width:100%; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:8px; font-weight:800; color:#eab308; box-sizing:border-box;">
              <option value="5" selected>⭐⭐⭐⭐⭐ (5 स्टार - बहुत उपयोगी)</option>
              <option value="4">⭐⭐⭐⭐ (4 स्टार - अच्छी किताब)</option>
              <option value="3">⭐⭐⭐ (3 स्टार - ठीक-ठाक)</option>
            </select>
          </div>

          <div>
            <label style="font-size:0.8rem; font-weight:800; color:#334155; display:block; margin-bottom:3px;">आपकी समीक्षा (2-3 पंक्तियों में): *</label>
            <textarea id="crm-input-text" rows="3" placeholder="इस पुस्तक की कौन-सी जानकारी आपको सबसे ज्यादा काम आई..." style="width:100%; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:8px; font-weight:600; box-sizing:border-box;" required></textarea>
          </div>

          <button type="button" onclick="window.submitCustomerReview('${bookId}')" style="background:linear-gradient(135deg, #16a34a, #15803d); color:#ffffff; font-weight:900; font-size:0.95rem; padding:12px; border-radius:8px; border:none; cursor:pointer; margin-top:6px; box-shadow:0 4px 14px rgba(22,163,74,0.35);">
            🚀 समीक्षा सबमिट करें
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  };

  window.submitCustomerReview = function(bookId) {
    const nameInput = document.getElementById('crm-input-name');
    const locInput = document.getElementById('crm-input-location');
    const mobileInput = document.getElementById('crm-input-mobile');
    const profileIdInput = document.getElementById('crm-input-profile-id');
    const ratingInput = document.getElementById('crm-input-rating');
    const textInput = document.getElementById('crm-input-text');

    const name = (nameInput?.value || '').trim();
    const loc = (locInput?.value || '').trim();
    const mobile = (mobileInput?.value || '').trim();
    const profileId = (profileIdInput?.value || '').trim() || null;
    const rating = parseInt(ratingInput?.value || '5', 10);
    const text = (textInput?.value || '').trim();

    if (!name || !text) {
      alert("कृपया अपनी समीक्षा दर्ज करें।");
      return;
    }

    const bookTitle = (currentBookData && (currentBookData.heading || currentBookData.name)) || 
                      (currentLandingData && currentLandingData.title) || document.title || 'ई-बुक';

    const revId = 'rev_' + Date.now();
    const newRev = {
      id: revId,
      book_id: bookId || rawId || 'BK016',
      book_title: bookTitle,
      page_url: window.location.pathname + window.location.search,
      user_name: name,
      mobile: mobile,
      location: loc || 'भारत',
      rating: rating,
      review_text: text,
      created_at: new Date().toISOString(),
      status: 'approved'
    };

    // 1. Local approved storage
    try {
      const approved = JSON.parse(localStorage.getItem('AOI_APPROVED_REVIEWS') || '[]');
      approved.unshift(newRev);
      localStorage.setItem('AOI_APPROVED_REVIEWS', JSON.stringify(approved));
    } catch(e) {}

    // 2. Cloud Supabase synchronization
    try {
      const SUPABASE_REST_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1';
      const SUPABASE_ANON_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
      const targetProfId = profileId || '9e58ecb9-c8f1-4fc7-a845-07ecedb159a0';
      fetch(`${SUPABASE_REST_URL}/surveys`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify({
          profile_id: targetProfId,
          name: name,
          mobile: mobile || '9999999999',
          state: loc || 'भारत',
          selected_categories: ['customer_review', bookId || rawId || 'book'],
          category_answers: {
            type: 'review',
            rating: rating,
            comment: text,
            text: text,
            page_url: window.location.pathname + window.location.search,
            page_id: bookId || rawId || 'book',
            book_id: bookId || rawId || 'BK016',
            book_title: bookTitle,
            status: 'approved',
            created_at: new Date().toISOString()
          }
        })
      }).catch(() => {});
    } catch(e) {}

    // 3. Render immediately into landing reviews grid
    const grid = document.getElementById('reviews-grid');
    if (grid) {
      const card = document.createElement('div');
      card.className = 'review-card';
      card.id = revId;
      card.style.cssText = 'background:#ffffff; border:1.8px solid #22c55e; border-radius:16px; padding:18px; box-shadow:0 6px 18px rgba(34,197,94,0.12); display:flex; flex-direction:column; justify-content:space-between; animation:fadeIn 0.3s ease;';
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div class="review-stars" style="color:#eab308; font-size:0.95rem; letter-spacing:2px;">${'★'.repeat(rating)}</div>
            <span style="background:#22c55e; color:#fff; font-size:0.68rem; font-weight:900; padding:2px 8px; border-radius:10px;">✓ नया रिव्यू (लाइव)</span>
          </div>
          <p style="font-size:0.86rem; color:#334155; line-height:1.5; margin:0 0 14px 0;">"${escapeHtml(text)}"</p>
        </div>
        <div class="ubl-review-avatar-wrap" style="display:flex; align-items:center; gap:10px; border-top:1px solid #dcfce7; padding-top:10px;">
          <div class="ubl-review-avatar-icon" style="width:40px;height:40px;border-radius:50%;background:#dcfce7;border:1.5px solid #22c55e;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">👤</div>
          <div>
            <h4 style="margin:0;font-size:0.92rem;font-weight:800;color:#0f172a;">${escapeHtml(name)}</h4>
            <small style="color:#15803d;font-size:0.75rem;font-weight:700;">📍 ${escapeHtml(loc || 'भारत')}</small>
          </div>
        </div>
      `;
      grid.prepend(card);
    }

    const modal = document.getElementById('ubl-customer-review-modal');
    if (modal) modal.remove();

    alert(`🎉 धन्यवाद ${name}! आपका रिव्यू सफलतापूर्वक सबमिट हो गया है और लाइव प्रदर्शित है।`);
  };

  // Telemetry: Log page visit for Marketing Hub
  try {
    const visits = JSON.parse(localStorage.getItem('AOI_PAGE_VISITS') || '{}');
    const pKey = rawId || window.location.pathname;
    const bTitle = (currentBookData && (currentBookData.heading || currentBookData.name)) || document.title;
    if (!visits[pKey]) visits[pKey] = { views: 0, title: bTitle, lastSeen: Date.now() };
    visits[pKey].views = (visits[pKey].views || 0) + 1;
    visits[pKey].lastSeen = Date.now();
    localStorage.setItem('AOI_PAGE_VISITS', JSON.stringify(visits));
  } catch(e) {}

  // ==========================================================
  // FAQ ACCORDION ENGINE (ACCORDION & EXPAND)
  // ==========================================================
  function renderFaqSection() {
    const wrapper = document.getElementById('faq-list-wrapper');
    if (!wrapper) return;
    const l = currentLandingData || {};
    const b = currentBookData || {};

    const defaultFaqs = [
      { q: "क्या इस पुस्तक को मोबाइल में ऑफलाइन पढ़ सकते हैं?", a: "हाँ, खरीदने के बाद आप इसे अपनी 'My Library' में सुरक्षित ऑफलाइन कभी भी पढ़ सकते हैं।" },
      { q: "क्या इसके साथ कोई मुफ्त बोनस सामग्री भी मिलती है?", a: "हाँ, विशेष लॉन्चिंग ऑफर में संपूर्ण फसल स्प्रे चार्ट और 24×7 AI डॉक्टर सहायता शामिल है।" },
      { q: "पेमेंट करने के बाद ई-बुक कैसे प्राप्त होगी?", a: "पेमेंट पूरा होते ही ई-बुक तुरंत आपकी डिजिटल लाइब्रेरी में अनलॉक हो जाएगी और व्हाट्सएप पर लिंक भी मिलेगा।" },
      { q: "यदि कोई तकनीकी समस्या आए तो किससे संपर्क करें?", a: "हमारी समर्पित व्हाट्सएप हेल्पलाइन 7974422572 पर तुरंत सहायता उपलब्ध है।" }
    ];

    const faqs = (Array.isArray(l.faqs) && l.faqs.length > 0) ? l.faqs :
                 (Array.isArray(b.faqs) && b.faqs.length > 0) ? b.faqs :
                   defaultFaqs;

    wrapper.innerHTML = faqs.map((f, idx) => `
      <details class="faq-item" style="background:#ffffff; border:1.5px solid #e2e8f0; border-radius:14px; padding:14px 18px; margin-bottom:10px; box-shadow:0 4px 14px rgba(0,0,0,0.04);" ${idx === 0 ? 'open' : ''}>
        <summary style="font-weight:800; font-size:0.96rem; color:#dc2626; cursor:pointer; font-family:'Outfit',sans-serif; list-style:none; display:flex; justify-content:space-between; align-items:center;">
          <span>${escapeHtml(f.q || f.question || 'प्रश्न')}</span>
          <span style="color:#16a34a; font-size:1.1rem; font-weight:900;">+</span>
        </summary>
        <p style="margin:10px 0 0 0; color:#111827; font-weight:600; font-size:0.88rem; line-height:1.6;">
          ${escapeHtml(f.a || f.answer || '')}
        </p>
      </details>
    `).join('');
    const faqSection = wrapper.closest('#sec-faq-section') || document.getElementById('sec-faq-section');
    const isHiddenByAdmin = Array.isArray(l.hidden_sections) && l.hidden_sections.includes('sec_faqs');
    if (faqSection) {
      faqSection.style.display = isHiddenByAdmin ? 'none' : (faqs.length ? '' : 'none');
    }
  }


  // ==========================================================
  // AAROGYAM PRO VIP PERKS & VALUE STACK
  // ==========================================================
  function renderVipPerkSection() {
    const l = currentLandingData || {};
    const b = currentBookData || {};
    const hero = l.hero || {};
    const stack = l.value_stack || {};

    const offerPrice = stack.offer_price || hero.offer_price || b.offerPrice || 99;
    const bookMrp = stack.book_mrp || hero.mrp || b.mrp || 299;
    const vipVal = stack.vip_value || 1999;
    const bonusVal = stack.bonus_value || 199;
    const totalVal = bookMrp + vipVal + bonusVal;

    setElemText('stack-offer-price-val', `₹${offerPrice}`);
    setElemText('stack-total-mrp-val', `₹${totalVal}`);

    const textEl = document.getElementById('vip-perk-text');
    const perkText = l.subscriber_perk || stack.subscriber_perk || 'हर महीने 1 नई रिसर्च ई-बुक, VIP व्हाट्सएप सपोर्ट और सीधे वैज्ञानिक सलाह';
    if (textEl && perkText) {
      textEl.textContent = perkText;
    }

    const vipBannerImg = document.getElementById('vip-banner-img');
    const vipBannerUrl = l.vip_banner || stack.vip_banner || (l.section_banners && l.section_banners.sec_vip_stack) || '';
    if (vipBannerImg) {
      if (vipBannerUrl && typeof vipBannerUrl === 'string' && vipBannerUrl.trim()) {
        vipBannerImg.src = window.resolveImageSrc(vipBannerUrl.trim());
        vipBannerImg.style.display = 'block';
        vipBannerImg.onerror = function() { window.handleImageError(this); };
      } else {
        vipBannerImg.src = '';
        vipBannerImg.style.display = 'none';
      }
    }
  }

  // ==========================================================
  // CUSTOMIZABLE STICKY ACTION BAR
  // ==========================================================
  function renderCustomStickyBar() {
    const l = currentLandingData || {};
    const b = currentBookData || {};
    const hero = l.hero || {};
    const rawId = (currentBookId || 'BK001').toUpperCase();
    const urlParams = new URLSearchParams(window.location.search);
    const isDemo = (urlParams.get('demo') === '1' || urlParams.get('mode') === 'demo' || window.location.pathname.includes('demo-') || rawId.startsWith('DEMO') || l.book_type === 'demo' || b.type === 'demo');
    const isFree = !isDemo && (l.book_type === 'free' || l.book_type === 'bonus_free' || rawId.startsWith('FREE') || rawId.startsWith('BONUS'));

    const thumb = document.getElementById('sticky-thumb-img');
    const price = document.getElementById('sticky-price-val');
    const mrp = document.getElementById('sticky-mrp-val');
    const buyBtn = document.getElementById('sticky-buy-btn');

    let targetMainId = (l.targetMainBook || b.targetMainBook || (Array.isArray(l.target_main_books) && l.target_main_books[0]) || (typeof l.target_main_books === 'string' && l.target_main_books) || rawId.replace(/^(DEMO_|DEMO-|DEMO|FREE_|FREE-|FREE|BONUS_|BONUS-|BONUS)/i, '') || 'BK001').toUpperCase();
    if (/^\d+$/.test(targetMainId)) targetMainId = 'BK' + targetMainId.padStart(3, '0');

    const mainBookObj = allLandingPages.find(x => x && x.id && x.id.toUpperCase() === targetMainId) ||
                        allBooks.find(x => x && x.id && x.id.toUpperCase() === targetMainId);

    let displayOffer = hero.offer_price ?? b.offerPrice;
    let displayMrp = hero.mrp ?? b.mrp;

    if (isDemo) {
      if (mainBookObj) {
        displayOffer = mainBookObj.hero?.offer_price || mainBookObj.offerPrice || displayOffer;
        displayMrp = mainBookObj.hero?.mrp || mainBookObj.mrp || displayMrp;
      }
      displayOffer = displayOffer || (targetMainId === 'BK015' ? 149 : 99);
      displayMrp = displayMrp || (targetMainId === 'BK015' ? 1999 : 299);
    } else if (isFree) {
      displayOffer = 0;
      displayMrp = displayMrp || 299;
    } else {
      displayOffer = displayOffer || 99;
      displayMrp = displayMrp || 299;
    }

    const cover = hero.cover_image || b.cover || b.thumbnail || mainBookObj?.hero?.cover_image || mainBookObj?.cover || '../images/books/kharif-master-guide-2026-cover.webp';
    if (thumb) thumb.src = window.resolveImageSrc(cover);

    if (price) {
      price.textContent = isFree ? '₹0 FREE' : `₹${displayOffer}`;
    }
    if (mrp) {
      mrp.textContent = `₹${displayMrp}`;
    }

    if (buyBtn) {
      if (isDemo) {
        buyBtn.href = window.buildSafeCheckoutUrl(targetMainId);
        buyBtn.innerHTML = `<span>🛒 Buy Now</span>`;
        buyBtn.style.background = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)';
        buyBtn.style.color = '#ffffff';
      } else if (isFree) {
        const dlUrl = l.freePdf || l.free_pdf || b.freePdf || `download.html?book=${encodeURIComponent(rawId)}`;
        buyBtn.href = dlUrl;
        buyBtn.innerHTML = `<span>📥 मुफ़्त डाउनलोड</span>`;
        buyBtn.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      } else {
        buyBtn.href = window.buildSafeCheckoutUrl(b.id || currentBookId);
        buyBtn.innerHTML = `<span>🛒 Buy Now</span>`;
        buyBtn.style.background = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)';
        buyBtn.style.color = '#ffffff';
      }
    }
  }

  function toAbsoluteUrl(url) {
    if (!url || typeof url !== 'string') return 'https://aarogyamindia.online/images/books/kharif-fasal-og.webp';
    const trimmed = url.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    const origin = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : 'https://aarogyamindia.online';
    if (trimmed.startsWith('/')) return origin + trimmed;
    if (trimmed.startsWith('../')) return origin + trimmed.replace(/^\.\./, '');
    return origin + '/' + trimmed;
  }

  // ==========================================================
  // DYNAMIC OPENGRAPH META INJECTION
  // ==========================================================
  function renderDynamicOpenGraph() {
    const l = currentLandingData || {};
    const b = currentBookData || {};
    const hero = l.hero || {};

    const title = l.og_title || hero.title || b.heading || 'Aarogyam India eBook';
    const desc = l.og_description || hero.description || b.description || 'सम्पूर्ण Practical Guide। अभी विशेष छूट पर उपलब्ध।';
    const rawImg = l.og_image || hero.banner_image || hero.cover_image || '/images/books/kharif-fasal-og.webp';
    const absImg = toAbsoluteUrl(window.resolveImageSrc(rawImg));

    setMetaProp('og-title-meta', title);
    setMetaProp('og-desc-meta', desc);
    setMetaProp('og-image-meta', absImg);
    setMetaProp('og-url-meta', window.location.href);
    setMetaProp('twitter-title-meta', title);
    setMetaProp('twitter-desc-meta', desc);
    setMetaProp('twitter-image-meta', absImg);
  }

  // ==========================================================
  // FACEBOOK PIXEL & GOOGLE ANALYTICS ENGINE (KHETI DR. MATCHED)
  // ==========================================================
  function injectTrackingPixels() {
    const l = currentLandingData || {};
    const b = currentBookData || {};
    const hero = l.hero || {};
    const title = hero.title || l.hero_title || l.title || b.heading || b.name || 'Aarogyam India eBook';

    // 1. Facebook Meta Pixel (Built-In ID: 1671873500553134)
    const isFbEnabled = l.facebook_pixel_id !== 'disabled' && l.facebook_pixel_enabled !== false;
    if (isFbEnabled && typeof window.fbq === 'function') {
      try {
        window.fbq('track', 'PageView');
      } catch (e) {}
    }

    // 2. Google Tag / Analytics (Built-In ID: G-2BWPJVQWPK)
    const isGaEnabled = l.google_analytics_id !== 'disabled' && l.google_analytics_enabled !== false;
    if (isGaEnabled && typeof window.gtag === 'function') {
      try {
        window.gtag('event', 'page_view', {
          page_title: title,
          page_location: window.location.href
        });
      } catch (e) {}
    }
  }

  function bindInteractiveEvents() {
    // FAQ Accordion
    document.querySelectorAll('.faq-item h3').forEach(h3 => {
      h3.addEventListener('click', () => {
        const item = h3.parentElement;
        item.classList.toggle('active');
      });
    });

    // Add to Cart Button
    const addCartBtn = document.getElementById('hero-add-cart-btn');
    addCartBtn?.addEventListener('click', () => {
      try {
        const raw = localStorage.getItem('AI_CART_ITEMS');
        let items = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(items)) items = [];
        const bId = (currentBookData.id || currentBookId || 'BK001').toUpperCase();
        if (!items.includes(bId)) {
          items.push(bId);
          localStorage.setItem('AI_CART_ITEMS', JSON.stringify(items));
        }
        updateCartCountBadge();
        
        // Track AddToCart in Pixel
        if (typeof window.fbq === 'function') {
          window.fbq('track', 'AddToCart', {
            content_name: currentBookData.name || currentBookData.heading,
            content_ids: [bId],
            value: currentBookData.offerPrice || 99,
            currency: 'INR'
          });
        }
        // Track AddToCart in Google Analytics
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'add_to_cart', {
            currency: 'INR',
            value: currentBookData.offerPrice || 99,
            items: [{ item_id: bId, item_name: currentBookData.name || currentBookData.heading, price: currentBookData.offerPrice || 99 }]
          });
        }

        if (confirm('🛒 पुस्तक आपके कार्ट में जोड़ दी गई है!\n\nक्या आप अभी कार्ट देखना चाहते हैं?')) {
          window.location.href = 'cart.html';
        }
      } catch (e) {}
    });

    // Track InitiateCheckout on all Buy Now clicks
    document.querySelectorAll('.buy-btn, .btn-primary, #sticky-buy-btn, #final-buy-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const bId = (currentBookData.id || currentBookId || 'BK001').toUpperCase();
        if (typeof window.fbq === 'function') {
          window.fbq('track', 'InitiateCheckout', {
            content_name: currentBookData.name || currentBookData.heading,
            content_ids: [bId],
            value: currentBookData.offerPrice || 99,
            currency: 'INR'
          });
        }
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'begin_checkout', {
            currency: 'INR',
            value: currentBookData.offerPrice || 99,
            items: [{ item_id: bId, item_name: currentBookData.name || currentBookData.heading, price: currentBookData.offerPrice || 99 }]
          });
        }
      });
    });
  }

  function updateCartCountBadge() {
    try {
      const raw = localStorage.getItem('AI_CART_ITEMS');
      const items = raw ? JSON.parse(raw) : [];
      const badge = document.getElementById('cart-count-badge');
      if (badge && Array.isArray(items)) {
        badge.textContent = items.length;
      }
    } catch (e) {}
  }

  function injectTrackingPixels() {
    const l = currentLandingData || {};
    const pixelId = l.facebook_pixel_id || '1671873500553134';

    // Facebook Pixel Injection
    if (pixelId && !window._fb_pixel_injected && pixelId !== 'disabled') {
      window._fb_pixel_injected = true;
      try {
        !function(f,b,e,v,n,t,s)
        {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments)};
        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
        n.queue=[];t=b.createElement(e);t.async=!0;
        t.src=v;s=b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t,s)}(window, document,'script',
        'https://connect.facebook.net/en_US/fbevents.js');
        
        window.fbq('init', pixelId);
        window.fbq('track', 'PageView');
        window.fbq('track', 'ViewContent', {
          content_name: currentBookData.name || currentBookData.heading || 'Aarogyam India eBook',
          content_ids: [currentBookData.id || currentBookId],
          value: currentLandingData.hero?.offer_price || currentBookData.offerPrice || 99,
          currency: 'INR'
        });
      } catch (e) {}
    }

    // Google Analytics Injection
    const gaId = l.google_analytics_id;
    if (gaId && !window._ga_injected && gaId !== 'disabled') {
      window._ga_injected = true;
      try {
        const s = document.createElement('script');
        s.async = true;
        s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
        document.head.appendChild(s);

        window.dataLayer = window.dataLayer || [];
        function gtag(){window.dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', gaId);
      } catch (e) {}
    }
  }

  function extractYouTubeId(url) {
    if (!url || typeof url !== 'string') return null;
    url = url.trim();
    if (url.length === 11 && !url.includes('/') && !url.includes('.')) return url;

    // Direct Shorts match (e.g. /shorts/ew5tDJgGTK8?si=...)
    const shortsMatch = url.match(/shorts\/([a-zA-Z0-9_-]{11})/i);
    if (shortsMatch && shortsMatch[1]) return shortsMatch[1];

    // youtu.be match (e.g. youtu.be/ew5tDJgGTK8?si=...)
    const youtuMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/i);
    if (youtuMatch && youtuMatch[1]) return youtuMatch[1];

    // watch?v= or &v= match
    const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/i);
    if (watchMatch && watchMatch[1]) return watchMatch[1];

    // embed or v match
    const embedMatch = url.match(/(?:embed|v)\/([a-zA-Z0-9_-]{11})/i);
    if (embedMatch && embedMatch[1]) return embedMatch[1];

    // General fallback
    const genMatch = url.match(/([a-zA-Z0-9_-]{11})/);
    return genMatch ? genMatch[1] : null;
  }

  function renderSectionBanner(secId, bannerUrl) {
    const secEl = document.getElementById(secId);
    if (!secEl) return;

    let bannerWrap = secEl.querySelector('.ubl-section-banner-wrap');
    if (bannerUrl && typeof bannerUrl === 'string' && bannerUrl.trim().length > 0) {
      const resolvedSrc = window.resolveImageSrc(bannerUrl.trim());
      if (!bannerWrap) {
        bannerWrap = document.createElement('div');
        bannerWrap.className = 'ubl-section-banner-wrap';
        bannerWrap.innerHTML = `<img src="${escapeHtml(resolvedSrc)}" alt="Section Banner" class="ubl-section-banner-img" onerror="window.handleImageError(this)" />`;
        // Insert right after container heading or at top of section
        const container = secEl.querySelector('.container') || secEl;
        const heading = container.querySelector('.section-heading');
        if (heading && heading.nextSibling) {
          container.insertBefore(bannerWrap, heading.nextSibling);
        } else if (container.firstChild) {
          container.insertBefore(bannerWrap, container.firstChild);
        } else {
          container.appendChild(bannerWrap);
        }
      } else {
        const img = bannerWrap.querySelector('img');
        if (img) {
          img.src = resolvedSrc;
          img.onerror = function() { window.handleImageError(this); };
        }
        bannerWrap.style.display = 'block';
      }
    } else {
      if (bannerWrap) {
        bannerWrap.remove();
      }
    }
  }

  function setElemText(id, txt) {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  }

  function setElemSrc(id, src) {
    const el = document.getElementById(id);
    if (el && src) {
      el.src = window.resolveImageSrc(src);
      el.onerror = function() { window.handleImageError(this); };
    }
  }

  function setMetaProp(id, val) {
    const el = document.getElementById(id);
    if (el && val) el.setAttribute('content', val);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Global Menu and Login Helpers
  window.toggleMenu = function () {
    const sideMenu = document.getElementById('sideMenu');
    const overlay = document.getElementById('sideMenuOverlay');
    if (sideMenu) {
      const isActive = sideMenu.classList.toggle('active');
      if (overlay) overlay.style.display = isActive ? 'block' : 'none';
    }
  };

  window.openLoginPopup = function () {
    const popup = document.getElementById('login-popup-overlay');
    if (popup) popup.style.display = 'flex';
  };

  window.closeLoginPopup = function () {
    const popup = document.getElementById('login-popup-overlay');
    if (popup) popup.style.display = 'none';
  };


  function renderBookNotFound(bookId) {
    const container = document.getElementById('landing-sections-container');
    const stickyBar = document.querySelector('.mobile-sticky-bar');
    if (stickyBar) stickyBar.style.display = 'none';
    if (container) {
      container.innerHTML = `
        <div style="max-width: 600px; margin: 80px auto; padding: 40px 24px; text-align: center; background: #fff; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.08);">
          <div style="font-size: 3.5rem; margin-bottom: 16px;">📚</div>
          <h2 style="font-size: 1.6rem; color: #1e293b; margin-bottom: 8px;">पुस्तक उपलब्ध नहीं है (Book Not Found)</h2>
          <p style="color: #64748b; font-size: 0.95rem; margin-bottom: 24px; line-height: 1.6;">
            Book ID: <strong style="color:#ef4444;">${escapeHtml(bookId)}</strong> का विवरण अभी प्रकाशित नहीं हुआ है या लिंक अमान्य है।
          </p>
          <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <a href="/ebooks/ebook.html" style="background: #16a34a; color: #fff; padding: 12px 24px; border-radius: 10px; font-weight: 700; text-decoration: none;">
              📖 सभी ई-बुक्स देखें
            </a>
            <a href="/index.html" style="background: #f1f5f9; color: #475569; padding: 12px 24px; border-radius: 10px; font-weight: 700; text-decoration: none;">
              🏠 होम पेज
            </a>
          </div>
        </div>
      `;
    }
  }

  // Check login state on load
  // ==========================================================
  // UNIVERSAL AUDIO EXPERIENCE LAYER ENGINE
  // ==========================================================
  let ublAudioPlaying = false;
  let ublAudioNative = new Audio();
  let ublTtsAudio = new Audio();
  let ublBgMusic = new Audio('../audio/bgm/peaceful-ambient.mp3');
  ublBgMusic.loop = true;
  ublBgMusic.volume = 0.12;

  let ublLandingChunks = [];
  let ublLandingChunkIdx = 0;

  function prepareUblAudioChunks(text) {
    if (!text) return [];
    const rawSegs = text.replace(/[\u3002]/g, ' । ').split(/[\r\n।\.?!]+/);
    const chunks = [];
    for (const seg of rawSegs) {
      const cl = seg.replace(/[,，:;\-—_]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!cl) continue;
      chunks.push(cl);
    }
    return chunks;
  }

  window.openInSystemChrome = function() {
    try {
      const currentUrl = window.location.href;
      const cleanUrl = currentUrl.replace(/^https?:\/\//, '');
      const intentUrl = `intent://${cleanUrl}#Intent;scheme=https;package=com.android.chrome;end;`;
      window.location.href = intentUrl;
    } catch(e) {
      window.open(window.location.href, '_system');
    }
  };

  window.toggleUblLandingAudio = function() {
    if (ublAudioPlaying) {
      window.stopUblLandingAudio();
    } else {
      window.startUblLandingAudio();
    }
  };

  window.stopUblLandingAudio = function() {
    ublAudioPlaying = false;
    ublLandingChunks = [];
    ublLandingChunkIdx = 0;
    if (ublAudioNative) {
      ublAudioNative.pause();
      ublAudioNative.currentTime = 0;
    }
    if (ublTtsAudio) {
      ublTtsAudio.pause();
      ublTtsAudio.currentTime = 0;
    }
    if (window._ublKeepAliveInterval) {
      clearInterval(window._ublKeepAliveInterval);
      window._ublKeepAliveInterval = null;
    }
    window._ublActiveUtterance = null;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    try { ublBgMusic.pause(); ublBgMusic.currentTime = 0; } catch(e){}

    const stopBtn = document.getElementById('ublLandingAudioStopBtn');
    const icon = document.getElementById('ublLandingAudioIcon');
    const label = document.getElementById('ublLandingAudioLabel');
    const status = document.getElementById('ublLandingAudioStatusText');
    const wave = document.getElementById('ublLandingWaveContainer');
    const floatPill = document.getElementById('aoi-floating-audio-pill');

    if (icon) icon.textContent = '▶️';
    if (label) label.textContent = 'ऑडियो सुनें (Play Preview)';
    if (stopBtn) stopBtn.style.display = 'none';
    if (status) status.textContent = 'ऑडियो बंद है • सुनने के लिए Play दबाएं';
    if (wave) wave.classList.remove('playing');
    if (floatPill) floatPill.style.display = 'none';
  };

  window.startUblLandingAudio = function() {
    if (ublAudioPlaying) return;
    window.stopUblLandingAudio();
    ublAudioPlaying = true;

    const l = currentLandingData || {};
    const b = currentBookData || {};
    const audioLayer = l.audio_layer || b.audio_layer || {};
    const mode = audioLayer.mode || (audioLayer.mp3_url ? 'mp3' : (audioLayer.tts_text ? 'tts' : 'mp3'));
    const mp3Url = audioLayer.mp3_url;
    const ttsText = audioLayer.tts_text || (l.hero?.description || b.description || '');

    const stopBtn = document.getElementById('ublLandingAudioStopBtn');
    const icon = document.getElementById('ublLandingAudioIcon');
    const label = document.getElementById('ublLandingAudioLabel');
    const status = document.getElementById('ublLandingAudioStatusText');
    const wave = document.getElementById('ublLandingWaveContainer');
    const floatPill = document.getElementById('aoi-floating-audio-pill');

    if (icon) icon.textContent = '⏸️';
    if (label) label.textContent = 'रोकें (Pause)';
    if (stopBtn) stopBtn.style.display = 'inline-flex';
    if (status) status.textContent = '🔊 लाइव ऑडियो चल रहा है... ध्यान से सुनें';
    if (wave) wave.classList.add('playing');
    if (floatPill) floatPill.style.display = 'flex';

    if (audioLayer.bgm_enabled !== false) {
      try { ublBgMusic.play().catch(()=>{}); } catch(e){}
    }

    if (mode === 'mp3' && mp3Url) {
      ublAudioNative.src = mp3Url;
      ublAudioNative.onended = () => {
        window.stopUblLandingAudio();
      };
      ublAudioNative.onerror = () => {
        if (status) status.textContent = 'ऑडियो लोड करने में समस्या। AI नरेशन से चलाया जा रहा है...';
        playSpeechSynthesisTts(ttsText);
      };
      ublAudioNative.play().catch(() => {
        playSpeechSynthesisTts(ttsText);
      });
    } else {
      playSpeechSynthesisTts(ttsText);
    }
  };

  function playSpeechSynthesisTts(text) {
    if (!('speechSynthesis' in window)) {
      if (typeof showAarogyamTtsUnsupportedBanner === 'function') showAarogyamTtsUnsupportedBanner();
      window.stopUblLandingAudio();
      return;
    }

    ublLandingChunks = prepareUblAudioChunks(text);
    ublLandingChunkIdx = 0;

    let nativeHindiVoice = null;
    function findBestHindiVoice() {
      const voices = window.speechSynthesis.getVoices() || [];
      const hindiVoices = voices.filter(v => v.lang && (v.lang.toLowerCase().startsWith('hi') || v.lang.toLowerCase().includes('hi-in') || v.lang.toLowerCase().includes('hi_in')));
      if (hindiVoices.length > 0) {
        return hindiVoices.find(v => {
          const name = (v.name || '').toLowerCase();
          return name.includes('kalpana') || name.includes('swara') || name.includes('heera') || name.includes('female') || name.includes('google') || name.includes('zira') || name.includes('india');
        }) || hindiVoices[0];
      }
      return null;
    }

    nativeHindiVoice = findBestHindiVoice();
    if (!nativeHindiVoice) {
      window.speechSynthesis.onvoiceschanged = () => {
        nativeHindiVoice = findBestHindiVoice();
      };
    }

    let isAdvancing = false;
    let watchdogTimer = null;

    const playNext = () => {
      if (!ublAudioPlaying) return;
      if (ublLandingChunkIdx >= ublLandingChunks.length) {
        window.stopUblLandingAudio();
        return;
      }

      const chunk = ublLandingChunks[ublLandingChunkIdx];
      if (!chunk || !chunk.trim()) {
        ublLandingChunkIdx++;
        playNext();
        return;
      }

      const utter = new SpeechSynthesisUtterance(chunk);
      utter.lang = 'hi-IN';
      utter.rate = 1.0;
      utter.pitch = 1.05;
      if (nativeHindiVoice) utter.voice = nativeHindiVoice;

      window._ublActiveUtterance = utter;

      const advance = () => {
        if (isAdvancing || !ublAudioPlaying) return;
        isAdvancing = true;
        if (watchdogTimer) clearTimeout(watchdogTimer);
        ublLandingChunkIdx++;
        setTimeout(() => {
          isAdvancing = false;
          playNext();
        }, 80);
      };

      utter.onend = () => {
        advance();
      };

      utter.onerror = (e) => {
        console.warn("UBL TTS error note:", e?.error);
        advance();
      };

      const watchdogMs = Math.min(12000, Math.max(3500, chunk.length * 150));
      watchdogTimer = setTimeout(() => {
        if (!isAdvancing && ublAudioPlaying) {
          advance();
        }
      }, watchdogMs);

      if (!window._ublKeepAliveInterval) {
        window._ublKeepAliveInterval = setInterval(() => {
          if ('speechSynthesis' in window && window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        }, 2500);
      }

      try {
        window.speechSynthesis.speak(utter);
      } catch(e) {
        advance();
      }
    };

    window.speechSynthesis.cancel();
    setTimeout(() => {
      if (ublAudioPlaying) playNext();
    }, 50);
  }

  function renderAudioExperienceSection(b, l) {
    try {
      const audioSec = document.getElementById('sec-audio-experience');
      if (!audioSec) return;

      const audioLayer = l.audio_layer || b.audio_layer || {};
      const isAudioOn = audioLayer.enabled !== false && (audioLayer.mp3_url || audioLayer.tts_text || audioLayer.story_text || audioLayer.title);

      if (!isAudioOn) {
        audioSec.style.display = 'none';
        return;
      }

      audioSec.style.display = 'block';

      const h2El = document.getElementById('ubl-audio-section-h2');
      const pEl = document.getElementById('ubl-audio-section-p');
      const titleEl = document.getElementById('ubl-audio-title');
      const subtitleEl = document.getElementById('ubl-audio-subtitle');
      const bannerWrap = document.getElementById('ubl-audio-section-banner-wrap');
      const bannerImg = document.getElementById('ubl-audio-section-banner-img');
      const bannerUrl = (l.section_banners && typeof l.section_banners.sec_audio === 'string' && l.section_banners.sec_audio.trim().length > 0)
        ? l.section_banners.sec_audio.trim()
        : ((audioLayer.banner_image && typeof audioLayer.banner_image === 'string' && audioLayer.banner_image.trim().length > 0)
          ? audioLayer.banner_image.trim()
          : '');

      const badgeEl = document.getElementById('ubl-audio-badge-tag');
      if (badgeEl && audioLayer.badge_tag) {
        badgeEl.textContent = audioLayer.badge_tag;
      }
      if (h2El && audioLayer.main_heading) {
        h2El.innerHTML = escapeHtml(audioLayer.main_heading);
      }
      if (pEl && audioLayer.main_subtitle) {
        pEl.textContent = audioLayer.main_subtitle;
      }
      if (titleEl) titleEl.textContent = audioLayer.title || `${b.heading || b.name || 'पुस्तक'} का लाइव ऑडियो परिचय सुनें`;
      if (subtitleEl) subtitleEl.textContent = audioLayer.subtitle || 'लाइव ऑडियो नरेशन (Female Voice - कृषि सखी)';

      if (bannerUrl && bannerWrap && bannerImg) {
        bannerImg.src = window.resolveImageSrc(bannerUrl);
        bannerImg.style.display = 'block';
        bannerImg.onerror = function() { window.handleImageError(this); };
        bannerWrap.style.display = 'block';
      } else {
        if (bannerWrap) bannerWrap.style.display = 'none';
        if (bannerImg) {
          bannerImg.src = '';
          bannerImg.style.display = 'none';
        }
      }

      // Render Story Text & Audio Narration Description
      const storyContainer = document.getElementById('ubl-audio-story-text-container');
      if (storyContainer) {
        const defaultStory = `क्या आप फसल में लगने वाले अज्ञात रोगों, कीटों के हमलों और खाद-दवा पर होने वाले बेहिसाब खर्चों से परेशान हैं? क्या आप चाहते हैं कि आपके खेत की हर समस्या का समाधान सीधे आपके मोबाइल पर एक क्लिक में मिल जाए? मेरे आधुनिक किसान भाई, अब आपको परेशान होने की बिल्कुल जरूरत नहीं है क्योंकि हम आपके लिए ले आए हैं देश की पहली क्रांतिकारी कृषि ऑडियो बुक "${b.heading || b.name || 'ई-बुक'}" जिसे आप खेत में काम करते समय बस अपने कान में ईयरफोन लगाकर आसानी से सुन सकते हैं!`;
        const storyText = (audioLayer.story_text && audioLayer.story_text.trim()) 
          || (audioLayer.tts_text && audioLayer.tts_text.trim()) 
          || defaultStory;
        
        storyContainer.innerHTML = `
          <p style="margin: 0 0 14px 0; font-size: 1.02rem; font-weight: 600; color: #ffffff; line-height: 1.7; white-space: pre-line;">
            ${escapeHtml(storyText)}
          </p>
          <p style="margin: 0 0 12px 0; color: #fbbf24; font-weight: 800; font-size: 0.98rem;">
            ✨ यह कोई साधारण ई-बुक नहीं है, बल्कि आपके मोबाइल में चलने वाला एक संपूर्ण कृषि विज्ञान केंद्र है:
          </p>
        `;
      }

      // Render 6-8 Solution Highlights Badges Grid
      const highlightsGrid = document.getElementById('ubl-audio-highlights-grid');
      if (highlightsGrid) {
        const defaultHighlights = [
          { icon: '🐛', text: '300+ कीटों की पहचान: उनके तुरंत व प्रभावी नियंत्रण के अचूक उपाय।' },
          { icon: '🦠', text: '500+ रोगों का समाधान: वैज्ञानिक, सटीक और व्यावहारिक इलाज।' },
          { icon: '🧪', text: 'लैब जांच विधियां: मिट्टी, पानी और पौधे की प्रयोगशाला जाँच के सरल तरीके।' },
          { icon: '💧', text: 'पोषण प्रबंधन: NPK और सभी माइक्रोन्यूट्रिएंट्स का वैज्ञानिक संतुलन।' },
          { icon: '🌊', text: 'Water Quality Guide: pH, EC, TDS व पानी की हार्डनेस सुधारने की विधि।' },
          { icon: '🌱', text: 'उपचार विधियां: बीज उपचार, मिट्टी उपचार व जैविक उपचार स्टेप-बाय-स्टेप।' }
        ];

        const rawHighlights = (Array.isArray(audioLayer.highlights) && audioLayer.highlights.length > 0) ? audioLayer.highlights : defaultHighlights;
        highlightsGrid.innerHTML = rawHighlights.map(item => `
          <div style="background: rgba(220,38,38,0.18); border: 1px solid rgba(245,158,11,0.35); border-radius: 8px; padding: 10px 14px; display: flex; align-items: flex-start; gap: 8px;">
            <span style="color: #fbbf24; font-size: 1.15rem; line-height: 1.2;">${escapeHtml(item.icon || '🌱')}</span>
            <span style="font-size: 0.92rem; color: #f8fafc; line-height: 1.4; font-weight: 600;">${escapeHtml(item.text || '')}</span>
          </div>
        `).join('');
      }

      // Render Offer Callout Box
      const offerCalloutContainer = document.getElementById('ubl-audio-offer-callout-container');
      if (offerCalloutContainer) {
        const offerPrice = l.hero?.offer_price || b.offerPrice || 99;
        const defaultOfferCallout = `💥 धमाकेदार ऑफर: जिस संपूर्ण कृषि ज्ञान और गाइड की वास्तविक कीमत बाजार में ₹1,000 से भी ज्यादा है, वह आज विशेष लॉन्चिंग ऑफर के तहत केवल ₹${offerPrice} में सीधे आपके मोबाइल पर उपलब्ध कराई जा रही है!`;
        const offerText = audioLayer.offer_callout || defaultOfferCallout;

        offerCalloutContainer.innerHTML = `
          <div style="background: linear-gradient(135deg, rgba(220,38,38,0.4), rgba(153,27,27,0.5)); border: 1.5px solid #fbbf24; border-radius: 12px; padding: 16px; margin-top: 14px;">
            <p style="margin: 0; font-weight: 800; color: #ffffff; font-size: 1.02rem; line-height: 1.6;">
              ${escapeHtml(offerText)}
            </p>
          </div>
        `;
      }

      // Update Direct Audio Section Buy Button
      const audioBuyBtn = document.getElementById('ubl-audio-buy-btn');
      if (audioBuyBtn) {
        const checkoutUrl = window.buildSafeCheckoutUrl(b.id || currentBookId);
        audioBuyBtn.href = checkoutUrl;
        const offerPrice = l.hero?.offer_price || b.offerPrice || 99;
        audioBuyBtn.innerHTML = `⚡ अभी ₹${offerPrice} में खरीदें और ऑडियो सुनें`;
      }

      // Check FB User Agent
      const ua = navigator.userAgent || '';
      const isFbBrowser = /FBAN|FBAV|Instagram|Messenger/i.test(ua);
      const fbNotice = document.getElementById('ublFbBrowserNotice');
      if (fbNotice) {
        fbNotice.style.display = 'none';
      }
    } catch (e) {
      console.error('Error rendering Audio Experience section:', e);
    }
  }

  function checkLoginHeaderState() {
    if (typeof window.updateAuthStatusUI === 'function') {
      window.updateAuthStatusUI();
    }
  }

  // Side Menu Toggle Controller
  window.toggleMenu = function() {
    const sideMenu = document.getElementById('sideMenu');
    const overlay = document.getElementById('sideMenuOverlay');
    if (sideMenu) {
      if (sideMenu.classList.contains('active')) {
        sideMenu.classList.remove('active');
        sideMenu.style.right = '-320px';
      } else {
        sideMenu.classList.add('active');
        sideMenu.style.right = '0px';
      }
    }
    if (overlay) {
      if (overlay.classList.contains('active')) {
        overlay.classList.remove('active');
        overlay.style.display = 'none';
        overlay.style.opacity = '0';
      } else {
        overlay.classList.add('active');
        overlay.style.display = 'block';
        overlay.style.opacity = '1';
      }
    }
  };

  // DOM Ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      init();
      checkLoginHeaderState();
    });
  } else {
    init();
    checkLoginHeaderState();
  }

})(window);


  // =========================================================================
  // BOOK COMBO / BOOK BUNDLE CAROUSEL ENGINE (Industry Best Practice)
  // =========================================================================
  function renderBookBundleCarousel() {
    const l = currentLandingData || {};
    const b = currentBookData || {};
    const isBundle = l.is_bundle === true || b.is_bundle === true || Array.isArray(l.bundle_books) || Array.isArray(b.bundle_books) || String(b.id || '').toUpperCase().includes('BUNDLE') || String(b.id || '').toUpperCase().includes('COMBO');
    
    // Check if container already exists or create before Final Buy
    let bundleSec = document.getElementById('sec-book-bundle-carousel');
    if (!isBundle) {
      if (bundleSec) bundleSec.style.display = 'none';
      return;
    }

    const bundleList = l.bundle_books || b.bundle_books || [
      { id: "BK001", name: "खरीफ मास्टर गाइड 2026", cover: "/images/books/kharif-master-guide-2026-cover.webp", pages: 152, price: "₹149", desc: "धान, मक्का, सोयाबीन व सभी खरीफ फसलों का सम्पूर्ण उपचार" },
      { id: "BK002", name: "खेती का डॉक्टर", cover: "/images/books/fasal-ka-doctor-cover.webp", pages: 118, price: "₹199", desc: "फसलों के समस्त रोग, फंगस व कीटनाशक दवाओं की सटीक गाइड" },
      { id: "BK015", name: "चना व रबी फसल क्रांति", cover: "/images/books/fasal-ka-doctor-cover.webp", pages: 154, price: "₹149", desc: "चना, मसूर व रबी फसलों में अधिक पैदावार का वैज्ञानिक फॉर्मूला" },
      { id: "BK016", name: "कृषि दवा डायरेक्टरी व स्प्रे चार्ट", cover: "/images/books/BK016/cover.webp", pages: 96, price: "₹99", desc: "मार्केट में मिलने वाली 120+ दवाओं की सही डोज व मिलावट से बचाव" }
    ];

    if (!bundleSec) {
      bundleSec = document.createElement('section');
      bundleSec.id = 'sec-book-bundle-carousel';
      bundleSec.className = 'landing-section';
      bundleSec.style.cssText = 'padding:35px 15px;background:rgba(15,23,42,0.65);border-top:1px solid rgba(34,197,94,0.2);border-bottom:1px solid rgba(34,197,94,0.2);margin:25px 0;';
      
      const parent = document.getElementById('sec-final-buy') || document.querySelector('.landing-container') || document.body;
      parent.parentNode.insertBefore(bundleSec, parent);
    }

    bundleSec.style.display = 'block';
    bundleSec.innerHTML = `
      <div style="max-width:1080px;margin:0 auto;">
        <!-- Bundle Hero Header -->
        <div style="text-align:center;margin-bottom:25px;">
          <span style="background:linear-gradient(135deg,#16a34a,#22c55e);color:#fff;font-size:0.85rem;font-weight:800;padding:5px 15px;border-radius:20px;text-transform:uppercase;letter-spacing:1px;display:inline-block;margin-bottom:10px;">
            🎁 महा-बचत बुक कॉम्बो (Book Combo Bundle)
          </span>
          <h2 style="font-size:1.6rem;font-weight:900;color:#f8fafc;margin:5px 0 10px;">
            इस कॉम्बो में शामिल सभी 4 संपूर्ण पुस्तकें
          </h2>
          <p style="color:#94a3b8;font-size:0.95rem;max-width:650px;margin:0 auto;">
            अलग-अलग खरीदने के बजाय पूरे बंडल में पाएं 40% तक की भारी बचत, सम्पूर्ण ऑडियो एक्सेस और आजीवन वैधता!
          </p>
        </div>

        <!-- Horizontal Scrollable Carousel -->
        <div style="display:flex;gap:18px;overflow-x:auto;padding:10px 5px 20px;scrollbar-width:thin;-webkit-overflow-scrolling:touch;">
          ${bundleList.map((item, idx) => `
            <div style="flex:0 0 260px;background:rgba(30,41,59,0.9);border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:16px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 10px 25px rgba(0,0,0,0.3);position:relative;">
              <span style="position:absolute;top:10px;left:10px;background:#10b981;color:#fff;font-size:0.75rem;font-weight:800;padding:2px 8px;border-radius:8px;">
                पुस्तक ${idx + 1}
              </span>
              <div style="text-align:center;margin:15px 0 10px;">
                <img src="${item.cover || '/images/books/kharif-master-guide-2026-cover.webp'}" alt="${item.name}" style="height:170px;max-width:100%;object-fit:cover;border-radius:8px;box-shadow:0 6px 15px rgba(0,0,0,0.4);" onerror="this.src='/images/books/kharif-master-guide-2026-cover.webp';" />
              </div>
              <div>
                <h3 style="font-size:1.05rem;font-weight:800;color:#f1f5f9;margin:0 0 6px;line-height:1.3;">
                  ${item.name}
                </h3>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:0.8rem;color:#cbd5e1;">
                  <span>📄 ${item.pages || '100+'} पेज</span>
                  <span style="color:#4ade80;font-weight:700;">मूल्य: ${item.price || 'शामिल'}</span>
                </div>
                <p style="font-size:0.82rem;color:#94a3b8;line-height:1.4;margin:0 0 12px;">
                  ${item.desc || 'खेती की आधुनिक तकनीक एवं फसल सुरक्षा'}
                </p>
              </div>
              <a href="/ebooks/book-landing.html?id=${item.id}" target="_blank" style="display:block;text-align:center;background:rgba(255,255,255,0.08);color:#38bdf8;border:1px solid rgba(56,189,248,0.3);padding:7px;border-radius:8px;font-size:0.8rem;font-weight:700;text-decoration:none;transition:0.2s;">
                📖 पुस्तक विवरण देखें >
              </a>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
