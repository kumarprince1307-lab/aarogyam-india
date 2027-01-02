/* =================================================================
    AAROGYAM INDIA - V1 COMMON SESSION MODULE (REFRESH & LOGIN FIX)
    - This file is the single source of truth for session management.
    - It relies on localStorage keys set by the custom mobile login.
    - DO NOT use Supabase Auth functions here.
================================================================= */

(function(window) {
    'use strict';

    const USER_KEY = 'AI_USER';
    const PROFILE_KEY = 'AI_PROFILE';
    const SESSION_KEY = 'AI_SESSION';

    /**
     * Retrieves the current session object from localStorage.
     */
    function getSession() {
        try {
            const sessionString = localStorage.getItem(SESSION_KEY);
            return sessionString ? JSON.parse(sessionString) : {};
        } catch (e) {
            console.error("Error parsing AI_SESSION from localStorage", e);
            return {};
        }
    }

    /**
     * Saves the session object to localStorage.
     */
    function saveSession(session) {
        try {
            localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        } catch (e) {
            console.error("Error saving AI_SESSION to localStorage", e);
        }
    }

    /**
     * Captures and stores the share_id, source, landing_page, and device info into the AI_SESSION object.
     * Adheres to the "First Click Rule" with SessionStorage backup to survive login overwrites.
     */
    function captureReferral() {
        try {
            const urlParams = new URLSearchParams(window.location.search);
            const shareId = urlParams.get('share_id') || urlParams.get('share') || urlParams.get('ref') || urlParams.get('share_token') || urlParams.get('sponsor');
            let source = urlParams.get('utm_source') || urlParams.get('source');
            const isValidShareId = (id) => id && /^AI[A-Z0-9]{4,10}$/i.test(String(id).trim());

            let session = getSession();

            // 1. लैंडिंग पेज का पाथ ऑटो-कैप्चर करना (जैसे /ebooks/agriculture.html)
            const currentLandingPage = window.location.pathname || '/';
            if (!session.landing_page) {
                session.landing_page = currentLandingPage; // फर्स्ट लैंडिंग पेज सुरक्षित रखें
            }

            // अगर URL में utm_source या source नहीं है, तो ट्रैफिक के आधार पर ऑटो-डिटेक्ट करें
            if (!source) {
                const referrer = document.referrer.toLowerCase();
                if (referrer.includes('whatsapp')) {
                    source = 'whatsapp';
                } else if (referrer.includes('facebook') || referrer.includes('fb')) {
                    source = 'facebook';
                } else if (referrer.includes('instagram')) {
                    source = 'instagram';
                } else if (shareId) {
                    source = 'referral_link';
                } else {
                    source = session.registration_source || 'organic';
                }
            }

            // सोर्स और डिवाइस इन्फो अपडेट करें
            session.registration_source = source;
            session.device_info = navigator.userAgent;

            // 2. अगर URL में share_id है, तो उसे वैलिडेट करके प्रोसेस करें
            if (isValidShareId(shareId)) {
                const cleanShare = String(shareId).trim().toUpperCase();
                if (!session.referral_share_id || (session.referral_share_id === 'AI000004' && cleanShare !== 'AI000004')) {
                    session.referral_share_id = cleanShare;
                    console.log(`Referral session started. share_id "${cleanShare}" captured in AI_SESSION.`);
                } else {
                    console.log(`Referral session already exists in AI_SESSION: ${session.referral_share_id}. First click rule applied.`);
                }
                if (cleanShare !== 'AI000004' || !sessionStorage.getItem('temp_share_id')) {
                    sessionStorage.setItem('temp_share_id', cleanShare);
                }
                if (cleanShare !== 'AI000004') {
                    try {
                        localStorage.setItem('AI_PENDING_REFERRAL', cleanShare);
                        localStorage.setItem('aim_last_sponsor_id', cleanShare);
                        localStorage.setItem('AOI_REFERRER_ID', cleanShare);
                    } catch(_) {}
                }
            } 
            else if (!session.referral_share_id || session.referral_share_id === 'AI000004') {
                const backupShareId = sessionStorage.getItem('temp_share_id') || localStorage.getItem('AI_PENDING_REFERRAL') || localStorage.getItem('aim_last_sponsor_id');
                if (isValidShareId(backupShareId) && (!session.referral_share_id || String(backupShareId).trim().toUpperCase() !== 'AI000004')) {
                    session.referral_share_id = String(backupShareId).trim().toUpperCase();
                    console.log(`Recovered referral share_id "${session.referral_share_id}" from storage backup.`);
                }
            }

            // फाइनल सेशन सेव करें
            saveSession(session);

        } catch (e) {
            console.error("Error capturing referral and session data", e);
        }
    }

    /**
     * Retrieves the referral share_id from the AI_SESSION object.
     * @returns {string|null} The stored share_id or null if not found.
     */
    function getReferralId() {
        try {
            const session = getSession();
            return session.referral_share_id || sessionStorage.getItem('temp_share_id') || null;
        } catch (e) {
            return null;
        }
    }

    /**
     * Retrieves the current user object from localStorage.
     * Checks 'AI_USER' first, then 'AI_PROFILE', 'UCAS_USER', with fallback for verified mobile.
     * @returns {object|null} The parsed user object or null if not found.
     */
    function getCurrentUser() {
        try {
            const userString = localStorage.getItem(USER_KEY) || localStorage.getItem(PROFILE_KEY) || localStorage.getItem('UCAS_USER');
            if (userString) {
                const parsed = JSON.parse(userString);
                if (parsed && (parsed.id || parsed.mobile)) {
                    return parsed;
                }
            }
            const directMobile = (localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_phone') || localStorage.getItem('aarogyam_user_phone') || localStorage.getItem('SAKHI_USER_PHONE') || localStorage.getItem('user_mobile') || '').replace(/\D/g, '').slice(-10);
            if (directMobile && directMobile.length === 10) {
                const storedSid = String(localStorage.getItem('user_share_id') || localStorage.getItem('aarogyam_user_share_id') || localStorage.getItem('aim_user_share_id') || '').trim().toUpperCase();
                const isValidSid = /^AI[A-Z0-9]{4,10}$/i.test(storedSid) && !(storedSid === 'AI000004' && directMobile !== '7974422572');
                return {
                    id: 'UID_' + directMobile,
                    mobile: directMobile,
                    full_name: localStorage.getItem('aim_user_name') || localStorage.getItem('user_name') || localStorage.getItem('aarogyam_user_name') || 'Valued Member',
                    share_id: isValidSid ? storedSid : (directMobile === '7974422572' ? 'AI000004' : ('AI' + directMobile.slice(-6)))
                };
            }
            return null;
        } catch (e) {
            console.error("Error parsing user data from localStorage", e);
            return null;
        }
    }

    /**
     * Checks if a user is currently logged in.
     * Returns true if user has valid id/mobile or verified 10-digit mobile exists.
     * @returns {boolean} True if the user is logged in, false otherwise.
     */
    function isLoggedIn() {
        const user = getCurrentUser();
        if (user && (user.id || user.mobile)) return true;
        const aimMobile = (localStorage.getItem('aim_user_mobile') || '').replace(/\D/g, '').slice(-10);
        return aimMobile.length === 10;
    }

    /**
     * Gets the unified, deterministic Share ID for the current user.
     * For logged-in users, returns their unique share_id (e.g. AI294111 / AI000004).
     * For guests, returns 'AI000004'.
     * @returns {string} The verified share ID.
     */
    function getUnifiedShareId() {
        const user = getCurrentUser();
        if (user) {
            const cleanMob = (user.mobile || localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_phone') || localStorage.getItem('aarogyam_user_phone') || '').replace(/\D/g, '').slice(-10);
            if (cleanMob === '7974422572') return 'AI000004';
            const candidate = String(user.share_id || '').trim().toUpperCase();
            if (candidate && /^AI[A-Z0-9]{4,10}$/i.test(candidate) && !(candidate === 'AI000004' && cleanMob && cleanMob !== '7974422572')) {
                return candidate;
            }
            const storedSid = String(localStorage.getItem('user_share_id') || localStorage.getItem('aarogyam_user_share_id') || localStorage.getItem('aim_user_share_id') || '').trim().toUpperCase();
            if (storedSid && /^AI[A-Z0-9]{4,10}$/i.test(storedSid) && !(storedSid === 'AI000004' && cleanMob && cleanMob !== '7974422572')) {
                return storedSid;
            }
            if (cleanMob.length === 10) {
                const derivedId = 'AI' + cleanMob.slice(-6);
                try {
                    if (!user.share_id || (user.share_id === 'AI000004' && cleanMob !== '7974422572')) {
                        user.share_id = derivedId;
                        localStorage.setItem(USER_KEY, JSON.stringify(user));
                    }
                } catch(e) {}
                return derivedId;
            }
        }
        return 'AI000004';
    }

    /**
     * Automated session healing & cross-key reconciliation.
     * Eliminates split states (e.g. test lead 7852456686 / Rajesh overriding authenticated 7049294111).
     */
    function syncAndHealSession() {
        try {
            const user = getCurrentUser();
            const authMobile = user && user.mobile ? String(user.mobile).replace(/\D/g, '').slice(-10) : '';
            const aimMobile = (localStorage.getItem('aim_user_mobile') || '').replace(/\D/g, '').slice(-10);
            const masterMobile = authMobile || (aimMobile.length === 10 ? aimMobile : '');

            if (masterMobile && masterMobile.length === 10) {
                // 1. Ensure master user registration flag
                localStorage.setItem('aarogyam_user_registered', 'true');
                localStorage.setItem('aim_user_mobile', masterMobile);

                // 2. Heal guest phone split (remedies test 7852456686 vs true 7049294111)
                const guestPhone = (localStorage.getItem('aarogyam_user_phone') || '').replace(/\D/g, '').slice(-10);
                if (guestPhone !== masterMobile) {
                    console.log(`[V1_SESSION] Reconciling session: Set aarogyam_user_phone to authenticated mobile ${masterMobile} (was: ${guestPhone || 'none'})`);
                    localStorage.setItem('aarogyam_user_phone', masterMobile);
                }

                // 3. Heal guest name split (remedies test Rajesh vs true user name)
                const currentLeadName = localStorage.getItem('aarogyam_user_name') || '';
                const masterName = (user && (user.full_name || user.name)) || localStorage.getItem('aim_user_name') || '';
                if (currentLeadName === 'Rajesh' && masterMobile === '7049294111' && (!masterName || masterName === 'Rajesh')) {
                    // Specific cleanup requested for test Rajesh lead on 7049294111
                    const cleanName = (user && user.full_name && user.full_name !== 'Rajesh') ? user.full_name : 'आरोग्यम सदस्य';
                    localStorage.setItem('aarogyam_user_name', cleanName);
                    localStorage.setItem('user_name', cleanName);
                    localStorage.setItem('aim_user_name', cleanName);
                } else if (masterName && masterName.trim()) {
                    localStorage.setItem('aarogyam_user_name', masterName);
                    localStorage.setItem('user_name', masterName);
                    localStorage.setItem('aim_user_name', masterName);
                }

                // 4. Reconcile aoi_user_session
                try {
                    const aoiStr = localStorage.getItem('aoi_user_session');
                    if (aoiStr) {
                        const aoi = JSON.parse(aoiStr);
                        if (aoi.phone !== masterMobile || aoi.mobile !== masterMobile) {
                            aoi.phone = masterMobile;
                            aoi.mobile = masterMobile;
                            if (masterName) aoi.name = masterName;
                            localStorage.setItem('aoi_user_session', JSON.stringify(aoi));
                        }
                    }
                } catch(err) {}

                // 5. Ensure unified share_id (never leak Admin AI000004 to non-admin users)
                if (user) {
                    const curSid = String(user.share_id || '').trim().toUpperCase();
                    if (!curSid || (curSid === 'AI000004' && masterMobile !== '7974422572')) {
                        const storedOwn = String(localStorage.getItem('user_share_id') || localStorage.getItem('aarogyam_user_share_id') || '').trim().toUpperCase();
                        const validOwn = /^AI[A-Z0-9]{4,10}$/i.test(storedOwn) && !(storedOwn === 'AI000004' && masterMobile !== '7974422572');
                        user.share_id = masterMobile === '7974422572' ? 'AI000004' : (validOwn ? storedOwn : ('AI' + masterMobile.slice(-6)));
                        try { localStorage.setItem(USER_KEY, JSON.stringify(user)); } catch(e) {}
                    }
                    if (user.share_id) {
                        localStorage.setItem('user_share_id', String(user.share_id).trim().toUpperCase());
                    }
                }

                // 6. Proactively clean legacy unkeyed stale sponsor keys so active user resolves their own upline
                const legacySponsorName = localStorage.getItem('aim_ns_sponsor_name');
                if (legacySponsorName && legacySponsorName.includes('Pavan Pandey')) {
                    localStorage.removeItem('aim_ns_sponsor_name');
                    localStorage.removeItem('aim_ns_sponsor_phone');
                    localStorage.removeItem('aarogyam_upline_phone');
                }

                // 7. Sync Push Notification & PWA status with Supabase
                if (typeof window !== 'undefined' && typeof window.syncUserPushAndPwaStatus === 'function') {
                    window.syncUserPushAndPwaStatus();
                }
            }
        } catch (e) {
            console.warn("[V1_SESSION] Session reconciliation notice:", e);
        }
    }

    /**
     * Gets the unique ID of the currently logged-in user.
     * @returns {string|null} The user's ID or null if not logged in.
     */
    function getUserId() {
        const user = getCurrentUser();
        return user ? user.id : null;
    }

    /**
     * Gets the mobile number of the currently logged-in user.
     * @returns {string|null} The user's mobile number or null if not logged in.
     */
    function getMobile() {
        const user = getCurrentUser();
        return user ? user.mobile : (localStorage.getItem('aim_user_mobile') || null);
    }

    /**
     * An alias for getCurrentUser() to maintain compatibility.
     * @returns {object|null} The parsed user object or null if not found.
     */
    function getCurrentProfile() {
        return getCurrentUser();
    }

    /**
     * Clears all session-related data from localStorage and reloads the page.
     * This is the single, authoritative logout function for the entire site.
     */
    function logout() {
        try {
            let activeMob = '';
            try {
                const uRaw = JSON.parse(localStorage.getItem(USER_KEY) || localStorage.getItem(PROFILE_KEY) || '{}');
                activeMob = String(uRaw.mobile || uRaw.phone || localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_mobile') || '').replace(/\D/g, '').slice(-10);
            } catch (_) { }
            if (activeMob && localStorage.getItem('AI_CLOUD_DIRTY_' + activeMob) === '1') {
                const wantBackup = confirm("⚠️ लॉगआउट से पहले आपका आज का नया My Team डेटा अभी क्लाउड पर सेव नहीं हुआ है।\n\n• OK दबाएं ➔ पहले क्लाउड में सुरक्षित सेव करके लॉगआउट करें\n• Cancel दबाएं ➔ लॉगआउट रद्द करें");
                if (!wantBackup) return;
                if (window.AarogyamETailer && typeof window.AarogyamETailer.manualCloudBackupNow === 'function') {
                    window.AarogyamETailer.manualCloudBackupNow(true).finally(() => {
                        try { localStorage.removeItem('AI_CLOUD_DIRTY_' + activeMob); } catch (_) { }
                        logout();
                    });
                    return;
                }
            }
        } catch (_) { }
        try {
            if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.logoutPurge === 'function') {
                window.AarogyamTeamSecurity.logoutPurge();
            }
        } catch (_) {}
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(PROFILE_KEY);
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem('AI_LOGIN_STATUS');
        localStorage.removeItem('UCAS_USER');
        localStorage.removeItem('AI_PURCHASES');
        localStorage.removeItem('purchases');
        localStorage.removeItem('user_purchases');
        localStorage.removeItem('aim_purchases');
        localStorage.removeItem('cached_purchases');
        localStorage.removeItem('my_purchased_book_ids');
        localStorage.removeItem('aim_user_name');
        localStorage.removeItem('aim_user_mobile');
        localStorage.removeItem('aim_profile_completed');
        localStorage.removeItem('ai_profile_completed');
        localStorage.removeItem('aarogyam_user_registered');
        localStorage.removeItem('aarogyam_user_phone');
        localStorage.removeItem('aarogyam_user_name');
        localStorage.removeItem('aoi_user_session');
        localStorage.removeItem('user_name');
        localStorage.removeItem('user_phone');
        localStorage.removeItem('farmer_mobile');
        localStorage.removeItem('farmer_name');
        localStorage.removeItem('aarogyam_user');
        localStorage.removeItem('CURRENT_USER');
        localStorage.removeItem('wb_registered');
        localStorage.removeItem('AOI_REFERRER_ID');
        localStorage.removeItem('aim_ns_sponsor_phone');
        localStorage.removeItem('aim_ns_sponsor_name');
        localStorage.removeItem('aarogyam_upline_phone');
        localStorage.removeItem('aim_last_sponsor_id');
        localStorage.removeItem('SAKHI_USER_NAME');
        localStorage.removeItem('SAKHI_USER_PHONE');
        localStorage.removeItem('SAKHI_PERSONA_PROFILE');
        localStorage.removeItem('SAKHI_CURRENT_SESSION_ID');
        localStorage.removeItem('user_mobile');
        localStorage.removeItem('user_share_id');
        localStorage.removeItem('aim_user_share_id');
        localStorage.removeItem('aarogyam_user_share_id');
        localStorage.removeItem('AOI_USER_SHARE_ID');
        localStorage.removeItem('AOI_SPONSOR_NAME');
        localStorage.removeItem('AOI_SPONSOR_MOBILE');

        // ⚠️ PURGE ALL WALLET, SHARE & REFERRAL LEDGER DATA (Prevents cross-account contamination)
        localStorage.removeItem('AOI_WALLET_VAULT_V1');
        localStorage.removeItem('AOI_WALLET_BALANCE');
        localStorage.removeItem('AOI_DIRECT_REFERRALS');
        localStorage.removeItem('AOI_DIRECT_REFERRALS_LEDGER');
        localStorage.removeItem('AOI_TOTAL_SHARES');
        localStorage.removeItem('AOI_SHARE_TELEMETRY');
        localStorage.removeItem('AOI_PASSBOOK_CACHED_MOBILE');
        localStorage.removeItem('AOI_ACTIVE_SESSION_MOBILE');
        localStorage.removeItem('aarogyam_user_direct_referrals');
        localStorage.removeItem('aarogyam_user_shares_count');
        localStorage.removeItem('aarogyam_user_wallet_balance');
        localStorage.removeItem('aim_user_direct_referrals');
        localStorage.removeItem('aim_user_shares_count');
        localStorage.removeItem('aim_user_wallet_balance');
        localStorage.removeItem('AOI_WHATSAPP_OFFER_PURCHASES');
        localStorage.removeItem('sakhi_chat_history');
        localStorage.removeItem('AAROGYAM_SUPERADMIN_HARDWARE');

        localStorage.removeItem('AI_KHATABOOK_ENTRIES');
        localStorage.removeItem('AAROGYAM_SMART_DIARY_ENTRIES');
        localStorage.removeItem('AAROGYAM_SMART_CASHFLOW');
        localStorage.removeItem('AI_PHONEBOOK_CACHE');
        localStorage.removeItem('AI_DIARY_TODAY_COUNTS');
        try {
            const isMyTeamMobileScopedKey = (key) => /^(AAROGYAM_SMART_DIARY_ENTRIES|AAROGYAM_SMART_CASHFLOW|AI_KHATABOOK_ENTRIES|AI_KB_ENTRIES|AI_DIARY_TODO_TASKS|AI_DIARY_STARRED_CONTACTS|AI_DIARY_TODAY_COUNTS|AI_DIARY_USER_POINTS|AI_SAVED_CUSTOM_MSGS|AI_HIDDEN_CONTACTS|AI_CUSTOM_FILTERS|AI_LAST_CLOUD_SYNC_DATE|AI_CLOUD_DIRTY|AI_FY_QUARTER_CLOSINGS|SMART_ETAILER_RADAR_TARGETS|SMART_ETAILER_INCOME_CALC)_\d{10}$/.test(key);
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (k && !isMyTeamMobileScopedKey(k) && (
                    k.startsWith('AI_KHATABOOK_') || 
                    k.startsWith('AAROGYAM_SMART_') || 
                    k.startsWith('AI_KB_') || 
                    k.startsWith('AI_DIARY_') || 
                    k.startsWith('aim_') || 
                    k.startsWith('ai_') ||
                    k.startsWith('AOI_WALLET_VAULT_') ||
                    k.startsWith('AI_PURCHASED_') ||
                    k.startsWith('AOI_SHARE_')
                )) {
                    localStorage.removeItem(k);
                }
            }
        } catch(e) {}
        try { sessionStorage.clear(); } catch(e) {}
        
        console.log("100% User session cleared across site and Sakhi AI. Reloading...");
        window.location.reload();
    }

    /**
     * Universal Promotional Link Expiry Check
     * Detects &exp=<timestamp> parameter across all website pages.
     * If expired, renders an alert banner informing the visitor and offering WhatsApp support.
     */
    function checkUniversalOfferExpiry() {
        try {
            const urlParams = new URLSearchParams(window.location.search);
            const expParam = urlParams.get('exp');
            if (!expParam) return;

            const expTimestamp = parseInt(expParam, 10);
            if (isNaN(expTimestamp) || expTimestamp <= 0) return;

            const now = Date.now();
            const isExpired = now > expTimestamp;

            if (isExpired) {
                sessionStorage.setItem('AI_OFFER_EXPIRED', 'true');
                if (window.location.pathname.includes('checkout.html')) return;
                
                const injectExpiredBanner = () => {
                    if (document.getElementById('ai-universal-expired-banner')) return;
                    const banner = document.createElement('div');
                    banner.id = 'ai-universal-expired-banner';
                    banner.style.cssText = 'position:sticky; top:0; z-index:999999; background:linear-gradient(135deg, #7F1D1D 0%, #991B1B 100%); color:#fff; padding:10px 16px; font-family:system-ui,-apple-system,sans-serif; box-shadow:0 4px 14px rgba(0,0,0,0.25); display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; border-bottom:2px solid #EF4444;';
                    banner.innerHTML = `
                        <div style="display:flex; align-items:center; gap:8px; font-size:0.88rem; font-weight:700;">
                            <span style="font-size:1.25rem;">⚠️</span>
                            <span>यह विशेष ऑफर लिंक समाप्त (Expired) हो चुका है! अब मानक मूल्य लागू हैं।</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px;">
                            <a href="https://wa.me/919999999999?text=${encodeURIComponent('नमस्ते! मेरा विशेष प्रोमो लिंक एक्सपायर हो गया है, कृपया नया ऑफर लिंक प्रदान करें।')}" target="_blank" style="background:#22C55E; color:#fff; font-weight:800; font-size:0.78rem; padding:6px 12px; border-radius:6px; text-decoration:none; display:inline-flex; align-items:center; gap:4px; box-shadow:0 2px 6px rgba(0,0,0,0.2);">
                                💬 नया लिंक मांगें (WhatsApp)
                            </a>
                            <button type="button" onclick="this.closest('#ai-universal-expired-banner').remove()" style="background:transparent; border:none; color:#FCA5A5; font-size:1.2rem; cursor:pointer; line-height:1; padding:0 4px;">&times;</button>
                        </div>
                    `;
                    document.body.prepend(banner);
                };

                if (document.body) injectExpiredBanner();
                else document.addEventListener('DOMContentLoaded', injectExpiredBanner);
            } else {
                sessionStorage.setItem('AI_OFFER_EXPIRES_AT', expTimestamp.toString());
            }
        } catch (e) {
            console.warn("Universal offer expiry check warning:", e);
        }
    }

    /**
     * If the user is not logged in, redirects them to the My Library page
     * to trigger the login popup.
     * @param {string} [redirectTo='../ebooks/my-library.html'] - The URL to redirect to.
     */
    function requireLogin(redirectTo = '../ebooks/my-library.html') {
        if (!isLoggedIn()) {
            console.warn("Authentication required. Redirecting to login page.");
            alert("Please log in to access this page.");
            window.location.href = redirectTo;
        }
    }

    // Expose functions to the global window object to be used by other scripts
    window.V1_SESSION = {
        isLoggedIn,
        getCurrentUser,
        getCurrentProfile,
        getUserId,
        getMobile,
        logout,
        requireLogin,
        getReferralId,
        getSession,
        saveSession,
        getUnifiedShareId,
        getUserShareId: getUnifiedShareId,
        syncAndHealSession,
        checkUniversalOfferExpiry
    };

    // Cross-compatibility aliases
    window.AISession = window.V1_SESSION;
    window.isUserLoggedIn = isLoggedIn;
    window.getUnifiedUser = getCurrentUser;
    window.getUserShareId = getUnifiedShareId;
    window.getUnifiedShareId = getUnifiedShareId;
    window.logoutUniversalUser = logout;

    // Run referral capture, offer expiry validation, and automated session reconciliation
    captureReferral();
    checkUniversalOfferExpiry();
    syncAndHealSession();

    console.log("✅ V1 Common Session Module Loaded & Unified.");

    // रीफ्रेश होने पर भी कंसोल में पूरी जानकारी दिखाने के लिए
    const activeSession = getSession();
    if (activeSession.referral_share_id) {
        console.log(`Current referral session in AI_SESSION: ${activeSession.referral_share_id}`);
    } else {
        console.log("No active referral session found in AI_SESSION.");
    }
    console.log("Current AI_SESSION object:", activeSession);

})(window);