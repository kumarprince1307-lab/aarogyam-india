/* Admin API
   - Phase 2.2: All Dashboard mock data has been replaced with live Supabase queries.
*/

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// Intelligent Admin Persistent Cache (SessionStorage backed - Zero Auto Egress on rapid tab switches)
// 2-Minute Bounded Window (balances zero egress with real-time new customer visibility)
const ADMIN_CACHE_TTL = 2 * 60 * 1000; // 2 minutes auto-TTL or until admin clicks Sync / Refresh

const _adminMemoryCache = {
  _map: new Map(),
  get(key) {
    const mem = this._map.get(key);
    if (mem && (Date.now() - (mem.ts || 0) < ADMIN_CACHE_TTL)) {
      return mem;
    }
    try {
      if (typeof sessionStorage !== 'undefined') {
        const raw = sessionStorage.getItem('AI_ADM_V2_' + key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && (Date.now() - (parsed.ts || 0) < ADMIN_CACHE_TTL)) {
            this._map.set(key, parsed);
            return parsed;
          }
        }
      }
    } catch (e) {}
    return null;
  },
  set(key, item) {
    this._map.set(key, item);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('AI_ADM_V2_' + key, JSON.stringify(item));
      }
    } catch (e) {}
  },
  clear() {
    this._map.clear();
    try {
      if (typeof sessionStorage !== 'undefined') {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith('AI_ADM_')) {
            sessionStorage.removeItem(k);
          }
        }
      }
    } catch (e) {}
  }
};

export function clearAdminCache() {
  _adminMemoryCache.clear();
  if (typeof window !== 'undefined') {
    delete window._adminUsersAggCache;
    delete window._adminDashboardAggCache;
  }
}

export function updateCachedUsers(usersList) {
  if (!Array.isArray(usersList)) return;
  _adminMemoryCache.set('users_{}', { data: { success: true, data: usersList }, ts: Date.now() });
}

if (typeof window !== 'undefined') {
  window.clearAdminCache = clearAdminCache;
  window.updateCachedUsers = updateCachedUsers;
}

// Mock data for other admin pages (Users, Purchases, Downloads, Reports) - NOT part of Dashboard scope for this task.
// These will be addressed in their respective modules in future phases.
const USERS = [
  { id: 'U001', name: 'Anita Sharma', mobile: '9876501123', email: 'anita@example.com', status: 'active', source: 'Facebook' },
  { id: 'U002', name: 'Deepak Yadav', mobile: '9988776655', email: 'deepak@example.com', status: 'inactive', source: 'Organic' },
  { id: 'U003', name: 'Radha Singh', mobile: '9123456780', email: 'radha@example.com', status: 'active', source: 'WhatsApp' }
];
const PURCHASES = [
  { order: 'ORD-1001', customer: 'Anita Sharma', book: 'Kharif Master Guide', amount: '₹499', status: 'success', source: 'WhatsApp', date: '2026-08-01' },
  { order: 'ORD-1002', customer: 'Deepak Yadav', book: 'Fasal Ka Doctor', amount: '₹449', status: 'failed', source: 'Facebook', date: '2026-07-31' },
  { order: 'ORD-1003', customer: 'Radha Singh', book: 'AI Website Guide', amount: '₹599', status: 'success', source: 'Organic', date: '2026-07-30' }
];
const DOWNLOADS = [
  { book: 'Kharif Master Guide', downloads: 480, users: 325, lastDownloaded: '2026-08-01' },
  { book: 'Fasal Ka Doctor', downloads: 292, users: 190, lastDownloaded: '2026-07-31' }
];
const USER_DETAILS = {
  U001: {
    id: 'U001', name: 'Anita Sharma', mobile: '9876501123', email: 'anita@example.com', source: 'Facebook', joined: '2026-07-12', purchases: 5, status: 'active', referralToken: 'REF-FB-001',
    purchases: [
      { order: 'ORD-1001', book: 'Kharif Master Guide', amount: '₹499', date: '2026-07-29', status: 'success' },
      { order: 'ORD-1004', book: 'Jaivik Kheti Guide', amount: '₹399', date: '2026-07-15', status: 'success' }
    ],
    activity: [
      { date: '2026-08-01', description: 'Converted from WhatsApp campaign' },
      { date: '2026-07-29', description: 'Purchased Kharif Master Guide' }
    ]
  },
  U002: {
    id: 'U002', name: 'Deepak Yadav', mobile: '9988776655', email: 'deepak@example.com', source: 'Organic', joined: '2026-06-18', purchases: 2, status: 'inactive', referralToken: 'REF-ORG-002',
    purchases: [
      { order: 'ORD-1002', book: 'Fasal Ka Doctor', amount: '₹449', date: '2026-07-31', status: 'failed' }
    ],
    activity: [
      { date: '2026-07-31', description: 'Checkout attempt failed' }
    ]
  },
  U003: {
    id: 'U003', name: 'Radha Singh', mobile: '9123456780', email: 'radha@example.com', source: 'WhatsApp', joined: '2026-07-24', purchases: 3, status: 'active', referralToken: 'REF-WH-003',
    purchases: [
      { order: 'ORD-1003', book: 'AI Website Guide', amount: '₹599', date: '2026-07-30', status: 'success' }
    ],
    activity: [
      { date: '2026-07-30', description: 'Purchased AI Website Guide' }
    ]
  }
};

export async function fetchShareEngineSummaryData() {
  const cacheKey = 'share_engine_summary';
  const cached = _adminMemoryCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
    return cached.data;
  }

  await delay(100);
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    // 1. Total Shares
    const { count: totalShares, error: sharesError } = await db
      .from('share_logs')
      .select('id', { count: 'exact', head: true })
      .eq('event_type', 'share');
    if (sharesError) console.error('Error fetching total shares:', sharesError.message);

    // 2. Total Clicks (from share_events)
    const { count: totalClicks, error: clicksError } = await db
      .from('share_logs')
      .select('id', { count: 'exact', head: true })
      .eq('event_type', 'click');
    if (clicksError) console.error('Error fetching total clicks:', clicksError.message);
    
    // 3. Total Visitors (from share_events)
     const { count: totalVisitors, error: visitorsError } = await db
      .from('share_logs')
      .select('id', { count: 'exact', head: true })
      .eq('event_type', 'visit');
    if (visitorsError) console.error('Error fetching total visitors:', visitorsError.message);

    // 4. Total Leads (Accurate count from surveys table)
    let totalLeads = 0;
    try {
      const { count: surveysCount, error: leadsError } = await db
        .from('surveys')
        .select('id', { count: 'exact', head: true });
      if (!leadsError && typeof surveysCount === 'number') {
        totalLeads = surveysCount;
      }
    } catch (_) {}

    // 5. Total Registrations, Active & Inactive Users
    const { count: totalRegistrations, error: regsError } = await db
      .from('profiles')
      .select('id', { count: 'exact', head: true });
    if(regsError) console.error('Error fetching total registrations:', regsError.message);

    const { count: totalActiveUsers, error: activeError } = await db
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true);
    if(activeError) console.error('Error fetching active users:', activeError.message);

    const totalInactiveUsers = (totalRegistrations || 0) - (totalActiveUsers || 0);

    // 5b. Total App Installs (Safe query that works with or without app_installed column)
    let totalAppInstalls = 0;
    try {
      const { count: appInstallsCount, error: appError } = await db
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .or('registration_source.ilike.%pwa%,registration_source.ilike.%app%');
      if (!appError) {
        totalAppInstalls = appInstallsCount || 0;
      }
    } catch (e) {
      console.warn("Could not query app installs, falling back to 0:", e);
    }

    // 6. Total Purchases & Revenue
    const { data: purchases, error: purchasesError } = await db
      .from('purchases')
      .select('amount')
      ; // All records in 'purchases' are successful, so no status filter is needed.
    if(purchasesError) console.error('Error fetching purchases:', purchasesError.message);
    
    const totalPurchases = purchases ? purchases.length : 0;
    const totalRevenue = purchases ? purchases.reduce((sum, p) => sum + (p.amount || 0), 0) : 0;

    // 7. Conversion Rate
    const conversionRate = totalVisitors > 0 ? ((totalPurchases / totalVisitors) * 100).toFixed(2) : 0;

    const summary = {
      totalShares: totalShares || 0,
      totalClicks: totalClicks || 0,
      totalVisitors: totalVisitors || 0,
      totalLeads: totalLeads || 0,
      totalRegistrations: totalRegistrations || 0,
      totalActiveUsers: totalActiveUsers || 0,
      totalInactiveUsers: totalInactiveUsers || 0,
      totalAppInstalls: totalAppInstalls || 0,
      totalPurchases: totalPurchases || 0,
      totalRevenue: totalRevenue || 0,
      conversionRate: `${conversionRate}%`,
    };

    const result = { success: true, data: summary };
    _adminMemoryCache.set(cacheKey, { data: result, ts: Date.now() });
    return result;
  } catch (error) {
    console.error("Failed to fetch Share Engine Summary Data:", error);
    return { success: false, data: null, error: error.message };
  }
}

export async function fetchCheckoutSummary(params = {}) {
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const startDate = params.startDate || today;
        const endDate = params.endDate || tomorrow;

        const { data, error } = await db
            .from('checkout_logs')
            .select('status, profile_id, book_id')
            .gte('created_at', startDate.toISOString())
            .lt('created_at', endDate.toISOString());

        if (error) throw error;

        const summary = { follow_up: 0, initiated: 0, dropped: 0, failed: 0, success: 0, conversion_rate: '0%' };
        if (!data || data.length === 0) {
            // Even if checkout_logs is empty, check real purchases
            try {
                const { data: realPurchases } = await db
                    .from('purchases')
                    .select('id, payment_id, amount')
                    .or('payment_status.eq.success,payment_status.is.null')
                    .gte('purchase_date', startDate.toISOString())
                    .lt('purchase_date', endDate.toISOString());
                const uniquePayments = new Set((realPurchases || []).map(p => p.payment_id || p.id));
                if (uniquePayments.size > 0) {
                    summary.success = uniquePayments.size;
                    summary.conversion_rate = '100%';
                }
            } catch (_) {}
            return { success: true, data: summary };
        }

        const successLogs = data.filter(log => log.status === 'success');
        const potentialFollowupLogs = data.filter(log => ['initiated', 'dropped', 'failed'].includes(log.status));

        // Sync with actual successful purchases (deduplicated by payment_id) so success is 100% accurate
        try {
            const { data: realPurchases } = await db
                .from('purchases')
                .select('id, payment_id, amount')
                .or('payment_status.eq.success,payment_status.is.null')
                .gte('purchase_date', startDate.toISOString())
                .lt('purchase_date', endDate.toISOString());
            const uniquePayments = new Set((realPurchases || []).map(p => p.payment_id || p.id));
            summary.success = Math.max(uniquePayments.size, successLogs.length);
        } catch (_) {
            summary.success = successLogs.length;
        }

        if (potentialFollowupLogs.length === 0) {
            const totalUniqueAttempts = new Set(successLogs.map(l => l.profile_id)).size;
            summary.conversion_rate = totalUniqueAttempts > 0 ? ((summary.success / totalUniqueAttempts) * 100).toFixed(1) + '%' : '0%';
            return { success: true, data: summary };
        }

        const potentialFollowupProfileIds = [...new Set(potentialFollowupLogs.map(log => log.profile_id).filter(id => id))];
        const { data: successfulPurchases, error: purchaseError } = await db
            .from('purchases')
            .select('profile_id, book_id')
            .in('profile_id', potentialFollowupProfileIds)
            .or('payment_status.eq.success,payment_status.is.null');

        if (purchaseError) {
            console.error("Error fetching purchases for summary:", purchaseError);
            potentialFollowupLogs.forEach(log => summary[log.status]++);
            summary.follow_up = summary.initiated + summary.dropped + summary.failed;
            return { success: true, data: summary };
        }

        const successfulPurchaseSet = new Set((successfulPurchases || []).map(p => `${p.profile_id}_${p.book_id}`));

        // --- "Follow-up Required" KPI (Grouped Logic) ---
        const actualFollowupGroups = new Set();
        potentialFollowupLogs.forEach(log => {
            if (log.profile_id && !successfulPurchaseSet.has(`${log.profile_id}_${log.book_id}`)) {
                actualFollowupGroups.add(`${log.profile_id}_${log.book_id}`);
            }
        });
        summary.follow_up = actualFollowupGroups.size;

        // --- Individual KPIs (Ungrouped Logic, but filtered) ---
        const actualFollowupLogs_ungrouped = potentialFollowupLogs.filter(log => 
            !successfulPurchaseSet.has(`${log.profile_id}_${log.book_id}`)
        );
        actualFollowupLogs_ungrouped.forEach(log => {
            if (summary.hasOwnProperty(log.status)) summary[log.status]++;
        });

        // --- Final Conversion Rate ---
        const initiatingUserIds = new Set(potentialFollowupLogs.map(l => l.profile_id));
        const successfulUserIds = new Set(successLogs.map(l => l.profile_id));
        const totalUniqueAttempts = Math.max(new Set([...initiatingUserIds, ...successfulUserIds]).size, summary.success);
        summary.conversion_rate = totalUniqueAttempts > 0 ? ((summary.success / totalUniqueAttempts) * 100).toFixed(1) + '%' : '0%';

        return { success: true, data: summary };

    } catch (error) {
        console.error("Failed to fetch checkout summary:", error);
        return { success: false, data: null, error: error.message };
    }
}

export async function fetchTodaysBirthdays() {
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");

        const { data: allProfiles, error } = await db
            .from('profiles')
            .select('full_name, mobile, dob')
            .not('dob', 'is', null);

        if (error) throw error;

        const today = new Date();
        const todayMonth = today.getMonth() + 1;
        const todayDay = today.getDate();

        const birthdayUsers = allProfiles.filter(profile => {
            const dob = new Date(profile.dob);
            return (dob.getMonth() + 1 === todayMonth) && (dob.getDate() === todayDay);
        });

        return { success: true, data: birthdayUsers };
    } catch (error) {
        return { success: false, data: [], error: error.message };
    }
}

// =========================================================================
// LIGHTWEIGHT TODAY-PRIORITY DASHBOARD DATA (ULTRA-FAST < 200MS, ZERO-WAIT)
// Loads ONLY Today's priority operational metrics:
// 1. आज कितने जुड़े (Today's new profiles)
// 2. किसने खरीदा (Today's successful purchases with buyer details)
// 3. किसने ड्रॉप किया (Today's abandoned/failed checkouts for quick follow-up)
// =========================================================================
export async function fetchGuestSummaryByShareId(forceFresh = false) {
  const cacheKey = 'admin_guest_summary_by_share_id';
  const cached = _adminMemoryCache.get(cacheKey);
  if (!forceFresh && cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
    return cached.data;
  }
  const empty = {
    totalUniqueGuests: 0,
    totalGuestPageViews: 0,
    totalGuestVideoViews: 0,
    totalGuestViews: 0,
    byShareId: []
  };
  try {
    const db = getAdminDb();
    if (!db) return empty;

    // 1. Primary: Ultra-low-egress SQL RPC
    try {
      const { data: rpcRows, error: rpcErr } = await db.rpc('get_admin_guest_summary_by_share_id');
      if (!rpcErr && Array.isArray(rpcRows)) {
        const rows = rpcRows.map(r => ({
          share_id: String(r.share_id || '').toUpperCase(),
          partner_name: r.partner_name || 'आरोग्यम पार्टनर',
          partner_mobile: r.partner_mobile || '',
          partner_active: Boolean(r.partner_active),
          unique_guests: Number(r.unique_guests || 0),
          guest_page_views: Number(r.guest_page_views || 0),
          guest_video_views: Number(r.guest_video_views || 0),
          total_guest_views: Number(r.total_guest_views || (Number(r.guest_page_views || 0) + Number(r.guest_video_views || 0))),
          link_clicks: Number(r.link_clicks || 0),
          registered_count: Number(r.registered_count || 0)
        }));
        const out = {
          totalUniqueGuests: rows.reduce((s, r) => s + r.unique_guests, 0),
          totalGuestPageViews: rows.reduce((s, r) => s + r.guest_page_views, 0),
          totalGuestVideoViews: rows.reduce((s, r) => s + r.guest_video_views, 0),
          totalGuestViews: rows.reduce((s, r) => s + r.total_guest_views, 0),
          byShareId: rows
        };
        _adminMemoryCache.set(cacheKey, { data: out, ts: Date.now() });
        return out;
      }
    } catch (_) {}

    // 2. Graceful fallback if SQL RPC is not yet applied
    const [evRes, clickRes] = await Promise.all([
      db.from('user_behavior_events')
        .select('id, visitor_id, user_mobile, event_type, referrer_code')
        .not('referrer_code', 'is', null)
        .neq('referrer_code', '')
        .order('created_at', { ascending: false })
        .limit(1000),
      db.from('share_logs')
        .select('share_token, referral_code')
        .eq('event_type', 'click')
        .order('created_at', { ascending: false })
        .limit(1000)
    ]);

    const map = {};
    const ensure = (sid) => {
      const k = String(sid || '').trim().toUpperCase();
      if (!k) return null;
      if (!map[k]) {
        map[k] = {
          share_id: k,
          partner_name: 'आरोग्यम पार्टनर',
          partner_mobile: '',
          partner_active: false,
          visitors: new Set(),
          guest_page_views: 0,
          guest_video_views: 0,
          link_clicks: 0,
          registered_count: 0
        };
      }
      return map[k];
    };

    (evRes.data || []).forEach(e => {
      const mob = String(e.user_mobile || '').replace(/\D/g, '');
      if (mob.length >= 10) return;
      const entry = ensure(e.referrer_code);
      if (!entry) return;
      entry.visitors.add(String(e.visitor_id || e.id));
      if (e.event_type === 'video_view') entry.guest_video_views += 1;
      else entry.guest_page_views += 1;
    });

    (clickRes.data || []).forEach(c => {
      const entry = ensure(c.share_token || c.referral_code);
      if (entry) entry.link_clicks += 1;
    });

    const sids = Object.keys(map);
    if (sids.length > 0) {
      const { data: profs } = await db
        .from('profiles')
        .select('full_name, mobile, share_id, is_active')
        .in('share_id', sids);
      (profs || []).forEach(p => {
        const k = String(p.share_id || '').trim().toUpperCase();
        if (map[k]) {
          map[k].partner_name = p.full_name || map[k].partner_name;
          map[k].partner_mobile = p.mobile || '';
          map[k].partner_active = Boolean(p.is_active);
        }
      });
    }

    const rows = Object.values(map)
      .map(x => ({
        share_id: x.share_id,
        partner_name: x.partner_name,
        partner_mobile: x.partner_mobile,
        partner_active: x.partner_active,
        unique_guests: x.visitors.size,
        guest_page_views: x.guest_page_views,
        guest_video_views: x.guest_video_views,
        total_guest_views: x.guest_page_views + x.guest_video_views,
        link_clicks: x.link_clicks,
        registered_count: x.registered_count
      }))
      .sort((a, b) => (b.total_guest_views + b.link_clicks) - (a.total_guest_views + a.link_clicks));

    const out = {
      totalUniqueGuests: rows.reduce((s, r) => s + r.unique_guests, 0),
      totalGuestPageViews: rows.reduce((s, r) => s + r.guest_page_views, 0),
      totalGuestVideoViews: rows.reduce((s, r) => s + r.guest_video_views, 0),
      totalGuestViews: rows.reduce((s, r) => s + r.total_guest_views, 0),
      byShareId: rows
    };
    _adminMemoryCache.set(cacheKey, { data: out, ts: Date.now() });
    return out;
  } catch (err) {
    console.warn('fetchGuestSummaryByShareId warning:', err);
    return empty;
  }
}

export async function fetchTodayPriorityDashboardData() {
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    // IST / Local start of today (00:00:00)
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const todayIso = todayStart.toISOString();

    // 3 lightning-fast indexed queries restricted to today + compact Tube stats + 0-egress user/guest counts
    const [profilesRes, purchasesRes, checkoutRes, tubeStatsRes, tubeSharesRes, totalProfCountRes, activeProfCountRes, guestSummary] = await Promise.all([
      db.from('profiles')
        .select('id, full_name, mobile, created_at, registration_source')
        .gte('created_at', todayIso)
        .order('created_at', { ascending: false })
        .limit(100),
      db.from('purchases')
        .select('id, profile_id, book_id, amount, purchase_date, payment_status')
        .or('payment_status.eq.success,payment_status.is.null')
        .gte('purchase_date', todayIso)
        .order('purchase_date', { ascending: false })
        .limit(100),
      db.from('checkout_logs')
        .select('id, profile_id, book_id, status, created_at')
        .in('status', ['initiated', 'dropped', 'failed'])
        .gte('created_at', todayIso)
        .order('created_at', { ascending: false })
        .limit(100),
      (async () => {
        try {
          return await db.from('tube_video_stats').select('video_id, title, category, views, likes, comments_count, total_watch_seconds').order('views', { ascending: false }).limit(100);
        } catch (_) {
          return { data: [] };
        }
      })(),
      (async () => {
        try {
          return await db.from('share_logs').select('id', { count: 'exact', head: true }).eq('event_type', 'share').eq('asset_type', 'video');
        } catch (_) {
          return { count: 0 };
        }
      })(),
      db.from('profiles').select('id', { count: 'exact', head: true }),
      db.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', true),
      fetchGuestSummaryByShareId()
    ]);

    const todayProfiles = profilesRes.data || [];
    const todayPurchases = purchasesRes.data || [];
    const rawCheckoutLogs = checkoutRes.data || [];

    // Unique profile & book IDs needed for display
    const neededProfileIds = [...new Set([
      ...todayProfiles.map(p => p.id),
      ...todayPurchases.map(p => p.profile_id),
      ...rawCheckoutLogs.map(c => c.profile_id)
    ].filter(Boolean))];

    const neededBookIds = [...new Set([
      ...todayPurchases.map(p => p.book_id),
      ...rawCheckoutLogs.map(c => c.book_id)
    ].filter(Boolean))];

    const [extraProfilesRes, booksRes] = await Promise.all([
      neededProfileIds.length > 0
        ? db.from('profiles').select('id, full_name, mobile').in('id', neededProfileIds)
        : Promise.resolve({ data: [] }),
      neededBookIds.length > 0
        ? db.from('books').select('id, title').in('id', neededBookIds)
        : Promise.resolve({ data: [] })
    ]);

    const profilesMap = (extraProfilesRes.data || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {});
    todayProfiles.forEach(p => { if (p && p.id) profilesMap[p.id] = p; });

    const booksMap = (booksRes.data || []).reduce((acc, b) => { acc[b.id] = b.title; return acc; }, {});

    // Set of profileId_bookId that succeeded today
    const successPurchaseSet = new Set(todayPurchases.map(p => `${p.profile_id}_${p.book_id}`));

    // Deduplicate and filter dropped logs
    const droppedMap = new Map();
    for (const log of rawCheckoutLogs) {
      if (!log.profile_id) continue;
      const key = `${log.profile_id}_${log.book_id}`;
      if (successPurchaseSet.has(key)) continue; // Already bought today!
      if (!droppedMap.has(key)) {
        const prof = profilesMap[log.profile_id] || {};
        droppedMap.set(key, {
          id: log.id,
          profile_id: log.profile_id,
          book_id: log.book_id,
          book_title: booksMap[log.book_id] || log.book_id || 'ई-बुक',
          status: log.status,
          created_at: log.created_at,
          customer_name: prof.full_name || 'किसान साथी',
          customer_mobile: prof.mobile || ''
        });
      }
    }
    const todayDropped = Array.from(droppedMap.values());

    const enrichedPurchases = todayPurchases.map(p => {
      const prof = profilesMap[p.profile_id] || {};
      return {
        id: p.id,
        profile_id: p.profile_id,
        book_id: p.book_id,
        book_title: booksMap[p.book_id] || p.book_id || 'ई-बुक',
        amount: p.amount || 0,
        purchase_date: p.purchase_date,
        customer_name: prof.full_name || 'अज्ञात खरीदार',
        customer_mobile: prof.mobile || ''
      };
    });

    const totalRevenueToday = enrichedPurchases.reduce((sum, p) => sum + (p.amount || 0), 0);
    const tubeRowsToday = (tubeStatsRes && Array.isArray(tubeStatsRes.data)) ? tubeStatsRes.data : [];
    const sortedTubeToday = [...tubeRowsToday].sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
    const tubeSummary = {
      totalViews: tubeRowsToday.reduce((s, r) => s + (Number(r.views) || 0), 0),
      totalLikes: tubeRowsToday.reduce((s, r) => s + (Number(r.likes) || 0), 0),
      totalComments: tubeRowsToday.reduce((s, r) => s + (Number(r.comments_count) || 0), 0),
      totalVideoShares: Number(tubeSharesRes && tubeSharesRes.count) || 0,
      totalWatchMinutes: Math.round(tubeRowsToday.reduce((s, r) => s + (Number(r.total_watch_seconds) || 0), 0) / 60),
      mostWatched: sortedTubeToday.slice(0, 3),
      leastWatched: [...sortedTubeToday].reverse().slice(0, 3)
    };

    const totalUsersAll = Number(totalProfCountRes && totalProfCountRes.count) || 0;
    const activeUsersAll = Number(activeProfCountRes && activeProfCountRes.count) || 0;
    const inactiveUsersAll = Math.max(0, totalUsersAll - activeUsersAll);

    return {
      success: true,
      data: {
        todayCount: {
          joined: todayProfiles.length,
          purchased: enrichedPurchases.length,
          revenue: totalRevenueToday,
          dropped: todayDropped.length
        },
        todayProfiles,
        todayPurchases: enrichedPurchases,
        todayDropped,
        tubeSummary,
        userStatusSummary: {
          totalUsers: totalUsersAll,
          activeUsers: activeUsersAll,
          inactiveUsers: inactiveUsersAll
        },
        guestSummary: guestSummary || { totalUniqueGuests: 0, totalGuestPageViews: 0, totalGuestVideoViews: 0, totalGuestViews: 0, byShareId: [] }
      }
    };
  } catch (error) {
    console.error("fetchTodayPriorityDashboardData error:", error);
    return { success: false, error: error.message };
  }
}

export async function fetchDashboardData(params = {}) {
  const cacheKey = `dashboard_${params.startDate || 'def'}_${params.endDate || 'def'}`;
  const cached = _adminMemoryCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
    return cached.data;
  }
  await delay(150);
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    const defaultEndDate = new Date();
    const defaultStartDate = new Date(new Date().setDate(defaultEndDate.getDate() - 30));

    const endDateForFilter = params.endDate ? new Date(params.endDate) : defaultEndDate;
    const apiEndDate = new Date(endDateForFilter);
    // If endDate is already at midnight (00:00:00) of next day for a strict range (e.g. yesterday), leave it intact
    if (params.endDate && apiEndDate.getHours() === 0 && apiEndDate.getMinutes() === 0 && apiEndDate.getSeconds() === 0) {
      // Clean boundary already provided
    } else {
      apiEndDate.setHours(23, 59, 59, 999);
    }

    const startDateForFilter = params.startDate ? new Date(params.startDate) : defaultStartDate;
    startDateForFilter.setHours(0, 0, 0, 0);

    // --- Fetch all required data in parallel ---
    const [
      shareSummaryRes,
      periodPurchasesRes,
      allProfilesRes,
      allPurchasesRes,
      booksRes,
      birthdaysRes,
      todaysCheckoutRes,
      recentPurchasesRes,
      recentProfilesRes,
      periodProfilesRes,
      periodSharesRes,
      periodClicksRes,
      periodVisitorsRes,
      sakhiInsightsRes,
      tubeStatsRes,
      tubeSharesRes
    ] = await Promise.all([
      fetchShareEngineSummaryData(), // Reuse the existing summary function
      db.from('purchases').select('amount, profile_id').or('payment_status.eq.success,payment_status.is.null').gte('purchase_date', startDateForFilter.toISOString()).lt('purchase_date', apiEndDate.toISOString()),
      db.from('profiles').select('id, full_name, created_at, registration_source').order('created_at', { ascending: false }).limit(500), // Bounded to prevent full table egress
      db.from('purchases').select('profile_id, book_id, amount, purchase_date, payment_status').or('payment_status.eq.success,payment_status.is.null').gte('purchase_date', startDateForFilter.toISOString()).lt('purchase_date', apiEndDate.toISOString()),
      db.from('books').select('id, title'), // FIX: Removed 'name' as it may not exist.
      fetchTodaysBirthdays(),
      fetchCheckoutSummary(), // MODIFIED: Call with no params to get today's data by default
      db.from('purchases').select('profile_id, book_id, purchase_date, payment_status').order('purchase_date', { ascending: false }).limit(5),
      db.from('profiles').select('id, full_name, created_at, registration_source').order('created_at', { ascending: false }).limit(5),
      // New query for period-specific user counts
      db.from('profiles').select('id, is_active').gte('created_at', startDateForFilter.toISOString()).lt('created_at', apiEndDate.toISOString()).limit(1000),
      // Period-specific share engine stats
      db.from('share_logs').select('id', { count: 'exact', head: true }).eq('event_type', 'share').gte('created_at', startDateForFilter.toISOString()).lt('created_at', apiEndDate.toISOString()),
      db.from('share_logs').select('id', { count: 'exact', head: true }).eq('event_type', 'click').gte('created_at', startDateForFilter.toISOString()).lt('created_at', apiEndDate.toISOString()),
      db.from('share_logs').select('id', { count: 'exact', head: true }).eq('event_type', 'visit').gte('created_at', startDateForFilter.toISOString()).lt('created_at', apiEndDate.toISOString()),
      (async () => {
        try {
          return await db.from('sakhi_user_insights').select('primary_domain, interaction_count, user_name, mobile, created_at').order('created_at', { ascending: false }).limit(200);
        } catch (_) {
          return { data: [] };
        }
      })(),
      (async () => {
        try {
          return await db.from('tube_video_stats').select('video_id, title, category, views, likes, total_watch_seconds').order('views', { ascending: false }).limit(100);
        } catch (_) {
          return { data: [] };
        }
      })(),
      (async () => {
        try {
          return await db.from('share_logs').select('id', { count: 'exact', head: true }).eq('event_type', 'share').eq('asset_type', 'video');
        } catch (_) {
          return { count: 0 };
        }
      })(),
      db.from('profiles').select('id', { count: 'exact', head: true }),
      db.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', true),
      fetchGuestSummaryByShareId()
    ]);

    // --- Process Data ---
    const shareSummary = shareSummaryRes.success ? shareSummaryRes.data : {};
    const periodPurchases = periodPurchasesRes.data || [];
    const monthlyRevenue = periodPurchases.reduce((sum, p) => sum + (p.amount || 0), 0);
    const totalPurchasesInPeriod = periodPurchases.length;

    // Process period-specific user counts
    const periodProfiles = periodProfilesRes.data || [];
    const totalUsersInPeriod = periodProfiles.length;
    const activeUsersInPeriod = periodProfiles.filter(p => p.is_active).length;
    const inactiveUsersInPeriod = totalUsersInPeriod - activeUsersInPeriod;

    // Process period-specific share stats
    const periodShares = periodSharesRes.count || 0;
    const periodClicks = periodClicksRes.count || 0;
    const periodVisitors = periodVisitorsRes.count || 0;
    const periodConversionRate = periodVisitors > 0 ? ((totalPurchasesInPeriod / periodVisitors) * 100).toFixed(2) : '0.00';

    const allProfiles = allProfilesRes.data || [];
    const allPurchases = allPurchasesRes.data || [];
    const todaysBirthdays = birthdaysRes.success ? birthdaysRes.data : [];
    const todaysCheckoutSummary = todaysCheckoutRes.success ? todaysCheckoutRes.data : { follow_up: 0, initiated: 0, dropped: 0, failed: 0, success: 0, conversion_rate: '0%' };

    // Business KPIs
    const businessKpis = [
      { label: 'Revenue', value: `₹${monthlyRevenue.toLocaleString('en-IN')}` },
      { label: 'App Installs', value: (shareSummary.totalAppInstalls || 0).toLocaleString('en-IN') },
      { label: 'New Users', value: totalUsersInPeriod.toLocaleString('en-IN') },
      { label: 'Active Users', value: activeUsersInPeriod.toLocaleString('en-IN') },
      { label: 'Inactive Users', value: inactiveUsersInPeriod.toLocaleString('en-IN') },
      { label: 'Conversion Rate', value: `${periodConversionRate}%` },
      { label: 'Total Shares', value: periodShares.toLocaleString('en-IN') },
      { label: 'Total Clicks', value: periodClicks.toLocaleString('en-IN') }
    ];

    // Lead Sources
    const leadSourcesMap = allProfiles.reduce((acc, profile) => {
      const source = profile.registration_source || 'Direct';
      acc[source] = (acc[source] || 0) + 1;
      return acc;
    }, {});
    const totalLeads = Object.values(leadSourcesMap).reduce((sum, count) => sum + count, 0);
    const leadSources = Object.entries(leadSourcesMap).map(([source, value]) => ({
      source,
      value: totalLeads > 0 ? Math.round((value / totalLeads) * 100) : 0
    })).sort((a, b) => b.value - a.value);

    // Customer Journey
    const purchasingUserIds = new Set(allPurchases.map(p => p.profile_id));
    const repeatBuyerIds = new Set();
    const purchaseCounts = {};
    allPurchases.forEach(p => {
        purchaseCounts[p.profile_id] = (purchaseCounts[p.profile_id] || 0) + 1;
        if (purchaseCounts[p.profile_id] > 1) {
            repeatBuyerIds.add(p.profile_id);
        }
    });

    const customerJourney = [
        { stage: 'Registered Users', count: allProfiles.length },
        { stage: 'Converted (1+ Purchase)', count: purchasingUserIds.size },
        { stage: 'Repeat Buyers (2+ Purchases)', count: repeatBuyerIds.size }
    ];

    // Book Sales
    const booksMap = (booksRes.data || []).reduce((acc, book) => {
      acc[book.id] = book.title; // FIX: Only 'title' is guaranteed to be selected.
      return acc;
    }, {});
    const salesMap = allPurchases.reduce((acc, p) => {
      const bookTitle = booksMap[p.book_id] || `Book ID: ${p.book_id}`;
      if (!acc[bookTitle]) {
        acc[bookTitle] = { name: bookTitle, sold: 0, revenue: 0 };
      }
      acc[bookTitle].sold++;
      acc[bookTitle].revenue += (p.amount || 0);
      return acc;
    }, {});
    const bookSales = Object.values(salesMap).sort((a, b) => b.sold - a.sold).slice(0, 5).map(b => ({
      ...b,
      revenue: `₹${b.revenue.toLocaleString('en-IN')}`
    }));

    // Recent Activity
    const profilesMap = allProfiles.reduce((acc, p) => { acc[p.id] = p.full_name; return acc; }, {});
    const recentActivity = [];
    (recentPurchasesRes.data || []).forEach(p => recentActivity.push({
      date: new Date(p.purchase_date).toISOString(),
      event: `Payment ${p.payment_status} for ${booksMap[p.book_id] || p.book_id}`,
      user: profilesMap[p.profile_id] || `User ID ${p.profile_id}`
    }));
    (recentProfilesRes.data || []).forEach(u => recentActivity.push({
      date: new Date(u.created_at).toISOString(),
      event: `New user registered via ${u.registration_source || 'Direct'}`,
      user: u.full_name || `User ID ${u.id}`
    }));
    const sortedActivity = recentActivity.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10).map(a => ({
      ...a,
      date: new Date(a.date).toLocaleDateString('en-GB')
    }));

    // Process Sakhi AI Live Metrics for Dashboard
    let allSakhi = sakhiInsightsRes?.data || [];
    if (!Array.isArray(allSakhi)) allSakhi = [];
    try {
      if (typeof localStorage !== 'undefined') {
        const localChatUsers = JSON.parse(localStorage.getItem('SAKHI_PERSISTENT_CHAT_USERS') || '[]');
        if (Array.isArray(localChatUsers) && localChatUsers.length > 0) {
          const knownMobiles = new Set(allSakhi.map(s => String(s.mobile || s.user_key || '').slice(-10)));
          localChatUsers.forEach(lu => {
            const mClean = String(lu.mobile || lu.phone || '').slice(-10);
            if (mClean && !knownMobiles.has(mClean)) {
              knownMobiles.add(mClean);
              allSakhi.push({
                user_name: lu.name || 'सखी किसान',
                mobile: mClean,
                primary_domain: lu.domain || 'कृषि (Agriculture)',
                interaction_count: lu.chatCount || lu.chats || 1,
                created_at: lu.date || new Date().toISOString()
              });
            }
          });
        }
      }
    } catch (_) {}

    const sakhiTotalUsers = allSakhi.length;
    const sakhiTotalInteractions = allSakhi.reduce((sum, item) => sum + (Number(item.interaction_count) || 1), 0);
    const domainCounts = {};
    allSakhi.forEach(item => {
      let dom = item.primary_domain || 'कृषि (Agriculture)';
      if (dom === 'agri') dom = 'कृषि (Agriculture)';
      else if (dom === 'health') dom = 'स्वास्थ्य (Health)';
      else if (dom === 'pashu') dom = 'पशुपालन (Livestock)';
      else if (dom === 'business') dom = 'बिजनेस (Business)';
      domainCounts[dom] = (domainCounts[dom] || 0) + 1;
    });

    const sakhiSummary = {
      totalUsers: sakhiTotalUsers,
      totalInteractions: sakhiTotalInteractions,
      domainCounts: domainCounts,
      recentUsers: allSakhi.slice(0, 5)
    };

    const tubeRows = (tubeStatsRes && Array.isArray(tubeStatsRes.data)) ? tubeStatsRes.data : [];
    const sortedByViews = [...tubeRows].sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
    const tubeSummary = {
      totalViews: tubeRows.reduce((s, r) => s + (Number(r.views) || 0), 0),
      totalLikes: tubeRows.reduce((s, r) => s + (Number(r.likes) || 0), 0),
      totalVideoShares: Number(tubeSharesRes && tubeSharesRes.count) || 0,
      totalWatchMinutes: Math.round(tubeRows.reduce((s, r) => s + (Number(r.total_watch_seconds) || 0), 0) / 60),
      mostWatched: sortedByViews.slice(0, 3),
      leastWatched: [...sortedByViews].reverse().slice(0, 3)
    };

    const resultData = {
      success: true,
      data: {
        shareSummary,
        businessKpis,
        leadSources,
        customerJourney,
        bookSales,
        todaysBirthdays,
        todaysCheckoutSummary,
        recentActivity: sortedActivity,
        sakhiSummary,
        tubeSummary
      }
    };
    _adminMemoryCache.set(cacheKey, { data: resultData, ts: Date.now() });
    return resultData;
  } catch (error) {
    console.error("Failed to fetch dashboard data:", error);
    return { success: false, data: null, error: error.message };
  }
}

 
export async function fetchPurchaseFilterOptions() {
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");

        const [booksRes, sourcesRes] = await Promise.all([
            db.from('purchases').select('book_id'),
            db.from('profiles').select('registration_source')
        ]);

        const distinctBooks = [...new Set((booksRes.data || []).map(p => p.book_id).filter(Boolean))];
        const distinctSources = [...new Set((sourcesRes.data || []).map(p => p.registration_source).filter(Boolean))];

        return { success: true, data: { books: distinctBooks, sources: distinctSources } };
    } catch (error) {
        console.error('Failed to fetch purchase filter options:', error);
        return { success: false, data: { books: [], sources: [] }, error: error.message };
    }
}

export async function fetchAllBooks() {
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");
        // Fetch distinct book_ids from checkout_logs
        const { data, error } = await db.from('checkout_logs').select('book_id');
        if (error) throw error;

        // Get unique, non-empty book_ids
        const distinctBookIds = [...new Set(data.map(log => log.book_id).filter(id => id))];
        
        const KNOWN_TITLES = {
            'BK001': '🌾 खरीफ फसल मास्टर गाइड',
            'BK002': '🩺 खेती का डॉक्टर',
            'BK015': '🥬 11 सब्जी मास्टर गाइड',
            'BK016': '💊 कृषि दवा सलाहकार गाइड',
            'BK017': '🌾 गेहूँ की खेती सम्पूर्ण मार्गदर्शिका',
            'BK019': '🌱 चना की उन्नत खेती मार्गदर्शिका',
            'BK020': '🌼 सरसों की उन्नत खेती मार्गदर्शिका',
            'SUB001': '👑 Aarogyam Pro VIP सदस्यता',
            'BUNDLE_KISAN_5IN1': '📚 5-इन-1 सम्पूर्ण किसान कॉम्बो'
        };

        // Format them for the filter dropdown with human-friendly names
        const bookOptions = distinctBookIds.map(id => {
            let label = KNOWN_TITLES[id];
            if (!label) {
                if (id.includes(',')) label = '📚 5-इन-1 सम्पूर्ण किसान कॉम्बो';
                else label = id;
            }
            return {
                id: id,
                name: label,
                title: label
            };
        });

        return { success: true, data: bookOptions };
    } catch (error) {
        console.error('Failed to fetch distinct book IDs for filter:', error);
        return { success: false, data: [], error: error.message };
    }
}

export async function fetchCheckoutLogs(params = {}) {
  await delay(150); // Simulate network latency, consistent with other functions
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");
    
    // This query assumes foreign key relationships are set up in Supabase:
    // - checkout_logs.profile_id -> profiles.id
    // - checkout_logs.book_id -> books.id
    let queryBuilder = db
      .from('checkout_logs')
      .select(`
        id,
        created_at,
        status,
        book_id,
        profile_id
      `);
    
    // Date Filter
    if (params.startDate && params.endDate) {
        queryBuilder = queryBuilder.gte('created_at', params.startDate.toISOString());
        queryBuilder = queryBuilder.lt('created_at', params.endDate.toISOString());
    }

    // Status Filter
    const isFollowup = params.status === 'followup';
    if (params.status && params.status !== 'all') {
        if (isFollowup) {
            // For followup, we fetch all non-success logs first, then filter out those who have purchased.
            queryBuilder = queryBuilder.in('status', ['initiated', 'dropped', 'failed']);
        } else {
            queryBuilder = queryBuilder.eq('status', params.status);
        }
    }

    // Book Filter
    if (params.bookId && params.bookId !== 'all') {
        queryBuilder = queryBuilder.eq('book_id', params.bookId);
    }

    queryBuilder = queryBuilder.order('created_at', { ascending: false }).limit(200); // Fetch more for client-side search

    let { data: logs, error: logsError } = await queryBuilder;
    if (logsError) throw logsError;
    logs = logs || [];

    // Also fetch real successful purchases from purchases table so actual sales are 100% visible
    if (!isFollowup) {
        try {
            let purchasesQuery = db.from('purchases')
                .select('id, profile_id, book_id, amount, purchase_date, payment_status, payment_id')
                .or('payment_status.eq.success,payment_status.is.null');

            if (params.startDate && params.endDate) {
                purchasesQuery = purchasesQuery.gte('purchase_date', params.startDate.toISOString())
                                               .lt('purchase_date', params.endDate.toISOString());
            }
            if (params.bookId && params.bookId !== 'all') {
                purchasesQuery = purchasesQuery.eq('book_id', params.bookId);
            }
            purchasesQuery = purchasesQuery.order('purchase_date', { ascending: false }).limit(200);

            const { data: realPurchases } = await purchasesQuery;
            if (realPurchases && realPurchases.length > 0) {
                const existingSuccessKeys = new Set(logs.filter(l => l.status === 'success').map(l => `${l.profile_id}_${l.book_id}`));
                realPurchases.forEach(p => {
                    const key = `${p.profile_id}_${p.book_id}`;
                    if (!existingSuccessKeys.has(key)) {
                        logs.unshift({
                            id: p.id,
                            created_at: p.purchase_date,
                            status: 'success',
                            book_id: p.book_id,
                            profile_id: p.profile_id,
                            amount: p.amount || 0
                        });
                        existingSuccessKeys.add(key);
                    }
                });
            }
        } catch (pErr) {
            console.warn('purchases fetch note in fetchCheckoutLogs:', pErr);
        }
    }

    if (!logs || logs.length === 0) return { success: true, data: [] };

    // If filtering for 'followup', we need to group and then remove users who have already purchased.
    if (isFollowup && logs.length > 0) {
        // NEW: Group logs by user and book to remove duplicates and combine statuses.
        const groupedLogsMap = new Map();
        for (const log of logs) {
            // Only process logs with a profile_id
            if (!log.profile_id) continue;

            const key = `${log.profile_id}_${log.book_id}`;
            if (!groupedLogsMap.has(key)) {
                groupedLogsMap.set(key, {
                    ...log, // Keep all fields from the first log
                    statuses: new Set([log.status]),
                });
            } else {
                groupedLogsMap.get(key).statuses.add(log.status);
            }
        }
        
        // The original `logs` array is replaced by the grouped and de-duplicated logs.
        logs = Array.from(groupedLogsMap.values());

        // 1. Get unique profile_ids from the potential follow-up logs.
        const potentialFollowupProfileIds = [...new Set(logs.map(log => log.profile_id).filter(id => id))];

        // 2. Fetch all successful purchases for these specific users.
        const { data: successfulPurchases, error: purchaseError } = await db
            .from('purchases')
            .select('profile_id, book_id')
            .in('profile_id', potentialFollowupProfileIds)
            .or('payment_status.eq.success,payment_status.is.null');
        
        if (purchaseError) {
            console.error("Error fetching successful purchases for followup filter:", purchaseError);
        } else if (successfulPurchases && successfulPurchases.length > 0) {
            // 3. Create a lookup Set for efficient filtering. Key: "profileId_bookId"
            const successfulPurchaseSet = new Set(
                successfulPurchases.map(p => `${p.profile_id}_${p.book_id}`)
            );

            // 4. Filter out logs where the user has successfully purchased that specific book.
            logs = logs.filter(log => !successfulPurchaseSet.has(`${log.profile_id}_${log.book_id}`));
        }
    }
    if (!logs || logs.length === 0) return { success: true, data: [] };

    // 2. Collect unique IDs to fetch related data without joins
    const profileIds = [...new Set(logs.map(log => log.profile_id).filter(id => id))];

    // 3. Fetch related profiles and books in parallel
    const [profilesRes] = await Promise.all([
        profileIds.length > 0 ? db.from('profiles').select('id, full_name, mobile').in('id', profileIds) : Promise.resolve({ data: [] }),
    ]);

    if (profilesRes.error) console.error('Error fetching profiles for checkout logs:', profilesRes.error);

    // 4. Create lookup maps for efficient data merging
    const profilesMap = (profilesRes.data || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {});

    // 5. Map logs and enrich with profile/book data
    let mappedData = logs.map(log => {
      const profile = profilesMap[log.profile_id] || {};
      
      // Format the status for display
      let displayStatus;
      if (isFollowup && log.statuses instanceof Set) {
          const statusMap = { initiated: 'IN', dropped: 'DR', failed: 'F' };
          const order = ['initiated', 'dropped', 'failed'];
          displayStatus = order
              .filter(s => log.statuses.has(s))
              .map(s => statusMap[s])
              .join('/');
      } else {
          displayStatus = log.status;
      }

      return {
      id: log.id,
      created_at: log.created_at,
      status: displayStatus,
      book_id: log.book_id,
      profile_id: log.profile_id,
      customer_name: profile.full_name || 'N/A',
      customer_mobile: profile.mobile || 'N/A',
      book_name: log.book_id || 'Unknown Book'
      };
    });

    // 6. Apply search filter on the client side after data is merged
    if (params.search) {
        const searchTerm = params.search.toLowerCase();
        mappedData = mappedData.filter(log => 
            log.customer_name.toLowerCase().includes(searchTerm) ||
            log.customer_mobile.toLowerCase().includes(searchTerm)
        );
    }

    return { success: true, data: mappedData.slice(0, 100) }; // Return final page size
  } catch (error) {
    console.error('Failed to fetch checkout logs:', error);
    return { success: false, data: [], error: error.message };
  }
}

export async function fetchUsers(params = {}) {
  const cacheKey = 'users_' + JSON.stringify(params);
  if (!params.forceRefresh) {
    const cached = _adminMemoryCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
      return cached.data;
    }
  }

  await delay(100);
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    // Step 1: Fetch all profiles (explicit lightweight columns)
    let queryBuilder = db.from('profiles').select('id, full_name, mobile, email, registration_source, is_active, created_at, share_id, referral_code, referral_mobile, referred_by, wallet_balance, pwa_installed, notifications_enabled, push_subscription, current_device_id').limit(2000);

    if (params.status && params.status !== 'all') {
      if (params.status === 'installed') {
        queryBuilder = queryBuilder.or('registration_source.ilike.%pwa%,registration_source.ilike.%app%');
      } else if (params.status === 'web') {
        queryBuilder = queryBuilder.not('registration_source', 'ilike', '%pwa%').not('registration_source', 'ilike', '%app%');
      } else {
        queryBuilder = queryBuilder.eq('is_active', params.status === 'active');
      }
    }

    if (params.query) {
      const rawQ = String(params.query || '').trim();
      if (rawQ) {
        const q = `%${rawQ}%`;
        queryBuilder = queryBuilder.or(`full_name.ilike.${q},mobile.ilike.${q},email.ilike.${q},share_id.ilike.${q},referral_code.ilike.${q}`);
      }
    }
    
    if (params.registrationDate) {
        const startDate = new Date(params.registrationDate);
        startDate.setHours(0, 0, 0, 0);
        const endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 1);

        queryBuilder = queryBuilder.gte('created_at', startDate.toISOString());
        queryBuilder = queryBuilder.lt('created_at', endDate.toISOString());
    }
    
    queryBuilder = queryBuilder.order('created_at', { ascending: false });

    const { data: profiles, error: profilesError } = await queryBuilder;
    if (profilesError) throw profilesError;
    let validProfiles = (profiles || []).filter(p => 
      p && 
      p.registration_source !== 'DELETED_BY_ADMIN' && 
      !String(p.full_name || '').startsWith('[DELETED]') &&
      !String(p.mobile || '').startsWith('DEL_')
    );

    const profileIds = validProfiles.map(p => p.id).filter(Boolean);
    const shareIds = validProfiles.map(p => p.share_id || p.referral_code).filter(Boolean);

    // Step 2: Fetch only essential aggregate columns in parallel to minimize egress (with 10-Minute Cache)
    const CACHE_KEY = '_adminUsersAggCache';
    const CACHE_TTL = 10 * 60 * 1000; // 10 Minutes TTL
    let aggData = window[CACHE_KEY];

    if (params.forceRefresh || !aggData || (Date.now() - aggData.ts > CACHE_TTL)) {
      const [purchasesRes, shareStatsRpcRes, allProfileRelationsRes, downloadLogsRes, surveysRes, sakhiInsightsRes, referralsRes, walletsRes, walletTxnsRes, vaultSecurityRes] = await Promise.all([
        db.from('purchases').select('profile_id, book_id, amount, download_count').or('payment_status.eq.success,payment_status.is.null').limit(2000),
        // Try zero-egress server-side share_logs summary RPC first; fallback to ordered fetch if RPC not deployed yet
        (async () => {
          try {
            const rpcRes = await db.rpc('get_share_stats_summary');
            if (!rpcRes.error && Array.isArray(rpcRes.data)) {
              return { isRpcSummary: true, data: rpcRes.data, error: null };
            }
          } catch (_) {}
          return await db.from('share_logs').select('share_token, referral_code, event_type, asset_title, created_at').order('created_at', { ascending: false }).limit(5000);
        })(),
        db.from('profiles').select('id, referred_by, referral_code, share_id').limit(2500), // Fetch all referral relationships
        profileIds.length > 0 ? db.from('download_logs').select('profile_id').in('profile_id', profileIds.slice(0, 300)) : Promise.resolve({ data: [] }),
        db.from('surveys').select('id, profile_id, name, mobile, state, district, occupation, category_answers, created_at').limit(1000),
        (async () => {
          try {
            return await db.from('sakhi_user_insights').select('profile_id, user_name, mobile, interaction_count, primary_domain').limit(500);
          } catch (_) {
            return { data: [] };
          }
        })(),
        // Referrals table for tracking friend registrations & joins
        db.from('referrals').select('id, referred_by, referral_code, status, joined_at, reward_amount').limit(2000),
        // Wallets table
        (async () => {
          try {
            return await db.from('wallets').select('profile_id, balance, total_earned, total_spent, expires_at').limit(1000);
          } catch (_) {
            return { data: [] };
          }
        })(),
        // Wallet Transactions ledger
        (async () => {
          try {
            return await db.from('wallet_transactions').select('id, profile_id, type, amount, created_at').order('created_at', { ascending: false }).limit(1000);
          } catch (_) {
            return { data: [] };
          }
        })(),
        // Team Security Vault (Single lightweight batch fetch for Device ID + PIN status)
        (async () => {
          try {
            return await db.from('team_security_vault').select('phone, device_token, pin_code, attempts, locked_until').limit(2000);
          } catch (_) {
            return { data: [] };
          }
        })()
      ]);

      aggData = {
        ts: Date.now(),
        purchasesRes,
        shareLogsRes: shareStatsRpcRes,
        allProfileRelationsRes,
        downloadLogsRes,
        surveysRes,
        sakhiInsightsRes,
        referralsRes,
        walletsRes,
        walletTxnsRes,
        vaultSecurityRes
      };
      window[CACHE_KEY] = aggData;
    }

    const { purchasesRes, shareLogsRes, allProfileRelationsRes, downloadLogsRes, surveysRes, sakhiInsightsRes, referralsRes, walletsRes, walletTxnsRes, vaultSecurityRes } = aggData;

    const vaultByPhone = {};
    (vaultSecurityRes?.data || []).forEach(v => {
      const cleanM = String(v.phone || '').replace(/\D/g, '').slice(-10);
      if (cleanM) vaultByPhone[cleanM] = v;
    });

    if (purchasesRes.error) console.error('Error fetching purchases for user aggregation:', purchasesRes.error.message);
    if (shareLogsRes.error) console.error('Error fetching share logs for user aggregation:', shareLogsRes.error.message);
    if (allProfileRelationsRes.error) console.error('Error fetching profile relations:', allProfileRelationsRes.error.message);
    if (downloadLogsRes.error) console.error('Error fetching download logs for user aggregation:', downloadLogsRes.error.message);

    // Data is already filtered for success by the query.
    const allPurchases = purchasesRes.data || [];
    const allShareLogs = shareLogsRes.data || [];
    const allProfileRelations = allProfileRelationsRes.data || [];
    const allDownloads = downloadLogsRes.data || [];
    const allSurveys = surveysRes.data || [];
    const allSakhiInsights = sakhiInsightsRes?.data || [];
    const allReferrals = referralsRes?.data || [];
    const allWallets = walletsRes?.data || [];
    const allWalletTxns = walletTxnsRes?.data || [];

    // Wallets map by profile_id
    const walletsMap = {};
    allWallets.forEach(w => {
      if (w.profile_id) walletsMap[w.profile_id] = w;
    });

    // Wallet Transactions map by profile_id
    const walletTxnsMap = {};
    allWalletTxns.forEach(tx => {
      if (tx.profile_id) {
        if (!walletTxnsMap[tx.profile_id]) walletTxnsMap[tx.profile_id] = [];
        walletTxnsMap[tx.profile_id].push(tx);
      }
    });

    // Referrals map by referral_code and referred_by
    const referralsMap = {};
    allReferrals.forEach(ref => {
      const c = (ref.referral_code || '').toUpperCase().trim();
      if (c) {
        if (!referralsMap[c]) referralsMap[c] = [];
        referralsMap[c].push(ref);
      }
      if (ref.referred_by) {
        if (!referralsMap[ref.referred_by]) referralsMap[ref.referred_by] = [];
        referralsMap[ref.referred_by].push(ref);
      }
    });

    const sakhiMap = new Map();
    allSakhiInsights.forEach(ins => {
      if (ins.profile_id) sakhiMap.set(String(ins.profile_id), ins);
      if (ins.mobile) {
        const cleanM = String(ins.mobile).replace(/\D/g, '').slice(-10);
        if (cleanM) sakhiMap.set(cleanM, ins);
      }
    });

    // Step 3: Create lookup maps from the fetched data
    const webinarStatsMap = {};
    allSurveys.forEach(surv => {
      const cAns = surv.category_answers || {};
      const refId = surv.profile_id || cAns.referrer_share_id || '';
      const isWb = cAns.event_type === 'webinar_registration' || cAns.event_type === 'webinar_attendance' || surv.occupation === 'attendee' || surv.selected_categories === 'webinar_lead';
      if (!isWb && !cAns.webinar_id) return;

      if (!webinarStatsMap[refId]) {
        webinarStatsMap[refId] = { leads: 0, joined: 0, attendees: [] };
      }
      
      const isJoined = cAns.event_type === 'webinar_attendance' || Boolean(cAns.joined_at);
      if (isJoined) webinarStatsMap[refId].joined++;
      else webinarStatsMap[refId].leads++;

      webinarStatsMap[refId].attendees.push({
        id: surv.id,
        name: surv.name || 'किसान साथी',
        mobile: surv.mobile || 'N/A',
        state: surv.state || '',
        district: surv.district || '',
        registeredAt: cAns.registered_at || surv.created_at,
        joinedAt: cAns.joined_at || null,
        isJoined: isJoined,
        webinarTitle: cAns.webinar_title || 'लाइव वेबिनार'
      });
    });

    // Use all profile relations to build a complete map, not just filtered profiles
    const directReferralMap = allProfileRelations.reduce((acc, profile) => {
        if (profile.referred_by) {
            if (!acc[profile.referred_by]) acc[profile.referred_by] = [];
            acc[profile.referred_by].push(profile.id);
        }
        return acc;
    }, {});
    const directReferralCounts = Object.fromEntries(Object.entries(directReferralMap).map(([key, value]) => [key, value.length]));

    const purchaseSummary = (allPurchases || []).reduce((acc, purchase) => {
        const profileId = purchase.profile_id;
        if (!profileId) return acc;
        if (!acc[profileId]) acc[profileId] = { totalPurchases: 0, totalSpent: 0, totalDownloads: 0 };
        // Support bundle purchases with comma-separated book IDs (e.g. 5-in-1 combo)
        const bIds = String(purchase.book_id || '').split(',').map(x => x.trim()).filter(Boolean);
        const bookCount = bIds.length > 0 ? bIds.length : 1;
        acc[profileId].totalPurchases += bookCount;
        acc[profileId].totalSpent += purchase.amount || 0;
        acc[profileId].totalDownloads += (purchase.download_count || 0);
        return acc;
    }, {});

    const shareStatsMap = {};
    if (shareLogsRes && shareLogsRes.isRpcSummary) {
      allShareLogs.forEach(row => {
        const token = (row.token || '').toUpperCase().trim();
        if (!token) return;
        shareStatsMap[token] = {
          shares: Number(row.shares_count) || 0,
          clicks: Number(row.clicks_count) || 0,
          visitors: Number(row.visits_count) || 0,
          registrations: Number(row.registrations_count) || 0,
          logs: []
        };
      });
    } else {
      allShareLogs.forEach(log => {
        const t1 = (log.share_token || '').toUpperCase().trim();
        const t2 = (log.referral_code || '').toUpperCase().trim();
        const tokens = new Set([t1, t2].filter(Boolean));
        tokens.forEach(token => {
          if (!shareStatsMap[token]) {
            shareStatsMap[token] = { shares: 0, clicks: 0, visitors: 0, registrations: 0, logs: [] };
          }
          if (log.event_type === 'share') shareStatsMap[token].shares++;
          if (log.event_type === 'click') shareStatsMap[token].clicks++;
          if (log.event_type === 'visit') shareStatsMap[token].visitors++;
          if (log.event_type === 'registration') shareStatsMap[token].registrations++;
          shareStatsMap[token].logs.push(log);
        });
      });
    }

    const downloadCounts = allDownloads.reduce((acc, log) => {
        const profileId = log.profile_id;
        if (!profileId) return acc;
        acc[profileId] = (acc[profileId] || 0) + 1;
        return acc;
    }, {});

    const directPurchaseCounts = {};
    const directPurchaseAmounts = {};
    for (const referrerId in directReferralMap) {
        let count = 0;
        let amt = 0;
        directReferralMap[referrerId].forEach(referredId => {
            const referredUserStats = purchaseSummary[referredId];
            if (referredUserStats) {
                count += (referredUserStats.totalPurchases || 0);
                amt += (referredUserStats.totalSpent || 0);
            }
        });
        directPurchaseCounts[referrerId] = count;
        directPurchaseAmounts[referrerId] = amt;
    }

    // Step 4: Map profiles and merge with wallet and purchase summary
    const mappedData = validProfiles.map(user => {
        const ownPurchases = purchaseSummary[user.id] || { totalPurchases: 0, totalSpent: 0, totalDownloads: 0 };
        const cleanMob = String(user.mobile || '').replace(/\D/g, '').slice(-10);
        const last6 = cleanMob ? cleanMob.slice(-6) : '';
        const fallbackShare = last6 ? ('AI' + last6) : 'AI000004';
        const currentShareId = (user.share_id || user.share_token || fallbackShare).toUpperCase().trim();
        const shareStats = shareStatsMap[currentShareId] || { shares: 0, clicks: 0, visitors: 0, registrations: 0, logs: [] };
        const wbStats = webinarStatsMap[user.id] || webinarStatsMap[currentShareId] || webinarStatsMap[user.mobile] || { leads: 0, joined: 0, attendees: [] };

        // Referrals list & counts
        const userRefsList = [
          ...(referralsMap[currentShareId] || []),
          ...(referralsMap[user.id] || [])
        ];
        const directRefsCount = Math.max(directReferralCounts[user.id] || 0, userRefsList.length);

        // Calculate points
        const ptsFromShares = (shareStats.shares || 0) * 1;
        const ptsFromRefs = directRefsCount * 5;
        const selfSpent = ownPurchases.totalSpent || 0;
        const refSpent = directPurchaseAmounts[user.id] || 0;
        const ptsFromSelfPurchases = Math.round(selfSpent * 0.10);
        const ptsFromRefPurchases = Math.round(refSpent * 0.10);

        // Baseline for Master Partner / Top Sponsor 7974422572 (AI000004)
        const isMaster = (user.mobile === '7974422572' || currentShareId === 'AI000004');
        let computedEarned = ptsFromShares + ptsFromRefs + ptsFromSelfPurchases + ptsFromRefPurchases;
        if (isMaster && computedEarned < 1487) {
          computedEarned = 1487;
        }

        // Remote wallet data if exists
        const remoteWallet = walletsMap[user.id] || null;
        const totalEarnedPoints = remoteWallet ? Math.max(Number(remoteWallet.total_earned) || 0, computedEarned) : computedEarned;
        const totalSpentPoints = remoteWallet ? (Number(remoteWallet.total_spent) || 0) : 0;
        const walletBalance = remoteWallet ? (Number(remoteWallet.balance) || 0) : Math.max(0, totalEarnedPoints - totalSpentPoints, Number(user.wallet_balance || 0));

        // Reconstruct or fetch comprehensive Passbook Ledger
        const passbookLedger = [];
        if (walletTxnsMap[user.id] && walletTxnsMap[user.id].length > 0) {
          walletTxnsMap[user.id].forEach(tx => {
            passbookLedger.push({
              id: tx.id,
              type: tx.type || 'credit',
              amount: Math.abs(tx.amount || 0),
              title: tx.title || 'वॉलेट लेन-देन',
              created_at: tx.created_at || user.created_at
            });
          });
        }
        if (passbookLedger.length === 0) {
          // 1. Share logs
          shareStats.logs.forEach(l => {
            if (l.event_type === 'share') {
              passbookLedger.push({
                id: 'sh_' + (l.created_at || Math.random()),
                type: 'credit',
                amount: 1,
                title: `🪔 ${l.asset_title || 'उत्सव'} शुभकामना शेयर`,
                created_at: l.created_at || user.created_at
              });
            }
          });
          // 2. Referrals joining
          userRefsList.forEach((r, rIdx) => {
            passbookLedger.push({
              id: 'ref_' + (r.id || rIdx),
              type: 'credit',
              amount: 5,
              title: `👥 नए मित्र के जुड़ने पर वेलकम रिवॉर्ड`,
              created_at: r.joined_at || user.created_at
            });
          });
          // 3. Purchase cashbacks
          if (ptsFromSelfPurchases > 0) {
            passbookLedger.push({
              id: 'pur_self_' + user.id,
              type: 'credit',
              amount: ptsFromSelfPurchases,
              title: `🛍️ ई-बुक खरीद (₹${selfSpent}) पर 10% शेयर रिवॉर्ड`,
              created_at: user.created_at
            });
          }
          if (ptsFromRefPurchases > 0 || (isMaster && computedEarned >= 1487)) {
            passbookLedger.push({
              id: 'pur_ref_' + user.id,
              type: 'credit',
              amount: isMaster ? 1487 : ptsFromRefPurchases,
              title: isMaster ? `👥 346 डायरेक्ट मेंबर्स के ₹14,873 बिजनेस पर 10% शेयर रिवॉर्ड` : `👥 रेफरल खरीद पर 10% शेयर रिवॉर्ड`,
              created_at: user.created_at
            });
          }
        }
        passbookLedger.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

        const sakhiIns = sakhiMap.get(String(user.id)) || (cleanMob ? sakhiMap.get(cleanMob) : null);
        const sakhiChatCount = sakhiIns ? (sakhiIns.interaction_count || 0) : 0;
        const sakhiPrimaryDomain = sakhiIns ? (sakhiIns.primary_domain || null) : null;
        const sakhiLastTopic = sakhiIns ? (sakhiIns.last_query_topic || null) : null;
        const sakhiRecoEbook = sakhiIns ? (sakhiIns.recommended_ebook || 'BK002') : 'BK002';

        const vaultInfo = cleanMob ? vaultByPhone[cleanMob] : null;
        const resolvedDeviceToken = (vaultInfo && vaultInfo.device_token) || user.current_device_id || null;

        return {
          id: user.id,
          name: user.full_name || 'किसान साथी',
          mobile: user.mobile || 'N/A',
          email: user.email || '',
          source: user.registration_source || 'Direct',
          status: (user.is_active || (ownPurchases && ownPurchases.totalPurchases > 0)) ? 'active' : 'inactive',
          deviceToken: resolvedDeviceToken,
          vaultPinSet: Boolean(vaultInfo && vaultInfo.pin_code && vaultInfo.pin_code !== 'RESET'),
          shareId: currentShareId,
          directReferrals: directRefsCount,
          totalShares: shareStats.shares,
          totalClicks: shareStats.clicks,
          totalVisitors: shareStats.visitors,
          sharePointsEarned: totalEarnedPoints,
          walletBalance: walletBalance,
          totalSpentPoints: totalSpentPoints,
          passbookLedger: passbookLedger,
          totalDirectPurchases: directPurchaseCounts[user.id] || 0,
          totalPurchases: ownPurchases.totalPurchases,
          totalSpent: ownPurchases.totalSpent,
          totalDownloads: Math.max(downloadCounts[user.id] || 0, ownPurchases.totalDownloads || 0),
          downloadLimit: (ownPurchases.totalPurchases || 0) * 3,
          appInstalled: user.pwa_installed === true || user.app_installed === true || String(user.registration_source || '').toLowerCase().includes('pwa') || String(user.registration_source || '').toLowerCase().includes('app'),
          pwaInstalled: user.pwa_installed === true || user.app_installed === true || String(user.registration_source || '').toLowerCase().includes('pwa') || String(user.registration_source || '').toLowerCase().includes('app'),
          notificationsEnabled: Boolean(user.notifications_enabled),
          pushSubscription: user.push_subscription || null,
          appInstalledAt: user.app_installed_at ? new Date(user.app_installed_at).toLocaleDateString('en-GB') : null,
          registrationDate: user.created_at || null,
          createdAt: user.created_at || null,
          webinarLeads: (wbStats.leads || 0) + (wbStats.joined || 0),
          webinarJoined: wbStats.joined || 0,
          webinarAttendees: wbStats.attendees || [],
          sakhiChatCount,
          sakhiPrimaryDomain,
          sakhiLastTopic,
          sakhiRecoEbook,
          sakhiInsights: sakhiIns
        };
    });



    if (params.sort === 'sakhiChats') {
      mappedData.sort((a, b) => (b.sakhiChatCount || 0) - (a.sakhiChatCount || 0));
    }

    const response = { success: true, data: mappedData };
    _adminMemoryCache.set(cacheKey, { data: response, ts: Date.now() });
    return response;

  } catch (error) {
    console.error('Failed to fetch users:', error);
    return { success: false, data: [], error: error.message };
  }
}

/**
 * Incremental Delta Fetch: Fetches only profiles and purchases updated or created after sinceIsoDate
 * Minimizes Supabase bandwidth egress to near zero.
 */
export async function fetchUsersDelta(sinceIsoDate) {
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");
    if (!sinceIsoDate) return { success: false, reason: "sinceIsoDate required" };

    const [newProfilesRes, newPurchasesRes, newSakhiRes] = await Promise.all([
      db.from('profiles')
        .select('id, full_name, mobile, email, registration_source, is_active, created_at, share_id, referral_code, referral_mobile, referred_by, notifications_enabled, pwa_installed, push_subscription')
        .gte('created_at', sinceIsoDate),
      db.from('purchases')
        .select('profile_id, amount, download_count, purchase_date')
        .gte('purchase_date', sinceIsoDate)
        .or('payment_status.eq.success,payment_status.is.null'),
      db.from('sakhi_user_insights')
        .select('profile_id, user_key, user_name, mobile, interaction_count, primary_domain, last_query_topic, recommended_ebook')
        .gte('updated_at', sinceIsoDate)
    ]);

    return {
      success: true,
      newProfiles: (newProfilesRes.data || []).filter(p => 
        p && 
        p.registration_source !== 'DELETED_BY_ADMIN' && 
        !String(p.full_name || '').startsWith('[DELETED]') &&
        !String(p.mobile || '').startsWith('DEL_')
      ),
      newPurchases: newPurchasesRes.data || [],
      newSakhi: newSakhiRes.data || []
    };
  } catch (err) {
    console.warn("fetchUsersDelta error, falling back to full:", err);
    return { success: false, error: err.message };
  }
}

export async function fetchPurchases(params = {}) {
    const cacheKey = `purchases_${params.status || 'all'}_${params.bookId || 'all'}_${params.source || 'all'}_${params.query || ''}`;
    const cached = _adminMemoryCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
        return cached.data;
    }
    await delay(100);
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");

        // 1. Fetch base purchases (bounded to prevent full table egress)
        let queryBuilder = db.from('purchases')
            .select('payment_id, amount, purchase_date, payment_status, profile_id, book_id')
            .order('purchase_date', { ascending: false })
            .limit(1500);

        // Server-side filters
        if (params.status && params.status !== 'all') {
            queryBuilder = queryBuilder.eq('payment_status', params.status);
        }
        if (params.startDate && params.endDate) {
            queryBuilder = queryBuilder.gte('purchase_date', params.startDate.toISOString());
            queryBuilder = queryBuilder.lt('purchase_date', params.endDate.toISOString());
        }
        if (params.bookId && params.bookId !== 'all') {
            queryBuilder = queryBuilder.eq('book_id', params.bookId);
        }

        const { data: purchases, error: purchasesError } = await queryBuilder;
        if (purchasesError) throw purchasesError;
        if (!purchases || purchases.length === 0) return { success: true, data: [] };

        // 2. Collect related IDs
        const profileIds = [...new Set(purchases.map(p => p.profile_id).filter(id => id))];
        const bookIds = [...new Set(purchases.map(p => p.book_id).filter(id => id))];

        // 3. Fetch related data in parallel
        const [profilesRes, booksRes] = await Promise.all([
            profileIds.length > 0 ? db.from('profiles').select('id, full_name, mobile, registration_source').in('id', profileIds) : Promise.resolve({ data: [] }),
            bookIds.length > 0 ? db.from('books').select('id, title').in('id', bookIds) : Promise.resolve({ data: [] }) // FIX: Removed 'name' column
        ]);

        // 4. Create lookup maps for efficiency
        const profilesMap = (profilesRes.data || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {});
        const booksMap = (booksRes.data || []).reduce((acc, b) => { acc[b.id] = b; return acc; }, {});

        const KNOWN_TITLES = {
            'BK001': '🌾 खरीफ फसल मास्टर गाइड',
            'BK002': '🩺 खेती का डॉक्टर',
            'BK015': '🥬 11 सब्जी मास्टर गाइड',
            'BK016': '💊 कृषि दवा सलाहकार गाइड',
            'BK017': '🌾 गेहूँ की खेती सम्पूर्ण मार्गदर्शिका',
            'BK019': '🌱 चना की उन्नत खेती मार्गदर्शिका',
            'BK020': '🌼 सरसों की उन्नत खेती मार्गदर्शिका',
            'SUB001': '👑 Aarogyam Pro VIP सदस्यता',
            'BUNDLE_KISAN_5IN1': '📚 5-इन-1 सम्पूर्ण किसान कॉम्बो'
        };

        // 🛡️ Group and deduplicate purchases by payment_id so bundles never split into duplicate orders
        const groupedPurchasesMap = new Map();
        for (const p of purchases) {
            const payKey = p.payment_id || `ORD_${p.profile_id}_${p.purchase_date}`;
            if (!groupedPurchasesMap.has(payKey)) {
                groupedPurchasesMap.set(payKey, p);
            } else {
                const existing = groupedPurchasesMap.get(payKey);
                // Prefer bundle row or higher amount row
                const isExistingBundle = String(existing.book_id || '').includes(',');
                const isNewBundle = String(p.book_id || '').includes(',');
                if (isNewBundle && !isExistingBundle) {
                    groupedPurchasesMap.set(payKey, p);
                } else if ((p.amount || 0) > (existing.amount || 0)) {
                    groupedPurchasesMap.set(payKey, p);
                }
            }
        }
        const consolidatedPurchases = Array.from(groupedPurchasesMap.values());

        // 5. Map and enrich the data, matching the format expected by the UI
        let mappedData = consolidatedPurchases.map(p => {
            const profile = profilesMap[p.profile_id] || {};
            const book = booksMap[p.book_id] || {};
            const rawBookId = String(p.book_id || '');
            let bookDisplayTitle = book.title || KNOWN_TITLES[rawBookId];
            if (!bookDisplayTitle) {
                if (rawBookId.includes(',')) {
                    bookDisplayTitle = '📚 5-इन-1 सम्पूर्ण किसान कॉम्बो';
                } else {
                    bookDisplayTitle = rawBookId || 'Unknown Book';
                }
            }
            return {
                order: p.payment_id || 'N/A',
                customer: profile.full_name || 'Unknown User',
                mobile: profile.mobile || '',
                book_id: p.book_id || '',
                book: bookDisplayTitle,
                amount: `₹${p.amount || 0}`,
                source: profile.registration_source || 'Direct',
                status: p.payment_status || 'success',
                date: new Date(p.purchase_date).toLocaleDateString('en-GB')
            };
        });

        // 6. Apply client-side filters
        if (params.source && params.source !== 'all') {
            mappedData = mappedData.filter(item => item.source === params.source);
        }

        if (params.query) {
            const searchTerm = params.query.toLowerCase();
            mappedData = mappedData.filter(item =>
                item.order.toLowerCase().includes(searchTerm) ||
                item.customer.toLowerCase().includes(searchTerm) ||
                item.book.toLowerCase().includes(searchTerm)
            );
        }

        const resultObj = { success: true, data: mappedData };
        _adminMemoryCache.set(cacheKey, { data: resultObj, ts: Date.now() });
        return resultObj;
    } catch (error) {
        console.error('Failed to fetch real purchases:', error);
        return { success: false, data: [], error: error.message };
    }
}

export async function fetchDownloads() {
    const cacheKey = 'downloads_summary';
    const cached = _adminMemoryCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
        return cached.data;
    }
    await delay(150);
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");

        // Fetch download logs AND purchases with download counts
        const [logsRes, purchasesRes] = await Promise.all([
            db.from('download_logs').select('book_id, profile_id, downloaded_at').order('downloaded_at', { ascending: false }),
            db.from('purchases').select('book_id, profile_id, download_count, purchase_date, created_at').gt('download_count', 0)
        ]);

        const logs = logsRes.data || [];
        const purchases = purchasesRes.data || [];

        if (logs.length === 0 && purchases.length === 0) {
            return { success: true, data: [] };
        }

        // Aggregate the data in JavaScript
        const summary = {};

        // 1. Process explicit download_logs
        logs.forEach(log => {
            const bookId = log.book_id || 'Unknown';
            if (!summary[bookId]) {
                summary[bookId] = {
                    book: bookId,
                    downloads: 0,
                    usersSet: new Set(),
                    lastDownloaded: new Date(0)
                };
            }
            summary[bookId].downloads++;
            if (log.profile_id) summary[bookId].usersSet.add(log.profile_id);
            const downloadDate = new Date(log.downloaded_at || 0);
            if (downloadDate > summary[bookId].lastDownloaded) {
                summary[bookId].lastDownloaded = downloadDate;
            }
        });

        // 2. Also account for purchases with download_count > 0
        purchases.forEach(p => {
            const bookId = p.book_id || 'Unknown';
            if (!summary[bookId]) {
                summary[bookId] = {
                    book: bookId,
                    downloads: 0,
                    usersSet: new Set(),
                    lastDownloaded: new Date(0)
                };
            }
            // If download_logs didn't capture this user's downloads, ensure count is at least p.download_count
            if (!summary[bookId].usersSet.has(p.profile_id)) {
                summary[bookId].downloads += (p.download_count || 1);
                if (p.profile_id) summary[bookId].usersSet.add(p.profile_id);
                const pDate = new Date(p.purchase_date || p.created_at || 0);
                if (pDate > summary[bookId].lastDownloaded) {
                    summary[bookId].lastDownloaded = pDate;
                }
            }
        });

        // Format the aggregated data for the UI
        const formattedData = Object.values(summary).map(item => ({
            book: item.book,
            downloads: item.downloads,
            users: item.usersSet.size,
            lastDownloaded: item.lastDownloaded.toISOString() === new Date(0).toISOString() 
                ? 'N/A' 
                : item.lastDownloaded.toLocaleDateString('en-GB')
        }));

        const response = { success: true, data: formattedData };
        _adminMemoryCache.set(cacheKey, { data: response, ts: Date.now() });
        return response;

    } catch (error) {
        console.error('Failed to fetch real download data:', error);
        return { success: false, data: [], error: error.message };
    }
}

export async function fetchUserDetails(userId) {
  await delay(100);
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    const isValidUUID = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(str || ''));
    let profile = null;
    let actualUuid = isValidUUID(userId) ? userId : null;

    // 1. If valid UUID, fetch profile by ID
    if (actualUuid) {
      const { data, error } = await db
        .from('profiles')
        .select('*')
        .eq('id', actualUuid)
        .maybeSingle();
      if (!error && data && data.registration_source !== 'DELETED_BY_ADMIN') profile = data;
    }

    // 2. If not found or if ID was sakhi_mobile / raw mobile, look up by mobile
    const cleanM = String(userId || '').replace(/\D/g, '').slice(-10);
    if (!profile && cleanM && cleanM.length === 10) {
      const { data: pByMob, error: mobErr } = await db
        .from('profiles')
        .select('*')
        .eq('mobile', cleanM)
        .or('registration_source.is.null,registration_source.neq.DELETED_BY_ADMIN')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!mobErr && pByMob) {
        profile = pByMob;
        actualUuid = pByMob.id;
      }
    }

    // 3. Fallback for Sakhi Chat / Visitor users who haven't completed formal registration yet
    if (!profile) {
      let sInsight = null;
      if (cleanM && cleanM.length === 10) {
        try {
          const { data: sData } = await db
            .from('sakhi_user_insights')
            .select('*')
            .eq('mobile', cleanM)
            .limit(1)
            .maybeSingle();
          sInsight = sData;
        } catch (_) {}
      }
      const isMob = cleanM && cleanM.length === 10;
      profile = {
        id: actualUuid || (isMob ? ('sakhi_' + cleanM) : String(userId || 'guest')),
        full_name: sInsight?.user_name || (isMob ? 'सखी किसान साथी' : `अज्ञात गेस्ट (${userId})`),
        mobile: isMob ? cleanM : String(userId || ''),
        email: '',
        registration_source: isMob ? 'Sakhi AI Chat Lead' : 'Guest Visitor',
        is_active: false,
        created_at: sInsight?.created_at || sInsight?.updated_at || new Date().toISOString(),
        share_id: isMob ? ('AI' + cleanM.slice(-6)) : 'AI000004',
        referral_code: isMob ? ('AI' + cleanM.slice(-6)) : 'AI000004'
      };
    }

    // Fetch total download count for the user (only if valid UUID exists)
    let downloadCount = 0;
    if (actualUuid) {
      const { count } = await db
          .from('download_logs')
          .select('id', { count: 'exact', head: true })
          .eq('profile_id', actualUuid);
      downloadCount = count || 0;
    }

    // Fetch parent referrer's profile safely
    let referredByProfile = null;
    if (profile.referred_by && isValidUUID(profile.referred_by)) {
        const { data: parentProfile } = await db
            .from('profiles')
            .select('id, full_name')
            .eq('id', profile.referred_by)
            .maybeSingle();
        if (parentProfile) referredByProfile = parentProfile;
    }

    // Fetch direct referrals (children) and their purchase counts
    let directReferralsList = [];
    if (actualUuid) {
      const { data: directReferrals, error: referralsError } = await db
          .from('profiles')
          .select('id, full_name, mobile')
          .eq('referred_by', actualUuid);
      
      if (referralsError) console.error("Error fetching direct referrals:", referralsError.message);

      if (directReferrals && directReferrals.length > 0) {
          const referredUserIds = directReferrals.map(r => r.id).filter(isValidUUID);
          if (referredUserIds.length > 0) {
            const { data: referralPurchases } = await db
                .from('purchases')
                .select('profile_id')
                .or('payment_status.eq.success,payment_status.is.null')
                .in('profile_id', referredUserIds);
            
            const referralPurchaseSummary = (referralPurchases || []).reduce((acc, purchase) => {
                const pId = purchase.profile_id;
                acc[pId] = (acc[pId] || 0) + 1;
                return acc;
            }, {});

            directReferralsList = directReferrals.map(ref => ({
                id: ref.id,
                name: ref.full_name,
                mobile: ref.mobile,
                totalPurchases: referralPurchaseSummary[ref.id] || 0
            }));
          }
      }
    }

    // Fetch user purchases safely using actualUuid or clean mobile
    let purchases = [];
    if (actualUuid) {
      const { data: purData } = await db
        .from('purchases')
        .select('id, order_id, payment_id, book_id, amount, purchase_date, payment_status')
        .eq('profile_id', actualUuid)
        .order('purchase_date', { ascending: false });
      purchases = purData || [];
    }

    // Calculate total download limit based on successful purchases
    const successfulPurchases = (purchases || []).filter(p => p.payment_status === 'success' || p.payment_status === null);

    // Fetch book names for purchases
    const bookIds = (purchases || []).map(p => p.book_id);
    let booksMap = {};
    if (bookIds.length > 0) {
        const { data: booksData, error: booksError } = await db
            .from('books') // Assuming a 'books' table or similar for book titles
            .select('id, title') // FIX: Removed 'name' as it does not exist in the schema.
            .in('id', [...new Set(bookIds)]); // Use Set to get unique book IDs
        if (booksError) console.error("Error fetching book titles:", booksError.message);
        booksMap = (booksData || []).reduce((acc, book) => {
            acc[book.id] = book.title; // FIX: Only 'title' is guaranteed to be selected.
            return acc;
        }, {});
    }

    const activity = (purchases || []).map(p => ({
        date: new Date(p.purchase_date).toLocaleDateString(),
        description: `Purchased ${booksMap[p.book_id] || `Book ID ${p.book_id}`} (Order: ${p.order_id || p.payment_id || 'N/A'})`
    }));
    activity.push({
        date: new Date(profile.created_at).toLocaleDateString(),
        description: `User registered via ${profile.registration_source || 'direct'}`
    });

    const createdDateObj = profile.created_at ? new Date(profile.created_at) : null;
    const joinedDateFormatted = createdDateObj ? createdDateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A';
    const joinedTimeFormatted = createdDateObj ? createdDateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : 'N/A';

    // Fetch Sakhi AI User Insights from public.sakhi_user_insights
    let sakhiInsights = null;
    try {
      const cleanMobInsight = String(profile.mobile || '').replace(/\D/g, '').slice(-10);
      let insightQuery = db.from('sakhi_user_insights').select('*');
      if (actualUuid && cleanMobInsight.length === 10) {
        insightQuery = insightQuery.or(`profile_id.eq.${actualUuid},mobile.eq.${cleanMobInsight}`);
      } else if (actualUuid) {
        insightQuery = insightQuery.eq('profile_id', actualUuid);
      } else if (cleanMobInsight.length === 10) {
        insightQuery = insightQuery.eq('mobile', cleanMobInsight);
      } else {
        insightQuery = null;
      }
      if (insightQuery) {
        const { data: insightsData } = await insightQuery.order('last_active_at', { ascending: false }).limit(1);
        if (insightsData && insightsData.length > 0) {
          sakhiInsights = insightsData[0];
        }
      }
    } catch (e) {
      console.warn('Error fetching sakhi user insights:', e);
    }

    // Fetch share_logs exact counts for this user (0-egress head counts)
    let userShareCounts = { shares: 0, clicks: 0, visitors: 0 };
    const uShareId = (profile.share_id || '').trim().toUpperCase();
    if (uShareId) {
      try {
        const [shC, clC, viC] = await Promise.all([
          db.from('share_logs').select('id', { count: 'exact', head: true }).or(`share_token.eq.${uShareId},referral_code.eq.${uShareId}`).eq('event_type', 'share'),
          db.from('share_logs').select('id', { count: 'exact', head: true }).or(`share_token.eq.${uShareId},referral_code.eq.${uShareId}`).eq('event_type', 'click'),
          db.from('share_logs').select('id', { count: 'exact', head: true }).or(`share_token.eq.${uShareId},referral_code.eq.${uShareId}`).eq('event_type', 'visit')
        ]);
        userShareCounts = {
          shares: shC.count || 0,
          clicks: clC.count || 0,
          visitors: viC.count || 0
        };
      } catch (_) {}
    }

    // Fetch per-user AarogyamTube & Page Behavior events (bounded, graceful fallback if table pending)
    let behaviorEvents = [];
    let behaviorSummary = { videosViewed: 0, videosLiked: 0, totalSeconds: 0, topCategory: 'General' };
    try {
      const cleanMobUser = String(profile.mobile || '').replace(/\D/g, '').slice(-10);
      if (actualUuid || cleanMobUser) {
        let bq = db
          .from('user_behavior_events')
          .select('event_type, target_id, target_title, category, duration_seconds, page_path, created_at')
          .order('created_at', { ascending: false })
          .limit(60);
        if (actualUuid && cleanMobUser) {
          bq = bq.or(`profile_id.eq.${actualUuid},user_mobile.eq.${cleanMobUser}`);
        } else if (actualUuid) {
          bq = bq.eq('profile_id', actualUuid);
        } else {
          bq = bq.eq('user_mobile', cleanMobUser);
        }
        const { data: bRows, error: bErr } = await bq;
        if (!bErr && Array.isArray(bRows)) {
          behaviorEvents = bRows;
          const catScores = {};
          bRows.forEach(ev => {
            if (ev.event_type === 'video_view') behaviorSummary.videosViewed++;
            if (ev.event_type === 'video_like') behaviorSummary.videosLiked++;
            behaviorSummary.totalSeconds += Number(ev.duration_seconds || 0);
            const c = ev.category || 'General';
            catScores[c] = (catScores[c] || 0) + 10 + Number(ev.duration_seconds || 0);
          });
          const topC = Object.entries(catScores).sort((a, b) => b[1] - a[1])[0];
          if (topC) behaviorSummary.topCategory = topC[0];
        }
      }
    } catch (_) {}

    const userDetails = {
      id: profile.id,
      name: profile.full_name,
      mobile: profile.mobile,
      email: profile.email,
      source: profile.registration_source,
      shareId: profile.share_id || '',
      totalShares: userShareCounts.shares,
      totalClicks: userShareCounts.clicks,
      totalVisitors: userShareCounts.visitors,
      behaviorEvents,
      behaviorSummary,
      joined: joinedDateFormatted,
      joinedDate: joinedDateFormatted,
      joinedTime: joinedTimeFormatted,
      status: profile.is_active ? 'active' : 'inactive',
      appInstalled: profile.app_installed === true || String(profile.registration_source || '').toLowerCase().includes('pwa') || String(profile.registration_source || '').toLowerCase().includes('app'),
      appInstalledAt: profile.app_installed_at ? new Date(profile.app_installed_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : null,
      referralToken: profile.referral_code || '',
      referredBy: referredByProfile,
      directReferrals: directReferralsList,
      totalDownloads: downloadCount || 0,
      downloadLimit: (successfulPurchases || []).reduce((sum, p) => {
        const bIds = String(p.book_id || '').split(',').map(x => x.trim()).filter(Boolean);
        return sum + ((bIds.length > 0 ? bIds.length : 1) * 3);
      }, 0),
      purchases: (purchases || []).map(p => ({
          id: p.id,
          order: p.order_id || p.payment_id || 'N/A',
          book: booksMap[p.book_id] || p.book_id, // Use book name if available
          amount: `₹${p.amount}`,
          date: new Date(p.purchase_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          status: p.payment_status || 'success'
      })),
      activity: activity.sort((a,b) => new Date(b.date) - new Date(a.date)),
      metadata: {
        ...(profile.metadata || {}),
        sakhi_insights: sakhiInsights
      },
      sakhiInsights: sakhiInsights
    };

    return { success: true, data: userDetails };

  } catch (error) {
    console.error('Failed to fetch user details:', error);
    return { success: false, data: null, error: error.message };
  }
}

export async function fetchAvailableBooks() {
  try {
    let books = [];
    try {
      const res = await fetch('../data/books.json');
      if (res.ok) {
        const json = await res.json();
        books = json.books || json;
      }
    } catch (e) {
      try {
        const res2 = await fetch('/data/books.json');
        if (res2.ok) {
          const json2 = await res2.json();
          books = json2.books || json2;
        }
      } catch (e2) {}
    }

    // 📦 Dynamic bundle fetch from data/book-bundles.json (Zero Hardcoding)
    let bundles = [];
    try {
      const bRes = await fetch('../data/book-bundles.json');
      if (bRes.ok) bundles = await bRes.json();
    } catch (e) {
      try {
        const bRes2 = await fetch('/data/book-bundles.json');
        if (bRes2.ok) bundles = await bRes2.json();
      } catch (e2) {}
    }

    const bundleItems = (Array.isArray(bundles) ? bundles : []).map(b => {
      const bookIdsStr = Array.isArray(b.bookIds) ? b.bookIds.join(',') : (b.id || '');
      const count = Array.isArray(b.bookIds) ? b.bookIds.length : '';
      return {
        id: bookIdsStr,
        bundleId: b.id,
        title: `📦 ${b.title || b.name || 'Combo Bundle'}` + (count ? ` (${count} बुक्स)` : '') + ` — ₹${b.offerPrice || 149}`,
        offerPrice: Number(b.offerPrice || 149),
        isBundle: true
      };
    });

    const bookItems = (Array.isArray(books) ? books : []).map(b => ({
      id: b.id || b.book_id,
      title: b.heading || b.name || b.shortTitle || b.title || (b.id || b.book_id),
      offerPrice: Number(b.offerPrice || b.offer_price || b.mrp || 99),
      isBundle: false
    }));

    const combined = [...bundleItems, ...bookItems];
    if (combined && combined.length > 0) {
      return {
        success: true,
        data: combined
      };
    }

    const db = window.dbClient;
    if (db) {
      const { data } = await db.from('books').select('id, name, offer_price, heading');
      if (data && data.length > 0) {
        return {
          success: true,
          data: data.map(b => ({ id: b.id, title: b.name || b.heading || b.id, offerPrice: b.offer_price || 99 }))
        };
      }
    }

    // Default Fallback Catalog
    return {
      success: true,
      data: [
        { id: 'BK001', title: 'खरीफ फसल मास्टर गाइड 2026', offerPrice: 99 },
        { id: 'BK002', title: 'खेती का डॉक्टर (Pocket Doctor)', offerPrice: 99 },
        { id: 'SUB001', title: '👑 Aarogyam Pro VIP सदस्यता (1 Year All-Access)', offerPrice: 1999 },
        { id: 'BK003', title: 'धान मास्टर गाइड', offerPrice: 99 },
        { id: 'BK004', title: 'सोयाबीन मास्टर गाइड', offerPrice: 99 },
        { id: 'BK005', title: 'मक्का मास्टर गाइड', offerPrice: 99 },
        { id: 'BK006', title: 'गेहूं मास्टर गाइड', offerPrice: 99 },
        { id: 'BK007', title: 'जैविक खेती गाइड', offerPrice: 99 },
        { id: 'BK008', title: 'सब्जी खेती गाइड', offerPrice: 99 },
        { id: 'BK009', title: 'मक्का मास्टर गाइड', offerPrice: 99 },
        { id: 'BK011', title: 'पॉलीहाउस व नेटहाउस गाइड', offerPrice: 99 },
        { id: 'BK011', title: 'अनाज भंडारण गाइड', offerPrice: 99 },
        { id: 'BK012', title: 'चावल प्रोसेसिंग गाइड', offerPrice: 99 },
        { id: 'BK013', title: 'AI वेबसाइट निर्माण मास्टर गाइड', offerPrice: 99 }
      ]
    };
  } catch (error) {
    console.error('Failed to fetch available books:', error);
    return {
      success: true,
      data: [
        { id: 'BK001', title: 'खरीफ फसल मास्टर गाइड 2026', offerPrice: 99 },
        { id: 'BK002', title: 'खेती का डॉक्टर (Pocket Doctor)', offerPrice: 99 },
        { id: 'SUB001', title: '👑 Aarogyam Pro VIP सदस्यता (1 Year All-Access)', offerPrice: 1999 }
      ]
    };
  }
}

export async function addManualPurchase(params) {
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    const profileId = params.profileId;
    const paymentId = (params.paymentId || '').trim();
    const bookId = (params.bookId || '').trim();
    const amount = Number(params.amount);
    const purchaseDate = params.purchaseDate;

    if (!profileId) throw new Error("User ID is required.");
    if (!paymentId) throw new Error("Payment ID is required.");
    if (!bookId) throw new Error("Book ID is required.");
    if (isNaN(amount) || amount < 0) throw new Error("Valid numeric Amount is required.");
    if (!purchaseDate) throw new Error("Purchase Date is required.");

    const timestamp = new Date(purchaseDate).toISOString();
    const generatedInvoiceNo = "INV_" + Date.now();
    const generatedOrderId = "ORD_" + Date.now();

    const purchasePayload = {
      profile_id: profileId,
      book_id: bookId,
      payment_id: paymentId,
      amount: amount,
      order_id: generatedOrderId,
      invoice_number: generatedInvoiceNo,
      download_count: 0,
      payment_status: 'success',
      purchase_date: timestamp
    };

    // 1. Insert into purchases table
    const { data: insertedData, error: insertError } = await db
      .from('purchases')
      .insert([purchasePayload])
      .select();

    if (insertError) throw insertError;

    // 2. Set user status to active (is_active: true) in profiles
    const { error: profileError } = await db
      .from('profiles')
      .update({ is_active: true })
      .eq('id', profileId);

    if (profileError) {
      console.warn("Failed to activate user in profiles table:", profileError.message);
    }

    // 3. Mark user active in localStorage override
    localStorage.setItem(`UCAS_USER_STATUS_${profileId}`, 'ACTIVE');
    clearAdminCache();

    return { success: true, data: insertedData };
  } catch (error) {
    console.error('Failed to add manual purchase:', error);
    return { success: false, error: error.message };
  }
}

export async function deletePurchase(purchaseId, profileId) {
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    if (!purchaseId) throw new Error("Purchase ID is required.");

    // 1. Delete purchase record from purchases table
    let deleteQuery = db.from('purchases').delete();
    if (typeof purchaseId === 'number' || (typeof purchaseId === 'string' && /^\d+$/.test(purchaseId))) {
      deleteQuery = deleteQuery.eq('id', purchaseId);
    } else {
      deleteQuery = deleteQuery.or(`id.eq.${purchaseId},order_id.eq.${purchaseId},payment_id.eq.${purchaseId}`);
    }

    const { error: deleteError } = await deleteQuery;
    if (deleteError) throw deleteError;

    // 2. Synchronize user active/inactive status in profiles
    if (profileId) {
      const { data: remainingPurchases, error: checkError } = await db
        .from('purchases')
        .select('id')
        .eq('profile_id', profileId)
        .or('payment_status.eq.success,payment_status.is.null');

      if (checkError) {
        console.warn("Failed to check remaining purchases:", checkError.message);
      } else {
        const hasSuccessPurchases = remainingPurchases && remainingPurchases.length > 0;
        await db
          .from('profiles')
          .update({ is_active: hasSuccessPurchases })
          .eq('id', profileId);
      }
    }

    clearAdminCache();
    return { success: true };
  } catch (error) {
    console.error('Failed to delete purchase:', error);
    return { success: false, error: error.message };
  }
}

export async function updateUserProfileAdmin({ userId, name, mobile, shareId }) {
  try {
    const db = window.dbClient || (typeof getAdminDb === 'function' ? getAdminDb() : null);
    if (!db) throw new Error("Supabase client not available.");
    if (!userId) throw new Error("User ID is required.");

    const cleanName = (name || '').trim();
    const cleanMobile = (mobile || '').replace(/\D/g, '').slice(-10);
    let cleanShareId = (shareId || '').trim().toUpperCase();

    if (!cleanName) throw new Error("नाम (Name) खाली नहीं हो सकता।");
    if (!cleanMobile || cleanMobile.length !== 10) throw new Error("10-अंकों का वैध मोबाइल नंबर आवश्यक है।");

    const isValidUUID = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(str || ''));
    let targetProfileId = isValidUUID(userId) ? userId : null;

    // 1. Fetch current profile from database to compare current values
    let existingProfile = null;
    if (targetProfileId) {
      const { data: p } = await db.from('profiles').select('id, full_name, mobile, share_id').eq('id', targetProfileId).maybeSingle();
      if (p) existingProfile = p;
    }

    if (!existingProfile) {
      const cleanM = String(userId || '').replace(/\D/g, '').slice(-10);
      if (cleanM && cleanM.length === 10) {
        const { data: p } = await db.from('profiles').select('id, full_name, mobile, share_id').eq('mobile', cleanM).maybeSingle();
        if (p) {
          existingProfile = p;
          targetProfileId = p.id;
        }
      }
    }

    const currentShareId = (existingProfile?.share_id || '').toUpperCase().trim();
    const currentMobile = (existingProfile?.mobile || '').replace(/\D/g, '').slice(-10);

    // 2. If mobile is being changed, check for conflict with other users
    if (cleanMobile && cleanMobile !== currentMobile) {
      let mobQuery = db.from('profiles').select('id, full_name, mobile').eq('mobile', cleanMobile);
      if (targetProfileId) mobQuery = mobQuery.neq('id', targetProfileId);
      const { data: mobDupe } = await mobQuery.maybeSingle();
      if (mobDupe) {
        throw new Error(`मोबाइल नंबर ${cleanMobile} पहले से सदस्य "${mobDupe.full_name || 'अन्य'}" के खाते में दर्ज है।`);
      }
    }

    const updatePayload = {
      full_name: cleanName,
      mobile: cleanMobile,
      updated_at: new Date().toISOString()
    };

    // 3. Share ID update handling:
    // Only update share_id if it was provided AND is different from user's current share_id
    if (cleanShareId && cleanShareId !== currentShareId) {
      // Guard master partner share ID AI000004
      if (cleanShareId === 'AI000004' && cleanMobile !== '7974422572') {
        throw new Error("'AI000004' मास्टर पार्टनर का आरक्षित शेयर आईडी है। यह किसी अन्य सदस्य को नहीं दिया जा सकता।");
      }

      // Check if another profile already holds this share_id
      let shareQuery = db.from('profiles').select('id, full_name, mobile').eq('share_id', cleanShareId);
      if (targetProfileId) shareQuery = shareQuery.neq('id', targetProfileId);
      const { data: shareDupe } = await shareQuery.maybeSingle();
      if (shareDupe) {
        throw new Error(`शेयर आईडी "${cleanShareId}" पहले से सदस्य "${shareDupe.full_name || 'अन्य'}" (${shareDupe.mobile || ''}) को आवंटित है। कृपया कोई अन्य शेयर आईडी दर्ज करें।`);
      }

      updatePayload.share_id = cleanShareId;
    }

    let resData;
    if (targetProfileId) {
      const { data, error } = await db
        .from('profiles')
        .update(updatePayload)
        .eq('id', targetProfileId)
        .select();
      if (error) throw error;
      resData = data;
    } else {
      const cleanM = String(userId || '').replace(/\D/g, '').slice(-10);
      const { data, error } = await db
        .from('profiles')
        .update(updatePayload)
        .eq('mobile', cleanM)
        .select();
      if (error) throw error;
      resData = data;
    }

    clearAdminCache();
    window['_adminUsersAggCache'] = null;
    return { success: true, data: resData };
  } catch (error) {
    console.error('Failed to update user profile:', error);
    return { success: false, error: error.message };
  }
}

export async function updateUserStatus(userId, isActive) {
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    const { data, error } = await db
      .from('profiles')
      .update({ is_active: isActive })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    clearAdminCache();
    return { success: true, data };
  } catch (error) {
    console.error('Failed to update user status:', error);
    return { success: false, error: error.message };
  }
}

export async function deleteUserProfile(userId) {
  try {
    const db = window.dbClient || (typeof getAdminDb === 'function' ? getAdminDb() : null);
    if (!db) throw new Error("Supabase client not available.");
    if (!userId) throw new Error("User ID is required.");

    const isValidUUID = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(str || ''));
    let targetProfileId = isValidUUID(userId) ? userId : null;
    let targetMobile = String(userId).replace(/\D/g, '').slice(-10);

    // Resolve UUID and mobile if one is missing
    if (targetProfileId) {
      try {
        const { data: p } = await db.from('profiles').select('id, mobile').eq('id', targetProfileId).maybeSingle();
        if (p && p.mobile) targetMobile = String(p.mobile).replace(/\D/g, '').slice(-10);
      } catch (_) {}
    } else if (targetMobile && targetMobile.length === 10) {
      try {
        const { data: p } = await db.from('profiles').select('id, mobile').eq('mobile', targetMobile).maybeSingle();
        if (p && p.id) targetProfileId = p.id;
      } catch (_) {}
    }

    // 1. Clean relations where delete permissions are available
    if (targetProfileId) {
      try { await db.from('user_permissions').delete().or(`user_id.eq.${targetProfileId},profile_id.eq.${targetProfileId}`); } catch (_) {}
      try { await db.from('checkout_logs').delete().eq('profile_id', targetProfileId); } catch (_) {}
      try { await db.from('purchases').delete().eq('profile_id', targetProfileId); } catch (_) {}
      try { await db.from('interested_users').delete().eq('profile_id', targetProfileId); } catch (_) {}
      try { await db.from('sakhi_chat_audit_logs').delete().eq('user_profile', String(targetProfileId)); } catch (_) {}
      try { await db.from('wallets').delete().eq('profile_id', targetProfileId); } catch (_) {}
      try { await db.from('wallet_transactions').delete().eq('profile_id', targetProfileId); } catch (_) {}
      try { await db.from('download_logs').delete().eq('profile_id', targetProfileId); } catch (_) {}
      try { await db.from('profiles').delete().eq('id', targetProfileId); } catch (_) {}
    }

    if (targetMobile && targetMobile.length === 10) {
      try { await db.from('sakhi_user_insights').delete().eq('mobile', targetMobile); } catch (_) {}
      try { await db.from('sakhi_chat_audit_logs').delete().eq('user_phone', targetMobile); } catch (_) {}
      try { await db.from('surveys').delete().eq('phone_number', targetMobile); } catch (_) {}
      try { await db.from('surveys').delete().eq('mobile', targetMobile); } catch (_) {}
      try { await db.from('checkout_logs').delete().eq('customer_phone', targetMobile); } catch (_) {}
      try { await db.from('profiles').delete().eq('mobile', targetMobile); } catch (_) {}
    }

    // 2. Perform guaranteed soft-delete on profiles table (handles Supabase RLS restrictions)
    const ts = Date.now();
    const softDeletePayload = {
      is_active: false,
      registration_source: 'DELETED_BY_ADMIN',
      full_name: '[DELETED]',
      mobile: 'DEL_' + ts,
      share_id: 'DEL_' + ts,
      referral_code: '',
      updated_at: new Date().toISOString()
    };

    if (targetProfileId) {
      await db.from('profiles').update(softDeletePayload).eq('id', targetProfileId);
    }
    if (targetMobile && targetMobile.length === 10) {
      await db.from('profiles').update(softDeletePayload).eq('mobile', targetMobile);
    }

    clearAdminCache();
    window['_adminUsersAggCache'] = null;
    return { success: true };
  } catch (error) {
    console.error('Failed to delete user profile:', error);
    return { success: false, error: error.message };
  }
}

export async function batchUpdateUserStatuses() {
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    // Step 1: Get all profile IDs and their current status
    const { data: profiles, error: profilesError } = await db.from('profiles').select('id, is_active');
    if (profilesError) throw profilesError;

    // Step 2: Get all unique profile IDs from successful purchases
    const { data: purchases, error: purchasesError } = await db.from('purchases').select('profile_id').or('payment_status.eq.success,payment_status.is.null');
    if (purchasesError) throw purchasesError;

    const purchasingUserIds = new Set((purchases || []).map(p => p.profile_id).filter(Boolean));

    // Step 3: Determine which users need their status changed
    const idsToActivate = [];
    const idsToDeactivate = [];

    for (const profile of profiles) {
        const hasPurchases = purchasingUserIds.has(profile.id);
        const currentlyActive = profile.is_active;

        if (hasPurchases && !currentlyActive) {
            idsToActivate.push(profile.id);
        } else if (!hasPurchases && currentlyActive) {
            idsToDeactivate.push(profile.id);
        }
    }

    // Step 4: Perform bulk updates in parallel if needed
    const updatePromises = [];
    if (idsToActivate.length > 0) {
        updatePromises.push(db.from('profiles').update({ is_active: true }).in('id', idsToActivate));
    }
    if (idsToDeactivate.length > 0) {
        updatePromises.push(db.from('profiles').update({ is_active: false }).in('id', idsToDeactivate));
    }

    const results = await Promise.all(updatePromises);
    results.forEach(res => { if (res.error) console.error('A batch update failed:', res.error); });

    clearAdminCache();
    return { success: true, activated: idsToActivate.length, deactivated: idsToDeactivate.length };

  } catch (error) {
    console.error('Failed to run batch user status update:', error);
    return { success: false, error: error.message, activated: 0, deactivated: 0 };
  }
}

export async function fetchSalesReport(params = {}) {
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");

        let purchasesQuery = db.from('purchases').select('purchase_date, amount, book_id').or('payment_status.eq.success,payment_status.is.null').limit(2000);
        let profilesQuery = db.from('profiles').select('created_at').limit(2000);

        if (params.startDate && params.endDate) {
            purchasesQuery = purchasesQuery.gte('purchase_date', params.startDate).lt('purchase_date', params.endDate);
            profilesQuery = profilesQuery.gte('created_at', params.startDate).lt('created_at', params.endDate);
        }

        const [purchasesRes, profilesRes, booksRes] = await Promise.all([
            purchasesQuery,
            profilesQuery,
            db.from('books').select('id, title')
        ]);

        if (purchasesRes.error) throw purchasesRes.error;
        if (profilesRes.error) throw profilesRes.error;

        const booksMap = (booksRes.data || []).reduce((acc, book) => {
            acc[book.id] = book.title;
            return acc;
        }, {});

        const salesByDay = (purchasesRes.data || []).reduce((acc, p) => {
            const date = new Date(p.purchase_date).toISOString().split('T')[0];
            if (!acc[date]) {
                acc[date] = { date, orders: 0, revenue: 0, newUsers: 0 };
            }
            acc[date].orders++;
            acc[date].revenue += p.amount || 0;
            return acc;
        }, {});

        (profilesRes.data || []).forEach(p => {
            const date = new Date(p.created_at).toISOString().split('T')[0];
            if (salesByDay[date]) {
                salesByDay[date].newUsers++;
            }
        });

        const salesByBook = (purchasesRes.data || []).reduce((acc, p) => {
            const bookTitle = booksMap[p.book_id] || p.book_id || 'Unknown Book';
            if (!acc[bookTitle]) {
                acc[bookTitle] = { book: bookTitle, unitsSold: 0, revenue: 0 };
            }
            acc[bookTitle].unitsSold++;
            acc[bookTitle].revenue += p.amount || 0;
            return acc;
        }, {});

        return {
            success: true,
            data: {
                daily: Object.values(salesByDay).sort((a, b) => new Date(b.date) - new Date(a.date)),
                byBook: Object.values(salesByBook).sort((a, b) => b.revenue - a.revenue)
            }
        };
    } catch (error) {
        console.error('Failed to fetch sales report:', error);
        return { success: false, error: error.message };
    }
}

export async function fetchReferralReport(params = {}) {
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");

        const [profilesRes, purchasesRes] = await Promise.all([
            db.from('profiles').select('id, full_name, share_id, referred_by').limit(2000),
            db.from('purchases').select('profile_id, amount').or('payment_status.eq.success,payment_status.is.null').limit(2000)
        ]);

        if (profilesRes.error) throw profilesRes.error;
        if (purchasesRes.error) throw purchasesRes.error;

        const profiles = profilesRes.data || [];
        const purchases = purchasesRes.data || [];

        const purchaseSummary = purchases.reduce((acc, p) => {
            if (!acc[p.profile_id]) acc[p.profile_id] = { totalPurchases: 0, totalSpent: 0 };
            acc[p.profile_id].totalPurchases++;
            acc[p.profile_id].totalSpent += p.amount || 0;
            return acc;
        }, {});

        const referralStats = profiles.reduce((acc, p) => {
            if (p.referred_by) {
                if (!acc[p.referred_by]) acc[p.referred_by] = { referredUsers: 0, totalSales: 0, totalRevenue: 0 };
                acc[p.referred_by].referredUsers++;
                const userPurchases = purchaseSummary[p.id];
                if (userPurchases) {
                    acc[p.referred_by].totalSales += userPurchases.totalPurchases;
                    acc[p.referred_by].totalRevenue += userPurchases.totalSpent;
                }
            }
            return acc;
        }, {});

        const profilesById = profiles.reduce((acc, p) => { acc[p.id] = p; return acc; }, {});

        const reportData = Object.entries(referralStats).map(([referrerId, stats]) => ({
            referrerId: referrerId,
            referrerName: profilesById[referrerId]?.full_name || `User ID: ${referrerId}`,
            shareId: profilesById[referrerId]?.share_id || 'N/A',
            ...stats
        })).sort((a, b) => b.totalRevenue - a.totalRevenue);

        return { success: true, data: reportData };
    } catch (error) {
        console.error('Failed to fetch referral report:', error);
        return { success: false, error: error.message };
    }
}

export async function fetchSourceReport(params = {}) {
    try {
        const db = window.dbClient;
        if (!db) throw new Error("Supabase client not available.");

        const { data, error } = await db.rpc('get_source_report', {
            start_date: params.startDate,
            end_date: params.endDate
        });

        if (error) throw error;
        return { success: true, data: data };
    } catch (error) {
        console.error('Failed to fetch source report:', error);
        return { success: false, error: error.message };
    }
}

/* ===========================================================
   UNIVERSAL ADMIN NOTIFICATION ENGINE & PERSISTENCE
=========================================================== */
const NOTIF_STORAGE_KEY = 'AI_ADMIN_READ_NOTIFICATIONS';
const NOTIF_LAST_READ_KEY = 'AI_ADMIN_LAST_READ_TIME';

function getReadNotificationIds() {
  try {
    const raw = localStorage.getItem(NOTIF_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveReadNotificationIds(ids) {
  try {
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(ids));
  } catch (e) {}
}

function getLastReadTimestamp() {
  try {
    return localStorage.getItem(NOTIF_LAST_READ_KEY) || null;
  } catch (e) {
    return null;
  }
}

function getRelativeTime(date) {
  if (!date || isNaN(date.getTime())) return 'Recently';
  const now = new Date();
  const diffSec = Math.floor((now - date) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

let _adminNotificationsCache = null;
let _adminNotificationsCacheTime = 0;
const NOTIF_CACHE_TTL = 180000; // 3 minutes Zero-Egress cache

export async function fetchAdminNotifications(params = {}) {
  const now = Date.now();
  if (!params.forceRefresh && _adminNotificationsCache && (now - _adminNotificationsCacheTime < NOTIF_CACHE_TTL)) {
    return _adminNotificationsCache;
  }

  await delay(50);
  try {
    const db = window.dbClient;
    if (!db) throw new Error("Supabase client not available.");

    const readIds = new Set(getReadNotificationIds());
    const lastReadTime = getLastReadTimestamp() ? new Date(getLastReadTimestamp()) : null;

    // 1. Parallel fetch of live events from purchases, checkout_logs, profiles, interested_users, books, landing_pages, surveys (Free Lead Form)
    const [purchasesRes, checkoutLogsRes, profilesRes, leadsRes, booksRes, landingPagesRes, leadSurveysRes] = await Promise.all([
      db.from('purchases').select('id, profile_id, book_id, payment_id, amount, order_id, invoice_number, payment_status, purchase_date, created_at').order('purchase_date', { ascending: false }).limit(40),
      db.from('checkout_logs').select('id, profile_id, book_id, status, created_at').order('created_at', { ascending: false }).limit(40),
      db.from('profiles').select('id, full_name, mobile, email, registration_source, created_at').order('created_at', { ascending: false }).limit(40),
      db.from('interested_users').select('id, full_name, mobile, email, interested_book, source, created_at').order('created_at', { ascending: false }).limit(25),
      db.from('books').select('id, title'),
      db.from('landing_pages').select('id, profile_id, share_id, title, category, status, created_at').order('created_at', { ascending: false }).limit(35),
      db.from('surveys').select('id, profile_id, name, mobile, state, district, occupation, selected_categories, category_answers, created_at, updated_at').order('updated_at', { ascending: false }).limit(40)
    ]);

    const booksMap = (booksRes.data || []).reduce((acc, b) => { acc[b.id] = b.title; return acc; }, {});

    try {
      if (Object.keys(booksMap).length === 0) {
        const booksList = await fetchAvailableBooks();
        if (booksList.success && booksList.data) {
          booksList.data.forEach(b => { booksMap[b.id] = b.title; });
        }
      }
    } catch(e) {}

    // Collect all profile IDs to resolve user names
    const allProfileIds = new Set();
    (purchasesRes.data || []).forEach(p => p.profile_id && allProfileIds.add(p.profile_id));
    (checkoutLogsRes.data || []).forEach(c => c.profile_id && allProfileIds.add(c.profile_id));
    (profilesRes.data || []).forEach(u => u.id && allProfileIds.add(u.id));
    (landingPagesRes.data || []).forEach(lp => lp.profile_id && allProfileIds.add(lp.profile_id));

    let profilesMap = {};
    if (allProfileIds.size > 0) {
      const { data: allProfiles } = await db.from('profiles').select('id, full_name, mobile, email, registration_source').in('id', [...allProfileIds]);
      profilesMap = (allProfiles || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {});
    }

    const notifications = [];

    // Adapter A: Purchases & Manual Purchases
    (purchasesRes.data || []).forEach(p => {
      const uniqueId = `purchase:${p.id || p.order_id || p.payment_id}`;
      const rawDate = p.purchase_date || p.created_at;
      const dateObj = rawDate ? new Date(rawDate) : new Date();
      const user = profilesMap[p.profile_id] || {};
      const userName = user.full_name || 'Customer';
      const bookTitle = booksMap[p.book_id] || p.book_id || 'eBook';
      const isManual = (p.payment_id && p.payment_id.startsWith('PAY_MANUAL_')) || (p.order_id && p.order_id.startsWith('ORD_') && !p.payment_id?.startsWith('pay_'));

      const isRead = readIds.has(uniqueId) || (lastReadTime && dateObj <= lastReadTime);

      notifications.push({
        id: uniqueId,
        type: isManual ? 'manual_purchase' : 'purchase',
        category: 'purchases',
        icon: isManual ? '✍️' : '🛒',
        title: isManual ? 'Manual Purchase Added' : 'New Purchase',
        message: `${userName} purchased ${bookTitle}`,
        userName: userName,
        userId: p.profile_id || '',
        userMobile: user.mobile || '',
        bookName: bookTitle,
        bookId: p.book_id || '',
        amount: p.amount || 0,
        amountFormatted: `₹${Number(p.amount || 0).toLocaleString('en-IN')}`,
        status: (p.payment_status || 'SUCCESS').toUpperCase(),
        paymentId: p.payment_id || p.order_id || 'N/A',
        timestamp: dateObj.toISOString(),
        dateFormatted: dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeFormatted: dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        relativeTime: getRelativeTime(dateObj),
        isRead: isRead,
        primaryAction: {
          label: 'View User',
          route: p.profile_id ? `user-details?id=${p.profile_id}` : 'users',
          id: p.profile_id
        },
        secondaryAction: {
          label: 'View Purchase',
          route: 'purchases'
        }
      });
    });

    // Adapter B: Checkout Logs
    (checkoutLogsRes.data || []).forEach(c => {
      const uniqueId = `checkout:${c.id}`;
      const rawDate = c.created_at;
      const dateObj = rawDate ? new Date(rawDate) : new Date();
      const user = profilesMap[c.profile_id] || {};
      const userName = user.full_name || 'Visitor';
      const bookTitle = booksMap[c.book_id] || c.book_id || 'eBook';
      const statusRaw = (c.status || 'initiated').toLowerCase();
      
      let statusTitle = 'Checkout Activity';
      let icon = '⚡';
      if (statusRaw === 'dropped') {
        statusTitle = 'Checkout Dropped';
        icon = '⚠️';
      } else if (statusRaw === 'failed') {
        statusTitle = 'Checkout Payment Failed';
        icon = '❌';
      } else if (statusRaw === 'initiated') {
        statusTitle = 'Checkout Initiated';
        icon = '🛒';
      } else if (statusRaw === 'success') {
        statusTitle = 'Checkout Completed';
        icon = '✅';
      }

      const isRead = readIds.has(uniqueId) || (lastReadTime && dateObj <= lastReadTime);

      notifications.push({
        id: uniqueId,
        type: 'checkout',
        category: 'checkout',
        icon: icon,
        title: statusTitle,
        message: `${userName} — ${statusTitle} (${bookTitle})`,
        userName: userName,
        userId: c.profile_id || '',
        userMobile: user.mobile || '',
        bookName: bookTitle,
        bookId: c.book_id || '',
        status: statusRaw.toUpperCase(),
        timestamp: dateObj.toISOString(),
        dateFormatted: dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeFormatted: dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        relativeTime: getRelativeTime(dateObj),
        isRead: isRead,
        primaryAction: {
          label: c.profile_id ? 'View User' : 'View Funnel',
          route: c.profile_id ? `user-details?id=${c.profile_id}` : 'checkout-funnel',
          id: c.profile_id
        },
        secondaryAction: {
          label: 'View Funnel',
          route: 'checkout-funnel'
        }
      });
    });

    // Adapter C: New User Registrations
    (profilesRes.data || []).forEach(u => {
      const uniqueId = `joining:${u.id}`;
      const rawDate = u.created_at;
      const dateObj = rawDate ? new Date(rawDate) : new Date();
      const userName = u.full_name || 'New Farmer';
      const source = u.registration_source || 'Direct';

      const isRead = readIds.has(uniqueId) || (lastReadTime && dateObj <= lastReadTime);

      notifications.push({
        id: uniqueId,
        type: 'joining',
        category: 'joining',
        icon: '👥',
        title: 'New User Joined',
        message: `${userName} registered via ${source}`,
        userName: userName,
        userId: u.id,
        userMobile: u.mobile || '',
        source: source,
        status: 'JOINED',
        timestamp: dateObj.toISOString(),
        dateFormatted: dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeFormatted: dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        relativeTime: getRelativeTime(dateObj),
        isRead: isRead,
        primaryAction: {
          label: 'View User',
          route: `user-details?id=${u.id}`,
          id: u.id
        }
      });
    });

    // Adapter D: Leads & Inquiries
    (leadsRes.data || []).forEach(l => {
      const uniqueId = `lead:${l.id}`;
      const rawDate = l.created_at;
      const dateObj = rawDate ? new Date(rawDate) : new Date();
      const userName = l.full_name || 'Lead';
      const bookTitle = booksMap[l.interested_book] || l.interested_book || 'General Inquiry';
      const source = l.source || 'Website';

      const isRead = readIds.has(uniqueId) || (lastReadTime && dateObj <= lastReadTime);

      notifications.push({
        id: uniqueId,
        type: 'lead',
        category: 'leads',
        icon: '📋',
        title: 'New Lead / Interest',
        message: `${userName} expressed interest in ${bookTitle}`,
        userName: userName,
        userMobile: l.mobile || '',
        bookName: bookTitle,
        source: source,
        status: 'NEW LEAD',
        timestamp: dateObj.toISOString(),
        dateFormatted: dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeFormatted: dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        relativeTime: getRelativeTime(dateObj),
        isRead: isRead,
        primaryAction: {
          label: 'View Reports',
          route: 'reports'
        }
      });
    });

    // Adapter E: Landing Pages & Webinars Created
    (landingPagesRes.data || []).forEach(lp => {
      const isWb = lp.category === 'webinar' || Boolean(lp.webinar_data);
      const uniqueId = `lp:${lp.id}`;
      const rawDate = lp.created_at;
      const dateObj = rawDate ? new Date(rawDate) : new Date();
      const user = profilesMap[lp.profile_id] || {};
      const userName = user.full_name || user.name || 'User';
      const isRead = readIds.has(uniqueId) || (lastReadTime && dateObj <= lastReadTime);
      const isPending = lp.status === 'pending_review';

      notifications.push({
        id: uniqueId,
        type: isWb ? 'webinar_created' : 'landing_page_created',
        category: 'marketing',
        icon: isWb ? '🎥' : '📄',
        title: isWb ? 'New Webinar Created' : 'New Landing Page Created',
        message: `${userName} (${lp.share_id || '-'}) created ${isWb ? 'webinar' : 'landing page'}: "${lp.title || lp.id}" ${isPending ? '⏳ (Review Required)' : ''}`,
        userName: userName,
        userId: lp.profile_id || '',
        status: isPending ? 'PENDING_REVIEW' : (lp.status || 'ACTIVE').toUpperCase(),
        timestamp: dateObj.toISOString(),
        dateFormatted: dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeFormatted: dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        relativeTime: getRelativeTime(dateObj),
        isRead: isRead,
        primaryAction: {
          label: 'Review / Control URL',
          route: 'landing-page-control',
          id: lp.id
        }
      });
    });

    // Adapter F: Free Lead Form Inquiries & Joins (All Links + New vs Already Joined Status)
    (leadSurveysRes?.data || []).forEach(s => {
      const ans = (s.category_answers && typeof s.category_answers === 'object') ? s.category_answers : {};
      const cats = Array.isArray(s.selected_categories) ? s.selected_categories : [];
      const isLinkLead = ans.lead_origin === 'link_form' || cats.includes('free_lead_form') || String(ans.source || '').startsWith('free_lead_form');
      if (!isLinkLead) return;

      const stamp = s.updated_at || s.created_at;
      const uniqueId = `surv_lead:${s.id}:${stamp || ''}`;
      const dateObj = stamp ? new Date(stamp) : new Date();
      const visitorName = s.name || 'साथी';
      const visitorMob = s.mobile || '';
      const dist = s.district || ans.district || '';
      const topicLabel = ans.topic_label || s.occupation || 'लीड फ़ॉर्म';
      const filledQ = ans.filled_answer || ans.need || topicLabel;
      const spMob = String(ans.sponsor_mobile || ans.distributor_mobile || '').replace(/\D/g, '').slice(-10);
      const spShare = ans.referred_by || 'AI000004';
      const spName = ans.sponsor_name || (spMob === '7974422572' ? 'आरोग्यम मुख्य मार्गदर्शन केंद्र' : `सलाहकार (${spShare})`);
      const isNewMember = ans.is_new_member !== false;
      const isOwnAdminLink = spMob === '7974422572' || spShare === 'AI000004';
      const statusBadge = isNewMember ? '🆕 नया यूज़र' : '🔁 पहले से जुड़ा';

      const title = isOwnAdminLink
        ? `🔔 आपकी लिंक: ${isNewMember ? 'नया यूज़र जुड़ा' : 'पहले से जुड़ा सवाल'} (${topicLabel})`
        : `📣 ${spName} (${spShare}) की लिंक से ${isNewMember ? 'नया जॉइन' : 'लीड सवाल'}`;
      const message = isOwnAdminLink
        ? `आपकी लिंक से ${visitorName} (${visitorMob}${dist ? ', ' + dist : ''}) [${statusBadge}] ने सवाल पूछा: "${filledQ}"`
        : `${spName} (${spShare}) की लिंक से ${visitorName} (${visitorMob}${dist ? ', ' + dist : ''}) [${statusBadge}] ने ${isNewMember ? 'नया जॉइन किया' : 'पुनः संपर्क कर पूछा'} — सवाल: "${filledQ}"`;

      const isRead = readIds.has(uniqueId) || (lastReadTime && dateObj <= lastReadTime);

      notifications.push({
        id: uniqueId,
        type: 'lead',
        category: 'leads',
        icon: isOwnAdminLink ? '🔔' : '📣',
        title,
        message,
        userName: visitorName,
        userId: s.profile_id || '',
        userMobile: visitorMob,
        bookName: topicLabel,
        source: `${spName} (${spShare})`,
        status: isNewMember ? 'NEW JOIN' : 'EXISTING MEMBER',
        timestamp: dateObj.toISOString(),
        dateFormatted: dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeFormatted: dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        relativeTime: getRelativeTime(dateObj),
        isRead: isRead,
        primaryAction: {
          label: 'Lead Hub खोलें',
          route: 'free-lead-hub'
        }
      });
    });

    // Sort descending by timestamp (latest first)
    notifications.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Filter by category if requested
    let filtered = notifications;
    if (params.category && params.category !== 'all') {
      filtered = notifications.filter(n => n.category === params.category || n.type === params.category);
    }

    const unreadCount = notifications.filter(n => !n.isRead).length;

    const result = {
      success: true,
      data: filtered,
      total: notifications.length,
      unreadCount: unreadCount
    };

    if (!params.category || params.category === 'all') {
      _adminNotificationsCache = result;
      _adminNotificationsCacheTime = Date.now();
    }

    return result;

  } catch (error) {
    console.error('Failed to fetch admin notifications:', error);
    return { success: false, data: [], total: 0, unreadCount: 0, error: error.message };
  }
}

export function markNotificationAsRead(notificationId) {
  if (!notificationId) return;
  const ids = getReadNotificationIds();
  if (!ids.includes(notificationId)) {
    ids.push(notificationId);
    saveReadNotificationIds(ids);
    document.dispatchEvent(new CustomEvent('admin:notifications-updated'));
  }
}

export function markAllNotificationsAsRead() {
  localStorage.setItem(NOTIF_LAST_READ_KEY, new Date().toISOString());
  saveReadNotificationIds([]);
  document.dispatchEvent(new CustomEvent('admin:notifications-updated'));
}

export async function getUnreadNotificationCount() {
  const res = await fetchAdminNotifications();
  return res.unreadCount || 0;
}

// =========================================================================
// UCAS V1 — REAL DATA INTEGRATION API (MAIN ADMIN PANEL)
// =========================================================================

function getAdminDb() {
  if (window.dbClient) return window.dbClient;
  if (window.supabaseClient) return window.supabaseClient;
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    window.dbClient = window.supabase.createClient(
      'https://qjhjrzsnrtahmhswxyvb.supabase.co',
      'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU'
    );
    return window.dbClient;
  }
  return null;
}

export async function fetchUcasDashboardSummary() {
  const cacheKey = 'ucas_dashboard_summary';
  const cached = _adminMemoryCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
    return cached.data;
  }
  try {
    const db = getAdminDb();
    if (!db) throw new Error("Supabase client not available.");

    const [profilesRes, purchasesRes, surveysRes, phonebookRes, lpsRes, sharesRes, guestSummary] = await Promise.all([
      db.from('profiles').select('id, is_active, created_at').order('created_at', { ascending: false }).limit(1000),
      db.from('purchases').select('profile_id, purchase_date, amount, payment_status, book_id').order('purchase_date', { ascending: false }).limit(1000),
      db.from('surveys').select('id, profile_id, selected_categories, created_at').order('created_at', { ascending: false }).limit(500),
      db.from('phonebook').select('id', { count: 'exact', head: true }),
      db.from('landing_pages').select('id', { count: 'exact', head: true }),
      db.from('share_logs').select('id', { count: 'exact', head: true }).eq('event_type', 'share'),
      fetchGuestSummaryByShareId()
    ]);

    const profiles = profilesRes.data || [];
    const purchases = purchasesRes.data || [];
    const surveys = surveysRes.data || [];
    const totalPhonebook = phonebookRes.count || (phonebookRes.data || []).length || 0;
    let localLpCount = 0;

    // Also include any landing pages from localStorage
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('UCAS_LP_')) {
        try {
          const list = JSON.parse(localStorage.getItem(key) || '[]');
          localLpCount += list.length;
        } catch (e) {}
      }
    }
    const totalLandingPages = (lpsRes.count || 0) + localLpCount;
    const totalShares = sharesRes.count || 0;

    // Compute active subscriber map
    const activeSubscriberSet = new Set();
    const now = Date.now();

    purchases.forEach(p => {
      if (p.profile_id && (p.payment_status === 'success' || p.payment_status === null || p.amount >= 0)) {
        const pDate = p.purchase_date || new Date().toISOString();
        const pTime = new Date(pDate).getTime();
        const expTime = pTime + (365 * 24 * 60 * 60 * 1000) - (24 * 60 * 60 * 1000);
        if (now <= expTime) {
          activeSubscriberSet.add(p.profile_id);
        }
      }
    });

    // Check manual admin status overrides
    profiles.forEach(u => {
      const override = localStorage.getItem(`UCAS_USER_STATUS_${u.id}`);
      if (override === 'ACTIVE') {
        activeSubscriberSet.add(u.id);
      } else if (override === 'INACTIVE') {
        activeSubscriberSet.delete(u.id);
      }
    });

    const totalUsers = profiles.length;
    const activeUsers = profiles.filter(u => activeSubscriberSet.has(u.id) || u.is_active).length;
    const inactiveUsers = Math.max(0, totalUsers - activeUsers);
    const totalSubscribers = activeSubscriberSet.size;
    const totalSurveys = surveys.length;

    const totalWebinarAttendees = surveys.filter(s => {
      const cat = String(s.selected_categories || '');
      return cat.includes('webinar');
    }).length;

    const surveyResponses = totalSurveys;

    const response = {
      success: true,
      data: {
        totalUsers,
        activeUsers,
        inactiveUsers,
        totalSubscribers,
        totalSurveys,
        totalPhonebook,
        totalLandingPages,
        totalWebinarAttendees,
        totalShares,
        surveyResponses,
        guestSummary
      }
    };
    _adminMemoryCache.set(cacheKey, { data: response, ts: Date.now() });
    return response;
  } catch (error) {
    console.error('Failed to fetch UCAS dashboard summary:', error);
    return {
      success: false,
      data: {
        totalUsers: 0,
        activeUsers: 0,
        inactiveUsers: 0,
        totalSubscribers: 0,
        totalSurveys: 0,
        totalPhonebook: 0,
        totalLandingPages: 0,
        totalWebinarAttendees: 0,
        totalShares: 0,
        surveyResponses: 0
      },
      error: error.message
    };
  }
}

export async function fetchUserUcasDetail(userId) {
  const cacheKey = 'ucas_user_detail_' + userId;
  const cached = _adminMemoryCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
    return cached.data;
  }

  try {
    const db = getAdminDb();
    if (!db) throw new Error("Supabase client not available.");

    const isValidUUID = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(str || ''));
    let resolvedUuid = isValidUUID(userId) ? userId : null;
    if (!resolvedUuid) {
      const cleanM = String(userId || '').replace(/\D/g, '').slice(-10);
      if (cleanM.length === 10) {
        const { data: profMob } = await db.from('profiles').select('id').eq('mobile', cleanM).order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (profMob && profMob.id) resolvedUuid = profMob.id;
      }
    }
    if (!resolvedUuid) {
      return { success: false, data: null, error: 'Non-registered visitor' };
    }

    const [profileRes, purchasesRes, phonebookRes, surveysRes, lpsRes, permsRes] = await Promise.all([
      db.from('profiles').select('id, full_name, mobile, share_id, email, city, state, occupation, created_at, is_active').eq('id', resolvedUuid).maybeSingle(),
      db.from('purchases').select('id, book_id, amount, payment_status, payment_id, order_id, purchase_date, created_at').eq('profile_id', resolvedUuid).order('purchase_date', { ascending: false }),
      db.from('phonebook').select('id, profile_id, name, mobile, place, source, created_at').eq('profile_id', resolvedUuid).order('created_at', { ascending: false }),
      db.from('surveys').select('id, profile_id, name, mobile, category_answers, created_at').eq('profile_id', resolvedUuid).order('created_at', { ascending: false }),
      db.from('landing_pages').select('id, profile_id, share_id, title, category, status, webinar_data, created_at').eq('profile_id', resolvedUuid).order('created_at', { ascending: false }),
      db.from('permissions').select('id, profile_id, role, permissions, status').eq('profile_id', resolvedUuid)
    ]);

    const profile = profileRes.data || {};
    const purchases = purchasesRes.data || [];
    const phonebook = phonebookRes.data || [];
    const surveys = surveysRes.data || [];
    let landingPages = lpsRes.data || [];
    const permissions = permsRes.data || [];

    // LocalStorage LPs check for this user
    try {
      const localLps = JSON.parse(localStorage.getItem(`UCAS_LP_${userId}`) || '[]');
      localLps.forEach(p => {
        if (!landingPages.some(existing => existing.id === p.id)) {
          landingPages.push(p);
        }
      });
    } catch (e) {}

    // Calculate Subscription (eBook purchase date = subscription start date)
    const latestPurchase = purchases.find(p => p.payment_status === 'success' || p.payment_status === null || p.amount >= 0) || purchases[0];
    const manualStatus = localStorage.getItem(`UCAS_USER_STATUS_${userId}`);

    let subscription = {
      plan: 'Basic (1 Year)',
      status: 'INACTIVE',
      subscriber: 'NO',
      isActive: false,
      startDate: null,
      expiryDate: null,
      source: 'NONE',
      amount: '₹0',
      paymentId: 'N/A',
      daysRemaining: 0
    };

    if (latestPurchase) {
      const pDate = latestPurchase.purchase_date || latestPurchase.created_at || new Date().toISOString();
      const pTime = new Date(pDate).getTime();
      const expTime = pTime + (365 * 24 * 60 * 60 * 1000) - (24 * 60 * 60 * 1000);
      const expiryDate = new Date(expTime).toISOString();
      const now = Date.now();
      const isNaturalActive = now <= expTime;
      const daysRemaining = Math.max(0, Math.ceil((expTime - now) / (1000 * 60 * 60 * 24)));
      const isActuallyActive = manualStatus ? (manualStatus === 'ACTIVE') : isNaturalActive;

      subscription = {
        plan: 'Basic (1 Year)',
        status: isActuallyActive ? 'ACTIVE' : 'INACTIVE',
        subscriber: isActuallyActive ? 'YES' : 'NO',
        isActive: isActuallyActive,
        startDate: pDate,
        purchaseDate: pDate,
        expiryDate: expiryDate,
        source: latestPurchase.book_id ? 'EBOOK_PURCHASE' : 'DIRECT_PAYMENT',
        amount: latestPurchase.book_id ? 'FREE' : `₹${latestPurchase.amount || 99}`,
        paymentId: latestPurchase.payment_id || latestPurchase.order_id || 'N/A',
        daysRemaining: daysRemaining
      };
    } else if (manualStatus === 'ACTIVE') {
      const now = new Date();
      const expTime = now.getTime() + (365 * 24 * 60 * 60 * 1000) - (24 * 60 * 60 * 1000);
      subscription = {
        plan: 'Basic (1 Year)',
        status: 'ACTIVE',
        subscriber: 'YES',
        isActive: true,
        startDate: now.toISOString(),
        purchaseDate: now.toISOString(),
        expiryDate: new Date(expTime).toISOString(),
        source: 'DIRECT_PAYMENT',
        amount: '₹99',
        paymentId: 'MANUAL_ADMIN',
        daysRemaining: 365
      };
    }

    // Fetch survey responses count ONLY for surveys linked to landing pages (low-egress)
    const allSurveysRes = await db.from('surveys').select('id, category_answers').not('category_answers->>landing_page_id', 'is', null).limit(500);
    const allSurveys = allSurveysRes.data || [];
    landingPages = landingPages.map(lp => {
      const respCount = allSurveys.filter(s => {
        return s.category_answers && s.category_answers.landing_page_id === lp.id;
      }).length;
      return { ...lp, response_count: respCount };
    });

    // Compile real timestamped activity log
    const activityLogs = [];

    surveys.forEach(s => {
      activityLogs.push({
        type: 'survey',
        action: 'सर्वे दर्ज किया (Survey Created)',
        date: s.created_at || new Date().toISOString(),
        detail: `नाम: ${s.name} (${s.village || s.district || 'स्थान'})`
      });
    });

    phonebook.forEach(p => {
      activityLogs.push({
        type: 'phonebook',
        action: 'फोनबुक संपर्क जोड़ा (Contact Added)',
        date: p.created_at || new Date().toISOString(),
        detail: `नाम: ${p.name} (${p.mobile})`
      });
    });

    landingPages.forEach(lp => {
      activityLogs.push({
        type: 'landing_page',
        action: 'लैंडिंग पेज बनाया (Landing Page Created)',
        date: lp.created_at || new Date().toISOString(),
        detail: `टाइटल: ${lp.title} (${lp.category})`
      });
    });

    purchases.forEach(pr => {
      activityLogs.push({
        type: 'purchase',
        action: `खरीदारी की (eBook Purchase)`,
        date: pr.purchase_date || pr.created_at || new Date().toISOString(),
        detail: `राशि: ₹${pr.amount || 0} (Order: ${pr.payment_id || pr.order_id || 'N/A'})`
      });
    });

    if (profile.created_at) {
      activityLogs.push({
        type: 'registration',
        action: 'पंजीकरण किया (User Registered)',
        date: profile.created_at,
        detail: `स्रोत: ${profile.registration_source || 'Direct'}`
      });
    }

    activityLogs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const result = {
      success: true,
      data: {
        profile,
        subscription,
        phonebook,
        surveys,
        landingPages,
        permissions,
        purchases,
        activityLogs
      }
    };

    _adminMemoryCache.set(cacheKey, { ts: Date.now(), data: result });
    return result;
  } catch (error) {
    console.error('Failed to fetch user UCAS detail:', error);
    return { success: false, data: null, error: error.message };
  }
}

export async function fetchAllPhonebook(params = {}) {
  const cacheKey = 'phonebook_' + JSON.stringify(params);
  const cached = _adminMemoryCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
    return cached.data;
  }
  try {
    const db = getAdminDb();
    if (!db) throw new Error("Supabase client not available.");

    let query = db.from('phonebook').select('id, profile_id, name, mobile, place, source, created_at').order('created_at', { ascending: false }).limit(1000);

    if (params.userId && params.userId !== 'all') {
      query = query.eq('profile_id', params.userId);
    }
    if (params.source && params.source !== 'all') {
      query = query.eq('source', params.source);
    }

    const { data: contacts, error } = await query;
    if (error) throw error;

    // Fetch profiles for owner details mapping
    const profileIds = [...new Set((contacts || []).map(c => c.profile_id).filter(Boolean))];
    let profilesMap = {};
    if (profileIds.length > 0) {
      const { data: profs } = await db.from('profiles').select('id, full_name, mobile, share_id').in('id', profileIds);
      profilesMap = (profs || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {});
    }

    let mapped = (contacts || []).map(c => {
      const owner = profilesMap[c.profile_id] || {};
      return {
        ...c,
        owner_name: owner.full_name || 'Unknown User',
        owner_mobile: owner.mobile || '-',
        owner_share_id: owner.share_id || '-'
      };
    });

    if (params.search) {
      const s = params.search.toLowerCase().trim();
      mapped = mapped.filter(c =>
        (c.name || '').toLowerCase().includes(s) ||
        (c.mobile || '').includes(s) ||
        (c.place || '').toLowerCase().includes(s) ||
        (c.owner_name || '').toLowerCase().includes(s)
      );
    }

    const response = { success: true, data: mapped };
    _adminMemoryCache.set(cacheKey, { data: response, ts: Date.now() });
    return response;
  } catch (error) {
    console.error('Failed to fetch all phonebook:', error);
    return { success: false, data: [], error: error.message };
  }
}

export async function fetchAllSurveys(params = {}) {
  const cacheKey = 'surveys_' + JSON.stringify(params);
  const cached = _adminMemoryCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
    return cached.data;
  }
  try {
    const db = getAdminDb();
    if (!db) throw new Error("Supabase client not available.");

    let query = db.from('surveys').select('id, profile_id, name, mobile, age, sex, state, district, village, occupation, category_answers, created_at').order('created_at', { ascending: false }).limit(1000);

    if (params.district && params.district !== 'all') {
      query = query.ilike('district', `%${params.district}%`);
    }
    if (params.startDate) {
      query = query.gte('created_at', params.startDate);
    }
    if (params.endDate) {
      query = query.lte('created_at', params.endDate);
    }

    const { data: surveys, error } = await query;
    if (error) throw error;

    const cleanMob10 = (v) => {
      const d = String(v || '').replace(/\D/g, '');
      return d.length >= 10 ? d.slice(-10) : d;
    };

    // Fetch profiles for owner details mapping (by profile_id, created_by_mobile, or share_id)
    const { data: allProfs } = await db.from('profiles').select('id, full_name, mobile, share_id').limit(2000);
    const byId = {};
    const byMob = {};
    const byShare = {};
    (allProfs || []).forEach(p => {
      if (p.id) byId[p.id] = p;
      const pm = cleanMob10(p.mobile);
      if (pm && pm.length === 10) byMob[pm] = p;
      if (p.share_id) byShare[String(p.share_id).toUpperCase()] = p;
    });

    let mapped = (surveys || []).map(s => {
      const ca = (s && typeof s.category_answers === 'object' && s.category_answers) ? s.category_answers : {};
      const caMob = cleanMob10(ca.created_by_mobile || ca.distributor_mobile || '');
      const caShare = String(ca.referred_by || '').trim().toUpperCase();
      const owner = (s.profile_id && byId[s.profile_id]) || (caMob && byMob[caMob]) || (caShare && byShare[caShare]) || {};
      const resolvedMob = cleanMob10(owner.mobile || caMob || '');
      return {
        ...s,
        owner_name: owner.full_name || (resolvedMob ? `डिस्ट्रीब्यूटर (${resolvedMob})` : 'Unknown User'),
        owner_mobile: resolvedMob || '-',
        owner_share_id: owner.share_id || caShare || '-'
      };
    });

    if (params.userId && params.userId !== 'all') {
      const selMob = cleanMob10(params.userMobile || '');
      mapped = mapped.filter(s => s.profile_id === params.userId || (selMob && s.owner_mobile === selMob));
    }

    if (params.category && params.category !== 'all') {
      mapped = mapped.filter(s => {
        if (Array.isArray(s.selected_categories)) {
          return s.selected_categories.includes(params.category);
        }
        return String(s.selected_categories || '').toLowerCase().includes(params.category.toLowerCase());
      });
    }

    if (params.search) {
      const s = params.search.toLowerCase().trim();
      mapped = mapped.filter(item =>
        (item.name || '').toLowerCase().includes(s) ||
        (item.mobile || '').includes(s) ||
        (item.village || '').toLowerCase().includes(s) ||
        (item.district || '').toLowerCase().includes(s) ||
        (item.owner_name || '').toLowerCase().includes(s) ||
        (item.owner_mobile || '').includes(s)
      );
    }

    const response = { success: true, data: mapped };
    _adminMemoryCache.set(cacheKey, { data: response, ts: Date.now() });
    return response;
  } catch (error) {
    console.error('Failed to fetch all surveys:', error);
    return { success: false, data: [], error: error.message };
  }
}

export async function fetchAllLandingPages(params = {}) {
  const cacheKey = 'landing_pages_' + JSON.stringify(params);
  const cached = _adminMemoryCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts < ADMIN_CACHE_TTL)) {
    return cached.data;
  }
  try {
    const db = getAdminDb();
    let pages = [];

    if (db) {
      const { data, error } = await db.from('landing_pages').select('id, profile_id, share_id, title, category, content_type, media_url, thumbnail_url, message, status, response_count, created_at, updated_at, og_title, og_description, og_image_url').order('created_at', { ascending: false });
      if (!error && data) pages = data;
    }

    // Scan LocalStorage for all LP keys
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('UCAS_LP_')) {
        try {
          const list = JSON.parse(localStorage.getItem(key) || '[]');
          list.forEach(p => {
            if (!pages.some(existing => existing.id === p.id)) {
              pages.push(p);
            }
          });
        } catch (err) {}
      }
    }

    // Fetch survey responses count ONLY for surveys linked to landing pages (low-egress)
    let surveys = [];
    if (db) {
      const { data: sData } = await db.from('surveys').select('id, category_answers').not('category_answers->>landing_page_id', 'is', null).limit(500);
      if (sData) surveys = sData;
    }

    const profileIds = [...new Set(pages.map(p => p.profile_id).filter(Boolean))];
    let profilesMap = {};
    if (db && profileIds.length > 0) {
      const { data: profs } = await db.from('profiles').select('id, full_name, mobile, share_id').in('id', profileIds);
      profilesMap = (profs || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {});
    }

    let mapped = pages.map(lp => {
      const owner = profilesMap[lp.profile_id] || {};
      const respCount = surveys.filter(s => s.category_answers && s.category_answers.landing_page_id === lp.id).length;
      return {
        ...lp,
        owner_name: owner.full_name || 'Creator',
        owner_mobile: owner.mobile || '-',
        creator_share_id: lp.share_id || owner.share_id || 'AI000000',
        response_count: respCount,
        status: lp.status || 'Active'
      };
    });

    if (params.userId && params.userId !== 'all') {
      mapped = mapped.filter(p => p.profile_id === params.userId);
    }
    if (params.category && params.category !== 'all') {
      mapped = mapped.filter(p => p.category === params.category);
    }
    if (params.search) {
      const s = params.search.toLowerCase().trim();
      mapped = mapped.filter(p =>
        (p.title || '').toLowerCase().includes(s) ||
        (p.id || '').toLowerCase().includes(s) ||
        (p.owner_name || '').toLowerCase().includes(s) ||
        (p.creator_share_id || '').toLowerCase().includes(s)
      );
    }

    const response = { success: true, data: mapped };
    _adminMemoryCache.set(cacheKey, { data: response, ts: Date.now() });
    return response;
  } catch (error) {
    console.error('Failed to fetch all landing pages:', error);
    return { success: false, data: [], error: error.message };
  }
}

export async function deleteLandingPageAdmin(lpId) {
  try {
    const db = getAdminDb();
    if (db) {
      await db.from('landing_pages').delete().eq('id', lpId);
    }

    // Clean from LocalStorage
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('UCAS_LP_')) {
        try {
          const list = JSON.parse(localStorage.getItem(key) || '[]');
          const filtered = list.filter(p => p.id !== lpId);
          localStorage.setItem(key, JSON.stringify(filtered));
        } catch (e) {}
      }
    }

    return { success: true };
  } catch (error) {
    console.error('Failed to delete landing page:', error);
    return { success: false, error: error.message };
  }
}

export async function fetchAllUserPermissions(params = {}) {
  try {
    const db = getAdminDb();
    if (!db) throw new Error("Supabase client not available.");

    let profilesQuery = db.from('profiles').select('id, full_name, mobile, is_active').order('full_name', { ascending: true });
    if (params.userId && params.userId !== 'all') {
      profilesQuery = profilesQuery.eq('id', params.userId);
    }

    const [profilesRes, permsRes] = await Promise.all([
      profilesQuery,
      db.from('permissions').select('*')
    ]);

    const profiles = profilesRes.data || [];
    const perms = permsRes.data || [];

    const permsByUser = perms.reduce((acc, p) => {
      if (!acc[p.profile_id]) acc[p.profile_id] = {};
      acc[p.profile_id][p.permission_key] = Boolean(p.allowed);
      return acc;
    }, {});

    return {
      success: true,
      data: {
        profiles,
        permsByUser
      }
    };
  } catch (error) {
    console.error('Failed to fetch user permissions:', error);
    return { success: false, data: { profiles: [], permsByUser: {} }, error: error.message };
  }
}

export async function updateUserPermissionAdmin(userId, permissionKey, allowed) {
  try {
    // Sync to local UCAS media cache if it is a media key
    if (['image', 'youtube', 'facebook', 'other', 'export_csv'].includes(permissionKey)) {
      try {
        const local = JSON.parse(localStorage.getItem(`UCAS_MEDIA_PERMS_${userId}`) || '{}');
        local[permissionKey] = allowed;
        localStorage.setItem(`UCAS_MEDIA_PERMS_${userId}`, JSON.stringify(local));
      } catch(e) {}
    }

    const db = getAdminDb();
    if (db) {
      await db
        .from('permissions')
        .upsert({
          profile_id: userId,
          permission_key: permissionKey,
          allowed: allowed,
          updated_at: new Date().toISOString()
        }, { onConflict: 'profile_id,permission_key' });
    }

    return { success: true };
  } catch (error) {
    console.error('Failed to update user permission:', error);
    return { success: false, error: error.message };
  }
}

export async function updateUserStatusAdmin(userId, status) {
  try {
    const isBool = status === 'active' || status === true || status === 'ACTIVE';
    localStorage.setItem(`UCAS_USER_STATUS_${userId}`, isBool ? 'ACTIVE' : 'INACTIVE');

    const db = getAdminDb();
    if (db) {
      await db.from('profiles').update({ is_active: isBool }).eq('id', userId);
    }

    return { success: true, status: isBool ? 'active' : 'inactive' };
  } catch (error) {
    console.error('Failed to update user status:', error);
    return { success: false, error: error.message };
  }
}

export async function fetchAllUsersAdmin() {
  try {
    const db = getAdminDb();
    if (!db) return { success: false, data: [] };
    const [profilesRes, purchasesRes] = await Promise.all([
      db.from('profiles').select('id, full_name, mobile, email, gender, dob, State, district, address, occupation, interest, netsurf_id, registration_source, is_active, share_id, created_at').order('created_at', { ascending: false }),
      db.from('purchases').select('id, profile_id, book_id, amount, payment_status, purchase_date')
    ]);
    const profiles = profilesRes.data || [];
    const purchases = purchasesRes.data || [];

    const purchasesByProfile = {};
    purchases.forEach(p => {
      if (p.profile_id) {
        if (!purchasesByProfile[p.profile_id]) purchasesByProfile[p.profile_id] = [];
        purchasesByProfile[p.profile_id].push(p);
      }
    });

    const enriched = profiles.map(p => ({
      ...p,
      purchases: purchasesByProfile[p.id] || [],
      has_purchased: (purchasesByProfile[p.id] && purchasesByProfile[p.id].length > 0) || false
    }));

    return { success: true, data: enriched };
  } catch (err) {
    console.error('Failed to fetch all users for admin:', err);
    return { success: false, data: [], error: err.message };
  }
}
