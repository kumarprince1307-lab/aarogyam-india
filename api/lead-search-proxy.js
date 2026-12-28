// api/lead-search-proxy.js
// Vercel Serverless Function: Secure server-side proxy for Geoapify & data.gov.in
// Keys stay locked inside Vercel Environment Variables (GEOAPIFY_API_KEY, DATA_GOV_API_KEY)

const GEOAPIFY_CAT_MAP = {
  agri: 'commercial.garden,commercial.marketplace,commercial.food_and_drink.farm,commercial.food_and_drink.organic',
  dairy: 'commercial.food_and_drink.cheese_and_dairy,commercial.food_and_drink.farm,pet.veterinary,commercial.food_and_drink',
  fishery: 'commercial.food_and_drink.seafood,pet.shop,pet.veterinary',
  medical: 'healthcare.pharmacy,healthcare.clinic_or_praxis,healthcare.hospital,healthcare.dentist',
  health_gym: 'sport.fitness,sport.sports_centre,commercial.food_and_drink.health_food',
  beauty: 'service.beauty,service.beauty.hairdresser,service.beauty.spa,commercial.health_and_beauty.cosmetics',
  network: 'office.company,office.insurance,office.financial,office'
};

const DATA_GOV_RESOURCES = [
  { id: '28287ce1-424a-4c43-85f4-de8a38924a69', title: 'FPO / Farmer Producing Company Directory', cat: 'agri' },
  { id: '449394a3-7ff3-4717-b2d0-fe756655116b', title: 'Farmer Producer Organisation (FPO)', cat: 'agri' },
  { id: 'db657a4b-6a12-4feb-bf80-975dfa468fb4', title: 'Fish Farmer Producer Organisations (FFPO)', cat: 'fishery' },
  { id: '813a4c81-4a08-4406-a868-b2a3aa5bee2d', title: 'Dairy Cooperatives Directory', cat: 'dairy' },
  { id: '9ef84268-d588-465a-a308-a864a43d0070', title: 'Agmarknet District Markets / Mandi', cat: 'agri' }
];

function cleanMob10(v) {
  const parts = String(v || '').split(/[;,|/]+/);
  for (const p of parts) {
    const d = p.replace(/\D/g, '');
    const m = d.length >= 10 ? d.slice(-10) : d;
    if (m.length === 10 && !/^(\d)\1{9}$/.test(m)) return m;
  }
  return '';
}

function classifyIndianPhone(raw) {
  const parts = String(raw || '').split(/[;,|/]+/);
  let fallback = null;
  for (const p of parts) {
    const trimmed = p.trim();
    const d = trimmed.replace(/\D/g, '');
    const m = d.length >= 10 ? d.slice(-10) : d;
    if (m.length !== 10 || /^(\d)\1{9}$/.test(m)) continue;
    const isMobileStart = /^[6-9]\d{9}$/.test(m);
    const hasStdSep = /^(?:\+91[\s-]?)?0?(?:11|22|33|44|79|80|20|40|141|172|522|612|657|674|712|731|741|744|751|755|761|771|788|7662)[\s-]+\d{6,8}$/.test(trimmed);
    const startsWithZeroStd = /^0(?:11|22|33|44|731|755|761|751|744|712|522|141|172)\d{7,8}$/.test(d);
    const isLandline = !isMobileStart || hasStdSep || startsWithZeroStd;
    if (!isLandline) return { phone: m, isLandline: false };
    if (!fallback) fallback = { phone: m, isLandline: true };
  }
  return fallback || { phone: '', isLandline: false };
}

async function fetchJsonSafe(url, timeoutMs) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = ac ? setTimeout(() => ac.abort(), timeoutMs || 10000) : null;
  try {
    const r = await fetch(url, { signal: ac ? ac.signal : undefined });
    if (tm) clearTimeout(tm);
    const txt = await r.text();
    let json = null;
    try { json = JSON.parse(txt); } catch (_) { }
    return { ok: r.ok, status: r.status, json, text: txt };
  } catch (e) {
    if (tm) clearTimeout(tm);
    return { ok: false, status: 500, json: null, error: e.message };
  }
}

async function handleGeoapify(q) {
  const key = process.env.GEOAPIFY_API_KEY;
  if (!key) {
    return { status: 503, body: { ok: false, missingEnv: 'GEOAPIFY_API_KEY', error: 'Vercel में GEOAPIFY_API_KEY सेट नहीं है।' } };
  }
  const lat = Number(q.lat);
  const lon = Number(q.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { status: 400, body: { ok: false, error: 'Valid lat & lon required' } };
  }
  const radiusM = Math.min(Math.max(Number(q.radiusM) || 10000, 3000), 45000);
  const catKey = String(q.cat || 'agri');
  const cats = GEOAPIFY_CAT_MAP[catKey] || GEOAPIFY_CAT_MAP.agri;

  const listUrl = `https://api.geoapify.com/v2/places?categories=${encodeURIComponent(cats)}&filter=circle:${lon},${lat},${radiusM}&limit=100&apiKey=${encodeURIComponent(key)}`;
  const listRes = await fetchJsonSafe(listUrl, 12000);
  if (!listRes.ok || !listRes.json) {
    return { status: listRes.status || 502, body: { ok: false, error: 'Geoapify API त्रुटि (HTTP ' + listRes.status + ')' } };
  }

  const features = Array.isArray(listRes.json.features) ? listRes.json.features : [];
  const rows = [];
  const needDetails = [];
  const seenPhone = new Set();

  for (const f of features) {
    const p = (f && f.properties) || {};
    const name = p.name || p.address_line1 || '';
    if (!name) continue;
    const raw = (p.datasource && p.datasource.raw) || {};
    const rawPhone = (p.contact && (p.contact.phone || p.contact.mobile)) || raw.phone || raw['contact:phone'] || raw['contact:mobile'] || raw.mobile || raw['contact:whatsapp'] || raw.whatsapp || '';
    const phInfo = classifyIndianPhone(rawPhone);
    const ph10 = phInfo.phone;
    const place = [p.address_line2, p.city || p.state_district, p.state].filter(Boolean).join(', ') || p.formatted || '';
    if (ph10) {
      if (!seenPhone.has(ph10)) {
        seenPhone.add(ph10);
        rows.push({
          id: 'geo_' + (p.place_id || ph10),
          name,
          place,
          phone: ph10,
          isLandline: phInfo.isLandline,
          category: catKey,
          source: 'geoapify'
        });
      }
    } else if (p.place_id && needDetails.length < 15) {
      needDetails.push({ place_id: p.place_id, name, place });
    }
  }

  // Only enrich up to 15 candidates via Place Details if initial payload had < 5 phone leads (saves 3,000 daily credits!)
  if (rows.length < 5 && needDetails.length > 0) {
    const detChecks = await Promise.allSettled(
      needDetails.map(cand => fetchJsonSafe(`https://api.geoapify.com/v2/place-details?id=${encodeURIComponent(cand.place_id)}&apiKey=${encodeURIComponent(key)}`, 7000))
    );
    detChecks.forEach((resObj, idx) => {
      if (resObj.status !== 'fulfilled' || !resObj.value.ok || !resObj.value.json) return;
      const feat = (resObj.value.json.features && resObj.value.json.features[0]) || {};
      const dp = feat.properties || {};
      const draw = (dp.datasource && dp.datasource.raw) || {};
      const rawPh = (dp.contact && (dp.contact.phone || dp.contact.mobile)) || draw.phone || draw['contact:phone'] || draw['contact:mobile'] || draw['contact:whatsapp'] || '';
      const phInfo = classifyIndianPhone(rawPh);
      const ph10 = phInfo.phone;
      if (ph10 && !seenPhone.has(ph10)) {
        seenPhone.add(ph10);
        rows.push({
          id: 'geod_' + needDetails[idx].place_id,
          name: dp.name || needDetails[idx].name,
          place: dp.formatted || needDetails[idx].place,
          phone: ph10,
          isLandline: phInfo.isLandline,
          category: catKey,
          source: 'geoapify'
        });
      }
    });
  }

  rows.sort((a, b) => Number(Boolean(a.isLandline)) - Number(Boolean(b.isLandline)));

  return {
    status: 200,
    body: { ok: true, source: 'geoapify', totalScanned: features.length, rows }
  };
}

async function handleDataGov(q) {
  const key = process.env.DATA_GOV_API_KEY;
  if (!key) {
    return { status: 503, body: { ok: false, missingEnv: 'DATA_GOV_API_KEY', error: 'Vercel में DATA_GOV_API_KEY सेट नहीं है।' } };
  }
  const stateRaw = String(q.state || '').replace(/.*\(([^)]+)\)/, '$1').replace(/\(.*\)/g, '').trim();
  const distRaw = String(q.district || '').replace(/\(.*\)/g, '').trim();
  const cat = String(q.cat || 'agri');
  const customResId = String(q.resource_id || process.env.DATA_GOV_FPO_RESOURCE_ID || '').trim();

  const candidateRes = customResId
    ? [{ id: customResId, title: 'Configured OGD Dataset', cat }]
    : DATA_GOV_RESOURCES.filter(r => r.cat === cat || r.cat === 'agri').slice(0, 3);

  const collected = [];
  const seen = new Set();

  for (const resCfg of candidateRes) {
    let url = `https://api.data.gov.in/resource/${encodeURIComponent(resCfg.id)}?api-key=${encodeURIComponent(key)}&format=json&limit=40`;
    if (stateRaw) url += `&filters[state]=${encodeURIComponent(stateRaw)}`;
    if (distRaw && resCfg.id === '9ef84268-d588-465a-a308-a864a43d0070') {
      url += `&filters[district]=${encodeURIComponent(distRaw)}`;
    }
    let res = await fetchJsonSafe(url, 10000);
    // Retry without filters if dataset schema uses different filter column casing
    if ((!res.ok || !res.json || !Array.isArray(res.json.records) || res.json.records.length === 0) && stateRaw) {
      res = await fetchJsonSafe(`https://api.data.gov.in/resource/${encodeURIComponent(resCfg.id)}?api-key=${encodeURIComponent(key)}&format=json&limit=40`, 10000);
    }
    if (!res.ok || !res.json || !Array.isArray(res.json.records)) continue;

    for (const rec of res.json.records) {
      const recState = String(rec.state || rec.state_name || rec.states_uts || '').toLowerCase();
      const recDist = String(rec.district || rec.district_name || '').toLowerCase();
      if (stateRaw && recState && !recState.includes(stateRaw.toLowerCase()) && !stateRaw.toLowerCase().includes(recState)) continue;
      if (distRaw && recDist && !recDist.includes(distRaw.toLowerCase()) && !distRaw.toLowerCase().includes(recDist)) continue;

      const rawPh = rec.mobile || rec.phone || rec.contact_no || rec.contact_number || rec.telephone || '';
      const ph10 = cleanMob10(rawPh);
      const name = String(
        rec.fpo_name || rec.name || rec.organization_name || rec.society_name || rec.market || rec.district_name || rec.district || rec.state_name || rec.state || ''
      ).trim();
      if (!name) continue;
      const keyUniq = ph10 || (name.toLowerCase() + '_' + recDist);
      if (seen.has(keyUniq)) continue;
      seen.add(keyUniq);

      collected.push({
        id: 'ogd_' + collected.length,
        name,
        place: [rec.market || rec.block, rec.district || rec.district_name || distRaw, rec.state || rec.state_name || stateRaw].filter(Boolean).join(', '),
        phone: ph10,
        category: resCfg.title,
        commodity: rec.commodity || rec.crop || '',
        source: 'data_gov'
      });
    }
    if (collected.length >= 25) break;
  }

  return {
    status: 200,
    body: {
      ok: true,
      source: 'data_gov',
      total: collected.length,
      withPhoneCount: collected.filter(r => r.phone.length === 10).length,
      rows: collected
    }
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = req.query || {};
  const action = String(q.action || '').toLowerCase();

  try {
    if (action === 'geoapify') {
      const out = await handleGeoapify(q);
      return res.status(out.status).json(out.body);
    }
    if (action === 'datagov') {
      const out = await handleDataGov(q);
      return res.status(out.status).json(out.body);
    }
    return res.status(400).json({ ok: false, error: 'Unsupported action. Use action=geoapify or action=datagov' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err && err.message ? err.message : 'Internal proxy error' });
  }
};
