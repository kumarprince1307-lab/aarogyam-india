/**
 * ====================================================================
 * AAROGYAM INDIA - UNIVERSAL SITE PAGES EDITOR & BUILDER (ADMIN)
 * Version: 27.0 (Ultimate PRO Edition)
 * 
 * Features:
 * - Drag & Drop / Up-Down Section Reordering for all 14+ site sections
 * - Multi-Slide Hero Banner Carousel Manager with image upload & CTAs
 * - Breaking News Ticker Manager with live marquee speed
 * - Dynamic KPI & Feature Cards Customizer (Icons, Titles, Images)
 * - YouTube Video Guides & Walkthrough Showcase Manager
 * - Interspersed Book Marketing Cards Manager (Live Sales Counters & Share)
 * - Farmer Testimonials & Reviews Customizer
 * - FAQ Accordion Manager
 * - 24x7 WhatsApp AI Doctor Support & Universal Social Share System
 * - Atomic page JSON + image publishing and JSON export
 * ====================================================================
 */

export async function initPageEditor() {
  const container = document.getElementById('page-content');
  if (!container) return;

  // ====================================================================
  // WEBP CANVAS IMAGE COMPRESSION (HD 1600px Banners & Cards) & AUTO GITHUB SYNC
  // ====================================================================
  function getAutoSyncApiUrl() {
    if (typeof window !== 'undefined') {
      const h = window.location.hostname;
      if (h === '127.0.0.1' || h === 'localhost' || h === '' || window.location.protocol === 'file:') {
        return 'https://aarogyamindia.online/api/auto-sync-book';
      }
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
            base64: cleanBase64
          })
        });
        const localData = await localRes.json().catch(() => ({}));
        if (localRes.ok && localData.success) {
          console.log('[Admin LocalSync] Wrote asset directly to disk:', cleanPath);
          return { success: true, localDisk: true, data: localData };
        }
      } catch (e) {
        console.warn('[Admin LocalSync] Local server (5505) inactive, syncing via remote API fallback.');
      }
    }

    // 2. Production / Remote auto-sync fallback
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

  async function deleteAssetFromGitHub(path) {
    const cleanPath = String(path || '').replace(/^\/+/, '');
    if (!cleanPath || !cleanPath.startsWith('images/')) return { success: false };
    const protectedList = ['health-banner.jpeg', 'logo', 'brand', 'default', 'icon'];
    if (protectedList.some(p => cleanPath.toLowerCase().includes(p))) return { success: true, protected: true };
    try {
      const apiUrl = getAutoSyncApiUrl();
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_asset', path: cleanPath })
      });
      return await res.json().catch(() => ({}));
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  const pendingPageEditorAssets = new Map();

  function stagePageEditorAsset(path, dataUrl) {
    const cleanPath = String(path || '').replace(/^\/+/, '');
    if (!cleanPath || !/^data:image\/(webp|png|jpeg|jpg);base64,/i.test(String(dataUrl || ''))) {
      throw new Error('इमेज डेटा अमान्य है। कृपया दूसरी इमेज या समर्थित ब्राउज़र से कोशिश करें।');
    }
    pendingPageEditorAssets.set(cleanPath, dataUrl);
  }

  async function publishPageEditorBundle(sitePages) {
    const assetsByPath = new Map();
    const referencedImages = new Set();
    let offlineUploads = {};
    try {
      offlineUploads = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
    } catch (err) {
      console.warn('[Admin Page Editor] Could not read cached image uploads:', err);
    }
    function collectImagePaths(value, key = '') {
      if (Array.isArray(value)) {
        value.forEach(item => collectImagePaths(item, key));
      } else if (value && typeof value === 'object') {
        Object.entries(value).forEach(([childKey, childValue]) => collectImagePaths(childValue, childKey));
      } else if (typeof value === 'string' && ['image', 'og_image', 'url'].includes(key)) {
        const cleanPath = value.replace(/^\/+/, '');
        if (cleanPath.startsWith('images/') && cleanPath.toLowerCase().endsWith('.webp')) {
          referencedImages.add(cleanPath);
        }
      }
    }
    collectImagePaths(sitePages);

    // CRITICAL FIX: Only upload assets that are actively pending in this current editing session
    // Never re-upload previously synced assets from historical offline store
    pendingPageEditorAssets.forEach((dataUrl, path) => {
      if (referencedImages.has(path)) assetsByPath.set(path, dataUrl);
    });

    const assets = Array.from(assetsByPath, ([path, base64]) => ({ path, base64 }));
    let bundleAssets = assets;

    // Check payload size to guarantee we never exceed Vercel/server 4MB payload limits
    const initialPayload = { action: 'save_site_pages_bundle', sitePages, assets };
    const initialSize = new Blob([JSON.stringify(initialPayload)]).size;

    if (initialSize > 3.2 * 1024 * 1024 && assets.length > 0) {
      console.log(`[Admin Page Editor] Bundle size (${Math.round(initialSize/1024)} KB) exceeds 3.2 MB threshold. Uploading ${assets.length} assets individually to prevent 4MB server reject...`);
      showToast(`⏳ बड़े इमेज बंडल (${assets.length} इमेजें) को सुरक्षित रूप से अपलोड किया जा रहा है...`, 'info');

      for (const asset of assets) {
        try {
          await syncAssetToGitHub(asset.path, asset.base64);
        } catch (uploadErr) {
          console.warn(`[Admin Page Editor] Individual asset upload notice for ${asset.path}:`, uploadErr);
        }
      }
      // Assets are already uploaded safely to GitHub, so only commit sitePages config in the bundle
      bundleAssets = [];
    }

    const payload = {
      action: 'save_site_pages_bundle',
      sitePages,
      assets: bundleAssets
    };
    const requestBody = JSON.stringify(payload);
    const localPayload = { ...payload, action: 'save_pages_bundle' };
    const localRequestBody = JSON.stringify(localPayload);
    if (Math.max(new Blob([requestBody]).size, new Blob([localRequestBody]).size) > 4 * 1024 * 1024) {
      throw new Error('पेज और इमेजों का कुल आकार 4 MB से बड़ा है। कम इमेजें चुनकर अलग-अलग Save करें।');
    }

    if (['localhost', '127.0.0.1', ''].includes(window.location.hostname)) {
      try {
        const localRes = await fetch('http://127.0.0.1:5505', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: localRequestBody
        });
        const localData = await localRes.json().catch(() => ({}));
        if (localRes.ok && localData.success && localData.gitPush?.success) {
          clearPublishedPageEditorAssets(assets);
          return { ...localData, localDisk: true };
        }
      } catch (err) {
        console.warn('[Admin Page Editor] Local bundle sync unavailable; using hosted publisher:', err);
      }
    }

    const response = await fetch(getAutoSyncApiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: requestBody
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      throw new Error(result.error || `Publish failed (HTTP ${response.status})`);
    }

    clearPublishedPageEditorAssets(assets);
    return result;
  }

  function clearPublishedPageEditorAssets(assets) {
    assets.forEach(({ path, base64 }) => {
      if (pendingPageEditorAssets.get(path) === base64) pendingPageEditorAssets.delete(path);
    });
    // Clear pendingPageEditorAssets completely to ensure next save is clean
    pendingPageEditorAssets.clear();
    // Retain only the most recent 10 published previews in AI_OFFLINE_UPLOADS so admin panel immediately displays them without waiting for Vercel deployment
    try {
      const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
      const keys = Object.keys(offSync);
      if (keys.length > 10) {
        keys.slice(0, keys.length - 10).forEach(k => delete offSync[k]);
        localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
      }
    } catch (e) {}
  }

  function stripPageEditorImagePreviews(obj) {
    const clone = JSON.parse(JSON.stringify(obj));
    function walk(value) {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value && typeof value === 'object') {
        delete value.image_preview;
        Object.values(value).forEach(walk);
      }
    }
    walk(clone);
    return clone;
  }

  function getPreviewImgSrc(item, field = 'image', fallback = '') {
    if (!item) return fallback;
    if (item.image_preview) return item.image_preview;
    const path = item[field] || '';
    if (!path) return fallback;
    try {
      const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
      if (offSync[path]) return offSync[path];
      const norm = '/' + path.replace(/^\/+/, '');
      if (offSync[norm]) return offSync[norm];
    } catch (e) {}
    return path || fallback;
  }

  async function compressImageToWebp(file, maxTargetBytes = 180000, maxWidth = 1600) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            let w = img.width;
            let h = img.height;
            if (w > maxWidth) {
              h = Math.round((h * maxWidth) / w);
              w = maxWidth;
            }
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, w, h);

            let quality = 0.88;
            let dataUrl = canvas.toDataURL('image/webp', quality);
            let sizeBytes = Math.round((dataUrl.length * 3) / 4);

            const qualitySteps = [0.82, 0.76, 0.70];
            for (let i = 0; i < qualitySteps.length && sizeBytes > maxTargetBytes; i++) {
              quality = qualitySteps[i];
              dataUrl = canvas.toDataURL('image/webp', quality);
              sizeBytes = Math.round((dataUrl.length * 3) / 4);
            }

            // Only downscale if drastically exceeding sizeBytes and width is still very wide (>1200px)
            if (sizeBytes > maxTargetBytes && w > 1200) {
              const scaleCanvas = document.createElement('canvas');
              const scaleW = Math.round(w * 0.85);
              const scaleH = Math.round(h * 0.85);
              scaleCanvas.width = scaleW;
              scaleCanvas.height = scaleH;
              const sctx = scaleCanvas.getContext('2d');
              sctx.drawImage(canvas, 0, 0, scaleW, scaleH);
              dataUrl = scaleCanvas.toDataURL('image/webp', 0.72);
              sizeBytes = Math.round((dataUrl.length * 3) / 4);
            }

            resolve({ dataUrl, sizeBytes, quality });
          } catch (err) {
            resolve({ dataUrl: e.target.result, sizeBytes: 0, quality: 1.0 });
          }
        };
        img.onerror = () => resolve({ dataUrl: e.target.result, sizeBytes: 0, quality: 1.0 });
        img.src = e.target.result;
      };
      reader.onerror = () => resolve({ dataUrl: null, sizeBytes: 0, quality: 0 });
      reader.readAsDataURL(file);
    });
  }

  function generateAssetPath(category = 'banner', originalName = '') {
    let cleanName = (originalName || 'image')
      .toLowerCase()
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 20);
    if (!cleanName || cleanName.length < 2) {
      cleanName = (category || 'item') + '-pic';
    }
    const stamp = Date.now().toString().slice(-6);
    const rand = Math.random().toString(36).substring(2, 6);
    // Auto-detect folder based on upload type
    let folder = 'images/banners';
    if (category === 'product') folder = 'images/products';
    else if (category === 'kpi_card' || category === 'kpi_section') folder = 'images/kpi';
    else if (category === 'review' || category === 'achiever') folder = 'images/team';
    else if (category === 'floating_banner') folder = 'images/banners';
    return `${folder}/${category}-${cleanName}-${stamp}-${rand}.webp`;
  }

  window.handleAdminImageUpload = async function(event, targetType, targetIndex, fieldName = 'image') {
    const file = event.target?.files?.[0];
    if (!file) return;

    const isBanner = ['hero_slide', 'floating_banner', 'banner', 'og_image'].includes(targetType);
    const maxTargetBytes = isBanner ? 140000 : 65000;
    const maxWidth = isBanner ? 1400 : 720;

    showToast(`⏳ इमेज प्रोसेस हो रही है (${isBanner ? 'HD WebP 1600px' : 'WebP'} कम्प्रेशन)...`, 'info');

    try {
      const { dataUrl, sizeBytes } = await compressImageToWebp(file, maxTargetBytes, maxWidth);
      if (!dataUrl) {
        showToast('❌ इमेज प्रोसेस करने में त्रुटि', 'error');
        return;
      }

      const sizeKb = (sizeBytes / 1024).toFixed(1);
      const generatedPath = generateAssetPath(targetType, file.name);
      const webpPath = '/' + generatedPath;

      // Cache locally in browser offline uploads store (bounded to max 10 to protect mobile localStorage 5MB quota)
      try {
        const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        offSync[webpPath] = dataUrl;
        const keys = Object.keys(offSync);
        if (keys.length > 10) {
          keys.slice(0, keys.length - 10).forEach(k => delete offSync[k]);
        }
        localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
      } catch (e) {
        // If quota exceeded, clean half and retry
        try {
          const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
          const keys = Object.keys(offSync);
          keys.slice(0, Math.floor(keys.length / 2)).forEach(k => delete offSync[k]);
          offSync[webpPath] = dataUrl;
          localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
        } catch (_) {}
      }

      let oldImagePath = null;

      if (targetType === 'hero_slide' && currentSlides[targetIndex]) {
        oldImagePath = currentSlides[targetIndex][fieldName];
        currentSlides[targetIndex][fieldName] = webpPath;
        currentSlides[targetIndex]['image_preview'] = dataUrl;
        renderHeroSlidesInBuilder();
      } else if (targetType === 'floating_banner') {
        const inputEl = document.getElementById('pe_input_floating_banner_img');
        if (inputEl) {
          oldImagePath = inputEl.value;
          inputEl.value = webpPath;
        }
        const chkEl = document.getElementById('pe_chk_floating_banner');
        if (chkEl) chkEl.checked = true;
        const prevWrap = document.getElementById('pe_floating_banner_preview');
        const prevImg = document.getElementById('pe_floating_banner_preview_img');
        if (prevWrap && prevImg) {
          prevImg.src = dataUrl;
          prevWrap.style.display = 'block';
        }
      } else if (targetType === 'achiever' && currentAchievers[targetIndex]) {
        oldImagePath = currentAchievers[targetIndex][fieldName];
        currentAchievers[targetIndex][fieldName] = webpPath;
        currentAchievers[targetIndex]['image_preview'] = dataUrl;
        renderAchieversList();
      } else if (targetType === 'health_card' && currentHealthDiseases[targetIndex]) {
        oldImagePath = currentHealthDiseases[targetIndex][fieldName];
        currentHealthDiseases[targetIndex][fieldName] = webpPath;
        currentHealthDiseases[targetIndex]['image_preview'] = dataUrl;
        renderHealthCardsInBuilder();
      } else if (targetType === 'crop_card' && currentCrops[targetIndex]) {
        oldImagePath = currentCrops[targetIndex][fieldName];
        currentCrops[targetIndex][fieldName] = webpPath;
        currentCrops[targetIndex]['image_preview'] = dataUrl;
        renderCropCardsInBuilder();
      } else if (targetType === 'pashu_card' && currentPashuCards[targetIndex]) {
        oldImagePath = currentPashuCards[targetIndex][fieldName];
        currentPashuCards[targetIndex][fieldName] = webpPath;
        currentPashuCards[targetIndex]['image_preview'] = dataUrl;
        renderPashuCardsInBuilder();
      } else if (targetType === 'marketing_card' && currentMarketingCards[targetIndex]) {
        oldImagePath = currentMarketingCards[targetIndex][fieldName];
        currentMarketingCards[targetIndex][fieldName] = webpPath;
        currentMarketingCards[targetIndex]['image_preview'] = dataUrl;
        renderMarketingCardsInBuilder();
      } else if (targetType === 'review' && currentReviews[targetIndex]) {
        oldImagePath = currentReviews[targetIndex][fieldName];
        currentReviews[targetIndex][fieldName] = webpPath;
        currentReviews[targetIndex]['image_preview'] = dataUrl;
        renderReviewsInBuilder();
      } else if (targetType === 'product' && currentProducts[targetIndex]) {
        oldImagePath = currentProducts[targetIndex][fieldName];
        currentProducts[targetIndex][fieldName] = webpPath;
        currentProducts[targetIndex]['image_preview'] = dataUrl;
        renderProductsInBuilder();
      } else if (targetType === 'kpi_card' && currentKpiCards[targetIndex]) {
        oldImagePath = currentKpiCards[targetIndex][fieldName];
        currentKpiCards[targetIndex][fieldName] = webpPath;
        currentKpiCards[targetIndex]['image_preview'] = dataUrl;
        renderKpiCardsInBuilder();
      } else if (targetType === 'kpi_section' && currentPageKpiSections[targetIndex]) {
        oldImagePath = currentPageKpiSections[targetIndex][fieldName];
        currentPageKpiSections[targetIndex][fieldName] = webpPath;
        currentPageKpiSections[targetIndex]['image_preview'] = dataUrl;
        renderPageKpiSectionsInBuilder();
      } else if (targetType === 'cb_card' && currentCbCards[targetIndex]) {
        oldImagePath = currentCbCards[targetIndex][fieldName];
        currentCbCards[targetIndex][fieldName] = webpPath;
        currentCbCards[targetIndex]['image_preview'] = dataUrl;
        renderCbCardsInBuilder();
      } else if (targetType === 'og_image') {
        const inputEl = document.getElementById('pe_input_og_image');
        if (inputEl) {
          oldImagePath = inputEl.value;
          inputEl.value = webpPath;
        }
        const prevWrap = document.getElementById('pe_og_image_preview');
        const prevImg = document.getElementById('pe_og_image_preview_img');
        if (prevWrap && prevImg) {
          prevImg.src = dataUrl;
          prevWrap.style.display = 'block';
        }
      }

      // Stage the new asset for the single atomic save bundle
      stagePageEditorAsset(generatedPath, dataUrl);
      showToast(`✅ HD WebP तैयार (${sizeKb} KB)। इमेज और पेज बदलाव एक साथ प्रकाशित करने के लिए Save दबाएँ।`, 'success');
    } catch (err) {
      console.error('[Admin] Upload error:', err);
      showToast(`❌ इमेज publish के लिए तैयार नहीं हुई: ${err.message}`, 'error');
    }
  };

  const defaultPages = [
    {
        "id": "page_home",
        "slug": "index",
        "name": "🏠 मुख्य पृष्ठ (Home Page)",
        "url": "/index.html",
        "category": "Core",
        "status": "active",
        "theme_primary": "#15803d",
        "theme_dark": "#0e5227",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "📢 10,000+ किसानों का पहला भरोसेमंद मंच | 24×7 WhatsApp AI डॉक्टर सहायता उपलब्ध! ✦ प्रमाणित ई-बुक्स व मंडी भाव",
        "hero_slides": [
            {
                "image": "/images/banners/kharif-master-guide-2026-hero-banner.webp",
                "tag": "🌾 खरीफ 2026 स्पेशल एडिशन",
                "title": "Aarogyam India - सम्पूर्ण किसान व डिजिटल ज्ञान मंच",
                "subtitle": "वैज्ञानिक खेती, फसल डॉक्टर, मंडी भाव, और 100% प्रमाणित डिजिटल ई-बुक्स",
                "cta_text": "📚 डिजिटल स्टोर देखें",
                "cta_link": "/ebooks/ebook.html",
                "cta_secondary_text": "🌱 कृषि हब",
                "cta_secondary_link": "/ebooks/agriculture.html"
            },
            {
                "image": "/images/banners/farmer-community-banner.jpeg",
                "tag": "👑 VIP Annual Pass",
                "title": "Aarogyam Pro VIP सदस्यता - 1 वर्ष का ऑल-एक्सेस",
                "subtitle": "सभी ई-बुक्स, लाइव वेबिनार्स और 24×7 WhatsApp AI डॉक्टर सहायता बिल्कुल मुफ़्त!",
                "cta_text": "👑 VIP मेम्बर बनें (₹99)",
                "cta_link": "/subscription.html",
                "cta_secondary_text": "🛒 कार्ट देखें",
                "cta_secondary_link": "/ebooks/cart.html"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_category_pills",
            "sec_shelves_bestseller",
            "sec_interspersed_marketing",
            "sec_shelves_new",
            "sec_combo_promo",
            "sec_videos",
            "sec_reviews",
            "sec_trust_guarantee",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-book-open",
                "title": "120+ रंगीन पेज",
                "desc": "उच्च गुणवत्ता सचित्र मार्गदर्शिका"
            },
            {
                "icon": "fa-bolt",
                "title": "इंस्टेंट PDF डाउनलोड",
                "desc": "भुगतान के तुरंत बाद आजीवन एक्सेस"
            },
            {
                "icon": "fa-robot",
                "title": "24×7 WhatsApp AI डॉक्टर",
                "desc": "किताब पढ़ते समय तुरंत सवाल पूछें"
            },
            {
                "icon": "fa-shield-halved",
                "title": "100% सुरक्षित भुगतान",
                "desc": "UPI, PhonePe, GPay व कार्ड्स"
            }
        ],
        "videos": [
            {
                "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "title": "📖 खरीफ मास्टर गाइड - अंदर के पेज व डेमो",
                "desc": "300+ वास्तविक फोटो और स्प्रे साइंस चार्ट का लाइव प्रीव्यू।",
                "ratio": "16:9"
            },
            {
                "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "title": "📲 24×7 WhatsApp AI डॉक्टर सहायता कैसे काम करती है?",
                "desc": "किताब पढ़ते समय सवाल पूछने और तुरंत समाधान पाने का तरीका।",
                "ratio": "16:9"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "tag": "🔥 सर्वाधिक लोकप्रिय",
                "headline": "खरीफ फसल मास्टर गाइड 2026",
                "desc": "सोयाबीन, मक्का, धान व कपास की वैज्ञानिक खेती और रोग समाधान।",
                "sales_counter": "1,420+ किसानों ने खरीदा"
            },
            {
                "book_id": "BK002",
                "tag": "🌱 किसान का पॉकेट डॉक्टर",
                "headline": "खेती का डॉक्टर (फसल का डॉक्टर)",
                "desc": "रोग, कीट, फंगल और पोषक तत्वों की कमी की पहचान व सटीक इलाज।",
                "sales_counter": "980+ किसानों ने खरीदा"
            }
        ],
        "reviews": [
            {
                "name": "रामेश्वर पटेल",
                "location": "उज्जैन, मध्य प्रदेश",
                "rating": 5,
                "comment": "खरीफ मास्टर गाइड बहुत ही उपयोगी है। स्प्रे साइंस चार्ट से मेरी फसल बच गई।"
            },
            {
                "name": "सुरेश कुमार यादव",
                "location": "करनाल, हरियाणा",
                "rating": 5,
                "comment": "WhatsApp AI डॉक्टर सहायता से जब भी सवाल पूछा तुरंत उत्तर मिला। बहुत बढ़िया मंच!"
            }
        ],
        "faqs": [
            {
                "q": "ई-बुक खरीदने के बाद कैसे मिलेगी?",
                "a": "भुगतान होते ही आपको तुरंत PDF डाउनलोड लिंक मिलेगा और पुस्तक आपकी \"मेरी लाइब्रेरी\" में आजीवन सुरक्षित रहेगी।"
            },
            {
                "q": "क्या मैं मोबाइल पर पढ़ सकता हूँ?",
                "a": "हाँ, सभी पुस्तकें मोबाइल और टैबलेट के लिए पूरी तरह ऑप्टिमाइज़्ड हैं।"
            }
        ],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते आरोग्यम इंडिया, मुझे वेबसाइट व ई-बुक्स के बारे में जानकारी चाहिए।"
        },
        "audio_title": "मुख्य पृष्ठ (होम)",
        "audio_script": "नमस्ते {name} जी! आरोग्यम इंडिया में आपका हार्दिक स्वागत है। यह भारत का पहला संपूर्ण डिजिटल ज्ञान मंच है जहाँ किसानों और परिवारों के लिए सभी समाधान उपलब्ध हैं। यहाँ आपको खरीफ फसल मास्टर गाइड और खेती का डॉक्टर जैसी प्रमाणित ई-बुक्स, फसलों का सचित्र वैज्ञानिक स्प्रे शेड्यूल, गाय और भैंस में दूध व फैट वृद्धि के उपाय, और डायबिटीज, जोड़ों का दर्द व मोटापे का प्राकृतिक आयुर्वेदिक परामर्श मिलता है। किसी भी सवाल या समस्या के लिए आप सीधे व्हाट्सएप पर हमारे विशेषज्ञों से 24 घंटे निःशुल्क सलाह ले सकते हैं। आरोग्यम इंडिया के साथ जुड़ने के लिए धन्यवाद!"
    },
    {
        "id": "page_agriculture",
        "slug": "agriculture",
        "name": "🌱 कृषि मार्गदर्शिका हब (Agriculture Hub)",
        "url": "/ebooks/agriculture.html",
        "category": "eBooks",
        "status": "active",
        "theme_primary": "#15803d",
        "theme_dark": "#0e5227",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🌾 खरीफ व रबी स्पेशल फसल गाइड्स उपलब्ध | ₹198 में 2-बुक कॉम्बो बंडल व WhatsApp AI डॉक्टर सहायता!",
        "hero_slides": [
            {
                "image": "/images/books/kharif-master-guide-2026-cover.webp",
                "tag": "🌾 BESTSELLER AGRICULTURE EBOOK",
                "title": "खरीफ फसल मास्टर गाइड 2026",
                "subtitle": "धान, सोयाबीन व मक्का की सम्पूर्ण प्रैक्टिकल गाइड। बीज उपचार से लेकर कटाई तक सम्पूर्ण समाधान।",
                "cta_text": "⚡ अभी ऑर्डर करें (₹99)",
                "cta_link": "/ebooks/kharif-master-guide-2026.html",
                "cta_secondary_text": "← सभी पुस्तकें",
                "cta_secondary_link": "/ebooks/ebook.html"
            },
            {
                "image": "/images/books/fasal-ka-doctor-cover.webp",
                "tag": "🩺 सर्वाधिक बिकने वाली ई-बुक (TOP BESTSELLER)",
                "title": "खेती का डॉक्टर (फसल का डॉक्टर)",
                "subtitle": "रोग, कीट, वायरल, फंगल और पोषक तत्वों की कमी की पहचान सीखें। अब तक की सर्वाधिक बिकने वाली ई-बुक!",
                "cta_text": "⚡ अभी ऑर्डर करें (₹99)",
                "cta_link": "/ebooks/kheti-dr.html",
                "cta_secondary_text": "← सभी पुस्तकें",
                "cta_secondary_link": "/ebooks/ebook.html"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_combo_promo",
            "sec_kpi_badges",
            "sec_shelves_bestseller",
            "sec_interspersed_marketing",
            "sec_videos",
            "sec_reviews",
            "sec_trust_guarantee",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-seedling",
                "title": "बीज उपचार व किस्में",
                "desc": "टॉप उन्नत वैरायटी का चयन"
            },
            {
                "icon": "fa-spray-can",
                "title": "स्प्रे साइंस चार्ट",
                "desc": "सटीक रासायनिक व जैविक स्प्रे"
            },
            {
                "icon": "fa-bug",
                "title": "कीट व रोग नियंत्रण",
                "desc": "लक्षण व प्रमाणित रोकथाम"
            },
            {
                "icon": "fa-comments",
                "title": "24×7 WhatsApp AI सहायता",
                "desc": "कृषि विशेषज्ञों का डिजिटल सहयोग"
            }
        ],
        "videos": [
            {
                "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "title": "🎥 खरीफ फसलों में रोग व कीट प्रबंधन कैसे करें?",
                "desc": "खेत पर विशेषज्ञों द्वारा तैयार विस्तृत वीडियो गाइड।",
                "ratio": "16:9"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "tag": "🌾 खरीफ स्पेशल",
                "headline": "खरीफ फसल मास्टर गाइड 2026",
                "desc": "सोयाबीन, मक्का व धान के उत्पादन को दोगुना करने के वैज्ञानिक तरीके।",
                "sales_counter": "1,420+ किसानों ने खरीदा"
            },
            {
                "book_id": "BK002",
                "tag": "🌱 फसल डॉक्टर",
                "headline": "खेती का डॉक्टर",
                "desc": "सभी प्रकार के रोगों और कीटों का 1-क्लिक समाधान।",
                "sales_counter": "980+ किसानों ने खरीदा"
            }
        ],
        "reviews": [
            {
                "name": "दिनेश जाट",
                "location": "इंदौर, मध्य प्रदेश",
                "rating": 5,
                "comment": "सोयाबीन में खरपतवार नियंत्रण का बहुत ही सही फॉर्मूला इस किताब में मिला।"
            },
            {
                "name": "प्रदीप वर्मा",
                "location": "वाराणसी, उत्तर प्रदेश",
                "rating": 5,
                "comment": "धान की फसल के लिए धान मास्टर गाइड और खेती डॉक्टर दोनों लाजवाब हैं।"
            }
        ],
        "faqs": [
            {
                "q": "क्या कॉम्बो में दोनों पुस्तकें तुरंत मिलेंगी?",
                "a": "हाँ, पेमेंट के बाद दोनों PDF डाउनलोड लिंक्स तुरंत स्क्रीन पर दिखेंगे।"
            }
        ],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे कृषि पुस्तकों और कॉम्बो ऑफर के बारे में जानकारी चाहिए।"
        },
        "audio_title": "वैज्ञानिक कृषि व फसल सुरक्षा हब",
        "audio_script": "नमस्ते {name} जी! आरोग्यम कृषि हब में आपका स्वागत है। यहाँ आप खरीफ फसल मास्टर गाइड और फसल का डॉक्टर ई-बुक प्राप्त कर सकते हैं। साथ ही सभी प्रमुख फसलों के रोग, जैविक उपचार और नेटसर्फ बायो-फिट स्प्रे शेड्यूल की पूरी जानकारी देख सकते हैं।"
    },
    {
        "id": "page_health",
        "slug": "health",
        "name": "❤️ सम्पूर्ण स्वास्थ्य केंद्र (Health Hub)",
        "url": "/categories/health.html",
        "category": "Health",
        "status": "active",
        "theme_primary": "#dc2626",
        "theme_dark": "#900000",
        "ticker_text": "🌿 50,000+ परिवारों का भरोसा! • सभी 8 स्वास्थ्य विकारों के प्राकृतिक आयुर्वेदिक समाधान • 24×7 WhatsApp AI डॉक्टर परामर्श सक्रिय",
        "audio_title": "आरोग्यम संपूर्ण स्वास्थ्य केंद्र",
        "audio_script": "नमस्ते {name} जी! आरोग्यम स्वास्थ्य केंद्र में आपका स्वागत है। यहाँ आपको मोटापा, डायबिटीज, जोड़ों का दर्द, हेयर केयर और महिला स्वास्थ्य की संपूर्ण प्राकृतिक डाइट, योगासन और हर्बल उपचार मिलेंगे।",
        "audio_url": "",
        "og_title": "Aarogyam India - सम्पूर्ण स्वास्थ्य केंद्र | 8 प्रमुख विकारों के प्राकृतिक आयुर्वेदिक समाधान",
        "og_image": "/images/banners/og_image-health-og-676433-sb3k.webp",
        "og_description": "डायबिटीज, जोड़ों का दर्द, मोटापा, हेयर फॉल, स्किन केयर व महिला स्वास्थ्य के 100% प्राकृतिक उपचार और 24×7 AI डॉक्टर डाइट परामर्श।",
        "share_message": "🩺 मुख्य समाधान:\n• ब्लड शुगर व डायबिटीज नियंत्रण\n• जोड़ों व घुटनों के दर्द से प्राकृतिक राहत\n• सुरक्षित वजन व चर्बी घटाएं (फैट बर्न)\n• हेयर फॉल कंट्रोल व चमकदार त्वचा\n• महिला व बच्चों का संपूर्ण पोषण\n\n👉 तुरंत पूरी गाइड देखें व फ्री परामर्श लें:",
        "floating_banner": {
            "enabled": false,
            "image": "",
            "badge_title": "",
            "action_link": "",
            "animation": "ublFloatBook3D"
        },
        "fb_pixel": true,
        "ga_tag": true,
        "hero_slides": [
            {
                "image": "/images/banners/hero_slide-motapa-302726-dksf.webp",
                "tag": "❤️ ALL HEALTH DOMAINS",
                "title": "आरोग्यम सम्पूर्ण स्वास्थ्य केंद्र",
                "subtitle": "डायबिटीज, जोड़ों का दर्द, वजन नियंत्रण, महिला व पुरुष स्वास्थ्य का प्राकृतिक आयुर्वेदिक समाधान",
                "cta_text": "🩺 समाधान चुनें",
                "cta_link": "#sec-categories",
                "cta_secondary_text": "💬 डॉक्टर परामर्श",
                "cta_secondary_link": "https://wa.me/917974422572",
                "banner_mode": "full"
            },
            {
                "image": "/images/banners/hero_slide-hair-77-319003-1iav.webp",
                "tag": "💇‍♀️ हेयर केयर हब",
                "title": "बालों का झड़ना व डैंड्रफ समाधान",
                "subtitle": "बायो-एक्टिव स्कैल्प पोषण और हर्बल शैम्पू",
                "cta_text": "💇‍♀️ हेयर केयर देखें",
                "cta_link": "/health/hair-care.html",
                "cta_secondary_text": "💬 सलाह लें",
                "cta_secondary_link": "https://wa.me/917974422572",
                "banner_mode": "full"
            },
            {
                "image": "/images/banners/hero_slide-2-femail-337594-jp9b.webp",
                "tag": "🌸 महिला स्वास्थ्य",
                "title": "PCOD / PCOS व महिला स्वास्थ्य मार्गदर्शन",
                "subtitle": "हार्मोनल संतुलन और गर्भाशय पोषण के सुरक्षित आयुर्वेदिक उपाय",
                "cta_text": "🌸 महिला हब देखें",
                "cta_link": "/health/womens-care.html",
                "cta_secondary_text": "💬 महिला डॉक्टर",
                "cta_secondary_link": "https://wa.me/917974422572",
                "banner_mode": "full"
            },
            {
                "image": "/images/banners/kharif-master-guide-2026-hero-banner.webp",
                "tag": "🌾 कृषि संवर्धन",
                "title": "खरीफ फसल सुरक्षा व रोग रोकथाम 2026",
                "subtitle": "फसल के डॉक्टर द्वारा वैज्ञानिक स्प्रे शेड्यूल व किट",
                "cta_text": "🌾 कृषि गाइड पढ़ें",
                "cta_link": "/index.html",
                "cta_secondary_text": "📚 ई-बुक्स देखें",
                "cta_secondary_link": "/ebooks/ebook.html",
                "banner_mode": "full"
            },
            {
                "image": "/images/banners/hero_slide-skine-1-357718-xc8p.webp",
                "tag": "🌺 स्किन केयर",
                "title": "प्राकृतिक त्वचा निखार व हर्बल केयर",
                "subtitle": "मुँहासे व पिग्मेंटेशन से सुरक्षित आयुर्वेदिक समाधान",
                "cta_text": "🌺 स्किन केयर देखें",
                "cta_link": "/health/skin-care.html",
                "cta_secondary_text": "🛒 उत्पाद देखें",
                "cta_secondary_link": "/health/skin-care.html#sec-products",
                "banner_mode": "full"
            },
            {
                "image": "/images/banners/hero_slide-khatra-join-problm-384488-2iqy.webp",
                "tag": "🦴 जॉइंट केयर",
                "title": "गठिया, जोड़ों का दर्द व कार्टिलेज सुरक्षा",
                "subtitle": "घुटनों का ग्रीस व लचीलापन लौटाने वाला हर्बल पोषण",
                "cta_text": "🦴 जॉइंट केयर देखें",
                "cta_link": "/health/joint-care.html",
                "cta_secondary_text": "💬 सलाह लें",
                "cta_secondary_link": "https://wa.me/917974422572",
                "banner_mode": "full"
            },
            {
                "image": "/images/banners/hero_slide-madhumeh-406609-2k17.webp",
                "tag": "🩸 डायबिटीज केयर",
                "title": "मधुमेह व ब्लड शुगर प्राकृतिक नियंत्रण",
                "subtitle": "पैंक्रियाज पोषण व फास्टिंग-पीपी शर्करा नियंत्रण",
                "cta_text": "🩸 डायबिटीज हब देखें",
                "cta_link": "/health/diabetes.html",
                "cta_secondary_text": "💬 डॉक्टर सलाह",
                "cta_secondary_link": "https://wa.me/917974422572",
                "banner_mode": "full"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_reviews",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-heart-pulse",
                "title": "100% प्राकृतिक",
                "desc": "हानिरहित आयुर्वेदिक फॉर्मूलेशन"
            },
            {
                "icon": "fa-user-doctor",
                "title": "AI डॉक्टर परामर्श",
                "desc": "24×7 व्यक्तिगत डाइट व सलाह"
            },
            {
                "icon": "fa-shield-halved",
                "title": "प्रमाणित शुद्धता",
                "desc": "GMP व ISO प्रमाणित तत्व"
            }
        ],
        "marketing_cards": [],
        "videos": [],
        "reviews_heading": "आरोग्यम स्वास्थ्य साधकों के 10 वास्तविक अनुभव",
        "reviews_badge": "⭐ 100% संतुष्ट परिवार",
        "reviews": [
            {
                "name": "अशोक कुमार गुप्ता",
                "location": "इंदौर, मध्य प्रदेश",
                "rating": 5,
                "comment": "डायबिटीज डाइट चार्ट और हर्बल सप्लीमेंट से 3 महीने में HbA1c 9.2 से घटकर 6.4 पर आ गया।"
            },
            {
                "name": "नेहा श्रीवास्तव",
                "location": "लखनऊ, उत्तर प्रदेश",
                "rating": 5,
                "comment": "वेट लॉस प्रोग्राम से बिना कमजोरी के 2 महीने में 8 किलो वजन कम हुआ और पेट का फैट बिल्कुल गायब!"
            },
            {
                "name": "भगवती प्रसाद",
                "location": "जयपुर, राजस्थान",
                "rating": 5,
                "comment": "घुटनों के दर्द के कारण सीढ़ियां चढ़ना मुश्किल था। 45 दिन के ज्वाइंट केयर कोर्स से दर्द 80% कम हुआ।"
            },
            {
                "name": "रोहन मेहरा",
                "location": "नई दिल्ली",
                "rating": 5,
                "comment": "बालों का झड़ना 15 दिन में बंद हुआ और सिर पर नए बेबी हेयर निकलने लगे हैं। अद्भुत परिणाम!"
            },
            {
                "name": "पूजा देशमुख",
                "location": "नागपुर, महाराष्ट्र",
                "rating": 5,
                "comment": "PCOD और अनियमित पीरियड्स की समस्या प्राकृतिक आयुर्वेदिक किट और डाइट से पूरी तरह ठीक हो गई।"
            },
            {
                "name": "सिमरन कौर",
                "location": "चंडीगढ़",
                "rating": 5,
                "comment": "चेहरे के पुराने पिंपल्स व झाइयां साफ हो गईं। प्राकृतिक ग्लो देखकर सब पूछते हैं क्या लगाया!"
            },
            {
                "name": "कविता जैन",
                "location": "भोपाल, मध्य प्रदेश",
                "rating": 5,
                "comment": "बच्चों के न्यूट्रिशन पाउडर से बेटे की भूख और इम्युनिटी दोनों में जबरदस्त सुधार हुआ।"
            },
            {
                "name": "राजेश त्रिवेदी",
                "location": "पटना, बिहार",
                "rating": 5,
                "comment": "WhatsApp AI डॉक्टर से तुरंत डाइट चार्ट और रिपोर्ट विश्लेषण मिला, बहुत ही तेज व सटीक सेवा।"
            },
            {
                "name": "आनंद राव",
                "location": "हैदराबाद, तेलंगाना",
                "rating": 5,
                "comment": "टॉक्सिन-मुक्त होम केयर से घर में केमिकल की दुर्गंध खत्म हुई और बच्चों की स्किन एलर्जी बंद हो गई।"
            },
            {
                "name": "सुनील सिंह",
                "location": "रीवा, मध्य प्रदेश",
                "rating": 5,
                "comment": "व्हाट्सएप ऑर्डर सिस्टम बहुत सरल है। हेल्पलाइन और अपलाइन दोनों को एक साथ संदेश चला जाता है।"
            }
        ],
        "faqs_heading": "स्वास्थ्य संबंधी 10 सामान्य प्रश्न",
        "faqs_badge": "❓ Frequently Asked Questions",
        "faqs": [
            {
                "q": "क्या आरोग्यम के स्वास्थ्य समाधान 100% प्राकृतिक हैं?",
                "a": "हाँ! हमारे सभी फॉर्मूलेशन 100% शुद्ध जड़ी-बूटियों, प्राकृतिक अर्क और वैज्ञानिक आहार प्रोटोकॉल पर आधारित हैं। इनमें कोई हानिकारक केमिकल या स्टेरॉयड नहीं होता।"
            },
            {
                "q": "क्या एलोपैथी दवाओं के साथ आयुर्वेदिक सप्लीमेंट लिए जा सकते हैं?",
                "a": "हाँ, सामान्यतः दोनों के बीच 1 घंटे का अंतराल रखकर सुरक्षित रूप से लिया जा सकता है। जैसे-जैसे शरीर स्वस्थ होता है, डॉक्टर की सलाह से एलोपैथिक खुराक कम की जा सकती है।"
            },
            {
                "q": "डाइट चार्ट कैसे प्राप्त करें?",
                "a": "किसी भी रोग पेज (जैसे वेट लॉस या डायबिटीज) पर जाकर 'डाइट चार्ट लें' बटन दबाएं या सीधे 7974422572 पर व्हाट्सएप करें।"
            },
            {
                "q": "क्या वजन कम होने के बाद दोबारा बढ़ जाता है?",
                "a": "नहीं! हमारा समाधान क्रैश डाइटिंग नहीं बल्कि आपके मेटाबॉलिज्म और पाचन अग्नि को स्थायी रूप से एक्टिव करता है।"
            },
            {
                "q": "जोड़ों के दर्द में कितने दिनों में आराम मिलता है?",
                "a": "सूजन और जकड़न में 7 से 10 दिनों में राहत मिलनी शुरू हो जाती है। कार्टिलेज को पोषण देने के लिए 60 से 90 दिनों का नियमित कोर्स अनुशंसित है।"
            },
            {
                "q": "क्या WhatsApp AI डॉक्टर परामर्श शुल्क है?",
                "a": "पूरी तरह निःशुल्क! आप 24×7 किसी भी समय अपनी रिपोर्ट या लक्षण साझा कर सकते हैं।"
            },
            {
                "q": "उत्पाद ऑर्डर करने की प्रक्रिया क्या है?",
                "a": "संबंधित रोग पेज पर जाकर आवश्यक उत्पाद चुनें और सीधे व्हाट्सएप पर ऑर्डर भेजें। हमारी टीम आपसे संपर्क कर डिलीवरी व पेमेंट विधि तय करेगी।"
            },
            {
                "q": "क्या PCOD में यह सुरक्षित है?",
                "a": "बिल्कुल! शतावरी, अशोकारिष्ट और प्राकृतिक हार्मोनल बैलेंसिंग किट महिलाओं के लिए 100% सुरक्षित और दुष्प्रभाव रहित है।"
            },
            {
                "q": "डिलीवरी में कितना समय लगता है?",
                "a": "ऑर्डर पुष्टि के 3 से 5 कार्य दिवसों के भीतर सुरक्षित रूप से आपके घर पर डिलीवर कर दिया जाता है।"
            },
            {
                "q": "क्या इन सप्लीमेंट्स के साथ डॉक्टर द्वारा चल रही नियमित दवाएं बंद करनी होंगी? (महत्वपूर्ण डिस्क्लेमर)",
                "a": "बिल्कुल नहीं! अपने डॉक्टर द्वारा चल रही किसी भी नियमित या एलोपैथिक दवा को बिना डॉक्टरी सलाह के कभी बंद न करें। यह प्रमाणित आयुर्वेदिक न्यूट्रास्युटिकल व आहार पूरक उत्पाद हैं जो शरीर के प्राकृतिक बचाव (Preventive Wellness) के लिए हैं, यह कोई मेडिकल दवा या प्रिस्क्रिप्शन नहीं हैं। आरोग्यम केवल स्वास्थ्य शिक्षा व परामर्श मंच है।"
            }
        ],
        "ladder_header": null,
        "career_ladder": [],
        "health_diseases": [
            {
                "id": "DIS_HEART",
                "name": "क्या आपको दिल / हार्ट की समस्या, धमनियों में ब्लॉकेज या बीपी है?",
                "badge": "हार्ट सुरक्षा व बीपी",
                "color": "#dc2626",
                "bg": "#fee2e2",
                "icon": "❤️",
                "image": "/images/banners/health-banner.jpeg",
                "description": "कम उम्र में हार्ट अटैक का सच, धमनियों (Arteries) में प्लाक ब्लॉकेज, रेस्टिंग हार्ट रेट (RHR) और बीपी व कोलेस्ट्रॉल का प्राकृतिक निवारण।",
                "solution": "हार्ट केयर समाधान व डाइट चार्ट देखें",
                "action_link": "/health/heart-care.html"
            },
            {
                "id": "DIS_DIABETES",
                "name": "क्या आप बढ़े हुए ब्लड शुगर, इंसुलिन रेजिस्टेंस या डायबिटीज से परेशान हैं?",
                "badge": "शुगर व पैंक्रियाज",
                "color": "#2563eb",
                "bg": "#dbeafe",
                "icon": "🩸",
                "image": "/images/banners/health-diabetes.jpg",
                "description": "फास्टिंग व PP शुगर का प्राकृतिक संतुलन, इंसुलिन संवेदनशीलता सुधार और जामुन-करेला अर्क युक्त वैज्ञानिक आहार प्रोटोकॉल।",
                "solution": "डायबिटीज समाधान व डाइट चार्ट देखें",
                "action_link": "/health/diabetes.html"
            },
            {
                "id": "DIS_JOINT",
                "name": "क्या आपको घुटनों में दर्द, कट-कट की आवाज, ग्रीस की कमी या गठिया है?",
                "badge": "कार्टिलेज व गठिया",
                "color": "#16a34a",
                "bg": "#dcfce7",
                "icon": "🦴",
                "image": "/images/banners/health-joint-care.jpg",
                "description": "घुटनों का सायनोवियल फ्लूइड (ग्रीस) बढ़ाएं, यूरिक एसिड नियंत्रित करें, जोड़ों की सूजन मिटाएं और बिना ऑपरेशन चलने की क्षमता पाएं।",
                "solution": "ज्वाइंट केयर समाधान व थेरेपी देखें",
                "action_link": "/health/joint-care.html"
            },
            {
                "id": "DIS_LIVER",
                "name": "क्या आपको फैटी लिवर, एसजीओटी/एसजीपीटी वृद्धि या पाचन की कमजोरी है?",
                "badge": "फैटी लिवर व डिटॉक्स",
                "color": "#d97706",
                "bg": "#fef3c7",
                "icon": "🧬",
                "image": "/images/banners/og_image-health-og-676433-sb3k.webp",
                "description": "फैटी लिवर ग्रेड 1-3 रिवर्सल, सिरोसिस से बचाव, बिलीरुबिन संतुलन, कुटकी-कालमेघ अर्क व 16 घंटे की ऑटोफैगी डिटॉक्स गाइड।",
                "solution": "लिवर डिटॉक्स समाधान व डाइट चार्ट देखें",
                "action_link": "/health/liver-care.html"
            },
            {
                "id": "DIS_THYROID",
                "name": "क्या आप थायरॉइड (TSH), अचानक वजन बढ़ने या सुस्ती-थकान से परेशान हैं?",
                "badge": "थायरॉइड व हॉर्मोन",
                "color": "#7c3aed",
                "bg": "#ede9fe",
                "icon": "🦋",
                "image": "/images/banners/health_card-2-585308-wpfz.webp",
                "description": "हाइपो व हाइपर थायरॉइड का प्राकृतिक संतुलन, लिवर-थायरॉइड T4 to T3 कन्वर्जन और सेलेनियम युक्त विशेष आहार प्रोटोकॉल।",
                "solution": "थायरॉइड संतुलन समाधान व गाइड देखें",
                "action_link": "/health/thyroid-care.html"
            },
            {
                "id": "DIS_WEIGHT",
                "name": "क्या आप पेट की जिद्दी चर्बी, बढ़ते वजन या धीमे मेटाबॉलिज्म से परेशान हैं?",
                "badge": "मेटाबॉलिज्म व फैट बर्न",
                "color": "#ea580c",
                "bg": "#ffedd5",
                "icon": "⚡",
                "image": "/images/banners/health-weight-loss.jpg",
                "description": "बिना कमजोरी या भूखे रहे जिद्दी बेली फैट घटाएं, मेटाबॉलिज्म तेज करें और वैज्ञानिक गार्सिनिया-कंबोजिया आहार गाइड पाएं।",
                "solution": "वेट लॉस डाइट चार्ट व फार्मूला देखें",
                "action_link": "/health/weight-loss.html"
            },
            {
                "id": "DIS_HAIR",
                "name": "क्या आपके बाल तेजी से झड़ रहे हैं, पतले हो रहे हैं या डैंड्रफ से परेशान हैं?",
                "badge": "हेयर रीग्रोथ व डैंड्रफ",
                "color": "#0d9488",
                "bg": "#ccfbf1",
                "icon": "💇‍♀️",
                "image": "/images/banners/health-hair-care.jpg",
                "description": "स्कैल्प पोषण, बालों की जड़ों को मजबूती, प्राकृतिक DHT ब्लॉकर हर्ब्स और आंवला-भृंगराज युक्त प्राकृतिक रीग्रोथ थेरेपी।",
                "solution": "हेयर केयर समाधान व थेरेपी देखें",
                "action_link": "/health/hair-care.html"
            },
            {
                "id": "DIS_WOMEN",
                "name": "क्या आप PCOD/PCOS, अनियमित पीरियड्स, हार्मोनल असंतुलन या कमजोरी से परेशान हैं?",
                "badge": "PCOD व महिला स्वास्थ्य",
                "color": "#db2777",
                "bg": "#fce7f3",
                "icon": "🌸",
                "image": "/images/banners/hero_slide-2-femail-337594-jp9b.webp",
                "description": "शतावरी, अशोकारिष्ट व लोध्र द्वारा सुरक्षित आयुर्वेदिक संतुलन, अंडाशय स्वास्थ्य और प्राकृतिक हीमोग्लोबिन सुधार।",
                "solution": "महिला स्वास्थ्य समाधान व गाइड देखें",
                "action_link": "/health/womens-care.html"
            },
            {
                "id": "DIS_DENTAL",
                "name": "क्या आपको दांतों में ठंडा-गर्म पानी, पायरिया, मसूड़ों से खून या कैविटी है?",
                "badge": "फ्लोराइड-फ्री दंत सुरक्षा",
                "color": "#0891b2",
                "bg": "#cffafe",
                "icon": "🦷",
                "image": "/images/banners/health-banner.jpeg",
                "description": "बाजार के हानिकारक फ्लोराइड टूथपेस्ट का सच, मुंह के छाले, इनेमल सुरक्षा और नीम-लौंग-बबूल युक्त प्राकृतिक हर्बल मंजन।",
                "solution": "दंत सुरक्षा समाधान व गाइड देखें",
                "action_link": "/health/dental-care.html"
            },
            {
                "id": "DIS_SEXUAL",
                "name": "क्या आप नसों की कमजोरी, थकान, लो टेस्टोस्टेरोन या पौरुष शक्ति की कमी महसूस कर रहे हैं?",
                "badge": "पौरुष शक्ति व वाइटैलिटी",
                "color": "#b45309",
                "bg": "#fef3c7",
                "icon": "⚡",
                "image": "/images/banners/health-banner.jpeg",
                "description": "अश्वगंधा, गोखरू, सफेद मूसली व शुद्ध शिलाजीत द्वारा नसों की मजबूती, टेस्टोस्टेरोन वृद्धि और प्राकृतिक ऊर्जा पुनर्जीवन।",
                "solution": "पौरुष स्वास्थ्य समाधान व प्रोटोकॉल देखें",
                "action_link": "/health/sexual-wellness.html"
            },
            {
                "id": "DIS_SKIN",
                "name": "क्या आप चेहरे के मुंहासे, काले धब्बे, झाइयों (Melasma) या डल स्किन से परेशान हैं?",
                "badge": "स्किन ग्लो व पिग्मेंटेशन",
                "color": "#e11d48",
                "bg": "#ffe4e6",
                "icon": "✨",
                "image": "/images/banners/hero_slide-skine-1-357718-xc8p.webp",
                "description": "अंदरूनी रक्त शोधन, कोलेजन बूस्ट, हर्बल एंटी-पिग्मेंटेशन अर्क और 100% केमिकल मुक्त प्राकृतिक त्वचा निखार।",
                "solution": "स्किन केयर समाधान व डाइट देखें",
                "action_link": "/health/skin-care.html"
            },
            {
                "id": "DIS_KIDS",
                "name": "क्या आपका बच्चा बार-बार बीमार पड़ता है, भूख कम लगती है या याददाश्त कमजोर है?",
                "badge": "बाल पोषण व मेमोरी",
                "color": "#0284c7",
                "bg": "#e0f2fe",
                "icon": "🧸",
                "image": "/images/banners/health-banner.jpeg",
                "description": "ब्राह्मी व शंखपुष्पी युक्त शुद्ध पोषण, शारीरिक वृद्धि, मजबूत रोग प्रतिरोधक क्षमता व एकाग्रता विकास।",
                "solution": "किड्स पोषण समाधान व गाइड देखें",
                "action_link": "/health/kids-care.html"
            },
            {
                "id": "DIS_HOME",
                "name": "क्या आप घर में हानिकारक केमिकल डिटर्जेंट व सब्जियों पर पेस्टिसाइड टॉक्सिन से बचना चाहते हैं?",
                "badge": "केमिकल मुक्त घर",
                "color": "#059669",
                "bg": "#d1fae5",
                "icon": "🏡",
                "image": "/images/banners/health-banner.jpeg",
                "description": "सब्जियों से कीटनाशक हटाने, बर्तनों व कपड़ों को हानिकारक केमिकल से सुरक्षित रखने की 100% इको-फ्रेंडली गाइड।",
                "solution": "टॉक्सिन-फ्री होम केयर गाइड देखें",
                "action_link": "/health/home-care.html"
            }
        ],
        "crops": [
            {
                "id": "CROP001",
                "name": "सोयाबीन (Soybean)",
                "season": "खरीफ फसल",
                "image": "/images/crops/soyabeen.jpeg",
                "badge": "प्रमुख तिलहन",
                "color": "#3b82f6",
                "mainIssues": "गर्डल बीटल, पीला मोज़ेक वायरस, तना मक्खी व सेमीलूपर",
                "solution": "बीज उपचार, सही समय पर कीटनाशक-फफूंदनाशक स्प्रे और पोटाश-बोरोन पोषण प्रबंधन।"
            },
            {
                "id": "CROP002",
                "name": "धान / चावल (Paddy)",
                "season": "खरीफ / रबी",
                "image": "/images/crops/paddy.jpeg",
                "badge": "अन्नदाता फसल",
                "color": "#8b5cf6",
                "mainIssues": "ब्लास्ट (झुलसा), तना छेदक, भूरा माहू (BPH), शीथ ब्लाइट",
                "solution": "ट्राइसाइक्लाजोल व नीम ऑयल स्प्रे, जिंक सल्फेट प्रयोग और जल स्तर प्रबंधन तालिका।"
            },
            {
                "id": "CROP003",
                "name": "गेहूं (Wheat)",
                "season": "रबी फसल",
                "image": "/images/crops/wheat.jpeg",
                "badge": "मुख्य खाद्यान्न",
                "color": "#6366f1",
                "mainIssues": "पीला व भूरा रतुआ (Rust), दीमक, करनाल बंट, दाने का छोटा रहना",
                "solution": "प्रोपिकोनाजोल स्प्रे, कल्ले बढ़ाते समय नैनो यूरिया व ह्यूमिक एसिड का वैज्ञानिक प्रयोग।"
            },
            {
                "id": "CROP004",
                "name": "कपास / नरमा (Cotton)",
                "season": "खरीफ व जायद",
                "image": "/images/banners/hero-banner-1.jpeg",
                "badge": "सफेद सोना",
                "color": "#0ea5e9",
                "mainIssues": "गुलाबी सुंडी (Pink Bollworm), सफेद मक्खी, पत्ती मरोड़ वायरस",
                "solution": "फेरोमोन ट्रैप, प्रोफेनोफॉस स्प्रे और बोरॉन-कैल्शियम से टिंडे झड़ने की रोकथाम।"
            },
            {
                "id": "CROP005",
                "name": "मक्का (Maize)",
                "season": "खरीफ / जायद",
                "image": "/images/crops/maize.jpeg",
                "badge": "अनाज व चारा",
                "color": "#06b6d4",
                "mainIssues": "फॉल आर्मीवर्म (सैनिक कीट), तना छेदक, भुट्टे में दाने न भरना",
                "solution": "एमामेक्टिन बेंजोएट या कोराजन का सटीक छिड़काव व दानेदार कीटनाशक का पोंगे में प्रयोग।"
            },
            {
                "id": "CROP006",
                "name": "सब्जियां, मिर्च व टमाटर",
                "season": "बारहमासी",
                "image": "/images/crops/vegetables.jpeg",
                "badge": "नकदी फसल",
                "color": "#10b981",
                "mainIssues": "मिर्च में चुर्रा-मुर्रा (Leaf Curl), फल छेदक, उकठा रोग व झुलसा",
                "solution": "ब्लू-येलो स्टिकी ट्रैप, एसिटामिप्रिड + नीम तेल स्प्रे व ट्राइकोडर्मा विरिडी।"
            }
        ],
        "pashu_cards": [
            {
                "id": "PASHU001",
                "name": "गाय - दुग्ध वृद्धि व पोषण",
                "category": "गाय पालन (Cow Care)",
                "icon": "🐄",
                "badge": "1-2L दूध वृद्धि",
                "image": "/images/banners/pashu-cow-care.jpg",
                "mainIssues": "दूध उत्पादन में कमी, समय पर गाभिन न होना, कैल्शियम व मिनरल की कमी",
                "solution": "आयुर्वेदिक मिनरल मिक्सचर (CFL), प्रोबायोटिक फीड सप्लीमेंट और संतुलित आहार तालिका।"
            },
            {
                "id": "PASHU002",
                "name": "भैंस - FAT% व SNF वृद्धि",
                "category": "भैंस पालन (Buffalo Care)",
                "icon": "🐃",
                "badge": "FAT 8% तक",
                "image": "/images/banners/pashu-palan-banner.jpg",
                "mainIssues": "दूध में फैट (FAT) कम आना, गर्मी में हांफना व सुस्ती, बांझपन",
                "solution": "बायपास फैट, रुमेन बफर और हर्बल पाचक चूर्ण द्वारा दूध में गाढ़ापन और उच्चतम फैट प्रतिशत।"
            },
            {
                "id": "PASHU003",
                "name": "बकरी पालन - वजन वृद्धि",
                "category": "बकरी पालन (Goat Farming)",
                "icon": "🐐",
                "badge": "उच्च मुनाफा",
                "image": "/images/banners/pashu-goat-care.jpg",
                "mainIssues": "बच्चों में दस्त व निमोनिया, वजन धीमी गति से बढ़ना, पेट के कीड़े",
                "solution": "नियमित डीवर्मिंग (कृमिनाशक), प्रोटीन युक्त दाना मिश्रण और ग्रोथ प्रमोटर सप्लीमेंट्स।"
            },
            {
                "id": "PASHU004",
                "name": "पशुओं में थनैला व पाचन रोग",
                "category": "रोग नियंत्रण व प्राथमिक उपचार",
                "icon": "🩺",
                "badge": "100% सुरक्षा",
                "image": "/images/banners/pashu-palan-banner.jpg",
                "mainIssues": "थनैला (Mastitis), अयन में सूजन, छेछड़े आना, आफरा (गैस) व अपच",
                "solution": "पोटेशियम परमैंगनेट से अयन की सफाई, एंटी-मैस्टाइटिस हर्बल स्प्रे व हींग-अजवाइन पाचक काढ़ा।"
            }
        ],
        "products": [
            {
                "id": "ns_prod_03157",
                "title": "Klearkof Cough Remedy 100 MLT",
                "name": "Klearkof Cough Remedy 100 MLT",
                "description": "खांसी व सर्दी से राहत: यह मौसमी खांसी, जुकाम, फ्लू और श्वसन संबंधी समस्याओं से लड़ने के लिए एक प्रभावी आयुर्वेदिक प्रोप्राइटरी दवा है।   विशेष गुण: यह शुगर-फ्री और कम कैलोरी वाला सिरप है, जो बिना सुस्ती (Drowsiness) लाए गले की खराश और कफ से राहत दिलाता है।",
                "image": "/images/products/product-klearkof-cough-rem-349961-9yml.webp",
                "mrp": 210,
                "price": 210,
                "discount_pct": 0,
                "pack_size": "100 ml",
                "dose": "वयस्कों के लिए: 10 मिली सिरप दिन में 3 बार।   बच्चों के लिए (5 वर्ष से अधिक): 5 मिली सिरप दिन में 3 बार (या चिकित्सक के निर्देशानुसार)।  ",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_prod_66758",
                "title": "Klear Cdt Acidity Remedy 100 MLT",
                "name": "Klear Cdt Acidity Remedy 100 MLT",
                "description": "एसिडिटी से राहत: यह क्रोनिक (पुरानी) एसिडिटी, सीने की जलन और पेट की गैस से राहत दिलाने वाली एक आयुर्वेदिक प्रोप्राइटरी दवा है।   विशेष गुण: यह शुगर-फ्री, कम कैलोरी वाली सिरप है जिसका कोई चाक जैसा (Chalky) स्वाद नहीं होता और यह कब्ज नहीं करती। ",
                "image": "/images/products/product-klear-cdt-acidity--243974-bozj.webp",
                "mrp": 210,
                "price": 210,
                "discount_pct": 0,
                "pack_size": "100 ml",
                "dose": "वयस्कों के लिए: 10 मिली सिरप दिन में 3 बार (या चिकित्सक के निर्देशानुसार) लें।   बच्चों के लिए (5 वर्ष से अधिक): 5 मिली सिरप दिन में 3 बार या डॉक्टर की सलाह के अनुसार दें।   ",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_prod_56695",
                "title": "Blood Detox 30 NOS",
                "name": "Blood Detox 30 NOS",
                "description": "रक्त शोधन (Blood Purification): यह शरीर से हानिकारक टॉक्सिन्स (विषाक्त पदार्थों) को बाहर निकालकर खून को प्राकृतिक रूप से साफ करने में मदद करता है।\n\nत्वचा की चमक व सेहत: यह खून की शुद्धि के जरिए मुंहासों, दाग-धब्बों को दूर करता है और त्वचा को स्वस्थ व चमकदार बनाता है।",
                "image": "/images/products/product-blood-detox-30-nos-107334-rozt.webp",
                "mrp": 400,
                "price": 400,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "मात्रा व तरीका: 1 कैप्सूल दिन में दो बार (या पैकेजिंग/चिकित्सक के निर्देशानुसार) भोजन के बाद पानी के साथ लें।\n\nनियमित सेवन: बेहतर और लंबे समय तक साफ-सुथरी त्वचा व सेहत के लिए कोर्स के अनुसार इसका नियमित सेवन करें।",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_prod_32472",
                "title": "Omega Triple Strength 30 NOS",
                "name": "Omega Triple Strength 30 NOS",
                "description": "हार्ट और ब्रेन हेल्थ: यह हृदय को स्वस्थ रखने, कोलेस्ट्रॉल को नियंत्रित करने और मस्तिष्क (Brain) की कार्यप्रणाली व याददाश्त को बेहतर बनाने में सहायक है।\n\nजोड़ों और आँखों की सेहत: यह जोड़ों के लचीलेपन और गतिशीलता (Mobility) को बनाए रखता है तथा आँखों की रोशनी और त्वचा की नमी के लिए फायदेमंद है।",
                "image": "/images/products/product-omega-triple-stren-050587-qf16.webp",
                "mrp": 600,
                "price": 600,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "मात्रा व तरीका: 1 कैप्सूल दिन में एक या दो बार (या पैकेजिंग/चिकित्सक के निर्देशानुसार) भोजन के बाद पानी के साथ लें।\n\nनियमित सेवन: स्वास्थ्य के बेहतर परिणामों के लिए इसे प्रतिदिन नियमित रूप से लें।",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_prod_68977",
                "title": "Multi Vitamin For Women 30 NOS",
                "name": "Multi Vitamin For Women 30 NOS",
                "description": "दैनिक पोषण व ऊर्जा: यह महिलाओं की दैनिक पोषण संबंधी ज़रूरतों को पूरा करता है, जिससे पूरे दिन शरीर में ऊर्जा बनी रहती है और थकान कम होती है।\n\nत्वचा, बाल व हड्डियाँ: यह महिलाओं की रोग प्रतिरोधक क्षमता (Immunity) को मजबूत बनाने के साथ-साथ स्वस्थ त्वचा, मजबूत बालों और हड्डियों के विकास में मदद करता है।",
                "image": "/images/products/product-------------new-pr-824493-y893.webp",
                "mrp": 375,
                "price": 375,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "मात्रा व तरीका: 1 टैबलेट/कैप्सूल दिन में एक या दो बार (या पैकेजिंग के निर्देशों के अनुसार) भोजन के बाद पानी के साथ लें।\n\nनियमित सेवन: बेहतर और लंबे समय तक स्वस्थ परिणामों के लिए इसका नियमित उपयोग करें।",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_prod_56442",
                "title": "Multi Vitamin For Men 30 NOS",
                "name": "Multi Vitamin For Men 30 NOS",
                "description": "पुरुषों के लिए दैनिक ऊर्जा: यह पुरुषों की शारीरिक और मानसिक ऊर्जा, स्टैमिना तथा थकान को दूर करने के लिए तैयार किया गया है।\n\nरोग प्रतिरोधक क्षमता व फिटनेस: यह शरीर की इम्युनिटी (रोग प्रतिरोधक क्षमता) को मजबूत करता है और मांसपेशियों के स्वस्थ विकास व मेटाबॉलिज्म में मदद करता है।",
                "image": "/images/products/product-multi-vitamin-for--705279-tr2v.webp",
                "mrp": 375,
                "price": 375,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "मात्रा व तरीका: 1 टैबलेट/कैप्सूल दिन में एक या दो बार (या पैकेजिंग/चिकित्सक के निर्देशानुसार) भोजन के बाद पानी के साथ लें।\n\nनियमित सेवन: बेहतरीन परिणामों के लिए इसे प्रतिदिन नियमित रूप से लें।",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_prod_40011",
                "title": "Women'S Wellness 30 NOS",
                "name": "Women'S Wellness 30 NOS",
                "description": "महिलाओं के लिए विशेष पोषण: यह महिलाओं के शरीर की आंतरिक और जटिल शारीरिक आवश्यकताओं को पूरा करने के लिए तैयार किया गया एक बेहतरीन न्यूट्रास्युटिकल उत्पाद है।   हार्मोनल संतुलन व स्वास्थ्य: यह हॉर्मोन्स को संतुलित रखने, पीरियड्स की अनियमितता को दूर करने तथा त्वचा, बाल और नाखूनों की सेहत में सुधार करता है।  ",
                "image": "/images/products/product-women-s-wellness-3-603217-b863.webp",
                "mrp": 600,
                "price": 600,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "मात्रा व तरीका: 1 टैबलेट या कैप्सूल दिन में दो बार (या चिकित्सक के निर्देशानुसार) भोजन के बाद हल्के गर्म पानी या दूध के साथ लें।   नियमित सेवन: बेहतर और स्थायी परिणामों के लिए इसका नियमित उपयोग किया जाना चाहिए।",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_prod_85933",
                "title": "Nutriliver 30 NOS",
                "name": "Nutriliver 30 NOS",
                "description": "उत्पाद का विस्तृत विवरण व मुख्य लाभयकृत की सुरक्षा: यह लिवर के स्वस्थ कामकाज को बनाए रखने और लिवर की कोशिकाओं को नुकसान से बचाने में मदद करता है।\n\nडिटॉक्सिफिकेशन: शरीर और लिवर से हानिकारक टॉक्सिन्स को बाहर निकालकर प्राकृतिक रूप से डिटॉक्स करने में सहायक है।\n\n2. मुख्य घटक (Ingredients)\nहर्ब एक्सट्रैक्ट्स: इसमें कुटकी, कालमेघ, भृंगराज और पुनर्नवा जैसी लिवर-सुरक्षात्मक जड़ी-बूटियाँ शामिल हैं।\n\nएंटीऑक्सीडेंट्स व विटामिन्स: लिवर की कोशिकाओं की मरम्मत और ऊर्जा स्तर को बनाए रखने के लिए पोषक तत्व।...",
                "image": "/images/products/product-nutriliver-30-nos-446989-trp1.webp",
                "mrp": 450,
                "price": 450,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "मात्रा व तरीका: 1 कैप्सूल दिन में दो बार (या चिकित्सक के निर्देशानुसार) भोजन के बाद लें।\n\nनियमित सेवन: बेहतर और लंबे परिणामों के लिए इसे पानी के साथ नियमित रूप से लें।",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_prod_47328",
                "title": "Naturamore Pre Meal Nutrition 200 Gm 200 GMS",
                "name": "Naturamore Pre Meal Nutrition 200 Gm 200 GMS",
                "description": "Naturamore Pre-Meal Nutrition एक उत्कृष्ट न्यूट्रास्युटिकल (Nutraceutical) प्रोडक्ट है, जिसे भोजन से पहले लेने के लिए डिज़ाइन किया गया है। यह शरीर की पाचन शक्ति और भोजन से पोषक तत्वों (Nutrients) को अवशोषित करने की क्षमता को बेहतर बनाता है।",
                "image": "/images/products/product-naturamore-pre-mea-124648-myf1.webp",
                "mrp": 335,
                "price": 335,
                "discount_pct": 0,
                "pack_size": "200 gm",
                "dose": "10 GM  PAR DAY KHANE SE PAHLE ",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_plus",
                "title": "Naturamore Active Chocolate Flavour 400 GMS | MRP : ₹ 1450.00 |",
                "name": "Naturamore Active Chocolate Flavour 400 GMS | MRP : ₹ 1450.00 |",
                "description": "13 विटामिन्स, 10 मिनरल्स, 5 सप्लीमेंट्री प्रोटीन्स और ओमेगा 3 DHA युक्त सम्पूर्ण स्वास्थ्य टॉनिक।",
                "image": "/images/products/product-naturamore-active--589353-0lfo.webp",
                "mrp": 1425,
                "price": 1425,
                "discount_pct": 0,
                "pack_size": "400 gm",
                "dose": "1 चम्मच (10-15 ग्राम) दिन में 2 बार गुनगुने दूध या पानी के साथ भोजन के बाद।",
                "badge": "❤️ संपूर्ण परिवार पोषण",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_vanilla",
                "title": "Naturamore Original Vanilla Flavour 400 GMS ",
                "name": "Naturamore Original Vanilla Flavour 400 GMS ",
                "description": "स्वादिष्ट वैनिला फ्लेवर में व्हे प्रोटीन, सोया प्रोटीन व एलोवेरा का शक्तिवर्धक प्राकृतिक योग।",
                "image": "/images/products/product-naturamore-origina-711440-v0ra.webp",
                "mrp": 1425,
                "price": 1425,
                "discount_pct": 0,
                "pack_size": "400 gm",
                "dose": "1 चम्मच (10-15 ग्राम) सुबह और शाम दूध या पानी के साथ।",
                "badge": "🥛 प्रोटीन व इम्युनिटी बूस्टर",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_joint",
                "title": " Joint Care New 30 NOS",
                "name": " Joint Care New 30 NOS",
                "description": "हर्बल ग्लूकोसामाइन, गुग्गुल, शल्लाकी व रास्ना से घुटनों की ग्रीस और कार्टिलेज का पुनर्निर्माण। सूजन व दर्द में आराम।",
                "image": "/images/products/product--joint-care-new-30-770549-y5ld.webp",
                "mrp": 450,
                "price": 450,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "1 कैप्सूल सुबह व 1 शाम भोजन के आधे घंटे बाद गुनगुने पानी के साथ।",
                "badge": "🦴 जोड़ों का दर्द व कार्टिलेज",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_sugar",
                "title": "नेचुरामोरे लाइफस्टाइल प्लस (Lifestyle Plus Capsules)",
                "name": "नेचुरामोरे लाइफस्टाइल प्लस (Lifestyle Plus Capsules)",
                "description": "करेला, जामुन बीज, गुड़मार और विजयसार से पैंक्रियाज को जाग्रत कर प्राकृतिक इंसुलिन संतुलन बनाता है।",
                "image": "/images/products/product--------------------836232-cht7.webp",
                "mrp": 450,
                "price": 450,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "1 कैप्सूल सुबह और 1 शाम भोजन से 30 मिनट पहले पानी के साथ।",
                "badge": "🩺 ब्लड शुगर व डायबिटीज संतुलन",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_heart",
                "title": "नेचुरामोरे हार्ट केयर (Nutri Heart Capsules)",
                "name": "नेचुरामोरे हार्ट केयर (Nutri Heart Capsules)",
                "description": "अर्जुन छाल, लहसुन अर्क और गुग्गुल से धमनियों में जमा कोलेस्ट्रॉल साफ और सामान्य रक्तचाप।",
                "image": "/images/products/product--------------------880009-w0ip.webp",
                "mrp": 450,
                "price": 450,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "1 कैप्सूल दिन में 2 बार भोजन के बाद गुनगुने पानी से।",
                "badge": "🫀 कोलेस्ट्रॉल व स्वस्थ हृदय",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_detox",
                "title": "नेचुरामोरे ईज़ी डिटॉक्स (Easy Detox Tablets)",
                "name": "नेचुरामोरे ईज़ी डिटॉक्स (Easy Detox Tablets)",
                "description": "त्रिफला, सनाय व कालमेघ से कब्ज, खट्टी डकारें, गैस व फैटी लिवर की समस्या से 100% राहत।",
                "image": "/images/products/product--------------------929114-1dtr.webp",
                "mrp": 800,
                "price": 800,
                "discount_pct": 0,
                "pack_size": "30 गोलियां",
                "dose": "1 या 2 टैबलेट रात को सोने से पहले गुनगुने पानी के साथ।",
                "badge": "🌿 आंतों की सफाई व लिवर डिटॉक्स",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_women",
                "title": "नेचुरामोरे फॉर विमेन (Naturamore Women 400g)",
                "name": "नेचुरामोरे फॉर विमेन (Naturamore Women 400g)",
                "description": "शतावरी, अशोका, लोध्र और आयरन युक्त पोषण। अनियमित माहवारी, कमर दर्द, कमजोरी व PCOD में लाभकारी।",
                "image": "/images/products/product--------------------009008-7r2u.webp",
                "mrp": 1425,
                "price": 1425,
                "discount_pct": 0,
                "pack_size": "400 gm",
                "dose": "1 चम्मच (10-15 ग्राम) दिन में 2 बार गुनगुने दूध में मिलाकर लें।",
                "badge": "🌸 महिला स्वास्थ्य व हार्मोनल संतुलन",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_men",
                "title": "नेचुरामोरे मेन्स वेलनेस (Men's Wellness Capsules)",
                "name": "नेचुरामोरे मेन्स वेलनेस (Men's Wellness Capsules)",
                "description": "अश्वगंधा, जिनसेंग, गोक्षुर, कौंच बीज व सफेद मूसली से प्राकृतिक ऊर्जा, स्टैमिना और आत्मविश्वास।",
                "image": "/images/products/product--------------------051545-547x.webp",
                "mrp": 620,
                "price": 620,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "1 कैप्सूल रात को भोजन के बाद गुनगुने दूध या पानी के साथ।",
                "badge": "⚡ पौरुष शक्ति, स्टैमिना व टेस्टोस्टेरोन",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "id": "ns_health_kids",
                "title": "नेचुरामोरे फॉर किड्स (Naturamore Kids 400g)",
                "name": "नेचुरामोरे फॉर किड्स (Naturamore Kids 400g)",
                "description": "ब्राह्मी, शंखपुष्पी व ओमेगा-3 DHA चॉकलेट कुकी फ्लेवर में। हाइट ग्रोथ, मजबूत हड्डियां और तेज याददाश्त।",
                "image": "/images/products/product--------------------101309-53ll.webp",
                "mrp": 1225,
                "price": 1225,
                "discount_pct": 0,
                "pack_size": "400 gm",
                "dose": "1 छोटा चम्मच (10 ग्राम) दिन में एक बार दूध में मिलाकर (4 वर्ष से ऊपर के बच्चों के लिए)।",
                "badge": "🧒 बच्चों की लंबाई व तेज दिमाग",
                "whatsapp_link": "https://wa.me/917974422572"
            }
        ],
        "page_kpi_sections": [],
        "clinical_breakdown": {
            "badge_text": "🔬 वैज्ञानिक विश्लेषण",
            "main_title": "",
            "subtitle": "",
            "cards": [
                {
                    "id": "CB_1790847009385_rl59",
                    "title": "❓ कारण (Causes)",
                    "badge": "",
                    "color": "#2563eb",
                    "image": "",
                    "points": [],
                    "remedy": null,
                    "whatsapp_btn": null,
                    "catalog_btn": null
                },
                {
                    "id": "CB_1790847009385_mwdr",
                    "title": "⚠️ मुख्य लक्षण (Symptoms)",
                    "badge": "",
                    "color": "#2563eb",
                    "image": "",
                    "points": [],
                    "remedy": null,
                    "whatsapp_btn": null,
                    "catalog_btn": null
                },
                {
                    "id": "CB_1790847009385_htpv",
                    "title": "🚨 साइड इफेक्ट्स व खतरे (Risks)",
                    "badge": "",
                    "color": "#dc2626",
                    "image": "",
                    "points": [],
                    "remedy": null,
                    "whatsapp_btn": null,
                    "catalog_btn": null
                }
            ]
        },
        "admin_edited": 1790847421624,
        "netsurf_plan": null,
        "diet_exercise": null,
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे स्वास्थ्य समस्याओं के बारे में परामर्श चाहिए।"
        }
    },
    {
        "id": "page_pashu",
        "slug": "pashu-palan",
        "name": "🐄 पशु पालन व दुग्ध संवर्धन हब (Pashu Palan Hub)",
        "url": "/pashu-palan.html",
        "category": "Agriculture",
        "status": "active",
        "theme_primary": "#0284c7",
        "theme_dark": "#075985",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🐄 10,000+ पशुपालकों का भरोसा | थनैला मुक्ति, दूध व फैट वृद्धि के 100% सफल फॉर्मूले",
        "hero_slides": [
            {
                "image": "/images/banners/pashu-palan-banner.jpg",
                "tag": "🐄 PASHU PALAN SPECIAL",
                "title": "पशु पालन, पोषण व दुग्ध संवर्धन हब",
                "subtitle": "गाय-भैंस में थनैला रोग, दूध व फैट वृद्धि, बांझपन और आफरा का 100% सफल निवारण",
                "cta_text": "🐄 समाधान देखें",
                "cta_link": "#problems-matrix",
                "cta_secondary_text": "📦 CFL ऑर्डर करें",
                "cta_secondary_link": "#products-cattle"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_reviews",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-glass-water-droplet",
                "title": "1-2L दूध वृद्धि",
                "desc": "CFL मिनरल मिक्सचर व बायपास फैट"
            },
            {
                "icon": "fa-shield-virus",
                "title": "थनैला से सुरक्षा",
                "desc": "एंटीसेप्टिक व प्राकृतिक हर्बल अर्क"
            },
            {
                "icon": "fa-cow",
                "title": "प्रजनन स्वास्थ्य",
                "desc": "समय पर हीट में आना व गर्भधारण"
            }
        ],
        "videos": [],
        "marketing_cards": [],
        "reviews": [
            {
                "name": "भंवरलाल चौधरी",
                "location": "नागौर, राजस्थान",
                "rating": 5,
                "comment": "CFL मिनरल मिक्सचर देने के 15 दिन बाद ही मेरी भैंस का फैट 6 से बढ़कर 7.5 हो गया।"
            }
        ],
        "faqs": [
            {
                "q": "क्या CFL मिनरल मिक्सचर सभी पशुओं को दिया जा सकता है?",
                "a": "हाँ, गाय, भैंस और बकरियों के लिए यह अत्यंत लाभकारी है।"
            }
        ],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "राम राम, मुझे पशुओं के स्वास्थ्य व दुग्ध वृद्धि के बारे में जानकारी चाहिए।"
        },
        "audio_title": "पशु पालन व दुग्ध संवर्धन हब",
        "audio_script": "राम राम {name} जी! आरोग्यम पशु पालन केंद्र में आपका स्वागत है। यहाँ गाय-भैंस में थनैला रोग, दूध व फैट बढ़ाने के फॉर्मूले, बांझपन और पाचन समस्याओं का 100% सफल समाधान मिलेगा।",
        "products": [
            {
                "id": "PAS001",
                "name": "CFL Mineral Feed (1kg)",
                "price": 650,
                "mrp": 650,
                "badge": "दुग्ध वृद्धि बूस्टर",
                "description": "बायपास प्रोटीन, चेलेटेड मिनरल्स व प्रोबायोटिक्स युक्त। 7 दिन में दूध और फैट में अचूक सुधार लाता है।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            },
            {
                "id": "PAS002",
                "name": "Mastitis Shield Care Kit",
                "price": 850,
                "mrp": 850,
                "badge": "थनैला रक्षक",
                "description": "अयन की सूजन, गांठ व दूध में छीछड़ों को दूर करने वाली 100% सुरक्षित आयुर्वेदिक एंटी-इंफ्लेमेटरी किट।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            },
            {
                "id": "PAS003",
                "name": "Doodh Dhara High-Cal (1L)",
                "price": 450,
                "mrp": 450,
                "badge": "लिक्विड कैल्शियम",
                "description": "विटामिन D3, B12 व बायोटीन युक्त बायो-अवेलेबल कैल्शियम। ब्यात के बाद मिल्क फीवर से बचाता है।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            },
            {
                "id": "PAS004",
                "name": "Uterus Tone Cleanser (500ml)",
                "price": 550,
                "mrp": 550,
                "badge": "बांझपन निवारक",
                "description": "बच्चेदानी की गंदगी साफ कर समय पर शुद्ध हीट में लाता है और गर्भ ठहरने की संभावना 90% बढ़ाता है।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            }
        ]
    },
    {
        "id": "page_ebook_store",
        "slug": "ebook",
        "name": "📚 ई-बुक स्टोर (eBook Store Marketplace)",
        "url": "/ebooks/ebook.html",
        "category": "eBooks",
        "status": "active",
        "theme_primary": "#14532d",
        "theme_dark": "#052e16",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🚨 स्पेशल ऑफर: ₹1999 की VIP Pro मेम्बरशिप व AI डॉक्टर सहायता बिल्कुल FREE! ✦ 10,000+ किसानों का विश्वास",
        "hero_slides": [
            {
                "image": "/images/banners/ebook-banner.jpeg",
                "tag": "📚 ई-बुक स्टोर",
                "title": "आरोग्यम डिजिटल ई-बुक स्टोर",
                "subtitle": "कृषि, पशु पालन व स्वास्थ्य की सभी प्रमाणित हिंदी पुस्तकें",
                "cta_text": "⚡ अभी देखें",
                "cta_link": "#bestsellers-shelf",
                "cta_secondary_text": "🛒 कार्ट देखें",
                "cta_secondary_link": "/ebooks/cart.html"
            },
            {
                "image": "/images/banners/offer-banner-kharif-2026.webp",
                "tag": "🌾 खरीफ स्पेशल कॉम्बो",
                "title": "खरीफ फसल मास्टर गाइड 2026",
                "subtitle": "धान, सोयाबीन व मक्का की सम्पूर्ण प्रैक्टिकल गाइड",
                "cta_text": "⚡ मात्र ₹99",
                "cta_link": "/ebooks/kharif-master-guide-2026.html",
                "cta_secondary_text": "🛒 कार्ट में जोड़ें",
                "cta_secondary_link": "/ebooks/cart.html"
            },
            {
                "image": "/images/banners/agriculture-banner.jpeg",
                "tag": "🌱 वैज्ञानिक कृषि",
                "title": "खेती का डॉक्टर - रोग व कीट निवारण",
                "subtitle": "सटीक स्प्रे शेड्यूल व पोषक तत्व प्रबंधन",
                "cta_text": "⚡ अभी ऑर्डर करें",
                "cta_link": "/ebooks/kheti-dr.html",
                "cta_secondary_text": "🛒 कार्ट में जोड़ें",
                "cta_secondary_link": "/ebooks/cart.html"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_category_pills",
            "sec_shelves_bestseller",
            "sec_interspersed_marketing",
            "sec_shelves_new",
            "sec_shelves_coming_soon",
            "sec_videos",
            "sec_trust_guarantee",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-bolt",
                "title": "Instant PDF",
                "desc": "1-सेकंड में डाउनलोड"
            },
            {
                "icon": "fa-seedling",
                "title": "100% Practical",
                "desc": "प्रमाणित वैज्ञानिक ज्ञान"
            },
            {
                "icon": "fa-robot",
                "title": "AI Doctor Support",
                "desc": "24×7 WhatsApp सहायता"
            },
            {
                "icon": "fa-lock",
                "title": "256-Bit SSL",
                "desc": "100% सुरक्षित चेकआउट"
            }
        ],
        "videos": [
            {
                "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "title": "📖 खरीफ फसल मास्टर गाइड - अंदर के पेज व डेमो",
                "desc": "300+ वास्तविक फोटो और स्प्रे साइंस चार्ट का लाइव प्रीव्यू।",
                "ratio": "16:9"
            },
            {
                "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "title": "📲 24×7 WhatsApp AI डॉक्टर सहायता कैसे काम करती है?",
                "desc": "किताब पढ़ते समय सवाल पूछने और तुरंत समाधान पाने का तरीका।",
                "ratio": "16:9"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "tag": "🔥 Best Seller",
                "headline": "खरीफ फसल मास्टर गाइड 2026",
                "desc": "सोयाबीन, मक्का, धान व कपास की सम्पूर्ण प्रैक्टिकल गाइड।",
                "sales_counter": "1,420+ किसानों ने खरीदा"
            },
            {
                "book_id": "BK002",
                "tag": "🌱 Top Rated",
                "headline": "खेती का डॉक्टर (फसल डॉक्टर)",
                "desc": "रोग, कीट और फंगल का 1-क्लिक समाधान।",
                "sales_counter": "980+ किसानों ने खरीदा"
            }
        ],
        "reviews": [
            {
                "name": "मनोज सिंह",
                "location": "भोपाल, मध्य प्रदेश",
                "rating": 5,
                "comment": "किंडल जैसी 3D कवर्स और शानदार लेआउट! तुरंत डाउनलोड हो गया।"
            },
            {
                "name": "विक्रम सिंह",
                "location": "जयपुर, राजस्थान",
                "rating": 5,
                "comment": "Aarogyam India का यह स्टोर किसानों के लिए बहुत बड़ा वरदान है।"
            }
        ],
        "faqs": [
            {
                "q": "क्या पुस्तकें डाउनलोड के बाद ऑफलाइन पढ़ी जा सकती हैं?",
                "a": "हाँ, एक बार डाउनलोड करने के बाद आप बिना इंटरनेट के भी कभी भी पढ़ सकते हैं।"
            }
        ],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे ई-बुक स्टोर के बारे में जानकारी चाहिए।"
        },
        "audio_title": "आरोग्यम डिजिटल ई-बुक स्टोर",
        "audio_script": "नमस्ते {name} जी! आरोग्यम ई-बुक स्टोर में आपका स्वागत है। यहाँ आपको कृषि, पशु पालन और स्वास्थ्य से संबंधित सभी प्रमाणित हिंदी पुस्तकें मिलेंगी। किसी भी पुस्तक का डेमो देख सकते हैं या मात्र 99 रुपये में तुरंत डाउनलोड कर सकते हैं।"
    },
    {
        "id": "page_cart",
        "slug": "cart",
        "name": "🛒 शॉपिंग कार्ट (Shopping Cart)",
        "url": "/ebooks/cart.html",
        "category": "Checkout",
        "status": "active",
        "theme_primary": "#15803d",
        "theme_dark": "#0e5227",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "⚡ 256-Bit SSL सुरक्षित भुगतान | इंस्टेंट PDF डाउनलोड व लाइफटाइम एक्सेस",
        "hero_slides": [],
        "sections_order": [
            "sec_ticker",
            "sec_trust_guarantee",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे कार्ट चेकआउट में सहायता चाहिए।"
        }
    },
    {
        "id": "page_library",
        "slug": "my-library",
        "name": "📖 मेरी डिजिटल लाइब्रेरी (My Library)",
        "url": "/ebooks/my-library.html",
        "category": "User Area",
        "status": "active",
        "theme_primary": "#15803d",
        "theme_dark": "#0e5227",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "📖 आपकी सभी खरीदी गई ई-बुक्स और बोनस गाइड्स यहाँ सुरक्षित हैं",
        "hero_slides": [],
        "sections_order": [
            "sec_ticker",
            "sec_shelves_bestseller",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे मेरी लाइब्रेरी एक्सेस में मदद चाहिए।"
        }
    },
    {
        "id": "page_wishlist",
        "slug": "wishlist",
        "name": "❤️ मेरी विशलिस्ट (Saved Wishlist)",
        "url": "/ebooks/wishlist.html",
        "category": "User Area",
        "status": "active",
        "theme_primary": "#db2777",
        "theme_dark": "#831843",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "❤️ आपकी पसंदीदा पुस्तकें सुरक्षित हैं - जब चाहें 1-क्लिक में कार्ट में जोड़ें",
        "hero_slides": [],
        "sections_order": [
            "sec_ticker",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे विशलिस्ट में मदद चाहिए।"
        }
    },
    {
        "id": "page_profile",
        "slug": "profile",
        "name": "👤 यूजर प्रोफ़ाइल (User Profile)",
        "url": "/pages/profile.html",
        "category": "User Area",
        "status": "active",
        "theme_primary": "#15803d",
        "theme_dark": "#0e5227",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "👑 Aarogyam Pro VIP मेम्बरशिप डैशबोर्ड व सेटिंग्स",
        "hero_slides": [],
        "sections_order": [
            "sec_ticker",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे यूजर प्रोफ़ाइल में मदद चाहिए।"
        }
    },
    {
        "id": "page_mandi",
        "slug": "mandi",
        "name": "🌾 मंडी भाव (Mandi Rates Live)",
        "url": "/mandi.html",
        "category": "Utilities",
        "status": "active",
        "theme_primary": "#0284c7",
        "theme_dark": "#075985",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🌾 ताज़ा मंडी भाव अपडेट्स | सोयाबीन, गेहूं, धान, कपास और दलहन के दैनिक प्रमाणित दाम",
        "hero_slides": [],
        "sections_order": [
            "sec_ticker",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे आज के मंडी भाव के बारे में जानकारी चाहिए।"
        }
    },
    {
        "id": "page_weather",
        "slug": "weather",
        "name": "⛅ मौसम पूर्वानुमान (Live Weather)",
        "url": "/weather.html",
        "category": "Utilities",
        "status": "active",
        "theme_primary": "#0284c7",
        "theme_dark": "#075985",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "⛅ आज का मौसम, आगामी 7 दिनों का पूर्वानुमान व स्प्रे अनुकूलता अलर्ट्स",
        "hero_slides": [],
        "sections_order": [
            "sec_ticker",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे मौसम पूर्वानुमान के बारे में जानकारी चाहिए।"
        }
    },
    {
        "id": "page_kharif_guide",
        "slug": "kharif-master-guide-2026",
        "name": "🌾 खरीफ फसल मास्टर गाइड 2026 (Kharif Guide Landing Page)",
        "url": "/ebooks/kharif-master-guide-2026.html",
        "category": "Book Landing Page",
        "status": "active",
        "theme_primary": "#2E7D32",
        "theme_dark": "#1B5E20",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🌾 खरीफ स्पेशल: ₹299 की जगह मात्र ₹99 में सम्पूर्ण गाइड | धान • सोयाबीन • मक्का • कपास ✦ 24×7 AI डॉक्टर सपोर्ट",
        "hero_slides": [
            {
                "image": "/images/banners/kharif-master-guide-2026-hero-banner.webp",
                "tag": "🌾 Bestseller Agriculture eBook",
                "title": "खरीफ फसल मास्टर गाइड 2026",
                "subtitle": "धान • सोयाबीन • मक्का की सम्पूर्ण Practical Guide",
                "cta_text": "⚡ अभी ऑर्डर करें (₹99)",
                "cta_link": "/ebooks/checkout.html?id=BK001",
                "cta_secondary_text": "📖 फ्री डेमो देखें",
                "cta_secondary_link": "/ebooks/demo-kharif.html"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_combo_promo",
            "sec_videos",
            "sec_reviews",
            "sec_trust_guarantee",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-seedling",
                "title": "150+ रंगीन पेज",
                "desc": "उच्च गुणवत्ता सचित्र मार्गदर्शिका"
            },
            {
                "icon": "fa-camera",
                "title": "300+ वास्तविक फोटो",
                "desc": "रोग, कीट व पोषण की वास्तविक पहचान"
            },
            {
                "icon": "fa-circle-check",
                "title": "Scientific Guide",
                "desc": "वैज्ञानिक व प्रैक्टिकल कृषि समाधान"
            },
            {
                "icon": "fa-robot",
                "title": "24×7 WhatsApp AI डॉक्टर",
                "desc": "किताब पढ़ते समय त्वरित समाधान"
            }
        ],
        "videos": [
            {
                "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "title": "🎥 खरीफ फसल मास्टर गाइड - वीडियो ओवरव्यू व डेमो",
                "desc": "धान, सोयाबीन व मक्का की सम्पूर्ण सुरक्षा तकनीक।",
                "ratio": "16:9"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK002",
                "tag": "🌱 कॉम्बो सुझाव",
                "headline": "खेती का डॉक्टर (फसल डॉक्टर)",
                "desc": "रोग, कीट और फंगल का 1-क्लिक समाधान।",
                "sales_counter": "980+ किसानों ने खरीदा"
            }
        ],
        "reviews": [
            {
                "name": "रामेश्वर पटेल",
                "location": "उज्जैन, मध्य प्रदेश",
                "rating": 5,
                "comment": "खरीफ मास्टर गाइड बहुत ही उपयोगी है। स्प्रे साइंस चार्ट से मेरी फसल बच गई।"
            },
            {
                "name": "सुरेश कुमार यादव",
                "location": "करनाल, हरियाणा",
                "rating": 5,
                "comment": "WhatsApp AI डॉक्टर सहायता से जब भी सवाल पूछा तुरंत उत्तर मिला। बहुत बढ़िया गाइड!"
            }
        ],
        "faqs": [
            {
                "q": "ई-बुक खरीदने के बाद कैसे मिलेगी?",
                "a": "भुगतान होते ही आपको तुरंत PDF डाउनलोड लिंक मिलेगा और पुस्तक आपकी \"मेरी लाइब्रेरी\" में आजीवन सुरक्षित रहेगी।"
            },
            {
                "q": "क्या मैं मोबाइल पर पढ़ सकता हूँ?",
                "a": "हाँ, सभी पुस्तकें मोबाइल और टैबलेट के लिए पूरी तरह ऑप्टिमाइज़्ड हैं।"
            }
        ],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे खरीफ फसल मास्टर गाइड 2026 के बारे में जानकारी चाहिए।"
        }
    },
    {
        "id": "page_kheti_dr",
        "slug": "kheti-dr",
        "name": "🩺 खेती का डॉक्टर (Kheti Ka Doctor Landing Page)",
        "url": "/ebooks/kheti-dr.html",
        "category": "Book Landing Page",
        "status": "active",
        "theme_primary": "#059669",
        "theme_dark": "#064e3b",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🩺 किसान का पॉकेट डॉक्टर: रोग, कीट, फंगल व पोषक तत्वों की कमी की पहचान व सटीक स्प्रे फॉर्मूला",
        "hero_slides": [
            {
                "image": "../images/banners/kheti-dr-banner-1.webp",
                "tag": "🩺 Pocket Doctor Edition",
                "title": "खेती का डॉक्टर (फसल का डॉक्टर)",
                "subtitle": "रोग, कीट, वायरल, फंगल और पोषण प्रबंधन का सचित्र गाइड",
                "cta_text": "⚡ अभी ऑर्डर करें (₹99)",
                "cta_link": "/ebooks/checkout.html?id=BK002",
                "cta_secondary_text": "📖 फ्री डेमो देखें",
                "cta_secondary_link": "/ebooks/demo-kharif.html"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_combo_promo",
            "sec_videos",
            "sec_reviews",
            "sec_trust_guarantee",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-stethoscope",
                "title": "पॉकेट डॉक्टर",
                "desc": "खेत पर तुरंत रोग व कीट पहचान"
            },
            {
                "icon": "fa-spray-can",
                "title": "स्प्रे फॉर्मूले",
                "desc": "सटीक दवा व खुराक की तालिका"
            },
            {
                "icon": "fa-circle-check",
                "title": "120+ रंगीन पेज",
                "desc": "सचित्र व सरल हिंदी भाषा"
            },
            {
                "icon": "fa-robot",
                "title": "24×7 AI हेल्प",
                "desc": "WhatsApp पर तुरंत समाधान"
            }
        ],
        "videos": [
            {
                "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "title": "🎥 खेती का डॉक्टर - वीडियो डेमो व गाइड",
                "desc": "फसलों के मुख्य रोगों की पहचान व वैज्ञानिक स्प्रे विधि।",
                "ratio": "16:9"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "tag": "🌾 कॉम्बो सुझाव",
                "headline": "खरीफ फसल मास्टर गाइड 2026",
                "desc": "धान, सोयाबीन व मक्का की अधिक पैदावार के गुर।",
                "sales_counter": "1,420+ किसानों ने खरीदा"
            }
        ],
        "reviews": [
            {
                "name": "कमलेश पाटीदार",
                "location": "रतलाम, मध्य प्रदेश",
                "rating": 5,
                "comment": "रोगों की फोटो देखकर पहचानना बहुत आसान हो गया। हर किसान के पास यह किताब होनी चाहिए।"
            }
        ],
        "faqs": [
            {
                "q": "क्या इसमें कीटनाशकों की मात्रा भी दी गई है?",
                "a": "हाँ, प्रति एकड़ व प्रति पंप सही खुराक व मिश्रण की विस्तृत जानकारी दी गई है।"
            }
        ],
        "whatsapp_support": {
            "number": "919876543210",
            "prompt": "नमस्ते, मुझे खेती का डॉक्टर ई-बुक के बारे में जानकारी चाहिए।"
        }
    },
    {
        "id": "page_cattle_care",
        "slug": "pashu-palan",
        "name": "🐄 पशु पालन व दुग्ध उत्पादन (Cattle Care Hub)",
        "url": "/pashu-palan.html",
        "category": "Livestock",
        "status": "active",
        "theme_primary": "#0284c7",
        "theme_dark": "#00387b",
        "ticker_text": "🐄 दुग्ध वृद्धि, बांझपन निवारण व पशु स्वास्थ्य | 24×7 WhatsApp AI पशु डॉक्टर परामर्श सक्रिय! aarogyam india",
        "audio_title": "पशु पालन व दुग्ध संवर्धन हब",
        "audio_script": "राम राम {name} जी! आरोग्यम पशु पालन केंद्र में आपका स्वागत है। यहाँ गाय-भैंस में थनैला रोग, दूध व फैट बढ़ाने के फॉर्मूले, बांझपन और पाचन समस्याओं का 100% सफल समाधान मिलेगा। आप pet vet  और बायो-फिट उत्पाद सीधे व्हाट्सएप द्वारा ऑर्डर कर सकते हैं।",
        "audio_url": "",
        "og_title": "गाय-भैंस में दूध व FAT 2X बढ़ायें | 100% आयुर्वेदिक पशु पोषण हब आरोग्यम",
        "og_image": "/images/banners/og_image-pashupalan-029612-sv0a.webp",
        "og_description": "थनैला, बांझपन व दुग्ध समस्याओं का पक्का समाधान। 24x7 WhatsApp AI डॉक्टर परामर्श व प्रमाणित नेटसर्फ Pet-Vet पशुधन पूरक आहार।",
        "share_message": "🐄 गाय-भैंस में दूध और FAT 2X बढ़ाएं! 🥛\n\nथनैला, बांझपन और कमजोरी का 100% सफल आयुर्वेदिक समाधान। \n\n✨ प्रमुख विशेषताएं:\n• 1 से 2 लीटर दूध और 8% तक FAT वृद्धि\n• थनैला व पाचन रोगों से स्थायी सुरक्षा\n• 24×7 WhatsApp AI डॉक्टर परामर्श उपलब्ध\n\n👉 पूरी जानकारी पढ़ने व सीधे ऑर्डर करने के लिए लिंक पर क्लिक करें:",
        "floating_banner": {
            "enabled": false,
            "image": "",
            "badge_title": "",
            "action_link": "",
            "animation": "ublFloatBook3D"
        },
        "fb_pixel": true,
        "ga_tag": true,
        "hero_slides": [
            {
                "image": "/images/banners/hero_slide-pashupalan-banner-371712-0doa.webp",
                "tag": "🐄 पशु पालन व दुग्ध संवर्धन",
                "title": "पशु पोषण, दुग्ध वृद्धि व थनैला मुक्ति हब",
                "subtitle": "गाय-भैंस में थनैला रोग, दूध व फैट वृद्धि और बांझपन का 100% सफल समाधान",
                "cta_text": "🐄 उत्पाद देखें",
                "cta_link": "#products-cattle",
                "cta_secondary_text": "💬 AI पशु डॉक्टर सलाह",
                "cta_secondary_link": "https://wa.me/917974422572"
            },
            {
                "image": "/images/banners/hero_slide-oasupalan-banner-452947-b9ha.webp",
                "tag": "🥛 1-2L दुग्ध वृद्धि",
                "title": "गाय-भैंस पोषण व उच्च दुग्ध उत्पादन",
                "subtitle": "बायपास प्रोटीन व चेलेटेड मिनरल से दूध और फैट दर में अभूतपूर्व बढ़ोतरी",
                "cta_text": "📦 ऑर्डर करें",
                "cta_link": "#products-cattle",
                "cta_secondary_text": "🩺 लक्षण व इलाज",
                "cta_secondary_link": "#sec-mastitis"
            },
            {
                "image": "/images/banners/hero_slide-pashupalan2-527789-7csc.webp",
                "tag": "🩺 100% सफल निवारण",
                "title": "थनैला व बांझपन से स्थायी सुरक्षा",
                "subtitle": "हर्बल थनैला किट व यूट्रस टोन द्वारा बच्चेदानी की प्राकृतिक सफाई",
                "cta_text": "🌿 उपचार देखें",
                "cta_link": "#sec-mastitis",
                "cta_secondary_text": "💬 व्हाट्सएप सलाह",
                "cta_secondary_link": "https://wa.me/917974422572"
            },
            {
                "image": "/images/banners/hero_slide-pashupalan-3-651651-1zbn.webp",
                "tag": "🤖 AI पशु चिकित्सक",
                "title": "24×7 WhatsApp AI पशु डॉक्टर सेवा",
                "subtitle": "पशु के लक्षण बताएं और तुरंत मोबाइल पर सटीक घरेलू व वैज्ञानिक उपाय पाएं",
                "cta_text": "📲 तुरंत परामर्श लें",
                "cta_link": "https://wa.me/917974422572",
                "cta_secondary_text": "⭐ किसान अनुभव",
                "cta_secondary_link": "#sec-reviews"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_category_pills",
            "sec_shelves_bestseller",
            "sec_interspersed_marketing",
            "sec_shelves_new",
            "sec_shelves_coming_soon",
            "sec_combo_promo",
            "sec_videos",
            "sec_reviews",
            "sec_trust_guarantee",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-cow",
                "title": "दूध उत्पादन व फैट वृद्धि",
                "value": "1-2L / पशु वृद्धि",
                "badge": "डेयरी पोषण",
                "desc": "प्राकृतिक आयुर्वेदिक मिनरल व बायपास फैट से दूध में 1 से 2 लीटर व फैट में वृद्धि।",
                "image": ""
            },
            {
                "icon": "fa-shield-virus",
                "title": "मस्टाइटिस व थनैला रोकथाम",
                "value": "शून्य थनैला",
                "badge": "हर्बल सुरक्षा",
                "desc": "सटीक लक्षण पहचान, एंटी-मैस्टाइटिस स्प्रे व हर्बल उपचार से थनों की संपूर्ण सुरक्षा।",
                "image": ""
            },
            {
                "icon": "fa-dna",
                "title": "बांझपन व रिपीट ब्रीडिंग मुक्ति",
                "value": "100% गर्भाधान",
                "badge": "प्रजनन चक्र",
                "desc": "समय पर हीट में लाना, गर्भाशय की सफाई व स्वस्थ गर्भाधान सुनिश्चित करना।",
                "image": ""
            },
            {
                "icon": "fa-robot",
                "title": "24×7 AI पशु डॉक्टर सहायता",
                "value": "त्वरित समाधान",
                "badge": "AI एक्सपर्ट",
                "desc": "व्हाट्सएप व आरोग्यम सखी AI पर पशु रोगों व आहार प्रबंधन की तत्काल वैज्ञानिक सलाह।",
                "image": ""
            }
        ],
        "marketing_cards": [],
        "videos": [],
        "reviews": [
            {
                "name": "सुखविंदर सिंह",
                "location": "रोहतक (हरियाणा)",
                "rating": 5,
                "comment": "CFL मिनरल मिक्सचर देने के 10 दिन बाद ही मुर्राह भैंस का दूध 1.5 लीटर बढ़ गया और फैट 6.5 से 8.0 हो गया।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "मदनलाल पाटीदार",
                "location": "मंदसौर (म.प्र.)",
                "rating": 5,
                "comment": "गाय के एक थन में सख्त गांठ थी और दूध फटा आ रहा था। थनैला किट से 4 दिन में थन एकदम सामान्य हो गया।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "बलराम गुर्जर",
                "location": "दौसा (राजस्थान)",
                "rating": 5,
                "comment": "भैंस 1.5 साल से गाभिन नहीं ठहर रही थी। यूट्रस टोन और मिनरल देने के बाद पहली ही AI में ठहर गई।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "धर्मेन्द्र यादव",
                "location": "इटावा (उ.प्र.)",
                "rating": 5,
                "comment": "दूध धारा कैल्शियम बहुत बढ़िया है। ब्यात के बाद गाय कमजोर नहीं पड़ी और जेर भी 2 घंटे में साफ गिर गई।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "संतोष तिवारी",
                "location": "रीवा (म.प्र.)",
                "rating": 5,
                "comment": "व्हाट्सएप पर AI डॉक्टर से तुरंत समाधान मिल जाता है। रात में भी आफरा का सटीक उपाय बताया।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "जगजीत ढिल्लों",
                "location": "लुधियाना (पंजाब)",
                "rating": 5,
                "comment": "डेयरी फार्म में 12 गायें हैं। सबका रूमेन पाचन सुधरा है और गोबर में बिना पचा दाना आना बंद हो गया।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "मुस्तकीम खान",
                "location": "मेवात (हरियाणा)",
                "rating": 5,
                "comment": "बकरी पालन में मेमनों की मृत्यु दर रुक गई। CFL से बकरियों का वजन और चमक दोनों बढ़ गए।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "प्रकाश चंद्र",
                "location": "कोटा (राजस्थान)",
                "rating": 5,
                "comment": "पेज पर ऑडियो गाइड बहुत काम की है। पूरा परिचय बिना पढ़े आवाज में समझ आ गया।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "विलास शिंदे",
                "location": "पुणे (महाराष्ट्र)",
                "rating": 5,
                "comment": "डेयरी का मुनाफा 30% बढ़ गया क्योंकि दूध की फैट दर बहुत अच्छी मिलने लगी है।",
                "avatar": "👨‍🌾"
            },
            {
                "name": "छोटेलाल मौर्य",
                "location": "प्रयागराज (उ.प्र.)",
                "rating": 5,
                "comment": "व्हाट्सएप पर ऑर्डर किया और 3 दिन में पार्सल गांव के पते पर डिलीवर हो गया।",
                "avatar": "👨‍🌾"
            }
        ],
        "faqs": [
            {
                "q": "CFL मिनरल मिक्सचर प्रतिदिन कितना देना चाहिए?",
                "a": "बड़ी दुधारू गाय-भैंस को प्रतिदिन 40-50 ग्राम और छोटी बछिया या बकरी को 15-20 ग्राम दाने या चोकर में मिलाकर देना चाहिए。"
            },
            {
                "q": "थनैला रोग के शुरुआती लक्षण क्या हैं?",
                "a": "थन का गर्म व सख्त होना, छूने पर दर्द, दूध में पानी जैसा पीलापन या सफेद छीछड़े आना। इस अवस्था में तुरंत हर्बल थनैला किट शुरू करें।"
            },
            {
                "q": "गाय-भैंस बार-बार फिर रही है (रिपीटर), क्या करें?",
                "a": "Pet-Vet Breed 500g का 30 दिन का कोर्स कराएं और AI कराने से 2 घंटे पहले यूट्रस टोन दें जिससे गर्भाशय स्वस्थ हो और गर्भ ठहरे।"
            },
            {
                "q": "दूध में फैट (FAT%) और SNF कैसे बढ़ाएं?",
                "a": "Pet-Vet Advanced Cattle Feed Supplement (10-15g दैनिक) दें। यह रूमेन में लाभदायक बैक्टीरिया बढ़ाकर फैट को 6.5 से 8.0% तक बढ़ाता है।"
            },
            {
                "q": "ब्यात के तुरंत बाद जेर न गिरे तो क्या सावधानी बरतें?",
                "a": "हाथ से जेर बिल्कुल न खींचें। यूट्रस क्लीनर टोन व गर्म काढ़ा दें, जिससे 2 से 3 घंटे में प्राकृतिक रूप से जेर साफ हो जाती है।"
            },
            {
                "q": "क्या Pet-Vet उत्पाद 100% सुरक्षित और प्राकृतिक हैं?",
                "a": "हाँ, Pet-Vet उत्पाद 100% जैविक, रासायनिक अवशेष मुक्त और आयुष/GMP प्रमाणित हैं। इनका कोई साइड इफेक्ट नहीं होता।"
            },
            {
                "q": "बकरी पालन में वजन बढ़ाने के लिए क्या खुराक है?",
                "a": "बकरियों और मेमनों को 10-15 ग्राम Pet-Vet सप्लीमेंट दैनिक दाने में दें। इससे 60 दिनों में 4 से 6 किलो तक शुद्ध वजन वृद्धि होती है।"
            },
            {
                "q": "दवाइयों की डिलीवरी कितने दिनों में होती है?",
                "a": "ऑर्डर करने के 2 से 4 कार्य दिवसों में स्पीड पोस्ट या कूरियर द्वारा पूरे भारत में सीधे किसान के घर तक सुरक्षित डिलीवरी हो जाती है।"
            },
            {
                "q": "WhatsApp AI पशु डॉक्टर से कैसे सलाह लें?",
                "a": "पेज पर दिए गए 'सलाह लें' या '24×7 WhatsApp AI डॉक्टर' बटन पर क्लिक करें। अपने पशु की फोटो या लक्षण लिखकर भेजें, तुरंत उपाय मिलेगा।"
            },
            {
                "q": "क्या हम सीधे फोन पर ऑर्डर दे सकते हैं?",
                "a": "हाँ, आप हमारे हेल्पलाइन नंबर 7974422572 पर कॉल या व्हाट्सएप करके किसी भी उत्पाद का सीधा कैश ऑन डिलीवरी (COD) ऑर्डर दे सकते हैं।"
            }
        ],
        "health_diseases": [
            {
                "id": "DIS001",
                "name": "मधुमेह / डायबिटीज",
                "badge": "ब्लड शुगर नियंत्रण",
                "color": "#3b82f6",
                "icon": "🩸",
                "image": "/images/banners/health-diabetes.jpg",
                "symptoms": [
                    "बार-बार पेशाब आना",
                    "थकान व कमजोरी",
                    "शुगर असंतुलन"
                ],
                "description": "फास्टिंग व PP शुगर का प्राकृतिक संतुलन, अग्न्याशय पोषण और इंसुलिन संवेदनशीलता सुधार।",
                "solution": "जामुन-करेला अर्क, गिलोय व मेथी दाना का प्राकृतिक योग और वैज्ञानिक डाइट प्लान।"
            },
            {
                "id": "DIS002",
                "name": "जोड़ों का दर्द व गठिया",
                "badge": "जोड़ों का दर्द राहत",
                "color": "#8b5cf6",
                "icon": "🦴",
                "image": "/images/banners/health-joint-care.jpg",
                "symptoms": [
                    "घुटनों व जोड़ों में दर्द",
                    "चलने में तकलीफ",
                    "सूजन व जकड़न"
                ],
                "description": "कार्टिलेज पोषण, यूरिक एसिड नियंत्रण और जोड़ों के दर्द से प्राकृतिक आयुर्वेदिक समाधान।",
                "solution": "शल्लाकी, गुग्गुल, निर्गुंडी तैलम मालिश व यूरिक एसिड घटाने वाला प्राकृतिक अर्क।"
            },
            {
                "id": "DIS003",
                "name": "महिला स्वास्थ्य / PCOD",
                "badge": "हार्मोनल संतुलन",
                "color": "#ec4899",
                "icon": "🌸",
                "image": "/images/banners/health-banner.jpeg",
                "symptoms": [
                    "अनियमित माहवारी",
                    "हार्मोनल असंतुलन",
                    "कमजोरी"
                ],
                "description": "हार्मोनल संतुलन, गर्भाशय पोषण और पीसीओडी/पीसीओएस का सम्पूर्ण सुरक्षित हर्बल समाधान।",
                "solution": "अशोकारिष्ट, शतावरी, लोध्र व कांचनार गुग्गुलु का सुरक्षित आयुर्वेदिक सेवन।"
            },
            {
                "id": "DIS004",
                "name": "बाल झड़ना व डैंड्रफ",
                "badge": "हेयर फॉल कंट्रोल",
                "color": "#6366f1",
                "icon": "💇",
                "image": "/images/banners/health-hair-care.jpg",
                "symptoms": [
                    "तेजी से बाल झड़ना",
                    "रूसी व डैंड्रफ",
                    "सिर में खुजली"
                ],
                "description": "बालों की जड़ों को पोषण, नए बालों का विकास और डैंड्रफ मुक्त घने बालों के लिए विशेष थेरेपी।",
                "solution": "भृंगराज, आंवला, शिकाकाई हर्बल हेयर ऑयल व एंटी-डैंड्रफ स्कैल्प सीरम।"
            },
            {
                "id": "DIS005",
                "name": "त्वचा रोग व ग्लो",
                "badge": "ग्लोइंग स्किन",
                "color": "#06b6d4",
                "icon": "✨",
                "image": "/images/banners/health-banner.jpeg",
                "symptoms": [
                    "कील-मुंहासे (पिंपल्स)",
                    "दाद व खुजली",
                    "झाइयां"
                ],
                "description": "रक्त शुद्धि और प्राकृतिक जड़ी-बूटियों द्वारा पिंपल्स, झाइयों और त्वचा संक्रमण से राहत।",
                "solution": "नीम, मंजिष्ठा, खदिरारिष्ट रक्त शोधक और एलोवेरा-हल्दी जेल लेप।"
            },
            {
                "id": "DIS006",
                "name": "मोटापा व वजन नियंत्रण",
                "badge": "नेचुरल फैट बर्न",
                "color": "#f59e0b",
                "icon": "⚖️",
                "image": "/images/banners/health-weight-loss.jpg",
                "symptoms": [
                    "पेट की जिद्दी चर्बी",
                    "सांस फूलना",
                    "धीमा मेटाबॉलिज्म"
                ],
                "description": "प्राकृतिक मेटाबॉलिज्म बूस्ट और जिद्दी फैट घटाने की सम्पूर्ण वैज्ञानिक डाइट और हर्बल फार्मूला।",
                "solution": "मेदोहर गुग्गुलु, त्रिफला, दालचीनी-ग्रीन टी एक्सट्रैक्ट व 24 घंटे की डिटॉक्स डाइट।"
            },
            {
                "id": "DIS007",
                "name": "बच्चों का पोषण व दिमाग",
                "badge": "स्मार्ट किड्स",
                "color": "#10b981",
                "icon": "👶",
                "image": "/images/banners/health-banner.jpeg",
                "symptoms": [
                    "कमजोर याददाश्त",
                    "भूख न लगना",
                    "धीमी शारीरिक लंबाई"
                ],
                "description": "बच्चों की रोग प्रतिरोधक क्षमता, लंबाई और मानसिक एकाग्रता बढ़ाने का सम्पूर्ण प्राकृतिक न्यूट्रिशन।",
                "solution": "शंखपुष्पी, ब्राह्मी, अश्वगंधा सिरप और प्राकृतिक सुपरफूड्स व बादाम शेक डाइट।"
            },
            {
                "id": "DIS008",
                "name": "नेचुरल होम केयर",
                "badge": "टॉक्सिन फ्री",
                "color": "#84cc16",
                "icon": "🏡",
                "image": "/images/banners/health-banner.jpeg",
                "symptoms": [
                    "केमिकल युक्त फिनाइल व डिटर्जेंट",
                    "बच्चों व बुजुर्गों को एलर्जी"
                ],
                "description": "घर को हानिकारक रसायनों से मुक्त, स्वच्छ और रोगाणु-रहित रखने के इको-फ्रेंडली बायो-नेचुरल क्लीनर्स।",
                "solution": "बायो-एंजाइम फ्लोर क्लीनर, प्राकृतिक नीम-कपूर कीटनाशक स्प्रे।"
            }
        ],
        "crops": [
            {
                "id": "CROP001",
                "name": "सोयाबीन (Soybean)",
                "season": "खरीफ फसल",
                "image": "/images/crops/soyabeen.jpeg",
                "badge": "प्रमुख तिलहन",
                "color": "#3b82f6",
                "mainIssues": "गर्डल बीटल, पीला मोज़ेक वायरस, तना मक्खी व सेमीलूपर",
                "solution": "बीज उपचार, सही समय पर कीटनाशक-फफूंदनाशक स्प्रे और पोटाश-बोरोन पोषण प्रबंधन।"
            },
            {
                "id": "CROP002",
                "name": "धान / चावल (Paddy)",
                "season": "खरीफ / रबी",
                "image": "/images/crops/paddy.jpeg",
                "badge": "अन्नदाता फसल",
                "color": "#8b5cf6",
                "mainIssues": "ब्लास्ट (झुलसा), तना छेदक, भूरा माहू (BPH), शीथ ब्लाइट",
                "solution": "ट्राइसाइक्लाजोल व नीम ऑयल स्प्रे, जिंक सल्फेट प्रयोग और जल स्तर प्रबंधन तालिका।"
            },
            {
                "id": "CROP003",
                "name": "गेहूं (Wheat)",
                "season": "रबी फसल",
                "image": "/images/crops/wheat.jpeg",
                "badge": "मुख्य खाद्यान्न",
                "color": "#6366f1",
                "mainIssues": "पीला व भूरा रतुआ (Rust), दीमक, करनाल बंट, दाने का छोटा रहना",
                "solution": "प्रोपिकोनाजोल स्प्रे, कल्ले बढ़ाते समय नैनो यूरिया व ह्यूमिक एसिड का वैज्ञानिक प्रयोग।"
            },
            {
                "id": "CROP004",
                "name": "कपास / नरमा (Cotton)",
                "season": "खरीफ व जायद",
                "image": "/images/banners/hero-banner-1.jpeg",
                "badge": "सफेद सोना",
                "color": "#0ea5e9",
                "mainIssues": "गुलाबी सुंडी (Pink Bollworm), सफेद मक्खी, पत्ती मरोड़ वायरस",
                "solution": "फेरोमोन ट्रैप, प्रोफेनोफॉस स्प्रे और बोरॉन-कैल्शियम से टिंडे झड़ने की रोकथाम।"
            },
            {
                "id": "CROP005",
                "name": "मक्का (Maize)",
                "season": "खरीफ / जायद",
                "image": "/images/crops/maize.jpeg",
                "badge": "अनाज व चारा",
                "color": "#06b6d4",
                "mainIssues": "फॉल आर्मीवर्म (सैनिक कीट), तना छेदक, भुट्टे में दाने न भरना",
                "solution": "एमामेक्टिन बेंजोएट या कोराजन का सटीक छिड़काव व दानेदार कीटनाशक का पोंगे में प्रयोग।"
            },
            {
                "id": "CROP006",
                "name": "सब्जियां, मिर्च व टमाटर",
                "season": "बारहमासी",
                "image": "/images/crops/vegetables.jpeg",
                "badge": "नकदी फसल",
                "color": "#10b981",
                "mainIssues": "मिर्च में चुर्रा-मुर्रा (Leaf Curl), फल छेदक, उकठा रोग व झुलसा",
                "solution": "ब्लू-येलो स्टिकी ट्रैप, एसिटामिप्रिड + नीम तेल स्प्रे व ट्राइकोडर्मा विरिडी।"
            }
        ],
        "pashu_cards": [
            {
                "id": "PASHU001",
                "name": "गाय - दुग्ध वृद्धि व पोषण",
                "category": "गाय पालन (Cow Care)",
                "icon": "🐄",
                "badge": "1-2L दूध वृद्धि",
                "image": "/images/banners/pashu-cow-care.jpg",
                "mainIssues": "दूध उत्पादन में कमी, समय पर गाभिन न होना, कैल्शियम व मिनरल की कमी",
                "solution": "आयुर्वेदिक मिनरल मिक्सचर (CFL), प्रोबायोटिक फीड सप्लीमेंट और संतुलित आहार तालिका।"
            },
            {
                "id": "PASHU002",
                "name": "भैंस - FAT% व SNF वृद्धि",
                "category": "भैंस पालन (Buffalo Care)",
                "icon": "🐃",
                "badge": "FAT 8% तक",
                "image": "/images/banners/pashu-palan-banner.jpg",
                "mainIssues": "दूध में फैट (FAT) कम आना, गर्मी में हांफना व सुस्ती, बांझपन",
                "solution": "बायपास फैट, रुमेन बफर और हर्बल पाचक चूर्ण द्वारा दूध में गाढ़ापन और उच्चतम फैट प्रतिशत।"
            },
            {
                "id": "PASHU003",
                "name": "बकरी पालन - वजन वृद्धि",
                "category": "बकरी पालन (Goat Farming)",
                "icon": "🐐",
                "badge": "उच्च मुनाफा",
                "image": "/images/banners/pashu-goat-care.jpg",
                "mainIssues": "बच्चों में दस्त व निमोनिया, वजन धीमी गति से बढ़ना, पेट के कीड़े",
                "solution": "नियमित डीवर्मिंग (कृमिनाशक), प्रोटीन युक्त दाना मिश्रण और ग्रोथ प्रमोटर सप्लीमेंट्स।"
            },
            {
                "id": "PASHU004",
                "name": "पशुओं में थनैला व पाचन रोग",
                "category": "रोग नियंत्रण व प्राथमिक उपचार",
                "icon": "🩺",
                "badge": "100% सुरक्षा",
                "image": "/images/banners/pashu-palan-banner.jpg",
                "mainIssues": "थनैला (Mastitis), अयन में सूजन, छेछड़े आना, आफरा (गैस) व अपच",
                "solution": "पोटेशियम परमैंगनेट से अयन की सफाई, एंटी-मैस्टाइटिस हर्बल स्प्रे व हींग-अजवाइन पाचक काढ़ा।"
            }
        ],
        "products": [
            {
                "title": "Pet-Vet Breed 500 GM ",
                "name": "Pet-Vet Breed 500 GM ",
                "description": "समस्या का समाधान: अक्सर पशुओं में खाना न पचना, पेट फूलना, गैस, दस्त, या भोजन से सही पोषण न मिलने के कारण उनकी सेहत गिरने लगती है और दूध या ग्रोथ पर बुरा असर पड़ता है।\n\nउत्पाद का लाभ: यह पेट की इन सभी समस्याओं को जड़ से खत्म करता है, पाचन एंजाइम्स को एक्टिवेट करता है और खाए गए चारे से मिलने वाले पोषण (Nutrient absorption) को सौ प्रतिशत तक बढ़ाकर पशु को स्वस्थ और तंदुरुस्त रखता है।..",
                "image": "/images/products/product-------------new-pr-296198-6gyd.webp",
                "mrp": 650,
                "price": 650,
                "discount_pct": 25,
                "dose": "मात्रा व तरीका: पशु चिकित्सक या उत्पाद के निर्देशों के अनुसार उचित मात्रा में इसे पशु के चारे या दाने में मिलाकर दें।\n\nनियमित सेवन: पाचन तंत्र को हमेशा दुरुस्त रखने के लिए इसे नियमित रूप से उपयोग करें।",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "title": "Pet-Vet Breed 500 GRAM ",
                "name": "Pet-Vet Breed 500 GRAM ",
                "description": "समस्या का समाधान: अक्सर पशुओं में हॉर्मोनल असंतुलन, सही समय पर हीट (Estrous cycle) में न आना और गर्भधारण न ठहरने (Infertility) जैसी गंभीर समस्याओं के कारण पशुपालकों को भारी आर्थिक नुकसान उठाना पड़ता है।\n\nउत्पाद का लाभ: यह विशेष लिक्विड फॉर्मूलेशन पशुओं में प्राकृतिक प्रजनन चक्र को सुचारू बनाने, गर्भधारण दर (Conception rate) को बढ़ाने और स्वस्थ प्रजनन अंगों के विकास में मदद करता है, जिससे पशुपालन व्यवसाय अधिक लाभदायक बनता है।",
                "image": "/images/products/product-pet-vet-breed-500--931551-mm4t.webp",
                "mrp": 650,
                "price": 650,
                "discount_pct": 25,
                "dose": "मात्रा व तरीका: विशेषज्ञ या पैकेजिंग पर दिए गए दिशा-निर्देशों के अनुसार पशुओं के दैनिक आहार या पानी में उचित मात्रा मिलाएं।\n\nनियमित सेवन: प्रजनन संबंधी बेहतर और स्थायी परिणामों के लिए इसे नियमित रूप से उपयोग करें।",
                "badge": "✨ New Launch",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "title": "Pet-Vet Advanced Cattle Feed Supplement 1 KG",
                "name": "Pet-Vet Advanced Cattle Feed Supplement 1 KG",
                "description": "गाय-भैंस में 1 से 1.5 लीटर दूध वृद्धि, 0.8 से 1.2 डिग्री फैट बढ़त और समय पर गाभिन ठहराने में 100% सहायक।",
                "image": "/images/products/product-pet-vet-advanced-c-454250-7umw.webp",
                "mrp": 1275,
                "price": 1275,
                "discount_pct": 25,
                "dose": "गाय/भैंस: 10-15 ग्राम प्रतिदिन दाने या बांटे में मिलाकर दें। बछड़े/बकरियां: 5 ग्राम प्रतिदिन।",
                "badge": "🐄 दूध व फैट बूस्टर",
                "whatsapp_link": "https://wa.me/917974422572"
            },
            {
                "title": "Pet-Vet Advanced Cattle Feed Supplement 500 gm",
                "name": "Pet-Vet Advanced Cattle Feed Supplement 500 gm",
                "description": "चेलेटेड मिनरल्स, विटामिन्स, प्रीबायोटिक व प्रोबायोटिक्स से भरपूर सम्पूर्ण पशु आहार पूरक।",
                "image": "/images/products/product-pet-vet-advanced-c-483792-1j3n.webp",
                "mrp": 699,
                "price": 699,
                "discount_pct": 25,
                "dose": "गाय/भैंस: 10-15 ग्राम प्रतिदिन दाने में मिलाकर दें। 60 से 90 दिन लगातार खिलाएं।",
                "badge": "🥛 प्रीमियम कैटल फीड कंसंट्रेट",
                "whatsapp_link": "https://wa.me/917974422572"
            }
        ],
        "page_kpi_sections": [],
        "clinical_breakdown": {
            "badge_text": "🩺 SCIENTIFIC DIAGNOSIS & REMEDIES",
            "main_title": "पशुओं की प्रमुख 4 गंभीर समस्याएं: कारण, लक्षण व इलाज",
            "subtitle": "सही समय पर सही पहचान करें और पशुधन की उत्पादकता व जीवन को सुरक्षित रखें",
            "cards": [
                {
                    "id": "CB_PAGE_CATTLE_CARE_1",
                    "title": "थनों में सूजन, दर्द व छीछड़े",
                    "badge": "🚨 थनैला (Mastitis) रोकथाम",
                    "color": "#ef4444",
                    "image": "/images/banners/pashu-palan-banner.jpg",
                    "points": [
                        "• कारण: थन में जीवाणु संक्रमण (Streptococcus), फर्श की अस्वच्छता, दूध अधूरा निकालना।",
                        "• लक्षण: अयन सख्त व गर्म होना, छूने पर दर्द, दूध फटा हुआ या मवाद/खून युक्त आना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "थन को पूर्ण खाली करें। हर्बल एंटी-बायोटिक किट व बायो-फिट स्प्रे शेड्यूल तुरंत शुरू करें।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_CATTLE_CARE_2",
                    "title": "दूध की मात्रा व फैट प्रतिशत वृद्धि",
                    "badge": "🥛 दूध व FAT% संवर्धन",
                    "color": "#f59e0b",
                    "image": "/images/banners/pashu-palan-banner.jpg",
                    "points": [
                        "• कारण: रूमेन में माइक्रोफ्लोरा असंतुलन, मिनरल्स (जिंक, कॉपर, कोबाल्ट) की कमी।",
                        "• लक्षण: पशु का सुस्त दिखना, दूध गाढ़ा न होना, ब्यात के 2-3 महीने बाद ही दूध सूखना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक पोषण समाधान",
                        "steps": [
                            "Pet-Vet CFL मिनरल मिक्सचर (50g प्रतिदिन) और बायपास फैट दें। दूध में 1-2 लीटर व फैट में 0.5-1.0% वृद्धि होती है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_CATTLE_CARE_3",
                    "title": "समय पर हीट में न आना या सीमन न ठहरना",
                    "badge": "🔄 बांझपन (Infertility) मुक्ति",
                    "color": "#8b5cf6",
                    "image": "/images/banners/pashu-palan-banner.jpg",
                    "points": [
                        "• कारण: गर्भाशय में इंफेक्शन (Metritis), ओवेरियन सिस्ट, फॉस्फोरस व विटामिन E की कमी।",
                        "• लक्षण: हीट के समय गंदा डिस्चार्ज देना, हर 21 दिन में बार-बार सीमन डलवाने पर भी खाली रहना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "यूट्रस टोन लिक्विड द्वारा गर्भाशय की सफाई और ट्रेस मिनरल्स का 30 दिन का कोर्स कराएं।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_CATTLE_CARE_4",
                    "title": "पेट का ढोल की तरह फूलना व सांस फूलना",
                    "badge": "⚠️ आफरा व एसिडोसिस राहत",
                    "color": "#ea580c",
                    "image": "/images/banners/pashu-palan-banner.jpg",
                    "points": [
                        "• कारण: गीला व सड़ा चारा खाना, अत्यधिक अनाज या दलिया एक साथ खा लेना, गैस न निकलना।",
                        "• लक्षण: बाईं कोख का फूल जाना, जुगाली बंद होना, मुंह से लार टपकना व बेचैनी।"
                    ],
                    "remedy": {
                        "title": "🌿 तुरंत राहत उपचार",
                        "steps": [
                            "बायो-डाइजेस्ट प्रोबायोटिक घोल या हींग-तारपीन का तेल गुनगुने पानी में दें। 30 मिनट में रूमेन गैस निकलकर सामान्य पाचन बहाल होगा।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                }
            ]
        },
        "netsurf_plan": null,
        "diet_exercise": null,
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे पशु पालन व दुग्ध वृद्धि के बारे में सलाह चाहिए।"
        }
    },
    {
        "id": "page_health_diabetes",
        "slug": "health-diabetes",
        "name": "🩸 मधुमेह (डायबिटीज) केयर",
        "url": "/health/diabetes.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#2563eb",
        "theme_dark": "#1e40af",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🩸 15,000+ लोगों ने प्राकृतिक रूप से शुगर नियंत्रित की | 24×7 AI डॉक्टर परामर्श सक्रिय",
        "hero_slides": [
            {
                "image": "/images/banners/health-diabetes.jpg",
                "tag": "🩸 डायबिटीज केयर",
                "title": "मधुमेह व ब्लड शुगर नियंत्रण",
                "subtitle": "इंसुलिन संवेदनशीलता सुधार व प्राकृतिक अर्क",
                "cta_text": "💬 AI डॉक्टर परामर्श",
                "cta_link": "https://wa.me/917974422572"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_videos",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे मधुमेह / डायबिटीज समाधान चाहिए।"
        },
        "audio_title": "डायबिटीज व ब्लड शुगर नियंत्रण",
        "audio_script": "नमस्ते {name} जी! डायबिटीज केयर पेज पर आपका स्वागत है। यहाँ इंसुलिन रेजिस्टेंस दूर करने, शुगर लेवल सामान्य रखने की प्राकृतिक डाइट, एक्सरसाइज और आयुर्वेदिक फार्मूला उपलब्ध है।",
        "products": [
            {
                "id": "DB001",
                "name": "Madhu-Mukti Care (60 Cap)",
                "price": 750,
                "mrp": 750,
                "badge": "शुगर केयर कैप्सूल",
                "description": "गुड़मार, विजयसार, जामुन गुठली व गिलोय अर्क। इंसुलिन संवेदनशीलता सुधारकर फास्टिंग व PP शुगर को संतुलित रखता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "DB002",
                "name": "Karela-Jamun Juice (1L)",
                "price": 450,
                "mrp": 450,
                "badge": "प्योर अर्क",
                "description": "शुद्ध नीम, करेला व जामुन का कोल्ड प्रेस्ड रस। रक्त शोधन करता है और भोजन के बाद शुगर स्पाइक रोकता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "DB003",
                "name": "Gymnema Churna (100g)",
                "price": 350,
                "mrp": 350,
                "badge": "शुगर डिस्ट्रॉयर",
                "description": "मीठे की लत (Sugar Craving) मिटाता है और आंतों में ग्लूकोज के अवशोषण को कम करता है।",
                "image": "/images/logo/logo.png"
            }
        ]
    },
    {
        "id": "page_health_weight_loss",
        "slug": "health-weight-loss",
        "name": "🔥 मोटापा व वजन नियंत्रण (Weight Loss)",
        "url": "/health/weight-loss.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#d97706",
        "theme_dark": "#b45309",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🔥 बिना कमजोरी या भूखे रहे प्राकृतिक फैट बर्निंग | फ्री डाइट चार्ट उपलब्ध",
        "hero_slides": [
            {
                "image": "/images/banners/health-weight-loss.jpg",
                "tag": "🔥 वेट लॉस",
                "title": "मोटापा व प्राकृतिक वजन नियंत्रण",
                "subtitle": "जिद्दी चर्बी घटाने की सम्पूर्ण डाइट व हर्बल सप्लीमेंट",
                "cta_text": "💬 फ्री डाइट चार्ट लें",
                "cta_link": "https://wa.me/917974422572"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_videos",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे वजन घटाने / फैट लॉस का समाधान चाहिए।"
        },
        "audio_title": "मोटापा व प्राकृतिक वजन नियंत्रण",
        "audio_script": "नमस्ते {name} जी! वेट लॉस गाइड में आपका स्वागत है। यहाँ आपको पेट की जिद्दी चर्बी घटाने के मुख्य कारण, लक्षण, 24 घंटे का संपूर्ण डाइट चार्ट और फैट बर्नर हर्बल सप्लीमेंट की जानकारी मिलेगी।",
        "products": [
            {
                "id": "WL001",
                "name": "Slim-Fit Herbal Fat Burner",
                "price": 850,
                "mrp": 850,
                "badge": "फैट बर्नर",
                "description": "गार्सिनिया कैम्बोजिया, ग्रीन कॉफी व गुग्गुल अर्क युक्त। भूख को नियंत्रित कर जिद्दी फैट बर्न करता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "WL002",
                "name": "Triphala Detox Cleanse",
                "price": 650,
                "mrp": 650,
                "badge": "टॉक्सिन क्लींजर",
                "description": "आंतों में जमा पुराना मल व टॉक्सिन्स बाहर निकालता है। पेट फूलने और गैस से तुरंत मुक्ति।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "WL003",
                "name": "Metabolic Boost Green Tea",
                "price": 450,
                "mrp": 450,
                "badge": "मेटाबॉलिक टी",
                "description": "दालचीनी, तुलसी, लेमनग्रास व सौंठ का शक्तिशाली मिश्रण। दैनिक 2 कप पीने से कैलोरी बर्न 30% तेज।",
                "image": "/images/logo/logo.png"
            }
        ]
    },
    {
        "id": "page_health_joint_care",
        "slug": "health-joint-care",
        "name": "🦴 जोड़ों का दर्द व गठिया (Joint Care)",
        "url": "/health/joint-care.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#16a34a",
        "theme_dark": "#15803d",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🦴 घुटनों का दर्द, यूरिक एसिड व जोड़ों की ग्रीस बढ़ाएं | 100% हर्बल थेरेपी",
        "hero_slides": [
            {
                "image": "/images/banners/health-joint-care.jpg",
                "tag": "🦴 जॉइंट केयर",
                "title": "जोड़ों का दर्द व गठिया राहत",
                "subtitle": "कार्टिलेज मजबूती व यूरिक एसिड नियंत्रण",
                "cta_text": "💬 हर्बल थेरेपी परामर्श",
                "cta_link": "https://wa.me/917974422572"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_videos",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे जोड़ों के दर्द व गठिया का समाधान चाहिए।"
        },
        "audio_title": "जोड़ों का दर्द व गठिया राहत",
        "audio_script": "नमस्ते {name} जी! जोड़ों के दर्द व आर्थराइटिस केयर पेज पर आपका स्वागत है। कार्टिलेज को दोबारा मजबूत बनाने, यूरिक एसिड घटाने और सूजन दूर करने की सम्पूर्ण जानकारी यहाँ दी गई है।",
        "products": [
            {
                "id": "JC001",
                "name": "Sandhi-Sudha Pain Oil (100ml)",
                "price": 450,
                "mrp": 450,
                "badge": "दर्द निवारक तेल",
                "description": "शल्लाकी, निर्गुंडी, महानारायण व गंधपुरा तेल। 10 मिनट में जोड़ों की गहराई तक पहुंचकर दर्द खींचता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "JC002",
                "name": "Ortho-Care Cartilage Cap",
                "price": 850,
                "mrp": 850,
                "badge": "कार्टिलेज रिपेयर",
                "description": "ग्लूकोसामाइन, बोसवेलिया व अश्वगंधा। साइनोवियल फ्लूइड की कमी को दूर कर घुटनों का घिसना रोकता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "JC003",
                "name": "Natural Calcium & Vit D3",
                "price": 550,
                "mrp": 550,
                "badge": "बोन डेंसिटी",
                "description": "शंख भस्म व मोरिंगा आधारित प्राकृतिक बायो-कैल्शियम। पेट में पथरी बनाए बिना 100% अवशोषित होता है।",
                "image": "/images/logo/logo.png"
            }
        ]
    },
    {
        "id": "page_health_womens_care",
        "slug": "health-womens-care",
        "name": "🌸 महिला स्वास्थ्य (PCOD / PCOS Care)",
        "url": "/health/womens-care.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#db2777",
        "theme_dark": "#be185d",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🌸 PCOD, अनियमित पीरियड्स व हार्मोन संतुलन का सुरक्षित आयुर्वेदिक उपचार",
        "hero_slides": [
            {
                "image": "/images/banners/health-banner.jpeg",
                "tag": "🌸 महिला स्वास्थ्य",
                "title": "महिला स्वास्थ्य व हार्मोनल संतुलन",
                "subtitle": "PCOD, थायरॉयड व अनियमित पीरियड्स का सुरक्षित उपचार",
                "cta_text": "💬 महिला रोग विशेषज्ञ परामर्श",
                "cta_link": "https://wa.me/917974422572"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_videos",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे महिला स्वास्थ्य व हार्मोन संतुलन की सलाह चाहिए।"
        },
        "audio_title": "महिला स्वास्थ्य व हार्मोनल संतुलन",
        "audio_script": "नमस्ते {name} जी! महिला स्वास्थ्य केंद्र में आपका स्वागत है। पीसीओडी, अनियमित माहवारी, कमजोरी और हार्मोनल असंतुलन का सुरक्षित व हर्बल समाधान यहाँ मिलेगा।",
        "products": [
            {
                "id": "WC001",
                "name": "Nari-Kalyan PCOD Tonic (200ml)",
                "price": 450,
                "mrp": 450,
                "badge": "PCOD स्पेशल",
                "description": "अशोक, लोध्र, शतावरी व कंचनार गुग्गुल। गर्भाशय की सफाई कर ओवरी सिस्ट को प्राकृतिक रूप से घोलता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "WC002",
                "name": "Shatavari Extract Cap (60 Cap)",
                "price": 550,
                "mrp": 550,
                "badge": "हार्मोन बैलेंस",
                "description": "प्राकृतिक एस्ट्रोजन बूस्टर। कमजोरी, थकान, कमर दर्द दूर करता है और प्रजनन तंत्र को शक्ति प्रदान करता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "WC003",
                "name": "Iron & Folic Tonic (200ml)",
                "price": 350,
                "mrp": 350,
                "badge": "हीमोग्लोबिन बूस्टर",
                "description": "द्राक्षा, आंवला व लोह भस्म। बिना कब्ज किए हीमोग्लोबिन 15 दिन में बढ़ाता है और सुस्ती भगाता है।",
                "image": "/images/logo/logo.png"
            }
        ]
    },
    {
        "id": "page_health_hair_care",
        "slug": "health-hair-care",
        "name": "💇‍♀️ हेयर केयर (बाल झड़ना व डैंड्रफ)",
        "url": "/health/hair-care.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#0d9488",
        "theme_dark": "#0f766e",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "💇‍♀️ भृंगराज व आंवला से बालों का झड़ना रोकें | फ्री हेयर एनालिसिस उपलब्ध",
        "hero_slides": [
            {
                "image": "/images/banners/health-hair-care.jpg",
                "tag": "💇‍♀️ हेयर केयर",
                "title": "हेयर केयर व डैंड्रफ समाधान",
                "subtitle": "नए बाल उगाने व हेयर फॉल रोकने का प्राकृतिक फॉर्मूला",
                "cta_text": "💬 हेयर एनालिसिस करवाएं",
                "cta_link": "https://wa.me/917974422572"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_videos",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे हेयर केयर व बाल झड़ने का समाधान चाहिए।"
        },
        "audio_title": "हेयर केयर व डैंड्रफ समाधान",
        "audio_script": "नमस्ते {name} जी! हेयर केयर गाइड में आपका स्वागत है। नए बाल उगाने, बालों का झड़ना तुरंत रोकने और डैंड्रफ खत्म करने के प्राकृतिक फॉर्मूले और ऑयल्स की जानकारी यहाँ देखें।",
        "products": [
            {
                "id": "HC001",
                "name": "Kesh-Sanjivani Hair Oil (100ml)",
                "price": 450,
                "mrp": 450,
                "badge": "रूट न्यूट्रिशन ऑयल",
                "description": "भृंगराज, ब्राह्मी, आंवला, शिकाकाई व प्याज अर्क। जड़ों को मजबूत कर 15 दिन में बाल झड़ना रोकता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "HC002",
                "name": "Neem Anti-Dandruff Shampoo",
                "price": 350,
                "mrp": 350,
                "badge": "एंटी-डैंड्रफ",
                "description": "सल्फेट-फ्री हर्बल फॉर्मूला। नीम व टी-ट्री ऑयल स्कैल्प के फंगस को पहली वॉश में ही नष्ट कर देता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "HC003",
                "name": "Hair-Vital Biotin Cap (60 Cap)",
                "price": 750,
                "mrp": 750,
                "badge": "बायोटिन + DHT ब्लॉकर",
                "description": "प्राकृतिक सेसबानिया बायोटिन व ग्रीन टी अर्क। नए बाल उगाने और पतले बालों को मोटा करने में सक्षम।",
                "image": "/images/logo/logo.png"
            }
        ]
    },
    {
        "id": "page_health_skin_care",
        "slug": "health-skin-care",
        "name": "🌺 स्किन केयर (मुँहासे व त्वचा चमक)",
        "url": "/health/skin-care.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#e11d48",
        "theme_dark": "#9f1239",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🌸 नीम व मंजिष्ठा से रक्त शुद्धि व पिंपल्स से छुटकारा",
        "hero_slides": [
            {
                "image": "/images/banners/health-banner.jpeg",
                "tag": "🌺 स्किन केयर",
                "title": "स्किन ग्लो व त्वचा सुरक्षा",
                "subtitle": "पिंपल्स व झाइयों से मुक्ति और प्राकृतिक निखार",
                "cta_text": "💬 स्किन एक्सपर्ट से पूछें",
                "cta_link": "https://wa.me/917974422572"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_videos",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे स्किन केयर व पिंपल्स का समाधान चाहिए।"
        },
        "audio_title": "स्किन ग्लो व त्वचा सुरक्षा",
        "audio_script": "नमस्ते {name} जी! नेचुरल स्किन केयर पेज पर आपका स्वागत है। पिंपल्स, झाइयां और डल स्किन को ठीक कर चेहरे पर प्राकृतिक ग्लो लाने की आयुर्वेदिक टिप्स यहाँ उपलब्ध हैं।",
        "products": [
            {
                "id": "SK001",
                "name": "Rakt-Shodhak Syrup (200ml)",
                "price": 350,
                "mrp": 350,
                "badge": "रक्त शोधक",
                "description": "मंजिष्ठा, नीम, चिरायता व अनंतमूल। खून की गंदगी साफ कर पिंपल्स को जड़ से समाप्त करता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "SK002",
                "name": "Kumkumadi Radiance Oil (30ml)",
                "price": 650,
                "mrp": 650,
                "badge": "ग्लो सीरम",
                "description": "कश्मीरी केसर, चंदन व उशीर। झाइयों (Melasma), डार्क स्पॉट्स और झुर्रियों को मिटाकर प्राकृतिक तेज देता है।",
                "image": "/images/logo/logo.png"
            },
            {
                "id": "SK003",
                "name": "Neem-Tulsi Face Wash (100ml)",
                "price": 250,
                "mrp": 250,
                "badge": "हर्बल क्लींजर",
                "description": "सल्फेट-मुक्त प्राकृतिक फेस वॉश। अतिरिक्त तेल और बैक्टीरिया को हटाकर रोमछिद्रों को साफ रखता है।",
                "image": "/images/logo/logo.png"
            }
        ]
    },
    {
        "id": "page_health_kids_care",
        "slug": "health-kids-care",
        "name": "🧸 किड्स केयर (बाल पोषण व विकास)",
        "url": "/health/kids-care.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#d97706",
        "theme_dark": "#b45309",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🌟 ब्राह्मी व शंखपुष्पी से तेज दिमाग, भूख सुधार व इम्युनिटी वृद्धि",
        "hero_slides": [
            {
                "image": "/images/banners/achievers-banner.jpeg",
                "tag": "🧸 किड्स केयर",
                "title": "बच्चों का मानसिक व शारीरिक विकास",
                "subtitle": "स्मृति वृद्धि, भूख सुधार व रोग प्रतिरोधक क्षमता",
                "cta_text": "💬 पोषण विशेषज्ञ परामर्श",
                "cta_link": "https://wa.me/917974422572"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_videos",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे किड्स केयर व पोषण समाधान चाहिए।"
        },
        "audio_title": "बच्चों का मानसिक व शारीरिक विकास",
        "audio_script": "नमस्ते {name} जी! किड्स केयर पेज पर आपका स्वागत है। बच्चों की याददाश्त, एकाग्रता, लंबाई और रोग प्रतिरोधक क्षमता बढ़ाने का सम्पूर्ण पोषण प्लान यहाँ देखें।",
        "products": [
            {
                "id": "kids_choco_protein",
                "name": "Kids Choco-Nutri Protein Shake (500g)",
                "price": 999,
                "mrp": 1199,
                "badge": "शारीरिक विकास व वजन",
                "description": "स्वादिष्ट चॉकलेट फ्लेवर में व्हे प्रोटीन, सोया प्रोटीन, कैल्शियम और 24 आवश्यक विटामिन्स का संपूर्ण सम्मिश्रण।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            },
            {
                "id": "brahmi_brain_syrup",
                "name": "Brahmi-Shankhpushpi Brain Tonic (300ml)",
                "price": 399,
                "mrp": 499,
                "badge": "तेज याददाश्त व एकाग्रता",
                "description": "आयुर्वेदिक मेध्य रसायन। भूलने की समस्या दूर करे, पढ़ाई में एकाग्रता और मानसिक ऊर्जा में अप्रत्याशित सुधार।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            },
            {
                "id": "kids_immunity_gummies",
                "name": "Kids Herbal Immunity Gummies (60 Pcs)",
                "price": 549,
                "mrp": 699,
                "badge": "रोग प्रतिरोधक ढाल",
                "description": "आंवला, विटामिन C, जिंक और गिलोय युक्त च्यूएबल गमीज। मौसम बदलने पर होने वाले सर्दी-जुकाम से प्राकृतिक सुरक्षा।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            }
        ]
    },
    {
        "id": "page_health_home_care",
        "slug": "health-home-care",
        "name": "🏡 होम केयर (केमिकल-मुक्त सुरक्षित घर)",
        "url": "/health/home-care.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#0284c7",
        "theme_dark": "#0369a1",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "🍃 फलों-सब्जियों से कीटनाशक हटाने व केमिकल-फ्री क्लीनिंग गाइड",
        "hero_slides": [
            {
                "image": "/images/banners/farmer-community-banner.jpeg",
                "tag": "🏡 होम केयर",
                "title": "नेचुरल होम केयर व टॉक्सिन-मुक्त घर",
                "subtitle": "केमिकल-मुक्त सुरक्षित व स्वच्छ वातावरण",
                "cta_text": "💬 होम केयर उत्पाद देखें",
                "cta_link": "https://wa.me/917974422572"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_videos",
            "sec_faqs",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे केमिकल-मुक्त होम केयर समाधान चाहिए।"
        },
        "audio_title": "नेचुरल होम केयर व टॉक्सिन-मुक्त घर",
        "audio_script": "नमस्ते {name} जी! होम केयर पेज पर आपका स्वागत है। घर को केमिकल-मुक्त, स्वच्छ व सुरक्षित रखने के इको-फ्रेंडली समाधान यहाँ उपलब्ध हैं।",
        "products": [
            {
                "id": "natural_veggie_wash",
                "name": "Natural Veggie & Fruit Wash Concentrate (500ml)",
                "price": 399,
                "mrp": 499,
                "badge": "सब्जी व फल शोधक",
                "description": "प्राकृतिक एंजाइम व नीम अर्क। सब्जियों व फलों से 99.9% कीटनाशक, बैक्टीरिया और मोम की परत को सुरक्षित रूप से हटाए।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            },
            {
                "id": "herbal_floor_cleaner",
                "name": "Herbal Bio-Enzyme Floor Cleaner (1000ml)",
                "price": 299,
                "mrp": 399,
                "badge": "एसिड-फ्री फर्श सुरक्षा",
                "description": "नीम, लेमनग्रास और पाइन ऑयल से निर्मित। फर्श को चमकाए, मक्खी-मच्छरों को दूर रखे और बच्चों व पालतू जानवरों के लिए 100% सुरक्षित।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            },
            {
                "id": "bio_dishwash_gel",
                "name": "Bio-Enzyme Dishwash Liquid Gel (500ml)",
                "price": 269,
                "mrp": 349,
                "badge": "शून्य रासायनिक अवशेष",
                "description": "रीठा व नींबू का प्राकृतिक सत्व। चिकनाई को तुरंत काटे, बर्तनों पर कोई रासायनिक परत नहीं छोड़ता और हाथों की त्वचा को मुलायम रखता है।",
                "image": "/images/banners/pashu-palan-banner.jpg"
            }
        ]
    },
    {
        "id": "page_health_sexual_wellness",
        "slug": "health-sexual-wellness",
        "name": "⚡ पौरुष शक्ति व यौन स्वास्थ्य",
        "url": "/health/sexual-wellness.html",
        "category": "Healthcare Sub-page",
        "status": "active",
        "theme_primary": "#b45309",
        "theme_dark": "#78350f",
        "fb_pixel": true,
        "ga_tag": true,
        "ticker_text": "⚡ भ्रामक प्रचार व केमिकल दवाओं से सावधान • 100% सुरक्षित प्राकृतिक पोषण, पेल्विक योगासन व वैज्ञानिक लाइफस्टाइल से पाएं खोई हुई शक्ति • 🩺 24×7 गोपनीय AI डॉक्टर परामर्श",
        "hero_slides": [
            {
                "image": "/images/banners/hero_slide-1003986653-688530-c5yk.webp",
                "tag": "⚡ VITALITY & MEN'S HEALTH",
                "title": "पौरुष कमजोरी: भ्रामक दवाओं से बचें, वैज्ञानिक समाधान",
                "subtitle": "नसों में ब्लड फ्लो, टेस्टोस्टेरोन और सहनशक्ति का 100% सुरक्षित प्राकृतिक समाधान।",
                "cta_text": "💬 विशेषज्ञ सलाह",
                "cta_link": "https://wa.me/917974422572",
                "cta_secondary_text": "📦 हर्बल उत्पाद",
                "cta_secondary_link": "#sec-products",
                "banner_mode": "full"
            },
            {
                "image": "/images/banners/hero_slide-ed67-970852-vf7e.webp",
                "tag": "🥗 NATURAL PROTOCOL",
                "title": "24-घंटे का टेस्टोस्टेरोन व शक्ति वर्धक डाइट चार्ट",
                "subtitle": "जिंक, ओमेगा-3 व पेल्विक केगेल व्यायाम से नसों को दें नई ताकत।",
                "cta_text": "🥗 डाइट चार्ट पढ़ें",
                "cta_link": "#sec-diet",
                "cta_secondary_text": "🛒 उत्पाद देखें",
                "cta_secondary_link": "#sec-products",
                "banner_mode": "full"
            },
            {
                "image": "/images/banners/hero_slide-youn-334-893093-m2u5.webp",
                "tag": "💪 नेचुरल वाइटैलिटी",
                "title": "पुरुष जीवन शक्ति व स्टैमिना वर्धक पोषण",
                "subtitle": "Naturamore For Him व Men's Wellness द्वारा ऊर्जा संवर्धन",
                "cta_text": "🛒 अभी आर्डर करें",
                "cta_link": "#sec-products",
                "cta_secondary_text": "⭐ रिव्यू पढ़ें",
                "cta_secondary_link": "#sec-reviews",
                "banner_mode": "full"
            }
        ],
        "sections_order": [
            "sec_ticker",
            "sec_hero_slider",
            "sec_kpi_badges",
            "sec_page_kpi_sections",
            "sec_scientific_breakdown",
            "sec_diet",
            "sec_products",
            "sec_faqs",
            "sec_videos",
            "sec_reviews",
            "sec_help_support"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-shield-halved",
                "title": "100% केमिकल व स्टेरॉइड फ्री",
                "desc": "शून्य साइड इफेक्ट्स। दिल, किडनी और लिवर के लिए 100% सुरक्षित प्राकृतिक पोषण।"
            },
            {
                "icon": "fa-bolt",
                "title": "टेस्टोस्टेरोन पुनरुद्धार",
                "desc": "प्राकृतिक जिंक, अश्वगंधा व मूसली से पुरुष हार्मोन का प्राकृतिक संतुलन।"
            }
        ],
        "videos": [],
        "marketing_cards": [],
        "reviews": [],
        "faqs": [],
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे पौरुष व यौन स्वास्थ्य पर गोपनीय और सुरक्षित परामर्श चाहिए।"
        },
        "audio_title": "पौरुष शक्ति व यौन स्वास्थ्य समाधान",
        "audio_script": "नमस्ते {name} जी! पौरुष शक्ति व यौन स्वास्थ्य पेज पर आपका स्वागत है।",
        "products": [
            {
                "id": "SW001",
                "name": "Naturamore For Him (वाइटैलिटी न्यूट्रास्यूटिकल)",
                "price": 1425,
                "mrp": 1425,
                "badge": "पुरुष स्वास्थ्य व स्टैमिना",
                "description": "अश्वगंधा, गोखरू, सफेद मूसली, जिनसेंग व 72% प्लांट प्रोटीन। शारीरिक सहनशक्ति, स्टैमिना और प्राकृतिक टेस्टोस्टेरोन स्तर को सुदृढ़ करे।",
                "image": "/images/products/product-889-1-398356-hvb9.webp"
            }
        ]
    },
    {
        "id": "page_health_dental_care",
        "slug": "dental-care",
        "name": "दंत व मसूड़े सुरक्षा (Dental & Oral Care)",
        "url": "/health/dental-care.html",
        "category": "Healthcare Sub-page",
        "status": "published",
        "theme_primary": "#0d9488",
        "theme_dark": "#134e4a",
        "ticker_text": "🦷 35,000+ परिवारों ने केमिकल-मुक्त हर्बल दंत सुरक्षा अपनाई | पायरिया, झनझनाहट व छालों से स्थायी मुक्ति | 24×7 WhatsApp AI डॉक्टर परामर्श सक्रिय!",
        "audio_title": "दंत सुरक्षा व फ्लोराइड सच",
        "audio_script": "नमस्ते, आरोग्यम दंत सुरक्षा मंच में आपका स्वागत है। जानें मार्केट के टूथपेस्ट का फ्लोराइड सच और पायरिया व सेंसिटिविटी का आयुर्वेदिक समाधान।",
        "audio_url": "",
        "og_title": "🦷 क्या आपका टूथपेस्ट आपके दांतों को धीरे-धीरे सड़ा रहा है? फ्लोराइड का कड़वा सच",
        "og_image": "/images/banners/health-banner.jpeg",
        "og_description": "मार्केट के केमिकल टूथपेस्ट, पायरिया, मुंह के छाले और दांतों में झनझनाहट (Sensitivity) का स्थायी आयुर्वेदिक समाधान व दंत पोषण गाइड।",
        "share_message": "दांतों में ठंडा-गर्म लगना, पायरिया व मार्केट टूथपेस्ट के फ्लोराइड नुकसान से बचने की संपूर्ण गाइड देखें: {url}",
        "floating_banner": {
            "title": "हर्बल दंत सुरक्षा",
            "subtitle": "केमिकल-मुक्त पेस्ट",
            "image": "/images/banners/health-banner.jpeg",
            "link": "#sec-products"
        },
        "fb_pixel": true,
        "ga_tag": true,
        "hero_slides": [
            {
                "image": "/images/banners/health-banner.jpeg",
                "tag": "🦷 100% FLUORIDE-FREE HERBAL DENTAL",
                "title": "मार्केट के फ्लोराइड टूथपेस्ट का खतरनाक सच व पायरिया मुक्ति",
                "subtitle": "केमिकल फोमिंग पेस्ट से इनेमल घिसना, ठंडा-गर्म लगना और मसूड़ों से खून आना बंद करें। नीम, बबूल, लौंग व कपूर का प्राकृतिक सुरक्षा चक्र।",
                "cta_text": "AI डॉक्टर से मुफ़्त सलाह लें",
                "cta_link": "https://wa.me/917974422572?text=नमस्ते, मुझे दंत व मसूड़े समस्या परामर्श चाहिए",
                "cta_secondary_text": "🔬 फ्लोराइड का सच पढ़ें ↓",
                "cta_secondary_link": "#sec-scientific-breakdown",
                "banner_mode": "card"
            },
            {
                "image": "/images/banners/health-banner.jpeg",
                "tag": "🌿 AYURVEDIC ORAL DETOX",
                "title": "मुंह के छाले, दुर्गंध व सेंसिटिविटी का डाइट चार्ट",
                "subtitle": "ऑयल पुलिंग (तिल तेल कुल्ला), मुलेठी, फिटकरी व त्रिफला से मुंह के बैक्टीरिया और एसिडिटी को जड़ से शांत करें।",
                "cta_text": "🥗 ओरल डाइट चार्ट पढ़ें",
                "cta_link": "#sec-diet",
                "cta_secondary_text": "📦 हर्बल पेस्ट देखें",
                "cta_secondary_link": "#sec-products",
                "banner_mode": "card"
            }
        ],
        "sections_order": [
            "sec-hero-slider",
            "sec-scientific-breakdown",
            "sec-diet",
            "sec-products",
            "sec-reviews",
            "sec-faqs",
            "sec-videos"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-shield-halved",
                "title": "100% फ्लोराइड फ्री",
                "desc": "शून्य केमिकल डिटर्जेंट (No SLS), बच्चों व बड़ों के लिए पूर्णतः सुरक्षित।"
            },
            {
                "icon": "fa-tooth",
                "title": "पायरिया व बदबू से मुक्ति",
                "desc": "नीम, बबूल व लौंग से मसूड़ों की सूजन व खून आना 7 दिनों में बंद।"
            },
            {
                "icon": "fa-snowflake",
                "title": "सेंसिटिविटी सील",
                "desc": "ठंडा-गर्म लगने की समस्या का प्राकृतिक डेंटिनल ट्यूब सीलिंग समाधान।"
            }
        ],
        "marketing_cards": [],
        "videos": [],
        "reviews_heading": "10 वास्तविक दंत सुरक्षा सफलता अनुभव",
        "reviews_badge": "⭐ 100% संतुष्ट उपयोगकर्ता",
        "reviews": [
            {
                "name": "विकास चतुर्वेदी",
                "location": "रीवा, मध्य प्रदेश",
                "rating": 5,
                "comment": "ठंडा पानी पीते ही दांतों में भयंकर झनझनाहट होती थी। हर्बल दंत पेस्ट और तिल तेल कुल्ला करने से 10 दिन में सेंसिटिविटी खत्म हो गई।"
            },
            {
                "name": "रमेश पाटीदार",
                "location": "इंदौर, मध्य प्रदेश",
                "rating": 5,
                "comment": "ब्रश करते ही मसूड़ों से खून आता था। डॉक्टर ने पायरिया बताया था। 3 हफ्ते में खून आना 100% बंद हो गया और सांसों की दुर्गंध दूर हुई।"
            },
            {
                "name": "सुमित्रा देवी",
                "location": "वाराणसी, उत्तर प्रदेश",
                "rating": 5,
                "comment": "हर महीने मुंह में दर्दनाक छाले हो जाते थे। फ्लोराइड पेस्ट बंद करके जबसे हर्बल पेस्ट शुरू किया, छाले दोबारा कभी नहीं निकले।"
            },
            {
                "name": "कविता शर्मा",
                "location": "जयपुर, राजस्थान",
                "rating": 5,
                "comment": "मेरे 7 साल के बेटे के दांतों में पीलापन आ रहा था। फ्लोराइड फ्री पेस्ट से उसके दांत एकदम साफ और स्वस्थ हो गए हैं।"
            },
            {
                "name": "राजेश कुशवाहा",
                "location": "सतना, मध्य प्रदेश",
                "rating": 5,
                "comment": "दांतों में कीड़े का दर्द रहता था, डेंटिस्ट ने रूट कैनाल बोला था। लौंग-कपूर हर्बल मंजन से दर्द शांत हो गया।"
            },
            {
                "name": "अमित वर्मा",
                "location": "लखनऊ, उत्तर प्रदेश",
                "rating": 5,
                "comment": "ऑयल पुलिंग की विधि इस पेज पर पढ़कर शुरू की। पूरे मुंह में गजब का हल्कापन और ताजगी महसूस होती है।"
            },
            {
                "name": "हरप्रीत सिंह",
                "location": "अंबाला, पंजाब",
                "rating": 5,
                "comment": "मार्केट के लाल-नीले केमिकल पेस्ट से हमेशा मुंह सूखता था। इस आयुर्वेदिक पेस्ट में कोई केमिकल नहीं है।"
            },
            {
                "name": "मंजू मिश्रा",
                "location": "प्रयागराज, उत्तर प्रदेश",
                "rating": 5,
                "comment": "व्हाट्सएप पर AI डॉक्टर ने नमक-हल्दी मालिश का जो तरीका बताया, उससे मेरे मसूड़े काफी टाइट हो गए।"
            },
            {
                "name": "दिनेश जोशी",
                "location": "कोटा, राजस्थान",
                "rating": 5,
                "comment": "दांतों का पीला टार्टर 1 महीने में साफ होने लगा और मुस्कान में आत्मविश्वास वापस आ गया।"
            },
            {
                "name": "प्रकाश नायर",
                "location": "भोपाल, मध्य प्रदेश",
                "rating": 5,
                "comment": "ऑर्डर 3 दिन में सुरक्षित पैक होकर घर आ गया। हर परिवार को यह पेज जरूर पढ़ना चाहिए।"
            }
        ],
        "faqs_heading": "दांतों व मसूड़ों से जुड़े 10 जरूरी सवाल",
        "faqs_badge": "❓ जरूरी प्रश्नोत्तर",
        "faqs": [
            {
                "q": "फ्लोराइड टूथपेस्ट बच्चों और बड़ों को क्यों नुकसान पहुंचाता है?",
                "a": "फ्लोराइड एक औद्योगिक उप-उत्पाद है जो शरीर में जमा होकर फ्लोरोसिस पैदा करता है। बच्चे अक्सर टूथपेस्ट निगल लेते हैं जिससे उनके थायरॉइड और पेट पर गहरा बुरा असर पड़ता है।"
            },
            {
                "q": "पायरिया से मसूड़ों से खून आना कैसे रुक सकता है?",
                "a": "नीम, बबूल और लौंग युक्त पेस्ट से मसूड़ों के बैक्टीरिया नष्ट होते हैं। साथ ही तिल के तेल से ऑयल पुलिंग और सरसों तेल-सेंधा नमक मालिश से 7-10 दिनों में खून आना बंद हो जाता है।"
            },
            {
                "q": "ठंडा या गर्म लगने (Sensitivity) का पक्का उपाय क्या है?",
                "a": "केमिकल वाले घिसाई करने वाले टूथपेस्ट तुरंत बंद करें। हर्बल पेस्ट और मुलेठी-फिटकरी के कुल्ले से खुली हुई डेंटिनल ट्यूब्स सील हो जाती हैं और झनझनाहट बंद हो जाती है।"
            },
            {
                "q": "मुंह के बार-बार होने वाले छालों का कारण क्या है?",
                "a": "टूथपेस्ट में मौजूद SLS केमिकल और पेट की अत्यधिक गर्मी (कब्ज व एसिडिटी)। हर्बल टूथपेस्ट और त्रिफला पानी से कुल्ला करने से छाले जड़ से मिटते हैं।"
            },
            {
                "q": "क्या हिलते हुए दांत दोबारा मजबूत हो सकते हैं?",
                "a": "शुरुआती और मध्यम अवस्था में मसूड़ों की सूजन घटाकर और सफेद तिल, कैल्शियम डाइट व बबूल दातुन से मसूड़ों की पकड़ वापस मजबूत की जा सकती है।"
            },
            {
                "q": "ऑयल पुलिंग (Oil Pulling) करने का सही तरीका क्या है?",
                "a": "सुबह ब्रश करने से पहले 1 चम्मच कच्ची घानी का तिल या नारियल तेल मुंह में लें। इसे 5 से 10 मिनट मुंह के अंदर चलाएं और फिर थूककर गुनगुने पानी से कुल्ला कर लें।"
            },
            {
                "q": "सांसों की बदबू (Bad Breath) का स्थायी हल क्या है?",
                "a": "जीभ की नियमित तांबे के छिलके से सफाई, लौंग-इलायची का सेवन और रात को सोते समय हर्बल पेस्ट से 2 मिनट सफाई करने से बदबू हमेशा के लिए दूर हो जाती है।"
            },
            {
                "q": "क्या यह हर्बल पेस्ट बच्चों के लिए सुरक्षित है?",
                "a": "हाँ! 100% प्राकृतिक जड़ी-बूटियों (नीम, लौंग, बबूल) से निर्मित होने के कारण यह बच्चों व बड़ों दोनों के लिए पूर्णतः सुरक्षित है।"
            },
            {
                "q": "क्या उत्पाद सीधे व्हाट्सएप पर ऑर्डर किए जा सकते हैं?",
                "a": "हाँ! आप सीधे व्हाट्सएप बटन दबाकर डिस्काउंट के साथ कैश ऑन डिलीवरी (COD) पर ऑर्डर दे सकते हैं।"
            },
            {
                "q": "क्या इन सप्लीमेंट्स के साथ डॉक्टर द्वारा चल रही नियमित दवाएं बंद करनी होंगी? (महत्वपूर्ण डिस्क्लेमर)",
                "a": "बिल्कुल नहीं! अपने डॉक्टर द्वारा चल रही किसी भी नियमित या एलोपैथिक दवा को बिना डॉक्टरी सलाह के कभी बंद न करें। यह प्रमाणित आयुर्वेदिक न्यूट्रास्युटिकल व आहार पूरक उत्पाद हैं जो शरीर के प्राकृतिक बचाव (Preventive Wellness) के लिए हैं, यह कोई मेडिकल दवा या प्रिस्क्रिप्शन नहीं हैं।"
            }
        ],
        "ladder_header": null,
        "career_ladder": [],
        "health_diseases": [],
        "crops": [],
        "pashu_cards": [],
        "products": [
            {
                "id": "ns_herbs_toothpaste",
                "name": "Herbal Dental Paste Pack Of 2 (125g x 2)",
                "title": "Herbal Dental Paste Pack Of 2 125 GMS",
                "category": "herbs_more",
                "category_label": "हर्ब्स एंड मोर ओरल केयर",
                "badge": "🦷 100% फ्लोराइड फ्री पायरिया रक्षक",
                "mrp": 280,
                "price": 280,
                "discount_pct": 0,
                "pack_size": "125g x 2 (डबल पैक)",
                "dose": "दिन में 2 बार (सुबह व रात को सोने से पहले) ब्रश करें।",
                "image": "/images/products/product-herbal-dental-past-769002-jp9k.webp",
                "description": "नीम, लौंग, बबूल व मुलेठी युक्त 100% फ्लोराइड-मुक्त आयुर्वेदिक टूथपेस्ट। पायरिया, मसूड़ों से खून, सांसों की बदबू व सेंसिटिविटी से 100% स्थायी राहत।"
            }
        ],
        "page_kpi_sections": [],
        "clinical_breakdown": {
            "badge_text": "🔬 वैज्ञानिक विश्लेषण",
            "main_title": "दांतों की समस्याएं: फ्लोराइड का खतरा, लक्षण व कारण",
            "subtitle": "मार्केट टूथपेस्ट के नुकसान, पायरिया व सेंसिटिविटी",
            "cards": [
                {
                    "id": "CB_DENTAL_1",
                    "title": "❓ मार्केट के टूथपेस्ट का नुकसान व कारण",
                    "badge": "हानिकारक केमिकल",
                    "color": "#0f766e",
                    "image": "/images/banners/health-banner.jpeg",
                    "points": [
                        "फ्लोराइड टॉक्सिसिटी (Dental Fluorosis): मार्केट के 90% टूथपेस्ट में सोडियम मोनोफ्लोरोफॉस्फेट होता है, जो बच्चों के पेट में जाकर हड्डियों व दांतों को खोखला करता है।",
                        "एसएलएस (SLS Foaming Agent): जो केमिकल डिटर्जेंट शैम्पू में झाग बनाता है, वही टूथपेस्ट में मुंह की आंतरिक परत (Oral Mucosa) को छीलकर बार-बार छाले पैदा करता है।",
                        "इनेमल इरोशन (Enamel Wear): केमिकल एब्रेसिव्स दांतों की कुदरती चमक व सुरक्षा परत को घिस देते हैं, जिससे डेंटिन खुल जाता है।",
                        "पेट की गर्मी व पित्त असंतुलन: अधिक मिर्च-मसाले, कब्ज और पित्त दोष से मुंह में दुर्गंध व छाले उत्पन्न होते हैं।"
                    ],
                    "remedy": "नीम, बबूल, लौंग व कपूर युक्त 100% हर्बल टूथपेस्ट अपनाएं और त्रिफला पानी से कुल्ला करें।",
                    "whatsapp_btn": {
                        "text": "AI डॉक्टर से परामर्श लें"
                    },
                    "catalog_btn": {
                        "text": "हर्बल पेस्ट देखें →"
                    }
                },
                {
                    "id": "CB_DENTAL_2",
                    "title": "⚠️ मुख्य लक्षण (Symptoms)",
                    "badge": "लक्षण पहचानें",
                    "color": "#0d9488",
                    "image": "/images/banners/health-banner.jpeg",
                    "points": [
                        "ठंडा-गर्म संवेदनशीलता (Tooth Sensitivity): ठंडा पानी पीते ही या गर्म चाय पीते समय दांतों में तेज करंट जैसी झनझनाहट।",
                        "पायरिया (Pyorrhea): ब्रश करते समय मसूड़ों से खून आना, मसूड़ों का ढीला पड़ना और सांसों से असहनीय दुर्गंध।",
                        "मुंह के बार-बार छाले (Mouth Ulcers): जीभ और गालों के अंदर सफेद-लाल दर्दनाक छाले जो खाना-पीना दूभर कर दें।",
                        "दांतों का पीलापन व कीड़ा (Plaque & Cavity): दांतों की जड़ों में टार्टर की काली-पीली परत जमना और दांतों का खोखला होना।"
                    ],
                    "remedy": "सेंधा नमक व सरसों तेल से मसूड़ों की मालिश करें और तिल तेल से ऑयल पुलिंग करें।",
                    "whatsapp_btn": {
                        "text": "लक्षणों पर सलाह लें"
                    },
                    "catalog_btn": {
                        "text": "दंत किट देखें →"
                    }
                },
                {
                    "id": "CB_DENTAL_3",
                    "title": "🚨 साइड इफेक्ट्स व भारत का डेटा (Risks)",
                    "badge": "गंभीर खतरे",
                    "color": "#dc2626",
                    "image": "/images/banners/health-banner.jpeg",
                    "points": [
                        "दांत गिरने की नौबत: पायरिया को अनदेखा करने से मसूड़ों की पकड़ खत्म हो जाती है और 35-40 की उम्र में दांत हिलकर गिरने लगते हैं।",
                        "रूट कैनाल व महंगे इलाज: कीड़ा नसों (Pulp) तक पहुंचकर असहनीय दर्द और हजारों रुपयों के महंगे डेंटल ऑपरेशन पर मजबूर करता है।",
                        "हृदय रोगों से कनेक्शन: मेडिकल शोधों के अनुसार मसूड़ों के बैक्टीरिया (P. gingivalis) रक्त में घुलकर धमनियों में ब्लॉकेज पैदा कर सकते हैं।"
                    ],
                    "remedy": "केमिकल पेस्ट तुरंत बंद करें और प्राकृतिक एंटी-बैक्टीरियल दंत सुरक्षा अपनाएं।",
                    "whatsapp_btn": {
                        "text": "इमरजेंसी सलाह लें"
                    },
                    "catalog_btn": {
                        "text": "उपचार देखें →"
                    }
                }
            ]
        },
        "admin_edited": 1791696253046,
        "netsurf_plan": null,
        "diet_exercise": {
            "diet": {
                "title": "दांतों व मसूड़ों को वज्र जैसा मजबूत बनाने का आहार",
                "items": [
                    "🌅 सुबह: 1 चम्मच सफेद तिल खूब चबाकर खाएं (कैल्शियम का सबसे बड़ा स्रोत) + 1 गिलास गुनगुना पानी।",
                    "🍳 नाश्ता: कच्चा आंवला या आंवला जूस (विटामिन सी मसूड़ों के कोलेजन को मजबूत करता है)।",
                    "🍛 दोपहर भोजन: हरी पत्तेदार सब्जियां, दही व कच्चा सलाद (गाजर, खीरा चबाने से दांतों की प्राकृतिक सफाई होती है)।",
                    "☕ शाम: मुलेठी की हर्बल चाय (मुंह के छालों व बैक्टीरिया को खत्म करती है)।",
                    "🍲 रात: भोजन के बाद गुनगुने पानी में चुटकी भर सेंधा नमक व हल्दी डालकर 2 मिनट कुल्ला (Gargle) करें।"
                ],
                "images": []
            },
            "exercise": {
                "title": "दंत मजबूती व मसूड़ों की मालिश (आयुर्वेदिक क्रियाएं)",
                "items": [
                    "1. गंडूष / ऑयल पुलिंग: सुबह खाली पेट 1 चम्मच तिल का तेल या नारियल तेल मुंह में 5 मिनट घुमाएं और थूक दें। यह पायरिया का रामबाण इलाज है।",
                    "2. मसूड़ों की उंगली से मालिश: सरसों के तेल में चुटकी भर सेंधा नमक व हल्दी मिलाकर तर्जनी उंगली से मसूड़ों की 2 मिनट मालिश करें।",
                    "3. बबूल व नीम दातुन: हफ्ते में 2 बार नीम या बबूल की दातुन से दांत साफ करें।",
                    "4. केमिकल-मुक्त हर्बल पेस्ट: लौंग, दालचीनी व मुलेठी युक्त आयुर्वेदिक टूथपेस्ट का ही उपयोग करें।"
                ],
                "images": []
            }
        },
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे दांतों व मसूड़ों की समस्या के बारे में परामर्श चाहिए।"
        }
    },
    {
        "id": "page_health_liver_care",
        "slug": "liver-care",
        "name": "लिवर केयर व फैटी लिवर डिटॉक्स (Liver Care & Detox)",
        "url": "/health/liver-care.html",
        "category": "Healthcare Sub-page",
        "status": "published",
        "theme_primary": "#b45309",
        "theme_dark": "#78350f",
        "ticker_text": "🫀 40,000+ लोगों ने फैटी लिवर रिवर्स किया | SGOT, SGPT व बिलीरुबिन सामान्य | 24×7 WhatsApp AI डॉक्टर परामर्श सक्रिय!",
        "audio_title": "लिवर स्वास्थ्य व फैटी लिवर सच",
        "audio_script": "नमस्ते, आरोग्यम लिवर केयर मंच में आपका स्वागत है। जानें फैटी लिवर ग्रेड 1-3, सिरोसिस और लिवर फेलियर से बचाव का आयुर्वेदिक समाधान।",
        "audio_url": "",
        "og_title": "🫀 क्या आपका लिवर धीरे-धीरे फेल हो रहा है? फैटी लिवर और सिरोसिस का कड़वा सच",
        "og_image": "/images/banners/og_image-health-og-676433-sb3k.webp",
        "og_description": "भारत में हर 3 में से 1 व्यक्ति फैटी लिवर का शिकार! लिवर सिरोसिस, पीलिया, पेट में भारीपन व थकान का संपूर्ण आयुर्वेदिक डिटॉक्स व डाइट चार्ट।",
        "share_message": "फैटी लिवर, पीलिया व लिवर सिरोसिस से बचने का संपूर्ण आयुर्वेदिक डिटॉक्स व डाइट प्लान देखें: {url}",
        "floating_banner": {
            "title": "लिवर डिटॉक्स किट",
            "subtitle": "फैटी लिवर रिवर्सल",
            "image": "/images/banners/og_image-health-og-676433-sb3k.webp",
            "link": "#sec-products"
        },
        "fb_pixel": true,
        "ga_tag": true,
        "hero_slides": [
            {
                "image": "/images/banners/og_image-health-og-676433-sb3k.webp",
                "tag": "🫀 100% NATURAL LIVER REJUVENATION",
                "title": "फैटी लिवर, सिरोसिस व लिवर फेलियर का सच व समाधान",
                "subtitle": "लिवर शरीर की सबसे बड़ी केमिकल लैब है जो 500+ कार्य संभालती है। कुटकी, भूमि आंवला, कालमेघ व मिल्क थीस्ल से लिवर की चर्बी पिघलाएं और नए सेल्स बनाएं।",
                "cta_text": "AI डॉक्टर से मुफ़्त सलाह लें",
                "cta_link": "https://wa.me/917974422572?text=नमस्ते, मुझे फैटी लिवर व लिवर डिटॉक्स परामर्श चाहिए",
                "cta_secondary_text": "🔬 लिवर फेलियर डेटा पढ़ें ↓",
                "cta_secondary_link": "#sec-scientific-breakdown",
                "banner_mode": "card"
            },
            {
                "image": "/images/banners/health-banner.jpeg",
                "tag": "🥗 LIVER DETOX DIET",
                "title": "फैटी लिवर रिवर्सल डाइट चार्ट व उपवास प्रोटोकॉल",
                "subtitle": "पपीता, चुकंदर, हरी सब्जियां और 16 घंटे की इंटरमिटेंट फास्टिंग से लिवर में जमा ट्राइग्लिसराइड्स और टॉक्सिन्स को बाहर निकालें।",
                "cta_text": "🥗 डाइट चार्ट पढ़ें",
                "cta_link": "#sec-diet",
                "cta_secondary_text": "📦 लिवर टॉनिक देखें",
                "cta_secondary_link": "#sec-products",
                "banner_mode": "card"
            }
        ],
        "sections_order": [
            "sec-hero-slider",
            "sec-scientific-breakdown",
            "sec-diet",
            "sec-products",
            "sec-reviews",
            "sec-faqs",
            "sec-videos"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-dna",
                "title": "SGOT / SGPT सामान्य",
                "desc": "लिवर एंजाइम्स व बिलीरुबिन को 30 दिनों में प्राकृतिक स्तर पर लाएं।"
            },
            {
                "icon": "fa-fire",
                "title": "फैटी लिवर ग्रेड 1-3 रिवर्सल",
                "desc": "ऑटोफैगी फास्टिंग व कालमेघ से लिवर पर जमी अतिरिक्त चर्बी घटाएं।"
            },
            {
                "icon": "fa-shield-halved",
                "title": "सिरोसिस से बचाव",
                "desc": "हेपेटिक कोशिकाओं का पुनर्जनन और लिवर फाइब्रोसिस की रोकथाम।"
            }
        ],
        "marketing_cards": [],
        "videos": [],
        "reviews_heading": "10 वास्तविक फैटी लिवर सफलता अनुभव",
        "reviews_badge": "⭐ 100% संतुष्ट मरीज",
        "reviews": [
            {
                "name": "सुरेश कुमार शर्मा",
                "location": "उज्जैन, मध्य प्रदेश",
                "rating": 5,
                "comment": "सोनोग्राफी में फैटी लिवर ग्रेड-2 आया था और पेट में भारीपन रहता था। 2 महीने न्यूट्रिलिवर और इस डाइट से ग्रेड-1 पर आ गया।"
            },
            {
                "name": "अनिल देशमुख",
                "location": "पुणे, महाराष्ट्र",
                "rating": 5,
                "comment": "SGPT 98 और SGOT 76 पहुंच गया था। कपालभाति और इस हर्बल कैप्सूल से 4 हफ्ते में दोनों एंजाइम्स पूरी तरह नॉर्मल हो गए।"
            },
            {
                "name": "राकेश बिष्ट",
                "location": "देहरादून, उत्तराखंड",
                "rating": 5,
                "comment": "हमेशा खट्टी डकारें और अपच रहता था। पपीता डाइट और पुनर्नवा काढ़े ने पेट का सारा कचरा साफ कर दिया।"
            },
            {
                "name": "महेश यादव",
                "location": "ग्वालियर, मध्य प्रदेश",
                "rating": 5,
                "comment": "शराब छोड़ने के बाद लिवर डिटॉक्स के लिए यह सप्लीमेंट लिया। भूख वापस खुलकर लगने लगी और कमजोरी खत्म हो गई।"
            },
            {
                "name": "प्रदीप गुप्ता",
                "location": "कानपुर, उत्तर प्रदेश",
                "rating": 5,
                "comment": "16 घंटे की ऑटोफैगी उपवास वाली सलाह बहुत काम आई। पेट की चर्बी 4 इंच घटी और लिवर बिल्कुल हल्का महसूस होता है।"
            },
            {
                "name": "संतोष पाटिल",
                "location": "कोल्हापुर, महाराष्ट्र",
                "rating": 5,
                "comment": "पीलिया होने के बाद शरीर में बहुत सुस्ती थी। न्यूट्रिलिवर लेने के 15 दिन बाद बिलीरुबिन एकदम नॉर्मल आ गया।"
            },
            {
                "name": "दीपक जैन",
                "location": "अहमदाबाद, गुजरात",
                "rating": 5,
                "comment": "व्हाट्सएप AI डॉक्टर ने जो डाइट चार्ट भेजा, वो बहुत वैज्ञानिक है। कोई भी साधारण व्यक्ति इसे आसानी से फॉलो कर सकता है।"
            },
            {
                "name": "विजय श्रीवास्तव",
                "location": "वाराणसी, उत्तर प्रदेश",
                "rating": 5,
                "comment": "लिवर में सूजन और दर्द रहता था। कुटकी और कालमेघ का असर बहुत तेज है, 10 दिन में दर्द बंद हो गया।"
            },
            {
                "name": "नरेंद्र सिंह",
                "location": "रोहतक, हरियाणा",
                "rating": 5,
                "comment": "कच्चा लहसुन और नींबू-हल्दी पानी से कोलेस्ट्रॉल और फैटी लिवर दोनों एक साथ सुधर गए।"
            },
            {
                "name": "कमलेश पाटीदार",
                "location": "रतलाम, मध्य प्रदेश",
                "rating": 5,
                "comment": "घर बैठे ऑर्डर 3 दिन में मिल गया। 100% ओरिजिनल प्रोडक्ट और पैकिंग बहुत अच्छी थी।"
            }
        ],
        "faqs_heading": "लिवर स्वास्थ्य से जुड़े 10 जरूरी सवाल",
        "faqs_badge": "❓ जरूरी प्रश्नोत्तर",
        "faqs": [
            {
                "q": "फैटी लिवर ग्रेड 1, 2 और 3 में क्या अंतर है?",
                "a": "ग्रेड 1 में लिवर पर 5-33% चर्बी होती है जो आसानी से रिवर्स होती है। ग्रेड 2 में 33-66% चर्बी और सूजन होती है। ग्रेड 3 में लिवर का बड़ा हिस्सा चर्बी से ढक जाता है जो सिरोसिस की ओर बढ़ता है।"
            },
            {
                "q": "क्या फैटी लिवर पूरी तरह ठीक (Reverse) हो सकता है?",
                "a": "हाँ! लिवर शरीर का एकमात्र अंग है जो दोबारा नए सेल्स बना सकता है (Regeneration)। सही डाइट, ऑटोफैगी और हर्बल न्यूट्रास्यूटिकल से ग्रेड 1 व 2 को 60 से 90 दिनों में पूरी तरह ठीक किया जा सकता है।"
            },
            {
                "q": "क्या बिना शराब पीने वालों को भी फैटी लिवर हो सकता है?",
                "a": "हाँ! इसे NAFLD (नॉन-अल्कोहलिक फैटी लिवर) कहते हैं। अत्यधिक चीनी, मैदा, रिफाइंड तेल, मोटापा और डायबिटीज के कारण भारत में 80% मरीज नॉन-अल्कोहलिक होते हैं।"
            },
            {
                "q": "SGOT और SGPT बढ़ने का क्या मतलब है?",
                "a": "ये लिवर सेल्स में पाए जाने वाले एंजाइम्स हैं। जब लिवर कोशिकाएं डैमेज या सूजती हैं, तो ये एंजाइम्स खून में रिसने लगते हैं। इनका बढ़ना लिवर सूजन (Hepatitis) का पक्का संकेत है।"
            },
            {
                "q": "ऑटोफैगी (Intermittent Fasting) से लिवर कैसे साफ होता है?",
                "a": "जब आप 14 से 16 घंटे कुछ नहीं खाते, तो शरीर ऊर्जा के लिए लिवर में जमा ट्राइग्लिसराइड्स और डेड सेल्स को खाना शुरू करता है। इसे ऑटोफैगी कहते हैं जो लिवर डिटॉक्स का सबसे अचूक तरीका है।"
            },
            {
                "q": "लिवर मरीज को खाने में क्या बिल्कुल बंद करना चाहिए?",
                "a": "शराब, रिफाइंड तेल (पाम ऑयल), मैदा, बेकरी उत्पाद, कोल्ड ड्रिंक्स, पैकेज्ड जूस और अधिक नमक पूरी तरह बंद करें।"
            },
            {
                "q": "क्या पपीता फैटी लिवर में सचमुच फायदेमंद है?",
                "a": "हाँ! पपीते में पपेन एंजाइम और उच्च एंटीऑक्सीडेंट होते हैं जो लिवर फाइब्रोसिस को रोकते हैं और पित्त के स्राव को तेज करते हैं।"
            },
            {
                "q": "Nutriliver कैप्सूल कितने दिन लेना चाहिए?",
                "a": "कम से कम 60 से 90 दिनों का नियमित कोर्स अनुशंसित है। इसके बाद सोनोग्राफी या LFT टेस्ट कराकर सुधार देखा जा सकता है।"
            },
            {
                "q": "क्या इसे गैस या एसिडिटी की दवाओं के साथ ले सकते हैं?",
                "a": "हाँ, यह 100% हर्बल है। दोनों के बीच 30 मिनट का अंतराल रखें। लिवर ठीक होने पर गैस-एसिडिटी अपने आप बंद हो जाती है।"
            },
            {
                "q": "क्या इन सप्लीमेंट्स के साथ डॉक्टर द्वारा चल रही नियमित दवाएं बंद करनी होंगी? (महत्वपूर्ण डिस्क्लेमर)",
                "a": "बिल्कुल नहीं! अपने डॉक्टर द्वारा चल रही किसी भी नियमित या एलोपैथिक दवा को बिना डॉक्टरी सलाह के कभी बंद न करें। यह प्रमाणित आयुर्वेदिक न्यूट्रास्युटिकल व आहार पूरक उत्पाद हैं जो शरीर के प्राकृतिक बचाव (Preventive Wellness) के लिए हैं, यह कोई मेडिकल दवा या प्रिस्क्रिप्शन नहीं हैं।"
            }
        ],
        "ladder_header": null,
        "career_ladder": [],
        "health_diseases": [],
        "crops": [],
        "pashu_cards": [],
        "products": [
            {
                "id": "ns_prod_85933",
                "name": "Nutriliver 30 NOS",
                "title": "Nutriliver 30 NOS (लिवर डिटॉक्स व सेल रिपेयर)",
                "category": "health",
                "category_label": "स्वास्थ्य नेचुरामोरे",
                "badge": "🫀 फैटी लिवर व हेपेटिक टॉनिक",
                "mrp": 450,
                "price": 450,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "1 कैप्सूल दिन में 2 बार भोजन के बाद गुनगुने पानी से लें।",
                "image": "/images/products/product-nutriliver-30-nos-446989-trp1.webp",
                "description": "कुटकी, कालमेघ, भृंगराज और पुनर्नवा हर्बल एक्सट्रैक्ट्स। फैटी लिवर को रिवर्स करने, बढ़े हुए SGOT/SGPT सामान्य करने और लिवर सेल्स को नया जीवन देने हेतु प्रमाणित आयुर्वेदिक कैप्सूल।"
            }
        ],
        "page_kpi_sections": [],
        "clinical_breakdown": {
            "badge_text": "🔬 वैज्ञानिक विश्लेषण",
            "main_title": "लिवर: शरीर का सबसे महत्वपूर्ण अंग, खराबी के कारण व खतरे",
            "subtitle": "NAFLD, सिरोसिस व भारत में लिवर फेलियर डेटा",
            "cards": [
                {
                    "id": "CB_LIVER_1",
                    "title": "❓ लिवर क्या है और क्यों खराब होता है?",
                    "badge": "खराबी के कारण",
                    "color": "#b45309",
                    "image": "/images/banners/og_image-health-og-676433-sb3k.webp",
                    "points": [
                        "शरीर का मास्टर फिल्टर: लिवर शरीर में खून से टॉक्सिन छानता है, पित्त (Bile) बनाकर पाचन करता है और विटामिन्स स्टोर करता है।",
                        "रिफाइंड तेल व जंक फूड (NAFLD): पाम ऑयल, मैदा और हाई फ्रुक्टोज कॉर्न सिरप सीधे लिवर में जाकर चर्बी (Triglycerides) के रूप में जमा होते हैं।",
                        "शराब व केमिकल दवाएं: अत्यधिक शराब या लगातार पेनकिलर्स/एंटीबायोटिक्स खाने से लिवर सेल्स सूजकर नष्ट होने लगते हैं।",
                        "इंसुलिन रेजिस्टेंस व मोटापा: पेट पर अतिरिक्त चर्बी होने से लिवर फैटी ग्रेड-1 से ग्रेड-3 में तब्दील हो जाता है।"
                    ],
                    "remedy": "कुटकी, कालमेघ व पुनर्नवा से लिवर डिटॉक्स करें और तला-भुना बंद करें।",
                    "whatsapp_btn": {
                        "text": "लिवर डॉक्टर सलाह"
                    },
                    "catalog_btn": {
                        "text": "डिटॉक्स किट देखें →"
                    }
                },
                {
                    "id": "CB_LIVER_2",
                    "title": "⚠️ मुख्य लक्षण (Symptoms)",
                    "badge": "प्रारंभिक लक्षण",
                    "color": "#d97706",
                    "image": "/images/banners/og_image-health-og-676433-sb3k.webp",
                    "points": [
                        "पेट के दाहिने हिस्से में भारीपन: पसलियों के ठीक नीचे लगातार हल्का दर्द या खिंचाव महसूस होना।",
                        "लगातार थकान व कमजोरी: पूरी नींद के बाद भी ऊर्जा की कमी और दिनभर सुस्ती छाई रहना।",
                        "पीलिया (Jaundice): आंखों, नाखूनों व पेशाब का पीला पड़ना (हाई बिलीरुबिन लेवल)।",
                        "पाचन की खराबी: भूख न लगना, उल्टी सा महसूस होना, खट्टी डकारें, गैस व त्वचा पर लगातार खुजली।"
                    ],
                    "remedy": "सुबह नींबू-हल्दी पानी लें और 14-16 घंटे की ऑटोफैगी उपवास शुरू करें।",
                    "whatsapp_btn": {
                        "text": "लक्षणों पर परामर्श"
                    },
                    "catalog_btn": {
                        "text": "उपाय देखें →"
                    }
                },
                {
                    "id": "CB_LIVER_3",
                    "title": "🚨 भारत में लिवर फेलियर का डेटा व खतरे (Risks)",
                    "badge": "गंभीर खतरे",
                    "color": "#dc2626",
                    "image": "/images/banners/og_image-health-og-676433-sb3k.webp",
                    "points": [
                        "डरावने आंकड़े: AIIMS व ICMR के अनुसार भारत में 38% वयस्क और 25% बच्चे नॉन-अल्कोहलिक फैटी लिवर (NAFLD) से ग्रस्त हैं।",
                        "लिवर सिरोसिस (Liver Cirrhosis): समय पर इलाज न होने से लिवर सिकुड़कर पत्थर जैसा सख्त हो जाता है, जिसे रिवर्स करना असंभव हो जाता है।",
                        "लिवर फेलियर व ट्रांसप्लांट: भारत में हर साल 2 लाख से अधिक लोग लिवर फेलियर से जान गंवाते हैं। ट्रांसप्लांट का खर्च ₹25-35 लाख तक होता है।"
                    ],
                    "remedy": "समय रहते फैटी लिवर ग्रेड 1 या 2 में ही आयुर्वेदिक न्यूट्रास्यूटिकल से रिवर्सल करें।",
                    "whatsapp_btn": {
                        "text": "तत्काल सलाह लें"
                    },
                    "catalog_btn": {
                        "text": "न्यूट्रिलिवर देखें →"
                    }
                }
            ]
        },
        "admin_edited": 1791696253047,
        "netsurf_plan": null,
        "diet_exercise": {
            "diet": {
                "title": "फैटी लिवर को 60 दिनों में रिवर्स करने का आहार",
                "items": [
                    "🌅 सुबह: 1 गिलास गुनगुने पानी में आधा नींबू + आधा चम्मच भुना जीरा व हल्दी पाउडर (लिवर की पित्त नलिकाओं की सफाई)।",
                    "🍳 नाश्ता: पपीता, चुकंदर व गाजर का सूप या दलिया। (पपीता लिवर के फाइब्रोसिस को रोकता है)।",
                    "🍛 दोपहर भोजन: हरी सब्जियां (लौकी, तोरई, परवल) + जौ-चने की रोटी + छाछ में भुना जीरा व हींग।",
                    "☕ शाम: ग्रीन टी या पुनर्नवा व मुलेठी का काढ़ा।",
                    "🍲 रात: हल्का मूंग दाल सूप और शाम 7:30 बजे के बाद कुछ न खाएं (14-16 घंटे की ऑटोफैगी उपवास लिवर की चर्बी जलाता है)।"
                ],
                "images": []
            },
            "exercise": {
                "title": "लिवर की कार्यक्षमता 2X बढ़ाने के व्यायाम व योगासन",
                "items": [
                    "1. कपालभाति प्राणायाम: रोज 15 मिनट खाली पेट कपालभाति करने से लिवर में ब्लड सर्कुलेशन बढ़ता है और फैटी सेल्स बर्न होते हैं।",
                    "2. मंडूकासन (Frog Pose): दोनों मुट्ठियों को नाभि के दोनों तरफ दबाकर आगे झुकें। यह लिवर व पैंक्रियाज को सीधे स्टिम्युलेट करता है।",
                    "3. भुजंगासन व धनुरासन: पेट के अंगों का खिंचाव कर फैट एक्युमुलेशन रोकता है।",
                    "4. 30 मिनट तेज वॉक: रोजाना 4 से 5 हजार कदम चलने से लिवर एंजाइम्स (SGOT/SGPT) 2 हफ्ते में सामान्य होते हैं।"
                ],
                "images": []
            }
        },
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे फैटी लिवर व लिवर स्वास्थ्य के बारे में परामर्श चाहिए।"
        }
    },
    {
        "id": "page_health_thyroid_care",
        "slug": "thyroid-care",
        "name": "थायरॉइड व मेटाबॉलिज्म केयर (Thyroid & Metabolism Care)",
        "url": "/health/thyroid-care.html",
        "category": "Healthcare Sub-page",
        "status": "published",
        "theme_primary": "#7c3aed",
        "theme_dark": "#4c1d95",
        "ticker_text": "🦋 25,000+ महिलाओं व पुरुषों ने TSH लेवल सामान्य किया | वजन व थकान से मुक्ति | 24×7 WhatsApp AI डॉक्टर परामर्श सक्रिय!",
        "audio_title": "थायरॉइड व लिवर कनेक्शन सच",
        "audio_script": "नमस्ते, आरोग्यम थायरॉइड केयर मंच में आपका स्वागत है। जानें TSH असंतुलन, लिवर-थायरॉइड कनेक्शन और हॉर्मोन संतुलन का आयुर्वेदिक समाधान।",
        "audio_url": "",
        "og_title": "🦋 क्या गोली खाने के बाद भी थायरॉइड ठीक नहीं हो रहा? लिवर-थायरॉइड का अनदेखा सच",
        "og_image": "/images/banners/health_card-2-585308-wpfz.webp",
        "og_description": "शरीर में 80% T4 को सक्रिय T3 में बदलने का काम लिवर करता है! थायरॉइड, अचानक वजन बढ़ना, बाल झड़ना व थकान का संपूर्ण आयुर्वेदिक व वैज्ञानिक डाइट चार्ट।",
        "share_message": "थायरॉइड, अचानक वजन बढ़ना व लिवर-थायरॉइड कनेक्शन का संपूर्ण आयुर्वेदिक समाधान देखें: {url}",
        "floating_banner": {
            "title": "थायरॉइड बैलेंस किट",
            "subtitle": "हॉर्मोनल संतुलन",
            "image": "/images/banners/health_card-2-585308-wpfz.webp",
            "link": "#sec-products"
        },
        "fb_pixel": true,
        "ga_tag": true,
        "hero_slides": [
            {
                "image": "/images/banners/health_card-2-585308-wpfz.webp",
                "tag": "🦋 THYROID-LIVER AXIS REVEALED",
                "title": "थायरॉइड की गोली खाने के बाद भी ठीक क्यों नहीं हो रहे? लिवर-थायरॉइड का सच",
                "subtitle": "शरीर में 80% निष्क्रिय T4 को सक्रिय T3 में बदलने का काम आपका लिवर करता है! TSH असंतुलन, अचानक वजन बढ़ना व थकान का संपूर्ण आयुर्वेदिक समाधान।",
                "cta_text": "AI डॉक्टर से मुफ़्त सलाह लें",
                "cta_link": "https://wa.me/917974422572?text=नमस्ते, मुझे थायरॉइड व हॉर्मोनल असंतुलन परामर्श चाहिए",
                "cta_secondary_text": "🔬 लिवर-थायरॉइड सच पढ़ें ↓",
                "cta_secondary_link": "#sec-scientific-breakdown",
                "banner_mode": "card"
            },
            {
                "image": "/images/banners/health-banner.jpeg",
                "tag": "🥗 HORMONE BALANCING DIET",
                "title": "थायरॉइड रिवर्सल डाइट चार्ट व प्राणायाम प्रोटोकॉल",
                "subtitle": "साबुत धनिया बीज का पानी, कद्दू के बीज (जिंक-सेलेनियम), उज्जयी प्राणायाम और अश्वगंधा से हॉर्मोन असंतुलन को प्राकृतिक रूप से ठीक करें।",
                "cta_text": "🥗 डाइट चार्ट पढ़ें",
                "cta_link": "#sec-diet",
                "cta_secondary_text": "📦 थायरॉइड किट देखें",
                "cta_secondary_link": "#sec-products",
                "banner_mode": "card"
            }
        ],
        "sections_order": [
            "sec-hero-slider",
            "sec-scientific-breakdown",
            "sec-diet",
            "sec-products",
            "sec-reviews",
            "sec-faqs",
            "sec-videos"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-dna",
                "title": "T4 to T3 कन्वर्जन एक्टिव",
                "desc": "लिवर को डिटॉक्स कर हॉर्मोन मेटाबॉलिज्म को तेज करें।"
            },
            {
                "icon": "fa-weight-scale",
                "title": "अचानक वजन बढ़ना बंद",
                "desc": "धीमी मेटाबॉलिज्म गति को 2X तेज कर सुस्ती व थकान मिटाएं।"
            },
            {
                "icon": "fa-shield-heart",
                "title": "100% केमिकल व स्टेरॉइड फ्री",
                "desc": "सेलेनियम, जिंक व अश्वगंधा का सुरक्षित आयुर्वेदिक पोषण।"
            }
        ],
        "marketing_cards": [],
        "videos": [],
        "reviews_heading": "10 वास्तविक थायरॉइड संतुलन अनुभव",
        "reviews_badge": "⭐ 100% संतुष्ट मरीज",
        "reviews": [
            {
                "name": "अनीता भारद्वाज",
                "location": "जयपुर, राजस्थान",
                "rating": 5,
                "comment": "TSH 8.4 पहुंच गया था और लगातार वजन बढ़ रहा था। धनिए का पानी और नेचुरामोरे पोषण से 2 महीने में TSH 4.1 पर आ गया।"
            },
            {
                "name": "शालिनी सिंह",
                "location": "लखनऊ, उत्तर प्रदेश",
                "rating": 5,
                "comment": "लिवर-थायरॉइड कनेक्शन वाली बात पढ़कर मेरी आंखें खुल गईं। लिवर डिटॉक्स शुरू करते ही थायरॉइड की थकान छू-मंतर हो गई।"
            },
            {
                "name": "रेखा पाटिल",
                "location": "नागपुर, महाराष्ट्र",
                "rating": 5,
                "comment": "थायरॉइड की वजह से बाल गुच्छों में गिर रहे थे। उज्जयी प्राणायाम और कद्दू के बीज से बाल झड़ना 15 दिन में बंद हुआ।"
            },
            {
                "name": "सीमा वर्मा",
                "location": "कानपुर, उत्तर प्रदेश",
                "rating": 5,
                "comment": "हाइपोथायरॉइडिज्म के कारण शरीर हमेशा ठंडा रहता था और सुस्ती छाई रहती थी। अब शरीर में जबरदस्त स्फूर्ति है।"
            },
            {
                "name": "प्रियंका जोशी",
                "location": "जोधपुर, राजस्थान",
                "rating": 5,
                "comment": "डॉक्टर ने जिंदगी भर गोली खाने को कहा था। 90 दिन इस डाइट प्लान को फॉलो करके मेरी दवा की आधी डोज कम हो गई।"
            },
            {
                "name": "सुनीता शर्मा",
                "location": "ग्वालियर, मध्य प्रदेश",
                "rating": 5,
                "comment": "चेहरे और आंखों के नीचे सुबह बहुत सूजन रहती थी। अश्वगंधा चाय और इस डाइट से सूजन पूरी गायब हो गई।"
            },
            {
                "name": "ममता मिश्रा",
                "location": "वाराणसी, उत्तर प्रदेश",
                "rating": 5,
                "comment": "पीरियड्स 3-3 महीने नहीं आते थे। हॉर्मोनल बैलेंस किट से साइकिल बिल्कुल नियमित हो गई है।"
            },
            {
                "name": "किरण यादव",
                "location": "दिल्ली",
                "rating": 5,
                "comment": "WhatsApp AI डॉक्टर ने मेरी ब्लड रिपोर्ट देखकर जो डाइट चार्ट बनाया, उसने मेरी जिंदगी बदल दी।"
            },
            {
                "name": "पूजा कुलश्रेष्ठ",
                "location": "आगरा, उत्तर प्रदेश",
                "rating": 5,
                "comment": "बिना कमजोरी के 3 महीने में 6 किलो वजन कम हुआ जो थायरॉइड के कारण बिल्कुल नहीं घट रहा था।"
            },
            {
                "name": "मंजू देवी",
                "location": "पटना, बिहार",
                "rating": 5,
                "comment": "ऑर्डर 3 दिन में घर पहुंच गया। पैकिंग बहुत शानदार थी और प्रोडक्ट 100% असरदार है।"
            }
        ],
        "faqs_heading": "थायरॉइड व मेटाबॉलिज्म से जुड़े 10 जरूरी सवाल",
        "faqs_badge": "❓ जरूरी प्रश्नोत्तर",
        "faqs": [
            {
                "q": "T4 और T3 में क्या अंतर है और लिवर का क्या रोल है?",
                "a": "थायरॉइड ग्रंथि 90% T4 बनाती है जो निष्क्रिय होता है। शरीर की कोशिकाएं केवल T3 का उपयोग करती हैं। T4 से आयोडीन का एक अणु हटाकर उसे सक्रिय T3 में बदलने का 80% काम लिवर करता है। इसलिए स्वस्थ लिवर के बिना थायरॉइड कभी ठीक नहीं हो सकता।"
            },
            {
                "q": "क्या थायरॉइड की एलोपैथिक गोली कभी बंद हो सकती है?",
                "a": "हाँ, प्राथमिक और मध्यम स्तर के थायरॉइड में जब पोषण और लिवर-थायरॉइड एक्सिस दुरुस्त हो जाता है, तो डॉक्टर की देखरेख में धीरे-धीरे खुराक कम करके गोली बंद की जा सकती है।"
            },
            {
                "q": "हाइपोथायरॉइड में वजन क्यों बढ़ता है?",
                "a": "थायरॉइड हॉर्मोन कम होने से बेसल मेटाबॉलिक रेट (BMR) 30-40% गिर जाता है। आप जो भी खाते हैं, वह ऊर्जा बनने के बजाय सीधे फैट और पानी (Water Retention) के रूप में जमा होने लगता है।"
            },
            {
                "q": "थायरॉइड में कौन सी चीजें खाने से बचना चाहिए (Goitrogens)?",
                "a": "कच्ची पत्तागोभी, फूलगोभी, ब्रोकोली, सोयाबीन, अत्यधिक मैदा और रिफाइंड चीनी खाने से बचें क्योंकि ये आयोडीन के अवशोषण को रोकते हैं। उबालकर खाने पर इनका प्रभाव कम हो जाता है।"
            },
            {
                "q": "साबुत धनिया बीज का पानी कैसे फायदा करता है?",
                "a": "धनिया के बीजों में उच्च एंटीऑक्सीडेंट और मिनरल्स होते हैं जो गले की ग्रंथि की सूजन शांत करते हैं और TSH स्तर को सामान्य करने में मदद करते हैं।"
            },
            {
                "q": "कद्दू के बीज (Pumpkin Seeds) थायरॉइड में क्यों जरूरी हैं?",
                "a": "कद्दू के बीजों में प्राकृतिक जिंक और सेलेनियम प्रचुर मात्रा में होता है, जो T4 को T3 में बदलने वाले एंजाइम (Deiodinase) के लिए अनिवार्य तत्व हैं।"
            },
            {
                "q": "उज्जयी प्राणायाम करने का सही तरीका क्या है?",
                "a": "गले की मांसपेशियों को हल्का सिकोड़ें और नाक से सांस लेते हुए गले से समुद्र की लहरों या खर्राटे जैसी हल्की ध्वनि निकालें। इसे रोज 10 से 15 मिनट करें।"
            },
            {
                "q": "क्या थायरॉइड में गर्भावस्था (Pregnancy) में समस्या आती है?",
                "a": "अनियंत्रित TSH से ओव्यूलेशन अनियमित हो जाता है। सही आयुर्वेदिक पोषण से TSH को 2.5 से नीचे लाकर सुरक्षित रूप से गर्भधारण किया जा सकता है।"
            },
            {
                "q": "Naturamore Women पाउडर कैसे लेना चाहिए?",
                "a": "1 चम्मच सुबह और 1 चम्मच शाम को गुनगुने दूध या पानी में मिलाकर भोजन से 30 मिनट पहले या बाद में लें।"
            },
            {
                "q": "क्या इन सप्लीमेंट्स के साथ डॉक्टर द्वारा चल रही नियमित दवाएं बंद करनी होंगी? (महत्वपूर्ण डिस्क्लेमर)",
                "a": "बिल्कुल नहीं! अपने डॉक्टर द्वारा चल रही किसी भी नियमित या एलोपैथिक दवा को बिना डॉक्टरी सलाह के कभी बंद न करें। यह प्रमाणित आयुर्वेदिक न्यूट्रास्युटिकल व आहार पूरक उत्पाद हैं जो शरीर के प्राकृतिक बचाव (Preventive Wellness) के लिए हैं, यह कोई मेडिकल दवा या प्रिस्क्रिप्शन नहीं हैं।"
            }
        ],
        "ladder_header": null,
        "career_ladder": [],
        "health_diseases": [],
        "crops": [],
        "pashu_cards": [],
        "products": [
            {
                "id": "ns_health_women",
                "name": "Naturamore Women 400g (हॉर्मोनल व थायरॉइड न्यूट्रिशन)",
                "title": "Naturamore Women 400g",
                "category": "health",
                "category_label": "स्वास्थ्य नेचुरामोरे",
                "badge": "🦋 हॉर्मोनल संतुलन व मेटाबॉलिज्म",
                "mrp": 1425,
                "price": 1425,
                "discount_pct": 0,
                "pack_size": "400 ग्राम",
                "dose": "1 चम्मच (10-15 ग्राम) दिन में 2 बार गुनगुने दूध या पानी में घोलकर पिएं।",
                "image": "/images/products/product--------------------009008-7r2u.webp",
                "description": "शतावरी, अश्वगंधा, जिंक, सेलेनियम, फोलिक एसिड और 13 आवश्यक विटामिन्स। थायरॉइड हॉर्मोन संतुलन, बालों का झड़ना रोकने, मेटाबॉलिज्म गति तेज करने और PCOD से राहत में अत्यंत लाभकारी।"
            }
        ],
        "page_kpi_sections": [],
        "clinical_breakdown": {
            "badge_text": "🔬 वैज्ञानिक विश्लेषण",
            "main_title": "थायरॉइड क्या है, क्यों होता है और लिवर का चौंकाने वाला रोल",
            "subtitle": "The Liver-Thyroid Axis, T4 to T3 Conversion",
            "cards": [
                {
                    "id": "CB_THYROID_1",
                    "title": "❓ थायरॉइड क्या है और क्यों होता है?",
                    "badge": "हॉर्मोन विज्ञान",
                    "color": "#7c3aed",
                    "image": "/images/banners/health_card-2-585308-wpfz.webp",
                    "points": [
                        "शरीर का स्पीडोमीटर: गले में तितली के आकार की ग्रंथि जो शरीर की कैलोरी बर्निंग, दिल की धड़कन व तापमान नियंत्रित करती है।",
                        "हाइपोथायरॉइडिज्म (Underactive): T3 व T4 कम होना और TSH बढ़ना - शरीर धीमा पड़ जाता है, तेजी से वजन बढ़ता है और ठंड लगती है।",
                        "हाइपरथायरॉइडिज्म (Overactive): हॉर्मोन का अत्यधिक स्राव - वजन तेजी से गिरना, दिल की धड़कन तेज होना और घबराहट।",
                        "मुख्य कारण: पुराना तनाव (हाई कोर्टिसोल), सेलेनियम व आयोडीन असंतुलन, ऑटोइम्यून (हाशिमोटो) और सुस्त लिवर।"
                    ],
                    "remedy": "धनिया बीज पानी, कद्दू बीज व अश्वगंधा से ग्रंथि को पोषण दें।",
                    "whatsapp_btn": {
                        "text": "हॉर्मोन डॉक्टर सलाह"
                    },
                    "catalog_btn": {
                        "text": "थायरॉइड किट देखें →"
                    }
                },
                {
                    "id": "CB_THYROID_2",
                    "title": "⚠️ मुख्य लक्षण (Symptoms)",
                    "badge": "लक्षण पहचानें",
                    "color": "#6d28d9",
                    "image": "/images/banners/health_card-2-585308-wpfz.webp",
                    "points": [
                        "अचानक वजन बढ़ना: कम खाने पर भी पेट, चेहरे और बाहों पर तेजी से सूजन व चर्बी चढ़ना।",
                        "अत्यधिक बाल झड़ना: कंघी करते समय बालों का गुच्छों में टूटना और त्वचा का अत्यधिक रूखा होना।",
                        "गंभीर थकान व डिप्रेशन: सुबह उठने पर भी शरीर में ऊर्जा न होना, मूड स्विंग्स और चिड़चिड़ापन।",
                        "महिलाओं में माहवारी असंतुलन: पीरियड्स में भारी ब्लीडिंग या महीनों तक रुकावट और गर्भधारण में रुकावट।"
                    ],
                    "remedy": "उज्जयी प्राणायाम और सर्वांगासन से गले में ब्लड सर्कुलेशन बढ़ाएं।",
                    "whatsapp_btn": {
                        "text": "लक्षणों पर परामर्श"
                    },
                    "catalog_btn": {
                        "text": "उपाय देखें →"
                    }
                },
                {
                    "id": "CB_THYROID_3",
                    "title": "🚨 साइड इफेक्ट्स व भारत का डेटा (Risks)",
                    "badge": "गंभीर खतरे",
                    "color": "#dc2626",
                    "image": "/images/banners/health_card-2-585308-wpfz.webp",
                    "points": [
                        "भारत में आंकड़े: भारत में 4.2 करोड़ से अधिक लोग थायरॉइड से पीड़ित हैं, जिनमें हर 8 में से 1 महिला इसकी शिकार है।",
                        "हार्ट फेलियर व कोलेस्ट्रॉल: अनकंट्रोल्ड हाइपोथायरॉइडिज्म से बैड कोलेस्ट्रॉल (LDL) बहुत बढ़ जाता है, जिससे हार्ट अटैक का खतरा 2 गुना हो जाता है।",
                        "बांझपन व PCOD: हॉर्मोनल असंतुलन से ओव्यूलेशन रुक जाता है और सिस्ट बनने लगते हैं।"
                    ],
                    "remedy": "केवल सिंथेटिक गोली पर निर्भर न रहें, लिवर-थायरॉइड दोनों का समग्र इलाज करें।",
                    "whatsapp_btn": {
                        "text": "तत्काल सलाह लें"
                    },
                    "catalog_btn": {
                        "text": "पोषण देखें →"
                    }
                }
            ]
        },
        "admin_edited": 1791696253047,
        "netsurf_plan": null,
        "diet_exercise": {
            "diet": {
                "title": "हॉर्मोन व मेटाबॉलिज्म तेज करने का दैनिक आहार",
                "items": [
                    "🌅 सुबह: रातभर भीगे साबुत धनिये के बीज का उबला पानी छानकर गुनगुना पिएं (थायरॉइड का प्राचीनतम घरेलू उपचार)।",
                    "🍳 नाश्ता: 1 चम्मच कद्दू के बीज (जिंक व सेलेनियम का खजाना) + भीगे 2 अखरोट + मूंग दाल चीला।",
                    "🍛 दोपहर भोजन: हरी सब्जियां, दाल, मल्टीग्रेन रोटी + 1 कटोरी दही में भुना जीरा। (सोयाबीन व पत्तागोभी कच्ची न खाएं)।",
                    "☕ शाम: अश्वगंधा व दालचीनी की हर्बल चाय (तनाव व कोर्टिसोल कम करती है)।",
                    "🍲 रात: हल्का सुपाच्य सूप व दलिया। रात को सोने से पहले आधा चम्मच नारियल तेल का सेवन मेटाबॉलिज्म बूस्ट करता है।"
                ],
                "images": []
            },
            "exercise": {
                "title": "गले की ग्रंथि को सक्रिय करने के प्राणायाम व योगासन",
                "items": [
                    "1. उज्जयी प्राणायाम (Ocean Breath): गले को सिकोड़कर खर्राटे जैसी आवाज के साथ सांस लेना। यह थायरॉइड ग्रंथि में सीधे ब्लड सप्लाई तेज करता है।",
                    "2. सर्वांगासन व हलासन: उल्टा लेटने से गुरुत्वाकर्षण के द्वारा गले में ताजा शुद्ध रक्त प्रवाहित होता है।",
                    "3. मत्स्यासन (Fish Pose): छाती व गर्दन का पूरा खिंचाव थायरॉइड हॉर्मोन स्राव को संतुलित करता है।",
                    "4. सिंहासन (Lion Pose): जीभ बाहर निकालकर गर्जना करना गले के टॉन्सिल व थायरॉइड को डिटॉक्स करता है।"
                ],
                "images": []
            }
        },
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे थायरॉइड व हॉर्मोनल असंतुलन के बारे में परामर्श चाहिए।"
        }
    },
    {
        "id": "page_health_heart_care",
        "slug": "heart-care",
        "name": "हृदय स्वास्थ्य व ब्लॉकेज केयर (Heart & Cardiac Care)",
        "url": "/health/heart-care.html",
        "category": "Healthcare Sub-page",
        "status": "published",
        "theme_primary": "#dc2626",
        "theme_dark": "#7f1d1d",
        "ticker_text": "❤️ 50,000+ लोगों ने सामान्य किया बीपी व कोलेस्ट्रॉल | धमनियों की प्राकृतिक सफाई | 24×7 WhatsApp AI डॉक्टर परामर्श सक्रिय!",
        "audio_title": "हार्ट अटैक, ब्लॉकेज व RHR गाइड",
        "audio_script": "नमस्ते, आरोग्यम कार्डियक केयर मंच में आपका स्वागत है। जानें भारत में कम उम्र में हार्ट अटैक का सच, रेस्टिंग हार्ट रेट और धमनियों की सफाई का उपाय।",
        "audio_url": "",
        "og_title": "❤️ क्या आपकी धमनियां धीरे-धीरे ब्लॉक हो रही हैं? भारत में कम उम्र में हार्ट अटैक का खौफनाक सच",
        "og_image": "/images/banners/health-banner.jpeg",
        "og_description": "25 से 45 साल में अचानक हार्ट अटैक क्यों? रेस्टिंग हार्ट रेट (RHR), सीने में भारीपन, सांस फूलने के लक्षण और धमनियों की प्राकृतिक सफाई की संपूर्ण आयुर्वेदिक गाइड।",
        "share_message": "हार्ट अटैक, धमनियों में ब्लॉकेज व रेस्टिंग हार्ट रेट से जुड़ी महत्वपूर्ण कार्डियक सुरक्षा गाइड देखें: {url}",
        "floating_banner": {
            "title": "कार्डियक केयर किट",
            "subtitle": "धमनियों की सुरक्षा",
            "image": "/images/banners/health-banner.jpeg",
            "link": "#sec-products"
        },
        "fb_pixel": true,
        "ga_tag": true,
        "hero_slides": [
            {
                "image": "/images/banners/health-banner.jpeg",
                "tag": "❤️ 100% NATURAL CARDIAC CARE",
                "title": "कम उम्र में हार्ट अटैक का सच व धमनियों में ब्लॉकेज सुरक्षा",
                "subtitle": "25 से 45 साल में अचानक सडन कार्डियक अरेस्ट क्यों? रेस्टिंग हार्ट रेट (RHR), सीने में भारीपन के संकेत और धमनियों की प्राकृतिक सफाई की संपूर्ण आयुर्वेदिक गाइड।",
                "cta_text": "AI डॉक्टर से मुफ़्त सलाह लें",
                "cta_link": "https://wa.me/917974422572?text=नमस्ते, मुझे हृदय स्वास्थ्य, बीपी व ब्लॉकेज परामर्श चाहिए",
                "cta_secondary_text": "🔬 कार्डियक खतरे व RHR पढ़ें ↓",
                "cta_secondary_link": "#sec-scientific-breakdown",
                "banner_mode": "card"
            },
            {
                "image": "/images/banners/health-banner.jpeg",
                "tag": "🥗 CARDIAC DIET & RHR PROTOCOL",
                "title": "कार्डियक डाइट चार्ट व रेस्टिंग हार्ट रेट (RHR) गाइड",
                "subtitle": "कच्चा लहसुन, लौकी का सूप, अर्जुन छाल काढ़ा और अनुलोम-विलोम से बैड कोलेस्ट्रॉल (LDL) घटाएं और धमनियों की कुदरती लोच वापस पाएं।",
                "cta_text": "🥗 कार्डियक डाइट चार्ट पढ़ें",
                "cta_link": "#sec-diet",
                "cta_secondary_text": "📦 कार्डियो किट देखें",
                "cta_secondary_link": "#sec-products",
                "banner_mode": "card"
            }
        ],
        "sections_order": [
            "sec-hero-slider",
            "sec-scientific-breakdown",
            "sec-diet",
            "sec-products",
            "sec-reviews",
            "sec-faqs",
            "sec-videos"
        ],
        "hidden_sections": [],
        "kpi_cards": [
            {
                "icon": "fa-heart-pulse",
                "title": "RHR (हार्ट रेट) सामान्य",
                "desc": "रेस्टिंग हार्ट रेट को 60-70 BPM पर लाकर कार्डियक तनाव 50% घटाएं।"
            },
            {
                "icon": "fa-shield-halved",
                "title": "धमनियों से प्लाक सफाई",
                "desc": "अर्जुन छाल व लहसुन एलिसिन से ऑक्सीडाइज्ड LDL व ब्लॉकेज रोकथाम।"
            },
            {
                "icon": "fa-gauge-high",
                "title": "स्वस्थ ब्लड प्रेशर (120/80)",
                "desc": "धमनियों की प्राकृतिक लोच बहाल कर हाई बीपी से प्राकृतिक सुरक्षा।"
            }
        ],
        "marketing_cards": [],
        "videos": [],
        "reviews_heading": "10 वास्तविक कार्डियक सुरक्षा अनुभव",
        "reviews_badge": "⭐ 100% संतुष्ट मरीज",
        "reviews": [
            {
                "name": "राजेन्द्र प्रसाद",
                "location": "भोपाल, मध्य प्रदेश",
                "rating": 5,
                "comment": "सीढ़ी चढ़ते ही सांस फूलती थी और सीने में भारीपन रहता था। अर्जुन छाल काढ़ा और न्यूट्रिहार्ट से 1 महीने में सांस फूलना बंद हो गया।"
            },
            {
                "name": "अजय कुमार जैन",
                "location": "इंदौर, मध्य प्रदेश",
                "rating": 5,
                "comment": "कोलेस्ट्रॉल 260 और ट्राइग्लिसराइड्स 320 पहुंच गया था। इस डाइट और लहसुन के नियम से 45 दिन में कोलेस्ट्रॉल 185 पर आ गया।"
            },
            {
                "name": "विक्रम राठौड़",
                "location": "उदयपुर, राजस्थान",
                "rating": 5,
                "comment": "रेस्टिंग हार्ट रेट सुबह 88-90 रहता था। अनुलोम-विलोम और इस कार्डियो किट से अब RHR 68 BPM पर आ गया है। दिल बहुत हल्का लगता है।"
            },
            {
                "name": "प्रमोद तिवारी",
                "location": "वाराणसी, उत्तर प्रदेश",
                "rating": 5,
                "comment": "डॉक्टर ने एंजियोग्राफी की सलाह दी थी। 2 महीने इस डाइट को पूरी ईमानदारी से फॉलो किया, अब चलने-फिरने में कोई तकलीफ नहीं है।"
            },
            {
                "name": "सतविंदर सिंह",
                "location": "लुधियाना, पंजाब",
                "rating": 5,
                "comment": "हाई बीपी 150/95 रहता था। लौकी सूप और भ्रामरी प्राणायाम से बीपी अब बिना एलोपैथी दवा के 125/82 रहता है।"
            },
            {
                "name": "मनोज पांडे",
                "location": "रीवा, मध्य प्रदेश",
                "rating": 5,
                "comment": "परिवार में हार्ट अटैक की हिस्ट्री थी इसलिए मैं बहुत डरा रहता था। इस पेज की वैज्ञानिक जानकारी ने मेरा डर खत्म कर दिया।"
            },
            {
                "name": "सुरेश चंद्र",
                "location": "ग्वालियर, मध्य प्रदेश",
                "rating": 5,
                "comment": "WhatsApp AI डॉक्टर से रिपोर्ट चेक कराई, उन्होंने बहुत सटीक अर्जुन-दालचीनी काढ़ा अनुपात बताया। अद्भुत सेवा!"
            },
            {
                "name": "रमेश बाबू",
                "location": "हैदराबाद, तेलंगाना",
                "rating": 5,
                "comment": "अलसी के भुने बीज और कच्चा लहसुन रोज ले रहा हूं। पैरों की नसों में जो खिंचाव और दर्द था, वह पूरी तरह ठीक हो गया।"
            },
            {
                "name": "दिलीप जोशी",
                "location": "कोटा, राजस्थान",
                "rating": 5,
                "comment": "जिम जाने वाले मेरे 28 साल के बेटे को मैंने यह पेज पढ़ाया। युवाओं के लिए यह गाइड आंखें खोलने वाली है।"
            },
            {
                "name": "हरीश वर्मा",
                "location": "मेरठ, उत्तर प्रदेश",
                "rating": 5,
                "comment": "ऑर्डर 3 दिन में सुरक्षित डिलीवर हो गया। असली आयुर्वेदिक जड़ी-बूटियों का असर शरीर में खुद महसूस होता है।"
            }
        ],
        "faqs_heading": "हृदय स्वास्थ्य व ब्लॉकेज से जुड़े 10 जरूरी सवाल",
        "faqs_badge": "❓ जरूरी प्रश्नोत्तर",
        "faqs": [
            {
                "q": "कम उम्र (25 से 45 वर्ष) में अचानक हार्ट अटैक क्यों आ रहे हैं?",
                "a": "अत्यधिक मानसिक तनाव (कोर्टिसोल), लगातार 5-6 घंटे से कम नींद, धूम्रपान, जंक फूड से धमनियों में साइलेंट सूजन (Silent Inflammation) और बिना मेडिकल जांच के अचानक भारी जिम वर्कआउट इसके मुख्य कारण हैं।"
            },
            {
                "q": "रेस्टिंग हार्ट रेट (RHR) कैसे नापें और सुरक्षित रेंज क्या है?",
                "a": "सुबह सोकर उठते ही बिना बिस्तर से उठे 1 मिनट तक अपनी नब्ज गिनें या स्मार्टवॉच देखें। 55 से 70 BPM स्वस्थ माना जाता है। यदि यह लगातार 85+ रहता है, तो इसका अर्थ है कि दिल पर अत्यधिक दबाव है।"
            },
            {
                "q": "हार्ट अटैक और कार्डियक अरेस्ट (SCA) में क्या अंतर है?",
                "a": "हार्ट अटैक एक 'प्लंबिंग' समस्या है जहाँ धमनी में ब्लॉकेज से दिल तक खून नहीं पहुंचता। कार्डियक अरेस्ट एक 'इलेक्ट्रिकल' समस्या है जहाँ दिल अचानक धड़कना बंद कर देता है और मरीज तुरंत बेहोश हो जाता है।"
            },
            {
                "q": "अर्जुन की छाल दिल के लिए कैसे काम करती है?",
                "a": "अर्जुन की छाल में कोएंजाइम Q10 और बायो-फ्लेवोनॉयड्स होते हैं जो हृदय की मांसपेशियों को मजबूत करते हैं, धमनियों की लोच (Elasticity) बढ़ाते हैं और ब्लड प्रेशर नियंत्रित करते हैं।"
            },
            {
                "q": "कच्चा लहसुन खाने का सही वैज्ञानिक तरीका क्या है?",
                "a": "लहसुन की 1 कली को बारीक काटकर 10 मिनट हवा में छोड़ दें ताकि उसका एक्टिव तत्व 'एलिसिन' पूरी तरह बन सके। इसके बाद इसे गुनगुने पानी से निगल लें। भूनने से इसके औषधीय गुण नष्ट हो जाते हैं।"
            },
            {
                "q": "क्या धमनियों में जमा प्लाक (Blockage) प्राकृतिक रूप से साफ हो सकता है?",
                "a": "हाँ! यदि धमनियों की आंतरिक सूजन (Endothelial Inflammation) घटाई जाए और ऑक्सीडाइज्ड कोलेस्ट्रॉल को रोका जाए, तो शरीर की मैक्रोफेज कोशिकाएं धीरे-धीरे प्लाक को स्थिर (Stabilize) और रिग्रैस कर सकती हैं।"
            },
            {
                "q": "लौकी का सूप बनाते समय क्या सावधानी रखनी चाहिए?",
                "a": "लौकी बनाने से पहले उसका एक टुकड़ा काटकर चख लें। यदि लौकी कड़वी हो, तो उसे तुरंत फेंक दें। कड़वी लौकी में कुकुरबिटासिन टॉक्सिन होता है जो जानलेवा हो सकता है। केवल मीठी लौकी का ही सूप पिएं।"
            },
            {
                "q": "क्या Nutri Heart कैप्सूल बीपी के मरीज ले सकते हैं?",
                "a": "हाँ! यह विशुद्ध आयुर्वेदिक हर्बल सप्लीमेंट है जो ब्लड प्रेशर को सामान्य स्तर (120/80) पर बनाए रखने में सहायता करता है।"
            },
            {
                "q": "चलते समय सीने में भारीपन हो तो तुरंत क्या करना चाहिए?",
                "a": "तुरंत बैठ जाएं और कोई भी मेहनत न करें। यदि आराम करने पर भी 5 मिनट में दर्द ठीक न हो, पसीना आए या जबड़े में खिंचे, तो बिना देर किए नजदीकी अस्पताल की इमरजेंसी में जाएं।"
            },
            {
                "q": "क्या इन सप्लीमेंट्स के साथ डॉक्टर द्वारा चल रही नियमित दवाएं बंद करनी होंगी? (महत्वपूर्ण डिस्क्लेमर)",
                "a": "बिल्कुल नहीं! अपने डॉक्टर द्वारा चल रही किसी भी नियमित या एलोपैथिक दवा (जैसे इकोस्प्रिन, स्टेटिन या बीपी की दवा) को बिना डॉक्टरी सलाह के कभी बंद न करें। यह प्रमाणित आयुर्वेदिक न्यूट्रास्युटिकल व आहार पूरक उत्पाद हैं जो शरीर के प्राकृतिक बचाव (Preventive Wellness) के लिए हैं, यह कोई मेडिकल दवा या प्रिस्क्रिप्शन नहीं हैं। आरोग्यम केवल स्वास्थ्य शिक्षा व परामर्श मंच है।"
            }
        ],
        "ladder_header": null,
        "career_ladder": [],
        "health_diseases": [],
        "crops": [],
        "pashu_cards": [],
        "products": [
            {
                "id": "ns_health_heart",
                "name": "Naturamore Nutri Heart (30 Capsules)",
                "title": "Naturamore Nutri Heart (30 Capsules)",
                "category": "health",
                "category_label": "स्वास्थ्य नेचुरामोरे",
                "badge": "❤️ कार्डियोवैस्कुलर व ब्लॉकेज सुरक्षा",
                "mrp": 450,
                "price": 450,
                "discount_pct": 0,
                "pack_size": "30 कैप्सूल",
                "dose": "1 कैप्सूल दिन में 2 बार भोजन के बाद गुनगुने पानी से लें।",
                "image": "/images/products/product--------------------880009-w0ip.webp",
                "description": "अर्जुन, गुग्गुल, लहसुन और अलसी का प्राकृतिक अर्क। धमनियों में बैड कोलेस्ट्रॉल और प्लाक जमाव को रोकने, रक्त प्रवाह सुगम बनाने और हृदय की मांसपेशियों को सुरक्षा देने वाला प्रमाणित आयुर्वेदिक फॉर्मूला।"
            }
        ],
        "page_kpi_sections": [],
        "clinical_breakdown": {
            "badge_text": "🔬 वैज्ञानिक विश्लेषण",
            "main_title": "हार्ट अटैक: कम उम्र में खतरे, धमनियों में ब्लॉकेज व लक्षण",
            "subtitle": "Resting Heart Rate, Plaque, BP & SCA",
            "cards": [
                {
                    "id": "CB_HEART_1",
                    "title": "❓ धमनियों में ब्लॉकेज क्यों होता है?",
                    "badge": "ब्लॉकेज के कारण",
                    "color": "#dc2626",
                    "image": "/images/banners/health-banner.jpeg",
                    "points": [
                        "प्लाक का जमना (Atherosclerosis): धमनियों की आंतरिक दीवारों (Endothelium) में बैड कोलेस्ट्रॉल (Oxidized LDL) और कैल्शियम जमकर खून का रास्ता रोक देते हैं।",
                        "रिफाइंड तेल व ट्रांस फैट: बार-बार गर्म किए गए तेल और प्रोसेस्ड फूड धमनियों में भयंकर सूजन (Inflammation) पैदा करते हैं।",
                        "हाई ब्लड प्रेशर (Hypertension): तेज दबाव से धमनियों की लचीलापन खत्म होकर वे कड़ी व संकरी हो जाती हैं।",
                        "खून का गाढ़ा होना: डिहाइड्रेशन, अत्यधिक तनाव और निकोटीन से प्लेटलेट्स चिपककर थक्का (Clot) बनाते हैं।"
                    ],
                    "remedy": "अर्जुन छाल, कच्चा लहसुन व अलसी से धमनियों की आंतरिक सूजन घटाएं।",
                    "whatsapp_btn": {
                        "text": "कार्डियो डॉक्टर सलाह"
                    },
                    "catalog_btn": {
                        "text": "हार्ट केयर किट देखें →"
                    }
                },
                {
                    "id": "CB_HEART_2",
                    "title": "⚠️ समय रहते लक्षण कैसे पहचानें?",
                    "badge": "खतरे के संकेत",
                    "color": "#b91c1c",
                    "image": "/images/banners/health-banner.jpeg",
                    "points": [
                        "छाती में दबाव या जकड़न: सीने के बीच में ऐसा लगना जैसे कोई भारी पत्थर रख दिया गया हो (Angina)।",
                        "दर्द का फैलना: सीने से दर्द का बाएं कंधे, बाएं हाथ, पीठ या जबड़े (Jaw) तक खिंचना।",
                        "अचानक ठंडा पसीना: बिना किसी शारीरिक मेहनत या गर्मी के अचानक पसीने से भीग जाना।",
                        "सांस फूलना व सिर घूमना: 1 मंजिल सीढ़ी चढ़ने पर भी सांस फूल जाना और अत्यधिक घबराहट होना।"
                    ],
                    "remedy": "RHR नापें, अनुलोम-विलोम 20 मिनट करें और तुरंत कार्डियक चेकअप कराएं।",
                    "whatsapp_btn": {
                        "text": "लक्षणों पर परामर्श"
                    },
                    "catalog_btn": {
                        "text": "उपाय देखें →"
                    }
                },
                {
                    "id": "CB_HEART_3",
                    "title": "🚨 भारत में कम उम्र में हार्ट अटैक का खौफनाक सच",
                    "badge": "डरावने आंकड़े",
                    "color": "#7f1d1d",
                    "image": "/images/banners/health-banner.jpeg",
                    "points": [
                        "डरावना डेटा: भारत में होने वाले हार्ट अटैक में 25% से अधिक मरीज 40 वर्ष से कम उम्र के हैं। भारत दुनिया की कार्डियक राजधानी बन चुका है।",
                        "युवाओं में कारण: क्रोनिक स्ट्रेस, 5-6 घंटे से कम नींद, जिम में अचानक अत्यधिक वजन उठाना, धूम्रपान और पैकेज्ड जंक फूड।",
                        "सडन कार्डियक अरेस्ट (SCA): साइलेंट ब्लॉकेज के कारण बिना चेतावनी दिल की धड़कन रुक जाना, जहां अस्पताल पहुंचने का भी समय नहीं मिलता।"
                    ],
                    "remedy": "कम उम्र में भी बीपी, लिपिड प्रोफाइल जांचें और नियमित हर्बल सुरक्षा लें।",
                    "whatsapp_btn": {
                        "text": "इमरजेंसी सलाह लें"
                    },
                    "catalog_btn": {
                        "text": "न्यूट्रिहार्ट देखें →"
                    }
                }
            ]
        },
        "admin_edited": 1791696253047,
        "netsurf_plan": null,
        "diet_exercise": {
            "diet": {
                "title": "धमनियों को प्राकृतिक रूप से साफ करने का आहार",
                "items": [
                    "🌅 सुबह: 1 कली कच्चा लहसुन बारीक काटकर 10 मिनट हवा में रखें (एलिसिन एक्टिवेट करने के लिए) फिर गुनगुने पानी से निगलें।",
                    "🍳 नाश्ता: ताजा लौकी का सूप (तुलसी व पुदीना पत्तों के साथ) + ओट्स दलिया। (कड़वी लौकी कभी न लें)।",
                    "🍛 दोपहर भोजन: चोकर युक्त रोटी + हरी सब्जियां + दाल। (खाने में तेल केवल कच्ची घानी सरसों या तिल का 1-2 चम्मच)।",
                    "☕ शाम: अर्जुन की छाल व दालचीनी का काढ़ा (धमनियों के लचीलेपन और बीपी का सबसे अचूक आयुर्वेदिक टॉनिक)।",
                    "🍲 रात: हल्का सुपाच्य मूंग दाल सूप। 1 चम्मच अलसी के भुने बीज (ओमेगा-3 धमनियों में थक्के जमने से रोकता है)।"
                ],
                "images": []
            },
            "exercise": {
                "title": "ब्लॉकेज व ब्लड प्रेशर नियंत्रित करने के नियम व प्राणायाम",
                "items": [
                    "1. अनुलोम-विलोम प्राणायाम: रोज 20 मिनट धीमी गहरी सांस लेने से दिल की मांसपेशियों को भरपूर ऑक्सीजन मिलती है और तनाव घटता है।",
                    "2. भ्रामरी प्राणायाम: 10 बार भ्रामरी करने से शरीर में नाइट्रिक ऑक्साइड (NO) रिलीज होता है, जो धमनियों को चौड़ा करता है।",
                    "3. 40 मिनट मध्यम गति की वॉक: बहुत तेज दौड़ने या भारी वजन उठाने के बजाय सामान्य गति से टहलना दिल के लिए सबसे सुरक्षित है।",
                    "4. शवासन (Deep Relaxation): 10 मिनट शवासन से सिम्पैथेटिक नर्वस सिस्टम शांत होता है और ब्लड प्रेशर तुरंत 10-15 पॉइंट गिरता है।"
                ],
                "images": []
            }
        },
        "whatsapp_support": {
            "number": "917974422572",
            "prompt": "नमस्ते, मुझे हृदय स्वास्थ्य, बीपी व ब्लॉकेज के बारे में परामर्श चाहिए।"
        }
    },
    {
        "id": "page_pashu_machhli",
        "kpi_cards": [
            {
                "icon": "fa-water",
                "title": "जल शुद्धिकरण व DO संतुलन",
                "value": "5+ ppm DO",
                "badge": "100% जैविक",
                "desc": "घुलित ऑक्सीजन में वृद्धि व अमोनिया का संपूर्ण खात्मा।",
                "image": ""
            },
            {
                "icon": "fa-fish",
                "title": "तीव्र शारीरिक विकास (FCR)",
                "value": "1.2 FCR",
                "badge": "तेज़ बढ़त",
                "desc": "प्रोटीन व एंजाइम युक्त पूरक आहार से कम समय में अधिकतम वजन।",
                "image": ""
            },
            {
                "icon": "fa-shield-halved",
                "title": "रोग व फंगस सुरक्षा",
                "value": "शून्य मृत्यु दर",
                "badge": "सुरक्षा कवच",
                "desc": "बायोफ्लॉक व तालाब में हानिकारक जीवाणुओं का जैविक नियंत्रण।",
                "image": ""
            },
            {
                "icon": "fa-robot",
                "title": "24×7 सखी AI एक्वा डॉक्टर",
                "value": "1-टैप समाधान",
                "badge": "AI एक्सपर्ट",
                "desc": "जल परीक्षण व रोग निदान हेतु त्वरित डिजिटल सलाह।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "machhli-palan",
        "name": "🐟 मत्स्य पालन व तालाब प्रबंधन (Fisheries Hub)",
        "url": "/pashu-palan/machhli-palan.html",
        "category": "Livestock",
        "status": "active",
        "theme_primary": "#0284c7",
        "theme_dark": "#0369a1",
        "ticker_text": "🐟 बायोफ्लॉक व तालाब मछली पालन: 24×7 Aarogyam Sakhi AI सहायता | अमोनिया नियंत्रण व तीव्र वजन वृद्धि समाधान!",
        "og_title": "मछली पालन व तालाब प्रबंधन हब | 100% जैविक समाधान | आरोग्यम भारत",
        "og_image": "/images/pages/og-machhli-palan.webp",
        "og_description": "बायोफ्लॉक व मीठे पानी में मछली पालन की संपूर्ण वैज्ञानिक गाइड। अमोनिया नियंत्रण, जल शुद्धिकरण और उच्च FCR आहार प्रबंधन।",
        "share_message": "🐟 मछली पालन में 2X मुनाफा कमाएं! बायोफ्लॉक व तालाब प्रबंधन की वैज्ञानिक गाइड। 24×7 Aarogyam Sakhi AI सहायता उपलब्ध:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🐟 वैज्ञानिक मत्स्य पालन 2026",
                "title": "उन्नत मछली पालन व बायोफ्लॉक तालाब प्रबंधन",
                "subtitle": "अमोनिया नियंत्रण, उच्च FCR और मछलियों का तीव्र वजन वृद्धि समाधान",
                "cta_text": "जैविक उत्पाद देखें",
                "cta_link": "#sec-products",
                "cta_secondary_text": "पशुपालन हब",
                "cta_secondary_link": "/pashu-palan.html"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "heading": "📚 सम्पूर्ण कृषि व मत्स्य प्रबंधन गाइड",
                "subheading": "जल गुणवत्ता, FCR सुधार व रोगों से संपूर्ण सुरक्षा",
                "badge": "BESTSELLER",
                "cta_text": "तुरंत ई-बुक पढ़ें"
            }
        ],
        "products": [
            {
                "id": "PET_VET_AQUA_CLEAR",
                "name": "Pet-Vet Aqua Clear (जल शुद्धिकरण व अमोनिया कंट्रोल)",
                "category": "Livestock",
                "price": 850,
                "mrp": 999,
                "badge": "जल शोधक",
                "image": "/images/products/biofit-aqua-culture.webp",
                "desc": "तालाब के पानी में घुले हानिकारक अमोनिया, नाइट्राइट और दुर्गंध को तुरंत नियंत्रित कर ऑक्सीजन स्तर सुधारता है।"
            },
            {
                "id": "PET_VET_AQUA_CULTURE",
                "name": "Pet-Vet Aqua Culture (बायो-कल्चर व तलछट क्लीनर)",
                "category": "Livestock",
                "price": 950,
                "mrp": 1100,
                "badge": "बायोफ्लॉक स्पेशल",
                "image": "/images/products/biofit-aqua-culture.webp",
                "desc": "तालाब की तली में जमे अपशिष्ट, मल और कीचड़ को जैविक रूप से विघटित कर मछलियों को रोगमुक्त रखता है।"
            },
            {
                "id": "PET_VET_AQUA_FEED",
                "name": "Pet-Vet Aqua Feed Concentrate (मत्स्य आहार पूरक)",
                "category": "Livestock",
                "price": 1200,
                "mrp": 1400,
                "badge": "तेज वजन वृद्धि",
                "image": "/images/products/biofit-pet-vet-cattle.webp",
                "desc": "प्रोटीन, विटामिन व खनिजों से भरपूर पूरक आहार जो FCR सुधारकर मछलियों का वजन तेजी से बढ़ाता है।"
            }
        ],
        "clinical_breakdown": {
            "badge_text": "🩺 AQUACULTURE DIAGNOSIS & REMEDIES",
            "main_title": "मछली पालन की प्रमुख 4 समस्याएं: कारण, लक्षण व वैज्ञानिक समाधान",
            "subtitle": "रोहू, कतला, मृगल व पंगासियस में उच्च सर्वाइवल और कम FCR का जैविक फॉर्मूला",
            "cards": [
                {
                    "id": "CB_PAGE_PASHU_MACHHLI_1",
                    "title": "अमोनिया व जहरीली गैसों का जमाव",
                    "badge": "जल प्रदूषण व गैस",
                    "color": "#0284c7",
                    "image": "",
                    "points": [
                        "• कारण: अतिरिक्त दाने का सड़ना, मछलियों का मल-मूत्र व जल ठहराव।",
                        "• लक्षण: पानी से दुर्गंध, मछलियों का सतह पर आकर सांस लेना (Gulping) व अचानक मृत्यु।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Aqua Clear का छिड़काव करें। अमोनिया, नाइट्राइट 24 घंटे में नियंत्रित होकर घुलित ऑक्सीजन (DO) बढ़ती है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_MACHHLI_2",
                    "title": "तालाब की तली में कीचड़ व तलछट",
                    "badge": "तलछट व गाद नियंत्रण",
                    "color": "#0369a1",
                    "image": "",
                    "points": [
                        "• कारण: कार्बनिक पदार्थों का अवायवीय अपघटन, तलहटी में काली बदबूदार मिट्टी जमना।",
                        "• लक्षण: पानी का रंग काला पड़ना, प्राकृतिक प्लवक नष्ट होना, बीमारियों का प्रकोप।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Aqua Culture माइक्रोबियल कल्चर डालें। कीचड़ का तीव्र जैविक अपघटन कर पानी को पारदर्शी व स्वच्छ बनाता है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_MACHHLI_3",
                    "title": "धीमी वृद्धि व उच्च FCR (दाना बर्बादी)",
                    "badge": "FCR व वजन संवर्धन",
                    "color": "#16a34a",
                    "image": "",
                    "points": [
                        "• कारण: चारे में पाचक एंजाइम व आवश्यक अमीनो एसिड्स की कमी, आंतों में पोषण न पचना।",
                        "• लक्षण: 6 माह बाद भी रोहू/कतला का वजन 800 ग्राम से कम रहना, दाने की लागत बढ़ना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Aqua Feed Concentrate दाने में मिलाकर दें। FCR घटकर 1.2 पर आता है और वजन 30% तेजी से बढ़ता है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_MACHHLI_4",
                    "title": "गिल रॉट, टेल रॉट व फंगल संक्रमण",
                    "badge": "फंगल व बैक्टीरियल रोग",
                    "color": "#dc2626",
                    "image": "",
                    "points": [
                        "• कारण: रोगजनक बैक्टीरिया (Aeromonas) व पानी में अस्वच्छता।",
                        "• लक्षण: गलफड़ों का सड़ना, पंखों का कटना, शरीर पर लाल चकत्ते व अल्सर।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Aqua Clear से जल शुद्धिकरण करें और रोग प्रतिरोधक आहार दें। 95%+ सर्वाइवल दर सुनिश्चित होती है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                }
            ]
        },
        "reviews": [
            {
                "name": "राजेश निषाद",
                "role": "प्रगतिशील मत्स्य पालक, गोरखपुर",
                "rating": 5,
                "comment": "Aqua Clear के उपयोग से मेरे तालाब का अमोनिया स्तर 2 दिन में सामान्य हो गया और मछलियों की मृत्यु रुक गई।"
            },
            {
                "name": "मनोज पाटिल",
                "role": "बायोफ्लॉक फार्मर, नागपुर",
                "rating": 5,
                "comment": "Aqua Culture से पानी का रंग और गुणवत्ता एकदम संतुलित है। FCR बहुत शानदार मिला है।"
            }
        ],
        "faqs": [
            {
                "question": "मछली पालन में अमोनिया बढ़ने के क्या लक्षण हैं?",
                "answer": "मछलियां सुबह के समय पानी की सतह पर आकर मुंह खोलकर सांस लेती हैं और दाना खाना बंद कर देती हैं।"
            },
            {
                "question": "Aqua Culture का प्रयोग तालाब में कैसे करें?",
                "answer": "1 एकड़ तालाब के लिए 500 मिलीलीटर Aqua Culture को 20 लीटर पानी में मिलाकर तालाब के चारों ओर समान रूप से छिड़कें।"
            }
        ],
        "videos": [
            {
                "id": "v_aqua_1",
                "title": "तालाब में अमोनिया व पानी का pH कैसे ठीक करें?",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "गाइड"
            }
        ]
    },
    {
        "id": "page_pashu_murgi",
        "kpi_cards": [
            {
                "icon": "fa-egg",
                "title": "निरंतर अंडा उत्पादन",
                "value": "300+ अंडे/वर्ष",
                "badge": "उच्च उत्पादकता",
                "desc": "कैल्शियम व चेलेटेड मिनरल्स से मजबूत छिलका व उच्च फर्टिलिटी।",
                "image": ""
            },
            {
                "icon": "fa-feather",
                "title": "चूजा ब्रूडिंग व मृत्यु रोकथाम",
                "value": "< 1% मृत्यु दर",
                "badge": "इम्युनिटी बूस्टर",
                "desc": "रोग प्रतिरोधक क्षमता बढ़ाकर शुरुआती 7 दिनों में चूजों की सुरक्षा।",
                "image": ""
            },
            {
                "icon": "fa-weight-scale",
                "title": "FCR सुधार व वजन वृद्धि",
                "value": "1.5 kg / 70 दिन",
                "badge": "देसी व ब्रायलर",
                "desc": "संतुलित पाचन एंजाइम्स से आहार की अधिकतम खपत।",
                "image": ""
            },
            {
                "icon": "fa-robot",
                "title": "24×7 सखी AI पोल्ट्री डॉक्टर",
                "value": "तत्काल सहायता",
                "badge": "AI परामर्श",
                "desc": "रानीखेत व गम्बोरो टीकाकरण व बायो-सिक्योरिटी गाइड।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "murgi-palan",
        "name": "🐔 कुक्कुट व पोल्ट्री पालन (Poultry Hub)",
        "url": "/pashu-palan/murgi-palan.html",
        "category": "Livestock",
        "status": "active",
        "theme_primary": "#d97706",
        "theme_dark": "#78350f",
        "ticker_text": "🐔 देसी व ब्रायलर पोल्ट्री: 24×7 Aarogyam Sakhi AI सहायता | FCR सुधार, अंडा उत्पादन वृद्धि व बायो-सिक्योरिटी!",
        "og_title": "मुर्गी पालन व पोल्ट्री प्रबंधन हब | 100% जैविक समाधान | आरोग्यम भारत",
        "og_image": "/images/pages/og-murgi-palan.webp",
        "og_description": "देसी मुर्गी व ब्रायलर फार्मिंग की वैज्ञानिक गाइड। मृत्यु दर में कमी, वजन वृद्धि और अंडा उत्पादन बढ़ाने के जैविक उपाय।",
        "share_message": "🐔 मुर्गी पालन में कम लागत में अधिकतम मुनाफा पाएं! 24×7 Aarogyam Sakhi AI पोल्ट्री सलाह:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🐔 आधुनिक पोल्ट्री फार्मिंग 2026",
                "title": "उन्नत मुर्गी पालन, ब्रूडिंग व FCR प्रबंधन",
                "subtitle": "मृत्यु दर में कमी, तीव्र शारीरिक विकास और निरंतर अंडा उत्पादन",
                "cta_text": "पोल्ट्री पोषण देखें",
                "cta_link": "#sec-products",
                "cta_secondary_text": "पशुपालन हब",
                "cta_secondary_link": "/pashu-palan.html"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "heading": "📚 आधुनिक पोल्ट्री व पशुपालन मास्टर गाइड",
                "subheading": "देसी मुर्गी पालन, टीकाकरण शेड्यूल व बायो-सिक्योरिटी",
                "badge": "BESTSELLER",
                "cta_text": "गाइड पढ़ें"
            }
        ],
        "products": [
            {
                "id": "PET_VET_ADVANCED_POULTRY",
                "name": "Pet-Vet Advanced Nutrition (पोल्ट्री ग्रोथ व इम्युनिटी)",
                "category": "Livestock",
                "price": 650,
                "mrp": 750,
                "badge": "ग्रोथ प्रमोटर",
                "image": "/images/products/biofit-pet-vet-cattle.webp",
                "desc": "चूजों और वयस्क मुर्गियों में रोग प्रतिरोधक क्षमता बढ़ाकर तेजी से वजन और अंडा उत्पादन बढ़ाता है।"
            },
            {
                "id": "PET_VET_DIGEST_POULTRY",
                "name": "Pet-Vet Digest (पाचन व आंत स्वास्थ्य)",
                "category": "Livestock",
                "price": 580,
                "mrp": 680,
                "badge": "FCR बूस्टर",
                "image": "/images/products/biofit-pet-vet-cattle.webp",
                "desc": "पाचन क्रिया को सुदृढ़ कर आहार की खपत (FCR) को अनुकूलित करता है और पतली बीट की समस्या रोकता है।"
            }
        ],
        "clinical_breakdown": {
            "badge_text": "🩺 POULTRY DIAGNOSIS & REMEDIES",
            "main_title": "मुर्गी पालन की 4 मुख्य समस्याएं: कारण, लक्षण व वैज्ञानिक उपचार",
            "subtitle": "ब्रायलर, लेयर व देशी मुर्गियों में कम FCR, मृत्यु दर नियंत्रण व अधिकतम मुनाफा",
            "cards": [
                {
                    "id": "CB_PAGE_PASHU_MURGI_1",
                    "title": "कम वजन व खराब FCR (दाना बर्बादी)",
                    "badge": "वजन व FCR सुधार",
                    "color": "#16a34a",
                    "image": "",
                    "points": [
                        "• कारण: पोषण अवशोषण की कमी, आंतों में एंजाइम्स का अभाव व दाने की गुणवत्ता।",
                        "• लक्षण: 35-40 दिनों में 2 किलो वजन न आना, दाना ज्यादा लगना पर मुनाफा कम होना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Advanced (Poultry Formula) दें। FCR 1.45 पर आता है और पक्षी 35 दिन में 2.2+ किलो वजन प्राप्त करते हैं।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_MURGI_2",
                    "title": "अंडा उत्पादन में कमी व कमजोर छिलका",
                    "badge": "अंडा उत्पादन व छिलका",
                    "color": "#eab308",
                    "image": "",
                    "points": [
                        "• कारण: कैल्शियम, फास्फोरस व विटामिन D3 की कमी, हॉर्मोनल असंतुलन।",
                        "• लक्षण: अंडे का उत्पादन 70% से नीचे आना, छिलका पतला या बिना छिलके का अंडा।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Advanced चेलेटेड मिनरल डोज दें। अंडों का उत्पादन 90%+ तक पहुंचता है और छिलका मजबूत होता है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_MURGI_3",
                    "title": "सीआरडी, घरघराहट व सांस के रोग",
                    "badge": "श्वसन व CRD सुरक्षा",
                    "color": "#dc2626",
                    "image": "",
                    "points": [
                        "• कारण: शेड में अमोनिया गैस, ठंड या मौसम परिवर्तन में माइकोप्लाज्मा संक्रमण।",
                        "• लक्षण: नाक से पानी, मुंह खोलकर सांस लेना, रात में घरघराहट की आवाजें व मृत्यु दर।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "शेड में वेंटिलेशन सुधारें और हर्बल रेस्पिरेटरी टॉनिक व Pet-Vet Digest चलाएं। फेफड़े साफ होते हैं और घरघराहट रुकती है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_MURGI_4",
                    "title": "दस्त, पतली बीट व कोक्सीडियोसिस",
                    "badge": "पाचन व कोक्सीडियोसिस",
                    "color": "#b45309",
                    "image": "",
                    "points": [
                        "• कारण: दूषित पानी, ई-कोलाई व प्रोटोजोआ संक्रमण, लीटर का गीला होना।",
                        "• लक्षण: सफेद या खूनी बीट, पंख ढीले पड़ना, सुस्ती और वजन में भारी गिरावट।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Digest प्रोबायोटिक पानी में दें। आंतों का माइक्रोफ्लोरा स्वस्थ होकर दस्त 48 घंटे में रुकते हैं।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                }
            ]
        },
        "reviews": [
            {
                "name": "सुरेश वर्मा",
                "role": "देसी मुर्गी पालक, इंदौर",
                "rating": 5,
                "comment": "Pet-Vet Advanced देने से चूजों की मृत्यु दर 1% से भी कम हो गई और 70 दिन में 1.5 किग्रा वजन मिला।"
            }
        ],
        "faqs": [
            {
                "question": "ब्रूडिंग के समय चूजों को सबसे पहले क्या देना चाहिए?",
                "answer": "पहले 24 घंटे हल्के गुनगुने पानी में गुड़ और इलेक्ट्रोलाइट्स देना चाहिए ताकि यात्रा का तनाव दूर हो।"
            }
        ],
        "videos": [
            {
                "id": "v_poultry_1",
                "title": "देसी मुर्गी फार्मिंग में मुनाफा कैसे दोगुना करें?",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "पोल्ट्री गाइड"
            }
        ]
    },
    {
        "id": "page_pashu_dog",
        "kpi_cards": [
            {
                "icon": "fa-shield-virus",
                "title": "टिक्स व पिस्सू सुरक्षा",
                "value": "100% हर्बल",
                "badge": "एंटी-पैरासाइट",
                "desc": "नीम व नीलगिरी अर्क से जूं, टिक्स और पिस्सुओं से प्राकृतिक मुक्ति।",
                "image": ""
            },
            {
                "icon": "fa-wand-magic-sparkles",
                "title": "चमकदार फर व कोट हेल्थ",
                "value": "शून्य हेयरफॉल",
                "badge": "ओमेगा 3 व 6",
                "desc": "रूसी, खुजली और बाल झड़ने की समस्या का प्राकृतिक समाधान।",
                "image": ""
            },
            {
                "icon": "fa-bone",
                "title": "जोड़ों व हड्डियों की मजबूती",
                "value": "सक्रिय जीवन",
                "badge": "कैल्शियम प्लस",
                "desc": "कैल्शियम और आवश्यक विटामिन्स से हड्डियों व दांतों का विकास।",
                "image": ""
            },
            {
                "icon": "fa-robot",
                "title": "24×7 सखी AI पेट डॉक्टर",
                "value": "डिजिटल क्लिनिक",
                "badge": "24x7 AI",
                "desc": "डॉग आहार, डिवर्मिंग व व्यवहार संबंधी विशेषज्ञ सलाह।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "dog-care",
        "name": "🐕 श्वान व पेट केयर (Dog & Pet Wellness)",
        "url": "/pashu-palan/dog-care.html",
        "category": "Livestock",
        "status": "active",
        "theme_primary": "#7c3aed",
        "theme_dark": "#4c1d95",
        "ticker_text": "🐕 श्वान व पेट केयर: 24×7 Aarogyam Sakhi AI सलाह | चमकदार फर, टिक व पिस्सू सुरक्षा और संपूर्ण स्वास्थ्य!",
        "og_title": "डॉग व पेट केयर हब | आयुर्वेदिक व जैविक पोषण | आरोग्यम भारत",
        "og_image": "/images/pages/og-dog-care.webp",
        "og_description": "श्वान एवं पालतू पशुओं की वैज्ञानिक देखभाल। टिक-पिस्सू से मुक्ति, चमकदार कोट, पाचन संतुलन और संपूर्ण स्वास्थ्य गाइड।",
        "share_message": "🐕 आपके डॉग के चमकदार फर और मजबूत स्वास्थ्य का प्राकृतिक राज! 24×7 Aarogyam Sakhi AI पेट केयर:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🐕 प्रीमियम पेट वेलनेस 2026",
                "title": "डॉग व पालतू पशुओं की सम्पूर्ण स्वास्थ्य देखभाल",
                "subtitle": "टिक-पिस्सू से संपूर्ण सुरक्षा, चमकदार फर और सक्रिय जीवनशैली",
                "cta_text": "पेट केयर उत्पाद",
                "cta_link": "#sec-products",
                "cta_secondary_text": "पशुपालन हब",
                "cta_secondary_link": "/pashu-palan.html"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "heading": "📚 सम्पूर्ण पशु व श्वान पोषण मैनुअल",
                "subheading": "आहार, टीकाकरण, कृमि मुक्ति (Deworming) और व्यवहार प्रशिक्षण",
                "badge": "EXPERT PICK",
                "cta_text": "ई-बुक पढ़ें"
            }
        ],
        "products": [
            {
                "id": "PET_VET_SHAMPOO_DOG",
                "name": "Pet-Vet Advanced Ayurvedic Shampoo (टिक व पिस्सू सुरक्षा)",
                "category": "Livestock",
                "price": 450,
                "mrp": 520,
                "badge": "एंटी-टिक हर्बल",
                "image": "/images/products/biofit-pet-vet-cattle.webp",
                "desc": "नीम और यूकेलिप्टस अर्क युक्त आयुर्वेदिक शैम्पू जो टिक्स, जूं और पिस्सुओं को प्राकृतिक रूप से दूर रखता है।"
            },
            {
                "id": "PET_VET_NUTRITION_DOG",
                "name": "Pet-Vet Advanced Vital Nutrition (चमकदार फर व हड्डियां)",
                "category": "Livestock",
                "price": 650,
                "mrp": 750,
                "badge": "कोट व जॉइंट हेल्थ",
                "image": "/images/products/biofit-pet-vet-cattle.webp",
                "desc": "ओमेगा 3 व 6 फैटी एसिड, कैल्शियम और आवश्यक विटामिन्स जो फर झड़ना रोकते हैं और जोड़ों को मजबूत बनाते हैं।"
            }
        ],
        "clinical_breakdown": {
            "badge_text": "🩺 CANINE DIAGNOSIS & REMEDIES",
            "main_title": "डॉग्स की प्रमुख 4 समस्याएं: कारण, लक्षण व वैज्ञानिक समाधान",
            "subtitle": "लेब्राडोर, जर्मन शेफर्ड, गोल्डन रिट्रीवर व सभी ब्रीड्स में 100% सुरक्षित हर्बल केयर",
            "cards": [
                {
                    "id": "CB_PAGE_PASHU_DOG_1",
                    "title": "टिक्स, पिस्सू व फंगल इन्फेक्शन",
                    "badge": "एंटी-पैरासाइट व टिक्स",
                    "color": "#dc2626",
                    "image": "",
                    "points": [
                        "• कारण: वातावरण से परजीवी संक्रमण, नम त्वचा व अस्वच्छता।",
                        "• लक्षण: लगातार नोचना/खुजलाना, त्वचा लाल होना, टिक फीवर व खून की कमी।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Advanced Shampoo से नहलाएं। नीम व टी-ट्री ऑयल फार्मूलेशन टिक्स व पिस्सुओं को पहली बार में खत्म करता है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_DOG_2",
                    "title": "अत्यधिक हेयरफॉल व बेजान कोट",
                    "badge": "कोट व हेयरफॉल केयर",
                    "color": "#16a34a",
                    "image": "",
                    "points": [
                        "• कारण: ओमेगा फैटी एसिड व बायोटीन की कमी, रूसी (डैंड्रफ)।",
                        "• लक्षण: बालों का गुच्छों में झड़ना, त्वचा खुरदरी होना व कोट में चमक न रहना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Advanced पोषण सप्लीमेंट आहार में दें। हेयरफॉल 90% रुकता है और कोट रेशमी व चमकदार बनता है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_DOG_3",
                    "title": "कमजोर हड्डियां, जोड़ों में दर्द व सुस्ती",
                    "badge": "कैल्शियम व जॉइंट केयर",
                    "color": "#0284c7",
                    "image": "",
                    "points": [
                        "• कारण: कैल्शियम, फास्फोरस व विटामिन D की कमी, हिप डिस्प्लेसिया।",
                        "• लक्षण: दौड़ने में लंगड़ाना, उठने-बैठने में तकलीफ व सुस्त पड़े रहना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet चेलेटेड कैल्शियम व मिनरल डोज दें। हड्डियां और जोड़ मजबूत होते हैं और चुस्ती-फुर्ती लौटती है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_DOG_4",
                    "title": "भूख न लगना, बदबूदार सांस व दस्त",
                    "badge": "पाचन व गट हेल्थ",
                    "color": "#b45309",
                    "image": "",
                    "points": [
                        "• कारण: आंतों में कीड़े, पाचन रस का अभाव व अपच।",
                        "• लक्षण: खाना छोड़ना, मुंह से दुर्गंध, बार-बार उल्टी या पतले दस्त।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "पाचक एंजाइम व प्रोबायोटिक टॉनिक दें। भूख तुरंत खुलती है और पाचन तंत्र 100% स्वस्थ रहता है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                }
            ]
        },
        "reviews": [
            {
                "name": "अमित सक्सेना",
                "role": "लैब्राडोर ओनर, भोपाल",
                "rating": 5,
                "comment": "Pet-Vet Shampoo के 2 इस्तेमाल के बाद मेरे डॉग के सारे टिक्स खत्म हो गए और बाल झड़ना बंद हो गया।"
            }
        ],
        "faqs": [
            {
                "question": "डॉग को कितनी बार नहलाना चाहिए?",
                "answer": "गर्मियों में 10-15 दिन में एक बार और सर्दियों में 20-25 दिन में एक बार हल्के गुनगुने पानी और हर्बल शैम्पू से नहलाएं।"
            }
        ],
        "videos": [
            {
                "id": "v_dog_1",
                "title": "डॉग में टिक्स और बाल झड़ने का घरेलू व प्राकृतिक इलाज",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "केयर गाइड"
            }
        ]
    },
    {
        "id": "page_pashu_bakra",
        "kpi_cards": [
            {
                "icon": "fa-weight-scale",
                "title": "तीव्र वजन वृद्धि (स्टॉल-फेड)",
                "value": "10-15 kg अतिरिक्त",
                "badge": "मांस उत्पादन",
                "desc": "चेलेटेड मिनरल पोषण से 3-4 माह में 40 किलो तक वजन वृद्धि।",
                "image": ""
            },
            {
                "icon": "fa-shield-heart",
                "title": "PPR व ETV रोग सुरक्षा",
                "value": "शून्य बीमारी",
                "badge": "टीकाकरण",
                "desc": "बकरी प्लेग व आंतों के जहर से संपूर्ण जैविक सुरक्षा चक्र।",
                "image": ""
            },
            {
                "icon": "fa-pills",
                "title": "पाचन व अफरा निवारण",
                "value": "स्वस्थ रूमन",
                "badge": "पाचन टॉनिक",
                "desc": "पेट फूलने और बदहजमी से तुरंत राहत और भूख में वृद्धि।",
                "image": ""
            },
            {
                "icon": "fa-robot",
                "title": "24×7 सखी AI गोट डॉक्टर",
                "value": "व्यावसायिक सलाह",
                "badge": "AI एक्सपर्ट",
                "desc": "नस्ल चयन (सिरोही, बरबरी) व शेड निर्माण पर पूर्ण गाइड।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "bakra-palan",
        "name": "🐐 बकरी व बकरा पालन (Goat Farming Hub)",
        "url": "/pashu-palan/bakra-palan.html",
        "category": "Livestock",
        "status": "active",
        "theme_primary": "#16a34a",
        "theme_dark": "#14532d",
        "ticker_text": "🐐 उन्नत बकरी पालन: 24×7 Aarogyam Sakhi AI सलाह | सिरोही, बरबरी, ब्लैक बंगाल नस्ल संवर्धन व वजन वृद्धि!",
        "og_title": "बकरा-बकरी पालन हब | 100% वैज्ञानिक प्रबंधन | आरोग्यम भारत",
        "og_image": "/images/pages/og-bakra-palan.webp",
        "og_description": "सिरोही, बरबरी, तोतापरी और ब्लैक बंगाल बकरा पालन की संपूर्ण वैज्ञानिक गाइड। तीव्र वजन वृद्धि, रोग रोकथाम और ईद स्पेशल वजन प्रबंधन।",
        "share_message": "🐐 कम लागत में एटीएम मशीन - बकरी पालन से लाखों का मुनाफा! 24×7 Aarogyam Sakhi AI सलाह:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🐐 वैज्ञानिक गोट फार्मिंग 2026",
                "title": "उन्नत बकरा-बकरी पालन व वजन वृद्धि प्रबंधन",
                "subtitle": "नस्ल सुधार, PPR व ईटीवी से बचाव, और 30 से 40 किग्रा तक तीव्र वजन वृद्धि",
                "cta_text": "पोषण उत्पाद देखें",
                "cta_link": "#sec-products",
                "cta_secondary_text": "पशुपालन हब",
                "cta_secondary_link": "/pashu-palan.html"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "heading": "📚 व्यावसायिक बकरी पालन संपूर्ण मार्गदर्शिका",
                "subheading": "शेड निर्माण, नस्ल चयन, आहार फॉर्मूलेशन व विपणन रणनीति",
                "badge": "POPULAR",
                "cta_text": "गाइड पढ़ें"
            }
        ],
        "products": [
            {
                "id": "PET_VET_ADVANCED_GOAT",
                "name": "Pet-Vet Advanced (बकरा-बकरी वजन वर्धक)",
                "category": "Livestock",
                "price": 650,
                "mrp": 750,
                "badge": "तेज वजन वृद्धि",
                "image": "/images/products/biofit-pet-vet-cattle.webp",
                "desc": "खनिज लवणों, चेलेटेड मिनरल्स और विटामिन्स से भरपूर जो बकरों में 3-4 महीने में 10-15 किग्रा अतिरिक्त वजन बढ़ाता है।"
            },
            {
                "id": "PET_VET_DIGEST_GOAT",
                "name": "Pet-Vet Digest (गोट डाइजेशन व एसिडोसिस सुरक्षा)",
                "category": "Livestock",
                "price": 580,
                "mrp": 680,
                "badge": "पाचन सुरक्षा",
                "image": "/images/products/biofit-pet-vet-cattle.webp",
                "desc": "अनाज खाने के बाद होने वाले पेट फूलने (अफरा) और बदहजमी से तुरंत राहत दिलाता है।"
            }
        ],
        "clinical_breakdown": {
            "badge_text": "🩺 GOAT DIAGNOSIS & REMEDIES",
            "main_title": "बकरा-बकरी पालन की प्रमुख 4 समस्याएं: कारण, लक्षण व वैज्ञानिक इलाज",
            "subtitle": "सिरोही, बारबरी, जमुनापारी, बीटल व तोतापरी में उच्च वजन व मृत्यु दर शून्य करने का फॉर्मूला",
            "cards": [
                {
                    "id": "CB_PAGE_PASHU_BAKRA_1",
                    "title": "वजन धीमी गति से बढ़ना व दुबलापन",
                    "badge": "स्टॉल-फेड वजन वृद्धि",
                    "color": "#16a34a",
                    "image": "",
                    "points": [
                        "• कारण: असंतुलित आहार, पेट के कीड़े व ट्रेस मिनरल्स का अभाव।",
                        "• लक्षण: 1 वर्ष में 35 किलो वजन न होना, पसलियां दिखना व मांस कम होना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Advanced (5-10 ग्राम प्रतिदिन) दाने में दें। बकरे में प्रति माह 3 से 4 किलो वजन की तीव्र वृद्धि होती है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_BAKRA_2",
                    "title": "आफरा (गैस), अपच व पेट फूलना",
                    "badge": "आफरा व बदहजमी राहत",
                    "color": "#b45309",
                    "image": "",
                    "points": [
                        "• कारण: गीला या बासी चारा, अचानक दाना बदलना, एसिडोसिस।",
                        "• लक्षण: बाईं कोख ढोल की तरह फूलना, मुंह से लार गिरना, सांस फूलना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "Pet-Vet Digest तुरंत पानी में घोलकर पिलाएं। गैस 30 मिनट में निकल जाती है और रूमन पीएच सामान्य होता है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_BAKRA_3",
                    "title": "मेमनों (Kids) में गंभीर दस्त व निमोनिया",
                    "badge": "मेमना स्वास्थ्य व सुरक्षा",
                    "color": "#dc2626",
                    "image": "",
                    "points": [
                        "• कारण: जन्म के समय खीस (Colostrum) न मिलना, सर्दी व ई-कोलाई संक्रमण।",
                        "• लक्षण: पीले/सफेद दस्त, डिहाइड्रेशन, मेमने का कांपना व मृत्यु दर।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "मेमनों को गर्म रखें और Pet-Vet Digest व इलेक्ट्रोलाइट घोल दें। मृत्यु दर शून्य होकर मेमने तेजी से बढ़ते हैं।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_PASHU_BAKRA_4",
                    "title": "पीपीआर, खुरपका व मौसमी बुखार",
                    "badge": "PPR व टीकाकरण सुरक्षा",
                    "color": "#0284c7",
                    "image": "",
                    "points": [
                        "• कारण: वायरल संक्रमण, मौसम बदलाव, रोग-प्रतिरोधक क्षमता कमजोर होना।",
                        "• लक्षण: तेज बुखार, मुंह में छाले, खुरों में घाव व चारा छोड़ना।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक उपचार व वैज्ञानिक समाधान",
                        "steps": [
                            "समय पर टीकाकरण और Pet-Vet रोग प्रतिरोधक आहार दें। घावों पर हर्बल स्प्रे लगाएं।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                }
            ]
        },
        "reviews": [
            {
                "name": "इकबाल खान",
                "role": "गोट फार्मर, अजमेर",
                "rating": 5,
                "comment": "Pet-Vet Advanced देने से ईद के लिए तैयार मेरे बकरों का वजन 3 माह में 12 किलो बढ़ गया। शानदार उत्पाद!"
            }
        ],
        "faqs": [
            {
                "question": "बकरियों में अफरा (पेट फूलना) होने पर क्या करें?",
                "answer": "तुरंत Pet-Vet Digest दें और मीठा सोडा (20 ग्राम) थोड़े गुनगुने पानी में पिलाएं। दाना बंद कर सूखा चारा दें।"
            }
        ],
        "videos": [
            {
                "id": "v_goat_1",
                "title": "स्टॉल-फेड बकरा पालन: 4 महीने में 40 किलो वजन कैसे करें?",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "गोट फार्मिंग"
            }
        ]
    },
    {
        "id": "page_agri_kharif",
        "kpi_cards": [
            {
                "icon": "fa-seedling",
                "title": "कल्ले व फुटाव वृद्धि",
                "value": "35-45 कल्ले/पौधा",
                "badge": "धान व सोयाबीन",
                "desc": "Stimrich व SHET से जड़ों का गहरा फैलाव और बंपर कल्ले।",
                "image": ""
            },
            {
                "icon": "fa-bug-slash",
                "title": "कीट व सुंडी से सुरक्षा",
                "value": "100% जैविक",
                "badge": "रसचूसक नियंत्रक",
                "desc": "तना छेदक, गर्डल बीटल और फॉल आर्मीवर्म का रासायनिक-मुक्त खात्मा।",
                "image": ""
            },
            {
                "icon": "fa-shield-halved",
                "title": "फफूंद व शीथ ब्लाइट सुरक्षा",
                "value": "शून्य झुलसा",
                "badge": "बायो-प्रोटेक्शन",
                "desc": "पत्तियों और बालियों को फंगल रोगों से बचाने वाला सुरक्षा कवच।",
                "image": ""
            },
            {
                "icon": "fa-arrow-trend-up",
                "title": "प्रति एकड़ शुद्ध उत्पादन वृद्धि",
                "value": "+30% उपज",
                "badge": "प्रमाणित परिणाम",
                "desc": "लागत में 25% कमी और दानों की चमक व वजन में भारी वृद्धि।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "kharif-crops",
        "name": "🌾 खरीफ फसल हब (धान, सोयाबीन, मक्का, कपास)",
        "url": "/agriculture/kharif-crops.html",
        "category": "Agriculture",
        "status": "active",
        "theme_primary": "#15803d",
        "theme_dark": "#052e16",
        "ticker_text": "🌾 खरीफ फसल महा-अभियान: 24×7 Aarogyam Sakhi AI सलाह | धान, सोयाबीन, कपास में बंपर पैदावार व जैविक समाधान!",
        "og_title": "खरीफ फसल हब | धान, सोयाबीन, मक्का, कपास प्रबंधन | आरोग्यम भारत",
        "og_image": "/images/pages/og-kharif-crops.webp",
        "og_description": "मानसून की प्रमुख खरीफ फसलों की वैज्ञानिक व जैविक खेती पद्धति। शीथ ब्लाइट, पीला मोज़ेक, गुलाबी सुंडी नियंत्रण और पोषक तत्व प्रबंधन।",
        "share_message": "🌾 खरीफ 2026 में 30% अधिक पैदावार का रहस्य! 24×7 Aarogyam Sakhi AI सलाह:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🌾 खरीफ 2026 स्पेशल",
                "title": "खरीफ फसलों का वैज्ञानिक व जैविक प्रबंधन",
                "subtitle": "धान, सोयाबीन, मक्का और कपास में लागत घटाएं और प्रति एकड़ 30% तक उपज बढ़ाएं",
                "cta_text": "जैविक उत्पाद देखें",
                "cta_link": "#sec-products",
                "cta_secondary_text": "ई-बुक्स स्टोर",
                "cta_secondary_link": "/ebooks/bundle.html"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "heading": "📚 खरीफ फसल संपूर्ण वैज्ञानिक गाइड (BK001)",
                "subheading": "धान, सोयाबीन, कपास, मक्का का 100% सफल उत्पादन रोडमैप",
                "badge": "MUST READ",
                "cta_text": "ई-बुक तुरंत पढ़ें"
            }
        ],
        "products": [
            {
                "id": "BIOFIT_SHET",
                "name": "Biofit SHET (सॉइल हेल्थ एनहांसमेंट टेक्नोलॉजी)",
                "category": "Agriculture",
                "price": 750,
                "mrp": 890,
                "badge": "मिट्टी सुधारक",
                "image": "/images/products/biofit-shet.webp",
                "desc": "करोड़ों लाभकारी जीवाणुओं का समूह जो मिट्टी की संरचना सुधारता है और जड़ विकास तेज करता है।"
            },
            {
                "id": "BIOFIT_STIMRICH",
                "name": "Biofit Stimrich (पौधा वृद्धि व कल्ले फुटाव)",
                "category": "Agriculture",
                "price": 650,
                "mrp": 750,
                "badge": "वृद्धि प्रमोटर",
                "image": "/images/products/biofit-stimrich.webp",
                "desc": "अमीनो एसिड और समुद्री शैवाल युक्त जो धान में कल्ले, सोयाबीन में शाखाएं और फूलों की संख्या बढ़ाता है।"
            },
            {
                "id": "BIOFIT_BIO99",
                "name": "Biofit Bio-99 (स्प्रेडर, स्टीकर व पेनिट्रेटर)",
                "category": "Agriculture",
                "price": 380,
                "mrp": 450,
                "badge": "दवा बचत 30%",
                "image": "/images/products/biofit-bio99.webp",
                "desc": "छिड़काव के समय दवाओं को पत्तियों पर समान रूप से फैलाता है और बारिश से धुलने से बचाता है।"
            }
        ],
        "clinical_breakdown": [
            {
                "title": "धान: तना छेदक व शीथ ब्लाइट",
                "desc": "कल्ले फूटने के समय Biofit Stimrich व Bio-99 का छिड़काव करें और पानी का स्तर नियंत्रित रखें।"
            },
            {
                "title": "सोयाबीन: पीला मोज़ेक व इल्ली नियंत्रण",
                "desc": "सफेद मक्खी को रोकने के लिए पीले स्टिकी ट्रैप लगाएं और Biofit इंटैक्ट का छिड़काव करें।"
            },
            {
                "title": "कपास: गुलाबी सुंडी (Pink Bollworm)",
                "desc": "फूल-डोडिया बनते समय फेरोमोन ट्रैप लगाएं और जैविक सुरक्षा चक्र अपनाएं।"
            }
        ],
        "reviews": [
            {
                "name": "बलविंदर सिंह",
                "role": "किसान, करनाल",
                "rating": 5,
                "comment": "धान में Stimrich और SHET डालने से कल्ले 35 से 45 प्रति पौधा निकले और दाना चमकदार बना।"
            }
        ],
        "faqs": [
            {
                "question": "सोयाबीन में फूल गिरना कैसे रोकें?",
                "answer": "फूल आने की शुरुआत में Biofit Stimrich (1.5 ml/लीटर) और Bio-99 (0.3 ml/लीटर) का छिड़काव करें।"
            }
        ],
        "videos": [
            {
                "id": "v_kharif_1",
                "title": "खरीफ फसलों में कम लागत में अधिक कल्ले और फलियां कैसे पाएं?",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "खरीफ गाइड"
            }
        ]
    },
    {
        "id": "page_agri_rabi",
        "kpi_cards": [
            {
                "icon": "fa-wheat-awn",
                "title": "गेहूं कल्ले व बालियों का भराव",
                "value": "25 क्विंटल/एकड़",
                "badge": "दाना वजन",
                "desc": "CRI अवस्था में जैविक पोषण से बालियों की लंबाई व दानों की चमक।",
                "image": ""
            },
            {
                "icon": "fa-snowflake",
                "title": "पाला व ठंड से सुरक्षा",
                "value": "थर्मल प्रोटेक्शन",
                "badge": "सर्दियों की ढाल",
                "desc": "मिट्टी के तापमान को संतुलित रखकर पाले के नुकसान से 100% बचाव।",
                "image": ""
            },
            {
                "icon": "fa-droplet",
                "title": "सरसों में तेल प्रतिशत वृद्धि",
                "value": "42%+ तेल",
                "badge": "उच्च मंडी भाव",
                "desc": "सल्फर व प्राकृतिक पोटाश से फलियों का पूर्ण भराव और वजन।",
                "image": ""
            },
            {
                "icon": "fa-shield-virus",
                "title": "चने में उकठा (Wilt) रोकथाम",
                "value": "जड़ गलन मुक्ति",
                "badge": "बायो-फंगीसाइड",
                "desc": "जड़ों में माइकोराइजा संतुलन से उकठा रोग का जड़ से खात्मा।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "rabi-crops",
        "name": "🌾 रबी फसल हब (गेहूं, चना, सरसों, आलू)",
        "url": "/agriculture/rabi-crops.html",
        "category": "Agriculture",
        "status": "active",
        "theme_primary": "#ca8a04",
        "theme_dark": "#713f12",
        "ticker_text": "🌾 रबी फसल महा-क्रांति: 24×7 Aarogyam Sakhi AI सलाह | गेहूं, चना, सरसों में अधिकतम दाना भराव व पाला सुरक्षा!",
        "og_title": "रबी फसल हब | गेहूं, चना, सरसों प्रबंधन | आरोग्यम भारत",
        "og_image": "/images/pages/og-rabi-crops.webp",
        "og_description": "रबी सीजन की फसलों का सम्पूर्ण वैज्ञानिक एवं जैविक प्रबंधन। गेहूं में कल्ले फुटाव, सरसों में तेल प्रतिशत वृद्धि और चने में उकठा रोग नियंत्रण।",
        "share_message": "🌾 रबी फसलों में बंपर पैदावार और पाला से 100% सुरक्षा! 24×7 Aarogyam Sakhi AI सलाह:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🌾 रबी फसल प्रबंधन 2026",
                "title": "रबी फसलों की उन्नत वैज्ञानिक व जैविक खेती",
                "subtitle": "गेहूं, सरसों, चना और आलू में दाना भराव, पाला सुरक्षा और बंपर उपज",
                "cta_text": "रबी उत्पाद देखें",
                "cta_link": "#sec-products",
                "cta_secondary_text": "ई-बुक्स स्टोर",
                "cta_secondary_link": "/ebooks/bundle.html"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "heading": "📚 रबी फसल संपूर्ण वैज्ञानिक गाइड",
                "subheading": "गेहूं, चना, सरसों, मटर और आलू का संपूर्ण रोग व पोषण चक्र",
                "badge": "TOP GUIDE",
                "cta_text": "गाइड पढ़ें"
            }
        ],
        "products": [
            {
                "id": "BIOFIT_SHET_RABI",
                "name": "Biofit SHET (सॉइल हेल्थ - रबी स्पेशल)",
                "category": "Agriculture",
                "price": 750,
                "mrp": 890,
                "badge": "जड़ विकास",
                "image": "/images/products/biofit-shet.webp",
                "desc": "सर्दियों में मिट्टी के तापमान को संतुलित रखता है और फास्फोरस व पोटाश की उपलब्धता बढ़ाता है।"
            },
            {
                "id": "BIOFIT_STIMRICH_RABI",
                "name": "Biofit Stimrich (कल्ले व दाना भराव)",
                "category": "Agriculture",
                "price": 650,
                "mrp": 750,
                "badge": "दाना वजन 20% वृद्धि",
                "image": "/images/products/biofit-stimrich.webp",
                "desc": "गेहूं में बालियों की लंबाई और सरसों में फलियों की संख्या में अभूतपूर्व वृद्धि करता है।"
            }
        ],
        "clinical_breakdown": [
            {
                "title": "गेहूं: सीआरआई (CRI) व कल्ले फुटाव",
                "desc": "बुवाई के 21 दिन बाद पहली सिंचाई के साथ Biofit SHET और Stimrich का प्रयोग अवश्य करें।"
            },
            {
                "title": "सरसों: माहू (चेपा) व पाला सुरक्षा",
                "desc": "पाला पड़ने की संभावना होने पर खेत में नमी बनाए रखें और Biofit Wrapup का सुरक्षा कवच दें।"
            },
            {
                "title": "चना: उकठा (Wilt) व फली छेदक",
                "desc": "बीज उपचार Trichoderma और Biofit SHET से करें ताकि जड़ों में फफूंद न लगे।"
            }
        ],
        "reviews": [
            {
                "name": "दीपक पाटीदार",
                "role": "किसान, मंदसौर",
                "rating": 5,
                "comment": "सरसों में फलियों का भराव गजब का हुआ और तेल की मात्रा 42% तक पहुंची। बहुत असरदार!"
            }
        ],
        "faqs": [
            {
                "question": "गेहूं में पीला रतुआ (Yellow Rust) दिखने पर क्या करें?",
                "answer": "लक्षण दिखते ही प्रभावित क्षेत्रों में तुरंत जैविक कवकनाशी का छिड़काव करें और नाइट्रोजन अधिक न दें।"
            }
        ],
        "videos": [
            {
                "id": "v_rabi_1",
                "title": "गेहूं में 25 क्विंटल प्रति एकड़ पैदावार लेने का वैज्ञानिक फॉर्मूला",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "रबी स्पेशल"
            }
        ]
    },
    {
        "id": "page_agri_jayad",
        "kpi_cards": [
            {
                "icon": "fa-sun",
                "title": "तेज धूप व लू से बचाव",
                "value": "नमी संरक्षण",
                "badge": "ग्रीष्मकालीन ढाल",
                "desc": "मल्चिंग व जैविक स्प्रे से पौधों को सूखने और मुरझाने से बचाएं।",
                "image": ""
            },
            {
                "icon": "fa-candy-cane",
                "title": "तरबूज-खरबूजा मिठास व साइज",
                "value": "12-14 TSS मिठास",
                "badge": "बंपर मिठास",
                "desc": "फलों का आकार 5 से 7 किलो और आकर्षक गहरा लाल रंग।",
                "image": ""
            },
            {
                "icon": "fa-spa",
                "title": "फूल व फल ड्रॉप नियंत्रण",
                "value": "80% ड्रॉप कमी",
                "badge": "हार्मोनल बैलेंस",
                "desc": "टमाटर, मिर्च, खीरे में फूलों को गिरने से रोककर फलन दोगुना करें।",
                "image": ""
            },
            {
                "icon": "fa-clock",
                "title": "अल्पकालिक 60 दिन में मुनाफा",
                "value": "₹2 लाख+/एकड़",
                "badge": "फास्ट कैश",
                "desc": "कम समय में खाली खेत से अधिकतम व्यावसायिक नकद आमदनी।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "jayad-summer-crops",
        "name": "☀️ जायद व सब्जी हब (तरबूज, खरबूजा, मूंग, खीरा)",
        "url": "/agriculture/jayad-summer-crops.html",
        "category": "Agriculture",
        "status": "active",
        "theme_primary": "#059669",
        "theme_dark": "#064e3b",
        "ticker_text": "☀️ जायद व ग्रीष्मकालीन फसलें: 24×7 Aarogyam Sakhi AI सलाह | तरबूज, खरबूजा, मूंग, भिंडी में 60 दिन में रिकॉर्ड मुनाफा!",
        "og_title": "जायद व सब्जी फसल हब | तरबूज, मूंग, खीरा प्रबंधन | आरोग्यम भारत",
        "og_image": "/images/pages/og-jayad-summer.webp",
        "og_description": "गर्मी के मौसम की फसलों और सब्जियों की संपूर्ण वैज्ञानिक खेती। लू से सुरक्षा, ड्रिप फर्टिगेशन, फल मक्खी नियंत्रण और मिठास वृद्धि।",
        "share_message": "☀️ गर्मी में 60 दिन में 3 लाख का मुनाफा! जायद फसलों की वैज्ञानिक खेती। 24×7 Aarogyam Sakhi AI सलाह:",
        "hero_slides": [
            {
                "image": "",
                "tag": "☀️ जायद फसल प्रबंधन 2026",
                "title": "उन्नत जायद व ग्रीष्मकालीन सब्जी उत्पादन",
                "subtitle": "तरबूज, खरबूजा, उड़द, मूंग और ककड़ी-खीरा में बंपर मिठास व उच्च मंडी भाव",
                "cta_text": "सब्जी पोषण देखें",
                "cta_link": "#sec-products",
                "cta_secondary_text": "सब्जी ई-बुक",
                "cta_secondary_link": "/ebooks/book-landing.html?book=BK015"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK015",
                "heading": "📚 सब्जी खेती मास्टर गाइड (PART 1)",
                "subheading": "तरबूज, खरबूजा, लौकी, तोरी, खीरा और भिंडी की संपूर्ण गाइड",
                "badge": "BESTSELLER",
                "cta_text": "ई-बुक तुरंत पढ़ें"
            }
        ],
        "products": [
            {
                "id": "BIOFIT_STIMRICH_JAYAD",
                "name": "Biofit Stimrich (फूल-फल ड्रॉप कंट्रोल)",
                "category": "Agriculture",
                "price": 650,
                "mrp": 750,
                "badge": "फल चमक व मिठास",
                "image": "/images/products/biofit-stimrich.webp",
                "desc": "तेज गर्मी और लू में भी फूल गिरने से रोकता है और फलों का आकार व मिठास (TSS) बढ़ाता है।"
            },
            {
                "id": "BIOFIT_SHET_JAYAD",
                "name": "Biofit SHET (ड्रिप व ड्रेंचिंग स्पेशल)",
                "category": "Agriculture",
                "price": 750,
                "mrp": 890,
                "badge": "रूटजोन हेल्थ",
                "image": "/images/products/biofit-shet.webp",
                "desc": "गर्मी में मिट्टी में नमी धारण क्षमता बढ़ाता है और जड़ों को सूखने से बचाता है।"
            }
        ],
        "clinical_breakdown": [
            {
                "title": "तरबूज-खरबूजा: फल मक्खी व फटना",
                "desc": "खेत में प्रति एकड़ 8-10 फेरोमोन फ्रूट फ्लाई ट्रैप लगाएं और ड्रिप से कैल्शियम-बोरॉन संतुलित दें।"
            },
            {
                "title": "ग्रीष्मकालीन मूंग-उड़द: पीला मोज़ेक",
                "desc": "सफेद मक्खी पर अंकुश रखें और बुवाई के 25 दिन बाद पहला फूल आने पर बायो-स्प्रे करें।"
            },
            {
                "title": "सब्जियों में लू (Heat Stress) प्रबंधन",
                "desc": "सुबह के समय सिंचाई करें और मल्चिंग पेपर का प्रयोग कर मिट्टी का वाष्पीकरण रोकें।"
            }
        ],
        "reviews": [
            {
                "name": "राकेश गुर्जर",
                "role": "तरबूज उत्पादक, कोटा",
                "rating": 5,
                "comment": "Stimrich के प्रयोग से तरबूज का वजन 4 से 6 किलो प्रति फल आया और मिठास बहुत बढ़िया रही।"
            }
        ],
        "faqs": [
            {
                "question": "तरबूज में मिठास और लाल रंग कैसे बढ़ाएं?",
                "answer": "फल पकने के 15 दिन पहले पोटाश और सूक्ष्म पोषक तत्वों का जैविक छिड़काव करें और सिंचाई हल्की करें।"
            }
        ],
        "videos": [
            {
                "id": "v_jayad_1",
                "title": "तरबूज और खरबूजे की खेती से 60 दिन में लाखों कैसे कमाएं?",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "जायद स्पेशल"
            }
        ]
    },
    {
        "id": "page_agri_fruits",
        "kpi_cards": [
            {
                "icon": "fa-apple-whole",
                "title": "एक्सपोर्ट क्वालिटी फल उत्पादन",
                "value": "प्रीमियम साइज",
                "badge": "चमकदार रंग",
                "desc": "एकसमान सुंदर आकार, बेदाग त्वचा और बाजार में 20% प्रीमियम भाव।",
                "image": ""
            },
            {
                "icon": "fa-ban",
                "title": "फल ड्रॉप व मंजर झुलसा रोकथाम",
                "value": "शून्य ड्रॉप",
                "badge": "मंजर रक्षक",
                "desc": "आम में मंजर आने से लेकर फल बनने तक का सम्पूर्ण सुरक्षा चक्र।",
                "image": ""
            },
            {
                "icon": "fa-shield-virus",
                "title": "तेलिया व विल्ट से बाग की रक्षा",
                "value": "बैक्टीरियल सुरक्षा",
                "badge": "सुरक्षा कवच",
                "desc": "अनार में तेला और केले में पनामा विल्ट फंगस से 100% जैविक सुरक्षा।",
                "image": ""
            },
            {
                "icon": "fa-weight-hanging",
                "title": "केले की घार का रिकॉर्ड वजन",
                "value": "35+ kg घार",
                "badge": "टिशू कल्चर",
                "desc": "उन्नत ड्रिप फर्टिगेशन से घार की लंबाई व वजन में भारी वृद्धि।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "fruit-orchards",
        "name": "🍎 बागवानी व फल हब (केला, आम, अनार, पपीता)",
        "url": "/agriculture/fruit-orchards.html",
        "category": "Agriculture",
        "status": "active",
        "theme_primary": "#ea580c",
        "theme_dark": "#7c2d12",
        "ticker_text": "🍎 फल व बागवानी हब: 24×7 Aarogyam Sakhi AI सलाह | केला, आम, अनार, पपीता में एक्सपोर्ट क्वालिटी फल उत्पादन!",
        "og_title": "फल व बागवानी हब | केला, आम, अनार, पपीता | आरोग्यम भारत",
        "og_image": "/images/pages/og-fruit-orchards.webp",
        "og_description": "व्यावसायिक फल बागवानी की संपूर्ण वैज्ञानिक गाइड। आम में मंजर सुरक्षा, अनार में तेला व बैक्टीरियल ब्लाइट और केला में घार वजन वृद्धि।",
        "share_message": "🍎 बागवानी में एक्सपोर्ट क्वालिटी फल और रिकॉर्ड मुनाफा! 24×7 Aarogyam Sakhi AI सलाह:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🍎 हाई-टेक बागवानी 2026",
                "title": "व्यावसायिक फल बागवानी एवं ऑर्चर्ड प्रबंधन",
                "subtitle": "केला, आम, अनार और पपीता में फल ड्रॉप नियंत्रण, एक्सपोर्ट चमक और बंपर वजन",
                "cta_text": "बागवानी पोषण देखें",
                "cta_link": "#sec-products",
                "cta_secondary_text": "आम मास्टर गाइड",
                "cta_secondary_link": "/ebooks/book-landing.html?book=BK022"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK026",
                "heading": "🍌 केला मास्टर गाइड (Banana Master Guide)",
                "subheading": "टिशू कल्चर, फर्टिगेशन शेड्यूल, घार वजन 35+ किग्रा तकनीक",
                "badge": "BESTSELLER",
                "cta_text": "गाइड तुरंत पढ़ें"
            },
            {
                "book_id": "BK022",
                "heading": "🥭 आम मास्टर गाइड (Mango Master Guide)",
                "subheading": "मंजर सुरक्षा, फल मक्खी नियंत्रण व निरंतर फलन फॉर्मूला",
                "badge": "POPULAR",
                "cta_text": "गाइड तुरंत पढ़ें"
            }
        ],
        "products": [
            {
                "id": "BIOFIT_STIMRICH_FRUITS",
                "name": "Biofit Stimrich (फल ड्रॉप कंट्रोल व साइज)",
                "category": "Agriculture",
                "price": 650,
                "mrp": 750,
                "badge": "फल चमक व वजन",
                "image": "/images/products/biofit-stimrich.webp",
                "desc": "फलों के झड़ने की समस्या को 80% तक कम करता है और एकसमान सुंदर रंग व आकार देता है।"
            },
            {
                "id": "BIOFIT_SHET_FRUITS",
                "name": "Biofit SHET (रूटजोन माइक्रोबायोम)",
                "category": "Agriculture",
                "price": 750,
                "mrp": 890,
                "badge": "कंद व जड़ विकास",
                "image": "/images/products/biofit-shet.webp",
                "desc": "फल वृक्षों में माइकोराइजा और पोषक तत्वों के अवशोषण को 3 गुना बढ़ा देता है।"
            }
        ],
        "clinical_breakdown": [
            {
                "title": "आम: मंजर सुरक्षा व हॉपर (मधुआ)",
                "desc": "फूल खिलने से पहले नीम तेल व जैविक कीटनाशी का छिड़काव करें। फूल खिलने पर परागण हेतु कीटनाशक न डालें।"
            },
            {
                "title": "अनार: तेलिया रोग (Bacterial Blight)",
                "desc": "बोर्डो मिश्रण और Biofit Wrapup का सुरक्षा चक्र चलाएं और संक्रमित टहनियों को काटकर जलाएं।"
            },
            {
                "title": "केला: पनामा विल्ट व घार भराव",
                "desc": "ड्रिप से नियमित Biofit SHET दें ताकि फ्युजेरियम विल्ट की फफूंद जड़ों में न पनपे।"
            }
        ],
        "reviews": [
            {
                "name": "विनोद देशमुख",
                "role": "केला उत्पादक, जलगांव",
                "rating": 5,
                "comment": "Stimrich और SHET से मेरे केले की घार 32 से 36 किलो की बनी और व्यापारी ने 2 रुपये प्रीमियम भाव दिया।"
            }
        ],
        "faqs": [
            {
                "question": "आम में फूल आने के बाद क्या सिंचाई करनी चाहिए?",
                "answer": "फूल आते समय सिंचाई बिल्कुल बंद रखनी चाहिए, जब फल मटर के दाने के बराबर हो जाएं तब हल्की सिंचाई शुरू करें।"
            }
        ],
        "videos": [
            {
                "id": "v_fruits_1",
                "title": "केले और आम में एक्सपोर्ट क्वालिटी फल तैयार करने का रहस्य",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "बागवानी मास्टर"
            }
        ]
    },
    {
        "id": "page_agri_flowers",
        "kpi_cards": [
            {
                "icon": "fa-fan",
                "title": "3X अधिक कलियां व शाखाएं",
                "value": "80-100 फूल/पौधा",
                "badge": "पिंचिंग तकनीक",
                "desc": "समयबद्ध जैविक पोषण से नई शाखाओं व कलियों का भारी फुटाव।",
                "image": ""
            },
            {
                "icon": "fa-clock-rotate-left",
                "title": "लंबी ताजगी व शेल्फ लाइफ",
                "value": "7-10 दिन ताजगी",
                "badge": "मजबूत डंडी",
                "desc": "तुड़ाई के बाद भी फूल मुरझाते नहीं और लंबी दूरी तक सुरक्षित पहुंचते हैं।",
                "image": ""
            },
            {
                "icon": "fa-palette",
                "title": "गहरा आकर्षक रंग व सुगंध",
                "value": "प्राकृतिक तेल",
                "badge": "प्रीमियम क्वालिटी",
                "desc": "गुलाब और गेंदे में पंखुड़ियों की संख्या और गहरा चटख रंग।",
                "image": ""
            },
            {
                "icon": "fa-coins",
                "title": "दैनिक नकद आमदनी",
                "value": "त्योहारों पर 3X भाव",
                "badge": "कैश फ्लो",
                "desc": "हर दूसरे दिन फूलों की तुड़ाई से किसान के हाथ में निरंतर कैश।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "floriculture",
        "name": "🌸 पुष्प व फ्लोरीकल्चर हब (गुलाब, गेंदा, रजनीगंधा)",
        "url": "/agriculture/floriculture.html",
        "category": "Agriculture",
        "status": "active",
        "theme_primary": "#ec4899",
        "theme_dark": "#831843",
        "ticker_text": "🌸 पुष्प व फ्लोरीकल्चर हब: 24×7 Aarogyam Sakhi AI सलाह | गेंदा, गुलाब, रजनीगंधा में 3X कलियां व लंबी शेल्फ लाइफ!",
        "og_title": "पुष्प व फ्लोरीकल्चर हब | गुलाब, गेंदा, रजनीगंधा | आरोग्यम भारत",
        "og_image": "/images/pages/og-floriculture.webp",
        "og_description": "व्यावसायिक फूल उत्पादन की वैज्ञानिक गाइड। गेंदा में बंपर कलियां, गुलाब में कट फ्लावर क्वालिटी और त्योहारों पर अधिकतम मंडी भाव।",
        "share_message": "🌸 फूलों की खेती से हर दिन नकद आमदनी! 24×7 Aarogyam Sakhi AI सलाह:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🌸 आधुनिक पुष्प उत्पादन 2026",
                "title": "उन्नत फ्लोरीकल्चर व पुष्प व्यवसाय प्रबंधन",
                "subtitle": "गुलाब, गेंदा, जरबेरा और रजनीगंधा में अधिक कलियां, गहरा रंग और लंबी ताजगी",
                "cta_text": "पुष्प पोषण उत्पाद",
                "cta_link": "#sec-products",
                "cta_secondary_text": "कृषि हब",
                "cta_secondary_link": "/agriculture/kharif-crops.html"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK015",
                "heading": "📚 फ्लोरीकल्चर व नकदी फसल मास्टर गाइड",
                "subheading": "गेंदा, गुलाब, ग्लैडियोलस का संपूर्ण रोपण व कटाई कैलेंडर",
                "badge": "FEATURED",
                "cta_text": "गाइड तुरंत पढ़ें"
            }
        ],
        "products": [
            {
                "id": "BIOFIT_STIMRICH_FLOWERS",
                "name": "Biofit Stimrich (कलियां व फूल चमक)",
                "category": "Agriculture",
                "price": 650,
                "mrp": 750,
                "badge": "3X अधिक कलियां",
                "image": "/images/products/biofit-stimrich.webp",
                "desc": "पौधे में हार्मोनल संतुलन सुधारकर कलियों की संख्या और फूलों का आकार व सुगंध बढ़ाता है।"
            },
            {
                "id": "BIOFIT_BIO99_FLOWERS",
                "name": "Biofit Bio-99 (स्प्रेडर व शाइनर)",
                "category": "Agriculture",
                "price": 380,
                "mrp": 450,
                "badge": "चमकदार पंखुड़ियां",
                "image": "/images/products/biofit-bio99.webp",
                "desc": "पत्तियों और पंखुड़ियों पर समान रूप से स्प्रे फैलाकर रोगों से सुरक्षित रखता है।"
            }
        ],
        "clinical_breakdown": [
            {
                "title": "गेंदा: पिंचिंग (Pinching) व कलियां",
                "desc": "रोपाई के 25-30 दिन बाद ऊपरी सिरे की पिंचिंग करने से बगल से 15-20 नई शाखाएं और कलियां फूटती हैं।"
            },
            {
                "title": "गुलाब: डाइ-बैक (Dieback) व प्रूनिंग",
                "desc": "अक्टूबर में छंटाई के बाद कटे भाग पर कॉपर ऑक्सीक्लोराइड का लेप लगाएं ताकि टहनी ऊपर से न सूखे।"
            },
            {
                "title": "रजनीगंधा: कंद रोपण व डंडी लंबाई",
                "desc": "2-3 सेमी आकार के कंद लगाएं और डंडी को सीधा व लंबा रखने के लिए पर्याप्त जैविक पोटाश दें।"
            }
        ],
        "reviews": [
            {
                "name": "महेश सैनी",
                "role": "गेंदा उत्पादक, अजमेर",
                "rating": 5,
                "comment": "दीवाली के समय गेंदे में Stimrich का छिड़काव किया था, एक-एक पौधे पर 80 से 100 फूल आए!"
            }
        ],
        "faqs": [
            {
                "question": "गेंदा की तुड़ाई का सबसे अच्छा समय क्या है?",
                "answer": "सुबह के समय जब ओस सूख जाए तब फूलों की तुड़ाई करें। इससे फूल मंडी तक ताजे रहते हैं।"
            }
        ],
        "videos": [
            {
                "id": "v_flowers_1",
                "title": "गेंदे की खेती: 1 एकड़ में 2 लाख का शुद्ध मुनाफा कैसे लें?",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "फूल गाइड"
            }
        ]
    },
    {
        "id": "page_agri_doctor",
        "kpi_cards": [
            {
                "icon": "fa-stethoscope",
                "title": "1-क्लिक सटीक रोग डायग्नोस्टिक",
                "value": "100+ रोग पहचान",
                "badge": "AI फसल डॉक्टर",
                "desc": "पत्तियों का पीलापन, मरोड़िया, उकठा और फंगस का तत्काल सचित्र निदान।",
                "image": ""
            },
            {
                "icon": "fa-flask-vial",
                "title": "100% जहर-मुक्त जैविक इलाज",
                "value": "शून्य रसायन",
                "badge": "बायो-सॉल्यूशन",
                "desc": "रासायनिक दवाओं के साइड इफेक्ट्स और पेस्टीसाइड रेजिस्टेंस से मुक्ति।",
                "image": ""
            },
            {
                "icon": "fa-shield-halved",
                "title": "संपूर्ण फसल सुरक्षा कवच",
                "value": "बीज से कटाई तक",
                "badge": "360° सुरक्षा",
                "desc": "मिट्टी, तना, पत्ती और फल चारों स्तरों पर फंगल व कीट से सुरक्षा।",
                "image": ""
            },
            {
                "icon": "fa-robot",
                "title": "24×7 सखी AI डॉक्टर क्लिनिक",
                "value": "तत्काल फोटो समाधान",
                "badge": "लाइव AI",
                "desc": "व्हाट्सएप व ऐप पर फोटो भेजते ही 30 सेकंड में सटीक स्प्रे डोज।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "crop-doctor",
        "name": "🩺 फसल रोग व कीट डॉक्टर हब (Diagnostic Center)",
        "url": "/agriculture/crop-doctor.html",
        "category": "Agriculture",
        "status": "active",
        "theme_primary": "#dc2626",
        "theme_dark": "#7f1d1d",
        "ticker_text": "🩺 फसल डॉक्टर क्लिनिक: 24×7 Aarogyam Sakhi AI सलाह | कीट, फंगस, वायरस और पोषक तत्व कमी का 1-क्लिक सटीक समाधान!",
        "og_title": "फसल रोग व कीट डॉक्टर हब | 1-क्लिक डायग्नोस्टिक | आरोग्यम भारत",
        "og_image": "/images/pages/og-crop-doctor.webp",
        "og_description": "फसलों में लगने वाले कीट, फंगस, वायरस और पोषण की कमी का 100% सटीक निदान। 24×7 Aarogyam Sakhi AI फसल डॉक्टर द्वारा जैविक उपचार।",
        "share_message": "🩺 अपनी फसल की बीमारी का तुरंत फोटो भेजें और सटीक जैविक इलाज पाएं! 24×7 Aarogyam Sakhi AI फसल डॉक्टर:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🩺 एआई फसल क्लीनिक 2026",
                "title": "फसल कीट, रोग व पोषण कमी निदान डॉक्टर हब",
                "subtitle": "पत्तियों का पीलापन, उकठा, ब्लाइट, सुंडी और चूसक कीटों का संपूर्ण जैविक इलाज",
                "cta_text": "जैविक रक्षक उत्पाद",
                "cta_link": "#sec-products",
                "cta_secondary_text": "खेती डॉक्टर ई-बुक",
                "cta_secondary_link": "/ebooks/book-landing.html?book=BK002"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK002",
                "heading": "📚 संपूर्ण खेती डॉक्टर गाइड (BK002)",
                "subheading": "100+ फसल रोगों, कीटों और फफूंद का सचित्र जैविक समाधान",
                "badge": "ESSENTIAL",
                "cta_text": "गाइड तुरंत पढ़ें"
            }
        ],
        "products": [
            {
                "id": "BIOFIT_WRAPUP",
                "name": "Biofit Wrapup (बायो-फंगीसाइड व सुरक्षा कवच)",
                "category": "Agriculture",
                "price": 850,
                "mrp": 990,
                "badge": "फंगस रक्षक",
                "image": "/images/products/biofit-wrapup.webp",
                "desc": "पत्तियों और तने पर सुरक्षात्मक परत बनाकर ब्लाइट, डाउनी मिल्ड्यू और फंगल रोगों को रोकता है।"
            },
            {
                "id": "BIOFIT_INTACT",
                "name": "Biofit Intact (जैविक चूसक कीट नियंत्रक)",
                "category": "Agriculture",
                "price": 780,
                "mrp": 900,
                "badge": "माहू व थ्रिप्स रोधक",
                "image": "/images/products/biofit-intact.webp",
                "desc": "थ्रिप्स, माइट्स, एफिड्स और सफेद मक्खी को जैविक रूप से नियंत्रित करता है।"
            }
        ],
        "clinical_breakdown": [
            {
                "title": "पत्तियों का मुड़ना व पीलापन",
                "desc": "यह थ्रिप्स या वायरस का लक्षण हो सकता है। Intact और Wrapup का संयुक्त छिड़काव प्रभावी है।"
            },
            {
                "title": "जड़ गलन व उकठा (Wilt/Root Rot)",
                "desc": "मिट्टी में अत्यधिक जलभराव से फफूंद पनपती है। Biofit SHET की ड्रेंचिंग से जड़ें पुनः स्वस्थ होती हैं।"
            },
            {
                "title": "कीटों का जैविक नियंत्रण चक्र",
                "desc": "रासायनिक कीटनाशकों के प्रतिरोध (Resistance) से बचने के लिए फेरोमोन ट्रैप और बायो-कीटनाशक अपनाएं।"
            }
        ],
        "reviews": [
            {
                "name": "रमेश चंद्र",
                "role": "सब्जी उत्पादक, नासिक",
                "rating": 5,
                "comment": "मिर्च में पत्ता मरोड़ (Chilli Leaf Curl) की समस्या Intact और Wrapup के प्रयोग से पूरी तरह ठीक हो गई।"
            }
        ],
        "faqs": [
            {
                "question": "फसल में बीमारी पहचान न आने पर क्या करें?",
                "answer": "आरोग्यम सखी AI पर अपनी फसल की स्पष्ट फोटो भेजें, AI तुरंत रोग की पहचान कर जैविक उपाय बताएगा।"
            }
        ],
        "videos": [
            {
                "id": "v_doctor_1",
                "title": "फसल में कीट व फंगस को बिना जहर के कैसे खत्म करें?",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "डॉक्टर गाइड"
            }
        ]
    },
    {
        "id": "page_agri_medicinal",
        "kpi_cards": [
            {
                "icon": "fa-mortar-pestle",
                "title": "सक्रिय घटक (Withanolides) वृद्धि",
                "value": "+35% अल्कलाइड",
                "badge": "उच्च ग्रेड",
                "desc": "अश्वगंधा व शतावरी में औषधीय तत्वों की मात्रा बढ़ाकर प्रीमियम भाव पाएं।",
                "image": ""
            },
            {
                "icon": "fa-plant-wilt",
                "title": "कंद व जड़ सड़न से 100% सुरक्षा",
                "value": "शून्य कॉलर रॉट",
                "badge": "कवकनाशी कवच",
                "desc": "सफेद मूसली और शतावरी में जलभराव जनित सड़न का जैविक नियंत्रण।",
                "image": ""
            },
            {
                "icon": "fa-scale-balanced",
                "title": "जड़ों की मोटाई व वजन वृद्धि",
                "value": "पेंसिल ग्रेड जड़ें",
                "badge": "सॉइल टेक्नोलॉजी",
                "desc": "Biofit SHET से मिट्टी भुरभुरी होकर जड़ों का विकास 40% तेज होता है।",
                "image": ""
            },
            {
                "icon": "fa-handshake",
                "title": "प्रमाणित खरीददार व मंडी लिंक",
                "value": "₹35,000+/क्विंटल",
                "badge": "कॉन्ट्रैक्ट फार्मिंग",
                "desc": "नीमच, मंदसौर आयुर्वेदिक मंडियों और दवा कंपनियों से सीधा संपर्क।",
                "image": ""
            }
        ],
        "page_kpi_sections": [],
        "slug": "medicinal-farming",
        "name": "🌱 औषधीय खेती हब (अश्वगंधा, शतावरी, मूसली)",
        "url": "/agriculture/medicinal-farming.html",
        "category": "Agriculture",
        "status": "active",
        "theme_primary": "#065f46",
        "theme_dark": "#022c22",
        "ticker_text": "🌱 औषधीय खेती क्रांति: 24×7 Aarogyam Sakhi AI सलाह | अश्वगंधा, शतावरी, सफेद मूसली में विथानोलाइड्स वृद्धि व जैविक खरीद!",
        "og_title": "औषधीय खेती हब | अश्वगंधा, शतावरी, सफेद मूसली | आरोग्यम भारत",
        "og_image": "/images/pages/og-medicinal-farming.webp",
        "og_description": "अश्वगंधा, शतावरी, सफेद मूसली, कालमेघ की वैज्ञानिक व जैविक खेती पद्धति। उच्च विथानोलाइड्स, कंद सड़न रोकथाम और विपणन मार्गदर्शन।",
        "share_message": "🌱 औषधीय खेती से प्रति एकड़ 3 से 5 लाख का मुनाफा! 24×7 Aarogyam Sakhi AI सलाह:",
        "hero_slides": [
            {
                "image": "",
                "tag": "🌱 औषधीय खेती 2026",
                "title": "उन्नत औषधीय खेती एवं हर्बल फसल प्रबंधन",
                "subtitle": "अश्वगंधा, शतावरी, सफेद मूसली और कालमेघ में उच्च सक्रिय घटक व अधिकतम मंडी भाव",
                "cta_text": "जैविक पोषण उत्पाद",
                "cta_link": "#sec-products",
                "cta_secondary_text": "ई-बुक्स स्टोर",
                "cta_secondary_link": "/ebooks/bundle.html"
            }
        ],
        "marketing_cards": [
            {
                "book_id": "BK001",
                "heading": "📚 औषधीय व नकदी फसल संपूर्ण गाइड",
                "subheading": "अश्वगंधा, शतावरी, मूसली की ग्रेडिंग, सुखाने की विधि व खरीददार संपर्क",
                "badge": "HIGH ROI",
                "cta_text": "गाइड तुरंत पढ़ें"
            }
        ],
        "products": [
            {
                "id": "BIOFIT_SHET_MEDICINAL",
                "name": "Biofit SHET (कंद व जड़ विकास टेक्नोलॉजी)",
                "category": "Agriculture",
                "price": 750,
                "mrp": 890,
                "badge": "जड़ विकास 40%",
                "image": "/images/products/biofit-shet.webp",
                "desc": "अश्वगंधा और शतावरी में जड़ों की मोटाई और वजन बढ़ाने में सर्वाधिक प्रभावी जैविक फार्मूला।"
            },
            {
                "id": "BIOFIT_STIMRICH_MEDICINAL",
                "name": "Biofit Stimrich (विथानोलाइड्स व सक्रिय घटक वर्धक)",
                "category": "Agriculture",
                "price": 650,
                "mrp": 750,
                "badge": "उच्च अल्कलाइड",
                "image": "/images/products/biofit-stimrich.webp",
                "desc": "औषधीय पौधों में सक्रिय एल्कलॉइड्स (Withanolides) की सांद्रता को 30% तक बढ़ा देता है।"
            }
        ],
        "clinical_breakdown": {
            "badge_text": "🌱 HIGH VALUE MEDICINAL CROPS",
            "main_title": "प्रमुख औषधीय फसलें एवं वैज्ञानिक उत्पादन तकनीक",
            "subtitle": "पारंपरिक फसलों की तुलना में 3 से 5 गुना अधिक शुद्ध मुनाफा देने वाली उच्च मूल्य औषधीय फसलों की संपूर्ण वैज्ञानिक कार्ययोजना",
            "cards": [
                {
                    "id": "CB_PAGE_AGRI_MEDICINAL_1",
                    "title": "1. अश्वगंधा (Withania somnifera)",
                    "badge": "उच्च विथानोलाइड्स",
                    "color": "#065f46",
                    "image": "",
                    "points": [
                        "• बलुई दोमट मिट्टी (pH 7.0-8.5)। उन्नत किस्में: जे.ए.-20, पोशिता, प्रताप।",
                        "• खरीफ के अंत (अगस्त-सितंबर) में बुवाई। Biofit SHET और Stimrich से जड़ों का वजन व सक्रिय विथानोलाइड्स 30-40% बढ़ता है।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक जैविक पोषण व रोग प्रबंधन",
                        "steps": [
                            "जड़ सड़न व कॉलर रॉट रोकने हेतु Biofit SHET व Wrapup से मृदा उपचार करें। विथानोलाइड्स सांद्रता बढ़ाने हेतु फूल अवस्था में Stimrich का छिड़काव करें।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_AGRI_MEDICINAL_2",
                    "title": "2. शतावरी (Asparagus racemosus)",
                    "badge": "कंद विकास",
                    "color": "#059669",
                    "image": "",
                    "points": [
                        "• आयुर्वेदिक टॉनिक में भारी मांग। 18-24 महीने में प्रति पौधा 4-6 किग्रा ताजी जड़ें।",
                        "• मेड़ों पर 60×60 सेमी रोपाई। Biofit SHET से सूत्रकृमि व कंद गलन नियंत्रण, छिलका उतारने से प्रीमियम सफेद रंग।"
                    ],
                    "remedy": {
                        "title": "🌿 सटीक कंद वृद्धि व पोषण प्रबंधन",
                        "steps": [
                            "रोपाई के समय Biofit SHET ड्रेंचिंग करें जिससे मिट्टी भुरभुरी होकर कंदों की लंबाई व मोटाई 40% अधिक मिलती है।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_AGRI_MEDICINAL_3",
                    "title": "3. सफेद मूसली (Chlorophytum)",
                    "badge": "80-90 दिन फसल",
                    "color": "#10b981",
                    "image": "",
                    "points": [
                        "• अल्पकालिक उच्च मूल्य नकदी फसल। जून-जुलाई में मानसून के साथ 4-5 क्विंटल कंद रोपाई।",
                        "• अत्यधिक जलभराव से बचाव आवश्यक। कॉलर रॉट रोकने हेतु Biofit Wrapup व SHET ड्रेंचिंग 100% सुरक्षा देती है।"
                    ],
                    "remedy": {
                        "title": "🌿 कवक सुरक्षा व कंद मोटाई फॉर्मूला",
                        "steps": [
                            "बुवाई पूर्व कंदों को Biofit SHET से उपचारित करें और 25 दिन बाद Wrapup का स्प्रे करें जिससे फफूंद व सड़न नहीं लगती।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                },
                {
                    "id": "CB_PAGE_AGRI_MEDICINAL_4",
                    "title": "4. कालमेघ (Andrographis) व तुलसी",
                    "badge": "कम लागत बंपर लाभ",
                    "color": "#047857",
                    "image": "",
                    "points": [
                        "• कम उपजाऊ जमीन में भी 12-15 क्विंटल सूखा शाक प्रति एकड़। कड़वाहट के कारण पशु भी नहीं खाते।",
                        "• फूल आने पर कटाई करने से एंडोग्राफोलाइड सांद्रता अधिकतम मिलती है।"
                    ],
                    "remedy": {
                        "title": "🌿 उच्च उत्पादकता व कटाई प्रबंधन",
                        "steps": [
                            "शाकीय वृद्धि के समय Biofit Stimrich + Bio-99 का छिड़काव करें। शाक की पत्तियां हरी व सक्रिय घटक भरपूर बनते हैं।"
                        ]
                    },
                    "whatsapp_btn": {
                        "enabled": true,
                        "text": "सलाह लें"
                    },
                    "catalog_btn": null
                }
            ]
        },
        "reviews": [
            {
                "name": "कैलाश धाकड़",
                "role": "अश्वगंधा उत्पादक, नीमच",
                "rating": 5,
                "comment": "Stimrich और SHET डालने से मेरी अश्वगंधा की जड़ें पेंसिल जैसी मोटी हुईं और मंडी में ₹38,000 क्विंटल बिकीं।"
            }
        ],
        "faqs": [
            {
                "question": "अश्वगंधा की कटाई का सही समय कैसे पहचानें?",
                "answer": "जब पौधे की पत्तियां पीली पड़ने लगें और फल लाल हो जाएं (150-170 दिन में), तब जड़ें निकालने का सही समय होता है।"
            }
        ],
        "videos": [
            {
                "id": "v_medicinal_1",
                "title": "अश्वगंधा की वैज्ञानिक खेती से 1 एकड़ में 2 लाख का शुद्ध मुनाफा",
                "youtube_id": "dQw4w9WgXcQ",
                "badge": "औषधीय गाइड"
            }
        ]
    }
];

  // Load order: 1) site-pages-config.json (Server Truth Network First) -> 2) localStorage fallback -> 3) defaultPages
  let allPages = [];
  try {
    const cacheTime = Date.now();
    const pathsToTry = [
      '/data/site-pages-config.json?v=' + cacheTime,
      '../data/site-pages-config.json?v=' + cacheTime,
      './data/site-pages-config.json?v=' + cacheTime
    ];
    for (const p of pathsToTry) {
      try {
        const res = await fetch(p, { cache: 'no-store' });
        if (res.ok) {
          const j = await res.json();
          if (j && Array.isArray(j.sitePages) && j.sitePages.length > 0) {
            allPages = j.sitePages;
            break;
          }
        }
      } catch (err) {}
    }
  } catch (e) {}

  if (allPages.length === 0) {
    try {
      const stored = localStorage.getItem('AAROGYAM_SITE_PAGES_CONFIG');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          allPages = parsed;
        }
      }
    } catch (e) {}
  }

  if (allPages.length === 0) {
    allPages = JSON.parse(JSON.stringify(defaultPages));
  } else {
    // Merge missing default pages & restore missing product lists from defaultPages
    defaultPages.forEach(dp => {
      const existing = allPages.find(p => p.id === dp.id || p.slug === dp.slug);
      if (!existing) {
        allPages.push(JSON.parse(JSON.stringify(dp)));
      } else {
        // If existing has empty products but defaultPages has products, hydrate them!
        if ((!existing.products || existing.products.length === 0) && dp.products && dp.products.length > 0) {
          existing.products = JSON.parse(JSON.stringify(dp.products));
        }
        if ((!existing.kpi_cards || existing.kpi_cards.length === 0) && dp.kpi_cards && dp.kpi_cards.length > 0) {
          existing.kpi_cards = JSON.parse(JSON.stringify(dp.kpi_cards));
        }
        if ((!existing.videos || existing.videos.length === 0) && dp.videos && dp.videos.length > 0) {
          existing.videos = JSON.parse(JSON.stringify(dp.videos));
        }
        if ((!existing.faqs || existing.faqs.length === 0) && dp.faqs && dp.faqs.length > 0) {
          existing.faqs = JSON.parse(JSON.stringify(dp.faqs));
        }
        if ((!existing.clinical_breakdown || !existing.clinical_breakdown.cards || existing.clinical_breakdown.cards.length === 0) && dp.clinical_breakdown && dp.clinical_breakdown.cards && dp.clinical_breakdown.cards.length > 0) {
          existing.clinical_breakdown = JSON.parse(JSON.stringify(dp.clinical_breakdown));
        }
        if (existing.id === 'page_cattle_care' && existing.kpi_cards && existing.kpi_cards[0] && !existing.kpi_cards[0].value && dp.kpi_cards) {
          existing.kpi_cards = JSON.parse(JSON.stringify(dp.kpi_cards));
        }
        // Ensure category and url match ground truth
        if (!existing.category && dp.category) existing.category = dp.category;
        if (!existing.url && dp.url) existing.url = dp.url;
      }
    });
  }

  try {
    localStorage.setItem('AAROGYAM_SITE_PAGES_CONFIG', JSON.stringify(allPages));
  } catch (e) {}

  // Load books for marketing card select dropdown (Zero-Egress 5-Min Rolling HTTP Cache)
  let availableBooks = [];
  try {
    const cacheTime = Math.floor(Date.now() / 300000);
    const res = await fetch('/data/books.json?v=' + cacheTime);
    if (res.ok) {
      const j = await res.json();
      availableBooks = j.books || [];
    }
  } catch (e) {}

  // Load AarogyamTube recordings for video selector
  let availableTubeRecordings = [];
  try {
    const cacheTime = Math.floor(Date.now() / 300000);
    const res = await fetch('/data/webinar-recordings.json?v=' + cacheTime);
    if (res.ok) {
      const j = await res.json();
      availableTubeRecordings = j.recordings || [];
    }
    // Also include any recordings saved locally in admin
    try {
      const localTube = JSON.parse(localStorage.getItem('AAROGYAM_TUBE_RECORDINGS') || localStorage.getItem('AAROGYAM_WEBINAR_RECORDINGS') || '[]');
      if (Array.isArray(localTube) && localTube.length > 0) {
        localTube.forEach(lt => {
          if (!availableTubeRecordings.some(x => x.id === lt.id)) {
            availableTubeRecordings.unshift(lt);
          }
        });
      }
    } catch(e2) {}
  } catch (e) {}

  // Merge custom books
  try {
    const customBooks = JSON.parse(localStorage.getItem('AAROGYAM_CUSTOM_BOOKS') || '[]');
    if (Array.isArray(customBooks)) {
      customBooks.forEach(cb => {
        const idx = availableBooks.findIndex(x => x.id === cb.id);
        if (idx >= 0) availableBooks[idx] = cb;
        else availableBooks.push(cb);
      });
    }
  } catch (e) {}

  // Achievers default list and active state
  const DEFAULT_ACHIEVERS_LIST = [
    {
      id: "ACH001",
      name: "Prafull Upadhyay",
      nameHindi: "प्रफुल्ल उपाध्याय",
      location: "Rewa, Madhya Pradesh",
      rank: "⭐ Rock Star Achiever (July 2026)",
      image: "/images/team/achiever-1.jpg",
      achievement: "डिजिटल कृषि ई-बुक्स व जैविक उत्पादों के प्रसार में रिकॉर्ड परिणाम देकर जुलाई 2026 रॉकस्टार क्लब हासिल किया।",
      quote: "Aarogyam India के डिजिटल टूल्स ने मुझे सीधे हजारों किसानों तक त्वरित व प्रामाणिक समाधान पहुँचाने की शक्ति दी।"
    },
    {
      id: "ACH002",
      name: "Shikha Upadhyay",
      nameHindi: "शिखा उपाध्याय",
      location: "Rewa, Madhya Pradesh",
      rank: "⭐ Rock Star Achiever (July 2026)",
      image: "/images/team/achiever-2.jpg",
      achievement: "महिला सशक्तिकरण व स्वास्थ्य-पोषण अभियान का सफल नेतृत्व कर जुलाई माह में रॉकस्टार अचीवर बनीं।",
      quote: "डिजिटल मंच के माध्यम से हर घर तक प्रामाणिक स्वास्थ्य और पोषण पहुँचाना ही हमारा मुख्य संकल्प है।"
    },
    {
      id: "ACH003",
      name: "Ratna Joshi",
      nameHindi: "रत्ना जोशी",
      location: "Madhya Pradesh",
      rank: "⭐ Rock Star Achiever (July 2026)",
      image: "/images/team/achiever-3.jpg",
      achievement: "आयुर्वेदिक वेलनेस व ई-लर्निंग कंसल्टेंसी में उत्कृष्ट योगदान देकर जुलाई रॉकस्टार मुकाम पाया।",
      quote: "Aarogyam India के साथ जुड़कर वास्तविक सम्मान, ज्ञान और डिजिटल आत्मनिर्भरता प्राप्त हुई।"
    },
    {
      id: "ACH004",
      name: "Amrendra Singh",
      nameHindi: "अमरेन्द्र सिंह",
      location: "Satna, Madhya Pradesh",
      rank: "⭐ Rock Star Achiever (July 2026)",
      image: "/images/team/achiever-4.jpg",
      achievement: "उन्नत फसल सुरक्षा व वैज्ञानिक स्प्रे साइंस अभियानों का सफल नेतृत्व कर रॉकस्टार क्लब हासिल किया।",
      quote: "किसानों को समय पर सही डिजिटल गाइड और 24×7 AI परामर्श से जोड़कर अद्भुत परिणाम मिले।"
    },
    {
      id: "ACH005",
      name: "Sadhna Holker",
      nameHindi: "साधना होल्कर",
      location: "Indore, Madhya Pradesh",
      rank: "⭐ Rock Star Achiever (July 2026)",
      image: "/images/team/achiever-5.jpg",
      achievement: "डायरेक्ट कंसल्टेंसी व वेलनेस उत्पादों के प्रसार में असाधारण योगदान देकर रॉकस्टार क्लब में स्थान बनाया।",
      quote: "डिजिटल सिस्टम ने हमारे काम को बहुत आसान, पारदर्शी और अत्यधिक प्रभावी बना दिया है।"
    },
    {
      id: "ACH006",
      name: "Pavan Pandey",
      nameHindi: "पवन पाण्डेय",
      location: "Madhya Pradesh",
      rank: "⚡ Fast Track Achiever",
      image: "/images/team/achiever-1.jpg",
      achievement: "फास्ट ट्रैक क्लब क्वालीफाई कर सैकड़ों किसानों को आधुनिक डिजिटल कृषि व स्प्रे शेड्यूल से जोड़ा।",
      quote: "कम समय में फास्ट ट्रैक मुकाम हासिल करना Aarogyam India के मजबूत इकोसिस्टम का नतीजा है।"
    },
    {
      id: "ACH007",
      name: "Hari Narayan Mahto",
      nameHindi: "हरी नारायण महतो",
      location: "Bihar / Jharkhand",
      rank: "⚡ Fast Track Achiever",
      image: "/images/team/achiever-4.jpg",
      achievement: "जैविक कृषि व मृदा संवर्धन मिशन में अभूतपूर्व प्रगति कर फास्ट ट्रैक अचीवर का गौरव हासिल किया।",
      quote: "किसानों की लागत घटाने और सही उत्पाद सीधे पहुंचाने में हमें व्यापक जनसमर्थन मिला।"
    }
  ];

  let currentAchievers = [];
  try {
    const savedAch = localStorage.getItem('AAROGYAM_ACHIEVERS_CONFIG');
    if (savedAch) {
      const parsed = JSON.parse(savedAch);
      if (Array.isArray(parsed) && parsed.length > 0) currentAchievers = parsed;
      else currentAchievers = JSON.parse(JSON.stringify(DEFAULT_ACHIEVERS_LIST));
    } else {
      currentAchievers = JSON.parse(JSON.stringify(DEFAULT_ACHIEVERS_LIST));
    }
  } catch (e) {
    currentAchievers = JSON.parse(JSON.stringify(DEFAULT_ACHIEVERS_LIST));
  }

  // Master Default Data for Health, Crop Protection, and Pashu Palan Cards
  const DEFAULT_HEALTH_DISEASES = [
    { id: 'DIS001', name: 'मधुमेह / डायबिटीज', badge: 'ब्लड शुगर नियंत्रण', color: '#3b82f6', icon: '🩸', image: '/images/banners/health-diabetes.jpg', symptoms: ['बार-बार पेशाब आना', 'थकान व कमजोरी', 'शुगर असंतुलन'], description: 'फास्टिंग व PP शुगर का प्राकृतिक संतुलन, अग्न्याशय पोषण और इंसुलिन संवेदनशीलता सुधार।', solution: 'जामुन-करेला अर्क, गिलोय व मेथी दाना का प्राकृतिक योग और वैज्ञानिक डाइट प्लान।' },
    { id: 'DIS002', name: 'जोड़ों का दर्द व गठिया', badge: 'जोड़ों का दर्द राहत', color: '#8b5cf6', icon: '🦴', image: '/images/banners/health-joint-care.jpg', symptoms: ['घुटनों व जोड़ों में दर्द', 'चलने में तकलीफ', 'सूजन व जकड़न'], description: 'कार्टिलेज पोषण, यूरिक एसिड नियंत्रण और जोड़ों के दर्द से प्राकृतिक आयुर्वेदिक समाधान।', solution: 'शल्लाकी, गुग्गुल, निर्गुंडी तैलम मालिश व यूरिक एसिड घटाने वाला प्राकृतिक अर्क।' },
    { id: 'DIS003', name: 'महिला स्वास्थ्य / PCOD', badge: 'हार्मोनल संतुलन', color: '#ec4899', icon: '🌸', image: '/images/banners/health-banner.jpeg', symptoms: ['अनियमित माहवारी', 'हार्मोनल असंतुलन', 'कमजोरी'], description: 'हार्मोनल संतुलन, गर्भाशय पोषण और पीसीओडी/पीसीओएस का सम्पूर्ण सुरक्षित हर्बल समाधान।', solution: 'अशोकारिष्ट, शतावरी, लोध्र व कांचनार गुग्गुलु का सुरक्षित आयुर्वेदिक सेवन।' },
    { id: 'DIS004', name: 'बाल झड़ना व डैंड्रफ', badge: 'हेयर फॉल कंट्रोल', color: '#6366f1', icon: '💇', image: '/images/banners/health-hair-care.jpg', symptoms: ['तेजी से बाल झड़ना', 'रूसी व डैंड्रफ', 'सिर में खुजली'], description: 'बालों की जड़ों को पोषण, नए बालों का विकास और डैंड्रफ मुक्त घने बालों के लिए विशेष थेरेपी।', solution: 'भृंगराज, आंवला, शिकाकाई हर्बल हेयर ऑयल व एंटी-डैंड्रफ स्कैल्प सीरम।' },
    { id: 'DIS005', name: 'त्वचा रोग व ग्लो', badge: 'ग्लोइंग स्किन', color: '#06b6d4', icon: '✨', image: '/images/banners/health-banner.jpeg', symptoms: ['कील-मुंहासे (पिंपल्स)', 'दाद व खुजली', 'झाइयां'], description: 'रक्त शुद्धि और प्राकृतिक जड़ी-बूटियों द्वारा पिंपल्स, झाइयों और त्वचा संक्रमण से राहत।', solution: 'नीम, मंजिष्ठा, खदिरारिष्ट रक्त शोधक और एलोवेरा-हल्दी जेल लेप।' },
    { id: 'DIS006', name: 'मोटापा व वजन नियंत्रण', badge: 'नेचुरल फैट बर्न', color: '#f59e0b', icon: '⚖️', image: '/images/banners/health-weight-loss.jpg', symptoms: ['पेट की जिद्दी चर्बी', 'सांस फूलना', 'धीमा मेटाबॉलिज्म'], description: 'प्राकृतिक मेटाबॉलिज्म बूस्ट और जिद्दी फैट घटाने की सम्पूर्ण वैज्ञानिक डाइट और हर्बल फार्मूला।', solution: 'मेदोहर गुग्गुलु, त्रिफला, दालचीनी-ग्रीन टी एक्सट्रैक्ट व 24 घंटे की डिटॉक्स डाइट।' },
    { id: 'DIS007', name: 'बच्चों का पोषण व दिमाग', badge: 'स्मार्ट किड्स', color: '#10b981', icon: '👶', image: '/images/banners/health-banner.jpeg', symptoms: ['कमजोर याददाश्त', 'भूख न लगना', 'धीमी शारीरिक लंबाई'], description: 'बच्चों की रोग प्रतिरोधक क्षमता, लंबाई और मानसिक एकाग्रता बढ़ाने का सम्पूर्ण प्राकृतिक न्यूट्रिशन।', solution: 'शंखपुष्पी, ब्राह्मी, अश्वगंधा सिरप और प्राकृतिक सुपरफूड्स व बादाम शेक डाइट।' },
    { id: 'DIS008', name: 'नेचुरल होम केयर', badge: 'टॉक्सिन फ्री', color: '#84cc16', icon: '🏡', image: '/images/banners/health-banner.jpeg', symptoms: ['केमिकल युक्त फिनाइल व डिटर्जेंट', 'बच्चों व बुजुर्गों को एलर्जी'], description: 'घर को हानिकारक रसायनों से मुक्त, स्वच्छ और रोगाणु-रहित रखने के इको-फ्रेंडली बायो-नेचुरल क्लीनर्स।', solution: 'बायो-एंजाइम फ्लोर क्लीनर, प्राकृतिक नीम-कपूर कीटनाशक स्प्रे।' }
  ];

  const DEFAULT_CROPS_LIST = [
    { id: 'CROP001', name: 'सोयाबीन (Soybean)', season: 'खरीफ फसल', image: '/images/crops/soyabeen.jpeg', badge: 'प्रमुख तिलहन', color: '#3b82f6', mainIssues: 'गर्डल बीटल, पीला मोज़ेक वायरस, तना मक्खी व सेमीलूपर', solution: 'बीज उपचार, सही समय पर कीटनाशक-फफूंदनाशक स्प्रे और पोटाश-बोरोन पोषण प्रबंधन।' },
    { id: 'CROP002', name: 'धान / चावल (Paddy)', season: 'खरीफ / रबी', image: '/images/crops/paddy.jpeg', badge: 'अन्नदाता फसल', color: '#8b5cf6', mainIssues: 'ब्लास्ट (झुलसा), तना छेदक, भूरा माहू (BPH), शीथ ब्लाइट', solution: 'ट्राइसाइक्लाजोल व नीम ऑयल स्प्रे, जिंक सल्फेट प्रयोग और जल स्तर प्रबंधन तालिका।' },
    { id: 'CROP003', name: 'गेहूं (Wheat)', season: 'रबी फसल', image: '/images/crops/wheat.jpeg', badge: 'मुख्य खाद्यान्न', color: '#6366f1', mainIssues: 'पीला व भूरा रतुआ (Rust), दीमक, करनाल बंट, दाने का छोटा रहना', solution: 'प्रोपिकोनाजोल स्प्रे, कल्ले बढ़ाते समय नैनो यूरिया व ह्यूमिक एसिड का वैज्ञानिक प्रयोग।' },
    { id: 'CROP004', name: 'कपास / नरमा (Cotton)', season: 'खरीफ व जायद', image: '/images/crops/cotton.jpeg', badge: 'सफेद सोना', color: '#0ea5e9', mainIssues: 'गुलाबी सुंडी (Pink Bollworm), सफेद मक्खी, पत्ती मरोड़ वायरस', solution: 'फेरोमोन ट्रैप, प्रोफेनोफॉस स्प्रे और बोरॉन-कैल्शियम से टिंडे झड़ने की रोकथाम।' },
    { id: 'CROP005', name: 'मक्का (Maize)', season: 'खरीफ / जायद', image: '/images/crops/maize.jpeg', badge: 'अनाज व चारा', color: '#06b6d4', mainIssues: 'फॉल आर्मीवर्म (सैनिक कीट), तना छेदक, भुट्टे में दाने न भरना', solution: 'एमामेक्टिन बेंजोएट या कोराजन का सटीक छिड़काव व दानेदार कीटनाशक का पोंगे में प्रयोग।' },
    { id: 'CROP006', name: 'सब्जियां, मिर्च व टमाटर', season: 'बारहमासी', image: '/images/crops/vegetables.jpeg', badge: 'नकदी फसल', color: '#10b981', mainIssues: 'मिर्च में चुर्रा-मुर्रा (Leaf Curl), फल छेदक, उकठा रोग व झुलसा', solution: 'ब्लू-येलो स्टिकी ट्रैप, एसिटामिप्रिड + नीम तेल स्प्रे व ट्राइकोडर्मा विरिडी।' }
  ];

  const DEFAULT_PASHU_LIST = [
    { id: 'PASHU001', name: 'गाय - दुग्ध वृद्धि व पोषण', category: 'गाय पालन (Cow Care)', icon: '🐄', badge: '1-2L दूध वृद्धि', image: '/images/banners/pashu-cow-care.jpg', mainIssues: 'दूध उत्पादन में कमी, समय पर गाभिन न होना, कैल्शियम व मिनरल की कमी', solution: 'आयुर्वेदिक मिनरल मिक्सचर (CFL), प्रोबायोटिक फीड सप्लीमेंट और संतुलित आहार तालिका।' },
    { id: 'PASHU002', name: 'भैंस - FAT% व SNF वृद्धि', category: 'भैंस पालन (Buffalo Care)', icon: '🐃', badge: 'FAT 8% तक', image: '/images/banners/pashu-palan-banner.jpg', mainIssues: 'दूध में फैट (FAT) कम आना, गर्मी में हांफना व सुस्ती, बांझपन', solution: 'बायपास फैट, रुमेन बफर और हर्बल पाचक चूर्ण द्वारा दूध में गाढ़ापन और उच्चतम फैट प्रतिशत।' },
    { id: 'PASHU003', name: 'बकरी पालन - वजन वृद्धि', category: 'बकरी पालन (Goat Farming)', icon: '🐐', badge: 'उच्च मुनाफा', image: '/images/banners/pashu-goat-care.jpg', mainIssues: 'बच्चों में दस्त व निमोनिया, वजन धीमी गति से बढ़ना, पेट के कीड़े', solution: 'नियमित डीवर्मिंग (कृमिनाशक), प्रोटीन युक्त दाना मिश्रण और ग्रोथ प्रमोटर सप्लीमेंट्स।' },
    { id: 'PASHU004', name: 'पशुओं में थनैला व पाचन रोग', category: 'रोग नियंत्रण व प्राथमिक उपचार', icon: '🩺', badge: '100% सुरक्षा', image: '/images/banners/pashu-palan-banner.jpg', mainIssues: 'थनैला (Mastitis), अयन में सूजन, छेछड़े आना, आफरा (गैस) व अपच', solution: 'पोटेशियम परमैंगनेट से अयन की सफाई, एंटी-मैस्टाइटिस हर्बल स्प्रे व हींग-अजवाइन पाचक काढ़ा।' }
  ];

  // Current editing state
  let editingPageId = null;
  let currentSlides = [];
  let currentSectionsOrder = [];
  let currentHiddenSections = [];
  let currentKpiCards = [];
  let currentVideos = [];
  let currentMarketingCards = [];
  let currentReviews = [];
  let currentFaqs = [];
  let currentHealthDiseases = [];
  let currentCrops = [];
  let currentPashuCards = [];
  let currentProducts = [];           // NEW: Product Manager
  let currentPageKpiSections = [];    // NEW: Page-specific KPI sections (health sub-pages)
  let currentDietImages = [];         // NEW: Multi-image gallery for Diet
  let currentExerciseImages = [];     // NEW: Multi-image gallery for Exercise
  let currentCbCards = [];            // Dynamic Clinical Breakdown Cards
  let currentNsLadder = [];           // NEW: 7-Level Netsurf Step Ladder Manager
  let pagesCurrentPage = 1;
  let pagesPageSize = 25;
  let activeCategoryFilter = 'all';

  const ALL_SECTION_DEFS = [
    { key: 'sec_ticker', name: '🚨 1. ब्रेकिंग न्यूज़ लाइव टिकर बार (News Ticker)', desc: 'चलती हुई हेडलाइन व लाइव पल्सिंग बैज' },
    { key: 'sec_hero_slider', name: '🖼️ 2. हीरो बैनर स्लाइडर / हिंडोला (Hero Slider)', desc: 'मल्टी-स्लाइड बैनर, टाइटल्स व CTA बटन्स' },
    { key: 'sec_kpi_badges', name: '✨ 3. मुख्य KPI व फीचर बैजेस ग्रिड (KPI Features)', desc: '120+ रंगीन पेज, इंस्टेंट एक्सेस आदि के कार्ड्स' },
    { key: 'sec_category_pills', name: '🏷️ 4. कैटेगरी फ़िल्टर पिल्स (Category Pills)', desc: 'कृषि, स्वास्थ्य, AI, बिज़नेस कैटेगरी बटन्स' },
    { key: 'sec_shelves_bestseller', name: '🔥 5. बेस्टसेलर्स शेल्फ ग्रिड (Best Sellers)', desc: 'सर्वाधिक बिकने वाली ई-बुक्स का किंडल शेल्फ' },
    { key: 'sec_interspersed_marketing', name: '📢 6. भारत भर के किसानों के लाइव सेलिंग कार्ड्स (Marketing Showcase)', desc: '1,400+ किसानों द्वारा खरीदी जा रही प्रमुख पुस्तकों के लाइव कार्ड्स' },
    { key: 'sec_shelves_new', name: '🆕 7. नई पुस्तकें व ट्रेंडिंग शेल्फ (New Arrivals)', desc: 'हाल ही में जोड़ी गई नई डिजिटल ई-बुक्स' },
    { key: 'sec_shelves_coming_soon', name: '⏳ 8. आगामी पुस्तकें शेल्फ (Coming Soon)', desc: 'प्री-लॉन्च पुस्तकें व Notify Me लीड्स' },
    { key: 'sec_combo_promo', name: '🎁 9. बेस्टसेलर 2-बुक कॉम्बो बॉक्स (Combo Box)', desc: '₹198 में 2-बुक कॉम्बो व बचत ऑफर' },
    { key: 'sec_videos', name: '🎥 10. यूट्यूब वीडियो गाइड व वॉकथ्रू (Video Guides)', desc: 'पुस्तकों के अंदर का डेमो व AI डॉक्टर डेमो' },
    { key: 'sec_reviews', name: '💬 11. संतुष्ट पाठकों व किसानों की समीक्षाएं (Reviews)', desc: 'अवतार फोटो, स्टार रेटिंग व अनुभव' },
    { key: 'sec_trust_guarantee', name: '🛡️ 12. सुरक्षा व गारंटी ग्रिड (Trust Badges)', desc: '256-Bit SSL, इंस्टेंट PDF व 24×7 सहायता' },
    { key: 'sec_faqs', name: '❓ 13. अक्सर पूछे जाने वाले सवाल (FAQs Accordion)', desc: 'प्रश्नोत्तरी व सहायता विवरण' },
    { key: 'sec_help_support', name: '💬 14. 24×7 WhatsApp AI डॉक्टर सहायता बॉक्स', desc: 'हेल्पलाइन लिंक व चैट सपोर्ट' }
  ];

  container.innerHTML = `
    <!-- Top Action Header -->
    <div class="admin-section" style="margin-bottom: 16px;">
      <div class="admin-section-header" style="flex-wrap: wrap; gap: 10px;">
        <div>
          <div class="admin-section-title" style="display: flex; align-items: center; gap: 8px;">
            <span>📑 Universal Site Pages Editor & Manager</span>
            <span style="font-size: 0.75rem; background: rgba(37,99,235,0.15); color: #3b82f6; padding: 2px 8px; border-radius: 12px; font-weight: 700;">Ultimate PRO V27</span>
          </div>
          <p style="font-size: 0.85rem; color: var(--admin-muted); margin: 4px 0 0 0;">
            ड्रैग-एंड-ड्रॉप सेक्शंस, हीरो बैनर स्लाइडर, लाइव टिकर, यूट्यूब वीडियो डेमो, और लाइव सेलिंग कार्ड्स के साथ पूरी वेबसाइट का कोई भी पेज बनाएं व कस्टमाइज़ करें।
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" id="btn-open-achievers-manager" class="admin-button" style="background: #f59e0b; color: #000; font-weight: 800; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(245,158,11,0.3);">
            <span>🏆</span> <span>शीर्ष अचीवर्स प्रबंधक</span>
          </button>
          <button type="button" id="btn-open-master-product-manager" class="admin-button" style="background: #10b981; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 14px rgba(16,185,129,0.35);">
            <span>🛍️</span> <span>मास्टर उत्पाद प्रबंधक</span>
          </button>
          <button id="btn-toggle-page-editor-form" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(22,163,74,0.3);">
            <span>✨</span> <span>+ नया साइट पेज बनाएं</span>
          </button>
          <button id="btn-export-pages-json" class="admin-button small-button" style="background: #0f766e; color: #fff; font-weight: 700;">
            📥 Export Config JSON
          </button>
          <button type="button" id="btn-sync-pages-github" class="admin-button small-button" style="background: #9333ea; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 6px;" title="GitHub पर सम्पूर्ण पेज कॉन्फ़िगरेशन पुश करें">
            <span>🚀</span> <span>Git Push Config</span>
          </button>
          <a href="/ebooks/ebook.html" target="_blank" class="admin-button small-button" style="background: #2563eb; color: #fff; text-decoration: none; font-weight: 700;">
            🏪 स्टोर देखें
          </a>
        </div>
      </div>
    </div>

    <!-- ACHIEVERS SHOWCASE MANAGER MODAL / CARD -->
    <div id="achievers-manager-card" class="admin-card" style="display: none; margin-bottom: 24px; background: var(--admin-surface-2, #0f172a); border: 2px solid #f59e0b; border-radius: 14px; padding: 22px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid var(--admin-border, #334155); padding-bottom: 12px; margin-bottom: 18px; flex-wrap: wrap; gap: 8px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 1.5rem;">🏆</span>
          <div>
            <h3 style="margin: 0; font-size: 1.15rem; font-weight: 800; color: #fbbf24;">
              शीर्ष अचीवर्स व सफलता की कहानियां प्रबंधक (Achievers Showcase Manager)
            </h3>
            <small style="color: var(--admin-muted); font-size: 0.75rem;">होम पेज व वेबसाइट के सभी शीर्ष अचीवर्स की फोटो, नाम, रैंक व प्रशंसापत्र यहाँ से बदलें</small>
          </div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button type="button" id="btn-add-new-achiever" class="admin-button small-button" style="background: #16a34a; color: #fff; font-weight: 800;">
            + नया अचीवर जोड़ें
          </button>
          <button type="button" id="btn-close-achievers-card" class="admin-button icon-button" style="color: var(--admin-muted); font-size: 1.2rem;">✕</button>
        </div>
      </div>

      <div id="achievers-list-container" style="display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px;">
        <!-- Dynamically rendered -->
      </div>

      <div style="display: flex; gap: 10px; justify-content: flex-end;">
        <button type="button" id="btn-save-achievers" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 900; padding: 10px 24px;">
          💾 अचीवर्स सूची सुरक्षित करें (Save Achievers)
        </button>
        <button type="button" id="btn-cancel-achievers" class="admin-button" style="background: transparent; border: 1px solid var(--admin-border); color: var(--admin-muted);">
          बंद करें
        </button>
      </div>
    </div>

    <!-- MASTER PRODUCT & CATEGORIES MANAGER FULL-SCREEN STUDIO MODAL -->
    <div id="master-product-manager-card" class="mpm-studio-container" style="display: none; position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: 100%; z-index: 99999; margin: 0; border: none; background: #070d19; overflow: hidden; padding: 0; flex-direction: column; box-sizing: border-box;">
      
      <!-- Top Fixed Header -->
      <header style="height: 60px; min-height: 60px; flex-shrink: 0; background: #0f172a; padding: 0 20px; border-bottom: 1.5px solid #1e293b; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 18px rgba(0,0,0,0.4); z-index: 50;">
        <div style="display: flex; align-items: center; gap: 12px; min-width: 0;">
          <span style="font-size: 1.8rem;">🛍️</span>
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <h3 style="margin: 0; font-size: 1.15rem; font-weight: 900; color: #34d399; line-height: 1.2;">
                मास्टर उत्पाद व कैटेगरी प्रबंधक Studio
              </h3>
              <span id="mpm-total-count-badge" style="font-size: 0.74rem; background: rgba(16,185,129,0.2); color: #6ee7b7; padding: 2px 10px; border-radius: 12px; font-weight: 800;">
                30 उत्पाद
              </span>
            </div>
            <small style="color: #94a3b8; font-size: 0.74rem;">कैटेगरी व सब-कैटेगरी, फोटो, MRP, छूट%, विवरण, घटक, खुराक व सावधानियां बदलें</small>
          </div>
        </div>

        <div style="display: flex; gap: 8px; align-items: center; flex-shrink: 0;">
          <button type="button" id="btn-mpm-add-category" onclick="window.addMpmCategory()" class="admin-button small-button" style="background: #8b5cf6; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 4px; padding: 6px 12px; border-radius: 8px;">
            <span>📁</span> <span>+ नई कैटेगरी</span>
          </button>
          <button type="button" id="btn-mpm-add-subcategory" onclick="window.addMpmSubcategory()" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 800; display: inline-flex; align-items: center; gap: 4px; padding: 6px 12px; border-radius: 8px;">
            <span>🏷️</span> <span>+ नई सब-कैटेगरी</span>
          </button>
          <button type="button" id="btn-mpm-add-product" onclick="window.addMpmProduct()" class="admin-button small-button" style="background: #10b981; color: #fff; font-weight: 900; display: inline-flex; align-items: center; gap: 4px; padding: 6px 14px; border-radius: 8px; box-shadow: 0 2px 8px rgba(16,185,129,0.4);">
            <span>✨</span> <span>+ नया उत्पाद जोड़ें</span>
          </button>
          <a href="/categories/netsurf-products.html" target="_blank" class="admin-button small-button" style="background: #2563eb; color: #fff; font-weight: 800; padding: 6px 14px; border-radius: 8px; text-decoration: none; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 2px 8px rgba(37,99,235,0.35); white-space: nowrap;">
            <span>👁️</span> <span>लाइव कैटलॉग देखें</span>
          </a>
          <button type="button" onclick="window.saveMasterProducts()" class="admin-button small-button" style="background: #16a34a; color: #fff; font-weight: 900; padding: 6px 16px; border-radius: 8px; box-shadow: 0 4px 14px rgba(22,163,74,0.45); white-space: nowrap;">
            <span>💾</span> <span>Save Live</span>
          </button>
          <button type="button" id="btn-close-master-product-card" onclick="window.closeMpmStudio()" class="admin-button icon-button" style="color: #cbd5e1; font-size: 1.3rem; background: rgba(255,255,255,0.08); border-radius: 8px; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; cursor: pointer; border: 1px solid rgba(255,255,255,0.1);" title="बंद करें">✕</button>
        </div>
      </header>

      <!-- Main Scrollable Canvas Area (Flex: 1; min-height: 0; overflow-y: auto) -->
      <div style="flex: 1; min-height: 0; overflow-y: auto; padding: 20px 24px 80px 24px; background: #070d19; scroll-behavior: smooth;">
        <div style="max-width: 1400px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px;">
          
          <!-- Search & Category Filters Toolbar -->
          <div style="background: #0d1527; border: 1.5px solid #1e293b; border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 4px 14px rgba(0,0,0,0.3);">
            <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center; justify-content: space-between;">
              <div style="flex: 1; min-width: 260px;">
                <input type="text" id="mpm-search-input" class="admin-input" placeholder="🔍 उत्पाद का नाम, घटक, विवरण या सब-कैटेगरी खोजें..." style="width: 100%; padding: 9px 14px; font-size: 0.88rem; background: #070d19; border: 1.5px solid #334155; border-radius: 8px; color: #fff;" />
              </div>
              <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                <select id="mpm-filter-category" class="admin-select" style="padding: 8px 12px; font-size: 0.84rem; min-width: 200px; background: #070d19; border: 1.5px solid #334155; border-radius: 8px; color: #fde047;">
                  <option value="all">🌟 सभी मुख्य कैटेगरी</option>
                </select>
                <select id="mpm-filter-subcategory" class="admin-select" style="padding: 8px 12px; font-size: 0.84rem; min-width: 200px; background: #070d19; border: 1.5px solid #334155; border-radius: 8px; color: #38bdf8;">
                  <option value="all">🏷️ सभी सब-कैटेगरी</option>
                </select>
              </div>
            </div>
            <!-- Category Quick Pills Bar -->
            <div id="mpm-category-pills" style="display: flex; gap: 6px; flex-wrap: wrap;"></div>
          </div>

          <!-- Catalog Cover & Last Page Settings Accordion -->
          <div id="mpm-catalog-settings-container" style="background: #0d1527; border: 1.5px solid #1e293b; border-radius: 12px; overflow: hidden;"></div>

          <!-- Products Accordion Container -->
          <div id="master-products-list-container" style="display: flex; flex-direction: column; gap: 14px;">
            <div style="text-align: center; padding: 40px; color: #94a3b8;">उत्पाद लोड हो रहे हैं...</div>
          </div>
        </div>
      </div>

      <!-- Docked Studio Bottom Footer Bar -->
      <footer style="height: 56px; min-height: 56px; flex-shrink: 0; background: #0b1220; border-top: 1.5px solid #1e293b; display: flex; align-items: center; justify-content: space-between; padding: 0 24px; z-index: 50; box-shadow: 0 -4px 16px rgba(0,0,0,0.5);">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 0.82rem; font-weight: 700; color: #34d399;">
            ⚡ Auto Git Push Active
          </span>
          <span style="font-size: 0.76rem; color: #94a3b8;">
            • बदलाव करने के बाद 'सुरक्षित करें व Git पर पुश करें' दबाएं
          </span>
        </div>
        <div style="display: flex; align-items: center; gap: 10px;">
          <button type="button" id="btn-export-master-products" onclick="window.exportMasterProductsJson()" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 800; padding: 8px 14px; font-size: 0.82rem; border-radius: 8px;">
            📥 Export JSON
          </button>
          <button type="button" id="btn-cancel-master-product-card" class="admin-button" style="background: transparent; border: 1.5px solid #334155; color: #cbd5e1; padding: 8px 16px; font-weight: 700; font-size: 0.82rem; border-radius: 8px; cursor: pointer;">
            बंद करें
          </button>
          <button type="button" id="btn-save-master-products" onclick="window.saveMasterProducts()" class="admin-button" style="background: #10b981; color: #fff; font-weight: 900; padding: 9px 24px; font-size: 0.88rem; border-radius: 8px; box-shadow: 0 4px 16px rgba(16,185,129,0.45); cursor: pointer; white-space: nowrap;">
            💾 सभी उत्पाद सुरक्षित करें व Git पर पुश करें
          </button>
        </div>
      </footer>
    </div>

    <!-- BACKDROP OVERLAY FOR SIDE DRAWER -->
    <div id="page-editor-drawer-backdrop" style="display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.7); backdrop-filter: blur(4px); z-index: 99998; transition: opacity 0.25s ease;"></div>

    <!-- ADVANCED UNIVERSAL PAGE EDITOR STUDIO (FULL-SCREEN WORKSPACE) -->
    <div id="page-editor-form-card" class="pe-studio-container" style="display: none; position: fixed; inset: 0; width: 100%; height: 100%; max-width: 100%; z-index: 99999; margin: 0; border-radius: 0; border: none; background: #070d19; box-shadow: none; overflow: hidden; padding: 0; flex-direction: column; box-sizing: border-box;">
      <!-- 1. Top Header Bar -->
      <header class="pe-studio-header" style="height: 56px; min-height: 56px; flex-shrink: 0; background: #0f172a; padding: 0 16px; border-bottom: 1.5px solid #1e293b; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 18px rgba(0,0,0,0.4); z-index: 50;">
        <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; overflow: hidden;">
          <!-- Mobile Sidebar Drawer Toggle Button -->
          <button type="button" id="btn-toggle-pe-mobile-nav" class="pe-mobile-nav-toggle admin-button" style="display: none; background: #1e293b; border: 1.5px solid #38bdf8; color: #38bdf8; padding: 6px 12px; font-size: 0.8rem; font-weight: 800; border-radius: 8px; cursor: pointer; white-space: nowrap; align-items: center; gap: 4px; flex-shrink: 0;">
            <span>📑</span> <span>सेक्शंस</span>
          </button>
          <span class="pe-desktop-only" style="font-size: 1.3rem; flex-shrink: 0;">📑</span>
          <div style="min-width: 0;">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; overflow: hidden;">
              <h3 id="page-editor-form-title" style="margin: 0; font-size: 1.05rem; font-weight: 800; color: #60a5fa; line-height: 1.2; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">
                Universal Page Editor Studio
              </h3>
              <span id="pe_studio_cat_pill" style="font-size: 0.7rem; background: rgba(59,130,246,0.2); color: #38bdf8; padding: 2px 8px; border-radius: 12px; font-weight: 700; flex-shrink: 0;">Studio Mode</span>
            </div>
            <small class="pe-desktop-only" style="color: var(--admin-muted); font-size: 0.72rem; display: block;">पेज के सभी सेक्शंस, 3D बैनर, WhatsApp उत्पाद व लाइव सेलिंग प्रबंधित करें</small>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
          <button type="button" id="btn-studio-save-top" onclick="window.savePageConfig()" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 900; padding: 7px 12px; font-size: 0.82rem; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 4px 14px rgba(22,163,74,0.35); cursor: pointer; border-radius: 8px; white-space: nowrap;">
            <span>💾</span> <span>Save Live</span>
          </button>
          <button type="button" id="btn-close-page-editor-form" class="admin-button icon-button" style="color: #cbd5e1; font-size: 1.3rem; background: rgba(255,255,255,0.08); border-radius: 8px; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; cursor: pointer; border: 1px solid rgba(255,255,255,0.1); flex-shrink: 0;" title="बंद करें">✕</button>
        </div>
      </header>

      <!-- 2. Mobile Horizontal Section Chips Bar (Visible on mobile screens <= 768px) -->
      <nav id="pe-mobile-chips-nav" class="pe-mobile-chips-bar" style="display: none; background: #090f1d; border-bottom: 1px solid #1e293b; padding: 8px 10px; overflow-x: auto; white-space: nowrap; gap: 6px; -webkit-overflow-scrolling: touch; z-index: 45;">
        <button type="button" class="pe-chip-link active" onclick="window.scrollToPeSection('pe-sec-basic', this)">⚙️ 1. मूल</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-ticker', this)">🚨 2. टिकर</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-audio', this)">🎙️ 3. ऑडियो</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-og', this)">🔗 4. OG</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-hero', this)">🖼️ 5. बैनर</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-section-products', this)">🛍️ 6. उत्पाद</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-kpis', this)">✨ 7. KPI</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-marketing', this)">📢 8. सेलिंग</button>
        <button type="button" class="pe-chip-link" id="pe-chip-netsurf" onclick="window.scrollToPeSection('pe-sec-netsurf-plan', this)">💼 10.3 नेटसर्फ प्लान</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-section-health-cards', this)">🩺 9. रोग</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-section-clinical-breakdown', this)">🔬 9.1 विश्लेषण व डाइट</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-section-crop-cards', this)">🌾 10. फसल</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-section-pashu-cards', this)">🐄 11. पशु</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-section-page-kpi', this)">📋 12. पेज KPI</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-videos', this)">🎥 13. वीडियो</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-reviews', this)">💬 14. समीक्षा</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-faqs', this)">❓ 15. FAQ</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-sections-reorder', this)">🔀 16. क्रम</button>
        <button type="button" class="pe-chip-link" onclick="window.scrollToPeSection('pe-sec-whatsapp-support', this)">💬 17. AI डॉक्टर</button>
      </nav>

      <!-- 3. Studio Middle Workspace Area (Flex: 1, min-height: 0, overflow: hidden) -->
      <div class="pe-studio-body" style="flex: 1; min-height: 0; display: flex; overflow: hidden; position: relative;">
        <!-- Left Studio Navigation Sidebar -->
        <div id="pe-studio-nav-sidebar" class="pe-studio-sidebar" style="width: 240px; min-width: 240px; background: #0b1120; border-right: 1.5px solid #1e293b; overflow-y: auto; padding: 14px 10px; display: flex; flex-direction: column; gap: 4px;">
          <div style="font-size: 0.72rem; font-weight: 800; color: #64748b; text-transform: uppercase; padding: 4px 8px; letter-spacing: 0.5px;">सेक्शन नेविगेशन</div>
          <button type="button" class="pe-nav-link active" onclick="window.scrollToPeSection('pe-sec-basic', this)">⚙️ 1. मूल पेज सेटिंग्स</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-ticker', this)">🚨 2. न्यूज़ टिकर बार</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-audio', this)">🎙️ 3. ऑडियो वाचन व वॉइस</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-og', this)">🔗 4. OG व सोशल शेयर</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-hero', this)">🖼️ 5. हीरो व 3D बैनर</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-section-products', this)">🛍️ 6. WhatsApp उत्पाद</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-kpis', this)">✨ 7. KPI व फीचर्स</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-marketing', this)">📢 8. लाइव सेलिंग कार्ड्स</button>
          <button type="button" class="pe-nav-link" id="pe-nav-netsurf" onclick="window.scrollToPeSection('pe-sec-netsurf-plan', this)">💼 10.3 नेटसर्फ प्लान व लैडर</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-section-health-cards', this)">🩺 9. स्वास्थ्य रोग कार्ड्स</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-section-clinical-breakdown', this)">🔬 9.1 वैज्ञानिक विश्लेषण व डाइट</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-section-crop-cards', this)">🌾 10. फसल सुरक्षा कार्ड्स</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-section-pashu-cards', this)">🐄 11. पशु पालन कार्ड्स</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-section-page-kpi', this)">📋 12. पेज KPI सेक्शन</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-videos', this)">🎥 13. यूट्यूब वीडियो डेमो</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-reviews', this)">💬 14. पाठक समीक्षाएं</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-faqs', this)">❓ 15. अक्सर पूछे सवाल</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-sections-reorder', this)">🔀 16. सेक्शंस क्रम व दृश्यता</button>
          <button type="button" class="pe-nav-link" onclick="window.scrollToPeSection('pe-sec-whatsapp-support', this)">💬 17. 24x7 AI डॉक्टर सपोर्ट</button>
        </div>

        <!-- Right Main Workspace Canvas -->
        <div id="pe-studio-main-canvas" class="pe-studio-canvas" style="flex: 1; min-width: 0; overflow-y: auto; padding: 20px 24px 30px 24px; background: #070d19; scroll-behavior: smooth;">
          <form id="site-page-customizer-form" novalidate onsubmit="event.preventDefault(); window.savePageConfig(); return false;">
          <!-- 1. Basic Page Settings -->
          <div id="pe-sec-basic" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem; margin-bottom: 12px; display: flex; align-items: center; gap: 6px;">
            <span>⚙️ 1. मूल पेज सेटिंग्स (Page Information & Route)</span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px;">
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">पेज का नाम (Page Name)*</label>
              <input type="text" id="pe_input_name" class="admin-input" placeholder="उदा. 📚 ई-बुक स्टोर (eBook Store)" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">पेज स्लग (Slug)*</label>
              <input type="text" id="pe_input_slug" class="admin-input" placeholder="उदा. ebook, agriculture, health" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">Live URL / Path*</label>
              <input type="text" id="pe_input_url" class="admin-input" placeholder="/ebooks/ebook.html" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">कैटेगरी (Category)</label>
              <select id="pe_select_category" class="admin-select" style="width: 100%; padding: 8px 12px;">
                <option value="eBooks">eBooks / डिजिटल स्टोर</option>
                <option value="Agriculture">Agriculture / कृषि</option>
                <option value="Health">Health / स्वास्थ्य</option>
                <option value="Healthcare Sub-page">Healthcare Sub-page (रोग विशेष पेज)</option>
                <option value="Livestock">Livestock / पशु पालन</option>
                <option value="Book Landing Page">Book Landing Page (पुस्तक लैंडिंग पेज)</option>
                <option value="Business">Business / व्यापार</option>
                <option value="Digital AI">Digital AI / तकनीक</option>
                <option value="Core">Core / मुख्य</option>
                <option value="User Area">User Area / यूजर एरिया</option>
                <option value="Utilities">Utilities / सुविधाएं</option>
              </select>
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">थीम प्राइमरी कलर</label>
              <input type="color" id="pe_input_theme_primary" value="#15803d" style="width: 100%; height: 38px; border-radius: 8px; border: 1px solid var(--admin-border); cursor: pointer; background: transparent;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">पेज स्टेटस (Status)</label>
              <select id="pe_select_status" class="admin-select" style="width: 100%; padding: 8px 12px;">
                <option value="active">🟢 Live (सक्रिय)</option>
                <option value="draft">🔴 Offline / Draft (ड्राफ्ट)</option>
              </select>
            </div>
          </div>

          <!-- Tracking Toggles -->
          <div style="display: flex; gap: 20px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--admin-border); flex-wrap: wrap;">
            <label style="display: flex; align-items: center; gap: 8px; font-size: 0.82rem; color: #94a3b8; cursor: pointer;">
              <input type="checkbox" id="pe_chk_fb" checked style="width: 16px; height: 16px; accent-color: #3b82f6;" />
              <span>🔵 Facebook Meta Pixel Active (1671873500553134)</span>
            </label>
            <label style="display: flex; align-items: center; gap: 8px; font-size: 0.82rem; color: #94a3b8; cursor: pointer;">
              <input type="checkbox" id="pe_chk_ga" checked style="width: 16px; height: 16px; accent-color: #eab308;" />
              <span>🟡 Google Analytics Tag Active (G-2BWPJVQWPK)</span>
            </label>
          </div>
        </div>

        <!-- 2. Breaking News Live Ticker -->
        <div id="pe-sec-ticker" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem; margin-bottom: 10px; display: flex; align-items: center; gap: 6px;">
            <span>🚨 2. ब्रेकिंग न्यूज़ लाइव टिकर बार (Live Marquee Ticker)</span>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">टिकर हेडलाइंस टेक्स्ट (Marquee Headline Text)</label>
            <input type="text" id="pe_input_ticker" class="admin-input" placeholder="उदा. 🌾 खरीफ फसल मास्टर गाइड 2026 पर 67% छूट! ✦ 📲 24×7 WhatsApp AI डॉक्टर सहायता मुफ़्त!" style="width: 100%; padding: 8px 12px;" />
          </div>
        </div>

        <!-- 2.1 Page Audio Voice Narration (Hindi Speech Script) -->
        <div id="pe-sec-audio" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #c084fc; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
              <span>🗣️ 2.1 पेज का ऑडियो परिचय व हिंदी वॉइस स्क्रिप्ट (Page Audio Voice Narration)</span>
            </div>
            <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
              <button type="button" id="btn-test-page-audio-speech" class="admin-button small-button" style="background: #7c3aed; color: #fff; font-weight: 800; font-size: 0.78rem; display: inline-flex; align-items: center; gap: 5px; transition: all 0.2s; position: relative;">
                🔊 <span id="pe-audio-btn-label">आवाज़ टेस्ट करें</span>
              </button>
              <button type="button" id="btn-stop-page-audio-speech" class="admin-button small-button" style="background: #ef4444; color: #fff; font-weight: 800; font-size: 0.78rem; display: none; align-items: center; gap: 5px;" title="ऑडियो बंद करें">
                ⏹ रोकें (Stop)
              </button>
            </div>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin-bottom: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">ऑडियो शीर्षक (Audio Headline)</label>
              <input type="text" id="pe_input_audio_title" class="admin-input" placeholder="उदा. आरोग्यम इंडिया मुख्य पृष्ठ ऑडियो परिचय" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">कस्टम MP3 ऑडियो URL (वैकल्पिक)</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="text" id="pe_input_audio_url" class="admin-input" placeholder="https://... / audio.mp3" style="flex:1; padding: 7px 10px; font-size:0.8rem;" />
                <label class="admin-button small-button" style="background:#8b5cf6; color:#fff; cursor:pointer; padding:6px 10px; font-size:0.75rem; white-space:nowrap; margin:0;">
                  📁 MP3 अपलोड
                  <input type="file" id="pe_file_audio" accept="audio/*" style="display:none;" onchange="window.handlePageAudioFileUpload(this)">
                </label>
              </div>
            </div>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">
              हिंदी वॉइस स्क्रिप्ट (Speech Script Text - यदि MP3 नहीं है तो यह ब्राउज़र की आवाज़ में बोला जाएगा)
            </label>
            <textarea id="pe_input_audio_script" class="admin-input" rows="3" placeholder="नमस्ते {name} जी! आरोग्यम इंडिया में आपका स्वागत है..." style="width: 100%; padding: 8px 12px; font-family: inherit; line-height: 1.5;"></textarea>
            <small style="color: var(--admin-muted); font-size: 0.74rem;">टिप: {name} लिखने पर यूजर का नाम अपने आप बोला जाएगा।</small>
          </div>
        </div>

        <!-- 2.2 Social Sharing, OpenGraph (OG) & WhatsApp Share Message -->
        <div id="pe-sec-og" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1.5px solid #0284c750;">
          <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem; margin-bottom: 12px; display: flex; align-items: center; gap: 6px;">
            <span>🔗 2.2 सोशल शेयरिंग, OpenGraph (OG) व WhatsApp शेयर संदेश (Social Share Engine Layer)</span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 12px;">
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">OG शेयर टाइटल (OG Title)</label>
              <input type="text" id="pe_input_og_title" class="admin-input" placeholder="उदा. Aarogyam India - खरीफ स्पेशल कृषि व स्वास्थ्य मंच" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">OG इमेज थंबनेल (WebP 10-15 KB)</label>
              <input type="text" id="pe_input_og_image" class="admin-input" placeholder="/images/banners/..." style="width: 100%; padding: 8px 12px;" />
              <div style="display:flex; gap:6px; margin-top:6px; align-items:center;">
                <input type="file" id="pe_file_og_image" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'og_image', 0, 'image')">
                <button type="button" onclick="document.getElementById('pe_file_og_image').click()" class="admin-button small-button" style="background:#0284c7; color:#fff; padding:4px 10px; font-size:0.75rem; font-weight:800;">
                  📁 थंबनेल अपलोड (WebP)
                </button>
              </div>
              <div id="pe_og_image_preview" style="margin-top:6px; display:none;">
                <img id="pe_og_image_preview_img" src="" alt="OG Preview" style="height:48px; border-radius:6px; object-fit:cover; border:1px solid #0284c7;" />
              </div>
            </div>
          </div>
          <div style="margin-bottom: 12px;">
            <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">OG संक्षिप्त विवरण (OG Description - WhatsApp/FB प्रीव्यू)</label>
            <textarea id="pe_input_og_description" rows="2" class="admin-input" placeholder="उदा. 100% प्रमाणित डिजिटल ई-बुक्स, फसल सुरक्षा गाइड व 24x7 WhatsApp AI डॉक्टर परामर्श।" style="width: 100%; padding: 8px 12px; font-size: 0.82rem;"></textarea>
          </div>
          <div>
            <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">WhatsApp व शेयर इंजन के साथ जाने वाला संदेश (Custom Share Message)</label>
            <textarea id="pe_input_share_message" rows="3" class="admin-input" placeholder="उदा. 🌾 *{title}*\n{description}\n👉 तुरंत पढ़ें व ऑर्डर करें:\n{url}" style="width: 100%; padding: 8px 12px; font-size: 0.82rem;"></textarea>
            <small style="color: var(--admin-muted); font-size: 0.72rem;">नोट: {title}, {description}, {url} अपने आप संबंधित पेज व रेफरल कोड से बदल जाएंगे।</small>
          </div>
        </div>

        <!-- 3. Multi-Slide Hero Banner Slider Customizer & 3D Floating Banner -->
        <div id="pe-sec-hero" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <!-- 3.0 Floating 3D Banner & Live Animation Layer -->
          <div style="background: #0f172a; border-radius: 10px; padding: 14px; margin-bottom: 16px; border: 1.5px solid #3b82f640;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
              <div style="font-weight: 800; color: #60a5fa; font-size: 0.92rem; display: flex; align-items: center; gap: 6px;">
                <span>🔮 3.0 तैरता हुआ 3D बैनर व एनिमेशन (Floating 3D Banner Layer)</span>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <label style="display: flex; align-items: center; gap: 6px; font-size: 0.8rem; color: #38bdf8; cursor: pointer; font-weight: 700;">
                  <input type="checkbox" id="pe_chk_floating_banner" onchange="window.updateFloatingBannerToggleUI(this.checked)" style="width: 16px; height: 16px; accent-color: #3b82f6;" />
                  <span>3D फ्लोटिंग बैनर सक्रिय रखें</span>
                </label>
                <span id="pe_status_floating_banner" style="font-size:0.72rem; font-weight:800; padding:2px 8px; border-radius:12px; background:#ef4444; color:#fff; transition:all 0.2s ease;">🔴 बंद (OFF)</span>
              </div>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-bottom: 8px;">
              <div>
                <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">बैनर इमेज URL (WebP)</label>
                <input type="text" id="pe_input_floating_banner_img" class="admin-input" placeholder="/images/banners/..." style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
                <div style="display:flex; gap:6px; margin-top:4px;">
                  <input type="file" id="pe_file_floating_banner" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'floating_banner', 0, 'image')">
                  <button type="button" onclick="document.getElementById('pe_file_floating_banner').click()" class="admin-button small-button" style="background:#2563eb; color:#fff; padding:3px 8px; font-size:0.72rem; font-weight:800;">
                    📁 3D इमेज अपलोड (WebP)
                  </button>
                </div>
                <div id="pe_floating_banner_preview" style="margin-top:6px; display:none;">
                  <img id="pe_floating_banner_preview_img" src="" alt="3D Preview" class="pe-3d-float-preview" style="height:55px; border-radius:6px; object-fit:cover; border:1px solid #3b82f6; box-shadow:0 8px 16px rgba(0,0,0,0.5);" />
                </div>
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">बैनर हेडलाइन / बैज (Badge Title)</label>
                <input type="text" id="pe_input_floating_banner_title" class="admin-input" placeholder="उदा. 🌟 विशेष संस्करण 2026" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">क्लिक लिंक (Action Link)</label>
                <input type="text" id="pe_input_floating_banner_link" class="admin-input" placeholder="/ebooks/kharif-master-guide-2026.html" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">3D एनिमेशन प्रभाव (Animation)</label>
                <select id="pe_select_floating_banner_anim" class="admin-select" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;">
                  <option value="ublFloatBook3D">🌟 3D Smooth Float & Bob (ublFloatBook3D)</option>
                  <option value="gentle_pulse">💫 Gentle Pulse (हल्की चमक)</option>
                  <option value="none">स्थिर (Static)</option>
                </select>
              </div>
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>🖼️ 3.1 हीरो बैनर स्लाइडर (Hero Banner Slider / Carousel)</span>
              </div>
              <small style="color: var(--admin-muted); font-size: 0.75rem;">पेज पर सबसे ऊपर दिखने वाले एनिमेटेड बैनर स्लाइड्स</small>
            </div>
            <button type="button" id="btn_add_hero_slide" class="admin-button small-button" style="background: #3b82f6; color: #fff; font-weight: 800;">
              + नया स्लाइड बैनर जोड़ें
            </button>
          </div>

          <div id="pe_hero_slides_container" style="display: flex; flex-direction: column; gap: 12px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 3.1 Health Disease Cards Manager (8 Cards) -->
        <div id="pe-section-health-cards" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1.5px solid #dc262640;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #f87171; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>🩺 3.1 स्वास्थ्य रोग व वेलनेस कार्ड्स (Health Disease Cards)</span>
              </div>
              <small style="color: var(--admin-muted); font-size: 0.75rem;">होम पेज व स्वास्थ्य हब पर दिखने वाले 8 मास्टर स्वास्थ्य कार्ड्स (WebP 10-15 KB इमेज, लक्षण व उपाय)</small>
            </div>
            <button type="button" id="btn_add_health_card" class="admin-button small-button" style="background: #dc2626; color: #fff; font-weight: 800;">
              + नया स्वास्थ्य कार्ड जोड़ें
            </button>
          </div>
          <div id="pe_health_cards_container" style="display: flex; flex-direction: column; gap: 12px;">
            <!-- Rendered dynamically -->
          </div>
        </div>
        <!-- 9.1 Deep Scientific Breakdown, Symptoms & 24-Hr Diet/Exercise Chart -->
        <div id="pe-section-clinical-breakdown" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1.5px solid #2563eb60;">
          <div style="font-weight: 800; color: #60a5fa; font-size: 0.95rem; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
            <span>🔬 9.1 वैज्ञानिक विश्लेषण (कारण, लक्षण, खतरे) व 24-घंटे का डाइट/व्यायाम चार्ट</span>
            <span style="font-size: 0.72rem; background: rgba(37,99,235,0.2); color: #93c5fd; padding: 2px 8px; border-radius: 10px;">रोग विशेष व स्वास्थ्य सब-पेज</span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 14px;">
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">सेक्शन बैज (Badge Text)</label>
              <input type="text" id="pe_input_cb_badge" class="admin-input" placeholder="🔬 वैज्ञानिक विश्लेषण" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">मुख्य विश्लेषण शीर्षक (Main Title)</label>
              <input type="text" id="pe_input_cb_title" class="admin-input" placeholder="डायबिटीज: कारण, लक्षण व गंभीर खतरे" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">उप-शीर्षक (Subtitle)</label>
              <input type="text" id="pe_input_cb_subtitle" class="admin-input" placeholder="लक्षण पहचानें, सही आयुर्वेदिक निदान व वैज्ञानिक उपचार अपनाएं" style="width: 100%; padding: 8px 12px;" />
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <span style="font-size: 0.85rem; font-weight: 800; color: #93c5fd;">📑 रोग / समस्या विश्लेषण कार्ड्स (Problem & Clinical Cards)</span>
            <button type="button" id="btn_add_cb_card" class="admin-button small-button" style="background: #2563eb; color: #fff; font-weight: 800;">
              + नया विश्लेषण कार्ड जोड़ें
            </button>
          </div>
          <div id="pe_cb_cards_container" style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 14px;">
            <!-- Rendered dynamically -->
          </div>

          <!-- 2 Cards: 24-Hr Diet Protocol & Exercise/Lifestyle Guidance -->
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px;">
            <div style="background: #064e3b30; padding: 12px; border-radius: 8px; border: 1.5px solid #05966950;">
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: #34d399;">🥗 24-घंटे का डाइट चार्ट (Diet Protocol Title)</label>
              <input type="text" id="pe_input_diet_title" class="admin-input" placeholder="शुगर बैलेंसिंग डाइट प्रोटोकॉल" style="width: 100%; padding: 6px 10px; margin-bottom: 8px;" />
              <label class="admin-label" style="font-size: 0.76rem; color: var(--admin-muted);">डाइट शेड्यूल (1 मील/समय प्रति लाइन)</label>
              <textarea id="pe_input_diet_items" class="admin-textarea" rows="4" placeholder="सुबह 6:30 AM: 1 चम्मच मेथी दाना भीगा पानी...&#10;नाश्ता 8:30 AM: बेसन चीला / स्प्राउट्स...&#10;दोपहर भोजन 1:00 PM: 1 बड़ी प्लेट सलाद + जौ-चना रोटी...&#10;शाम 5:00 PM: मखाने + दालचीनी चाय...&#10;रात भोजन 7:30 PM: मूंग दाल सूप..." style="width: 100%; font-size: 0.8rem; padding: 6px 10px; margin-bottom: 8px;"></textarea>
              
              <!-- Diet Multi-Images -->
              <div style="border-top: 1px dashed #05966950; padding-top: 8px; margin-top: 6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                  <span style="font-size:0.75rem; font-weight:800; color:#34d399;">🖼️ डाइट फोटो गैलरी (Multiple Images)</span>
                  <button type="button" onclick="window.addDietImage()" class="admin-button small-button" style="background:#059669; color:#fff; font-size:0.72rem; padding:3px 8px; font-weight:800;">+ नई फोटो जोड़ें</button>
                </div>
                <div id="pe_diet_images_container" style="display:flex; flex-direction:column; gap:6px;"></div>
              </div>
            </div>

            <div style="background: #1e1b4b30; padding: 12px; border-radius: 8px; border: 1.5px solid #6366f150;">
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: #a5b4fc;">🧘 प्राणायाम, व्यायाम व उपचार (Exercise & Therapy Title)</label>
              <input type="text" id="pe_input_exercise_title" class="admin-input" placeholder="इंसुलिन सक्रियता व मोबिलिटी" style="width: 100%; padding: 6px 10px; margin-bottom: 8px;" />
              <label class="admin-label" style="font-size: 0.76rem; color: var(--admin-muted);">व्यायाम व नियम (1 अभ्यास प्रति लाइन)</label>
              <textarea id="pe_input_exercise_items" class="admin-textarea" rows="4" placeholder="1. मंडूकासन (Frog Pose): पैंक्रियाज पर दबाव देकर इंसुलिन स्राव बढ़ाता है।&#10;2. पवनमुक्तासन: पेट की गैस व पाचन दुरुस्त करता है।&#10;3. कपालभाति प्राणायाम: 15 मिनट रोजाना।&#10;4. भोजनोपरांत शतपावली: भोजन के बाद 20 मिनट टहलें।" style="width: 100%; font-size: 0.8rem; padding: 6px 10px; margin-bottom: 8px;"></textarea>

              <!-- Exercise Multi-Images -->
              <div style="border-top: 1px dashed #6366f150; padding-top: 8px; margin-top: 6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                  <span style="font-size:0.75rem; font-weight:800; color:#a5b4fc;">🖼️ व्यायाम व योगासन फोटो (Multiple Images)</span>
                  <button type="button" onclick="window.addExerciseImage()" class="admin-button small-button" style="background:#4f46e5; color:#fff; font-size:0.72rem; padding:3px 8px; font-weight:800;">+ नई फोटो जोड़ें</button>
                </div>
                <div id="pe_exercise_images_container" style="display:flex; flex-direction:column; gap:6px;"></div>
              </div>
            </div>
          </div>
        </div>


        <!-- 3.2 Major Crops Protection Cards Manager (8 Cards) -->
        <div id="pe-section-crop-cards" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1.5px solid #16a34a40;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #4ade80; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>🌾 3.2 प्रमुख फसल सुरक्षा कार्ड्स (Major Crops Protection Cards)</span>
              </div>
              <small style="color: var(--admin-muted); font-size: 0.75rem;">होम पेज व कृषि हब पर दिखने वाले 8 प्रमुख फसल कार्ड्स (WebP 10-15 KB इमेज, रोग, कीटनाशक व स्प्रे उपाय)</small>
            </div>
            <button type="button" id="btn_add_crop_card" class="admin-button small-button" style="background: #16a34a; color: #fff; font-weight: 800;">
              + नया फसल कार्ड जोड़ें
            </button>
          </div>
          <div id="pe_crop_cards_container" style="display: flex; flex-direction: column; gap: 12px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 3.3 Pashu Palan & Livestock Cards Manager (6 Cards) -->
        <div id="pe-section-pashu-cards" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1.5px solid #0284c740;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>🐄 3.3 पशु पालन व दुग्ध संवर्धन कार्ड्स (Livestock Care Cards)</span>
              </div>
              <small style="color: var(--admin-muted); font-size: 0.75rem;">होम पेज व पशु पालन हब पर दिखने वाले 6 पशु पोषण कार्ड्स (WebP 10-15 KB इमेज, थनैला, FAT% वृद्धि)</small>
            </div>
            <button type="button" id="btn_add_pashu_card" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 800;">
              + नया पशु कार्ड जोड़ें
            </button>
          </div>
          <div id="pe_pashu_cards_container" style="display: flex; flex-direction: column; gap: 12px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 4. Drag & Drop Section Reordering -->
        <div id="pe-sec-sections-reorder" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>🔀 4. पेज सेक्शंस का क्रम व दृश्यता (Drag & Drop Section Reordering)</span>
              </div>
              <small style="color: var(--admin-muted); font-size: 0.75rem;">↑ ↓ बटनों से सेक्शंस का क्रम बदलें या चेकबॉक्स से ऑन/ऑफ करें</small>
            </div>
            <button type="button" id="btn_reset_page_sections_order" class="admin-button small-button" style="background: transparent; border: 1px solid var(--admin-border); color: var(--admin-muted);">
              🔄 डिफ़ॉल्ट क्रम रीसेट करें
            </button>
          </div>

          <div id="pe_sections_reordering_list" style="display: flex; flex-direction: column; gap: 8px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 5. KPI & Feature Badges Manager -->
        <div id="pe-sec-kpis" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem;">
              <span>✨ 5. मुख्य KPI व फीचर बैजेस (Feature Highlights)</span>
            </div>
            <button type="button" id="btn_add_kpi_card" class="admin-button small-button" style="background: #16a34a; color: #fff; font-weight: 800;">
              + नया फीचर कार्ड जोड़ें
            </button>
          </div>
          <div id="pe_kpi_cards_container" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 10.3 Netsurf Career Plan Manager (Dedicated for Netsurf Direct Selling) -->
        <div id="pe-sec-netsurf-plan" style="display:none; background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1.5px solid #05966960;">
          <div style="font-weight: 800; color: #34d399; font-size: 0.95rem; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
            <span>💼 10.3 नेटसर्फ करियर व डायरेक्ट सेलिंग प्लान (Netsurf Career Matrix)</span>
            <span style="font-size: 0.72rem; background: rgba(5,150,105,0.2); color: #6ee7b7; padding: 2px 8px; border-radius: 10px;">Netsurf Dedicated Layer</span>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">विरासत व अनुभव (Legacy)</label>
              <input type="text" id="pe_input_ns_legacy" class="admin-input" placeholder="26 वर्षों का अटूट विश्वास (स्थापना वर्ष 2000)" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">करियर स्लोगन (Slogan)</label>
              <input type="text" id="pe_input_ns_slogan" class="admin-input" placeholder="डायरेक्ट सेलिंग क्रांति व ₹8,19,250 का क्लोजिंग प्लान" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">ज़ीरो इग्रेस नियम (Zero Egress)</label>
              <input type="text" id="pe_input_ns_zero_egress" class="admin-input" placeholder="कभी बिज़नेस लैप्स नहीं, आजीवन कैरी-फॉरवर्ड, शून्य अनिवार्य निवेश" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">रिटेल मार्जिन प्रतिशत (Retail Margin)</label>
              <input type="text" id="pe_input_ns_retail_margin" class="admin-input" placeholder="5% से 15% (सोमवार पे-आउट)" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">रिटेल पे-आउट शेड्यूल (Retail Payout)</label>
              <input type="text" id="pe_input_ns_retail_payout" class="admin-input" placeholder="साप्ताहिक भुगतान (Weekly on Monday)" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">ग्राहक छूट (Customer Discount)</label>
              <input type="text" id="pe_input_ns_customer_discount" class="admin-input" placeholder="25% तक अधिकतम रिटेल छूट" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">ऑटोशिप ऑफर (Autoship Offer)</label>
              <input type="text" id="pe_input_ns_autoship_offer" class="admin-input" placeholder="5 लगातार ऑर्डर्स पर 1 ऑर्डर मुफ्त" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">टीम टर्नओवर बोनस (Team Turnover)</label>
              <input type="text" id="pe_input_ns_team_turnover" class="admin-input" placeholder="3%, 4%, 5% (₹25,000 मैचिंग से शुरू)" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">जनरेशन स्लैब (Generation Slabs)</label>
              <input type="text" id="pe_input_ns_generation_slabs" class="admin-input" placeholder="3% से 8% (10K=3%, 20K=4%, 40K=5%, 80K=6%, 1.6L=7%, 3.2L=8%)" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">क्लोजिंग चक्र (Closing Cycle)</label>
              <input type="text" id="pe_input_ns_closing_cycle" class="admin-input" placeholder="15-15 दिन चक्र (1 से 15, 16 से माह का अंत)" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">अधिकतम क्लोजिंग कैप (Max Capping)</label>
              <input type="text" id="pe_input_ns_max_capping" class="admin-input" placeholder="₹8,19,250 (प्रत्येक 15 दिन में अधिकतम पे-आउट)" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">करियर स्टेप्स (Career Steps)</label>
              <input type="text" id="pe_input_ns_career_steps" class="admin-input" placeholder="1. डायरेक्ट सेलर, 2. BC, 3. SBC, 4. फास्ट ट्रैक, 5. सक्षम, 6. अस्मिता" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px;">
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">मेडिक्लेम सुरक्षा (Mediclaim)</label>
              <input type="text" id="pe_input_ns_mediclaim" class="admin-input" placeholder="₹3,00,000 तक पारिवारिक स्वास्थ्य सुरक्षा" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">दुर्घटना बीमा (Accidental Insurance)</label>
              <input type="text" id="pe_input_ns_accidental" class="admin-input" placeholder="₹2,00,000 से ₹25,00,000 सुरक्षा कवर" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">प्राकृतिक मृत्यु सहायता (Natural Death Support)</label>
              <input type="text" id="pe_input_ns_natural_death" class="admin-input" placeholder="परिवार सुरक्षा व नॉमिनी बिज़नेस ट्रांसफर" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.75rem; font-weight: 700; color: var(--admin-text);">टूर व रिवार्ड्स (Tour Rewards)</label>
              <input type="text" id="pe_input_ns_tour_rewards" class="admin-input" placeholder="साल में 2 बार घरेलू व अंतरराष्ट्रीय यात्राएं" style="width: 100%; padding: 6px 10px; font-size: 0.8rem;" />
            </div>
          </div>

          <!-- Netsurf Step Ladder Manager (स्टेप लैडर: ज़ीरो से ₹8,19,250 हीरो बनने का सफर) -->
          <div style="margin-top: 18px; border-top: 1.5px dashed #05966960; padding-top: 16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
              <div>
                <div style="font-weight: 800; color: #fde047; font-size: 0.92rem; display: flex; align-items: center; gap: 6px;">
                  <span>🪜 स्टेप लैडर मैनेजर (7-चरण करियर सीढ़ी: ज़ीरो से ₹8,19,250)</span>
                </div>
                <small style="color: var(--admin-muted); font-size: 0.75rem;">प्रत्येक चरण का नाम, योग्यता (Criteria), लाभ (Perks), और बैज यहाँ से लाइव बदलें</small>
              </div>
              <button type="button" onclick="window.addNsLadderStep()" class="admin-button small-button" style="background: #10b981; color: #fff; font-weight: 800;">
                + नया चरण जोड़ें
              </button>
            </div>

            <!-- Ladder Header Settings -->
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-bottom: 12px; background: #0b1329; padding: 10px; border-radius: 8px; border: 1px solid #1e293b;">
              <div>
                <label class="admin-label" style="font-size: 0.75rem; color: #34d399;">लैडर मुख्य हेडिंग (Heading)</label>
                <input type="text" id="pe_input_ns_ladder_title" class="admin-input" placeholder="स्टेप लैडर: ज़ीरो से ₹8,19,250 हीरो बनने का सफर" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;" />
              </div>
              <div>
                <label class="admin-label" style="font-size: 0.75rem; color: #34d399;">लैडर बैज (Badge)</label>
                <input type="text" id="pe_input_ns_ladder_badge" class="admin-input" placeholder="🪜 सफलता की सीढ़ी" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;" />
              </div>
              <div style="grid-column: 1 / -1;">
                <label class="admin-label" style="font-size: 0.75rem; color: #34d399;">लैडर उप-शीर्षक (Subtitle)</label>
                <input type="text" id="pe_input_ns_ladder_subtitle" class="admin-input" placeholder="आरोग्यम के डिजिटल रोडमैप पर हर डिस्ट्रीब्यूटर चरणबद्ध तरीके से आगे बढ़ता है..." style="width: 100%; padding: 5px 8px; font-size: 0.78rem;" />
              </div>
            </div>

            <!-- Steps Container -->
            <div id="pe_ns_ladder_container" style="display: flex; flex-direction: column; gap: 10px;">
              <!-- Rendered dynamically -->
            </div>
          </div>
        </div>

        <!-- 6. Interspersed Book Sell Marketing Cards Manager -->
        <div id="pe-sec-marketing" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>📢 6. भारत भर के किसानों के लाइव सेलिंग कार्ड्स (Interspersed Sales Cards)</span>
              </div>
              <small style="color: var(--admin-muted); font-size: 0.75rem;">स्टोर शेल्फ्स के बीच-बीच में दिखने वाले हाई-कन्वर्टिंग 1-क्लिक बुक सेलिंग कार्ड्स</small>
            </div>
            <button type="button" id="btn_add_marketing_card" class="admin-button small-button" style="background: #eab308; color: #000; font-weight: 900;">
              + नया सेलिंग कार्ड जोड़ें
            </button>
          </div>
          <div id="pe_marketing_cards_container" style="display: flex; flex-direction: column; gap: 10px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 7. YouTube Video Guides Showcase -->
        <div id="pe-sec-videos" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem;">
              <span>🎥 7. यूट्यूब वीडियो गाइड व डेमो (Video Showcase)</span>
            </div>
            <button type="button" id="btn_add_page_video" class="admin-button small-button" style="background: #ef4444; color: #fff; font-weight: 800;">
              + नया यूट्यूब वीडियो जोड़ें
            </button>
          </div>
          <div id="pe_videos_container" style="display: flex; flex-direction: column; gap: 10px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 8. Testimonials & Farmer Reviews -->
        <div id="pe-sec-reviews" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem;">
              <span>💬 8. पाठकों व किसानों की समीक्षाएं (Customer Reviews)</span>
            </div>
            <button type="button" id="btn_add_page_review" class="admin-button small-button" style="background: #8b5cf6; color: #fff; font-weight: 800;">
              + नई समीक्षा जोड़ें
            </button>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 12px;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #a78bfa;">शीर्षक / मुख्य हेडिंग (Reviews Heading)</label>
              <input type="text" id="pe_input_reviews_heading" class="admin-input" placeholder="जैसे: संतुष्ट किसान व पशुपालक क्या कहते हैं?" style="width: 100%; font-size: 0.85rem; padding: 6px 10px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #a78bfa;">बैज / उप-शीर्षक (Reviews Badge)</label>
              <input type="text" id="pe_input_reviews_badge" class="admin-input" placeholder="जैसे: ⭐ 100% प्रामाणिक किसान समीक्षाएं" style="width: 100%; font-size: 0.85rem; padding: 6px 10px;" />
            </div>
          </div>
          <div id="pe_reviews_container" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 10px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 9. FAQs Accordion Manager -->
        <div id="pe-sec-faqs" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--admin-border);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem;">
              <span>❓ 9. अक्सर पूछे जाने वाले सवाल (FAQs Accordion)</span>
            </div>
            <button type="button" id="btn_add_page_faq" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 800;">
              + नया प्रश्न जोड़ें
            </button>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 12px;">
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #38bdf8;">शीर्षक / मुख्य हेडिंग (FAQs Heading)</label>
              <input type="text" id="pe_input_faqs_heading" class="admin-input" placeholder="जैसे: अक्सर पूछे जाने वाले सवाल (FAQs)" style="width: 100%; font-size: 0.85rem; padding: 6px 10px;" />
            </div>
            <div>
              <label class="admin-label" style="font-size: 0.78rem; font-weight: 700; color: #38bdf8;">बैज / उप-शीर्षक (FAQs Badge)</label>
              <input type="text" id="pe_input_faqs_badge" class="admin-input" placeholder="जैसे: ❓ आपके सभी सवालों के सटीक जवाब" style="width: 100%; font-size: 0.85rem; padding: 6px 10px;" />
            </div>
          </div>
          <div id="pe_faqs_container" style="display: flex; flex-direction: column; gap: 10px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 10.1 Page-Specific KPI Sections (for Health Sub-pages: Symptoms / Yoga / Remedy) -->
        <div id="pe-section-page-kpi" style="display:none; background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1.5px solid #0284c750;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #38bdf8; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>✨ 10.1 पेज-विशिष्ट KPI सेक्शंस (लक्षण • योगासन • उपाय) — Page KPI Sections</span>
              </div>
              <small style="color: var(--admin-muted); font-size: 0.75rem;">इस पेज के लिए: बैनर इमेज, KPI शीर्षक, लक्षण/योगा की सूची और ऑडियो KPI टेक्स्ट यहाँ से जोड़ें</small>
            </div>
            <button type="button" id="btn_add_page_kpi_section" class="admin-button small-button" style="background: #0284c7; color: #fff; font-weight: 800;">
              + नया KPI सेक्शन जोड़ें
            </button>
          </div>
          <div id="pe_page_kpi_sections_container" style="display: flex; flex-direction: column; gap: 12px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 10.2 Product Manager (उत्पाद: Image, Title, MRP, Discount%, Dose) -->
        <div id="pe-section-products" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 16px; border: 1.5px solid #7c3aed50;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <div style="font-weight: 800; color: #c084fc; font-size: 0.95rem; display: flex; align-items: center; gap: 6px;">
                <span>🛍️ 10.2 उत्पाद प्रबंधक (Product Manager — इमेज • MRP • छूट% • खुराक)</span>
              </div>
              <small style="color: var(--admin-muted); font-size: 0.75rem;">Netsurf मास्टर से 1-क्लिक में उत्पाद चुनें या नया कस्टम उत्पाद जोड़ें, छूट% सेट करें और इमेज बदलें</small>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <select id="pe_netsurf_preset_select" class="admin-select" style="background: #0f172a; color: #fde047; border: 1.5px solid #a855f7; font-weight: 700; font-size: 0.8rem; padding: 6px 10px; border-radius: 8px; max-width: 290px; cursor: pointer;">
                <option value="">⚡ Netsurf मास्टर से चुनें (Auto-Fill)...</option>
              </select>
              <button type="button" id="btn_add_product" class="admin-button small-button" style="background: #7c3aed; color: #fff; font-weight: 800;">
                + नया कस्टम उत्पाद
              </button>
            </div>
          </div>
          <div id="pe_products_container" style="display: flex; flex-direction: column; gap: 12px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- 10. WhatsApp AI Support & Social Share Settings -->
        <div id="pe-sec-whatsapp-support" style="background: var(--admin-surface, #1e293b); border-radius: 10px; padding: 16px; margin-bottom: 20px; border: 1px solid var(--admin-border);">
          <div style="font-weight: 800; color: #f8fafc; font-size: 0.95rem; margin-bottom: 12px;">
            <span>💬 10. 24×7 WhatsApp AI डॉक्टर सहायता व यूनिवर्सल सोशल शेयर</span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px;">
            <div>
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">WhatsApp हेल्पलाइन नंबर</label>
              <input type="text" id="pe_input_wa_number" class="admin-input" placeholder="919876543210" style="width: 100%; padding: 8px 12px;" />
            </div>
            <div style="grid-column: 1 / -1;">
              <label class="admin-label" style="font-size: 0.8rem; font-weight: 700; color: var(--admin-text);">WhatsApp ऑटो-मैसेज प्रॉम्प्ट</label>
              <input type="text" id="pe_input_wa_prompt" class="admin-input" placeholder="नमस्ते, मुझे इस पेज और पुस्तकों के बारे में जानकारी चाहिए।" style="width: 100%; padding: 8px 12px;" />
            </div>
          </div>
        </div>

          </form>
        </div>
      </div>

      <!-- 4. Permanent Docked Studio Bottom Footer Bar -->
      <footer id="pe-studio-docked-footer" class="pe-studio-footer" style="height: 56px; min-height: 56px; flex-shrink: 0; background: #0b1220; border-top: 1.5px solid #1e293b; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; z-index: 50; box-shadow: 0 -4px 16px rgba(0,0,0,0.5);">
        <div style="display: flex; align-items: center; gap: 8px; min-width: 0; overflow: hidden;">
          <span id="pe_footer_active_badge" style="font-size: 0.82rem; font-weight: 700; color: #38bdf8; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">
            🏡 मुख्य पृष्ठ (Home Page)
          </span>
          <span class="pe-desktop-only" style="font-size: 0.75rem; color: #94a3b8; white-space: nowrap;">
            • बदलाव करने के बाद 'Save Page' दबाएं
          </span>
        </div>
        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0; max-width: 100%;">
          <button type="button" id="btn-export-pages-json" onclick="window.exportPagesJson()" class="pe-desktop-only admin-button" style="background: #0284c7; color: #fff; font-weight: 800; padding: 8px 14px; font-size: 0.82rem; border-radius: 8px; cursor: pointer; white-space: nowrap;">
            📥 बैकअप JSON
          </button>
          <button type="button" id="btn-cancel-page-editor-form" class="admin-button" style="background: transparent; border: 1.5px solid #334155; color: #cbd5e1; padding: 8px 14px; font-weight: 700; font-size: 0.82rem; border-radius: 8px; cursor: pointer;">
            रद्द करें
          </button>
          <button type="button" id="btn-save-page-editor-form" onclick="window.savePageConfig()" class="admin-button" style="background: #16a34a; color: #fff; font-weight: 900; padding: 9px 18px; font-size: 0.88rem; border-radius: 8px; box-shadow: 0 4px 14px rgba(22,163,74,0.4); cursor: pointer; white-space: nowrap;">
            💾 सुरक्षित करें (Save Page)
          </button>
        </div>
      </footer>
    </div>

    <!-- Active Site Pages Table / Compact Directory -->
    <div class="admin-card" style="margin-top: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 10px;">
        <div>
          <h3 style="margin: 0; font-size: 1.15rem; font-weight: 800; color: var(--admin-text); display: flex; align-items: center; gap: 8px;">
            <span>📋 वेबसाइट पेजेस डायरेक्टरी (Universal Pages Directory)</span>
            <span id="pe_total_pages_count" style="font-size: 0.75rem; background: rgba(59,130,246,0.18); color: #38bdf8; padding: 2px 10px; border-radius: 12px; font-weight: 800;">${allPages.length || 32} Pages</span>
          </h3>
          <small style="color: var(--admin-muted); font-size: 0.76rem;">सभी पेजों की सेटिंग्स, मॉड्यूल्स, और लाइव स्थिति एक कॉम्पैक्ट दृश्य में देखें व प्रबंधित करें</small>
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          <input type="text" id="pe_search_input" class="admin-input" placeholder="🔍 नाम, रूट या कैटेगरी खोजें..." style="min-width: 260px; padding: 7px 12px; font-size: 0.84rem; border-radius: 8px;" />
        </div>
      </div>

      <!-- Category Filter Pills Bar -->
      <div id="pe_cat_filter_bar" style="display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--admin-border);">
        <!-- Dynamically rendered -->
      </div>

      <div id="pe_table_container" class="admin-table-wrapper" style="overflow-x: auto;">
        <!-- Rendered dynamically -->
      </div>
    </div>

    <style>
      /* Base Navigation Links */
      .pe-nav-link {
        background: transparent;
        border: none;
        border-radius: 8px;
        color: #94a3b8;
        font-size: 0.8rem;
        font-weight: 700;
        text-align: left;
        padding: 8px 12px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 8px;
        transition: all 0.2s ease;
        width: 100%;
      }
      .pe-nav-link:hover {
        background: rgba(255, 255, 255, 0.06);
        color: #f8fafc;
      }
      .pe-nav-link.active {
        background: rgba(59, 130, 246, 0.16);
        color: #38bdf8;
        border-left: 3px solid #3b82f6;
      }

      /* Mobile Horizontal Chips */
      .pe-chip-link {
        background: #1e293b;
        border: 1px solid #334155;
        color: #cbd5e1;
        font-size: 0.74rem;
        font-weight: 700;
        padding: 5px 12px;
        border-radius: 20px;
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        transition: all 0.2s ease;
      }
      .pe-chip-link:hover, .pe-chip-link.active {
        background: #2563eb;
        color: #ffffff;
        border-color: #3b82f6;
        box-shadow: 0 2px 8px rgba(37,99,235,0.4);
      }
      .pe-mobile-chips-bar {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      .pe-mobile-chips-bar::-webkit-scrollbar {
        display: none;
      }

      /* ==============================================================
         HIGH-CONTRAST STUDIO STYLES (NO MORE WHITE-ON-WHITE OR BLACK-ON-BLACK)
         ============================================================== */
      #page-editor-form-card {
        --pe-input-bg: #090e1a;
        --pe-input-text: #ffffff;
        --pe-input-border: #334155;
        --pe-label-text: #cbd5e1;
      }

      /* Inputs, Selects, and Textareas in Studio */
      #page-editor-form-card .admin-input,
      #page-editor-form-card .admin-select,
      #page-editor-form-card textarea {
        background: #090e1a !important;
        color: #ffffff !important;
        border: 1.5px solid #334155 !important;
        border-radius: 8px !important;
        padding: 8px 12px !important;
        font-size: 0.88rem !important;
        font-weight: 500 !important;
        transition: border-color 0.2s, box-shadow 0.2s;
      }

      #page-editor-form-card .admin-input:focus,
      #page-editor-form-card .admin-select:focus,
      #page-editor-form-card textarea:focus {
        border-color: #38bdf8 !important;
        background: #0d1629 !important;
        box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.25) !important;
        outline: none !important;
      }

      #page-editor-form-card .admin-input::placeholder,
      #page-editor-form-card textarea::placeholder {
        color: #64748b !important;
        opacity: 1 !important;
      }

      #page-editor-form-card select.admin-select option {
        background: #0f172a !important;
        color: #ffffff !important;
      }

      #page-editor-form-card label.admin-label,
      #page-editor-form-card label {
        color: #cbd5e1 !important;
        font-size: 0.8rem !important;
        font-weight: 700 !important;
        margin-bottom: 4px !important;
      }

      #page-editor-form-card small {
        color: #94a3b8 !important;
      }

      /* Light Theme Studio Overrides when body has light-theme */
      body.light-theme #page-editor-form-card {
        background: #f1f5f9 !important;
      }
      body.light-theme #page-editor-form-card header.pe-studio-header {
        background: #ffffff !important;
        border-bottom-color: #cbd5e1 !important;
      }
      body.light-theme #page-editor-form-card #page-editor-form-title {
        color: #1e40af !important;
      }
      body.light-theme #page-editor-form-card #pe-mobile-chips-nav {
        background: #ffffff !important;
        border-bottom-color: #cbd5e1 !important;
      }
      body.light-theme #page-editor-form-card .pe-chip-link {
        background: #f1f5f9 !important;
        border-color: #cbd5e1 !important;
        color: #334155 !important;
      }
      body.light-theme #page-editor-form-card .pe-chip-link.active {
        background: #2563eb !important;
        color: #ffffff !important;
        border-color: #2563eb !important;
      }
      body.light-theme #page-editor-form-card #pe-studio-nav-sidebar {
        background: #ffffff !important;
        border-right-color: #cbd5e1 !important;
      }
      body.light-theme #page-editor-form-card .pe-nav-link {
        color: #475569 !important;
      }
      body.light-theme #page-editor-form-card .pe-nav-link:hover {
        background: #f1f5f9 !important;
        color: #0f172a !important;
      }
      body.light-theme #page-editor-form-card .pe-nav-link.active {
        background: rgba(37, 99, 235, 0.1) !important;
        color: #2563eb !important;
        border-left-color: #2563eb !important;
      }
      body.light-theme #page-editor-form-card #pe-studio-main-canvas {
        background: #f8fafc !important;
      }
      body.light-theme #page-editor-form-card [id^="pe-sec-"],
      body.light-theme #page-editor-form-card [id^="pe-section-"] {
        background: #ffffff !important;
        border-color: #cbd5e1 !important;
        box-shadow: 0 2px 8px rgba(0,0,0,0.04) !important;
      }
      body.light-theme #page-editor-form-card [id^="pe-sec-"] > div:first-child span,
      body.light-theme #page-editor-form-card [id^="pe-section-"] > div:first-child span {
        color: #0f172a !important;
      }
      body.light-theme #page-editor-form-card .admin-input,
      body.light-theme #page-editor-form-card .admin-select,
      body.light-theme #page-editor-form-card textarea {
        background: #ffffff !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      body.light-theme #page-editor-form-card .admin-input:focus,
      body.light-theme #page-editor-form-card .admin-select:focus,
      body.light-theme #page-editor-form-card textarea:focus {
        border-color: #2563eb !important;
        background: #ffffff !important;
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15) !important;
      }
      body.light-theme #page-editor-form-card label.admin-label,
      body.light-theme #page-editor-form-card label {
        color: #1e293b !important;
      }
      body.light-theme #page-editor-form-card small {
        color: #64748b !important;
      }
      body.light-theme #page-editor-form-card select.admin-select option {
        background: #ffffff !important;
        color: #0f172a !important;
      }
      body.light-theme #page-editor-form-card .pe-studio-footer {
        background: #ffffff !important;
        border-top-color: #cbd5e1 !important;
      }
      body.light-theme #page-editor-form-card #btn-cancel-page-editor-form {
        background: #f1f5f9 !important;
        color: #475569 !important;
        border-color: #cbd5e1 !important;
      }

      /* ==============================================================
         MOBILE RESPONSIVE RULES (MAX-WIDTH: 768px)
         ============================================================== */
      @media (max-width: 768px) {
        .pe-desktop-only { display: none !important; }
        .pe-mobile-nav-toggle { display: inline-flex !important; }
        #pe-mobile-chips-nav { display: flex !important; }
        
        #page-editor-form-card {
          width: 100vw !important;
          max-width: 100vw !important;
          left: 0 !important;
          right: 0 !important;
          top: 0 !important;
          bottom: 0 !important;
        }

        /* Compact Header on Mobile so Close (X) is always fully visible */
        .pe-studio-header {
          padding: 0 10px !important;
          gap: 6px !important;
          width: 100% !important;
          max-width: 100vw !important;
          box-sizing: border-box !important;
        }
        .pe-studio-header > div:first-child {
          flex: 1 1 auto !important;
          min-width: 0 !important;
          overflow: hidden !important;
          display: flex !important;
          align-items: center !important;
          gap: 6px !important;
        }
        .pe-studio-header > div:last-child {
          flex: 0 0 auto !important;
          display: flex !important;
          align-items: center !important;
          gap: 6px !important;
        }
        .pe-studio-header #page-editor-form-title {
          display: none !important;
        }
        #pe_studio_cat_pill {
          max-width: 110px !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
          white-space: nowrap !important;
        }
        #btn-close-page-editor-form {
          width: 34px !important;
          height: 34px !important;
          flex-shrink: 0 !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
        }

        /* Sidebar becomes off-canvas drawer on mobile */
        #pe-studio-nav-sidebar {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          bottom: 0 !important;
          width: 270px !important;
          z-index: 60 !important;
          transform: translateX(-100%) !important;
          box-shadow: 6px 0 24px rgba(0,0,0,0.7) !important;
        }
        #pe-studio-nav-sidebar.drawer-open {
          transform: translateX(0) !important;
        }
        
        /* Full width canvas on mobile */
        #pe-studio-main-canvas {
          padding: 12px 10px 24px 10px !important;
          width: 100% !important;
          max-width: 100vw !important;
          box-sizing: border-box !important;
          overflow-x: hidden !important;
        }
        #pe-studio-main-canvas * {
          max-width: 100% !important;
          box-sizing: border-box !important;
        }
        #pe-studio-main-canvas input,
        #pe-studio-main-canvas select,
        #pe-studio-main-canvas textarea {
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
        }
        #pe-studio-main-canvas [id^="pe-sec-"],
        #pe-studio-main-canvas [id^="pe-section-"] {
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
          padding: 14px 10px !important;
        }
        
        /* Stack all multi-column grids to 1 column */
        #pe-studio-main-canvas div[style*="grid-template-columns"] {
          grid-template-columns: 1fr !important;
        }
        
        /* Mobile Footer touch-friendly buttons */
        .pe-studio-footer {
          padding: 8px 10px !important;
          width: 100% !important;
          max-width: 100vw !important;
          box-sizing: border-box !important;
        }
        .pe-studio-footer > div:last-child {
          width: 100% !important;
          display: flex !important;
          justify-content: space-between !important;
          gap: 8px !important;
        }
        .pe-studio-footer #btn-cancel-page-editor-form {
          flex: 1 1 35% !important;
          text-align: center !important;
          padding: 8px 10px !important;
          font-size: 0.8rem !important;
          white-space: nowrap !important;
        }
        .pe-studio-footer #btn-save-page-editor-form {
          flex: 2 1 65% !important;
          text-align: center !important;
          padding: 8px 12px !important;
          font-size: 0.82rem !important;
          white-space: nowrap !important;
        }
        #pe_footer_active_badge {
          display: none !important;
        }
      }

      @keyframes ublFloatBook3DAnim {
        0% { transform: translateY(0px) rotateX(4deg) rotateY(-4deg); }
        50% { transform: translateY(-8px) rotateX(8deg) rotateY(-8deg); }
        100% { transform: translateY(0px) rotateX(4deg) rotateY(-4deg); }
      }
      .pe-3d-float-preview {
        animation: ublFloatBook3DAnim 3.5s ease-in-out infinite;
        perspective: 800px;
      }
    </style>
  `;

  const formCard = document.getElementById('page-editor-form-card');
  const toggleBtn = document.getElementById('btn-toggle-page-editor-form');
  const closeBtn = document.getElementById('btn-close-page-editor-form');
  const cancelBtn = document.getElementById('btn-cancel-page-editor-form');
  const footerSaveBtn = document.getElementById('btn-save-page-editor-form');
  const form = document.getElementById('site-page-customizer-form');
  const searchInput = document.getElementById('pe_search_input');
  const exportBtn = document.getElementById('btn-export-pages-json');
  const mobileNavToggle = document.getElementById('btn-toggle-pe-mobile-nav');
  const sidebarNav = document.getElementById('pe-studio-nav-sidebar');

  // Mobile sidebar drawer toggle
  mobileNavToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (sidebarNav) {
      sidebarNav.classList.toggle('drawer-open');
    }
  });

  // Close mobile drawer when clicking canvas
  document.getElementById('pe-studio-main-canvas')?.addEventListener('click', () => {
    if (sidebarNav && sidebarNav.classList.contains('drawer-open')) {
      sidebarNav.classList.remove('drawer-open');
    }
  });

  function openPageDrawer() {
    const backdrop = document.getElementById('page-editor-drawer-backdrop');
    if (backdrop) backdrop.style.display = 'block';
    if (formCard) formCard.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  function closePageDrawer() {
    const backdrop = document.getElementById('page-editor-drawer-backdrop');
    if (backdrop) backdrop.style.display = 'none';
    if (formCard) formCard.style.display = 'none';
    if (sidebarNav) sidebarNav.classList.remove('drawer-open');
    document.body.style.overflow = '';
  }

  window.openPageDrawer = openPageDrawer;
  window.closePageDrawer = closePageDrawer;

  window.scrollToPeSection = function(sectionId, btnEl) {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    document.querySelectorAll('.pe-nav-link, .pe-chip-link').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    // Also highlight corresponding link in other nav bar
    if (sectionId) {
      const relatedLinks = document.querySelectorAll(`[onclick*="'${sectionId}'"]`);
      relatedLinks.forEach(l => l.classList.add('active'));
    }
    // Close mobile drawer if open
    if (sidebarNav) sidebarNav.classList.remove('drawer-open');
  };

  const studioSaveTopBtn = document.getElementById('btn-studio-save-top');
  studioSaveTopBtn?.addEventListener('click', () => {
    savePageConfig();
  });
  footerSaveBtn?.addEventListener('click', () => {
    savePageConfig();
  });

  window.updateFloatingBannerToggleUI = function(isChecked) {
    const statusEl = document.getElementById('pe_status_floating_banner');
    if (!statusEl) return;
    if (isChecked) {
      statusEl.style.background = '#16a34a';
      statusEl.textContent = '🟢 चालू (ACTIVE)';
    } else {
      statusEl.style.background = '#ef4444';
      statusEl.textContent = '🔴 बंद (OFF)';
    }
  };

  const floatImgInput = document.getElementById('pe_input_floating_banner_img');
  floatImgInput?.addEventListener('input', () => {
    const val = (floatImgInput.value || '').trim();
    const prevWrap = document.getElementById('pe_floating_banner_preview');
    const prevImg = document.getElementById('pe_floating_banner_preview_img');
    if (prevWrap && prevImg) {
      if (val) {
        prevImg.src = val;
        prevWrap.style.display = 'block';
      } else {
        prevWrap.style.display = 'none';
      }
    }
  });



  toggleBtn?.addEventListener('click', () => {
    resetPageForm();
    openPageDrawer();
  });

  closeBtn?.addEventListener('click', closePageDrawer);
  cancelBtn?.addEventListener('click', closePageDrawer);
  document.getElementById('page-editor-drawer-backdrop')?.addEventListener('click', closePageDrawer);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePageDrawer();
  });

  searchInput?.addEventListener('input', () => {
    pagesCurrentPage = 1;
    renderPagesTable();
  });
  exportBtn?.addEventListener('click', exportPagesJson);

  const syncPagesGithubBtn = document.getElementById('btn-sync-pages-github');
  syncPagesGithubBtn?.addEventListener('click', async () => {
    showToast('⏳ साइट कॉन्फ़िगरेशन GitHub पर पुश हो रहा है...', 'info');
    try {
      const result = await publishPageEditorBundle(stripPageEditorImagePreviews(allPages));
      showToast(`✅ पेज कॉन्फ़िगरेशन${result.localDisk ? ' और नई इमेज' : ' व नई इमेजें'} एक Git commit में प्रकाशित हुए।`, 'success');
    } catch (e) {
      console.error('[Admin Page Editor] Publish failed:', e);
      showToast(`❌ GitHub publish नहीं हुआ: ${e.message}. लोकल बदलाव सुरक्षित हैं; फिर Save/Publish करें।`, 'error');
    }
  });

  // Achievers Manager Modal Listeners & Handlers
  const achieversCard = document.getElementById('achievers-manager-card');
  const openAchieversBtn = document.getElementById('btn-open-achievers-manager');
  const closeAchieversBtn = document.getElementById('btn-close-achievers-card');
  const cancelAchieversBtn = document.getElementById('btn-cancel-achievers');
  const addAchieverBtn = document.getElementById('btn-add-new-achiever');
  const saveAchieversBtn = document.getElementById('btn-save-achievers');

  openAchieversBtn?.addEventListener('click', () => {
    achieversCard.style.display = 'block';
    renderAchieversList();
    achieversCard.scrollIntoView({ behavior: 'smooth' });
  });

  closeAchieversBtn?.addEventListener('click', () => { achieversCard.style.display = 'none'; });
  cancelAchieversBtn?.addEventListener('click', () => { achieversCard.style.display = 'none'; });

  addAchieverBtn?.addEventListener('click', () => {
    currentAchievers.push({
      id: `ACH00${currentAchievers.length + 1}`,
      name: "New Achiever",
      nameHindi: "नया अचीवर",
      location: "Madhya Pradesh",
      rank: "⭐ Rock Star Achiever",
      image: "/images/team/achiever-1.jpg",
      achievement: "सराहनीय उपलब्धि का विवरण यहाँ लिखें...",
      quote: "Aarogyam India से जुड़कर हमें अत्यधिक सफलता मिली।"
    });
    renderAchieversList();
  });

  saveAchieversBtn?.addEventListener('click', () => {
    try {
      localStorage.setItem('AAROGYAM_ACHIEVERS_CONFIG', JSON.stringify(currentAchievers));
      const homePage = allPages.find(p => p.id === 'page_home' || p.slug === 'index');
      if (homePage) {
        homePage.achievers = currentAchievers;
        savePagesToStorage();
      }
      showToast('✅ शीर्ष अचीवर्स की सूची सफलतापूर्वक सुरक्षित हो गई!', 'success');
      achieversCard.style.display = 'none';
    } catch (e) {
      showToast('❌ अचीवर्स सुरक्षित करने में त्रुटि!', 'error');
    }
  });

  function renderAchieversList() {
    const wrap = document.getElementById('achievers-list-container');
    if (!wrap) return;

    const availablePhotos = [
      '/images/team/achiever-1.jpg',
      '/images/team/achiever-2.jpg',
      '/images/team/achiever-3.jpg',
      '/images/team/achiever-4.jpg',
      '/images/team/achiever-5.jpg'
    ];

    wrap.innerHTML = currentAchievers.map((ach, idx) => `
      <div style="background: #0f172a; border: 1.5px solid #f59e0b50; border-radius: 10px; padding: 14px; position: relative;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="width: 44px; height: 44px; border-radius: 50%; border: 2px solid #f59e0b; overflow: hidden; background: #1e293b; display: flex; align-items: center; justify-content: center;">
              <img src="${escapeHtml(getPreviewImgSrc(ach, 'image', '/images/team/achiever-1.jpg'))}" alt="${ach.name}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='/images/team/achiever-1.jpg'">
            </div>
            <div>
              <span style="font-weight: 800; color: #fbbf24; font-size: 0.9rem;">#${idx + 1} ${ach.name}</span>
              <span style="font-size: 0.75rem; color: var(--admin-muted); margin-left: 6px;">(${ach.nameHindi || ''})</span>
            </div>
          </div>
          <button type="button" onclick="window.removeAchieverItem(${idx})" style="background: transparent; border: none; color: #ef4444; font-weight: 800; cursor: pointer; font-size: 0.82rem;">
            &times; हटाएं
          </button>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; margin-bottom: 8px;">
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">फोटो URL (WebP 10-15 KB)</label>
            <input type="text" value="${escapeHtml(ach.image)}" onchange="window.updateAchieverField(${idx}, 'image', this.value); if (currentAchievers[${idx}]) delete currentAchievers[${idx}].image_preview; window.renderAchieversList();" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
            <div style="display:flex;gap:4px;margin-top:4px;align-items:center;">
              <input type="file" id="achiever_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'achiever', ${idx}, 'image')">
              <button type="button" onclick="document.getElementById('achiever_file_${idx}').click()" class="admin-button small-button" style="background:#3b82f6;color:#fff;padding:3px 8px;font-size:0.72rem;font-weight:800;">
                📁 फोटो अपलोड (WebP)
              </button>
              <select onchange="window.updateAchieverField(${idx}, 'image', this.value); if (currentAchievers[${idx}]) delete currentAchievers[${idx}].image_preview; window.renderAchieversList();" class="admin-select" style="flex:1; padding: 3px 6px; font-size: 0.72rem;">
                <option value="">-- प्रीसेट चुनें --</option>
                ${availablePhotos.map(ph => `<option value="${ph}" ${ach.image === ph ? 'selected' : ''}>${ph}</option>`).join('')}
              </select>
            </div>
            ${(ach.image_preview || ach.image) ? `
              <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                <img src="${escapeHtml(getPreviewImgSrc(ach, 'image', '/images/team/achiever-1.jpg'))}" alt="Preview" style="height:44px; width:44px; border-radius:50%; object-fit:cover; border:2px solid #f59e0b; display:block;" onerror="this.src='/images/team/achiever-1.jpg'" />
                <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${ach.image_preview ? '✓ नया अपलोड (WebP)' : '✓ एक्टिव फोटो'}</span>
              </div>
            ` : ''}
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">नाम अंग्रेजी (Name EN)</label>
            <input type="text" value="${escapeHtml(ach.name)}" onchange="window.updateAchieverField(${idx}, 'name', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">नाम हिंदी (Name HI)</label>
            <input type="text" value="${escapeHtml(ach.nameHindi || '')}" onchange="window.updateAchieverField(${idx}, 'nameHindi', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">शहर / राज्य (Location)</label>
            <input type="text" value="${escapeHtml(ach.location || '')}" onchange="window.updateAchieverField(${idx}, 'location', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">रैंक / उपाधि (Rank Badge)</label>
            <input type="text" value="${escapeHtml(ach.rank || '')}" onchange="window.updateAchieverField(${idx}, 'rank', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">उपलब्धि सारांश (Achievement)</label>
            <textarea rows="2" onchange="window.updateAchieverField(${idx}, 'achievement', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;">${escapeHtml(ach.achievement || '')}</textarea>
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">प्रशंसापत्र / उद्धरण (Quote)</label>
            <textarea rows="2" onchange="window.updateAchieverField(${idx}, 'quote', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;">${escapeHtml(ach.quote || '')}</textarea>
          </div>
        </div>
      </div>
    `).join('');
  }

  window.renderAchieversList = renderAchieversList;

  window.updateAchieverField = function(idx, field, val) {
    if (currentAchievers[idx]) {
      currentAchievers[idx][field] = val;
    }
  };

  
  // ====================================================================
  // MASTER PRODUCT MANAGER & CATEGORIES STUDIO (ULTIMATE PRO)
  // ====================================================================
  // NETSURF MASTER PRODUCTS MANAGER (Dedicated Studio Modal)
  // ====================================================================
  let masterCategories = [];
  let masterProducts = [];
  let masterCatalogSettings = {
    cover_badge: "🌿 100% प्राकृतिक व वैज्ञानिक बायो-टेक्नोलॉजी उत्पाद",
    cover_title: "आरोग्यम भारत - सम्पूर्ण नेट्सर्फ उत्पाद कैटलॉग 2026",
    cover_subtitle: "स्वास्थ्य, जैविक कृषि, पशु पोषण, त्वचा-केश देखभाल एवं पर्यावरण अनुकूल होम केयर के प्रामाणिक समाधान",
    company_profile: "सन 2000 से स्थापित, 26 वर्षों की अटूट विश्वसनीयता और भारत सरकार के विज्ञान एवं प्रौद्योगिकी मंत्रालय (DSIR) द्वारा मान्यता प्राप्त इन-हाउस R&D केंद्र। 25 लाख से अधिक संतुष्ट उपभोक्ताओं का अटूट विश्वास।",
    categories_overview: "प्रमुख श्रेणियां: बायोफिट जैविक कृषि (Biofit Agriculture), बायोफिट पशु पोषण (Cattle Care), नेचुरामोरे न्यूट्रिशन (Naturamore Health), हर्ब्स एंड मोर पर्सनल केयर (Herbs & More) व क्लीन एंड मोर होम केयर (Clean & More)।",
    distributor_heading: "अधिकृत प्रस्तुतकर्ता / वितरक संपर्क (Presented By)",
    order_note: "ऑर्डर देने, डिलीवरी स्थिति या बिज़नेस कंसल्टेंसी हेतु सीधे ऊपर दिए गए नंबर पर संपर्क करें।",
    customer_care_text: "Netsurf Customer Care: 020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
    official_address: "Netsurf Communications Pvt. Ltd., Sr. No. 107, Plot No. 2, Emirus Building, Baner, Pune - 411045, Maharashtra.",
    legal_disclaimer: "वैधानिक सूचना एवं अस्वीकरण: इस कैटलॉग में दी गई समस्त जानकारी, उत्पाद विनिर्देश, घटक व खुराक आधिकारिक निर्माता पोर्टल (netsurfdirect.com) के सार्वजनिक लिटरेचर से संदर्भ हेतु ली गई है। Aarogyam India एक स्वतंत्र अधिकृत वितरक नेटवर्क है और प्रत्यक्ष विनिर्माण दायित्व का दावा नहीं करता।"
  };
  let mpmActiveCatFilter = 'all';
  let mpmActiveSubFilter = 'all';
  let mpmSearchQuery = '';
  let mpmExpandedIdx = null;
  let mpmCatalogSettingsExpanded = false;

  const AVAILABLE_PROBLEM_TAGS = [
    // 1. Agriculture Crops & Plant Diseases
    { id: 'agri_pest', label: '🐛 कीट, इल्ली व रसचूसक (Pest & Insect)' },
    { id: 'agri_fungus', label: '🍄 फंगस व फफूंद (Fungus & Blight)' },
    { id: 'agri_virus', label: '🦠 वायरस व विषाणु (Plant Virus)' },
    { id: 'agri_soil_health', label: '🌱 मिट्टी सुधार व जैविक खाद (Soil Health)' },
    { id: 'agri_flower_fruit', label: '🌸 फूल-फल विकास व झड़ना (Flower & Fruit)' },
    { id: 'crop_chana', label: '🌱 चना फसल (Chana / Gram)' },
    { id: 'crop_soybean', label: '🌿 सोयाबीन (Soybean Special)' },
    { id: 'crop_mustard', label: '🌼 सरसों (Mustard Special)' },
    { id: 'crop_wheat', label: '🌾 गेहूँ (Wheat Special)' },
    { id: 'crop_paddy', label: '🌾 धान व चावल (Paddy / Rice)' },
    // 2. Animal & Aquaculture
    { id: 'cattle_care', label: '🥛 पशु दुग्ध वृद्धि व फैट (CFC Dairy)' },
    { id: 'cattle_health', label: '🐄 पशु स्वास्थ्य व पाचन (Livestock)' },
    { id: 'aqua_fish', label: '🐟 मछली पालन (Fish Aquaculture)' },
    { id: 'poultry_care', label: '🐔 मुर्गी पालन (Poultry Care)' },
    { id: 'goat_care', label: '🐐 बकरी व भेड़ पालन (Goat Care)' },
    // 3. Human Wellness & Health
    { id: 'diabetes', label: '🩸 डायबिटीज / शुगर' },
    { id: 'joint_pain', label: '🦴 जोड़ों का दर्द / गठिया' },
    { id: 'weight_loss', label: '⚖️ मोटापा व वजन नियंत्रण' },
    { id: 'hair_care', label: '💇 हेयर फॉल व डैंड्रफ' },
    { id: 'skin_care', label: '✨ स्किन ग्लो व पिंपल्स' },
    { id: 'womens_care', label: '🌸 महिला स्वास्थ्य' },
    { id: 'kids_care', label: '👶 बच्चों का विकास' },
    { id: 'vitality_wellness', label: '⚡ पौरुष शक्ति व स्टैमिना' },
    { id: 'home_care', label: '🏡 इको-फ्रेंडली होम केयर' }
  ];

  // Master Allowed Landing Pages List (25 Pages + Core/Catalog)
  const ALLOWED_LANDING_PAGES = [
    // Health (13 Pages)
    { slug: 'health-diabetes', label: '🩸 मधुमेह (डायबिटीज)', group: 'Health' },
    { slug: 'health-weight-loss', label: '🔥 मोटापा व वजन नियंत्रण', group: 'Health' },
    { slug: 'health-joint-care', label: '🦴 जोड़ों का दर्द व गठिया', group: 'Health' },
    { slug: 'health-womens-care', label: '🌸 महिला स्वास्थ्य (PCOD/PCOS)', group: 'Health' },
    { slug: 'health-hair-care', label: '💇‍♀️ हेयर केयर (बाल झड़ना)', group: 'Health' },
    { slug: 'health-skin-care', label: '🌺 स्किन केयर (मुँहासे/ग्लो)', group: 'Health' },
    { slug: 'health-kids-care', label: '🧸 किड्स केयर (बाल पोषण)', group: 'Health' },
    { slug: 'health-home-care', label: '🏡 होम केयर (क्लीनर)', group: 'Health' },
    { slug: 'health-sexual-wellness', label: '⚡ पौरुष शक्ति व स्टैमिना', group: 'Health' },
    { slug: 'dental-care', label: '🦷 दंत व मसूड़े सुरक्षा', group: 'Health' },
    { slug: 'liver-care', label: '🌿 लिवर केयर व डिटॉक्स', group: 'Health' },
    { slug: 'thyroid-care', label: '🦋 थायरॉइड व मेटाबॉलिज्म', group: 'Health' },
    { slug: 'heart-care', label: '❤️ हृदय स्वास्थ्य व कार्डियक', group: 'Health' },
    // Agriculture (7 Pages)
    { slug: 'kharif-crops', label: '🌾 खरीफ फसल हब (धान/सोयाबीन)', group: 'Agri' },
    { slug: 'rabi-crops', label: '🌾 रबी फसल हब (गेहूं/चना/सरसों)', group: 'Agri' },
    { slug: 'jayad-summer-crops', label: '☀️ जायद व सब्जी हब', group: 'Agri' },
    { slug: 'fruit-orchards', label: '🍎 बागवानी व फल हब', group: 'Agri' },
    { slug: 'floriculture', label: '🌸 पुष्प व फ्लोरीकल्चर', group: 'Agri' },
    { slug: 'crop-doctor', label: '🩺 फसल रोग व कीट डॉक्टर', group: 'Agri' },
    { slug: 'medicinal-farming', label: '🌱 औषधीय खेती हब', group: 'Agri' },
    // Pashu Palan (5 Pages)
    { slug: 'pashu-palan', label: '🐄 पशु पालन व दुग्ध वृद्धि (CFC)', group: 'Pashu' },
    { slug: 'machhli-palan', label: '🐟 मत्स्य पालन (Aquaculture)', group: 'Pashu' },
    { slug: 'murgi-palan', label: '🐔 कुक्कुट व पोल्ट्री पालन', group: 'Pashu' },
    { slug: 'dog-care', label: '🐕 श्वान व पेट केयर', group: 'Pashu' },
    { slug: 'bakra-palan', label: '🐐 बकरी व बकरा पालन', group: 'Pashu' },
    // Core & Catalog
    { slug: 'index', label: '🏠 मुख्य पृष्ठ (Home Page)', group: 'Core' },
    { slug: 'netsurf-products', label: '📑 संपूर्ण कैटलॉग (All Products)', group: 'Core' }
  ];

  async function fetchMasterProductsData() {
    try {
      // 1. Try local storage cache
      const localCached = localStorage.getItem('aim_netsurf_products_master');
      if (localCached) {
        const parsed = JSON.parse(localCached);
        if (parsed.categories && parsed.products) {
          masterCategories = parsed.categories;
          masterProducts = parsed.products;
          if (parsed.catalog_settings) {
            masterCatalogSettings = { ...masterCatalogSettings, ...parsed.catalog_settings };
          }
        }
      }
    } catch (e) {}

    // 2. Fetch from data/netsurf-products-master.json (only overwrite local if remote is same age or newer)
    try {
      const res = await fetch('../data/netsurf-products-master.json?t=' + Date.now());
      if (res.ok) {
        const remoteData = await res.json();
        if (remoteData && remoteData.products && remoteData.products.length > 0) {
          let localTs = 0;
          try {
            const loc = JSON.parse(localStorage.getItem('aim_netsurf_products_master') || '{}');
            localTs = Date.parse(loc.updated_at || '') || 0;
          } catch (e) {}
          const remoteTs = Date.parse(remoteData.updated_at || '') || 0;
          if (!masterProducts.length || remoteTs >= localTs) {
            masterCategories = remoteData.categories || masterCategories;
            masterProducts = remoteData.products;
            if (remoteData.catalog_settings) {
              masterCatalogSettings = { ...masterCatalogSettings, ...remoteData.catalog_settings };
            }
            localStorage.setItem('aim_netsurf_products_master', JSON.stringify(remoteData));
          }
        }
      }
    } catch (err) {
      console.warn('Could not fetch remote netsurf-products-master.json:', err);
    }

    renderMpmFilters();
    renderMpmCatalogSettings();
    renderMasterProductsList();
    syncMpmWithPresetDropdown();
  }

  function syncMpmWithPresetDropdown() {
    const presetSelect = document.getElementById('pe_netsurf_preset_select');
    if (!presetSelect) return;
    const currentVal = presetSelect.value;
    let opts = '<option value="">⚡ Netsurf मास्टर से चुनें (Auto-Fill)...</option>';
    masterCategories.forEach(cat => {
      const catProds = masterProducts.filter(p => p.category === cat.id);
      if (catProds.length > 0) {
        opts += `<optgroup label="${cat.name}">`;
        catProds.forEach(p => {
          opts += `<option value="${p.id}">${p.name} (MRP: ₹${p.mrp} | ${p.discount_pct || 20}% छूट)</option>`;
        });
        opts += `</optgroup>`;
      }
    });
    presetSelect.innerHTML = opts;
    presetSelect.value = currentVal;
  }

  function renderMpmFilters() {
    const catSelect = document.getElementById('mpm-filter-category');
    const subSelect = document.getElementById('mpm-filter-subcategory');
    const pillsWrap = document.getElementById('mpm-category-pills');

    if (catSelect) {
      let catHtml = '<option value="all">🌟 सभी मुख्य कैटेगरी</option>';
      masterCategories.forEach(c => {
        const count = masterProducts.filter(p => p.category === c.id).length;
        catHtml += `<option value="${c.id}" ${mpmActiveCatFilter === c.id ? 'selected' : ''}>${c.name} (${count})</option>`;
      });
      catSelect.innerHTML = catHtml;
    }

    if (subSelect) {
      let subHtml = '<option value="all">🏷️ सभी सब-कैटेगरी</option>';
      let relevantSubs = [];
      if (mpmActiveCatFilter === 'all') {
        masterCategories.forEach(c => {
          (c.subcategories || []).forEach(s => relevantSubs.push({ ...s, catName: c.name }));
        });
      } else {
        const selectedCat = masterCategories.find(c => c.id === mpmActiveCatFilter);
        if (selectedCat) relevantSubs = selectedCat.subcategories || [];
      }
      relevantSubs.forEach(s => {
        const count = masterProducts.filter(p => p.subcategory === s.id).length;
        subHtml += `<option value="${s.id}" ${mpmActiveSubFilter === s.id ? 'selected' : ''}>${s.name} (${count})</option>`;
      });
      subSelect.innerHTML = subHtml;
    }

    if (pillsWrap) {
      let pillsHtml = `
        <button type="button" onclick="window.setMpmCatFilter('all')" class="pe-chip-link ${mpmActiveCatFilter === 'all' ? 'active' : ''}">
          🌟 सभी (${masterProducts.length})
        </button>
      `;
      masterCategories.forEach(c => {
        const count = masterProducts.filter(p => p.category === c.id).length;
        pillsHtml += `
          <button type="button" onclick="window.setMpmCatFilter('${c.id}')" class="pe-chip-link ${mpmActiveCatFilter === c.id ? 'active' : ''}">
            ${c.name} (${count})
          </button>
        `;
      });
      pillsWrap.innerHTML = pillsHtml;
    }
  }

  window.toggleMpmCatalogSettings = function(forceState) {
    mpmCatalogSettingsExpanded = typeof forceState === 'boolean' ? forceState : !mpmCatalogSettingsExpanded;
    renderMpmCatalogSettings();
  };

  window.updateCatalogSetting = function(field, val) {
    if (!masterCatalogSettings) masterCatalogSettings = {};
    masterCatalogSettings[field] = val;
  };

  function renderMpmCatalogSettings() {
    const container = document.getElementById('mpm-catalog-settings-container');
    if (!container) return;

    const s = masterCatalogSettings || {};

    container.innerHTML = `
      <div style="padding: 12px 16px; background: #0f1c34; display: flex; align-items: center; justify-content: space-between; cursor: pointer; border-bottom: ${mpmCatalogSettingsExpanded ? '1px solid #1e293b' : 'none'}; user-select: none;" onclick="window.toggleMpmCatalogSettings()">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 1.25rem;">📑</span>
          <div>
            <strong style="color: #38bdf8; font-size: 0.95rem; display: block;">PDF कैटलॉग फ्रंट व लास्ट पेज कस्टमाइज़र (Front & Last Page Text)</strong>
            <span style="color: #94a3b8; font-size: 0.76rem;">कैटलॉग कवर पेज टाइटल, कंपनी प्रोफाइल, प्रस्तुतकर्ता हेडिंग, कस्टमर केयर व लीगल डिस्क्लेमर यहाँ से बदलें</span>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="background: rgba(56,189,248,0.15); color: #38bdf8; border: 1px solid rgba(56,189,248,0.3); font-size: 0.72rem; padding: 2px 8px; border-radius: 6px; font-weight: 700;">
            10 कस्टमाइज्ड फ़ील्ड्स
          </span>
          <button type="button" class="admin-button small-button" style="background: transparent; color: #cbd5e1; font-size: 0.82rem; padding: 4px 8px;">
            ${mpmCatalogSettingsExpanded ? '▲ समेटें' : '▼ एडिट करें'}
          </button>
        </div>
      </div>

      ${mpmCatalogSettingsExpanded ? `
        <div style="padding: 16px; display: flex; flex-direction: column; gap: 18px; background: #0b1120;">
          
          <!-- Section 1: FRONT PAGE (Cover) -->
          <div style="background: rgba(15,23,42,0.85); border: 1.5px solid #1e293b; border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 12px;">
            <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #1e293b; padding-bottom: 8px;">
              <span style="font-size: 1.1rem;">🌟</span>
              <strong style="color: #34d399; font-size: 0.88rem;">कैटलॉग फ्रंट पेज सेटिंग्स (Front Cover Page)</strong>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px;">
              <div>
                <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">कवर बैज / टैगलाइन (Cover Badge)</label>
                <input type="text" class="admin-input" style="width: 100%; color: #f59e0b; font-weight: 700;" value="${escapeHtml(s.cover_badge || '')}" oninput="window.updateCatalogSetting('cover_badge', this.value)" placeholder="उदा. 🌿 100% प्राकृतिक व वैज्ञानिक बायो-टेक्नोलॉजी उत्पाद" />
              </div>

              <div>
                <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">कैटलॉग मुख्य शीर्षक (Cover Title)*</label>
                <input type="text" class="admin-input" style="width: 100%; color: #34d399; font-weight: 800;" value="${escapeHtml(s.cover_title || '')}" oninput="window.updateCatalogSetting('cover_title', this.value)" placeholder="उदा. आरोग्यम भारत - सम्पूर्ण नेट्सर्फ उत्पाद कैटलॉग 2026" />
              </div>
            </div>

            <div>
              <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">उप-शीर्षक (Cover Subtitle)</label>
              <input type="text" class="admin-input" style="width: 100%;" value="${escapeHtml(s.cover_subtitle || '')}" oninput="window.updateCatalogSetting('cover_subtitle', this.value)" placeholder="उदा. स्वास्थ्य, जैविक कृषि, पशु पोषण व पर्सनल केयर के प्रामाणिक समाधान" />
            </div>

            <div>
              <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">कंपनी परिचय / प्रोफाइल विवरण (Company Profile Text)*</label>
              <textarea class="admin-textarea" rows="3" style="width: 100%; font-size: 0.82rem; line-height: 1.45;" oninput="window.updateCatalogSetting('company_profile', this.value)" placeholder="कंपनी की स्थापना, विश्वसनीयता, DSIR रिसर्च लैब आदि का विवरण">${escapeHtml(s.company_profile || '')}</textarea>
            </div>

            <div>
              <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">उत्पाद कैटेगरीज परिचय (Categories Overview)</label>
              <textarea class="admin-textarea" rows="2" style="width: 100%; font-size: 0.82rem; line-height: 1.45;" oninput="window.updateCatalogSetting('categories_overview', this.value)" placeholder="प्रमुख 5 श्रेणियों का संक्षिप्त विवरण">${escapeHtml(s.categories_overview || '')}</textarea>
            </div>
          </div>

          <!-- Section 2: LAST PAGE (Back Cover & Presenter) -->
          <div style="background: rgba(15,23,42,0.85); border: 1.5px solid #1e293b; border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 12px;">
            <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #1e293b; padding-bottom: 8px;">
              <span style="font-size: 1.1rem;">🏁</span>
              <strong style="color: #38bdf8; font-size: 0.88rem;">कैटलॉग लास्ट पेज सेटिंग्स (Last Page & Contact)</strong>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px;">
              <div>
                <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">प्रस्तुतकर्ता बॉक्स शीर्षक (Distributor Heading)</label>
                <input type="text" class="admin-input" style="width: 100%; font-weight: 700; color: #38bdf8;" value="${escapeHtml(s.distributor_heading || '')}" oninput="window.updateCatalogSetting('distributor_heading', this.value)" placeholder="उदा. अधिकृत प्रस्तुतकर्ता / वितरक संपर्क (Presented By)" />
              </div>

              <div>
                <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">ऑर्डर व परामर्श संदेश (Order & Consultation Note)</label>
                <input type="text" class="admin-input" style="width: 100%;" value="${escapeHtml(s.order_note || '')}" oninput="window.updateCatalogSetting('order_note', this.value)" placeholder="उदा. ऑर्डर देने, डिलीवरी स्थिति या परामर्श हेतु सीधे ऊपर दिए गए नंबर पर संपर्क करें।" />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px;">
              <div>
                <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">कंपनी कस्टमर केयर / हेल्पलाइन (Customer Care)</label>
                <input type="text" class="admin-input" style="width: 100%;" value="${escapeHtml(s.customer_care_text || '')}" oninput="window.updateCatalogSetting('customer_care_text', this.value)" placeholder="उदा. 020-42111111 | helpdesk@netsurfdirect.com" />
              </div>

              <div>
                <label class="admin-label" style="font-size: 0.76rem; color: #cbd5e1;">कंपनी का आधिकारिक पता (Registered Office Address)</label>
                <input type="text" class="admin-input" style="width: 100%;" value="${escapeHtml(s.official_address || '')}" oninput="window.updateCatalogSetting('official_address', this.value)" placeholder="उदा. Netsurf Communications Pvt. Ltd., Baner, Pune - 411045" />
              </div>
            </div>

            <div>
              <label class="admin-label" style="font-size: 0.76rem; color: #f87171;">वैधानिक एवं सुरक्षा अस्वीकरण (Legal Disclaimer)*</label>
              <textarea class="admin-textarea" rows="3" style="width: 100%; font-size: 0.8rem; line-height: 1.45; color: #cbd5e1;" oninput="window.updateCatalogSetting('legal_disclaimer', this.value)" placeholder="आरोग्यम भारत व वितरक की सुरक्षा हेतु लीगल अस्वीकरण">${escapeHtml(s.legal_disclaimer || '')}</textarea>
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; align-items: center; gap: 10px;">
            <button type="button" onclick="window.saveMasterProducts()" class="admin-button small-button" style="background: linear-gradient(135deg, #10b981, #059669); color: #fff; font-weight: 800; padding: 7px 16px; border-radius: 8px; font-size: 0.82rem;">
              💾 कैटलॉग सेटिंग्स अभी सेव करें (Live Save)
            </button>
          </div>
        </div>
      ` : ''}
    `;
  }

  function renderMasterProductsList() {
    const wrap = document.getElementById('master-products-list-container');
    const countBadge = document.getElementById('mpm-total-count-badge');
    if (!wrap) return;

    const filtered = masterProducts.map((p, idx) => ({ ...p, _idx: idx })).filter(p => {
      if (mpmActiveCatFilter !== 'all' && p.category !== mpmActiveCatFilter) return false;
      if (mpmActiveSubFilter !== 'all' && p.subcategory !== mpmActiveSubFilter) return false;
      if (mpmSearchQuery) {
        const q = mpmSearchQuery.toLowerCase();
        const str = `${p.name || ''} ${p.category_label || ''} ${p.subcategory_label || ''} ${p.description || ''} ${p.ingredients || ''}`.toLowerCase();
        if (!str.includes(q)) return false;
      }
      return true;
    });

    if (countBadge) {
      countBadge.textContent = `${filtered.length} / ${masterProducts.length} उत्पाद`;
    }

    if (filtered.length === 0) {
      wrap.innerHTML = `
        <div style="text-align: center; padding: 40px; background: #0f172a; border-radius: 10px; border: 1px dashed #334155; color: #94a3b8;">
          <span style="font-size: 2rem; display: block; margin-bottom: 8px;">🔍</span>
          <strong>कोई उत्पाद नहीं मिला</strong>
          <p style="font-size: 0.8rem; margin: 4px 0 12px 0;">फ़िल्टर बदलें या ऊपर दिए गए '+ नया उत्पाद जोड़ें' बटन से नया उत्पाद जोड़ें।</p>
          <button type="button" onclick="window.setMpmCatFilter('all')" class="admin-button small-button" style="background: #10b981; color: #fff;">
            सभी उत्पाद देखें
          </button>
        </div>
      `;
      return;
    }

    wrap.innerHTML = filtered.map(p => {
      const idx = p._idx;
      const isExpanded = mpmExpandedIdx === idx;
      const currentCat = masterCategories.find(c => c.id === p.category);
      const availableSubs = currentCat ? (currentCat.subcategories || []) : [];

      const mrp = parseInt(p.mrp, 10) || 0;
      const discountPct = parseInt(p.discount_pct, 10) || 0;
      const offerPrice = p.discounted_price || (discountPct ? Math.round(mrp * (1 - discountPct / 100)) : mrp);
      let cachedUpload = null;
      try {
        const off = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        if (p.image && off[p.image]) cachedUpload = off[p.image];
        if (!cachedUpload && p.name) {
          const matchKey = Object.keys(off).find(k => k.toLowerCase().includes(p.name.trim().toLowerCase().replace(/[^a-z0-9]/gi, '-')));
          if (matchKey) cachedUpload = off[matchKey];
        }
      } catch (e) {}
      const imgSrc = p.image_preview || cachedUpload || p.image || '/images/logo/logo.png';

      return `
        <div style="background: #0f172a; border: 1.5px solid ${isExpanded ? '#10b981' : '#334155'}; border-radius: 12px; overflow: hidden; transition: all 0.2s; box-shadow: ${isExpanded ? '0 4px 16px rgba(16,185,129,0.2)' : 'none'};">
          <!-- Card Compact Header Bar (Mobile Optimized with Large Touch Targets) -->
          <div onclick="window.toggleMpmCard(${idx})" style="padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; cursor: pointer; background: ${isExpanded ? 'rgba(16,185,129,0.1)' : 'transparent'}; border-bottom: ${isExpanded ? '1px solid #1e293b' : 'none'}; flex-wrap: wrap; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1;">
              <div style="width: 52px; height: 52px; border-radius: 10px; border: 1.5px solid #334155; overflow: hidden; background: #070d19; display: flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">
                <img id="mpm_card_thumb_${idx}" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(p.name)}" data-img="${escapeHtml(p.image||'')}" style="width: 100%; height: 100%; object-fit: contain; padding: 2px;" onerror="try{let off=JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS')||'{}'); let k=this.getAttribute('data-img'); if(k && off[k]){this.src=off[k];}else{this.src='/images/logo/logo.png';}}catch(_){this.src='/images/logo/logo.png';}">
              </div>
              <div style="min-width: 0; flex: 1;">
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                  <strong style="color: #ffffff; font-size: 0.98rem; font-weight: 800; line-height: 1.3;">${escapeHtml(p.name)}</strong>
                  <span style="font-size: 0.68rem; background: #064e3b; color: #6ee7b7; padding: 2px 8px; border-radius: 8px; font-weight: 700;">
                    ${escapeHtml(p.category_label || p.category)}
                  </span>
                  ${p.badge ? `
                    <span style="font-size: 0.68rem; background: rgba(245,158,11,0.2); color: #fbbf24; padding: 2px 6px; border-radius: 6px; font-weight: 700;">
                      ${escapeHtml(p.badge)}
                    </span>
                  ` : ''}
                </div>
                <div style="display: flex; gap: 8px; font-size: 0.78rem; color: #94a3b8; margin-top: 4px; align-items: center; flex-wrap: wrap;">
                  <span style="color: #34d399; font-size: 0.95rem; font-weight: 900;">₹${offerPrice}</span>
                  ${mrp > offerPrice ? `<span style="text-decoration: line-through; color: #64748b; font-size: 0.75rem;">₹${mrp}</span>` : ''}
                  ${discountPct > 0 ? `<span style="color: #f87171; font-weight: 800; font-size: 0.72rem; background: rgba(239,68,68,0.15); padding: 1px 6px; border-radius: 4px;">-${discountPct}%</span>` : ''}
                  ${p.pack_size ? `<span style="background: rgba(2,132,199,0.2); color: #38bdf8; padding: 1px 7px; border-radius: 6px; font-weight: 700; border: 1px solid rgba(56,189,248,0.3); font-size: 0.72rem;">📦 ${escapeHtml(p.pack_size)}</span>` : ''}
                  ${Array.isArray(p.applicable_pages) && p.applicable_pages.length > 0 ? `<span style="background: rgba(168,85,247,0.2); color: #c084fc; padding: 1px 7px; border-radius: 6px; font-weight: 700; font-size: 0.7rem; border: 1px solid rgba(168,85,247,0.3);">📍 ${p.applicable_pages.length} पेजों पर एक्टिव</span>` : ''}
                </div>
              </div>
            </div>

            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;" onclick="event.stopPropagation()">
              <button type="button" onclick="window.saveSingleMpmProduct(${idx})" class="admin-button" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; border: none; font-size: 0.76rem; padding: 6px 12px; font-weight: 800; border-radius: 8px; box-shadow: 0 2px 8px rgba(16,185,129,0.35); display: inline-flex; align-items: center; gap: 4px; cursor: pointer;" title="इस उत्पाद को अभी सुरक्षित करें">
                <span>💾</span> <span>सेव</span>
              </button>
              <button type="button" onclick="window.duplicateMpmProduct(${idx})" class="admin-button small-button" style="background: rgba(59,130,246,0.18); color: #60a5fa; border: 1px solid #3b82f640; font-size: 0.74rem; padding: 6px 9px; border-radius: 6px;" title="डुप्लीकेट कॉपी बनाएं">
                📋
              </button>
              <button type="button" onclick="window.deleteMpmProduct(${idx})" class="admin-button small-button" style="background: rgba(239,68,68,0.18); color: #f87171; border: 1px solid #ef444440; font-size: 0.74rem; padding: 6px 9px; border-radius: 6px;" title="उत्पाद हटाएं">
                🗑️
              </button>
              <button type="button" onclick="window.toggleMpmCard(${idx})" class="admin-button small-button" style="background: #1e293b; color: #cbd5e1; font-size: 0.76rem; padding: 6px 10px; border-radius: 6px; font-weight: 700;">
                ${isExpanded ? '▲ बंद करें' : '✏️ एडिट करें'}
              </button>
            </div>
          </div>

          <!-- Expanded Full Edit Form -->
          ${isExpanded ? `
            <div style="padding: 16px; background: #0b1120; border-top: 1px solid #1e293b; display: flex; flex-direction: column; gap: 14px;">
              
              <!-- Row 1: Name, Category, Sub-Category, Badge -->
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">उत्पाद का नाम (Product Name)*</label>
                  <input type="text" value="${escapeHtml(p.name || '')}" oninput="window.updateMpmProductField(${idx}, 'name', this.value)" class="admin-input" style="width: 100%;" />
                </div>
                <div>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                    <label class="admin-label" style="font-size: 0.78rem; margin: 0;">मुख्य कैटेगरी (Category)</label>
                    <a href="javascript:void(0)" onclick="window.addMpmCategory()" style="font-size: 0.72rem; color: #a78bfa; text-decoration: underline;">+ नई</a>
                  </div>
                  <select onchange="window.updateMpmProductCategory(${idx}, this.value)" class="admin-select" style="width: 100%;">
                    ${masterCategories.map(c => `
                      <option value="${c.id}" ${p.category === c.id ? 'selected' : ''}>${c.name}</option>
                    `).join('')}
                  </select>
                </div>
                <div>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                    <label class="admin-label" style="font-size: 0.78rem; margin: 0;">सब-कैटेगरी (Sub-Category)</label>
                    <a href="javascript:void(0)" onclick="window.addMpmSubcategory('${p.category}')" style="font-size: 0.72rem; color: #38bdf8; text-decoration: underline;">+ नई</a>
                  </div>
                  <select onchange="window.updateMpmProductSubcategory(${idx}, this.value)" class="admin-select" style="width: 100%;">
                    <option value="">-- सब-कैटेगरी चुनें --</option>
                    ${availableSubs.map(s => `
                      <option value="${s.id}" ${p.subcategory === s.id ? 'selected' : ''}>${s.name}</option>
                    `).join('')}
                  </select>
                </div>
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">हाईलाइट बैज (Badge Text)</label>
                  <input type="text" value="${escapeHtml(p.badge || '')}" oninput="window.updateMpmProductField(${idx}, 'badge', this.value)" class="admin-input" placeholder="उदा. 🌱 100% जैविक, Best Seller" style="width: 100%;" />
                </div>
              </div>

              <!-- Row 1.5: Pack Size, Filter Tags & Target Landing Pages (Folder Accordion Dropdowns) -->
              <div style="background: rgba(15,23,42,0.95); border: 1.5px solid #1e293b; border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 12px;">
                <!-- Pack Size Field -->
                <div>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
                    <label class="admin-label" style="font-size: 0.78rem; margin: 0; color: #38bdf8; font-weight: 800;">📦 पैकिंग / मात्रा (Pack Size & Quantity)*</label>
                    <span style="font-size: 0.7rem; color: #94a3b8;">क्विक पिल दबाएं या सीधा लिखें</span>
                  </div>
                  <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                    <input type="text" id="mpm_pack_size_${idx}" value="${escapeHtml(p.pack_size || '')}" oninput="window.updateMpmProductField(${idx}, 'pack_size', this.value)" class="admin-input" placeholder="उदा. 250 ml, 500 gm, 1 kg, 30 कैप्सूल" style="flex: 1; min-width: 170px; font-weight: 700; color: #38bdf8;" />
                    <div style="display: flex; gap: 4px; flex-wrap: wrap;">
                      ${['100 ml', '250 ml', '500 ml', '1 Ltr', '20 gm', '100 gm', '200 gm', '400 gm', '500 gm', '1 kg', '30 कैप्सूल', '60 गोलियां', '1 पीस'].map(q => `
                        <button type="button" onclick="window.setMpmProductPackSize(${idx}, '${q}')" class="admin-button small-button" style="padding: 4px 8px; font-size: 0.72rem; background: ${p.pack_size === q ? '#0284c7' : '#1e293b'}; color: ${p.pack_size === q ? '#fff' : '#cbd5e1'}; border: 1px solid ${p.pack_size === q ? '#38bdf8' : '#334155'}; font-weight: 700;">
                          ${q}
                        </button>
                      `).join('')}
                    </div>
                  </div>
                </div>

                <!-- 1. PROBLEM / CROP / ANIMAL TAGS FOLDER DROPDOWN (Category Smart Filter) -->
                <details style="background: #070d19; border: 1.5px solid #f59e0b50; border-radius: 10px; padding: 8px 12px; transition: all 0.2s ease;">
                  <summary style="cursor: pointer; font-size: 0.8rem; font-weight: 800; color: #fbbf24; display: flex; justify-content: space-between; align-items: center; user-select: none;">
                    <span style="display: flex; align-items: center; gap: 6px;">
                      <span>🩺</span> <span>संबंधित बीमारी, फसल व पशु टैग्स (Problem Tags)</span>
                      <span id="mpm_tags_badge_${idx}" style="font-size: 0.72rem; background: rgba(245,158,11,0.2); color: #fde047; padding: 2px 7px; border-radius: 10px; font-weight: 700;">
                        ${(p.problem_tags || []).length} चयनित
                      </span>
                    </span>
                    <span style="font-size: 0.74rem; color: #94a3b8;">▼ फोल्डर खोलें / बंद करें</span>
                  </summary>
                  <div style="margin-top: 10px; padding-top: 8px; border-top: 1px dashed #334155; display: flex; flex-direction: column; gap: 8px;">
                    <span style="font-size: 0.72rem; color: #cbd5e1;">कैटेगरी (${p.category}) के आधार पर फिल्टर किए गए टैग्स (क्लिक करके चेक/अनचेक करें):</span>
                    <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                      ${AVAILABLE_PROBLEM_TAGS.filter(t => {
                        if (p.category === 'agri') return t.id.startsWith('agri_') || t.id.startsWith('crop_');
                        if (p.category === 'cattle') return t.id.startsWith('cattle_') || t.id.startsWith('aqua_') || t.id.startsWith('poultry_') || t.id.startsWith('goat_');
                        if (p.category === 'health') return !t.id.startsWith('agri_') && !t.id.startsWith('crop_') && !t.id.startsWith('cattle_') && !t.id.startsWith('aqua_') && !t.id.startsWith('poultry_') && !t.id.startsWith('goat_');
                        return true;
                      }).map(t => {
                        const isChecked = Array.isArray(p.problem_tags) && p.problem_tags.includes(t.id);
                        return `
                          <button type="button" onclick="window.toggleMpmProductTag(${idx}, '${t.id}', this)" style="cursor: pointer; padding: 5px 12px; border-radius: 8px; font-size: 0.74rem; font-weight: 700; border: 1.5px solid ${isChecked ? '#f59e0b' : '#334155'}; background: ${isChecked ? 'rgba(245,158,11,0.3)' : '#0d1527'}; color: ${isChecked ? '#fef08a' : '#94a3b8'}; display: inline-flex; align-items: center; gap: 6px; transition: all 0.15s ease;">
                            <span>${isChecked ? '☑️' : '⬜'}</span> <span>${t.label}</span>
                          </button>
                        `;
                      }).join('')}
                    </div>
                  </div>
                </details>

                <!-- 2. TARGET LANDING PAGES FOLDER DROPDOWN (Health 13, Agri 7, Pashu 5, Core 2) -->
                <details style="background: #070d19; border: 1.5px solid #a855f750; border-radius: 10px; padding: 8px 12px; transition: all 0.2s ease;">
                  <summary style="cursor: pointer; font-size: 0.8rem; font-weight: 800; color: #c084fc; display: flex; justify-content: space-between; align-items: center; user-select: none;">
                    <span style="display: flex; align-items: center; gap: 6px;">
                      <span>🎯</span> <span>कहाँ-कहाँ प्रदर्शित करें? (Landing Pages Targeting)</span>
                      <span id="mpm_pages_badge_${idx}" style="font-size: 0.72rem; background: rgba(168,85,247,0.25); color: #e9d5ff; padding: 2px 7px; border-radius: 10px; font-weight: 700;">
                        ${(p.applicable_pages || []).length} पेज एक्टिव
                      </span>
                    </span>
                    <span style="font-size: 0.74rem; color: #94a3b8;">▼ फोल्डर खोलें / बंद करें</span>
                  </summary>
                  <div style="margin-top: 10px; padding-top: 8px; border-top: 1px dashed #334155; display: flex; flex-direction: column; gap: 10px;">
                    <span style="font-size: 0.72rem; color: #cbd5e1;">नीचे दिए गए 25 लैंडिंग पेजों में से चुनें जहाँ इस उत्पाद को दिखाना है:</span>
                    
                    <!-- Grouped Display by Category for Easy Selection -->
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                      ${['Health', 'Agri', 'Pashu', 'Core'].map(grp => {
                        const grpPages = ALLOWED_LANDING_PAGES.filter(pg => pg.group === grp);
                        if (grpPages.length === 0) return '';
                        const grpTitle = ({
                          Health: '❤️ स्वास्थ्य (Health - 13 पेजेस)',
                          Agri: '🌱 कृषि (Agriculture - 7 पेजेस)',
                          Pashu: '🐄 पशु पालन (Livestock - 5 पेजेस)',
                          Core: '🏠 कोर व कैटलॉग (Home & Catalog - 2 पेजेस)'
                        })[grp] || grp;

                        return `
                          <div style="background: rgba(30,41,59,0.4); padding: 8px 10px; border-radius: 8px; border: 1px solid #1e293b;">
                            <strong style="font-size: 0.72rem; color: #38bdf8; display: block; margin-bottom: 6px;">${grpTitle}</strong>
                            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                              ${grpPages.map(pg => {
                                const isSelected = Array.isArray(p.applicable_pages) && p.applicable_pages.includes(pg.slug);
                                return `
                                  <button type="button" onclick="window.toggleMpmProductPage(${idx}, '${pg.slug}', this)" style="cursor: pointer; padding: 5px 10px; border-radius: 6px; font-size: 0.72rem; font-weight: 700; border: 1.5px solid ${isSelected ? '#a855f7' : '#334155'}; background: ${isSelected ? 'rgba(168,85,247,0.3)' : '#070d19'}; color: ${isSelected ? '#f3e8ff' : '#94a3b8'}; display: inline-flex; align-items: center; gap: 5px; transition: all 0.15s ease;">
                                    <span>${isSelected ? '☑️' : '⬜'}</span> <span>${pg.label}</span>
                                  </button>
                                `;
                              }).join('')}
                            </div>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  </div>
                </details>
              </div>

              <!-- Row 2: MRP, Discount %, Offer Price, Photo & Upload -->
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; align-items: start;">
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">MRP (अधिकतम खुदरा मूल्य ₹)*</label>
                  <input type="number" value="${p.mrp || 0}" oninput="window.updateMpmProductPrice(${idx}, 'mrp', this.value)" class="admin-input" style="width: 100%; font-weight: 700;" />
                </div>
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">छूट प्रतिशत (Discount %)</label>
                  <input type="number" min="0" max="100" value="${p.discount_pct || 0}" oninput="window.updateMpmProductPrice(${idx}, 'discount_pct', this.value)" class="admin-input" style="width: 100%; font-weight: 700; color: #f87171;" />
                </div>
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">ऑफर / डिस्काउंटेड मूल्य (₹)*</label>
                  <input type="number" id="mpm_offer_price_${idx}" value="${offerPrice}" oninput="window.updateMpmProductField(${idx}, 'discounted_price', parseFloat(this.value)||0)" class="admin-input" style="width: 100%; font-weight: 800; color: #34d399;" />
                </div>
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">उत्पाद फोटो (WebP Image)</label>
                  <div style="display: flex; gap: 6px; align-items: center;">
                    <input type="text" id="mpm_img_path_${idx}" value="${escapeHtml(p.image || '')}" oninput="window.updateMpmProductField(${idx}, 'image', this.value)" class="admin-input" style="flex: 1; padding: 6px 8px; font-size: 0.76rem;" placeholder="/images/products/..." />
                    <label class="admin-button small-button" style="background: #10b981; color: #fff; cursor: pointer; padding: 6px 10px; margin: 0; font-size: 0.75rem; white-space: nowrap;">
                      📁 अपलोड
                      <input type="file" accept="image/*" style="display: none;" onchange="window.handleMpmProductImageUpload(${idx}, this)">
                    </label>
                  </div>
                  ${imgSrc ? `
                    <div style="margin-top: 6px; display: flex; align-items: center; gap: 8px;">
                      <img id="mpm_img_preview_${idx}" src="${escapeHtml(imgSrc)}" alt="Preview" data-img="${escapeHtml(p.image||'')}" style="height: 38px; width: 38px; border-radius: 6px; object-fit: contain; border: 1px solid #334155; background: #070d19;" onerror="try{let off=JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS')||'{}'); let k=this.getAttribute('data-img'); if(k && off[k]){this.src=off[k];}else{this.src='/images/logo/logo.png';}}catch(_){this.src='/images/logo/logo.png';}" />
                      <span id="mpm_img_status_${idx}" style="font-size: 0.7rem; color: #86efac;">${(p.image_preview || cachedUpload) ? '✓ एक्टिव फोटो (WebP)' : '✓ एक्टिव फोटो'}</span>
                    </div>
                  ` : ''}
                </div>
              </div>

              <!-- Row 2B: Multi-Image Animated Slider Gallery (Optional) -->
              <div style="background: rgba(15,23,42,0.75); border: 1px dashed #334155; border-radius: 10px; padding: 10px 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px;">
                  <div>
                    <label class="admin-label" style="font-size: 0.78rem; color: #38bdf8; margin: 0;">🖼️ अतिरिक्त स्लाइडर फोटो (Multi-Image Gallery - वैकल्पिक)</label>
                    <span style="display: block; font-size: 0.7rem; color: #94a3b8;">2+ फोटो होने पर वेबसाइट कार्ड और पॉपअप में अपने-आप एनिमेटेड स्लाइडर चलेगा; 1 फोटो होने पर स्लाइडर नहीं दिखेगा।</span>
                  </div>
                  <label class="admin-button small-button" style="background: #0284c7; color: #fff; cursor: pointer; padding: 6px 12px; margin: 0; font-size: 0.75rem; white-space: nowrap;">
                    ➕ गैलरी फोटो जोड़ें (1 या अधिक)
                    <input type="file" accept="image/*" multiple style="display: none;" onchange="window.handleMpmGalleryImagesUpload(${idx}, this)">
                  </label>
                </div>
                <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
                  ${(Array.isArray(p.gallery_images) ? p.gallery_images : []).map((gUrl, gIdx) => {
                    const cachedG = (() => { try { const off = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}'); return off[gUrl] || ''; } catch(e) { return ''; } })();
                    const gSrc = cachedG || gUrl;
                    return `
                      <div style="position: relative; width: 62px; height: 62px; border-radius: 8px; background: #070d19; border: 1px solid #475569; overflow: hidden; display: flex; align-items: center; justify-content: center;">
                        <img src="${escapeHtml(gSrc)}" alt="Gallery ${gIdx + 1}" style="max-width: 100%; max-height: 100%; object-fit: contain;" onerror="this.src='/images/logo/logo.png';" />
                        <button type="button" onclick="window.removeMpmGalleryImage(${idx}, ${gIdx})" title="हटाएं" style="position: absolute; top: 2px; right: 2px; width: 18px; height: 18px; border-radius: 50%; border: none; background: #dc2626; color: #fff; font-size: 0.65rem; font-weight: 900; cursor: pointer; line-height: 1; padding: 0;">✕</button>
                      </div>
                    `;
                  }).join('')}
                  <div style="display: flex; gap: 6px; flex: 1; min-width: 210px;">
                    <input type="text" id="mpm_gallery_url_input_${idx}" class="admin-input" placeholder="/images/products/extra.webp या URL जोड़ें..." style="flex: 1; font-size: 0.75rem; padding: 6px 8px;" />
                    <button type="button" onclick="window.addMpmGalleryUrl(${idx})" class="admin-button small-button" style="background: #334155; color: #fff; padding: 6px 10px; font-size: 0.74rem; white-space: nowrap;">+ URL जोड़ें</button>
                  </div>
                </div>
              </div>

              <!-- Row 3: Description & Ingredients -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">उत्पाद विवरण / क्या काम करता है (Description)</label>
                  <textarea rows="3" oninput="window.updateMpmProductField(${idx}, 'description', this.value)" class="admin-textarea" placeholder="उत्पाद का विस्तृत कार्य व लाभ..." style="width: 100%; font-size: 0.8rem;">${escapeHtml(p.description || '')}</textarea>
                </div>
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">मुख्य घटक / सक्रिय तत्व (Ingredients)*</label>
                  <textarea rows="3" oninput="window.updateMpmProductField(${idx}, 'ingredients', this.value)" class="admin-textarea" placeholder="अमीनो एसिड्स, सीवीड अर्क, साइटोकाइनिन, विटामिन्स..." style="width: 100%; font-size: 0.8rem;">${escapeHtml(p.ingredients || '')}</textarea>
                </div>
              </div>

              <!-- Row 4: Dosage/Usage & Precautions -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">उपयोग विधि व खुराक (Usage & Dosage)*</label>
                  <textarea rows="3" oninput="window.updateMpmProductField(${idx}, 'dose', this.value)" class="admin-textarea" placeholder="20-25ml प्रति 15 लीटर पंप, सुबह या शाम के समय छिड़कें..." style="width: 100%; font-size: 0.8rem;">${escapeHtml(p.dose || '')}</textarea>
                </div>
                <div>
                  <label class="admin-label" style="font-size: 0.78rem;">सावधानियां / क्या न करें (Precautions & Sawdhani)*</label>
                  <textarea rows="3" oninput="window.updateMpmProductField(${idx}, 'precautions', this.value)" class="admin-textarea" placeholder="कड़ी धूप में छिड़काव न करें। बच्चों की पहुंच से दूर और ठंडी जगह पर रखें..." style="width: 100%; font-size: 0.8rem;">${escapeHtml(p.precautions || '')}</textarea>
                </div>
              </div>

              <!-- Row 5: DEDICATED SINGLE PRODUCT SAVE ACTION BAR -->
              <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(15,23,42,0.95); border: 1.5px solid #10b98150; padding: 12px 16px; border-radius: 10px; flex-wrap: wrap; gap: 10px;">
                <div>
                  <strong style="color: #34d399; font-size: 0.88rem; display: block;">💾 एकल उत्पाद त्वरित सुरक्षा (Save This Product)</strong>
                  <span style="font-size: 0.74rem; color: #94a3b8;">केवल इसी उत्पाद में किए गए बदलाव तुरंत सर्वर व सभी पेजों पर लाइव हो जाएंगे।</span>
                </div>
                <button type="button" onclick="window.saveSingleMpmProduct(${idx})" class="admin-button" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; font-weight: 900; font-size: 0.85rem; padding: 8px 22px; border-radius: 8px; border: none; cursor: pointer; box-shadow: 0 4px 14px rgba(16,185,129,0.4); display: inline-flex; align-items: center; gap: 6px;">
                  <span>💾</span> <span>इस उत्पाद को अभी सेव करें</span>
                </button>
              </div>

            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  // Window Handlers for MPM
  window.setMpmCatFilter = function(catId) {
    mpmActiveCatFilter = catId;
    mpmActiveSubFilter = 'all';
    renderMpmFilters();
    renderMasterProductsList();
  };

  window.toggleMpmCard = function(idx) {
    mpmExpandedIdx = mpmExpandedIdx === idx ? null : idx;
    renderMasterProductsList();
  };

  // Dedicated 1-Click Single Product Save Handler
  window.saveSingleMpmProduct = async function(idx) {
    if (!masterProducts[idx]) return;
    const prod = masterProducts[idx];
    const prodName = prod.name || 'उत्पाद';
    showToast(`⏳ '${prodName}' सुरक्षित हो रहा है...`, 'info');

    // Immediately collapse the card so user gets instant visual feedback!
    mpmExpandedIdx = null;
    renderMasterProductsList();

    // 1. Sync product image & gallery images if newly uploaded or in offline store
    const imgsToSync = [];
    if (prod.image && prod.image.startsWith('/images/products/')) imgsToSync.push({ path: prod.image, preview: prod.image_preview });
    if (Array.isArray(prod.gallery_images)) {
      prod.gallery_images.forEach(g => {
        if (g && g.startsWith('/images/products/')) imgsToSync.push({ path: g, preview: '' });
      });
    }
    for (const item of imgsToSync) {
      try {
        const off = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        const imgData = item.preview || off[item.path];
        if (imgData && imgData.startsWith('data:')) {
          const base64 = imgData.replace(/^data:[^;]+;base64,/, '');
          await syncAssetToGitHub(item.path, base64);
        }
      } catch (e) {}
    }

    // Preserve offline upload in local storage
    if (prod.image_preview && prod.image) {
      try {
        const off = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        off[prod.image] = prod.image_preview;
        localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(off));
      } catch (e) {}
    }

    // Clean single product
    const cleanProd = { ...prod };
    delete cleanProd.image_preview;
    delete cleanProd.gallery_previews;
    delete cleanProd._idx;
    if (Array.isArray(cleanProd.gallery_images)) {
      cleanProd.gallery_images = cleanProd.gallery_images.map(u => String(u || '').trim()).filter(Boolean);
      if (cleanProd.gallery_images.length === 0) delete cleanProd.gallery_images;
    }
    masterProducts[idx] = cleanProd;

    // Clean master products list
    const cleanProducts = masterProducts.map(p => {
      const copy = { ...p };
      delete copy.image_preview;
      delete copy.gallery_previews;
      delete copy._idx;
      if (Array.isArray(copy.gallery_images)) {
        copy.gallery_images = copy.gallery_images.map(u => String(u || '').trim()).filter(Boolean);
        if (copy.gallery_images.length === 0) delete copy.gallery_images;
      }
      return copy;
    });

    const masterPayload = {
      version: "2026.3",
      updated_at: new Date().toISOString(),
      total_products: cleanProducts.length,
      categories: masterCategories,
      catalog_settings: masterCatalogSettings,
      products: cleanProducts
    };

    const jsonStr = JSON.stringify(masterPayload, null, 2);
    try {
      localStorage.setItem('aim_netsurf_products_master', jsonStr);
    } catch (e) {}

    let phpSaved = false;
    try {
      const phpRes = await fetch('/api/save_netsurf_products.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_single_product',
          product: cleanProd,
          products: cleanProducts,
          categories: masterCategories,
          catalog_settings: masterCatalogSettings
        })
      });
      const phpData = await phpRes.json().catch(() => ({}));
      if (phpRes.ok && phpData.success) {
        phpSaved = true;
      }
    } catch (e) {}

    // Local Disk Sync (port 5505)
    let localOk = false;
    if (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')) {
      try {
        const locRes = await fetch('http://127.0.0.1:5505', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_config',
            path: 'data/netsurf-products-master.json',
            base64: btoa(unescape(encodeURIComponent(jsonStr)))
          })
        });
        const locData = await locRes.json().catch(() => ({}));
        if (locRes.ok && locData.success) localOk = true;
      } catch (e) {}
    }

    // Remote GitHub Sync fallback
    try {
      const base64Data = btoa(unescape(encodeURIComponent(jsonStr)));
      syncAssetToGitHub('data/netsurf-products-master.json', base64Data);
    } catch (e) {}

    // Cross-page synchronization & target landing page distribution for this specific product
    try {
      let pagesModified = false;
      const targetSlugs = Array.isArray(cleanProd.applicable_pages) ? cleanProd.applicable_pages : [];

      if (Array.isArray(allPages) && allPages.length > 0) {
        allPages.forEach(page => {
          if (!Array.isArray(page.products)) page.products = [];
          const prodIdx = page.products.findIndex(p =>
            (p.id && cleanProd.id && String(p.id).toLowerCase() === String(cleanProd.id).toLowerCase()) ||
            (p.name && cleanProd.name && p.name.trim().toLowerCase() === cleanProd.name.trim().toLowerCase()) ||
            (p.title && cleanProd.name && p.title.trim().toLowerCase() === cleanProd.name.trim().toLowerCase())
          );

          const shouldBeOnPage = targetSlugs.includes(page.slug);

          if (prodIdx >= 0) {
            if (targetSlugs.length > 0 && !shouldBeOnPage && page.slug !== 'netsurf-career' && page.slug !== 'health') {
              // Unlink from this page if user removed the checkbox (protect career and main health hub)
              page.products.splice(prodIdx, 1);
              pagesModified = true;
            } else {
              // Update details in place
              const p = page.products[prodIdx];
              p.id = cleanProd.id;
              p.name = cleanProd.name;
              p.mrp = cleanProd.mrp;
              p.price = cleanProd.discounted_price || cleanProd.mrp;
              p.discount_pct = cleanProd.discount_pct;
              p.pack_size = cleanProd.pack_size || p.pack_size || '';
              p.badge = cleanProd.badge || p.badge;
              p.description = cleanProd.description || p.description;
              if (cleanProd.image && !cleanProd.image.includes('logo.png')) p.image = cleanProd.image;
              if (Array.isArray(cleanProd.gallery_images) && cleanProd.gallery_images.length > 0) p.gallery_images = cleanProd.gallery_images;
              else delete p.gallery_images;
              pagesModified = true;
            }
          } else if (shouldBeOnPage) {
            // Add product into page if target is checked and not yet present
            page.products.push({
              id: cleanProd.id,
              name: cleanProd.name,
              mrp: cleanProd.mrp,
              price: cleanProd.discounted_price || cleanProd.mrp,
              discount_pct: cleanProd.discount_pct || 0,
              pack_size: cleanProd.pack_size || '',
              badge: cleanProd.badge || (cleanProd.category === 'cattle' ? 'आयुर्वेदिक पशु पोषण' : 'प्रमाणित जैविक'),
              description: cleanProd.description || '',
              image: cleanProd.image || '',
              ...(Array.isArray(cleanProd.gallery_images) && cleanProd.gallery_images.length > 0 ? { gallery_images: cleanProd.gallery_images } : {})
            });
            pagesModified = true;
          }
        });
      }
      if (pagesModified) {
        savePagesToStorage();
        fetch('/api/save_site_pages.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_site_pages', sitePages: allPages })
        }).catch(() => null);
        try {
          const b64 = btoa(unescape(encodeURIComponent(JSON.stringify({ sitePages: allPages }, null, 2))));
          syncAssetToGitHub('data/site-pages-config.json', b64);
        } catch (e) {}
      }
    } catch (e) {}

    // Auto-collapse form after saving successfully
    mpmExpandedIdx = null;
    renderMasterProductsList();
    showToast(`✅ '${prodName}' सफलतापूर्वक सुरक्षित व लाइव हो गया!`, 'success');
  };

  window.updateMpmProductField = function(idx, field, val) {
    if (masterProducts[idx]) {
      masterProducts[idx][field] = val;
      if (field === 'image') {
        delete masterProducts[idx].image_preview;
      }
    }
  };

  window.setMpmProductPackSize = function(idx, val) {
    if (masterProducts[idx]) {
      masterProducts[idx].pack_size = val;
      const input = document.getElementById(`mpm_pack_size_${idx}`);
      if (input) input.value = val;
    renderMasterProductsList();
    }
  };

  window.toggleMpmProductPage = function(idx, slug, btnEl) {
    if (!masterProducts[idx]) return;
    if (!Array.isArray(masterProducts[idx].applicable_pages)) {
      masterProducts[idx].applicable_pages = [];
    }
    const pagesList = masterProducts[idx].applicable_pages;
    const pos = pagesList.indexOf(slug);
    let isSelected = false;
    if (pos >= 0) {
      pagesList.splice(pos, 1);
      isSelected = false;
    } else {
      pagesList.push(slug);
      isSelected = true;
    }

    if (btnEl) {
      btnEl.style.border = isSelected ? '1.5px solid #a855f7' : '1.5px solid #334155';
      btnEl.style.background = isSelected ? 'rgba(168,85,247,0.3)' : '#070d19';
      btnEl.style.color = isSelected ? '#f3e8ff' : '#94a3b8';
      const markSpan = btnEl.querySelector('span');
      if (markSpan) markSpan.textContent = isSelected ? '☑️' : '⬜';
      const badge = document.getElementById(`mpm_pages_badge_${idx}`);
      if (badge) badge.textContent = `${pagesList.length} पेज एक्टिव`;
    } else {
    renderMasterProductsList();
    }
  };

  window.toggleMpmProductTag = function(idx, tag, btnEl) {
    if (!masterProducts[idx]) return;
    if (!Array.isArray(masterProducts[idx].problem_tags)) {
      masterProducts[idx].problem_tags = [];
    }
    const tags = masterProducts[idx].problem_tags;
    const pos = tags.indexOf(tag);
    let isChecked = false;
    if (pos >= 0) {
      tags.splice(pos, 1);
      isChecked = false;
    } else {
      tags.push(tag);
      isChecked = true;
    }

    if (btnEl) {
      btnEl.style.border = isChecked ? '1.5px solid #f59e0b' : '1.5px solid #334155';
      btnEl.style.background = isChecked ? 'rgba(245,158,11,0.3)' : '#0d1527';
      btnEl.style.color = isChecked ? '#fef08a' : '#94a3b8';
      const markSpan = btnEl.querySelector('span');
      if (markSpan) markSpan.textContent = isChecked ? '☑️' : '⬜';
      const badge = document.getElementById(`mpm_tags_badge_${idx}`);
      if (badge) badge.textContent = `${tags.length} चयनित`;
    } else {
    renderMasterProductsList();
    }
  };

  window.updateMpmProductPrice = function(idx, field, val) {
    if (masterProducts[idx]) {
      masterProducts[idx][field] = parseFloat(val) || 0;
      const mrp = parseFloat(masterProducts[idx].mrp) || 0;
      const disc = parseFloat(masterProducts[idx].discount_pct) || 0;
      const calcOffer = Math.round(mrp * (1 - disc / 100));
      masterProducts[idx].discounted_price = calcOffer;
      const offerInput = document.getElementById(`mpm_offer_price_${idx}`);
      if (offerInput) offerInput.value = calcOffer;
    }
  };

  window.updateMpmProductCategory = function(idx, catId) {
    if (masterProducts[idx]) {
      masterProducts[idx].category = catId;
      const catObj = masterCategories.find(c => c.id === catId);
      masterProducts[idx].category_label = catObj ? catObj.name.replace(/^[^\w\sऀ-ॿ]+/, '').trim() : catId;
      masterProducts[idx].subcategory = catObj?.subcategories?.[0]?.id || '';
      masterProducts[idx].subcategory_label = catObj?.subcategories?.[0]?.name || '';
    renderMasterProductsList();
    }
  };

  window.updateMpmProductSubcategory = function(idx, subId) {
    if (masterProducts[idx]) {
      masterProducts[idx].subcategory = subId;
      const catObj = masterCategories.find(c => c.id === masterProducts[idx].category);
      const subObj = catObj?.subcategories?.find(s => s.id === subId);
      masterProducts[idx].subcategory_label = subObj ? subObj.name : '';
    }
  };

  window.duplicateMpmProduct = function(idx) {
    if (masterProducts[idx]) {
      const copy = JSON.parse(JSON.stringify(masterProducts[idx]));
      copy.id = 'ns_prod_' + Date.now().toString().slice(-5);
      copy.name = (copy.name || 'उत्पाद') + ' (कॉपी)';
      masterProducts.splice(idx + 1, 0, copy);
      mpmExpandedIdx = idx + 1;
    renderMasterProductsList();
      showToast('📋 उत्पाद की कॉपी बना दी गई!', 'success');
    }
  };

  window.deleteMpmProduct = function(idx) {
    if (masterProducts[idx]) {
      const name = masterProducts[idx].name || 'उत्पाद';
      if (confirm(`क्या आप '${name}' को हटाना चाहते हैं?`)) {
        masterProducts.splice(idx, 1);
        if (mpmExpandedIdx === idx) mpmExpandedIdx = null;
    renderMasterProductsList();
        showToast('🗑️ उत्पाद हटा दिया गया!', 'info');
      }
    }
  };

  window.addMpmCategory = function() {
    const catName = prompt('नई मुख्य कैटेगरी का नाम दर्ज करें (उदा. 👶 बेबी केयर / Baby Care):');
    if (!catName || !catName.trim()) return;
    const cleanName = catName.trim();
    const catId = 'cat_' + Date.now().toString().slice(-4);
    masterCategories.push({
      id: catId,
      name: cleanName,
      subcategories: [
        { id: catId + '_gen', name: 'सामान्य (General)' }
      ]
    });
    mpmActiveCatFilter = catId;
    renderMpmFilters();
    renderMasterProductsList();
    showToast(`✅ नई कैटेगरी '${cleanName}' जोड़ी गई!`, 'success');
  };

  window.addMpmSubcategory = function(prefCatId) {
    let targetCatId = prefCatId;
    if (!targetCatId || targetCatId === 'all') {
      const catOptions = masterCategories.map((c, i) => `${i + 1}. ${c.name}`).join('\n');
      const pick = prompt(`किस कैटेगरी में सब-कैटेगरी जोड़नी है? संख्या चुनें:\n${catOptions}`);
      const pickNum = parseInt(pick, 10);
      if (pickNum >= 1 && pickNum <= masterCategories.length) {
        targetCatId = masterCategories[pickNum - 1].id;
      } else {
        return;
      }
    }
    const catObj = masterCategories.find(c => c.id === targetCatId);
    if (!catObj) return;

    const subName = prompt(`कैटेगरी '${catObj.name}' के लिए नई सब-कैटेगरी का नाम दर्ज करें:`);
    if (!subName || !subName.trim()) return;
    const cleanSub = subName.trim();
    if (!catObj.subcategories) catObj.subcategories = [];
    catObj.subcategories.push({
      id: 'sub_' + Date.now().toString().slice(-4),
      name: cleanSub
    });
    renderMpmFilters();
    renderMasterProductsList();
    showToast(`✅ सब-कैटेगरी '${cleanSub}' जोड़ी गई!`, 'success');
  };

  window.addMpmProduct = function() {
    const firstCat = masterCategories[0] || { id: 'agri', name: 'कृषि बायोफिट', subcategories: [] };
    const firstSub = firstCat.subcategories?.[0] || { id: 'general', name: 'सामान्य' };
    const newProd = {
      id: 'ns_prod_' + Date.now().toString().slice(-5),
      name: 'नया उत्पाद (New Product)',
      category: firstCat.id,
      category_label: firstCat.name,
      subcategory: firstSub.id,
      subcategory_label: firstSub.name,
      badge: '✨ New Launch',
      pack_size: '250 ml',
      problem_tags: [],
      mrp: 600,
      discount_pct: 25,
      discounted_price: 450,
      image: '/images/logo/logo.png',
      description: 'उत्पाद का विस्तृत विवरण व मुख्य लाभ...',
      ingredients: '100% प्राकृतिक व सक्रिय जैविक तत्व',
      dose: 'खुराक व उपयोग विधि...',
      precautions: 'ठंडी व सूखी जगह पर रखें। बच्चों से दूर रखें।'
    };
    masterProducts.unshift(newProd);
    mpmExpandedIdx = 0;
    renderMasterProductsList();
    showToast('✨ नया उत्पाद फॉर्म में जोड़ा गया! विवरण भरें।', 'success');
  };

  window.handleMpmProductImageUpload = async function(idx, inputEl) {
    const file = inputEl.files?.[0];
    if (!file || !masterProducts[idx]) return;
    const prodName = masterProducts[idx].name || 'prod';
    showToast(`⏳ '${prodName}' फोटो प्रोसेस हो रही है (HD WebP)...`, 'info');
    try {
      const { dataUrl } = await compressImageToWebp(file, 85000, 800);
      if (!dataUrl) {
        showToast('❌ फोटो प्रोसेस में त्रुटि', 'error');
        return;
      }
      const cleanPath = generateAssetPath('product', prodName);
      const webpPath = '/' + cleanPath;
      masterProducts[idx].image = webpPath;
      masterProducts[idx].image_preview = dataUrl;

      // 1. Update UI preview in-place instantly
      const imgPreview = document.getElementById(`mpm_img_preview_${idx}`);
      if (imgPreview) imgPreview.src = dataUrl;
      const cardThumb = document.getElementById(`mpm_card_thumb_${idx}`);
      if (cardThumb) cardThumb.src = dataUrl;
      const imgInput = document.getElementById(`mpm_img_path_${idx}`);
      if (imgInput) imgInput.value = webpPath;
      const statusSpan = document.getElementById(`mpm_img_status_${idx}`);
      if (statusSpan) {
        statusSpan.textContent = '⏳ Git / डिस्क पर अपलोड हो रही है...';
        statusSpan.style.color = '#38bdf8';
      }

      // 2. Save to offline uploads store
      try {
        const off = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        off[webpPath] = dataUrl;
        localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(off));
      } catch (e) {}

      // 3. Immediately upload to disk & GitHub so file is live right away
      const base64Data = dataUrl.replace(/^data:[^;]+;base64,/, '');
      const uploadRes = await syncAssetToGitHub(cleanPath, base64Data);

      if (uploadRes && uploadRes.success) {
        if (statusSpan) {
          statusSpan.textContent = '✓ फोटो लाइव व सुरक्षित (HD WebP)';
          statusSpan.style.color = '#4ade80';
        }
        showToast(`✅ '${prodName}' फोटो तुरंत अपलोड व सुरक्षित हो गई!`, 'success');
      } else {
        if (statusSpan) {
          statusSpan.textContent = '✓ ऑफलाइन सुरक्षित (सेव पर अपलोड होगी)';
          statusSpan.style.color = '#fde047';
        }
        showToast('⚠️ फोटो ऑफलाइन सुरक्षित हो गई, सेव दबाने पर पुनः प्रयास होगा।', 'info');
      }
    } catch (e) {
      console.error('[Admin MPM] Upload error:', e);
      showToast('❌ फोटो प्रोसेस में त्रुटि', 'error');
    }
  };

  function persistMpmLocalCache() {
    try {
      const cleanProds = masterProducts.map(p => {
        const copy = { ...p };
        delete copy.image_preview;
        delete copy.gallery_previews;
        delete copy._idx;
        return copy;
      });
      localStorage.setItem('aim_netsurf_products_master', JSON.stringify({
        version: '2026.3',
        updated_at: new Date().toISOString(),
        total_products: cleanProds.length,
        categories: masterCategories,
        catalog_settings: masterCatalogSettings,
        products: cleanProds
      }));
    } catch (e) {}
  }

  window.handleMpmGalleryImagesUpload = async function(idx, inputEl) {
    const files = Array.from(inputEl.files || []);
    if (files.length === 0 || !masterProducts[idx]) return;
    if (!Array.isArray(masterProducts[idx].gallery_images)) {
      masterProducts[idx].gallery_images = [];
    }
    const prodName = masterProducts[idx].name || 'prod';
    showToast(`⏳ ${files.length} अतिरिक्त गैलरी फोटो अपलोड हो रही हैं...`, 'info');
    let uploadedCount = 0;

    for (let fIdx = 0; fIdx < files.length; fIdx++) {
      try {
        const { dataUrl } = await compressImageToWebp(files[fIdx], 85000, 800);
        if (!dataUrl) continue;
        const suffix = `${Date.now().toString().slice(-4)}_${fIdx + 1}`;
        const cleanPath = generateAssetPath('product', `${prodName}_g${suffix}`);
        const webpPath = '/' + cleanPath;
        masterProducts[idx].gallery_images.push(webpPath);

        try {
          const off = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
          off[webpPath] = dataUrl;
          localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(off));
        } catch (e) {}

        const base64Data = dataUrl.replace(/^data:[^;]+;base64,/, '');
        if (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')) {
          try {
            await fetch('http://127.0.0.1:5505', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'upload_asset', path: cleanPath, base64: base64Data })
            });
          } catch (e) {}
        }
        await syncAssetToGitHub(cleanPath, base64Data);
        uploadedCount++;
      } catch (e) {
        console.warn('[Admin MPM] Gallery image upload warning:', e);
      }
    }

    if (uploadedCount > 0) {
      persistMpmLocalCache();
    }
    renderMasterProductsList();
    if (uploadedCount > 0) {
      showToast(`✅ ${uploadedCount} गैलरी फोटो सर्वर/Git पर अपलोड हो गई! अब सेव दबाकर लाइव करें।`, 'success');
    } else {
      showToast('❌ गैलरी फोटो अपलोड नहीं हो सकी।', 'error');
    }
  };

  window.addMpmGalleryUrl = function(idx) {
    if (!masterProducts[idx]) return;
    const inp = document.getElementById(`mpm_gallery_url_input_${idx}`);
    const val = (inp && inp.value || '').trim();
    if (!val) return;
    if (!Array.isArray(masterProducts[idx].gallery_images)) {
      masterProducts[idx].gallery_images = [];
    }
    if (!masterProducts[idx].gallery_images.includes(val)) {
      masterProducts[idx].gallery_images.push(val);
    }
    if (inp) inp.value = '';
    persistMpmLocalCache();
    renderMasterProductsList();
  };

  window.removeMpmGalleryImage = function(idx, gIdx) {
    if (!masterProducts[idx] || !Array.isArray(masterProducts[idx].gallery_images)) return;
    masterProducts[idx].gallery_images.splice(gIdx, 1);
    persistMpmLocalCache();
    renderMasterProductsList();
  };

  window.saveMasterProducts = async function() {
    showToast('⏳ उत्पाद सुरक्षित व Git पर पुश हो रहे हैं...', 'info');

    // Clean products payload: strip temporary image_preview and _idx to avoid bloating JSON & hitting localStorage quota
    const cleanProducts = masterProducts.map(p => {
      const copy = { ...p };
      delete copy.image_preview;
      delete copy.gallery_previews;
      delete copy._idx;
      if (Array.isArray(copy.gallery_images)) {
        copy.gallery_images = copy.gallery_images.map(u => String(u || '').trim()).filter(Boolean);
        if (copy.gallery_images.length === 0) delete copy.gallery_images;
      }
      return copy;
    });

    const masterPayload = {
      version: "2026.3",
      updated_at: new Date().toISOString(),
      total_products: cleanProducts.length,
      categories: masterCategories,
      catalog_settings: masterCatalogSettings,
      products: cleanProducts
    };

    const jsonStr = JSON.stringify(masterPayload, null, 2);
    try {
      localStorage.setItem('aim_netsurf_products_master', jsonStr);
    } catch (e) {
      console.warn('LocalStorage quota warning for master products:', e);
    }

    // 1. Triple-Sync Step A: Dedicated PHP File Writer API (Direct Server Disk Write + Git Push)
    let phpSaved = false;
    try {
      const phpRes = await fetch('/api/save_netsurf_products.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_netsurf_products',
          products: cleanProducts,
          categories: masterCategories,
          catalog_settings: masterCatalogSettings
        })
      });
      const phpData = await phpRes.json().catch(() => ({}));
      if (phpRes.ok && phpData.success) {
        phpSaved = true;
        console.log('[Master Products] PHP API saved successfully:', phpData);
      }
    } catch (e) {
      console.warn('[Master Products] PHP save attempt error:', e);
    }

    // 2. Triple-Sync Step B: Try local disk write via port 5505 (if localhost / 127.0.0.1)
    let localOk = false;
    if (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')) {
      try {
        const locRes = await fetch('http://127.0.0.1:5505', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_config',
            path: 'data/netsurf-products-master.json',
            base64: btoa(unescape(encodeURIComponent(jsonStr)))
          })
        });
        const locData = await locRes.json().catch(() => ({}));
        if (locRes.ok && locData.success) localOk = true;
      } catch (e) {}
    }

    // 3. Push pending product images to GitHub + local disk
    const pendingImgPushes = [];
    try {
      const offStore = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
      for (const prod of masterProducts) {
        const allPaths = [prod.image, ...(Array.isArray(prod.gallery_images) ? prod.gallery_images : [])];
        allPaths.forEach(imgPath => {
          if (!imgPath || imgPath.includes('logo.png')) return;
          const cleanPath = imgPath.replace(/^\//, '');
          const dataUrl = offStore['/' + cleanPath] || offStore[cleanPath] || (imgPath === prod.image ? prod.image_preview : '');
          if (dataUrl && dataUrl.startsWith('data:')) {
            const base64 = dataUrl.split(',')[1];
            if (base64) pendingImgPushes.push({ path: cleanPath, base64 });
          }
        });
      }
    } catch (e) {}

    // Push images to local disk (port 5505) and GitHub
    let imgsPushed = 0;
    for (const { path, base64 } of pendingImgPushes) {
      if (typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')) {
        try {
          await fetch('http://127.0.0.1:5505', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'upload_asset', path, base64 })
          });
        } catch (e) {}
      }
      try {
        await syncAssetToGitHub(path, base64);
        imgsPushed++;
      } catch (e) {}
    }

    if (imgsPushed > 0) {
      showToast(`📸 ${imgsPushed} उत्पाद फोटो Git पर अपलोड हो गई!`, 'info');
    }

    // 4. Triple-Sync Step C: GitHub Serverless Contents API
    let gitOk = false;
    try {
      const base64Data = btoa(unescape(encodeURIComponent(jsonStr)));
      const syncRes = await syncAssetToGitHub('data/netsurf-products-master.json', base64Data);
      if (syncRes.success) gitOk = true;
    } catch (err) {
      console.warn('[Master Products] GitHub sync warning:', err);
    }

    // 5. Cross-Page Dynamic Synchronization: Keep sitePages config products aligned with Master
    try {
      let pagesModified = false;
      if (Array.isArray(allPages) && allPages.length > 0) {
        allPages.forEach(page => {
          if (Array.isArray(page.products) && page.products.length > 0) {
            page.products.forEach(p => {
              const match = cleanProducts.find(m =>
                (m.id && p.id && String(m.id).toLowerCase() === String(p.id).toLowerCase()) ||
                (m.name && p.name && m.name.trim().toLowerCase() === p.name.trim().toLowerCase()) ||
                (m.name && p.title && m.name.trim().toLowerCase() === p.title.trim().toLowerCase())
              );
              if (match) {
                p.id = match.id;
                p.name = match.name;
                p.mrp = match.mrp;
                p.price = match.discounted_price || match.price || match.mrp;
                p.pack_size = match.pack_size || p.pack_size || '';
                p.discount_pct = match.discount_pct;
                p.badge = match.badge || p.badge;
                p.description = match.description || p.description;
                if (match.image && !match.image.includes('logo.png')) p.image = match.image;
                if (Array.isArray(match.gallery_images) && match.gallery_images.length > 0) p.gallery_images = match.gallery_images;
                else delete p.gallery_images;
                pagesModified = true;
              }
            });
          }
        });
      }
      if (pagesModified) {
        fetch('/api/save_site_pages.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_site_pages', sitePages: allPages })
        }).catch(() => null);
      }
    } catch (e) {}

    if (phpSaved || gitOk) {
      showToast(`✅ ${masterProducts.length} उत्पाद व कैटेगरी सर्वर और Git पर सफलतापूर्वक लाइव हो गए!`, 'success');
    } else if (localOk) {
      showToast(`✅ ${masterProducts.length} उत्पाद लोकल डिस्क पर सुरक्षित हो गए!`, 'success');
    } else {
      showToast(`✅ ${masterProducts.length} उत्पाद स्थानीय मेमोरी (LocalStorage) में सुरक्षित हो गए!`, 'success');
    }

    syncMpmWithPresetDropdown();
    // Auto-close studio on save completion so user is not stuck
    setTimeout(() => {
      if (typeof window.closeMpmStudio === 'function') {
        window.closeMpmStudio();
      }
    }, 1200);
  };

  window.exportMasterProductsJson = function() {
    const masterPayload = {
      version: "2026.3",
      updated_at: new Date().toISOString(),
      total_products: masterProducts.length,
      categories: masterCategories,
      catalog_settings: masterCatalogSettings,
      products: masterProducts
    };
    const blob = new Blob([JSON.stringify(masterPayload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `netsurf-products-master-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast('📥 netsurf-products-master.json डाउनलोड हो गया!', 'info');
  };

  // Master Product Manager Modal Toggle Handlers
  const mpmCard = document.getElementById('master-product-manager-card');
  const openMpmBtn = document.getElementById('btn-open-master-product-manager');
  const closeMpmBtn = document.getElementById('btn-close-master-product-card');
  const cancelMpmBtn = document.getElementById('btn-cancel-master-product-card');
  const mpmSearchInput = document.getElementById('mpm-search-input');
  const mpmCatSelect = document.getElementById('mpm-filter-category');
  const mpmSubSelect = document.getElementById('mpm-filter-subcategory');

  function openMpmStudio() {
    if (mpmCard) {
      mpmCard.style.display = 'flex';
      document.body.style.overflow = 'hidden';
      fetchMasterProductsData();
    }
  }

  function closeMpmStudio() {
    if (mpmCard) {
      mpmCard.style.display = 'none';
      document.body.style.overflow = '';
    }
  }

  window.openMpmStudio = openMpmStudio;
  window.closeMpmStudio = closeMpmStudio;

  openMpmBtn?.addEventListener('click', openMpmStudio);
  closeMpmBtn?.addEventListener('click', closeMpmStudio);
  cancelMpmBtn?.addEventListener('click', closeMpmStudio);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mpmCard && mpmCard.style.display !== 'none') {
      closeMpmStudio();
    }
  });

  mpmSearchInput?.addEventListener('input', (e) => {
    mpmSearchQuery = (e.target.value || '').trim();
    renderMasterProductsList();
  });

  mpmCatSelect?.addEventListener('change', (e) => {
    window.setMpmCatFilter(e.target.value);
  });

  mpmSubSelect?.addEventListener('change', (e) => {
    mpmActiveSubFilter = e.target.value;
    renderMasterProductsList();
  });

  window.removeAchieverItem = function(idx) {
    currentAchievers.splice(idx, 1);
    renderAchieversList();
  };

  // Audio Speech Test Listener - with Stop Button & Pulse Animation
  (function() {
    const playBtn = document.getElementById('btn-test-page-audio-speech');
    const stopBtn = document.getElementById('btn-stop-page-audio-speech');
    const labelEl = document.getElementById('pe-audio-btn-label');

    function setAudioPlaying(isPlaying) {
      if (!playBtn || !stopBtn) return;
      if (isPlaying) {
        playBtn.style.background = '#6d28d9';
        playBtn.style.animation = 'peAudioPulse 1.2s ease-in-out infinite';
        if (labelEl) labelEl.textContent = 'चल रहा है...';
        stopBtn.style.display = 'inline-flex';
      } else {
        playBtn.style.animation = '';
        playBtn.style.background = '#7c3aed';
        if (labelEl) labelEl.textContent = 'आवाज़ टेस्ट करें';
        stopBtn.style.display = 'none';
      }
    }

    // Inject pulse keyframe CSS
    if (!document.getElementById('pe-audio-pulse-css')) {
      const style = document.createElement('style');
      style.id = 'pe-audio-pulse-css';
      style.textContent = `
        @keyframes peAudioPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(124, 58, 237, 0.7); transform: scale(1); }
          50% { box-shadow: 0 0 0 8px rgba(124, 58, 237, 0); transform: scale(1.04); }
        }
      `;
      document.head.appendChild(style);
    }

    playBtn?.addEventListener('click', () => {
      const text = document.getElementById('pe_input_audio_script')?.value || '';
      if (!text) {
        showToast('⚠️ पहले हिंदी वॉइस स्क्रिप्ट लिखें!', 'error');
        return;
      }
      // If already speaking, cancel
      if (window.speechSynthesis?.speaking) {
        window.speechSynthesis.cancel();
        setAudioPlaying(false);
        showToast('⏹ ऑडियो बंद किया', 'info');
        return;
      }
      const safeText = text.replace(/\{name\}/g, 'किसान भाई');
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const ut = new SpeechSynthesisUtterance(safeText);
        ut.lang = 'hi-IN';
        ut.rate = 0.95;
        const voices = window.speechSynthesis.getVoices();
        const hi = voices.find(v => v.lang.includes('hi') || v.name.toLowerCase().includes('hindi'));
        if (hi) ut.voice = hi;
        ut.onstart = () => setAudioPlaying(true);
        ut.onend = () => { setAudioPlaying(false); showToast('✅ ऑडियो टेस्ट पूरा हुआ!', 'success'); };
        ut.onerror = () => setAudioPlaying(false);
        window.speechSynthesis.speak(ut);
        // Fallback in case onstart doesn't fire (some browsers)
        setTimeout(() => { if (window.speechSynthesis.speaking) setAudioPlaying(true); }, 200);
        showToast('🔊 ऑडियो वॉइस टेस्ट शुरू हो गया...', 'info');
      } else {
        showToast('❌ ब्राउज़र में स्पीच सिंथेसिस उपलब्ध नहीं है', 'error');
      }
    });

    stopBtn?.addEventListener('click', () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setAudioPlaying(false);
      showToast('⏹ ऑडियो बंद किया', 'info');
    });
  })();

  document.getElementById('btn_add_hero_slide')?.addEventListener('click', () => {
    currentSlides.push({
      image: '/images/banners/health-banner.jpeg',
      banner_mode: 'full',
      tag: '✨ नया स्पेशल ऑफर',
      title: 'नया बैनर शीर्षक यहाँ लिखें',
      subtitle: 'बैनर का आकर्षक विवरण और लाभ यहाँ लिखें',
      cta_text: 'अभी देखें',
      cta_link: '#sec-products',
      cta_secondary_text: '',
      cta_secondary_link: ''
    });
    renderHeroSlidesInBuilder();
  });

  document.getElementById('btn_add_health_card')?.addEventListener('click', () => {
    currentHealthDiseases.push({
      id: `DIS00${currentHealthDiseases.length + 1}`,
      name: 'नई स्वास्थ्य समस्या',
      badge: 'आयुर्वेदिक उपचार',
      color: '#3b82f6',
      icon: '🩺',
      image: '/images/banners/health-banner.jpeg',
      symptoms: ['लक्षण 1', 'लक्षण 2'],
      description: 'समस्या का संक्षिप्त विवरण यहाँ लिखें...',
      solution: 'आयुर्वेदिक औषधि व आहार संतुलन तालिका।'
    });
    renderHealthCardsInBuilder();
  });

  document.getElementById('btn_add_crop_card')?.addEventListener('click', () => {
    currentCrops.push({
      id: `CROP00${currentCrops.length + 1}`,
      name: 'नई फसल',
      season: 'खरीफ / रबी',
      image: '/images/banners/agriculture-banner.jpeg',
      badge: 'फसल सुरक्षा',
      color: '#16a34a',
      mainIssues: 'प्रमुख कीट व रोग...',
      solution: 'जैविक व रासायनिक स्प्रे शेड्यूल...'
    });
    renderCropCardsInBuilder();
  });

  document.getElementById('btn_add_pashu_card')?.addEventListener('click', () => {
    currentPashuCards.push({
      id: `PASHU00${currentPashuCards.length + 1}`,
      name: 'नया पशु विषय',
      category: 'पशु पालन',
      icon: '🐄',
      badge: 'दुग्ध वृद्धि',
      image: '/images/banners/pashu-palan-banner.jpg',
      mainIssues: 'पशु में मुख्य समस्याएं...',
      solution: 'मिनरल मिक्सचर व प्राकृतिक आहार फॉर्मूला...'
    });
    renderPashuCardsInBuilder();
  });

  document.getElementById('btn_reset_page_sections_order')?.addEventListener('click', () => {
    currentSectionsOrder = ALL_SECTION_DEFS.map(s => s.key);
    currentHiddenSections = [];
    renderSectionsReorderingList();
    showToast('🔄 सेक्शंस का डिफ़ॉल्ट क्रम बहाल किया गया!', 'info');
  });

  document.getElementById('btn_add_kpi_card')?.addEventListener('click', () => {
    currentKpiCards.push({ icon: 'fa-star', title: 'नया फीचर शीर्षक', desc: 'फीचर का विवरण यहाँ लिखें...' });
    renderKpiCardsInBuilder();
  });

  document.getElementById('btn_add_marketing_card')?.addEventListener('click', () => {
    currentMarketingCards.push({
      book_id: availableBooks[0]?.id || 'BK001',
      tag: '🔥 बेस्टसेलर डील',
      headline: availableBooks[0]?.heading || 'विशेष ई-बुक गाइड',
      desc: 'विशेषज्ञों द्वारा तैयार प्रमाणित मार्गदर्शिका।',
      sales_counter: '1,200+ किसानों ने खरीदा'
    });
    renderMarketingCardsInBuilder();
  });

  document.getElementById('btn_add_page_video')?.addEventListener('click', () => {
    const firstRec = availableTubeRecordings[0] || {};
    const curSlug = (document.getElementById('pe_input_slug')?.value || (typeof editingPageId !== 'undefined' && editingPageId ? editingPageId.replace(/^page_/, '') : '') || 'all').trim();
    currentVideos.push({
      video_id: firstRec.id || '',
      title: firstRec.title || '🎬 AarogyamTube विशेष वीडियो',
      desc: firstRec.description?.substring(0, 100) || '',
      url: firstRec.id ? `/tube.html?vid=${firstRec.id}` : '/tube.html',
      youtube_id: firstRec.youtube_id || '',
      thumbnail: firstRec.thumbnail || '',
      duration: firstRec.duration || '',
      target_page: curSlug || 'all',
      ratio: firstRec.format === 'short_reel' ? '9:16' : '16:9'
    });
    renderVideosInBuilder();
  });

  document.getElementById('btn_add_page_review')?.addEventListener('click', () => {
    currentReviews.push({
      name: 'संतुष्ट पाठक',
      location: 'भारत',
      rating: 5,
      comment: 'बहुत ही उपयोगी व व्यावहारिक पुस्तक है।'
    });
    renderReviewsInBuilder();
  });

  document.getElementById('btn_add_page_faq')?.addEventListener('click', () => {
    currentFaqs.push({ q: 'नया प्रश्न यहाँ लिखें?', a: 'उत्तर यहाँ लिखें।' });
    renderFaqsInBuilder();
  });

  document.getElementById('btn_add_cb_card')?.addEventListener('click', () => {
    currentCbCards.push({
      id: `CB_${Date.now()}`,
      title: 'नई समस्या / रोग शीर्षक',
      badge: '🔬 वैज्ञानिक निदान',
      color: '#2563eb',
      image: '',
      points: ['मुख्य कारण या लक्षण बिंदु 1', 'मुख्य कारण या लक्षण बिंदु 2'],
      remedy: {
        title: 'प्राकृतिक व आयुर्वेदिक उपचार (Herbal Remedy)',
        steps: ['उपचार विधि / उपाय 1', 'उपचार विधि / उपाय 2']
      },
      whatsapp_btn: {
        enabled: true,
        text: '📱 विशेषज्ञ से समाधान पूछें'
      }
    });
    renderCbCardsInBuilder();
  });

  let netsurfMasterCatalog = [];
  async function loadNetsurfMasterCatalog() {
    try {
      const res = await fetch('/data/netsurf-products-master.json?v=' + Date.now());
      if (res.ok) {
        const data = await res.json();
        netsurfMasterCatalog = data.products || [];
        const sel = document.getElementById('pe_netsurf_preset_select');
        if (sel && netsurfMasterCatalog.length > 0) {
          sel.innerHTML = '<option value="">⚡ Netsurf मास्टर से चुनें (1-Click Auto-Fill)...</option>' + 
            netsurfMasterCatalog.map(p => `<option value="${p.id}">[${p.category_label}] ${p.name} - ₹${p.mrp} (${p.discount_pct}% छूट)</option>`).join('');
        }
      }
    } catch (e) {
      console.warn('Could not load Netsurf master catalog:', e);
    }
  }
  loadNetsurfMasterCatalog();

  document.getElementById('pe_netsurf_preset_select')?.addEventListener('change', function() {
    const pid = this.value;
    if (!pid) return;
    const p = netsurfMasterCatalog.find(item => item.id === pid);
    if (p) {
      currentProducts.push({
        title: p.name,
        name: p.name,
        description: p.description,
        image: p.image,
        mrp: p.mrp,
        price: p.mrp,
        discount_pct: p.discount_pct || 20,
        dose: p.dose || '',
        badge: p.badge || p.category_label,
        whatsapp_link: 'https://wa.me/917974422572'
      });
      renderProductsInBuilder();
      this.value = '';
      showToast(`✓ "${p.name}" मास्टर से जोड़ा गया! अब आप चाहें तो इमेज बदल सकते हैं।`, 'success');
    }
  });

  document.getElementById('btn_add_product')?.addEventListener('click', () => {
    currentProducts.push({
      title: 'नया उत्पाद (New Product)',
      description: 'उत्पाद के लाभ व उपयोग विधि यहाँ लिखें...',
      image: '',
      mrp: 850,
      discount_pct: 20,
      dose: '2ml / लीटर पानी',
      whatsapp_link: 'https://wa.me/917974422572'
    });
    renderProductsInBuilder();
  });

  document.getElementById('btn_add_page_kpi_section')?.addEventListener('click', () => {
    currentPageKpiSections.push({
      id: `KPI_SEC_${Date.now()}`,
      title: 'नया KPI सेक्शन',
      icon: '✨',
      image: '',
      audio_kpi: '',
      items: ['पहला बिंदु', 'दूसरा बिंदु', 'तीसरा बिंदु']
    });
    renderPageKpiSectionsInBuilder();
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    savePageConfig();
  });

  // -------------------------------------------------------------
  // RENDER DYNAMIC BUILDER SECTIONS
  // -------------------------------------------------------------
  function renderHeroSlidesInBuilder() {
    const wrap = document.getElementById('pe_hero_slides_container');
    if (!wrap) return;

    if (currentSlides.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई स्लाइड बैनर नहीं है। "+ नया स्लाइड बैनर जोड़ें" बटन दबाएं।</div>';
      return;
    }

    const bannerPresets = [
      { val: '/images/banners/agriculture-banner.jpeg', lbl: '🌱 सम्पूर्ण कृषि हब बैनर' },
      { val: '/images/banners/offer-banner-kharif-2026.webp', lbl: '🌾 खरीफ 2026 स्पेशल ऑफर' },
      { val: '/images/banners/kharif-master-guide-2026-hero-banner.webp', lbl: '📖 खरीफ मास्टर गाइड 2026' },
      { val: '/images/banners/ebook-banner.jpeg', lbl: '📚 डिजिटल ई-बुक स्टोर बैनर' },
      { val: '/images/banners/health-banner.jpeg', lbl: '❤️ सम्पूर्ण स्वास्थ्य केंद्र बैनर' },
      { val: '/images/banners/health-diabetes.jpg', lbl: '🩸 मधुमेह / डायबिटीज केयर' },
      { val: '/images/banners/health-joint-care.jpg', lbl: '🦴 जोड़ों का दर्द व गठिया' },
      { val: '/images/banners/health-weight-loss.jpg', lbl: '⚖️ मोटापा व वजन घटाएं' },
      { val: '/images/banners/health-hair-care.jpg', lbl: '💇 बाल झड़ना व डैंड्रफ' },
      { val: '/images/banners/pashu-palan-banner.jpg', lbl: '🐄 पशु पालन व दुग्ध क्रांति' },
      { val: '/images/banners/pashu-cow-care.jpg', lbl: '🐄 गाय-भैंस पोषण व देखभाल' },
      { val: '/images/banners/pashu-goat-care.jpg', lbl: '🐐 बकरी पालन व वजन वृद्धि' },
      { val: '/images/banners/achievers-banner.jpeg', lbl: '🏆 शीर्ष अचीवर्स व सफलता' }
    ];

    wrap.innerHTML = currentSlides.map((slide, idx) => `
      <div style="background: #0f172a; border: 1px solid var(--admin-border); border-radius: 8px; padding: 12px; position: relative;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span style="font-weight: 800; color: #60a5fa; font-size: 0.85rem;">स्लाइड #${idx + 1}</span>
          <button type="button" onclick="window.removeHeroSlide(${idx})" style="background: transparent; border: none; color: #ef4444; cursor: pointer; font-size: 0.8rem; font-weight: 800;">&times; हटाएं</button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px;">
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">बैनर इमेज URL (HD WebP 1600px)</label>
            <input type="text" value="${escapeHtml(slide.image)}" onchange="window.updateHeroSlideField(${idx}, 'image', this.value); window.renderHeroSlidesInBuilder();" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
            <div style="display:flex;gap:4px;margin-top:4px;align-items:center;">
              <input type="file" id="hero_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'hero_slide', ${idx}, 'image')">
              <button type="button" onclick="document.getElementById('hero_file_${idx}').click()" class="admin-button small-button" style="background:#16a34a;color:#fff;padding:3px 8px;font-size:0.72rem;font-weight:800;">
                📁 बैनर अपलोड (HD WebP)
              </button>
              <select onchange="window.updateHeroSlideField(${idx}, 'image', this.value); window.renderHeroSlidesInBuilder();" class="admin-select" style="flex:1; padding: 3px 6px; font-size: 0.72rem;">
                <option value="">-- त्वरित प्रीसेट चुनें --</option>
                ${bannerPresets.map(bp => `<option value="${bp.val}" ${slide.image === bp.val ? 'selected' : ''}>${bp.lbl}</option>`).join('')}
              </select>
            </div>
            ${(slide.image_preview || slide.image) ? `
              <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                <img src="${escapeHtml(getPreviewImgSrc(slide, 'image', '/images/banners/health-banner.jpeg'))}" alt="Preview" style="height:55px; max-width:140px; border-radius:6px; object-fit:cover; border:2px solid #3b82f6; display:block;" onerror="this.src='/images/banners/health-banner.jpeg'" />
                <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${slide.image_preview ? '✓ नया अपलोड (HD Preview)' : '✓ एक्टिव बैनर'}</span>
              </div>
            ` : ''}
          </div>
          <div>
            <label style="font-size: 0.72rem; color: #38bdf8; font-weight: 800; display: block;">🖼️ बैनर डिस्प्ले मोड (Banner Size / Layout)</label>
            <select onchange="window.updateHeroSlideField(${idx}, 'banner_mode', this.value); window.renderHeroSlidesInBuilder();" class="admin-select" style="width: 100%; padding: 5px 8px; font-size: 0.8rem; border-color: #38bdf8;">
              <option value="full" ${(slide.banner_mode === 'full' || !slide.banner_mode) ? 'selected' : ''}>🖼️ फुल चौड़ा पैनोरमिक बैनर (Full Width - 100% पूरा दिखेगा)</option>
              <option value="card" ${slide.banner_mode === 'card' ? 'selected' : ''}>🎴 3D कार्ड + टेक्स्ट (Card with Title, Text & Floating Box)</option>
            </select>
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">टैग / ऑफर बैज</label>
            <input type="text" value="${escapeHtml(slide.tag || '')}" oninput="window.updateHeroSlideField(${idx}, 'tag', this.value)" onchange="window.updateHeroSlideField(${idx}, 'tag', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">मुख्य शीर्षक (Headline)</label>
            <input type="text" value="${escapeHtml(slide.title || '')}" oninput="window.updateHeroSlideField(${idx}, 'title', this.value)" onchange="window.updateHeroSlideField(${idx}, 'title', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">उप-शीर्षक (Subtitle)</label>
            <input type="text" value="${escapeHtml(slide.subtitle || '')}" oninput="window.updateHeroSlideField(${idx}, 'subtitle', this.value)" onchange="window.updateHeroSlideField(${idx}, 'subtitle', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">CTA बटन टेक्स्ट</label>
            <input type="text" value="${escapeHtml(slide.cta_text || 'देखें')}" oninput="window.updateHeroSlideField(${idx}, 'cta_text', this.value)" onchange="window.updateHeroSlideField(${idx}, 'cta_text', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">CTA बटन लिंक (URL)</label>
            <input type="text" value="${escapeHtml(slide.cta_link || '')}" oninput="window.updateHeroSlideField(${idx}, 'cta_link', this.value)" onchange="window.updateHeroSlideField(${idx}, 'cta_link', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">Secondary CTA टेक्स्ट</label>
            <input type="text" value="${escapeHtml(slide.cta_secondary_text || '')}" oninput="window.updateHeroSlideField(${idx}, 'cta_secondary_text', this.value)" onchange="window.updateHeroSlideField(${idx}, 'cta_secondary_text', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">Secondary CTA लिंक (URL)</label>
            <input type="text" value="${escapeHtml(slide.cta_secondary_link || '')}" oninput="window.updateHeroSlideField(${idx}, 'cta_secondary_link', this.value)" onchange="window.updateHeroSlideField(${idx}, 'cta_secondary_link', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">← बैक बटन टेक्स्ट (Back Navigation)</label>
            <input type="text" value="${escapeHtml(slide.back_text || '← वापस जाएं')}" onchange="window.updateHeroSlideField(${idx}, 'back_text', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" placeholder="← वापस जाएं"/>
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">← बैक लिंक URL (Back Link)</label>
            <input type="text" value="${escapeHtml(slide.back_link || '')}" onchange="window.updateHeroSlideField(${idx}, 'back_link', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" placeholder="/categories/health.html"/>
          </div>
        </div>
      </div>
    `).join('');
  }

  window.renderHeroSlidesInBuilder = renderHeroSlidesInBuilder;

  window.updateHeroSlideField = function(idx, field, val) {
    if (currentSlides[idx]) currentSlides[idx][field] = val;
  };

  window.removeHeroSlide = function(idx) {
    currentSlides.splice(idx, 1);
    renderHeroSlidesInBuilder();
  };

  // -------------------------------------------------------------
  // RENDER HEALTH, CROPS & PASHU CARDS BUILDER
  // -------------------------------------------------------------
  function renderHealthCardsInBuilder() {
    const wrap = document.getElementById('pe_health_cards_container');
    if (!wrap) return;

    if (currentHealthDiseases.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई स्वास्थ्य कार्ड नहीं है। "+ नया स्वास्थ्य कार्ड जोड़ें" बटन दबाएं।</div>';
      return;
    }

    wrap.innerHTML = currentHealthDiseases.map((item, idx) => {
      const safeName = escapeHtml(item.name || '');
      const safeImg = escapeHtml(getPreviewImgSrc(item, 'image', '/images/banners/health-banner.jpeg'));
      const safeBadge = escapeHtml(item.badge || '');
      const safeColor = item.color || '#3b82f6';
      const safeIcon = escapeHtml(item.icon || '🩺');
      const safeDesc = escapeHtml(item.description || '');
      const safeSolution = escapeHtml(item.solution || '');
      const symptomsStr = Array.isArray(item.symptoms) ? item.symptoms.join(', ') : (item.symptoms || '');

      return `
        <div style="background:#0f172a; border:1.5px solid ${safeColor}50; border-radius:10px; padding:14px; position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:1.2rem;">${safeIcon}</span>
              <span style="font-weight:800; color:#f8fafc; font-size:0.92rem;">#${idx + 1} ${safeName}</span>
              <span style="background:${safeColor}; color:#fff; font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:12px;">${safeBadge}</span>
            </div>
            <button type="button" onclick="window.removeHealthCard(${idx})" style="background:transparent; border:none; color:#ef4444; font-weight:800; cursor:pointer; font-size:0.82rem;">
              &times; हटाएं
            </button>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; margin-bottom:8px;">
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">कार्ड इमेज (WebP 10-15 KB)</label>
              <input type="text" value="${escapeHtml(item.image || '')}" onchange="window.updateHealthCardField(${idx}, 'image', this.value); window.renderHealthCardsInBuilder();" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
              <div style="display:flex; gap:6px; margin-top:4px; align-items:center;">
                <input type="file" id="health_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'health_card', ${idx}, 'image')">
                <button type="button" onclick="document.getElementById('health_file_${idx}').click()" class="admin-button small-button" style="background:#dc2626; color:#fff; padding:3px 8px; font-size:0.72rem; font-weight:800;">
                  📁 इमेज बदलें (WebP)
                </button>
              </div>
              ${(item.image_preview || item.image) ? `
                <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                  <img src="${escapeHtml(item.image_preview || item.image || '')}" alt="Preview" style="height:44px; width:65px; border-radius:6px; object-fit:cover; border:1.5px solid ${safeColor}; display:block;" onerror="this.src='/images/banners/health-banner.jpeg'" />
                  <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${item.image_preview ? '✓ नया अपलोड (WebP)' : '✓ एक्टिव कार्ड'}</span>
                </div>
              ` : ''}
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">समस्या / नाम (Hindi Title)</label>
              <input type="text" value="${safeName}" onchange="window.updateHealthCardField(${idx}, 'name', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">बैज टेक्स्ट (Badge)</label>
              <input type="text" value="${safeBadge}" onchange="window.updateHealthCardField(${idx}, 'badge', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">थीम कलर (Color Code)</label>
              <input type="color" value="${safeColor}" onchange="window.updateHealthCardField(${idx}, 'color', this.value); window.renderHealthCardsInBuilder();" style="width:100%; height:32px; border-radius:6px; border:1px solid var(--admin-border); background:transparent; cursor:pointer;" />
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">लक्षण (कॉमा से अलग करें)</label>
              <textarea rows="2" onchange="window.updateHealthCardField(${idx}, 'symptoms', this.value.split(',').map(s=>s.trim()))" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.78rem;">${escapeHtml(symptomsStr)}</textarea>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">आयुर्वेदिक उपचार / फॉर्मूला (Remedy)</label>
              <textarea rows="2" onchange="window.updateHealthCardField(${idx}, 'solution', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.78rem;">${safeSolution}</textarea>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  window.renderHealthCardsInBuilder = renderHealthCardsInBuilder;
  window.updateHealthCardField = function(idx, field, val) {
    if (currentHealthDiseases[idx]) currentHealthDiseases[idx][field] = val;
  };
  window.removeHealthCard = function(idx) {
    currentHealthDiseases.splice(idx, 1);
    renderHealthCardsInBuilder();
  };

  function renderCropCardsInBuilder() {
    const wrap = document.getElementById('pe_crop_cards_container');
    if (!wrap) return;

    if (currentCrops.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई फसल कार्ड नहीं है। "+ नया फसल कार्ड जोड़ें" बटन दबाएं।</div>';
      return;
    }

    wrap.innerHTML = currentCrops.map((item, idx) => {
      const safeName = escapeHtml(item.name || '');
      const safeImg = escapeHtml(getPreviewImgSrc(item, 'image', '/images/banners/agriculture-banner.jpeg'));
      const safeBadge = escapeHtml(item.badge || '');
      const safeSeason = escapeHtml(item.season || 'खरीफ फसल');
      const issuesStr = Array.isArray(item.mainIssues) ? item.mainIssues.join(', ') : (item.issues || item.mainIssues || '');
      const safeSolution = escapeHtml(item.solution || '');

      return `
        <div style="background:#0f172a; border:1.5px solid #16a34a50; border-radius:10px; padding:14px; position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:1.2rem;">🌱</span>
              <span style="font-weight:800; color:#4ade80; font-size:0.92rem;">#${idx + 1} ${safeName}</span>
              <span style="background:#16a34a; color:#fff; font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:12px;">${safeBadge || safeSeason}</span>
            </div>
            <button type="button" onclick="window.removeCropCard(${idx})" style="background:transparent; border:none; color:#ef4444; font-weight:800; cursor:pointer; font-size:0.82rem;">
              &times; हटाएं
            </button>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; margin-bottom:8px;">
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">फसल इमेज (WebP 10-15 KB)</label>
              <input type="text" value="${safeImg}" onchange="window.updateCropCardField(${idx}, 'image', this.value); if (currentCrops[${idx}]) delete currentCrops[${idx}].image_preview; window.renderCropCardsInBuilder();" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
              <div style="display:flex; gap:6px; margin-top:4px; align-items:center;">
                <input type="file" id="crop_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'crop_card', ${idx}, 'image')">
                <button type="button" onclick="document.getElementById('crop_file_${idx}').click()" class="admin-button small-button" style="background:#16a34a; color:#fff; padding:3px 8px; font-size:0.72rem; font-weight:800;">
                  📁 इमेज बदलें (WebP)
                </button>
              </div>
              ${(item.image_preview || item.image) ? `
                <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                  <img src="${safeImg}" alt="Preview" style="height:44px; width:65px; border-radius:6px; object-fit:cover; border:1.5px solid #16a34a; display:block;" onerror="this.src='/images/banners/agriculture-banner.jpeg'" />
                  <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${item.image_preview ? '✓ नया अपलोड (WebP)' : '✓ एक्टिव फसल'}</span>
                </div>
              ` : ''}
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">फसल का नाम (Crop Name)</label>
              <input type="text" value="${safeName}" onchange="window.updateCropCardField(${idx}, 'name', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">सीजन / श्रेणी (Season)</label>
              <input type="text" value="${safeSeason}" onchange="window.updateCropCardField(${idx}, 'season', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">बैज टैग (Badge)</label>
              <input type="text" value="${safeBadge}" onchange="window.updateCropCardField(${idx}, 'badge', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">प्रमुख रोग व समस्याएं (Issues)</label>
              <textarea rows="2" onchange="window.updateCropCardField(${idx}, 'mainIssues', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.78rem;">${escapeHtml(issuesStr)}</textarea>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">जैविक / वैज्ञानिक समाधान (Solution)</label>
              <textarea rows="2" onchange="window.updateCropCardField(${idx}, 'solution', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.78rem;">${safeSolution}</textarea>
            </div>
          </div>

          <!-- Product & Book Funnel Integration -->
          <div style="background:#1e293b; border-radius:8px; padding:10px; border:1px solid #334155;">
            <div style="font-size:0.75rem; font-weight:800; color:#38bdf8; margin-bottom:8px;">📦 उत्पाद व ई-बुक लिंक (Marketing & Order Funnel):</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px;">
              <div>
                <label style="font-size:0.7rem; color:var(--admin-muted); display:block;">संबंधित ई-बुक लिंक (Book Link)</label>
                <input type="text" value="${escapeHtml(item.book_link || '/ebooks/kharif-master-guide-2026.html')}" placeholder="/ebooks/kharif-master-guide-2026.html" onchange="window.updateCropCardField(${idx}, 'book_link', this.value)" class="admin-input" style="width:100%; padding:4px 6px; font-size:0.76rem;" />
              </div>
              <div>
                <label style="font-size:0.7rem; color:var(--admin-muted); display:block;">Biofit उत्पाद नाम (Product Name)</label>
                <input type="text" value="${escapeHtml(item.product_name || 'Biofit Wrap-Up')}" placeholder="उदा. Biofit Wrap-Up" onchange="window.updateCropCardField(${idx}, 'product_name', this.value)" class="admin-input" style="width:100%; padding:4px 6px; font-size:0.76rem;" />
              </div>
              <div>
                <label style="font-size:0.7rem; color:var(--admin-muted); display:block;">उत्पाद MRP (₹)</label>
                <input type="number" value="${item.product_mrp || 850}" placeholder="850" onchange="window.updateCropCardField(${idx}, 'product_mrp', Number(this.value))" class="admin-input" style="width:100%; padding:4px 6px; font-size:0.76rem;" />
              </div>
              <div>
                <label style="font-size:0.7rem; color:var(--admin-muted); display:block;">उत्पाद कार्य (Work / Benefit)</label>
                <input type="text" value="${escapeHtml(item.product_work || 'फंगस शील्ड')}" placeholder="फंगस शील्ड" onchange="window.updateCropCardField(${idx}, 'product_work', this.value)" class="admin-input" style="width:100%; padding:4px 6px; font-size:0.76rem;" />
              </div>
              <div>
                <label style="font-size:0.7rem; color:var(--admin-muted); display:block;">खुराक / डोज़ (Dosage)</label>
                <input type="text" value="${escapeHtml(item.product_dose || '2ml / लीटर पानी')}" placeholder="2ml / लीटर पानी" onchange="window.updateCropCardField(${idx}, 'product_dose', this.value)" class="admin-input" style="width:100%; padding:4px 6px; font-size:0.76rem;" />
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  window.renderCropCardsInBuilder = renderCropCardsInBuilder;
  window.updateCropCardField = function(idx, field, val) {
    if (currentCrops[idx]) currentCrops[idx][field] = val;
  };
  window.removeCropCard = function(idx) {
    currentCrops.splice(idx, 1);
    renderCropCardsInBuilder();
  };

  function renderPashuCardsInBuilder() {
    const wrap = document.getElementById('pe_pashu_cards_container');
    if (!wrap) return;

    if (currentPashuCards.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई पशु कार्ड नहीं है। "+ नया पशु कार्ड जोड़ें" बटन दबाएं।</div>';
      return;
    }

    wrap.innerHTML = currentPashuCards.map((item, idx) => {
      const safeName = escapeHtml(item.name || '');
      const safeImg = escapeHtml(getPreviewImgSrc(item, 'image', '/images/banners/pashu-palan-banner.jpg'));
      const safeBadge = escapeHtml(item.badge || '');
      const safeCat = escapeHtml(item.category || 'पशु पालन');
      const issuesStr = Array.isArray(item.mainIssues) ? item.mainIssues.join(', ') : (item.issues || item.mainIssues || '');
      const safeSolution = escapeHtml(item.solution || '');

      return `
        <div style="background:#0f172a; border:1.5px solid #0284c750; border-radius:10px; padding:14px; position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:1.2rem;">🐄</span>
              <span style="font-weight:800; color:#38bdf8; font-size:0.92rem;">#${idx + 1} ${safeName}</span>
              <span style="background:#0284c7; color:#fff; font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:12px;">${safeBadge || safeCat}</span>
            </div>
            <button type="button" onclick="window.removePashuCard(${idx})" style="background:transparent; border:none; color:#ef4444; font-weight:800; cursor:pointer; font-size:0.82rem;">
              &times; हटाएं
            </button>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; margin-bottom:8px;">
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">पशु फोटो (WebP 10-15 KB)</label>
              <input type="text" value="${safeImg}" onchange="window.updatePashuCardField(${idx}, 'image', this.value); if (currentPashuCards[${idx}]) delete currentPashuCards[${idx}].image_preview; window.renderPashuCardsInBuilder();" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
              <div style="display:flex; gap:6px; margin-top:4px; align-items:center;">
                <input type="file" id="pashu_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'pashu_card', ${idx}, 'image')">
                <button type="button" onclick="document.getElementById('pashu_file_${idx}').click()" class="admin-button small-button" style="background:#0284c7; color:#fff; padding:3px 8px; font-size:0.72rem; font-weight:800;">
                  📁 इमेज बदलें (WebP)
                </button>
              </div>
              ${(item.image_preview || item.image) ? `
                <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                  <img src="${safeImg}" alt="Preview" style="height:44px; width:65px; border-radius:6px; object-fit:cover; border:1.5px solid #0284c7; display:block;" onerror="this.src='/images/banners/pashu-palan-banner.jpg'" />
                  <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${item.image_preview ? '✓ नया अपलोड (WebP)' : '✓ एक्टिव पशु'}</span>
                </div>
              ` : ''}
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">पशु विषय / नाम</label>
              <input type="text" value="${safeName}" onchange="window.updatePashuCardField(${idx}, 'name', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">कैटेगरी (Category)</label>
              <input type="text" value="${safeCat}" onchange="window.updatePashuCardField(${idx}, 'category', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">बैज टैग (Badge)</label>
              <input type="text" value="${safeBadge}" onchange="window.updatePashuCardField(${idx}, 'badge', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">प्रमुख लक्षण व समस्याएं (Issues)</label>
              <textarea rows="2" onchange="window.updatePashuCardField(${idx}, 'mainIssues', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.78rem;">${escapeHtml(issuesStr)}</textarea>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">पोषण व औषधीय समाधान (Solution)</label>
              <textarea rows="2" onchange="window.updatePashuCardField(${idx}, 'solution', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.78rem;">${safeSolution}</textarea>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  window.renderPashuCardsInBuilder = renderPashuCardsInBuilder;
  window.updatePashuCardField = function(idx, field, val) {
    if (currentPashuCards[idx]) currentPashuCards[idx][field] = val;
  };
  window.removePashuCard = function(idx) {
    currentPashuCards.splice(idx, 1);
    renderPashuCardsInBuilder();
  };

  function renderSectionsReorderingList() {
    const wrap = document.getElementById('pe_sections_reordering_list');
    if (!wrap) return;

    wrap.innerHTML = currentSectionsOrder.map((secKey, idx) => {
      const def = ALL_SECTION_DEFS.find(d => d.key === secKey) || { key: secKey, name: secKey, desc: '' };
      const isHidden = currentHiddenSections.includes(secKey);

      return `
        <div style="display: flex; align-items: center; justify-content: space-between; background: #0f172a; border: 1px solid ${isHidden ? '#475569' : '#334155'}; border-radius: 8px; padding: 8px 12px; gap: 8px; opacity: ${isHidden ? '0.6' : '1'};">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-family: monospace; font-weight: 800; color: #38bdf8; font-size: 0.85rem;">#${idx + 1}</span>
            <div>
              <strong style="font-size: 0.88rem; color: ${isHidden ? 'var(--admin-muted)' : '#f8fafc'};">${def.name}</strong>
              <div style="font-size: 0.72rem; color: var(--admin-muted);">${def.desc}</div>
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <button type="button" onclick="window.movePageSection(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="admin-button small-button" style="padding: 2px 8px; font-size: 0.75rem;">▲</button>
            <button type="button" onclick="window.movePageSection(${idx}, 1)" ${idx === currentSectionsOrder.length - 1 ? 'disabled' : ''} class="admin-button small-button" style="padding: 2px 8px; font-size: 0.75rem;">▼</button>
            <button type="button" onclick="window.togglePageSectionVisibility('${secKey}')" class="admin-button small-button" style="background: ${isHidden ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.15)'}; color: ${isHidden ? '#ef4444' : '#22c55e'}; border: 1px solid ${isHidden ? '#ef4444' : '#22c55e'}; padding: 2px 8px; font-size: 0.75rem; font-weight: 800;">
              ${isHidden ? 'छिपा हुआ (Hidden)' : 'दिखेगा (Visible)'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  window.movePageSection = function(idx, dir) {
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= currentSectionsOrder.length) return;
    const item = currentSectionsOrder.splice(idx, 1)[0];
    currentSectionsOrder.splice(newIdx, 0, item);
    renderSectionsReorderingList();
  };

  window.togglePageSectionVisibility = function(secKey) {
    if (currentHiddenSections.includes(secKey)) {
      currentHiddenSections = currentHiddenSections.filter(k => k !== secKey);
    } else {
      currentHiddenSections.push(secKey);
    }
    renderSectionsReorderingList();
  };

  function renderKpiCardsInBuilder() {
    const wrap = document.getElementById('pe_kpi_cards_container');
    if (!wrap) return;

    if (currentKpiCards.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई KPI कार्ड नहीं है। "+ नया फीचर कार्ड जोड़ें" बटन दबाएं।</div>';
      return;
    }

    wrap.innerHTML = currentKpiCards.map((card, idx) => {
      const safeImg = escapeHtml(getPreviewImgSrc(card, 'image', ''));
      return `
      <div style="background: #0f172a; border: 1px solid var(--admin-border); border-radius: 8px; padding: 10px; position: relative;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 0.75rem; font-weight: 700; color: #34d399;">KPI #${idx + 1}</span>
          <button type="button" onclick="window.removeKpiCard(${idx})" style="background: transparent; border: none; color: #ef4444; font-weight: 800; cursor: pointer; font-size: 0.85rem;">&times; हटाएं</button>
        </div>
        <div style="display: grid; grid-template-columns: 80px 1fr; gap: 6px; margin-bottom: 4px;">
          <input type="text" value="${escapeHtml(card.icon || '')}" oninput="window.updateKpiCard(${idx}, 'icon', this.value)" class="admin-input" placeholder="Icon/Emoji" style="width: 100%; padding: 4px 6px; font-size: 0.75rem;" title="आइकन या इमोजी (जैसे 🏢, 👑 या fa-seedling)" />
          <input type="text" value="${escapeHtml(card.title || '')}" oninput="window.updateKpiCard(${idx}, 'title', this.value)" class="admin-input" placeholder="शीर्षक (Title)" style="width: 100%; padding: 4px 6px; font-size: 0.75rem;" />
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 4px;">
          <input type="text" value="${escapeHtml(card.value || '')}" oninput="window.updateKpiCard(${idx}, 'value', this.value)" class="admin-input" placeholder="मान/संख्या (e.g. ₹8,19,250 या 26+ वर्ष)" style="width: 100%; padding: 4px 6px; font-size: 0.75rem;" />
          <input type="text" value="${escapeHtml(card.badge || '')}" oninput="window.updateKpiCard(${idx}, 'badge', this.value)" class="admin-input" placeholder="बैज/टैग (e.g. BI-MONTHLY CAP)" style="width: 100%; padding: 4px 6px; font-size: 0.75rem;" />
        </div>
        <input type="text" value="${escapeHtml(card.desc || '')}" oninput="window.updateKpiCard(${idx}, 'desc', this.value)" class="admin-input" placeholder="संक्षिप्त विवरण (Description)" style="width: 100%; padding: 4px 6px; font-size: 0.75rem; margin-bottom: 4px;" />
        <div style="display:flex; gap:6px; margin-top:4px; align-items:center;">
          <input type="file" id="kpi_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'kpi_card', ${idx}, 'image')">
          <button type="button" onclick="document.getElementById('kpi_file_${idx}').click()" class="admin-button small-button" style="background:#16a34a; color:#fff; padding:3px 8px; font-size:0.7rem; font-weight:800;">📁 KPI बैनर इमेज (WebP)</button>
          <input type="text" value="${escapeHtml(card.image || '')}" onchange="window.updateKpiCard(${idx}, 'image', this.value); window.renderKpiCardsInBuilder();" class="admin-input" placeholder="/images/kpi/..." style="flex:1; padding:3px 6px; font-size:0.7rem;" />
        </div>
        ${(card.image_preview || card.image) ? `
          <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
            <img src="${escapeHtml(card.image_preview || card.image || '')}" alt="KPI Preview" style="height:38px; width:60px; border-radius:4px; object-fit:cover; border:1px solid #16a34a; display:block;" onerror="this.src='/images/banners/agriculture-banner.jpeg'" />
            <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${card.image_preview ? '✓ नया अपलोड (WebP)' : '✓ KPI बैनर'}</span>
          </div>
        ` : ''}
      </div>
    `;
    }).join('');
  }

  window.updateKpiCard = function(idx, field, val) {
    if (currentKpiCards[idx]) currentKpiCards[idx][field] = val;
  };

  window.removeKpiCard = function(idx) {
    currentKpiCards.splice(idx, 1);
    renderKpiCardsInBuilder();
  };

  function renderMarketingCardsInBuilder() {
    const wrap = document.getElementById('pe_marketing_cards_container');
    if (!wrap) return;

    wrap.innerHTML = currentMarketingCards.map((m, idx) => `
      <div style="background: #0f172a; border: 1px solid var(--admin-border); border-radius: 8px; padding: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span style="font-weight: 800; color: #facc15; font-size: 0.82rem;">📢 सेलिंग कार्ड #${idx + 1}</span>
          <button type="button" onclick="window.removeMarketingCard(${idx})" style="background: transparent; border: none; color: #ef4444; cursor: pointer; font-size: 0.8rem; font-weight: 800;">&times; हटाएं</button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px;">
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">प्रमोट की जाने वाली पुस्तक (Book ID)</label>
            <select onchange="window.updateMarketingCardBook(${idx}, this.value)" class="admin-select" style="width: 100%; padding: 5px 8px; font-size: 0.8rem; font-weight: 700;">
              <optgroup label="📦 महाबचत ई-बुक बंडल (Bundles & Combos)">
                <option value="BUN001" ${m.book_id === 'BUN001' ? 'selected' : ''}>[बंडल: BUN001] महाबचत 5-इन-1 सम्पूर्ण किसान कॉम्बो (₹149)</option>
                <option value="BUN002" ${m.book_id === 'BUN002' ? 'selected' : ''}>[बंडल: BUN002] 4-इन-1 किसान मास्टर बंडल (₹199)</option>
              </optgroup>
              <optgroup label="📖 सभी एकल ई-बुक्स (Single eBooks)">
                ${availableBooks.map(b => `<option value="${b.id}" ${b.id === m.book_id ? 'selected' : ''}>[${b.id}] ${b.heading || b.name} (₹${b.offerPrice || 99})</option>`).join('')}
              </optgroup>
            </select>
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">ऑफर टैग (Offer Tag)</label>
            <input type="text" value="${escapeHtml(m.tag || '')}" onchange="window.updateMarketingCardField(${idx}, 'tag', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">लाइव सेलिंग काउंटर (Sales Counter)</label>
            <input type="text" value="${escapeHtml(m.sales_counter || '')}" onchange="window.updateMarketingCardField(${idx}, 'sales_counter', this.value)" class="admin-input" placeholder="उदा. 1,400+ किसानों ने खरीदा" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">हेडलाइन (Headline)</label>
            <input type="text" value="${escapeHtml(m.headline || '')}" onchange="window.updateMarketingCardField(${idx}, 'headline', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">कार्ड इमेज / बैनर (WebP 10-15 KB)</label>
            <input type="text" value="${escapeHtml(m.image || '')}" onchange="window.updateMarketingCardField(${idx}, 'image', this.value); if (currentMarketingCards[${idx}]) delete currentMarketingCards[${idx}].image_preview; window.renderMarketingCardsInBuilder();" class="admin-input" placeholder="/images/..." style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
            <div style="display:flex; gap:6px; margin-top:4px; align-items:center;">
              <input type="file" id="mkt_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'marketing_card', ${idx}, 'image')">
              <button type="button" onclick="document.getElementById('mkt_file_${idx}').click()" class="admin-button small-button" style="background:#f59e0b; color:#000; padding:3px 8px; font-size:0.72rem; font-weight:800;">
                📁 इमेज बदलें (WebP)
              </button>
            </div>
            ${(m.image_preview || m.image) ? `
              <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                <img src="${escapeHtml(getPreviewImgSrc(m, 'image', '/images/banners/ebook-banner.jpeg'))}" alt="Preview" style="height:40px; width:65px; border-radius:4px; object-fit:cover; border:1px solid #f59e0b; display:block;" onerror="this.src='/images/banners/ebook-banner.jpeg'" />
                <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${m.image_preview ? '✓ नया अपलोड (WebP)' : '✓ सेलिंग कार्ड'}</span>
              </div>
            ` : ''}
          </div>
          <div style="grid-column: 1 / -1;">
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">संक्षिप्त विवरण (Description)</label>
            <input type="text" value="${escapeHtml(m.desc || '')}" onchange="window.updateMarketingCardField(${idx}, 'desc', this.value)" class="admin-input" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
          </div>
        </div>
      </div>
    `).join('');
  }

  window.updateMarketingCardBook = function(idx, bookId) {
    if (currentMarketingCards[idx]) {
      currentMarketingCards[idx].book_id = bookId;
      if (bookId === 'BUN001') {
        currentMarketingCards[idx].headline = 'महाबचत 5-इन-1 सम्पूर्ण किसान मास्टर कॉम्बो';
        currentMarketingCards[idx].tag = '🔥 94% महाबचत कॉम्बो';
        currentMarketingCards[idx].sales_counter = '3,800+ किसानों ने खरीदा';
        currentMarketingCards[idx].desc = 'खेती का डॉक्टर + दवा सलाहकार + गेहूं, चना, सरसों गाइड्स का महाबचत संग्रह!';
        currentMarketingCards[idx].is_bundle = true;
      } else if (bookId === 'BUN002') {
        currentMarketingCards[idx].headline = '4-इन-1 किसान मास्टर बंडल';
        currentMarketingCards[idx].tag = '🔥 83% महाबचत';
        currentMarketingCards[idx].sales_counter = '2,400+ किसानों ने खरीदा';
        currentMarketingCards[idx].desc = 'धान, सोयाबीन, मक्का व संपूर्ण फसल डॉक्टर डिजिटल संग्रह!';
        currentMarketingCards[idx].is_bundle = true;
      } else {
        const b = availableBooks.find(x => x.id === bookId);
        if (b) {
          currentMarketingCards[idx].headline = b.heading || b.name || '';
          currentMarketingCards[idx].tag = '🔥 सर्वाधिक लोकप्रिय';
          currentMarketingCards[idx].is_bundle = false;
        }
      }
      renderMarketingCardsInBuilder();
    }
  };

  window.updateMarketingCardField = function(idx, field, val) {
    if (currentMarketingCards[idx]) currentMarketingCards[idx][field] = val;
  };

  window.removeMarketingCard = function(idx) {
    currentMarketingCards.splice(idx, 1);
    renderMarketingCardsInBuilder();
  };

  function renderVideosInBuilder() {
    const wrap = document.getElementById('pe_videos_container');
    if (!wrap) return;

    // Dynamically generate Target Page list from all registered site pages
    const dynamicPageOptions = (Array.isArray(allPages) && allPages.length > 0)
      ? allPages.map(p => {
          const rawSlug = (p.slug || p.id.replace(/^page_/, '')).trim();
          return { id: rawSlug, label: `📄 ${p.name || rawSlug} (${rawSlug})` };
        })
      : [];

    const pageTargetOptions = [
      { id: 'all', label: '🌐 सभी पेजेस पर (All Pages)' },
      ...dynamicPageOptions
    ];

    wrap.innerHTML = currentVideos.map((v, idx) => `
      <div style="background: #0b1120; border: 1.5px solid #1e293b; border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 10px; position: relative; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 8px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="background: #ef4444; color: #fff; font-size: 0.7rem; font-weight: 900; padding: 2px 8px; border-radius: 6px;">AarogyamTube</span>
            <span style="font-size: 0.85rem; font-weight: 800; color: #f8fafc;">वीडियो #${idx + 1}</span>
            ${v.duration ? `<span style="font-size: 0.72rem; color: #94a3b8; background: #1e293b; padding: 2px 6px; border-radius: 4px;">⏱️ ${escapeHtml(v.duration)}</span>` : ''}
          </div>
          <button type="button" onclick="window.removeVideoItem(${idx})" class="admin-button small-button" style="background: rgba(239,68,68,0.15); color: #f87171; border: 1px solid rgba(239,68,68,0.3); padding: 4px 10px; font-size: 0.75rem;">&times; हटाएं</button>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px;">
          <div>
            <label style="font-size: 0.72rem; color: #38bdf8; font-weight: 800; display: block; margin-bottom: 4px;">
              🎬 AarogyamTube वीडियो लाइब्रेरी:
            </label>
            <select onchange="window.selectAarogyamTubeVideo(${idx}, this.value)" class="admin-select" style="width: 100%; padding: 7px 10px; font-size: 0.8rem; background: #0f172a; color: #38bdf8; border: 1.5px solid #38bdf8; border-radius: 8px; font-weight: 700;">
              <option value="">-- AarogyamTube वीडियो चुनें --</option>
              ${availableTubeRecordings.map(r => `
                <option value="${r.id}" ${(v.video_id === r.id || v.url?.includes(r.id)) ? 'selected' : ''}>
                  ${r.format === 'short_reel' ? '📱 [शॉर्ट]' : '🎬 [वीडियो]'} ${escapeHtml(r.title.substring(0, 40))} (${r.duration || ''})
                </option>
              `).join('')}
            </select>
          </div>

          <div>
            <label style="font-size: 0.72rem; color: #f59e0b; font-weight: 800; display: block; margin-bottom: 4px;">📐 वीडियो फॉर्मेट / अनुपात (Ratio)</label>
            <select onchange="window.updateVideoItem(${idx}, 'ratio', this.value); window.renderVideosInBuilder();" class="admin-select" style="width: 100%; padding: 7px 10px; font-size: 0.8rem; background: #0f172a; color: #f59e0b; border: 1.5px solid #f59e0b; border-radius: 8px; font-weight: 700;">
              <option value="16:9" ${(v.ratio || '16:9') === '16:9' ? 'selected' : ''}>🎬 16:9 (Landscape / चौड़ा वीडियो)</option>
              <option value="9:16" ${v.ratio === '9:16' ? 'selected' : ''}>📱 9:16 (Vertical Shorts / रील्स)</option>
            </select>
          </div>

          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block; margin-bottom: 4px;">प्रदर्शित करने वाला पेज</label>
            <select onchange="window.updateVideoItem(${idx}, 'target_page', this.value)" class="admin-select" style="width: 100%; padding: 7px 10px; font-size: 0.8rem; background: #1e293b; color: #fff; border-radius: 8px;">
              ${pageTargetOptions.map(opt => `<option value="${opt.id}" ${(v.target_page || 'all') === opt.id ? 'selected' : ''}>${opt.label}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px;">
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block; margin-bottom: 4px;">वीडियो शीर्षक (Title)</label>
            <input type="text" value="${escapeHtml(v.title || '')}" onchange="window.updateVideoItem(${idx}, 'title', this.value)" class="admin-input" style="width: 100%; padding: 7px 10px; font-size: 0.82rem;" />
          </div>

          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block; margin-bottom: 4px;">विवरण (Description)</label>
            <input type="text" value="${escapeHtml(v.desc || '')}" onchange="window.updateVideoItem(${idx}, 'desc', this.value)" class="admin-input" style="width: 100%; padding: 7px 10px; font-size: 0.82rem;" />
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; background: #070d19; padding: 8px 12px; border-radius: 8px; border: 1px solid #1e293b; flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <img src="${v.thumbnail || '/images/banners/agriculture-hero-banner-1.webp'}" alt="Thumb" style="width: 56px; height: 32px; object-fit: cover; border-radius: 4px; border: 1px solid #334155;" onerror="this.src='/images/banners/agriculture-hero-banner-1.webp'" />
            <span style="font-size: 0.75rem; color: #94a3b8; font-family: monospace;">${escapeHtml(v.url || '/tube.html')}</span>
          </div>
          <a href="${v.url || '/tube.html'}" target="_blank" style="color: #38bdf8; font-size: 0.75rem; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;">
            <span>▶ AarogyamTube में देखें</span>
          </a>
        </div>
      </div>
    `).join('');
  }

  window.selectAarogyamTubeVideo = function(idx, recId) {
    if (!currentVideos[idx]) return;
    const rec = availableTubeRecordings.find(r => r.id === recId);
    if (rec) {
      currentVideos[idx].video_id = rec.id;
      currentVideos[idx].title = rec.title;
      currentVideos[idx].desc = rec.description?.substring(0, 140) || '';
      currentVideos[idx].url = `/tube.html?vid=${rec.id}`;
      currentVideos[idx].youtube_id = rec.youtube_id || '';
      currentVideos[idx].thumbnail = rec.thumbnail || (rec.youtube_id ? `https://img.youtube.com/vi/${rec.youtube_id}/hqdefault.jpg` : '');
      currentVideos[idx].duration = rec.duration || '';
      currentVideos[idx].ratio = rec.format === 'short_reel' ? '9:16' : '16:9';
      renderVideosInBuilder();
    }
  };

  window.updateVideoItem = function(idx, field, val) {
    if (currentVideos[idx]) currentVideos[idx][field] = val;
  };

  window.removeVideoItem = function(idx) {
    currentVideos.splice(idx, 1);
    renderVideosInBuilder();
  };

  function renderReviewsInBuilder() {
    const wrap = document.getElementById('pe_reviews_container');
    if (!wrap) return;

    if (!currentReviews || currentReviews.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;grid-column:1/-1;text-align:center;padding:12px;">कोई समीक्षा नहीं है। "+ नई समीक्षा जोड़ें" बटन दबाएं।</div>';
      return;
    }

    wrap.innerHTML = currentReviews.map((r, idx) => `
      <div style="background: #0f172a; border: 1px solid var(--admin-border); border-radius: 8px; padding: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 0.78rem; font-weight: 800; color: #a78bfa;">समीक्षा #${idx + 1}</span>
          <button type="button" onclick="window.removeReviewItem(${idx})" style="background: transparent; border: none; color: #ef4444; font-weight: 800; cursor: pointer; font-size: 0.85rem;">&times; हटाएं</button>
        </div>
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-bottom: 6px;">
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">नाम (Reviewer Name)</label>
            <input type="text" value="${escapeHtml(r.name || '')}" oninput="window.updateReviewItem(${idx}, 'name', this.value)" class="admin-input" placeholder="किसान / पाठक का नाम" style="width: 100%; padding: 4px 6px; font-size: 0.75rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">स्थान / जिला (Location)</label>
            <input type="text" value="${escapeHtml(r.location || '')}" oninput="window.updateReviewItem(${idx}, 'location', this.value)" class="admin-input" placeholder="जिला, राज्य" style="width: 100%; padding: 4px 6px; font-size: 0.75rem;" />
          </div>
          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">रेटिंग (Rating)</label>
            <select onchange="window.updateReviewItem(${idx}, 'rating', parseInt(this.value)||5)" class="admin-select" style="width: 100%; padding: 4px 6px; font-size: 0.75rem;">
              <option value="5" ${(r.rating == 5 || !r.rating) ? 'selected' : ''}>⭐⭐⭐⭐⭐ (5 Star)</option>
              <option value="4" ${r.rating == 4 ? 'selected' : ''}>⭐⭐⭐⭐ (4 Star)</option>
              <option value="3" ${r.rating == 3 ? 'selected' : ''}>⭐⭐⭐ (3 Star)</option>
            </select>
          </div>
        </div>
        <div style="margin-bottom: 6px;">
          <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">अवतार फोटो URL</label>
          <div style="display:flex; gap:6px; align-items:center;">
            <input type="text" value="${escapeHtml(r.image || r.avatar || '')}" oninput="window.updateReviewItem(${idx}, 'image', this.value)" class="admin-input" placeholder="/images/team/achiever-1.jpg" style="flex:1; padding: 4px 6px; font-size: 0.75rem;" />
            <input type="file" id="rev_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'review', ${idx}, 'image')">
            <button type="button" onclick="document.getElementById('rev_file_${idx}').click()" class="admin-button small-button" style="background:#8b5cf6; color:#fff; padding:3px 8px; font-size:0.72rem; font-weight:800; white-space:nowrap;">
              📁 फोटो अपलोड
            </button>
          </div>
          ${(r.image_preview || r.image || r.avatar) ? `
            <div style="margin-top:4px; display:flex; align-items:center; gap:8px;">
              <img src="${escapeHtml(getPreviewImgSrc(r, 'image', '/images/team/achiever-1.jpg'))}" alt="Avatar" style="width:34px;height:34px;border-radius:50%;object-fit:cover;border:1.5px solid #8b5cf6; display:block;" onerror="this.src='/images/team/achiever-1.jpg'" />
              <span style="font-size:0.7rem; color:#86efac; font-weight:700;">${r.image_preview ? '✓ नया अपलोड' : '✓ एक्टिव फोटो'}</span>
            </div>
          ` : ''}
        </div>
        <div>
          <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">समीक्षा / अनुभव (Review Comment)</label>
          <textarea oninput="window.updateReviewItem(${idx}, 'comment', this.value); window.updateReviewItem(${idx}, 'text', this.value);" class="admin-input" placeholder="समीक्षा व अनुभव विस्तार से लिखें..." style="width: 100%; padding: 5px 8px; font-size: 0.75rem; height: 50px;">${escapeHtml(r.comment || r.text || '')}</textarea>
        </div>
      </div>
    `).join('');
  }

  window.updateReviewItem = function(idx, field, val) {
    if (currentReviews[idx]) {
      currentReviews[idx][field] = val;
    }
  };

  window.removeReviewItem = function(idx) {
    currentReviews.splice(idx, 1);
    renderReviewsInBuilder();
  };

  function renderFaqsInBuilder() {
    const wrap = document.getElementById('pe_faqs_container');
    if (!wrap) return;

    if (!currentFaqs || currentFaqs.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई प्रश्नोत्तर नहीं है। "+ नया प्रश्न जोड़ें" बटन दबाएं।</div>';
      return;
    }

    wrap.innerHTML = currentFaqs.map((faq, idx) => `
      <div style="background: #0f172a; border: 1px solid var(--admin-border); border-radius: 8px; padding: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 0.78rem; font-weight: 800; color: #38bdf8;">प्रश्न #${idx + 1}</span>
          <button type="button" onclick="window.removeFaqItem(${idx})" style="background: transparent; border: none; color: #ef4444; font-weight: 800; cursor: pointer; font-size: 0.85rem;">&times; हटाएं</button>
        </div>
        <div style="margin-bottom:6px;">
          <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">प्रश्न (Question)</label>
          <input type="text" value="${escapeHtml(faq.q || faq.question || '')}" oninput="window.updateFaqItem(${idx}, 'q', this.value); window.updateFaqItem(${idx}, 'question', this.value);" class="admin-input" placeholder="प्रश्न यहाँ लिखें..." style="width: 100%; padding: 5px 8px; font-size: 0.78rem;" />
        </div>
        <div>
          <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">उत्तर (Answer)</label>
          <textarea oninput="window.updateFaqItem(${idx}, 'a', this.value); window.updateFaqItem(${idx}, 'answer', this.value);" class="admin-input" placeholder="उत्तर यहाँ विस्तार से लिखें..." style="width: 100%; padding: 5px 8px; font-size: 0.78rem; height: 55px;">${escapeHtml(faq.a || faq.answer || '')}</textarea>
        </div>
      </div>
    `).join('');
  }

  window.updateFaqItem = function(idx, field, val) {
    if (currentFaqs[idx]) {
      currentFaqs[idx][field] = val;
    }
  };

  window.removeFaqItem = function(idx) {
    currentFaqs.splice(idx, 1);
    renderFaqsInBuilder();
  };

  // -------------------------------------------------------------
  // NETSURF STEP LADDER BUILDER (7-LEVEL CAREER STEPS)
  // -------------------------------------------------------------
  function renderNsLadderInBuilder() {
    const wrap = document.getElementById('pe_ns_ladder_container');
    if (!wrap) return;

    if (!currentNsLadder || currentNsLadder.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;background:#0b1329;border-radius:8px;border:1px dashed #334155;">कोई करियर चरण नहीं है। "+ नया चरण जोड़ें" बटन दबाकर जोड़ें।</div>';
      return;
    }

    wrap.innerHTML = currentNsLadder.map((s, idx) => {
      const stepNum = s.step_num || `STEP ${idx + 1}`;
      const title = s.title || '';
      const criteria = s.criteria || '';
      const perks = s.perks || '';
      const badge = s.badge || '';
      const img = s.image_preview || s.image || '/images/logo/logo.png';

      return `
        <div style="background: #0b1329; border: 1.5px solid #10b98150; border-radius: 8px; padding: 12px; position: relative;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-weight: 800; color: #34d399; font-size: 0.85rem;">चरण #${idx + 1}: ${escapeHtml(stepNum)}</span>
              <span style="font-size: 0.72rem; background: #05966930; color: #a7f3d0; padding: 2px 6px; border-radius: 4px;">${escapeHtml(badge || 'Career Level')}</span>
            </div>
            <button type="button" onclick="window.removeNsLadderStep(${idx})" style="background: transparent; border: none; color: #ef4444; font-weight: 800; cursor: pointer; font-size: 0.85rem;">
              &times; हटाएं
            </button>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; margin-bottom: 8px;">
            <div>
              <label style="font-size: 0.72rem; color: #94a3b8; display: block;">चरण संख्या (Step Number)</label>
              <input type="text" value="${escapeHtml(stepNum)}" oninput="window.updateNsLadderStep(${idx}, 'step_num', this.value)" class="admin-input" placeholder="जैसे: STEP 1 या STEP 7 (शिखर)" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;" />
            </div>
            <div>
              <label style="font-size: 0.72rem; color: #94a3b8; display: block;">रैंक / बैज नाम (Badge Name)</label>
              <input type="text" value="${escapeHtml(badge)}" oninput="window.updateNsLadderStep(${idx}, 'badge', this.value)" class="admin-input" placeholder="जैसे: Pro eTailer या Rock Star" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;" />
            </div>
            <div>
              <label style="font-size: 0.72rem; color: #94a3b8; display: block;">पदवी शीर्षक (Title with Emoji)</label>
              <input type="text" value="${escapeHtml(title)}" oninput="window.updateNsLadderStep(${idx}, 'title', this.value)" class="admin-input" placeholder="जैसे: 🌱 प्रो ई-टेलर (Pro e-Tailer)" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;" />
            </div>
          </div>

          <div style="margin-bottom: 8px;">
            <label style="font-size: 0.72rem; color: #94a3b8; display: block;">योग्यता / टर्नओवर क्राइटेरिया (Eligibility / Criteria)</label>
            <input type="text" value="${escapeHtml(criteria)}" oninput="window.updateNsLadderStep(${idx}, 'criteria', this.value)" class="admin-input" placeholder="जैसे: ₹5,000 प्रोडक्ट खरीद / ID एक्टिवेशन" style="width: 100%; padding: 5px 8px; font-size: 0.78rem;" />
          </div>

          <div style="margin-bottom: 8px;">
            <label style="font-size: 0.72rem; color: #94a3b8; display: block;">कमीशन लाभ व अधिकार (Perks & Benefits)</label>
            <textarea oninput="window.updateNsLadderStep(${idx}, 'perks', this.value)" class="admin-input" placeholder="जैसे: ग्राहकों को 25% तक छूट दिलाने का अधिकार + 5% से 10% का पर्सनल रिटेल डिस्काउंट मुनाफा।" style="width: 100%; padding: 5px 8px; font-size: 0.78rem; height: 50px;">${escapeHtml(perks)}</textarea>
          </div>

          <div>
            <label style="font-size: 0.72rem; color: #94a3b8; display: block;">फोटो या लोगो (Icon / Image)</label>
            <div style="display:flex; gap:6px; align-items:center;">
              <input type="text" value="${escapeHtml(s.image || '')}" oninput="window.updateNsLadderStep(${idx}, 'image', this.value)" class="admin-input" placeholder="/images/logo/logo.png" style="flex:1; padding: 5px 8px; font-size: 0.75rem;" />
              <label class="admin-button small-button" style="background:#059669; color:#fff; cursor:pointer; padding:4px 8px; font-size:0.75rem; margin:0; white-space:nowrap;">
                📁 फोटो
                <input type="file" accept="image/*" style="display:none;" onchange="window.handleNsLadderImageUpload(${idx}, this)">
              </label>
            </div>
            ${img ? `
              <div style="margin-top:4px; display:flex; align-items:center; gap:8px;">
                <img src="${escapeHtml(img)}" alt="Preview" style="width:28px;height:28px;object-fit:contain;border:1px solid #059669;border-radius:4px;" onerror="this.src='/images/logo/logo.png'">
                <span style="font-size:0.7rem; color:#6ee7b7;">✓ एक्टिव फोटो</span>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  window.addNsLadderStep = function() {
    if (!Array.isArray(currentNsLadder)) currentNsLadder = [];
    currentNsLadder.push({
      level: currentNsLadder.length + 1,
      step_num: `STEP ${currentNsLadder.length + 1}`,
      badge: 'Achiever',
      title: 'नई पदवी / लेवल',
      criteria: 'टर्नओवर योग्यता',
      perks: 'कमीशन व लाभ विवरण',
      image: '/images/logo/logo.png'
    });
    renderNsLadderInBuilder();
  };

  window.removeNsLadderStep = function(idx) {
    if (!Array.isArray(currentNsLadder)) return;
    currentNsLadder.splice(idx, 1);
    renderNsLadderInBuilder();
  };

  window.updateNsLadderStep = function(idx, field, val) {
    if (!currentNsLadder[idx]) return;
    currentNsLadder[idx][field] = val;
  };

  window.handleNsLadderImageUpload = async function(idx, inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    showToast('⏳ स्टेप इमेज प्रोसेस हो रही है...', 'info');
    try {
      const { dataUrl } = await compressImageToWebp(file, 120000, 800);
      const generatedPath = generateAssetPath('ladder_step', file.name);
      const webpPath = '/' + generatedPath;
      try {
        const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        offSync[webpPath] = dataUrl;
        localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
      } catch (e) {}

      if (currentNsLadder[idx]) {
        currentNsLadder[idx].image = webpPath;
        currentNsLadder[idx].image_preview = dataUrl;
        renderNsLadderInBuilder();
      }
      stagePageEditorAsset(generatedPath, dataUrl);
      showToast('✅ स्टेप इमेज तैयार। इसे प्रकाशित करने के लिए पेज Save करें।', 'success');
    } catch (err) {
      showToast('❌ एरर: ' + err.message, 'error');
    }
  };

  // -------------------------------------------------------------
  // CLINICAL BREAKDOWN CARDS BUILDER (DYNAMIC FOR ALL PAGES)
  // -------------------------------------------------------------
  function renderCbCardsInBuilder() {
    const wrap = document.getElementById('pe_cb_cards_container');
    if (!wrap) return;

    if (!currentCbCards || currentCbCards.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;background:#0f172a;border-radius:8px;border:1px dashed #334155;">कोई विश्लेषण कार्ड नहीं है। "+ नया विश्लेषण कार्ड जोड़ें" बटन दबाकर कार्ड बनाएं।</div>';
      return;
    }

    wrap.innerHTML = currentCbCards.map((card, idx) => {
      const pointsText = Array.isArray(card.points) ? card.points.join('\n') : (card.points || '');
      const remedySteps = card.remedy && Array.isArray(card.remedy.steps) ? card.remedy.steps.join('\n') : (card.remedy?.text || card.remedy?.solution || '');
      const remedyTitle = card.remedy?.title || '🌿 प्राकृतिक व वैज्ञानिक समाधान (Herbal Remedy)';

      return `
        <div style="background: #0f172a; border: 1.5px solid #2563eb60; border-radius: 8px; padding: 12px; position: relative;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-weight: 800; color: #60a5fa; font-size: 0.85rem;">कार्ड #${idx + 1}: ${escapeHtml(card.title || 'विश्लेषण')}</span>
              <span style="font-size: 0.72rem; background: #2563eb20; color: #93c5fd; padding: 2px 6px; border-radius: 4px;">${escapeHtml(card.badge || 'समस्या व समाधान')}</span>
            </div>
            <button type="button" onclick="window.removeCbCard(${idx})" style="background: transparent; border: none; color: #ef4444; font-weight: 800; cursor: pointer; font-size: 0.85rem;">
              &times; कार्ड हटाएं
            </button>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; margin-bottom: 8px;">
            <div>
              <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">कार्ड मुख्य शीर्षक (Card Title)</label>
              <input type="text" value="${escapeHtml(card.title || '')}" oninput="window.updateCbCardField(${idx}, 'title', this.value)" class="admin-input" placeholder="जैसे: थनैला रोग (Mastitis)" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
            </div>
            <div>
              <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">कार्ड बैज (Card Badge)</label>
              <input type="text" value="${escapeHtml(card.badge || '')}" oninput="window.updateCbCardField(${idx}, 'badge', this.value)" class="admin-input" placeholder="जैसे: 🚨 तत्काल ध्यान योग्य" style="width: 100%; padding: 5px 8px; font-size: 0.8rem;" />
            </div>
            <div>
              <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">रंग थीम (Color)</label>
              <input type="color" value="${escapeHtml(card.color || '#2563eb')}" onchange="window.updateCbCardField(${idx}, 'color', this.value)" style="height: 32px; width: 100%; border-radius: 6px; border: 1px solid #334155; background: #1e293b; cursor: pointer;" />
            </div>
          </div>

          <div style="margin-bottom: 8px;">
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">फोटो URL (HD WebP)</label>
            <div style="display:flex; gap:6px; align-items:center;">
              <input type="text" value="${escapeHtml(card.image || '')}" oninput="window.updateCbCardField(${idx}, 'image', this.value)" class="admin-input" placeholder="/images/banners/... या URL" style="flex:1; padding: 5px 8px; font-size: 0.8rem;" />
              <input type="file" id="cb_card_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'cb_card', ${idx}, 'image')">
              <button type="button" onclick="document.getElementById('cb_card_file_${idx}').click()" class="admin-button small-button" style="background:#2563eb; color:#fff; padding:4px 10px; font-size:0.75rem; font-weight:800; white-space:nowrap;">
                📁 फोटो अपलोड
              </button>
            </div>
            ${(card.image_preview || card.image) ? `
              <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                <img src="${escapeHtml(getPreviewImgSrc(card, 'image', '/images/banners/pashu-palan-banner.jpg'))}" alt="Card Preview" style="height:48px; width:80px; border-radius:6px; object-fit:cover; border:1px solid #2563eb; display:block;" onerror="this.src='/images/banners/pashu-palan-banner.jpg'" />
                <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${card.image_preview ? '✓ नया अपलोड' : '✓ एक्टिव फोटो'}</span>
              </div>
            ` : ''}
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 8px; margin-bottom: 8px;">
            <div>
              <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">कारण व मुख्य लक्षण (1 बिंदु प्रति लाइन)</label>
              <textarea oninput="window.updateCbCardPoints(${idx}, this.value)" class="admin-input" placeholder="लक्षण 1...&#10;लक्षण 2...&#10;लक्षण 3..." style="width: 100%; padding: 6px 8px; font-size: 0.78rem; height: 80px;">${escapeHtml(pointsText)}</textarea>
            </div>
            <div>
              <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">प्राकृतिक व वैज्ञानिक उपचार / उपाय (1 उपाय प्रति लाइन)</label>
              <div style="margin-bottom: 4px;">
                <input type="text" value="${escapeHtml(remedyTitle)}" oninput="window.updateCbCardRemedyField(${idx}, 'title', this.value)" class="admin-input" placeholder="उपचार बॉक्स हेडिंग" style="width: 100%; padding: 4px 6px; font-size: 0.75rem;" />
              </div>
              <textarea oninput="window.updateCbCardRemedySteps(${idx}, this.value)" class="admin-input" placeholder="उपाय 1...&#10;उपाय 2...&#10;उपाय 3..." style="width: 100%; padding: 6px 8px; font-size: 0.78rem; height: 55px;">${escapeHtml(remedySteps)}</textarea>
            </div>
          </div>

          <div>
            <label style="font-size: 0.72rem; color: var(--admin-muted); display: block;">WhatsApp परामर्श बटन टेक्स्ट</label>
            <input type="text" value="${escapeHtml(card.whatsapp_btn?.text || '📱 विशेषज्ञ से समाधान पूछें')}" oninput="window.updateCbCardWhatsAppText(${idx}, this.value)" class="admin-input" placeholder="बटन टेक्स्ट" style="width: 100%; padding: 4px 8px; font-size: 0.75rem;" />
          </div>
        </div>
      `;
    }).join('');
  }

  window.renderCbCardsInBuilder = renderCbCardsInBuilder;

  window.updateCbCardField = function(idx, field, val) {
    if (currentCbCards[idx]) {
      currentCbCards[idx][field] = val;
    }
  };

  window.updateCbCardPoints = function(idx, textVal) {
    if (currentCbCards[idx]) {
      currentCbCards[idx].points = textVal.split('\n').map(s => s.trim()).filter(Boolean);
    }
  };

  window.updateCbCardRemedyField = function(idx, field, val) {
    if (currentCbCards[idx]) {
      if (!currentCbCards[idx].remedy) currentCbCards[idx].remedy = {};
      currentCbCards[idx].remedy[field] = val;
    }
  };

  window.updateCbCardRemedySteps = function(idx, textVal) {
    if (currentCbCards[idx]) {
      if (!currentCbCards[idx].remedy) currentCbCards[idx].remedy = {};
      currentCbCards[idx].remedy.steps = textVal.split('\n').map(s => s.trim()).filter(Boolean);
    }
  };

  window.updateCbCardWhatsAppText = function(idx, textVal) {
    if (currentCbCards[idx]) {
      if (!currentCbCards[idx].whatsapp_btn) currentCbCards[idx].whatsapp_btn = { enabled: true };
      currentCbCards[idx].whatsapp_btn.text = textVal;
    }
  };

  window.removeCbCard = function(idx) {
    currentCbCards.splice(idx, 1);
    renderCbCardsInBuilder();
  };

  // -------------------------------------------------------------
  // PRODUCT MANAGER RENDER
  // -------------------------------------------------------------
  function renderProductsInBuilder() {
    const wrap = document.getElementById('pe_products_container');
    if (!wrap) return;
    if (currentProducts.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई उत्पाद नहीं है। "+ नया उत्पाद जोड़ें" बटन दबाएं।</div>';
      return;
    }
    wrap.innerHTML = currentProducts.map((prod, idx) => {
      const safeImg = escapeHtml(getPreviewImgSrc(prod, 'image', ''));
      const prodTitle = prod.title || prod.name || '';
      const prodMrp = (prod.mrp !== undefined && prod.mrp !== '') ? prod.mrp : (prod.price || '');
      const prodBadge = prod.badge || '';
      const prodDose = prod.dose || '';
      const prodDesc = prod.description || '';
      const offerPrice = (prodMrp && prod.discount_pct) ? Math.round(prodMrp * (1 - prod.discount_pct / 100)) : null;
      return `
        <div style="background:#0f172a; border:1.5px solid #7c3aed50; border-radius:10px; padding:14px; position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-weight:800; color:#c084fc; font-size:0.92rem;">🛍️ उत्पाद #${idx + 1}: ${escapeHtml(prodTitle || 'New Product')}</span>
            <button type="button" onclick="window.removeProduct(${idx})" style="background:transparent; border:none; color:#ef4444; font-weight:800; cursor:pointer; font-size:0.82rem;">&times; हटाएं</button>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px; margin-bottom:10px;">
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">उत्पाद इमेज (WebP)</label>
              <input type="text" value="${safeImg}" onchange="window.updateProduct(${idx}, 'image', this.value); if (currentProducts[${idx}]) delete currentProducts[${idx}].image_preview; window.renderProductsInBuilder();" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" />
              <div style="display:flex; gap:6px; margin-top:4px;">
                <input type="file" id="prod_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'product', ${idx}, 'image')">
                <button type="button" onclick="document.getElementById('prod_file_${idx}').click()" class="admin-button small-button" style="background:#7c3aed; color:#fff; padding:3px 8px; font-size:0.72rem; font-weight:800;">📁 इमेज अपलोड (WebP)</button>
              </div>
              ${(prod.image_preview || prod.image) ? `
                <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                  <img src="${safeImg}" alt="Preview" style="height:48px; width:48px; border-radius:4px; object-fit:cover; border:1px solid #7c3aed; display:block;" onerror="this.src='/images/banners/agriculture-banner.jpeg'" />
                  <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${prod.image_preview ? '✓ नया अपलोड' : '✓ प्रोडक्ट'}</span>
                </div>
              ` : ''}
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">उत्पाद का नाम (Title / Name)*</label>
              <input type="text" value="${escapeHtml(prodTitle)}" onchange="window.updateProduct(${idx}, 'title', this.value); window.updateProduct(${idx}, 'name', this.value);" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="उदा. CFL Mineral Feed (1kg)"/>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">MRP (₹)*</label>
              <input type="number" value="${prodMrp}" onchange="window.updateProduct(${idx}, 'mrp', Number(this.value)); window.updateProduct(${idx}, 'price', Number(this.value)); window.renderProductsInBuilder();" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="650"/>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">छूट % (Discount %)</label>
              <div style="display:flex; align-items:center; gap:6px;">
                <input type="number" min="0" max="90" value="${prod.discount_pct !== undefined ? prod.discount_pct : 20}" onchange="window.updateProduct(${idx}, 'discount_pct', Number(this.value)); window.renderProductsInBuilder();" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="20"/>
                <span style="font-size:0.8rem; color:#fde047; font-weight:800;">%</span>
              </div>
              ${offerPrice ? `<div style="font-size:0.72rem; color:#4ade80; font-weight:800; margin-top:3px;">ऑफ़र मूल्य: ₹${offerPrice} (${prod.discount_pct || 0}% छूट)</div>` : ''}
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">बैज / श्रेणी (Badge)</label>
              <input type="text" value="${escapeHtml(prodBadge)}" onchange="window.updateProduct(${idx}, 'badge', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="उदा. दुग्ध वृद्धि बूस्टर"/>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">खुराक / डोज़ (Dose)</label>
              <input type="text" value="${escapeHtml(prodDose)}" onchange="window.updateProduct(${idx}, 'dose', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="50g दैनिक"/>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">WhatsApp ऑर्डर लिंक (वैकल्पिक)</label>
              <input type="text" value="${escapeHtml(prod.whatsapp_link || '')}" onchange="window.updateProduct(${idx}, 'whatsapp_link', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="https://wa.me/917974422572"/>
            </div>
          </div>
          <div>
            <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">उत्पाद विवरण (Description)</label>
            <textarea rows="2" onchange="window.updateProduct(${idx}, 'description', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.78rem;" placeholder="उत्पाद के लाभ व उपयोग...">${escapeHtml(prodDesc)}</textarea>
          </div>
        </div>
      `;
    }).join('');
  }
  window.renderProductsInBuilder = renderProductsInBuilder;
  window.updateProduct = function(idx, field, val) { if (currentProducts[idx]) currentProducts[idx][field] = val; };
  window.removeProduct = function(idx) { currentProducts.splice(idx, 1); renderProductsInBuilder(); };

  // -------------------------------------------------------------
  // PAGE KPI SECTIONS RENDER (Health Sub-pages: Symptoms / Yoga / Remedy)
  // -------------------------------------------------------------
  function renderPageKpiSectionsInBuilder() {
    const wrap = document.getElementById('pe_page_kpi_sections_container');
    if (!wrap) return;
    if (currentPageKpiSections.length === 0) {
      wrap.innerHTML = '<div style="color:var(--admin-muted);font-size:0.8rem;text-align:center;padding:12px;">कोई KPI सेक्शन नहीं है। "+ नया KPI सेक्शन जोड़ें" बटन दबाएं। (जैसे: मुख्य लक्षण, योगासन, घरेलू उपाय)</div>';
      return;
    }
    wrap.innerHTML = currentPageKpiSections.map((sec, idx) => {
      const safeImg = escapeHtml(getPreviewImgSrc(sec, 'image', ''));
      const itemsStr = Array.isArray(sec.items) ? sec.items.join('\n') : (sec.items || '');
      return `
        <div style="background:#0f172a; border:1.5px solid #0284c750; border-radius:10px; padding:14px; position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:1.4rem;">${escapeHtml(sec.icon || '✨')}</span>
              <span style="font-weight:800; color:#38bdf8; font-size:0.92rem;">KPI सेक्शन #${idx + 1}: ${escapeHtml(sec.title || '')}</span>
            </div>
            <button type="button" onclick="window.removePageKpiSection(${idx})" style="background:transparent; border:none; color:#ef4444; font-weight:800; cursor:pointer; font-size:0.82rem;">&times; हटाएं</button>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px; margin-bottom:10px;">
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">बैनर इमेज (WebP — auto: images/kpi/)</label>
              <input type="text" value="${escapeHtml(sec.image || '')}" onchange="window.updatePageKpiSection(${idx}, 'image', this.value); window.renderPageKpiSectionsInBuilder();" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;"/>
              <div style="display:flex; gap:6px; margin-top:4px;">
                <input type="file" id="kpi_sec_file_${idx}" accept="image/*" style="display:none;" onchange="window.handleAdminImageUpload(event, 'kpi_section', ${idx}, 'image')">
                <button type="button" onclick="document.getElementById('kpi_sec_file_${idx}').click()" class="admin-button small-button" style="background:#0284c7; color:#fff; padding:3px 8px; font-size:0.72rem; font-weight:800;">📁 बैनर अपलोड (WebP)</button>
              </div>
              ${(sec.image_preview || sec.image) ? `
                <div style="margin-top:6px; display:flex; align-items:center; gap:8px;">
                  <img src="${escapeHtml(sec.image_preview || sec.image || '')}" alt="Preview" style="height:40px; width:65px; border-radius:4px; object-fit:cover; border:1px solid #0284c7; display:block;" onerror="this.src='/images/banners/health-banner.jpeg'" />
                  <span style="font-size:0.72rem; color:#86efac; font-weight:700;">${sec.image_preview ? '✓ नया अपलोड' : '✓ सेक्शन'}</span>
                </div>
              ` : ''}
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">सेक्शन शीर्षक (Title)</label>
              <input type="text" value="${escapeHtml(sec.title || '')}" onchange="window.updatePageKpiSection(${idx}, 'title', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="जैसे: मुख्य लक्षण, योगासन, उपाय"/>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">आइकन इमोजी (Icon)</label>
              <input type="text" value="${escapeHtml(sec.icon || '✨')}" onchange="window.updatePageKpiSection(${idx}, 'icon', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="✨ 🩺 🧘 🌿"/>
            </div>
            <div>
              <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">🔊 ऑडियो KPI टेक्स्ट (यह बोला जाएगा)</label>
              <input type="text" value="${escapeHtml(sec.audio_kpi || '')}" onchange="window.updatePageKpiSection(${idx}, 'audio_kpi', this.value)" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.8rem;" placeholder="इस सेक्शन का ऑडियो परिचय..."/>
            </div>
          </div>
          <div>
            <label style="font-size:0.72rem; color:var(--admin-muted); display:block;">📋 आइटम्स की सूची (एक लाइन = एक आइटम) — लक्षण / योगासन / उपाय</label>
            <textarea rows="4" onchange="window.updatePageKpiSection(${idx}, 'items', this.value.split('\\n').map(s=>s.trim()).filter(s=>s))" class="admin-input" style="width:100%; padding:5px 8px; font-size:0.78rem; font-family:inherit;" placeholder="बार-बार पेशाब आना&#10;थकान व कमजोरी&#10;प्यास अधिक लगना">${escapeHtml(itemsStr)}</textarea>
          </div>
        </div>
      `;
    }).join('');
  }
  window.renderPageKpiSectionsInBuilder = renderPageKpiSectionsInBuilder;
  window.updatePageKpiSection = function(idx, field, val) { if (currentPageKpiSections[idx]) currentPageKpiSections[idx][field] = val; };
  window.removePageKpiSection = function(idx) { currentPageKpiSections.splice(idx, 1); renderPageKpiSectionsInBuilder(); };

  // Context-aware section show/hide based on page category and active page ID
  function updateContextualSections(category) {
    const healthSection = document.getElementById('pe-section-health-cards');
    const cropSection = document.getElementById('pe-section-crop-cards');
    const pashuSection = document.getElementById('pe-section-pashu-cards');
    const pageKpiSection = document.getElementById('pe-section-page-kpi');
    const cbSection = document.getElementById('pe-section-clinical-breakdown');
    const netsurfSection = document.getElementById('pe-sec-netsurf-plan');
    const chipNetsurf = document.getElementById('pe-chip-netsurf');
    const navNetsurf = document.getElementById('pe-nav-netsurf');

    const isNetsurf = (editingPageId === 'page_netsurf_career' || category === 'Career & Direct Selling');
    const isPashu = (editingPageId === 'page_cattle_care' || category === 'Livestock' || (editingPageId && editingPageId.startsWith('page_pashu_')));
    const isHealthSubPage = (category === 'Healthcare Sub-page') || (editingPageId && editingPageId.startsWith('page_health_') && editingPageId !== 'page_health_hub');
    const isAgriSubPage = (editingPageId && editingPageId.startsWith('page_agri_')) || (category === 'Agriculture' && editingPageId !== 'page_agriculture');
    const isAgri = (category === 'Agriculture' || category === 'eBooks' || category === 'Core') && !isNetsurf && !isPashu;
    const showHealth = (category === 'Health' || category === 'Healthcare' || category === 'Core') && !isNetsurf && !isPashu;

    if (netsurfSection) netsurfSection.style.display = isNetsurf ? 'block' : 'none';
    if (chipNetsurf) chipNetsurf.style.display = isNetsurf ? 'inline-block' : 'none';
    if (navNetsurf) navNetsurf.style.display = isNetsurf ? 'block' : 'none';
    
    // Enable Clinical Breakdown / Diagnostics cards on Agri sub-pages, Pashu sub-pages, and Health sub-pages
    if (cbSection) {
      cbSection.style.display = (isPashu || isHealthSubPage || isAgriSubPage) ? 'block' : 'none';
      const cbHeaderSpan = cbSection.querySelector('.admin-section-title span') || cbSection.querySelector('span');
      if (cbHeaderSpan) {
        if (isAgriSubPage) cbHeaderSpan.textContent = '🌾 9.1 प्रमुख फसल समस्याएं, रोग व सटीक समाधान (Crop Diagnostics & Remedies)';
        else if (isPashu) cbHeaderSpan.textContent = '🐄 9.1 प्रमुख पशु रोग, लक्षण व सटीक समाधान (Livestock Diagnostics & Care)';
        else cbHeaderSpan.textContent = '🩺 9.1 मुख्य स्वास्थ्य समस्याएं, लक्षण व समाधान (Clinical Breakdown)';
      }
    }
    
    if (healthSection) healthSection.style.display = (showHealth && !isHealthSubPage) ? 'block' : 'none';
    // Only show generic cropSection on main ebook/agri hub, hide on specific sub-pages to prevent confusion
    if (cropSection) cropSection.style.display = (isAgri && !isAgriSubPage) ? 'block' : 'none';
    if (pashuSection) pashuSection.style.display = (isPashu && editingPageId === 'page_cattle_care') ? 'block' : 'none';
    if (pageKpiSection) pageKpiSection.style.display = isHealthSubPage ? 'block' : 'none';
  }
  window.updateContextualSections = updateContextualSections;

  // -------------------------------------------------------------
  // TABLE & ACTIONS (Compact 5-Column Directory with Category Filter Pills)
  // -------------------------------------------------------------
  function renderCategoryFilterPills() {
    const bar = document.getElementById('pe_cat_filter_bar');
    if (!bar) return;

    const categories = [
      { id: 'all', label: 'All Pages' },
      { id: 'Core', label: 'Core / Home' },
      { id: 'eBooks', label: 'eBooks' },
      { id: 'Agriculture', label: 'Agriculture (कृषि)' },
      { id: 'Livestock', label: 'Livestock (पशु पालन)' },
      { id: 'Health', label: 'Health & Care' },
      { id: 'Book Landing Page', label: 'Book Landing' },
      { id: 'Utilities', label: 'Utilities' },
      { id: 'User Area', label: 'User Area' }
    ];

    const counts = { all: allPages.length };
    categories.slice(1).forEach(c => {
      counts[c.id] = allPages.filter(p => {
        const cat = (p.category || '').toLowerCase();
        if (c.id === 'Health') return cat.includes('health');
        if (c.id === 'Core') return cat === 'core';
        if (c.id === 'Agriculture') return cat.includes('agri');
        if (c.id === 'Livestock') return cat.includes('live') || cat.includes('pashu');
        if (c.id === 'Book Landing Page') return cat.includes('landing');
        return cat === c.id.toLowerCase();
      }).length;
    });

    bar.innerHTML = categories.map(c => {
      const isActive = activeCategoryFilter === c.id;
      const count = counts[c.id] !== undefined ? counts[c.id] : 0;
      return `
        <button type="button" class="admin-button small-button" onclick="window.setPageCategoryFilter('${c.id}')"
          style="border-radius: 20px; padding: 4px 12px; font-size: 0.78rem; font-weight: 700; transition: all 0.2s ease; cursor: pointer;
                 background: ${isActive ? '#2563eb' : 'rgba(255,255,255,0.05)'};
                 color: ${isActive ? '#fff' : 'var(--admin-muted)'};
                 border: 1px solid ${isActive ? '#3b82f6' : 'var(--admin-border)'};">
          ${c.label} <span style="font-size: 0.7rem; opacity: 0.85; margin-left: 3px;">(${count})</span>
        </button>
      `;
    }).join('');
  }

  window.setPageCategoryFilter = function(catId) {
    activeCategoryFilter = catId;
    pagesCurrentPage = 1;
    renderCategoryFilterPills();
    renderPagesTable();
  };

  function renderPagesTable() {
    renderCategoryFilterPills();

    const wrap = document.getElementById('pe_table_container');
    if (!wrap) return;

    const countBadge = document.getElementById('pe_total_pages_count');

    const q = (searchInput?.value || '').toLowerCase().trim();
    const filtered = allPages.filter(p => {
      if (activeCategoryFilter !== 'all') {
        const cat = (p.category || '').toLowerCase();
        let catMatch = false;
        if (activeCategoryFilter === 'Health') catMatch = cat.includes('health');
        else if (activeCategoryFilter === 'Core') catMatch = (cat === 'core');
        else if (activeCategoryFilter === 'Agriculture') catMatch = cat.includes('agri');
        else if (activeCategoryFilter === 'Livestock') catMatch = cat.includes('live') || cat.includes('pashu');
        else if (activeCategoryFilter === 'Book Landing Page') catMatch = cat.includes('landing');
        else catMatch = (cat === activeCategoryFilter.toLowerCase());
        if (!catMatch) return false;
      }
      if (!q) return true;
      return (p.name || '').toLowerCase().includes(q) ||
             (p.url || '').toLowerCase().includes(q) ||
             (p.slug || '').toLowerCase().includes(q) ||
             (p.category || '').toLowerCase().includes(q);
    });

    if (countBadge) {
      countBadge.textContent = `${filtered.length} / ${allPages.length} Pages`;
    }

    if (filtered.length === 0) {
      wrap.innerHTML = '<div style="text-align:center;padding:2rem;color:var(--admin-muted);">कोई पेज नहीं मिला।</div>';
      return;
    }

    const totalPages = Math.ceil(filtered.length / pagesPageSize) || 1;
    if (pagesCurrentPage > totalPages) pagesCurrentPage = totalPages;
    if (pagesCurrentPage < 1) pagesCurrentPage = 1;

    const startIdx = (pagesCurrentPage - 1) * pagesPageSize;
    const endIdx = Math.min(startIdx + pagesPageSize, filtered.length);
    const paginated = filtered.slice(startIdx, endIdx);

    wrap.innerHTML = `
      <table class="admin-table" style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr>
            <th style="min-width: 220px;">पेज व रूट (Page & Route)</th>
            <th style="min-width: 110px;">कैटेगरी</th>
            <th style="min-width: 200px;">मॉड्यूल्स व सामग्री (Modules)</th>
            <th style="min-width: 90px; text-align: center;">स्थिति</th>
            <th style="min-width: 130px; text-align: center;">एक्शन</th>
          </tr>
        </thead>
        <tbody>
          ${paginated.map(p => {
            const isLive = p.status === 'active';
            const slidesCount = (p.hero_slides || []).length;
            const secCount = (p.sections_order || []).length;

            return `
              <tr>
                <td>
                  <div style="font-weight: 800; color: #f8fafc; font-size: 0.92rem; margin-bottom: 3px;">${escapeHtml(p.name)}</div>
                  <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                    <a href="${p.url}" target="_blank" style="font-size: 0.74rem; color: #10b981; background: rgba(16,185,129,0.1); padding: 2px 6px; border-radius: 4px; text-decoration: none; font-weight: 600;">
                      ${escapeHtml(p.url)}
                    </a>
                    <span style="font-size: 0.72rem; color: #64748b;">(${escapeHtml(p.slug || p.id)})</span>
                  </div>
                  ${p.ticker_text ? `<div style="font-size: 0.72rem; color: var(--admin-muted); margin-top: 2px;">📢 ${escapeHtml(p.ticker_text.substring(0, 48))}...</div>` : ''}
                </td>
                <td>
                  <span style="font-size: 0.74rem; background: rgba(59,130,246,0.15); color: #38bdf8; padding: 3px 8px; border-radius: 6px; font-weight: 700; white-space: nowrap;">
                    ${escapeHtml(p.category || 'General')}
                  </span>
                </td>
                <td>
                  <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                    <span style="font-size: 0.72rem; background: rgba(168,85,247,0.15); color: #c084fc; padding: 2px 6px; border-radius: 4px; font-weight: 700;">
                      🖼️ ${slidesCount} Slides
                    </span>
                    <span style="font-size: 0.72rem; background: rgba(30,58,138,0.3); color: #93c5fd; padding: 2px 6px; border-radius: 4px; font-weight: 700;">
                      📑 ${secCount} Secs
                    </span>
                    ${p.products && p.products.length ? `<span style="font-size:0.72rem; background:rgba(234,179,8,0.15); color:#facc15; padding:2px 6px; border-radius:4px; font-weight:700;">🛍️ ${p.products.length} Prod</span>` : ''}
                    ${p.audio_script ? `<span style="font-size:0.72rem; background:rgba(16,185,129,0.15); color:#34d399; padding:2px 6px; border-radius:4px; font-weight:700;">🎙️ Audio</span>` : ''}
                    ${p.floating_banner?.enabled ? `<span style="font-size:0.72rem; background:rgba(236,72,153,0.15); color:#f472b6; padding:2px 6px; border-radius:4px; font-weight:700;">🔮 3D Float</span>` : ''}
                    ${p.fb_pixel !== false ? `<span style="font-size:0.7rem; background:rgba(37,99,235,0.12); color:#60a5fa; padding:2px 5px; border-radius:4px;">🔵 Pixel</span>` : ''}
                  </div>
                </td>
                <td style="text-align: center;">
                  <button type="button" onclick="window.toggleSitePageStatus('${p.id}')" class="admin-button small-button" style="background:${isLive ? 'rgba(22,163,74,0.15)' : 'rgba(239,68,68,0.15)'};color:${isLive ? '#16a34a' : '#ef4444'};border:1px solid ${isLive ? '#16a34a' : '#ef4444'};padding:3px 8px;border-radius:6px;font-size:0.76rem;font-weight:800; cursor: pointer;">
                    ${isLive ? '🟢 Live' : '🔴 Draft'}
                  </button>
                </td>
                <td style="text-align: center;">
                  <div style="display: flex; gap: 6px; align-items: center; justify-content: center;">
                    <button type="button" onclick="window.editSitePage('${p.id}')" class="admin-button small-button" style="background: #f59e0b; color: #000; font-weight: 900; padding: 4px 10px; font-size: 0.78rem;" title="एडिट स्टूडियो खोलें">
                      ✏️ एडिट
                    </button>
                    <a href="${p.url}" target="_blank" class="admin-button small-button" style="background: #2563eb; color: #fff; text-decoration: none; font-weight: 700; padding: 4px 8px; font-size: 0.78rem;" title="लाइव देखें">
                      👁️ देखें
                    </a>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <!-- Directory Pagination Controller Bar -->
      <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 16px; background:#0f172a; border-top:1px solid var(--admin-border); flex-wrap:wrap; gap:10px; margin-top:8px; border-radius:0 0 10px 10px;">
        <div style="font-size:0.8rem; color:var(--admin-muted);">
          पेज <strong style="color:#38bdf8;">${pagesCurrentPage}</strong> का <strong style="color:#f8fafc;">${totalPages}</strong> (दिख रहे हैं: ${startIdx + 1}–${endIdx} / कुल: ${filtered.length} पेजेस)
        </div>
        ${totalPages > 1 ? `
        <div style="display:flex; gap:6px; align-items:center;">
          <button type="button" onclick="window.changePagesPage(${pagesCurrentPage - 1})" ${pagesCurrentPage <= 1 ? 'disabled' : ''} class="admin-button small-button" style="padding:4px 10px; font-size:0.78rem; opacity:${pagesCurrentPage <= 1 ? '0.35' : '1'}; cursor:${pagesCurrentPage <= 1 ? 'not-allowed' : 'pointer'};">
            ◀ पिछला
          </button>
          ${Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNo => `
            <button type="button" onclick="window.changePagesPage(${pageNo})" class="admin-button small-button" style="padding:4px 10px; font-size:0.78rem; background:${pageNo === pagesCurrentPage ? '#2563eb' : 'transparent'}; color:#fff; border:1px solid ${pageNo === pagesCurrentPage ? '#3b82f6' : 'var(--admin-border)'}; font-weight:${pageNo === pagesCurrentPage ? '900' : '600'};">
              ${pageNo}
            </button>
          `).join('')}
          <button type="button" onclick="window.changePagesPage(${pagesCurrentPage + 1})" ${pagesCurrentPage >= totalPages ? 'disabled' : ''} class="admin-button small-button" style="padding:4px 10px; font-size:0.78rem; opacity:${pagesCurrentPage >= totalPages ? '0.35' : '1'}; cursor:${pagesCurrentPage >= totalPages ? 'not-allowed' : 'pointer'};">
            अगला ▶
          </button>
        </div>
        ` : ''}
      </div>
    `;
  }

  window.changePagesPage = function(pageNo) {
    pagesCurrentPage = pageNo;
    renderPagesTable();
  };

  window.editSitePage = function(pageId) {
    const p = allPages.find(x => x.id === pageId);
    if (!p) return;

    editingPageId = p.id;
    document.getElementById('page-editor-form-title').textContent = `✏️ पेज एडिट करें: ${p.name}`;
    const footerBadge = document.getElementById('pe_footer_active_badge');
    if (footerBadge) footerBadge.textContent = `✏️ ${p.name || 'Site Page'}`;
    document.getElementById('pe_input_slug').value = p.slug || p.id;
    document.getElementById('pe_input_name').value = p.name || '';
    document.getElementById('pe_input_url').value = p.url || '';
    document.getElementById('pe_select_category').value = p.category || 'eBooks';
    document.getElementById('pe_select_status').value = p.status || 'active';
    document.getElementById('pe_input_theme_primary').value = p.theme_primary || '#15803d';
    document.getElementById('pe_input_ticker').value = p.ticker_text || '';
    document.getElementById('pe_chk_fb').checked = p.fb_pixel !== false;
    document.getElementById('pe_chk_ga').checked = p.ga_tag !== false;
    document.getElementById('pe_input_wa_number').value = p.whatsapp_support?.number || '919876543210';
    document.getElementById('pe_input_wa_prompt').value = p.whatsapp_support?.prompt || '';
    
    // Audio Narration inputs
    const audioTitleEl = document.getElementById('pe_input_audio_title');
    const audioScriptEl = document.getElementById('pe_input_audio_script');
    const audioUrlEl = document.getElementById('pe_input_audio_url');
    if (audioTitleEl) audioTitleEl.value = p.audio_title || p.name || '';
    if (audioScriptEl) audioScriptEl.value = p.audio_script || '';
    if (audioUrlEl) audioUrlEl.value = p.audio_url || '';

    // Social Sharing, OG & WhatsApp Custom Share Message
    const ogTitleEl = document.getElementById('pe_input_og_title');
    const ogImgEl = document.getElementById('pe_input_og_image');
    const ogDescEl = document.getElementById('pe_input_og_description');
    const shareMsgEl = document.getElementById('pe_input_share_message');
    if (ogTitleEl) ogTitleEl.value = p.og_title || '';
    if (ogImgEl) ogImgEl.value = p.og_image || '';
    if (ogDescEl) ogDescEl.value = p.og_description || '';
    if (shareMsgEl) shareMsgEl.value = p.share_message || '';

    const ogPrevWrap = document.getElementById('pe_og_image_preview');
    const ogPrevImg = document.getElementById('pe_og_image_preview_img');
    if (ogPrevWrap && ogPrevImg) {
      if (p.og_image) {
        ogPrevImg.src = p.og_image;
        ogPrevWrap.style.display = 'block';
      } else {
        ogPrevWrap.style.display = 'none';
      }
    }

    // Reviews & FAQs dynamic headings & badges
    const revHeadEl = document.getElementById('pe_input_reviews_heading');
    const revBadgeEl = document.getElementById('pe_input_reviews_badge');
    if (revHeadEl) revHeadEl.value = p.reviews_heading || '';
    if (revBadgeEl) revBadgeEl.value = p.reviews_badge || '';

    const faqsHeadEl = document.getElementById('pe_input_faqs_heading');
    const faqsBadgeEl = document.getElementById('pe_input_faqs_badge');
    if (faqsHeadEl) faqsHeadEl.value = p.faqs_heading || '';
    if (faqsBadgeEl) faqsBadgeEl.value = p.faqs_badge || '';

    // 3.1B Clinical Breakdown & Diet/Exercise
    const cbData = p.clinical_breakdown || {};
    const cbBadgeEl = document.getElementById('pe_input_cb_badge');
    const cbTitleEl = document.getElementById('pe_input_cb_title');
    const cbSubtitleEl = document.getElementById('pe_input_cb_subtitle');

    if (cbBadgeEl) cbBadgeEl.value = cbData.badge_text || '🔬 वैज्ञानिक विश्लेषण';
    if (cbTitleEl) cbTitleEl.value = cbData.main_title || '';
    if (cbSubtitleEl) cbSubtitleEl.value = cbData.subtitle || '';

    if (Array.isArray(cbData.cards) && cbData.cards.length > 0) {
      currentCbCards = JSON.parse(JSON.stringify(cbData.cards));
    } else {
      currentCbCards = [];
    }
    renderCbCardsInBuilder();

    const deData = p.diet_exercise || {};
    const dietData = deData.diet || {};
    const exData = deData.exercise || {};

    const dietTitleEl = document.getElementById('pe_input_diet_title');
    const dietItemsEl = document.getElementById('pe_input_diet_items');
    const exTitleEl = document.getElementById('pe_input_exercise_title');
    const exItemsEl = document.getElementById('pe_input_exercise_items');

    if (dietTitleEl) dietTitleEl.value = dietData.title || '';
    if (dietItemsEl) dietItemsEl.value = Array.isArray(dietData.items) ? dietData.items.join('\n') : (dietData.items || '');
    if (exTitleEl) exTitleEl.value = exData.title || '';
    if (exItemsEl) exItemsEl.value = Array.isArray(exData.items) ? exData.items.join('\n') : (exData.items || '');

    // 3.0 Floating 3D Banner & Live Animation Layer
    const floatChk = document.getElementById('pe_chk_floating_banner');
    const floatImg = document.getElementById('pe_input_floating_banner_img');
    const floatTitle = document.getElementById('pe_input_floating_banner_title');
    const floatLink = document.getElementById('pe_input_floating_banner_link');
    const floatAnim = document.getElementById('pe_select_floating_banner_anim');
    const floatPrevWrap = document.getElementById('pe_floating_banner_preview');
    const floatPrevImg = document.getElementById('pe_floating_banner_preview_img');

    const fbData = p.floating_banner || {};
    if (floatChk) {
      floatChk.checked = Boolean(fbData.enabled);
      window.updateFloatingBannerToggleUI(floatChk.checked);
    }
    if (floatImg) floatImg.value = fbData.image || '';
    if (floatTitle) floatTitle.value = fbData.badge_title || '';
    if (floatLink) floatLink.value = fbData.action_link || '';
    if (floatAnim) floatAnim.value = fbData.animation || 'ublFloatBook3D';


    if (floatPrevWrap && floatPrevImg) {
      if (fbData.image) {
        floatPrevImg.src = fbData.image;
        floatPrevWrap.style.display = 'block';
      } else {
        floatPrevWrap.style.display = 'none';
      }
    }

    // Studio Category Pill in top bar
    const studioCatPill = document.getElementById('pe_studio_cat_pill');
    if (studioCatPill) {
      studioCatPill.textContent = `${p.category || 'eBooks'} • ${p.slug || p.id}`;
    }

    currentSlides = Array.isArray(p.hero_slides) ? JSON.parse(JSON.stringify(p.hero_slides)) : [];
    currentSectionsOrder = Array.isArray(p.sections_order) && p.sections_order.length > 0 ? [...p.sections_order] : ALL_SECTION_DEFS.map(s => s.key);
    currentHiddenSections = Array.isArray(p.hidden_sections) ? [...p.hidden_sections] : [];
    currentKpiCards = Array.isArray(p.kpi_cards) ? JSON.parse(JSON.stringify(p.kpi_cards)) : [];
    currentVideos = Array.isArray(p.videos) ? JSON.parse(JSON.stringify(p.videos)) : [];
    currentMarketingCards = Array.isArray(p.marketing_cards) ? JSON.parse(JSON.stringify(p.marketing_cards)) : [];
    currentReviews = Array.isArray(p.reviews) ? JSON.parse(JSON.stringify(p.reviews)) : [];
    currentFaqs = Array.isArray(p.faqs) ? JSON.parse(JSON.stringify(p.faqs)) : [];
    // Categorical domain separation: Health sub-pages, Livestock, Agri
    const isHealthSubPage = (p.category === 'Healthcare Sub-page') || (p.id && p.id.startsWith('page_health_') && p.id !== 'page_health_hub');
    const isLivestockPage = (p.category === 'Livestock') || (p.category === 'Pashupalan') || (p.id && (p.id.includes('pashu') || p.id === 'page_cattle_care'));
    const isAgriPage = (p.category === 'Agriculture') || (p.id && p.id.startsWith('page_agri_'));
    currentHealthDiseases = Array.isArray(p.health_diseases) ? JSON.parse(JSON.stringify(p.health_diseases)) : ((isHealthSubPage || isLivestockPage || isAgriPage) ? [] : JSON.parse(JSON.stringify(DEFAULT_HEALTH_DISEASES)));
    currentCrops = Array.isArray(p.crops) ? JSON.parse(JSON.stringify(p.crops)) : ((isHealthSubPage || isLivestockPage) ? [] : (isAgriPage ? [] : JSON.parse(JSON.stringify(DEFAULT_CROPS_LIST))));
    currentPashuCards = Array.isArray(p.pashu_cards) ? JSON.parse(JSON.stringify(p.pashu_cards)) : ((isHealthSubPage || isAgriPage) ? [] : JSON.parse(JSON.stringify(DEFAULT_PASHU_LIST)));
    currentProducts = Array.isArray(p.products) ? JSON.parse(JSON.stringify(p.products)) : [];
    // Auto sync & enrich with master products catalog
    if (Array.isArray(masterProducts) && masterProducts.length > 0) {
      if ((p.id === 'page_health' || p.slug === 'health') && currentProducts.length === 0) {
        currentProducts = masterProducts.filter(m => m.category === 'health').map(m => ({
          id: m.id,
          title: m.name,
          name: m.name,
          description: m.description,
          image: m.image,
          mrp: m.mrp,
          price: (m.discount_pct > 0) ? Math.round(m.mrp * (1 - m.discount_pct / 100)) : (m.discounted_price || m.mrp),
          discount_pct: m.discount_pct !== undefined ? m.discount_pct : 0,
          pack_size: m.pack_size || '',
          dose: m.dose || '',
          badge: m.badge || '🌿 स्वास्थ्य नेचुरामोरे',
          whatsapp_link: 'https://wa.me/917974422572'
        }));
      } else if (p.id === 'page_cattle_care' || p.slug === 'pashu-palan') {
        const cattleMasters = masterProducts.filter(m => m.category === 'cattle');
        if (cattleMasters.length > 0) {
          currentProducts = cattleMasters.map(m => ({
            id: m.id,
            title: m.name,
            name: m.name,
            description: m.description,
            image: m.image,
            mrp: m.mrp,
            price: (m.discount_pct > 0) ? Math.round(m.mrp * (1 - m.discount_pct / 100)) : (m.discounted_price || m.mrp),
            discount_pct: m.discount_pct !== undefined ? m.discount_pct : 0,
            pack_size: m.pack_size || '',
            dose: m.dose || '',
            badge: m.badge || '🐄 पशु पोषण',
            whatsapp_link: 'https://wa.me/917974422572'
          }));
        }
      } else {
        currentProducts.forEach(prod => {
          const m = masterProducts.find(x => 
            (x.id && prod.id && String(x.id).toLowerCase() === String(prod.id).toLowerCase()) ||
            (x.name && prod.name && x.name.trim().toLowerCase() === prod.name.trim().toLowerCase()) ||
            (x.name && prod.title && x.name.trim().toLowerCase() === prod.title.trim().toLowerCase())
          );
          if (m) {
            prod.id = m.id;
            prod.title = m.name;
            prod.name = m.name;
            prod.mrp = m.mrp;
            prod.discount_pct = m.discount_pct !== undefined ? m.discount_pct : 0;
            prod.price = (prod.discount_pct > 0) ? Math.round(prod.mrp * (1 - prod.discount_pct / 100)) : (m.discounted_price || prod.mrp);
            if (m.pack_size) prod.pack_size = m.pack_size;
            if (m.dose) prod.dose = m.dose;
            if (m.badge) prod.badge = m.badge;
            if (m.image && !m.image.includes('logo.png')) prod.image = m.image;
          }
        });
      }
    }
    currentPageKpiSections = Array.isArray(p.page_kpi_sections) ? JSON.parse(JSON.stringify(p.page_kpi_sections)) : [];
    currentDietImages = Array.isArray(dietData.images) ? JSON.parse(JSON.stringify(dietData.images)) : [];
    currentExerciseImages = Array.isArray(exData.images) ? JSON.parse(JSON.stringify(exData.images)) : [];

    renderHeroSlidesInBuilder();
    renderSectionsReorderingList();
    renderKpiCardsInBuilder();
    renderMarketingCardsInBuilder();
    renderVideosInBuilder();
    renderReviewsInBuilder();
    renderFaqsInBuilder();
    renderHealthCardsInBuilder();
    renderCropCardsInBuilder();
    renderPashuCardsInBuilder();
    renderProductsInBuilder();
    renderPageKpiSectionsInBuilder();
    renderDietImagesInBuilder();
    renderExerciseImagesInBuilder();

    // 10.3 Populate Netsurf Career Plan Fields
    const nsPlan = p.netsurf_plan || {};
    const isNetsurfPage = p.id === 'page_netsurf_career' || p.category === 'Career & Direct Selling';

    const nsLegacyEl = document.getElementById('pe_input_ns_legacy');
    const nsSloganEl = document.getElementById('pe_input_ns_slogan');
    const nsZeroEgressEl = document.getElementById('pe_input_ns_zero_egress');
    const nsRetailMarginEl = document.getElementById('pe_input_ns_retail_margin');
    const nsRetailPayoutEl = document.getElementById('pe_input_ns_retail_payout');
    const nsCustDiscountEl = document.getElementById('pe_input_ns_customer_discount');
    const nsAutoshipEl = document.getElementById('pe_input_ns_autoship_offer');
    const nsTeamTurnoverEl = document.getElementById('pe_input_ns_team_turnover');
    const nsGenSlabsEl = document.getElementById('pe_input_ns_generation_slabs');
    const nsClosingCycleEl = document.getElementById('pe_input_ns_closing_cycle');
    const nsMaxCappingEl = document.getElementById('pe_input_ns_max_capping');
    const nsCareerStepsEl = document.getElementById('pe_input_ns_career_steps');
    const nsMediclaimEl = document.getElementById('pe_input_ns_mediclaim');
    const nsAccidentalEl = document.getElementById('pe_input_ns_accidental');
    const nsNaturalDeathEl = document.getElementById('pe_input_ns_natural_death');
    const nsTourRewardsEl = document.getElementById('pe_input_ns_tour_rewards');

    if (nsLegacyEl) nsLegacyEl.value = nsPlan.legacy || (isNetsurfPage ? '26 वर्षों की अटूट विरासत (26 Years of Proven Excellence)' : '');
    if (nsSloganEl) nsSloganEl.value = nsPlan.slogan || (isNetsurfPage ? 'सम्पूर्ण डायरेक्ट सेलिंग व कंज्यूमर सेलिंग मॉडल' : '');
    if (nsZeroEgressEl) nsZeroEgressEl.value = nsPlan.zero_egress || (isNetsurfPage ? 'पारंपरिक नेटवर्क मार्केटिंग में 90% लोग मनी सर्कुलेशन और महंगे गैर-जरूरी प्रोडक्ट्स के कारण छोड़ जाते हैं। नेटसर्फ का Zero Egress फॉर्मूला दैनिक जरूरत के रिजल्ट-ओरिएंटेड प्रोडक्ट्स और ऑटोशिप रिपीट सेलिंग पर आधारित है।' : '');
    if (nsRetailMarginEl) nsRetailMarginEl.value = nsPlan.retail_margin || (isNetsurfPage ? '5% से 15% (साप्ताहिक खुदरा लाभ)' : '');
    if (nsRetailPayoutEl) nsRetailPayoutEl.value = nsPlan.retail_payout || (isNetsurfPage ? 'प्रत्येक सोमवार (Weekly Monday Closing & Payout)' : '');
    if (nsCustDiscountEl) nsCustDiscountEl.value = nsPlan.customer_discount || (isNetsurfPage ? '25% तक ग्राहक डिस्काउंट' : '');
    if (nsAutoshipEl) nsAutoshipEl.value = nsPlan.autoship_offer || (isNetsurfPage ? '5 महीने लगातार खरीदी पर 1 महीना मुफ़्त (5+1 Free Autoship)' : '');
    if (nsTeamTurnoverEl) nsTeamTurnoverEl.value = nsPlan.team_turnover || (isNetsurfPage ? '3%, 4%, 5% (₹25,000 व ₹50,000 स्लैब)' : '');
    if (nsGenSlabsEl) nsGenSlabsEl.value = nsPlan.generation_slabs || (isNetsurfPage ? '3% से 8% (10K=3%, 20K=4%, 40K=5%, 80K=6%, 1.2L=7%, 1.6L+=8%)' : '');
    if (nsClosingCycleEl) nsClosingCycleEl.value = nsPlan.closing_cycle || (isNetsurfPage ? '15-15 दिन में क्लोजिंग (Bi-monthly Payout)' : '');
    if (nsMaxCappingEl) nsMaxCappingEl.value = nsPlan.max_capping || (isNetsurfPage ? '₹8,19,250 (प्रत्येक 15 दिन की अधिकतम कैपिंग)' : '');
    if (nsCareerStepsEl) nsCareerStepsEl.value = nsPlan.career_steps || (isNetsurfPage ? '1. डायरेक्ट सेलर (Direct Seller) - 25% छूट व 5% रिटेल मुनाफा\n2. क्लब एग्जीक्यूटिव (Club Executive) - 10% रिटेल + 3% टर्नओवर\n3. सिल्वर अचीवर (Silver Achiever) - 15% रिटेल + 4% टर्नओवर + 3% जनरेशन\n4. गोल्ड अचीवर (Gold Achiever) - 5% टर्नओवर + 5% जनरेशन + डोमेस्टिक टूर\n5. प्लेटिनम क्लब (Platinum Club) - ₹2 लाख+ क्लोजिंग + इंटरनेशनल टूर\n6. डायमंड क्लब (Diamond Club) - ₹5 लाख+ क्लोजिंग + कार फंड + फैमिली सिक्योरिटी\n7. किंग व क्वीन क्लब (King & Queen Club) - ₹8,19,250 कैपिंग + आजीवन रॉयल्टी' : '');
    if (nsMediclaimEl) nsMediclaimEl.value = nsPlan.mediclaim || (isNetsurfPage ? '₹3,00,000 तक पारिवारिक मेडिक्लेम सुरक्षा' : '');
    if (nsAccidentalEl) nsAccidentalEl.value = nsPlan.accidental || (isNetsurfPage ? '₹2,00,000 से ₹25,00,000 दुर्घटना सुरक्षा कवर' : '');
    if (nsNaturalDeathEl) nsNaturalDeathEl.value = nsPlan.natural_death || (isNetsurfPage ? 'आकस्मिक निधन पर नॉमिनी के नाम बिज़नेस ट्रांसफर व निरंतर पेआउट' : '');
    if (nsTourRewardsEl) nsTourRewardsEl.value = nsPlan.tour_rewards || (isNetsurfPage ? 'वर्ष में 2 बार फ्री राष्ट्रीय व अंतरराष्ट्रीय टूर रिवॉर्ड्स' : '');

    // Populate Ladder Header & Steps
    const ladderHead = p.ladder_header || {};
    const ladderTitleEl = document.getElementById('pe_input_ns_ladder_title');
    const ladderBadgeEl = document.getElementById('pe_input_ns_ladder_badge');
    const ladderSubEl = document.getElementById('pe_input_ns_ladder_subtitle');

    if (ladderTitleEl) ladderTitleEl.value = ladderHead.title || (isNetsurfPage ? 'स्टेप लैडर: ज़ीरो से ₹8,19,250 हीरो बनने का सफर' : '');
    if (ladderBadgeEl) ladderBadgeEl.value = ladderHead.badge || (isNetsurfPage ? '🪜 सफलता की सीढ़ी' : '');
    if (ladderSubEl) ladderSubEl.value = ladderHead.subtitle || (isNetsurfPage ? 'आरोग्यम के डिजिटल रोडमैप पर हर डिस्ट्रीब्यूटर चरणबद्ध तरीके से आगे बढ़ता है। नीचे दिए गए 7 चरणों को समझें:' : '');

    if (Array.isArray(p.career_ladder) && p.career_ladder.length > 0) {
      currentNsLadder = JSON.parse(JSON.stringify(p.career_ladder));
    } else if (Array.isArray(p.netsurf_steps) && p.netsurf_steps.length > 0) {
      currentNsLadder = JSON.parse(JSON.stringify(p.netsurf_steps));
    } else {
      currentNsLadder = [];
    }
    renderNsLadderInBuilder();

    openPageDrawer();
    setTimeout(() => updateContextualSections(p.category || 'eBooks'), 60);
  };

  window.toggleSitePageStatus = function(pageId) {
    const p = allPages.find(x => x.id === pageId);
    if (!p) return;
    p.status = p.status === 'active' ? 'draft' : 'active';
    savePagesToStorage();
    renderPagesTable();
    showToast(`स्टेटस बदला गया: ${p.status === 'active' ? '🟢 Live' : '🔴 Offline'}`, 'success');
  };

  function resetPageForm() {
    editingPageId = null;
    document.getElementById('page-editor-form-title').textContent = 'नया साइट पेज बनाएं (Universal Page Editor Drawer)';
    const footerBadge = document.getElementById('pe_footer_active_badge');
    if (footerBadge) footerBadge.textContent = '✨ नया साइट पेज (New Page)';
    document.getElementById('site-page-customizer-form')?.reset();
    const audioTitleEl = document.getElementById('pe_input_audio_title');
    const audioScriptEl = document.getElementById('pe_input_audio_script');
    const audioUrlEl = document.getElementById('pe_input_audio_url');
    if (audioTitleEl) audioTitleEl.value = '';
    if (audioScriptEl) audioScriptEl.value = '';
    if (audioUrlEl) audioUrlEl.value = '';

    const ogTitleEl = document.getElementById('pe_input_og_title');
    const ogImgEl = document.getElementById('pe_input_og_image');
    const ogDescEl = document.getElementById('pe_input_og_description');
    const shareMsgEl = document.getElementById('pe_input_share_message');
    if (ogTitleEl) ogTitleEl.value = '';
    if (ogImgEl) ogImgEl.value = '';
    if (ogDescEl) ogDescEl.value = '';
    if (shareMsgEl) shareMsgEl.value = '';

    const ogPrevWrap = document.getElementById('pe_og_image_preview');
    if (ogPrevWrap) ogPrevWrap.style.display = 'none';

    // Reset Reviews, FAQs, Clinical Breakdown & Diet
    ['pe_input_reviews_heading', 'pe_input_reviews_badge', 'pe_input_faqs_heading', 'pe_input_faqs_badge',
     'pe_input_cb_badge', 'pe_input_cb_title', 'pe_input_cb_subtitle',
     'pe_input_diet_title', 'pe_input_diet_items', 'pe_input_exercise_title', 'pe_input_exercise_items'].forEach(id => {
       const el = document.getElementById(id);
       if (el) el.value = '';
    });
    currentCbCards = [];
    renderCbCardsInBuilder();

    // Reset Floating 3D Banner
    const floatChk = document.getElementById('pe_chk_floating_banner');
    const floatImg = document.getElementById('pe_input_floating_banner_img');
    const floatTitle = document.getElementById('pe_input_floating_banner_title');
    const floatLink = document.getElementById('pe_input_floating_banner_link');
    const floatAnim = document.getElementById('pe_select_floating_banner_anim');
    const floatPrevWrap = document.getElementById('pe_floating_banner_preview');
    if (floatChk) floatChk.checked = false;
    if (floatImg) floatImg.value = '';
    if (floatTitle) floatTitle.value = '';
    if (floatLink) floatLink.value = '';
    if (floatAnim) floatAnim.value = 'ublFloatBook3D';
    if (floatPrevWrap) floatPrevWrap.style.display = 'none';

    const studioCatPill = document.getElementById('pe_studio_cat_pill');
    if (studioCatPill) studioCatPill.textContent = 'New Page Studio';

    currentSlides = [];
    currentSectionsOrder = ALL_SECTION_DEFS.map(s => s.key);
    currentHiddenSections = [];
    currentKpiCards = [];
    currentVideos = [];
    currentMarketingCards = [];
    currentReviews = [];
    currentFaqs = [];
    currentNsLadder = [];
    renderNsLadderInBuilder();
    currentHealthDiseases = JSON.parse(JSON.stringify(DEFAULT_HEALTH_DISEASES));
    currentCrops = JSON.parse(JSON.stringify(DEFAULT_CROPS_LIST));
    currentPashuCards = JSON.parse(JSON.stringify(DEFAULT_PASHU_LIST));
    currentProducts = [];
    currentPageKpiSections = [];
    currentDietImages = [];
    currentExerciseImages = [];

    renderHeroSlidesInBuilder();
    renderSectionsReorderingList();
    renderKpiCardsInBuilder();
    renderMarketingCardsInBuilder();
    renderVideosInBuilder();
    renderReviewsInBuilder();
    renderFaqsInBuilder();
    renderHealthCardsInBuilder();
    renderCropCardsInBuilder();
    renderPashuCardsInBuilder();
    renderProductsInBuilder();
    renderPageKpiSectionsInBuilder();
    renderDietImagesInBuilder();
    renderExerciseImagesInBuilder();
    updateContextualSections('eBooks');
  }

  async function savePageConfig() {
    let slug = (document.getElementById('pe_input_slug')?.value || '').trim();
    let name = (document.getElementById('pe_input_name')?.value || '').trim();
    let url = (document.getElementById('pe_input_url')?.value || '').trim();

    if (!slug && editingPageId) {
      slug = editingPageId.replace(/^page_/, '');
    }
    if (!slug) slug = 'index';
    if (!name) name = 'मुख्य पृष्ठ';
    if (!url) url = '/' + (slug === 'index' ? 'index.html' : slug + '.html');

    const existingPage = (editingPageId ? allPages.find(x => x.id === editingPageId) : null) || (slug ? allPages.find(x => x.slug === slug) : null);

    const cat = document.getElementById('pe_select_category')?.value || 'eBooks';
    const status = document.getElementById('pe_select_status')?.value || 'active';
    const themeCol = document.getElementById('pe_input_theme_primary')?.value || '#15803d';
    const ticker = (document.getElementById('pe_input_ticker')?.value || '').trim();
    const fb = document.getElementById('pe_chk_fb')?.checked !== false;
    const ga = document.getElementById('pe_chk_ga')?.checked !== false;
    const waNum = (document.getElementById('pe_input_wa_number')?.value || '').trim();
    const waPrompt = (document.getElementById('pe_input_wa_prompt')?.value || '').trim();
    const audioTitle = (document.getElementById('pe_input_audio_title')?.value || '').trim();
    const audioScript = (document.getElementById('pe_input_audio_script')?.value || '').trim();
    const audioUrl = (document.getElementById('pe_input_audio_url')?.value || '').trim();

    const ogTitle = (document.getElementById('pe_input_og_title')?.value || '').trim();
    const ogImage = (document.getElementById('pe_input_og_image')?.value || '').trim();
    const ogDesc = (document.getElementById('pe_input_og_description')?.value || '').trim();
    const shareMsg = (document.getElementById('pe_input_share_message')?.value || '').trim();

    // Reviews & FAQs dynamic headings
    const reviewsHeading = (document.getElementById('pe_input_reviews_heading')?.value || '').trim();
    const reviewsBadge = (document.getElementById('pe_input_reviews_badge')?.value || '').trim();
    const faqsHeading = (document.getElementById('pe_input_faqs_heading')?.value || '').trim();
    const faqsBadge = (document.getElementById('pe_input_faqs_badge')?.value || '').trim();

    // 3.1B Clinical Breakdown (Dynamic Cards)
    const cbBadge = (document.getElementById('pe_input_cb_badge')?.value || '').trim();
    const cbTitle = (document.getElementById('pe_input_cb_title')?.value || '').trim();
    const cbSubtitle = (document.getElementById('pe_input_cb_subtitle')?.value || '').trim();

    let clinical_breakdown = null;
    if (cbBadge || cbTitle || cbSubtitle || (currentCbCards && currentCbCards.length > 0)) {
      clinical_breakdown = {
        badge_text: cbBadge || '🔬 वैज्ञानिक विश्लेषण',
        main_title: cbTitle || '',
        subtitle: cbSubtitle || '',
        cards: (currentCbCards && currentCbCards.length > 0)
          ? currentCbCards.map(c => ({
              id: c.id || `CB_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
              title: c.title || '',
              badge: c.badge || '',
              color: c.color || '#2563eb',
              image: c.image || '',
              points: Array.isArray(c.points) ? c.points : (typeof c.points === 'string' ? c.points.split('\n').map(s => s.trim()).filter(Boolean) : []),
              remedy: c.remedy || null,
              whatsapp_btn: c.whatsapp_btn || null,
              catalog_btn: c.catalog_btn || null
            }))
          : (existingPage?.clinical_breakdown?.cards || [])
      };
    }

    // Diet & Exercise
    const dietTitle = (document.getElementById('pe_input_diet_title')?.value || '').trim();
    const dietItems = (document.getElementById('pe_input_diet_items')?.value || '').trim();
    const exTitle = (document.getElementById('pe_input_exercise_title')?.value || '').trim();
    const exItems = (document.getElementById('pe_input_exercise_items')?.value || '').trim();

    let diet_exercise = null;
    if (dietTitle || exTitle || dietItems || exItems || currentDietImages.length > 0 || currentExerciseImages.length > 0) {
      diet_exercise = {
        diet: {
          title: dietTitle,
          items: dietItems ? dietItems.split('\n').map(s => s.trim()).filter(Boolean) : [],
          images: Array.isArray(currentDietImages) ? currentDietImages.filter(x => x && (x.image || x.url)) : []
        },
        exercise: {
          title: exTitle,
          items: exItems ? exItems.split('\n').map(s => s.trim()).filter(Boolean) : [],
          images: Array.isArray(currentExerciseImages) ? currentExerciseImages.filter(x => x && (x.image || x.url)) : []
        }
      };
    }

    // 3.0 Floating 3D Banner
    const floatImg = (document.getElementById('pe_input_floating_banner_img')?.value || '').trim();
    const floatTitle = (document.getElementById('pe_input_floating_banner_title')?.value || '').trim();
    const floatLink = (document.getElementById('pe_input_floating_banner_link')?.value || '').trim();
    const floatAnim = document.getElementById('pe_select_floating_banner_anim')?.value || 'ublFloatBook3D';
    const floatChk = document.getElementById('pe_chk_floating_banner');
    const floatEnabled = floatChk ? floatChk.checked : Boolean(floatImg);

    const floating_banner = {
      enabled: floatEnabled,
      image: floatImg,
      badge_title: floatTitle,
      action_link: floatLink,
      animation: floatAnim
    };

    function stripImagePreviews(obj) {
      if (!obj) return obj;
      try {
        const clone = JSON.parse(JSON.stringify(obj));
        function walk(o) {
          if (Array.isArray(o)) {
            o.forEach(walk);
          } else if (o && typeof o === 'object') {
            delete o.image_preview;
            Object.values(o).forEach(walk);
          }
        }
        walk(clone);
        return clone;
      } catch (e) {
        return obj;
      }
    }

        // 10.3 Save Netsurf Ladder & Career Plan Fields
    const nsLadderTitle = (document.getElementById('pe_input_ns_ladder_title')?.value || '').trim();
    const nsLadderBadge = (document.getElementById('pe_input_ns_ladder_badge')?.value || '').trim();
    const nsLadderSub = (document.getElementById('pe_input_ns_ladder_subtitle')?.value || '').trim();
    const ladderHeader = (nsLadderTitle || nsLadderBadge || nsLadderSub) ? {
      title: nsLadderTitle,
      badge: nsLadderBadge,
      subtitle: nsLadderSub
    } : null;

    // 10.3 Save Netsurf Career Plan Fields
    const nsLegacy = (document.getElementById('pe_input_ns_legacy')?.value || '').trim();
    const nsSlogan = (document.getElementById('pe_input_ns_slogan')?.value || '').trim();
    const nsZeroEgress = (document.getElementById('pe_input_ns_zero_egress')?.value || '').trim();
    const nsRetailMargin = (document.getElementById('pe_input_ns_retail_margin')?.value || '').trim();
    const nsRetailPayout = (document.getElementById('pe_input_ns_retail_payout')?.value || '').trim();
    const nsCustDiscount = (document.getElementById('pe_input_ns_customer_discount')?.value || '').trim();
    const nsAutoship = (document.getElementById('pe_input_ns_autoship_offer')?.value || '').trim();
    const nsTeamTurnover = (document.getElementById('pe_input_ns_team_turnover')?.value || '').trim();
    const nsGenSlabs = (document.getElementById('pe_input_ns_generation_slabs')?.value || '').trim();
    const nsClosingCycle = (document.getElementById('pe_input_ns_closing_cycle')?.value || '').trim();
    const nsMaxCapping = (document.getElementById('pe_input_ns_max_capping')?.value || '').trim();
    const nsCareerSteps = (document.getElementById('pe_input_ns_career_steps')?.value || '').trim();
    const nsMediclaim = (document.getElementById('pe_input_ns_mediclaim')?.value || '').trim();
    const nsAccidental = (document.getElementById('pe_input_ns_accidental')?.value || '').trim();
    const nsNaturalDeath = (document.getElementById('pe_input_ns_natural_death')?.value || '').trim();
    const nsTourRewards = (document.getElementById('pe_input_ns_tour_rewards')?.value || '').trim();

    let netsurf_plan = null;
    if (nsLegacy || nsZeroEgress || nsMaxCapping || editingPageId === 'page_netsurf_career' || cat === 'Career & Direct Selling') {
      netsurf_plan = {
        legacy: nsLegacy,
        slogan: nsSlogan,
        zero_egress: nsZeroEgress,
        retail_margin: nsRetailMargin,
        retail_payout: nsRetailPayout,
        customer_discount: nsCustDiscount,
        autoship_offer: nsAutoship,
        team_turnover: nsTeamTurnover,
        generation_slabs: nsGenSlabs,
        closing_cycle: nsClosingCycle,
        max_capping: nsMaxCapping,
        career_steps: nsCareerSteps,
        mediclaim: nsMediclaim,
        accidental: nsAccidental,
        natural_death: nsNaturalDeath,
        tour_rewards: nsTourRewards
      };
    }

    const pageObj = {
      id: editingPageId || `page_${slug.replace(/[^a-zA-Z0-9_]/g, '_')}`,
      slug: slug,
      name: name,
      url: url,
      category: cat,
      status: status,
      theme_primary: themeCol,
      theme_dark: adjustColorBrightness(themeCol, -30),
      ticker_text: ticker,
      audio_title: audioTitle,
      audio_script: audioScript,
      audio_url: audioUrl,
      og_title: ogTitle,
      og_image: ogImage,
      og_description: ogDesc,
      share_message: shareMsg,
      floating_banner: stripImagePreviews(floating_banner),
      fb_pixel: fb,
      ga_tag: ga,
      hero_slides: stripImagePreviews(currentSlides),
      sections_order: currentSectionsOrder,
      hidden_sections: currentHiddenSections,
      kpi_cards: stripImagePreviews(currentKpiCards),
      marketing_cards: stripImagePreviews(currentMarketingCards),
      videos: stripImagePreviews(currentVideos),
      reviews_heading: reviewsHeading || existingPage?.reviews_heading || '',
      reviews_badge: reviewsBadge || existingPage?.reviews_badge || '',
      reviews: (currentReviews && currentReviews.length > 0) ? stripImagePreviews(currentReviews) : (existingPage?.reviews || []),
      faqs_heading: faqsHeading || existingPage?.faqs_heading || '',
      faqs_badge: faqsBadge || existingPage?.faqs_badge || '',
      faqs: (currentFaqs && currentFaqs.length > 0) ? stripImagePreviews(currentFaqs) : (existingPage?.faqs || []),
      ladder_header: ladderHeader || existingPage?.ladder_header || null,
      career_ladder: (currentNsLadder && currentNsLadder.length > 0) ? stripImagePreviews(currentNsLadder) : (existingPage?.career_ladder || []),
      health_diseases: stripImagePreviews(currentHealthDiseases),
      crops: stripImagePreviews(currentCrops),
      pashu_cards: stripImagePreviews(currentPashuCards),
      products: stripImagePreviews(currentProducts),
      page_kpi_sections: stripImagePreviews(currentPageKpiSections),
      clinical_breakdown: clinical_breakdown || existingPage?.clinical_breakdown || null,
      admin_edited: Date.now(),
      netsurf_plan: netsurf_plan || existingPage?.netsurf_plan || null,
      diet_exercise: diet_exercise || existingPage?.diet_exercise || null,
      whatsapp_support: {
        number: waNum,
        prompt: waPrompt
      }
    };

    const existingIdx = allPages.findIndex(x => x.id === pageObj.id);
    if (existingIdx >= 0) allPages[existingIdx] = pageObj;
    else allPages.unshift(pageObj);

    savePagesToStorage();
    closePageDrawer();
    resetPageForm();
    renderPagesTable();
    showToast(`⏳ '${name}' पेज सुरक्षित किया जा रहा है...`, 'info');

    try {
      const cleanAllPages = stripImagePreviews(allPages);
      // Keep master products catalog synced if products on this page were edited
      if (Array.isArray(currentProducts) && currentProducts.length > 0 && Array.isArray(masterProducts) && masterProducts.length > 0) {
        let masterModified = false;
        currentProducts.forEach(cp => {
          const m = masterProducts.find(x => 
            (x.id && cp.id && String(x.id).toLowerCase() === String(cp.id).toLowerCase()) ||
            (x.name && cp.name && x.name.trim().toLowerCase() === cp.name.trim().toLowerCase()) ||
            (x.name && cp.title && x.name.trim().toLowerCase() === cp.title.trim().toLowerCase())
          );
          if (m) {
            if (cp.mrp !== undefined && cp.mrp > 0) m.mrp = cp.mrp;
            if (cp.discount_pct !== undefined) {
              m.discount_pct = cp.discount_pct;
              m.discounted_price = (cp.discount_pct > 0) ? Math.round(m.mrp * (1 - cp.discount_pct / 100)) : m.mrp;
            }
            if (cp.pack_size) m.pack_size = cp.pack_size;
            if (cp.description) m.description = cp.description;
            if (cp.image && !cp.image.includes('logo.png')) m.image = cp.image;
            masterModified = true;
          }
        });
        if (masterModified) {
          try {
            localStorage.setItem('aim_netsurf_products_master', JSON.stringify({
              version: "2026.3",
              updated_at: new Date().toISOString(),
              total_products: masterProducts.length,
              categories: masterCategories,
              catalog_settings: masterCatalogSettings,
              products: masterProducts
            }));
            fetch('/api/save_netsurf_products.php', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'save_master_products',
                products: masterProducts,
                categories: masterCategories,
                catalog_settings: masterCatalogSettings
              })
            }).catch(() => null);
          } catch(e) {}
        }
      }

      const result = await publishPageEditorBundle(cleanAllPages);
      showToast(`✅ '${name}' पेज सफलतापूर्वक सुरक्षित हो गया।`, 'success');
    } catch (e) {
      console.error('[Admin Save] Publish failed:', e);
      showToast(`❌ बदलाव publish नहीं हुए: ${e.message}. इस browser में draft सुरक्षित है; फिर Save/Publish करें।`, 'error');
    }
  }

  window.savePageConfig = savePageConfig;
  window.exportPagesJson = exportPagesJson;

  window.previewCbCardImage = function(cardIdx, url) {
    const ids = ['pe_cb_causes_img_preview', 'pe_cb_symptoms_img_preview', 'pe_cb_risks_img_preview'];
    const imgIds = ['pe_cb_causes_img_preview_img', 'pe_cb_symptoms_img_preview_img', 'pe_cb_risks_img_preview_img'];
    const wrap = document.getElementById(ids[cardIdx]);
    const img = document.getElementById(imgIds[cardIdx]);
    if (wrap && img) {
      if (url && url.trim()) {
        img.src = url.trim();
        wrap.style.display = 'block';
      } else {
        wrap.style.display = 'none';
      }
    }
  };

  window.handleCbCardImageUpload = async function(cardIdx, inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    showToast('⏳ फोटो कंप्रेस व प्रोसेस हो रही है (WebP)...', 'info');
    try {
      const { dataUrl, sizeBytes } = await compressImageToWebp(file, 160000, 1200);
      if (!dataUrl) {
        showToast('❌ इमेज प्रोसेस करने में त्रुटि', 'error');
        return;
      }
      const sizeKb = (sizeBytes / 1024).toFixed(1);
      const generatedPath = generateAssetPath('health_card', file.name);
      const webpPath = '/' + generatedPath;

      // Cache locally in browser offline uploads store (bounded to max 10 to protect mobile localStorage 5MB quota)
      try {
        const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        offSync[webpPath] = dataUrl;
        const keys = Object.keys(offSync);
        if (keys.length > 10) {
          keys.slice(0, keys.length - 10).forEach(k => delete offSync[k]);
        }
        localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
      } catch (e) {
        // If quota exceeded, clean half and retry
        try {
          const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
          const keys = Object.keys(offSync);
          keys.slice(0, Math.floor(keys.length / 2)).forEach(k => delete offSync[k]);
          offSync[webpPath] = dataUrl;
          localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
        } catch (_) {}
      }

      const inputIds = ['pe_input_cb_causes_img', 'pe_input_cb_symptoms_img', 'pe_input_cb_risks_img'];
      const targetInput = document.getElementById(inputIds[cardIdx]);
      if (targetInput) {
        targetInput.value = webpPath;
        window.previewCbCardImage(cardIdx, dataUrl);
      }

      stagePageEditorAsset(generatedPath, dataUrl);
      showToast(`✅ फोटो तैयार (${sizeKb} KB)। इसे प्रकाशित करने के लिए पेज Save करें।`, 'success');
    } catch (e) {
      console.error('[Admin] Clinical Breakdown Card Image error:', e);
      showToast('❌ एरर: ' + (e?.message || 'Upload error'), 'error');
    }
  };

  // ==========================================
  // MULTI-IMAGE BUILDER FOR DIET & EXERCISE
  // ==========================================
  function renderDietImagesInBuilder() {
    const container = document.getElementById('pe_diet_images_container');
    if (!container) return;
    if (!Array.isArray(currentDietImages) || currentDietImages.length === 0) {
      container.innerHTML = '<small style="color:var(--admin-muted); font-size:0.72rem;">कोई फोटो नहीं जोड़ी गई। "+ नई फोटो जोड़ें" दबाएं।</small>';
      return;
    }
    container.innerHTML = currentDietImages.map((item, idx) => `
      <div style="background:#091910; border:1px solid #05966960; border-radius:6px; padding:6px 8px; display:flex; align-items:center; gap:8px;">
        <div style="width:48px; height:48px; border-radius:4px; overflow:hidden; background:#000; flex-shrink:0; border:1px solid #059669;">
          <img src="${escapeHtml(item.image_preview || item.image || item.url || '/images/banners/health-banner.jpeg')}" style="width:100%; height:100%; object-fit:cover;" onerror="this.src='/images/banners/health-banner.jpeg'">
        </div>
        <div style="flex:1; display:flex; flex-direction:column; gap:4px; min-width:0;">
          <input type="text" value="${escapeHtml(item.caption || '')}" oninput="window.updateDietImageField(${idx}, 'caption', this.value)" onchange="window.updateDietImageField(${idx}, 'caption', this.value)" class="admin-input" placeholder="कैप्शन (उदा. मेथी दाना पानी / सलाद)" style="padding:4px 8px; font-size:0.75rem;" />
          <div style="display:flex; gap:4px; align-items:center;">
            <input type="text" value="${escapeHtml(item.image || item.url || '')}" oninput="window.updateDietImageField(${idx}, 'image', this.value)" onchange="window.updateDietImageField(${idx}, 'image', this.value)" class="admin-input" placeholder="/images/banners/..." style="flex:1; padding:3px 6px; font-size:0.7rem;" />
            <label class="admin-button small-button" style="background:#059669; color:#fff; cursor:pointer; padding:3px 6px; font-size:0.7rem; margin:0; white-space:nowrap;">
              📁 फोटो
              <input type="file" accept="image/*" style="display:none;" onchange="window.handleDietImageUpload(${idx}, this)">
            </label>
          </div>
        </div>
        <button type="button" onclick="window.removeDietImage(${idx})" style="background:none; border:none; color:#ef4444; font-weight:800; cursor:pointer; font-size:1.1rem; padding:0 4px;" title="हटाएं">✕</button>
      </div>
    `).join('');
  }

  window.addDietImage = function() {
    if (!Array.isArray(currentDietImages)) currentDietImages = [];
    currentDietImages.push({ image: '', caption: '' });
    renderDietImagesInBuilder();
  };

  window.removeDietImage = function(idx) {
    if (!Array.isArray(currentDietImages)) return;
    currentDietImages.splice(idx, 1);
    renderDietImagesInBuilder();
  };

  window.updateDietImageField = function(idx, field, val) {
    if (!currentDietImages[idx]) return;
    currentDietImages[idx][field] = val;
    if (field === 'image') currentDietImages[idx].url = val;
  };

  window.handleDietImageUpload = async function(idx, inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    showToast('⏳ डाइट फोटो प्रोसेस हो रही है...', 'info');
    try {
      const { dataUrl, sizeBytes } = await compressImageToWebp(file, 140000, 1000);
      const generatedPath = generateAssetPath('diet_card', file.name);
      const webpPath = '/' + generatedPath;

      try {
        const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        offSync[webpPath] = dataUrl;
        localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
      } catch (e) {}

      if (currentDietImages[idx]) {
        currentDietImages[idx].image = webpPath;
        currentDietImages[idx].url = webpPath;
        currentDietImages[idx].image_preview = dataUrl;
        renderDietImagesInBuilder();
      }

      stagePageEditorAsset(generatedPath, dataUrl);
      showToast('✅ डाइट फोटो तैयार। इसे प्रकाशित करने के लिए पेज Save करें।', 'success');
    } catch (err) {
      showToast('❌ एरर: ' + err.message, 'error');
    }
  };

  function renderExerciseImagesInBuilder() {
    const container = document.getElementById('pe_exercise_images_container');
    if (!container) return;
    if (!Array.isArray(currentExerciseImages) || currentExerciseImages.length === 0) {
      container.innerHTML = '<small style="color:var(--admin-muted); font-size:0.72rem;">कोई फोटो नहीं जोड़ी गई। "+ नई फोटो जोड़ें" दबाएं।</small>';
      return;
    }
    container.innerHTML = currentExerciseImages.map((item, idx) => `
      <div style="background:#0e1329; border:1px solid #6366f160; border-radius:6px; padding:6px 8px; display:flex; align-items:center; gap:8px;">
        <div style="width:48px; height:48px; border-radius:4px; overflow:hidden; background:#000; flex-shrink:0; border:1px solid #6366f1;">
          <img src="${escapeHtml(item.image_preview || item.image || item.url || '/images/banners/health-banner.jpeg')}" style="width:100%; height:100%; object-fit:cover;" onerror="this.src='/images/banners/health-banner.jpeg'">
        </div>
        <div style="flex:1; display:flex; flex-direction:column; gap:4px; min-width:0;">
          <input type="text" value="${escapeHtml(item.caption || '')}" oninput="window.updateExerciseImageField(${idx}, 'caption', this.value)" onchange="window.updateExerciseImageField(${idx}, 'caption', this.value)" class="admin-input" placeholder="कैप्शन (उदा. मंडूकासन / पवनमुक्तासन)" style="padding:4px 8px; font-size:0.75rem;" />
          <div style="display:flex; gap:4px; align-items:center;">
            <input type="text" value="${escapeHtml(item.image || item.url || '')}" oninput="window.updateExerciseImageField(${idx}, 'image', this.value)" onchange="window.updateExerciseImageField(${idx}, 'image', this.value)" class="admin-input" placeholder="/images/banners/..." style="flex:1; padding:3px 6px; font-size:0.7rem;" />
            <label class="admin-button small-button" style="background:#4f46e5; color:#fff; cursor:pointer; padding:3px 6px; font-size:0.7rem; margin:0; white-space:nowrap;">
              📁 फोटो
              <input type="file" accept="image/*" style="display:none;" onchange="window.handleExerciseImageUpload(${idx}, this)">
            </label>
          </div>
        </div>
        <button type="button" onclick="window.removeExerciseImage(${idx})" style="background:none; border:none; color:#ef4444; font-weight:800; cursor:pointer; font-size:1.1rem; padding:0 4px;" title="हटाएं">✕</button>
      </div>
    `).join('');
  }

  window.addExerciseImage = function() {
    if (!Array.isArray(currentExerciseImages)) currentExerciseImages = [];
    currentExerciseImages.push({ image: '', caption: '' });
    renderExerciseImagesInBuilder();
  };

  window.removeExerciseImage = function(idx) {
    if (!Array.isArray(currentExerciseImages)) return;
    currentExerciseImages.splice(idx, 1);
    renderExerciseImagesInBuilder();
  };

  window.updateExerciseImageField = function(idx, field, val) {
    if (!currentExerciseImages[idx]) return;
    currentExerciseImages[idx][field] = val;
    if (field === 'image') currentExerciseImages[idx].url = val;
  };

  window.handleExerciseImageUpload = async function(idx, inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    showToast('⏳ व्यायाम/योगासन फोटो प्रोसेस हो रही है...', 'info');
    try {
      const { dataUrl, sizeBytes } = await compressImageToWebp(file, 140000, 1000);
      const generatedPath = generateAssetPath('exercise_card', file.name);
      const webpPath = '/' + generatedPath;

      try {
        const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
        offSync[webpPath] = dataUrl;
        localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
      } catch (e) {}

      if (currentExerciseImages[idx]) {
        currentExerciseImages[idx].image = webpPath;
        currentExerciseImages[idx].url = webpPath;
        currentExerciseImages[idx].image_preview = dataUrl;
        renderExerciseImagesInBuilder();
      }

      stagePageEditorAsset(generatedPath, dataUrl);
      showToast('✅ व्यायाम फोटो तैयार। इसे प्रकाशित करने के लिए पेज Save करें।', 'success');
    } catch (err) {
      showToast('❌ एरर: ' + err.message, 'error');
    }
  };

  // Custom MP3 Audio File Upload Handler
  window.handlePageAudioFileUpload = async function(inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    showToast('⏳ ऑडियो फाइल प्रोसेस हो रही है...', 'info');
    try {
      const reader = new FileReader();
      reader.onload = async function(e) {
        const dataUrl = e.target.result;
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const assetPath = `audio/page_audio_${Date.now()}_${cleanName}`;
        const inputUrlEl = document.getElementById('pe_input_audio_url');
        if (inputUrlEl) inputUrlEl.value = '/' + assetPath;

        try {
          const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
          offSync['/' + assetPath] = dataUrl;
          localStorage.setItem('AI_OFFLINE_UPLOADS', JSON.stringify(offSync));
        } catch (err) {}

        showToast('⚡ ऑडियो तैयार | सर्वर पर सिंक हो रहा है...', 'info');
        await syncAssetToGitHub(assetPath, dataUrl);
        showToast('✅ कस्टम ऑडियो फाइल सुरक्षित हो गई!', 'success');
      };
      reader.readAsDataURL(file);
    } catch (err) {
      showToast('❌ ऑडियो एरर: ' + err.message, 'error');
    }
  };

  function savePagesToStorage() {
    try {
      localStorage.setItem('AAROGYAM_SITE_PAGES_CONFIG', JSON.stringify(allPages));
      const homePage = allPages.find(p => p.id === 'page_home' || p.slug === 'index');
      if (homePage) {
        localStorage.setItem('AAROGYAM_HOME_CMS_CONFIG', JSON.stringify(homePage));
      }
      // Synchronize Audio Narration Scripts to AAROGYAM_PAGE_AUDIO_SCRIPTS
      let existingScripts = {};
      try {
        existingScripts = JSON.parse(localStorage.getItem('AAROGYAM_PAGE_AUDIO_SCRIPTS') || '{}');
      } catch (err) {}
      allPages.forEach(p => {
        if (p.audio_script || p.audio_url) {
          const rawSlug = p.slug || p.id.replace(/^page_/, '');
          existingScripts[rawSlug] = {
            title: p.audio_title || p.name,
            script: p.audio_script || '',
            audio_url: p.audio_url || ''
          };
          const cleanKey = rawSlug.replace(/^health_/, '').replace(/^page_health_/, '');
          existingScripts[cleanKey] = existingScripts[rawSlug];
          if (p.slug === 'index' || p.id === 'page_home') {
            existingScripts['index'] = existingScripts[rawSlug];
          }
        }
      });
      localStorage.setItem('AAROGYAM_PAGE_AUDIO_SCRIPTS', JSON.stringify(existingScripts));
    } catch (e) {}
  }

  function exportPagesJson() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ sitePages: allPages }, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", "site-pages-config.json");
    dlAnchorElem.click();
    showToast('📥 site-pages-config.json डाउनलोड हो गया!', 'success');
  }

  function adjustColorBrightness(hex, percent) {
    let num = parseInt(hex.replace('#', ''), 16);
    let amt = Math.round(2.55 * percent);
    let R = (num >> 16) + amt;
    let G = (num >> 8 & 0x00FF) + amt;
    let B = (num & 0x0000FF) + amt;
    return '#' + (0x1000000 + (R<255?R<1?0:R:255)*0x10000 + (G<255?G<1?0:G:255)*0x100 + (B<255?B<1?0:B:255)).toString(16).slice(1);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    toast.style.cssText = `position:fixed;bottom:24px;right:24px;background:${type === 'success' ? '#16a34a' : '#2563eb'};color:#fff;padding:12px 20px;border-radius:10px;font-weight:700;font-size:0.9rem;box-shadow:0 8px 24px rgba(0,0,0,0.3);z-index:999999;animation:slideIn 0.3s ease;`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3500);
  }

  renderPagesTable();

  // Check URL hash/query for direct page editor target
  try {
    let queryPart = '';
    if (location.hash && location.hash.includes('?')) {
      queryPart = location.hash.substring(location.hash.indexOf('?') + 1);
    } else if (location.search && location.search.length > 1) {
      queryPart = location.search.substring(1);
    }
    const params = new URLSearchParams(queryPart);
    const targetPage = params.get('page');
    if (targetPage) {
      const found = allPages.find(p => p.slug === targetPage || p.id === targetPage || p.id.includes(targetPage) || (targetPage === 'home' && (p.slug === 'index' || p.id === 'page_home')) || (targetPage === 'pashu' && (p.id.includes('pashu') || p.id.includes('cattle'))));
      if (found) {
        window.editSitePage(found.id);
      }
    }
  } catch (e) {}
}