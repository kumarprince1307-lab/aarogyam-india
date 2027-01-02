/**
 * ====================================================================
 * AAROGYAM INDIA - UNIVERSAL SMART LOGIN & REGISTRATION ENGINE
 * Version: 25.0 (Smart 2-Step Mobile Detection, Auto +91 Strip, Granular Source)
 * ====================================================================
 */
(function() {
  'use strict';

  const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  let dbClient = null;

  function getDb() {
    if (!dbClient) {
      try {
        if (window.supabase && typeof window.supabase.createClient === 'function') {
          dbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        } else if (window.dbClient) {
          dbClient = window.dbClient;
        }
      } catch (e) {
        console.warn('Universal modal DB init warning:', e);
      }
    }
    return dbClient;
  }

  // 1. Smart Mobile Sanitizer (+91, 91, 0, spaces, dashes auto-stripped)
  function cleanIndianMobile(val) {
    if (!val) return '';
    let str = String(val).trim();
    // Keep digits and plus for initial prefix inspection
    str = str.replace(/[^\d+]/g, '');
    if (str.startsWith('+91')) {
      str = str.substring(3);
    } else if (str.startsWith('0091')) {
      str = str.substring(4);
    } else if (str.length > 10 && str.startsWith('91')) {
      str = str.substring(2);
    }
    str = str.replace(/\D/g, '');
    while (str.startsWith('0') && str.length > 10) {
      str = str.substring(1);
    }
    if (str.length === 12 && str.startsWith('91')) {
      str = str.substring(2);
    }
    return str.slice(0, 10);
  }
  window.cleanIndianMobile = cleanIndianMobile;

  // 2. Precise Granular Page Source Detector (Friendly Hindi/English for Admin)
  function getGranularPageSource() {
    const path = (window.location.pathname || '').toLowerCase();
    if (path.includes('aarogyam-sakhi')) return 'सखी AI (Aarogyam Sakhi)';
    if (path.includes('tube')) return 'आरोग्यमट्यूब (AarogyamTube)';
    if (path.includes('webinar')) return 'लाइव वेबिनार (Webinar)';
    if (path.includes('mandi')) return 'दैनिक मंडी भाव (Mandi)';
    if (path.includes('weather')) return 'मौसम पूर्वानुमान (Weather)';
    if (path.includes('krishi-panchang') || path.includes('panchang')) return 'वैदिक सनातन पंचांग (Panchang)';
    if (path.includes('pashu-palan')) return 'पशु पालन हब (Pashu Palan)';
    if (path.includes('crop-doctor')) return 'फसल डॉक्टर (Crop Doctor)';
    if (path.includes('netsurf-pathfinder')) return 'नेट्सर्फ पाथफाइंडर (Pathfinder)';
    if (path.includes('kharif-master-guide')) return 'खरीफ मास्टर गाइड ई-बुक';
    if (path.includes('kheti-dr')) return 'खेती का डॉक्टर ई-बुक';
    if (path.includes('demo-book') || path.includes('demo-kharif')) return 'फ्री डेमो ई-बुक (Demo Reader)';
    if (path.includes('health/diabetes')) return 'हेल्थ - डायबिटीज';
    if (path.includes('health/joint-care')) return 'हेल्थ - जोड़ों का दर्द';
    if (path.includes('health/weight-loss')) return 'हेल्थ - मोटापा व वजन';
    if (path.includes('health/hair-care')) return 'हेल्थ - हेयर केयर';
    if (path.includes('health/skin-care')) return 'हेल्थ - स्किन केयर';
    if (path.includes('health/heart-care')) return 'हेल्थ - हार्ट केयर';
    if (path.includes('health/kids-care')) return 'हेल्थ - किड्स केयर';
    if (path.includes('health/womens-care')) return 'हेल्थ - महिला स्वास्थ्य';
    if (path.includes('health/dental-care')) return 'हेल्थ - डेंटल केयर';
    if (path.includes('health/liver-care')) return 'हेल्थ - लिवर केयर';
    if (path.includes('health/thyroid-care')) return 'हेल्थ - थायरॉयड केयर';
    if (path.includes('health/sexual-wellness')) return 'हेल्थ - सेक्सुअल वेलनेस';
    if (path.includes('health/home-care')) return 'हेल्थ - होम केयर';
    if (path === '/' || path.endsWith('/index.html') || path === '') return 'मुख्य पृष्ठ (Homepage)';
    return document.title ? document.title.split('-')[0].trim() : 'Aarogyam Portal';
  }
  window.getGranularPageSource = getGranularPageSource;

  // 3. Precise, Reliable Logged-in Verification (10-Digit Mobile Check)
  window.isUserLoggedIn = function() {
    try {
      let aiUser = {};
      try { aiUser = JSON.parse(localStorage.getItem('AI_USER') || '{}'); } catch(e) {}
      let aiProfile = {};
      try { aiProfile = JSON.parse(localStorage.getItem('AI_PROFILE') || '{}'); } catch(e) {}
      let ucasUser = {};
      try { ucasUser = JSON.parse(localStorage.getItem('UCAS_USER') || '{}'); } catch(e) {}

      const mobile = localStorage.getItem('aim_user_mobile') || 
                     aiUser.mobile || aiUser.phone || 
                     aiProfile.mobile || aiProfile.phone || 
                     ucasUser.mobile || ucasUser.phone || 
                     localStorage.getItem('user_phone') || 
                     localStorage.getItem('SAKHI_USER_PHONE') ||
                     localStorage.getItem('aarogyam_user_phone') ||
                     localStorage.getItem('farmer_mobile');

      const cleanMobile = cleanIndianMobile(mobile);
      return cleanMobile.length === 10;
    } catch (e) {
      return false;
    }
  };

  function isDismissedThisSession() {
    try {
      return sessionStorage.getItem('ai_guest_dismissed') === 'true';
    } catch (e) {
      return false;
    }
  }

  function isValidShareCode(id) {
    return !!(id && /^AI[A-Z0-9]{4,10}$/i.test(String(id).trim()));
  }

  function getActiveSponsorShareId() {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlRef = urlParams.get('share_id') || urlParams.get('share_token') || urlParams.get('ref') || urlParams.get('sponsor');
      if (isValidShareCode(urlRef)) {
        const cleanRef = String(urlRef).trim().toUpperCase();
        try {
          const existingRef = String(sessionStorage.getItem('temp_share_id') || localStorage.getItem('AI_PENDING_REFERRAL') || localStorage.getItem('aim_referral_id') || '').trim().toUpperCase();
          if (cleanRef !== 'AI000004' || !existingRef || existingRef === 'AI000004') {
            sessionStorage.setItem('temp_share_id', cleanRef);
            localStorage.setItem('AI_PENDING_REFERRAL', cleanRef);
            localStorage.setItem('aim_last_sponsor_id', cleanRef);
            localStorage.setItem('aim_referral_id', cleanRef);
            localStorage.setItem('session_referral_code', cleanRef);
          }
          const sess = JSON.parse(localStorage.getItem('AI_SESSION') || '{}');
          if (!sess.referral_share_id || (sess.referral_share_id === 'AI000004' && cleanRef !== 'AI000004')) {
            sess.referral_share_id = cleanRef;
            localStorage.setItem('AI_SESSION', JSON.stringify(sess));
          }
        } catch (_) {}
        return cleanRef !== 'AI000004' ? cleanRef : (String(localStorage.getItem('AI_PENDING_REFERRAL') || cleanRef).trim().toUpperCase());
      }

      const tempShare = sessionStorage.getItem('temp_share_id');
      if (isValidShareCode(tempShare)) return String(tempShare).trim().toUpperCase();

      const sessionObj = JSON.parse(localStorage.getItem('AI_SESSION') || '{}');
      if (isValidShareCode(sessionObj.referral_share_id)) {
        return String(sessionObj.referral_share_id).trim().toUpperCase();
      }

      const pendingRef = localStorage.getItem('AI_PENDING_REFERRAL') || localStorage.getItem('aim_last_sponsor_id') || localStorage.getItem('aim_upline_share_id');
      if (isValidShareCode(pendingRef)) return String(pendingRef).trim().toUpperCase();
    } catch (e) {}
    return 'AI000004';
  }

  function isValidUuid(val) {
    return !!(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val).trim()));
  }

  let checkAbortCtrl = null;
  async function fastFetchProfileByMobile(cleanedMobile, timeoutMs = 6000) {
    if (!cleanedMobile || cleanedMobile.length !== 10) return { ok: false, data: null };
    try {
      if (checkAbortCtrl) {
        try { checkAbortCtrl.abort(); } catch (_) {}
      }
      const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      checkAbortCtrl = ctrl;
      const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, timeoutMs) : null;
      const url = `${SUPABASE_URL}/rest/v1/profiles?mobile=eq.${encodeURIComponent(cleanedMobile)}&select=id,full_name,mobile,share_id,referral_code,is_active&order=is_active.desc,created_at.desc&limit=1`;
      const res = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined,
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`
        }
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) return { ok: false, data: null };
      const rows = await res.json();
      const row = (Array.isArray(rows) && rows[0]) ? rows[0] : null;
      return { ok: true, data: row };
    } catch (err) {
      if (err && err.name === 'AbortError') return { ok: false, aborted: true, data: null };
      return { ok: false, data: null };
    }
  }

  async function fastRestInsertProfile(payload, timeoutMs = 8000) {
    try {
      const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, timeoutMs) : null;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
        method: 'POST',
        signal: ctrl ? ctrl.signal : undefined,
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify([payload])
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) return { data: null, error: new Error('HTTP ' + res.status) };
      const rows = await res.json();
      return { data: (Array.isArray(rows) && rows[0]) ? rows[0] : null, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  let pendingAuthCallback = null;
  let currentAuthOptions = {};
  let detectedExistingProfile = null;
  let phoneCheckTimer = null;
  let isCheckingPhone = false;
  let phoneCheckFailed = false;
  let lastCheckedMobile = '';

  // 4. Build and Inject the Single Universal Smart 2-Step Modal
  function createOrGetAuthModal() {
    let overlay = document.getElementById('ai-universal-auth-modal');
    if (overlay) return overlay;

    const sponsorId = getActiveSponsorShareId();
    overlay = document.createElement('div');
    overlay.id = 'ai-universal-auth-modal';
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      background: rgba(15, 23, 42, 0.78);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.25s ease, visibility 0.25s ease;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    `;

    overlay.innerHTML = `
      <div style="
        background: #ffffff;
        color: #0f172a;
        max-width: 420px;
        width: 100%;
        border-radius: 24px;
        box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.5), 0 0 35px rgba(5, 150, 105, 0.2);
        overflow: hidden;
        position: relative;
        transform: scale(0.92) translateY(16px);
        transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
        border: 1.5px solid #e2e8f0;
      " id="ai-universal-auth-card">
        
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #059669 0%, #047857 50%, #064e3b 100%); padding: 22px 20px 18px; text-align: center; position: relative; color: #ffffff;">
          <button type="button" id="ai-btn-close-auth-modal" style="
            position: absolute;
            top: 12px;
            right: 12px;
            background: rgba(255, 255, 255, 0.22);
            border: none;
            color: #ffffff;
            width: 34px;
            height: 34px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.25rem;
            cursor: pointer;
            transition: background 0.2s;
          " title="बंद करें">&times;</button>
          
          <img src="/images/logo/logo.png" alt="Aarogyam India" style="height: 40px; max-width: 150px; object-fit: contain; margin-bottom: 6px;" onerror="this.src='/images/logo/fevicon.png'">
          
          <h2 id="ai-auth-modal-title" style="margin: 0; font-size: 1.25rem; font-weight: 900; color: #ffffff; letter-spacing: -0.2px;">
            आरोग्यम इंडिया में स्वागत है
          </h2>
          <p id="ai-auth-modal-subtitle" style="margin: 4px 0 0 0; font-size: 0.82rem; color: #d1fae5; font-weight: 600;">
            1-क्लिक सुरक्षित एक्सेस व किसान सहायता
          </p>

          <div style="margin-top: 8px; display: inline-flex; align-items: center; gap: 5px; background: rgba(0,0,0,0.25); padding: 3px 10px; border-radius: 20px; font-size: 0.72rem; color: #fef08a; font-weight: 700;">
            <span>💛 रेफरल कोड:</span>
            <span id="ai-auth-sponsor-badge">${sponsorId}</span>
          </div>
        </div>

        <!-- Form Body -->
        <div style="padding: 20px 20px 18px;">
          <form id="ai-universal-auth-form" style="display: flex; flex-direction: column; gap: 14px;">
            
            <!-- Step 1: Mobile Number Input (Always visible, smart cleaner) -->
            <div style="display: flex; flex-direction: column; gap: 4px; text-align: left;">
              <label for="ai-auth-input-mobile" style="font-size: 0.84rem; font-weight: 800; color: #334155; display: flex; justify-content: space-between;">
                <span>📱 WhatsApp मोबाइल नंबर <span style="color:#ef4444;">*</span></span>
                <span id="ai-auth-mobile-counter" style="font-size: 0.72rem; color: #64748b; font-weight: 600;">(10 अंक)</span>
              </label>
              <div style="display: flex; align-items: center; background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 12px; overflow: hidden; transition: border-color 0.2s;">
                <span style="padding: 12px 12px; font-size: 0.95rem; font-weight: 800; color: #047857; background: #ecfdf5; border-right: 1.5px solid #cbd5e1;">+91</span>
                <input type="tel" id="ai-auth-input-mobile" placeholder="उदा. 9876543210" maxlength="15" autocomplete="tel" autofocus required style="
                  flex: 1; border: none; background: transparent; color: #0f172a; font-size: 1rem; padding: 12px 14px; outline: none; font-family: inherit; font-weight: 700; letter-spacing: 0.5px;
                ">
              </div>
            </div>

            <!-- Notice / Status Box -->
            <div id="ai-auth-form-msg" style="display: none; font-size: 0.82rem; font-weight: 700; padding: 10px 12px; border-radius: 10px; text-align: center; line-height: 1.4; transition: all 0.2s;"></div>

            <!-- Step 2: Name Input (Smooth animated slide-down, visible only for NEW users) -->
            <div id="ai-auth-name-wrapper" style="display: none; flex-direction: column; gap: 4px; text-align: left; opacity: 0; transform: translateY(-8px); transition: all 0.28s ease;">
              <label for="ai-auth-input-name" style="font-size: 0.84rem; font-weight: 800; color: #334155;">
                👤 आपका पूरा शुभ नाम (Full Name) <span style="color:#ef4444;">*</span>
              </label>
              <input type="text" id="ai-auth-input-name" placeholder="उदा. हरिनारायण महतो" autocomplete="name" style="
                width: 100%; box-sizing: border-box; background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 12px; color: #0f172a; font-size: 0.95rem; padding: 12px 14px; outline: none; font-family: inherit; font-weight: 600;
              ">
            </div>

            <!-- Submit Button -->
            <button type="submit" id="ai-auth-submit-btn" style="
              background: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; border: none; padding: 14px 18px; border-radius: 12px; font-weight: 900; font-size: 1rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 6px 20px rgba(5, 150, 105, 0.4); margin-top: 4px; transition: transform 0.15s, background 0.2s;
            ">
              <span id="ai-auth-btn-label">🟢 तुरंत शुरू करें / लॉगिन करें (Continue) &rarr;</span>
            </button>
          </form>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; font-size: 0.74rem; color: #64748b; font-weight: 600;">
            <span>🔒 100% सुरक्षित • कोई पासवर्ड नहीं</span>
            <button type="button" id="ai-btn-continue-guest-text" style="background: transparent; border: none; color: #047857; font-size: 0.76rem; cursor: pointer; font-weight: 800; text-decoration: underline;">
              गेस्ट मोड (Browse as Guest)
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Event Bindings
    const closeBtn = overlay.querySelector('#ai-btn-close-auth-modal');
    const guestBtn = overlay.querySelector('#ai-btn-continue-guest-text');
    const authForm = overlay.querySelector('#ai-universal-auth-form');
    const mobileInput = overlay.querySelector('#ai-auth-input-mobile');
    const nameInput = overlay.querySelector('#ai-auth-input-name');
    const nameWrapper = overlay.querySelector('#ai-auth-name-wrapper');
    const msgBox = overlay.querySelector('#ai-auth-form-msg');
    const submitBtn = overlay.querySelector('#ai-auth-submit-btn');
    const btnLabel = overlay.querySelector('#ai-auth-btn-label');
    const counter = overlay.querySelector('#ai-auth-mobile-counter');

    detectedExistingProfile = null;
    isCheckingPhone = false;
    phoneCheckFailed = false;
    lastCheckedMobile = '';

    function setModalButtonLocked(locked, labelHtml) {
      if (submitBtn) {
        submitBtn.disabled = Boolean(locked);
        submitBtn.style.opacity = locked ? '0.65' : '1';
        submitBtn.style.cursor = locked ? 'not-allowed' : 'pointer';
      }
      if (btnLabel && labelHtml) {
        btnLabel.innerHTML = labelHtml;
      }
    }

    async function runFastMobileLookup(cleaned) {
      isCheckingPhone = true;
      phoneCheckFailed = false;
      detectedExistingProfile = null;
      lastCheckedMobile = '';
      setModalButtonLocked(true, '⏳ खाता जाँचा जा रहा है...');
      if (nameWrapper) {
        nameWrapper.style.display = 'none';
        nameWrapper.style.opacity = '0';
        nameWrapper.style.transform = 'translateY(-8px)';
        if (nameInput) nameInput.required = false;
      }
      if (msgBox) {
        msgBox.style.display = 'block';
        msgBox.style.background = '#fef3c7';
        msgBox.style.color = '#b45309';
        msgBox.style.border = '1.5px solid #fde68a';
        msgBox.innerHTML = '⏳ सर्वर से नंबर जाँचा जा रहा है... कृपया प्रतीक्षा करें';
      }

      const result = await fastFetchProfileByMobile(cleaned, 6000);
      if (result.aborted) return result;
      isCheckingPhone = false;

      // Make sure user didn't change the input while request was in-flight
      if (cleanIndianMobile(mobileInput?.value || '') !== cleaned) {
        return { ok: false, stale: true, data: null };
      }

      if (!result.ok) {
        phoneCheckFailed = true;
        setModalButtonLocked(false, '🔄 नंबर दोबारा जाँचें &rarr;');
        if (msgBox) {
          msgBox.style.display = 'block';
          msgBox.style.background = '#fee2e2';
          msgBox.style.color = '#dc2626';
          msgBox.style.border = '1.5px solid #fca5a5';
          msgBox.innerHTML = '⚠️ नेटवर्क धीमा है! ऊपर या नीचे बटन दबाकर नंबर दोबारा जाँचें।';
        }
        return result;
      }

      lastCheckedMobile = cleaned;
      phoneCheckFailed = false;
      const data = result.data;

      if (data && data.full_name && data.full_name.trim()) {
        // CASE A: EXISTING USER FOUND
        detectedExistingProfile = data;
        if (nameWrapper) {
          nameWrapper.style.display = 'none';
          nameWrapper.style.opacity = '0';
          if (nameInput) {
            nameInput.value = data.full_name;
            nameInput.required = false;
          }
        }
        if (msgBox) {
          msgBox.style.display = 'block';
          msgBox.style.background = '#dcfce7';
          msgBox.style.color = '#15803d';
          msgBox.style.border = '1.5px solid #86efac';
          msgBox.innerHTML = `✅ पूर्व पंजीकृत खाता: <strong>${data.full_name} जी</strong>`;
        }
        setModalButtonLocked(false, '🟢 तुरंत लॉगिन करें (Continue) &rarr;');
      } else {
        // CASE B: CONFIRMED NEW USER (OR EXISTING PROFILE WITH EMPTY NAME)
        detectedExistingProfile = data || null;
        if (msgBox) {
          msgBox.style.display = 'block';
          msgBox.style.background = '#eff6ff';
          msgBox.style.color = '#1d4ed8';
          msgBox.style.border = '1.5px solid #bfdbfe';
          msgBox.innerHTML = '✨ नया खाता: कृपया नीचे अपना शुभ नाम दर्ज करें';
        }
        if (nameWrapper) {
          nameWrapper.style.display = 'flex';
          setTimeout(() => {
            nameWrapper.style.opacity = '1';
            nameWrapper.style.transform = 'translateY(0)';
          }, 20);
          if (nameInput) {
            nameInput.required = true;
            if (!nameInput.value) nameInput.focus();
          }
        }
        setModalButtonLocked(false, '⚡ खाता बनाएं और तुरंत शुरू करें (Register & Continue) &rarr;');
      }
      return result;
    }

    // Mobile Input Realtime Smart Sanitizer & Ultra-Fast DB Check (Button Locked During Lookup)
    mobileInput?.addEventListener('input', () => {
      const cleaned = cleanIndianMobile(mobileInput.value);
      mobileInput.value = cleaned;

      if (counter) {
        counter.textContent = `(${cleaned.length}/10 अंक)`;
        counter.style.color = cleaned.length === 10 ? '#15803d' : '#64748b';
      }

      clearTimeout(phoneCheckTimer);
      if (checkAbortCtrl) {
        try { checkAbortCtrl.abort(); } catch (_) {}
      }

      if (cleaned.length < 10) {
        isCheckingPhone = false;
        phoneCheckFailed = false;
        lastCheckedMobile = '';
        detectedExistingProfile = null;
        if (msgBox) msgBox.style.display = 'none';
        if (nameWrapper) {
          nameWrapper.style.display = 'none';
          nameWrapper.style.opacity = '0';
          nameWrapper.style.transform = 'translateY(-8px)';
          if (nameInput) nameInput.required = false;
        }
        setModalButtonLocked(false, '🟢 तुरंत शुरू करें / लॉगिन करें (Continue) &rarr;');
        return;
      }

      // Exactly 10 digits entered: validate starting digit [6-9]
      if (!/^[6-9]\d{9}$/.test(cleaned)) {
        isCheckingPhone = false;
        setModalButtonLocked(true, '⚠️ मान्य नंबर दर्ज करें');
        if (msgBox) {
          msgBox.style.display = 'block';
          msgBox.style.background = '#fee2e2';
          msgBox.style.color = '#dc2626';
          msgBox.style.border = '1.5px solid #fca5a5';
          msgBox.innerHTML = '⚠️ कृपया 6, 7, 8 या 9 से शुरू होने वाला 10 अंकों का मान्य मोबाइल नंबर दर्ज करें।';
        }
        return;
      }

      // Immediately lock button & show checking state (zero race condition)
      isCheckingPhone = true;
      setModalButtonLocked(true, '⏳ खाता जाँचा जा रहा है...');
      if (nameWrapper) {
        nameWrapper.style.display = 'none';
        nameWrapper.style.opacity = '0';
        if (nameInput) nameInput.required = false;
      }
      if (msgBox) {
        msgBox.style.display = 'block';
        msgBox.style.background = '#fef3c7';
        msgBox.style.color = '#b45309';
        msgBox.style.border = '1.5px solid #fde68a';
        msgBox.innerHTML = '⏳ सर्वर से नंबर जाँचा जा रहा है... कृपया प्रतीक्षा करें';
      }

      phoneCheckTimer = setTimeout(() => {
        runFastMobileLookup(cleaned);
      }, 120);
    });

    function dismissModal() {
      const isCompulsory = !!(currentAuthOptions && currentAuthOptions.compulsory);
      if (isCompulsory) {
        pendingAuthCallback = null;
      } else {
        try {
          sessionStorage.setItem('ai_guest_dismissed', 'true');
        } catch (e) {}
      }
      window.closeGuestLoginModal();
    }

    closeBtn?.addEventListener('click', dismissModal);
    guestBtn?.addEventListener('click', dismissModal);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay && !(currentAuthOptions && currentAuthOptions.compulsory)) {
        dismissModal();
      }
    });

    // Form Submission Handler
    if (authForm) {
      authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const mobile = cleanIndianMobile(mobileInput?.value || '');
        const enteredName = (nameInput?.value || '').trim();

        if (!/^[6-9]\d{9}$/.test(mobile)) {
          if (msgBox) {
            msgBox.style.display = 'block';
            msgBox.style.background = '#fee2e2';
            msgBox.style.color = '#dc2626';
            msgBox.style.border = '1.5px solid #fca5a5';
            msgBox.innerHTML = 'कृपया 10 अंकों का सही भारतीय WhatsApp मोबाइल नंबर दर्ज करें।';
          }
          mobileInput?.focus();
          return;
        }

        // Strict Check Gate: Never proceed until server lookup has completed for this mobile
        if (isCheckingPhone) {
          return;
        }
        if (lastCheckedMobile !== mobile || phoneCheckFailed) {
          const checkRes = await runFastMobileLookup(mobile);
          if (!checkRes || !checkRes.ok) {
            return;
          }
          // If it's a brand-new user and name isn't filled yet, pause so they can enter their name
          if ((!detectedExistingProfile || !detectedExistingProfile.full_name) && (nameInput?.value || '').trim().length < 2) {
            return;
          }
        }

        // If new user or profile needs name
        let officialName = (detectedExistingProfile?.full_name || '').trim();
        if (!officialName) {
          if (enteredName.length < 2) {
            if (msgBox) {
              msgBox.style.display = 'block';
              msgBox.style.background = '#fee2e2';
              msgBox.style.color = '#dc2626';
              msgBox.style.border = '1.5px solid #fca5a5';
              msgBox.innerHTML = 'कृपया अपना पूरा शुभ नाम दर्ज करें।';
            }
            if (nameWrapper) {
              nameWrapper.style.display = 'flex';
              nameWrapper.style.opacity = '1';
              nameWrapper.style.transform = 'translateY(0)';
            }
            nameInput?.focus();
            return;
          }
          officialName = enteredName;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.style.opacity = '0.75';
          if (btnLabel) btnLabel.innerHTML = 'सत्यापित हो रहा है... ⏳';
        }

        let sponsorShareId = getActiveSponsorShareId();
        let userUniqueShareId = (mobile === '7974422572' || mobile.endsWith('7974422572')) ? 'AI000004' : ('AI' + mobile.slice(-6));
        const resolvedPageSource = currentAuthOptions?.source || getGranularPageSource();

        const db = getDb();
        let existingProfile = detectedExistingProfile;
        let sponsorProfileId = '52ef705c-bb45-4137-bee4-a3f8df73b676';
        let sponsorMobile = '7974422572';

        if (db) {
          try {
            // Re-verify if not cached
            if (!existingProfile) {
              const { data } = await db
                .from('profiles')
                .select('id, full_name, mobile, share_id, referral_code')
                .eq('mobile', mobile)
                .limit(1)
                .maybeSingle();
              existingProfile = data;
            }

            // [Aarogyam Manas XXIX] Auto-Registration Pipeline from 'surveys'
            if (!existingProfile) {
              try {
                const { data: survLead } = await db
                  .from('surveys')
                  .select('*')
                  .eq('mobile', mobile)
                  .order('created_at', { ascending: false })
                  .limit(1)
                  .maybeSingle();

                if (survLead) {
                  const survRefCode = survLead.referred_by || (survLead.category_answers && survLead.category_answers.referred_by) || '';
                  if (survRefCode && (!sponsorShareId || sponsorShareId === 'AI000004')) {
                    sponsorShareId = survRefCode;
                  }
                  if (!sponsorProfileId && survLead.profile_id) {
                    sponsorProfileId = survLead.profile_id;
                  }
                  if (!officialName && survLead.name) {
                    officialName = survLead.name;
                  }
                }
              } catch (_) {}
            }

            // Sponsor Lookup (Universal Pure Share ID Resolution — NEVER match referral_code!)
            if (sponsorShareId && sponsorShareId !== 'AI000004') {
              try {
                const cleanSponsorCode = String(sponsorShareId).trim().toUpperCase();
                const cleanDigits = cleanSponsorCode.replace(/\D/g, '');
                let refUser = null;

                // 1. Primary: Exact/Case-insensitive match on user's OWN unique share_id column ONLY
                const { data: byShareId } = await db
                  .from('profiles')
                  .select('id, mobile, share_id')
                  .ilike('share_id', cleanSponsorCode)
                  .order('is_active', { ascending: false })
                  .order('created_at', { ascending: true })
                  .limit(1);
                if (byShareId && byShareId[0] && byShareId[0].id) {
                  refUser = byShareId[0];
                }

                // 2. Mobile fallback ONLY if incoming sponsor identifier is a 10-digit mobile number
                if (!refUser && /^[6-9]\d{9}$/.test(cleanDigits)) {
                  const { data: byMob } = await db
                    .from('profiles')
                    .select('id, mobile, share_id')
                    .eq('mobile', cleanDigits)
                    .order('is_active', { ascending: false })
                    .order('created_at', { ascending: true })
                    .limit(1);
                  if (byMob && byMob[0] && byMob[0].id) {
                    refUser = byMob[0];
                  }
                }

                if (refUser && refUser.id) {
                  sponsorProfileId = refUser.id;
                  if (refUser.mobile) sponsorMobile = refUser.mobile;
                  if (refUser.share_id) sponsorShareId = String(refUser.share_id).trim().toUpperCase();
                }
              } catch(e) {}
            }

            // Share ID Collision Guard (Zero Duplicate Share IDs in Aarogyam Manas)
            if (!existingProfile && userUniqueShareId !== 'AI000004') {
              try {
                for (let attempt = 0; attempt < 5; attempt++) {
                  const { data: colUser } = await db.from('profiles').select('id, mobile').ilike('share_id', userUniqueShareId).limit(1).maybeSingle();
                  if (!colUser || colUser.mobile === mobile) break;
                  userUniqueShareId = 'AI' + Math.floor(100000 + Math.random() * 900000);
                }
              } catch(_) {}
            }
          } catch (e) {
            console.warn('Profile check warning:', e);
          }
        }

        let officialShareId = userUniqueShareId;
        let finalUserId = existingProfile?.id || null;

        if (existingProfile) {
          // If profile existed but full_name was empty, heal/update it with the entered name!
          if (!existingProfile.full_name || !existingProfile.full_name.trim()) {
            if (db && officialName) {
              try {
                await db.from('profiles').update({
                  full_name: officialName,
                  registration_source: existingProfile.registration_source || resolvedPageSource
                }).eq('id', existingProfile.id);
              } catch (_) {}
            }
          } else {
            officialName = existingProfile.full_name.trim();
          }

          if (existingProfile.share_id) {
            officialShareId = existingProfile.share_id;
          }
          finalUserId = existingProfile.id;
        } else {
          // BRAND NEW USER REGISTRATION IN SUPABASE (STRICT: MUST SUCCEED ON SERVER!)
          let insertErrMsg = '';
          const newProfilePayload = {
            full_name: officialName,
            mobile: mobile,
            share_id: userUniqueShareId,
            referral_code: sponsorShareId,
            referral_mobile: sponsorShareId === 'AI000004' ? '7974422572' : (sponsorMobile || null),
            referred_by: sponsorProfileId,
            registration_source: resolvedPageSource,
            profile_complete: false,
            is_active: false // STRICT: Inactive until user purchases or admin activates
          };

          try {
            let newReg = null;
            let insErr = null;
            if (db) {
              const res = await db.from('profiles').insert([newProfilePayload]).select().single();
              newReg = res.data;
              insErr = res.error;
            }
            if (!newReg) {
              const restRes = await fastRestInsertProfile(newProfilePayload, 8000);
              if (restRes.data) {
                newReg = restRes.data;
                insErr = null;
              } else if (restRes.error) {
                insErr = restRes.error;
              }
            }

            if (insErr) {
              insertErrMsg = insErr.message || 'Server error';
              // Check if another concurrent request already created this mobile profile
              const recheck = await fastFetchProfileByMobile(mobile, 5000);
              if (recheck.ok && recheck.data && isValidUuid(recheck.data.id)) {
                newReg = recheck.data;
                officialName = (newReg.full_name || officialName).trim();
                insertErrMsg = '';
              }
            }

            if (newReg && isValidUuid(newReg.id)) {
              finalUserId = newReg.id;
              if (newReg.share_id) officialShareId = newReg.share_id;

              // 🎁 Welcome Gift: +5 Points to newly registered user
              try {
                if (window.AarogyamWallet && typeof window.AarogyamWallet.creditPoints === 'function') {
                  window.AarogyamWallet.creditPoints(5, '🎁 स्वागत उपहार (5 पॉइंट्स)', 'welcome_bonus');
                }
              } catch (_) {}

              // [Aarogyam Manas XXIX] Mark surveys record as converted/registered so data is unified
              if (db) {
                try {
                  await db.from('surveys').update({
                    source: 'registered_profile',
                    profile_id: userUniqueShareId
                  }).eq('mobile', mobile);
                } catch (_) {}

                // 👥 Sponsor Reward: +5 Points to the referring friend/sponsor
                if (sponsorProfileId) {
                  try {
                    await db.from('wallet_transactions').insert([{
                      profile_id: sponsorProfileId,
                      type: 'credit',
                      amount: 5,
                      title: `👥 नए मित्र (${officialName}) के जुड़ने पर 5 पॉइंट्स`,
                      created_at: new Date().toISOString()
                    }]);
                  } catch (_) {}
                }

                // Log referral
                try {
                  await db.from('referrals').insert([{
                    referred_by: sponsorProfileId,
                    referral_code: sponsorShareId,
                    status: 'success',
                    joined_at: new Date().toISOString()
                  }]);
                } catch (_) {}
              }

              // Play Audio Chime Sound
              try {
                if (window.AarogyamPromotionGateway && typeof window.AarogyamPromotionGateway.playChimeSound === 'function') {
                  window.AarogyamPromotionGateway.playChimeSound();
                }
              } catch (_) {}
            }
          } catch (e) {
            insertErrMsg = (e && e.message) ? e.message : 'Network error';
            console.warn('Insert profile warning:', e);
          }

          // ZERO FAKE LOCAL LOGIN: Abort if Supabase did NOT save and return a real UUID!
          if (!isValidUuid(finalUserId)) {
            setModalButtonLocked(false, '🔄 दोबारा प्रयास करें (Retry) &rarr;');
            if (msgBox) {
              msgBox.style.display = 'block';
              msgBox.style.background = '#fee2e2';
              msgBox.style.color = '#dc2626';
              msgBox.style.border = '1.5px solid #fca5a5';
              msgBox.innerHTML = '⚠️ इंटरनेट धीमा होने के कारण सर्वर पर खाता सुरक्षित नहीं हो सका। कृपया नेटवर्क जाँचकर दोबारा प्रयास करें।';
            }
            console.error('[UniversalAuth] Registration aborted — Supabase profile not confirmed:', insertErrMsg);
            return;
          }
        }

        // Complete 100% Session & Storage Synchronization (Guaranteed Real Supabase UUID)
        const userObj = {
          id: finalUserId,
          name: officialName,
          full_name: officialName,
          mobile: mobile,
          phone: mobile,
          share_id: officialShareId,
          referral_code: existingProfile?.referral_code || sponsorShareId,
          registered_at: new Date().toISOString(),
          source: resolvedPageSource
        };

        try {
          const prevMob = String(localStorage.getItem('aim_user_mobile') || '').replace(/\D/g, '').slice(-10);
          if (prevMob && prevMob !== mobile && window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.logoutPurge === 'function') {
            window.AarogyamTeamSecurity.logoutPurge();
          }
          localStorage.setItem('aim_user_name', officialName);
          localStorage.setItem('aim_user_mobile', mobile);
          localStorage.setItem('user_name', officialName);
          localStorage.setItem('user_phone', mobile);
          localStorage.setItem('aarogyam_user_name', officialName);
          localStorage.setItem('aarogyam_user_phone', mobile);
          localStorage.setItem('SAKHI_USER_NAME', officialName);
          localStorage.setItem('SAKHI_USER_PHONE', mobile);
          if (mobile === '7974422572' || mobile === '7049294111') {
            localStorage.setItem('AAROGYAM_SUPERADMIN_HARDWARE', 'true');
            sessionStorage.setItem('AAROGYAM_SUPERADMIN_HARDWARE', 'true');
          }
          localStorage.setItem('aarogyam_user_registered', 'true');
          localStorage.setItem('aarogyam_user_share_id', officialShareId);
          localStorage.setItem('user_share_id', officialShareId);
          if (sponsorShareId && sponsorShareId !== 'AI000004') {
            localStorage.setItem('aim_upline_share_id', sponsorShareId);
            localStorage.setItem('aim_last_sponsor_id', sponsorShareId);
          }
          localStorage.setItem('AI_USER', JSON.stringify(userObj));
          localStorage.setItem('AI_PROFILE', JSON.stringify(userObj));
          localStorage.setItem('UCAS_USER', JSON.stringify(userObj));
          localStorage.setItem('wb_registered', 'true');

          let existingSession = {};
          try { existingSession = JSON.parse(localStorage.getItem('AI_SESSION') || '{}'); } catch(e) {}
          localStorage.setItem('AI_SESSION', JSON.stringify({
            ...existingSession,
            mobile: mobile,
            active: true,
            loginTime: new Date().toISOString(),
            referral_share_id: sponsorShareId
          }));

          if (window.V1_SESSION && typeof window.V1_SESSION.syncAndHealSession === 'function') {
            window.V1_SESSION.syncAndHealSession();
          }
          if (typeof window.syncLoginDeviceToCloud === 'function') {
            window.syncLoginDeviceToCloud(userObj, mobile);
          }
        } catch (err) {
          console.warn('LocalStorage save notice:', err);
        }

        // Close modal smoothly
        window.closeGuestLoginModal();

        // Reset submit button state
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.style.opacity = '1';
          if (btnLabel) btnLabel.innerHTML = '🟢 तुरंत शुरू करें / लॉगिन करें (Continue) &rarr;';
        }

        // Broadcast Global Logged-in Event to Universal Drawer & Site
        try {
          if (typeof window.updateUniversalDrawerProfile === 'function') {
            window.updateUniversalDrawerProfile();
          }
          window.dispatchEvent(new CustomEvent('ai:user-logged-in', { detail: userObj }));
        } catch(e) {}

        // Execute Context Callback
        if (typeof pendingAuthCallback === 'function') {
          const cb = pendingAuthCallback;
          pendingAuthCallback = null;
          try { cb(userObj); } catch(e) { console.warn('Auth callback error:', e); }
        }

        // Background Survey sync for digital lead analytics
        if (db) {
          (async () => {
            try {
              await db.from('surveys').insert([{
                phone_number: mobile,
                name: officialName,
                source: resolvedPageSource,
                source_of_registration: resolvedPageSource,
                occupation: 'digital_lead',
                notes: `Registered via ${resolvedPageSource}: ${window.location.pathname}`,
                event_type: 'quick_login_registration',
                category_answers: {
                  referrer_share_id: sponsorShareId,
                  page_url: window.location.href,
                  registered_at: new Date().toISOString(),
                  ...currentAuthOptions?.meta
                }
              }]);
            } catch (dbErr) {
              console.warn('Background survey sync notice:', dbErr);
            }
          })();
        }
      });
    }

    return overlay;
  }

  // 5. Global Control Functions
  window.openGuestLoginModal = function(callback, options) {
    try {
      sessionStorage.setItem('ai_auth_return_url', window.location.pathname + window.location.search);
    } catch (e) {}

    currentAuthOptions = options || {};

    if (window.isUserLoggedIn() && !currentAuthOptions.force) {
      if (typeof callback === 'function') callback();
      return;
    }

    pendingAuthCallback = callback || null;
    const modal = createOrGetAuthModal();

    // If modal is already open and visible, do not re-trigger or disrupt user typing!
    if (modal && modal.style.visibility === 'visible' && currentAuthOptions.autoTrigger) {
      return;
    }

    const card = document.getElementById('ai-universal-auth-card');
    const mobInp = document.getElementById('ai-auth-input-mobile');
    const titleEl = document.getElementById('ai-auth-modal-title');
    const subtitleEl = document.getElementById('ai-auth-modal-subtitle');
    const guestBtn = document.getElementById('ai-btn-continue-guest-text');
    const sponsorBadge = document.getElementById('ai-auth-sponsor-badge');

    if (titleEl) {
      titleEl.textContent = currentAuthOptions.title || 'आरोग्यम इंडिया में स्वागत है';
    }
    if (subtitleEl) {
      subtitleEl.textContent = currentAuthOptions.subtitle || '1-क्लिक सुरक्षित एक्सेस व किसान सहायता';
    }
    if (guestBtn) {
      guestBtn.style.display = currentAuthOptions.compulsory ? 'none' : 'inline-block';
    }
    if (sponsorBadge) {
      sponsorBadge.textContent = getActiveSponsorShareId();
    }

    if (modal && card) {
      modal.style.visibility = 'visible';
      modal.style.opacity = '1';
      card.style.transform = 'scale(1) translateY(0)';
      if (mobInp) {
        if (currentAuthOptions.prefillMobile) {
          mobInp.value = cleanIndianMobile(currentAuthOptions.prefillMobile);
          mobInp.dispatchEvent(new Event('input'));
        } else if (document.activeElement !== mobInp) {
          setTimeout(() => { if (mobInp) mobInp.focus(); }, 120);
        }
      }
    }
  };

  // Aliases for universal access
  window.openUniversalAuthModal = window.openGuestLoginModal;
  window.openLoginPopup = function(title, subtitle, callback) {
    window.openGuestLoginModal(callback, { title, subtitle });
  };

  window.ensureAuthenticatedGuest = function(callback, options = {}) {
    if (typeof window.isUserLoggedIn === 'function' && window.isUserLoggedIn()) {
      return true;
    }
    window.openGuestLoginModal(callback, { force: true, ...options });
    return false;
  };

  window.closeGuestLoginModal = function() {
    const modal = document.getElementById('ai-universal-auth-modal');
    const card = document.getElementById('ai-universal-auth-card');
    if (modal && card) {
      modal.style.opacity = '0';
      modal.style.visibility = 'hidden';
      card.style.transform = 'scale(0.92) translateY(16px)';
    }
  };
  window.closeLoginPopup = window.closeGuestLoginModal;

  // 6. Idle / Browsing Guest Auto-Popup (2-Sec on Sakhi AI, 15-Sec on Other Pages)
  // STRICT RULE: Book landing pages (free demo only), checkout & admin pages are EXCLUDED!
  function init15SecGuestTimer() {
    const path = (window.location.pathname || '').toLowerCase();

    // Check excluded pages
    const isExcluded = 
      path.includes('book-landing') || 
      path.includes('kharif-master-guide') || 
      path.includes('kheti-dr') || 
      path.includes('demo-book') || 
      path.includes('demo-kharif') ||
      path.includes('checkout') || 
      path.includes('admin') || 
      path.includes('registration');

    if (isExcluded) {
      return; // Do not auto-trigger on book landing or checkout pages
    }

    if (window.isUserLoggedIn()) {
      return;
    }

    const isSakhi = path.includes('aarogyam-sakhi') || path.includes('sakhi');

    // On general pages, respect dismissal; on Sakhi AI, prompt after 2s if guest
    if (!isSakhi && isDismissedThisSession()) {
      return;
    }

    const delayMs = isSakhi ? 2000 : 15000;

    setTimeout(() => {
      const activeModal = document.getElementById('ai-universal-auth-modal');
      if (activeModal && activeModal.style.visibility === 'visible') return; // User already has modal open
      if (!window.isUserLoggedIn()) {
        if (!isSakhi && isDismissedThisSession()) return;
        window.openGuestLoginModal(null, { autoTrigger: true, source: getGranularPageSource() });
      }
    }, delayMs);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init15SecGuestTimer);
  } else {
    init15SecGuestTimer();
  }

})();
