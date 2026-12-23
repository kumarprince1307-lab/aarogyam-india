/* Admin User Details Page — Complete UCAS Data Integration */

import { initAdminLayout } from './admin-main.js';
import {
  fetchUserDetails,
  fetchUserUcasDetail,
  updateUserStatus,
  fetchAvailableBooks,
  addManualPurchase,
  deletePurchase,
  updateUserPermissionAdmin,
  updateUserProfileAdmin,
  fetchAllUsersAdmin
} from './admin-api.js';

function renderSubscriptionSection(sub) {
  if (!sub) return '';
  const sDate = sub.startDate ? new Date(sub.startDate).toLocaleDateString('en-GB') : '-';
  const eDate = sub.expiryDate ? new Date(sub.expiryDate).toLocaleDateString('en-GB') : '-';

  return `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section-title">💳 Subscription Details (eBook & Direct)</div>
        <span class="admin-pill ${sub.isActive ? 'active' : ''}" style="font-weight:800;">${sub.status}</span>
      </div>
      <div class="admin-data-grid">
        <div class="admin-data-card"><h4>Plan</h4><p><strong>${sub.plan || 'Basic (1 Year)'}</strong></p></div>
        <div class="admin-data-card"><h4>Subscriber</h4><p><strong style="color:${sub.subscriber === 'YES' ? '#10b981' : '#64748b'};">${sub.subscriber}</strong></p></div>
        <div class="admin-data-card"><h4>Source</h4><p><span class="admin-pill" style="font-size:0.75rem;">${sub.source}</span></p></div>
        <div class="admin-data-card"><h4>Amount</h4><p><strong style="color:#10b981;">${sub.amount}</strong></p></div>
        <div class="admin-data-card"><h4>Start Date (Purchase Date)</h4><p>${sDate}</p></div>
        <div class="admin-data-card"><h4>Expiry Date (1 Year - 1 Day)</h4><p>${eDate}</p></div>
        <div class="admin-data-card"><h4>Payment / Order ID</h4><p><code>${sub.paymentId || 'N/A'}</code></p></div>
        <div class="admin-data-card"><h4>Days Remaining</h4><p><strong>${sub.daysRemaining || 0} Days</strong></p></div>
      </div>
      <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);border-radius:12px;padding:12px;margin-top:12px;font-size:0.85rem;">
        <strong style="color:#10b981;">💡 Subscription Rule:</strong> eBook खरीद तारीख (<strong>${sDate}</strong>) ही सब्सक्रिप्शन Start Date है। Expiry Date 1 वर्ष - 1 दिन (<strong>${eDate}</strong>) लागू है।
      </div>
    </div>
  `;
}

function renderPhonebookSection(phonebook) {
  return `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section-title">📱 User Phonebook (${(phonebook || []).length} Contacts)</div>
      </div>
      ${(!phonebook || phonebook.length === 0) ? `
        <div class="admin-empty-sm">इस यूजर की फोनबुक में कोई संपर्क नहीं है।</div>
      ` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Mobile</th>
                <th>Place</th>
                <th>Source</th>
                <th>Added Date</th>
              </tr>
            </thead>
            <tbody>
              ${phonebook.map((c, i) => {
    const sMob = String(c.mobile || '').replace(/\D/g, '');
    return `
                  <tr>
                    <td><strong>#${i + 1}</strong></td>
                    <td><strong>${c.name}</strong></td>
                    <td>
                      <div style="display:flex;align-items:center;gap:6px;">
                        <a href="tel:${sMob}" class="admin-subtle-link" style="font-weight:600;">📞 ${c.mobile}</a>
                        ${sMob ? `<a href="https://wa.me/91${sMob.length === 10 ? '91' + sMob : sMob}" target="_blank" class="admin-button small-button icon-button" style="background:#25D366;color:#fff;padding:2px 6px;font-size:0.75rem;" title="WhatsApp">💬</a>` : ''}
                      </div>
                    </td>
                    <td>${c.place || '-'}</td>
                    <td><span class="admin-pill" style="font-size:0.72rem;">${c.source || 'manual'}</span></td>
                    <td>${c.created_at ? new Date(c.created_at).toLocaleDateString('en-GB') : '-'}</td>
                  </tr>
                `;
  }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderSurveySection(surveys) {
  return `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section-title">📋 User Surveys (${(surveys || []).length} Records)</div>
      </div>
      ${(!surveys || surveys.length === 0) ? `
        <div class="admin-empty-sm">इस यूजर द्वारा कोई सर्वे दर्ज नहीं किया गया है।</div>
      ` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Mobile</th>
                <th>Category</th>
                <th>Place / District</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${surveys.map((s, i) => {
    const sMob = String(s.mobile || '').replace(/\D/g, '');
    const cats = Array.isArray(s.selected_categories) ? s.selected_categories.join(', ') : (s.selected_categories || 'agriculture');
    return `
                  <tr>
                    <td><strong>#${i + 1}</strong></td>
                    <td><strong>${s.name}</strong></td>
                    <td>
                      <div style="display:flex;align-items:center;gap:6px;">
                        <a href="tel:${sMob}" class="admin-subtle-link" style="font-weight:600;">📞 ${s.mobile}</a>
                        ${sMob ? `<a href="https://wa.me/91${sMob.length === 10 ? '91' + sMob : sMob}" target="_blank" class="admin-button small-button icon-button" style="background:#25D366;color:#fff;padding:2px 6px;font-size:0.75rem;" title="WhatsApp">💬</a>` : ''}
                      </div>
                    </td>
                    <td><span class="admin-pill active" style="font-size:0.72rem;">${cats.toUpperCase()}</span></td>
                    <td>${s.village || s.district || '-'}</td>
                    <td>${s.created_at ? new Date(s.created_at).toLocaleDateString('en-GB') : '-'}</td>
                    <td>
                      <button type="button" class="admin-button small-button btn-view-survey-json" data-answers='${JSON.stringify(s.category_answers || {})}'>
                        View Answers
                      </button>
                    </td>
                  </tr>
                `;
  }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderSharingSection(landingPages, detail) {
  const origin = window.location.origin || 'https://aarogyamindia.online';
  return `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section-title">🎯 User Landing Pages & Sharing (${(landingPages || []).length} Pages)</div>
      </div>
      ${(!landingPages || landingPages.length === 0) ? `
        <div class="admin-empty-sm">इस यूजर ने अभी कोई लैंडिंग पेज नहीं बनाया है।</div>
      ` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>LP ID</th>
                <th>Title</th>
                <th>Category</th>
                <th>Content</th>
                <th>Surveys</th>
                <th>Created Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${landingPages.map(lp => {
    const publicUrl = `${origin}/ucas/landing.html?id=${lp.id}&share_id=${lp.share_id || detail.shareId || 'AI000004'}`;
    return `
                  <tr>
                    <td><code>${lp.id}</code></td>
                    <td><strong>${lp.title}</strong></td>
                    <td><span class="admin-pill" style="font-size:0.72rem;">${(lp.category || '').toUpperCase()}</span></td>
                    <td>${lp.content_type === 'youtube' ? '🎬 YouTube' : '🖼️ Image'}</td>
                    <td><strong style="color:#10b981;">${lp.response_count || 0} Surveys</strong></td>
                    <td>${lp.created_at ? new Date(lp.created_at).toLocaleDateString('en-GB') : '-'}</td>
                    <td>
                      <a href="${publicUrl}" target="_blank" class="admin-button small-button">
                        View Page
                      </a>
                    </td>
                  </tr>
                `;
  }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderUserWebinarSection(surveys, detail) {
  const wbAttendees = (surveys || []).filter(s => {
    const cAns = s.category_answers || {};
    return cAns.event_type === 'webinar_registration' || cAns.event_type === 'webinar_attendance' || s.occupation === 'attendee' || s.selected_categories === 'webinar_lead' || Boolean(cAns.webinar_id);
  });

  const origin = window.location.origin || 'https://aarogyamindia.online';
  const userWebinarLink = `${origin}/webinar.html?ref=${encodeURIComponent(detail.shareId || detail.referralToken || detail.mobile || 'AI000004')}`;
  const joinedCount = wbAttendees.filter(a => (a.category_answers?.event_type === 'webinar_attendance' || Boolean(a.category_answers?.joined_at))).length;
  const leadsCount = wbAttendees.length;
  const turnoutRate = leadsCount ? Math.round((joinedCount / leadsCount) * 100) : 0;

  return `
    <div class="admin-section" style="border: 1.5px solid rgba(59,130,246,0.35); background: rgba(15,23,42,0.65);">
      <div class="admin-section-header" style="flex-wrap:wrap; gap:10px;">
        <div class="admin-section-title" style="display:flex; align-items:center; gap:8px;">
          <span>🎥</span>
          <span>User Webinar Performance & Leads (${leadsCount} Leads)</span>
        </div>
        <div style="display:flex; gap:8px;">
          <a href="${userWebinarLink}" target="_blank" class="admin-button small-button" style="background:#2563eb; color:#fff; font-weight:700; text-decoration:none;">
            🔗 Open Webinar Page
          </a>
        </div>
      </div>

      <!-- Personal Webinar Referral Link Bar -->
      <div style="background: rgba(37,99,235,0.08); border: 1.5px dashed #3b82f6; border-radius: 10px; padding: 12px 14px; margin-bottom: 14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <span style="font-size:0.75rem; font-weight:700; color:#93c5fd; display:block;">🌐 इस यूजर का व्यक्तिगत वेबिनार आमंत्रण लिंक:</span>
          <code style="font-size:0.85rem; font-weight:700; color:#60a5fa;">${userWebinarLink}</code>
        </div>
        <div style="display:flex; gap:6px;">
          <button type="button" class="admin-button small-button" onclick="navigator.clipboard.writeText('${userWebinarLink}'); alert('लिंक कॉपी हो गया!');" style="background:#0f172a; border:1px solid #3b82f6; color:#93c5fd; font-weight:700;">
            📋 कॉपी लिंक
          </button>
          <a href="https://api.whatsapp.com/send?text=${encodeURIComponent(`🌾 *आरोग्यम इंडिया लाइव कृषि वेबिनार*\n\n👉 *मुफ्त रजिस्ट्रेशन व ज़ूम लिंक:*\n${userWebinarLink}`)}" target="_blank" class="admin-button small-button" style="background:#25D366; color:#fff; font-weight:700; text-decoration:none;">
            💬 WhatsApp शेयर
          </a>
        </div>
      </div>

      <!-- 3 Metrics Grid -->
      <div class="admin-data-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:12px; margin-bottom:14px;">
        <div class="admin-data-card" style="border-left: 3px solid #3b82f6;">
          <h4>कुल वेबिनार रजिस्ट्रेशन</h4>
          <p><strong style="font-size:1.3rem; color:#60a5fa;">${leadsCount}</strong> <span style="font-size:0.8rem; color:#94a3b8;">Leads</span></p>
        </div>
        <div class="admin-data-card" style="border-left: 3px solid #10b981;">
          <h4>ज़ूम में शामिल हुए (Live Joined)</h4>
          <p><strong style="font-size:1.3rem; color:#34d399;">${joinedCount}</strong> <span style="font-size:0.8rem; color:#94a3b8;">Attendees</span></p>
        </div>
        <div class="admin-data-card" style="border-left: 3px solid #f59e0b;">
          <h4>टर्नआउट कन्वर्जन दर</h4>
          <p><strong style="font-size:1.3rem; color:#fbbf24;">${turnoutRate}%</strong></p>
        </div>
      </div>

      <!-- Attendees Table -->
      ${wbAttendees.length === 0 ? `
        <div class="admin-empty-sm">इस यूजर के रेफरल लिंक से अभी कोई वेबिनार रजिस्ट्रेशन दर्ज नहीं हुआ है।</div>
      ` : `
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>किसान का नाम</th>
                <th>मोबाइल नंबर</th>
                <th>स्थान / जिला</th>
                <th>रजिस्ट्रेशन तारीख</th>
                <th>अटेंडेंस स्थिति</th>
                <th>फॉलो-अप</th>
              </tr>
            </thead>
            <tbody>
              ${wbAttendees.map((att, i) => {
    const sMob = String(att.mobile || '').replace(/\D/g, '');
    const waMob = sMob.length === 10 ? '91' + sMob : sMob;
    const waMsg = encodeURIComponent(`नमस्ते ${att.name} जी! मैं आरोग्यम इंडिया से बात कर रहा हूँ। आपने हमारे लाइव वेबिनार में भाग लिया था...`);
    const isJoined = att.category_answers?.event_type === 'webinar_attendance' || Boolean(att.category_answers?.joined_at);
    const regDate = att.category_answers?.registered_at || att.created_at;
    return `
                  <tr>
                    <td><strong>#${i + 1}</strong></td>
                    <td><strong>${att.name}</strong></td>
                    <td><a href="tel:${sMob}" class="admin-subtle-link" style="font-weight:700;">📞 ${att.mobile}</a></td>
                    <td>${att.district || att.village || att.state || '-'}</td>
                    <td>${regDate ? new Date(regDate).toLocaleDateString('en-GB') : '-'}</td>
                    <td>
                      ${isJoined
        ? `<span class="admin-pill active" style="font-weight:800; font-size:0.72rem;">🟢 Live Joined</span>`
        : `<span class="admin-pill" style="font-weight:700; font-size:0.72rem; opacity:0.8;">⏳ Registered</span>`
      }
                    </td>
                    <td>
                      <a href="https://wa.me/${waMob}?text=${waMsg}" target="_blank" class="admin-button small-button" style="background:#25D366; color:#fff; padding:2px 8px; font-weight:700; font-size:0.75rem; text-decoration:none; display:inline-flex; align-items:center; gap:4px;">
                        <span>💬</span> <span>WhatsApp</span>
                      </a>
                    </td>
                  </tr>
                `;
  }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderActivitySection(activityLogs) {
  return `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section-title">⚡ Real Activity Summary (${(activityLogs || []).length} Events)</div>
      </div>
      ${(!activityLogs || activityLogs.length === 0) ? `
        <div class="admin-empty-sm">कोई गतिविधि दर्ज नहीं है।</div>
      ` : `
        <ul class="admin-activity-list" style="max-height:300px;overflow-y:auto;">
          ${activityLogs.map(item => `
            <li>
              <strong>${item.date ? new Date(item.date).toLocaleString('en-GB') : '-'}</strong> — 
              <span style="font-weight:700;">${item.action}</span> 
              <span style="color:var(--admin-muted);font-size:0.85rem;">(${item.detail || ''})</span>
            </li>
          `).join('')}
        </ul>
      `}
    </div>
  `;
}

export const ALL_PERMISSIONS_26 = [
  // 🌟 1. UCAS Media & Marketing Services Permissions (6 Core Services)
  { key: 'image', label: '🖼️ Image Landing Page Post', short: '🖼️ Image', desc: 'इमेज लैंडिंग पेज बनाने की अनुमति', defaultOff: false, isMedia: true, category: 'Media Services' },
  { key: 'youtube', label: '🎥 YouTube Video Post', short: '🎥 YouTube', desc: 'यूट्यूब वीडियो लैंडिंग पेज बनाने की अनुमति', defaultOff: true, isMedia: true, category: 'Media Services' },
  { key: 'facebook', label: '📸 FB/Insta Reel Post', short: '📸 FB/Insta', desc: 'फेसबुक व इंस्टाग्राम रील पोस्ट की अनुमति', defaultOff: true, isMedia: true, category: 'Media Services' },
  { key: 'product_landing', label: '🛒 Product Landing Page', short: '🛒 Product', desc: 'प्रोडक्ट लैंडिंग पेज बनाने व प्रबंधित करने की अनुमति', defaultOff: false, isMedia: true, category: 'Media Services' },
  { key: 'webinar_landing', label: '🎥 Webinar & Live Events', short: '🎥 Webinar', desc: 'वेबिनार लैंडिंग पेज व ज़ूम इवेंट्स की अनुमति', defaultOff: true, isMedia: true, category: 'Media Services' },
  { key: 'hook_templates', label: '✍️ Hook & Shayari Templates', short: '✍️ Shayari', desc: 'हुक व शायरी टेम्पलेट्स का उपयोग करने की अनुमति', defaultOff: false, isMedia: true, category: 'Media Services' },

  // 🛡️ 2. Standard Platform & Profile Permissions (20 Platform Permissions)
  { key: 'profile_view', label: 'Profile View', short: 'Profile View', desc: 'प्रोफाइल देखने की अनुमति', defaultOff: false, category: 'Platform' },
  { key: 'profile_edit', label: 'Profile Edit', short: 'Profile Edit', desc: 'प्रोफाइल एडिट करने की अनुमति', defaultOff: false, category: 'Platform' },
  { key: 'survey_access', label: 'Survey Access', short: 'Survey Acc', desc: 'सर्वे मॉड्यूल एक्सेस', defaultOff: false, category: 'Platform' },
  { key: 'survey_create', label: 'Survey Create', short: 'Survey Add', desc: 'नया सर्वे सबमिट करना', defaultOff: false, category: 'Platform' },
  { key: 'survey_view', label: 'Survey View', short: 'Survey View', desc: 'सर्वे रिकॉर्ड देखना', defaultOff: false, category: 'Platform' },
  { key: 'phonebook_view', label: 'Phonebook View', short: 'Phone View', desc: 'फोनबुक संपर्क देखना', defaultOff: false, category: 'Platform' },
  { key: 'phonebook_add', label: 'Phonebook Add', short: 'Phone Add', desc: 'नया संपर्क जोड़ना', defaultOff: false, category: 'Platform' },
  { key: 'phonebook_import', label: 'Phonebook Import', short: 'Phone Imp', desc: 'फोन व CSV इम्पोर्ट', defaultOff: false, category: 'Platform' },
  { key: 'marketing_view', label: 'Marketing View', short: 'Mktg View', desc: 'मार्केटिंग सेंटर देखना', defaultOff: false, category: 'Platform' },
  { key: 'marketing_create', label: 'Marketing Create', short: 'Mktg Create', desc: 'मैसेज और कैंपेन बनाना', defaultOff: false, category: 'Platform' },
  { key: 'landing_page_view', label: 'Landing Page View', short: 'LP View', desc: 'लैंडिंग पेज सूची देखना', defaultOff: false, category: 'Platform' },
  { key: 'landing_page_create', label: 'Landing Page Create', short: 'LP Create', desc: 'नया लैंडिंग पेज बनाना', defaultOff: false, category: 'Platform' },
  { key: 'landing_page_share', label: 'Landing Page Share', short: 'LP Share', desc: 'लैंडिंग पेज शेयर करना', defaultOff: false, category: 'Platform' },
  { key: 'library_view', label: 'Library View', short: 'Library', desc: 'डिजिटल लाइब्रेरी एक्सेस', defaultOff: false, category: 'Platform' },
  { key: 'subscription_view', label: 'Subscription View', short: 'Sub View', desc: 'सब्सक्रिप्शन विवरण देखना', defaultOff: false, category: 'Platform' },
  { key: 'user_name_visible', label: 'User Name Visible', short: 'Name Vis.', desc: 'सार्वजनिक नाम प्रदर्शन (Default OFF)', defaultOff: true, category: 'Platform' },
  { key: 'directory_visible', label: 'Directory Visible', short: 'Dir Vis.', desc: 'सार्वजनिक डायरेक्टरी लिस्टिंग (Default OFF)', defaultOff: true, category: 'Platform' },
  { key: 'referral_mobile_visible', label: 'Ref. Mobile Visible', short: 'Ref. Mob Vis', desc: 'डायरेक्ट रेफरल मोबाइल नंबर दिखाना', defaultOff: false, category: 'Platform' },
  { key: 'admin_center_visible', label: 'Admin Center Page', short: 'Admin Center', desc: 'My Profile में Admin Center पेज दिखना (Default OFF)', defaultOff: true, category: 'Platform' },
  { key: 'admin_permissions_manage', label: 'Admin Perms Manage', short: 'Admin Perms', desc: 'My Profile Admin Center में परमिशन ऑन/ऑफ की अनुमति (Default OFF)', defaultOff: true, category: 'Platform' }
];

function renderPermissionsSection(userId, userPerms) {
  const map = {};
  (userPerms || []).forEach(p => {
    if (p.permission_key) map[p.permission_key] = Boolean(p.allowed);
  });

  // Check local UCAS media cache
  try {
    const local = JSON.parse(localStorage.getItem(`UCAS_MEDIA_PERMS_${userId}`) || '{}');
    Object.keys(local).forEach(k => {
      if (typeof local[k] !== 'undefined') map[k] = Boolean(local[k]);
    });
  } catch (e) { }

  const mediaPerms = ALL_PERMISSIONS_26.filter(p => p.isMedia);
  const standardPerms = ALL_PERMISSIONS_26.filter(p => !p.isMedia);

  function renderCard(p) {
    const isAllowed = typeof map[p.key] !== 'undefined' ? map[p.key] : !p.defaultOff;
    return `
      <div class="admin-data-card" style="display:flex;justify-content:space-between;align-items:center;padding:12px;border-left: 3px solid ${p.isMedia ? '#10b981' : '#3b82f6'};">
        <div style="flex: 1; padding-right: 8px;">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px;">
            <code style="font-size:0.82rem;font-weight:700;color:var(--admin-text);">${p.key}</code>
            ${p.isMedia ? '<span style="font-size:0.68rem;background:rgba(16,185,129,0.15);color:#10b981;padding:1px 5px;border-radius:4px;font-weight:700;">Media</span>' : ''}
            ${p.defaultOff ? '<span style="font-size:0.68rem;background:rgba(245,158,11,0.15);color:#f59e0b;padding:1px 5px;border-radius:4px;font-weight:700;">Def OFF</span>' : ''}
          </div>
          <div style="font-size:0.75rem;color:var(--admin-muted);">${p.label}</div>
        </div>
        <label style="display:inline-flex;align-items:center;cursor:pointer;gap:6px;flex-shrink:0;">
          <input type="checkbox" class="user-perm-toggle" data-user-id="${userId}" data-perm-key="${p.key}" ${isAllowed ? 'checked' : ''} style="transform:scale(1.25);cursor:pointer;">
          <span class="perm-status-label" style="font-size:0.82rem;font-weight:800;min-width:28px;color:${isAllowed ? '#10b981' : '#ef4444'};">${isAllowed ? 'ON' : 'OFF'}</span>
        </label>
      </div>
    `;
  }

  return `
    <div class="admin-section">
      <div class="admin-section-header" style="flex-wrap: wrap; gap: 10px;">
        <div>
          <div class="admin-section-title" style="margin-bottom: 2px;">🛡️ User Permissions Matrix (Total 26 Permissions)</div>
          <span style="font-size:0.78rem;color:var(--admin-muted);">6 Media & Marketing Services + 20 Platform Permissions (Live Supabase & Cache Sync)</span>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" id="btn-detail-perm-safe" class="admin-button small-button" style="background:#3b82f6;color:#fff;font-weight:700;">
            🛡️ Safe Default
          </button>
          <button type="button" id="btn-detail-perm-all-on" class="admin-button small-button" style="background:#10b981;color:#fff;font-weight:700;">
            👑 All 26 ON
          </button>
          <button type="button" id="btn-detail-perm-all-off" class="admin-button small-button" style="background:#ef4444;color:#fff;font-weight:700;">
            ✕ All 26 OFF
          </button>
        </div>
      </div>

      <!-- 1. Media & Marketing Services (6 Permissions) -->
      <div style="margin-bottom: 16px;">
        <div style="font-size: 0.85rem; font-weight: 800; color: #10b981; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
          <span>🌟 1. UCAS Media & Marketing Services (6 Permissions)</span>
        </div>
        <div class="admin-data-grid" style="grid-template-columns:repeat(auto-fill, minmax(250px, 1fr));gap:10px;">
          ${mediaPerms.map(renderCard).join('')}
        </div>
      </div>

      <!-- 2. Core Profile & Standard Platform (20 Permissions) -->
      <div>
        <div style="font-size: 0.85rem; font-weight: 800; color: #38bdf8; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
          <span>🛡️ 2. Core Profile & Platform Controls (20 Permissions)</span>
        </div>
        <div class="admin-data-grid" style="grid-template-columns:repeat(auto-fill, minmax(250px, 1fr));gap:10px;">
          ${standardPerms.map(renderCard).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderProfile(detail, ucasData) {
  if (!detail) return '<div class="admin-empty"><strong>User not found.</strong></div>';

  const sanitizedMobile = String(detail.mobile || '').replace(/\D/g, '');
  const mobileLink = sanitizedMobile
    ? `<a href="tel:${sanitizedMobile}" class="admin-subtle-link" title="Click to Call">📞 ${detail.mobile}</a>`
    : (detail.mobile || 'N/A');

  let whatsappButtonHTML = '';
  if (sanitizedMobile) {
    let whatsappNumber = sanitizedMobile;
    if (whatsappNumber.length === 10) {
      whatsappNumber = '91' + whatsappNumber;
    }
    const customerName = detail.name || 'Customer';
    const message = `नमस्ते ${customerName} जी, मैं आरोग्यम इंडिया से बात कर रहा हूँ।`;
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodedMessage}`;
    whatsappButtonHTML = `<a href="${whatsappUrl}" target="_blank" class="admin-button small-button" style="background:#25D366;color:#fff;border-color:#22c55e;padding:2px 8px;margin-left:8px;" title="WhatsApp Chat">💬 WhatsApp</a>`;
  }

  const sub = ucasData?.subscription || {};
  const phonebook = ucasData?.phonebook || [];
  const surveys = ucasData?.surveys || [];
  const landingPages = ucasData?.landingPages || [];
  const permissions = ucasData?.permissions || [];
  const activityLogs = ucasData?.activityLogs || [];
  const uProfile = ucasData?.profile || {};

  return `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section-title">👤 User Profile</div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="admin-pill ${detail.status === 'active' ? 'active' : ''}" style="font-weight:800;">${detail.status.toUpperCase()}</span>
          <button 
            class="admin-button small-button admin-status-toggle ${detail.status.toLowerCase()}"
            data-user-id="${detail.id}"
            data-current-status="${detail.status.toLowerCase()}"
            title="Toggle Status"
          >
            Toggle Status
          </button>
          <button 
            type="button"
            id="btn-open-edit-profile"
            class="admin-button small-button"
            data-user-id="${detail.id}"
            data-user-name="${(detail.name || '').replace(/"/g, '&quot;')}"
            data-user-mobile="${sanitizedMobile}"
            data-user-shareid="${(detail.shareId || '').replace(/"/g, '&quot;')}"
            style="background:#2563eb;color:#fff;border-color:#1d4ed8;font-weight:700;display:inline-flex;align-items:center;gap:4px;"
            title="नाम, मोबाइल नंबर व शेयर आईडी बदलें"
          >
            <span>✏️</span> Edit Profile
          </button>
        </div>
      </div>
      <div class="admin-data-grid">
        <div class="admin-data-card"><h4>User ID</h4><p><code>${detail.id}</code></p></div>
        <div class="admin-data-card"><h4>Share ID</h4><p><strong style="color:var(--admin-primary);">${detail.shareId || 'N/A'}</strong></p></div>
        <div class="admin-data-card"><h4>Name</h4><p><strong>${detail.name}</strong></p></div>
        <div class="admin-data-card">
          <h4>Mobile</h4>
          <p style="display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin: 0;">
            ${mobileLink}
            ${whatsappButtonHTML}
          </p>
        </div>
        <div class="admin-data-card"><h4>State / राज्य</h4><p>${uProfile.State || uProfile.state || '-'}</p></div>
        <div class="admin-data-card"><h4>District / जिला</h4><p>${uProfile.district || '-'}</p></div>
        <div class="admin-data-card"><h4>Area / Village</h4><p>${uProfile.village || '-'}</p></div>
        <div class="admin-data-card"><h4>Occupation / व्यवसाय</h4><p>${uProfile.occupation || '-'}</p></div>
        <div class="admin-data-card"><h4>Category</h4><p><span class="admin-pill" style="font-size:0.75rem;">${uProfile.category || 'Basic User'}</span></p></div>
        <div class="admin-data-card"><h4>Email</h4><p>${detail.email || 'N/A'}</p></div>
        <div class="admin-data-card"><h4>Registration Source</h4><p>${detail.source || 'N/A'}</p></div>
        <div class="admin-data-card"><h4>Joined Date & Time</h4><p>${detail.joinedDate || detail.joined || 'N/A'} ${detail.joinedTime || ''}</p></div>
        <div class="admin-data-card"><h4>Total Shares</h4><p><strong style="color:#38bdf8;">${detail.totalShares || 0}</strong></p></div>
        <div class="admin-data-card"><h4>Total Link Clicks</h4><p><strong style="color:#10b981;">${detail.totalClicks || 0}</strong></p></div>
      </div>
    </div>

    <!-- 1. Subscription Section -->
    ${renderSubscriptionSection(sub)}

    <!-- 1.5. My Team PIN & Device Security Section -->
    <div class="admin-section" style="border: 1.5px solid #3b82f6; background: rgba(15, 23, 42, 0.7); border-radius: 12px; padding: 18px; margin-bottom: 20px;">
      <div class="admin-section-header" style="margin-bottom: 12px; border-bottom: 1px solid rgba(59, 130, 246, 0.3); padding-bottom: 8px;">
        <div class="admin-section-title" style="color: #38bdf8; display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 1.05rem;">
          <span>🔐</span> <span>My Team सुरक्षा व PIN रीसेट (Leader Workbench Security)</span>
        </div>
      </div>
      <div id="user-team-sec-box" style="margin-bottom: 14px;">
        <div style="color: #94a3b8; font-size: 0.86rem;">सुरक्षा डेटा लोड हो रहा है...</div>
      </div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button type="button" id="btn-dtl-reset-pin" class="admin-button small-button" style="background: #f59e0b; color: #fff; font-weight: 800; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer;">
          🔄 PIN रीसेट करें
        </button>
        <button type="button" id="btn-dtl-reset-dev" class="admin-button small-button" style="background: #3b82f6; color: #fff; font-weight: 800; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer;">
          📱 डिवाइस टोकन हटाएं (Unbind)
        </button>
        <button type="button" id="btn-dtl-unlock-strikes" class="admin-button small-button" style="background: #10b981; color: #fff; font-weight: 800; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer;">
          ⏳ 15-मिनट लॉक हटाएं
        </button>
      </div>
    </div>

    <!-- 2. Phonebook Section -->
    ${renderPhonebookSection(phonebook)}

    <!-- 3. Survey Section -->
    ${renderSurveySection(surveys)}

    <!-- 4. Sharing & Landing Pages Section -->
    ${renderSharingSection(landingPages, detail)}

    <!-- 5. User Webinar Performance & Leads Report Section -->
    ${renderUserWebinarSection(surveys, detail)}

    <!-- 6. Real Activity Section -->
    ${renderActivitySection(activityLogs)}

    <!-- 7. Direct Referral Summary Section -->
    ${renderReferralInformation(detail)}

    <!-- 7.5 Aarogyam Sakhi AI Insights Section -->
    ${renderSakhiAiUserSection(detail)}

    <!-- 7.6 Toast, Notification & Book Reader History -->
    <div class="admin-section" id="user-toast-notif-reader-section">
      <div class="admin-section-header">
        <div class="admin-section-title">🔔 टोस्ट, नोटिफिकेशन और बुक रीडर हिस्ट्री</div>
      </div>
      <div class="admin-data-grid" style="margin-bottom:12px;">
        <div class="admin-data-card"><h4>🔔 सोशल टोस्ट क्लिक्स</h4><p><strong>${(detail.behaviorEvents || []).filter(e => e.event_type === 'toast_click').length}</strong></p></div>
        <div class="admin-data-card"><h4>🎬 वीडियो टोस्ट</h4><p><strong>${(detail.behaviorEvents || []).filter(e => e.event_type === 'video_toast').length}</strong></p></div>
        <div class="admin-data-card"><h4>📩 नोटिफिकेशन</h4><p><strong>${(detail.behaviorEvents || []).filter(e => e.event_type === 'notification_click' || e.event_type === 'notification_view').length}</strong></p></div>
        <div class="admin-data-card"><h4>📲 प्रमोशन शेयर</h4><p><strong>${(detail.behaviorEvents || []).filter(e => e.event_type === 'promo_share' || e.event_type === 'outreach_sent').length}</strong></p></div>
        <div class="admin-data-card"><h4>📖 पढ़ी गई किताबें</h4><p><strong>${(detail.behaviorEvents || []).filter(e => e.event_type === 'book_read').length}</strong></p></div>
      </div>
      ${((detail.behaviorEvents || []).filter(e => ['toast_click','video_toast','notification_click','notification_view','promo_share','outreach_sent','book_read'].includes(e.event_type)).length === 0) ? `
        <div class="admin-empty-sm">अभी तक कोई टोस्ट क्लिक, नोटिफिकेशन या बुक रीडर हिस्ट्री दर्ज नहीं हुई है।</div>
      ` : `
        <div class="admin-table-wrapper" style="max-height:220px;overflow-y:auto;">
          <table class="admin-table">
            <thead><tr><th>प्रकार</th><th>विवरण / किताब / टोस्ट</th><th>विषय</th><th>तारीख</th></tr></thead>
            <tbody>
              ${(detail.behaviorEvents || []).filter(e => ['toast_click','video_toast','notification_click','notification_view','promo_share','outreach_sent','book_read'].includes(e.event_type)).slice(0, 20).map(ev => `
                <tr>
                  <td><span class="admin-pill">${ev.event_type}</span></td>
                  <td>${ev.target_title || ev.target_id || '—'}</td>
                  <td>${ev.domain || ev.category || '—'}</td>
                  <td>${ev.created_at ? new Date(ev.created_at).toLocaleString('en-GB', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>

    <!-- 7.6 AarogyamTube Videos, Page Time & AI Interest Section -->
    ${renderUserBehaviorSection(detail)}

    <!-- 7. Purchases Section -->
    <div class="admin-section">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 8px;">
        <div class="admin-section-title" style="margin-bottom: 0;">💰 Purchase Orders</div>
        <button id="btn-open-add-purchase" class="admin-button small-button" style="display: inline-flex; align-items: center; gap: 6px;">
          <span style="font-size: 1.1rem; font-weight: bold; line-height: 1;">+</span> Add Purchase
        </button>
      </div>
      ${renderPurchases(detail.purchases)}
    </div>

    <!-- 8. Permissions Matrix Section -->
    ${renderPermissionsSection(detail.id, permissions)}
  `;
}

function renderUserBehaviorSection(detail) {
  const events = Array.isArray(detail?.behaviorEvents) ? detail.behaviorEvents : [];
  const summary = detail?.behaviorSummary || { videosViewed: 0, videosLiked: 0, totalSeconds: 0, topCategory: 'General' };
  const totalMins = summary.totalSeconds >= 60 ? `${Math.round(summary.totalSeconds / 60)}m` : `${summary.totalSeconds || 0}s`;

  const evBadges = {
    video_view: '<span class="admin-pill" style="background:rgba(56,189,248,0.15);color:#38bdf8;">👁️ वीडियो देखा</span>',
    video_like: '<span class="admin-pill" style="background:rgba(244,63,94,0.15);color:#f43f5e;">❤️ लाइक किया</span>',
    video_watch: '<span class="admin-pill" style="background:rgba(16,185,129,0.15);color:#34d399;">⏱️ वॉच टाइम</span>',
    page_time: '<span class="admin-pill" style="background:rgba(245,158,11,0.15);color:#fbbf24;">🌐 पेज पढ़ा</span>'
  };

  return `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section" id="user-ai-brain-card" style="margin-bottom:16px; border:1.5px solid #38bdf8; background:rgba(15,23,42,0.85);">
          <div class="admin-section-title" style="color:#38bdf8;">🧠 Central AI Brain प्रोफ़ाइल व स्कोर</div>
          <div id="user-ai-brain-body" style="font-size:0.86rem; color:#94a3b8;">🔄 AI Brain स्कोर लोड हो रहा है...</div>
        </div>
        <div class="admin-section-title">🎬 AarogyamTube वीडियो, पेज समय व रुचि (User Interest &amp; Behavior)</div>
      </div>
      <div class="admin-data-grid" style="margin-bottom: 12px;">
        <div class="admin-data-card"><h4>🎯 मुख्य रुचि (Interest)</h4><p><strong>${summary.topCategory || 'General'}</strong></p></div>
        <div class="admin-data-card"><h4>👁️ देखे गए वीडियो</h4><p><strong>${summary.videosViewed || 0}</strong></p></div>
        <div class="admin-data-card"><h4>❤️ वीडियो लाइक्स</h4><p><strong>${summary.videosLiked || 0}</strong></p></div>
        <div class="admin-data-card"><h4>⏱️ कुल वॉच/पेज समय</h4><p><strong>${totalMins}</strong></p></div>
      </div>
      ${events.length === 0 ? `
        <div class="admin-empty-sm">इस यूजर की अभी तक कोई नई वीडियो/पेज गतिविधि दर्ज नहीं हुई है।</div>
      ` : `
        <div class="admin-table-wrapper" style="max-height: 280px; overflow-y: auto;">
          <table class="admin-table">
            <thead>
              <tr>
                <th>गतिविधि</th>
                <th>वीडियो / पेज</th>
                <th>विषय (Category)</th>
                <th>समय</th>
                <th>तारीख</th>
              </tr>
            </thead>
            <tbody>
              ${events.slice(0, 25).map(ev => `
                <tr>
                  <td>${evBadges[ev.event_type] || ev.event_type}</td>
                  <td><strong>${ev.target_title || ev.target_id}</strong></td>
                  <td>${ev.category || '-'}</td>
                  <td><strong>${ev.duration_seconds > 0 ? ev.duration_seconds + 's' : '-'}</strong></td>
                  <td>${ev.created_at ? new Date(ev.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderSakhiAiUserSection(detail) {
  const meta = detail?.metadata || {};
  const sakhiData = meta.sakhi_insights || meta.sakhi_profile || detail.sakhiInsights || null;
  const lastQuery = sakhiData?.last_query_topic || sakhiData?.last_query || meta.sakhi_last_query || null;
  const primaryDomain = sakhiData?.primary_domain || meta.sakhi_domain || null;
  const interactionCount = sakhiData?.interaction_count || meta.sakhi_interactions || 0;
  const subdomains = Array.isArray(sakhiData?.top_subdomains) ? sakhiData.top_subdomains : [];
  const recoEbook = sakhiData?.recommended_ebook || meta.sakhi_ebook || 'BK002';
  const userTone = sakhiData?.user_tone || meta.sakhi_tone || 'standard';
  const lastActive = sakhiData?.last_active_at ? new Date(sakhiData.last_active_at).toLocaleString('hi-IN') : null;

  const domainLabelMap = {
    agri: '🌾 जैविक खेती व फसल डॉक्टर (Agri)',
    pashu: '🐄 पशु पोषण व डेयरी (Dairy)',
    health: '🩺 स्वास्थ्य व आयुर्वेद (Health)',
    beauty: '✨ सौंदर्य व त्वचा (Beauty)',
    netsurf: '🧴 नेट्सर्फ व बायोफिट (Netsurf)',
    business: '💼 25% छूट व बिज़नेस (Business)',
    omni: '🌐 बहु-विषयक (Omni)'
  };
  const toneLabelMap = {
    dehati: '🌾 आदरणीय किसान संवाद (Dehati)',
    business: '💼 व्यावसायिक (Business/Career)',
    homemaker: '🌸 गृहणी / पारिवारिक (Homemaker)',
    patient: '🩺 स्वास्थ्य परामर्श (Clinical/Patient)',
    standard: '💬 सामान्य व संतुलित (Standard)'
  };
  const domainLabel = domainLabelMap[primaryDomain] || (primaryDomain ? primaryDomain.toUpperCase() : 'सामान्य / सर्व-समाधान');
  const toneLabel = toneLabelMap[userTone] || userTone;

  let tagsHtml = '';
  if (subdomains.length > 0) {
    tagsHtml = subdomains.map(tag => `
      <span style="background:rgba(22,163,74,0.1);color:#166534;border:1px solid #86efac;padding:3px 8px;border-radius:6px;font-size:0.75rem;font-weight:700;">
        🏷️ ${tag}
      </span>
    `).join(' ');
  }

  return `
    <div class="admin-section" style="border-left: 4px solid #16a34a; background: linear-gradient(135deg, rgba(22, 163, 74, 0.04), transparent);">
      <div class="admin-section-header">
        <div class="admin-section-title" style="display:flex;align-items:center;gap:8px;">
          <span>🌸</span> आरोग्यम सखी AI — उपयोगकर्ता रुचि व संवाद अंतर्दृष्टि
        </div>
        <span class="admin-pill ${interactionCount > 0 ? 'active' : ''}">
          ${interactionCount > 0 ? `✅ ${interactionCount} संवाद दर्ज` : 'सत्र सक्रिय (नया यूजर)'}
        </span>
      </div>

      <div class="admin-details-grid" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-top: 12px;">
        <div class="admin-detail-item">
          <div class="admin-detail-label">प्राथमिक रुचि / मुख्य डोमेन</div>
          <div class="admin-detail-value" style="font-weight:800;color:#166534;">${domainLabel}</div>
        </div>

        <div class="admin-detail-item">
          <div class="admin-detail-label">अंतिम पूछा गया विषय</div>
          <div class="admin-detail-value" style="font-weight:600;">
            ${lastQuery ? `"${lastQuery}"` : '<span style="color:#94a3b8;">नियमित परामर्श जारी</span>'}
          </div>
        </div>

        <div class="admin-detail-item">
          <div class="admin-detail-label">संवाद टोन व शैली</div>
          <div class="admin-detail-value">${toneLabel}</div>
        </div>

        <div class="admin-detail-item">
          <div class="admin-detail-label">सिफारिश की गई ई-बुक</div>
          <div class="admin-detail-value">
            <a href="/ebooks/book-landing.html?id=${encodeURIComponent(recoEbook)}" target="_blank" style="color:#0284c7;font-weight:700;text-decoration:underline;">
              📖 ${recoEbook} ई-बुक देखें →
            </a>
          </div>
        </div>

        ${tagsHtml ? `
        <div class="admin-detail-item" style="grid-column: 1 / -1;">
          <div class="admin-detail-label" style="margin-bottom:6px;">सक्रिय विषय टैग्स (Subdomains)</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${tagsHtml}
          </div>
        </div>
        ` : ''}

        ${lastActive ? `
        <div class="admin-detail-item">
          <div class="admin-detail-label">अंतिम सक्रियता समय</div>
          <div class="admin-detail-value" style="font-size:0.85rem;color:#64748b;">${lastActive}</div>
        </div>
        ` : ''}
      </div>

      <div style="font-size:0.8rem;color:#64748b;margin-top:12px;display:flex;align-items:center;gap:6px;border-top:1px dashed #cbd5e1;padding-top:8px;">
        <span>🛡️</span> <strong>गोपनीयता व जीरो-एग्रेस सुरक्षा:</strong> चैट का कोई भी निजी या लंबा संदेश सर्वर पर स्टोर नहीं किया जाता। केवल सुपर-कॉम्पैक्ट एग्रीगेटेड टैग्स सुरक्षित रूप से सिंक होते हैं।
      </div>
    </div>
  `;
}

function renderReferralInformation(detail) {
  const referrals = detail.directReferrals || [];
  const directReferralCount = referrals.length;

  const referredByName = detail.referredBy
    ? `<a href="#user-details?id=${detail.referredBy.id}" data-route="user-details" data-id="${detail.referredBy.id}" class="admin-subtle-link">${detail.referredBy.full_name}</a>`
    : 'N/A';

  return `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section-title">👥 Direct Referrals Information</div>
      </div>
      <div class="admin-data-grid">
        <div class="admin-data-card"><h4>Referred By</h4><p>${referredByName}</p></div>
        <div class="admin-data-card"><h4>Direct Referrals Count</h4><p><strong>${directReferralCount} Members</strong></p></div>
      </div>
      ${referrals.length === 0 ? `
        <div class="admin-empty-sm" style="margin-top:12px;">कोई डायरेक्ट रेफरल सदस्य नहीं है।</div>
      ` : `
        <div class="admin-table-wrapper" style="margin-top:12px;">
          <table class="admin-table">
            <thead><tr><th>Name</th><th>Mobile</th><th>Total Purchases</th></tr></thead>
            <tbody>
              ${referrals.map(ref => {
    const refSanitized = String(ref.mobile || '').replace(/\D/g, '');
    return `
                  <tr>
                    <td><a href="#user-details?id=${ref.id}" data-route="user-details" data-id="${ref.id}" class="admin-subtle-link">${ref.name || 'Member'}</a></td>
                    <td><a href="tel:${refSanitized}" class="admin-subtle-link">📞 ${ref.mobile}</a></td>
                    <td><strong>${ref.totalPurchases || 0}</strong></td>
                  </tr>
                `;
  }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderPurchases(purchases) {
  if (!purchases || purchases.length === 0) {
    return '<div class="admin-empty"><strong>No purchases found for this user.</strong></div>';
  }
  return `
    <div class="admin-table-wrapper">
      <table class="admin-table">
        <thead><tr><th>Order</th><th>Book</th><th>Amount</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
        <tbody>${purchases.map(p => `<tr>
          <td>${p.order}</td>
          <td>${p.book}</td>
          <td>${p.amount}</td>
          <td><span class="status-pill ${p.status.toLowerCase()}">${p.status}</span></td>
          <td>${p.date}</td>
          <td>
            <button 
              class="admin-button small-button admin-delete-purchase-btn" 
              data-purchase-id="${p.id || p.order}" 
              data-book-name="${p.book}" 
              style="background-color: var(--admin-danger, #ef4444); border-color: #d73737; padding: 4px 8px; font-size: 0.8rem;"
              title="Delete Purchase"
            >
              Delete
            </button>
          </td>
        </tr>`).join('')}</tbody>
      </table>
    </div>`;
}

function renderAddPurchaseModalHtml() {
  return `
    <div id="add-purchase-modal-overlay" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.7); backdrop-filter: blur(5px); display: none; justify-content: center; align-items: center; z-index: 10000; padding: 16px;">
      <div class="admin-card" style="width: 100%; max-width: 480px; background: var(--admin-surface-2); border: 1px solid var(--admin-border); border-radius: 16px; padding: 24px; box-shadow: var(--admin-shadow); position: relative;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 1px solid var(--admin-border); padding-bottom: 12px;">
          <h3 style="margin: 0; font-size: 1.25rem; color: var(--admin-text);">Add Purchase</h3>
          <button type="button" id="btn-close-purchase-modal" style="background: transparent; border: none; font-size: 1.5rem; color: var(--admin-muted); cursor: pointer; line-height: 1;">&times;</button>
        </div>
        <form id="manual-purchase-form" style="display: grid; gap: 16px;">
          <div>
            <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--admin-muted); margin-bottom: 6px;">Payment ID <span style="color: var(--admin-danger);">*</span></label>
            <input type="text" id="modal-payment-id" class="admin-input" placeholder="e.g. PAY_MANUAL_1001" required style="width: 100%;" />
          </div>
          <div>
            <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--admin-muted); margin-bottom: 6px;">Book <span style="color: var(--admin-danger);">*</span></label>
            <select id="modal-book-id" class="admin-select" required style="width: 100%;">
              <option value="">-- Select Book --</option>
            </select>
          </div>
          <div>
            <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--admin-muted); margin-bottom: 6px;">Amount (₹) <span style="color: var(--admin-danger);">*</span></label>
            <input type="number" id="modal-amount" class="admin-input" min="0" step="1" placeholder="e.g. 99" required style="width: 100%;" />
          </div>
          <div>
            <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--admin-muted); margin-bottom: 6px;">Status</label>
            <input type="text" id="modal-status" class="admin-input" value="SUCCESS" readonly style="width: 100%; background: rgba(16,185,129,0.1); color: #34d399; font-weight: bold; border-color: rgba(16,185,129,0.3); cursor: not-allowed;" />
          </div>
          <div>
            <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--admin-muted); margin-bottom: 6px;">Purchase Date <span style="color: var(--admin-danger);">*</span></label>
            <input type="date" id="modal-purchase-date" class="admin-input" required style="width: 100%;" />
          </div>
          <div id="modal-form-error" style="display: none; color: var(--admin-danger); font-size: 0.9rem; padding: 8px; background: rgba(239,68,68,0.1); border-radius: 8px;"></div>
          <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 12px;">
            <button type="button" id="btn-cancel-purchase-modal" class="admin-button" style="background: var(--admin-surface-strong); border: 1px solid var(--admin-border); color: var(--admin-text);">Cancel</button>
            <button type="submit" id="btn-submit-purchase" class="admin-button" style="background: var(--admin-primary);">Save Purchase</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderEditProfileModalHtml() {
  return `
    <div id="edit-profile-modal-overlay" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.7); backdrop-filter: blur(5px); display: none; justify-content: center; align-items: center; z-index: 10001; padding: 16px;">
      <div class="admin-card" style="width: 100%; max-width: 480px; background: var(--admin-surface-2); border: 1px solid var(--admin-border); border-radius: 16px; padding: 24px; box-shadow: var(--admin-shadow); position: relative;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 1px solid var(--admin-border); padding-bottom: 12px;">
          <h3 style="margin: 0; font-size: 1.25rem; color: var(--admin-text); display:flex; align-items:center; gap:8px;">
            <span>✏️</span> Edit User Profile
          </h3>
          <button type="button" id="btn-close-edit-profile-modal" style="background: transparent; border: none; font-size: 1.5rem; color: var(--admin-muted); cursor: pointer; line-height: 1;">&times;</button>
        </div>
        <form id="edit-profile-form" style="display: grid; gap: 16px;">
          <input type="hidden" id="edit-profile-user-id" />
          <div>
            <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--admin-muted); margin-bottom: 6px;">पूरा नाम (Full Name) <span style="color: var(--admin-danger);">*</span></label>
            <input type="text" id="edit-profile-name" class="admin-input" placeholder="e.g. Ashok Rauth" required style="width: 100%;" />
          </div>
          <div>
            <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--admin-muted); margin-bottom: 6px;">मोबाइल नंबर (Mobile) <span style="color: var(--admin-danger);">*</span></label>
            <input type="tel" id="edit-profile-mobile" class="admin-input" placeholder="10-digit mobile" maxlength="10" required style="width: 100%;" />
            <small style="color: var(--admin-muted); font-size: 0.75rem; display: block; margin-top: 4px;">10 अंकों का शुद्ध नंबर दर्ज करें</small>
          </div>
          <div>
            <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--admin-muted); margin-bottom: 6px;">आधिकारिक शेयर आईडी (Share ID)</label>
            <input type="text" id="edit-profile-shareid" class="admin-input" placeholder="e.g. AI809408" style="width: 100%; text-transform: uppercase;" />
            <small style="color: var(--admin-muted); font-size: 0.75rem; display: block; margin-top: 4px;">विशिष्ट शेयर आईडी (उदा. AI + 6 अंक)। खाली छोड़ने पर स्वतः सुरक्षित रखी जाएगी।</small>
          </div>
          <div id="edit-profile-form-error" style="display: none; color: var(--admin-danger); font-size: 0.9rem; padding: 8px; background: rgba(239,68,68,0.1); border-radius: 8px;"></div>
          <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 12px;">
            <button type="button" id="btn-cancel-edit-profile-modal" class="admin-button" style="background: var(--admin-surface-strong); border: 1px solid var(--admin-border); color: var(--admin-text);">Cancel</button>
            <button type="submit" id="btn-submit-edit-profile" class="admin-button" style="background: #2563eb; color: #fff; font-weight: 700;">Save Changes</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

export async function initUserDetails() {
  initAdminLayout('User Details', 'Inspect an individual customer profile with full UCAS integration.');

  const content = document.getElementById('page-content') || document.getElementById('user-details-content');
  if (!content) return;

  // Multi-source extraction of user ID or mobile (Hash, URL Search, or SessionStorage)
  let userId = null;
  const hash = window.location.hash || '';
  if (hash.includes('?')) {
    const hashParams = new URLSearchParams(hash.substring(hash.indexOf('?')));
    userId = hashParams.get('id') || hashParams.get('userId') || hashParams.get('user_id') || hashParams.get('mobile');
  }
  if (!userId) {
    const searchParams = new URLSearchParams(window.location.search || '');
    userId = searchParams.get('id') || searchParams.get('userId') || searchParams.get('user_id') || searchParams.get('mobile');
  }
  if (userId) {
    sessionStorage.setItem('admin_last_viewed_user_id', userId);
  } else {
    userId = sessionStorage.getItem('admin_last_viewed_user_id');
  }

  content.innerHTML = `
    <div class="admin-action-row" style="margin-bottom:16px;">
      <button class="admin-button" data-route="users">← Back to Users</button>
    </div>
    <div id="user-details-content"> <div class="admin-loading">Loading user details and UCAS data…</div> </div>
    ${renderAddPurchaseModalHtml()}
    ${renderEditProfileModalHtml()}
  `;

  const container = document.getElementById('user-details-content');
  if (!container) return;

  if (!userId) {
    await renderUserPicker(container);
    return;
  }

  // --- Purchase Modal Controls & Form Logic ---
  const modalOverlay = document.getElementById('add-purchase-modal-overlay');
  const modalCloseBtn = document.getElementById('btn-close-purchase-modal');
  const modalCancelBtn = document.getElementById('btn-cancel-purchase-modal');
  const modalForm = document.getElementById('manual-purchase-form');
  const modalBookSelect = document.getElementById('modal-book-id');
  const modalPaymentId = document.getElementById('modal-payment-id');
  const modalAmount = document.getElementById('modal-amount');
  const modalPurchaseDate = document.getElementById('modal-purchase-date');
  const modalError = document.getElementById('modal-form-error');

  function closePurchaseModal() {
    if (modalOverlay) modalOverlay.style.display = 'none';
    if (modalError) {
      modalError.style.display = 'none';
      modalError.textContent = '';
    }
  }

  modalCloseBtn?.addEventListener('click', closePurchaseModal);
  modalCancelBtn?.addEventListener('click', closePurchaseModal);
  modalOverlay?.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closePurchaseModal();
  });

  // Auto-fill price when book is selected
  modalBookSelect?.addEventListener('change', (e) => {
    const selectedOption = e.target.options[e.target.selectedIndex];
    if (selectedOption && selectedOption.dataset.price) {
      modalAmount.value = selectedOption.dataset.price;
    }
  });

  // Form Submit Handler
  modalForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-purchase');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';
    }
    if (modalError) modalError.style.display = 'none';

    const paymentId = modalPaymentId.value.trim();
    const bookId = modalBookSelect.value.trim();
    const amount = Number(modalAmount.value);
    const purchaseDate = modalPurchaseDate.value;

    const res = await addManualPurchase({
      profileId: userId,
      paymentId,
      bookId,
      amount,
      purchaseDate
    });

    if (res.success) {
      closePurchaseModal();
      modalForm.reset();
      alert('✅ पुस्तक / खरीद सफलतापूर्वक जोड़ दी गई है!');
      await loadAndRender();
    } else {
      if (modalError) {
        modalError.textContent = '❌ ' + (res.error || 'Failed to add purchase.');
        modalError.style.display = 'block';
      }
    }

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save Purchase';
    }
  });

  // --- Edit Profile Modal Controls & Form Logic ---
  const editProfileOverlay = document.getElementById('edit-profile-modal-overlay');
  const editProfileCloseBtn = document.getElementById('btn-close-edit-profile-modal');
  const editProfileCancelBtn = document.getElementById('btn-cancel-edit-profile-modal');
  const editProfileForm = document.getElementById('edit-profile-form');
  const editProfileUserIdInput = document.getElementById('edit-profile-user-id');
  const editProfileNameInput = document.getElementById('edit-profile-name');
  const editProfileMobileInput = document.getElementById('edit-profile-mobile');
  const editProfileShareIdInput = document.getElementById('edit-profile-shareid');
  const editProfileError = document.getElementById('edit-profile-form-error');

  function closeEditProfileModal() {
    if (editProfileOverlay) editProfileOverlay.style.display = 'none';
    if (editProfileError) {
      editProfileError.style.display = 'none';
      editProfileError.textContent = '';
    }
  }

  editProfileCloseBtn?.addEventListener('click', closeEditProfileModal);
  editProfileCancelBtn?.addEventListener('click', closeEditProfileModal);
  editProfileOverlay?.addEventListener('click', (e) => {
    if (e.target === editProfileOverlay) closeEditProfileModal();
  });

  editProfileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-submit-edit-profile');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';
    }
    if (editProfileError) {
      editProfileError.style.display = 'none';
      editProfileError.textContent = '';
    }

    const uId = editProfileUserIdInput.value.trim();
    const name = editProfileNameInput.value.trim();
    const mobile = editProfileMobileInput.value.trim();
    const shareId = editProfileShareIdInput.value.trim();

    const res = await updateUserProfileAdmin({ userId: uId, name, mobile, shareId });
    if (res.success) {
      closeEditProfileModal();
      alert('✅ यूजर प्रोफाइल (नाम, मोबाइल व शेयर आईडी) सफलतापूर्वक अपडेट की गई!');
      await loadAndRender();
    } else {
      if (editProfileError) {
        editProfileError.textContent = '❌ ' + (res.error || 'Failed to update user profile.');
        editProfileError.style.display = 'block';
      }
    }

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save Changes';
    }
  });

  async function loadAndRender() {
    container.innerHTML = '<div class="admin-loading">Loading user details & real UCAS records…</div>';
    const [result, ucasRes] = await Promise.all([
      fetchUserDetails(userId),
      fetchUserUcasDetail(userId)
    ]);

    if (!result.success || !result.data) {
      container.innerHTML = '<div class="admin-error"><strong>Unable to load user details.</strong></div>';
      return;
    }

    const ucasData = ucasRes.success ? ucasRes.data : null;
    container.innerHTML = renderProfile(result.data, ucasData);

    // 0.A Load and Bind My Team Security (PIN & Device)
    const cleanUserMobile = String(result.data?.mobile || '').replace(/\D/g, '').slice(-10);
    const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';

    async function loadTeamSecurityStatus() {
      const box = document.getElementById('user-team-sec-box');
      if (!box || !cleanUserMobile) return;
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/team_security_vault?phone=eq.${cleanUserMobile}&select=*`, {
          cache: 'no-store',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` }
        });
        const vData = await res.json();
        let profDeviceId = '';
        if (!vData || vData.length === 0 || !vData[0]?.device_token) {
          try {
            const pRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${cleanUserMobile},mobile.eq.%2B91${cleanUserMobile},mobile.eq.91${cleanUserMobile})&select=current_device_id&limit=1`, {
              cache: 'no-store',
              headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` }
            });
            const pArr = await pRes.json();
            if (Array.isArray(pArr) && pArr[0] && pArr[0].current_device_id) profDeviceId = pArr[0].current_device_id;
          } catch (_) {}
        }
        if (!vData || vData.length === 0) {
          box.innerHTML = profDeviceId
            ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:12px;font-size:0.85rem;"><div><span style="color:#94a3b8;display:block;font-size:0.75rem;">📱 लॉगिन डिवाइस ID (PIN अभी सेट नहीं है):</span><code style="color:#4ade80;font-size:0.8rem;">${profDeviceId}</code></div></div>`
            : `<div style="color:#94a3b8; font-size:0.86rem;">इस नंबर (+91 ${cleanUserMobile}) पर अभी कोई PIN या डिवाइस लॉक सक्रिय नहीं है।</div>`;
          return;
        }
        const v = vData[0];
        const effectiveDevToken = v.device_token || profDeviceId;
        const isLocked = v.locked_until && new Date(v.locked_until).getTime() > Date.now();
        const pinDisplay = (v.pin_code && v.pin_code !== 'RESET')
          ? `<strong style="color:#38bdf8; font-size:1.15rem; letter-spacing:2px; font-family:monospace;">${v.pin_code}</strong>`
          : '<span style="color:#f59e0b; font-weight:800; font-size:0.82rem;">🔄 रीसेट (नया पिन प्रतीक्षित)</span>';

        box.innerHTML = `
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px; background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px; font-size:0.85rem;">
            <div>
              <span style="color:#94a3b8; display:block; font-size:0.75rem;">🔑 4-अंकीय PIN:</span>
              ${pinDisplay}
            </div>
            <div>
              <span style="color:#94a3b8; display:block; font-size:0.75rem;">📱 अधिकृत डिवाइस टोकन:</span>
              <code style="color:${effectiveDevToken ? '#4ade80' : '#94a3b8'}; font-size:0.76rem;">${effectiveDevToken || 'अनबाउंड (सभी डिवाइस खुले हैं)'}</code>
            </div>
            <div>
              <span style="color:#94a3b8; display:block; font-size:0.75rem;">❌ गलत प्रयास:</span>
              <strong style="color:${v.attempts > 0 ? '#f87171' : '#4ade80'};">${v.attempts || 0} / 3 स्ट्राइक</strong>
            </div>
            <div>
              <span style="color:#94a3b8; display:block; font-size:0.75rem;">🔒 खाता स्थिति:</span>
              ${isLocked ? '<span style="color:#ef4444; font-weight:800;">⛔ 15-मिनट लॉक</span>' : '<span style="color:#22c55e; font-weight:800;">🟢 सक्रिय व सुरक्षित</span>'}
            </div>
          </div>
        `;
      } catch (err) {
        box.innerHTML = `<div style="color:#ef4444; font-size:0.84rem;">सुरक्षा स्थिति लोड करने में त्रुटि: ${err.message}</div>`;
      }
    }

    loadTeamSecurityStatus();

    // Bind Action Buttons
    document.getElementById('btn-dtl-reset-pin')?.addEventListener('click', async () => {
      if (!confirm(`क्या आप +91 ${cleanUserMobile} का 4-अंकीय पिन रीसेट करना चाहते हैं?\n\nयूजर को अगली बार नया पिन बनाने के लिए कहा जाएगा।`)) return;
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/team_security_vault?phone=eq.${cleanUserMobile}`, {
          method: 'PATCH',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
          body: JSON.stringify({ pin_code: 'RESET', device_token: null, attempts: 0, locked_until: null, updated_at: new Date().toISOString() })
        });
        if (!res.ok) throw new Error('Status: ' + res.status);
        await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${cleanUserMobile},mobile.eq.%2B91${cleanUserMobile},mobile.eq.91${cleanUserMobile})`, {
          method: 'PATCH',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ current_device_id: null })
        }).catch(() => {});
        try {
          window._adminUsersAggCache = null;
          if (typeof window.clearAdminCache === 'function') window.clearAdminCache();
        } catch (_) {}
        alert(`✅ +91 ${cleanUserMobile} का पिन सफलतापूर्वक रीसेट हो गया!\n\nअब यूजर नया 4-अंकीय पिन बना सकेगा।`);
        loadTeamSecurityStatus();
      } catch (e) { alert('त्रुटि: ' + e.message); }
    });

    document.getElementById('btn-dtl-reset-dev')?.addEventListener('click', async () => {
      if (!confirm(`क्या आप +91 ${cleanUserMobile} का डिवाइस लॉक हटाना चाहते हैं?\n\nयूजर अपने नए फोन पर आसानी से लॉगिन कर सकेगा।`)) return;
      try {
        await fetch(`${SUPABASE_URL}/rest/v1/team_security_vault?phone=eq.${cleanUserMobile}`, {
          method: 'PATCH',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_token: null, updated_at: new Date().toISOString() })
        });
        await fetch(`${SUPABASE_URL}/rest/v1/profiles?or=(mobile.eq.${cleanUserMobile},mobile.eq.%2B91${cleanUserMobile},mobile.eq.91${cleanUserMobile})`, {
          method: 'PATCH',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ current_device_id: null })
        }).catch(() => {});
        try {
          window._adminUsersAggCache = null;
          if (typeof window.clearAdminCache === 'function') window.clearAdminCache();
        } catch (_) {}
        alert(`✅ +91 ${cleanUserMobile} का डिवाइस लॉक हटा दिया गया है!`);
        loadTeamSecurityStatus();
      } catch (e) { alert('त्रुटि: ' + e.message); }
    });

    document.getElementById('btn-dtl-unlock-strikes')?.addEventListener('click', async () => {
      try {
        await fetch(`${SUPABASE_URL}/rest/v1/team_security_vault?phone=eq.${cleanUserMobile}`, {
          method: 'PATCH',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ attempts: 0, locked_until: null, updated_at: new Date().toISOString() })
        });
        alert(`✅ +91 ${cleanUserMobile} का 15-मिनट लॉक हटा दिया गया है!`);
        loadTeamSecurityStatus();
      } catch (e) { alert('त्रुटि: ' + e.message); }
    });

    // 0. Bind Open "Edit Profile" Button
    const openEditProfileBtn = document.getElementById('btn-open-edit-profile');
    openEditProfileBtn?.addEventListener('click', () => {
      if (editProfileUserIdInput) editProfileUserIdInput.value = openEditProfileBtn.dataset.userId || userId;
      if (editProfileNameInput) editProfileNameInput.value = openEditProfileBtn.dataset.userName || '';
      if (editProfileMobileInput) editProfileMobileInput.value = openEditProfileBtn.dataset.userMobile || '';
      if (editProfileShareIdInput) editProfileShareIdInput.value = openEditProfileBtn.dataset.userShareid || '';
      if (editProfileError) editProfileError.style.display = 'none';
      if (editProfileOverlay) editProfileOverlay.style.display = 'flex';
    });

    // 1. Bind Open "Add Purchase" Button
    const openAddPurchaseBtn = document.getElementById('btn-open-add-purchase');
    openAddPurchaseBtn?.addEventListener('click', async () => {
      if (modalPaymentId) modalPaymentId.value = 'PAY_MANUAL_' + Date.now();
      if (modalPurchaseDate) modalPurchaseDate.value = new Date().toISOString().split('T')[0];
      if (modalAmount) modalAmount.value = '';
      if (modalError) modalError.style.display = 'none';

      // Populate books list
      if (modalBookSelect) {
        modalBookSelect.innerHTML = '<option value="">-- लोड हो रहा है... --</option>';
        const booksRes = await fetchAvailableBooks();
        const booksList = booksRes.success ? booksRes.data : [];
        modalBookSelect.innerHTML = '<option value="">-- पुस्तक चुनें --</option>' +
          booksList.map(b => `<option value="${b.id}" data-price="${b.offerPrice || 99}">${b.title || b.name || b.id} (${b.id}) — ₹${b.offerPrice || 99}</option>`).join('');
      }

      if (modalOverlay) modalOverlay.style.display = 'flex';
    });

    // 2. Bind Delete Purchase Buttons
    container.querySelectorAll('.admin-delete-purchase-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const pId = btn.dataset.purchaseId;
        const bName = btn.dataset.bookName || 'this book';
        if (confirm(`क्या आप "${bName}" की खरीद को हटाना चाहते हैं?`)) {
          btn.disabled = true;
          btn.textContent = '...';
          const res = await deletePurchase(pId, userId);
          if (res.success) {
            alert('✅ खरीद सफलतापूर्वक हटा दी गई है।');
            await loadAndRender();
          } else {
            alert('❌ खरीद हटाने में त्रुटि: ' + (res.error || 'Unknown error'));
            btn.disabled = false;
            btn.textContent = 'Delete';
          }
        }
      });
    });

    // 3. Bind permissions toggles
    container.querySelectorAll('.user-perm-toggle').forEach(input => {
      input.addEventListener('change', async (e) => {
        const uId = e.target.dataset.userId;
        const key = e.target.dataset.permKey;
        const allowed = e.target.checked;
        const label = e.target.closest('label')?.querySelector('.perm-status-label');

        if (label) {
          label.textContent = allowed ? 'ON' : 'OFF';
          label.style.color = allowed ? '#10b981' : '#ef4444';
        }

        await updateUserPermissionAdmin(uId, key, allowed);
      });
    });

    // 4. Bind Quick Preset Buttons in Permissions Header
    const btnSafePreset = document.getElementById('btn-detail-perm-safe');
    const btnAllOn = document.getElementById('btn-detail-perm-all-on');
    const btnAllOff = document.getElementById('btn-detail-perm-all-off');

    async function applyPresetToAll(predicate) {
      const inputs = container.querySelectorAll('.user-perm-toggle');
      for (const input of inputs) {
        const key = input.dataset.permKey;
        const permObj = ALL_PERMISSIONS_26.find(p => p.key === key);
        const shouldBeOn = predicate(permObj || { key, defaultOff: false });
        input.checked = shouldBeOn;
        const label = input.closest('label')?.querySelector('.perm-status-label');
        if (label) {
          label.textContent = shouldBeOn ? 'ON' : 'OFF';
          label.style.color = shouldBeOn ? '#10b981' : '#ef4444';
        }
        await updateUserPermissionAdmin(userId, key, shouldBeOn);
      }
    }

    btnSafePreset?.addEventListener('click', async () => {
      btnSafePreset.disabled = true;
      btnSafePreset.textContent = 'Applying...';
      await applyPresetToAll(p => !p.defaultOff);
      btnSafePreset.disabled = false;
      btnSafePreset.textContent = '🛡️ Safe Default';
      alert('✅ सुरक्षित डिफ़ॉल्ट (Safe Default) 26 अनुमतियां लागू कर दी गई हैं!');
    });

    btnAllOn?.addEventListener('click', async () => {
      btnAllOn.disabled = true;
      btnAllOn.textContent = 'Applying...';
      await applyPresetToAll(() => true);
      btnAllOn.disabled = false;
      btnAllOn.textContent = '👑 All 26 ON';
      alert('✅ सभी 26 अनुमतियां चालू (ON) कर दी गई हैं!');
    });

    btnAllOff?.addEventListener('click', async () => {
      btnAllOff.disabled = true;
      btnAllOff.textContent = 'Applying...';
      await applyPresetToAll(() => false);
      btnAllOff.disabled = false;
      btnAllOff.textContent = '✕ All 26 OFF';
      alert('✅ सभी 26 अनुमतियां बंद (OFF) कर दी गई हैं!');
    });

    // 5. Bind View Answers button
    container.querySelectorAll('.btn-view-survey-json').forEach(btn => {
      btn.addEventListener('click', () => {
        try {
          const json = JSON.parse(btn.dataset.answers || '{}');
          alert(`Survey Answers:\n\n` + JSON.stringify(json, null, 2));
        } catch (e) {
          alert('No extra answers available.');
        }
      });
    });
  }

  await loadAndRender();

  // Status toggle handler
  container.addEventListener('click', async (e) => {
    const toggleBtn = e.target.closest('.admin-status-toggle');
    if (toggleBtn) {
      const uId = toggleBtn.dataset.userId || userId;
      const currentStatus = toggleBtn.dataset.currentStatus;
      const newStatusBool = currentStatus === 'inactive';

      toggleBtn.disabled = true;
      toggleBtn.textContent = '...';

      const result = await updateUserStatus(uId, newStatusBool);

      if (result.success) {
        await loadAndRender();
      } else {
        alert('Failed to update status.');
        toggleBtn.disabled = false;
      }
    }
  });
}

async function renderUserPicker(container) {
  container.innerHTML = `
    <div class="admin-card" style="padding: 24px; max-width: 900px; margin: 0 auto; background: var(--admin-surface-2, #0f172a); border: 1px solid var(--admin-border); border-radius: 14px;">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 14px;">
        <div>
          <h3 style="margin: 0 0 4px 0; color: var(--admin-text); display: flex; align-items: center; gap: 8px; font-size: 1.2rem;">
            <span>🔍</span> <span>उपयोगकर्ता विवरण चुनें (Select User to Inspect)</span>
          </h3>
          <p style="font-size: 0.85rem; color: var(--admin-muted); margin: 0;">
            किसी भी यूज़र की प्रोफ़ाइल, UCAS सर्वे, फोनबुक, 26 परमिशन और खरीद इतिहास देखने के लिए चुनें:
          </p>
        </div>
      </div>
      <input type="search" id="user-picker-search" class="admin-input" placeholder="🔍 नाम, मोबाइल नंबर, ईमेल या ID दर्ज करें..." style="width: 100%; margin-bottom: 16px; font-size: 0.95rem; padding: 10px 14px; border-radius: 8px;" />
      <div id="user-picker-list" class="admin-loading" style="padding: 20px; text-align: center;">उपयोगकर्ता डेटा लोड हो रहा है...</div>
    </div>
  `;

  const listElem = document.getElementById('user-picker-list');
  const searchInput = document.getElementById('user-picker-search');

  try {
    const res = await fetchAllUsersAdmin();
    const users = (res && res.data) ? res.data : [];

    function renderList(filtered) {
      if (!listElem) return;
      if (filtered.length === 0) {
        listElem.innerHTML = '<div class="admin-empty-sm" style="padding:24px;text-align:center;color:var(--admin-muted);">कोई उपयोगकर्ता नहीं मिला।</div>';
        return;
      }
      listElem.innerHTML = `
        <div class="admin-table-wrapper" style="max-height: 480px; overflow-y: auto; border: 1px solid var(--admin-border); border-radius: 8px;">
          <table class="admin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>नाम</th>
                <th>मोबाइल</th>
                <th>स्थान / जिला</th>
                <th>स्टेटस</th>
                <th>एक्शन</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.slice(0, 35).map((u, idx) => `
                <tr>
                  <td><small class="admin-muted">#${idx + 1}</small></td>
                  <td><strong>${u.full_name || 'N/A'}</strong></td>
                  <td>
                    <span style="font-family:monospace;font-weight:600;">${u.mobile || '-'}</span>
                  </td>
                  <td>${u.State || u.district || '-'}</td>
                  <td>
                    <span class="status-pill ${u.is_active !== false ? 'active' : 'inactive'}">
                      ${u.is_active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <button type="button" class="admin-button small-button" onclick="window.navigateTo('user-details?id=${encodeURIComponent(u.id)}')" style="background:#2563eb;color:#fff;font-weight:700;padding:4px 10px;font-size:0.8rem;">
                      विवरण देखें →
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    renderList(users);

    searchInput?.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      if (!q) {
        renderList(users);
        return;
      }
      const filtered = users.filter(u =>
        (u.full_name && u.full_name.toLowerCase().includes(q)) ||
        (u.mobile && String(u.mobile).includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.id && String(u.id).toLowerCase().includes(q))
      );
      renderList(filtered);
    });

  } catch (err) {
    if (listElem) listElem.innerHTML = `<div class="admin-error">यूजर सूची लोड करने में त्रुटि: ${err?.message || 'अज्ञात'}</div>`;
  }
}

