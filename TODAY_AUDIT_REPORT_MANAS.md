# 🧠 Today Audit Report — Aarogyam India (Manas Edition)

**ऑडिट तिथि:** 07 दिसम्बर 2026  
**प्रोजेक्ट स्कोप:** सम्पूर्ण वेबसाइट (`index.html`, `tube.html`, `categories/`, `ebooks/`, `health/`, `agriculture/`, `pages/`, `ucas/`, `admin/`, `api/`, `database/`)  
**उद्देश्य:** मासिक हेल्थ-चेक, Supabase Egress कंट्रोल, UI/UX और परफॉर्मेंस सुधार, और आगे का **To-Do रोडमैप**।

---

## 1. 📊 वेबसाइट का पूरा लेखा-जोखा (Inventory & Storage)

| कैटेगरी | संख्या | कुल साइज | मुख्य टिप्पणी |
| :--- | :---: | :---: | :--- |
| **कुल फाइलें (Workspace)** | **2,402** | **728.78 MB** | अधिकतर साइज `.webp` इमेज और `.pdf` बुक्स का है |
| **इमेज (`.webp` / `.png` / `.jpg`)** | 1,867 | ~563 MB | `1,787` `.webp` (546.7 MB) + `42` `.png` + `37` `.jpg/.jpeg` |
| **PDF फाइलें (`.pdf`)** | 7 | ~132.7 MB | ई-बुक्स और सैंपल PDFs |
| **HTML पेज (`.html`)** | **145** | ~4.83 MB | जिनमें **27 Redirect/Stub पेज** शामिल हैं |
| **JavaScript (`.js`)** | **196** | ~11.74 MB | सबसे भारी: `aarogyam-sakhi-ai.js` (2.35 MB) |
| **JSON डेटा (`.json`)** | **81** | ~14.65 MB | ऑडियो स्क्रिप्ट्स, किताबें, AI ज्ञान व पेज कॉन्फ़िग |
| **SQL माइग्रेशन (`.sql`)** | **18** | ~94 KB | `01` से `18` तक Supabase स्कीमा व RPCs |
| **CSS (`.css`)** | **30** | ~914 KB | पब्लिक, UCAS व एडमिन थीम्स |
| **PHP / Python / Log / Scratch** | 6 PHP + 58 Scratch | — | [`.vercelignore`](.vercelignore) इन्हें Vercel पर डिप्लॉय होने से रोकता है |

### ✅ सिंटैक्स व कोड हेल्थ स्टेटस
- **Non-ESM JavaScript फाइलें:** **0 Syntax Errors** (सभी पब्लिक व UCAS `.js` फाइलें क्लीन हैं)।
- **सभी 145 HTML पेजों की Inline `<script>`:** **0 Syntax Errors**।
- **Live RPC (`get_admin_guest_summary_by_share_id`):** HTTP `200`, 49 Share IDs पर लाइव डेटा आ रहा है (`profiles` में **579 कुल**, **213 Active**, **366 Inactive**; `share_logs` में **740 clicks** = 104 video + 636 page)।

---

## 2. 🚨 Supabase Egress Audit (डेटा खर्च कहाँ सबसे ज़्यादा हो रहा है?)

पूरे कोड में **123 जगहें** मिलीं जहाँ `SELECT *`, `fetchAllSupabaseRows` (pagination loop), या `>= 500` `.limit()` का इस्तेमाल हो रहा है:

### 🔴 A. High-Egress Hotspots (सबसे ज़्यादा खर्च)
1. **Admin AI Brain — [`js/admin-pages-ai-brain.js`](js/admin-pages-ai-brain.js):**
   - `fetchAllSupabaseRows()` हर बार खुलने पर **9 टेबल्स** (`user_ai_brain`, `page_visit_stats`, `tube_video_stats`, `sakhi_user_insights`, `purchases`, `reader_progress_stats`, `user_behavior_events`, `profiles`, `surveys`) की **50,000 rows तक** (1,000-1,000 के बैच में) खींचता है + `share_logs` की 1,000 rows।
   - अगर **Live Mode ON** रहे, तो हर **30 सेकंड** में यह भारी रिफ्रेश चलता है — यह अकेला पेज पूरे प्रोजेक्ट का सबसे बड़ा Egress सोर्स है।
2. **Admin API — [`js/admin-api.js`](js/admin-api.js):**
   - 31 जगहों पर `limit(1000)` / `limit(2000)` / `limit(5000)` है (जैसे `share_logs` 5,000 rows, `profiles` 2,000 rows, `surveys` 1,000 rows, `referrals` 2,000 rows)।
   - `fetchAllUserPermissions()` में `db.from('permissions').select('*')` बिना limit के चलता है।
3. **Sakhi AI Hub & Broadcast & Reports:**
   - [`js/admin-pages-sakhi-ai-hub.js`](js/admin-pages-sakhi-ai-hub.js): 13 जगहें (`sakhi_user_insights?select=*&limit=1000`, `sakhi_chat_audit_logs?select=*&limit=1000`, `profiles?limit=2000`)।
   - [`js/admin-pages-reports.js`](js/admin-pages-reports.js): 9 जगहें (`share_logs` 2,000 rows + `SELECT *`)।
   - [`js/admin-pages-broadcast.js`](js/admin-pages-broadcast.js): 9 जगहें `SELECT *`।

### 🟠 B. Public & User Pages Egress (हर विज़िटर पर चलता है — इन्हें ठीक करना ज़रूरी)
1. **[`js/smart-etailer-engine.js`](js/smart-etailer-engine.js):** 8 भारी क्वेरी (`limit(1000)` और `SELECT *`)।
2. **[`ucas/js/ucas-db.js`](ucas/js/ucas-db.js):** 6 जगहें (`share_logs` पर `limit(2000)` + `surveys`, `phonebook`, `landing_pages`, `permissions` पर `SELECT *`)।
3. **अन्य पब्लिक फाइलें जिनमें `SELECT *` है:** [`js/supabase.js`](js/supabase.js) (3 जगह), [`js/global-guest-modal.js`](js/global-guest-modal.js) (`surveys` `SELECT *`), [`js/aarogyam-sakhi-ai.js`](js/aarogyam-sakhi-ai.js), [`js/universal-book-landing.js`](js/universal-book-landing.js), [`js/wallet-reward-engine.js`](js/wallet-reward-engine.js), [`ebooks/kheti-dr.html`](ebooks/kheti-dr.html)।

### 🟢 C. जो हिस्से पहले से Zero-Egress पर अच्छा काम कर रहे हैं
- `increment_video_stat` & `increment_page_stat` ([`database/04_tube_and_page_telemetry.sql`](database/04_tube_and_page_telemetry.sql)) — `204 No-Content` (0 bytes egress)।
- `log_user_behavior` ([`database/16_user_behavior_and_analytics_rpc.sql`](database/16_user_behavior_and_analytics_rpc.sql))।
- `fetchTodayPriorityDashboardData` में `HEAD` (`count: 'exact', head: true`) और नए `get_admin_guest_summary_by_share_id` / `get_user_guest_counts` RPCs ([`database/18_guest_share_id_summary_rpc.sql`](database/18_guest_share_id_summary_rpc.sql))।

> **Live SQL Note (ऑडिट के दौरान मिला बग):** [`database/18_guest_share_id_summary_rpc.sql`](database/18_guest_share_id_summary_rpc.sql) में जब `share_logs.asset_type` `NULL` होता है (जैसे `AI000106` के 70 पुराने clicks), तो PostgreSQL में `NOT (NULL OR FALSE)` का रिज़ल्ट `NULL` आता है — इसलिए `guest_page_views` `0` दिख जाता है। इसे `NOT (COALESCE(s.asset_type, '') = 'video' OR ...)` करने पर पुराने सभी partners के Page Views भी तुरंत दिखने लगेंगे।

---

## 3. 🎨 UI/UX, मेनू, वेब पेज, बुक लैंडिंग पेज व मेमोरी ऑडिट

### ✅ क्या सही काम कर रहा है
- **Syntax & Stability:** सभी 145 HTML और Browser JS फाइलें सिंटैक्स-फ्री हैं।
- **Vercel Deployment & Caching:** [`vercel.json`](vercel.json) में `.html` को `no-cache` और `/pdf`, `/uploads`, `/api/image` को लॉन्ग cache दिया गया है।
- **Book Landing Pages & Tube:** `tube.html`, `ebooks/book-landing.html`, `ebooks/kheti-dr.html`, `ebooks/kharif-master-guide-2026.html` में Share ID रिफ़रल ट्रैकिंग व SEO Schema सेट है।

### ⚠️ कमियाँ व सुधार के बिंदु
1. **7 टूटे हुए लोकल लिंक (Broken Links):**
   - [`agriculture/medicinal-farming.html`](agriculture/medicinal-farming.html) -> `/agriculture/index.html` और `/sakhi.html` (दोनों फाइलें मौजूद नहीं हैं; सही लिंक `/index.html` और `/aarogyam-sakhi.html` होना चाहिए)।
   - [`ebooks/agriculture.html`](ebooks/agriculture.html) -> `/images/products/biofit-stim-rich.webp` (फ़ाइल गायब है)।
   - [`ebooks/ebook.html`](ebooks/ebook.html) -> `/images/books/bk004-cover.webp`, `bk009-cover.webp`, `bk011-cover.webp` (3 कवर इमेज गायब हैं)।
   - [`webinar.html`](webinar.html) -> `/images/banners/universal-zoom-webinar-og.jpg` (OG बैनर फ़ाइल गायब है)।
2. **मेमोरी और पेज लोड वजन (Mobile Performance Risk):**
   - [`js/aarogyam-sakhi-ai.js`](js/aarogyam-sakhi-ai.js) अकेले **2.4 MB** (`2,408.6 KB`) की एक JS फ़ाइल है — स्लो मोबाइल नेटवर्क पर सखी AI खुलने में समय व RAM ज़्यादा लगती है।
   - [`js/smart-etailer-engine.js`](js/smart-etailer-engine.js) **736.4 KB** (13,484 लाइनें) + [`js/admin-pages-page-editor.js`](js/admin-pages-page-editor.js) **864.4 KB** + [`data/site-pages-config.json`](data/site-pages-config.json) **1.29 MB**।
   - **53 `setInterval` टाइमर** पूरे प्रोजेक्ट में चल रहे हैं — काउंटडाउन व स्लाइडर ठीक हैं, लेकिन AI Brain के 10s/30s पॉलिंग टाइमर को ज़रूरत पर ही चालू रखना चाहिए।

---

## 4. 🧹 Extra, Unused, Backup व Duplicate पेजों की सूची

1. **27 Redirect/Stub HTML पेज:** जैसे `admin.html`, `profile.html`, `my-library.html`, `reader.html`, `store.html`, `dairy-farm.html`, `terms-conditions.html`, `ebooks/*.html` व `pages/*.html` में कई 600-byte रीडायरेक्ट फाइलें हैं। पुराने WhatsApp/Google लिंक न टूटें इसके लिए इन्हें `vercel.json` के 301 Redirects में शिफ्ट करके HTML फाइलें कम की जा सकती हैं।
2. **Legacy / Non-Vercel PHP फाइलें (6):** रूट पर `save-recordings.php` और `api/` में 5 `.php` फाइलें (`save_book_bundles.php`, `save_book_landing.php`, `save_netsurf_products.php`, `save_site_pages.php`, `upload_book_landing.php`)। Vercel इन्हें सर्व नहीं करता — इन्हें `.vercelignore` ने रोका है, पर रिपो से आर्काइव/हटाया जा सकता है।
3. **Backup / Test / Scratch कचरा:**
   - `scratch/` में **58 टेस्ट फाइलें**, रूट पर `test-sakhi-hybrid-nlp.js`, `test-strict-multi-device.js`, `test-team-security-guard.js`, `simulate-live-user-queries.js`, `requests.log`, `local-sync-server.py`।
   - [`data/site-pages-config.backup.json`](data/site-pages-config.backup.json) (1.26 MB) और `images/test_health_asset.txt`।

---

## 5. 🛡️ Admin Panel Permissions का असली काम और कमियाँ

- **कहाँ बना है:** [`admin/user-permissions.html`](admin/user-permissions.html), [`js/admin-pages-user-permissions.js`](js/admin-pages-user-permissions.js), [`ucas/js/ucas-permissions.js`](ucas/js/ucas-permissions.js), और [`js/permissions-core.js`](js/permissions-core.js)।
- **क्या काम करता है:**
  - एडमिन हर यूज़र (Active/Inactive) के लिए 28 फ़ीचर्स (Image Post, YouTube Post, FB/Insta, Product Page, Webinar, Hook & Shayari, CSV Export, Survey, Phonebook, Marketing, Landing Pages, Library, Referral Mobile Visible, Admin Center Visible आदि) को ON/OFF कर सकता है।
  - यह डेटा Supabase की `permissions` टेबल (`profile_id`, `permission_key`, `allowed`) में सेव होता है, और कुछ मीडिया कीज़ (`image`, `youtube`, `facebook`, `other`, `export_csv`) को `localStorage` (`UCAS_MEDIA_PERMS_${userId}`) में भी सिंक करता है।
- **असली कमियाँ (Important Findings):**
  1. **UI लेबल बनाम असली संख्या का अंतर:** एक ही पेज पर कहीं `20-Permission Matrix`, कहीं `25-Permission`, कहीं `26 Permissions` लिखा है जबकि असल में `PERMISSIONS_20` ऐरे में **28 keys** हैं।
  2. **Key Mismatch (सबसे बड़ी तकनीकी कमी):** Admin मैट्रिक्स जिन keys को सेव करता है (जैसे `product_landing`, `webinar_landing`, `hook_templates`, `referral_mobile_visible`, `admin_center_visible`, `admin_permissions_manage`), उनमें से कई keys [`ucas/js/ucas-permissions.js`](ucas/js/ucas-permissions.js) की `ALL_PERMISSIONS` सूची में हैं ही नहीं; और UCAS में मौजूद `leads_view`, `call`, `whatsapp`, `facebook_share`, `youtube_share`, `contacts_export` एडमिन मैट्रिक्स में नहीं हैं!
  3. **Unused File:** [`js/permissions-core.js`](js/permissions-core.js) एक Phase-1 स्टब फाइल है जो मुख्य फ्लो में सक्रिय रूप से जुड़ी नहीं है।
  4. **Egress:** `fetchAllUserPermissions()` हर बार पूरी `profiles` और `permissions` (`SELECT *`) लोड करता है — बड़े डेटा पर इसे server-side pagination/search में बदलना चाहिए।

---

## 6. 📔 My Diary & 🚀 1st Generation Target Achieve Report (Design + Egress Estimate)

### अभी क्या मौजूद है?
- [`database/14_myteam_cycle_closings_and_vault_rls.sql`](database/14_myteam_cycle_closings_and_vault_rls.sql) में पहले से 4 मजबूत टेबल्स हैं: `retail_distributor_vault`, `smart_diary_vault`, `myteam_cycle_closings` (जिसमें `sponsor_share_id`, `upline_chain`, `universal_target`, `final_achieved_amount`, `member_targets_json`, `fy_label`, `fy_quarter` है), और `site_configs`।
- [`pages/myteam.html`](pages/myteam.html), [`pages/myteam-dairy.html`](pages/myteam-dairy.html), [`js/smart-etailer-engine.js`](js/smart-etailer-engine.js) में डायरी कॉन्टैक्ट्स, फॉलो-अप, और 15-दिन साइकल टारगेट ट्रैकिंग काम करती है, और एडमिन पैनल ([`js/admin-pages-smart-etailer.js`](js/admin-pages-smart-etailer.js)) में कोचिंग रिपोर्ट भी है।
- **कमी:** यूज़र को खुद के लॉगिन में **"मेरे डायरेक्ट (1st Generation) साथियों में से किसने कितना Target लिया और कितना Achieve किया"** — इसकी एक unified रिपोर्ट नहीं दिखती (और Inactive यूज़र्स के लिए डायरेक्ट टीम पूरी तरह लॉक है)।

### अगर "1st Generation Target Achieve Report" बनाएं तो कैसा बनेगा और Egress कितना बढ़ेगा?

#### सही आर्किटेक्चर (SQL RPC + Local Cache — कोई नया टेबल नहीं)
1. **1st Generation पहचान:** `profiles` जहाँ `referral_code = <User_Share_ID>` (या `referred_by = <User_UUID>`)।
2. **डेटा जोड़ना (Postgres के अंदर):** इन डायरेक्ट साथियों के `myteam_cycle_closings` (चालू `cycle_key`) और `retail_distributor_vault` (`fortnight_turnover`, `friday_retail_total`, `dsr_counters_json`) को जोड़कर एक **Single RPC** `get_first_gen_target_report(p_share_id TEXT, p_cycle_key TEXT)` बनाना।
3. **रिपोर्ट कॉलम्स (User View):**
   - साथी का नाम व Share ID | स्टेटस (Active/Inactive) | तय टारगेट (`₹`) | हासिल टारगेट (`₹`) | **Achievement % बार** | बाकी टारगेट (`₹`) | 1-क्लिक Call / WhatsApp मोटिवेशन।
   - **ऊपर Summary Header:** `कुल 1st Gen: X` | `टारगेट सेट करने वाले: Y` | `100% Achieve करने वाले: Z` | `कुल टीम टर्नओवर: ₹...`।

#### Egress तुलना (Egress कितना बढ़ेगा?)
| तरीका | हर बार रिपोर्ट खोलने पर डेटा (20–50 डायरेक्ट्स पर) | 1,000 डेली ओपन पर मासिक Egress | निष्कर्ष |
| :--- | :---: | :---: | :--- |
| ❌ **गलत तरीका (JS से 3-4 टेबल्स query करना)** | ~80 KB – 250 KB (क्योंकि `smart_diary_vault.entries` व पूरे JSON blob आएंगे) | ~2.5 GB – 7.5 GB / माह | **खतरनाक (Egress बहुत बढ़ेगा)** |
| ✅ **सही तरीका (Single Compact RPC + 15-min Cache)** | **~1.5 KB – 3 KB** (केवल नाम, target, achieved, %) | **~45 MB – 90 MB / माह** | **लगभग शून्य असर (98% बचत)** |

---

## 7. 📋 Monthly Audit & To-Do List (भविष्य के सुधार हेतु)

### ✅ 07 दिसम्बर 2026 को पूर्ण हो चुके आइटम
- [x] **AI Brain → User Details Fix:** [`admin/user-details.html`](admin/user-details.html), [`js/admin-router.js`](js/admin-router.js), [`js/admin-api.js`](js/admin-api.js) में missing Supabase SDK, double-init, और `NULL` source/mobile lookup ठीक किया।
- [x] **AI Brain Auto-Pilot Push + Start Now + Auto-Toast:** नया [`api/auto-brain-push.js`](api/auto-brain-push.js), [`js/admin-pages-ai-brain.js`](js/admin-pages-ai-brain.js) में `⚡ Start Now`, और [`js/recent-purchase-toast.js`](js/recent-purchase-toast.js) में Auto-Toast Brain लेयर जोड़ी।
- [x] **AarogyamTube Soft-to-Compulsory Gate & Guests-by-ShareID:** [`tube.html`](tube.html), [`database/18_guest_share_id_summary_rpc.sql`](database/18_guest_share_id_summary_rpc.sql), [`ucas/index.html`](ucas/index.html), [`js/admin-pages-dashboard.js`](js/admin-pages-dashboard.js) लाइव किए।

### 🔴 P0 — तुरंत करने योग्य (High Impact / Low Effort)
- [ ] **SQL Fix:** [`database/18_guest_share_id_summary_rpc.sql`](database/18_guest_share_id_summary_rpc.sql) में `NOT (s.asset_type = 'video' ...)` को `NOT (COALESCE(s.asset_type, '') = 'video' ...)` से अपडेट करें ताकि `NULL` `asset_type` वाले पुराने clicks `guest_page_views` में गिने जाएं।
- [ ] **7 टूटे लिंक/इमेज ठीक करें:** `agriculture/medicinal-farming.html` (`/index.html`, `/aarogyam-sakhi.html`), `ebooks/agriculture.html`, `ebooks/ebook.html` (3 कवर), `webinar.html` OG इमेज।
- [ ] **Admin AI Brain Egress कटौती:** [`js/admin-pages-ai-brain.js`](js/admin-pages-ai-brain.js) में `fetchAllSupabaseRows` (50k limit) को बदलकर Server-Side Summary RPC + Date Filter (`Last 7/30 Days` default) करें, और `Live: OFF` को डिफ़ॉल्ट रखें।

### 🟠 P1 — अगले अपडेट में करने योग्य (Egress + Permissions + Features)
- [ ] **Public Pages से `SELECT *` हटाएं:** [`ucas/js/ucas-db.js`](ucas/js/ucas-db.js), [`js/smart-etailer-engine.js`](js/smart-etailer-engine.js), [`js/global-guest-modal.js`](js/global-guest-modal.js), [`js/supabase.js`](js/supabase.js) में केवल ज़रूरी कॉलम्स सेलेक्ट करें और `limit` घटाएं।
- [ ] **Permissions Matrix सिंक करें:** [`js/admin-pages-user-permissions.js`](js/admin-pages-user-permissions.js) और [`ucas/js/ucas-permissions.js`](ucas/js/ucas-permissions.js) की permission keys को 100% एक जैसा करें, और [`js/permissions-core.js`](js/permissions-core.js) को हटाएं या मर्ज करें।
- [ ] **1st Generation Target Achieve Report लॉन्च करें:** Zero-egress SQL RPC + 15-min cache के साथ My Team / UCAS Profile में जोड़ें।

### 🟡 P2 — परफॉर्मेंस व मासिक सफाई (Maintenance)
- [ ] **Sakhi AI JS को हल्का करें:** [`js/aarogyam-sakhi-ai.js`](js/aarogyam-sakhi-ai.js) (2.4 MB) से बड़े स्टैटिक डेटा/टेक्स्ट ब्लॉक्स को lazy-loaded JSON में अलग करें ताकि मोबाइल स्पीड तेज़ हो।
- [ ] **रिपो क्लीनअप:** `scratch/` (58 फाइलें), रूट की `test-*.js` व `*.php` फाइलें, और `data/site-pages-config.backup.json` को लोकल आर्काइव करके रिपो साफ़ रखें; 27 redirect HTML फाइलों को `vercel.json` redirects में बदलें।
- [ ] **हर महीने की 1 तारीख का रूटीन (Monthly Check):**
  1. Supabase Dashboard -> **Egress & Top Queries** चेक करें (कोई नई `SELECT *` या अनलिमिटेड क्वेरी तो नहीं जुड़ी?)।
  2. **Broken Links & Syntax Check** चलाएं (नए पेजों में कोई missing image/link तो नहीं?)।
  3. **AarogyamTube & Share ID Guest Conversion Rate** चेक करें (कितने Guest आए -> कितने Register हुए -> कितने Active हुए)।
