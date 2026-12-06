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
