/* ==========================================================================
   AAROGYAM INDIA - USER PERSONAL NOTIFICATION SYSTEM (CLIENT-SIDE ENGINE)
   ========================================================================== */

(function () {
    'use strict';

    // 🔔 User Notification Store & Config
    window.USER_NOTIFICATIONS = {
        items: [],
        currentFilter: 'all',
        audioCtx: null,

        // 0. Strict Landing Page / Conversion Funnel Detector
        isLandingPage: function () {
            try {
                const path = (window.location.pathname || '').toLowerCase();
                const search = (window.location.search || '').toLowerCase();

                // Explicit exception: Reader and Download pages MUST show notifications!
                if (path.includes('reader') || path.includes('download')) {
                    return false;
                }

                // Admin dashboard / portals
                if (path.includes('/admin') || path.endsWith('admin.html')) return true;

                // Strict single-product book marketing landing pages and checkout funnels
                const landingSubstrings = [
                    'landing',
                    'bundle',
                    'checkout',
                    'payment-',
                    'demo-',
                    'sample-ai-book',
                    'kharif-master-guide',
                    'kheti-dr',
                    'fasal-ka-doctor',
                    'digital-training',
                    'training.html'
                ];

                for (const sub of landingSubstrings) {
                    if (path.includes(sub)) return true;
                }

                // Query string indicators
                if (search.includes('landing')) {
                    return true;
                }

                // Title or og:title with Landing Page
                if (document.title && /landing\s*page/i.test(document.title)) return true;
                const ogTitle = document.querySelector('meta[property="og:title"]');
                if (ogTitle && /landing\s*page/i.test(ogTitle.getAttribute('content') || '')) return true;

                // DOM markers (excluding reader & download)
                if (
                    document.querySelector('.book-landing-body, .landing-hero, .landing-wrapper, .checkout-container, [data-page-type="landing"]') ||
                    document.body.classList.contains('book-landing-page') ||
                    document.body.getAttribute('data-page-type') === 'landing'
                ) {
                    return true;
                }
            } catch (e) { }
            return false;
        },

        // 0.1 Universal Smart Header Bell Icon Injector (Non-landing pages only)
        ensureBellIcon: function () {
            if (this.isLandingPage()) {
                document.querySelectorAll('.user-notif-bell-btn').forEach(b => b.remove());
                return;
            }

            let bellBtn = document.querySelector('.user-notif-bell-btn');
            if (!bellBtn) {
                const headerActions = document.querySelector('.header-actions') ||
                    document.querySelector('.reader-header .header-right') ||
                    document.querySelector('.vip-header .header-inner') ||
                    document.querySelector('.header-inner') ||
                    document.querySelector('.header .nav-actions') ||
                    document.querySelector('.nav-actions') ||
                    document.querySelector('.header-right') ||
                    document.querySelector('header .actions');

                if (headerActions) {
                    bellBtn = document.createElement('button');
                    bellBtn.type = 'button';
                    bellBtn.className = 'user-notif-bell-btn';
                    bellBtn.id = 'headerUserNotifBellBtn';
                    bellBtn.title = 'मेरी सूचनाएं (Notifications)';
                    bellBtn.setAttribute('aria-label', 'मेरी सूचनाएं (Notifications)');
                    bellBtn.innerHTML = `
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;display:block;">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                            <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                        </svg>
                        <span class="user-notif-badge" style="display:none;">0</span>
                    `;

                    // Smart placement: Right before Cart link, Library button, theme switcher, or Menu button
                    const cartLink = headerActions.querySelector('a[href*="cart"], .cart-btn, .cart-button, #cart-btn, .header-cart-icon');
                    const libraryLink = headerActions.querySelector('.vip-header-library-btn, a[href*="my-library"]');
                    const themeBtn = headerActions.querySelector('#themeToggleBtn, #btn_theme_toggle');
                    const userBadge = headerActions.querySelector('#header-unified-user-badge, .header-user-status-pill');
                    const menuBtn = headerActions.querySelector('.menu-button, .menu-btn, .hamburger, #menu-btn');

                    if (cartLink) {
                        headerActions.insertBefore(bellBtn, cartLink);
                    } else if (libraryLink) {
                        headerActions.insertBefore(bellBtn, libraryLink);
                    } else if (themeBtn) {
                        headerActions.insertBefore(bellBtn, themeBtn);
                    } else if (userBadge) {
                        headerActions.insertBefore(bellBtn, userBadge);
                    } else if (menuBtn) {
                        headerActions.insertBefore(bellBtn, menuBtn);
                    } else {
                        headerActions.appendChild(bellBtn);
                    }
                }
            }

            if (bellBtn && !bellBtn.dataset.bound) {
                bellBtn.dataset.bound = 'true';
                bellBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.togglePanel();
                });
            }

            this.updateBadgeCount();
        },

        // 1. Initialize Engine on DOM Ready
        init: async function () {
            // 🚀 Universal Wallet Reward Engine & 3D Floating Promotion Gateway MUST ALWAYS RUN!
            if (!window.AarogyamWallet && !document.getElementById('aoi-wallet-reward-engine-script')) {
                const walletScript = document.createElement('script');
                walletScript.id = 'aoi-wallet-reward-engine-script';
                walletScript.src = '/js/wallet-reward-engine.js?v=20261107_v4_fifo';
                walletScript.defer = true;
                document.head.appendChild(walletScript);
            }
            if (!window.AarogyamPromotionGateway && !document.getElementById('agy-promo-gateway-script')) {
                const promoScript = document.createElement('script');
                promoScript.id = 'agy-promo-gateway-script';
                promoScript.src = '/js/aarogyam-promotion-gateway.js?v=20261108_v21_pure_share_once';
                promoScript.defer = true;
                document.head.appendChild(promoScript);
            }

            // Strict Landing Page Filter: Zero overhead and zero icons on landing pages
            if (this.isLandingPage()) {
                document.querySelectorAll('.user-notif-bell-btn').forEach(b => b.remove());
                return;
            }

            // Ensure no intrusive broadcast popup overlay is displayed
            const existingPopup = document.getElementById('ai-broadcast-popup-overlay');
            if (existingPopup) existingPopup.remove();

            this.ensureBellIcon();
            this.ensureDomElements();
            await this.loadUserNotifications();
            this.bindEvents();
            if (typeof this.setupPeriodicCheck === 'function') {
                this.setupPeriodicCheck();
            }
            this.initWebPushPrompt();
            this.renderFestivalBanner();
        },

        // 2. Resolve Current User
        getUser: function () {
            try {
                const u = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('UCAS_USER') || localStorage.getItem('AI_PROFILE') || '{}');
                if (u && (u.id || u.mobile)) return u;
            } catch (e) { }

            return {
                id: localStorage.getItem('user_id') || localStorage.getItem('profile_id') || null,
                mobile: localStorage.getItem('user_mobile') || localStorage.getItem('aim_user_mobile') || null,
                share_id: localStorage.getItem('user_share_id') || localStorage.getItem('user_referral_code') || 'AI000004',
                full_name: localStorage.getItem('user_name') || 'प्रिय पाठक'
            };
        },

        // 3. Audio Chime Synthesizer (Pure Web Audio API - Zero External Dependencies)
        playBellSound: function () {
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext) return;

                if (!this.audioCtx) this.audioCtx = new AudioContext();
                if (this.audioCtx.state === 'suspended') {
                    this.audioCtx.resume();
                }

                const now = this.audioCtx.currentTime;
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();

                osc.type = 'sine';
                // Pleasant Bell Chime (C6 -> G5 harmonic)
                osc.frequency.setValueAtTime(1046.50, now);
                osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.18);

                gain.gain.setValueAtTime(0.28, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

                osc.connect(gain);
                gain.connect(this.audioCtx.destination);

                osc.start(now);
                osc.stop(now + 0.6);
            } catch (err) {
                console.warn("Notification audio notice:", err);
            }
        },

        getDb: function () {
            if (window.dbClient && typeof window.dbClient.from === 'function') return window.dbClient;
            if (typeof db !== 'undefined' && db && typeof db.from === 'function') return db;
            if (window.supabase && typeof window.supabase.from === 'function') return window.supabase;
            if (window.supabaseClient && typeof window.supabaseClient.from === 'function') return window.supabaseClient;
            if (window.supabase && typeof window.supabase.createClient === 'function') {
                window.dbClient = window.supabase.createClient(
                    'https://qjhjrzsnrtahmhswxyvb.supabase.co',
                    'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU'
                );
                return window.dbClient;
            }
            return null;
        },

        _cache: null,
        _cacheTime: 0,

        // 4. Load User's Personal Real-time & Stored Notifications
        loadUserNotifications: async function (forceRefresh = false) {
            const user = this.getUser();
            const userKey = user.id || user.mobile || 'guest';
            const cacheKey = `AI_NOTIFS_CACHE_${userKey}`;
            const lastFetchDateKey = `AI_NOTIFS_LAST_FETCH_DATE_${userKey}`;
            const processedDispatchKey = `AI_NOTIFS_PROCESSED_DISPATCH_${userKey}`;

            const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
            const lastFetchDate = localStorage.getItem(lastFetchDateKey) || '';
            const lastAdminDispatch = parseInt(localStorage.getItem('AAROGYAM_NOTIF_DISPATCH_TIME') || '0', 10);
            const processedDispatch = parseInt(localStorage.getItem(processedDispatchKey) || '0', 10);

            const hasNewAdminDispatch = (lastAdminDispatch > 0 && lastAdminDispatch > processedDispatch);
            const isAlreadyFetchedToday = (lastFetchDate === todayStr);

            // ✅ SUPER STRICT EGRESS SHIELD:
            // "subah ek bar ho fir nahi data fetch ho, jab tak admin panel se naya notification n bheju"
            // If already fetched once today AND no new notification dispatched from admin panel:
            // READ 100% FROM LOCAL CACHE! ZERO DATABASE EGRESS!
            if (!forceRefresh && !hasNewAdminDispatch && isAlreadyFetchedToday) {
                try {
                    const cachedRaw = localStorage.getItem(cacheKey);
                    if (cachedRaw) {
                        const cachedItems = JSON.parse(cachedRaw);
                        if (Array.isArray(cachedItems) && cachedItems.length > 0) {
                            this.items = cachedItems;
                            this._cache = cachedItems;
                            this._cacheTime = Date.now();
                            await this.syncPushedToasts();
                            this.updateBadgeCount();
                            this.renderList();
                            return; // 🛡️ 100% ZERO EGRESS
                        }
                    }
                } catch (e) { }
            }

            const readStore = JSON.parse(localStorage.getItem(`AI_NOTIFS_READ_${userKey}`) || '[]');
            const list = [];

            // ✅ EGRESS FIX: Skip ALL Supabase queries for guests (no login = 0 DB egress)
            const isLoggedIn = Boolean(user.id || user.mobile);
            const db = isLoggedIn ? this.getDb() : null;
            const cleanUserMob = user.mobile ? String(user.mobile).replace(/\D/g, '').slice(-10) : '';
            const rawShareId = String(user.share_id || localStorage.getItem('user_share_id') || '').trim().toUpperCase();
            const shareId = (rawShareId && !(rawShareId === 'AI000004' && cleanUserMob && cleanUserMob !== '7974422572')) ? rawShareId : '';

            // --- A. Real Referral Signups from Supabase ---
            const isUuid = (val) => Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val).trim()));
            const targetUuid = (user.id && isUuid(user.id)) ? user.id : null;
            const targetMobile = cleanUserMob || null;
            const targetShareId = shareId || null;

            if (db && typeof db.from === 'function' && (targetUuid || targetMobile || targetShareId)) {
                try {
                    let query = db.from('profiles').select('id, full_name, mobile, created_at').order('created_at', { ascending: false }).limit(15);
                    
                    if (targetUuid && targetShareId && targetMobile) {
                        query = query.or(`referred_by.eq.${targetUuid},referral_code.eq.${targetShareId},referral_mobile.eq.${targetMobile}`);
                    } else if (targetUuid && targetShareId) {
                        query = query.or(`referred_by.eq.${targetUuid},referral_code.eq.${targetShareId}`);
                    } else if (targetUuid) {
                        query = query.eq('referred_by', targetUuid);
                    } else if (targetShareId) {
                        query = query.eq('referral_code', targetShareId);
                    } else if (targetMobile) {
                        query = query.eq('referral_mobile', targetMobile);
                    }

                    const { data: directRefs } = await query;
                    if (Array.isArray(directRefs) && directRefs.length > 0) {
                        directRefs.forEach(ref => {
                            const dateStr = ref.created_at || new Date().toISOString();
                            list.push({
                                id: `ref_${ref.id}`,
                                category: 'sales',
                                icon: '👥',
                                iconClass: 'user-notif-icon-lead',
                                title: `🎉 नया रेफरल जुड़ा: ${ref.full_name || 'नया सदस्य'}`,
                                desc: `मोबाइल: ${ref.mobile ? ref.mobile.slice(0, 6) + 'XXXX' : '---'} आपके रेफरल लिंक से सफलतापूर्वक रजिस्टर हुआ।`,
                                timestamp: dateStr,
                                isRead: readStore.includes(`ref_${ref.id}`)
                            });
                        });
                        try {
                            localStorage.setItem(`AI_CACHED_REFS_${userKey}`, JSON.stringify(directRefs));
                        } catch (e) { }
                    } else {
                        try {
                            const cached = JSON.parse(localStorage.getItem(`AI_CACHED_REFS_${userKey}`) || '[]');
                            if (Array.isArray(cached) && cached.length > 0) {
                                cached.forEach(ref => {
                                    list.push({
                                        id: `ref_${ref.id}`,
                                        category: 'sales',
                                        icon: '👥',
                                        iconClass: 'user-notif-icon-lead',
                                        title: `🎉 नया रेफरल जुड़ा: ${ref.full_name || 'नया सदस्य'}`,
                                        desc: `मोबाइल: ${ref.mobile ? ref.mobile.slice(0, 6) + 'XXXX' : '---'} आपके रेफरल लिंक से सफलतापूर्वक रजिस्टर हुआ।`,
                                        timestamp: ref.created_at || new Date().toISOString(),
                                        isRead: readStore.includes(`ref_${ref.id}`)
                                    });
                                });
                            }
                        } catch (e) { }
                    }
                } catch (e) {
                    console.warn("Referral notif note:", e);
                }
            }

            // --- B. Real Survey & Free Lead Form Inquiries from Supabase ---
            if (db && typeof db.from === 'function' && (targetMobile || targetShareId)) {
                try {
                    const conds = [];
                    if (targetMobile) conds.push(`category_answers->>distributor_mobile.eq.${targetMobile}`);
                    if (targetShareId) conds.push(`category_answers->>referred_by.eq.${targetShareId}`);
                    const { data: userSurveys } = await db
                        .from('surveys')
                        .select('id, name, mobile, district, occupation, category_answers, created_at, updated_at')
                        .or(conds.join(','))
                        .order('updated_at', { ascending: false })
                        .limit(12);

                    if (Array.isArray(userSurveys)) {
                        userSurveys.forEach(surv => {
                            const ans = (surv.category_answers && typeof surv.category_answers === 'object') ? surv.category_answers : {};
                            const isNewM = ans.is_new_member !== false;
                            const badge = isNewM ? '🆕 नया यूज़र' : '🔁 पहले से जुड़ा';
                            const qTxt = ans.filled_answer || ans.need || surv.occupation || 'सवाल पूछा';
                            const stamp = surv.updated_at || surv.created_at || new Date().toISOString();
                            const nId = `surv_${surv.id}_${stamp}`;
                            list.push({
                                id: nId,
                                category: 'leads',
                                icon: '🔔',
                                iconClass: 'user-notif-icon-survey',
                                title: `🔔 आपकी लिंक: ${surv.name || 'ग्राहक'} (${badge})`,
                                desc: `स्थान: ${surv.district || ans.district || 'क्षेत्र'} • सवाल: "${qTxt}"`,
                                timestamp: stamp,
                                isRead: readStore.includes(nId)
                            });
                        });
                    }
                } catch (e) {
                    console.warn("Survey notif note:", e);
                }
            }

            // --- C. Real Purchases / Order Status ---
            if (db && typeof db.from === 'function' && user.id) {
                try {
                    const { data: userPurchases } = await db
                        .from('purchases')
                        .select('id, book_id, amount, payment_status, purchase_date')
                        .eq('profile_id', user.id)
                        .order('purchase_date', { ascending: false })
                        .limit(5);

                    if (Array.isArray(userPurchases)) {
                        userPurchases.forEach(pur => {
                            list.push({
                                id: `pur_${pur.id}`,
                                category: 'sales',
                                icon: '💳',
                                iconClass: 'user-notif-icon-sale',
                                title: `✅ पेमेंट व ऑर्डर सफल: ₹${pur.amount || 99}`,
                                desc: `आपकी ई-बुक (${pur.book_id || 'Digital Book'}) का ऑर्डर कन्फर्म हो गया है। इनवॉइस उपलब्ध है।`,
                                timestamp: pur.purchase_date || new Date().toISOString(),
                                isRead: readStore.includes(`pur_${pur.id}`)
                            });
                        });
                    }
                } catch (e) {
                    console.warn("Purchase notif note:", e);
                }
            }

            // --- D. User Milestones (100% Profile & Subscription Alerts) ---
            if (user.id || user.mobile) {
                // Incomplete Profile Nudge
                const isProfile100 = user.full_name && user.mobile && user.email && user.gender && user.dob && (user.state || user.State) && (user.city || user.district) && user.address && user.occupation && user.interest && user.netsurf_id;
                if (!isProfile100) {
                    list.push({
                        id: 'milestone_profile_nudge',
                        category: 'announcements',
                        icon: '⚠️',
                        iconClass: 'user-notif-icon-alert',
                        title: '✨ 100% प्रोफाइल पूरा करें (NetSurf ID सहित)',
                        desc: 'रेफरल अर्निंग और सभी VIP टूल्स एक्टिव करने के लिए अपनी अधूरी प्रोफाइल अपडेट करें।',
                        timestamp: new Date().toISOString(),
                        isRead: readStore.includes('milestone_profile_nudge')
                    });
                }

                // Active 365-Day Subscription Alert
                if (user.is_active || user.is_subscriber) {
                    list.push({
                        id: 'milestone_vip_active',
                        category: 'announcements',
                        icon: '👑',
                        iconClass: 'user-notif-icon-sale',
                        title: '👑 Aarogyam VIP Annual Pass एक्टिव है',
                        desc: 'आपको 365 दिनों के लिए सभी ई-बुक्स और UCAS मार्केटिंग टूल्स का अनलिमिटेड एक्सेस प्राप्त है।',
                        timestamp: user.created_at || new Date().toISOString(),
                        isRead: readStore.includes('milestone_vip_active')
                    });
                }
            }

            // --- E. Dynamic Admin Broadcasts from Static JSON (Zero-Egress) & Storage ---
            try {
                let globalBroadcasts = [];
                try {
                    const localBc = JSON.parse(localStorage.getItem('AAROGYAM_GLOBAL_BROADCASTS') || '[]');
                    if (Array.isArray(localBc)) globalBroadcasts = localBc;
                } catch (e) { }

                // Fetch static Zero-Egress broadcast JSON from GitHub/CDN
                try {
                    const bcResp = await fetch('/data/broadcast-notifications.json?v=' + (Math.floor(Date.now() / 300000))); // 5-minute HTTP cache
                    if (bcResp.ok) {
                        const bcData = await bcResp.json();
                        const staticList = Array.isArray(bcData.broadcasts) ? bcData.broadcasts : (Array.isArray(bcData) ? bcData : []);
                        if (staticList.length > 0) {
                            const bcMap = new Map();
                            globalBroadcasts.forEach(b => { if (b && b.id) bcMap.set(b.id, b); });
                            staticList.forEach(b => { if (b && b.id && !bcMap.has(b.id)) bcMap.set(b.id, b); });
                            globalBroadcasts = Array.from(bcMap.values());
                        }
                    }
                } catch (netErr) { }

                if (Array.isArray(globalBroadcasts) && globalBroadcasts.length > 0) {
                    const today = new Date();
                    const isUserBday = Boolean(user.dob && (() => {
                        try {
                            const b = new Date(user.dob);
                            return b.getDate() === today.getDate() && b.getMonth() === today.getMonth();
                        } catch (e) { return false; }
                    })());

                    const hasPurchased = Boolean(
                        localStorage.getItem('AI_PURCHASES') ||
                        localStorage.getItem('purchases') ||
                        user.is_subscriber ||
                        user.totalPurchases > 0
                    );

                    globalBroadcasts.forEach(bc => {
                        // Suppress all webinar/zoom broadcast notifications website-wide
                        if (bc.category === 'webinar' || /zoom|वेबिनार/i.test(bc.title || '') || /zoom|webinar/i.test(bc.id || '')) {
                            return;
                        }

                        let isEligible = false;
                        if (!bc.target || bc.target === 'all') isEligible = true;
                        else if (bc.target === 'birthday' && isUserBday) isEligible = true;
                        else if (bc.target === 'active' && (user.is_active || user.is_subscriber)) isEligible = true;
                        else if (bc.target === 'inactive' && !(user.is_active || user.is_subscriber)) isEligible = true;
                        else if (bc.target === 'purchased' && hasPurchased) isEligible = true;
                        else if (Array.isArray(bc.target_user_ids) && (bc.target === 'selected' || bc.target_user_ids.length > 0)) {
                            if (bc.target_user_ids.includes(user.id) || bc.target_user_ids.includes(user.mobile) || bc.target_user_ids.includes(shareId)) {
                                isEligible = true;
                            }
                        }

                        if (bc.target_domain && bc.target_domain !== 'all' && window.AarogyamAiProfileBrain) {
                            const uDom = String(window.AarogyamAiProfileBrain.getDominantDomain() || '').toLowerCase();
                            if (uDom && uDom !== String(bc.target_domain).toLowerCase()) {
                                isEligible = false;
                            }
                        }
                        if (isEligible) {
                            const isRead = readStore.includes(bc.id);
                            const catIcons = {
                                birthday: '🎂',
                                offer: '🎉',
                                webinar: '🎥',
                                update: '🚀',
                                alert: '⚠️',
                                announcement: '📢'
                            };
                            const bcIcon = catIcons[bc.category] || (bc.title && bc.title.match(/[\u{1F300}-\u{1F9FF}]/u) ? bc.title.match(/[\u{1F300}-\u{1F9FF}]/u)[0] : '📢');

                            list.push({
                                id: bc.id || `BC_${Date.now()}`,
                                category: 'announcements',
                                isBroadcast: true,
                                icon: bcIcon,
                                iconClass: 'user-notif-icon-broadcast',
                                title: bc.title || 'आरोग्यम इंडिया संदेश',
                                desc: bc.body || bc.desc || '',
                                actionUrl: bc.action_url || null,
                                priority: bc.priority || 'normal',
                                timestamp: bc.created_at || new Date().toISOString(),
                                isRead: isRead
                            });

                            // Auto popup trigger disabled permanently to maintain clean user experience.
                            // Broadcast announcements remain safe and available in the notification center.
                        }
                    });
                }
            } catch (err) { }

            // --- F. Targeted Personal Notifications from Admin Marketing Hub ---
            try {
                const uKey = user.id || user.mobile;
                const personalNotifs = JSON.parse(localStorage.getItem(`AI_NOTIFS_PERSONAL_${uKey}`) || '[]');
                const targetedNotifs = JSON.parse(localStorage.getItem('AAROGYAM_TARGETED_NOTIFICATIONS') || '[]');

                const combinedTargeted = [...personalNotifs];
                targetedNotifs.forEach(tn => {
                    if (tn && (tn.userId === user.id || tn.mobile === user.mobile || tn.userMobile === user.mobile)) {
                        if (!combinedTargeted.some(x => x.id === tn.id)) {
                            combinedTargeted.push(tn);
                        }
                    }
                });

                combinedTargeted.forEach(tn => {
                    const notifId = tn.id || `target_${Date.now()}`;
                    list.push({
                        id: notifId,
                        category: 'announcements',
                        icon: '🎁',
                        iconClass: 'user-notif-icon-sale',
                        title: tn.title || '🎁 आपके लिए विशेष VIP ऑफ़र',
                        desc: tn.desc || 'सीमित समय का विशेष डिस्काउंट उपलब्ध है।',
                        timestamp: tn.timestamp || new Date().toISOString(),
                        actionUrl: tn.link || '/store.html',
                        isRead: readStore.includes(notifId)
                    });
                });
            } catch (tErr) { }

            // Sort by timestamp descending
            list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

            this.items = list;
            this._cache = list;
            this._cacheTime = Date.now();
            try {
                localStorage.setItem(cacheKey, JSON.stringify(list));
                localStorage.setItem(lastFetchDateKey, todayStr);
                localStorage.setItem(processedDispatchKey, String(lastAdminDispatch || Date.now()));
            } catch (e) { }
            await this.syncPushedToasts();
            this.updateBadgeCount();
            this.renderList();
        },

        // 4.1 Sync Active Pushed Toasts & Alerts into Bell Notification Panel (100% Zero Supabase Egress)
        syncPushedToasts: async function (force = false) {
            try {
                let shelvesCfg = null;
                const localShelves = localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG');
                if (localShelves && !force) {
                    try { shelvesCfg = JSON.parse(localShelves); } catch (e) { }
                }
                if (!shelvesCfg && window.aarogyamStoreShelvesConfig) {
                    shelvesCfg = window.aarogyamStoreShelvesConfig;
                }
                if (!shelvesCfg || force || !Array.isArray(shelvesCfg.active_mobile_push_queue)) {
                    try {
                        const res = await fetch('/data/store-shelves-config.json?v=' + (Math.floor(Date.now() / 60000)));
                        if (res.ok) {
                            shelvesCfg = await res.json();
                            try { localStorage.setItem('AAROGYAM_STORE_SHELVES_CONFIG', JSON.stringify(shelvesCfg)); } catch (e) { }
                        }
                    } catch (e) { }
                }

                const pushQueue = shelvesCfg?.wake_up_push_queue || shelvesCfg?.active_in_app_queue || shelvesCfg?.active_mobile_push_queue || [];
                const user = this.getUser();
                const userKey = user.id || user.mobile || 'guest';
                const readStore = JSON.parse(localStorage.getItem(`AI_NOTIFS_READ_${userKey}`) || '[]');

                // Load actually dispatched toasts log to avoid dumping all future queued toasts at once
                let dispatchedLog = [];
                try {
                    dispatchedLog = JSON.parse(localStorage.getItem('AAROGYAM_DISPATCHED_TOASTS_LOG') || '[]');
                } catch (e) { }

                // If dispatched log is empty, but pushQueue exists, only show the first active toast
                if ((!Array.isArray(dispatchedLog) || dispatchedLog.length === 0) && Array.isArray(pushQueue) && pushQueue.length > 0) {
                    const firstActive = pushQueue.find(t => t && t.enabled !== false) || pushQueue[0];
                    if (firstActive) {
                        dispatchedLog = [{
                            ...firstActive,
                            dispatchedAt: shelvesCfg.wake_up_push_config?.dispatched_at || shelvesCfg.mobile_push_config?.dispatched_at || Date.now()
                        }];
                    }
                }

                if (Array.isArray(dispatchedLog) && dispatchedLog.length > 0) {
                    const newPushItems = [];
                    dispatchedLog.forEach(toast => {
                        const notifId = `push_toast_${toast.id}`;
                        this.items = this.items.filter(n => n.id !== notifId);

                        const isRead = readStore.includes(notifId);
                        const isBookSale = toast.type === 'book_sell_toast' || (toast.badge && toast.badge.includes('खरीद'));
                        
                        let toastTs = new Date().toISOString();
                        if (toast.dispatchedAt) {
                            toastTs = new Date(toast.dispatchedAt).toISOString();
                        } else if (shelvesCfg?.wake_up_push_config?.dispatched_at || shelvesCfg?.mobile_push_config?.dispatched_at) {
                            toastTs = new Date(shelvesCfg.wake_up_push_config?.dispatched_at || shelvesCfg.mobile_push_config?.dispatched_at).toISOString();
                        }

                        const toastNotif = {
                            id: notifId,
                            category: isBookSale ? 'sales' : 'announcements',
                            isPushedToast: true,
                            icon: toast.badge?.includes('सखी') ? '🤖' : (isBookSale ? '🛒' : '🌾'),
                            iconClass: isBookSale ? 'user-notif-icon-sale' : 'user-notif-icon-announcement',
                            title: toast.title || 'आरोग्यम इंडिया 🌾',
                            desc: (toast.message || '') + (toast.curiosity_answer ? ` (💡 उत्तर: ${toast.curiosity_answer})` : ''),
                            image: toast.image,
                            actionUrl: toast.action_url || '/',
                            actionText: toast.action_text || '👉 विवरण देखें',
                            timestamp: toastTs,
                            isRead: isRead
                        };
                        newPushItems.push(toastNotif);
                    });
                    this.items = [...newPushItems, ...this.items];
                    // Strict Chronological Sort: Newest timestamp ALWAYS at top!
                    this.items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
                }

                try {
                    const latestPushedRaw = localStorage.getItem('AAROGYAM_LATEST_PUSHED_TOAST');
                    if (latestPushedRaw) {
                        const lt = JSON.parse(latestPushedRaw);
                        if (lt && lt.id) {
                            const notifId = `push_toast_${lt.id}`;
                            if (!this.items.some(n => n.id === notifId)) {
                                const isLtSale = lt.type === 'book_sell_toast' || (lt.badge && lt.badge.includes('खरीद'));
                                this.items.unshift({
                                    id: notifId,
                                    category: isLtSale ? 'sales' : 'announcements',
                                    isPushedToast: true,
                                    icon: lt.badge?.includes('सखी') ? '🤖' : (isLtSale ? '🛒' : '🌾'),
                                    iconClass: isLtSale ? 'user-notif-icon-sale' : 'user-notif-icon-announcement',
                                    title: lt.title || 'आरोग्यम इंडिया 🌾',
                                    desc: (lt.message || '') + (lt.curiosity_answer ? ` (💡 उत्तर: ${lt.curiosity_answer})` : ''),
                                    image: lt.image,
                                    actionUrl: lt.action_url || '/',
                                    actionText: lt.action_text || '👉 विवरण देखें',
                                    timestamp: new Date().toISOString(),
                                    isRead: readStore.includes(notifId)
                                });
                            }
                        }
                    }
                } catch (e) { }

                // Persist synced notifications to cache so they stay visible
                const cacheKey = `AI_NOTIFS_CACHE_${userKey}`;
                try {
                    localStorage.setItem(cacheKey, JSON.stringify(this.items));
                } catch (e) { }

                this.updateBadgeCount();
                this.renderList();
            } catch (err) { }
        },

        // 5. Ensure DOM Shell (Drawer Panel & Top Toast) Exists
        ensureDomElements: function () {
            if (!document.getElementById('userNotifOverlay')) {
                const overlay = document.createElement('div');
                overlay.id = 'userNotifOverlay';
                overlay.className = 'user-notif-overlay';
                overlay.innerHTML = `
                    <div class="user-notif-panel" id="userNotifPanel">
                        <div class="user-notif-header">
                            <div class="user-notif-title-wrap">
                                <span>🔔</span>
                                <h3 class="user-notif-title">मेरी सूचनाएं (Notifications)</h3>
                                <span class="user-notif-unread-pill" id="userNotifUnreadPill">0 नई</span>
                            </div>
                            <div class="user-notif-header-actions">
                                <button type="button" class="user-notif-btn-action" id="btnRefreshNotifs" onclick="window.USER_NOTIFICATIONS.loadUserNotifications(true)" title="ताज़ा करें">↻ रिफ्रेश</button>
                                <button type="button" class="user-notif-btn-action" id="btnMarkAllRead">✓ सभी पढ़ें</button>
                                <button type="button" class="user-notif-btn-close" id="btnCloseNotifPanel">&times;</button>
                            </div>
                        </div>

                        <div class="user-notif-tabs">
                            <button type="button" class="user-notif-tab active" data-filter="all">सभी (All)</button>
                            <button type="button" class="user-notif-tab" data-filter="sales">💰 सेल्स व अर्निंग्स</button>
                            <button type="button" class="user-notif-tab" data-filter="leads">📋 सर्वे व लीड्स</button>
                            <button type="button" class="user-notif-tab" data-filter="announcements">📢 घोषणाएं</button>
                        </div>

                        <ul class="user-notif-list" id="userNotifListContainer">
                            <li class="user-notif-empty">
                                <div class="user-notif-empty-icon">🔕</div>
                                <div class="user-notif-empty-text">कोई नई सूचना नहीं है</div>
                                <p class="user-notif-empty-sub">आपकी सभी व्यक्तिगत गतिविधियां यहाँ दिखाई देंगी।</p>
                            </li>
                        </ul>
                    </div>
                `;
                document.body.appendChild(overlay);
            }

            // Top Toast Container
            if (!document.getElementById('userNotifTopToast')) {
                const toast = document.createElement('div');
                toast.id = 'userNotifTopToast';
                toast.className = 'user-notif-top-toast';
                toast.innerHTML = `
                    <div class="user-notif-toast-icon" id="toastIcon">🔔</div>
                    <div class="user-notif-toast-body">
                        <div class="user-notif-toast-title" id="toastTitle">नया अलर्ट</div>
                        <div class="user-notif-toast-desc" id="toastDesc">विवरण...</div>
                    </div>
                    <button type="button" class="user-notif-toast-close" onclick="window.USER_NOTIFICATIONS.hideTopToast()">&times;</button>
                `;
                document.body.appendChild(toast);
            }
        },

        // 6. Update Badge Counters Across Header Bell & Aarogyam Messages Navigation
        updateBadgeCount: function () {
            const unreadCount = this.items.filter(n => !n.isRead).length;
            const unreadBroadcasts = this.items.filter(n => (n.isBroadcast || String(n.id).startsWith('BC_') || String(n.id).startsWith('system_')) && !n.isRead).length;

            // Update Bell Badges
            const badgeEls = document.querySelectorAll('.user-notif-badge, #nav-user-notif-badge, #mobile-notif-badge, #pwa-bottom-notif-badge, #profile-notif-badge, .drawer-notif-badge');
            const pill = document.getElementById('userNotifUnreadPill');

            badgeEls.forEach(b => {
                if (unreadCount > 0) {
                    b.textContent = unreadCount > 99 ? '99+' : unreadCount;
                    b.style.display = 'inline-flex';
                    b.style.alignItems = 'center';
                    b.style.justifyContent = 'center';
                    b.style.background = '#EF4444';
                    b.style.color = '#FFFFFF';
                    b.style.fontSize = '0.68rem';
                    b.style.fontWeight = '900';
                    b.style.borderRadius = '50%';
                    b.style.minWidth = '18px';
                    b.style.height = '18px';
                    b.style.padding = '0 4px';
                } else {
                    b.style.display = 'none';
                }
            });

            if (pill) {
                pill.textContent = `${unreadCount} नई`;
                pill.style.display = unreadCount > 0 ? 'inline-block' : 'none';
            }

            // Update Dedicated "आरोग्यम संदेश" Navigation Badges (1, 2, 3...)
            const broadcastBadges = document.querySelectorAll('#ucas-broadcast-unread-badge, #library-broadcast-unread-badge, .aarogyam-broadcast-badge, .broadcast-unread-badge');
            broadcastBadges.forEach(bg => {
                if (unreadBroadcasts > 0) {
                    bg.textContent = unreadBroadcasts > 99 ? '99+' : unreadBroadcasts;
                    bg.style.display = 'inline-flex';
                } else {
                    bg.style.display = 'none';
                }
            });
        },

        // 7. Render Items in Drawer List (Strict Newest-First Chronological Order)
        renderList: function () {
            const container = document.getElementById('userNotifListContainer');
            if (!container) return;

            let filtered = [...this.items];
            if (this.currentFilter !== 'all') {
                filtered = filtered.filter(n => n.category === this.currentFilter);
            }

            // 🛡️ STRICT REVERSE-CHRONOLOGICAL SORT: Newest notifications ALWAYS at the top!
            filtered.sort((a, b) => {
                const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
                const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
                return timeB - timeA;
            });

            if (filtered.length === 0) {
                container.innerHTML = `
                    <li class="user-notif-empty">
                        <div class="user-notif-empty-icon">🔕</div>
                        <div class="user-notif-empty-text">इस श्रेणी में कोई सूचना नहीं है</div>
                        <p class="user-notif-empty-sub">नई गतिविधियां होते ही यहाँ अपडेट होंगी।</p>
                    </li>
                `;
                return;
            }

            container.innerHTML = filtered.map(item => {
                const timeText = this.formatTimeAgo(item.timestamp);
                const hasAction = Boolean(item.actionUrl && item.actionUrl !== '#');
                return `
                    <li class="user-notif-item ${item.isRead ? 'read' : 'unread'}" data-notif-id="${item.id}" ${hasAction ? `data-action-url="${item.actionUrl}"` : ''} style="cursor: pointer; display: flex; gap: 10px; align-items: flex-start;">
                        ${item.image ? `
                            <div style="width: 58px; height: 42px; min-width: 58px; border-radius: 6px; overflow: hidden; background: #0b1120; border: 1px solid rgba(255,255,255,0.15); display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 2px;">
                                <img src="${item.image}" alt="Thumb" style="max-width: 100%; max-height: 100%; object-fit: contain;" onerror="this.src='/images/logo/logo.png';" />
                            </div>
                        ` : `
                            <div class="user-notif-icon-box ${item.iconClass || 'user-notif-icon-broadcast'}">
                                ${item.icon || '🔔'}
                            </div>
                        `}
                        <div class="user-notif-content" style="flex: 1; min-width: 0;">
                            <h4 class="user-notif-item-title">${item.title}</h4>
                            <p class="user-notif-item-desc">${item.desc}</p>
                            <div class="user-notif-item-meta" style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 4px;">
                                <span>🕒 ${timeText}</span>
                                ${hasAction ? `<span style="color: #38bdf8; font-weight: 800; font-size: 0.72rem;">${item.actionText || '👉 खोलें'}</span>` : (!item.isRead ? '<span style="color:#059669;font-weight:700;">• नया</span>' : '')}
                            </div>
                        </div>
                    </li>
                `;
            }).join('');

            // Click on item to mark as read and navigate
            container.querySelectorAll('.user-notif-item').forEach(itemEl => {
                itemEl.addEventListener('click', () => {
                    const notifId = itemEl.getAttribute('data-notif-id');
                    this.markAsRead(notifId);
                    const actUrl = itemEl.getAttribute('data-action-url');
                    if (actUrl) {
                        window.location.href = actUrl;
                    }
                });
            });
        },

        // 8. Open & Close Notification Panel
        togglePanel: async function () {
            const overlay = document.getElementById('userNotifOverlay');
            if (!overlay) return;

            if (overlay.classList.contains('show')) {
                this.closePanel();
            } else {
                await this.openPanel();
            }
        },

        openPanel: async function () {
            const overlay = document.getElementById('userNotifOverlay');
            if (overlay) {
                this.playBellSound();
                await this.syncPushedToasts();
                overlay.classList.add('show');
            }
        },

        closePanel: function () {
            const overlay = document.getElementById('userNotifOverlay');
            if (overlay) overlay.classList.remove('show');
        },

        // 9. Mark As Read Logic
        markAsRead: function (notifId) {
            const user = this.getUser();
            const userKey = user.id || user.mobile || 'guest';
            const readStore = JSON.parse(localStorage.getItem(`AI_NOTIFS_READ_${userKey}`) || '[]');
            if (!readStore.includes(notifId)) {
                readStore.push(notifId);
                localStorage.setItem(`AI_NOTIFS_READ_${userKey}`, JSON.stringify(readStore));
            }

            const item = this.items.find(n => n.id === notifId);
            if (item) item.isRead = true;

            try {
                localStorage.setItem(`AI_NOTIFS_CACHE_${userKey}`, JSON.stringify(this.items));
            } catch (e) { }

            this.updateBadgeCount();
            this.renderList();
        },

        markAllAsRead: function () {
            const user = this.getUser();
            const userKey = user.id || user.mobile || 'guest';
            const allIds = this.items.map(n => n.id);
            localStorage.setItem(`AI_NOTIFS_READ_${userKey}`, JSON.stringify(allIds));

            this.items.forEach(n => n.isRead = true);

            try {
                localStorage.setItem(`AI_NOTIFS_CACHE_${userKey}`, JSON.stringify(this.items));
            } catch (e) { }

            this.updateBadgeCount();
            this.renderList();
        },

        // 10. Top Toast Notification Display
        showTopToast: function (title, desc, icon = '🔔') {
            const toast = document.getElementById('userNotifTopToast');
            if (!toast) return;

            const tIcon = document.getElementById('toastIcon');
            const tTitle = document.getElementById('toastTitle');
            const tDesc = document.getElementById('toastDesc');

            if (tIcon) tIcon.textContent = icon;
            if (tTitle) tTitle.textContent = title;
            if (tDesc) tDesc.textContent = desc;

            this.playBellSound();
            toast.classList.add('show');

            toast.onclick = () => {
                this.hideTopToast();
                this.openPanel();
            };

            setTimeout(() => {
                this.hideTopToast();
            }, 6000);
        },

        hideTopToast: function () {
            const toast = document.getElementById('userNotifTopToast');
            if (toast) toast.classList.remove('show');
        },

        // 11. Full Screen Broadcast Announcement Popup Modal (Permanently Disabled)
        showBroadcastPopup: function (bc) {
            // Permanently disabled: Intrusive auto popups are disabled to preserve clean UX.
            // Notifications remain safely accessible through the notification bell & message center.
            const popup = document.getElementById('ai-broadcast-popup-overlay');
            if (popup) {
                popup.style.display = 'none';
                popup.remove();
            }
            return;
        },

        closeBroadcastPopup: function (bcId) {
            const popup = document.getElementById('ai-broadcast-popup-overlay');
            if (popup) {
                popup.style.display = 'none';
                popup.remove();
            }
        },

        // 11. Wire DOM Event Listeners
        bindEvents: function () {
            // Close Button
            const closeBtn = document.getElementById('btnCloseNotifPanel');
            if (closeBtn) closeBtn.addEventListener('click', () => this.closePanel());

            // Mark All Read Button
            const markAllBtn = document.getElementById('btnMarkAllRead');
            if (markAllBtn) markAllBtn.addEventListener('click', () => this.markAllAsRead());

            // Overlay Click Outside
            const overlay = document.getElementById('userNotifOverlay');
            if (overlay) {
                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) this.closePanel();
                });
            }

            // Tab Buttons
            const tabs = document.querySelectorAll('.user-notif-tab');
            tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    tabs.forEach(t => t.classList.remove('active'));
                    tab.classList.add('active');
                    this.currentFilter = tab.getAttribute('data-filter') || 'all';
                    this.renderList();
                });
            });

            // Connect any button with class .user-notif-bell-btn
            document.querySelectorAll('.user-notif-bell-btn').forEach(btn => {
                if (!btn.dataset.bound) {
                    btn.dataset.bound = 'true';
                    btn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        this.togglePanel();
                    });
                }
            });
        },

        // 12. Periodic Background Poll Disabled for Zero-Egress (Only fetch on page load or user click)
        setupPeriodicCheck: function () {
            // Egress Zero Policy: No periodic background queries. Data loaded on explicit page load/refresh.
        },

        // 13. High-Converting Center Technical Modal (Singleton Guarded + 24-Hour Snooze)
        initWebPushPrompt: function () {
            try {
                if (typeof window === 'undefined' || !('Notification' in window)) return;
                if (Notification.permission === 'granted' || Notification.permission === 'denied') return;
                if (/FBAN|FBAV|Instagram/i.test(navigator.userAgent || '')) return;

                // Do not display in admin panel
                if (window.location.pathname.includes('/admin/')) return;

                // Shared 24-hour snooze & singleton guard (prevents duplicate modal from recent-purchase-toast.js)
                const SNOOZE_KEY = 'AI_PUSH_MODAL_SNOOZE_UNTIL';
                const snoozeUntil = parseInt(localStorage.getItem(SNOOZE_KEY) || '0', 10);
                if (snoozeUntil > Date.now()) return;
                if (window.__AI_PUSH_PROMPT_SCHEDULED) return;
                window.__AI_PUSH_PROMPT_SCHEDULED = true;

                const showCenterModal = () => {
                    if (Notification.permission !== 'default') {
                        if (typeof window.syncAllNotificationUIs === 'function') window.syncAllNotificationUIs();
                        return;
                    }
                    const currentSnooze = parseInt(localStorage.getItem(SNOOZE_KEY) || '0', 10);
                    if (currentSnooze > Date.now()) return;
                    if (document.getElementById('ai-push-permission-modal-wrap')) return;

                    const backdrop = document.createElement('div');
                    backdrop.id = 'ai-push-permission-modal-wrap';
                    backdrop.style.cssText = `
                        position: fixed;
                        inset: 0;
                        background: rgba(15, 23, 42, 0.72);
                        backdrop-filter: blur(6px);
                        -webkit-backdrop-filter: blur(6px);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        z-index: 999999;
                        padding: 16px;
                        animation: fadeInModal 0.25s ease-out;
                    `;

                    backdrop.innerHTML = `
                        <div id="aiPushModalCard" style="background: #ffffff; color: #0f172a; border-radius: 20px; border: 2.5px solid #22c55e; box-shadow: 0 25px 60px rgba(0,0,0,0.45); max-width: 420px; width: 100%; padding: 24px 20px; text-align: center; font-family: system-ui, -apple-system, sans-serif; position: relative; cursor: pointer; user-select: none;">
                            
                            <button type="button" id="btnAiPushCloseX" title="बंद करें" style="position: absolute; top: 12px; right: 14px; background: transparent; border: none; font-size: 1.5rem; color: #94a3b8; cursor: pointer; line-height: 1; padding: 4px 8px; z-index: 10;">&times;</button>

                            <div style="width: 56px; height: 56px; border-radius: 50%; background: rgba(34, 197, 94, 0.15); border: 2px solid #22c55e; display: inline-flex; align-items: center; justify-content: center; font-size: 1.8rem; margin-bottom: 12px; box-shadow: 0 4px 12px rgba(34,197,94,0.25);">
                                🔔
                            </div>

                            <h3 style="margin: 0 0 6px 0; font-size: 1.15rem; font-weight: 900; color: #0f172a; line-height: 1.3;">
                                🌾 फसल सुरक्षा, मौसम व स्वास्थ्य अलर्ट्स
                            </h3>

                            <p style="margin: 0 0 16px 0; font-size: 0.8rem; color: #475569; line-height: 1.35;">
                                आरोग्यम इंडिया की ताज़ा सलाह, बीमारी रोकथाम व विशेष ऑफर्स सीधे अपने मोबाइल पर तुरंत पाएं:
                            </p>

                            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; margin-bottom: 18px; text-align: left;">
                                <div style="display: flex; align-items: center; gap: 9px; font-size: 0.82rem; color: #1e293b; margin-bottom: 8px;">
                                    <span style="color: #16a34a; font-weight: 900; font-size: 1.05rem; line-height: 1;">✔</span>
                                    <span><strong>मौसम, बारिश व पाले की सटीक लाइव चेतावनी</strong></span>
                                </div>
                                <div style="display: flex; align-items: center; gap: 9px; font-size: 0.82rem; color: #1e293b; margin-bottom: 8px;">
                                    <span style="color: #16a34a; font-weight: 900; font-size: 1.05rem; line-height: 1;">✔</span>
                                    <span><strong>फसल रोग, कीट व स्प्रे का सही वैज्ञानिक समय</strong></span>
                                </div>
                                <div style="display: flex; align-items: center; gap: 9px; font-size: 0.82rem; color: #1e293b; margin-bottom: 8px;">
                                    <span style="color: #16a34a; font-weight: 900; font-size: 1.05rem; line-height: 1;">✔</span>
                                    <span><strong>दुधारू पशुओं में दूध व फैट वृद्धि के घरेलू उपाय</strong></span>
                                </div>
                                <div style="display: flex; align-items: center; gap: 9px; font-size: 0.82rem; color: #1e293b;">
                                    <span style="color: #16a34a; font-weight: 900; font-size: 1.05rem; line-height: 1;">✔</span>
                                    <span><strong>सखी AI डॉक्टर व नई ई-बुक्स के विशेष डिस्काउंट</strong></span>
                                </div>
                            </div>

                            <button type="button" id="btnAiPushAllow" style="width: 100%; background: linear-gradient(135deg, #16a34a, #15803d); color: #ffffff; border: none; border-radius: 12px; padding: 13px; font-size: 0.98rem; font-weight: 800; cursor: pointer; box-shadow: 0 4px 16px rgba(22,163,74,0.4); display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 8px;">
                                <span>🔔</span> <span>सूचनाएं चालू करें (Allow Notifications)</span>
                            </button>

                            <div style="font-size: 0.72rem; color: #16a34a; font-weight: 700; margin-bottom: 6px;">
                                👆 कार्ड पर कहीं भी क्लिक करके सीधे चालू करें
                            </div>

                            <button type="button" id="btnAiPushDeny" style="background: transparent; border: none; color: #64748b; font-size: 0.8rem; font-weight: 700; cursor: pointer; padding: 6px;">
                                आज नहीं, बाद में याद दिलाएं
                            </button>
                        </div>
                    `;

                    document.body.appendChild(backdrop);

                    const closeAndSnooze24h = (e) => {
                        if (e) e.stopPropagation();
                        backdrop.remove();
                        try {
                            localStorage.setItem(SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
                        } catch (_) {}
                    };

                    const requestAndAllow = async () => {
                        backdrop.remove();
                        try {
                            const res = await Notification.requestPermission();
                            if (typeof window.syncAllNotificationUIs === 'function') {
                                window.syncAllNotificationUIs();
                            } else {
                                if (typeof window.updateDrawerNotificationStatus === 'function') window.updateDrawerNotificationStatus();
                                if (typeof window.syncUserPushAndPwaStatus === 'function') window.syncUserPushAndPwaStatus(res);
                            }
                            if (res === 'granted') {
                                if ('serviceWorker' in navigator) {
                                    navigator.serviceWorker.ready.then(reg => {
                                        reg.showNotification('आरोग्यम इंडिया • नोटिफिकेशन सक्रिय! 🌾', {
                                            body: 'राम-राम! अब आपको मौसम, फसल सुरक्षा और पशु पोषण के जरूरी अपडेट्स समय पर मिलते रहेंगे।',
                                            icon: '/images/icons/pwa-icon-192x192.png',
                                            badge: '/images/icons/pwa-icon-96x96.png'
                                        });
                                    });
                                }
                            } else {
                                try {
                                    localStorage.setItem(SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
                                } catch (_) {}
                            }
                        } catch (e) {
                            try {
                                localStorage.setItem(SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
                            } catch (_) {}
                        }
                    };

                    document.getElementById('btnAiPushCloseX')?.addEventListener('click', closeAndSnooze24h);
                    document.getElementById('btnAiPushDeny')?.addEventListener('click', closeAndSnooze24h);

                    // 🎯 Clicking ANYWHERE on the card allows notifications!
                    document.getElementById('aiPushModalCard')?.addEventListener('click', (e) => {
                        if (e.target.closest('#btnAiPushCloseX') || e.target.closest('#btnAiPushDeny')) {
                            return;
                        }
                        requestAndAllow();
                    });
                };

                // Initial prompt after 4 seconds of page load (only if recent-purchase-toast hasn't already scheduled it)
                setTimeout(showCenterModal, 4000);

            } catch (err) { }
        },

        // 14. Universal Festival & Flash Sale Banner (Flipkart / Amazon Style)
        renderFestivalBanner: async function () {
            try {
                if (typeof window === 'undefined' || window.location.pathname.includes('/admin/') || this.isLandingPage()) return;
                if (document.getElementById('ai-universal-festival-bar')) return;

                let conf = null;
                try {
                    const local = JSON.parse(localStorage.getItem('AAROGYAM_FESTIVAL_CAMPAIGN') || '{}');
                    if (local && typeof local.active === 'boolean') {
                        conf = local;
                    }
                } catch (e) { }

                if (!conf || typeof conf.active !== 'boolean') {
                    try {
                        const resp = await fetch('/data/festival-campaign.json?v=' + Math.floor(Date.now() / 300000));
                        if (resp.ok) conf = await resp.json();
                    } catch (e) { }
                }

                if (!conf || !conf.active) return;

                const endTime = conf.timer_end ? new Date(conf.timer_end).getTime() : 0;
                if (endTime && Date.now() > endTime) return; // Campaign ended

                const bar = document.createElement('div');
                bar.id = 'ai-universal-festival-bar';
                bar.innerHTML = `
                    <style>
                        #ai-universal-festival-bar {
                            background: ${conf.banner_bg || 'linear-gradient(90deg, #b91c1c 0%, #ea580c 50%, #dc2626 100%)'};
                            color: #ffffff;
                            font-family: system-ui, -apple-system, sans-serif;
                            font-size: 0.84rem;
                            padding: 8px 12px;
                            position: sticky;
                            top: 0;
                            z-index: 99992;
                            box-shadow: 0 4px 15px rgba(0,0,0,0.25);
                            border-bottom: 1.5px solid rgba(255,255,255,0.2);
                        }
                        .ai-fest-container {
                            max-width: 1200px;
                            margin: 0 auto;
                            display: flex;
                            align-items: center;
                            justify-content: space-between;
                            flex-wrap: wrap;
                            gap: 8px;
                        }
                        .ai-fest-tag {
                            background: #FEE2E2;
                            color: #991B1B;
                            font-size: 0.72rem;
                            font-weight: 900;
                            padding: 2px 8px;
                            border-radius: 4px;
                            text-transform: uppercase;
                            letter-spacing: 0.5px;
                        }
                        .ai-fest-timer-box {
                            background: rgba(0,0,0,0.3);
                            padding: 3px 8px;
                            border-radius: 6px;
                            font-family: monospace;
                            font-weight: 800;
                            font-size: 0.85rem;
                            border: 1px solid rgba(255,255,255,0.2);
                            display: inline-flex;
                            align-items: center;
                            gap: 4px;
                        }
                        .ai-fest-cta-btn {
                            background: #ffffff;
                            color: #b91c1c;
                            font-weight: 900;
                            font-size: 0.78rem;
                            padding: 5px 12px;
                            border-radius: 20px;
                            text-decoration: none;
                            box-shadow: 0 2px 6px rgba(0,0,0,0.2);
                            transition: transform 0.2s;
                            white-space: nowrap;
                        }
                        .ai-fest-cta-btn:hover {
                            transform: scale(1.04);
                        }
                    </style>
                    <div class="ai-fest-container">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <span class="ai-fest-tag">${conf.badge || '🔥 MEGA OFFER'}</span>
                            <span style="font-weight:800;letter-spacing:0.2px;">${conf.title}</span>
                            ${conf.coupon_code ? `<span style="background:rgba(255,255,255,0.2);padding:2px 6px;border-radius:4px;font-size:0.75rem;font-weight:700;">कूपन: <strong>${conf.coupon_code}</strong></span>` : ''}
                        </div>
                        <div style="display:flex;align-items:center;gap:10px;">
                            ${endTime ? `
                                <div class="ai-fest-timer-box">
                                    <span>⏰ समाप्त:</span>
                                    <span id="ai-fest-countdown">गणना हो रही है...</span>
                                </div>
                            ` : ''}
                            <a href="${conf.target_url || '/ebooks/index.html'}" class="ai-fest-cta-btn">
                                ${conf.cta_text || '📖 अभी ऑफर प्राप्त करें →'}
                            </a>
                        </div>
                    </div>
                `;

                document.body.insertAdjacentElement('afterbegin', bar);

                if (endTime) {
                    const timerEl = document.getElementById('ai-fest-countdown');
                    const updateCountdown = () => {
                        const now = Date.now();
                        const diff = endTime - now;
                        if (diff <= 0) {
                            if (timerEl) timerEl.textContent = "समाप्त";
                            return;
                        }
                        const hrs = Math.floor(diff / (1000 * 60 * 60));
                        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                        const secs = Math.floor((diff % (1000 * 60)) / 1000);
                        if (timerEl) {
                            timerEl.textContent = `${hrs.toString().padStart(2, '0')}h : ${mins.toString().padStart(2, '0')}m : ${secs.toString().padStart(2, '0')}s`;
                        }
                    };
                    updateCountdown();
                    setInterval(updateCountdown, 1000);
                }
            } catch (err) { }
        },

        // 15. Relative Time Formatter
        formatTimeAgo: function (dateStr) {
            if (!dateStr) return 'अभी-अभी';
            const diff = Date.now() - new Date(dateStr).getTime();
            const minutes = Math.floor(diff / 60000);
            if (minutes < 1) return 'अभी-अभी (Just now)';
            if (minutes < 60) return `${minutes} मिनट पहले`;
            const hours = Math.floor(minutes / 60);
            if (hours < 24) return `${hours} घंटे पहले`;
            const days = Math.floor(hours / 24);
            if (days === 1) return 'कल';
            if (days < 30) return `${days} दिन पहले`;
            return new Date(dateStr).toLocaleDateString('hi-IN');
        }
    };

    // -------------------------------------------------------------
    // WEBAUDIO ZERO-EGRESS PLEASANT NOTIFICATION CHIME & HAPTIC VIBRATION
    // -------------------------------------------------------------
    window.playAarogyamChime = function () {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        // 2-tone melodic chime: D5 (587.33Hz) -> A5 (880Hz)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);

        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.45);

        if ('vibrate' in navigator) {
          navigator.vibrate([120, 60, 120]);
        }
      } catch (e) { }
    };

    window.AAROGYAM_VAPID_PUBLIC_KEY = 'BDosaDIayZKVLvPuuSk5he5fb_Q9aNBOruOkB_Elw_Wk1VMnpwZk3ZyipaCUbWs_i54HBjwe_uxn9-A5lMJZKG8';

    // -------------------------------------------------------------
    // SUPABASE USER NOTIFICATION & PWA STATUS SYNCHRONIZER
    // Automatically persists notifications_enabled, pwa_installed & push_subscription in profiles
    // -------------------------------------------------------------
    window.syncUserPushAndPwaStatus = async function (forceStatus, forceResync = false) {
      try {
        if (typeof window === 'undefined') return;
        const db = window.USER_NOTIFICATIONS?.getDb?.() || window.dbClient || window.supabaseClient || window.supabase;
        if (!db || typeof db.from !== 'function') return;

        let user = window.USER_NOTIFICATIONS?.getUser?.() || null;
        if ((!user || (!user.id && !user.mobile)) && window.AarogyamSession && typeof window.AarogyamSession.getCurrentUser === 'function') {
          user = window.AarogyamSession.getCurrentUser();
        }
        if (!user || (!user.id && !user.mobile)) {
          try {
            user = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('UCAS_USER') || localStorage.getItem('AI_PROFILE') || '{}');
          } catch (e) { }
        }

        const currentMobile = (user && user.mobile) || localStorage.getItem('aim_user_mobile') || localStorage.getItem('aarogyam_user_phone') || localStorage.getItem('user_mobile');
        const currentId = (user && user.id) || localStorage.getItem('user_id') || localStorage.getItem('profile_id');

        if (!currentId && !currentMobile) return;

        const notifPermission = forceStatus !== undefined ? forceStatus : (('Notification' in window) ? Notification.permission : 'default');
        const isGranted = (notifPermission === 'granted');
        const isPwa = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true || (document.referrer && document.referrer.startsWith('android-app://'));

        const payload = {
          notifications_enabled: isGranted,
          pwa_installed: isPwa
        };

        // 🛡️ TRUE WEB PUSH VAPID SUBSCRIPTION (For wake-up when screen & app are closed)
        let subEndpoint = '';
        if (isGranted && 'serviceWorker' in navigator && 'PushManager' in window) {
          try {
            let reg = await navigator.serviceWorker.getRegistration('/').catch(() => null);
            if (!reg || !reg.pushManager) {
              reg = await navigator.serviceWorker.ready;
            }
            if (reg && reg.pushManager) {
              let sub = await reg.pushManager.getSubscription();
              if (!sub) {
                const rawKey = window.AAROGYAM_VAPID_PUBLIC_KEY;
                const padding = '='.repeat((4 - rawKey.length % 4) % 4);
                const base64 = (rawKey + padding).replace(/-/g, '+').replace(/_/g, '/');
                const rawData = window.atob(base64);
                const outputArray = new Uint8Array(rawData.length);
                for (let i = 0; i < rawData.length; ++i) {
                  outputArray[i] = rawData.charCodeAt(i);
                }
                sub = await reg.pushManager.subscribe({
                  userVisibleOnly: true,
                  applicationServerKey: outputArray
                });
              }
              if (sub) {
                const subJson = sub.toJSON();
                if (subJson && subJson.endpoint && subJson.keys && subJson.keys.p256dh && subJson.keys.auth) {
                  payload.push_subscription = subJson;
                  subEndpoint = subJson.endpoint;
                  localStorage.setItem('AAROGYAM_PUSH_SUBSCRIPTION', JSON.stringify(subJson));
                }
              }
            }
          } catch (subErr) {
            console.warn('[PushSub] VAPID registration notice:', subErr);
          }
        }

        const identityKey = String(currentId || currentMobile || '');
        const lastEp = localStorage.getItem('AAROGYAM_PUSH_SYNCED_EP_' + identityKey) || '';
        const lastSyncAt = Number(localStorage.getItem('AAROGYAM_PUSH_SYNCED_AT_' + identityKey) || 0);
        const needsFreshSync = forceResync || (subEndpoint && subEndpoint !== lastEp) || (Date.now() - lastSyncAt > 6 * 3600 * 1000);
        const syncKey = `AI_NOTIF_SYNC_V2_${identityKey}_${isGranted ? '1' : '0'}_${isPwa ? '1' : '0'}_${subEndpoint ? subEndpoint.slice(-12) : 'nosub'}`;
        if (!needsFreshSync && sessionStorage.getItem(syncKey) === 'true') return;

        let query = null;
        if (currentId) {
          query = db.from('profiles').update(payload).eq('id', currentId);
        } else if (currentMobile) {
          const cleanM = String(currentMobile).replace(/\D/g, '').slice(-10);
          if (cleanM.length === 10) {
            query = db.from('profiles').update(payload).eq('mobile', cleanM);
          }
        }

        if (query) {
          const { error } = await query;
          if (!error) {
            sessionStorage.setItem(syncKey, 'true');
            if (subEndpoint) localStorage.setItem('AAROGYAM_PUSH_SYNCED_EP_' + identityKey, subEndpoint);
            localStorage.setItem('AAROGYAM_PUSH_SYNCED_AT_' + identityKey, String(Date.now()));
          }
        }
      } catch (err) { }
    };

    // Auto-init on page load & re-ensure on load / dynamic nav
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.USER_NOTIFICATIONS.init();
            window.syncUserPushAndPwaStatus();
        });
    } else {
        window.USER_NOTIFICATIONS.init();
        window.syncUserPushAndPwaStatus();
    }

    window.addEventListener('appinstalled', () => {
        window.syncUserPushAndPwaStatus();
    });

    window.addEventListener('load', () => {
        if (window.USER_NOTIFICATIONS && typeof window.USER_NOTIFICATIONS.ensureBellIcon === 'function') {
            window.USER_NOTIFICATIONS.ensureBellIcon();
        }
    });

    window.addEventListener('ai:nav-ready', () => {
        if (window.USER_NOTIFICATIONS && typeof window.USER_NOTIFICATIONS.ensureBellIcon === 'function') {
            window.USER_NOTIFICATIONS.ensureBellIcon();
        }
    });

    // 🔔 Real-time synchronization of pushed toasts across tabs and windows
    window.addEventListener('storage', (e) => {
        if (e.key === 'AAROGYAM_NOTIF_DISPATCH_TIME' || e.key === 'AAROGYAM_STORE_SHELVES_CONFIG' || e.key === 'AAROGYAM_LATEST_PUSHED_TOAST') {
            window.USER_NOTIFICATIONS?.syncPushedToasts?.(true);
        }
    });

    window.addEventListener('aarogyam:new-push-toast', () => {
        window.USER_NOTIFICATIONS?.syncPushedToasts?.(true);
    });
})();
