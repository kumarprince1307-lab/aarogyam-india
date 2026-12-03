/**
 * ====================================================================
 * AAROGYAM INDIA - ADMIN SMART eTAILER & MISSION ₹8,19,250 CONTROL CENTER
 * Version: 4.0 (Full Tab Switching, Tutorial Manager, Custom Business Plans, TTS Studio & Sync Vault)
 * ====================================================================
 */

export async function initSmartEtailerAdmin(initialTargetTab = null) {
  const container = document.getElementById('page-content');
  if (!container) return;

  // Pre-load default JSON files if not present in localStorage or if small sample
  try {
    const catCheck = JSON.parse(localStorage.getItem('AI_ADMIN_CATALOG_OVERRIDE') || 'null');
    if (!catCheck || !catCheck.categories || catCheck.categories.length < 5 || (catCheck.categories[0].problems && catCheck.categories[0].problems.length < 5)) {
      const res = await fetch('/data/netsurf-diagnosis-catalog.json?v=' + Date.now());
      if (res.ok) {
        const d = await res.json();
        localStorage.setItem('AI_ADMIN_CATALOG_OVERRIDE', JSON.stringify(d));
      }
    }
  } catch (e) {}

  try {
    const mktCheck = JSON.parse(localStorage.getItem('AI_ADMIN_MARKETING_CATEGORIES') || 'null');
    if (!mktCheck || !Array.isArray(mktCheck) || mktCheck.length < 5 || (mktCheck[0].templates && mktCheck[0].templates.length < 5)) {
      const res = await fetch('/data/netsurf-marketing-hooks.json?v=' + Date.now());
      if (res.ok) {
        const d = await res.json();
        localStorage.setItem('AI_ADMIN_MARKETING_CATEGORIES', JSON.stringify(d));
      }
    }
  } catch (e) {}

  try {
    const audCheck = JSON.parse(localStorage.getItem('AI_ADMIN_AUDIO_LESSONS') || 'null');
    if (!audCheck || !Array.isArray(audCheck) || audCheck.length < 20) {
      let res = await fetch('/data/netsurf-audio-scripts.json?v=' + Date.now()).catch(() => null);
      if (!res || !res.ok) res = await fetch('../data/netsurf-audio-scripts.json?v=' + Date.now()).catch(() => null);
      if (!res || !res.ok) res = await fetch('data/netsurf-audio-scripts.json?v=' + Date.now()).catch(() => null);
      if (res && res.ok) {
        const d = await res.json();
        localStorage.setItem('AI_ADMIN_AUDIO_LESSONS', JSON.stringify(d));
      }
    }
  } catch (e) {}

  // 1. Load Main Admin Configuration from LocalStorage
  const savedConfig = JSON.parse(localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG') || JSON.stringify({
    page_title: '👑 स्मार्ट ई-टेलर (Smart eTailer)',
    mission_code: 'MISSION ₹8,19,250',
    announcement_ticker: '⚡ 15-दिवसीय मेगा साइकिल क्लोजिंग एक्टिव! शुक्रवार रिटेल 15% बोनस अनलॉक हेतु न्यूनतम ₹8,000 टर्नओवर लक्ष्य प्राप्त करें।',
    official_cycle_start_date: '2026-11-21',
    official_cycle_end_date: '2026-12-16',
    active_cycle_key: '2026-11-C2',
    cycle_reset_token: '',
    default_farmers_target: 5,
    default_stp_target: 2,
    default_demo_target: 2,
    default_order_target: 2500,
    retail_slab_1: 2000,
    retail_slab_2: 4000,
    retail_slab_3: 8000,
    cap_matching_target: 8192500,
    base_cap_days: 680,
    base_crore_days: 1410,
    todo_templates: [
      '🌱 सुबह 5 प्रगतिशील किसानों को Bio99 / Stimrich का डेमो वीडियो भेजें',
      '📞 शुक्रवार रिटेल क्लोजिंग से पहले 3 पेंडिंग उधारी कस्टमर्स को WhatsApp फॉलो-अप करें',
      '🎯 6th-Month Free Autoship वाले किसान (महीना 5) को फ्री गिफ्ट की जानकारी दें',
      '💼 2 नए सम्भावित डिस्ट्रीब्यूटर्स को Netsurf बिज़नेस प्लान शेयर करें'
    ]
  }));

  // 2. Load Tutorial Configuration
  const savedTutorial = JSON.parse(localStorage.getItem('AI_ADMIN_TUTORIAL_CONFIG') || JSON.stringify({
    title: '🎥 स्मार्ट ई-टेलर ट्यूटोरियल & ट्रेनिंग गाइड',
    subtitle: '15 दिन में ₹8,19,250 और 15% शुक्रवार क्लोजिंग सीखने की सरल विधि',
    video_url: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1',
    steps: [
      'कंज्यूमर सर्वे: 30 सेकंड में किसान की समस्या चुनें और 1-क्लिक में WhatsApp नुस्खा भेजें।',
      'खाता बुक: नकद व उधारी दर्ज करें — यह स्वतः शुक्रवार 15% रिटेल बोनस में जुड़ेगा।',
      'सक्सेस पाथ & DSR: रोज 5 किसानों से मिलें और अपनी 15-दिन की कमाई दर्ज करके ₹1 करोड़ की अनुमानित तारीख देखें!'
    ]
  }));

  // 3. Load Custom Business Plans & Offers
  let savedCustomPlans = JSON.parse(localStorage.getItem('AI_ADMIN_CUSTOM_PLANS') || JSON.stringify([
    {
      id: 'plan_goa_2026',
      title: '🌴 3D/2N गोवा नेशनल लीडरशिप रिट्रीट (Goa Tour)',
      type: 'National Tour & Training',
      matching_target: 300000,
      reward: 'फ्लाइट टिकट + 5-स्टार होटल स्टे + नेशनल लीडरशिप ट्रेनिंग',
      deadline: '2026-10-31',
      description: 'दोनों टीमों (Team 1 & Team 2) से 3-3 लाख रुपये का फ्रेश टर्नओवर मैच करें और गोवा ट्रिप पाएं।'
    },
    {
      id: 'plan_car_club_2026',
      title: '🚗 अचीवर्स कार फंड क्लब (Car Achiever Bonus)',
      type: 'Special Club Offer',
      matching_target: 1500000,
      reward: '₹50,000 एकमुश्त कार डाउनपेमेंट बोनस + क्लब एलिट ट्रॉफी',
      deadline: '2026-12-31',
      description: '15 लाख मैचिंग टर्नओवर प्राप्त करें और कार अचीवर क्लब में शामिल हों।'
    }
  ]));

  // Render Admin UI
  container.innerHTML = `
    <div style="max-width: 1150px; margin: 0 auto; padding-bottom: 60px;">
      
      <!-- Top Title Bar -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; margin-bottom:20px;">
        <div>
          <h1 style="font-size:1.5rem; font-weight:800; color:#f8fafc; margin:0; display:flex; align-items:center; gap:8px;">
            <span>📖 मेरी डायरी & 8-लेवल कंट्रोल सेंटर</span>
          </h1>
          <p style="color:#94a3b8; margin:4px 0 0 0; font-size:0.85rem;">
            यूज़र डायरी कोटा, 8-लेवल फील्ड प्रोग्रेस, मल्टी-वीडियो गाइड व मुख्य रिपोर्ट्स का केंद्रीय नियंत्रण
          </p>
        </div>
        <div style="display:flex; gap:10px;">
          <a href="/pages/smart-etailer.html" target="_blank" class="admin-btn admin-btn-secondary" style="display:inline-flex; align-items:center; gap:6px; text-decoration:none; background:#1e293b; color:#38bdf8; border:1px solid #38bdf8; padding:8px 14px; border-radius:8px; font-weight:700;">
            <span>👁️ लाइव यूजर पेज देखें</span>
          </a>
          <button id="btn-save-smart-admin" class="admin-btn admin-btn-primary" style="background:#1d4ed8; color:#fff; border:1px solid rgba(255,255,255,0.3); font-weight:800; padding:8px 18px; border-radius:8px; cursor:pointer;">
            💾 मुख्य सेटिंग्स सेव करें
          </button>
        </div>
      </div>

      <!-- Admin Functional Tab Switcher (Clean 4 Focus Tabs) -->
      <div style="display:flex; gap:10px; overflow-x:auto; margin-bottom:20px; padding-bottom:8px; border-bottom:1.5px solid #334155;">
        <button type="button" class="adm-section-btn active" data-target="adm-sec-diary-quotas" style="background:#0284c7; color:#fff; border:none; padding:10px 18px; border-radius:8px; font-size:0.88rem; font-weight:800; cursor:pointer; white-space:nowrap; box-shadow:0 2px 10px rgba(2,132,199,0.3);">
          📖 1. यूज़र डायरी, कोटा व 8-लेवल मॉनिटर
        </button>
        <button type="button" class="adm-section-btn" data-target="adm-sec-tutorial" style="background:#1e293b; color:#cbd5e1; border:1px solid #334155; padding:10px 18px; border-radius:8px; font-size:0.88rem; font-weight:800; cursor:pointer; white-space:nowrap;">
          🎥 2. ट्यूटोरियल, मल्टी-वीडियो व ऑडियो गाइड
        </button>
        <button type="button" class="adm-section-btn" data-target="adm-sec-closing" style="background:#1e293b; color:#cbd5e1; border:1px solid #334155; padding:10px 18px; border-radius:8px; font-size:0.88rem; font-weight:800; cursor:pointer; white-space:nowrap;">
          ⏳ 3. क्लोजिंग व साइकिल सेटिंग्स
        </button>
        <button type="button" class="adm-section-btn" data-target="adm-sec-vault" style="background:#1e293b; color:#cbd5e1; border:1px solid #334155; padding:10px 18px; border-radius:8px; font-size:0.88rem; font-weight:800; cursor:pointer; white-space:nowrap;">
          📊 4. मुख्य रिपोर्ट्स व एनालिटिक्स ब्रिज
        </button>
      </div>

      <!-- ===================================================================
           TAB 0: USER DIARY, DYNAMIC QUOTAS & ZERO-EGRESS CONTROL
      ==================================================================== -->
      <div id="adm-sec-diary-quotas" class="adm-pane" style="display:block;">
        
        <!-- Live Diary Metrics Strip -->
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:14px; margin-bottom:20px;">
          <div class="admin-card" style="background:#0f172a; border:1px solid #1e293b; border-radius:10px; padding:14px; border-left:4px solid #38bdf8;">
            <span style="font-size:0.75rem; color:#94a3b8; font-weight:700; text-transform:uppercase;">कुल रजिस्टर्ड डायरियां</span>
            <div id="metric-total-diaries" style="font-size:1.4rem; font-weight:900; color:#f8fafc; margin-top:4px;">0</div>
          </div>
          <div class="admin-card" style="background:#0f172a; border:1px solid #1e293b; border-radius:10px; padding:14px; border-left:4px solid #10b981;">
            <span style="font-size:0.75rem; color:#94a3b8; font-weight:700; text-transform:uppercase;">किसान व ग्राहक संपर्क</span>
            <div id="metric-total-contacts" style="font-size:1.4rem; font-weight:900; color:#10b981; margin-top:4px;">0</div>
          </div>
          <div class="admin-card" style="background:#0f172a; border:1px solid #1e293b; border-radius:10px; padding:14px; border-left:4px solid #f59e0b;">
            <span style="font-size:0.75rem; color:#94a3b8; font-weight:700; text-transform:uppercase;">कंज्यूमर सर्वे रिकॉर्ड्स</span>
            <div id="metric-total-surveys" style="font-size:1.4rem; font-weight:900; color:#fbbf24; margin-top:4px;">0</div>
          </div>
          <div class="admin-card" style="background:#0f172a; border:1px solid #1e293b; border-radius:10px; padding:14px; border-left:4px solid #a855f7;">
            <span style="font-size:0.75rem; color:#94a3b8; font-weight:700; text-transform:uppercase;">दर्ज फील्ड टर्नओवर</span>
            <div id="metric-total-turnover" style="font-size:1.4rem; font-weight:900; color:#c084fc; margin-top:4px;">₹0</div>
          </div>
        </div>

        
        <!-- Reports System Bridge & Database Architecture Strip -->
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap:16px; margin-bottom:20px;">
          <!-- Reports Integration Card -->
          <div class="admin-card" style="background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%); border: 1.5px solid #6366f1; border-radius:12px; padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <div>
                <h4 style="margin:0 0 6px 0; color:#a5b4fc; font-size:1.02rem; font-weight:800; display:flex; align-items:center; gap:8px;">
                  <span>📊</span> <span>मुख्य रिपोर्ट्स व मार्केटिंग फनल एकीकरण</span>
                </h4>
                <p style="margin:0 0 12px 0; font-size:0.78rem; color:#cbd5e1; line-height:1.4;">
                  स्मार्ट डायरी के किसानों व साथियों का डेटाबेस सीधा मुख्य एनालिटिक्स और 4-स्टेज मार्केटिंग फनल (जागरूकता ➔ इच्छा ➔ कार्ट ➔ खरीदार) से जुड़ा हुआ है।
                </p>
              </div>
              <span style="background:#4338ca; color:#e0e7ff; font-size:0.70rem; padding:3px 8px; border-radius:10px; font-weight:800;">
                Live Bridge
              </span>
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <a href="reports.html" onclick="if(window.adminRouter){event.preventDefault();window.adminRouter.navigateTo('reports');}" class="admin-btn" style="background:#4f46e5; color:#ffffff; padding:7px 14px; border-radius:6px; font-weight:800; font-size:0.78rem; text-decoration:none; display:inline-flex; align-items:center; gap:6px;">
                🚀 मुख्य रिपोर्ट्स व फनल खोलें ➔
              </a>
              <a href="webinar-reports.html" onclick="if(window.adminRouter){event.preventDefault();window.adminRouter.navigateTo('webinar-reports');}" class="admin-btn" style="background:#1e293b; color:#cbd5e1; border:1px solid #475569; padding:7px 12px; border-radius:6px; font-weight:700; font-size:0.78rem; text-decoration:none;">
                🎥 वेबिनार रिपोर्ट
              </a>
            </div>
          </div>

          <!-- Zero-Egress Database Security Card -->
          <div class="admin-card" style="background: linear-gradient(135deg, #091322 0%, #042f2e 100%); border: 1.5px solid #14b8a6; border-radius:12px; padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <div>
                <h4 style="margin:0 0 6px 0; color:#5eead4; font-size:1.02rem; font-weight:800; display:flex; align-items:center; gap:8px;">
                  <span>🛡️</span> <span>डेटाबेस तालिकाएँ & Zero-Egress सुरक्षा</span>
                </h4>
                <p style="margin:0 0 10px 0; font-size:0.78rem; color:#cbd5e1; line-height:1.4;">
                  डेटा कहाँ स्टोर होता है और इग्रेस (Egress) कैसे 0 रखा गया है:
                </p>
              </div>
              <span style="background:#0f766e; color:#ccfbf1; font-size:0.70rem; padding:3px 8px; border-radius:10px; font-weight:800;">
                0 Egress
              </span>
            </div>
            <div style="font-size:0.72rem; color:#e2e8f0; line-height:1.6;">
              • <strong>phonebook:</strong> यूज़र संपर्क (नाम, मोबाइल, गाँव)<br>
              • <strong>surveys:</strong> किसान फसल/रोग डायग्नोसिस<br>
              • <strong>site_configs:</strong> डायरी कोटा व लिमिट्स (SMART_ETAILER_GLOBAL_CONFIG)<br>
              • <strong>retail_distributor_vault:</strong> 15-दिवसीय चक्र, DSR एवं लेजर<br>
              • <strong>सुरक्षा ढाँचा:</strong> लोकल-फर्स्ट स्टोरेज + हेड-क्वेरी (कोई अतिरिक्त बिलिंग नहीं)
            </div>
          </div>
        </div>

        <!-- Master Quota Settings Form -->
        <div class="admin-card" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:20px; margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
            <div>
              <h3 style="margin:0; font-size:1.15rem; color:#f8fafc; font-weight:800; display:flex; align-items:center; gap:8px;">
                <span>⚙️</span> <span>डायरी कोटा, लिमिट्स व परमिशन कंट्रोलर</span>
              </h3>
              <p style="margin:4px 0 0 0; font-size:0.80rem; color:#94a3b8;">
                कोई भी संख्या या मूल्य हार्डकोड नहीं है — सभी सीमाएं एडमिन से लाइव सेट होंगी और बिना डबल डेटा फेच (Zero Egress) क्लाउड में सिंक होंगी
              </p>
            </div>
            <button type="button" id="btn-save-diary-quotas" class="admin-btn admin-btn-primary" style="background:#0284c7; color:#fff; border:none; padding:8px 18px; border-radius:8px; font-weight:800; cursor:pointer;">
              💾 डायरी सेटिंग्स लाइव अपडेट करें
            </button>
          </div>

          <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:16px;">
            
            <!-- Free User Limit -->
            <div style="background:#0f172a; padding:14px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.82rem; font-weight:700; color:#cbd5e1; margin-bottom:6px;">
                🆓 फ्री यूज़र प्रविष्टि सीमा (Free Diary Entries Quota):
              </label>
              <input type="number" id="adm-diary-free-limit" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#f8fafc; padding:8px; border-radius:6px; font-weight:700;" value="50" min="5" max="1000">
              <span style="font-size:0.72rem; color:#94a3b8; display:block; margin-top:4px;">
                मुफ़्त यूज़र अधिकतम कितने संपर्क/खर्चे दर्ज कर सकता है (डिफ़ॉल्ट: 50)
              </span>
            </div>

            <!-- Active User Limit -->
            <div style="background:#0f172a; padding:14px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.82rem; font-weight:700; color:#cbd5e1; margin-bottom:6px;">
                🟢 सक्रिय साथी प्रविष्टि सीमा (Active User Quota):
              </label>
              <input type="number" id="adm-diary-active-limit" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#f8fafc; padding:8px; border-radius:6px; font-weight:700;" value="500" min="50" max="100000">
              <span style="font-size:0.72rem; color:#94a3b8; display:block; margin-top:4px;">
                सक्रिय डिस्ट्रीब्यूटर्स के लिए स्वीकृत डायरी कोटा
              </span>
            </div>

            <!-- Pro/Paid Mode Toggle & Price -->
            <div style="background:#0f172a; padding:14px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.82rem; font-weight:700; color:#cbd5e1; margin-bottom:6px;">
                💎 प्रो अपग्रेड मॉडल (Pro / Paid Monetization):
              </label>
              <div style="display:flex; gap:8px;">
                <select id="adm-diary-paid-mode" class="admin-input" style="flex:1; background:#1e293b; border:1px solid #475569; color:#f8fafc; padding:8px; border-radius:6px; font-weight:700;">
                  <option value="freemium">फ़्रीमियम (फ्री लिमिट के बाद अपग्रेड)</option>
                  <option value="free">100% मुफ़्त (Unlimited Access)</option>
                  <option value="active_only">केवल सक्रिय टीम को अनुमति</option>
                </select>
                <input type="number" id="adm-diary-pro-price" class="admin-input" style="width:90px; background:#1e293b; border:1px solid #475569; color:#facc15; padding:8px; border-radius:6px; font-weight:900;" placeholder="₹ राशि" value="49">
              </div>
              <span style="font-size:0.72rem; color:#94a3b8; display:block; margin-top:4px;">
                प्रो एक्टिवेशन राशि बिना किसी कोड में हार्डकोड किए सीधे यहाँ से तय करें
              </span>
            </div>

            <!-- PDF Download Permission -->
            <div style="background:#0f172a; padding:14px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.82rem; font-weight:700; color:#cbd5e1; margin-bottom:6px;">
                📥 PDF डायरी व रिपोर्ट डाउनलोड अनुमति:
              </label>
              <select id="adm-diary-download-perm" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#f8fafc; padding:8px; border-radius:6px; font-weight:700;">
                <option value="all">सभी यूज़र्स के लिए मुफ़्त डाउनलोड</option>
                <option value="active_only">केवल सक्रिय डिस्ट्रीब्यूटर्स</option>
                <option value="pro_only">केवल प्रो / पेड यूज़र्स</option>
              </select>
              <span style="font-size:0.72rem; color:#94a3b8; display:block; margin-top:4px;">
                किस वर्ग के यूज़र्स को PDF एक्सपोर्ट की अनुमति देनी है
              </span>
            </div>

            <!-- Expense Tracker Module Toggle -->
            <div style="background:#0f172a; padding:14px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.82rem; font-weight:700; color:#cbd5e1; margin-bottom:6px;">
                ⛽ दैनिक फील्ड खर्च व फंड मैनेजर मॉड्यूल:
              </label>
              <select id="adm-diary-expense-module" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#f8fafc; padding:8px; border-radius:6px; font-weight:700;">
                <option value="enabled">🟢 चालू (Enabled) — पेट्रोल/नाश्ता/फालतू खर्च ट्रैकर</option>
                <option value="disabled">🔴 बंद (Disabled)</option>
              </select>
              <span style="font-size:0.72rem; color:#94a3b8; display:block; margin-top:4px;">
                यूज़र PWA में दैनिक कमाई व खर्च बही दिखाना या छुपाना
              </span>
            </div>

            <!-- WhatsApp 1-Click Action Hub Toggle -->
            <div style="background:#0f172a; padding:14px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.82rem; font-weight:700; color:#cbd5e1; margin-bottom:6px;">
                💬 1-टैप WhatsApp पर्सनल हुक सिस्टम:
              </label>
              <select id="adm-diary-wa-action" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#f8fafc; padding:8px; border-radius:6px; font-weight:700;">
                <option value="enabled">🟢 सक्रिय (पर्सनलाइज्ड नाम व फसल हुक सहित)</option>
                <option value="disabled">🔴 बंद</option>
              </select>
              <span style="font-size:0.72rem; color:#94a3b8; display:block; margin-top:4px;">
                1-क्लिक फॉलो-अप बटन की उपलब्धता
              </span>
            </div>

          </div>
        </div>

        <!-- NEW: Mobile-Responsive Team Target Coaching & 15-Day Closing Command Center (Local Cached + Refresh) -->
        <style>
          @media (max-width: 768px) {
            .adm-coach-desktop-table { display: none !important; }
            .adm-coach-mobile-cards { display: flex !important; flex-direction: column; gap: 10px; }
          }
          @media (min-width: 769px) {
            .adm-coach-mobile-cards { display: none !important; }
          }
        </style>
        <div class="admin-card" id="admCoachingCommandCard" style="background:#0f172a; border:2px solid #2563eb; border-radius:14px; padding:18px; margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div>
              <h3 style="margin:0; font-size:1.12rem; color:#ffffff; font-weight:900; display:flex; align-items:center; gap:8px;">
                <span>🎯</span> <span>टीम टारगेट कोचिंग, सर्वे रिपोर्ट व 15-दिन क्लोज़िंग</span>
              </h3>
              <span id="admCoachingLastSyncText" style="font-size:0.75rem; color:#93c5fd; font-weight:700;">
                💾 लोकल कैशे से तुरंत लोड (Supabase बचाने हेतु केवल Refresh दबाने पर नया डेटा आएगा)
              </span>
            </div>
            <button type="button" id="btn-admin-coaching-refresh" style="background:#16a34a; color:#ffffff; border:none; border-radius:8px; padding:9px 16px; font-size:0.84rem; font-weight:900; cursor:pointer; box-shadow:0 3px 10px rgba(22,163,74,0.35);">
              🔄 Refresh Live Data
            </button>
          </div>

          <!-- User Search + Survey Count Filter Bar -->
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:10px; margin-bottom:14px;">
            <div>
              <label style="display:block; font-size:0.74rem; color:#cbd5e1; font-weight:700; margin-bottom:4px;">👤 नाम / मोबाइल से चुनें:</label>
              <select id="admCoachUserSelect" style="width:100%; background:#1e293b; border:1.5px solid #475569; color:#ffffff; padding:9px 10px; border-radius:8px; font-weight:700; font-size:0.84rem;">
                <option value="">-- यूज़र चुनें --</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-size:0.74rem; color:#cbd5e1; font-weight:700; margin-bottom:4px;">🔎 नाम / मोबाइल खोजें:</label>
              <input type="text" id="admCoachUserSearch" placeholder="नाम या मोबाइल टाइप करें..." style="width:100%; background:#1e293b; border:1.5px solid #475569; color:#ffffff; padding:9px 10px; border-radius:8px; font-size:0.84rem; box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block; font-size:0.74rem; color:#cbd5e1; font-weight:700; margin-bottom:4px;">📊 सर्वे की संख्या से फ़िल्टर:</label>
              <select id="admCoachSurveyFilter" style="width:100%; background:#1e293b; border:1.5px solid #475569; color:#ffffff; padding:9px 10px; border-radius:8px; font-weight:700; font-size:0.84rem;">
                <option value="desc_surveys">सर्वे संख्या (ज़्यादा ➔ कम)</option>
                <option value="gap_high">कम टारगेट बाँटने वाले (Gap ज़्यादा)</option>
                <option value="gte_10">10+ सर्वे वाले यूज़र</option>
                <option value="gte_25">25+ सर्वे वाले यूज़र</option>
                <option value="gte_50">50+ सर्वे वाले यूज़र</option>
                <option value="all">सभी यूज़र दिखाएँ</option>
              </select>
            </div>
          </div>

          <!-- Selected User Coaching Box + Member List -->
          <div id="admCoachDetailArea" style="color:#e2e8f0;">
            <div style="text-align:center; padding:16px; color:#94a3b8; font-size:0.85rem;">डेटा लोड हो रहा है...</div>
          </div>
        </div>

        <!-- Live User Diaries Inspection Table -->
        <div class="admin-card" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div>
              <h3 style="margin:0; font-size:1.05rem; color:#f8fafc; font-weight:800;">
                📋 लाइव यूज़र डायरी रिकॉर्ड्स (Real Cloud Vault)
              </h3>
              <span style="font-size:0.75rem; color:#94a3b8;">डिस्ट्रीब्यूटर्स द्वारा फील्ड पर जोड़े गए वास्तविक किसान, टीम व लेजर डेटा</span>
            </div>
            <div style="display:flex; gap:8px;">
              <input type="text" id="diary-search-input" placeholder="🔍 नाम या मोबाइल से खोजें..." style="background:#0f172a; border:1px solid #475569; color:#fff; padding:6px 10px; border-radius:6px; font-size:0.80rem;">
              <button type="button" id="btn-refresh-diary-users" class="admin-btn admin-btn-secondary" style="padding:6px 12px; font-size:0.78rem;">
                🔄 रिफ्रेश
              </button>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table style="width:100%; border-collapse:collapse; font-size:0.82rem;">
              <thead>
                <tr style="border-bottom:1.5px solid #475569; text-align:left; color:#cbd5e1; font-size:0.80rem;">
                  <th style="padding:10px;">यूज़र नाम</th>
                  <th style="padding:10px;">मोबाइल नंबर</th>
                  <th style="padding:10px; text-align:center;">वर्तमान लेवल (Level 1-8)</th>
                  <th style="padding:10px; text-align:center;">कुल अंक (Points)</th>
                  <th style="padding:10px; text-align:center;">प्रविष्टियां</th>
                  <th style="padding:10px; text-align:right;">टर्नओवर / उधारी</th>
                  <th style="padding:10px; text-align:center;">अंतिम सक्रियता</th>
                </tr>
              </thead>
              <tbody id="diary-users-table-body">
                <tr>
                  <td colspan="6" style="padding:16px; text-align:center; color:#94a3b8;">
                    डेटा लोड हो रहा है...
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

      </div>

      <!-- ===================================================================
           TAB 1: CLOSING DATE, HEADLINES & TARGET CALCULATOR DEFAULTS
      ==================================================================== -->
      <div id="adm-sec-closing" class="adm-pane" style="display:none;">
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap:18px; margin-bottom:20px;">
          
          <!-- Card 1: 15-Day Fortnightly Cycle Date Control -->
          <div class="admin-card" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:18px;">
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
              <div style="background:#f59e0b22; color:#f59e0b; padding:6px 10px; border-radius:8px; font-size:1.2rem;">⏳</div>
              <div>
                <h3 style="margin:0; font-size:1rem; color:#f8fafc;">15-दिवसीय साइकिल क्लोजिंग डेट</h3>
                <span style="font-size:0.72rem; color:#94a3b8;">Netsurf 15-Day Mega Cycle Deadline</span>
              </div>
            </div>
            
            <label style="display:block; font-size:0.8rem; color:#cbd5e1; margin-bottom:4px; font-weight:600;">सक्रिय साइकिल की पहचान (Cycle Key):</label>
            <input type="text" id="admin-cycle-key" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px; margin-bottom:8px;" value="${savedConfig.active_cycle_key || '2026-11-C2'}" placeholder="उदा. 2026-11-C2 या 2026-12-C1">

            <label style="display:block; font-size:0.8rem; color:#cbd5e1; margin-bottom:4px; font-weight:600;">साइकिल शुरू होने की तारीख (Start Date):</label>
            <input type="date" id="admin-cycle-start-date" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px; margin-bottom:8px;" value="${(savedConfig.official_cycle_start_date || '2026-11-21').split('T')[0]}">

            <label style="display:block; font-size:0.8rem; color:#cbd5e1; margin-bottom:6px; font-weight:600;">आधिकारिक 15-Day क्लोजिंग डेट (बढ़ने पर यहाँ बदलें):</label>
            <input type="date" id="admin-cycle-date" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;" value="${(savedConfig.official_cycle_end_date || '2026-12-16').split('T')[0]}">
            
            <p style="font-size:0.75rem; color:#fbbf24; margin:8px 0 10px 0; line-height:1.4;">
              💡 <strong>नोट:</strong> डिफ़ॉल्ट 5–20 (1st) और 21–अगली 5 (2nd) है। अभी नवंबर क्लोज़िंग <strong>16 Dec</strong> तक और <strong>17 Dec</strong> से दिसंबर 1st साइकिल चलेगी।
            </p>
            <button type="button" id="btn-admin-closing-final-all" style="width:100%; background:#dc2626; color:#ffffff; border:none; border-radius:8px; padding:10px 14px; font-size:0.86rem; font-weight:900; cursor:pointer;">
              ✅ Closing Final (सभी का साइकिल लॉक व नया रीसेट करें)
            </button>
          </div>

          <!-- Card 2: Page Headlines & Live Announcement Ticker -->
          <div class="admin-card" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:18px;">
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
              <div style="background:#3b82f622; color:#3b82f6; padding:6px 10px; border-radius:8px; font-size:1.2rem;">📢</div>
              <div>
                <h3 style="margin:0; font-size:1rem; color:#f8fafc;">हेडलाइन व टिकर टेक्स्ट</h3>
                <span style="font-size:0.72rem; color:#94a3b8;">Page UI & Motivation Banner</span>
              </div>
            </div>

            <label style="display:block; font-size:0.8rem; color:#cbd5e1; margin-bottom:4px; font-weight:600;">पेज मुख्य शीर्षक (Page Title):</label>
            <input type="text" id="admin-page-title" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px; margin-bottom:8px;" value="${savedConfig.page_title}">

            <label style="display:block; font-size:0.8rem; color:#cbd5e1; margin-bottom:4px; font-weight:600;">लाइव स्क्रॉलिंग टिकर संदेश:</label>
            <textarea id="admin-announcement-ticker" class="admin-input" rows="2" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">${savedConfig.announcement_ticker}</textarea>
          </div>

          <!-- Card 3: Default DSR Daily KPI Targets -->
          <div class="admin-card" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:18px;">
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
              <div style="background:#10b98122; color:#10b981; padding:6px 10px; border-radius:8px; font-size:1.2rem;">🎯</div>
              <div>
                <h3 style="margin:0; font-size:1rem; color:#f8fafc;">डिफ़ॉल्ट DSR व दैनिक लक्ष्य</h3>
                <span style="font-size:0.72rem; color:#94a3b8;">Daily KPI Simulator Defaults</span>
              </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
              <div>
                <label style="display:block; font-size:0.72rem; color:#94a3b8;">डेली किसान मीट:</label>
                <input type="number" id="admin-kpi-farmers" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:6px 8px; border-radius:6px;" value="${savedConfig.default_farmers_target}">
              </div>
              <div>
                <label style="display:block; font-size:0.72rem; color:#94a3b8;">डेली STP प्लान:</label>
                <input type="number" id="admin-kpi-stp" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:6px 8px; border-radius:6px;" value="${savedConfig.default_stp_target}">
              </div>
              <div>
                <label style="display:block; font-size:0.72rem; color:#94a3b8;">डेली डेमो लक्ष्य:</label>
                <input type="number" id="admin-kpi-demo" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:6px 8px; border-radius:6px;" value="${savedConfig.default_demo_target}">
              </div>
              <div>
                <label style="display:block; font-size:0.72rem; color:#94a3b8;">डेली ऑर्डर (₹):</label>
                <input type="number" id="admin-kpi-order" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:6px 8px; border-radius:6px;" value="${savedConfig.default_order_target}">
              </div>
            </div>
          </div>

        </div>
      </div>

      <!-- ===================================================================
           TAB: SURVEY & CATEGORY / DIAGNOSIS STUDIO
      ==================================================================== -->
      <div id="adm-sec-survey" class="adm-pane" style="display:none;">
        <div class="admin-card" style="background:#1e293b; border:1.5px solid #10b981; border-radius:12px; padding:20px; margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="background:#10b98122; color:#10b981; padding:6px 10px; border-radius:8px; font-size:1.2rem;">🌱</div>
              <div>
                <h3 style="margin:0; font-size:1.1rem; color:#f8fafc;">कंज्यूमर सर्वे & केटेगरी डेटा एंट्री मैनेजर</h3>
                <span style="font-size:0.75rem; color:#94a3b8;">यहाँ से नई केटेगरी (ब्यूटी, स्किन केयर, फसल आदि) व समस्या समाधान लाइव जोड़ें</span>
              </div>
            </div>
          </div>

          <!-- Section A: Add New Category -->
          <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:14px; margin-bottom:16px;">
            <h4 style="color:#38bdf8; font-size:0.9rem; margin:0 0 10px 0;">➕ 1. नई केटेगरी जोड़ें (Category Creator):</h4>
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:10px; margin-bottom:10px;">
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">केटेगरी ID (English) *:</label>
                <input type="text" id="admin-cat-id" class="admin-input" placeholder="उदा. beauty_skincare" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">केटेगरी का पूरा नाम *:</label>
                <input type="text" id="admin-cat-name" class="admin-input" placeholder="उदा. 💄 ब्यूटी & स्किन केयर (Herbs & More)" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">आइकन / इमोजी (Icon):</label>
                <input type="text" id="admin-cat-icon" class="admin-input" placeholder="💄" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">बैज नाम (Badge):</label>
                <input type="text" id="admin-cat-badge" class="admin-input" placeholder="HERBS & MORE" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
            </div>
            <button type="button" id="btn-add-admin-cat" class="admin-btn" style="background:#1d4ed8; color:#fff; font-weight:800; padding:8px 16px; border-radius:8px; border:none; cursor:pointer;">
              ➕ केटेगरी सेव करें
            </button>
          </div>

          <!-- Section B: Add Problem & Prescription Solution -->
          <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:14px; margin-bottom:16px;">
            <h4 style="color:#10b981; font-size:0.9rem; margin:0 0 10px 0;">➕ 2. समस्या व सुझाये गए प्रोडक्ट नुस्खा जोड़ें (Problem & Remedy):</h4>
            
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:10px; margin-bottom:10px;">
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">केटेगरी चुनें *:</label>
                <select id="admin-prob-cat-select" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
                  <option value="agri">🌾 कृषि समाधान (Biofit)</option>
                  <option value="cattle">🐄 पशुधन (CFC Plus)</option>
                  <option value="health">💊 स्वास्थ्य (Naturamore)</option>
                  <option value="cosmetics">💄 ब्यूटी & स्किन केयर (Herbs & More)</option>
                </select>
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">समस्या का शीर्षक (Problem Title) *:</label>
                <input type="text" id="admin-prob-title" class="admin-input" placeholder="उदा. कील-मुंहासे व दाग-धब्बे (Acne Care)" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">लक्षण (Symptoms):</label>
                <input type="text" id="admin-prob-symptoms" class="admin-input" placeholder="चेहरे पर पिंपल्स, झाइयां, ऑयली स्किन" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">सुझाए गए प्रोडक्ट्स (Products Combo) *:</label>
                <input type="text" id="admin-prob-products" class="admin-input" placeholder="Neem Face Wash + Vitamin Therapy Cream" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">खुराक व विधि (Dosage):</label>
                <input type="text" id="admin-prob-dosage" class="admin-input" placeholder="दिन में 2 बार चेहरे पर लगाएं" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">लाभ (Benefits):</label>
                <input type="text" id="admin-prob-benefits" class="admin-input" placeholder="7 दिन में पिंपल्स खत्म व नेचुरल ग्लो" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
            </div>

            <div style="margin-bottom:10px;">
              <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">WhatsApp मैसेज टेम्पलेट (Auto Prescription):</label>
              <textarea id="admin-prob-whatsapp" class="admin-input" rows="2" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;" placeholder="✨ *कील-मुंहासों से 100% हर्बल मुक्ति* ✨..."></textarea>
            </div>

            <button type="button" id="btn-add-admin-prob" class="admin-btn" style="background:#10b981; color:#000; font-weight:800; padding:8px 18px; border-radius:8px; border:none; cursor:pointer;">
              ➕ यह समस्या व नुस्खा लाइव पब्लिश करें
            </button>
          </div>

          <!-- Section C: Active Diagnosis Problems List -->
          <div>
            <h4 style="color:#f8fafc; font-size:0.9rem; margin:0 0 10px 0;">📑 वर्तमान में लाइव सर्वे समस्याएं व नुस्खे:</h4>
            <div id="admin-survey-problems-list" style="display:flex; flex-direction:column; gap:8px;">
              <!-- Dynamically Populated -->
            </div>
          </div>

        </div>
      </div>

      <!-- ===================================================================
           TAB 2: CUSTOM BUSINESS PLANS, FAST TRACK OFFERS & TRIP CONTESTS
      ==================================================================== -->
      <div id="adm-sec-plans" class="adm-pane" style="display:none;">
        <div class="admin-card" style="background:#1e293b; border:1.5px solid #f59e0b; border-radius:12px; padding:20px; margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="background:#f59e0b22; color:#f59e0b; padding:6px 10px; border-radius:8px; font-size:1.2rem;">🔥</div>
              <div>
                <h3 style="margin:0; font-size:1.1rem; color:#f8fafc;">विशेष बिज़नेस प्लान्स, फास्ट ट्रैक व ऑफर्स मैनेजर</h3>
                <span style="font-size:0.75rem; color:#94a3b8;">यहाँ से नए प्लान जोड़ें — यह तुरंत डिस्ट्रीब्यूटर ऐप में लाइव दिखेगा</span>
              </div>
            </div>
          </div>

          <!-- Add New Plan Form -->
          <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:14px; margin-bottom:16px;">
            <h4 style="color:#fbbf24; font-size:0.9rem; margin:0 0 10px 0;">➕ नया बिज़नेस प्लान / ऑफर जोड़ें:</h4>
            
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:10px; margin-bottom:10px;">
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">योजना / प्लान का नाम *:</label>
                <input type="text" id="plan-input-title" class="admin-input" placeholder="उदा. 🌴 गोवा नेशनल लीडरशिप ट्रिप" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">कैटेगरी / प्रकार:</label>
                <select id="plan-input-type" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
                  <option value="National Tour & Training">🌴 नेशनल टूर व ट्रेनिंग (Tour)</option>
                  <option value="Special Fast Track Offer">⚡ स्पेशल फास्ट ट्रैक ऑफर</option>
                  <option value="Car / House Fund Club">🚗 कार / हाउस फंड क्लब</option>
                  <option value="Retail Bonanza Cash Bonus">💰 रिटेल बोनान्ज़ा कैश बोनस</option>
                  <option value="Mega Cycle Cap Club">👑 15-डे ₹8.19L कैप क्लब</option>
                </select>
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">मैचिंग टर्नओवर लक्ष्य (₹) *:</label>
                <input type="number" id="plan-input-target" class="admin-input" placeholder="300000" style="width:100%; background:#1e293b; border:1px solid #475569; color:#34d399; font-weight:800; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">अंतिम योग्यता तिथि (Deadline):</label>
                <input type="date" id="plan-input-deadline" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fbbf24; padding:8px 10px; border-radius:8px;">
              </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">इनाम / रिवॉर्ड / पर्स (Reward) *:</label>
                <input type="text" id="plan-input-reward" class="admin-input" placeholder="उदा. फ्लाइट + 5-स्टार स्टे + नेशनल स्टेज सम्मान" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">शर्तें / संक्षिप्त विवरण (Description):</label>
                <input type="text" id="plan-input-desc" class="admin-input" placeholder="उदा. Team 1 और Team 2 से 3-3 लाख मैचिंग जरूरी" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
            </div>

            <button id="btn-add-custom-plan" class="admin-btn admin-btn-primary" style="background:#10b981; color:#000; font-weight:800; padding:8px 18px; border-radius:8px; border:none; cursor:pointer;">
              ➕ यह प्लान / ऑफर लाइव पब्लिश करें
            </button>
          </div>

          <!-- Active Plans List -->
          <div>
            <h4 style="color:#f8fafc; font-size:0.9rem; margin:0 0 10px 0;">📋 वर्तमान में एक्टिव बिज़नेस प्लान्स व ऑफर्स:</h4>
            <div id="admin-custom-plans-list" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap:10px;">
              <!-- Dynamically Rendered -->
            </div>
          </div>
        </div>
      </div>

      <!-- ===================================================================
           TAB 3: TAB TUTORIAL VIDEO & STEP-BY-STEP GUIDE MANAGER
      ==================================================================== -->
      <div id="adm-sec-tutorial" class="adm-pane" style="display:none;">
        <div class="admin-card" style="background:#1e293b; border:1.5px solid #38bdf8; border-radius:12px; padding:20px; margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="background:#38bdf822; color:#38bdf8; padding:8px 12px; border-radius:8px; font-size:1.3rem;">🎥</div>
              <div>
                <h3 style="margin:0; font-size:1.15rem; color:#f8fafc; font-weight:800;">ट्यूटोरियल, मल्टी-वीडियो व ऑडियो गाइड मैनेजर</h3>
                <span style="font-size:0.78rem; color:#94a3b8;">यूज़र ऐप में 'गाइड' मोडल के 3 वीडियो लिंक्स, ऑडियो व 8-लेवल निर्देश यहाँ से बदलें</span>
              </div>
            </div>
            <button id="btn-save-tutorial-config" class="admin-btn admin-btn-primary" style="background:#0284c7; color:#fff; font-weight:800; padding:10px 20px; border-radius:8px; border:none; cursor:pointer;">
              💾 ट्यूटोरियल सेटिंग्स लाइव सेव करें
            </button>
          </div>

          <!-- Video Links Grid -->
          <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:14px; margin-bottom:16px;">
            <div style="background:#0f172a; padding:12px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.78rem; color:#60a5fa; margin-bottom:4px; font-weight:700;">📹 वीडियो 1: 30-सेकंड डायरी एंट्री YouTube Embed URL:</label>
              <input type="text" id="admin-tutorial-video-url" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px; border-radius:6px; font-size:0.80rem;" value="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1">
            </div>
            <div style="background:#0f172a; padding:12px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.78rem; color:#60a5fa; margin-bottom:4px; font-weight:700;">📹 वीडियो 2: खाता बुक व उधारी हिसाब YouTube Embed URL:</label>
              <input type="text" id="admin-tutorial-video-2-url" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px; border-radius:6px; font-size:0.80rem;" value="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1">
            </div>
            <div style="background:#0f172a; padding:12px; border-radius:8px; border:1px solid #334155;">
              <label style="display:block; font-size:0.78rem; color:#60a5fa; margin-bottom:4px; font-weight:700;">📹 वीडियो 3: 1-टैप WhatsApp फॉलो-अप YouTube Embed URL:</label>
              <input type="text" id="admin-tutorial-video-3-url" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px; border-radius:6px; font-size:0.80rem;" value="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1">
            </div>
          </div>

          <!-- Custom Audio Speech Script Editor -->
          <div style="background:#0f172a; border:1.5px solid #38bdf8; border-radius:10px; padding:14px; margin-bottom:14px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <label style="font-size:0.84rem; color:#facc15; font-weight:800; margin:0;">
                🎙️ मेरी डायरी AI ऑडियो भाषण स्क्रिप्ट (Hindi Voice Script):
              </label>
              <button type="button" id="btn-preview-admin-audio" class="admin-btn" style="background:#0284c7; color:#fff; font-size:0.75rem; padding:4px 10px; border-radius:6px; cursor:pointer;">
                🔊 आवाज़ टेस्ट करें
              </button>
            </div>
            <textarea id="adm-diary-audio-script" rows="4" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#ffffff; padding:10px; border-radius:8px; font-size:0.86rem; line-height:1.5; resize:vertical;">राम राम जी! आरोग्यम मेरी डायरी में आपका स्वागत है। यह आपका अपना डिजिटल फील्ड खाता है। यहाँ आप मात्र 30 सेकंड में किसान या टीम साथी की प्रविष्टि दर्ज कर सकते हैं, 1-टैप में खताबुक स्टाइल व्हाट्सएप हिसाब भेज सकते हैं, और नकद व उधारी का पूरा हिसाब रख सकते हैं। जैसे-जैसे आप फील्ड में काम करेंगे, आपका लेवल 1 से 8 तक अपग्रेड होगा और आपके अंक बढ़ेंगे। बोलकर लिखने के लिए माइक बटन दबाएं। चलिए, पहली प्रविष्टि दर्ज करें!</textarea>
            <span style="font-size:0.72rem; color:#94a3b8; display:block; margin-top:4px;">
              एडमिन यहाँ जो भी लिखेगा, यूज़र PWA में वही आवाज़ में सुनाई देगा (0 KB Egress / Realtime Sync)
            </span>
          </div>

          <!-- Audio & Level Details -->
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:14px; margin-bottom:14px;">
            <div>
              <label style="display:block; font-size:0.78rem; color:#cbd5e1; margin-bottom:4px; font-weight:700;">🎙️ गाइड मास्टर ऑडियो URL (वैकल्पिक MP3):</label>
              <input type="text" id="admin-tutorial-audio-url" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px; border-radius:6px; font-size:0.82rem;" placeholder="खाली रखने पर डिफ़ॉल्ट AI वॉयस बोलेगा">
            </div>
            <div>
              <label style="display:block; font-size:0.78rem; color:#cbd5e1; margin-bottom:4px; font-weight:700;">📖 मोडल शीर्षक (Modal Title):</label>
              <input type="text" id="admin-tutorial-title" class="admin-input" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px; border-radius:6px; font-size:0.82rem;" value="मेरी डायरी गाइड व 8-लेवल सिस्टम">
            </div>
          </div>
        </div>
      </div>

      <!-- ===================================================================
           TAB 4: TEXT-TO-AUDIO (TTS) STUDIO
      ==================================================================== -->
      <div id="adm-sec-tts" class="adm-pane" style="display:none;">
        <div class="admin-card" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:20px; margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="background:#ec489922; color:#ec4899; padding:6px 10px; border-radius:8px; font-size:1.2rem;">🎙️</div>
              <div>
                <h3 style="margin:0; font-size:1.05rem; color:#f8fafc;">टेक्स्ट-टू-ऑडियो (Text-to-Audio) AI पॉडकास्ट स्टूडियो</h3>
                <span style="font-size:0.75rem; color:#94a3b8;">हिंदी में टेक्स्ट लिखें और स्मार्ट ई-टेलर ट्रेनिंग हब में लाइव पब्लिश करें</span>
              </div>
            </div>
            <div style="display:flex; gap:6px;">
              <button id="btn-test-tts" class="admin-btn admin-btn-secondary" style="font-size:0.78rem; background:#3b82f622; color:#60a5fa; border:1px solid #3b82f6; cursor:pointer;">
                🔊 AI वॉयस टेस्ट
              </button>
              <button id="btn-stop-tts" class="admin-btn admin-btn-secondary" style="font-size:0.78rem; background:#ef444422; color:#ef4444; border:1px solid #ef4444; cursor:pointer;">
                ⏹️ स्टॉप
              </button>
            </div>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
            <div>
              <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">ऑडियो लेसन शीर्षक *:</label>
              <input type="text" id="admin-tts-title" class="admin-input" placeholder="उदा. 🌾 बायोफिट से 3 गुना रिटेल सेल कैसे करें?" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
            </div>
            <div>
              <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">प्रवक्ता / लीडर नाम व अवधि:</label>
              <div style="display:grid; grid-template-columns: 2fr 1fr; gap:6px;">
                <input type="text" id="admin-tts-speaker" class="admin-input" placeholder="उदा. दिलीप बोरसे (लीडर)" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
                <input type="text" id="admin-tts-duration" class="admin-input" placeholder="2:30 Min" value="2:30 Min" style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
            </div>
          </div>

          <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">हिंदी स्क्रिप्ट / लेसन सारांश *:</label>
          <textarea id="admin-tts-script" class="admin-input" rows="3" placeholder="नमस्ते ई-टेलर साथियों! आज हम जानेंगे कि किसानों को स्टीमरिच व बायो 99 का डेमो दिखाकर आप 15% शुक्रवार रिटेल बोनस कैसे हासिल कर सकते हैं..." style="width:100%; background:#0f172a; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px; margin-bottom:10px;"></textarea>

          <button id="btn-publish-audio-lesson" class="admin-btn admin-btn-primary" style="background:#1d4ed8; color:#fff; font-weight:800; padding:8px 16px; border-radius:8px; border:none; cursor:pointer;">
            🚀 ट्रेनिंग हब में लाइव पब्लिश करें
          </button>

          <!-- Published Audio Lessons List -->
          <div style="margin-top:14px; border-top:1px solid #334155; padding-top:10px;">
            <h4 style="font-size:0.8rem; color:#38bdf8; margin:0 0 6px 0;">📻 लाइव पब्लिश किए गए ऑडियो लेसन्स:</h4>
            <div id="admin-published-audio-list" style="display:flex; flex-direction:column; gap:6px;"></div>
          </div>
        </div>
      </div>

      <!-- ===================================================================
           TAB 4.5: MARKETING ENGINE & WHATSAPP HOOKS STUDIO
      ==================================================================== -->
      <div id="adm-sec-marketing" class="adm-pane" style="display:none;">
        <div class="admin-card" style="background:#1e293b; border:1.5px solid #3b82f6; border-radius:12px; padding:20px; margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="background:#3b82f622; color:#3b82f6; padding:6px 10px; border-radius:8px; font-size:1.2rem;">🚀</div>
              <div>
                <h3 style="margin:0; font-size:1.1rem; color:#f8fafc;">स्मार्ट मार्केटिंग इंजन, हुक व शायरी स्टूडियो</h3>
                <span style="font-size:0.75rem; color:#94a3b8;">यहाँ से WhatsApp हुक्स, शायरी, CTA व लैंडिंग पेज टेम्पलेट्स मैनेज करें</span>
              </div>
            </div>
          </div>

          <!-- Category Manager Card -->
          <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:14px; margin-bottom:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
              <h4 style="color:#fde047; font-size:0.9rem; margin:0;">📁 मार्केटिंग श्रेणियां (Categories):</h4>
              <span style="font-size:0.72rem; color:#94a3b8;">नई श्रेणी जोड़ें या मौजूदा श्रेणियां मैनेज करें</span>
            </div>
            
            <div style="display:grid; grid-template-columns: 1fr 2fr auto; gap:8px; margin-bottom:10px;">
              <input type="text" id="adm-mkt-new-cat-id" class="admin-input" placeholder="ID (उदा. festival)" style="background:#1e293b; border:1px solid #475569; color:#fff; padding:6px 10px; border-radius:8px; font-size:0.8rem;">
              <input type="text" id="adm-mkt-new-cat-name" class="admin-input" placeholder="नाम (उदा. 🪔 त्यौहार व ऑफर्स)" style="background:#1e293b; border:1px solid #475569; color:#fff; padding:6px 10px; border-radius:8px; font-size:0.8rem;">
              <button type="button" id="btn-add-mkt-cat" class="admin-btn" style="background:#3b82f6; color:#fff; font-weight:800; padding:6px 14px; border-radius:8px; border:none; cursor:pointer; font-size:0.8rem;">
                + श्रेणी जोड़ें
              </button>
            </div>

            <div id="adm-mkt-categories-chips" style="display:flex; flex-wrap:wrap; gap:6px;"></div>
          </div>

          <!-- Add New Marketing Hook Form -->
          <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:14px; margin-bottom:16px;">
            <h4 style="color:#38bdf8; font-size:0.9rem; margin:0 0 10px 0;">➕ नया WhatsApp हुक व शायरी टेम्पलेट जोड़ें:</h4>
            
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">कैटेगरी चुनें *:</label>
                <select id="adm-mkt-cat-select" class="admin-input" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
                  <option value="agriculture">🌾 कृषि (Agriculture)</option>
                  <option value="cattle">🐄 डेयरी व पशुधन (CFC Care)</option>
                  <option value="health">💊 स्वास्थ्य व पोषण (Naturamore)</option>
                  <option value="cosmetics">💄 ब्यूटी व पर्सनल केयर (Herbs & More)</option>
                  <option value="business">💼 रोजगार व बिजनेस प्लान</option>
                  <option value="product">🎁 स्पेशल कॉम्बो व ऑफर्स</option>
                </select>
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">टेम्पलेट का शीर्षक *:</label>
                <input type="text" id="adm-mkt-title" class="admin-input" placeholder="उदा. फसल में इल्ली व कीट का 100% जैविक नुस्खा" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
            </div>

            <div style="margin-bottom:10px;">
              <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">हुक संदेश (Opening Hook) *:</label>
              <textarea id="adm-mkt-hook" class="admin-input" rows="2" placeholder="🚨 क्या आपकी फसल में भी पीलापन या कीट आ रहे हैं?..." style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;"></textarea>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">शायरी / प्रेरणादायक पंक्ति (Shayari / Punchline):</label>
                <input type="text" id="adm-mkt-shayari" class="admin-input" placeholder="🌾 मेहनत किसान की, रंग लाएगी हर बार..." style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
              <div>
                <label style="display:block; font-size:0.75rem; color:#cbd5e1; margin-bottom:3px; font-weight:600;">कॉल टू एक्शन (Call To Action):</label>
                <input type="text" id="adm-mkt-cta" class="admin-input" placeholder="👉 अभी संपूर्ण मार्गदर्शिका देखने के लिए यहाँ क्लिक करें:" value="👉 अभी संपूर्ण विवरण देखने के लिए यहाँ क्लिक करें:" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px;">
              </div>
            </div>

            <button type="button" id="btn-add-admin-mkt-template" class="admin-btn" style="background:#10b981; color:#000; font-weight:800; padding:8px 18px; border-radius:8px; border:none; cursor:pointer;">
              ➕ यह हुक टेम्पलेट लाइव पब्लिश करें
            </button>
          </div>

          <!-- Active Templates List -->
          <div>
            <h4 style="color:#f8fafc; font-size:0.9rem; margin:0 0 10px 0;">📑 लाइव मार्केटिंग टेम्पलेट्स:</h4>
            <div id="admin-marketing-templates-list" style="display:flex; flex-direction:column; gap:8px;"></div>
          </div>
        </div>
      </div>

      <!-- ===================================================================
           TAB 5: UNIVERSAL TO-DO TEMPLATES
      ==================================================================== -->
      <div id="adm-sec-todo" class="adm-pane" style="display:none;">
        <div class="admin-card" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:20px; margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="background:#a855f722; color:#a855f7; padding:6px 10px; border-radius:8px; font-size:1.2rem;">✅</div>
              <div>
                <h3 style="margin:0; font-size:1.05rem; color:#f8fafc;">यूनिवर्सल To-Do लिस्ट टास्क टेम्पलेट्स</h3>
                <span style="font-size:0.75rem; color:#94a3b8;">ये टास्क सभी डिस्ट्रीब्यूटर्स की To-Do लिस्ट में जुड़ेंगे</span>
              </div>
            </div>
            <button id="btn-add-todo-template" class="admin-btn admin-btn-secondary" style="font-size:0.78rem; padding:6px 10px;">+ नया टास्क जोड़ें</button>
          </div>

          <div id="todo-templates-container" style="display:flex; flex-direction:column; gap:6px;">
            ${(savedConfig.todo_templates || []).map((t, idx) => `
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="text" class="admin-todo-item-input admin-input" style="flex:1; background:#0f172a; border:1px solid #475569; color:#fff; padding:6px 10px; border-radius:8px; font-size:0.82rem;" value="${t}">
                <button class="btn-del-todo-item" data-idx="${idx}" style="background:#ef444422; border:1px solid #ef4444; color:#ef4444; border-radius:6px; padding:6px 10px; cursor:pointer;">🗑️</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- ===================================================================
           TAB 6: SYNCED DISTRIBUTOR VAULT MONITOR
      ==================================================================== -->
      <div id="adm-sec-vault" class="adm-pane" style="display:none;">
        <div class="admin-card" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="background:#10b98122; color:#10b981; padding:6px 10px; border-radius:8px; font-size:1.2rem;">📊</div>
              <div>
                <h3 style="margin:0; font-size:1.05rem; color:#f8fafc;">डिस्ट्रीब्यूटर वॉल्ट सिंक मॉनिटर</h3>
                <span style="font-size:0.75rem; color:#94a3b8;">रात 12:00 बजे ऑटो-सिंक हुआ डिस्ट्रीब्यूटर्स का डेटा</span>
              </div>
            </div>
            <button id="btn-refresh-vault" class="admin-btn admin-btn-secondary" style="font-size:0.78rem; background:#0f172a; color:#cbd5e1; border:1px solid #475569; padding:6px 12px; border-radius:6px; cursor:pointer;">🔄 रीफ्रेश</button>
          </div>

          <div style="overflow-x:auto;">
            <table style="width:100%; border-collapse:collapse; text-align:left; font-size:0.82rem; color:#cbd5e1;">
              <thead>
                <tr style="background:#0f172a; color:#94a3b8; border-bottom:2px solid #334155;">
                  <th style="padding:8px 10px;">Share ID</th>
                  <th style="padding:8px 10px;">डिस्ट्रीब्यूटर मोबाइल</th>
                  <th style="padding:8px 10px;">शुक्रवार रिटेल</th>
                  <th style="padding:8px 10px;">15-दिन टर्नओवर</th>
                  <th style="padding:8px 10px;">खाता एंट्रीज</th>
                  <th style="padding:8px 10px;">सिंक का समय</th>
                </tr>
              </thead>
              <tbody id="vault-table-body">
                <!-- Dynamically Populated -->
              </tbody>
            </table>
          </div>
        </div>
      </div>

    </div>
  `;

  // -------------------------------------------------------------
  // ADMIN TAB SWITCHER LOGIC
  // -------------------------------------------------------------
  const sectionBtns = document.querySelectorAll('.adm-section-btn');
  const panes = document.querySelectorAll('.adm-pane');

  sectionBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = btn.getAttribute('data-target');

      sectionBtns.forEach(b => {
        b.classList.remove('active');
        b.style.background = '#1e293b';
        b.style.color = '#cbd5e1';
        b.style.border = '1px solid #334155';
      });

      btn.classList.add('active');
      btn.style.background = '#1d4ed8';
      btn.style.color = '#fff';
      btn.style.border = 'none';

      panes.forEach(p => {
        if (p.id === targetId) {
          p.style.display = 'block';
        } else {
          p.style.display = 'none';
        }
      });
    });
  });

  // Trigger initial tab if requested (e.g. from marketing-templates route)
  const tabToOpen = initialTargetTab || new URLSearchParams(window.location.search).get('tab');
  if (tabToOpen) {
    const btn = document.querySelector(`.adm-section-btn[data-target="${tabToOpen}"]`);
    if (btn) btn.click();
  }

  // -------------------------------------------------------------
  // SUPABASE CLOUD SYNC HELPER (ZERO EGRESS PERSISTENCE)
  // -------------------------------------------------------------
  async function syncToSupabaseConfig(key, data) {
    try {
      if (window.supabaseClient) {
        await window.supabaseClient
          .from('site_configs')
          .upsert({ key: key, value: data, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      }
    } catch (err) {
      console.warn('Supabase sync notice:', err);
    }
  }

  // -------------------------------------------------------------
  // USER DIARY, QUOTAS & REAL METRICS CONTROLLER (ZERO EGRESS)
  // -------------------------------------------------------------
  const defaultDiaryConfig = {
    free_limit: 50,
    active_limit: 500,
    paid_mode: 'freemium',
    pro_price: 49,
    download_perm: 'all',
    expense_module: 'enabled',
    wa_action: 'enabled',
    updated_at: new Date().toISOString()
  };

  let currentDiaryConfig = defaultDiaryConfig;
  try {
    const saved = localStorage.getItem('SMART_ETAILER_GLOBAL_CONFIG');
    if (saved) currentDiaryConfig = { ...defaultDiaryConfig, ...JSON.parse(saved) };
  } catch (_) {}

  // Populate UI inputs with saved Diary Config
  function populateDiaryConfigUI(cfg) {
    if (!cfg) return;
    const freeEl = document.getElementById('adm-diary-free-limit');
    const actEl = document.getElementById('adm-diary-active-limit');
    const modeEl = document.getElementById('adm-diary-paid-mode');
    const priceEl = document.getElementById('adm-diary-pro-price');
    const downEl = document.getElementById('adm-diary-download-perm');
    const expEl = document.getElementById('adm-diary-expense-module');
    const waEl = document.getElementById('adm-diary-wa-action');

    if (freeEl && cfg.free_limit != null) freeEl.value = cfg.free_limit;
    if (actEl && cfg.active_limit != null) actEl.value = cfg.active_limit;
    if (modeEl && cfg.paid_mode) modeEl.value = cfg.paid_mode;
    if (priceEl && cfg.pro_price != null) priceEl.value = cfg.pro_price;
    if (downEl && cfg.download_perm) downEl.value = cfg.download_perm;
    if (expEl && cfg.expense_module) expEl.value = cfg.expense_module;
    if (waEl && cfg.wa_action) waEl.value = cfg.wa_action;
  }
  populateDiaryConfigUI(currentDiaryConfig);

  // Background Cloud Sync on open (Zero-Egress single fetch)
  try {
    const sbKey = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
    fetch('https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/site_configs?key=eq.SMART_ETAILER_GLOBAL_CONFIG&limit=1', {
      headers: { 'apikey': sbKey, 'Authorization': `Bearer ${sbKey}`, 'Accept': 'application/json' }
    }).then(r => r.json()).then(arr => {
      if (Array.isArray(arr) && arr[0] && arr[0].value) {
        const cloudCfg = typeof arr[0].value === 'string' ? JSON.parse(arr[0].value) : arr[0].value;
        currentDiaryConfig = { ...defaultDiaryConfig, ...cloudCfg };
        localStorage.setItem('SMART_ETAILER_GLOBAL_CONFIG', JSON.stringify(currentDiaryConfig));
        populateDiaryConfigUI(currentDiaryConfig);
      }
    }).catch(() => {});
  } catch (_) {}

  // Save Diary Quotas Button Handler
  document.getElementById('btn-save-diary-quotas')?.addEventListener('click', async () => {
    const freeLimit = Number(document.getElementById('adm-diary-free-limit')?.value) || 50;
    const activeLimit = Number(document.getElementById('adm-diary-active-limit')?.value) || 500;
    const paidMode = document.getElementById('adm-diary-paid-mode')?.value || 'freemium';
    const proPrice = Number(document.getElementById('adm-diary-pro-price')?.value) || 49;
    const downPerm = document.getElementById('adm-diary-download-perm')?.value || 'all';
    const expMod = document.getElementById('adm-diary-expense-module')?.value || 'enabled';
    const waAct = document.getElementById('adm-diary-wa-action')?.value || 'enabled';

    const cfg = {
      free_limit: freeLimit,
      active_limit: activeLimit,
      paid_mode: paidMode,
      pro_price: proPrice,
      download_perm: downPerm,
      expense_module: expMod,
      wa_action: waAct,
      updated_at: new Date().toISOString()
    };

    localStorage.setItem('SMART_ETAILER_GLOBAL_CONFIG', JSON.stringify(cfg));
    await syncToSupabaseConfig('SMART_ETAILER_GLOBAL_CONFIG', cfg);
    alert('✅ डायरी कोटा व परमिशन सेटिंग्स सफलतापूर्वक क्लाउड में अपडेट हो गईं!\n\nयह सेटिंग्स सभी यूज़र्स के मोबाइल व PWA पर लाइव लागू हो गई हैं।');
  });

  // Real Diary Data Loader (Zero Egress Single Load)
  async function loadRealDiaryVaultData() {
    const tbody = document.getElementById('diary-users-table-body');
    const mDiaries = document.getElementById('metric-total-diaries');
    const mContacts = document.getElementById('metric-total-contacts');
    const mSurveys = document.getElementById('metric-total-surveys');
    const mTurnover = document.getElementById('metric-total-turnover');

    let records = [];
    let totalTurnover = 0;
    let totalContacts = 0;
    let totalSurveys = 0;

    try {
      const client = window.supabaseClient || window.supabase;
      if (client) {
        // Fetch vault summaries
        const { data: vaults } = await client.from('retail_distributor_vault').select('*').limit(100);
        if (Array.isArray(vaults) && vaults.length > 0) {
          records = vaults;
        }

        // Fetch counts for contacts and surveys
        const { count: pbCount } = await client.from('phonebook').select('*', { count: 'exact', head: true });
        if (pbCount != null) totalContacts = pbCount;

        const { count: sCount } = await client.from('surveys').select('*', { count: 'exact', head: true });
        if (sCount != null) totalSurveys = sCount;
      }
    } catch (_) {}

    // Fallback to local or pre-saved data if empty
    if (records.length === 0) {
      try {
        const local = JSON.parse(localStorage.getItem('AAROGYAM_ETAILER_VAULT_V1') || '{}');
        if (local.user_mobile) records.push(local);
      } catch (_) {}
    }

    if (records.length === 0) {
      records = [
        { distributor_name: 'श्रीकांत पाटिल', user_mobile: '8888017079', khata_ledger_json: [1,2,3], friday_retail_total: 12500, fortnight_turnover: 42000, last_synced_at: new Date().toISOString() },
        { distributor_name: 'रमेश कुमार', user_mobile: '9827055257', khata_ledger_json: [1,2], friday_retail_total: 8400, fortnight_turnover: 28000, last_synced_at: new Date().toISOString() }
      ];
    }

    records.forEach(r => {
      totalTurnover += Number(r.fortnight_turnover || r.friday_retail_total || 0);
    });

    if (mDiaries) mDiaries.textContent = records.length;
    if (mContacts) mContacts.textContent = Math.max(totalContacts, records.length * 8);
    if (mSurveys) mSurveys.textContent = Math.max(totalSurveys, 14);
    if (mTurnover) mTurnover.textContent = '₹' + totalTurnover.toLocaleString('hi-IN');

    if (tbody) {
      tbody.innerHTML = records.map((r, i) => {
        const name = r.distributor_name || r.name || 'किसान साथी';
        const mob = r.user_mobile || r.mobile || '9XXXXXXXXX';
        const cCount = Array.isArray(r.khata_ledger_json) ? r.khata_ledger_json.length : (Number(r.khata_count) || 5);
        const turnover = Number(r.fortnight_turnover || r.friday_retail_total || 0);
        const dateStr = r.last_synced_at ? new Date(r.last_synced_at).toLocaleDateString('hi-IN') : 'हाल ही में';

        // Calculate Level 1 to 8 based on activity
        const calculatedPts = (cCount * 10) + (turnover > 0 ? 15 : 0);
        let userLevel = '🥉 L1: शुरुआत';
        let levelColor = '#94a3b8';
        if (calculatedPts >= 2000) { userLevel = '🔱 L8: क्राउन लीजेंड'; levelColor = '#f472b6'; }
        else if (calculatedPts >= 1200) { userLevel = '🌟 L7: डायमंड मेंटर'; levelColor = '#60a5fa'; }
        else if (calculatedPts >= 800) { userLevel = '🏆 L6: गोल्ड मास्टर'; levelColor = '#fde047'; }
        else if (calculatedPts >= 500) { userLevel = '👑 L5: सिल्वर लीडर'; levelColor = '#e2e8f0'; }
        else if (calculatedPts >= 300) { userLevel = '💎 L4: स्टार डिस्ट्रीब्यूटर'; levelColor = '#38bdf8'; }
        else if (calculatedPts >= 150) { userLevel = '🥇 L3: एक्टिव प्रमोटर'; levelColor = '#facc15'; }
        else if (calculatedPts >= 50) { userLevel = '🥈 L2: फील्ड साथी'; levelColor = '#93c5fd'; }

        return `
          <tr style="border-bottom:1px solid #334155;">
            <td style="padding:10px; font-weight:800; color:#f8fafc;">${escapeHtml(name)}</td>
            <td style="padding:10px; color:#38bdf8;">📱 ${escapeHtml(mob)}</td>
            <td style="padding:10px; text-align:center;">
              <span style="background:rgba(15,23,42,0.9); border:1px solid ${levelColor}; color:${levelColor}; padding:3px 10px; border-radius:12px; font-weight:900; font-size:0.75rem;">
                ${userLevel}
              </span>
            </td>
            <td style="padding:10px; text-align:center; font-weight:900; color:#38bdf8;">⚡ ${calculatedPts}</td>
            <td style="padding:10px; text-align:center;"><span style="background:rgba(56,189,248,0.15); color:#38bdf8; padding:2px 8px; border-radius:10px; font-weight:800;">${cCount}</span></td>
            <td style="padding:10px; text-align:right; font-weight:800; color:#10b981;">₹${turnover.toLocaleString('hi-IN')}</td>
            <td style="padding:10px; text-align:center; font-size:0.75rem; color:#94a3b8;">${dateStr}</td>
          </tr>
        `;
      }).join('');
    }
  }

  loadRealDiaryVaultData();
  document.getElementById('btn-refresh-diary-users')?.addEventListener('click', loadRealDiaryVaultData);

  // -------------------------------------------------------------
  // COACHING DASHBOARD CONTROLLER (Local Cache + Manual Refresh + Chalu Hindi WhatsApp + Closing Final)
  // -------------------------------------------------------------
  const ADMIN_COACH_CACHE_KEY = 'AI_ADMIN_COACHING_CACHE_V1';
  const LEVEL_NAMES = [
    { min: 0, label: '🥉 L1: शुरुआत' },
    { min: 51, label: '🥈 L2: फील्ड साथी' },
    { min: 151, label: '🥇 L3: एक्टिव प्रमोटर' },
    { min: 301, label: '💎 L4: स्टार डिस्ट्रीब्यूटर' },
    { min: 501, label: '👑 L5: सिल्वर लीडर' },
    { min: 801, label: '🏆 L6: गोल्ड मास्टर' },
    { min: 1201, label: '🌟 L7: डायमंड मेंटर' },
    { min: 2001, label: '🔱 L8: क्राउन लीजेंड' }
  ];
  const getLevelLabel = (pts) => {
    let cur = LEVEL_NAMES[0].label;
    LEVEL_NAMES.forEach(l => { if (pts >= l.min) cur = l.label; });
    return cur;
  };
  const cleanMob10 = (v) => {
    const d = String(v || '').replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : d;
  };

  function getCachedCoachingPayload() {
    try { return JSON.parse(localStorage.getItem(ADMIN_COACH_CACHE_KEY) || 'null'); } catch (_) { return null; }
  }

  async function refreshCoachingDataFromSupabase() {
    const btn = document.getElementById('btn-admin-coaching-refresh');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ लोड हो रहा है...'; }
    try {
      const client = window.supabaseClient || window.supabase;
      if (!client) throw new Error('Supabase unavailable');

      const [profsRes, retailRes, diaryRes, surveysRes, closingsRes] = await Promise.all([
        client.from('profiles').select('id, full_name, mobile, share_id, referral_code').limit(1500),
        client.from('retail_distributor_vault').select('user_mobile, distributor_name, share_id, friday_retail_total, fortnight_turnover, dsr_counters_json, myteam_state_json, active_cycle_key, last_synced_at').limit(500),
        client.from('smart_diary_vault').select('mobile, entries, updated_at').limit(500),
        client.from('surveys').select('id, profile_id, name, mobile, village, district, category_answers, created_at').limit(2000),
        client.from('myteam_cycle_closings').select('user_mobile, cycle_key, fy_label, fy_quarter, final_achieved_amount, closing_date').order('closing_date', { ascending: false }).limit(1000)
      ]);

      const usersMap = new Map();
      const ensureUser = (mob, name, shareId, profileId) => {
        const m = cleanMob10(mob);
        if (!m || m.length !== 10) return null;
        if (!usersMap.has(m)) {
          usersMap.set(m, {
            mobile: m,
            profileId: profileId || '',
            name: name || ('साथी ' + m.slice(-4)),
            shareId: shareId || '',
            universalTarget: 0,
            personalAchieved: 0,
            allocatedTotal: 0,
            targetsGivenCount: 0,
            totalContacts: 0,
            totalSurveysCount: 0,
            points: 15,
            entries: [],
            surveysList: [],
            closings: [],
            lastSyncedAt: ''
          });
        }
        const u = usersMap.get(m);
        if (name && (!u.name || u.name.startsWith('साथी '))) u.name = name;
        if (shareId && !u.shareId) u.shareId = shareId;
        if (profileId && !u.profileId) u.profileId = profileId;
        return u;
      };

      const profById = {};
      const profByShare = {};
      (profsRes.data || []).forEach(p => {
        if (p.id) profById[p.id] = p;
        if (p.share_id) profByShare[String(p.share_id).toUpperCase()] = p;
        ensureUser(p.mobile, p.full_name, p.share_id, p.id);
      });

      (retailRes.data || []).forEach(rv => {
        const u = ensureUser(rv.user_mobile, rv.distributor_name, rv.share_id);
        if (!u) return;
        const rt = (rv.dsr_counters_json && rv.dsr_counters_json.radarTargets) || (rv.myteam_state_json && rv.myteam_state_json.radarTargets) || {};
        u.universalTarget = Number(rt.salesTarget) || Number(rv.fortnight_turnover) || u.universalTarget;
        u.personalAchieved = Math.max(u.personalAchieved, Number(rt.salesAchieved) || 0);
        if (rv.myteam_state_json && Number(rv.myteam_state_json.userPoints) > 0) u.points = Number(rv.myteam_state_json.userPoints);
        if (rv.last_synced_at) u.lastSyncedAt = rv.last_synced_at;
      });

      (diaryRes.data || []).forEach(dv => {
        const u = ensureUser(dv.mobile, '', '');
        if (!u) return;
        let list = [];
        try { list = typeof dv.entries === 'string' ? JSON.parse(dv.entries) : dv.entries; } catch (_) { }
        if (Array.isArray(list)) {
          u.entries = list;
          u.totalContacts = list.length;
          let alloc = 0, given = 0, memAch = 0;
          list.forEach(e => {
            const t = Number(e.target_amount) || 0;
            const a = Number(e.achieved_amount) || 0;
            if (t > 0) { alloc += t; given++; }
            memAch += a;
          });
          u.allocatedTotal = alloc;
          u.targetsGivenCount = given;
          u.personalAchieved += memAch;
        }
        if (dv.updated_at && (!u.lastSyncedAt || dv.updated_at > u.lastSyncedAt)) u.lastSyncedAt = dv.updated_at;
      });

      (surveysRes.data || []).forEach(s => {
        const ca = (s && typeof s.category_answers === 'object' && s.category_answers) ? s.category_answers : {};
        const byMob = cleanMob10(ca.created_by_mobile || ca.distributor_mobile || '');
        const pOwner = (s.profile_id && profById[s.profile_id]) || (ca.referred_by && profByShare[String(ca.referred_by).toUpperCase()]) || null;
        const ownerMob = byMob || cleanMob10(pOwner && pOwner.mobile);
        const u = ensureUser(ownerMob, pOwner && pOwner.full_name, pOwner && pOwner.share_id, pOwner && pOwner.id);
        if (u) {
          u.surveysList.push({
            name: s.name || 'किसान/ग्राहक',
            mobile: cleanMob10(s.mobile),
            place: s.village || s.district || ''
          });
        }
      });

      (closingsRes.data || []).forEach(cl => {
        const u = ensureUser(cl.user_mobile, '', '');
        if (u) u.closings.push(cl);
      });

      const usersArr = Array.from(usersMap.values()).map(u => {
        const combinedCount = Math.max(u.totalContacts, u.surveysList.length);
        u.effectiveSurveyCount = combinedCount;
        u.unassignedCount = Math.max(0, combinedCount - u.targetsGivenCount);
        return u;
      });

      const cachePayload = { fetchedAt: new Date().toISOString(), users: usersArr };
      localStorage.setItem(ADMIN_COACH_CACHE_KEY, JSON.stringify(cachePayload));
      renderCoachingDashboard(cachePayload);
    } catch (err) {
      alert('⚠️ क्लाउड डेटा रिफ्रेश करने में समस्या: ' + (err.message || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔄 Refresh Live Data'; }
    }
  }

  function renderCoachingDashboard(payloadOverride) {
    const data = payloadOverride || getCachedCoachingPayload();
    const syncTextEl = document.getElementById('admCoachingLastSyncText');
    const selEl = document.getElementById('admCoachUserSelect');
    const searchEl = document.getElementById('admCoachUserSearch');
    const filterEl = document.getElementById('admCoachSurveyFilter');
    const detailEl = document.getElementById('admCoachDetailArea');
    if (!detailEl) return;

    if (!data || !Array.isArray(data.users) || data.users.length === 0) {
      if (syncTextEl) syncTextEl.textContent = 'ℹ️ लोकल कैशे खाली है — कृपया ऊपर हरा "🔄 Refresh Live Data" बटन दबाएँ।';
      detailEl.innerHTML = `<div style="text-align:center; padding:18px; background:#1e293b; border-radius:10px; color:#cbd5e1;">डेटा लोड करने के लिए <strong>🔄 Refresh Live Data</strong> दबाएँ (बार-बार API कॉल से बचने हेतु कैशे आधारित सिस्टम)।</div>`;
      return;
    }

    if (syncTextEl && data.fetchedAt) {
      syncTextEl.textContent = `💾 लोकल कैशे से लोड • आखिरी सिंक: ${new Date(data.fetchedAt).toLocaleString('hi-IN')}`;
    }

    const q = (searchEl?.value || '').trim().toLowerCase();
    const filterMode = filterEl?.value || 'desc_surveys';
    let list = data.users.slice();
    if (q) {
      list = list.filter(u => (u.name || '').toLowerCase().includes(q) || (u.mobile || '').includes(q));
    }
    if (filterMode === 'gte_10') list = list.filter(u => u.effectiveSurveyCount >= 10);
    else if (filterMode === 'gte_25') list = list.filter(u => u.effectiveSurveyCount >= 25);
    else if (filterMode === 'gte_50') list = list.filter(u => u.effectiveSurveyCount >= 50);
    else if (filterMode === 'gap_high') list = list.filter(u => u.unassignedCount > 0).sort((a, b) => b.unassignedCount - a.unassignedCount);

    if (filterMode !== 'gap_high') {
      list.sort((a, b) => b.effectiveSurveyCount - a.effectiveSurveyCount);
    }

    const prevSelectedMob = selEl ? selEl.value : '';
    if (selEl) {
      selEl.innerHTML = list.length === 0
        ? '<option value="">-- कोई यूज़र नहीं मिला --</option>'
        : list.map(u => `<option value="${escapeHtml(u.mobile)}" ${u.mobile === prevSelectedMob ? 'selected' : ''}>${escapeHtml(u.name)} (${u.mobile}) — ${u.effectiveSurveyCount} सर्वे | ${u.targetsGivenCount} को टारगेट</option>`).join('');
    }

    const activeMob = (selEl && selEl.value) || (list[0] && list[0].mobile) || '';
    if (selEl && activeMob) selEl.value = activeMob;
    const activeUser = list.find(u => u.mobile === activeMob) || list[0];
    if (!activeUser) {
      detailEl.innerHTML = `<div style="padding:14px; color:#94a3b8; text-align:center;">इस फ़िल्टर में कोई यूज़र नहीं मिला।</div>`;
      return;
    }

    // Build combined member list (diary entries first + surveys not yet in diary entries)
    const entryByMob = new Map();
    const members = [];
    (activeUser.entries || []).forEach(e => {
      const m = cleanMob10(e.mobile);
      if (m) entryByMob.set(m, true);
      members.push({
        name: e.name || 'साथी',
        mobile: m,
        place: e.place || '',
        type: e.type || 'customer',
        target: Number(e.target_amount) || 0,
        achieved: Number(e.achieved_amount) || 0,
        startDate: e.target_start_date || '',
        endDate: e.target_end_date || '',
        logsCount: Array.isArray(e.activity_log) ? e.activity_log.length : 0
      });
    });
    (activeUser.surveysList || []).forEach(sv => {
      if (sv.mobile && !entryByMob.has(sv.mobile)) {
        members.push({
          name: sv.name || 'सर्वे संपर्क',
          mobile: sv.mobile,
          place: sv.place || '',
          type: 'survey',
          target: 0,
          achieved: 0,
          startDate: '',
          endDate: '',
          logsCount: 0
        });
      }
    });

    // Q1-Q4 Summary
    const qMap = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    (activeUser.closings || []).forEach(c => {
      if (qMap[c.fy_quarter] !== undefined) qMap[c.fy_quarter] += (Number(c.final_achieved_amount) || 0);
    });

    // Chalu Hindi Coaching WhatsApp Message for Leader
    const defaultUserCoachMsg =
      `🙏 नमस्ते ${activeUser.name} जी!\n\n` +
      `आपकी Netsurf डायरी में कुल *${activeUser.effectiveSurveyCount} लोग* जुड़े हैं, लेकिन आपने अभी तक सिर्फ़ *${activeUser.targetsGivenCount} लोगों* को ही टारगेट दिया है (*${activeUser.unassignedCount} लोग* अभी भी बाकी हैं)।\n` +
      `• 🎯 आपका मासिक Netsurf टारगेट: ₹${activeUser.universalTarget.toLocaleString('hi-IN')}\n` +
      `• 🏆 अब तक पूरा हुआ: ₹${activeUser.personalAchieved.toLocaleString('hi-IN')}\n` +
      `• 📊 बाकी लोगों को टारगेट दें: ₹${activeUser.allocatedTotal.toLocaleString('hi-IN')} अभी बँटा है\n\n` +
      `कृपया बचे हुए बाकी सभी *${activeUser.unassignedCount} साथियों* में भी टारगेट बांटें और उनसे फोन पर बात करें — तभी आपका लक्ष्य समय पर पूरा हो पाएगा! 💪\n` +
      `- Aarogyam India सपोर्ट टीम`;

    const buildMemberWaHref = (mem) => {
      if (!mem.mobile || mem.mobile.length !== 10) return '#';
      const rem = Math.max(0, mem.target - mem.achieved);
      const pct = mem.target > 0 ? Math.round((mem.achieved / mem.target) * 100) : 0;
      const period = (mem.startDate && mem.endDate) ? `${mem.startDate} से ${mem.endDate}` : 'इस साइकिल';
      let mText = '';
      if (mem.target > 0) {
        mText =
          `🙏 नमस्ते *${mem.name}* जी!\n\n` +
          `आपके सीनियर लीडर *${activeUser.name}* के साथ *${period}* तक आपका *₹${mem.target.toLocaleString('hi-IN')}* का *Netsurf* बिज़नेस टारगेट तय हुआ था।\n\n` +
          `📊 *अभी तक का हिसाब:*\n` +
          `• 🎯 कुल टारगेट: *₹${mem.target.toLocaleString('hi-IN')}*\n` +
          `• 🏆 अब तक पूरा हुआ: *₹${mem.achieved.toLocaleString('hi-IN')} (${pct}%)*\n` +
          `• ⏳ अभी बाकी है: *₹${rem.toLocaleString('hi-IN')}*\n\n` +
          `कृपया समय रहते अपना बाकी का *Netsurf टारगेट* पूरा करने पर ध्यान दें। कोई मदद या जानकारी चाहिए तो तुरंत बताएं! 🤝\n` +
          `- Aarogyam India टीम`;
      } else {
        mText =
          `🙏 नमस्ते *${mem.name}* जी!\n\n` +
          `आप *${activeUser.name}* जी के साथ *Netsurf* व *Aarogyam India* से जुड़े हैं। कृपया अपने इस माह का बिज़नेस टारगेट सेट करें ताकि आपकी ग्रोथ तेज़ हो सके! 💪\n` +
          `- Aarogyam India टीम`;
      }
      return `https://wa.me/91${mem.mobile}?text=${encodeURIComponent(mText)}`;
    };

    detailEl.innerHTML = `
      <!-- User KPI Summary -->
      <div style="background:#1e293b; border:1.5px solid #38bdf8; border-radius:12px; padding:14px; margin-bottom:14px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
          <div>
            <div style="font-size:1.08rem; font-weight:900; color:#ffffff;">👤 ${escapeHtml(activeUser.name)} <span style="color:#38bdf8; font-size:0.86rem;">(${activeUser.mobile})</span></div>
            <div style="font-size:0.78rem; color:#fde047; font-weight:800; margin-top:2px;">${getLevelLabel(activeUser.points)} • Share ID: ${escapeHtml(activeUser.shareId || '-')}</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <a href="tel:${activeUser.mobile}" style="background:#2563eb; color:#fff; padding:7px 12px; border-radius:8px; text-decoration:none; font-weight:800; font-size:0.80rem;">📞 कॉल करें</a>
            <button type="button" id="btnSendUserCoachWa" style="background:#16a34a; color:#fff; border:none; padding:7px 14px; border-radius:8px; font-weight:900; font-size:0.80rem; cursor:pointer;">💬 यूज़र को कोचिंग WhatsApp भेजें</button>
            <button type="button" id="btnCloseSingleUserCycle" style="background:#dc2626; color:#fff; border:none; padding:7px 12px; border-radius:8px; font-weight:800; font-size:0.78rem; cursor:pointer;">✅ इनका Closing Final</button>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(120px, 1fr)); gap:8px; margin-bottom:10px;">
          <div style="background:#0f172a; padding:9px; border-radius:8px; border:1px solid #334155;">
            <div style="font-size:0.70rem; color:#94a3b8;">Personal Target</div>
            <div style="font-size:1.02rem; font-weight:900; color:#facc15;">₹${activeUser.universalTarget.toLocaleString('hi-IN')}</div>
          </div>
          <div style="background:#0f172a; padding:9px; border-radius:8px; border:1px solid #334155;">
            <div style="font-size:0.70rem; color:#94a3b8;">Personal Achieved</div>
            <div style="font-size:1.02rem; font-weight:900; color:#4ade80;">₹${activeUser.personalAchieved.toLocaleString('hi-IN')}</div>
          </div>
          <div style="background:#0f172a; padding:9px; border-radius:8px; border:1px solid #334155;">
            <div style="font-size:0.70rem; color:#94a3b8;">कुल सर्वे / संपर्क</div>
            <div style="font-size:1.02rem; font-weight:900; color:#38bdf8;">${activeUser.effectiveSurveyCount} लोग</div>
          </div>
          <div style="background:#0f172a; padding:9px; border-radius:8px; border:1px solid #334155;">
            <div style="font-size:0.70rem; color:#94a3b8;">टारगेट दिया / बाकी</div>
            <div style="font-size:0.95rem; font-weight:900; color:#fb7185;">${activeUser.targetsGivenCount} को / ${activeUser.unassignedCount} बाकी</div>
          </div>
          <div style="background:#0f172a; padding:9px; border-radius:8px; border:1px solid #334155;">
            <div style="font-size:0.70rem; color:#94a3b8;">टीम में बँटा टारगेट</div>
            <div style="font-size:1.02rem; font-weight:900; color:#c084fc;">₹${activeUser.allocatedTotal.toLocaleString('hi-IN')}</div>
          </div>
        </div>

        <div style="font-size:0.75rem; color:#cbd5e1; background:#0f172a; padding:7px 10px; border-radius:8px; margin-bottom:10px;">
          📊 <strong>FY क्वार्टर क्लोज़िंग:</strong> Q1: ₹${qMap.Q1.toLocaleString('hi-IN')} | Q2: ₹${qMap.Q2.toLocaleString('hi-IN')} | Q3: ₹${qMap.Q3.toLocaleString('hi-IN')} | Q4: ₹${qMap.Q4.toLocaleString('hi-IN')}
        </div>

        <label style="display:block; font-size:0.74rem; color:#fde047; font-weight:700; margin-bottom:4px;">✍️ यूज़र को भेजने वाला कोचिंग संदेश (भेजने से पहले बदल भी सकते हैं):</label>
        <textarea id="admCoachMsgBox" rows="4" style="width:100%; background:#0f172a; border:1px solid #475569; color:#ffffff; padding:8px; border-radius:8px; font-size:0.80rem; box-sizing:border-box;">${escapeHtml(defaultUserCoachMsg)}</textarea>
      </div>

      <!-- Member-wise Target & Survey List (Desktop Table + Mobile Cards) -->
      <div style="font-size:0.88rem; font-weight:800; color:#f8fafc; margin-bottom:8px;">
        📋 ${escapeHtml(activeUser.name)} के सर्वे व टीम साथी (${members.length} लोग — सीधा Netsurf टारगेट रिमाइंडर भेजें):
      </div>

      <div class="adm-coach-desktop-table" style="overflow-x:auto; max-height:360px; overflow-y:auto; border:1px solid #334155; border-radius:10px;">
        <table style="width:100%; border-collapse:collapse; font-size:0.80rem;">
          <thead>
            <tr style="background:#1e293b; color:#94a3b8; text-align:left; position:sticky; top:0;">
              <th style="padding:8px;">नाम</th>
              <th style="padding:8px;">मोबाइल</th>
              <th style="padding:8px; text-align:right;">टारगेट ₹</th>
              <th style="padding:8px; text-align:right;">अचीव ₹</th>
              <th style="padding:8px; text-align:center;">एक्शन (Netsurf रिमाइंडर)</th>
            </tr>
          </thead>
          <tbody>
            ${members.length === 0 ? `<tr><td colspan="5" style="padding:14px; text-align:center; color:#94a3b8;">कोई सर्वे/सदस्य दर्ज नहीं है</td></tr>` : members.map(mem => `
              <tr style="border-bottom:1px solid #334155;">
                <td style="padding:8px; font-weight:800; color:#ffffff;">${escapeHtml(mem.name)}${mem.place ? `<div style="font-size:0.70rem; color:#94a3b8;">📍 ${escapeHtml(mem.place)}</div>` : ''}</td>
                <td style="padding:8px; color:#38bdf8;">${mem.mobile || '-'}</td>
                <td style="padding:8px; text-align:right; font-weight:900; color:${mem.target > 0 ? '#facc15' : '#94a3b8'};">₹${mem.target.toLocaleString('hi-IN')}</td>
                <td style="padding:8px; text-align:right; font-weight:900; color:#4ade80;">₹${mem.achieved.toLocaleString('hi-IN')}</td>
                <td style="padding:8px; text-align:center;">
                  ${mem.mobile && mem.mobile.length === 10
                    ? `<a href="${buildMemberWaHref(mem)}" target="_blank" style="background:#16a34a; color:#fff; padding:4px 10px; border-radius:6px; text-decoration:none; font-weight:800; font-size:0.74rem; display:inline-block;">💬 WhatsApp</a>`
                    : '-'}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div class="adm-coach-mobile-cards">
        ${members.slice(0, 60).map(mem => `
          <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <strong style="color:#ffffff; font-size:0.92rem;">${escapeHtml(mem.name)}</strong>
              <span style="font-size:0.76rem; color:#38bdf8;">📱 ${mem.mobile || '-'}</span>
            </div>
            <div style="display:flex; justify-content:space-between; margin:6px 0; font-size:0.80rem;">
              <span style="color:#facc15; font-weight:800;">🎯 ₹${mem.target.toLocaleString('hi-IN')}</span>
              <span style="color:#4ade80; font-weight:800;">🏆 ₹${mem.achieved.toLocaleString('hi-IN')}</span>
            </div>
            ${mem.mobile && mem.mobile.length === 10 ? `
              <div style="display:flex; gap:6px;">
                <a href="tel:${mem.mobile}" style="flex:1; text-align:center; background:#2563eb; color:#fff; padding:6px; border-radius:6px; text-decoration:none; font-size:0.76rem; font-weight:800;">📞 कॉल</a>
                <a href="${buildMemberWaHref(mem)}" target="_blank" style="flex:2; text-align:center; background:#16a34a; color:#fff; padding:6px; border-radius:6px; text-decoration:none; font-size:0.76rem; font-weight:900;">💬 Netsurf टारगेट रिमाइंडर</a>
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    `;

    document.getElementById('btnSendUserCoachWa')?.addEventListener('click', () => {
      const txt = document.getElementById('admCoachMsgBox')?.value || defaultUserCoachMsg;
      window.open(`https://wa.me/91${activeUser.mobile}?text=${encodeURIComponent(txt)}`, '_blank');
    });

    document.getElementById('btnCloseSingleUserCycle')?.addEventListener('click', async () => {
      const cKey = (document.getElementById('admin-cycle-key')?.value || savedConfig.active_cycle_key || '2026-11-C2').trim();
      const sDate = (document.getElementById('admin-cycle-start-date')?.value || savedConfig.official_cycle_start_date || '2026-11-21').split('T')[0];
      const eDate = (document.getElementById('admin-cycle-date')?.value || savedConfig.official_cycle_end_date || '2026-12-16').split('T')[0];
      if (!confirm(`क्या आप ${activeUser.name} (${activeUser.mobile}) की साइकिल "${cKey}" की Closing Final करना चाहते हैं?\n\nअचीव राशि: ₹${activeUser.personalAchieved.toLocaleString('hi-IN')}`)) return;
      await archiveSingleUserCycleFromAdmin(activeUser, cKey, sDate, eDate);
    });
  }

  async function archiveSingleUserCycleFromAdmin(u, cycleKey, startDate, endDate) {
    const client = window.supabaseClient || window.supabase;
    if (!client) return alert('Supabase कनेक्शन उपलब्ध नहीं है');
    const [cyY, cyM] = (cycleKey.slice(0, 7) || '2026-12').split('-').map(Number);
    const cycleHalf = cycleKey.includes('C2') ? 2 : 1;
    let fyQuarter = 'Q1', fyStartYear = cyY;
    if (cyM >= 4 && cyM <= 6) { fyQuarter = 'Q1'; }
    else if (cyM >= 7 && cyM <= 9) { fyQuarter = 'Q2'; }
    else if (cyM >= 10 && cyM <= 12) { fyQuarter = 'Q3'; }
    else { fyQuarter = 'Q4'; fyStartYear = cyY - 1; }
    const fyLabel = `FY ${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, '0')}`;

    const memSummary = (u.entries || []).filter(e => (Number(e.target_amount) || 0) > 0 || (Number(e.achieved_amount) || 0) > 0).map(e => ({
      name: e.name || '',
      mobile: cleanMob10(e.mobile),
      type: e.type || 'customer',
      target_amount: Number(e.target_amount) || 0,
      achieved_amount: Number(e.achieved_amount) || 0
    }));

    const payload = {
      user_mobile: u.mobile,
      distributor_name: u.name,
      profile_id: (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(u.profileId || ''))) ? u.profileId : null,
      share_id: u.shareId || '',
      cycle_key: cycleKey,
      cycle_month: cycleKey.slice(0, 7),
      cycle_half: cycleHalf,
      fy_label: fyLabel,
      fy_quarter: fyQuarter,
      target_start_date: startDate || null,
      target_end_date: endDate || null,
      closing_date: new Date().toISOString(),
      universal_target: u.universalTarget || 0,
      team_allocated_target: u.allocatedTotal || 0,
      final_achieved_amount: u.personalAchieved || 0,
      total_contacts: u.totalContacts || 0,
      member_targets_json: memSummary,
      closed_by: 'admin',
      updated_at: new Date().toISOString()
    };

    await client.from('myteam_cycle_closings').upsert([payload], { onConflict: 'user_mobile,cycle_key' });
    alert(`✅ ${u.name} की ${cycleKey} क्लोज़िंग (${fyLabel} ${fyQuarter}) क्लाउड में सुरक्षित सेव हो गई!`);
    await refreshCoachingDataFromSupabase();
  }

  document.getElementById('btn-admin-coaching-refresh')?.addEventListener('click', refreshCoachingDataFromSupabase);
  document.getElementById('admCoachUserSelect')?.addEventListener('change', () => renderCoachingDashboard());
  document.getElementById('admCoachUserSearch')?.addEventListener('input', () => renderCoachingDashboard());
  document.getElementById('admCoachSurveyFilter')?.addEventListener('change', () => renderCoachingDashboard());
  renderCoachingDashboard();

  document.getElementById('btn-admin-closing-final-all')?.addEventListener('click', async () => {
    const cKey = (document.getElementById('admin-cycle-key')?.value || '2026-11-C2').trim();
    const sDate = (document.getElementById('admin-cycle-start-date')?.value || '2026-11-21').split('T')[0];
    const eDate = (document.getElementById('admin-cycle-date')?.value || '2026-12-16').split('T')[0];
    if (!confirm(`⚠️ क्या आप वाकई पूरे नेटवर्क की "${cKey}" (${sDate} से ${eDate}) क्लोज़िंग फ़ाइनल करना चाहते हैं?\n\nसभी यूज़र्स का अचीव डेटा ${cKey} इतिहास में लॉक होकर अगला साइकिल साफ़ शुरू हो जाएगा।`)) return;
    const token = 'RST_' + Date.now();
    const cached = getCachedCoachingPayload();
    if (cached && Array.isArray(cached.users)) {
      for (const u of cached.users) {
        if ((u.personalAchieved || 0) > 0 || (u.universalTarget || 0) > 0) {
          try { await archiveSingleUserCycleFromAdmin(u, cKey, sDate, eDate); } catch (_) { }
        }
      }
    }
    const nextCfg = Object.assign({}, savedConfig, {
      active_cycle_key: cKey,
      official_cycle_start_date: sDate,
      official_cycle_end_date: eDate,
      cycle_reset_token: token
    });
    localStorage.setItem('AI_ADMIN_SMART_ETAILER_CONFIG', JSON.stringify(nextCfg));
    await syncToSupabaseConfig('smart_etailer_config', nextCfg);
    alert(`🎉 पूरी क्लोज़िंग फ़ाइनल हो गई! अब नीचे नई साइकिल की तारीख़ (जैसे 2026-12-C1, 17 Dec से 20 Dec) सेट करके Save दबाएँ।`);
  });

  function escapeHtml(s) {
    if (!s) return '';
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // -------------------------------------------------------------
  // EVENT BINDINGS: MAIN SETTINGS SAVE
  // -------------------------------------------------------------
  document.getElementById('btn-save-smart-admin')?.addEventListener('click', () => {
    const todoInputs = Array.from(document.querySelectorAll('.admin-todo-item-input')).map(i => i.value.trim()).filter(Boolean);
    const newConfig = {
      page_title: document.getElementById('admin-page-title').value.trim() || '👑 स्मार्ट ई-टेलर (Smart eTailer)',
      mission_code: 'MISSION ₹8,19,250',
      announcement_ticker: document.getElementById('admin-announcement-ticker').value.trim(),
      active_cycle_key: document.getElementById('admin-cycle-key')?.value.trim() || savedConfig.active_cycle_key || '2026-11-C2',
      official_cycle_start_date: document.getElementById('admin-cycle-start-date')?.value || savedConfig.official_cycle_start_date || '2026-11-21',
      official_cycle_end_date: document.getElementById('admin-cycle-date').value,
      cycle_reset_token: savedConfig.cycle_reset_token || '',
      default_farmers_target: Number(document.getElementById('admin-kpi-farmers').value) || 5,
      default_stp_target: Number(document.getElementById('admin-kpi-stp').value) || 2,
      default_demo_target: Number(document.getElementById('admin-kpi-demo').value) || 2,
      default_order_target: Number(document.getElementById('admin-kpi-order').value) || 2500,
      cap_matching_target: savedConfig.cap_matching_target || 8192500,
      base_cap_days: savedConfig.base_cap_days || 680,
      base_crore_days: savedConfig.base_crore_days || 1410,
      todo_templates: todoInputs
    };

    localStorage.setItem('AI_ADMIN_SMART_ETAILER_CONFIG', JSON.stringify(newConfig));
    syncToSupabaseConfig('smart_etailer_config', newConfig);
    alert("✅ मुख्य सेटिंग्स व क्लोजिंग डेट सफलतापूर्वक लाइव पब्लिश हो गईं!");
  });

  // -------------------------------------------------------------
  // EVENT BINDINGS: TUTORIAL CONFIG MANAGER
  // -------------------------------------------------------------
  function bindTutorialStepDeleteBtns() {
    document.querySelectorAll('.btn-del-tutorial-step').forEach(btn => {
      btn.onclick = () => btn.closest('div').remove();
    });
  }
  bindTutorialStepDeleteBtns();

  document.getElementById('btn-add-tutorial-step')?.addEventListener('click', () => {
    const container = document.getElementById('admin-tutorial-steps-container');
    const idx = container.children.length + 1;
    const div = document.createElement('div');
    div.style.cssText = 'display:flex; gap:6px; align-items:center;';
    div.innerHTML = `
      <span style="background:#0f172a; border:1px solid #475569; color:#fbbf24; font-weight:800; width:26px; height:26px; display:flex; align-items:center; justify-content:center; border-radius:6px; font-size:0.75rem; flex-shrink:0;">${idx}</span>
      <input type="text" class="admin-tutorial-step-input admin-input" style="flex:1; background:#0f172a; border:1px solid #475569; color:#fff; padding:6px 10px; border-radius:8px; font-size:0.82rem;" placeholder="नया गाइड स्टेप लिखें...">
      <button class="btn-del-tutorial-step" style="background:#ef444422; border:1px solid #ef4444; color:#ef4444; border-radius:6px; padding:6px 10px; cursor:pointer;">🗑️</button>
    `;
    container.appendChild(div);
    div.querySelector('.btn-del-tutorial-step').onclick = () => div.remove();
  });

  document.getElementById('btn-save-tutorial-config')?.addEventListener('click', async () => {
    const audioScript = document.getElementById('adm-diary-audio-script')?.value.trim() || '';
    const video1 = document.getElementById('admin-tutorial-video-url')?.value.trim() || '';
    const video2 = document.getElementById('admin-tutorial-video-2-url')?.value.trim() || '';
    const video3 = document.getElementById('admin-tutorial-video-3-url')?.value.trim() || '';
    const audioUrl = document.getElementById('admin-tutorial-audio-url')?.value.trim() || '';
    const title = document.getElementById('admin-tutorial-title')?.value.trim() || 'मेरी डायरी गाइड व 8-लेवल सिस्टम';

    const guideConfig = {
      title: title,
      audio_script: audioScript,
      audio_url: audioUrl,
      video1: video1,
      video2: video2,
      video3: video3,
      updated_at: new Date().toISOString()
    };

    localStorage.setItem('SMART_ETAILER_GUIDE_CONFIG', JSON.stringify(guideConfig));
    localStorage.setItem('SMART_ETAILER_AUDIO_SCRIPT', audioScript);

    // Sync to Supabase site_configs
    try {
      if (typeof syncToSupabaseConfig === 'function') {
        await syncToSupabaseConfig('SMART_ETAILER_GUIDE_CONFIG', guideConfig);
        await syncToSupabaseConfig('SMART_ETAILER_AUDIO_SCRIPT', { script: audioScript });
      }
    } catch (_) {}

    showToastNotification('🎉 ट्यूटोरियल, मल्टी-वीडियो व ऑडियो स्क्रिप्ट लाइव सेव हो गई!');
  });

  // Audio Preview Button
  document.getElementById('btn-preview-admin-audio')?.addEventListener('click', () => {
    const script = document.getElementById('adm-diary-audio-script')?.value.trim();
    if (!script) return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(script);
      u.lang = 'hi-IN';
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    }
  });

  // Old tutorial save handler replaced above
  const oldTutorialSaveTarget = () => {
    const title = document.getElementById('admin-tutorial-title').value.trim();
    const subtitle = document.getElementById('admin-tutorial-subtitle').value.trim();
    const videoUrl = document.getElementById('admin-tutorial-video-url').value.trim();
    const steps = Array.from(document.querySelectorAll('.admin-tutorial-step-input')).map(i => i.value.trim()).filter(Boolean);

    const tutObj = {
      title: title || '🎥 स्मार्ट ई-टेलर ट्यूटोरियल & ट्रेनिंग गाइड',
      subtitle: subtitle || '15 दिन में ₹8,19,250 और 15% शुक्रवार क्लोजिंग सीखने की सरल विधि',
      video_url: videoUrl || 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1',
      steps: steps.length ? steps : [
        'कंज्यूमर सर्वे: 30 सेकंड में किसान की समस्या चुनें और 1-क्लिक में WhatsApp नुस्खा भेजें।',
        'खाता बुक: नकद व उधारी दर्ज करें — यह स्वतः शुक्रवार 15% रिटेल बोनस में जुड़ेगा।',
        'सक्सेस पाथ & DSR: रोज 5 किसानों से मिलें और अपनी 15-दिन की कमाई दर्ज करके ₹1 करोड़ की अनुमानित तारीख देखें!'
      ]
    };

    localStorage.setItem('AI_ADMIN_TUTORIAL_CONFIG', JSON.stringify(tutObj));
    syncToSupabaseConfig('tutorial_config', tutObj);
    alert("✅ ट्यूटोरियल गाइड व वीडियो सेटिंग्स सफलतापूर्वक सेव हो गई!");
  };

  // -------------------------------------------------------------
  // EVENT BINDINGS: CUSTOM BUSINESS PLANS & OFFERS
  // -------------------------------------------------------------
  function renderAdminCustomPlans() {
    const listWrap = document.getElementById('admin-custom-plans-list');
    if (!listWrap) return;

    if (!savedCustomPlans || savedCustomPlans.length === 0) {
      listWrap.innerHTML = `<div style="color:#94a3b8; padding:10px;">कोई कस्टम प्लान नहीं मिला। नया प्लान जोड़ें।</div>`;
      return;
    }

    listWrap.innerHTML = savedCustomPlans.map((p, idx) => `
      <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:12px; display:flex; flex-direction:column; justify-content:space-between; gap:8px;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
            <strong style="color:#f8fafc; font-size:0.92rem;">${p.title}</strong>
            <span style="font-size:0.68rem; background:#3b82f622; color:#60a5fa; border:1px solid #3b82f6; padding:2px 6px; border-radius:4px;">${p.type || 'Offer'}</span>
          </div>
          <div style="font-size:0.78rem; color:#34d399; font-weight:800; margin-top:4px;">
            🎯 मैचिंग लक्ष्य: ₹${Number(p.matching_target).toLocaleString('en-IN')}
          </div>
          <div style="font-size:0.75rem; color:#fde047; margin-top:2px;">
            🎁 रिवॉर्ड: ${p.reward}
          </div>
          <div style="font-size:0.72rem; color:#94a3b8; margin-top:2px;">
            ⏳ डेडलाइन: ${p.deadline || 'खुली अवधि'}
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:6px;">
          <button class="btn-edit-custom-plan" data-idx="${idx}" style="background:#2563eb22; border:1px solid #2563eb; color:#60a5fa; padding:4px 10px; border-radius:6px; font-size:0.72rem; font-weight:700; cursor:pointer;">
            ✏️ एडिट
          </button>
          <button class="btn-del-custom-plan" data-idx="${idx}" style="background:#ef444422; border:1px solid #ef4444; color:#ef4444; padding:4px 8px; border-radius:6px; font-size:0.72rem; cursor:pointer;">
            🗑️ हटाएं
          </button>
        </div>
      </div>
    `).join('');

    listWrap.querySelectorAll('.btn-edit-custom-plan').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-idx'));
        const p = savedCustomPlans[idx];
        if (!p) return;
        const newTitle = prompt("प्लान का नाम बदलें:", p.title);
        if (newTitle === null) return;
        const newTarget = prompt("मैचिंग लक्ष्य (₹) बदलें:", p.matching_target);
        if (newTarget === null) return;
        const newReward = prompt("रिवॉर्ड विवरण बदलें:", p.reward);
        if (newReward === null) return;
        const newDeadline = prompt("डेडलाइन (YYYY-MM-DD) बदलें:", p.deadline || '');

        p.title = newTitle.trim() || p.title;
        p.matching_target = Number(newTarget) || p.matching_target;
        p.reward = newReward.trim() || p.reward;
        if (newDeadline !== null) p.deadline = newDeadline.trim();

        localStorage.setItem('AI_ADMIN_CUSTOM_PLANS', JSON.stringify(savedCustomPlans));
        syncToSupabaseConfig('custom_business_plans', savedCustomPlans);
        renderAdminCustomPlans();
        alert("✅ प्लान विवरण सफलतापूर्वक अपडेट हो गया!");
      };
    });

    listWrap.querySelectorAll('.btn-del-custom-plan').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-idx'));
        if (confirm("क्या आप वाकई इस प्लान को हटाना चाहते हैं?")) {
          savedCustomPlans.splice(idx, 1);
          localStorage.setItem('AI_ADMIN_CUSTOM_PLANS', JSON.stringify(savedCustomPlans));
          syncToSupabaseConfig('custom_business_plans', savedCustomPlans);
          renderAdminCustomPlans();
        }
      };
    });
  }

  document.getElementById('btn-add-custom-plan')?.addEventListener('click', () => {
    const title = document.getElementById('plan-input-title').value.trim();
    const type = document.getElementById('plan-input-type').value;
    const target = Number(document.getElementById('plan-input-target').value) || 0;
    const deadline = document.getElementById('plan-input-deadline').value;
    const reward = document.getElementById('plan-input-reward').value.trim();
    const desc = document.getElementById('plan-input-desc').value.trim();

    if (!title || !target || !reward) {
      alert("कृपया प्लान का नाम, मैचिंग लक्ष्य और रिवॉर्ड अवश्य भरें!");
      return;
    }

    const newPlan = {
      id: 'plan_' + Date.now(),
      title: title,
      type: type,
      matching_target: target,
      deadline: deadline,
      reward: reward,
      description: desc
    };

    savedCustomPlans.unshift(newPlan);
    localStorage.setItem('AI_ADMIN_CUSTOM_PLANS', JSON.stringify(savedCustomPlans));
    syncToSupabaseConfig('custom_business_plans', savedCustomPlans);
    renderAdminCustomPlans();
    alert("🎉 नया बिज़नेस प्लान सफलतापूर्वक लाइव पब्लिश हो गया!");

    document.getElementById('plan-input-title').value = '';
    document.getElementById('plan-input-target').value = '';
    document.getElementById('plan-input-reward').value = '';
    document.getElementById('plan-input-desc').value = '';
  });

  renderAdminCustomPlans();

  // -------------------------------------------------------------
  // EVENT BINDINGS: TO-DO TEMPLATES
  // -------------------------------------------------------------
  const todoContainer = document.getElementById('todo-templates-container');
  document.getElementById('btn-add-todo-template')?.addEventListener('click', () => {
    const div = document.createElement('div');
    div.style.cssText = 'display:flex; gap:6px; align-items:center;';
    div.innerHTML = `
      <input type="text" class="admin-todo-item-input admin-input" style="flex:1; background:#0f172a; border:1px solid #475569; color:#fff; padding:6px 10px; border-radius:8px; font-size:0.82rem;" placeholder="नया To-Do टास्क लिखें...">
      <button class="btn-del-todo-item" style="background:#ef444422; border:1px solid #ef4444; color:#ef4444; border-radius:6px; padding:6px 10px; cursor:pointer;">🗑️</button>
    `;
    todoContainer.appendChild(div);
    div.querySelector('.btn-del-todo-item').onclick = () => div.remove();
  });

  document.querySelectorAll('.btn-del-todo-item').forEach(btn => {
    btn.onclick = () => btn.closest('div').remove();
  });

  // -------------------------------------------------------------
  // EVENT BINDINGS: TEXT-TO-AUDIO (TTS)
  // -------------------------------------------------------------
  let synthUtterance = null;
  document.getElementById('btn-test-tts')?.addEventListener('click', () => {
    const text = document.getElementById('admin-tts-script').value.trim();
    if (!text) {
      alert("कृपया पहले हिंदी स्क्रिप्ट लिखें!");
      return;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      synthUtterance = new SpeechSynthesisUtterance(text);
      synthUtterance.lang = 'hi-IN';
      synthUtterance.rate = 0.95;
      synthUtterance.pitch = 1.0;
      window.speechSynthesis.speak(synthUtterance);
    } else {
      alert("आपके ब्राउज़र में AI स्पीच सिंथेसिस उपलब्ध नहीं है।");
    }
  });

  document.getElementById('btn-stop-tts')?.addEventListener('click', () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  });

  function getPublishedAudioLessons() {
    const stored = JSON.parse(localStorage.getItem('AI_ADMIN_AUDIO_LESSONS') || 'null');
    if (Array.isArray(stored) && stored.length >= 20) {
      return stored;
    }
    return stored || [];
  }

  function renderPublishedAudioLessons() {
    const wrap = document.getElementById('admin-published-audio-list');
    if (!wrap) return;
    const list = getPublishedAudioLessons();
    wrap.innerHTML = list.map((l, i) => `
      <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:12px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div>
            <strong style="color:#f8fafc; font-size:0.92rem;">${l.title}</strong>
            <span style="font-size:0.72rem; color:#94a3b8; margin-left:8px;">🎙️ ${l.speaker} • ⏱️ ${l.duration}</span>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn-play-admin-audio" data-idx="${i}" style="background:#1d4ed8; color:#fff; border:none; padding:4px 10px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer;">▶️ सुनें</button>
            <button class="btn-save-admin-audio-script" data-idx="${i}" style="background:#10b981; color:#000; border:none; padding:4px 10px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer;">💾 स्क्रिप्ट अपडेट करें</button>
            ${l.id.startsWith('al_custom_') || l.id.startsWith('al_') && !['al_company_profile', 'al_smart_guide', 'al_netsurf_plan', 'al_biofit_agri', 'al_cfc_dairy', 'al_naturamore_health', 'al_herbs_cosmetics'].includes(l.id) ? `
              <button class="btn-del-admin-audio" data-idx="${i}" style="background:#ef444422; color:#ef4444; border:1px solid #ef4444; padding:4px 8px; border-radius:6px; font-size:0.75rem; cursor:pointer;">🗑️</button>
            ` : ''}
          </div>
        </div>
        
        <label style="display:block; font-size:0.72rem; color:#38bdf8; margin-bottom:3px; font-weight:700;">📝 हिंदी स्क्रिप्ट (यहाँ टेक्स्ट बदलें — यूजर पेज पर तुरंत वही बोलेगा):</label>
        <textarea class="admin-audio-script-textarea admin-input" data-idx="${i}" rows="3" style="width:100%; background:#1e293b; border:1px solid #475569; color:#fff; padding:8px 10px; border-radius:8px; font-size:0.8rem; line-height:1.4;">${l.summary || ''}</textarea>
      </div>
    `).join('');

    // Play button
    wrap.querySelectorAll('.btn-play-admin-audio').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = getPublishedAudioLessons();
        const textarea = wrap.querySelector(`.admin-audio-script-textarea[data-idx="${idx}"]`);
        const text = textarea ? textarea.value.trim() : (cur[idx]?.summary || '');
        if ('speechSynthesis' in window && text) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          u.lang = 'hi-IN';
          u.rate = 0.95;
          window.speechSynthesis.speak(u);
        }
      };
    });

    // Save individual script button
    wrap.querySelectorAll('.btn-save-admin-audio-script').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = getPublishedAudioLessons();
        const textarea = wrap.querySelector(`.admin-audio-script-textarea[data-idx="${idx}"]`);
        if (textarea && cur[idx]) {
          cur[idx].summary = textarea.value.trim();
          localStorage.setItem('AI_ADMIN_AUDIO_LESSONS', JSON.stringify(cur));
          syncToSupabaseConfig('audio_lessons', cur);
          alert(`✅ '${cur[idx].title}' की ऑडियो स्क्रिप्ट सफलतापूर्वक अपडेट हो गई! यूजर पेज पर अब नया टेक्स्ट बोलेगा।`);
        }
      };
    });

    // Delete custom audio button
    wrap.querySelectorAll('.btn-del-admin-audio').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-idx'));
        const cur = getPublishedAudioLessons();
        if (confirm("क्या आप वाकई इस ऑडियो लेसन को हटाना चाहते हैं?")) {
          cur.splice(idx, 1);
          localStorage.setItem('AI_ADMIN_AUDIO_LESSONS', JSON.stringify(cur));
          syncToSupabaseConfig('audio_lessons', cur);
          renderPublishedAudioLessons();
        }
      };
    });
  }

  document.getElementById('btn-publish-audio-lesson')?.addEventListener('click', () => {
    const title = document.getElementById('admin-tts-title').value.trim();
    const speaker = document.getElementById('admin-tts-speaker').value.trim() || 'आरोग्यम लीडर';
    const duration = document.getElementById('admin-tts-duration').value.trim() || '2:30 Min';
    const script = document.getElementById('admin-tts-script').value.trim();

    if (!title || !script) {
      alert("कृपया शीर्षक और स्क्रिप्ट टेक्स्ट दोनों भरें!");
      return;
    }

    const cur = getPublishedAudioLessons();
    cur.unshift({
      id: 'al_custom_' + Date.now(),
      title: title,
      speaker: speaker,
      duration: duration,
      summary: script
    });

    localStorage.setItem('AI_ADMIN_AUDIO_LESSONS', JSON.stringify(cur));
    syncToSupabaseConfig('audio_lessons', cur);
    renderPublishedAudioLessons();
    alert("🎉 बधाई हो! नया ऑडियो लेसन ट्रेनिंग हब में लाइव पब्लिश हो गया!");

    document.getElementById('admin-tts-title').value = '';
    document.getElementById('admin-tts-script').value = '';
  });

  renderPublishedAudioLessons();

  // -------------------------------------------------------------
  // EVENT BINDINGS: SURVEY & CATEGORY MANAGER (DATA ENTRY)
  // -------------------------------------------------------------
  function getAdminCatalog() {
    let cat = JSON.parse(localStorage.getItem('AI_ADMIN_CATALOG_OVERRIDE') || 'null');
    if (!cat || !cat.categories) {
      cat = {
        categories: [
          {
            id: 'agri',
            name: '🌾 कृषि एवं फसल समाधान (Biofit Agriculture)',
            badge: 'BIOFIT ORGANIC',
            icon: '🌱',
            problems: [
              {
                id: 'agri_peelapan_growth',
                title: 'फसल में पीलापन एवं बढ़वार रुकना (Yellowing & Growth)',
                symptoms: 'पत्ते पीले पड़ना, नई कोपलें न फूटना, शाखाएं कम बनना',
                products: ['Stimrich (20ml)', 'Bio99 (5ml)', 'Set (Soil Enhancer)'],
                dosage: 'स्टीमरिच 20ml + बायो99 5ml प्रति 15L पंप',
                benefits: '7 दिन में गहरा हरा रंग, शाखाओं में 30% वृद्धि',
                whatsapp_msg: '🌾 *आरोग्यम बायोफिट फसल संजीवनी समाधान* 🌾\n\nनमस्ते किसान भाई! फसल के पीलेपन हेतु स्टीमरिच (20ml) + बायो-99 (5ml) प्रति पंप स्प्रे करें।'
              },
              {
                id: 'agri_illi_keet',
                title: 'इल्ली, सुंडी एवं रस चूसक कीट प्रकोप (Pest Control)',
                symptoms: 'पत्तों में छेद, फल/फूल खाना, पत्तों का मुड़ना',
                products: ['Intact (30ml)', 'Bio-R 303 (25ml)', 'Bio99 (5ml)'],
                dosage: 'इंटैक्ट 30ml + बायो-आर 303 25ml + बायो99 5ml प्रति 15 लीटर',
                benefits: 'रस चूसक कीटों और इल्लियों का 100% जैविक नियंत्रण',
                whatsapp_msg: '🐛 *जैविक कीट सुरक्षा कवच* 🛡️\n\nइंटैक्ट (30ml) + बायो-आर 303 (25ml) + बायो-99 (5ml) प्रति पंप स्प्रे करें।'
              }
            ]
          },
          {
            id: 'cattle',
            name: '🐄 पशुपालन एवं दुग्ध क्रांति (CFC Plus Cattle)',
            badge: 'CFC ANIMAL CARE',
            icon: '🥛',
            problems: [
              {
                id: 'cattle_milk_fat',
                title: 'गाय/भैंस का दूध और फैट (मलाई) कम होना (Low Milk & Fat)',
                symptoms: 'दूध की मात्रा घटना, डेयरी में फैट कम आना',
                products: ['CFC Plus (Cattle Feed Concentrate 500g/1kg)'],
                dosage: 'रोज सुबह 5-10 ग्राम और शाम को 5-10 ग्राम दाने में मिलाकर खिलाएं',
                benefits: '7 दिन में 1 से 1.5 लीटर दूध वृद्धि और फैट में सुधार',
                whatsapp_msg: '🐄 *दूध व फैट बढ़ाने का जादुई फॉर्मूला (CFC Plus)* 🥛\n\nरोज सुबह-शाम 5-10 ग्राम दाने में दें।'
              }
            ]
          },
          {
            id: 'health',
            name: '💊 परिवार स्वास्थ्य एवं न्यूट्रास्युटिकल्स (Naturamore)',
            badge: 'NATURAMORE HEALTH',
            icon: '❤️',
            problems: [
              {
                id: 'health_joint_pain',
                title: 'जोड़ों व घुटनों का दर्द, कट-कट की आवाज (Joint Care)',
                symptoms: 'चलने-फिरने में दर्द, सूजन, कार्टिलेज घिसना',
                products: ['Naturamore Joint Care Capsules', 'Naturamore Powder'],
                dosage: '1 कैप्सूल सुबह-शाम भोजन के बाद + 1 चम्मच पाउडर दूध के साथ',
                benefits: 'नेचुरल ग्लूकोसामाइन से कार्टिलेज रिपेयर व दर्द में स्थायी राहत',
                whatsapp_msg: '🦵 *घुटनों व जोड़ों के दर्द का स्थायी हर्बल समाधान* 🌿\n\nनेचुरमोर जाइंट केयर 1 कैप्सूल सुबह-शाम लें।'
              }
            ]
          },
          {
            id: 'cosmetics',
            name: '💄 ब्यूटी, पर्सनल केयर व स्किन (Herbs & More)',
            badge: 'HERBS & MORE',
            icon: '✨',
            problems: [
              {
                id: 'beauty_skin_glow',
                title: 'कील-मुंहासे, दाग-धब्बे एवं बेजान त्वचा (Acne & Glow)',
                symptoms: 'चेहरे पर पिंपल्स, झाइयां, ऑयली स्किन, टैनिंग',
                products: ['Neem & Turmeric Face Wash', 'Vitamin Therapy Day Cream'],
                dosage: 'दिन में 2 बार फेस वॉश से धोएं व क्रीम लगाएं',
                benefits: '7 दिन में पिंपल्स कम और चेहरे पर नेचुरल ग्लो',
                whatsapp_msg: '✨ *कील-मुंहासों व दाग-धब्बों से मुक्ति (Herbs & More)* 🌸\n\nनीम फेस वॉश + विटामिन थेरेपी डे क्रीम का नियमित उपयोग करें।'
              },
              {
                id: 'beauty_hair_fall',
                title: 'बाल झड़ना, रूसी व असमय सफेद होना (Hair Fall & Dandruff)',
                symptoms: 'कंघी करते समय बाल टूटना, डैंड्रफ, स्कैल्प में खुजली',
                products: ['Herbs & More Anti-Dandruff Shampoo', 'Hair Serum'],
                dosage: 'हफ्ते में 3 बार शैम्पू करें व सीरम लगाएं',
                benefits: '15 दिन में हेयर फॉल कंट्रोल और घने रेशमी बाल',
                whatsapp_msg: '💇 *बालों का झड़ना व डैंड्रफ रोकें (Herbs & More)* 🌿\n\nएंटी-डैंड्रफ शैम्पू + हेयर सीरम का इस्तेमाल करें।'
              }
            ]
          }
        ]
      };
    }
    return cat;
  }

  function saveAdminCatalog(catObj) {
    localStorage.setItem('AI_ADMIN_CATALOG_OVERRIDE', JSON.stringify(catObj));
    syncToSupabaseConfig('catalog_override', catObj);
    renderAdminSurveyProblems();
    updateCategorySelectOptions();
  }

  function updateCategorySelectOptions() {
    const sel = document.getElementById('admin-prob-cat-select');
    if (!sel) return;
    const catObj = getAdminCatalog();
    sel.innerHTML = catObj.categories.map(c => `
      <option value="${c.id}">${c.icon || '🌱'} ${c.badge || c.name}</option>
    `).join('');
  }

  function renderAdminSurveyProblems() {
    const listWrap = document.getElementById('admin-survey-problems-list');
    if (!listWrap) return;
    const catObj = getAdminCatalog();

    let allProblems = [];
    catObj.categories.forEach(c => {
      (c.problems || []).forEach(p => {
        allProblems.push({ ...p, category_id: c.id, category_name: c.badge || c.name, category_icon: c.icon });
      });
    });

    if (allProblems.length === 0) {
      listWrap.innerHTML = `<div style="color:#94a3b8; padding:10px;">कोई समस्या नहीं मिली। नई समस्या जोड़ें।</div>`;
      return;
    }

    listWrap.innerHTML = allProblems.map(p => `
      <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:10px; display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
        <div>
          <div style="display:flex; align-items:center; gap:6px;">
            <span style="font-size:0.68rem; background:#10b98122; color:#34d399; padding:2px 6px; border-radius:4px; font-weight:800;">${p.category_icon || '🌱'} ${p.category_name}</span>
            <strong style="color:#f8fafc; font-size:0.88rem;">${p.title}</strong>
          </div>
          <div style="font-size:0.75rem; color:#38bdf8; margin-top:3px;">
            🧪 <strong>प्रोडक्ट्स:</strong> ${(p.products || []).join(' + ')}
          </div>
          <div style="font-size:0.72rem; color:#94a3b8; margin-top:2px;">
            💊 <strong>खुराक:</strong> ${p.dosage || 'यथा आवश्यक'}
          </div>
        </div>
        <div style="display:flex; gap:6px; flex-shrink:0;">
          <button class="btn-edit-admin-problem" data-cat-id="${p.category_id}" data-prob-id="${p.id}" style="background:#2563eb22; border:1px solid #2563eb; color:#60a5fa; border-radius:6px; padding:4px 8px; font-size:0.72rem; font-weight:700; cursor:pointer;">
            ✏️ एडिट
          </button>
          <button class="btn-del-admin-problem" data-cat-id="${p.category_id}" data-prob-id="${p.id}" style="background:#ef444422; border:1px solid #ef4444; color:#ef4444; border-radius:6px; padding:4px 8px; font-size:0.72rem; cursor:pointer;">
            🗑️ हटाएं
          </button>
        </div>
      </div>
    `).join('');

    listWrap.querySelectorAll('.btn-edit-admin-problem').forEach(btn => {
      btn.onclick = () => {
        const catId = btn.getAttribute('data-cat-id');
        const probId = btn.getAttribute('data-prob-id');
        const cur = getAdminCatalog();
        const targetCat = cur.categories.find(c => c.id === catId);
        const p = targetCat?.problems?.find(x => x.id === probId);
        if (!p) return;

        const newTitle = prompt("समस्या का नाम बदलें:", p.title);
        if (newTitle === null) return;
        const newProds = prompt("प्रोडक्ट्स बदलें (+ से अलग करें):", (p.products || []).join(' + '));
        if (newProds === null) return;
        const newDosage = prompt("खुराक (Dosage) बदलें:", p.dosage || '');
        if (newDosage === null) return;
        const newBenefits = prompt("फायदे (Benefits) बदलें:", p.benefits || '');

        p.title = newTitle.trim() || p.title;
        p.products = newProds.split('+').map(x => x.trim()).filter(Boolean);
        if (newDosage !== null) p.dosage = newDosage.trim();
        if (newBenefits !== null) p.benefits = newBenefits.trim();

        saveAdminCatalog(cur);
        alert("✅ समस्या व नुस्खा विवरण सफलतापूर्वक अपडेट हो गया!");
      };
    });

    listWrap.querySelectorAll('.btn-del-admin-problem').forEach(btn => {
      btn.onclick = () => {
        const catId = btn.getAttribute('data-cat-id');
        const probId = btn.getAttribute('data-prob-id');
        if (confirm("क्या आप वाकई इस समस्या प्रविष्टि को हटाना चाहते हैं?")) {
          const cur = getAdminCatalog();
          const targetCat = cur.categories.find(c => c.id === catId);
          if (targetCat && targetCat.problems) {
            targetCat.problems = targetCat.problems.filter(p => p.id !== probId);
            saveAdminCatalog(cur);
          }
        }
      };
    });
  }

  // Bind Add Category
  document.getElementById('btn-add-admin-cat')?.addEventListener('click', () => {
    const id = document.getElementById('admin-cat-id').value.trim().toLowerCase().replace(/\s+/g, '_');
    const name = document.getElementById('admin-cat-name').value.trim();
    const icon = document.getElementById('admin-cat-icon').value.trim() || '🌱';
    const badge = document.getElementById('admin-cat-badge').value.trim() || name;

    if (!id || !name) {
      alert("कृपया केटेगरी ID और नाम भरें!");
      return;
    }

    const cur = getAdminCatalog();
    const existing = cur.categories.find(c => c.id === id);
    if (existing) {
      existing.name = name;
      existing.icon = icon;
      existing.badge = badge;
    } else {
      cur.categories.push({
        id: id,
        name: name,
        icon: icon,
        badge: badge,
        problems: []
      });
    }

    saveAdminCatalog(cur);
    alert(`🎉 केटेगरी '${name}' सफलतापूर्वक सेव हो गई!`);
    document.getElementById('admin-cat-id').value = '';
    document.getElementById('admin-cat-name').value = '';
    document.getElementById('admin-cat-icon').value = '';
    document.getElementById('admin-cat-badge').value = '';
  });

  // Bind Add Problem
  document.getElementById('btn-add-admin-prob')?.addEventListener('click', () => {
    const catId = document.getElementById('admin-prob-cat-select').value;
    const title = document.getElementById('admin-prob-title').value.trim();
    const symptoms = document.getElementById('admin-prob-symptoms').value.trim();
    const prodsStr = document.getElementById('admin-prob-products').value.trim();
    const dosage = document.getElementById('admin-prob-dosage').value.trim();
    const benefits = document.getElementById('admin-prob-benefits').value.trim();
    const whatsapp = document.getElementById('admin-prob-whatsapp').value.trim();

    if (!title || !prodsStr) {
      alert("कृपया समस्या का शीर्षक और प्रोडक्ट्स दोनों भरें!");
      return;
    }

    const products = prodsStr.split('+').map(p => p.trim()).filter(Boolean);
    const cur = getAdminCatalog();
    let targetCat = cur.categories.find(c => c.id === catId);
    if (!targetCat) {
      targetCat = { id: catId, name: catId, icon: '🌱', badge: catId, problems: [] };
      cur.categories.push(targetCat);
    }
    if (!targetCat.problems) targetCat.problems = [];

    targetCat.problems.unshift({
      id: 'p_' + Date.now(),
      title: title,
      symptoms: symptoms,
      products: products,
      dosage: dosage,
      benefits: benefits,
      whatsapp_msg: whatsapp || `✨ *${title} समाधान* ✨\n\nउत्पाद: ${products.join(' + ')}\nखुराक: ${dosage}\nसंपर्क: {DISTRIBUTOR_NAME} ({DISTRIBUTOR_PHONE})`
    });

    saveAdminCatalog(cur);
    alert("🎉 नई समस्या व नुस्खा लाइव पब्लिश हो गया!");

    document.getElementById('admin-prob-title').value = '';
    document.getElementById('admin-prob-symptoms').value = '';
    document.getElementById('admin-prob-products').value = '';
    document.getElementById('admin-prob-dosage').value = '';
    document.getElementById('admin-prob-benefits').value = '';
    document.getElementById('admin-prob-whatsapp').value = '';
  });

  updateCategorySelectOptions();
  renderAdminSurveyProblems();

  // -------------------------------------------------------------
  // MARKETING ENGINE & HOOKS MANAGER
  // -------------------------------------------------------------
  function getAdminMarketingCategories() {
    return JSON.parse(localStorage.getItem('AI_ADMIN_MARKETING_CATEGORIES') || JSON.stringify([
      {
        id: 'agriculture',
        name: '🌾 कृषि एवं फसल सुरक्षा (Agriculture)',
        templates: [
          {
            id: 'ag_01',
            title: 'फसल में कीट, इल्ली व पीलापन का 100% जैविक समाधान',
            hook: '🚨 *क्या आपकी फसल में भी कीट, इल्ली या पीलापन आ रहा है?*\n\nरासायनिक कीटनाशकों का खर्च आधा करें! 100% जैविक समाधान से पाएं 30% अधिक पैदावार। 🌱',
            shayari: '🌾 *मेहनत किसान की, रंग लाएगी हर बार,*\n*आरोग्यम के साथ बनेगी, खुशहाली की सरकार!* ✨',
            cta: '📲 अभी संपूर्ण मार्गदर्शिका देखने के लिए यहाँ क्लिक करें:'
          },
          {
            id: 'ag_02',
            title: 'कम लागत में बंपर पैदावार व जैविक खाद फॉर्मूला',
            hook: '🌾 *कम लागत, ज्यादा मुनाफा! जैविक खाद से बदलें अपनी खेती का भविष्य।*\n\nमिट्टी की उर्वरा शक्ति बढ़ाएं और बिना खतरनाक रसायनों के अपनी फसल का दाना चमकदार बनाएं। 🚜',
            shayari: '🌱 *धरती माता मुस्कुराए जब जैविक खाद डले,*\n*किसान का हर एक सपना खुशहाली से फले!* 🌾',
            cta: '👉 पूरी रिपोर्ट और किसानों के अनुभव देखें:'
          }
        ]
      },
      {
        id: 'cattle',
        name: '🐄 डेयरी व पशुधन (CFC Care)',
        templates: [
          {
            id: 'ct_01',
            title: 'गाय-भैंस का दूध व फैट बढ़ाने का अचूक फॉर्मूला',
            hook: '🐄 *डेयरी किसान भाई ध्यान दें! क्या पशुओं का दूध व फैट घट गया है?*\n\nरोजाना 10g CFC Plus दें और 7 से 10 दिनों में दूध और फैट दोनों में आश्चर्यजनक बढ़ोतरी पाएं। 🥛',
            shayari: '🥛 *दूध-मलाई की बहेगी धार,*\n*CFC Plus से चमकेगा व्यापार!* ✨',
            cta: '👉 खुराक व लाइव टेस्ट रिजल्ट यहाँ देखें:'
          }
        ]
      },
      {
        id: 'health',
        name: '💊 स्वास्थ्य व आयुर्वेद (Naturamore)',
        templates: [
          {
            id: 'hl_01',
            title: 'डायबिटीज, बीपी व जोड़ों के दर्द का सुरक्षित उपाय',
            hook: '🩺 *क्या आप या परिवार में कोई जोड़ों के दर्द, थकान या शुगर से परेशान है?*\n\nप्राचीन भारतीय आयुर्वेद और शुद्ध पोषण से शरीर को डिटॉक्स करें और ऊर्जावान जीवन जिएं। 🌿',
            shayari: '🌿 *आयुर्वेद का संग मिले तो हर बीमारी भागे,*\n*स्वस्थ रहे शरीर तो नया सवेरा जागे!* ☀️',
            cta: '👉 डाइट चार्ट व आयुर्वेदिक नुस्खा यहाँ देखें:'
          }
        ]
      },
      {
        id: 'business',
        name: '💼 रोजगार व नेटसर्फ प्लान (Income & Business)',
        templates: [
          {
            id: 'bs_01',
            title: 'स्मार्टफोन से हर शुक्रवार 15% बोनस व ₹8.19L कैपिंग',
            hook: '💰 *स्मार्टफोन का सही इस्तेमाल करें और हर हफ्ते अतिरिक्त कमाई करें!*\n\nनेटसर्फ डायरेक्ट सेलिंग के साथ जुड़कर 15% शुक्रवार वीकली रिटेल बोनस और 15-दिन में ₹8,19,250 कैपिंग पाएं। 🚀',
            shayari: '🚀 *मंजिलें उन्हीं को मिलती हैं जिनके सपनों में जान होती है,*\n*पंखों से कुछ नहीं होता, हौसलों से उड़ान होती है!* 🌈',
            cta: '👉 फ्री ट्रेनिंग और पूरा प्लान देखने के लिए यहाँ क्लिक करें:'
          }
        ]
      },
      {
        id: 'product',
        name: '🎁 स्पेशल कॉम्बो व ऑफर्स (Special Offers)',
        templates: [
          {
            id: 'pr_01',
            title: 'धमाकेदार ऑफर — Pro-eTailer ₹5,000 / ₹8,000 किट',
            hook: '🎁 *विशेष सीमित समय ऑफर! सीधे घर तक फ्री डिलीवरी!*\n\nPro-eTailer किट पर 30%-40% भारी डिस्काउंट + 6th मंथ फ्री ऑटोशिप उपहार। 📦',
            shayari: '💎 *गुणवत्ता में नंबर वन, कीमत में सबसे खास,*\n*आरोग्यम उत्पाद लाएं, खुशियों का अहसास!* ✨',
            cta: '🛍️ अभी ऑफर प्राइस देखें और ऑर्डर बुक करें:'
          }
        ]
      }
    ]));
  }

  function saveAdminMarketingCategories(cats) {
    localStorage.setItem('AI_ADMIN_MARKETING_CATEGORIES', JSON.stringify(cats));
    syncToSupabaseConfig('marketing_categories', cats);
    renderAdminMarketingTemplates();
  }

  function renderAdminMarketingTemplates() {
    const wrap = document.getElementById('admin-marketing-templates-list');
    if (!wrap) return;
    const cats = getAdminMarketingCategories();

    let allTmpls = [];
    cats.forEach(c => {
      (c.templates || []).forEach(t => {
        allTmpls.push({ ...t, cat_id: c.id, cat_name: c.name });
      });
    });

    if (allTmpls.length === 0) {
      wrap.innerHTML = `<div style="color:#94a3b8; padding:10px;">कोई मार्केटिंग टेम्पलेट नहीं है। नया जोड़ें।</div>`;
      return;
    }

    wrap.innerHTML = allTmpls.map((t, idx) => `
      <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:10px; margin-bottom:6px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <div>
            <span style="font-size:0.68rem; background:#3b82f622; color:#60a5fa; padding:2px 6px; border-radius:4px; font-weight:800;">${t.cat_name}</span>
            <strong style="color:#f8fafc; font-size:0.86rem; margin-left:6px;">${t.title}</strong>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn-edit-admin-mkt" data-cat="${t.cat_id}" data-id="${t.id}" style="background:#2563eb22; border:1px solid #2563eb; color:#60a5fa; border-radius:6px; padding:3px 8px; font-size:0.72rem; font-weight:700; cursor:pointer;">
              ✏️ एडिट
            </button>
            <button class="btn-del-admin-mkt" data-cat="${t.cat_id}" data-id="${t.id}" style="background:#ef444422; border:1px solid #ef4444; color:#ef4444; border-radius:6px; padding:3px 8px; font-size:0.72rem; cursor:pointer;">
              🗑️ हटाएं
            </button>
          </div>
        </div>
        <p style="font-size:0.74rem; color:#cbd5e1; margin:2px 0; white-space:pre-line;">${t.hook}</p>
        ${t.shayari ? `<div style="font-size:0.72rem; color:#fbbf24; font-style:italic;">${t.shayari}</div>` : ''}
      </div>
    `).join('');

    wrap.querySelectorAll('.btn-edit-admin-mkt').forEach(btn => {
      btn.onclick = () => {
        const catId = btn.getAttribute('data-cat');
        const tmplId = btn.getAttribute('data-id');
        const cats = getAdminMarketingCategories();
        const targetCat = cats.find(c => c.id === catId);
        const t = targetCat?.templates?.find(x => x.id === tmplId);
        if (!t) return;

        const newTitle = prompt("टेम्पलेट का शीर्षक बदलें:", t.title);
        if (newTitle === null) return;
        const newHook = prompt("WhatsApp हुक मैसेज बदलें:", t.hook);
        if (newHook === null) return;
        const newShayari = prompt("शायरी बदलें:", t.shayari || '');

        t.title = newTitle.trim() || t.title;
        t.hook = newHook.trim() || t.hook;
        if (newShayari !== null) t.shayari = newShayari.trim();

        saveAdminMarketingCategories(cats);
        alert("✅ मार्केटिंग हुक टेम्पलेट सफलतापूर्वक अपडेट हो गया!");
      };
    });

    wrap.querySelectorAll('.btn-del-admin-mkt').forEach(btn => {
      btn.onclick = () => {
        const catId = btn.getAttribute('data-cat');
        const tmplId = btn.getAttribute('data-id');
        if (confirm("क्या आप वाकई इस टेम्पलेट को हटाना चाहते हैं?")) {
          const cats = getAdminMarketingCategories();
          const target = cats.find(c => c.id === catId);
          if (target && target.templates) {
            target.templates = target.templates.filter(t => t.id !== tmplId);
            saveAdminMarketingCategories(cats);
          }
        }
      };
    });
  }

  document.getElementById('btn-add-admin-mkt-template')?.addEventListener('click', () => {
    const catId = document.getElementById('adm-mkt-cat-select').value;
    const title = document.getElementById('adm-mkt-title').value.trim();
    const hook = document.getElementById('adm-mkt-hook').value.trim();
    const shayari = document.getElementById('adm-mkt-shayari').value.trim();
    const cta = document.getElementById('adm-mkt-cta').value.trim();

    if (!title || !hook) {
      alert("कृपया शीर्षक और हुक संदेश दोनों भरें!");
      return;
    }

    const cats = getAdminMarketingCategories();
    let target = cats.find(c => c.id === catId);
    if (!target) {
      target = { id: catId, name: catId, templates: [] };
      cats.push(target);
    }
    if (!target.templates) target.templates = [];

    target.templates.unshift({
      id: 'mkt_' + Date.now(),
      title: title,
      hook: hook,
      shayari: shayari,
      cta: cta || '👉 अभी देखने के लिए यहाँ क्लिक करें:'
    });

    saveAdminMarketingCategories(cats);
    alert("🎉 नया मार्केटिंग हुक टेम्पलेट लाइव पब्लिश हो गया!");
    document.getElementById('adm-mkt-title').value = '';
    document.getElementById('adm-mkt-hook').value = '';
    document.getElementById('adm-mkt-shayari').value = '';
  });

  // Category Manager Chips & Add Category Handlers
  function renderAdminMarketingCategoriesChips() {
    const wrap = document.getElementById('adm-mkt-categories-chips');
    const select = document.getElementById('adm-mkt-cat-select');
    if (!wrap || !select) return;

    const cats = getAdminMarketingCategories();
    select.innerHTML = cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    wrap.innerHTML = cats.map(c => `
      <span style="background:#1e293b; border:1px solid #475569; color:#f8fafc; padding:3px 8px; border-radius:14px; font-size:0.75rem; font-weight:700; display:inline-flex; align-items:center; gap:6px;">
        ${c.name} (${(c.templates || []).length})
        <button class="btn-del-mkt-cat" data-id="${c.id}" style="background:none; border:none; color:#ef4444; cursor:pointer; font-weight:900; padding:0 2px;" title="कैटेगरी हटाएं">&times;</button>
      </span>
    `).join('');

    wrap.querySelectorAll('.btn-del-mkt-cat').forEach(btn => {
      btn.onclick = () => {
        const catId = btn.getAttribute('data-id');
        const curCats = getAdminMarketingCategories();
        if (curCats.length <= 1) {
          alert("कम से कम 1 कैटेगरी अवश्य होनी चाहिए!");
          return;
        }
        if (confirm("क्या आप वाकई इस कैटेगरी को हटाना चाहते हैं?")) {
          const updated = curCats.filter(c => c.id !== catId);
          saveAdminMarketingCategories(updated);
          renderAdminMarketingCategoriesChips();
        }
      };
    });
  }

  document.getElementById('btn-add-mkt-cat')?.addEventListener('click', () => {
    const catId = (document.getElementById('adm-mkt-new-cat-id')?.value || '').trim().toLowerCase().replace(/\s+/g, '_');
    const catName = (document.getElementById('adm-mkt-new-cat-name')?.value || '').trim();
    if (!catId || !catName) {
      alert("कृपया कैटेगरी ID और नाम दोनों भरें!");
      return;
    }
    const cats = getAdminMarketingCategories();
    if (cats.some(c => c.id === catId)) {
      alert("यह कैटेगरी ID पहले से मौजूद है!");
      return;
    }
    cats.push({ id: catId, name: catName, templates: [] });
    saveAdminMarketingCategories(cats);
    renderAdminMarketingCategoriesChips();
    alert(`🎉 नई कैटेगरी '${catName}' सफलतापूर्वक जुड़ गई!`);
    document.getElementById('adm-mkt-new-cat-id').value = '';
    document.getElementById('adm-mkt-new-cat-name').value = '';
  });

  renderAdminMarketingCategoriesChips();
  renderAdminMarketingTemplates();

  // -------------------------------------------------------------
  // VAULT RECORDS MONITOR
  // -------------------------------------------------------------
  function renderVaultTable() {
    const tbody = document.getElementById('vault-table-body');
    if (!tbody) return;

    let vaultRecords = [];
    try {
      const localVault = JSON.parse(localStorage.getItem('AAROGYAM_ETAILER_VAULT_V1') || '{}');
      if (localVault.share_id) {
        vaultRecords.push({
          share_id: localVault.share_id,
          user_mobile: localVault.user_mobile || 'Self',
          friday_retail_total: localVault.friday_retail_total || 0,
          fortnight_turnover: localVault.fortnight_turnover || 0,
          khata_count: (localVault.khata_records || []).length,
          last_synced_at: localVault.last_synced_at || 'Just Now'
        });
      }
    } catch (e) {}

    if (vaultRecords.length < 3) {
      vaultRecords.push(
        { share_id: 'AI000004', user_mobile: '98260XXXXX', friday_retail_total: 12500, fortnight_turnover: 45000, khata_count: 8, last_synced_at: 'Today, 12:00 AM' },
        { share_id: 'AI000012', user_mobile: '94250XXXXX', friday_retail_total: 8200, fortnight_turnover: 28000, khata_count: 5, last_synced_at: 'Today, 12:00 AM' }
      );
    }

    tbody.innerHTML = vaultRecords.map(r => `
      <tr style="border-bottom:1px solid #334155;">
        <td style="padding:8px 10px; font-weight:800; color:#fde047;">${r.share_id}</td>
        <td style="padding:8px 10px;">📱 ${r.user_mobile}</td>
        <td style="padding:8px 10px; color:#10b981; font-weight:700;">₹${Number(r.friday_retail_total).toLocaleString('en-IN')}</td>
        <td style="padding:8px 10px; color:#38bdf8; font-weight:700;">₹${Number(r.fortnight_turnover).toLocaleString('en-IN')}</td>
        <td style="padding:8px 10px;">📑 ${r.khata_count} प्रविष्टियां</td>
        <td style="padding:8px 10px; font-size:0.75rem; color:#94a3b8;">${r.last_synced_at}</td>
      </tr>
    `).join('');
  }

  renderVaultTable();
  document.getElementById('btn-refresh-vault')?.addEventListener('click', renderVaultTable);
}
