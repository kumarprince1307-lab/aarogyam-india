// api/auto-sync-book.js
// Vercel Serverless Function: Zero-Egress Auto Git Sync for Books, Images, and PDFs.
// Directly commits targeted updates to GitHub without Supabase or exposing secrets.
// Supports single file upload, chunked large file uploads (<25MB), catalog saving, and deletion.

const https = require('https');
const fs = require('fs');
const path = require('path');

const GITHUB_OWNER_REPO = process.env.GITHUB_REPO || 'kumarprince1307-lab/aarogyam-india';
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB limit for GitHub Contents API

const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 25,
  keepAliveMsecs: 60000
});

function sendJson(res, statusCode, data) {
  const jsonStr = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(jsonStr, 'utf8'),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(jsonStr);
}

function parseBody(req) {
  return new Promise((resolve) => {
    if (req.body) {
      if (typeof req.body === 'object') return resolve(req.body);
      try { return resolve(JSON.parse(req.body)); } catch (e) { return resolve({}); }
    }
    const chunks = [];
    req.on('data', chunk => { chunks.push(chunk); });
    req.on('end', () => {
      try {
        const bodyBuffer = Buffer.concat(chunks);
        const bodyStr = bodyBuffer.toString('utf8');
        resolve(bodyStr ? JSON.parse(bodyStr) : {});
      } catch (e) {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function githubRequest(endpoint, method, token, body = null) {
  return new Promise((resolve, reject) => {
    try {
      const cleanEndpoint = endpoint ? String(endpoint).replace(/^\/+/, '') : '';
      const fullUrl = cleanEndpoint.startsWith('http')
        ? cleanEndpoint
        : `https://api.github.com/repos/${GITHUB_OWNER_REPO}${cleanEndpoint ? '/' + cleanEndpoint : ''}`;

      const url = new URL(fullUrl);

      const cleanToken = String(token || '').trim();
      const authHeader = cleanToken.startsWith('github_pat_') || cleanToken.startsWith('ghp_')
        ? 'Bearer ' + cleanToken
        : 'token ' + cleanToken;

      const headers = {
        'User-Agent': 'Aarogyam-Auto-Sync/1.0',
        'Authorization': authHeader,
        'Accept': 'application/vnd.github.v3+json'
      };

      let postData = null;
      if (body) {
        postData = Buffer.from(JSON.stringify(body), 'utf8');
        headers['Content-Type'] = 'application/json; charset=utf-8';
        headers['Content-Length'] = postData.length;
      }

      const options = {
        agent: httpsAgent,
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: method,
        headers: headers,
        timeout: 30000
      };

      const req = https.request(options, (res) => {
        const resChunks = [];
        res.on('data', (chunk) => { resChunks.push(chunk); });
        res.on('end', () => {
          let parsed = null;
          try {
            const rawStr = Buffer.concat(resChunks).toString('utf8');
            parsed = rawStr ? JSON.parse(rawStr) : {};
          } catch (e) {
            parsed = {};
          }

          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, data: parsed });
          } else {
            const errMsg = parsed?.message || `GitHub HTTP ${res.statusCode}`;
            reject(new Error(errMsg));
          }
        });
      });

      req.on('error', (err) => reject(err));
      req.on('timeout', () => { req.destroy(); reject(new Error('GitHub API request timed out')); });

      if (postData) {
        req.write(postData);
      }
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

async function getFileSha(filePath, token) {
  try {
    const res = await githubRequest(`contents/${encodeURIComponent(filePath).replace(/%2F/g, '/')}?ref=${GITHUB_BRANCH}`, 'GET', token);
    return res.data?.sha || null;
  } catch (e) {
    return null;
  }
}

async function getFileContent(filePath, token) {
  try {
    const res = await githubRequest(`contents/${encodeURIComponent(filePath).replace(/%2F/g, '/')}?ref=${GITHUB_BRANCH}`, 'GET', token);
    if (res.data?.content) {
      const cleanBase64 = String(res.data.content).replace(/\s+/g, '');
      const decoded = Buffer.from(cleanBase64, 'base64').toString('utf8');
      return { content: decoded, sha: res.data.sha };
    }
  } catch (e) { }
  return null;
}

async function createBlob(base64Content, token) {
  const cleanBase64 = String(base64Content || '').replace(/^data:[^;]+;base64,/, '');
  const res = await githubRequest('git/blobs', 'POST', token, {
    content: cleanBase64,
    encoding: 'base64'
  });
  return res.data?.sha;
}

async function commitFile(filePath, base64Content, commitMessage, token) {
  const cleanPath = encodeURIComponent(filePath).replace(/%2F/g, '/');
  for (let attempt = 0; attempt < 2; attempt++) {
    const existingSha = await getFileSha(filePath, token);
    const body = {
      message: commitMessage,
      content: base64Content,
      branch: GITHUB_BRANCH
    };
    if (existingSha) {
      body.sha = existingSha;
    }
    try {
      const res = await githubRequest(`contents/${cleanPath}`, 'PUT', token, body);
      return res.data;
    } catch (err) {
      const msg = String(err?.message || '');
      if (attempt === 0 && (msg.includes('409') || msg.toLowerCase().includes('does not match') || msg.toLowerCase().includes('sha'))) {
        continue;
      }
      throw err;
    }
  }
}

function updateHtmlWithPageConfig(html, page) {
  if (!html || !page) return html;
  const ogImgUrl = page.og_image ? (page.og_image.startsWith('/') ? 'https://aarogyamindia.online' + page.og_image : page.og_image) : '';
  const ogTitle = page.og_title || page.name || '';
  const ogDesc = page.og_description || '';

  if (ogTitle) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${ogTitle} | Aarogyam India</title>`);
    html = html.replace(/<meta\s+property=["']og:title["']\s+content=["'][\s\S]*?["']>/i, `<meta property="og:title" content="${ogTitle}">`);
    html = html.replace(/<meta\s+name=["']twitter:title["']\s+content=["'][\s\S]*?["']>/i, `<meta name="twitter:title" content="${ogTitle}">`);
  }
  if (ogDesc) {
    html = html.replace(/<meta\s+name=["']description["']\s+content=["'][\s\S]*?["']>/i, `<meta name="description" content="${ogDesc}">`);
    html = html.replace(/<meta\s+property=["']og:description["']\s+content=["'][\s\S]*?["']>/i, `<meta property="og:description" content="${ogDesc}">`);
    html = html.replace(/<meta\s+name=["']twitter:description["']\s+content=["'][\s\S]*?["']>/i, `<meta name="twitter:description" content="${ogDesc}">`);
  }
  if (ogImgUrl) {
    html = html.replace(/<meta\s+property=["']og:image["']\s+content=["'][\s\S]*?["']>/i, `<meta property="og:image" content="${ogImgUrl}">`);
    if (html.includes('og:image:secure_url')) {
      html = html.replace(/<meta\s+property=["']og:image:secure_url["']\s+content=["'][\s\S]*?["']>/i, `<meta property="og:image:secure_url" content="${ogImgUrl}">`);
    } else {
      html = html.replace(/(<meta\s+property=["']og:image["']\s+content=["'][^"']*["']>)/i, `$1\n  <meta property="og:image:secure_url" content="${ogImgUrl}">\n  <meta property="og:image:type" content="image/webp">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">`);
    }
    html = html.replace(/<meta\s+name=["']twitter:image["']\s+content=["'][\s\S]*?["']>/i, `<meta name="twitter:image" content="${ogImgUrl}">`);
  }
  const heroImg = page.hero_slides?.[0]?.image ? (page.hero_slides[0].image.startsWith('/') ? 'https://aarogyamindia.online' + page.hero_slides[0].image : page.hero_slides[0].image) : '';
  if (heroImg) {
    html = html.replace(/(<div class="home-hero-full-banner-wrap"[^>]*>[\s\S]*?<img\s+src=")[^"]*(")/i, `$1${heroImg}$2`);
  }
  return html;
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  try {
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
      return sendJson(res, 500, {
        success: false,
        connected: false,
        error: 'GITHUB_TOKEN environment variable is not configured in Vercel. Please add GITHUB_TOKEN in Vercel Project Settings.'
      });
    }

    // 1. HEALTH CHECK / TEST CONNECTION (GET request)
    if (req.method === 'GET') {
      try {
        const testRes = await githubRequest('', 'GET', token);
        return sendJson(res, 200, {
          success: true,
          connected: true,
          repository: GITHUB_OWNER_REPO,
          branch: GITHUB_BRANCH,
          repoFullName: testRes.data?.full_name || GITHUB_OWNER_REPO,
          defaultBranch: testRes.data?.default_branch || 'main',
          private: testRes.data?.private ?? false,
          permissions: testRes.data?.permissions || { push: true }
        });
      } catch (testErr) {
        return sendJson(res, 500, {
          success: false,
          connected: false,
          error: `GitHub API connection failed: ${testErr.message || 'Unknown error'}`
        });
      }
    }

    // 2. CORS PREFLIGHT OPTIONS
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400'
      });
      return res.end();
    }

    if (req.method !== 'POST') {
      return sendJson(res, 405, { success: false, error: 'Method not allowed. Use GET, POST or OPTIONS.' });
    }

    const payload = await parseBody(req);
    const action = payload.action || 'save';

    // -------------------------------------------------------------
    // ACTION: SAVE PAGE CONFIG & ITS NEW IMAGES IN ONE GIT COMMIT
    // -------------------------------------------------------------
    if (action === 'save_site_pages_bundle') {
      if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > 4 * 1024 * 1024) {
        return sendJson(res, 413, { success: false, error: 'Page and image bundle exceeds the 4 MB publish limit. Save fewer images at a time.' });
      }
      if (!Array.isArray(payload.sitePages) || payload.sitePages.length === 0) {
        return sendJson(res, 400, { success: false, error: 'sitePages must be a non-empty array.' });
      }

      const assets = Array.isArray(payload.assets) ? payload.assets : [];
      const files = new Map();
      let totalBytes = 0;

      for (const asset of assets) {
        const filePath = String(asset?.path || '').replace(/^\/+/, '');
        const rawBase64 = String(asset?.base64 || '').replace(/^data:[^;]+;base64,/, '');
        const normalizedPath = path.posix.normalize(filePath);
        if (
          !filePath ||
          filePath.includes('\\') ||
          normalizedPath !== filePath ||
          !filePath.startsWith('images/') ||
          !filePath.toLowerCase().endsWith('.webp') ||
          !rawBase64
        ) {
          return sendJson(res, 400, { success: false, error: `Invalid page image path or data: ${filePath || '(empty)'}` });
        }

        const imageBytes = Buffer.from(rawBase64, 'base64');
        const isWebp = imageBytes.length >= 12 &&
          imageBytes.toString('ascii', 0, 4) === 'RIFF' &&
          imageBytes.toString('ascii', 8, 12) === 'WEBP';
        if (!isWebp || imageBytes.length > MAX_FILE_SIZE_BYTES) {
          return sendJson(res, 400, { success: false, error: `Invalid or oversized image: ${filePath}` });
        }
        totalBytes += imageBytes.length;
        files.set(filePath, rawBase64);
      }

      if (totalBytes > 20 * 1024 * 1024) {
        return sendJson(res, 400, { success: false, error: 'The page image bundle exceeds the 20 MB publish limit.' });
      }

      const configBase64 = Buffer.from(JSON.stringify({ sitePages: payload.sitePages }, null, 2), 'utf8').toString('base64');
      files.set('data/site-pages-config.json', configBase64);

      // Automated snapshot backup: preserve existing config before overwriting
      try {
        const prevConfig = await getFileContent('data/site-pages-config.json', token);
        if (prevConfig && prevConfig.content) {
          files.set('data/site-pages-config.backup.json', Buffer.from(prevConfig.content, 'utf8').toString('base64'));
        }
      } catch (backupErr) {
        console.warn('Backup creation skipped:', backupErr.message);
      }

      // Dynamically auto-sync static HTML for saved pages so WhatsApp/Social scrapers get fresh OG tags immediately
      try {
        const now = Date.now();
        const recentThresholdMs = 25 * 60 * 1000;
        const editedPages = payload.sitePages.filter(p => p && p.url && p.admin_edited && (now - p.admin_edited) < recentThresholdMs);
        for (const page of editedPages) {
          let cleanUrl = String(page.url || '').replace(/^\/+/, '').split('?')[0].split('#')[0];
          if (cleanUrl && cleanUrl.endsWith('.html')) {
            const fileData = await getFileContent(cleanUrl, token);
            if (fileData && fileData.content) {
              const updatedHtml = updateHtmlWithPageConfig(fileData.content, page);
              const updatedHtmlBase64 = Buffer.from(updatedHtml, 'utf8').toString('base64');
              files.set(cleanUrl, updatedHtmlBase64);
            }
          }
        }
      } catch (syncErr) {
        console.warn('[AutoSync] Error auto-syncing page HTML:', syncErr);
      }

      const treeItems = await Promise.all(Array.from(files, async ([filePath, base64Content]) => ({
        path: filePath,
        mode: '100644',
        type: 'blob',
        sha: await createBlob(base64Content, token)
      })));

      let newCommitSha = '';
      for (let attempt = 1; attempt <= 3; attempt++) {
        const refRes = await githubRequest(`git/ref/heads/${GITHUB_BRANCH}`, 'GET', token);
        const latestCommitSha = refRes.data?.object?.sha;
        if (!latestCommitSha) throw new Error(`Could not fetch HEAD for branch ${GITHUB_BRANCH}`);

        const treeRes = await githubRequest('git/trees', 'POST', token, {
          base_tree: latestCommitSha,
          tree: treeItems
        });
        const newTreeSha = treeRes.data?.sha;
        if (!newTreeSha) throw new Error('GitHub did not return a tree SHA for the page bundle.');

        const commitRes = await githubRequest('git/commits', 'POST', token, {
          message: `Publish site pages and ${assets.length} page images [Atomic Page Editor Sync]`,
          tree: newTreeSha,
          parents: [latestCommitSha]
        });
        newCommitSha = commitRes.data?.sha;
        if (!newCommitSha) throw new Error('GitHub did not return a commit SHA for the page bundle.');

        try {
          await githubRequest(`git/refs/heads/${GITHUB_BRANCH}`, 'PATCH', token, {
            sha: newCommitSha,
            force: true
          });
          break;
        } catch (err) {
          if (attempt === 3) throw err;
        }
      }

      return sendJson(res, 200, {
        success: true,
        message: 'Page configuration and uploaded images were published in one Git commit.',
        commitSha: newCommitSha,
        totalImages: assets.length,
        updatedFiles: Array.from(files.keys())
      });
    }

    // -------------------------------------------------------------
    // ACTION: CREATE BLOB (Parallel Conflict-Free Fast Blob Upload)
    // -------------------------------------------------------------
    if (action === 'create_blob' || action === 'upload_blob') {
      const rawBase64 = String(payload.base64 || '').replace(/^data:[^;]+;base64,/, '').trim();
      if (!rawBase64) {
        return sendJson(res, 400, { success: false, error: 'base64 is required for create_blob.' });
      }
      const blobSha = await createBlob(rawBase64, token);
      return sendJson(res, 200, { success: true, sha: blobSha });
    }

    // -------------------------------------------------------------
    // ACTION: COMMIT STUDIO TREE (1-Click Atomic Commit for 150+ Pages)
    // -------------------------------------------------------------
    if (action === 'commit_studio_tree') {
      const bookId = String(payload.bookId || '').trim().toUpperCase();
      const totalPages = parseInt(payload.totalPages, 10) || 0;
      const audioScripts = payload.audioScripts || { bookId: bookId, pages: {} };
      const treeItems = Array.isArray(payload.tree) ? payload.tree : [];

      if (!bookId) {
        return sendJson(res, 400, { success: false, error: 'Book ID is required for commit_studio_tree.' });
      }

      // 1. Get latest commit on target branch
      const refRes = await githubRequest(`git/ref/heads/${GITHUB_BRANCH}`, 'GET', token);
      const latestCommitSha = refRes.data?.object?.sha;
      if (!latestCommitSha) throw new Error(`Could not fetch HEAD for branch ${GITHUB_BRANCH}`);

      // 2. Add audio script blob
      const scriptJsonStr = JSON.stringify(audioScripts, null, 2);
      const scriptBlobSha = await createBlob(Buffer.from(scriptJsonStr, 'utf8').toString('base64'), token);
      treeItems.push({
        path: `data/audio-scripts/${bookId}.json`,
        mode: '100644',
        type: 'blob',
        sha: scriptBlobSha
      });

      // 3. Update data/books.json blob
      const booksFile = await getFileContent('data/books.json', token);
      let booksJson = { books: [] };
      if (booksFile && booksFile.content) {
        try { booksJson = JSON.parse(booksFile.content); } catch (e) {}
      }
      if (!Array.isArray(booksJson.books)) booksJson.books = [];

      const existingBook = booksJson.books.find(b => b && b.id && String(b.id).trim().toUpperCase() === bookId);
      if (existingBook) {
        if (totalPages > 0) existingBook.totalPages = totalPages;
        existingBook.hasWebpPages = true;
        existingBook.pageImagesPath = `images/books/${bookId}`;
        existingBook.audioScriptPath = `data/audio-scripts/${bookId}.json`;
      } else {
        booksJson.books.push({
          id: bookId,
          slug: bookId.toLowerCase(),
          heading: `${bookId} eBook`,
          shortTitle: `${bookId}`,
          name: `${bookId} eBook`,
          status: 'active',
          totalPages: totalPages || 1,
          hasWebpPages: true,
          pageImagesPath: `images/books/${bookId}`,
          audioScriptPath: `data/audio-scripts/${bookId}.json`,
          readEnabled: true,
          downloadEnabled: true
        });
      }

      const updatedBooksStr = JSON.stringify(booksJson, null, 2);
      const booksBlobSha = await createBlob(Buffer.from(updatedBooksStr, 'utf8').toString('base64'), token);
      treeItems.push({
        path: 'data/books.json',
        mode: '100644',
        type: 'blob',
        sha: booksBlobSha
      });

      // 4. Create Git Tree
      const treeRes = await githubRequest('git/trees', 'POST', token, {
        base_tree: latestCommitSha,
        tree: treeItems.map(item => ({
          path: String(item.path).replace(/^\/+/, ''),
          mode: item.mode || '100644',
          type: 'blob',
          sha: item.sha
        }))
      });
      const newTreeSha = treeRes.data?.sha;

      // 5. Create Git Commit
      const commitRes = await githubRequest('git/commits', 'POST', token, {
        message: `Publish ${totalPages} WebP pages & audio scripts for ${bookId} [Studio 1-Click Sync]`,
        tree: newTreeSha,
        parents: [latestCommitSha]
      });
      const newCommitSha = commitRes.data?.sha;

      // 6. Update Branch Reference
      await githubRequest(`git/refs/heads/${GITHUB_BRANCH}`, 'PATCH', token, {
        sha: newCommitSha,
        force: true
      });

      return sendJson(res, 200, {
        success: true,
        message: `Successfully pushed ${treeItems.length} files in 1 atomic commit to ${GITHUB_BRANCH}.`,
        commitSha: newCommitSha,
        bookId: bookId,
        totalPages: totalPages
      });
    }

    // -------------------------------------------------------------
    // ACTION: UPLOAD SINGLE ASSET (Cover, Banner, Demo Image, Small PDF)
    // -------------------------------------------------------------
    if (action === 'upload_asset') {
      const filePath = String(payload.path || '').replace(/^\/+/, '');
      const rawBase64 = String(payload.base64 || '').replace(/^data:[^;]+;base64,/, '');

      if (!filePath || !rawBase64) {
        return sendJson(res, 400, { success: false, error: 'filePath and base64 content are required for upload_asset.' });
      }

      const byteSize = Buffer.from(rawBase64, 'base64').length;
      if (byteSize > MAX_FILE_SIZE_BYTES) {
        return sendJson(res, 400, {
          success: false,
          error: `File exceeds GitHub 25MB limit (${(byteSize / (1024 * 1024)).toFixed(1)} MB). Please compress or split.`
        });
      }

      const commitRes = await commitFile(filePath, rawBase64, `Upload ${filePath} [Auto-Sync Asset]`, token);
      return sendJson(res, 200, {
        success: true,
        message: `Asset ${filePath} successfully committed to GitHub.`,
        path: `/${filePath}`,
        commit: commitRes
      });
    }

    // -------------------------------------------------------------
    // ACTION: DELETE SINGLE ASSET (Old image cleanup on replace)
    // -------------------------------------------------------------
    if (action === 'delete_asset') {
      const filePath = String(payload.path || '').replace(/^\/+/, '');
      if (!filePath || !filePath.startsWith('images/')) {
        return sendJson(res, 400, { success: false, error: 'Valid image path required for delete_asset.' });
      }

      // Security: never delete core branding or default assets
      const protectedAssets = ['health-banner.jpeg', 'logo', 'brand', 'default', 'icon'];
      if (protectedAssets.some(p => filePath.toLowerCase().includes(p))) {
        return sendJson(res, 200, { success: true, message: 'Protected default asset skipped from deletion.' });
      }

      try {
        const existingSha = await getFileSha(filePath, token);
        if (!existingSha) {
          return sendJson(res, 200, { success: true, message: 'Asset does not exist or already removed.' });
        }

        const delRes = await githubRequest(`contents/${encodeURIComponent(filePath).replace(/%2F/g, '/')}`, 'DELETE', token, {
          message: `Delete old replaced asset ${filePath} [Auto-Sync Cleanup]`,
          sha: existingSha,
          branch: GITHUB_BRANCH
        });

        return sendJson(res, 200, {
          success: true,
          message: `Asset ${filePath} successfully deleted from GitHub.`,
          deleted: filePath,
          commit: delRes.data
        });
      } catch (delErr) {
        return sendJson(res, 200, { success: false, error: delErr.message });
      }
    }

    // -------------------------------------------------------------
    // ACTION: SAVE AUDIO STUDIO CONFIG & MANIFEST
    // -------------------------------------------------------------
    if (action === 'save_audio_studio') {
      const bookId = String(payload.bookId || '').trim().toUpperCase();
      if (!bookId) {
        return sendJson(res, 400, { success: false, error: 'Book ID is required for save_audio_studio.' });
      }

      const totalPages = parseInt(payload.totalPages, 10) || 0;
      const audioScripts = payload.audioScripts || { bookId: bookId, pages: {} };
      const commitLog = [];

      // 1. Commit data/audio-scripts/${bookId}.json
      const audioScriptPath = `data/audio-scripts/${bookId}.json`;
      const scriptBase64 = Buffer.from(JSON.stringify(audioScripts, null, 2), 'utf8').toString('base64');
      await commitFile(audioScriptPath, scriptBase64, `Update audio scripts for ${bookId} [Studio Auto-Sync]`, token);
      commitLog.push(audioScriptPath);

      // 2. Update data/books.json
      const booksFile = await getFileContent('data/books.json', token);
      let booksJson = { books: [] };
      if (booksFile && booksFile.content) {
        try { booksJson = JSON.parse(booksFile.content); } catch (e) {}
      }
      if (!Array.isArray(booksJson.books)) booksJson.books = [];

      const existingBook = booksJson.books.find(b => b && b.id && String(b.id).trim().toUpperCase() === bookId);
      if (existingBook) {
        if (totalPages > 0) existingBook.totalPages = totalPages;
        existingBook.hasWebpPages = true;
        existingBook.pageImagesPath = `images/books/${bookId}`;
        existingBook.audioScriptPath = audioScriptPath;
      }

      const updatedBooksBase64 = Buffer.from(JSON.stringify(booksJson, null, 2), 'utf8').toString('base64');
      await commitFile('data/books.json', updatedBooksBase64, `Update ${bookId} WebP manifest [Studio Auto-Sync]`, token);
      commitLog.push('data/books.json');

      return sendJson(res, 200, {
        success: true,
        message: `Studio manifest for ${bookId} committed to GitHub repository.`,
        bookId: bookId,
        totalPages: totalPages,
        updatedFiles: commitLog
      });
    }

    // -------------------------------------------------------------
    // ACTION: DELETE BOOK
    // -------------------------------------------------------------
    if (action === 'delete') {
      const deleteBookId = String(payload.bookId || payload.pageData?.id || '').trim().toUpperCase();
      if (!deleteBookId) {
        return sendJson(res, 400, { success: false, error: 'Book ID is required for delete.' });
      }

      // STRICT PROTECTION FOR BK001 & BK002
      if (deleteBookId === 'BK001' || deleteBookId === 'BK002') {
        return sendJson(res, 403, {
          success: false,
          error: `Security Rule Violation: ${deleteBookId} is a protected core landing page and cannot be deleted.`
        });
      }

      const deleteCommitLog = [];

      // 1. Remove from data/universal-book-landing-pages.json
      const landingFile = await getFileContent('data/universal-book-landing-pages.json', token);
      let landingJson = { bookLandingPages: [] };
      if (landingFile && landingFile.content) {
        try { landingJson = JSON.parse(landingFile.content); } catch (e) {}
      }
      if (Array.isArray(landingJson.bookLandingPages)) {
        landingJson.bookLandingPages = landingJson.bookLandingPages.filter(
          p => p && p.id && String(p.id).trim().toUpperCase() !== deleteBookId
        );
      }
      const updatedLandingBase64 = Buffer.from(JSON.stringify(landingJson, null, 2), 'utf8').toString('base64');
      await commitFile('data/universal-book-landing-pages.json', updatedLandingBase64, `Delete landing page ${deleteBookId} [Auto-Sync]`, token);
      deleteCommitLog.push('data/universal-book-landing-pages.json');

      // 2. Remove from data/books.json
      const booksFile = await getFileContent('data/books.json', token);
      let booksJson = { books: [] };
      if (booksFile && booksFile.content) {
        try { booksJson = JSON.parse(booksFile.content); } catch (e) {}
      }
      if (Array.isArray(booksJson.books)) {
        booksJson.books = booksJson.books.filter(
          b => b && b.id && String(b.id).trim().toUpperCase() !== deleteBookId
        );
      }
      const updatedBooksBase64 = Buffer.from(JSON.stringify(booksJson, null, 2), 'utf8').toString('base64');
      await commitFile('data/books.json', updatedBooksBase64, `Delete book ${deleteBookId} from catalog [Auto-Sync]`, token);
      deleteCommitLog.push('data/books.json');

      return sendJson(res, 200, {
        success: true,
        message: `Book ${deleteBookId} deleted from GitHub repository. Vercel auto-deployment triggered.`,
        bookId: deleteBookId,
        updatedFiles: deleteCommitLog
      });
    }

    // -------------------------------------------------------------
    // ACTION: SAVE WEBINAR MASTER CONFIGURATION (AarogyamTube Live Zoom)
    // -------------------------------------------------------------
    if (action === 'save_webinar_master') {
      if (!payload.webinarMaster) {
        return sendJson(res, 400, { success: false, error: 'webinarMaster object is required.' });
      }
      const webinarMasterData = { webinarMaster: payload.webinarMaster };
      const updatedWebinarBase64 = Buffer.from(JSON.stringify(webinarMasterData, null, 2), 'utf8').toString('base64');
      await commitFile('data/webinar-master.json', updatedWebinarBase64, `Update Webinar Master [Auto-Sync]`, token);

      return sendJson(res, 200, {
        success: true,
        message: 'Webinar Master successfully published to GitHub.',
        updatedFiles: ['data/webinar-master.json']
      });
    }

    // -------------------------------------------------------------
    // ACTION: SAVE WEBINAR RECORDINGS & AAROGYAMTUBE VIDEOS / SHORTS
    // -------------------------------------------------------------
        // -------------------------------------------------------------
    // ACTION: SAVE BOOK BUNDLES CONFIG (data/book-bundles.json)
    // -------------------------------------------------------------
    if (action === 'save_book_bundles' || action === 'save_bundles') {
      const bundlesData = payload.bundles || [];
      const updatedBundlesBase64 = Buffer.from(JSON.stringify(bundlesData, null, 2), 'utf8').toString('base64');
      await commitFile('data/book-bundles.json', updatedBundlesBase64, 'Publish book bundles config [Auto-Sync]', token);
      return sendJson(res, 200, {
        success: true,
        message: 'Book bundles published to GitHub repository. Vercel auto-deployment triggered.'
      });
    }

    if (action === 'save_webinar_recordings') {
      const recordings = Array.isArray(payload.recordings) ? payload.recordings : [];
      const recordingsData = {
        recordings: recordings,
        channels: payload.channels || [],
        master_categories: payload.master_categories || [],
        playlists: payload.playlists || []
      };

      const filesToCommit = new Map();
      const updatedRecsBase64 = Buffer.from(JSON.stringify(recordingsData, null, 2), 'utf8').toString('base64');
      filesToCommit.set('data/webinar-recordings.json', updatedRecsBase64);

      // 100% Autonomous Google Video SEO Schema Sync into tube.html (Atomic single-commit with recordings)
      try {
        const tubeFile = await getFileContent('tube.html', token);
        if (tubeFile && tubeFile.content) {
          let html = tubeFile.content;
          const schema = recordings.map((v, idx) => {
            const ytId = v.youtube_id || (v.video_url && v.video_url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=))([\w-]{11})/)?.[1]) || '';
            const title = (v.title || `AarogyamTube Video #${idx + 1}`).replace(/"/g, "'");
            const desc = (v.desc || v.description || v.title || 'AarogyamTube Video Guide').replace(/\s+/g, ' ').replace(/"/g, "'").slice(0, 200);
            const rawThumb = (v.thumbnail && !String(v.thumbnail).startsWith('data:') && !String(v.thumbnail).includes('.svg')) ? v.thumbnail : '';
            const thumb = rawThumb || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : 'https://aarogyamindia.online/images/banners/aarogyam-home-og.jpg');
            const uploadDate = v.created_at || '2026-01-15T09:00:00+05:30';
            const embedUrl = ytId ? `https://www.youtube-nocookie.com/embed/${ytId}` : 'https://aarogyamindia.online/tube.html';
            const contentUrl = `https://aarogyamindia.online/tube.html?vid=${v.id || ytId}`;

            return {
              "@context": "https://schema.org",
              "@type": "VideoObject",
              "name": title,
              "description": desc,
              "thumbnailUrl": [thumb],
              "uploadDate": uploadDate,
              "embedUrl": embedUrl,
              "contentUrl": contentUrl
            };
          });

          const startTag = '<script type="application/ld+json" id="aarogyam-tube-schema">';
          const endTag = '</script>';
          const sIdx = html.indexOf(startTag);
          if (sIdx !== -1) {
            const eIdx = html.indexOf(endTag, sIdx);
            if (eIdx !== -1) {
              const newBlock = `${startTag}\n${JSON.stringify(schema, null, 2)}\n  ${endTag}`;
              html = html.substring(0, sIdx) + newBlock + html.substring(eIdx + endTag.length);
              const updatedTubeBase64 = Buffer.from(html, 'utf8').toString('base64');
              filesToCommit.set('tube.html', updatedTubeBase64);
            }
          }
        }
      } catch (seoErr) {
        console.warn('Auto-sync tube schema notice:', seoErr.message);
      }

      const treeItems = await Promise.all(Array.from(filesToCommit, async ([filePath, base64Content]) => ({
        path: filePath,
        mode: '100644',
        type: 'blob',
        sha: await createBlob(base64Content, token)
      })));

      let newCommitSha = '';
      for (let attempt = 1; attempt <= 3; attempt++) {
        const refRes = await githubRequest(`git/ref/heads/${GITHUB_BRANCH}`, 'GET', token);
        const latestCommitSha = refRes.data?.object?.sha;
        if (!latestCommitSha) throw new Error(`Could not fetch HEAD for branch ${GITHUB_BRANCH}`);

        const treeRes = await githubRequest('git/trees', 'POST', token, {
          base_tree: latestCommitSha,
          tree: treeItems
        });
        const newTreeSha = treeRes.data?.sha;
        if (!newTreeSha) throw new Error('GitHub did not return a tree SHA for AarogyamTube.');

        const commitRes = await githubRequest('git/commits', 'POST', token, {
          message: `Update AarogyamTube Videos & SEO Schema (${recordings.length} items) [Auto-Sync]`,
          tree: newTreeSha,
          parents: [latestCommitSha]
        });
        newCommitSha = commitRes.data?.sha;
        if (!newCommitSha) throw new Error('GitHub did not return a commit SHA for AarogyamTube.');

        try {
          await githubRequest(`git/refs/heads/${GITHUB_BRANCH}`, 'PATCH', token, {
            sha: newCommitSha,
            force: true
          });
          break;
        } catch (err) {
          if (attempt === 3) throw err;
        }
      }

      return sendJson(res, 200, {
        success: true,
        message: 'AarogyamTube videos, recordings and Google Video SEO Schema successfully published to GitHub.',
        total: recordings.length,
        commitSha: newCommitSha,
        updatedFiles: Array.from(filesToCommit.keys())
      });
    }

    // -------------------------------------------------------------
    // ACTION: SAVE UNIVERSAL PROMOTIONS & FESTIVAL CONFIG (data/universal-promotions.json)
    // -------------------------------------------------------------
    if (action === 'save_promotions' || action === 'save_universal_promotions') {
      const promotionsData = payload.promotionsData || {
        updated_at: new Date().toISOString(),
        version: "1.0",
        promotions: Array.isArray(payload.promotions) ? payload.promotions : []
      };
      const updatedPromosBase64 = Buffer.from(JSON.stringify(promotionsData, null, 2), 'utf8').toString('base64');
      await commitFile('data/universal-promotions.json', updatedPromosBase64, 'Update Universal Promotions & Festival Campaigns [Auto-Sync]', token);

      return sendJson(res, 200, {
        success: true,
        message: 'Universal Promotions & Festival Campaigns successfully published to GitHub repository.',
        updatedFiles: ['data/universal-promotions.json']
      });
    }

    // -------------------------------------------------------------
    // ACTION: SAVE STORE SHELVES, LIVE TOASTS & MOBILE PUSH QUEUE (data/store-shelves-config.json)
    // -------------------------------------------------------------
    if (action === 'save_shelves_config' || action === 'save_store_shelves') {
      const shelvesConfig = payload.shelvesConfig || {};
      const updatedShelvesBase64 = Buffer.from(JSON.stringify(shelvesConfig, null, 2), 'utf8').toString('base64');
      await commitFile('data/store-shelves-config.json', updatedShelvesBase64, 'Update Store Shelves, Live Toasts & Mobile Push Queue [Auto-Sync]', token);

      return sendJson(res, 200, {
        success: true,
        message: 'Store Shelves & Mobile Push Queue successfully published to GitHub repository.',
        updatedFiles: ['data/store-shelves-config.json']
      });
    }

    // -------------------------------------------------------------
    // ACTION: SAVE / PUBLISH BOOK CATALOG & LANDING PAGE (1-Click Atomic Commit)
    // -------------------------------------------------------------
    if (!payload || !payload.pageData || !payload.pageData.id) {
      return sendJson(res, 400, { success: false, error: 'Invalid payload: pageData and Book ID are required.' });
    }

    const bookId = String(payload.pageData.id).trim().toUpperCase();
    const pageData = payload.pageData;
    const bookData = payload.bookData || {};
    const uploadedFiles = Array.isArray(payload.uploadedFiles) ? payload.uploadedFiles : [];
    const incomingTree = Array.isArray(payload.tree) ? payload.tree : [];

    // SAFE MERGE PROTECTION FOR BK001 & BK002: Core integrity preserved while allowing content/price/media updates
    if (bookId === 'BK001' || bookId === 'BK002') {
      pageData.id = bookId;
      bookData.id = bookId;
    }

    // DEMO BOOK SECURITY RULE: Demo books never appear in store/website trays, ONLY in My Library
    if (bookId.startsWith('DEMO-') || pageData.book_type === 'demo' || bookData.book_type === 'demo') {
      pageData.publish_targets = ['my_library'];
      bookData.publish_targets = ['my_library'];
      pageData.facebook_pixel_enabled = false;
      pageData.google_analytics_enabled = false;
      pageData.facebook_pixel_id = 'disabled';
      pageData.google_analytics_id = 'disabled';
    }

    // 1. Get HEAD commit sha on target branch
    const refRes = await githubRequest(`git/ref/heads/${GITHUB_BRANCH}`, 'GET', token);
    const latestCommitSha = refRes.data?.object?.sha;
    if (!latestCommitSha) throw new Error(`Could not fetch HEAD for branch ${GITHUB_BRANCH}`);

    const treeItems = [...incomingTree];
    const commitLog = [];

    // 2. CREATE BLOBS FOR ANY EMBEDDED MEDIA FILES (if not already created in frontend)
    if (uploadedFiles.length > 0) {
      for (const f of uploadedFiles) {
        if (!f || !f.path || !f.base64) continue;
        
        const cleanPath = String(f.path).replace(/^\/+/, '');
        const rawBase64 = f.base64.replace(/^data:[^;]+;base64,/, '');
        const byteSize = Buffer.from(rawBase64, 'base64').length;

        if (byteSize > MAX_FILE_SIZE_BYTES) {
          return sendJson(res, 400, {
            success: false,
            error: `File ${cleanPath} exceeds GitHub 25MB limit (${(byteSize / (1024 * 1024)).toFixed(1)} MB). Please split the PDF into Part 1 / Part 2 or compress below 25MB.`
          });
        }

        const blobSha = await createBlob(rawBase64, token);
        treeItems.push({
          path: cleanPath,
          mode: '100644',
          type: 'blob',
          sha: blobSha
        });
        commitLog.push(cleanPath);
      }
    }

    // 3. TARGETED UPDATE OF data/universal-book-landing-pages.json
    const landingFile = await getFileContent('data/universal-book-landing-pages.json', token);
    let landingJson = { bookLandingPages: [] };
    if (landingFile && landingFile.content) {
      try {
        landingJson = JSON.parse(landingFile.content);
      } catch (pe) { }
    }
    if (!Array.isArray(landingJson.bookLandingPages)) landingJson.bookLandingPages = [];

    const existingLpIdx = landingJson.bookLandingPages.findIndex(p => p && p.id && String(p.id).trim().toUpperCase() === bookId);
    if (existingLpIdx >= 0) {
      const existing = landingJson.bookLandingPages[existingLpIdx] || {};
      const merged = Object.assign({}, existing, pageData);

      // 🛡️ Data Loss Prevention: Never wipe out existing rich arrays if incoming array is empty
      ['faqs', 'reviews', 'testimonials', 'customer_reviews', 'table_of_contents', 'sections_order'].forEach(arrayKey => {
        if ((!Array.isArray(pageData[arrayKey]) || pageData[arrayKey].length === 0) &&
            Array.isArray(existing[arrayKey]) && existing[arrayKey].length > 0) {
          merged[arrayKey] = existing[arrayKey];
        }
      });
      // Ensure testimonials and customer_reviews stay synced with reviews
      if (Array.isArray(merged.reviews) && merged.reviews.length > 0) {
        if (!Array.isArray(merged.testimonials) || merged.testimonials.length === 0) merged.testimonials = merged.reviews;
        if (!Array.isArray(merged.customer_reviews) || merged.customer_reviews.length === 0) merged.customer_reviews = merged.reviews;
      }
      landingJson.bookLandingPages[existingLpIdx] = merged;
    } else {
      landingJson.bookLandingPages.push(pageData);
    }

    const updatedLandingBase64 = Buffer.from(JSON.stringify(landingJson, null, 2), 'utf8').toString('base64');
    const landingBlobSha = await createBlob(updatedLandingBase64, token);
    treeItems.push({
      path: 'data/universal-book-landing-pages.json',
      mode: '100644',
      type: 'blob',
      sha: landingBlobSha
    });
    commitLog.push('data/universal-book-landing-pages.json');

    // 4. TARGETED UPDATE OF data/books.json
    const booksFile = await getFileContent('data/books.json', token);
    let booksJson = { books: [] };
    if (booksFile && booksFile.content) {
      try {
        booksJson = JSON.parse(booksFile.content);
      } catch (pe) { }
    }
    if (!Array.isArray(booksJson.books)) booksJson.books = [];

    const existingBookIdx = booksJson.books.findIndex(b => b && b.id && String(b.id).trim().toUpperCase() === bookId);
    if (existingBookIdx >= 0) {
      const existingB = booksJson.books[existingBookIdx] || {};
      const mergedB = Object.assign({}, existingB, bookData);
      ['table_of_contents', 'features', 'preview_images', 'demo_images'].forEach(k => {
        if ((!Array.isArray(bookData[k]) || bookData[k].length === 0) && Array.isArray(existingB[k]) && existingB[k].length > 0) {
          mergedB[k] = existingB[k];
        }
      });
      booksJson.books[existingBookIdx] = mergedB;
    } else {
      booksJson.books.push(bookData);
    }

    const updatedBooksBase64 = Buffer.from(JSON.stringify(booksJson, null, 2), 'utf8').toString('base64');
    const booksBlobSha = await createBlob(updatedBooksBase64, token);
    treeItems.push({
      path: 'data/books.json',
      mode: '100644',
      type: 'blob',
      sha: booksBlobSha
    });
    commitLog.push('data/books.json');

    // 5. CREATE 1 ATOMIC GIT TREE FOR ALL ASSETS + CONFIGS TOGETHER
    const treeRes = await githubRequest('git/trees', 'POST', token, {
      base_tree: latestCommitSha,
      tree: treeItems.map(item => ({
        path: String(item.path).replace(/^\/+/, ''),
        mode: item.mode || '100644',
        type: 'blob',
        sha: item.sha
      }))
    });
    const newTreeSha = treeRes.data?.sha;

    // 6. CREATE 1 SINGLE ATOMIC GIT COMMIT
    const assetCount = treeItems.length - 2;
    const commitMsg = assetCount > 0
      ? `Publish landing page & ${assetCount} assets for ${bookId} [1-Click Atomic Sync]`
      : `Publish landing page ${bookId} [Auto-Sync]`;

    const commitRes = await githubRequest('git/commits', 'POST', token, {
      message: commitMsg,
      tree: newTreeSha,
      parents: [latestCommitSha]
    });
    const newCommitSha = commitRes.data?.sha;

    // 7. ATOMICALLY UPDATE TARGET BRANCH HEAD IN ONE STEP
    await githubRequest(`git/refs/heads/${GITHUB_BRANCH}`, 'PATCH', token, {
      sha: newCommitSha,
      force: true
    });

    return sendJson(res, 200, {
      success: true,
      message: `Book ${bookId} and all assets published to GitHub repository in 1 atomic commit. Vercel auto-deployment triggered.`,
      bookId: bookId,
      commitSha: newCommitSha,
      updatedFiles: commitLog
    });

  } catch (err) {
    console.error('Auto-Sync handler error:', err);
    return sendJson(res, 500, {
      success: false,
      error: `GitHub Auto-Sync failed: ${err.message || 'Unknown error'}`
    });
  }
};
