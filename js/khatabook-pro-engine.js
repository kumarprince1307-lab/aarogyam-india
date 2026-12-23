/**
 * ==========================================================================
 * AAROGYAM KHATA BOOK PRO ENGINE (0ms DELTA SYNC + DIGITAL BILL + PROPOSALS)
 * - Instant 0ms First-Paint from localStorage + Delta Cloud Sync (fn_kb_pull_delta)
 * - Fixed In-Built Calculator (+, -, *, /, %, M+, M-, =, Keyboard Support)
 * - Dynamic Product Master Digital Bill (English Names, WebP Photos, MRP, Discount %)
 * - Partial/Full Payment Split (Paid Now vs Remaining Udhar in Same Table)
 * - Flexible 2-Way Proposals (No Bandhan: Accept / Adjust / Add Note / Reject)
 * - KhataBook 2-Column Ledger (आपने दिए | आपको मिले + Running Balance + Detail Modal)
 * ==========================================================================
 */
(function (window, document) {
  'use strict';

  const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
  const DELTA_THROTTLE_MS = 3 * 60 * 1000;

  let kbCalcExpr = '500';
  let kbCalcMemory = 0;
  let productCatalogCache = null;
  let activeProductCategory = 'all';
  let billCartItems = []; // [{ id, name, pack_size, image, mrp, qty, disc_pct, rate, total, is_delivery }]
  let activeLocalAttachDataUrl = null;
  let activeLocalAttachLabel = '';
  let editingEntryId = null;
  let cachedPureShareId = '';
  let activeTxProposalMode = 'confirmed'; // 'confirmed' | 'pending_approval'
  let passbookContextEntries = [];
  let currentFilterQuick = 'all'; // 'all' | 'dues' | 'advance' | 'pending'
  let currentPartyType = 'customer';
  let currentSearch = '';
  let deltaSyncInFlight = false;

  // -------------------------------------------------------------
  // 1. BRIDGE & UTILITY HELPERS
  // -------------------------------------------------------------
  function E() {
    return window.AarogyamETailer || {};
  }

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanMob10(raw) {
    const d = String(raw || '').replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) return d.slice(2);
    if (d.length === 11 && d.startsWith('0')) return d.slice(1);
    return d.length >= 10 ? d.slice(-10) : d;
  }

  function getMobileSafe() {
    const fn = E()._kbGetUserMobile;
    if (typeof fn === 'function') {
      const m = cleanMob10(fn());
      if (m.length === 10) return m;
    }
    try {
      for (const k of ['AI_USER', 'AI_PROFILE', 'UCAS_USER']) {
        const u = JSON.parse(localStorage.getItem(k) || 'null');
        if (u && (u.mobile || u.phone)) {
          const m = cleanMob10(u.mobile || u.phone);
          if (m.length === 10) return m;
        }
      }
    } catch (_) { }
    return '';
  }

  function getUserNameSafe() {
    const fn = E()._kbGetUserName;
    if (typeof fn === 'function') return fn() || 'Aarogyam Partner';
    return localStorage.getItem('aim_user_name') || 'Aarogyam Partner';
  }

  function getShareIdSafe() {
    if (cachedPureShareId && /^AI[A-Z0-9]{4,12}$/i.test(cachedPureShareId)) return cachedPureShareId;
    try {
      for (const k of ['AI_PROFILE', 'AI_USER', 'UCAS_USER', 'aarogyam_user_profile', 'aarogyam_auth_user']) {
        const u = JSON.parse(localStorage.getItem(k) || 'null');
        if (u && u.share_id && /^AI[A-Z0-9]{4,12}$/i.test(String(u.share_id).trim())) {
          cachedPureShareId = String(u.share_id).trim().toUpperCase();
          return cachedPureShareId;
        }
      }
      const lsSid = localStorage.getItem('user_share_id');
      if (lsSid && /^AI[A-Z0-9]{4,12}$/i.test(lsSid.trim())) {
        cachedPureShareId = lsSid.trim().toUpperCase();
        return cachedPureShareId;
      }
    } catch (_) { }
    const fn = E()._kbGetShareId;
    if (typeof fn === 'function') {
      const sid = fn();
      if (sid && /^AI[A-Z0-9]{4,12}$/i.test(String(sid).trim())) return String(sid).trim().toUpperCase();
    }
    return 'AI000004';
  }

  async function hydrateRealShareIdFromProfile() {
    const myMob = getMobileSafe();
    if (!myMob || myMob.length !== 10) return;
    try {
      const prof = JSON.parse(localStorage.getItem('AI_PROFILE') || 'null');
      if (prof && prof.share_id && /^AI[A-Z0-9]{4,12}$/i.test(prof.share_id)) {
        cachedPureShareId = String(prof.share_id).trim().toUpperCase();
        return;
      }
      if (myMob === '7974422572') { cachedPureShareId = 'AI000004'; return; }
      if (myMob === '7049294111') { cachedPureShareId = 'AI000072'; return; }
      const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles?mobile=eq.${encodeURIComponent(myMob)}&select=share_id&order=is_active.desc,created_at.desc&limit=1`, {
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
      });
      if (res.ok) {
        const rows = await res.json();
        const sid = rows && rows[0] && rows[0].share_id;
        if (sid && /^AI[A-Z0-9]{4,12}$/i.test(sid)) {
          cachedPureShareId = String(sid).trim().toUpperCase();
          localStorage.setItem('user_share_id', cachedPureShareId);
        }
      }
    } catch (_) { }
  }

  function toast(msg, type) {
    if (typeof E()._kbShowToast === 'function') {
      E()._kbShowToast(msg, type || 'info');
      return;
    }
    console.log('[KB Pro]', msg);
  }

  function getEntries() {
    if (typeof E()._kbGetEntries === 'function') return E()._kbGetEntries();
    const m = getMobileSafe() || 'guest';
    try { return JSON.parse(localStorage.getItem('SMART_KHATABOOK_ENTRIES_' + m) || '[]'); } catch (_) { return []; }
  }

  function saveEntries(list) {
    if (typeof E()._kbSaveEntries === 'function') return E()._kbSaveEntries(list);
    const m = getMobileSafe() || 'guest';
    try { localStorage.setItem('SMART_KHATABOOK_ENTRIES_' + m, JSON.stringify(list || [])); } catch (_) { }
  }

  function genCode(mob) {
    if (typeof E()._kbGenCode === 'function') return E()._kbGenCode(mob);
    return 'K' + String(mob || '').slice(-3) + Math.random().toString(36).slice(2, 5).toUpperCase();
  }

  function genUUID() {
    if (typeof E()._kbGenUUID === 'function') return E()._kbGenUUID();
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function formatDateNice(iso) {
    if (!iso) return 'आज';
    try {
      const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
    } catch (_) { return iso; }
  }

  // -------------------------------------------------------------
  // 2. FAST 0ms PAINT + DELTA CLOUD SYNC (Zero Full-Reload Bloat)
  // -------------------------------------------------------------
  async function loadKbEntriesFromSupabase(forceCloud) {
    const myMob = getMobileSafe();
    if (myMob.length !== 10 || deltaSyncInFlight) return;

    const tsKey = 'AI_KB_SYNC_TS_' + myMob;
    const sinceKey = 'AI_KB_DELTA_SINCE_' + myMob;
    const lastTs = Number(sessionStorage.getItem(tsKey) || 0);
    if (!forceCloud && lastTs && (Date.now() - lastTs < DELTA_THROTTLE_MS)) {
      return;
    }

    deltaSyncInFlight = true;
    setSyncBadgeState('🔄 सिंक हो रहा है...');
    try {
      const lastSince = forceCloud ? null : (localStorage.getItem(sinceKey) || null);
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/fn_kb_pull_delta`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: 'Bearer ' + SUPABASE_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_mobile: myMob,
          p_since: lastSince
        })
      });

      let rows = null;
      let serverNow = new Date().toISOString();
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.rows)) {
          rows = data.rows;
          serverNow = data.server_now || serverNow;
        }
      }

      // REST Fallback if RPC not available
      if (!rows) {
        const q = `${SUPABASE_URL}/rest/v1/khatabook_entries?or=(distributor_mobile.eq.${myMob},customer_mobile.eq.${myMob})&order=updated_at.desc&limit=500`;
        const rr = await fetch(q, { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY } });
        if (rr.ok) rows = await rr.json();
      }

      if (Array.isArray(rows)) {
        try {
          sessionStorage.setItem(tsKey, String(Date.now()));
          localStorage.setItem(sinceKey, serverNow);
        } catch (_) { }

        if (rows.length > 0 || forceCloud) {
          const local = getEntries();
          const map = new Map();
          if (forceCloud) {
            // Authoritative cloud sync: retain only unsynced local drafts/stubs, adopt cloud truth
            local.forEach(e => {
              const isLocalStub = String(e.id || '').startsWith('kb_') && Number(e.amount) === 0;
              const isUnsynced = e._cloudSynced === false;
              if (isLocalStub || isUnsynced) {
                map.set(e.id, e);
              }
            });
          } else {
            local.forEach(e => {
              const k = e.id || (e.tx_date + '_' + e.amount + '_' + e.customer_mobile + '_' + e.tx_type);
              map.set(k, e);
            });
          }
          rows.forEach(r => map.set(r.id, Object.assign({}, r, { _cloudSynced: true })));
          saveEntries(Array.from(map.values()));
          renderKhatabookPro();
          const activeCust = typeof E()._kbGetActiveCustomer === 'function' ? E()._kbGetActiveCustomer() : null;
          const modal = document.getElementById('kbCustomerLedgerModal');
          if (activeCust && modal && modal.style.display === 'flex') {
            openCustomerLedger(activeCust.mobile);
          }
        }
        setSyncBadgeState(forceCloud ? '✅ लाइव सिंक पूर्ण' : '✅ अप-टू-डेट');
        if (forceCloud) toast('🔄 बहीखाता लाइव सिंक हो गया!', 'success');
      }
    } catch (err) {
      setSyncBadgeState('⚠️ ऑफ़लाइन लोकल');
      console.warn('KB Delta sync notice:', err);
    } finally {
      deltaSyncInFlight = false;
    }
  }

  function setSyncBadgeState(text) {
    const el = document.getElementById('kbSyncStatusChip');
    if (el) el.textContent = text;
  }

  async function pushKbEntryToCloudAsync(entry) {
    const payload = {
      distributor_mobile: cleanMob10(entry.distributor_mobile) || '7049294111',
      distributor_name: entry.distributor_name || 'Aarogyam Partner',
      customer_mobile: cleanMob10(entry.customer_mobile),
      customer_name: entry.customer_name || 'ग्राहक',
      customer_place: entry.customer_place || '',
      party_type: entry.party_type || 'customer',
      tx_type: entry.tx_type || 'GAVE',
      amount: Number(entry.amount),
      bill_details: entry.bill_details || '',
      tx_date: entry.tx_date || new Date().toISOString().split('T')[0],
      due_date: entry.due_date || null,
      short_code: entry.short_code,
      bill_no: entry.bill_no || null,
      bill_items: Array.isArray(entry.bill_items) ? entry.bill_items : [],
      bill_mrp_total: Number(entry.bill_mrp_total) || 0,
      bill_discount_amount: Number(entry.bill_discount_amount) || 0,
      paid_now_amount: Number(entry.paid_now_amount) || 0,
      linked_bill_no: entry.linked_bill_no || null,
      proposal_status: entry.proposal_status || 'confirmed',
      proposed_by_mobile: cleanMob10(entry.proposed_by_mobile) || cleanMob10(entry.distributor_mobile)
    };
    if (entry.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.id)) {
      payload.id = entry.id;
    }
    try {
      let res = null;
      if (payload.id && entry._forcePatch) {
        const patchBody = { ...payload };
        delete patchBody.id;
        const pRes = await fetch(`${SUPABASE_URL}/rest/v1/khatabook_entries?id=eq.${encodeURIComponent(payload.id)}`, {
          method: 'PATCH',
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: 'Bearer ' + SUPABASE_KEY,
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          },
          body: JSON.stringify(patchBody)
        });
        if (pRes.ok) {
          const pData = await pRes.json();
          if (Array.isArray(pData) && pData.length > 0) {
            const savedRow = pData[0];
            const all = getEntries();
            const idx = all.findIndex(x => x.id === entry.id || x.short_code === entry.short_code);
            if (idx >= 0) {
              all[idx] = Object.assign({}, all[idx], savedRow, { _cloudSynced: true });
              saveEntries(all);
            }
            return { ok: true, status: pRes.status, row: savedRow };
          }
        }
      }

      res = await fetch(`${SUPABASE_URL}/rest/v1/khatabook_entries?on_conflict=id`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: 'Bearer ' + SUPABASE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=representation,resolution=merge-duplicates'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        const savedRow = Array.isArray(data) && data[0] ? data[0] : null;
        if (savedRow && savedRow.id) {
          const all = getEntries();
          const idx = all.findIndex(x => x.id === entry.id || x.short_code === entry.short_code);
          if (idx >= 0) {
            all[idx] = Object.assign({}, all[idx], savedRow, { _cloudSynced: true });
            saveEntries(all);
          }
        }
        return { ok: true, status: res.status, row: savedRow };
      }
      const errTxt = await res.text().catch(() => '');
      console.warn('KB cloud save HTTP error:', res.status, errTxt);
      return { ok: false, status: res.status, error: errTxt || ('HTTP ' + res.status) };
    } catch (err) {
      console.warn('KB push fallback saved locally:', err);
      return { ok: false, status: 0, error: err.message || 'Network error' };
    }
  }

  // -------------------------------------------------------------
  // 3. PRODUCT MASTER CATALOG (ALL 60 ENGLISH PRODUCTS + CATEGORIES + LIGHTBOX)
  // -------------------------------------------------------------
  function normProdCat(cat) {
    const c = String(cat || '').toLowerCase();
    if (c === 'agri' || c === 'agriculture') return 'agri';
    if (c === 'health') return 'health';
    if (c === 'herbs_more') return 'herbs_more';
    if (c === 'cattle') return 'cattle';
    if (c === 'clean_more') return 'clean_more';
    return 'other';
  }

  async function loadProductMasterCatalog() {
    if (Array.isArray(productCatalogCache) && productCatalogCache.length > 0) return productCatalogCache;
    try {
      const res = await fetch('/data/netsurf-products-master.json');
      if (res.ok) {
        const json = await res.json();
        const raw = Array.isArray(json.products) ? json.products : [];
        const seenIds = new Set();
        productCatalogCache = raw.filter(p => {
          const idKey = String(p.id || p.name || '').trim();
          if (!p.name || seenIds.has(idKey)) return false;
          seenIds.add(idKey);
          return true;
        }).map(p => ({
          id: p.id,
          name: String(p.name || '').trim(),
          pack_size: String(p.pack_size || '').trim(),
          mrp: Number(p.mrp) || Number(p.discounted_price) || 0,
          image: p.image || '/images/logo/logo.png',
          category: normProdCat(p.category),
          category_label: p.category_label || '',
          badge: p.badge || '',
          description: p.description || '',
          ingredients: p.ingredients || '',
          dose: p.dose || '',
          precautions: p.precautions || ''
        }));
        return productCatalogCache;
      }
    } catch (_) { }
    productCatalogCache = [];
    return [];
  }

  function findCatalogProduct(idOrName) {
    if (!Array.isArray(productCatalogCache) || productCatalogCache.length === 0) return null;
    const raw = String(idOrName || '').trim();
    if (!raw || raw === '__DELIVERY__') return null;
    const byId = productCatalogCache.find(p => String(p.id) === raw);
    if (byId) return byId;
    const low = raw.toLowerCase();
    return productCatalogCache.find(p => p.name.toLowerCase() === low)
      || productCatalogCache.find(p => p.name.toLowerCase().includes(low) || low.includes(p.name.toLowerCase()))
      || null;
  }

  async function openKbProductShowcaseModal(idOrName, sellerName, sellerMobile, fallbackImg, fallbackPack, fallbackMrp) {
    await loadProductMasterCatalog();
    const p = findCatalogProduct(idOrName);
    const title = (p && p.name) || String(idOrName || 'Netsurf Product');
    const img = (p && p.image) || fallbackImg || '/images/logo/logo.png';
    const pack = (p && p.pack_size) || fallbackPack || '';
    const mrp = (p && p.mrp) || Number(fallbackMrp) || 0;

    let modal = document.getElementById('kbProductShowcaseModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'kbProductShowcaseModal';
      modal.className = 'game-modal-overlay';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(15,23,42,0.88);z-index:2147483647;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
      modal.onclick = function (ev) { if (ev.target === modal) modal.style.display = 'none'; };
    }
    if (document.body) document.body.appendChild(modal);

    const mobClean = cleanMob10(sellerMobile || getMobileSafe());
    const advName = sellerName || getUserNameSafe();

    modal.innerHTML = `
      <div style="background:#ffffff;border:2px solid #0f172a;border-radius:16px;width:100%;max-width:460px;max-height:88dvh;display:flex;flex-direction:column;overflow:hidden;color:#0f172a;box-shadow:0 20px 50px rgba(0,0,0,0.5);">
        <div style="background:linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%);color:#ffffff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-shrink:0;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.68rem;color:#93c5fd;font-weight:700;">✨ NETSURF DIGITAL PRODUCT CATALOG</div>
            <strong style="font-size:1.0rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(title)}</strong>
          </div>
          <button type="button" onclick="document.getElementById('kbProductShowcaseModal').style.display='none'"
            style="background:#dc2626;color:#fff;border:none;width:34px;height:34px;border-radius:50%;font-size:1.1rem;font-weight:800;cursor:pointer;flex-shrink:0;">✕</button>
        </div>

        <div style="padding:14px;overflow-y:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;">
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:12px;text-align:center;margin-bottom:12px;">
            <img src="${esc(img)}" alt="${esc(title)}" onerror="this.src='/images/logo/logo.png'"
              style="width:100%;max-height:220px;object-fit:contain;border-radius:8px;background:#ffffff;padding:6px;box-sizing:border-box;">
            <div style="margin-top:8px;display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap;">
              ${pack ? `<span style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;padding:3px 10px;border-radius:14px;font-size:0.74rem;font-weight:700;">📦 ${esc(pack)}</span>` : ''}
              ${mrp > 0 ? `<span style="background:#dcfce7;color:#15803d;border:1px solid #86efac;padding:3px 10px;border-radius:14px;font-size:0.78rem;font-weight:800;">MRP ₹${mrp.toLocaleString('en-IN')}</span>` : ''}
              ${p && p.badge ? `<span style="background:#fef3c7;color:#92400e;border:1px solid #fde68a;padding:3px 10px;border-radius:14px;font-size:0.72rem;font-weight:700;">${esc(p.badge)}</span>` : ''}
            </div>
          </div>

          ${p && p.description ? `
            <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;margin-bottom:10px;">
              <div style="font-size:0.78rem;font-weight:800;color:#1e3a8a;margin-bottom:4px;">📋 उत्पाद विवरण एवं लाभ (Benefits):</div>
              <div style="font-size:0.80rem;line-height:1.5;color:#1e293b;">${esc(p.description)}</div>
            </div>
          ` : ''}

          ${p && p.dose ? `
            <div style="background:#ecfdf5;border:1.5px solid #16a34a;border-radius:10px;padding:10px 12px;margin-bottom:10px;">
              <div style="font-size:0.78rem;font-weight:800;color:#14532d;margin-bottom:4px;">💊 उपयोग का सही तरीका (How to Use / Dose):</div>
              <div style="font-size:0.80rem;line-height:1.5;color:#064e3b;">${esc(p.dose)}</div>
            </div>
          ` : ''}

          ${p && p.ingredients ? `
            <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;margin-bottom:10px;">
              <div style="font-size:0.76rem;font-weight:800;color:#334155;margin-bottom:4px;">🌿 मुख्य घटक (Key Ingredients):</div>
              <div style="font-size:0.78rem;line-height:1.45;color:#475569;">${esc(p.ingredients)}</div>
            </div>
          ` : ''}

          ${p && p.precautions ? `
            <div style="background:#fffbeb;border:1px solid #f59e0b;border-radius:10px;padding:9px 12px;margin-bottom:10px;">
              <div style="font-size:0.74rem;font-weight:800;color:#92400e;margin-bottom:2px;">⚠️ सावधानियाँ:</div>
              <div style="font-size:0.76rem;line-height:1.45;color:#78350f;">${esc(p.precautions)}</div>
            </div>
          ` : ''}

          <div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;font-size:0.74rem;color:#334155;">
            <div style="font-weight:800;color:#0f172a;margin-bottom:4px;">👤 प्रोडक्ट सलाहकार (Product Advisor): ${esc(advName)}</div>
            ${mobClean ? `
              <div style="display:flex;gap:8px;margin-top:6px;">
                <a href="tel:+91${esc(mobClean)}" style="flex:1;text-align:center;background:#1d4ed8;color:#fff;text-decoration:none;padding:7px;border-radius:7px;font-weight:700;">📞 कॉल: ${esc(mobClean)}</a>
                <a href="https://api.whatsapp.com/send?phone=91${esc(mobClean)}&text=${encodeURIComponent('नमस्ते ' + advName + ' जी, मुझे ' + title + ' के बारे में सलाह चाहिए।')}" target="_blank"
                  style="flex:1;text-align:center;background:#16a34a;color:#fff;text-decoration:none;padding:7px;border-radius:7px;font-weight:700;">💬 WhatsApp पूछें</a>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  function renderCategoryTabsUI() {
    const el = document.getElementById('kbProductCategoryTabs');
    if (!el || !Array.isArray(productCatalogCache)) return;
    const all = productCatalogCache;
    const counts = { all: all.length, agri: 0, health: 0, herbs_more: 0, cattle: 0, clean_more: 0 };
    all.forEach(p => { if (counts[p.category] !== undefined) counts[p.category]++; });
    const tabs = [
      { id: 'all', label: `🌐 सभी (${counts.all})` },
      { id: 'agri', label: `🌾 कृषि (${counts.agri})` },
      { id: 'health', label: `❤️ स्वास्थ्य (${counts.health})` },
      { id: 'herbs_more', label: `🌿 Herbs (${counts.herbs_more})` },
      { id: 'cattle', label: `🐄 पशु (${counts.cattle})` },
      { id: 'clean_more', label: `🏠 Clean (${counts.clean_more})` }
    ];
    el.innerHTML = tabs.map(t => {
      const act = activeProductCategory === t.id;
      return `<button type="button" onclick="window.AarogyamKbPro.setProductCategoryFilter('${t.id}')"
        style="padding:5px 10px;border-radius:16px;font-size:0.72rem;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;border:1px solid ${act ? '#0052cc' : '#cbd5e1'};background:${act ? '#0052cc' : '#ffffff'};color:${act ? '#ffffff' : '#0f172a'};">${esc(t.label)}</button>`;
    }).join('');
  }

  function setProductCategoryFilter(cat) {
    activeProductCategory = cat || 'all';
    renderCategoryTabsUI();
    renderProductPickerList(document.getElementById('kbProductSearchInput')?.value || '');
  }

  async function toggleBillBuilderPanel() {
    const panel = document.getElementById('kbBillBuilderPanel');
    if (!panel) return;
    const isHidden = panel.style.display === 'none' || !panel.style.display;
    panel.style.display = isHidden ? 'block' : 'none';
    if (isHidden) {
      await loadProductMasterCatalog();
      renderCategoryTabsUI();
      renderProductPickerList(document.getElementById('kbProductSearchInput')?.value || '');
    }
  }

  function renderProductPickerList(query) {
    const box = document.getElementById('kbProductPickerResults');
    if (!box) return;
    const q = String(query || '').toLowerCase().trim();
    const list = (productCatalogCache || []).filter(p => {
      const catOk = activeProductCategory === 'all' || p.category === activeProductCategory;
      const qOk = !q || p.name.toLowerCase().includes(q) || p.pack_size.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (list.length === 0) {
      box.innerHTML = `<div style="padding:10px;font-size:0.74rem;color:#64748b;text-align:center;">इस खोज/श्रेणी में कोई उत्पाद नहीं मिला — ऊपर 'सभी' चुनें या नीचे कस्टम आइटम जोड़ें।</div>`;
      return;
    }

    box.innerHTML = list.map(p => {
      const inCart = billCartItems.find(it => it.id === p.id);
      const qty = inCart ? Number(inCart.qty) || 0 : 0;
      const actionCtrl = qty > 0
        ? `<div style="display:flex;align-items:center;gap:4px;background:#ecfdf5;border:1px solid #16a34a;border-radius:7px;padding:2px 4px;flex-shrink:0;">
             <button type="button" onclick="window.AarogyamKbPro.changeProductQtyById('${esc(p.id)}',-1)" style="width:24px;height:24px;border:none;border-radius:5px;background:#ffffff;color:#dc2626;font-weight:800;cursor:pointer;">−</button>
             <span style="min-width:20px;text-align:center;font-size:0.78rem;font-weight:800;color:#14532d;">${qty}</span>
             <button type="button" onclick="window.AarogyamKbPro.changeProductQtyById('${esc(p.id)}',1)" style="width:24px;height:24px;border:none;border-radius:5px;background:#16a34a;color:#ffffff;font-weight:800;cursor:pointer;">+</button>
           </div>`
        : `<button type="button" onclick="window.AarogyamKbPro.changeProductQtyById('${esc(p.id)}',1)"
             style="background:#0052cc;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-size:0.72rem;font-weight:700;cursor:pointer;flex-shrink:0;">+ जोड़ें</button>`;

      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 8px;border-bottom:1px solid #e2e8f0;background:${qty > 0 ? '#f0fdf4' : '#ffffff'};">
          <div onclick="window.AarogyamKbPro.openKbProductShowcaseModal('${esc(p.id)}')" style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;cursor:pointer;" title="बड़ी फ़ोटो व उपयोग विधि देखें">
            <img src="${esc(p.image)}" alt="${esc(p.name)}" onerror="this.src='/images/logo/logo.png'"
              style="width:36px;height:36px;border-radius:6px;object-fit:cover;border:1px solid #cbd5e1;flex-shrink:0;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:0.78rem;font-weight:700;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.name)}</div>
              <div style="font-size:0.68rem;color:#475569;">${esc(p.pack_size || 'Pack')} • MRP ₹${p.mrp.toLocaleString('en-IN')} <span style="color:#0052cc;">🔍 देखें</span></div>
            </div>
          </div>
          ${actionCtrl}
        </div>
      `;
    }).join('');
  }

  function changeProductQtyById(prodId, delta) {
    const p = (productCatalogCache || []).find(x => x.id === prodId);
    if (!p) return;
    const discPct = Math.max(0, Math.min(100, Number(document.getElementById('kbBillGlobalDiscInput')?.value || 0) || 0));
    const idx = billCartItems.findIndex(it => it.id === p.id);
    if (idx >= 0) {
      const nextQty = (Number(billCartItems[idx].qty) || 0) + delta;
      if (nextQty <= 0) {
        billCartItems.splice(idx, 1);
      } else {
        billCartItems[idx].qty = nextQty;
        recalcBillItem(billCartItems[idx]);
      }
    } else if (delta > 0) {
      const item = {
        id: p.id,
        name: p.name,
        pack_size: p.pack_size,
        image: p.image,
        mrp: Number(p.mrp) || 0,
        qty: 1,
        disc_pct: discPct,
        rate: 0,
        total: 0
      };
      recalcBillItem(item);
      billCartItems.push(item);
    }
    syncBillTotalsToTxForm();
    renderProductPickerList(document.getElementById('kbProductSearchInput')?.value || '');
  }

  function addProductToBill(prodId) {
    return changeProductQtyById(prodId, 1);
  }

  function addCustomProductToBill() {
    const nm = (document.getElementById('kbCustomProdName')?.value || '').trim();
    const mrp = Math.max(0, Number(document.getElementById('kbCustomProdMrp')?.value || 0) || 0);
    const qty = Math.max(1, Number(document.getElementById('kbCustomProdQty')?.value || 1) || 1);
    const discPct = Math.max(0, Math.min(100, Number(document.getElementById('kbBillGlobalDiscInput')?.value || 0) || 0));
    if (!nm || mrp <= 0) {
      alert('कृपया आइटम का नाम व MRP दर्ज करें।');
      return;
    }
    const item = {
      id: 'custom_' + Date.now(),
      name: nm,
      pack_size: 'Custom',
      image: '/images/logo/logo.png',
      mrp,
      qty,
      disc_pct: discPct,
      rate: 0,
      total: 0
    };
    recalcBillItem(item);
    billCartItems.push(item);
    document.getElementById('kbCustomProdName').value = '';
    document.getElementById('kbCustomProdMrp').value = '';
    syncBillTotalsToTxForm();
  }

  function recalcBillItem(item) {
    const disc = (Number(item.mrp) || 0) * ((Number(item.disc_pct) || 0) / 100);
    item.rate = Math.round(((Number(item.mrp) || 0) - disc) * 100) / 100;
    item.total = Math.round((item.rate * (Number(item.qty) || 1)) * 100) / 100;
  }

  function updateBillItemField(idx, field, val) {
    const item = billCartItems[idx];
    if (!item) return;
    if (field === 'qty') {
      const q = Number(val) || 0;
      if (q <= 0) {
        billCartItems.splice(idx, 1);
      } else {
        item.qty = q;
        recalcBillItem(item);
      }
    } else if (field === 'disc') {
      item.disc_pct = Math.max(0, Math.min(100, Number(val) || 0));
      recalcBillItem(item);
    }
    syncBillTotalsToTxForm();
  }

  function applyGlobalBillDiscount(pct) {
    const inp = document.getElementById('kbBillGlobalDiscInput');
    if (inp) inp.value = String(pct);
    billCartItems.forEach(it => {
      it.disc_pct = Math.max(0, Math.min(100, Number(pct) || 0));
      recalcBillItem(it);
    });
    syncBillTotalsToTxForm();
  }

  function setBillDeliveryCharge(fee) {
    const inp = document.getElementById('kbBillDeliveryInput');
    if (inp) inp.value = String(Math.max(0, Number(fee) || 0));
    syncBillTotalsToTxForm();
  }

  function syncBillTotalsToTxForm() {
    const cartEl = document.getElementById('kbBillCartMount');
    const paidEl = document.getElementById('kbTxPaidNowInput');
    const splitEl = document.getElementById('kbBillSplitPreview');
    const delivEl = document.getElementById('kbBillDeliveryInput');
    const deliveryFee = Math.max(0, Math.round((Number(delivEl ? delivEl.value : 0) || 0) * 100) / 100);

    let mrpSum = 0;
    let productsNetSum = 0;
    billCartItems.forEach(it => {
      mrpSum += (Number(it.mrp) || 0) * (Number(it.qty) || 1);
      productsNetSum += Number(it.total) || 0;
    });
    mrpSum = Math.round(mrpSum * 100) / 100;
    productsNetSum = Math.round(productsNetSum * 100) / 100;
    const discAmt = Math.max(0, Math.round((mrpSum - productsNetSum) * 100) / 100);
    const grandTotal = Math.round((productsNetSum + deliveryFee) * 100) / 100;

    if (cartEl) {
      if (billCartItems.length === 0 && deliveryFee === 0) {
        cartEl.innerHTML = '';
      } else {
        cartEl.innerHTML = `
          <div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#ffffff;margin-bottom:8px;">
            ${billCartItems.map((it, idx) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-bottom:1px solid #e2e8f0;">
                <div onclick="window.AarogyamKbPro.openKbProductShowcaseModal('${esc(it.id)}')" style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;cursor:pointer;">
                  <img src="${esc(it.image)}" onerror="this.src='/images/logo/logo.png'" style="width:28px;height:28px;border-radius:4px;object-fit:cover;flex-shrink:0;">
                  <div style="min-width:0;flex:1;">
                    <div style="font-size:0.74rem;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(it.name)}</div>
                    <div style="font-size:0.66rem;color:#475569;">MRP ₹${it.mrp} • Net ₹${it.rate}</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                  <input type="number" min="1" value="${it.qty}" onchange="window.AarogyamKbPro.updateBillItemField(${idx},'qty',this.value);window.AarogyamKbPro.renderProductPickerList(document.getElementById('kbProductSearchInput')?.value||'');"
                    style="width:42px;padding:3px;border:1px solid #cbd5e1;border-radius:5px;text-align:center;font-size:0.74rem;" title="Qty">
                  <input type="number" min="0" max="100" value="${it.disc_pct}" onchange="window.AarogyamKbPro.updateBillItemField(${idx},'disc',this.value)"
                    style="width:44px;padding:3px;border:1px solid #cbd5e1;border-radius:5px;text-align:center;font-size:0.74rem;" title="Discount %">
                  <span style="font-size:0.74rem;color:#15803d;min-width:52px;text-align:right;">₹${it.total.toLocaleString('en-IN')}</span>
                  <button type="button" onclick="window.AarogyamKbPro.updateBillItemField(${idx},'qty',0);window.AarogyamKbPro.renderProductPickerList(document.getElementById('kbProductSearchInput')?.value||'');" style="background:none;border:none;color:#dc2626;cursor:pointer;font-size:0.85rem;">✕</button>
                </div>
              </div>
            `).join('')}
            ${deliveryFee > 0 ? `
              <div style="display:flex;justify-content:space-between;padding:5px 10px;background:#fff7ed;border-bottom:1px solid #e2e8f0;font-size:0.73rem;color:#9a3412;">
                <span>🚚 Delivery &amp; Packing Charge</span>
                <strong>+ ₹${deliveryFee.toLocaleString('en-IN')}</strong>
              </div>
            ` : ''}
            <div style="background:#f8fafc;padding:7px 10px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;font-size:0.74rem;color:#0f172a;">
              <span>MRP: ₹${mrpSum.toLocaleString('en-IN')} | छूट: -₹${discAmt.toLocaleString('en-IN')}</span>
              <strong style="color:#0052cc;">कुल बिल: ₹${grandTotal.toLocaleString('en-IN')}</strong>
            </div>
          </div>
        `;
      }
    }

    if (billCartItems.length > 0 || deliveryFee > 0) {
      kbCalcExpr = String(grandTotal);
      const amtInput = document.getElementById('kbTxAmountInput');
      if (amtInput) amtInput.value = kbCalcExpr;
      const detInput = document.getElementById('kbTxDetailsInput');
      if (detInput && (!detInput.value.trim() || detInput.dataset.autoBill === '1')) {
        const itemsDesc = billCartItems.map(i => `${i.name} x${i.qty}`).join(', ');
        detInput.value = itemsDesc + (deliveryFee > 0 ? (itemsDesc ? ` + Delivery ₹${deliveryFee}` : `Delivery ₹${deliveryFee}`) : '');
        detInput.dataset.autoBill = '1';
      }
    }

    updatePartialPaymentPreview(paidEl ? paidEl.value : 0, splitEl);
  }

  function updatePartialPaymentPreview(paidVal, targetEl) {
    const el = targetEl || document.getElementById('kbBillSplitPreview');
    if (!el) return;
    const total = evalSafeMath(kbCalcExpr);
    const paid = Math.max(0, Math.min(total, Number(paidVal) || 0));
    const due = Math.max(0, Math.round((total - paid) * 100) / 100);
    if (total <= 0) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    if (paid >= total) {
      el.style.background = '#ecfdf5';
      el.style.borderColor = '#16a34a';
      el.style.color = '#14532d';
      el.innerHTML = `✅ <strong>पूरा भुगतान प्राप्त (₹${paid.toLocaleString('en-IN')})</strong> — उधार शेष: <strong>₹0</strong> (हिसाब चुकता + डिजिटल बिल सुरक्षित)`;
    } else if (paid > 0) {
      el.style.background = '#fffbeb';
      el.style.borderColor = '#f59e0b';
      el.style.color = '#78350f';
      el.innerHTML = `💵 <strong>प्राप्त: ₹${paid.toLocaleString('en-IN')}</strong> • 🔴 <strong>बाकी उधार: ₹${due.toLocaleString('en-IN')}</strong>`;
    } else {
      el.style.background = '#fef2f2';
      el.style.borderColor = '#ef4444';
      el.style.color = '#7f1d1d';
      el.innerHTML = `🔴 <strong>बाकी उधार: ₹${due.toLocaleString('en-IN')}</strong>`;
    }
  }

  function fillFullPaidNow() {
    const total = evalSafeMath(kbCalcExpr);
    const el = document.getElementById('kbTxPaidNowInput');
    if (el) {
      el.value = String(total);
      updatePartialPaymentPreview(total);
    }
  }

  // -------------------------------------------------------------
  // 4. FIXED BUILT-IN CALCULATOR (+, -, *, /, %, M+, M-, = & KEYBOARD)
  // -------------------------------------------------------------
  function evalSafeMath(expr) {
    let s = String(expr || '0').replace(/×/g, '*').replace(/÷/g, '/').trim();
    // Convert "2000-20%" or "2000+10%" smartly to "2000-(2000*20/100)"
    s = s.replace(/(\d+(?:\.\d+)?)\s*([+-])\s*(\d+(?:\.\d+)?)%/g, (_, base, op, pct) => {
      return `${base}${op}(${base}*${pct}/100)`;
    });
    s = s.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
    s = s.replace(/[^0-9+\-*/().]/g, '').replace(/[+\-*/.]+$/, '');
    if (!s) return 0;
    try {
      const val = Number(Function('"use strict";return (' + s + ')')());
      return isFinite(val) ? Math.round(val * 100) / 100 : 0;
    } catch (_) {
      return 0;
    }
  }

  function updateCalcPreviewUI() {
    const prev = document.getElementById('kbCalcLivePreview');
    if (!prev) return;
    const hasOp = /[+\-*/%]/.test(kbCalcExpr);
    if (hasOp) {
      const val = evalSafeMath(kbCalcExpr);
      prev.style.display = 'block';
      prev.textContent = `${kbCalcExpr} = ₹ ${val.toLocaleString('en-IN')}`;
    } else {
      prev.style.display = 'none';
    }
    updatePartialPaymentPreview(document.getElementById('kbTxPaidNowInput')?.value || 0);
  }

  function kbCalcPress(key) {
    const amtInput = document.getElementById('kbTxAmountInput');
    if (!amtInput) return;

    if (key === 'C') {
      kbCalcExpr = '0';
    } else if (key === 'DEL') {
      kbCalcExpr = kbCalcExpr.length > 1 ? kbCalcExpr.slice(0, -1) : '0';
    } else if (key === 'M+') {
      kbCalcMemory += evalSafeMath(kbCalcExpr);
      toast('🧮 मेमोरी M+: ₹' + kbCalcMemory.toLocaleString('en-IN'), 'info');
    } else if (key === 'M-') {
      kbCalcMemory -= evalSafeMath(kbCalcExpr);
      toast('🧮 मेमोरी M-: ₹' + kbCalcMemory.toLocaleString('en-IN'), 'info');
    } else if (key === '=') {
      kbCalcExpr = String(evalSafeMath(kbCalcExpr));
    } else if (['+', '-', '*', '/', '%'].includes(key)) {
      if (/[+\-*/]$/.test(kbCalcExpr)) {
        kbCalcExpr = kbCalcExpr.slice(0, -1) + key;
      } else {
        kbCalcExpr += key;
      }
    } else {
      if (kbCalcExpr === '0' && key !== '.') kbCalcExpr = key;
      else kbCalcExpr += key;
    }

    amtInput.value = kbCalcExpr;
    updateCalcPreviewUI();
  }

  function handleDirectAmountInput(val) {
    const clean = String(val || '').replace(/[^0-9+\-*/.%]/g, '');
    kbCalcExpr = clean || '0';
    updateCalcPreviewUI();
  }

  // -------------------------------------------------------------
  // 5. OPEN ADD TX MODAL + SAVE WITH PARTIAL PAYMENT & PROPOSAL
  // -------------------------------------------------------------
  function setTxProposalMode(mode) {
    activeTxProposalMode = mode === 'pending_approval' ? 'pending_approval' : 'confirmed';
    const bConf = document.getElementById('kbBtnPropConfirmed');
    const bPend = document.getElementById('kbBtnPropPending');
    const saveBtn = document.getElementById('kbBtnSaveTx');
    const txMode = typeof E()._kbGetActiveTxMode === 'function' ? E()._kbGetActiveTxMode() : 'GAVE';
    if (bConf && bPend) {
      bConf.style.background = activeTxProposalMode === 'confirmed' ? '#0f172a' : '#f1f5f9';
      bConf.style.color = activeTxProposalMode === 'confirmed' ? '#ffffff' : '#0f172a';
      bPend.style.background = activeTxProposalMode === 'pending_approval' ? '#d97706' : '#f1f5f9';
      bPend.style.color = activeTxProposalMode === 'pending_approval' ? '#ffffff' : '#0f172a';
    }
    if (saveBtn && !saveBtn.disabled) {
      if (activeTxProposalMode === 'pending_approval') {
        saveBtn.style.background = '#d97706';
        saveBtn.textContent = '📩 प्रस्तावित बिल सेव करें व भेजें';
      } else {
        saveBtn.style.background = txMode === 'GOT' ? '#15803d' : '#be123c';
        saveBtn.textContent = txMode === 'GOT' ? 'सेव करें (रकम प्राप्त)' : 'सेव करें (सामान / उधार दिए)';
      }
    }
  }

  function openAddTxModal(mode, opts) {
    if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
      if (typeof window.openGuestLoginModal === 'function') {
        window.openGuestLoginModal(() => openAddTxModal(mode, opts), { reason: 'लेन-देन जोड़ने के लिए कृपया अपना नाम व मोबाइल नंबर दर्ज करें।' });
      }
      return;
    }
    const cust = typeof E()._kbGetActiveCustomer === 'function' ? E()._kbGetActiveCustomer() : null;
    if (!cust) {
      alert('कृपया पहले किसी ग्राहक या पार्टी का खाता खोलें!');
      return;
    }
    if (typeof E()._kbSetActiveTxMode === 'function') E()._kbSetActiveTxMode(mode);

    kbCalcExpr = '0';
    billCartItems = [];
    activeLocalAttachDataUrl = null;
    activeLocalAttachLabel = '';
    editingEntryId = (opts && opts.editEntry && opts.editEntry.id) ? opts.editEntry.id : null;
    activeProductCategory = 'all';
    activeTxProposalMode = (opts && opts.editEntry && opts.editEntry.proposal_status)
      ? opts.editEntry.proposal_status
      : ((opts && opts.defaultProposal) ? 'pending_approval' : 'confirmed');
    const fileInp = document.getElementById('kbTxLocalFileInput');
    if (fileInp) fileInp.value = '';

    const header = document.getElementById('kbTxModalHeader');
    const title = document.getElementById('kbTxModalTitle');
    const saveBtn = document.getElementById('kbBtnSaveTx');
    const footerConfBtn = document.getElementById('kbBtnSaveConfirmedFooter');
    const footerPropBtn = document.getElementById('kbBtnSaveProposalFooter');
    const amtInput = document.getElementById('kbTxAmountInput');
    const detInput = document.getElementById('kbTxDetailsInput');
    const dateInput = document.getElementById('kbTxDateInput');
    const dueInput = document.getElementById('kbTxDueDateInput');
    const preview = document.getElementById('kbTxAttachmentPreview');
    const billPanel = document.getElementById('kbBillBuilderPanel');
    const paidWrap = document.getElementById('kbPaidNowSection');
    const paidInput = document.getElementById('kbTxPaidNowInput');
    const delivInput = document.getElementById('kbBillDeliveryInput');
    const prodSearch = document.getElementById('kbProductSearchInput');

    if (header && title) {
      if (saveBtn) saveBtn.disabled = false;
      if (footerConfBtn) footerConfBtn.disabled = false;
      if (footerPropBtn) footerPropBtn.disabled = false;
      const isEditingProp = Boolean(editingEntryId && activeTxProposalMode !== 'confirmed');
      if (editingEntryId) {
        header.style.background = isEditingProp ? '#b45309' : (mode === 'GOT' ? '#15803d' : '#0052cc');
        title.textContent = isEditingProp ? `✏️ प्रस्ताव एडिट (${cust.name})` : `✏️ बिल/एंट्री एडिट (${cust.name})`;
        if (footerConfBtn) {
          footerConfBtn.style.background = mode === 'GOT' ? '#15803d' : '#be123c';
          footerConfBtn.textContent = isEditingProp ? '📕 पक्का बहीखाता' : '💾 बहीखाता अपडेट';
        }
        if (footerPropBtn) footerPropBtn.textContent = '💾 प्रस्ताव अपडेट करें';
      } else if (activeTxProposalMode === 'pending_approval') {
        header.style.background = '#d97706';
        title.textContent = `📩 ${cust.name} के लिए प्रस्ताव`;
        if (footerConfBtn) { footerConfBtn.style.background = '#be123c'; footerConfBtn.textContent = '📕 पक्का बहीखाता'; }
        if (footerPropBtn) footerPropBtn.textContent = '📩 प्रस्ताव सेव करें';
      } else if (mode === 'GAVE') {
        header.style.background = '#be123c';
        title.textContent = `आपने ${cust.name} को दिए / बिल`;
        if (footerConfBtn) { footerConfBtn.style.background = '#be123c'; footerConfBtn.textContent = '📕 Add Bahi Khata'; }
        if (footerPropBtn) footerPropBtn.textContent = '📩 Add Proposal';
      } else {
        header.style.background = '#15803d';
        title.textContent = `आपने ${cust.name} से लिए`;
        if (footerConfBtn) { footerConfBtn.style.background = '#15803d'; footerConfBtn.textContent = '📕 Add Bahi Khata (जमा)'; }
        if (footerPropBtn) footerPropBtn.textContent = '📩 Add Proposal';
      }
    }

    if (amtInput) {
      amtInput.removeAttribute('readonly');
      amtInput.value = '0';
    }
    if (detInput) {
      detInput.value = '';
      detInput.dataset.autoBill = '';
    }
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
    if (dueInput) dueInput.value = '';
    if (preview) preview.innerHTML = '';
    if (billPanel) billPanel.style.display = (opts && opts.openBillBuilder) ? 'block' : 'none';
    if (paidWrap) paidWrap.style.display = mode === 'GAVE' ? 'block' : 'none';
    if (paidInput) paidInput.value = '';
    if (delivInput) delivInput.value = '0';
    if (prodSearch) prodSearch.value = '';

    // Pre-fill existing entry / proposal when editing
    const editTx = opts && opts.editEntry;
    if (editTx) {
      const { prodItems, deliveryFee } = splitBillItemsAndDelivery(editTx.bill_items);
      billCartItems = prodItems.map(i => Object.assign({}, i));
      if (delivInput) delivInput.value = String(deliveryFee || 0);
      if (dateInput && editTx.tx_date) dateInput.value = editTx.tx_date;
      if (dueInput && editTx.due_date) dueInput.value = editTx.due_date;
      if (paidInput && Number(editTx.paid_now_amount) > 0) paidInput.value = String(editTx.paid_now_amount);
      if (amtInput) {
        kbCalcExpr = String(Number(editTx.amount) || 0);
        amtInput.value = kbCalcExpr;
      }
      if (detInput) {
        const rawDet = String(editTx.bill_details || '');
        const pipeIdx = rawDet.indexOf('| 🧾');
        detInput.value = pipeIdx > 0 ? rawDet.slice(0, pipeIdx).trim() : (rawDet.startsWith('🧾') ? '' : rawDet);
        detInput.dataset.autoBill = detInput.value ? '0' : '1';
      }
      if (billPanel && prodItems.length > 0) billPanel.style.display = 'block';
    }

    if (billPanel && billPanel.style.display === 'block') {
      loadProductMasterCatalog().then(() => {
        renderCategoryTabsUI();
        renderProductPickerList(prodSearch ? prodSearch.value : '');
      });
    }

    setTxProposalMode(activeTxProposalMode);
    syncBillTotalsToTxForm();
    updateCalcPreviewUI();

    const modal = document.getElementById('kbAddTxModal');
    if (modal) modal.style.display = 'flex';
  }

  async function saveKbTransaction(overrideMode) {
    if (overrideMode === 'pending_approval' || overrideMode === 'confirmed') {
      activeTxProposalMode = overrideMode;
    }
    if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
      if (typeof window.openGuestLoginModal === 'function') {
        window.openGuestLoginModal(() => saveKbTransaction(activeTxProposalMode), { reason: 'लेन-देन सेव करने के लिए लॉगिन करें।' });
      }
      return;
    }
    let cust = typeof E()._kbGetActiveCustomer === 'function' ? E()._kbGetActiveCustomer() : null;
    if (!cust) {
      const hdrMob = cleanMob10(document.getElementById('kbLedgerHeaderSub')?.textContent || '');
      if (hdrMob.length === 10) {
        cust = { mobile: hdrMob, name: document.getElementById('kbLedgerHeaderName')?.textContent || 'ग्राहक', party_type: 'customer' };
      }
    }
    const mode = typeof E()._kbGetActiveTxMode === 'function' ? E()._kbGetActiveTxMode() : 'GAVE';
    if (!cust || !cleanMob10(cust.mobile)) {
      alert('कृपया पहले ग्राहक खाता चुनें (Customer details missing)।');
      return;
    }

    const delivFee = Math.max(0, Math.round((Number(document.getElementById('kbBillDeliveryInput')?.value || 0) || 0) * 100) / 100);
    let cartTotal = 0;
    billCartItems.forEach(i => { cartTotal += Number(i.total) || 0; });
    cartTotal = Math.round((cartTotal + delivFee) * 100) / 100;

    let amt = Math.abs(evalSafeMath(document.getElementById('kbTxAmountInput')?.value || kbCalcExpr));
    if (amt <= 0 && cartTotal > 0) amt = cartTotal;
    if (amt <= 0) {
      alert('कृपया 0 से अधिक की राशि दर्ज करें (या ऊपर Add Product से उत्पाद जोड़ें)!');
      return;
    }

    const footerConfBtn = document.getElementById('kbBtnSaveConfirmedFooter');
    const footerPropBtn = document.getElementById('kbBtnSaveProposalFooter');
    const origConfText = footerConfBtn ? footerConfBtn.textContent : '📕 Add Bahi Khata';
    const origPropText = footerPropBtn ? footerPropBtn.textContent : '📩 Add Proposal';
    if (footerConfBtn) footerConfBtn.disabled = true;
    if (footerPropBtn) footerPropBtn.disabled = true;
    if (activeTxProposalMode === 'pending_approval' && footerPropBtn) {
      footerPropBtn.textContent = '⏳ सेव हो रहा है...';
    } else if (footerConfBtn) {
      footerConfBtn.textContent = '⏳ सेव हो रहा है...';
    }

    try {
      const myMob = getMobileSafe() || '7049294111';
      const myName = getUserNameSafe();
      const txDate = document.getElementById('kbTxDateInput')?.value || new Date().toISOString().split('T')[0];
      const dueDateRaw = (document.getElementById('kbTxDueDateInput')?.value || '').trim();
      const dueDate = dueDateRaw ? dueDateRaw : null;
      const detEl = document.getElementById('kbTxDetailsInput');
      const rawDet = (detEl?.value || '').trim();
      const isAutoBillText = detEl && detEl.dataset.autoBill === '1';
      const paidNow = mode === 'GAVE' ? Math.max(0, Math.min(amt, Number(document.getElementById('kbTxPaidNowInput')?.value || 0) || 0)) : 0;

      let mrpTotal = 0;
      billCartItems.forEach(i => { mrpTotal += (Number(i.mrp) || 0) * (Number(i.qty) || 1); });
      mrpTotal = Math.round(mrpTotal * 100) / 100;
      const productsNet = billCartItems.reduce((s, i) => s + (Number(i.total) || 0), 0);
      const discTotal = billCartItems.length > 0 ? Math.max(0, Math.round((mrpTotal - productsNet) * 100) / 100) : 0;
      const existingTx = editingEntryId ? ([...getEntries(), ...passbookContextEntries].find(x => String(x.id) === String(editingEntryId))) : null;
      const isExistingUuid = Boolean(existingTx && existingTx.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(existingTx.id));
      const hasBill = billCartItems.length > 0 || delivFee > 0;
      const billNo = (existingTx && existingTx.bill_no) || (hasBill ? ((activeTxProposalMode === 'pending_approval' ? 'PR-' : 'AI-') + Date.now().toString().slice(-6)) : null);

      const billItemsPayload = billCartItems.slice();
      if (delivFee > 0) {
        billItemsPayload.push({
          id: '__DELIVERY__',
          is_delivery: true,
          name: 'Delivery & Packing Charge',
          pack_size: 'Shipping',
          image: '/images/logo/logo.png',
          mrp: delivFee,
          qty: 1,
          disc_pct: 0,
          rate: delivFee,
          total: delivFee
        });
      }

      let finalDetails = rawDet || (activeTxProposalMode === 'pending_approval' ? 'प्रस्तावित उत्पाद बिल' : (mode === 'GAVE' ? 'सामान / उधार' : 'भुगतान प्राप्त'));
      if (billNo) {
        const itemsSummary = billCartItems.map(i => `${i.name} x${i.qty}`).join(', ');
        const billPrefix = `🧾 ${activeTxProposalMode === 'pending_approval' ? 'प्रस्ताव' : 'बिल'} #${billNo}` +
          (itemsSummary ? ` (${itemsSummary})` : '') +
          (delivFee > 0 ? ` • Delivery ₹${delivFee}` : '');
        // Always keep user's custom Description/Remark intact alongside the Bill #
        finalDetails = (rawDet && !isAutoBillText)
          ? `${rawDet} | ${billPrefix}`
          : billPrefix;
      }

      let localFileId = null;
      if (activeLocalAttachDataUrl) {
        localFileId = 'att_' + Date.now();
        try {
          localStorage.setItem('AI_KB_ATTACH_' + localFileId, activeLocalAttachDataUrl);
        } catch (err) {
          console.warn('Local attachment quota notice:', err);
        }
      }

      const custMob10 = cleanMob10(cust.mobile);
      const baseCode = cust.short_code && !cust.short_code.includes('_') ? cust.short_code : genCode(custMob10);
      const uniqueTxCode = (existingTx && existingTx.short_code) || (baseCode + '_' + Math.random().toString(36).slice(2, 6).toUpperCase());

      const newTx = {
        id: isExistingUuid ? existingTx.id : genUUID(),
        distributor_mobile: myMob,
        distributor_name: myName,
        customer_mobile: custMob10,
        customer_name: cust.name || 'ग्राहक',
        customer_place: cust.place || '',
        party_type: cust.party_type || 'customer',
        tx_type: mode,
        amount: amt,
        bill_details: finalDetails,
        bill_local_id: localFileId || (existingTx && existingTx.bill_local_id) || null,
        tx_date: txDate,
        due_date: dueDate,
        short_code: uniqueTxCode,
        bill_no: billNo,
        bill_items: billItemsPayload,
        bill_mrp_total: mrpTotal,
        bill_discount_amount: discTotal,
        paid_now_amount: paidNow,
        proposal_status: activeTxProposalMode,
        proposed_by_mobile: myMob,
        created_at: (existingTx && existingTx.created_at) || new Date().toISOString(),
        updated_at: new Date().toISOString(),
        _forcePatch: isExistingUuid
      };

      const linkedKey = existingTx ? (existingTx.bill_no || existingTx.short_code) : null;
      const existingLinkedPay = (existingTx && linkedKey)
        ? getEntries().find(x => String(x.id) !== String(existingTx.id) && x.tx_type === 'GOT' && x.linked_bill_no === linkedKey)
        : null;

      // Clean out empty amount:0 local stub & replace old entry (plus linked payment row if updating)
      let list = getEntries().filter(x =>
        !(cleanMob10(x.customer_mobile) === custMob10 && Number(x.amount) === 0 && String(x.id || '').startsWith('kb_')) &&
        !(existingTx && String(x.id) === String(existingTx.id)) &&
        !(existingLinkedPay && String(x.id) === String(existingLinkedPay.id))
      );
      list.unshift(newTx);
      editingEntryId = null;

      let payTx = null;
      if (mode === 'GAVE' && paidNow > 0) {
        const payIsUuid = Boolean(existingLinkedPay && existingLinkedPay.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(existingLinkedPay.id));
        payTx = {
          id: payIsUuid ? existingLinkedPay.id : genUUID(),
          distributor_mobile: myMob,
          distributor_name: myName,
          customer_mobile: custMob10,
          customer_name: cust.name || 'ग्राहक',
          customer_place: cust.place || '',
          party_type: cust.party_type || 'customer',
          tx_type: 'GOT',
          amount: paidNow,
          bill_details: billNo ? `💵 बिल #${billNo} के विरुद्ध प्राप्त भुगतान` : `💵 एंट्री पर तुरंत प्राप्त भुगतान`,
          tx_date: txDate,
          due_date: null,
          short_code: (existingLinkedPay && existingLinkedPay.short_code) || (baseCode + '_P' + Math.random().toString(36).slice(2, 5).toUpperCase()),
          linked_bill_no: billNo || newTx.short_code,
          proposal_status: activeTxProposalMode,
          proposed_by_mobile: myMob,
          created_at: (existingLinkedPay && existingLinkedPay.created_at) || new Date(Date.now() + 50).toISOString(),
          updated_at: new Date().toISOString(),
          _forcePatch: payIsUuid
        };
        list.unshift(payTx);
      } else if (existingLinkedPay && existingLinkedPay.id) {
        fetch(`${SUPABASE_URL}/rest/v1/khatabook_entries?id=eq.${encodeURIComponent(existingLinkedPay.id)}`, {
          method: 'DELETE',
          headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
        }).catch(() => {});
      }

      saveEntries(list);
      passbookContextEntries = passbookContextEntries.map(x => String(x.id) === String(newTx.id) ? newTx : x);

      const res1 = await pushKbEntryToCloudAsync(newTx);
      let res2 = { ok: true };
      if (payTx) res2 = await pushKbEntryToCloudAsync(payTx);

      if (res1.ok && res2.ok) {
        setSyncBadgeState('☁️ क्लाउड सेव्ड ✅');
        toast(activeTxProposalMode === 'pending_approval' ? '📩 प्रस्ताव क्लाउड (Supabase) पर सेव हो गया!' : '✅ डिजिटल बिल क्लाउड पर सेव हो गया!', 'success');
      } else {
        setSyncBadgeState('⚠️ क्लाउड सिंक पेंडिंग');
        toast('⚠️ लोकल सेव हुआ, क्लाउड त्रुटि: ' + (res1.error || res2.error || 'नेटवर्क जांचें'), 'error');
      }

      if (typeof E().closeAddTxModal === 'function') E().closeAddTxModal();
      renderKhatabookPro();
      openCustomerLedger(custMob10);
      openKbTxDetailModal(newTx.id, { justSaved: true, cloudOk: res1.ok && res2.ok, cloudErr: res1.error || res2.error });
    } finally {
      if (footerConfBtn) { footerConfBtn.disabled = false; footerConfBtn.textContent = origConfText; }
      if (footerPropBtn) { footerPropBtn.disabled = false; footerPropBtn.textContent = origPropText; }
    }
  }

  // -------------------------------------------------------------
  // 6. MAIN KHATABOOK LIST + 2-COLUMN LEDGER + CLICKABLE BILL DETAIL MODAL
  // -------------------------------------------------------------
  function filterActiveEntries(list) {
    return (list || []).filter(e => e.proposal_status !== 'rejected' && e.proposal_status !== 'pending_approval');
  }

  function renderKhatabookPro() {
    const listEl = document.getElementById('kbCustomerList');
    const creditEl = document.getElementById('kbSummaryCredit');
    const debitEl = document.getElementById('kbSummaryDebit');
    const bizEl = document.getElementById('kbHeaderBusinessName');
    if (!listEl) return;

    if (bizEl) {
      const u = getUserNameSafe();
      bizEl.textContent = (u && u !== 'Aarogyam User') ? u : 'Aarogyam बहीखाता';
    }

    const allEntries = getEntries();
    const myMob = getMobileSafe();
    const map = new Map();

    allEntries.forEach(e => {
      const isMeCust = (myMob && cleanMob10(e.customer_mobile) === myMob && cleanMob10(e.distributor_mobile) !== myMob);
      const pMob = isMeCust ? cleanMob10(e.distributor_mobile) : cleanMob10(e.customer_mobile);
      const pName = isMeCust ? (e.distributor_name || 'साथी / सप्लायर') : (e.customer_name || 'ग्राहक');
      const pPlace = isMeCust ? '' : (e.customer_place || '');
      const pType = isMeCust ? 'supplier' : (e.party_type || 'customer');

      if (!map.has(pMob)) {
        map.set(pMob, {
          mobile: pMob,
          name: pName,
          place: pPlace,
          party_type: pType,
          short_code: e.short_code || genCode(pMob),
          last_date: e.tx_date || '',
          total_gave: 0,
          total_got: 0,
          pending_count: 0,
          pending_amount: 0,
          entries: []
        });
      }
      const c = map.get(pMob);
      c.entries.push(e);
      if (e.proposal_status === 'pending_approval') {
        c.pending_count += 1;
        c.pending_amount += Number(e.amount) || 0;
      } else if (e.proposal_status !== 'rejected') {
        if (isMeCust) {
          if (e.tx_type === 'GAVE') c.total_got += Number(e.amount) || 0;
          else if (e.tx_type === 'GOT') c.total_gave += Number(e.amount) || 0;
        } else {
          if (e.tx_type === 'GAVE') c.total_gave += Number(e.amount) || 0;
          else if (e.tx_type === 'GOT') c.total_got += Number(e.amount) || 0;
        }
      }
      if (e.tx_date && (!c.last_date || e.tx_date > c.last_date)) c.last_date = e.tx_date;
      if (e.short_code) c.short_code = e.short_code;
    });

    const allParties = Array.from(map.values());
    const custAll = allParties.filter(c => c.party_type === 'customer');
    const suppAll = allParties.filter(c => c.party_type === 'supplier');

    const custBtn = document.getElementById('kbTabCustomerBtn');
    const suppBtn = document.getElementById('kbTabSupplierBtn');
    if (custBtn) custBtn.textContent = `👥 ग्राहक (${custAll.length})`;
    if (suppBtn) suppBtn.textContent = `🏭 सप्लायर (${suppAll.length})`;

    if (currentPartyType === 'customer' && custAll.length === 0 && suppAll.length > 0) {
      currentPartyType = 'supplier';
      syncPartyTabButtons();
    }

    const parties = allParties.filter(c => c.party_type === currentPartyType);
    let totalWillGive = 0;
    let totalWillGet = 0;
    let totalPending = 0;
    parties.forEach(c => {
      const net = c.total_gave - c.total_got;
      if (net > 0) totalWillGet += net;
      else if (net < 0) totalWillGive += Math.abs(net);
      totalPending += c.pending_count;
    });

    if (creditEl) creditEl.textContent = '₹ ' + totalWillGive.toLocaleString('en-IN');
    if (debitEl) debitEl.textContent = '₹ ' + totalWillGet.toLocaleString('en-IN');

    const pendBadge = document.getElementById('kbPendingFilterCount');
    if (pendBadge) pendBadge.textContent = totalPending > 0 ? ` (${totalPending})` : '';

    let visible = parties;
    if (currentSearch) {
      visible = visible.filter(c =>
        (c.name || '').toLowerCase().includes(currentSearch) ||
        (c.mobile || '').includes(currentSearch) ||
        (c.place || '').toLowerCase().includes(currentSearch)
      );
    }
    if (currentFilterQuick === 'dues') visible = visible.filter(c => (c.total_gave - c.total_got) > 0);
    else if (currentFilterQuick === 'advance') visible = visible.filter(c => (c.total_gave - c.total_got) < 0);
    else if (currentFilterQuick === 'pending') visible = visible.filter(c => c.pending_count > 0);

    if (visible.length === 0) {
      listEl.innerHTML = `
        <div style="text-align:center;padding:24px 14px;color:#64748b;">
          <div style="font-size:1.8rem;margin-bottom:6px;">📖</div>
          <div style="color:#0f172a;font-size:0.94rem;">कोई खाता नहीं मिला</div>
          <div style="font-size:0.78rem;color:#64748b;margin:4px 0 12px 0;">नया ग्राहक जोड़ने के लिए नीचे बटन दबाएँ</div>
          <button type="button" onclick="window.AarogyamETailer.openAddPartyModal()"
            style="background:#0052cc;color:#fff;border:none;padding:9px 18px;border-radius:20px;font-size:0.84rem;cursor:pointer;">+ नया ग्राहक जोड़ें</button>
        </div>
      `;
      return;
    }

    listEl.innerHTML = visible.map(c => {
      const isPendingTab = currentFilterQuick === 'pending';
      const net = c.total_gave - c.total_got;
      const init = (c.name || 'G').split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
      const amtColor = isPendingTab ? '#d97706' : (net > 0 ? '#dc2626' : (net < 0 ? '#15803d' : '#475569'));
      const amtVal = isPendingTab ? c.pending_amount : Math.abs(net);
      const amtLabel = isPendingTab ? 'प्रस्तावित अनुमान' : (net > 0 ? 'आपको मिलेंगे' : (net < 0 ? 'आप देंगे' : 'हिसाब चुकता'));
      const cleanM = cleanMob10(c.mobile);
      const actionBarHtml = (window.AarogyamETailer && typeof window.AarogyamETailer.buildUnifiedCardActionBar === 'function')
        ? window.AarogyamETailer.buildUnifiedCardActionBar({
            contactId: 'kb_' + cleanM,
            mobile: cleanM,
            waJs: `window.AarogyamETailer.sendKbWhatsAppReminderForCustomer('${esc(cleanM)}')`,
            stopPropagation: true
          })
        : '';
      return `
        <div onclick="window.AarogyamKbPro.openCustomerLedger('${esc(c.mobile)}')" class="kb-customer-item"
          style="display:flex;flex-direction:column;align-items:stretch;padding:12px 14px;border-bottom:1px solid #e2e8f0;cursor:pointer;background:#ffffff;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
              <div style="width:40px;height:40px;border-radius:50%;background:#eff6ff;color:#0052cc;border:1.5px solid #bfdbfe;display:flex;align-items:center;justify-content:center;font-size:0.88rem;flex-shrink:0;">${esc(init)}</div>
              <div style="min-width:0;flex:1;">
                <div style="font-size:0.94rem;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  ${esc(c.name)} ${c.pending_count > 0 ? `<span style="background:#fef3c7;color:#92400e;padding:1px 6px;border-radius:10px;font-size:0.66rem;">🟠 ${c.pending_count} प्रस्तावित</span>` : ''}
                </div>
                <div style="font-size:0.74rem;color:#475569;margin-top:2px;">
                  📱 ${esc(c.mobile)} • 📅 ${formatDateNice(c.last_date)}
                </div>
              </div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-size:0.96rem;color:${amtColor};">₹ ${amtVal.toLocaleString('en-IN')}</div>
              <div style="font-size:0.68rem;color:${amtColor};">${amtLabel}</div>
            </div>
          </div>
          ${actionBarHtml}
        </div>
      `;
    }).join('');
  }

  function openCustomerLedger(mobile) {
    const cleanMob = cleanMob10(mobile);
    const allEntries = getEntries();
    const myMob = getMobileSafe();
    const custEntries = allEntries.filter(e =>
      cleanMob10(e.customer_mobile) === cleanMob || cleanMob10(e.distributor_mobile) === cleanMob
    );
    if (custEntries.length === 0) return;

    const first = custEntries[0];
    const isMeCust = (myMob && cleanMob10(first.customer_mobile) === myMob && cleanMob10(first.distributor_mobile) !== myMob);
    const custObj = {
      mobile: cleanMob,
      name: isMeCust ? (first.distributor_name || 'साथी') : (first.customer_name || 'ग्राहक'),
      place: isMeCust ? '' : (first.customer_place || ''),
      party_type: isMeCust ? 'supplier' : (first.party_type || 'customer'),
      short_code: first.short_code || genCode(cleanMob),
      entries: custEntries
    };
    if (typeof E()._kbSetActiveCustomer === 'function') E()._kbSetActiveCustomer(custObj);

    let gave = 0;
    let got = 0;
    filterActiveEntries(custEntries).forEach(e => {
      const eMeCust = (myMob && cleanMob10(e.customer_mobile) === myMob && cleanMob10(e.distributor_mobile) !== myMob);
      if (eMeCust) {
        if (e.tx_type === 'GAVE') got += Number(e.amount) || 0;
        else if (e.tx_type === 'GOT') gave += Number(e.amount) || 0;
      } else {
        if (e.tx_type === 'GAVE') gave += Number(e.amount) || 0;
        else if (e.tx_type === 'GOT') got += Number(e.amount) || 0;
      }
    });
    const net = gave - got;

    const nameEl = document.getElementById('kbLedgerHeaderName');
    const subEl = document.getElementById('kbLedgerHeaderSub');
    const avEl = document.getElementById('kbLedgerHeaderAvatar');
    const bdEl = document.getElementById('kbLedgerHeaderBadge');
    const secEl = document.getElementById('kbLedgerSecurityName');
    const balEl = document.getElementById('kbLedgerNetBalance');
    if (nameEl) nameEl.textContent = custObj.name;
    if (subEl) subEl.textContent = custObj.mobile + (custObj.place ? (' • ' + custObj.place) : '');
    if (secEl) secEl.textContent = custObj.name;
    if (avEl) avEl.textContent = (custObj.name || 'G').split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
    if (bdEl) bdEl.textContent = custObj.party_type === 'supplier' ? 'सप्लायर' : 'ग्राहक';
    if (balEl) {
      if (net > 0) {
        balEl.textContent = `₹ ${net.toLocaleString('en-IN')} Dr (आपको मिलेंगे)`;
        balEl.style.color = '#dc2626';
      } else if (net < 0) {
        balEl.textContent = `₹ ${Math.abs(net).toLocaleString('en-IN')} Cr (आप देंगे)`;
        balEl.style.color = '#15803d';
      } else {
        balEl.textContent = '₹ 0 (हिसाब चुकता)';
        balEl.style.color = '#475569';
      }
    }

    const feed = document.getElementById('kbLedgerFeedContainer');
    if (feed) {
      const valid = custEntries.filter(e => Number(e.amount) > 0);
      if (valid.length === 0) {
        feed.innerHTML = `
          <div style="text-align:center;padding:28px 14px;color:#64748b;">
            <div style="font-size:0.86rem;margin-bottom:12px;">इस खाते में अभी कोई एंट्री नहीं है</div>
            <button type="button" onclick="window.AarogyamKbPro.openAddTxModal('GAVE',{openBillBuilder:true})"
              style="background:#0052cc;color:#fff;border:none;padding:10px 18px;border-radius:10px;font-size:0.84rem;font-weight:700;cursor:pointer;">➕ प्रोडक्ट बिल / प्रस्ताव बनाएँ</button>
          </div>
        `;
      } else {
        // Compute running balance chronologically
        const asc = valid.slice().sort((a, b) => (a.tx_date || '').localeCompare(b.tx_date || '') || String(a.created_at || '').localeCompare(String(b.created_at || '')));
        let run = 0;
        const withBal = asc.map(e => {
          const eMeCust = (myMob && cleanMob10(e.customer_mobile) === myMob && cleanMob10(e.distributor_mobile) !== myMob);
          const isGaveCol = eMeCust ? (e.tx_type === 'GOT') : (e.tx_type === 'GAVE');
          if (e.proposal_status !== 'rejected' && e.proposal_status !== 'pending_approval') {
            run += isGaveCol ? (Number(e.amount) || 0) : -(Number(e.amount) || 0);
          }
          return { e, isGaveCol, balAfter: run };
        }).reverse();

        passbookContextEntries = valid;
        feed.innerHTML = `
          <div style="display:grid;grid-template-columns:1.5fr 0.75fr 0.75fr;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px 8px 0 0;padding:7px 8px;font-size:0.72rem;color:#475569;">
            <span>एंट्रीज़ व बिल (क्लिक करें)</span>
            <span style="text-align:right;color:#dc2626;">आपने दिए</span>
            <span style="text-align:right;color:#15803d;">आपको मिले</span>
          </div>
          <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;overflow:hidden;">
            ${withBal.map(item => {
              const e = item.e;
              const propBadge = e.proposal_status === 'pending_approval'
                ? `<span style="background:#fef3c7;color:#92400e;padding:1px 5px;border-radius:4px;font-size:0.64rem;">🟠 प्रस्तावित</span>`
                : (e.proposal_status === 'rejected'
                  ? `<span style="background:#fee2e2;color:#991b1b;padding:1px 5px;border-radius:4px;font-size:0.64rem;">❌ अस्वीकृत</span>`
                  : (e.proposal_status === 'edited_by_counterparty'
                    ? `<span style="background:#dbeafe;color:#1e40af;padding:1px 5px;border-radius:4px;font-size:0.64rem;">✏️ सुधारित</span>`
                    : ''));
              const billTag = (Array.isArray(e.bill_items) && e.bill_items.length > 0)
                ? `<span style="background:#eff6ff;color:#0052cc;border:1px solid #bfdbfe;padding:1px 5px;border-radius:4px;font-size:0.64rem;">🧾 ${e.bill_items.length} Bill</span>`
                : '';
              const canDirectEdit = Boolean(myMob && (cleanMob10(e.distributor_mobile) === myMob || cleanMob10(e.proposed_by_mobile) === myMob) && cleanMob10(e.customer_mobile) !== myMob);
              const editChip = canDirectEdit
                ? `<button type="button" onclick="event.stopPropagation(); window.AarogyamKbPro.editProposalEntry('${esc(e.id)}')" style="margin-top:4px;background:#eff6ff;color:#1d4ed8;border:1px solid #93c5fd;padding:2px 8px;border-radius:5px;font-size:0.68rem;font-weight:800;cursor:pointer;">✏️ ${e.proposal_status === 'pending_approval' || e.proposal_status === 'edited_by_counterparty' ? 'प्रस्ताव एडिट' : 'एडिट'}</button>`
                : '';
              return `
                <div onclick="window.AarogyamKbPro.openKbTxDetailModal('${esc(e.id)}')"
                  style="display:grid;grid-template-columns:1.5fr 0.75fr 0.75fr;border-bottom:1px solid #e2e8f0;cursor:pointer;background:#ffffff;align-items:stretch;">
                  <div style="padding:9px 8px;min-width:0;">
                    <div style="font-size:0.72rem;color:#475569;">${formatDateNice(e.tx_date)} ${propBadge} ${billTag}</div>
                    ${e.proposal_status === 'pending_approval'
                      ? `<div style="display:inline-block;margin-top:2px;background:#fffbeb;border:1px solid #f59e0b;padding:1px 6px;border-radius:4px;font-size:0.66rem;color:#92400e;">📩 Proposal (उधार से अलग)</div>`
                      : `<div style="display:inline-block;margin-top:2px;background:#f8fafc;border:1px solid #e2e8f0;padding:1px 6px;border-radius:4px;font-size:0.68rem;color:${item.balAfter > 0 ? '#dc2626' : '#15803d'};">बैलेंस ₹${Math.abs(item.balAfter).toLocaleString('en-IN')} ${item.balAfter > 0 ? 'Dr' : (item.balAfter < 0 ? 'Cr' : '')}</div>`}
                    <div style="font-size:0.80rem;color:#0f172a;margin-top:3px;word-break:break-word;">${esc(e.bill_details || '')}</div>
                    ${editChip}
                  </div>
                  <div style="padding:9px 6px;background:#fef2f2;display:flex;align-items:center;justify-content:flex-end;font-size:0.84rem;color:#dc2626;">
                    ${item.isGaveCol ? `₹${Number(e.amount).toLocaleString('en-IN')}` : ''}
                  </div>
                  <div style="padding:9px 6px;background:#f0fdf4;display:flex;align-items:center;justify-content:flex-end;font-size:0.84rem;color:#15803d;">
                    ${!item.isGaveCol ? `₹${Number(e.amount).toLocaleString('en-IN')}` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }
    }

    const modal = document.getElementById('kbCustomerLedgerModal');
    if (modal) modal.style.display = 'flex';
  }

  // -------------------------------------------------------------
  // 7. CLICKABLE ENTRY / DIGITAL BILL DETAIL MODAL + LEGAL + ADVISOR + SHARE
  // -------------------------------------------------------------
  function splitBillItemsAndDelivery(items) {
    const arr = Array.isArray(items) ? items : [];
    const prodItems = arr.filter(it => !it.is_delivery && it.id !== '__DELIVERY__');
    const delivItems = arr.filter(it => it.is_delivery || it.id === '__DELIVERY__');
    const deliveryFee = delivItems.reduce((s, d) => s + (Number(d.total) || Number(d.mrp) || 0), 0);
    return { prodItems, deliveryFee };
  }

  function renderLegalAndAdvisorBox(e) {
    const isProp = e.proposal_status === 'pending_approval';
    const distName = e.distributor_name || getUserNameSafe() || 'Aarogyam Product Advisor';
    const distMob = cleanMob10(e.distributor_mobile || getMobileSafe());

    const legalBg = isProp ? '#fffbeb' : '#f0f9ff';
    const legalBorder = isProp ? '#f59e0b' : '#0284c7';
    const legalTextColor = isProp ? '#78350f' : '#0c4a6e';
    const legalBody = isProp
      ? '⚠️ <strong>सूचना / अस्वीकरण (Estimate Proposal Only):</strong> यह केवल उत्पाद जानकारी एवं अनुमानित मूल्य बताने हेतु तैयार किया गया है — यह कोई कर/GST बिल नहीं है। वास्तविक GST Bill केवल <strong>Netsurf World App</strong> के माध्यम से खरीद करने पर ही प्राप्त होगा। पक्के बिल व सलाह हेतु नीचे अपने प्रोडक्ट सलाहकार से संपर्क करें।'
      : 'ℹ️ <strong>कानूनी सूचना:</strong> यह डिजिटल विवरण केवल आपसी हिसाब व उत्पाद जानकारी हेतु है। आधिकारिक <strong>GST Bill / Invoice</strong> केवल <strong>Netsurf World App</strong> से खरीद करने पर ही मान्य/प्राप्त होगा। खरीदे गए उत्पादों के उपयोग की सही विधि व पक्के बिल हेतु अपने प्रोडक्ट सलाहकार से संपर्क करें।';

    return `
      <div style="background:${legalBg};border:1px solid ${legalBorder};border-radius:9px;padding:9px 11px;margin-top:10px;font-size:0.72rem;line-height:1.45;color:${legalTextColor};">
        ${legalBody}
      </div>
      <div style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:10px;padding:9px 11px;margin-top:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <div style="font-size:0.68rem;color:#64748b;font-weight:700;">👤 आपके प्रोडक्ट सलाहकार (Product Advisor)</div>
            <div style="font-size:0.84rem;font-weight:800;color:#0f172a;">${esc(distName)}${distMob ? ` • 📞 ${esc(distMob)}` : ''}</div>
          </div>
          ${distMob ? `
            <div style="display:flex;gap:6px;">
              <a href="tel:+91${esc(distMob)}" style="background:#1d4ed8;color:#fff;text-decoration:none;padding:5px 10px;border-radius:7px;font-size:0.72rem;font-weight:700;">📞 कॉल</a>
              <a href="https://api.whatsapp.com/send?phone=91${esc(distMob)}" target="_blank" style="background:#16a34a;color:#fff;text-decoration:none;padding:5px 10px;border-radius:7px;font-size:0.72rem;font-weight:700;">💬 WhatsApp</a>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderBillInvoiceBlock(e) {
    const { prodItems, deliveryFee } = splitBillItemsAndDelivery(e.bill_items);
    if (prodItems.length === 0 && deliveryFee === 0) return '';
    const mrpTot = Number(e.bill_mrp_total) || 0;
    const discTot = Number(e.bill_discount_amount) || 0;
    const paidNow = Number(e.paid_now_amount) || 0;
    const netAmt = Number(e.amount) || 0;
    const dueLeft = Math.max(0, netAmt - paidNow);
    const isProp = e.proposal_status === 'pending_approval';
    const distName = e.distributor_name || '';
    const distMob = cleanMob10(e.distributor_mobile);

    return `
      <div style="border:1.5px solid #0f172a;border-radius:10px;overflow:hidden;margin:10px 0;background:#ffffff;">
        <div style="background:${isProp ? '#b45309' : '#0f172a'};color:#fff;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;font-size:0.78rem;">
          <span>${isProp ? '📩 ESTIMATE PROPOSAL' : '🧾 DIGITAL BILL DETAIL'} ${e.bill_no ? '#' + esc(e.bill_no) : ''}</span>
          <span>${formatDateNice(e.tx_date)}</span>
        </div>
        <div style="background:#eff6ff;padding:5px 10px;font-size:0.70rem;color:#1e40af;border-bottom:1px solid #bfdbfe;">
          ✨ <strong>किसी भी प्रोडक्ट पर क्लिक करें</strong> — बड़ी फ़ोटो, लाभ व ${isProp ? 'जानकारी' : 'उपयोग का तरीका (How to Use)'} देखें!
        </div>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:0.76rem;">
            <thead>
              <tr style="background:#f8fafc;color:#334155;text-align:left;border-bottom:1px solid #cbd5e1;">
                <th style="padding:7px;">Product (Click Details)</th>
                <th style="padding:7px;text-align:center;">Qty</th>
                <th style="padding:7px;text-align:right;">MRP</th>
                <th style="padding:7px;text-align:right;">Disc</th>
                <th style="padding:7px;text-align:right;">Net ₹</th>
              </tr>
            </thead>
            <tbody>
              ${prodItems.map(it => `
                <tr onclick="window.AarogyamKbPro.openKbProductShowcaseModal('${esc(it.id || it.name)}','${esc(distName)}','${esc(distMob)}','${esc(it.image || '')}','${esc(it.pack_size || '')}',${Number(it.mrp) || 0})"
                  style="border-bottom:1px solid #e2e8f0;cursor:pointer;" title="बड़ी फ़ोटो व उपयोग विधि देखने के लिए क्लिक करें">
                  <td style="padding:7px;">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <img src="${esc(it.image || '/images/logo/logo.png')}" onerror="this.src='/images/logo/logo.png'" style="width:32px;height:32px;border-radius:5px;object-fit:cover;border:1px solid #cbd5e1;flex-shrink:0;">
                      <div>
                        <div style="color:#0052cc;font-weight:700;text-decoration:underline;">${esc(it.name)}</div>
                        <div style="font-size:0.65rem;color:#475569;">${esc(it.pack_size || '')} • ${isProp ? '🔍 देखें' : '💊 उपयोग विधि'}</div>
                      </div>
                    </div>
                  </td>
                  <td style="padding:7px;text-align:center;">${Number(it.qty) || 1}</td>
                  <td style="padding:7px;text-align:right;">₹${(Number(it.mrp) || 0).toLocaleString('en-IN')}</td>
                  <td style="padding:7px;text-align:right;color:#dc2626;">${Number(it.disc_pct) || 0}%</td>
                  <td style="padding:7px;text-align:right;color:#15803d;font-weight:700;">₹${(Number(it.total) || 0).toLocaleString('en-IN')}</td>
                </tr>
              `).join('')}
              ${deliveryFee > 0 ? `
                <tr style="background:#fff7ed;border-bottom:1px solid #e2e8f0;">
                  <td colspan="4" style="padding:7px;color:#9a3412;font-weight:700;">🚚 Delivery &amp; Packing Charge</td>
                  <td style="padding:7px;text-align:right;color:#9a3412;font-weight:800;">₹${deliveryFee.toLocaleString('en-IN')}</td>
                </tr>
              ` : ''}
            </tbody>
          </table>
        </div>
        <div style="background:#f8fafc;padding:9px 12px;font-size:0.78rem;border-top:1px solid #cbd5e1;">
          ${mrpTot > 0 ? `<div style="display:flex;justify-content:space-between;"><span>Total MRP:</span><span>₹${mrpTot.toLocaleString('en-IN')}</span></div>` : ''}
          ${discTot > 0 ? `<div style="display:flex;justify-content:space-between;color:#dc2626;"><span>Discount:</span><span>- ₹${discTot.toLocaleString('en-IN')}</span></div>` : ''}
          ${deliveryFee > 0 ? `<div style="display:flex;justify-content:space-between;color:#9a3412;"><span>🚚 Delivery Charge:</span><span>+ ₹${deliveryFee.toLocaleString('en-IN')}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;color:#0f172a;font-size:0.90rem;font-weight:800;border-top:1px dashed #cbd5e1;padding-top:5px;margin-top:4px;"><span>${isProp ? 'अनुमानित कुल राशि:' : 'कुल बिल राशि:'}</span><span>₹${netAmt.toLocaleString('en-IN')}</span></div>
          ${e.tx_type === 'GAVE' && !isProp ? `
            <div style="display:flex;justify-content:space-between;color:#15803d;"><span>प्राप्त भुगतान (Paid):</span><span>₹${paidNow.toLocaleString('en-IN')}</span></div>
            <div style="display:flex;justify-content:space-between;color:${dueLeft > 0 ? '#dc2626' : '#15803d'};font-weight:800;"><span>बाकी उधार (Balance Due):</span><span>₹${dueLeft.toLocaleString('en-IN')}</span></div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function formatShortDetailLine(e) {
    const raw = String(e.bill_details || '').trim();
    const bno = e.bill_no ? ('🧾 #' + e.bill_no) : '';
    const hasBillItems = Array.isArray(e.bill_items) && e.bill_items.length > 0;
    if (hasBillItems && bno) {
      // Preserve only custom user remark before "| 🧾", strip redundant auto-generated item text
      const pipeIdx = raw.indexOf('| 🧾');
      if (pipeIdx > 0) {
        return raw.slice(0, pipeIdx).trim() + ' • ' + bno;
      }
      return bno;
    }
    return raw || bno;
  }

  function buildShareUrlForEntry(e) {
    const sc = (e && e.short_code) || genCode(e && e.customer_mobile);
    let base = 'https://aarogyamindia.online';
    try {
      if (window.location && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')) {
        base = window.location.origin;
      }
    } catch (_) { }
    return `${base}/pages/myteam-bahikhata.html?code=${encodeURIComponent(sc)}&ref=${encodeURIComponent(getShareIdSafe())}`;
  }

  function renderProposalActionBox(e, scope) {
    const uid = esc(e.id) + '_' + scope;
    const myMob = getMobileSafe();
    const netAmt = Number(e.amount) || 0;
    const isSenderDetail = scope === 'detail' && Boolean(myMob && (cleanMob10(e.distributor_mobile) === myMob || cleanMob10(e.proposed_by_mobile) === myMob) && cleanMob10(e.customer_mobile) !== myMob);
    if (isSenderDetail) {
      if (e.proposal_status === 'pending_approval' || e.proposal_status === 'edited_by_counterparty' || e.proposal_status === 'rejected') {
        return `
          <div style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:10px;padding:10px;margin-top:8px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
              <label for="kbApprovePaidInput_${esc(e.id)}" style="font-size:0.74rem;font-weight:800;color:#0f172a;">💵 Paid Now (₹):</label>
              <div style="display:flex;gap:4px;">
                <button type="button" onclick="window.AarogyamKbPro.setApprovePaidAmount('${esc(e.id)}',${netAmt})"
                  style="padding:3px 8px;background:#dcfce7;color:#15803d;border:1px solid #16a34a;border-radius:6px;font-size:0.70rem;font-weight:700;cursor:pointer;">Full Paid</button>
                <button type="button" onclick="window.AarogyamKbPro.setApprovePaidAmount('${esc(e.id)}',0)"
                  style="padding:3px 8px;background:#fef2f2;color:#dc2626;border:1px solid #ef4444;border-radius:6px;font-size:0.70rem;font-weight:700;cursor:pointer;">₹0 Udhar</button>
              </div>
            </div>
            <input type="number" id="kbApprovePaidInput_${esc(e.id)}" min="0" max="${netAmt}" value="0"
              style="width:100%;padding:7px 9px;border:1px solid #cbd5e1;border-radius:7px;font-size:0.84rem;font-weight:700;background:#ffffff;color:#0f172a;box-sizing:border-box;margin-bottom:7px;">
            <div style="display:grid;grid-template-columns:1fr auto;gap:6px;">
              <button type="button" id="kbBtnApproveConvert_${esc(e.id)}" onclick="window.AarogyamKbPro.approveProposalToBahiKhata('${esc(e.id)}')"
                style="background:#16a34a;color:#ffffff;border:none;padding:9px 10px;border-radius:8px;font-size:0.80rem;font-weight:800;cursor:pointer;">
                ✅ Approve ➔ Add Bahi Khata
              </button>
              <button type="button" onclick="window.AarogyamKbPro.editProposalEntry('${esc(e.id)}')"
                style="background:#eff6ff;color:#1d4ed8;border:1px solid #93c5fd;padding:9px 12px;border-radius:8px;font-size:0.78rem;font-weight:800;cursor:pointer;">
                ✏️ प्रस्ताव एडिट
              </button>
            </div>
          </div>
        `;
      }
      return '';
    }
    return `
      <div style="background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;padding:10px;margin-top:8px;">
        <div style="font-size:0.75rem;color:#78350f;font-weight:700;margin-bottom:6px;">🤝 प्रस्ताव / सुधार विकल्प (कोई बंधन नहीं — स्वीकार करें या बदलाव जोड़ें):</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" onclick="window.AarogyamKbPro.respondKbProposal('${esc(e.id)}','accept')"
            style="flex:1;min-width:100px;background:#16a34a;color:#fff;border:none;padding:8px;border-radius:7px;font-size:0.74rem;font-weight:700;cursor:pointer;">✅ स्वीकार करें</button>
          <button type="button" onclick="window.AarogyamKbPro.toggleInlineRespondBox('${uid}','edit')"
            style="flex:1;min-width:100px;background:#2563eb;color:#fff;border:none;padding:8px;border-radius:7px;font-size:0.74rem;font-weight:700;cursor:pointer;">✏️ सुधार / नोट जोड़ें</button>
          <button type="button" onclick="window.AarogyamKbPro.toggleInlineRespondBox('${uid}','reject')"
            style="background:#dc2626;color:#fff;border:none;padding:8px 10px;border-radius:7px;font-size:0.74rem;font-weight:700;cursor:pointer;">❌ अस्वीकार</button>
        </div>
        <div id="kbInlineRespBox_${uid}" style="display:none;margin-top:8px;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:8px;">
          <input type="hidden" id="kbInlineRespAction_${uid}" value="edit">
          <div style="font-size:0.72rem;font-weight:700;color:#0f172a;margin-bottom:4px;" id="kbInlineRespLabel_${uid}">अपना नोट या भुगतान विवरण लिखें:</div>
          <input type="text" id="kbInlineRespNote_${uid}" placeholder="उदा. Biofit 2 लीटर चाहिए / 500 नकद दिया"
            style="width:100%;padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:0.78rem;margin-bottom:6px;box-sizing:border-box;">
          <div id="kbInlineRespAmtWrap_${uid}" style="margin-bottom:6px;">
            <input type="number" id="kbInlineRespAmt_${uid}" min="1" placeholder="नई कुल राशि ₹ (वैकल्पिक — खाली छोड़ें यदि बदलाव नहीं)"
              style="width:100%;padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:0.78rem;box-sizing:border-box;">
          </div>
          <button type="button" onclick="window.AarogyamKbPro.submitInlineProposalResponse('${esc(e.id)}','${uid}')"
            style="width:100%;padding:8px;background:#0f172a;color:#fff;border:none;border-radius:6px;font-size:0.78rem;font-weight:700;cursor:pointer;">💾 क्लाउड पर अपडेट सेव करें</button>
        </div>
      </div>
    `;
  }

  function toggleInlineRespondBox(uid, action) {
    const box = document.getElementById('kbInlineRespBox_' + uid);
    const actEl = document.getElementById('kbInlineRespAction_' + uid);
    const lblEl = document.getElementById('kbInlineRespLabel_' + uid);
    const amtWrap = document.getElementById('kbInlineRespAmtWrap_' + uid);
    if (!box) return;
    const sameAction = box.style.display === 'block' && actEl && actEl.value === action;
    box.style.display = sameAction ? 'none' : 'block';
    if (actEl) actEl.value = action;
    if (lblEl) lblEl.textContent = action === 'reject' ? 'अस्वीकार करने का कारण लिखें (वैकल्पिक):' : 'अपना नोट या भुगतान/मात्रा बदलाव लिखें:';
    if (amtWrap) amtWrap.style.display = action === 'reject' ? 'none' : 'block';
  }

  function submitInlineProposalResponse(entryId, uid) {
    const act = document.getElementById('kbInlineRespAction_' + uid)?.value || 'edit';
    const note = (document.getElementById('kbInlineRespNote_' + uid)?.value || '').trim();
    const rawAmt = document.getElementById('kbInlineRespAmt_' + uid)?.value || '';
    const adjAmt = act === 'edit' && rawAmt && Number(rawAmt) > 0 ? Number(rawAmt) : null;
    if (act === 'edit' && !note && !adjAmt) {
      alert('कृपया नोट या नई राशि दर्ज करें।');
      return;
    }
    respondKbProposal(entryId, act, { note, adjAmt });
  }

  function editProposalEntry(entryId) {
    const all = [...getEntries(), ...passbookContextEntries];
    const e = all.find(x => String(x.id) === String(entryId));
    if (!e) return;
    const custMob = cleanMob10(e.customer_mobile);
    if (typeof E()._kbSetActiveCustomer === 'function') {
      E()._kbSetActiveCustomer({
        mobile: custMob,
        name: e.customer_name || 'ग्राहक',
        place: e.customer_place || '',
        party_type: e.party_type || 'customer',
        short_code: e.short_code || genCode(custMob)
      });
    }
    const detModal = document.getElementById('kbTxDetailModal');
    if (detModal) detModal.style.display = 'none';
    openAddTxModal(e.tx_type || 'GAVE', { editEntry: e, openBillBuilder: true });
  }

  function setApprovePaidAmount(entryId, amt) {
    const inp = document.getElementById('kbApprovePaidInput_' + entryId);
    if (inp) inp.value = String(Math.max(0, Number(amt) || 0));
  }

  async function approveProposalToBahiKhata(entryId) {
    const all = [...getEntries(), ...passbookContextEntries];
    const e = all.find(x => String(x.id) === String(entryId));
    if (!e) return;

    const netAmt = Number(e.amount) || 0;
    const paidInp = document.getElementById('kbApprovePaidInput_' + entryId);
    const paidAmt = paidInp ? Math.max(0, Math.min(netAmt, Math.round((Number(paidInp.value) || 0) * 100) / 100)) : 0;
    const btn = document.getElementById('kbBtnApproveConvert_' + entryId);
    if (btn) { btn.disabled = true; btn.textContent = '⏳ सेव हो रहा है...'; }

    try {
      const nowIso = new Date().toISOString();
      // 1) Update existing proposal row in Supabase -> confirmed + paid_now_amount
      const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/khatabook_entries?id=eq.${encodeURIComponent(entryId)}`, {
        method: 'PATCH',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: 'Bearer ' + SUPABASE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify({
          proposal_status: 'confirmed',
          paid_now_amount: paidAmt,
          responded_at: nowIso
        })
      });

      const localAll = getEntries().map(x => {
        if (String(x.id) !== String(entryId)) return x;
        return Object.assign({}, x, {
          proposal_status: 'confirmed',
          paid_now_amount: paidAmt,
          responded_at: nowIso
        });
      });

      // 2) If Paid > 0, record linked GOT payment entry in Bahi Khata + Cloud
      if (paidAmt > 0) {
        const myMob = getMobileSafe() || cleanMob10(e.distributor_mobile) || '7049294111';
        const custMob = cleanMob10(e.customer_mobile);
        const payTx = {
          id: genUUID(),
          distributor_mobile: myMob,
          distributor_name: e.distributor_name || getUserNameSafe(),
          customer_mobile: custMob,
          customer_name: e.customer_name || 'ग्राहक',
          customer_place: e.customer_place || '',
          party_type: e.party_type || 'customer',
          tx_type: 'GOT',
          amount: paidAmt,
          bill_details: e.bill_no ? `💵 #${e.bill_no} भुगतान प्राप्त` : '💵 भुगतान प्राप्त',
          tx_date: new Date().toISOString().split('T')[0],
          due_date: null,
          short_code: genCode(custMob) + '_P' + Math.random().toString(36).slice(2, 5).toUpperCase(),
          linked_bill_no: e.bill_no || e.short_code,
          proposal_status: 'confirmed',
          proposed_by_mobile: myMob,
          created_at: nowIso,
          updated_at: nowIso
        };
        localAll.unshift(payTx);
        await pushKbEntryToCloudAsync(payTx);
      }

      saveEntries(localAll);
      passbookContextEntries = passbookContextEntries.map(x => String(x.id) === String(entryId)
        ? Object.assign({}, x, { proposal_status: 'confirmed', paid_now_amount: paidAmt, responded_at: nowIso })
        : x);

      renderKhatabookPro();
      const activeCust = typeof E()._kbGetActiveCustomer === 'function' ? E()._kbGetActiveCustomer() : null;
      if (activeCust && document.getElementById('kbCustomerLedgerModal')?.style.display === 'flex') {
        openCustomerLedger(activeCust.mobile);
      }
      openKbTxDetailModal(entryId);
      const dueRem = Math.max(0, Math.round((netAmt - paidAmt) * 100) / 100);
      if (patchRes.ok) {
        toast(`✅ बहीखाता में जुड़ गया! Paid: ₹${paidAmt.toLocaleString('en-IN')} | Udhar: ₹${dueRem.toLocaleString('en-IN')}`, 'success');
      } else {
        toast('⚠️ लोकल अपडेट हुआ, क्लाउड सिंक जांचें।', 'error');
      }
    } catch (err) {
      alert('⚠️ अपडेट त्रुटि: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Approve ➔ Add Bahi Khata'; }
    }
  }

  function copyKbShareLink(entryId, btnEl) {
    const all = [...getEntries(), ...passbookContextEntries];
    const e = all.find(x => String(x.id) === String(entryId));
    if (!e) return;
    const url = buildShareUrlForEntry(e);

    let copied = false;
    try {
      const host = document.getElementById('kbTxDetailModal') || document.getElementById('kbPublicPassbookModal') || document.body;
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:2px;height:2px;opacity:0;';
      host.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, url.length);
      copied = document.execCommand('copy');
      host.removeChild(ta);
    } catch (_) { }

    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(url).catch(() => { });
      copied = true;
    }

    const inp = document.getElementById('kbCopiedLinkBox_' + entryId);
    if (inp) {
      inp.style.display = 'block';
      inp.value = url;
      try { inp.select(); } catch (_) { }
    }

    const targetBtn = btnEl || document.getElementById('kbCopyLinkBtn_' + entryId);
    if (targetBtn) {
      const orig = targetBtn.dataset.origLabel || targetBtn.textContent;
      targetBtn.dataset.origLabel = orig;
      targetBtn.textContent = '✅ कॉपी हो गया!';
      targetBtn.style.background = '#15803d';
      setTimeout(() => {
        if (targetBtn) {
          targetBtn.textContent = orig;
          targetBtn.style.background = '#2563eb';
        }
      }, 2400);
    }
    toast(copied ? '🔗 लिंक कॉपी हो गया!' : '🔗 नीचे बॉक्स से लिंक कॉपी करें', 'success');
  }

  function openKbTxDetailModal(entryId, opts) {
    const all = [...getEntries(), ...passbookContextEntries];
    const e = all.find(x => String(x.id) === String(entryId));
    if (!e) return;

    let modal = document.getElementById('kbTxDetailModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'kbTxDetailModal';
      modal.className = 'game-modal-overlay';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:2147483640;align-items:center;justify-content:center;padding:10px;';
      document.body.appendChild(modal);
    }

    const netAmt = Number(e.amount) || 0;
    const isProp = e.proposal_status === 'pending_approval';
    const justSavedBanner = opts && opts.justSaved ? `
      <div style="background:${opts.cloudOk ? '#dcfce7' : '#fef3c7'};border:1px solid ${opts.cloudOk ? '#16a34a' : '#f59e0b'};color:${opts.cloudOk ? '#14532d' : '#92400e'};padding:8px 10px;border-radius:8px;font-size:0.78rem;font-weight:700;margin-bottom:8px;">
        ${opts.cloudOk
          ? (isProp ? '📩 प्रस्ताव सेव हो गया! नीचे से भेजें 👇' : '✅ बहीखाता बिल सेव हो गया!')
          : '⚠️ लोकल सेव हुआ है, क्लाउड त्रुटि: ' + esc(opts.cloudErr || '')}
      </div>
    ` : '';

    const statusBadge = isProp
      ? `<span style="background:#fef3c7;color:#92400e;padding:3px 9px;border-radius:12px;font-size:0.74rem;font-weight:700;">🟠 Proposal</span>`
      : (e.proposal_status === 'rejected'
        ? `<span style="background:#fee2e2;color:#991b1b;padding:3px 9px;border-radius:12px;font-size:0.74rem;font-weight:700;">❌ अस्वीकृत</span>`
        : (e.proposal_status === 'edited_by_counterparty'
          ? `<span style="background:#dbeafe;color:#1e40af;padding:3px 9px;border-radius:12px;font-size:0.74rem;font-weight:700;">✏️ अपडेटेड</span>`
          : `<span style="background:#dcfce7;color:#15803d;padding:3px 9px;border-radius:12px;font-size:0.74rem;font-weight:700;">✅ Bahi Khata</span>`));

    const shortDetailText = formatShortDetailLine(e);
    const myMob = getMobileSafe();
    const canDeleteEntry = Boolean(myMob && cleanMob10(e.distributor_mobile) === myMob);
    let localAttachSrc = null;
    try {
      if (e.bill_local_id) localAttachSrc = localStorage.getItem('AI_KB_ATTACH_' + e.bill_local_id);
    } catch (_) { }
    const localAttachHtml = localAttachSrc ? (
      localAttachSrc.startsWith('data:application/pdf')
        ? `<div style="margin-top:8px;padding:8px;background:#f1f5f9;border-radius:8px;font-size:0.76rem;"><a href="${localAttachSrc}" download="bill-${esc(e.bill_no || e.id)}.pdf" style="color:#0052cc;font-weight:700;">📄 संलग्न PDF बिल डाउनलोड/देखें</a></div>`
        : `<div style="margin-top:8px;text-align:center;border:1px solid #cbd5e1;border-radius:8px;padding:6px;background:#f8fafc;"><img src="${localAttachSrc}" alt="Attached Bill" style="max-width:100%;max-height:180px;border-radius:6px;object-fit:contain;"></div>`
    ) : '';

    modal.innerHTML = `
      <div style="background:#ffffff;border:2px solid #0f172a;border-radius:14px;width:100%;max-width:480px;max-height:88dvh;display:flex;flex-direction:column;overflow:hidden;color:#0f172a;">
        <div style="background:${isProp ? '#b45309' : '#0052cc'};color:#fff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;">
          <strong style="font-size:0.96rem;">${isProp ? '📩 Proposal' : '🧾 Digital Bill'}</strong>
          <button type="button" onclick="document.getElementById('kbTxDetailModal').style.display='none'" style="background:#dc2626;color:#fff;border:none;width:30px;height:30px;border-radius:50%;cursor:pointer;">✕</button>
        </div>
        <div style="padding:14px;overflow-y:auto;flex:1;min-height:0;-webkit-overflow-scrolling:touch;">
          ${justSavedBanner}
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            ${statusBadge}
            <span style="font-size:0.78rem;color:#475569;">📅 ${formatDateNice(e.tx_date)}</span>
          </div>
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:9px;padding:10px;margin-bottom:8px;">
            <div style="font-size:0.86rem;font-weight:800;color:#0f172a;">👤 ${esc(e.customer_name || 'ग्राहक')}</div>
            <div style="font-size:1.38rem;font-weight:800;color:${e.tx_type === 'GAVE' ? '#dc2626' : '#15803d'};margin-top:2px;">₹${netAmt.toLocaleString('en-IN')}</div>
            ${shortDetailText ? `<div style="font-size:0.80rem;color:#334155;margin-top:3px;">${esc(shortDetailText)}</div>` : ''}
            ${e.counterparty_note ? `<div style="font-size:0.74rem;color:#1e40af;background:#eff6ff;padding:5px 8px;border-radius:6px;margin-top:6px;">💬 नोट: ${esc(e.counterparty_note)}</div>` : ''}
          </div>
          ${renderBillInvoiceBlock(e)}
          ${localAttachHtml}
          ${renderProposalActionBox(e, 'detail')}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
            <button type="button" onclick="window.AarogyamKbPro.sendKbWhatsAppReminderForCustomer('${esc(e.customer_mobile)}','${esc(e.id)}')"
              style="background:#16a34a;color:#fff;border:none;padding:10px 8px;border-radius:8px;font-size:0.80rem;font-weight:700;cursor:pointer;">💬 WhatsApp भेजें</button>
            <button type="button" id="kbCopyLinkBtn_${esc(e.id)}" onclick="window.AarogyamKbPro.copyKbShareLink('${esc(e.id)}',this)"
              style="background:#2563eb;color:#fff;border:none;padding:10px 8px;border-radius:8px;font-size:0.80rem;font-weight:700;cursor:pointer;">🔗 लिंक कॉपी करें</button>
          </div>
          <input type="text" id="kbCopiedLinkBox_${esc(e.id)}" readonly onclick="this.select()"
            style="display:none;width:100%;margin-top:6px;padding:6px 8px;font-size:0.72rem;border:1px solid #93c5fd;border-radius:6px;background:#eff6ff;color:#1e3a8a;box-sizing:border-box;">
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button type="button" onclick="window.AarogyamKbPro.printDigitalBillCard('${esc(e.id)}')"
              style="flex:1;background:#0f172a;color:#fff;border:none;padding:9px;border-radius:8px;font-size:0.80rem;font-weight:700;cursor:pointer;">🖨️ प्रिंट / PDF</button>
            ${canDeleteEntry && e.proposal_status === 'confirmed' ? `<button type="button" onclick="window.AarogyamKbPro.editProposalEntry('${esc(e.id)}')"
              style="background:#eff6ff;color:#1d4ed8;border:1px solid #93c5fd;padding:9px 12px;border-radius:8px;font-size:0.78rem;font-weight:800;cursor:pointer;">✏️ एडिट</button>` : ''}
            ${canDeleteEntry ? `<button type="button" onclick="window.AarogyamKbPro.deleteKbSingleEntry('${esc(e.id)}')"
              style="background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;padding:9px 12px;border-radius:8px;font-size:0.78rem;font-weight:700;cursor:pointer;" title="यह एंट्री डिलीट करें">🗑️ डिलीट</button>` : ''}
          </div>
          ${renderLegalAndAdvisorBox(e)}
        </div>
      </div>
    `;
    modal.style.display = 'flex';
  }

  async function respondKbProposal(entryId, action, opts) {
    let note = (opts && opts.note) || '';
    let adjAmt = (opts && opts.adjAmt) || null;
    if (!opts && action === 'edit') {
      toggleInlineRespondBox(entryId + '_detail', 'edit');
      return;
    }
    if (!opts && action === 'reject') {
      note = 'ग्राहक द्वारा अस्वीकार / बदलाव अपेक्षित';
    }

    const myMob = getMobileSafe() || '9999999999';
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/fn_kb_respond_proposal`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: 'Bearer ' + SUPABASE_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_entry_id: entryId,
          p_actor_mobile: myMob,
          p_action: action,
          p_note: note,
          p_adjusted_amount: adjAmt
        })
      });
      const json = res.ok ? await res.json() : null;
      const nextStatus = json?.proposal_status || (action === 'reject' ? 'rejected' : (action === 'edit' ? 'edited_by_counterparty' : 'confirmed'));

      const patchLocal = (arr) => arr.map(x => {
        if (String(x.id) !== String(entryId)) return x;
        return Object.assign({}, x, {
          proposal_status: nextStatus,
          amount: json?.amount || adjAmt || x.amount,
          counterparty_note: note || x.counterparty_note,
          responded_at: new Date().toISOString()
        });
      });

      saveEntries(patchLocal(getEntries()));
      passbookContextEntries = patchLocal(passbookContextEntries);
      renderKhatabookPro();

      const activeCust = typeof E()._kbGetActiveCustomer === 'function' ? E()._kbGetActiveCustomer() : null;
      if (activeCust && document.getElementById('kbCustomerLedgerModal')?.style.display === 'flex') {
        openCustomerLedger(activeCust.mobile);
      }
      if (passbookContextEntries.length > 0 && document.getElementById('kbPublicPassbookModal')?.style.display === 'flex') {
        renderPassbookModalWithEntries(passbookContextEntries);
      }
      if (document.getElementById('kbTxDetailModal')?.style.display === 'flex') {
        openKbTxDetailModal(entryId);
      }
      toast(action === 'accept' ? '✅ प्रस्ताव स्वीकार कर पक्का हो गया!' : (action === 'edit' ? '✏️ आपका सुधार/नोट जुड़ गया!' : '❌ अस्वीकार चिह्नित हुआ'), 'success');
    } catch (err) {
      alert('⚠️ अपडेट त्रुटि: ' + err.message);
    }
  }

  function printDigitalBillCard(entryId) {
    const all = [...getEntries(), ...passbookContextEntries];
    const e = all.find(x => String(x.id) === String(entryId));
    if (!e) return;
    const { prodItems, deliveryFee } = splitBillItemsAndDelivery(e.bill_items);
    const isProp = e.proposal_status === 'pending_approval';
    const legalLine = isProp
      ? '⚠️ अस्वीकरण (Estimate Only): यह केवल उत्पाद अनुमान एवं जानकारी के लिए बनाया गया है, कोई GST बिल नहीं है। असली GST बिल केवल Netsurf World App से खरीद पर मिलेगा।'
      : 'ℹ️ सूचना: यह आपसी हिसाब विवरण है। आधिकारिक GST Bill केवल Netsurf World App से खरीद पर प्राप्त होगा। पक्के बिल व उपयोग सहायता हेतु अपने प्रोडक्ट सलाहकार से संपर्क करें।';

    const w = window.open('', '_blank', 'width=720,height=900');
    if (!w) { window.print(); return; }
    w.document.write(`
      <!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>${isProp ? 'Proposal' : 'Bill'} ${esc(e.bill_no || '')}</title>
      <style>body{font-family:Arial,sans-serif;padding:20px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}th{background:#f1f5f9}.r{text-align:right}.note{margin-top:16px;padding:10px;border:1px solid #94a3b8;background:#f8fafc;font-size:12px;line-height:1.45;border-radius:6px}</style>
      </head><body>
      <h2>${isProp ? '📩 ESTIMATE PROPOSAL' : '🧾 AAROGYAM DIGITAL BILL'} ${e.bill_no ? '#' + esc(e.bill_no) : ''}</h2>
      <p><strong>Product Advisor (सलाहकार):</strong> ${esc(e.distributor_name || 'Aarogyam Partner')} (📞 ${esc(e.distributor_mobile || '')})<br>
      <strong>Customer:</strong> ${esc(e.customer_name || '')} (${esc(e.customer_mobile || '')})<br>
      <strong>Date:</strong> ${esc(e.tx_date || '')}</p>
      ${prodItems.length > 0 ? `<table><thead><tr><th>Product (English)</th><th>Qty</th><th class="r">MRP</th><th class="r">Disc %</th><th class="r">Net ₹</th></tr></thead><tbody>
        ${prodItems.map(i => `<tr><td>${esc(i.name)} (${esc(i.pack_size || '')})</td><td>${i.qty}</td><td class="r">₹${i.mrp}</td><td class="r">${i.disc_pct}%</td><td class="r">₹${i.total}</td></tr>`).join('')}
        ${deliveryFee > 0 ? `<tr><td colspan="4"><strong>🚚 Delivery &amp; Packing Charge</strong></td><td class="r"><strong>₹${deliveryFee}</strong></td></tr>` : ''}
      </tbody></table>` : `<p>${esc(e.bill_details || '')}</p>`}
      <h3 class="r">${isProp ? 'Estimated Total:' : 'Final Amount:'} ₹${Number(e.amount).toLocaleString('en-IN')}</h3>
      ${Number(e.paid_now_amount) > 0 ? `<p class="r">Paid Now: ₹${Number(e.paid_now_amount).toLocaleString('en-IN')} | Balance Udhar: ₹${Math.max(0, Number(e.amount) - Number(e.paid_now_amount)).toLocaleString('en-IN')}</p>` : ''}
      <div class="note">${legalLine}<br><br><strong>👤 Product Advisor Contact:</strong> ${esc(e.distributor_name || 'Aarogyam Partner')} • 📞 ${esc(e.distributor_mobile || '')}</div>
      <script>setTimeout(()=>window.print(),300);</script></body></html>
    `);
    w.document.close();
  }

  function renderPassbookModalWithEntries(entries) {
    if (!entries || entries.length === 0) return;
    passbookContextEntries = entries.slice();
    const first = entries[0];
    const distNameEl = document.getElementById('kbPassbookDistributorName');
    const distDetEl = document.getElementById('kbPassbookDistributorDetails');
    const totDebEl = document.getElementById('kbPassbookTotalDebit');
    const totCredEl = document.getElementById('kbPassbookTotalCredit');
    const netBalEl = document.getElementById('kbPassbookNetBalance');
    const netMeaningEl = document.getElementById('kbPassbookNetBalanceMeaning');
    const dateRangeEl = document.getElementById('kbPassbookDateRange');
    const tableBody = document.getElementById('kbPassbookTableBody');
    const featSlot = document.getElementById('kbPassbookFeaturedBillSlot');

    // Auto-select highlighted entry (?code= match OR latest pending proposal OR latest entry with products)
    const urlCode = (() => {
      try { return new URLSearchParams(window.location.search).get('code') || ''; } catch (_) { return ''; }
    })();
    const validSortedDesc = entries.filter(e => Number(e.amount) > 0)
      .sort((a, b) => (b.tx_date || '').localeCompare(a.tx_date || '') || String(b.created_at || '').localeCompare(String(a.created_at || '')));
    const heroEntry = (urlCode && validSortedDesc.find(e => e.short_code === urlCode))
      || validSortedDesc.find(e => e.proposal_status === 'pending_approval')
      || validSortedDesc.find(e => Array.isArray(e.bill_items) && e.bill_items.length > 0)
      || validSortedDesc[0];

    if (featSlot) {
      if (heroEntry) {
        const isProp = heroEntry.proposal_status === 'pending_approval';
        featSlot.innerHTML = `
          <div style="border:2px solid ${isProp ? '#d97706' : '#0052cc'};border-radius:12px;padding:12px;background:${isProp ? '#fffbeb' : '#f8fafc'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <strong style="font-size:0.90rem;color:${isProp ? '#92400e' : '#0052cc'};">
                ${isProp ? '📩 आपके लिए उत्पाद प्रस्ताव व अनुमानित बिल' : '✅ आपका डिजिटल उत्पाद बिल एवं उपयोग गाइड'}
              </strong>
              <span style="font-size:0.72rem;color:#475569;">📅 ${formatDateNice(heroEntry.tx_date)}</span>
            </div>
            ${renderBillInvoiceBlock(heroEntry)}
            ${!heroEntry.bill_items || heroEntry.bill_items.length === 0 ? `<div style="font-size:0.82rem;color:#0f172a;padding:6px 0;">${esc(heroEntry.bill_details || '')} — <strong>₹${Number(heroEntry.amount).toLocaleString('en-IN')}</strong></div>` : ''}
            ${renderProposalActionBox(heroEntry, 'pb')}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;">
              <button type="button" onclick="window.AarogyamKbPro.printDigitalBillCard('${esc(heroEntry.id)}')"
                style="background:#0f172a;color:#fff;border:none;padding:8px;border-radius:7px;font-size:0.74rem;font-weight:700;cursor:pointer;">🖨️ प्रिंट / PDF</button>
              <button type="button" id="kbCopyLinkBtn_${esc(heroEntry.id)}" onclick="window.AarogyamKbPro.copyKbShareLink('${esc(heroEntry.id)}',this)"
                style="background:#2563eb;color:#fff;border:none;padding:8px;border-radius:7px;font-size:0.74rem;font-weight:700;cursor:pointer;">🔗 लिंक कॉपी करें</button>
            </div>
            <input type="text" id="kbCopiedLinkBox_${esc(heroEntry.id)}" readonly onclick="this.select()"
              style="display:none;width:100%;margin-top:6px;padding:6px 8px;font-size:0.72rem;border:1px solid #93c5fd;border-radius:6px;background:#eff6ff;color:#1e3a8a;box-sizing:border-box;">
            ${(() => {
              let refSid = '';
              try {
                const up = new URLSearchParams(window.location.search);
                refSid = up.get('share_id') || up.get('ref') || '';
              } catch (_) { }
              const sidParam = (refSid && /^AI[A-Z0-9]{4,12}$/i.test(refSid.trim())) ? ('?share_id=' + encodeURIComponent(refSid.trim().toUpperCase())) : '';
              return `<a href="/categories/netsurf-products.html${sidParam}" style="display:block;text-align:center;margin-top:8px;padding:9px;background:#0052cc;color:#ffffff;text-decoration:none;border-radius:8px;font-size:0.78rem;font-weight:700;">🛒 और उत्पाद देखें (Aarogyam Store)</a>`;
            })()}
            ${renderLegalAndAdvisorBox(heroEntry)}
          </div>
        `;
      } else {
        featSlot.innerHTML = '';
      }
    }

    // Manas §XXXII Referral Persistence Lock (AAROGYAM_REF_ID cookie + storage)
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get('share_id') || params.get('ref') || params.get('share_token');
      if (ref && /^AI[A-Z0-9]{4,12}$/i.test(String(ref).trim())) {
        const cleanRef = String(ref).trim().toUpperCase();
        localStorage.setItem('AAROGYAM_REF_ID', cleanRef);
        localStorage.setItem('AI_PENDING_REFERRAL', cleanRef);
        localStorage.setItem('aim_referral_id', cleanRef);
        localStorage.setItem('session_referral_code', cleanRef);
        document.cookie = 'AAROGYAM_REF_ID=' + encodeURIComponent(cleanRef) + ';path=/;max-age=31536000';
      }
    } catch (_) { }

    const sorted = entries.filter(e => Number(e.amount) > 0)
      .sort((a, b) => (a.tx_date || '').localeCompare(b.tx_date || '') || String(a.created_at || '').localeCompare(String(b.created_at || '')));

    let totalGave = 0;
    let totalGot = 0;
    let runBal = 0;
    const processed = sorted.map(e => {
      const isGave = e.tx_type === 'GAVE';
      const amt = Number(e.amount) || 0;
      if (e.proposal_status !== 'rejected' && e.proposal_status !== 'pending_approval') {
        if (isGave) { totalGave += amt; runBal += amt; }
        else { totalGot += amt; runBal -= amt; }
      }
      return { e, isGave, amt, balAfter: runBal };
    }).reverse();

    if (distNameEl) distNameEl.textContent = first.distributor_name || 'Aarogyam Partner';
    if (distDetEl) distDetEl.textContent = `${first.distributor_mobile || ''} • ग्राहक: ${first.customer_name || ''}`;
    if (totDebEl) totDebEl.textContent = '₹' + totalGave.toLocaleString('en-IN');
    if (totCredEl) totCredEl.textContent = '₹' + totalGot.toLocaleString('en-IN');

    const net = totalGave - totalGot;
    if (netBalEl) {
      netBalEl.textContent = net > 0 ? `₹${net.toLocaleString('en-IN')} Dr` : (net < 0 ? `₹${Math.abs(net).toLocaleString('en-IN')} Cr` : '₹0');
      netBalEl.style.color = net > 0 ? '#dc2626' : (net < 0 ? '#15803d' : '#475569');
    }
    if (netMeaningEl) {
      netMeaningEl.textContent = net > 0 ? '(बाकी लेना है)' : (net < 0 ? '(एडवांस जमा है)' : '(हिसाब चुकता)');
    }
    if (dateRangeEl && sorted.length > 0) {
      dateRangeEl.textContent = `(${formatDateNice(sorted[0].tx_date)} – ${formatDateNice(sorted[sorted.length - 1].tx_date)})`;
    }
    if (tableBody) {
      tableBody.innerHTML = processed.map(row => {
        const e = row.e;
        const hasBill = (Array.isArray(e.bill_items) && e.bill_items.length > 0) || Boolean(e.bill_no);
        const propTag = e.proposal_status === 'pending_approval' ? ' 🟠' : '';
        const billPill = hasBill ? `<div style="font-size:0.64rem;color:#0052cc;margin-top:2px;">🧾 बिल व उपयोग देखें</div>` : '';
        return `
          <tr onclick="window.AarogyamKbPro.openKbTxDetailModal('${esc(e.id)}')" style="cursor:pointer;" title="डिटेल / बिल देखें">
            <td style="border:1px solid #e5e7eb;padding:8px 6px;background:#ffffff;vertical-align:middle;">
              <div style="font-size:0.78rem;color:#111827;">${formatDateNice(e.tx_date)}${propTag}</div>
              ${e.bill_details ? `<div style="font-size:0.66rem;color:#475569;margin-top:2px;word-break:break-word;">${esc(e.bill_details)}</div>` : ''}
              ${billPill}
            </td>
            <td style="border:1px solid #e5e7eb;padding:8px 6px;text-align:right;background:#fdf2f2;color:#dc2626;font-size:0.82rem;white-space:nowrap;">${row.isGave ? '₹' + row.amt.toLocaleString('en-IN') : ''}</td>
            <td style="border:1px solid #e5e7eb;padding:8px 6px;text-align:right;background:#f0fdf4;color:#15803d;font-size:0.82rem;white-space:nowrap;">${!row.isGave ? '₹' + row.amt.toLocaleString('en-IN') : ''}</td>
            <td style="border:1px solid #e5e7eb;padding:8px 6px;text-align:right;background:#ffffff;color:${row.balAfter > 0 ? '#b91c1c' : '#15803d'};font-size:0.78rem;white-space:nowrap;">
              ₹${Math.abs(row.balAfter).toLocaleString('en-IN')}${row.balAfter > 0 ? ' Dr' : (row.balAfter < 0 ? ' Cr' : '')}
            </td>
          </tr>
        `;
      }).join('');
    }
    const modal = document.getElementById('kbPublicPassbookModal');
    if (modal) modal.style.display = 'flex';
  }

  function sendKbWhatsAppReminderForCustomer(mobile, txOrId) {
    const cleanMob = cleanMob10(mobile);
    const all = getEntries();
    const custEntries = all.filter(e => cleanMob10(e.customer_mobile) === cleanMob);
    if (custEntries.length === 0) return;

    const recentTx = typeof txOrId === 'string' ? all.find(x => String(x.id) === txOrId) : txOrId;
    const first = custEntries[0];
    let gave = 0, got = 0;
    filterActiveEntries(custEntries).forEach(e => {
      if (e.tx_type === 'GAVE') gave += Number(e.amount) || 0;
      else if (e.tx_type === 'GOT') got += Number(e.amount) || 0;
    });
    const net = gave - got;
    const shortCode = (recentTx && recentTx.short_code) || first.short_code || genCode(cleanMob);
    const link = `https://aarogyamindia.online/pages/myteam-bahikhata.html?code=${shortCode}&ref=${encodeURIComponent(getShareIdSafe())}`;
    const { prodItems, deliveryFee } = splitBillItemsAndDelivery(recentTx ? recentTx.bill_items : []);
    const isProp = recentTx && recentTx.proposal_status === 'pending_approval';
    const advName = getUserNameSafe();
    const advMob = getMobileSafe();

    const itemsText = prodItems.length > 0
      ? `\n🧾 *${isProp ? 'प्रस्तावित उत्पाद सूची (Estimate)' : 'खरीदे गए उत्पाद'}:*\n` +
        prodItems.map((i, n) => `${n + 1}. *${i.name}* (${i.pack_size || ''}) x${i.qty} @ MRP ₹${i.mrp} (-${i.disc_pct}%) = *₹${i.total}*`).join('\n') +
        (deliveryFee > 0 ? `\n🚚 *डिलीवरी चार्ज:* ₹${deliveryFee}` : '') + '\n'
      : '';
    const paidText = recentTx && Number(recentTx.paid_now_amount) > 0
      ? `💵 *प्राप्त भुगतान:* ₹${Number(recentTx.paid_now_amount).toLocaleString('en-IN')}\n`
      : '';

    let headerBlock = `📕 *आरोग्यम डिजिटल बहीखाता व उत्पाद सेवा*\nनमस्ते *${first.customer_name || 'जी'}* 🙏\n\n`;
    let middleBlock = '';
    if (isProp) {
      headerBlock = `📩 *उत्पाद प्रस्ताव एवं अनुमानित बिल (Estimate Proposal)*\nनमस्ते *${first.customer_name || 'जी'}* 🙏\nआपके लिए विशेष उत्पाद प्रस्ताव भेजा है:\n`;
      middleBlock = `${itemsText}💰 *अनुमानित कुल राशि:* *₹${Number(recentTx.amount).toLocaleString('en-IN')}*\n\n` +
        `✨ *प्रोडक्ट की बड़ी फ़ोटो व पूरी जानकारी देखने और प्रस्ताव स्वीकार/बदलने के लिए क्लिक करें:*\n${link}\n\n` +
        `⚠️ _नोट: यह बिल केवल सूचना व अनुमान के लिए बनाया गया है। वास्तविक GST बिल *Netsurf World App* से खरीद पर ही मिलेगा। ऑर्डर व पक्के बिल हेतु अपने प्रोडक्ट सलाहकार से संपर्क करें।_\n`;
    } else {
      const txLine = recentTx ? `✅ *खरीद / लेन-देन:* ₹${Number(recentTx.amount).toLocaleString('en-IN')} (${recentTx.tx_type === 'GAVE' ? 'उत्पाद विवरण' : 'भुगतान जमा'})\n` : '';
      const usageLine = prodItems.length > 0
        ? `💊 *उपयोग का तरीका:* लिंक खोलकर किसी भी प्रोडक्ट पर क्लिक करें — *कैसे उपयोग करना है (How to Use)* पूरी विधि मिल जाएगी!\n`
        : '';
      const udharReminder = net > 0
        ? `⏰ *उधारी रिमाइंडर (बाकी हिसाब):* *₹${net.toLocaleString('en-IN')}* जमा करना शेष है।\n`
        : `🟢 *कुल हिसाब:* चुकता / एडवांस ₹${Math.abs(net).toLocaleString('en-IN')}\n`;
      middleBlock = `${txLine}${itemsText}${paidText}${udharReminder}${usageLine}\n` +
        `📖 *पूरी पासबुक, उपयोग विधि व उत्पाद विवरण यहाँ देखें:*\n${link}\n\n` +
        `ℹ️ _नोट: वास्तविक GST बिल *Netsurf World App* से खरीद पर प्राप्त होगा। पक्के बिल व सहायता हेतु नीचे प्रोडक्ट सलाहकार से संपर्क करें।_\n`;
    }

    const footerBlock = `\n👤 *आपके प्रोडक्ट सलाहकार:* ${advName}\n📞 *संपर्क नंबर:* ${advMob}`;
    const msg = headerBlock + middleBlock + footerBlock;

    window.open(`https://api.whatsapp.com/send?phone=91${cleanMob}&text=${encodeURIComponent(msg)}`, '_blank');
  }

  function syncPartyTabButtons() {
    const cBtn = document.getElementById('kbTabCustomerBtn');
    const sBtn = document.getElementById('kbTabSupplierBtn');
    if (cBtn) {
      const act = currentPartyType === 'customer';
      cBtn.style.background = act ? '#ffffff' : 'transparent';
      cBtn.style.color = act ? '#1d4ed8' : '#e2e8f0';
      cBtn.style.boxShadow = act ? '0 2px 4px rgba(0,0,0,0.1)' : 'none';
    }
    if (sBtn) {
      const act = currentPartyType === 'supplier';
      sBtn.style.background = act ? '#ffffff' : 'transparent';
      sBtn.style.color = act ? '#1d4ed8' : '#e2e8f0';
      sBtn.style.boxShadow = act ? '0 2px 4px rgba(0,0,0,0.1)' : 'none';
    }
  }

  function setPartyType(type) {
    currentPartyType = (type === 'supplier') ? 'supplier' : 'customer';
    syncPartyTabButtons();
    renderKhatabookPro();
  }

  function setQuickFilter(f) {
    currentFilterQuick = f || 'all';
    const colorMap = { all: '#0052cc', dues: '#dc2626', advance: '#16a34a', pending: '#d97706' };
    document.querySelectorAll('#kbFilterChipsRow .kb-chip-btn').forEach(b => {
      const filterVal = b.getAttribute('data-filter');
      const act = filterVal === currentFilterQuick;
      b.classList.toggle('active', act);
      const activeBg = colorMap[filterVal] || '#dc2626';
      b.style.setProperty('background', act ? activeBg : '#ffffff', 'important');
      b.style.setProperty('color', act ? '#ffffff' : '#0f172a', 'important');
      b.style.setProperty('border-color', act ? activeBg : '#cbd5e1', 'important');
    });
    renderKhatabookPro();
  }

  function setSearch(q) {
    currentSearch = String(q || '').toLowerCase().trim();
    renderKhatabookPro();
  }

  function handleKbLocalAttachment(input) {
    if (!input || !input.files || !input.files[0]) return;
    const file = input.files[0];
    const preview = document.getElementById('kbTxAttachmentPreview');
    if (file.type && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
          const canvas = document.createElement('canvas');
          const maxDim = 600;
          let w = img.width, h = img.height;
          if (w > h && w > maxDim) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else if (h > maxDim) { w = Math.round((w * maxDim) / h); h = maxDim; }
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          activeLocalAttachDataUrl = canvas.toDataURL('image/webp', 0.65);
          activeLocalAttachLabel = file.name || 'Bill Photo';
          if (preview) {
            preview.innerHTML = `<div style="display:flex;align-items:center;gap:6px;"><img src="${activeLocalAttachDataUrl}" style="width:32px;height:32px;border-radius:4px;object-fit:cover;border:1px solid #16a34a;"><span>✅ ${esc(activeLocalAttachLabel)} संलग्न</span></div>`;
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    } else if (file.size <= 900 * 1024) {
      const reader = new FileReader();
      reader.onload = function (ev) {
        activeLocalAttachDataUrl = ev.target.result;
        activeLocalAttachLabel = file.name || 'Document.pdf';
        if (preview) preview.innerHTML = `<span>📄 ✅ ${esc(activeLocalAttachLabel)} संलग्न</span>`;
      };
      reader.readAsDataURL(file);
    } else {
      alert('PDF साइज 900KB से कम चुनें (लोकल स्टोरेज सुरक्षा हेतु)।');
    }
  }

  async function deleteKbSingleEntry(entryId) {
    if (!entryId) return;
    if (!confirm('क्या आप वाकई यह एंट्री डिलीट करना चाहते हैं?')) return;
    const all = getEntries();
    const target = all.find(x => String(x.id) === String(entryId));
    const filtered = all.filter(x => String(x.id) !== String(entryId));
    saveEntries(filtered);
    passbookContextEntries = passbookContextEntries.filter(x => String(x.id) !== String(entryId));

    try {
      await fetch(`${SUPABASE_URL}/rest/v1/khatabook_entries?id=eq.${encodeURIComponent(entryId)}`, {
        method: 'DELETE',
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
      });
    } catch (_) { }

    const detModal = document.getElementById('kbTxDetailModal');
    if (detModal) detModal.style.display = 'none';
    renderKhatabookPro();
    const activeCust = typeof E()._kbGetActiveCustomer === 'function' ? E()._kbGetActiveCustomer() : null;
    if (activeCust && document.getElementById('kbCustomerLedgerModal')?.style.display === 'flex') {
      openCustomerLedger(activeCust.mobile);
    } else if (target && document.getElementById('kbCustomerLedgerModal')?.style.display === 'flex') {
      openCustomerLedger(target.customer_mobile);
    }
    toast('🗑️ एंट्री डिलीट हो गई!', 'info');
  }

  function openCustomerPassbookDirect() {
    const cust = typeof E()._kbGetActiveCustomer === 'function' ? E()._kbGetActiveCustomer() : null;
    if (!cust) return;
    const cleanMob = cleanMob10(cust.mobile);
    const list = getEntries().filter(e =>
      (cleanMob10(e.customer_mobile) === cleanMob || cleanMob10(e.distributor_mobile) === cleanMob) && Number(e.amount) > 0
    );
    if (list.length === 0) {
      toast('ℹ️ अभी इस खाते में कोई लेन-देन या प्रस्ताव नहीं जुड़ा है।', 'info');
      return;
    }
    renderPassbookModalWithEntries(list);
  }

  function callPassbookSupport() {
    const advMob = cleanMob10((passbookContextEntries[0] && passbookContextEntries[0].distributor_mobile) || getMobileSafe());
    if (advMob) window.location.href = 'tel:+91' + advMob;
  }

  function whatsappPassbookSupport() {
    const advMob = cleanMob10((passbookContextEntries[0] && passbookContextEntries[0].distributor_mobile) || getMobileSafe());
    if (advMob) {
      window.open(`https://api.whatsapp.com/send?phone=91${advMob}&text=${encodeURIComponent('नमस्ते! मुझे अपनी पासबुक व उत्पादों के बारे में जानकारी चाहिए।')}`, '_blank');
    }
  }

  function wrapHandleKbEditPartySubmit(origHandler) {
    return async function (ev) {
      const cust = typeof E()._kbGetActiveCustomer === 'function' ? E()._kbGetActiveCustomer() : null;
      if (typeof origHandler === 'function') origHandler(ev);
      if (!cust) return;
      const newName = (document.getElementById('kbEditPartyName')?.value || '').trim();
      const newPlace = (document.getElementById('kbEditPartyPlace')?.value || '').trim();
      const radios = document.getElementsByName('kbEditPartyTypeRadio');
      let newType = cust.party_type || 'customer';
      for (const r of radios) { if (r.checked) { newType = r.value; break; } }
      const myMob = getMobileSafe();
      if (newName && myMob) {
        try {
          await fetch(`${SUPABASE_URL}/rest/v1/khatabook_entries?distributor_mobile=eq.${encodeURIComponent(myMob)}&customer_mobile=eq.${encodeURIComponent(cleanMob10(cust.mobile))}`, {
            method: 'PATCH',
            headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ customer_name: newName, customer_place: newPlace, party_type: newType })
          });
        } catch (_) { }
      }
    };
  }

  function wireETailerAliases() {
    const et = window.AarogyamETailer;
    if (!et) return;
    et.filterKhatabookList = setSearch;
    et.setKhatabookQuickFilter = setQuickFilter;
    et.setKhatabookPartyType = setPartyType;
    et.handleKbLocalAttachment = handleKbLocalAttachment;
    et.deleteKbTransaction = deleteKbSingleEntry;
    et.openCustomerPassbookDirect = openCustomerPassbookDirect;
    et.callPassbookSupport = callPassbookSupport;
    et.whatsappPassbookSupport = whatsappPassbookSupport;
    if (typeof et.handleKbEditPartySubmit === 'function' && !et.handleKbEditPartySubmit._kbProWrapped) {
      const wrapped = wrapHandleKbEditPartySubmit(et.handleKbEditPartySubmit);
      wrapped._kbProWrapped = true;
      et.handleKbEditPartySubmit = wrapped;
    }
  }

  // Expose Upgraded Engine API
  window.AarogyamKbPro = {
    loadKbEntriesFromSupabase,
    renderKhatabookPro,
    openCustomerLedger,
    openAddTxModal,
    kbCalcPress,
    handleDirectAmountInput,
    saveKbTransaction,
    sendKbWhatsAppReminderForCustomer,
    renderPassbookModalWithEntries,
    toggleBillBuilderPanel,
    renderProductPickerList,
    setProductCategoryFilter,
    changeProductQtyById,
    setBillDeliveryCharge,
    syncBillTotalsToTxForm,
    openKbProductShowcaseModal,
    addProductToBill,
    addCustomProductToBill,
    updateBillItemField,
    applyGlobalBillDiscount,
    updatePartialPaymentPreview,
    fillFullPaidNow,
    setTxProposalMode,
    openKbTxDetailModal,
    toggleInlineRespondBox,
    submitInlineProposalResponse,
    copyKbShareLink,
    setApprovePaidAmount,
    editProposalEntry,
    approveProposalToBahiKhata,
    deleteKbSingleEntry,
    handleKbLocalAttachment,
    openCustomerPassbookDirect,
    callPassbookSupport,
    whatsappPassbookSupport,
    respondKbProposal,
    printDigitalBillCard,
    setPartyType,
    setQuickFilter,
    setSearch,
    evalSafeMath
  };

  wireETailerAliases();
  hydrateRealShareIdFromProfile();

  // Instant 0ms First-Paint as soon as DOM parses
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      wireETailerAliases();
  hydrateRealShareIdFromProfile();
      if (document.getElementById('kbCustomerList')) renderKhatabookPro();
    });
  } else {
    wireETailerAliases();
  hydrateRealShareIdFromProfile();
    if (document.getElementById('kbCustomerList')) renderKhatabookPro();
  }
})(window, document);
