// api/auto-brain-push.js
// Dedicated AI Brain Auto-Pilot & Scheduled Wake-Up FCM Dispatcher
// Uses the same tested Google FCM web-push mechanism without modifying api/send-wake-up-push.js

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || 'BDosaDIayZKVLvPuuSk5he5fb_Q9aNBOruOkB_Elw_Wk1VMnpwZk3ZyipaCUbWs_i54HBjwe_uxn9-A5lMJZKG8';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || 'po6Yxh4mRWiNQ0PaAmNu5iFTQ0h3lSmwwOF4IWKFrw0';
const VAPID_SUBJECT = 'mailto:admin@aarogyamindia.online';

const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';

const DEFAULT_TEMPLATES = {
  agri: { title: '🌾 फसल सुरक्षा व कृषि गाइड', message: 'आपकी खेती व फसल सुरक्षा रुचि के अनुसार विशेष ई-बुक व वीडियो तैयार है!', url: '/tube.html' },
  dairy: { title: '🐄 पशुपालन व दुग्ध वृद्धि सलाह', message: 'पशुपालन व दुग्ध वृद्धि के लिए हमारी खास डेयरी गाइड व वीडियो देखें!', url: '/pashu-palan.html' },
  health: { title: '🩺 स्वास्थ्य व आयुर्वेद सुझाव', message: 'आपके स्वास्थ्य व आयुर्वेद विषय पर सखी AI और डॉक्टर गाइड यहाँ देखें!', url: '/categories/health.html' },
  netsurf: { title: '🌿 नेटसर्फ बायोफिट गाइड', message: 'नेटसर्फ बायोफिट व हेल्थ प्रोडक्ट्स की पूरी जानकारी यहाँ देखें!', url: '/categories/netsurf.html' },
  business: { title: '💼 बिज़नेस व My Team ग्रोथ', message: 'आपकी My Team व बिज़नेस ग्रोथ के लिए नया प्लान व वीडियो तैयार है!', url: '/pages/smart-etailer.html' }
};

const DOMAIN_ORDER = ['agri', 'dairy', 'health', 'netsurf', 'business'];

function sbHeaders(extra = {}) {
  return {
    'apikey': SUPABASE_SERVICE_KEY,
    'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
    ...extra
  };
}

function getIstDateStr() {
  const nowIst = new Date(Date.now() + 330 * 60 * 1000);
  return nowIst.toISOString().slice(0, 10);
}

async function readBrainAutopilotConfig() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/site_configs?key=eq.ai_brain_autopilot_config&select=value&limit=1`, {
      headers: sbHeaders()
    });
    if (!res.ok) return {};
    const rows = await res.json();
    return (Array.isArray(rows) && rows[0] && rows[0].value) ? rows[0].value : {};
  } catch (_) {
    return {};
  }
}

async function writeBrainAutopilotConfig(nextVal) {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/site_configs?on_conflict=key`, {
      method: 'POST',
      headers: sbHeaders({
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify({
        key: 'ai_brain_autopilot_config',
        value: nextVal,
        updated_at: new Date().toISOString()
      })
    });
  } catch (_) {}
}

function toAbsUrl(u) {
  const baseUrl = 'https://aarogyamindia.online';
  if (!u || typeof u !== 'string') return undefined;
  return u.startsWith('http') ? u : (baseUrl + (u.startsWith('/') ? '' : '/') + u);
}

function extractUrlsFromText(msg) {
  if (!msg) return null;
  const m = String(msg).match(/https?:\/\/[^\s]+/i);
  return m ? m[0] : null;
}

function resolveSubscriberDomain(brainRow, fallbackDomain, noRepeatDays, isCron) {
  if (!brainRow) return fallbackDomain;

  const scores = [
    { dom: 'dairy', val: Number(brainRow.score_dairy || 0) },
    { dom: 'health', val: Number(brainRow.score_health || 0) },
    { dom: 'netsurf', val: Number(brainRow.score_netsurf || 0) },
    { dom: 'business', val: Number(brainRow.score_business || 0) },
    { dom: 'agri', val: Number(brainRow.score_agri || 0) }
  ].sort((a, b) => b.val - a.val);

  let ranked = scores.filter(s => s.val > 0).map(s => s.dom);
  if (brainRow.primary_domain && DOMAIN_ORDER.includes(brainRow.primary_domain) && !ranked.includes(brainRow.primary_domain)) {
    ranked.unshift(brainRow.primary_domain);
  }
  if (ranked.length === 0) return fallbackDomain;

  // Enforce no-repeat domain rotation on scheduled cron if same domain was recently sent
  const lastDom = String(brainRow.last_outreach_sent || '').toLowerCase();
  const lastAt = brainRow.last_outreach_at ? new Date(brainRow.last_outreach_at).getTime() : 0;
  const repeatWindowMs = Math.max(1, Number(noRepeatDays || 7)) * 86400000;
  if (isCron && lastDom && lastAt && (Date.now() - lastAt < repeatWindowMs)) {
    const nextDom = ranked.find(d => d !== lastDom);
    if (nextDom) return nextDom;
  }

  return ranked[0];
}

function buildPayloadForDomain(domainKey, userName, cfg, customOverride, seq) {
  const baseUrl = 'https://aarogyamindia.online';
  const defTpl = DEFAULT_TEMPLATES[domainKey] || DEFAULT_TEMPLATES.agri;
  const rawUserTpl = (cfg.templates && cfg.templates[domainKey]) ? String(cfg.templates[domainKey]) : '';
  const firstName = String(userName || '').trim().split(/\s+/)[0];
  const displayName = (firstName && !/अज्ञात|guest|user/i.test(firstName)) ? firstName : 'किसान';
  const cleanedMsg = rawUserTpl
    ? rawUserTpl.replace(/\{name\}/gi, displayName).trim()
    : defTpl.message;

  const title = (customOverride && customOverride.title) || defTpl.title;
  const message = (customOverride && customOverride.message) || cleanedMsg;
  const url = (customOverride && (customOverride.action_url || customOverride.url)) || extractUrlsFromText(rawUserTpl) || defTpl.url;
  const img = (customOverride && customOverride.image) || '/images/icons/pwa-icon-192x192.png';
  const uid = `ai_brain_${domainKey}_${Date.now()}_${seq}`;

  return JSON.stringify({
    title: title || 'आरोग्यम इंडिया 🌾',
    body: message || 'फसल सुरक्षा, मौसम व नई सलाह देखें!',
    icon: toAbsUrl(img) || (baseUrl + '/images/icons/pwa-icon-192x192.png'),
    badge: baseUrl + '/images/icons/badge-silhouette-96x96.png',
    image: toAbsUrl(img),
    url: url || '/',
    id: uid,
    tag: 'aarogyam_brain_' + uid
  });
}

async function dispatchPersonalizedFcmToSubscribers({ cfg, forcedDomain, customToast, fallbackDomain, isCron }) {
  const webpushModule = await import('web-push');
  const webpush = webpushModule.default || webpushModule;
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  const [sbRes, brainRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/profiles?select=id,full_name,mobile,push_subscription&notifications_enabled=eq.true&push_subscription=not.is.null&limit=2000`, {
      headers: sbHeaders()
    }),
    fetch(`${SUPABASE_URL}/rest/v1/user_ai_brain?select=user_key,mobile,profile_id,user_name,primary_domain,score_agri,score_dairy,score_health,score_netsurf,score_business,last_outreach_sent,last_outreach_at&limit=2000`, {
      headers: sbHeaders()
    }).catch(() => null)
  ]);

  if (!sbRes.ok) {
    throw new Error('Failed to fetch subscribers from Supabase');
  }

  const profiles = await sbRes.json();
  if (!Array.isArray(profiles) || profiles.length === 0) {
    return { sent: 0, failed: 0, total_subscribers: 0, domain_breakdown: {} };
  }

  const brainByMobile = new Map();
  const brainByProfileId = new Map();
  if (brainRes && brainRes.ok) {
    const bRows = await brainRes.json().catch(() => []);
    if (Array.isArray(bRows)) {
      bRows.forEach(b => {
        const m = String(b.mobile || b.user_key || '').replace(/\D/g, '').slice(-10);
        if (m.length === 10) brainByMobile.set(m, b);
        if (b.profile_id) brainByProfileId.set(String(b.profile_id), b);
      });
    }
  }

  const seenEndpoints = new Set();
  const targets = [];
  for (const p of profiles) {
    let sub = p.push_subscription;
    if (typeof sub === 'string') {
      try { sub = JSON.parse(sub); } catch (_) { sub = null; }
    }
    if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) continue;
    if (seenEndpoints.has(sub.endpoint)) continue;
    seenEndpoints.add(sub.endpoint);

    const mob = String(p.mobile || '').replace(/\D/g, '').slice(-10);
    const brainRow = (mob.length === 10 ? brainByMobile.get(mob) : null) || (p.id ? brainByProfileId.get(String(p.id)) : null) || null;
    targets.push({ profile: p, sub, brainRow });
  }

  let sent = 0;
  let failed = 0;
  const domainBreakdown = {};

  await Promise.all(targets.map(async ({ profile: p, sub, brainRow }, idxSeq) => {
    const userDom = forcedDomain || resolveSubscriberDomain(brainRow, fallbackDomain, cfg.no_repeat_days, isCron);
    const payload = buildPayloadForDomain(userDom, p.full_name || brainRow?.user_name, cfg, customToast, idxSeq);

    try {
      await webpush.sendNotification(sub, payload, {
        TTL: 86400,
        urgency: 'high'
      });
      sent++;
      domainBreakdown[userDom] = (domainBreakdown[userDom] || 0) + 1;
    } catch (err) {
      failed++;
      if (err.statusCode === 410 || err.statusCode === 404) {
        try {
          await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${p.id}`, {
            method: 'PATCH',
            headers: sbHeaders({
              'Content-Type': 'application/json',
              'Prefer': 'return=minimal'
            }),
            body: JSON.stringify({ push_subscription: null, notifications_enabled: false })
          });
        } catch (_) {}
      }
    }
  }));

  return { sent, failed, total_subscribers: targets.length, domain_breakdown: domainBreakdown };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }
    if (!body || typeof body !== 'object') body = {};

    const cfg = await readBrainAutopilotConfig();
    const todayIst = getIstDateStr();
    const isCron = req.method === 'GET' || req.query?.cron === '1' || body.mode === 'cron';

    if (isCron) {
      if (cfg.auto_notif === false || cfg.autopilot_active === false) {
        return res.status(200).json({ success: true, skipped: true, reason: 'autopilot_paused' });
      }
      const intervalHrs = Math.max(1, Number(cfg.interval_hrs || 4));
      const lastTs = cfg.last_push_sent_at ? new Date(cfg.last_push_sent_at).getTime() : 0;
      if (lastTs && (Date.now() - lastTs < (intervalHrs * 3600000 - 300000))) {
        return res.status(200).json({ success: true, skipped: true, reason: 'interval_not_elapsed' });
      }
      const maxPerDay = Math.max(1, Number(cfg.max_per_day || 4));
      const todayCount = cfg.today_date === todayIst ? Number(cfg.today_push_count || 0) : 0;
      if (todayCount >= maxPerDay) {
        return res.status(200).json({ success: true, skipped: true, reason: 'daily_cap_reached' });
      }
    }

    const idx = Number(cfg.group_cursor || 0) % DOMAIN_ORDER.length;
    const forcedDomain = body.domain ? String(body.domain).toLowerCase() : null;
    const fallbackDomain = forcedDomain || DOMAIN_ORDER[idx];
    const defTpl = DEFAULT_TEMPLATES[fallbackDomain] || DEFAULT_TEMPLATES.agri;
    const customToast = body.toast || (Array.isArray(body.toasts) && body.toasts[0]) || null;
    const hasCustomOverride = Boolean(body.title || body.message || body.url || customToast);
    const customOverrideObj = hasCustomOverride ? {
      title: body.title || customToast?.title,
      message: body.message || customToast?.message,
      image: body.image || customToast?.image,
      url: body.url || customToast?.action_url || customToast?.url
    } : null;

    const result = await dispatchPersonalizedFcmToSubscribers({
      cfg,
      forcedDomain,
      customToast: customOverrideObj,
      fallbackDomain,
      isCron
    });

    const breakdownStr = Object.entries(result.domain_breakdown || {})
      .map(([d, c]) => `${d.toUpperCase()}:${c}`)
      .join(' ') || fallbackDomain.toUpperCase();

    const prevStats = cfg.push_stats || { manual: 0, auto: 0 };
    const prevLog = Array.isArray(cfg.sent_log) ? cfg.sent_log : [];
    const prevCount = cfg.today_date === todayIst ? Number(cfg.today_push_count || 0) : 0;

    const nextCfg = {
      ...cfg,
      auto_notif: cfg.auto_notif !== false,
      autopilot_active: cfg.autopilot_active !== false,
      group_cursor: (idx + 1) % DOMAIN_ORDER.length,
      last_push_sent_at: new Date().toISOString(),
      today_date: todayIst,
      today_push_count: prevCount + (result.sent > 0 ? 1 : 0),
      push_stats: {
        manual: Number(prevStats.manual || 0),
        auto: Number(prevStats.auto || 0) + (result.sent > 0 ? result.sent : 0)
      },
      sent_log: [
        {
          user: `Personalized (${result.sent}/${result.total_subscribers}) • ${breakdownStr}`,
          domain: forcedDomain || 'personalized',
          mode: isCron ? 'Auto-Cron (AI Personalized)' : 'Start Now (AI Personalized)',
          title: forcedDomain ? defTpl.title : '🎯 हर यूज़र को उसके विषय का संदेश',
          message: `वितरण: ${breakdownStr}`,
          sent: result.sent,
          failed: result.failed,
          time: new Date().toLocaleTimeString('hi-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }),
          sent_at: new Date().toISOString()
        },
        ...prevLog
      ].slice(0, 50)
    };

    await writeBrainAutopilotConfig(nextCfg);

    return res.status(200).json({
      success: true,
      domain: forcedDomain || 'personalized',
      ...result,
      config: nextCfg
    });
  } catch (error) {
    console.error('AI Brain Auto Push error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Internal server error' });
  }
};
