/**
 * ====================================================================
 * AAROGYAM INDIA - UNIVERSAL LIVE PAGE CMS BRIDGE & DYNAMIC ENGINE
 * Version: 32.0 (Rock-Solid Multi-Page Synchronization & Zero Cache-Lag)
 * ====================================================================
 * Connects all live customer-facing pages (index.html, pashu-palan.html,
 * health/*.html, categories/*.html, ebooks/*.html, etc.) directly to
 * the Admin Page Editor CMS data.
 * 
 * Synchronizes in Real-Time:
 * 1. Live Breaking News Ticker (Marquee & Speed) - Always preserved at top
 * 2. Hero Banners & Panoramic Carousel (Slides, Badges, CTAs, Images)
 * 3. 3D Floating Action Banners (Image, Badge, Link, 3D Animations)
 * 4. Section Reordering & Instant Section Show/Hide
 * 5. Feature & Trust Badges (KPI Cards with Hindi Speech & Native Share)
 * 6. Health Consultation Cards (Diseases, Badges, Symptoms, Remedies)
 * 7. Agricultural Crop Cards (Seasons, Pests, Spray Schedules)
 * 8. Pashu Palan & Dairy Livestock Cards (Milk, Fat%, Nutrition)
 * 9. Live Products Catalog (Custom Pricing, Discounts, Badges, Direct Order)
 * 10. YouTube Video Guides & Walkthrough Showcase
 * 11. Top Achievers Showcase (Avatars, Quotes, Achievements)
 * 12. Verified Customer & Farmer Reviews (Star Ratings, Testimonials)
 * 13. Interactive FAQs Accordion (Questions & Detailed Answers)
 * 14. 24x7 WhatsApp AI Doctor Support (Direct Numbers & Auto-Prompts)
 * 15. Audio Narration Greetings (Web Speech Hindi Engine Integration)
 * 16. Theme Colors & Dynamic OpenGraph Social Meta Tags
 * ====================================================================
 */

(function () {
  'use strict';

  // Safe zero-impact Telemetry loader for 11 health pages and category landing pages
  try {
    if (typeof window !== 'undefined') {
      if (!window.AarogyamTelemetry && typeof document !== 'undefined' && document.head) {
        const telScript = document.createElement('script');
        telScript.src = '/js/aarogyam-telemetry.js?v=20261003_v1';
        telScript.async = true;
        telScript.onload = function () {
          if (window.AarogyamTelemetry && typeof window.AarogyamTelemetry.trackPageVisit === 'function') {
            window.AarogyamTelemetry.trackPageVisit();
          }
        };
        document.head.appendChild(telScript);
      } else if (window.AarogyamTelemetry && typeof window.AarogyamTelemetry.trackPageVisit === 'function') {
        window.AarogyamTelemetry.trackPageVisit();
      }
    }
  } catch(e) {}

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function resolveAssetSrc(item, field = 'image', fallback = '') {
    if (!item) return fallback;
    const path = item[field] || '';
    if (path && (path.startsWith('/') || path.startsWith('http') || path.startsWith('images/'))) {
      return path;
    }
    if (!path && item.image_preview) return item.image_preview;
    try {
      const offSync = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
      if (offSync[path]) return offSync[path];
      const norm = '/' + (path || '').replace(/^\/+/, '');
      if (offSync[norm]) return offSync[norm];
    } catch (e) {}
    return path || fallback;
  }

  function getPageMatch(allPages) {
    if (!Array.isArray(allPages) || allPages.length === 0) return null;
    const path = (window.location.pathname || '').toLowerCase().trim();
    const cleanFilename = (path.split('/').pop() || '').replace('.html', '').trim();
    
    // 1. Homepage check (Highest Priority)
    const isHomePage = path === '/' || path === '' || path.endsWith('/index.html') || path.endsWith('index.html');
    if (isHomePage) {
      const homePage = allPages.find(p => p.id === 'page_home' || p.id === 'page_index' || p.slug === 'index');
      if (homePage) return homePage;
    }

    // 2. Exact URL match
    const exactUrl = allPages.find(p => p.url && p.url.toLowerCase().trim() === path);
    if (exactUrl) return exactUrl;

    // 3. Path ends with configured URL (e.g. domain.com/health/diabetes.html ends with /health/diabetes.html)
    const endsUrl = allPages.find(p => p.url && path.endsWith(p.url.toLowerCase().trim()));
    if (endsUrl) return endsUrl;

    // 4. Exact filename / subpage slug match (e.g. /health/diabetes.html -> health-diabetes or diabetes)
    if (cleanFilename) {
      const subpageMatch = allPages.find(p => {
        const s = (p.slug || '').toLowerCase();
        const id = (p.id || '').toLowerCase();
        const u = (p.url || '').toLowerCase();
        return s === cleanFilename ||
               s === `health-${cleanFilename}` ||
               s === `pashu-${cleanFilename}` ||
               s === `agri-${cleanFilename}` ||
               id === `page_${cleanFilename.replace(/-/g, '_')}` ||
               id === `page_health_${cleanFilename.replace(/-/g, '_')}` ||
               id === `page_pashu_${cleanFilename.replace(/-/g, '_')}` ||
               id === `page_agri_${cleanFilename.replace(/-/g, '_')}` ||
               u.endsWith(`/${cleanFilename}.html`);
      });
      if (subpageMatch) return subpageMatch;
    }

    // 5. Explicit section keywords fallback only for main hubs
    const isMainPashu = path.endsWith('/pashu-palan.html') || path === '/pashu-palan.html' || path.endsWith('/pashu-palan');
    if (isMainPashu) {
      const pashuPage = allPages.find(p => p.id === 'page_cattle_care' || p.id === 'page_pashu' || p.id === 'page_pashu_palan');
      if (pashuPage) return pashuPage;
    }

    const isMainAgri = path.endsWith('/agriculture.html') || path === '/agriculture.html' || path.endsWith('/agriculture');
    if (isMainAgri) {
      const agriPage = allPages.find(p => p.id === 'page_agriculture');
      if (agriPage) return agriPage;
    }

    return null;
  }

  async function loadConfigData() {
    let allPages = [];
    let serverConfigLoaded = false;

    // 1. Always attempt Network-First fetch with cache-busting timestamp
    const cacheBuster = Date.now();
    const paths = [
      `/data/site-pages-config.json?t=${cacheBuster}`,
      `../data/site-pages-config.json?t=${cacheBuster}`,
      `./data/site-pages-config.json?t=${cacheBuster}`
    ];

    for (const p of paths) {
      try {
        const res = await fetch(p, { cache: 'no-store' });
        if (res.ok) {
          const j = await res.json();
          if (j && Array.isArray(j.sitePages) && j.sitePages.length > 0) {
            allPages = j.sitePages;
            serverConfigLoaded = true;
            break;
          }
        }
      } catch (err) {}
    }

    // 2. Safe Local Storage Sync: Server is always the single source of truth
    try {
      const stored = localStorage.getItem('AAROGYAM_SITE_PAGES_CONFIG');
      if (stored) {
        const localParsed = JSON.parse(stored);
        if (Array.isArray(localParsed) && localParsed.length > 0) {
          if (!serverConfigLoaded || allPages.length === 0) {
            allPages = localParsed;
          } else {
            const isPreviewMode = window.location.search.includes('admin_preview=1') || window.location.search.includes('cms_draft=1');
            if (isPreviewMode) {
              localParsed.forEach(lp => {
                if (lp) {
                  const sIdx = allPages.findIndex(sp => sp.id === lp.id || sp.slug === lp.slug);
                  if (sIdx >= 0) {
                    allPages[sIdx] = Object.assign({}, allPages[sIdx], lp);
                  } else {
                    allPages.push(lp);
                  }
                }
              });
            }
          }
        }
      }
      // Public pages should keep the shared server config as their local cache.
      if (serverConfigLoaded && allPages.length > 0) {
        try {
          const isPreviewMode = window.location.search.includes('admin_preview=1') || window.location.search.includes('cms_draft=1');
          if (!isPreviewMode) {
            localStorage.setItem('AAROGYAM_SITE_PAGES_CONFIG', JSON.stringify(allPages));
          }
        } catch (lErr) {
          localStorage.setItem('AAROGYAM_SITE_PAGES_CONFIG', JSON.stringify(allPages));
        }
      }
    } catch (e) {}

    window.AAROGYAM_SITE_PAGES_CONFIG = allPages;
    return allPages;
  }

  function applyPageThemeAndMeta(pageConfig) {
    if (!pageConfig) return;

    // 1. Primary & Dark Theme Colors
    if (pageConfig.theme_primary) {
      document.documentElement.style.setProperty('--primary-color', pageConfig.theme_primary);
      document.documentElement.style.setProperty('--color-primary', pageConfig.theme_primary);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) themeMeta.setAttribute('content', pageConfig.theme_primary);
    }
    if (pageConfig.theme_dark) {
      document.documentElement.style.setProperty('--primary-dark', pageConfig.theme_dark);
    }

    // Helper to safely set or create meta tags
    function setOrCreateMeta(selector, attrName, attrVal, content) {
      if (!content) return;
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    }

    // 2. Page Title & Meta Tags
    if (pageConfig.og_title) {
      document.title = pageConfig.og_title;
      setOrCreateMeta('meta[property="og:title"]', 'property', 'og:title', pageConfig.og_title);
      setOrCreateMeta('meta[name="twitter:title"]', 'name', 'twitter:title', pageConfig.og_title);
    } else if (pageConfig.name) {
      document.title = `${pageConfig.name} | Aarogyam India`;
      setOrCreateMeta('meta[property="og:title"]', 'property', 'og:title', `${pageConfig.name} | Aarogyam India`);
    }

    if (pageConfig.og_description) {
      setOrCreateMeta('meta[name="description"]', 'name', 'description', pageConfig.og_description);
      setOrCreateMeta('meta[property="og:description"]', 'property', 'og:description', pageConfig.og_description);
      setOrCreateMeta('meta[name="twitter:description"]', 'name', 'twitter:description', pageConfig.og_description);
    }

    window.AAROGYAM_ACTIVE_PAGE_CMS = pageConfig;

    if (pageConfig.og_image) {
      let resolvedOg = resolveAssetSrc(pageConfig, 'og_image');
      if (resolvedOg && resolvedOg.startsWith('/')) {
        resolvedOg = 'https://aarogyamindia.online' + resolvedOg;
      }
      setOrCreateMeta('meta[property="og:image"]', 'property', 'og:image', resolvedOg);
      setOrCreateMeta('meta[name="twitter:image"]', 'name', 'twitter:image', resolvedOg);
      setOrCreateMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
    }
  }

  function renderDynamicTicker(pageConfig) {
    const text = pageConfig.ticker_text || (pageConfig.live_ticker && pageConfig.live_ticker.text);
    if (!text) return;
    const tickerTrack = document.getElementById('home-live-ticker-track') || document.querySelector('.ticker-marquee-scroll');
    if (tickerTrack) {
      tickerTrack.textContent = text;
    }
  }

  function setupUniversalCarouselController(carouselContainer, totalSlides) {
    if (!carouselContainer) return;

    // Reset init lock so fresh slides can be controlled cleanly
    delete carouselContainer.dataset.carouselInit;
    const parentSec = carouselContainer.closest('section') || carouselContainer.parentElement;
    if (parentSec) delete parentSec.dataset.carouselInit;
    const innerContainer = carouselContainer.classList.contains('bighaat-carousel-container')
      ? carouselContainer
      : carouselContainer.querySelector('.bighaat-carousel-container');
    if (innerContainer) delete innerContainer.dataset.carouselInit;

    // Ensure slide 0 is explicitly visible and subsequent slides are hidden
    const allSlides = carouselContainer.querySelectorAll('.home-hero-slide-item');
    allSlides.forEach((s, idx) => {
      s.style.display = (idx === 0) ? 'block' : 'none';
      if (idx === 0) {
        s.style.opacity = '1';
      }
    });

    if (totalSlides <= 1) return;

    // Try global carousel engines first
    if (typeof window.initPanoramicCarousel === 'function') {
      try { window.initPanoramicCarousel(); return; } catch (e) {}
    }
    if (typeof window.initHeroCarousel === 'function') {
      try { window.initHeroCarousel(); return; } catch (e) {}
    }
    if (typeof window.initUniversalHeroCarousel === 'function') {
      try { window.initUniversalHeroCarousel(); return; } catch (e) {}
    }

    // Fallback standalone carousel controller
    let currentIdx = 0;
    const slides = carouselContainer.querySelectorAll('.home-hero-slide-item');
    const parentScope = carouselContainer.closest('.container') || carouselContainer.parentElement || carouselContainer;
    const dots = parentScope.querySelectorAll('.bighaat-carousel-dot');
    const prevBtn = carouselContainer.querySelector('.bighaat-carousel-arrow.prev') || parentScope.querySelector('.bighaat-carousel-arrow.prev');
    const nextBtn = carouselContainer.querySelector('.bighaat-carousel-arrow.next') || parentScope.querySelector('.bighaat-carousel-arrow.next');

    function showSlide(index) {
      if (slides.length === 0) return;
      currentIdx = (index + slides.length) % slides.length;
      slides.forEach((s, i) => {
        if (i === currentIdx) {
          s.style.display = 'block';
          s.style.opacity = '0';
          s.style.transform = 'scale(0.98)';
          s.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
          requestAnimationFrame(() => {
            s.style.opacity = '1';
            s.style.transform = 'scale(1)';
          });
        } else {
          s.style.display = 'none';
          s.style.opacity = '0';
        }
      });
      dots.forEach((d, i) => {
        if (i === currentIdx) {
          d.classList.add('active');
          d.style.background = '#16a34a';
        } else {
          d.classList.remove('active');
          d.style.background = '#cbd5e1';
        }
      });
    }

    let autoTimer = setInterval(() => showSlide(currentIdx + 1), 5000);
    function resetTimer() {
      clearInterval(autoTimer);
      autoTimer = setInterval(() => showSlide(currentIdx + 1), 5000);
    }

    if (prevBtn) {
      prevBtn.onclick = (e) => { e.preventDefault(); showSlide(currentIdx - 1); resetTimer(); };
    }
    if (nextBtn) {
      nextBtn.onclick = (e) => { e.preventDefault(); showSlide(currentIdx + 1); resetTimer(); };
    }
    dots.forEach((dot, idx) => {
      dot.onclick = () => { showSlide(idx); resetTimer(); };
    });
  }

  function renderDynamicHeroSlides(pageConfig) {
    if (!Array.isArray(pageConfig.hero_slides) || pageConfig.hero_slides.length === 0) return;
    const carouselContainer = document.querySelector('.bighaat-carousel-container') ||
                              document.getElementById('ns-hero-carousel') ||
                              document.getElementById('sec-hero-slider') ||
                              document.getElementById('panchang-admin-hero-slider') ||
                              document.querySelector('.home-hero-section');
    if (!carouselContainer) return;

    const validSlides = pageConfig.hero_slides.filter(s => s && (s.image || s.image_preview));
    if (validSlides.length === 0) return;

    // 0. Dedicated handler for Vedic Panchang slider track (prevents duplicate hero sections)
    const panchangTrack = document.getElementById('panchangSliderTrack');
    if (panchangTrack) {
      carouselContainer.querySelectorAll('.home-hero-slide-item').forEach(el => el.remove());
      panchangTrack.innerHTML = '';
      validSlides.forEach((s) => {
        const imgSrc = resolveAssetSrc(s, 'image', '/images/banners/krishi-panchang-banner1.webp');
        const slideDiv = document.createElement('div');
        slideDiv.className = 'panchang-slide';
        slideDiv.innerHTML = `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(s.title || 'कृषि पंचांग')}" style="width:100%;height:auto;aspect-ratio:1600/960;object-fit:contain;display:block;border-radius:14px;">`;
        panchangTrack.appendChild(slideDiv);
      });
      const dotsWrap = carouselContainer.querySelector('.panchang-slider-dots');
      if (dotsWrap) {
        dotsWrap.innerHTML = validSlides.map((_, i) => `<span class="panchang-slider-dot ${i === 0 ? 'active' : ''}" onclick="window.goToPanchangSlide(${i})"></span>`).join('');
      }
      if (typeof window.initHeroSlider === 'function') {
        window.initHeroSlider();
      }
      return;
    }

    const slideHost = carouselContainer.classList.contains('bighaat-carousel-container')
      ? carouselContainer
      : (carouselContainer.querySelector('.bighaat-carousel-container') || carouselContainer);

    // Reset init lock
    delete slideHost.dataset.carouselInit;
    delete carouselContainer.dataset.carouselInit;
    const parentSec = carouselContainer.closest('section') || carouselContainer.parentElement;
    if (parentSec) delete parentSec.dataset.carouselInit;

    // Remove existing slide items cleanly from slideHost
    const existingSlides = slideHost.querySelectorAll('.home-hero-slide-item');
    existingSlides.forEach(el => el.remove());

    const isHealthPage = window.location.pathname.includes('/health/');

    validSlides.forEach((s, idx) => {
      const imgSrc = resolveAssetSrc(s, 'image', '/images/banners/health-banner.jpeg');
      const slideDiv = document.createElement('div');
      slideDiv.className = 'home-hero-slide-item';
      if (idx !== 0) slideDiv.style.display = 'none';

      // Banner mode detection:
      // Only switch to split card layout if s.banner_mode === 'card' is explicitly chosen.
      // Default to 100% full panoramic banner so widescreen banners are never cropped or randomly swapped!
      const isCardMode = s.banner_mode === 'card';

      if (isCardMode) {
        const tag = s.tag || 'HEALTH CARE';
        const title = s.title || 'आरोग्यम स्वास्थ्य समाधान';
        const desc = s.subtitle || s.description || '';
        const ctaText = s.cta_text || 'मुफ़्त परामर्श लें';
        const ctaLink = s.cta_link || '#sec-products';

        slideDiv.innerHTML = `
          <div class="home-hero-slide-card" style="background:linear-gradient(135deg, #090d16 0%, #1e3a8a 50%, #2563eb 100%); border-color:#60a5fa;">
            <div style="flex:1; min-width:280px;">
              <span class="home-hero-tag" style="background:#fde047; color:#000;">${escapeHtml(tag)}</span>
              <h1 class="home-hero-title">${escapeHtml(title)}</h1>
              ${desc ? `<p class="home-hero-desc">${escapeHtml(desc)}</p>` : ''}
              <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap; margin-top:14px;">
                <a href="${escapeHtml(ctaLink)}" class="btn" style="background:#22c55e; color:#fff; font-weight:900; padding:12px 24px; border-radius:30px; text-decoration:none; display:inline-flex; align-items:center; gap:8px;">
                  <i class="fa-brands fa-whatsapp"></i> ${escapeHtml(ctaText)}
                </a>
                ${s.cta_secondary_text ? `<a href="${escapeHtml(s.cta_secondary_link || '#')}" style="color:#fde047; font-weight:800; font-size:0.9rem; text-decoration:underline;">${escapeHtml(s.cta_secondary_text)}</a>` : ''}
              </div>
            </div>
            <div class="home-hero-3d-book" style="flex:0 0 auto; max-width:320px; width:100%; border-radius:14px; overflow:hidden; box-shadow:0 12px 28px rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,0.25); padding:4px;">
              <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(title)}" style="width:100%; height:auto; max-height:220px; object-fit:contain; border-radius:12px;" onerror="this.src='/images/banners/health-banner.jpeg'" />
            </div>
          </div>
        `;
      } else {
        // Full Panoramic Banner (100% full width, natural aspect ratio, zero horizontal or vertical clipping)
        slideDiv.innerHTML = `
          <div class="home-hero-full-banner-wrap" style="width:100%; border-radius:18px; overflow:hidden; box-shadow:0 10px 30px rgba(0,0,0,0.12); position:relative;">
            <a href="${escapeHtml(s.cta_link || '#sec-products')}" class="landscape-hero-banner-link" title="${escapeHtml(s.title || s.tag || '')}" style="display:block; width:100%; line-height:0; text-decoration:none;">
              <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(s.title || 'Hero Banner')}" class="landscape-hero-banner-img" style="width:100%; height:auto; display:block; object-fit:contain; border-radius:18px;" onerror="this.onerror=null; this.src='/images/banners/health-banner.jpeg';" />
            </a>
          </div>
        `;
      }

      // Safe insertion into slideHost
      const dotsEl = slideHost.querySelector('.bighaat-carousel-dots');
      if (dotsEl && dotsEl.parentNode === slideHost) {
        slideHost.insertBefore(slideDiv, dotsEl);
      } else {
        slideHost.appendChild(slideDiv);
      }
    });

    const parentScope = slideHost.closest('.container') || slideHost.parentElement || slideHost;
    let dotsContainer = parentScope.querySelector('.bighaat-carousel-dots') || slideHost.querySelector('.bighaat-carousel-dots');
    if (!dotsContainer && validSlides.length > 1) {
      dotsContainer = document.createElement('div');
      dotsContainer.className = 'bighaat-carousel-dots';
      parentScope.appendChild(dotsContainer);
    }
    if (dotsContainer) {
      dotsContainer.innerHTML = validSlides.map((_, i) => `<span class="bighaat-carousel-dot${i === 0 ? ' active' : ''}"></span>`).join('');
    }

    setupUniversalCarouselController(slideHost, validSlides.length);
  }

  function applySectionReorderingAndVisibility(pageConfig) {
    if (!pageConfig) return;

    // 1. Process Hidden Sections
    if (Array.isArray(pageConfig.hidden_sections) && pageConfig.hidden_sections.length > 0) {
      const sectionKeyMap = {
        'sec_ticker': ['.home-live-ticker-wrap', '#sec_ticker'],
        'sec_hero_slider': ['.home-hero-section', '#sec_hero_slider', '#sec-hero-slider', '.bighaat-carousel-container'],
        'sec_kpi_badges': ['#sec-kpi-badges', '#sec_kpi_badges'],
        'sec_category_pills': ['#sec-quick-hub', '#sec-category-pills', '.quick-hub-grid'],
        'sec_shelves_bestseller': ['.shelf-section', '#sec-bestsellers', '#sec_shelves_bestseller'],
        'sec_interspersed_marketing': ['#sec-interspersed-marketing', '#sec_interspersed_marketing'],
        'sec_combo_promo': ['#sec-combo-promo', '#sec-combo-box'],
        'sec_products': ['#sec-products', '#products-cattle', '.products-catalog-section'],
        'sec_videos': ['#sec-videos', '#sec-video-guides'],
        'sec_reviews': ['#sec-reviews', '#sec-reviews-showcase'],
        'sec_faqs': ['#sec-faqs', '#sec-faqs-accordion'],
        'sec_health_consultation': ['#sec-health-consultation'],
        'sec_major_crops': ['#sec-major-crops'],
        'sec_pashu_palan': ['#sec-pashu-palan', '#products-cattle'],
        'sec_career_business': ['#sec-career-business'],
        'sec_achievers_showcase': ['#sec-achievers-showcase'],
        'sec_help_support': ['#sec-help-support']
      };

      pageConfig.hidden_sections.forEach(secKey => {
        const selectors = sectionKeyMap[secKey] || [`#${secKey}`];
        for (const sel of selectors) {
          const el = document.querySelector(sel);
          // Never hide .health-kpi-matrix-section
          if (el && !el.classList.contains('health-kpi-matrix-section')) {
            el.style.display = 'none';
            break;
          }
        }
      });
    }

    // 2. Section reordering: We preserve the natural, semantic HTML DOM order on ALL pages.
    // Zero insertBefore manipulation ensures that unlisted sections (e.g. Health Consultation, Crops, Diet Charts)
    // NEVER get stranded out of order or pushed above the header/banner.
  }

  function renderDynamicKpiBadges(pageConfig) {
    const isHidden = pageConfig && Array.isArray(pageConfig.hidden_sections) && pageConfig.hidden_sections.includes('sec_kpi_badges');
    let existingKpi = document.getElementById('sec-kpi-badges');
    if (isHidden || !pageConfig || !Array.isArray(pageConfig.kpi_cards) || pageConfig.kpi_cards.length === 0) {
      if (existingKpi) existingKpi.remove();
      return;
    }
    let kpiSection = existingKpi;
    if (!kpiSection) {
      kpiSection = document.createElement('section');
      kpiSection.id = 'sec-kpi-badges';
      kpiSection.className = 'cms-dynamic-kpi-badges-section';
      kpiSection.style.cssText = 'padding: 16px 0; background: #ffffff; border-bottom: 1.5px solid #e2e8f0;';
      const matrix = document.querySelector('.health-kpi-matrix-section');
      const hero = document.getElementById('sec-hero-slider') || document.querySelector('.home-hero-section') || document.querySelector('.bighaat-carousel-container')?.closest('section');
      if (matrix && matrix.nextSibling) {
        matrix.parentNode.insertBefore(kpiSection, matrix.nextSibling);
      } else if (hero && hero.nextSibling) {
        hero.parentNode.insertBefore(kpiSection, hero.nextSibling);
      }
    }
    if (!kpiSection || !kpiSection.parentNode) return;

    const isNetsurfKpi = (window.location.pathname || '').toLowerCase().includes('netsurf');
    if (isNetsurfKpi) {
      kpiSection.className = 'ns-stats-strip ns-cms-kpi-band';
    }
    const gridStyle = isNetsurfKpi
      ? ''
      : 'display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px;';
    const gridClass = isNetsurfKpi ? 'ns-cms-kpi-grid' : '';
    const kpiHeaderHtml = isNetsurfKpi
      ? `<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
           <span style="background:linear-gradient(135deg,#FF7900,#FF9F1C);color:#FFFFFF;font-size:0.76rem;font-weight:900;padding:5px 14px;border-radius:99px;">🏆 NETSURF प्रमुख स्तंभ व गारंटी</span>
           <span style="font-size:0.84rem;font-weight:800;color:#0F172A;">26+ वर्षों का विश्वास • शून्य जोखिम</span>
         </div>`
      : '';
    kpiSection.innerHTML = `
      <div class="container">
        ${kpiHeaderHtml}
        <div class="${gridClass}" style="${gridStyle}">
          ${pageConfig.kpi_cards.map(c => {
            const hasImg = c.image && typeof c.image === 'string' && c.image.trim().length > 0;
            const imageSrc = hasImg ? resolveAssetSrc(c, 'image') : '';
            const rawIcon = String(c.icon || '✨').trim();
            const isFa = rawIcon.startsWith('fa-');
            const fallbackIconHtml = isFa
              ? `<i class="fa-solid ${escapeHtml(rawIcon)}"></i>`
              : `<span style="font-size:1.55rem;line-height:1;">${escapeHtml(rawIcon)}</span>`;
            const cardStyle = isNetsurfKpi
              ? 'background: #FFFFFF; border: 1.5px solid #FED7AA; border-radius: 16px; padding: 14px 16px; display: flex; align-items: center; gap: 14px; box-shadow: 0 6px 18px rgba(255, 121, 0, 0.10); transition: transform 0.2s ease;'
              : 'background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 14px; padding: 14px 18px; display: flex; align-items: center; gap: 14px; box-shadow: 0 4px 12px rgba(0,0,0,0.03); transition: transform 0.2s ease;';
            const iconBoxStyle = isNetsurfKpi
              ? 'width: 52px; height: 52px; border-radius: 14px; background: linear-gradient(135deg, #FF7900 0%, #FF9F1C 100%); color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 1.45rem; flex-shrink: 0; overflow: hidden; box-shadow: 0 6px 14px rgba(255, 121, 0, 0.26);'
              : 'width: 48px; height: 48px; border-radius: 12px; background: rgba(37,99,235,0.08); color: #2563eb; display: flex; align-items: center; justify-content: center; font-size: 1.3rem; flex-shrink: 0; overflow: hidden;';
            const badgeStyle = isNetsurfKpi
              ? 'font-size:0.66rem; font-weight:900; background:#FFF7ED; color:#C2410C; border:1px solid #FDBA74; padding:2px 7px; border-radius:99px;'
              : 'font-size:0.65rem; font-weight:800; background:#fef08a; color:#854d0e; padding:1px 6px; border-radius:4px;';
            const valueColor = isNetsurfKpi ? '#EA580C' : '#15803d';
            const descColor = isNetsurfKpi ? '#1E293B' : '#64748b';
            return `
            <div style="${cardStyle}">
              <div style="${iconBoxStyle}">
                ${hasImg ? `<img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(c.title || 'KPI')}" style="width: 100%; height: 100%; object-fit: cover; display: block;" onerror="this.parentElement.innerHTML='${escapeHtml(fallbackIconHtml).replace(/'/g, '&#39;')}'">` : fallbackIconHtml}
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
                  <h4 style="margin: 0; font-size: 0.94rem; font-weight: 900; color: #0F172A;">${escapeHtml(c.title || '')}</h4>
                  ${c.badge ? `<span style="${badgeStyle}">${escapeHtml(c.badge)}</span>` : ''}
                </div>
                ${c.value ? `<div style="font-size:1.18rem; font-weight:900; color:${valueColor}; margin:3px 0;">${escapeHtml(c.value)}</div>` : ''}
                ${c.desc ? `<p style="margin: 0; font-size: 0.78rem; color: ${descColor}; line-height: 1.35; font-weight:600;">${escapeHtml(c.desc)}</p>` : ''}
              </div>
            </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderDynamicPageKpiSections(pageConfig) {
    if (!pageConfig || !Array.isArray(pageConfig.page_kpi_sections) || pageConfig.page_kpi_sections.length === 0) return;
    
    let secContainer = document.getElementById('sec-page-kpi-sections');
    if (!secContainer) {
      secContainer = document.createElement('section');
      secContainer.id = 'sec-page-kpi-sections';
      secContainer.className = 'cms-dynamic-page-kpi-sections';
      secContainer.style.cssText = 'padding: 30px 0; background: #ffffff; border-bottom: 1.5px solid #e2e8f0;';
      
      const kpiBadges = document.getElementById('sec-kpi-badges');
      const matrix = document.querySelector('.health-kpi-matrix-section');
      const targetAnchor = kpiBadges || matrix;
      if (targetAnchor && targetAnchor.parentNode) {
        targetAnchor.parentNode.insertBefore(secContainer, targetAnchor.nextSibling);
      } else {
        const dietSec = document.getElementById('sec-diet') || document.getElementById('sec-scientific-breakdown');
        if (dietSec && dietSec.parentNode) {
          dietSec.parentNode.insertBefore(secContainer, dietSec);
        } else {
          document.body.appendChild(secContainer);
        }
      }
    }

    secContainer.innerHTML = `
      <div class="container">
        <div style="display: flex; flex-direction: column; gap: 24px;">
          ${pageConfig.page_kpi_sections.map(sec => {
            const items = Array.isArray(sec.items) ? sec.items : (sec.items ? String(sec.items).split('\n').filter(Boolean) : []);
            const hasImg = sec.image && typeof sec.image === 'string' && sec.image.trim().length > 0;
            const imageSrc = hasImg ? resolveAssetSrc(sec, 'image') : '';
            return `
              <div style="background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 22px; box-shadow: 0 4px 14px rgba(0,0,0,0.03);">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
                  <span style="font-size: 1.6rem;">${escapeHtml(sec.icon || '✨')}</span>
                  <h3 style="font-size: 1.25rem; font-weight: 900; color: #0f172a; margin: 0;">${escapeHtml(sec.title || 'KPI सेक्शन')}</h3>
                </div>
                <div style="display: grid; grid-template-columns: ${hasImg ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr'}; gap: 20px; align-items: start;">
                  ${hasImg ? `
                    <div style="width: 100%; border-radius: 12px; overflow: hidden; background: #e2e8f0; box-shadow: 0 2px 8px rgba(0,0,0,0.06); max-height: 260px;">
                      <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(sec.title || 'KPI Image')}" style="width: 100%; height: 100%; max-height: 260px; object-fit: cover; display: block; cursor: pointer;" onclick="window.open('${escapeHtml(imageSrc)}', '_blank')" onerror="this.parentElement.style.display='none'">
                    </div>
                  ` : ''}
                  <div style="display: flex; flex-direction: column; gap: 10px;">
                    ${items.map(it => `
                      <div style="display: flex; align-items: flex-start; gap: 10px; background: #ffffff; padding: 10px 14px; border-radius: 10px; border: 1px solid #e2e8f0; font-size: 0.88rem; color: #334155; line-height: 1.5;">
                        <span style="color: #16a34a; font-weight: 900; margin-top: 1px;">✓</span>
                        <div style="flex: 1;">${escapeHtml(it)}</div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderDynamicHealthDomainMatrix(pageConfig) {
    const grid = document.querySelector('.health-kpi-matrix-grid');
    if (!grid || !Array.isArray(pageConfig?.health_diseases) || pageConfig.health_diseases.length === 0) return;

    grid.innerHTML = pageConfig.health_diseases.map(d => {
      const theme = d.color || '#dc2626';
      const bg = d.bg || (theme.startsWith('#') ? `${theme}18` : '#fee2e2');
      const link = d.action_link || d.url || `/health/${d.slug || d.id || 'diabetes'}.html`;
      const icon = d.icon || '🩺';
      const badge = d.badge || 'स्वास्थ्य सुरक्षा';
      const question = d.name || d.title || 'स्वास्थ्य समस्या';
      const desc = d.description || '';
      const cta = d.solution || 'समाधान व डाइट चार्ट देखें';

      return `
        <a href="${escapeHtml(link)}" class="smart-kpi-nav-card" style="--kpi-theme:${escapeHtml(theme)}; --kpi-bg:${escapeHtml(bg)};">
          <div>
            <div class="smart-kpi-top-row">
              <div class="smart-kpi-icon">${icon}</div>
              <span class="smart-kpi-badge">${escapeHtml(badge)}</span>
            </div>
            <h3 class="smart-kpi-question">${escapeHtml(question)}</h3>
            <p class="smart-kpi-desc">${escapeHtml(desc)}</p>
          </div>
          <div class="smart-kpi-cta-bar">
            <span>${escapeHtml(cta)}</span>
            <span class="cta-arrow">→</span>
          </div>
        </a>
      `;
    }).join('');
  }

  // Master Product Catalog Live Linking (Instant Multi-Page Sync)
  let masterProductsCatalog = [];
  let masterCatalogPromise = null;
  function loadMasterCatalogForSync() {
    if (masterCatalogPromise) return masterCatalogPromise;
    masterCatalogPromise = (async () => {
      try {
        const cached = localStorage.getItem('aim_netsurf_products_master');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
            masterProductsCatalog = parsed.products;
          }
        }
      } catch (e) {}

      try {
        const res = await fetch('/data/netsurf-products-master.json?v=' + Date.now());
        if (res.ok) {
          const rawD = await res.json();
          const d = (typeof window.resolveLatestMasterCatalogData === 'function')
            ? window.resolveLatestMasterCatalogData(rawD)
            : rawD;
          if (d && Array.isArray(d.products) && d.products.length > 0) {
            masterProductsCatalog = d.products;
            if (d === rawD) {
              try { localStorage.setItem('aim_netsurf_products_master', JSON.stringify(d)); } catch(e){}
            }
            if (window.AAROGYAM_ACTIVE_PAGE_CMS) {
              renderDynamicProducts(window.AAROGYAM_ACTIVE_PAGE_CMS);
            }
          }
        }
      } catch (e) {}
      return masterProductsCatalog;
    })();
    return masterCatalogPromise;
  }
  loadMasterCatalogForSync();

  function renderDynamicProducts(pageConfig) {
    const section = document.getElementById('sec-products') ||
                    document.getElementById('products-cattle') ||
                    document.querySelector('.products-catalog-section');
    if (!section) return;

    const path = (window.location.pathname || '').toLowerCase();
    const isPashu = path.includes('pashu');
    const isHealthHub = path.includes('/categories/health.html') || path.endsWith('health.html');

    // Collect candidate slugs for matching Admin Product Master `applicable_pages`
    const rawFilename = ((path.split('/').pop() || 'index').replace('.html', '') || 'index').toLowerCase();
    const pageSlugCandidates = new Set();
    if (pageConfig && pageConfig.slug) {
      pageSlugCandidates.add(String(pageConfig.slug).toLowerCase().trim());
    }
    if (path === '/' || path === '/index.html') {
      pageSlugCandidates.add('index');
    }
    if (rawFilename) {
      pageSlugCandidates.add(rawFilename);
      pageSlugCandidates.add(`health-${rawFilename}`);
      pageSlugCandidates.add(rawFilename.replace(/^health-/, ''));
    }

    let prods = Array.isArray(pageConfig?.products) ? [...pageConfig.products] : [];

    // Dynamically merge every Master Product selected for this page in Admin Product Master (`applicable_pages`)
    if (Array.isArray(masterProductsCatalog) && masterProductsCatalog.length > 0) {
      masterProductsCatalog.forEach(m => {
        if (!m || !Array.isArray(m.applicable_pages)) return;
        const matchesPage = m.applicable_pages.some(s => pageSlugCandidates.has(String(s || '').toLowerCase().trim()));
        if (!matchesPage) return;
        const mId = String(m.id || '').toLowerCase().trim();
        const mName = String(m.name || '').toLowerCase().trim();
        const alreadyExists = prods.some(existing => {
          const eId = String(existing.id || '').toLowerCase().trim();
          const eName = String(existing.name || existing.title || '').toLowerCase().trim();
          return (mId && eId && mId === eId) || (mName && eName && mName === eName);
        });
        if (!alreadyExists) {
          prods.push(m);
        }
      });
    }

    // Live Auto-Join fallback from Master Catalog when page-specific/applicable_pages products are not yet assigned
    const isMainCattle = path.endsWith('/pashu-palan.html') || path === '/pashu-palan.html' || path.endsWith('/pashu-palan');
    if (prods.length === 0 && isMainCattle) {
      const cattleMaster = masterProductsCatalog.filter(m => m.category === 'cattle');
      if (cattleMaster.length > 0) {
        prods = cattleMaster;
      }
    } else if (prods.length === 0 && isHealthHub) {
      const healthMaster = masterProductsCatalog.filter(m => m.category === 'health');
      if (healthMaster.length > 0) {
        prods = healthMaster;
      }
    } else if (prods.length === 0 && path.includes('/health/')) {
      const subslug = (path.split('/').pop() || '').replace('.html', '').replace('health-', '');
      const tagMap = {
        'diabetes': 'diabetes',
        'joint-care': 'joint_pain',
        'weight-loss': 'weight_loss',
        'hair-care': 'hair_care',
        'skin-care': 'skin_care',
        'womens-care': 'womens_care',
        'kids-care': 'kids_care',
        'home-care': 'home_care',
        'sexual-wellness': 'sexual_wellness',
        'dental-care': 'dental_care',
        'liver-care': 'liver_care',
        'thyroid-care': 'thyroid_care',
        'heart-care': 'heart_care'
      };
      const targetTag = tagMap[subslug];
      if (targetTag) {
        const matchingMaster = masterProductsCatalog.filter(m => 
          Array.isArray(m.problem_tags) && m.problem_tags.includes(targetTag)
        );
        if (matchingMaster.length > 0) prods = matchingMaster;
      }
      // Direct product fallback from master catalog if problem_tags didn't match
      if (prods.length === 0) {
        if (subslug === 'dental-care') {
          const m = masterProductsCatalog.find(x => x.id === 'ns_herbs_toothpaste');
          if (m) prods = [m];
        } else if (subslug === 'liver-care') {
          const m = masterProductsCatalog.find(x => x.id === 'ns_prod_85933');
          if (m) prods = [m];
        } else if (subslug === 'thyroid-care') {
          const m = masterProductsCatalog.find(x => x.id === 'ns_health_women');
          if (m) prods = [m];
        } else if (subslug === 'heart-care') {
          const m = masterProductsCatalog.find(x => x.id === 'ns_health_heart');
          if (m) prods = [m];
        }
      }
    }

    if (prods.length === 0) return;

    const container = section.querySelector('.container') || section;
    const grid = container.querySelector('div[style*="grid"]') || container.querySelector('.products-grid') || container.children[1];
    if (!grid) return;

    grid.classList.add('cms-dynamic-products-grid');

    const primaryColor = isPashu ? '#15803d' : (pageConfig?.theme_primary || (isHealthHub ? '#dc2626' : '#2563eb'));

    // Inject product responsive CSS (1-col on mobile, uncapped contain images)
    if (!document.getElementById('cms-products-responsive-style')) {
      const st = document.createElement('style');
      st.id = 'cms-products-responsive-style';
      st.textContent = `
        /* Mobile: strictly 1 column (ek ke niche ek) */
        .cms-dynamic-products-grid {
          display: grid !important;
          grid-template-columns: 1fr !important;
          gap: 16px !important;
          width: 100% !important;
        }
        /* Tablet: 2 columns */
        @media (min-width: 640px) {
          .cms-dynamic-products-grid {
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 20px !important;
          }
        }
        /* Desktop: 3 to 4 columns */
        @media (min-width: 992px) {
          .cms-dynamic-products-grid {
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)) !important;
            gap: 24px !important;
          }
        }
        .cms-product-card {
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
          background: #ffffff !important;
          border-radius: 18px !important;
          border: 1.5px solid #e2e8f0 !important;
          padding: 18px 16px !important;
          box-shadow: 0 8px 24px rgba(15,23,42,0.06), 0 2px 6px rgba(15,23,42,0.04) !important;
          box-sizing: border-box !important;
          width: 100% !important;
          transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
          position: relative !important;
        }
        .cms-product-card:hover {
          transform: translateY(-4px) scale(1.01) !important;
          box-shadow: 0 16px 36px rgba(15,23,42,0.11), 0 4px 12px rgba(15,23,42,0.06) !important;
          border-color: #cbd5e1 !important;
        }
        .cms-product-img-wrap {
          width: 100% !important;
          height: 210px !important;
          max-height: 230px !important;
          border-radius: 14px !important;
          overflow: hidden !important;
          margin-bottom: 14px !important;
          background: radial-gradient(circle at center, #ffffff 40%, #f8fafc 100%) !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          padding: 12px !important;
          box-sizing: border-box !important;
          border: 1px solid #edf2f7 !important;
          position: relative !important;
        }
        .cms-product-img-wrap > img {
          width: auto !important;
          max-width: 100% !important;
          height: auto !important;
          max-height: 190px !important;
          object-fit: contain !important;
          display: block !important;
          margin: 0 auto !important;
          filter: drop-shadow(0 6px 12px rgba(0,0,0,0.08)) !important;
          transition: transform 0.3s ease !important;
        }
        .cms-product-card:hover .cms-product-img-wrap > img {
          transform: scale(1.05) !important;
        }
      `;
      document.head.appendChild(st);
    }

    window._cmsRenderedProductsMap = window._cmsRenderedProductsMap || {};

    window.orderSingleCmsProduct = function (prodId) {
      const item = (window._cmsRenderedProductsMap || {})[prodId];
      if (!item) return;
      if (typeof window.openSingleProductWhatsAppOrder === 'function') {
        window.openSingleProductWhatsAppOrder(item.name, item.offerPrice || item.mrp, item.packSize || '');
        return;
      }
      const priceText = (item.offerPrice || item.mrp) ? ` (₹${Number(item.offerPrice || item.mrp).toLocaleString('en-IN')})` : '';
      const msg = `नमस्ते आरोग्यम टीम,\nमुझे *${item.name}*${priceText}${item.packSize ? ' (' + item.packSize + ')' : ''} ऑर्डर करना है / जानकारी चाहिए।`;
      window.open(`https://api.whatsapp.com/send?phone=917974422572&text=${encodeURIComponent(msg)}`, '_blank');
    };

    window.shareSingleCmsProduct = function (prodId) {
      const item = (window._cmsRenderedProductsMap || {})[prodId];
      if (!item) return;
      const shareId = (typeof window.getUnifiedShareId === 'function')
        ? window.getUnifiedShareId()
        : (localStorage.getItem('aarogyam_ref') || 'AI000004');
      const shareUrl = item.isMaster
        ? `https://aarogyamindia.online/api/share?type=product&id=${encodeURIComponent(item.id)}&share_id=${encodeURIComponent(shareId)}`
        : `${window.location.origin}${window.location.pathname}?share_id=${encodeURIComponent(shareId)}`;
      const priceLine = (item.offerPrice || item.mrp) > 0
        ? `💰 *ऑफर रेट: ₹${item.offerPrice || item.mrp}*${item.mrp > item.offerPrice && item.discount > 0 ? ` ~~₹${item.mrp}~~ (${item.discount}% छूट)` : ''}`
        : '';
      const descLine = item.desc ? `\n✨ ${item.desc}` : '';
      const promoText = `🌿 *${item.name}*\n${priceLine}${descLine}\n\n👉 *पूरी जानकारी व ऑर्डर करने के लिए अभी देखें:*\n${shareUrl}`;

      if (typeof window.openUniversalShareModal === 'function') {
        window.openUniversalShareModal({
          title: item.name,
          text: promoText,
          url: shareUrl,
          image: item.img || '/images/logo/logo.png'
        });
        return;
      }
      if (navigator.share) {
        navigator.share({ title: item.name, text: promoText, url: shareUrl }).catch(() => {});
        return;
      }
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(promoText)}`, '_blank');
    };

    const seoProductNodes = [];

    grid.innerHTML = prods.map((p, idx) => {
      // 1-Master Live Join: If product exists in Product Master Studio, pull latest image, price, discount & description!
      const masterMatch = masterProductsCatalog.find(m => 
        (m.id && p.id && String(m.id).toLowerCase() === String(p.id).toLowerCase()) ||
        (m.name && p.name && m.name.trim().toLowerCase() === p.name.trim().toLowerCase()) ||
        (m.name && p.title && m.name.trim().toLowerCase() === p.title.trim().toLowerCase())
      );

      const activeProd = masterMatch ? { ...p, ...masterMatch, ...((p.dose && !masterMatch.dose) ? { dose: p.dose } : {}) } : p;
      const id = String(activeProd.id || p.id || `PROD_${idx + 1}`);
      const name = activeProd.name || activeProd.title || p.name || p.title || 'आरोग्यम उत्पाद';
      const mrp = Number(activeProd.mrp !== undefined ? activeProd.mrp : (p.mrp || p.price || 0));
      const discount = Number(activeProd.discount_pct !== undefined ? activeProd.discount_pct : (p.discount_pct !== undefined ? p.discount_pct : 0));
      const offerPrice = (discount > 0) ? Math.round(mrp * (1 - discount / 100)) : (Number(activeProd.discounted_price) || mrp);
      const packSize = activeProd.pack_size || p.pack_size || '';
      const badge = activeProd.badge || activeProd.category_label || p.badge || (isPashu ? 'आयुर्वेदिक पशु पोषण' : 'प्रमाणित हर्बल किट');
      const desc = activeProd.description || activeProd.dose || p.description || p.dose || '';
      const rawImg = resolveAssetSrc(activeProd, 'image', '') || resolveAssetSrc(p, 'image', '');
      const hasRealImg = rawImg && !rawImg.includes('logo.png') && !rawImg.endsWith('/logo.png');
      const isMasterProd = Boolean(masterMatch || masterProductsCatalog.some(m => String(m.id || '') === id));
      const rawGalleryList = Array.isArray(activeProd.gallery_images)
        ? activeProd.gallery_images.map(g => resolveAssetSrc({ image: g }, 'image', '')).filter(u => u && !u.includes('logo.png'))
        : [];
      const cardImgList = (typeof window.getProductImageList === 'function')
        ? window.getProductImageList({ image: rawImg, gallery_images: rawGalleryList }, rawImg)
        : [rawImg, ...rawGalleryList].filter((v, i, a) => v && a.indexOf(v) === i);
      const cardGalleryHtml = (typeof window.renderProductGallerySlides === 'function')
        ? window.renderProductGallerySlides(cardImgList, name, '/images/logo/logo.png', false)
        : `<img src="${escapeHtml(rawImg)}" alt="${escapeHtml(name)}" loading="lazy" onerror="this.parentElement.style.display='none'">`;

      window._cmsRenderedProductsMap[id] = {
        id,
        name,
        mrp,
        offerPrice: offerPrice || mrp,
        discount,
        packSize,
        desc,
        img: rawImg || '/images/logo/logo.png',
        isMaster: isMasterProd
      };

      const safeJsId = id.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeJsName = String(name).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeJsImg = String(rawImg || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeJsDose = String(activeProd.dose || packSize || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

      if (name) {
        const toAbs = u => u ? (u.startsWith('http') ? u : `https://aarogyamindia.online${u.startsWith('/') ? '' : '/'}${u}`) : 'https://aarogyamindia.online/images/logo/logo.png';
        const absImgs = (cardImgList.length > 0 ? cardImgList : [rawImg]).map(toAbs);
        seoProductNodes.push({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Product',
            name,
            image: absImgs,
            description: desc || name,
            sku: id,
            brand: { '@type': 'Brand', name: 'Netsurf' },
            url: isMasterProd ? `https://aarogyamindia.online/categories/netsurf-products.html?prod=${encodeURIComponent(id)}` : window.location.href.split('#')[0],
            offers: {
              '@type': 'Offer',
              priceCurrency: 'INR',
              price: String(offerPrice || mrp || 0),
              priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
              availability: 'https://schema.org/InStock',
              itemCondition: 'https://schema.org/NewCondition',
              seller: {
                '@type': 'Organization',
                name: 'Netsurf Direct Authorized Distributor Showcase - Aarogyam India'
              }
            }
          }
        });
      }

      const detailClickAttr = isMasterProd
        ? `style="cursor:pointer;" onclick="window.location.href='/categories/netsurf-products.html?prod=${encodeURIComponent(id)}'"`
        : '';

      return `
        <div class="cms-product-card">
          <div>
            ${hasRealImg ? `<div class="cms-product-img-wrap" ${detailClickAttr}>
              ${cardGalleryHtml}
              ${discount > 0 ? `<span style="position:absolute;top:8px;right:8px;background:#dc2626;color:#fff;font-size:0.68rem;padding:3px 8px;border-radius:12px;font-weight:900;z-index:3;">${discount}% OFF</span>` : ''}
            </div>` : ''}
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; flex-wrap:wrap; gap:4px;">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span style="background:#fef08a; color:#854d0e; font-weight:800; font-size:0.7rem; padding:2px 8px; border-radius:8px; white-space:nowrap;">${escapeHtml(badge)}</span>
                ${packSize ? `<span style="background:#e0f2fe; color:#0369a1; font-weight:800; font-size:0.68rem; padding:2px 7px; border-radius:8px; border:1px solid #bae6fd;">📦 ${escapeHtml(packSize)}</span>` : ''}
              </div>
              <div style="text-align:right;">
                <span style="font-size:1.05rem; font-weight:900; color:${primaryColor};">&#x20B9;${offerPrice || mrp}</span>
                ${discount > 0 ? `<span style="font-size:0.72rem; text-decoration:line-through; color:#94a3b8; margin-left:4px;">&#x20B9;${mrp}</span>` : ''}
              </div>
            </div>
            <h4 style="font-size:0.95rem; font-weight:900; color:#0f172a; margin:0 0 6px 0; line-height:1.35;">${escapeHtml(name)}</h4>
            ${desc ? `<p style="font-size:0.78rem; color:#64748b; line-height:1.45; margin-bottom:10px;">${escapeHtml(desc)}</p>` : ''}
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr auto; gap:6px; margin-top:auto; padding-top:12px; border-top:1px solid #f1f5f9;">
            <button type="button" class="product-order-toggle-btn" data-compact-label="1" style="background:#f59e0b;color:#0b1329;border:none;padding:9px 8px;border-radius:8px;font-weight:900;font-size:0.78rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;" onclick="window.toggleProductSelection ? window.toggleProductSelection(this, '${safeJsId}', '${safeJsName}', ${offerPrice || mrp}, '${safeJsImg}', '${safeJsDose}') : (window.toggleProductOrder && window.toggleProductOrder('${safeJsId}', '${safeJsName}', ${offerPrice || mrp}, ${mrp}, this))" title="कार्ट में जोड़ें">
              <i class="fa-solid fa-cart-plus"></i> <span>कार्ट</span>
            </button>
            <button type="button" onclick="window.orderSingleCmsProduct('${safeJsId}')" style="background:#16a34a;color:#ffffff;border:none;padding:9px 8px;border-radius:8px;font-weight:900;font-size:0.78rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;box-shadow:0 3px 10px rgba(22,163,74,0.28);" title="WhatsApp पर ऑर्डर करें">
              <i class="fa-brands fa-whatsapp"></i> <span>ऑर्डर</span>
            </button>
            <button type="button" onclick="window.shareSingleCmsProduct('${safeJsId}')" style="background:#0284c7;color:#ffffff;border:none;padding:9px 10px;border-radius:8px;font-weight:900;font-size:0.78rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;box-shadow:0 3px 10px rgba(2,132,199,0.25);" title="इस उत्पाद को शेयर करें">
              <i class="fa-solid fa-share-nodes"></i> <span>शेयर</span>
            </button>
          </div>
        </div>
      `;
    }).join('');

    if (seoProductNodes.length > 0) {
      try {
        let seoEl = document.getElementById('cms-products-seo-schema');
        if (!seoEl) {
          seoEl = document.createElement('script');
          seoEl.id = 'cms-products-seo-schema';
          seoEl.type = 'application/ld+json';
          document.head.appendChild(seoEl);
        }
        seoEl.textContent = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          numberOfItems: seoProductNodes.length,
          itemListElement: seoProductNodes
        });
      } catch (e) {}
    }

    if (typeof window.syncPageButtonStates === 'function') {
      window.syncPageButtonStates();
    }
    if (typeof window.initProductImageSliders === 'function') {
      window.initProductImageSliders();
    }
  }


  function renderDynamicReviews(pageConfig) {
    const sec = document.getElementById('sec-reviews') || document.querySelector('section:has(.reviews-grid)');
    if (sec && pageConfig) {
      if (pageConfig.reviews_heading) {
        const h2 = sec.querySelector('h2');
        if (h2) h2.textContent = pageConfig.reviews_heading;
      }
      if (pageConfig.reviews_badge) {
        const badge = sec.querySelector('span');
        if (badge) badge.textContent = pageConfig.reviews_badge;
      }
    }

    const grid = document.getElementById('sec-reviews-grid') || 
                 document.getElementById('home-reviews-grid') || 
                 document.querySelector('#sec-reviews .reviews-grid') || 
                 document.querySelector('.reviews-grid') || 
                 document.querySelector('#sec-reviews div[style*="grid"]');

    if (grid) {
      if (Array.isArray(pageConfig?.reviews) && pageConfig.reviews.length > 0) {
        const cmsReviewsHtml = pageConfig.reviews.map(r => {
          const rating = Number(r.rating) || 5;
          const stars = '★'.repeat(Math.max(1, Math.min(5, rating))) + '☆'.repeat(Math.max(0, 5 - rating));
          const comment = r.comment || r.text || '';
          const name = r.name || 'किसान / पाठक मित्र';
          const loc = r.location || 'भारत';
          const rawImg = resolveAssetSrc(r, 'image', '') || resolveAssetSrc(r, 'avatar', '');
          const hasImg = rawImg && !rawImg.includes('achiever-1.jpg');

          return `
            <div style="background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 20px; box-shadow: 0 4px 16px rgba(0,0,0,0.05); display:flex; flex-direction:column; justify-content:space-between;">
              <div>
                <div style="color: #eab308; font-size: 0.95rem; margin-bottom: 8px; letter-spacing: 2px;">${stars}</div>
                <p style="font-size: 0.86rem; color: #334155; line-height: 1.5; margin: 0 0 14px 0;">
                  "${escapeHtml(comment)}"
                </p>
              </div>
              <div style="display:flex; align-items:center; gap:10px; border-top: 1px solid #f1f5f9; padding-top: 10px;">
                <div style="width:40px; height:40px; border-radius:50%; background:#eff6ff; border:1.5px solid #0284c7; display:flex; align-items:center; justify-content:center; font-size:1.2rem; overflow:hidden; flex-shrink:0;">
                  ${hasImg ? `<img src="${escapeHtml(rawImg)}" alt="${escapeHtml(name)}" style="width:100%;height:100%;object-fit:cover;" onerror="this.parentElement.innerHTML='👨‍🌾'">` : (r.avatar && r.avatar.length <= 4 ? r.avatar : '👨‍🌾')}
                </div>
                <div>
                  <h4 style="font-size:0.9rem; font-weight:800; margin:0; color:#0f172a;">${escapeHtml(name)}</h4>
                  <div style="font-size:0.75rem; color:#64748b;">📍 ${escapeHtml(loc)}</div>
                </div>
              </div>
            </div>
          `;
        }).join('');
        grid.innerHTML = cmsReviewsHtml;
      }
      renderUserSubmittedReviews(grid);
    }

    ensureUniversalReviewCtaOnPage();
  }

  function renderUserSubmittedReviews(grid) {
    if (!grid) return;
    const curPath = (window.location.pathname || '').toLowerCase();
    const activePage = window.AAROGYAM_ACTIVE_PAGE_CMS;
    const pageId = (activePage?.id || curPath.split('/').pop().replace('.html','')).toLowerCase();

    // 1. Instant client-side display from localStorage (0ms cache)
    try {
      const userRevs = JSON.parse(localStorage.getItem('aarogyam_user_reviews') || '[]');
      if (Array.isArray(userRevs) && userRevs.length > 0) {
        userRevs.forEach(r => {
          if (!r || (!r.comment && !r.text)) return;
          if (document.getElementById(r.id)) return;
          const revPageId = (r.page_id || '').toLowerCase();
          const revPageUrl = (r.page_url || '').toLowerCase();
          const isMatch = !revPageId || revPageId === pageId || revPageUrl === curPath || curPath.includes('index') || curPath === '/';
          if (!isMatch) return;

          const rating = Number(r.rating) || 5;
          const stars = '★'.repeat(Math.max(1, Math.min(5, rating))) + '☆'.repeat(Math.max(0, 5 - rating));
          const comment = r.comment || r.text || '';
          const name = r.name || 'किसान साथी';
          const loc = r.location || 'भारत';

          const card = document.createElement('div');
          card.id = r.id || ('REV_' + Math.random().toString(36).substr(2, 6));
          card.style.cssText = 'background:#f0fdf4; border:1.8px solid #22c55e; border-radius:16px; padding:20px; box-shadow:0 4px 16px rgba(34,197,94,0.12); display:flex; flex-direction:column; justify-content:space-between; animation:fadeIn 0.3s ease;';
          card.innerHTML = `
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <div style="color:#eab308; font-size:0.95rem; letter-spacing:2px;">${stars}</div>
                <span style="background:#22c55e; color:#fff; font-size:0.68rem; font-weight:900; padding:2px 8px; border-radius:10px;">✓ नया रिव्यू</span>
              </div>
              <p style="font-size:0.86rem; color:#1e293b; line-height:1.5; margin:0 0 14px 0;">"${escapeHtml(comment)}"</p>
            </div>
            <div style="display:flex; align-items:center; gap:10px; border-top:1px solid #dcfce7; padding-top:10px;">
              <div style="width:40px; height:40px; border-radius:50%; background:#dcfce7; color:#15803d; border:1.5px solid #22c55e; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0;">✍️</div>
              <div>
                <h4 style="font-size:0.9rem; font-weight:800; margin:0; color:#0f172a;">${escapeHtml(name)}</h4>
                <div style="font-size:0.75rem; color:#15803d; font-weight:700;">📍 ${escapeHtml(loc)} ${r.topic ? `• ${escapeHtml(r.topic)}` : ''}</div>
              </div>
            </div>
          `;
          grid.prepend(card);
        });
      }
    } catch (e) {}

    // 2. Safe Zero-Egress Cloud Fetch & Cache (Shared across entire website)
    const renderSurveyItems = (surveys) => {
      if (!Array.isArray(surveys) || surveys.length === 0) return;
      surveys.forEach(s => {
        const ans = s.category_answers || {};
        if (ans.status === 'rejected') return;
        const revPageId = (ans.page_id || '').toLowerCase();
        const revPageUrl = (ans.page_url || '').toLowerCase();
        const isMatch = !revPageId || revPageId === pageId || revPageUrl === curPath || curPath.includes('index') || curPath === '/';
        if (!isMatch) return;
        if (document.getElementById(s.id)) return;

        const rating = Number(ans.rating) || 5;
        const stars = '★'.repeat(Math.max(1, Math.min(5, rating))) + '☆'.repeat(Math.max(0, 5 - rating));
        const comment = ans.comment || ans.text || '';
        if (!comment) return;
        const name = s.name || 'किसान / पाठक मित्र';
        const loc = s.state || s.district || 'भारत';

        const card = document.createElement('div');
        card.id = s.id;
        card.style.cssText = 'background:#f0fdf4; border:1.8px solid #22c55e; border-radius:16px; padding:20px; box-shadow:0 4px 16px rgba(34,197,94,0.12); display:flex; flex-direction:column; justify-content:space-between; animation:fadeIn 0.3s ease;';
        card.innerHTML = `
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <div style="color:#eab308; font-size:0.95rem; letter-spacing:2px;">${stars}</div>
              <span style="background:#22c55e; color:#fff; font-size:0.68rem; font-weight:900; padding:2px 8px; border-radius:10px;">✓ प्रमाणित पाठक</span>
            </div>
            <p style="font-size:0.86rem; color:#1e293b; line-height:1.5; margin:0 0 14px 0;">"${escapeHtml(comment)}"</p>
          </div>
          <div style="display:flex; align-items:center; gap:10px; border-top:1px solid #dcfce7; padding-top:10px;">
            <div style="width:40px; height:40px; border-radius:50%; background:#dcfce7; color:#15803d; border:1.5px solid #22c55e; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0;">✍️</div>
            <div>
              <h4 style="font-size:0.9rem; font-weight:800; margin:0; color:#0f172a;">${escapeHtml(name)}</h4>
              <div style="font-size:0.75rem; color:#15803d; font-weight:700;">📍 ${escapeHtml(loc)} ${ans.topic ? `• ${escapeHtml(ans.topic)}` : ''}</div>
            </div>
          </div>
        `;
        grid.prepend(card);
      });
    };

    // Check shared cache first (6-hour zero-egress TTL)
    const REVIEW_CACHE_KEY = 'AOI_CACHED_PUBLIC_REVIEWS';
    const REVIEW_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours
    let hasFreshCache = false;

    try {
      const cachedRaw = localStorage.getItem(REVIEW_CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && Array.isArray(parsed.surveys) && parsed.surveys.length > 0) {
          renderSurveyItems(parsed.surveys);
          if (Date.now() - (parsed._ts || 0) < REVIEW_CACHE_TTL) {
            hasFreshCache = true; // 🛡️ Zero egress: skip network call completely
          }
        }
      }
    } catch (e) {}

    if (hasFreshCache) return;

    // Fetch once if cache expired or missing
    const SUPABASE_REST_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1';
    const SUPABASE_ANON_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
    fetch(`${SUPABASE_REST_URL}/surveys?select=id,name,mobile,state,district,selected_categories,category_answers,created_at&selected_categories=cs.{"customer_review"}&order=created_at.desc&limit=50`, {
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
      renderSurveyItems(surveys);
    })
    .catch(() => {});
  }

  function ensureUniversalReviewCtaOnPage() {
    const sec = document.getElementById('sec-reviews') || document.querySelector('section:has(.reviews-grid)');
    if (!sec) return;
    if (sec.querySelector('.submit-review-cta-wrap')) return;

    const wrap = document.createElement('div');
    wrap.className = 'submit-review-cta-wrap';
    wrap.style.cssText = 'text-align:center; margin-top:28px; width:100%;';
    wrap.innerHTML = `
      <button type="button" onclick="window.openSubmitReviewModal()" class="btn-submit-review" style="background:linear-gradient(135deg, #16a34a, #15803d); color:#ffffff; font-weight:800; font-size:0.95rem; padding:12px 28px; border-radius:30px; border:none; cursor:pointer; display:inline-flex; align-items:center; gap:8px; box-shadow:0 6px 20px rgba(22,163,74,0.35); transition:transform 0.2s ease;">
        <span style="font-size:1.15rem;">✍️</span> <span>अपना रिव्यू / अनुभव साझा करें</span>
      </button>
    `;
    const container = sec.querySelector('.container') || sec;
    container.appendChild(wrap);
  }

  // Helper: Auto-detect registered user profile
  function getReviewAuthUser() {
    let user = null;
    try {
      if (window.V1_SESSION && typeof window.V1_SESSION.getCurrentUser === 'function') {
        user = window.V1_SESSION.getCurrentUser();
      }
    } catch(e) {}
    if (!user) {
      try {
        user = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || localStorage.getItem('UCAS_USER') || 'null');
      } catch(e) {}
    }
    const mobile = user?.mobile || user?.phone || localStorage.getItem('aim_user_mobile') || localStorage.getItem('aarogyam_user_phone') || '';
    const name = (user?.full_name && user.full_name !== 'Valued Member') ? user.full_name : (user?.name || localStorage.getItem('aim_user_name') || localStorage.getItem('aarogyam_user_name') || '');
    const location = user?.district ? `${user.district}, ${user.State || user.state || ''}` : (user?.State || user?.state || user?.city || 'भारत');
    const profileId = user?.id || user?.profile_id || null;
    const isRegistered = !!(name && mobile);

    return { user, name, mobile, location, profileId, isRegistered };
  }

  // Universal Global Review Form Modal
  window.openSubmitReviewModal = function (customTopic) {
    let modal = document.getElementById('user-review-modal');
    if (modal) modal.remove();

    const activePage = window.AAROGYAM_ACTIVE_PAGE_CMS;
    const pageName = activePage?.name || document.title || 'आरोग्यम इंडिया';
    const curPath = window.location.pathname || '';

    let defaultTopic = customTopic || 'सामान्य समीक्षा';
    if (curPath.includes('pashu')) defaultTopic = 'पशु पालन व दुग्ध संवर्धन';
    else if (curPath.includes('netsurf')) defaultTopic = 'डिजिटल बिज़नेस व नेटसर्फ';
    else if (curPath.includes('diabetes')) defaultTopic = 'मधुमेह व ब्लड शुगर';
    else if (curPath.includes('weight-loss')) defaultTopic = 'मोटापा व वजन नियंत्रण';
    else if (curPath.includes('joint-care')) defaultTopic = 'जोड़ों का दर्द व गठिया';
    else if (curPath.includes('womens-care')) defaultTopic = 'महिला स्वास्थ्य (PCOD/PCOS)';
    else if (curPath.includes('hair-care')) defaultTopic = 'हेयर केयर व डैंड्रफ';
    else if (curPath.includes('skin-care')) defaultTopic = 'स्किन केयर व त्वचा ग्लो';
    else if (curPath.includes('sexual-wellness')) defaultTopic = 'पौरुष शक्ति व वेलनेस';
    else if (curPath.includes('ebook')) defaultTopic = 'कृषि व स्वास्थ्य ई-बुक्स';

    const auth = getReviewAuthUser();

    modal = document.createElement('div');
    modal.id = 'user-review-modal';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.78);backdrop-filter:blur(6px);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';
    modal.innerHTML = `
      <div style="background:#ffffff; border-radius:24px; max-width:480px; width:100%; padding:26px; box-shadow:0 24px 60px rgba(0,0,0,0.35); position:relative; border:1.5px solid #cbd5e1; max-height:92vh; overflow-y:auto; box-sizing:border-box; font-family:inherit;">
        <button type="button" onclick="document.getElementById('user-review-modal')?.remove()" style="position:absolute; top:16px; right:16px; background:#f1f5f9; border:none; width:36px; height:36px; border-radius:50%; font-size:1.15rem; font-weight:900; color:#64748b; cursor:pointer; display:flex; align-items:center; justify-content:center;" title="बंद करें">✕</button>
        
        <div style="text-align:center; margin-bottom:18px;">
          <div style="width:52px; height:52px; border-radius:50%; background:#dcfce7; color:#16a34a; display:inline-flex; align-items:center; justify-content:center; font-size:1.6rem; margin-bottom:8px; box-shadow:0 4px 12px rgba(22,163,74,0.2);">⭐</div>
          <h3 style="margin:0; font-size:1.35rem; font-weight:900; color:#0f172a;">अपना रिव्यू / अनुभव साझा करें</h3>
          <p style="margin:4px 0 0 0; font-size:0.84rem; color:#64748b;">${escapeHtml(pageName)} — आपकी सच्ची समीक्षा अन्य सदस्यों का मार्गदर्शन करती है</p>
        </div>

        <form id="aarogyam-universal-review-form" onsubmit="window.handleReviewFormSubmit(event)">
          ${auth.isRegistered ? `
            <!-- Authenticated Member Badge: No redundant name/mobile input required! -->
            <div style="background:#f0fdf4; border:1.5px solid #86efac; border-radius:14px; padding:12px 14px; margin-bottom:16px; display:flex; align-items:center; gap:12px;">
              <div style="width:40px; height:40px; border-radius:50%; background:#22c55e; color:#ffffff; display:flex; align-items:center; justify-content:center; font-size:1.1rem; font-weight:900; flex-shrink:0;">✓</div>
              <div style="flex:1;">
                <div style="font-size:0.95rem; font-weight:800; color:#14532d;">${escapeHtml(auth.name)}</div>
                <div style="font-size:0.78rem; color:#16a34a; font-weight:700;">📱 ${escapeHtml(auth.mobile)} ${auth.location ? `• 📍 ${escapeHtml(auth.location)}` : ''}</div>
              </div>
              <span style="background:#22c55e; color:#fff; font-size:0.7rem; font-weight:900; padding:3px 10px; border-radius:12px; white-space:nowrap;">लॉगिन सदस्य</span>
            </div>
            <input type="hidden" id="review-user-name" value="${escapeHtml(auth.name)}" />
            <input type="hidden" id="review-user-location" value="${escapeHtml(auth.location || 'भारत')}" />
            <input type="hidden" id="review-user-mobile" value="${escapeHtml(auth.mobile)}" />
            <input type="hidden" id="review-user-profile-id" value="${escapeHtml(auth.profileId || '')}" />
          ` : `
            <!-- Guest Member Details -->
            <div style="margin-bottom:14px;">
              <label style="display:block; font-size:0.84rem; font-weight:800; color:#334155; margin-bottom:5px;">आपका पूरा नाम *</label>
              <input type="text" id="review-user-name" required placeholder="उदा. सुखविंदर सिंह / रमेश पाटीदार" style="width:100%; padding:10px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:0.9rem; box-sizing:border-box; outline:none;" />
            </div>

            <div style="margin-bottom:14px; display:flex; gap:12px;">
              <div style="flex:1;">
                <label style="display:block; font-size:0.84rem; font-weight:800; color:#334155; margin-bottom:5px;">स्थान / ज़िला (राज्य) *</label>
                <input type="text" id="review-user-location" required placeholder="उदा. रोहतक (हरियाणा)" style="width:100%; padding:10px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:0.9rem; box-sizing:border-box; outline:none;" />
              </div>
              <div style="flex:1;">
                <label style="display:block; font-size:0.84rem; font-weight:800; color:#334155; margin-bottom:5px;">मोबाइल नंबर</label>
                <input type="tel" id="review-user-mobile" placeholder="10 अंकों का मोबाइल" style="width:100%; padding:10px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:0.9rem; box-sizing:border-box; outline:none;" />
              </div>
            </div>
            <input type="hidden" id="review-user-profile-id" value="" />
          `}

          <div style="margin-bottom:14px; display:flex; gap:12px;">
            <div style="flex:1;">
              <label style="display:block; font-size:0.84rem; font-weight:800; color:#334155; margin-bottom:5px;">रेटिंग *</label>
              <select id="review-user-rating" style="width:100%; padding:10px 8px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:0.88rem; background:#fff; box-sizing:border-box; cursor:pointer;">
                <option value="5" selected>⭐⭐⭐⭐⭐ (5/5 बहुत शानदार)</option>
                <option value="4">⭐⭐⭐⭐ (4/5 अच्छा)</option>
                <option value="3">⭐⭐⭐ (3/5 ठीक-ठाक)</option>
              </select>
            </div>
            <div style="flex:1;">
              <label style="display:block; font-size:0.84rem; font-weight:800; color:#334155; margin-bottom:5px;">संबंधित श्रेणी *</label>
              <select id="review-user-topic" style="width:100%; padding:10px 10px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:0.88rem; background:#fff; box-sizing:border-box;">
                <option value="${escapeHtml(defaultTopic)}" selected>📌 ${escapeHtml(defaultTopic)}</option>
                <option value="पशु पालन व दुग्ध संवर्धन">🐄 पशु पालन व दुग्ध</option>
                <option value="मधुमेह व ब्लड शुगर">🩸 मधुमेह (डायबिटीज)</option>
                <option value="जोड़ों का दर्द व गठिया">🦴 जोड़ों का दर्द</option>
                <option value="वजन नियंत्रण व मोटापा">🔥 मोटापा नियंत्रण</option>
                <option value="महिला स्वास्थ्य व PCOD">🌸 महिला स्वास्थ्य</option>
                <option value="हेयर केयर व डैंड्रफ">💇‍♀️ हेयर केयर</option>
                <option value="स्किन केयर व त्वचा ग्लो">🌺 स्किन केयर</option>
                <option value="डिजिटल बिज़नेस व नेटसर्फ">💼 नेटसर्फ बिज़नेस</option>
                <option value="कृषि ई-बुक्स व फसल डॉक्टर">🌾 कृषि ई-बुक्स</option>
              </select>
            </div>
          </div>

          <div style="margin-bottom:18px;">
            <label style="display:block; font-size:0.84rem; font-weight:800; color:#334155; margin-bottom:5px;">आपका वास्तविक अनुभव व समीक्षा *</label>
            <textarea id="review-user-text" rows="3" required placeholder="आपको इस उत्पाद, ई-बुक या सेवा से क्या लाभ मिला..." style="width:100%; padding:10px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:0.9rem; box-sizing:border-box; resize:vertical; font-family:inherit; outline:none;"></textarea>
          </div>

          <button type="submit" style="width:100%; background:linear-gradient(135deg, #16a34a, #15803d); color:#fff; border:none; padding:13px; border-radius:30px; font-weight:900; font-size:0.98rem; cursor:pointer; box-shadow:0 6px 20px rgba(22,163,74,0.35); transition:transform 0.15s ease;">
            ✓ समीक्षा सबमिट करें
          </button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
  };

  window.handleReviewFormSubmit = function (e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const name = document.getElementById('review-user-name')?.value?.trim();
    const loc = document.getElementById('review-user-location')?.value?.trim();
    const mobile = document.getElementById('review-user-mobile')?.value?.trim() || '';
    const profileId = document.getElementById('review-user-profile-id')?.value?.trim() || null;
    const rating = parseInt(document.getElementById('review-user-rating')?.value || '5', 10);
    const topic = document.getElementById('review-user-topic')?.value || 'सामान्य समीक्षा';
    const text = document.getElementById('review-user-text')?.value?.trim();

    if (!name || !text) {
      alert('कृपया अपनी समीक्षा दर्ज करें।');
      return;
    }

    const revId = 'REV_' + Date.now();
    const activePage = window.AAROGYAM_ACTIVE_PAGE_CMS;
    const pageId = activePage?.id || (window.location.pathname.split('/').pop().replace('.html','')) || 'general';
    const pageTitle = activePage?.name || document.title || 'आरोग्यम पेज';

    const newRev = {
      id: revId,
      page_id: pageId,
      page_url: window.location.pathname,
      name: name,
      mobile: mobile,
      location: loc,
      rating: rating,
      topic: topic,
      comment: text,
      text: text,
      date: new Date().toLocaleDateString('hi-IN'),
      created_at: new Date().toISOString(),
      status: 'approved'
    };

    // 1. Instant client-side display in localStorage
    try {
      const existing = JSON.parse(localStorage.getItem('aarogyam_user_reviews') || '[]');
      existing.unshift(newRev);
      localStorage.setItem('aarogyam_user_reviews', JSON.stringify(existing));
    } catch (err) {}

    // 2. Direct pipeline into Admin Panel Tab 4 & Storage
    try {
      const approved = JSON.parse(localStorage.getItem('AOI_APPROVED_REVIEWS') || '[]');
      approved.unshift({
        id: revId,
        book_id: pageId,
        book_title: pageTitle,
        page_url: window.location.pathname,
        user_name: name,
        mobile: mobile,
        location: loc,
        rating: rating,
        review_text: text,
        created_at: new Date().toISOString(),
        status: 'approved'
      });
      localStorage.setItem('AOI_APPROVED_REVIEWS', JSON.stringify(approved));
    } catch (err) {}

    // 3. Cloud synchronization via Supabase surveys table (Real online storage for all visitors & admin panel)
    try {
      const SUPABASE_REST_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1';
      const SUPABASE_ANON_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
      const targetProfId = profileId || '9e58ecb9-c8f1-4fc7-a845-07ecedb159a0';
      const surveyPayload = {
        profile_id: targetProfId,
        name: name,
        mobile: mobile || '9999999999',
        state: loc || 'भारत',
        selected_categories: ['customer_review', pageId],
        category_answers: {
          type: 'review',
          rating: rating,
          comment: text,
          text: text,
          page_url: window.location.pathname,
          page_id: pageId,
          page_title: pageTitle,
          topic: topic,
          status: 'approved',
          created_at: new Date().toISOString()
        }
      };

      fetch(`${SUPABASE_REST_URL}/surveys`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify(surveyPayload)
      }).catch(err => console.warn('Supabase review insert:', err));
      try { localStorage.removeItem('AOI_CACHED_PUBLIC_REVIEWS'); } catch (e) {}
    } catch (e) {}

    // 4. Close modal
    const modal = document.getElementById('user-review-modal');
    if (modal) modal.remove();

    // 5. Render immediately into active review grid
    const grid = document.getElementById('sec-reviews-grid') || 
                 document.getElementById('home-reviews-grid') || 
                 document.querySelector('#sec-reviews .reviews-grid') || 
                 document.querySelector('.reviews-grid') || 
                 document.querySelector('#sec-reviews div[style*="grid"]');

    if (grid) {
      const stars = '★'.repeat(Math.max(1, Math.min(5, rating))) + '☆'.repeat(Math.max(0, 5 - rating));
      const card = document.createElement('div');
      card.id = revId;
      card.style.cssText = 'background:#f0fdf4; border:2px solid #22c55e; border-radius:16px; padding:20px; box-shadow:0 6px 20px rgba(34,197,94,0.18); display:flex; flex-direction:column; justify-content:space-between; animation:fadeIn 0.4s ease;';
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div style="color:#eab308; font-size:0.95rem; letter-spacing:2px;">${stars}</div>
            <span style="background:#22c55e; color:#fff; font-size:0.7rem; font-weight:900; padding:2px 8px; border-radius:10px;">✓ आपका नया रिव्यू (लाइव)</span>
          </div>
          <p style="font-size:0.86rem; color:#1e293b; line-height:1.5; margin:0 0 14px 0;">"${escapeHtml(text)}"</p>
        </div>
        <div style="display:flex; align-items:center; gap:10px; border-top:1px solid #dcfce7; padding-top:10px;">
          <div style="width:40px; height:40px; border-radius:50%; background:#dcfce7; color:#15803d; border:1.5px solid #22c55e; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0;">✍️</div>
          <div>
            <h4 style="font-size:0.9rem; font-weight:800; margin:0; color:#0f172a;">${escapeHtml(name)}</h4>
            <div style="font-size:0.75rem; color:#15803d; font-weight:700;">📍 ${escapeHtml(loc)} • ${escapeHtml(topic)}</div>
          </div>
        </div>
      `;
      grid.prepend(card);
    }

    alert('धन्यवाद ' + name + '! आपका रिव्यू सफलतापूर्वक सबमिट हो गया है और लाइव प्रदर्शित है।');
  };

  function renderDynamicNetsurfPlan(pageConfig) {
    if (!pageConfig || !pageConfig.netsurf_plan) return;
    const plan = pageConfig.netsurf_plan;

    // 1. Hero Tag (26 Years Legacy)
    if (plan.legacy) {
      const heroTag = document.querySelector('.ns-hero-tag');
      if (heroTag) {
        heroTag.innerHTML = `<span>🇮🇳</span> ${escapeHtml(plan.legacy)}`;
      }
    }

    // 2. Zero Egress Formula Card
    if (plan.zero_egress) {
      const zeroCard = document.querySelector('.ns-zero-egress-card p');
      if (zeroCard) {
        zeroCard.textContent = plan.zero_egress;
      }
    }

    // 3. 4-Fold Income Model Grid (.ns-income-grid)
    const incomeCards = document.querySelectorAll('.ns-income-card');
    if (incomeCards.length >= 4) {
      // Card 1: Retail Margin
      if (plan.retail_margin) {
        const rateEl = incomeCards[0].querySelector('.ns-income-rate');
        if (rateEl) rateEl.textContent = plan.retail_margin;
      }
      if (plan.retail_payout) {
        const badgeEl = incomeCards[0].querySelector('.ns-income-closing-badge');
        if (badgeEl) badgeEl.innerHTML = `<span>🗓️ पे-आउट:</span> <strong>${escapeHtml(plan.retail_payout)}</strong>`;
      }
      // Card 2: Team Turnover
      if (plan.team_turnover) {
        const rateEl = incomeCards[1].querySelector('.ns-income-rate');
        if (rateEl) rateEl.textContent = plan.team_turnover;
      }
      // Card 3: Generation Slabs
      if (plan.generation_slabs) {
        const rateEl = incomeCards[2].querySelector('.ns-income-rate');
        if (rateEl) rateEl.textContent = plan.generation_slabs.split('(')[0].trim() || plan.generation_slabs;
      }
      // Card 4: Max Capping & Closing Cycle
      if (plan.max_capping) {
        const rateEl = incomeCards[3].querySelector('.ns-income-rate');
        if (rateEl) rateEl.textContent = plan.max_capping;
      }
      if (plan.closing_cycle) {
        const badgeEl = incomeCards[3].querySelector('.ns-income-closing-badge');
        if (badgeEl) badgeEl.innerHTML = `<span>⚡ चक्र:</span> <strong>${escapeHtml(plan.closing_cycle)}</strong>`;
      }
    }

    // 4. Family Protection Plan (FPP) Box
    const fppCard = document.querySelector('.ns-reward-box[style*="f0fdf4"]');
    if (fppCard) {
      const descEl = fppCard.querySelector('.ns-reward-desc');
      if (descEl) {
        let bullets = [];
        if (plan.mediclaim) bullets.push(`• <strong>मेडिक्लेम स्वास्थ्य सुरक्षा:</strong> ${escapeHtml(plan.mediclaim)}`);
        if (plan.accidental) bullets.push(`• <strong>एक्सीडेंटल सुरक्षा कवर:</strong> ${escapeHtml(plan.accidental)}`);
        if (plan.natural_death) bullets.push(`• <strong>आजीवन नॉमिनी सुरक्षा:</strong> ${escapeHtml(plan.natural_death)}`);
        if (bullets.length > 0) {
          descEl.innerHTML = bullets.join('<br>\n');
        }
      }
    }
  }

  function renderDynamicStepLadder(pageConfig) {
    const sec = document.getElementById('sec-step-ladder') || document.querySelector('.ns-ladder-section');
    if (!sec) return;

    if (pageConfig.ladder_header) {
      if (pageConfig.ladder_header.badge) {
        const badge = sec.querySelector('.ns-pill-badge') || sec.querySelector('span');
        if (badge) badge.textContent = pageConfig.ladder_header.badge;
      }
      if (pageConfig.ladder_header.title) {
        const h2 = sec.querySelector('.ns-section-title') || sec.querySelector('h2');
        if (h2) h2.textContent = pageConfig.ladder_header.title;
      }
      if (pageConfig.ladder_header.subtitle) {
        const sub = sec.querySelector('.ns-section-subtitle') || sec.querySelector('p');
        if (sub) sub.textContent = pageConfig.ladder_header.subtitle;
      }
    }

    const steps = pageConfig.career_ladder || pageConfig.netsurf_steps;
    if (!Array.isArray(steps) || steps.length === 0) return;

    const grid = sec.querySelector('.ns-ladder-grid');
    if (!grid) return;

    grid.innerHTML = steps.map((s, idx) => {
      const stepNum = s.step_num || `STEP ${idx + 1}`;
      const img = resolveAssetSrc(s, 'image', '/images/logo/logo.png');
      const isSummit = idx === steps.length - 1 || stepNum.includes('7') || (s.title && s.title.includes('8,19,250'));
      const cardStyle = isSummit ? 'border:2px solid #f59e0b;background:#fffdf5;' : '';
      const stepStyle = isSummit ? 'background:#f59e0b;color:#000;' : '';
      const titleStyle = isSummit ? 'color:#b45309;' : '';
      const critStyle = isSummit ? 'color:#b45309;' : '';

      return `
        <div class="ns-ladder-card" style="${cardStyle}">
          <span class="ns-ladder-step-num" style="${stepStyle}">${escapeHtml(stepNum)}</span>
          <div class="ns-ladder-img-wrap" style="${isSummit ? 'border-color:#f59e0b;' : ''}">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(s.title || stepNum)}" onerror="this.src='/images/logo/logo.png';">
          </div>
          <h3 class="ns-ladder-title" style="${titleStyle}">${escapeHtml(s.title || '')}</h3>
          <div class="ns-ladder-criteria" style="${critStyle}">${escapeHtml(s.criteria || '')}</div>
          <p class="ns-ladder-perks">
            ${escapeHtml(s.perks || '')}
          </p>
        </div>
      `;
    }).join('');
  }

  function renderDynamicFaqs(pageConfig) {
    if (!Array.isArray(pageConfig.faqs) || pageConfig.faqs.length === 0) return;
    const sec = document.getElementById('sec-faqs') || document.querySelector('section:has(.faq-accordion)') || document.querySelector('.ns-faq-section');
    if (sec) {
      if (pageConfig.faqs_heading) {
        const h2 = sec.querySelector('h2') || sec.querySelector('.ns-section-title');
        if (h2) h2.textContent = pageConfig.faqs_heading;
      }
      if (pageConfig.faqs_badge) {
        const badge = sec.querySelector('.ns-pill-badge') || sec.querySelector('span');
        if (badge) badge.textContent = pageConfig.faqs_badge;
      }
    }

    // Support Netsurf Custom Accordion (.ns-faq-grid)
    const nsGrid = sec ? (sec.querySelector('.ns-faq-grid') || document.querySelector('.ns-faq-grid')) : document.querySelector('.ns-faq-grid');
    if (nsGrid) {
      nsGrid.innerHTML = pageConfig.faqs.map((f, i) => `
        <div class="ns-faq-item ${i === 0 ? 'active' : ''}">
          <div class="ns-faq-question" onclick="this.parentElement.classList.toggle('active')">
            <span>${i + 1}. ${escapeHtml(f.question || f.q || '')}</span>
            <i class="fa-solid fa-chevron-down ns-faq-icon"></i>
          </div>
          <div class="ns-faq-answer">
            ${escapeHtml(f.answer || f.a || '')}
          </div>
        </div>
      `).join('');
      return;
    }

    const faqContainer = document.getElementById('sec-faqs-accordion') ||
      document.getElementById('home-faq-accordion') || 
      document.querySelector('#sec-faqs .faq-accordion') ||
      document.querySelector('.faq-accordion') ||
      document.querySelector('#sec-faqs div[style*="flex-direction"]');
    if (!faqContainer) return;

    faqContainer.innerHTML = pageConfig.faqs.map((f, i) => `
      <details style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px 18px; margin-bottom:10px; cursor:pointer;" ${i === 0 ? 'open' : ''}>
        <summary style="font-weight:800; color:#0f172a; font-size:0.94rem; outline:none;">${i + 1}. ${escapeHtml(f.question || f.q || '')}</summary>
        <p style="margin:10px 0 0 0; font-size:0.88rem; color:#475569; line-height:1.55;">${escapeHtml(f.answer || f.a || '')}</p>
      </details>
    `).join('');
  }

  // Universal Upline & Product Consultant WhatsApp Routing Engine for Problem Cards
  window.consultProblemCardExpert = function (cardTitle, cardSummary) {
    // 1. Guest Registration Gate: Must have registered profile
    const isLogged = (window.isUserLoggedIn && typeof window.isUserLoggedIn === 'function')
      ? window.isUserLoggedIn()
      : ((window.V1_SESSION && typeof window.V1_SESSION.isLoggedIn === 'function') ? window.V1_SESSION.isLoggedIn() : false);

    let savedUser = {};
    try {
      savedUser = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || localStorage.getItem('UCAS_USER') || '{}');
    } catch (e) {}

    const userMobile = (savedUser.mobile || localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_mobile') || '').replace(/\D/g, '').slice(-10);
    const userName = savedUser.full_name || savedUser.name || localStorage.getItem('aim_user_name') || localStorage.getItem('user_name') || '';

    const needsAuth = !isLogged && (!userMobile || !userName || userName === 'प्रिय पाठक' || userName === 'स्वास्थ्य साधक');

    if (needsAuth) {
      if (typeof window.openGuestLoginModal === 'function') {
        window.openGuestLoginModal(() => {
          window.consultProblemCardExpert(cardTitle, cardSummary);
        }, {
          force: true,
          title: '🩺 प्रोडक्ट कंसलटेंट व AI परामर्श',
          subtitle: 'उचित सलाह व समाधान हेतु अपना नाम व WhatsApp नंबर दर्ज करें'
        });
        return;
      }
    }

    // 2. Identify Upline / Sponsor Consultant Phone & Name
    let consultantPhone = '7974422572';
    let consultantName = 'आरोग्यम प्रोडक्ट कंसलटेंट जी';

    try {
      const sponsorMob = localStorage.getItem('AOI_SPONSOR_MOBILE') || 
                         localStorage.getItem('aim_sponsor_mobile') || 
                         localStorage.getItem('AOI_REFERRER_MOBILE') ||
                         savedUser.referred_by_mobile ||
                         savedUser.sponsor_mobile;
      if (sponsorMob && /^\d{10}$/.test(String(sponsorMob).replace(/\D/g, '').slice(-10))) {
        consultantPhone = String(sponsorMob).replace(/\D/g, '').slice(-10);
      }
      const sponsorName = localStorage.getItem('AOI_SPONSOR_NAME') || localStorage.getItem('aim_sponsor_name') || savedUser.referred_by_name;
      if (sponsorName && sponsorName.trim()) {
        consultantName = sponsorName.trim() + ' जी';
      }
    } catch (e) {}

    // 3. User Details & Pure Share ID
    const displayName = userName || 'स्वास्थ्य साधक';
    const displayMobile = userMobile ? ` (मोबाइल: ${userMobile})` : '';
    let shareId = '';
    if (typeof window.getUserShareId === 'function') {
      try { shareId = window.getUserShareId(); } catch (e) {}
    }
    if (!shareId && window.V1_SESSION && typeof window.V1_SESSION.getUserShareId === 'function') {
      try { shareId = window.V1_SESSION.getUserShareId(); } catch (e) {}
    }
    if (!shareId) shareId = localStorage.getItem('user_share_id') || 'AI000004';

    const pageTitle = (document.title || 'आरोग्यम स्वास्थ्य हब').split('|')[0].trim();
    const cleanCardTitle = (cardTitle || pageTitle).trim();
    const cleanSummary = cardSummary ? `\n• मुख्य लक्षण / विवरण: ${cardSummary.replace(/<[^>]+>/g, '').trim()}` : '';
    const currentUrl = window.location.href.split('?')[0];
    const shareLink = `${currentUrl}?share_id=${encodeURIComponent(shareId)}`;

    // 4. Construct Complete Structured WhatsApp Message
    const waMessage = 
`नमस्ते ${consultantName},

👤 मेरा नाम: ${displayName}${displayMobile}
📑 विषय: ${pageTitle}
❓ परामर्श अनुरोध: ${cleanCardTitle}${cleanSummary}

मुझे इस समस्या के आयुर्वेदिक समाधान, परहेज, डाइट व प्रमाणित उत्पादों के बारे में आपसे परामर्श चाहिए। कृपया मेरा मार्गदर्शन करें।

🔗 पेज लिंक: ${shareLink}`;

    const waUrl = `https://api.whatsapp.com/send?phone=91${consultantPhone}&text=${encodeURIComponent(waMessage)}`;
    window.open(waUrl, '_blank');
  };

  function renderDynamicClinicalBreakdown(pageConfig) {
    if (!pageConfig || !pageConfig.clinical_breakdown) return;
    const cb = pageConfig.clinical_breakdown;
    const sec = document.getElementById('sec-mastitis') || 
                document.getElementById('sec-scientific-breakdown') || 
                document.querySelector('section:has(.breakdown-grid)');
    if (!sec) return;

    if (cb.badge_text) {
      const badge = sec.querySelector('span[style*="uppercase"]') || sec.querySelector('span[style*="border-radius:20px"]') || sec.querySelector('span');
      if (badge) badge.textContent = cb.badge_text;
    }
    if (cb.main_title) {
      const h2 = sec.querySelector('h2');
      if (h2) h2.textContent = cb.main_title;
    }
    if (cb.subtitle) {
      const sub = sec.querySelector('p');
      if (sub) sub.textContent = cb.subtitle;
    }

    const grid = sec.querySelector('.breakdown-grid') || sec.querySelector('div[style*="grid"]');
    if (!grid || !Array.isArray(cb.cards) || cb.cards.length === 0) return;

    // Safety: If cards have no points or no real content, DO NOT OVERWRITE static cards!
    const hasAnyPoints = cb.cards.some(c => (Array.isArray(c.points) && c.points.length > 0) || (typeof c.points === 'string' && c.points.trim().length > 0));
    if (!hasAnyPoints) return;

    const isPashu = window.location.pathname.includes('pashu') || (pageConfig.id && pageConfig.id.includes('cattle'));
    const catalogTarget = isPashu ? '#products-cattle' : '#sec-products';
    const catalogBtnText = isPashu ? 'दवा देखें →' : 'उत्पाद देखें →';

    grid.innerHTML = cb.cards.map(c => {
      const points = (Array.isArray(c.points) ? c.points : (c.points || '').split('\n')).filter(Boolean);
      const color = c.color || '#2563eb';
      const title = c.title || '';
      const badge = c.badge || (isPashu ? 'पशु स्वास्थ्य समाधान' : 'वैज्ञानिक विश्लेषण');
      const img = resolveAssetSrc(c, 'image', '');

      let remedyHtml = '';
      if (c.remedy) {
        if (typeof c.remedy === 'string') {
          remedyHtml = `
            <div style="background:#f8fafc; padding:10px 12px; border-radius:10px; border:1px solid #e2e8f0; margin-bottom:12px;">
              <div style="font-size:0.76rem; font-weight:800; color:#b45309; margin-bottom:3px;">🌿 सटीक उपचार / समाधान:</div>
              <div style="font-size:0.82rem; color:#334155; line-height:1.4;">${escapeHtml(c.remedy)}</div>
            </div>
          `;
        } else if (typeof c.remedy === 'object') {
          const remTitle = c.remedy.title || '🌿 सटीक उपचार / समाधान:';
          const remSteps = Array.isArray(c.remedy.steps) ? c.remedy.steps : (c.remedy.text ? [c.remedy.text] : []);
          remedyHtml = `
            <div style="background:#f8fafc; padding:10px 12px; border-radius:10px; border:1px solid #e2e8f0; margin-bottom:12px;">
              <div style="font-size:0.76rem; font-weight:800; color:#b45309; margin-bottom:4px;">${escapeHtml(remTitle)}</div>
              <div style="font-size:0.82rem; color:#334155; line-height:1.4;">
                ${remSteps.map(s => `<div style="margin-bottom:2px;">• ${escapeHtml(s)}</div>`).join('')}
              </div>
            </div>
          `;
        }
      }

      const waBtnText = c.whatsapp_btn?.text || '💬 प्रोडक्ट कंसलटेंट से सलाह लें';

      return `
        <div class="problem-box" style="padding:0; overflow:hidden; border-top:4px solid ${color}; border-radius:18px; background:#ffffff; box-shadow:0 8px 24px rgba(0,0,0,0.06); border:1px solid #e2e8f0; display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            ${img ? `
              <div style="height:170px; overflow:hidden; position:relative; background:#0f172a; cursor:pointer;" onclick="window.location.href='${catalogTarget}'">
                <img src="${escapeHtml(img)}" alt="${escapeHtml(title)}" style="width:100%; height:100%; object-fit:cover;" onerror="this.parentElement.style.display='none'">
                ${badge ? `<span style="position:absolute; top:10px; left:10px; background:${color}; color:#ffffff; font-size:0.75rem; font-weight:900; padding:4px 12px; border-radius:20px; box-shadow:0 3px 8px rgba(0,0,0,0.35);">${escapeHtml(badge)}</span>` : ''}
              </div>
            ` : ''}
            <div style="padding:18px;">
              <h3 style="font-size:1.15rem; font-weight:900; color:${color || '#0f172a'}; margin:0 0 10px 0; line-height:1.35;">${escapeHtml(title)}</h3>
              <div style="font-size:0.85rem; color:#475569; line-height:1.55; margin-bottom:12px;">
                ${points.map(pt => `<p style="margin:0 0 6px 0;">• ${escapeHtml(pt.replace(/^[•\-\*\s]+/, ''))}</p>`).join('')}
              </div>
              ${remedyHtml}
            </div>
          </div>
          <div style="padding:0 18px 18px 18px; display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <a href="${catalogTarget}" style="background:#f1f5f9; color:#0f172a; font-size:0.8rem; font-weight:800; padding:8px 12px; border-radius:10px; text-decoration:none; display:inline-flex; align-items:center; gap:4px;">
              ${catalogBtnText}
            </a>
            <button type="button" onclick="if(window.consultProblemCardExpert){window.consultProblemCardExpert('${escapeHtml(title).replace(/'/g, "\\'")}', '${escapeHtml(points[0] || '').replace(/'/g, "\\'")}');}else if(window.consultAiExpert){window.consultAiExpert('${escapeHtml(title).replace(/'/g, "\\'")}', '${escapeHtml(points[0] || '').replace(/'/g, "\\'")}');}" style="flex:1; padding:8px 12px; font-size:0.82rem; border-radius:10px; background:#dc2626; color:#fff; border:none; cursor:pointer; font-weight:800; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
              <i class="fa-brands fa-whatsapp"></i> <span>${escapeHtml(waBtnText)}</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderDynamicDietExercise(pageConfig) {
    if (!pageConfig || !pageConfig.diet_exercise) return;
    const de = pageConfig.diet_exercise;
    const sec = document.getElementById('sec-diet');
    if (!sec) return;

    // Find cards by direct grid children
    const container = sec.querySelector('.container') || sec;
    const grid = container.querySelector('div[style*="grid"]') || container.children[0] || container;
    const cards = grid.children || [];
    const dietBox = cards[0] || sec.querySelector('div[style*="eff6ff"]') || sec;
    const exBox = document.getElementById('sec-exercise') || cards[1] || sec.querySelector('div[style*="f0fdf4"]');

    // Diet Card
    if (de.diet && dietBox) {
      if (de.diet.title) {
        const titleEl = dietBox.querySelector('h3');
        if (titleEl) titleEl.textContent = de.diet.title;
      }
      if (de.diet.items) {
        const listDiv = dietBox.querySelector('div[style*="flex-direction:column"]') || dietBox.querySelector('div[style*="display:flex"]');
        if (listDiv) {
          const items = Array.isArray(de.diet.items) ? de.diet.items : de.diet.items.split('\n').filter(Boolean);
          if (items.length > 0) {
            listDiv.innerHTML = items.map(it => `<p style="margin:0;">${it}</p>`).join('');
          }
        }
      }

      // Render Multi-Image Gallery for Diet
      if (Array.isArray(de.diet.images) && de.diet.images.length > 0) {
        // Clean any old static placeholder images outside the gallery
        dietBox.querySelectorAll('img').forEach(imgEl => {
          if (!imgEl.closest('.cms-diet-gallery')) {
            const wrap = imgEl.closest('div[style*="border-radius:12px"]') || imgEl.parentElement;
            if (wrap && !wrap.closest('.cms-diet-gallery')) wrap.remove();
          }
        });
        let dietGallery = dietBox.querySelector('.cms-diet-gallery');
        if (!dietGallery) {
          dietGallery = document.createElement('div');
          dietGallery.className = 'cms-diet-gallery';
          dietGallery.style.cssText = 'display:flex; flex-direction:column; gap:12px; margin-top:14px;';
          dietBox.appendChild(dietGallery);
        }
        dietGallery.innerHTML = de.diet.images.map(imgObj => {
          const url = typeof imgObj === 'string' ? imgObj : (imgObj.image || imgObj.url || '');
          const caption = typeof imgObj === 'object' ? (imgObj.caption || '') : '';
          if (!url) return '';
          return `
            <div style="background:#ffffff; border-radius:12px; overflow:hidden; border:1.5px solid #bfdbfe; box-shadow:0 3px 10px rgba(0,0,0,0.05); display:flex; flex-direction:column;">
              <img src="${escapeHtml(url)}" alt="${escapeHtml(caption || 'डाइट फोटो')}" loading="lazy" style="width:100%; height:auto; max-height:380px; object-fit:contain; background:#ffffff; display:block; cursor:pointer;" onclick="window.open('${escapeHtml(url)}', '_blank')" onerror="this.parentElement.style.display='none'">
              ${caption ? `<div style="padding:6px 10px; font-size:0.78rem; font-weight:700; color:#1e3a8a; text-align:center; line-height:1.3; background:#f0f9ff; border-top:1px solid #dbeafe;">${escapeHtml(caption)}</div>` : ''}
            </div>
          `;
        }).join('');
      }
    }

    // Exercise Card
    if (de.exercise && exBox) {
      if (de.exercise.title) {
        const titleEl = exBox.querySelector('h3');
        if (titleEl) titleEl.textContent = de.exercise.title;
      }
      if (de.exercise.items) {
        const listDiv = exBox.querySelector('div[style*="flex-direction:column"]') || exBox.querySelector('div[style*="display:flex"]');
        if (listDiv) {
          const items = Array.isArray(de.exercise.items) ? de.exercise.items : de.exercise.items.split('\n').filter(Boolean);
          if (items.length > 0) {
            listDiv.innerHTML = items.map(it => `<p style="margin:0;">${it}</p>`).join('');
          }
        }
      }

      // Render Multi-Image Gallery for Exercise & Yoga
      if (Array.isArray(de.exercise.images) && de.exercise.images.length > 0) {
        // Clean any old static placeholder images outside the gallery
        exBox.querySelectorAll('img').forEach(imgEl => {
          if (!imgEl.closest('.cms-exercise-gallery')) {
            const wrap = imgEl.closest('div[style*="border-radius:12px"]') || imgEl.parentElement;
            if (wrap && !wrap.closest('.cms-exercise-gallery')) wrap.remove();
          }
        });
        let exGallery = exBox.querySelector('.cms-exercise-gallery');
        if (!exGallery) {
          exGallery = document.createElement('div');
          exGallery.className = 'cms-exercise-gallery';
          exGallery.style.cssText = 'display:flex; flex-direction:column; gap:12px; margin-top:14px;';
          exBox.appendChild(exGallery);
        }
        exGallery.innerHTML = de.exercise.images.map(imgObj => {
          const url = typeof imgObj === 'string' ? imgObj : (imgObj.image || imgObj.url || '');
          const caption = typeof imgObj === 'object' ? (imgObj.caption || '') : '';
          if (!url) return '';
          return `
            <div style="background:#ffffff; border-radius:12px; overflow:hidden; border:1.5px solid #bbf7d0; box-shadow:0 3px 10px rgba(0,0,0,0.05); display:flex; flex-direction:column;">
              <img src="${escapeHtml(url)}" alt="${escapeHtml(caption || 'व्यायाम व योगासन')}" loading="lazy" style="width:100%; height:auto; max-height:380px; object-fit:contain; background:#ffffff; display:block; cursor:pointer;" onclick="window.open('${escapeHtml(url)}', '_blank')" onerror="this.parentElement.style.display='none'">
              ${caption ? `<div style="padding:6px 10px; font-size:0.78rem; font-weight:700; color:#14532d; text-align:center; line-height:1.3; background:#f0fdf4; border-top:1px solid #dcfce7;">${escapeHtml(caption)}</div>` : ''}
            </div>
          `;
        }).join('');
      }
    }
  }

  // Universal In-Page AarogyamTube Video Player Modal (Prevents external redirection)
  window.openUniversalVideoModal = function (title, ytId) {
    if (!ytId) {
      window.location.href = '/tube.html';
      return;
    }
    let modal = document.getElementById('aarogyam_tube_video_modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'aarogyam_tube_video_modal';
      modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.95); z-index:999999; display:flex; align-items:center; justify-content:center; padding:16px; backdrop-filter:blur(10px);';
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div style="background:#090d16; border:1.5px solid #3b82f6; border-radius:18px; width:100%; max-width:760px; overflow:hidden; box-shadow:0 24px 60px rgba(0,0,0,0.8); display:flex; flex-direction:column; position:relative; z-index:1000000;">
        <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 18px; background:linear-gradient(90deg, #1e3a8a, #0f172a); border-bottom:1px solid #1e293b;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="background:#ef4444; color:#fff; font-weight:900; font-size:0.72rem; padding:3px 8px; border-radius:6px; display:inline-flex; align-items:center; gap:4px;">
              <i class="fa-brands fa-youtube"></i> AarogyamTube
            </span>
            <span style="color:#f8fafc; font-weight:800; font-size:0.88rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:400px;">${escapeHtml(title || 'आरोग्यम विशेष वीडियो')}</span>
          </div>
          <button type="button" onclick="document.getElementById('aarogyam_tube_video_modal').remove()" style="background:rgba(255,255,255,0.1); border:none; color:#fff; width:32px; height:32px; border-radius:50%; font-size:1.1rem; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
        </div>
        <div style="position:relative; width:100%; padding-bottom:56.25%; background:#000;">
          <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&iv_load_policy=3" title="${escapeHtml(title)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="position:absolute; inset:0; width:100%; height:100%; border:none;"></iframe>
        </div>
        <div style="padding:14px 18px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; background:#0f172a;">
          <div style="font-size:0.78rem; color:#94a3b8;">
            ✦ AarogyamTube सुरक्षित प्लेयर — आप आरोग्यम इंडिया पर ही वीडियो देख रहे हैं
          </div>
          <div style="display:flex; gap:8px;">
            <a href="/tube.html?yt=${encodeURIComponent(ytId)}" style="background:linear-gradient(135deg, #ef4444, #dc2626); color:#fff; padding:7px 16px; border-radius:20px; font-weight:800; font-size:0.78rem; text-decoration:none; display:inline-flex; align-items:center; gap:5px; box-shadow:0 3px 10px rgba(239,68,68,0.4);">
              🎬 AarogyamTube हब में पूरा देखें
            </a>
            <button type="button" onclick="document.getElementById('aarogyam_tube_video_modal').remove()" style="background:#334155; color:#fff; border:none; padding:7px 14px; border-radius:20px; font-weight:700; font-size:0.78rem; cursor:pointer;">
              बंद करें
            </button>
          </div>
        </div>
      </div>
    `;
    modal.onclick = (e) => {
      if (e.target === modal) modal.remove();
    };
  };

  function isDemoPlaceholderVideo(v) {
    if (!v) return true;
    const raw = `${v.url || ''} ${v.youtube_url || ''} ${v.youtube_id || ''}`;
    return /dQw4w9WgXcQ/i.test(raw);
  }

  function renderDynamicVideos(pageConfig) {
    if (!Array.isArray(pageConfig.videos) || pageConfig.videos.length === 0) return;
    const validVideos = pageConfig.videos.filter(v => v && !isDemoPlaceholderVideo(v) && (v.url || v.youtube_url || v.youtube_id));
    if (validVideos.length === 0) return;
    const videoContainer = document.querySelector('.universal-video-showcase') ||
                           document.getElementById('home-video-showcase') ||
                           document.querySelector('#sec-videos .universal-video-showcase') ||
                           document.querySelector('#sec-videos div[style*="grid"]');
    if (!videoContainer) return;
    videoContainer.dataset.cmsLoaded = '1';

    // Inject Schema.org VideoObject for Googlebot Rich Video Snippets SEO
    try {
      const existing = document.getElementById('aarogyam-video-ld-json');
      if (existing) existing.remove();
      const origin = window.location.origin || (window.location.protocol + '//' + window.location.host);
      const schemaList = validVideos.map(v => {
        const ytUrl = v.youtube_url || v.url || '';
        const ytMatch = ytUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|live\/))([\w-]{10,12})/);
        const ytId = ytMatch ? ytMatch[1] : (v.youtube_id || '');
        const thumb = v.thumbnail || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : `${origin}/images/banners/health-banner.jpeg`);
        const title = v.title || 'आरोग्यम विशेष वीडियो';
        const desc = v.description || `${title} - Aarogyam India एवं AarogyamTube पर विशेष वीडियो गाइड व समाधान`;
        const uploadDate = v.created_at || '2026-01-15T09:00:00+05:30';
        return {
          "@context": "https://schema.org",
          "@type": "VideoObject",
          "name": title,
          "description": desc,
          "thumbnailUrl": [thumb],
          "uploadDate": uploadDate,
          "embedUrl": ytId ? `https://www.youtube.com/embed/${ytId}` : `${origin}/tube.html`,
          "contentUrl": ytId ? `https://www.youtube.com/watch?v=${ytId}` : `${origin}/tube.html`
        };
      });
      const script = document.createElement('script');
      script.id = 'aarogyam-video-ld-json';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(schemaList.length === 1 ? schemaList[0] : schemaList);
      document.head.appendChild(script);
    } catch (_) {}

    videoContainer.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; width: 100%;">
        ${validVideos.map(v => {
          const ytUrl = v.youtube_url || v.url || '';
          const ytMatch = ytUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|live\/))([\w-]{10,12})/);
          const ytId = ytMatch ? ytMatch[1] : (v.youtube_id || '');
          const thumb = v.thumbnail || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '/images/banners/health-banner.jpeg');
          const title = v.title || 'आरोग्यम विशेष वीडियो';
          const dur = v.duration || 'मास्टरक्लास';
          const clickAction = ytId
            ? `window.openUniversalVideoModal('${escapeHtml(title)}', '${ytId}')`
            : `window.location.href='${escapeHtml(v.url || '/tube.html')}'`;
          const isVertical = (v.ratio === '9:16' || v.format === 'short_reel');
          const paddingRatio = isVertical ? '177.77%' : '56.25%';
          const cardMaxWidth = isVertical ? 'max-width: 270px; margin: 0 auto;' : '';
          return `
            <div class="universal-video-card" style="background:#ffffff; border-radius:14px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 4px 14px rgba(0,0,0,0.06); display:flex; flex-direction:column; transition:transform 0.2s, box-shadow 0.2s; cursor:pointer; width:100%; ${cardMaxWidth}" onclick="${clickAction}">
              <div style="position:relative; width:100%; padding-bottom:${paddingRatio}; background:#0f172a; overflow:hidden;">
                <img src="${thumb}" alt="${escapeHtml(title)}" loading="lazy" style="position:absolute; top:0; left:0; width:100%; height:100%; object-fit:cover; opacity:0.92;" onerror="this.src='/images/banners/health-banner.jpeg'" />
                <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.7) 100%);"></div>
                <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); width:46px; height:46px; border-radius:50%; background:rgba(239,68,68,0.92); color:#fff; display:flex; align-items:center; justify-content:center; font-size:18px; box-shadow:0 4px 15px rgba(239,68,68,0.6);">
                  ▶
                </div>
                <div style="position:absolute; bottom:8px; right:8px; background:rgba(0,0,0,0.75); color:#fff; font-size:0.7rem; font-weight:700; padding:2px 6px; border-radius:4px;">
                  ⏱️ ${escapeHtml(dur)}
                </div>
              </div>
              <div style="padding:14px; display:flex; flex-direction:column; flex:1; justify-content:space-between;">
                <h4 style="font-size:0.92rem; font-weight:800; color:#0f172a; margin:0 0 8px 0; line-height:1.4;">${escapeHtml(title)}</h4>
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; color:#64748b;">
                  <span style="color:#ef4444; font-weight:800;">🔴 AarogyamTube Masterclass</span>
                  <span>▶ अभी देखें</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  async function renderDynamicMarketingCards(pageConfig) {
    if (!pageConfig || !Array.isArray(pageConfig.marketing_cards) || pageConfig.marketing_cards.length === 0) return;
    const container = document.querySelector('#sec-interspersed-marketing .container') ||
                      document.getElementById('sec-interspersed-marketing') ||
                      document.querySelector('.interspersed-marketing-container');
    if (!container) return;

        let booksList = [];
    let bundlesList = [];
    try {
      const [bRes, bunRes] = await Promise.all([
        fetch('/data/books.json?v=' + Math.floor(Date.now() / 300000)).catch(() => null),
        fetch('/data/book-bundles.json?v=' + Math.floor(Date.now() / 300000)).catch(() => null)
      ]);
      if (bRes && bRes.ok) {
        const bData = await bRes.json();
        booksList = bData.books || [];
      }
      if (bunRes && bunRes.ok) {
        const bunData = await bunRes.json();
        bundlesList = bunData.bundles || [];
      }
    } catch (_) {}

    window.addCmsBookToCart = function (btnEl, bookId, bookTitle, bookPrice, bookCover) {
      const cleanId = String(bookId || '').trim().toUpperCase();
      if (!cleanId) {
        window.location.href = '/ebooks/cart.html';
        return;
      }

      let items = [];
      try {
        const raw = localStorage.getItem('AI_CART_ITEMS');
        items = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(items)) items = [];
      } catch (e) {
        items = [];
      }

      const extractCartId = (x) => (x && typeof x === 'object') ? (x.id || x.book_id || '') : x;
      const alreadyAdded = items.some(x => String(extractCartId(x) || '').trim().toUpperCase() === cleanId);

      // Second tap when already in cart opens the cart page cleanly
      if (alreadyAdded && btnEl && btnEl.dataset && btnEl.dataset.inCart === '1') {
        window.location.href = '/ebooks/cart.html';
        return;
      }

      if (window.AarogyamCart && typeof window.AarogyamCart.addBook === 'function') {
        window.AarogyamCart.addBook({
          id: cleanId,
          heading: bookTitle,
          name: bookTitle,
          price: bookPrice,
          cover: bookCover
        });
      } else {
        if (!alreadyAdded) {
          items.push(cleanId);
          try {
            localStorage.setItem('AI_CART_ITEMS', JSON.stringify(items));
          } catch (e) {}
        }
        document.querySelectorAll('#cart-count-badge, .cart-count-badge, #cartCount, .cart-count').forEach(el => {
          el.textContent = String(items.length);
        });
        if (typeof window.showToast === 'function') {
          window.showToast(`🛒 '${bookTitle || 'ई-बुक'}' कार्ट में जोड़ दी गई!`, 'success');
        } else {
          let toast = document.getElementById('cms-book-cart-toast');
          if (!toast) {
            toast = document.createElement('div');
            toast.id = 'cms-book-cart-toast';
            toast.style.cssText = 'position:fixed;bottom:82px;left:50%;transform:translateX(-50%);background:#0f172a;color:#fff;border:1.5px solid #22c55e;padding:10px 16px;border-radius:12px;font-size:0.84rem;font-weight:800;z-index:100020;box-shadow:0 8px 24px rgba(0,0,0,0.35);max-width:90vw;text-align:center;';
            document.body.appendChild(toast);
          }
          toast.innerHTML = `✅ '${escapeHtml(bookTitle || 'ई-बुक')}' कार्ट में जुड़ गई! <a href="/ebooks/cart.html" style="color:#fde047;margin-left:6px;text-decoration:underline;">कार्ट देखें →</a>`;
          toast.style.display = 'block';
          clearTimeout(window._cmsBookToastTimer);
          window._cmsBookToastTimer = setTimeout(() => { toast.style.display = 'none'; }, 3500);
        }
      }

      if (btnEl) {
        btnEl.dataset.inCart = '1';
        btnEl.style.background = 'linear-gradient(135deg, #16a34a, #15803d)';
        btnEl.innerHTML = '<span>✓</span> कार्ट में (देखें)';
      }
    };

    let existingCartIds = [];
    try {
      const rawCart = JSON.parse(localStorage.getItem('AI_CART_ITEMS') || '[]');
      if (Array.isArray(rawCart)) {
        existingCartIds = rawCart.map(x => String((x && typeof x === 'object' ? (x.id || x.book_id || '') : x) || '').trim().toUpperCase());
      }
    } catch (e) {}

    const cardsHtml = pageConfig.marketing_cards.map((card, idx) => {
      const isBundleCard = (card.book_id && String(card.book_id).startsWith('BUN')) || card.is_bundle;
      const bundle = isBundleCard ? (bundlesList.find(b => b.id === card.book_id) || bundlesList[0] || {}) : null;
      const book = (!isBundleCard ? booksList.find(b => b.id === card.book_id) : null) || {};
      const resolvedId = String((isBundleCard ? (bundle?.id || card.book_id) : (card.book_id || book.id)) || '').trim().toUpperCase();
      const inCart = resolvedId && existingCartIds.includes(resolvedId);

      const cover = isBundleCard ? (bundle?.bannerImage || '/images/banners/kisan-combo-offer.webp') : (book.cover || book.thumbnail || '/images/books/kharif-master-guide-2026-cover.webp');
      const title = card.headline || (isBundleCard ? bundle?.title : (book.heading || book.name)) || 'आरोग्यम विशेष डिजिटल ई-बुक';
      const desc = card.desc || (isBundleCard ? bundle?.subtitle : book.seo?.description) || 'वैज्ञानिक विधि व 100% समाधान युक्त डिजिटल गाइड।';
      const tag = card.tag || (isBundleCard ? (bundle?.badge || '🔥 महाबचत कॉम्बो') : '🔥 सर्वाधिक लोकप्रिय');
      const sales = card.sales_counter || (isBundleCard ? '3,800+ किसानों का भरोसा' : '1,400+ किसानों ने खरीदा');
      const price = isBundleCard ? (bundle?.offerPrice || 149) : (book.offerPrice || 99);
      const mrp = isBundleCard ? (bundle?.mrp || 1695) : (book.mrp || 299);
      const landingUrl = isBundleCard ? (bundle?.slug ? `/bundle.html?bundle=${bundle.slug}` : '/bundle.html') : (book.landingPage || `/ebooks/book-landing.html?id=${card.book_id}`);
      const safeJsId = resolvedId.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeJsTitle = String(title).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeJsCover = String(cover).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

      return `
        <div class="interspersed-book-card" style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); border-radius: 20px; padding: 22px; color: #fff; box-shadow: 0 12px 36px rgba(0,0,0,0.18); border: 1.5px solid rgba(245, 158, 11, 0.4); display: flex; flex-direction: column; justify-content: space-between; position: relative; overflow: hidden;">
          <div style="position: absolute; top: -10px; right: -10px; width: 80px; height: 80px; background: radial-gradient(circle, rgba(245,158,11,0.2) 0%, transparent 70%); pointer-events: none;"></div>
          
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
              <span style="background: #f59e0b; color: #000; font-size: 0.76rem; font-weight: 900; padding: 4px 12px; border-radius: 20px; text-transform: uppercase;">
                ${escapeHtml(tag)}
              </span>
              <span style="font-size: 0.78rem; color: #94a3b8; font-weight: 700; display: flex; align-items: center; gap: 5px;">
                <span style="width: 8px; height: 8px; background: #22c55e; border-radius: 50%; display: inline-block;"></span>
                ${escapeHtml(sales)}
              </span>
            </div>

            <div style="display: flex; gap: 16px; margin-bottom: 14px; align-items: center;">
              <div style="width: 80px; flex-shrink: 0; box-shadow: 0 8px 20px rgba(0,0,0,0.4); border-radius: 10px; overflow: hidden; background: #000;">
                <img src="${escapeHtml(cover)}" alt="${escapeHtml(title)}" style="width: 100%; height: auto; display: block;" onerror="this.src='/images/books/kharif-master-guide-2026-cover.webp'">
              </div>
              <div style="flex: 1;">
                <h3 style="font-size: 1.1rem; font-weight: 900; margin: 0 0 6px 0; color: #ffffff; line-height: 1.35;">${escapeHtml(title)}</h3>
                <p style="font-size: 0.82rem; color: #cbd5e1; margin: 0 0 8px 0; line-height: 1.45;">${escapeHtml(desc)}</p>
                <div style="display: flex; align-items: baseline; gap: 8px;">
                  <span style="font-size: 1.25rem; font-weight: 900; color: #f59e0b;">₹${price}</span>
                  <span style="font-size: 0.85rem; color: #64748b; text-decoration: line-through;">₹${mrp}</span>
                  <span style="font-size: 0.74rem; background: rgba(34, 197, 94, 0.2); color: #4ade80; padding: 2px 8px; border-radius: 6px; font-weight: 800;">70% OFF</span>
                </div>
              </div>
            </div>
          </div>

          <div style="display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap;">
            <a href="${escapeHtml(landingUrl)}" class="btn" style="flex: 1; min-width: 120px; background: linear-gradient(135deg, #f59e0b, #d97706); color: #000; font-weight: 900; font-size: 0.82rem; padding: 10px 12px; border-radius: 12px; text-decoration: none; text-align: center; box-shadow: 0 4px 14px rgba(245,158,11,0.35); display: flex; align-items: center; justify-content: center; gap: 4px;">
              <span>⚡</span> ${isBundleCard ? 'पूरा कॉम्बो लें (₹' + price + ')' : 'अभी खरीदें (₹' + price + ')'}
            </a>
            <button type="button" class="btn" data-in-cart="${inCart ? '1' : '0'}" onclick="event.stopPropagation(); window.addCmsBookToCart(this, '${safeJsId}', '${safeJsTitle}', ${price}, '${safeJsCover}');" style="background: ${inCart ? 'linear-gradient(135deg, #16a34a, #15803d)' : 'linear-gradient(135deg, #2563eb, #1d4ed8)'}; color: #fff; border: none; font-weight: 800; font-size: 0.82rem; padding: 10px 12px; border-radius: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px; box-shadow: 0 4px 12px rgba(37,99,235,0.3);">
              ${inCart ? '<span>✓</span> कार्ट में (देखें)' : '<span>🛒</span> कार्ट में जोड़ें'}
            </button>
          </div>
        </div>
      `;
    }).join('');

    let grid = container.querySelector('.interspersed-marketing-grid') || container.querySelector('div[style*="grid"]');
    if (!grid) {
      container.innerHTML = `
        <div style="text-align: center; margin-bottom: 24px;">
          <span style="background: rgba(245,158,11,0.15); color: #d97706; font-weight: 900; font-size: 0.78rem; padding: 4px 14px; border-radius: 20px; text-transform: uppercase;">
            📢 BESTSELLER GUIDES
          </span>
          <h2 style="font-size: 1.75rem; font-weight: 900; margin: 8px 0 4px 0; color: #0f172a;">
            किसानों व पशुपालकों की सर्वाधिक लोकप्रिय ई-बुक्स
          </h2>
          <p style="color: #64748b; font-size: 0.88rem; max-width: 600px; margin: 0 auto;">
            सीधे अपने मोबाइल में डाउनलोड करें और तुरंत पढ़ना शुरू करें
          </p>
        </div>
        <div class="interspersed-marketing-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px;">
          ${cardsHtml}
        </div>
      `;
    } else {
      grid.innerHTML = cardsHtml;
    }
  }

  function renderFloatingBanner(pageConfig) {
    let fbEl = document.getElementById('home-3d-floating-banner') || document.getElementById('live-3d-floating-banner');
    if (!pageConfig || !pageConfig.floating_banner || !pageConfig.floating_banner.image) {
      if (fbEl) fbEl.style.display = 'none';
      return;
    }
    const fb = pageConfig.floating_banner;
    // Don't render if explicitly disabled in Admin
    if (!fb || fb.enabled === false || !fb.image) {
      if (fbEl) fbEl.style.display = 'none';
      return;
    }


    // Ensure 3D Floating Animation Style is injected on ALL pages
    if (!document.getElementById('style-floating-3d-anim')) {
      const st = document.createElement('style');
      st.id = 'style-floating-3d-anim';
      st.textContent = `
        @keyframes ublFloat3DKeyframes {
          0%, 100% { transform: translateY(0px) rotateX(4deg) rotateY(-5deg) scale(1); }
          50% { transform: translateY(-12px) rotateX(-4deg) rotateY(5deg) scale(1.03); }
        }
        .ubl-float-3d-anim {
          animation: ublFloat3DKeyframes 3.6s ease-in-out infinite !important;
          transform-style: preserve-3d !important;
          perspective: 800px !important;
          will-change: transform;
        }
        @media (max-width: 768px) {
          #live-3d-floating-banner {
            top: 50% !important;
            transform: translateY(-50%) !important;
            left: 8px !important;
            max-width: 140px !important;
          }
        }
      `;
      document.head.appendChild(st);
    }

    if (!fbEl) {
      fbEl = document.createElement('div');
      fbEl.id = 'live-3d-floating-banner';
      fbEl.style.cssText = `
        position: fixed; top: 50%; transform: translateY(-50%); left: 16px; z-index: 9990;
        max-width: 200px; cursor: pointer; transition: transform 0.3s ease;
      `;
      document.body.appendChild(fbEl);
    }
    fbEl.style.display = 'block';
    const animClass = fb.animation === 'none' ? '' : 'ubl-float-3d-anim';
    const fbImg = resolveAssetSrc(fb, 'image', '/images/banners/agriculture-banner.jpeg');

    fbEl.innerHTML = `
      <div style="position:relative;">
        <button type="button" aria-label="Close" onclick="event.stopPropagation(); this.closest('#live-3d-floating-banner').style.display='none';" style="position:absolute; top:-7px; right:-7px; z-index:10; background:#0f172a; color:#fff; border:1.5px solid #fff; border-radius:50%; width:22px; height:22px; font-size:11px; font-weight:bold; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 6px rgba(0,0,0,0.35);">✕</button>
        <a href="${escapeHtml(fb.action_link || '#')}" style="display:block; text-decoration:none; text-align:center;">
          ${fb.badge_title ? `<div style="background:#16a34a; color:#fff; font-size:0.72rem; font-weight:800; padding:4px 8px; border-radius:10px; margin-bottom:5px; box-shadow:0 2px 8px rgba(0,0,0,0.3); line-height:1.2;">${escapeHtml(fb.badge_title)}</div>` : ''}
          <img src="${escapeHtml(fbImg)}" alt="3D Feature Banner" class="${animClass}" style="width:100%; border-radius:14px; box-shadow:0 14px 32px rgba(0,0,0,0.45); border:2.5px solid #38bdf8;" />
        </a>
      </div>
    `;
  }

  function applyWhatsAppSupport(pageConfig) {
    if (!pageConfig || !pageConfig.whatsapp_support) return;
    const { number, prompt } = pageConfig.whatsapp_support;
    if (!number && !prompt) return;

    const waNum = (number || '7974422572').replace(/\D/g, '');
    const defaultText = prompt || 'नमस्ते Aarogyam India! मुझे सहायता चाहिए।';

    window.getPersonalizedWhatsAppUrl = function(customPrompt) {
      const text = customPrompt || defaultText;
      return `https://wa.me/91${waNum}?text=${encodeURIComponent(text)}`;
    };

    document.querySelectorAll('.ai-expert-red-btn, a[href*="wa.me"]').forEach(btn => {
      if (btn.tagName === 'A') {
        btn.href = `https://wa.me/91${waNum}?text=${encodeURIComponent(defaultText)}`;
      }
    });
  }

  function syncAudioNarration(pageConfig) {
    if (!pageConfig || (!pageConfig.audio_script && !pageConfig.audio_url)) return;
    try {
      const existing = JSON.parse(localStorage.getItem('AAROGYAM_PAGE_AUDIO_SCRIPTS') || '{}');
      const key = pageConfig.slug || (pageConfig.id ? pageConfig.id.replace(/^page_/, '') : '');
      if (key) {
        existing[key] = {
          title: pageConfig.audio_title || pageConfig.name,
          script: pageConfig.audio_script || '',
          audio_url: pageConfig.audio_url || ''
        };
        const cleanKey = key.replace(/^health_/, '').replace(/^page_health_/, '');
        existing[cleanKey] = existing[key];
        if (key === 'index' || pageConfig.id === 'page_home') {
          existing['index'] = existing[key];
        }
      }
      localStorage.setItem('AAROGYAM_PAGE_AUDIO_SCRIPTS', JSON.stringify(existing));
      if (typeof window.syncCmsAudioScripts === 'function') {
        window.syncCmsAudioScripts();
      }
    } catch (e) {}
  }

  function injectComprehensiveSeoSchema(pageConfig) {
    try {
      const existing = document.getElementById('aarogyam-global-seo-ld-json');
      if (existing) existing.remove();

      const origin = 'https://aarogyamindia.online';
      const curUrl = window.location.href.split('?')[0].split('#')[0];
      const curPath = (window.location.pathname || '').toLowerCase();
      const pageTitle = pageConfig?.title || document.title || 'आरोग्यम भारत';
      const pageDesc = pageConfig?.subtitle || pageConfig?.meta_description || 'आरोग्यम भारत - 100% जैविक व वैज्ञानिक मार्गदर्शन, कृषि, पशुपालन व स्वास्थ्य समाधान।';

      const schemas = [];

      // 1. Organization Schema
      schemas.push({
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": "Aarogyam India (आरोग्यम भारत)",
        "url": origin,
        "logo": `${origin}/images/logo/logo.png`,
        "contactPoint": {
          "@type": "ContactPoint",
          "telephone": "+91-7974422572",
          "contactType": "Customer Support",
          "availableLanguage": ["Hindi", "English"]
        }
      });

      // 2. BreadcrumbList Schema
      let parentName = "सेवाएं";
      let parentUrl = `${origin}/index.html`;
      if (curPath.includes('/health/')) {
        parentName = "स्वास्थ्य केंद्र";
        parentUrl = `${origin}/categories/health.html`;
      } else if (curPath.includes('/agriculture/')) {
        parentName = "कृषि केंद्र";
        parentUrl = `${origin}/categories/agriculture.html`;
      } else if (curPath.includes('/pashu-palan') || curPath.includes('pashu')) {
        parentName = "पशुपालन केंद्र";
        parentUrl = `${origin}/pashu-palan.html`;
      } else if (curPath.includes('/ebooks/')) {
        parentName = "ई-बुक्स स्टोर";
        parentUrl = `${origin}/ebooks/book-landing.html`;
      } else if (curPath.includes('panchang')) {
        parentName = "कृषि पंचांग";
        parentUrl = `${origin}/krishi-panchang.html`;
      } else if (curPath.includes('mandi')) {
        parentName = "मंडी भाव";
        parentUrl = `${origin}/mandi.html`;
      }

      schemas.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "होम", "item": origin },
          { "@type": "ListItem", "position": 2, "name": parentName, "item": parentUrl },
          { "@type": "ListItem", "position": 3, "name": pageTitle, "item": curUrl }
        ]
      });

      // 3. FAQPage Schema (for Google Rich Snippets)
      const faqs = Array.isArray(pageConfig?.faqs) && pageConfig.faqs.length > 0 ? pageConfig.faqs : [];
      if (faqs.length > 0) {
        schemas.push({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "mainEntity": faqs.slice(0, 15).map(f => ({
            "@type": "Question",
            "name": String(f.question || f.q || '').replace(/^\d+[\.\-\s]*/, ''),
            "acceptedAnswer": {
              "@type": "Answer",
              "text": String(f.answer || f.a || '')
            }
          }))
        });
      }

      // 4. Product / AggregateRating Schema (for 5-Star Rich Snippet in Search)
      const reviews = Array.isArray(pageConfig?.reviews) && pageConfig.reviews.length > 0 ? pageConfig.reviews : [];
      const isBook = curPath.includes('/ebooks/') || curPath.includes('book');
      const ogImg = pageConfig?.og_image || pageConfig?.hero_slides?.[0]?.image || `${origin}/images/logo/logo.png`;
      const fullImg = ogImg.startsWith('http') ? ogImg : `${origin}${ogImg.startsWith('/') ? '' : '/'}${ogImg}`;

      const prodSchema = {
        "@context": "https://schema.org",
        "@type": isBook ? "Book" : "Product",
        "name": pageTitle,
        "description": pageDesc,
        "image": [fullImg],
        "aggregateRating": {
          "@type": "AggregateRating",
          "ratingValue": "4.9",
          "reviewCount": String(Math.max(15, reviews.length || 15)),
          "bestRating": "5",
          "worstRating": "1"
        }
      };

      if (isBook) {
        prodSchema.author = { "@type": "Organization", "name": "आरोग्यम भारत कृषि अनुसंधान परिषद" };
        prodSchema.bookFormat = "https://schema.org/EBook";
        prodSchema.offers = {
          "@type": "Offer",
          "price": "99.00",
          "priceCurrency": "INR",
          "availability": "https://schema.org/InStock"
        };
      }

      if (reviews.length > 0) {
        prodSchema.review = reviews.slice(0, 5).map(r => ({
          "@type": "Review",
          "author": { "@type": "Person", "name": r.name || r.author || "किसान मित्र" },
          "reviewRating": { "@type": "Rating", "ratingValue": String(r.rating || 5) },
          "reviewBody": r.comment || r.text || "उत्कृष्ट एवं प्रामाणिक मार्गदर्शन।"
        }));
      }

      schemas.push(prodSchema);

      const s = document.createElement('script');
      s.id = 'aarogyam-global-seo-ld-json';
      s.type = 'application/ld+json';
      s.textContent = JSON.stringify(schemas);
      document.head.appendChild(s);
    } catch (e) {
      console.warn('[SEO] Schema injection note:', e.message);
    }
  }

  function applyActivePageCms(pageConfig) {
    if (!pageConfig) return;
    window.AAROGYAM_ACTIVE_PAGE_CMS = pageConfig;
    
    applyPageThemeAndMeta(pageConfig);
    renderDynamicTicker(pageConfig);
    renderDynamicHeroSlides(pageConfig);
    applySectionReorderingAndVisibility(pageConfig);
    renderDynamicKpiBadges(pageConfig);
    renderDynamicPageKpiSections(pageConfig);
    renderDynamicHealthDomainMatrix(pageConfig);
    renderDynamicProducts(pageConfig);
    renderDynamicMarketingCards(pageConfig);
    renderDynamicClinicalBreakdown(pageConfig);
    renderDynamicDietExercise(pageConfig);
    renderDynamicStepLadder(pageConfig);
    renderDynamicNetsurfPlan(pageConfig);
    renderDynamicReviews(pageConfig);
    renderDynamicFaqs(pageConfig);
    renderDynamicVideos(pageConfig);
    renderFloatingBanner(pageConfig);
    applyWhatsAppSupport(pageConfig);
    syncAudioNarration(pageConfig);
    injectComprehensiveSeoSchema(pageConfig);

    const curPath = (window.location.pathname || '').toLowerCase();
    const isHome = curPath === '/' || curPath === '' || curPath.endsWith('/index.html') || curPath.endsWith('index.html');
    if (isHome && typeof window.startHomeRevampEngine === 'function') {
      window.startHomeRevampEngine();
    }
  }

  async function initLiveCmsBridge() {
    try {
      // Ensure page is scrollable (prevent any modal/drawer scroll freeze)
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';

      // 1. Instant 0ms cached hydration for the FULL page (Eliminates 10-15s lag completely!)
      try {
        const cachedStr = localStorage.getItem('AAROGYAM_SITE_PAGES_CONFIG');
        if (cachedStr) {
          const cachedPages = JSON.parse(cachedStr);
          const cachedMatch = getPageMatch(cachedPages);
          if (cachedMatch) {
            applyActivePageCms(cachedMatch);
          }
        }
      } catch(cErr) {}

      // 2. Background fresh sync from server (Updates seamlessly without lag)
      const allPages = await loadConfigData();
      await loadMasterCatalogForSync();
      const pageConfig = getPageMatch(allPages);
      if (pageConfig) {
        applyActivePageCms(pageConfig);
      }

      // Ensure review button exists even on static pages
      ensureUniversalReviewCtaOnPage();

      // ⚡ Asynchronous Zero-Lag 360° Telemetry Bridge
      if (!window.AarogyamTelemetry && !document.querySelector('script[src*="aarogyam-telemetry"]')) {
        const telScript = document.createElement('script');
        telScript.src = '/js/aarogyam-telemetry.js?v=20261002_v1';
        telScript.async = true;
        document.head.appendChild(telScript);
      }
    } catch (e) {
      console.warn('[LivePageCMS] Hydration skipped, using static fallback:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLiveCmsBridge);
  } else {
    initLiveCmsBridge();
  }

  window.initLiveCmsBridge = initLiveCmsBridge;
})();
