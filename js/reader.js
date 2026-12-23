/* =================================================================
    AAROGYAM INDIA - EBOOK READER ENGINE (FINAL V1 FIXED)
================================================================= */

// PDF.js Worker Configuration
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let aoiPdfDoc = null;
let aoiPageNum = 1;
let aoiPageRendering = false;
let aoiPageNumPending = null;
let aoiScale = 1.2; // Default Zoom Scale
let aoiTotalPages = 0;
let aoiBookId = "";
let aoiCurrentBookData = null;

// DOM Elements
const aoiCanvas = document.getElementById('pdfCanvas');
const aoiCtx = aoiCanvas.getContext('2d');
const progressFill = document.getElementById('progressFill');
const topProgressBar = document.getElementById('topProgressBar');
const bookHeading = document.getElementById('bookHeading');
const headerPageInfo = document.getElementById('headerPageInfo');
const headerPercentInfo = document.getElementById('headerPercentInfo');
const pageInfoDisplay = document.getElementById('pageInfoDisplay');
const pageSlider = document.getElementById('pageSlider');
const loadingIndicator = document.getElementById('loadingIndicator');
const loaderBookTitle = document.getElementById('loaderBookTitle');
const pdfErrorScreen = document.getElementById('pdfErrorScreen');
const accessDeniedModal = document.getElementById('accessDeniedModal');
const continueReadingModal = document.getElementById('continueReadingModal');
const lastSavedPageText = document.getElementById('lastSavedPageText');
const watermarkUser = document.getElementById('watermarkUser');

function getReaderSupabaseClient() {
    if (typeof window !== "undefined") {
        if (window.dbClient && typeof window.dbClient.from === "function") return window.dbClient;
        if (window.supabase && typeof window.supabase.from === "function") return window.supabase;
    }
    if (typeof db !== "undefined" && db && typeof db.from === "function") return db;
    if (typeof supabaseClient !== "undefined" && supabaseClient && typeof supabaseClient.from === "function") return supabaseClient;
    return null;
}

function setReaderAccessState(state) {
    if (typeof window === "undefined") return;
    window.__AAROGYAM_READER_GUARD = true;
    window.__AAROGYAM_READER_ACCESS = state;
    if (state === "denied") {
        try {
            if (window.aoiAudioBookEngine && typeof window.aoiAudioBookEngine.stop === "function") {
                window.aoiAudioBookEngine.stop();
            }
            const abBar = document.getElementById("audioBookBar");
            if (abBar) {
                abBar.classList.remove("open");
                abBar.style.display = "none";
            }
            const floatAudio = document.getElementById("floatingAudioTrigger");
            if (floatAudio) floatAudio.style.display = "none";
        } catch (_) {}
    }
    if (state === "granted" || state === "denied") {
        try {
            window.dispatchEvent(new CustomEvent("aarogyam:readerAccessResolved", {
                detail: { granted: state === "granted" }
            }));
        } catch (_) {}
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    console.log("====================================");
    console.log("AAROGYAM INDIA READER SYSTEM START");
    console.log("====================================");

    setReaderAccessState("pending");

    const urlParams = new URLSearchParams(window.location.search);
    aoiBookId = (urlParams.get("book") || urlParams.get("id") || "BK001").trim();

    console.log("Target Book ID:", aoiBookId);

    try {
        await verifyUserAccessAndSession(aoiBookId);
    } catch (err) {
        console.error("Reader Initialization Error:", err);
        setReaderAccessState("denied");
        showErrorScreen();
    }
});

// =======================================================
// SESSION & PURCHASE VERIFICATION
// =======================================================
async function verifyUserAccessAndSession(targetBookId) {
    let attempts = 0;
    while (!getReaderSupabaseClient() && attempts < 10) {
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
    }

    let userId = null;
    let userIdentifier = "User";

    const sessionManager = (typeof V1_SESSION !== "undefined") ? V1_SESSION : window.V1_SESSION;
    const currentUser = sessionManager && typeof sessionManager.getCurrentUser === "function" 
        ? sessionManager.getCurrentUser() 
        : null;

    let storedAiUser = null;
    try {
        storedAiUser = JSON.parse(localStorage.getItem("AI_USER") || localStorage.getItem("AI_PROFILE") || localStorage.getItem("UCAS_USER") || "null");
    } catch (_) {}

    let storedAiSession = null;
    try {
        storedAiSession = JSON.parse(localStorage.getItem("AI_SESSION") || "null");
    } catch (_) {}

    const urlSearch = new URLSearchParams(window.location.search);
    const rawMobile = (currentUser && (currentUser.mobile || currentUser.phone)) ||
        (storedAiUser && (storedAiUser.mobile || storedAiUser.phone)) ||
        (storedAiSession && (storedAiSession.mobile || storedAiSession.phone)) ||
        localStorage.getItem("aim_user_mobile") ||
        localStorage.getItem("user_mobile") ||
        localStorage.getItem("user_phone") ||
        localStorage.getItem("aarogyam_user_phone") ||
        localStorage.getItem("SAKHI_USER_PHONE") ||
        urlSearch.get("mobile") || "";
    const cleanMobile = String(rawMobile).replace(/\D/g, "").slice(-10);

    if (currentUser) {
        userId = currentUser.id || (storedAiUser && storedAiUser.id) || (storedAiSession && (storedAiSession.userId || storedAiSession.user_id)) || null;
        userIdentifier = currentUser.email || currentUser.mobile || cleanMobile || (userId ? String(userId).substring(0, 8) : "User");
    } else if (storedAiUser) {
        userId = storedAiUser.id || (storedAiSession && (storedAiSession.userId || storedAiSession.user_id)) || localStorage.getItem("user_id") || localStorage.getItem("profile_id") || null;
        userIdentifier = storedAiUser.email || cleanMobile || (userId ? String(userId).substring(0, 8) : "User");
    } else if (cleanMobile.length === 10) {
        userId = (storedAiSession && (storedAiSession.userId || storedAiSession.user_id)) || localStorage.getItem("user_id") || localStorage.getItem("profile_id") || null;
        userIdentifier = cleanMobile;
    }

    if (watermarkUser) watermarkUser.textContent = userIdentifier;

    let jsonBooks = [];
    try {
        const res = await fetch("../data/books.json?v=" + Date.now());
        if (res.ok) {
            const json = await res.json();
            jsonBooks = json.books || [];
        }
    } catch (e) {
        console.warn("books.json fetch note:", e);
    }

    const mergeBookData = (catalogBook, storedBook) => {
        const merged = { ...catalogBook, ...storedBook };
        if (catalogBook?.hasWebpPages === true) {
            merged.hasWebpPages = true;
            merged.pageImagesPath = catalogBook.pageImagesPath;
            merged.totalPages = catalogBook.totalPages;
        }
        return merged;
    };

    // Merge custom books & studio free demo books
    try {
        const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
        if (Array.isArray(customBooks)) {
            customBooks.forEach(cb => {
                const idx = jsonBooks.findIndex(x => x && x.id && x.id.toUpperCase() === cb.id.toUpperCase());
                if (idx >= 0) jsonBooks[idx] = mergeBookData(jsonBooks[idx], cb);
                else jsonBooks.push(cb);
            });
        }
    } catch (e) {}

    try {
        const freeDemoBooks = JSON.parse(localStorage.getItem('AAROGYAM_FREE_DEMO_BOOKS') || '[]');
        if (Array.isArray(freeDemoBooks)) {
            freeDemoBooks.forEach(fb => {
                const idx = jsonBooks.findIndex(x => x && x.id && x.id.toUpperCase() === fb.id.toUpperCase());
                if (idx >= 0) jsonBooks[idx] = mergeBookData(jsonBooks[idx], fb);
                else jsonBooks.push(fb);
            });
        }
    } catch (e) {}

    // Merge Landing Pages (for sample_preview images and demo_reader_pages)
    try {
        let resLp = await fetch("../data/universal-book-landing-pages.json?v=" + Date.now());
        if (!resLp || !resLp.ok) resLp = await fetch("/data/universal-book-landing-pages.json?v=" + Date.now());
        if (resLp && resLp.ok) {
            const jsonLp = await resLp.json();
            const lpList = jsonLp.bookLandingPages || [];
            lpList.forEach(lp => {
                if (!lp || !lp.id) return;
                const idx = jsonBooks.findIndex(x => x && x.id && x.id.toUpperCase() === lp.id.toUpperCase());
                const previewImgList = (lp.sample_preview && Array.isArray(lp.sample_preview.pages) && lp.sample_preview.pages.length > 0)
                    ? lp.sample_preview.pages.map(p => typeof p === 'object' ? p.image : p).filter(Boolean)
                    : (lp.demoImages || []);
                const normalized = {
                    ...lp,
                    id: lp.id.toUpperCase(),
                    heading: lp.hero?.title || lp.heading || lp.id,
                    name: lp.hero?.title || lp.name || lp.id,
                    demo_reader_pages: lp.demo_reader_pages || lp.demoPages || '',
                    demoImages: previewImgList.length > 0 ? previewImgList : (jsonBooks[idx]?.demoImages || []),
                    targetMainBook: lp.targetMainBook || lp.id.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '') || 'BK001'
                };
                if (idx >= 0) jsonBooks[idx] = mergeBookData(jsonBooks[idx], normalized);
                else jsonBooks.push(normalized);
            });
        }
    } catch (e) {}

    try {
        const localLp = JSON.parse(localStorage.getItem('AAROGYAM_BOOK_LANDING_PAGES') || '[]');
        if (Array.isArray(localLp)) {
            localLp.forEach(lp => {
                if (!lp || !lp.id) return;
                const idx = jsonBooks.findIndex(x => x && x.id && x.id.toUpperCase() === lp.id.toUpperCase());
                const previewImgList = (lp.sample_preview && Array.isArray(lp.sample_preview.pages) && lp.sample_preview.pages.length > 0)
                    ? lp.sample_preview.pages.map(p => typeof p === 'object' ? p.image : p).filter(Boolean)
                    : (lp.demoImages || []);
                const curServerPages = jsonBooks[idx]?.demo_reader_pages || '';
                const normalized = {
                    ...lp,
                    id: lp.id.toUpperCase(),
                    heading: lp.hero?.title || lp.heading || lp.id,
                    name: lp.hero?.title || lp.name || lp.id,
                    demo_reader_pages: (curServerPages && curServerPages.length >= (lp.demo_reader_pages || '').length) ? curServerPages : (lp.demo_reader_pages || lp.demoPages || curServerPages),
                    demoImages: previewImgList.length > 0 ? previewImgList : (jsonBooks[idx]?.demoImages || []),
                    targetMainBook: lp.targetMainBook || lp.id.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '') || 'BK001'
                };
                if (idx >= 0) jsonBooks[idx] = mergeBookData(jsonBooks[idx], normalized);
                else jsonBooks.push(normalized);
            });
        }
    } catch (e) {}

    // 📖 Merge custom books created in Audio Studio
    try {
        const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
        if (Array.isArray(customBooks)) {
            customBooks.forEach(cb => {
                if (!cb || !cb.id) return;
                const idx = jsonBooks.findIndex(x => x && x.id && x.id.toUpperCase() === cb.id.toUpperCase());
                const normalized = {
                    ...cb,
                    id: cb.id.toUpperCase(),
                    heading: cb.hero?.title || cb.heading || cb.title || cb.name || cb.id,
                    name: cb.hero?.title || cb.name || cb.title || cb.heading || cb.id,
                    demo_reader_pages: cb.demo_reader_pages || cb.demoPages || '',
                    targetMainBook: cb.targetMainBook || cb.id.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '') || 'BK001'
                };
                if (idx >= 0) jsonBooks[idx] = mergeBookData(jsonBooks[idx], normalized);
                else jsonBooks.push(normalized);
            });
        }
    } catch (e) {}

    const targetKey = String(targetBookId).toUpperCase();
    aoiCurrentBookData = jsonBooks.find(b => 
        (b.id && b.id.toUpperCase() === targetKey) || 
        (b.book_id && b.book_id.toUpperCase() === targetKey) ||
        (b.slug && b.slug.toLowerCase() === String(targetBookId).toLowerCase())
    );

    const canonicalBookId = (aoiCurrentBookData?.id || (targetKey.includes('KHARIF') ? 'BK001' : (targetKey.includes('KHETI') ? 'BK002' : targetKey))).toUpperCase();
    aoiBookId = canonicalBookId;
    window.aoiBookId = canonicalBookId;

    // Fallback if not found: create a fallback book object so reader never throws 404
    if (!aoiCurrentBookData) {
        aoiCurrentBookData = {
            id: canonicalBookId,
            heading: `Aarogyam India eBook (${canonicalBookId})`,
            name: `Aarogyam India eBook (${canonicalBookId})`,
            demoImages: [
                '../images/books/kharif-master-guide-2026-preview-01.webp',
                '../images/books/kharif-master-guide-2026-preview-02.webp',
                '../images/books/kharif-master-guide-2026-preview-03.webp',
                '../images/books/kharif-master-guide-2026-preview-04.webp'
            ],
            targetMainBook: canonicalBookId === 'BK002' ? 'BK002' : 'BK001',
            isDemo: false,
            readEnabled: true
        };
    }
    window.aoiCurrentBookData = aoiCurrentBookData;

    const urlParams = new URLSearchParams(window.location.search);
    const isDemoMode = urlParams.get("demo") === "1" || 
                       Boolean(aoiCurrentBookData.isDemo) || 
                       aoiCurrentBookData.type === 'demo' || 
                       aoiCurrentBookData.type === 'bonus_free' || 
                       Boolean(aoiCurrentBookData.isBonus) || 
                       canonicalBookId.startsWith('DEMO') || 
                       canonicalBookId.startsWith('BONUS') || 
                       canonicalBookId.startsWith('FREE');

    let isUserPurchased = false;
    let _buyNudgeTimer = null;

    function showFloatingBuyNudge() {
        if (_buyNudgeTimer) {
            clearTimeout(_buyNudgeTimer);
            _buyNudgeTimer = null;
        }
        const buyNudge = document.getElementById('aiFloatingBuyNudge');
        if (buyNudge) {
            buyNudge.style.display = 'flex';
            buyNudge.classList.remove('nudge-hidden');
        }
    }

    function hideFloatingBuyNudge(scheduleReappear = true) {
        const buyNudge = document.getElementById('aiFloatingBuyNudge');
        if (buyNudge) {
            buyNudge.classList.add('nudge-hidden');
        }
        if (_buyNudgeTimer) {
            clearTimeout(_buyNudgeTimer);
            _buyNudgeTimer = null;
        }
        if (scheduleReappear) {
            // User requirement: "cross karne me 10 sec me fir aa jaye"
            _buyNudgeTimer = setTimeout(() => {
                showFloatingBuyNudge();
            }, 10000);
        }
    }

    function setupFloatingBuyNudge(checkoutUrl, bookPrice) {
        let buyNudge = document.getElementById('aiFloatingBuyNudge');
        if (!buyNudge) {
            buyNudge = document.createElement('div');
            buyNudge.id = 'aiFloatingBuyNudge';
            buyNudge.className = 'ai-floating-buy-nudge';
            buyNudge.innerHTML = `
                <a href="${checkoutUrl}" class="ai-buy-nudge-link">
                    <span class="nudge-pulse-dot">⚡</span>
                    <span class="nudge-text">इस शानदार बुक को अभी खरीदें (मात्र ₹${bookPrice})</span>
                    <span class="nudge-arrow">👉</span>
                </a>
                <button type="button" class="nudge-close-btn" id="closeBuyNudgeBtn" title="बंद करें" aria-label="बंद करें">&times;</button>
            `;
            document.body.appendChild(buyNudge);

            buyNudge.querySelector('#closeBuyNudgeBtn')?.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                hideFloatingBuyNudge(true);
            });
        } else {
            const link = buyNudge.querySelector('.ai-buy-nudge-link');
            if (link) link.href = checkoutUrl;
            const txt = buyNudge.querySelector('.nudge-text');
            if (txt) txt.textContent = `इस शानदार बुक को अभी खरीदें (मात्र ₹${bookPrice})`;
        }
        showFloatingBuyNudge();
    }

    window.showFloatingBuyNudge = showFloatingBuyNudge;
    window.hideFloatingBuyNudge = hideFloatingBuyNudge;

    const bookTitle = aoiCurrentBookData.heading || aoiCurrentBookData.name || "Aarogyam India eBook";
    if (bookHeading) bookHeading.textContent = bookTitle + (isDemoMode ? " (Demo)" : "");
    if (loaderBookTitle) loaderBookTitle.textContent = bookTitle;

    // Sticky Top Bar for Demo / Bonus Mode
    if (isDemoMode) {
        document.body.classList.add('demo-mode');
        if (watermarkUser) watermarkUser.textContent = "Free Demo Preview";
        const targetMain = aoiCurrentBookData.targetMainBook || (canonicalBookId === 'BK002' ? 'BK002' : 'BK001');
        const parentBook = jsonBooks.find(b => b && b.id && b.id.toUpperCase() === String(targetMain).toUpperCase());
        const bookPrice = aoiCurrentBookData.offerPrice || parentBook?.offerPrice || 99;
        const checkoutUrl = `/ebooks/checkout.html?product=${encodeURIComponent(targetMain)}`;
        
        let demoBar = document.getElementById('demoReaderStickyBar');
        if (!demoBar) {
            demoBar = document.createElement('div');
            demoBar.id = 'demoReaderStickyBar';
            demoBar.style.cssText = "background:linear-gradient(135deg, #0f172a, #1e293b);border-bottom:1.5px solid #f59e0b;padding:4px 10px;display:flex;flex-direction:column;gap:3px;z-index:9999;box-shadow:0 3px 10px rgba(0,0,0,0.4);flex-shrink:0;";
            
            // Robust extraction of video demo links (supports videos array, video object, or parent book)
            const extractVList = (src) => {
                if (!src) return [];
                if (Array.isArray(src.videos) && src.videos.length > 0) return src.videos;
                if (src.video) {
                    if (Array.isArray(src.video)) return src.video;
                    if (typeof src.video === 'string' && src.video.trim()) return [{ title: '🎥 वीडियो डेमो', url: src.video.trim() }];
                    if (typeof src.video === 'object') {
                        const u = src.video.youtube_url || src.video.url || src.video.link;
                        if (u) return [{ title: src.video.title || '🎥 वीडियो डेमो', url: u }];
                    }
                }
                if (src.youtube_url || src.video_url) {
                    return [{ title: '🎥 वीडियो डेमो', url: src.youtube_url || src.video_url }];
                }
                return [];
            };

            let videos = extractVList(aoiCurrentBookData);
            if (videos.length === 0 && parentBook) {
                videos = extractVList(parentBook);
            }
            const hasVideos = videos.length > 0;

            demoBar.innerHTML = `
                <!-- Line 1: [FREE DEMO] + [🎬 वीडियो देखें] + [⚡ पूरी किताब खरीदें (₹${bookPrice})] -->
                <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px;box-sizing:border-box;">
                    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                        <span style="background:linear-gradient(135deg, #f59e0b, #d97706);color:#000;font-size:0.7rem;font-weight:900;padding:2px 7px;border-radius:4px;letter-spacing:0.3px;white-space:nowrap;display:inline-flex;align-items:center;gap:3px;">
                            <span>✨</span> FREE DEMO
                        </span>
                        ${hasVideos ? `
                        <button type="button" id="readerVideoBtn" style="background:#ef4444;color:#fff;border:none;border-radius:5px;padding:3px 8px;font-size:0.75rem;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;box-shadow:0 2px 6px rgba(239,68,68,0.35);">
                            <span>🎬</span> <span>वीडियो देखें</span>
                        </button>` : ''}
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                        <a href="${checkoutUrl}" style="background:#16a34a;color:#fff;text-decoration:none;padding:3px 10px;border-radius:5px;font-size:0.75rem;font-weight:800;box-shadow:0 2px 6px rgba(22,163,74,0.35);display:inline-flex;align-items:center;gap:4px;white-space:nowrap;">
                            <span>⚡</span> <span>पूरी किताब खरीदें (₹${bookPrice})</span>
                        </a>
                    </div>
                </div>

                <!-- Line 2: Slim Clickable Notification Box leading to Checkout -->
                <a href="${checkoutUrl}" style="display:flex;align-items:center;justify-content:center;text-align:center;width:100%;text-decoration:none;background:rgba(245, 158, 11, 0.12);border:1px dashed #f59e0b;border-radius:4px;padding:2.5px 6px;color:#fde68a;font-size:0.72rem;font-weight:700;cursor:pointer;gap:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2;box-sizing:border-box;">
                    <span>⚡ यह निःशुल्क डेमो है • सम्पूर्ण मुख्य पुस्तक मात्र ₹${bookPrice} में खरीदें <span style="color:#38bdf8;text-decoration:underline;">(यहाँ क्लिक करें 👉)</span></span>
                </a>
            `;
            document.body.prepend(demoBar);

            if (hasVideos) {
                document.getElementById('readerVideoBtn')?.addEventListener('click', (e) => {
                    e.preventDefault();
                    window.openBookVideoModal(bookTitle, videos);
                });
            }
        }
    } else {
        if (aoiCurrentBookData.readEnabled === false) {
            setReaderAccessState("denied");
            accessDeniedModal.style.display = "flex";
            return;
        }

        let hasAccess = false;
        const isAdmin = (typeof window.AarogyamDeviceGuard !== 'undefined' && window.AarogyamDeviceGuard.isSuperAdmin(cleanMobile || userIdentifier)) ||
                        localStorage.getItem('admin_session') === 'true';

        const isFreeBook = !!(aoiCurrentBookData?.isFree || aoiCurrentBookData?.is_free || aoiCurrentBookData?.price === 0 || aoiCurrentBookData?.offerPrice === 0 || aoiCurrentBookData?.category === 'फ्री ई-बुक' || canonicalBookId.startsWith('FREE'));

        let isLocalCustomBook = false;
        let hasLocalStudioData = false;
        try {
            const cbList = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
            isLocalCustomBook = cbList.some(b => b && b.id && b.id.toUpperCase() === canonicalBookId);
            if (localStorage.getItem(`AOI_BOOK_PAGES_${canonicalBookId}`) || localStorage.getItem(`AOI_AUDIO_SCRIPTS_${canonicalBookId}`)) {
                hasLocalStudioData = true;
            }
        } catch (_) {}

        const isTestPreview = urlParams.get('test') === '1' || urlParams.get('preview') === '1' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

        const extractBookIdsFromRow = (rawBookId) => String(rawBookId || '')
            .split(',')
            .map(s => s.trim().toUpperCase())
            .filter(Boolean);

        const isValidPaymentStatus = (st) => {
            if (!st) return true;
            const norm = String(st).toLowerCase().trim();
            return norm === 'success' || norm === 'paid' || norm === 'completed';
        };

        if (isAdmin || isFreeBook || isLocalCustomBook || hasLocalStudioData || isTestPreview) {
            hasAccess = true;
            isUserPurchased = true;
        } else if (userId || cleanMobile.length === 10) {
            const activeDb = getReaderSupabaseClient();
            const cacheScope = cleanMobile.length === 10 ? cleanMobile : String(userId);
            const sessionCacheKey = 'AI_PURCHASED_BOOKS_' + cacheScope;

            try {
                // 1. Check verified session cache first
                const sessionCached = JSON.parse(sessionStorage.getItem(sessionCacheKey) || '[]');
                if (Array.isArray(sessionCached) && sessionCached.some(id => extractBookIdsFromRow(id).includes(canonicalBookId))) {
                    hasAccess = true;
                    isUserPurchased = true;
                }

                // 2. Check my-library / download local purchase cache synced for logged-in user
                if (!hasAccess) {
                    const localPurchases = JSON.parse(
                        localStorage.getItem('AI_PURCHASES') ||
                        localStorage.getItem('purchases') ||
                        localStorage.getItem('aarogyam_purchases') ||
                        '[]'
                    );
                    if (Array.isArray(localPurchases)) {
                        const matchedLocal = localPurchases.some(p =>
                            p && isValidPaymentStatus(p.payment_status) &&
                            extractBookIdsFromRow(p.book_id || p.id).includes(canonicalBookId)
                        );
                        if (matchedLocal) {
                            hasAccess = true;
                            isUserPurchased = true;
                        }
                    }
                }

                // 3. Query Supabase source of truth (all profiles matching mobile + userId + order/payment ID, expanding bundles)
                if (!hasAccess && activeDb) {
                    const profileIds = [];
                    if (userId && !String(userId).startsWith('UID_') && !String(userId).startsWith('local_usr_')) {
                        profileIds.push(userId);
                    }

                    if (cleanMobile.length === 10) {
                        const { data: profRows } = await activeDb
                            .from("profiles")
                            .select("id, full_name, mobile, share_id, is_active")
                            .or(`mobile.eq.${cleanMobile},mobile.eq.+91${cleanMobile},mobile.eq.91${cleanMobile}`);
                        if (Array.isArray(profRows) && profRows.length > 0) {
                            profRows.forEach(p => {
                                if (p && p.id && !profileIds.includes(p.id)) profileIds.push(p.id);
                            });
                            // Heal local login session if browser had mobile without full profile UUID/name
                            const primaryProf = profRows[0];
                            if (primaryProf && (!storedAiUser || !storedAiUser.id || String(storedAiUser.id).startsWith("UID_"))) {
                                try {
                                    if (typeof createLoginSession === "function") {
                                        createLoginSession(primaryProf);
                                    } else {
                                        localStorage.setItem("AI_USER", JSON.stringify(primaryProf));
                                        localStorage.setItem("AI_PROFILE", JSON.stringify(primaryProf));
                                        localStorage.setItem("aim_user_mobile", cleanMobile);
                                        if (primaryProf.full_name) localStorage.setItem("aim_user_name", primaryProf.full_name);
                                    }
                                    if (watermarkUser) {
                                        watermarkUser.textContent = primaryProf.email || cleanMobile || primaryProf.full_name || userIdentifier;
                                    }
                                } catch (_) {}
                            }
                        }
                    }

                    const unlockedSet = new Set(Array.isArray(sessionCached) ? sessionCached.map(x => String(x).toUpperCase().trim()) : []);

                    if (profileIds.length > 0) {
                        const { data: purRows, error: purErr } = await activeDb
                            .from("purchases")
                            .select("id, profile_id, book_id, payment_status")
                            .in("profile_id", profileIds);

                        if (!purErr && Array.isArray(purRows)) {
                            purRows.forEach(row => {
                                if (row && isValidPaymentStatus(row.payment_status)) {
                                    extractBookIdsFromRow(row.book_id).forEach(bid => unlockedSet.add(bid));
                                }
                            });
                        }
                    }

                    // Fallback by order_id or payment_id in URL (just like download.js)
                    if (!unlockedSet.has(canonicalBookId)) {
                        const orderId = urlParams.get("order_id") || urlParams.get("order");
                        const paymentId = urlParams.get("payment_id") || urlParams.get("payment");
                        if (orderId) {
                            const { data: ordRow } = await activeDb
                                .from("purchases")
                                .select("id, book_id, payment_status")
                                .eq("order_id", orderId)
                                .limit(1)
                                .maybeSingle();
                            if (ordRow && isValidPaymentStatus(ordRow.payment_status)) {
                                extractBookIdsFromRow(ordRow.book_id).forEach(bid => unlockedSet.add(bid));
                            }
                        }
                        if (!unlockedSet.has(canonicalBookId) && paymentId) {
                            const { data: payRow } = await activeDb
                                .from("purchases")
                                .select("id, book_id, payment_status")
                                .eq("payment_id", paymentId)
                                .limit(1)
                                .maybeSingle();
                            if (payRow && isValidPaymentStatus(payRow.payment_status)) {
                                extractBookIdsFromRow(payRow.book_id).forEach(bid => unlockedSet.add(bid));
                            }
                        }
                    }

                    if (unlockedSet.size > 0) {
                        sessionStorage.setItem(sessionCacheKey, JSON.stringify(Array.from(unlockedSet)));
                    }

                    if (unlockedSet.has(canonicalBookId)) {
                        hasAccess = true;
                        isUserPurchased = true;
                    }
                }
            } catch(e) {
                console.warn("Purchase verification error:", e);
            }
        }

        if (!hasAccess) {
            setReaderAccessState("denied");
            const deniedModal = document.getElementById("accessDeniedModal");
            const isSessionMissing = !userId && cleanMobile.length !== 10;
            if (deniedModal) {
                deniedModal.innerHTML = `
                    <div class="modal-box" style="text-align:center; padding: 28px 20px;">
                        <div style="font-size:2.8rem; margin-bottom:10px;">${isSessionMissing ? '📲' : '🔒'}</div>
                        <h2 style="color:#ef4444; font-size:1.2rem; font-weight:900; margin-bottom:10px;">
                            ${isSessionMissing ? 'लॉगिन सेशन आवश्यक है (Login Required)' : 'ई-बुक सुरक्षित है (Access Locked)'}
                        </h2>
                        <p style="color:#475569; font-size:0.9rem; margin-bottom:16px; line-height:1.5;">
                            ${isSessionMissing
                                ? `आपने जिस मोबाइल नंबर से <strong>${bookTitle}</strong> खरीदी है, कृपया यहाँ दर्ज करके लॉगिन करें:`
                                : `आपने यह ई-बुक (<strong>${bookTitle}</strong>) अभी तक नहीं खरीदी है या आपका लॉगिन सत्र अलग है (${cleanMobile || 'Guest'})।`}
                        </p>
                        <div style="margin-bottom:14px; text-align:left;">
                            <input type="tel" id="readerInlineLoginMob" maxlength="10" inputmode="numeric" value="${cleanMobile}" placeholder="10 अंकों का रजिस्टर्ड मोबाइल नंबर दर्ज करें"
                                style="width:100%; padding:11px 12px; border:1.5px solid #cbd5e1; border-radius:8px; font-size:0.95rem; font-weight:700; box-sizing:border-box; margin-bottom:8px; outline:none;" />
                            <button type="button" id="readerInlineLoginBtn" style="width:100%; background:#2563eb; color:#fff; border:none; padding:11px; border-radius:8px; font-weight:800; font-size:0.92rem; cursor:pointer;">
                                🔓 मोबाइल नंबर से लॉगिन कर अनलॉक करें
                            </button>
                            <div id="readerInlineLoginMsg" style="font-size:0.8rem; margin-top:6px; font-weight:700; min-height:16px;"></div>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:10px;">
                            <a href="/ebooks/checkout.html?product=${encodeURIComponent(canonicalBookId)}" style="background:#16a34a; color:#fff; text-decoration:none; padding:12px; border-radius:8px; font-weight:800; font-size:0.95rem;">
                                🛒 अभी खरीदें (Buy Now)
                            </a>
                            <a href="/ebooks/my-library.html" style="background:#0f172a; color:#94a3b8; text-decoration:none; padding:10px; border-radius:8px; font-weight:700; font-size:0.85rem;">
                                📚 My Library में जाएं
                            </a>
                        </div>
                    </div>
                `;
                deniedModal.style.display = "flex";

                const inlineBtn = document.getElementById("readerInlineLoginBtn");
                const inlineInp = document.getElementById("readerInlineLoginMob");
                const inlineMsg = document.getElementById("readerInlineLoginMsg");
                if (inlineBtn && inlineInp) {
                    inlineBtn.addEventListener("click", async () => {
                        const enteredMob = String(inlineInp.value || "").replace(/\D/g, "").slice(-10);
                        if (enteredMob.length !== 10) {
                            if (inlineMsg) { inlineMsg.style.color = "#dc2626"; inlineMsg.textContent = "कृपया सही 10 अंकों का मोबाइल नंबर डालें।"; }
                            return;
                        }
                        inlineBtn.disabled = true;
                        inlineBtn.textContent = "⏳ जाँच हो रही है...";
                        try {
                            const activeDb = getReaderSupabaseClient();
                            if (!activeDb) throw new Error("डेटाबेस कनेक्शन तैयार नहीं है।");
                            const { data: profs, error: pErr } = await activeDb
                                .from("profiles")
                                .select("id, full_name, mobile, email, share_id, referral_code, is_active, created_at")
                                .or(`mobile.eq.${enteredMob},mobile.eq.+91${enteredMob},mobile.eq.91${enteredMob}`)
                                .order("is_active", { ascending: false })
                                .order("created_at", { ascending: true })
                                .limit(1);
                            if (pErr || !profs || !profs.length) {
                                if (inlineMsg) { inlineMsg.style.color = "#dc2626"; inlineMsg.textContent = "यह मोबाइल नंबर रजिस्टर्ड नहीं मिला।"; }
                                inlineBtn.disabled = false;
                                inlineBtn.textContent = "🔓 मोबाइल नंबर से लॉगिन कर अनलॉक करें";
                                return;
                            }
                            const prof = profs[0];
                            try {
                                sessionStorage.clear();
                                localStorage.removeItem("AI_PURCHASES");
                                localStorage.removeItem("purchases");
                            } catch (_) {}
                            if (typeof createLoginSession === "function") {
                                createLoginSession(prof);
                            } else {
                                localStorage.setItem("AI_USER", JSON.stringify(prof));
                                localStorage.setItem("AI_PROFILE", JSON.stringify(prof));
                                localStorage.setItem("aim_user_mobile", enteredMob);
                                if (prof.full_name) localStorage.setItem("aim_user_name", prof.full_name);
                            }
                            window.location.reload();
                        } catch (loginErr) {
                            if (inlineMsg) { inlineMsg.style.color = "#dc2626"; inlineMsg.textContent = loginErr.message || "लॉगिन त्रुटि हुई, पुनः प्रयास करें।"; }
                            inlineBtn.disabled = false;
                            inlineBtn.textContent = "🔓 मोबाइल नंबर से लॉगिन कर अनलॉक करें";
                        }
                    });
                }
            }
            return;
        }
    }

    setReaderAccessState("granted");

    // Floating Buy Nudge Pill - Sirf Demo Book me dikhega, Main Book me nahi
    if (isDemoMode && !isUserPurchased) {
        const targetMain = aoiCurrentBookData.targetMainBook || 
            (canonicalBookId ? canonicalBookId.replace(/^(DEMO_|DEMO-|BONUS_|BONUS-|FREE_|FREE-)/i, '') : 'BK001') || 'BK001';
        const parentBook = jsonBooks.find(b => b && b.id && b.id.toUpperCase() === String(targetMain).toUpperCase());
        const bookPrice = aoiCurrentBookData.offerPrice || parentBook?.offerPrice || 99;
        const checkoutUrl = `/ebooks/checkout.html?product=${encodeURIComponent(targetMain)}`;
        setupFloatingBuyNudge(checkoutUrl, bookPrice);
    }

    // Check for WebP / Image Pages first (Smart HD Fast Engine)
    let pageImages = null;

    if (isDemoMode) {
        // 0. FIRST PRIORITY: Dedicated pages assembled in Audio Studio for this book (canonicalBookId)
        let studioPages = null;
        if (aoiCurrentBookData.pageImages && Array.isArray(aoiCurrentBookData.pageImages) && aoiCurrentBookData.pageImages.length > 0) {
            studioPages = aoiCurrentBookData.pageImages;
        }
        if (!studioPages || !studioPages.length) {
            try {
                studioPages = await loadPagesFromIndexedDb(canonicalBookId);
            } catch (e) {}
        }
        if (!studioPages || !studioPages.length) {
            try {
                const localPages = localStorage.getItem(`AOI_BOOK_PAGES_${canonicalBookId}`);
                if (localPages) {
                    const parsed = JSON.parse(localPages);
                    if (Array.isArray(parsed) && parsed.length > 0) studioPages = parsed;
                }
            } catch (e) {}
        }
        // In Demo Mode, DO NOT load all 152 pages of the main book.
        // Studio custom pages for demo mode must be explicitly configured or fall through to demo_reader_pages.

        if (studioPages && studioPages.length > 0) {
            // Audio Studio has configured dedicated pages for this book.
            // Decoupled from landing page: changes on landing page will NEVER delete reader pages!
            pageImages = studioPages.map(img => {
                if (typeof img !== 'string') return img;
                return img.startsWith('/') ? ('..' + img) : (img.startsWith('http') || img.startsWith('data:') || img.startsWith('..') ? img : ('../' + img));
            });
            window.aoiSourcePageMap = pageImages.map((_, i) => i + 1);
        } else {
            // SECOND PRIORITY (FALLBACK): Landing page previews or allowed pages
            const allowedPagesParam = (urlParams.get("pages") || aoiCurrentBookData.demo_reader_pages || aoiCurrentBookData.demoPages || '').trim();
            const targetMain = (aoiCurrentBookData.targetMainBook || (canonicalBookId.replace(/^(DEMO_|DEMO-|BONUS_|BONUS-|FREE_|FREE-)/i, '')) || (canonicalBookId === 'BK002' ? 'BK002' : 'BK001')).toUpperCase();
            
            let parsedPageNumbers = [];
            if (allowedPagesParam) {
                allowedPagesParam.split(/[,;]+/).forEach(part => {
                    const clean = part.trim();
                    if (clean.includes('-')) {
                        const [s, e] = clean.split('-').map(x => parseInt(x.trim(), 10));
                        if (!isNaN(s) && !isNaN(e) && s <= e) {
                            for (let p = s; p <= e; p++) {
                                if (!parsedPageNumbers.includes(p)) parsedPageNumbers.push(p);
                            }
                        }
                    } else {
                        const num = parseInt(clean, 10);
                        if (!isNaN(num) && !parsedPageNumbers.includes(num)) {
                            parsedPageNumbers.push(num);
                        }
                    }
                });
            }

            const targetParentBook = jsonBooks.find(b => b && b.id && b.id.toUpperCase() === targetMain);
            let rawPreviewImages = [];
            if (aoiCurrentBookData.demoImages && Array.isArray(aoiCurrentBookData.demoImages) && aoiCurrentBookData.demoImages.length > 0) {
                rawPreviewImages = aoiCurrentBookData.demoImages;
            } else if (aoiCurrentBookData.demo_images && Array.isArray(aoiCurrentBookData.demo_images) && aoiCurrentBookData.demo_images.length > 0) {
                rawPreviewImages = aoiCurrentBookData.demo_images;
            } else if (aoiCurrentBookData.sample_preview && Array.isArray(aoiCurrentBookData.sample_preview.pages) && aoiCurrentBookData.sample_preview.pages.length > 0) {
                rawPreviewImages = aoiCurrentBookData.sample_preview.pages.map(p => typeof p === 'object' ? p.image : p).filter(Boolean);
            } else if (targetParentBook) {
                if (targetParentBook.demo_images && Array.isArray(targetParentBook.demo_images) && targetParentBook.demo_images.length > 0) {
                    rawPreviewImages = targetParentBook.demo_images;
                } else if (targetParentBook.demoImages && Array.isArray(targetParentBook.demoImages) && targetParentBook.demoImages.length > 0) {
                    rawPreviewImages = targetParentBook.demoImages;
                } else if (targetParentBook.sample_preview && Array.isArray(targetParentBook.sample_preview.pages)) {
                    rawPreviewImages = targetParentBook.sample_preview.pages.map(p => typeof p === 'object' ? p.image : p).filter(Boolean);
                }
            }

            let combinedImages = [];
            let sourceMap = [];

            // 1. Add preview gallery images configured in builder
            if (rawPreviewImages && rawPreviewImages.length > 0) {
                rawPreviewImages.forEach((img, idx) => {
                    if (img && typeof img === 'string') {
                        const cleanPath = img.startsWith('/') ? ('..' + img) : (img.startsWith('http') || img.startsWith('data:') || img.startsWith('..') ? img : ('../' + img));
                        if (!combinedImages.includes(cleanPath)) {
                            combinedImages.push(cleanPath);
                            sourceMap.push(idx + 1);
                        }
                    }
                });
            }

            // 2. Also add selected main book pages from parsedPageNumbers without duplicates
            if (parsedPageNumbers.length > 0) {
                parsedPageNumbers.forEach(p => {
                    const pagePath = `../images/books/${targetMain}/${p}.webp`;
                    if (!combinedImages.includes(pagePath)) {
                        combinedImages.push(pagePath);
                        sourceMap.push(p);
                    }
                });
            } else if (combinedImages.length === 0 && aoiCurrentBookData.pageImages && Array.isArray(aoiCurrentBookData.pageImages) && aoiCurrentBookData.pageImages.length > 0) {
                // Priority 3: First 5 pages from book page images
                aoiCurrentBookData.pageImages.slice(0, 5).forEach((img, idx) => {
                    const cleanPath = img.startsWith('/') ? ('..' + img) : (img.startsWith('http') || img.startsWith('data:') || img.startsWith('..') ? img : ('../' + img));
                    combinedImages.push(cleanPath);
                    sourceMap.push(idx + 1);
                });
            } else if (combinedImages.length === 0) {
                // Fallback: first 5 pages of target main book
                [1, 2, 3, 4, 5].forEach(p => {
                    combinedImages.push(`../images/books/${targetMain}/${p}.webp`);
                    sourceMap.push(p);
                });
            }

            pageImages = combinedImages;
            window.aoiSourcePageMap = sourceMap;
        }
    } else {
        // MAIN BOOK MODE: load FULL book pages (152 pages for BK001, 118 pages for BK002, etc.)
        if (aoiCurrentBookData.pageImages && Array.isArray(aoiCurrentBookData.pageImages) && aoiCurrentBookData.pageImages.length > 0) {
            pageImages = aoiCurrentBookData.pageImages;
        }

        // Check IndexedDB Studio Cache
        if (!pageImages || !pageImages.length) {
            try {
                pageImages = await loadPagesFromIndexedDb(canonicalBookId);
            } catch (e) {}
        }

        if (!pageImages || !pageImages.length) {
            const localPagesKey = `AOI_BOOK_PAGES_${canonicalBookId}`;
            const localStudioKey = `AOI_AUDIO_SCRIPTS_${canonicalBookId}`;
            try {
                const rawPages = localStorage.getItem(localPagesKey);
                if (rawPages) pageImages = JSON.parse(rawPages);
                else {
                    const rawStudio = localStorage.getItem(localStudioKey);
                    if (rawStudio) {
                        const parsedStudio = JSON.parse(rawStudio);
                        if (parsedStudio && parsedStudio.pageImages && parsedStudio.pageImages.length) {
                            pageImages = parsedStudio.pageImages;
                        }
                    }
                }
            } catch (e) {}
        }

        // Check if book has hasWebpPages flag or totalPages in repository
        if (!pageImages || !pageImages.length) {
            const defaultTotal = canonicalBookId === 'BK001' ? 152 : (canonicalBookId === 'BK002' ? 118 : 0);
            const total = aoiCurrentBookData.totalPages || defaultTotal;
            const basePath = aoiCurrentBookData.pageImagesPath || `images/books/${canonicalBookId}`;
            if ((aoiCurrentBookData.hasWebpPages || canonicalBookId === 'BK001' || canonicalBookId === 'BK002') && total > 0) {
                pageImages = [];
                for (let i = 1; i <= total; i++) {
                    pageImages.push(`../${basePath}/${i}.webp`);
                }
            } else {
                // Probe static WebP image in repository
                try {
                    const probeRes = await fetch(`../images/books/${canonicalBookId}/1.webp`, { method: 'HEAD' });
                    if (probeRes.ok) {
                        const count = total > 0 ? total : (canonicalBookId === 'BK001' ? 152 : (canonicalBookId === 'BK002' ? 118 : 100));
                        pageImages = [];
                        for (let i = 1; i <= count; i++) {
                            pageImages.push(`../images/books/${canonicalBookId}/${i}.webp`);
                        }
                    }
                } catch (e) {}
            }
        }
    }

    if (pageImages && pageImages.length > 0) {
        // Normalize paths so relative links (e.g. images/books/BK001/1.webp) correctly resolve relative to /ebooks/reader.html
        pageImages = pageImages.map(img => {
            if (typeof img !== 'string') return img;
            if (img.startsWith('data:') || img.startsWith('blob:') || img.startsWith('http://') || img.startsWith('https://')) return img;
            if (img.startsWith('../')) return img;
            if (img.startsWith('/')) return '..' + img;
            return '../' + img;
        });
        console.log("⚡ Fast HD Image Engine Activated. Total Pages:", pageImages.length);
        initImageModeReader(pageImages);
    } else {
        console.log("📄 Standard PDF Engine Activated for:", targetBookId);
        const fallbackPdf = isDemoMode 
            ? (aoiCurrentBookData.demoPdf || `/pdf/sample/${canonicalBookId}-demo.pdf`)
            : (aoiCurrentBookData.mainPdf || `/pdf/full/${targetBookId}.pdf`);
        loadPdfFile(fallbackPdf);
    }
}

function loadPagesFromIndexedDb(bookId) {
    return new Promise((resolve) => {
        try {
            const req = indexedDB.open('AoiStudioDB', 1);
            req.onsuccess = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains('bookPages')) return resolve(null);
                const tx = db.transaction('bookPages', 'readonly');
                const store = tx.objectStore('bookPages');
                const cleanId = String(bookId || '').trim();

                const r1 = store.get(cleanId);
                r1.onsuccess = () => {
                    if (Array.isArray(r1.result) && r1.result.length > 0) return resolve(r1.result);
                    const r2 = store.get(cleanId.toUpperCase());
                    r2.onsuccess = () => {
                        if (Array.isArray(r2.result) && r2.result.length > 0) return resolve(r2.result);
                        const r3 = store.get(cleanId.toLowerCase());
                        r3.onsuccess = () => {
                            if (Array.isArray(r3.result) && r3.result.length > 0) return resolve(r3.result);
                            resolve(null);
                        };
                        r3.onerror = () => resolve(null);
                    };
                    r2.onerror = () => resolve(null);
                };
                r1.onerror = () => resolve(null);
            };
            req.onerror = () => resolve(null);
        } catch (err) {
            resolve(null);
        }
    });
}

// =======================================================
// FAST HD IMAGE MODE READER (WEBP / PNG / ZERO-CRASH)
// =======================================================
let aoiPageImagesList = null;

function initImageModeReader(images) {
    aoiPageImagesList = images;
    aoiTotalPages = images.length;
    window.aoiPageImagesList = aoiPageImagesList;
    window.aoiTotalPages = aoiTotalPages;
    window.aoiCurrentBookData = aoiCurrentBookData;

    if (!window.aoiSourcePageMap || window.aoiSourcePageMap.length !== aoiTotalPages) {
        window.aoiSourcePageMap = images.map((_, i) => i + 1);
    }

    if (pageSlider) pageSlider.max = aoiTotalPages;

    let savedData = JSON.parse(localStorage.getItem("AOI_READ_PROGRESS") || "{}");
    let savedPage = savedData[aoiBookId] || 1;

    if (savedPage > 1 && savedPage <= aoiTotalPages) {
        if (lastSavedPageText) lastSavedPageText.textContent = `Page ${savedPage}`;
        if (continueReadingModal) continueReadingModal.style.display = "flex";

        document.getElementById("confirmContinueBtn").onclick = () => {
            continueReadingModal.style.display = "none";
            initReaderAtPage(savedPage);
        };

        document.getElementById("startAgainBtn").onclick = () => {
            continueReadingModal.style.display = "none";
            initReaderAtPage(1);
        };
    } else {
        initReaderAtPage(1);
    }
}

// =======================================================
// LOAD PDF VIA PDF.JS (ROBUST MULTI-PATH FALLBACK)
// =======================================================
function loadPdfFile(pdfUrl) {
    // Generate candidate paths
    let primaryPath = pdfUrl;
    let fallbackPath = pdfUrl.startsWith('/') ? ('..' + pdfUrl) : ('../' + pdfUrl);
    if (pdfUrl.startsWith('../')) {
        fallbackPath = pdfUrl.replace(/^\.\.\//, '/');
    }

    console.log("Loading PDF primary attempt:", primaryPath);

    function attemptLoad(urlToTry, isFallback = false) {
        pdfjsLib.getDocument(urlToTry).promise.then(pdfDoc_ => {
            aoiPdfDoc = pdfDoc_;
            aoiTotalPages = aoiPdfDoc.numPages;
            window.aoiPdfDoc = aoiPdfDoc;
            window.aoiTotalPages = aoiTotalPages;
            window.aoiCurrentBookData = aoiCurrentBookData;
            console.log("PDF Loaded Successfully from", urlToTry, "Total Pages:", aoiTotalPages);

            if (pageSlider) pageSlider.max = aoiTotalPages;

            let savedData = JSON.parse(localStorage.getItem("AOI_READ_PROGRESS") || "{}");
            let savedPage = savedData[aoiBookId] || 1;

            if (savedPage > 1 && savedPage <= aoiTotalPages) {
                if (lastSavedPageText) lastSavedPageText.textContent = `Page ${savedPage}`;
                if (continueReadingModal) continueReadingModal.style.display = "flex";

                document.getElementById("confirmContinueBtn").onclick = () => {
                    continueReadingModal.style.display = "none";
                    initReaderAtPage(savedPage);
                };

                document.getElementById("startAgainBtn").onclick = () => {
                    continueReadingModal.style.display = "none";
                    initReaderAtPage(1);
                };
            } else {
                initReaderAtPage(1);
            }

        }).catch(err => {
            console.warn(`PDF load failed for [${urlToTry}]:`, err);
            if (!isFallback) {
                console.log("Retrying with fallback path:", fallbackPath);
                attemptLoad(fallbackPath, true);
            } else {
                console.error("All PDF load paths failed.");
                showErrorScreen();
            }
        });
    }

    attemptLoad(primaryPath);
}

function initReaderAtPage(startPage) {
    aoiPageNum = startPage;
    window.aoiPageNum = aoiPageNum;
    renderPage(aoiPageNum);
    if (loadingIndicator) loadingIndicator.style.display = "none";
}

// =======================================================
// RENDER SINGLE PAGE (HYBRID WEBP IMAGE & PDF CANVAS)
// =======================================================
function renderPage(num) {
    const pageImgEl = document.getElementById('pageImage');

    // Case 1: Fast HD WebP Image Mode
    if (aoiPageImagesList && aoiPageImagesList.length > 0) {
        aoiPageRendering = false;
        num = Math.max(1, Math.min(aoiPageImagesList.length, parseInt(num) || 1));
        if (aoiCanvas) aoiCanvas.style.display = 'none';
        if (pageImgEl) {
            pageImgEl.style.display = 'block';
            let imgSrc = aoiPageImagesList[num - 1];
            if (imgSrc && typeof imgSrc === 'string' && !imgSrc.startsWith('data:') && !imgSrc.includes('?v=')) {
                const bookVer = aoiCurrentBookData?.version || aoiCurrentBookData?.updated_at || '2026';
                imgSrc += (imgSrc.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(bookVer);
            }
            pageImgEl.onerror = () => {
                pageImgEl.onerror = null;
                if (imgSrc && imgSrc.includes('?v=')) {
                    pageImgEl.src = imgSrc.split('?')[0];
                }
            };
            pageImgEl.src = imgSrc;
            
            const container = document.getElementById('canvasContainer');
            if (aoiScale === 1.2) {
                pageImgEl.style.transform = 'none';
                if (container) container.style.overflow = 'hidden';
            } else {
                pageImgEl.style.transform = `scale(${aoiScale / 1.2})`;
                pageImgEl.style.transformOrigin = 'center center';
                if (container) container.style.overflow = 'auto';
            }
            pageImgEl.style.transition = 'transform 0.15s ease';

            // Instant Background Preload next/prev pages
            if (num < aoiTotalPages && aoiPageImagesList[num]) {
                const preloadNext = new Image();
                preloadNext.src = aoiPageImagesList[num];
            }
            if (num > 1 && aoiPageImagesList[num - 2]) {
                const preloadPrev = new Image();
                preloadPrev.src = aoiPageImagesList[num - 2];
            }
        }
        updateUIControls(num);
        saveProgress(num);
        return;
    }

    // Case 2: PDF Mode via PDF.js
    if (!aoiPdfDoc) return;
    if (pageImgEl) pageImgEl.style.display = 'none';
    if (aoiCanvas) aoiCanvas.style.display = 'block';

    aoiPageRendering = true;
    
    aoiPdfDoc.getPage(num).then(page => {
        const container = document.getElementById('readerContainer');
        const availableHeight = container ? container.clientHeight - 20 : window.innerHeight - 150;
        const availableWidth = container ? container.clientWidth - 20 : window.innerWidth - 40;

        const unscaledViewport = page.getViewport({ scale: 1.0 });
        
        let hScale = availableHeight / unscaledViewport.height;
        let wScale = availableWidth / unscaledViewport.width;
        let autoScale = Math.min(hScale, wScale);
        
        // Base scale for fitting the page, including user zoom.
        const baseScale = autoScale * (aoiScale / 1.2);
        
        // Get the viewport at this base scale.
        const viewport = page.getViewport({ scale: baseScale });

        const devicePixelRatio = window.devicePixelRatio || 1;

        // Set the canvas backing store size to be higher resolution.
        aoiCanvas.width = viewport.width * devicePixelRatio;
        aoiCanvas.height = viewport.height * devicePixelRatio;

        // Set the canvas display size.
        aoiCanvas.style.width = `${viewport.width}px`;
        aoiCanvas.style.height = `${viewport.height}px`;
        
        // Create a new viewport for rendering, scaled up by the device pixel ratio.
        const renderViewport = page.getViewport({ scale: baseScale * devicePixelRatio });

        // Disable image smoothing to get crisper text and vectors.
        aoiCtx.imageSmoothingEnabled = false;

        const renderContext = {
            canvasContext: aoiCtx,
            viewport: renderViewport
        };

        if (window._activePdfRenderTask && typeof window._activePdfRenderTask.cancel === 'function') {
            try { window._activePdfRenderTask.cancel(); } catch (_) {}
        }
        const renderTask = page.render(renderContext);
        window._activePdfRenderTask = renderTask;

        renderTask.promise.then(() => {
            aoiPageRendering = false;
            if (aoiPageNumPending !== null) {
                renderPage(aoiPageNumPending);
                aoiPageNumPending = null;
            }
        }).catch(err => {
            console.warn("Render task error/cancelled:", err);
            aoiPageRendering = false;
            if (aoiPageNumPending !== null) {
                renderPage(aoiPageNumPending);
                aoiPageNumPending = null;
            }
        });
    }).catch(err => {
        console.warn("PDF getPage error:", err);
        aoiPageRendering = false;
        if (aoiPageNumPending !== null) {
            renderPage(aoiPageNumPending);
            aoiPageNumPending = null;
        }
    });

    updateUIControls(num);
    saveProgress(num);
}

function queueRenderPage(num) {
    if (aoiPageImagesList && aoiPageImagesList.length > 0) {
        aoiPageRendering = false;
        renderPage(num);
    } else if (aoiPageRendering) {
        aoiPageNumPending = num;
    } else {
        renderPage(num);
    }
}

// Centralized Page Change and Audio Synchronization
let _audioSyncDebounceTimer = null;
function syncAudioEngineWithPage(immediate = false) {
    clearTimeout(_audioSyncDebounceTimer);
    const doSync = () => {
        if (window.aoiAudioBookEngine) {
            const barOpen = document.getElementById('audioBookBar')?.classList.contains('open');
            if (window.aoiAudioBookEngine.isPlaying || barOpen) {
                window.aoiAudioBookEngine.playCurrentPage();
            }
        }
    };
    if (immediate) {
        doSync();
    } else {
        _audioSyncDebounceTimer = setTimeout(doSync, 150);
    }
}

function changePage(targetPage, syncAudio = true, immediateAudio = true) {
    targetPage = Math.max(1, Math.min(aoiTotalPages || 1, parseInt(targetPage) || 1));
    if (aoiPageNum === targetPage && !syncAudio) return;
    
    aoiPageNum = targetPage;
    window.aoiPageNum = aoiPageNum;
    if (typeof resetZoomAndPan === 'function') resetZoomAndPan(false);
    if (typeof resetImmersiveTimer === 'function') resetImmersiveTimer();
    if (typeof showFloatingBuyNudge === 'function' && typeof isDemoMode !== 'undefined' && isDemoMode) showFloatingBuyNudge();
    queueRenderPage(aoiPageNum);
    
    if (syncAudio) {
        syncAudioEngineWithPage(immediateAudio);
    }
}

function onPrevPage() {
    if (aoiPageNum <= 1) return;
    changePage(aoiPageNum - 1, true, true);
}

function onNextPage() {
    if (aoiPageNum >= aoiTotalPages) return;
    changePage(aoiPageNum + 1, true, true);
}

// Global Hooks for Audio Engine and Controls
window.changePage = changePage;
window.onPrevPage = onPrevPage;
window.onNextPage = onNextPage;
window.renderPage = renderPage;

// =======================================================
// UI & PROGRESS UPDATES
// =======================================================
function updateUIControls(num) {
    if (headerPageInfo) headerPageInfo.textContent = `Page ${num} / ${aoiTotalPages}`;
    if (pageInfoDisplay) pageInfoDisplay.textContent = `Page ${num} / ${aoiTotalPages}`;
    
    const percent = Math.round((num / (aoiTotalPages || 1)) * 100);
    if (headerPercentInfo) headerPercentInfo.textContent = `${percent}%`;
    if (progressFill) progressFill.style.width = `${percent}%`;
    if (topProgressBar) topProgressBar.title = `${percent}% Completed`;

    if (pageSlider && parseInt(pageSlider.value) !== num) {
        pageSlider.value = num;
    }

    const prevBtn = document.getElementById("prevPageBtn");
    const nextBtn = document.getElementById("nextPageBtn");
    if (prevBtn) prevBtn.disabled = (num <= 1);
    if (nextBtn) nextBtn.disabled = (num >= aoiTotalPages);

    updateWhatsAppHelpLink(num);
}

function saveProgress(num, isOpen = false) {
    let savedData = JSON.parse(localStorage.getItem("AOI_READ_PROGRESS") || "{}");
    savedData[aoiBookId] = num;
    localStorage.setItem("AOI_READ_PROGRESS", JSON.stringify(savedData));

    if (window.AarogyamTelemetry && typeof window.AarogyamTelemetry.trackReaderProgress === "function") {
        window.AarogyamTelemetry.trackReaderProgress(aoiBookId, num, aoiTotalPages, isOpen);
    }
}

// =======================================================
// READING THEME MANAGER (DARK NIGHT MODE / LIGHT DAY MODE)
// =======================================================
function initThemeManager() {
    const themeBtn = document.getElementById("themeToggleBtn");
    const themeIcon = document.getElementById("themeToggleIcon");
    const savedTheme = localStorage.getItem("AOI_READER_THEME") || "dark";

    function applyTheme(theme) {
        if (theme === "light") {
            document.body.classList.remove("theme-dark");
            document.body.classList.add("theme-light");
            if (themeIcon) themeIcon.textContent = "☀️";
            if (themeBtn) themeBtn.title = "डार्क / नाइट मोड पर स्विच करें (Dark Mode)";
        } else {
            document.body.classList.remove("theme-light");
            document.body.classList.add("theme-dark");
            if (themeIcon) themeIcon.textContent = "🌙";
            if (themeBtn) themeBtn.title = "लाइट / डे मोड पर स्विच करें (Light Mode)";
        }
        localStorage.setItem("AOI_READER_THEME", theme);
    }

    applyTheme(savedTheme);

    if (themeBtn) {
        themeBtn.addEventListener("click", () => {
            const current = document.body.classList.contains("theme-light") ? "light" : "dark";
            const next = current === "light" ? "dark" : "light";
            applyTheme(next);
            showToast(next === "dark" ? "🌙 नाइट मोड चालू (आँखों के लिए सुरक्षित)" : "☀️ लाइट मोड चालू");
        });
    }
}

// =======================================================
// EVENT LISTENERS & CONTROLS
// =======================================================
const prevBtnEl = document.getElementById("prevPageBtn");
const nextBtnEl = document.getElementById("nextPageBtn");
if (prevBtnEl) prevBtnEl.addEventListener("click", onPrevPage);
if (nextBtnEl) nextBtnEl.addEventListener("click", onNextPage);

if (pageSlider) {
    // While dragging: update page visuals with debounced audio sync
    pageSlider.addEventListener("input", (e) => {
        let targetPage = parseInt(e.target.value);
        if (targetPage >= 1 && targetPage <= aoiTotalPages) {
            changePage(targetPage, true, false);
        }
    });

    // When released: trigger immediate audio sync
    pageSlider.addEventListener("change", (e) => {
        let targetPage = parseInt(e.target.value);
        if (targetPage >= 1 && targetPage <= aoiTotalPages) {
            changePage(targetPage, true, true);
        }
    });
}

const pageJumpBtn = document.getElementById("pageJumpBtn");
if (pageJumpBtn) {
    pageJumpBtn.addEventListener("click", () => {
        let inputVal = parseInt(document.getElementById("pageJumpInput").value);
        if (inputVal >= 1 && inputVal <= aoiTotalPages) {
            changePage(inputVal, true, true);
            document.getElementById("pageJumpInput").value = "";
        } else {
            alert(`कृपया 1 से ${aoiTotalPages} के बीच का वैध पेज नंबर डालें।`);
        }
    });
}

// Enter key support for Page Jump Input
const pageJumpInputEl = document.getElementById("pageJumpInput");
if (pageJumpInputEl) {
    pageJumpInputEl.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            if (pageJumpBtn) pageJumpBtn.click();
        }
    });
}

const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");

if (zoomInBtn) {
    zoomInBtn.addEventListener("click", () => {
        if (aoiScale < 2.5) {
            aoiScale += 0.2;
            renderPage(aoiPageNum);
        }
    });
}

if (zoomOutBtn) {
    zoomOutBtn.addEventListener("click", () => {
        if (aoiScale > 0.8) {
            aoiScale -= 0.2;
            renderPage(aoiPageNum);
        }
    });
}

// Keyboard Navigation
document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "PageDown") {
        onNextPage();
    } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        onPrevPage();
    } else if (e.key === "+" || e.key === "=") {
        aoiScale = Math.min(2.5, aoiScale + 0.2);
        renderPage(aoiPageNum);
    } else if (e.key === "-") {
        aoiScale = Math.max(0.8, aoiScale - 0.2);
        renderPage(aoiPageNum);
    }
});

// =======================================================
// SMOOTH PINCH-TO-ZOOM, DOUBLE-TAP, PAN & SWIPE ENGINE
// =======================================================
let touchStartX = 0;
let touchStartY = 0;
let initialPinchDistance = 0;
let currentZoomScale = 1.0;
let currentPanX = 0;
let currentPanY = 0;
let lastPanX = 0;
let lastPanY = 0;
let isPinching = false;
let lastTapTime = 0;

function updateCanvasTransform(animate = false) {
    const pageImg = document.getElementById('pageImage');
    const pdfCanvasEl = document.getElementById('pdfCanvas');
    const target = (pageImg && pageImg.style.display !== 'none') ? pageImg : pdfCanvasEl;
    if (!target) return;

    target.style.transition = animate ? 'transform 0.25s cubic-bezier(0.2, 0, 0.2, 1)' : 'none';
    target.style.transformOrigin = 'center center';
    target.style.transform = `scale(${currentZoomScale}) translate(${currentPanX}px, ${currentPanY}px)`;
}

function resetZoomAndPan(animate = true) {
    currentZoomScale = 1.0;
    currentPanX = 0;
    currentPanY = 0;
    lastPanX = 0;
    lastPanY = 0;
    isPinching = false;
    updateCanvasTransform(animate);
}

const readerContainerEl = document.getElementById("readerContainer");

if (readerContainerEl) {
    readerContainerEl.addEventListener("touchstart", (e) => {
        if (e.touches && e.touches.length === 2) {
            isPinching = true;
            initialPinchDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
        } else if (e.touches && e.touches.length === 1) {
            const now = Date.now();
            if (now - lastTapTime < 300) {
                // Double Tap Zoom In / Reset
                if (currentZoomScale > 1.2) {
                    resetZoomAndPan(true);
                } else {
                    currentZoomScale = 2.0;
                    currentPanX = 0;
                    currentPanY = 0;
                    updateCanvasTransform(true);
                }
                lastTapTime = 0;
                return;
            }
            lastTapTime = now;
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            lastPanX = currentPanX;
            lastPanY = currentPanY;
        }
    }, { passive: true });

    readerContainerEl.addEventListener("touchmove", (e) => {
        if (isPinching && e.touches && e.touches.length === 2) {
            const currentDist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            if (initialPinchDistance > 0) {
                const ratio = currentDist / initialPinchDistance;
                currentZoomScale = Math.max(0.95, Math.min(3.5, currentZoomScale * ratio));
                initialPinchDistance = currentDist;
                updateCanvasTransform(false);
            }
        } else if (e.touches && e.touches.length === 1 && currentZoomScale > 1.1) {
            // Pan zoomed image
            const deltaX = (e.touches[0].clientX - touchStartX) / currentZoomScale;
            const deltaY = (e.touches[0].clientY - touchStartY) / currentZoomScale;
            currentPanX = lastPanX + deltaX;
            currentPanY = lastPanY + deltaY;
            updateCanvasTransform(false);
        }
    }, { passive: true });

    readerContainerEl.addEventListener("touchend", (e) => {
        if (isPinching) {
            isPinching = false;
            if (currentZoomScale <= 1.05) {
                resetZoomAndPan(true);
            }
            return;
        }

        if (e.changedTouches && e.changedTouches.length === 1 && currentZoomScale <= 1.05) {
            const touchEndX = e.changedTouches[0].clientX;
            const touchEndY = e.changedTouches[0].clientY;
            const diffX = touchEndX - touchStartX;
            const diffY = touchEndY - touchStartY;

            // Horizontal swipe detected (min 50px distance and predominantly horizontal)
            if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY) * 1.35) {
                if (diffX < 0) {
                    onNextPage(); // Swiped Left -> Next Page
                } else {
                    onPrevPage(); // Swiped Right -> Prev Page
                }
            }
        }
    }, { passive: true });
}

// =======================================================
// 5-SECOND INACTIVITY IMMERSIVE FULLSCREEN AUTO-HIDE
// =======================================================
let _immersiveInactivityTimer = null;

function resetImmersiveTimer() {
    clearTimeout(_immersiveInactivityTimer);

    // If currently in immersive mode, smoothly restore all controls
    if (document.body.classList.contains('immersive-mode')) {
        document.body.classList.remove('immersive-mode');
        const abBar = document.getElementById('audioBookBar');
        if (abBar) abBar.classList.remove('minimized');
    }

    _immersiveInactivityTimer = setTimeout(() => {
        const videoModal = document.getElementById('ai-book-video-modal-overlay');
        const browserModal = document.getElementById('ai-open-in-browser-modal');
        const shareModal = document.getElementById('shareBookModal');
        if (videoModal || browserModal || (shareModal && shareModal.style.display !== 'none')) {
            return;
        }

        document.body.classList.add('immersive-mode');
        const abBar = document.getElementById('audioBookBar');
        if (abBar && abBar.classList.contains('open')) {
            abBar.classList.add('minimized');
        }
    }, 5000);
}

['touchstart', 'click', 'mousemove', 'keydown'].forEach(evt => {
    window.addEventListener(evt, resetImmersiveTimer, { passive: true });
});

// Click on minimized floating pill restores full audio controls
document.addEventListener('click', (e) => {
    const minBar = e.target.closest('.audio-book-bar.minimized');
    if (minBar) {
        minBar.classList.remove('minimized');
        document.body.classList.remove('immersive-mode');
        resetImmersiveTimer();
    }
});

// Start initial immersive timer
resetImmersiveTimer();

// Animated Swipe Tutorial Hint (shows once per session)
setTimeout(() => {
    if (!sessionStorage.getItem('AIM_SWIPE_HINT_SHOWN')) {
        sessionStorage.setItem('AIM_SWIPE_HINT_SHOWN', 'true');
        const hint = document.createElement('div');
        hint.id = 'aiSwipeTutorialHint';
        hint.innerHTML = '👈 स्वाइप करके पन्ने पलटें 👉';
        document.body.appendChild(hint);
        setTimeout(() => {
            hint.style.opacity = '0';
            setTimeout(() => hint.remove(), 600);
        }, 3500);
    }
}, 1200);

function showErrorScreen() {
    if (loadingIndicator) loadingIndicator.style.display = "none";
    if (isDemoMode) {
        const canonicalId = (aoiBookId || 'BK001').toUpperCase().replace(/^DEMO[-_]?/i, '');
        showToast("📖 इस पुस्तक का डेमो उपलब्ध नहीं है, कृपया प्रीव्यू देखें।", 4000);
        setTimeout(() => {
            window.location.href = `book-landing.html?id=${encodeURIComponent(canonicalId)}#sec-book-preview`;
        }, 1500);
        return;
    }
    if (pdfErrorScreen) pdfErrorScreen.style.display = "flex";
}

// =======================================================
// WHATSAPP DYNAMIC USER LINK GENERATOR (7974422572)
// =======================================================
function updateWhatsAppHelpLink(page) {
    const whatsappBtn = document.getElementById("whatsappFloatBtn");
    if (!whatsappBtn) return;
    const title = (aoiCurrentBookData && (aoiCurrentBookData.heading || aoiCurrentBookData.name || aoiCurrentBookData.title)) || document.getElementById('bookHeading')?.textContent || "ई-बुक";
    const curPage = page || aoiPageNum || 1;
    const bId = (aoiBookId || "BK001").trim().toUpperCase();
    const message = `नमस्ते Aarogyam India, मैं '${title}' (Book ID: ${bId}) का पेज संख्या ${curPage} पढ़ रहा हूँ और मुझे सहायता/जानकारी चाहिए।`;
    whatsappBtn.href = "https://wa.me/917974422572?text=" + encodeURIComponent(message);
}

// =======================================================
// TOAST NOTIFICATION UTILITY
// =======================================================
function showToast(message, duration = 3000) {
    let toast = document.getElementById("readerToast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "readerToast";
        toast.className = "reader-toast";
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.display = "block";
    clearTimeout(window._readerToastTimer);
    window._readerToastTimer = setTimeout(() => {
        toast.style.display = "none";
    }, duration);
}
window.showReaderToast = showToast;

// =======================================================
// BOOK LANDING PAGE 1-CLICK SHARE SYSTEM (ID BASED)
// =======================================================
function initShareBookSystem() {
    const shareBtn = document.getElementById("shareBookFloatBtn");
    const shareModal = document.getElementById("shareBookModal");
    const closeShareModalBtn = document.getElementById("closeShareModalBtn");
    const copyShareLinkBtn = document.getElementById("copyShareLinkBtn");
    const shareLinkInput = document.getElementById("shareLinkInput");
    const shareSubTitle = document.getElementById("shareBookModalSubtitle");
    const shareWaBtn = document.getElementById("shareWhatsappDirectBtn");
    const shareTgBtn = document.getElementById("shareTelegramDirectBtn");
    const shareFbBtn = document.getElementById("shareFacebookDirectBtn");

    if (!shareBtn) return;

    function getBookShareData() {
        const bId = (aoiBookId || (new URLSearchParams(window.location.search).get("book") || new URLSearchParams(window.location.search).get("id") || "BK001")).trim().toUpperCase();
        const title = (aoiCurrentBookData && (aoiCurrentBookData.heading || aoiCurrentBookData.name || aoiCurrentBookData.title)) || document.getElementById('bookHeading')?.textContent || "Aarogyam India ई-बुक";
        const origin = window.location.origin;
        // Canonical share link passing through serverless open-graph pre-renderer
        const shareUrl = `${origin}/api/share?id=${encodeURIComponent(bId)}`;
        const directLandingUrl = `${origin}/ebooks/book-landing.html?id=${encodeURIComponent(bId)}`;
        const shareTitle = `🌾 ${title} - Aarogyam India`;
        const shareMessage = `🌾 *Aarogyam India Practical Agriculture E-Book*\n\n📖 *${title}*\n(Book ID: ${bId})\n\n👉 इस संपूर्ण ई-बुक का विवरण, डेमो पेज एवं विशेष ऑफर देखने के लिए नीचे दिए लिंक पर क्लिक करें:\n${shareUrl}`;

        return { bId, title, origin, shareUrl, directLandingUrl, shareTitle, shareMessage };
    }

    function openShareModal() {
        if (!shareModal) return;
        const data = getBookShareData();

        if (shareSubTitle) {
            shareSubTitle.innerHTML = `<strong>${data.title}</strong> (ID: <code>${data.bId}</code>) का लैंडिंग पेज शेयर करें:`;
        }

        if (shareLinkInput) {
            shareLinkInput.value = data.shareUrl;
        }

        if (shareWaBtn) {
            shareWaBtn.href = "https://api.whatsapp.com/send?text=" + encodeURIComponent(data.shareMessage);
        }

        if (shareTgBtn) {
            shareTgBtn.href = "https://t.me/share/url?url=" + encodeURIComponent(data.shareUrl) + "&text=" + encodeURIComponent(`🌾 ${data.title} - Aarogyam India ई-बुक`);
        }

        if (shareFbBtn) {
            shareFbBtn.href = "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(data.shareUrl);
        }

        shareModal.style.display = "flex";
    }

    shareBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        const data = getBookShareData();

        // 1. Try Native Mobile Web Share API if supported
        if (navigator.share) {
            try {
                await navigator.share({
                    title: data.shareTitle,
                    text: data.shareMessage,
                    url: data.shareUrl
                });
                showToast("✅ पुस्तक लिंक सफलतापूर्वक शेयर किया गया!");
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    return; // User dismissed share sheet
                }
                console.warn("Native Web Share fallback to modal:", err);
            }
        }

        // 2. Open Share Modal (Desktop / Fallback)
        openShareModal();
    });

    if (closeShareModalBtn) {
        closeShareModalBtn.addEventListener("click", () => {
            if (shareModal) shareModal.style.display = "none";
        });
    }

    if (shareModal) {
        shareModal.addEventListener("click", (e) => {
            if (e.target === shareModal) {
                shareModal.style.display = "none";
            }
        });
    }

    if (copyShareLinkBtn && shareLinkInput) {
        copyShareLinkBtn.addEventListener("click", async () => {
            const linkToCopy = shareLinkInput.value || getBookShareData().shareUrl;
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(linkToCopy);
                } else {
                    shareLinkInput.select();
                    document.execCommand('copy');
                }
                copyShareLinkBtn.innerHTML = `<i class="fa-solid fa-check"></i> कॉपीड!`;
                showToast("✅ लैंडिंग पेज लिंक कॉपी कर लिया गया है!");
                setTimeout(() => {
                    copyShareLinkBtn.innerHTML = `<i class="fa-regular fa-copy"></i> कॉपी`;
                }, 2500);
            } catch (err) {
                console.error("Clipboard copy error:", err);
                shareLinkInput.select();
                showToast("लिंक का चयन करें और कॉपी करें");
            }
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    initThemeManager();
    setTimeout(() => {
        updateWhatsAppHelpLink();
        initShareBookSystem();
    }, 600);
});

// Global Keyboard Shortcut: Escape to close modals
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        const shareModal = document.getElementById("shareBookModal");
        if (shareModal && shareModal.style.display !== "none") {
            shareModal.style.display = "none";
        }
        if (aiAskModal && aiAskModal.style.display !== "none") {
            aiAskModal.style.display = "none";
        }
    }
});

// AI Ask Modal Toggle
const aiAskBtn = document.getElementById("aiAskBtn");
const aiAskModal = document.getElementById("aiAskModal");
const closeAiModal = document.getElementById("closeAiModal");
const submitAiQuery = document.getElementById("submitAiQuery");

if (aiAskBtn) {
    aiAskBtn.addEventListener("click", () => {
        if (aiAskModal) aiAskModal.style.display = "flex";
    });
}

if (closeAiModal) {
    closeAiModal.addEventListener("click", () => {
        if (aiAskModal) aiAskModal.style.display = "none";
    });
}

if (submitAiQuery) {
    submitAiQuery.addEventListener("click", () => {
        const queryText = document.getElementById("aiQueryInput").value.trim();
        if (!queryText) {
            alert("कृपया अपना सवाल दर्ज करें।");
            return;
        }
        alert("यह V1 रीडर का प्रीमियम फीचर है! V2 अपडेट में इस पर AI आधारित उत्तर मिलना शुरू हो जाएगा। आपका सवाल दर्ज कर लिया गया है: " + queryText);
        document.getElementById("aiQueryInput").value = "";
        if (aiAskModal) aiAskModal.style.display = "none";
    });
}

// =================================================================
// UNIVERSAL IN-PAGE VIDEO PLAYER MODAL ENGINE (MULTI-VIDEO PLAYLIST)
// =================================================================
window.extractYoutubeEmbedUrl = function (url) {
    if (!url) return '';
    let str = String(url).trim();
    if (str.includes('embed/')) return str;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/;
    const match = str.match(regExp);
    if (match && match[2].length === 11) {
        return `https://www.youtube-nocookie.com/embed/${match[2]}?autoplay=1&rel=0&modestbranding=1`;
    }
    return str;
};

window.switchActiveVideoModal = function (url, btn) {
    const frame = document.getElementById('ai-active-video-frame');
    const nativePlayer = document.getElementById('ai-active-video-native');
    const isDirect = /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);

    if (isDirect) {
        if (frame) {
            frame.src = '';
            frame.style.display = 'none';
        }
        if (nativePlayer) {
            nativePlayer.style.display = 'block';
            nativePlayer.src = url;
            nativePlayer.play().catch(() => {});
        }
    } else {
        if (nativePlayer) {
            nativePlayer.pause();
            nativePlayer.style.display = 'none';
        }
        if (frame) {
            frame.style.display = 'block';
            frame.src = window.extractYoutubeEmbedUrl(url);
        }
    }

    document.querySelectorAll('.ai-video-playlist-btn').forEach(b => {
        b.style.background = '#1e293b';
        b.style.borderColor = '#334155';
        b.classList.remove('active');
    });
    if (btn) {
        btn.style.background = '#ef4444';
        btn.style.borderColor = '#ef4444';
        btn.classList.add('active');
    }
};

window.closeBookVideoModal = function () {
    const overlay = document.getElementById('ai-book-video-modal-overlay');
    if (overlay) {
        const frame = document.getElementById('ai-active-video-frame');
        if (frame) frame.src = '';
        const nativePlayer = document.getElementById('ai-active-video-native');
        if (nativePlayer) nativePlayer.pause();
        overlay.remove();
    }
};

window.openBookVideoModal = function (bookTitle, videos) {
    window.closeBookVideoModal();

    let list = [];
    if (Array.isArray(videos)) {
        list = videos.map((v, i) => {
            if (typeof v === 'string') return { title: `भाग #${i + 1}`, url: v };
            return { title: v.title || `भाग #${i + 1}`, url: v.url || v.link || '' };
        }).filter(v => v && v.url);
    } else if (typeof videos === 'string' && videos.trim()) {
        list = [{ title: '📺 वीडियो डेमो', url: videos.trim() }];
    }

    if (list.length === 0) {
        alert('इस पुस्तक के लिए कोई वीडियो लिंक उपलब्ध नहीं है।');
        return;
    }

    const firstItem = list[0];
    const isDirect = /\.(mp4|webm|ogg)(\?.*)?$/i.test(firstItem.url);
    const firstEmbed = window.extractYoutubeEmbedUrl(firstItem.url);

    const safeTitle = (bookTitle || 'eBook').replace(/[<>&"']/g, (c) => {
        switch (c) {
            case '<': return '&lt;';
            case '>': return '&gt;';
            case '&': return '&amp;';
            case '"': return '&quot;';
            case "'": return '&#39;';
        }
        return c;
    });

    const modalHtml = `
      <div id="ai-book-video-modal-overlay" style="display:flex;align-items:center;justify-content:center;position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);z-index:9999999;padding:16px;box-sizing:border-box;">
        <div style="background:#0f172a;border:1.5px solid #334155;border-radius:20px;max-width:760px;width:100%;overflow:hidden;box-shadow:0 25px 60px rgba(0,0,0,0.7);position:relative;color:#fff;display:flex;flex-direction:column;max-height:92vh;">
          
          <!-- Header -->
          <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 20px;background:#1e293b;border-bottom:1px solid #334155;flex-shrink:0;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="font-size:1.2rem;color:#ef4444;">🎬</span>
              <h3 style="margin:0;font-size:1.05rem;font-weight:900;color:#f8fafc;line-height:1.2;">
                ${safeTitle} — वीडियो डेमो
              </h3>
            </div>
            <button onclick="window.closeBookVideoModal()" style="background:transparent;border:none;color:#94a3b8;font-size:1.8rem;cursor:pointer;line-height:1;padding:0 8px;display:flex;align-items:center;" title="बंद करें (Close)">&times;</button>
          </div>

          <!-- Video Player Container (16:9 Responsive) -->
          <div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;background:#000;flex-shrink:0;">
            <iframe 
              id="ai-active-video-frame" 
              src="${isDirect ? '' : firstEmbed}" 
              title="${safeTitle}" 
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
              allowfullscreen 
              style="position:absolute;top:0;left:0;width:100%;height:100%;border:none;display:${isDirect ? 'none' : 'block'};">
            </iframe>
            <video 
              id="ai-active-video-native" 
              src="${isDirect ? firstItem.url : ''}" 
              controls 
              autoplay 
              style="position:absolute;top:0;left:0;width:100%;height:100%;display:${isDirect ? 'block' : 'none'};background:#000;">
            </video>
          </div>

          <!-- Multi-Video Playlist Selector (If more than 1 video) -->
          ${list.length > 1 ? `
            <div style="padding:12px 18px;background:#0b1329;border-top:1px solid #1e293b;flex-shrink:0;">
              <div style="font-size:0.78rem;font-weight:800;color:#38bdf8;margin-bottom:8px;text-transform:uppercase;letter-spacing:0.5px;display:flex;align-items:center;gap:6px;">
                <span>📺</span> <span>वीडियो प्लेलिस्ट (कुल ${list.length} भाग उपलब्ध - देखने के लिए चुनें):</span>
              </div>
              <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch;">
                ${list.map((v, idx) => {
                  const safeVTitle = (v.title || `भाग #${idx + 1}`).replace(/[<>&"']/g, '');
                  const rawUrl = (v.url || '').replace(/'/g, "\\'");
                  return `
                    <button 
                      type="button" 
                      onclick="window.switchActiveVideoModal('${rawUrl}', this)" 
                      class="ai-video-playlist-btn ${idx === 0 ? 'active' : ''}" 
                      style="padding:6px 14px;border-radius:20px;font-size:0.8rem;font-weight:700;cursor:pointer;white-space:nowrap;display:flex;align-items:center;gap:6px;background:${idx === 0 ? '#ef4444' : '#1e293b'};color:#fff;border:1px solid ${idx === 0 ? '#ef4444' : '#334155'};transition:all 0.2s;"
                    >
                      <span>▶</span> <span>${safeVTitle}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <!-- Footer Actions -->
          <div style="padding:10px 18px;display:flex;justify-content:space-between;align-items:center;background:#0f172a;flex-wrap:wrap;gap:10px;border-top:1px solid #1e293b;flex-shrink:0;">
            <div style="font-size:0.78rem;color:#94a3b8;">
              🌾 Aarogyam India Digital Learning Hub
            </div>
            <button onclick="window.closeBookVideoModal()" style="background:#334155;color:#fff;border:none;padding:6px 16px;border-radius:8px;font-size:0.82rem;font-weight:700;cursor:pointer;">
              बंद करें (Close)
            </button>
          </div>

        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Close on overlay click outside box
    const overlay = document.getElementById('ai-book-video-modal-overlay');
    if (overlay) {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) window.closeBookVideoModal();
        });
    }
};

// Global ESC key listener to close video modal
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'Esc') {
        window.closeBookVideoModal();
    }
});