/* ===========================================================
   AAROGYAM INDIA - SUPABASE ENGINE (100% COMPLETE & MUGGACHH FIXED)
=========================================================== */

const APP_CONFIG = {
    PROJECT_NAME: "Aarogyam India",
    VERSION: "1.0.0"
};

const SUPABASE_CONFIG = {
    URL: "https://qjhjrzsnrtahmhswxyvb.supabase.co",
    KEY: "sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU"
};

const SHARE_CONTEXT_STORAGE_KEY = "AI_SHARE_CONTEXT";
const SHARE_EVENT_STORAGE_KEY = "AI_SHARE_EVENTS";

function readStoredShareContext() {
    try {
        const stored = localStorage.getItem(SHARE_CONTEXT_STORAGE_KEY);
        return stored ? JSON.parse(stored) : {};
    } catch (error) {
        console.warn("Share context read failed:", error);
        return {};
    }
}

function persistShareContext(context) {
    const current = readStoredShareContext();
    const merged = { ...current, ...context };

    try {
        localStorage.setItem(SHARE_CONTEXT_STORAGE_KEY, JSON.stringify(merged));
    } catch (error) {
        console.warn("Share context persist failed:", error);
    }

    return merged;
}

function readShareContextFromUrl() {
    if (typeof window === 'undefined' || !window.location) {
        return {};
    }

    const params = new URLSearchParams(window.location.search || "");
    
    let rawSource = params.get("src") || params.get("source") || params.get("utm_source");
    
    if (rawSource) {
        rawSource = rawSource.toLowerCase();
        if (rawSource.includes("whatsapp")) rawSource = "whatsapp";
        else if (rawSource.includes("facebook") || rawSource.includes("fb")) rawSource = "facebook";
        else if (rawSource.includes("telegram")) rawSource = "telegram";
    }

    // Comprehensive Referral & Share Identification (Universal ?share_id= primary; legacy ?ref=/?sponsor= supported)
    const rawRef = params.get("share_id") || params.get("share_token") || params.get("ref") || params.get("tracking_token") || params.get("sponsor") || null;
    let shareToken = params.get("share_id") || params.get("share_token") || params.get("tracking_token") || null;
    let referralMobile = params.get("referral_mobile") || params.get("referral") || params.get("phone") || null;

    if (rawRef) {
        const cleanRef = String(rawRef).trim();
        if (/^[6-9]\d{9}$/.test(cleanRef)) {
            if (!referralMobile) referralMobile = cleanRef;
        } else if (cleanRef.length >= 3) {
            if (!shareToken) shareToken = cleanRef.toUpperCase();
        }
    }

    // Persist genuine non-master referrals immediately so they survive across navigation & app reloads
    if (shareToken && shareToken.toUpperCase() !== 'AI000004') {
        const cleanSid = shareToken.toUpperCase();
        try {
            localStorage.setItem('aim_referral_id', cleanSid);
            localStorage.setItem('session_referral_code', cleanSid);
            localStorage.setItem('AI_PENDING_REFERRAL', cleanSid);
            localStorage.setItem('aim_last_sponsor_id', cleanSid);
            sessionStorage.setItem('temp_share_id', cleanSid);
        } catch (_) {}
    }
    if (referralMobile && referralMobile !== '7974422572') {
        try {
            localStorage.setItem('aim_referral_mobile', referralMobile);
            localStorage.setItem('session_referral_mobile', referralMobile);
        } catch (_) {}
    }

    return {
        source: rawSource || null,
        share_channel: params.get("share_channel") || params.get("channel") || params.get("utm_medium") || null,
        share_token: shareToken,
        referral_mobile: referralMobile,
        asset_type: params.get("asset_type") || null,
        asset_id: params.get("asset_id") || null,
        asset_title: params.get("asset_title") || null,
        asset_url: params.get("asset_url") || null,
        referrer: document.referrer || null,
        landing_url: window.location.href || null
    };
}

function getCurrentShareContext() {
    const urlContext = readShareContextFromUrl();
    const storedContext = readStoredShareContext();
    const merged = { ...storedContext, ...urlContext };

    // 🛡️ IMMUTABLE REFERRAL PROTECTION:
    // If a genuine member's referral is persisted in localStorage, never let it be overwritten by AI000004 or empty fallback!
    try {
        const persistedRef = localStorage.getItem('aim_referral_id') || localStorage.getItem('session_referral_code');
        const persistedMob = localStorage.getItem('aim_referral_mobile') || localStorage.getItem('session_referral_mobile');
        if (persistedRef && persistedRef.toUpperCase() !== 'AI000004' && (!merged.share_token || merged.share_token === 'AI000004')) {
            merged.share_token = persistedRef;
        }
        if (persistedMob && persistedMob !== '7974422572' && !merged.referral_mobile) {
            merged.referral_mobile = persistedMob;
        }
    } catch (_) {}

    return merged;
}

function resolveProfileAttribution(userData) {
    const context = getCurrentShareContext();
    const resolvedSource = userData?.source || context.source || "direct";
    const resolvedReferral = userData?.referralCode || context.referral_mobile || context.referralCode || null;
    const resolvedShareToken = userData?.shareToken || context.share_token || context.tracking_token || null;
    const resolvedShareChannel = userData?.shareChannel || context.share_channel || context.channel || "direct";

    return {
        source: resolvedSource,
        referralCode: resolvedReferral,
        shareToken: resolvedShareToken,
        shareChannel: resolvedShareChannel,
        context: context
    };
}

async function trackAttributionEvent(eventPayload) {
    const currentContext = getCurrentShareContext();
    const payload = {
        ...currentContext,
        ...eventPayload,
        created_at: new Date().toISOString()
    };

    try {
        const queuedEvents = JSON.parse(localStorage.getItem(SHARE_EVENT_STORAGE_KEY) || "[]");
        queuedEvents.push(payload);
        localStorage.setItem(SHARE_EVENT_STORAGE_KEY, JSON.stringify(queuedEvents));
    } catch (error) {
        console.warn("Share event queueing failed:", error);
    }

    try {
        const activeDb = window.dbClient || window.supabase;
        if (activeDb && typeof activeDb.from === "function") {
            const tableName = "share_logs"; 
            const { error } = await activeDb.from(tableName).insert([payload]);
            if (error) {
                console.error("❌ Error saving share log to DB:", error.message);
            } else {
                console.log("🔥 SUCCESS: Share log saved to Supabase!");
            }
        }
    } catch (error) {
        console.warn("Share event persistence skipped:", error.message || error);
    }

    return { success: true, queued: true, payload };
}

try {
    if (!window.dbClient && typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function') {
        window.dbClient = window.supabase.createClient(
            SUPABASE_CONFIG.URL,
            SUPABASE_CONFIG.KEY
        );
    }
} catch (e) {
    console.warn("Supabase client init notice:", e);
}

const db = window.dbClient;


/* ===========================================================
   ENGINE 1: VALIDATION & REGISTRATION FUNCTIONS
=========================================================== */
async function isMobileRegistered(mobile) {
    if (!mobile) return null;
    const cleanMobile = String(mobile).replace(/\D/g, '').slice(-10);
    if (!cleanMobile || cleanMobile.length < 10) return null;

    try {
        const client = window.dbClient || window.supabase || db;
        if (!client) {
            console.error("Mobile Check Error : DB client not ready");
            return null;
        }
        const { data, error } = await client
            .from("profiles")
            .select("*")
            .eq("mobile", cleanMobile)
            .order("is_active", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (error) throw error;
        return data;
    } catch (error) {
        console.error("Mobile Check Error :", error);
        return null;
    }
}

async function isEmailRegistered(email) {
    if (!email) return false;
    const cleanEmail = String(email).trim().toLowerCase();
    try {
        const client = window.dbClient || window.supabase || db;
        if (!client) return null;
        const { data, error } = await client
            .from("profiles")
            .select("id,email")
            .eq("email", cleanEmail)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (error) throw error;
        return data;
    } catch (error) {
        console.error("Email Check Error :", error);
        return null;
    }
}

const MASTER_ACCOUNT = {
    UUID: "52ef705c-bb45-4137-bee4-a3f8df73b676",
    SHARE_ID: "AI000004",
    MOBILE: "7974422572"
};

function resolveFallbackSource(rawSource) {
    try {
        if (typeof window.resolveRegistrationSource === 'function') {
            return window.resolveRegistrationSource(rawSource);
        }
        if (rawSource && rawSource.includes(' | ') && !rawSource.toLowerCase().includes('direct') && !rawSource.toLowerCase().includes('checkout')) {
            return rawSource;
        }
        const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
        const search = (typeof window !== 'undefined' && window.location.search) ? window.location.search : '';
        const ref = (typeof document !== 'undefined' && document.referrer) ? document.referrer : '';
        let browser = 'Browser';
        if (/FBAN|FBAV/i.test(ua) || search.includes('fbclid') || ref.includes('facebook.com') || ref.includes('fb.com')) browser = 'Facebook';
        else if (/Instagram/i.test(ua) || ref.includes('instagram.com')) browser = 'Instagram';
        else if (/WhatsApp/i.test(ua)) browser = 'WhatsApp';
        else if (typeof window !== 'undefined' && ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone)) browser = 'PWA App';
        else if (/Chrome/i.test(ua)) browser = 'Chrome';
        else if (/Safari/i.test(ua)) browser = 'Safari';

        let page = (typeof document !== 'undefined' && document.title) ? document.title.replace(/[|•].*$/, '').trim() : 'वेबसाइट';
        return `${browser} | ${page}`;
    } catch (_) {
        return rawSource || 'Browser | वेबसाइट';
    }
}

async function createUserProfile(userData) {
    try {
        const attribution = resolveProfileAttribution(userData);
        persistShareContext({
            source: attribution.source,
            referral_mobile: attribution.referralCode,
            share_token: attribution.shareToken,
            share_channel: attribution.shareChannel
        });

        let referrerProfileId = userData.referred_by || null;
        let referralCodeMobile = userData.referralMobile || attribution.referralCode || null; 
        let incomingReferralCode = userData.referralCode || attribution.shareToken || null;

        // 1. यदि रेफरल कोड AI000004 है या डायरेक्ट विज़िटर है, तो बिना DB क्वेरी किए मास्टर अकाउंट से मैप करें (Zero Egress)
        if (incomingReferralCode && incomingReferralCode.toUpperCase() === MASTER_ACCOUNT.SHARE_ID) {
            referrerProfileId = MASTER_ACCOUNT.UUID;
            referralCodeMobile = referralCodeMobile || MASTER_ACCOUNT.MOBILE;
            incomingReferralCode = MASTER_ACCOUNT.SHARE_ID;
        } 
        // 2. यदि किसी अन्य यूजर का Share ID दिया गया है (केवल share_id कॉलम से ही खोजें — कभी referral_code कॉलम से नहीं!)
        else if (!referrerProfileId && incomingReferralCode && !/^[6-9]\d{9}$/.test(String(incomingReferralCode).trim())) {
            try {
                const cleanCode = String(incomingReferralCode).trim().toUpperCase();
                const { data: refUsers } = await db
                    .from("profiles")
                    .select("id, mobile, share_id")
                    .ilike("share_id", cleanCode)
                    .order("is_active", { ascending: false })
                    .order("created_at", { ascending: true })
                    .limit(1);
                const refUser = refUsers && refUsers[0];
                if (refUser) {
                    referrerProfileId = refUser.id;
                    referralCodeMobile = refUser.mobile;
                    incomingReferralCode = refUser.share_id || cleanCode;
                }
            } catch (queryErr) {
                console.warn("Referrer share_id query notice:", queryErr);
            }
        }
        // 3. यदि किसी अन्य यूजर का 10-अंकीय मोबाइल नंबर दिया गया है
        else if (!referrerProfileId && referralCodeMobile && /^[6-9]\d{9}$/.test(referralCodeMobile)) {
            const referrer = await isMobileRegistered(referralCodeMobile);
            if (referrer) {
                referrerProfileId = referrer.id;
                incomingReferralCode = referrer.share_id || incomingReferralCode;
            }
        }

        // 4. डिफ़ॉल्ट फॉलबैक: यदि कोई भी स्पॉन्सर नहीं मिला (Direct/Organic Traffic), तो मास्टर अकाउंट (AI000004) को स्पॉन्सर बनाएं
        if (!referrerProfileId) {
            referrerProfileId = MASTER_ACCOUNT.UUID;
            incomingReferralCode = MASTER_ACCOUNT.SHARE_ID;
            referralCodeMobile = referralCodeMobile || MASTER_ACCOUNT.MOBILE;
        }

        const sponsorShareCode = incomingReferralCode || MASTER_ACCOUNT.SHARE_ID;

        const cleanMobile = String(userData.mobile || '').replace(/\D/g, '').slice(-10);
        if (cleanMobile && cleanMobile.length === 10) {
            const alreadyExists = await isMobileRegistered(cleanMobile);
            if (alreadyExists) {
                console.log("ℹ️ Profile already exists for mobile:", cleanMobile, "- Reusing profile ID:", alreadyExists.id);
                return alreadyExists;
            }
        }

        // प्रत्येक नए यूजर की अपनी 100% यूनिक Share ID होगी (Postgres profiles_share_id_idx संगत)
        const activeDb = window.dbClient || window.supabase || db;
        if (!activeDb) throw new Error("Database client not available");

        let userUniqueShareId = (cleanMobile === MASTER_ACCOUNT.MOBILE)
            ? MASTER_ACCOUNT.SHARE_ID
            : ("AI" + Math.floor(100000 + Math.random() * 900000));
        if (userUniqueShareId !== MASTER_ACCOUNT.SHARE_ID) {
            try {
                for (let attempt = 0; attempt < 5; attempt++) {
                    const { data: existingSid } = await activeDb
                        .from("profiles")
                        .select("id")
                        .ilike("share_id", userUniqueShareId)
                        .limit(1)
                        .maybeSingle();
                    if (!existingSid) break;
                    userUniqueShareId = "AI" + Math.floor(100000 + Math.random() * 900000);
                }
            } catch (_) {}
        }

        const validName = String(userData.fullName || userData.name || '').trim();
        if (!validName || validName.length < 2 || validName.toLowerCase() === 'kisan mitra' || validName.toLowerCase() === 'null') {
            throw new Error("वैध नाम अनिवार्य है। बिना नाम के प्रोफाइल नहीं बन सकती।");
        }

        const { data, error } = await activeDb
            .from("profiles")
            .insert([{
                full_name: validName,
                mobile: cleanMobile || userData.mobile,
                email: userData.email || null,
                gender: userData.gender || null,
                State: userData.state || userData.State || null,
                district: userData.district || null,
                share_id: userUniqueShareId,
                referral_code: sponsorShareCode,          
                referral_mobile: referralCodeMobile,     
                referred_by: referrerProfileId,
                registration_source: resolveFallbackSource(attribution.source || userData.source || "direct"),
                profile_complete: false,
                is_active: false
            }])
            .select()
            .single();
            
        if (error) throw error;

        if (data && data.id) {
            try {
                await db.from("referrals").insert([{
                    referred_by: referrerProfileId,
                    referral_code: sponsorShareCode,          
                    status: "success",
                    joined_at: new Date().toISOString()
                }]);
                console.log("✅ Successfully logged entry in referrals table!");
            } catch (refErr) {
                console.warn("Referral table log warning:", refErr.message);
            }
        }

        try {
            await trackAttributionEvent({
                event_type: "registration",
                profile_id: data?.id || null,
                mobile: userData.mobile,
                email: userData.email || null,
                referral_code: sponsorShareCode,
                source: attribution.source || userData.source || "direct"
            });
        } catch (trackErr) {
            console.warn("Attribution track notice:", trackErr);
        }

        return data;
    } catch (error) {
        console.error("Create Profile Error:", error);
        return null;
    }
}

async function syncLoginDeviceToCloud(profile, phoneInput) {
    try {
        const cleanPhone = String(phoneInput || (profile && (profile.mobile || profile.phone)) || '').replace(/\D/g, '').slice(-10);
        if (cleanPhone.length !== 10) return;

        // Protect customer accounts when Admin inspects on Admin hardware
        const isAdminDevice = localStorage.getItem('AAROGYAM_SUPERADMIN_HARDWARE') === 'true' || localStorage.getItem('admin_session') === 'true';
        const isAdminMob = cleanPhone === '7974422572' || cleanPhone === '7049294111';
        if (isAdminDevice && !isAdminMob) return;

        let devToken = localStorage.getItem('AI_DEVICE_TOKEN');
        if (!devToken) {
            devToken = 'DEV_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
            localStorage.setItem('AI_DEVICE_TOKEN', devToken);
        }

        const activeDb = (typeof window !== 'undefined' && (window.dbClient || window.supabase)) || (typeof db !== 'undefined' ? db : null);
        if (!activeDb) return;

        // 1. Always record/sync current_device_id on profiles (unless vault locks it to another device)
        const { data: vRow } = await activeDb
            .from('team_security_vault')
            .select('phone, device_token')
            .eq('phone', cleanPhone)
            .limit(1)
            .maybeSingle();

        // If Admin reset device_token to null (or no mismatch), bind new device on login!
        const hasVaultOtherDevice = Boolean(vRow && vRow.device_token && !String(vRow.device_token).split(',').map(x => x.trim()).includes(devToken) && !isAdminMob);
        if (hasVaultOtherDevice) {
            return; // Keep strict 1-device lock intact until Admin clicks Reset
        }

        if (vRow && !vRow.device_token) {
            await activeDb
                .from('team_security_vault')
                .update({ device_token: devToken, updated_at: new Date().toISOString() })
                .eq('phone', cleanPhone);
        }

        const profId = profile && profile.id && !String(profile.id).startsWith('UID_') && !String(profile.id).startsWith('local_') ? profile.id : null;
        if (profId) {
            await activeDb.from('profiles').update({ current_device_id: devToken }).eq('id', profId);
        } else {
            await activeDb.from('profiles').update({ current_device_id: devToken }).or(`mobile.eq.${cleanPhone},mobile.eq.+91${cleanPhone},mobile.eq.91${cleanPhone}`);
        }

        localStorage.setItem('AI_AUTH_DEV_' + cleanPhone, devToken);
        sessionStorage.setItem('AI_AUTH_DEV_' + cleanPhone, devToken);
    } catch (e) {
        console.warn('Device sync on login notice:', e);
    }
}

function createLoginSession(profile) {
    if (!profile) return null;
    const cleanPhone = String(profile.mobile || '').replace(/\D/g, '').slice(-10);
    const officialName = String(profile.full_name || profile.name || '').trim();

    // ⚠️ Clear previous user wallet vault, purchases & PIN unlock if phone changed
    try {
        const prevPhone = String(localStorage.getItem('aim_user_mobile') || '').replace(/\D/g, '').slice(-10);
        if (cleanPhone && prevPhone && cleanPhone !== prevPhone) {
            localStorage.removeItem('AOI_WALLET_VAULT_V1');
            localStorage.removeItem('AOI_WALLET_BALANCE');
            localStorage.removeItem('AI_PURCHASES');
            localStorage.removeItem('purchases');
            localStorage.removeItem('user_purchases');
            if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.logoutPurge === 'function') {
                window.AarogyamTeamSecurity.logoutPurge();
            }
        }
    } catch (e) {}

    // Never assign referrer's code as user's own share_id
    const userShareId = profile.share_id || (cleanPhone === '7974422572' ? 'AI000004' : ('AI' + Math.floor(100000 + Math.random() * 900000)));

    const session = {
        id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('SES_' + Date.now()),
        userId: profile.id,
        user_id: profile.id,
        name: officialName,
        mobile: cleanPhone,
        share_id: userShareId,
        loginTime: new Date().toISOString(),
        active: true
    };
    try {
        localStorage.setItem("AI_SESSION", JSON.stringify(session));
        localStorage.setItem("AI_USER", JSON.stringify(profile));
        localStorage.setItem("AI_PROFILE", JSON.stringify(profile));
        localStorage.setItem("UCAS_USER", JSON.stringify(profile));
        if (cleanPhone) {
            localStorage.setItem("aim_user_mobile", cleanPhone);
            localStorage.setItem("aarogyam_user_phone", cleanPhone);
            localStorage.setItem("SAKHI_USER_PHONE", cleanPhone);
        }
        if (userShareId) {
            localStorage.setItem("user_share_id", userShareId);
        }
        if (officialName) {
            localStorage.setItem("aarogyam_user_name", officialName);
            localStorage.setItem("aim_user_name", officialName);
            localStorage.setItem("SAKHI_USER_NAME", officialName);
        }
        if (typeof window.updateUniversalDrawerProfile === 'function') {
            window.updateUniversalDrawerProfile();
        }
        // Re-initialize wallet for this user session
        if (window.AarogyamWallet) {
            window.AarogyamWallet.state = null;
            window.AarogyamWallet.init();
        }
        syncLoginDeviceToCloud(profile, cleanPhone);
    } catch (e) {
        console.warn("Storage save notice:", e);
    }
    return session;
}

const _registrationInFlight = new Map();

async function registerUser(formData) {
    const rawMobile = formData ? (formData.mobile || '') : '';
    const cleanMobile = String(rawMobile).replace(/\D/g, '').slice(-10);

    if (!cleanMobile || !/^[6-9]\d{9}$/.test(cleanMobile)) {
        return { success: false, message: "कृपया 10 अंकों का मान्य भारतीय मोबाइल नंबर दर्ज करें।" };
    }

    if (_registrationInFlight.has(cleanMobile)) {
        console.warn("⏳ Registration already in progress for:", cleanMobile, "- Reusing pending request");
        return _registrationInFlight.get(cleanMobile);
    }

    const regPromise = (async () => {
        try {
            // 1. यदि यूजर पहले से रजिस्टर्ड है: डेटाबेस का असली नाम सुरक्षित रखते हुए लॉगिन करें (कोई नया खाता नहीं बनेगा)
            const existingUser = await isMobileRegistered(cleanMobile);
            if (existingUser) {
                console.log(`ℹ️ Existing user verified for ${cleanMobile}. Preserving database profile name: "${existingUser.full_name}"`);
                createLoginSession(existingUser);
                return { success: true, type: "existing", profile: existingUser };
            }

            // 2. नए यूजर के लिए: नाम अनिवार्य (Strict Name Guard)
            const rawName = String(formData.fullName || formData.name || '').trim();
            if (!rawName || rawName.length < 2 || rawName.toLowerCase() === 'null' || rawName.toLowerCase() === 'undefined' || rawName.toLowerCase() === 'guest' || rawName === 'किसान मित्र') {
                return { success: false, message: "कृपया अपना पूरा और सही नाम दर्ज करें। बिना नाम के नया खाता नहीं बनाया जा सकता।" };
            }

            const attribution = resolveProfileAttribution(formData);
            const registrationPayload = {
                ...formData,
                fullName: rawName,
                name: rawName,
                mobile: cleanMobile,
                source: attribution.source,
                referralCode: formData.referralCode || attribution.shareToken,
                referralMobile: formData.referralMobile || attribution.referralCode,
                referred_by: formData.referred_by || null,
                shareToken: attribution.shareToken,
                shareChannel: attribution.shareChannel
            };

            if (registrationPayload.email) {
                const emailExists = await isEmailRegistered(registrationPayload.email);
                if (emailExists) {
                    return { success: false, message: "This email address is already registered." };
                }
            }

            const profile = await createUserProfile(registrationPayload);
            if (!profile) {
                return { success: false, message: "Profile creation failed. Please try again." };
            }
            createLoginSession(profile);
            return { success: true, type: "new", profile: profile };
        } catch (error) {
            console.error("registerUser Error:", error);
            return { success: false, message: error.message };
        }
    })();

    _registrationInFlight.set(cleanMobile, regPromise);
    regPromise.finally(() => {
        setTimeout(() => _registrationInFlight.delete(cleanMobile), 2000);
    });

    return regPromise;
}

function isLoggedIn() {
    return localStorage.getItem("AI_SESSION") !== null;
}
console.log("✅ Auth & Session Module Loaded");


/* ===========================================================
   ENGINE 1.1: LOGIN POPUP & DATABASE CHECK
=========================================================== */
document.addEventListener("DOMContentLoaded", function() {
    checkAndControlLoginPopup();
});

function checkAndControlLoginPopup() {
    const popupOverlay = document.getElementById('login-popup-overlay');
    if (!popupOverlay) return; 

    if (isLoggedIn()) {
        popupOverlay.style.display = 'none';
        console.log("User is already logged in. Popup hidden.");
    } else {
        popupOverlay.style.display = 'flex';
        console.log("User not logged in. Showing login popup.");
    }
}

async function checkUserLogin() {
    let rawInput = document.getElementById('login-mobile').value.trim();
    if (!rawInput || rawInput.length < 10) {
        alert("कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।");
        return;
    }

    let cleanMobile = rawInput.replace(/\D/g, '').slice(-10);

    try {
        const activeDb = window.dbClient || window.supabase;
        const { data, error } = await activeDb
            .from('profiles')
            .select('id, full_name, mobile, email, share_id, referral_code, is_active, created_at')
            .or(`mobile.eq.${cleanMobile},mobile.eq.+91${cleanMobile},mobile.eq.91${cleanMobile}`)
            .order('is_active', { ascending: false })
            .order('created_at', { ascending: true })
            .limit(1);

        if (error || !data || data.length === 0) {
            alert("यह मोबाइल नंबर रजिस्टर्ड नहीं है। कृपया पहले डेमो देखें या रजिस्टर करें।");
            return;
        }

        const userData = data[0];
        // Clean previous user purchases, session caches, sponsor cache, and wallet vault before logging into new account
        localStorage.removeItem('AI_PURCHASES');
        localStorage.removeItem('purchases');
        localStorage.removeItem('user_purchases');
        localStorage.removeItem('aim_ns_sponsor_phone');
        localStorage.removeItem('aim_ns_sponsor_name');
        localStorage.removeItem('aarogyam_upline_phone');
        localStorage.removeItem('aim_last_sponsor_id');
        localStorage.removeItem('AOI_REFERRER_ID');
        // ⚠️ Clear wallet vault so new user gets a fresh wallet — not the previous user's cached data
        localStorage.removeItem('AOI_WALLET_VAULT_V1');
        localStorage.removeItem('AOI_WALLET_BALANCE');
        try { sessionStorage.clear(); } catch(e) {}

        if (typeof createLoginSession === 'function') {
            createLoginSession(userData);
        } else {
            SessionManager.save({
                userId: userData.id,
                mobile: userData.mobile || cleanMobile,
                name: userData.full_name || 'यूजर',
                loginTime: new Date().toISOString(),
                active: true
            });
            UserStorage.save(userData);
            ProfileStorage.save(userData);
            localStorage.setItem('aim_user_mobile', cleanMobile);
            if (userData.full_name) localStorage.setItem('aim_user_name', userData.full_name);
        }

        const popupOverlay = document.getElementById('login-popup-overlay');
        if (popupOverlay) popupOverlay.style.display = 'none';
        
        alert("स्वागत है, " + (userData.full_name || 'यूजर') + " जी!");
        window.location.reload(); 
    } catch (err) {
        console.error("Login Error:", err);
        alert("लॉगिन करने में कुछ समस्या आई, कृपया पुनः प्रयास करें।");
    }
}


/* ===========================================================
   ENGINE 2: PROFILE MANAGEMENT
=========================================================== */
const AUTH = {
    LOGIN_STATUS: "AI_LOGIN_STATUS",
    SESSION_KEY: "AI_SESSION",
    USER_KEY: "AI_USER",
    PROFILE_KEY: "AI_PROFILE",
    SESSION_EXPIRE_DAYS: 30
};

const SessionManager = {
    save(sessionData) { localStorage.setItem(AUTH.SESSION_KEY, JSON.stringify(sessionData)); },
    get() {
        const session = localStorage.getItem(AUTH.SESSION_KEY);
        if (!session) return null;
        return JSON.parse(session);
    },
    remove() { localStorage.removeItem(AUTH.SESSION_KEY); },
    exists() { return localStorage.getItem(AUTH.SESSION_KEY) !== null; }
};

const UserStorage = {
    save(userData) { localStorage.setItem(AUTH.USER_KEY, JSON.stringify(userData)); },
    get() {
        const user = localStorage.getItem(AUTH.USER_KEY);
        if (!user) return null;
        return JSON.parse(user);
    },
    remove() { localStorage.removeItem(AUTH.USER_KEY); }
};

const ProfileStorage = {
    save(profileData) { localStorage.setItem(AUTH.PROFILE_KEY, JSON.stringify(profileData)); },
    get() {
        const profile = localStorage.getItem(AUTH.PROFILE_KEY);
        if (!profile) return null;
        return JSON.parse(profile);
    },
    remove() { localStorage.removeItem(AUTH.PROFILE_KEY); }
};

function logoutUser() {
    try {
        let activeMob = '';
        try {
            const uRaw = UserStorage.get() || ProfileStorage.get() || {};
            activeMob = String(uRaw.mobile || uRaw.phone || localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_mobile') || '').replace(/\D/g, '').slice(-10);
        } catch (_) { }
        if (activeMob && localStorage.getItem('AI_CLOUD_DIRTY_' + activeMob) === '1') {
            const wantBackup = confirm("⚠️ लॉगआउट से पहले आपका आज का नया My Team डेटा अभी क्लाउड पर सेव नहीं हुआ है।\n\n• OK दबाएं ➔ पहले क्लाउड में सुरक्षित सेव करके लॉगआउट करें\n• Cancel दबाएं ➔ लॉगआउट रद्द करें");
            if (!wantBackup) return;
            if (window.AarogyamETailer && typeof window.AarogyamETailer.manualCloudBackupNow === 'function') {
                window.AarogyamETailer.manualCloudBackupNow(true).finally(() => {
                    try { localStorage.removeItem('AI_CLOUD_DIRTY_' + activeMob); } catch (_) { }
                    logoutUser();
                });
                return;
            }
        }
    } catch (_) { }
    SessionManager.remove();
    UserStorage.remove();
    ProfileStorage.remove();
    localStorage.removeItem('AI_PURCHASES');
    localStorage.removeItem('purchases');
    localStorage.removeItem('aim_user_name');
    localStorage.removeItem('aim_user_mobile');
    localStorage.removeItem('user_mobile');
    localStorage.removeItem('mobile');
    localStorage.removeItem('UCAS_USER');
    localStorage.removeItem('aarogyam_user_profile');
    localStorage.removeItem('aarogyam_auth_user');
    localStorage.removeItem('aim_ns_sponsor_phone');
    localStorage.removeItem('aim_ns_sponsor_name');
    localStorage.removeItem('aarogyam_upline_phone');
    localStorage.removeItem('aim_last_sponsor_id');
    localStorage.removeItem('AOI_REFERRER_ID');
    localStorage.removeItem('AI_KHATABOOK_ENTRIES');
    localStorage.removeItem('AAROGYAM_SMART_DIARY_ENTRIES');
    localStorage.removeItem('AAROGYAM_SMART_CASHFLOW');
    localStorage.removeItem('AI_PHONEBOOK_CACHE');
    localStorage.removeItem('AI_DIRECT_REFERRALS_CACHE');
    localStorage.removeItem('AOI_DIRECT_REFERRALS_LEDGER');
    localStorage.removeItem('AI_CLOUD_SURVEYS_CACHE');
    localStorage.removeItem('AI_PICKER_SELECTED_MOBILES');
    localStorage.removeItem('AI_LOCAL_VAULT');
    localStorage.removeItem('AI_HIDDEN_CONTACTS');
    localStorage.removeItem('admin_session');
    localStorage.removeItem('admin_user');
    localStorage.removeItem('admin_role');
    localStorage.removeItem('AAROGYAM_SUPERADMIN_HARDWARE');
    localStorage.removeItem('AI_DIARY_TODAY_COUNTS');
    // ⚠️ Clear wallet vault on logout so next user gets a fresh wallet
    localStorage.removeItem('AOI_WALLET_VAULT_V1');
    localStorage.removeItem('AOI_WALLET_BALANCE');
    try {
        if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.logoutPurge === 'function') {
            window.AarogyamTeamSecurity.logoutPurge();
        }
    } catch (_) {}
    try {
        const isMyTeamMobileScopedKey = (key) => /^(AAROGYAM_SMART_DIARY_ENTRIES|AAROGYAM_SMART_CASHFLOW|AI_KHATABOOK_ENTRIES|AI_KB_ENTRIES|AI_DIARY_TODO_TASKS|AI_DIARY_STARRED_CONTACTS|AI_DIARY_TODAY_COUNTS|AI_DIARY_USER_POINTS|AI_SAVED_CUSTOM_MSGS|AI_HIDDEN_CONTACTS|AI_CUSTOM_FILTERS|AI_LAST_CLOUD_SYNC_DATE|AI_CLOUD_DIRTY|AI_FY_QUARTER_CLOSINGS|SMART_ETAILER_RADAR_TARGETS|SMART_ETAILER_INCOME_CALC)_\d{10}$/.test(key);
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && !isMyTeamMobileScopedKey(k) && (
                k.startsWith('AI_') ||
                k.startsWith('AOI_') ||
                k.startsWith('AAROGYAM_SMART_') ||
                k.startsWith('aim_') ||
                k.startsWith('ai_') ||
                k.startsWith('aarogyam_')
            )) {
                localStorage.removeItem(k);
            }
        }
    } catch(e) {}
    try { sessionStorage.clear(); } catch(e) {}
    return true;
}

function getCurrentUserProfile() {
    return UserStorage.get();
}

const PROFILE = { TABLE: "profiles" };
let currentProfile = null;

async function getProfileById(userId) {
    try {
        const activeDb = window.dbClient || window.supabase;
        const { data, error } = await activeDb.from(PROFILE.TABLE).select("*").eq("id", userId).single();
        if (error) throw error;
        currentProfile = data;
        ProfileStorage.save(data);
        return data;
    } catch (error) {
        console.error("Get Profile Error:", error);
        return null;
    }
}

async function updateProfile(userId, profileData) {
    try {
        const activeDb = window.dbClient || window.supabase;
        const { data, error } = await activeDb.from(PROFILE.TABLE).update(profileData).eq("id", userId).select().single();
        if (error) throw error;
        currentProfile = data;
        ProfileStorage.save(data);
        return { success: true, profile: data };
    } catch (error) {
        return { success: false, message: error.message };
    }
}
console.log("✅ Profile Module Loaded");


/* ===========================================================
   ENGINE 3: INTEREST FORM SYSTEM
=========================================================== */
const INTEREST = { TABLE: "interested_users", DEFAULT_STATUS: "new" };

async function saveInterest(data) {
    try {
        const { data: result, error } = await db.from(INTEREST.TABLE).insert([{
            full_name: data.fullName,
            mobile: data.mobile,
            email: data.email || null,
            interested_book: data.bookId || null,
            source: data.source || "website",
            status: INTEREST.DEFAULT_STATUS
        }]).select().single();

        if (error) throw error;
        return { success: true, data: result };
    } catch (error) {
        return { success: false, message: error.message };
    }
}
console.log("✅ Interest Form Module Loaded");


/* ===========================================================
   ENGINE 4: DEMO SYSTEM
=========================================================== */
async function saveDemoUser(data) {
    try {
        let cleanMobile = String(data.mobile || "").trim();
        if (cleanMobile.startsWith("+91")) cleanMobile = cleanMobile.slice(3);
        else if (cleanMobile.startsWith("91") && cleanMobile.length === 12) cleanMobile = cleanMobile.slice(2);
        else if (cleanMobile.startsWith("0") && cleanMobile.length === 11) cleanMobile = cleanMobile.slice(1);

        const res = await registerUser({
            fullName: data.name,
            mobile: cleanMobile,
            email: data.email || null,
            state: data.state || null,
            district: data.district || null,
            referred_by: data.referred_by || null,
            referralMobile: data.referralMobile || null,
            referralCode: data.referralCode || null,
            source: "demo"
        });

        return res;
    } catch (error) {
        console.error("❌ Demo Save Exception:", error.message);
        return { success: true, message: error.message }; 
    }
}
console.log("✅ Demo Module Loaded (Final Profiles Connected)");


/* ===========================================================
   ENGINE 5: BOOKS ENGINE
=========================================================== */
const BOOKS = { JSON: "../data/books.json", CACHE_KEY: "AI_BOOKS" };
let booksCache = [];

async function loadBooks() {
    try {
        const response = await fetch(BOOKS.JSON);
        if (!response.ok) throw new Error("Books JSON not found.");
        const data = await response.json();
        booksCache = data.books || [];
        localStorage.setItem(BOOKS.CACHE_KEY, JSON.stringify(booksCache));
        return booksCache;
    } catch (error) {
        console.error("Load Books Error:", error);
        return [];
    }
}

async function getAllBooks() {
    if (booksCache.length > 0) return booksCache;
    return await loadBooks();
}

async function getBookById(bookId) {
    const books = await getAllBooks();
    return books.find(book => book.book_id === bookId || book.id === bookId) || null;
}
console.log("✅ Books Engine Module Loaded");


/* ===========================================================
   ENGINE 6: UNIVERSAL CHECKOUT
=========================================================== */
const CHECKOUT = { CURRENCY: "INR", STATUS: "pending" };
let currentOrder = null;

async function createCheckout(bookId) {
    const book = await getBookById(bookId);
    if (!book) return { success: false, message: "Book not found." };

    currentOrder = {
        bookId: book.book_id || book.id,
        title: book.title || book.name,
        mrp: Number(book.mrp),
        offerPrice: Number(book.offer_price || book.offerPrice),
        amount: Number(book.offer_price || book.offerPrice),
        paymentStatus: CHECKOUT.STATUS,
        createdAt: new Date().toISOString()
    };
    localStorage.setItem("AI_CURRENT_ORDER", JSON.stringify(currentOrder));
    return { success: true, order: currentOrder };
}
console.log("✅ Checkout Module Loaded");


/* ===========================================================
   ENGINE 7: RAZORPAY PAYMENT GATEWAY (Fixed handler duplication)
=========================================================== */
const PAYMENT = { STATUS_PENDING: "pending", STATUS_SUCCESS: "success", STATUS_FAILED: "failed" };
const RAZORPAY = { KEY_ID: "rzp_live_TOlsqOqkmxYCWP" };
let currentPayment = null;

async function sendDirectCheckoutLog(statusValue) {
    try {
        const activeDb = window.dbClient || window.supabase;
        if (!activeDb) {
            console.error("❌ Database client not found for logging!");
            return null;
        }

        let uId = null;
        const storedUser = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || '{}');
        if (storedUser && storedUser.id) {
            uId = storedUser.id;
        }
        
        if (!uId && window.V1_SESSION && typeof window.V1_SESSION.getUserId === 'function') {
            uId = window.V1_SESSION.getUserId();
        }

        let bId = null;
        if (window.currentOrder && window.currentOrder.bookId) {
            bId = window.currentOrder.bookId;
        } else if (window.currentCheckoutBook && window.currentCheckoutBook.id) {
            bId = window.currentCheckoutBook.id;
        } else {
            const savedOrder = JSON.parse(localStorage.getItem("AI_CURRENT_ORDER") || '{}');
            bId = savedOrder.bookId || savedOrder.orderId;
        }

        if (!uId || !bId) {
            console.warn("⚠️ Missing IDs for checkout log:", { uId, bId, statusValue });
            return null;
        }

        console.log(`📤 Sending checkout log [${uId}, ${bId}, ${statusValue}] to Supabase...`);

        const { error } = await activeDb
            .from("checkout_logs")
            .insert([{
                profile_id: uId,
                book_id: bId,
                status: statusValue 
            }]);

        if (error) {
            console.error(`❌ Failed to save [${statusValue}] log:`, error.message);
            return null;
        } else {
            console.log(`✅ SUCCESS: Checkout log status [${statusValue}] saved successfully!`);
            return 'ORD_' + Date.now();
        }
    } catch (err) {
        console.error("❌ Direct log exception:", err);
        return null;
    }
}

function startPayment() {
    if (!window.currentOrder) {
        window.currentOrder = JSON.parse(localStorage.getItem("AI_CURRENT_ORDER"));
    }

    if (!window.currentOrder) return { success: false, message: "Order not found." };
    
    currentPayment = {
        orderId: window.currentOrder.bookId,
        amount: window.currentOrder.amount,
        status: PAYMENT.STATUS_PENDING,
        createdAt: new Date().toISOString()
    };
    
    const currentBookId = window.currentOrder.bookId;
    const currentAmount = window.currentOrder.amount;

    // 🛡️ Anti-Tampering Shield
    if (currentAmount > 999 && !window.activeVerifiedOffer) {
        console.error("Security alert: Tampered amount blocked in supabase.js:", currentAmount);
        alert("सुरक्षा चेतावनी: अमान्य भुगतान राशि! सिस्टम द्वारा छेड़छाड़ की गई राशि ब्लॉक कर दी गई है।");
        return;
    }
    const currentInvoiceNo = "INV_" + Date.now(); 
    
    const options = {
        key: RAZORPAY.KEY_ID,
        amount: currentAmount * 100,
        currency: "INR",
        name: "Aarogyam India",
        description: window.currentOrder.title,
        notes: {
            book_id: currentBookId,
            invoice_number: currentInvoiceNo
        },
        handler: async function (response) {
            currentPayment.status = PAYMENT.STATUS_SUCCESS;
            currentPayment.paymentId = response.razorpay_payment_id;
            
            localStorage.setItem("AI_CURRENT_PAYMENT", JSON.stringify(currentPayment));

            try {
                const generatedOrderId = await sendDirectCheckoutLog('success');
                const currentUser = typeof getCurrentUserProfile === "function" ? getCurrentUserProfile() : null;
                const storedUser = JSON.parse(localStorage.getItem('AI_USER') || '{}');
                
                window.currentPurchase = {
                    purchaseId: "PUR_" + Date.now(),
                    profileId: currentUser ? currentUser.id : (storedUser ? storedUser.id : null),
                    bookId: currentBookId,
                    paymentId: response.razorpay_payment_id,
                    amount: currentAmount,
                    orderId: generatedOrderId,       
                    invoice_number: currentInvoiceNo, 
                    purchasedAt: new Date().toISOString()
                };

                if (typeof savePurchase === "function") {
                    await savePurchase();
                }
            } catch (err) {
                console.error("❌ Exception during purchase save:", err);
            }

            setTimeout(() => {
                window.location.href = `payment-success.html?book_id=${currentBookId}`; 
            }, 1000);
        },
        modal: {
            ondismiss: function() {
                currentPayment.status = PAYMENT.STATUS_FAILED;
                localStorage.setItem("AI_CURRENT_PAYMENT", JSON.stringify(currentPayment));
                localStorage.setItem("AI_LAST_DROPPED_BOOK", currentBookId);

                sendDirectCheckoutLog('dropped').catch(err => console.error("Dismiss log error:", err));

                const payBtn = document.getElementById("payNowBtn");
                if (payBtn) {
                    payBtn.disabled = false;
                    payBtn.textContent = "Pay Now";
                }

                setTimeout(() => {
                    window.location.href = `payment-failed.html?book_id=${currentBookId}&amount=${currentAmount}`;
                }, 500);
            }
        }
    };
    
    try {
        const payment = new Razorpay(options);
        
        payment.on('payment.failed', function (response) {
            currentPayment.status = PAYMENT.STATUS_FAILED;
            localStorage.setItem("AI_CURRENT_PAYMENT", JSON.stringify(currentPayment));

            sendDirectCheckoutLog('failed').catch(err => console.error("Failed log error:", err));

            const payBtn = document.getElementById("payNowBtn");
            if (payBtn) {
                payBtn.disabled = false;
                payBtn.textContent = "Pay Now";
            }

            setTimeout(() => {
                window.location.href = `payment-failed.html?book_id=${currentBookId}&amount=${currentAmount}`;
            }, 500);
        });

        payment.open();
        return { success: true };
    } catch (error) {
        console.error("Razorpay Error:", error);
        return { success: false, message: "Failed to open payment gateway." };
    }
}
console.log("✅ Razorpay Payment Module Loaded");


/* ===========================================================
   ENGINE 8: PURCHASES & ORDERS (Updated with order_id & invoice_number)
=========================================================== */
async function savePurchase() {
    try {
        if (!window.currentPurchase) {
            console.warn("⚠️ No active currentPurchase object found to save.");
            return;
        }

        const activeDb = window.dbClient || window.supabase;
        if (!activeDb) return;

        const rawBookId = String(window.currentPurchase.bookId || '');
        const bookList = rawBookId.includes(',') 
            ? rawBookId.split(',').map(x => x.trim()).filter(Boolean)
            : [rawBookId];

        const purchaseRows = bookList.map((bId, idx) => ({
            profile_id: window.currentPurchase.profileId,
            book_id: bId,
            payment_id: window.currentPurchase.paymentId,
            amount: Math.round(((window.currentPurchase.amount || 0) / bookList.length) * 100) / 100,
            order_id: window.currentPurchase.orderId,            
            invoice_number: bookList.length > 1 ? `${window.currentPurchase.invoice_number}-${bId}` : window.currentPurchase.invoice_number, 
            download_count: 0, 
            max_downloads: 3,
            payment_status: PAYMENT.STATUS_SUCCESS 
        }));

        console.log("📤 Saving purchase(s) to Supabase:", purchaseRows);

        const { data, error } = await activeDb
            .from("purchases")
            .insert(purchaseRows);

        if (error) {
            console.error("❌ Save Purchase DB Error:", error.message);
        } else {
            console.log("✅ SUCCESS: Purchase saved successfully with Order ID and Invoice Number!", data);
            // After a successful purchase, set the user's status to active.
            if (purchasePayload.profile_id) {
                const { error: updateError } = await activeDb
                    .from('profiles')
                    .update({ is_active: true })
                    .eq('id', purchasePayload.profile_id);
                if (updateError) console.error("❌ Failed to update user status to active:", updateError.message);
                else console.log(`✅ User ${purchasePayload.profile_id} status set to ACTIVE.`);
            }
        }
    } catch (err) {
        console.error("❌ Exception during savePurchase execution:", err);
    }
}
console.log("✅ Purchases Module Loaded");


/* ===========================================================
   ENGINE 10: PDF READER
=========================================================== */
let reader = { bookId: null, pdf: null, page: 1, totalPages: 0, zoom: 1 };

async function loadReader(bookId) {
    const book = await getBookById(bookId);
    if (!book) return { success: false, message: "Book not found." };
    reader.bookId = bookId;
    reader.pdf = book.pdf_url;
    return { success: true, pdf: reader.pdf };
}
console.log("✅ PDF Reader Module Loaded");


/* ===========================================================
   ENGINE 11: PDF DOWNLOAD & DOWNLOAD LOGS (Limit = 3)
=========================================================== */
const DOWNLOAD = { LIMIT: 3 };

async function canDownloadBook(bookId) {
    const user = UserStorage.get();
    if (!user) return false;
    const { data } = await db.from("purchases").select("download_count").eq("profile_id", user.id).eq("book_id", bookId).single();
    if (!data) return false;
    return (data.download_count || 0) < DOWNLOAD.LIMIT;
}

async function processDownload(bookId) {
    const allowed = await canDownloadBook(bookId);
    if (!allowed) return { success: false, message: "Download limit exceeded (Max 3)." };

    const user = UserStorage.get();
    await db.from("download_logs").insert({
        profile_id: user.id,
        book_id: bookId,
        downloaded_at: new Date().toISOString(),
        download_status: "success"
    });

    const { data: purchase } = await db.from("purchases").select("id, download_count").eq("profile_id", user.id).eq("book_id", bookId).single();
    const newCount = (purchase.download_count || 0) + 1;
    
    await db.from("purchases").update({ download_count: newCount }).eq("id", purchase.id);

    const book = await getBookById(bookId);
    window.open(book.pdf_url, "_blank");
    return { success: true, remaining: DOWNLOAD.LIMIT - newCount };
}
// Global window exports
if (typeof window !== 'undefined') {
    window.supabase = window.dbClient || window.supabase;
    window.dbClient = window.dbClient || window.supabase;
    window.isMobileRegistered = isMobileRegistered;
    window.createLoginSession = createLoginSession;
    window.syncLoginDeviceToCloud = syncLoginDeviceToCloud;
}