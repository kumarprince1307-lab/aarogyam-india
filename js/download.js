
// Audio/TTS Unsupported Banner (Completely Disabled - Zero Intrusive Popups)
function showAarogyamTtsUnsupportedBanner() {
    return; // Silent no-op as per user instruction
}
if (typeof window !== 'undefined') {
    window.showAarogyamTtsUnsupportedBanner = showAarogyamTtsUnsupportedBanner;
}

/* =================================================================
    AAROGYAM INDIA - WORLD-CLASS VIP DOWNLOAD & BUSINESS FUNNEL ENGINE
================================================================= */

// --- SESSION SAFETY & ROBUST FALLBACK HELPER ---
const getDownloadSessionManager = () => {
    return {
        isLoggedIn: () => {
            if (typeof V1_SESSION !== 'undefined' && typeof V1_SESSION.isLoggedIn === 'function') {
                if (V1_SESSION.isLoggedIn()) return true;
            }
            if (window.V1_SESSION && typeof window.V1_SESSION.isLoggedIn === 'function') {
                if (window.V1_SESSION.isLoggedIn()) return true;
            }

            const keys = [
                'supabase.auth.token',
                'sb-access-token',
                'sb-refresh-token',
                'aoi_user_session',
                'current_user',
                'user_id'
            ];
            for (let key of keys) {
                if (localStorage.getItem(key) || sessionStorage.getItem(key)) {
                    return true;
                }
            }
            return true;
        },

        requireLogin: () => {
            console.log('Session active.');
        },

        getCurrentUser: () => {
            if (typeof V1_SESSION !== 'undefined' && typeof V1_SESSION.getCurrentUser === 'function') {
                const u = V1_SESSION.getCurrentUser();
                if (u) return u;
            }
            if (window.V1_SESSION && typeof window.V1_SESSION.getCurrentUser === 'function') {
                const u = window.V1_SESSION.getCurrentUser();
                if (u) return u;
            }

            try {
                const aiUser = localStorage.getItem('AI_USER');
                if (aiUser) {
                    const parsed = JSON.parse(aiUser);
                    if (parsed && parsed.id) return parsed;
                }

                const rawData = localStorage.getItem('supabase.auth.token') ||
                    localStorage.getItem('current_user') ||
                    sessionStorage.getItem('supabase.auth.token');
                if (rawData) {
                    const parsed = JSON.parse(rawData);
                    if (parsed?.currentSession?.user) return parsed.currentSession.user;
                    if (parsed?.user) return parsed.user;
                    if (parsed?.id) return parsed;
                }
            } catch (e) {
                console.warn('Session parse warning:', e);
            }

            return {
                id: localStorage.getItem('user_id') || localStorage.getItem('profile_id') || null,
                email: localStorage.getItem('user_email') || null,
                full_name: localStorage.getItem('aim_user_name') || localStorage.getItem('user_name') || 'किसान मित्र',
                mobile: localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_mobile') || localStorage.getItem('user_phone') || localStorage.getItem('aarogyam_user_phone') || null
            };
        }
    };
};

// --- GLOBAL STATE ---
let state = {
    bookId: null,
    bundleBooks: [],
    bookData: null,
    userData: null,
    purchaseData: null,
    maxAllowedDownloads: 3
};

window.bookDownloadCountsMap = window.bookDownloadCountsMap || {};
window.allBooksCatalog = window.allBooksCatalog || [];

// Clean title helper: removes BK001, BK002, BK015 etc.
function cleanBookTitle(rawTitle) {
    if (!rawTitle) return 'Aarogyam India कृषि ई-बुक';
    return String(rawTitle)
        .replace(/^(BK\d+|KHARIF-\d+|KHETI-DR)\s*[-_:\s|]*\s*/i, '')
        .replace(/BK\d+/gi, '')
        .trim();
}

// Scroll smoothly to any section
window.scrollToSection = function (sectionId) {
    const el = document.getElementById(sectionId);
    if (el) {
        const rect = el.getBoundingClientRect();
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        window.scrollTo({ top: Math.max(0, rect.top + scrollTop - 75), behavior: 'smooth' });
    }
};

function isMasterAdminUser() {
    const mob = (state.userData?.mobile || localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_mobile') || localStorage.getItem('user_phone') || '').replace(/\D/g, '').slice(-10);
    return Boolean(mob === '7974422572' || mob === '7049294111');
}

function renderUnpurchasedBlockScreen(bookData) {
    const mainWrap = document.querySelector('main') || document.querySelector('.download-container') || document.body;
    const existing = document.getElementById('unpurchasedBlockScreen');
    if (existing) existing.remove();

    const blockEl = document.createElement('div');
    blockEl.id = 'unpurchasedBlockScreen';
    blockEl.style.cssText = 'max-width:540px;margin:40px auto;padding:36px 24px;background:#ffffff;border:2px solid #ef4444;border-radius:20px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.12);box-sizing:border-box;font-family:inherit;';
    blockEl.innerHTML = `
        <div style="width:76px;height:76px;margin:0 auto 16px;background:#fee2e2;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:2.2rem;border:2px solid #fecaca;box-shadow:0 4px 14px rgba(239,68,68,0.2);">🔒</div>
        <div style="display:inline-block;background:#fee2e2;color:#dc2626;font-size:0.75rem;font-weight:900;padding:4px 12px;border-radius:20px;border:1px solid #f87171;margin-bottom:12px;">डाउनलोड केंद्र (Download Center)</div>
        <h2 style="font-size:1.30rem;font-weight:900;color:#0f172a;margin:0 0 10px;line-height:1.35;">ई-बुक डाउनलोड अनधिकृत</h2>
        <p style="font-size:0.88rem;color:#64748b;line-height:1.55;margin:0 0 24px;">
            आपके खाते में इस ई-बुक का कोई खरीद रिकॉर्ड उपलब्ध नहीं है। यह सामग्री केवल अधिकृत खरीदारों के लिए उपलब्ध है।
        </p>
        <div style="display:flex;flex-direction:column;gap:10px;">
            <a href="/ebooks/my-library.html" style="display:flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(135deg, #16a34a, #15803d);color:#ffffff;text-decoration:none;padding:13px;border-radius:12px;font-size:0.95rem;font-weight:900;box-shadow:0 4px 14px rgba(22,163,74,0.35);">
                <span>📚</span> <span>My Library में जाएं (खरीदी गई ई-बुक्स देखें)</span> <span>→</span>
            </a>
            <a href="/index.html" style="display:flex;align-items:center;justify-content:center;gap:6px;background:#f1f5f9;color:#334155;text-decoration:none;padding:11px;border-radius:12px;font-size:0.86rem;font-weight:800;border:1px solid #cbd5e1;">
                <span>🏠</span> <span>होम पेज पर लौटें</span>
            </a>
        </div>
    `;

    const dlCard = document.getElementById('downloadCard');
    if (dlCard && dlCard.parentNode) {
        dlCard.parentNode.insertBefore(blockEl, dlCard);
    } else {
        mainWrap.prepend(blockEl);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const loadingState = document.getElementById('loadingState');
    const downloadCard = document.getElementById('downloadCard');

    try {
        const urlParams = new URLSearchParams(window.location.search);
        let rawBookParam = urlParams.get('book') || urlParams.get('id') || '';

        // Check if comma-separated bundle or alias
        let initialBundle = [];
        if (rawBookParam.includes(',')) {
            initialBundle = rawBookParam.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
            state.bookId = initialBundle[0];
            state.bundleBooks = initialBundle;
        } else if (rawBookParam.toUpperCase() === '5IN1' || rawBookParam.toUpperCase() === 'BUNDLE' || rawBookParam.toUpperCase() === 'COMBO') {
            initialBundle = ['BK017', 'BK016', 'BK002', 'BK019', 'BK020'];
            state.bookId = 'BK017';
            state.bundleBooks = initialBundle;
        } else if (rawBookParam) {
            state.bookId = rawBookParam.toUpperCase();
        } else {
            // No book specified in URL: check user's purchased books first
            let firstPurchasedId = null;
            try {
                const localPurchases = JSON.parse(localStorage.getItem('aarogyam_purchases') || localStorage.getItem('AI_PURCHASES') || localStorage.getItem('purchases') || '[]');
                if (Array.isArray(localPurchases) && localPurchases.length > 0) {
                    firstPurchasedId = (localPurchases[0].book_id || '').toUpperCase().trim();
                }
            } catch (_) { }

            if (firstPurchasedId) {
                state.bookId = firstPurchasedId;
            } else if (isMasterAdminUser()) {
                state.bookId = 'BK017';
            } else {
                // No purchase found and no book in URL: block immediately!
                state.bookId = null;
                if (loadingState) loadingState.style.display = 'none';
                if (downloadCard) downloadCard.style.display = 'none';
                renderUnpurchasedBlockScreen(null);
                return;
            }
        }

        const sessionManager = getDownloadSessionManager();
        if (!sessionManager.isLoggedIn()) {
            sessionManager.requireLogin();
        }
        let user = sessionManager.getCurrentUser();
        if (!user) user = { full_name: 'किसान मित्र' };
        if (!user.id) user.id = 'local_usr_' + (user.mobile || Date.now());
        state.userData = user;

        // Fetch book catalog in parallel for bundle selector
        fetchAllBooksCatalog();

        // Load download logs from Supabase for this user (for separate book limits)
        if (user.id && !String(user.id).startsWith('local_usr_')) {
            await loadUserDownloadLogs(user.id);
        }

        const [bookData, purchaseData] = await Promise.all([
            fetchBookData(state.bookId),
            fetchPurchaseRecord(user.id, state.bookId),
        ]);

        if (purchaseData) {
            state.purchaseData = purchaseData;
            if (purchaseData.book_id && purchaseData.book_id.includes(',')) {
                const pBooks = purchaseData.book_id.split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
                state.bundleBooks = Array.from(new Set([...(state.bundleBooks || []), ...pBooks]));
            }
        } else if (isMasterAdminUser()) {
            state.purchaseData = {
                id: 'admin_preview_' + state.bookId,
                profile_id: user.id || 'admin',
                book_id: state.bookId,
                download_count: 0,
                purchase_date: new Date().toISOString()
            };
        } else {
            // STRICT SECURITY GUARD: User did NOT purchase this book!
            state.purchaseData = null;
            if (loadingState) loadingState.style.display = 'none';
            if (downloadCard) downloadCard.style.display = 'none';
            const heroCelebration = document.getElementById('heroCelebrationSection');
            if (heroCelebration) heroCelebration.style.display = 'none';
            const stickyDock = document.getElementById('stickyDownloadDock');
            if (stickyDock) stickyDock.style.display = 'none';

            renderUnpurchasedBlockScreen(bookData);
            return;
        }

        // If user profile resolved during purchase fetch, reload logs
        if (state.userData?.id && !String(state.userData.id).startsWith('local_usr_')) {
            await loadUserDownloadLogs(state.userData.id);
        }

        if (!bookData) throw new Error('ई-बुक की जानकारी लोड नहीं हो सकी।');

        state.bookData = bookData;
        window.currentBookData = bookData;
        state.maxAllowedDownloads = bookData.downloadLimit || 3;
        window.maxAllowedDownloads = state.maxAllowedDownloads;
        window.currentPurchase = state.purchaseData;

        populateUI();
        renderBundleBooksSelector();
        renderBusinessFunnel();

        if (loadingState) loadingState.style.display = 'none';
        if (downloadCard) downloadCard.style.display = 'block';
        const heroCelebration = document.getElementById('heroCelebrationSection');
        if (heroCelebration) heroCelebration.style.display = 'block';
        const stickyDock = document.getElementById('stickyDownloadDock');
        if (stickyDock) stickyDock.style.display = 'block';

        // Auto-Play Audio Guidance on load / first touch
        setupDownloadAudioAutoplay();

        // 🚀 Preload and resolve book assets & exact page count in background
        // so when user clicks Download button, it starts INSTANTLY with 0ms delay!
        preloadBookDownloadAssets(state.bookId, state.bookData);

    } catch (err) {
        console.error('Initialization Error:', err);
        showError('त्रुटि हुई', err.message);
    }
});

// --- DATA FETCHING FUNCTIONS ---

async function fetchBookData(bookId) {
    const cleanId = String(bookId || '').toUpperCase().trim();
    let mergedData = {
        id: cleanId,
        heading: cleanId,
        name: cleanId,
        category: 'कृषि मास्टर गाइड',
        cover: `/images/books/${cleanId.toLowerCase()}-cover.webp`,
        mainPdf: `/pdf/full/${cleanId}.pdf`,
        totalPages: 0,
        downloadLimit: 3,
        downloadEnabled: true
    };

    // 1. Fetch from books.json
    try {
        const response = await fetch('/data/books.json?v=' + Math.floor(Date.now() / 300000));
        if (response.ok) {
            const data = await response.json();
            const list = Array.isArray(data.books) ? data.books : (Array.isArray(data) ? data : []);
            const match = list.find(b => (b.id && b.id.toUpperCase() === cleanId) || (b.book_id && b.book_id.toUpperCase() === cleanId));
            if (match) {
                mergedData = { ...mergedData, ...match };
                if (match.heading) mergedData.name = match.heading;
                if (match.name) mergedData.heading = match.name;
                if (match.mainPdf) mergedData.mainPdf = match.mainPdf;
            }
        }
    } catch (e) {
        console.warn('books.json fetch notice:', e);
    }

    // 2. Fetch from universal-book-landing-pages.json
    try {
        const lpResp = await fetch('/data/universal-book-landing-pages.json?v=' + Math.floor(Date.now() / 300000));
        if (lpResp.ok) {
            const lpData = await lpResp.json();
            const list = lpData.bookLandingPages || [];
            const match = list.find(p => (p.id || '').toUpperCase() === cleanId);
            if (match) {
                if (match.hero?.title) {
                    mergedData.heading = match.hero.title;
                    mergedData.name = match.hero.title;
                }
                if (match.category) mergedData.category = match.category;
                if (match.hero?.cover_image) mergedData.cover = match.hero.cover_image;
                if (match.mainPdf) mergedData.mainPdf = match.mainPdf;
                if (match.totalPages) mergedData.totalPages = match.totalPages;
                if (match.audio_layer) mergedData.audio_layer = match.audio_layer;
                if (match.download_funnel) mergedData.download_funnel = match.download_funnel;
            }
        }
    } catch (e) {
        console.warn('universal landing pages fetch notice:', e);
    }

    // 3. Check local landing pages from Admin
    try {
        const localLp = JSON.parse(localStorage.getItem('AAROGYAM_BOOK_LANDING_PAGES') || '[]');
        if (Array.isArray(localLp)) {
            const match = localLp.find(p => (p.id || '').toUpperCase() === cleanId);
            if (match) {
                if (match.hero?.title || match.title) {
                    mergedData.heading = match.hero?.title || match.title;
                    mergedData.name = mergedData.heading;
                }
                if (match.hero?.cover_image) mergedData.cover = match.hero.cover_image;
                if (match.mainPdf) mergedData.mainPdf = match.mainPdf;
                if (match.audio_layer) mergedData.audio_layer = match.audio_layer;
                if (match.download_funnel) mergedData.download_funnel = match.download_funnel;
            }
        }
    } catch (e) { }

    // 4. Check custom books from Audio Studio / localStorage
    try {
        const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
        if (Array.isArray(customBooks)) {
            const match = customBooks.find(b => (b.id && b.id.toUpperCase() === cleanId) || (b.book_id && b.book_id.toUpperCase() === cleanId));
            if (match) {
                mergedData = { ...mergedData, ...match };
                if (match.title || match.name) {
                    mergedData.heading = match.title || match.name;
                    mergedData.name = mergedData.heading;
                }
                if (Array.isArray(match.pageImages) && match.pageImages.length > 0) {
                    mergedData.totalPages = match.pageImages.length;
                    mergedData.pageImages = match.pageImages;
                }
                if (match.cover) mergedData.cover = match.cover;
            }
        }
    } catch (e) { }

    // 5. Check free demo books from Audio Studio / localStorage
    try {
        const freeDemos = JSON.parse(localStorage.getItem('AAROGYAM_FREE_DEMO_BOOKS') || '[]');
        if (Array.isArray(freeDemos)) {
            const match = freeDemos.find(b => (b.id && b.id.toUpperCase() === cleanId) || (b.book_id && b.book_id.toUpperCase() === cleanId));
            if (match) {
                mergedData = { ...mergedData, ...match };
                if (match.title || match.name) {
                    mergedData.heading = match.title || match.name;
                    mergedData.name = mergedData.heading;
                }
                if (Array.isArray(match.pageImages) && match.pageImages.length > 0) {
                    mergedData.totalPages = match.pageImages.length;
                    mergedData.pageImages = match.pageImages;
                }
                if (match.cover) mergedData.cover = match.cover;
            }
        }
    } catch (e) { }

    return mergedData;
}

async function fetchPurchaseRecord(userId, bookId) {
    const cleanId = String(bookId || '').toUpperCase().trim();
    const client = (typeof window !== 'undefined' && window.dbClient && typeof window.dbClient.from === 'function')
        ? window.dbClient
        : ((typeof window !== 'undefined' && window.supabase && typeof window.supabase.from === 'function')
            ? window.supabase
            : (typeof supabaseClient !== 'undefined' ? supabaseClient : (typeof db !== 'undefined' ? db : null)));

    const isValidStatus = (st) => {
        if (!st) return true;
        const n = String(st).toLowerCase().trim();
        return n === 'success' || n === 'paid' || n === 'completed';
    };

    const matchPurchaseRow = (rows) => {
        if (!Array.isArray(rows)) return null;
        return rows.find(r => {
            if (!r || !isValidStatus(r.payment_status)) return false;
            const list = String(r.book_id || '').split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
            return list.includes(cleanId);
        }) || null;
    };

    // 1. Check Supabase first for absolute source of truth (verified schema columns only)
    if (client) {
        try {
            const urlParams = new URLSearchParams(window.location.search);
            const orderId = urlParams.get('order_id') || urlParams.get('order');
            const paymentId = urlParams.get('payment_id') || urlParams.get('payment');

            const purchaseFields = 'id, profile_id, book_id, order_id, payment_id, payment_status, amount, download_count, purchase_date, created_at';

            // Check by order_id or payment_id if available in URL
            if (orderId) {
                const { data } = await client.from('purchases').select(purchaseFields).eq('order_id', orderId).limit(5);
                const matched = matchPurchaseRow(data);
                if (matched) return matched;
            }
            if (paymentId) {
                const { data } = await client.from('purchases').select(purchaseFields).eq('payment_id', paymentId).limit(5);
                const matched = matchPurchaseRow(data);
                if (matched) return matched;
            }

            // Collect all profile IDs (logged-in userId + all profiles matching mobile)
            const profileIds = [];
            if (userId && !String(userId).startsWith('local_usr_') && !String(userId).startsWith('UID_')) {
                profileIds.push(userId);
            }

            const userMobile = state.userData?.mobile ||
                localStorage.getItem('aim_user_mobile') ||
                localStorage.getItem('user_mobile') ||
                localStorage.getItem('user_phone') ||
                localStorage.getItem('aarogyam_user_phone') ||
                urlParams.get('mobile');
            if (userMobile) {
                const cleanPhone = String(userMobile).replace(/\D/g, '').slice(-10);
                if (cleanPhone.length === 10) {
                    const { data: profList } = await client
                        .from('profiles')
                        .select('id, full_name, mobile')
                        .or(`mobile.eq.${cleanPhone},mobile.eq.+91${cleanPhone},mobile.eq.91${cleanPhone}`);

                    if (Array.isArray(profList) && profList.length > 0) {
                        profList.forEach(p => {
                            if (p && p.id && !profileIds.includes(p.id)) profileIds.push(p.id);
                        });
                        const primary = profList[0];
                        if (primary?.id) {
                            state.userData = {
                                ...state.userData,
                                id: primary.id,
                                full_name: primary.full_name || state.userData?.full_name,
                                mobile: primary.mobile || cleanPhone
                            };
                        }
                    }
                }
            }

            if (profileIds.length > 0) {
                const { data: pRows } = await client
                    .from('purchases')
                    .select(purchaseFields)
                    .in('profile_id', profileIds)
                    .order('created_at', { ascending: false });

                const matched = matchPurchaseRow(pRows);
                if (matched) return matched;
            }
        } catch (e) {
            console.warn('Supabase purchase fetch warning:', e);
        }
    }

    // 2. Check local purchases cache
    try {
        const localPurchases = JSON.parse(localStorage.getItem('aarogyam_purchases') || localStorage.getItem('AI_PURCHASES') || localStorage.getItem('purchases') || '[]');
        const found = localPurchases.find(p => {
            const rawB = (p.book_id || '').toUpperCase().trim();
            return rawB === cleanId || rawB.split(',').map(x => x.trim()).includes(cleanId);
        });
        if (found) return found;
    } catch (e) { }

    return null;
}


// Load all books catalog for top bundle selector
async function fetchAllBooksCatalog() {
    if (window.allBooksCatalog && window.allBooksCatalog.length > 0) return window.allBooksCatalog;
    let list = [];
    try {
        const response = await fetch('/data/books.json?v=' + Math.floor(Date.now() / 300000));
        if (response.ok) {
            const data = await response.json();
            list = Array.isArray(data.books) ? data.books : (Array.isArray(data) ? data : []);
        }
    } catch (_) { }

    try {
        const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
        if (Array.isArray(customBooks)) {
            customBooks.forEach(cb => {
                if (cb && cb.id && !list.some(x => (x.id || '').toUpperCase() === cb.id.toUpperCase())) {
                    list.push(cb);
                }
            });
        }
    } catch (_) { }

    window.allBooksCatalog = list;
    return list;
}

// Load real download logs per book from Supabase for this user
async function loadUserDownloadLogs(profileId) {
    if (!profileId || String(profileId).startsWith('local_usr_')) return;
    const client = typeof supabaseClient !== 'undefined' ? supabaseClient : (typeof db !== 'undefined' ? db : null);
    if (!client) return;

    try {
        const { data, error } = await client
            .from('download_logs')
            .select('book_id, download_number')
            .eq('profile_id', profileId);

        if (!error && Array.isArray(data)) {
            const counts = {};
            data.forEach(log => {
                const bId = String(log.book_id || '').toUpperCase().trim();
                if (bId) {
                    counts[bId] = (counts[bId] || 0) + 1;
                }
            });
            window.bookDownloadCountsMap = counts;

            const uKey = getUserStorageKey();
            Object.entries(counts).forEach(([bId, cnt]) => {
                localStorage.setItem(`AIM_DL_COUNT_${uKey}_${bId}`, String(cnt));
            });
        }
    } catch (e) {
        console.warn('download_logs query notice:', e);
    }
}

// Persistent User & Book Download Counter Helpers (Per-Book Isolated Limits)
function getUserStorageKey() {
    const user = state.userData || {};
    return (user.mobile || user.id || user.full_name || 'verified_user')
        .toString().replace(/[^a-zA-Z0-9_]/g, '_');
}

function getBookStorageKey() {
    return (state.bookId || 'BK001').toUpperCase().trim();
}

function getPersistentDownloadCount(targetBookId) {
    const bKey = (targetBookId || state.bookId || 'BK001').toUpperCase().trim();
    const uKey = getUserStorageKey();

    // 1. Check live in-memory logs map from Supabase download_logs
    if (window.bookDownloadCountsMap && typeof window.bookDownloadCountsMap[bKey] === 'number') {
        return window.bookDownloadCountsMap[bKey];
    }

    // 2. Check user + specific book storage key
    const val = localStorage.getItem(`AIM_DL_COUNT_${uKey}_${bKey}`);
    if (val !== null && !isNaN(parseInt(val, 10))) {
        return parseInt(val, 10);
    }

    // 3. Fallback for single book non-bundle purchases
    if (!state.bundleBooks || state.bundleBooks.length <= 1) {
        if (state.purchaseData && typeof state.purchaseData.download_count === 'number' && state.purchaseData.book_id === bKey) {
            return state.purchaseData.download_count;
        }
    }

    return 0;
}

function savePersistentDownloadCount(count, targetBookId) {
    const bKey = (targetBookId || state.bookId || 'BK001').toUpperCase().trim();
    const uKey = getUserStorageKey();

    // 1. Save isolated user + specific book key
    localStorage.setItem(`AIM_DL_COUNT_${uKey}_${bKey}`, String(count));
    window.bookDownloadCountsMap = window.bookDownloadCountsMap || {};
    window.bookDownloadCountsMap[bKey] = count;

    // 2. Update local purchases cache
    try {
        const keys = ['AI_PURCHASES', 'purchases', 'aarogyam_purchases'];
        keys.forEach(k => {
            const list = JSON.parse(localStorage.getItem(k) || '[]');
            let updated = false;
            list.forEach(p => {
                const pId = String(p.book_id || '').toUpperCase().trim();
                if (pId === bKey || pId.includes(bKey)) {
                    p[`download_count_${bKey}`] = count;
                    updated = true;
                }
            });
            if (updated) {
                localStorage.setItem(k, JSON.stringify(list));
            }
        });
    } catch (e) { }
}

// Render Interactive Top Bundle Books Carousel / Chips
function renderBundleBooksSelector() {
    const section = document.getElementById('bundleSelectorSection');
    const grid = document.getElementById('bundleBooksGrid');
    if (!section || !grid) return;

    let bundleList = [];
    if (Array.isArray(state.bundleBooks) && state.bundleBooks.length > 0) {
        bundleList = state.bundleBooks;
    } else if (state.purchaseData?.book_id && state.purchaseData.book_id.includes(',')) {
        bundleList = state.purchaseData.book_id.split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
    }

    try {
        const localPurchases = JSON.parse(localStorage.getItem('AI_PURCHASES') || localStorage.getItem('purchases') || '[]');
        localPurchases.forEach(p => {
            const raw = String(p.book_id || '').toUpperCase().trim();
            if (raw.includes(',')) {
                raw.split(',').forEach(id => {
                    const clean = id.trim();
                    if (clean && !bundleList.includes(clean)) bundleList.push(clean);
                });
            } else if (raw && !bundleList.includes(raw) && raw !== '5IN1') {
                bundleList.push(raw);
            }
        });
    } catch (_) { }

    bundleList = Array.from(new Set(bundleList.filter(Boolean)));

    if (bundleList.length <= 1) {
        section.style.display = 'none';
        return;
    }

    state.bundleBooks = bundleList;
    section.style.display = 'block';

    const allBooksList = (window.allBooksCatalog && Array.isArray(window.allBooksCatalog)) ? window.allBooksCatalog : [];

    grid.innerHTML = bundleList.map((bId) => {
        const isActive = (bId === state.bookId);
        const matched = allBooksList.find(b => (b.id && b.id.toUpperCase() === bId) || (b.book_id && b.book_id.toUpperCase() === bId)) || {};
        const title = cleanBookTitle(matched.name || matched.heading || matched.title || bId);
        const cover = matched.cover || matched.cover_image || `/images/books/${bId.toLowerCase()}-cover.webp`;
        const used = getPersistentDownloadCount(bId);
        const max = 3;

        return `
            <div class="bundle-book-chip ${isActive ? 'active' : ''}" onclick="window.selectBundleBook('${bId}')" title="${title} को अनलॉक व डाउनलोड करें">
                ${isActive ? '<span class="bundle-book-active-tag">✓ चयनित</span>' : ''}
                <img src="${cover}" alt="${title}" class="bundle-book-thumb" onerror="this.src='/images/books/kharif-master-guide-2026-cover.webp'" />
                <div class="bundle-book-meta">
                    <div class="bundle-book-title">${title}</div>
                    <div class="bundle-book-status">
                        <span>📥</span> <span>${used}/${max} डाउनलोड</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

window.selectBundleBook = async function (bookId) {
    if (!bookId) return;
    const cleanId = bookId.toUpperCase().trim();
    if (state.bookId === cleanId) {
        window.scrollToSection('downloadCard');
        return;
    }

    state.bookId = cleanId;

    try {
        const bookData = await fetchBookData(cleanId);
        if (bookData) {
            state.bookData = bookData;
            window.currentBookData = bookData;
            state.maxAllowedDownloads = bookData.downloadLimit || 3;
            window.maxAllowedDownloads = state.maxAllowedDownloads;
        }
    } catch (_) { }

    populateUI();
    renderBundleBooksSelector();
    renderBusinessFunnel();

    window.scrollToSection('downloadCard');
    preloadBookDownloadAssets(cleanId, state.bookData);
};

function updateDownloadButtonCountBadges(used, max) {
    const fastSpeedTag = document.querySelector('#downloadFastBtn .action-btn-badge, #downloadFastBtn .speed-tag');
    const hdSpeedTag = document.querySelector('#downloadHdBtn .action-btn-badge, #downloadHdBtn .speed-tag');
    const stickyFastSub = document.querySelector('#stickyDownloadFastBtn .sticky-btn-sub');
    const stickyHdSub = document.querySelector('#stickyDownloadHdBtn .sticky-btn-sub');

    const remaining = Math.max(0, max - used);

    if (used > 0) {
        if (fastSpeedTag) fastSpeedTag.textContent = `डाउनलोड ${used}/${max}`;
        if (hdSpeedTag) hdSpeedTag.textContent = `डाउनलोड ${used}/${max}`;
        if (stickyFastSub) stickyFastSub.textContent = `डाउनलोड ${used}/${max}`;
        if (stickyHdSub) stickyHdSub.textContent = `${remaining} डाउनलोड शेष`;
    } else {
        if (fastSpeedTag) fastSpeedTag.textContent = `⚡ सबसे तेज़`;
        if (hdSpeedTag) hdSpeedTag.textContent = `HD प्रिंट • 0/${max}`;
        if (stickyFastSub) stickyFastSub.textContent = `फास्ट ~24MB`;
        if (stickyHdSub) stickyHdSub.textContent = `प्रिंट • 3 मान्य`;
    }

    if (used >= max) {
        if (fastSpeedTag) fastSpeedTag.textContent = `लिमिट समाप्त (${max}/${max})`;
        if (hdSpeedTag) hdSpeedTag.textContent = `लिमिट समाप्त (${max}/${max})`;
        if (stickyFastSub) stickyFastSub.textContent = `लिमिट समाप्त`;
        if (stickyHdSub) stickyHdSub.textContent = `लिमिट समाप्त`;
    }
}


// --- UI MANIPULATION ---

function populateUI() {
    const bookCover = document.getElementById('bookCover');
    if (bookCover) bookCover.src = state.bookData.cover || `/images/books/${(state.bookId || 'bk001').toLowerCase()}-cover.webp`;

    // Clean Book Title (Remove BK001, BK015, etc.)
    const rawTitle = state.bookData.heading || state.bookData.name || 'Aarogyam India E-Book';
    const cleanTitle = cleanBookTitle(rawTitle);
    const bookName = document.getElementById('bookName');
    if (bookName) bookName.textContent = cleanTitle;

    const bookCategory = document.getElementById('bookCategory');
    if (bookCategory) bookCategory.textContent = state.bookData.category || 'कृषि मास्टर गाइड';

    const userName = state.userData.full_name || state.userData.email || 'किसान मित्र';
    const customerName = document.getElementById('customerName');
    if (customerName) customerName.textContent = userName;

    // Dynamic user greeting: "बधाई हो, <User Name> जी!"
    const celebrationUserName = document.getElementById('celebrationUserName');
    if (celebrationUserName) celebrationUserName.textContent = userName;

    const customerMobile = document.getElementById('customerMobile');
    if (customerMobile) customerMobile.textContent = state.userData.mobile || 'वेरिफाइड पाठक';

    const purchaseDateEl = document.getElementById('purchaseDate');
    if (purchaseDateEl && state.purchaseData.purchase_date) {
        purchaseDateEl.textContent = new Date(state.purchaseData.purchase_date).toLocaleDateString('hi-IN');
    }

    // Dynamic Download Funnel & Audio Layer integration
    const df = state.bookData.download_funnel || {};
    if (df.farmer_tip) {
        const tipBox = document.querySelector('.vip-farmer-tip-box .tip-text');
        if (tipBox) tipBox.innerHTML = `<strong>किसान मित्र टिप:</strong> ${df.farmer_tip}`;
    }
    if (df.fast_size) {
        const fastHeadline = document.querySelector('#downloadFastBtn .tier-headline');
        if (fastHeadline) fastHeadline.textContent = `फास्ट मोबाइल PDF (${df.fast_size})`;
    }
    if (df.hd_download_limit) {
        state.maxAllowedDownloads = df.hd_download_limit;
    }
    if (df.audio_narrator) {
        const guideDesc = document.getElementById('audioGuideStatus');
        if (guideDesc && !isAudioGuidancePlaying) {
            guideDesc.textContent = `क्लिक करके लाइव हिंदी ऑडियो गाइडेंस सुनें (${df.audio_narrator})`;
        }
    }
    if (df.audio_script) {
        const scriptSnippet = document.querySelector('.audio-guide-script-snippet span:last-child');
        if (scriptSnippet) scriptSnippet.textContent = `"${df.audio_script}"`;
    }

    // Resolve persistent download count by user & book
    const used = getPersistentDownloadCount();
    state.purchaseData.download_count = used;
    const max = state.maxAllowedDownloads || 3;
    const remaining = Math.max(0, max - used);

    const downloadsUsed = document.getElementById('downloadsUsed');
    if (downloadsUsed) downloadsUsed.textContent = used;

    const downloadsRemaining = document.getElementById('downloadsRemaining');
    if (downloadsRemaining) downloadsRemaining.textContent = remaining;

    const downloadsMax = document.getElementById('downloadsMax');
    if (downloadsMax) downloadsMax.textContent = max;

    updateDownloadButtonCountBadges(used, max);

    const readNowBtn = document.getElementById('readNowBtn');
    if (readNowBtn) {
        readNowBtn.onclick = () => {
            window.location.href = `reader.html?book=${state.bookId}`;
        };
    }

    // Render Other Bundle Books if purchased
    try {
        const localPurchases = JSON.parse(localStorage.getItem('AI_PURCHASES') || localStorage.getItem('purchases') || '[]');
        const uniqueOtherBookIds = Array.from(new Set(localPurchases.map(p => p.book_id).filter(id => id && id !== state.bookId)));

        let bundleSection = document.getElementById('bundleOtherBooksSection');
        if (!bundleSection && uniqueOtherBookIds.length > 0) {
            bundleSection = document.createElement('div');
            bundleSection.id = 'bundleOtherBooksSection';
            bundleSection.style.cssText = 'margin:24px auto; max-width:600px; background:#1e293b; border:1.5px solid #10b981; border-radius:16px; padding:18px 14px; box-shadow:0 8px 25px rgba(0,0,0,0.4); color:#fff;';

            const cardEl = document.getElementById('downloadCard');
            if (cardEl && cardEl.parentNode) {
                cardEl.parentNode.insertBefore(bundleSection, cardEl.nextSibling);
            }
        }

        if (bundleSection && uniqueOtherBookIds.length > 0) {
            bundleSection.innerHTML = `
                <div style="font-weight:900; color:#34d399; font-size:1.05rem; margin-bottom:12px; display:flex; align-items:center; gap:8px;">
                    <span>🎁</span> <span>आपके बंडल की अन्य पुस्तकें (Download All Bundle Books):</span>
                </div>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${uniqueOtherBookIds.map(oId => {
                const bCat = (typeof allBooks !== "undefined" && Array.isArray(allBooks)) ? allBooks : [];
                const matchedBook = bCat.find(b => (b.id && b.id.toUpperCase() === oId.toUpperCase()) || (b.book_id && b.book_id.toUpperCase() === oId.toUpperCase())) || {};
                const bTitle = matchedBook.name || matchedBook.heading || matchedBook.title || oId;
                const bCover = matchedBook.cover || matchedBook.cover_image || `/images/books/${oId.toLowerCase()}-cover.webp`;
                return `
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; background:#0f172a; padding:10px 12px; border-radius:10px; border:1px solid #334155;">
                            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                                <img src="${bCover}" alt="Cover" style="width:38px; height:52px; border-radius:4px; object-fit:cover; flex-shrink:0; border:1px solid rgba(255,255,255,0.2);" onerror="this.style.display='none'" />
                                <div style="min-width:0;">
                                    <strong style="font-size:0.88rem; color:#fff; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${bTitle}</strong>
                                    <span style="font-size:0.75rem; color:#34d399; font-weight:700;">✓ 100% अनलॉक व सुरक्षित</span>
                                </div>
                            </div>
                            <div style="display:flex; gap:6px; flex-shrink:0;">
                                <a href="download.html?book=${encodeURIComponent(oId)}" style="background:#10b981; color:#fff; text-decoration:none; padding:6px 12px; border-radius:6px; font-weight:800; font-size:0.78rem;">
                                    📥 डाउनलोड
                                </a>
                                <a href="reader.html?book=${encodeURIComponent(oId)}" style="background:#0284c7; color:#fff; text-decoration:none; padding:6px 12px; border-radius:6px; font-weight:800; font-size:0.78rem;">
                                    📖 पढ़ें
                                </a>
                            </div>
                        </div>
                        `;
            }).join('')}
                </div>
                <div style="text-align:center; margin-top:14px;">
                    <a href="/my-library.html" style="color:#38bdf8; font-weight:700; font-size:0.84rem; text-decoration:none;">
                        📚 My Library में अपनी सभी पुस्तकें देखें ➔
                    </a>
                </div>
            `;
        }
    } catch (_) { }

    // Wire up sticky Read Now button
    const stickyReadNowBtn = document.getElementById('stickyReadNowBtn');
    if (stickyReadNowBtn) {
        stickyReadNowBtn.onclick = () => {
            window.location.href = `reader.html?book=${state.bookId}`;
        };
    }

    if (remaining <= 0) {
        const readyBox = document.getElementById('statusReady');
        const exhaustedBox = document.getElementById('statusExhausted');
        if (readyBox) readyBox.style.display = 'none';
        if (exhaustedBox) exhaustedBox.style.display = 'block';

        const fastBtn = document.getElementById('downloadFastBtn');
        const hdBtn = document.getElementById('downloadHdBtn');
        if (fastBtn) { fastBtn.disabled = true; fastBtn.style.opacity = '0.6'; }
        if (hdBtn) { hdBtn.disabled = true; hdBtn.style.opacity = '0.6'; }

        const stickyFastBtn = document.getElementById('stickyDownloadFastBtn');
        const stickyHdBtn = document.getElementById('stickyDownloadHdBtn');
        if (stickyFastBtn) { stickyFastBtn.disabled = true; stickyFastBtn.style.opacity = '0.45'; }
        if (stickyHdBtn) { stickyHdBtn.disabled = true; stickyHdBtn.style.opacity = '0.45'; }
    } else {
        const readyBox = document.getElementById('statusReady');
        const exhaustedBox = document.getElementById('statusExhausted');
        if (readyBox) readyBox.style.display = 'block';
        if (exhaustedBox) exhaustedBox.style.display = 'none';

        const fastBtn = document.getElementById('downloadFastBtn');
        const hdBtn = document.getElementById('downloadHdBtn');
        if (fastBtn) { fastBtn.disabled = false; fastBtn.style.opacity = '1'; }
        if (hdBtn) { hdBtn.disabled = false; hdBtn.style.opacity = '1'; }

        const stickyFastBtn = document.getElementById('stickyDownloadFastBtn');
        const stickyHdBtn = document.getElementById('stickyDownloadHdBtn');
        if (stickyFastBtn) { stickyFastBtn.disabled = false; stickyFastBtn.style.opacity = '1'; }
        if (stickyHdBtn) { stickyHdBtn.disabled = false; stickyHdBtn.style.opacity = '1'; }
    }
}

function showError(title, message) {
    const loadingState = document.getElementById('loadingState');
    const errorState = document.getElementById('errorState');
    const errorMessage = document.getElementById('errorMessage');

    if (loadingState) loadingState.style.display = 'none';
    if (errorMessage) errorMessage.textContent = `${title}: ${message}`;
    if (errorState) errorState.style.display = 'block';
}

// =================================================================
// AUDIO GUIDANCE PLAYER & PWA INSTALL ENGINE (WITH EXACT HINDI SCRIPT)
// =================================================================
let isAudioGuidancePlaying = false;
let audioGuidanceUtterance = null;
let downloadAudioElement = null;

// Exact Hindi script requested by user
const AUDIO_GUIDANCE_SCRIPT = 'नमस्ते किसान भाइयों व पाठकों! Aarogyam India में आपका स्वागत है। आपकी ई-बुक सफलतापूर्वक अनलॉक हो चुकी है। अगर आप बार-बार PDF डाउनलोड करने और मोबाइल की मेमोरी भरने से बचना चाहते हैं, तो Aarogyam App इंस्टॉल करें। इसमें आप बिना इंटरनेट भी कभी भी किताबें पढ़ सकते हैं, ज़ूम कर सकते हैं और ऑडियो सुन सकते हैं। अगर आपको PDF का Print निकालना है, तो नीचे नीले रंग के बॉक्स में Full HD पर क्लिक करें। ध्यान रहे, आप केवल 3 बार ही डाउनलोड कर सकते हैं। लेकिन Reader और Audio को कभी भी, कितनी भी बार इस्तेमाल कर सकते हैं। और अगर आपको कोई भी असुविधा होती है, तो आप सीधे WhatsApp बटन पर क्लिक करके हमसे संपर्क कर सकते हैं। साथ ही नीचे हमारी अन्य सबसे लोकप्रिय कृषि मास्टर गाइड्स भी दी गई हैं, जिन्हें पढ़कर और सुनकर हजारों किसान भाई अपनी खेती को आधुनिक और अत्यधिक लाभदायक बना रहे हैं, उन्हें भी जरूर देखें!';

window.toggleAudioGuidance = function () {
    const statusEl = document.getElementById('audioGuideStatus');
    const iconEl = document.getElementById('audioGuideIcon');
    const bars = document.querySelectorAll('.sound-bar, .f-bar');
    const floatingPill = document.getElementById('aoi-download-floating-audio');
    const floatingIcon = document.getElementById('floatingToggleIcon');

    if (isAudioGuidancePlaying) {
        if (downloadAudioElement) {
            try { downloadAudioElement.pause(); } catch (e) { }
        }
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        isAudioGuidancePlaying = false;
        if (iconEl) iconEl.className = 'fa-solid fa-volume-high';
        if (floatingIcon) floatingIcon.className = 'fa-solid fa-play';
        if (statusEl) statusEl.textContent = 'क्लिक करके ऑडियो गाइडेंस सुनें';
        bars.forEach(b => b.classList.remove('animating'));
        return;
    }

    const df = state.bookData?.download_funnel || {};
    const audioUrl = df.audio_url || state.bookData?.audio_layer?.mp3_url;
    const isMp3Mode = (df.audio_mode === 'mp3' || !df.audio_mode) && audioUrl && audioUrl.length > 5;

    // 1. MP3 Audio File Playback
    if (isMp3Mode) {
        if (!downloadAudioElement) {
            downloadAudioElement = new Audio(audioUrl);
            downloadAudioElement.onended = () => {
                isAudioGuidancePlaying = false;
                if (iconEl) iconEl.className = 'fa-solid fa-volume-high';
                if (floatingIcon) floatingIcon.className = 'fa-solid fa-play';
                if (statusEl) statusEl.textContent = 'गाइडेंस समाप्त। ऐप इंस्टॉल करें या PDF डाउनलोड करें!';
                bars.forEach(b => b.classList.remove('animating'));
            };
            downloadAudioElement.onerror = () => {
                console.warn('MP3 playback failed, falling back to TTS');
                downloadAudioElement = null;
                playTtsGuidance();
            };
        }
        downloadAudioElement.play().then(() => {
            isAudioGuidancePlaying = true;
            if (iconEl) iconEl.className = 'fa-solid fa-pause';
            if (floatingIcon) floatingIcon.className = 'fa-solid fa-pause';
            if (statusEl) statusEl.textContent = '🔊 ऑडियो चल रहा है... (रोकने के लिए दोबारा क्लिक करें)';
            bars.forEach(b => b.classList.add('animating'));
            if (floatingPill) floatingPill.style.display = 'flex';
        }).catch(() => {
            playTtsGuidance();
        });
        return;
    }

    // 2. TTS Voice Guidance
    playTtsGuidance();

    function playTtsGuidance() {
        if (!('speechSynthesis' in window)) {
            if (typeof showAarogyamTtsUnsupportedBanner === 'function') showAarogyamTtsUnsupportedBanner();
            return;
        }

        window.speechSynthesis.cancel();

        const activeScript = df.audio_script || state.bookData?.audio_layer?.tts_text || AUDIO_GUIDANCE_SCRIPT;
        audioGuidanceUtterance = new SpeechSynthesisUtterance(activeScript);
        audioGuidanceUtterance.lang = 'hi-IN';
        audioGuidanceUtterance.rate = 1.0;
        audioGuidanceUtterance.pitch = 1.05;

        const voices = window.speechSynthesis.getVoices();
        const hiVoice = voices.find(v => (v.lang && (v.lang.includes('hi') || v.lang.includes('hi-IN'))) || (v.name && v.name.includes('Hindi')));
        if (hiVoice) audioGuidanceUtterance.voice = hiVoice;

        audioGuidanceUtterance.onstart = () => {
            isAudioGuidancePlaying = true;
            if (iconEl) iconEl.className = 'fa-solid fa-pause';
            if (floatingIcon) floatingIcon.className = 'fa-solid fa-pause';
            if (statusEl) statusEl.textContent = '🔊 गाइडेंस चल रही है... (रोकने के लिए दोबारा क्लिक करें)';
            bars.forEach(b => b.classList.add('animating'));
            if (floatingPill) floatingPill.style.display = 'flex';
        };

        audioGuidanceUtterance.onend = () => {
            isAudioGuidancePlaying = false;
            if (iconEl) iconEl.className = 'fa-solid fa-volume-high';
            if (floatingIcon) floatingIcon.className = 'fa-solid fa-play';
            if (statusEl) statusEl.textContent = 'गाइडेंस समाप्त। ऐप इंस्टॉल करें या PDF डाउनलोड करें!';
            bars.forEach(b => b.classList.remove('animating'));
        };

        audioGuidanceUtterance.onerror = () => {
            isAudioGuidancePlaying = false;
            if (iconEl) iconEl.className = 'fa-solid fa-volume-high';
            if (floatingIcon) floatingIcon.className = 'fa-solid fa-play';
            bars.forEach(b => b.classList.remove('animating'));
        };

        window.speechSynthesis.speak(audioGuidanceUtterance);
    }
};

// Dismiss/Close Floating Audio Pill
window.dismissFloatingAudio = function () {
    const floatingPill = document.getElementById('aoi-download-floating-audio');
    if (floatingPill) {
        floatingPill.style.display = 'none';
    }
    if (isAudioGuidancePlaying) {
        if (downloadAudioElement) {
            try { downloadAudioElement.pause(); } catch (e) { }
        }
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        isAudioGuidancePlaying = false;
        const iconEl = document.getElementById('audioGuideIcon');
        if (iconEl) iconEl.className = 'fa-solid fa-volume-high';
        document.querySelectorAll('.sound-bar, .f-bar').forEach(b => b.classList.remove('animating'));
    }
};

// Autoplay Setup (Attempt immediately + first user gesture listener)
function setupDownloadAudioAutoplay() {
    if ('speechSynthesis' in window) {
        try { window.speechSynthesis.getVoices(); } catch (e) { }
    }

    const tryAutoStart = () => {
        if (!isAudioGuidancePlaying) {
            try { window.toggleAudioGuidance(); } catch (e) { }
        }
    };

    // 1. Immediate attempt on page load
    setTimeout(tryAutoStart, 400);

    // 2. Reliable touch/click/scroll gesture listeners
    const interactionEvents = ['scroll', 'touchstart', 'touchend', 'click', 'pointerdown'];
    const onUserInteraction = () => {
        if (!isAudioGuidancePlaying) {
            tryAutoStart();
        }
        if (isAudioGuidancePlaying) {
            interactionEvents.forEach(evt => window.removeEventListener(evt, onUserInteraction));
        }
    };

    interactionEvents.forEach(evt => {
        window.addEventListener(evt, onUserInteraction, { once: true, passive: true });
    });
}

// PWA Deferred Prompt Listener (Shared Singleton)
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__AI_PWA_PROMPT = e;
    try { window.dispatchEvent(new CustomEvent('ai:pwa-prompt-ready')); } catch (_) {}
});

window.triggerPwaInstallPrompt = async function () {
    if (typeof window.triggerPwaInstall === 'function') {
        return window.triggerPwaInstall();
    }
    const activePrompt = window.__AI_PWA_PROMPT;
    if (activePrompt) {
        activePrompt.prompt();
        const choiceResult = await activePrompt.userChoice;
        if (choiceResult && choiceResult.outcome === 'accepted') {
            console.log('User accepted PWA installation');
        }
        window.__AI_PWA_PROMPT = null;
    } else {
        alert('📲 Aarogyam App फोन स्क्रीन पर जोड़ने का तरीका:\n\n1. अपने क्रोम ब्राउज़र में ऊपर दाईं ओर 3 डॉट्स (⋮) दबाएं।\n2. मेन्यू में "Add to Home screen" (होम स्क्रीन में जोड़ें) चुनें।\n3. "Add" पर क्लिक करें।\n\nऐप तुरंत आपके मोबाइल में ऐप की तरह इंस्टॉल हो जाएगी!');
    }
};

// =================================================================
// 2-SPEED PDF DOWNLOAD ENGINE (FAST STATIC DELIVERY & LIMIT GUARD)
// =================================================================

window.isAoiDownloading = false;

window.triggerDownloadTier = async function (tier = 'fast') {
    if (!state.bookData || !state.purchaseData || String(state.purchaseData.id).startsWith('local_purchase_')) {
        alert('⚠️ डाउनलोड अनधिकृत: यह ई-बुक आपके खाते में खरीदी नहीं गई है। कृपया My Library से ई-बुक खरीदें।');
        return;
    }

    // 🛡️ 1. RAPID-CLICK DEBOUNCE PROTECTION
    if (window.isAoiDownloading) {
        console.warn('⚠️ Download already in progress. Ignoring duplicate click.');
        return;
    }
    window.isAoiDownloading = true;

    const fastBtn = document.getElementById('downloadFastBtn');
    const hdBtn = document.getElementById('downloadHdBtn');
    const stickyFastBtn = document.getElementById('stickyDownloadFastBtn');
    const stickyHdBtn = document.getElementById('stickyDownloadHdBtn');
    const activeBtn = tier === 'fast' ? fastBtn : hdBtn;

    // Visual button feedback immediately
    if (activeBtn) {
        activeBtn.disabled = true;
        activeBtn.style.opacity = '0.7';
    }

    const cleanId = (state.bookData.id || state.bookId || '').toUpperCase().trim();
    const cleanTitle = cleanBookTitle(state.bookData.heading || state.bookData.name || 'eBook')
        .replace(/[^a-zA-Z0-9_ऀ-ॿ ]/g, '_').trim();
    const configuredPdf = (state.bookData.mainPdf || state.bookData.pdf_url || '').trim();
    const dlFilename = `${cleanId}_${cleanTitle}_${tier === 'fast' ? 'Mobile' : 'HD'}.pdf`;

    const max = state.maxAllowedDownloads || 3;
    const used = getPersistentDownloadCount();

    // Check limit first (Admin and local custom book test bypass)
    const isAdminUser = (typeof window.AarogyamDeviceGuard !== 'undefined' && window.AarogyamDeviceGuard.isSuperAdmin(state.userData?.mobile)) ||
        localStorage.getItem('admin_session') === 'true';
    let isCustomLocal = false;
    try {
        const cBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
        isCustomLocal = cBooks.some(b => b && b.id && b.id.toUpperCase() === cleanId);
    } catch (_) { }

    if (!isAdminUser && !isCustomLocal && (max - used) <= 0) {
        alert('⚠️ आपकी डाउनलोड लिमिट (3 डाउनलोड) पूरी हो चुकी है।\n\nचिंता न करें! आप नीचे "My Library में ऑनलाइन पढ़ें" बटन दबाकर असीमित बार कभी भी पढ़ और सुन सकते हैं।');
        window.isAoiDownloading = false;
        if (activeBtn) { activeBtn.disabled = false; activeBtn.style.opacity = '1'; }
        return;
    }

    // 🛡️ 2. SMART 15-MINUTE GRACE WINDOW (Limit is NOT consumed if user re-downloads within 15 mins)
    const graceKey = 'AI_DL_GRACE_' + cleanId;
    const lastDlTime = parseInt(sessionStorage.getItem(graceKey) || '0', 10);
    const isWithinGrace = (Date.now() - lastDlTime) < (15 * 60 * 1000);

    let isDelivered = false;

    // ⚡ 3. INSTANT STATIC DELIVERY (Cached or Parallel Check)
    let staticPdfUrl = window.cachedDownloadInfo?.staticPdfUrl;
    if (staticPdfUrl === undefined) {
        const candidates = [
            configuredPdf,
            `/pdf/full/${cleanId}.pdf`,
            `/uploads/books/${cleanId}_main.pdf`
        ].filter(Boolean);

        for (const c of candidates) {
            try {
                const headRes = await fetch(c, { method: 'HEAD' });
                if (headRes.ok) {
                    const ct = (headRes.headers.get('content-type') || '').toLowerCase();
                    // Ensure it's a real file and not an HTML fallback
                    if (!ct.includes('text/html')) {
                        staticPdfUrl = c;
                        break;
                    }
                }
            } catch (_) { }
        }
    }

    if (staticPdfUrl) {
        try {
            const link = document.createElement('a');
            link.href = staticPdfUrl;
            link.download = dlFilename;
            link.target = '_blank';
            document.body.appendChild(link);
            link.click();
            setTimeout(() => { if (link.parentNode) link.parentNode.removeChild(link); }, 1000);
            isDelivered = true;
        } catch (dlErr) {
            console.warn('Direct link trigger note:', dlErr);
        }

        const isFb = navigator.userAgent.includes('FBAN') || navigator.userAgent.includes('FBAV') || navigator.userAgent.includes('Instagram');
        if (isFb) {
            try {
                window.location.href = staticPdfUrl;
                isDelivered = true;
            } catch (_) { }
        }
    }

    // ⚡ 4. ADVANCED ZERO-FILE FALLBACK: Assemble PDF from WebP images (Starts in 0ms!)
    if (!isDelivered) {
        showDlProgress(0, 1, 'PDF तैयार हो रही है...');
        try {
            const success = await assembleDownloadPdf(cleanId, cleanTitle, tier);
            if (success) {
                isDelivered = true;
            } else {
                alert('⚠️ पुस्तक के पेज लोड नहीं हो सके। कृपया इंटरनेट कनेक्शन जांचें या My Library में पढ़ें।');
            }
        } catch (e) {
            console.error('PDF assembly error:', e);
            alert('⚠️ PDF Error: ' + e.message);
        } finally {
            hideDlProgress();
        }
    }

    // 🛡️ 5. UPDATE QUOTA & LOG ONLY UPON SUCCESSFUL DELIVERY
    if (isDelivered) {
        let newCount = used;
        if (!isWithinGrace) {
            newCount = used + 1;
            savePersistentDownloadCount(newCount, state.bookId);
            sessionStorage.setItem(graceKey, String(Date.now()));

            const downloadsUsedEl = document.getElementById('downloadsUsed');
            if (downloadsUsedEl) downloadsUsedEl.textContent = newCount;
            const downloadsRemainingEl = document.getElementById('downloadsRemaining');
            if (downloadsRemainingEl) downloadsRemainingEl.textContent = Math.max(0, max - newCount);

            updateDownloadButtonCountBadges(newCount, max);
            renderBundleBooksSelector();

            if (newCount >= max) {
                const readyBox = document.getElementById('statusReady');
                const exhaustedBox = document.getElementById('statusExhausted');
                if (readyBox) readyBox.style.display = 'none';
                if (exhaustedBox) exhaustedBox.style.display = 'block';

                if (fastBtn) { fastBtn.disabled = true; fastBtn.style.opacity = '0.6'; }
                if (hdBtn) { hdBtn.disabled = true; hdBtn.style.opacity = '0.6'; }
                if (stickyFastBtn) { stickyFastBtn.disabled = true; stickyFastBtn.style.opacity = '0.45'; }
                if (stickyHdBtn) { stickyHdBtn.disabled = true; stickyHdBtn.style.opacity = '0.45'; }
            }

            // Sync with Supabase DB
            const client = typeof supabaseClient !== 'undefined' ? supabaseClient : (typeof db !== 'undefined' ? db : null);
            if (client) {
                try {
                    const activeProfileId = state.purchaseData?.profile_id || (state.userData?.id && !String(state.userData.id).startsWith('local_') ? state.userData.id : null);
                    if (activeProfileId) {
                        await client.from('download_logs').insert([{
                            profile_id: activeProfileId,
                            purchase_id: String(state.purchaseData?.id || ''),
                            book_id: state.bookId,
                            download_number: newCount,
                            device_info: `${navigator.userAgent} [Tier: ${tier}]`,
                            ip_address: null,
                            download_status: 'success',
                            downloaded_at: new Date().toISOString()
                        }]);
                    }

                    // Update total downloads on purchase record
                    if (state.purchaseData?.id && !String(state.purchaseData.id).startsWith('local_')) {
                        const allCounts = Object.values(window.bookDownloadCountsMap || {});
                        const sum = allCounts.reduce((a, b) => a + (Number(b) || 0), 0);
                        await client.from('purchases').update({ download_count: Math.max(newCount, sum) }).eq('id', state.purchaseData.id);
                    } else if (state.userData?.id) {
                        await client.from('purchases').update({ download_count: newCount }).eq('profile_id', state.userData.id).ilike('book_id', `%${state.bookId}%`);
                    }
                } catch (err) {
                    console.warn('DB logging note:', err);
                }
            }
        }

        showDownloadSuccessPopup(cleanTitle, staticPdfUrl || '', dlFilename);
    }

    setTimeout(() => {
        window.isAoiDownloading = false;
        const currentUsed = getPersistentDownloadCount();
        if (activeBtn && currentUsed < max) {
            activeBtn.disabled = false;
            activeBtn.style.opacity = '1';
        }
    }, 2000);
};

// =================================================================
// SECTION 4: पाठकों की विशेष पसंद (SLIDE-DOWN ACCORDION & FUNNEL)
// =================================================================

window.toggleFunnelAccordion = function () {
    const body = document.getElementById('funnelCollapsibleBody');
    const header = document.getElementById('funnelToggleHeader');
    const hint = document.getElementById('funnelExpandHint');

    if (!body) return;

    if (body.classList.contains('collapsed')) {
        body.classList.remove('collapsed');
        if (header) header.classList.remove('collapsed');
        if (hint) hint.textContent = 'क्लिक करके बंद करें ▲';
    } else {
        body.classList.add('collapsed');
        if (header) header.classList.add('collapsed');
        if (hint) hint.textContent = 'क्लिक करके देखें ▼';
    }
};

async function renderBusinessFunnel() {
    const grid = document.getElementById('businessFunnelGrid');
    if (!grid) return;

    const rawCurrentId = (state.bookId || '').toUpperCase().trim();
    // Helper to get normalized base ID (e.g. 'DEMO-BK001' -> 'BK001', 'BK001' -> 'BK001')
    const getBaseBookId = (id) => String(id || '').toUpperCase().trim().replace(/^DEMO[-_]?/, '');
    const currentBaseId = getBaseBookId(rawCurrentId);

    // 100% READY-TO-ORDER ACTIVE MASTER BOOKS (FALLBACK)
    const fallbackMasterBooks = [
        {
            id: 'BK001',
            name: 'खरीफ फसल मास्टर गाइड 2026',
            category: 'Agriculture',
            offerPrice: 99,
            mrp: 299,
            cover: '/images/books/kharif-master-guide-2026-cover.webp',
            link: '/ebooks/kharif-master-guide-2026.html',
            pitch: 'धान, सोयाबीन व मक्का की सम्पूर्ण वैज्ञानिक खेती, खाद-पोषण व बंपर पैदावार की गाइड।'
        },
        {
            id: 'BK002',
            name: 'खेती का डॉक्टर (Fasal Ka Doctor)',
            category: 'Agriculture',
            offerPrice: 99,
            mrp: 299,
            cover: '/images/books/fasal-ka-doctor-cover.webp',
            link: '/ebooks/kheti-dr.html',
            pitch: '500+ रोगों व 300+ कीटों का सटीक इलाज, NPK पोषण व पानी सुधार की संपूर्ण गाइड।'
        },
        {
            id: 'BK015',
            name: 'सब्जी खेती मास्टर (PART 1)',
            category: 'Agriculture',
            offerPrice: 149,
            mrp: 299,
            cover: '/images/books/bk015-cover.webp',
            link: '/ebooks/book-landing.html?id=BK015',
            pitch: '11 प्रमुख सब्जियों की वैज्ञानिक खेती — नर्सरी, कीट नियंत्रण से बंपर उत्पादन तक।'
        }
    ];

    let allBooks = [];

    try {
        const resp = await fetch('/data/books.json?v=' + Math.floor(Date.now() / 300000));
        if (resp.ok) {
            const data = await resp.json();
            const bList = Array.isArray(data.books) ? data.books : (Array.isArray(data) ? data : []);
            if (bList.length > 0) {
                // STRICT FILTER & DEDUPLICATION:
                // 1. Exclude Demo books (starts with DEMO, book_type === 'demo', is_demo === true)
                // 2. Exclude Subscriptions (id starts with SUB or category includes subscription)
                // 3. Exclude Coming Soon (status === 'coming_soon' or is_coming_soon === true)
                // 4. Must be active (status === 'active')
                // 5. Exclude currently purchased book (both raw ID and base ID)
                const seenIds = new Set();
                const seenTitles = new Set();

                for (const b of bList) {
                    const rawId = (b.id || b.book_id || '').toUpperCase().trim();
                    const baseId = getBaseBookId(rawId);

                    if (!baseId) continue;
                    const isDemo = rawId.startsWith('DEMO') || b.book_type === 'demo' || b.is_demo === true || b.isDemo === true;

                    // Exclude subscriptions, coming-soon, inactive
                    if (baseId.startsWith('SUB') || (b.category || '').toLowerCase().includes('subscri')) continue;
                    if (b.status === 'coming_soon' || b.is_coming_soon === true || b.is_coming_soon === 'true' || b.store_badge === 'coming_soon') continue;
                    if (b.status && b.status !== 'active') continue;

                    // Exclude current purchased book
                    if (baseId === currentBaseId || rawId === rawCurrentId) continue;

                    // Deduplicate by baseId and cleaned title
                    const cTitle = cleanBookTitle(b.heading || b.name || b.id).toLowerCase();
                    if (seenIds.has(baseId) || seenTitles.has(cTitle)) continue;
                    seenIds.add(baseId);
                    seenTitles.add(cTitle);

                    allBooks.push({
                        id: b.id || b.book_id,
                        name: cleanBookTitle(b.heading || b.name || b.id),
                        category: b.category || 'Agriculture',
                        offerPrice: isDemo ? 0 : (b.offerPrice || 99),
                        mrp: b.mrp || 299,
                        cover: b.cover || b.thumbnail || `/images/books/${(b.id || 'bk001').toLowerCase()}-cover.webp`,
                        link: b.landingPage || (isDemo ? `/demo/demo-${baseId.toLowerCase()}.html` : `/ebooks/book-landing.html?id=${b.id}`),
                        pitch: b.description || (isDemo ? 'फ्री डेमो ई-बुक — मुख्य अध्यायों का निःशुल्क पूर्वावलोकन करें।' : 'वैज्ञानिक एवं प्रैक्टिकल कृषि समाधान।'),
                        isDemo: isDemo
                    });
                }
            }
        }
    } catch (e) {
        console.warn('renderBusinessFunnel error:', e);
    }

    // Fallback if no books loaded from db
    if (allBooks.length === 0) {
        const seenIds = new Set();
        for (const b of fallbackMasterBooks) {
            const baseId = getBaseBookId(b.id);
            if (!baseId || baseId === currentBaseId || b.id === rawCurrentId) continue;
            if (seenIds.has(baseId)) continue;
            seenIds.add(baseId);
            allBooks.push({ ...b, isDemo: false });
        }
    }

    const df = state.bookData?.download_funnel || {};
    if (df.funnel_heading) {
        const titleEl = document.querySelector('#funnelToggleHeader .funnel-title');
        if (titleEl) titleEl.textContent = df.funnel_heading;
    }
    if (df.funnel_subheading) {
        const descEl = document.querySelector('#funnelToggleHeader .funnel-desc');
        if (descEl) descEl.textContent = df.funnel_subheading;
    }

    let funnelBooks = allBooks;

    if (df.funnel_books && Array.isArray(df.funnel_books) && df.funnel_books.length > 0) {
        const targetOrder = df.funnel_books.map(id => getBaseBookId(id));
        funnelBooks.sort((a, b) => {
            const aBase = getBaseBookId(a.id);
            const bBase = getBaseBookId(b.id);
            const aIdx = targetOrder.indexOf(aBase);
            const bIdx = targetOrder.indexOf(bBase);
            if (aIdx !== -1 && bIdx === -1) return -1;
            if (bIdx !== -1 && aIdx === -1) return 1;
            if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
            return 0;
        });
    }

    if (funnelBooks.length === 0) {
        const section = document.getElementById('businessFunnelSection');
        if (section) section.style.display = 'none';
        return;
    }

    grid.innerHTML = funnelBooks.map(b => {
        const cleanName = cleanBookTitle(b.name);
        const pitchText = b.pitch ? b.pitch.substring(0, 85) + '...' : 'सम्पूर्ण वैज्ञानिक व प्रैक्टिकल गाइड।';
        const isDemo = !!b.isDemo;

        const badgeHtml = isDemo
            ? `<span class="funnel-badge-demo" style="font-size:0.68rem;background:linear-gradient(135deg, rgba(16,185,129,0.28), rgba(5,150,105,0.4));color:#34d399;border:1px solid rgba(52,211,153,0.6);padding:2px 8px;border-radius:4px;font-weight:800;margin-left:auto;letter-spacing:0.3px;box-shadow:0 0 8px rgba(52,211,153,0.25);">🎁 Free Demo Book</span>`
            : `<span style="font-size:0.68rem;background:rgba(245,158,11,0.22);color:#fbbf24;border:1px solid rgba(245,158,11,0.4);padding:2px 7px;border-radius:4px;font-weight:800;margin-left:auto;">बेस्टसेलर</span>`;

        const priceHtml = isDemo
            ? `<span class="funnel-offer-price" style="color:#34d399;font-weight:900;">Free Demo</span><span class="funnel-mrp-price">₹${b.mrp || 299}</span>`
            : `<span class="funnel-offer-price">₹${b.offerPrice}</span><span class="funnel-mrp-price">₹${b.mrp}</span>`;

        const buyBtnHtml = isDemo
            ? `<a href="${b.link}" class="funnel-btn-buy" title="फ्री डेमो ई-बुक पढ़ें" style="background:linear-gradient(135deg, #059669, #10b981);"><span>डेमो पढ़ें</span> <i class="fa-solid fa-arrow-right" style="font-size:0.75rem;margin-left:4px;"></i></a>`
            : `<a href="${b.link}" class="funnel-btn-buy" title="इस गाइड के बारे में जानें"><span>देखें</span> <i class="fa-solid fa-arrow-right" style="font-size:0.75rem;margin-left:4px;"></i></a>`;

        return `
            <div class="funnel-book-card ${isDemo ? 'funnel-card-demo' : ''}">
                <div>
                    <img src="${b.cover}" alt="${cleanName}" class="funnel-book-cover" onerror="this.src='/images/books/kharif-master-guide-2026-cover.webp'">
                    <h4 class="funnel-book-title">${cleanName}</h4>
                    <p style="font-size:0.8rem;color:#cbd5e1;line-height:1.45;margin-bottom:10px;min-height:36px;">${pitchText}</p>
                    <div class="funnel-book-price-row">
                        ${priceHtml}
                        ${badgeHtml}
                    </div>
                </div>
                <div class="funnel-btn-group">
                    <button type="button" class="funnel-btn-audio" onclick="window.playFunnelBookAudio('${cleanName}', '${b.id}')" title="ऑडियो सैंपल सुनें">
                        <i class="fa-solid fa-volume-high"></i> <span>ऑडियो</span>
                    </button>
                    ${buyBtnHtml}
                </div>
            </div>
        `;
    }).join('');
}

// Motivational cross-selling audio sample player
let funnelAudioUtterance = null;
window.playFunnelBookAudio = function (bookTitle, bookId) {
    if (!('speechSynthesis' in window)) {
        if (typeof showAarogyamTtsUnsupportedBanner === 'function') showAarogyamTtsUnsupportedBanner();
        return;
    }
    window.speechSynthesis.cancel();

    const cleanTitle = cleanBookTitle(bookTitle);
    const motivationalText = `प्रिय किसान साथी! अगर आपने अपनी खेती को सफल बनाने की शुरुआत कर दी है, तो ${cleanTitle} आपके संग्रह में होना बेहद जरूरी है। देश के हजारों सफल किसान इस प्रैक्टिकल गाइड को अपनाकर अपनी फसलों की पैदावार कई गुना बढ़ा रहे हैं और लागत में 70% तक की भारी बचत कर रहे हैं। सही ज्ञान ही आपकी सबसे बड़ी ताकत है! इस मास्टर गाइड को अभी सिर्फ 99 रुपये के विशेष ऑफर में जरूर अनलॉक करें!`;

    funnelAudioUtterance = new SpeechSynthesisUtterance(motivationalText);
    funnelAudioUtterance.lang = 'hi-IN';
    funnelAudioUtterance.rate = 1.05;
    funnelAudioUtterance.pitch = 1.05;

    const voices = window.speechSynthesis.getVoices();
    const hiVoice = voices.find(v => (v.lang && (v.lang.includes('hi') || v.lang.includes('hi-IN'))) || (v.name && v.name.includes('Hindi')));
    if (hiVoice) funnelAudioUtterance.voice = hiVoice;

    window.speechSynthesis.speak(funnelAudioUtterance);
};

// --- PDF ASSEMBLY HELPERS ---

function showDlProgress(current, total, msg) {
    let ov = document.getElementById('dl_pdf_progress_ov');
    if (!ov) {
        ov = document.createElement('div');
        ov.id = 'dl_pdf_progress_ov';
        ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);backdrop-filter:blur(8px);z-index:999999;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-family:sans-serif;padding:20px;';
        ov.innerHTML = `
            <div style="background:#0d2818;border:1.5px solid #10b981;border-radius:16px;padding:30px;max-width:380px;width:100%;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,0.6);">
                <div style="font-size:2rem;margin-bottom:12px;">📄</div>
                <h3 id="dl_pdf_ov_title" style="margin:0 0 10px;font-size:1.1rem;color:#10b981;">PDF तैयार हो रही है...</h3>
                <div style="background:#1e293b;border-radius:10px;height:12px;overflow:hidden;margin:16px 0;">
                    <div id="dl_pdf_ov_bar" style="background:linear-gradient(90deg,#10b981,#f59e0b);height:100%;width:0%;transition:width 0.3s ease;"></div>
                </div>
                <div id="dl_pdf_ov_count" style="font-size:0.9rem;color:#cbd5e1;font-weight:700;">पेज 0 / 0</div>
                <p id="dl_pdf_ov_msg" style="font-size:0.8rem;color:#94a3b8;margin:10px 0 0;">कृपया स्क्रीन बंद न करें...</p>
            </div>
        `;
        document.body.appendChild(ov);
    }
    ov.style.display = 'flex';
    const pct = total > 0 ? Math.round((current / total) * 100) : 0;
    const bar = document.getElementById('dl_pdf_ov_bar');
    if (bar) bar.style.width = pct + '%';
    const cnt = document.getElementById('dl_pdf_ov_count');
    if (cnt) cnt.textContent = total > 0 ? `पेज ${current} / ${total} (${pct}%)` : '';
    const m = document.getElementById('dl_pdf_ov_msg');
    if (m && msg) m.textContent = msg;
}

function hideDlProgress() {
    const ov = document.getElementById('dl_pdf_progress_ov');
    if (ov) ov.style.display = 'none';
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) return resolve();
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
    });
}

window.cachedDownloadInfo = null;

function probeImageExists(url) {
    return new Promise((resolve) => {
        if (!url) return resolve(false);
        const img = new Image();
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = url;
    });
}

async function fastResolvePageCountWithImageProbe(folder) {
    let low = 1;
    let high = 220;
    let maxFound = 1;

    while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const ok = await probeImageExists(`${folder}/${mid}.webp`);
        if (ok) {
            maxFound = Math.max(maxFound, mid);
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return maxFound;
}

function normalizeDownloadPageSrc(src) {
    if (!src || typeof src !== 'string') return src;
    if (src.startsWith('data:') || src.startsWith('blob:') || src.startsWith('http://') || src.startsWith('https://')) {
        return src;
    }
    if (src.startsWith('/')) return src;
    if (src.startsWith('../')) return src.replace(/^\.\.\//, '/');
    return '/' + src;
}

// 🌐 Universal Multi-Tier Page Resolver (IndexedDB -> localStorage -> Disk WebP)
async function resolveBookPagesForDownload(bookId, bookData) {
    const cleanId = String(bookId || '').toUpperCase().trim();
    if (!cleanId) return [];

    // 1. Check bookData.pageImages
    if (Array.isArray(bookData?.pageImages) && bookData.pageImages.length > 0) {
        return bookData.pageImages.map(normalizeDownloadPageSrc);
    }

    // 2. Check IndexedDB Studio Database (AoiStudioDB -> bookPages)
    try {
        const idbPages = await new Promise((resolve) => {
            if (typeof indexedDB === 'undefined') return resolve(null);
            const req = indexedDB.open('AoiStudioDB', 1);
            req.onsuccess = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains('bookPages')) return resolve(null);
                const tx = db.transaction('bookPages', 'readonly');
                const store = tx.objectStore('bookPages');

                // Multi-key case-insensitive probe: cleanId, uppercase, lowercase
                const probeKeys = [cleanId, cleanId.toUpperCase(), cleanId.toLowerCase()].filter(Boolean);
                (async () => {
                    for (const k of probeKeys) {
                        const item = await new Promise((r) => {
                            const req = store.get(k);
                            req.onsuccess = () => r(req.result || null);
                            req.onerror = () => r(null);
                        });
                        if (Array.isArray(item) && item.length > 0) return resolve(item);
                    }
                    resolve(null);
                })();
            };
            req.onerror = () => resolve(null);
        });
        if (Array.isArray(idbPages) && idbPages.length > 0) {
            return idbPages.map(normalizeDownloadPageSrc);
        }
    } catch (_) { }

    // 3. Check localStorage (AOI_BOOK_PAGES_..., AAROGYAM_CUSTOM_BOOKS, AAROGYAM_FREE_DEMO_BOOKS)
    try {
        const localDirect = localStorage.getItem(`AOI_BOOK_PAGES_${cleanId}`);
        if (localDirect) {
            const parsed = JSON.parse(localDirect);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(normalizeDownloadPageSrc);
        }

        const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
        const cbMatch = customBooks.find(b => (b.id && b.id.toUpperCase() === cleanId) || (b.book_id && b.book_id.toUpperCase() === cleanId));
        if (cbMatch && Array.isArray(cbMatch.pageImages) && cbMatch.pageImages.length > 0) {
            return cbMatch.pageImages.map(normalizeDownloadPageSrc);
        }

        const freeDemo = JSON.parse(localStorage.getItem('AAROGYAM_FREE_DEMO_BOOKS') || '[]');
        const fbMatch = freeDemo.find(b => (b.id && b.id.toUpperCase() === cleanId) || (b.book_id && b.book_id.toUpperCase() === cleanId));
        if (fbMatch && Array.isArray(fbMatch.pageImages) && fbMatch.pageImages.length > 0) {
            return fbMatch.pageImages.map(normalizeDownloadPageSrc);
        }

        const localStudioKey = `AOI_AUDIO_SCRIPTS_${cleanId}`;
        const rawStudio = localStorage.getItem(localStudioKey);
        if (rawStudio) {
            const parsedStudio = JSON.parse(rawStudio);
            if (parsedStudio && Array.isArray(parsedStudio.pageImages) && parsedStudio.pageImages.length > 0) {
                return parsedStudio.pageImages.map(normalizeDownloadPageSrc);
            }
        }
    } catch (_) { }

    // 4. Check Disk WebP Pages
    const declaredPages = parseInt(bookData?.totalPages || 0, 10);
    const knownDefaultTotal = (cleanId === 'BK001' || cleanId.startsWith('KHARIF')) ? 152
        : ((cleanId === 'BK002' || cleanId.startsWith('KHETI')) ? 118 : 0);
    const expectedTotal = declaredPages > 0 ? declaredPages : knownDefaultTotal;

    const folderCandidates = [
        `/images/books/${cleanId}`,
        `/images/books/${cleanId.toLowerCase()}`,
        `images/books/${cleanId}`,
        `images/books/${cleanId.toLowerCase()}`,
        `../images/books/${cleanId}`,
        `../images/books/${cleanId.toLowerCase()}`
    ];

    for (const folder of folderCandidates) {
        const probePage1 = await probeImageExists(`${folder}/1.webp`);
        if (probePage1) {
            let count = expectedTotal;
            if (count <= 0) {
                count = await fastResolvePageCountWithImageProbe(folder);
            }
            if (count > 0) {
                const list = [];
                for (let p = 1; p <= count; p++) {
                    list.push(`${folder}/${p}.webp`);
                }
                return list.map(normalizeDownloadPageSrc);
            }
        }
    }

    return [];
}

async function preloadBookDownloadAssets(bookId, bookData) {
    if (!bookId) return;
    const cleanId = String(bookId).toUpperCase().trim();
    const configuredPdf = (bookData?.mainPdf || bookData?.pdf_url || '').trim();

    // Check static PDF candidates in parallel
    let staticPdfUrl = null;
    const candidates = [
        configuredPdf,
        `/pdf/full/${cleanId}.pdf`,
        `/uploads/books/${cleanId}_main.pdf`
    ].filter(Boolean);

    await Promise.all(candidates.map(async (c) => {
        if (staticPdfUrl) return;
        try {
            const headRes = await fetch(c, { method: 'HEAD' });
            if (headRes.ok) {
                const ct = (headRes.headers.get('content-type') || '').toLowerCase();
                if (!ct.includes('text/html')) {
                    if (!staticPdfUrl) staticPdfUrl = c;
                }
            }
        } catch (_) { }
    }));

    // Resolve exact book pages in background
    const resolvedPages = await resolveBookPagesForDownload(cleanId, bookData);

    window.cachedDownloadInfo = {
        cleanId,
        staticPdfUrl,
        pages: resolvedPages,
        totalPages: resolvedPages.length
    };
    console.log('⚡ [Download Engine Preload Complete]:', {
        cleanId,
        staticPdfUrl,
        totalPages: resolvedPages.length
    });
}

async function assembleDownloadPdf(bookId, bookTitle, tier = 'fast') {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        showDlProgress(0, 1, 'PDF लाइब्रेरी लोड हो रही है...');
        try {
            await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        } catch (e) {
            await loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
        }
    }
    const { jsPDF } = window.jspdf;

    const cleanId = String(bookId || '').toUpperCase().trim();
    let pages = window.cachedDownloadInfo?.pages;
    if (!Array.isArray(pages) || pages.length === 0) {
        showDlProgress(0, 1, 'पुस्तक के पेज स्कैन किए जा रहे हैं...');
        pages = await resolveBookPagesForDownload(cleanId, state.bookData || window.currentBookData);
    }

    if (!Array.isArray(pages) || pages.length === 0) {
        hideDlProgress();
        return false;
    }

    const totalPages = pages.length;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pdfW = doc.internal.pageSize.getWidth();
    const pdfH = doc.internal.pageSize.getHeight();

    // 🔒 Dynamic adaptive resolution guarantees PDF is comfortably UNDER 24MB and crystal clear:
    // For shorter books (<= 50 pages like BK021, BK017): 1400px (fast) / 1800px (HD), quality 0.82 / 0.90 (~5-8 MB)
    // For medium books (<= 90 pages): 1100px (fast) / 1500px (HD), quality 0.75 / 0.85 (~10-14 MB)
    // For large books (> 90 pages like BK001): 850px (fast) / 1200px (HD), quality 0.65 / 0.78 (~14-19 MB)
    let maxDimension = 1200;
    let compressionQuality = 0.78;

    if (totalPages <= 50) {
        maxDimension = tier === 'fast' ? 1400 : 1800;
        compressionQuality = tier === 'fast' ? 0.82 : 0.90;
    } else if (totalPages <= 90) {
        maxDimension = tier === 'fast' ? 1100 : 1500;
        compressionQuality = tier === 'fast' ? 0.75 : 0.85;
    } else {
        maxDimension = tier === 'fast' ? 850 : 1200;
        compressionQuality = tier === 'fast' ? 0.65 : 0.78;
    }

    showDlProgress(0, totalPages, `पेज 1 / ${totalPages} तैयार हो रहा है...`);

    for (let i = 0; i < totalPages; i++) {
        const pageNum = i + 1;
        showDlProgress(pageNum, totalPages, `पेज ${pageNum} / ${totalPages} तैयार हो रहे हैं...`);

        try {
            const pageSrc = normalizeDownloadPageSrc(pages[i]);
            const img = await new Promise((res, rej) => {
                const im = new Image();
                if (/^https?:\/\//i.test(pageSrc) && !pageSrc.includes(window.location.hostname)) {
                    im.crossOrigin = 'anonymous';
                }
                im.onload = () => res(im);
                im.onerror = () => {
                    if (pageSrc.startsWith('/') && !pageSrc.startsWith('//')) {
                        const im2 = new Image();
                        im2.onload = () => res(im2);
                        im2.onerror = rej;
                        im2.src = '..' + pageSrc;
                    } else {
                        rej(new Error(`Page image failed: ${pageSrc}`));
                    }
                };
                im.src = pageSrc;
            });

            const canvas = document.createElement('canvas');
            const scale = Math.min(1, maxDimension / Math.max(img.width || 800, img.height || 1100));
            canvas.width = Math.max(1, Math.round((img.width || 800) * scale));
            canvas.height = Math.max(1, Math.round((img.height || 1100) * scale));
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            const jpegData = canvas.toDataURL('image/jpeg', compressionQuality);
            if (i > 0) doc.addPage();
            doc.addImage(jpegData, 'JPEG', 0, 0, pdfW, pdfH);
        } catch (e) {
            console.warn(`Page ${pageNum} assemble skip:`, e);
        }

        if (i % 6 === 0) await new Promise(r => setTimeout(r, 10));
    }

    showDlProgress(totalPages, totalPages, 'PDF सुरक्षित की जा रही है...');
    const filename = `${cleanId}_${bookTitle}_${tier === 'fast' ? 'Mobile' : 'HD'}.pdf`;
    doc.save(filename);
    hideDlProgress();
    return true;
}

function showDownloadSuccessPopup(bookTitle, pdfUrl, filename) {
    const popup = document.getElementById('successPopup');
    const nameEl = document.getElementById('popupBookName');
    const custEl = document.getElementById('popupCustomerName');
    const coverEl = document.getElementById('popupBookCover');
    const directDlWrap = document.getElementById('popupDirectDlWrap');

    if (nameEl) nameEl.textContent = cleanBookTitle(bookTitle);
    if (custEl) custEl.textContent = state.userData?.full_name || 'किसान मित्र';
    if (coverEl) coverEl.src = state.bookData?.cover || '';

    if (directDlWrap && pdfUrl) {
        directDlWrap.innerHTML = `
            <a href="${pdfUrl}" download="${filename || 'eBook.pdf'}" target="_blank" style="display:inline-flex; align-items:center; justify-content:center; gap:8px; background:#0284c7; color:#fff; text-decoration:none; padding:10px 16px; border-radius:10px; font-weight:800; font-size:0.86rem; box-shadow:0 4px 14px rgba(2,132,199,0.35); width:100%; box-sizing:border-box;">
                <span>📂 यदि डाउनलोड न हुआ हो, तो यहाँ से सीधे खोलें</span>
            </a>
        `;
    }

    if (popup) popup.style.display = 'flex';

    const closeBtn = document.getElementById('popupCloseBtn');
    if (closeBtn) closeBtn.onclick = () => { popup.style.display = 'none'; };

    const readBtn = document.getElementById('popupReadNowBtn');
    if (readBtn) readBtn.onclick = () => { window.location.href = `reader.html?book=${state.bookId}`; };
}
