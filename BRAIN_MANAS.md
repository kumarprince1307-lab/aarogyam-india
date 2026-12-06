# 🧠 AAROGYAM CENTRAL AI BRAIN — संविधान एवं मास्टर ब्लूप्रिंट (BRAIN_MANAS)
> **स्थापना तिथि:** 06 दिसंबर 2026 | **आर्किटेक्चर:** CDP (Customer Data Platform) + Rule-Based Behavioral Scoring Engine  
> **टेक्नोलॉजी:** PostgreSQL (Supabase RPC) + Vanilla JavaScript (Zero-Server, Zero-Egress)

---

## 1. यह सिस्टम क्या है? (नाम व सिद्धांत)
* इसे **CDP (Customer Data Platform) & Behavioral Recommendation Engine** कहा जाता है (Amazon, YouTube, Flipkart इसी सिद्धांत पर काम करते हैं)।
* **पोर्टेबिलिटी:** `database/17_central_ai_brain.sql` + `js/ai-user-intent-brain.js` को किसी भी दूसरी वेबसाइट में सीधे प्लग-एंड-प्ले किया जा सकता है।

---

## 2. वेबसाइट की 7 ज्ञानेंद्रियाँ (Sensors) और 5 प्रतिक्रियाएँ (Responses)
### ज्ञानेंद्रियाँ (Sensors — जहाँ से डेटा आता है):
1. **Page Time (`aarogyam-telemetry.js`):** किस पेज पर 30+ सेकंड बिताया।
2. **AarogyamTube (`tube.html`):** कौन-सा वीडियो देखा (`video_view`), कितना देखा (`video_watch`), और लाइक किया (`video_like`)।
3. **Sakhi AI (`sakhi_user_insights`):** किस विषय (कृषि/डेयरी/स्वास्थ्य/नेटसर्फ) पर सवाल पूछा।
4. **E-Book & Audio (`reader_progress_stats`):** कौन-सी किताब/ऑडियो पढ़ा।
5. **Share & Click (`share_logs`):** क्या शेयर किया और किस लिंक पर क्लिक आया।
6. **Checkout (`checkout_logs`):** किसने खरीदारी शुरू की या बीच में छोड़ी (`Hot Intent`)।
7. **My Team (`smart_diary_vault`):** सक्रिय लीडर/प्रमोटर गतिविधि।
8. **Toast Click & Promotion Share (`user_behavior_events`):** किसने किस Toast पर क्लिक किया (`toast_click`), किसने किस Promotion Message को शेयर किया (`promo_share`), और Marketing Outreach में किसे कौन-सा संदेश/प्रमोशन भेजा गया (`outreach_sent`)।

### डेटा स्रोत (Exact Tables & JSON Files):
* **Supabase Tables:** `user_ai_brain`, `user_behavior_events`, `sakhi_user_insights`, `share_logs`, `tube_video_stats`, `page_visit_stats`, `reader_progress_stats`, `purchases`, `checkout_logs`, `smart_diary_vault`, `profiles`
* **JSON Files:** `/data/books.json`, `/data/webinar-recordings.json`, `/data/broadcast-notifications.json`
* **निर्माण फ़ाइलें:** `database/17_central_ai_brain.sql`, `js/ai-user-intent-brain.js`, `js/user-notifications.js`, `js/recent-purchase-toast.js`, `js/aarogyam-sakhi-ai.js`, `tube.html`, `admin/ai-brain.html`, `js/admin-pages-ai-brain.js`

### प्रतिक्रियाएँ (Responses — जहाँ Brain काम करता है):
1. **AarogyamTube (`tube.html`):** यूज़र के विषय के वीडियो सबसे ऊपर।
2. **Smart Toast (`recent-purchase-toast.js`):** विषय-आधारित Book, Page, Video और Sakhi Toast।
3. **Push Notifications (`user-notifications.js`):** विषय (`target_domain`) के अनुसार नोटिफिकेशन।
4. **Sakhi AI (`aarogyam-sakhi-ai.js`):** 15-मिनट कैश्ड Brain से पर्सनलाइज्ड ग्रीटिंग व सुझाव।
5. **Admin Brain Hub (`admin/ai-brain.html`):** Google Analytics जैसा UI — Report + Daily Call/WhatsApp/SMS Action।

---

## 3. Manual बनाम Automatic नियम
* **Manual (आपका JSON डेटा सुरक्षित रहेगा):** आप जो Manual Notification, Manual Toast या Offer JSON बनाते हैं, Brain उन्हें नहीं मिटाएगा; उनमें `target_domain` जोड़कर सही यूज़र को दिखाएगा।
* **Automatic:** Brain `books.json` और `webinar-recordings.json` से नई किताब/वीडियो उठाकर यूज़र के `primary_domain` से मैच करके Auto Toast/Alert बनाएगा।
* **Admin Control:** `admin/ai-brain.html` में **Auto-Pilot ON/OFF** और **Schedule (`scheduled_at`)** दोनों बटन होंगे।

---

## 4. मौसम, मंडी और कैलेंडर से अपडेट
* यह **Rule-Based Engine** है (बिना महंगे AI API के तेज़ और मुफ़्त)।
* इसमें **Calendar / Season Hooks** (खरीफ, रबी, जायद) और **Mandi/Weather Hooks** जोड़े जा सकते हैं ताकि मौसम के हिसाब से सुझाव ऊपर आएँ।

---

## 5. सुरक्षा, RLS और Zero-Egress गारंटी
1. **Admin-Only Access:** `admin/ai-brain.html` केवल `admin-auth.js` के पीछे खुलेगा; सामान्य यूज़र इसे नहीं खोल सकता।
2. **RLS (Row Level Security):** `public.user_ai_brain` पर RLS लागू रहेगी ताकि कोई `SELECT *` से डेटा स्क्रैप न कर सके।
3. **Zero-Egress:** लिखने वाले RPC `RETURNS VOID` (0 bytes) होंगे और पढ़ने के लिए 15-मिनट `sessionStorage` कैश रहेगा।

---

## 6. गलत डेटा सुधारना व Live Proof
* **Manual Override:** Admin में हर यूज़र के सामने स्कोर रीसेट/सुधारने का बटन रहेगा।
* **Live Proof (`🧪 Live Proof & Audit` टैब):** आप खुद 1 पेज/वीडियो देखकर तुरंत **"Check My Live Signal"** दबाकर रियल-टाइम डेटा और स्कोर वेरिफ़ाई कर सकेंगे।

---

## 7. दो-तरफ़ा सखी-ब्रेन सिंक, ऑटो-पायलट नियम व बेसलाइन क्रॉस-चेक (07 दिसंबर 2026 अपडेट)
1. **सखी AI ↔ AI Brain दो-तरफ़ा सिंक:**
   * **सखी → ब्रेन:** हर सखी प्रश्न पर `upsert_user_brain_signal` RPC + `user_behavior_events` (`sakhi_ask`) रियल-टाइम लॉग।
   * **ब्रेन → सखी:** सखी खुलते ही `user_ai_brain` (`primary_domain`, `user_nature`, `buyer_temperature`, `top_topics`) + सक्रिय `/data/books.json` व `/data/webinar-recordings.json` + `page_visit_stats` पढ़ती है।
2. **रियल इवेंट ट्रैकिंग (`user_behavior_events`):**
   * अब `toast_click`, `video_toast`, `notification_click` (Service Worker `notificationclick` सहित), `promo_share` (`AarogyamTelemetry.trackEvent`), `book_read` (`trackReaderProgress`), और `sakhi_ask` सभी सही कॉलम (`user_mobile`, `visitor_id`, `profile_id`, `category`) के साथ लॉग होते हैं।
3. **सही डोमेन व बुक नाम नीति (`admin-pages-ai-brain.js`):**
   * `sakhi_user_insights` से `interaction_count` (और `Subjects` में केवल यूज़र गिनती, न कि कुल सवाल गिनती), `reader_progress_stats` से `last_read_at`, `surveys`, `share_logs` और `/data/books.json` से `shortTitle`/`name`/`heading` (कॉम्बो सहित) पढ़े जाते हैं। कोई अधूरा 30-मिनट कैश डेटा को खाली नहीं करेगा।
4. **Auto-Pilot & Push Notification नियम (`live-toast-engine.js`, `sakhi-notification-engine.js`, `recent-purchase-toast.js`):**
   * `AI_BRAIN_AUTOPILOT_ACTIVE`, `AI_BRAIN_AUTO_TOAST`, `AI_BRAIN_AUTO_NOTIF`, `AI_BRAIN_PUSH_INTERVAL_HRS`, `AI_BRAIN_TOAST_INTERVAL_SEC`, `AI_BRAIN_TOAST_DURATION_SEC`, `AI_BRAIN_TOAST_POS`, `AI_BRAIN_MAX_PER_DAY` व `AI_BRAIN_NO_REPEAT_DAYS` फ्रंटएंड पर सख़्ती से लागू हैं और सभी नई किताबों व 100-200+ वीडियो (Motivation सहित) को स्वतः सपोर्ट करते हैं।
5. **बेसलाइन स्नैपशॉट व क्रॉस-चेक (`/data/brain-baseline-2026-12-07.json`):**
   * `🧪 Live Proof & Audit` टैब में **"📸 Save Today Snapshot"** और **"⬇️ Download Report (.json)"** से अगले दिन लाइव बढ़ोतरी का `+/-` क्रॉस-चेक किया जाता है।
6. **Digital Watch Hours KPI व 60-सेकंड Zero-Egress हार्टबीट (`js/aarogyam-telemetry.js`, `admin/ai-brain.html`, `js/admin-router.js`):**
   * कोई भी यूज़र वेबसाइट पर सक्रिय (Active & Visible tab) हो—चाहे Admin खुला हो या न हो—तो हर **60 सेकंड** में `upsert_page_visit_ping` RPC के ज़रिये `page_visit_stats` में रीयल टाइम जुड़ता है (कोई भारी READ नहीं, Zero-Egress)।
   * वेबसाइट का कुल Watch Hours (`1000+` घंटे का प्रमोशन लक्ष्य) और फ़िल्टर के अनुसार घंटे बिना किसी डबल-काउंटिंग (`Math.max(totalPageSecs, totalBrainSecs) + totalTubeSecs + totalAudioSecs`) के **Live Digital Clock KPI** बैनर पर दिखाए जाते हैं।
7. **GA4-स्टाइल Multi-Visit टाइमलाइन ग्राफ़, असीमित डेटा व 85% Egress कट (`js/admin-pages-ai-brain.js`):**
   * यदि कोई यूज़र सुबह (जैसे 12 बजे) और फिर दोपहर (जैसे 2 बजे) आता है, तो `last_read_at`, `created_at` और `updated_at` सभी स्लॉट टाइम बकेट (30 Min में 1-मिनट बार, Today में घंटेवार बार, 7 Days में दिनवार बार, All Time में माहवार बार) में जुड़ते हैं—भले ही यूनीक यूज़र `1` हो।
   * सभी मुख्य टेबल्स से हार्डकोड `limit(300/500/1000)` हटाकर `fetchAllSupabaseRows()` से असीमित पगिनेशन लागू किया गया है; साथ ही `share_logs` के लिए `count=exact` (`limit=1`) और 45-सेकंड इन-मेमोरी कैश से Admin Egress में ~85% बचत सुनिश्चित की गई है।
8. **डायरेक्ट यूज़र प्रोफ़ाइल व सखी ड्रिलडाउन लिंक (`admin/user-details.html`, `js/admin-pages-user-details.js`):**
   * `Active Users` पैनल और Top-20 AI Brain यूज़र सूची में यूज़र नाम/मोबाइल क्लिक करने पर सीधे `/admin/user-details.html` (संपूर्ण प्रोफ़ाइल व इतिहास) खुलता है।
9. **AarogyamTube (`tube.html`) द्वैभाषी AI ब्रेन वीडियो सीक्वेंसिंग (Title > Description/Tags > Category):**
   * `sortVideosByPriority()` केवल स्पष्ट `Pinned` / `Priority` (`order_type==='priority'`) वीडियो को ऊपर रखकर सभी `order_type==='normal'` (भले ही डिफ़ॉल्ट `priority: 50` हो) वीडियो को AI ब्रेन स्कोरिंग में भेजता है; स्कोरिंग में **Title (+15 / टॉपिक +12)** > **Subject/Description/Tags (+8 / +6)** > **Category/Domain (+6 / +4)** क्रम से हिंदी/अंग्रेज़ी कीवर्ड्स पर आधारित रैंकिंग होती है।
