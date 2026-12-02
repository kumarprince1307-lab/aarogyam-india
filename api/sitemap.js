const fs = require('fs');
const path = require('path');

const HOST_ORIGIN = 'https://aarogyamindia.online';

function readJsonSafely(relPath) {
  const candidates = [
    path.join(process.cwd(), relPath),
    path.join(__dirname, '..', relPath)
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').trim();
        return JSON.parse(raw);
      }
    } catch (e) {}
  }
  return null;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

module.exports = async function handler(req, res) {
  const urlSet = new Map();
  const addUrl = (loc, priority) => {
    const clean = String(loc || '').trim();
    if (!clean) return;
    if (!urlSet.has(clean)) {
      urlSet.set(clean, priority || '0.7');
    }
  };

  // 1. Preserve core & static URLs (read from sitemap.xml if bundled, plus guaranteed core list)
  [
    `${HOST_ORIGIN}/`,
    `${HOST_ORIGIN}/about.html`,
    `${HOST_ORIGIN}/contact.html`,
    `${HOST_ORIGIN}/crop-doctor.html`,
    `${HOST_ORIGIN}/mandi.html`,
    `${HOST_ORIGIN}/weather.html`,
    `${HOST_ORIGIN}/pashu-palan.html`,
    `${HOST_ORIGIN}/categories/health.html`,
    `${HOST_ORIGIN}/categories/netsurf.html`,
    `${HOST_ORIGIN}/categories/netsurf-products.html`,
    `${HOST_ORIGIN}/categories/netsurf-pathfinder.html`,
    `${HOST_ORIGIN}/ebooks/ebook.html`,
    `${HOST_ORIGIN}/privacy-policy.html`,
    `${HOST_ORIGIN}/terms.html`,
    `${HOST_ORIGIN}/disclaimer.html`,
    `${HOST_ORIGIN}/shipping-policy.html`,
    `${HOST_ORIGIN}/return-refund.html`
  ].forEach((u, idx) => addUrl(u, idx === 0 ? '1.0' : '0.8'));

  // 2. Dynamic Landing Pages from site-pages-config.json
  const pagesJson = readJsonSafely('data/site-pages-config.json');
  const sitePages = Array.isArray(pagesJson?.sitePages) ? pagesJson.sitePages : [];
  sitePages.forEach(pg => {
    if (pg && pg.url && pg.url.startsWith('/')) {
      addUrl(`${HOST_ORIGIN}${pg.url}`, '0.8');
    }
  });

  // 3. Dynamic eBooks from universal-book-landing-pages.json
  const booksJson = readJsonSafely('data/universal-book-landing-pages.json');
  const bookPages = Array.isArray(booksJson?.bookLandingPages) ? booksJson.bookLandingPages : [];
  bookPages.forEach(bk => {
    if (bk && bk.id) {
      addUrl(`${HOST_ORIGIN}/ebooks/book-landing.html?id=${encodeURIComponent(bk.id)}`, '0.8');
    }
  });

  // 4. Dynamic Individual Product URLs from netsurf-products-master.json
  const productsJson = readJsonSafely('data/netsurf-products-master.json');
  const products = Array.isArray(productsJson?.products) ? productsJson.products : [];
  products.forEach(prod => {
    if (prod && prod.id) {
      addUrl(`${HOST_ORIGIN}/categories/netsurf-products.html?prod=${encodeURIComponent(prod.id)}`, '0.9');
    }
  });

  const rows = [];
  urlSet.forEach((priority, loc) => {
    rows.push(`  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <priority>${escapeXml(priority)}</priority>\n  </url>`);
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(xml);
};
