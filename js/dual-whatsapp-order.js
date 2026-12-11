/**
 * Aarogyam India - Physical Product Catalog & Persistent WhatsApp Cart Engine
 * Features:
 * - Hidden by default until items are added
 * - Persists in localStorage ('aarogyam_whatsapp_cart')
 * - Expandable drawer with item thumbnail, name, MRP, quantity controls, and cross '✕' removal
 * - Dual WhatsApp Dispatch: Aarogyam Helpline (7974422572) & Upline Sponsor
 */

(function () {
  'use strict';

  const CART_STORAGE_KEY = 'aarogyam_whatsapp_cart';

  // Read referrer from URL or localStorage
  const urlParams = new URLSearchParams(window.location.search);
  const refFromUrl = urlParams.get('ref') || urlParams.get('sponsor') || urlParams.get('upline') || urlParams.get('share_id') || urlParams.get('r') || urlParams.get('aff');
  if (refFromUrl) {
    const cleanRef = refFromUrl.replace(/\D/g, '');
    if (cleanRef.length >= 10) {
      localStorage.setItem('aarogyam_upline_phone', cleanRef.slice(-10));
      localStorage.setItem('aim_ns_sponsor_phone', '91' + cleanRef.slice(-10));
    } else {
      localStorage.setItem('aim_last_sponsor_id', refFromUrl.trim().toUpperCase());
      localStorage.setItem('AOI_REFERRER_ID', refFromUrl.trim().toUpperCase());
    }
  }

  let currentAdvisorData = {
    name: 'आरोग्यम सलाहकार',
    phone: '917974422572',
    display: '7974422572',
    isPersonalized: false
  };

  async function resolveCurrentAdvisor() {
    try {
      // 1. Direct from URL
      if (refFromUrl) {
        const cleanRef = refFromUrl.replace(/\D/g, '');
        if (cleanRef.length >= 10 && cleanRef !== '7974422572') {
          currentAdvisorData = {
            name: 'अधिकृत विक्रेता',
            phone: '91' + cleanRef.slice(-10),
            display: cleanRef.slice(-10),
            isPersonalized: true
          };
          updateDrawerAdvisorLabel();
          return currentAdvisorData;
        }

        if (refFromUrl.trim().toUpperCase() !== 'AI000004' && cleanRef.length < 10) {
          const uplineId = refFromUrl.trim().toUpperCase();
          const activeDb = window.supabaseClient || window.db || (window.supabase && typeof window.supabase.createClient === 'function' ? window.supabase.createClient('https://qjhjrzsnrtahmhswxyvb.supabase.co', 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU') : null);
          if (activeDb) {
            const { data: prof } = await activeDb.from('profiles').select('full_name, mobile').ilike('share_id', uplineId).order('is_active', { ascending: false }).order('created_at', { ascending: true }).limit(1).maybeSingle();
            if (prof && prof.mobile) {
              const mob = String(prof.mobile).replace(/\D/g, '').slice(-10);
              if (mob.length === 10) {
                currentAdvisorData = {
                  name: prof.full_name || 'अधिकृत विक्रेता',
                  phone: '91' + mob,
                  display: mob,
                  isPersonalized: true
                };
                updateDrawerAdvisorLabel();
                return currentAdvisorData;
              }
            }
          }
        }
      }

      // 2. NO URL Referral -> Dynamic Check for Active Logged-in User
      let currentUser = null;
      if (window.V1_SESSION && typeof window.V1_SESSION.getCurrentUser === 'function') {
        currentUser = window.V1_SESSION.getCurrentUser();
      }
      if (!currentUser) {
        try { currentUser = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || '{}'); } catch(e) {}
      }

      const currentMobile = currentUser && currentUser.mobile ? String(currentUser.mobile).replace(/\D/g, '').slice(-10) : '';

      if (currentMobile && currentMobile.length === 10) {
        const userCacheKey = 'aim_upline_for_user_' + currentMobile;
        const cached = localStorage.getItem(userCacheKey);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed && parsed.phone) {
              currentAdvisorData = {
                name: parsed.name || 'अधिकृत विक्रेता',
                phone: parsed.phone,
                display: parsed.phone.slice(-10),
                isPersonalized: parsed.isPersonalized !== false
              };
              updateDrawerAdvisorLabel();
              return currentAdvisorData;
            }
          } catch(e) {}
        }

        const db = window.supabaseClient || window.db || null;
        let sponsorProf = null;

        if (db) {
          const { data: myProf } = await db.from('profiles')
            .select('id, full_name, mobile, referral_code, referral_mobile, referred_by')
            .eq('mobile', currentMobile)
            .limit(1)
            .maybeSingle();

          if (myProf) {
            if (myProf.referred_by) {
              const { data: upProf } = await db.from('profiles').select('id, full_name, mobile').eq('id', myProf.referred_by).limit(1).maybeSingle();
              if (upProf && upProf.mobile) sponsorProf = upProf;
            }
            if (!sponsorProf && myProf.referral_code && myProf.referral_code.toUpperCase() !== 'AI000004') {
              const { data: upProf } = await db.from('profiles').select('id, full_name, mobile').ilike('share_id', myProf.referral_code).order('is_active', { ascending: false }).order('created_at', { ascending: true }).limit(1).maybeSingle();
              if (upProf && upProf.mobile) sponsorProf = upProf;
            }
            if (!sponsorProf && myProf.referral_mobile) {
              const cleanRefMob = String(myProf.referral_mobile).replace(/\D/g, '').slice(-10);
              if (cleanRefMob.length === 10 && cleanRefMob !== '7974422572') {
                const { data: upProf } = await db.from('profiles').select('id, full_name, mobile').eq('mobile', cleanRefMob).limit(1).maybeSingle();
                if (upProf && upProf.mobile) sponsorProf = upProf;
                else sponsorProf = { full_name: 'अधिकृत विक्रेता', mobile: cleanRefMob };
              }
            }
          }
        } else {
          // Direct REST fetch fallback
          const sbKey = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
          const myRes = await fetch(`https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/profiles?mobile=eq.${encodeURIComponent(currentMobile)}&select=id,referral_code,referral_mobile,referred_by&limit=1`, {
            headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
          });
          if (myRes.ok) {
            const myRows = await myRes.json();
            const myProf = myRows && myRows[0];
            if (myProf) {
              if (myProf.referred_by) {
                const upRes = await fetch(`https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/profiles?id=eq.${encodeURIComponent(myProf.referred_by)}&select=full_name,mobile&limit=1`, {
                  headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
                });
                if (upRes.ok) {
                  const upRows = await upRes.json();
                  if (upRows && upRows[0] && upRows[0].mobile) sponsorProf = upRows[0];
                }
              }
              if (!sponsorProf && myProf.referral_code && myProf.referral_code.toUpperCase() !== 'AI000004') {
                const upRes = await fetch(`https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/profiles?share_id=ilike.${encodeURIComponent(myProf.referral_code)}&select=full_name,mobile&order=is_active.desc,created_at.asc&limit=1`, {
                  headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
                });
                if (upRes.ok) {
                  const upRows = await upRes.json();
                  if (upRows && upRows[0] && upRows[0].mobile) sponsorProf = upRows[0];
                }
              }
            }
          }
        }

        if (sponsorProf && sponsorProf.mobile) {
          const mob = String(sponsorProf.mobile).replace(/\D/g, '').slice(-10);
          if (mob.length === 10 && mob !== '7974422572') {
            currentAdvisorData = {
              name: sponsorProf.full_name || 'अधिकृत विक्रेता',
              phone: '91' + mob,
              display: mob,
              isPersonalized: true
            };
            try {
              localStorage.setItem(userCacheKey, JSON.stringify({
                name: currentAdvisorData.name,
                phone: currentAdvisorData.phone,
                isPersonalized: true
              }));
            } catch(e) {}
            updateDrawerAdvisorLabel();
            return currentAdvisorData;
          }
        }

        // Direct user with no upline in DB
        currentAdvisorData = {
          name: 'आरोग्यम मुख्य सलाहकार',
          phone: '917974422572',
          display: '7974422572',
          isPersonalized: false
        };
        try {
          localStorage.setItem(userCacheKey, JSON.stringify({
            name: currentAdvisorData.name,
            phone: currentAdvisorData.phone,
            isPersonalized: false
          }));
        } catch(e) {}
        updateDrawerAdvisorLabel();
        return currentAdvisorData;
      }

      // 3. Guest User -> Default Official Advisor
      currentAdvisorData = {
        name: 'आरोग्यम मुख्य सलाहकार',
        phone: '917974422572',
        display: '7974422572',
        isPersonalized: false
      };
    } catch(e) {
      console.warn('[WhatsAppOrder] Advisor resolution notice:', e);
    }

    updateDrawerAdvisorLabel();
    return currentAdvisorData;
  }

  function updateDrawerAdvisorLabel() {
    const el = document.getElementById('wa-drawer-advisor-sub');
    if (el) {
      el.textContent = `${currentAdvisorData.name} (${currentAdvisorData.display})`;
    }
  }

  // Cart state stored as Array of items: [{ id, name, mrp, img, dose, qty }]
  let cartItems = [];
  let isDrawerExpanded = false;
  let isDrawerMinimized = false;
  let autoHideTimer = null;

  function resetAutoHideTimer() {
    if (autoHideTimer) {
      clearTimeout(autoHideTimer);
      autoHideTimer = null;
    }
    if (!isDrawerMinimized && cartItems.length > 0) {
      autoHideTimer = setTimeout(() => {
        isDrawerMinimized = true;
        isDrawerExpanded = false;
        updateOrderDrawer();
      }, 12000); // 12 seconds auto-hide
    }
  }

  function cancelAutoHideTimer() {
    if (autoHideTimer) {
      clearTimeout(autoHideTimer);
      autoHideTimer = null;
    }
  }

  function loadCart() {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        cartItems = JSON.parse(saved);
        if (!Array.isArray(cartItems)) cartItems = [];
      }
    } catch (e) {
      cartItems = [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch (e) {}
  }

  function getUserName() {
    return localStorage.getItem('aarogyam_user_name') || 
           localStorage.getItem('user_name') || 
           localStorage.getItem('farmer_name') || 
           'किसान साथी';
  }

  function getUserPhone() {
    return localStorage.getItem('aarogyam_user_phone') || '';
  }

  function getPageTopic() {
    const heading = document.querySelector('h1')?.innerText || document.title || 'आरोग्यम उत्पाद';
    return heading.replace(/\s+/g, ' ').trim();
  }

  // Update Drawer UI
  function updateOrderDrawer() {
    let drawer = document.getElementById('sticky-whatsapp-order-drawer');
    const totalCount = cartItems.reduce((sum, item) => sum + (item.qty || 1), 0);

    if (totalCount === 0) {
      cancelAutoHideTimer();
      document.body.classList.remove('aim-wa-cart-open');
      if (drawer) {
        drawer.style.transform = 'translateY(150%) scale(0.9)';
        drawer.style.display = 'none';
      }
      syncPageButtonStates();
      return;
    }

    if (!drawer) {
      drawer = document.createElement('div');
      drawer.id = 'sticky-whatsapp-order-drawer';
      drawer.className = 'sticky-order-drawer-wrap';
      document.body.appendChild(drawer);
    }

    drawer.style.display = 'block';
    if (document.getElementById('nsMobileBar') || document.querySelector('.ns-mobile-bar')) {
      document.body.classList.add('aim-has-ns-mobile-bar');
    }

    let totalMrp = 0;
    cartItems.forEach(item => {
      totalMrp += (Number(item.mrp) || 0) * (item.qty || 1);
    });

    resolveCurrentAdvisor();

    // Reset 12-second auto-hide timer whenever cart changes or updates
    resetAutoHideTimer();

    // A) If Minimized: Show Discreet Left-Floating Pill
    if (isDrawerMinimized) {
      document.body.classList.remove('aim-wa-cart-open');
      drawer.className = 'sticky-order-drawer-wrap minimized-bubble';
      drawer.onmouseenter = null;
      drawer.onmouseleave = null;
      drawer.innerHTML = `
        <div onclick="window.minimizeWhatsAppCart(false)" style="display:flex; align-items:center; gap:8px; cursor:pointer; background:linear-gradient(135deg, #059669 0%, #047857 100%); padding:8px 16px; border-radius:30px; box-shadow:0 8px 24px rgba(5,150,105,0.4); border:2px solid #ffffff; color:#ffffff; font-weight:800; font-size:0.84rem; user-select:none; animation: waCartPulse 2s infinite ease-in-out;">
          <span style="font-size:1.15rem;">🛒</span>
          <span>ऑर्डर (${totalCount})</span>
          <span style="font-size:0.78rem; background:rgba(0,0,0,0.3); padding:2px 8px; border-radius:12px; color:#fde047;">₹${totalMrp.toLocaleString('en-IN')}</span>
        </div>
      `;
      drawer.style.transform = 'translateY(0) scale(1)';
      syncPageButtonStates();
      return;
    }

    // B) Full Compact Floating Card on Left Side
    document.body.classList.add('aim-wa-cart-open');
    drawer.className = 'sticky-order-drawer-wrap left-floating-card';
    
    // Pause auto-hide timer when user hovers or interacts with the card
    drawer.onmouseenter = cancelAutoHideTimer;
    drawer.onmouseleave = resetAutoHideTimer;

    drawer.innerHTML = `
      <div class="compact-order-card-content">
        <!-- Card Top Bar: Icon, Title, MRP & Close '✕' Button -->
        <div style="display:flex; justify-content:space-between; align-items:center; width:100%; gap:8px; padding-bottom:8px; border-bottom:1px solid #1e293b;">
          <div style="display:flex; align-items:center; gap:8px; cursor:pointer;" onclick="window.toggleWhatsAppCartExpand()">
            <span style="background:#22c55e; color:#000; font-size:0.76rem; font-weight:900; padding:2px 7px; border-radius:10px;">${totalCount}</span>
            <strong style="color:#ffffff; font-size:0.86rem; display:flex; align-items:center; gap:4px;">
              <span>🛒</span> <span>उत्पाद (${isDrawerExpanded ? '▲ बंद' : '▼ देखें'})</span>
            </strong>
            <span style="color:#fde047; font-weight:800; font-size:0.86rem; margin-left:4px;">₹${totalMrp.toLocaleString('en-IN')}</span>
          </div>

          <div style="display:flex; align-items:center; gap:6px;">
            <!-- Manual Cross / Minimize Button -->
            <button type="button" onclick="window.minimizeWhatsAppCart(true)" style="background:rgba(255,255,255,0.12); border:1px solid rgba(255,255,255,0.2); color:#cbd5e1; width:26px; height:26px; border-radius:50%; cursor:pointer; font-size:0.85rem; display:flex; align-items:center; justify-content:center; transition:all 0.2s ease;" title="कार्ड हटाएं / मिनीमाइज करें">
              ✕
            </button>
          </div>
        </div>

        <!-- Expandable Itemized +/- Tray (Opens only on click) -->
        <div id="wa-cart-items-tray" style="display:${isDrawerExpanded ? 'block' : 'none'}; width:100%; max-height:200px; overflow-y:auto; margin:8px 0; padding-right:4px;">
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${cartItems.map((item) => `
              <div style="display:flex; align-items:center; justify-content:space-between; background:#070d19; padding:6px 10px; border-radius:8px; border:1px solid #1e293b; gap:8px;">
                <div style="display:flex; align-items:center; gap:8px; flex:1; overflow:hidden;">
                  ${item.img ? `<img src="${item.img}" alt="${item.name}" style="width:30px; height:30px; object-fit:contain; border-radius:4px; border:1px solid #334155; background:#fff;" onerror="this.style.display='none'">` : '<span style="font-size:1.1rem;">📦</span>'}
                  <div style="overflow:hidden;">
                    <div style="font-size:0.78rem; font-weight:800; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${item.name}">
                      ${item.name}
                    </div>
                    <div style="font-size:0.72rem; color:#94a3b8;">
                      ₹${item.mrp} × ${item.qty || 1} = <strong style="color:#86efac;">₹${((Number(item.mrp) || 0) * (item.qty || 1)).toLocaleString('en-IN')}</strong>
                    </div>
                  </div>
                </div>

                <!-- Quantity Controls & Cross Removal -->
                <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                  <button type="button" onclick="window.changeWhatsAppCartQty('${item.id}', -1)" style="background:#1e293b; border:1px solid #334155; color:#fff; width:22px; height:22px; border-radius:4px; font-weight:900; font-size:0.75rem; cursor:pointer;">-</button>
                  <span style="font-size:0.78rem; font-weight:800; color:#fde047; min-width:16px; text-align:center;">${item.qty || 1}</span>
                  <button type="button" onclick="window.changeWhatsAppCartQty('${item.id}', 1)" style="background:#1e293b; border:1px solid #334155; color:#fff; width:22px; height:22px; border-radius:4px; font-weight:900; font-size:0.75rem; cursor:pointer;">+</button>
                  <button type="button" onclick="window.removeWhatsAppCartItem('${item.id}')" style="background:rgba(239,68,68,0.25); border:1px solid #ef444450; color:#f87171; width:22px; height:22px; border-radius:4px; font-size:0.72rem; font-weight:900; cursor:pointer; margin-left:3px;" title="हटाएं">✕</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Card Bottom Action: Dual WhatsApp Order Buttons (Upline Advisor + Official Helpline) -->
        <div style="margin-top:8px; width:100%; display:flex; flex-direction:column; gap:6px;">
          <button type="button" onclick="window.sendWhatsAppOrder('advisor')" style="width:100%; background:linear-gradient(135deg, #10b981 0%, #059669 100%); color:#ffffff; border:none; padding:9px 14px; border-radius:10px; font-weight:900; font-size:0.82rem; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 4px 14px rgba(16,185,129,0.35); transition:all 0.2s ease;">
            <i class="fa-solid fa-user-check" style="font-size:0.95rem;"></i>
            <span>${currentAdvisorData.isPersonalized && currentAdvisorData.display !== '7974422572' ? `सलाहकार को भेजें (${currentAdvisorData.display})` : 'हेल्पलाइन को ऑर्डर भेजें (7974422572)'}</span>
          </button>
          ${currentAdvisorData.isPersonalized && currentAdvisorData.display !== '7974422572' ? `
            <button type="button" onclick="window.sendWhatsAppOrder('helpline')" style="width:100%; background:#1e293b; color:#fde047; border:1px solid #334155; padding:7px 12px; border-radius:10px; font-weight:800; font-size:0.78rem; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; transition:all 0.2s ease;">
              <i class="fa-brands fa-whatsapp" style="font-size:0.9rem;"></i>
              <span>आधिकारिक हेल्पलाइन पर भी भेजें (7974422572)</span>
            </button>
          ` : ''}
        </div>
      </div>
    `;

    drawer.style.transform = 'translateY(0) scale(1)';
    syncPageButtonStates();
  }

  window.getDualWhatsAppAdvisor = function () {
    return { ...currentAdvisorData };
  };

  window.openSingleProductWhatsAppOrder = function (productName, price, extraNote) {
    const advisor = window.getDualWhatsAppAdvisor();
    const targetPhone = advisor.phone || '917974422572';
    const userName = getUserName();
    const topic = getPageTopic();
    const priceNum = Number(price) || 0;
    const msg = `नमस्ते ${advisor.name} जी,\nमुझे *${productName}*${priceNum > 0 ? ' (₹' + priceNum.toLocaleString('en-IN') + ')' : ''}${extraNote ? ' (' + extraNote + ')' : ''} ऑर्डर करना है / जानकारी चाहिए।\n📋 *पेज:* ${topic}\n👤 *ग्राहक:* ${userName}\nकृपया विशेष ऑफर, प्रयोग विधि व COD डिलीवरी की जानकारी दें।`;
    const waUrl = `https://api.whatsapp.com/send?phone=${targetPhone}&text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
  };

  window.openWhatsAppCartDrawer = function () {
    loadCart();
    isDrawerMinimized = false;
    isDrawerExpanded = true;
    updateOrderDrawer();
    if (cartItems.length === 0 && typeof window.showToast === 'function') {
      window.showToast('🛒 कार्ट अभी खाली है — किसी उत्पाद पर "कार्ट" दबाएं!', 'info');
    }
  };

  window.minimizeWhatsAppCart = function(minimize = true) {
    isDrawerMinimized = minimize;
    updateOrderDrawer();
  };
  window.toggleWhatsAppCartExpand = function () {
    isDrawerExpanded = !isDrawerExpanded;
    updateOrderDrawer();
  };

  window.changeWhatsAppCartQty = function (productId, delta) {
    const item = cartItems.find(x => x.id === productId);
    if (!item) return;
    item.qty = (item.qty || 1) + delta;
    if (item.qty <= 0) {
      cartItems = cartItems.filter(x => x.id !== productId);
    }
    saveCart();
    updateOrderDrawer();
  };

  window.removeWhatsAppCartItem = function (productId) {
    cartItems = cartItems.filter(x => x.id !== productId);
    saveCart();
    updateOrderDrawer();
  };

  // Sync button styles & cart badges on page (added vs not added)
  function syncPageButtonStates() {
    const totalQty = cartItems.reduce((sum, item) => sum + (item.qty || 1), 0);
    const npBadge = document.getElementById('npCartCountBadge');
    if (npBadge) npBadge.textContent = String(totalQty);
    document.querySelectorAll('.cart-count').forEach(el => {
      el.textContent = String(totalQty);
    });

    document.querySelectorAll('.product-order-toggle-btn, .btn-add-to-cart').forEach(btn => {
      const onclickAttr = btn.getAttribute('onclick') || '';
      const match = onclickAttr.match(/toggleProductSelection\([^,]+,\s*['"]([^'"]+)['"]/);
      if (match && match[1]) {
        const pId = match[1];
        const isPresent = cartItems.some(x => x.id === pId);
        if (isPresent) {
          btn.classList.add('selected');
          if (btn.classList.contains('product-order-toggle-btn')) {
            btn.innerHTML = btn.dataset.compactLabel ? '<i class="fa-solid fa-check"></i> <span>कार्ट में</span>' : '<i class="fa-solid fa-check"></i> चुना गया (कार्ट से हटाएं)';
          } else {
            btn.style.background = '#dcfce7';
            btn.style.borderColor = '#22c55e';
            btn.style.color = '#15803d';
          }
        } else {
          btn.classList.remove('selected');
          if (btn.classList.contains('product-order-toggle-btn')) {
            btn.innerHTML = btn.dataset.compactLabel ? '<i class="fa-solid fa-cart-plus"></i> <span>कार्ट</span>' : '<i class="fa-solid fa-cart-plus"></i> ऑर्डर सूची में जोड़ें';
          } else {
            btn.style.background = '#f8fafc';
            btn.style.borderColor = '#cbd5e1';
            btn.style.color = '#1e293b';
          }
        }
      }
    });
  }

  // Toggle selection for a product card
  window.toggleProductSelection = function (btn, productId, name, mrp, img, dose) {
    const existingIndex = cartItems.findIndex(x => x.id === productId);
    if (existingIndex >= 0) {
      cartItems.splice(existingIndex, 1);
    } else {
      cartItems.push({
        id: productId,
        name: name || productId,
        mrp: mrp || 0,
        img: img || '',
        dose: dose || '',
        qty: 1
      });
      isDrawerExpanded = true; // Open full item tray on selection so user clearly sees what was added
      isDrawerMinimized = false;
    }
    saveCart();
    updateOrderDrawer();
  };

  window.syncPageButtonStates = syncPageButtonStates;

  // Construct structured WhatsApp message and dispatch (Dual WhatsApp: Advisor OR Official Helpline)
  window.sendWhatsAppOrder = function (recipientMode) {
    if (cartItems.length === 0) {
      alert('कृपया पहले कम से कम एक उत्पाद चुनें!');
      return;
    }

    const targetPhone = recipientMode === 'helpline'
      ? '917974422572'
      : (currentAdvisorData.phone || '917974422572');

    const userName = getUserName();
    const userPhone = getUserPhone();
    const topic = getPageTopic();

    let productLines = '';
    let totalMrp = 0;
    let totalQty = 0;

    cartItems.forEach((item, idx) => {
      const q = item.qty || 1;
      const subtotal = (Number(item.mrp) || 0) * q;
      totalMrp += subtotal;
      totalQty += q;
      productLines += `${idx + 1}. *${item.name}* (मात्रा: ${q}) - ₹${subtotal.toLocaleString('en-IN')}\n`;
    });

    const message = `🌿 *आरोग्यम इंडिया - नया उत्पाद ऑर्डर व परामर्श* 🌿\n\n` +
      `👤 *ग्राहक का नाम:* ${userName}${userPhone ? ' (' + userPhone + ')' : ''}\n` +
      `📋 *पेज / संदर्भ:* ${topic}\n` +
      `🤝 *आरोग्यम सलाहकार:* ${currentAdvisorData.name} (${currentAdvisorData.display})\n\n` +
      `📦 *ऑर्डर सूची (${totalQty} नग):*\n${productLines}\n` +
      `💰 *कुल अनुमानित MRP:* ₹${totalMrp.toLocaleString('en-IN')}\n\n` +
      `ℹ️ *नोट:* कृपया मुझे इन उत्पादों के लिए विशेष डिस्काउंट, प्रयोग विधि और कैश ऑन डिलीवरी (COD) की जानकारी भेजें। धन्यवाद!`;

    const encodedMsg = encodeURIComponent(message);
    const waUrl = `https://api.whatsapp.com/send?phone=${targetPhone}&text=${encodedMsg}`;
    window.open(waUrl, '_blank');
  };

  // Inject Drawer CSS styles dynamically
  function injectStyles() {
    if (document.getElementById('dual-whatsapp-order-styles')) return;

    const style = document.createElement('style');
    style.id = 'dual-whatsapp-order-styles';
    style.textContent = `
      @keyframes waCartPulse {
        0%, 100% { transform: scale(1); box-shadow: 0 4px 16px rgba(5,150,105,0.4); }
        50% { transform: scale(1.04); box-shadow: 0 8px 24px rgba(5,150,105,0.6); }
      }

      /* 1. Left-Side Compact Floating Card */
      .sticky-order-drawer-wrap.left-floating-card {
        position: fixed !important;
        bottom: calc(75px + env(safe-area-inset-bottom, 0px)) !important;
        left: 20px !important;
        right: auto !important;
        background: #0f172a !important;
        color: #ffffff !important;
        border: 1.5px solid #10b981 !important;
        border-radius: 16px !important;
        box-shadow: 0 12px 32px rgba(0,0,0,0.55), 0 4px 12px rgba(16,185,129,0.2) !important;
        z-index: 99995 !important;
        padding: 12px 14px !important;
        width: 320px !important;
        max-width: calc(100vw - 40px) !important;
        transform: translateY(0) scale(1) !important;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1) !important;
        box-sizing: border-box !important;
      }

      /* 2. Minimized Discreet Floating Pill on Left Side */
      .sticky-order-drawer-wrap.minimized-bubble {
        position: fixed !important;
        bottom: calc(75px + env(safe-area-inset-bottom, 0px)) !important;
        left: 20px !important;
        right: auto !important;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
        z-index: 99995 !important;
        width: auto !important;
        transform: translateY(0) scale(1) !important;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1) !important;
      }

      @media (max-width: 768px) {
        body.aim-has-ns-mobile-bar .sticky-order-drawer-wrap.left-floating-card {
          bottom: calc(112px + env(safe-area-inset-bottom, 0px)) !important;
          left: 10px !important;
          width: min(312px, calc(100vw - 68px)) !important;
        }
        body.aim-has-ns-mobile-bar .sticky-order-drawer-wrap.minimized-bubble {
          bottom: calc(144px + env(safe-area-inset-bottom, 0px)) !important;
          left: 10px !important;
        }
      }

      .compact-order-card-content {
        display: flex;
        flex-direction: column;
        width: 100%;
        box-sizing: border-box;
      }

      .product-order-toggle-btn[data-compact-label="1"].selected {
        background: linear-gradient(135deg, #059669, #047857) !important;
        color: #ffffff !important;
        box-shadow: 0 3px 10px rgba(5,150,105,0.3) !important;
      }

      /* Multi-Image Product Animated Slider */
      .aim-prod-slider {
        position: relative !important;
        width: 100% !important;
        height: 100% !important;
        min-height: 175px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        overflow: hidden !important;
      }
      .aim-prod-slider--modal {
        min-height: 235px !important;
      }
      #sec-products .aim-prod-slider img.aim-slide-img,
      #products-cattle .aim-prod-slider img.aim-slide-img,
      .cms-product-img-wrap .aim-prod-slider img.aim-slide-img,
      .np-img-box .aim-prod-slider img.aim-slide-img,
      .ns-product-img-wrap .aim-prod-slider img.aim-slide-img,
      .aim-prod-slider img.aim-slide-img {
        position: absolute !important;
        inset: 0 !important;
        top: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        left: 0 !important;
        width: 100% !important;
        height: 100% !important;
        max-width: 100% !important;
        max-height: 100% !important;
        object-fit: contain !important;
        margin: auto !important;
        opacity: 0 !important;
        visibility: hidden !important;
        z-index: 1 !important;
        transform: scale(0.95) !important;
        transition: opacity 0.45s ease, transform 0.45s ease, visibility 0.45s ease !important;
        pointer-events: none !important;
      }
      #sec-products .aim-prod-slider img.aim-slide-img.active,
      #products-cattle .aim-prod-slider img.aim-slide-img.active,
      .cms-product-img-wrap .aim-prod-slider img.aim-slide-img.active,
      .np-img-box .aim-prod-slider img.aim-slide-img.active,
      .ns-product-img-wrap .aim-prod-slider img.aim-slide-img.active,
      .aim-prod-slider img.aim-slide-img.active {
        opacity: 1 !important;
        visibility: visible !important;
        z-index: 2 !important;
        transform: scale(1) !important;
        pointer-events: auto !important;
      }
      .aim-slider-dots {
        position: absolute;
        bottom: 4px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        gap: 5px;
        padding: 3px 7px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.55);
        backdrop-filter: blur(4px);
        z-index: 4;
      }
      .aim-slider-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        border: none;
        padding: 0;
        background: rgba(255, 255, 255, 0.5);
        cursor: pointer;
        transition: width 0.25s ease, background 0.25s ease;
      }
      .aim-slider-dot.active {
        width: 16px;
        background: #f59e0b;
      }

      /* Product & Catalog Hindi T&C Modal */
      .aim-tnc-overlay {
        position: fixed;
        inset: 0;
        background: rgba(7, 13, 25, 0.82);
        backdrop-filter: blur(5px);
        z-index: 100050;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        box-sizing: border-box;
      }
      .aim-tnc-box {
        background: #ffffff;
        color: #0f172a;
        border-radius: 18px;
        max-width: 560px;
        width: 100%;
        max-height: 88vh;
        overflow-y: auto;
        padding: 20px;
        box-sizing: border-box;
        border: 1.5px solid #cbd5e1;
        box-shadow: 0 20px 50px rgba(0,0,0,0.35);
        position: relative;
      }

      @media (max-width: 640px) {
        .sticky-order-drawer-wrap.left-floating-card {
          left: 12px !important;
          right: auto !important;
          bottom: calc(65px + env(safe-area-inset-bottom, 0px)) !important;
          width: 300px !important;
          max-width: calc(100vw - 24px) !important;
          padding: 10px 12px !important;
        }
        .sticky-order-drawer-wrap.minimized-bubble {
          left: 12px !important;
          right: auto !important;
          bottom: calc(65px + env(safe-area-inset-bottom, 0px)) !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function escapeAttr(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Compare remote catalog JSON vs localStorage timestamp so fresh Admin edits/gallery uploads are never overwritten by stale disk/CDN JSON
  window.resolveLatestMasterCatalogData = function (remoteData) {
    if (!remoteData || !Array.isArray(remoteData.products)) return remoteData;
    try {
      const localRaw = localStorage.getItem('aim_netsurf_products_master');
      if (localRaw) {
        const localData = JSON.parse(localRaw);
        if (localData && Array.isArray(localData.products) && localData.products.length > 0) {
          const remoteTs = Date.parse(remoteData.updated_at || '') || 0;
          const localTs = Date.parse(localData.updated_at || '') || 0;
          if (localTs > remoteTs) {
            return localData;
          }
        }
      }
      localStorage.setItem('aim_netsurf_products_master', JSON.stringify(remoteData));
    } catch (e) {}
    return remoteData;
  };

  function resolveSlideDisplayUrl(rawUrl) {
    const clean = String(rawUrl || '').trim();
    if (!clean) return '';
    try {
      const off = JSON.parse(localStorage.getItem('AI_OFFLINE_UPLOADS') || '{}');
      const noSlash = clean.replace(/^\//, '');
      if (off[clean]) return off[clean];
      if (off['/' + noSlash]) return off['/' + noSlash];
      if (off[noSlash]) return off[noSlash];
    } catch (e) {}
    return clean;
  }

  // Multi-Image Product Slider Helpers (Shows animated slider ONLY if 2+ images exist)
  window.getProductImageList = function (prod, fallbackImg) {
    const out = [];
    const pushClean = (val) => {
      const s = String(val || '').trim();
      if (!s || out.includes(s)) return;
      out.push(s);
    };
    if (prod) {
      pushClean(prod.image);
      if (Array.isArray(prod.gallery_images)) {
        prod.gallery_images.forEach(pushClean);
      }
      if (Array.isArray(prod.images)) {
        prod.images.forEach(pushClean);
      }
    }
    if (out.length === 0 && fallbackImg) pushClean(fallbackImg);
    if (out.length === 0) pushClean('/images/logo/logo.png');
    return out;
  };

  window.renderProductGallerySlides = function (images, altText, fallbackLogo, isModal) {
    const list = (Array.isArray(images) ? images : [images]).map(u => String(u || '').trim()).filter(Boolean);
    const fb = fallbackLogo || '/images/logo/logo.png';
    const safeAlt = escapeAttr(altText || 'Aarogyam Product');
    const isLocalHost = typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');
    const buildOnError = (origPath) => {
      const cleanPath = origPath.startsWith('/') ? origPath : '/' + origPath;
      if (isLocalHost && origPath.startsWith('/')) {
        return `if(!this.dataset.triedRemote){this.dataset.triedRemote='1';this.src='https://aarogyamindia.online${escapeAttr(cleanPath)}';}else{this.src='${escapeAttr(fb)}';}`;
      }
      return `this.src='${escapeAttr(fb)}';`;
    };
    if (list.length <= 1) {
      const orig = list[0] || fb;
      const src = escapeAttr(resolveSlideDisplayUrl(orig) || fb);
      return `<img src="${src}" alt="${safeAlt}" loading="lazy" onerror="${buildOnError(orig)}">`;
    }
    const slidesHtml = list.map((orig, idx) => {
      const resolvedSrc = escapeAttr(resolveSlideDisplayUrl(orig) || orig);
      return `<img class="aim-slide-img${idx === 0 ? ' active' : ''}" src="${resolvedSrc}" alt="${safeAlt} (${idx + 1})" loading="lazy" onerror="${buildOnError(orig)}">`;
    }).join('');
    const dotsHtml = list.map((_, idx) =>
      `<button type="button" class="aim-slider-dot${idx === 0 ? ' active' : ''}" aria-label="Slide ${idx + 1}" onclick="event.stopPropagation(); window.setAimSlide(this, ${idx});"></button>`
    ).join('');
    return `<div class="aim-prod-slider${isModal ? ' aim-prod-slider--modal' : ''}" data-slide-idx="0" data-slide-count="${list.length}">${slidesHtml}<div class="aim-slider-dots">${dotsHtml}</div></div>`;
  };

  window.setAimSlide = function (triggerEl, nextIdx) {
    const slider = triggerEl && triggerEl.closest ? triggerEl.closest('.aim-prod-slider') : null;
    if (!slider) return;
    const slides = slider.querySelectorAll('.aim-slide-img');
    const dots = slider.querySelectorAll('.aim-slider-dot');
    if (!slides.length) return;
    const safeIdx = ((nextIdx % slides.length) + slides.length) % slides.length;
    slides.forEach((img, i) => img.classList.toggle('active', i === safeIdx));
    dots.forEach((dot, i) => dot.classList.toggle('active', i === safeIdx));
    slider.setAttribute('data-slide-idx', String(safeIdx));
  };

  let aimSliderTimer = null;
  window.initProductImageSliders = function () {
    if (aimSliderTimer) return;
    aimSliderTimer = setInterval(() => {
      document.querySelectorAll('.aim-prod-slider').forEach(slider => {
        const count = parseInt(slider.getAttribute('data-slide-count') || '0', 10);
        if (count < 2) return;
        const curr = parseInt(slider.getAttribute('data-slide-idx') || '0', 10);
        const next = (curr + 1) % count;
        const slides = slider.querySelectorAll('.aim-slide-img');
        const dots = slider.querySelectorAll('.aim-slider-dot');
        slides.forEach((img, i) => img.classList.toggle('active', i === next));
        dots.forEach((dot, i) => dot.classList.toggle('active', i === next));
        slider.setAttribute('data-slide-idx', String(next));
      });
    }, 2800);
  };

  // Dynamic Hindi Legal Disclaimer & Independent Distributor Terms Modal
  window.openProductTncModal = async function (customDisclaimer) {
    let modal = document.getElementById('aimProductTncModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'aimProductTncModal';
      modal.className = 'aim-tnc-overlay';
      modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
      document.body.appendChild(modal);
    }

    let disclaimerText = String(customDisclaimer || '').trim();
    let officeAddr = 'Netsurf Communications Pvt. Ltd., Sr. No. 107, Plot No. 2, Emirus Building, Baner, Pune - 411045, Maharashtra';
    let careText = '020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com';

    if (!disclaimerText) {
      try {
        const cached = localStorage.getItem('aim_netsurf_products_master');
        if (cached) {
          const parsed = JSON.parse(cached);
          const cs = parsed && parsed.catalog_settings;
          if (cs && cs.legal_disclaimer) disclaimerText = cs.legal_disclaimer;
          if (cs && cs.official_address) officeAddr = cs.official_address;
          if (cs && cs.customer_care_text) careText = cs.customer_care_text;
        }
      } catch (e) {}
    }

    if (!disclaimerText) {
      try {
        const res = await fetch('/data/netsurf-products-master.json?v=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          const cs = data && data.catalog_settings;
          if (cs && cs.legal_disclaimer) disclaimerText = cs.legal_disclaimer;
          if (cs && cs.official_address) officeAddr = cs.official_address;
          if (cs && cs.customer_care_text) careText = cs.customer_care_text;
        }
      } catch (e) {}
    }

    if (!disclaimerText) {
      disclaimerText = 'इस पोर्टल पर प्रदर्शित सभी उत्पादों की जानकारी, घटक व उपयोग विधि निर्माता (netsurfdirect.com) के सार्वजनिक साहित्य से जन-जागरूकता हेतु ली गई है। Aarogyam India एक स्वतंत्र डिजिटल जानकारी एवं अधिकृत डायरेक्ट सेलर परामर्श मंच है।';
    }

    const adv = window.getDualWhatsAppAdvisor ? window.getDualWhatsAppAdvisor() : currentAdvisorData;

    modal.innerHTML = `
      <div class="aim-tnc-box">
        <button type="button" onclick="document.getElementById('aimProductTncModal').style.display='none';" style="position:absolute;top:12px;right:12px;background:#f1f5f9;border:none;width:32px;height:32px;border-radius:50%;font-weight:900;cursor:pointer;color:#334155;">✕</button>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;padding-right:34px;">
          <span style="width:38px;height:38px;border-radius:10px;background:#fef3c7;color:#b45309;display:flex;align-items:center;justify-content:center;font-size:1.2rem;flex-shrink:0;">📜</span>
          <div>
            <h3 style="margin:0;font-size:1.05rem;font-weight:900;color:#0f172a;">वैधानिक सूचना एवं नियम व शर्तें (T&amp;C)</h3>
            <span style="font-size:0.74rem;color:#64748b;font-weight:700;">स्वतंत्र अधिकृत डायरेक्ट सेलर परामर्श पोर्टल</span>
          </div>
        </div>
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.8rem;color:#78350f;line-height:1.55;">
          <strong>⚠️ मुख्य स्पष्टीकरण:</strong> यह वेबसाइट <strong>डायरेक्ट ऑनलाइन पेमेंट ई-कॉमर्स स्टोर नहीं</strong> है और न ही Netsurf कंपनी का आधिकारिक वेब पोर्टल है। यहाँ भौतिक उत्पादों पर कोई ऑनलाइन भुगतान नहीं लिया जाता — आपका अनुरोध केवल परामर्श एवं ऑर्डर सहायता हेतु संबंधित अधिकृत डिस्ट्रीब्यूटर के WhatsApp पर भेजा जाता है।
        </div>
        <ul style="margin:0 0 12px 0;padding-left:18px;font-size:0.8rem;color:#334155;line-height:1.6;">
          <li><strong>बिक्री व अधिकार:</strong> सभी उत्पादों की बिक्री, MRP/ऑफर मूल्य, बिलिंग, ट्रेडमार्क, बैच गुणवत्ता और वितरण नियम पूर्णतः <strong>Netsurf Communications Pvt. Ltd.</strong> एवं उसके डायरेक्ट सेलिंग नियमों के अधीन हैं।</li>
          <li><strong>अस्वीकरण:</strong> ${escapeAttr(disclaimerText)}</li>
          <li><strong>स्वास्थ्य व कृषि सलाह:</strong> गंभीर रोग या विशेष फसल परिस्थिति में उपयोग से पूर्व चिकित्सक या कृषि विशेषज्ञ से परामर्श अवश्य लें।</li>
        </ul>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px 12px;font-size:0.74rem;color:#475569;line-height:1.5;margin-bottom:14px;">
          <div><strong>🏢 निर्माता कार्यालय:</strong> ${escapeAttr(officeAddr)}</div>
          <div><strong>☎️ कंपनी हेल्पलाइन:</strong> ${escapeAttr(careText)}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;">
          <a href="/terms.html" target="_blank" style="background:#0f172a;color:#fde047;text-decoration:none;padding:9px 14px;border-radius:10px;font-size:0.78rem;font-weight:800;">📜 पूरी वेबसाइट की शर्तें (Terms) पढ़ें →</a>
          <a href="/disclaimer.html" target="_blank" style="background:#e2e8f0;color:#0f172a;text-decoration:none;padding:9px 14px;border-radius:10px;font-size:0.78rem;font-weight:800;">ℹ️ अस्वीकरण पेज</a>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  };

  function initNsMobileBarToggle() {
    const bar = document.getElementById('nsMobileBar') || document.querySelector('.ns-mobile-bar');
    if (!bar) return;
    document.body.classList.add('aim-has-ns-mobile-bar');
    if (bar.querySelector('.ns-bar-compress-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ns-bar-compress-btn';
    const syncState = (compressed) => {
      bar.classList.toggle('ns-mobile-bar--compressed', compressed);
      btn.innerHTML = compressed ? '<span>💬 मदद ▶</span>' : '<span>◀</span>';
      btn.title = compressed ? 'संपर्क पट्टी खोलें' : 'छोटा करें';
    };
    let isCompressed = false;
    try { isCompressed = sessionStorage.getItem('aim_ns_bar_compressed') === '1'; } catch (e) {}
    syncState(isCompressed || document.body.classList.contains('aim-wa-cart-open'));
    btn.onclick = function (e) {
      e.stopPropagation();
      if (document.body.classList.contains('aim-wa-cart-open')) {
        if (typeof window.minimizeWhatsAppCart === 'function') window.minimizeWhatsAppCart(true);
        syncState(false);
        try { sessionStorage.setItem('aim_ns_bar_compressed', '0'); } catch (err) {}
        return;
      }
      isCompressed = !bar.classList.contains('ns-mobile-bar--compressed');
      syncState(isCompressed);
      try { sessionStorage.setItem('aim_ns_bar_compressed', isCompressed ? '1' : '0'); } catch (err) {}
    };
    bar.appendChild(btn);
  }

  function init() {
    injectStyles();
    loadCart();
    updateOrderDrawer();
    window.initProductImageSliders();
    initNsMobileBarToggle();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
