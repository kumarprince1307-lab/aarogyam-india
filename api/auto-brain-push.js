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

async function dispatchFcmToSubscribers(toastObj) {
  const webpushModule = await import('web-push');
  const webpush = webpushModule.default || webpushModule;
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  const baseUrl = 'https://aarogyamindia.online';
  const payload = JSON.stringify({
    title: toastObj.title || 'आरोग्यम इंडिया 🌾',
    body: toastObj.message || 'फसल सुरक्षा, मौसम व नई सलाह देखें!',
    icon: toAbsUrl(toastObj.image) || (baseUrl + '/images/icons/pwa-icon-192x192.png'),
    badge: baseUrl + '/images/icons/badge-silhouette-96x96.png',
    image: toAbsUrl(toastObj.image),
    url: toastObj.url || toastObj.action_url || '/',
    id: toastObj.id || ('ai_brain_' + Date.now())
  });

  const sbRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=id,mobile,push_subscription&notifications_enabled=eq.true&push_subscription=not.is.null`, {
    headers: sbHeaders()
  });

  if (!sbRes.ok) {
    throw new Error('Failed to fetch subscribers from Supabase');
  }

  const profiles = await sbRes.json();
  if (!Array.isArray(profiles) || profiles.length === 0) {
    return { sent: 0, failed: 0, total_subscribers: 0 };
  }

  let sent = 0;
  let failed = 0;

  await Promise.all(profiles.map(async (p) => {
    let sub = p.push_subscription;
    if (typeof sub === 'string') {
      try { sub = JSON.parse(sub); } catch (_) { sub = null; }
    }
    if (!sub || !sub.endpoint) return;

    try {
      await webpush.sendNotification(sub, payload, {
        TTL: 86400,
        urgency: 'high'
      });
      sent++;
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

  return { sent, failed, total_subscribers: profiles.length };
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
    const pickedDomain = String(body.domain || DOMAIN_ORDER[idx]).toLowerCase();
    const defTpl = DEFAULT_TEMPLATES[pickedDomain] || DEFAULT_TEMPLATES.agri;
    const rawUserTpl = (cfg.templates && cfg.templates[pickedDomain]) ? String(cfg.templates[pickedDomain]) : '';
    const cleanedMsg = rawUserTpl
      ? rawUserTpl.replace(/\{name\}/gi, 'किसान').trim()
      : defTpl.message;

    const customToast = body.toast || (Array.isArray(body.toasts) && body.toasts[0]) || null;
    const targetToast = {
      id: (customToast && customToast.id) || `ai_grp_${pickedDomain}_${Date.now()}`,
      title: body.title || (customToast && customToast.title) || defTpl.title,
      message: body.message || (customToast && customToast.message) || cleanedMsg,
      image: body.image || (customToast && customToast.image) || '/images/icons/pwa-icon-192x192.png',
      url: body.url || (customToast && (customToast.action_url || customToast.url)) || extractUrlsFromText(rawUserTpl) || defTpl.url
    };

    const result = await dispatchFcmToSubscribers(targetToast);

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
        auto: Number(prevStats.auto || 0) + (result.sent > 0 ? result.sent : 1)
      },
      sent_log: [
        {
          user: `Group: ${pickedDomain.toUpperCase()} (${result.sent}/${result.total_subscribers} devices)`,
          domain: pickedDomain,
          mode: isCron ? 'Auto-Cron' : 'Start Now (FCM)',
          title: targetToast.title,
          message: targetToast.message,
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
      domain: pickedDomain,
      toast: targetToast,
      ...result,
      config: nextCfg
    });
  } catch (error) {
    console.error('AI Brain Auto Push error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Internal server error' });
  }
};
