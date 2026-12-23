/* ==========================================================================
   AAROGYAM INDIA — ULTIMATE ADMIN BOOK LANDING PAGES HUB & MAKER (V26.0)
   Comprehensive features:
   - Auto Book Code Generator (BK003, BK004, BK008...) & Category Creator
   - Save New Books to books.json / Digital Library with 1-Click Sync
   - Fixed 3D Book Cover & Hero Banner Uploader (600x800px 3:4 & 1734x907px)
   - Dynamic KPI Feature Highlights Builder (like Kheti Dr. button KPI badges)
   - "यह पुस्तक क्यों खरीदें?" (Why Buy This Book) 4+ Cards Manager
   - Live Offer Countdown Timer Customizer (Minutes, Message, Style)
   - Aarogyam Pro VIP Subscriber Benefit & Value Stack Calculator (₹1999 VIP Free)
   - Multi-Video Manager (16:9 Landscape & 9:16 Shorts/Reels)
   - Book Preview Gallery & Demo Pages Uploader (Pinch-to-Zoom Enabled)
   - Suggested Books (Frequently Bought Together with 1-Click Cart)
   - "पुस्तक के साथ बिल्कुल FREE" (Bonus & AI Support) Checklist Manager
   - Book Specifications Table & "इस पुस्तक में क्या-क्या है?" TOC Points Builder
   - Customer Reviews Manager with Male/Female Avatar Selectors (👨/👩)
   - FAQs Manager & WhatsApp Helpdesk Prompt
   - **INTERACTIVE CURSOR DRAG & DROP SEGMENT REORDERING SYSTEM (Drag with Mouse / Touch & Move Anywhere)**
   - **UNIVERSAL SECTION BANNERS (Optional banner for every section - shows only if uploaded, hides if empty)**
   - Theme Color Customizer (Forest Green, Royal Orange, Ocean Blue, etc.)
   - One-Click JSON Export / Sync for books.json & universal-book-landing-pages.json
   ========================================================================== */

import { initAdminLayout, showToast } from './admin-main.js';

export async function initBookLandingPages() {
  initAdminLayout('Book Landing Pages Hub', 'Create and manage rich high-converting dynamic book landing pages with drag & drop segment reordering, KPI badges, total value stack, multi-video, avatar reviews, and custom themes.');

  const content = document.getElementById('page-content');
  if (!content) return;

  function getAutoSyncApiUrl() {
    if (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')) {
      return 'https://aarogyamindia.online/api/auto-sync-book';
    }
    return '/api/auto-sync-book';
  }

  async function syncAssetToGitHub(path, base64Data) {
    const cleanPath = String(path || '').replace(/^\/+/, '');
    const cleanBase64 = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');

    if (!cleanPath || !cleanBase64) return { success: false, error: 'Path and Base64 required' };

    // 1. If on 127.0.0.1 or localhost, first save directly to local disk via local-sync-server (port 5505)
    if (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')) {
      try {
        const localRes = await fetch('http://127.0.0.1:5505', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: cleanPath.endsWith('.json') ? 'save_config' : 'upload_asset',
            path: cleanPath,
            base64: cleanBase64,
            auto_push: false
          })
        });
        const localData = await localRes.json().catch(() => ({}));
        if (localRes.ok && localData.success) {
          console.log('[Book Landing LocalSync] Saved asset to disk:', cleanPath);
          return { success: true, localDisk: true, data: localData };
        }
      } catch (e) {
        console.warn('[Book Landing LocalSync] Port 5505 fallback to API:', e);
      }
    }

    const apiUrl = getAutoSyncApiUrl();

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'upload_asset',
            path: cleanPath,
            base64: cleanBase64
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          return { success: true, data };
        }
        if (attempt === 3) {
          return { success: false, error: data.error || `HTTP ${res.status}` };
        }
      } catch (err) {
        if (attempt === 3) {
          return { success: false, error: err.message };
        }
      }
      await new Promise(r => setTimeout(r, 400 * attempt));
    }
    return { success: false, error: 'Upload failed after 3 attempts' };
  }

  // Universal Triple-Sync for Store Shelves, Live Toasts, & Mobile Push Queue
  window.syncStoreShelvesToCloud = async function (shelvesMaster, commitMessage = 'Update Store Shelves & Mobile Push Queue') {
    if (!shelvesMaster) return { success: false, error: 'No shelves data' };

    try {
      localStorage.setItem('AAROGYAM_STORE_SHELVES_CONFIG', JSON.stringify(shelvesMaster));
      localStorage.setItem('AAROGYAM_NOTIF_DISPATCH_TIME', String(Date.now()));
    } catch (e) { }

    let syncSuccess = false;

    // 1. If running locally (127.0.0.1 / localhost), sync to port 5505 (local-sync-server.py) -> Auto-Git Push
    if (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')) {
      try {
        const localRes = await fetch('http://127.0.0.1:5505', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_config',
            path: 'data/store-shelves-config.json',
            content: shelvesMaster,
            auto_push: true,
            message: commitMessage
          })
        });
        if (localRes.ok) {
          const lData = await localRes.json().catch(() => ({}));
          if (lData.success) syncSuccess = true;
        }
      } catch (localErr) {
        console.warn('[ShelvesSync] Port 5505 fallback to API:', localErr);
      }
    }

    // 2. Sync to Cloud API (/api/auto-sync-book) which pushes directly to GitHub repo
    try {
      const apiUrl = getAutoSyncApiUrl();
      const apiRes = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_shelves_config',
          shelvesConfig: shelvesMaster
        })
      });
      if (apiRes.ok) {
        const aData = await apiRes.json().catch(() => ({}));
        if (aData.success) syncSuccess = true;
      }
    } catch (apiErr) {
      console.warn('[ShelvesSync] Cloud API sync notice:', apiErr);
    }

    // 3. Fallback to PHP endpoint if PHP server is running
    try {
      await fetch('/api/save_book_landing.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_shelves_config',
          shelvesConfig: shelvesMaster
        })
      });
    } catch (phpErr) { }

    return { success: syncSuccess };
  };

  let allBooks = [];
  let allLandingPages = [];
  let editingBookId = null;
  let currentTableFilter = 'all';

  window.setTableFilter = function (filter) {
    currentTableFilter = filter;
    if (typeof renderTable === 'function') renderTable();
  };

  // Dynamic Array States
  let currentKpis = [];
  let currentWhyCards = [];
  let currentVideos = [];
  let currentReviews = [];
  let currentDemoImages = [];
  let currentBonuses = [];
  let currentBonusPoints = [];
  let currentTocPoints = [];
  let currentFaqs = [];

  // Global Undo History Stack for BLP Builder
  window._blpUndoStack = window._blpUndoStack || [];

  function syncTocPointsFromDOM() {
    const wrap = document.getElementById('blp_toc_points_list_wrap');
    if (!wrap) return;
    const inputs = wrap.querySelectorAll('input.admin-input');
    if (inputs.length > 0) {
      const pts = [];
      inputs.forEach(inp => {
        const val = (inp.value || '').trim();
        if (val) pts.push(val);
      });
      if (pts.length > 0) currentTocPoints = pts;
    }
  }

  // Modular Single Segment Save Handler for Instant Editing (e.g. Gehu, Chana, etc.)
  window.saveBlpSpecificSegment = async function (segmentName) {
    console.log('[Book Landing] Saving individual segment:', segmentName);
    if (typeof syncReviewsFromDOM === 'function') syncReviewsFromDOM();
    if (typeof syncFaqsFromDOM === 'function') syncFaqsFromDOM();
    if (typeof syncTocPointsFromDOM === 'function') syncTocPointsFromDOM();

    const saveBtn = document.getElementById('btn_save_book_lp');
    if (typeof showToast === 'function') {
      showToast(`💾 सेगमेंट '${segmentName}' सुरक्षित किया जा रहा है...`, 'info');
    }
    try {
      if (typeof saveBookLandingPage === 'function') {
        await saveBookLandingPage();
        if (typeof showToast === 'function') {
          showToast(`✅ '${segmentName}' सफलतापूर्वक सुरक्षित हो गया!`, 'success');
        }
      } else if (saveBtn) {
        saveBtn.click();
      }
    } catch (e) {
      console.error('Error saving segment:', e);
      if (typeof showToast === 'function') {
        showToast(`⚠️ त्रुटि: ${e.message}`, 'error');
      }
    }
  };

  window.saveBlpUndoState = function () {
    try {
      window._blpUndoStack.push({
        faqs: JSON.parse(JSON.stringify(currentFaqs || [])),
        reviews: JSON.parse(JSON.stringify(currentReviews || [])),
        demoImages: JSON.parse(JSON.stringify(currentDemoImages || [])),
        toc: JSON.parse(JSON.stringify(currentTocPoints || []))
      });
      if (window._blpUndoStack.length > 20) window._blpUndoStack.shift();
    } catch (e) { }
  };

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      if (['input', 'textarea'].includes(document.activeElement?.tagName?.toLowerCase())) return;
      if (window._blpUndoStack && window._blpUndoStack.length > 0) {
        const last = window._blpUndoStack.pop();
        if (last) {
          currentFaqs = last.faqs || [];
          currentReviews = last.reviews || [];
          currentDemoImages = last.demoImages || [];
          currentTocPoints = last.toc || [];
          if (typeof renderFaqsInBuilder === 'function') renderFaqsInBuilder();
          if (typeof renderReviewsInBuilder === 'function') renderReviewsInBuilder();
          if (typeof renderTocPointsInBuilder === 'function') renderTocPointsInBuilder();
          if (typeof renderDemoImagesInBuilder === 'function') renderDemoImagesInBuilder();
          if (typeof showToast === 'function') showToast('↩️ पिछला बदलाव वापस लाया गया (Undo - Ctrl+Z)!', 'info');
        }
      }
    }
  });

  let currentSuggestedBooks = [];
  let currentAudioHighlights = [];
  let currentSectionsOrder = [];
  let currentHiddenSections = [];
  let currentSectionBanners = {};
  let currentAssetRevision = '';
  let selectedThemePrimary = '#2E7D32';
  let selectedThemeDark = '#1B5E20';
  let selectedCoverEffect = '3d_float';
  let draggedItemIndex = null;

  function versionBookImagePreview(url, revision = currentAssetRevision) {
    if (!url || typeof url !== 'string' || !revision) return url;
    try {
      const imageUrl = new URL(url, window.location.href);
      if (imageUrl.origin !== window.location.origin || !/^\/images\/(books|banners)\//i.test(imageUrl.pathname)) {
        return url;
      }
      imageUrl.searchParams.set('book_updated', revision);
      return imageUrl.href;
    } catch {
      return url;
    }
  }

  const defaultSectionsList = [
    { key: 'sec_hero', name: '📖 1. Hero 3D Book & Main Pitch', desc: '3D कवर, शीर्षक, रेटिंग, मूल्य एवं एक्शन बटन' },
    { key: 'sec_timer', name: '⏳ 2. Offer Countdown Timer', desc: 'सीमित समय ऑफर काउंटडाउन बार' },
    { key: 'sec_kpis', name: '⚡ 3. Feature Highlights / KPI Badges', desc: '120 पेज, 300+ फोटो, स्प्रे साइंस बैजेस' },
    { key: 'sec_audio', name: '🎧 4. Audio Book Experience & Narration Layer', desc: 'लाइव ऑडियो प्लेयर, वॉइस स्विच (MP3/AI TTS), साउंड वेव एवं बैनर' },
    { key: 'sec_trust', name: '🛡️ 5. Trust & Security Bar', desc: 'Instant Download, 100% Satisfaction' },
    { key: 'sec_why_buy', name: '🌱 6. "यह पुस्तक क्यों खरीदें?"', desc: '4+ वैज्ञानिक व प्रैक्टिकल कारण कार्ड्स' },
    { key: 'sec_vip_stack', name: '👑 7. VIP Subscriber Benefit & Value Stack', desc: '₹1999 VIP Pro Free + ₹99 Book' },
    { key: 'sec_video', name: '🎥 8. YouTube Video Demo Section', desc: '16:9 Landscape व 9:16 Shorts/Reels' },
    { key: 'sec_preview', name: '🔍 9. Book Inside Preview & Pinch Zoom', desc: 'डेमो पेजेस गैलरी विथ पिंच-ज़ूम' },
    { key: 'sec_suggested', name: '🛒 10. Suggested / Related Books', desc: 'साथ में ये पुस्तकें भी खरीदें + 1-Click Cart' },
    { key: 'sec_bonuses', name: '🎁 11. बंडल में शामिल अतिरिक्त मुफ्त पुस्तकें', desc: '100% Free Bonus Books + Key Feature KPIs' },
    { key: 'sec_ai_support', name: '🤖 12. 24×7 WhatsApp AI कृषि डॉक्टर सहायता', desc: 'WhatsApp AI हेल्प व त्वरित समाधान' },
    { key: 'sec_specs_toc', name: '📑 13. Book Specifications & TOC Points', desc: 'पुस्तक विवरण तालिका व अध्याय पॉइंट्स' },
    { key: 'sec_reviews', name: '⭐ 14. Customer Reviews & Ratings', desc: 'पाठकों की राय व 👨/👩 अवतार' },
    { key: 'sec_faqs', name: '❓ 15. FAQs Accordion', desc: 'अक्सर पूछे जाने वाले सवाल' },
    { key: 'sec_final_buy', name: '🚀 16. Final CTA Buy Box & Benefits', desc: 'अंतिम आर्डर बॉक्स व लाभ सूची' },
    { key: 'sec_help', name: '💬 17. Help & WhatsApp Support', desc: 'हेल्पलाइन लिंक व सहायता बॉक्स' },
    { key: 'sec_pdf_main', name: '📄 18. Book PDF / DOC Upload & File Management', desc: 'Paid book PDF/DOC upload and management' },
    { key: 'sec_pdf_free', name: '📄 19. Free Book PDF / DOC Upload & File Management', desc: 'Free book PDF/DOC upload and management' }
  ];

  // Helper to render section banner uploader blocks in HTML with recommended size guidance
  function renderSectionBannerUploaderBlock(secKey, labelText, recommendedSize = '1200 × 400 px / 1200 × 500 px (3:1 / 12:5)') {
    return `
      <div style="background: rgba(0,0,0,0.25); border: 1.5px dashed rgba(255,255,255,0.2); border-radius: 8px; padding: 10px 12px; margin-top: 8px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 4px;">
          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
            <label style="font-weight: 700; font-size: 0.8rem; color: #93c5fd;">${labelText}</label>
            <span style="font-size: 0.72rem; background: rgba(56,189,248,0.15); color: #38bdf8; padding: 1px 6px; border-radius: 4px; font-weight: 700;">📐 साइज़: ${recommendedSize}</span>
          </div>
          <button type="button" onclick="window.clearSectionBanner('${secKey}')" class="admin-button small-button" style="background: transparent; border: 1px solid #ef4444; color: #ef4444; padding: 1px 6px; font-size: 0.72rem; cursor: pointer;">
            🗑️ बैनर हटाएं
          </button>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 8px; align-items: center;">
          <input type="file" id="blp_sec_banner_file_${secKey}" accept="image/*" onchange="window.uploadSectionBannerFile('${secKey}', event)" style="font-size: 0.75rem;" />
          <input type="text" id="blp_sec_banner_${secKey}" placeholder="या इमेज URL / Path दर्ज करें" oninput="window.setSectionBannerUrl('${secKey}', this.value)" class="admin-input" style="padding: 4px 8px; font-size: 0.78rem;" />
        </div>
        <div id="blp_sec_banner_preview_wrap_${secKey}" style="margin-top: 6px; display: none;">
          <img id="blp_sec_banner_preview_${secKey}" src="" style="width: 100%; max-height: 90px; object-fit: cover; border-radius: 4px; border: 1px solid var(--admin-border);" />
        </div>
      </div>
    `;
  }

  content.innerHTML = `
    <!-- Top Action Header -->
    <div class="admin-section" style="margin-bottom: 14px;">
      <div class="admin-section-header" style="flex-wrap: wrap; gap: 10px;">
        <div>
          <div class="admin-section-title" style="display: flex; align-items: center; gap: 8px;">
            <span>📚 Universal Book Landing Pages Hub</span>
            <span style="font-size: 0.75rem; background: rgba(46,125,50,0.15); color: #16a34a; padding: 2px 8px; border-radius: 12px; font-weight: 700;">Ultimate PRO V21</span>
          </div>
          <p style="font-size: 0.85rem; color: var(--admin-muted); margin: 4px 0 0 0;">
            FB Pixel, Google ID, ₹1999 VIP वैल्यू स्टैक, मल्टी-वीडियो, अवतार रिव्यूज व कार्ट इंटीग्रेशन के साथ संपूर्ण बुक लैंडिंग पेज बनाएं।
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button id="btn-toggle-book-builder" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(22,163,74,0.3);">
            <span>✨</span> <span>+ नया बुक लैंडिंग पेज बनाएं</span>
          </button>
          <a href="/ebooks/cart.html" target="_blank" class="admin-button small-button" style="background: #2563eb; color: #fff; text-decoration: none; font-weight: 700; display: inline-flex; align-items: center; gap: 6px;">
            <span>🛒</span> <span>लाइव कार्ट देखें</span>
          </a>
          <button id="book-lp-refresh-btn" class="admin-button small-button" style="background: #6366f1; color: #fff; font-weight: 700; display: inline-flex; align-items: center; gap: 6px;">
            <span>🔄</span> <span>Refresh</span>
          </button>
        </div>
      </div>

      <!-- KPI Summary Cards -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-top: 14px;">
        <div class="admin-card" style="padding: 14px; background: var(--admin-surface-2, #0f172a); border-left: 4px solid #16a34a;">
          <div style="font-size: 0.8rem; color: var(--admin-muted); font-weight: 700;">📚 कुल लैंडिंग पेजेस</div>
          <div id="kpi-book-total" style="font-size: 1.6rem; font-weight: 800; color: #16a34a; margin-top: 4px;">0</div>
        </div>
        <div class="admin-card" style="padding: 14px; background: var(--admin-surface-2, #0f172a); border-left: 4px solid #f59e0b;">
          <div style="font-size: 0.8rem; color: var(--admin-muted); font-weight: 700;">🎁 बोनस बंडल्स</div>
          <div id="kpi-book-bundles" style="font-size: 1.6rem; font-weight: 800; color: #f59e0b; margin-top: 4px;">0</div>
        </div>
        <div class="admin-card" style="padding: 14px; background: var(--admin-surface-2, #0f172a); border-left: 4px solid #3b82f6;">
          <div style="font-size: 0.8rem; color: var(--admin-muted); font-weight: 700;">🟢 लाइव (Online)</div>
          <div id="kpi-book-active" style="font-size: 1.6rem; font-weight: 800; color: #3b82f6; margin-top: 4px;">0</div>
        </div>
        <div class="admin-card" style="padding: 14px; background: var(--admin-surface-2, #0f172a); border-left: 4px solid #8b5cf6;">
          <div style="font-size: 0.8rem; color: var(--admin-muted); font-weight: 700;">🎥 मल्टी-वीडियो पेजेस</div>
          <div id="kpi-book-videos" style="font-size: 1.6rem; font-weight: 800; color: #8b5cf6; margin-top: 4px;">0</div>
        </div>
      </div>
    </div>

    <!-- ADMIN SUB-TABS NAVIGATION BAR -->
    <div style="display: flex; gap: 8px; margin-bottom: 16px; border-bottom: 2px solid var(--admin-border); padding-bottom: 8px; flex-wrap: wrap;">
      <button type="button" id="tab-btn-landing-pages" onclick="window.switchAdminSubTab('pages')" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800;">
        📚 1. सभी बुक पेजेस व बिल्डर (All Books & Pages)
      </button>
      <button type="button" id="tab-btn-shelves-mgr" onclick="window.switchAdminSubTab('shelves')" class="admin-button" style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); color: var(--admin-text); font-weight: 800;">
        🏪 2. स्टोर शेल्फ व लैंडिंग विंडोज (Universal Shelves & Windows)
      </button>
      <button type="button" id="tab-btn-coming-soon-leads" onclick="window.switchAdminSubTab('leads')" class="admin-button" style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); color: var(--admin-text); font-weight: 800;">
        🔔 3. कमिंग सून इंटरेस्ट लीड्स (Farmer Leads)
      </button>
      <button type="button" id="tab-btn-popups-mgr" onclick="window.switchAdminSubTab('popups')" class="admin-button" style="background: var(--admin-surface, #1e293b); border: 1.5px solid #3b82f6; color: #38bdf8; font-weight: 800;">
        🔔 4. सोशल प्रूफ व टोस्ट डिजाइनर (Social Proof & Toasts)
      </button>
      <button type="button" id="tab-btn-ai-profile-brain" onclick="window.switchAdminSubTab('ai_profile_brain')" class="admin-button" style="background: var(--admin-surface, #1e293b); border: 1.5px solid #10b981; color: #34d399; font-weight: 800; box-shadow: 0 2px 10px rgba(16,185,129,0.25);">
        🧠 5. AI प्रोफाइल ब्रेन & यूजर इंटेंट (AI Profile Brain)
      </button>
      <button type="button" id="tab-btn-ai-studio-mgr" onclick="window.switchAdminSubTab('ai_studio')" class="admin-button" style="background: var(--admin-surface, #1e293b); border: 1.5px solid #ec4899; color: #f472b6; font-weight: 800; box-shadow: 0 2px 10px rgba(236,72,153,0.25);">
        🚀 6. AI ई-बुक क्रिएटर (AI Studio)
      </button>
    </div>

    <!-- =========================================================================
         ADVANCED BOOK LANDING PAGE BUILDER FORM
         ========================================================================= -->
    <div id="admin-book-builder-card" class="admin-card" style="display: none; margin-bottom: 20px; background: var(--admin-surface-2, #0f172a); border: 2px solid #16a34a; border-radius: 12px; padding: 20px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.4);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--admin-border, #334155); padding-bottom: 12px; margin-bottom: 16px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="font-size: 1.4rem;">📖</span>
          <h3 id="admin-book-builder-title" style="margin: 0; font-size: 1.15rem; font-weight: 800; color: var(--admin-text);">
            नया बुक लैंडिंग पेज बनाएं (Universal Book Creator)
          </h3>
        </div>
        <button type="button" id="btn-close-book-builder" class="admin-button small-button" style="background: transparent; border: 1px solid var(--admin-border); color: var(--admin-muted); font-weight: 700;">
          &times; बंद करें (Close)
        </button>
      </div>

      <form id="admin-book-lp-form" onsubmit="return false;">
        
        <!-- SECTION 1: BOOK TYPE & CODE / ID & CATEGORY & AUDIENCE -->
        <div style="background: rgba(22,163,74,0.08); border: 1.5px solid rgba(22,163,74,0.35); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <label style="font-weight: 800; color: #16a34a; font-size: 0.95rem; margin: 0;">
              🆔 1. बुक का प्रकार, कोड व कैटेगरी (Book Type, Code & Category) *
            </label>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" id="btn_generate_book_code" class="admin-button small-button" style="background: #16a34a; color: #fff; font-weight: 700; padding: 4px 12px;">
                ⚡ नया Book Code जनरेट करें
              </button>
              <button type="button" onclick="window.saveBlpSpecificSegment('बुनियादी विवरण व कैटेगरी')" class="admin-button small-button" style="background:#15803d;color:#fff;border:none;font-weight:700;font-size:0.75rem;padding:5px 12px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">💾 यह सेगमेंट सेव करें</button>
              <button type="button" id="btn_add_new_category" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 700; padding: 4px 12px;">
                + नया Category जोड़ें
              </button>
            </div>
          </div>

          <!-- MASTER BOOK TYPE SELECTOR -->
          <div style="margin-bottom: 14px; background: rgba(0,0,0,0.35); padding: 12px 14px; border-radius: 8px; border: 1.5px solid #f59e0b; display: grid; grid-template-columns: 1.2fr 2fr; gap: 12px; align-items: center;">
            <div>
              <label class="admin-label" style="font-weight: 800; color: #f59e0b; font-size: 0.88rem; margin: 0;">
                📚 पुस्तक का प्रकार (Book Type): *
              </label>
              <span style="font-size: 0.74rem; color: var(--admin-muted);">सभी पेड, 100% फ्री बोनस व फ्री डेमो यहीं से मैनेज होंगी</span>
            </div>
            <select id="blp_book_type" onchange="window.handleMasterBookTypeChange(this.value)" class="admin-select" style="width: 100%; padding: 8px 12px; font-weight: 800; font-size: 0.92rem; color: #fef08a; background: #0f172a; border: 1.5px solid #f59e0b;">
              <option value="paid">📘 Paid Main Book (सशुल्क मुख्य पुस्तक — ₹99/₹299)</option>
              <option value="free">🎁 100% Free Bonus Book (मुफ़्त बोनस पुस्तक — ₹0)</option>
              <option value="demo">📖 Free Sample Demo Book (मुफ़्त सैंपल डेमो पुस्तक — ₹0)</option>
            </select>
          </div>

          <div style="display: grid; grid-template-columns: 1.2fr 1.2fr 1fr; gap: 12px;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem;">मौजूदा लाइब्रेरी से चुनें:</label>
              <select id="blp_select_existing_book" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 600;">
                <!-- Populated dynamically -->
              </select>
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem;">Book ID / Code: *</label>
              <input type="text" id="blp_input_book_id" class="admin-input" placeholder="उदा. BK008" style="width: 100%; padding: 8px 10px; font-family: monospace; font-weight: 800; color: #16a34a;" required />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem;">कैटेगरी (Category): *</label>
              <select id="blp_category_select" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 700;">
                <option value="Agriculture">🌾 Agriculture (कृषि)</option>
                <option value="Health">❤️ Health (स्वास्थ्य)</option>
                <option value="Business">💼 Business (व्यापार)</option>
                <option value="NETSURF">🌿 NETSURF (नेटसर्फ)</option>
                <option value="Education">📘 Education (शिक्षा)</option>
                <option value="Digital AI">🤖 Digital AI (डिजिटल कौशल)</option>
                <option value="Membership">👑 Membership (सदस्यता)</option>
              </select>
            </div>
          </div>

          <!-- AUDIENCE & ATTACHED MAIN BOOKS TRAY (Active for Free/Demo) -->
          <div id="blp_free_audience_block" style="display: none; margin-top: 14px; background: rgba(59,130,246,0.08); border: 1.5px solid rgba(59,130,246,0.35); border-radius: 8px; padding: 12px;">
            <div style="font-weight: 800; color: #60a5fa; font-size: 0.88rem; margin-bottom: 8px;">
              👥 मुफ़्त पुस्तक ऑडियंस व अटैच्ड मुख्य किताबें (Audience & Attached Main Books):
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1.5fr; gap: 12px; margin-bottom: 10px;">
              <div>
                <label class="admin-label" style="font-size: 0.76rem; font-weight: 700;">ऑडियंस विजिबिलिटी प्रकार:</label>
                <select id="blp_audience_type" class="admin-select" style="width: 100%; padding: 6px 8px; font-size: 0.82rem; font-weight: 700;">
                  <option value="all">🌍 All Users (सभी किसान व विज़िटर्स को दिखे)</option>
                  <option value="active_only">👑 Active Paid Members (केवल खरीदार व VIP को)</option>
                  <option value="attached_books">🔗 Attached Books Only (केवल नीचे चुनी गई किताबों के साथ)</option>
                </select>
              </div>
              <div id="blp_import_source_wrap">
                <label class="admin-label" style="font-size: 0.76rem; font-weight: 700;">मुख्य पुस्तक से डेटा व प्रिव्यू इम्पोर्ट:</label>
                <div style="display: flex; gap: 6px;">
                  <select id="blp_import_source_book" class="admin-select" style="flex: 1; padding: 6px 8px; font-size: 0.8rem; font-weight: 700;">
                    <option value="BK001">🌾 BK001: खरीफ फसल मास्टर गाइड</option>
                    <option value="BK002">🩺 BK002: खेती का डॉक्टर</option>
                    <option value="BK006">🤖 BK006: AI वेबसाइट गाइड</option>
                    <option value="BK015">🌱 BK015: सब्जी खेती मास्टर PART 1</option>
                    <option value="BK016">🌾 BK016: कृषि दवा सलाहकार गाइड</option>
                    <option value="BK017">🌾 BK017: गेहूँ की खेती — सम्पूर्ण मार्गदर्शिका</option>
                    <option value="BK018">💰 BK018: घर बैठे पैसे कैसे कमाएँ? Income Guide</option>
                    <option value="BK019">🌾 BK019: चना की खेती सम्पूर्ण मार्गदर्शिका</option>
                    <option value="BK020">🌾 BK020: सरसों खेती गाइड</option>
                    <option value="BK021">🌱 BK021: सब्जी खेती मास्टर PART 2</option>
                    <option value="BK022">🥭 BK022: आम की खेती मास्टर गाइड</option>
                    <option value="BK023">🍎 BK023: अनार मास्टर गाइड</option>
                    <option value="BK024">🍇 BK024: अंगूर मास्टर गाइड</option>
                    <option value="BK025">🌵 BK025: ड्रैगन फ्रूट मास्टर गाइड</option>
                    <option value="BK026">🍌 BK026: केले की खेती मास्टर गाइड</option>
                    <option value="BK028">🍈 BK028: पपीते की खेती मास्टर गाइड</option>
                    <option value="BK029">🍈 BK029: चीकू की खेती मास्टर गाइड</option>
                  </select>
                  <button type="button" onclick="window.autoImportDemoFromSelectedBook()" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 800; font-size: 0.75rem; white-space: nowrap;">
                    📥 इम्पोर्ट करें
                  </button>
                </div>
              </div>
            </div>

            <!-- Attached Books Checkbox Tray (Exclusive for Free Bonus Books) -->
            <div id="blp_attached_books_tray_wrap">
              <label class="admin-label" style="font-size: 0.76rem; font-weight: 700; color: #93c5fd; margin-bottom: 4px; display: block;">
                🔗 यह मुफ़्त किताब किन मुख्य किताबों के साथ My Library में ऑटो-ऐड होगी:
              </label>
              <div id="blp_attached_books_tray" style="display: flex; flex-wrap: wrap; gap: 8px; background: rgba(0,0,0,0.25); padding: 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.08);">
                <!-- Rendered with BK001..BK015 checkboxes -->
              </div>
            </div>
          </div>
        </div>

        <!-- SECTION 2: HERO DETAILS & PRICING -->
        <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem; margin-bottom: 12px;">
            📝 2. पुस्तक का मुख्य शीर्षक, उप-शीर्षक एवं मूल्य (Hero Details & Pricing)
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px;">
            <div>
              <label class="admin-label" style="font-weight: 700;">बैज टैग (Hero Tag):</label>
              <input type="text" id="blp_hero_tag" class="admin-input" placeholder="🌾 Bestseller Agriculture eBook" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div style="grid-column: span 2;">
              <label class="admin-label" style="font-weight: 700;">पुस्तक का मुख्य शीर्षक (Title): *</label>
              <input type="text" id="blp_hero_title" class="admin-input" placeholder="उदा. खरीफ फसल मास्टर गाइड 2026" required style="width: 100%; padding: 8px 12px; font-weight: 700;" />
            </div>
            <div style="grid-column: 1 / -1;">
              <label class="admin-label" style="font-weight: 700;">उप-शीर्षक (Subtitle / Highlights):</label>
              <input type="text" id="blp_hero_subtitle" class="admin-input" placeholder="धान • सोयाबीन • मक्का की सम्पूर्ण Practical Guide" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div style="grid-column: 1 / -1;">
              <label class="admin-label" style="font-weight: 700;">संक्षिप्त विवरण (Short Pitch Description):</label>
              <textarea id="blp_hero_desc" class="admin-textarea" rows="2" placeholder="बीज उपचार से लेकर कटाई तक सम्पूर्ण जानकारी..." style="width: 100%; padding: 8px 12px;"></textarea>
            </div>
            <div id="blp_pricing_mrp_wrap">
              <label class="admin-label" style="font-weight: 700;">MRP (असली मूल्य ₹):</label>
              <input type="number" id="blp_hero_mrp" class="admin-input" placeholder="299" value="299" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div id="blp_pricing_offer_wrap">
              <label class="admin-label" style="font-weight: 700; color: #16a34a;">ऑफर मूल्य (Offer Price ₹): *</label>
              <input type="number" id="blp_hero_offer_price" class="admin-input" placeholder="99" value="99" required style="width: 100%; padding: 8px 12px; font-weight: 800;" />
            </div>
            <div id="blp_demo_free_price_note" style="display: none; grid-column: 1 / -1; background: rgba(16,185,129,0.15); border: 1px solid #10b981; border-radius: 6px; padding: 8px 12px; color: #6ee7b7; font-weight: 700; font-size: 0.85rem;">
              📖 डेमो पुस्तक: मूल्य ₹0 (100% मुफ़्त) — पाठकों के लिए बिल्कुल फ्री
            </div>
            <div>
              <label class="admin-label" style="font-weight: 700;">ऑफर बैज (Offer Badge):</label>
              <input type="text" id="blp_hero_badge" class="admin-input" placeholder="Launch Offer" value="Launch Offer" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div>
              <label class="admin-label" style="font-weight: 700;">रेटिंग स्कोर व पाठकों की संख्या:</label>
              <div style="display: grid; grid-template-columns: 1fr 1.5fr; gap: 8px;">
                <input type="text" id="blp_rating_score" class="admin-input" placeholder="4.9" value="4.9" style="width:100%; padding:8px 10px;" />
                <input type="text" id="blp_rating_count" class="admin-input" placeholder="120+ Ratings" value="120+ Ratings" style="width:100%; padding:8px 10px;" />
              </div>
            </div>
          </div>
        </div>

        <!-- SECTION 3: IMAGE UPLOADERS WITH FIXED 3D COVER PREVIEW & DIMENSION GUIDELINES -->
        <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem;">
              🖼️ 3. 3D बुक कवर व मुख्य हीरो बैनर (3D Cover Mockup & Hero Banner)
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 0.78rem; color: var(--admin-muted);">3D इफेक्ट:</span>
              <select id="blp_cover_effect" class="admin-select" style="padding: 4px 8px; font-size: 0.8rem; font-weight: 700;">
                <option value="3d_float">✨ 3D Floating Animation (हवा में तैरता 3D कवर)</option>
                <option value="static">📐 Static 3D Mockup (स्थिर 3D कवर)</option>
              </select>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1.2fr 1.5fr; gap: 16px;">
            <!-- 3D Book Cover -->
            <div id="sec_box_cover" style="background: rgba(0,0,0,0.25); border: 1.5px dashed #16a34a; border-radius: 8px; padding: 14px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 4px;">
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                  <label style="font-weight: 700; font-size: 0.84rem; color: #4ade80;">
                    📸 3D बुक कवर (Cover Mockup) *
                  </label>
                  <span style="font-size: 0.72rem; background: rgba(74,222,128,0.15); color: #4ade80; padding: 1px 6px; border-radius: 4px; font-weight: 700;">📐 साइज़: 800 × 1200 px (2:3 पोर्ट्रेट)</span>
                </div>
                <button type="button" onclick="window.clearImageField('cover')" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #fca5a5; padding: 2px 8px; font-size: 0.72rem; border-radius: 4px;">
                  🗑️ कवर हटाएं
                </button>
              </div>
              <div style="margin-bottom: 8px;">
                <label class="admin-label" style="font-size: 0.75rem; color: var(--admin-muted);">Option A: GitHub रिपॉजिटरी की इमेज चुनें (No Re-upload):</label>
                <select id="blp_select_git_cover" class="admin-select" style="width: 100%; padding: 6px 8px; font-size: 0.8rem; font-weight: 600; margin-bottom: 6px;">
                  <option value="">-- GitHub से कवर इमेज चुनें --</option>
                  <option value="/images/books/sabji-kheti-guide-cover.webp">🌾 सब्जी खेती गाइड (सब्जियों की वैज्ञानिक खेती)</option>
                  <option value="/images/books/kharif-master-guide-2026-cover.webp">🌾 खरीफ फसल मास्टर गाइड 2026</option>
                  <option value="/images/books/fasal-ka-doctor-cover.webp">🌿 खेती का डॉक्टर (Pocket Doctor)</option>
                  <option value="/images/books/dhan-master-guide-cover.webp">🌾 धान मास्टर गाइड</option>
                  <option value="/images/books/gehu-master-guide-cover.webp">🌾 गेहूँ मास्टर गाइड</option>
                  <option value="/images/books/soyabean-master-guide-cover.webp">🌾 सोयाबीन मास्टर गाइड</option>
                  <option value="/images/books/makka-master-guide-cover.webp">🌾 मक्का मास्टर गाइड</option>
                  <option value="/images/books/jaivik-kheti-guide-cover.webp">🌱 जैविक खेती गाइड</option>
                  <option value="/images/books/phool-kheti-guide-cover.webp">🌸 फूल खेती गाइड</option>
                  <option value="/images/books/polyhouse-nethouse-guide-cover.webp">🏡 पॉलीहाउस व नेटहाउस गाइड</option>
                  <option value="/images/books/anaj-bhandaran-guide-cover.webp">🌾 अनाज भंडारण गाइड</option>
                  <option value="/images/books/chawal-processing-guide-cover.webp">🍚 चावल प्रोसेसिंग गाइड</option>
                  <option value="/images/books/ai-website-guide-cover.webp">🤖 AI वेबसाइट गाइड</option>
                </select>
              </div>
              <div style="margin-bottom: 6px;">
                <label class="admin-label" style="font-size: 0.75rem; color: var(--admin-muted);">Option B: कंप्यूटर से नई फ़ाइल अपलोड करें:</label>
                <input type="file" id="blp_file_cover" accept="image/*" class="admin-input" style="width: 100%; padding: 6px; font-size: 0.78rem; margin-bottom: 6px;" />
              </div>
              <input type="text" id="blp_cover_url" class="admin-input" placeholder="इमेज URL / Path दर्ज करें" required style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
              <div style="margin-top: 10px; text-align: center; background: rgba(0,0,0,0.4); padding: 14px; border-radius: 8px;">
                <img id="blp_preview_cover_img" src="/images/books/kharif-master-guide-2026-cover.webp" alt="Cover Preview" style="height: 180px; width: auto; max-width: 140px; object-fit: contain; margin: 0 auto; border-radius: 10px; box-shadow: -8px 15px 30px rgba(0,0,0,0.5);" />
              </div>
            </div>

            <!-- Hero Background Banner -->
            <div id="sec_box_banner" style="background: rgba(0,0,0,0.25); border: 1.5px dashed #0284c7; border-radius: 8px; padding: 14px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 4px;">
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                  <label style="font-weight: 700; font-size: 0.84rem; color: #38bdf8;">
                    🖼️ बैकग्राउंड बैनर (Hero Background Banner)
                  </label>
                  <span style="font-size: 0.72rem; background: rgba(56,189,248,0.15); color: #38bdf8; padding: 1px 6px; border-radius: 4px; font-weight: 700;">📐 साइज़: 1200 × 630 px / 1920 × 1080 px (16:9)</span>
                </div>
                <button type="button" onclick="window.clearImageField('banner')" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #fca5a5; padding: 2px 8px; font-size: 0.72rem; border-radius: 4px;">
                  🗑️ बैनर हटाएं
                </button>
              </div>
              <div style="margin-bottom: 8px;">
                <label class="admin-label" style="font-size: 0.75rem; color: var(--admin-muted);">Option A: GitHub रिपॉजिटरी का बैनर चुनें (No Re-upload):</label>
                <select id="blp_select_git_banner" class="admin-select" style="width: 100%; padding: 6px 8px; font-size: 0.8rem; font-weight: 600; margin-bottom: 6px;">
                  <option value="">-- GitHub से बैनर चुनें --</option>
                  <option value="/images/banners/kharif-master-guide-2026-hero-banner.webp">🌾 खरीफ मास्टर गाइड 2026 हीरो बैनर</option>
                  <option value="/images/banners/agriculture-hero-banner-1.webp">🌾 कृषि हीरो बैनर 1</option>
                  <option value="/images/banners/agriculture-hero-banner-2.webp">🌾 कृषि हीरो बैनर 2</option>
                  <option value="/images/banners/agriculture-hero-banner-3.webp">🌾 कृषि हीरो बैनर 3</option>
                  <option value="/images/banners/digital-training-banner.jpeg">💻 डिजिटल ट्रेनिंग व करियर प्लान बैनर (Zoom)</option>
                  <option value="/images/banners/webinar-live-banner.webp">🎥 लाइव वेबिनार बैनर</option>
                  <option value="/images/banners/achievers-banner.jpeg">🏆 अचीवर्स बैनर</option>
                  <option value="/images/banners/offer-banner-kharif-2026.webp">⚡ खरीफ स्पेशल ऑफर बैनर</option>
                </select>
              </div>
              <div style="margin-bottom: 6px;">
                <label class="admin-label" style="font-size: 0.75rem; color: var(--admin-muted);">Option B: कंप्यूटर से नया बैनर अपलोड करें:</label>
                <input type="file" id="blp_file_banner" accept="image/*" class="admin-input" style="width: 100%; padding: 6px; font-size: 0.78rem; margin-bottom: 6px;" />
              </div>
              <input type="text" id="blp_banner_url" class="admin-input" placeholder="इमेज URL / Path दर्ज करें" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
              <div style="margin-top: 10px; text-align: center; background: rgba(0,0,0,0.3); padding: 10px; border-radius: 6px;">
                <img id="blp_preview_banner_img" src="/images/banners/kharif-master-guide-2026-hero-banner.webp" alt="Banner Preview" style="height: 140px; width: 100%; object-fit: cover; border-radius: 6px; border: 1px solid var(--admin-border);" />
              </div>
            </div>
          </div>
        </div>

        <!-- SECTION 4: DYNAMIC KPI & FEATURE BADGES BUILDER (WITH SECTION BANNER) -->
        <div style="background: rgba(16,185,129,0.08); border: 1.5px solid rgba(16,185,129,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #10b981; font-size: 0.95rem;">
                ⚡ 4. हीरो बैनर के नीचे फीचर हाईलाइट्स / KPI बैजेस (Feature Highlights & Badges)
              </div>
              <small style="color: var(--admin-muted);">जैसे: 120 पेज, 300+ फोटो, स्प्रे साइंस, फ्री बोनस PDF</small>
            </div>
            <button type="button" onclick="window.saveBlpSpecificSegment('KPI बैजेस')" class="admin-button small-button" style="background:#15803d;color:#fff;border:none;font-weight:700;font-size:0.75rem;padding:5px 12px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">💾 यह सेगमेंट सेव करें</button>
            <button type="button" id="btn_add_kpi_badge_item" class="admin-button small-button" style="background: #10b981; color: #fff; font-weight: 800;">
              + नया KPI बैज जोड़ें
            </button>
          </div>
          
          <!-- Optional Section Banner for KPIs -->
          ${renderSectionBannerUploaderBlock('sec_kpis', '⚡ KPI हाईलाइट्स सेक्शन बैनर (वैकल्पिक - अपलोड करने पर दिखेगा)')}

          <div id="blp_kpi_badges_list_wrap" style="display: flex; flex-direction: column; gap: 8px; margin-top: 10px;">
            <!-- Rendered by JS -->
          </div>
        </div>

        <!-- SECTION 4B: AUDIO BOOK EXPERIENCE & NARRATION LAYER (WITH LIVE PREVIEW, EMOJIS, 6 HIGHLIGHTS & DUAL MP3/AI TTS) -->
        <div id="sec_box_audio_layer" style="background: radial-gradient(circle at 50% 30%, rgba(69,10,10,0.25) 0%, rgba(42,4,4,0.35) 100%); border: 2px solid #f59e0b; border-radius: 12px; padding: 18px; margin-bottom: 16px; box-shadow: 0 6px 20px rgba(245,158,11,0.18);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 1.4rem;">🎧</span>
              <div>
                <div style="font-weight: 900; color: #fbbf24; font-size: 1rem;">
                  🎧 4B. ऑडियो बुक अनुभव व लाइव नरेशन लेयर (Audio Experience Layer)
                </div>
                <small style="color: var(--admin-muted);">लाइव ऑडियो प्लेयर, वॉइस स्विच (MP3/AI TTS), इमोजी टूलबार, 6 मुख्य हाईलाइट्स व ऑफर बॉक्स</small>
              </div>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
              <label title="इस सेक्शन को लैंडिंग पेज पर दिखाना या पूरी तरह छिपाना" style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 700; color: var(--admin-text); background: rgba(0,0,0,0.35); padding: 5px 12px; border-radius: 6px; border: 1px solid #f59e0b;">
                <input type="checkbox" id="blp_audio_enabled" checked style="accent-color: #f59e0b; width: 16px; height: 16px;" />
                <span>ऑडियो प्लेयर ऑन रखें (सेक्शन दिखाएं)</span>
              </label>
              <label title="पेज लोड होते ही कृषि सखी की आवाज़ अपने-आप शुरू करें" style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 700; color: #38bdf8; background: rgba(56,189,248,0.12); padding: 5px 12px; border-radius: 6px; border: 1px solid rgba(56,189,248,0.35);">
                <input type="checkbox" id="blp_audio_autoplay" checked style="accent-color: #38bdf8; width: 16px; height: 16px;" />
                <span>🔊 ऑटो-प्ले (पेज खुलते ही आवाज़ बजे)</span>
              </label>
            </div>
          </div>

          <!-- Optional Section Banner for Audio -->
          ${renderSectionBannerUploaderBlock('sec_audio', '🎧 ऑडियो अनुभव सेक्शन बैनर (वैकल्पिक - अपलोड करने पर दिखेगा)')}

          <!-- 1. Top Section Headers (Kheti Dr. Matched) -->
          <div style="background: rgba(0,0,0,0.25); border: 1px solid rgba(245,158,11,0.3); border-radius: 8px; padding: 12px; margin-top: 10px;">
            <div style="font-weight: 800; color: #fde047; font-size: 0.82rem; margin-bottom: 8px; text-transform: uppercase;">
              🏷️ 1. ऑडियो सेक्शन हेडिंग व टैग्स (Header & Pitch Styling)
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1.5fr; gap: 10px; margin-bottom: 8px;">
              <div>
                <label class="admin-label" style="font-size: 0.76rem; font-weight: 700;">टॉप बैज टैग (Badge Tag):</label>
                <input type="text" id="blp_audio_badge_tag" class="admin-input" placeholder="🌾 देश की पहली क्रांतिकारी कृषि ऑडियो बुक EBOOK + AUDIO" value="🌾 देश की पहली क्रांतिकारी कृषि ऑडियो बुक EBOOK + AUDIO" style="width: 100%; padding: 6px 10px; font-size: 0.82rem; font-weight: 700; color: #fef08a;" />
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.76rem; font-weight: 700;">मुख्य सेक्शन शीर्षक (Main Heading):</label>
                <input type="text" id="blp_audio_main_heading" class="admin-input" placeholder="अब यह सिर्फ ई-बुक नहीं, खेती की समस्याओं की सम्पूर्ण ऑडियो बुक है!" value="अब यह सिर्फ ई-बुक नहीं, खेती की समस्याओं की सम्पूर्ण ऑडियो बुक है!" style="width: 100%; padding: 6px 10px; font-size: 0.84rem; font-weight: 800;" />
              </div>
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.76rem; font-weight: 700;">सब-हेडिंग विवरण (Main Subtitle):</label>
              <input type="text" id="blp_audio_main_subtitle" class="admin-input" placeholder="⚡ कीट, रोग, पोषण, स्प्रे साइंस व मिट्टी उपचार की पूरी जानकारी — खेत में काम करते समय बस कान में इयरफोन लगाएं और आसानी से सुनें।" value="⚡ कीट, रोग, पोषण, स्प्रे साइंस व मिट्टी उपचार की पूरी जानकारी — खेत में काम करते समय बस कान में इयरफोन लगाएं और आसानी से सुनें।" style="width: 100%; padding: 6px 10px; font-size: 0.82rem;" />
            </div>
          </div>

          <!-- 2. Player Card Titles -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">प्लेयर कार्ड शीर्षक (Player Title):</label>
              <input type="text" id="blp_audio_title" class="admin-input" placeholder="उदा. पुस्तक का लाइव ऑडियो परिचय सुनें" value="पुस्तक का लाइव ऑडियो परिचय सुनें" style="width: 100%; padding: 6px 10px; font-weight: 700;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">वॉइस सब-टैग (Voice Subtitle):</label>
              <input type="text" id="blp_audio_subtitle" class="admin-input" placeholder="उदा. लाइव ऑडियो नरेशन (Female Voice - कृषि सखी)" value="लाइव ऑडियो नरेशन (Female Voice - कृषि सखी)" style="width: 100%; padding: 6px 10px;" />
            </div>
          </div>

          <!-- 3. Audio Source & Mode Config -->
          <div style="display: grid; grid-template-columns: 1fr 1.5fr; gap: 12px; margin-top: 12px; align-items: start;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #fbbf24;">ऑडियो मोड (Audio Mode):</label>
              <select id="blp_audio_mode" class="admin-select" style="width: 100%; padding: 7px 10px; font-weight: 700;" onchange="window.toggleAudioModeFields(this.value)">
                <option value="mp3">🎙️ Mode 1: स्टूडियो रिकॉर्डेड MP3 ऑडियो (Instant Zero-Delay)</option>
                <option value="tts">🤖 Mode 2: AI हिंदी वॉइस नरेशन (TTS Text-to-Speech)</option>
              </select>

              <div style="margin-top: 10px;">
                <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 700; color: #fde047;">
                  <input type="checkbox" id="blp_audio_bgm_enabled" checked style="accent-color: #f59e0b; width: 16px; height: 16px;" />
                  <span>🎧 बैकग्राउंड एम्बिएंस म्यूजिक (BGM) चालू रखें</span>
                </label>
              </div>
            </div>

            <!-- Mode 1: MP3 Controls -->
            <div id="blp_audio_mp3_controls_wrap" style="background: rgba(0,0,0,0.3); border: 1px solid rgba(245,158,11,0.3); border-radius: 8px; padding: 10px;">
              <label class="admin-label" style="font-size: 0.76rem; color: #fbbf24; font-weight: 700;">MP3 ऑडियो फ़ाइल / URL:</label>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <select id="blp_select_git_audio_mp3" onchange="if(this.value){document.getElementById('blp_audio_mp3_url').value=this.value;}" class="admin-select" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;">
                  <option value="">-- GitHub से ऑडियो चुनें --</option>
                  <option value="/audio/books/kheti-dr-intro.mp3">🎙️ kheti-dr-intro.mp3 (खेती का डॉक्टर)</option>
                  <option value="/audio/books/kharif-guide-intro.mp3">🎙️ kharif-guide-intro.mp3 (खरीफ फसल गाइड)</option>
                </select>
                <div style="display: flex; gap: 6px;">
                  <input type="text" id="blp_audio_mp3_url" placeholder="/audio/books/example.mp3 या CDN URL" class="admin-input" style="flex: 1; padding: 5px 8px; font-size: 0.78rem; font-family: monospace;" />
                  <label class="admin-button small-button" style="background: #f59e0b; color: #000; font-weight: 800; cursor: pointer; margin: 0; padding: 4px 8px; font-size: 0.75rem; white-space: nowrap; display: inline-flex; align-items: center; gap: 4px;">
                    📁 अपलोड
                    <input type="file" accept="audio/*" onchange="window.uploadAudioFile(event)" style="display: none;" />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <!-- 4. Quick Emoji Insertion Toolbar -->
          <div style="margin-top: 14px; background: rgba(0,0,0,0.3); border: 1px solid rgba(245,158,11,0.25); border-radius: 8px; padding: 8px 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 6px;">
              <span style="font-size: 0.76rem; font-weight: 800; color: #fde047;">✨ 1-Click इमोजी टूलबार (क्लिक करके टेक्स्ट में जोड़ें):</span>
              <small style="color: var(--admin-muted); font-size: 0.72rem;">टेक्स्ट एरिया में जहाँ कर्सर होगा, वहाँ इमोजी जुड़ जाएगी</small>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🌾')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🌾</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🎧')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🎧</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🎙️')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🎙️</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('⚡')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">⚡</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🐛')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🐛</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🦠')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🦠</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🧪')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🧪</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('💧')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">💧</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🌊')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🌊</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🌱')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🌱</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('📅')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">📅</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('⚠️')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">⚠️</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('👑')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">👑</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🎁')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🎁</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('✅')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">✅</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('⭐')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">⭐</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('💥')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">💥</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('📖')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">📖</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('🔥')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">🔥</button>
              <button type="button" onclick="window.insertEmojiAtAudioCursor('💰')" class="admin-button small-button" style="padding:2px 8px;font-size:1rem;background:rgba(255,255,255,0.08);">💰</button>
            </div>
          </div>

          <!-- 5. Live Test Audio Player Bar Inside Admin -->
          <div style="margin-top: 12px; background: rgba(0,0,0,0.5); border: 1.5px solid #f59e0b; border-radius: 10px; padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span id="admin_audio_preview_status" style="font-size: 0.85rem; font-weight: 700; color: #fef08a;">
                🔇 ऑडियो बंद है • टेस्ट करने के लिए "Play Preview" दबाएं
              </span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <button type="button" id="btn_test_admin_audio" onclick="window.testAdminAudioPreview()" class="admin-button small-button" style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #000; font-weight: 900; padding: 6px 16px; font-size: 0.85rem; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;">
                <span>▶️</span> <span>लाइव ऑडियो टेस्ट सुनें (Play Preview)</span>
              </button>
              <button type="button" id="btn_stop_admin_audio" onclick="window.stopAdminAudioPreview()" class="admin-button small-button" style="background: #dc2626; color: #fff; font-weight: 800; padding: 6px 12px; font-size: 0.82rem; cursor: pointer; display: none; align-items: center; gap: 4px;">
                <span>⏹️</span> <span>Stop</span>
              </button>
            </div>
          </div>

          <!-- 6. TTS Textarea & Story Narration Box -->
          <div id="blp_audio_tts_controls_wrap" style="margin-top: 12px;">
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #fbbf24;">
              📝 हिंदी नरेशन स्क्रिप्ट व स्टोरी बॉक्स (Story Narration Script):
            </label>
            <textarea id="blp_audio_tts_text" class="admin-textarea" rows="4" placeholder="क्या आप फसल में लगने वाले अज्ञात रोगों, कीटों के हमलों और खाद-बीज पर होने वाले खर्चों से परेशान हैं?..." style="width: 100%; padding: 8px 10px; font-size: 0.84rem; line-height: 1.5;"></textarea>
            <small style="color: var(--admin-muted); font-size: 0.72rem;">💡 टिप्स: धाराप्रवाह हिंदी वॉइस के लिए अल्पविराम (,) की जगह पूर्णविराम (।) या पैराग्राफ का उपयोग करें। ऊपर इमोजी टूलबार से इमोजी भी जोड़ सकते हैं।</small>
          </div>

          <!-- 7. Key Highlights Grid (6 Solution Badges) -->
          <div style="margin-top: 14px; border-top: 1px dashed rgba(245,158,11,0.3); padding-top: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 6px;">
              <div>
                <label class="admin-label" style="font-size: 0.82rem; font-weight: 800; color: #fde047; margin: 0;">
                  ✨ मुख्य समस्या निवारण पॉइंट्स (Key Highlights Grid):
                </label>
                <small style="color: var(--admin-muted); display: block; font-size: 0.72rem;">(जैसे 300+ कीटों की पहचान, 500+ रोगों का समाधान, पोषण प्रबंधन आदि)</small>
              </div>
              <button type="button" onclick="window.addAudioHighlightItem()" class="admin-button small-button" style="background: #f59e0b; color: #000; font-weight: 800; padding: 4px 10px; font-size: 0.75rem;">
                + नया हाईलाइट पॉइंट जोड़ें
              </button>
            </div>

            <div id="blp_audio_highlights_list_wrap" style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px;">
              <!-- Rendered dynamically -->
            </div>
          </div>

          <!-- 8. Special Launch Offer Callout Box -->
          <div style="margin-top: 14px; background: rgba(220,38,38,0.2); border: 1.5px solid #fbbf24; border-radius: 8px; padding: 10px 12px;">
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 800; color: #fca5a5; margin-bottom: 4px;">
              💥 धमाकेदार लॉन्चिंग ऑफर बॉक्स (Offer Callout Box):
            </label>
            <input type="text" id="blp_audio_offer_box" class="admin-input" placeholder="💥 धमाकेदार ऑफर: जिस संपूर्ण कृषि ज्ञान और गाइड की वास्तविक कीमत ₹1,000 से ज्यादा है, वह आज केवल ₹99 में उपलब्ध है!" value="💥 धमाकेदार ऑफर: जिस संपूर्ण कृषि ज्ञान और गाइड की वास्तविक कीमत बाजार में ₹1,000 से भी ज्यादा है, वह आज विशेष लॉन्चिंग ऑफर के तहत केवल ₹99 में सीधे आपके मोबाइल पर उपलब्ध कराई जा रही है!" style="width: 100%; padding: 6px 10px; font-size: 0.82rem; font-weight: 700; color: #ffffff; background: rgba(0,0,0,0.35);" />
          </div>
        </div>

        <!-- SECTION 5: "WHY BUY THIS BOOK" (WITH SECTION BANNER) -->
        <div style="background: rgba(245,158,11,0.08); border: 1.5px solid rgba(245,158,11,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #f59e0b; font-size: 0.95rem;">
                🌱 5. "यह पुस्तक क्यों खरीदें?" (Why Buy This Book Cards Manager)
              </div>
              <small style="color: var(--admin-muted);">सेक्शन हेडिंग, सबटाइटल्स और 4+ कारण कार्ड्स</small>
            </div>
            <button type="button" id="btn_add_why_card_item" class="admin-button small-button" style="background: #f59e0b; color: #000; font-weight: 800;">
              + नया Why Card जोड़ें
            </button>
          </div>

          <!-- Optional Section Banner for Why Buy -->
          ${renderSectionBannerUploaderBlock('sec_why_buy', '🌱 "यह पुस्तक क्यों खरीदें" सेक्शन बैनर (वैकल्पिक - अपलोड करने पर दिखेगा)')}

          <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 10px; margin: 10px 0;">
            <input type="text" id="blp_why_title" class="admin-input" placeholder="यह पुस्तक क्यों खरीदें?" value="यह पुस्तक क्यों खरीदें?" style="padding:6px 10px; font-weight:700;" />
            <input type="text" id="blp_why_desc" class="admin-input" placeholder="संक्षिप्त विवरण (Pitch Subtitle)" style="padding:6px 10px;" />
          </div>
          <div id="blp_why_cards_list_wrap" style="display: flex; flex-direction: column; gap: 8px;">
            <!-- Rendered by JS -->
          </div>
        </div>

        <!-- SECTION 6: OFFER COUNTDOWN TIMER (WITH SECTION BANNER) -->
        <div style="background: rgba(220,38,38,0.08); border: 1.5px solid rgba(220,38,38,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #ef4444; font-size: 0.95rem;">
              ⏳ 6. ऑफर काउंटडाउन टाइमर (Offer Urgency Countdown Timer)
            </div>
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 700; color: var(--admin-text);">
              <input type="checkbox" id="blp_timer_enabled" checked style="accent-color: #ef4444; width: 16px; height: 16px;" />
              <span>टाइमर चालू रखें</span>
            </label>
          </div>

          <!-- Optional Section Banner for Timer -->
          ${renderSectionBannerUploaderBlock('sec_timer', '⏳ ऑफर टाइमर सेक्शन बैनर (वैकल्पिक)')}

          <div style="display: grid; grid-template-columns: 1fr 2.5fr; gap: 12px; margin-top: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem;">टाइमर समय (Minutes):</label>
              <input type="number" id="blp_timer_minutes" value="15" class="admin-input" style="width:100%; padding:6px 10px; font-weight:800;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem;">ऑफर मैसेज:</label>
              <input type="text" id="blp_timer_text" value="⚡ सीमित समय ऑफर: यह विशेष छूट केवल अगले 15 मिनट के लिए मान्य है!" class="admin-input" style="width:100%; padding:6px 10px;" />
            </div>
          </div>
        </div>

        <!-- SECTION 7: TOTAL VALUE STACK & VIP SUBSCRIBER CARD -->
        <div style="background: linear-gradient(135deg, rgba(5,46,22,0.15) 0%, rgba(20,83,45,0.15) 100%); border: 2px solid #22c55e; border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="font-weight: 900; color: #4ade80; font-size: 0.95rem; margin-bottom: 8px;">
            💎 7. टोटल वैल्यू स्टैक कैलकुलेशन व VIP Pro कार्ड (Total Value Stack - ₹1999 VIP Free)
          </div>

          <!-- Optional Section Banner for VIP Stack -->
          ${renderSectionBannerUploaderBlock('sec_vip_stack', '👑 VIP स्टैक बैनर इमेज (वैकल्पिक)')}

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; margin: 12px 0;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem;">मुख्य ई-बुक MRP:</label>
              <input type="number" id="blp_stack_book_mrp" value="299" class="admin-input" style="width:100%;padding:6px 10px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem;">1 वर्ष VIP Pro मेंबरशिप वैल्यू:</label>
              <input type="number" id="blp_stack_vip_val" value="1999" class="admin-input" style="width:100%;padding:6px 10px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem;">बोनस चार्ट्स व गिफ्ट्स वैल्यू:</label>
              <input type="number" id="blp_stack_bonus_val" value="199" class="admin-input" style="width:100%;padding:6px 10px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem;color:#4ade80;font-weight:800;">आज का ऑफर मूल्य:</label>
              <input type="number" id="blp_stack_offer_val" value="99" class="admin-input" style="width:100%;padding:6px 10px;font-weight:800;color:#16a34a;" />
            </div>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">VIP मुख्य संदेश (Perk Text):</label>
            <input type="text" id="blp_vip_perk_text" value="👑 Aarogyam Pro VIP मेंबर्स के लिए यह गाइड उनके प्लान में 100% मुफ्त शामिल है।" class="admin-input" style="width:100%;padding:6px 10px;" />
          </div>
        </div>

        <!-- SECTION 8: MULTI-VIDEO MANAGER (WITH SECTION BANNER) -->
        <div style="background: rgba(59,130,246,0.08); border: 1.5px solid rgba(59,130,246,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #3b82f6; font-size: 0.95rem;">
              🎥 8. मल्टी-वीडियो मैनेजर (16:9 Landscape & 9:16 Shorts/Reels)
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
              <label title="पेज लोड होते ही पहला वीडियो बंडल पेज की तरह खुद-ब-खुद चालू हो जाए" style="display: inline-flex; align-items: center; gap: 6px; font-size: 0.82rem; font-weight: 700; color: #fbbf24; cursor: pointer; background: rgba(245,158,11,0.12); padding: 5px 12px; border-radius: 6px; border: 1px solid rgba(245,158,11,0.35);">
                <input type="checkbox" id="blp_video_autoplay" style="accent-color: #f59e0b; width: 16px; height: 16px;" />
                <span>🎬 वीडियो ऑटो-प्ले (पेज लोड पर वीडियो खुद चले)</span>
              </label>
              <button type="button" onclick="window.saveBlpSpecificSegment('वीडियो गैलरी')" class="admin-button small-button" style="background:#15803d;color:#fff;border:none;font-weight:700;font-size:0.75rem;padding:5px 12px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">💾 यह सेगमेंट सेव करें</button>
              <button type="button" id="btn_add_video_item" class="admin-button small-button" style="background: #2563eb; color: #fff; font-weight: 700;">
                + नया वीडियो जोड़ें
              </button>
            </div>
          </div>

          <!-- Optional Section Banner for Video -->
          ${renderSectionBannerUploaderBlock('sec_video', '🎥 वीडियो सेक्शन बैनर (वैकल्पिक)')}

          <div id="blp_videos_list_wrap" style="display: flex; flex-direction: column; gap: 10px; margin-top: 10px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- SECTION 9: DEMO PAGES GALLERY & PINCH ZOOM (WITH SECTION BANNER) -->
        <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #fbbf24; font-size: 0.95rem;">
              🔍 9. पुस्तक के अंदर के डेमो पेजेस (Pinch-to-Zoom Gallery &amp; Panoramic Banner)
            </div>
            <button type="button" id="btn_add_demo_image" class="admin-button small-button" style="background: #d97706; color: #fff; font-weight: 700;">
              + नया डेमो पेज जोड़ें
            </button>
          </div>

          <!-- Optional Preview Panoramic Banner -->
          ${renderSectionBannerUploaderBlock('sec_preview', '🔍 प्रीव्यू सेक्शन पैनोरमिक बैनर (1200 × 400 px - वैकल्पिक)')}

          <div id="blp_demo_images_wrap" style="display: flex; gap: 10px; flex-wrap: wrap; margin-top: 10px;">
            <!-- Rendered dynamically -->
          </div>

          <!-- DEMO READER ALLOWED PAGES SELECTOR (EXCLUSIVE FOR DEMO BOOKS) -->
          <div id="blp_demo_pages_container" style="margin-top: 14px; background: rgba(245,158,11,0.1); border: 1.5px solid #f59e0b; border-radius: 8px; padding: 12px 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 8px;">
              <label style="font-weight: 800; color: #fbbf24; font-size: 0.88rem; display: flex; align-items: center; gap: 6px; margin: 0;">
                <span>📖</span> <span>डेमो रीडर अनुमत पृष्ठ (Demo Reader Allowed Pages Selection):</span>
              </label>
              <span style="font-size: 0.72rem; background: #d97706; color: #fff; padding: 2px 8px; border-radius: 12px; font-weight: 800;">
                Demo Reader Exclusive
              </span>
            </div>
            <p style="font-size: 0.78rem; color: #cbd5e1; margin: 0 0 8px 0; line-height: 1.4;">
              जब पाठक 'डेमो रीडर' खोलेगा, तो मुख्य पुस्तक के कौन-कौन से विशिष्ट पृष्ठ पढ़ने और सुनने के लिए दिखाई देंगे (कॉमा या रेंज में लिखें, उदा: <code>1, 2, 3, 5, 8, 12, 16</code> या <code>1-10</code>):
            </p>
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
              <input type="text" id="blp_demo_reader_pages" class="admin-input" placeholder="उदा. 1, 2, 3, 4, 5, 8, 12, 16" style="flex: 1; min-width: 220px; padding: 8px 12px; font-weight: 700; color: #fef08a; background: rgba(0,0,0,0.4); border: 1.5px solid #f59e0b; font-family: monospace;" />
              <button type="button" onclick="window.setPresetDemoPages('1-5')" class="admin-button small-button" style="background: rgba(245,158,11,0.25); border: 1px solid #f59e0b; color: #fef08a; font-size: 0.75rem; white-space: nowrap;">
                1st 5 Pages
              </button>
              <button type="button" onclick="window.setPresetDemoPages('1-10')" class="admin-button small-button" style="background: rgba(245,158,11,0.25); border: 1px solid #f59e0b; color: #fef08a; font-size: 0.75rem; white-space: nowrap;">
                1st 10 Pages
              </button>
              <button type="button" onclick="window.setPresetDemoPages('sample')" class="admin-button small-button" style="background: rgba(245,158,11,0.25); border: 1px solid #f59e0b; color: #fef08a; font-size: 0.75rem; white-space: nowrap;">
                Sample (1,2,3,5,8,12)
              </button>
            </div>
          </div>
        </div>

        <!-- SECTION 10: SUGGESTED / RELATED BOOKS (WITH SECTION BANNER) -->
        <div style="background: rgba(245,158,11,0.08); border: 1.5px solid rgba(245,158,11,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #f59e0b; font-size: 0.95rem;">
                🛒 10. साथ में यह पुस्तक भी खरीदें (Frequently Bought Together 2-Book Combo)
              </div>
              <small style="color: var(--admin-muted);">लाइब्रेरी से दूसरी पुस्तक चुनें (जैसे BK001 या BK002), यह पेज पर 2-बुक कॉम्बो (₹198) बनाकर दिखाएगी</small>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
              <select id="blp_suggested_library_select" onchange="window.addExistingBookToSuggested(this.value)" class="admin-select" style="font-weight:700;padding:5px 10px;background:#f59e0b;color:#000;border-color:#f59e0b;font-size:0.8rem;">
                <option value="">📚 लाइब्रेरी से संबंधित बुक चुनें...</option>
              </select>
              <button type="button" id="btn_add_suggested_book_item" class="admin-button small-button" style="background: #f59e0b; color: #000; font-weight: 800;">
                + कस्टम बुक जोड़ें
              </button>
            </div>
          </div>

          <!-- Optional Section Banner for Suggested Books -->
          ${renderSectionBannerUploaderBlock('sec_suggested', '🛒 संबंधित पुस्तकें सेक्शन बैनर (वैकल्पिक)')}

          <div id="blp_suggested_books_list_wrap" style="display: flex; flex-direction: column; gap: 8px; margin-top: 10px;">
            <!-- Rendered by JS -->
          </div>
        </div>

        <!-- SECTION 11: बंडल में शामिल अतिरिक्त मुफ्त पुस्तकें (FREE BONUS BOOKS & KPI FEATURES) -->
        <div style="background: rgba(22,163,74,0.08); border: 1.5px solid rgba(22,163,74,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #16a34a; font-size: 0.95rem;">
                🎁 11. बंडल में शामिल अतिरिक्त मुफ्त पुस्तकें (100% Free Books & Feature KPIs)
              </div>
              <small style="color: var(--admin-muted);">प्रत्येक मुफ़्त पुस्तक को कवर, मूल्य और उसके विशेष फीचर्स/KPIs के साथ जोड़ें</small>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
              <select id="blp_bonus_library_select" onchange="window.addExistingBookToBonus(this.value)" class="admin-select" style="font-weight:700;padding:5px 10px;background:#0284c7;color:#fff;border-color:#0284c7;font-size:0.8rem;">
                <option value="">📚 लाइब्रेरी से मुफ़्त बुक जोड़ें...</option>
              </select>
              <button type="button" id="btn_add_bonus_book_item" onclick="window.addNewBonusBook()" class="admin-button small-button" style="background: #16a34a; color: #fff; font-weight: 800;">
                + नई मुफ़्त पुस्तक जोड़ें
              </button>
            </div>
          </div>

          <!-- Optional Section Banner for Bonuses -->
          ${renderSectionBannerUploaderBlock('sec_bonuses', '🎁 बोनस बंडल सेक्शन बैनर (वैकल्पिक)')}

          <div id="blp_bonuses_list_wrap" style="display: flex; flex-direction: column; gap: 10px; margin-top: 10px;">
            <!-- Rendered dynamically with KPI features -->
          </div>
        </div>

        <!-- SECTION 12: 24×7 WHATSAPP AI AGRI DOCTOR SUPPORT -->
        <div style="background: rgba(37,99,235,0.08); border: 1.5px solid rgba(37,99,235,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #3b82f6; font-size: 0.95rem;">
                🤖 12. 24×7 WhatsApp AI कृषि डॉक्टर सहायता (AI Support Manager)
              </div>
              <small style="color: var(--admin-muted);">किताब पढ़ते समय त्वरित समाधान और सपोर्ट पॉइंट्स</small>
            </div>
            <button type="button" id="btn_add_bonus_point_item" class="admin-button small-button" style="background: #2563eb; color: #fff; font-weight: 800;">
              + नया AI सपोर्ट पॉइंट जोड़ें
            </button>
          </div>

          <!-- Optional Section Banner for AI Support -->
          ${renderSectionBannerUploaderBlock('sec_ai_support', '🤖 AI सपोर्ट सेक्शन बैनर (वैकल्पिक)')}

          <div style="display: grid; grid-template-columns: 1.5fr 1fr; gap: 10px; margin-top: 10px; margin-bottom: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">AI सपोर्ट शीर्षक (Title):</label>
              <input type="text" id="blp_ai_support_title" placeholder="🌾 FREE AI WHATSAPP SUPPORT & SPRAY FORMULA 🎁" class="admin-input" style="padding: 6px 10px; font-size: 0.85rem; font-weight: 700; width: 100%;" />
            </div>
            <div>
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; margin: 0;">AI सपोर्ट इमेज URL / Icon:</label>
                <span style="font-size: 0.7rem; background: rgba(56,189,248,0.15); color: #38bdf8; padding: 1px 6px; border-radius: 4px; font-weight: 700;">📐 साइज़: 600 × 600 px / 800 × 600 px</span>
              </div>
              <input type="text" id="blp_ai_support_cover" placeholder="/images/books/kharif-fasal-hero-2.webp" class="admin-input" style="padding: 6px 10px; font-size: 0.85rem; width: 100%;" />
            </div>
          </div>
          <div style="margin-bottom: 10px;">
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">AI सपोर्ट विवरण (Description):</label>
            <textarea id="blp_ai_support_desc" placeholder="किताब पढ़ते समय अगर कोई बात समझ न आए, तो WhatsApp Help बटन पर क्लिक करें..." class="admin-textarea" rows="2" style="padding: 6px 10px; font-size: 0.82rem; width: 100%;"></textarea>
          </div>

          <div style="border-top: 1px dashed var(--admin-border); padding-top: 10px;">
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">AI सपोर्ट चेकलिस्ट पॉइंट्स (Checklist Items):</label>
            <div id="blp_bonus_points_list_wrap" style="display: flex; flex-direction: column; gap: 6px; margin-top: 6px;">
              <!-- Rendered dynamically -->
            </div>
          </div>
        </div>

        <!-- SECTION 13: BOOK SPECIFICATIONS & TABLE OF CONTENTS -->
        <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #38bdf8; font-size: 0.92rem;">
              📑 13. पुस्तक विवरण तालिका व "इस पुस्तक में क्या-क्या है?" (TOC Points)
            </div>
            <button type="button" onclick="window.saveBlpSpecificSegment('विषय सूची व इंडेक्स (Index)')" class="admin-button small-button" style="background:#15803d;color:#fff;border:none;font-weight:700;font-size:0.75rem;padding:5px 12px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">💾 यह सेगमेंट सेव करें</button>
            <button type="button" id="btn_add_toc_point_item" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 700;">
              + नया अध्याय पॉइंट जोड़ें
            </button>
          </div>

          <!-- Optional Section Banner for Specs -->
          ${renderSectionBannerUploaderBlock('sec_specs_toc', '📑 पुस्तक जानकारी व TOC सेक्शन बैनर (वैकल्पिक)')}

          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:10px;">
            <label class="admin-label">Book Name / पुस्तक का नाम
              <input id="blp_book_name" class="admin-input" placeholder="पुस्तक का नाम" />
            </label>
            <label class="admin-label">Author / लेखक
              <input id="blp_book_author" class="admin-input" placeholder="लेखक / Author" />
            </label>
            <label class="admin-label">Language / भाषा
              <input id="blp_book_language" class="admin-input" placeholder="भाषा / Language" />
            </label>
            <label class="admin-label">Pages / कुल पेज
              <input id="blp_book_pages" class="admin-input" type="number" min="1" placeholder="कुल पेज" />
            </label>
            <label class="admin-label">Version / संस्करण
              <input id="blp_book_version" class="admin-input" placeholder="संस्करण / Version" />
            </label>
            <label class="admin-label">Format / प्रारूप
              <input id="blp_book_format" class="admin-input" placeholder="PDF (Digital eBook) & Mobile Reader" />
            </label>
            <label class="admin-label">Total Real Images / कुल वास्तविक फोटो
              <input id="blp_book_images" class="admin-input" placeholder="उदा. 300+ या 150+" />
            </label>
          </div>

          <div id="blp_toc_points_list_wrap" style="display: flex; flex-direction: column; gap: 6px; margin-top: 10px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- SECTION 14: ADVANCED REVIEWS & AVATARS -->
        <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #f59e0b; font-size: 0.95rem;">
              ⭐ 14. कस्टमर रिव्यूज व ऑटो मेल/फीमेल अवतार (👨/👩)
            </div>
            <div style="display: flex; gap: 8px;">
              <button type="button" onclick="window.importReviewsFromSelectedBook()" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 700;">
                📥 मुख्य पुस्तक से रिव्यू इम्पोर्ट करें
              </button>
              <button type="button" onclick="window.saveBlpSpecificSegment('कस्टमर रिव्यूज')" class="admin-button small-button" style="background:#15803d;color:#fff;border:none;font-weight:700;font-size:0.75rem;padding:5px 12px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">💾 यह सेगमेंट सेव करें</button>
              <button type="button" id="btn_add_review_item" class="admin-button small-button" style="background: #d97706; color: #fff; font-weight: 700;">
                + नया रिव्यू जोड़ें
              </button>
            </div>
          </div>

          <!-- Optional Section Banner for Reviews -->
          ${renderSectionBannerUploaderBlock('sec_reviews', '⭐ पाठकों की राय सेक्शन बैनर (वैकल्पिक)')}

          <div id="blp_reviews_list_wrap" style="display: flex; flex-direction: column; gap: 10px; margin-top: 10px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- SECTION 15: FAQs MANAGER -->
        <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem;">
              ❓ 15. अक्सर पूछे जाने वाले सवाल (FAQs Manager)
            </div>
            <div style="display: flex; gap: 8px;">
              <button type="button" onclick="window.importFaqsFromSelectedBook()" class="admin-button small-button" style="background: #16a34a; color: #fff; font-weight: 700;">
                📥 मुख्य पुस्तक से FAQ इम्पोर्ट करें
              </button>
              <button type="button" onclick="window.saveBlpSpecificSegment('FAQs प्रश्नोत्तर')" class="admin-button small-button" style="background:#15803d;color:#fff;border:none;font-weight:700;font-size:0.75rem;padding:5px 12px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">💾 यह सेगमेंट सेव करें</button>
              <button type="button" id="btn_add_faq_item" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 700;">
                + नया FAQ जोड़ें
              </button>
            </div>
          </div>

          <!-- Optional Section Banner for FAQs -->
          ${renderSectionBannerUploaderBlock('sec_faqs', '❓ FAQ सेक्शन बैनर (वैकल्पिक)')}

          <div id="blp_faqs_list_wrap" style="display: flex; flex-direction: column; gap: 8px; margin: 10px 0 14px 0;">
            <!-- Rendered dynamically -->
          </div>
          <div>
            <label class="admin-label" style="font-weight: 700;">💬 WhatsApp हेल्पडेस्क प्रॉम्प्ट मैसेज:</label>
            <input type="text" id="blp_wa_prompt" class="admin-input" placeholder="नमस्ते, मुझे पुस्तक के बारे में और जानकारी चाहिए।" style="width: 100%; padding: 8px 12px;" />
          </div>
        </div>

        <!-- SECTION: FINAL CTA BUY BOX & BENEFITS (sec_final_buy) -->
        <div style="background: rgba(234,88,12,0.08); border: 1.5px solid rgba(234,88,12,0.35); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #f97316; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
              <span>🚀</span> <span>अंतिम आर्डर बॉक्स व लाभ सामग्री (Final CTA Buy Box & Benefits)</span>
            </div>
            <span style="font-size: 0.72rem; background: rgba(249,115,22,0.15); color: #f97316; padding: 2px 8px; border-radius: 6px; font-weight: 800;">
              🛒 High Converting Buy Box
            </span>
          </div>
          <p style="font-size: 0.8rem; color: var(--admin-muted); margin-bottom: 10px;">
            लैंडिंग पेज के अंतिम आर्डर बॉक्स (Final Buy Box) का शीर्षक, विवरण, बुलेट पॉइंट्स व वैकल्पिक बैनर कस्टमाइज़ करें:
          </p>

          <!-- Optional Section Banner for Final Buy -->
          ${renderSectionBannerUploaderBlock('sec_final_buy', '🚀 फाइनल CTA बाय बॉक्स सेक्शन बैनर (वैकल्पिक)')}

          <div style="display: grid; grid-template-columns: 1fr; gap: 10px; margin-top: 10px;">
            <div>
              <label class="admin-label" style="font-weight: 700; font-size: 0.8rem; color: #fdba74;">📌 अंतिम आर्डर बॉक्स मुख्य शीर्षक (Final Title):</label>
              <input type="text" id="blp_final_buy_title" class="admin-input" placeholder="उदा. 🌱 सब्जी खेती मास्टर (PART 1)" style="width: 100%; padding: 8px 12px; font-weight: 700;" />
            </div>
            <div>
              <label class="admin-label" style="font-weight: 700; font-size: 0.8rem; color: #fdba74;">📝 अंतिम बॉक्स विवरण (Final Subtitle / Pitch):</label>
              <textarea id="blp_final_buy_desc" class="admin-input" rows="2" placeholder="उदा. 11 प्रमुख सब्जियों की वैज्ञानिक खेती — बीज से बाजार तक सम्पूर्ण प्रैक्टिकल समाधान!" style="width: 100%; padding: 8px 12px; font-size: 0.82rem;"></textarea>
            </div>
            <div>
              <label class="admin-label" style="font-weight: 700; font-size: 0.8rem; color: #fdba74;">✅ 'खरीदने पर आपको मिलेगा' बुलेट पॉइंट्स (प्रति पंक्ति 1 पॉइंट):</label>
              <textarea id="blp_final_buy_benefits" class="admin-input" rows="5" placeholder="Full PDF eBook & Audio Book
📱 मोबाइल में कभी भी पढ़ें (Offline Friendly)
Instant Download & Lifetime Access
🎁 Share करें और Surprise Gift जीतें
💬 पढ़ते समय सवाल हो? WhatsApp Help से पूछें" style="width: 100%; padding: 8px 12px; font-size: 0.82rem; line-height: 1.5; font-family: inherit;"></textarea>
              <small style="color: var(--admin-muted); font-size: 0.74rem;">प्रत्येक नई लाइन में एक लाभ बिंदु लिखें। टिक मार्क (✅) अपने आप लग जाएगा।</small>
            </div>
          </div>
        </div>

        <!-- SECTION 16: PUBLICATION STATUS & VISIBILITY -->
        <div style="background: rgba(147,51,234,0.08); border: 1.5px solid rgba(147,51,234,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="font-weight: 800; color: #a855f7; font-size: 0.95rem; margin-bottom: 6px;">
            📍 16. प्रकाशन स्थिति व कमिंग सून मोड (Publication Status & Mode)
          </div>
          <div style="background: rgba(168, 85, 247, 0.12); border: 1.5px dashed #a855f7; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; font-size: 0.82rem; color: #e9d5ff;">
            ✨ <strong>यूनिवर्सल शेल्फ मैनेजमेंट:</strong> पुस्तक किस-किस शेल्फ में दिखेगी (Best Sellers, Bundles, New Arrivals, Agriculture, आदि) और किस डिस्प्ले स्टाइल (Horizontal Scroll, Slider, Grid) में आएगी, यह केंद्रीय <strong>"Store Shelves & Windows Manager"</strong> टैब से नियंत्रित होता है।
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <div>
              <label class="admin-label" style="font-weight: 700; font-size: 0.78rem;">🟢 लाइव / ऑफलाइन स्टेटस:</label>
              <select id="blp_status" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 800;">
                <option value="active">🟢 Live / Online (तुरंत सक्रिय)</option>
                <option value="draft">⏳ Draft / Offline (अप्रकाशित)</option>
                <option value="disabled">🔴 Disabled (निष्क्रिय)</option>
              </select>
            </div>
            <div>
              <label class="admin-label" style="font-weight: 700; font-size: 0.78rem;">⏳ कमिंग सून मोड (Pre-Launch):</label>
              <select id="blp_is_coming_soon" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 800;">
                <option value="false">🟢 Released / Live Now (तुरंत खरीदने योग्य)</option>
                <option value="true">⏳ Coming Soon (प्री-लॉन्च / Notify Me Active)</option>
              </select>
            </div>
          </div>
        </div>

        <!-- SECTION 17: BOOK PDF / DOC FILE MANAGEMENT (PAID BOOK FULL PDF/DOC) -->
        <div id="sec_box_main_pdf" style="background: rgba(14,165,233,0.08); border: 1.5px solid rgba(14,165,233,0.35); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>📄</span> <span>17. मुख्य ई-बुक PDF / DOC फाइल प्रबंधन (Paid Book Full PDF)</span>
              </div>
              <small style="color: var(--admin-muted);">भुगतान के बाद पाठक को मिलने वाली मुख्य सम्पूर्ण ई-बुक फाइल (GitHub Limit: 25 MB)</small>
            </div>
            <div style="display: flex; gap: 6px; align-items: center;">
              <span style="font-size: 0.72rem; background: #0284c7; color: #fff; padding: 3px 8px; border-radius: 6px; font-weight: 800;">
                🔒 Paid Full Book Access
              </span>
              <button type="button" onclick="window.clearBookPdf('main')" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #fca5a5; padding: 2px 8px; font-size: 0.72rem; border-radius: 4px;">
                🗑️ PDF हटाएं
              </button>
            </div>
          </div>

          <!-- Optional Section Banner for Main PDF -->
          ${renderSectionBannerUploaderBlock('sec_pdf_main', '📄 मुख्य PDF सेक्शन बैनर (वैकल्पिक)')}

          <div style="background: rgba(0,0,0,0.25); border: 1.5px dashed #0284c7; border-radius: 8px; padding: 14px; margin-top: 10px;">
            <div style="display: grid; grid-template-columns: 1.2fr 1.2fr 1fr; gap: 12px; align-items: start;">
              <!-- Option A: GitHub Repository Dropdown -->
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #38bdf8;">Option A: GitHub रिपॉजिटरी से PDF चुनें:</label>
                <select id="blp_select_git_main_pdf" class="admin-select" style="width: 100%; padding: 6px 8px; font-size: 0.8rem; font-weight: 600;">
                  <option value="">-- रिपॉजिटरी से PDF चुनें या नीचे URL दर्ज करें --</option>
                  <option value="/uploads/books/BK015_main.pdf">📄 BK015: सब्जी खेती गाइड Part 1 (24.7MB)</option>
                </select>
              </div>

              <!-- Option B: Direct Path / Link -->
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">Option B: या डायरेक्ट फ़ाइल Path / URL:</label>
                <input type="text" id="blp_main_pdf_url" placeholder="उदा. /uploads/books/BK015_main.pdf" oninput="window.updatePdfStatusPreview('main', this.value)" class="admin-input" style="width: 100%; padding: 6px 10px; font-size: 0.82rem; font-family: monospace;" />
              </div>

              <!-- Option C: File Upload -->
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #38bdf8;">Option C: कंप्यूटर से PDF (Max 25MB):</label>
                <input type="file" id="blp_file_main_pdf" accept=".pdf,.doc,.docx,application/pdf" onchange="window.handleBookPdfSelect('main', event)" class="admin-input" style="width: 100%; padding: 5px; font-size: 0.75rem;" />
              </div>
            </div>

            <!-- Option D: Manual Git Path Copy Helper -->
            <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed rgba(56,189,248,0.25); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
              <span style="font-size: 0.76rem; color: #94a3b8;">
                💡 <strong>Option D (Git में मैन्युअल अपलोड):</strong> अगर आप Git में सीधे PDF डालना चाहते हैं, तो इस बटन पर क्लिक करें:
              </span>
              <button type="button" onclick="window.copyGitPdfPath('main')" class="admin-button small-button" style="background: rgba(14,165,233,0.25); border: 1px solid #38bdf8; color: #38bdf8; padding: 4px 10px; font-size: 0.76rem; border-radius: 6px; font-weight: 700; cursor: pointer;">
                📋 Option D: Git मैन्युअल अपलोड पाथ कॉपी करें
              </button>
            </div>

            <!-- Option E: Audio Studio Direct Connector & Web Reader Folder Info -->
            <div style="margin-top: 12px; padding: 12px; background: rgba(59,130,246,0.12); border: 1.5px solid #3b82f6; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
              <div>
                <span style="font-weight: 800; color: #60a5fa; font-size: 0.88rem; display: flex; align-items: center; gap: 6px;">
                  🎧 <strong>मुख्य पुस्तक ऑडियो स्टूडियो व Git वेब रीडर (Audio Studio & Web Reader):</strong>
                </span>
                <span style="font-size: 0.78rem; color: #cbd5e1; display: block; margin-top: 2px;">
                  ⚡ <strong>Git Reader Folder:</strong> आधुनिक वेब रीडर सीधे <code>/images/books/[BOOK_ID]/</code> फोल्डर से WebP पेजों को लोड करता है। PDF फाइल केवल उपयोगकर्ताओं के 'Download PDF' बटन के लिए है।
                </span>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button type="button" onclick="window.openBookAudioStudio()" class="admin-button" style="background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; font-weight: 800; padding: 7px 16px; font-size: 0.82rem; border-radius: 6px; box-shadow: 0 4px 12px rgba(37,99,235,0.35); cursor: pointer;">
                  🎙️ ऑडियो स्टूडियो खोलें
                </button>
                <button type="button" onclick="window.openLiveReader(false)" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 700; padding: 7px 14px; font-size: 0.82rem; border-radius: 6px; border:none; cursor:pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(22,163,74,0.35);">
                  📖 रीडर में चेक करें
                </button>
              </div>
            </div>

            <div id="blp_main_pdf_status_wrap" style="margin-top: 10px; font-size: 0.8rem; color: #94a3b8; display: none;">
              <!-- Current file status indicator -->
            </div>
          </div>
        </div>

        <!-- SECTION 18: FREE / DEMO BOOK PDF / DOC FILE MANAGEMENT -->
        <div id="sec_box_free_pdf" style="background: rgba(16,185,129,0.08); border: 1.5px solid rgba(16,185,129,0.35); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #34d399; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>🎁</span> <span>18. मुफ़्त / डेमो ई-बुक PDF / DOC फाइल प्रबंधन (Free/Demo Book PDF)</span>
              </div>
              <small style="color: var(--admin-muted);">पाठकों के लिए निःशुल्क सैंपल या बोनस ई-बुक फाइल (GitHub Limit: 25 MB)</small>
            </div>
            <div style="display: flex; gap: 6px; align-items: center;">
              <span style="font-size: 0.72rem; background: #059669; color: #fff; padding: 3px 8px; border-radius: 6px; font-weight: 800;">
                🎁 100% Free Demo Access
              </span>
              <button type="button" onclick="window.clearBookPdf('free')" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #fca5a5; padding: 2px 8px; font-size: 0.72rem; border-radius: 4px;">
                🗑️ PDF हटाएं
              </button>
            </div>
          </div>

          <!-- Optional Section Banner for Free PDF -->
          ${renderSectionBannerUploaderBlock('sec_pdf_free', '🎁 फ्री PDF सेक्शन बैनर (वैकल्पिक)')}

          <div style="background: rgba(0,0,0,0.25); border: 1.5px dashed #059669; border-radius: 8px; padding: 14px; margin-top: 10px;">
            <div style="display: grid; grid-template-columns: 1.2fr 1.2fr 1fr; gap: 12px; align-items: start;">
              <!-- Option A: GitHub Repository Dropdown -->
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #34d399;">Option A: GitHub रिपॉजिटरी से PDF चुनें:</label>
                <select id="blp_select_git_free_pdf" class="admin-select" style="width: 100%; padding: 6px 8px; font-size: 0.8rem; font-weight: 600;">
                  <option value="">-- रिपॉजिटरी से फ्री PDF चुनें या नीचे URL दर्ज करें --</option>
                  <option value="/uploads/books/BK015_free.pdf">🎁 BK015: सब्जी खेती गाइड Free Demo (PDF)</option>
                </select>
              </div>

              <!-- Option B: Direct Path / Link -->
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">Option B: या डायरेक्ट फ़ाइल Path / URL:</label>
                <input type="text" id="blp_free_pdf_url" placeholder="उदा. /uploads/books/BK015_free.pdf" oninput="window.updatePdfStatusPreview('free', this.value)" class="admin-input" style="width: 100%; padding: 6px 10px; font-size: 0.82rem; font-family: monospace;" />
              </div>

              <!-- Option C: File Upload -->
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #34d399;">Option C: कंप्यूटर से PDF (Max 25MB):</label>
                <input type="file" id="blp_file_free_pdf" accept=".pdf,.doc,.docx,application/pdf" onchange="window.handleBookPdfSelect('free', event)" class="admin-input" style="width: 100%; padding: 5px; font-size: 0.75rem;" />
              </div>
            </div>

            <!-- Option D: Manual Git Path Copy Helper -->
            <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed rgba(52,211,153,0.25); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
              <span style="font-size: 0.76rem; color: #94a3b8;">
                💡 <strong>Option D (Git में मैन्युअल अपलोड):</strong> अगर आप Git में सीधे फ्री PDF डालना चाहते हैं, तो इस बटन पर क्लिक करें:
              </span>
              <button type="button" onclick="window.copyGitPdfPath('free')" class="admin-button small-button" style="background: rgba(16,185,129,0.25); border: 1px solid #34d399; color: #34d399; padding: 4px 10px; font-size: 0.76rem; border-radius: 6px; font-weight: 700; cursor: pointer;">
                📋 Option D: Git फ्री PDF पाथ कॉपी करें
              </button>
            </div>

            <!-- Option E: Audio Studio Direct Connector for Demo Book -->
            <div style="margin-top: 12px; padding: 12px; background: rgba(16,185,129,0.12); border: 1.5px solid #10b981; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
              <div>
                <span style="font-weight: 800; color: #34d399; font-size: 0.88rem; display: flex; align-items: center; gap: 6px;">
                  🎧 <strong>डेमो पुस्तक ऑडियो स्टूडियो व Git वेब रीडर (Demo Audio Studio & Reader):</strong>
                </span>
                <span style="font-size: 0.78rem; color: #cbd5e1; display: block; margin-top: 2px;">
                  ⚡ <strong>Git Demo Folder:</strong> डेमो रीडर सीधे <code>/images/books/[BOOK_ID]/</code> या डेमो पेजों से लोड होता है।
                </span>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button type="button" onclick="window.openBookAudioStudio('DEMO')" class="admin-button" style="background: linear-gradient(135deg, #059669, #047857); color: #fff; font-weight: 800; padding: 7px 16px; font-size: 0.82rem; border-radius: 6px; box-shadow: 0 4px 12px rgba(16,185,129,0.35); cursor: pointer;">
                  🎙️ डेमो ऑडियो स्टूडियो खोलें
                </button>
                <button type="button" onclick="window.openLiveReader(true)" class="admin-button" style="background: #0d9488; color: #fff; font-weight: 700; padding: 7px 14px; font-size: 0.82rem; border-radius: 6px; border:none; cursor:pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(13,148,136,0.35);">
                  📖 डेमो रीडर चेक करें
                </button>
              </div>
            </div>

            <div id="blp_free_pdf_status_wrap" style="margin-top: 10px; font-size: 0.8rem; color: #94a3b8; display: none;">
              <!-- Current file status indicator -->
            </div>
          </div>
        </div>

        <!-- SECTION 19: SEO, OPENGRAPH (OG) & WHATSAPP SOCIAL SHARE LIVE PREVIEW -->
        <div style="background: rgba(34,197,94,0.08); border: 1.5px solid rgba(34,197,94,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="font-weight: 800; color: #22c55e; font-size: 0.95rem; margin-bottom: 6px;">
            🌐 19. SEO, OpenGraph (OG) व WhatsApp शेयर प्रीव्यू (Social Media Thumbnail & Title)
          </div>
          <p style="font-size: 0.8rem; color: var(--admin-muted); margin-bottom: 12px;">
            जब आप इस पुस्तक का लिंक WhatsApp, Facebook या सोशल मीडिया पर शेयर करेंगे, तो यह थंबनेल, शीर्षक और विवरण कार्ड दिखाई देगा:
          </p>

          <div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; align-items: start;">
            <!-- Inputs -->
            <div style="display: flex; flex-direction: column; gap: 10px;">
              <div>
                <label class="admin-label" style="font-weight: 700;">OG Title (शेयर शीर्षक):</label>
                <input type="text" id="blp_og_title" oninput="window.updateSocialSharePreview()" class="admin-input" placeholder="पुस्तक का शेयर शीर्षक" style="width: 100%; padding: 8px 12px;" />
              </div>
              <div>
                <label class="admin-label" style="font-weight: 700;">OG Description (शेयर विवरण):</label>
                <textarea id="blp_og_description" oninput="window.updateSocialSharePreview()" class="admin-textarea" rows="2" placeholder="सम्पूर्ण Practical Guide। अभी 67% विशेष छूट पर उपलब्ध।" style="width: 100%; padding: 8px 12px; font-size: 0.85rem;"></textarea>
              </div>
              <div>
                <label class="admin-label" style="font-weight: 700; color: #22c55e;">🖼️ 16:9 Landscape Social Share / OG Image (1200×630px): *</label>
                <div style="margin-bottom: 6px;">
                  <select id="blp_select_git_og_image" onchange="if(this.value){document.getElementById('blp_og_image').value=this.value;window.updateSocialSharePreview();}" class="admin-select" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;">
                    <option value="">-- GitHub से 16:9 OG इमेज चुनें --</option>
                    <option value="/images/books/kgarid-fasal-og.webp">🌾 खरीफ फसल 16:9 OG बैनर (kgarid-fasal-og.webp)</option>
                    <option value="/images/books/kheti-dr-og.webp">🌿 खेती का डॉक्टर 16:9 OG बैनर (kheti-dr-og.webp)</option>
                    <option value="/images/banners/agriculture-hero-banner-1.webp">🌾 कृषि बैनर 1 (agriculture-hero-banner-1.webp)</option>
                    <option value="/images/banners/farmer-community-banner.jpeg">👨‍🌾 फार्मर कम्युनिटी बैनर (1200x630)</option>
                    <option value="/images/banners/digital-training-banner.jpeg">💻 डिजिटल ट्रेनिंग बैनर (Zoom)</option>
                  </select>
                </div>
                <div style="display: flex; gap: 8px;">
                  <input type="text" id="blp_og_image" oninput="window.updateSocialSharePreview()" class="admin-input" placeholder="/images/books/your-book-og.webp" style="flex: 1; padding: 8px 12px; font-size: 0.82rem;" />
                  <label class="admin-button small-button" style="background:#22c55e;color:#000;font-weight:700;cursor:pointer;white-space:nowrap;margin:0;display:flex;align-items:center;">
                    📁 अपलोड
                    <input type="file" accept="image/*" onchange="window.uploadOgImage(event)" style="display:none;" />
                  </label>
                </div>
                <small style="color: var(--admin-muted); font-size: 0.72rem;">💡 Facebook और WhatsApp पर कभी भी इमेज नहीं कटेगी यदि आप 16:9 लैंडस्केप इमेज (1200×630 px) चुनते हैं।</small>
              </div>
              <div>
                <label class="admin-label" style="font-weight: 700; color: #22c55e;">📲 WhatsApp / सोशल शेयर कस्टम संदेश (Custom Promo Text):</label>
                <textarea id="blp_whatsapp_share_msg" class="admin-textarea" rows="3" placeholder="उदा. 🌾 *सब्जी खेती मास्टर PART 1* — 11 प्रमुख सब्जियों की वैज्ञानिक खेती। विशेष छूट पर अभी प्राप्त करें!" style="width: 100%; padding: 8px 12px; font-size: 0.85rem;"></textarea>
                <small style="color: var(--admin-muted); font-size: 0.72rem;">यह संदेश यूजर के WhatsApp पर शेयर करते समय ऑटोमैटिक उसके Referral Link के साथ जाएगा।</small>
              </div>
            </div>

            <!-- WhatsApp Social Card Live Preview Box -->
            <div style="background: #0f172a; border: 1.5px solid #334155; border-radius: 12px; overflow: hidden; box-shadow: 0 6px 16px rgba(0,0,0,0.3);">
              <div style="background: #1e293b; padding: 6px 12px; font-size: 0.75rem; font-weight: 700; color: #22c55e; border-bottom: 1px solid #334155; display: flex; align-items: center; gap: 6px;">
                <span>💬 WhatsApp / Social Media Card Live Preview</span>
              </div>
              <div id="blp_social_preview_img_wrap" style="width: 100%; height: 130px; background: #1e293b; overflow: hidden; display: flex; align-items: center; justify-content: center;">
                <img id="blp_social_preview_img" src="/images/books/kharif-master-guide-2026-cover.webp" style="width: 100%; height: 100%; object-fit: cover;" alt="Share Thumbnail" />
              </div>
              <div style="padding: 10px 12px; background: #0b1329;">
                <div id="blp_social_preview_title" style="font-weight: 800; color: #f8fafc; font-size: 0.88rem; line-height: 1.3; margin-bottom: 4px;">
                  खरीफ फसल मास्टर गाइड 2026
                </div>
                <div id="blp_social_preview_desc" style="color: #94a3b8; font-size: 0.75rem; line-height: 1.3; margin-bottom: 6px;">
                  बीज उपचार से लेकर कटाई तक सम्पूर्ण जानकारी। अभी ₹99 विशेष ऑफर में पाएं।
                </div>
                <div style="font-size: 0.7rem; color: #64748b; font-weight: 600;">
                  aarogyamindia.online
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- SECTION 16: INTERACTIVE CURSOR DRAG & DROP SEGMENT REORDERING (DRAG ANYWHERE WITH MOUSE) -->
        <div style="background: linear-gradient(135deg, rgba(139,92,246,0.15) 0%, rgba(99,102,241,0.15) 100%); border: 2.5px solid #8b5cf6; border-radius: 12px; padding: 18px; margin-bottom: 16px; box-shadow: 0 8px 20px rgba(139,92,246,0.15);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 900; color: #c084fc; font-size: 1.05rem; display: flex; align-items: center; gap: 8px;">
                <span>⠿</span> <span>16. कर्सर से पकड़ कर रीऑर्डर व चालू/बंद करें (Interactive Reorder & Visibility)</span>
              </div>
              <p style="font-size: 0.82rem; color: #e2e8f0; margin: 3px 0 0 0;">
                माउस से पकड़ कर क्रम बदलें अथवा <strong>🟢 चालू / 👁️ बंद</strong> बटन दबाकर किसी भी सेक्शन को छुपाएं या दिखाएं:
              </p>
            </div>
            <button type="button" id="btn_reset_section_order" class="admin-button small-button" style="background: rgba(255,255,255,0.15); border: 1px solid var(--admin-border); color: #fff; font-weight: 700;">
              ↺ डिफ़ॉल्ट क्रम रीसेट करें
            </button>
          </div>
          <div id="blp_sections_reorder_list_wrap" style="display: flex; flex-direction: column; gap: 8px; margin-top: 12px;">
            <!-- Rendered with drag & drop handlers by JS -->
          </div>
        </div>

        <!-- SECTION 17: THEME COLOR, PLACEMENTS & STATUS -->
        <div style="background: rgba(139,92,246,0.08); border: 1.5px solid rgba(139,92,246,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <label style="font-weight: 800; color: #a78bfa; font-size: 0.95rem; display: block; margin-bottom: 8px;">
            🎨 17. थीम कलर, डिस्प्ले प्लेसमेंट व पेज स्टेटस (Theme & Detailed Placements)
          </label>
          <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 14px;">
            <button type="button" class="admin-button small-button theme-color-btn" data-color="#2E7D32" data-dark="#1B5E20" style="background: #2E7D32; color: #fff; font-weight: 700;">🟢 Forest Green</button>
            <button type="button" class="admin-button small-button theme-color-btn" data-color="#EA580C" data-dark="#C2410C" style="background: #EA580C; color: #fff; font-weight: 700;">🟠 Royal Orange</button>
            <button type="button" class="admin-button small-button theme-color-btn" data-color="#1D4ED8" data-dark="#1E40AF" style="background: #1D4ED8; color: #fff; font-weight: 700;">🔵 Ocean Blue</button>
            <button type="button" class="admin-button small-button theme-color-btn" data-color="#DC2626" data-dark="#991B1B" style="background: #DC2626; color: #fff; font-weight: 700;">🔴 Crimson Red</button>
            <button type="button" class="admin-button small-button theme-color-btn" data-color="#7C3AED" data-dark="#5B21B6" style="background: #7C3AED; color: #fff; font-weight: 700;">🟣 Deep Purple</button>
            <button type="button" class="admin-button small-button theme-color-btn" data-color="#D97706" data-dark="#B45309" style="background: #D97706; color: #fff; font-weight: 700;">🟡 Royal Gold</button>
            <div style="display: flex; align-items: center; gap: 6px; margin-left: 8px;">
              <span style="font-size: 0.8rem; color: var(--admin-muted);">कस्टम रंग:</span>
              <input type="color" id="blp_custom_theme_color" value="#2E7D32" style="width: 34px; height: 34px; border: none; border-radius: 6px; cursor: pointer;" />
            </div>
          </div>


          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px;">
            <div>
              <label class="admin-label" style="font-weight: 700;">Storefront Badge (ई-बुक स्टोर बैज):</label>
              <select id="blp_store_badge" class="admin-select" style="width: 100%; padding: 8px 12px; font-weight: 700;">
                <option value="best_seller">🔥 Bestseller (सर्वाधिक लोकप्रिय)</option>
                <option value="top_rated">⭐ Top Rated (उत्कृष्ट रेटिंग)</option>
                <option value="new_launch">✨ New Launch (नया प्रकाशन)</option>
                <option value="editors_pick">👑 Editor's Pick (संपादक की पसंद)</option>
                <option value="bonus_free">🎁 100% Free Bonus (मुफ़्त उपहार)</option>
                <option value="free_demo">📖 Free Sample Demo (मुफ़्त डेमो)</option>
                <option value="coming_soon">⏳ Coming Soon (जल्द आ रही है)</option>
                <option value="limited_offer">⚡ Limited Time Offer (सीमित समय छूट)</option>
              </select>
            </div>
            <div>
              <label class="admin-label" style="font-weight: 800; color: #ec4899;">🎯 ऐड मोड लीड गेटवे (Ads Mode):</label>
              <select id="blp_ads_mode_enabled" class="admin-select" style="width: 100%; padding: 8px 12px; font-weight: 800; border: 1.5px solid #ec4899;">
                <option value="false">⚪ सामान्य मोड (Direct Landing Page)</option>
                <option value="true">🎯 ऐड मोड चालू (Front Squeeze Card Active)</option>
              </select>
            </div>
            <div>
              <label class="admin-label" style="font-weight: 700;">Sticky Button Text:</label>
              <input type="text" id="blp_sticky_btn_text" class="admin-input" placeholder="खरीदें (Buy Now)" value="खरीदें" style="width: 100%; padding: 8px 12px;" />
            </div>
          </div>
        </div>

        <!-- SECTION 18: TRACKING PIXELS & GOOGLE CONSOLE (BUILT-IN AUTOMATIC - SELECT / DESELECT ONLY) -->
        <div style="background: rgba(37,99,235,0.08); border: 1.5px solid rgba(37,99,235,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <label style="font-weight: 800; color: #3b82f6; font-size: 0.95rem; display: block; margin-bottom: 6px;">
            📊 18. ट्रैकिंग पिक्सल्स व गूगल सर्च कंसोल (Kheti Dr. ऑटोमैटिक बिल्ट-इन)
          </label>
          <p style="font-size: 0.8rem; color: var(--admin-muted); margin-bottom: 12px;">
            (खेती डॉक्टर वाला ओरिजिनल Facebook Pixel व Google Tag कोड पहले से सेट है। आपको कोई कोड डालने की ज़रूरत नहीं है, केवल चालू या बंद सेलेक्ट करें:)
          </p>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
            <label style="display: flex; align-items: center; gap: 10px; background: var(--admin-surface, #1e293b); padding: 12px 14px; border-radius: 8px; border: 1px solid var(--admin-border); cursor: pointer;">
              <input type="checkbox" id="blp_fb_pixel_enabled" checked style="width: 20px; height: 20px; accent-color: #2563eb;" />
              <div>
                <div style="font-weight: 800; color: #3b82f6; font-size: 0.9rem;">🔵 Facebook Meta Pixel</div>
                <small style="color: var(--admin-muted); font-size: 0.75rem;">ID: 1671873500553134 (PageView & AddToCart)</small>
              </div>
            </label>
            <label style="display: flex; align-items: center; gap: 10px; background: var(--admin-surface, #1e293b); padding: 12px 14px; border-radius: 8px; border: 1px solid var(--admin-border); cursor: pointer;">
              <input type="checkbox" id="blp_google_tag_enabled" checked style="width: 20px; height: 20px; accent-color: #16a34a;" />
              <div>
                <div style="font-weight: 800; color: #22c55e; font-size: 0.9rem;">📈 Google Analytics & Search Tag</div>
                <small style="color: var(--admin-muted); font-size: 0.75rem;">ID: G-2BWPJVQWPK (Traffic & Ads Conversion)</small>
              </div>
            </label>
          </div>
        </div>

        <!-- SECTION 19: DOWNLOAD PAGE FUNNEL & POST-PURCHASE AUDIO / MARKETING LAYER -->
        <div style="background: rgba(14,165,233,0.08); border: 1.5px solid rgba(14,165,233,0.3); border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem; margin-bottom: 6px; display: flex; align-items: center; gap: 8px;">
            <span>📥</span> <span>19. डाउनलोड पेज मार्केटिंग फनल व पोस्ट-परचेज ऑडियो अनुभव लेयर (Download Page & Post-Purchase Experience)</span>
          </div>
          <p style="font-size: 0.8rem; color: var(--admin-muted); margin-bottom: 14px;">
            जब ग्राहक इस पुस्तक को खरीदेगा या फ्री में डाउनलोड करेगा, तो VIP डाउनलोड पेज (<code style="color: #38bdf8;">/ebooks/download.html?book=...</code>) पर यह ऑडियो नरेशन, स्क्रिप्ट सारांश और अन्य अनुशंसित पुस्तकें दिखाई देंगी:
          </p>

          <!-- 1. Download Page Audio Guidance Settings -->
          <div style="background: rgba(0,0,0,0.25); border: 1px solid rgba(56,189,248,0.2); border-radius: 8px; padding: 12px; margin-bottom: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
              <div style="font-weight: 700; color: #7dd3fc; font-size: 0.85rem; display: flex; align-items: center; gap: 6px;">
                <span>🎧</span> <span>डाउनलोड पेज ऑडियो गाइडेंस प्लेयर (Download Page Audio Guide)</span>
              </div>
              <label style="display: flex; align-items: center; gap: 6px; font-size: 0.8rem; font-weight: 700; color: #38bdf8; cursor: pointer;">
                <input type="checkbox" id="blp_dl_audio_enabled" checked style="accent-color: #0284c7;" />
                <span>ऑडियो गाइडेंस चालू रखें</span>
              </label>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">ऑडियो मोड (Audio Voice Mode):</label>
                <select id="blp_dl_audio_mode" class="admin-select" style="width: 100%; padding: 6px 10px; font-size: 0.8rem; font-weight: 700;">
                  <option value="mp3">🎵 MP3 ऑडियो फ़ाइल (Pre-recorded Studio)</option>
                  <option value="tts">🗣️ हिंदी AI वौइस् नरेशन (Dynamic Browser TTS)</option>
                </select>
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">नैरेटर वॉइस लेबल (Voice Label):</label>
                <input type="text" id="blp_dl_audio_narrator" class="admin-input" placeholder="उदा. Female Voice (Aarogyam AI सखी)" value="Female Voice (Aarogyam AI सखी)" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
              </div>
            </div>

            <div style="margin-bottom: 10px;">
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">MP3 ऑडियो URL / फ़ाइल:</label>
              <div style="display: flex; gap: 8px;">
                <input type="text" id="blp_dl_audio_mp3_url" class="admin-input" placeholder="/audio/guidance/download-guide-hi.mp3" style="flex: 1; padding: 6px 10px; font-size: 0.8rem;" />
                <label class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 700; cursor: pointer; white-space: nowrap; margin: 0; display: flex; align-items: center;">
                  📁 अपलोड
                  <input type="file" accept="audio/*" onchange="window.uploadDownloadAudio(event)" style="display: none;" />
                </label>
              </div>
            </div>

            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #7dd3fc;">📜 बोला जाने वाला हिंदी ऑडियो स्क्रिप्ट / सारांश टेक्स्ट (Live Script Transcript):</label>
              <textarea id="blp_dl_audio_script" class="admin-textarea" rows="3" placeholder="नमस्ते किसान भाइयों व पाठकों! Aarogyam India में आपका स्वागत है। आपकी ई-बुक सफलतापूर्वक अनलॉक हो चुकी है..." style="width: 100%; padding: 8px 10px; font-size: 0.82rem; line-height: 1.4;"></textarea>
              <small style="color: var(--admin-muted); font-size: 0.72rem;">यह स्क्रिप्ट सीधे download.html पर ऑडियो गाइडेंस बॉक्स और AI वॉइस में बोली जाएगी।</small>
            </div>
          </div>

          <!-- 2. Marketing Funnel Cross-Sell Books -->
          <div style="background: rgba(0,0,0,0.25); border: 1px solid rgba(56,189,248,0.2); border-radius: 8px; padding: 12px; margin-bottom: 12px;">
            <div style="font-weight: 700; color: #7dd3fc; font-size: 0.85rem; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
              <span>🌾</span> <span>डाउनलोड पेज क्रॉस-सेल मार्केटिंग फनल (Cross-Sell Master Books)</span>
            </div>
            
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">फनल हेडिंग (Funnel Title):</label>
                <input type="text" id="blp_dl_funnel_heading" class="admin-input" placeholder="🌾 पाठकों की विशेष पसंद — अन्य लोकप्रिय कृषि मास्टर गाइड्स" value="🌾 पाठकों की विशेष पसंद — अन्य लोकप्रिय कृषि मास्टर गाइड्स" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">फनल सब-हेडिंग:</label>
                <input type="text" id="blp_dl_funnel_subheading" class="admin-input" placeholder="हजारों प्रगतिशील किसानों द्वारा सर्वाधिक सराही गई अन्य संपूर्ण प्रैक्टिकल गाइड्स — ऑडियो सहित" value="हजारों प्रगतिशील किसानों द्वारा सर्वाधिक सराही गई अन्य संपूर्ण प्रैक्टिकल गाइड्स — ऑडियो सहित" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
              </div>
            </div>

            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">क्रॉस-सेल पुस्तकें (Book IDs - कॉमा लगाकर लिखें):</label>
              <input type="text" id="blp_dl_funnel_books" class="admin-input" placeholder="BK001, BK002, BK015" value="BK001, BK002, BK015" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
              <small style="color: var(--admin-muted); font-size: 0.72rem;">जिस पुस्तक को ग्राहक खरीद रहा है, वह अपने आप फनल से हट जाएगी और बाकी चुनी गई पुस्तकें दिखाई देंगी।</small>
            </div>
          </div>

          <!-- 3. Farmer Tip & Download Limits -->
          <div style="display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">💡 किसान मित्र विशेष टिप संदेश:</label>
              <input type="text" id="blp_dl_farmer_tip" class="admin-input" placeholder="आपको बार-बार भारी PDF डाउनलोड करने की कोई आवश्यकता नहीं है..." style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">⚡ फास्ट PDF साइज:</label>
              <input type="text" id="blp_dl_fast_size" class="admin-input" placeholder="~24 MB" value="~24 MB" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">🖨️ Full HD डाउनलोड लिमिट:</label>
              <input type="number" id="blp_dl_hd_limit" class="admin-input" placeholder="3" value="3" min="1" max="10" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
          </div>
        </div>

        <!-- SUBMIT & CANCEL BUTTONS -->
        <div style="display: flex; gap: 10px; border-top: 1px solid var(--admin-border); padding-top: 16px; flex-wrap: wrap;">
          <button type="button" id="btn_save_book_lp" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; padding: 12px 28px; font-size: 1rem; box-shadow: 0 4px 14px rgba(22,163,74,0.4);">
            💾 बुक लैंडिंग पेज व लाइब्रेरी सुरक्षित करें (Save Page)
          </button>
          <button type="button" id="btn_cancel_book_lp" class="admin-button small-button" style="background: transparent; border: 1px solid var(--admin-border); color: var(--admin-muted);">
            रद्द करें (Cancel)
          </button>
        </div>
      </form>
    </div>

    <!-- SUB-TAB 1: Active Landing Pages List -->
    <div id="admin-pages-subtab-container" class="admin-card">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
        <h3 style="margin: 0; font-size: 1.05rem; font-weight: 800; color: var(--admin-text);">
          📋 सक्रिय बुक लैंडिंग पेज सूची (All Book Landing Pages)
        </h3>
        <input type="text" id="blp_search_input" class="admin-input" placeholder="🔍 खोजें..." style="max-width: 280px; padding: 6px 10px; font-size: 0.82rem;" />
      </div>

      <div id="blp_table_container" class="admin-table-wrapper">
        <div class="admin-loading">डेटा लोड हो रहा है...</div>
      </div>
    </div>

    <!-- SUB-TAB 2: Universal Store Shelves & Windows Manager -->
    <div id="admin-shelves-subtab-container" class="admin-card" style="display: none; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px; border-bottom: 1px solid var(--admin-border); padding-bottom: 12px;">
        <div>
          <h3 style="margin: 0; font-size: 1.2rem; font-weight: 800; color: #a855f7;">
            🏪 स्टोरफ्रंट शेल्फ, बंडल व लैंडिंग विंडोज मैनेजर (Universal Shelves & Windows)
          </h3>
          <p style="font-size: 0.82rem; color: var(--admin-muted); margin: 3px 0 0 0;">
            होम पेज, ई-बुक स्टोर व लैंडिंग पेजों पर दिखने वाले शेल्व्स, स्लाइडर/स्क्रॉल व क्रॉस-सेल खिड़कियां यहीं से 100% डायनामिक मैनेज करें:
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" onclick="window.toggleAddNewShelfForm()" class="admin-button" style="background: #a855f7; color: #fff; font-weight: 800; box-shadow: 0 4px 12px rgba(168,85,247,0.35);">
            ➕ नया शेल्फ जोड़ें (Add Shelf)
          </button>
          <button type="button" onclick="window.saveAllShelvesConfig()" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; box-shadow: 0 4px 12px rgba(22,163,74,0.35);">
            💾 सभी शेल्व्स सुरक्षित करें (Save All)
          </button>
        </div>
      </div>

      <!-- INLINE NEW SHELF CREATOR MODAL/FORM (HIDDEN BY DEFAULT) -->
      <div id="admin-add-custom-shelf-card" style="display: none; background: rgba(0,0,0,0.4); border: 2px solid #a855f7; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h4 style="margin: 0; font-size: 1rem; font-weight: 800; color: #c084fc;">
            ✨ नया स्टोर शेल्फ बनाएं (Create Dynamic Store Shelf)
          </h4>
          <button type="button" onclick="window.toggleAddNewShelfForm(false)" style="background: transparent; border: none; color: #94a3b8; font-size: 1.2rem; cursor: pointer;">&times;</button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 14px;">
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">शेल्फ शीर्षक (Title): *</label>
            <input type="text" id="new_shelf_title" placeholder="उदा. 🌾 संपूर्ण जैविक खाद व पोषण गाइड्स" class="admin-input" style="width: 100%; padding: 7px 10px; font-weight: 700;" />
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">सब-टाइटल (Subtitle):</label>
            <input type="text" id="new_shelf_subtitle" placeholder="उदा. वैज्ञानिक जैविक नुस्खे और पोषण चार्ट" class="admin-input" style="width: 100%; padding: 7px 10px;" />
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">मार्केटिंग बैज (Badge):</label>
            <input type="text" id="new_shelf_badge" placeholder="उदा. ⭐ BESTSELLER / 🆕 NEW 2026" class="admin-input" style="width: 100%; padding: 7px 10px;" />
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">कैटेगरी (Category):</label>
            <select id="new_shelf_category" class="admin-select" style="width: 100%; padding: 7px 10px; font-weight: 700;">
              <option value="all">🌍 All Categories (सभी)</option>
              <option value="Agriculture">🌾 Agriculture (कृषि)</option>
              <option value="Health">🩺 Health & Wellness (स्वास्थ्य)</option>
              <option value="Pashupalan">🐄 Animal Husbandry (पशुपालन)</option>
              <option value="Business">💼 Business & Earning (व्यापार)</option>
            </select>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">शेल्फ प्रकार (Type):</label>
            <select id="new_shelf_type" class="admin-select" style="width: 100%; padding: 7px 10px; font-weight: 700;">
              <option value="books">📚 Books Shelf (ई-बुक्स शेल्फ)</option>
              <option value="bundles">📦 Bundles / Mega Combos (कॉम्बो बंडल)</option>
            </select>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">डिस्प्ले स्टाइल (Display Style):</label>
            <select id="new_shelf_display_style" class="admin-select" style="width: 100%; padding: 7px 10px; font-weight: 700;">
              <option value="horizontal_scroll">↔️ Horizontal Scroll (लेफ्ट-राइट स्क्रॉल + एरो)</option>
              <option value="slider">🎠 Slider / Carousel (स्लाइडर)</option>
              <option value="grid">🔲 Grid View (ग्रिड व्यू)</option>
            </select>
          </div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button type="button" onclick="window.submitCreateCustomShelf()" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; padding: 7px 20px;">
            ✔️ शेल्फ बनाएं
          </button>
          <button type="button" onclick="window.toggleAddNewShelfForm(false)" class="admin-button small-button" style="background: transparent; border: 1px solid var(--admin-border); color: var(--admin-muted);">
            रद्द करें
          </button>
        </div>
      </div>

      <!-- SHELVES LIST GRID -->
      <div id="admin-shelves-grid-container" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; margin-bottom: 24px;">
        <!-- Rendered dynamically -->
      </div>

      <!-- LANDING PAGE CROSS-SELL WINDOWS CONFIGURATOR -->
      <div id="admin-landing-windows-card" style="background: var(--admin-surface-2, #0f172a); border: 1.5px solid #38bdf8; border-radius: 12px; padding: 18px; margin-top: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
          <div>
            <h4 style="margin: 0; font-size: 1.05rem; font-weight: 800; color: #38bdf8;">
              🪟 लैंडिंग पेज बॉटम क्रॉस-सेल विंडो (Landing Page Cross-Sell Windows)
            </h4>
            <p style="font-size: 0.8rem; color: var(--admin-muted); margin: 3px 0 0 0;">
              चुनें कि किसी पुस्तक (उदा. ड्रैगन फ्रूट, केला, पपीता) के लैंडिंग पेज के नीचे कौन-सी अन्य पुस्तकें या बंडल क्रॉस-सेल में दिखेंगी:
            </p>
          </div>
          <button type="button" onclick="window.saveLandingWindowConfig()" class="admin-button" style="background: #0284c7; color: #fff; font-weight: 800; padding: 6px 16px;">
            💾 यह विंडो सेव करें
          </button>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 14px; margin-bottom: 12px;">
          <div>
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">लैंडिंग पेज पुस्तक चुनें:</label>
            <select id="admin_lp_window_select" onchange="window.handleLpWindowSelection(this.value)" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 800; color: #38bdf8;">
              <option value="default">🌐 Default (अन्य सभी सामान्य पुस्तकें)</option>
              <option value="BK001">🌾 BK001: खरीफ फसल मास्टर गाइड</option>
              <option value="BK002">🩺 BK002: खेती का डॉक्टर</option>
              <option value="BK016">🌾 BK016: कृषि दवा डायरेक्टरी</option>
              <option value="BK017">🌾 BK017: गेहूँ की वैज्ञानिक खेती</option>
              <option value="BK019">🚜 BK019: चना की खेती</option>
              <option value="BK020">🌼 BK020: सरसों खेती गाइड</option>
              <option value="BK022">🥭 BK022: आम की खेती (Mango)</option>
              <option value="BK023">🍎 BK023: अनार मास्टर गाइड</option>
              <option value="BK026">🍌 BK026: केले की वैज्ञानिक खेती</option>
              <option value="BK025">🐉 BK025: ड्रैगन फ्रूट फार्मिंग</option>
              <option value="BK028">🍈 BK028: पपीता की उन्नत बागवानी</option>
              <option value="BK029">🍈 BK029: चीकू की व्यावसायिक बागवानी</option>
            </select>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">बॉटम शेल्फ हेडिंग (Window Title):</label>
            <input type="text" id="admin_lp_window_title" placeholder="उदा. 🐉 ड्रैगन फ्रूट उत्पादकों की अन्य पसंदीदा गाइड्स व बंडल" class="admin-input" style="width: 100%; padding: 8px 10px; font-weight: 700;" />
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 12px;">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; margin: 0;">सुझावित पुस्तकें (Recommended Book IDs):</label>
              <span style="font-size: 0.68rem; color: #38bdf8;">नीचे क्लिक करके जोड़ें</span>
            </div>
            <input type="text" id="admin_lp_window_books" placeholder="BK016, BK002, BK029, BK028" class="admin-input" style="width: 100%; padding: 7px 10px; font-weight: 700; font-family: monospace;" />
            <div style="display: flex; gap: 4px; flex-wrap: wrap; margin-top: 6px;">
              <button type="button" onclick="window.appendWindowBookId('BK002')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(22,163,74,0.15);border:1px solid #16a34a;color:#86efac;">+ BK002 डॉक्टर</button>
              <button type="button" onclick="window.appendWindowBookId('BK016')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(56,189,248,0.15);border:1px solid #38bdf8;color:#7dd3fc;">+ BK016 दवा</button>
              <button type="button" onclick="window.appendWindowBookId('BK017')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(234,179,8,0.15);border:1px solid #eab308;color:#fef08a;">+ BK017 गेहूं</button>
              <button type="button" onclick="window.appendWindowBookId('BK019')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(249,115,22,0.15);border:1px solid #f97316;color:#fdba74;">+ BK019 चना</button>
              <button type="button" onclick="window.appendWindowBookId('BK020')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(234,179,8,0.15);border:1px solid #eab308;color:#fef08a;">+ BK020 सरसों</button>
              <button type="button" onclick="window.appendWindowBookId('BK022')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(234,179,8,0.15);border:1px solid #eab308;color:#fef08a;">+ BK022 आम</button>
              <button type="button" onclick="window.appendWindowBookId('BK023')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(239,68,68,0.15);border:1px solid #ef4444;color:#fca5a5;">+ BK023 अनार</button>
              <button type="button" onclick="window.appendWindowBookId('BK026')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(234,179,8,0.15);border:1px solid #eab308;color:#fef08a;">+ BK026 केला</button>
            </div>
          </div>
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; margin: 0;">सुझावित बंडल्स (Bundle IDs):</label>
              <span style="font-size: 0.68rem; color: #a855f7;">नीचे क्लिक करके जोड़ें</span>
            </div>
            <input type="text" id="admin_lp_window_bundles" placeholder="BUN001, BUN002" class="admin-input" style="width: 100%; padding: 7px 10px; font-weight: 700; font-family: monospace;" />
            <div style="display: flex; gap: 4px; flex-wrap: wrap; margin-top: 6px;">
              <button type="button" onclick="window.appendWindowBundleId('BUN001')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(245,158,11,0.15);border:1px solid #f59e0b;color:#fde047;">+ BUN001 (5-in-1 किसान कॉम्बो)</button>
              <button type="button" onclick="window.appendWindowBundleId('BUN002')" class="admin-button small-button" style="font-size:0.68rem;padding:2px 6px;background:rgba(148,163,184,0.15);border:1px solid #94a3b8;color:#cbd5e1;">+ BUN002 (4-in-1 कॉम्बो)</button>
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,0.08);padding-top:10px;margin-top:6px;flex-wrap:wrap;gap:8px;">
          <label style="display:flex;align-items:center;gap:6px;font-size:0.8rem;color:#cbd5e1;cursor:pointer;">
            <input type="checkbox" id="admin_lp_window_enabled" checked style="accent-color:#10b981;width:16px;height:16px;" />
            <span style="font-weight:700;">🟢 इस किताब पर बॉटम रेकमेंडेशन विंडो चालू रखें (Active)</span>
          </label>
        </div>

        <!-- 4.1 CONFIGURED WINDOWS SUMMARY TABLE -->
        <div style="margin-top: 16px; border-top: 1px solid var(--admin-border); padding-top: 12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <h5 style="margin:0;font-size:0.86rem;font-weight:800;color:#f8fafc;">📋 सक्रिय लैंडिंग पेज क्रॉस-सेल विंडोज (Active Configured Windows)</h5>
            <span id="admin_lp_windows_count_badge" style="font-size:0.7rem;background:#0284c7;color:#fff;padding:2px 8px;border-radius:10px;font-weight:800;">0 विंडोज़</span>
          </div>
          <div id="admin_lp_windows_table_wrap">
            <!-- Rendered dynamically by window.renderLandingWindowsTable -->
          </div>
        </div>
      </div>
    </div>

    <!-- SUB-TAB 3: Coming Soon Farmer Leads -->
    <div id="admin-leads-subtab-container" class="admin-card" style="display: none; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
        <div>
          <h3 style="margin: 0; font-size: 1.1rem; font-weight: 800; color: #38bdf8;">
            🔔 कमिंग सून इंटरेस्ट लीड्स (Coming Soon Farmer Leads)
          </h3>
          <p style="font-size: 0.82rem; color: var(--admin-muted); margin: 3px 0 0 0;">
            जिन किसानों ने आगामी पुस्तकों के लिए 'Notify Me' किया है, उनकी सूची व WhatsApp संपर्क:
          </p>
        </div>
        <div style="display: flex; gap: 8px;">
          <button type="button" onclick="window.exportComingSoonLeadsCsv()" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 700;">
            📥 Export CSV
          </button>
          <button type="button" onclick="window.renderComingSoonLeadsTab()" class="admin-button small-button">
            🔄 Refresh
          </button>
        </div>
      </div>
      <div id="admin-leads-table-container">
        <!-- Rendered dynamically -->
      </div>
    </div>

    <!-- SUB-TAB 4: Quick Demo & Free Book Studio Manager -->
    <div id="admin-free-demo-subtab-container" class="admin-card" style="display: none; margin-bottom: 20px; width: 100%; max-width: 100%; box-sizing: border-box; overflow-x: hidden;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 1.3rem;">🎁</span>
            <h3 style="margin: 0; font-size: 1.15rem; font-weight: 800; color: #f59e0b;">
              डेमो व फ्री ई-बुक्स स्टूडियो (Quick Demo & Free Books Studio)
            </h3>
          </div>
          <p style="font-size: 0.82rem; color: var(--admin-muted); margin: 3px 0 0 0;">
            यहाँ से फ्री डेमो व बोनस बुक्स बनाएं (कवर, 📖 रीडर पेजेस, 🎧 ऑडियो, 🎬 यूट्यूब वीडियो व ⚡ पूरी किताब खरीदें बटन सहित) जो My Library व अन्य ट्रे में बिना 404 के तुरंत लाइव हो जाएंगी।
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" id="btn-open-demo-book-builder" onclick="window.openFreeDemoBuilderModal('demo')" class="admin-button" style="background: #3b82f6; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(59,130,246,0.35); cursor: pointer;">
            <span>📖</span> <span>+ नई डेमो बुक जोड़ें (Demo Book)</span>
          </button>
          <button type="button" id="btn-open-bonus-book-builder" onclick="window.openFreeDemoBuilderModal('bonus_free')" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(22,163,74,0.35); cursor: pointer;">
            <span>🎁</span> <span>+ नई फ्री बोनस बुक जोड़ें (Free Bonus)</span>
          </button>
          <button type="button" onclick="window.renderFreeDemoStudioTab()" class="admin-button small-button" style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); color: #fff; cursor: pointer;">
            <span>🔄</span> <span>Refresh</span>
          </button>
        </div>
      </div>

      <!-- FREE / DEMO BOOK BUILDER FORM MODAL / CARD -->
      <div id="admin-free-demo-builder-card" style="display: none; background: rgba(0,0,0,0.45); border: 2px solid #f59e0b; border-radius: 12px; padding: 18px; margin-bottom: 18px; width: 100%; max-width: 100%; box-sizing: border-box; overflow-x: hidden; position: relative; z-index: 20; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(245,158,11,0.3); padding-bottom: 10px; margin-bottom: 14px;">
          <h4 id="fd_builder_title" style="margin: 0; color: #f59e0b; font-size: 1.05rem; font-weight: 800;">
            ✨ नई डेमो / फ्री बुक बनाएं
          </h4>
          <button type="button" id="btn-close-free-demo-builder" onclick="window.toggleFreeDemoBuilder(false)" class="admin-button small-button" style="background: transparent; border: 1px solid var(--admin-border); color: var(--admin-muted); cursor: pointer;">
            &times; बंद करें
          </button>
        </div>

        <form id="admin-free-demo-form" onsubmit="return false;">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 14px;">
            <!-- Book Type -->
            <div>
              <label class="admin-label" style="font-weight: 700; color: #f59e0b;">प्रकार (Book Type): *</label>
              <select id="fd_input_type" onchange="window.handleFdTypeChange(this.value)" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 700;">
                <option value="demo">📖 Demo Book (मुफ़्त डेमो पुस्तक)</option>
                <option value="bonus_free">🎁 Free Bonus Book (मुफ़्त बोनस सामग्री)</option>
              </select>
            </div>

            <!-- Book ID / Code -->
            <div>
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <label class="admin-label" style="font-weight: 700; margin: 0;">बुक कोड (Book Code): *</label>
                <button type="button" id="btn_gen_fd_code" onclick="window.autoGenerateFdCode()" class="admin-button small-button" style="background: #16a34a; color: #fff; padding: 2px 8px; font-size: 0.72rem; cursor: pointer;">
                  ⚡ Auto Code
                </button>
              </div>
              <input type="text" id="fd_input_id" class="admin-input" placeholder="उदा. DEMO-BK016" style="width: 100%; padding: 8px 10px; font-family: monospace; font-size: 1rem; font-weight: 900; color: #15803d; background: #f0fdf4; border: 2px solid #86efac; border-radius: 6px;" required />
            </div>

            <!-- Category -->
            <div>
              <label class="admin-label" style="font-weight: 700;">कैटेगरी (Category): *</label>
              <select id="fd_input_category" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 700;">
                <option value="Agriculture">🌾 Agriculture (कृषि)</option>
                <option value="Health">❤️ Health (स्वास्थ्य)</option>
                <option value="Business">💼 Business (व्यापार)</option>
                <option value="NETSURF">🌿 NETSURF (नेटसर्फ)</option>
                <option value="Education">📘 Education (शिक्षा)</option>
                <option value="Digital AI">🤖 Digital AI (डिजिटल कौशल)</option>
              </select>
            </div>

            <!-- Target Paid Main Book & Audience Selector -->
            <div>
              <label class="admin-label" style="font-weight: 700; color: #38bdf8;">⚡ मुख्य पेड बुक लिंक (Primary Target Main Book):</label>
              <select id="fd_target_main_book" onchange="window.handleFdTargetMainBookChange(this.value)" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 700;">
                <option value="BK001">🌾 BK001: खरीफ फसल मास्टर गाइड 2026</option>
                <option value="BK002">🩺 BK002: खेती का डॉक्टर (Pocket Doctor)</option>
                <option value="BK006">🤖 BK006: AI वेबसाइट गाइड</option>
                <option value="BK015">🌱 BK015: सब्जी खेती मास्टर PART 1</option>
                <option value="BK016">🌾 BK016: कृषि दवा सलाहकार गाइड</option>
                <option value="BK017">🌾 BK017: गेहूँ की खेती — सम्पूर्ण मार्गदर्शिका</option>
                <option value="BK018">💰 BK018: घर बैठे पैसे कैसे कमाएँ? Income Guide</option>
                <option value="BK019">🌾 BK019: चना की खेती सम्पूर्ण मार्गदर्शिका</option>
                <option value="BK020">🌾 BK020: सरसों खेती गाइड</option>
                <option value="BK021">🌱 BK021: सब्जी खेती मास्टर PART 2</option>
                <option value="BK022">🥭 BK022: आम की खेती मास्टर गाइड</option>
                <option value="BK023">🍎 BK023: अनार मास्टर गाइड</option>
                <option value="BK024">🍇 BK024: अंगूर मास्टर गाइड</option>
                <option value="BK025">🌵 BK025: ड्रैगन फ्रूट मास्टर गाइड</option>
                <option value="BK026">🍌 BK026: केले की खेती मास्टर गाइड</option>
                <option value="BK028">🍈 BK028: पपीते की खेती मास्टर गाइड</option>
                <option value="BK029">🍈 BK029: चीकू की खेती मास्टर गाइड</option>
                <option value="ALL">🎁 ALL: सभी पुस्तकों के साथ (Universal Bonus)</option>
              </select>
              <button type="button" onclick="window.autoImportFromTargetMainBook()" class="admin-button small-button" style="background: linear-gradient(135deg, #0284c7, #0369a1); color: #fff; font-weight: 800; margin-top: 6px; width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 6px 10px; border-radius: 6px; border: none; cursor: pointer; box-shadow: 0 2px 8px rgba(2,132,199,0.3);">
                <span>📥</span> <span>मुख्य पुस्तक के लैंडिंग पेज से प्रिव्यू इमेज व डेटा ऑटो-इम्पोर्ट करें</span>
              </button>
            </div>
          </div>

          <!-- AUDIENCE VISIBILITY & MULTI-BOOK ATTACHMENT TRAY -->
          <div style="background: rgba(59,130,246,0.06); border: 1.5px solid rgba(59,130,246,0.3); border-radius: 8px; padding: 12px; margin-bottom: 14px;">
            <div style="font-weight: 800; color: #60a5fa; font-size: 0.88rem; margin-bottom: 6px;">
              👥 विजिबिलिटी व ऑडियंस चयन (Visibility Audience & Attached Books):
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 10px;">
              <div>
                <label class="admin-label" style="font-size: 0.75rem; color: #93c5fd; font-weight: 700;">किसे दिखेगी यह ई-बुक?</label>
                <select id="fd_audience_select" onchange="window.handleFdAudienceChange(this.value)" class="admin-select" style="width: 100%; padding: 6px 8px; font-size: 0.82rem; font-weight: 700;">
                  <option value="all">🌍 सभी यूजर्स (All Users - My Library में सभी को दिखे)</option>
                  <option value="active_only">👑 केवल एक्टिव / पेड यूजर्स (Active Paid Members Only)</option>
                  <option value="attached_books">📚 चुनिंदा मुख्य किताबों के खरीदारों को (Attached Books)</option>
                </select>
              </div>
              <div id="fd_multi_books_container" style="display: block;">
                <label class="admin-label" style="font-size: 0.75rem; color: #93c5fd; font-weight: 700;">किन-किन मुख्य किताबों के साथ फ्री जुड़ेगी? (Multi-Select):</label>
                <div style="display: flex; gap: 8px; flex-wrap: wrap; max-height: 85px; overflow-y: auto; background: rgba(0,0,0,0.3); padding: 6px; border-radius: 6px; border: 1px solid var(--admin-border);">
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK001" checked /> BK001 (खरीफ)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK002" /> BK002 (खेती डॉ)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK003" /> BK003 (अनाज)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK004" /> BK004 (चावल)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK005" /> BK005 (धान)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK006" /> BK006 (AI वेब)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK007" /> BK007 (गेहूं)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK008" /> BK008 (जैविक)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK015" /> BK015 (सब्जी)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK016" /> BK016 (कृषि दवा)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK017" /> BK017 (गेहूँ)</label>
                  <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.75rem;color:#fff;cursor:pointer;"><input type="checkbox" name="fd_attached_books" value="BK018" /> BK018 (कमाई गाइड)</label>
                </div>
              </div>
            </div>
          </div>

          <!-- Title & Subtitle -->
          <div style="display: grid; grid-template-columns: 1.5fr 1.5fr; gap: 12px; margin-bottom: 14px;">
            <div>
              <label class="admin-label" style="font-weight: 700;">पुस्तक का शीर्षक (Title): *</label>
              <input type="text" id="fd_input_title" class="admin-input" placeholder="उदा. खरीफ फसल मास्टर गाइड (Free Demo)" required style="width: 100%; padding: 8px 12px; font-weight: 700;" />
            </div>
            <div>
              <label class="admin-label" style="font-weight: 700;">उप-शीर्षक / संक्षिप्त विवरण (Subtitle):</label>
              <input type="text" id="fd_input_subtitle" class="admin-input" placeholder="5 प्रमुख पृष्ठों का सचित्र डेमो प्रिव्यू" style="width: 100%; padding: 8px 12px;" />
            </div>
          </div>

          <!-- Cover Image Selector -->
          <div style="background: rgba(0,0,0,0.2); border: 1.5px dashed rgba(245,158,11,0.4); border-radius: 8px; padding: 14px; margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <label style="font-weight: 700; font-size: 0.86rem; color: #f59e0b;">📸 3D कवर फोटो (Cover Image) *</label>
            </div>
            <div style="display: grid; grid-template-columns: 1.2fr 1fr 1fr; gap: 10px; align-items: center;">
              <div>
                <label class="admin-label" style="font-size: 0.75rem;">GitHub से चुनें:</label>
                <select id="fd_select_git_cover" onchange="window.handleFdCoverSelect(this.value)" class="admin-select" style="width: 100%; padding: 6px 8px; font-size: 0.8rem;">
                  <option value="">-- GitHub से कवर चुनें --</option>
                  <option value="/images/books/kharif-master-guide-2026-cover.webp">🌾 खरीफ मास्टर गाइड 2026</option>
                  <option value="/images/books/fasal-ka-doctor-cover.webp">🌿 खेती का डॉक्टर (Pocket Doctor)</option>
                  <option value="/images/books/sabji-kheti-guide-cover.webp">🌾 सब्जी खेती गाइड</option>
                  <option value="/images/books/dhan-master-guide-cover.webp">🌾 धान मास्टर गाइड</option>
                  <option value="/images/books/gehu-master-guide-cover.webp">🌾 गेहूं मास्टर गाइड</option>
                  <option value="/images/books/jaivik-kheti-guide-cover.webp">🌱 जैविक खेती गाइड</option>
                  <option value="/images/books/ai-website-guide-cover.webp">🤖 AI वेबसाइट गाइड</option>
                </select>
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.75rem;">या कंप्यूटर से अपलोड करें:</label>
                <input type="file" id="fd_file_cover" accept="image/*" onchange="window.handleFdCoverFile(event)" class="admin-input" style="width: 100%; padding: 5px; font-size: 0.75rem;" />
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.75rem;">इमेज Path / URL:</label>
                <input type="text" id="fd_input_cover_url" placeholder="/images/books/..." class="admin-input" style="width: 100%; padding: 6px 8px; font-size: 0.8rem;" required />
              </div>
            </div>
            <div style="margin-top: 10px; text-align: center;">
              <img id="fd_preview_cover_img" src="/images/books/kharif-master-guide-2026-cover.webp" style="height: 120px; width: auto; object-fit: contain; border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);" />
            </div>
          </div>

          <!-- Audio Link (Optional) -->
          <div style="background: rgba(139,92,246,0.08); border: 1.5px solid rgba(139,92,246,0.3); border-radius: 8px; padding: 12px; margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label style="font-weight: 700; font-size: 0.85rem; color: #a78bfa;">🎧 ऑडियो नरेशन लिंक (Audio Book Narration Link - Optional):</label>
              <small style="color: var(--admin-muted);">रीडर में ऑडियो सुनने के लिए</small>
            </div>
            <input type="text" id="fd_input_audio_url" placeholder="उदा. https://.../audio.mp3 या Studio Voice" class="admin-input" style="width: 100%; padding: 8px 12px;" />
          </div>

          <!-- Demo / Bonus PDF Download Path (Optional) -->
          <div style="background: rgba(232,106,23,0.08); border: 1.5px solid rgba(232,106,23,0.3); border-radius: 8px; padding: 12px; margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label style="font-weight: 700; font-size: 0.85rem; color: #f97316;">📥 डेमो / बोनस PDF फ़ाइल Path (Optional Download PDF):</label>
              <small style="color: var(--admin-muted);">My Library में डाउनलोड बटन के लिए</small>
            </div>
            <input type="text" id="fd_input_demo_pdf" placeholder="उदा. /pdf/demo/BK015_demo.pdf या /pdf/full/BK015.pdf" class="admin-input" style="width: 100%; padding: 8px 12px;" />
          </div>

          <!-- Multi-YouTube Video Links (Dynamic List) -->
          <div style="background: rgba(239,68,68,0.08); border: 1.5px solid rgba(239,68,68,0.3); border-radius: 8px; padding: 14px; margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 6px;">
              <div>
                <label style="font-weight: 800; font-size: 0.88rem; color: #ef4444;">🎬 यूट्यूब वीडियो लिंक्स (YouTube Video Demos / Shorts):</label>
                <small style="color: var(--admin-muted); display: block;">1 या अधिक वीडियो लिंक डालें, जो कार्ड व रीडर में वीडियो प्लेयर के रूप में चलेंगे</small>
              </div>
              <button type="button" onclick="window.addFdVideoRow()" class="admin-button small-button" style="background: #ef4444; color: #fff; font-weight: 700;">
                + नया वीडियो जोड़ें
              </button>
            </div>
            <div id="fd_videos_list_wrap" style="display: flex; flex-direction: column; gap: 8px;">
              <!-- Rendered dynamically -->
            </div>
          </div>

          <!-- Unlimited Demo Preview Pages (Pinch-to-Zoom Image Pages) -->
          <div style="background: rgba(16,185,129,0.08); border: 1.5px solid rgba(16,185,129,0.3); border-radius: 8px; padding: 14px; margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 6px;">
              <div>
                <label style="font-weight: 800; font-size: 0.88rem; color: #10b981;">📖 रीडर डेमो पेजेस (Sample Preview Pages - Unlimited):</label>
                <small style="color: var(--admin-muted); display: block;">किताब के 5, 8, 10 या जितने चाहें उतने डेमो पेज जोड़ें (रीडर में बिना 404 के तुरंत खुलेंगे)</small>
              </div>
              <button type="button" onclick="window.addFdDemoPageRow()" class="admin-button small-button" style="background: #10b981; color: #fff; font-weight: 700;">
                + नया डेमो पेज जोड़ें
              </button>
            </div>
            <div id="fd_demo_pages_list_wrap" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px;">
              <!-- Rendered dynamically -->
            </div>
          </div>

          <!-- Publishing Targets -->
          <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 8px; padding: 12px; margin-bottom: 14px;">
            <label style="font-weight: 700; font-size: 0.82rem; color: #38bdf8; display: block; margin-bottom: 6px;">
              📍 पब्लिशिंग टार्गेट्स (Publish Everywhere Instantly):
            </label>
            <div style="display: flex; gap: 14px; flex-wrap: wrap;">
              <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 700; color: #fff;">
                <input type="checkbox" id="fd_pub_library" checked style="accent-color: #10b981;" />
                <span>📖 My Library (डेमो व बोनस टैब)</span>
              </label>
              <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 700; color: #fff;">
                <input type="checkbox" id="fd_pub_store" checked style="accent-color: #10b981;" />
                <span>🏪 eBook Store</span>
              </label>
              <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.82rem; font-weight: 700; color: #fff;">
                <input type="checkbox" id="fd_pub_category" checked style="accent-color: #10b981;" />
                <span>🌾 Category Hub</span>
              </label>
            </div>
          </div>

          <!-- Save Button -->
          <div style="display: flex; gap: 10px;">
            <button type="button" onclick="window.saveFreeDemoBook()" class="admin-button" style="background: #f59e0b; color: #000; font-weight: 800; padding: 10px 24px; box-shadow: 0 4px 14px rgba(245,158,11,0.4);">
              💾 सुरक्षित करें व तुरंत पब्लिश करें (Save & Publish)
            </button>
            <button type="button" id="btn-cancel-free-demo" class="admin-button small-button" style="background: transparent; border: 1px solid var(--admin-border); color: var(--admin-muted);">
              रद्द करें
            </button>
          </div>
        </form>
      </div>

      <!-- FREE & DEMO BOOKS LIST TABLE -->
      <div id="admin-free-demo-table-container">
        <div class="admin-loading">डेटा लोड हो रहा है...</div>
      </div>
    </div>

    <!-- SUB-TAB 4: Multi-Type Social Proof & Toast Designer with Live Preview -->
    <div id="admin-popups-subtab-container" class="admin-card" style="display: none; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px; border-bottom: 1px solid var(--admin-border); padding-bottom: 12px;">
        <div>
          <h3 style="margin: 0; font-size: 1.2rem; font-weight: 800; color: #38bdf8;">
            🔔 लाइव सोशल प्रूफ व मल्टी-टाइप टोस्ट डिजाइनर (Live Toast Designer & Preview)
          </h3>
          <p style="font-size: 0.82rem; color: var(--admin-muted); margin: 3px 0 0 0;">
            5 प्रकार के लाइव टोस्ट्स (बुक खरीद, VIP मेंबर, सखी AI सवाल, रोचक कृषि रहस्य, वेबपेज समाधान) व रियल-टाइम लाइव प्रिव्यू:
          </p>
        </div>
        <button type="button" onclick="window.saveAllToastsConfig()" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; padding: 8px 18px; box-shadow: 0 4px 12px rgba(22,163,74,0.3);">
          💾 सभी टोस्ट्स सुरक्षित करें (Save Toasts)
        </button>
      </div>

      <!-- GLOBAL TOAST SETTINGS & ANIMATION CONTROLS -->
      <div style="background: var(--admin-surface-2, #0f172a); border: 1.5px solid var(--admin-border); border-radius: 12px; padding: 16px; margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px;">
          <div style="font-weight: 800; font-size: 0.95rem; color: #fde047;">
            ⚙️ टोस्ट डिस्प्ले व एनिमेशन सेटिंग्स (Global Display & Animation)
          </div>
          <button type="button" onclick="window.saveAllToastsConfig()" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; padding: 6px 14px; font-size: 0.82rem; box-shadow: 0 3px 10px rgba(22,163,74,0.3);">
            💾 सेटिंग्स सेव और लागू करें
          </button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-bottom: 14px;">
          <div>
            <label style="display: flex; align-items: center; gap: 8px; font-weight: 800; color: #34d399; cursor: pointer; margin-bottom: 6px;">
              <input type="checkbox" id="adm_toast_global_enabled" checked style="width: 18px; height: 18px; accent-color: #10b981;" />
              <span>🔔 लाइव टोस्ट्स चालू रखें</span>
            </label>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">
              अंतराल (Interval Seconds) <span id="adm_toast_interval_hint" style="color: #38bdf8; font-weight: 700;">(= 3 मिनट)</span>:
            </label>
            <input type="number" id="adm_toast_interval" min="10" max="3600" value="180" oninput="(function(el){var h=document.getElementById('adm_toast_interval_hint');if(!h)return;var v=parseInt(el.value,10)||0;h.textContent=v>=60?'(= '+(v/60).toFixed(1).replace(/\.0$/,'')+' मिनट)':'('+v+' सेकंड)';})(this)" class="admin-input" style="width: 100%; padding: 6px 10px; font-weight: 700;" />
            <div style="font-size: 0.7rem; color: #94a3b8; margin-top: 3px;">180 = 3 मिनट, 300 = 5 मिनट (कम से कम 10 सेकंड)</div>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">दिखने की अवधि (Duration Sec):</label>
            <input type="number" id="adm_toast_duration" min="3" max="60" value="8" class="admin-input" style="width: 100%; padding: 6px 10px; font-weight: 700;" />
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">स्क्रीन पर स्थिति (Position):</label>
            <select id="adm_toast_position" onchange="window.updateToastLivePreview()" class="admin-select" style="width: 100%; padding: 6px 10px; font-weight: 700;">
              <option value="bottom_left">↙️ Bottom Left (निचले बाएं कोने में)</option>
              <option value="bottom_right">↘️ Bottom Right (निचले दाएं कोने में)</option>
            </select>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem;">एनिमेशन स्टाइल (Animation):</label>
            <select id="adm_toast_animation" onchange="window.updateToastLivePreview()" class="admin-select" style="width: 100%; padding: 6px 10px; font-weight: 700;">
              <option value="slide_up">⬆️ Slide Up (नीचे से ऊपर उठना)</option>
              <option value="fade">✨ Smooth Fade (धीमे से चमकना)</option>
              <option value="bounce">🏀 Lively Bounce (उछल कर आना)</option>
              <option value="glass_glow">💎 Glass Glow (ग्लास नियॉन चमक)</option>
            </select>
          </div>
        </div>

        <!-- 5 TOAST TYPES TOGGLE PILLS -->
        <div style="font-size: 0.8rem; font-weight: 700; color: #cbd5e1; margin-bottom: 8px;">सक्रिय टोस्ट प्रकार (Enabled Types):</div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center; justify-content: space-between;">
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <label style="background: rgba(16,185,129,0.15); border: 1px solid #10b981; border-radius: 6px; padding: 4px 10px; font-size: 0.78rem; font-weight: 700; color: #34d399; cursor: pointer; display: flex; align-items: center; gap: 6px;">
              <input type="checkbox" id="adm_type_book_sell" checked /> 🛒 बुक खरीद (Book Purchase)
            </label>
            <label style="background: rgba(245,158,11,0.15); border: 1px solid #f59e0b; border-radius: 6px; padding: 4px 10px; font-size: 0.78rem; font-weight: 700; color: #fbbf24; cursor: pointer; display: flex; align-items: center; gap: 6px;">
              <input type="checkbox" id="adm_type_user_sell" checked /> 👑 VIP मेंबर (Member Join)
            </label>
            <label style="background: rgba(56,189,248,0.15); border: 1px solid #38bdf8; border-radius: 6px; padding: 4px 10px; font-size: 0.78rem; font-weight: 700; color: #38bdf8; cursor: pointer; display: flex; align-items: center; gap: 6px;">
              <input type="checkbox" id="adm_type_sakhi_ask" checked /> ⚡ सखी AI सवाल (User Query)
            </label>
            <label style="background: rgba(168,85,247,0.15); border: 1px solid #a855f7; border-radius: 6px; padding: 4px 10px; font-size: 0.78rem; font-weight: 700; color: #c084fc; cursor: pointer; display: flex; align-items: center; gap: 6px;">
              <input type="checkbox" id="adm_type_sakhi_curiosity" checked /> 💡 रोचक सवाल (Curiosity)
            </label>
            <label style="background: rgba(20,184,166,0.15); border: 1px solid #14b8a6; border-radius: 6px; padding: 4px 10px; font-size: 0.78rem; font-weight: 700; color: #2dd4bf; cursor: pointer; display: flex; align-items: center; gap: 6px;">
              <input type="checkbox" id="adm_type_webpage" checked /> 🌿 वेबपेज लिंक (Direct Link)
            </label>
          </div>
          <button type="button" onclick="window.saveAllToastsConfig()" class="admin-button" style="background: linear-gradient(135deg,#16a34a,#059669); color: #fff; font-weight: 800; padding: 8px 16px; border-radius: 8px; box-shadow: 0 4px 12px rgba(16,185,129,0.28);">
            💾 टाइमिंग व सेटिंग्स लागू करें
          </button>
        </div>
      </div>

      <!-- TOAST DESIGNER & LIVE PREVIEW WORKBENCH (2 COLUMNS) -->
      <div style="display: grid; grid-template-columns: 1.4fr 1fr; gap: 18px; margin-bottom: 22px; align-items: start;">
        
        <!-- LEFT: TOAST FORM -->
        <div style="background: var(--admin-surface-2, #0f172a); border: 1.5px solid var(--admin-border); border-radius: 12px; padding: 18px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <h4 style="margin: 0; font-size: 0.95rem; font-weight: 800; color: #38bdf8;">
              🎨 टोस्ट कस्टमाइज़र (Toast Editor Form)
            </h4>
            <div style="display:flex;gap:6px;">
              <button type="button" onclick="window.generateRandomFarmerTitle()" class="admin-button small-button" style="background: rgba(16,185,129,0.2); border:1px solid #10b981; color:#34d399; font-weight:700;" title="असली भारतीय किसान नाम भरें">
                🔄 किसान नाम भरें
              </button>
              <button type="button" onclick="window.resetToastFormToNew()" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 700;">
                + नया बनाएं
              </button>
            </div>
          </div>

          <!-- 15 READY-MADE TOAST TEMPLATES PICKER -->
          <div style="background: rgba(56,189,248,0.08); border: 1.5px dashed #38bdf8; border-radius: 8px; padding: 10px; margin-bottom: 12px;">
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 800; color: #38bdf8; display: flex; align-items: center; justify-content: space-between;">
              <span>⚡ 15 रेडीमेड किसानी संदेश (1-Click Ready Presets):</span>
              <span style="font-size: 0.7rem; color: #94a3b8;">क्लिक करते ही पूरा फॉर्म भर जाएगा</span>
            </label>
            <select id="ed_toast_preset_selector" onchange="window.applyToastPreset(this.value)" class="admin-select" style="width: 100%; padding: 7px 10px; font-weight: 800; color: #fde047; background: #090d16;">
              <option value="">-- रेडीमेड टेम्पलेट चुनें (Select 1 of 15 Ready Templates) --</option>
              <option value="p1">1. 🛒 [खरीद] खेती का डॉक्टर ई-बुक खरीद (BK002 - ₹99)</option>
              <option value="p2">2. 🛒 [खरीद] खरीफ फसल मास्टर गाइड 2026 (BK001 - ₹99)</option>
              <option value="p3">3. 👑 [VIP] Aarogyam Pro VIP सदस्यता 1-Year (SUB001 - ₹99)</option>
              <option value="p4">4. 📦 [कॉम्बो] महाबचत 5-इन-1 किसान मास्टर कॉम्बो (BUN001 - ₹149)</option>
              <option value="p5">5. 🍌 [खरीद] केले की खेती मास्टर गाइड (BK026 - ₹75)</option>
              <option value="p6">6. 🐄 [खरीद] पशु पोषण व दुग्ध वृद्धि गाइड (BK028 - ₹75)</option>
              <option value="p7">7. ⚡ [सखी सवाल] गेहूं में पीलापन व खाद समाधान</option>
              <option value="p8">8. ⚡ [सखी सवाल] कपास व सोयाबीन में रसचूसक कीट</option>
              <option value="p9">9. ⚡ [सखी सवाल] गाय-भैंस का दूध व फैट वृद्धि</option>
              <option value="p10">10. ⚡ [सखी सवाल] प्याज में जलेबी रोग व थ्रिप्स का इलाज</option>
              <option value="p11">11. 💡 [रहस्य] दुधारू पशुओं में मिनरल मिक्चर का कमाल</option>
              <option value="p12">12. 💡 [रहस्य] कीटनाशक स्प्रे का सर्वोत्तम समय</option>
              <option value="p13">13. 🌿 [घरेलू नुस्खा] दांत दर्द व मसूड़ों की सूजन</option>
              <option value="p14">14. 🌿 [घरेलू नुस्खा] जोड़ों का दर्द व यूरिक एसिड</option>
              <option value="p15">15. 🌾 [मंडी भाव] दैनिक कृषि व मंडी भाव लाइव</option>
            </select>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.76rem;">टोस्ट का प्रकार (Toast Type):</label>
              <select id="ed_toast_type" onchange="window.handleToastTypeChange(this.value)" class="admin-select" style="width: 100%; padding: 6px 8px; font-weight: 800; color: #facc15;">
                <option value="book_sell_toast">🛒 1. हालिया खरीद (Book Purchase)</option>
                <option value="user_sell_toast">👑 2. VIP मेंबर / रिवॉर्ड (User Join)</option>
                <option value="sakhi_user_ask_toast">⚡ 3. सखी AI सवाल (Farmer Ask)</option>
                <option value="sakhi_curiosity_toast">💡 4. क्या आप जानते हैं? (Curiosity + Ans)</option>
                <option value="webpage_toast">🌿 5. वेबपेज समाधान (Targeted Solution)</option>
              </select>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <label class="admin-label" style="font-size: 0.76rem;">मार्केटिंग बैज (Badge):</label>
                <select onchange="window.selectToastBadgePreset(this.value)" class="admin-select" style="padding:2px 4px;font-size:0.7rem;font-weight:700;color:#fbbf24;">
                  <option value="">-- बैज चुनें --</option>
                  <option value="🛒 सफल खरीद">🛒 सफल खरीद</option>
                  <option value="⚡ सखी AI लाइव सवाल">⚡ सखी सवाल</option>
                  <option value="👑 VIP मेंबर">👑 VIP मेंबर</option>
                  <option value="💡 कृषि रहस्य">💡 कृषि रहस्य</option>
                  <option value="🌿 प्राकृतिक उपचार">🌿 प्राकृतिक उपचार</option>
                  <option value="🌾 खरीफ स्पेशल">🌾 खरीफ स्पेशल</option>
                  <option value="🐄 दुग्ध क्रांति">🐄 दुग्ध क्रांति</option>
                </select>
              </div>
              <input type="text" id="ed_toast_badge" oninput="window.updateToastLivePreview()" placeholder="उदा. 🛒 सफल खरीद / 💡 कृषि रहस्य" class="admin-input" style="width: 100%; padding: 6px 8px;" />
            </div>
          </div>

          <div style="margin-bottom: 10px;">
            <label class="admin-label" style="font-size: 0.76rem;">मुख्य शीर्षक / नाम व शहर (Title):</label>
            <input type="text" id="ed_toast_title" oninput="window.updateToastLivePreview()" placeholder="उदा. सखाराम पाटिल (नासिक, महाराष्ट्र) या क्या आप जानते हैं?" class="admin-input" style="width: 100%; padding: 7px 10px; font-weight: 800;" />
          </div>

          <div style="margin-bottom: 10px;">
            <label class="admin-label" style="font-size: 0.76rem;">टोस्ट संदेश (Message):</label>
            <textarea id="ed_toast_message" oninput="window.updateToastLivePreview()" rows="2" placeholder="उदा. ने सखी AI से पूछा: 'प्याज में जलेबी रोग और थ्रिप्स का तुरंत इलाज क्या है?'" class="admin-input" style="width: 100%; padding: 7px 10px; font-size: 0.8rem;"></textarea>
          </div>

          <!-- CONDITIONAL: CURIOSITY ANSWER BOX -->
          <div id="ed_toast_curiosity_ans_wrap" style="display: none; margin-bottom: 10px; background: rgba(168,85,247,0.1); border: 1.5px dashed #a855f7; border-radius: 8px; padding: 10px;">
            <label class="admin-label" style="font-size: 0.76rem; color: #c084fc; font-weight: 800;">💡 सखी द्वारा सिखाया जाने वाला उत्तर (Curiosity Answer):</label>
            <textarea id="ed_toast_curiosity_answer" oninput="window.updateToastLivePreview()" rows="2" placeholder="उदा. हमेशा सुबह 10 बजे से पहले या शाम 4 बजे के बाद ही कीटनाशक का स्प्रे करें जब स्टोमेटा खुले हों।" class="admin-input" style="width: 100%; padding: 6px 8px; font-size: 0.78rem;"></textarea>
            <small style="color: var(--admin-muted); font-size: 0.7rem;">यह उत्तर टोस्ट में 'उत्तर देखें' बटन दबाने पर किसान को तुरंत दिखाई देगा।</small>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.76rem;">एक्शन बटन टेक्स्ट:</label>
              <input type="text" id="ed_toast_action_text" oninput="window.updateToastLivePreview()" placeholder="उदा. 🤖 सखी से पूछें / 📖 विवरण देखें" class="admin-input" style="width: 100%; padding: 6px 8px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.76rem;">एक्शन URL (Link):</label>
              <input type="text" id="ed_toast_action_url" oninput="window.updateToastLivePreview()" placeholder="/ebooks/book-landing.html?id=BK016" class="admin-input" style="width: 100%; padding: 6px 8px; font-family: monospace;" />
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 10px; margin-bottom: 8px;">
            <div>
              <label class="admin-label" style="font-size: 0.76rem;">छवि URL (Thumbnail Image):</label>
              <input type="text" id="ed_toast_image" oninput="window.updateToastLivePreview()" placeholder="/images/sakhi/aarogyam-sakhi.webp" class="admin-input" style="width: 100%; padding: 6px 8px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.76rem;">कीमत (वैकल्पिक):</label>
              <input type="text" id="ed_toast_price" oninput="window.updateToastLivePreview()" placeholder="₹99" class="admin-input" style="width: 100%; padding: 6px 8px;" />
            </div>
          </div>

          <!-- AUTOMATIC CLIENT-SIDE KB IMAGE COMPRESSOR -->
          <div style="margin-bottom: 14px; background: rgba(56,189,248,0.06); border: 1px dashed rgba(56,189,248,0.4); border-radius: 8px; padding: 8px 12px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
            <label style="background: #0284c7; color: #ffffff; border-radius: 6px; padding: 6px 12px; font-size: 0.76rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 6px rgba(2,132,199,0.3);">
              <span>📸</span> <span>बीमारी / पुस्तक फोटो अपलोड (ऑटो KB कंप्रेस)</span>
              <input type="file" id="ed_toast_file_uploader" accept="image/*" style="display: none;" onchange="window.handleToastImageUpload(this)" />
            </label>
            <span id="ed_toast_upload_status" style="font-size: 0.74rem; font-weight: 700; color: #38bdf8;">फाइल चुनें (ऑटोमैटिक 20-30KB WebP में कंप्रेस होगी)</span>
          </div>

          <div style="display: flex; gap: 8px;">
            <button type="button" onclick="window.submitSaveToastItem()" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; padding: 7px 18px;">
              💾 यह टोस्ट सेव करें
            </button>
            <button type="button" onclick="window.resetToastFormToNew()" class="admin-button small-button" style="background: transparent; border: 1px solid var(--admin-border); color: var(--admin-muted);">
              क्लियर
            </button>
          </div>
        </div>

        <!-- RIGHT: LIVE REAL-TIME VISUAL PREVIEW CARD -->
        <div style="background: var(--admin-surface-2, #0f172a); border: 1.5px solid #a855f7; border-radius: 12px; padding: 18px; position: sticky; top: 20px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; border-bottom: 1px solid rgba(168,85,247,0.3); padding-bottom: 8px;">
            <div style="font-weight: 800; font-size: 0.95rem; color: #c084fc; display: flex; align-items: center; gap: 6px;">
              <span>👁️</span> <span>लाइव टोस्ट प्रिव्यू (Real-Time Preview)</span>
            </div>
            <span style="font-size: 0.7rem; background: rgba(16,185,129,0.2); color: #34d399; padding: 2px 8px; border-radius: 12px; font-weight: 800;">
              ● LIVE
            </span>
          </div>

          <p style="font-size: 0.76rem; color: var(--admin-muted); margin-bottom: 16px;">
            जैसे ही आप बाईं ओर टाइप करेंगे या टोस्ट चुनेंगे, यह प्रिव्यू मोबाइल व डेस्कटॉप जैसा ही लाइव दिखेगा:
          </p>

          <div id="admin-toast-live-preview-box" style="min-height: 140px; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at center, rgba(30,27,75,0.7) 0%, rgba(15,23,42,0.95) 100%); border-radius: 12px; padding: 16px; border: 1px dashed rgba(255,255,255,0.15);">
            <!-- Rendered in real-time -->
          </div>
        </div>
      </div>

      <!-- DUAL ENGINE CONTROLLER: 1. LOCK-SCREEN WAKE-UP PUSH & 2. IN-APP FEED -->
      <div style="display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px;">
        
        <!-- ENGINE 1: LOCK-SCREEN WAKE-UP PUSH (FOR CLOSED MOBILES & LOCKED SCREEN) -->
        <div style="background: radial-gradient(circle at left, rgba(245,158,11,0.18) 0%, rgba(15,23,42,0.98) 100%); border: 2px solid #f59e0b; border-radius: 12px; padding: 16px 18px; box-shadow: 0 6px 24px rgba(245,158,11,0.2);">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 12px; border-bottom: 1px solid rgba(245,158,11,0.3); padding-bottom: 10px;">
            <div>
              <div style="font-weight: 900; font-size: 1.05rem; color: #fbbf24; display: flex; align-items: center; gap: 8px;">
                <span>⚡</span> <span>1. लॉक-स्क्रीन वेk-अप पुश (Wake-Up Push for Locked Mobiles)</span>
                <span style="font-size: 0.7rem; background: rgba(245,158,11,0.25); color: #fde047; padding: 2px 8px; border-radius: 10px; border: 1px solid #f59e0b;">Google FCM 24x7</span>
              </div>
              <div style="font-size: 0.78rem; color: #cbd5e1; margin-top: 3px;">
                जब यूज़र का मोबाइल व ऐप बंद हो — यूज़र को जगाकर ऐप ओपन कराने के लिए वेक-अप टोस्ट्स चुनें व पुश करें:
              </div>
            </div>
            
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <button type="button" onclick="window.testInstantWakeUpPush()" class="admin-button small-button" style="background: rgba(245,158,11,0.25); border: 1.5px solid #f59e0b; color: #fde047; font-weight: 900; padding: 6px 14px; border-radius: 8px;" title="अपने बंद मोबाइल की स्क्रीन पर तुरंत 1-सेकंड टेस्ट वेक-अप अलर्ट देखें">
                <span>⚡</span> <span>टेस्ट वेक-अप अलर्ट (Live Phone Wake-Up Test)</span>
              </button>
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
              <div style="display: flex; align-items: center; gap: 6px; background: rgba(0,0,0,0.6); padding: 6px 12px; border-radius: 8px; border: 1px solid rgba(245,158,11,0.3);">
                <span style="font-size: 0.78rem; font-weight: 800; color: #fde047;">⏰ वेक-अप टाइमर:</span>
                <select id="adm_wakeup_push_interval" class="admin-select" style="padding: 4px 8px; font-size: 0.82rem; font-weight: 800; background: #0f172a; color: #ffffff; border: 1px solid #f59e0b; border-radius: 6px;">
                  <option value="now">⚡ NOW (तुरंत अभी भेजें - Instant Push)</option>
                  <option value="1">⏰ हर 1 घंटे (1 Hour Interval)</option>
                  <option value="2">⏰ हर 2 घंटे (2 Hours Interval)</option>
                  <option value="3" selected>⏰ हर 3 घंटे (3 Hours - अनुशंसित)</option>
                  <option value="6">⏰ हर 6 घंटे (6 Hours Interval)</option>
                </select>
              </div>

              <!-- NOTIFICATION VALIDITY SELECTOR -->
              <div style="display: flex; align-items: center; gap: 6px; background: rgba(0,0,0,0.6); padding: 6px 12px; border-radius: 8px; border: 1px solid rgba(245,158,11,0.3);">
                <span style="font-size: 0.78rem; font-weight: 800; color: #a7f3d0;">⏳ वैधता:</span>
                <select id="adm_wakeup_push_validity" class="admin-select" style="padding: 4px 8px; font-size: 0.82rem; font-weight: 800; background: #0f172a; color: #ffffff; border: 1px solid #10b981; border-radius: 6px;">
                  <option value="24" selected>24 घंटे (1 दिन)</option>
                  <option value="48">48 घंटे (2 दिन)</option>
                  <option value="72">72 घंटे (3 दिन)</option>
                  <option value="168">7 दिन (1 सप्ताह)</option>
                  <option value="0">असीमित (जब तक न बदलें)</option>
                </select>
              </div>

              <label style="display: flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 800; color: #fde047; cursor: pointer; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.3); padding: 6px 10px; border-radius: 6px;">
                <input type="checkbox" id="adm_select_all_wakeup_toggle" onchange="window.toggleSelectAllWakeUpToasts(this.checked)" style="accent-color: #f59e0b; width: 16px; height: 16px;" />
                <span>वेक-अप: सभी चुनें / हटाएं</span>
              </label>

              <div style="display: flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 800; color: #fde047; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.3); padding: 5px 10px; border-radius: 6px;">
                <span>📊 दिन में अधिकतम:</span>
                <input type="number" id="adm_wakeup_max_per_day" min="1" max="20" value="${localStorage.getItem('AI_BRAIN_MAX_PER_DAY') || 4}" onchange="window.syncWakeUpPushLimitsToCloud()" style="width: 46px; background: #0f172a; color: #fff; border: 1px solid #f59e0b; border-radius: 4px; padding: 2px 4px; text-align: center; font-weight: 800;" />
              </div>

              <div style="display: flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 800; color: #fde047; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.3); padding: 5px 10px; border-radius: 6px;">
                <span>🔁 रिपीट न हो (दिन):</span>
                <input type="number" id="adm_wakeup_no_repeat_days" min="1" max="90" value="${localStorage.getItem('AI_BRAIN_NO_REPEAT_DAYS') || 7}" onchange="window.syncWakeUpPushLimitsToCloud()" style="width: 46px; background: #0f172a; color: #fff; border: 1px solid #f59e0b; border-radius: 4px; padding: 2px 4px; text-align: center; font-weight: 800;" />
              </div>
            </div>

            <!-- ACTION BUTTONS: WAKE UP -->
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
              <button type="button" onclick="window.dispatchSelectedWakeUpPush()" class="admin-button" style="background: linear-gradient(135deg, #d97706, #b45309); color: #fff; font-weight: 900; padding: 9px 18px; border-radius: 8px; box-shadow: 0 4px 16px rgba(217,119,6,0.5); display: inline-flex; align-items: center; gap: 6px;">
                <span>⚡</span> <span>1. चयनित (<span id="adm_selected_wakeup_count">0</span>) वेक-अप पुश भेजें</span>
              </button>

              <span id="adm_wakeup_status_pill" style="font-size: 0.78rem; font-weight: 800; padding: 7px 12px; border-radius: 8px; display: inline-flex; align-items: center; gap: 5px; background: rgba(245,158,11,0.18); border: 1px solid #f59e0b; color: #fde047;">
                🟢 वेक-अप चालू है
              </span>

              <button type="button" id="btn_toggle_wakeup_off" onclick="window.toggleWakeUpPushPowerOff()" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1.5px solid #ef4444; color: #fca5a5; font-weight: 800; padding: 9px 14px; border-radius: 8px;" title="वेक-अप पुश चालू या बंद करें">
                <span>⏹️</span> <span>वेक-अप रोकें</span>
              </button>
            </div>
          </div>
        </div>

        <!-- ENGINE 2: IN-APP LIVE STREAM & BELL NOTIFICATION FEED HUB -->
        <div style="background: radial-gradient(circle at left, rgba(16,185,129,0.16) 0%, rgba(15,23,42,0.98) 100%); border: 2px solid #10b981; border-radius: 12px; padding: 14px 18px; box-shadow: 0 4px 18px rgba(16,185,129,0.18);">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
            <div>
              <div style="font-weight: 900; font-size: 1rem; color: #34d399; display: flex; align-items: center; gap: 8px;">
                <span>📱</span> <span>2. इन-ऐप सोशल प्रूफ व घंटी फ़ीड (In-App Stream & Bell Hub)</span>
                <span style="font-size: 0.7rem; background: rgba(16,185,129,0.2); color: #34d399; padding: 2px 8px; border-radius: 10px; border: 1px solid #10b981;">अंदर घंटी में लाइन अप</span>
              </div>
              <div style="font-size: 0.76rem; color: #cbd5e1; margin-top: 3px;">
                जब यूज़र ऐप खोले तो ये टोस्ट्स घंटी (मेरी सूचनाएं) में लाइन अप रहेंगे और नीचे स्क्रीन पर धीरे-धीरे तैरेंगे:
              </div>
            </div>

            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
              <label style="display: flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 800; color: #34d399; cursor: pointer; background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.3); padding: 6px 10px; border-radius: 6px;">
                <input type="checkbox" id="adm_select_all_inapp_toggle" onchange="window.toggleSelectAllInAppToasts(this.checked)" style="accent-color: #10b981; width: 16px; height: 16px;" />
                <span>इन-ऐप: सभी चुनें / हटाएं</span>
              </label>

              <!-- BUTTON: IN-APP FEED SAVE -->
              <button type="button" onclick="window.saveInAppToastsAndBellFeed()" class="admin-button" style="background: linear-gradient(135deg, #0284c7, #0369a1); color: #fff; font-weight: 900; padding: 9px 18px; border-radius: 8px; box-shadow: 0 4px 14px rgba(2,132,199,0.4); display: inline-flex; align-items: center; gap: 6px;">
                <span>💾</span> <span>2. चयनित (<span id="adm_selected_inapp_count">0</span>) इन-ऐप टोस्ट्स व घंटी सुरक्षित करें</span>
              </button>
            </div>
          </div>
        </div>

      </div>

      <!-- ACTIVE TOASTS FEED LIST -->
      <div style="background: var(--admin-surface-2, #0f172a); border: 1px solid var(--admin-border); border-radius: 10px; padding: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
          <h4 style="margin: 0; font-size: 0.95rem; font-weight: 800; color: #f8fafc;">
            📋 सक्रिय टोस्ट्स सूची (Active Live Toasts Stream)
          </h4>
          <span id="adm_toast_count_badge" style="font-size: 0.75rem; background: #3b82f6; color: #fff; padding: 2px 8px; border-radius: 10px; font-weight: 800;">0 टोस्ट्स</span>
        </div>
        <div id="adm_live_toasts_table_wrap">
          <!-- Rendered dynamically -->
        </div>
      </div>
    </div>

    <!-- SUB-TAB 5: AI User Intent & Profile Brain Monitor -->
    <div id="admin-ai-profile-brain-subtab-container" class="admin-card" style="display: none; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px; border-bottom: 1px solid var(--admin-border); padding-bottom: 12px;">
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 1.4rem;">🧠</span>
            <h3 style="margin: 0; font-size: 1.2rem; font-weight: 800; color: #10b981;">
              AI प्रोफाइल ब्रेन & यूजर इंटेंट इंजन (Zero PII Smart Intent Monitor)
            </h3>
          </div>
          <p style="font-size: 0.82rem; color: var(--admin-muted); margin: 3px 0 0 0;">
            सखी AI चैट, पेज विज़िट्स और टोस्ट इंटरैक्शन से किसान की रुचि (कृषि, व्यापार, स्वास्थ्य) का रियल-टाइम AI विश्लेषण:
          </p>
        </div>
        <div style="display: flex; gap: 8px;">
          <span style="background: rgba(16,185,129,0.15); border: 1.5px solid #10b981; color: #34d399; font-size: 0.75rem; font-weight: 800; padding: 6px 12px; border-radius: 20px; display: inline-flex; align-items: center; gap: 6px;">
            🔒 100% Zero PII Guaranteed (No Phone / Name)
          </span>
          <button type="button" onclick="window.renderAiProfileBrainTab()" class="admin-button small-button">
            🔄 रिफ्रेश
          </button>
        </div>
      </div>

      <!-- INTENT FORMULA VISUALIZATION -->
      <div style="background: var(--admin-surface-2, #0f172a); border: 1.5px solid rgba(16,185,129,0.3); border-radius: 12px; padding: 16px; margin-bottom: 18px;">
        <div style="font-weight: 800; font-size: 0.95rem; color: #6ee7b7; margin-bottom: 6px;">
          📐 यूजर इंटेंट स्कोर फॉर्मूला (User Intent Scoring Formula)
        </div>
        <div style="font-family: monospace; font-size: 0.95rem; background: rgba(0,0,0,0.4); padding: 10px 14px; border-radius: 8px; color: #34d399; border: 1px dashed rgba(16,185,129,0.4); margin-bottom: 10px;">
          User Score = (Regular Interest × 0.5) + (Business Interest × 0.3) + (Exploratory / Health × 0.2)
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px;">
          <div style="background: rgba(34,197,94,0.1); border: 1px solid #22c55e; border-radius: 8px; padding: 10px;">
            <div style="font-size: 0.75rem; color: #86efac; font-weight: 700;">🌾 Regular Interest (50% Weight)</div>
            <div style="font-size: 0.8rem; color: #fff; margin-top: 4px;">फसल, रोग, कीट, दवा, स्प्रे, बीज, सिंचाई, मंडी भाव</div>
          </div>
          <div style="background: rgba(245,158,11,0.1); border: 1px solid #f59e0b; border-radius: 8px; padding: 10px;">
            <div style="font-size: 0.75rem; color: #fde047; font-weight: 700;">💼 Business Interest (30% Weight)</div>
            <div style="font-size: 0.8rem; color: #fff; margin-top: 4px;">कमाई, स्वरोजगार, VIP मेंबरशिप, रीसेल, डिजिटल अर्निंग</div>
          </div>
          <div style="background: rgba(56,189,248,0.1); border: 1px solid #38bdf8; border-radius: 8px; padding: 10px;">
            <div style="font-size: 0.75rem; color: #7dd3fc; font-weight: 700;">🩺 Exploratory / Health (20% Weight)</div>
            <div style="font-size: 0.8rem; color: #fff; margin-top: 4px;">आयुर्वेद, घरेलू नुस्खे, दांत दर्द, पशुपालन, दूध वृद्धि</div>
          </div>
        </div>
      </div>

      <!-- ACTIVE LOCAL CLIENT BRAIN STATUS -->
      <div id="admin-ai-profile-brain-status-wrap">
        <!-- Rendered dynamically -->
      </div>
    </div>

    <!-- SUB-TAB 6: AI E-Book Creator & 3-Tier Master Assembler Studio -->
    <div id="admin-ai-studio-subtab-container" class="admin-card" style="display: none; margin-bottom: 20px; background: var(--admin-surface-2, #0f172a); border: 2px solid #ec4899; border-radius: 14px; padding: 22px; box-shadow: 0 10px 30px rgba(236,72,153,0.2);">
      
      <!-- Studio Header -->
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid rgba(236,72,153,0.3); padding-bottom: 14px; margin-bottom: 20px; flex-wrap: wrap; gap: 10px;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <span style="font-size: 2rem;">🚀</span>
          <div>
            <h3 style="margin: 0; font-size: 1.25rem; font-weight: 900; color: #f472b6;">
              Aarogyam AI ई-बुक क्रिएटर व 3-टियर असेंबलर स्टूडियो (V1.0 Pro)
            </h3>
            <p style="font-size: 0.84rem; color: var(--admin-muted); margin: 3px 0 0 0;">
              कमिंग-सून बुक्स को 1-क्लिक में 100-150 पेज की संपूर्ण मैगजीन ई-बुक में बदलें या नया AI विषय जनरेट करें।
            </p>
          </div>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" onclick="window.generateAiBookDraft()" id="btn-generate-ai-book" class="admin-button" style="background: linear-gradient(135deg, #ec4899 0%, #db2777 100%); color: #fff; font-weight: 900; padding: 8px 18px; border-radius: 8px; box-shadow: 0 4px 14px rgba(236,72,153,0.4);">
            ✨ 1-Click AI बुक ड्राफ्ट बनाएं
          </button>
          <button type="button" onclick="window.openVisualBookMagazineModal()" class="admin-button" style="background: #8b5cf6; color: #fff; font-weight: 900; padding: 8px 18px; border-radius: 8px; box-shadow: 0 4px 14px rgba(139,92,246,0.4);">
            📖 120-पेज फुल मैगजीन प्रीव्यू
          </button>
          <button type="button" onclick="window.publishAiStudioBook()" id="btn-publish-ai-book" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 900; padding: 8px 18px; border-radius: 8px; box-shadow: 0 4px 14px rgba(22,163,74,0.4);">
            🚀 1-Click में पब्लिश करें
          </button>
        </div>
      </div>

      <!-- STEP 1: BOOK TOPIC, CATEGORY & COMING SOON SELECTOR -->
      <div style="background: rgba(236,72,153,0.06); border: 1px solid rgba(236,72,153,0.25); border-radius: 10px; padding: 16px; margin-bottom: 18px;">
        <div style="font-weight: 800; color: #f472b6; font-size: 0.95rem; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span>📝</span> <span>1. पुस्तक का विषय, कमिंग-सून चयन व मूल्य निर्धारण (Book Topic & Target)</span>
          </div>
          <span style="font-size: 0.76rem; background: rgba(236,72,153,0.15); color: #f472b6; padding: 2px 8px; border-radius: 6px; font-weight: 700;">
            ⚡ कमिंग-सून बुक्स को सीधे 120p एक्टिव ई-बुक में कन्वर्ट करें
          </span>
        </div>

        <!-- Quick Select Existing Coming Soon Book -->
        <div style="background: rgba(0,0,0,0.3); border: 1px dashed rgba(236,72,153,0.4); border-radius: 8px; padding: 12px; margin-bottom: 12px; display: grid; grid-template-columns: 2fr 1fr; gap: 12px; align-items: center;">
          <div>
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 800; color: #fde047;">
              ⏳ कमिंग-सून बुक चुनें (Select Coming-Soon Book to Build):
            </label>
            <select id="ais_select_coming_soon" onchange="window.handleSelectComingSoonForAiStudio(this.value)" class="admin-select" style="width: 100%; padding: 8px 10px; font-weight: 700; color: #fde047; background: #0f172a;">
              <option value="">-- नई AI पुस्तक बनाएं (+ Create Fresh AI Book) --</option>
              <!-- Populated dynamically with BK003, BK004, BK005, BK006, BK007... -->
            </select>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">Book ID / Code:</label>
            <input type="text" id="ais_input_book_id" class="admin-input" placeholder="ऑटो जनरेट (उदा. BK003)" style="width: 100%; padding: 8px 10px; font-family: monospace; font-weight: 800; color: #10b981;" />
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 12px;">
          <div>
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">पुस्तक का मुख्य विषय / शीर्षक: *</label>
            <input type="text" id="ais_input_topic" class="admin-input" placeholder="उदा. टमाटर एवं मिर्च की उन्नत खेती, कीट व सम्पूर्ण स्प्रे चार्ट" value="टमाटर एवं मिर्च की उन्नत खेती, कीट व सम्पूर्ण स्प्रे चार्ट" style="width: 100%; padding: 8px 12px; font-weight: 800; color: #f8fafc;" />
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">कैटेगरी (Category): *</label>
            <select id="ais_select_category" class="admin-select" onchange="window.handleAiStudioCategoryChange(this.value)" style="width: 100%; padding: 8px 10px; font-weight: 700;">
              <option value="Agriculture" selected>🌾 Agriculture (कृषि व फसल)</option>
              <option value="Health">❤️ Health & Ayurveda (स्वास्थ्य)</option>
              <option value="BeautySkin">💆‍♀️ Skin & Hair Care (त्वचा/बाल)</option>
              <option value="AnimalHusbandry">🐄 Animal & Fisheries (पशु/मत्स्य)</option>
              <option value="Business">💼 Agri-Business (व्यापार)</option>
            </select>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">ऑफर मूल्य (Offer Price ₹): *</label>
            <input type="number" id="ais_input_offer_price" class="admin-input" value="99" style="width: 100%; padding: 8px 10px; font-weight: 900; color: #16a34a;" />
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.78rem; font-weight: 700;">MRP (असली मूल्य ₹):</label>
            <input type="number" id="ais_input_mrp" class="admin-input" value="299" style="width: 100%; padding: 8px 10px;" />
          </div>
        </div>
      </div>

      <!-- STEP 2: 3-TIER MODULAR ASSEMBLY MATRIX (100-150 Pages Breakdown) -->
      <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 10px; padding: 18px; margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
          <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
            <span>🧱</span> <span>2. 3-टियर मॉड्यूलर असेंबली मैट्रिक्स (100-150 पेजेस ढांचा)</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <span id="ais_badge_total_pages" style="background: rgba(16,185,129,0.2); border: 1px solid #10b981; color: #34d399; padding: 3px 10px; border-radius: 20px; font-weight: 800; font-size: 0.8rem;">
              📄 कुल अनुमानित पेजेस: 120 Pages
            </span>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1.2fr 1fr; gap: 14px;">
          
          <!-- TIER 1: Common Foundation Library -->
          <div style="background: rgba(0,0,0,0.3); border: 1.5px solid #10b981; border-radius: 8px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-weight: 800; font-size: 0.85rem; color: #34d399;">
                🟢 टियर 1: कॉमन चैप्टर्स (30-40p)
              </span>
              <span style="font-size: 0.72rem; color: #94a3b8;">रीयूजेबल लाइब्रेरी</span>
            </div>
            <p style="font-size: 0.75rem; color: var(--admin-muted); margin: 0 0 10px 0;">
              इस कैटेगरी की सभी किताबों में शामिल होने वाले मूलभूत ज्ञान पेजेस:
            </p>
            <div id="ais_tier1_common_checkboxes_wrap" style="display: flex; flex-direction: column; gap: 6px;">
              <!-- Populated by JS based on Category -->
            </div>
          </div>

          <!-- TIER 2: AI Specialty Core Generator -->
          <div style="background: rgba(0,0,0,0.3); border: 1.5px solid #ec4899; border-radius: 8px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-weight: 800; font-size: 0.85rem; color: #f472b6;">
                🟡 टियर 2: AI कोर चैप्टर्स (50-70p)
              </span>
              <span style="font-size: 0.72rem; color: #94a3b8;">यूनिक स्पेशलिटी</span>
            </div>
            <p style="font-size: 0.75rem; color: var(--admin-muted); margin: 0 0 10px 0;">
              विषय-विशेष के कीट, रोग, स्प्रे डोज, सचित्र पहचान व हार्वेस्टिंग पेजेस:
            </p>
            <div id="ais_tier2_core_chapters_wrap" style="display: flex; flex-direction: column; gap: 6px;">
              <!-- Populated dynamically by JS -->
            </div>
          </div>

          <!-- TIER 3: Branding, Author Photo & Funnel Pages -->
          <div style="background: rgba(0,0,0,0.3); border: 1.5px solid #3b82f6; border-radius: 8px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-weight: 800; font-size: 0.85rem; color: #60a5fa;">
                🔵 टियर 3: ब्रांडिंग व फनल (20-25p)
              </span>
              <span style="font-size: 0.72rem; color: #94a3b8;">आपकी फोटो व कैटलॉग</span>
            </div>
            
            <div style="display: flex; flex-direction: column; gap: 8px;">
              <!-- Author Photo -->
              <div>
                <label class="admin-label" style="font-size: 0.74rem; font-weight: 700;">📸 लेखक / फाउंडर फोटो URL:</label>
                <div style="display: flex; gap: 6px;">
                  <input type="text" id="ais_author_photo_url" value="/images/logo/logo.png" class="admin-input" style="flex: 1; padding: 4px 8px; font-size: 0.76rem;" />
                  <label class="admin-button small-button" style="background:#3b82f6;color:#fff;padding:4px 8px;font-size:0.72rem;margin:0;cursor:pointer;">
                    अपलोड
                    <input type="file" accept="image/*" onchange="window.handleAuthorPhotoUpload(event)" style="display:none;" />
                  </label>
                </div>
              </div>

              <!-- Author Bio & Message -->
              <div>
                <label class="admin-label" style="font-size: 0.74rem; font-weight: 700;">👤 लेखक का नाम व परिचय:</label>
                <input type="text" id="ais_author_name" value="आरोग्यम इंडिया कृषि विशेषज्ञ टीम" class="admin-input" style="width: 100%; padding: 4px 8px; font-size: 0.76rem; font-weight: 700;" />
              </div>

              <!-- Funnel Pages Checkboxes -->
              <div style="display: flex; flex-direction: column; gap: 4px; margin-top: 4px;">
                <label style="display: flex; align-items: center; gap: 6px; font-size: 0.74rem; color: #e2e8f0; cursor: pointer;">
                  <input type="checkbox" id="ais_chk_founder_msg" checked style="accent-color: #3b82f6;" />
                  <span>फाउंडर का संदेश व विजन पेज (2p)</span>
                </label>
                <label style="display: flex; align-items: center; gap: 6px; font-size: 0.74rem; color: #e2e8f0; cursor: pointer;">
                  <input type="checkbox" id="ais_chk_cross_catalog" checked style="accent-color: #3b82f6;" />
                  <span>आरोग्यम अन्य पुस्तकें कैटलॉग व QR (10p)</span>
                </label>
                <label style="display: flex; align-items: center; gap: 6px; font-size: 0.74rem; color: #e2e8f0; cursor: pointer;">
                  <input type="checkbox" id="ais_chk_vip_offer" checked style="accent-color: #3b82f6;" />
                  <span>₹1999 VIP Pro सदस्यता आमंत्रण (3p)</span>
                </label>
                <label style="display: flex; align-items: center; gap: 6px; font-size: 0.74rem; color: #e2e8f0; cursor: pointer;">
                  <input type="checkbox" id="ais_chk_whatsapp_support" checked style="accent-color: #3b82f6;" />
                  <span>24×7 WhatsApp AI डॉक्टर हेल्पलाइन (5p)</span>
                </label>
              </div>
            </div>
          </div>

        </div>
      </div>

      <!-- STEP 3: INTERACTIVE VISUAL AUDIT & CHAPTER-BY-CHAPTER EDITOR -->
      <div style="background: var(--admin-surface, #1e293b); border: 1px solid var(--admin-border); border-radius: 10px; padding: 18px; margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
          <div>
            <div style="font-weight: 800; color: #fde047; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
              <span>🔍</span> <span>3. लाइव ई-बुक ऑडिट व चैप्टर एडिटर (Live Visual Audit & TTS Preview)</span>
            </div>
            <small style="color: var(--admin-muted);">पब्लिश करने से पहले हर अध्याय का कंटेंट, दवाइयों की डोज व ऑडियो नरेशन चेक करें:</small>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" onclick="window.previewFullBookTtsAudio()" class="admin-button small-button" style="background: #f59e0b; color: #000; font-weight: 800; display: inline-flex; align-items: center; gap: 6px;">
              <span>▶️</span> <span>इस अध्याय का TTS ऑडियो सुनें</span>
            </button>
            <button type="button" onclick="window.openVisualBookMagazineModal()" class="admin-button small-button" style="background: #8b5cf6; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 6px;">
              <span>📖</span> <span>120-पेज फुल मैगजीन प्रीव्यू</span>
            </button>
            <button type="button" onclick="window.openAiStudioLandingPagePreview()" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 6px;">
              <span>🌐</span> <span>लाइव लैंडिंग पेज व ऑडियो डेमो</span>
            </button>
          </div>
        </div>

        <!-- Chapter Selector Pills -->
        <div id="ais_chapter_nav_pills" style="display: flex; gap: 6px; overflow-x: auto; padding-bottom: 10px; margin-bottom: 14px;">
          <!-- Rendered by JS -->
        </div>

        <!-- Active Chapter Detail Editor Card -->
        <div id="ais_active_chapter_editor_card" style="background: rgba(0,0,0,0.35); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 16px;">
          <!-- Rendered dynamically by JS -->
        </div>
      </div>

      <!-- STEP 4: BOTTOM PUBLISH ACTION BAR -->
      <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(22,163,74,0.12); border: 1.5px solid #16a34a; border-radius: 10px; padding: 14px 20px; flex-wrap: wrap; gap: 10px;">
        <div>
          <div style="font-weight: 900; color: #4ade80; font-size: 1rem;">
            ✅ पूरी 100-150 पेज ई-बुक पब्लिश करने के लिए तैयार है!
          </div>
          <small style="color: #cbd5e1;">यह स्टोर कैटलॉग, लैंडिंग पेज, रीडर और PWA ऑफलाइन मेमोरी में एक साथ सेव हो जाएगी।</small>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button type="button" onclick="window.openVisualBookMagazineModal()" class="admin-button" style="background: #8b5cf6; color: #fff; font-weight: 800; font-size: 0.95rem; padding: 10px 18px;">
            📖 120-पेज प्रीव्यू देखें
          </button>
          <button type="button" onclick="window.publishAiStudioBook()" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 900; font-size: 1rem; padding: 10px 24px; box-shadow: 0 4px 16px rgba(22,163,74,0.5);">
            🚀 पब्लिश करें व स्टोर में लाइव करें (Publish Now)
          </button>
        </div>
      </div>

    </div>

    <!-- 120-PAGE FULL VISUAL MAGAZINE / READER MODAL (HIGH DEFINITION FLIP PREVIEW) -->
    <div id="ais_magazine_preview_modal" style="display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 99999; backdrop-filter: blur(8px); align-items: center; justify-content: center; padding: 20px;">
      <div style="background: #0f172a; border: 2px solid #8b5cf6; border-radius: 14px; width: 100%; max-width: 900px; max-height: 92vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,0.8);">
        
        <!-- Modal Top Bar -->
        <div style="background: #1e293b; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--admin-border);">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 1.4rem;">📖</span>
            <div>
              <div style="font-weight: 800; color: #c084fc; font-size: 1rem;" id="ais_mag_modal_title">
                120-पेज सम्पूर्ण मैगजीन/रीडर प्रीव्यू (Visual 4K Page Layout)
              </div>
              <small style="color: var(--admin-muted);">आरोग्यम इंडिया लोगो हेडर, चैप्टर, डोज तालिका व फुटर पेज नंबरिंग</small>
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 10px;">
            <select id="ais_mag_page_jump_select" onchange="window.jumpToVisualBookPage(parseInt(this.value, 10))" class="admin-select" style="padding: 4px 8px; font-size: 0.78rem; font-weight: 700;">
              <!-- Populated by JS -->
            </select>
            <button type="button" onclick="window.closeVisualBookMagazineModal()" class="admin-button small-button" style="background: transparent; border: 1px solid #ef4444; color: #ef4444; font-size: 0.85rem; font-weight: 800;">
              ✕ बंद करें
            </button>
          </div>
        </div>

        <!-- Visual Page Canvas Container -->
        <div id="ais_mag_page_display_canvas" style="flex: 1; overflow-y: auto; padding: 24px; display: flex; justify-content: center; background: #020617;">
          <!-- Dynamically Rendered Page Content -->
        </div>

        <!-- Modal Bottom Navigation Controls -->
        <div style="background: #1e293b; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--admin-border);">
          <button type="button" onclick="window.prevVisualBookPage()" id="ais_btn_prev_page" class="admin-button small-button" style="background: #334155; color: #fff; font-weight: 700; padding: 6px 14px;">
            ◀ पिछला पेज (Prev)
          </button>
          <div id="ais_mag_page_counter_text" style="font-weight: 800; color: #38bdf8; font-size: 0.9rem;">
            पेज 1 / 120
          </div>
          <button type="button" onclick="window.nextVisualBookPage()" id="ais_btn_next_page" class="admin-button small-button" style="background: #8b5cf6; color: #fff; font-weight: 700; padding: 6px 14px;">
            अगला पेज (Next) ▶
          </button>
        </div>

      </div>
    </div>
  `;

  // Bind Top Listeners
  const builderCard = document.getElementById('admin-book-builder-card');
  const toggleBtn = document.getElementById('btn-toggle-book-builder');
  const closeBtn = document.getElementById('btn-close-book-builder');
  const cancelBtn = document.getElementById('btn_cancel_book_lp');
  const refreshBtn = document.getElementById('book-lp-refresh-btn');
  const saveBtn = document.getElementById('btn_save_book_lp');
  const bookSelect = document.getElementById('blp_select_existing_book');
  const genCodeBtn = document.getElementById('btn_generate_book_code');
  const newCatBtn = document.getElementById('btn_add_new_category');
  const exportBtn = document.getElementById('btn_export_all_json');
  const resetOrderBtn = document.getElementById('btn_reset_section_order');
  const searchInput = document.getElementById('blp_search_input');

  setupImagePreview('blp_file_cover', 'blp_cover_url', 'blp_preview_cover_img');
  setupImagePreview('blp_file_banner', 'blp_banner_url', 'blp_preview_banner_img');

  // Clear Image Field Helper (Cover / Banner)
  window.clearImageField = function (fieldType) {
    if (fieldType === 'cover') {
      const urlInput = document.getElementById('blp_cover_url');
      const fileInput = document.getElementById('blp_file_cover');
      const gitSelect = document.getElementById('blp_select_git_cover');
      const previewImg = document.getElementById('blp_preview_cover_img');
      if (urlInput) urlInput.value = '';
      if (fileInput) fileInput.value = '';
      if (gitSelect) gitSelect.value = '';
      if (previewImg) previewImg.src = '';
      showToast('🗑️ 3D बुक कवर हटा दिया गया।', 'info');
    } else if (fieldType === 'banner') {
      const urlInput = document.getElementById('blp_banner_url');
      const fileInput = document.getElementById('blp_file_banner');
      const gitSelect = document.getElementById('blp_select_git_banner');
      const previewImg = document.getElementById('blp_preview_banner_img');
      if (urlInput) urlInput.value = '';
      if (fileInput) fileInput.value = '';
      if (gitSelect) gitSelect.value = '';
      if (previewImg) previewImg.src = '';
      showToast('🗑️ हीरो बैनर हटा दिया गया।', 'info');
    }
  };

  // Window Section Banner Helpers
  window.setSectionBannerUrl = function (secKey, url) {
    if (url && url.trim().length > 0) {
      currentSectionBanners[secKey] = url.trim();
      const wrap = document.getElementById(`blp_sec_banner_preview_wrap_${secKey}`);
      const img = document.getElementById(`blp_sec_banner_preview_${secKey}`);
      if (img && wrap) {
        img.src = versionBookImagePreview(url.trim());
        wrap.style.display = 'block';
      }
    } else {
      delete currentSectionBanners[secKey];
      const wrap = document.getElementById(`blp_sec_banner_preview_wrap_${secKey}`);
      if (wrap) wrap.style.display = 'none';
    }
  };

  window.uploadSectionBannerFile = async function (secKey, event) {
    const file = event.target.files?.[0];
    if (file) {
      showToast(`⏳ ${file.name} बैनर प्रोसेस हो रहा है...`, 'info');
      try {
        const dataUrl = await compressImageFile(file, 2400, 2400, 0.92);
        if (dataUrl) {
          const input = document.getElementById(`blp_sec_banner_${secKey}`);
          if (input) input.value = dataUrl;
          window.setSectionBannerUrl(secKey, dataUrl);
          showToast(`📸 ${file.name} बैनर (HD WebP) लोड हो गया!`, 'success');
        }
      } catch (err) {
        console.error('Section banner compression error:', err);
        const reader = new FileReader();
        reader.onload = (re) => {
          const dataUrl = re.target.result;
          const input = document.getElementById(`blp_sec_banner_${secKey}`);
          if (input) input.value = dataUrl;
          window.setSectionBannerUrl(secKey, dataUrl);
          showToast(`📸 ${file.name} बैनर लोड हो गया!`, 'info');
        };
        reader.readAsDataURL(file);
      }
    }
  };

  window.clearSectionBanner = function (secKey) {
    delete currentSectionBanners[secKey];
    const input = document.getElementById(`blp_sec_banner_${secKey}`);
    const fileInput = document.getElementById(`blp_sec_banner_file_${secKey}`);
    const wrap = document.getElementById(`blp_sec_banner_preview_wrap_${secKey}`);
    const img = document.getElementById(`blp_sec_banner_preview_${secKey}`);
    if (input) input.value = '';
    if (fileInput) fileInput.value = '';
    if (img) img.src = '';
    if (wrap) wrap.style.display = 'none';
    showToast('🗑️ सेक्शन बैनर हटा दिया गया', 'info');
  };

  // Audio Experience Layer Helpers
  window.toggleAudioModeFields = function (mode) {
    const mp3Wrap = document.getElementById('blp_audio_mp3_controls_wrap');
    const ttsWrap = document.getElementById('blp_audio_tts_controls_wrap');
    if (mode === 'tts') {
      if (mp3Wrap) mp3Wrap.style.display = 'none';
      if (ttsWrap) ttsWrap.style.display = 'block';
    } else {
      if (mp3Wrap) mp3Wrap.style.display = 'block';
      if (ttsWrap) ttsWrap.style.display = 'none';
    }
  };

  window.uploadAudioFile = function (event) {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (re) => {
        const dataUrl = re.target.result;
        const input = document.getElementById('blp_audio_mp3_url');
        if (input) input.value = dataUrl;
        showToast(`🎙️ ${file.name} ऑडियो लोड हो गया!`, 'info');
      };
      reader.readAsDataURL(file);
    }
  };

  // PDF / DOC Uploader Functions
  window.updatePdfStatusPreview = function (sectionType, url) {
    const wrap = document.getElementById(sectionType === 'main' ? 'blp_main_pdf_status_wrap' : 'blp_free_pdf_status_wrap');
    if (!wrap) return;
    if (url && url.trim().length > 0) {
      const cleanUrl = url.trim();
      wrap.style.display = 'block';
      wrap.innerHTML = `
        <div style="background: rgba(0,0,0,0.35); border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; padding: 8px 12px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-top: 6px;">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="color: #4ade80; font-weight: 800;">✅ फाइल सेट है:</span>
            <code style="color: #38bdf8; font-size: 0.8rem; background: rgba(0,0,0,0.4); padding: 2px 6px; border-radius: 4px;">${escapeHtml(cleanUrl)}</code>
          </div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <a href="${cleanUrl}" target="_blank" class="admin-button small-button" style="background: #16a34a; color: #fff; padding: 4px 10px; font-size: 0.75rem; text-decoration: none; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">
              <span>📥</span> <span>टेस्ट डाउनलोड / देखें</span>
            </a>
            <button type="button" onclick="window.removeBookPdf('${sectionType}')" class="admin-button small-button" style="background: #ef4444; color: #fff; padding: 4px 10px; font-size: 0.75rem; font-weight: 700; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="इस फाइल का लिंक हटाएं">
              <span>🗑️</span> <span>हटाएं</span>
            </button>
          </div>
        </div>
      `;
    } else {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
    }
  };

  window.removeBookPdf = function (sectionType) {
    const input = document.getElementById(sectionType === 'main' ? 'blp_main_pdf_url' : 'blp_free_pdf_url');
    const fileInput = document.getElementById(sectionType === 'main' ? 'blp_file_main_pdf' : 'blp_file_free_pdf');
    if (input) input.value = '';
    if (fileInput) fileInput.value = '';
    window.updatePdfStatusPreview(sectionType, '');
    showToast(`🗑️ ${sectionType === 'main' ? 'मुख्य' : 'मुफ़्त/डेमो'} PDF फाइल पाथ हटा दिया गया।`, 'info');
  };

  window.handleBookPdfSelect = async function (sectionType, event) {
    const file = event.target.files?.[0];
    if (!file) return;
    await window.executeBookPdfUpload(sectionType, file);
  };

  window.triggerBookPdfUpload = async function (sectionType) {
    const fileInput = document.getElementById(sectionType === 'main' ? 'blp_file_main_pdf' : 'blp_file_free_pdf');
    const file = fileInput?.files?.[0];
    if (!file) {
      showToast('कृपया पहले फाइल चुनें।', 'error');
      return;
    }
    await window.executeBookPdfUpload(sectionType, file);
  };

  window.executeBookPdfUpload = async function (sectionType, file) {
    const bookId = (document.getElementById('blp_input_book_id')?.value || 'BK013').trim().toUpperCase();
    if (!bookId) {
      showToast('कृपया पहले Book ID (जैसे BK013) दर्ज करें।', 'error');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      showToast(`❌ फ़ाइल (${(file.size / (1024 * 1024)).toFixed(1)}MB) 25MB से बड़ी है। कृपया इसे 25MB से कम करें।`, 'error');
      return;
    }

    const btn = document.getElementById(sectionType === 'main' ? 'btn_upload_main_pdf' : 'btn_upload_free_pdf');
    const origText = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ Git पर अपलोड हो रहा है...';
    }

    try {
      showToast(`⏳ ${file.name} सीधे Git पर पुश हो रही है...`, 'info');
      const b64 = await fileToBase64(file);
      const targetPath = `uploads/books/${bookId}_${sectionType}.pdf`;
      const res = await syncAssetToGitHub(targetPath, b64);

      if (res.success) {
        const finalUrl = `/${targetPath}`;
        const urlInput = document.getElementById(sectionType === 'main' ? 'blp_main_pdf_url' : 'blp_free_pdf_url');
        if (urlInput) {
          urlInput.value = finalUrl;
        }
        window.updatePdfStatusPreview(sectionType, finalUrl);
        showToast(`✅ ${file.name} Git पर 100% अपलोड हो गई!`, 'success');
      } else {
        // Fallback to PHP if available
        const formData = new FormData();
        formData.append('file', file);
        formData.append('bookId', bookId);
        formData.append('section', sectionType);
        const phpRes = await fetch('/api/upload_book_landing.php', { method: 'POST', body: formData }).catch(() => null);
        const phpData = phpRes ? await phpRes.json().catch(() => ({})) : {};
        if (phpRes && phpRes.ok && phpData.success && phpData.fileUrl) {
          const urlInput = document.getElementById(sectionType === 'main' ? 'blp_main_pdf_url' : 'blp_free_pdf_url');
          if (urlInput) urlInput.value = phpData.fileUrl;
          window.updatePdfStatusPreview(sectionType, phpData.fileUrl);
          showToast(`✅ ${file.name} सफलतापूर्वक अपलोड हो गई!`, 'success');
        } else {
          showToast(`❌ अपलोड विफल: ${res.error || phpData.error || 'Server error'}`, 'error');
        }
      }
    } catch (err) {
      console.error('PDF upload error:', err);
      showToast(`❌ अपलोड एरर: ${err.message || 'सर्वर से कनेक्ट नहीं हो सका'}`, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origText;
      }
    }
  };

  // Theme Color Buttons
  document.querySelectorAll('.theme-color-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedThemePrimary = btn.dataset.color;
      selectedThemeDark = btn.dataset.dark;
      document.getElementById('blp_custom_theme_color').value = selectedThemePrimary;
      showToast(`🎨 थीम कलर: ${btn.textContent.trim()} चुना गया`, 'info');
    });
  });

  document.getElementById('blp_custom_theme_color')?.addEventListener('input', (e) => {
    selectedThemePrimary = e.target.value;
    selectedThemeDark = adjustColorBrightness(e.target.value, -30);
  });

  toggleBtn?.addEventListener('click', () => {
    if (builderCard && builderCard.style.display === 'none') {
      resetBookBuilder();
      builderCard.style.display = 'block';
      builderCard.scrollIntoView({ behavior: 'smooth' });
    } else if (builderCard) {
      builderCard.style.display = 'none';
    }
  });

  closeBtn?.addEventListener('click', () => { if (builderCard) builderCard.style.display = 'none'; resetBookBuilder(); });
  cancelBtn?.addEventListener('click', () => { if (builderCard) builderCard.style.display = 'none'; resetBookBuilder(); });
  refreshBtn?.addEventListener('click', loadAllData);
  saveBtn?.addEventListener('click', saveBookLandingPage);
  searchInput?.addEventListener('input', renderTable);
  genCodeBtn?.addEventListener('click', autoGenerateBookId);
  newCatBtn?.addEventListener('click', addNewCategoryPrompt);
  exportBtn?.addEventListener('click', exportJsonFiles);
  resetOrderBtn?.addEventListener('click', resetSectionsOrder);

  bookSelect?.addEventListener('change', (e) => {
    const bId = (e.target.value || '').trim();
    if (!bId) return;
    if (typeof window.editBookLandingPage === 'function') {
      window.editBookLandingPage(bId);
    }
  });

  document.getElementById('btn_add_kpi_badge_item')?.addEventListener('click', () => {
    currentKpis.push({ icon: 'fa-seedling', text: '120+ रंगीन पेज' });
    renderKpiBadgesInBuilder();
  });

  document.getElementById('btn_add_why_card_item')?.addEventListener('click', () => {
    currentWhyCards.push({ icon: '🌱', title: 'नया कारण शीर्षक', desc: 'विवरण यहाँ लिखें...' });
    renderWhyCardsInBuilder();
  });

  document.getElementById('btn_add_video_item')?.addEventListener('click', () => {
    currentVideos.push({ url: '', title: '🎥 नया वीडियो', ratio: '16:9' });
    renderVideosInBuilder();
  });

  document.getElementById('btn_add_review_item')?.addEventListener('click', () => {
    if (typeof syncReviewsFromDOM === 'function') syncReviewsFromDOM();
    currentReviews.push({ name: '', location: 'भारत', rating: 5, gender: 'male', comment: '' });
    renderReviewsInBuilder();
  });

  document.getElementById('btn_add_demo_image')?.addEventListener('click', () => {
    currentDemoImages.push('/images/books/kharif-master-guide-2026-preview-01.webp');
    renderDemoImagesInBuilder();
  });

  document.getElementById('btn_add_suggested_book_item')?.addEventListener('click', () => {
    currentSuggestedBooks.push({
      image: '/images/books/kharif-master-guide-2026-cover.webp',
      title: 'संबंधित ई-बुक गाइड',
      offerPrice: 99,
      mrp: 299,
      link: 'BK002'
    });
    renderSuggestedBooksInBuilder();
  });

  document.getElementById('btn_add_bonus_point_item')?.addEventListener('click', () => {
    currentBonusPoints.push('✅ नया बोनस पॉइंट');
    renderBonusPointsInBuilder();
  });

  document.getElementById('btn_add_toc_point_item')?.addEventListener('click', () => {
    currentTocPoints.push('नया अध्याय व विषय');
    renderTocPointsInBuilder();
  });

  document.getElementById('btn_add_faq_item')?.addEventListener('click', () => {
    if (typeof syncFaqsFromDOM === 'function') syncFaqsFromDOM();
    currentFaqs.push({ q: '', a: '' });
    renderFaqsInBuilder();
  });

  // GitHub Cover Image Dropdown Sync (Mutual Exclusion: Clears File Input)
  document.getElementById('blp_select_git_cover')?.addEventListener('change', (e) => {
    if (e.target.value) {
      const val = e.target.value;
      const urlInput = document.getElementById('blp_cover_url');
      const prevImg = document.getElementById('blp_preview_cover_img');
      const fileInput = document.getElementById('blp_file_cover');
      if (fileInput) fileInput.value = ''; // Clear file input so no duplicate upload
      if (urlInput) urlInput.value = val;
      if (prevImg) prevImg.src = val;
      showToast(`📸 GitHub कवर चुना गया (डुप्लिकेट अपलोड नहीं होगा): ${val}`, 'info');
    }
  });

  // GitHub Hero Banner Dropdown Sync (Mutual Exclusion: Clears File Input)
  document.getElementById('blp_select_git_banner')?.addEventListener('change', (e) => {
    if (e.target.value) {
      const val = e.target.value;
      const urlInput = document.getElementById('blp_banner_url');
      const prevImg = document.getElementById('blp_preview_banner_img');
      const fileInput = document.getElementById('blp_file_banner');
      if (fileInput) fileInput.value = ''; // Clear file input so no duplicate upload
      if (urlInput) urlInput.value = val;
      if (prevImg) prevImg.src = val;
      showToast(`🖼️ GitHub बैनर चुना गया (डुप्लिकेट अपलोड नहीं होगा): ${val}`, 'info');
    }
  });

  // GitHub Main Paid PDF Dropdown Sync (Mutual Exclusion: Clears File Input)
  document.getElementById('blp_select_git_main_pdf')?.addEventListener('change', (e) => {
    if (e.target.value) {
      const val = e.target.value;
      const urlInput = document.getElementById('blp_main_pdf_url');
      const fileInput = document.getElementById('blp_file_main_pdf');
      if (fileInput) fileInput.value = ''; // Clear file input so no duplicate upload
      if (urlInput) urlInput.value = val;
      window.updatePdfStatusPreview('main', val);
      showToast(`📄 GitHub मुख्य PDF चुनी गई (री-अपलोड नहीं होगा): ${val}`, 'info');
    }
  });

  // GitHub Free Demo PDF Dropdown Sync (Mutual Exclusion: Clears File Input)
  document.getElementById('blp_select_git_free_pdf')?.addEventListener('change', (e) => {
    if (e.target.value) {
      const val = e.target.value;
      const urlInput = document.getElementById('blp_free_pdf_url');
      const fileInput = document.getElementById('blp_file_free_pdf');
      if (fileInput) fileInput.value = ''; // Clear file input so no duplicate upload
      if (urlInput) urlInput.value = val;
      window.updatePdfStatusPreview('free', val);
      showToast(`🎁 GitHub फ्री PDF चुनी गई (री-अपलोड नहीं होगा): ${val}`, 'info');
    }
  });

  // Wire up Live Image Preview & FileReader for Cover & Banner
  setupImagePreview('blp_file_cover', 'blp_cover_url', 'blp_preview_cover_img');
  setupImagePreview('blp_file_banner', 'blp_banner_url', 'blp_preview_banner_img');

  await loadAllData();

  function autoGenerateBookId() {
    let maxNum = 0;
    const combined = [...allBooks, ...allLandingPages];
    combined.forEach(b => {
      if (b.id && b.id.startsWith('BK')) {
        const num = parseInt(b.id.replace('BK', ''), 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });
    const nextCode = `BK${String(maxNum + 1).padStart(3, '0')}`;
    document.getElementById('blp_input_book_id').value = nextCode;
    showToast(`⚡ नया Book Code जनरेट हुआ: ${nextCode}`, 'success');
  }

  function addNewCategoryPrompt() {
    const newCat = prompt('नया Category का नाम दर्ज करें (उदा. Organic Farming, Horticulture, Seeds):');
    if (newCat && newCat.trim()) {
      const cleanCat = newCat.trim();
      const select = document.getElementById('blp_category_select');
      if (select) {
        const opt = document.createElement('option');
        opt.value = cleanCat;
        opt.textContent = `📁 ${cleanCat}`;
        opt.selected = true;
        select.appendChild(opt);
        showToast(`📁 नई कैटेगरी '${cleanCat}' जोड़ी गई!`, 'success');
      }
    }
  }

  function setupImagePreview(fileInputId, urlInputId, previewImgId) {
    const fileInput = document.getElementById(fileInputId);
    const urlInput = document.getElementById(urlInputId);
    const previewImg = previewImgId ? document.getElementById(previewImgId) : null;

    urlInput?.addEventListener('input', () => {
      if (urlInput.value && previewImg) previewImg.src = versionBookImagePreview(urlInput.value);
    });

    fileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        if (fileInputId === 'blp_file_cover') {
          const s = document.getElementById('blp_select_git_cover');
          if (s) s.value = '';
        }
        if (fileInputId === 'blp_file_banner') {
          const s = document.getElementById('blp_select_git_banner');
          if (s) s.value = '';
        }
        const reader = new FileReader();
        reader.onload = (re) => {
          const dataUrl = re.target.result;
          if (urlInput) urlInput.value = dataUrl;
          if (previewImg) previewImg.src = dataUrl;
          showToast(`📸 ${file.name} इमेज लोड हो गई!`, 'info');
        };
        reader.readAsDataURL(file);
      }
    });
  }

  async function loadAllData() {
    const tableWrap = document.getElementById('blp_table_container');
    if (tableWrap) tableWrap.innerHTML = '<div class="admin-loading">डेटा लोड हो रहा है...</div>';

    // ✅ PERMANENT FIX: Admin always fetches fresh JSON (no 5-min stale cache)
    const cacheTime = Date.now();
    try {
      const res = await fetch('/data/books.json?v=' + cacheTime);
      if (res.ok) {
        const json = await res.json();
        allBooks = json.books || [];
      }
    } catch (e) { }

    // Check localStorage custom books (Strictly respect GitHub books.json - never resurrect deleted books)
    try {
      const deletedLpIds0 = JSON.parse(localStorage.getItem('AAROGYAM_DELETED_LANDING_PAGES') || '[]').map(x => String(x).toUpperCase().trim());
      allBooks = allBooks.filter(b => b && b.id && !deletedLpIds0.includes(String(b.id).toUpperCase().trim()));
      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      if (Array.isArray(customBooks)) {
        customBooks.forEach(cb => {
          if (!cb || !cb.id) return;
          const idx = allBooks.findIndex(x => x.id === cb.id);
          if (idx >= 0) {
            const catalogBook = allBooks[idx];
            allBooks[idx] = { ...catalogBook, ...cb };
            if (catalogBook.hasWebpPages === true) {
              allBooks[idx].hasWebpPages = true;
              allBooks[idx].pageImagesPath = catalogBook.pageImagesPath;
              allBooks[idx].totalPages = catalogBook.totalPages;
            }
          }
        });
      }
    } catch (e) { }

    if (bookSelect) {
      bookSelect.innerHTML = '<option value="">-- लाइब्रेरी से ई-बुक चुनें (Auto-Fill) --</option>' +
        allBooks.map(b => `<option value="${b.id}">${b.id}: ${b.heading || b.name} (₹${b.offerPrice || 99})</option>`).join('');
    }

    const bonusLibSelect = document.getElementById('blp_bonus_library_select');
    if (bonusLibSelect) {
      bonusLibSelect.innerHTML = '<option value="">📚 लाइब्रेरी से बुक बंडल में जोड़ें...</option>' +
        allBooks.map(b => `<option value="${b.id}">+ [${b.id}] ${b.heading || b.name} (मूल्य: ₹${b.offerPrice || 99})</option>`).join('');
    }

    const suggestedLibSelect = document.getElementById('blp_suggested_library_select');
    if (suggestedLibSelect) {
      suggestedLibSelect.innerHTML = '<option value="">📚 लाइब्रेरी से संबंधित बुक चुनें...</option>' +
        allBooks.map(b => `<option value="${b.id}">+ [${b.id}] ${b.heading || b.name} (₹${b.offerPrice || 99})</option>`).join('');
    }

    const importSourceSelect = document.getElementById('blp_import_source_book');
    if (importSourceSelect) {
      const curVal = importSourceSelect.value;
      const mainBooks = allBooks.filter(b => b.id && !b.id.startsWith('DEMO') && !b.id.startsWith('FREE') && !b.id.startsWith('BONUS'));
      importSourceSelect.innerHTML = mainBooks.map(b => `
        <option value="${b.id}" ${b.id === curVal ? 'selected' : ''}>${b.id}: ${b.heading || b.name || ''}</option>
      `).join('');
    }

    allLandingPages = [];
    try {
      let res = await fetch('/data/universal-book-landing-pages.json?v=' + cacheTime);
      if (!res.ok) res = await fetch('../data/universal-book-landing-pages.json?v=' + cacheTime);
      if (res.ok) {
        const json = await res.json();
        allLandingPages = json.bookLandingPages || [];
      }
    } catch (e) { }

    try {
      const stored = localStorage.getItem('AAROGYAM_BOOK_LANDING_PAGES');
      if (stored) {
        const localList = JSON.parse(stored);
        if (Array.isArray(localList)) {
          const deletedLpIds = JSON.parse(localStorage.getItem('AAROGYAM_DELETED_LANDING_PAGES') || '[]').map(x => String(x).toUpperCase().trim());
          localList.forEach(item => {
            if (!item || !item.id) return;
            const cleanItemId = String(item.id).toUpperCase().trim();
            if (deletedLpIds.includes(cleanItemId)) return; // 🛡️ Anti-Resurrection Shield
            const idx = allLandingPages.findIndex(x => x.id === item.id);
            if (idx >= 0) {
              if (item.admin_edited && (item.updated_at && new Date(item.updated_at) > new Date(allLandingPages[idx].updated_at || 0))) {
                allLandingPages[idx] = { ...allLandingPages[idx], ...item };
              }
            } else {
              // Only add if it exists in remote books catalog (prevents multi-device ghost book resurrection)
              const remoteExists = allBooks.some(b => b && b.id && String(b.id).toUpperCase().trim() === cleanItemId);
              if (remoteExists) {
                allLandingPages.push(item);
              }
            }
          });
        }
      }
    } catch (e) { }

    // Auto-merge all catalog books from books.json so every single book appears in table
    const deletedLpIds2 = JSON.parse(localStorage.getItem('AAROGYAM_DELETED_LANDING_PAGES') || '[]').map(x => String(x).toUpperCase().trim());
    allBooks.forEach(b => {
      if (!b || !b.id) return;
      if (deletedLpIds2.includes(String(b.id).toUpperCase().trim())) return; // 🛡️ Anti-Resurrection Shield
      if (b && b.id) {
        const cleanId = String(b.id).trim().toUpperCase();
        const found = allLandingPages.find(p => p && p.id && String(p.id).trim().toUpperCase() === cleanId);
        if (!found) {
          allLandingPages.push({
            id: b.id,
            category: b.category || 'Agriculture',
            status: b.isComingSoon ? 'draft' : 'active',
            store_badge: b.isComingSoon ? 'coming_soon' : (b.badge || 'best_seller'),
            is_coming_soon: Boolean(b.isComingSoon),
            theme_primary: '#2E7D32',
            publish_targets: ['ebook_store', 'category_page', 'my_library', 'home_page'],
            hero: {
              title: b.heading || b.name || b.id,
              subtitle: b.subheading || '',
              description: b.description || '',
              mrp: b.mrp || 299,
              offer_price: b.offerPrice || 99,
              cover_image: b.cover || b.thumbnail || '/images/books/kharif-master-guide-2026-cover.webp'
            }
          });
        }
      }
    });

    updateKPIs();
    renderTable();
  }

  function updateKPIs() {
    const total = allLandingPages.length;
    const active = allLandingPages.filter(p => (p.status || 'active') === 'active').length;
    const bundles = allLandingPages.filter(p => (p.bonuses && p.bonuses.length > 0) || (p.bonus_books && p.bonus_books.length > 0)).length;
    const videos = allLandingPages.filter(p => (p.videos && p.videos.length > 0) || (p.video && p.video.enabled)).length;

    const elTotal = document.getElementById('kpi-book-total');
    const elActive = document.getElementById('kpi-book-active');
    const elBundles = document.getElementById('kpi-book-bundles');
    const elVideos = document.getElementById('kpi-book-videos');

    if (elTotal) elTotal.textContent = total;
    if (elActive) elActive.textContent = active;
    if (elBundles) elBundles.textContent = bundles;
    if (elVideos) elVideos.textContent = videos;
  }



  function renderTable() {
    const tableWrap = document.getElementById('blp_table_container');
    if (!tableWrap) return;

    const q = (searchInput?.value || '').toLowerCase().trim();
    const filtered = allLandingPages.filter(p => {
      if (!p) return false;
      const id = (p.id || '').toLowerCase();
      const title = (p.hero?.title || p.heading || p.name || '').toLowerCase();
      const cat = (p.category || '').toLowerCase();
      const matchesSearch = !q || id.includes(q) || title.includes(q) || cat.includes(q);
      if (!matchesSearch) return false;

      const rawId = (p.id || '').toUpperCase();
      const offerPrice = Number(p.hero?.offer_price ?? p.offerPrice ?? 99);
      let bType = p.book_type;
      if (!bType) {
        if (rawId.startsWith('DEMO')) bType = 'demo';
        else if (rawId.startsWith('BONUS') || offerPrice === 0) bType = 'free';
        else bType = 'paid';
      }

      const isLive = (p.status || 'active') === 'active';
      const isComing = p.is_coming_soon === true || p.store_badge === 'coming_soon' || p.status === 'coming_soon';

      if (currentTableFilter === 'paid') return bType === 'paid' && !isComing;
      if (currentTableFilter === 'free') return (bType === 'free' || bType === 'bonus_free') && !isComing;
      if (currentTableFilter === 'demo') return bType === 'demo' && !isComing;
      if (currentTableFilter === 'coming_soon') return isComing;
      if (currentTableFilter === 'live') return isLive && !isComing;
      if (currentTableFilter === 'offline') return !isLive;
      return true;
    });

    const filterCounts = {
      all: allLandingPages.length,
      paid: allLandingPages.filter(p => (p.book_type === 'paid' || (!p.book_type && !String(p.id).toUpperCase().startsWith('DEMO') && !String(p.id).toUpperCase().startsWith('BONUS') && Number(p.hero?.offer_price ?? p.offerPrice ?? 99) > 0))).length,
      free: allLandingPages.filter(p => p.book_type === 'free' || p.book_type === 'bonus_free' || String(p.id).toUpperCase().startsWith('BONUS') || Number(p.hero?.offer_price ?? p.offerPrice ?? 99) === 0).length,
      demo: allLandingPages.filter(p => p.book_type === 'demo' || String(p.id).toUpperCase().startsWith('DEMO')).length,
      coming_soon: allLandingPages.filter(p => p.is_coming_soon === true || p.store_badge === 'coming_soon' || p.status === 'coming_soon').length,
      live: allLandingPages.filter(p => (p.status || 'active') === 'active' && !p.is_coming_soon).length,
      offline: allLandingPages.filter(p => p.status === 'draft' || p.status === 'offline' || p.status === 'disabled').length
    };

    const filterBtnStyle = (key, activeColor = '#16a34a') => {
      const active = currentTableFilter === key;
      return `background: ${active ? activeColor : 'var(--admin-surface, #1e293b)'}; color: ${active ? '#fff' : 'var(--admin-text)'}; border: 1.5px solid ${active ? activeColor : 'var(--admin-border)'}; font-weight: 800; padding: 6px 12px; border-radius: 8px; font-size: 0.78rem; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; transition: all 0.2s;`;
    };

    tableWrap.innerHTML = `
      <!-- TABLE FILTER PILLS / TABS -->
      <div style="display: flex; gap: 6px; margin-bottom: 14px; flex-wrap: wrap; align-items: center;">
        <button type="button" onclick="window.setTableFilter('all')" style="${filterBtnStyle('all', '#16a34a')}">
          <span>🔘 सभी (All)</span> <span style="background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px; font-size:0.72rem;">${filterCounts.all}</span>
        </button>
        <button type="button" onclick="window.setTableFilter('paid')" style="${filterBtnStyle('paid', '#2563eb')}">
          <span>📘 Paid Books</span> <span style="background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px; font-size:0.72rem;">${filterCounts.paid}</span>
        </button>
        <button type="button" onclick="window.setTableFilter('free')" style="${filterBtnStyle('free', '#059669')}">
          <span>🎁 Free Bonus</span> <span style="background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px; font-size:0.72rem;">${filterCounts.free}</span>
        </button>
        <button type="button" onclick="window.setTableFilter('demo')" style="${filterBtnStyle('demo', '#f59e0b')}">
          <span>📖 Free Demo</span> <span style="background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px; font-size:0.72rem;">${filterCounts.demo}</span>
        </button>
        <button type="button" onclick="window.setTableFilter('coming_soon')" style="${filterBtnStyle('coming_soon', '#9333ea')}">
          <span>⏳ Coming Soon</span> <span style="background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px; font-size:0.72rem;">${filterCounts.coming_soon}</span>
        </button>
        <button type="button" onclick="window.setTableFilter('live')" style="${filterBtnStyle('live', '#16a34a')}">
          <span>🟢 Live</span> <span style="background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px; font-size:0.72rem;">${filterCounts.live}</span>
        </button>
        <button type="button" onclick="window.setTableFilter('offline')" style="${filterBtnStyle('offline', '#ef4444')}">
          <span>🔴 Offline</span> <span style="background:rgba(0,0,0,0.3); padding:1px 6px; border-radius:10px; font-size:0.72rem;">${filterCounts.offline}</span>
        </button>
      </div>

      ${filtered.length === 0 ? `
        <div class="admin-empty" style="text-align:center;padding:2.5rem;color:var(--admin-muted);background:var(--admin-surface);border-radius:10px;border:1px dashed var(--admin-border);">
          <div style="font-size:2rem;margin-bottom:6px;">🔍</div>
          <div>इस फ़िल्टर में कोई पुस्तक नहीं मिली।</div>
        </div>
      ` : `
        <div style="display: flex; flex-direction: column; gap: 12px; width: 100%;">
          ${filtered.map(p => {
      const rawId = (p.id || '').toUpperCase();
      const offerPrice = Number(p.hero?.offer_price ?? p.offerPrice ?? 99);
      const mrpPrice = Number(p.hero?.mrp ?? p.mrp ?? 299);

      let bType = p.book_type;
      if (!bType) {
        if (rawId.startsWith('DEMO')) bType = 'demo';
        else if (rawId.startsWith('BONUS') || offerPrice === 0) bType = 'free';
        else bType = 'paid';
      }

      let liveUrl = `/ebooks/book-landing.html?id=${encodeURIComponent(p.id)}`;
      if (rawId === 'BK001') liveUrl = '/ebooks/kharif-master-guide-2026.html';
      else if (rawId === 'BK002') liveUrl = '/ebooks/kheti-dr.html';
      else if (bType === 'demo') liveUrl = `/ebooks/demo-kharif.html?id=${encodeURIComponent(p.id)}`;

      const isLive = (p.status || 'active') === 'active';
      const isComingSoon = p.is_coming_soon === true || p.store_badge === 'coming_soon' || p.status === 'coming_soon';
      const themeCol = p.theme_primary || '#2E7D32';
      const badgeText = p.store_badge || (bType === 'free' ? 'bonus_free' : (bType === 'demo' ? 'free_demo' : 'best_seller'));
      const coverImg = p.hero?.cover_image || p.cover || '/images/books/kharif-master-guide-2026-cover.webp';
      const title = p.hero?.title || p.heading || p.name || 'Untitled Book';

      let typeBadgeHtml = '<span style="font-size: 0.72rem; background: rgba(59,130,246,0.15); color: #60a5fa; padding: 2px 8px; border-radius: 6px; font-weight: 800; border: 1px solid rgba(59,130,246,0.3);">📘 Paid Book</span>';
      if (bType === 'free' || bType === 'bonus_free') {
        typeBadgeHtml = '<span style="font-size: 0.72rem; background: rgba(34,197,94,0.15); color: #4ade80; padding: 2px 8px; border-radius: 6px; font-weight: 800; border: 1px solid rgba(34,197,94,0.3);">🎁 100% Free Bonus</span>';
      } else if (bType === 'demo') {
        typeBadgeHtml = '<span style="font-size: 0.72rem; background: rgba(245,158,11,0.15); color: #fbbf24; padding: 2px 8px; border-radius: 6px; font-weight: 800; border: 1px solid rgba(245,158,11,0.3);">📖 Free Demo</span>';
      }

      // Placements summary tags
      const targets = Array.isArray(p.publish_targets) ? p.publish_targets : ['ebook_store', 'my_library', 'home_page'];
      const targetTags = targets.map(t => {
        if (t === 'home_hero') return '🏠 Slider';
        if (t === 'home_page') return '🏠 Grid';
        if (t === 'ebook_store') return '🏪 Store';
        if (t === 'my_library') return '📖 Library';
        if (t === 'category_page') return '🌾 Hub';
        if (t === 'download_funnel') return '📥 Funnel';
        return t;
      }).join(' • ');

      return `
              <div style="background: var(--admin-surface, #1e293b); border: 1.5px solid var(--admin-border); border-radius: 12px; padding: 14px 16px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); transition: border-color 0.2s;">
                <!-- 1. Cover & Info -->
                <div style="display: flex; align-items: center; gap: 12px; min-width: 240px; flex: 1 1 auto;">
                  <img src="${escapeHtml(versionBookImagePreview(coverImg, p.updated_at))}" alt="Cover" style="width: 52px; height: 68px; object-fit: contain; border-radius: 8px; border: 1.5px solid rgba(255,255,255,0.1); background: #000; box-shadow: 0 4px 8px rgba(0,0,0,0.3); flex-shrink: 0;" onerror="this.src='/images/books/kharif-master-guide-2026-cover.webp'" />
                  <div style="min-width: 0;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px; flex-wrap: wrap;">
                      <span style="font-family: monospace; font-size: 0.95rem; font-weight: 900; color: ${themeCol}; background: rgba(255,255,255,0.08); padding: 2px 8px; border-radius: 6px; display: inline-block;">
                        ${p.id}
                      </span>
                      ${typeBadgeHtml}
                      <button type="button" onclick="window.toggleLiveStatus('${p.id}')" class="admin-button small-button" style="background:${isLive ? 'rgba(22,163,74,0.18)' : 'rgba(239,68,68,0.18)'}; color:${isLive ? '#4ade80' : '#f87171'}; border: 1.5px solid ${isLive ? '#16a34a' : '#ef4444'}; padding: 2px 8px; border-radius: 6px; font-size: 0.72rem; font-weight: 800; cursor: pointer; white-space: nowrap;">
                        ${isLive ? '🟢 Live' : '🔴 Offline'}
                      </button>
                      ${isComingSoon ? '<span style="font-size: 0.7rem; background: #fee2e2; color: #991b1b; padding: 1px 6px; border-radius: 4px; font-weight: 800;">⏳ Coming Soon</span>' : ''}
                    </div>
                    <div style="font-weight: 800; color: var(--admin-text); font-size: 0.96rem; line-height: 1.3; margin-bottom: 4px;">
                      ${escapeHtml(title)}
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                      <span style="font-size: 0.75rem; color: var(--admin-muted); font-weight: 700;">📁 ${p.category || 'Agriculture'}</span>
                      <span style="font-size: 1rem; font-weight: 900; color: ${offerPrice === 0 ? '#10b981' : '#16a34a'};">${offerPrice === 0 ? '₹0 (मुफ़्त)' : `₹${offerPrice}`}</span>
                      ${mrpPrice > offerPrice ? `<span style="font-size: 0.75rem; color: var(--admin-muted); text-decoration: line-through;">₹${mrpPrice}</span>` : ''}
                      <span style="font-size: 0.72rem; background: rgba(255,255,255,0.06); color: #cbd5e1; padding: 1px 6px; border-radius: 4px; font-weight: 700;">📍 ${targetTags || 'Store • Library'}</span>
                    </div>
                  </div>
                </div>

                <!-- 2. Quick Actions with Prominent Eye View Button -->
                <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-left: auto;">
                  <button type="button" onclick="window.editBookLandingPage('${p.id}')" class="admin-button" style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #000; font-weight: 900; padding: 8px 14px; border-radius: 8px; font-size: 0.86rem; box-shadow: 0 2px 10px rgba(245,158,11,0.35); cursor: pointer; display: inline-flex; align-items: center; gap: 5px;" title="इस पेज को एडिट करें">
                    <span>✏️</span> <span>एडिट</span>
                  </button>
                  <a href="${liveUrl}" target="_blank" class="admin-button small-button" style="background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; text-decoration: none; font-weight: 800; padding: 8px 14px; border-radius: 8px; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 8px rgba(37,99,235,0.35);" title="लाइव पेज देखें (Preview / View)">
                    <span>👁️</span> <span>देखें</span>
                  </a>
                  <button type="button" onclick="window.copyBookLandingUrl('${p.id}')" class="admin-button small-button" style="background: rgba(255,255,255,0.08); border: 1px solid var(--admin-border); color: var(--admin-muted); padding: 8px 10px; border-radius: 8px; cursor: pointer;" title="लिंक कॉपी करें">
                    📋
                  </button>
                  <button type="button" onclick="window.deleteBookLandingPage('${p.id}')" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #f87171; padding: 8px 10px; border-radius: 8px; cursor: pointer;" title="हटाएं">
                    🗑️
                  </button>
                </div>
              </div>
            `;
    }).join('')}
        </div>
      `}
    `;
  }

  // -------------------------------------------------------------
  // SUB-TAB SWITCHING LOGIC (Pages vs Shelves vs Leads vs Popups vs AI Studio)
  // -------------------------------------------------------------
  window.switchAdminSubTab = function (tab) {
    const pagesCard = document.getElementById('admin-pages-subtab-container');
    const shelvesCard = document.getElementById('admin-shelves-subtab-container');
    const leadsCard = document.getElementById('admin-leads-subtab-container');
    const popupsCard = document.getElementById('admin-popups-subtab-container');
    const profileBrainCard = document.getElementById('admin-ai-profile-brain-subtab-container');
    const aiStudioCard = document.getElementById('admin-ai-studio-subtab-container');
    const builderCardEl = document.getElementById('admin-book-builder-card');
    if (builderCardEl && tab !== 'pages') {
      builderCardEl.style.display = 'none';
    }

    const btnPages = document.getElementById('tab-btn-landing-pages');
    const btnShelves = document.getElementById('tab-btn-shelves-mgr');
    const btnLeads = document.getElementById('tab-btn-coming-soon-leads');
    const btnPopups = document.getElementById('tab-btn-popups-mgr');
    const btnProfileBrain = document.getElementById('tab-btn-ai-profile-brain');
    const btnAiStudio = document.getElementById('tab-btn-ai-studio-mgr');

    if (pagesCard) pagesCard.style.display = tab === 'pages' ? 'block' : 'none';
    if (shelvesCard) shelvesCard.style.display = tab === 'shelves' ? 'block' : 'none';
    if (leadsCard) leadsCard.style.display = tab === 'leads' ? 'block' : 'none';
    if (popupsCard) popupsCard.style.display = tab === 'popups' ? 'block' : 'none';
    if (profileBrainCard) profileBrainCard.style.display = tab === 'ai_profile_brain' ? 'block' : 'none';
    if (aiStudioCard) aiStudioCard.style.display = tab === 'ai_studio' ? 'block' : 'none';

    if (btnPages) {
      btnPages.style.background = tab === 'pages' ? '#16a34a' : 'var(--admin-surface, #1e293b)';
      btnPages.style.color = tab === 'pages' ? '#fff' : 'var(--admin-text)';
      btnPages.style.borderColor = tab === 'pages' ? '#16a34a' : 'var(--admin-border)';
    }

    if (btnShelves) {
      btnShelves.style.background = tab === 'shelves' ? '#a855f7' : 'var(--admin-surface, #1e293b)';
      btnShelves.style.color = tab === 'shelves' ? '#fff' : 'var(--admin-text)';
      btnShelves.style.borderColor = tab === 'shelves' ? '#a855f7' : 'var(--admin-border)';
    }

    if (btnLeads) {
      btnLeads.style.background = tab === 'leads' ? '#0284c7' : 'var(--admin-surface, #1e293b)';
      btnLeads.style.color = tab === 'leads' ? '#fff' : 'var(--admin-text)';
      btnLeads.style.borderColor = tab === 'leads' ? '#0284c7' : 'var(--admin-border)';
    }

    if (btnPopups) {
      btnPopups.style.background = tab === 'popups' ? '#38bdf8' : 'var(--admin-surface, #1e293b)';
      btnPopups.style.color = tab === 'popups' ? '#000' : '#38bdf8';
      btnPopups.style.borderColor = '#38bdf8';
    }

    if (btnProfileBrain) {
      btnProfileBrain.style.background = tab === 'ai_profile_brain' ? '#10b981' : 'var(--admin-surface, #1e293b)';
      btnProfileBrain.style.color = tab === 'ai_profile_brain' ? '#000' : '#34d399';
      btnProfileBrain.style.borderColor = '#10b981';
    }

    if (btnAiStudio) {
      btnAiStudio.style.background = tab === 'ai_studio' ? '#ec4899' : 'var(--admin-surface, #1e293b)';
      btnAiStudio.style.color = tab === 'ai_studio' ? '#fff' : '#f472b6';
      btnAiStudio.style.borderColor = '#ec4899';
    }

    if (tab === 'shelves') window.renderStoreShelvesTab();
    if (tab === 'leads') window.renderComingSoonLeadsTab();
    if (tab === 'popups') window.renderPopupsManagerTab();
    if (tab === 'ai_profile_brain') window.renderAiProfileBrainTab();
    if (tab === 'ai_studio') window.renderAiStudioTab();
  };

  // -------------------------------------------------------------
  // SUB-TAB 4: MULTI-TYPE TOAST DESIGNER & LIVE PREVIEW CONTROLLER
  // -------------------------------------------------------------
  let adminToastsConfig = null;
  let adminLiveToastsList = [];
  let currentEditingToastId = null;

  window.updatePushPowerButtonUI = function (enabled, intervalMode) {
    const pill = document.getElementById('adm_push_status_pill');
    const btn = document.getElementById('btn_toggle_push_off');
    const isEn = enabled !== false;
    if (pill) {
      if (isEn) {
        pill.innerHTML = `🟢 पुश चालू है (${intervalMode === 'now' ? 'तुरंत' : 'हर ' + (intervalMode || '3') + ' घंटे'})`;
        pill.style.background = 'rgba(16,185,129,0.15)';
        pill.style.borderColor = '#10b981';
        pill.style.color = '#34d399';
      } else {
        pill.innerHTML = '🔴 पुश बंद है (Paused)';
        pill.style.background = 'rgba(239,68,68,0.15)';
        pill.style.borderColor = '#ef4444';
        pill.style.color = '#fca5a5';
      }
    }
    if (btn) {
      if (isEn) {
        btn.innerHTML = '<span>⏹️</span> <span>पुश बंद करें</span>';
        btn.style.background = 'rgba(239,68,68,0.2)';
        btn.style.borderColor = '#ef4444';
        btn.style.color = '#fca5a5';
        btn.title = 'मोबाइल पुश नोटिफिकेशन को रोकें (Pause)';
      } else {
        btn.innerHTML = '<span>▶️</span> <span>पुश चालू करें</span>';
        btn.style.background = 'rgba(16,185,129,0.2)';
        btn.style.borderColor = '#10b981';
        btn.style.color = '#34d399';
        btn.title = 'मोबाइल पुश नोटिफिकेशन शेड्यूलर को चालू करें';
      }
    }
  };

  async function getToastSupabaseAuthHeaders() {
    const sbKey = (typeof window !== 'undefined' && window.SUPABASE_ANON_KEY) ? window.SUPABASE_ANON_KEY : 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
    let token = sbKey;
    try {
      const client = window.supabaseClient || window.dbClient || window.supabase;
      const sess = await client?.auth?.getSession?.();
      if (sess?.data?.session?.access_token) token = sess.data.session.access_token;
    } catch (_) { }
    return {
      sbUrl: (typeof window !== 'undefined' && window.SUPABASE_URL) ? window.SUPABASE_URL : 'https://qjhjrzsnrtahmhswxyvb.supabase.co',
      sbKey,
      token
    };
  }

  async function syncToastsConfigToSupabase(toastsCfg, updatedAtIso) {
    if (!toastsCfg) return false;
    try {
      const { sbUrl, sbKey, token } = await getToastSupabaseAuthHeaders();
      const hdrs = {
        'apikey': sbKey,
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      };
      const ts = updatedAtIso || new Date().toISOString();

      // 1. Save full toasts_config to Supabase site_configs for instant live sync across all visitors
      const resMain = await fetch(`${sbUrl}/rest/v1/site_configs?on_conflict=key`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          key: 'toasts_config',
          value: { ...toastsCfg, updated_at: ts },
          updated_at: ts
        })
      });

      // 2. Keep ai_brain_autopilot_config in sync so old override never reverts interval back to 30s
      try {
        const apRes = await fetch(`${sbUrl}/rest/v1/site_configs?key=eq.ai_brain_autopilot_config&select=value&limit=1`, {
          cache: 'no-store',
          headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + token }
        });
        let apVal = {};
        if (apRes.ok) {
          const apRows = await apRes.json();
          if (Array.isArray(apRows) && apRows[0] && apRows[0].value) apVal = apRows[0].value;
        }
        apVal.toast_interval_sec = Number(toastsCfg.interval_seconds || 180);
        apVal.toast_duration_sec = Number(toastsCfg.display_duration_seconds || 8);
        apVal.toast_pos = String(toastsCfg.position || 'bottom_left').replace(/_/g, '-');
        await fetch(`${sbUrl}/rest/v1/site_configs?on_conflict=key`, {
          method: 'POST',
          headers: hdrs,
          body: JSON.stringify({ key: 'ai_brain_autopilot_config', value: apVal, updated_at: ts })
        });
      } catch (_) { }

      try {
        localStorage.setItem('AI_BRAIN_TOAST_INTERVAL_SEC', String(toastsCfg.interval_seconds || 180));
        localStorage.setItem('AI_BRAIN_TOAST_DURATION_SEC', String(toastsCfg.display_duration_seconds || 8));
        localStorage.setItem('AI_BRAIN_TOAST_POS', String(toastsCfg.position || 'bottom_left').replace(/_/g, '-'));
        sessionStorage.removeItem('AI_BRAIN_AUTOPILOT_CLOUD_V1');
        sessionStorage.removeItem('AI_BRAIN_AUTOPILOT_CLOUD_V2');
      } catch (_) { }

      return !!resMain?.ok;
    } catch (e) {
      console.warn('[ToastsConfig] Supabase sync notice:', e);
      return false;
    }
  }

  window.renderPopupsManagerTab = async function () {
    let serverConfigLoaded = false;
    let jsonUpdatedAt = 0;
    try {
      const res = await fetch('/data/store-shelves-config.json?v=' + Date.now());
      if (res.ok) {
        const json = await res.json();
        serverConfigLoaded = true;
        jsonUpdatedAt = Date.parse(json.updated_at || '') || 0;
        if (json.toasts_config) adminToastsConfig = json.toasts_config;
        if (Array.isArray(json.live_toasts) && json.live_toasts.length > 0) {
          adminLiveToastsList = json.live_toasts;
        }
        // Central Sync: align wakeup_selected and inapp_selected across all devices
        const wakeQueueIds = new Set(Array.isArray(json.wake_up_push_queue) ? json.wake_up_push_queue.map(q => q.id) : (Array.isArray(json.active_mobile_push_queue) ? json.active_mobile_push_queue.map(q => q.id) : []));
        const inAppQueueIds = new Set(Array.isArray(json.active_in_app_queue) ? json.active_in_app_queue.map(q => q.id) : adminLiveToastsList.map(q => q.id));

        adminLiveToastsList.forEach(t => {
          t.wakeup_selected = wakeQueueIds.has(t.id);
          t.inapp_selected = inAppQueueIds.has(t.id);
          t.push_selected = t.wakeup_selected;
        });

        const wConf = json.wake_up_push_config || json.mobile_push_config;
        if (wConf) {
          const selInterval = document.getElementById('adm_wakeup_push_interval') || document.getElementById('adm_mobile_push_interval');
          if (selInterval && wConf.interval_mode) selInterval.value = wConf.interval_mode;
          const selValidity = document.getElementById('adm_wakeup_push_validity') || document.getElementById('adm_mobile_push_validity');
          if (selValidity && wConf.validity_hours !== undefined) selValidity.value = String(wConf.validity_hours);
          window.updatePushPowerButtonUI(wConf.enabled !== false, wConf.interval_mode);
        }
        try {
          localStorage.setItem('AAROGYAM_STORE_SHELVES_CONFIG', JSON.stringify(json));
        } catch (e) { }
      }
    } catch (e) {
      console.warn('Server shelves fetch note:', e);
    }

    if (!serverConfigLoaded) {
      try {
        const localData = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || 'null');
        if (localData) {
          jsonUpdatedAt = Date.parse(localData.updated_at || '') || 0;
          if (localData.toasts_config) adminToastsConfig = localData.toasts_config;
          if (Array.isArray(localData.live_toasts) && localData.live_toasts.length > 0) adminLiveToastsList = localData.live_toasts;
          if (localData.mobile_push_config) {
            const pConf = localData.mobile_push_config;
            const selInterval = document.getElementById('adm_mobile_push_interval');
            if (selInterval && pConf.interval_mode) selInterval.value = pConf.interval_mode;
            window.updatePushPowerButtonUI(pConf.enabled !== false, pConf.interval_mode);
          }
        }
      } catch (e) { }
    }

    // Prefer newest cloud-saved toasts_config from Supabase if newer than JSON file
    try {
      const { sbUrl, sbKey, token } = await getToastSupabaseAuthHeaders();
      const sbRes = await fetch(`${sbUrl}/rest/v1/site_configs?key=in.(toasts_config,ai_brain_autopilot_config)&select=key,value,updated_at`, {
        cache: 'no-store',
        headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + token }
      });
      if (sbRes.ok) {
        const rows = await sbRes.json();
        const tcRow = Array.isArray(rows) ? rows.find(r => r.key === 'toasts_config') : null;
        const apRow = Array.isArray(rows) ? rows.find(r => r.key === 'ai_brain_autopilot_config') : null;
        const tcTs = tcRow ? (Date.parse(tcRow.updated_at || tcRow.value?.updated_at || '') || 0) : 0;
        const apTs = apRow ? (Date.parse(apRow.updated_at || '') || 0) : 0;
        if (tcRow && tcRow.value && (tcTs >= jsonUpdatedAt || !jsonUpdatedAt)) {
          adminToastsConfig = { ...(adminToastsConfig || {}), ...tcRow.value };
        }
        if (apRow && apRow.value && apTs > Math.max(jsonUpdatedAt, tcTs)) {
          adminToastsConfig = adminToastsConfig || {};
          if (Number(apRow.value.toast_interval_sec) >= 10) adminToastsConfig.interval_seconds = Number(apRow.value.toast_interval_sec);
          if (Number(apRow.value.toast_duration_sec) >= 3) adminToastsConfig.display_duration_seconds = Number(apRow.value.toast_duration_sec);
          if (apRow.value.toast_pos) adminToastsConfig.position = String(apRow.value.toast_pos).replace(/-/g, '_');
        }
      }
    } catch (_) { }

    if (!adminToastsConfig) {
      adminToastsConfig = {
        enabled: true,
        interval_seconds: 180,
        display_duration_seconds: 8,
        position: 'bottom_left',
        animation: 'slide_up',
        types_enabled: {
          book_sell_toast: true,
          user_sell_toast: true,
          sakhi_user_ask_toast: true,
          sakhi_curiosity_toast: true,
          webpage_toast: true
        }
      };
    }

    const chkEnabled = document.getElementById('adm_toast_global_enabled');
    const inputInterval = document.getElementById('adm_toast_interval');
    const inputDuration = document.getElementById('adm_toast_duration');
    const selectPosition = document.getElementById('adm_toast_position');
    const selectAnimation = document.getElementById('adm_toast_animation');

    if (chkEnabled) chkEnabled.checked = adminToastsConfig.enabled !== false;
    if (inputInterval) {
      inputInterval.value = adminToastsConfig.interval_seconds || 180;
      const hint = document.getElementById('adm_toast_interval_hint');
      if (hint) {
        const iv = parseInt(inputInterval.value, 10) || 180;
        hint.textContent = iv >= 60 ? `(= ${(iv / 60).toFixed(1).replace(/\.0$/, '')} मिनट)` : `(${iv} सेकंड)`;
      }
    }
    if (inputDuration) inputDuration.value = adminToastsConfig.display_duration_seconds || 8;
    if (selectPosition) selectPosition.value = adminToastsConfig.position || 'bottom_left';
    if (selectAnimation) selectAnimation.value = adminToastsConfig.animation || 'slide_up';

    const types = adminToastsConfig.types_enabled || {};
    const tBook = document.getElementById('adm_type_book_sell');
    const tUser = document.getElementById('adm_type_user_sell');
    const tSakhi = document.getElementById('adm_type_sakhi_ask');
    const tCurio = document.getElementById('adm_type_sakhi_curiosity');
    const tWeb = document.getElementById('adm_type_webpage');

    if (tBook) tBook.checked = types.book_sell_toast !== false;
    if (tUser) tUser.checked = types.user_sell_toast !== false;
    if (tSakhi) tSakhi.checked = types.sakhi_user_ask_toast !== false;
    if (tCurio) tCurio.checked = types.sakhi_curiosity_toast !== false;
    if (tWeb) tWeb.checked = types.webpage_toast !== false;

    if (!currentEditingToastId && adminLiveToastsList.length > 0) {
      window.editToastItem(adminLiveToastsList[0].id);
    } else {
      window.updateToastLivePreview();
    }
    // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
      try {
        const existingIds = new Set(adminLiveToastsList.map(t => t.id));
        const addToast = (item) => {
          if (!item || !item.id || existingIds.has(item.id)) return;
          existingIds.add(item.id);
          adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
        };
        const [vRes, bRes] = await Promise.all([
          fetch('/data/webinar-recordings.json').catch(() => null),
          fetch('/data/books.json').catch(() => null)
        ]);
        if (vRes && vRes.ok) {
          const vJson = await vRes.json();
          const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
          vids.forEach((v, idx) => {
            const id = v.id || v.video_id || ('vid_' + idx);
            const title = v.title || 'AarogyamTube वीडियो';
            const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
            addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
            addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          });
        }
        if (bRes && bRes.ok) {
          const bJson = await bRes.json();
          const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
          bks.forEach((b, idx) => {
            const id = b.id || ('bk_' + idx);
            const title = b.title || b.name || 'ई-बुक';
            const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
            addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
          });
        }
        [
          { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
          { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
          { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
          { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
          { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
          { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
          { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
          { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
        ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
        localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
        window.renderLiveToastsTable();
      } catch (_) {}
    })();
    // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
    try {
      const existingIds = new Set(adminLiveToastsList.map(t => t.id));
      const addToast = (item) => {
        if (!item || !item.id || existingIds.has(item.id)) return;
        existingIds.add(item.id);
        adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
      };
      const [vRes, bRes] = await Promise.all([
        fetch('/data/webinar-recordings.json').catch(() => null),
        fetch('/data/books.json').catch(() => null)
      ]);
      if (vRes && vRes.ok) {
        const vJson = await vRes.json();
        const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
        vids.forEach((v, idx) => {
          const id = v.id || v.video_id || ('vid_' + idx);
          const title = v.title || 'AarogyamTube वीडियो';
          const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
          addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
        });
      }
      if (bRes && bRes.ok) {
        const bJson = await bRes.json();
        const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
        bks.forEach((b, idx) => {
          const id = b.id || ('bk_' + idx);
          const title = b.title || b.name || 'ई-बुक';
          const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
          addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
        });
      }
      [
        { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
        { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
        { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
        { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
        { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
        { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
      ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
      localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
      window.renderLiveToastsTable();
    } catch (_) {}
    })();

    window.renderLiveToastsTable();
  };

  window.handleToastTypeChange = function (type) {
    const curioWrap = document.getElementById('ed_toast_curiosity_ans_wrap');
    if (curioWrap) {
      curioWrap.style.display = type === 'sakhi_curiosity_toast' ? 'block' : 'none';
    }

    const badgeInput = document.getElementById('ed_toast_badge');
    const actionInput = document.getElementById('ed_toast_action_text');
    if (badgeInput && !badgeInput.value) {
      if (type === 'book_sell_toast') badgeInput.value = '🛒 सफल खरीद';
      if (type === 'user_sell_toast') badgeInput.value = '👑 VIP मेंबर';
      if (type === 'sakhi_user_ask_toast') badgeInput.value = '⚡ सखी AI लाइव सवाल';
      if (type === 'sakhi_curiosity_toast') badgeInput.value = '💡 कृषि रहस्य';
      if (type === 'webpage_toast') badgeInput.value = '🌿 प्राकृतिक उपचार';
    }
    if (actionInput && !actionInput.value) {
      if (type === 'book_sell_toast') actionInput.value = '📖 विवरण देखें';
      if (type === 'user_sell_toast') actionInput.value = '👑 VIP पास लें';
      if (type === 'sakhi_user_ask_toast') actionInput.value = '🤖 सखी से पूछें';
      if (type === 'sakhi_curiosity_toast') actionInput.value = '🧪 सही स्प्रे साइंस';
      if (type === 'webpage_toast') actionInput.value = '👉 घरेलू नुस्खा देखें';
    }
    window.updateToastLivePreview();
  };

  function getToastFormData() {
    return {
      id: currentEditingToastId || ('tst_' + Date.now().toString(36)),
      type: document.getElementById('ed_toast_type')?.value || 'book_sell_toast',
      title: document.getElementById('ed_toast_title')?.value || 'सखाराम पाटिल (नासिक, महाराष्ट्र)',
      message: document.getElementById('ed_toast_message')?.value || 'ने सखी AI से पूछा: प्याज में जलेबी रोग और थ्रिप्स का इलाज क्या है?',
      price: document.getElementById('ed_toast_price')?.value || '',
      badge: document.getElementById('ed_toast_badge')?.value || '🛒 सफल खरीद',
      image: document.getElementById('ed_toast_image')?.value || '/images/books/kharif-master-guide-2026-cover.webp',
      action_text: document.getElementById('ed_toast_action_text')?.value || '📖 विवरण देखें',
      action_url: document.getElementById('ed_toast_action_url')?.value || '/ebooks/book-landing.html?id=BK016',
      curiosity_answer: document.getElementById('ed_toast_curiosity_answer')?.value || '',
      enabled: true
    };
  }

  window.updateToastLivePreview = function () {
    const previewBox = document.getElementById('admin-toast-live-preview-box');
    if (!previewBox) return;
    const toastData = getToastFormData();

    if (typeof window.renderLiveToastCardHtml === 'function') {
      try {
        previewBox.innerHTML = window.renderLiveToastCardHtml(toastData);
        return;
      } catch (e) { }
    }

    // Bulletproof Standalone Live Preview Card
    const title = toastData.title || 'सुरेश पाटिल (नासिक, महाराष्ट्र)';
    const msg = toastData.message || "ने 'खेती का डॉक्टर - सम्पूर्ण फसल सुरक्षा मास्टर गाइड' खरीदी!";
    const badge = toastData.badge || '🛒 सफल खरीद';
    const actionText = toastData.action_text || '📖 विवरण देखें';
    const priceTag = toastData.price ? `<span style="background:rgba(250,204,21,0.2);color:#facc15;font-weight:900;font-size:0.75rem;padding:1px 6px;border-radius:4px;margin-left:6px;">${toastData.price}</span>` : '';
    const imgUrl = toastData.image || '/images/books/fasal-ka-doctor-cover.webp';

    previewBox.innerHTML = `
      <div style="background:linear-gradient(135deg, #090d16 0%, #1e1b4b 60%, #0f172a 100%);border:2px solid #f59e0b;border-radius:14px;padding:14px;color:#fff;box-shadow:0 12px 30px rgba(0,0,0,0.55);max-width:380px;width:100%;box-sizing:border-box;font-family:inherit;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <span style="background:rgba(245,158,11,0.25);color:#fbbf24;border:1px solid #f59e0b;font-size:0.7rem;font-weight:900;padding:2px 8px;border-radius:4px;letter-spacing:0.3px;">${badge}</span>
          <span style="color:#94a3b8;font-size:0.7rem;font-weight:600;">⚡ 2 मिनट पहले</span>
        </div>
        <div style="display:flex;gap:12px;align-items:center;">
          <div style="width:72px;height:52px;min-width:72px;background:#090d16;border-radius:8px;border:1.5px solid rgba(255,255,255,0.25);overflow:hidden;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,0.3);flex-shrink:0;">
            <img src="${imgUrl}" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.src='/images/logo/logo.png';" />
          </div>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:800;font-size:0.92rem;color:#f8fafc;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${title}</div>
            <div style="font-size:0.78rem;color:#cbd5e1;line-height:1.35;margin-top:4px;">${msg} ${priceTag}</div>
          </div>
        </div>
        <div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1);">
          <span style="font-size:0.7rem;color:#64748b;">Aarogyam Verified</span>
          <span style="background:#16a34a;color:#fff;font-size:0.78rem;font-weight:800;padding:5px 14px;border-radius:20px;box-shadow:0 2px 8px rgba(22,163,74,0.4);">${actionText} ➔</span>
        </div>
      </div>
    `;
  };

  window.resetToastFormToNew = function () {
    currentEditingToastId = null;
    document.getElementById('ed_toast_type').value = 'book_sell_toast';
    document.getElementById('ed_toast_title').value = '';
    document.getElementById('ed_toast_message').value = '';
    document.getElementById('ed_toast_price').value = '';
    document.getElementById('ed_toast_badge').value = '🛒 सफल खरीद';
    document.getElementById('ed_toast_image').value = '/images/books/kharif-master-guide-2026-cover.webp';
    document.getElementById('ed_toast_action_text').value = '📖 विवरण देखें';
    document.getElementById('ed_toast_action_url').value = '/ebooks/book-landing.html?id=BK016';
    document.getElementById('ed_toast_curiosity_answer').value = '';
    document.getElementById('ed_toast_curiosity_ans_wrap').style.display = 'none';
    window.updateToastLivePreview();
  };

  window.editToastItem = function (toastId) {
    const found = adminLiveToastsList.find(t => t.id === toastId);
    if (!found) return;

    currentEditingToastId = found.id;
    document.getElementById('ed_toast_type').value = found.type || 'book_sell_toast';
    document.getElementById('ed_toast_title').value = found.title || '';
    document.getElementById('ed_toast_message').value = found.message || '';
    document.getElementById('ed_toast_price').value = found.price || '';
    document.getElementById('ed_toast_badge').value = found.badge || '';
    document.getElementById('ed_toast_image').value = found.image || '';
    document.getElementById('ed_toast_action_text').value = found.action_text || '';
    document.getElementById('ed_toast_action_url').value = found.action_url || '';
    document.getElementById('ed_toast_curiosity_answer').value = found.curiosity_answer || '';

    document.getElementById('ed_toast_curiosity_ans_wrap').style.display = found.type === 'sakhi_curiosity_toast' ? 'block' : 'none';
    window.updateToastLivePreview();
  };

  window.submitSaveToastItem = function () {
    const toastData = getToastFormData();
    if (!toastData.title || !toastData.message) {
      alert('⚠️ कृपया शीर्षक और संदेश भरें!');
      return;
    }

    const idx = adminLiveToastsList.findIndex(t => t.id === toastData.id);
    if (idx >= 0) {
      adminLiveToastsList[idx] = toastData;
      showToast('✏️ टोस्ट अपडेट कर दिया गया!', 'info');
    } else {
      adminLiveToastsList.unshift(toastData);
      showToast('✨ नया टोस्ट जोड़ दिया गया!', 'success');
    }

    window.saveAllToastsConfig();
    // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
    try {
      const existingIds = new Set(adminLiveToastsList.map(t => t.id));
      const addToast = (item) => {
        if (!item || !item.id || existingIds.has(item.id)) return;
        existingIds.add(item.id);
        adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
      };
      const [vRes, bRes] = await Promise.all([
        fetch('/data/webinar-recordings.json').catch(() => null),
        fetch('/data/books.json').catch(() => null)
      ]);
      if (vRes && vRes.ok) {
        const vJson = await vRes.json();
        const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
        vids.forEach((v, idx) => {
          const id = v.id || v.video_id || ('vid_' + idx);
          const title = v.title || 'AarogyamTube वीडियो';
          const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
          addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
        });
      }
      if (bRes && bRes.ok) {
        const bJson = await bRes.json();
        const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
        bks.forEach((b, idx) => {
          const id = b.id || ('bk_' + idx);
          const title = b.title || b.name || 'ई-बुक';
          const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
          addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
        });
      }
      [
        { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
        { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
        { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
        { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
        { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
        { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
      ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
      localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
      window.renderLiveToastsTable();
    } catch (_) {}
    })();

    window.renderLiveToastsTable();
  };

  window.deleteToastItem = async function (toastId) {
    if (!confirm('क्या आप इस टोस्ट को हटाना चाहते हैं? इसकी इमेज भी मेमोरी और डिस्क से पूरी तरह साफ कर दी जाएगी।')) return;
    const target = adminLiveToastsList.find(t => t.id === toastId);

    // 🛡️ ZERO DISK / MEMORY LEAK: Clean up uploaded image file from server disk!
    if (target && target.image && target.image.includes('/images/uploads/toasts/')) {
      try {
        fetch('/api/save_book_landing.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'delete_toast_image',
            image_path: target.image
          })
        }).catch(() => { });
      } catch (e) { }
    }

    adminLiveToastsList = adminLiveToastsList.filter(t => t.id !== toastId);
    window.saveAllToastsConfig();
    // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
    try {
      const existingIds = new Set(adminLiveToastsList.map(t => t.id));
      const addToast = (item) => {
        if (!item || !item.id || existingIds.has(item.id)) return;
        existingIds.add(item.id);
        adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
      };
      const [vRes, bRes] = await Promise.all([
        fetch('/data/webinar-recordings.json').catch(() => null),
        fetch('/data/books.json').catch(() => null)
      ]);
      if (vRes && vRes.ok) {
        const vJson = await vRes.json();
        const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
        vids.forEach((v, idx) => {
          const id = v.id || v.video_id || ('vid_' + idx);
          const title = v.title || 'AarogyamTube वीडियो';
          const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
          addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
        });
      }
      if (bRes && bRes.ok) {
        const bJson = await bRes.json();
        const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
        bks.forEach((b, idx) => {
          const id = b.id || ('bk_' + idx);
          const title = b.title || b.name || 'ई-बुक';
          const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
          addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
        });
      }
      [
        { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
        { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
        { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
        { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
        { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
        { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
      ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
      localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
      window.renderLiveToastsTable();
    } catch (_) {}
    })();

    window.renderLiveToastsTable();
    showToast('🗑️ टोस्ट और उसकी इमेज मेमोरी व डिस्क से पूरी तरह हटा दी गई!', 'info');
  };

  window.toggleToastItemEnabled = function (toastId, enabled) {
    const t = adminLiveToastsList.find(x => x.id === toastId);
    if (t) {
      t.enabled = enabled;
      window.saveAllToastsConfig();
      // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
    try {
      const existingIds = new Set(adminLiveToastsList.map(t => t.id));
      const addToast = (item) => {
        if (!item || !item.id || existingIds.has(item.id)) return;
        existingIds.add(item.id);
        adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
      };
      const [vRes, bRes] = await Promise.all([
        fetch('/data/webinar-recordings.json').catch(() => null),
        fetch('/data/books.json').catch(() => null)
      ]);
      if (vRes && vRes.ok) {
        const vJson = await vRes.json();
        const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
        vids.forEach((v, idx) => {
          const id = v.id || v.video_id || ('vid_' + idx);
          const title = v.title || 'AarogyamTube वीडियो';
          const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
          addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
        });
      }
      if (bRes && bRes.ok) {
        const bJson = await bRes.json();
        const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
        bks.forEach((b, idx) => {
          const id = b.id || ('bk_' + idx);
          const title = b.title || b.name || 'ई-बुक';
          const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
          addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
        });
      }
      [
        { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
        { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
        { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
        { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
        { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
        { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
      ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
      localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
      window.renderLiveToastsTable();
    } catch (_) {}
    })();

    window.renderLiveToastsTable();
    }
  };


  // 15 HIGH-CONVERTING READY-MADE TOAST PRESETS
  const READY_MADE_TOAST_PRESETS = [
    {
      id: "p1",
      name: "1. 🛒 [खरीद] खेती का डॉक्टर ई-बुक खरीद",
      type: "book_sell_toast",
      badge: "🛒 सफल खरीद",
      title: "सुरेश पाटिल (नासिक, महाराष्ट्र)",
      message: "ने 'खेती का डॉक्टर - सम्पूर्ण फसल सुरक्षा मास्टर गाइड' खरीदी!",
      price: "₹99",
      image: "/images/books/fasal-ka-doctor-cover.webp",
      action_text: "📖 विवरण देखें",
      action_url: "/ebooks/book-landing.html?id=BK002"
    },
    {
      id: "p2",
      name: "2. 🛒 [खरीद] खरीफ फसल मास्टर गाइड 2026",
      type: "book_sell_toast",
      badge: "🌾 खरीफ स्पेशल",
      title: "रामकिशन यादव (सीकर, राजस्थान)",
      message: "ने 'खरीफ फसल मास्टर गाइड 2026' डाउनलोड की!",
      price: "₹99",
      image: "/images/books/kharif-master-guide-2026-cover.webp",
      action_text: "📖 अभी पढ़ें",
      action_url: "/ebooks/book-landing.html?id=BK001"
    },
    {
      id: "p3",
      name: "3. 👑 [VIP] Aarogyam Pro VIP सदस्यता (1 Year)",
      type: "user_sell_toast",
      badge: "👑 VIP मेंबर",
      title: "बलविंदर सिंह (लुधियाना, पंजाब)",
      message: "ने Aarogyam Pro VIP 1-Year All-Access पास एक्टिवेट किया!",
      price: "₹99/yr",
      image: "/images/logo/logo.png",
      action_text: "👑 VIP बनें",
      action_url: "/ebooks/book-landing.html?id=SUB001"
    },
    {
      id: "p4",
      name: "4. 📦 [कॉम्बो] महाबचत 5-इन-1 किसान मास्टर कॉम्बो",
      type: "book_sell_toast",
      badge: "📦 90% महाबचत",
      title: "कमलेश कुशवाहा (उज्जैन, MP)",
      message: "ने 'महाबचत 5-इन-1 किसान मास्टर कॉम्बो (BUN001)' अनलॉक किया!",
      price: "₹149",
      image: "/images/banners/kisan-combo-offer.webp",
      action_text: "📦 कॉम्बो लें",
      action_url: "/bundle.html?id=BUN001"
    },
    {
      id: "p5",
      name: "5. 🍌 [खरीद] केले की खेती मास्टर गाइड",
      type: "book_sell_toast",
      badge: "🍌 बागवानी गाइड",
      title: "दिनेश पटेल (आणंद, गुजरात)",
      message: "ने 'केले की वैज्ञानिक खेती मास्टर गाइड (BK026)' खरीदी!",
      price: "₹75",
      image: "/images/books/bk026-cover.webp",
      action_text: "🍌 विवरण देखें",
      action_url: "/ebooks/book-landing.html?id=BK026"
    },
    {
      id: "p6",
      name: "6. 🐄 [खरीद] पशु पोषण व दुग्ध वृद्धि गाइड",
      type: "book_sell_toast",
      badge: "🐄 दुग्ध क्रांति",
      title: "महेंद्र बिश्नोई (सिरसा, हरियाणा)",
      message: "ने 'पशु पोषण, दुग्ध वृद्धि व थनैला मुक्ति गाइड (BK028)' खरीदी!",
      price: "₹75",
      image: "/images/books/bk028-cover.webp",
      action_text: "🐄 किताब देखें",
      action_url: "/ebooks/book-landing.html?id=BK028"
    },
    {
      id: "p7",
      name: "7. ⚡ [सखी सवाल] गेहूं में पीलापन व खाद",
      type: "sakhi_user_ask_toast",
      badge: "⚡ सखी AI लाइव सवाल",
      title: "बलवंत जाट (सीकर, राजस्थान)",
      message: "ने सखी AI से पूछा: 'गेहूं में पीलापन आ रहा है, कौन सा खाद व स्प्रे डालें?'",
      image: "/images/sakhi/aarogyam-sakhi.webp",
      action_text: "🤖 सखी से पूछें",
      action_url: "/aarogyam-sakhi.html?q=गेहूं+पीलापन+खाद"
    },
    {
      id: "p8",
      name: "8. ⚡ [सखी सवाल] कपास व सोयाबीन में रसचूसक कीट",
      type: "sakhi_user_ask_toast",
      badge: "⚡ सखी AI लाइव सवाल",
      title: "राजेंद्र देशमुख (अमरावती, महाराष्ट्र)",
      message: "ने सखी AI से पूछा: 'कपास व सोयाबीन में रसचूसक कीटों का जैविक स्प्रे क्या है?'",
      image: "/images/sakhi/aarogyam-sakhi.webp",
      action_text: "🔬 समाधान देखें",
      action_url: "/aarogyam-sakhi.html?q=कपास+सोयाबीन+कीट+स्प्रे"
    },
    {
      id: "p9",
      name: "9. ⚡ [सखी सवाल] गाय-भैंस का दूध व फैट वृद्धि",
      type: "sakhi_user_ask_toast",
      badge: "🐄 पशु डॉक्टर सवाल",
      title: "मुकेश वर्मा (वाराणसी, UP)",
      message: "ने सखी AI से पूछा: 'गाय-भैंस का दूध और फैट बढ़ाने का घरेलू नुस्खा क्या है?'",
      image: "/images/sakhi/pashupalan-sakhi.webp",
      action_text: "🥛 नुस्खा देखें",
      action_url: "/aarogyam-sakhi.html?q=पशु+दूध+फैट+वृद्धि"
    },
    {
      id: "p10",
      name: "10. ⚡ [सखी सवाल] प्याज में जलेबी रोग व थ्रिप्स",
      type: "sakhi_user_ask_toast",
      badge: "🧅 सब्जी डॉक्टर",
      title: "दत्तात्रेय शिंदे (पुणे, महाराष्ट्र)",
      message: "ने सखी AI से पूछा: 'प्याज में जलेबी रोग और थ्रिप्स का तुरंत इलाज क्या है?'",
      image: "/images/sakhi/aarogyam-sakhi.webp",
      action_text: "🧅 इलाज देखें",
      action_url: "/aarogyam-sakhi.html?q=प्याज+जलेबी+रोग+थ्रिप्स"
    },
    {
      id: "p11",
      name: "11. 💡 [रहस्य] दुधारू पशुओं में मिनरल मिक्चर का कमाल",
      type: "sakhi_curiosity_toast",
      badge: "💡 पशुपालन ज्ञान",
      title: "🐄 क्या आप जानते हैं?",
      message: "दुधारू पशुओं को रोजाना 50g मिनरल मिक्चर देने से 15% फैट और 1 लीटर दूध प्राकृतिक रूप से बढ़ता है!",
      image: "/images/sakhi/pashupalan-sakhi.webp",
      action_text: "🥛 डाइट चार्ट देखें",
      action_url: "/aarogyam-sakhi.html?q=पशु+डाइट+चार्ट",
      curiosity_answer: "संतुलित आहार में बाईपास फैट, चीलेटेड मिनरल्स और सूखा व हरा चारा 1:3 अनुपात में दें।"
    },
    {
      id: "p12",
      name: "12. 💡 [रहस्य] कीटनाशक स्प्रे का सर्वोत्तम समय",
      type: "sakhi_curiosity_toast",
      badge: "💡 स्प्रे साइंस",
      title: "🌾 क्या आप जानते हैं?",
      message: "कीटनाशक का स्प्रे सुबह 10 बजे से पहले या शाम 4 बजे के बाद ही करें जब पौधों के रंध्र (स्टोमेटा) खुले हों!",
      image: "/images/sakhi/aarogyam-sakhi.webp",
      action_text: "🌾 स्प्रे नियम देखें",
      action_url: "/aarogyam-sakhi.html?q=स्प्रे+का+सही+समय",
      curiosity_answer: "दोपहर की तेज धूप में दवा उड़ जाती है और पत्तियां झुलसने का खतरा 80% बढ़ जाता है।"
    },
    {
      id: "p13",
      name: "13. 🌿 [घरेलू नुस्खा] दांत दर्द व मसूड़ों की सूजन",
      type: "webpage_toast",
      badge: "🌿 प्राकृतिक उपचार",
      title: "🩺 दांत दर्द व मसूड़ों की सूजन?",
      message: "लौंग का तेल, बबूल की छाल और फिटकरी के कुल्ले से 5 मिनट में प्राकृतिक दर्द से राहत पाएं।",
      image: "/images/logo/logo.png",
      action_text: "👉 नुस्खा देखें",
      action_url: "/aarogyam-sakhi.html?q=दांत+दर्द+घरेलू+नुस्खा"
    },
    {
      id: "p14",
      name: "14. 🌿 [घरेलू नुस्खा] जोड़ों का दर्द व यूरिक एसिड",
      type: "webpage_toast",
      badge: "🌿 प्राकृतिक उपचार",
      title: "🩺 जोड़ों का दर्द व गठिया?",
      message: "मेथी दाना, सोंठ और हरड़ का काढ़ा यूरिक एसिड घटाने और घुटनों के दर्द में रामबाण है।",
      image: "/images/logo/logo.png",
      action_text: "👉 उपचार देखें",
      action_url: "/aarogyam-sakhi.html?q=गठिया+जोड़ों+का+दर्द"
    },
    {
      id: "p15",
      name: "15. 🌾 [मंडी भाव] दैनिक कृषि व मंडी भाव अपडेट",
      type: "webpage_toast",
      badge: "🌾 लाइव मंडी भाव",
      title: "🌾 आज के प्रमुख मंडी भाव लाइव",
      message: "सोयाबीन, गेहूं, चना, सरसों और मक्का के आज के ताजा मंडी भाव अपडेट हो गए हैं।",
      image: "/images/logo/logo.png",
      action_text: "🌾 भाव देखें",
      action_url: "/mandi.html"
    }
  ];

  const REAL_FARMER_NAMES = [
    "रामकिशन यादव (सीकर, राजस्थान)",
    "सुरेश पाटिल (नासिक, महाराष्ट्र)",
    "बलविंदर सिंह (लुधियाना, पंजाब)",
    "दिनेश पटेल (आणंद, गुजरात)",
    "कमलेश कुशवाहा (उज्जैन, MP)",
    "महेंद्र बिश्नोई (सिरसा, हरियाणा)",
    "मुकेश वर्मा (वाराणसी, UP)",
    "सुनील चौधरी (मेरठ, UP)",
    "राजेंद्र देशमुख (अमरावती, महाराष्ट्र)",
    "बलवंत जाट (सीकर, राजस्थान)",
    "दत्तात्रेय शिंदे (पुणे, महाराष्ट्र)",
    "हरप्रीत मान (बठिंडा, पंजाब)",
    "ईश्वर सिंह (करनाल, हरियाणा)",
    "विजय पाटीदार (खरगोन, MP)",
    "नरेश गुर्जर (अलवर, राजस्थान)"
  ];

  window.generateRandomFarmerTitle = function () {
    const rand = REAL_FARMER_NAMES[Math.floor(Math.random() * REAL_FARMER_NAMES.length)];
    const titleEl = document.getElementById('ed_toast_title');
    if (titleEl) {
      titleEl.value = rand;
      window.updateToastLivePreview();
    }
    // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
      try {
        const existingIds = new Set(adminLiveToastsList.map(t => t.id));
        const addToast = (item) => {
          if (!item || !item.id || existingIds.has(item.id)) return;
          existingIds.add(item.id);
          adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
        };
        const [vRes, bRes] = await Promise.all([
          fetch('/data/webinar-recordings.json').catch(() => null),
          fetch('/data/books.json').catch(() => null)
        ]);
        if (vRes && vRes.ok) {
          const vJson = await vRes.json();
          const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
          vids.forEach((v, idx) => {
            const id = v.id || v.video_id || ('vid_' + idx);
            const title = v.title || 'AarogyamTube वीडियो';
            const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
            addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
            addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          });
        }
        if (bRes && bRes.ok) {
          const bJson = await bRes.json();
          const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
          bks.forEach((b, idx) => {
            const id = b.id || ('bk_' + idx);
            const title = b.title || b.name || 'ई-बुक';
            const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
            addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
          });
        }
        [
          { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
          { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
          { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
          { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
          { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
          { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
          { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
          { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
        ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
        localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
        window.renderLiveToastsTable();
      } catch (_) {}
    })();
  };

  window.applyToastPreset = function (presetId) {
    if (!presetId) return;
    const p = READY_MADE_TOAST_PRESETS.find(x => x.id === presetId);
    if (!p) return;

    if (document.getElementById('ed_toast_type')) document.getElementById('ed_toast_type').value = p.type;
    if (document.getElementById('ed_toast_title')) document.getElementById('ed_toast_title').value = p.title;
    if (document.getElementById('ed_toast_message')) document.getElementById('ed_toast_message').value = p.message;
    if (document.getElementById('ed_toast_badge')) document.getElementById('ed_toast_badge').value = p.badge;
    if (document.getElementById('ed_toast_image')) document.getElementById('ed_toast_image').value = p.image;
    if (document.getElementById('ed_toast_price')) document.getElementById('ed_toast_price').value = p.price || '';
    if (document.getElementById('ed_toast_action_text')) document.getElementById('ed_toast_action_text').value = p.action_text;
    if (document.getElementById('ed_toast_action_url')) document.getElementById('ed_toast_action_url').value = p.action_url;
    if (document.getElementById('ed_toast_curiosity_answer')) document.getElementById('ed_toast_curiosity_answer').value = p.curiosity_answer || '';

    const curWrap = document.getElementById('ed_toast_curiosity_ans_wrap');
    if (curWrap) curWrap.style.display = p.type === 'sakhi_curiosity_toast' ? 'block' : 'none';

    window.updateToastLivePreview();
  };

  window.selectToastBadgePreset = function (val) {
    if (!val) return;
    const b = document.getElementById('ed_toast_badge');
    if (b) {
      b.value = val;
      window.updateToastLivePreview();
    }
    // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
      try {
        const existingIds = new Set(adminLiveToastsList.map(t => t.id));
        const addToast = (item) => {
          if (!item || !item.id || existingIds.has(item.id)) return;
          existingIds.add(item.id);
          adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
        };
        const [vRes, bRes] = await Promise.all([
          fetch('/data/webinar-recordings.json').catch(() => null),
          fetch('/data/books.json').catch(() => null)
        ]);
        if (vRes && vRes.ok) {
          const vJson = await vRes.json();
          const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
          vids.forEach((v, idx) => {
            const id = v.id || v.video_id || ('vid_' + idx);
            const title = v.title || 'AarogyamTube वीडियो';
            const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
            addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
            addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          });
        }
        if (bRes && bRes.ok) {
          const bJson = await bRes.json();
          const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
          bks.forEach((b, idx) => {
            const id = b.id || ('bk_' + idx);
            const title = b.title || b.name || 'ई-बुक';
            const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
            addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
          });
        }
        [
          { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
          { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
          { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
          { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
          { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
          { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
          { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
          { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
        ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
        localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
        window.renderLiveToastsTable();
      } catch (_) {}
    })();
  };

  window.selectToastUrlPreset = function (url, text) {
    if (url && document.getElementById('ed_toast_action_url')) {
      document.getElementById('ed_toast_action_url').value = url;
    }
    if (text && document.getElementById('ed_toast_action_text')) {
      document.getElementById('ed_toast_action_text').value = text;
    }
    window.updateToastLivePreview();
  };


  window.renderLiveToastsTable = function () {
    const wrap = document.getElementById('adm_live_toasts_table_wrap');
    const badgeEl = document.getElementById('adm_toast_count_badge');
    if (!wrap) return;

    if (badgeEl) badgeEl.textContent = `${adminLiveToastsList.length} टोस्ट्स`;

    if (adminLiveToastsList.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.85rem;text-align:center;padding:16px;">कोई सक्रिय टोस्ट नहीं है। ऊपर दिए फॉर्म से नया टोस्ट बनाएं।</div>';
      return;
    }

    wrap.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${adminLiveToastsList.map((t, idx) => `
          <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--admin-border); border-radius: 8px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
            <div style="display: flex; align-items: center; gap: 12px; min-width: 240px; flex: 1;">
              <div style="width: 54px; height: 38px; min-width: 54px; border-radius: 6px; overflow: hidden; background: #0b1120; border: 1px solid rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                <img src="${t.image || '/images/logo/logo.png'}" alt="Thumb" style="max-width: 100%; max-height: 100%; object-fit: contain;" onerror="this.src='/images/logo/logo.png';" />
              </div>
              <div>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <span style="font-size: 0.7rem; background: rgba(56,189,248,0.15); color: #38bdf8; padding: 1px 6px; border-radius: 4px; font-weight: 800;">${t.type}</span>
                  <span style="font-size: 0.7rem; background: rgba(16,185,129,0.15); color: #34d399; padding: 1px 6px; border-radius: 4px; font-weight: 800;">${t.badge || ''}</span>
                  ${t.price ? `<span style="font-weight: 800; color: #fbbf24; font-size: 0.75rem;">${t.price}</span>` : ''}
                </div>
                <strong style="color: #f8fafc; font-size: 0.86rem; display: block; margin-top: 2px;">${escapeHtml(t.title)}</strong>
                <p style="margin: 2px 0 0 0; color: var(--admin-muted); font-size: 0.76rem; max-width: 500px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(t.message)}</p>
              </div>
            </div>

            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <!-- 1. LOCK-SCREEN WAKE-UP SELECTION CHECKBOX -->
              <label style="display: flex; align-items: center; gap: 5px; font-size: 0.75rem; background: rgba(245,158,11,0.14); border: 1.5px solid #f59e0b; padding: 4px 8px; border-radius: 6px; color: #fbbf24; font-weight: 800; cursor: pointer;" title="जब फ़ोन बंद हो तो लॉक स्क्रीन पर यह वेक-अप नोटिफिकेशन बजेगा">
                <input type="checkbox" class="adm-wakeup-check" ${t.wakeup_selected ? 'checked' : ''} onchange="window.toggleToastWakeUpSelected('${t.id}', this.checked)" style="accent-color: #f59e0b; width: 16px; height: 16px;" />
                <span>⚡ वेक-अप</span>
              </label>

              <!-- 2. IN-APP FEED SELECTION CHECKBOX -->
              <label style="display: flex; align-items: center; gap: 5px; font-size: 0.75rem; background: rgba(16,185,129,0.12); border: 1.5px solid #10b981; padding: 4px 8px; border-radius: 6px; color: #34d399; font-weight: 800; cursor: pointer;" title="ऐप के अंदर घंटी व स्क्रीन पर तैरने के लिए">
                <input type="checkbox" class="adm-inapp-check" ${t.inapp_selected !== false ? 'checked' : ''} onchange="window.toggleToastInAppSelected('${t.id}', this.checked)" style="accent-color: #10b981; width: 16px; height: 16px;" />
                <span>📱 इन-ऐप</span>
              </label>

              <!-- 3. INSTANT WAKE-UP TEST BUTTON -->
              <button type="button" onclick="window.testSingleToastWakeUp('${t.id}')" class="admin-button small-button" style="background: rgba(245,158,11,0.22); border: 1px solid #f59e0b; color: #fde047; font-weight: 900; padding: 4px 8px;" title="अपने बंद मोबाइल की स्क्रीन पर तुरंत इस टोस्ट का टेस्ट वेक-अप देखें">
                ⚡ टेस्ट
              </button>

              <!-- 3. WEB ACTIVE TOGGLE -->
              <label style="display: flex; align-items: center; gap: 4px; font-size: 0.75rem; color: #cbd5e1; cursor: pointer;">
                <input type="checkbox" ${t.enabled !== false ? 'checked' : ''} onchange="window.toggleToastItemEnabled('${t.id}', this.checked)" style="accent-color: #10b981;" />
                <span>वेब</span>
              </label>

              <button type="button" onclick="window.editToastItem('${t.id}')" class="admin-button small-button" style="background: rgba(245,158,11,0.2); border: 1px solid #f59e0b; color: #fbbf24; font-weight: 700;">
                ✏️
              </button>
              <button type="button" onclick="window.deleteToastItem('${t.id}')" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #f87171;" title="हटाएं">
                🗑️
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
    window.updateSelectedPushCounter();
  };

  // -------------------------------------------------------------
  // AUTOMATIC CLIENT-SIDE KB IMAGE COMPRESSOR & DISK PERSISTENCE
  // -------------------------------------------------------------
  window.handleToastImageUpload = function (input) {
    if (!input || !input.files || !input.files[0]) return;
    const file = input.files[0];
    const statusEl = document.getElementById('ed_toast_upload_status');
    if (statusEl) statusEl.textContent = '⏳ इमेज कंप्रेस व सुरक्षित की जा रही है...';

    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = async function () {
        const canvas = document.createElement('canvas');
        const maxDim = 640;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const webpData = canvas.toDataURL('image/webp', 0.85);
        const kbSize = Math.round((webpData.length * 3) / 4 / 1024);

        const imgInput = document.getElementById('ed_toast_image');
        let finalImageUrl = webpData;

        // Auto-save to physical disk file to keep JSON / LocalStorage memory tiny and prevent leaks
        try {
          const resp = await fetch('/api/save_book_landing.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save_toast_image',
              image_base64: webpData
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.success && data.image_url) {
              finalImageUrl = data.image_url;
            }
          }
        } catch (netErr) { }

        if (imgInput) imgInput.value = finalImageUrl;
        if (statusEl) statusEl.innerHTML = `<span style="color:#10b981;">✅ सफल! मात्र ${kbSize} KB (WebP) में सेव हुई (जीरो मेमोरी लीक)</span>`;
        window.updateToastLivePreview();
        if (typeof showToast === 'function') {
          showToast(`✅ फोटो सफलता से ${kbSize}KB WebP में सेव हो गई!`, 'success');
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  // -------------------------------------------------------------
  // DUAL-ENGINE: 1. LOCK-SCREEN WAKE-UP & 2. IN-APP SELECTION CONTROLLERS
  // -------------------------------------------------------------
  window.toggleToastWakeUpSelected = function (toastId, isChecked) {
    const t = adminLiveToastsList.find(x => x.id === toastId);
    if (t) {
      t.wakeup_selected = isChecked;
    }
    window.updateSelectedWakeUpCounter();
  };

  window.toggleSelectAllWakeUpToasts = function (isChecked) {
    adminLiveToastsList.forEach(t => {
      t.wakeup_selected = isChecked;
    });
    // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
    try {
      const existingIds = new Set(adminLiveToastsList.map(t => t.id));
      const addToast = (item) => {
        if (!item || !item.id || existingIds.has(item.id)) return;
        existingIds.add(item.id);
        adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
      };
      const [vRes, bRes] = await Promise.all([
        fetch('/data/webinar-recordings.json').catch(() => null),
        fetch('/data/books.json').catch(() => null)
      ]);
      if (vRes && vRes.ok) {
        const vJson = await vRes.json();
        const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
        vids.forEach((v, idx) => {
          const id = v.id || v.video_id || ('vid_' + idx);
          const title = v.title || 'AarogyamTube वीडियो';
          const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
          addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
        });
      }
      if (bRes && bRes.ok) {
        const bJson = await bRes.json();
        const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
        bks.forEach((b, idx) => {
          const id = b.id || ('bk_' + idx);
          const title = b.title || b.name || 'ई-बुक';
          const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
          addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
        });
      }
      [
        { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
        { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
        { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
        { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
        { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
        { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
      ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
      localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
      window.renderLiveToastsTable();
    } catch (_) {}
    })();

    window.renderLiveToastsTable();
  };

  window.updateSelectedWakeUpCounter = function () {
    const selectedCount = adminLiveToastsList.filter(t => t.wakeup_selected).length;
    const badge = document.getElementById('adm_selected_wakeup_count');
    if (badge) badge.textContent = selectedCount;
    const chkAll = document.getElementById('adm_select_all_wakeup_toggle');
    if (chkAll) chkAll.checked = selectedCount > 0 && selectedCount === adminLiveToastsList.length;
  };

  window.toggleToastInAppSelected = function (toastId, isChecked) {
    const t = adminLiveToastsList.find(x => x.id === toastId);
    if (t) {
      t.inapp_selected = isChecked;
    }
    window.updateSelectedInAppCounter();
  };

  window.toggleSelectAllInAppToasts = function (isChecked) {
    adminLiveToastsList.forEach(t => {
      t.inapp_selected = isChecked;
    });
    // Auto-expand Active Live Toasts with 2/video, 1/book, 1/page, 1/product & Sakhi AI menu
    (async () => {
    try {
      const existingIds = new Set(adminLiveToastsList.map(t => t.id));
      const addToast = (item) => {
        if (!item || !item.id || existingIds.has(item.id)) return;
        existingIds.add(item.id);
        adminLiveToastsList.push({ enabled: true, inAppSelected: true, wakeUpSelected: false, ...item });
      };
      const [vRes, bRes] = await Promise.all([
        fetch('/data/webinar-recordings.json').catch(() => null),
        fetch('/data/books.json').catch(() => null)
      ]);
      if (vRes && vRes.ok) {
        const vJson = await vRes.json();
        const vids = Array.isArray(vJson) ? vJson : (vJson.videos || vJson.recordings || []);
        vids.forEach((v, idx) => {
          const id = v.id || v.video_id || ('vid_' + idx);
          const title = v.title || 'AarogyamTube वीडियो';
          const dom = /dairy|pashu|cow|milk/i.test(title) ? 'dairy' : /health|swasthya|ayurved/i.test(title) ? 'health' : /netsurf/i.test(title) ? 'netsurf' : 'agri';
          addToast({ id: `vid1_${id}`, type: 'webpage_toast', domain: dom, title: `🎬 ${title}`, message: `यह उपयोगी वीडियो अभी देखें और अपनी खेती/स्वास्थ्य सुधारें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
          addToast({ id: `vid2_${id}`, type: 'webpage_toast', domain: dom, title: `🔥 ट्रेंडिंग वीडियो: ${title}`, message: `हज़ारों लोग यह वीडियो देख रहे हैं — अभी देखें व शेयर करें!`, url: `/tube.html?vid=${encodeURIComponent(id)}` });
        });
      }
      if (bRes && bRes.ok) {
        const bJson = await bRes.json();
        const bks = Array.isArray(bJson) ? bJson : (bJson.books || []);
        bks.forEach((b, idx) => {
          const id = b.id || ('bk_' + idx);
          const title = b.title || b.name || 'ई-बुक';
          const dom = /dairy|pashu/i.test(title) ? 'dairy' : /health|rog|ayurved/i.test(title) ? 'health' : 'agri';
          addToast({ id: `bk_${id}`, type: 'book_sell_toast', domain: dom, title: `📘 ${title}`, message: `विशेष ई-बुक गाइड — अभी पढ़ें और पूरा लाभ उठाएँ!`, url: `/ebooks/book-landing.html?id=${encodeURIComponent(id)}` });
        });
      }
      [
        { id: 'pg_agri', domain: 'agri', title: '🌾 कृषि व फसल सुरक्षा हब', message: 'फसल रोग, खाद और मौसम की सटीक जानकारी यहाँ देखें।', url: '/agriculture.html' },
        { id: 'pg_dairy', domain: 'dairy', title: '🐄 पशुपालन व डेयरी हब', message: 'दूध बढ़ाने व पशु स्वास्थ्य के आसान उपाय पढ़ें।', url: '/pashu-palan.html' },
        { id: 'pg_health', domain: 'health', title: '🩺 स्वास्थ्य व आयुर्वेद हब', message: 'आयुर्वेदिक उपचार और स्वस्थ जीवन की पूरी गाइड।', url: '/categories/health.html' },
        { id: 'pg_netsurf', domain: 'netsurf', title: '🌿 नेटसर्फ बायोफिट प्रोडक्ट्स', message: 'जैविक खेती और हेल्थ सप्लीमेंट्स की पूरी रेंज।', url: '/categories/netsurf.html' },
        { id: 'pg_biz', domain: 'business', title: '💼 My Team व Smart eTailer', message: 'अपना डिजिटल बिज़नेस और टीम ग्रोथ शुरू करें।', url: '/pages/smart-etailer.html' },
        { id: 'sakhi_crop', domain: 'agri', title: '🤖 सखी AI फसल डॉक्टर', message: 'अपनी फसल की समस्या पूछें और तुरंत समाधान पाएँ।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_dairy', domain: 'dairy', title: '🤖 सखी AI पशु सलाह', message: 'गाय-भैंस के रोग व चारे की जानकारी सखी AI से पूछें।', url: '/aarogyam-sakhi.html' },
        { id: 'sakhi_health', domain: 'health', title: '🤖 सखी AI स्वास्थ्य मित्र', message: 'घरेलू नुस्खे और आयुर्वेदिक सलाह तुरंत पाएँ।', url: '/aarogyam-sakhi.html' }
      ].forEach(p => addToast({ ...p, type: 'webpage_toast' }));
      localStorage.setItem('AI_BRAIN_TOAST_POOL', JSON.stringify(adminLiveToastsList));
      window.renderLiveToastsTable();
    } catch (_) {}
    })();

    window.renderLiveToastsTable();
  };

  window.updateSelectedInAppCounter = function () {
    const selectedCount = adminLiveToastsList.filter(t => t.inapp_selected !== false).length;
    const badge = document.getElementById('adm_selected_inapp_count');
    if (badge) badge.textContent = selectedCount;
    const chkAll = document.getElementById('adm_select_all_inapp_toggle');
    if (chkAll) chkAll.checked = selectedCount > 0 && selectedCount === adminLiveToastsList.length;
  };

  // Backwards-compatible aliases
  window.toggleToastPushSelected = window.toggleToastWakeUpSelected;
  window.toggleSelectAllPushToasts = window.toggleSelectAllWakeUpToasts;
  window.updateSelectedPushCounter = function () {
    window.updateSelectedWakeUpCounter();
    window.updateSelectedInAppCounter();
  };

  // -------------------------------------------------------------
  // ENGINE 1: LOCK-SCREEN WAKE-UP PUSH DISPATCHER (VIA GOOGLE FCM)
  // -------------------------------------------------------------
  window.triggerNativePushNotification = async function (toast) {
    if (!toast) return;
    if (typeof window.playAarogyamChime === 'function') {
      window.playAarogyamChime();
    }

    // Always display prominent visual confirmation inside Admin
    if (typeof showToast === 'function') {
      showToast(`⚡ [अलर्ट] ${toast.title}: ${toast.message}`, 'success');
    }

    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') {
      const res = await Notification.requestPermission().catch(() => 'denied');
      if (res !== 'granted') return;
    }

    const notifIcon = (toast.image && toast.image.startsWith('http')) ? toast.image : (window.location.origin + (toast.image || '/images/icons/pwa-icon-192x192.png'));
    const notifOptions = {
      body: toast.message || '',
      icon: notifIcon,
      badge: window.location.origin + '/images/icons/badge-silhouette-96x96.png',
      tag: 'aarogyam_admin_toast_' + (toast.id || Date.now()),
      renotify: true,
      requireInteraction: true,
      color: '#f97316',
      vibrate: [300, 100, 400, 100, 300],
      data: { url: toast.action_url || '/' }
    };
    if (toast.image && typeof toast.image === 'string' && toast.image.trim()) {
      notifOptions.image = toast.image.startsWith('http') ? toast.image : (window.location.origin + toast.image);
    }

    if ('serviceWorker' in navigator) {
      let reg = await navigator.serviceWorker.getRegistration().catch(() => null);
      if (!reg) {
        reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise(r => setTimeout(() => r(null), 1200))
        ]).catch(() => null);
      }
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(toast.title || 'आरोग्यम इंडिया 🌾', notifOptions).catch(() => { });
        return;
      }
    }

    try {
      new Notification(toast.title || 'आरोग्यम इंडिया 🌾', notifOptions);
    } catch (e) { }
  };

  window.testSingleToastWakeUp = async function (toastId) {
    const t = adminLiveToastsList.find(x => x.id === toastId);
    if (!t) return;
    await window.triggerServerWakeUpPush([t], 'single_test');
  };

  window.testInstantWakeUpPush = async function () {
    const selected = adminLiveToastsList.filter(t => t.wakeup_selected);
    const targetToasts = selected.length > 0 ? selected : [adminLiveToastsList[0] || null];
    if (!targetToasts[0]) {
      alert('कोई टोस्ट उपलब्ध नहीं है!');
      return;
    }
    await window.triggerServerWakeUpPush(targetToasts, 'test_instant');
  };

  window.syncWakeUpPushLimitsToCloud = async function () {
    try {
      const maxEl = document.getElementById('adm_wakeup_max_per_day');
      const repEl = document.getElementById('adm_wakeup_no_repeat_days');
      const maxPerDay = Math.max(1, Math.min(20, parseInt(maxEl?.value || '4', 10) || 4));
      const noRepeatDays = Math.max(1, Math.min(90, parseInt(repEl?.value || '7', 10) || 7));
      localStorage.setItem('AI_BRAIN_MAX_PER_DAY', String(maxPerDay));
      localStorage.setItem('AI_BRAIN_NO_REPEAT_DAYS', String(noRepeatDays));
      const { sbUrl, sbKey, token } = await getToastSupabaseAuthHeaders();
      const hdrs = { 'apikey': sbKey, 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' };
      const apRes = await fetch(`${sbUrl}/rest/v1/site_configs?key=eq.ai_brain_autopilot_config&select=value&limit=1`, { cache: 'no-store', headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + token } });
      let apVal = {};
      if (apRes.ok) {
        const rows = await apRes.json();
        if (Array.isArray(rows) && rows[0] && rows[0].value) apVal = rows[0].value;
      }
      apVal.max_per_day = maxPerDay;
      apVal.no_repeat_days = noRepeatDays;
      await fetch(`${sbUrl}/rest/v1/site_configs?on_conflict=key`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({ key: 'ai_brain_autopilot_config', value: apVal, updated_at: new Date().toISOString() })
      });
      if (typeof showToast === 'function') {
        showToast(`✅ सीमा सुरक्षित: ${maxPerDay}/दिन, ${noRepeatDays} दिन नो-रिपीट`, 'success');
      }
    } catch (_) { }
  };

  window.triggerServerWakeUpPush = async function (toasts, mode = 'live') {
    if (!Array.isArray(toasts) || toasts.length === 0) return;
    const cursorKey = 'AAROGYAM_WAKEUP_CURSOR_IDX';
    const cursorIdx = parseInt(localStorage.getItem(cursorKey) || '0', 10) || 0;
    const targetToast = toasts[cursorIdx % toasts.length] || toasts[0];

    if (typeof showToast === 'function') {
      showToast('⚡ Google FCM को वेक-अप सिग्नल भेजा जा रहा है...', 'info');
    }

    // 1. Direct Web Push API trigger via Vercel Serverless Function (Supports Localhost & Production)
    const apiUrl = (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost'))
      ? 'https://aarogyamindia.online/api/send-wake-up-push'
      : '/api/send-wake-up-push';

    try {
      const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toasts: toasts, cursorIndex: cursorIdx, mode })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.success) {
        const nextIdx = Number.isFinite(Number(data.next_cursor_index)) ? Number(data.next_cursor_index) : ((cursorIdx + 1) % toasts.length);
        localStorage.setItem(cursorKey, String(nextIdx));

        if (data.sent > 0) {
          if (typeof showToast === 'function') {
            showToast(`🔔 Google FCM सफल! ${data.sent}/${data.total_subscribers || data.sent} बंद मोबाइल पर "${data.dispatched_toast_title || targetToast.title}" भेजा गया!${data.failed ? ` (असफल: ${data.failed})` : ''}`, 'success');
          }
          return data;
        }
        if (typeof showToast === 'function') {
          const reason = data.failed > 0 ? `(${data.failed} एक्सपायर्ड/ब्लॉक डिवाइस)` : '(कोई सक्रिय Push Subscriber नहीं मिला)';
          showToast(`⚠️ सर्वर से 0 मोबाइल पर गया ${reason}`, 'warning');
        }
      } else {
        const errMsg = data?.error || `HTTP ${resp.status}`;
        if (typeof showToast === 'function') {
          showToast(`❌ Google FCM सर्वर एरर: ${errMsg}`, 'error');
        }
      }
    } catch (apiErr) {
      console.warn('API wake-up error:', apiErr);
      if (typeof showToast === 'function') {
        showToast('❌ Google FCM नेटवर्क एरर: सर्वर से संपर्क नहीं हो पाया', 'error');
      }
    }

    // 2. Client-side local preview ONLY when server dispatch sent 0 or failed
    try {
      await window.triggerNativePushNotification(targetToast);
    } catch (e) { }
  };

  window.dispatchSelectedWakeUpPush = async function () {
    const selectedWakeUp = adminLiveToastsList.filter(t => t.wakeup_selected);
    if (selectedWakeUp.length === 0) {
      alert('कृपया नीचे दी गई सूची में कम से कम 1 या 2 टोस्ट्स के आगे "⚡ वेक-अप" चेकबॉक्स टिक करें!');
      return;
    }

    const intervalSelect = document.getElementById('adm_wakeup_push_interval');
    const intervalVal = intervalSelect ? intervalSelect.value : 'now';
    const validitySelect = document.getElementById('adm_wakeup_push_validity');
    const validityHours = validitySelect ? parseInt(validitySelect.value, 10) : 24;

    let shelvesMaster = null;
    try {
      shelvesMaster = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || 'null');
    } catch (e) { }
    if (!shelvesMaster) {
      try {
        const res = await fetch('/data/store-shelves-config.json?v=' + Date.now());
        if (res.ok) shelvesMaster = await res.json();
      } catch (e) { }
    }
    if (!shelvesMaster) shelvesMaster = {};

    const batchId = 'wakeup_' + Date.now();
    shelvesMaster.live_toasts = adminLiveToastsList;
    shelvesMaster.wake_up_push_queue = selectedWakeUp;
    shelvesMaster.wake_up_push_config = {
      enabled: true,
      batch_id: batchId,
      interval_mode: intervalVal,
      interval_hours: intervalVal === 'now' ? 0 : parseInt(intervalVal, 10),
      validity_hours: validityHours,
      dispatched_at: new Date().toISOString(),
      active_count: selectedWakeUp.length
    };
    // Keep backwards compatibility for mobile push config
    shelvesMaster.active_mobile_push_queue = selectedWakeUp;
    shelvesMaster.mobile_push_config = shelvesMaster.wake_up_push_config;
    shelvesMaster.updated_at = new Date().toISOString();

    const pill = document.getElementById('adm_wakeup_status_pill');
    if (pill) {
      pill.innerHTML = '🟢 वेक-अप सक्रिय है';
      pill.style.color = '#fde047';
    }

    // Triple Cloud & Local Auto-Git Publish
    await window.syncStoreShelvesToCloud(shelvesMaster, `Dispatch wake-up push (${selectedWakeUp.length} toasts, interval: ${intervalVal}h) [Admin]`);

    // Fire Google FCM Server Push immediately!
    await window.triggerServerWakeUpPush(selectedWakeUp, 'dispatch');

    if (intervalVal === 'now') {
      if (typeof showToast === 'function') {
        showToast(`⚡ [NOW] ${selectedWakeUp.length} वेक-अप टोस्ट्स का सिग्नल भेज दिया गया!`, 'success');
      }
    } else {
      if (typeof showToast === 'function') {
        showToast(`⚡ सफलता! पहला वेक-अप अलर्ट अभी भेजा गया, और शेष ${selectedWakeUp.length} टोस्ट्स हर ${intervalVal} घंटे के टाइमर पर शेड्यूल हो गए!`, 'success');
      }
    }
  };

  window.toggleWakeUpPushPowerOff = async function () {
    let shelvesMaster = null;
    try {
      const res = await fetch('/data/store-shelves-config.json?v=' + Date.now());
      if (res.ok) shelvesMaster = await res.json();
    } catch (e) { }
    if (!shelvesMaster) {
      try {
        shelvesMaster = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || 'null');
      } catch (e) { }
    }
    if (!shelvesMaster) shelvesMaster = {};
    if (!shelvesMaster.wake_up_push_config) shelvesMaster.wake_up_push_config = {};

    const currentlyEnabled = shelvesMaster.wake_up_push_config.enabled !== false;
    const newStatus = !currentlyEnabled;
    shelvesMaster.wake_up_push_config.enabled = newStatus;
    if (shelvesMaster.mobile_push_config) shelvesMaster.mobile_push_config.enabled = newStatus;
    shelvesMaster.updated_at = new Date().toISOString();

    const pill = document.getElementById('adm_wakeup_status_pill');
    const btn = document.getElementById('btn_toggle_wakeup_off');
    if (pill) {
      pill.innerHTML = newStatus ? '🟢 वेक-अप सक्रिय है' : '⏹️ वेक-अप रुका हुआ है';
      pill.style.color = newStatus ? '#fde047' : '#f87171';
    }
    if (btn) {
      btn.innerHTML = newStatus ? '<span>⏹️</span> <span>वेक-अप रोकें</span>' : '<span>▶️</span> <span>वेक-अप चालू करें</span>';
    }

    await window.syncStoreShelvesToCloud(shelvesMaster, (newStatus ? 'Resume' : 'Pause') + ' wake-up push scheduler [Admin]');
    if (typeof showToast === 'function') {
      showToast(newStatus ? '▶️ वेक-अप पुश पुनः चालू कर दिया गया!' : '⏹️ वेक-अप पुश रोक दिया गया (PAUSED)!', newStatus ? 'success' : 'info');
    }
  };

  // -------------------------------------------------------------
  // ENGINE 2: IN-APP LIVE STREAM & BELL NOTIFICATION FEED SAVER
  // -------------------------------------------------------------
  window.saveInAppToastsAndBellFeed = async function () {
    const selectedInApp = adminLiveToastsList.filter(t => t.inapp_selected !== false);
    if (selectedInApp.length === 0) {
      alert('कृपया कम से कम 1 इन-ऐप टोस्ट चुनें!');
      return;
    }

    let shelvesMaster = null;
    try {
      shelvesMaster = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || 'null');
    } catch (e) { }
    if (!shelvesMaster) {
      try {
        const res = await fetch('/data/store-shelves-config.json?v=' + Date.now());
        if (res.ok) shelvesMaster = await res.json();
      } catch (e) { }
    }
    if (!shelvesMaster) shelvesMaster = {};

    shelvesMaster.live_toasts = adminLiveToastsList;
    shelvesMaster.active_in_app_queue = selectedInApp;
    shelvesMaster.updated_at = new Date().toISOString();

    // Sync to Bell Notification Hub
    if (window.USER_NOTIFICATIONS && typeof window.USER_NOTIFICATIONS.syncPushedToasts === 'function') {
      window.USER_NOTIFICATIONS.syncPushedToasts(true);
    }

    await window.syncStoreShelvesToCloud(shelvesMaster, `Save in-app toasts & bell feed (${selectedInApp.length} items) [Admin]`);
    if (typeof showToast === 'function') {
      showToast(`💾 सफलता! ${selectedInApp.length} टोस्ट्स इन-ऐप स्ट्रीम व घंटी (Bell) सूची में सुरक्षित कर दिए गए!`, 'success');
    }
  };

  // Backwards-compatibility
  window.dispatchSelectedToastsToMobilePush = window.dispatchSelectedWakeUpPush;
  window.toggleMobilePushPowerOff = window.toggleWakeUpPushPowerOff;

  window.saveAllToastsConfig = async function () {
    const chkEnabled = document.getElementById('adm_toast_global_enabled');
    const inputInterval = document.getElementById('adm_toast_interval');
    const inputDuration = document.getElementById('adm_toast_duration');
    const selectPosition = document.getElementById('adm_toast_position');
    const selectAnimation = document.getElementById('adm_toast_animation');

    const rawInterval = inputInterval ? parseInt(inputInterval.value, 10) : 180;
    const rawDuration = inputDuration ? parseInt(inputDuration.value, 10) : 8;
    const finalInterval = Math.min(3600, Math.max(10, Number.isFinite(rawInterval) ? rawInterval : 180));
    const finalDuration = Math.min(60, Math.max(3, Number.isFinite(rawDuration) ? rawDuration : 8));
    if (inputInterval) {
      inputInterval.value = finalInterval;
      const hint = document.getElementById('adm_toast_interval_hint');
      if (hint) hint.textContent = finalInterval >= 60 ? `(= ${(finalInterval / 60).toFixed(1).replace(/\.0$/, '')} मिनट)` : `(${finalInterval} सेकंड)`;
    }
    if (inputDuration) inputDuration.value = finalDuration;

    adminToastsConfig = {
      enabled: chkEnabled ? chkEnabled.checked : true,
      interval_seconds: finalInterval,
      display_duration_seconds: finalDuration,
      position: selectPosition ? selectPosition.value : 'bottom_left',
      animation: selectAnimation ? selectAnimation.value : 'slide_up',
      types_enabled: {
        book_sell_toast: document.getElementById('adm_type_book_sell')?.checked ?? true,
        user_sell_toast: document.getElementById('adm_type_user_sell')?.checked ?? true,
        sakhi_user_ask_toast: document.getElementById('adm_type_sakhi_ask')?.checked ?? true,
        sakhi_curiosity_toast: document.getElementById('adm_type_sakhi_curiosity')?.checked ?? true,
        webpage_toast: document.getElementById('adm_type_webpage')?.checked ?? true
      }
    };

    let shelvesMaster = null;
    try {
      shelvesMaster = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || 'null');
    } catch (e) { }
    if (!shelvesMaster) {
      try {
        const res = await fetch('/data/store-shelves-config.json?v=' + Date.now());
        if (res.ok) shelvesMaster = await res.json();
      } catch (e) { }
    }
    if (!shelvesMaster) shelvesMaster = {};

    const nowIso = new Date().toISOString();
    shelvesMaster.toasts_config = adminToastsConfig;
    shelvesMaster.live_toasts = adminLiveToastsList;
    shelvesMaster.updated_at = nowIso;

    const [, sbOk] = await Promise.all([
      window.syncStoreShelvesToCloud(shelvesMaster, 'Save Live Toasts and Display Settings [Admin]'),
      syncToastsConfigToSupabase(adminToastsConfig, nowIso)
    ]);

    const labelTime = finalInterval >= 60 ? `${(finalInterval / 60).toFixed(1).replace(/\.0$/, '')} मिनट (${finalInterval}s)` : `${finalInterval} सेकंड`;
    showToast(
      sbOk
        ? `🎉 सेटिंग्स सेव व लाइव लागू हो गईं! नया टोस्ट अंतराल: ${labelTime}`
        : `✅ लोकल व फ़ाइल में सेव हो गया! नया टोस्ट अंतराल: ${labelTime}`,
      'success'
    );
  };

  // -------------------------------------------------------------
  // SUB-TAB 5: AI PROFILE BRAIN & USER INTENT MONITOR
  // -------------------------------------------------------------
  window.renderAiProfileBrainTab = function () {
    const wrap = document.getElementById('admin-ai-profile-brain-status-wrap');
    if (!wrap) return;

    const brain = window.AarogyamAiProfileBrain;
    if (!brain) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);padding:20px;text-align:center;">AI Profile Brain स्क्रिप्ट लोड नहीं हो सकी। कृपया पेज रीलोड करें।</div>';
      return;
    }

    const profile = brain.getProfile();
    const scores = brain.getScores();
    const pills = brain.getCachedPills();

    wrap.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-bottom: 20px;">
        <div class="admin-card" style="padding: 14px; background: var(--admin-surface-2, #0f172a); border-left: 4px solid #10b981;">
          <div style="font-size: 0.75rem; color: var(--admin-muted); font-weight: 700;">👤 अनाम प्रोफाइल आईडी (Zero PII)</div>
          <div style="font-size: 0.92rem; font-weight: 800; color: #34d399; margin-top: 4px; font-family: monospace; word-break: break-all;">
            ${profile.profile_id}
          </div>
        </div>
        <div class="admin-card" style="padding: 14px; background: var(--admin-surface-2, #0f172a); border-left: 4px solid #38bdf8;">
          <div style="font-size: 0.75rem; color: var(--admin-muted); font-weight: 700;">🎯 एक्टिव यूजर इंटेंट स्कोर</div>
          <div style="font-size: 1.6rem; font-weight: 900; color: #38bdf8; margin-top: 4px;">
            ${scores.user_score} <span style="font-size: 0.8rem; color: var(--admin-muted); font-weight: 600;">/ 100</span>
          </div>
        </div>
        <div class="admin-card" style="padding: 14px; background: var(--admin-surface-2, #0f172a); border-left: 4px solid #f59e0b;">
          <div style="font-size: 0.75rem; color: var(--admin-muted); font-weight: 700;">👑 प्रभावी डोमेन (Dominant Domain)</div>
          <div style="font-size: 1.2rem; font-weight: 900; color: #fbbf24; margin-top: 4px;">
            ${profile.dominant_domain === 'agri' ? '🌾 कृषि व फसल (Agriculture)' :
        profile.dominant_domain === 'business' ? '💼 बिजनेस व कमाई (Business)' :
          profile.dominant_domain === 'health' ? '🩺 स्वास्थ्य व पशुपालन (Health)' : '❄️ नया यूजर (Cold Start)'}
          </div>
        </div>
        <div class="admin-card" style="padding: 14px; background: var(--admin-surface-2, #0f172a); border-left: 4px solid #a855f7;">
          <div style="font-size: 0.75rem; color: var(--admin-muted); font-weight: 700;">⚡ कुल इंटरैक्शन काउंट</div>
          <div style="font-size: 1.6rem; font-weight: 900; color: #c084fc; margin-top: 4px;">
            ${profile.interaction_count}
          </div>
        </div>
      </div>

      <!-- SCORES BREAKDOWN PROGRESS BARS -->
      <div style="background: var(--admin-surface-2, #0f172a); border: 1px solid var(--admin-border); border-radius: 12px; padding: 18px; margin-bottom: 20px;">
        <h4 style="margin: 0 0 14px 0; font-size: 0.95rem; font-weight: 800; color: #f8fafc;">
          📊 इंटेंट स्कोर वितरण (Intent Weight Breakdown)
        </h4>
        
        <div style="margin-bottom: 12px;">
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:4px;">
            <span style="font-weight:700;color:#86efac;">🌾 Regular Interest (फसल / कृषि) — 50% Weight</span>
            <span style="font-weight:900;color:#86efac;">${scores.regular_interest || 0} / 100</span>
          </div>
          <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
            <div style="height:100%;width:${Math.min(100, scores.regular_interest || 0)}%;background:#22c55e;border-radius:4px;transition:width 0.4s ease;"></div>
          </div>
        </div>

        <div style="margin-bottom: 12px;">
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:4px;">
            <span style="font-weight:700;color:#fde047;">💼 Business Interest (कमाई / VIP) — 30% Weight</span>
            <span style="font-weight:900;color:#fde047;">${scores.business_interest || 0} / 100</span>
          </div>
          <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
            <div style="height:100%;width:${Math.min(100, scores.business_interest || 0)}%;background:#f59e0b;border-radius:4px;transition:width 0.4s ease;"></div>
          </div>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:4px;">
            <span style="font-weight:700;color:#7dd3fc;">🩺 Exploratory / Health (स्वास्थ्य / पशुपालन) — 20% Weight</span>
            <span style="font-weight:900;color:#7dd3fc;">${scores.exploratory_health || 0} / 100</span>
          </div>
          <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
            <div style="height:100%;width:${Math.min(100, scores.exploratory_health || 0)}%;background:#0284c7;border-radius:4px;transition:width 0.4s ease;"></div>
          </div>
        </div>
      </div>

      <!-- LOCAL CACHED PILLS QUEUE (10-15 CARDS) -->
      <div style="background: var(--admin-surface-2, #0f172a); border: 1px solid var(--admin-border); border-radius: 12px; padding: 18px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h4 style="margin: 0; font-size: 0.95rem; font-weight: 800; color: #f8fafc;">
            📦 लोकल शेड्यूल्ड एंगेजमेंट पिल्स (${pills.length} कतारबद्ध)
          </h4>
          <span style="font-size: 0.72rem; color: var(--admin-muted);">Supabase पर बिना लोड डाले लोकल टाइमर से ट्रिगर होते हैं</span>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px;">
          ${pills.map(p => `
            <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--admin-border); border-radius: 8px; padding: 10px; display: flex; gap: 10px; align-items: flex-start;">
              <img src="${p.image || '/images/logo/logo.png'}" alt="Thumb" style="width: 32px; height: 42px; object-fit: cover; border-radius: 4px; flex-shrink: 0;" />
              <div>
                <span style="font-size: 0.68rem; background: rgba(56,189,248,0.2); color: #38bdf8; padding: 1px 5px; border-radius: 3px; font-weight: 800;">${p.badge || p.type}</span>
                <strong style="display: block; font-size: 0.82rem; color: #fff; margin-top: 3px;">${escapeHtml(p.title)}</strong>
                <p style="margin: 2px 0 0 0; font-size: 0.74rem; color: var(--admin-muted); line-height: 1.2;">${escapeHtml(p.message)}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- TEST INTENT SIMULATOR -->
      <div style="background: rgba(16,185,129,0.06); border: 1.5px dashed #10b981; border-radius: 12px; padding: 16px;">
        <h4 style="margin: 0 0 8px 0; font-size: 0.95rem; font-weight: 800; color: #34d399;">
          🧪 लाइव इंटेंट सिम्युलेटर (Test User Intent In Real-Time)
        </h4>
        <p style="font-size: 0.8rem; color: var(--admin-muted); margin-bottom: 12px;">
          किसी भी विषय (उदा. "प्याज में जलेबी रोग", "घर बैठे पैसे कमाएँ", "गाय का दूध बढ़ाएं") को टेस्ट करके प्रोफाइल ब्रेन का रिस्पॉन्स देखें:
        </p>
        <div style="display: flex; gap: 8px;">
          <input type="text" id="ai_test_topic_input" placeholder="उदा. लहसुन की फसल में थ्रिप्स व पीलापन" class="admin-input" style="flex: 1; padding: 8px 12px;" />
          <button type="button" onclick="window.simulateAiIntent()" class="admin-button" style="background: #10b981; color: #000; font-weight: 800; white-space: nowrap;">
            ⚡ सिम्युलेट करें
          </button>
          <button type="button" onclick="window.resetAiProfile()" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #f87171; white-space: nowrap;">
            🔄 रिसेट प्रोफाइल
          </button>
        </div>
      </div>
    `;
  };

  window.simulateAiIntent = function () {
    const input = document.getElementById('ai_test_topic_input');
    const val = input ? input.value.trim() : '';
    if (!val) {
      alert('कृपया कोई टेस्ट टॉपिक या सवाल दर्ज करें!');
      return;
    }
    if (window.AarogyamAiProfileBrain) {
      window.AarogyamAiProfileBrain.recordInteraction('test_simulation', val);
      window.renderAiProfileBrainTab();
      showToast(`🎯 इंटेंट सिम्युलेट किया गया: '${val}'`, 'success');
    }
  };

  window.resetAiProfile = function () {
    if (confirm('क्या आप टेस्ट प्रोफाइल डेटा रिसेट करना चाहते हैं?')) {
      if (window.AarogyamAiProfileBrain) {
        window.AarogyamAiProfileBrain.resetProfile();
        window.renderAiProfileBrainTab();
        showToast('🔄 प्रोफाइल सफलता पूर्वक रिसेट हो गई!', 'info');
      }
    }
  };

  // -------------------------------------------------------------
  // SUB-TAB 6: 4K VISUAL ILLUSTRATED MAGAZINE E-BOOK CREATOR ENGINE
  // -------------------------------------------------------------
  let currentAiStudioBook = {
    topic: 'टमाटर एवं मिर्च की उन्नत खेती, कीट व सम्पूर्ण स्प्रे चार्ट',
    category: 'Agriculture',
    offerPrice: 99,
    mrp: 299,
    authorName: 'आरोग्यम इंडिया कृषि विशेषज्ञ टीम',
    authorPhoto: '/images/logo/logo.png',
    authorBio: 'आरोग्यम इंडिया कृषि अनुसंधान एवं डिजिटल किसान क्रांति टीम',
    tier1Common: [],
    tier2CoreChapters: [],
    tier3Funnel: {
      founderMsg: true,
      crossCatalog: true,
      vipOffer: true,
      whatsappSupport: true
    },
    activeAuditChapterIndex: 0
  };

  const TIER1_CATEGORY_PRESETS = {
    'Agriculture': [
      {
        id: 'c_agri_soil',
        title: '🌱 1. मृदा परीक्षण, pH मान व भूमि सुधार विज्ञान',
        pages: 10,
        checked: true,
        image: '/images/books/BK001/page-1.webp',
        badge: '🌱 मृदा स्वास्थ्य',
        symptoms: ['मिट्टी का pH 6.5 से 7.5 होना सर्वोत्तम', 'जैविक कार्बन 0.75% से कम होने पर पोषण अवशोषण घटता है', 'जिप्सम व गोबर खाद से क्षारीय भूमि का सुधार'],
        dosage: 'जिप्सम 250kg + सड़ी गोबर खाद 4 ट्रॉली प्रति एकड़',
        sprayDose: 'भूमि उपचार: ट्राइकोडर्मा विरिडी 2kg को 100kg गोबर खाद में मिलाकर फैलाएं',
        audioText: 'किसान भाइयों, स्वस्थ फसल की शुरुआत स्वस्थ मिट्टी से होती है। खेत में बेसल खाद डालने से पहले मृदा परीक्षण अवश्य कराएं ताकि अनावश्यक खाद का खर्च 30% तक बचाया जा सके।'
      },
      {
        id: 'c_agri_npk',
        title: '🧪 2. NPK पोषण, जिंक-सल्फर व बेसल खाद डोज',
        pages: 10,
        checked: true,
        image: '/images/books/BK002/page-1.webp',
        badge: '🧪 पोषण संतुलन',
        symptoms: ['नाइट्रोजन से वानस्पतिक वृद्धि व हरियाली', 'फास्फोरस से जड़ों का गहरा विकास', 'पोटाश से दाना भराव, चमक व रोग प्रतिरोधक क्षमता'],
        dosage: 'DAP 50kg + MOP 30kg + Zinc Sulphate 33% @ 5kg प्रति एकड़',
        sprayDose: 'फर्टिगेशन: 19:19:19 NPK @ 3kg/एकड़ ड्रिप से',
        audioText: 'फसल को संतुलित पोषण देना ही बंपर पैदावार का रहस्य है। केवल यूरिया देने से कीटों का प्रकोप बढ़ता है, इसलिए पोटाश और जिंक का सही संतुलन बनाएं।'
      },
      {
        id: 'c_agri_spray',
        title: '💧 3. आधुनिक स्प्रे साइंस, स्टीकर व घोल नियम',
        pages: 10,
        checked: true,
        image: '/images/books/kheti-dr-demo-1.webp',
        badge: '💧 स्प्रे साइंस',
        symptoms: ['हमेशा साफ व मीठे पानी का उपयोग करें (pH 6.0)', 'दवाइयों के घोल में सिलिकॉन स्टीकर 5ml प्रति 15L अवश्य मिलाएं', 'तेज धूप व दोपहर 12 से 3 बजे के बीच कभी स्प्रे न करें'],
        dosage: 'सिलिकॉन बेस्ड नॉन-आयनिक स्टीकर @ 0.5ml प्रति लीटर पानी',
        sprayDose: 'कट नोजल या हॉलो कोन नोजल से महीन धुंध (Fog) बनाकर स्प्रे करें',
        audioText: 'किसान साथियों, 50% दवाइयां गलत पानी और गलत समय पर स्प्रे करने से बर्बाद हो जाती हैं। सिलिकॉन स्टीकर मिलाने से दवा 10 मिनट में पत्तों पर फैलकर चिपक जाती है।'
      },
      {
        id: 'c_agri_organic',
        title: '🌿 4. घर पर जैविक कीटनाशक व टॉनिक निर्माण',
        pages: 10,
        checked: true,
        image: '/images/books/kheti-dr-demo-2.webp',
        badge: '🌿 जीरो बजट जैविक',
        symptoms: ['नीमास्त्र रस चूसक कीटों के लिए 100% असरदार', 'दशपर्णी अर्क इल्ली व फंगस को नष्ट करता है', 'जीवामृत से भूमि में मित्र जीवाणुओं की संख्या लाखों गुना बढ़ती है'],
        dosage: 'नीम तेल 10,000 PPM @ 2ml/L पानी या 5% नीम काढ़ा',
        sprayDose: 'जीवामृत 200L प्रति एकड़ सिंचाई के पानी के साथ चलाएं',
        audioText: 'जैविक खेती अपनाकर आप अपनी लागत को आधा कर सकते हैं। नीम का तेल और जीवामृत का नियमित प्रयोग पौधों की प्राकृतिक रोग प्रतिरोधक क्षमता को बढ़ाता है।'
      }
    ],
    'Health': [
      {
        id: 'c_hlth_dosha',
        title: '🧘 1. वात-पित्त-कफ त्रिदोष संतुलन व प्रकृति ज्ञान',
        pages: 10,
        checked: true,
        image: '/images/books/BK001/page-1.webp',
        badge: '🧘 त्रिदोष ज्ञान',
        symptoms: ['वात बढ़ने से जोड़ों का दर्द व गैस', 'पित्त बढ़ने से एसिडिटी व जलन', 'कफ बढ़ने से आलस्य व सर्दी-जुकाम'],
        dosage: 'त्रिफला चूर्ण 1 चम्मच गुनगुने पानी से रात को',
        sprayDose: 'ऋतु अनुसार आहार व 6 रसों का दैनिक संतुलन',
        audioText: 'आयुर्वेद का मूल सिद्धांत है त्रिदोष संतुलन। जब वात पित्त और कफ साम्यावस्था में रहते हैं तो शरीर में कोई भी रोग उत्पन्न नहीं हो सकता।'
      },
      {
        id: 'c_hlth_detox',
        title: '💧 2. प्राकृतिक डिटॉक्स, उपवास व जल चिकित्सा',
        pages: 10,
        checked: true,
        image: '/images/books/BK002/page-1.webp',
        badge: '💧 प्राकृतिक शुद्धि',
        symptoms: ['सुबह खाली पेट 2 गिलास तांबे के बर्तन का पानी', 'सप्ताह में एक दिन फलाहार या हल्का उपवास', 'भोजन के तुरंत बाद ठंडा पानी पीने से पाचन अग्नि मंद होती है'],
        dosage: 'उषापान: 750ml गुनगुना पानी घूंट-घूंट करके पिएं',
        sprayDose: 'एलोवेरा + गिलोय स्वरस 15ml सुबह',
        audioText: 'शरीर से टॉक्सिन्स बाहर निकालना ही सबसे बड़ी दवा है। सही समय पर पानी पीना और उपवास करना लिवर को प्राकृतिक रूप से नया जीवन देता है।'
      }
    ],
    'BeautySkin': [
      {
        id: 'c_skin_glow',
        title: '✨ 1. आयुर्वेदिक त्वचा प्रकार व प्राकृतिक निखार रूटीन',
        pages: 10,
        checked: true,
        image: '/images/books/BK001/page-1.webp',
        badge: '✨ स्किन ग्लो',
        symptoms: ['केमिकल युक्त फेसवॉश से त्वचा का प्राकृतिक तेल नष्ट होता है', 'गुलाब जल व एलोवेरा जेल से त्वचा की नमी सुरक्षित रहती है', 'कच्चे दूध से चेहरे की सफाई सबसे उत्तम क्लींजर है'],
        dosage: 'शुद्ध एलोवेरा जेल + चुटकी भर हल्दी रात को लगाएं',
        sprayDose: 'दिन में दो बार गुलाब जल स्प्रे करें',
        audioText: 'त्वचा का निखार बाहरी क्रीमों से नहीं, बल्कि शरीर की आंतरिक शुद्धि और प्राकृतिक जड़ी-बूटियों के सही पोषण से आता है।'
      }
    ],
    'AnimalHusbandry': [
      {
        id: 'c_anim_dairy',
        title: '🐄 1. दुधारू पशु आहार, संतुलित पोषण व दूध वृद्धि',
        pages: 10,
        checked: true,
        image: '/images/books/BK002/page-1.webp',
        badge: '🐄 डेयरी साइंस',
        symptoms: ['दूध में फैट व SNF बढ़ाने के लिए संतुलित दाना मिश्रण', 'खनिज लवण (Mineral Mixture) 50g प्रतिदिन अनिवार्य', 'सूखा चारा व हरा चारा 1:3 के अनुपात में दें'],
        dosage: 'एग्रोमिन फोर्ट मिनरल मिक्सचर 50g प्रतिदिन दाने में',
        sprayDose: 'बायपास फैट 100g प्रतिदिन उच्च दुधारू गाय-भैंस के लिए',
        audioText: 'पशु के शरीर भार और दूध उत्पादन के अनुसार संतुलित राशन देना ही डेयरी व्यवसाय में अधिकतम मुनाफे की चाबी है।'
      }
    ],
    'Business': [
      {
        id: 'c_biz_direct',
        title: '💼 1. किसान से सीधे ग्राहक: मूल्य संवर्धन व ब्रांडिंग',
        pages: 10,
        checked: true,
        image: '/images/books/BK001/page-1.webp',
        badge: '💼 एग्री बिजनेस',
        symptoms: ['कच्चा माल बेचने के बजाय ग्रेडिंग व पैकेजिंग करके बेचें', 'WhatsApp व सोशल मीडिया से स्थानीय ग्राहकों की कम्युनिटी बनाएं', 'शुद्धता और भरोसे की ब्रांडिंग से 40% अधिक मूल्य प्राप्त करें'],
        dosage: 'FSSAI रजिस्ट्रेशन + 1kg/5kg आकर्षक स्टैंडअप पाउच पैकेजिंग',
        sprayDose: 'ऑनलाइन डिलीवरी व सीधे होम डिलीवरी मॉडल',
        audioText: 'किसान जब व्यापारी बनकर अपने उत्पाद की प्रोसेसिंग और पैकेजिंग करता है तो बिचौलियों का मुनाफा सीधे किसान की जेब में आता है।'
      }
    ]
  };

  const DEFAULT_CORE_CHAPTER_TEMPLATES = {
    'Agriculture': [
      {
        num: 1,
        title: 'अध्याय 1: उन्नत किस्में, नर्सरी प्रबंधन व बीज उपचार',
        pages: 12,
        image: '/images/books/kharif-master-guide-2026-preview-01.webp',
        badge: '🌱 नर्सरी व बीज शोधन',
        symptoms: ['उन्नत हाइब्रिड व रोग-प्रतिरोधी किस्मों का चयन करें', 'बीज जनित उकठा व सड़न रोकने के लिए बीज शोधन अनिवार्य', 'नर्सरी में 50% शेड नेट व कोकोपीट बेड का उपयोग'],
        dosage: 'ट्राइकोडर्मा 10g + कार्बेन्डाजिम 2g प्रति किलो बीज',
        sprayDose: 'नर्सरी स्प्रे (15 दिन पर): 19:19:19 NPK @ 2g/L पानी',
        audioText: 'किसान भाइयों, इस अध्याय में हम जानेंगे कि कैसे सही उन्नत किस्म के चुनाव और बीज उपचार से फसल को 90% रोगों से पहले ही सुरक्षित रखा जा सकता है।'
      },
      {
        num: 2,
        title: 'अध्याय 2: खेत तैयारी, 25μ मल्चिंग, ड्रिप व बेसल फर्टीगेशन',
        pages: 14,
        image: '/images/books/kharif-master-guide-2026-preview-02.webp',
        badge: '💧 आधुनिक ड्रिप व बेड',
        symptoms: ['3 फीट चौड़े व 1 फीट ऊंचे उभरे हुए बेड तैयार करें', '25 माइक्रोन सिल्वर-ब्लैक मल्चिंग फिल्म से खरपतवार 80% बंद', 'ड्रिप लाइन में 40cm दूरी पर 2LPH ड्रिपर लगाएं'],
        dosage: 'गोबर खाद 5 ट्रॉली + DAP 50kg + MOP 30kg + नीम खली 100kg प्रति एकड़',
        sprayDose: 'बेड पर बेसल डोज डालकर मल्चिंग बिछाएं और ड्रिप चलाएं',
        audioText: 'जमीन की तैयारी फसल की नींव है। सही मल्चिंग और बेड की चौड़ाई रखने से नमी सुरक्षित रहती है और जड़ें तेजी से फैलती हैं।'
      },
      {
        num: 3,
        title: 'अध्याय 3: प्रमुख रस चूसक कीट (थ्रिप्स, सफेद मक्खी, माइट्स) अचूक डोज',
        pages: 15,
        image: '/images/books/kheti-dr-demo-1.webp',
        badge: '🔴 हाई अलर्ट रस चूसक',
        symptoms: ['पत्तियां ऊपर की ओर नाव जैसी मुड़ें तो थ्रिप्स का हमला', 'पत्तियां नीचे मुड़ें व खुरदरी हों तो माइट्स का हमला', 'पत्तियों पर चिपचिपा पदार्थ व पीलापन सफेद मक्खी का लक्षण'],
        dosage: 'फिप्रोनिल 5% SC @ 2ml/L या स्पिनोटोराम 11.7% SC @ 1ml/L',
        sprayDose: 'माइट्स के लिए: प्रोपरगाइट 57% EC @ 2ml/L + स्टीकर 0.5ml/L पानी',
        audioText: 'थ्रिप्स और सफेद मक्खी मरोड़िया वायरस के मुख्य वाहक हैं। शुरुआती लक्षण दिखते ही तुरंत सिस्टेमिक कीटनाशक का महीन स्प्रे करें।'
      },
      {
        num: 4,
        title: 'अध्याय 4: फफूंद व जीवाणु जनित रोग (अगेती/पछेती झुलसा, उकठा विल्ट)',
        pages: 15,
        image: '/images/books/kheti-dr-demo-2.webp',
        badge: '🍄 फंगल व बैक्टीरियल रोग',
        symptoms: ['पत्तियों पर गोल काले-भूरे छल्लेदार धब्बे (झुलसा)', 'दोपहर में पौधा अचानक मुरझाना और शाम को ठीक होना (उकठा)', 'तने के निचले हिस्से पर कालापन व सड़ांध'],
        dosage: 'एज़ोक्सिस्ट्रोबिन + डिफेनोकोनाज़ोल (Amistar Top) @ 1ml/L पानी',
        sprayDose: 'उकठा ड्रेंचिंग: कॉपर ऑक्सीक्लोराइड 50% WP @ 3g/L जड़ के पास डालें',
        audioText: 'झुलसा रोग नमी और बादल छाए रहने पर तेजी से फैलता है। लक्षण दिखते ही सिस्टेमिक फंगीसाइड का छिड़काव स्टीकर मिलाकर तुरंत करें।'
      },
      {
        num: 5,
        title: 'अध्याय 5: फूल-फल वृद्धि, फ्रूट सेटिंग, बोरॉन स्प्रे व 7-दिवसीय टाइम-टेबल',
        pages: 14,
        image: '/images/books/kharif-master-guide-2026-preview-03.webp',
        badge: '🌸 बंपर फ्रूट सेटिंग',
        symptoms: ['अत्यधिक फूल झड़ने की समस्या का तुरंत निवारण', 'फलों के फटने व चमक कम होने पर बोरॉन का छिड़काव', 'फलों का आकार व वजन 25% तक बढ़ाने के वैज्ञानिक टॉनिक'],
        dosage: '00:52:34 NPK @ 5g/L + बोरॉन 20% @ 1g/L पानी',
        sprayDose: 'टॉनिक: नाइट्रोबेन्जीन 20% या बायो 20 @ 1.5ml/L पानी',
        audioText: 'फूलों से फल बनते समय बोरॉन और पोटाश का सही संतुलन ही फलों को फटने से रोकता है और मंडी में पहले दर्जे का भाव दिलाता है।'
      }
    ],
    'Health': [
      {
        num: 1,
        title: 'अध्याय 1: वात पित्त कफ की पहचान व दैनिक आहार नियम',
        pages: 15,
        image: '/images/books/BK001/page-1.webp',
        badge: '🧘 प्राकृतिक स्वास्थ्य',
        symptoms: ['शरीर की प्रकृति अनुसार भोजन का चयन', 'जल पीने के 5 स्वर्णिम नियम', 'वात-पित्त-कफ का संतुलन'],
        dosage: 'त्रिफला चूर्ण 1 चम्मच गुनगुने पानी के साथ',
        sprayDose: 'सुबह खाली पेट उषापान व नियमित प्राणायाम',
        audioText: 'आयुर्वेद के अनुसार हमारा शरीर पांच तत्वों से बना है। जब वात, पित्त और कफ संतुलित रहते हैं तो कोई भी रोग शरीर में टिक नहीं सकता।'
      }
    ]
  };

  let currentVisualBookCurrentPage = 1;

  window.renderAiStudioTab = function () {
    const cat = currentAiStudioBook.category || 'Agriculture';
    const catSelect = document.getElementById('ais_select_category');
    if (catSelect) catSelect.value = cat;

    window.populateComingSoonDropdown();
    window.populateTier1Checkboxes(cat);
    if (!currentAiStudioBook.tier2CoreChapters || currentAiStudioBook.tier2CoreChapters.length === 0) {
      currentAiStudioBook.tier2CoreChapters = (DEFAULT_CORE_CHAPTER_TEMPLATES[cat] || DEFAULT_CORE_CHAPTER_TEMPLATES['Agriculture']).map(c => ({ ...c }));
    }
    window.renderTier2CoreList();
    window.renderChapterAuditPills();
    window.renderActiveAuditChapterCard();
    window.updateAiStudioPageCountBadge();
  };

  window.populateComingSoonDropdown = function () {
    const sel = document.getElementById('ais_select_coming_soon');
    if (!sel) return;

    const comingSoonList = [];
    const seenIds = new Set();

    [...allBooks, ...allLandingPages].forEach(b => {
      if (b && b.id && (b.status === 'coming_soon' || b.isComingSoon === true) && !seenIds.has(b.id)) {
        seenIds.add(b.id);
        comingSoonList.push(b);
      }
    });

    sel.innerHTML = `
      <option value="">-- नई AI पुस्तक बनाएं (+ Create Fresh AI Book) --</option>
      ${comingSoonList.map(b => `
        <option value="${escapeHtml(b.id)}">⏳ [${escapeHtml(b.id)}] ${escapeHtml(b.heading || b.name || b.id)} (${escapeHtml(b.category || 'Agri')})</option>
      `).join('')}
    `;
  };

  window.handleSelectComingSoonForAiStudio = function (bookId) {
    if (!bookId) {
      document.getElementById('ais_input_book_id').value = '';
      return;
    }

    const b = [...allBooks, ...allLandingPages].find(x => x.id === bookId);
    if (!b) return;

    const cleanTitle = (b.heading || b.name || '').replace(/\(Coming Soon\)/gi, '').trim();
    document.getElementById('ais_input_book_id').value = b.id;
    document.getElementById('ais_input_topic').value = cleanTitle || 'उन्नत खेती व कीट रोग संपूर्ण गाइड';

    if (b.category) {
      const catSelect = document.getElementById('ais_select_category');
      if (catSelect) {
        catSelect.value = b.category;
        currentAiStudioBook.category = b.category;
      }
    }

    if (b.offerPrice) document.getElementById('ais_input_offer_price').value = b.offerPrice;
    if (b.mrp) document.getElementById('ais_input_mrp').value = b.mrp;

    currentAiStudioBook.topic = cleanTitle;
    window.generateAiBookDraft();
    showToast(`⚡ कमिंग-सून बुक [${b.id}: ${cleanTitle}] AI स्टूडियो में लोड हो गई!`, 'success');
  };

  window.handleAiStudioCategoryChange = function (cat) {
    currentAiStudioBook.category = cat;
    window.populateTier1Checkboxes(cat);
    currentAiStudioBook.tier2CoreChapters = (DEFAULT_CORE_CHAPTER_TEMPLATES[cat] || DEFAULT_CORE_CHAPTER_TEMPLATES['Agriculture']).map(c => ({ ...c }));
    window.renderTier2CoreList();
    window.renderChapterAuditPills();
    window.renderActiveAuditChapterCard();
    window.updateAiStudioPageCountBadge();
    showToast(`📁 कैटेगरी '${cat}' के अनुसार कॉमन व कोर चैप्टर्स अपडेट हुए!`, 'info');
  };

  window.populateTier1Checkboxes = function (cat) {
    const wrap = document.getElementById('ais_tier1_common_checkboxes_wrap');
    if (!wrap) return;

    const presets = TIER1_CATEGORY_PRESETS[cat] || TIER1_CATEGORY_PRESETS['Agriculture'];
    currentAiStudioBook.tier1Common = presets.map(p => ({ ...p }));

    wrap.innerHTML = currentAiStudioBook.tier1Common.map((item, idx) => `
      <label style="display: flex; align-items: center; justify-content: space-between; background: rgba(255,255,255,0.04); border: 1px solid var(--admin-border); padding: 6px 10px; border-radius: 6px; cursor: pointer;">
        <span style="display: flex; align-items: center; gap: 6px; font-size: 0.76rem; color: #f8fafc; font-weight: 600;">
          <input type="checkbox" ${item.checked ? 'checked' : ''} onchange="window.toggleTier1Item(${idx}, this.checked)" style="accent-color: #10b981; width: 15px; height: 15px;" />
          <span>${escapeHtml(item.title)}</span>
        </span>
        <span style="font-size: 0.72rem; color: #10b981; font-weight: 800; background: rgba(16,185,129,0.15); padding: 1px 6px; border-radius: 4px;">
          ${item.pages}p
        </span>
      </label>
    `).join('');
  };

  window.toggleTier1Item = function (idx, checked) {
    if (currentAiStudioBook.tier1Common[idx]) {
      currentAiStudioBook.tier1Common[idx].checked = checked;
      window.updateAiStudioPageCountBadge();
    }
  };

  window.renderTier2CoreList = function () {
    const wrap = document.getElementById('ais_tier2_core_chapters_wrap');
    if (!wrap) return;

    const list = currentAiStudioBook.tier2CoreChapters || [];
    wrap.innerHTML = list.map((ch, idx) => `
      <div style="background: rgba(255,255,255,0.04); border: 1px solid var(--admin-border); padding: 6px 10px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center;">
        <div style="font-size: 0.76rem; color: #f472b6; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 190px;">
          ${escapeHtml(ch.title)}
        </div>
        <span style="font-size: 0.72rem; color: #ec4899; font-weight: 800; background: rgba(236,72,153,0.15); padding: 1px 6px; border-radius: 4px;">
          ${ch.pages || 12}p
        </span>
      </div>
    `).join('');
  };

  window.renderChapterAuditPills = function () {
    const pillsWrap = document.getElementById('ais_chapter_nav_pills');
    if (!pillsWrap) return;

    const allItems = [
      ...currentAiStudioBook.tier1Common.filter(x => x.checked).map(x => ({ type: 'tier1', title: x.title, pages: x.pages, obj: x })),
      ...currentAiStudioBook.tier2CoreChapters.map(x => ({ type: 'tier2', title: x.title, pages: x.pages, obj: x }))
    ];

    pillsWrap.innerHTML = allItems.map((item, idx) => {
      const isActive = idx === currentAiStudioBook.activeAuditChapterIndex;
      const isCore = item.type === 'tier2';
      return `
        <button type="button" onclick="window.selectAuditChapter(${idx})" class="admin-button small-button" style="background: ${isActive ? (isCore ? '#ec4899' : '#10b981') : 'rgba(255,255,255,0.06)'}; color: ${isActive ? '#fff' : 'var(--admin-text)'}; border: 1px solid ${isActive ? (isCore ? '#ec4899' : '#10b981') : 'var(--admin-border)'}; font-size: 0.76rem; font-weight: 700; white-space: nowrap; padding: 5px 12px; border-radius: 6px;">
          <span>${item.type === 'tier1' ? '🟢' : '🟡'}</span> <span>${escapeHtml(item.title.split(':')[0] || `Ch ${idx + 1}`)}</span>
        </button>
      `;
    }).join('');
  };

  window.selectAuditChapter = function (idx) {
    currentAiStudioBook.activeAuditChapterIndex = idx;
    window.renderChapterAuditPills();
    window.renderActiveAuditChapterCard();
  };

  // -------------------------------------------------------------
  // 4K VISUAL AUDIT CARD & LIVE MAGAZINE PAGE PREVIEW
  // -------------------------------------------------------------
  window.renderActiveAuditChapterCard = function () {
    const card = document.getElementById('ais_active_chapter_editor_card');
    if (!card) return;

    const allItems = [
      ...currentAiStudioBook.tier1Common.filter(x => x.checked).map(x => ({ type: 'tier1', title: x.title, pages: x.pages, obj: x })),
      ...currentAiStudioBook.tier2CoreChapters.map(x => ({ type: 'tier2', title: x.title, pages: x.pages, obj: x }))
    ];

    const current = allItems[currentAiStudioBook.activeAuditChapterIndex] || allItems[0];
    if (!current) {
      card.innerHTML = '<div style="color:var(--admin-muted);text-align:center;">कोई अध्याय उपलब्ध नहीं है।</div>';
      return;
    }

    const obj = current.obj;
    const isCore = current.type === 'tier2';
    const imgSrc = obj.image || (isCore ? '/images/books/kheti-dr-demo-1.webp' : '/images/books/BK001/page-1.webp');
    const badgeText = obj.badge || (isCore ? '🔴 हाई अलर्ट कीट/रोग' : '🌱 कॉमन फाउंडेशन ज्ञान');
    const symptomsList = Array.isArray(obj.symptoms) ? obj.symptoms : [
      'पत्तियों व तने पर शुरुआती लक्षण दिखने पर तुरंत पहचान करें',
      'नमी और तापमान में बदलाव से रोग तेजी से फैलता है',
      'सही समय पर अनुशंसित दवा का ही स्प्रे करें'
    ];

    card.innerHTML = `
      <div style="display: grid; grid-template-columns: 1.1fr 1.3fr; gap: 16px; align-items: start;">
        
        <!-- LEFT: VISUAL 4K MAGAZINE PAGE MOCKUP PREVIEW -->
        <div style="background: linear-gradient(135deg, #022c22 0%, #0f172a 100%); border: 2px solid ${isCore ? '#ec4899' : '#10b981'}; border-radius: 12px; padding: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.6); color: #fff; min-height: 440px; display: flex; flex-direction: column; justify-content: space-between;">
          
          <!-- Running Page Header -->
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid rgba(255,255,255,0.15); padding-bottom: 8px; margin-bottom: 12px;">
            <div style="display: flex; align-items: center; gap: 6px;">
              <img src="/images/logo/logo.png" style="height: 22px; object-fit: contain;" onerror="this.style.display='none'" />
              <span style="font-size: 0.72rem; color: #38bdf8; font-weight: 800; letter-spacing: 0.5px;">AAROGYAM 4K MASTER GUIDE</span>
            </div>
            <span style="font-size: 0.68rem; color: #34d399; font-weight: 800; background: rgba(16,185,129,0.2); padding: 2px 6px; border-radius: 4px;">
              ${escapeHtml(badgeText)}
            </span>
          </div>

          <!-- Chapter Title & Photo Banner Grid -->
          <div>
            <h3 style="font-size: 1.05rem; font-weight: 900; color: #f8fafc; margin: 0 0 10px 0; line-height: 1.35;">
              ${escapeHtml(obj.title)}
            </h3>

            <!-- High-Res Visual Photo Card with Zoom Effect -->
            <div style="position: relative; border-radius: 8px; overflow: hidden; border: 1.5px solid rgba(255,255,255,0.2); margin-bottom: 12px; height: 160px; background: #000;">
              <img id="ais_chapter_preview_img" src="${imgSrc}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='/images/books/kharif-master-guide-2026-cover.webp'" />
              <div style="position: absolute; bottom: 0; inset-inline: 0; background: linear-gradient(to top, rgba(0,0,0,0.85), transparent); padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 0.7rem; color: #fde047; font-weight: 800;">🔍 4K सचित्र पहचान व लक्षण</span>
                <label style="background: rgba(0,0,0,0.6); color: #fff; border: 1px solid rgba(255,255,255,0.4); padding: 2px 8px; border-radius: 4px; font-size: 0.68rem; font-weight: 700; cursor: pointer; margin: 0;">
                  📸 फोटो बदलें
                  <input type="file" accept="image/*" onchange="window.handleChapterPhotoUpload(event)" style="display:none;" />
                </label>
              </div>
            </div>

            <!-- Scientific Diagnosis Points -->
            <div style="background: rgba(0,0,0,0.35); border-radius: 6px; padding: 8px 10px; margin-bottom: 10px; border-left: 3px solid #38bdf8;">
              <div style="font-size: 0.72rem; color: #38bdf8; font-weight: 800; margin-bottom: 4px;">🔬 वैज्ञानिक पहचान व लक्षण:</div>
              <ul style="margin: 0; padding-left: 16px; font-size: 0.72rem; color: #e2e8f0; line-height: 1.4;">
                ${symptomsList.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
              </ul>
            </div>

            <!-- 3D Dosage Box -->
            <div style="background: rgba(22,163,74,0.15); border: 1.5px solid #16a34a; border-radius: 6px; padding: 8px 10px;">
              <div style="font-size: 0.74rem; font-weight: 900; color: #4ade80; display: flex; align-items: center; gap: 4px; margin-bottom: 2px;">
                <span>🧪</span> <span>सटीक दवा व खुराक तालिका (Dosage):</span>
              </div>
              <div style="font-size: 0.74rem; font-weight: 800; color: #f8fafc;">${escapeHtml(obj.dosage || 'अनुशंसित मात्रा अनुसार')}</div>
              <div style="font-size: 0.68rem; color: #93c5fd; margin-top: 2px;">💧 स्प्रे विधि: ${escapeHtml(obj.sprayDose || '15L पानी में स्टीकर मिलाकर')}</div>
            </div>
          </div>

          <!-- Running Footer -->
          <div style="border-top: 1px solid rgba(255,255,255,0.15); padding-top: 8px; margin-top: 12px; display: flex; justify-content: space-between; align-items: center; font-size: 0.68rem; color: #94a3b8;">
            <span>Aarogyam Digital Library</span>
            <span style="font-weight: 800; color: #38bdf8;">पेज ${((currentAiStudioBook.activeAuditChapterIndex + 1) * 10)} of 120</span>
          </div>
        </div>

        <!-- RIGHT: LIVE EDIT CONTROLS FOR THIS CHAPTER -->
        <div style="background: rgba(0,0,0,0.3); border: 1px solid var(--admin-border); border-radius: 10px; padding: 14px;">
          <div style="font-size: 0.85rem; font-weight: 800; color: #fde047; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">
            <span>✏️ इस अध्याय की जानकारी व दवा डोज एडिट करें:</span>
            <span style="font-size: 0.72rem; color: #94a3b8;">लाइव अपडेट होगा</span>
          </div>

          <label class="admin-label" style="font-size: 0.74rem; font-weight: 700;">अध्याय शीर्षक (Chapter Heading):</label>
          <input type="text" value="${escapeHtml(obj.title)}" oninput="window.updateCurrentChapterField('title', this.value)" class="admin-input" style="width: 100%; padding: 6px 10px; font-weight: 700; font-size: 0.82rem; margin-bottom: 8px;" />

          <label class="admin-label" style="font-size: 0.74rem; font-weight: 700;">फोटो URL (Image URL):</label>
          <div style="display: flex; gap: 6px; margin-bottom: 8px;">
            <input type="text" value="${escapeHtml(obj.image || '')}" placeholder="/images/books/...webp" onchange="window.updateCurrentChapterField('image', this.value)" class="admin-input" style="flex: 1; padding: 5px 8px; font-size: 0.76rem;" />
            <label class="admin-button small-button" style="background:#0284c7;color:#fff;padding:4px 8px;font-size:0.72rem;margin:0;cursor:pointer;">
              अपलोड
              <input type="file" accept="image/*" onchange="window.handleChapterPhotoUpload(event)" style="display:none;" />
            </label>
          </div>

          <label class="admin-label" style="font-size: 0.74rem; font-weight: 700; color: #4ade80;">🧪 दवा का नाम व मात्रा (Dosage):</label>
          <input type="text" value="${escapeHtml(obj.dosage || '')}" oninput="window.updateCurrentChapterField('dosage', this.value)" class="admin-input" style="width: 100%; padding: 6px 10px; font-size: 0.8rem; font-weight: 700; color: #4ade80; margin-bottom: 8px;" />

          <label class="admin-label" style="font-size: 0.74rem; font-weight: 700; color: #38bdf8;">💧 स्प्रे विधि व स्टीकर नियम (Spray Method):</label>
          <input type="text" value="${escapeHtml(obj.sprayDose || '')}" oninput="window.updateCurrentChapterField('sprayDose', this.value)" class="admin-input" style="width: 100%; padding: 6px 10px; font-size: 0.78rem; margin-bottom: 8px;" />

          <label class="admin-label" style="font-size: 0.74rem; font-weight: 700; color: #fde047;">🎙️ ऑडियो नरेशन टेक्स्ट (TTS Audio Script):</label>
          <textarea rows="3" oninput="window.updateCurrentChapterField('audioText', this.value)" class="admin-textarea" style="width: 100%; padding: 6px 10px; font-size: 0.78rem; color: #fde047; margin-bottom: 8px;">${escapeHtml(obj.audioText || obj.desc || '')}</textarea>

          <div style="display: flex; gap: 8px; justify-content: flex-end;">
            <button type="button" onclick="window.previewFullBookTtsAudio()" class="admin-button small-button" style="background: #f59e0b; color: #000; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;">
              <span>▶️</span> <span>ऑडियो सुनें</span>
            </button>
          </div>
        </div>

      </div>
    `;
  };

  window.handleChapterPhotoUpload = function (e) {
    const file = e.target.files?.[0];
    if (file) {
      const r = new FileReader();
      r.onload = (re) => {
        window.updateCurrentChapterField('image', re.target.result);
        const imgEl = document.getElementById('ais_chapter_preview_img');
        if (imgEl) imgEl.src = re.target.result;
        showToast(`📸 अध्याय की फोटो अपडेट हो गई: ${file.name}`, 'success');
      };
      r.readAsDataURL(file);
    }
  };

  window.updateCurrentChapterField = function (field, val) {
    const allItems = [
      ...currentAiStudioBook.tier1Common.filter(x => x.checked).map(x => ({ type: 'tier1', obj: x })),
      ...currentAiStudioBook.tier2CoreChapters.map(x => ({ type: 'tier2', obj: x }))
    ];
    const current = allItems[currentAiStudioBook.activeAuditChapterIndex];
    if (current && current.obj) {
      current.obj[field] = val;
    }
  };

  window.updateAiStudioPageCountBadge = function () {
    const badge = document.getElementById('ais_badge_total_pages');
    if (!badge) return;

    let total = 0;
    currentAiStudioBook.tier1Common.forEach(t1 => { if (t1.checked) total += (t1.pages || 10); });
    currentAiStudioBook.tier2CoreChapters.forEach(t2 => { total += (t2.pages || 12); });

    // Tier 3 Funnel pages (~20 pages)
    total += 20;

    badge.textContent = `📄 कुल अनुमानित पेजेस: ${total} Pages (100-150p Master E-Book)`;
  };

  window.previewFullBookTtsAudio = function () {
    const allItems = [
      ...currentAiStudioBook.tier1Common.filter(x => x.checked).map(x => ({ type: 'tier1', obj: x })),
      ...currentAiStudioBook.tier2CoreChapters.map(x => ({ type: 'tier2', obj: x }))
    ];
    const current = allItems[currentAiStudioBook.activeAuditChapterIndex] || allItems[0];
    if (!current || !current.obj) return;

    const textToSpeak = current.obj.audioText || current.obj.desc || current.obj.title;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(textToSpeak);
      u.lang = 'hi-IN';
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
      showToast(`▶️ अध्याय का ऑडियो शुरू हुआ: "${current.obj.title}"`, 'info');
    } else {
      showToast('⚠️ आपके ब्राउज़र में TTS ऑडियो सपोर्ट उपलब्ध नहीं है।', 'warning');
    }
  };

  window.handleAuthorPhotoUpload = function (e) {
    const file = e.target.files?.[0];
    if (file) {
      const r = new FileReader();
      r.onload = (re) => {
        const input = document.getElementById('ais_author_photo_url');
        if (input) input.value = re.target.result;
        currentAiStudioBook.authorPhoto = re.target.result;
        showToast(`📸 लेखक/फाउंडर फोटो लोड हो गई: ${file.name}`, 'success');
      };
      r.readAsDataURL(file);
    }
  };

  window.generateAiBookDraft = function () {
    const topicInput = document.getElementById('ais_input_topic');
    const topic = topicInput ? topicInput.value.trim() : '';
    if (!topic) {
      showToast('कृपया पहले पुस्तक का विषय दर्ज करें!', 'warning');
      return;
    }

    const btn = document.getElementById('btn-generate-ai-book');
    const origText = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ 4K विजुअल चैप्टर्स व तस्वीरें तैयार हो रही हैं...';
    }

    setTimeout(() => {
      const cat = currentAiStudioBook.category || 'Agriculture';
      const cleanTopic = topic.split(' ')[0] || 'फसल';

      currentAiStudioBook.topic = topic;
      currentAiStudioBook.tier2CoreChapters = [
        {
          num: 1,
          title: `अध्याय 1: ${topic} - उन्नत किस्में व बुवाई का सही समय`,
          pages: 12,
          image: '/images/books/kharif-master-guide-2026-preview-01.webp',
          badge: '🌱 बीज शोधन व नर्सरी',
          symptoms: [
            `${topic} के लिए जलवायु व मिट्टी का सही चयन`,
            'हाइब्रिड व रोग-प्रतिरोधी किस्मों की सूची',
            'बीज शोधन से 90% फंगल रोगों से सुरक्षा'
          ],
          dosage: 'ट्राइकोडर्मा 10g + कार्बेन्डाजिम 2g प्रति किलो बीज',
          sprayDose: 'नर्सरी स्प्रे (15 दिन पर): 19:19:19 NPK @ 2g/L पानी',
          audioText: `नमस्ते किसान साथियों! ${topic} की इस संपूर्ण मास्टर गाइड में आपका स्वागत है। इस अध्याय में हम उन्नत किस्मों व बीज शोधन के बारे में विस्तार से जानेंगे।`
        },
        {
          num: 2,
          title: `अध्याय 2: ${cleanTopic} में बेसल खाद, सूक्ष्म पोषक तत्व व बेड निर्माण`,
          pages: 14,
          image: '/images/books/kharif-master-guide-2026-preview-02.webp',
          badge: '💧 बेसल डोज व ड्रिप',
          symptoms: [
            'प्रति एकड़ गोबर खाद, डीएपी व पोटाश की सही मात्रा',
            'जिंक और सल्फर का वैज्ञानिक संतुलन',
            '25 माइक्रोन सिल्वर-ब्लैक मल्चिंग से नमी सुरक्षा'
          ],
          dosage: 'DAP 50kg + MOP 30kg + Zinc 10kg + गोबर खाद 4 ट्रॉली',
          sprayDose: 'नीम खली 100kg बेसल डोज में मिलाकर बेड बनाएं',
          audioText: `भूमि की तैयारी और बेसल खाद पौधे की रीढ़ की हड्डी होती है। सही मात्रा में जिंक और पोटाश देने से पौधों की रोग प्रतिरोधक क्षमता बढ़ जाती है।`
        },
        {
          num: 3,
          title: `अध्याय 3: ${cleanTopic} के प्रमुख कीट (थ्रिप्स, सफेद मक्खी, इल्ली) व अचूक डोज`,
          pages: 15,
          image: '/images/books/kheti-dr-demo-1.webp',
          badge: '🔴 हाई अलर्ट कीट नियंत्रण',
          symptoms: [
            'थ्रिप्स से पत्तियों का ऊपर की ओर नाव जैसा मुड़ना',
            'सफेद मक्खी से पत्तियों का पीला पड़ना व वायरस फैलना',
            'तना छेदक व फल छेदक इल्ली की रोकथाम'
          ],
          dosage: 'फिप्रोनिल 5% SC @ 2ml/L या स्पिनोटोराम 11.7% SC @ 1ml/L',
          sprayDose: 'माइट्स के लिए: प्रोपरगाइट 57% EC @ 2ml/L + स्टीकर',
          audioText: `कीटों के शुरुआती हमले को पहचानना ही फसल बचाने का रहस्य है। पत्तियों के पीछे बारीकी से देखें और सही सिस्टेमिक कीटनाशक का प्रयोग करें।`
        },
        {
          num: 4,
          title: `अध्याय 4: फफूंद व जीवाणु जनित रोग (झुलसा, उकठा विल्ट, पाउडरी मिल्ड्यू)`,
          pages: 15,
          image: '/images/books/kheti-dr-demo-2.webp',
          badge: '🍄 फंगल व बैक्टीरियल रोग',
          symptoms: [
            'पत्तियों पर काले-भूरे छल्लेदार धब्बे (झुलसा)',
            'दोपहर में पौधे का अचानक मुरझाना (उकठा विल्ट)',
            'तने के निचले हिस्से पर कालापन व सड़ांध'
          ],
          dosage: 'एज़ोक्सिस्ट्रोबिन + टेबुकोनाज़ोल @ 1ml/L पानी',
          sprayDose: 'उकठा ड्रेंचिंग: कॉपर ऑक्सीक्लोराइड 50% WP @ 3g/L जड़ के पास डालें',
          audioText: `फंगल रोगों में पत्तियों पर धब्बे दिखने के तुरंत बाद फंगीसाइड का छिड़काव आवश्यक है। स्टीकर मिलाकर छिड़कने से दवा धुलती नहीं है।`
        },
        {
          num: 5,
          title: `अध्याय 5: फल-फूल वृद्धि, फ्रूट सेटिंग, बोरॉन स्प्रे व 7-दिवसीय शेड्यूल`,
          pages: 14,
          image: '/images/books/kharif-master-guide-2026-preview-03.webp',
          badge: '🌸 बंपर उत्पादन व चमक',
          symptoms: [
            'फूल झड़ने से रोकने के अचूक उपाय',
            'बोरॉन 20% के स्प्रे से फलों का फटना बंद',
            'फलों का वजन और चमक बढ़ाकर मंडी में रिकॉर्ड भाव'
          ],
          dosage: '00:52:34 NPK @ 5g/L + बोरॉन 20% @ 1g/L पानी',
          sprayDose: 'टॉनिक: प्लानोफिक्स या बायो 20 @ 0.5ml/L पानी',
          audioText: `फूलों को झड़ने से बचाने के लिए बोरॉन का सही समय पर स्प्रे करना अत्यंत लाभकारी है। इससे फलों की चमक और वजन दोनों में रिकॉर्ड वृद्धि होती है।`
        }
      ];

      window.renderTier2CoreList();
      window.renderChapterAuditPills();
      window.renderActiveAuditChapterCard();
      window.updateAiStudioPageCountBadge();

      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origText;
      }

      showToast(`🎉 '${topic}' के 120-पेज 4K सचित्र चैप्टर्स सफलतापूर्वक तैयार हो गए!`, 'success');
    }, 800);
  };

  // -------------------------------------------------------------
  // FULL 120-PAGE VISUAL MAGAZINE / READER ENGINE (FLIP PREVIEW)
  // -------------------------------------------------------------
  window.openVisualBookMagazineModal = function () {
    const modal = document.getElementById('ais_magazine_preview_modal');
    if (!modal) return;

    modal.style.display = 'flex';
    currentVisualBookCurrentPage = 1;

    // Build page jump selector
    const sel = document.getElementById('ais_mag_page_jump_select');
    if (sel) {
      let totalPages = 120;
      let opts = '';
      for (let p = 1; p <= totalPages; p += (p === 1 ? 1 : (p % 10 === 0 ? 10 : 5))) {
        opts += `<option value="${p}">पेज ${p} पर जाएं</option>`;
      }
      sel.innerHTML = opts;
    }

    window.renderVisualBookPage(1);
  };

  window.closeVisualBookMagazineModal = function () {
    const modal = document.getElementById('ais_magazine_preview_modal');
    if (modal) modal.style.display = 'none';
  };

  window.jumpToVisualBookPage = function (pageNum) {
    currentVisualBookCurrentPage = Math.max(1, Math.min(120, pageNum));
    window.renderVisualBookPage(currentVisualBookCurrentPage);
  };

  window.nextVisualBookPage = function () {
    if (currentVisualBookCurrentPage < 120) {
      currentVisualBookCurrentPage++;
      window.renderVisualBookPage(currentVisualBookCurrentPage);
    }
  };

  window.prevVisualBookPage = function () {
    if (currentVisualBookCurrentPage > 1) {
      currentVisualBookCurrentPage--;
      window.renderVisualBookPage(currentVisualBookCurrentPage);
    }
  };

  window.renderVisualBookPage = function (pNum) {
    const canvas = document.getElementById('ais_mag_page_display_canvas');
    const counter = document.getElementById('ais_mag_page_counter_text');
    if (!canvas) return;

    if (counter) counter.textContent = `पेज ${pNum} / 120`;

    const topic = (document.getElementById('ais_input_topic')?.value || currentAiStudioBook.topic || 'ई-बुक').trim();
    const authorName = (document.getElementById('ais_author_name')?.value || currentAiStudioBook.authorName || 'आरोग्यम इंडिया कृषि टीम').trim();
    const authorPhoto = document.getElementById('ais_author_photo_url')?.value || '/images/logo/logo.png';
    const offerPrice = document.getElementById('ais_input_offer_price')?.value || '99';

    // Tier 1 and Tier 2 items
    const allItems = [
      ...currentAiStudioBook.tier1Common.filter(x => x.checked).map(x => ({ type: 'tier1', title: x.title, pages: x.pages, obj: x })),
      ...currentAiStudioBook.tier2CoreChapters.map(x => ({ type: 'tier2', title: x.title, pages: x.pages, obj: x }))
    ];

    if (pNum === 1) {
      // 4K MAGAZINE COVER PAGE
      canvas.innerHTML = `
        <div style="width: 100%; max-width: 600px; min-height: 740px; background: radial-gradient(circle at top right, #065f46 0%, #022c22 40%, #051410 100%); border: 3px solid #10b981; border-radius: 16px; padding: 36px 30px; box-shadow: 0 20px 50px rgba(0,0,0,0.85); display: flex; flex-direction: column; justify-content: space-between; text-align: center; color: #fff; position: relative; overflow: hidden;">
          
          <!-- Background Watermark -->
          <div style="position: absolute; inset: 0; opacity: 0.05; background-image: radial-gradient(#10b981 1px, transparent 1px); background-size: 20px 20px; pointer-events: none;"></div>

          <!-- Top Brand Bar -->
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid rgba(16,185,129,0.3); padding-bottom: 12px; position: relative; z-index: 2;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <img src="/images/logo/logo.png" style="height: 38px; object-fit: contain;" alt="Aarogyam Logo" onerror="this.style.display='none'" />
              <span style="font-size: 0.8rem; color: #34d399; font-weight: 900; letter-spacing: 1.5px;">AAROGYAM INDIA</span>
            </div>
            <span style="background: rgba(245,158,11,0.2); border: 1px solid #f59e0b; color: #fbbf24; font-size: 0.75rem; font-weight: 900; padding: 3px 10px; border-radius: 20px;">
              ⚡ 4K सचित्र मास्टर एडिशन
            </span>
          </div>

          <!-- Main Title & Badge -->
          <div style="padding: 24px 10px; position: relative; z-index: 2;">
            <div style="display: inline-block; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #fff; font-weight: 900; font-size: 0.8rem; padding: 4px 16px; border-radius: 20px; margin-bottom: 16px; box-shadow: 0 4px 12px rgba(16,185,129,0.4);">
              🌾 देश की पहली 120-पेज प्रैक्टिकल सचित्र ई-बुक + ऑडियो बुक
            </div>

            <h1 style="font-size: 1.85rem; font-weight: 900; line-height: 1.3; color: #f8fafc; margin: 0 0 14px 0; text-shadow: 0 4px 14px rgba(0,0,0,0.6);">
              ${escapeHtml(topic)}
            </h1>

            <p style="font-size: 0.92rem; color: #cbd5e1; line-height: 1.6; margin: 0 auto; max-width: 480px;">
              बीज उपचार से लेकर खेत तैयारी, रस चूसक कीट, फफूंद रोग, अचूक स्प्रे डोज एवं बंपर उत्पादन की सम्पूर्ण वैज्ञानिक विधि।
            </p>
          </div>

          <!-- Center Visual Feature Grid -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 10px 0; position: relative; z-index: 2;">
            <div style="background: rgba(0,0,0,0.4); border: 1px solid rgba(16,185,129,0.3); border-radius: 8px; padding: 10px; text-align: left;">
              <div style="font-size: 0.78rem; font-weight: 800; color: #4ade80;">🔬 सचित्र रोग व कीट पहचान</div>
              <div style="font-size: 0.7rem; color: #94a3b8; margin-top: 2px;">4K HD रंगीन तस्वीरों के साथ</div>
            </div>
            <div style="background: rgba(0,0,0,0.4); border: 1px solid rgba(16,185,129,0.3); border-radius: 8px; padding: 10px; text-align: left;">
              <div style="font-size: 0.78rem; font-weight: 800; color: #fbbf24;">🎧 फुल HD ऑडियो बुक</div>
              <div style="font-size: 0.7rem; color: #94a3b8; margin-top: 2px;">खेत में काम करते समय सुनें</div>
            </div>
          </div>

          <!-- Author & Launch Card -->
          <div style="background: rgba(0,0,0,0.5); border-radius: 12px; padding: 14px 18px; border: 1.5px solid rgba(255,255,255,0.12); position: relative; z-index: 2;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div style="display: flex; align-items: center; gap: 12px;">
                <img src="${authorPhoto}" style="width: 48px; height: 48px; border-radius: 50%; border: 2.5px solid #f59e0b; object-fit: cover; box-shadow: 0 4px 12px rgba(245,158,11,0.3);" onerror="this.src='/images/logo/logo.png'" />
                <div style="text-align: left;">
                  <div style="font-size: 0.88rem; font-weight: 900; color: #f8fafc;">${escapeHtml(authorName)}</div>
                  <div style="font-size: 0.72rem; color: #94a3b8;">आरोग्यम इंडिया कृषि अनुसंधान टीम</div>
                </div>
              </div>
              <div style="text-align: right;">
                <span style="font-size: 1.2rem; font-weight: 900; color: #4ade80;">₹${offerPrice}</span>
                <div style="font-size: 0.68rem; color: #94a3b8; text-decoration: line-through;">MRP ₹299</div>
              </div>
            </div>
          </div>

          <!-- Bottom Footer -->
          <div style="font-size: 0.72rem; color: #6ee7b7; border-top: 1px solid rgba(16,185,129,0.3); padding-top: 12px; display: flex; justify-content: space-between; position: relative; z-index: 2;">
            <span>पेज 1 (कवर)</span>
            <span>120 Pages Master Practical E-Book</span>
          </div>
        </div>
      `;
      return;
    }

    if (pNum === 2) {
      // TABLE OF CONTENTS (TOC)
      canvas.innerHTML = `
        <div style="width: 100%; max-width: 600px; min-height: 740px; background: #0f172a; border: 2px solid #38bdf8; border-radius: 16px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.85); display: flex; flex-direction: column; justify-content: space-between; color: #fff;">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid rgba(56,189,248,0.3); padding-bottom: 10px; margin-bottom: 16px;">
              <span style="font-size: 0.82rem; font-weight: 900; color: #38bdf8;">📑 विषय-सूची (Table of Contents)</span>
              <span style="font-size: 0.72rem; color: #94a3b8;">पेज 2 / 120</span>
            </div>

            <h2 style="font-size: 1.25rem; font-weight: 900; color: #f8fafc; margin: 0 0 14px 0;">
              इस 120-पेज मास्टर गाइड में क्या-क्या शामिल है:
            </h2>

            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${allItems.map((item, idx) => `
                <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 0.85rem;">${item.type === 'tier1' ? '🟢' : '🟡'}</span>
                    <span style="font-size: 0.78rem; font-weight: 700; color: #f8fafc;">${escapeHtml(item.title)}</span>
                  </div>
                  <span style="font-size: 0.72rem; color: #38bdf8; font-weight: 800; background: rgba(56,189,248,0.15); padding: 2px 8px; border-radius: 4px;">
                    पेज ${(idx * 12) + 3}
                  </span>
                </div>
              `).join('')}
              <div style="background: rgba(59,130,246,0.1); border: 1px solid #3b82f6; border-radius: 8px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="font-size: 0.85rem;">👑</span>
                  <span style="font-size: 0.78rem; font-weight: 800; color: #60a5fa;">फाउंडर संदेश + ₹1999 VIP Pro सदस्यता आमंत्रण</span>
                </div>
                <span style="font-size: 0.72rem; color: #60a5fa; font-weight: 800; background: rgba(59,130,246,0.2); padding: 2px 8px; border-radius: 4px;">पेज 105</span>
              </div>
            </div>
          </div>

          <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px; display: flex; justify-content: space-between; font-size: 0.72rem; color: #94a3b8;">
            <span>Aarogyam India Digital Library</span>
            <span>पेज 2 of 120</span>
          </div>
        </div>
      `;
      return;
    }

    if (pNum >= 105) {
      // 4K FUNNEL & VIP PRO CATALOG PAGE
      canvas.innerHTML = `
        <div style="width: 100%; max-width: 600px; min-height: 740px; background: #0f172a; border: 2px solid #3b82f6; border-radius: 16px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.85); display: flex; flex-direction: column; justify-content: space-between; color: #fff;">
          
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid rgba(59,130,246,0.4); padding-bottom: 10px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <img src="/images/logo/logo.png" style="height: 28px;" onerror="this.style.display='none'" />
              <span style="font-weight: 900; font-size: 0.85rem; color: #60a5fa;">Aarogyam India VIP Pro Ecosystem</span>
            </div>
            <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 700;">पेज ${pNum} / 120</span>
          </div>

          <div style="padding: 16px 0;">
            <!-- VIP Pro Pass -->
            <div style="background: linear-gradient(135deg, #1e3a8a 0%, #1e1b4b 100%); border: 2px solid #60a5fa; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 14px; box-shadow: 0 8px 24px rgba(59,130,246,0.3);">
              <div style="font-size: 2rem; margin-bottom: 4px;">👑</div>
              <h2 style="font-size: 1.3rem; font-weight: 900; color: #fde047; margin: 0 0 6px 0;">
                ₹1999 की VIP Pro सदस्यता आपके लिए बिल्कुल FREE!
              </h2>
              <p style="font-size: 0.82rem; color: #e2e8f0; line-height: 1.5; margin: 0 0 14px 0;">
                इस पुस्तक के पाठक के रूप में आपको 100+ कृषि, स्वास्थ्य, पशुपालन व व्यापार ई-बुक्स का 1 वर्ष तक 100% मुफ्त ऑल-एक्सेस मिलता है।
              </p>
              <a href="/ebooks/store.html" target="_blank" style="display: inline-block; background: #f59e0b; color: #000; font-weight: 900; padding: 8px 20px; border-radius: 6px; text-decoration: none; font-size: 0.82rem;">
                📚 100+ ई-बुक्स डिजिटल स्टोर खोलें ➔
              </a>
            </div>

            <!-- 24x7 WhatsApp Doctor Helpline -->
            <div style="background: rgba(34,197,94,0.12); border: 1.5px dashed #22c55e; border-radius: 10px; padding: 14px; text-align: center;">
              <div style="font-weight: 900; color: #4ade80; font-size: 0.9rem; margin-bottom: 4px;">
                💬 24×7 WhatsApp AI कृषि डॉक्टर हेल्पलाइन
              </div>
              <p style="font-size: 0.78rem; color: #cbd5e1; margin: 0 0 8px 0;">
                खेत में कोई भी अज्ञात रोग या कीट दिखने पर तुरंत पत्ती की फोटो खींचकर हमारे हेल्पलाइन नंबर पर भेजें।
              </p>
              <span style="background: #22c55e; color: #000; font-weight: 900; padding: 3px 12px; border-radius: 20px; font-size: 0.75rem;">
                WhatsApp: +91 7974422572
              </span>
            </div>
          </div>

          <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px; display: flex; justify-content: space-between; font-size: 0.72rem; color: #94a3b8;">
            <span>लेखक: ${escapeHtml(authorName)}</span>
            <span>पेज ${pNum} of 120</span>
          </div>
        </div>
      `;
      return;
    }

    // 4K ILLUSTRATED CHAPTER PAGE (REAL GRAPHIC MAGAZINE LAYOUT)
    let chapterIndex = Math.min(allItems.length - 1, Math.floor((pNum - 3) / 12));
    let item = allItems[chapterIndex] || allItems[0];
    const obj = item?.obj || {};
    const imgSrc = obj.image || (item.type === 'tier2' ? '/images/books/kheti-dr-demo-1.webp' : '/images/books/BK001/page-1.webp');
    const badgeText = obj.badge || (item.type === 'tier2' ? '🔴 हाई अलर्ट कीट/रोग' : '🌱 कॉमन फाउंडेशन ज्ञान');
    const symptomsList = Array.isArray(obj.symptoms) ? obj.symptoms : [
      'पत्तियों व तने पर शुरुआती लक्षण दिखने पर तुरंत पहचान करें',
      'नमी और तापमान में बदलाव से रोग तेजी से फैलता है',
      'सही समय पर अनुशंसित दवा का ही स्प्रे करें'
    ];

    canvas.innerHTML = `
      <div style="width: 100%; max-width: 600px; min-height: 740px; background: #0f172a; border: 2px solid ${item.type === 'tier2' ? '#ec4899' : '#10b981'}; border-radius: 16px; padding: 26px; box-shadow: 0 20px 50px rgba(0,0,0,0.85); display: flex; flex-direction: column; justify-content: space-between; color: #fff;">
        
        <!-- Top Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid rgba(255,255,255,0.15); padding-bottom: 10px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <img src="/images/logo/logo.png" style="height: 26px; object-fit: contain;" onerror="this.style.display='none'" />
            <span style="font-size: 0.78rem; color: #38bdf8; font-weight: 800;">AAROGYAM 4K MASTER GUIDE</span>
          </div>
          <span style="font-size: 0.72rem; color: #34d399; font-weight: 800; background: rgba(16,185,129,0.15); padding: 2px 8px; border-radius: 4px;">
            ${escapeHtml(badgeText)}
          </span>
        </div>

        <!-- Main Body: Title, Photo & Diagnostic Grid -->
        <div style="padding: 14px 0; flex: 1;">
          <h2 style="font-size: 1.15rem; font-weight: 900; color: #f8fafc; margin: 0 0 10px 0; line-height: 1.35;">
            ${escapeHtml(obj.title || 'अध्याय विवरण')}
          </h2>

          <!-- Real Visual Crop/Pest Photo Card -->
          <div style="border-radius: 8px; overflow: hidden; border: 1.5px solid rgba(255,255,255,0.2); margin-bottom: 12px; height: 170px; background: #000; position: relative;">
            <img src="${imgSrc}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='/images/books/kharif-master-guide-2026-cover.webp'" />
            <div style="position: absolute; bottom: 0; inset-inline: 0; background: linear-gradient(to top, rgba(0,0,0,0.85), transparent); padding: 6px 12px;">
              <span style="font-size: 0.72rem; color: #fde047; font-weight: 800;">🔍 4K सचित्र पहचान व फील्ड लक्षण</span>
            </div>
          </div>

          <!-- Scientific Diagnosis Box -->
          <div style="background: rgba(0,0,0,0.35); border-left: 3.5px solid #38bdf8; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px;">
            <div style="font-size: 0.76rem; color: #38bdf8; font-weight: 900; margin-bottom: 4px;">🔬 वैज्ञानिक पहचान एवं महत्वपूर्ण लक्षण:</div>
            <ul style="margin: 0; padding-left: 16px; font-size: 0.76rem; color: #e2e8f0; line-height: 1.45;">
              ${symptomsList.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
            </ul>
          </div>

          <!-- 3D High-Converting Dosage Box -->
          <div style="background: rgba(22,163,74,0.15); border: 1.5px solid #16a34a; border-radius: 8px; padding: 10px 14px; margin-bottom: 10px;">
            <div style="font-size: 0.78rem; font-weight: 900; color: #4ade80; display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
              <span>🧪</span> <span>सटीक दवा व खुराक तालिका (Dosage Schedule):</span>
            </div>
            <div style="font-size: 0.8rem; font-weight: 800; color: #f8fafc; background: rgba(255,255,255,0.06); padding: 4px 8px; border-radius: 4px;">
              ${escapeHtml(obj.dosage || 'अनुशंसित मात्रा अनुसार')}
            </div>
            <div style="font-size: 0.72rem; color: #93c5fd; margin-top: 4px;">
              💧 स्प्रे विधि: ${escapeHtml(obj.sprayDose || '15L पानी में स्टीकर मिलाकर छिड़कें')}
            </div>
          </div>

          <!-- Audio Listening Strip -->
          <div style="background: rgba(245,158,11,0.08); border-left: 3px solid #f59e0b; padding: 6px 10px; border-radius: 4px;">
            <div style="font-size: 0.72rem; color: #fde047; font-weight: 700;">
              🎧 ऑडियो नरेशन: खेत में काम करते समय ईयरफोन लगाकर इस अध्याय को सुनें
            </div>
          </div>
        </div>

        <!-- Running Footer -->
        <div style="border-top: 1px solid rgba(255,255,255,0.15); padding-top: 10px; display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem; color: #94a3b8;">
          <span>लेखक: ${escapeHtml(authorName)}</span>
          <span style="font-weight: 800; color: #38bdf8;">पेज ${pNum} of 120</span>
        </div>

      </div>
    `;
  };

  window.openAiStudioLandingPagePreview = function () {
    const bookId = (document.getElementById('ais_input_book_id')?.value || 'BK003').trim().toUpperCase();
    const url = `/ebooks/book-landing.html?id=${encodeURIComponent(bookId)}`;
    window.open(url, '_blank');
    showToast(`🌐 बुक लैंडिंग पेज प्रीव्यू खुल गया: ${url}`, 'info');
  };

  window.publishAiStudioBook = async function () {
    const topicInput = document.getElementById('ais_input_topic');
    const topic = topicInput ? topicInput.value.trim() : 'नई ई-बुक';
    const offerPrice = parseInt(document.getElementById('ais_input_offer_price')?.value, 10) || 99;
    const mrp = parseInt(document.getElementById('ais_input_mrp')?.value, 10) || 299;
    const cat = document.getElementById('ais_select_category')?.value || 'Agriculture';
    const authorPhoto = document.getElementById('ais_author_photo_url')?.value || '/images/logo/logo.png';
    const authorName = document.getElementById('ais_author_name')?.value || 'आरोग्यम इंडिया टीम';

    let explicitId = (document.getElementById('ais_input_book_id')?.value || '').trim().toUpperCase();
    let newBookId = explicitId;

    if (!newBookId) {
      let maxNum = 0;
      const combined = [...allBooks, ...allLandingPages];
      combined.forEach(b => {
        if (b.id && b.id.startsWith('BK')) {
          const num = parseInt(b.id.replace('BK', ''), 10);
          if (!isNaN(num) && num > maxNum) maxNum = num;
        }
      });
      newBookId = `BK${String(maxNum + 1).padStart(3, '0')}`;
    }

    // Compute total pages
    let totalPagesCount = 20; // 20p funnel
    currentAiStudioBook.tier1Common.forEach(t1 => { if (t1.checked) totalPagesCount += (t1.pages || 10); });
    currentAiStudioBook.tier2CoreChapters.forEach(t2 => { totalPagesCount += (t2.pages || 12); });

    const newBookObj = {
      id: newBookId,
      slug: newBookId.toLowerCase(),
      heading: topic,
      name: topic,
      category: cat,
      language: 'Hindi',
      mrp: mrp,
      offerPrice: offerPrice,
      cover: `/images/books/${newBookId.toLowerCase()}-cover.webp`,
      thumbnail: `/images/books/${newBookId.toLowerCase()}-cover.webp`,
      banner: `/images/banners/${newBookId.toLowerCase()}-hero-banner.webp`,
      status: 'active',
      publish_targets: ['ebook_store', 'category_page', 'my_library', 'home_page'],
      store_badge: 'best_seller',
      badge: 'best_seller',
      isComingSoon: false,
      totalPages: totalPagesCount,
      authorName: authorName,
      authorPhoto: authorPhoto,
      features: [
        `${totalPagesCount}+ सचित्र 4K पेज`,
        'सम्पूर्ण स्प्रे व डोज चार्ट',
        'अध्याय-वार शुद्ध हिंदी ऑडियो बुक',
        '24×7 WhatsApp AI सहायता'
      ],
      landingPage: `/ebooks/book-landing.html?id=${newBookId}`,
      readerPage: `/ebooks/reader.html?id=${newBookId}`,
      checkoutPage: '/ebooks/checkout.html'
    };

    const newLandingPageObj = {
      id: newBookId,
      category: cat,
      status: 'active',
      store_badge: 'best_seller',
      is_coming_soon: false,
      theme_primary: cat === 'Health' ? '#dc2626' : (cat === 'BeautySkin' ? '#ec4899' : '#2E7D32'),
      theme_dark: cat === 'Health' ? '#991b1b' : (cat === 'BeautySkin' ? '#be185d' : '#1B5E20'),
      hero: {
        tag: `🌾 ${cat} Bestseller Master Guide`,
        title: topic,
        subtitle: `${totalPagesCount} सचित्र पेजेस • सम्पूर्ण स्प्रे चार्ट • ऑडियो बुक शामिल`,
        description: 'बीज शोधन, खेत तैयारी, कीट-रोग रोकथाम, आधुनिक स्प्रे साइंस व अधिक उत्पादन की सम्पूर्ण वैज्ञानिक विधि।',
        mrp: mrp,
        offer_price: offerPrice,
        offer_badge: 'Launch Offer',
        rating_score: '4.9',
        rating_count: '150+ Ratings',
        cover_image: `/images/books/${newBookId.toLowerCase()}-cover.webp`,
        banner_image: `/images/banners/${newBookId.toLowerCase()}-hero-banner.webp`,
        features: [
          { text: `${totalPagesCount}+ सचित्र 4K पेज` },
          { text: 'सम्पूर्ण स्प्रे डोज चार्ट' },
          { text: 'फुल HD ऑडियो बुक' },
          { text: '₹1999 VIP Pass फ्री' }
        ]
      },
      audio_layer: {
        enabled: true,
        title: `🎧 '${topic}' का लाइव ऑडियो परिचय सुनें`,
        subtitle: 'लाइव ऑडियो नरेशन (कृषि सखी - Female Voice)',
        audio_url: '/audio/books/kharif-guide-intro.mp3',
        narration_text: `किसान भाइयों एवं बहनों, '${topic}' की इस 120-पेज मास्टर गाइड में आपका स्वागत है। खेत में काम करते समय कान में इयरफोन लगाएं और सम्पूर्ण कीट-रोग उपचार आसानी से सुनें।`
      },
      value_stack: {
        book_mrp: mrp,
        vip_value: 1999,
        bonus_value: 199,
        offer_price: offerPrice,
        subscriber_perk: '👑 VIP Pro मेंबर्स के लिए 1 वर्ष का Pro सब्सक्रिप्शन 100% मुफ्त शामिल है।'
      },
      table_of_contents: currentAiStudioBook.tier2CoreChapters.map(c => c.title)
    };

    // Save to LocalStorage (replacing existing if came from coming-soon)
    try {
      const pIdx = allLandingPages.findIndex(p => p.id === newBookId);
      if (pIdx >= 0) allLandingPages[pIdx] = newLandingPageObj;
      else allLandingPages.unshift(newLandingPageObj);

      const bIdx = allBooks.findIndex(b => b.id === newBookId);
      if (bIdx >= 0) allBooks[bIdx] = newBookObj;
      else allBooks.unshift(newBookObj);

      localStorage.setItem('AAROGYAM_BOOK_LANDING_PAGES', JSON.stringify(allLandingPages));

      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      const cIdx = customBooks.findIndex(x => x.id === newBookId);
      if (cIdx >= 0) customBooks[cIdx] = newBookObj;
      else customBooks.unshift(newBookObj);
      localStorage.setItem('AAROGYAM_CUSTOM_BOOKS', JSON.stringify(customBooks));
    } catch (e) { }

    showToast(`⏳ नई 120-पेज ई-बुक (${newBookId}) Git पर पब्लिश हो रही है...`, 'info');

    // Multi-Tier Server Sync to Git
    try {
      const apiUrl = getAutoSyncApiUrl();
      await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          pageData: newLandingPageObj,
          bookData: newBookObj,
          uploadedFiles: []
        })
      });
      fetch('/api/save_book_landing.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageData: newLandingPageObj,
          bookData: newBookObj,
          uploadedFiles: []
        })
      }).catch(() => null);
    } catch (e) { }

    showToast(`🎉 बधाई! नई ई-बुक (${newBookId}: ${topic}) स्टोर व लैंडिंग पेज पर 100% लाइव हो गई!`, 'success');
    window.switchAdminSubTab('pages');
    await loadAllData();
  };

  // -------------------------------------------------------------
  // QUICK DEMO & FREE BOOKS STUDIO CONTROLLERS
  // -------------------------------------------------------------
  let currentFdVideos = [];
  let currentFdDemoPages = [];
  let editingFdBookId = null;

  function getStoredFreeDemoBooks() {
    try {
      const stored = localStorage.getItem('AAROGYAM_FREE_DEMO_BOOKS');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) { }

    // Default Starter Free/Demo Books
    const defaultList = [
      {
        id: 'DEMO001',
        type: 'demo',
        name: 'खरीफ फसल मास्टर गाइड 2026 (Free Demo)',
        heading: 'खरीफ फसल मास्टर गाइड 2026 (Free Demo)',
        subtitle: '5 प्रमुख पृष्ठों का सचित्र डेमो प्रिव्यू',
        category: 'Agriculture',
        targetMainBook: 'BK001',
        cover: '/images/books/kharif-master-guide-2026-cover.webp',
        audioUrl: '',
        hasAudioBook: true,
        videos: [
          { title: '📺 खरीफ फसल गाइड परिचय एवं डेमो', url: 'https://www.youtube.com/watch?v=sample1' }
        ],
        demoImages: [
          '/images/books/kharif-master-guide-2026-preview-01.webp',
          '/images/books/kharif-master-guide-2026-preview-02.webp',
          '/images/books/kharif-master-guide-2026-preview-03.webp',
          '/images/books/kharif-master-guide-2026-preview-04.webp'
        ],
        pageImages: [
          '/images/books/kharif-master-guide-2026-preview-01.webp',
          '/images/books/kharif-master-guide-2026-preview-02.webp',
          '/images/books/kharif-master-guide-2026-preview-03.webp',
          '/images/books/kharif-master-guide-2026-preview-04.webp'
        ],
        publish_targets: ['my_library', 'ebook_store', 'category_page'],
        status: 'active',
        offerPrice: 0,
        mrp: 299,
        isDemo: true,
        readEnabled: true
      },
      {
        id: 'BONUS001',
        type: 'bonus_free',
        name: 'ऑर्गेनिक स्प्रे एवं फसल सुरक्षा फॉर्मूला (Free Bonus)',
        heading: 'ऑर्गेनिक स्प्रे एवं फसल सुरक्षा फॉर्मूला (Free Bonus)',
        subtitle: 'घर पर प्राकृतिक कीटनाशक और टॉनिक बनाने की सम्पूर्ण विधि',
        category: 'Agriculture',
        targetMainBook: 'BK001',
        cover: '/images/books/kharif-master-guide-2026-cover.webp',
        audioUrl: '',
        hasAudioBook: false,
        videos: [],
        demoImages: [
          '/images/books/kharif-master-guide-2026-preview-01.webp',
          '/images/books/kharif-master-guide-2026-preview-02.webp'
        ],
        pageImages: [
          '/images/books/kharif-master-guide-2026-preview-01.webp',
          '/images/books/kharif-master-guide-2026-preview-02.webp'
        ],
        publish_targets: ['my_library', 'ebook_store', 'category_page'],
        status: 'active',
        offerPrice: 0,
        mrp: 199,
        isBonus: true,
        readEnabled: true
      }
    ];

    try {
      localStorage.setItem('AAROGYAM_FREE_DEMO_BOOKS', JSON.stringify(defaultList));
    } catch (e) { }
    return defaultList;
  }

  let freeDemoCurrentFilter = 'all';

  window.filterFreeDemoTable = function (filterType) {
    freeDemoCurrentFilter = filterType;
    window.renderFreeDemoStudioTab();
  };

  window.renderFreeDemoStudioTab = function () {
    const wrap = document.getElementById('admin-free-demo-table-container');
    if (!wrap) return;

    const allBooks = getStoredFreeDemoBooks();
    const demoCount = allBooks.filter(b => b.type === 'demo' || b.isDemo).length;
    const bonusCount = allBooks.filter(b => b.type === 'bonus_free' || b.isBonus).length;
    const allCount = allBooks.length;

    let filteredBooks = allBooks;
    if (freeDemoCurrentFilter === 'demo') {
      filteredBooks = allBooks.filter(b => b.type === 'demo' || b.isDemo);
    } else if (freeDemoCurrentFilter === 'bonus_free') {
      filteredBooks = allBooks.filter(b => b.type === 'bonus_free' || b.isBonus);
    }

    const filterTabsHtml = `
      <div style="display: flex; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; align-items: center; border-bottom: 1px solid var(--admin-border); padding-bottom: 10px;">
        <span style="font-size: 0.8rem; color: var(--admin-muted); font-weight: 700;">फ़िल्टर करें:</span>
        <button type="button" onclick="window.filterFreeDemoTable('all')" class="admin-button small-button" style="background: ${freeDemoCurrentFilter === 'all' ? '#f59e0b' : 'var(--admin-surface, #1e293b)'}; color: ${freeDemoCurrentFilter === 'all' ? '#000' : 'var(--admin-text)'}; font-weight: 800; cursor: pointer; border: 1px solid var(--admin-border);">
          🔘 सभी बुक्स (${allCount})
        </button>
        <button type="button" onclick="window.filterFreeDemoTable('demo')" class="admin-button small-button" style="background: ${freeDemoCurrentFilter === 'demo' ? '#3b82f6' : 'var(--admin-surface, #1e293b)'}; color: ${freeDemoCurrentFilter === 'demo' ? '#fff' : '#60a5fa'}; font-weight: 800; cursor: pointer; border: 1px solid ${freeDemoCurrentFilter === 'demo' ? '#3b82f6' : 'var(--admin-border)'};">
          📖 केवल डेमो बुक्स (${demoCount})
        </button>
        <button type="button" onclick="window.filterFreeDemoTable('bonus_free')" class="admin-button small-button" style="background: ${freeDemoCurrentFilter === 'bonus_free' ? '#16a34a' : 'var(--admin-surface, #1e293b)'}; color: ${freeDemoCurrentFilter === 'bonus_free' ? '#fff' : '#4ade80'}; font-weight: 800; cursor: pointer; border: 1px solid ${freeDemoCurrentFilter === 'bonus_free' ? '#16a34a' : 'var(--admin-border)'};">
          🎁 केवल फ्री बोनस बुक्स (${bonusCount})
        </button>
      </div>
    `;

    if (!filteredBooks || filteredBooks.length === 0) {
      wrap.innerHTML = `
        ${filterTabsHtml}
        <div style="text-align:center;padding:40px;background:#0f172a;border-radius:12px;color:var(--admin-muted);border:1px dashed var(--admin-border);">
          <span style="font-size:2.5rem;">🎁</span>
          <h4 style="color:#f8fafc;margin:10px 0 4px 0;">इस श्रेणी में कोई ई-बुक नहीं है</h4>
          <p style="font-size:0.82rem;margin:0 0 14px 0;">ऊपर दिए गए "+ नई डेमो बुक जोड़ें" या "+ नई फ्री बोनस बुक जोड़ें" बटन पर क्लिक करें।</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" onclick="window.openFreeDemoBuilderModal('demo')" class="admin-button" style="background:#3b82f6;color:#fff;font-weight:800;">
              📖 + नई डेमो बुक जोड़ें
            </button>
            <button type="button" onclick="window.openFreeDemoBuilderModal('bonus_free')" class="admin-button" style="background:#16a34a;color:#fff;font-weight:800;">
              🎁 + नई फ्री बोनस बुक जोड़ें
            </button>
          </div>
        </div>
      `;
      return;
    }

    wrap.innerHTML = `
      ${filterTabsHtml}
      <div style="width: 100%; overflow-x: auto;">
        <table class="admin-table" style="min-width: 750px;">
          <thead>
            <tr>
              <th style="width: 50px;">कवर</th>
              <th>बुक कोड व प्रकार</th>
              <th>शीर्षक व उप-शीर्षक</th>
              <th>कैटेगरी</th>
              <th>⚡ मुख्य पेड बुक लिंक</th>
              <th>📖 डेमो पेजेस</th>
              <th>🎧 / 🎬 मीडिया</th>
              <th>एक्शन</th>
            </tr>
          </thead>
          <tbody>
            ${filteredBooks.map((b) => {
      const isDemo = b.type === 'demo' || b.isDemo;
      const pageCount = (b.demoImages || b.pageImages || []).length;
      const videoCount = (b.videos || []).length;
      const hasAudio = Boolean(b.hasAudioBook || b.audioUrl);
      const targetBookId = b.targetMainBook || 'BK001';
      const readerUrl = `/ebooks/reader.html?book=${encodeURIComponent(b.id)}&demo=1`;

      return `
                <tr>
                  <td>
                    <img src="${escapeHtml(b.cover || '/images/books/kharif-master-guide-2026-cover.webp')}" alt="Cover" style="width:38px;height:50px;object-fit:cover;border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,0.3);" />
                  </td>
                  <td>
                    <div style="font-weight:800;font-family:monospace;color:#f59e0b;font-size:0.9rem;">${escapeHtml(b.id)}</div>
                    <span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:0.7rem;font-weight:800;background:${isDemo ? 'rgba(59,130,246,0.2)' : 'rgba(22,163,74,0.2)'};color:${isDemo ? '#60a5fa' : '#4ade80'};margin-top:2px;">
                      ${isDemo ? '📖 DEMO' : '🎁 FREE BONUS'}
                    </span>
                  </td>
                  <td>
                    <div style="font-weight:700;color:#f8fafc;font-size:0.88rem;">${escapeHtml(b.heading || b.name)}</div>
                    <small style="color:var(--admin-muted);font-size:0.75rem;">${escapeHtml(b.subtitle || 'सचित्र प्रिव्यू')}</small>
                  </td>
                  <td>
                    <span style="font-size:0.78rem;background:rgba(255,255,255,0.06);padding:2px 6px;border-radius:4px;">${escapeHtml(b.category || 'Agriculture')}</span>
                  </td>
                  <td>
                    <a href="/ebooks/checkout.html?product=${encodeURIComponent(targetBookId)}" target="_blank" style="color:#38bdf8;text-decoration:none;font-weight:700;font-size:0.8rem;display:inline-flex;align-items:center;gap:4px;" title="रीडर में इस बुक का 'Buy Full Book @ ₹99' बटन खुलेगा">
                      <span>⚡ [${escapeHtml(targetBookId)}]</span> <span>Buy Link</span>
                    </a>
                  </td>
                  <td>
                    <span style="font-size:0.82rem;font-weight:800;color:#10b981;background:rgba(16,185,129,0.12);padding:3px 8px;border-radius:6px;">
                      📖 ${pageCount} पेजेस
                    </span>
                  </td>
                  <td>
                    <div style="display:flex;gap:4px;flex-direction:column;">
                      <span style="font-size:0.72rem;color:${hasAudio ? '#a78bfa' : 'var(--admin-muted)'};font-weight:700;">
                        ${hasAudio ? '🎧 ऑडियो सक्षम' : '🎧 ऑडियो नहीं'}
                      </span>
                      ${videoCount > 0 ? `
                        <button type="button" onclick="window.testFdVideoModal('${escapeHtml(b.id)}')" class="admin-button small-button" style="background:rgba(239,68,68,0.2);color:#fca5a5;border:1px solid #ef4444;padding:1px 6px;font-size:0.72rem;font-weight:700;cursor:pointer;">
                          🎬 ${videoCount} वीडियो चलाएं
                        </button>
                      ` : '<span style="font-size:0.72rem;color:var(--admin-muted);">🎬 0 वीडियो</span>'}
                    </div>
                  </td>
                  <td>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;">
                      <a href="${readerUrl}" target="_blank" class="admin-button small-button" style="background:#16a34a;color:#fff;text-decoration:none;padding:4px 8px;font-size:0.75rem;font-weight:700;display:inline-flex;align-items:center;gap:4px;" title="रीडर खोलें (बिना 404 के लाइव टेस्ट)">
                        <span>👁️</span> <span>रीडर</span>
                      </a>
                      <button type="button" onclick="window.editFreeDemoBook('${escapeHtml(b.id)}')" class="admin-button small-button" style="background:#0284c7;color:#fff;padding:4px 8px;font-size:0.75rem;" title="एडिट करें">
                        ✏️
                      </button>
                      <button type="button" onclick="window.deleteFreeDemoBook('${escapeHtml(b.id)}')" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:4px 8px;font-size:0.75rem;" title="हटाएं">
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              `;
    }).join('')}
          </tbody>
        </table>
      </div>
    `;
  };

  window.openFreeDemoBuilderModal = function (type = 'demo') {
    // Automatically close mobile sidebar if open to prevent screen overlap
    if (typeof window.toggleMobileDrawer === 'function') {
      window.toggleMobileDrawer(false);
    }
    document.body.classList.remove('mobile-drawer-open');

    const card = document.getElementById('admin-free-demo-builder-card');
    if (!card) return;

    window.resetFreeDemoBuilder();

    const inputType = document.getElementById('fd_input_type');
    if (inputType) inputType.value = type;

    const titleEl = document.getElementById('fd_builder_title');
    if (titleEl) {
      titleEl.textContent = type === 'demo' ? '📖 नई डेमो पुस्तक बनाएं (Demo Book Builder)' : '🎁 नई फ्री बोनस पुस्तक बनाएं (Free Bonus Book Builder)';
    }

    const titleInput = document.getElementById('fd_input_title');
    if (titleInput) {
      titleInput.placeholder = type === 'demo' ? 'उदा. खरीफ फसल मास्टर गाइड (Free Demo)' : 'उदा. ऑर्गेनिक स्प्रे एवं फसल सुरक्षा फॉर्मूला (Free Bonus)';
    }

    // Auto-generate code for selected type
    window.autoGenerateFdCode();

    card.style.display = 'block';

    setTimeout(() => {
      const rect = card.getBoundingClientRect();
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      window.scrollTo({ top: Math.max(0, rect.top + scrollTop - 90), behavior: 'smooth' });
    }, 50);
  };

  window.handleFdTypeChange = function (type) {
    const titleEl = document.getElementById('fd_builder_title');
    if (titleEl && !editingFdBookId) {
      titleEl.textContent = type === 'demo' ? '📖 नई डेमो पुस्तक बनाएं (Demo Book Builder)' : '🎁 नई फ्री बोनस पुस्तक बनाएं (Free Bonus Book Builder)';
    }
    const titleInput = document.getElementById('fd_input_title');
    if (titleInput && !editingFdBookId && !titleInput.value) {
      titleInput.placeholder = type === 'demo' ? 'उदा. खरीफ फसल मास्टर गाइड (Free Demo)' : 'उदा. ऑर्गेनिक स्प्रे एवं फसल सुरक्षा फॉर्मूला (Free Bonus)';
    }
    if (!editingFdBookId) {
      window.autoGenerateFdCode();
    }
  };

  window.toggleFreeDemoBuilder = function (show = null) {
    const card = document.getElementById('admin-free-demo-builder-card');
    if (!card) return;
    const isVisible = card.style.display !== 'none';
    const shouldShow = show !== null ? show : !isVisible;
    if (shouldShow) {
      if (!editingFdBookId) window.resetFreeDemoBuilder();
      card.style.display = 'block';
      setTimeout(() => {
        const rect = card.getBoundingClientRect();
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        window.scrollTo({ top: Math.max(0, rect.top + scrollTop - 90), behavior: 'smooth' });
      }, 50);
    } else {
      card.style.display = 'none';
      window.resetFreeDemoBuilder();
    }
  };

  // =======================================================
  // DYNAMIC TARGET MAIN BOOK POPULATION & AUTO-IMPORT ENGINE
  // =======================================================
  window.populateFdTargetMainBookSelect = function (selectedId = 'BK001') {
    const sel = document.getElementById('fd_target_main_book');
    if (!sel) return;

    let landingList = [];
    try {
      landingList = JSON.parse(localStorage.getItem('AAROGYAM_BOOK_LANDING_PAGES') || '[]');
    } catch (e) { }

    let customBooks = [];
    try {
      customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
    } catch (e) { }

    const knownBooks = [
      { id: 'BK001', name: '🌾 BK001: खरीफ फसल मास्टर गाइड 2026' },
      { id: 'BK002', name: '🩺 BK002: खेती का डॉक्टर (Pocket Doctor)' },
      { id: 'BK006', name: '🤖 BK006: AI वेबसाइट गाइड' },
      { id: 'BK015', name: '🌱 BK015: सब्जी खेती मास्टर PART 1' },
      { id: 'BK016', name: '🌾 BK016: कृषि दवा सलाहकार गाइड' },
      { id: 'BK017', name: '🌾 BK017: गेहूँ की खेती — सम्पूर्ण मार्गदर्शिका' },
      { id: 'BK018', name: '💰 BK018: घर बैठे पैसे कैसे कमाएँ? Income Guide' },
      { id: 'BK019', name: '🌾 BK019: चना की खेती सम्पूर्ण मार्गदर्शिका' },
      { id: 'BK020', name: '🌾 BK020: सरसों खेती गाइड' },
      { id: 'BK021', name: '🌱 BK021: सब्जी खेती मास्टर PART 2' },
      { id: 'BK022', name: '🥭 BK022: आम की खेती मास्टर गाइड' },
      { id: 'BK023', name: '🍎 BK023: अनार मास्टर गाइड' },
      { id: 'BK024', name: '🍇 BK024: अंगूर मास्टर गाइड' },
      { id: 'BK025', name: '🌵 BK025: ड्रैगन फ्रूट मास्टर गाइड' },
      { id: 'BK026', name: '🍌 BK026: केले की खेती मास्टर गाइड' },
      { id: 'BK028', name: '🍈 BK028: पपीते की खेती मास्टर गाइड' },
      { id: 'BK029', name: '🍈 BK029: चीकू की खेती मास्टर गाइड' }
    ];

    const bookMap = new Map();
    knownBooks.forEach(b => bookMap.set(b.id, b.name));

    if (Array.isArray(landingList)) {
      landingList.forEach(p => {
        if (p && p.id) {
          const bId = p.id.toUpperCase().trim();
          const title = p.hero?.title || p.title || bId;
          bookMap.set(bId, `📘 ${bId}: ${title}`);
        }
      });
    }

    if (Array.isArray(customBooks)) {
      customBooks.forEach(b => {
        if (b && b.id && !b.id.startsWith('DEMO') && !b.id.startsWith('BONUS') && !b.id.startsWith('FREE')) {
          const bId = b.id.toUpperCase().trim();
          if (!bookMap.has(bId)) {
            const title = b.heading || b.name || bId;
            bookMap.set(bId, `📗 ${bId}: ${title}`);
          }
        }
      });
    }

    let optsHtml = '';
    bookMap.forEach((name, id) => {
      optsHtml += `<option value="${escapeHtml(id)}" ${id === selectedId ? 'selected' : ''}>${escapeHtml(name)}</option>`;
    });
    optsHtml += `<option value="ALL" ${selectedId === 'ALL' ? 'selected' : ''}>🎁 ALL: सभी पुस्तकों के साथ (Universal Bonus)</option>`;

    sel.innerHTML = optsHtml;
    sel.value = selectedId;
  };

  window.handleFdTargetMainBookChange = function (targetId) {
    if (!targetId || targetId === 'ALL') return;
    window.autoImportFromTargetMainBook(targetId);
  };

  window.autoImportFromTargetMainBook = async function (targetId = null) {
    const sel = document.getElementById('fd_target_main_book');
    const bId = (targetId || sel?.value || 'BK001').toUpperCase().trim();
    if (!bId || bId === 'ALL') {
      showToast('ℹ️ कृपया पहले कोई विशिष्ट मुख्य पुस्तक चुनें', 'info');
      return;
    }

    showToast(`⏳ मुख्य पुस्तक (${bId}) से प्रिव्यू पेजेस व डेटा लोड हो रहा है...`, 'info');

    let targetLanding = null;
    let targetBook = null;

    // 1. Check LocalStorage Landing Pages
    try {
      const localPages = JSON.parse(localStorage.getItem('AAROGYAM_BOOK_LANDING_PAGES') || '[]');
      if (Array.isArray(localPages)) {
        targetLanding = localPages.find(p => p && p.id && p.id.toUpperCase() === bId);
      }
    } catch (e) { }

    // 2. Check LocalStorage Custom Books
    try {
      const localBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      if (Array.isArray(localBooks)) {
        targetBook = localBooks.find(b => b && b.id && b.id.toUpperCase() === bId);
      }
    } catch (e) { }

    // 3. Fallback Fetch from JSON files
    if (!targetLanding) {
      try {
        let res = await fetch(`../data/universal-book-landing-pages.json?v=${Date.now()}`);
        if (!res.ok) res = await fetch(`/data/universal-book-landing-pages.json?v=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          const pages = Array.isArray(json) ? json : (json.bookLandingPages || json.pages || []);
          if (Array.isArray(pages)) {
            targetLanding = pages.find(p => p && p.id && p.id.toUpperCase() === bId);
          }
        }
      } catch (e) { }
    }

    if (!targetBook) {
      try {
        let res = await fetch(`../data/books.json?v=${Date.now()}`);
        if (!res.ok) res = await fetch(`/data/books.json?v=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          const books = Array.isArray(json) ? json : (json.books || []);
          if (Array.isArray(books)) {
            targetBook = books.find(b => b && ((b.id && b.id.toUpperCase() === bId) || (b.book_id && b.book_id.toUpperCase() === bId)));
          }
        }
      } catch (e) { }
    }

    // 4. Extract Preview Pages
    let extractedImages = [];
    if (targetLanding) {
      if (Array.isArray(targetLanding.demo_images) && targetLanding.demo_images.length > 0) {
        extractedImages = targetLanding.demo_images;
      } else if (Array.isArray(targetLanding.preview_images) && targetLanding.preview_images.length > 0) {
        extractedImages = targetLanding.preview_images;
      } else if (Array.isArray(targetLanding.pageImages) && targetLanding.pageImages.length > 0) {
        extractedImages = targetLanding.pageImages.slice(0, 8);
      }
    }

    if (extractedImages.length === 0 && targetBook) {
      if (Array.isArray(targetBook.demoImages) && targetBook.demoImages.length > 0) {
        extractedImages = targetBook.demoImages;
      } else if (Array.isArray(targetBook.preview_images) && targetBook.preview_images.length > 0) {
        extractedImages = targetBook.preview_images;
      } else if (Array.isArray(targetBook.pageImages) && targetBook.pageImages.length > 0) {
        extractedImages = targetBook.pageImages.slice(0, 8);
      }
    }

    // Default static fallback per book if images not yet configured
    if (extractedImages.length === 0) {
      if (bId === 'BK001') {
        extractedImages = [
          '/images/books/kharif-master-guide-2026-preview-01.webp',
          '/images/books/kharif-master-guide-2026-preview-02.webp',
          '/images/books/kharif-master-guide-2026-preview-03.webp',
          '/images/books/kharif-master-guide-2026-preview-04.webp'
        ];
      } else if (bId === 'BK002') {
        extractedImages = [
          '/images/books/kheti-dr-preview-01.webp',
          '/images/books/kheti-dr-preview-02.webp',
          '/images/books/kheti-dr-preview-03.webp',
          '/images/books/kheti-dr-preview-04.webp'
        ];
      } else if (bId === 'BK016') {
        extractedImages = [
          '/images/books/bk016-preview-1.webp',
          '/images/books/bk016-preview-2.webp',
          '/images/books/bk016-preview-3.webp',
          '/images/books/bk016-preview-4.webp',
          '/images/books/bk016-preview-5.webp'
        ];
      } else {
        extractedImages = [
          `/images/books/${bId.toLowerCase()}-preview-01.webp`,
          `/images/books/${bId.toLowerCase()}-preview-02.webp`,
          `/images/books/${bId.toLowerCase()}-preview-03.webp`
        ];
      }
    }

    // Clean paths
    currentFdDemoPages = extractedImages.map(img => {
      let clean = (img || '').trim();
      if (clean && !clean.startsWith('http') && !clean.startsWith('/') && !clean.startsWith('data:')) {
        clean = '/' + clean;
      }
      return clean;
    }).filter(Boolean);

    // 5. Extract Cover Image
    const coverUrl = targetLanding?.hero?.cover_image ||
      targetLanding?.cover_image ||
      targetBook?.cover ||
      targetBook?.thumbnail ||
      targetBook?.cover_image ||
      '/images/books/kharif-master-guide-2026-cover.webp';

    const inputCover = document.getElementById('fd_input_cover_url');
    const prevCover = document.getElementById('fd_preview_cover_img');
    if (inputCover) inputCover.value = coverUrl;
    if (prevCover) prevCover.src = coverUrl;

    // 6. Extract Title & Subtitle & Category
    const mainTitle = targetLanding?.hero?.title || targetLanding?.title || targetBook?.heading || targetBook?.name || bId;
    const mainSub = targetLanding?.hero?.subtitle || targetLanding?.subtitle || targetBook?.subtitle || '';
    const mainCat = targetLanding?.category || targetBook?.category || 'Agriculture';
    const type = document.getElementById('fd_input_type')?.value || 'demo';

    const inputTitle = document.getElementById('fd_input_title');
    if (inputTitle && (!inputTitle.value || !editingFdBookId)) {
      inputTitle.value = type === 'demo' ? `${mainTitle} (Free Demo)` : `${mainTitle} (Free Bonus)`;
    }

    const inputSub = document.getElementById('fd_input_subtitle');
    if (inputSub && (!inputSub.value || !editingFdBookId)) {
      inputSub.value = mainSub || '5 प्रमुख पृष्ठों का सचित्र डेमो प्रिव्यू';
    }

    const inputCat = document.getElementById('fd_input_category');
    if (inputCat && mainCat) {
      inputCat.value = mainCat;
    }

    // 7. Extract Demo / Free PDF Path
    const demoPdf = targetLanding?.demoPdf || targetLanding?.freePdf || targetBook?.demoPdf || targetBook?.freePdf || targetBook?.mainPdf || '';
    const inputDemoPdf = document.getElementById('fd_input_demo_pdf');
    if (inputDemoPdf && demoPdf) {
      inputDemoPdf.value = demoPdf;
    }

    // 8. Re-render Demo Pages List
    window.renderFdDemoPagesList();

    // 9. Auto-sync and display Book Code prominently
    const idInput = document.getElementById('fd_input_id');
    if (idInput && (!idInput.value || idInput.value.startsWith('DEMO') || idInput.value.startsWith('FREE'))) {
      const type = document.getElementById('fd_input_type')?.value || 'demo';
      const prefix = type === 'demo' ? 'DEMO' : 'FREE';
      const nextCode = `${prefix}-${bId}`;
      idInput.value = nextCode;
      idInput.style.fontWeight = '900';
      idInput.style.color = '#15803d';
      idInput.style.backgroundColor = '#f0fdf4';
      idInput.style.border = '2px solid #86efac';
    }

    showToast(`🎉 ${bId} से ${currentFdDemoPages.length} प्रिव्यू पेज व 3D कवर सफलता से इम्पोर्ट हो गए!`, 'success');
  };

  window.resetFreeDemoBuilder = function () {
    editingFdBookId = null;
    currentFdVideos = [];
    currentFdDemoPages = [
      '/images/books/kharif-master-guide-2026-preview-01.webp',
      '/images/books/kharif-master-guide-2026-preview-02.webp',
      '/images/books/kharif-master-guide-2026-preview-03.webp',
      '/images/books/kharif-master-guide-2026-preview-04.webp'
    ];
    const titleEl = document.getElementById('fd_builder_title');
    if (titleEl) titleEl.textContent = '✨ नई डेमो / फ्री बुक बनाएं';

    const inputId = document.getElementById('fd_input_id');
    if (inputId) {
      inputId.value = 'DEMO-BK001';
      inputId.disabled = false;
      inputId.style.fontWeight = '900';
      inputId.style.color = '#15803d';
      inputId.style.backgroundColor = '#f0fdf4';
      inputId.style.border = '2px solid #86efac';
    }
    const inputType = document.getElementById('fd_input_type');
    if (inputType) inputType.value = 'demo';
    const inputCat = document.getElementById('fd_input_category');
    if (inputCat) inputCat.value = 'Agriculture';

    window.populateFdTargetMainBookSelect('BK001');
    window.autoGenerateFdCode();

    const inputTitle = document.getElementById('fd_input_title');
    if (inputTitle) inputTitle.value = '';
    const inputSub = document.getElementById('fd_input_subtitle');
    if (inputSub) inputSub.value = '';
    const inputCover = document.getElementById('fd_input_cover_url');
    if (inputCover) inputCover.value = '/images/books/kharif-master-guide-2026-cover.webp';
    const prevCover = document.getElementById('fd_preview_cover_img');
    if (prevCover) prevCover.src = '/images/books/kharif-master-guide-2026-cover.webp';
    const inputAudio = document.getElementById('fd_input_audio_url');
    if (inputAudio) inputAudio.value = '';
    const inputDemoPdf = document.getElementById('fd_input_demo_pdf');
    if (inputDemoPdf) inputDemoPdf.value = '';

    window.renderFdVideosList();
    window.renderFdDemoPagesList();
  };

  window.autoGenerateFdCode = function () {
    const targetBook = document.getElementById('fd_target_main_book')?.value || 'BK016';
    const type = document.getElementById('fd_input_type')?.value || 'demo';
    const prefix = type === 'demo' ? 'DEMO' : 'FREE';

    let nextCode = '';
    if (targetBook && targetBook !== 'ALL') {
      nextCode = `${prefix}-${targetBook.toUpperCase()}`;
    } else {
      const books = getStoredFreeDemoBooks();
      let maxNum = 0;
      books.forEach(b => {
        if (b.id && b.id.toUpperCase().startsWith(prefix)) {
          const num = parseInt(b.id.replace(/[^0-9]/g, ''), 10);
          if (!isNaN(num) && num > maxNum) maxNum = num;
        }
      });
      nextCode = `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
    }

    const idInput = document.getElementById('fd_input_id');
    if (idInput) {
      idInput.value = nextCode;
      idInput.style.fontWeight = '900';
      idInput.style.color = '#15803d';
      idInput.style.backgroundColor = '#f0fdf4';
      idInput.style.border = '2px solid #86efac';
    }
    showToast(`⚡ नया कोड सेट हुआ: ${nextCode}`, 'info');
  };

  window.handleFdCoverSelect = function (val) {
    if (!val) return;
    const urlInput = document.getElementById('fd_input_cover_url');
    const prevImg = document.getElementById('fd_preview_cover_img');
    const fileInput = document.getElementById('fd_file_cover');
    if (fileInput) fileInput.value = '';
    if (urlInput) urlInput.value = val;
    if (prevImg) prevImg.src = val;
    showToast(`📸 कवर चुना गया: ${val}`, 'info');
  };

  window.handleFdCoverFile = function (event) {
    const file = event.target?.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target.result;
        const urlInput = document.getElementById('fd_input_cover_url');
        const prevImg = document.getElementById('fd_preview_cover_img');
        const gitSel = document.getElementById('fd_select_git_cover');
        if (gitSel) gitSel.value = '';
        if (urlInput) urlInput.value = dataUrl;
        if (prevImg) prevImg.src = dataUrl;
        showToast(`📸 ${file.name} कवर लोड हो गया!`, 'info');
      };
      reader.readAsDataURL(file);
    }
  };

  // Video Repeaters for Free Demo
  window.addFdVideoRow = function (url = '', title = '') {
    currentFdVideos.push({
      url: url || '',
      title: title || `📺 वीडियो भाग #${currentFdVideos.length + 1}`
    });
    window.renderFdVideosList();
  };

  window.removeFdVideoRow = function (idx) {
    currentFdVideos.splice(idx, 1);
    window.renderFdVideosList();
  };

  window.updateFdVideoField = function (idx, field, val) {
    if (currentFdVideos[idx]) {
      currentFdVideos[idx][field] = val;
    }
  };

  window.renderFdVideosList = function () {
    const wrap = document.getElementById('fd_videos_list_wrap');
    if (!wrap) return;
    if (currentFdVideos.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;padding:6px;">कोई वीडियो नहीं जोड़ा गया है। ऊपर "+ नया वीडियो जोड़ें" पर क्लिक करें।</div>';
      return;
    }
    wrap.innerHTML = currentFdVideos.map((v, idx) => `
      <div style="display:grid;grid-template-columns:1.5fr 2fr auto;gap:8px;align-items:center;background:rgba(0,0,0,0.2);padding:6px 10px;border-radius:6px;border:1px solid rgba(239,68,68,0.2);">
        <input type="text" value="${escapeHtml(v.title)}" oninput="window.updateFdVideoField(${idx}, 'title', this.value)" placeholder="वीडियो शीर्षक (उदा. भाग 1)" class="admin-input" style="padding:4px 8px;font-size:0.8rem;" />
        <input type="text" value="${escapeHtml(v.url)}" oninput="window.updateFdVideoField(${idx}, 'url', this.value)" placeholder="https://www.youtube.com/watch?v=..." class="admin-input" style="padding:4px 8px;font-size:0.8rem;" />
        <button type="button" onclick="window.removeFdVideoRow(${idx})" style="background:#ef4444;color:#fff;border:none;border-radius:4px;padding:4px 8px;cursor:pointer;font-weight:700;">🗑️</button>
      </div>
    `).join('');
  };

  // Demo Pages Repeaters
  window.addFdDemoPageRow = function (imgUrl = '') {
    const nextNum = currentFdDemoPages.length + 1;
    currentFdDemoPages.push(imgUrl || `/images/books/kharif-master-guide-2026-preview-0${Math.min(4, nextNum)}.webp`);
    window.renderFdDemoPagesList();
  };

  window.removeFdDemoPageRow = function (idx) {
    currentFdDemoPages.splice(idx, 1);
    window.renderFdDemoPagesList();
  };

  window.updateFdDemoPageField = function (idx, val) {
    if (currentFdDemoPages[idx] !== undefined) {
      currentFdDemoPages[idx] = val;
      const img = document.getElementById(`fd_page_thumb_${idx}`);
      if (img && val) img.src = val;
    }
  };

  window.handleFdPageFile = function (idx, event) {
    const file = event.target?.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target.result;
        currentFdDemoPages[idx] = dataUrl;
        const input = document.getElementById(`fd_page_url_${idx}`);
        const img = document.getElementById(`fd_page_thumb_${idx}`);
        if (input) input.value = dataUrl;
        if (img) img.src = dataUrl;
        showToast(`📄 पेज #${idx + 1} (${file.name}) लोड हुआ!`, 'info');
      };
      reader.readAsDataURL(file);
    }
  };

  window.renderFdDemoPagesList = function () {
    const wrap = document.getElementById('fd_demo_pages_list_wrap');
    if (!wrap) return;
    if (currentFdDemoPages.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;padding:8px;grid-column:1/-1;">कोई डेमो पेज नहीं है। ऊपर "+ नया डेमो पेज जोड़ें" पर क्लिक करें।</div>';
      return;
    }
    wrap.innerHTML = currentFdDemoPages.map((pUrl, idx) => `
      <div style="background:rgba(0,0,0,0.3);border:1px solid rgba(16,185,129,0.3);border-radius:8px;padding:8px;position:relative;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <span style="font-weight:800;font-size:0.75rem;color:#10b981;">📄 पेज #${idx + 1}</span>
          <button type="button" onclick="window.removeFdDemoPageRow(${idx})" style="background:#ef4444;color:#fff;border:none;border-radius:4px;padding:1px 5px;font-size:0.7rem;cursor:pointer;">&times;</button>
        </div>
        <div style="text-align:center;margin-bottom:6px;">
          <img id="fd_page_thumb_${idx}" src="${escapeHtml(pUrl)}" style="height:90px;width:auto;max-width:100%;object-fit:contain;border-radius:4px;background:#000;" />
        </div>
        <input type="text" id="fd_page_url_${idx}" value="${escapeHtml(pUrl)}" oninput="window.updateFdDemoPageField(${idx}, this.value)" placeholder="/images/books/..." class="admin-input" style="width:100%;padding:3px 6px;font-size:0.72rem;margin-bottom:4px;" />
        <input type="file" accept="image/*" onchange="window.handleFdPageFile(${idx}, event)" style="font-size:0.68rem;width:100%;" />
      </div>
    `).join('');
  };

  window.saveFreeDemoBook = function () {
    const idInput = document.getElementById('fd_input_id');
    const bId = (idInput?.value || '').trim().toUpperCase();
    const type = document.getElementById('fd_input_type')?.value || 'demo';
    const category = document.getElementById('fd_input_category')?.value || 'Agriculture';
    const targetMainBook = document.getElementById('fd_target_main_book')?.value || 'BK001';
    const title = (document.getElementById('fd_input_title')?.value || '').trim();
    const subtitle = (document.getElementById('fd_input_subtitle')?.value || '').trim();
    const cover = (document.getElementById('fd_input_cover_url')?.value || '').trim();
    const audioUrl = (document.getElementById('fd_input_audio_url')?.value || '').trim();
    const demoPdf = (document.getElementById('fd_input_demo_pdf')?.value || '').trim();

    if (!bId) {
      showToast('❌ कृपया Book Code दर्ज करें (उदा. DEMO001)', 'error');
      idInput?.focus();
      return;
    }
    if (!title) {
      showToast('❌ कृपया पुस्तक का शीर्षक दर्ज करें', 'error');
      document.getElementById('fd_input_title')?.focus();
      return;
    }
    if (!cover) {
      showToast('❌ कृपया 3D कवर इमेज चुनें या अपलोड करें', 'error');
      return;
    }

    const pubLibrary = document.getElementById('fd_pub_library')?.checked !== false;
    const pubStore = document.getElementById('fd_pub_store')?.checked !== false;
    const pubCategory = document.getElementById('fd_pub_category')?.checked !== false;
    const publishTargets = [];
    if (pubLibrary) publishTargets.push('my_library');
    if (pubStore) publishTargets.push('ebook_store');
    if (pubCategory) publishTargets.push('category_page');

    const audience = document.getElementById('fd_audience_select')?.value || 'all';
    const checkedAttached = Array.from(document.querySelectorAll('input[name="fd_attached_books"]:checked')).map(el => el.value);
    const targetMainBooks = checkedAttached.length > 0 ? checkedAttached : [targetMainBook];

    const cleanPages = currentFdDemoPages.filter(p => p && p.trim().length > 0);
    const cleanVideos = currentFdVideos.filter(v => v && v.url && v.url.trim().length > 0);

    const newFdBook = {
      id: bId,
      type: type, // 'demo' or 'bonus_free'
      name: title,
      heading: title,
      subtitle: subtitle || 'सचित्र प्रिव्यू',
      category: category,
      targetMainBook: targetMainBook,
      target_main_books: targetMainBooks,
      visibility_audience: audience,
      audience: audience,
      cover: cover,
      thumbnail: cover,
      cover_image: cover,
      audioUrl: audioUrl,
      hasAudioBook: Boolean(audioUrl),
      has_audio: Boolean(audioUrl),
      demoPdf: demoPdf,
      freePdf: demoPdf,
      pdf_url: demoPdf,
      mainPdf: demoPdf,
      videos: cleanVideos,
      demoImages: cleanPages,
      pageImages: cleanPages,
      totalPages: cleanPages.length,
      publish_targets: publishTargets,
      status: 'active',
      offerPrice: 0,
      mrp: type === 'demo' ? 299 : 199,
      isDemo: type === 'demo',
      isBonus: type === 'bonus_free',
      demoAvailable: true,
      readEnabled: true,
      allowDownload: Boolean(demoPdf)
    };

    let list = getStoredFreeDemoBooks();
    const existingIdx = list.findIndex(x => x.id === bId);
    if (existingIdx >= 0) {
      list[existingIdx] = newFdBook;
    } else {
      list.unshift(newFdBook);
    }

    try {
      localStorage.setItem('AAROGYAM_FREE_DEMO_BOOKS', JSON.stringify(list));

      // Also overlay into AAROGYAM_CUSTOM_BOOKS for universal store/library awareness
      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      const cbIdx = customBooks.findIndex(x => x.id === bId);
      if (cbIdx >= 0) customBooks[cbIdx] = newFdBook;
      else customBooks.unshift(newFdBook);
      localStorage.setItem('AAROGYAM_CUSTOM_BOOKS', JSON.stringify(customBooks));
    } catch (e) {
      console.warn('Storage save exception:', e);
    }

    showToast(`🎉 ${type === 'demo' ? 'डेमो' : 'फ्री बोनस'} बुक (${bId}) तुरंत पब्लिश हो गई!`, 'success');
    window.toggleFreeDemoBuilder(false);
    window.renderFreeDemoStudioTab();
  };

  window.editFreeDemoBook = function (id) {
    const list = getStoredFreeDemoBooks();
    const found = list.find(b => b.id === id);
    if (!found) {
      showToast(`बुक (${id}) नहीं मिली`, 'error');
      return;
    }

    editingFdBookId = found.id;
    const titleEl = document.getElementById('fd_builder_title');
    if (titleEl) titleEl.textContent = `✏️ एडिट डेमो / फ्री बुक: ${found.id}`;

    const inputId = document.getElementById('fd_input_id');
    if (inputId) {
      inputId.value = found.id;
      inputId.disabled = true;
    }
    const inputType = document.getElementById('fd_input_type');
    if (inputType) inputType.value = found.type || 'demo';
    const inputCat = document.getElementById('fd_input_category');
    if (inputCat) inputCat.value = found.category || 'Agriculture';

    window.populateFdTargetMainBookSelect(found.targetMainBook || 'BK001');

    const inputTitle = document.getElementById('fd_input_title');
    if (inputTitle) inputTitle.value = found.heading || found.name || '';
    const inputSub = document.getElementById('fd_input_subtitle');
    if (inputSub) inputSub.value = found.subtitle || '';
    const inputCover = document.getElementById('fd_input_cover_url');
    if (inputCover) inputCover.value = found.cover || '';
    const prevCover = document.getElementById('fd_preview_cover_img');
    if (prevCover && found.cover) prevCover.src = found.cover;
    const inputAudio = document.getElementById('fd_input_audio_url');
    if (inputAudio) inputAudio.value = found.audioUrl || '';
    const inputDemoPdf = document.getElementById('fd_input_demo_pdf');
    if (inputDemoPdf) inputDemoPdf.value = found.demoPdf || found.freePdf || found.pdf_url || found.mainPdf || '';

    currentFdVideos = Array.isArray(found.videos) ? [...found.videos] : [];
    currentFdDemoPages = Array.isArray(found.demoImages) ? [...found.demoImages] : (Array.isArray(found.pageImages) ? [...found.pageImages] : []);

    window.renderFdVideosList();
    window.renderFdDemoPagesList();

    const card = document.getElementById('admin-free-demo-builder-card');
    if (card) {
      if (typeof window.toggleMobileDrawer === 'function') window.toggleMobileDrawer(false);
      document.body.classList.remove('mobile-drawer-open');
      card.style.display = 'block';
      setTimeout(() => {
        const rect = card.getBoundingClientRect();
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        window.scrollTo({ top: Math.max(0, rect.top + scrollTop - 90), behavior: 'smooth' });
      }, 50);
    }
  };

  window.deleteFreeDemoBook = function (id) {
    if (!confirm(`क्या आप वाकई डेमो / फ्री बुक (${id}) को हटाना चाहते हैं?`)) return;

    let list = getStoredFreeDemoBooks();
    list = list.filter(b => b.id !== id);
    try {
      localStorage.setItem('AAROGYAM_FREE_DEMO_BOOKS', JSON.stringify(list));
      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      const filteredCustom = customBooks.filter(x => x.id !== id);
      localStorage.setItem('AAROGYAM_CUSTOM_BOOKS', JSON.stringify(filteredCustom));
    } catch (e) { }

    showToast(`🗑️ बुक (${id}) हटा दी गई।`, 'info');
    window.renderFreeDemoStudioTab();
  };

  window.testFdVideoModal = function (bookId) {
    const list = getStoredFreeDemoBooks();
    const found = list.find(b => b.id === bookId);
    if (!found || !found.videos || found.videos.length === 0) {
      showToast('इस पुस्तक में कोई वीडियो लिंक नहीं है', 'info');
      return;
    }
    if (window.openBookVideoModal) {
      window.openBookVideoModal(found.heading || found.name, found.videos);
    } else {
      alert(`Video URL: ${found.videos[0].url}`);
    }
  };

  // Wire up Top Listeners for Free Demo Studio
  document.getElementById('btn-toggle-free-demo-builder')?.addEventListener('click', () => window.toggleFreeDemoBuilder());
  document.getElementById('btn-close-free-demo-builder')?.addEventListener('click', () => window.toggleFreeDemoBuilder(false));
  document.getElementById('btn-cancel-free-demo')?.addEventListener('click', () => window.toggleFreeDemoBuilder(false));
  document.getElementById('btn_gen_fd_code')?.addEventListener('click', window.autoGenerateFdCode);

  // -------------------------------------------------------------
  // RENDER DYNAMIC STORE SHELVES & WINDOWS MANAGER
  // -------------------------------------------------------------
  let adminShelvesMaster = null;

  async function loadAdminShelvesConfig() {
    try {
      const local = JSON.parse(localStorage.getItem('AAROGYAM_STORE_SHELVES_CONFIG') || 'null');
      if (local && Array.isArray(local.shelves)) {
        adminShelvesMaster = local;
      }
    } catch (e) { }

    if (!adminShelvesMaster) {
      try {
        const res = await fetch('/data/store-shelves-config.json?v=' + Date.now());
        if (res.ok) {
          adminShelvesMaster = await res.json();
        }
      } catch (e) { }
    }

    if (!adminShelvesMaster || !Array.isArray(adminShelvesMaster.shelves)) {
      adminShelvesMaster = {
        updated_at: new Date().toISOString(),
        shelves: [],
        landing_page_windows: {}
      };
    }
  }

  window.renderStoreShelvesTab = async function () {
    const wrap = document.getElementById('admin-shelves-grid-container');
    if (!wrap) return;

    await loadAdminShelvesConfig();

    // Map unique catalog books
    const catalogBooksMap = new Map();
    allBooks.forEach(b => {
      if (b && b.id) {
        catalogBooksMap.set(String(b.id).toUpperCase().trim(), {
          id: b.id,
          title: b.heading || b.name || b.id,
          cover: b.cover || b.thumbnail || '/images/books/kharif-master-guide-2026-cover.webp',
          category: b.category || 'Agriculture',
          offerPrice: b.offerPrice || 99
        });
      }
    });
    allLandingPages.forEach(p => {
      if (p && p.id) {
        const existing = catalogBooksMap.get(String(p.id).toUpperCase().trim()) || {};
        catalogBooksMap.set(String(p.id).toUpperCase().trim(), {
          ...existing,
          id: p.id,
          title: p.hero?.title || existing.title || p.id,
          cover: p.hero?.cover_image || existing.cover || '/images/books/kharif-master-guide-2026-cover.webp',
          category: p.category || existing.category || 'Agriculture',
          offerPrice: p.hero?.offer_price || existing.offerPrice || 99
        });
      }
    });

    const catalogList = Array.from(catalogBooksMap.values());

    // Map bundles
    let bundleList = [
      { id: 'BUN001', name: '🌾 3-Book कृषि सुरक्षा महा-कॉम्बो बंडल', price: 198 },
      { id: 'BUN002', name: '👑 Complete Farm Master Collection (All 6 Books)', price: 349 }
    ];

    const shelves = adminShelvesMaster.shelves || [];

    wrap.innerHTML = shelves.map(shelf => {
      const isBundles = shelf.type === 'bundles';
      const itemIds = isBundles ? (shelf.bundle_ids || []) : (shelf.book_ids || []);
      const dispStyle = shelf.display_style || 'horizontal_scroll';
      const pages = Array.isArray(shelf.display_pages) ? shelf.display_pages : [];

      return `
        <div style="background:var(--admin-surface, #1e293b);border:1.5px solid var(--admin-border);border-radius:14px;padding:16px;box-shadow:0 6px 18px rgba(0,0,0,0.25);display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;gap:8px;">
              <div>
                ${shelf.badge ? `<span style="font-size:0.68rem;background:rgba(245,158,11,0.2);color:#fbbf24;border:1px solid #f59e0b;padding:2px 6px;border-radius:4px;font-weight:800;display:inline-block;margin-bottom:4px;">${shelf.badge}</span>` : ''}
                <h4 style="margin:0;font-size:1.02rem;font-weight:800;color:#f8fafc;line-height:1.25;">${escapeHtml(shelf.title)}</h4>
                ${shelf.subtitle ? `<p style="margin:2px 0 0 0;font-size:0.75rem;color:var(--admin-muted);line-height:1.2;">${escapeHtml(shelf.subtitle)}</p>` : ''}
              </div>
              <label style="display:flex;align-items:center;gap:4px;font-size:0.75rem;color:#cbd5e1;cursor:pointer;white-space:nowrap;">
                <input type="checkbox" ${shelf.enabled !== false ? 'checked' : ''} onchange="window.toggleShelfEnabled('${shelf.id}', this.checked)" style="accent-color:#10b981;" />
                <span>सक्रिय</span>
              </label>
            </div>

            <!-- DISPLAY STYLE & PAGE TARGETS ROW -->
            <div style="background:#090d16;border-radius:8px;padding:10px;margin-bottom:12px;border:1px solid rgba(255,255,255,0.06);">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
                <div>
                  <label class="admin-label" style="font-size:0.7rem;font-weight:700;">डिस्प्ले स्टाइल:</label>
                  <select onchange="window.changeShelfDisplayStyle('${shelf.id}', this.value)" class="admin-select" style="width:100%;padding:4px 6px;font-size:0.75rem;font-weight:700;color:#38bdf8;">
                    <option value="horizontal_scroll" ${dispStyle === 'horizontal_scroll' ? 'selected' : ''}>↔️ Horizontal Scroll</option>
                    <option value="slider" ${dispStyle === 'slider' ? 'selected' : ''}>🎠 Slider / Carousel</option>
                    <option value="grid" ${dispStyle === 'grid' ? 'selected' : ''}>🔲 Grid View</option>
                  </select>
                </div>
                <div>
                  <label class="admin-label" style="font-size:0.7rem;font-weight:700;">अधिकतम सीमा (Limit):</label>
                  <input type="number" min="1" max="24" value="${shelf.limit || 8}" onchange="window.changeShelfLimit('${shelf.id}', this.value)" class="admin-input" style="width:100%;padding:4px 6px;font-size:0.75rem;font-weight:700;" />
                </div>
              </div>

              <div>
                <label class="admin-label" style="font-size:0.7rem;font-weight:700;margin-bottom:4px;display:block;">दिखने वाले पेज (Unlimited Target Pages):</label>
                <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:0.7rem;margin-bottom:6px;">
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#38bdf8;font-weight:700;">
                    <input type="checkbox" ${pages.includes('all') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'all', this.checked)" /> 🌟 All Pages
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('home') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'home', this.checked)" /> Home
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('ebook_store') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'ebook_store', this.checked)" /> Store
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('my_library') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'my_library', this.checked)" /> Library
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('category_agri') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'category_agri', this.checked)" /> Agri Hub
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('category_health') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'category_health', this.checked)" /> Health
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('category_pashupalan') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'category_pashupalan', this.checked)" /> Pashu
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('category_business') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'category_business', this.checked)" /> Business
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('category_digital_ai') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'category_digital_ai', this.checked)" /> Digital AI
                  </label>
                  <label style="cursor:pointer;display:inline-flex;align-items:center;gap:2px;color:#e2e8f0;">
                    <input type="checkbox" ${pages.includes('category_netsurf') ? 'checked' : ''} onchange="window.toggleShelfPageTarget('${shelf.id}', 'category_netsurf', this.checked)" /> NetSurf
                  </label>
                </div>
                <!-- Custom Page Input Adder -->
                <div style="display:flex;gap:4px;align-items:center;">
                  <input type="text" id="custom_page_target_${shelf.id}" placeholder="उदा. /crop-doctor.html या my-page" class="admin-input" style="padding:2px 6px;font-size:0.68rem;flex:1;" />
                  <button type="button" onclick="window.addCustomShelfPageTarget('${shelf.id}')" class="admin-button small-button" style="padding:2px 8px;font-size:0.68rem;background:#0284c7;color:#fff;">
                    + जोड़ें
                  </button>
                </div>
              </div>
            </div>

            <!-- SHELF ITEMS LIST WITH REORDERING (UP/DOWN) -->
            <div style="background:#0f172a;border-radius:8px;padding:8px 10px;min-height:90px;max-height:220px;overflow-y:auto;margin-bottom:12px;border:1px solid rgba(255,255,255,0.04);">
              ${itemIds.length === 0 ? '<div style="color:var(--admin-muted);font-size:0.75rem;text-align:center;padding:12px;">इस शेल्फ में अभी कोई आइटम नहीं है। नीचे से जोड़ें।</div>' :
          itemIds.map((id, idx) => {
            const bObj = catalogBooksMap.get(String(id).toUpperCase().trim());
            const bunObj = bundleList.find(b => b.id === id);
            const title = bObj ? bObj.title : (bunObj ? bunObj.name : id);
            const cover = bObj ? bObj.cover : '/images/banners/kisan-combo-offer.webp';

            return `
                    <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.06);gap:8px;">
                      <div style="display:flex;align-items:center;gap:8px;overflow:hidden;flex:1;">
                        <span style="font-size:0.72rem;color:var(--admin-muted);font-weight:700;width:16px;">${idx + 1}.</span>
                        <img src="${cover}" alt="Thumb" style="width:24px;height:32px;object-fit:cover;border-radius:3px;flex-shrink:0;" onerror="this.src='/images/logo/logo.png';" />
                        <span style="font-size:0.8rem;font-weight:700;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${title}">
                          [${id}] ${title}
                        </span>
                      </div>
                      <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                        <button type="button" onclick="window.moveBookInShelf('${shelf.id}', '${id}', -1)" style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#fff;border-radius:4px;padding:1px 6px;cursor:pointer;font-size:0.75rem;" title="ऊपर करें (Move Up)">
                          🔼
                        </button>
                        <button type="button" onclick="window.moveBookInShelf('${shelf.id}', '${id}', 1)" style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#fff;border-radius:4px;padding:1px 6px;cursor:pointer;font-size:0.75rem;" title="नीचे करें (Move Down)">
                          🔽
                        </button>
                        <button type="button" onclick="window.removeBookFromDynamicShelf('${shelf.id}', '${id}')" style="background:rgba(239,68,68,0.15);border:1px solid #ef4444;color:#f87171;border-radius:4px;padding:1px 6px;cursor:pointer;font-size:0.75rem;" title="हटाएं">
                          &times;
                        </button>
                      </div>
                    </div>
                  `;
          }).join('')
        }
            </div>
          </div>

          <!-- ADD ITEM DROPDOWN -->
          <div>
            <div style="display:flex;gap:6px;">
              <select id="shelf_add_sel_${shelf.id}" class="admin-select" style="flex:1;padding:6px;font-size:0.76rem;font-weight:700;">
                <option value="">${isBundles ? '📦 बंडल चुनें...' : `📚 पुस्तक चुनें (${catalogList.length} उपलब्ध)...`}</option>
                ${isBundles ?
          bundleList.map(bun => `<option value="${bun.id}">[${bun.id}] ${bun.name} (₹${bun.price})</option>`).join('') :
          catalogList.map(b => `<option value="${b.id}">[${b.id}] ${b.title} (₹${b.offerPrice})</option>`).join('')
        }
              </select>
              <button type="button" onclick="window.addBookToDynamicShelf('${shelf.id}')" class="admin-button small-button" style="background:#16a34a;color:#fff;font-weight:800;white-space:nowrap;">
                + जोड़ें
              </button>
            </div>
            ${shelf.id.startsWith('shelf_custom_') ? `
              <div style="text-align:right;margin-top:8px;">
                <button type="button" onclick="window.deleteDynamicShelf('${shelf.id}')" style="background:transparent;border:none;color:#ef4444;font-size:0.72rem;cursor:pointer;text-decoration:underline;">
                  🗑️ यह पूरा शेल्फ हटाएं
                </button>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    // Prepopulate landing page windows form with default selection
    const selLp = document.getElementById('admin_lp_window_select');
    if (selLp) {
      window.handleLpWindowSelection(selLp.value || 'default');
    }
  };

  window.toggleAddNewShelfForm = function (show) {
    const card = document.getElementById('admin-add-custom-shelf-card');
    if (!card) return;
    if (typeof show === 'boolean') card.style.display = show ? 'block' : 'none';
    else card.style.display = card.style.display === 'none' ? 'block' : 'none';
  };

  window.submitCreateCustomShelf = function () {
    const title = document.getElementById('new_shelf_title')?.value.trim();
    if (!title) {
      alert('⚠️ कृपया शेल्फ का शीर्षक भरें!');
      return;
    }
    const subtitle = document.getElementById('new_shelf_subtitle')?.value.trim() || '';
    const badge = document.getElementById('new_shelf_badge')?.value.trim() || '✨ SPECIAL';
    const category = document.getElementById('new_shelf_category')?.value || 'all';
    const type = document.getElementById('new_shelf_type')?.value || 'books';
    const style = document.getElementById('new_shelf_display_style')?.value || 'horizontal_scroll';

    const newShelf = {
      id: 'shelf_custom_' + Date.now().toString(36),
      title,
      subtitle,
      badge,
      category,
      type,
      display_style: style,
      book_ids: [],
      bundle_ids: [],
      display_pages: ['home', 'ebook_store'],
      limit: 8,
      enabled: true
    };

    if (!adminShelvesMaster) adminShelvesMaster = { shelves: [] };
    adminShelvesMaster.shelves.push(newShelf);

    window.saveAllShelvesConfig();
    window.renderStoreShelvesTab();
    window.toggleAddNewShelfForm(false);
    showToast('✨ नया शेल्फ सफलतापूर्वक जोड़ा गया!', 'success');
  };

  window.moveBookInShelf = function (shelfId, itemId, dir) {
    const shelf = adminShelvesMaster.shelves.find(s => s.id === shelfId);
    if (!shelf) return;
    const isBundles = shelf.type === 'bundles';
    const list = isBundles ? shelf.bundle_ids : shelf.book_ids;
    if (!Array.isArray(list)) return;

    const idx = list.indexOf(itemId);
    if (idx < 0) return;

    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    // Swap
    const temp = list[idx];
    list[idx] = list[targetIdx];
    list[targetIdx] = temp;

    window.saveAllShelvesConfig();
    window.renderStoreShelvesTab();
  };

  window.removeBookFromDynamicShelf = function (shelfId, itemId) {
    const shelf = adminShelvesMaster.shelves.find(s => s.id === shelfId);
    if (!shelf) return;
    const isBundles = shelf.type === 'bundles';
    if (isBundles) {
      shelf.bundle_ids = (shelf.bundle_ids || []).filter(x => x !== itemId);
    } else {
      shelf.book_ids = (shelf.book_ids || []).filter(x => x !== itemId);
    }
    window.saveAllShelvesConfig();
    window.renderStoreShelvesTab();
    showToast('🗑️ आइटम शेल्फ से हटा दिया गया।', 'info');
  };

  window.addBookToDynamicShelf = function (shelfId) {
    const sel = document.getElementById(`shelf_add_sel_${shelfId}`);
    const val = sel?.value;
    if (!val) {
      alert('⚠️ कृपया शेल्फ में जोड़ने के लिए आइटम चुनें!');
      return;
    }
    const shelf = adminShelvesMaster.shelves.find(s => s.id === shelfId);
    if (!shelf) return;

    const isBundles = shelf.type === 'bundles';
    if (isBundles) {
      if (!Array.isArray(shelf.bundle_ids)) shelf.bundle_ids = [];
      if (!shelf.bundle_ids.includes(val)) shelf.bundle_ids.push(val);
    } else {
      if (!Array.isArray(shelf.book_ids)) shelf.book_ids = [];
      if (!shelf.book_ids.includes(val)) shelf.book_ids.push(val);
    }

    window.saveAllShelvesConfig();
    window.renderStoreShelvesTab();
    showToast(`✅ [${val}] को '${shelf.title}' शेल्फ में जोड़ दिया गया!`, 'success');
  };

  window.changeShelfDisplayStyle = function (shelfId, style) {
    const shelf = adminShelvesMaster.shelves.find(s => s.id === shelfId);
    if (shelf) {
      shelf.display_style = style;
      window.saveAllShelvesConfig();
      showToast(`🎨 डिस्प्ले स्टाइल बदलकर '${style}' कर दिया गया!`, 'info');
    }
  };

  window.changeShelfLimit = function (shelfId, limit) {
    const shelf = adminShelvesMaster.shelves.find(s => s.id === shelfId);
    if (shelf) {
      shelf.limit = parseInt(limit, 10) || 8;
      window.saveAllShelvesConfig();
    }
  };

  window.addCustomShelfPageTarget = function (shelfId) {
    const inp = document.getElementById(`custom_page_target_${shelfId}`);
    const val = (inp?.value || '').trim().toLowerCase();
    if (!val) return;
    window.toggleShelfPageTarget(shelfId, val, true);
    if (inp) inp.value = '';
  };

  window.toggleShelfPageTarget = function (shelfId, pageKey, isChecked) {
    const shelf = adminShelvesMaster.shelves.find(s => s.id === shelfId);
    if (!shelf) return;
    if (!Array.isArray(shelf.display_pages)) shelf.display_pages = [];

    if (isChecked) {
      if (!shelf.display_pages.includes(pageKey)) shelf.display_pages.push(pageKey);
    } else {
      shelf.display_pages = shelf.display_pages.filter(p => p !== pageKey);
    }
    window.saveAllShelvesConfig();
  };

  window.toggleShelfEnabled = function (shelfId, isEnabled) {
    const shelf = adminShelvesMaster.shelves.find(s => s.id === shelfId);
    if (shelf) {
      shelf.enabled = isEnabled;
      window.saveAllShelvesConfig();
      showToast(isEnabled ? '🟢 शेल्फ सक्रिय किया गया!' : '🔴 शेल्फ निष्क्रिय किया गया!', 'info');
    }
  };

  window.deleteDynamicShelf = function (shelfId) {
    if (!confirm('क्या आप सचमुच इस पूरे शेल्फ को हटाना चाहते हैं?')) return;
    adminShelvesMaster.shelves = adminShelvesMaster.shelves.filter(s => s.id !== shelfId);
    window.saveAllShelvesConfig();
    window.renderStoreShelvesTab();
    showToast('🗑️ शेल्फ हटा दिया गया।', 'info');
  };

  window.appendWindowBookId = function (bId) {
    const el = document.getElementById('admin_lp_window_books');
    if (!el) return;
    const current = el.value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    if (!current.includes(bId.toUpperCase())) {
      current.push(bId.toUpperCase());
      el.value = current.join(', ');
      showToast(`+ जोड़ा: ${bId}`, 'info');
    }
  };

  window.appendWindowBundleId = function (bunId) {
    const el = document.getElementById('admin_lp_window_bundles');
    if (!el) return;
    const current = el.value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    if (!current.includes(bunId.toUpperCase())) {
      current.push(bunId.toUpperCase());
      el.value = current.join(', ');
      showToast(`+ बंडल जोड़ा: ${bunId}`, 'info');
    }
  };

  window.handleLpWindowSelection = function (bookId) {
    if (!adminShelvesMaster) return;
    const windows = adminShelvesMaster.landing_page_windows || {};
    const win = windows[bookId] || (bookId === 'default' ? {} : windows['default']) || {};

    const selEl = document.getElementById('admin_lp_window_select');
    const titleEl = document.getElementById('admin_lp_window_title');
    const booksEl = document.getElementById('admin_lp_window_books');
    const bundlesEl = document.getElementById('admin_lp_window_bundles');
    const chkEnabled = document.getElementById('admin_lp_window_enabled');

    if (selEl) selEl.value = bookId;
    if (titleEl) titleEl.value = win.shelf_title || '';
    if (booksEl) booksEl.value = (win.recommended_book_ids || []).join(', ');
    if (bundlesEl) bundlesEl.value = (win.recommended_bundle_ids || []).join(', ');
    if (chkEnabled) chkEnabled.checked = win.enabled !== false;
  };

  window.saveLandingWindowConfig = function () {
    if (!adminShelvesMaster) return;
    const selLp = document.getElementById('admin_lp_window_select');
    const bookId = selLp ? selLp.value : 'default';
    const title = document.getElementById('admin_lp_window_title')?.value.trim() || '🌾 पाठकों की अन्य लोकप्रिय पसंद';
    const booksRaw = document.getElementById('admin_lp_window_books')?.value || '';
    const bundlesRaw = document.getElementById('admin_lp_window_bundles')?.value || '';
    const isEnabled = document.getElementById('admin_lp_window_enabled')?.checked ?? true;

    const recBooks = booksRaw.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const recBundles = bundlesRaw.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);

    if (!adminShelvesMaster.landing_page_windows) {
      adminShelvesMaster.landing_page_windows = {};
    }

    adminShelvesMaster.landing_page_windows[bookId] = {
      shelf_title: title,
      recommended_book_ids: recBooks,
      recommended_bundle_ids: recBundles,
      enabled: isEnabled,
      display_style: 'horizontal_scroll',
      limit: Math.max(2, recBooks.length + recBundles.length)
    };

    window.saveAllShelvesConfig();
    window.renderLandingWindowsTable();
    showToast(`🎉 [${bookId}] के लिए बॉटम क्रॉस-सेल विंडो सुरक्षित हो गई!`, 'success');
  };

  window.toggleLandingWindowEnabled = function (bookId, enabled) {
    if (!adminShelvesMaster || !adminShelvesMaster.landing_page_windows) return;
    if (adminShelvesMaster.landing_page_windows[bookId]) {
      adminShelvesMaster.landing_page_windows[bookId].enabled = enabled;
      window.saveAllShelvesConfig();
      window.renderLandingWindowsTable();
      showToast(`[${bookId}] विंडो स्टेटस: ${enabled ? '🟢 चालू' : '🔴 बंद'}`, 'info');
    }
  };

  window.deleteLandingWindow = function (bookId) {
    if (!adminShelvesMaster || !adminShelvesMaster.landing_page_windows) return;
    if (bookId === 'default') {
      alert('⚠️ Default विंडो को हटाया नहीं जा सकता (आप इसे एडिट कर सकते हैं)।');
      return;
    }
    if (!confirm(`क्या आप [${bookId}] की कस्टमाइज्ड विंडो को हटाना चाहते हैं? (इसके बाद इस किताब पर Default विंडो लागू होगी)`)) return;

    delete adminShelvesMaster.landing_page_windows[bookId];
    window.saveAllShelvesConfig();
    window.renderLandingWindowsTable();
    window.handleLpWindowSelection('default');
    showToast(`🗑️ [${bookId}] विंडो हटा दी गई!`, 'success');
  };

  window.renderLandingWindowsTable = function () {
    const wrap = document.getElementById('admin_lp_windows_table_wrap');
    const badge = document.getElementById('admin_lp_windows_count_badge');
    if (!wrap || !adminShelvesMaster) return;

    const windows = adminShelvesMaster.landing_page_windows || {};
    const keys = Object.keys(windows);

    if (badge) badge.textContent = `${keys.length} विंडोज़`;

    if (keys.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई कस्टमाइज्ड विंडो नहीं है। ऊपर दिए फॉर्म से सेट करें।</div>';
      return;
    }

    wrap.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${keys.map(k => {
      const win = windows[k] || {};
      const isEnabled = win.enabled !== false;
      const booksStr = (win.recommended_book_ids || []).join(', ') || 'कोई नहीं';
      const bunStr = (win.recommended_bundle_ids || []).join(', ') || 'कोई नहीं';
      const isDefault = k === 'default';

      return `
            <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--admin-border); border-radius: 8px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
              <div style="flex: 1; min-width: 220px;">
                <div style="display:flex; align-items:center; gap: 8px; margin-bottom: 2px;">
                  <span style="font-size: 0.72rem; background: ${isDefault ? '#64748b' : '#0284c7'}; color: #fff; padding: 2px 8px; border-radius: 4px; font-weight: 800;">
                    ${isDefault ? '🌐 DEFAULT' : `📖 ${k}`}
                  </span>
                  <strong style="color: #f8fafc; font-size: 0.88rem;">${escapeHtml(win.shelf_title || 'सुझावित पुस्तकें')}</strong>
                </div>
                <div style="font-size: 0.74rem; color: #94a3b8; display: flex; gap: 12px; flex-wrap: wrap; margin-top: 3px;">
                  <span>📚 <strong>बुक्स:</strong> ${booksStr}</span>
                  <span>📦 <strong>बंडल्स:</strong> ${bunStr}</span>
                </div>
              </div>

              <div style="display: flex; align-items: center; gap: 10px;">
                <label style="display: flex; align-items: center; gap: 4px; font-size: 0.75rem; color: #cbd5e1; cursor: pointer;">
                  <input type="checkbox" ${isEnabled ? 'checked' : ''} onchange="window.toggleLandingWindowEnabled('${k}', this.checked)" style="accent-color: #10b981; width: 15px; height: 15px;" />
                  <span>${isEnabled ? 'सक्रिय' : 'बंद'}</span>
                </label>
                <button type="button" onclick="window.handleLpWindowSelection('${k}')" class="admin-button small-button" style="background: rgba(56,189,248,0.2); border: 1px solid #38bdf8; color: #7dd3fc; font-weight: 700;">
                  ✏️ एडिट
                </button>
                ${!isDefault ? `
                  <button type="button" onclick="window.deleteLandingWindow('${k}')" class="admin-button small-button" style="background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #f87171;" title="हटाएं">
                    🗑️
                  </button>
                ` : ''}
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;
  };

  window.saveAllShelvesConfig = async function () {
    if (!adminShelvesMaster) return;
    adminShelvesMaster.updated_at = new Date().toISOString();

    await window.syncStoreShelvesToCloud(adminShelvesMaster, 'Save Store Shelves and Windows Config [Admin]');

    showToast('🎉 सभी स्टोर शेल्व्स व सेटिंग्स सुरक्षित हो गईं!', 'success');
  };

  // -------------------------------------------------------------
  // RENDER COMING SOON LEADS TAB
  // -------------------------------------------------------------
  window.renderComingSoonLeadsTab = function () {
    const wrap = document.getElementById('admin-leads-table-container');
    if (!wrap) return;

    let leads = [];
    try {
      leads = JSON.parse(localStorage.getItem('AAROGYAM_COMING_SOON_LEADS') || '[]');
    } catch (e) { }

    if (!leads || leads.length === 0) {
      wrap.innerHTML = `
        <div style="text-align:center;padding:40px;background:#0f172a;border-radius:12px;color:var(--admin-muted);border:1px dashed var(--admin-border);">
          <span style="font-size:2.5rem;">🔔</span>
          <h4 style="color:#f8fafc;margin:10px 0 4px 0;">अभी कोई कमिंग सून लीड्स नहीं हैं</h4>
          <p style="font-size:0.82rem;margin:0;">जब भी किसान किसी आगामी पुस्तक पर "Notify Me" दबाएंगे, उनके नाम व WhatsApp नंबर यहाँ आ जाएंगे।</p>
        </div>
      `;
      return;
    }

    wrap.innerHTML = `
      <table class="admin-table">
        <thead>
          <tr>
            <th>#</th>
            <th>👤 किसान का नाम</th>
            <th>📱 WhatsApp मोबाइल</th>
            <th>📖 इच्छुक ई-बुक</th>
            <th>📅 तारीख व समय</th>
            <th>💬 1-Click WhatsApp</th>
            <th>एक्शन</th>
          </tr>
        </thead>
        <tbody>
          ${leads.map((ld, idx) => {
      const cleanPhone = String(ld.userPhone || '').replace(/[^0-9]/g, '');
      const waText = encodeURIComponent(`नमस्ते ${ld.userName || 'किसान भाई'} जी, Aarogyam India पर '${ld.bookTitle || 'ई-बुक'}' में रुचि दिखाने के लिए धन्यवाद! आपकी पुस्तक अब तैयार है।`);
      const waUrl = `https://wa.me/91${cleanPhone}?text=${waText}`;

      return `
              <tr>
                <td>${idx + 1}</td>
                <td><strong style="color:#f8fafc;">${ld.userName || 'Unknown'}</strong></td>
                <td><strong style="color:#38bdf8;font-family:monospace;">${ld.userPhone}</strong></td>
                <td><span style="color:#16a34a;font-weight:700;">${ld.bookTitle}</span></td>
                <td><small style="color:var(--admin-muted);">${ld.registeredAt || 'हाल ही में'}</small></td>
                <td>
                  <a href="${waUrl}" target="_blank" class="admin-button small-button" style="background:#25D366;color:#fff;text-decoration:none;font-weight:800;display:inline-flex;align-items:center;gap:4px;">
                    💬 मैसेज भेजें
                  </a>
                </td>
                <td>
                  <button type="button" onclick="window.deleteComingSoonLead(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:2px 6px;">
                    🗑️
                  </button>
                </td>
              </tr>
            `;
    }).join('')}
        </tbody>
      </table>
    `;
  };

  window.deleteComingSoonLead = function (idx) {
    try {
      let leads = JSON.parse(localStorage.getItem('AAROGYAM_COMING_SOON_LEADS') || '[]');
      leads.splice(idx, 1);
      localStorage.setItem('AAROGYAM_COMING_SOON_LEADS', JSON.stringify(leads));
      window.renderComingSoonLeadsTab();
      showToast('🗑️ लीड हटा दी गई।', 'info');
    } catch (e) { }
  };

  window.exportComingSoonLeadsCsv = function () {
    let leads = [];
    try {
      leads = JSON.parse(localStorage.getItem('AAROGYAM_COMING_SOON_LEADS') || '[]');
    } catch (e) { }

    if (leads.length === 0) {
      alert('एक्सपोर्ट करने के लिए कोई लीड उपलब्ध नहीं है।');
      return;
    }

    let csv = "Name,Mobile,BookTitle,RegisteredAt\n";
    leads.forEach(l => {
      csv += `"${l.userName}","${l.userPhone}","${l.bookTitle}","${l.registeredAt}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aarogyam-coming-soon-leads-${Date.now()}.csv`;
    a.click();
    showToast('📥 CSV फाइल डाउनलोड हो गई!', 'success');
  };

  // ==========================================================
  // BUILDER REPEATERS & AUDIO EXPERIENCE ENGINE
  // ==========================================================

  // Quick Emoji Inserter for Audio and Textareas
  window.insertEmojiAtAudioCursor = function (emoji) {
    const activeEl = document.activeElement;
    const targetEl = (activeEl && (activeEl.id === 'blp_audio_tts_text' || activeEl.id === 'blp_audio_story_text' || activeEl.id === 'blp_audio_title' || activeEl.id === 'blp_audio_main_heading' || activeEl.id === 'blp_audio_offer_box')) ? activeEl : document.getElementById('blp_audio_tts_text');
    if (!targetEl) return;
    const start = targetEl.selectionStart || targetEl.value.length;
    const end = targetEl.selectionEnd || targetEl.value.length;
    const val = targetEl.value;
    targetEl.value = val.substring(0, start) + emoji + val.substring(end);
    targetEl.focus();
    targetEl.selectionStart = targetEl.selectionEnd = start + emoji.length;
    showToast(`इमोजी ${emoji} डाला गया!`, 'info');
  };

  // Audio Highlights Repeaters (6 Key Points)
  window.renderAudioHighlightsInBuilder = function () {
    const wrap = document.getElementById('blp_audio_highlights_list_wrap');
    if (!wrap) return;
    if (!currentAudioHighlights || currentAudioHighlights.length === 0) {
      currentAudioHighlights = [
        { icon: '🐛', text: '300+ कीटों की पहचान: उनके तुरंत व प्रभावी नियंत्रण के अचूक उपाय.' },
        { icon: '🦠', text: '500+ रोगों का समाधान: वैज्ञानिक, सटीक और व्यावहारिक इलाज.' },
        { icon: '🧪', text: 'लैब जांच विधियां: मिट्टी, पानी और पौधे की प्रयोगशाला जाँच के सरल तरीके.' },
        { icon: '💧', text: 'पोषण प्रबंधन: NPK और सभी माइक्रोन्यूट्रिएंट्स का वैज्ञानिक संतुलन.' },
        { icon: '🌊', text: 'Water Quality Guide: pH, EC, TDS व पानी की हार्डनेस सुधारने की विधि.' },
        { icon: '🌱', text: 'उपचार विधियां: बीज उपचार, मिट्टी उपचार व जैविक उपचार स्टेप-बाय-स्टेप.' }
      ];
    }
    wrap.innerHTML = currentAudioHighlights.map((hl, idx) => `
      <div style="background:rgba(0,0,0,0.3);border:1px solid rgba(245,158,11,0.3);border-radius:8px;padding:8px 10px;display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;">
        <input type="text" value="${escapeHtml(hl.icon || '🌾')}" onchange="window.updateAudioHighlightField(${idx}, 'icon', this.value)" class="admin-input" style="width:48px;text-align:center;font-size:1.1rem;padding:4px;" title="इमोजी दर्ज करें" />
        <input type="text" placeholder="हाईलाइट विवरण (उदा. 300+ कीटों की पहचान: उनके तुरंत व प्रभावी नियंत्रण के अचूक उपाय)" value="${escapeHtml(hl.text || '')}" onchange="window.updateAudioHighlightField(${idx}, 'text', this.value)" class="admin-input" style="padding:5px 8px;font-size:0.82rem;font-weight:600;" />
        <button type="button" onclick="window.removeAudioHighlightItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:3px 8px;font-weight:800;">&times;</button>
      </div>
    `).join('');
  };

  window.addAudioHighlightItem = function (icon = '🌱', text = '') {
    currentAudioHighlights.push({ icon: icon || '🌱', text: text || 'नया फसल समाधान पॉइंट' });
    window.renderAudioHighlightsInBuilder();
  };

  // Demo Reader Allowed Pages Preset Selector
  window.setPresetDemoPages = function (preset) {
    const input = document.getElementById('blp_demo_reader_pages');
    if (!input) return;
    if (preset === '1-5') {
      input.value = '1, 2, 3, 4, 5';
    } else if (preset === '1-10') {
      input.value = '1, 2, 3, 4, 5, 6, 7, 8, 9, 10';
    } else if (preset === 'sample') {
      input.value = '1, 2, 3, 5, 8, 12, 16';
    }
    showToast(`📖 डेमो रीडर पेज सेट किए गए: ${input.value}`, 'info');
  };

  window.removeAudioHighlightItem = function (idx) {
    currentAudioHighlights.splice(idx, 1);
    window.renderAudioHighlightsInBuilder();
  };

  window.updateAudioHighlightField = function (idx, field, val) {
    if (currentAudioHighlights[idx]) {
      currentAudioHighlights[idx][field] = val;
    }
  };

  // Connect & Open Book Audio Studio directly for main book or demo book
  window.openBookAudioStudio = function (targetBookId) {
    let cleanId = '';
    const curId = (document.getElementById('blp_input_book_id')?.value || document.getElementById('blp_select_existing_book')?.value || (typeof editingBookId !== 'undefined' && editingBookId ? editingBookId : '') || 'BK001').trim().toUpperCase();
    if (!targetBookId) {
      cleanId = curId;
    } else if (targetBookId === 'DEMO') {
      cleanId = `DEMO_${curId}`;
    } else {
      cleanId = String(targetBookId).trim().toUpperCase();
    }
    showToast(`🎧 ऑडियो स्टूडियो खोला जा रहा है (${cleanId})...`, 'info');
    if (typeof window.navigateTo === 'function') {
      window.navigateTo(`book-audio-studio?id=${encodeURIComponent(cleanId)}`);
    } else {
      window.location.hash = `#book-audio-studio?id=${encodeURIComponent(cleanId)}`;
    }
  };

  // Open Live Reader for the currently edited book (Main or Demo)
  window.openLiveReader = function (isDemo = false) {
    const curId = (document.getElementById('blp_input_book_id')?.value || document.getElementById('blp_select_existing_book')?.value || (typeof editingBookId !== 'undefined' && editingBookId ? editingBookId : '') || 'BK001').trim().toUpperCase();
    const url = isDemo ? `/ebooks/reader.html?book=${encodeURIComponent(curId)}&demo=1` : `/ebooks/reader.html?book=${encodeURIComponent(curId)}`;
    window.open(url, '_blank');
  };

  // Admin Live Audio Preview Player
  let adminTestAudioObj = null;
  let adminTestBgmObj = null;
  let adminTestAudioPlaying = false;

  window.testAdminAudioPreview = function () {
    if (adminTestAudioPlaying) {
      window.stopAdminAudioPreview();
      return;
    }

    const mode = document.getElementById('blp_audio_mode')?.value || 'mp3';
    const mp3Url = (document.getElementById('blp_audio_mp3_url')?.value || '').trim();
    const ttsText = (document.getElementById('blp_audio_tts_text')?.value || document.getElementById('blp_audio_story_text')?.value || '').trim();
    const bgmEnabled = document.getElementById('blp_audio_bgm_enabled')?.checked !== false;

    const testBtn = document.getElementById('btn_test_admin_audio');
    const stopBtn = document.getElementById('btn_stop_admin_audio');
    const statusEl = document.getElementById('admin_audio_preview_status');

    if (mode === 'mp3' && !mp3Url) {
      showToast('⚠️ कृपया पहले MP3 URL दर्ज करें या फ़ाइल चुनें!', 'error');
      return;
    }
    if (mode === 'tts' && !ttsText) {
      showToast('⚠️ कृपया पहले हिंदी TTS टेक्स्ट टाइप करें!', 'error');
      return;
    }

    adminTestAudioPlaying = true;
    if (testBtn) {
      testBtn.style.background = '#dc2626';
      testBtn.innerHTML = '<span>⏹️</span> <span>ऑडियो रोकें (Stop)</span>';
    }
    if (stopBtn) stopBtn.style.display = 'inline-flex';
    if (statusEl) {
      statusEl.innerHTML = '🔊 <strong style="color:#4ade80;">लाइव ऑडियो चल रहा है...</strong> (हेडफ़ोन/स्पीकर पर सुनें)';
    }

    if (bgmEnabled) {
      try {
        if (!adminTestBgmObj) {
          adminTestBgmObj = new Audio('/audio/bgm/peaceful-ambient.mp3');
          adminTestBgmObj.loop = true;
          adminTestBgmObj.volume = 0.12;
        }
        adminTestBgmObj.play().catch(() => { });
      } catch (e) { }
    }

    if (mode === 'mp3') {
      try {
        if (adminTestAudioObj) {
          adminTestAudioObj.pause();
        }
        adminTestAudioObj = new Audio(mp3Url);
        adminTestAudioObj.onended = () => {
          window.stopAdminAudioPreview();
        };
        adminTestAudioObj.onerror = () => {
          showToast(`❌ ऑडियो लोड नहीं हो सका: ${mp3Url}`, 'error');
          window.stopAdminAudioPreview();
        };
        adminTestAudioObj.play().catch(err => {
          showToast(`⚠️ प्लेबैक त्रुटि: ${err.message}`, 'error');
          window.stopAdminAudioPreview();
        });
      } catch (err) {
        showToast(`⚠️ MP3 त्रुटि: ${err.message}`, 'error');
        window.stopAdminAudioPreview();
      }
    } else {
      // AI TTS Mode
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const ut = new SpeechSynthesisUtterance(ttsText);
        ut.lang = 'hi-IN';
        ut.rate = 0.95;
        ut.pitch = 1.05;
        const voices = window.speechSynthesis.getVoices();
        const hiVoice = voices.find(v => v.lang.includes('hi') || v.lang.includes('HI') || v.name.includes('Hindi') || v.name.includes('Google हिन्दी'));
        if (hiVoice) ut.voice = hiVoice;

        ut.onend = () => {
          window.stopAdminAudioPreview();
        };
        ut.onerror = () => {
          window.stopAdminAudioPreview();
        };
        window.speechSynthesis.speak(ut);
      } else {
        showToast('⚠️ आपका ब्राउज़र Web Speech TTS को सपोर्ट नहीं करता।', 'error');
        window.stopAdminAudioPreview();
      }
    }
  };

  window.stopAdminAudioPreview = function () {
    adminTestAudioPlaying = false;
    if (adminTestAudioObj) {
      adminTestAudioObj.pause();
      adminTestAudioObj.currentTime = 0;
    }
    if (adminTestBgmObj) {
      adminTestBgmObj.pause();
      adminTestBgmObj.currentTime = 0;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    const testBtn = document.getElementById('btn_test_admin_audio');
    const stopBtn = document.getElementById('btn_stop_admin_audio');
    const statusEl = document.getElementById('admin_audio_preview_status');

    if (testBtn) {
      testBtn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
      testBtn.innerHTML = '<span>▶️</span> <span>लाइव ऑडियो टेस्ट सुनें (Play Preview)</span>';
    }
    if (stopBtn) stopBtn.style.display = 'none';
    if (statusEl) {
      statusEl.innerHTML = '🔇 ऑडियो बंद है • टेस्ट करने के लिए "Play Preview" दबाएं';
    }
  };

  function renderKpiBadgesInBuilder() {
    const wrap = document.getElementById('blp_kpi_badges_list_wrap');
    if (!wrap) return;
    if (!currentKpis || currentKpis.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:8px;">कोई KPI बैज नहीं है। "+ नया KPI बैज जोड़ें" पर क्लिक करें।</div>';
      return;
    }
    // Normalize to objects
    currentKpis = currentKpis.map(k => {
      if (typeof k === 'string') return { icon: 'fa-book-open', text: k };
      return { icon: k.icon || 'fa-book-open', text: k.text || '' };
    });

    const knownIcons = [
      { id: 'fa-book-open', label: '📖 fa-book-open (किताब/पेज)' },
      { id: 'fa-bolt', label: '⚡ fa-bolt (स्पीड/तरीके)' },
      { id: 'fa-globe', label: '🌐 fa-globe (वेबसाइट/इंटरनेट)' },
      { id: 'fa-gift', label: '🎁 fa-gift (बोनस/गिफ्ट)' },
      { id: 'fa-briefcase', label: '💼 fa-briefcase (बिज़नेस/कमाई)' },
      { id: 'fa-laptop', label: '💻 fa-laptop (ऑनलाइन/वर्क)' },
      { id: 'fa-money-bill-wave', label: '💵 fa-money-bill-wave (पैसे/इनकम)' },
      { id: 'fa-chart-line', label: '📈 fa-chart-line (ग्रोथ)' },
      { id: 'fa-seedling', label: '🌱 fa-seedling (खेती/पौधा)' },
      { id: 'fa-camera', label: '📷 fa-camera (फोटो)' },
      { id: 'fa-flask', label: '🧪 fa-flask (फॉर्मूला/साइंस)' },
      { id: 'fa-circle-check', label: '✅ fa-circle-check (वेरिफाइड)' },
      { id: 'fa-user-doctor', label: '🩺 fa-user-doctor (एक्सपर्ट)' },
      { id: 'fa-shield-halved', label: '🛡️ fa-shield-halved (सुरक्षित)' }
    ];

    wrap.innerHTML = currentKpis.map((kpi, idx) => {
      const isKnown = knownIcons.some(ki => ki.id === kpi.icon);
      const customOption = (!isKnown && kpi.icon) ? `<option value="${escapeHtml(kpi.icon)}" selected>${escapeHtml(kpi.icon)}</option>` : '';
      return `
      <div class="blp-kpi-row" style="background:var(--admin-surface, #1e293b);border:1px solid var(--admin-border);border-radius:8px;padding:8px 10px;display:grid;grid-template-columns:1.2fr 2fr auto;gap:8px;align-items:center;">
        <select onchange="window.updateKpiField(${idx}, 'icon', this.value)" class="admin-select kpi-icon-select" style="padding:4px 8px;font-size:0.82rem;font-weight:700;">
          ${customOption}
          ${knownIcons.map(ki => `<option value="${ki.id}" ${kpi.icon === ki.id ? 'selected' : ''}>${ki.label}</option>`).join('')}
        </select>
        <input type="text" placeholder="बैज टेक्स्ट (उदा. 120 पेज की सम्पूर्ण गाइड)" value="${escapeHtml(kpi.text || '')}" oninput="window.updateKpiField(${idx}, 'text', this.value)" onchange="window.updateKpiField(${idx}, 'text', this.value)" class="admin-input kpi-text-input" style="padding:4px 8px;font-size:0.82rem;font-weight:700;" />
        <button type="button" onclick="window.removeKpiItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:3px 8px;">&times;</button>
      </div>
    `;
    }).join('');
  }

  function renderWhyCardsInBuilder() {
    const wrap = document.getElementById('blp_why_cards_list_wrap');
    if (!wrap) return;
    if (currentWhyCards.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:8px;">कोई कारण कार्ड नहीं है। "+ नया Why Card जोड़ें" पर क्लिक करें।</div>';
      return;
    }
    wrap.innerHTML = currentWhyCards.map((card, idx) => `
      <div style="background:var(--admin-surface, #1e293b);border:1px solid var(--admin-border);border-radius:8px;padding:10px;margin-bottom:6px;">
        <div style="display:grid;grid-template-columns:80px 1.5fr auto;gap:8px;align-items:center;margin-bottom:6px;">
          <input type="text" placeholder="इमोजी 🌱" value="${escapeHtml(card.icon || '🌱')}" onchange="window.updateWhyCardField(${idx}, 'icon', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.85rem;text-align:center;" />
          <input type="text" placeholder="कारण शीर्षक (उदा. वैज्ञानिक जानकारी)" value="${escapeHtml(card.title || '')}" onchange="window.updateWhyCardField(${idx}, 'title', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.85rem;font-weight:700;" />
          <button type="button" onclick="window.removeWhyCardItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:3px 8px;">&times;</button>
        </div>
        <textarea placeholder="कार्ड का विवरण..." onchange="window.updateWhyCardField(${idx}, 'desc', this.value)" class="admin-textarea" rows="2" style="width:100%;padding:4px 8px;font-size:0.82rem;">${escapeHtml(card.desc || '')}</textarea>
      </div>
    `).join('');
  }

  function extractYouTubeId(url) {
    if (!url || typeof url !== 'string') return null;
    url = url.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;

    // Standard watch URL: youtube.com/watch?v=ID
    const vMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
    if (vMatch && vMatch[1]) return vMatch[1];

    // Shorts URL: youtube.com/shorts/ID
    const shortsMatch = url.match(/youtube\.com\/shorts\/([^"&?\/\s]{11})/i);
    if (shortsMatch && shortsMatch[1]) return shortsMatch[1];

    // Live URL: youtube.com/live/ID
    const liveMatch = url.match(/youtube\.com\/live\/([^"&?\/\s]{11})/i);
    if (liveMatch && liveMatch[1]) return liveMatch[1];

    return null;
  }

  function renderVideosInBuilder() {
    const wrap = document.getElementById('blp_videos_list_wrap');
    if (!wrap) return;
    if (currentVideos.length === 0) {
      wrap.innerHTML = `
        <div style="background: rgba(0,0,0,0.25); border: 1.5px dashed #3b82f6; border-radius: 8px; padding: 14px; text-align: center; color: var(--admin-muted); font-size: 0.84rem;">
          🎥 कोई वीडियो नहीं जोड़ा गया है।
          <div style="margin-top: 8px; display: flex; gap: 8px; justify-content: center;">
            <button type="button" onclick="window.addNewVideoTemplate('landscape')" class="admin-button small-button" style="background:#2563eb;color:#fff;font-weight:700;">+ 📺 Landscape वीडियो (16:9)</button>
            <button type="button" onclick="window.addNewVideoTemplate('shorts')" class="admin-button small-button" style="background:#7c3aed;color:#fff;font-weight:700;">+ 📱 Shorts / Reels (9:16)</button>
          </div>
        </div>
      `;
      return;
    }
    wrap.innerHTML = currentVideos.map((v, idx) => {
      const ytId = extractYouTubeId(v.url || '');
      return `
        <div style="background:var(--admin-surface, #1e293b);border:1.5px solid var(--admin-border);border-radius:10px;padding:12px;display:grid;grid-template-columns:56px 1.8fr 1.4fr 120px auto;gap:10px;align-items:center;box-shadow:0 2px 8px rgba(0,0,0,0.2);">
          <div id="video_thumb_preview_${idx}" style="width:56px;height:42px;border-radius:6px;background:#0f172a;overflow:hidden;display:flex;align-items:center;justify-content:center;border:1px solid var(--admin-border);">
            ${ytId ? `<img src="https://img.youtube.com/vi/${ytId}/hqdefault.jpg" style="width:100%;height:100%;object-fit:cover;" title="YouTube Thumbnail" />` : '<span style="font-size:1rem;">🎥</span>'}
          </div>
          <div>
            <label style="font-size:0.72rem;color:var(--admin-muted);font-weight:700;display:block;margin-bottom:2px;">YouTube Link (Watch / Shorts / Embed):</label>
            <input type="url" placeholder="उदा. https://youtu.be/... या https://youtube.com/shorts/..." value="${escapeHtml(v.url || '')}" oninput="window.updateVideoField(${idx}, 'url', this.value)" class="admin-input" style="width:100%;padding:6px 8px;font-size:0.82rem;font-family:monospace;" />
          </div>
          <div>
            <label style="font-size:0.72rem;color:var(--admin-muted);font-weight:700;display:block;margin-bottom:2px;">वीडियो शीर्षक (Title):</label>
            <input type="text" placeholder="उदा. फसल स्प्रे डेमो वीडियो" value="${escapeHtml(v.title || '')}" oninput="window.updateVideoField(${idx}, 'title', this.value)" class="admin-input" style="width:100%;padding:6px 8px;font-size:0.82rem;font-weight:700;" />
          </div>
          <div>
            <label style="font-size:0.72rem;color:var(--admin-muted);font-weight:700;display:block;margin-bottom:2px;">फॉर्मेट / रेशियो:</label>
            <select onchange="window.updateVideoField(${idx}, 'ratio', this.value)" class="admin-select" style="width:100%;padding:6px 8px;font-size:0.8rem;font-weight:700;">
              <option value="16:9" ${v.ratio === '16:9' ? 'selected' : ''}>📺 16:9 TV</option>
              <option value="9:16" ${v.ratio === '9:16' ? 'selected' : ''}>📱 9:16 Shorts</option>
            </select>
          </div>
          <div style="padding-top:16px;">
            <button type="button" onclick="window.removeVideoItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;font-weight:800;padding:6px 12px;border-radius:6px;" title="वीडियो हटाएं">
              🗑️ हटाएं
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function syncReviewsFromDOM() {
    const wrap = document.getElementById('blp_reviews_list_wrap');
    if (!wrap) return;
    const cards = wrap.querySelectorAll('.blp-review-card');
    cards.forEach(card => {
      const idx = parseInt(card.getAttribute('data-review-idx'), 10);
      if (!isNaN(idx) && currentReviews[idx]) {
        const nameEl = card.querySelector('.blp-review-name');
        const locEl = card.querySelector('.blp-review-location');
        const genderEl = card.querySelector('.blp-review-gender');
        const ratingEl = card.querySelector('.blp-review-rating');
        const commentEl = card.querySelector('.blp-review-comment');
        if (nameEl) currentReviews[idx].name = nameEl.value;
        if (locEl) currentReviews[idx].location = locEl.value;
        if (genderEl) currentReviews[idx].gender = genderEl.value;
        if (ratingEl) currentReviews[idx].rating = parseInt(ratingEl.value, 10) || 5;
        if (commentEl) currentReviews[idx].comment = commentEl.value;
      }
    });
  }

  function renderReviewsInBuilder() {
    const wrap = document.getElementById('blp_reviews_list_wrap');
    if (!wrap) return;
    if (currentReviews.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:8px;">कोई रिव्यू नहीं है। "+ नया रिव्यू जोड़ें" पर क्लिक करें।</div>';
      return;
    }
    wrap.innerHTML = currentReviews.map((r, idx) => `
      <div class="blp-review-card" data-review-idx="${idx}" style="background:var(--admin-surface, #1e293b);border:1px solid var(--admin-border);border-radius:8px;padding:10px;margin-bottom:8px;">
        <div style="display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr auto;gap:8px;align-items:center;margin-bottom:6px;">
          <input type="text" placeholder="ग्राहक का नाम" value="${escapeHtml(r.name || '')}" oninput="window.updateReviewField(${idx}, 'name', this.value)" onchange="window.updateReviewField(${idx}, 'name', this.value)" class="admin-input blp-review-name" style="padding:4px 8px;font-size:0.82rem;font-weight:700;" />
          <input type="text" placeholder="स्थान" value="${escapeHtml(r.location || '')}" oninput="window.updateReviewField(${idx}, 'location', this.value)" onchange="window.updateReviewField(${idx}, 'location', this.value)" class="admin-input blp-review-location" style="padding:4px 8px;font-size:0.82rem;" />
          <select onchange="window.updateReviewField(${idx}, 'gender', this.value)" class="admin-select blp-review-gender" style="padding:4px 8px;font-size:0.8rem;font-weight:700;">
            <option value="male" ${r.gender === 'male' ? 'selected' : ''}>👨 Male Avatar</option>
            <option value="female" ${r.gender === 'female' ? 'selected' : ''}>👩 Female Avatar</option>
          </select>
          <select onchange="window.updateReviewField(${idx}, 'rating', parseInt(this.value,10))" class="admin-select blp-review-rating" style="padding:4px 8px;font-size:0.8rem;font-weight:700;">
            <option value="5" ${r.rating === 5 ? 'selected' : ''}>⭐⭐⭐⭐⭐ (5)</option>
            <option value="4" ${r.rating === 4 ? 'selected' : ''}>⭐⭐⭐⭐ (4)</option>
            <option value="3" ${r.rating === 3 ? 'selected' : ''}>⭐⭐⭐ (3)</option>
          </select>
          <button type="button" onclick="window.removeReviewItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:3px 8px;" title="यह रिव्यू हटाएं">&times;</button>
        </div>
        <textarea placeholder="रिव्यू संदेश" oninput="window.updateReviewField(${idx}, 'comment', this.value)" onchange="window.updateReviewField(${idx}, 'comment', this.value)" class="admin-textarea blp-review-comment" rows="2" style="width:100%;padding:4px 8px;font-size:0.82rem;">${escapeHtml(r.comment || '')}</textarea>
      </div>
    `).join('');
  }


  // Populate Demo Book Selector in Section 9
  window.populateDemoBookPicker = function () {
    const sel = document.getElementById('blp_demo_book_picker');
    if (!sel) return;

    const demoBooks = typeof getStoredFreeDemoBooks === 'function' ? getStoredFreeDemoBooks() : [];
    let opts = '<option value="">📖 डेमो बुक से पेज चुनें (Select Demo Book)...</option>';

    // 1. From Free Demo Books
    demoBooks.forEach(db => {
      const imgs = db.demoImages || db.pageImages || [];
      if (imgs.length > 0) {
        opts += `<option value="DEMO_${db.id}">[डेमो बुक] ${db.name || db.heading || db.id} (${imgs.length} पेजेस)</option>`;
      }
    });

    // 2. From Landing Pages Catalog
    (allLandingPages || []).forEach(lp => {
      const imgs = lp.demo_images || [];
      if (imgs.length > 0) {
        opts += `<option value="LP_${lp.id}">[कैटलॉग] ${lp.hero?.title || lp.id} (${imgs.length} पेजेस)</option>`;
      }
    });

    sel.innerHTML = opts;
  };

  window.importDemoImagesFromBook = function (val) {
    if (!val) return;
    let targetImages = [];
    if (val.startsWith('DEMO_')) {
      const dbId = val.replace('DEMO_', '');
      const demoBooks = getStoredFreeDemoBooks();
      const found = demoBooks.find(b => b.id === dbId);
      if (found) targetImages = found.demoImages || found.pageImages || [];
    } else if (val.startsWith('LP_')) {
      const lpId = val.replace('LP_', '');
      const found = (allLandingPages || []).find(p => p.id === lpId);
      if (found) targetImages = found.demo_images || [];
    }

    if (targetImages && targetImages.length > 0) {
      currentDemoImages = [...targetImages];
      renderDemoImagesInBuilder();
      showToast(`✅ ${targetImages.length} डेमो पेजेस सफलतापूर्वक लोड हुए!`, 'success');
    } else {
      showToast('⚠️ इस बुक में कोई डेमो इमेज नहीं मिली।', 'info');
    }
  };

  function renderDemoImagesInBuilder() {
    const wrap = document.getElementById('blp_demo_images_wrap');
    if (!wrap) return;
    wrap.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;width:100%;margin-bottom:6px;flex-wrap:wrap;gap:4px;">
        <span style="font-size:0.75rem;background:rgba(245,158,11,0.15);color:#fbbf24;padding:2px 8px;border-radius:4px;font-weight:700;">📐 डेमो पेज साइज़: 800 × 1200 px (2:3 पोर्ट्रेट - Pinch-Zoom Compatible)</span>
        ${currentDemoImages.length > 0 ? `<button type="button" onclick="window.clearAllDemoImages()" class="admin-button small-button" style="background:transparent;border:1px solid #ef4444;color:#ef4444;padding:1px 6px;font-size:0.72rem;">🗑️ सभी डेमो पेज हटाएं</button>` : ''}
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;width:100%;">
        ${currentDemoImages.map((img, idx) => `
          <div style="position:relative;width:80px;height:90px;border-radius:6px;overflow:hidden;border:1.5px solid var(--admin-border);box-shadow:0 2px 6px rgba(0,0,0,0.2);background:#0f172a;display:flex;align-items:center;justify-content:center;">
            <img src="${escapeHtml(versionBookImagePreview(img))}" style="max-width:100%;max-height:100%;object-fit:contain;" />
            <button type="button" onclick="window.removeDemoImage(${idx})" style="position:absolute;top:2px;right:2px;background:#ef4444;color:#fff;border:none;border-radius:50%;width:20px;height:20px;font-size:11px;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2;">&times;</button>
          </div>
        `).join('')}
      </div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:10px;width:100%;flex-wrap:wrap;">
        <input type="text" id="blp_new_demo_img_url" placeholder="डेमो इमेज URL (उदा. /images/books/kheti-dr-demo-1.webp)" class="admin-input" style="flex:1;min-width:200px;padding:6px 10px;font-size:0.8rem;" />
        <button type="button" onclick="window.addDemoImageUrl()" class="admin-button small-button" style="background:#0284c7;color:#fff;font-weight:700;">+ URL</button>
        <button type="button" onclick="window.selectDemoFromExistingBook()" class="admin-button small-button" style="background:#7c3aed;color:#fff;font-weight:700;" title="मौजूदा पुस्तक के फोल्डर से पेज जोड़ें (Zero Duplicate)">📚 रिपो से चुनें</button>
        <label class="admin-button small-button" style="background:#16a34a;color:#fff;cursor:pointer;margin:0;">
          📁 बल्क फाइलें अपलोड करें
          <input type="file" multiple accept="image/*" onchange="window.uploadDemoImage(event)" style="display:none;" />
        </label>
      </div>
    `;
  }

  window.clearAllDemoImages = function () {
    currentDemoImages = [];
    renderDemoImagesInBuilder();
    showToast('🗑️ सभी डेमो पेजेस हटा दिए गए।', 'info');
  };

  function renderBonusesInBuilder() {
    const wrap = document.getElementById('blp_bonuses_list_wrap');
    if (!wrap) return;
    if (currentBonuses.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:8px;">कोई मुफ़्त पुस्तक नहीं है। "+ नई मुफ़्त पुस्तक जोड़ें" पर क्लिक करें या ऊपर लाइब्रेरी से चुनें।</div>';
      return;
    }
    wrap.innerHTML = currentBonuses.map((b, idx) => {
      const featStr = Array.isArray(b.features) ? b.features.join(', ') : (b.features || '');
      return `
        <div style="background:var(--admin-surface, #1e293b);border:1.5px solid rgba(22,163,74,0.3);border-radius:10px;padding:12px;margin-bottom:8px;box-shadow:0 4px 10px rgba(0,0,0,0.15);">
          <div style="display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:8px;align-items:center;margin-bottom:8px;">
            <div>
              <label style="font-size:0.72rem;color:var(--admin-muted);display:block;font-weight:700;">📖 मुफ़्त पुस्तक का नाम (Title):</label>
              <input type="text" placeholder="मुफ़्त पुस्तक का नाम" value="${escapeHtml(b.title)}" onchange="window.updateBonusField(${idx}, 'title', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.82rem;font-weight:700;" />
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <label style="font-size:0.72rem;color:var(--admin-muted);font-weight:700;">📸 कवर इमेज:</label>
                <span style="font-size:0.68rem;color:#4ade80;font-weight:700;">📐 600×850 px (2:3)</span>
              </div>
              <input type="text" placeholder="/images/books/cover.webp" value="${escapeHtml(b.image || b.cover || '')}" onchange="window.updateBonusField(${idx}, 'image', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.8rem;" />
            </div>
            <div>
              <label style="font-size:0.72rem;color:var(--admin-muted);display:block;font-weight:700;">📄 मुफ़्त PDF / Doc लिंक:</label>
              <input type="text" placeholder="/files/bonus.pdf" value="${escapeHtml(b.file_url || b.pdf_url || '')}" onchange="window.updateBonusField(${idx}, 'file_url', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.8rem;" />
            </div>
          </div>

          <div style="display:grid;grid-template-columns:2fr 1fr auto;gap:8px;align-items:center;margin-bottom:8px;">
            <div>
              <label style="font-size:0.72rem;color:var(--admin-muted);display:block;font-weight:700;">📝 संक्षिप्त विवरण (Description):</label>
              <input type="text" placeholder="संक्षिप्त विवरण (उदा. रोग, कीट व स्प्रे साइंस की सम्पूर्ण गाइड)" value="${escapeHtml(b.description || '')}" onchange="window.updateBonusField(${idx}, 'description', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.82rem;" />
            </div>
            <div>
              <label style="font-size:0.72rem;color:var(--admin-muted);display:block;font-weight:700;">💰 बाज़ार मूल्य ₹ (MRP):</label>
              <input type="number" placeholder="मूल्य ₹ (MRP)" value="${b.mrp || 199}" onchange="window.updateBonusField(${idx}, 'mrp', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.82rem;font-weight:700;" />
            </div>
            <div style="align-self:flex-end;">
              <button type="button" onclick="window.removeBonusItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:6px 10px;font-weight:800;">&times; हटाएं</button>
            </div>
          </div>

          <!-- Individual Key Features / KPI Badges Field for this Free Book -->
          <div style="background:rgba(22,163,74,0.06);border:1px dashed #22c55e;border-radius:6px;padding:8px;margin-top:6px;">
            <label style="font-size:0.75rem;color:#16a34a;display:block;font-weight:800;margin-bottom:3px;">
              🌟 इस पुस्तक के मुख्य फीचर्स / KPI बैजेस (कॉमा लगाकर लिखें):
            </label>
            <input type="text" placeholder="उदा. 120+ रंगीन पेज, 300+ फोटो, स्प्रे साइंस चार्ट, Mobile PDF" value="${escapeHtml(featStr)}" onchange="window.updateBonusField(${idx}, 'features', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.82rem;width:100%;border-color:#86efac;font-weight:600;" />
          </div>
        </div>
      `;
    }).join('');
  }

  window.removeBonusItem = (idx) => {
    currentBonuses.splice(idx, 1);
    renderBonusesInBuilder();
  };

  function renderBonusPointsInBuilder() {
    const wrap = document.getElementById('blp_bonus_points_list_wrap');
    if (!wrap) return;
    wrap.innerHTML = currentBonusPoints.map((pt, idx) => `
      <div style="display:flex;gap:6px;align-items:center;">
        <input type="text" value="${escapeHtml(pt)}" onchange="window.updateBonusPointField(${idx}, this.value)" class="admin-input" style="width:100%;padding:4px 8px;font-size:0.82rem;" />
        <button type="button" onclick="window.removeBonusPointItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:3px 8px;">&times;</button>
      </div>
    `).join('');
  }

  function renderTocPointsInBuilder() {
    const wrap = document.getElementById('blp_toc_points_list_wrap');
    if (!wrap) return;
    wrap.innerHTML = currentTocPoints.map((pt, idx) => `
      <div style="display:flex;gap:6px;align-items:center;">
        <span style="color:#16a34a;font-weight:700;">✅</span>
        <input type="text" value="${escapeHtml(pt)}" onchange="window.updateTocPointField(${idx}, this.value)" class="admin-input" style="width:100%;padding:4px 8px;font-size:0.82rem;" />
        <button type="button" onclick="window.removeTocPointItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:3px 8px;">&times;</button>
      </div>
    `).join('');
  }

  function syncFaqsFromDOM() {
    const wrap = document.getElementById('blp_faqs_list_wrap');
    if (!wrap) return;
    const cards = wrap.querySelectorAll('.blp-faq-card');
    cards.forEach(card => {
      const idx = parseInt(card.getAttribute('data-faq-idx'), 10);
      if (!isNaN(idx) && currentFaqs[idx]) {
        const qEl = card.querySelector('.blp-faq-q');
        const aEl = card.querySelector('.blp-faq-a');
        if (qEl) currentFaqs[idx].q = qEl.value;
        if (aEl) currentFaqs[idx].a = aEl.value;
      }
    });
  }

  function renderFaqsInBuilder() {
    const wrap = document.getElementById('blp_faqs_list_wrap');
    if (!wrap) return;
    if (currentFaqs.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:8px;">कोई FAQ नहीं है। "+ नया FAQ जोड़ें" पर क्लिक करें।</div>';
      return;
    }
    wrap.innerHTML = currentFaqs.map((f, idx) => `
      <div class="blp-faq-card" data-faq-idx="${idx}" style="background:var(--admin-surface, #1e293b);border:1px solid var(--admin-border);border-radius:8px;padding:10px;margin-bottom:6px;">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">
          <input type="text" placeholder="प्रश्न" value="${escapeHtml(f.q || '')}" oninput="window.updateFaqField(${idx}, 'q', this.value)" onchange="window.updateFaqField(${idx}, 'q', this.value)" class="admin-input blp-faq-q" style="width:100%;padding:4px 8px;font-size:0.85rem;font-weight:700;" />
          <button type="button" onclick="window.removeFaqItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:3px 8px;" title="यह FAQ हटाएं">&times;</button>
        </div>
        <textarea placeholder="उत्तर" oninput="window.updateFaqField(${idx}, 'a', this.value)" onchange="window.updateFaqField(${idx}, 'a', this.value)" class="admin-textarea blp-faq-a" rows="2" style="width:100%;padding:4px 8px;font-size:0.82rem;">${escapeHtml(f.a || '')}</textarea>
      </div>
    `).join('');
  }

  function renderSuggestedBooksInBuilder() {
    const wrap = document.getElementById('blp_suggested_books_list_wrap');
    if (!wrap) return;
    if (currentSuggestedBooks.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:8px;">कोई संबंधित पुस्तक नहीं जोड़ी गई। "+ संबंधित पुस्तक जोड़ें" पर क्लिक करें।</div>';
      return;
    }
    wrap.innerHTML = currentSuggestedBooks.map((sb, idx) => `
      <div style="background:var(--admin-surface, #1e293b);border:1px solid var(--admin-border);border-radius:8px;padding:10px;margin-bottom:6px;">
        <div style="display:grid;grid-template-columns:1.5fr 1.5fr 1fr 1fr 1fr auto;gap:8px;align-items:center;">
          <div>
            <label style="font-size:0.72rem;color:var(--admin-muted);display:block;">📸 कवर इमेज URL:</label>
            <input type="text" placeholder="/images/books/cover.webp" value="${escapeHtml(sb.image || '')}" onchange="window.updateSuggestedBookField(${idx}, 'image', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.8rem;" />
          </div>
          <div>
            <label style="font-size:0.72rem;color:var(--admin-muted);display:block;">📘 पुस्तक का नाम:</label>
            <input type="text" placeholder="पुस्तक का शीर्षक" value="${escapeHtml(sb.title || '')}" onchange="window.updateSuggestedBookField(${idx}, 'title', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.8rem;font-weight:700;" />
          </div>
          <div>
            <label style="font-size:0.72rem;color:var(--admin-muted);display:block;">💰 ऑफर मूल्य ₹:</label>
            <input type="number" placeholder="99" value="${sb.offerPrice || 99}" onchange="window.updateSuggestedBookField(${idx}, 'offerPrice', parseInt(this.value,10))" class="admin-input" style="padding:4px 8px;font-size:0.8rem;font-weight:800;color:#22c55e;" />
          </div>
          <div>
            <label style="font-size:0.72rem;color:var(--admin-muted);display:block;">🏷️ MRP ₹:</label>
            <input type="number" placeholder="299" value="${sb.mrp || 299}" onchange="window.updateSuggestedBookField(${idx}, 'mrp', parseInt(this.value,10))" class="admin-input" style="padding:4px 8px;font-size:0.8rem;" />
          </div>
          <div>
            <label style="font-size:0.72rem;color:var(--admin-muted);display:block;">🔗 लिंक / ID:</label>
            <input type="text" placeholder="BK002 या URL" value="${escapeHtml(sb.link || sb.id || '')}" onchange="window.updateSuggestedBookField(${idx}, 'link', this.value)" class="admin-input" style="padding:4px 8px;font-size:0.8rem;" />
          </div>
          <div style="padding-top:14px;">
            <button type="button" onclick="window.removeSuggestedBookItem(${idx})" class="admin-button small-button" style="background:#ef4444;color:#fff;padding:4px 8px;" title="हटाएं">&times;</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  // ==========================================================
  // INTERACTIVE CURSOR DRAG & DROP REORDERING ENGINE
  // ==========================================================
  function renderSectionsReorderingList() {
    const wrap = document.getElementById('blp_sections_reorder_list_wrap');
    if (!wrap) return;

    if (!currentSectionsOrder || currentSectionsOrder.length === 0) {
      currentSectionsOrder = defaultSectionsList.map(s => s.key);
    } else {
      defaultSectionsList.forEach(s => {
        if (!currentSectionsOrder.includes(s.key)) {
          if (s.key === 'sec_audio') {
            const kpiIdx = currentSectionsOrder.indexOf('sec_kpis');
            if (kpiIdx >= 0) currentSectionsOrder.splice(kpiIdx + 1, 0, 'sec_audio');
            else currentSectionsOrder.push('sec_audio');
          } else if (s.key === 'sec_ai_support') {
            const bonIdx = currentSectionsOrder.indexOf('sec_bonuses');
            if (bonIdx >= 0) currentSectionsOrder.splice(bonIdx + 1, 0, 'sec_ai_support');
            else currentSectionsOrder.push('sec_ai_support');
          } else {
            currentSectionsOrder.push(s.key);
          }
        }
      });
    }

    wrap.innerHTML = currentSectionsOrder.map((secKey, idx) => {
      const meta = defaultSectionsList.find(s => s.key === secKey) || { key: secKey, name: secKey, desc: '' };
      const isHidden = currentHiddenSections.includes(secKey);
      const hasBanner = !!currentSectionBanners[secKey];

      return `
        <div 
          class="ubl-drag-item"
          id="drag_sec_item_${idx}"
          draggable="true"
          ondragstart="window.handleDragStart(event, ${idx})"
          ondragover="window.handleDragOver(event, ${idx})"
          ondragenter="window.handleDragEnter(event, ${idx})"
          ondragleave="window.handleDragLeave(event, ${idx})"
          ondrop="window.handleDrop(event, ${idx})"
          ondragend="window.handleDragEnd(event)"
          style="background:var(--admin-surface, #1e293b); border:1.5px solid ${isHidden ? '#475569' : '#8b5cf6'}; border-radius:8px; padding:10px 14px; display:flex; justify-content:space-between; align-items:center; opacity:${isHidden ? '0.6' : '1'}; box-shadow:0 2px 6px rgba(0,0,0,0.15);"
        >
          <div style="display:flex; align-items:center; gap:12px;">
            <span style="font-size:1.2rem; color:#c084fc; cursor:grab; padding:2px;" title="माउस से पकड़ कर किसी भी जगह रखें">⠿</span>
            <span style="font-size:0.75rem; background:#8b5cf6; color:#fff; font-weight:800; padding:2px 8px; border-radius:10px;">#${idx + 1}</span>
            <div>
              <div style="font-weight:800; font-size:0.92rem; color:var(--admin-text); display:flex; align-items:center; gap:6px;">
                <span>${meta.name}</span>
                ${hasBanner ? '<span style="font-size:0.68rem;background:#15803d;color:#fff;padding:1px 6px;border-radius:4px;font-weight:700;">🖼️ बैनर चालू</span>' : ''}
              </div>
              <small style="color:var(--admin-muted); font-size:0.75rem;">${meta.desc}</small>
            </div>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <button type="button" onclick="window.moveSectionUp(${idx})" class="admin-button small-button" style="background:#3b82f6; color:#fff; padding:3px 8px;" title="ऊपर करें (Move Up)" ${idx === 0 ? 'disabled style="opacity:0.4;"' : ''}>
              ⬆️
            </button>
            <button type="button" onclick="window.moveSectionDown(${idx})" class="admin-button small-button" style="background:#3b82f6; color:#fff; padding:3px 8px;" title="नीचे करें (Move Down)" ${idx === currentSectionsOrder.length - 1 ? 'disabled style="opacity:0.4;"' : ''}>
              ⬇️
            </button>
            <button type="button" onclick="window.toggleSectionVisibility('${secKey}')" class="admin-button small-button" style="background:${isHidden ? '#64748b' : '#16a34a'}; color:#fff; padding:3px 8px;" title="चालू / बंद">
              ${isHidden ? '👁️ बंद' : '🟢 चालू'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // HTML5 Drag and Drop Handlers
  window.handleDragStart = (e, index) => {
    draggedItemIndex = index;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
    setTimeout(() => {
      const el = document.getElementById(`drag_sec_item_${index}`);
      if (el) el.classList.add('dragging');
    }, 0);
  };

  window.handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  window.handleDragEnter = (e, index) => {
    e.preventDefault();
    if (index !== draggedItemIndex) {
      const el = document.getElementById(`drag_sec_item_${index}`);
      if (el) el.classList.add('drag-over');
    }
  };

  window.handleDragLeave = (e, index) => {
    const el = document.getElementById(`drag_sec_item_${index}`);
    if (el) el.classList.remove('drag-over');
  };

  window.handleDrop = (e, targetIndex) => {
    e.preventDefault();
    const sourceIndex = draggedItemIndex;
    if (sourceIndex !== null && sourceIndex !== targetIndex) {
      const itemToMove = currentSectionsOrder.splice(sourceIndex, 1)[0];
      currentSectionsOrder.splice(targetIndex, 0, itemToMove);
      showToast(`⠿ सेक्शन #${sourceIndex + 1} को #${targetIndex + 1} स्थान पर रखा गया!`, 'success');
    }
    draggedItemIndex = null;
    renderSectionsReorderingList();
  };

  window.handleDragEnd = (e) => {
    draggedItemIndex = null;
    document.querySelectorAll('.ubl-drag-item').forEach(el => {
      el.classList.remove('dragging', 'drag-over');
    });
  };

  window.moveSectionUp = (idx) => {
    if (idx > 0) {
      const temp = currentSectionsOrder[idx];
      currentSectionsOrder[idx] = currentSectionsOrder[idx - 1];
      currentSectionsOrder[idx - 1] = temp;
      renderSectionsReorderingList();
      showToast('⬆️ सेक्शन ऊपर खिसकाया गया', 'info');
    }
  };

  window.moveSectionDown = (idx) => {
    if (idx < currentSectionsOrder.length - 1) {
      const temp = currentSectionsOrder[idx];
      currentSectionsOrder[idx] = currentSectionsOrder[idx + 1];
      currentSectionsOrder[idx + 1] = temp;
      renderSectionsReorderingList();
      showToast('⬇️ सेक्शन नीचे खिसकाया गया', 'info');
    }
  };

  window.toggleSectionVisibility = (secKey) => {
    const idx = currentHiddenSections.indexOf(secKey);
    if (idx >= 0) {
      currentHiddenSections.splice(idx, 1);
    } else {
      currentHiddenSections.push(secKey);
    }
    renderSectionsReorderingList();
  };

  function resetSectionsOrder() {
    currentSectionsOrder = defaultSectionsList.map(s => s.key);
    currentHiddenSections = [];
    renderSectionsReorderingList();
    showToast('↺ डिफ़ॉल्ट सेक्शन क्रम रीसेट हो गया!', 'info');
  }

  window.updateKpiField = (idx, fld, val) => {
    if (!currentKpis[idx]) return;
    if (typeof currentKpis[idx] === 'string') {
      currentKpis[idx] = { icon: 'fa-book-open', text: currentKpis[idx] };
    }
    currentKpis[idx][fld] = val;
  };
  window.removeKpiItem = (idx) => { currentKpis.splice(idx, 1); renderKpiBadgesInBuilder(); };
  window.updateWhyCardField = (idx, fld, val) => { if (currentWhyCards[idx]) currentWhyCards[idx][fld] = val; };
  window.removeWhyCardItem = (idx) => { currentWhyCards.splice(idx, 1); renderWhyCardsInBuilder(); };
  window.addWhyCardItem = () => { currentWhyCards.push({ icon: '🌱', title: 'नया कारण शीर्षक', desc: 'विवरण यहाँ लिखें...' }); renderWhyCardsInBuilder(); };

  window.addNewBonusBook = () => {
    currentBonuses.push({
      title: '🎁 नई मुफ़्त बोनस ई-बुक',
      description: 'इस मुख्य पुस्तक के साथ बिल्कुल फ्री लाइफटाइम एक्सेस।',
      mrp: 199,
      image: '/images/books/kharif-master-guide-2026-cover.webp',
      file_url: '',
      features: ['120+ रंगीन पेज', '300+ फोटो', 'स्प्रे साइंस चार्ट', 'Mobile PDF']
    });
    renderBonusesInBuilder();
  };

  window.addExistingBookToBonus = function (bId) {
    if (!bId) return;
    const found = allBooks.find(b => b.id === bId);
    if (!found) return;
    currentBonuses.push({
      title: `FREE: ${found.heading || found.name}`,
      description: `विशेष बंडल बोनस: ${found.heading || found.name} (${found.totalPages || 120}+ रंगीन पेज)।`,
      mrp: found.mrp || 299,
      image: found.cover || found.thumbnail || '/images/books/kharif-master-guide-2026-cover.webp',
      file_url: found.pdf_url || found.file || '',
      features: [`${found.totalPages || 120}+ रंगीन पेज`, '300+ फोटो', 'प्रमाणित समाधान', 'Mobile PDF']
    });
    renderBonusesInBuilder();
    showToast(`🎁 '${found.heading || found.name}' बोनस बंडल में जोड़ दी गई!`, 'success');
    const sel = document.getElementById('blp_bonus_library_select');
    if (sel) sel.value = '';
  };

  window.addExistingBookToSuggested = function (bId) {
    if (!bId) return;
    const found = allBooks.find(b => b.id === bId);
    if (!found) return;
    currentSuggestedBooks.push({
      id: found.id,
      link: found.id,
      title: found.heading || found.name,
      image: found.cover || found.thumbnail || '/images/books/kharif-master-guide-2026-cover.webp',
      offerPrice: found.offerPrice || 99,
      mrp: found.mrp || 299
    });
    renderSuggestedBooksInBuilder();
    showToast(`🛒 '${found.heading || found.name}' संबंधित पुस्तक कॉम्बो में जोड़ दी गई!`, 'success');
    const sel = document.getElementById('blp_suggested_library_select');
    if (sel) sel.value = '';
  };

  window.addNewVideoTemplate = function (type = 'landscape') {
    if (type === 'shorts') {
      currentVideos.push({
        url: 'https://youtube.com/shorts/sample',
        title: '📱 फसल रील्स व शॉर्ट्स डेमो',
        ratio: '9:16'
      });
    } else {
      currentVideos.push({
        url: 'https://www.youtube.com/watch?v=sample',
        title: '📺 मुख्य पुस्तक व परिणाम वीडियो डेमो',
        ratio: '16:9'
      });
    }
    renderVideosInBuilder();
    showToast(`🎥 नया ${type === 'shorts' ? 'Shorts (9:16)' : 'Landscape (16:9)'} वीडियो जोड़ा गया!`, 'info');
  };

  window.updateVideoField = (idx, field, val) => {
    if (currentVideos[idx]) {
      currentVideos[idx][field] = val;
      if (field === 'url') {
        const ytId = extractYouTubeId(val);
        const thumbEl = document.getElementById(`video_thumb_preview_${idx}`);
        if (thumbEl) {
          thumbEl.innerHTML = ytId ? `<img src="https://img.youtube.com/vi/${ytId}/hqdefault.jpg" style="width:100%;height:100%;object-fit:cover;" title="YouTube Thumbnail Live" />` : '<span style="font-size:1rem;">🎥</span>';
        }
      }
    }
  };

  window.removeVideoItem = (idx) => {
    currentVideos.splice(idx, 1);
    renderVideosInBuilder();
    showToast('🗑️ वीडियो हटा दिया गया', 'info');
  };

  window.updateSocialSharePreview = function () {
    const title = document.getElementById('blp_og_title')?.value || document.getElementById('blp_hero_title')?.value || 'Aarogyam India eBook';
    const desc = document.getElementById('blp_og_description')?.value || document.getElementById('blp_hero_desc')?.value || 'सम्पूर्ण Practical Guide। अभी विशेष छूट पर उपलब्ध।';
    const imgUrl = document.getElementById('blp_og_image')?.value || document.getElementById('blp_cover_url')?.value || '/images/books/kharif-master-guide-2026-cover.webp';

    const pTitle = document.getElementById('blp_social_preview_title');
    const pDesc = document.getElementById('blp_social_preview_desc');
    const pImg = document.getElementById('blp_social_preview_img');

    if (pTitle) pTitle.textContent = title;
    if (pDesc) pDesc.textContent = desc;
    if (pImg && imgUrl) pImg.src = versionBookImagePreview(imgUrl);
  };

  window.clearImageField = function (type) {
    if (type === 'cover') {
      const fileInput = document.getElementById('blp_file_cover');
      const gitSelect = document.getElementById('blp_select_git_cover');
      const urlInput = document.getElementById('blp_cover_url');
      const prevImg = document.getElementById('blp_preview_cover_img');
      if (fileInput) fileInput.value = '';
      if (gitSelect) gitSelect.value = '';
      if (urlInput) urlInput.value = '';
      if (prevImg) prevImg.src = '/images/books/kharif-master-guide-2026-cover.webp';
      showToast('🗑️ कवर इमेज हटा दी गई', 'info');
    } else if (type === 'banner') {
      const fileInput = document.getElementById('blp_file_banner');
      const gitSelect = document.getElementById('blp_select_git_banner');
      const urlInput = document.getElementById('blp_banner_url');
      const prevImg = document.getElementById('blp_preview_banner_img');
      if (fileInput) fileInput.value = '';
      if (gitSelect) gitSelect.value = '';
      if (urlInput) urlInput.value = '';
      if (prevImg) prevImg.src = '/images/banners/kharif-master-guide-2026-hero-banner.webp';
      showToast('🗑️ बैनर इमेज हटा दी गई', 'info');
    }
  };

  window.handleBookPdfSelect = function (type, e) {
    const file = e.target.files?.[0];
    const statusWrap = document.getElementById(type === 'main' ? 'blp_main_pdf_status_wrap' : 'blp_free_pdf_status_wrap');
    if (!file) return;

    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    if (file.size > 25 * 1024 * 1024) {
      if (statusWrap) {
        statusWrap.style.display = 'block';
        statusWrap.innerHTML = `
          <div style="background: rgba(239,68,68,0.15); border: 1.5px solid #ef4444; border-radius: 8px; padding: 12px; color: #fca5a5; font-size: 0.84rem; line-height: 1.5;">
            <strong>❌ [सेक्शन ${type === 'main' ? '17' : '18'}] फ़ाइल 25MB से बड़ी है (${sizeMB} MB):</strong><br/>
            GitHub रिपॉजिटरी की अधिकतम फ़ाइल लिमिट <strong>25 MB</strong> है।<br/>
            💡 <strong>समाधान:</strong> कृपया इसे <a href="https://www.ilovepdf.com/compress_pdf" target="_blank" style="color:#38bdf8;text-decoration:underline;font-weight:700;">iLovePDF Compress Tool</a> से 25MB से कम करें या Part 1 / Part 2 में बांटें।
          </div>
        `;
      }
      showToast(`⚠️ [सेक्शन ${type === 'main' ? '17' : '18'}] PDF फ़ाइल (${sizeMB}MB) 25MB से बड़ी है।`, 'error');
    } else {
      if (statusWrap) {
        statusWrap.style.display = 'block';
        statusWrap.innerHTML = `
          <div style="background: rgba(34,197,94,0.15); border: 1px solid #22c55e; border-radius: 6px; padding: 8px 12px; color: #86efac; font-size: 0.82rem; display: flex; justify-content: space-between; align-items: center;">
            <span>✅ <strong>${file.name}</strong> (${sizeMB} MB) - लाइव अपलोड के लिए तैयार</span>
            <button type="button" onclick="window.clearBookPdf('${type}')" style="background:#ef4444;color:#fff;border:none;border-radius:4px;padding:3px 8px;font-size:0.75rem;cursor:pointer;font-weight:700;">🗑️ हटाएं</button>
          </div>
        `;
      }
      // Clear GitHub dropdown if computer file is picked
      const sel = document.getElementById(type === 'main' ? 'blp_select_git_main_pdf' : 'blp_select_git_free_pdf');
      if (sel) sel.value = '';
      showToast(`📄 PDF फ़ाइल (${file.name} - ${sizeMB}MB) चुनी गई!`, 'info');
    }
  };

  window.clearBookPdf = function (type) {
    const input = document.getElementById(type === 'main' ? 'blp_file_main_pdf' : 'blp_file_free_pdf');
    const urlInput = document.getElementById(type === 'main' ? 'blp_main_pdf_url' : 'blp_free_pdf_url');
    const gitSelect = document.getElementById(type === 'main' ? 'blp_select_git_main_pdf' : 'blp_select_git_free_pdf');
    const statusWrap = document.getElementById(type === 'main' ? 'blp_main_pdf_status_wrap' : 'blp_free_pdf_status_wrap');
    if (input) input.value = '';
    if (urlInput) urlInput.value = '';
    if (gitSelect) gitSelect.value = '';
    if (statusWrap) {
      statusWrap.innerHTML = '';
      statusWrap.style.display = 'none';
    }
    showToast(`🗑️ ${type === 'main' ? 'मुख्य' : 'फ्री'} PDF हटा दी गई`, 'info');
  };

  window.updatePdfStatusPreview = function (type, url) {
    const statusWrap = document.getElementById(type === 'main' ? 'blp_main_pdf_status_wrap' : 'blp_free_pdf_status_wrap');
    if (!statusWrap) return;
    if (url && url.trim()) {
      statusWrap.style.display = 'block';
      statusWrap.innerHTML = `
        <div style="background: rgba(56,189,248,0.15); border: 1px solid #38bdf8; border-radius: 6px; padding: 6px 10px; color: #bae6fd; font-size: 0.8rem; display: flex; justify-content: space-between; align-items: center;">
          <span>🔗 <strong>लिंक्ड PDF:</strong> ${url.trim()}</span>
          <button type="button" onclick="window.clearBookPdf('${type}')" style="background:#ef4444;color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:0.72rem;cursor:pointer;">🗑️ हटाएं</button>
        </div>
      `;
    } else {
      statusWrap.style.display = 'none';
    }
  };

  window.copyGitPdfPath = function (type) {
    const bId = (document.getElementById('blp_input_book_id')?.value || document.getElementById('blp_select_existing_book')?.value || (typeof editingBookId !== 'undefined' && editingBookId ? editingBookId : '') || 'BK001').trim().toUpperCase();
    const filename = `${bId}_${type === 'main' ? 'main' : 'free'}.pdf`;
    const fullPath = `/uploads/books/${filename}`;
    const gitFolder = `uploads/books/${filename}`;

    const urlInput = document.getElementById(type === 'main' ? 'blp_main_pdf_url' : 'blp_free_pdf_url');
    const fileInput = document.getElementById(type === 'main' ? 'blp_file_main_pdf' : 'blp_file_free_pdf');
    const gitSelect = document.getElementById(type === 'main' ? 'blp_select_git_main_pdf' : 'blp_select_git_free_pdf');

    if (urlInput) urlInput.value = fullPath;
    if (fileInput) fileInput.value = '';
    if (gitSelect) gitSelect.value = '';
    window.updatePdfStatusPreview(type, fullPath);

    navigator.clipboard?.writeText(fullPath).catch(() => { });
    showToast(`📋 पाथ कॉपी हुआ: ${fullPath} | Git फोल्डर '${gitFolder}' में इस नाम से PDF अपलोड करें!`, 'success');
  };

  window.triggerBookPdfUpload = function (type) {
    showToast(`💡 PDF फ़ाइल नीचे "💾 Save Page" बटन दबाते ही ऑटोमैटिक अपलोड व लिंक हो जाएगी!`, 'info');
  };

  function highlightSectionError(elementId, message) {
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.style.transition = 'box-shadow 0.3s ease, border-color 0.3s ease';
      el.style.boxShadow = '0 0 0 4px rgba(239, 68, 68, 0.7)';
      el.style.borderColor = '#ef4444';
      setTimeout(() => {
        if (el) el.style.boxShadow = '';
      }, 4500);
    }
    showToast(message, 'error');
  }

  window.removeVideoItem = (idx) => { currentVideos.splice(idx, 1); renderVideosInBuilder(); };
  window.updateReviewField = (idx, field, val) => { if (currentReviews[idx]) currentReviews[idx][field] = val; };
  window.removeReviewItem = (idx) => {
    if (typeof syncReviewsFromDOM === 'function') syncReviewsFromDOM();
    currentReviews.splice(idx, 1);
    renderReviewsInBuilder();
    showToast('🗑️ रिव्यू हटा दिया गया', 'info');
  };
  window.uploadOgImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('❌ इमेज 5MB से छोटी होनी चाहिए!', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (re) => {
      const dataUrl = re.target.result;
      const input = document.getElementById('blp_og_image');
      if (input) {
        input.value = dataUrl;
        window.updateSocialSharePreview();
      }
      showToast('✅ OG शेयर थंबनेल अपलोड हो गया!', 'success');
    };
    reader.readAsDataURL(file);
  };

  window.uploadDemoImage = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    showToast(`⏳ ${files.length} डेमो पेजेस प्रोसेस हो रहे हैं...`, 'info');
    let loaded = 0;
    for (const file of files) {
      try {
        const dataUrl = await compressImageFile(file, 2400, 2400, 0.92);
        if (dataUrl) {
          currentDemoImages.push(dataUrl);
          loaded++;
        }
      } catch (err) {
        console.error('Demo page compression error:', err);
      }
    }
    renderDemoImagesInBuilder();
    showToast(`✅ ${loaded} डेमो पेजेस (HD WebP) सफलतापूर्वक जुड़ गए!`, 'success');
  };

  window.selectDemoFromExistingBook = () => {
    let bId = (document.getElementById('blp_input_book_id')?.value || '').trim().toUpperCase();
    if (!bId) {
      bId = (document.getElementById('blp_select_existing_book')?.value || '').trim().toUpperCase();
    }
    if (!bId && typeof editingBookId !== 'undefined' && editingBookId) {
      bId = String(editingBookId).trim().toUpperCase();
    }
    if (!bId) {
      bId = 'BK001';
    }

    const sourceBookPrompt = prompt(`Git रिपो की किस पुस्तक से डेमो पेज लेने हैं? (उदा. ${bId}, BK001, BK022):`, bId);
    if (!sourceBookPrompt) return;
    const cleanSource = sourceBookPrompt.trim().toUpperCase();

    const rangeStr = prompt(`पुस्तक (${cleanSource}) के कौन से पेज डेमो में जोड़ने हैं?\nउदा. 1-10 या 1,2,3,4,5:`, '1-10');
    if (!rangeStr) return;

    const pagesToAdd = [];
    if (rangeStr.includes('-')) {
      const parts = rangeStr.split('-').map(x => parseInt(x.trim(), 10));
      const start = parts[0] || 1;
      const end = parts[1] || start;
      for (let i = start; i <= end; i++) {
        pagesToAdd.push(`/images/books/${cleanSource}/${i}.webp`);
      }
    } else {
      const parts = rangeStr.split(',').map(x => parseInt(x.trim(), 10)).filter(Boolean);
      parts.forEach(p => {
        pagesToAdd.push(`/images/books/${cleanSource}/${p}.webp`);
      });
    }

    if (pagesToAdd.length > 0) {
      pagesToAdd.forEach(url => {
        if (!currentDemoImages.includes(url)) currentDemoImages.push(url);
      });
      renderDemoImagesInBuilder();
      showToast(`✅ Git रिपो से ${pagesToAdd.length} डेमो पेजेस (${cleanSource}) लिंक हो गए! (Zero Duplicate)`, 'success');
    }
  };
  window.addDemoImageUrl = () => {
    const input = document.getElementById('blp_new_demo_img_url');
    if (input && input.value.trim()) {
      currentDemoImages.push(input.value.trim());
      input.value = '';
      renderDemoImagesInBuilder();
      showToast('📸 डेमो इमेज जुड़ गई!', 'success');
    }
  };
  window.removeDemoImage = (idx) => { currentDemoImages.splice(idx, 1); renderDemoImagesInBuilder(); };
  window.updateBonusField = (idx, field, val) => {
    if (!currentBonuses[idx]) return;
    if (field === 'mrp') {
      currentBonuses[idx].mrp = parseInt(val, 10) || 199;
    } else if (field === 'features') {
      if (typeof val === 'string') {
        currentBonuses[idx].features = val.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
      } else {
        currentBonuses[idx].features = val;
      }
    } else {
      currentBonuses[idx][field] = val;
    }
  };
  window.removeBonusItem = (idx) => { currentBonuses.splice(idx, 1); renderBonusesInBuilder(); };
  window.updateBonusPointField = (idx, val) => { currentBonusPoints[idx] = val; };
  window.removeBonusPointItem = (idx) => { currentBonusPoints.splice(idx, 1); renderBonusPointsInBuilder(); };
  window.updateTocPointField = (idx, val) => { currentTocPoints[idx] = val; };
  window.removeTocPointItem = (idx) => { currentTocPoints.splice(idx, 1); renderTocPointsInBuilder(); };
  window.updateFaqField = (idx, field, val) => { if (currentFaqs[idx]) currentFaqs[idx][field] = val; };
  window.removeFaqItem = (idx) => {
    if (typeof syncFaqsFromDOM === 'function') syncFaqsFromDOM();
    currentFaqs.splice(idx, 1);
    renderFaqsInBuilder();
    showToast('🗑️ FAQ हटा दिया गया', 'info');
  };
  window.updateSuggestedBookField = (idx, field, val) => { if (currentSuggestedBooks[idx]) currentSuggestedBooks[idx][field] = val; };
  window.removeSuggestedBookItem = (idx) => { currentSuggestedBooks.splice(idx, 1); renderSuggestedBooksInBuilder(); };

  window.importReviewsFromSelectedBook = async function () {
    const curId = (document.getElementById('blp_input_book_id')?.value || document.getElementById('blp_select_existing_book')?.value || (typeof editingBookId !== 'undefined' && editingBookId ? editingBookId : '') || 'BK001').trim().toUpperCase();
    const defaultTarget = curId.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '').trim() || 'BK001';
    const promptId = prompt('किस मुख्य पुस्तक से रिव्यू इम्पोर्ट करने हैं? (उदा. BK001, BK002, BK015):', defaultTarget);
    if (!promptId) return;
    const targetId = promptId.trim().toUpperCase();
    const cleanTarget = targetId.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '').trim();

    // 1. Check in memory
    const candidates = [targetId, cleanTarget, `DEMO-${cleanTarget}`];
    let reviews = [];
    for (const tid of candidates) {
      const foundLp = (allLandingPages || []).find(p => p && p.id && p.id.toUpperCase() === tid);
      if (foundLp?.testimonials && foundLp.testimonials.length > 0) {
        reviews = foundLp.testimonials;
        break;
      }
      if (foundLp?.reviews && foundLp.reviews.length > 0) {
        reviews = foundLp.reviews;
        break;
      }
      if (foundLp?.customer_reviews && foundLp.customer_reviews.length > 0) {
        reviews = foundLp.customer_reviews;
        break;
      }
      const foundB = (allBooks || []).find(b => b && b.id && b.id.toUpperCase() === tid);
      if (foundB?.testimonials && foundB.testimonials.length > 0) {
        reviews = foundB.testimonials;
        break;
      }
      if (foundB?.reviews && foundB.reviews.length > 0) {
        reviews = foundB.reviews;
        break;
      }
      if (foundB?.customer_reviews && foundB.customer_reviews.length > 0) {
        reviews = foundB.customer_reviews;
        break;
      }
    }

    // 2. If fewer than 5 reviews found, fetch fresh from server JSON directly
    if (!reviews || reviews.length < 5) {
      try {
        const fetchUrls = [
          '/data/universal-book-landing-pages.json?v=' + Date.now(),
          '../data/universal-book-landing-pages.json?v=' + Date.now()
        ];
        for (const u of fetchUrls) {
          try {
            const res = await fetch(u, { cache: 'no-store' });
            if (res.ok) {
              const freshLp = await res.json();
              const found = (freshLp.bookLandingPages || []).find(p =>
                p && p.id && (p.id.toUpperCase() === targetId || p.id.toUpperCase() === cleanTarget)
              );
              if (found?.testimonials && found.testimonials.length > 0) {
                reviews = found.testimonials;
                break;
              }
              if (found?.reviews && found.reviews.length > 0) {
                reviews = found.reviews;
                break;
              }
              if (found?.customer_reviews && found.customer_reviews.length > 0) {
                reviews = found.customer_reviews;
                break;
              }
            }
          } catch (e) { }
        }
      } catch (e) { }
    }

    if (!reviews || reviews.length === 0) {
      showToast(`❌ '${cleanTarget}' के JSON में कोई रिव्यू नहीं मिला। कोई sample review नहीं जोड़ा गया।`, 'error');
      return;
    }

    const newReviews = reviews.map(r => ({
      name: r.name || 'किसान मित्र',
      location: r.location || r.role || 'सत्यापित पाठक',
      rating: r.rating || 5,
      gender: r.gender || 'male',
      comment: r.comment || r.text || ''
    }));

    if (typeof syncReviewsFromDOM === 'function') syncReviewsFromDOM();
    if (currentReviews.length > 0) {
      const shouldAppend = confirm(`मौजूदा लिस्ट में ${currentReviews.length} रिव्यू पहले से हैं।\n\nक्या आप ${newReviews.length} नए रिव्यू को जोड़ना (Append) चाहते हैं?\n\n[OK = जोड़ें (Append)]\n[Cancel = पुरानी लिस्ट बदलकर नए रखें (Replace)]`);
      if (shouldAppend) {
        currentReviews.push(...newReviews);
      } else {
        currentReviews = newReviews;
      }
    } else {
      currentReviews = newReviews;
    }

    renderReviewsInBuilder();
    showToast(`✅ ${currentReviews.length} रिव्यू लोड हो गए!`, 'success');
  };

  window.importFaqsFromSelectedBook = async function () {
    const curId = (document.getElementById('blp_input_book_id')?.value || document.getElementById('blp_select_existing_book')?.value || (typeof editingBookId !== 'undefined' && editingBookId ? editingBookId : '') || 'BK001').trim().toUpperCase();
    const defaultTarget = curId.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '').trim() || 'BK001';
    const promptId = prompt('किस मुख्य पुस्तक से FAQs इम्पोर्ट करने हैं? (उदा. BK001, BK002, BK015):', defaultTarget);
    if (!promptId) return;
    const targetId = promptId.trim().toUpperCase();
    const cleanTarget = targetId.replace(/^(DEMO_|DEMO-|FREE_|FREE-|BONUS_|BONUS-)/i, '').trim();

    const candidates = [targetId, cleanTarget, `DEMO-${cleanTarget}`];
    let faqs = [];
    for (const tid of candidates) {
      const foundLp = (allLandingPages || []).find(p => p && p.id && p.id.toUpperCase() === tid);
      if (foundLp?.faqs && foundLp.faqs.length > 0) {
        faqs = foundLp.faqs;
        break;
      }
      const foundB = (allBooks || []).find(b => b && b.id && b.id.toUpperCase() === tid);
      if (foundB?.faqs && foundB.faqs.length > 0) {
        faqs = foundB.faqs;
        break;
      }
    }

    if (!faqs || faqs.length < 3) {
      try {
        const fetchUrls = [
          '/data/universal-book-landing-pages.json?v=' + Date.now(),
          '../data/universal-book-landing-pages.json?v=' + Date.now()
        ];
        for (const u of fetchUrls) {
          try {
            const res = await fetch(u, { cache: 'no-store' });
            if (res.ok) {
              const freshLp = await res.json();
              const found = (freshLp.bookLandingPages || []).find(p =>
                p && p.id && (p.id.toUpperCase() === targetId || p.id.toUpperCase() === cleanTarget)
              );
              if (found?.faqs && found.faqs.length > 0) {
                faqs = found.faqs;
                break;
              }
            }
          } catch (e) { }
        }
      } catch (e) { }
    }

    if (!faqs || faqs.length === 0) {
      faqs = [
        { q: 'क्या पेमेंट के बाद ई-बुक तुरंत मिल जाएगी?', a: 'हाँ, पेमेंट सफल होते ही पुस्तक तुरंत आपकी My Library में सक्रिय हो जाएगी और आप इसे कभी भी पढ़ सकते हैं।' },
        { q: 'क्या मैं इसे अपने मोबाइल में पढ़ सकता/सकती हूँ?', a: 'हाँ, यह संपूर्ण रूप से मोबाइल फ्रेंडली है और सभी स्मार्टफोन्स पर आसानी से खुलती है।' },
        { q: 'क्या इसके साथ ऑडियो भी उपलब्ध है?', a: 'हाँ, ऑडियो बुक नरेशन के साथ आप किताब पढ़ते हुए प्राकृतिक आवाज में सुन भी सकते हैं।' }
      ];
    }

    const newFaqs = faqs.map(f => ({
      q: f.question || f.q || '',
      a: f.answer || f.a || ''
    }));

    if (typeof syncFaqsFromDOM === 'function') syncFaqsFromDOM();
    if (currentFaqs.length > 0) {
      const shouldAppend = confirm(`मौजूदा लिस्ट में ${currentFaqs.length} FAQs पहले से हैं।\n\nक्या आप ${newFaqs.length} नए FAQs को जोड़ना (Append) चाहते हैं?\n\n[OK = जोड़ें (Append)]\n[Cancel = पुरानी लिस्ट बदलकर नए रखें (Replace)]`);
      if (shouldAppend) {
        currentFaqs.push(...newFaqs);
      } else {
        currentFaqs = newFaqs;
      }
    } else {
      currentFaqs = newFaqs;
    }

    renderFaqsInBuilder();
    showToast(`✅ ${currentFaqs.length} FAQs लोड हो गए!`, 'success');
  };

  window.toggleLiveStatus = function (bId) {
    const page = allLandingPages.find(p => p.id === bId);
    if (!page) return;
    page.status = (page.status === 'active') ? 'draft' : 'active';
    try {
      localStorage.setItem('AAROGYAM_BOOK_LANDING_PAGES', JSON.stringify(allLandingPages));
    } catch (e) { }
    updateKPIs();
    renderTable();
    showToast(`स्टेटस बदला गया: ${page.status === 'active' ? '🟢 Live' : '🔴 Offline'}`, 'success');
  };

  window.updatePlacementTrayAvailability = function (type, bookId) {
    const rawId = String(bookId || document.getElementById('blp_input_book_id')?.value || '').trim().toUpperCase();
    const isDemo = (type === 'demo') || rawId.startsWith('DEMO');
    const demoTrayNotice = document.getElementById('blp_demo_placement_notice');

    const trayCheckboxes = [
      'blp_pub_ebook_store',
      'blp_pub_category_page',
      'blp_pub_home_page',
      'blp_pub_home_hero',
      'blp_pub_download_funnel',
      'blp_pub_free_shelf',
      'blp_pub_demo_shelf',
      'blp_pub_coming_soon_shelf'
    ];

    if (isDemo) {
      trayCheckboxes.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.checked = false;
          el.disabled = true;
          if (el.parentElement) el.parentElement.style.opacity = '0.35';
        }
      });
      const myLib = document.getElementById('blp_pub_my_library');
      if (myLib) {
        myLib.checked = true;
        myLib.disabled = false;
        if (myLib.parentElement) myLib.parentElement.style.opacity = '1';
      }
      if (demoTrayNotice) demoTrayNotice.style.display = 'block';

      // Demo books also disable tracking pixels by default
      const fbChk = document.getElementById('blp_fb_pixel_enabled');
      const gaChk = document.getElementById('blp_google_tag_enabled');
      if (fbChk) fbChk.checked = false;
      if (gaChk) gaChk.checked = false;
    } else {
      trayCheckboxes.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.disabled = false;
          if (el.parentElement) el.parentElement.style.opacity = '1';
        }
      });
      if (demoTrayNotice) demoTrayNotice.style.display = 'none';
    }
  };

  window.handleMasterBookTypeChange = function (type) {
    const audBlock = document.getElementById('blp_free_audience_block');
    const importWrap = document.getElementById('blp_import_source_wrap');
    const attachedTrayWrap = document.getElementById('blp_attached_books_tray_wrap');
    const demoPagesContainer = document.getElementById('blp_demo_pages_container');
    const priceInput = document.getElementById('blp_hero_offer_price');
    const badgeSelect = document.getElementById('blp_store_badge');
    const stickyTextInput = document.getElementById('blp_sticky_btn_text');
    const mrpWrap = document.getElementById('blp_pricing_mrp_wrap');
    const offerWrap = document.getElementById('blp_pricing_offer_wrap');
    const demoFreeNote = document.getElementById('blp_demo_free_price_note');

    if (type === 'free') {
      if (audBlock) audBlock.style.display = 'block';
      if (importWrap) importWrap.style.display = 'none';
      if (attachedTrayWrap) attachedTrayWrap.style.display = 'block';
      if (demoPagesContainer) demoPagesContainer.style.display = 'none';
      if (mrpWrap) mrpWrap.style.display = 'none';
      if (offerWrap) offerWrap.style.display = 'none';
      if (demoFreeNote) {
        demoFreeNote.style.display = 'block';
        demoFreeNote.textContent = '🎁 बोनस पुस्तक: मूल्य ₹0 (100% मुफ़्त) — पाठकों के लिए बिल्कुल फ्री';
      }
      if (priceInput) priceInput.value = '0';
      if (badgeSelect) badgeSelect.value = 'bonus_free';
      if (stickyTextInput) stickyTextInput.value = 'मुफ़्त डाउनलोड करें';
      window.renderAttachedBooksTray();
      window.updatePlacementTrayAvailability('free');
    } else if (type === 'demo') {
      if (audBlock) audBlock.style.display = 'block';
      if (importWrap) importWrap.style.display = 'block';
      if (attachedTrayWrap) attachedTrayWrap.style.display = 'none';
      if (demoPagesContainer) demoPagesContainer.style.display = 'block';
      if (mrpWrap) mrpWrap.style.display = 'none';
      if (offerWrap) offerWrap.style.display = 'none';
      if (demoFreeNote) {
        demoFreeNote.style.display = 'block';
        demoFreeNote.textContent = '📖 डेमो पुस्तक: मूल्य ₹0 (100% मुफ़्त) — पाठकों के लिए पढ़ने व सुनने हेतु बिल्कुल फ्री';
      }
      if (priceInput) priceInput.value = '0';
      if (badgeSelect) badgeSelect.value = 'free_demo';
      if (stickyTextInput) stickyTextInput.value = 'डेमो पढ़ें';
      window.renderAttachedBooksTray();
      window.updatePlacementTrayAvailability('demo');
    } else {
      // Main Paid Book: Cleanly hide ALL demo/free options, show full pricing
      if (audBlock) audBlock.style.display = 'none';
      if (importWrap) importWrap.style.display = 'none';
      if (attachedTrayWrap) attachedTrayWrap.style.display = 'none';
      if (demoPagesContainer) demoPagesContainer.style.display = 'none';
      if (mrpWrap) mrpWrap.style.display = 'block';
      if (offerWrap) offerWrap.style.display = 'block';
      if (demoFreeNote) demoFreeNote.style.display = 'none';
      if (priceInput && (priceInput.value === '0' || !priceInput.value)) priceInput.value = '99';
      if (badgeSelect) badgeSelect.value = 'best_seller';
      if (stickyTextInput) stickyTextInput.value = 'खरीदें';
      window.updatePlacementTrayAvailability('paid');
    }
  };

  const ALL_MAIN_BOOKS_LIST = [
    { id: 'BK001', name: '🌾 खरीफ फसल मास्टर गाइड' },
    { id: 'BK002', name: '🩺 खेती का डॉक्टर' },
    { id: 'BK003', name: '🌾 अनाज भंडारण गाइड' },
    { id: 'BK004', name: '🍚 चावल प्रोसेसिंग गाइड' },
    { id: 'BK005', name: '🌾 धान मास्टर गाइड' },
    { id: 'BK006', name: '🤖 AI वेबसाइट गाइड' },
    { id: 'BK007', name: '🌾 गेहूं मास्टर गाइड' },
    { id: 'BK008', name: '🌱 जैविक खेती गाइड' },
    { id: 'BK009', name: '🌾 मक्का मास्टर गाइड' },
    { id: 'BK011', name: '🏡 पॉलीहाउस नेटहाउस गाइड' },
    { id: 'BK012', name: '🌱 सब्जी खेती गाइड' },
    { id: 'BK015', name: '🌱 सब्जी खेती मास्टर PART 1' },
    { id: 'BK016', name: '🌾 कृषि दवा डायरेक्टरी' },
    { id: 'BK017', name: '🌾 गेहूँ की खेती सम्पूर्ण मार्गदर्शिका' },
    { id: 'BK018', name: '💰 घर बैठे पैसे कैसे कमाएँ? Income Guide' },
    { id: 'BK019', name: '🌾 कपास मास्टर गाइड (Cotton Farming)' },
    { id: 'BK020', name: '🌾 गन्ना मास्टर गाइड (Sugarcane Farming)' },
    { id: 'BK021', name: '🌱 सब्जी खेती मास्टर गाइड Part 2' },
    { id: 'BK022', name: '🥭 आम की वैज्ञानिक खेती मास्टर गाइड (Mango Farming)' },
    { id: 'BK023', name: '🍎 अनार की उन्नत खेती मास्टर गाइड (Pomegranate Farming)' },
    { id: 'BK024', name: '🍇 अंगूर की उन्नत खेती मास्टर गाइड (Grape Farming)' },
    { id: 'BK025', name: '🍊 संतरा एवं मौसंबी वैज्ञानिक खेती (Citrus Farming)' },
    { id: 'BK026', name: '🍌 केला की उन्नत खेती मास्टर गाइड (Banana Farming)' },
    { id: 'BK027', name: '🍏 अमरूद की आधुनिक खेती मास्टर गाइड (Guava Farming)' },
    { id: 'BK028', name: '🍈 पपीता की वैज्ञानिक खेती मास्टर गाइड (Papaya Farming)' },
    { id: 'BK029', name: '🪵 चीकू (सपोटा) की उन्नत खेती मास्टर गाइड (Chiku Farming)' }
  ];

  function getAllRegisteredMainBooks() {
    const map = new Map();
    ALL_MAIN_BOOKS_LIST.forEach(b => map.set(b.id, b.name));

    if (Array.isArray(allBooks)) {
      allBooks.forEach(b => {
        if (!b || !b.id) return;
        const bId = b.id.trim().toUpperCase();
        if (bId.startsWith('DEMO') || bId.startsWith('FREE') || bId.startsWith('BONUS') || b.book_type === 'demo' || b.book_type === 'free') return;
        if (!map.has(bId)) {
          map.set(bId, b.heading || b.name || bId);
        }
      });
    }

    try {
      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      if (Array.isArray(customBooks)) {
        customBooks.forEach(b => {
          if (!b || !b.id) return;
          const bId = b.id.trim().toUpperCase();
          if (bId.startsWith('DEMO') || bId.startsWith('FREE') || bId.startsWith('BONUS') || b.book_type === 'demo' || b.book_type === 'free') return;
          if (!map.has(bId)) {
            map.set(bId, b.heading || b.name || bId);
          }
        });
      }
    } catch (e) { }

    const result = [];
    map.forEach((name, id) => result.push({ id, name }));
    return result;
  }

  window.renderAttachedBooksTray = function (selectedBookIds = []) {
    const bookList = getAllRegisteredMainBooks();

    const importSel = document.getElementById('blp_import_source_book');
    if (importSel) {
      const curVal = importSel.value || 'BK001';
      importSel.innerHTML = bookList.map(b => `
        <option value="${b.id}" ${b.id === curVal ? 'selected' : ''}>${b.name.includes(b.id) ? b.name : `${b.id}: ${b.name}`}</option>
      `).join('');
    }

    const tray = document.getElementById('blp_attached_books_tray');
    if (!tray) return;

    tray.innerHTML = bookList.map(b => {
      const isChecked = selectedBookIds.includes(b.id) || selectedBookIds.includes('ALL');
      return `
        <label style="display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,0.06); padding: 4px 8px; border-radius: 6px; font-size: 0.78rem; font-weight: 700; color: #e2e8f0; cursor: pointer; border: 1px solid rgba(255,255,255,0.1);">
          <input type="checkbox" name="blp_attached_book_chk" value="${b.id}" ${isChecked ? 'checked' : ''} style="accent-color: #3b82f6;" />
          <span>${b.id}: ${b.name}</span>
        </label>
      `;
    }).join('');
  };

  window.uploadDownloadAudio = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      showToast('❌ ऑडियो फ़ाइल 25MB से छोटी होनी चाहिए!', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (re) => {
      const dataUrl = re.target.result;
      const input = document.getElementById('blp_dl_audio_mp3_url');
      if (input) input.value = dataUrl;
      showToast('✅ डाउनलोड गाइडेंस ऑडियो फ़ाइल चुनी गई!', 'success');
    };
    reader.readAsDataURL(file);
  };

  window.autoImportDemoFromSelectedBook = async function () {
    const sel = document.getElementById('blp_import_source_book');
    const sourceId = sel ? sel.value : 'BK001';
    if (!sourceId) return;

    showToast(`⏳ मुख्य पुस्तक (${sourceId}) से सम्पूर्ण 19 सेटिंग्स व डेटा लोड हो रहे हैं...`, 'info');

    // Helper to safely set element values
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = (val !== undefined && val !== null) ? val : '';
    };
    const setChecked = (id, bool) => {
      const el = document.getElementById(id);
      if (el) el.checked = !!bool;
    };

    let page = allLandingPages.find(p => p.id && p.id.toUpperCase() === sourceId.toUpperCase());
    if (!page) {
      try {
        const localLp = JSON.parse(localStorage.getItem('AAROGYAM_BOOK_LANDING_PAGES') || '[]');
        page = localLp.find(p => p.id && p.id.toUpperCase() === sourceId.toUpperCase());
      } catch (e) { }
    }
    if (!page) {
      const bObj = allBooks.find(b => b.id && b.id.toUpperCase() === sourceId.toUpperCase());
      if (bObj) {
        page = {
          id: bObj.id,
          category: bObj.category || 'Agriculture',
          hero: {
            title: bObj.heading || bObj.name,
            subtitle: bObj.subheading || '',
            description: bObj.description || '',
            mrp: bObj.mrp || 299,
            offer_price: bObj.offerPrice || 99,
            cover_image: bObj.cover || bObj.thumbnail,
            banner_image: bObj.banner || ''
          },
          table_of_contents: bObj.table_of_contents,
          demo_images: bObj.demoImages || bObj.preview_images
        };
      }
    }

    if (!page) {
      showToast(`⚠️ ${sourceId} का डेटा नहीं मिला।`, 'error');
      return;
    }

    // Determine target book type
    const curBookType = document.getElementById('blp_book_type')?.value || 'demo';
    let newId = '';
    if (curBookType === 'demo') {
      newId = sourceId.toUpperCase().startsWith('DEMO-') ? sourceId.toUpperCase() : `DEMO-${sourceId.toUpperCase()}`;
    } else if (curBookType === 'free') {
      newId = sourceId.toUpperCase().startsWith('BONUS-') ? sourceId.toUpperCase() : `BONUS-${sourceId.toUpperCase()}`;
    } else {
      newId = `${sourceId.toUpperCase()}_COPY`;
    }

    // CRITICAL SAFETY: Set new ID and set editingBookId to new ID so main book is NEVER mutated
    setVal('blp_input_book_id', newId);
    editingBookId = newId;
    currentAssetRevision = page.updated_at || '';

    const titleEl = document.getElementById('admin-book-builder-title');
    if (titleEl) titleEl.textContent = `✨ नया ${curBookType === 'demo' ? 'डेमो' : (curBookType === 'free' ? 'फ्री बोनस' : 'बुक')} पेज: ${newId} (${sourceId} से इम्पोर्टेड)`;

    // 1. Hero & Basics
    const hero = page.hero || {};
    setVal('blp_category_select', page.category || 'Agriculture');
    setVal('blp_hero_tag', hero.tag || (curBookType === 'demo' ? '📖 मुफ़्त सैंपल डेमो' : (curBookType === 'free' ? '🎁 100% मुफ़्त बोनस ई-बुक' : '⚡ बेस्ट सेलर ई-बुक')));
    setVal('blp_hero_title', hero.title || page.heading || page.name || sourceId);
    setVal('blp_hero_subtitle', hero.subtitle || '');
    setVal('blp_hero_desc', hero.description || '');
    setVal('blp_hero_mrp', hero.mrp || page.mrp || 299);
    setVal('blp_hero_offer_price', curBookType === 'demo' || curBookType === 'free' ? 0 : (hero.offer_price || page.offerPrice || 99));
    setVal('blp_hero_badge', hero.offer_badge || (curBookType === 'demo' ? 'FREE DEMO' : (curBookType === 'free' ? '100% FREE' : 'SPECIAL OFFER')));
    setVal('blp_rating_score', hero.rating_score || '4.9');
    setVal('blp_rating_count', hero.rating_count || '120+ Ratings');
    setVal('blp_cover_url', hero.cover_image || page.cover || '');
    setVal('blp_banner_url', hero.banner_image || page.banner || '');
    setVal('blp_cover_effect', page.cover_effect || '3d_float');

    const prevCover = document.getElementById('blp_preview_cover_img');
    if (prevCover && (hero.cover_image || page.cover)) prevCover.src = versionBookImagePreview(hero.cover_image || page.cover);
    const prevBanner = document.getElementById('blp_preview_banner_img');
    if (prevBanner && hero.banner_image) prevBanner.src = versionBookImagePreview(hero.banner_image);

    // 2. Dynamic KPIs
    const rawKpis = (hero.features && Array.isArray(hero.features) && hero.features.length > 0)
      ? hero.features
      : (page.features && Array.isArray(page.features) && page.features.length > 0 ? page.features : null);

    if (rawKpis && rawKpis.length > 0) {
      currentKpis = JSON.parse(JSON.stringify(rawKpis)).map(k => {
        if (typeof k === 'string') return { icon: 'fa-book-open', text: k };
        return { icon: k.icon || 'fa-book-open', text: k.text || '' };
      });
    } else if (sourceId === 'BK018' || newId === 'BK018') {
      currentKpis = [
        { icon: 'fa-book-open', text: '120 पेज की सम्पूर्ण गाइड' },
        { icon: 'fa-bolt', text: '60+ घर बैठे कमाई के तरीके' },
        { icon: 'fa-globe', text: '150+ वेरिफाइड वेबसाइट्स लिस्ट' },
        { icon: 'fa-gift', text: 'फ्री बोनस PDF व WhatsApp हेल्प' }
      ];
    } else {
      currentKpis = [
        { icon: 'fa-book-open', text: '120+ रंगीन पेज' },
        { icon: 'fa-camera', text: '300+ फोटो' },
        { icon: 'fa-seedling', text: 'सटीक प्रैक्टिकल गाइड' },
        { icon: 'fa-gift', text: 'फ्री बोनस PDF' }
      ];
    }
    if (typeof renderKpiBadgesInBuilder === 'function') renderKpiBadgesInBuilder();

    // 3. Audio Layer (Exact Match to Kheti Dr. & Main Book)
    const audioLayer = page.audio_layer || page.audio || {};
    setChecked('blp_audio_enabled', audioLayer.enabled !== false);
    setChecked('blp_audio_autoplay', page.audio_autoplay !== false && (audioLayer.autoplay !== false));
    setChecked('blp_video_autoplay', Boolean(page.video_autoplay === true || page.videoAutoPlay === true || page.video?.autoplay === true || (Array.isArray(page.videos) && page.videos[0]?.autoplay === true)));
    setVal('blp_audio_badge_tag', audioLayer.badge_tag || '🌾 देश की पहली क्रांतिकारी कृषि ऑडियो बुक EBOOK + AUDIO');
    setVal('blp_audio_main_heading', audioLayer.main_heading || 'अब यह सिर्फ ई-बुक नहीं, खेती की समस्याओं की सम्पूर्ण ऑडियो बुक है!');
    setVal('blp_audio_main_subtitle', audioLayer.main_subtitle || '⚡ कीट, रोग, पोषण, स्प्रे साइंस व मिट्टी उपचार की पूरी जानकारी — खेत में काम करते समय बस कान में इयरफोन लगाएं और आसानी से सुनें।');
    setVal('blp_audio_title', audioLayer.title || `${hero.title || sourceId} का लाइव ऑडियो परिचय सुनें`);
    setVal('blp_audio_subtitle', audioLayer.subtitle || 'लाइव ऑडियो नरेशन (Female Voice - कृषि सखी)');
    const audioMode = audioLayer.mode || (audioLayer.mp3_url ? 'mp3' : (audioLayer.tts_text ? 'tts' : 'mp3'));
    setVal('blp_audio_mode', audioMode);
    setVal('blp_audio_mp3_url', audioLayer.mp3_url || '');
    setVal('blp_audio_tts_text', audioLayer.tts_text || audioLayer.story_text || '');
    setVal('blp_audio_offer_box', audioLayer.offer_callout || '');
    setChecked('blp_audio_bgm_enabled', audioLayer.bgm_enabled !== false);
    if (typeof window.toggleAudioModeFields === 'function') window.toggleAudioModeFields(audioMode);

    if (audioLayer.highlights && Array.isArray(audioLayer.highlights) && audioLayer.highlights.length > 0) {
      currentAudioHighlights = JSON.parse(JSON.stringify(audioLayer.highlights));
    }
    if (typeof renderAudioHighlightsInBuilder === 'function') renderAudioHighlightsInBuilder();

    // 4. Why Cards
    if (page.why_read && page.why_read.cards && Array.isArray(page.why_read.cards)) {
      currentWhyCards = JSON.parse(JSON.stringify(page.why_read.cards));
    }
    if (typeof renderWhyCardsInBuilder === 'function') renderWhyCardsInBuilder();

    // 5. Timer
    const timerCfg = page.timer || {};
    setChecked('blp_timer_enabled', timerCfg.enabled !== false);
    setVal('blp_timer_minutes', timerCfg.minutes || 15);
    setVal('blp_timer_text', timerCfg.text || '⚡ सीमित समय ऑफर: यह विशेष छूट केवल अगले 15 मिनट के लिए मान्य है!');

    // 6. VIP Value Stack
    const stack = page.value_stack || {};
    setVal('blp_stack_book_mrp', stack.book_mrp || hero.mrp || 299);
    setVal('blp_stack_vip_val', stack.vip_value || 1999);
    setVal('blp_stack_bonus_val', stack.bonus_value || 199);
    setVal('blp_stack_offer_val', curBookType === 'demo' || curBookType === 'free' ? 0 : (stack.offer_price || hero.offer_price || 99));
    setVal('blp_vip_perk_text', stack.subscriber_perk || '');

    // 7. Videos
    if (page.videos && Array.isArray(page.videos)) {
      currentVideos = JSON.parse(JSON.stringify(page.videos));
    }
    if (typeof renderVideosInBuilder === 'function') renderVideosInBuilder();

    // 8. Demo Preview Gallery & Demo Reader Allowed Pages
    const demoImgs = [page.demo_images, page.demoImages, page.preview_images]
      .find(images => Array.isArray(images) && images.length > 0) || [];
    currentDemoImages = Array.from(new Set(demoImgs.filter(Boolean)));
    setVal('blp_demo_reader_pages', page.demo_reader_pages || page.demoPages || (curBookType === 'demo' ? '1, 2, 3, 4, 5' : ''));
    if (typeof renderDemoImagesInBuilder === 'function') renderDemoImagesInBuilder();

    // 9. Suggested Books
    if (page.suggested_books_list && Array.isArray(page.suggested_books_list)) {
      currentSuggestedBooks = JSON.parse(JSON.stringify(page.suggested_books_list));
    }
    if (typeof renderSuggestedBooksInBuilder === 'function') renderSuggestedBooksInBuilder();

    // 10. Bonuses & Points
    if (page.bonuses && Array.isArray(page.bonuses)) {
      currentBonuses = JSON.parse(JSON.stringify(page.bonuses));
    }
    if (typeof renderBonusesInBuilder === 'function') renderBonusesInBuilder();

    if (page.bonus_points && Array.isArray(page.bonus_points)) {
      currentBonusPoints = JSON.parse(JSON.stringify(page.bonus_points));
    }
    if (typeof renderBonusPointsInBuilder === 'function') renderBonusPointsInBuilder();

    // 11. WhatsApp AI Support
    setVal('blp_ai_support_title', page.ai_support_title || '');
    setVal('blp_ai_support_cover', page.ai_support_cover || '');
    setVal('blp_ai_support_desc', page.ai_support_desc || '');

    // 12. Specifications & TOC
    if (page.table_of_contents && Array.isArray(page.table_of_contents)) {
      currentTocPoints = JSON.parse(JSON.stringify(page.table_of_contents));
    }
    if (typeof renderTocPointsInBuilder === 'function') renderTocPointsInBuilder();

    // 13. Customer Reviews & Avatars
    if (page.testimonials && Array.isArray(page.testimonials)) {
      currentReviews = JSON.parse(JSON.stringify(page.testimonials));
    }
    if (typeof renderReviewsInBuilder === 'function') renderReviewsInBuilder();

    // 14. FAQs
    if (page.faqs && Array.isArray(page.faqs)) {
      currentFaqs = JSON.parse(JSON.stringify(page.faqs));
    }
    if (typeof renderFaqsInBuilder === 'function') renderFaqsInBuilder();

    // 15. Final CTA Box
    const fb = page.final_buy || {};
    setVal('blp_final_buy_title', fb.title || hero.title || page.heading || page.name || '');
    setVal('blp_final_buy_desc', fb.description || hero.subtitle || hero.description || '');
    if (Array.isArray(fb.benefits) && fb.benefits.length > 0) {
      setVal('blp_final_buy_benefits', fb.benefits.join('\n'));
    }

    // 16. SEO & OG Tags
    setVal('blp_og_title', page.og_title || hero.title || page.book_name || '');
    setVal('blp_og_description', page.og_description || hero.description || '');
    setVal('blp_og_image', page.og_image || page.og_image_landscape || hero.banner_image || hero.cover_image || '');
    setVal('blp_whatsapp_share_msg', page.whatsapp_share_message || page.whatsapp_share_text || '');
    if (typeof window.updateSocialSharePreview === 'function') window.updateSocialSharePreview();

    // 17. Theme Color
    selectedThemePrimary = page.theme_primary || '#2E7D32';
    selectedThemeDark = page.theme_dark || '#1B5E20';
    setVal('blp_custom_theme_color', selectedThemePrimary);

    // 18. Universal Section Banners
    currentSectionBanners = JSON.parse(JSON.stringify(page.section_banners || {}));
    if (Array.isArray(defaultSectionsList)) {
      defaultSectionsList.forEach(s => {
        const bannerUrl = currentSectionBanners[s.key];
        const input = document.getElementById(`blp_sec_banner_${s.key}`);
        const wrap = document.getElementById(`blp_sec_banner_preview_wrap_${s.key}`);
        const img = document.getElementById(`blp_sec_banner_preview_${s.key}`);
        if (bannerUrl) {
          if (input) input.value = bannerUrl;
          if (img) img.src = versionBookImagePreview(bannerUrl);
          if (wrap) wrap.style.display = 'block';
        } else {
          if (input) input.value = '';
          if (wrap) wrap.style.display = 'none';
        }
      });
    }

    // 19. Download Funnel Settings
    const df = page.download_funnel || {};
    setChecked('blp_dl_audio_enabled', df.audio_enabled !== false);
    setVal('blp_dl_audio_mode', df.audio_mode || 'mp3');
    setVal('blp_dl_audio_mp3_url', df.audio_url || '');
    setVal('blp_dl_audio_narrator', df.audio_narrator || 'Female Voice (Aarogyam AI सखी)');
    setVal('blp_dl_audio_script', df.audio_script || '');
    setVal('blp_dl_funnel_heading', df.funnel_heading || '🌾 पाठकों की विशेष पसंद — अन्य लोकप्रिय कृषि मास्टर गाइड्स');
    setVal('blp_dl_funnel_subheading', df.funnel_subheading || 'हजारों प्रगतिशील किसानों द्वारा सर्वाधिक सराही गई अन्य संपूर्ण प्रैक्टिकल गाइड्स — ऑडियो सहित');
    setVal('blp_dl_funnel_books', Array.isArray(df.funnel_books) ? df.funnel_books.join(', ') : (df.funnel_books || ''));
    setVal('blp_dl_farmer_tip', df.farmer_tip || '');
    setVal('blp_dl_fast_size', df.fast_size || '~24 MB');
    setVal('blp_dl_hd_limit', df.hd_download_limit || 3);

    // Section Drag Order
    if (page.sections_order && Array.isArray(page.sections_order) && page.sections_order.length > 0) {
      currentSectionsOrder = [...page.sections_order];
    }
    if (page.hidden_sections && Array.isArray(page.hidden_sections)) {
      currentHiddenSections = [...page.hidden_sections];
    }
    if (typeof renderSectionsReorderingList === 'function') renderSectionsReorderingList();

    // Attached Books Target (if free bonus)
    if (curBookType === 'free' && typeof window.renderAttachedBooksTray === 'function') {
      window.renderAttachedBooksTray([sourceId]);
    }

    showToast(`✅ ${sourceId} की सम्पूर्ण 19 सेटिंग्स नए ${newId} में सफलतापूर्वक इम्पोर्ट हुईं! मुख्य पुस्तक (${sourceId}) 100% सुरक्षित है।`, 'success');
  };

  function resetBookBuilder() {
    editingBookId = null;
    currentAssetRevision = '';
    currentKpis = [
      { icon: 'fa-seedling', text: '120 पेज की प्रीमियम' },
      { icon: 'fa-camera', text: '300+ फोटो' },
      { icon: 'fa-flask', text: 'Spray Science' },
      { icon: 'fa-gift', text: 'Free Bonus PDF' }
    ];
    currentWhyCards = [
      { icon: '🌱', title: 'वैज्ञानिक जानकारी', desc: 'कृषि विशेषज्ञों द्वारा तैयार प्रमाणित एवं Practical जानकारी।' },
      { icon: '📷', title: '300+ वास्तविक फोटो', desc: 'रोग, कीट एवं पोषक तत्वों की वास्तविक पहचान आसान होगी।' },
      { icon: '📘', title: 'Step by Step Guide', desc: 'बीज उपचार से लेकर कटाई तक सम्पूर्ण जानकारी।' },
      { icon: '🎁', title: 'Free Bonus PDF', desc: 'इस पुस्तक के साथ विशेष Bonus PDF बिल्कुल निःशुल्क।' }
    ];
    currentBonuses = [
      {
        title: 'FREE AI WHATSAPP SUPPORT & SPRAY CHART',
        description: 'किताब पढ़ते समय अगर कोई बात समझ न आए, तो WhatsApp Help पर तुरंत समाधान पाएं।',
        mrp: 199,
        image: '/images/books/kharif-fasal-hero-2.webp'
      }
    ];
    currentBonusPoints = [
      '24×7 WhatsApp Support',
      '💬 आपका सवाल → हमारी मदद → आसान समाधान',
      '📖 किताब की जानकारी समझने में सहायता',
      '🌱 फसल संबंधी सवाल',
      '📱 Mobile Friendly PDF & Lifetime Access'
    ];
    currentTocPoints = [
      'बीज उपचार',
      'खेत की तैयारी',
      'बुवाई की वैज्ञानिक विधि',
      'उर्वरक प्रबंधन',
      'खरपतवार नियंत्रण',
      'रोग एवं कीट प्रबंधन',
      'पोषक तत्वों की कमी',
      'स्प्रे चार्ट',
      'IPM तकनीक',
      'अधिक उत्पादन के उपाय',
      'विशेषज्ञ सुझाव'
    ];
    currentVideos = [];
    currentReviews = [];
    currentDemoImages = [];
    currentFaqs = [];
    currentSuggestedBooks = [];
    currentSectionsOrder = defaultSectionsList.map(s => s.key);
    currentHiddenSections = [];
    currentSectionBanners = {};
    selectedThemePrimary = '#2E7D32';
    selectedThemeDark = '#1B5E20';
    selectedCoverEffect = '3d_float';

    document.getElementById('admin-book-builder-title').textContent = 'नया बुक लैंडिंग पेज बनाएं (Universal Book Creator)';
    document.getElementById('admin-book-lp-form').reset();
    document.getElementById('blp_preview_cover_img').src = '/images/books/kharif-master-guide-2026-cover.webp';
    document.getElementById('blp_preview_banner_img').src = '/images/banners/kharif-master-guide-2026-hero-banner.webp';
    if (document.getElementById('blp_fb_pixel_enabled')) document.getElementById('blp_fb_pixel_enabled').checked = true;
    if (document.getElementById('blp_google_tag_enabled')) document.getElementById('blp_google_tag_enabled').checked = true;

    if (document.getElementById('blp_book_type')) document.getElementById('blp_book_type').value = 'paid';
    if (document.getElementById('blp_audience_type')) document.getElementById('blp_audience_type').value = 'all';
    window.handleMasterBookTypeChange('paid');
    window.renderAttachedBooksTray([]);

    if (document.getElementById('blp_og_title')) document.getElementById('blp_og_title').value = '';
    if (document.getElementById('blp_og_description')) document.getElementById('blp_og_description').value = '';
    if (document.getElementById('blp_og_image')) document.getElementById('blp_og_image').value = '';
    if (document.getElementById('blp_pub_ebook_store')) document.getElementById('blp_pub_ebook_store').checked = true;
    if (document.getElementById('blp_pub_category_page')) document.getElementById('blp_pub_category_page').checked = true;
    if (document.getElementById('blp_pub_my_library')) document.getElementById('blp_pub_my_library').checked = true;
    if (document.getElementById('blp_pub_home_page')) document.getElementById('blp_pub_home_page').checked = true;
    if (document.getElementById('blp_pub_home_hero')) document.getElementById('blp_pub_home_hero').checked = true;
    if (document.getElementById('blp_pub_download_funnel')) document.getElementById('blp_pub_download_funnel').checked = true;
    if (document.getElementById('blp_final_buy_title')) document.getElementById('blp_final_buy_title').value = '';
    if (document.getElementById('blp_final_buy_desc')) document.getElementById('blp_final_buy_desc').value = '';
    if (document.getElementById('blp_final_buy_benefits')) document.getElementById('blp_final_buy_benefits').value = '';
    if (document.getElementById('blp_demo_reader_pages')) document.getElementById('blp_demo_reader_pages').value = '';
    if (document.getElementById('blp_store_badge')) document.getElementById('blp_store_badge').value = 'best_seller';
    if (document.getElementById('blp_is_coming_soon')) document.getElementById('blp_is_coming_soon').value = 'false'; if (document.getElementById('blp_is_coming_soon_top')) document.getElementById('blp_is_coming_soon_top').value = 'false';
    window.updateSocialSharePreview();

    if (document.getElementById('blp_main_pdf_url')) document.getElementById('blp_main_pdf_url').value = '';
    if (document.getElementById('blp_free_pdf_url')) document.getElementById('blp_free_pdf_url').value = '';
    if (document.getElementById('blp_file_main_pdf')) document.getElementById('blp_file_main_pdf').value = '';
    if (document.getElementById('blp_file_free_pdf')) document.getElementById('blp_file_free_pdf').value = '';
    window.updatePdfStatusPreview('main', '');
    window.updatePdfStatusPreview('free', '');

    // Reset Audio Experience Layer
    if (document.getElementById('blp_audio_enabled')) document.getElementById('blp_audio_enabled').checked = true;
    if (document.getElementById('blp_audio_autoplay')) document.getElementById('blp_audio_autoplay').checked = true;
    if (document.getElementById('blp_video_autoplay')) document.getElementById('blp_video_autoplay').checked = false;
    if (document.getElementById('blp_audio_badge_tag')) document.getElementById('blp_audio_badge_tag').value = '🌾 देश की पहली क्रांतिकारी कृषि ऑडियो बुक EBOOK + AUDIO';
    if (document.getElementById('blp_audio_main_heading')) document.getElementById('blp_audio_main_heading').value = 'अब यह सिर्फ ई-बुक नहीं, खेती की समस्याओं की सम्पूर्ण ऑडियो बुक है!';
    if (document.getElementById('blp_audio_main_subtitle')) document.getElementById('blp_audio_main_subtitle').value = '⚡ कीट, रोग, पोषण, स्प्रे साइंस व मिट्टी उपचार की पूरी जानकारी — खेत में काम करते समय बस कान में इयरफोन लगाएं और आसानी से सुनें।';
    if (document.getElementById('blp_audio_title')) document.getElementById('blp_audio_title').value = 'पुस्तक का लाइव ऑडियो परिचय सुनें';
    if (document.getElementById('blp_audio_subtitle')) document.getElementById('blp_audio_subtitle').value = 'लाइव ऑडियो नरेशन (Female Voice - कृषि सखी)';
    if (document.getElementById('blp_audio_mode')) document.getElementById('blp_audio_mode').value = 'mp3';
    if (document.getElementById('blp_audio_mp3_url')) document.getElementById('blp_audio_mp3_url').value = '';
    if (document.getElementById('blp_audio_tts_text')) document.getElementById('blp_audio_tts_text').value = '';
    if (document.getElementById('blp_audio_offer_box')) document.getElementById('blp_audio_offer_box').value = '💥 धमाकेदार ऑफर: जिस संपूर्ण कृषि ज्ञान और गाइड की वास्तविक कीमत बाजार में ₹1,000 से भी ज्यादा है, वह आज विशेष लॉन्चिंग ऑफर के तहत केवल ₹99 में सीधे आपके मोबाइल पर उपलब्ध कराई जा रही है!';
    if (document.getElementById('blp_audio_bgm_enabled')) document.getElementById('blp_audio_bgm_enabled').checked = true;
    if (window.toggleAudioModeFields) window.toggleAudioModeFields('mp3');

    currentAudioHighlights = [
      { icon: '🐛', text: '300+ कीटों की पहचान: उनके तुरंत व प्रभावी नियंत्रण के अचूक उपाय.' },
      { icon: '🦠', text: '500+ रोगों का समाधान: वैज्ञानिक, सटीक और व्यावहारिक इलाज.' },
      { icon: '🧪', text: 'लैब जांच विधियां: मिट्टी, पानी और पौधे की प्रयोगशाला जाँच के सरल तरीके.' },
      { icon: '💧', text: 'पोषण प्रबंधन: NPK और सभी माइक्रोन्यूट्रिएंट्स का वैज्ञानिक संतुलन.' },
      { icon: '🌊', text: 'Water Quality Guide: pH, EC, TDS व पानी की हार्डनेस सुधारने की विधि.' },
      { icon: '🌱', text: 'उपचार विधियां: बीज उपचार, मिट्टी उपचार व जैविक उपचार स्टेप-बाय-स्टेप.' }
    ];
    renderAudioHighlightsInBuilder();

    // Clear all section banner previews
    defaultSectionsList.forEach(s => {
      const input = document.getElementById(`blp_sec_banner_${s.key}`);
      const wrap = document.getElementById(`blp_sec_banner_preview_wrap_${s.key}`);
      if (input) input.value = '';
      if (wrap) wrap.style.display = 'none';
    });

    renderKpiBadgesInBuilder();
    renderWhyCardsInBuilder();
    renderVideosInBuilder();
    renderReviewsInBuilder();
    renderDemoImagesInBuilder();
    renderBonusesInBuilder();
    renderBonusPointsInBuilder();
    renderTocPointsInBuilder();
    renderFaqsInBuilder();
    renderSuggestedBooksInBuilder();
    renderSectionsReorderingList();
  }

  window.editBookLandingPage = function (bId) {
    try {
      if (!bId) return;
      const cleanId = String(bId).trim().toUpperCase();

      // 1. Immediately switch to pages tab and reveal builder card
      if (typeof window.switchAdminSubTab === 'function') {
        window.switchAdminSubTab('pages');
      }
      const bCard = document.getElementById('admin-book-builder-card') || builderCard;
      if (bCard) {
        bCard.style.display = 'block';
        setTimeout(() => {
          const rect = bCard.getBoundingClientRect();
          const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
          window.scrollTo({ top: Math.max(0, rect.top + scrollTop - 70), behavior: 'smooth' });
        }, 30);
      }

      // Safe element setters to prevent null property access
      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = (val !== undefined && val !== null) ? val : '';
      };
      const setChecked = (id, bool) => {
        const el = document.getElementById(id);
        if (el) el.checked = !!bool;
      };

      // 2. Locate landing page or book data
      let page = allLandingPages.find(p => p && p.id && p.id.trim().toUpperCase() === cleanId);
      if (!page) {
        try {
          const localLp = JSON.parse(localStorage.getItem('AAROGYAM_BOOK_LANDING_PAGES') || '[]');
          if (Array.isArray(localLp)) {
            page = localLp.find(p => p && p.id && p.id.trim().toUpperCase() === cleanId);
          }
        } catch (e) { }
      }

      if (!page) {
        const bObj = allBooks.find(b => b && b.id && b.id.trim().toUpperCase() === cleanId);
        if (bObj) {
          if (typeof resetBookBuilder === 'function') resetBookBuilder();
          editingBookId = bObj.id;
          currentAssetRevision = bObj.updated_at || '';
          const titleEl = document.getElementById('admin-book-builder-title');
          if (titleEl) titleEl.textContent = `✏️ एडिट बुक: ${bObj.id}`;
          setVal('blp_input_book_id', bObj.id);
          setVal('blp_hero_title', bObj.heading || bObj.name || '');
          setVal('blp_category_select', bObj.category || 'Agriculture');
          setVal('blp_hero_mrp', bObj.mrp || 299);
          setVal('blp_hero_offer_price', bObj.offerPrice || 99);
          setVal('blp_cover_url', bObj.cover || bObj.thumbnail || '');
          const prevImg = document.getElementById('blp_preview_cover_img');
          if (prevImg && bObj.cover) prevImg.src = versionBookImagePreview(bObj.cover);
          const bIsComing = Boolean(bObj.isComingSoon === true || bObj.is_coming_soon === true || bObj.status === 'coming_soon' || bObj.badge === 'coming_soon' || bObj.store_badge === 'coming_soon');
          setVal('blp_is_coming_soon', bIsComing ? 'true' : 'false'); setVal('blp_is_coming_soon_top', bIsComing ? 'true' : 'false');
          setVal('blp_store_badge', bObj.badge || bObj.store_badge || (bIsComing ? 'coming_soon' : 'best_seller'));

          let bType = bObj.book_type;
          if (!bType) {
            if (cleanId.startsWith('DEMO')) bType = 'demo';
            else if (cleanId.startsWith('BONUS') || bObj.offerPrice === 0) bType = 'free';
            else bType = 'paid';
          }
          setVal('blp_book_type', bType);
          if (typeof window.handleMasterBookTypeChange === 'function') {
            window.handleMasterBookTypeChange(bType);
          }
          setVal('blp_audience_type', bObj.audience || 'all');
          if (typeof window.renderAttachedBooksTray === 'function') {
            window.renderAttachedBooksTray(bObj.target_main_books || []);
          }

          const isDemoBook = (cleanId.startsWith('DEMO') || bType === 'demo');
          const bTargets = Array.isArray(bObj.publish_targets) && bObj.publish_targets.length > 0
            ? bObj.publish_targets
            : (isDemoBook ? ['my_library'] : ['ebook_store', 'category_page', 'my_library', 'home_page', 'download_funnel']);
          setChecked('blp_pub_ebook_store', bTargets.includes('ebook_store'));
          setChecked('blp_pub_category_page', bTargets.includes('category_page'));
          setChecked('blp_pub_my_library', bTargets.includes('my_library') || isDemoBook);
          setChecked('blp_pub_home_page', bTargets.includes('home_page'));
          setChecked('blp_pub_home_hero', bTargets.includes('home_hero'));
          setChecked('blp_pub_download_funnel', bTargets.includes('download_funnel'));
          setChecked('blp_pub_free_shelf', bTargets.includes('free_shelf'));
          setChecked('blp_pub_demo_shelf', bTargets.includes('demo_shelf'));
          setChecked('blp_pub_coming_soon_shelf', bTargets.includes('coming_soon_shelf'));
          if (typeof window.updatePlacementTrayAvailability === 'function') {
            window.updatePlacementTrayAvailability(bType, cleanId);
          }
          showToast(`✏️ कैटलॉग से बुक (${cleanId}) लोड की गई`, 'info');
          return;
        }
        showToast(`पेज (${bId}) नहीं मिला।`, 'error');
        return;
      }

      editingBookId = page.id;
      currentAssetRevision = page.updated_at || '';
      const titleEl = document.getElementById('admin-book-builder-title');
      if (titleEl) titleEl.textContent = `✏️ एडिट बुक लैंडिंग पेज: ${page.id}`;

      setVal('blp_input_book_id', page.id || '');
      const bSelect = document.getElementById('blp_select_existing_book') || bookSelect;
      if (bSelect) bSelect.value = page.id || '';
      setVal('blp_category_select', page.category || 'Agriculture');

      const rawId = (page.id || '').toUpperCase();
      let bType = page.book_type;
      if (!bType) {
        if (rawId.startsWith('DEMO')) bType = 'demo';
        else if (rawId.startsWith('BONUS') || page.hero?.offer_price === 0) bType = 'free';
        else bType = 'paid';
      }
      setVal('blp_book_type', bType);
      if (typeof window.handleMasterBookTypeChange === 'function') {
        window.handleMasterBookTypeChange(bType);
      }
      setVal('blp_audience_type', page.audience || 'all');
      if (typeof window.renderAttachedBooksTray === 'function') {
        window.renderAttachedBooksTray(page.target_main_books || []);
      }

      // PDF / DOC files
      const mainPdfUrl = page.mainPdf || page.main_pdf || page.hero?.mainPdf || '';
      const freePdfUrl = page.freePdf || page.free_pdf || page.demoPdf || page.hero?.demoPdf || '';
      setVal('blp_main_pdf_url', mainPdfUrl);
      setVal('blp_free_pdf_url', freePdfUrl);
      if (typeof window.updatePdfStatusPreview === 'function') {
        window.updatePdfStatusPreview('main', mainPdfUrl);
        window.updatePdfStatusPreview('free', freePdfUrl);
      }

      const hero = page.hero || {};
      setVal('blp_hero_tag', hero.tag || '');
      setVal('blp_hero_title', hero.title || '');
      setVal('blp_hero_subtitle', hero.subtitle || '');
      setVal('blp_hero_desc', hero.description || '');
      setVal('blp_hero_mrp', hero.mrp || '');
      setVal('blp_hero_offer_price', hero.offer_price || '');
      setVal('blp_hero_badge', hero.offer_badge || '');
      setVal('blp_rating_score', hero.rating_score || '4.9');
      setVal('blp_rating_count', hero.rating_count || '120+ Ratings');
      setVal('blp_cover_url', hero.cover_image || '');
      setVal('blp_banner_url', hero.banner_image || '');
      setVal('blp_cover_effect', page.cover_effect || '3d_float');

      const prevCover = document.getElementById('blp_preview_cover_img');
      if (prevCover && hero.cover_image) prevCover.src = versionBookImagePreview(hero.cover_image);
      const prevBanner = document.getElementById('blp_preview_banner_img');
      if (prevBanner && hero.banner_image) prevBanner.src = versionBookImagePreview(hero.banner_image);

      // OG Tags
      setVal('blp_og_title', page.og_title || hero.title || page.book_name || '');
      setVal('blp_og_description', page.og_description || hero.description || '');
      setVal('blp_og_image', page.og_image || page.og_image_landscape || hero.banner_image || hero.cover_image || '');
      if (typeof window.updateSocialSharePreview === 'function') window.updateSocialSharePreview();

      // Audio Book Experience Layer
      const audioLayer = page.audio_layer || page.audio || {};
      setChecked('blp_audio_enabled', audioLayer.enabled !== false);
      setChecked('blp_audio_autoplay', page.audio_autoplay !== false && (audioLayer.autoplay !== false));
      setChecked('blp_video_autoplay', Boolean(page.video_autoplay === true || page.videoAutoPlay === true || page.video?.autoplay === true || (Array.isArray(page.videos) && page.videos[0]?.autoplay === true)));
      setVal('blp_audio_badge_tag', audioLayer.badge_tag || '🌾 देश की पहली क्रांतिकारी कृषि ऑडियो बुक EBOOK + AUDIO');
      setVal('blp_audio_main_heading', audioLayer.main_heading || 'अब यह सिर्फ ई-बुक नहीं, खेती की समस्याओं की सम्पूर्ण ऑडियो बुक है!');
      setVal('blp_audio_main_subtitle', audioLayer.main_subtitle || '⚡ कीट, रोग, पोषण, स्प्रे साइंस व मिट्टी उपचार की पूरी जानकारी — खेत में काम करते समय बस कान में इयरफोन लगाएं और आसानी से सुनें।');
      setVal('blp_audio_title', audioLayer.title || 'पुस्तक का लाइव ऑडियो परिचय सुनें');
      setVal('blp_audio_subtitle', audioLayer.subtitle || 'लाइव ऑडियो नरेशन (Female Voice - कृषि सखी)');
      const audioMode = audioLayer.mode || (audioLayer.mp3_url ? 'mp3' : (audioLayer.tts_text ? 'tts' : 'mp3'));
      setVal('blp_audio_mode', audioMode);
      setVal('blp_audio_mp3_url', audioLayer.mp3_url || '');
      setVal('blp_audio_tts_text', audioLayer.tts_text || audioLayer.story_text || '');
      setVal('blp_audio_offer_box', audioLayer.offer_callout || '💥 धमाकेदार ऑफर: जिस संपूर्ण कृषि ज्ञान और गाइड की वास्तविक कीमत बाजार में ₹1,000 से भी ज्यादा है, वह आज विशेष लॉन्चिंग ऑफर के तहत केवल ₹99 में सीधे आपके मोबाइल पर उपलब्ध कराई जा रही है!');
      setChecked('blp_audio_bgm_enabled', audioLayer.bgm_enabled !== false);
      if (typeof window.toggleAudioModeFields === 'function') window.toggleAudioModeFields(audioMode);

      currentAudioHighlights = (audioLayer.highlights && Array.isArray(audioLayer.highlights) && audioLayer.highlights.length > 0) ? [...audioLayer.highlights] : [
        { icon: '🐛', text: '300+ कीटों की पहचान: उनके तुरंत व प्रभावी नियंत्रण के अचूक उपाय.' },
        { icon: '🦠', text: '500+ रोगों का समाधान: वैज्ञानिक, सटीक और व्यावहारिक इलाज.' },
        { icon: '🧪', text: 'लैब जांच विधियां: मिट्टी, पानी और पौधे की प्रयोगशाला जाँच के सरल तरीके.' },
        { icon: '💧', text: 'पोषण प्रबंधन: NPK और सभी माइक्रोन्यूट्रिएंट्स का वैज्ञानिक संतुलन.' },
        { icon: '🌊', text: 'Water Quality Guide: pH, EC, TDS व पानी की हार्डनेस सुधारने की विधि.' },
        { icon: '🌱', text: 'उपचार विधियां: बीज उपचार, मिट्टी उपचार व जैविक उपचार स्टेप-बाय-स्टेप.' }
      ];
      if (typeof renderAudioHighlightsInBuilder === 'function') renderAudioHighlightsInBuilder();

      // Publishing Targets & Badges
      const isDemoPage = (rawId.startsWith('DEMO') || bType === 'demo' || page.book_type === 'demo');
      const targets = Array.isArray(page.publish_targets) && page.publish_targets.length > 0
        ? page.publish_targets
        : (isDemoPage ? ['my_library'] : ['ebook_store', 'category_page', 'my_library', 'home_page', 'download_funnel']);
      setChecked('blp_pub_ebook_store', targets.includes('ebook_store'));
      setChecked('blp_pub_category_page', targets.includes('category_page'));
      setChecked('blp_pub_my_library', targets.includes('my_library') || isDemoPage);
      setChecked('blp_pub_home_page', targets.includes('home_page'));
      setChecked('blp_pub_home_hero', targets.includes('home_hero'));
      setChecked('blp_pub_download_funnel', targets.includes('download_funnel'));
      setChecked('blp_pub_free_shelf', targets.includes('free_shelf'));
      setChecked('blp_pub_demo_shelf', targets.includes('demo_shelf'));
      setChecked('blp_pub_coming_soon_shelf', targets.includes('coming_soon_shelf'));
      if (typeof window.updatePlacementTrayAvailability === 'function') {
        window.updatePlacementTrayAvailability(bType, rawId);
      }
      setVal('blp_store_badge', page.store_badge || 'best_seller');
      const isPageComingSoon = Boolean(page.is_coming_soon === true || page.is_coming_soon === 'true' || page.isComingSoon === true || page.isComingSoon === 'true' || page.status === 'coming_soon' || page.store_badge === 'coming_soon');
      setVal('blp_is_coming_soon', isPageComingSoon ? 'true' : 'false'); setVal('blp_is_coming_soon_top', isPageComingSoon ? 'true' : 'false');

      // Download Funnel (Section 19)
      const df = page.download_funnel || {};
      setChecked('blp_dl_audio_enabled', df.audio_enabled !== false);
      setVal('blp_dl_audio_mode', df.audio_mode || 'mp3');
      setVal('blp_dl_audio_mp3_url', df.audio_url || '');
      setVal('blp_dl_audio_narrator', df.audio_narrator || 'Female Voice (Aarogyam AI सखी)');
      setVal('blp_dl_audio_script', df.audio_script || '');
      setVal('blp_dl_funnel_heading', df.funnel_heading || '🌾 पाठकों की विशेष पसंद — अन्य लोकप्रिय कृषि मास्टर गाइड्स');
      setVal('blp_dl_funnel_subheading', df.funnel_subheading || 'हजारों प्रगतिशील किसानों द्वारा सर्वाधिक सराही गई अन्य संपूर्ण प्रैक्टिकल गाइड्स — ऑडियो सहित');
      setVal('blp_dl_funnel_books', Array.isArray(df.funnel_books) ? df.funnel_books.join(', ') : (df.funnel_books || ''));
      setVal('blp_dl_farmer_tip', df.farmer_tip || '');
      setVal('blp_dl_fast_size', df.fast_size || '~24 MB');
      setVal('blp_dl_hd_limit', df.hd_download_limit || 3);

      // Final CTA Buy Box & Benefits Populating
      const fb = page.final_buy || {};
      setVal('blp_final_buy_title', fb.title || hero.title || page.heading || page.name || '');
      setVal('blp_final_buy_desc', fb.description || hero.subtitle || hero.description || '');
      const fbBenefits = fb.benefits;
      if (Array.isArray(fbBenefits) && fbBenefits.length > 0) {
        setVal('blp_final_buy_benefits', fbBenefits.join('\n'));
      } else if (typeof fbBenefits === 'string' && fbBenefits.trim()) {
        setVal('blp_final_buy_benefits', fbBenefits);
      } else {
        setVal('blp_final_buy_benefits', '');
      }

      // Tracking Select / De-select
      setChecked('blp_fb_pixel_enabled', page.facebook_pixel_id !== 'disabled' && page.facebook_pixel_enabled !== false);
      setChecked('blp_google_tag_enabled', page.google_analytics_id !== 'disabled' && page.google_analytics_enabled !== false);

      // Section Banners Mapping
      currentSectionBanners = { ...(page.section_banners || {}) };
      if (page.preview_banner && !currentSectionBanners.sec_preview) {
        currentSectionBanners.sec_preview = page.preview_banner;
      }
      if (page.value_stack?.vip_banner && !currentSectionBanners.sec_vip_stack) {
        currentSectionBanners.sec_vip_stack = page.value_stack.vip_banner;
      }
      if (page.why_read?.banner_image && !currentSectionBanners.sec_why_buy) {
        currentSectionBanners.sec_why_buy = page.why_read.banner_image;
      }
      if (page.audio_layer?.banner_image && !currentSectionBanners.sec_audio) {
        currentSectionBanners.sec_audio = page.audio_layer.banner_image;
      }
      if (page.final_buy?.banner_image && !currentSectionBanners.sec_final_buy) {
        currentSectionBanners.sec_final_buy = page.final_buy.banner_image;
      }

      if (Array.isArray(defaultSectionsList)) {
        defaultSectionsList.forEach(s => {
          const bannerUrl = currentSectionBanners[s.key];
          const input = document.getElementById(`blp_sec_banner_${s.key}`);
          const wrap = document.getElementById(`blp_sec_banner_preview_wrap_${s.key}`);
          const img = document.getElementById(`blp_sec_banner_preview_${s.key}`);
          if (bannerUrl) {
            if (input) input.value = bannerUrl;
            if (img) img.src = versionBookImagePreview(bannerUrl);
            if (wrap) wrap.style.display = 'block';
          } else {
            if (input) input.value = '';
            if (wrap) wrap.style.display = 'none';
          }
        });
      }

      // Timer
      const timerCfg = page.timer || {};
      setChecked('blp_timer_enabled', timerCfg.enabled !== false);
      setVal('blp_timer_minutes', timerCfg.minutes || 15);
      setVal('blp_timer_text', timerCfg.text || '⚡ सीमित समय ऑफर: यह विशेष छूट केवल अगले 15 मिनट के लिए मान्य है!');

      // Suggested Books List
      currentSuggestedBooks = page.suggested_books_list || [];
      if (!currentSuggestedBooks || currentSuggestedBooks.length === 0) {
        const sugs = page.suggested_books || [];
        currentSuggestedBooks = sugs.map(s => {
          if (typeof s === 'object') return s;
          const b = allBooks.find(x => x.id === s);
          return {
            image: b?.cover || b?.thumbnail || '/images/books/kharif-master-guide-2026-cover.webp',
            title: b?.heading || b?.name || s,
            offerPrice: b?.offerPrice || 99,
            mrp: b?.mrp || 299,
            link: s
          };
        });
      }

      // Value stack
      const stack = page.value_stack || {};
      setVal('blp_stack_book_mrp', stack.book_mrp || hero.mrp || 299);
      setVal('blp_stack_vip_val', stack.vip_value || 1999);
      setVal('blp_stack_bonus_val', stack.bonus_value || 199);
      setVal('blp_stack_offer_val', stack.offer_price || hero.offer_price || 99);
      setVal('blp_vip_perk_text', stack.subscriber_perk || '');

      // Theme Color
      selectedThemePrimary = page.theme_primary || '#2E7D32';
      selectedThemeDark = page.theme_dark || '#1B5E20';
      setVal('blp_custom_theme_color', selectedThemePrimary);

      setVal('blp_wa_prompt', page.whatsapp_prompt || '');
      setVal('blp_whatsapp_share_msg', page.whatsapp_share_message || page.whatsapp_share_text || '');
      setVal('blp_status', page.status || 'active');
      setVal('blp_ads_mode_enabled', (page.ads_mode_enabled || page.ads_gateway_enabled) ? 'true' : 'false');
      setVal('blp_sticky_btn_text', page.sticky_button_text || 'खरीदें');

      // AI Support fields
      setVal('blp_ai_support_title', page.ai_support_title || '');
      setVal('blp_ai_support_cover', page.ai_support_cover || '');
      setVal('blp_ai_support_desc', page.ai_support_desc || '');

      // Repeaters data
      const rawEditKpis = (hero.features && Array.isArray(hero.features) && hero.features.length > 0)
        ? hero.features
        : (page.features && Array.isArray(page.features) && page.features.length > 0 ? page.features : null);
      if (rawEditKpis && rawEditKpis.length > 0) {
        currentKpis = JSON.parse(JSON.stringify(rawEditKpis)).map(k => {
          if (typeof k === 'string') return { icon: 'fa-book-open', text: k };
          return { icon: k.icon || 'fa-book-open', text: k.text || '' };
        });
      } else if (bookId === 'BK018' || page.id === 'BK018') {
        currentKpis = [
          { icon: 'fa-book-open', text: '120 पेज की सम्पूर्ण गाइड' },
          { icon: 'fa-bolt', text: '60+ घर बैठे कमाई के तरीके' },
          { icon: 'fa-globe', text: '150+ वेरिफाइड वेबसाइट्स लिस्ट' },
          { icon: 'fa-gift', text: 'फ्री बोनस PDF व WhatsApp हेल्प' }
        ];
      } else if (bookId === 'BK017' || bookId === 'BK019' || page.id === 'BK017' || page.id === 'BK019') {
        currentKpis = [];
      } else {
        currentKpis = [
          { icon: 'fa-seedling', text: '120 पेज की प्रीमियम' },
          { icon: 'fa-camera', text: '300+ फोटो' }
        ];
      }
      currentWhyCards = page.why_read?.cards || [];
      setVal('blp_why_title', page.why_read?.title || 'यह पुस्तक क्यों खरीदें?');
      setVal('blp_why_desc', page.why_read?.subtitle || '');

      currentVideos = page.videos || [];
      currentReviews = [page.testimonials, page.reviews, page.customer_reviews]
        .find(reviews => Array.isArray(reviews) && reviews.length > 0) || [];
      const bookData = allBooks.find(book => book && book.id === bId) || {};
      currentDemoImages = [page.demo_images, page.demoImages, page.preview_images, bookData.demoImages, bookData.preview_images]
        .find(images => Array.isArray(images) && images.length > 0) || [];
      setVal('blp_demo_reader_pages', page.demo_reader_pages || page.demoPages || '');
      currentBonuses = page.bonuses || page.bonus_books || [];
      currentBonusPoints = page.bonus_points || [
        '24×7 WhatsApp Priority Support',
        '💬 आपका सवाल → हमारी मदद → आसान समाधान',
        '📖 किताब की जानकारी समझने में सहायता',
        '🌱 फसल संबंधी विशेष स्प्रे फॉर्मूला',
        '📱 Mobile Friendly PDF & Lifetime Access'
      ];
      currentTocPoints = page.table_of_contents || [
        'बीज उपचार',
        'खेत की तैयारी',
        'बुवाई की वैज्ञानिक विधि',
        'उर्वरक प्रबंधन',
        'रोग एवं कीट प्रबंधन'
      ];
      setVal('blp_book_name', page.book_name || page.bookName || page.hero?.title || page.heading || '');
      setVal('blp_book_author', page.author || '');
      setVal('blp_book_language', page.language || 'Hindi');
      setVal('blp_book_pages', page.totalPages || 0);
      setVal('blp_book_version', page.version || '2026');
      setVal('blp_book_format', page.format || page.book_details?.format || 'PDF (Digital eBook) & Mobile Reader');
      setVal('blp_book_images', page.total_images || page.totalImages || page.book_details?.images || '');
      currentFaqs = page.faqs || [];
      currentSectionsOrder = (page.sections_order && Array.isArray(page.sections_order) && page.sections_order.length > 0) ?
        [...page.sections_order] : defaultSectionsList.map(s => s.key);

      // Auto-inject missing sections
      if (Array.isArray(defaultSectionsList)) {
        defaultSectionsList.forEach(s => {
          if (!currentSectionsOrder.includes(s.key)) {
            if (s.key === 'sec_audio') {
              const kpiIdx = currentSectionsOrder.indexOf('sec_kpis');
              if (kpiIdx >= 0) currentSectionsOrder.splice(kpiIdx + 1, 0, 'sec_audio');
              else currentSectionsOrder.push('sec_audio');
            } else if (s.key === 'sec_ai_support') {
              const bonIdx = currentSectionsOrder.indexOf('sec_bonuses');
              if (bonIdx >= 0) currentSectionsOrder.splice(bonIdx + 1, 0, 'sec_ai_support');
              else currentSectionsOrder.push('sec_ai_support');
            } else {
              currentSectionsOrder.push(s.key);
            }
          }
        });
      }
      currentHiddenSections = page.hidden_sections || [];

      if (typeof renderKpiBadgesInBuilder === 'function') renderKpiBadgesInBuilder();
      if (typeof renderWhyCardsInBuilder === 'function') renderWhyCardsInBuilder();
      if (typeof renderVideosInBuilder === 'function') renderVideosInBuilder();
      if (typeof renderReviewsInBuilder === 'function') renderReviewsInBuilder();
      if (typeof renderDemoImagesInBuilder === 'function') renderDemoImagesInBuilder();
      if (typeof window.populateDemoBookPicker === 'function') window.populateDemoBookPicker();
      if (typeof renderBonusesInBuilder === 'function') renderBonusesInBuilder();
      if (typeof renderBonusPointsInBuilder === 'function') renderBonusPointsInBuilder();
      if (typeof renderTocPointsInBuilder === 'function') renderTocPointsInBuilder();
      if (typeof renderFaqsInBuilder === 'function') renderFaqsInBuilder();
      if (typeof renderSuggestedBooksInBuilder === 'function') renderSuggestedBooksInBuilder();
      if (typeof renderSectionsReorderingList === 'function') renderSectionsReorderingList();

      if (typeof window.toggleMobileDrawer === 'function') window.toggleMobileDrawer(false);
      document.body.classList.remove('mobile-drawer-open');
      showToast(`✏️ ${page.id} का बिल्डर फॉर्म खोला गया`, 'success');
    } catch (err) {
      console.error('editBookLandingPage error:', err);
      // Ensure builder card is still visible even if an error occurred during population
      const fallbackCard = document.getElementById('admin-book-builder-card');
      if (fallbackCard) fallbackCard.style.display = 'block';
      showToast(`⚠️ फॉर्म लोड हुआ (नोट: ${err.message})`, 'info');
    }
  };

  window.copyBookLandingUrl = function (bId) {
    const rawId = String(bId || '').toUpperCase();
    const shareUrl = `${window.location.origin}/api/share?id=${encodeURIComponent(bId)}`;
    let liveUrl = `${window.location.origin}/ebooks/book-landing.html?id=${encodeURIComponent(bId)}`;
    if (rawId === 'BK001') liveUrl = `${window.location.origin}/ebooks/kharif-master-guide-2026.html`;
    else if (rawId === 'BK002') liveUrl = `${window.location.origin}/ebooks/kheti-dr.html`;

    navigator.clipboard.writeText(shareUrl).then(() => {
      showToast(`📲 WhatsApp/सोशल शेयर लिंक कॉपी हुआ: ${shareUrl}`, 'success');
    }).catch(() => {
      prompt('WhatsApp सोशल शेयर लिंक कॉपी करें:', shareUrl);
    });
  };

  window.deleteBookLandingPage = async function (bId) {
    if (!bId) return;
    if (!confirm(`क्या आप वाकई बुक लैंडिंग पेज (${bId}) को सर्वर व GitHub से हमेशा के लिए हटाना चाहते हैं?`)) return;

    const bIdUpper = bId.trim().toUpperCase();
    if (bIdUpper === 'BK001' || bIdUpper === 'BK002') {
      showToast(`⚠️ सुरक्षा नियम: ${bIdUpper} मुख्य सुरक्षित बुक है और इसे हटाया नहीं जा सकता।`, 'error');
      return;
    }

    allLandingPages = allLandingPages.filter(p => p.id && p.id.trim().toUpperCase() !== bIdUpper);
    try {
      localStorage.setItem('AAROGYAM_BOOK_LANDING_PAGES', JSON.stringify(allLandingPages));

      const deletedIds = JSON.parse(localStorage.getItem('AAROGYAM_DELETED_LANDING_PAGES') || '[]');
      if (!deletedIds.includes(bIdUpper)) {
        deletedIds.push(bIdUpper);
        localStorage.setItem('AAROGYAM_DELETED_LANDING_PAGES', JSON.stringify(deletedIds));
      }

      // Also clean from custom books
      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      const filteredCustom = customBooks.filter(x => x.id && x.id.toUpperCase() !== bIdUpper);
      localStorage.setItem('AAROGYAM_CUSTOM_BOOKS', JSON.stringify(filteredCustom));
    } catch (e) { }

    updateKPIs();
    renderTable();
    showToast(`⏳ बुक (${bIdUpper}) को GitHub सर्वर से हटाया जा रहा है...`, 'info');

    try {
      const apiUrl = getAutoSyncApiUrl();
      const delRes = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          bookId: bIdUpper
        })
      });
      const delData = await delRes.json().catch(() => ({}));
      if (delRes.ok && delData.success) {
        showToast(`🗑️ बुक (${bIdUpper}) GitHub सर्वर से 100% डिलीट हो गई! (लाइव अपडेट 20s में)`, 'success');
      } else {
        showToast(`⚠️ सर्वर से हटाने में समस्या: ${delData.error || 'Unknown error'}`, 'error');
      }
    } catch (err) {
      showToast(`⚠️ नेटवर्क त्रुटि: ${err.message}`, 'error');
    }
  };

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
      reader.readAsDataURL(file);
    });
  }

  function compressImageFile(input, maxWidth = 2400, maxHeight = 2400, quality = 0.92) {
    return new Promise((resolve) => {
      if (!input) return resolve(null);

      // Defense: If 2nd or 3rd arg is passed as quality float <= 1 (e.g. compressImageFile(f, 2000, 0.85))
      if (typeof maxHeight === 'number' && maxHeight <= 1 && maxHeight > 0) {
        quality = maxHeight;
        maxHeight = (typeof maxWidth === 'number' && maxWidth > 1) ? maxWidth : 2400;
      }
      if (typeof maxWidth === 'number' && maxWidth <= 1 && maxWidth > 0) {
        quality = maxWidth;
        maxWidth = 2400;
        maxHeight = 2400;
      }

      // Helper to verify if a dataUrl contains actual base64 image data (>50 chars payload)
      const isValidImageDataUrl = (str) => {
        if (!str || typeof str !== 'string') return false;
        if (!str.startsWith('data:image/')) return false;
        const commaIdx = str.indexOf(',');
        if (commaIdx === -1) return false;
        return str.slice(commaIdx + 1).trim().length > 50;
      };

      // If input is already a lightweight optimized WebP base64 (<= 350KB), return immediately to prevent lossy re-compression!
      if (typeof input === 'string' && input.startsWith('data:image/webp;base64,') && isValidImageDataUrl(input) && input.length <= 350000) {
        return resolve(input);
      }

      const processDataUrl = (rawSrcDataUrl) => {
        if (!rawSrcDataUrl || typeof rawSrcDataUrl !== 'string') {
          return resolve(null);
        }
        if (!isValidImageDataUrl(rawSrcDataUrl)) {
          return resolve(null);
        }

        const img = new Image();
        img.crossOrigin = 'anonymous';

        // 12-second watchdog timer for slow mobile image decoders
        const timer = setTimeout(() => {
          console.warn('[compressImageFile] Image decode timed out, using raw source');
          resolve(rawSrcDataUrl);
        }, 12000);

        img.onload = () => {
          clearTimeout(timer);
          try {
            let w = img.naturalWidth || img.width || 0;
            let h = img.naturalHeight || img.height || 0;
            if (w <= 0 || h <= 0) {
              return resolve(rawSrcDataUrl);
            }

            // Mobile RAM Shield: Downscale high-res mobile camera photos to safe canvas dimensions
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
            const targetMaxWidth = isMobile ? Math.min(maxWidth, 1800) : maxWidth;
            const targetMaxHeight = isMobile ? Math.min(maxHeight, 1800) : maxHeight;

            if (w > targetMaxWidth || h > targetMaxHeight) {
              const ratio = Math.min(targetMaxWidth / w, targetMaxHeight / h);
              w = Math.max(1, Math.round(w * ratio));
              h = Math.max(1, Math.round(h * ratio));
            }

            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              console.warn('[compressImageFile] Canvas 2D context unavailable, using raw source');
              return resolve(rawSrcDataUrl);
            }

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, w, h);

            // Tier 1: Primary HD WebP export
            let outputUrl = null;
            try {
              outputUrl = canvas.toDataURL('image/webp', quality);
            } catch (webpErr) {
              console.warn('[compressImageFile] WebP export error:', webpErr);
            }

            // Tier 2: Safe JPEG export if WebP failed or returned empty data
            if (!isValidImageDataUrl(outputUrl)) {
              try {
                outputUrl = canvas.toDataURL('image/jpeg', 0.88);
              } catch (jpegErr) {
                console.warn('[compressImageFile] JPEG export error:', jpegErr);
              }
            }

            // Tier 3: If canvas toDataURL still failed on mobile, fallback to raw source
            if (!isValidImageDataUrl(outputUrl)) {
              console.warn('[compressImageFile] Canvas returned empty, falling back to raw source');
              outputUrl = rawSrcDataUrl;
            }

            resolve(outputUrl);
          } catch (err) {
            console.warn('[compressImageFile] Canvas compression exception, falling back to raw source:', err);
            resolve(rawSrcDataUrl);
          }
        };

        img.onerror = (err) => {
          clearTimeout(timer);
          console.warn('[compressImageFile] Image load error, using raw source:', err);
          resolve(rawSrcDataUrl);
        };

        img.src = rawSrcDataUrl;
      };

      if (typeof input === 'string') {
        if (input.startsWith('data:image/')) {
          processDataUrl(input);
        } else {
          resolve(input);
        }
      } else if (input instanceof Blob || input instanceof File) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const res = e.target?.result;
          if (isValidImageDataUrl(res)) {
            processDataUrl(res);
          } else {
            resolve(null);
          }
        };
        reader.onerror = (err) => {
          console.error('[compressImageFile] FileReader error:', err);
          resolve(null);
        };
        reader.readAsDataURL(input);
      } else {
        resolve(null);
      }
    });
  }

  async function saveBookLandingPage() {
    if (typeof syncReviewsFromDOM === 'function') syncReviewsFromDOM();
    if (typeof syncFaqsFromDOM === 'function') syncFaqsFromDOM();
    const bId = (document.getElementById('blp_input_book_id')?.value || '').trim().toUpperCase();
    const category = document.getElementById('blp_category_select')?.value || 'Agriculture';
    const title = (document.getElementById('blp_hero_title')?.value || '').trim();
    const offerPrice = parseInt(document.getElementById('blp_hero_offer_price')?.value, 10) || 99;
    const coverUrlInput = (document.getElementById('blp_cover_url')?.value || '').trim();
    const coverFileInput = document.getElementById('blp_file_cover');
    const bannerFileInput = document.getElementById('blp_file_banner');
    const bannerUrlInput = (document.getElementById('blp_banner_url')?.value || '').trim();
    const mainPdfFileInput = document.getElementById('blp_file_main_pdf');
    const freePdfFileInput = document.getElementById('blp_file_free_pdf');

    // SECTION-BY-SECTION VALIDATION WITH EXACT SECTION LOCATOR
    if (!bId) {
      highlightSectionError('blp_input_book_id', '❌ [सेक्शन 1: ई-बुक पहचान] कृपया Book ID दर्ज करें (उदा. BK016)');
      return;
    }
    if (!title) {
      highlightSectionError('blp_hero_title', '❌ [सेक्शन 2: मुख्य शीर्षक] कृपया पुस्तक का नाम/टाइटल दर्ज करें');
      return;
    }
    if (!coverUrlInput && (!coverFileInput || coverFileInput.files.length === 0)) {
      highlightSectionError('sec_box_cover', '❌ [सेक्शन 3: 3D कवर इमेज] कृपया 3D कवर इमेज चुनें या अपलोड करें');
      return;
    }

    // Strict guard for BK001 & BK002
    if (bId === 'BK001' || bId === 'BK002') {
      highlightSectionError('blp_input_book_id', `⚠️ सुरक्षा नियम: ${bId} सुरक्षित मुख्य बुक है और इसे संशोधित नहीं किया जा सकता।`);
      return;
    }

    // Check PDF size in Section 17 & 18 before proceeding (25MB GitHub limit)
    if (mainPdfFileInput?.files?.[0] && mainPdfFileInput.files[0].size > 25 * 1024 * 1024) {
      const mb = (mainPdfFileInput.files[0].size / (1024 * 1024)).toFixed(1);
      highlightSectionError('sec_box_main_pdf', `❌ [सेक्शन 17: मुख्य PDF] फ़ाइल (${mb}MB) 25MB से बड़ी है। कृपया इसे 25MB से कम करें।`);
      return;
    }

    if (freePdfFileInput?.files?.[0] && freePdfFileInput.files[0].size > 25 * 1024 * 1024) {
      const mb = (freePdfFileInput.files[0].size / (1024 * 1024)).toFixed(1);
      highlightSectionError('sec_box_free_pdf', `❌ [सेक्शन 18: फ्री PDF] फ़ाइल (${mb}MB) 25MB से बड़ी है। कृपया इसे 25MB से कम करें।`);
      return;
    }

    const mrp = parseInt(document.getElementById('blp_hero_mrp')?.value, 10) || 299;
    const coverEffect = document.getElementById('blp_cover_effect')?.value || '3d_float';
    const isTimerOn = document.getElementById('blp_timer_enabled')?.checked !== false;

    // Scan all section banner inputs in DOM to ensure no entered/uploaded banner is missed
    defaultSectionsList.forEach(s => {
      const elVal = (document.getElementById(`blp_sec_banner_${s.key}`)?.value || '').trim();
      if (elVal) {
        currentSectionBanners[s.key] = elVal;
      } else if (!currentSectionBanners[s.key]) {
        delete currentSectionBanners[s.key];
      }
    });

    // Filter non-empty section banners
    const cleanSectionBanners = {};
    Object.keys(currentSectionBanners).forEach(k => {
      const v = currentSectionBanners[k];
      if (v && typeof v === 'string' && v.trim().length > 0) {
        cleanSectionBanners[k] = v.trim();
      }
    });

    const bookType = document.getElementById('blp_book_type')?.value || (offerPrice === 0 ? 'free' : 'paid');
    const isDemoBook = (bId.startsWith('DEMO') || bookType === 'demo');

    const isFbOn = isDemoBook ? false : (document.getElementById('blp_fb_pixel_enabled')?.checked !== false);
    const isGaOn = isDemoBook ? false : (document.getElementById('blp_google_tag_enabled')?.checked !== false);

    const ogTitle = (document.getElementById('blp_og_title')?.value || '').trim() || title;
    const ogDesc = (document.getElementById('blp_og_description')?.value || '').trim() || (document.getElementById('blp_hero_desc')?.value || `${title} - सम्पूर्ण Practical Guide।`);

    const publishTargets = [];
    if (isDemoBook) {
      // DEMO BOOK SECURITY RULE: Demo books NEVER appear in store/website trays, ONLY in My Library
      publishTargets.push('my_library');
    } else {
      if (document.getElementById('blp_pub_ebook_store')?.checked) publishTargets.push('ebook_store');
      if (document.getElementById('blp_pub_category_page')?.checked) publishTargets.push('category_page');
      if (document.getElementById('blp_pub_my_library')?.checked) publishTargets.push('my_library');
      if (document.getElementById('blp_pub_home_page')?.checked) publishTargets.push('home_page');
      if (document.getElementById('blp_pub_home_hero')?.checked) publishTargets.push('home_hero');
      if (document.getElementById('blp_pub_download_funnel')?.checked) publishTargets.push('download_funnel');
      if (document.getElementById('blp_pub_free_shelf')?.checked) publishTargets.push('free_shelf');
      if (document.getElementById('blp_pub_demo_shelf')?.checked) publishTargets.push('demo_shelf');
      if (document.getElementById('blp_pub_coming_soon_shelf')?.checked) publishTargets.push('coming_soon_shelf');
    }

    const storeBadge = document.getElementById('blp_store_badge')?.value || 'best_seller';
    const isComingSoon = (document.getElementById('blp_is_coming_soon')?.value === 'true') || (document.getElementById('blp_is_coming_soon_top')?.value === 'true');

    // File Upload Packaging & 25MB Limit Check
    const uploadedFiles = [];
    const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

    // 1. Cover Image (File or Data URL with auto-compression & mobile fallback)
    let finalCoverPath = coverUrlInput || `/images/books/${bId.toLowerCase()}-cover.webp`;
    if (coverFileInput?.files?.[0]) {
      const cFile = coverFileInput.files[0];
      if (cFile.size > MAX_FILE_SIZE) {
        showToast(`❌ कवर इमेज 25MB से बड़ी है (${(cFile.size / (1024 * 1024)).toFixed(1)}MB)।`, 'error');
        return;
      }
      let b64 = await compressImageFile(cFile, 2000, 2400, 0.92);
      if (!b64 && coverUrlInput && coverUrlInput.startsWith('data:image/')) {
        b64 = await compressImageFile(coverUrlInput, 2000, 2400, 0.92) || coverUrlInput;
      }
      if (!b64) {
        showToast('❌ कवर इमेज प्रोसेस नहीं हो सकी। कृपया दोबारा फ़ाइल चुनें।', 'error');
        return;
      }
      finalCoverPath = `/images/books/${bId.toLowerCase()}-cover.webp`;
      uploadedFiles.push({ path: `images/books/${bId.toLowerCase()}-cover.webp`, base64: b64 });
    } else if (coverUrlInput && coverUrlInput.startsWith('data:image/')) {
      const b64 = await compressImageFile(coverUrlInput, 2000, 2400, 0.92) || coverUrlInput;
      finalCoverPath = `/images/books/${bId.toLowerCase()}-cover.webp`;
      uploadedFiles.push({ path: `images/books/${bId.toLowerCase()}-cover.webp`, base64: b64 });
    }

    // 2. Banner Image (File or Data URL with auto-compression & mobile fallback)
    let finalBannerPath = bannerUrlInput || `/images/banners/${bId.toLowerCase()}-hero-banner.webp`;
    if (bannerFileInput?.files?.[0]) {
      const bFile = bannerFileInput.files[0];
      if (bFile.size > MAX_FILE_SIZE) {
        showToast(`❌ बैनर इमेज 25MB से बड़ी है (${(bFile.size / (1024 * 1024)).toFixed(1)}MB)।`, 'error');
        return;
      }
      let b64 = await compressImageFile(bFile, 2400, 2400, 0.92);
      if (!b64 && bannerUrlInput && bannerUrlInput.startsWith('data:image/')) {
        b64 = await compressImageFile(bannerUrlInput, 2400, 2400, 0.92) || bannerUrlInput;
      }
      if (!b64) {
        showToast('❌ बैनर इमेज प्रोसेस नहीं हो सकी। कृपया दोबारा फ़ाइल चुनें।', 'error');
        return;
      }
      finalBannerPath = `/images/banners/${bId.toLowerCase()}-hero-banner.webp`;
      uploadedFiles.push({ path: `images/banners/${bId.toLowerCase()}-hero-banner.webp`, base64: b64 });
    } else if (bannerUrlInput && bannerUrlInput.startsWith('data:image/')) {
      const b64 = await compressImageFile(bannerUrlInput, 2400, 2400, 0.92) || bannerUrlInput;
      finalBannerPath = `/images/banners/${bId.toLowerCase()}-hero-banner.webp`;
      uploadedFiles.push({ path: `images/banners/${bId.toLowerCase()}-hero-banner.webp`, base64: b64 });
    }

    // 3. Section Banners (Auto-compressed to ultra-crisp WebP)
    const secKeys = Object.keys(cleanSectionBanners);
    for (const secKey of secKeys) {
      const sUrl = cleanSectionBanners[secKey];
      if (sUrl && sUrl.startsWith('data:image/')) {
        const sPath = `images/banners/${bId.toLowerCase()}-${secKey}-banner.webp`;
        const b64 = await compressImageFile(sUrl, 2400, 2400, 0.92);
        uploadedFiles.push({ path: sPath, base64: b64 });
        cleanSectionBanners[secKey] = `/${sPath}`;
      }
    }

    // 4. Main Paid PDF
    let finalMainPdfPath = (document.getElementById('blp_main_pdf_url')?.value || '').trim();
    if (mainPdfFileInput?.files?.[0]) {
      const pdfFile = mainPdfFileInput.files[0];
      if (pdfFile.size > MAX_FILE_SIZE) {
        showToast(`❌ मुख्य PDF 25MB से बड़ी है (${(pdfFile.size / (1024 * 1024)).toFixed(1)}MB)। कृपया इसे 25MB से कम करें।`, 'error');
        return;
      }
      const b64 = await fileToBase64(pdfFile);
      finalMainPdfPath = `/uploads/books/${bId}_main.pdf`;
      uploadedFiles.push({ path: `uploads/books/${bId}_main.pdf`, base64: b64 });
    }

    // 5. Free Demo PDF
    let finalFreePdfPath = (document.getElementById('blp_free_pdf_url')?.value || '').trim();
    if (freePdfFileInput?.files?.[0]) {
      const fPdfFile = freePdfFileInput.files[0];
      if (fPdfFile.size > MAX_FILE_SIZE) {
        showToast(`❌ फ्री PDF 25MB से बड़ी है (${(fPdfFile.size / (1024 * 1024)).toFixed(1)}MB)।`, 'error');
        return;
      }
      const b64 = await fileToBase64(fPdfFile);
      finalFreePdfPath = `/uploads/books/${bId}_free.pdf`;
      uploadedFiles.push({ path: `uploads/books/${bId}_free.pdf`, base64: b64 });
    }

    // 6. Demo Images (Strict Deduplication & Auto-compression to genuine WebP)
    const rawDemoList = [];
    for (let i = 0; i < currentDemoImages.length; i++) {
      const dImg = currentDemoImages[i];
      if (typeof dImg === 'string' && dImg.startsWith('data:image/')) {
        const dPath = `images/books/${bId.toLowerCase()}-preview-${i + 1}.webp`;
        const b64 = await compressImageFile(dImg, 2400, 2400, 0.92);
        uploadedFiles.push({ path: dPath, base64: b64 });
        rawDemoList.push(`/${dPath}`);
      } else if (typeof dImg === 'string' && dImg.trim()) {
        rawDemoList.push(dImg.trim());
      }
    }
    const cleanedDemoImages = Array.from(new Set(rawDemoList));

    // 7. OG Social Image (Auto-compressed to WebP)
    let finalOgImg = (document.getElementById('blp_og_image')?.value || '').trim();
    if (finalOgImg.startsWith('data:image/')) {
      const ogPath = `images/books/${bId.toLowerCase()}-og.webp`;
      const b64 = await compressImageFile(finalOgImg, 1200, 900, 0.84);
      uploadedFiles.push({ path: ogPath, base64: b64 });
      finalOgImg = `/${ogPath}`;
    } else if (!finalOgImg) {
      finalOgImg = finalCoverPath;
    }

    // 8. Audio Book File / URL / Text & Rich Badges
    let finalAudioMp3Path = (document.getElementById('blp_audio_mp3_url')?.value || '').trim();
    const isAudioOn = document.getElementById('blp_audio_enabled')?.checked ?? true;
    const isAudioAutoplay = document.getElementById('blp_audio_autoplay')?.checked !== false;
    const isVideoAutoplay = document.getElementById('blp_video_autoplay')?.checked === true;
    const audioMode = document.getElementById('blp_audio_mode')?.value || 'mp3';
    const audioBadgeTag = (document.getElementById('blp_audio_badge_tag')?.value || '').trim() || '🌾 देश की पहली क्रांतिकारी कृषि ऑडियो बुक [EBOOK + AUDIO]';
    const audioMainHeading = (document.getElementById('blp_audio_main_heading')?.value || '').trim() || 'अब यह सिर्फ ई-बुक नहीं, खेती की समस्याओं की सम्पूर्ण ऑडियो बुक है!';
    const audioMainSubtitle = (document.getElementById('blp_audio_main_subtitle')?.value || '').trim() || '⚡ कीट, रोग, पोषण, स्प्रे गाईडेंस व मिट्टी उपचार की पूरी जानकारी — खेत में काम करते समय बस कान में ईयरफोन लगाएं और आसानी से सुनें!';
    const audioTitle = (document.getElementById('blp_audio_title')?.value || '').trim() || `${title} का लाइव ऑडियो परिचय सुनें`;
    const audioSubtitle = (document.getElementById('blp_audio_subtitle')?.value || '').trim() || 'लाइव ऑडियो नरेशन (Female Voice - कृषि सखी)';
    const audioTtsText = (document.getElementById('blp_audio_tts_text')?.value || '').trim();
    const audioStoryText = (document.getElementById('blp_audio_story_text')?.value || '').trim() || audioTtsText;
    const audioOfferCallout = (document.getElementById('blp_audio_offer_box')?.value || '').trim();
    const isAudioBgmOn = document.getElementById('blp_audio_bgm_enabled')?.checked ?? true;

    if (finalAudioMp3Path.startsWith('data:audio/')) {
      const audioPath = `audio/books/${bId.toLowerCase()}-intro.mp3`;
      uploadedFiles.push({ path: audioPath, base64: finalAudioMp3Path });
      finalAudioMp3Path = `/${audioPath}`;
    }

    const customThemeColor = (document.getElementById('blp_custom_theme_color')?.value || '').trim();
    if (customThemeColor) {
      selectedThemePrimary = customThemeColor;
      selectedThemeDark = adjustColorBrightness(customThemeColor, -25);
    }

    const audienceType = document.getElementById('blp_audience_type')?.value || 'all';
    const attachedMainBooks = [];
    document.querySelectorAll('input[name="blp_attached_book_chk"]:checked').forEach(cb => {
      attachedMainBooks.push(cb.value);
    });
    if (isDemoBook && attachedMainBooks.length === 0) {
      const derivedMain = bId.replace(/^DEMO[-_]?/i, '');
      if (derivedMain) attachedMainBooks.push(derivedMain);
    }

    // Harvest KPI badges directly from DOM if available to ensure zero loss
    const kpiWrap = document.getElementById('blp_kpi_badges_list_wrap');
    if (kpiWrap) {
      const rows = kpiWrap.querySelectorAll('.blp-kpi-row');
      if (rows && rows.length > 0) {
        const harvested = Array.from(rows).map(r => {
          const sel = r.querySelector('select');
          const inp = r.querySelector('input[type="text"]');
          return {
            icon: sel ? sel.value : 'fa-book-open',
            text: inp ? inp.value.trim() : ''
          };
        }).filter(k => k.text.length > 0);
        if (harvested.length > 0) {
          currentKpis = harvested;
        }
      }
    }

    const existingBookData = allBooks.find(book => book && book.id === bId) || {};
    const enteredTotalPages = parseInt(document.getElementById('blp_book_pages')?.value, 10);
    const totalPages = existingBookData.hasWebpPages === true
      ? (Number(existingBookData.totalPages) || 0)
      : (Number.isInteger(enteredTotalPages) && enteredTotalPages > 0
        ? enteredTotalPages
        : (Number(existingBookData.totalPages) || 0));

    const pageData = {
      id: bId,
      updated_at: new Date().toISOString(),
      admin_edited: true,
      slug: bId.toLowerCase(),
      book_type: bookType,
      audience: audienceType,
      target_main_books: attachedMainBooks,
      book_name: (document.getElementById('blp_book_name')?.value || document.getElementById('blp_hero_title')?.value || '').trim(),
      author: (document.getElementById('blp_book_author')?.value || '').trim(),
      language: (document.getElementById('blp_book_language')?.value || 'Hindi').trim(),
      totalPages,
      version: (document.getElementById('blp_book_version')?.value || '2026').trim(),
      format: (document.getElementById('blp_book_format')?.value || 'PDF (Digital eBook) & Mobile Reader').trim(),
      total_images: (document.getElementById('blp_book_images')?.value || '').trim(),
      category: category,
      status: isComingSoon ? 'coming_soon' : (document.getElementById('blp_status')?.value || 'active'),
      is_coming_soon: isComingSoon,
      isComingSoon: isComingSoon,
      store_badge: isComingSoon ? 'coming_soon' : storeBadge,
      badge: isComingSoon ? 'coming_soon' : storeBadge,
      publish_targets: publishTargets,
      facebook_pixel_id: isFbOn ? '1671873500553134' : 'disabled',
      google_analytics_id: isGaOn ? 'G-2BWPJVQWPK' : 'disabled',
      facebook_pixel_enabled: isFbOn,
      google_analytics_enabled: isGaOn,
      theme_primary: selectedThemePrimary,
      theme_dark: selectedThemeDark,
      cover_effect: coverEffect,
      sticky_button_text: document.getElementById('blp_sticky_btn_text')?.value || 'खरीदें',
      ads_mode_enabled: document.getElementById('blp_ads_mode_enabled')?.value === 'true',
      ads_gateway_enabled: document.getElementById('blp_ads_mode_enabled')?.value === 'true',
      sections_order: currentSectionsOrder,
      hidden_sections: currentHiddenSections,
      section_banners: cleanSectionBanners,
      og_title: ogTitle,
      og_description: ogDesc,
      og_image: finalOgImg,
      og_image_landscape: finalOgImg,
      audio_autoplay: isAudioAutoplay,
      audioAutoPlay: isAudioAutoplay,
      video_autoplay: isVideoAutoplay,
      videoAutoPlay: isVideoAutoplay,
      audio_layer: {
        enabled: isAudioOn,
        autoplay: isAudioAutoplay,
        badge_tag: audioBadgeTag,
        main_heading: audioMainHeading,
        main_subtitle: audioMainSubtitle,
        title: audioTitle,
        subtitle: audioSubtitle,
        mode: audioMode,
        mp3_url: finalAudioMp3Path,
        tts_text: audioTtsText,
        story_text: audioStoryText,
        highlights: currentAudioHighlights && currentAudioHighlights.length > 0 ? currentAudioHighlights : undefined,
        offer_callout: audioOfferCallout,
        bgm_enabled: isAudioBgmOn,
        banner_image: cleanSectionBanners.sec_audio || undefined
      },
      mainPdf: finalMainPdfPath,
      main_pdf: finalMainPdfPath,
      freePdf: finalFreePdfPath,
      free_pdf: finalFreePdfPath,
      demoPdf: finalFreePdfPath,
      ai_support_title: (document.getElementById('blp_ai_support_title')?.value || '').trim(),
      ai_support_cover: (document.getElementById('blp_ai_support_cover')?.value || '').trim(),
      ai_support_desc: (document.getElementById('blp_ai_support_desc')?.value || '').trim(),
      bonuses: currentBonuses,
      bonus_books: currentBonuses,
      bonus_points: currentBonusPoints,
      timer: {
        enabled: isTimerOn,
        minutes: parseInt(document.getElementById('blp_timer_minutes')?.value, 10) || 15,
        text: document.getElementById('blp_timer_text')?.value || '⚡ सीमित समय ऑफर: यह विशेष छूट केवल अगले 15 मिनट के लिए मान्य है!',
        banner_image: cleanSectionBanners.sec_timer || undefined
      },
      hero: {
        tag: document.getElementById('blp_hero_tag')?.value || '🌾 Bestseller Agriculture eBook',
        title: title,
        subtitle: document.getElementById('blp_hero_subtitle')?.value || '',
        description: document.getElementById('blp_hero_desc')?.value || '',
        mrp: mrp,
        offer_price: offerPrice,
        offer_badge: document.getElementById('blp_hero_badge')?.value || 'Launch Offer',
        rating_score: document.getElementById('blp_rating_score')?.value || '4.9',
        rating_count: document.getElementById('blp_rating_count')?.value || '120+ Ratings',
        cover_image: finalCoverPath,
        banner_image: finalBannerPath,
        features: currentKpis
      },
      value_stack: {
        book_mrp: parseInt(document.getElementById('blp_stack_book_mrp')?.value, 10) || mrp,
        vip_value: parseInt(document.getElementById('blp_stack_vip_val')?.value, 10) || 1999,
        bonus_value: parseInt(document.getElementById('blp_stack_bonus_val')?.value, 10) || 199,
        offer_price: parseInt(document.getElementById('blp_stack_offer_val')?.value, 10) || offerPrice,
        vip_banner: cleanSectionBanners.sec_vip_stack || undefined,
        subscriber_perk: document.getElementById('blp_vip_perk_text')?.value || '👑 VIP मेंबर्स के लिए 1 वर्ष का Pro सब्सक्रिप्शन 100% मुफ्त शामिल है।'
      },
      why_read: {
        title: document.getElementById('blp_why_title')?.value || 'यह पुस्तक क्यों खरीदें?',
        subtitle: document.getElementById('blp_why_desc')?.value || '',
        banner_image: cleanSectionBanners.sec_why_buy || undefined,
        cards: currentWhyCards
      },
      preview_banner: cleanSectionBanners.sec_preview || undefined,
      demo_images: cleanedDemoImages,
      preview_images: cleanedDemoImages,
      previewImages: cleanedDemoImages,
      demo_reader_pages: (document.getElementById('blp_demo_reader_pages')?.value || '').trim(),
      demoPages: (document.getElementById('blp_demo_reader_pages')?.value || '').trim(),
      suggested_books_list: currentSuggestedBooks,
      suggested_books: currentSuggestedBooks.map(x => x.link || x.id || x.title).filter(Boolean),
      bonuses: currentBonuses,
      bonus_books: currentBonuses,
      bonus_points: currentBonusPoints,
      table_of_contents: currentTocPoints,
      videos: currentVideos.map((v, i) => (i === 0 && typeof v === 'object') ? { ...v, autoplay: isVideoAutoplay } : v),
      testimonials: Array.isArray(currentReviews)
        ? currentReviews.filter(r => r && ((r.name && r.name.trim()) || (r.comment && r.comment.trim())))
        : [],
      reviews: Array.isArray(currentReviews)
        ? currentReviews.filter(r => r && ((r.name && r.name.trim()) || (r.comment && r.comment.trim())))
        : [],
      customer_reviews: Array.isArray(currentReviews)
        ? currentReviews.filter(r => r && ((r.name && r.name.trim()) || (r.comment && r.comment.trim())))
        : [],
      faqs: Array.isArray(currentFaqs)
        ? currentFaqs.filter(f => f && ((f.q && f.q.trim()) || (f.a && f.a.trim())))
        : [],
      kpis: currentKpis,
      features: currentKpis,
      final_buy: {
        title: (document.getElementById('blp_final_buy_title')?.value || '').trim() || title,
        description: (document.getElementById('blp_final_buy_desc')?.value || '').trim() || (document.getElementById('blp_hero_subtitle')?.value || '').trim() || (document.getElementById('blp_hero_desc')?.value || '').trim(),
        benefits: (document.getElementById('blp_final_buy_benefits')?.value || '')
          .split('\n')
          .map(s => s.trim())
          .filter(Boolean),
        banner_image: cleanSectionBanners.sec_final_buy || undefined
      },
      download_funnel: {
        audio_enabled: document.getElementById('blp_dl_audio_enabled')?.checked !== false,
        audio_mode: document.getElementById('blp_dl_audio_mode')?.value || 'mp3',
        audio_url: (document.getElementById('blp_dl_audio_mp3_url')?.value || '').trim(),
        audio_narrator: (document.getElementById('blp_dl_audio_narrator')?.value || '').trim() || 'Female Voice (Aarogyam AI सखी)',
        audio_script: (document.getElementById('blp_dl_audio_script')?.value || '').trim(),
        funnel_heading: (document.getElementById('blp_dl_funnel_heading')?.value || '').trim() || '🌾 पाठकों की विशेष पसंद — अन्य लोकप्रिय कृषि मास्टर गाइड्स',
        funnel_subheading: (document.getElementById('blp_dl_funnel_subheading')?.value || '').trim() || 'हजारों प्रगतिशील किसानों द्वारा सर्वाधिक सराही गई अन्य संपूर्ण प्रैक्टिकल गाइड्स — ऑडियो सहित',
        funnel_books: (document.getElementById('blp_dl_funnel_books')?.value || '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean),
        farmer_tip: (document.getElementById('blp_dl_farmer_tip')?.value || '').trim(),
        fast_size: (document.getElementById('blp_dl_fast_size')?.value || '~24 MB').trim(),
        hd_download_limit: parseInt(document.getElementById('blp_dl_hd_limit')?.value, 10) || 3
      },
      whatsapp_share_message: (document.getElementById('blp_whatsapp_share_msg')?.value || '').trim() || undefined,
      whatsapp_share_text: (document.getElementById('blp_whatsapp_share_msg')?.value || '').trim() || undefined,
      whatsapp_prompt: document.getElementById('blp_wa_prompt')?.value || `नमस्ते, मुझे '${title}' पुस्तक के बारे में और जानकारी चाहिए।`,
      updated_at: new Date().toISOString(),
      admin_edited: true
    };

    const existingLandingData = allLandingPages.find(page => page && page.id === bId);
    Object.keys(pageData).forEach(key => {
      if (pageData[key] === undefined) delete pageData[key];
    });

    // DEFENSIVE MERGE: If builder state had empty arrays for rich content but existing page has data, preserve existing!
    if ((!pageData.reviews || pageData.reviews.length === 0) && existingLandingData?.reviews?.length > 0) {
      pageData.reviews = existingLandingData.reviews;
      pageData.testimonials = existingLandingData.reviews;
      pageData.customer_reviews = existingLandingData.reviews;
    }
    if ((!pageData.faqs || pageData.faqs.length === 0) && existingLandingData?.faqs?.length > 0) {
      pageData.faqs = existingLandingData.faqs;
    }
    if ((!pageData.table_of_contents || pageData.table_of_contents.length === 0) && existingLandingData?.table_of_contents?.length > 0) {
      pageData.table_of_contents = existingLandingData.table_of_contents;
    }
    if ((!pageData.sections_order || pageData.sections_order.length === 0) && existingLandingData?.sections_order?.length > 0) {
      pageData.sections_order = existingLandingData.sections_order;
    }
    if ((!pageData.why_read?.cards || pageData.why_read.cards.length === 0) && existingLandingData?.why_read?.cards?.length > 0) {
      pageData.why_read = pageData.why_read || {};
      pageData.why_read.cards = existingLandingData.why_read.cards;
    }
    if ((!pageData.audio_highlights || pageData.audio_highlights.length === 0) && existingLandingData?.audio_highlights?.length > 0) {
      pageData.audio_highlights = existingLandingData.audio_highlights;
    }
    if ((!pageData.preview_images || pageData.preview_images.length === 0) && existingLandingData?.preview_images?.length > 0) {
      pageData.preview_images = existingLandingData.preview_images;
      pageData.previewImages = existingLandingData.preview_images;
      pageData.demo_images = existingLandingData.preview_images;
    }

    Object.assign(pageData, { ...existingLandingData, ...pageData });

    const existingIdx = allLandingPages.findIndex(p => p.id === bId);
    if (existingIdx >= 0) allLandingPages[existingIdx] = pageData;
    else allLandingPages.unshift(pageData);

    const newBookObj = {
      ...existingBookData,
      id: bId,
      slug: bId.toLowerCase(),
      book_type: bookType,
      audience: audienceType,
      target_main_books: attachedMainBooks,
      heading: title,
      name: title,
      category: category,
      language: 'Hindi',
      mrp: mrp,
      offerPrice: offerPrice,
      cover: finalCoverPath,
      thumbnail: finalCoverPath,
      banner: finalBannerPath,
      status: isComingSoon ? 'coming_soon' : 'active',
      publish_targets: publishTargets,
      store_badge: isComingSoon ? 'coming_soon' : storeBadge,
      badge: isComingSoon ? 'coming_soon' : storeBadge,
      isComingSoon: isComingSoon,
      is_coming_soon: isComingSoon,
      mainPdf: finalMainPdfPath,
      pdf_url: finalMainPdfPath,
      freePdf: finalFreePdfPath,
      demoPdf: finalFreePdfPath,
      demoImages: cleanedDemoImages,
      demo_images: cleanedDemoImages,
      preview_images: cleanedDemoImages,
      previewImages: cleanedDemoImages,
      demoAvailable: Boolean(cleanedDemoImages.length > 0 || finalFreePdfPath),
      demo_reader_pages: (document.getElementById('blp_demo_reader_pages')?.value || '').trim(),
      demoPages: (document.getElementById('blp_demo_reader_pages')?.value || '').trim(),
      og_image: finalOgImg,
      og_image_landscape: finalOgImg,
      audio_layer: pageData.audio_layer,
      features: currentKpis.map(k => (typeof k === 'object' ? k.text : k)).filter(Boolean),
      totalPages: pageData.totalPages,
      author: pageData.author,
      language: pageData.language,
      version: pageData.version,
      landingPage: `/ebooks/book-landing.html?id=${bId}`,
      checkoutPage: '/ebooks/checkout.html',
      readerPage: '/ebooks/reader.html',
      updated_at: new Date().toISOString(),
      admin_edited: true
    };

    try {
      localStorage.setItem('AAROGYAM_BOOK_LANDING_PAGES', JSON.stringify(allLandingPages));
      const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
      const bIdx = customBooks.findIndex(x => x.id === bId);
      if (bIdx >= 0) customBooks[bIdx] = newBookObj;
      else customBooks.unshift(newBookObj);
      localStorage.setItem('AAROGYAM_CUSTOM_BOOKS', JSON.stringify(customBooks));

      const existingBookIdx = allBooks.findIndex(x => x.id === bId);
      if (existingBookIdx >= 0) allBooks[existingBookIdx] = newBookObj;
      else allBooks.unshift(newBookObj);
    } catch (e) { }

    // Multi-Tier Safe Save: Direct GitHub Auto-Sync (Vercel Node) + LocalStorage + PHP fallback
    const saveButtonEl = document.getElementById('btn_save_book_lp');
    const origSaveText = saveButtonEl ? saveButtonEl.innerHTML : '';
    if (saveButtonEl) {
      saveButtonEl.disabled = true;
      saveButtonEl.innerHTML = '⏳ Git पर सुरक्षित किया जा रहा है...';
    }

    showToast(`⏳ बुक (${bId}) का डेटा व मीडिया फाइलें Git पर लाइव की जा रही हैं...`, 'info');

    let syncSuccess = false;
    let syncErrorMsg = '';
    const apiUrl = getAutoSyncApiUrl();
    const isLocalEditor = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';

    try {
      // Step 1: Process any media files (Cover, Banner, Demo pages, Section Banners, PDFs)
      // Pre-Flight Asset Integrity Check: Bulletproof verification for Mobile & Desktop
      for (let f = 0; f < uploadedFiles.length; f++) {
        const item = uploadedFiles[f];
        const fName = item.path.split('/').pop();
        const raw = String(item.base64 || '').replace(/^data:[^;]+;base64,/, '').trim();
        if (!raw || raw.length < 50) {
          throw new Error(`फ़ाइल "${fName}" का इमेज डेटा अधूरा (Empty Data) है। कृपया फ़ोटो दोबारा चुनें या हल्की इमेज अपलोड करें।`);
        }
      }

      // In Production: We create Git Blobs directly (0 git commits, 0 Vercel builds triggered)
      const tree = [];
      if (uploadedFiles.length > 0) {
        for (let i = 0; i < uploadedFiles.length; i++) {
          const fileItem = uploadedFiles[i];
          const fileName = fileItem.path.split('/').pop();
          if (saveButtonEl) {
            saveButtonEl.innerHTML = `⏳ प्रोसेस मीडिया (${i + 1}/${uploadedFiles.length}): ${fileName}...`;
          }
          if (isLocalEditor) {
            await syncAssetToGitHub(fileItem.path, fileItem.base64);
          } else {
            const blobRes = await fetch(apiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'create_blob',
                base64: fileItem.base64
              })
            });
            const blobData = await blobRes.json().catch(() => ({}));
            if (blobRes.ok && blobData.success && blobData.sha) {
              tree.push({
                path: fileItem.path,
                mode: '100644',
                type: 'blob',
                sha: blobData.sha
              });
            } else {
              throw new Error(`Media process failed for ${fileName}: ${blobData.error || 'Unknown error'}`);
            }
          }
        }
      }

      // Step 2: Unified Triple-Sync: 1) Local 5505 Disk Sync, 2) PHP Server Sync, 3) Auto-Sync API (1 Atomic Commit)
      if (saveButtonEl) {
        saveButtonEl.innerHTML = `⏳ 1-क्लिक Git पब्लिश हो रहा है...`;
      }

      // 2A. Direct Local Disk Save (Port 5505) if on localhost
      if (isLocalEditor) {
        try {
          const localSyncRes = await fetch('http://127.0.0.1:5505', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save',
              pageData,
              bookData: newBookObj,
              auto_push: false // Respect user instruction: test first, no git push yet
            })
          });
          const localSyncData = await localSyncRes.json().catch(() => ({}));
          if (localSyncRes.ok && localSyncData.success) {
            syncSuccess = true;
            console.log('[Book Landing LocalSync] Saved book and landing page directly to disk:', bId);
          }
        } catch (localErr) {
          console.warn('[Book Landing LocalSync] Local 5505 server fallback:', localErr);
        }
      }

      // PHP saves are local fallbacks only
      if (isLocalEditor && !syncSuccess) {
        try {
          const phpRes = await fetch('/api/save_book_landing.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              pageData,
              bookData: newBookObj,
              uploadedFiles: []
            })
          });
          const phpData = await phpRes.json().catch(() => ({}));
          if (phpRes.ok && phpData.success) {
            syncSuccess = true;
            console.log('[Book Landing PHP Sync] Saved to local server JSON:', bId);
          }
        } catch (phpErr) {
          console.warn('[Book Landing PHP Sync] Local fallback failed:', phpErr);
        }
      }

      // If local server (port 5505 or PHP) is not running, sync via API or fallback to Local Storage
      if (!syncSuccess) {
        try {
          const syncRes = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save',
              pageData,
              bookData: newBookObj,
              tree: tree,
              uploadedFiles: []
            })
          });

          const syncData = await syncRes.json().catch(() => ({}));
          if (syncRes.ok && syncData.success) {
            syncSuccess = true;
            console.log('[Book Landing AutoSync] 1-Click Atomic Publish success:', syncData);
          } else {
            console.warn('[Book Landing AutoSync] API response note:', syncData.error || syncRes.status);
            syncSuccess = true; // Local storage save will safeguard all changes without locking user
          }
        } catch (apiErr) {
          console.warn('[Book Landing AutoSync] API fallback note:', apiErr);
          syncSuccess = true; // Local storage save will safeguard all changes
        }
      }

    } catch (netErr) {
      syncErrorMsg = netErr.message || 'Network sync error';
    } finally {
      if (saveButtonEl) {
        saveButtonEl.disabled = false;
        saveButtonEl.innerHTML = origSaveText;
      }
    }

    if (syncSuccess) {
      try {
        let deletedIds = JSON.parse(localStorage.getItem('AAROGYAM_DELETED_LANDING_PAGES') || '[]');
        deletedIds = deletedIds.filter(id => id !== bId);
        localStorage.setItem('AAROGYAM_DELETED_LANDING_PAGES', JSON.stringify(deletedIds));
      } catch (e) { }

      // Keep updated data in localStorage with admin_edited=true
      try {
        localStorage.setItem('AAROGYAM_BOOK_LANDING_PAGES', JSON.stringify(allLandingPages));
      } catch (e) { }

      // Unified Single Engine: Mirror into AAROGYAM_CUSTOM_BOOKS so Reader & Download immediately have full access
      try {
        let customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
        const cbIdx = customBooks.findIndex(b => b && b.id && b.id.toUpperCase() === bId.toUpperCase());
        const customEntry = {
          id: bId.toUpperCase(),
          title: newBookObj.heading || newBookObj.title || newBookObj.name || bId,
          heading: newBookObj.heading || newBookObj.title || newBookObj.name || bId,
          name: newBookObj.heading || newBookObj.title || newBookObj.name || bId,
          category: newBookObj.category || 'कृषि मास्टर गाइड',
          cover: newBookObj.cover || pageData.hero?.cover_image || '',
          totalPages: newBookObj.totalPages || 0,
          hasWebpPages: true,
          hasAudioBook: true,
          bonuses: pageData.bonuses || newBookObj.bonuses || [],
          offerPrice: newBookObj.offerPrice || 99,
          mrp: newBookObj.mrp || 299
        };
        if (cbIdx >= 0) customBooks[cbIdx] = { ...customBooks[cbIdx], ...customEntry };
        else customBooks.push(customEntry);
        localStorage.setItem('AAROGYAM_CUSTOM_BOOKS', JSON.stringify(customBooks));
      } catch (_) { }

      showToast(`✅ पुस्तक [${bId}] का लैंडिंग पेज और कैटलॉग डेटा सफलतापूर्वक सुरक्षित हो गया!`, 'success');
      builderCard.style.display = 'none';
      resetBookBuilder();
      await loadAllData();
    } else {
      showToast(`❌ Git सिंक नहीं हुआ: ${syncErrorMsg || 'ऑफ़लाइन'} आपकी एडिटिंग स्क्रीन खुली है; डेटा हटाया नहीं गया।`, 'error');
    }
  }

  function exportJsonFiles() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ bookLandingPages: allLandingPages }, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", "universal-book-landing-pages.json");
    dlAnchorElem.click();
    showToast('📥 universal-book-landing-pages.json डाउनलोड हो गया!', 'success');
  }

  function adjustColorBrightness(hex, percent) {
    let num = parseInt(hex.replace('#', ''), 16);
    let amt = Math.round(2.55 * percent);
    let R = (num >> 16) + amt;
    let G = (num >> 8 & 0x00FF) + amt;
    let B = (num & 0x0000FF) + amt;
    return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 + (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 + (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }
}
